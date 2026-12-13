/**
 * Project file — one `.forge.json` carries a whole BUILD project (graph plus
 * metadata) so it can be backed up, shared and re-opened. The same fail-closed
 * parsers that guard localStorage and the exported ZIP decide what may enter,
 * so a file that the editor refuses can never differ from one PLAY refuses.
 */
import type { ForgeGraph, ForgeProject } from "./contracts";
import { parseForgeGraph, parseForgeProject } from "./validate";

export const FORGE_PROJECT_SCHEMA = "ephemora.forge.project.v1";

function causeMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Blob.text() is not implemented everywhere a File can appear (e.g. jsdom). */
function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export function serializeForgeProject(graph: ForgeGraph, project: ForgeProject): string {
  return `${JSON.stringify({ schema: FORGE_PROJECT_SCHEMA, graph, project }, null, 2)}\n`;
}

function slugifyName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[äöüß]/g, (character) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" })[character] ?? character)
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return slug || "forge-project";
}

export function forgeProjectFileName(project: ForgeProject): string {
  return `${slugifyName(project.name)}.forge.json`;
}

/** Same download mechanics as the ZIP fallback in codegen.writeProject. */
export function downloadForgeProject(graph: ForgeGraph, project: ForgeProject): string {
  const fileName = forgeProjectFileName(project);
  const blob = new Blob([serializeForgeProject(graph, project)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return fileName;
}

/** Reads and fully validates a `.forge.json`; throws with the exact cause. */
export async function readForgeProject(
  file: File,
): Promise<{ graph: ForgeGraph; project: ForgeProject }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFileText(file));
  } catch (error) {
    throw new Error(`Not valid JSON: ${causeMessage(error)}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Project file must contain a JSON object");
  }
  const schema = (parsed as { schema?: unknown }).schema;
  if (schema !== FORGE_PROJECT_SCHEMA) {
    throw new Error(
      `Unknown project schema: expected "${FORGE_PROJECT_SCHEMA}", got ${
        typeof schema === "string" ? `"${schema}"` : "none"
      }`,
    );
  }
  const candidate = parsed as { graph?: unknown; project?: unknown };
  let graph: ForgeGraph;
  try {
    graph = parseForgeGraph(candidate.graph);
  } catch (error) {
    throw new Error(`Invalid graph in project file: ${causeMessage(error)}`);
  }
  let project: ForgeProject;
  try {
    project = parseForgeProject(candidate.project);
  } catch (error) {
    throw new Error(`Invalid project metadata in project file: ${causeMessage(error)}`);
  }
  return { graph, project };
}
