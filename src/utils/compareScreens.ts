import type { Seat, ScreenComparison, ScreenId } from "@/types";
import { SCREEN_ORDER, buildSeats, getPreset } from "@/config/theatreConfig";
import { scoreSeat } from "@/utils/seatScoring";

/**
 * Compare one seat position across every auditorium.
 *
 * Seat ids are namespaced per room ("A-1" exists in all three halls), so we
 * translate the anchor seat's *relative* place in its own hall into each of
 * the others:
 *
 *   rowFraction  = rowIndex / (rowCount - 1)      → 0 front … 1 back
 *   lateralFrac  = seatX / (hallWidth / 2)        → 0 centre … ±1 wall
 *
 * The nearest seat to that mapped point is then scored with that auditorium's
 * own preset, which is what makes the FOV / neck-tilt / distance / price
 * columns directly comparable.
 */
export function compareSeatAcrossScreens(
  anchor: Seat | null,
  anchorScreenId: ScreenId,
  anchorSeats: Seat[]
): ScreenComparison[] {
  const anchorPreset = getPreset(anchorScreenId);

  const rowFraction = anchor
    ? Math.max(
        0,
        anchorPreset.rows.findIndex((r) => r.label === anchor.row)
      ) / Math.max(1, anchorPreset.rows.length - 1)
    : 0.5;
  const lateralFrac = anchor
    ? anchor.x / (anchorPreset.auditorium.width / 2)
    : 0;

  return SCREEN_ORDER.map((id) => {
    const preset = getPreset(id);

    // Current auditorium: score the anchor exactly where it is.
    if (id === anchorScreenId && anchor) {
      const sc = scoreSeat(anchor, anchorSeats, preset);
      return {
        screenId: id,
        screenName: preset.name,
        format: preset.format,
        seatId: anchor.id,
        row: anchor.row,
        category: anchor.category,
        price: preset.pricing[anchor.category],
        fov: sc.fov,
        neckTilt: sc.neckTilt,
        offAxis: sc.offAxis,
        distance: sc.distance,
        obstructed: sc.obstructed,
        score: sc.score,
        current: true,
      };
    }

    // Other auditoriums: map the relative position and score the nearest seat.
    const seats = buildSeats(id);
    const rowIdx = Math.round(rowFraction * (preset.rows.length - 1));
    const targetRow = preset.rows[rowIdx];
    const rowSeats = seats
      .filter((s) => s.row === targetRow.label)
      .sort((a, b) => a.x - b.x);
    const midX =
      rowSeats.reduce((sum, s) => sum + s.x, 0) / (rowSeats.length || 1);
    const wantedX = midX + lateralFrac * (preset.auditorium.width / 2);
    const seat = rowSeats.reduce((best, s) =>
      Math.abs(s.x - wantedX) < Math.abs(best.x - wantedX) ? s : best
    );
    const sc = scoreSeat(seat, seats, preset);

    return {
      screenId: id,
      screenName: preset.name,
      format: preset.format,
      seatId: seat.id,
      row: seat.row,
      category: seat.category,
      price: preset.pricing[seat.category],
      fov: sc.fov,
      neckTilt: sc.neckTilt,
      offAxis: sc.offAxis,
      distance: sc.distance,
      obstructed: sc.obstructed,
      score: sc.score,
      current: id === anchorScreenId,
    };
  });
}
