import type {
  Seat,
  SeatCategory,
  ScreenId,
  RowConfig,
  ScreenPreset,
} from "@/types";

export type {
  RowConfig,
  AuditoriumShell,
  ScreenGeometry,
  LayoutConfig,
  ScreenPreset,
} from "@/types";

/**
 * ---------------------------------------------------------------------------
 * CineView 3D — Parametric Theatre Configuration
 * ---------------------------------------------------------------------------
 * This single source of truth drives BOTH the 2D seat map and the 3D scene.
 * Every auditorium (`SCREEN_PRESETS`) is fully parametric: room shell, screen
 * size and position, row table, rake, aisles, seat pitch and pricing. Nothing
 * below is hand-placed — the geometry generator derives everything.
 *
 * Coordinate system (metres):
 *   +X = house right, -X = house left
 *   +Y = up (floor at y = 0 for row A)
 *   -Z = toward the screen, +Z = toward the rear
 * ---------------------------------------------------------------------------
 */

/* ----------------------------- shared geometry ---------------------------- */

/**
 * Seat / human geometry constants (metres) — identical in every auditorium.
 *
 * The human numbers describe an average seated adult of 1.74 m standing height
 * (Anthro4D / ANSUR style anthropometry) compressed by a cinema recline:
 *   seat pan       0.43 m above the riser
 *   seated eye     1.13 m above the riser  → 1.11–1.22 m across the population
 *   head top       1.25 m above the riser  → skull 0.19 × 0.23 m
 *   shoulder span  0.44 m                  → head is ~1/3 of shoulder width
 */
export const SEAT_GEOMETRY = {
  /** Cushion-top height above the floor for a seat base. */
  seatHeight: 0.43,
  /** Eye height above the cushion (used for first-person & scoring). */
  eyeAboveCushion: 0.7,
  /** Eye height above the floor riser (1.13 m). */
  eyeAboveFloor: 1.13,
  /** Top of a seated person's head above the floor riser (skull + hair). */
  headTopAboveFloor: 1.25,
  /** Horizontal width of a single seat. */
  width: 0.5,
  /** Depth of a single seat (pan + back). */
  depth: 0.55,
} as const;

/** Eye position above the floor for a seated person (1.13 m). */
export const EYE_ABOVE_FLOOR = SEAT_GEOMETRY.eyeAboveFloor;

/* ------------------------------- presets --------------------------------- */

export const SCREEN_PRESETS: Record<ScreenId, ScreenPreset> = {
  screen1: {
    id: "screen1",
    name: "Screen 1",
    label: "IMAX Laser",
    badge: "IMAX",
    blurb: "22 m wall-to-wall laser canvas, steep stadium rake.",
    format: "IMAX Laser · 12-channel",
    auditorium: { width: 26, ceilingHeight: 15 },
    screen: { width: 22, height: 11.5, bottomElevation: 1.8, z: -12 },
    layout: {
      startZ: -9.5,
      rowSpacing: 1.7,
      riserHeight: 0.42,
      seatPitch: 0.55,
      centerAisleGap: 1.6,
      sideAisleGap: 1.0,
    },
    rows: [
      { label: "A", category: "Normal", seats: 20 },
      { label: "B", category: "Normal", seats: 22 },
      { label: "C", category: "Normal", seats: 24 },
      { label: "D", category: "Executive", seats: 26 },
      { label: "E", category: "Executive", seats: 28 },
      { label: "F", category: "Executive", seats: 28 },
      { label: "G", category: "Executive", seats: 28 },
      { label: "H", category: "Executive", seats: 30 },
      { label: "I", category: "Premium", seats: 30 },
      { label: "J", category: "Premium", seats: 30 },
      { label: "K", category: "Premium", seats: 30 },
      { label: "L", category: "Recliner", seats: 28 },
      { label: "M", category: "Recliner", seats: 28 },
      { label: "N", category: "Recliner", seats: 26 },
    ],
    pricing: { Normal: 280, Executive: 420, Premium: 580, Recliner: 850 },
    bookedRatio: 0.32,
  },

  screen2: {
    id: "screen2",
    name: "Screen 2",
    label: "Dolby Atmos",
    badge: "ATMOS",
    blurb: "18 m scope screen, balanced 0.34 m rake, object audio.",
    format: "Dolby Atmos · 4K HDR",
    auditorium: { width: 22, ceilingHeight: 13 },
    screen: { width: 18, height: 9, bottomElevation: 1.6, z: -11 },
    layout: {
      startZ: -9,
      rowSpacing: 1.6,
      riserHeight: 0.34,
      seatPitch: 0.55,
      centerAisleGap: 1.6,
      sideAisleGap: 0.9,
    },
    rows: [
      { label: "A", category: "Normal", seats: 18 },
      { label: "B", category: "Normal", seats: 20 },
      { label: "C", category: "Executive", seats: 22 },
      { label: "D", category: "Executive", seats: 24 },
      { label: "E", category: "Executive", seats: 24 },
      { label: "F", category: "Executive", seats: 26 },
      { label: "G", category: "Executive", seats: 26 },
      { label: "H", category: "Premium", seats: 24 },
      { label: "I", category: "Premium", seats: 24 },
      { label: "J", category: "Premium", seats: 22 },
      { label: "K", category: "Recliner", seats: 22 },
      { label: "L", category: "Recliner", seats: 20 },
    ],
    pricing: { Normal: 240, Executive: 340, Premium: 470, Recliner: 700 },
    bookedRatio: 0.28,
  },

  screen3: {
    id: "screen3",
    name: "Screen 3",
    label: "Classic Luxe",
    badge: "LUXE",
    blurb: "Intimate 13 m screen, gentle rake, wide recliner section.",
    format: "Classic Luxe · Dolby 7.1",
    auditorium: { width: 18, ceilingHeight: 9.5 },
    screen: { width: 13, height: 6.5, bottomElevation: 1.2, z: -9.5 },
    layout: {
      startZ: -7.5,
      rowSpacing: 1.5,
      riserHeight: 0.24,
      seatPitch: 0.58,
      centerAisleGap: 1.4,
      sideAisleGap: 0.9,
    },
    rows: [
      { label: "A", category: "Normal", seats: 14 },
      { label: "B", category: "Normal", seats: 16 },
      { label: "C", category: "Executive", seats: 16 },
      { label: "D", category: "Executive", seats: 18 },
      { label: "E", category: "Premium", seats: 18 },
      { label: "F", category: "Premium", seats: 18 },
      // Wider recliner section: fewer, broader seats taking a bigger footprint.
      { label: "G", category: "Recliner", seats: 14, pitch: 0.8 },
      { label: "H", category: "Recliner", seats: 14, pitch: 0.8 },
      { label: "I", category: "Recliner", seats: 14, pitch: 0.8 },
    ],
    pricing: { Normal: 200, Executive: 300, Premium: 420, Recliner: 620 },
    bookedRatio: 0.25,
  },
};

export const SCREEN_ORDER: ScreenId[] = ["screen1", "screen2", "screen3"];
export const DEFAULT_SCREEN_ID: ScreenId = "screen1";

export function getPreset(id: ScreenId): ScreenPreset {
  return SCREEN_PRESETS[id] ?? SCREEN_PRESETS[DEFAULT_SCREEN_ID];
}

/* --------------------------- derived helpers ------------------------------ */

export function screenCenter(preset: ScreenPreset) {
  return {
    x: 0,
    y: preset.screen.bottomElevation + preset.screen.height / 2,
    z: preset.screen.z,
  };
}

export function screenBottom(preset: ScreenPreset) {
  return { x: 0, y: preset.screen.bottomElevation, z: preset.screen.z };
}

export function rowZ(preset: ScreenPreset, rowIndex: number): number {
  return preset.layout.startZ + rowIndex * preset.layout.rowSpacing;
}

export function rowFloorY(preset: ScreenPreset, rowIndex: number): number {
  return rowIndex * preset.layout.riserHeight;
}

export function rowPitch(preset: ScreenPreset, row: RowConfig): number {
  return row.pitch ?? preset.layout.seatPitch;
}

export const LAST_ROW_Z = (preset: ScreenPreset) =>
  rowZ(preset, preset.rows.length - 1);
export const LAST_ROW_Y = (preset: ScreenPreset) =>
  rowFloorY(preset, preset.rows.length - 1);
export const LAST_ROW_EYE_Y = (preset: ScreenPreset) =>
  LAST_ROW_Y(preset) + EYE_ABOVE_FLOOR;

/** Z extents of the room shell (front wall behind the screen → rear wall). */
export function roomBounds(preset: ScreenPreset) {
  const zMin = preset.screen.z - 1.5;
  const zMax = LAST_ROW_Z(preset) + 3.0;
  return { zMin, zMax, depth: zMax - zMin, centerZ: (zMin + zMax) / 2 };
}

/** Static metadata used on the digital ticket. */
export const THEATRE = {
  cinema: "CineView 3D",
  city: "Hyderabad",
  movie: "GALACTIC HORIZON",
  rating: "UA/A",
  showtime: "Today · 07:45 PM",
};

export const CURRENCY = "₹";

/** Colours used by both 2D and 3D, keyed by category / status. */
export const SEAT_COLORS: Record<string, string> = {
  Normal: "#22c55e",
  Executive: "#14b8a6",
  Premium: "#38bdf8",
  Recliner: "#a78bfa",
  booked: "#475569",
  selected: "#f59e0b",
  bestRing: "#fbbf24",
};

export const CATEGORY_ORDER: SeatCategory[] = [
  "Normal",
  "Executive",
  "Premium",
  "Recliner",
];

/* ------------------------------------------------------------------ */
/* Layout generator                                                    */
/* ------------------------------------------------------------------ */

/**
 * Split `total` seats into `n` blocks, keeping the arrangement mirror-symmetric
 * about the centre aisle (remainder seats go to the two middle blocks first).
 */
function splitEven(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const rem = total % n;
  const blocks = Array.from({ length: n }, () => base);
  // n = 4 → prefer blocks 1 & 2 (either side of the centre aisle), then 0 & 3.
  const order = n === 4 ? [1, 2, 0, 3] : Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < rem; i++) blocks[order[i % n]] += 1;
  return blocks;
}

/**
 * Compute the X positions of a single row's seats.
 * Layout: block0 — sideGap — block1 — centerGap — block2 — sideGap — block3
 * and centre the whole thing on x = 0.
 */
export function computeRowX(
  seatCount: number,
  pitch: number,
  centerGap: number,
  sideGap: number
): number[] {
  const blocks = splitEven(seatCount, 4);
  const totalWidth = seatCount * pitch + centerGap + 2 * sideGap;
  let x = -totalWidth / 2 + pitch / 2;
  const positions: number[] = [];
  const gapAfter = [sideGap, centerGap, sideGap, 0];
  for (let b = 0; b < 4; b++) {
    for (let i = 0; i < blocks[b]; i++) {
      positions.push(x);
      x += pitch;
    }
    x += gapAfter[b];
  }
  return positions;
}

/** X positions of the walkways (centre + side aisles) for a preset. */
export function aisleXPositions(preset: ScreenPreset): number[] {
  // Use the widest row so aisles line up across the hall.
  const widest = preset.rows.reduce((a, b) => (b.seats > a.seats ? b : a));
  const pitch = rowPitch(preset, widest);
  const xs = computeRowX(
    widest.seats,
    pitch,
    preset.layout.centerAisleGap,
    preset.layout.sideAisleGap
  );
  const aisles: number[] = [];
  for (let i = 1; i < xs.length; i++) {
    const gap = xs[i] - xs[i - 1];
    if (gap > pitch * 1.25) {
      aisles.push((xs[i - 1] + xs[i]) / 2);
    }
  }
  return aisles;
}

/** Deterministic seeded RNG (mulberry32) so 2D and 3D stay in sync. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCREEN_SEEDS: Record<ScreenId, number> = {
  screen1: 20241107,
  screen2: 20241121,
  screen3: 20241203,
};

/**
 * Build the full seat layout for an auditorium. Seat statuses are
 * deterministically seeded so the 2D map, the 3D scene and the API agree.
 */
export function buildSeats(screenId: ScreenId = DEFAULT_SCREEN_ID): Seat[] {
  const preset = getPreset(screenId);
  const rng = mulberry32(SCREEN_SEEDS[screenId] ?? SCREEN_SEEDS.screen1);
  const seats: Seat[] = [];

  preset.rows.forEach((row, rowIndex) => {
    const floorY = rowFloorY(preset, rowIndex);
    const z = rowZ(preset, rowIndex);
    const pitch = rowPitch(preset, row);
    const xs = computeRowX(
      row.seats,
      pitch,
      preset.layout.centerAisleGap,
      preset.layout.sideAisleGap
    );

    xs.forEach((x, i) => {
      const id = `${row.label}-${i + 1}`;
      const status: "available" | "booked" =
        rng() < preset.bookedRatio ? "booked" : "available";
      seats.push({
        id,
        row: row.label,
        number: i + 1,
        category: row.category,
        x,
        y: floorY,
        z,
        status,
        score: 0, // filled by scoring pass
        best: false,
      });
    });
  });

  return seats;
}

/** Total seats in a preset (cheap, for headers / metadata). */
export function presetSeatCount(preset: ScreenPreset): number {
  return preset.rows.reduce((n, r) => n + r.seats, 0);
}

/** Row lookup helper shared by scoring + recommendation code. */
export function rowIndexOf(preset: ScreenPreset, rowLabel: string): number {
  return preset.rows.findIndex((r) => r.label === rowLabel);
}
