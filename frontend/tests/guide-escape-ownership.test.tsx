// @vitest-environment jsdom

/**
 * Escape belongs to the field that holds the keyboard.
 *
 * Both guide panels answer for Escape in the capture phase on `window` and call
 * `stopImmediatePropagation()`. A capture listener at the top of the tree is the
 * FIRST thing a keypress meets, and stopping it there means the event never
 * reaches the element the reader is actually typing in — React's own listeners
 * sit on the root container below `window`. So while a resident is walking, the
 * search field cannot be dismissed: Escape killed the errand instead and left
 * the result list open.
 *
 * The two panels are the only Escape listeners in the city that do not ask who
 * the key was for. `App.tsx` and `SecurityTour.tsx` both skip an input, a
 * contentEditable and a modal/menu surface before they act; the guide panels
 * acted through all of them.
 *
 * These cases drive the product's own `SearchBar`, `GuideAction` and
 * `MaintenanceAction` with keystrokes — the errand is started through the
 * panel's own button, the query is typed one character at a time.
 */

import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuideAction } from "../src/components/GuideAction";
import { MaintenanceAction } from "../src/components/MaintenanceAction";
import { SearchBar } from "../src/components/SearchBar";
import { refreshReducedMotion } from "../src/city/motion";
import { useStore } from "../src/stores/useStore";
import { city, file } from "./helpers/cityFixture";
import type { CityData, CityFile } from "../src/city/types";

const plaza = (path: string, id: string, overrides: Partial<CityFile> = {}): CityFile =>
  file(path, "TypeScript", [], undefined, { id, linesOfCode: 40, ...overrides });

const AUTH = plaza("auth.ts", "auth");
const LOGIN = plaza("login.ts", "login");
/** Real branch, so the maintenance errand exists. */
const TANGLED = plaza("db.ts", "tangled", { cyclomaticComplexity: 22 });

function probeCity(): CityData {
  return city({
    files: [AUTH, LOGIN, TANGLED],
    fileConnections: [{ from: "login", to: "auth", weight: 2 }],
  });
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
  // The reduced-motion reading is module-level; the walk must really walk here.
  refreshReducedMotion();
  useStore.setState(
    {
      ...useStore.getInitialState(),
      cityData: probeCity(),
      focusPath: [],
      selectedUnit: { kind: "file", id: "auth" },
      buildPhase: "built",
    },
    true,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useStore.setState(useStore.getInitialState(), true);
  vi.unstubAllGlobals();
});

async function show(elements: ReactElement) {
  await act(async () => root.render(elements));
}

const buttons = () => [...host.querySelectorAll<HTMLButtonElement>("button")];

async function press(part: string) {
  const b = buttons().find((x) => (x.textContent || "").includes(part));
  expect(b, `no button reading "${part}"`).toBeTruthy();
  await act(async () => b!.click());
}

const guide = () => useStore.getState().guide;
const listbox = () => host.querySelector('[role="listbox"]');

/** One real keystroke: keydown from the field, then the browser's own action. */
function pressKey(target: HTMLElement, key: string): KeyboardEvent {
  const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => target.dispatchEvent(event));
  if (key.length === 1 && !event.defaultPrevented) typeCharacter(target as HTMLInputElement, key);
  return event;
}

function typeCharacter(input: HTMLInputElement, character: string): void {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )!.set!;
    setter.call(input, input.value + character);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

function searchInput(): HTMLInputElement {
  const input = host.querySelector<HTMLInputElement>('input[role="combobox"]')!;
  expect(input, "the search field is not mounted").toBeTruthy();
  act(() => input.focus());
  return input;
}

/** Types a query and returns the field, with the result list provably open. */
function typeQuery(word: string): HTMLInputElement {
  const input = searchInput();
  for (const character of word) pressKey(input, character);
  expect(listbox(), `typing "${word}" opened the result list`).toBeTruthy();
  expect(input.value).toBe(word);
  return input;
}

describe("a walking resident does not own the search field's Escape", () => {
  it("closes the result list and keeps the errand the reader asked for", async () => {
    await show(
      <>
        <GuideAction />
        <SearchBar />
      </>,
    );
    await press("Ask Ephe to guide me login.ts");
    expect(guide()?.role).toBe("explorer");
    expect(guide()?.targetFileId).toBe("login");

    const input = typeQuery("log");
    pressKey(input, "Escape");

    // The search's own documented contract (search-escape-residue.test.tsx).
    expect(listbox(), "Escape closed the list").toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.value, "Escape left the query in the field").toBe("");
    // And the errand was never the reader's question.
    expect(guide()?.role).toBe("explorer");
    expect(guide()?.targetFileId).toBe("login");
  });

  it("still ends the errand when the city itself holds the keyboard", async () => {
    await show(
      <>
        <GuideAction />
        <SearchBar />
      </>,
    );
    await press("Ask Ephe to guide me login.ts");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(guide()).toBeNull();
  });
});

describe("the same for the maintenance errand", () => {
  beforeEach(async () => {
    await act(async () =>
      useStore.setState({ selectedUnit: { kind: "file", id: "tangled" } }, false),
    );
  });

  it("closes the result list and keeps the errand the reader asked for", async () => {
    await show(
      <>
        <MaintenanceAction />
        <SearchBar />
      </>,
    );
    await press("Ask Ephe about this complexity");
    expect(guide()?.role).toBe("maintenance");

    const input = typeQuery("auth");
    pressKey(input, "Escape");

    expect(listbox(), "Escape closed the list").toBeNull();
    expect(input.value, "Escape left the query in the field").toBe("");
    expect(guide()?.role).toBe("maintenance");
  });

  it("still ends the errand when the city itself holds the keyboard", async () => {
    await show(
      <>
        <MaintenanceAction />
        <SearchBar />
      </>,
    );
    await press("Ask Ephe about this complexity");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(guide()).toBeNull();
  });
});
