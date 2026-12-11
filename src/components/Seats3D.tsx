"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { ThreeEvent } from "@react-three/fiber";
import {
  SEAT_GEOMETRY,
  SEAT_COLORS,
} from "@/config/theatreConfig";
import { displayStatus, useTheatreStore } from "@/store/useTheatreStore";
import type { Seat } from "@/types";

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();

export default function Seats3D() {
  const seats = useTheatreStore((s) => s.seats);
  const selectedId = useTheatreStore((s) => s.selectedSeatId);
  const hoveredId = useTheatreStore((s) => s.hoveredSeatId);
  const bestId = useTheatreStore((s) => s.bestSeatId);
  const selectSeat = useTheatreStore((s) => s.selectSeat);
  const setHovered = useTheatreStore((s) => s.setHovered);

  const count = seats.length;
  const booked = useMemo(
    () => seats.filter((s) => s.status === "booked"),
    [seats]
  );
  const selectedSeat = seats.find((s) => s.id === selectedId) ?? null;
  const bestSeat = seats.find((s) => s.id === bestId) ?? null;

  const panRef = useRef<THREE.InstancedMesh>(null);
  const backRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);

  // Shared geometries / materials
  const geos = useMemo(
    () => ({
      pan: new THREE.BoxGeometry(SEAT_GEOMETRY.width, 0.12, SEAT_GEOMETRY.depth),
      back: new THREE.BoxGeometry(SEAT_GEOMETRY.width, 0.55, 0.12),
      post: new THREE.BoxGeometry(0.22, 0.45, 0.3),
      body: new THREE.CapsuleGeometry(0.2, 0.5, 6, 12),
      head: new THREE.SphereGeometry(0.17, 16, 16),
    }),
    []
  );
  const partMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ffffff",
        roughness: 0.7,
        metalness: 0.08,
      }),
    []
  );
  const silhouetteMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#1f2937",
        roughness: 1,
        metalness: 0,
      }),
    []
  );

  // Position matrices for the seat parts (static geometry).
  useLayoutEffect(() => {
    seats.forEach((s, i) => {
      const { x, y, z } = s;
      // pan
      dummy.position.set(x, y + SEAT_GEOMETRY.seatHeight - 0.06, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      panRef.current?.setMatrixAt(i, dummy.matrix);
      // back
      dummy.position.set(
        x,
        y + SEAT_GEOMETRY.seatHeight + 0.28,
        z + SEAT_GEOMETRY.depth / 2 - 0.06
      );
      dummy.updateMatrix();
      backRef.current?.setMatrixAt(i, dummy.matrix);
      // post
      dummy.position.set(x, y + 0.225, z + 0.05);
      dummy.updateMatrix();
      postRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (panRef.current) panRef.current.instanceMatrix.needsUpdate = true;
    if (backRef.current) backRef.current.instanceMatrix.needsUpdate = true;
    if (postRef.current) postRef.current.instanceMatrix.needsUpdate = true;
  }, [seats]);

  // Per-instance colours (status / category / selection).
  useLayoutEffect(() => {
    seats.forEach((s, i) => {
      const status = displayStatus(s, selectedId);
      const hex =
        status === "booked"
          ? SEAT_COLORS.booked
          : status === "selected"
          ? SEAT_COLORS.selected
          : SEAT_COLORS[s.category];
      tmpColor.set(hex);
      panRef.current?.setColorAt(i, tmpColor);
      backRef.current?.setColorAt(i, tmpColor);
      postRef.current?.setColorAt(i, tmpColor);
    });
    if (panRef.current?.instanceColor) panRef.current.instanceColor.needsUpdate = true;
    if (backRef.current?.instanceColor) backRef.current.instanceColor.needsUpdate = true;
    if (postRef.current?.instanceColor) postRef.current.instanceColor.needsUpdate = true;
  }, [seats, selectedId, hoveredId]);

  // Booked human silhouettes.
  useLayoutEffect(() => {
    booked.forEach((s, i) => {
      const { x, y, z } = s;
      // body
      dummy.position.set(x, y + 0.9, z + 0.02);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      // head
      dummy.position.set(x, y + 1.28, z + 0.02);
      dummy.updateMatrix();
      headRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (bodyRef.current) bodyRef.current.instanceMatrix.needsUpdate = true;
    if (headRef.current) headRef.current.instanceMatrix.needsUpdate = true;
  }, [booked]);

  const onSeatClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.instanceId == null) return;
    const s = seats[e.instanceId];
    if (s) selectSeat(s.id);
  };
  const onSeatMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.instanceId == null) return;
    const s = seats[e.instanceId];
    if (s) setHovered(s.id);
  };
  const onSeatOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered(null);
  };

  const seatHandlers = {
    onClick: onSeatClick,
    onPointerMove: onSeatMove,
    onPointerOut: onSeatOut,
  };

  return (
    <group>
      <instancedMesh
        ref={panRef}
        args={[geos.pan, partMat, count]}
        castShadow
        {...seatHandlers}
      />
      <instancedMesh
        ref={backRef}
        args={[geos.back, partMat, count]}
        castShadow
        {...seatHandlers}
      />
      <instancedMesh
        ref={postRef}
        args={[geos.post, partMat, count]}
        castShadow
        {...seatHandlers}
      />

      {/* Occupancy silhouettes */}
      <instancedMesh
        ref={bodyRef}
        args={[geos.body, silhouetteMat, booked.length]}
        castShadow
      />
      <instancedMesh
        ref={headRef}
        args={[geos.head, silhouetteMat, booked.length]}
        castShadow
      />

      {/* Best-seat guide ring (only when not the current selection) */}
      {bestSeat && bestSeat.id !== selectedId && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[bestSeat.x, bestSeat.y + 0.04, bestSeat.z]}
        >
          <torusGeometry args={[0.42, 0.04, 8, 32]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#fbbf24"
            emissiveIntensity={0.9}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Selected-seat highlight: ring + light beam */}
      {selectedSeat && (
        <group position={[selectedSeat.x, selectedSeat.y, selectedSeat.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
            <torusGeometry args={[0.46, 0.05, 10, 40]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 2.8, 12, 1, true]} />
            <meshBasicMaterial
              color="#f59e0b"
              transparent
              opacity={0.25}
              side={2}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
