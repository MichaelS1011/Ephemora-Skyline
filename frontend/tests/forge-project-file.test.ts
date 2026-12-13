// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  downloadForgeProject,
  forgeProjectFileName,
  readForgeProject,
  serializeForgeProject,
  FORGE_PROJECT_SCHEMA,
} from "../src/forge/projectFile";
import { templateGraph, templateProject } from "../src/forge/templates";
import type { ForgeGraph, ForgeProject } from "../src/forge/contracts";
import { parseForgeGraph } from "../src/forge/validate";

const STORAGE_KEY = "ephemora-forge-project-v1";

async function store() {
  return (await import("../src/forge/store")).useForgeStore;
}

function forgeFile(content: string, name = "project.forge.json"): File {
  return new File([content], name, { type: "application/json" });
}

let blobs: Blob[];
let downloads: string[];

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
  blobs = [];
  downloads = [];
  Object.defineProperty(window.URL, "createObjectURL", {
    configurable: true,
    value: vi.fn((blob: Blob) => {
      blobs.push(blob);
      return `blob:forge-project-${blobs.length}`;
    }),
  });
  Object.defineProperty(window.URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
});

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
  vi.restoreAllMocks();
});

describe("FORGE project file roundtrip", () => {
  it("keeps graph and project identical across serialize → read", async () => {
    const graph = templateGraph("shop-demo", "de");
    const project = templateProject("shop-demo", "de");

    const parsed = await readForgeProject(forgeFile(serializeForgeProject(graph, project)));

    expect(parsed.graph).toEqual(graph);
    expect(parsed.project).toEqual(project);
  });

  it("roundtrips an empty project as well", async () => {
    const graph: ForgeGraph = { nodes: [], edges: [] };
    const project: ForgeProject = { kind: "blank", name: "Bäckerei Krause", templateId: "blank" };

    const parsed = await readForgeProject(forgeFile(serializeForgeProject(graph, project)));

    expect(parsed.graph).toEqual(graph);
    expect(parsed.project).toEqual(project);
  });

  it("writes pretty JSON with the declared schema field", () => {
    const text = serializeForgeProject({ nodes: [], edges: [] }, {
      kind: "website",
      name: "Studio",
      templateId: "new",
    });
    expect(JSON.parse(text)).toMatchObject({ schema: FORGE_PROJECT_SCHEMA });
    expect(text.endsWith("\n")).toBe(true);
    expect(text.split("\n")[1]).toContain('"schema"');
  });
});

describe("FORGE project file rejects broken files", () => {
  const validProject = { kind: "shop", name: "Demo-Shop", templateId: "shop-demo" };

  it("rejects content that is not JSON", async () => {
    await expect(readForgeProject(forgeFile("nope{"))).rejects.toThrow(
      /^Not valid JSON: /,
    );
  });

  it("rejects a non-object file", async () => {
    await expect(readForgeProject(forgeFile("[1,2]"))).rejects.toThrow(
      "Project file must contain a JSON object",
    );
  });

  it("rejects an unknown schema version", async () => {
    const content = JSON.stringify({
      schema: "ephemora.forge.project.v2",
      graph: { nodes: [], edges: [] },
      project: validProject,
    });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      'Unknown project schema: expected "ephemora.forge.project.v1", got "ephemora.forge.project.v2"',
    );
  });

  it("rejects a missing schema instead of guessing", async () => {
    const content = JSON.stringify({ graph: { nodes: [], edges: [] }, project: validProject });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      'Unknown project schema: expected "ephemora.forge.project.v1", got none',
    );
  });

  it("rejects a graph without node and edge arrays, naming the cause", async () => {
    const content = JSON.stringify({
      schema: FORGE_PROJECT_SCHEMA,
      graph: { nodes: [] },
      project: validProject,
    });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      "Invalid graph in project file: Forge graph must contain node and edge arrays",
    );
  });

  it("rejects a missing graph, naming the cause", async () => {
    const content = JSON.stringify({ schema: FORGE_PROJECT_SCHEMA, project: validProject });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      "Invalid graph in project file: Forge graph must be an object",
    );
  });

  it("rejects unknown catalog blocks, naming the cause", async () => {
    const content = JSON.stringify({
      schema: FORGE_PROJECT_SCHEMA,
      graph: {
        nodes: [
          {
            id: "block-1",
            catalogId: "no-such-block",
            cell: [0, 0],
            label: "Text",
            color: "#ffffff",
          },
        ],
        edges: [],
      },
      project: validProject,
    });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      "Invalid graph in project file: Unknown Forge catalog block at index 0",
    );
  });

  it("rejects invalid project metadata, naming the cause", async () => {
    const content = JSON.stringify({
      schema: FORGE_PROJECT_SCHEMA,
      graph: { nodes: [], edges: [] },
      project: { kind: "database", name: "Demo-Shop", templateId: "shop-demo" },
    });
    await expect(readForgeProject(forgeFile(content))).rejects.toThrow(
      "Invalid project metadata in project file: Invalid Forge project",
    );
  });
});

describe("FORGE project file download", () => {
  const project: ForgeProject = { kind: "shop", name: "Demo-Shop", templateId: "shop-demo" };

  it("downloads one JSON blob under the slugified project name and revokes it", async () => {
    const graph = templateGraph("shop-demo", "en");

    const fileName = downloadForgeProject(graph, project);

    expect(fileName).toBe("demo-shop.forge.json");
    expect(downloads).toEqual(["demo-shop.forge.json"]);
    expect(blobs).toHaveLength(1);
    expect(blobs[0]!.type).toBe("application/json");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(vi.mocked(window.URL.revokeObjectURL).mock.calls[0]?.[0]).toBe("blob:forge-project-1");

    const text = new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blobs[0]!);
    });
    return expect(text).resolves.toBe(serializeForgeProject(graph, project));
  });

  it.each([
    ["Mein Software-Projekt", "mein-software-projekt.forge.json"],
    ["Bäckerei Krause", "baeckerei-krause.forge.json"],
    ["   ??? / / ", "forge-project.forge.json"],
  ])("derives %j → %s", (name, expected) => {
    expect(forgeProjectFileName({ ...project, name })).toBe(expected);
  });
});

describe("FORGE store importProject", () => {
  it("replaces graph and project, recounts blocks and stays undoable", async () => {
    const useForgeStore = await store();
    const forge = useForgeStore.getState();
    forge.startBlank();
    forge.place([0, 0], "forge-text");
    forge.place([2, 0], "forge-button");
    const previous = useForgeStore.getState().graph;

    const imported = parseForgeGraph({
      nodes: [1, 2, 3, 4, 5, 6, 7].map((number) => ({
        id: `block-${number}`,
        catalogId: "forge-text",
        cell: [(number - 1) * 2, 10],
        label: "Text",
        color: "#ffffff",
      })),
      edges: [],
    });
    const importedProject: ForgeProject = {
      kind: "app",
      name: "Fremdes Projekt",
      templateId: "shared",
    };

    forge.importProject(imported, importedProject);

    const state = useForgeStore.getState();
    expect(state.graph).toEqual(imported);
    expect(state.project).toEqual(importedProject);
    expect(state.nextBlock).toBe(8);
    expect(state.phase).toBe("build");
    expect(state.notice).toEqual({
      kind: "info",
      key: "project.opened",
      vars: { name: "Fremdes Projekt" },
    });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).project.name).toBe("Fremdes Projekt");

    forge.place([14, 10], "forge-text");
    expect(useForgeStore.getState().graph.nodes.at(-1)?.id).toBe("block-8");

    forge.undo();
    expect(useForgeStore.getState().graph).toEqual(imported);
    forge.undo();
    expect(useForgeStore.getState().graph).toEqual(previous);
  });
});
