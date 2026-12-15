import type { CityData } from "./types";
import { getDirLayout, tourStops, findFileById } from "./layout";
import {
  HERO_FRAMING,
  WORLD_AZIMUTH,
  WORLD_FOV_DEG,
  dataPlots,
  fitWorldOverview,
  fitWorldPoints,
  plotWorldPoints,
} from "./worldFraming";
import { surfaceForLayout } from "./worldSurface";
// The voxel WORLD ADDRESS is the one arithmetic `waypoint.ts` owns (the flight
// and the screen-edge sign read it); this module composes that address with a
// named pose instead of restating the transform here.
import { worldTargetForFinding } from "./waypoint";

/**
 * MASTER-2027 §19.04 — a camera position as a NAMED INPUT.
 *
 * An image proof has been a hand-flown pose: five numbers someone steered by
 * hand, accepted as "the same frame" at |Δ| = 0.000000 by the last presence
 * round. The arithmetic to put a camera somewhere exists once, in
 * `worldFraming.ts`; what did not exist is an address: a function that, from
 * a named target, returns the position, the look-at point and the distance
 * WITHOUT flying. One source; the test is one consumer, and every flight
 * that should be reproducible is the other.
 *
 * It adds no measure. A level target (übersicht, bezirk) is the very fit the
 * overview flight assigns to the tween's end (`CameraRig.tsx:702-707`, and
 * `easeInOutCubic(1) = 1` arrives at it exactly — no damping sits between the
 * number and the camera: in FREE mode OrbitControls is disabled and the tween
 * writes the pose directly). A file target is the shipped `HERO_FRAMING`
 * applied to that file's own body through the shared plot arithmetic — a
 * building framed like the share hero frames a city, not a new distance guess.
 *
 * THE FINDING, CLOSED: the file FLIGHT now takes this number.
 * `useStore.navigateToFile` resolves the file's name through `zielPose` and
 * hands position and target to the rig's explicit-pose branch
 * (`CameraRig.tsx`), which flies them exactly as given — reduced motion or
 * not — instead of keeping the live azimuth. The voxel dive of a finding
 * flight reads `fundPose` below: the flagged cell on the named approach axis.
 */

export type Ziel =
  | { art: "übersicht" }
  | { art: "bezirk"; pfad: string[] }
  | { art: "datei"; id: string }
  | { art: "tour"; schritt: number };

/** The pose a name stands for: where to stand, what to look at, how far. */
export interface ZielPose {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  entfernung: number;
  /** The field of view this pose was framed against — a camera needs both. */
  fov: number;
}

/**
 * The pose for a named target, or null when the city does not hold that
 * target. Null, never nearest: an approximation of a district that is not
 * there is the hand-flown pose under the name of a rule.
 */
export function zielPose(city: CityData, ziel: Ziel, aspect: number): ZielPose | null {
  switch (ziel.art) {
    case "übersicht":
      return ebenePose(city, [], aspect);
    case "bezirk": {
      if (!pfadVorhanden(city, ziel.pfad)) return null;
      return ebenePose(city, ziel.pfad, aspect);
    }
    case "datei": {
      const hit = findFileById(city, ziel.id);
      if (!hit) return null;
      const layout = getDirLayout(city, hit.chain);
      const surface = surfaceForLayout(layout, hit.chain.length > 0);
      // The file's own plot, read through the ONE plot arithmetic (`dataPlots`
      // lists buildings in `layout.buildings` order, foundation and margin
      // included) at the shipped hero framing and azimuth. Nothing is retyped.
      const index = layout.buildings.findIndex((b) => b.file.id === ziel.id);
      if (index < 0) return null;
      const plot = dataPlots(layout)[index];
      if (!plot) return null;
      const fit = fitWorldPoints(
        plotWorldPoints([plot], surface),
        aspect,
        WORLD_AZIMUTH,
        WORLD_FOV_DEG,
        HERO_FRAMING,
      );
      return poseAusFit(fit);
    }
    case "tour": {
      const stops = tourStops(city);
      if (!Number.isInteger(ziel.schritt) || ziel.schritt < 0 || ziel.schritt >= stops.length)
        return null;
      return zielPose(city, { art: "datei", id: stops[ziel.schritt]!.file.id }, aspect);
    }
  }
}

/** Does every segment of this path name a directory the tree actually has?
 * (`resolveDir` answers leniently — it stops at the last match; a NAMED
 * target must not inherit that leniency.) */
function pfadVorhanden(city: CityData, pfad: string[]): boolean {
  let node = city.tree;
  for (const seg of pfad) {
    const next = node.children.find((c) => c.name === seg);
    if (!next) return false;
    node = next;
  }
  return true;
}

/** A level's pose: the same fit object the overview flight puts on screen. */
function ebenePose(city: CityData, pfad: string[], aspect: number): ZielPose {
  const layout = getDirLayout(city, pfad);
  const surface = surfaceForLayout(layout, pfad.length > 0);
  const fit = fitWorldOverview(layout, surface, aspect);
  return poseAusFit(fit);
}

function poseAusFit(fit: {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  distance: number;
}): ZielPose {
  return {
    position: { x: fit.position.x, y: fit.position.y, z: fit.position.z },
    target: { x: fit.target.x, y: fit.target.y, z: fit.target.z },
    entfernung: fit.distance,
    fov: WORLD_FOV_DEG,
  };
}

/** Re-exported so a consumer cannot drift the azimuth the name implies. */
export const ZIEL_AZIMUTH = WORLD_AZIMUTH;
export const ZIEL_FOV_DEG = WORLD_FOV_DEG;

/**
 * The readable dive distance the voxel-focus flight ships (Voxel-focus V3):
 * close enough to read the flagged cell, far enough not to stand inside the
 * facade. The number lives here now, because the dive is part of a NAMED pose
 * — a caller that wants the dive asks this module, not its own constant.
 */
export const FUND_ABSTAND = 7;

/**
 * The pose of one FINDING: the flagged voxel as the look-at point, the camera
 * on the SAME approach axis the file's named pose flies in on.
 *
 * Voxel-focus V3 flew this close-up with the rig's preserve-branch, so the
 * arrival inherited the live azimuth: the same finding arrived from wherever
 * the reader happened to come from. The direction now comes from `zielPose`
 * ("datei") — same azimuth, same elevation, one arithmetic — and only the
 * stand shrinks to the shipped dive distance. Same finding, same arrival,
 * from every entry state. Null when the file, its placement or its line has
 * no voxel: no approximation, no nearest cell.
 */
export function fundPose(
  city: CityData,
  fileId: string,
  line: number,
  aspect: number,
): ZielPose | null {
  const datei = zielPose(city, { art: "datei", id: fileId }, aspect);
  const zielPunkt = worldTargetForFinding(city, fileId, line);
  if (!datei || !zielPunkt) return null;
  const achse = Math.hypot(
    datei.position.x - datei.target.x,
    datei.position.y - datei.target.y,
    datei.position.z - datei.target.z,
  );
  if (achse < 1e-9) return null;
  return {
    position: {
      x: zielPunkt.x + ((datei.position.x - datei.target.x) / achse) * FUND_ABSTAND,
      y: zielPunkt.y + ((datei.position.y - datei.target.y) / achse) * FUND_ABSTAND,
      z: zielPunkt.z + ((datei.position.z - datei.target.z) / achse) * FUND_ABSTAND,
    },
    target: { x: zielPunkt.x, y: zielPunkt.y, z: zielPunkt.z },
    entfernung: FUND_ABSTAND,
    fov: WORLD_FOV_DEG,
  };
}
