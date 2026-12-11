import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RENDERER_FAMILIES } from "../src/forge/contracts";
import { adapterSource, rendererFamilies } from "../src/forge/adapterSource";

/**
 * The inspector prints the renderer case a block really runs, cut out of
 * `runtime.tsx`. A slice that silently goes empty would print nothing while the
 * panel still claims a code block, so every family has to resolve to a complete
 * piece of JSX and the switch has to hold exactly the families the catalog can
 * name.
 */
const runtimePath = fileURLToPath(new URL("../src/forge/runtime.tsx", import.meta.url));
const runtimeSource = readFileSync(runtimePath, "utf8");

const SWITCH_HEAD = "    switch (family) {";
const caseMarkers = [...runtimeSource.matchAll(/^ {6}case "([a-z]+)":/gm)].map(
  (match) => match[1]!,
);

describe("adapterSource", () => {
  it("names every family the catalog can use", () => {
    expect(rendererFamilies()).toEqual(RENDERER_FAMILIES);
  });

  it("holds the families the switch runs, in the order it runs them", () => {
    expect(caseMarkers).toEqual([...RENDERER_FAMILIES]);
  });

  it("cuts a complete piece of JSX for every family", () => {
    for (const family of RENDERER_FAMILIES) {
      const code = adapterSource(family);
      expect(code, family).not.toBeNull();
      expect(code!.startsWith(`      case "${family}":`), family).toBe(true);
      expect(/[)};]\s*$/.test(code!), `${family} is cut short`).toBe(true);
      expect(code!.includes("<"), family).toBe(true);
    }
  });

  it("keeps the slices apart, so none runs into the next case", () => {
    for (const family of RENDERER_FAMILIES) {
      const code = adapterSource(family)!;
      for (const other of RENDERER_FAMILIES) {
        if (other === family) continue;
        expect(code.includes(`case "${other}":`), `${family} holds ${other}`).toBe(false);
      }
      expect(code.includes("default:")).toBe(false);
    }
  });

  it("covers the whole switch body, leaving only the fallback branch", () => {
    const found = runtimeSource.indexOf(SWITCH_HEAD);
    expect(found).toBeGreaterThanOrEqual(0);
    const head = found + SWITCH_HEAD.length;
    const tail = runtimeSource.indexOf("\n    }", head);
    expect(tail).toBeGreaterThan(head);
    let rest = runtimeSource.slice(head, tail);
    let cursor = 0;
    for (const family of RENDERER_FAMILIES) {
      const code = adapterSource(family)!;
      const at = rest.indexOf(code, cursor);
      expect(at, `${family} is not where the switch puts it`).toBeGreaterThanOrEqual(cursor);
      expect(rest.slice(cursor, at).trim(), `gap before ${family}`).toBe("");
      cursor = at + code.length;
    }
    expect(rest.slice(cursor).trim().startsWith("default:")).toBe(true);
  });
});
