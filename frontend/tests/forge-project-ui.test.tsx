// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { ForgeApp } from "../src/forge/ForgeApp";
import { useForgeStore } from "../src/forge/store";
import { useStore } from "../src/stores/useStore";
import { templateGraph, templateProject } from "../src/forge/templates";
import { serializeForgeProject, FORGE_PROJECT_SCHEMA } from "../src/forge/projectFile";
import { byTestId, click, mount, q, text, unmount } from "./helpers/forgeDom";

vi.mock("../src/forge/world/VoxelWorld", () => ({
  VoxelWorld: () => <div data-testid="forge-world-stub" />,
}));

function sharedProjectFile(): File {
  const content = serializeForgeProject(
    templateGraph("shop-demo", "de"),
    templateProject("shop-demo", "de"),
  );
  return new File([content], "demo-shop.forge.json", { type: "application/json" });
}

function brokenProjectFile(): File {
  const content = JSON.stringify({
    schema: `${FORGE_PROJECT_SCHEMA}-wrong`,
    graph: { nodes: [], edges: [] },
    project: { kind: "shop", name: "Demo-Shop", templateId: "shop-demo" },
  });
  return new File([content], "kaputt.forge.json", { type: "application/json" });
}

async function chooseFile(file: File): Promise<void> {
  const input = byTestId("forge-project-input") as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  localStorage.clear();
  useStore.getState().setPref("lang", "de");
  useForgeStore.getState().reset();
});

afterEach(unmount);

describe("FORGE project file buttons", () => {
  it("saves the current project as a downloadable .forge.json", () => {
    const blobs: Blob[] = [];
    const downloads: string[] = [];
    Object.defineProperty(window.URL, "createObjectURL", {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        blobs.push(blob);
        return "blob:forge-save";
      }),
    });
    Object.defineProperty(window.URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });

    const forge = useForgeStore.getState();
    forge.startBlank("de");
    forge.place([0, 0], "forge-text");

    mount(<ForgeApp onExit={() => undefined} />);
    click(byTestId("forge-inventory-toggle"));
    click(byTestId("forge-project-save"));

    expect(downloads).toEqual(["mein-software-projekt.forge.json"]);
    expect(blobs).toHaveLength(1);
    expect(text(q(".forge-notice"))).toBe(
      "Projekt als mein-software-projekt.forge.json gespeichert.",
    );
  });

  it("opens a shared project file and replaces the current graph", async () => {
    const forge = useForgeStore.getState();
    forge.startBlank();
    forge.place([0, 0], "forge-text");

    mount(<ForgeApp onExit={() => undefined} />);
    click(byTestId("forge-inventory-toggle"));
    await chooseFile(sharedProjectFile());

    const state = useForgeStore.getState();
    expect(state.graph.nodes).toHaveLength(7);
    expect(state.project.name).toBe("Demo-Shop");
    expect(state.phase).toBe("build");
    expect(text(q(".forge-notice"))).toBe("Projekt „Demo-Shop“ geöffnet.");
    expect(q('[data-testid="forge-inventory"]')).toBeNull();
  });

  it("rejects a broken file with the cause and keeps the current project", async () => {
    const forge = useForgeStore.getState();
    forge.startBlank();
    forge.place([0, 0], "forge-text");
    const graphBefore = useForgeStore.getState().graph;

    mount(<ForgeApp onExit={() => undefined} />);
    click(byTestId("forge-inventory-toggle"));
    await chooseFile(brokenProjectFile());

    const notice = q(".forge-notice");
    expect(notice?.className).toContain("forge-notice-error");
    expect(text(notice)).toBe(
      "Öffnen fehlgeschlagen: Unknown project schema: expected \"ephemora.forge.project.v1\", got \"ephemora.forge.project.v1-wrong\"",
    );
    expect(useForgeStore.getState().graph).toBe(graphBefore);
    expect(useForgeStore.getState().project.templateId).toBe("blank");
    expect(q('[data-testid="forge-inventory"]')).not.toBeNull();
  });
});
