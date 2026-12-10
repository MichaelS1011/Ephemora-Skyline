// @vitest-environment jsdom

/**
 * An era the reader walked away from must be askable again.
 *
 * The Time Machine fetches an era's payload only when it is selected, and the
 * ask is guarded by `eras[selectedId]` — "we already have something for this
 * one". Aborting the ask (the reader clicks another era, or closes the panel
 * while the answer is still on its way) leaves the `{ state: "loading" }`
 * placeholder behind: the abort path returns without touching the state, so the
 * placeholder counts as an answer for the rest of the session. The re-selection
 * then asks nothing, the panel sits on the loading sentence, and closing and
 * reopening does not help — `eras` survives the close, so the era is unreachable
 * until the page is reloaded.
 *
 * Reproduced here with two real era clicks and a fetch that answers when the
 * test says so: the second ask for the abandoned era is the proof.
 */

import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TimeMachine } from "../src/components/TimeMachine";
import { openTimeMachine } from "../src/components/timeMachineBus";
import { timeMachineText } from "../src/components/timeMachineCopy";
import { useStore } from "../src/stores/useStore";
import { city } from "./helpers/cityFixture";
import type { CityData } from "../src/city/types";

const RECENT_KEY = "ephemora-skyline-recent:v1";

function era(analysisId: string, totalFiles: number): CityData {
  return city({
    analysisId,
    repo: { owner: "local", name: "shop", branch: "main" },
    totalFiles,
    totalLines: totalFiles * 100,
    renderedFiles: totalFiles - 1,
    findingsBySeverity: { P0: 1, P1: 1, P2: 1 },
  });
}

const NOW = era("scan-now", 12);
const MID = era("scan-mid", 10);
const OLD = era("scan-old", 8);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.localStorage.clear();
  window.localStorage.setItem(
    RECENT_KEY,
    JSON.stringify([
      { id: "scan-old", folder: "shop", openedAt: 1_700_000_000_000, findings: 3, files: 8 },
      { id: "scan-mid", folder: "shop", openedAt: 1_750_000_000_000, findings: 3, files: 10 },
      { id: "scan-now", folder: "shop", openedAt: 1_800_000_000_000, findings: 3, files: 12 },
    ]),
  );
  useStore.setState({
    ...useStore.getState(),
    cityData: NOW,
    analysisId: "scan-now",
    prefs: { ...useStore.getState().prefs, lang: "en" },
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

async function show(element: ReactElement) {
  await act(async () => root.render(element));
}

const text = (): string => (host.textContent || "").replace(/\s+/g, " ").trim();
const loadingSentence = (): string => timeMachineText("en", { key: "loading" });

interface Ask {
  url: string;
  resolve: (value: unknown) => void;
}

const PAYLOADS: Record<string, CityData> = { "scan-now": NOW, "scan-mid": MID, "scan-old": OLD };

/** Answer one parked ask with the payload that belongs to its scan id. */
function resolveAsk(ask: Ask): Promise<void> {
  const id = ask.url.match(/scan-\w+/)?.[0] ?? "scan-now";
  return Promise.resolve(ask.resolve({ ok: true, json: async () => PAYLOADS[id] ?? NOW }));
}

/** The era buttons the reader can compare — the current one only returns. */
function pastEras(): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>(".tm-era")].filter(
    (b) => !b.className.includes("is-current"),
  );
}

describe("an abandoned era ask", () => {
  it("asks again when the reader comes back to it, instead of loading forever", async () => {
    const asks: Ask[] = [];
    const fetchMock = vi.fn((url: string) => {
      let resolve!: (value: unknown) => void;
      const body = new Promise((r) => {
        resolve = r;
      });
      asks.push({ url, resolve });
      return body;
    });
    vi.stubGlobal("fetch", fetchMock);

    await show(<TimeMachine currentId="scan-now" onOpenCity={vi.fn()} />);
    await act(async () => openTimeMachine());
    const [first, second] = pastEras();
    expect(first && second, "two past eras are listed").toBeTruthy();

    // The reader asks for the first era; the answer is slow.
    await act(async () => first!.click());
    expect(asks).toHaveLength(1);
    const firstUrl = asks[0]!.url;
    expect(text()).toContain(loadingSentence());

    // Impatient, they ask for the second one. That abandons the first ask.
    await act(async () => second!.click());
    expect(asks).toHaveLength(2);
    const secondUrl = asks[1]!.url;
    expect(secondUrl).not.toBe(firstUrl);
    await act(async () => resolveAsk(asks[1]!));
    expect(text()).toContain(timeMachineText("en", { key: "diffTitle" }));
    expect(text()).not.toContain(loadingSentence());

    // Back to the abandoned era: it must be asked for, not left at "loading".
    // The loading sentence may show again while that fresh ask is on its way —
    // what may not happen is that it is the last thing the reader ever sees.
    await act(async () => first!.click());
    const asksForFirst = asks.filter((a) => a.url === firstUrl).length;
    expect(asksForFirst, `re-selecting ${firstUrl} asked the local API again`).toBe(2);
    const newest = asks[asks.length - 1]!;
    expect(newest.url, "the loading line stands for the fresh ask").toBe(firstUrl);

    await act(async () => resolveAsk(newest));
    expect(text()).toContain(timeMachineText("en", { key: "diffTitle" }));
    expect(text(), "the reader is not left on a loading line").not.toContain(loadingSentence());
  });

  it("keeps the loading sentence while the answer is genuinely on its way", async () => {
    const asks: Ask[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        let resolve!: (value: unknown) => void;
        const body = new Promise((r) => {
          resolve = r;
        });
        asks.push({ url, resolve });
        return body;
      }),
    );

    await show(<TimeMachine currentId="scan-now" onOpenCity={vi.fn()} />);
    await act(async () => openTimeMachine());
    await act(async () => pastEras()[0]!.click());
    expect(asks).toHaveLength(1);
    expect(text()).toContain(loadingSentence());
  });
});
