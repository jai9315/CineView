"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTheatreStore } from "@/store/useTheatreStore";
import { getPreset, rowFloorY, rowZ, screenCenter } from "@/config/theatreConfig";
import { eyePosition } from "@/utils/seatScoring";
import type { ScreenId } from "@/types";

const DEG = 180 / Math.PI;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Orbit presets expressed as angles; radii are derived to fit the room. */
const AERIAL = { theta: 0, phi: 0.9 };
const SIDE = { theta: Math.PI / 2, phi: 1.05 };

interface Framing {
  /** Where the camera looks in aerial / side mode. */
  look: THREE.Vector3;
  /** Orbit radius that keeps the aerial camera inside the shell. */
  aerialRadius: number;
  /** Orbit radius for the side cross-section. */
  sideRadius: number;
  /** Points that must stay in frame (four corners of the seating block). */
  fitPoints: THREE.Vector3[];
}

/**
 * Derive room-relative framing. Radii are clamped so the camera never leaves
 * the shell (the previous fixed values only suited one hall), and the FOV is
 * fitted to the seating block at runtime instead of being hard-coded.
 */
function frameFor(screenId: ScreenId): Framing {
  const preset = getPreset(screenId);
  const rowCount = preset.rows.length;
  const firstZ = rowZ(preset, 0);
  const lastZ = rowZ(preset, rowCount - 1);
  const lastY = rowFloorY(preset, rowCount - 1);
  const midZ = (firstZ + lastZ) / 2;
  const look = new THREE.Vector3(0, Math.max(1.5, lastY * 0.42), midZ);

  // Keep the aerial camera below the ceiling and in front of the back wall.
  const maxUp = preset.auditorium.ceilingHeight - 1.0 - look.y;
  const maxBack = lastZ + 3.0 - 1.2 - midZ;
  const aerialRadius = clamp(
    Math.min(
      maxUp / Math.max(0.2, Math.cos(AERIAL.phi)),
      maxBack / Math.max(0.2, Math.sin(AERIAL.phi))
    ),
    7,
    22
  );

  // Side camera sits outside the near (+X) wall, which is hidden in side mode,
  // but must stay below the ceiling so the roof doesn't occlude the rake.
  const sideRadius = clamp(
    Math.max(12, preset.auditorium.width * 0.85),
    12,
    26
  );

  const halfW = preset.auditorium.width / 2 - 1;
  const fitPoints = [
    new THREE.Vector3(-halfW, 0, firstZ),
    new THREE.Vector3(halfW, 0, firstZ),
    new THREE.Vector3(-halfW, lastY + 1.5, lastZ),
    new THREE.Vector3(halfW, lastY + 1.5, lastZ),
  ];

  return { look, aerialRadius, sideRadius, fitPoints };
}

/** Smallest vertical FOV that keeps every fit point inside the frame. */
function fitFov(
  camera: THREE.Camera,
  pos: THREE.Vector3,
  target: THREE.Vector3,
  points: THREE.Vector3[]
): number {
  const view = new THREE.Matrix4().lookAt(
    pos,
    target,
    new THREE.Vector3(0, 1, 0)
  );
  const inv = view.clone().invert();
  const aspect =
    camera instanceof THREE.PerspectiveCamera ? camera.aspect || 1.6 : 1.6;
  let tanHalf = 0;
  const p = new THREE.Vector3();
  for (const pt of points) {
    p.copy(pt).sub(pos).applyMatrix4(inv);
    const depth = -p.z;
    if (depth <= 0.001) continue;
    tanHalf = Math.max(tanHalf, Math.abs(p.y) / depth, Math.abs(p.x) / depth / aspect);
  }
  const fov = 2 * Math.atan(tanHalf * 1.12) * DEG; // 12 % breathing room
  return clamp(fov, 38, 72);
}

export default function CameraRig() {
  const { camera, gl } = useThree();

  // Persistent orbit state, per non-FP mode.
  const aerial = useRef({ ...AERIAL });
  const side = useRef({ ...SIDE });
  // First-person look-around offsets.
  const fp = useRef({ yaw: 0, pitch: 0 });

  const lookAt = useRef(new THREE.Vector3(0, 4, 0));

  const mode = useTheatreStore((s) => s.cameraMode);
  const focusedSeatId = useTheatreStore((s) => s.focusedSeatId);
  const screenId = useTheatreStore((s) => s.screenId);
  const frame = useRef<Framing>(
    frameFor(useTheatreStore.getState().screenId)
  );

  // Rebuild framing whenever the auditorium changes.
  useEffect(() => {
    frame.current = frameFor(screenId);
  }, [screenId]);

  // Clean camera reset on a screen switch: restore default orbit angles and
  // snap straight into the new hall's aerial establishing shot rather than
  // gliding from the previous room (which reads as flying through walls).
  useEffect(() => {
    aerial.current = { ...AERIAL };
    side.current = { ...SIDE };
    fp.current = { yaw: 0, pitch: 0 };
    const f = frameFor(screenId);
    const pos = new THREE.Vector3(
      f.look.x + f.aerialRadius * Math.sin(AERIAL.phi) * Math.sin(AERIAL.theta),
      f.look.y + f.aerialRadius * Math.cos(AERIAL.phi),
      f.look.z + f.aerialRadius * Math.sin(AERIAL.phi) * Math.cos(AERIAL.theta)
    );
    camera.position.copy(pos);
    lookAt.current.copy(f.look);
    camera.lookAt(lookAt.current);
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = fitFov(camera, pos, f.look, f.fitPoints);
      camera.updateProjectionMatrix();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenId]);

  // Reset look-around offsets whenever the camera mode or focused seat changes
  // so stale offsets can't fight the transition between seats.
  useEffect(() => {
    fp.current.yaw = 0;
    fp.current.pitch = 0;
  }, [mode, focusedSeatId]);

  // Pointer drag → orbit (aerial/side) or look-around (first person).
  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      dragging = false;
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const m = useTheatreStore.getState().cameraMode;
      if (m === "firstPerson") {
        fp.current.yaw = clamp(fp.current.yaw - dx * 0.005, -1.1, 1.1);
        fp.current.pitch = clamp(fp.current.pitch - dy * 0.004, -0.6, 0.6);
      } else if (m === "side") {
        const o = side.current;
        o.theta = clamp(o.theta - dx * 0.005, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5);
        o.phi = clamp(o.phi - dy * 0.004, 1.0, 1.25);
      } else {
        const o = aerial.current;
        o.theta = clamp(o.theta - dx * 0.005, -1.1, 1.1);
        o.phi = clamp(o.phi - dy * 0.004, 0.78, 1.02);
      }
    };

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointermove", move);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointermove", move);
    };
  }, [gl]);

  const targetPos = useRef(new THREE.Vector3(0, 12, 10));
  const targetLook = useRef(new THREE.Vector3(0, 3, -2));

  useFrame((_, delta) => {
    const state = useTheatreStore.getState();
    const seats = state.seats;
    const m = state.cameraMode;
    const preset = getPreset(state.screenId);
    const f = frame.current;
    const seat =
      seats.find((s) => s.id === state.focusedSeatId) ??
      seats.find((s) => state.selectedSeatIds.includes(s.id)) ??
      null;

    let targetFov = 45;

    if (m === "firstPerson" && seat) {
      const eye = eyePosition(seat);
      targetPos.current.set(eye.x, eye.y, eye.z);
      const center = screenCenter(preset);
      const fwd = new THREE.Vector3(
        center.x - eye.x,
        center.y - eye.y,
        center.z - eye.z
      ).normalize();
      const euler = new THREE.Euler(fp.current.pitch, fp.current.yaw, 0, "YXZ");
      fwd.applyEuler(euler);
      targetLook.current.copy(targetPos.current).add(fwd);
      targetFov = 62;
    } else if (m === "side") {
      targetPos.current.set(
        f.look.x + f.sideRadius * Math.sin(side.current.phi) * Math.sin(side.current.theta),
        // Stay below the roof so the ceiling plane can't occlude the rake.
        Math.min(
          preset.auditorium.ceilingHeight - 0.9,
          f.look.y + f.sideRadius * Math.cos(side.current.phi)
        ),
        f.look.z + f.sideRadius * Math.sin(side.current.phi) * Math.cos(side.current.theta)
      );
      targetLook.current.copy(f.look);
      targetFov = fitFov(camera, targetPos.current, f.look, f.fitPoints);
    } else {
      // Aerial overview (default when no seat / not first-person).
      targetPos.current.set(
        f.look.x + f.aerialRadius * Math.sin(aerial.current.phi) * Math.sin(aerial.current.theta),
        f.look.y + f.aerialRadius * Math.cos(aerial.current.phi),
        f.look.z + f.aerialRadius * Math.sin(aerial.current.phi) * Math.cos(aerial.current.theta)
      );
      targetLook.current.copy(f.look);
      targetFov = fitFov(camera, targetPos.current, f.look, f.fitPoints);
    }

    // Smoothly glide position, look target and FOV.
    const kPos = Math.min(1, delta * 4);
    const kLook = Math.min(1, delta * 8);
    const kFov = Math.min(1, delta * 4);

    camera.position.lerp(targetPos.current, kPos);
    lookAt.current.lerp(targetLook.current, kLook);
    camera.lookAt(lookAt.current);

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov += (targetFov - camera.fov) * kFov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
