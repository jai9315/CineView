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
 * ---------------------------------------------------------------------------
 * CineView 3D — auditorium shell, materials & lighting
 * ---------------------------------------------------------------------------
 * A real cinema is lit by four light sources, and each one earns its place:
 *
 *   1. the screen itself  → the dominant, cool, directional bounce,
 *   2. aisle step lights  → low warm pools that graze the chair contours,
 *   3. wall sconces       → warm amber accent that separates chairs from the
 *                           wall behind them (this is what stops the hall
 *                           reading as one flat black mass),
 *   4. ceiling downlights → barely-there cool fill on the fabric.
 *
 * Materials are deliberately low-albedo but not black: charcoal carpet with a
 * high roughness, acoustic fabric panels with a mid roughness so they pick up
 * a soft sheen, and a satin ceiling that catches a hint of the bounce.
 * ---------------------------------------------------------------------------
 */

export default function CinemaEnvironment() {
  const screenId = useTheatreStore((s) => s.screenId);
  const mode = useTheatreStore((s) => s.cameraMode);
  const preset = getPreset(screenId);
  const seats = useTheatreStore((s) => s.seats);

  const bounds = useMemo(() => roomBounds(preset), [preset]);
  const halfW = preset.auditorium.width / 2;
  const ceiling = preset.auditorium.ceilingHeight;
  const screenMidY = screenBottom(preset).y + preset.screen.height / 2;

  /** One carpeted step platform per row. */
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
    return [0, -halfW + 1.6, halfW - 1.6];
  }, [preset, seats, halfW]);

  /** Acoustic fabric panels marching down each side wall. */
  const wallPanels = useMemo(() => {
    const panels: { z: number; side: number }[] = [];
    const spacing = 3.2;
    const count = Math.max(2, Math.floor(bounds.depth / spacing));
    for (let i = 0; i < count; i++) {
      const z = bounds.zMin + 1.4 + i * spacing;
      for (const side of [-1, 1]) panels.push({ z, side });
    }
    return panels;
  }, [bounds]);

  /** Warm wall sconces between the panels, high enough to graze the rake. */
  const sconces = useMemo(() => {
    const out: { z: number; side: number }[] = [];
    const spacing = 4.6;
    const count = Math.max(2, Math.floor(bounds.depth / spacing));
    for (let i = 0; i < count; i++) {
      const z = bounds.zMin + 2.2 + i * spacing;
      for (const side of [-1, 1]) out.push({ z, side });
    }
    return out;
  }, [bounds]);

  /** Ceiling downlight positions (kept sparse so the hall stays cinematic). */
  const downlights = useMemo(() => {
    const out: { x: number; z: number }[] = [];
    const xStep = Math.max(4, preset.auditorium.width / 3.2);
    const zStep = Math.max(4.5, bounds.depth / 4.5);
    for (let x = -halfW + 2.2; x <= halfW - 2.2; x += xStep) {
      for (let z = bounds.zMin + 3; z <= bounds.zMax - 2.5; z += zStep) {
        out.push({ x, z });
      }
    }
    return out;
  }, [preset.auditorium.width, bounds, halfW]);

  // - Aerial view looks down from inside the shell, so the ceiling would block
  //   the shot — hide it. Side view sits outside the +X wall, so hide that too.
  const showCeiling = mode !== "aerial";
  const showNearWall = mode !== "side";

  return (
    <group>
      {/* ---------------------------------------------------------------- */}
      {/* Global light                                                      */}
      {/* ---------------------------------------------------------------- */}
      {/* Very dim skylight so nothing is pure black; the screen does the work. */}
      <ambientLight intensity={0.16} color="#8fa6c8" />
      <hemisphereLight intensity={0.16} color="#b9cdf0" groundColor="#0a0c11" />

      {/* ---------------------------------------------------------------- */}
      {/* Screen bounce — the hall's dominant light source                  */}
      {/* ---------------------------------------------------------------- */}
      <rectAreaLight
        // Sits just in front of the screen and washes the seating rake.
        position={[0, screenMidY, preset.screen.z + 0.4]}
        rotation={[0, 0, 0]}
        width={preset.screen.width}
        height={preset.screen.height}
        intensity={4.2}
        color="#cfe6ff"
      />
      {/* A softer, wider bounce that fades into the rear of the house. */}
      <pointLight
        position={[0, screenMidY + 0.6, preset.screen.z + 5]}
        intensity={9}
        distance={preset.auditorium.width * 1.6}
        decay={2}
        color="#9ec5ee"
      />

      {/* ---------------------------------------------------------------- */}
      {/* Floor structure                                                    */}
      {/* ---------------------------------------------------------------- */}
      {/* Base slab under everything (visible in the aisles / front well). */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, bounds.centerZ]}
        receiveShadow
      >
        <planeGeometry args={[preset.auditorium.width + 4, bounds.depth]} />
        <meshStandardMaterial color="#0a0b0e" roughness={1} />
      </mesh>

      {/* Carpeted seating tiers. A slightly warmer charcoal than the walls
          keeps the rake legible without a hard line. */}
      {steps.map((s, i) => (
        <group key={i}>
          <mesh position={[0, s.centerY, s.z]} receiveShadow castShadow>
            <boxGeometry
              args={[
                preset.auditorium.width - 0.6,
                s.height,
                preset.layout.rowSpacing + 0.06,
              ]}
            />
            {/* carpet pile: rough, non-metallic, catches the step lights */}
            <meshStandardMaterial color="#171a20" roughness={0.98} />
          </mesh>
          {/* nosing trim on the step edge — reads as the riser lip */}
          <mesh
            position={[
              0,
              s.top - 0.012,
              s.z - (preset.layout.rowSpacing + 0.06) / 2 + 0.02,
            ]}
            receiveShadow
          >
            <boxGeometry args={[preset.auditorium.width - 0.7, 0.024, 0.05]} />
            <meshStandardMaterial color="#23272f" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Front walkway plinth below the screen */}
      <mesh position={[0, 0.15, preset.screen.z + 2.2]} receiveShadow>
        <boxGeometry args={[preset.auditorium.width - 0.6, 0.3, 2.2]} />
        <meshStandardMaterial color="#14161b" roughness={0.95} />
      </mesh>

      {/* ---------------------------------------------------------------- */}
      {/* Aisle step lights — warm, low, grazing                              */}
      {/* ---------------------------------------------------------------- */}
      {/* Each fixture is a small emissive disc (free); only a few positions
          also carry a real point light, because WebGL shaders pay for every
          light in the scene on every fragment. Three pools per house is
          enough to graze the chair contours along the walkways. */}
      {steps.map((s, i) =>
        aisles.map((ax) => (
          <mesh
            key={`${i}-${ax}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              ax,
              s.top + 0.012,
              s.z - preset.layout.rowSpacing / 2,
            ]}
          >
            <circleGeometry args={[0.05, 12]} />
            <meshStandardMaterial
              color="#f6c177"
              emissive="#f3a94c"
              emissiveIntensity={1.8}
              roughness={0.40}
              metalness={0.1}
              toneMapped={false}
            />
          </mesh>
        ))
      )}
      {/* Three soft pools, spaced down the house. */}
      {aisles.map((ax, a) => {
        const mid = Math.floor(steps.length / 2);
        const picks = [steps[0], steps[mid], steps[steps.length - 1]];
        return picks.map((s, i) => (
          <pointLight
            key={`pool-${a}-${i}`}
            position={[ax, s.top + 0.1, s.z]}
            color="#f0a95a"
            intensity={1.1}
            distance={4}
            decay={2}
          />
        ));
      })}

      {/* ---------------------------------------------------------------- */}
      {/* Side walls + acoustic fabric panels + sconces                      */}
      {/* ---------------------------------------------------------------- */}
      {[-1, 1].map((side) =>
        side === 1 && !showNearWall ? null : (
          <group key={side}>
            {/* structural wall */}
            <mesh
              position={[side * halfW, ceiling / 2, bounds.centerZ]}
              receiveShadow
            >
              <boxGeometry args={[0.6, ceiling, bounds.depth]} />
              <meshStandardMaterial color="#0d0f14" roughness={0.94} />
            </mesh>

            {/* acoustic fabric panels: tall soft baffles with a subtle sheen */}
            {wallPanels
              .filter((p) => p.side === side)
              .map((p, i) => (
                <mesh
                  key={`panel-${i}`}
                  position={[
                    side * (halfW - 0.33),
                    ceiling * 0.46,
                    p.z,
                  ]}
                  receiveShadow
                >
                  <boxGeometry args={[0.06, ceiling * 0.72, 1.9]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? "#1b1e26" : "#191c23"}
                    roughness={0.82}
                  />
                </mesh>
              ))}

            {/* warm recessed sconces between panels */}
            {sconces
              .filter((p) => p.side === side)
              .map((p, i) => (
                <group
                  key={`sconce-${i}`}
                  position={[side * (halfW - 0.36), ceiling * 0.6, p.z]}
                >
                  {/* recess housing */}
                  <mesh rotation={[0, (side * Math.PI) / 2, 0]}>
                    <planeGeometry args={[0.34, 0.5]} />
                    <meshStandardMaterial color="#0a0b0f" roughness={0.9} />
                  </mesh>
                  {/* glowing slot */}
                  <mesh
                    position={[side * -0.02, 0, 0]}
                    rotation={[0, (side * Math.PI) / 2, 0]}
                  >
                    <planeGeometry args={[0.06, 0.36]} />
                    <meshStandardMaterial
                      color="#ffd8a3"
                      emissive="#ffbe6b"
                      emissiveIntensity={2.1}
                      toneMapped={false}
                    />
                  </mesh>
                  {/* Only every other sconce carries an actual light — the
                      emissive slot does the visual work for the rest. */}
                  {i % 2 === 0 && (
                    <pointLight
                      position={[side * -0.34, -0.05, 0]}
                      color="#ffc07a"
                      intensity={1.5}
                      distance={5}
                      decay={2}
                    />
                  )}
                </group>
              ))}
          </group>
        )
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Back wall with a soft wash                                        */}
      {/* ---------------------------------------------------------------- */}
      <mesh position={[0, ceiling / 2, bounds.zMax]} receiveShadow>
        <boxGeometry args={[preset.auditorium.width + 4, ceiling, 0.6]} />
        <meshStandardMaterial color="#0c0e13" roughness={0.95} />
      </mesh>
      <mesh position={[0, ceiling * 0.82, bounds.zMax - 0.32]}>
        <planeGeometry args={[preset.auditorium.width * 0.8, 0.12]} />
        <meshStandardMaterial
          color="#f4b96e"
          emissive="#e8a45a"
          emissiveIntensity={0.9}
          toneMapped={false}
        />
      </mesh>

      {/* ---------------------------------------------------------------- */}
      {/* Ceiling + downlights                                              */}
      {/* ---------------------------------------------------------------- */}
      {showCeiling && (
        <>
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            position={[0, ceiling, bounds.centerZ]}
          >
            <planeGeometry args={[preset.auditorium.width + 4, bounds.depth]} />
            <meshStandardMaterial color="#0a0c10" roughness={0.7} side={2} />
          </mesh>
          {/* two cool ceiling fills covering the front and rear halves */}
          <pointLight
            position={[0, ceiling - 0.6, bounds.zMin + bounds.depth * 0.3]}
            color="#c8dcff"
            intensity={1.4}
            distance={16}
            decay={2}
          />
          <pointLight
            position={[0, ceiling - 0.6, bounds.zMin + bounds.depth * 0.75]}
            color="#c8dcff"
            intensity={1.0}
            distance={16}
            decay={2}
          />
          {downlights.map((d, i) => (
            <group key={`dl-${i}`} position={[d.x, ceiling - 0.02, d.z]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.07, 10]} />
                <meshStandardMaterial
                  color="#dfe9ff"
                  emissive="#c9dcff"
                  emissiveIntensity={0.85}
                  toneMapped={false}
                />
              </mesh>
              {/* deliberately no per-fixture light: the emissive disc plus the
                  key fills below are enough and cost nothing per fragment */}
            </group>
          ))}
        </>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Screen wall + proscenium                                          */}
      {/* ---------------------------------------------------------------- */}
      <mesh
        position={[0, ceiling / 2, preset.screen.z - 1]}
        receiveShadow
      >
        <boxGeometry args={[preset.auditorium.width + 4, ceiling, 0.6]} />
        <meshStandardMaterial color="#080a0f" roughness={0.96} />
      </mesh>

      {/* stage soffit: a warm downlight strip washing the front row */}
      <mesh position={[0, screenBottom(preset).y - 0.35, preset.screen.z + 0.1]}>
        <boxGeometry args={[preset.screen.width + 2.4, 0.12, 0.5]} />
        <meshStandardMaterial
          color="#e7a765"
          emissive="#f0b070"
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
