import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  THREAT_COLOR,
  UNCHECKED_COLOR,
  ENV,
  threatColor,
  severityColor,
  SEVERITY_COLOR,
  SEVERITY_CVD_COLOR,
  HEAT_TILE_COLOR,
  heatTileColor,
  REVIEWED_BEACON_COLOR,
  TEST_FAIL_COLOR,
  CYCLE_RING_COLOR,
  testFailColor,
  cycleRingColor,
  BLOOM_LUMINANCE_THRESHOLD,
  alarmGlowFactor,
} from "../src/city/palette";
import { SKY_STOPS } from "../src/render/sky";
import { beaconShapeFor } from "../src/components/Building";
import { landmarkFileId } from "../src/city/layout";
import type { CityData, CityFile } from "../src/city/types";
import { contrast, dE, relLum, worstSeharten } from "./colourMath";

/**
 * #30 — die ruhigen Stufen des Heat-Rasters.
 *
 * Dieser Block hieß früher „far-view heat-cell legibility lift" und rechnete
 * fünf seiner sieben Fälle gegen `liftHexForDusk` auf einem Dämmerboden
 * `#3a372d`. Beides war nicht mehr im Bild: `HeatCells.tsx` malt
 * `threatColor(...)` und `UNCHECKED_COLOR` unverändert, und die Welt steht
 * seit dem Tageslichtpass auf `ENV.ground`. Zwei davon behaupteten eine
 * Lesbarkeit *des Bildes*, gemessen haben sie eine Zahl *der Quelle* — ein
 * Wächter, der nichts mehr anfassen kann, weil das Angefasste weg ist.
 *
 * Die Fälle sind auf die Werte umgestellt, die tatsächlich gemalt werden, und
 * sagen jetzt, was sie messen: Töne, die ins Bild gehen, gegen den Boden, den
 * das Bild hat. Auf dem heutigen Band bestehen sie ohne jeden Lift, mit 6,44:1
 * (`safe`) und 3,91:1 (`unchecked`) gegen die erklärte 2,5:1. `tests/
 * klein12-deadGuard.test.ts` hält fest, dass kein Legibilitätsfall hier wieder
 * von einem Helfer ohne Leser in der Bildkette abhängt.
 */
describe("#30 calm heat tiles on the ground the city paints", () => {
  /** Der Ton, den HeatCells wirklich malt — nicht die Tabelle dahinter. */
  const safe = threatColor("safe", false);
  const unchecked = UNCHECKED_COLOR;
  const ground = ENV.ground;

  it("keeps the calm `safe` tile readable on the shipped ground (measured 6.44:1)", () => {
    expect(safe, "threatColor gibt einen anderen Ton als THREAT_COLOR.safe").toBe(
      THREAT_COLOR.safe,
    );
    expect(contrast(safe, ground), "`safe` steht auf dem Boden von heute").toBeGreaterThanOrEqual(
      2.5,
    );
  });

  it("keeps the `unchecked` tile readable on the shipped ground (measured 3.91:1)", () => {
    expect(contrast(unchecked, ground)).toBeGreaterThanOrEqual(2.5);
  });

  it("keeps `unchecked` apart from `safe` — lighter, and told apart (measured 1.65:1)", () => {
    expect(relLum(unchecked), "ungelesen muss heller bleiben als ruhig").toBeGreaterThan(
      relLum(safe),
    );
    expect(contrast(unchecked, safe)).toBeGreaterThanOrEqual(1.3);
  });

  it("keeps the alarm end hotter than the calm end", () => {
    for (const sev of ["P0", "P1", "P2"] as const) {
      const hex = severityColor(sev, false);
      expect(relLum(hex), `${sev} dunkler als die ruhige Stufe`).toBeGreaterThan(relLum(safe));
    }
  });
});

// ── Signal-Layer PDCA ───────────────────────────────────────────────────────
//
// Fünf Fixes, jeder mit messender Assertion statt Behauptung. Die Zahlen in
// den Kommentaren sind mit derselben Mathematik gerechnet, die die Assertions
// unten fährt (tests/colourMath.ts) — nichts hier ist geschätzt.

/** Boden und Horizontnebel: die beiden Flächen, gegen die das Far-Raster liest. */
const FAR_GRID_GROUNDS: Array<[string, string]> = [
  ["Boden", ENV.ground],
  ["Himmel (Horizontnebel)", ENV.fog],
];
const SEVERITIES = ["P0", "P1", "P2"] as const;

describe("Signal-Layer: die Alarm-Kacheln des Far-Rasters halten 2,5:1", () => {
  // Gemessene Ausgangslage (BASE ef56de0): P1 erreichte 1,88:1 / 2,11:1 und
  // P2 1,04:1 / 1,17:1 gegen Boden/Fog — die CVD-Amber 1,62:1 / 1,82:1. Die
  // dunklen Kachel-Varianten (`HEAT_TILE_COLOR`) sind der Weg, die P2-Hex als
  // Akzent bleibt, wo sie gegen dunklen Grund steht (Beacon, Balken, HUD).
  it("hält jede Alarm-Kachel in beiden Profilen gegen Boden UND Himmel", () => {
    for (const sev of SEVERITIES) {
      for (const colorblind of [false, true]) {
        const tile = heatTileColor(sev, colorblind);
        for (const [name, flaeche] of FAR_GRID_GROUNDS) {
          expect(
            contrast(tile, flaeche),
            `${sev}${colorblind ? " (CVD)" : ""} ${tile} gegen ${name}`,
          ).toBeGreaterThanOrEqual(2.5);
        }
      }
    }
  });

  it("malt genau die Töne, die die Palette als Kachel-Tabelle führt", () => {
    // Die Tabelle ist die Wahrheit, die HeatCells durch heatTileColor() malt —
    // die Schaltfunktion darf die Tabelle nicht still umgehen.
    for (const sev of SEVERITIES) {
      expect(heatTileColor(sev, false)).toBe(HEAT_TILE_COLOR[sev]!.plain);
      expect(heatTileColor(sev, true)).toBe(HEAT_TILE_COLOR[sev]!.cvd);
    }
  });

  it("holt die unsichtbaren Stufen wirklich ins Bild — gemessen, nicht behauptet", () => {
    // Die Baseline der fünf Fixes als Zahl im Test: P2 lag bei 1,04:1. Die
    // Kacheln müssen jede betroffene Stufe über die Schwelle heben und dabei
    // weiter sichtbar bleiben, wenn eine künftige Hand an der Palette dreht.
    for (const sev of ["P1", "P2"] as const) {
      expect(
        contrast(HEAT_TILE_COLOR[sev]!.plain, ENV.ground),
        `Kachel ${sev} gegen Boden`,
      ).toBeGreaterThanOrEqual(2.5);
    }
    expect(contrast(HEAT_TILE_COLOR.P2!.cvd, ENV.fog), "CVD-Kachel P2 gegen Himmel").toBeGreaterThanOrEqual(
      2.5,
    );
  });

  it("bewahrt der Kachel-Familie ihre Rang-Ordnung im Helligkeitsband", () => {
    // Der Hue-Keil rot → rostrot → olivbernstein trägt die Rangstufe; die
    // Helligkeit bleibt in derselben Familie geordnet wie vor dem Dippen
    // (P0 heller als P2-Kachel, beide über der ruhigen Platte).
    const y = SEVERITIES.map((sev) => relLum(heatTileColor(sev, false)));
    expect(y[2]!).toBeGreaterThan(y[1]!);
    for (const sev of SEVERITIES) {
      expect(
        relLum(heatTileColor(sev, false)),
        `${sev}-Kachel über der ruhigen Platte`,
      ).toBeGreaterThan(relLum(threatColor("safe", false)));
    }
  });

  it("hält die Kachel-Familie auseinander — mit der Kostenwahrheit für P0↔P2", () => {
    // Gemessen: Standard 12,9 / 11,0 / 6,1 — das P0↔P2-Paar closing von
    // 20,7 auf 6,1 ist der benannte Preis dafür, dass P0 laut bleiben darf,
    // während P1/P2 ins Lesbare tauchen (dunkle Töne komprimieren CIEDE2000).
    // Die Ränge trägt zusätzlich die Hue-Leiter und die HUD-Legende. CVD:
    // 48,2 / 41,1 / 14,5 — dort bleibt der Boden von 8 unberührt.
    const plain = SEVERITIES.map((sev) => heatTileColor(sev, false));
    expect(worstSeharten(plain[0]!, plain[1]!)).toBeGreaterThanOrEqual(8);
    expect(worstSeharten(plain[1]!, plain[2]!)).toBeGreaterThanOrEqual(8);
    expect(worstSeharten(plain[0]!, plain[2]!)).toBeGreaterThanOrEqual(5.5);
    const cvd = SEVERITIES.map((sev) => heatTileColor(sev, true));
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]] as const) {
      expect(worstSeharten(cvd[i]!, cvd[j]!), `CVD-Kacheln ${i}↔${j}`).toBeGreaterThanOrEqual(8);
    }
  });

  it("lässt die Severity-Akzente unangetastet, wo sie gegen dunklen Grund stehen", () => {
    // Der Dippen gehört dem Far-Raster: Beacon, Balken und HUD behalten die
    // reinen Töne — genau die Aufteilung, die der UX-Befund fordert.
    expect(SEVERITY_COLOR.P2).toBe("#ffd23f");
    expect(SEVERITY_COLOR.P1).toBe("#ff7a1a");
    expect(SEVERITY_COLOR.P0).toBe("#ff2e4d");
  });
});

describe("Signal-Layer: der Glow-Vertrag der Beacons und Balken", () => {
  // Gemessene Ausgangslage (BASE ef56de0): Beacon = flaches meshBasicMaterial,
  // Bloom-Schwelle 0,9, Beacon-Leuchtdichten 0,24–0,68 — nichts im Alarmband
  // konnte je über die Schwelle, also glühte nichts.
  it("hält die Bloom-Schwelle als Palette-Kontrakt und im Canvas", () => {
    expect(BLOOM_LUMINANCE_THRESHOLD).toBe(0.9);
    const src = readFileSync(
      path.resolve(import.meta.dirname, "../src/components/WorldCanvas.tsx"),
      "utf-8",
    );
    expect(src).toContain("luminanceThreshold={BLOOM_LUMINANCE_THRESHOLD}");
    // Kein globales Anheben der Intensität, keine zweite Bloom-Instanz:
    expect(src).toMatch(/<Bloom luminanceThreshold=\{BLOOM_LUMINANCE_THRESHOLD\} intensity=\{0\.22\} mipmapBlur \/>/);
    expect(src.match(/<Bloom/g)).toHaveLength(1);
  });

  it("trägt jeden Alarmton in beiden Profilen über die Schwelle — auf dieselbe Leuchtdichte", () => {
    for (const sev of SEVERITIES) {
      for (const colorblind of [false, true]) {
        const hex = severityColor(sev, colorblind);
        // Die Basisbehauptung des Befunds: roh liegt der Ton darunter.
        expect(relLum(hex), `${sev} roh unter der Schwelle`).toBeLessThan(
          BLOOM_LUMINANCE_THRESHOLD,
        );
        // Der Aufschlag landet — für ALLE Töne derselbe Wert — darüber.
        const lit = relLum(hex) * alarmGlowFactor(hex);
        expect(lit, `${sev}${colorblind ? " (CVD)" : ""} glüht`).toBeGreaterThanOrEqual(
          BLOOM_LUMINANCE_THRESHOLD,
        );
        expect(lit, `${sev}${colorblind ? " (CVD)" : ""} glüht gleich stark`).toBeCloseTo(1.2, 5);
      }
    }
  });

  it("nimmt Himmel, Boden und Fassaden nicht in den Bloom mit", () => {
    // Die Umgebungstonen liegen weit unter der Schwelle und werden nicht
    // geboostet — das selektive Verfahren, das der Befund fordert. Der
    // Seam-Vertrag des Himmels bleibt unberührt (sky.ts nur gelesen).
    for (const [name, hex] of [
      ["Haze", ENV.fog],
      ["Zenit", ENV.skyZenith],
      ["Boden", ENV.ground],
      ["Plot", ENV.plot],
    ] as const) {
      expect(relLum(hex), `${name} unter der Schwelle`).toBeLessThan(BLOOM_LUMINANCE_THRESHOLD);
    }
    expect(SKY_STOPS.horizon, "Seam-Vertrag: Horizont bleibt der Fog").toBe(ENV.fog);
  });

  it("boostet nur den Alarm — die ruhige Grunstufe bleibt außen vor", () => {
    const building = readFileSync(
      path.resolve(import.meta.dirname, "../src/components/Building.tsx"),
      "utf-8",
    );
    // Beide Boost-Stellen sind an !gfxLite && !fullyReviewed gebunden: die
    // ruhige Grunstufe ist kein Alarm, und gfxLite rendert roh (ein geboosteter
    // Ton würde dort zu Weiß clippen).
    expect(building).toMatch(/if \(!gfxLite && !fullyReviewed\) col\.multiplyScalar\(alarmGlowFactor\(base\)\)/);
    expect(building).toMatch(/if \(!gfxLite && !fullyReviewed\) c\.multiplyScalar\(alarmGlowFactor\(beaconBase\)\)/);
    // Die Faktor-Funktion selbst ist für den Alarmton definiert, nicht für
    // die Ruhe: sie muss auf dem Grünschritt denselben Aufschlag rechnen
    // können, den der Quelltext dann bewusst NICHT anwendet.
    expect(alarmGlowFactor(REVIEWED_BEACON_COLOR)).toBeGreaterThan(1);
  });
});

describe("Signal-Layer: die Formkode steht nicht mehr hinter einem Schalter", () => {
  // Gemessene Ausgangslage (BASE ef56de0): `const shapeCoded = colorblind ||
  // fullyReviewed` — der Standard-Blick trug jede Stufe als nackte Kugel,
  // Severity nur über Farbe, genau was die Enkodierregeln der Palette verbieten.
  it("gibt jeder Stufe eine eigene Form — ohne Schalter, in jedem Zustand", () => {
    const shapes = SEVERITIES.map(beaconShapeFor);
    expect(new Set(shapes).size, "drei Stufen, drei Formen").toBe(3);
    expect(beaconShapeFor("P0")).toBe("octahedron");
    expect(beaconShapeFor("P1")).toBe("box");
    expect(beaconShapeFor("P2")).toBe("cone");
  });

  it("der Quelltext trägt die Formwahl ohne die alte Gate-Bedingung", () => {
    const building = readFileSync(
      path.resolve(import.meta.dirname, "../src/components/Building.tsx"),
      "utf-8",
    );
    expect(building, "die alte Gate-Bedingung ist weg").not.toMatch(
      /shapeCoded|colorblind\s*\|\|\s*fullyReviewed/,
    );
    expect(building).toContain("beaconShapeFor(beaconSev)");
    // Die nackte Kugel ist als Beacon-Form getilgt — es gibt keinen
    // uncodierten Zustand mehr, auf den ein Aufrufer zurückfallen könnte.
    expect(building).not.toMatch(/sphereGeometry args=\{\[0\.28/);
  });
});

describe("Signal-Layer: die rote Familie trägt keinen Alarmton mehr", () => {
  // Gemessene Ausgangslage (BASE ef56de0): TEST_FAIL_COLOR und
  // CYCLE_RING_COLOR waren byte-identisch mit dem P0-Hex (ΔE00 = 0,00).
  it("misst beide Rottöne in beiden Profilen ≥ 8 ΔE00 vom P0 der jeweiligen Schalterstellung", () => {
    // ΔE00 ≥ 8 ist der Palette-Floor, den der Befund nennt; worstSeharten
    // nimmt das Minimum über Normalsichtigkeit und beide Dichromasien —
    // der Floor gilt also für die schwächste Sehart, nicht nur für die beste.
    expect(worstSeharten(TEST_FAIL_COLOR, SEVERITY_COLOR.P0), "Fail gegen P0").toBeGreaterThanOrEqual(8);
    expect(worstSeharten(CYCLE_RING_COLOR, SEVERITY_COLOR.P0), "Ring gegen P0").toBeGreaterThanOrEqual(8);
    expect(
      worstSeharten(testFailColor(true), SEVERITY_CVD_COLOR.P0),
      "Fail (CVD) gegen P0 (CVD)",
    ).toBeGreaterThanOrEqual(8);
    expect(
      worstSeharten(cycleRingColor(true), SEVERITY_CVD_COLOR.P0),
      "Ring (CVD) gegen P0 (CVD)",
    ).toBeGreaterThanOrEqual(8);
    // Der Maßstab in beiden Richtungen: auch gegen das fremde Profil bleibt
    // die Familie getrennt — ein Ton, der nur in einer Schalterstellung
    // distinct wäre, wäre eine Falle beim Umschalten.
    expect(worstSeharten(TEST_FAIL_COLOR, SEVERITY_CVD_COLOR.P0)).toBeGreaterThanOrEqual(8);
    expect(worstSeharten(CYCLE_RING_COLOR, SEVERITY_CVD_COLOR.P0)).toBeGreaterThanOrEqual(8);
  });

  it("tauscht mit dem Schalter — beide CVD-Varianten sind andere Töne", () => {
    expect(testFailColor(true)).not.toBe(testFailColor(false));
    expect(cycleRingColor(true)).not.toBe(cycleRingColor(false));
  });

  it("bleibt von seinen Nachbarn getrennt — Pass, Auswahl, Komplexitäts-Magenta", () => {
    // Kein neuer Kollateralschaden: der Ring trifft weder die Wahl-Gold noch
    // das Magenta des Komplexitätsendes noch das Import-Violett, und der Fail-
    // Ton bleibt über dem Palette-Floor von Ruby/C-Fassadenrot.
    expect(dE(CYCLE_RING_COLOR, "#e8b23c")).toBeGreaterThanOrEqual(8);
    expect(dE(CYCLE_RING_COLOR, "#ff2ea6")).toBeGreaterThanOrEqual(8);
    expect(dE(CYCLE_RING_COLOR, "#b06bff")).toBeGreaterThanOrEqual(8);
    expect(dE(TEST_FAIL_COLOR, "#29d398")).toBeGreaterThanOrEqual(8);
  });

  it("malt die Stadt durch die Schalterfunktion, nicht durch die Konstante", () => {
    const building = readFileSync(
      path.resolve(import.meta.dirname, "../src/components/Building.tsx"),
      "utf-8",
    );
    expect(building).toContain("testFailColor(colorblind)");
    expect(building).toContain("cycleRingColor(colorblind)");
    expect(building, "die rohen Konstanten sind aus dem Stadt-Maler draußen").not.toMatch(
      /TEST_FAIL_COLOR|CYCLE_RING_COLOR/,
    );
    // Und der CVD-Zweig der Legende folgt demselben Ton wie die Welt.
    const coach = readFileSync(
      path.resolve(import.meta.dirname, "../src/components/CoachMarks.tsx"),
      "utf-8",
    );
    expect(coach).toContain("cycleRingColor(colorblind)");
    expect(coach).not.toContain("CYCLE_RING_COLOR");
  });
});

describe("#16c landmark resolves to the riskiest file (cached)", () => {
  function city(): CityData {
    const p0: CityFile = {
      id: "f1",
      name: "auth.ts",
      path: "src/auth.ts",
      language: "TypeScript",
      linesOfCode: 500,
      cyclomaticComplexity: 12,
      threatLevel: "critical",
      findings: [{ type: "CMD_INJECTION", severity: "P0", line: 42, message: "x" }],
    };
    const safe: CityFile = {
      id: "f2",
      name: "util.ts",
      path: "src/util.ts",
      language: "TypeScript",
      linesOfCode: 100,
      cyclomaticComplexity: 3,
      threatLevel: "safe",
      findings: [],
    };
    return {
      repo: { owner: "acme", name: "app", branch: "main" },
      totalFiles: 2,
      renderedFiles: 2,
      totalLines: 600,
      findingsBySeverity: { P0: 1, P1: 0, P2: 0 },
      languages: { TypeScript: 600 },
      tree: {
        name: "",
        path: "",
        fileCount: 2,
        linesOfCode: 600,
        languages: { TypeScript: 600 },
        findingsBySeverity: { P0: 1, P1: 0, P2: 0 },
        threatScore: 10,
        topFindings: p0.findings,
        children: [],
        detailFiles: [p0, safe],
        remainingFiles: 0,
        districtFiles: [p0, safe],
      },
      fileConnections: [],
      dirConnections: [],
      meta: {
        churn: false,
        deadCode: false,
        duplicates: false,
        cycles: false,
        coverage: false,
        blame: false,
      },
    };
  }

  it("names the P0 file and stays stable across calls (WeakMap cache)", () => {
    const c = city();
    const first = landmarkFileId(c);
    const second = landmarkFileId(c);
    expect(first).toBe("f1");
    expect(second).toBe(first);
  });
});
