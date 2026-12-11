import { vi } from "vitest";

/**
 * Waiting inside a fake-timer test.
 *
 * `vi.advanceTimersByTimeAsync` moves the fake clock but hands no real
 * event-loop turn to the runner (measured: 0 of 10 calls), so the folder walk,
 * the WebCrypto digests and the stubbed fetches of a live run only advance when
 * a fake timer happens to be due. On a loaded runner they never are: a fixed
 * number of rounds runs out with the run still suspended, and the branch under
 * test never gets its window. That is not a hypothesis — the rescan case at
 * `live-rescan-hardening.test.ts` timed out at 20 009 ms on 30.11. while `main`
 * was green the next day.
 *
 * So: wait on the condition, yield a real turn each round. The round count is a
 * bound against an endless loop, not the wait itself; at 1000 ms per round it
 * stays far below `FULL_SCAN_TIMEOUT_MS` (20 min, `session.ts:43`), so the bound
 * can never be what makes a test fail.
 */
const realSetTimeout = globalThis.setTimeout;

export async function advanceUntil(reached: () => boolean, rounds = 200): Promise<void> {
  for (let i = 0; i < rounds && !reached(); i += 1) {
    await vi.advanceTimersByTimeAsync(1000);
    await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
  }
}
