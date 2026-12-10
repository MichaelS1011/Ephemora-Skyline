// @vitest-environment jsdom
/**
 * Bugjagd 2026-12-04 — one press, one action.
 *
 * `C` has two owners: App.tsx calls a resident, and `CameraRig`'s keyboard law
 * (components/CameraRig.tsx, `KeyC`) takes or gives back the car. Both sit on
 * the window, so while the reader DRIVES, the C that gives the car back also
 * raised a resident call: the card popped up, stole focus, and its guide
 * button navigates 1,4 s after the reader has just left the seat. The seat's
 * lever is exclusive — the same law the tour, the triage queue and the
 * city-only view already follow in App.tsx (`!tourActive`, `!triageActive`,
 * `!cityOnly`): while a flow owns the keyboard, this shortcut stands down.
 *
 * Only the canvas is stubbed (same as `arrival-budget.test.tsx`); the chrome
 * and the key handling are the app's own.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

beforeAll(warmThree);

vi.mock("@react-three/fiber", async () => {
  const { createElement: h } = await import("react");
  return {
    Canvas: ({ children }: { children?: React.ReactNode }) =>
      h("div", { "data-canvas": "true" }, children),
    useFrame: () => {},
    useThree: () => ({
      camera: { position: { set() {} }, rotation: {} },
      gl: { domElement: null },
    }),
  };
});
vi.mock("@react-three/postprocessing", () => ({
  EffectComposer: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Bloom: () => null,
  ToneMapping: () => null,
}));
vi.mock("postprocessing", () => ({ ToneMappingMode: { ACES_FILMIC: 1 } }));
vi.mock("../src/components/CityScene", () => ({ CityScene: () => null }));

import { city, dir, file, finding } from "./helpers/cityFixture";
import { warmThree } from "./helpers/lazyChunk";
import { useStore } from "../src/stores/useStore";
import App from "../src/App";

const C_CITY = city({
  tree: dir({
    path: "",
    name: "",
    detailFiles: [
      file("src/api/routes.ts", "TypeScript", [
        finding({ severity: "P0", message: "Hardcoded secret detected (generic-api-key)" }),
      ]),
    ],
  }),
  analysisId: "c-seat-scan-1",
});

let host: HTMLDivElement | undefined;
let root: Root | undefined;

function arrive(over: Record<string, unknown> = {}): void {
  useStore.setState(
    {
      ...useStore.getInitialState(),
      cityData: C_CITY,
      analysisId: "c-seat-scan-1",
      buildPhase: "built",
      ...over,
    },
    true,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(createElement(App)));
}

const pressC = (): void => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "c", code: "KeyC", bubbles: true }));
  });
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  );
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = undefined;
  root = undefined;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("C is the seat's lever while the reader drives", () => {
  it("the lever gives the car back and calls nobody", () => {
    arrive({ cameraMode: "drive" });
    const before = useStore.getState().residentCall;
    pressC();
    expect(
      useStore.getState().residentCall,
      "the C that leaves the seat must not also summon a resident",
    ).toBe(before);
  });

  it("out of the seat, C still calls a resident (the flagship key survives)", () => {
    arrive(); // cameraMode "free"
    const before = useStore.getState().residentCall;
    pressC();
    expect(useStore.getState().residentCall).toBe(before + 1);
  });
});

/**
 * The same seat law the store states ("Two seats, one body at a time",
 * useStore enterDrive): pilot hands the aircraft back on Escape
 * (`exitPilot`), orbit returns to free flight on Escape (`exitOrbit`) — and
 * the car, the second seat, had no branch at all. Escape while driving fell
 * through the whole chain and did the WRONG thing instead: it deselected the
 * open dossier, drilled the view out from under the car, or re-framed the
 * overview — with the reader still sitting in it. Escape is the universal
 * "get me out of this"; every seat must answer it.
 */
describe("Escape is the universal way out of a seat", () => {
  it("Escape hands the car back instead of acting through it", () => {
    arrive({ cameraMode: "drive", selectedUnit: { kind: "file", id: "file:src/api/routes.ts" } });
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(
      useStore.getState().cameraMode,
      "Escape is the seat's lever: it leaves the car, it does not deselect through it",
    ).toBe("free");
    expect(
      useStore.getState().selectedUnit,
      "the dossier the reader had open stays open — the Escape was for the seat",
    ).not.toBeNull();
  });
});
