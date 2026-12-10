/**
 * source-fileid-collision — the cityMapper fileId contract is `f-` plus a
 * 12-hex-character SHA-256 prefix. When all twelve characters happen to be
 * decimal digits (~0.1% per file, expected ~10 files in a 10k-file scan),
 * the id also matches the legacy positional form `f-<index>`. The positional
 * branch must not shadow the sha lookup: a valid city id may never answer
 * 404 "Unknown file" for a file that was analyzed.
 *
 * The collision is not hypothetical: `src/mod_208.ts` hashes to the all-digit
 * prefix `472340701847`, so `f-472340701847` used to be read as positional
 * index 472340701847 → out of range → 404 even though the file is in the
 * result and staged on disk.
 */
import { describe, it, expect, afterAll } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { handleSource } from "../src/server/routes/source.js";
import { registerUploadDir, pruneStaleUploadDirs } from "../src/server/routes/local-analyze.js";
import { fileIdForPath } from "../src/utils/cityMapper.js";
import type { AnalysisResult } from "../src/models/index.js";
import type { Request, Response } from "express";
import { usePrivateStaging } from "./helpers/privateStaging.js";
import { makeFile, makeResult } from "./helpers/fixtures.js";

const STAGING = await usePrivateStaging("source-fileid-collision");

// Two files: the colliding one is NOT at index 0, so a positional
// misinterpretation of its sha id cannot accidentally return the right entry.
const COLLIDING_PATH = "src/mod_208.ts";
const DECOY_PATH = "src/a.ts";
const COLLIDING_ID = fileIdForPath(COLLIDING_PATH);

const DECOY_CONTENT = "const decoy = 1;\n";
const COLLIDING_CONTENT = "const target = 42;\nconst more = 43;\n";

function makeRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function callSource(store: Map<string, AnalysisResult>, id: string, fileId: string) {
  const res = makeRes();
  const req = { params: { id, fileId } } as unknown as Request;
  return handleSource(req, res as unknown as Response, store).then(() => res);
}

let stagedDir = "";

describe("handleSource — sha-id vs legacy positional collision", () => {
  const store = new Map<string, AnalysisResult>();
  store.set(
    "collision-1",
    makeResult([
      makeFile({ path: DECOY_PATH, language: "TypeScript" }),
      makeFile({ path: COLLIDING_PATH, language: "TypeScript" }),
    ]),
  );

  afterAll(async () => {
    if (stagedDir) await fs.rm(stagedDir, { recursive: true, force: true }).catch(() => {});
    await pruneStaleUploadDirs(Date.now() + 25 * 60 * 60 * 1000);
    await STAGING.release();
  });

  it("fixture precondition: the city id is also a positional-shaped string", () => {
    // Without this shape the whole file would be vacuous — fail loudly instead.
    expect(COLLIDING_ID).toMatch(/^f-\d{1,12}$/);
  });

  it("serves the file whose cityMapper id matches, not the positional index", async () => {
    stagedDir = await fs.mkdtemp(path.join(os.tmpdir(), "ephemora-skyline-collision-"));
    await fs.mkdir(path.join(stagedDir, "src"), { recursive: true });
    await fs.writeFile(path.join(stagedDir, "src", "a.ts"), DECOY_CONTENT, "utf-8");
    await fs.writeFile(path.join(stagedDir, "src", "mod_208.ts"), COLLIDING_CONTENT, "utf-8");
    registerUploadDir("collision-1", stagedDir);

    const res = await callSource(store, "collision-1", COLLIDING_ID);
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({
      path: COLLIDING_PATH,
      language: "TypeScript",
      lines: ["const target = 42;", "const more = 43;"],
    });
  });

  it("keeps the legacy positional form and the literal path working", async () => {
    const byIndex = await callSource(store, "collision-1", "f-0");
    expect(byIndex.statusCode).toBe(200);
    expect((byIndex.body as { path: string }).path).toBe(DECOY_PATH);

    const byPath = await callSource(store, "collision-1", COLLIDING_PATH);
    expect(byPath.statusCode).toBe(200);
    expect((byPath.body as { path: string }).path).toBe(COLLIDING_PATH);
  });

  it("still 404s an out-of-range positional id and an unknown sha id", async () => {
    for (const fileId of ["f-99", "f-472340701848"]) {
      const res = await callSource(store, "collision-1", fileId);
      expect(res.statusCode).toBe(404);
      expect((res.body as { error: string }).error).toBe("Unknown file");
    }
  });
});
