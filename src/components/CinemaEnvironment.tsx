"use client";

import { useMemo } from "react";
import {
  AUDITORIUM,
  SCREEN,
  LAYOUT,
  ROWS,
  LAST_ROW_Z,
} from "@/config/theatreConfig";
import { useTheatreStore } from "@/store/useTheatreStore";

const ROOM_Z_MIN = SCREEN.z - 1.5;
const ROOM_Z_MAX = LAST_ROW_Z + 3.5;
const ROOM_DEPTH = ROOM_Z_MAX - ROOM_Z_MIN;
const ROOM_CENTER_Z = (ROOM_Z_MIN + ROOM_Z_MAX) / 2;

/** Aisle X positions used for the glowing step lights. */
const AISLE_X = [0, -6.4, 6.4];

export default function CinemaEnvironment() {
  const steps = useMemo(() => {
    return ROWS.map((row, i) => {
      const top = i * LAYOUT.riserHeight;
      const bottom = i > 0 ? (i - 1) * LAYOUT.riserHeight : -0.3;
      const height = top - bottom;
      const z = LAYOUT.startZ + i * LAYOUT.rowSpacing;
      return { z, centerY: (top + bottom) / 2, height, top };
    });
  }, []);

  const halfW = AUDITORIUM.width / 2;

  // Keep the camera cleanly inside the auditorium bounds:
  //  - Aerial view looks down from below the ceiling, so drop the ceiling.
  //  - Side view sits outside the +X wall, so drop that (near) wall.
  const mode = useTheatreStore((s) => s.cameraMode);
  const showCeiling = mode !== "aerial";
  const showNearWall = mode !== "side";

  return (
    <group>
      {/* Ambient + fill lighting (dim, cinematic) */}
      <ambientLight intensity={0.35} color="#9fb6d6" />
      <hemisphereLight
        intensity={0.25}
        color="#cfe3ff"
        groundColor="#0a0f1a"
      />
      <directionalLight
        position={[6, 18, 10]}
        intensity={0.25}
        color="#aac4ff"
      />

      {/* Base floor (front walkway + under-structure) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, ROOM_CENTER_Z]}
        receiveShadow
      >
        <planeGeometry args={[AUDITORIUM.width + 4, ROOM_DEPTH]} />
        <meshStandardMaterial color="#0b0f18" roughness={0.95} />
      </mesh>

      {/* Tiered seating platforms (the rake) */}
      {steps.map((s, i) => (
        <mesh key={i} position={[0, s.centerY, s.z]} receiveShadow castShadow>
          <boxGeometry args={[AUDITORIUM.width - 0.6, s.height, LAYOUT.rowSpacing + 0.06]} />
          <meshStandardMaterial color="#10151f" roughness={0.9} />
        </mesh>
      ))}

      {/* Glowing step lights along the aisles */}
      {steps.map((s, i) =>
        AISLE_X.map((ax) => (
          <mesh
            key={`${i}-${ax}`}
            position={[ax, s.top + 0.03, s.z - LAYOUT.rowSpacing / 2]}
          >
            <boxGeometry args={[0.5, 0.05, 0.1]} />
            <meshStandardMaterial
              color="#0ea5e9"
              emissive="#38bdf8"
              emissiveIntensity={1.4}
              toneMapped={false}
            />
          </mesh>
        ))
      )}

      {/* Dark acoustic side walls (hide the near wall in side view) */}
      {[-1, 1].map((side) =>
        side === 1 && !showNearWall ? null : (
          <mesh
            key={side}
            position={[side * halfW, AUDITORIUM.ceilingHeight / 2, ROOM_CENTER_Z]}
          >
            <boxGeometry args={[0.6, AUDITORIUM.ceilingHeight, ROOM_DEPTH]} />
            <meshStandardMaterial color="#0a0e16" roughness={1} />
          </mesh>
        )
      )}

      {/* Back wall */}
      <mesh
        position={[0, AUDITORIUM.ceilingHeight / 2, ROOM_Z_MAX]}
      >
        <boxGeometry args={[AUDITORIUM.width + 4, AUDITORIUM.ceilingHeight, 0.6]} />
        <meshStandardMaterial color="#080b12" roughness={1} />
      </mesh>

      {/* Ceiling (dark) — hidden in aerial view so the top-down look is clear */}
      {showCeiling && (
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, AUDITORIUM.ceilingHeight, ROOM_CENTER_Z]}
        >
          <planeGeometry args={[AUDITORIUM.width + 4, ROOM_DEPTH]} />
          <meshStandardMaterial color="#05070d" roughness={1} side={2} />
        </mesh>
      )}

      {/* Wall behind the screen */}
      <mesh position={[0, AUDITORIUM.ceilingHeight / 2, SCREEN.z - 1]}>
        <boxGeometry args={[AUDITORIUM.width + 4, AUDITORIUM.ceilingHeight, 0.6]} />
        <meshStandardMaterial color="#060912" roughness={1} />
      </mesh>
    </group>
  );
}
