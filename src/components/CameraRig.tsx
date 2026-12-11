"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useTheatreStore } from "@/store/useTheatreStore";
import { SCREEN_CENTER } from "@/config/theatreConfig";
import { eyePosition } from "@/utils/seatScoring";

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export default function CameraRig() {
  const { camera, gl } = useThree();

  // Persistent orbit state, per non-FP mode.
  const aerial = useRef({ theta: 0, phi: 0.85, radius: 30 });
  const side = useRef({ theta: Math.PI / 2, phi: 1.0, radius: 27 });
  // First-person look-around offsets.
  const fp = useRef({ yaw: 0, pitch: 0 });

  const lookAt = useRef(new THREE.Vector3(0, 4, 0));
  const fov = useRef(45);

  // Reset look-around when the selected seat changes.
  const selectedId = useTheatreStore((s) => s.selectedSeatId);
  useEffect(() => {
    fp.current.yaw = 0;
    fp.current.pitch = 0;
  }, [selectedId]);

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
      const mode = useTheatreStore.getState().cameraMode;
      if (mode === "firstPerson") {
        fp.current.yaw = clamp(fp.current.yaw - dx * 0.005, -1.1, 1.1);
        fp.current.pitch = clamp(fp.current.pitch - dy * 0.004, -0.6, 0.6);
      } else {
        const o = mode === "side" ? side.current : aerial.current;
        o.theta -= dx * 0.005;
        o.phi = clamp(o.phi - dy * 0.004, 0.15, 1.45);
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

  const targetPos = useRef(new THREE.Vector3(0, 16, 30));
  const targetLook = useRef(new THREE.Vector3(0, 3, 0));

  useFrame((_, delta) => {
    const seats = useTheatreStore.getState().seats;
    const mode = useTheatreStore.getState().cameraMode;
    const selId = useTheatreStore.getState().selectedSeatId;
    const seat = seats.find((s) => s.id === selId) ?? null;

    let targetFov = 45;

    if (mode === "firstPerson" && seat) {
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
    } else if (mode === "side") {
      const o = side.current;
      const tgt = new THREE.Vector3(0, 4, -2);
      targetPos.current.set(
        tgt.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        tgt.y + o.radius * Math.cos(o.phi),
        tgt.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)
      );
      targetLook.current.copy(tgt);
      targetFov = 42;
    } else {
      const o = aerial.current;
      const tgt = new THREE.Vector3(0, 3, 0);
      targetPos.current.set(
        tgt.x + o.radius * Math.sin(o.phi) * Math.sin(o.theta),
        tgt.y + o.radius * Math.cos(o.phi),
        tgt.z + o.radius * Math.sin(o.phi) * Math.cos(o.theta)
      );
      targetLook.current.copy(tgt);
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
