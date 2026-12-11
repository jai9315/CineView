"use client";

import { useMemo } from "react";
import { useTheatreStore, selectionSummary } from "@/store/useTheatreStore";
import { scoreSeat } from "@/utils/seatScoring";
import { CURRENCY, getPreset, presetSeatCount } from "@/config/theatreConfig";
import { compareSeatAcrossScreens } from "@/utils/compareScreens";
import { ScreenSwitcher } from "./ScreenSwitcher";
import type { CameraMode, RecommendMode, ScreenComparison } from "@/types";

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

export default function HUD() {
  const mode = useTheatreStore((s) => s.cameraMode);
  const setMode = useTheatreStore((s) => s.setCameraMode);
  const seats = useTheatreStore((s) => s.seats);
  const preset = useTheatreStore((s) => s.preset);
  const screenId = useTheatreStore((s) => s.screenId);
  const selectedIds = useTheatreStore((s) => s.selectedSeatIds);
  const focusedId = useTheatreStore((s) => s.focusedSeatId);
  const setFocusedSeat = useTheatreStore((s) => s.setFocusedSeat);
  const recommendMode = useTheatreStore((s) => s.recommendMode);
  const setRecommendMode = useTheatreStore((s) => s.setRecommendMode);
  const recommend = useTheatreStore((s) => s.recommend);
  const recommendation = useTheatreStore((s) => s.recommendation);
  const openBooking = useTheatreStore((s) => s.openBooking);
  const playing = useTheatreStore((s) => s.trailerPlaying);
  const muted = useTheatreStore((s) => s.trailerMuted);
  const togglePlay = useTheatreStore((s) => s.toggleTrailerPlay);
  const toggleMute = useTheatreStore((s) => s.toggleTrailerMute);
  const compareOpen = useTheatreStore((s) => s.compareOpen);
  const toggleCompare = useTheatreStore((s) => s.toggleCompare);

  const summary = selectionSummary(seats, selectedIds, preset);
  const focusedSeat =
    seats.find((s) => s.id === focusedId) ??
    seats.find((s) => selectedIds.includes(s.id)) ??
    null;
  const breakdown = useMemo(
    () => (focusedSeat ? scoreSeat(focusedSeat, seats, preset) : null),
    [focusedSeat, seats, preset]
  );

  const comparison = useMemo<ScreenComparison[] | null>(() => {
    if (!compareOpen) return null;
    return compareSeatAcrossScreens(focusedSeat, screenId, seats);
  }, [compareOpen, focusedSeat, screenId, seats]);

  const glideTo = (id: string) => {
    setFocusedSeat(id);
    setMode("firstPerson");
  };

  return (
    <>
      {/* Top bar: auditorium switcher + camera modes + compare toggle */}
      <div className="pointer-events-auto absolute left-4 right-[300px] top-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="min-w-0 flex-1 basis-[290px] max-w-[340px]">
            <ScreenSwitcher />
          </div>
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
          <button
            onClick={toggleCompare}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              compareOpen
                ? "border-cinema-gold bg-cinema-gold/20 text-cinema-gold"
                : "border-cinema-border bg-cinema-panel/80 text-slate-300 backdrop-blur hover:text-white"
            }`}
            aria-pressed={compareOpen}
          >
            ⇄ Compare Screens
          </button>
        </div>
      </div>

      {/* Selection / seat-switcher bar */}
      {selectedIds.length > 0 && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 -translate-x-1/2">
          <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-2 rounded-full border border-cinema-border bg-cinema-panel/85 px-2 py-1.5 backdrop-blur">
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

      {/* Seat Quality + recommender card */}
      <div className="pointer-events-auto absolute right-4 top-4 max-h-[calc(100vh-2rem)] w-[272px] overflow-y-auto rounded-xl border border-cinema-border bg-cinema-panel/85 p-4 backdrop-blur">
        {focusedSeat && breakdown ? (
          <>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">
                  Seat {focusedSeat.id}
                </div>
                <div className="text-[11px] text-cinema-muted">
                  {focusedSeat.category} · {preset.badge}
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
              <Bar
                label="Field of View"
                value={`${breakdown.fov}°`}
                pct={Math.min(100, (breakdown.fov / 55) * 100)}
              />
              <Bar
                label="Neck Tilt"
                value={`${breakdown.neckTilt}°`}
                pct={Math.max(0, 100 - Math.abs(breakdown.neckTilt) * 2)}
              />
              <Bar
                label="Center Align"
                value={`${breakdown.offAxis}°`}
                pct={Math.max(0, 100 - breakdown.offAxis * 3)}
              />
              <div className="flex items-center justify-between">
                <span className="text-cinema-muted">Screen Distance</span>
                <span className="font-semibold text-slate-200">
                  {breakdown.distance} m
                </span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-cinema-muted">Sightline</span>
                <span
                  className={
                    breakdown.obstructed
                      ? "font-semibold text-red-400"
                      : "font-semibold text-emerald-400"
                  }
                >
                  {breakdown.obstructed ? "Obstructed" : "Clear"}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="py-1">
            <div className="text-[9px] uppercase tracking-[0.25em] text-cinema-muted">
              Seat Quality
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              {preset.name} · {preset.label}
            </div>
            <div className="mt-0.5 text-[11px] text-cinema-muted">
              {presetSeatCount(preset)} seats · {preset.rows.length} rows
            </div>
            <div className="mt-2 rounded-lg bg-cinema-panel2 p-2 text-[10px] leading-relaxed text-cinema-muted">
              Pick a seat to see its live SMPTE/THX geometry score, or let the
              recommender choose for you.
            </div>
          </div>
        )}

        {/* Preference presets */}
        <div className="mt-3">
          <div className="mb-1.5 text-[9px] uppercase tracking-[0.2em] text-cinema-muted">
            Preference
          </div>
          <div className="grid grid-cols-2 gap-1">
            {PREFERENCES.map((p) => (
              <button
                key={p.id}
                onClick={() => setRecommendMode(p.id)}
                title={p.hint}
                className={`rounded-md px-2 py-1.5 text-[10px] font-semibold transition ${
                  recommendMode === p.id
                    ? "bg-cinema-gold/20 text-cinema-gold ring-1 ring-cinema-gold/50"
                    : "bg-cinema-panel2 text-slate-300 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={recommend}
          className="mt-2 w-full rounded-lg border border-cinema-gold/40 bg-cinema-gold/10 px-3 py-2 text-xs font-semibold text-cinema-gold transition hover:bg-cinema-gold/20"
        >
          ★ Recommend
        </button>

        {recommendation && (
          <div className="mt-2 rounded-md bg-cinema-panel2 px-2 py-1.5 text-[10px] leading-snug text-slate-300">
            <span className="font-semibold text-cinema-gold">Picked </span>
            {recommendation.reason}
          </div>
        )}

        <button
          onClick={toggleCompare}
          className="mt-2 w-full rounded-lg border border-cinema-border px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:text-white"
        >
          ⇄ Compare Screens
        </button>
      </div>

      {/* Compare Screens drawer */}
      {compareOpen && comparison && (
        <CompareDrawer
          data={comparison}
          onClose={toggleCompare}
          onSwitch={(id) => useTheatreStore.getState().setScreen(id)}
        />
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
      <div className="pointer-events-none absolute bottom-4 left-4 max-w-[40%] text-[11px] text-cinema-muted">
        {mode === "firstPerson" ? (
          <span>Drag to look around · switch seats to glide</span>
        ) : (
          <span>Drag to orbit the auditorium</span>
        )}
      </div>
    </>
  );
}

function CompareDrawer({
  data,
  onClose,
  onSwitch,
}: {
  data: ScreenComparison[];
  onClose: () => void;
  onSwitch: (id: ScreenComparison["screenId"]) => void;
}) {
  const metrics: {
    key: keyof Pick<
      ScreenComparison,
      "fov" | "neckTilt" | "distance" | "offAxis"
    >;
    label: string;
    unit: string;
  }[] = [
    { key: "fov", label: "FOV", unit: "°" },
    { key: "neckTilt", label: "Neck tilt", unit: "°" },
    { key: "distance", label: "Distance", unit: " m" },
    { key: "offAxis", label: "Off-axis", unit: "°" },
  ];

  return (
    <div className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(780px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2">
      <div className="rounded-2xl border border-cinema-border bg-cinema-panel/95 p-4 shadow-2xl backdrop-blur">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-cinema-gold">
              Compare Screens
            </div>
            <div className="text-[11px] text-cinema-muted">
              Your seat position, mapped across every auditorium
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/20 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {data.map((c) => (
            <div
              key={c.screenId}
              className={`rounded-xl border p-3 ${
                c.current
                  ? "border-cinema-accent/70 bg-cinema-accent/10"
                  : "border-cinema-border bg-cinema-panel2"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-cinema-muted">
                    {getPreset(c.screenId).badge}
                  </div>
                  <div className="text-sm font-bold text-white">
                    {c.screenName}
                  </div>
                  <div className="text-[10px] text-cinema-muted">
                    {getPreset(c.screenId).label}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className="text-2xl font-black leading-none"
                    style={{ color: scoreColor(c.score) }}
                  >
                    {c.score}
                  </div>
                  <div className="text-[8px] uppercase tracking-wider text-cinema-muted">
                    Quality
                  </div>
                </div>
              </div>

              <div className="mt-2 rounded-md bg-black/20 px-2 py-1 text-[10px] text-slate-300">
                Seat <span className="font-semibold text-white">{c.seatId}</span>
                <span className="text-cinema-muted"> · {c.category}</span>
              </div>

              <div className="mt-2 space-y-1">
                {metrics.map((m) => (
                  <div
                    key={m.key}
                    className="flex items-center justify-between text-[10px]"
                  >
                    <span className="text-cinema-muted">{m.label}</span>
                    <span className="font-semibold text-slate-100">
                      {c[m.key]}
                      {m.unit}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-cinema-muted">Sightline</span>
                  <span
                    className={
                      c.obstructed
                        ? "font-semibold text-red-400"
                        : "font-semibold text-emerald-400"
                    }
                  >
                    {c.obstructed ? "Blocked" : "Clear"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-1 text-[11px]">
                  <span className="text-cinema-muted">Price</span>
                  <span className="font-bold text-cinema-gold">
                    {CURRENCY}
                    {c.price}
                  </span>
                </div>
              </div>

              <button
                onClick={() => onSwitch(c.screenId)}
                disabled={c.current}
                className={`mt-2 w-full rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  c.current
                    ? "cursor-default bg-white/5 text-cinema-muted"
                    : "bg-cinema-accent text-cinema-bg hover:brightness-110"
                }`}
              >
                {c.current ? "You are here" : "Switch to this screen"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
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
