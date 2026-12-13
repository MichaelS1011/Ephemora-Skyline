/** The BUILD export must land in files the existing Skyline analyzer actually reads. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isScannedPath } from "../src/services/analyzer/orchestrator.js";

const dir = path.resolve(import.meta.dirname, "../../frontend/src/forge");
const source = readFileSync(path.join(dir, "codegen.ts"), "utf8");
const exportedPaths = [...source.matchAll(/path:\s*"([^"]+)"/g)].map((match) => match[1]!);
const sources = exportedPaths.filter((file) => !file.endsWith(".md"));
const docs = exportedPaths.filter((file) => file.endsWith(".md"));
/** Every module codegen copies 1:1 into the export (the `?raw` imports). */
const copiedModules = [...source.matchAll(/from\s+"\.\/([^"?]+)\?raw"/g)].map(
  (match) => `src/${match[1]!}`,
);

const resolveRelative = (fromModule: string, spec: string): string[] => {
  const base = path.posix.join(path.posix.dirname(fromModule), spec);
  return [base, `${base}.ts`, `${base}.tsx`, `${base}.css`, `${base}.json`, `${base}/index.ts`];
};

describe("FORGE export → Skyline analyzer", () => {
  it("writes only analyzer-readable source files", () => {
    expect(sources.length).toBeGreaterThanOrEqual(9);
    expect(sources).toContain("src/runtime.tsx");
    expect(sources).toContain("src/catalog.ts");
    expect(sources).toContain("src/graph.json");
    // The vite/client reference is what makes the CSS import in runtime.tsx
    // typecheck (`tsc --noEmit`) inside every exported project.
    expect(sources).toContain("src/vite-env.d.ts");
    for (const file of sources) expect(isScannedPath(file), file).toBe(true);
  });

  it("exports every relative import of every copied module, recursively", () => {
    // Not just runtime.tsx: whenever validate.ts, i18n.ts or catalog.ts grow a
    // new local module, the export must already carry it.
    const exported = new Set(exportedPaths);
    const queue = [...copiedModules];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const modulePath = queue.pop()!;
      if (visited.has(modulePath)) continue;
      visited.add(modulePath);
      expect(exported.has(modulePath), `${modulePath} missing in export`).toBe(true);
      const content = readFileSync(path.join(dir, path.posix.basename(modulePath)), "utf8");
      for (const match of content.matchAll(
        /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+)["']/g,
      )) {
        const spec = match[1] ?? "";
        const resolved = resolveRelative(modulePath, spec).find((candidate) =>
          exported.has(candidate),
        );
        expect(
          resolved,
          `${spec} imported by ${modulePath} is missing in the export`,
        ).toBeDefined();
        if (resolved?.endsWith(".ts") || resolved?.endsWith(".tsx")) queue.push(resolved);
      }
    }
  });

  it("exports every module the generated entry point imports", () => {
    const exported = new Set(exportedPaths);
    const template = source.match(/path:\s*"src\/main\.tsx",\s*content:\s*`([^`]*)`/)?.[1] ?? "";
    expect(template).toContain("./runtime");
    for (const match of template.matchAll(/from\s+"(\.[^"]+)"/g)) {
      const spec = match[1] ?? "";
      const resolved = resolveRelative("src/main.tsx", spec).find((candidate) =>
        exported.has(candidate),
      );
      expect(resolved, `${spec} missing in export`).toBeDefined();
    }
  });

  it("keeps docs out of the analyzer on purpose", () => {
    // SUPPORTED_EXTENSIONS has no .md; docs are readable by the user, not the scanner.
    expect(docs).toEqual(["README.md", "NOTICE.md"]);
  });

  it("never writes outside the exported project root", () => {
    for (const file of exportedPaths) {
      expect(file.startsWith("/") || file.includes(".."), file).toBe(false);
    }
  });
});
