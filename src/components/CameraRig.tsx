"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTheatreStore } from "@/store/useTheatreStore";
import { SCREEN_CENTER } from "@/config/theatreConfig";
import { eyePosition } from "@/utils/seatScoring";

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

// Aerial: stays INSIDE the room (below the ceiling, in front of the back wall).
const AERIAL = { theta: 0, phi: 0.9, radius: 15 };
const AERIAL_TARGET = new THREE.Vector3(0, 3, -2);
// Side: sits outside the +X wall (which is hidden in side mode) for a clean cross-section.
const SIDE = { theta: Math.PI / 2, phi: 1.05, radius: 18 };
const SIDE_TARGET = new THREE.Vector3(0, 4, -2);

export default function CameraRig() {
  const { camera, gl } = useThree();

  // Persistent orbit state, per non-FP mode.
  const aerial = useRef({ ...AERIAL });
  const side = useRef({ ...SIDE });
  // First-person look-around offsets.
  const fp = useRef({ yaw: 0, pitch: 0 });

  const lookAt = useRef(new THREE.Vector3(0, 4, 0));
  const fov = useRef(45);

  // Reset look-around offsets whenever the camera mode or focused seat changes
  // so stale offsets can't fight the transition between seats.
  const mode = useTheatreStore((s) => s.cameraMode);
  const focusedSeatId = useTheatreStore((s) => s.focusedSeatId);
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
        o.theta = clamp(o.theta - dx * 0.005, -1.2, 1.2);
        o.phi = clamp(o.phi - dy * 0.004, 0.8, 1.0);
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

  const computeOrbit = (
    target: THREE.Vector3,
    o: { theta: number; phi: number; radius: number },
    out: THREE.Vector3
  ) => {
    out.set(
      target.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta),
      target.y + o.radius * Math.cos(o.phi),
      target.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)
    );
  };

  const targetPos = useRef(new THREE.Vector3(0, 12, 10));
  const targetLook = useRef(new THREE.Vector3(0, 3, -2));

  useFrame((_, delta) => {
    const state = useTheatreStore.getState();
    const seats = state.seats;
    const m = state.cameraMode;
    const seat =
      seats.find((s) => s.id === state.focusedSeatId) ??
      seats.find((s) => state.selectedSeatIds.includes(s.id)) ??
      null;

    let targetFov = 45;

    if (m === "firstPerson" && seat) {
      const eye = eyePosition(seat);
      targetPos.current.set(eye.x, eye.y, eye.z);
      const fwd = new THREE.Vector3(
        SCREEN_CENTER.x - eye.x,
        SCREEN_CENTER.y - eye.y,
        SCREEN_CENTER.z - eye.z
      ).normalize();
      const euler = new THREE.Euler(fp.current.pitch, fp.current.yaw, 0, "YXZ");
      fwd.applyEuler(euler);
      targetLook.current.copy(targetPos.current).add(fwd);
      targetFov = 62;
    } else if (m === "side") {
      computeOrbit(SIDE_TARGET, side.current, targetPos.current);
      targetLook.current.copy(SIDE_TARGET);
      targetFov = 42;
    } else {
      // Aerial overview (default when no seat / not first-person).
      computeOrbit(AERIAL_TARGET, aerial.current, targetPos.current);
      targetLook.current.copy(AERIAL_TARGET);
      targetFov = 45;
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
