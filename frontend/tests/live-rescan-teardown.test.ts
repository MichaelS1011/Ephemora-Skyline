// @vitest-environment jsdom
/**
 * The run-identity promise of the live loop, measured at the one branch the
 * hardening suite does not reach: the success path of a full rescan.
 *
 * `session.ts` declares (its own header): "every async branch checks them
 * before writing. A delta that was overtaken by a full scan, a new folder or a
 * Landing teardown cannot paint the screen." Every branch in the module does
 * that — except the tail of `fullRescanLive`: after the status poll answered
 * `complete`, the city fetch and the store writes that follow carry no
 * `stopped` check. A reader who returned to the Landing while the city was
 * still in flight gets the screen painted under them, and a watch session is
 * resurrected for a folder they have left.
 */
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useStore } from "../src/stores/useStore";
import { sha256Hex } from "../src/live/files";
import {
  currentLiveSession,
  fullRescanLive,
  resetLiveForTests,
  startLiveSession,
  stopLiveSession,
} from "../src/live/session";
import { EMPTY_LIVE_STATE, type LiveFileMeta, type PendingLiveScan } from "../src/live/types";
import type { CityData } from "../src/city/types";
import type { DirEntry, DirHandle } from "../src/hooks/useLocalAnalysis/picker";
import { city as cityOf, file as fileOf } from "./helpers/cityFixture";

const ID = "11111111-2222-4333-8444-555555555555";
const NEW_ID = "66666666-7777-4888-9999-000000000000";

const realSetTimeout = globalThis.setTimeout;

/**
 * `advanceTimersByTimeAsync` moves the fake clock but hands no real event-loop
 * turn to the runner (measured: 0 of 10 calls), so the folder walk, the
 * digests and the stubbed fetches of a rescan only advance when a fake timer
 * happens to be due. On a loaded runner they never are: a fixed number of
 * rounds runs out with the run still suspended, and the teardown under test
 * never gets its window. Wait on the condition, yield a real turn each round.
 */
async function advanceUntil(reached: () => boolean, rounds = 200): Promise<void> {
  for (let i = 0; i < rounds && !reached(); i += 1) {
    await vi.advanceTimersByTimeAsync(1000);
    await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
  }
}

// jsdom ships a Crypto object without SubtleCrypto; the browser on 127.0.0.1
// has it, and the live path refuses to run without it.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto as unknown as Crypto,
    configurable: true,
  });
}

type Node = { kind: "file"; file: File } | { kind: "dir"; children: Map<string, Node> };

function file(content: string, mtime: number): File {
  const created = new File([content], "f.ts", { lastModified: mtime, type: "text/typescript" });
  if (typeof created.arrayBuffer !== "function") {
    Object.defineProperty(created, "arrayBuffer", {
      value: async () => new TextEncoder().encode(content).buffer,
    });
  }
  return created;
}

function handleOf(children: Map<string, Node>, name = "fixture"): DirHandle {
  return {
    name,
    values: async function* () {
      for (const [entryName, node] of children) {
        if (node.kind === "dir") {
          const child = handleOf(node.children, entryName);
          yield { name: entryName, kind: "directory", values: child.values } as unknown as DirEntry;
        } else {
          yield {
            name: entryName,
            kind: "file",
            getFile: async () => node.file,
          } as DirEntry;
        }
      }
    },
  };
}

async function meta(path: string, content: string, mtime: number): Promise<LiveFileMeta> {
  return {
    path,
    sha: await sha256Hex(new TextEncoder().encode(content).buffer as ArrayBuffer),
    size: new TextEncoder().encode(content).byteLength,
    mtime,
  };
}

function response(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
    headers: { get: (k: string) => headers[k] ?? headers[k.toLowerCase()] ?? null },
  } as unknown as Response;
}

const city = (id: string): CityData =>
  cityOf({
    analysisId: id,
    files: [fileOf("src/a.ts", "TypeScript", [], undefined, { linesOfCode: 2 })],
  });

async function pending(
  tree: Map<string, Node>,
  contents: Array<{ path: string; content: string; mtime: number }>,
): Promise<PendingLiveScan> {
  const src = (tree.get("src") as { kind: "dir"; children: Map<string, Node> }).children;
  for (const entry of contents) {
    src.set(entry.path.split("/").pop() as string, {
      kind: "file",
      file: file(entry.content, entry.mtime),
    });
  }
  const manifest = await Promise.all(
    contents.map((entry) => meta(entry.path, entry.content, entry.mtime)),
  );
  return { analysisId: ID, name: "fixture", handle: handleOf(tree), manifest, excludes: [] };
}

describe("fullRescanLive teardown race", () => {
  let tree: Map<string, Node>;

  beforeEach(async () => {
    vi.useFakeTimers();
    resetLiveForTests();
    tree = new Map<string, Node>([["src", { kind: "dir", children: new Map<string, Node>() }]]);
    useStore.setState({
      cityData: city(ID),
      buildPhase: "built",
      selectedUnit: null,
      live: { ...EMPTY_LIVE_STATE },
      analysisId: ID,
    });
  });

  afterEach(() => {
    stopLiveSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it(
    "a Landing teardown during the final city fetch does not paint the city back",
    { timeout: 20_000 },
    async () => {
      startLiveSession(
        await pending(tree, [{ path: "src/a.ts", content: "const a = 1;\n", mtime: 1000 }]),
      );

      let cityRequested = false;
      let resolveCity!: (res: Response) => void;
      const cityGate = new Promise<Response>((res) => {
        resolveCity = res;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.includes("/analyze-local")) return response({ id: NEW_ID });
          if (url.includes("/api/status/")) return response({ status: "complete", progress: 100 });
          if (url.includes("/city")) {
            cityRequested = true;
            return cityGate;
          }
          return response({}, 404);
        }),
      );

      const run = fullRescanLive();
      await advanceUntil(() => cityRequested);
      expect(cityRequested).toBe(true);

      // The reader returns to the Landing while the city is still in flight.
      stopLiveSession();
      expect(useStore.getState().live.status).toBe("off");

      // The server finally answers the city for the retired scan.
      resolveCity(response(city(NEW_ID)));
      await run;

      const s = useStore.getState();
      // Contract (session.ts header): a Landing teardown cannot paint the screen.
      expect(s.live.status).toBe("off");
      expect(s.cityData?.analysisId).toBe(ID);
      expect(s.analysisId).toBe(ID);
      expect(currentLiveSession()).toBeNull();
    },
  );

  it("a scan that fails after a Landing teardown stays silent", { timeout: 20_000 }, async () => {
    startLiveSession(
      await pending(tree, [{ path: "src/a.ts", content: "const a = 1;\n", mtime: 1000 }]),
    );

    let statusRequested = false;
    let resolveStatus!: (res: Response) => void;
    const statusGate = new Promise<Response>((res) => {
      resolveStatus = res;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/analyze-local")) return response({ id: NEW_ID });
        if (url.includes("/api/status/")) {
          statusRequested = true;
          return statusGate;
        }
        return response({}, 404);
      }),
    );

    const run = fullRescanLive();
    await advanceUntil(() => statusRequested);
    expect(statusRequested).toBe(true);

    // The reader returns to the Landing while the scan is still running.
    stopLiveSession();
    expect(useStore.getState().live.status).toBe("off");

    // The retired scan now reports failure.
    resolveStatus(response({ status: "failed", error: "engine exploded" }));
    await run;

    const s = useStore.getState();
    // No error band may resurface under the Landing for a retired run.
    expect(s.live.status).toBe("off");
    expect(s.live.error).toBe("");
  });

  it(
    "a Landing teardown while the status poll is in flight keeps the percent off the screen",
    { timeout: 20_000 },
    async () => {
      startLiveSession(
        await pending(tree, [{ path: "src/a.ts", content: "const a = 1;\n", mtime: 1000 }]),
      );

      let statusRequested = false;
      let resolveStatus!: (res: Response) => void;
      const statusGate = new Promise<Response>((res) => {
        resolveStatus = res;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.includes("/analyze-local")) return response({ id: NEW_ID });
          if (url.includes("/api/status/")) {
            statusRequested = true;
            return statusGate;
          }
          return response({}, 404);
        }),
      );

      const run = fullRescanLive();
      await advanceUntil(() => statusRequested);
      expect(statusRequested).toBe(true);

      // The reader returns to the Landing while this scan's percent is on its way.
      stopLiveSession();
      resolveStatus(response({ status: "still_analyzing", progress: 42 }));
      await run;

      const s = useStore.getState();
      // Contract: the retired run writes no numbers to a screen it no longer
      // holds — the Landing's progress bar belongs to whoever arrives there.
      expect(s.live.status).toBe("off");
      expect(s.analysisProgress).not.toBe(42);
    },
  );

  it(
    "a retired rescan does not blank the progress of the watch that took the screen",
    { timeout: 20_000 },
    async () => {
      const same = await pending(tree, [
        { path: "src/a.ts", content: "const a = 1;\n", mtime: 1000 },
      ]);
      startLiveSession(same);

      let cityRequested = false;
      let resolveCity!: (res: Response) => void;
      const cityGate = new Promise<Response>((res) => {
        resolveCity = res;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.includes("/analyze-local")) return response({ id: NEW_ID });
          if (url.includes("/api/status/")) return response({ status: "complete", progress: 100 });
          if (url.includes("/city")) {
            cityRequested = true;
            return cityGate;
          }
          return response({}, 404);
        }),
      );

      const run = fullRescanLive();
      await advanceUntil(() => cityRequested);
      expect(cityRequested).toBe(true);

      // The reader leaves and comes back to the same folder. The new watch owns
      // the screen and is mid-progress with a scan of its own.
      stopLiveSession();
      startLiveSession(same);
      useStore.getState().setAnalysisProgress(70);

      // The server finally answers the city for the retired scan.
      resolveCity(response(city(NEW_ID)));
      await run;

      // The retired run is over, but its cleanup belongs to a screen it no
      // longer holds: the zero it used to leave behind erases the new progress.
      expect(useStore.getState().analysisProgress).toBe(70);
    },
  );

  it(
    "a server that answers only after a real turn still retires without painting",
    { timeout: 20_000 },
    async () => {
      startLiveSession(
        await pending(tree, [{ path: "src/a.ts", content: "const a = 1;\n", mtime: 1000 }]),
      );

      let statusRequested = false;
      let resolveStatus!: (res: Response) => void;
      const statusGate = new Promise<Response>((res) => {
        resolveStatus = res;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          // A real answer costs a real event-loop turn, the way it does on a
          // loaded runner. A wait counted in clock advances hands out none, so
          // the run used to stall before its first status request.
          await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
          if (url.includes("/analyze-local")) return response({ id: NEW_ID });
          if (url.includes("/api/status/")) {
            statusRequested = true;
            return statusGate;
          }
          if (url.includes("/city")) return response(city(NEW_ID));
          return response({}, 404);
        }),
      );

      const run = fullRescanLive();
      await advanceUntil(() => statusRequested);
      // The window was really entered. Without this line the assertions below
      // would also hold for a run that never reached the server at all.
      expect(statusRequested).toBe(true);

      // The reader returns to the Landing while the verdict is in flight.
      stopLiveSession();
      resolveStatus(response({ status: "complete", progress: 100 }));
      await run;

      const s = useStore.getState();
      expect(s.live.status).toBe("off");
      expect(s.cityData?.analysisId).toBe(ID);
      expect(s.analysisId).toBe(ID);
      expect(s.analysisProgress).not.toBe(100);
    },
  );
});
