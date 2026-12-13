// @vitest-environment jsdom
import { Children, isValidElement, act, type ReactNode } from "react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { VoxelWorld } from "../src/forge/world/VoxelWorld";
import { useForgeStore } from "../src/forge/store";
import { useStore } from "../src/stores/useStore";
import { mount, qa, unmount } from "./helpers/forgeDom";

/** Renders only the Blocks subtree: labels live in plain DOM, no WebGL needed. */
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children }: { children?: ReactNode }) => (
    <div data-testid="r3f-scene">
      {Children.toArray(children).map((child) =>
        isValidElement(child) && typeof child.type === "function" && child.type.name === "Blocks"
          ? child
          : null,
      )}
    </div>
  ),
  useFrame: () => undefined,
  useThree: () => ({
    camera: { position: { set: () => undefined, copy: () => undefined } },
    gl: { domElement: document.createElement("canvas") },
  }),
}));

vi.mock("@react-three/drei", () => ({
  Html: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

beforeEach(() => {
  localStorage.clear();
  useStore.getState().setPref("lang", "de");
  useForgeStore.getState().reset();
});

afterEach(unmount);

function blockLabels(): string[] {
  return qa(".forge-block-label").map((label) => label.textContent ?? "");
}

describe("FORGE world block labels", () => {
  it("shows the catalog name in the view language until a block is renamed", () => {
    useForgeStore.getState().startBlank();
    useForgeStore.getState().place([0, 0], "forge-cart");
    mount(<VoxelWorld />);
    expect(blockLabels()).toEqual(["Warenkorb"]);

    act(() => useStore.getState().setPref("lang", "en"));
    expect(blockLabels()).toEqual(["Cart"]);
  });

  it("shows a renamed block's own label in every view language", () => {
    useForgeStore.getState().startBlank();
    useForgeStore.getState().place([0, 0], "forge-cart");
    useForgeStore.getState().updateNode("block-1", { label: "Mein Korb" });
    mount(<VoxelWorld />);
    expect(blockLabels()).toEqual(["Mein Korb"]);

    act(() => useStore.getState().setPref("lang", "en"));
    expect(blockLabels()).toEqual(["Mein Korb"]);
  });

  it("treats a rename back to a catalog name as untranslated again", () => {
    useForgeStore.getState().startBlank();
    useForgeStore.getState().place([0, 0], "forge-cart");
    useForgeStore.getState().updateNode("block-1", { label: "Warenkorb" });
    mount(<VoxelWorld />);
    expect(blockLabels()).toEqual(["Warenkorb"]);

    act(() => useStore.getState().setPref("lang", "en"));
    expect(blockLabels()).toEqual(["Cart"]);
  });

  it("keeps template labels for template blocks", () => {
    useForgeStore.getState().loadTemplate("website-onepager", "de");
    mount(<VoxelWorld />);
    expect(blockLabels()).toContain("Willkommen");
    expect(blockLabels()).toContain("Projekt starten");

    act(() => useStore.getState().setPref("lang", "en"));
    expect(blockLabels()).toContain("Welcome");
    expect(blockLabels()).toContain("Start a project");
  });
});
