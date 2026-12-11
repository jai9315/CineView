"use client";

import { useMemo } from "react";
import type { AuditoriumGrid, GridLayout, Seat } from "@/types";

/**
 * ---------------------------------------------------------------------------
 * The 2D booking map — literally the seat matrix, rendered
 * ---------------------------------------------------------------------------
 * Rows are the `AuditoriumGrid` rows in order. A `null` cell renders as an
 * empty gap (walkway), so the SC 3 house shows its 6-seat left wing on rows
 * J–H, its 3-seat wing below, the 3-column notch on the left of the lower
 * rows, and the cross-aisle between F and E — exactly as printed.
 *
 * Clicking a cell toggles that precise seat, which is the same object the 3D
 * hall renders: one id, one status, two views.
 * ---------------------------------------------------------------------------
 */

interface Props {
  layout: GridLayout;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onHover?: (id: string | null) => void;
}

function seatLabel(seat: Seat) {
  return seat.number;
}

export default function SeatMatrix({
  layout,
  selectedIds,
  onToggle,
  onHover,
}: Props) {
  const { grid } = layout;

  // Column indices that are used anywhere, so trailing voids don't balloon gap.
  const usedCols = useMemo(() => {
    let min = grid.gridCols;
    let max = -1;
    for (const r of grid.rows) {
      if (r.kind !== "row") continue;
      r.cells.forEach((c, i) => {
        if (!c) return;
        min = Math.min(min, i);
        max = Math.max(max, i);
      });
    }
    return { min, max };
  }, [grid]);

  const byRow = useMemo(() => {
    const m = new Map<string, Map<number, Seat>>();
    for (const s of layout.seats) {
      if (!m.has(s.row)) m.set(s.row, new Map());
      m.get(s.row)!.set(s.gridCol, s);
    }
    return m;
  }, [layout.seats]);

  const cols = usedCols.max - usedCols.min + 1;

  return (
    <div className="w-full overflow-x-auto">
      <div
        className="mx-auto flex min-w-max flex-col items-center gap-[3px] py-2"
        style={{ ["--seat" as string]: "26px" }}
      >
        {grid.rows.map((entry, entryIndex) => {
          if (entry.kind === "aisle") {
            return (
              <div
                key={`aisle-${entryIndex}`}
                className="flex w-full items-center gap-2 py-[3px]"
              >
                <span className="h-px flex-1 border-t border-dashed border-neutral-300" />
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-neutral-400">
                  Walkway
                </span>
                <span className="h-px flex-1 border-t border-dashed border-neutral-300" />
              </div>
            );
          }

          const rowSeats = byRow.get(entry.label) ?? new Map<number, Seat>();
          const seatsInRow = entry.cells.filter(Boolean) as NonNullable<
            (typeof entry.cells)[number]
          >[];
          const firstTier = seatsInRow[0]?.tier;
          const tier = grid.tiers.find((t) => t.id === firstTier);
          const header = tier?.label;

          return (
            <div key={entry.label} className="flex items-center gap-2">
              <span className="w-7 shrink-0 text-right font-mono text-[10px] font-bold text-neutral-400">
                {entry.label}
              </span>

              <div className="flex gap-[2px]">
                {Array.from({ length: cols }, (_, i) => {
                  const col = usedCols.min + i;
                  const seat = rowSeats.get(col);
                  if (!seat) {
                    // Empty floor / walkway. Rendered as a spacer so every
                    // column keeps its true width.
                    return (
                      <span
                        key={`void-${col}`}
                        className="block"
                        style={{ width: 26, height: 22 }}
                      />
                    );
                  }
                  const selected = selectedIds.includes(seat.id);
                  const booked = seat.status === "booked";
                  const locked = seat.status === "locked";

                  const style = selected
                    ? "border-emerald-600 bg-emerald-500 text-white"
                    : booked
                    ? "border-transparent bg-neutral-200 text-neutral-300"
                    : locked
                    ? "border-amber-300 bg-amber-100 text-amber-400"
                    : "border-neutral-300 bg-white text-neutral-700 hover:border-emerald-500 hover:bg-emerald-50";

                  return (
                    <button
                      key={seat.id}
                      type="button"
                      disabled={booked || locked}
                      onClick={() => onToggle(seat.id)}
                      onMouseEnter={() => onHover?.(seat.id)}
                      onMouseLeave={() => onHover?.(null)}
                      title={`Row ${seat.row} · Seat ${seat.number} · ${seat.tierLabel} ₹${seat.price}${booked ? " · Occupied" : ""}`}
                      className={`flex h-[22px] w-[26px] items-center justify-center border text-[9px] font-semibold transition-colors ${style} ${
                        booked || locked ? "cursor-not-allowed" : "cursor-pointer"
                      }`}
                    >
                      {booked ? "×" : seatLabel(seat)}
                    </button>
                  );
                })}
              </div>

              <span className="w-14 shrink-0 truncate pl-1 text-[9px] font-medium text-neutral-400">
                {header}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Curved "SCREEN THIS WAY" bar, drawn above the seat matrix. */
export function ScreenBar({ label }: { label: string }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-6">
      <svg viewBox="0 0 600 46" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="scr" x1="0" x2="1">
            <stop offset="0%" stopColor="#d4d4d8" />
            <stop offset="50%" stopColor="#a1a1aa" />
            <stop offset="100%" stopColor="#d4d4d8" />
          </linearGradient>
        </defs>
        <path
          d="M18 40 Q 300 -4 582 40 L 582 26 Q 300 -18 18 26 Z"
          fill="url(#scr)"
        />
      </svg>
      <p className="mt-1 text-center text-[10px] font-bold uppercase tracking-[0.32em] text-neutral-400">
        {label}
      </p>
    </div>
  );
}
