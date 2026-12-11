"use client";

import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import CinemaEnvironment from "./CinemaEnvironment";
import Screen3D from "./Screen3D";
import Seats3D from "./Seats3D";
import CameraRig from "./CameraRig";
import { AUDITORIUM } from "@/config/theatreConfig";

export default function SceneCanvas() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ position: [0, 16, 30], fov: 45, near: 0.1, far: 200 }}
    >
      <color attach="background" args={["#05070d"]} />
      <fog attach="fog" args={["#05070d", 35, 80]} />

      <CinemaEnvironment />
      <Screen3D />
      <Seats3D />
      <CameraRig />
    </Canvas>
  );
}
