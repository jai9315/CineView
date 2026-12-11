import type { Seat, SeatCategory } from "@/types";

/**
 * ---------------------------------------------------------------------------
 * CineView 3D — Parametric Theatre Configuration
 * ---------------------------------------------------------------------------
 * This single source of truth drives BOTH the 2D seat map and the 3D scene.
 * Everything (dimensions, rows, aisles, rake, categories, seeded statuses)
 * is derived from the constants below.
 *
 * Coordinate system (metres):
 *   +X = house right, -X = house left
 *   +Y = up (floor at y = 0 for row A)
 *   -Z = toward the screen, +Z = toward the rear
 * ---------------------------------------------------------------------------
 */

export const AUDITORIUM = {
  width: 26,
  depth: 24,
  ceilingHeight: 14,
} as const;

export const SCREEN = {
  width: 18,
  height: 9,
  /** Height of the bottom edge of the screen above the floor. */
  bottomElevation: 1.5,
  /** Z position of the screen plane. */
  z: -12,
} as const;

export const SCREEN_CENTER = {
  x: 0,
  y: SCREEN.bottomElevation + SCREEN.height / 2,
  z: SCREEN.z,
} as const;

export const SCREEN_BOTTOM = {
  x: 0,
  y: SCREEN.bottomElevation,
  z: SCREEN.z,
} as const;

/** Seat / human geometry constants (metres). */
export const SEAT_GEOMETRY = {
  /** Cushion-top height above the floor for a seat base. */
  seatHeight: 0.45,
  /** Eye height above the cushion (used for first-person & scoring). */
  eyeAboveCushion: 1.15,
  /** Top of a seated person's head above the floor. */
  headTopAboveFloor: 1.45,
  /** Horizontal width of a single seat. */
  width: 0.5,
  /** Depth of a single seat (pan + back). */
  depth: 0.55,
} as const;

/** Eye position above the floor for a seated person. */
export const EYE_ABOVE_FLOOR =
  SEAT_GEOMETRY.seatHeight + SEAT_GEOMETRY.eyeAboveCushion; // 1.60 m

export interface RowConfig {
  label: string;
  category: SeatCategory;
  seats: number;
}

/** Rows A–L with category tiers and per-row seat counts. */
export const ROWS: RowConfig[] = [
  { label: "A", category: "Normal", seats: 12 },
  { label: "B", category: "Normal", seats: 14 },
  { label: "C", category: "Normal", seats: 14 },
  { label: "D", category: "Executive", seats: 16 },
  { label: "E", category: "Executive", seats: 18 },
  { label: "F", category: "Executive", seats: 18 },
  { label: "G", category: "Executive", seats: 18 },
  { label: "H", category: "Executive", seats: 18 },
  { label: "I", category: "Premium", seats: 20 },
  { label: "J", category: "Premium", seats: 20 },
  { label: "K", category: "Recliner", seats: 18 },
  { label: "L", category: "Recliner", seats: 18 },
];

/** Layout tuning. */
export const LAYOUT = {
  /** Z of the first row's seat-centre. */
  startZ: -10,
  /** Distance between consecutive row centres. */
  rowSpacing: 1.6,
  /** Floor rise (rake) per row. */
  riserHeight: 0.34,
  /** Horizontal seat pitch. */
  seatPitch: 0.55,
  /** Gap reserved for the centre aisle. */
  centerAisleGap: 1.6,
  /** Gap reserved for each side aisle. */
  sideAisleGap: 0.9,
} as const;

/** Approximate share of seats that are pre-booked (~30%). */
export const BOOKED_RATIO = 0.3;

/** Realistic ticket pricing (INR) per seat category. */
export const PRICING: Record<SeatCategory, number> = {
  Normal: 220,
  Executive: 320,
  Premium: 450,
  Recliner: 650,
};

export const CURRENCY = "₹";

/** Static metadata used on the digital ticket. */
export const THEATRE = {
  name: "CineView 3D — Screen 1",
  format: "IMAX / Dolby Atmos",
  city: "Hyderabad",
  movie: "GALACTIC HORIZON",
  rating: "UA/A",
  showtime: "Today · 07:45 PM",
};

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
/* Deterministic seeded RNG (mulberry32) so 2D and 3D stay in sync.    */
/* ------------------------------------------------------------------ */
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

/** Split `total` seats as evenly as possible into `n` blocks. */
function splitEven(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const rem = total % n;
  const blocks = Array.from({ length: n }, () => base);
  for (let i = 0; i < rem; i++) blocks[i] += 1;
  return blocks;
}

/**
 * Compute the X positions of a single row's seats.
 * Layout: block0 — sideGap — block1 — centerGap — block2 — sideGap — block3
 * and centre the whole thing on x = 0.
 */
function computeRowX(
  seatCount: number,
  pitch: number,
  centerGap: number,
  sideGap: number
): number[] {
  const blocks = splitEven(seatCount, 4);
  const totalWidth =
    seatCount * pitch + centerGap + 2 * sideGap;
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

/**
 * Build the full seat layout from the configuration. Seat statuses are
 * deterministically seeded so the 2D map and the 3D scene agree.
 */
export function buildSeats(): Seat[] {
  const rng = mulberry32(20241107);
  const seats: Seat[] = [];

  ROWS.forEach((row, rowIndex) => {
    const floorY = rowIndex * LAYOUT.riserHeight;
    const z = LAYOUT.startZ + rowIndex * LAYOUT.rowSpacing;
    const xs = computeRowX(
      row.seats,
      LAYOUT.seatPitch,
      LAYOUT.centerAisleGap,
      LAYOUT.sideAisleGap
    );

    xs.forEach((x, i) => {
      const id = `${row.label}-${i + 1}`;
      const status: "available" | "booked" =
        rng() < BOOKED_RATIO ? "booked" : "available";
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

/** Front-row index threshold helper for the auditorium back wall. */
export const LAST_ROW_Z = LAYOUT.startZ + (ROWS.length - 1) * LAYOUT.rowSpacing;
export const LAST_ROW_Y = (ROWS.length - 1) * LAYOUT.riserHeight;
