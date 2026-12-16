import * as THREE from "three";
import type { ForgeGraph } from "../contracts";
import { raycastGrid } from "./targeting";

export type PlayerView = "first" | "third";
export type PlayerLook = { yaw: number; pitch: number };

export const THIRD_PERSON_DISTANCE = 4.8;
/** Rest elevation of the boom when the player looks straight ahead. */
const BASE_ELEVATION = 0.34;
/** Looking down lifts the camera over the shoulder; looking up drops it low, Minecraft-style. */
const PITCH_ORBIT = 0.55;
const ELEVATION_MIN = -0.25;
const ELEVATION_MAX = 1.15;
const AIM_DISTANCE = 2.4;
const AIM_HEIGHT = 0.45;
const CAMERA_CLEARANCE = 0.18;

const desiredPosition = new THREE.Vector3();
const boomDirection = new THREE.Vector3();

/** Horizontal avatar facing. Yaw zero faces the same -Z direction as the first-person camera. */
export function avatarForward(yaw: number, target = new THREE.Vector3()): THREE.Vector3 {
  return target.set(-Math.sin(yaw), 0, -Math.cos(yaw));
}

/**
 * Keeps the camera behind and above the avatar while its crosshair points ahead.
 * The boom orbits with the look pitch — looking down raises it over the shoulder,
 * looking up lowers it behind the back, so the view always follows the aim. The
 * boom shortens in front of blocks instead of pushing the view through them.
 */
export function applyThirdPersonCamera(
  camera: THREE.Camera,
  player: THREE.Vector3,
  yaw: number,
  pitch: number,
  graph: ForgeGraph,
  distance = THIRD_PERSON_DISTANCE,
): void {
  const elevation = THREE.MathUtils.clamp(
    BASE_ELEVATION - pitch * PITCH_ORBIT,
    ELEVATION_MIN,
    ELEVATION_MAX,
  );
  const horizontalDistance = distance * Math.cos(elevation);
  desiredPosition.set(
    player.x + Math.sin(yaw) * horizontalDistance,
    player.y + distance * Math.sin(elevation),
    player.z + Math.cos(yaw) * horizontalDistance,
  );

  const boomLength = desiredPosition.distanceTo(player);
  boomDirection.copy(desiredPosition).sub(player).normalize();
  const obstruction = raycastGrid(graph, player, boomDirection, boomLength);
  if (obstruction) {
    const shortenedLength = Math.max(0, obstruction.distance - CAMERA_CLEARANCE);
    desiredPosition.copy(player).addScaledVector(boomDirection, shortenedLength);
  }

  camera.position.copy(desiredPosition);
  // The aim follows the full look direction, so the screen crosshair and the
  // player's gaze stay the same line at every pitch.
  const horizontalAim = Math.cos(pitch) * AIM_DISTANCE;
  camera.lookAt(
    player.x - Math.sin(yaw) * horizontalAim,
    player.y + AIM_HEIGHT + Math.sin(pitch) * AIM_DISTANCE,
    player.z - Math.cos(yaw) * horizontalAim,
  );
}
