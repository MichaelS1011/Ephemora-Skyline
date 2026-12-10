// @vitest-environment jsdom
import { it, expect } from "vitest";

it("jsdom-Speicher erreicht die Tests, obwohl Node eigene leere Speicher-Globals hat", () => {
  expect(typeof localStorage).toBe("object");
  localStorage.setItem("skyline:test", "wert");
  expect(localStorage.getItem("skyline:test")).toBe("wert");
  localStorage.clear();
  expect(localStorage.getItem("skyline:test")).toBe(null);
  sessionStorage.setItem("skyline:sitzung", "wert");
  expect(sessionStorage.getItem("skyline:sitzung")).toBe("wert");
});
