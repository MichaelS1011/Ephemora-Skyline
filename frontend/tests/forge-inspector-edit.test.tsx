// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { ForgeApp } from "../src/forge/ForgeApp";
import { ForgeConnectPanel } from "../src/forge/ui/ForgeConnectPanel";
import { ForgeRuntime } from "../src/forge/runtime";
import { useForgeStore } from "../src/forge/store";
import { catalogById } from "../src/forge/catalog";
import { nodeLabel } from "../src/forge/i18n";
import { useStore } from "../src/stores/useStore";
import { byTestId, click, fill, mount, qa, q, unmount } from "./helpers/forgeDom";

vi.mock("../src/forge/world/VoxelWorld", () => ({
  VoxelWorld: () => <div data-testid="forge-world-stub" />,
  blockSummary: () => "",
}));

const STORAGE_KEY = "ephemora-forge-project-v1";

beforeEach(() => {
  localStorage.clear();
  useStore.getState().setPref("lang", "de");
  useForgeStore.getState().reset();
});

afterEach(unmount);

/** Places one cart block and selects it, so the inspector renders beside the world. */
function placedCart() {
  const forge = useForgeStore.getState();
  forge.startBlank();
  forge.place([0, 0], "forge-cart");
  forge.selectNode("block-1");
  return forge;
}

function commitInput(value: string): HTMLInputElement {
  const input = byTestId("forge-inspector-label") as HTMLInputElement;
  fill(input, value);
  act(() => {
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    input.blur();
  });
  return input;
}

describe("FORGE store updateNode", () => {
  it("renames a block and lets the custom label win over the catalog name in both languages", () => {
    const forge = placedCart();
    const entry = catalogById("forge-cart");
    forge.updateNode("block-1", { label: "Mein Korb" });
    const node = useForgeStore.getState().graph.nodes[0]!;
    expect(node.label).toBe("Mein Korb");
    expect(nodeLabel(node, "en", entry?.name)).toBe("Mein Korb");
    expect(nodeLabel(node, "de", entry?.name)).toBe("Mein Korb");
  });

  it("still resolves a label that equals a catalog name to the translated catalog name", () => {
    const forge = placedCart();
    const entry = catalogById("forge-cart");
    forge.updateNode("block-1", { label: "Warenkorb" });
    const node = useForgeStore.getState().graph.nodes[0]!;
    expect(nodeLabel(node, "en", entry?.name)).toBe("Cart");
    expect(nodeLabel(node, "de", entry?.name)).toBe("Warenkorb");
  });

  it("caps the label at 80 characters", () => {
    const forge = placedCart();
    forge.updateNode("block-1", { label: "K".repeat(100) });
    expect(useForgeStore.getState().graph.nodes[0]!.label).toHaveLength(80);
  });

  it("keeps an empty or blank label instead of wiping the name", () => {
    const forge = placedCart();
    forge.updateNode("block-1", { label: "" });
    forge.updateNode("block-1", { label: "   " });
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Cart");
  });

  it("accepts only six-digit hex colors", () => {
    const forge = placedCart();
    for (const color of ["red", "#F7768", "F7768E", "#F7768EE", ""]) {
      forge.updateNode("block-1", { color });
      expect(useForgeStore.getState().graph.nodes[0]!.color, color).toBe(
        catalogById("forge-cart")!.color,
      );
    }
    forge.updateNode("block-1", { color: "#F7768E" });
    expect(useForgeStore.getState().graph.nodes[0]!.color).toBe("#F7768E");
    forge.updateNode("block-1", { color: "#73daca" });
    expect(useForgeStore.getState().graph.nodes[0]!.color).toBe("#73daca");
  });

  it("ignores an unknown node id silently", () => {
    placedCart();
    const before = useForgeStore.getState().graph;
    useForgeStore.getState().updateNode("block-99", { label: "Ghost", color: "#F7768E" });
    expect(useForgeStore.getState().graph).toBe(before);
  });

  it("skips a no-op update so undo history stays clean", () => {
    placedCart();
    const before = useForgeStore.getState().graph;
    const historyBefore = useForgeStore.getState().past.length;
    useForgeStore.getState().updateNode("block-1", { label: "Cart" });
    useForgeStore.getState().updateNode("block-1", {});
    expect(useForgeStore.getState().graph).toBe(before);
    expect(useForgeStore.getState().past).toHaveLength(historyBefore);
  });

  it("undoes and redoes a rename", () => {
    const forge = placedCart();
    forge.updateNode("block-1", { label: "Mein Korb" });
    forge.undo();
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Cart");
    forge.redo();
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Mein Korb");
  });

  it("writes the renamed block into the persisted project and hydrates it back", async () => {
    vi.resetModules();
    localStorage.clear();
    const { useForgeStore: fresh } = await import("../src/forge/store");
    fresh.getState().startBlank();
    fresh.getState().place([0, 0], "forge-cart");
    fresh.getState().updateNode("block-1", { label: "Mein Korb", color: "#F7768E" });

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.graph.nodes[0].label).toBe("Mein Korb");
    expect(saved.graph.nodes[0].color).toBe("#F7768E");

    vi.resetModules();
    const { useForgeStore: reloaded } = await import("../src/forge/store");
    expect(reloaded.getState().graph.nodes[0]!.label).toBe("Mein Korb");
    expect(reloaded.getState().graph.nodes[0]!.color).toBe("#F7768E");
  });
});

describe("FORGE inspector editing", () => {
  it("renames through the input, keeps the catalog name until then, and recolors via swatches", () => {
    placedCart();
    mount(<ForgeApp onExit={() => undefined} />);
    expect(byTestId("forge-inspector").querySelector("h2")!.textContent).toBe("Warenkorb");

    const input = byTestId("forge-inspector-label") as HTMLInputElement;
    expect(input.value).toBe("Cart");
    commitInput("Mein Korb");
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Mein Korb");
    expect(q(".forge-inspector h2")!.textContent).toBe("Mein Korb");
    expect((byTestId("forge-inspector-label") as HTMLInputElement).value).toBe("Mein Korb");

    const swatches = qa(".forge-inspector-swatch");
    expect(swatches).toHaveLength(10);
    const rose = byTestId("forge-inspector-swatch-f7768e");
    expect(rose.getAttribute("aria-pressed")).toBe("false");
    click(rose);
    expect(useForgeStore.getState().graph.nodes[0]!.color).toBe("#F7768E");
    expect(rose.getAttribute("aria-pressed")).toBe("true");
    expect(qa(".forge-inspector-swatch[aria-pressed='true']")).toHaveLength(1);
    expect(swatches.every((swatch) => /^#[0-9a-fA-F]{6}$/.test(swatch.getAttribute("aria-label")!)))
      .toBe(true);
  });

  it("commits on Enter and reverts on Escape without touching the store", () => {
    placedCart();
    mount(<ForgeApp onExit={() => undefined} />);
    const input = byTestId("forge-inspector-label") as HTMLInputElement;
    fill(input, "Korb zwei");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Korb zwei");

    fill(input, "nicht committet");
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(useForgeStore.getState().graph.nodes[0]!.label).toBe("Korb zwei");
    expect(input.value).toBe("Korb zwei");
  });

  it("caps the name at 80 characters through the input", () => {
    placedCart();
    mount(<ForgeApp onExit={() => undefined} />);
    const input = commitInput("B".repeat(100));
    expect(useForgeStore.getState().graph.nodes[0]!.label).toHaveLength(80);
    expect(input.value).toHaveLength(80);
  });

  it("brings the previous name back through undo, in the input and in the title", () => {
    placedCart();
    mount(<ForgeApp onExit={() => undefined} />);
    commitInput("Mein Korb");
    act(() => useForgeStore.getState().undo());
    expect(q(".forge-inspector h2")!.textContent).toBe("Warenkorb");
    expect((byTestId("forge-inspector-label") as HTMLInputElement).value).toBe("Cart");
    act(() => useForgeStore.getState().redo());
    expect(q(".forge-inspector h2")!.textContent).toBe("Mein Korb");
  });
});

describe("FORGE rename visibility", () => {
  it("lists the renamed block under its new name in the connect panel", () => {
    const forge = useForgeStore.getState();
    forge.startBlank();
    forge.place([0, 0], "forge-cart");
    forge.place([2, 0], "forge-user");
    forge.updateNode("block-1", { label: "Mein Korb" });
    mount(<ForgeConnectPanel onClose={() => undefined} />);
    const options = qa(".forge-connect-panel select option");
    expect(options.map((option) => option.textContent)).toEqual(["Mein Korb", "Benutzer"]);
  });

  it("runs the renamed block under its new name in the live preview", () => {
    const forge = useForgeStore.getState();
    forge.startBlank();
    forge.place([0, 0], "forge-text");
    forge.updateNode("block-1", { label: "Erklärtext" });
    mount(
      <ForgeRuntime graph={useForgeStore.getState().graph} project={forge.project} lang="de" />,
    );
    expect(document.body.textContent).toContain("Erklärtext");
  });
});
