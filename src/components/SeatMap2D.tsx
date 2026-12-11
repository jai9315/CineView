"use client";

import { useMemo } from "react";
import {
  useTheatreStore,
  displayStatus,
  selectionSummary,
  MAX_SEATS,
} from "@/store/useTheatreStore";
import {
  SEAT_COLORS,
  CURRENCY,
  presetSeatCount,
} from "@/config/theatreConfig";
import { ScreenSwitcher } from "./ScreenSwitcher";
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
  status: ReturnType<typeof displayStatus>;
  isBest: boolean;
  isHovered: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const base =
    status === "booked"
      ? SEAT_COLORS.booked
      : status === "locked"
      ? "#f97316"
      : status === "selected"
      ? "#22d3ee"
      : SEAT_COLORS[seat.category];

  const disabled = status === "booked" || status === "locked";
  const ring = isBest
    ? "ring-2 ring-cinema-gold shadow-gold"
    : isHovered && !disabled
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
      className={`h-[15px] w-[15px] rounded-[3px] transition-transform duration-150 ${ring} ${
        disabled ? "cursor-not-allowed opacity-70" : "hover:scale-110"
      }`}
      style={{ backgroundColor: base }}
    />
  );
}

export default function SeatMap2D() {
  const seats = useTheatreStore((s) => s.seats);
  const preset = useTheatreStore((s) => s.preset);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);
  const focusedId = useTheatreStore((s) => s.focusedSeatId);
  const hoveredId = useTheatreStore((s) => s.hoveredSeatId);
  const bestId = useTheatreStore((s) => s.bestSeatId);
  const toggleSeat = useTheatreStore((s) => s.toggleSeat);
  const setHovered = useTheatreStore((s) => s.setHovered);
  const setFocusedSeat = useTheatreStore((s) => s.setFocusedSeat);
  const setCameraMode = useTheatreStore((s) => s.setCameraMode);
  const openBooking = useTheatreStore((s) => s.openBooking);
  const clearSelection = useTheatreStore((s) => s.clearSelection);

  const grouped = useMemo(() => {
    const map = new Map<string, Seat[]>();
    for (const s of seats) {
      if (!map.has(s.row)) map.set(s.row, []);
      map.get(s.row)!.push(s);
    }
    return preset.rows.map((r) => ({
      row: r.label,
      category: r.category,
      pitch: r.pitch ?? preset.layout.seatPitch,
      seats: (map.get(r.label) ?? []).sort((a, b) => a.x - b.x),
    }));
  }, [seats, preset]);

  const selectedSeats = seats.filter((s) => selectedIds.includes(s.id));
  const summary = selectionSummary(seats, selectedIds, preset);
  const totalSeats = presetSeatCount(preset);
  const aspect = preset.screen.width / preset.screen.height;

  const experience3D = () => {
    if (selectedSeats.length === 0) return;
    setFocusedSeat(selectedSeats[0].id);
    setCameraMode("firstPerson");
  };

  return (
    <div className="flex h-full w-full flex-col bg-cinema-panel text-slate-200">
      {/* Header + auditorium switcher */}
      <div className="border-b border-cinema-border px-4 py-3">
        <div className="flex items-baseline justify-between">
          <div className="text-[11px] font-semibold uppercase tracking-[0.25em] text-cinema-accent">
            CineView 3D
          </div>
          <div className="text-[10px] text-cinema-muted">
            {totalSeats} seats
          </div>
        </div>
        <div className="mt-0.5 text-sm font-semibold text-white">
          {preset.name} — {preset.label}
        </div>
        <div className="text-[11px] text-cinema-muted">
          Tap up to {MAX_SEATS} seats to compare
        </div>
        <div className="mt-3">
          <ScreenSwitcher />
        </div>
      </div>

      {/* Screen */}
      <div className="px-4 pt-4">
        <div
          className="relative mx-auto w-full overflow-hidden rounded-b-[40%] border-t-2 border-cinema-accent/70 bg-gradient-to-b from-[#bfe9ff] to-[#1e3a5f] shadow-glow"
          style={{
            aspectRatio: `${aspect}`,
            maxHeight: 70,
            maxWidth: 300,
          }}
        >
          <div className="absolute inset-x-0 bottom-1 text-center text-[9px] tracking-[0.3em] text-slate-900/70">
            {preset.screen.width}×{preset.screen.height}M · {preset.badge}
          </div>
        </div>
        <div className="mt-1 text-center text-[10px] tracking-[0.3em] text-cinema-accent/80">
          SCREEN
        </div>
      </div>

      {/* Seat grid */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mx-auto flex w-full max-w-[340px] flex-col gap-1.5">
          {grouped.map(({ row, pitch, seats: rowSeats }) => (
            <div key={row} className="flex items-center justify-center gap-1">
              <span className="w-4 shrink-0 text-right text-[10px] font-semibold text-cinema-muted">
                {row}
              </span>
              <div className="flex flex-1 items-center justify-center gap-[2px]">
                {rowSeats.map((seat, i) => {
                  const prev = rowSeats[i - 1];
                  const isAisle =
                    prev && Math.abs(seat.x - prev.x) > pitch * 1.25;
                  return (
                    <span key={seat.id} className="flex items-center">
                      {isAisle && <span className="w-1.5" aria-hidden />}
                      <SeatButton
                        seat={seat}
                        status={displayStatus(seat, selectedIds)}
                        isBest={seat.id === bestId}
                        isHovered={seat.id === hoveredId}
                        onSelect={toggleSeat}
                        onHover={setHovered}
                      />
                    </span>
                  );
                })}
              </div>
              <span className="w-4 shrink-0 text-[10px] font-semibold text-cinema-muted">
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
              style={{ backgroundColor: "#22d3ee" }}
            />
            Best
          </span>
        </div>
      </div>

      {/* Selection / booking panel */}
      <div className="border-t border-cinema-border p-4">
        <div className="mb-3 flex items-center justify-between text-[11px] text-cinema-muted">
          <span>
            Selected {selectedSeats.length}/{MAX_SEATS}
          </span>
          {selectedSeats.length > 0 && (
            <button onClick={clearSelection} className="hover:text-white">
              Clear
            </button>
          )}
        </div>

        {selectedSeats.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {selectedSeats.map((s) => {
                const isFocus = s.id === focusedId;
                return (
                  <button
                    key={s.id}
                    onClick={() => setFocusedSeat(s.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold ${
                      isFocus
                        ? "bg-cinema-accent text-cinema-bg"
                        : "bg-cinema-panel2 text-slate-200"
                    }`}
                  >
                    {s.id}{" "}
                    <span className="opacity-70">
                      {CURRENCY}
                      {preset.pricing[s.category]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Seats" value={`${summary.count}`} />
              <Stat label="Avg Quality" value={`${summary.avg}`} />
              <Stat label="Subtotal" value={`${CURRENCY}${summary.subtotal}`} />
            </div>

            <div className="flex gap-2">
              <button
                onClick={experience3D}
                className="flex-1 rounded-lg bg-cinema-accent px-3 py-2.5 text-sm font-semibold text-cinema-bg shadow-glow transition hover:brightness-110"
              >
                ▶ Experience in 3D
              </button>
              <button
                onClick={openBooking}
                className="flex-1 rounded-lg border border-cinema-gold/50 bg-cinema-gold/10 px-3 py-2.5 text-sm font-semibold text-cinema-gold transition hover:bg-cinema-gold/20"
              >
                Book Seats
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center text-[12px] text-cinema-muted">
            Select available seats to see pricing,
            <br />
            compare quality, and book.
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-cinema-panel2 px-2 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-cinema-muted">
        {label}
      </div>
      <div className="font-semibold text-slate-100">{value}</div>
    </div>
  );
}
