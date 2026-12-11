"use client";

import { useMemo } from "react";
import {
  getPreset,
  roomBounds,
  rowFloorY,
  rowZ,
  screenBottom,
} from "@/config/theatreConfig";
import { aisleX } from "@/utils/seatScoring";
import { useTheatreStore } from "@/store/useTheatreStore";

/**
 * Procedural room shell + tiered rake for whichever auditorium is active.
 * Every dimension comes from the preset, so switching screens rebuilds the
 * walls, ceiling, step platforms and aisle lighting automatically.
 */
export default function CinemaEnvironment() {
  const screenId = useTheatreStore((s) => s.screenId);
  const mode = useTheatreStore((s) => s.cameraMode);
  const preset = getPreset(screenId);
  const seats = useTheatreStore((s) => s.seats);

  const bounds = useMemo(() => roomBounds(preset), [preset]);
  const halfW = preset.auditorium.width / 2;

  /** One step platform per row. */
  const steps = useMemo(
    () =>
      preset.rows.map((_, i) => {
        const top = rowFloorY(preset, i);
        const bottom = i > 0 ? rowFloorY(preset, i - 1) : -0.3;
        return {
          z: rowZ(preset, i),
          centerY: (top + bottom) / 2,
          height: top - bottom,
          top,
        };
      }),
    [preset]
  );

  /** Walkway X positions derived from the widest row's block gaps. */
  const aisles = useMemo(() => {
    const widest = preset.rows.reduce((a, b) => (b.seats > a.seats ? b : a));
    const rowSeats = seats.filter((s) => s.row === widest.label);
    const fromSeats = aisleX(preset, rowSeats);
    if (fromSeats.length > 0) return fromSeats;
    // Fall back to the nominal centre + side aisles.
    return [0, -halfW + 1.6, halfW - 1.6];
  }, [preset, seats, halfW]);

  // Keep the camera cleanly inside the auditorium bounds:
  //  - Aerial view looks down from below the ceiling, so drop the ceiling.
  //  - Side view sits outside the +X wall, so drop that (near) wall.
  const showCeiling = mode !== "aerial";
  const showNearWall = mode !== "side";

  return (
    <group>
      {/* Ambient + fill lighting (dim, cinematic) */}
      <ambientLight intensity={0.35} color="#9fb6d6" />
      <hemisphereLight intensity={0.25} color="#cfe3ff" groundColor="#0a0f1a" />
      <directionalLight position={[6, 18, 10]} intensity={0.25} color="#aac4ff" />

      {/* Base floor (front walkway + under-structure) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, bounds.centerZ]}
        receiveShadow
      >
        <planeGeometry args={[preset.auditorium.width + 4, bounds.depth]} />
        <meshStandardMaterial color="#0b0f18" roughness={0.95} />
      </mesh>

      {/* Tiered seating platforms (the rake) */}
      {steps.map((s, i) => (
        <mesh key={i} position={[0, s.centerY, s.z]} receiveShadow castShadow>
          <boxGeometry
            args={[preset.auditorium.width - 0.6, s.height, preset.layout.rowSpacing + 0.06]}
          />
          <meshStandardMaterial color="#10151f" roughness={0.9} />
        </mesh>
      ))}

      {/* Front walkway plinth below the screen */}
      <mesh
        position={[0, 0.15, preset.screen.z + 2.2]}
        receiveShadow
      >
        <boxGeometry args={[preset.auditorium.width - 0.6, 0.3, 2.2]} />
        <meshStandardMaterial color="#121826" roughness={0.85} />
      </mesh>

      {/* Glowing step lights along the aisles */}
      {steps.map((s, i) =>
        aisles.map((ax) => (
          <mesh
            key={`${i}-${ax}`}
            position={[ax, s.top + 0.03, s.z - preset.layout.rowSpacing / 2]}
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
            position={[
              side * halfW,
              preset.auditorium.ceilingHeight / 2,
              bounds.centerZ,
            ]}
          >
            <boxGeometry
              args={[0.6, preset.auditorium.ceilingHeight, bounds.depth]}
            />
            <meshStandardMaterial color="#0a0e16" roughness={1} />
          </mesh>
        )
      )}

      {/* Back wall */}
      <mesh position={[0, preset.auditorium.ceilingHeight / 2, bounds.zMax]}>
        <boxGeometry
          args={[preset.auditorium.width + 4, preset.auditorium.ceilingHeight, 0.6]}
        />
        <meshStandardMaterial color="#080b12" roughness={1} />
      </mesh>

      {/* Ceiling (dark) — hidden in aerial view so the top-down look is clear */}
      {showCeiling && (
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, preset.auditorium.ceilingHeight, bounds.centerZ]}
        >
          <planeGeometry args={[preset.auditorium.width + 4, bounds.depth]} />
          <meshStandardMaterial color="#05070d" roughness={1} side={2} />
        </mesh>
      )}

      {/* Wall behind the screen + acoustic surround */}
      <mesh position={[0, preset.auditorium.ceilingHeight / 2, preset.screen.z - 1]}>
        <boxGeometry
          args={[preset.auditorium.width + 4, preset.auditorium.ceilingHeight, 0.6]}
        />
        <meshStandardMaterial color="#060912" roughness={1} />
      </mesh>

      {/* Screen-stage soffit: an accent line underlit along the proscenium */}
      <mesh position={[0, screenBottom(preset).y - 0.35, preset.screen.z + 0.1]}>
        <boxGeometry args={[preset.screen.width + 2.4, 0.12, 0.5]} />
        <meshStandardMaterial
          color="#0ea5e9"
          emissive="#38bdf8"
          emissiveIntensity={0.9}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
