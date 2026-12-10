// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";

/**
 * Bugjagd 2026-12-04 — the resident call is a NONCE channel, and a nonce that
 * is reset under the component is a call.
 *
 * `residentCall` is a counter (useStore.ts): every `requestResidentCall()` adds
 * one, and the crowd picks a walker when the number it sees differs from the
 * number it last answered. `setCityData()` and `teardownVisit()` reset the
 * counter to 0 — while `Pedestrians` keeps standing: `WorldCanvas` is mounted
 * once per App (its `canvasNonce` only turns on a "Draw it again") and never
 * remounts for a city switch. So after one answered call, any `setCityData`
 * without a remount — a Back/Forward to the same city (App.tsx popstate calls
 * `setCityData(state.cityData)`), a TimeMachine city switch — moves the counter
 * from 1 back to 0, the crowd sees a different number, and a resident answers
 * a call nobody made. The card pops up and steals focus in the fresh city.
 *
 * The renderer is stubbed (jsdom has no WebGL); the crowd itself is real.
 */

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
const scene = new THREE.Scene();

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children?: React.ReactNode }) => <div data-stub-canvas>{children}</div>,
  useFrame: () => undefined,
  useThree: () => ({ camera, scene, gl: { domElement: document.createElement("canvas") } }),
}));

import { useStore } from "../src/stores/useStore";
import { Pedestrians, type HomeSpot } from "../src/components/Pedestrians";
import { city, file } from "./helpers/cityFixture";

const HOMES: HomeSpot[] = Array.from({ length: 6 }, (_, i) => ({
  x: i * 2,
  z: 0,
  doorX: i * 2,
  doorZ: 1,
  unitId: `src/f${i}.ts`,
}));

const CITY = city({
  files: [file("src/f0.ts", "TypeScript", []), file("src/f1.ts", "TypeScript", [])],
});

let host: HTMLDivElement | undefined;
let root: Root | undefined;

/** The renderer is stubbed, so the instanced meshes the crowd's layout effects
 *  dress arrive as DOM elements. They only need the instanced-mesh surface the
 *  effects touch: per-instance writers, a `count` and the update flags. */
const savedMeshProps: Array<[string, PropertyDescriptor | undefined]> = [];
function stubInstancedMeshes(): void {
  const stubs: Record<string, unknown> = {
    setColorAt: () => {},
    setMatrixAt: () => {},
    instanceMatrix: { needsUpdate: false },
  };
  for (const key of Object.keys(stubs)) {
    savedMeshProps.push([key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)]);
    Object.defineProperty(HTMLElement.prototype, key, {
      value: stubs[key],
      configurable: true,
      writable: true,
    });
  }
}
function restoreInstancedMeshes(): void {
  for (const [key, desc] of savedMeshProps.reverse()) {
    if (desc) Object.defineProperty(HTMLElement.prototype, key, desc);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
  }
  savedMeshProps.length = 0;
}

beforeEach(() => {
  localStorage.clear();
  stubInstancedMeshes();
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
  const init = useStore.getInitialState();
  useStore.setState({ ...init, cityData: CITY, buildPhase: "built" }, true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  // The crowd stays mounted for the whole case — this is the state a live App
  // is in: WorldCanvas mounted once, the city swapped underneath it.
  act(() => root!.render(createElement(Pedestrians, { homes: HOMES, count: 6 })));
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = undefined;
  root = undefined;
  restoreInstancedMeshes();
  vi.unstubAllGlobals();
});

describe("the resident call nonce is owned by the key, not by the city", () => {
  it("a called resident answers once — the mechanism works", () => {
    act(() => useStore.getState().requestResidentCall());
    expect(
      useStore.getState().selectedResident,
      "the counter moved, so a walker stands and answers",
    ).not.toBeNull();
  });

  it("a city swap alone calls nobody", () => {
    // One answered call first — that is the state a Back press follows in the
    // real app: the reader pressed C once, closed the card, then went Back.
    act(() => useStore.getState().requestResidentCall());
    expect(useStore.getState().selectedResident, "precondition: the call answered").not.toBeNull();
    act(() => useStore.getState().selectResident(null));
    expect(useStore.getState().selectedResident).toBeNull();

    // The popstate handler of App.tsx for the same city, and every
    // `setCityData` a city switch performs: the counter resets to 0 while this
    // component keeps standing. No key was pressed.
    act(() => useStore.getState().setCityData(CITY));

    expect(useStore.getState().residentCall, "the store reset the nonce").toBe(0);
    expect(
      useStore.getState().selectedResident,
      "no call was made, so no resident may answer — the card must not pop up",
    ).toBeNull();
  });
});
