export type SeatCategory = "Normal" | "Executive" | "Premium" | "Recliner";

/** Server-authoritative seat status synced across tabs. */
export type SeatStatus = "available" | "locked" | "booked";

/** Display status blends the server status with local selection overlays. */
export type DisplayStatus = "available" | "locked" | "booked" | "selected";

export type CameraMode = "aerial" | "side" | "firstPerson";

/* ---------------------- parametric auditorium types ---------------------- */

export interface RowConfig {
  label: string;
  category: SeatCategory;
  seats: number;
  /** Optional per-row pitch (recliner rows are wider). */
  pitch?: number;
}

export interface AuditoriumShell {
  /** Wall-to-wall width in metres. */
  width: number;
  /** Ceiling height in metres. */
  ceilingHeight: number;
}

export interface ScreenGeometry {
  width: number;
  height: number;
  /** Height of the bottom edge of the screen above the floor. */
  bottomElevation: number;
  /** Z position of the screen plane. */
  z: number;
}

export interface LayoutConfig {
  /** Z of the first row's seat-centre. */
  startZ: number;
  /** Distance between consecutive row centres. */
  rowSpacing: number;
  /** Floor rise (rake) per row. */
  riserHeight: number;
  /** Default horizontal seat pitch. */
  seatPitch: number;
  /** Gap reserved for the centre aisle. */
  centerAisleGap: number;
  /** Gap reserved for each side aisle. */
  sideAisleGap: number;
}

export interface ScreenPreset {
  id: ScreenId;
  /** Short room name, e.g. "Screen 1". */
  name: string;
  /** Human label, e.g. "IMAX Laser". */
  label: string;
  /** Badge used in switchers, e.g. "IMAX". */
  badge: string;
  /** One-line marketing blurb. */
  blurb: string;
  /** Format string printed on the ticket. */
  format: string;
  auditorium: AuditoriumShell;
  screen: ScreenGeometry;
  rows: RowConfig[];
  layout: LayoutConfig;
  pricing: Record<SeatCategory, number>;
  /** Approximate share of pre-booked seats (~30%). */
  bookedRatio: number;
  /**
   * Parametric scoring reference. When omitted, the generator derives the
   * reference viewing angle + distance from the auditorium's design row.
   */
  scoring?: {
    /** Horizontal FOV (deg) the room is designed to be viewed at. */
    referenceFov?: number;
    /** Eye-to-screen distance (m) the room is designed to be viewed from. */
    referenceDistance?: number;
    /** Row fraction (0 = front, 1 = back) used as the design row. */
    designRowFraction?: number;
  };
}

/** The three auditoriums users can switch between. */
export type ScreenId = "screen1" | "screen2" | "screen3";

/** Recommendation strategies exposed in the HUD. */
export type RecommendMode =
  | "bestOverall"
  | "adjacentPair"
  | "immersion"
  | "aisleAccess";

export interface Seat {
  /** Stable id, e.g. "A-3". */
  id: string;
  row: string;
  number: number;
  category: SeatCategory;
  /** Seat base-center (floor level) in world metres. */
  x: number;
  y: number;
  z: number;
  /** Server-authoritative status (synced via /api/seats). */
  status: SeatStatus;
  /** Final geometry quality score 0–100. */
  score: number;
  /** True for the single best available seat. */
  best: boolean;
}

export interface SeatScore {
  /** 0–100 composite quality. */
  score: number;
  /** Horizontal field of view subtended by the screen, in degrees. */
  fov: number;
  /** Upward neck tilt to screen centre, in degrees (positive = looking up). */
  neckTilt: number;
  /** Off-axis horizontal angle of the seat from screen centre, in degrees. */
  offAxis: number;
  /** Straight-line distance from the eye to the screen centre, in metres. */
  distance: number;
  /** True if a booked head directly in front blocks the sightline. */
  obstructed: boolean;
}

/** One column of the "Compare Screens" drawer. */
export interface ScreenComparison {
  screenId: ScreenId;
  screenName: string;
  format: string;
  /** Seat id in that auditorium closest to the reference position. */
  seatId: string;
  row: string;
  category: SeatCategory;
  price: number;
  fov: number;
  neckTilt: number;
  offAxis: number;
  distance: number;
  obstructed: boolean;
  score: number;
  /** True for the auditorium the user is currently in. */
  current: boolean;
}

export interface TicketData {
  id: string;
  movie: string;
  theatre: string;
  format: string;
  showtime: string;
  seats: string[];
  subtotal: number;
  currency: string;
  issuedAt: number;
}
