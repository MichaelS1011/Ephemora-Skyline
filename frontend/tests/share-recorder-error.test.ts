// @vitest-environment jsdom
// What the recorder does when the encoder dies mid-shot.
//
// `MediaRecorder` fails in the field: a tab is backgrounded, the GPU process
// restarts, the codec refuses another frame. The browser then fires `error`
// and closes the encoder instead of `onstop`, which is the only callback the
// old code resolved the pending `stop()` from. So the shot never ended — the
// studio sat in "finalizing", the button stayed disabled, and the chunks the
// encoder had already handed over were thrown away with a message that blamed
// the user's browser for not being able to record at all.
//
// jsdom has neither WebGL nor canvas, so the compositor is driven by a fake
// 2d context that answers exactly the surface `FrameCanvas` declares, and the
// encoder by a fake `MediaRecorder` whose `stop()` does not answer by itself —
// the test decides whether the browser finishes the take or loses it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CityRecorder } from "../src/share/capture";
import { CAPTURE_FORMATS } from "../src/share/formats";

const CHUNK_BYTES = 4_096;
const FORMAT = CAPTURE_FORMATS["16x9"];

/** Bytes the fake encoder writes into its single chunk. */
class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  state: "inactive" | "recording" | "paused" = "inactive";
  readonly mimeType: string;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  stopCalls = 0;

  constructor(_stream: unknown, options: { mimeType: string }) {
    this.mimeType = options.mimeType;
    FakeMediaRecorder.instances.push(this);
  }

  start(_timeslice?: number): void {
    this.state = "recording";
    this.ondataavailable?.({ data: new Blob([new Uint8Array(CHUNK_BYTES)]) });
  }

  /** The browser acknowledges the stop; whether the take arrives is open. */
  stop(): void {
    this.stopCalls += 1;
    this.state = "inactive";
  }

  /** What the browser does when the encoder dies: `error`, and no `onstop`. */
  die(): void {
    this.state = "inactive";
    this.onerror?.(new Error("encoder died"));
  }

  /** What the browser does on a clean stop. */
  close(): void {
    this.state = "inactive";
    this.onstop?.();
  }

  /** The failure no callback reports: the encoder is gone and stays quiet. */
  vanish(): void {
    this.state = "inactive";
  }
}

/** The 2d surface `compositeFrame` and `drawCredit` actually touch. */
function fakeContext(): unknown {
  return {
    fillStyle: "",
    font: "",
    textAlign: "",
    textBaseline: "",
    drawImage: () => {},
    fillRect: () => {},
    fillText: () => {},
    measureText: (text: string) => ({ width: text.length * 8 }),
    beginPath: () => {},
    roundRect: () => {},
    fill: () => {},
  };
}

function fakeStream(): MediaStream {
  return { getVideoTracks: () => [{ stop: () => {} }] } as unknown as MediaStream;
}

let recorder: CityRecorder | null = null;

/** Let the rAF-driven framing and the first draw pass run. */
async function frames(count = 3): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}

/** A pending recorder promise that never settles is the bug, so name it. */
function settled<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) =>
      setTimeout(() => reject(new Error("the recorder never answered stop()")), 500),
    ),
  ]);
}

/**
 * A take in progress: the canvas and 2d surface jsdom lacks are stubbed, the
 * recorder is started, and the framing frames have passed. The encoder it
 * opened comes back so the test decides how the browser ends the shot.
 */
async function rolling(): Promise<{ shot: CityRecorder; encoder: FakeMediaRecorder }> {
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    fakeContext() as CanvasRenderingContext2D,
  );
  // jsdom answers `toDataURL` with a "not implemented" throw. The recorder
  // catches that on purpose, but stubbing it keeps the poster out of the
  // failure log so a red run still reads as the encoder and nothing else.
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,");
  // jsdom has no captureStream at all, so it is not spyable — it is assigned
  // and removed again in afterEach.
  HTMLCanvasElement.prototype.captureStream = () => fakeStream();

  const canvas = document.createElement("canvas");
  // Framing waits for the source to report the shot's aspect; answering it at
  // once keeps the test about the encoder and not about the one-second timeout.
  canvas.width = FORMAT.width;
  canvas.height = FORMAT.height;
  const wrapper = document.createElement("div");
  document.body.append(wrapper);

  const shot = new CityRecorder({
    format: FORMAT,
    mimeType: "video/mp4;codecs=avc1.420028",
    canvas,
    wrapper,
    frameTexts: () => [],
  });
  recorder = shot;
  shot.start();
  await frames();

  const encoder = FakeMediaRecorder.instances[0];
  if (!encoder) throw new Error("the recorder never opened an encoder");
  return { shot, encoder };
}

afterEach(() => {
  recorder?.dispose();
  recorder = null;
  FakeMediaRecorder.instances = [];
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).captureStream;
});

describe("a shot whose encoder dies", () => {
  it("ends the take that was already asked for instead of hanging", async () => {
    const { shot, encoder } = await rolling();

    const pending = shot.stop();
    encoder.die();

    const measurement = await settled(pending);
    expect(measurement.bytes).toBe(CHUNK_BYTES);
  });

  it("hands the recorded bytes to a user who stops after the error", async () => {
    const { shot, encoder } = await rolling();
    encoder.die();

    const measurement = await settled(shot.stop());
    expect(measurement.bytes).toBe(CHUNK_BYTES);
    expect(measurement.blob.size).toBe(CHUNK_BYTES);
  });

  it("keeps the error path from closing the file the browser did deliver", async () => {
    const { shot, encoder } = await rolling();

    const pending = shot.stop();
    encoder.close();

    const measurement = await settled(pending);
    expect(measurement.bytes).toBe(CHUNK_BYTES);
    expect(measurement.bytes).toBe(measurement.blob.size);
  });

  it("answers a second stop with the same file instead of a new hang", async () => {
    const { shot, encoder } = await rolling();
    encoder.die();

    const first = await settled(shot.stop());
    const again = await settled(shot.stop());

    expect(first.bytes).toBe(CHUNK_BYTES);
    expect(again.bytes).toBe(first.bytes);
    expect(again.blob.size).toBe(first.blob.size);
  });

  it("counts the bytes of a take whose encoder vanished without a callback", async () => {
    const { shot, encoder } = await rolling();
    encoder.vanish();

    const measurement = await settled(shot.stop());
    expect(measurement.bytes).toBe(CHUNK_BYTES);
    expect(measurement.bytes).toBe(measurement.blob.size);
    expect(measurement.posterDataUrl).toBeTruthy();
  });

  it("answers both stops when the second arrives before the browser closes the take", async () => {
    const { shot, encoder } = await rolling();

    // Two clicks on Stop in one frame: `useCityCapture` clears its own recorder
    // ref only after React commits, so both clicks reach the recorder while the
    // first `onstop` is still owed. The second used to overwrite the resolver
    // the first was waiting on — the first caller then waited forever.
    const first = shot.stop();
    const second = shot.stop();
    encoder.close();

    const a = await settled(first);
    const b = await settled(second);

    expect(a.bytes).toBe(CHUNK_BYTES);
    expect(b.bytes).toBe(a.bytes);
    expect(b.blob.size).toBe(a.blob.size);
  });
});
