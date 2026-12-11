import type { Seat, SeatScore } from "@/types";
import {
  SCREEN,
  SCREEN_CENTER,
  SCREEN_BOTTOM,
  EYE_ABOVE_FLOOR,
  SEAT_GEOMETRY,
  LAYOUT,
  ROWS,
} from "@/config/theatreConfig";

const DEG = 180 / Math.PI;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Eye position (metres) of a person seated in `seat`. */
export function eyePosition(seat: Seat) {
  return {
    x: seat.x,
    y: seat.y + EYE_ABOVE_FLOOR,
    z: seat.z,
  };
}

function rowIndex(rowLabel: string): number {
  return ROWS.findIndex((r) => r.label === rowLabel);
}

/* ----------------------- sub-score functions ----------------------- */

/** Horizontal FOV: SMPTE/THX sweet spot ~36°–45°. */
function fovScore(fov: number): number {
  if (fov >= 36 && fov <= 45) return 100;
  if (fov < 36) return clamp(100 - (36 - fov) * 4, 0, 100);
  return clamp(100 - (fov - 45) * 2.5, 0, 100);
}

/** Vertical neck tilt: penalise excessive upward (front rows) tilt. */
function neckScore(tilt: number): number {
  // tilt > 0 => looking up. Ideal is a slight upward tilt (0–8°).
  if (tilt > 15) return clamp(100 - (tilt - 15) * 3, 0, 100);
  if (tilt < -20) return clamp(100 - (-tilt - 20) * 2.5, 0, 100);
  return 100;
}

/** Off-axis horizontal alignment: penalise extreme side seats. */
function centerScore(offAxis: number): number {
  return clamp(100 - offAxis * 3, 0, 100);
}

/** Find the booked seat directly in front (previous row, same column). */
function findObstruction(seat: Seat, allSeats: Seat[]): boolean {
  const idx = rowIndex(seat.row);
  if (idx <= 0) return false; // front row has nothing in front
  const prevLabel = ROWS[idx - 1].label;
  const tolerance = LAYOUT.seatPitch * 0.9;

  let front: Seat | null = null;
  let bestDx = Infinity;
  for (const s of allSeats) {
    if (s.row !== prevLabel) continue;
    const dx = Math.abs(s.x - seat.x);
    if (dx < tolerance && dx < bestDx) {
      bestDx = dx;
      front = s;
    }
  }
  if (!front || front.status !== "booked") return false;

  const eye = eyePosition(seat);
  const dzToScreen = Math.abs(eye.z - SCREEN.z);
  const dzFront = eye.z - front.z; // positive: front is closer to screen

  // Line-of-sight to the top of the head in front vs. to the screen bottom.
  const headTopY = front.y + SEAT_GEOMETRY.headTopAboveFloor;
  const angleHead = Math.atan2(headTopY - eye.y, dzFront) * DEG;
  const angleScreenBottom =
    Math.atan2(SCREEN_BOTTOM.y - eye.y, dzToScreen) * DEG;

  // If the head top sits above the screen-bottom sightline, the view is blocked.
  return angleHead >= angleScreenBottom;
}

/* ----------------------------- main ------------------------------ */

export function scoreSeat(seat: Seat, allSeats: Seat[]): SeatScore {
  const eye = eyePosition(seat);
  const dzToScreen = Math.abs(eye.z - SCREEN.z);

  // Horizontal FOV subtended by the screen edges about the eye.
  const halfW = SCREEN.width / 2;
  const vL = {
    x: -halfW - eye.x,
    y: SCREEN_CENTER.y - eye.y,
    z: SCREEN.z - eye.z,
  };
  const vR = {
    x: halfW - eye.x,
    y: SCREEN_CENTER.y - eye.y,
    z: SCREEN.z - eye.z,
  };
  const lenL = Math.hypot(vL.x, vL.y, vL.z);
  const lenR = Math.hypot(vR.x, vR.y, vR.z);
  const cos = clamp(
    (vL.x * vR.x + vL.y * vR.y + vL.z * vR.z) / (lenL * lenR),
    -1,
    1
  );
  const fov = Math.acos(cos) * DEG;

  const neckTilt = Math.atan2(SCREEN_CENTER.y - eye.y, dzToScreen) * DEG;
  const offAxis = Math.atan2(Math.abs(eye.x), dzToScreen) * DEG;
  const obstructed = findObstruction(seat, allSeats);

  const sFov = fovScore(fov);
  const sNeck = neckScore(neckTilt);
  const sCenter = centerScore(offAxis);
  const sObstruction = obstructed ? 35 : 100;

  const score = Math.round(
    sFov * 0.3 + sNeck * 0.3 + sCenter * 0.25 + sObstruction * 0.15
  );

  return {
    score: clamp(score, 0, 100),
    fov: Math.round(fov * 10) / 10,
    neckTilt: Math.round(neckTilt * 10) / 10,
    offAxis: Math.round(offAxis * 10) / 10,
    obstructed,
  };
}

/** Score every seat, stamp `score` + `best` onto the seat list. */
export function scoreAllSeats(seats: Seat[]): Seat[] {
  return seats.map((s) => {
    const sc = scoreSeat(s, seats);
    return { ...s, score: sc.score };
  });
}

/** The single highest-scoring still-available seat. */
export function findBestAvailable(seats: Seat[]): Seat | null {
  let best: Seat | null = null;
  for (const s of seats) {
    if (s.status !== "available") continue;
    if (!best || s.score > best.score) best = s;
  }
  return best;
}
