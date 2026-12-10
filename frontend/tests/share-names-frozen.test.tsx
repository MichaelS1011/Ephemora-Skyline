// @vitest-environment jsdom
/**
 * The release card describes the finished file, not the checkbox.
 *
 * `privacy.ts` names the file and `capture.ts` burns the ink; the card is the
 * only place a person reads back what the file contains. The measured figures
 * were already frozen at record start (`useCityCapture` freezes the file name
 * in `pendingRef`), but the names row still read the live `showNames` state:
 * toggling the checkbox after a take — the normal way to prepare the next one
 * — rewrote the privacy claim of the finished file. Measured 2026-12-04:
 * after recording without names and re-checking the box, the card printed
 * "Names are burned into the picture: ." for a file that carries none, and
 * before that it had claimed "No project, folder or file names in the
 * picture." for a file that does carry them when the box was unchecked during
 * the take. Both directions are wrong; this test pins the honest direction:
 * the card answers with the state the take was recorded with.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareStudio } from "../src/components/ShareStudio";
import { OPEN_STUDIO_EVENT } from "../src/share/studioBus";
import { useStore } from "../src/stores/useStore";
import type { CityData } from "../src/city/types";
import type * as captureModule from "../src/share/capture";

const mocks = vi.hoisted(() => {
  const measurement = {
    blob: new Blob(["mp4"], { type: "video/mp4" }),
    posterDataUrl: undefined,
    bytes: 5_000_000,
    durationMs: 3_000,
    frames: 90,
    width: 1920,
    height: 1080,
    fps: 30,
    mimeType: "video/mp4;codecs=avc1.42E01E",
    scale: { x: 1, y: 1, skew: 0 },
    drawnTexts: [] as string[],
    shotCssSize: { width: 1600, height: 900 },
    recorderMime: "video/mp4;codecs=avc1.42E01E",
    framed: true,
    cropped: 0,
  };
  const image = {
    blob: new Blob(["png"], { type: "image/png" }),
    fileName: "ephemora-city-2026-12-04.png",
    width: 1920,
    height: 1080,
    cropped: 0,
    drawnTexts: [] as string[],
  };
  return { measurement, image, recorderCtorShowNames: undefined as unknown };
});

vi.mock("../src/share/capture", async (importOriginal) => {
  const orig = await importOriginal<typeof captureModule>();
  class FakeRecorder {
    constructor(
      private readonly opts: {
        onEncoderStarted?: () => void;
        frameTexts?: () => unknown;
      },
    ) {}
    start(): void {
      this.opts.onEncoderStarted?.();
    }
    stop(): Promise<typeof mocks.measurement> {
      return Promise.resolve(mocks.measurement);
    }
    dispose(): void {}
    get elapsedMs(): number {
      return 3_000;
    }
    get recordedBytes(): number {
      return mocks.measurement.bytes;
    }
    get frames(): number {
      return mocks.measurement.frames;
    }
    get framing(): boolean {
      return false;
    }
  }
  return {
    ...orig,
    CityRecorder: FakeRecorder,
    findScene: () => ({
      canvas: document.createElement("canvas"),
      wrapper: document.createElement("div"),
    }),
  };
});

vi.mock("../src/share/image", () => ({
  captureCityImage: async () => mocks.image,
}));

vi.mock("../src/share/heroShot", () => ({
  shareHeroShot: () => ({
    position: { x: 0, y: 10, z: 10 },
    target: { x: 0, y: 0, z: 0 },
  }),
}));

vi.mock("../src/city/worldSurface", () => ({
  surfaceForLayout: () => ({}),
}));

const city = {
  repo: { owner: "local", name: "zahlungstools-backend", branch: "main" },
  analysisId: "scan-names-frozen-1",
  totalFiles: 2,
  renderedFiles: 2,
  tree: {
    name: "zahlungstools-backend",
    path: "",
    children: [],
    detailFiles: [],
    districtFiles: [],
  },
} as unknown as CityData;

const NAMES_OFF = "No project, folder or file names in the picture.";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("MediaRecorder", {
    isTypeSupported: (type: string): boolean => type === "video/mp4;codecs=avc1.42E01E",
  });
  let nextUrl = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:shot-${++nextUrl}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  useStore.setState({
    cityData: city,
    buildPhase: "built",
    focusPath: [],
    selectedUnit: null,
    prefs: { ...useStore.getInitialState().prefs, lang: "en" },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  useStore.setState({ cityData: null });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const text = (): string => (container.textContent ?? "").replace(/\s+/g, " ");

async function mountStudio(): Promise<void> {
  await act(async () => root.render(createElement(ShareStudio)));
  await act(async () => {
    window.dispatchEvent(new Event(OPEN_STUDIO_EVENT));
  });
}

function checkbox(): HTMLInputElement {
  const box = container.querySelector<HTMLInputElement>('.share-names input[type="checkbox"]');
  if (!box) throw new Error("the studio has no names checkbox");
  return box;
}

async function click(el: Element | null | undefined): Promise<void> {
  if (!(el instanceof HTMLElement)) throw new Error("the expected control is not in the studio");
  await act(async () => {
    el.click();
  });
}

async function switchToVideo(): Promise<void> {
  const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>(".share-media-button"));
  await click(tabs[1]);
}

async function recordWithoutNames(): Promise<void> {
  await switchToVideo();
  const manual = container.querySelector<HTMLInputElement>(
    'input[name="share-length"][value="manual"]',
  );
  if (manual && !manual.checked) await click(manual);
  const record = container.querySelector<HTMLButtonElement>("button.share-record");
  await click(record);
  const stop = container.querySelector<HTMLButtonElement>("button.share-stop");
  await click(stop);
}

describe("the finished file answers for itself, not for the checkbox", () => {
  it("records the video names-off and the card stays honest when the box is re-checked", async () => {
    await mountStudio();
    await recordWithoutNames();
    expect(text()).toContain(NAMES_OFF);
    expect(text()).not.toContain("Names are burned into the picture");
    await click(checkbox());
    expect(checkbox().checked).toBe(true);
    // The take was recorded with names off; the card must keep saying so for
    // this file even though the box now says otherwise for the next take.
    expect(text()).toContain(NAMES_OFF);
    expect(text()).not.toContain("Names are burned into the picture");
  });

  it("records the image names-off and the card stays honest when the box is re-checked", async () => {
    await mountStudio();
    const create = container.querySelector<HTMLButtonElement>("button.share-record");
    await click(create);
    expect(text()).toContain(NAMES_OFF);
    expect(text()).not.toContain("Names are burned into the picture");
    await click(checkbox());
    expect(checkbox().checked).toBe(true);
    expect(text()).toContain(NAMES_OFF);
    expect(text()).not.toContain("Names are burned into the picture");
  });
});
