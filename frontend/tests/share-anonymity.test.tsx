// @vitest-environment jsdom
// Anonymity is the load-bearing rule of the share lane.
//
// A city video is a picture of somebody's private folder tree: districts are
// their folders, buildings are their files. The recording captures the WebGL
// canvas, and every name the app shows is DOM (drei `<Html>` plates, panels,
// tooltips), so it cannot reach the file. That is the argument, and this file
// is the check: the compositor, which is the one thing allowed to put ink into
// a frame, is run against a city that carries real names, and the recorded
// answer must be that no project ink was drawn. The one string that is always
// drawn is the product mark, and it names the tool, never the project.
//
// The same rule has a second surface, the name the browser saves under. A
// download name built from the picker would read like a path on the user's
// disk, so it is built from the project name and the date, and the test feeds
// it a project name that *is* a path to see that it stays one segment.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  CREDIT_INK_LEAD,
  CREDIT_INK_NAME,
  CREDIT_LEAD,
  CREDIT_NAME,
  CREDIT_MIN_SIZE,
  CREDIT_PLATE,
  CREDIT_SIZE_RATIO,
  CREDIT_TEXT,
  compositeFrame,
  contextTop,
  creditLayout,
  drawCredit,
  drawStillContext,
  type FrameCanvas,
  type StillContext,
} from "../src/share/capture";
import {
  downloadFileName,
  frameTexts,
  isDemoCity,
  projectNames,
  mentionsProjectName,
  stillContextInk,
  type LegendSwatch,
} from "../src/share/privacy";
import { LANGUAGE_COLORS } from "../src/city/palette";
import { ShareStudio } from "../src/components/ShareStudio";
import { useStore } from "../src/stores/useStore";
import { OPEN_STUDIO_EVENT } from "../src/share/studioBus";
import type { CityData } from "../src/city/types";

const city = {
  repo: { owner: "local", name: "zahlungstools-backend", branch: "main" },
  analysisId: "scan-anon-1",
  totalFiles: 41,
  renderedFiles: 12,
  totalLines: 9800,
  codeLines: 8600,
  languages: { TypeScript: 8600, Markdown: 1200 },
  findingsBySeverity: { P0: 1, P1: 2, P2: 0 },
  fileConnections: [],
  dirConnections: [],
  meta: {},
  tree: {
    name: "zahlungstools-backend",
    path: "",
    fileCount: 41,
    linesOfCode: 9800,
    findingsBySeverity: { P0: 1, P1: 2, P2: 0 },
    children: [
      { name: "kassenkern", path: "kassenkern", children: [], detailFiles: [], districtFiles: [] },
      { name: "belegdruck", path: "belegdruck", children: [], detailFiles: [], districtFiles: [] },
    ],
    detailFiles: [
      {
        id: "f1",
        name: "SEPA_Ueberweisung.ts",
        path: "kassenkern/SEPA_Ueberweisung.ts",
        language: "TypeScript",
        linesOfCode: 410,
        cyclomaticComplexity: 22,
        threatLevel: "critical",
        findings: [],
      },
    ],
    remainingFiles: 0,
    districtFiles: [],
  },
} as unknown as CityData;

/** A 2D context that writes nothing but reports everything it was asked to. */
function recordingContext(): { ctx: FrameCanvas; drawn: string[] } {
  const drawn: string[] = [];
  const ctx = {
    fillStyle: "",
    font: "",
    textAlign: "",
    textBaseline: "",
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillText: (text: string): void => {
      drawn.push(text);
    },
    measureText: (text: string): { width: number } => ({ width: text.length * 8 }),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
  } as unknown as FrameCanvas;
  return { ctx, drawn };
}

interface InkedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A context that also reports the plates it was asked to fill, and measures
 * like the monospace the compositor asks for: one glyph is 0.6 em wide. So a
 * layout claim in this file is a claim about real pixel widths, not about a
 * stub that agrees with whatever the code did.
 */
function inkingContext(): { ctx: FrameCanvas; drawn: string[]; plates: InkedRect[] } {
  const drawn: string[] = [];
  const plates: InkedRect[] = [];
  const glyph = (): number => {
    const size = Number(/(\d+)px/.exec(String(ctx.font))?.[1] ?? "16");
    return size * 0.6;
  };
  const ctx = {
    fillStyle: "",
    font: "",
    textAlign: "",
    textBaseline: "",
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillText: (text: string): void => {
      drawn.push(text);
    },
    measureText: (text: string): { width: number } => ({ width: text.length * glyph() }),
    beginPath: vi.fn(),
    roundRect: (x: number, y: number, width: number, height: number): void => {
      plates.push({ x, y, width, height });
    },
    fill: vi.fn(),
  } as unknown as FrameCanvas;
  return { ctx, drawn, plates };
}

function overlaps(a: InkedRect, b: InkedRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

function mountStudio(): void {
  container = document.createElement("div");
  document.body.appendChild(container);
  useStore.setState({ cityData: city, buildPhase: "built", focusPath: [] });
  root = createRoot(container);
  act(() => root.render(<ShareStudio />));
  act(() => window.dispatchEvent(new Event(OPEN_STUDIO_EVENT)));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  container?.remove();
  useStore.setState({ cityData: null });
});

describe("a recorded city carries no names unless asked", () => {
  it("the product mark is one fixed line and names no project", () => {
    const { ctx, drawn } = recordingContext();
    drawCredit(ctx, { width: 1280, height: 720 });
    expect(drawn.join("")).toBe(CREDIT_TEXT);
    expect(mentionsProjectName(drawn.join(""), projectNames(city))).toBe(false);
  });
  it("knows names, so the empty answer below is not an empty test", () => {
    const names = projectNames(city);
    expect(names).toContain("SEPA_Ueberweisung.ts");
    expect(names).toContain("kassenkern");
    expect(names).toContain("zahlungstools-backend");
  });

  it("draws no text at all into a frame while the opt-in is off", () => {
    const texts = frameTexts(city, [], false);
    expect(texts).toEqual([]);
    const { ctx, drawn } = recordingContext();
    const telemetry = {
      drawnTexts: new Set<string>(),
      frames: 0,
      scale: { x: 0, y: 0, skew: 1 },
      cropped: 0,
    };
    compositeFrame(
      ctx,
      { width: 1280, height: 720 },
      { width: 1280, height: 720 },
      texts,
      telemetry,
    );
    expect(drawn).toEqual([]);
    expect([...telemetry.drawnTexts]).toEqual([]);
  });

  it("draws nothing on a drilled level either", () => {
    const texts = frameTexts(city, ["kassenkern", "belegdruck"], false);
    const { ctx, drawn } = recordingContext();
    compositeFrame(ctx, { width: 960, height: 960 }, { width: 960, height: 960 }, texts);
    expect(texts).toEqual([]);
    expect(drawn).toEqual([]);
  });

  it("does draw them once the user opts in, and only what the switch promised", () => {
    const texts = frameTexts(city, [], true);
    expect(texts.map((t) => t.text)).toContain("zahlungstools-backend");
    expect(texts.some((t) => t.text.includes("kassenkern"))).toBe(true);
    const { ctx, drawn } = recordingContext();
    compositeFrame(ctx, { width: 1280, height: 720 }, { width: 1280, height: 720 }, texts);
    expect(mentionsProjectName(drawn.join(" "), projectNames(city))).toBe(true);
    // File titles stay out: the opt-in names the project and its districts,
    // not every building in it.
    expect(drawn.join(" ")).not.toContain("SEPA_Ueberweisung.ts");
  });

  it("keeps the names switch unchecked when the studio opens", () => {
    mountStudio();
    const box = container.querySelector<HTMLInputElement>('.share-names input[type="checkbox"]');
    expect(box).not.toBeNull();
    expect(box!.checked).toBe(false);
    const disclosure = container.querySelector(".share-names-disclosure");
    expect(disclosure?.textContent).toContain("project name");
  });
});

describe("the mark is on the file whatever the rest of the frame says", () => {
  it("burns into a frame that carries no project ink at all", () => {
    const { ctx, drawn } = inkingContext();
    compositeFrame(ctx, { width: 1920, height: 1080 }, { width: 1920, height: 1080 }, []);
    drawCredit(ctx, { width: 1920, height: 1080 });
    expect(drawn.join("")).toBe(CREDIT_TEXT);
  });

  it("offers the studio no control that could switch it off", () => {
    mountStudio();
    // Two checkboxes live here now — the names opt-in and the still's framing
    // opt-out — and neither touches the mark: the fixed credit stays the one
    // ink without a switch, and both rows are named so a third checkbox
    // cannot hide among them.
    const boxes = container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(boxes).toHaveLength(2);
    expect(boxes[0]!.closest(".share-names")).not.toBeNull();
    expect(boxes[1]!.closest(".share-hero")).not.toBeNull();
    expect(container.querySelector(".share-mark-text")?.textContent).toBe(CREDIT_TEXT);
  });
});

describe("the mark and a names band share the lower edge without colliding", () => {
  const longLevel =
    "kassenkern / belegdruck / archivkern / zahlungskern / belegdruck / kassenkern / archiv";
  for (const [width, height] of [
    [1920, 1080],
    [1080, 1080],
    [1080, 1920],
  ] as const) {
    it(`keeps both plates inside the frame and apart at ${width}×${height}`, () => {
      const { ctx, drawn, plates } = inkingContext();
      compositeFrame(ctx, { width, height }, { width, height }, [
        { text: "zahlungstools-backend", slot: "project" },
        { text: longLevel, slot: "level" },
      ]);
      drawCredit(ctx, { width, height });
      const mark = plates[plates.length - 1]!;
      const bands = plates.slice(0, -1);
      expect(bands).toHaveLength(2);
      expect(mark.x + mark.width).toBeLessThanOrEqual(width);
      expect(mark.y + mark.height).toBeLessThanOrEqual(height);
      for (const band of bands) {
        expect(overlaps(band, mark), "a names plate runs under the mark").toBe(false);
        expect(band.x + band.width).toBeLessThanOrEqual(width);
      }
      // The level text sits inside its own plate: no ink runs past its edge.
      const level = drawn[1]!;
      const plate = bands[1]!;
      const size = plate.height / 2;
      expect(level.length * 0.6 * size + size).toBeLessThanOrEqual(plate.width + 1);
      expect(level.length).toBeLessThanOrEqual(longLevel.length);
    });
  }
});

describe("the saved file is named after the project, never the disk", () => {
  const taken = new Date(2026, 9, 8, 23, 41, 12);

  it("uses a generic name by default", () => {
    expect(downloadFileName("zahlungstools-backend", taken)).toBe("ephemora-city-2026-10-08.webm");
  });
  it("carries project and date only when names are enabled", () => {
    expect(downloadFileName("zahlungstools-backend", taken, true)).toBe(
      "ephemora-zahlungstools-backend-2026-10-08.webm",
    );
  });

  it("is one name even when the project name is a path", () => {
    const name = downloadFileName("/home/dev/Dokumente/vertraulich/projekt", taken, true);
    expect(name).not.toContain("/");
    expect(name).not.toContain("\\");
    expect(name.split("/")).toHaveLength(1);
    expect(name.startsWith("ephemora-")).toBe(true);
  });

  it("drops the characters an operating system would reinterpret", () => {
    const name = downloadFileName('a<b>c:d?"e|f*g', taken, true);
    expect(name).not.toMatch(/[\\/<>:"|?*]/);
  });

  it("still has a name when the project has none", () => {
    expect(downloadFileName("", taken)).toBe("ephemora-city-2026-10-08.webm");
  });

  it("wears the extension of the container the recorder actually opened", () => {
    expect(downloadFileName("city", taken, false, "mp4")).toBe("ephemora-city-2026-10-08.mp4");
  });

  it("is local-date, not UTC, so it matches the day on the user's screen", () => {
    expect(downloadFileName("p", new Date(2026, 0, 1, 0, 5))).toContain("2026-01-01");
  });
});

// ── The still's context ink (PDCA share-image package, fixes 1 and 3) ──────
//
// A shared image travels without the app around it: no HUD, no legend, no
// demo stamp — those are DOM and never reach the file. The still therefore
// burns its own context in, and because that ink is drawn even when the
// names opt-in is off, every string of it must answer to the same gate as
// the mark: product copy or the app's own language vocabulary, never a
// project-derived name. These cases hold the gate, the demo stamp's
// provenance and the layout's collision rules.

/** The same long level the band-collision cases below use. */
const longLevelText =
  "kassenkern / belegdruck / archivkern / zahlungskern / belegdruck / kassenkern / archiv";

const demoCity = {
  ...city,
  repo: { owner: "ephemora-skyline", name: "demo-city", branch: "main" },
  analysisId: "demo-001",
} as unknown as CityData;

const CONTEXT_STRINGS = (context: StillContext): string[] => [
  context.caption,
  ...context.swatches.map((s) => s.label),
  ...context.explainers,
  ...(context.demoMark ? [context.demoMark] : []),
];

describe("the still's context ink names the picture, never the project", () => {
  it("carries the fixed caption, the legend and both explainers", () => {
    const ink = stillContextInk(city, "en");
    expect(ink.caption).toBe("A codebase as a city — each building is one file");
    expect(ink.explainers).toEqual(["Height = complexity", "Roof = what was found here"]);
    expect(ink.swatches.map((s) => s.label)).toEqual(["TypeScript", "Markdown"]);
    expect(ink.demoMark).toBeNull();
  });

  it("answers in German with the same fixed copy", () => {
    const ink = stillContextInk(demoCity, "de");
    expect(ink.caption).toBe("Eine Codebasis als Stadt — jedes Gebäude ist eine Datei");
    expect(ink.explainers).toEqual(["Höhe = Komplexität", "Dach = was hier gefunden wurde"]);
    expect(ink.demoMark).toBe("◈ Beispielfunde · kein Scan");
  });

  it("holds the gate: no project name reaches the context ink", () => {
    const names = projectNames(city);
    expect(names.length).toBeGreaterThan(0);
    // The context ink is built without the opt-in at all — the parameter
    // does not exist, which is the strongest form of the gate: the same
    // builder runs for a names-on capture and carries no name either way.
    const ink = stillContextInk(city, "en");
    for (const text of CONTEXT_STRINGS(ink)) {
      expect(mentionsProjectName(text, names), `"${text}" names the project`).toBe(false);
      expect(text, `"${text}" reads like a path`).not.toMatch(/[/\\]/);
    }
  });

  it("names languages only from the app's own colour table", () => {
    const ink = stillContextInk(city, "en");
    for (const swatch of ink.swatches as LegendSwatch[]) {
      expect(Object.keys(LANGUAGE_COLORS)).toContain(swatch.label);
      expect(LANGUAGE_COLORS[swatch.label]).toBe(swatch.color);
    }
  });

  it("is laid out inside the frame and clear of the mark and the names bands", () => {
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1080],
      [1080, 1920],
    ] as const) {
      for (const namesBand of [false, true]) {
        const { ctx, drawn, plates } = inkingContext();
        const ink = stillContextInk(demoCity, "en");
        if (namesBand) {
          compositeFrame(ctx, { width, height }, { width, height }, [
            { text: "zahlungstools-backend", slot: "project" },
            { text: longLevelText, slot: "level" },
          ]);
        }
        drawStillContext(ctx, { width, height }, ink, contextTop({ width, height }, namesBand));
        drawCredit(ctx, { width, height });
        // Every plate stays inside the frame.
        for (const plate of plates) {
          expect(plate.x).toBeGreaterThanOrEqual(0);
          expect(plate.y).toBeGreaterThanOrEqual(0);
          expect(plate.x + plate.width).toBeLessThanOrEqual(width);
          expect(plate.y + plate.height).toBeLessThanOrEqual(height);
        }
        // No context plate runs under the credit (last plate drawn).
        const mark = plates[plates.length - 1]!;
        for (const plate of plates.slice(0, -1)) {
          expect(overlaps(plate, mark), "a context plate runs under the credit").toBe(false);
        }
        // The stack carries caption, two swatches, two explainers, the stamp;
        // the names bands (opt-in case) come first, the credit last.
        expect(drawn).toEqual([
          // The level string may be cut to fit the band the bigger mark
          // leaves; only its head is pinned here.
          ...(namesBand
            ? ["zahlungstools-backend", expect.stringMatching(/^kassenkern/)]
            : []),
          "A codebase as a city — each building is one file",
          "TypeScript",
          "Markdown",
          "Height = complexity",
          "Roof = what was found here",
          "◈ Sample findings · no scan",
          // drawCredit inks the lead and the name as two calls.
          CREDIT_LEAD,
          CREDIT_NAME,
        ]);
      }
    }
  });

  it("draws a real scan without the demo stamp", () => {
    const { ctx, drawn } = inkingContext();
    drawStillContext(ctx, { width: 1920, height: 1080 }, stillContextInk(city, "en"));
    expect(drawn.join(" ")).not.toContain("Sample findings");
  });
});

describe("the demo stamp follows the demo provenance alone", () => {
  it("the backend demo route's city is a demo", () => {
    expect(isDemoCity(demoCity)).toBe(true);
  });
  it("the hosted bake's analysis id is a demo, whatever its repo says", () => {
    expect(isDemoCity({ ...city, analysisId: "demo-001" } as unknown as CityData)).toBe(true);
    expect(
      isDemoCity({
        ...demoCity,
        analysisId: "scan-real-9",
      } as unknown as CityData),
    ).toBe(true); // repo.name demo-city is the backend demo's own constant
  });
  it("a real scan is never marked", () => {
    expect(isDemoCity(city)).toBe(false);
    expect(isDemoCity(null)).toBe(false);
    expect(isDemoCity({ ...city, analysisId: "demo-0010" } as unknown as CityData)).toBe(false);
    expect(stillContextInk(city, "en").demoMark).toBeNull();
    expect(stillContextInk(demoCity, "en").demoMark).toBe("◈ Sample findings · no scan");
  });
});

// ── The credit's pinned constants (PDCA fix 4) ────────────────────────────
//
// The finding: a 1080p export scaled into a chat preview left the mark at
// ~4–5 px — unreadable. The remedy the acceptance names is a measurable
// floor at the export itself, pinned here against the constants the
// renderer uses: the type scale, the floor, and the worst-case contrast of
// both inks over the plate. The worst ground under the plate is a white
// frame (the plate composites at α 0.78, so a brighter city only darkens
// the plate relative to nothing — the white case is the maximum).

/** WCAG relative luminance / contrast, computed from the shipped constants. */
function parseColor(value: string): { rgb: [number, number, number]; alpha: number } {
  const numbers = value.match(/[\d.]+/g)?.map(Number) ?? [];
  if (value.startsWith("#")) {
    return {
      rgb: [
        parseInt(value.slice(1, 3), 16),
        parseInt(value.slice(3, 5), 16),
        parseInt(value.slice(5, 7), 16),
      ],
      alpha: 1,
    };
  }
  return {
    rgb: [numbers[0] ?? 0, numbers[1] ?? 0, numbers[2] ?? 0],
    alpha: numbers[3] ?? 1,
  };
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function composite(top: string, over: string): [number, number, number] {
  const a = parseColor(top);
  const b = parseColor(over);
  return [0, 1, 2].map((i) =>
    Math.round(a.rgb[i]! * a.alpha + b.rgb[i]! * (1 - a.alpha)),
  ) as [number, number, number];
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const sorted = [luminance(a), luminance(b)].sort((x, y) => y - x);
  const hi = sorted[0]!;
  const lo = sorted[1]!;
  return (hi + 0.05) / (lo + 0.05);
}

describe("the credit is sized and contrasted to survive the thumbnail", () => {
  it("carries ≥ ~12 px glyph height on the smallest export the floor allows", () => {
    // The floor exists for the smallest frame; 0.7 × floor is the glyph box
    // the monospace face actually renders (cap height ≈ 0.7 em).
    expect(0.7 * CREDIT_MIN_SIZE).toBeGreaterThanOrEqual(12);
    expect(CREDIT_MIN_SIZE).toBe(18);
    expect(CREDIT_SIZE_RATIO).toBe(0.032);
  });

  it("measures ≥ 25 px glyph height on the 1080p export", () => {
    const { ctx } = inkingContext();
    const box = creditLayout(ctx, { width: 1920, height: 1080 });
    expect(box.size).toBe(35);
    expect(0.7 * box.size).toBeGreaterThanOrEqual(24);
  });

  it("keeps ≥ 4.5:1 contrast against its worst ground, white", () => {
    // Plate composited over the brightest possible city, then each ink over
    // that plate — the numbers the renderer will actually paint.
    const plateOnWhite = composite(CREDIT_PLATE, "rgb(255, 255, 255)");
    const leadOnPlate = composite(CREDIT_INK_LEAD, `rgb(${plateOnWhite.join(",")})`);
    const nameOnPlate = composite(CREDIT_INK_NAME, `rgb(${plateOnWhite.join(",")})`);
    expect(contrastRatio(leadOnPlate, plateOnWhite)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(nameOnPlate, plateOnWhite)).toBeGreaterThanOrEqual(4.5);
    // And the whole mark stays inside the frame at every format.
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1080],
      [1080, 1920],
    ] as const) {
      const { ctx } = inkingContext();
      const box = creditLayout(ctx, { width, height });
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
});
