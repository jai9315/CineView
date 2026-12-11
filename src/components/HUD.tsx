"use client";

import { useMemo } from "react";
import { useBookingStore, selectionSummary } from "@/store/useBookingStore";
import { CURRENCY } from "@/data/vijayawadaData";
import type { CameraMode, RecommendMode, Seat } from "@/types";

const MODES: { id: CameraMode; label: string }[] = [
  { id: "aerial", label: "Aerial" },
  { id: "side", label: "Side" },
  { id: "firstPerson", label: "Seat View" },
];

const PREFERENCES: { id: RecommendMode; label: string; hint: string }[] = [
  {
    id: "bestOverall",
    label: "Best Overall",
    hint: "THX sweet-spot composite score",
  },
  {
    id: "adjacentPair",
    label: "2 Together",
    hint: "Best adjacent pair, no aisle split",
  },
  {
    id: "immersion",
    label: "Max Immersion",
    hint: "Widest FOV without neck strain",
  },
  {
    id: "aisleAccess",
    label: "Aisle Access",
    hint: "Best seat on a walkway",
  },
];

function scoreColor(score: number) {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#84cc16";
  if (score >= 40) return "#f59e0b";
  return "#ef4444";
}

function ScoreBar({ seat }: { seat: Seat }) {
  return (
    <div className="mt-2">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
          Seat Quality
        </span>
        <span
          className="text-sm font-black"
          style={{ color: scoreColor(seat.score) }}
        >
          {seat.score}
          <span className="text-[10px] font-medium text-white/30">/100</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${seat.score}%`,
            background: scoreColor(seat.score),
          }}
        />
      </div>
    </div>
  );
}

export default function HUD() {
  const mode = useBookingStore((s) => s.cameraMode);
  const setMode = useBookingStore((s) => s.setCameraMode);
  const screening = useBookingStore((s) => s.screening);
  const selectedIds = useBookingStore((s) => s.selectedSeatIds);
  const focusedId = useBookingStore((s) => s.focusedSeatId);
  const setFocusedSeat = useBookingStore((s) => s.setFocusedSeat);
  const recommendMode = useBookingStore((s) => s.recommendMode);
  const setRecommendMode = useBookingStore((s) => s.setRecommendMode);
  const recommend = useBookingStore((s) => s.recommend);
  const recommendation = useBookingStore((s) => s.recommendation);
  const openBooking = useBookingStore((s) => s.openBooking);
  const playing = useBookingStore((s) => s.trailerPlaying);
  const muted = useBookingStore((s) => s.trailerMuted);
  const togglePlay = useBookingStore((s) => s.toggleTrailerPlay);
  const toggleMute = useBookingStore((s) => s.toggleTrailerMute);

  const seats = screening?.seats ?? [];
  const summary = useMemo(
    () => selectionSummary(seats, selectedIds),
    [seats, selectedIds]
  );
  const focusedSeat =
    seats.find((s) => s.id === focusedId) ??
    summary.seats[summary.seats.length - 1] ??
    null;

  return (
    <>
      {/* ---------------- Top-left: mode + recommendation ---------------- */}
      <div className="pointer-events-none absolute left-3 top-20 z-10 w-60 sm:left-4 sm:top-20">
        <div className="pointer-events-auto rounded-xl border border-white/10 bg-black/55 p-2 backdrop-blur">
          <div className="flex gap-1">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition ${
                  mode === m.id
                    ? "bg-white text-black"
                    : "text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="mt-2 border-t border-white/10 pt-2">
            <p className="px-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/35">
              Recommend by
            </p>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {PREFERENCES.map((p) => (
                <button
                  key={p.id}
                  title={p.hint}
                  onClick={() => {
                    setRecommendMode(p.id);
                  }}
                  className={`rounded-md px-1.5 py-1 text-[10px] font-semibold transition ${
                    recommendMode === p.id
                      ? "bg-[var(--brand)] text-white"
                      : "bg-white/5 text-white/55 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              onClick={recommend}
              className="mt-1.5 w-full rounded-md bg-emerald-500/90 px-2 py-1.5 text-[11px] font-bold text-black transition hover:bg-emerald-400"
            >
              Suggest seats in 3D
            </button>
            {recommendation && (
              <p className="mt-1.5 px-1 text-[10px] leading-snug text-emerald-300">
                {recommendation.reason}
              </p>
            )}
          </div>

          {focusedSeat && (
            <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.04] p-2">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-bold text-white">
                  Row {focusedSeat.row} · Seat {focusedSeat.number}
                </p>
                <span className="text-[10px] text-white/40">
                  {focusedSeat.tierLabel}
                </span>
              </div>
              <p className="text-[10px] text-white/45">
                {focusedSeat.category} · {CURRENCY}
                {focusedSeat.price}
              </p>
              <ScoreBar seat={focusedSeat} />
              {focusedSeat.id !== focusedId && (
                <button
                  onClick={() => setFocusedSeat(focusedSeat.id)}
                  className="mt-1.5 text-[10px] font-semibold text-[var(--brand)] hover:underline"
                >
                  Look from this seat
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ---------------- Bottom bar: trailer + checkout ---------------- */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3 pb-3 pt-10 sm:px-4">
        <div className="pointer-events-auto mx-auto flex max-w-5xl flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-black/60 p-2.5 backdrop-blur">
          {/* trailer */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={togglePlay}
              title={playing ? "Pause trailer" : "Play trailer"}
              className="grid h-8 w-8 place-items-center rounded-md bg-white/10 text-white transition hover:bg-white/20"
            >
              {playing ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              onClick={toggleMute}
              title={muted ? "Unmute" : "Mute"}
              className="grid h-8 w-8 place-items-center rounded-md bg-white/10 text-white transition hover:bg-white/20"
            >
              {muted ? (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M11 5 6 9H3v6h3l5 4z" />
                  <path d="m17 9 4 6M21 9l-4 6" />
                </svg>
              ) : (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M11 5 6 9H3v6h3l5 4z" />
                  <path d="M16 9a4 4 0 0 1 0 6" />
                </svg>
              )}
            </button>
            <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-white/35 sm:block">
              Trailer
            </span>
          </div>

          <div className="mx-1 hidden h-8 w-px bg-white/10 sm:block" />

          {/* selection */}
          <div className="min-w-0 flex-1">
            {summary.count === 0 ? (
              <p className="text-[11px] text-white/45">
                Click any available seat in 3D — or use{" "}
                <span className="text-white/75">Suggest seats</span>.
              </p>
            ) : (
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="truncate text-[11px] font-semibold text-white">
                  {summary.seats
                    .map((s) => `${s.row}-${s.number}`)
                    .join(", ")}
                </p>
                <span className="text-[10px] text-white/40">
                  avg quality {summary.avg}
                </span>
              </div>
            )}
          </div>

          {summary.count > 0 && (
            <>
              <div className="text-right">
                <p className="text-sm font-black text-white">
                  {CURRENCY}
                  {summary.subtotal}
                </p>
                <p className="text-[9px] text-white/40">
                  {summary.count} seat{summary.count > 1 ? "s" : ""}
                </p>
              </div>
              <button
                onClick={openBooking}
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
              >
                Proceed to Pay
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
