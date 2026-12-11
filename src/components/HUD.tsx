"use client";

import { useMemo } from "react";
import {
  useTheatreStore,
  selectionSummary,
} from "@/store/useTheatreStore";
import { scoreSeat } from "@/utils/seatScoring";
import { CURRENCY } from "@/config/theatreConfig";
import type { CameraMode } from "@/types";

const MODES: { id: CameraMode; label: string }[] = [
  { id: "aerial", label: "Aerial" },
  { id: "side", label: "Side" },
  { id: "firstPerson", label: "Seat View" },
];

function scoreColor(score: number) {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#84cc16";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

export default function HUD() {
  const mode = useTheatreStore((s) => s.cameraMode);
  const setMode = useTheatreStore((s) => s.setCameraMode);
  const seats = useTheatreStore((s) => s.seats);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);
  const focusedId = useTheatreStore((s) => s.focusedSeatId);
  const setFocusedSeat = useTheatreStore((s) => s.setFocusedSeat);
  const recommendBest = useTheatreStore((s) => s.recommendBest);
  const openBooking = useTheatreStore((s) => s.openBooking);
  const playing = useTheatreStore((s) => s.trailerPlaying);
  const muted = useTheatreStore((s) => s.trailerMuted);
  const togglePlay = useTheatreStore((s) => s.toggleTrailerPlay);
  const toggleMute = useTheatreStore((s) => s.toggleTrailerMute);

  const summary = selectionSummary(seats, selectedIds);
  const focusedSeat = seats.find((s) => s.id === focusedId) ?? null;
  const breakdown = useMemo(
    () => (focusedSeat ? scoreSeat(focusedSeat, seats) : null),
    [focusedSeat, seats]
  );

  const glideTo = (id: string) => {
    setFocusedSeat(id);
    setMode("firstPerson");
  };

  return (
    <>
      {/* Camera mode switch */}
      <div className="pointer-events-auto absolute left-1/2 top-4 -translate-x-1/2">
        <div className="flex gap-1 rounded-full border border-cinema-border bg-cinema-panel/80 p-1 backdrop-blur">
          {MODES.map((m) => (
            <button
              key={m.id}
              disabled={m.id === "firstPerson" && selectedIds.length === 0}
              onClick={() => setMode(m.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === m.id
                  ? "bg-cinema-accent text-cinema-bg"
                  : "text-slate-300 hover:text-white disabled:opacity-40"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Selection / seat-switcher bar */}
      {selectedIds.length > 0 && (
        <div className="pointer-events-auto absolute left-1/2 top-[68px] -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-cinema-border bg-cinema-panel/85 px-2 py-1.5 backdrop-blur">
            <span className="pl-1 text-[10px] uppercase tracking-wider text-cinema-muted">
              {mode === "firstPerson" ? "Glide to" : "Select"}
            </span>
            {selectedIds.map((id) => {
              const active = id === focusedId;
              return (
                <button
                  key={id}
                  onClick={() => glideTo(id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-cinema-accent text-cinema-bg"
                      : "bg-cinema-panel2 text-slate-200 hover:text-white"
                  }`}
                >
                  {id}
                </button>
              );
            })}
            <span className="px-1 text-xs font-semibold text-slate-200">
              {CURRENCY}
              {summary.subtotal}
              <span className="ml-1 text-[10px] font-normal text-cinema-muted">
                · avg {summary.avg}
              </span>
            </span>
            <button
              onClick={openBooking}
              className="rounded-full border border-cinema-gold/50 bg-cinema-gold/10 px-3 py-1 text-xs font-semibold text-cinema-gold transition hover:bg-cinema-gold/20"
            >
              Book
            </button>
          </div>
        </div>
      )}

      {/* Live Seat Quality card (focused seat) */}
      {focusedSeat && breakdown && (
        <div className="pointer-events-auto absolute right-4 top-4 w-64 rounded-xl border border-cinema-border bg-cinema-panel/85 p-4 backdrop-blur">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-white">
                Seat {focusedSeat.id}
              </div>
              <div className="text-[11px] text-cinema-muted">
                {focusedSeat.category}
              </div>
            </div>
            <div className="text-right">
              <div
                className="text-3xl font-black leading-none"
                style={{ color: scoreColor(breakdown.score) }}
              >
                {breakdown.score}
              </div>
              <div className="text-[9px] uppercase tracking-wider text-cinema-muted">
                Quality
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1.5 text-[11px]">
            <Bar label="Field of View" value={`${breakdown.fov}°`} pct={Math.min(100, (breakdown.fov / 55) * 100)} />
            <Bar label="Neck Tilt" value={`${breakdown.neckTilt}°`} pct={Math.max(0, 100 - Math.abs(breakdown.neckTilt) * 2)} />
            <Bar label="Center Align" value={`${breakdown.offAxis}°`} pct={Math.max(0, 100 - breakdown.offAxis * 3)} />
            <div className="flex items-center justify-between pt-1">
              <span className="text-cinema-muted">Sightline</span>
              <span className={breakdown.obstructed ? "font-semibold text-red-400" : "font-semibold text-emerald-400"}>
                {breakdown.obstructed ? "Obstructed" : "Clear"}
              </span>
            </div>
          </div>

          <button
            onClick={recommendBest}
            className="mt-3 w-full rounded-lg border border-cinema-gold/40 bg-cinema-gold/10 px-3 py-2 text-xs font-semibold text-cinema-gold transition hover:bg-cinema-gold/20"
          >
            ★ Recommend Best Available Seat
          </button>
        </div>
      )}

      {/* Trailer controls */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2">
        <div className="flex items-center gap-2 rounded-full border border-cinema-border bg-cinema-panel/80 px-3 py-2 backdrop-blur">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-cinema-accent">
            Trailer
          </span>
          <button
            onClick={togglePlay}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            title={playing ? "Pause" : "Play"}
          >
            {playing ? "⏸" : "▶"}
          </button>
          <button
            onClick={toggleMute}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            title={muted ? "Unmute" : "Mute"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </div>

      {/* Hint */}
      <div className="pointer-events-none absolute bottom-4 left-4 text-[11px] text-cinema-muted">
        {mode === "firstPerson" ? (
          <span>Drag to look around · switch seats to glide</span>
        ) : (
          <span>Drag to orbit the auditorium</span>
        )}
      </div>
    </>
  );
}

function Bar({
  label,
  value,
  pct,
}: {
  label: string;
  value: string;
  pct: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-cinema-muted">{label}</span>
        <span className="font-semibold text-slate-200">{value}</span>
      </div>
      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-cinema-accent"
          style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}
