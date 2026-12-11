/**
 * The renderer case a block actually runs, cut out of `runtime.tsx` itself.
 *
 * The inspector must not describe the code with a second description: the text
 * below is the slice of the switch the running preview executes, read from the
 * same file the export ships. When `runtime.tsx` changes shape the slices go
 * empty and the inspector says so instead of printing a stale snippet.
 */
import runtimeSource from "./runtime.tsx?raw";
import { RENDERER_FAMILIES, type RendererFamily } from "./contracts";

const SWITCH_HEAD = "    switch (family) {";
const CASE_HEAD = '      case "';
const NEXT_CASE = /\n {6}case "|\n {6}default:/;

function slice(family: RendererFamily): string | null {
  const head = runtimeSource.indexOf(SWITCH_HEAD);
  if (head < 0) return null;
  const marker = `${CASE_HEAD}${family}":`;
  const from = runtimeSource.indexOf(marker, head);
  if (from < 0) return null;
  const body = runtimeSource.slice(from + marker.length);
  const next = body.search(NEXT_CASE);
  const code = (marker + body.slice(0, next < 0 ? body.length : next)).trimEnd();
  return code.length > marker.length ? code : null;
}

const cache = new Map<RendererFamily, string | null>();

/** The JSX case for one renderer family, or null when the source no longer holds it. */
export function adapterSource(family: RendererFamily): string | null {
  if (!cache.has(family)) cache.set(family, slice(family));
  return cache.get(family) ?? null;
}

/** Every family the catalog can name, for the test that holds the slices open. */
export function rendererFamilies(): readonly RendererFamily[] {
  return RENDERER_FAMILIES;
}
