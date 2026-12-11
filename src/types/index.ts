export type SeatCategory = "Normal" | "Executive" | "Premium" | "Recliner";

/** Base status seeded at load. `selected` is an overlay applied at runtime. */
export type SeatStatus = "available" | "booked" | "selected";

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
  /** Base seeded status. */
  status: "available" | "booked";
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
