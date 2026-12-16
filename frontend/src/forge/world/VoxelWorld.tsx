/** The walkable voxel world and its player/camera boundary. */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { catalogById } from "../catalog";
import { useForgeStore } from "../store";
import { useStore } from "../../stores/useStore";
import { forgeText, nodeLabel, type ForgeLang } from "../i18n";
import type { ForgeGraph } from "../contracts";
import {
  BLOCK_HEIGHT,
  BLOCK_SIZE,
  LEVEL_STEP,
  PLAYER_EYE_HEIGHT,
  collides,
  raycastGrid,
  sweepVertical,
  targetFromHit,
  type BuildTarget,
} from "./targeting";
import { prefersReducedMotion, easeOutBack } from "./motion";
import { PlayerAvatar } from "./PlayerAvatar";
import { VoxelTerrain } from "./VoxelTerrain";
import { ForgePreviewWindow } from "../ui/ForgePreviewWindow";
import {
  applyThirdPersonCamera,
  avatarForward,
  THIRD_PERSON_DISTANCE,
  type PlayerLook,
  type PlayerView,
} from "./playerCamera";

const INTERACTIVE_TARGET =
  "button, a[href], summary, input, textarea, select, [contenteditable='true'], [role='button'], [role='link'], [role='menuitem'], [role='option'], [role='tab'], [role='checkbox'], [role='radio'], [role='switch']";

function isTypingOrInteractive(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(INTERACTIVE_TARGET);
}

function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      !!target.closest("[contenteditable='true']") ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const TARGET_RAY_DIRECTION = new THREE.Vector3();
const WALK_SPEED = 5;
/** Minecraft sprints ~1.3x; 1.5x keeps the run readable while placing precisely. */
const SPRINT_SPEED = 7.5;
/** Damping rates: gentle pickup, a slightly firmer brake. */
const ACCEL_RATE = 14;
const DECEL_RATE = 18;
const BASE_FOV = 68;
const SPRINT_FOV = 73;
const FOV_RATE = 8;
const ZOOM_STEPS = [3.2, THIRD_PERSON_DISTANCE, 7] as const;
const ZOOM_RATE = 10;

function Controls({
  targetRef,
  onLockChange,
  view,
  playerPosition,
  look,
  toggleView,
}: {
  targetRef: RefObject<BuildTarget | null>;
  onLockChange: (locked: boolean) => void;
  view: PlayerView;
  playerPosition: RefObject<THREE.Vector3>;
  look: RefObject<PlayerLook>;
  toggleView: () => void;
}) {
  const { camera, gl } = useThree();
  const graph = useForgeStore((state) => state.graph);
  const keys = useRef<Set<string>>(new Set());
  const previousView = useRef(view);
  const forward = useRef(new THREE.Vector3()).current;
  const right = useRef(new THREE.Vector3()).current;
  const movement = useRef(new THREE.Vector3()).current;
  const velocity = useRef(new THREE.Vector3()).current;
  const zoomIndex = useRef(1);
  const zoomDistance = useRef(THIRD_PERSON_DISTANCE);

  useEffect(() => {
    if (previousView.current === view) {
      if (view === "first") playerPosition.current.copy(camera.position);
      return;
    }
    previousView.current = view;
    if (view === "first") {
      camera.position.copy(playerPosition.current);
      camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ");
    }
  }, [camera, look, playerPosition, view]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isTypingOrInteractive(event.target)) return;
      const state = useForgeStore.getState();
      const target = targetRef.current;
      if (event.code === "Enter" && state.phase === "build" && target && !target.occupied) {
        event.preventDefault();
        state.place(target.cell);
      }
      if (event.code === "Delete" && target?.blockId) {
        event.preventDefault();
        state.removeNode(target.blockId);
      }
      if (document.pointerLockElement !== gl.domElement) return;
      keys.current.add(event.code);
      if (["KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyC"].includes(event.code)) {
        event.preventDefault();
      }
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.code);
    // An interrupted focus (blur, focusin into a panel, unlock) is a full stop:
    // the leftover velocity would carry a hidden step into the next lock.
    const clearKeys = () => {
      keys.current.clear();
      velocity.set(0, 0, 0);
    };
    const change = () => {
      clearKeys();
      onLockChange(document.pointerLockElement === gl.domElement);
    };
    const click = (event: MouseEvent) => {
      const target = targetRef.current;
      if (!target) return;
      const store = useForgeStore.getState();
      if (event.button === 2 && target.blockId) {
        store.removeNode(target.blockId);
      } else if (event.button === 0) {
        if (store.phase === "connect" && target.blockId) {
          store.selectNode(target.blockId);
        } else if (store.phase === "build" && target.blockId) {
          store.selectNode(target.blockId === store.selectedNodeId ? null : target.blockId);
          // A locked pointer hides every cursor, so the inspector would open
          // behind a canvas that still eats the clicks.
          document.exitPointerLock?.();
        } else if (store.phase === "build" && !target.occupied) {
          store.place(target.cell);
        }
      }
    };
    const lock = () => {
      const state = useForgeStore.getState();
      // The pointer capture is how the build walks and places: connect and test
      // need a visible cursor for their panels, so only build may lock.
      if (state.phase !== "build") return;
      if (state.inventoryOpen || state.previewOpen) return;
      // An open inspector lives in the DOM beside the canvas: locking the pointer
      // here would swallow the clicks its buttons need.
      if (state.selectedNodeId !== null) return;
      if (document.pointerLockElement === gl.domElement) return;
      try {
        const request = gl.domElement.requestPointerLock?.();
        void Promise.resolve(request).catch(() => onLockChange(false));
      } catch {
        onLockChange(false);
      }
    };
    const wheel = (event: WheelEvent) => {
      if (document.pointerLockElement !== gl.domElement) return;
      event.preventDefault();
      useForgeStore.getState().selectOffset(event.deltaY > 0 ? 1 : -1);
    };
    const context = (event: Event) => event.preventDefault();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clearKeys);
    window.addEventListener("focusin", clearKeys);
    document.addEventListener("pointerlockchange", change);
    gl.domElement.addEventListener("mousedown", click);
    gl.domElement.addEventListener("click", lock);
    gl.domElement.addEventListener("wheel", wheel, { passive: false });
    gl.domElement.addEventListener("contextmenu", context);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clearKeys);
      window.removeEventListener("focusin", clearKeys);
      document.removeEventListener("pointerlockchange", change);
      gl.domElement.removeEventListener("mousedown", click);
      gl.domElement.removeEventListener("click", lock);
      gl.domElement.removeEventListener("wheel", wheel);
      gl.domElement.removeEventListener("contextmenu", context);
    };
    // Live values (phase, target, lock state) are read from the store, the ref
    // and the document at event time, so the listeners mount exactly once.
  }, [gl, onLockChange]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.code !== "F5" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTextEntry(event.target)
      )
        return;
      // F5 belongs to the world only while the canvas owns the keyboard or the
      // pointer; everywhere else it stays the browser's reload key.
      if (document.activeElement !== gl.domElement && document.pointerLockElement !== gl.domElement)
        return;
      event.preventDefault();
      if (!event.repeat) toggleView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gl, toggleView]);

  useEffect(() => {
    if (view !== "third") return;
    const onKey = (event: KeyboardEvent) => {
      // Ctrl/Cmd/Alt stay with the browser (its zoom, its shortcuts); plain
      // Minus/Equal zoom the boom, unlocked too — the arrow keys look
      // unlocked as well, so the camera follows the same contract.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingOrInteractive(event.target)) return;
      const step =
        event.code === "Minus" || event.code === "NumpadSubtract"
          ? 1
          : event.code === "Equal" || event.code === "NumpadAdd"
            ? -1
            : 0;
      if (!step) return;
      event.preventDefault();
      zoomIndex.current = THREE.MathUtils.clamp(zoomIndex.current + step, 0, ZOOM_STEPS.length - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    zoomDistance.current = THREE.MathUtils.damp(
      zoomDistance.current,
      ZOOM_STEPS[zoomIndex.current] ?? THIRD_PERSON_DISTANCE,
      ZOOM_RATE,
      dt,
    );
    if (document.pointerLockElement !== gl.domElement) {
      velocity.set(0, 0, 0);
      // A sprint kick must settle even after an unlock mid-run (placing a
      // block exits the lock). The settle is restoration, not decoration, so
      // it runs regardless of the reduced-motion preference.
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = THREE.MathUtils.damp(camera.fov, BASE_FOV, FOV_RATE, dt);
        camera.updateProjectionMatrix();
      }
      if (view === "third") {
        applyThirdPersonCamera(
          camera,
          playerPosition.current,
          look.current.yaw,
          look.current.pitch,
          graph,
          zoomDistance.current,
        );
      }
      return;
    }

    const pressed = keys.current;
    const running = pressed.has("ShiftLeft") || pressed.has("ShiftRight");
    const position = view === "first" ? camera.position : playerPosition.current;
    if (view === "first") camera.getWorldDirection(forward);
    else avatarForward(look.current.yaw, forward);
    forward.y = 0;
    forward.normalize();
    right.crossVectors(forward, WORLD_UP).normalize();
    movement.set(0, 0, 0);
    if (pressed.has("KeyW")) movement.add(forward);
    if (pressed.has("KeyS")) movement.sub(forward);
    if (pressed.has("KeyD")) movement.add(right);
    if (pressed.has("KeyA")) movement.sub(right);
    // The input feeds a damped velocity instead of teleporting the player:
    // steps grow in over ~0.2s and shrink out on release, so starting and
    // stopping reads as weight rather than a snap.
    const moving = movement.lengthSq() > 0;
    if (moving) movement.normalize().multiplyScalar(running ? SPRINT_SPEED : WALK_SPEED);
    const rate = moving ? ACCEL_RATE : DECEL_RATE;
    velocity.x = THREE.MathUtils.damp(velocity.x, movement.x, rate, dt);
    velocity.z = THREE.MathUtils.damp(velocity.z, movement.z, rate, dt);
    const stepX = velocity.x * dt;
    const stepZ = velocity.z * dt;
    if (stepX !== 0) {
      const x = THREE.MathUtils.clamp(position.x + stepX, -26, 26);
      if (!collides(graph, { x, y: position.y, z: position.z })) {
        position.x = x;
      }
    }
    if (stepZ !== 0) {
      const z = THREE.MathUtils.clamp(position.z + stepZ, -26, 26);
      if (!collides(graph, { x: position.x, y: position.y, z })) {
        position.z = z;
      }
    }
    // Vertical stays instant on purpose: Space and C step between build
    // levels, where immediate response beats weight.
    const vertical = pressed.has("Space")
      ? (running ? SPRINT_SPEED : WALK_SPEED) * dt
      : pressed.has("KeyC")
        ? -(running ? SPRINT_SPEED : WALK_SPEED) * dt
        : 0;
    position.y = THREE.MathUtils.clamp(
      sweepVertical(graph, position, vertical),
      PLAYER_EYE_HEIGHT,
      15.7,
    );

    // A short sprint fov kick sells the run. Reduced motion only pins the
    // target to the base view: the damp itself always runs, so a leftover
    // kick settles instead of freezing at its last value.
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.damp(
        camera.fov,
        moving && running && !prefersReducedMotion() ? SPRINT_FOV : BASE_FOV,
        FOV_RATE,
        dt,
      );
      camera.updateProjectionMatrix();
    }

    if (view === "first") playerPosition.current.copy(camera.position);
    else
      applyThirdPersonCamera(
        camera,
        playerPosition.current,
        look.current.yaw,
        look.current.pitch,
        graph,
        zoomDistance.current,
      );
  });

  return null;
}

function MouseLook({ view, look }: { view: PlayerView; look: RefObject<PlayerLook> }) {
  const { camera, gl } = useThree();
  const arrows = useRef<Set<string>>(new Set());

  useEffect(() => {
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    look.current.yaw = Math.atan2(-direction.x, -direction.z);
    look.current.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
    const down = (event: KeyboardEvent) => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) return;
      if (isTypingOrInteractive(event.target)) return;
      arrows.current.add(event.code);
      event.preventDefault();
    };
    const up = (event: KeyboardEvent) => arrows.current.delete(event.code);
    const clear = () => arrows.current.clear();
    const move = (event: MouseEvent) => {
      if (document.pointerLockElement !== gl.domElement) return;
      look.current.yaw -= event.movementX * 0.002;
      look.current.pitch = THREE.MathUtils.clamp(
        look.current.pitch - event.movementY * 0.002,
        -1.5,
        1.5,
      );
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("focusin", clear);
    document.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("focusin", clear);
      document.removeEventListener("mousemove", move);
    };
  }, [camera, gl, look]);

  useFrame((_, delta) => {
    const amount = Math.min(delta, 0.05) * 1.6;
    if (arrows.current.has("ArrowLeft")) look.current.yaw += amount;
    if (arrows.current.has("ArrowRight")) look.current.yaw -= amount;
    if (arrows.current.has("ArrowUp"))
      look.current.pitch = Math.min(1.5, look.current.pitch + amount);
    if (arrows.current.has("ArrowDown"))
      look.current.pitch = Math.max(-1.5, look.current.pitch - amount);
    if (view === "first") camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ");
  });

  return null;
}

function TargetGhost({
  onTarget,
  view,
  playerPosition,
}: {
  onTarget: (target: BuildTarget | null) => void;
  view: PlayerView;
  playerPosition: RefObject<THREE.Vector3>;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  const graph = useForgeStore((state) => state.graph);
  const phase = useForgeStore((state) => state.phase);
  const selectedId = useForgeStore((state) => state.selectedId);
  const previous = useRef("");

  useFrame(() => {
    if (!mesh.current) return;
    if (phase !== "build") {
      mesh.current.visible = false;
      if (previous.current) {
        previous.current = "";
        onTarget(null);
      }
      return;
    }
    camera.getWorldDirection(TARGET_RAY_DIRECTION).normalize();
    // Third person rays from the avatar, not the boom camera: the reach then
    // matches what the player could actually touch instead of shrinking by
    // the camera distance behind them.
    const origin = view === "third" ? playerPosition.current : camera.position;
    const hit = raycastGrid(graph, origin, TARGET_RAY_DIRECTION);
    const target = hit ? targetFromHit(graph, hit) : null;
    mesh.current.visible = !!target && target.inBounds;
    if (target) {
      mesh.current.position.set(
        target.cell[0],
        target.cell[2] * LEVEL_STEP + BLOCK_HEIGHT / 2,
        target.cell[1],
      );
      const material = mesh.current.material as THREE.MeshBasicMaterial;
      material.color.set(
        target.occupied ? "#F7768E" : (catalogById(selectedId)?.color ?? "#9ECE6A"),
      );
    }
    const key = target ? `${target.cell.join(":")}:${target.blockId ?? ""}:${target.occupied}` : "";
    if (key !== previous.current) {
      previous.current = key;
      onTarget(target);
    }
  });

  return (
    <mesh ref={mesh} visible={false} raycast={() => null}>
      <boxGeometry args={[BLOCK_SIZE, BLOCK_HEIGHT, BLOCK_SIZE]} />
      <meshBasicMaterial color="#9ECE6A" transparent opacity={0.28} depthWrite={false} />
    </mesh>
  );
}

const SPAWN_DURATION = 0.24;
const SPAWN_STAGGER = 0.045;
const SPAWN_MAX_DELAY = 0.5;
const SPAWN_DROP = 0.4;

type SpawnEntry = { group: THREE.Group; elapsed: number };

/** Pure spawn schedule: a fresh batch staggers in, a single block pops at once. */
export function spawnDelaysFor(
  previousIds: ReadonlySet<string> | null,
  nodes: readonly { id: string }[],
): Map<string, number> {
  const delays = new Map<string, number>();
  let index = 0;
  for (const node of nodes) {
    if (!previousIds || !previousIds.has(node.id)) {
      delays.set(node.id, Math.min(index * SPAWN_STAGGER, SPAWN_MAX_DELAY));
      index += 1;
    }
  }
  return delays;
}

function Blocks({ graph }: { graph: ForgeGraph }) {
  const phase = useForgeStore((state) => state.phase);
  const selectedNodeId = useForgeStore((state) => state.selectedNodeId);
  const selectNode = useForgeStore((state) => state.selectNode);
  const lang = useStore((state) => state.prefs.lang);
  const edgePositions = useMemo(() => {
    const nodesById = new Map(graph.nodes.map((node) => [node.id, node] as const));
    const positions: number[] = [];
    for (const edge of graph.edges) {
      const from = nodesById.get(edge.from);
      const to = nodesById.get(edge.to);
      if (!from || !to) continue;
      positions.push(
        from.cell[0],
        (from.cell[2] ?? 0) * LEVEL_STEP + BLOCK_HEIGHT / 2,
        from.cell[1],
        to.cell[0],
        (to.cell[2] ?? 0) * LEVEL_STEP + BLOCK_HEIGHT / 2,
        to.cell[1],
      );
    }
    return new Float32Array(positions);
  }, [graph]);

  const groupRefs = useRef(new Map<string, RefObject<THREE.Group | null>>());
  const lastGraph = useRef<ForgeGraph | null>(null);
  const delayCache = useRef(new WeakMap<ForgeGraph, Map<string, number>>());
  const spawning = useRef(new Map<string, SpawnEntry>());
  const finished = useRef(new Set<string>());

  // Which nodes are new on this graph? Cached per graph object so re-renders
  // cannot double-count them: a fresh world lands as a staggered cascade, a
  // single placement pops alone, undo and redo pop what they bring back.
  let spawnDelays = delayCache.current.get(graph);
  if (!spawnDelays) {
    const previous = lastGraph.current;
    const previousIds = previous ? new Set(previous.nodes.map((node) => node.id)) : null;
    spawnDelays = spawnDelaysFor(previousIds, graph.nodes);
    delayCache.current.set(graph, spawnDelays);
    lastGraph.current = graph;
  }

  const groupRefFor = (id: string): RefObject<THREE.Group | null> => {
    let ref = groupRefs.current.get(id);
    if (!ref) {
      ref = { current: null };
      groupRefs.current.set(id, ref);
    }
    return ref;
  };

  useFrame((_, delta) => {
    const currentIds = new Set(graph.nodes.map((node) => node.id));
    for (const id of finished.current) if (!currentIds.has(id)) finished.current.delete(id);
    for (const id of groupRefs.current.keys())
      if (!currentIds.has(id)) groupRefs.current.delete(id);

    if (prefersReducedMotion()) {
      for (const entry of spawning.current.values()) {
        entry.group.scale.setScalar(1);
        entry.group.position.y = 0;
      }
      spawning.current.clear();
      // Pending spawns count as handled while reduced: they render at rest
      // scale instead of cascading the moment the preference flips back.
      for (const id of spawnDelays.keys()) if (currentIds.has(id)) finished.current.add(id);
      return;
    }

    for (const [id, delay] of spawnDelays) {
      if (finished.current.has(id) || spawning.current.has(id)) continue;
      const group = groupRefs.current.get(id)?.current;
      if (!group) continue;
      finished.current.add(id);
      spawning.current.set(id, { group, elapsed: -delay });
      // Park the block out of sight until its stagger slot opens: a fresh
      // group otherwise stands at full scale and blinks down when its pop
      // finally begins.
      group.scale.setScalar(0.001);
      group.position.y = SPAWN_DROP;
    }

    for (const [id, entry] of spawning.current) {
      entry.elapsed += Math.min(delta, 0.05);
      const progress = entry.elapsed / SPAWN_DURATION;
      if (progress <= 0) continue; // still waiting out its stagger slot
      if (progress >= 1) {
        entry.group.scale.setScalar(1);
        entry.group.position.y = 0;
        spawning.current.delete(id);
        continue;
      }
      entry.group.scale.setScalar(0.55 + 0.45 * easeOutBack(progress));
      entry.group.position.y = (1 - progress) * SPAWN_DROP;
    }
  });

  return (
    <group>
      {graph.edges.length > 0 && (
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[edgePositions, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#7DCFFF" transparent opacity={0.75} />
        </lineSegments>
      )}
      {graph.nodes.map((node) => {
        const level = node.cell[2] ?? 0;
        const selected = node.id === selectedNodeId;
        return (
          <group key={node.id} ref={groupRefFor(node.id)}>
            <mesh
              position={[node.cell[0], level * LEVEL_STEP + 0.55, node.cell[1]]}
              castShadow
              onClick={(event) => {
                event.stopPropagation();
                if (phase === "connect") selectNode(node.id);
              }}
            >
              <boxGeometry args={[BLOCK_SIZE, BLOCK_HEIGHT, BLOCK_SIZE]} />
              <meshStandardMaterial
                color={node.color}
                roughness={0.58}
                emissive={selected ? node.color : "#000000"}
                emissiveIntensity={selected ? 0.45 : 0}
              />
              {selected && (
                <mesh scale={1.08}>
                  <boxGeometry args={[BLOCK_SIZE, BLOCK_HEIGHT, BLOCK_SIZE]} />
                  <meshBasicMaterial color="#F2EFE8" wireframe transparent opacity={0.8} />
                </mesh>
              )}
              <Html
                center
                distanceFactor={11}
                position={[0, 0.1, BLOCK_SIZE / 2 + 0.04]}
                // drei's default range reaches 16777271, which would float every
                // label over the preview window and the side panels.
                zIndexRange={[1, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span className="forge-block-label">
                  {nodeLabel(node, lang, catalogById(node.catalogId)?.name)}
                </span>
              </Html>
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Exported for a DOM-free world test and for use by the HUD. */
export function blockSummary(graph: ForgeGraph, lang: ForgeLang = "en"): string {
  return graph.nodes
    .map((node) => catalogById(node.catalogId)?.name[lang] ?? nodeLabel(node, lang))
    .join(", ");
}

const PLOT_EDGE = 27;
const SPAWN_POINT_Z = 5.5;

/**
 * Reads the build plot like a Minecraft plot world: a pale frame marks where
 * building ends, a faint grid shows the cells, the spawn ring says "you start
 * here". Purely decorative — every piece opts out of raycasting.
 */
function BuildAreaOverlay() {
  const frame = useMemo(() => {
    const y = 0.03;
    return new Float32Array([
      -PLOT_EDGE,
      y,
      -PLOT_EDGE,
      PLOT_EDGE,
      y,
      -PLOT_EDGE,
      PLOT_EDGE,
      y,
      -PLOT_EDGE,
      PLOT_EDGE,
      y,
      PLOT_EDGE,
      PLOT_EDGE,
      y,
      PLOT_EDGE,
      -PLOT_EDGE,
      y,
      PLOT_EDGE,
      -PLOT_EDGE,
      y,
      PLOT_EDGE,
      -PLOT_EDGE,
      y,
      -PLOT_EDGE,
    ]);
  }, []);
  const grid = useMemo(() => {
    const positions: number[] = [];
    for (let line = -PLOT_EDGE; line <= PLOT_EDGE; line += 2) {
      positions.push(line, 0.02, -PLOT_EDGE, line, 0.02, PLOT_EDGE);
      positions.push(-PLOT_EDGE, 0.02, line, PLOT_EDGE, 0.02, line);
    }
    return new Float32Array(positions);
  }, []);
  return (
    <group name="forge-plot-overlay">
      <lineSegments raycast={() => null}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[frame, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#f2e9d4" transparent opacity={0.55} depthWrite={false} />
      </lineSegments>
      <lineSegments raycast={() => null}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[grid, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#1e3a24" transparent opacity={0.14} depthWrite={false} />
      </lineSegments>
      <mesh position={[0, 0.02, SPAWN_POINT_Z]} rotation-x={-Math.PI / 2} raycast={() => null}>
        <ringGeometry args={[0.7, 1.1, 32]} />
        <meshBasicMaterial
          color="#e8503c"
          transparent
          opacity={0.4}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/** A painted gradient dome: fog-colored at the horizon, deeper blue above. */
function SkyDome() {
  const geometry = useMemo(() => {
    const dome = new THREE.SphereGeometry(260, 24, 14);
    const positions = dome.getAttribute("position");
    const colors = new Float32Array(positions.count * 3);
    const horizon = new THREE.Color("#b7e3e8");
    const zenith = new THREE.Color("#6fb9de");
    const color = new THREE.Color();
    for (let index = 0; index < positions.count; index += 1) {
      const height = THREE.MathUtils.clamp(positions.getY(index) / 260, 0, 1);
      color.copy(horizon).lerp(zenith, Math.pow(height, 0.85));
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    dome.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return dome;
  }, []);
  // Prop-passed geometry is not disposed by R3F on unmount, so the dome
  // cleans up after itself (it is rebuilt if the memo ever re-runs).
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} frustumCulled={false} raycast={() => null} renderOrder={-1}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

export function VoxelWorld() {
  const graph = useForgeStore((state) => state.graph);
  const lang = useStore((state) => state.prefs.lang);
  const [locked, setLocked] = useState(false);
  const [target, setTarget] = useState<BuildTarget | null>(null);
  const targetRef = useRef<BuildTarget | null>(null);
  const [view, setView] = useState<PlayerView>("first");
  const playerPosition = useRef(new THREE.Vector3(0, PLAYER_EYE_HEIGHT, SPAWN_POINT_Z));
  const look = useRef<PlayerLook>({ yaw: 0, pitch: 0 });
  const sun = useRef<THREE.DirectionalLight>(null);
  const toggleView = useCallback(
    () => setView((current) => (current === "first" ? "third" : "first")),
    [],
  );
  useEffect(() => {
    // The default shadow frustum spans ±5 units, which strands every shadow
    // at spawn. A negative near matters as much as the wide edges: casters on
    // the sun side of the light sit *behind* a near plane of +1 and would
    // silently drop their shadows.
    const light = sun.current;
    if (!light) return;
    const frustum = light.shadow.camera;
    frustum.left = -48;
    frustum.right = 48;
    frustum.top = 48;
    frustum.bottom = -48;
    frustum.near = -40;
    frustum.far = 100;
    frustum.updateProjectionMatrix();
  }, []);
  const handleTarget = useCallback((next: BuildTarget | null) => {
    // The ref feeds the Controls listeners without re-mounting them on every
    // hover step; the state only drives the readout rendering.
    targetRef.current = next;
    setTarget(next);
  }, []);

  const targetNode = target?.blockId
    ? graph.nodes.find((node) => node.id === target.blockId)
    : undefined;
  const targetText = target
    ? forgeText(lang, "world.target", {
        x: target.cell[0],
        z: target.cell[1],
        level: target.cell[2],
      })
    : forgeText(lang, "world.outOfReach");
  const targetLabel = target
    ? targetNode
      ? forgeText(lang, "world.targetBlock", {
          target: targetText,
          block: nodeLabel(targetNode, lang, catalogById(targetNode.catalogId)?.name),
        })
      : targetText
    : forgeText(lang, "world.outOfReach");

  return (
    <div
      className="forge-world"
      data-testid="forge-world"
      data-view={view}
      aria-label={forgeText(lang, "world.aria")}
    >
      <Canvas
        camera={{ position: [0, PLAYER_EYE_HEIGHT, SPAWN_POINT_Z], fov: BASE_FOV }}
        dpr={[1, 1.5]}
        shadows
        onCreated={({ gl }) => {
          gl.domElement.tabIndex = 0;
          gl.domElement.setAttribute("aria-label", forgeText(lang, "world.canvas"));
        }}
      >
        <SkyDome />
        <ambientLight intensity={1.15} />
        <directionalLight
          ref={sun}
          position={[8, 14, 6]}
          intensity={1.65}
          color="#fff2dd"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-normalBias={0.03}
          shadow-bias={-0.0002}
        />
        <directionalLight position={[-10, 8, -8]} intensity={0.3} color="#cfe4ff" />
        <VoxelTerrain />
        <BuildAreaOverlay />
        <Blocks graph={graph} />
        <MouseLook view={view} look={look} />
        <TargetGhost onTarget={handleTarget} view={view} playerPosition={playerPosition} />
        <PlayerAvatar view={view} playerPosition={playerPosition} look={look} />
        <Controls
          targetRef={targetRef}
          onLockChange={setLocked}
          view={view}
          playerPosition={playerPosition}
          look={look}
          toggleView={toggleView}
        />
      </Canvas>
      <ForgePreviewWindow />
      <button
        type="button"
        className="forge-view-toggle"
        data-testid="forge-view-toggle"
        aria-pressed={view === "third"}
        onClick={toggleView}
      >
        {forgeText(lang, "world.viewToggle")} <kbd>F5</kbd>
      </button>
      <div className="forge-crosshair" aria-hidden="true" />
      <div className="forge-world-readout forge-pointer-state" aria-live="polite">
        <strong>{targetLabel}</strong>
        <span>{forgeText(lang, locked ? "world.locked" : "world.unlocked")}</span>
      </div>
    </div>
  );
}
