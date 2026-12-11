"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import SeatMatrix, { ScreenBar } from "./SeatMatrix";
import View3DOverlay from "./View3DOverlay";
import BookingModal from "@/components/BookingModal";
import { useSeatSync } from "@/hooks/useSeatSync";
import {
  MAX_SEATS,
  buildScreening,
  selectionSummary,
  useBookingStore,
} from "@/store/useBookingStore";
import { CURRENCY } from "@/data/vijayawadaData";
import type { Availability, Movie, Showtime } from "@/types";

interface Sibling {
  id: string;
  time: string;
  format: string;
  screenName: string;
  availability: Availability;
}

const AVAIL_DOT: Record<Availability, string> = {
  available: "bg-emerald-500",
  filling: "bg-amber-500",
  almostFull: "bg-rose-500",
};

export default function BookingScreen({
  showtime,
  movie,
  theatre,
  siblings,
}: {
  showtime: Showtime;
  movie: Pick<
    Movie,
    "id" | "title" | "certification" | "durationMins" | "poster"
  >;
  theatre: { id: string; name: string; area: string };
  siblings: Sibling[];
}) {
  const router = useRouter();
  const [open3D, setOpen3D] = useState(false);

  const loadScreening = useBookingStore((s) => s.loadScreening);
  const screening = useBookingStore((s) => s.screening);
  const selectedIds = useBookingStore((s) => s.selectedSeatIds);
  const toggleSeat = useBookingStore((s) => s.toggleSeat);
  const clearSelection = useBookingStore((s) => s.clearSelection);
  const hoveredId = useBookingStore((s) => s.hoveredSeatId);
  const setHovered = useBookingStore((s) => s.setHovered);

  // Bind the store to this showtime. `loadScreening` is idempotent, so a
  // client-side hop between two showtimes of the same film re-binds cleanly.
  useEffect(() => {
    loadScreening(showtime.id);
  }, [loadScreening, showtime.id]);

  useSeatSync();

  /**
   * The store is only populated after the effect above, but the seat matrix
   * must be part of the server HTML (and identical on the client's first
   * paint, or React hydration complains). `buildScreening` is a pure function
   * of the showtime, so both environments derive exactly the same seats; the
   * store simply takes over once it is bound, bringing live locks with it.
   */
  const derived = useMemo(
    () => (screening?.showtime.id === showtime.id ? null : buildScreening(showtime.id)),
    [screening?.showtime.id, showtime.id]
  );
  const active = derived ?? screening;

  const layout = active?.layout;
  const seats = active?.seats ?? [];

  const summary = useMemo(
    () => selectionSummary(seats, selectedIds),
    [seats, selectedIds]
  );

  // Tier headers shown above the map, back tier first (as District does).
  const tierHeaders = useMemo(() => active?.grid.tiers ?? [], [active]);

  const hovered = seats.find((s) => s.id === hoveredId) ?? null;

  // Availability of this exact show, for the "seats left" hint.
  const left = seats.filter(
    (s) => s.status === "available" && !selectedIds.includes(s.id)
  ).length;

  return (
    <div className="seatmap-light mx-auto max-w-5xl px-3 pb-40 pt-3 sm:px-5">
      {/* ---------------- Header ---------------- */}
      <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-3">
        <div className="min-w-0">
          <Link
            href={`/movie/${movie.id}`}
            className="mb-1 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-900"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            {theatre.name}
          </Link>
          <h1 className="truncate text-lg font-black tracking-tight text-neutral-900">
            {movie.title}
          </h1>
          <p className="mt-0.5 truncate text-[11px] text-neutral-500">
            {movie.certification} · {Math.floor(movie.durationMins / 60)}h{" "}
            {movie.durationMins % 60}m · {showtime.language} ·{" "}
            {showtime.screenName}
          </p>
        </div>

        <button
          onClick={() => setOpen3D(true)}
          className="shrink-0 rounded-lg bg-[#0f1115] px-3 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-neutral-800"
        >
          View in 3D →
        </button>
      </div>

      {/* ---------------- Showtime switcher ---------------- */}
      <div className="mt-3">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
          {showtime.dateKey} · {showtime.format}
        </p>
        <div className="scrollbar-thin flex gap-1.5 overflow-x-auto pb-1">
          {siblings.map((s) => {
            const active = s.id === showtime.id;
            return (
              <button
                key={s.id}
                onClick={() => !active && router.push(`/book/${s.id}`)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${AVAIL_DOT[s.availability]}`}
                />
                {s.time}
                <span
                  className={`text-[9px] font-medium ${
                    active ? "text-white/55" : "text-neutral-400"
                  }`}
                >
                  {s.format}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------------- Price tiers ---------------- */}
      <div className="mt-4 flex flex-wrap gap-2">
        {tierHeaders.map((t) => {
          const price = t.price;
          return (
            <div
              key={t.id}
              className="flex items-center gap-2 rounded-md border border-neutral-200 bg-white px-2.5 py-1"
            >
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: t.color }}
              />
              <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                {t.label} :
              </span>
              <span className="text-xs font-black text-neutral-900">
                {CURRENCY}
                {price}
              </span>
            </div>
          );
        })}
      </div>

      {/* ---------------- The map ---------------- */}
      <div className="mt-5 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm sm:p-5">
        <ScreenBar label="Screen this way" />

        <div className="mt-4">
          {layout ? (
            <SeatMatrix
              layout={layout}
              selectedIds={selectedIds}
              onToggle={toggleSeat}
              onHover={setHovered}
            />
          ) : (
            <div className="grid h-64 place-items-center text-sm text-neutral-400">
              Loading the seat layout…
            </div>
          )}
        </div>

        {/* legend + hover readout */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-medium text-neutral-500">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-[2px] border border-neutral-300 bg-white" />
              Available
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-[2px] bg-neutral-200" />
              Occupied
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-[2px] bg-emerald-500" />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-[2px] border border-amber-300 bg-amber-100" />
              Locked
            </span>
          </div>

          <div className="text-[10px] font-medium text-neutral-500">
            {hovered ? (
              <span>
                Row <b className="text-neutral-900">{hovered.row}</b> · Seat{" "}
                <b className="text-neutral-900">{hovered.number}</b> ·{" "}
                {hovered.tierLabel} · {CURRENCY}
                {hovered.price}
                {hovered.status === "booked" && " · Occupied"}
              </span>
            ) : (
              <span>{left} seats available · max {MAX_SEATS} per booking</span>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-center text-[10px] text-neutral-400">
        Seats marked × are already booked. The 3D hall is rebuilt from this exact
        layout — empty cells stay walkways.
      </p>

      {/* ---------------- Floating 3D CTA ---------------- */}
      <button
        onClick={() => setOpen3D(true)}
        className="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full bg-[var(--brand)] px-4 py-3 text-xs font-black text-white shadow-xl shadow-red-900/25 transition hover:brightness-110 sm:bottom-28 sm:right-6"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M12 3 3 8v8l9 5 9-5V8z" />
          <path d="m3 8 9 5 9-5M12 13v8" />
        </svg>
        View in 3D
      </button>

      {/* ---------------- Checkout bar ---------------- */}
      {summary.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2.5 sm:px-5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-neutral-900">
                {summary.seats.map((s) => `${s.row}-${s.number}`).join(", ")}
              </p>
              <p className="text-[10px] text-neutral-500">
                {summary.count} seat{summary.count > 1 ? "s" : ""} · quality{" "}
                {summary.avg}/100
              </p>
            </div>
            <button
              onClick={clearSelection}
              className="shrink-0 rounded-md border border-neutral-300 px-2.5 py-1.5 text-[11px] font-semibold text-neutral-600 hover:bg-neutral-50"
            >
              Clear
            </button>
            <button
              onClick={() => setOpen3D(true)}
              className="hidden shrink-0 rounded-md border border-neutral-900 px-2.5 py-1.5 text-[11px] font-bold text-neutral-900 hover:bg-neutral-100 sm:block"
            >
              View in 3D
            </button>
            <div className="text-right">
              <p className="text-sm font-black text-neutral-900">
                {CURRENCY}
                {summary.subtotal}
              </p>
              <p className="text-[9px] text-neutral-500">incl. taxes</p>
            </div>
            <button
              onClick={() => {
                void useBookingStore.getState().openBooking();
              }}
              className="shrink-0 rounded-md bg-[var(--brand)] px-3 py-2 text-[11px] font-bold text-white hover:brightness-110"
            >
              Proceed to Pay
            </button>
          </div>
        </div>
      )}

      <View3DOverlay open={open3D} onClose={() => setOpen3D(false)} />
      <BookingModal />
    </div>
  );
}
