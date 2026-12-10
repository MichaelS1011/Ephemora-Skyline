/**
 * git-churn tests — the churn map must be keyed by the path a scan looks up.
 *
 * `orchestrator.ts` asks `churn.byPath.get(f.path)` with the project-relative
 * path the walk read from the file system, and sets `f.churn` only when that
 * lookup hits. `collectGitChurn` built the map from the verbatim third field of
 * `git log --numstat` — but git does not print a path verbatim: it C-quotes
 * every "unusual" name (the `core.quotePath` default is true), so a file called
 * `src/übersicht.ts` reaches the parser as `"src/\303\274bersicht.ts"`. The
 * lookup then misses for exactly the files whose names carry umlauts, accents or
 * any non-Latin character, `f.churn` stays unset, the building never erodes —
 * and `churnRan` still reports the dimension as having run.
 *
 * Real-process test in a temp dir, like `git-churn.test.ts`: the claim is about
 * what `git log --numstat` actually prints, so the fixture is the tool's own
 * output, not a string someone typed. Three names are used because they fail in
 * two different ways: the umlaut and the emoji are quoted only while
 * `core.quotePath` is at its default, the embedded tab stays quoted even with
 * the option off — the second one is what the parser has to unescape itself.
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { collectGitChurn, parseNumstatLine } from "../src/services/analyzer/git-churn.js";
import { runChurnPhase } from "../src/services/analyzer/orchestrator.js";
import { makeFile } from "./helpers/fixtures.js";

let tmpDir: string;

function git(...args: string[]): void {
  execFileSync("git", ["-C", tmpDir, ...args], { stdio: "pipe" });
}

async function write(rel: string, content: string): Promise<void> {
  const abs = path.join(tmpDir, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, content);
}

/** Second-aligned stamps so the two commits are distinguishable in the dates. */
const BASE_MS = Math.floor((Date.now() - 20 * 60_000) / 1000) * 1000;
function commitAt(step: number, message: string): void {
  const iso = new Date(BASE_MS + step * 120_000).toISOString();
  execFileSync("git", ["-C", tmpDir, "commit", "-qm", message], {
    stdio: "pipe",
    env: { ...process.env, GIT_AUTHOR_DATE: iso, GIT_COMMITTER_DATE: iso },
  });
}

const UMLAUT = "src/übersicht.ts";
const EMOJI = "src/emoji-🚀.md";
const TAB = "src/ta\tb.ts";
const PLAIN = "src/calm.ts";

beforeAll(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ephemora-skyline-churn-quote-"));
  git("init", "-q", ".");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Quote Test");

  await write(UMLAUT, "export const a = 1;\n");
  await write(EMOJI, "# start\n");
  await write(TAB, "export const t = 1;\n");
  await write(PLAIN, "export const b = 1;\n");
  git("add", ".");
  commitAt(0, "initial");

  await write(UMLAUT, "export const a = 2;\n");
  await write(EMOJI, "# start\n# more\n");
  git("add", ".");
  commitAt(1, "update");
});

afterAll(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("collectGitChurn keys", () => {
  it("keys every path exactly the way the walk reports it, escapes and all", async () => {
    const result = await collectGitChurn(tmpDir);
    // Fixture sanity first: an empty or half-built repo would make the real
    // assertion pass by accident.
    expect(result.totalCommits).toBe(2);
    expect(result.meaningful).toBe(true);

    const keys = [...result.byPath.keys()].sort();
    expect(
      keys,
      `churn must be addressable by the project-relative path, got ${JSON.stringify(keys)}`,
    ).toEqual([PLAIN, TAB, UMLAUT, EMOJI].sort());

    // The orchestrator's own lookup, per file: no building may silently miss
    // its erosion data.
    for (const p of [UMLAUT, EMOJI, TAB, PLAIN]) {
      expect(result.byPath.get(p), `${JSON.stringify(p)} carries no churn`).toBeDefined();
    }
    expect(result.byPath.get(UMLAUT)!.commits).toBe(2);
    expect(result.byPath.get(EMOJI)!.commits).toBe(2);
    expect(result.byPath.get(PLAIN)!.commits).toBe(1);
  });

  it("follows a rename of a quoted path forward to the new name", async () => {
    const renamed = path.join("src", "alt-groß.ts");
    await write(renamed, "export const g = 1;\n");
    git("add", ".");
    commitAt(2, "add umlaut");
    git("mv", renamed, path.join("src", "neu-groß.ts"));
    commitAt(3, "rename umlaut");

    const result = await collectGitChurn(tmpDir);
    const moved = result.byPath.get("src/neu-groß.ts");
    expect(moved, `keys were ${JSON.stringify([...result.byPath.keys()])}`).toBeDefined();
    // Both commits of the rename chain are merged onto the surviving name.
    expect(moved!.commits).toBe(2);
    expect(result.byPath.has("src/alt-groß.ts")).toBe(false);
  });
});

/**
 * The parser half of the same cause. With `core.quotePath=false` git still
 * C-quotes the names that cannot be printed raw — an embedded tab, a quote
 * character — so unquoting cannot live in the git call alone.
 */
describe("parseNumstatLine unquoting", () => {
  it("unescapes the tab form git emits even with core.quotePath=false", () => {
    expect(parseNumstatLine('1\t0\t"src/ta\\tb.ts"')).toEqual({
      path: "src/ta\tb.ts",
      added: 1,
      deleted: 0,
    });
  });

  it("unescapes an embedded quote", () => {
    expect(parseNumstatLine('1\t0\t"src/we\\"ird.ts"')).toEqual({
      path: 'src/we"ird.ts',
      added: 1,
      deleted: 0,
    });
  });

  it("unescapes both sides of a quoted rename", () => {
    expect(parseNumstatLine('0\t0\t"a.ts" => "b\\tb.ts"')).toEqual({
      path: "b\tb.ts",
      added: 0,
      deleted: 0,
      renamedFrom: "a.ts",
    });
  });

  it("leaves a plain path untouched, backslash and all", () => {
    expect(parseNumstatLine("3\t1\tsrc/a\\b.ts")).toEqual({
      path: "src/a\\b.ts",
      added: 3,
      deleted: 1,
    });
  });
});

/**
 * The user-visible symptom at the real call site: `runChurnPhase` attaches
 * churn per file via `churn.byPath.get(f.path)` and sets `churnRan` from
 * `meaningful` alone — so before the fix it reported the dimension as having
 * run while the quoted files silently carried no erosion data at all. Only
 * the per-file assertion can pin this; `churnRan` was true either way.
 */
describe("runChurnPhase over quoted paths", () => {
  it("attaches churn to every file the walk reports, not just the ASCII ones", async () => {
    const files = [UMLAUT, EMOJI, TAB, PLAIN].map((p) => makeFile({ path: p }));
    const outcome = await runChurnPhase(tmpDir, files, {
      log: { warn: () => {}, debug: () => {} },
    });
    expect(outcome).toEqual({ churnRan: true, churnInterrupted: false });
    for (const f of files) {
      expect(
        f.churn,
        `${JSON.stringify(f.path)} reached the city without erosion data`,
      ).toBeDefined();
    }
    expect(files[0]!.churn!.commits).toBe(2);
    expect(files[0]!.churn!.topAuthor).toBe("Quote Test");
    expect(files[0]!.churn!.lastCommitAt).toBeDefined();
  });
});
