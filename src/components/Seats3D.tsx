"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ThreeEvent } from "@react-three/fiber";
import { SEAT_GEOMETRY, SEAT_COLORS, getPreset } from "@/config/theatreConfig";
import { displayStatus, useTheatreStore } from "@/store/useTheatreStore";
import type { Seat } from "@/types";

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

type PartDef = {
  name: string;
  geom: THREE.BufferGeometry;
  mat: THREE.Material;
  off: { x: number; y: number; z: number };
  rot?: { x: number };
  /** Whether the part should be tinted by seat status/selection colour. */
  tint: boolean;
};

const SEAT_H = SEAT_GEOMETRY.seatHeight;

/** Build the contoured multi-part chair for a standard or recliner seat. */
function buildPartDefs(recliner: boolean): PartDef[] {
  const W = recliner ? 0.64 : 0.5;
  const D = recliner ? 0.6 : 0.55;
  const recline = recliner ? -0.22 : -0.13;

  const partMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.65,
    metalness: 0.05,
  });
  const cupMat = new THREE.MeshStandardMaterial({
    color: "#cbd5e1",
    roughness: 0.3,
    metalness: 0.6,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: "#f59e0b",
    emissive: "#b45309",
    emissiveIntensity: 0.6,
    roughness: 0.4,
    metalness: 0.3,
  });

  const parts: PartDef[] = [
    {
      name: "post",
      geom: new THREE.BoxGeometry(recliner ? 0.3 : 0.24, 0.4, recliner ? 0.34 : 0.3),
      mat: partMat,
      off: { x: 0, y: 0.2, z: 0.06 },
      tint: true,
    },
    {
      name: "cushion",
      geom: new THREE.BoxGeometry(W, recliner ? 0.2 : 0.14, D * 0.9),
      mat: partMat,
      off: { x: 0, y: SEAT_H, z: 0 },
      tint: true,
    },
    {
      name: "back",
      geom: new THREE.BoxGeometry(W, recliner ? 0.68 : 0.62, 0.12),
      mat: partMat,
      off: { x: 0, y: SEAT_H + (recliner ? 0.36 : 0.32), z: D / 2 - 0.05 },
      rot: { x: recline },
      tint: true,
    },
    {
      name: "head",
      geom: new THREE.BoxGeometry(W * 0.72, recliner ? 0.2 : 0.18, 0.1),
      mat: partMat,
      off: { x: 0, y: SEAT_H + (recliner ? 0.7 : 0.64), z: D / 2 - 0.02 },
      rot: { x: recline },
      tint: true,
    },
    {
      name: "armL",
      geom: new THREE.BoxGeometry(recliner ? 0.1 : 0.08, recliner ? 0.26 : 0.22, D * 0.8),
      mat: partMat,
      off: { x: -W / 2 - 0.02, y: SEAT_H + (recliner ? 0.18 : 0.16), z: 0 },
      tint: true,
    },
    {
      name: "armR",
      geom: new THREE.BoxGeometry(recliner ? 0.1 : 0.08, recliner ? 0.26 : 0.22, D * 0.8),
      mat: partMat,
      off: { x: W / 2 + 0.02, y: SEAT_H + (recliner ? 0.18 : 0.16), z: 0 },
      tint: true,
    },
    {
      name: "cupL",
      geom: new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12),
      mat: cupMat,
      off: { x: -W / 2 - 0.02, y: SEAT_H + (recliner ? 0.32 : 0.3), z: D / 2 - 0.12 },
      tint: false,
    },
    {
      name: "cupR",
      geom: new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12),
      mat: cupMat,
      off: { x: W / 2 + 0.02, y: SEAT_H + (recliner ? 0.32 : 0.3), z: D / 2 - 0.12 },
      tint: false,
    },
  ];

  if (recliner) {
    parts.push(
      {
        name: "foot",
        geom: new THREE.BoxGeometry(W * 0.8, 0.12, 0.5),
        mat: partMat,
        off: { x: 0, y: 0.12, z: -D / 2 - 0.18 },
        rot: { x: 0.45 },
        tint: true,
      },
      {
        name: "trim",
        geom: new THREE.BoxGeometry(W * 0.96, 0.04, 0.06),
        mat: goldMat,
        off: { x: 0, y: SEAT_H - 0.02, z: -D * 0.42 },
        tint: false,
      }
    );
  }

  return parts;
}

function ChairSet({
  seats,
  recliner,
  scale = 1,
}: {
  seats: Seat[];
  recliner: boolean;
  scale?: number;
}) {
  const partDefs = useMemo(() => buildPartDefs(recliner), [recliner]);
  const refs = useRef<Record<string, THREE.InstancedMesh | null>>({});

  const toggleSeat = useTheatreStore((s) => s.toggleSeat);
  const setHovered = useTheatreStore((s) => s.setHovered);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);

  // Position each part instance at its seat.
  useLayoutEffect(() => {
    seats.forEach((s, i) => {
      partDefs.forEach((p) => {
        const mesh = refs.current[p.name];
        if (!mesh) return;
        dummy.position.set(s.x + p.off.x * scale, s.y + p.off.y, s.z + p.off.z * scale);
        dummy.rotation.set(p.rot?.x ?? 0, 0, 0);
        // Widen/deepen only — chairs must not get taller with the pitch.
        dummy.scale.set(scale, 1, scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
    });
    Object.values(refs.current).forEach((m) => {
      if (m) m.instanceMatrix.needsUpdate = true;
    });
  }, [seats, partDefs, scale]);

  // Tint each seat by status / selection.
  useLayoutEffect(() => {
    seats.forEach((s, i) => {
      const status = displayStatus(s, selectedIds);
      const hex =
        status === "booked"
          ? SEAT_COLORS.booked
          : status === "locked"
          ? "#f97316"
          : status === "selected"
          ? "#22d3ee"
          : SEAT_COLORS[s.category];
      tmpColor.set(hex);
      partDefs.forEach((p) => {
        if (!p.tint) return;
        refs.current[p.name]?.setColorAt(i, tmpColor);
      });
    });
    Object.values(refs.current).forEach((m) => {
      if (m?.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }, [seats, selectedIds, partDefs]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId == null) return;
    const s = seats[e.instanceId];
    if (s) toggleSeat(s.id);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId == null) return;
    const s = seats[e.instanceId];
    if (s) setHovered(s.id);
  };
  const onOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(null);
  };

  return (
    <group>
      {partDefs.map((p) => (
        <instancedMesh
          key={p.name}
          ref={(el) => {
            refs.current[p.name] = el;
          }}
          args={[p.geom, p.mat, seats.length]}
          castShadow
          onClick={onClick}
          onPointerMove={onMove}
          onPointerOut={onOut}
        />
      ))}
    </group>
  );
}

/** Realistic seated silhouettes (head, neck, shoulders, torso) for booked seats. */
function BookedSilhouettes({ seats }: { seats: Seat[] }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const shoulderRef = useRef<THREE.InstancedMesh>(null);
  const neckRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  const geo = useMemo(
    () => ({
      body: new THREE.CapsuleGeometry(0.2, 0.5, 6, 12),
      shoulder: new THREE.BoxGeometry(0.46, 0.16, 0.24),
      neck: new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10),
      head: new THREE.SphereGeometry(0.15, 16, 16),
    }),
    []
  );
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#3b4a5f", roughness: 1 }),
    []
  );

  useLayoutEffect(() => {
    seats.forEach((s, i) => {
      // torso
      dummy.position.set(s.x, s.y + 0.8, s.z + 0.02);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      // shoulders
      dummy.position.set(s.x, s.y + 1.18, s.z + 0.0);
      dummy.updateMatrix();
      shoulderRef.current?.setMatrixAt(i, dummy.matrix);
      // neck
      dummy.position.set(s.x, s.y + 1.32, s.z + 0.0);
      dummy.updateMatrix();
      neckRef.current?.setMatrixAt(i, dummy.matrix);
      // head
      dummy.position.set(s.x, s.y + 1.45, s.z + 0.02);
      dummy.updateMatrix();
      headRef.current?.setMatrixAt(i, dummy.matrix);
    });
    bodyRef.current && (bodyRef.current.instanceMatrix.needsUpdate = true);
    shoulderRef.current && (shoulderRef.current.instanceMatrix.needsUpdate = true);
    neckRef.current && (neckRef.current.instanceMatrix.needsUpdate = true);
    headRef.current && (headRef.current.instanceMatrix.needsUpdate = true);
  }, [seats]);

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[geo.body, mat, seats.length]} castShadow />
      <instancedMesh ref={shoulderRef} args={[geo.shoulder, mat, seats.length]} castShadow />
      <instancedMesh ref={neckRef} args={[geo.neck, mat, seats.length]} castShadow />
      <instancedMesh ref={headRef} args={[geo.head, mat, seats.length]} castShadow />
    </group>
  );
}

/** Cyan ring + light beam for every currently selected seat. */
function SelectionHighlights() {
  const seats = useTheatreStore((s) => s.seats);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);
  const selectedSeats = seats.filter((s) => selectedIds.includes(s.id));
  return (
    <>
      {selectedSeats.map((s) => (
        <group key={s.id} position={[s.x, s.y, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
            <torusGeometry args={[0.46, 0.05, 10, 40]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#22d3ee"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 2.8, 12, 1, true]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.22} side={2} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Gold guide ring on the single best available seat (when not selected). */
function BestSeatGuide() {
  const seats = useTheatreStore((s) => s.seats);
  const bestId = useTheatreStore((s) => s.bestSeatId);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);
  const best = seats.find((s) => s.id === bestId) ?? null;
  if (!best || selectedIds.includes(best.id)) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[best.x, best.y + 0.04, best.z]}>
      <torusGeometry args={[0.42, 0.04, 8, 32]} />
      <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.9} toneMapped={false} />
    </mesh>
  );
}

export default function Seats3D() {
  const seats = useTheatreStore((s) => s.seats);
  const screenId = useTheatreStore((s) => s.screenId);
  const preset = getPreset(screenId);
  // Recliner footprint scales with the auditorium's recliner pitch so the
  // "wider recliner section" of Screen 3 reads visually as roomier chairs.
  const reclinerPitch =
    preset.rows.find((r) => r.category === "Recliner")?.pitch ??
    preset.layout.seatPitch;
  const reclinerScale = Math.max(
    1,
    Math.min(1.35, reclinerPitch / preset.layout.seatPitch)
  );
  const standard = useMemo(
    () => seats.filter((s) => s.category !== "Recliner"),
    [seats]
  );
  const recliner = useMemo(
    () => seats.filter((s) => s.category === "Recliner"),
    [seats]
  );
  const booked = useMemo(
    () => seats.filter((s) => s.status === "booked"),
    [seats]
  );

  return (
    <group>
      <ChairSet seats={standard} recliner={false} />
      <ChairSet seats={recliner} recliner={true} scale={reclinerScale} />
      <BookedSilhouettes seats={booked} />
      <BestSeatGuide />
      <SelectionHighlights />
    </group>
  );
}
