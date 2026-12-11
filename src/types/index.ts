export type SeatCategory = "Normal" | "Executive" | "Premium" | "Recliner";

/** Server-authoritative seat status synced across tabs. */
export type SeatStatus = "available" | "locked" | "booked";

/** Display status blends the server status with local selection overlays. */
export type DisplayStatus = "available" | "locked" | "booked" | "selected";

export type CameraMode = "aerial" | "side" | "firstPerson";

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
  /** True if a booked head directly in front blocks the sightline. */
  obstructed: boolean;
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
