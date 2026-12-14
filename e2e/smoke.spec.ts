import { expect, test, type Page } from "@playwright/test";

/**
 * The browser smoke: does the built page render its city in a real browser?
 *
 * Two checks a unit test cannot make, run against the hosted build
 * (`VITE_HOSTED_DEMO=1`, served from `frontend/dist` by the config's
 * webServer — see playwright.config.ts):
 *
 *  1. The landing loads and sits on a live WebGL canvas (the empty world).
 *  2. The hosted permalink `?city=demo-001` loads the baked city, and that
 *     city RENDERS — not black, not empty. This is the fact
 *     `frontend/tests/hosted-demo.test.ts` names in its header comment as the
 *     thing "no unit test can check": it was measured in a real Chromium once
 *     and quoted in a commit message; now it is measured on every run.
 *
 * HOW "NOT BLACK, NOT EMPTY" IS MEASURED. The canvas belongs to three.js
 * (`preserveDrawingBuffer` is off), so reading pixels off the WebGL context
 * after the fact yields zeros by design — a false "empty". The sample instead
 * takes a page screenshot, which the browser compositor produces from what is
 * actually on screen, WebGL included, and decodes it inside the page into a
 * 2D canvas to read the pixels. Two numbers decide:
 *
 *  - distinctColors: colours after quantising each channel to 4 bits. A black
 *    or blank frame has a handful; a city with sky, fog, districts and lit
 *    towers has hundreds.
 *  - nonBackgroundShare: the share of pixels that differ from the frame's
 *    modal (background) colour. A flat page is ~0; a risen city covers the
 *    viewport.
 *
 * Thresholds are pinned far below what a healthy render measures so the check
 * fails only on the defect it exists for, never on rendering variance between
 * machines. The demo city builds over a few seconds of animation, so the
 * sample polls until the render clears the bar (or the budget runs out and
 * the last numbers fail the assertion).
 */

/** The one city a hosted page serves — `HOSTED_DEMO_ID` in src/demo/hosted.ts. */
const DEMO_CITY_ID = "demo-001";

/** Evidence screenshots the CI workflow uploads for a human to look at. */
const EVIDENCE_DIR = "test-results/evidence";

type WebGLProbe = {
  canvases: number;
  contextType: "webgl2" | "webgl";
  drawingBufferWidth: number;
  drawingBufferHeight: number;
  renderer: string;
  unmaskedRenderer: string;
  glVersion: string;
};

/**
 * Walk the page's canvases and return the facts about the first one that
 * carries a WebGL context. Asking a canvas for the context type it already
 * has is a no-op (same object back); asking for the wrong type returns null
 * — so this probe cannot disturb the render it inspects.
 */
async function probeWebGL(page: Page): Promise<WebGLProbe> {
  const probe = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll("canvas")];
    for (const canvas of canvases) {
      const gl2 = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
      const gl = gl2 ?? (canvas.getContext("webgl") as WebGLRenderingContext | null);
      if (!gl) continue;
      // The unmasked renderer names the actual backend ("SwiftShader" under
      // the config's flags); the extension is optional, so the field may stay
      // empty on a future Chromium that dropped it.
      // The unmasked renderer names the actual backend ("SwiftShader" under
      // the config's flags); the extension is optional, so the field may stay
      // empty on a future Chromium that dropped it.
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        canvases: canvases.length,
        contextType: gl2 ? ("webgl2" as const) : ("webgl" as const),
        drawingBufferWidth: gl.drawingBufferWidth,
        drawingBufferHeight: gl.drawingBufferHeight,
        renderer: String(gl.getParameter(gl.RENDERER)),
        unmaskedRenderer: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "",
        glVersion: String(gl.getParameter(gl.VERSION)),
      };
    }
    return null;
  });
  expect(probe, "no canvas on the page exposes a WebGL context").toBeTruthy();
  expect(
    probe!.drawingBufferWidth,
    "the WebGL drawing buffer has no width — the canvas never sized",
  ).toBeGreaterThan(0);
  expect(
    probe!.drawingBufferHeight,
    "the WebGL drawing buffer has no height — the canvas never sized",
  ).toBeGreaterThan(0);
  return probe!;
}

type PixelStats = {
  width: number;
  height: number;
  /** share of pixels whose quantised colour is not the frame's modal colour */
  nonBackgroundShare: number;
  /** count of distinct quantised colours in the frame */
  distinctColors: number;
};

/** Screenshot → decode in the page → colour statistics (see file header). */
async function samplePixels(page: Page): Promise<PixelStats> {
  const shot = await page.screenshot({ type: "png" });
  const dataUrl = `data:image/png;base64,${shot.toString("base64")}`;
  const stats = await page.evaluate(async (src) => {
    // createImageBitmap decodes off the main thread and cannot be wedged by
    // the render loop; an Image element under a busy software-rendered frame
    // loop was measured to sit on onload for minutes.
    const blob = await (await fetch(src)).blob();
    const bmp = await createImageBitmap(blob);
    const w = bmp.width;
    const h = bmp.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("the pixel sample found no 2d context to decode into");
    }
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const { data } = ctx.getImageData(0, 0, w, h);
    const buckets = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]! >> 4;
      const g = data[i + 1]! >> 4;
      const b = data[i + 2]! >> 4;
      const key = (r << 8) | (g << 4) | b;
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }
    // 4,096 = the whole 4-bit-per-channel colour space (8-bit channels
    // quantised to 4 bits). This function is serialized into the page, so it
    // reads no outer constant — the bound is stated here.
    if (buckets.size > 4_096) {
      throw new Error("the quantised colour space overflowed — check the sampler");
    }
    let modal = 0;
    for (const count of buckets.values()) {
      if (count > modal) modal = count;
    }
    return {
      width: w,
      height: h,
      nonBackgroundShare: 1 - modal / (w * h),
      distinctColors: buckets.size,
    };
  }, dataUrl);
  expect(stats.width, "the screenshot sampled no pixels").toBeGreaterThan(0);
  return stats;
}

/** The bar a real city render clears with room to spare (see file header). */
const RENDER_IS_ALIVE = {
  minDistinctColors: 32,
  minNonBackgroundShare: 0.2,
};

test.describe("the hosted build renders in a real browser", () => {
  test("the landing loads on the empty world's live WebGL canvas", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1#landing-title")).toBeVisible();
    // WorldCanvas is a lazy chunk — its canvas appears once the 3D code loaded.
    await expect(page.locator("canvas").first()).toBeVisible();
    const probe = await probeWebGL(page);
    // Recorded, not pinned: the RENDERER string is spelled per platform. What
    // must hold everywhere is the live context above, and the pixel check in
    // the next test; this line is what a human reads in the run log.
    console.log(`webgl on landing: ${JSON.stringify(probe)}`);
    await page.screenshot({ path: `${EVIDENCE_DIR}/landing.png` });
  });

  test("the demo permalink rises a city that renders — not black, not empty", async ({ page }) => {
    // The budget a fresh machine needs: headless Chromium has no shader cache
    // (CI runners never do), so the first city frames compile the whole three.js
    // shader set under SwiftShader on the CPU — minutes, once. The sampling
    // loop below then spends at most ~40 s on the city build animation.
    test.setTimeout(420_000);
    await page.goto(`/?city=${DEMO_CITY_ID}`);
    // The in-city HUD mounts only after the baked city loaded (App.tsx renders
    // .construction-ui when a city is on screen) — the permalink answered.
    await expect(page.locator(".construction-ui")).toBeVisible();
    const probe = await probeWebGL(page);
    console.log(`webgl on city: ${JSON.stringify(probe)}`);

    // The city builds over seconds of animation; sample until the render
    // clears the bar, and fail with the last numbers if it never does. The
    // 2 s pace keeps the loop out of the construction burst's way — under
    // software rendering each sample costs seconds while towers rise.
    let stats: PixelStats | null = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      stats = await samplePixels(page);
      if (
        stats.distinctColors >= RENDER_IS_ALIVE.minDistinctColors &&
        stats.nonBackgroundShare >= RENDER_IS_ALIVE.minNonBackgroundShare
      ) {
        break;
      }
      await page.waitForTimeout(2_000);
    }
    expect(stats, "the pixel sampler never produced a sample — see the probe above").toBeTruthy();
    console.log(`pixel sample: ${JSON.stringify(stats)}`);
    expect(
      stats!.distinctColors,
      `the city frame holds only ${stats!.distinctColors} quantised colours — a render this ` +
        `flat is a black or blank canvas (bar: ${RENDER_IS_ALIVE.minDistinctColors})`,
    ).toBeGreaterThanOrEqual(RENDER_IS_ALIVE.minDistinctColors);
    expect(
      stats!.nonBackgroundShare,
      `only ${(stats!.nonBackgroundShare * 100).toFixed(1)}% of the frame differs from its ` +
        `background colour — the city is not on screen (bar: ${RENDER_IS_ALIVE.minNonBackgroundShare})`,
    ).toBeGreaterThanOrEqual(RENDER_IS_ALIVE.minNonBackgroundShare);
    await page.screenshot({ path: `${EVIDENCE_DIR}/demo-city.png` });
  });
});
