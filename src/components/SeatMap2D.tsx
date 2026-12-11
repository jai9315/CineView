"use client";

import { useMemo } from "react";
import { useTheatreStore, displayStatus } from "@/store/useTheatreStore";
import { SEAT_COLORS, ROWS } from "@/config/theatreConfig";
import { scoreSeat } from "@/utils/seatScoring";
import type { Seat } from "@/types";

function SeatButton({
  seat,
  status,
  isBest,
  isHovered,
  onSelect,
  onHover,
}: {
  seat: Seat;
  status: "available" | "booked" | "selected";
  isBest: boolean;
  isHovered: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const base =
    status === "booked"
      ? SEAT_COLORS.booked
      : status === "selected"
      ? SEAT_COLORS.selected
      : SEAT_COLORS[seat.category];

  const disabled = status === "booked";
  const ring = isBest
    ? "ring-2 ring-cinema-gold shadow-gold"
    : isHovered
    ? "ring-2 ring-white/70"
    : "ring-1 ring-black/40";

  return (
    <button
      type="button"
      title={`${seat.id} · ${seat.category} · ${status}`}
      disabled={disabled}
      onClick={() => onSelect(seat.id)}
      onMouseEnter={() => onHover(seat.id)}
      onMouseLeave={() => onHover(null)}
      className={`h-[18px] w-[18px] rounded-[4px] transition-transform duration-150 ${ring} ${
        disabled ? "cursor-not-allowed opacity-70" : "hover:scale-110"
      }`}
      style={{ backgroundColor: base }}
    />
  );
}

export default function SeatMap2D() {
  const seats = useTheatreStore((s) => s.seats);
  const selectedId = useTheatreStore((s) => s.selectedSeatId);
  const hoveredId = useTheatreStore((s) => s.hoveredSeatId);
  const bestId = useTheatreStore((s) => s.bestSeatId);
  const selectSeat = useTheatreStore((s) => s.selectSeat);
  const setHovered = useTheatreStore((s) => s.setHovered);

  const grouped = useMemo(() => {
    const map = new Map<string, Seat[]>();
    for (const s of seats) {
      if (!map.has(s.row)) map.set(s.row, []);
      map.get(s.row)!.push(s);
    }
    return ROWS.map((r) => ({ row: r.label, seats: map.get(r.label) ?? [] }));
  }, [seats]);

  const selectedSeat = seats.find((s) => s.id === selectedId) ?? null;
  const breakdown = useMemo(
    () => (selectedSeat ? scoreSeat(selectedSeat, seats) : null),
    [selectedSeat, seats]
  );

  return (
    <div className="flex h-full w-full flex-col bg-cinema-panel text-slate-200">
      {/* Header */}
      <div className="border-b border-cinema-border px-4 py-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.25em] text-cinema-accent">
          CineView 3D
        </div>
        <div className="text-sm font-semibold text-white">
          Screen 1 — IMAX / Dolby Atmos
        </div>
        <div className="text-[11px] text-cinema-muted">
          Tap a green seat to inspect it
        </div>
      </div>

      {/* Screen curve */}
      <div className="px-4 pt-4">
        <svg viewBox="0 0 300 46" className="w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="scr" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bfe9ff" />
              <stop offset="100%" stopColor="#1e3a5f" />
            </linearGradient>
          </defs>
          <path
            d="M10 40 Q150 0 290 40 L290 44 Q150 6 10 44 Z"
            fill="url(#scr)"
            opacity="0.9"
          />
        </svg>
        <div className="-mt-1 text-center text-[10px] tracking-[0.3em] text-cinema-accent/80">
          SCREEN
        </div>
      </div>

      {/* Seat grid */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-[340px] flex-col gap-1.5">
          {grouped.map(({ row, seats: rowSeats }) => (
            <div key={row} className="flex items-center justify-center gap-1.5">
              <span className="w-4 text-right text-[10px] font-semibold text-cinema-muted">
                {row}
              </span>
              <div className="flex items-center gap-[3px]">
                {rowSeats.map((seat) => (
                  <SeatButton
                    key={seat.id}
                    seat={seat}
                    status={displayStatus(seat, selectedId)}
                    isBest={seat.id === bestId}
                    isHovered={seat.id === hoveredId}
                    onSelect={(id) => selectSeat(id)}
                    onHover={setHovered}
                  />
                ))}
              </div>
              <span className="w-4 text-[10px] font-semibold text-cinema-muted">
                {row}
              </span>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="mx-auto mt-5 flex max-w-[340px] flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[10px] text-cinema-muted">
          {Object.entries({
            Normal: SEAT_COLORS.Normal,
            Executive: SEAT_COLORS.Executive,
            Premium: SEAT_COLORS.Premium,
            Recliner: SEAT_COLORS.Recliner,
          }).map(([cat, col]) => (
            <span key={cat} className="flex items-center gap-1">
              <span
                className="h-3 w-3 rounded-[3px]"
                style={{ backgroundColor: col }}
              />
              {cat}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span
              className="h-3 w-3 rounded-[3px]"
              style={{ backgroundColor: SEAT_COLORS.booked }}
            />
            Booked
          </span>
          <span className="flex items-center gap-1">
            <span
              className="h-3 w-3 rounded-[3px] ring-2 ring-cinema-gold"
              style={{ backgroundColor: SEAT_COLORS.selected }}
            />
            Best
          </span>
        </div>
      </div>

      {/* Selected seat detail */}
      <div className="border-t border-cinema-border p-4">
        {selectedSeat && breakdown ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-bold text-white">
                  Seat {selectedSeat.id}
                </div>
                <div className="text-[11px] text-cinema-muted">
                  {selectedSeat.category} · Row {selectedSeat.row}
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-black leading-none text-cinema-accent">
                  {breakdown.score}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-cinema-muted">
                  Quality
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <Stat label="Field of View" value={`${breakdown.fov}°`} />
              <Stat label="Neck Tilt" value={`${breakdown.neckTilt}°`} />
              <Stat label="Off-axis" value={`${breakdown.offAxis}°`} />
              <Stat
                label="Sightline"
                value={breakdown.obstructed ? "Blocked" : "Clear"}
                warn={breakdown.obstructed}
              />
            </div>

            <button
              onClick={() => selectSeat(selectedSeat.id, { fly: true })}
              className="w-full rounded-lg bg-cinema-accent px-4 py-2.5 text-sm font-semibold text-cinema-bg shadow-glow transition hover:brightness-110"
            >
              ▶ Experience in 3D
            </button>
          </div>
        ) : (
          <div className="text-center text-[12px] text-cinema-muted">
            Select an available seat to see its
            <br />
            Seat Quality Score and 3D preview.
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <div className="rounded-md bg-cinema-panel2 px-2.5 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-cinema-muted">
        {label}
      </div>
      <div
        className={`font-semibold ${
          warn ? "text-red-400" : "text-slate-100"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
