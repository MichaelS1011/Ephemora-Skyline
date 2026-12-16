/** Shared motion preferences and easings for the world's frame loops. */

// Queried once per module: the frame loops must not re-run matchMedia. The
// change listener keeps the flag current for the lifetime of the page.
const reducedMotionQuery =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : undefined;
let prefersReducedMotionFlag = reducedMotionQuery?.matches ?? false;
reducedMotionQuery?.addEventListener("change", (event) => {
  prefersReducedMotionFlag = event.matches;
});

export function prefersReducedMotion(): boolean {
  return prefersReducedMotionFlag;
}

/** Ease-out-back: overshoots slightly, then settles — a block lands, not fades. */
export function easeOutBack(progress: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = Math.min(Math.max(progress, 0), 1);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
