// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CoachMarks } from "../src/components/CoachMarks";
import { useStore } from "../src/stores/useStore";
import { city, dir, file, finding } from "./helpers/cityFixture";

/**
 * The onboarding primer sits over the city at bottom-centre, so Escape on it
 * means "I have read this". Only when nothing else is asking for the key: the
 * primer's capture-phase listener keeps the ownership order the tour already
 * uses — menus, modals, the analyze panel and anything being typed into win.
 * Ignoring that took out thirteen control tests in one go.
 *
 * It raises itself exactly once per browser, at the one door a city comes in
 * through (`setCityData`, stamped in firstArrival.ts) — the dock's "First
 * look" row remains the explicit way back, and what Escape ends, ends for the
 * browser rather than for a version number this file invents.
 */
let host: HTMLDivElement;
let root: Root;

function renderCoach(open = true): void {
  useStore.getState().setShowPrimer(open);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<CoachMarks />));
}

const primer = (): Element | null => host.querySelector('[role="region"]');

function druecke(target: EventTarget): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  });
}

describe("Escape against the primer", () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.getState().resetToLanding();
    renderCoach();
    expect(primer(), "the primer shows while the dock says it is on").toBeTruthy();
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("is dismissed by an Escape that belongs to nobody", () => {
    druecke(window);
    expect(primer()).toBeNull();
  });

  it("stays out of the way of an open menu", () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const inner = document.createElement("button");
    menu.append(inner);
    host.append(menu);
    druecke(inner);
    expect(primer(), "the menu owns Escape first").toBeTruthy();
  });

  it("stays out of the way of a modal dialog", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    const inner = document.createElement("span");
    dialog.append(inner);
    host.append(dialog);
    druecke(inner);
    expect(primer()).toBeTruthy();
  });

  it("stays out of the way of a focused input", () => {
    const input = document.createElement("input");
    host.append(input);
    input.focus();
    druecke(input);
    expect(primer()).toBeTruthy();
  });

  it("does not come back: the dismissal is the store's answer, not a remount", () => {
    druecke(window);
    expect(primer()).toBeNull();
    act(() => root.unmount());
    // the same city, the same visit, no new request: the primer stays folded
    renderCoach(false);
    expect(primer(), "a fresh mount must not re-show a dismissed primer").toBeNull();
    // and the row that opened it is the row that brings it back
    act(() => root.unmount());
    renderCoach(true);
    expect(primer()).toBeTruthy();
  });
});

/**
 * Das Erstsicht-Primer hebt sich selbst — genau einmal pro Browser. Der
 * gemessene Defekt: der Erstbesucher stand in der Stadt ohne jeden Hinweis auf
 * Ziehen, Mausrad oder „?", weil `showPrimer` hart auf `false` stand. Die
 * Akzeptanz in drei Fällen: ohne Stempel sichtbar, nach dem Schließen nie
 * wieder, Doppelt-Auslösen ausgeschlossen. Der Stempel wird beim HEBEN
 * geschrieben (firstArrival.ts), nicht beim Schließen — ein Reload mitten im
 * Lesen zählt als gelesen, das Dock bleibt die ausdrückliche Tür zurück.
 */
describe("the primer raises itself once per browser", () => {
  const PRIMER_KEY = "ephemora-skyline-primer-shown:v1";

  const primerCity = (analysisId: string | undefined) =>
    city({
      tree: dir({
        path: "",
        name: "repo",
        detailFiles: [
          file("src/open.ts", "TypeScript", [
            finding({ severity: "P1", type: "SQL_INJECTION", line: 3 }),
          ]),
        ],
      }),
      analysisId,
    });

  beforeEach(() => {
    localStorage.clear();
    // The whole store, not a visit teardown: the previous describe leaves the
    // primer standing, and resetToLanding keeps a standing primer standing.
    useStore.setState(useStore.getInitialState(), true);
  });

  afterEach(() => {
    useStore.setState(useStore.getInitialState(), true);
  });

  it("stands at a browser's first city and writes its stamp at raise time", () => {
    expect(useStore.getState().showPrimer, "keine Stadt, kein Primer").toBe(false);
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    expect(
      useStore.getState().showPrimer,
      "der Erstbesucher bekommt den Kamera-Hinweis",
    ).toBe(true);
    expect(localStorage.getItem(PRIMER_KEY), "der Stempel steht beim Heben, nicht beim Schließen").toBe(
      "1",
    );
  });

  it("never raises again once it was closed — not on a re-scan, not on a new city", () => {
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    expect(useStore.getState().showPrimer).toBe(true);
    useStore.getState().setShowPrimer(false);
    // A re-scan of the same project ...
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    expect(useStore.getState().showPrimer, "ein erneuter Scan hebt nicht wieder ab").toBe(false);
    // ... and a project this browser has never seen either.
    act(() => useStore.getState().setCityData(primerCity("scan-primer-2")));
    expect(useStore.getState().showPrimer, "eine zweite Stadt ist kein zweiter Erstbesuch").toBe(
      false,
    );
  });

  it("never raises twice when two cities arrive in one visit", () => {
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    expect(useStore.getState().showPrimer).toBe(true);
    act(() => useStore.getState().setCityData(primerCity("scan-primer-2")));
    expect(
      useStore.getState().showPrimer,
      "das zweite Ankunftstor löst nicht noch einmal aus",
    ).toBe(false);
  });

  it("a second browser (empty storage) is a first visit again", () => {
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    useStore.getState().setShowPrimer(false);
    localStorage.removeItem(PRIMER_KEY);
    useStore.getState().resetToLanding();
    act(() => useStore.getState().setCityData(primerCity("scan-primer-1")));
    expect(useStore.getState().showPrimer, "pro Browser, nicht pro Installation").toBe(true);
  });
});
