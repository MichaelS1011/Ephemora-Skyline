import { defineConfig } from "@playwright/test";

/**
 * Browser-E2E smoke for the built page — the check that until now only a human
 * performed: does the app really render its city in a real browser?
 *
 * WHAT RUNS HERE. `npx playwright test` from the repository root. The webServer
 * below serves `frontend/dist` — the build has to exist first and must be the
 * hosted build (`VITE_HOSTED_DEMO=1`, exactly as `.github/workflows/pages.yml`
 * produces it), because that is the build a stranger sees on a static page.
 *
 * WHY THE CONFIG LIVES AT THE ROOT. The smoke tests the integrated artifact the
 * way CI serves it, not a frontend unit. At the root it stays outside the
 * frontend workspace's vitest include (`tests/**`, `src/**`), its tsconfig
 * program and its eslint TS blocks — none of which belong to this change —
 * the same way the repo's own tooling in `scripts/` sits outside them. The
 * spec therefore never counts as a Vitest test file, and the pinned counter
 * rows in README/CONTRIBUTING (`backend/tests/claims-counts.test.ts`) keep
 * their meaning: Vitest files, not browser specs.
 *
 * WEBGL IN HEADLESS CHROMIUM. Headless Chromium has no GPU: without the flags
 * below, a WebGL context either fails to create or silently falls back to a
 * black frame. Two flags switch rendering to ANGLE-on-SwiftShader — the CPU
 * rasterizer Chrome itself ships for this case:
 *
 *   --use-angle=swiftshader     select the SwiftShader backend for ANGLE,
 *                               so WebGL runs on the CPU instead of a GPU
 *   --enable-unsafe-swiftshader  Chrome ≥ 137 gates software WebGL behind this
 *                               opt-in ("unsafe" = not GPU-accelerated); the
 *                               smoke is exactly the place that wants it
 *   --disable-dev-shm-usage      CI containers mount a 64 MB /dev/shm, which
 *                               a Chromium render process exhausts
 *
 * Verified locally: with these flags the page's canvas reports a live WebGL2
 * context whose RENDERER string names SwiftShader, and the pixel sample in
 * `e2e/smoke.spec.ts` finds a rendered, non-empty city.
 */
export default defineConfig({
  testDir: "./e2e",
  // One preview server, one canvas, one city: the smoke runs serially on
  // purpose — parallel workers would share nothing and prove nothing extra.
  fullyParallel: false,
  workers: 1,
  // A red smoke must be red. The timeouts below are generous because a city
  // builds over seconds under software rendering; a retry would only hide
  // how often that budget is actually needed.
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  outputDir: "./test-results",
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
    },
    // The spec saves its own evidence screenshots into test-results/evidence;
    // these two add the failure record a human reads first.
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    // Serves the built frontend/dist. `preview` is the frontend's own script;
    // the smoke never runs a dev server or a backend — the hosted build is
    // self-sufficient (it reads the baked city from its own directory).
    // `--host 127.0.0.1`, not the default `localhost`: a name lets the
    // resolver answer ::1 first, which is exactly where vite preview binds —
    // the same trap the frontend's own /api proxy comment documents.
    command: "npm run preview --workspace frontend -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
