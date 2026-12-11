"use client";

import { useMemo } from "react";
import { useBookingStore, selectionSummary } from "@/store/useBookingStore";
import { CURRENCY } from "@/data/vijayawadaData";

/** Decorative, deterministic SVG "QR" built from the ticket id. */
function QrSvg({ value, size = 140 }: { value: string; size?: number }) {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let seed = h >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const grid: boolean[][] = Array.from({ length: N }, () =>
      Array.from({ length: N }, () => rand() > 0.5)
    );
    const finder = (ox: number, oy: number) => {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const edge = x === 0 || x === 6 || y === 0 || y === 6;
          const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[oy + y][ox + x] = edge || core;
        }
      }
    };
    finder(0, 0);
    finder(N - 7, 0);
    finder(0, N - 7);
    return grid;
  }, [value]);

  const cell = size / N;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#ffffff" />
      {cells.flatMap((row, y) =>
        row.map((on, x) =>
          on ? (
            <rect
              key={`${x}-${y}`}
              x={x * cell}
              y={y * cell}
              width={cell}
              height={cell}
              fill="#0b0f1a"
            />
          ) : null
        )
      )}
    </svg>
  );
}

export default function BookingModal() {
  const booking = useBookingStore((s) => s.booking);
  const openBooking = useBookingStore((s) => s.openBooking);
  const cancelBooking = useBookingStore((s) => s.cancelBooking);
  const confirmBooking = useBookingStore((s) => s.confirmBooking);
  const dismissBooking = useBookingStore((s) => s.dismissBooking);

  if (booking.phase === "idle") return null;

  const ticket = booking.ticket;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-cinema-border bg-cinema-panel p-5 shadow-2xl">
        {booking.phase === "locking" && (
          <div className="py-10 text-center text-cinema-muted">
            <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-cinema-accent border-t-transparent" />
            Locking your seats…
          </div>
        )}

        {booking.phase === "modal" && ticket === null && (
          <ModalBody
            onConfirm={confirmBooking}
            onCancel={cancelBooking}
          />
        )}

        {booking.phase === "confirmed" && ticket && (
          <TicketCard ticket={ticket} onDone={dismissBooking} />
        )}
      </div>
    </div>
  );
}

function ModalBody({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const screening = useBookingStore((s) => s.screening);
  const selectedIds = useBookingStore((s) => s.selectedSeatIds);
  const showtime = screening?.showtime;
  const summary = useMemo(
    () => selectionSummary(screening?.seats ?? [], selectedIds),
    [screening, selectedIds]
  );

  return (
    <>
      <div className="mb-4 text-center">
        <div className="text-lg font-bold text-white">Confirm Booking</div>
        <div className="text-[11px] text-cinema-muted">
          {showtime
            ? `${showtime.screenName} · ${showtime.format} · ${showtime.time}`
            : "Seats will be held for 3 minutes"}
        </div>
        {showtime && (
          <div className="mt-1 text-[10px] text-cinema-muted">
            Seats will be held for 3 minutes
          </div>
        )}
      </div>
      <div className="mb-3 flex flex-wrap justify-center gap-1.5">
        {summary.seats.map((s) => (
          <span
            key={s.id}
            className="rounded-md bg-cinema-panel2 px-2 py-1 text-[11px] font-semibold text-slate-100"
          >
            {s.row}-{s.number}
            <span className="ml-1 text-[9px] font-normal text-cinema-muted">
              {CURRENCY}
              {s.price}
            </span>
          </span>
        ))}
      </div>
      <div className="mb-4 flex items-center justify-between rounded-lg bg-cinema-panel2 px-3 py-2">
        <span className="text-[11px] uppercase tracking-wider text-cinema-muted">
          Total
        </span>
        <span className="text-xl font-bold text-cinema-gold">
          {CURRENCY}
          {summary.subtotal}
        </span>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 rounded-lg border border-cinema-border px-3 py-2.5 text-sm font-semibold text-slate-300 hover:text-white"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 rounded-lg bg-cinema-accent px-3 py-2.5 text-sm font-semibold text-cinema-bg shadow-glow transition hover:brightness-110"
        >
          Confirm & Pay
        </button>
      </div>
    </>
  );
}

function TicketCard({
  ticket,
  onDone,
}: {
  ticket: import("@/types").TicketData;
  onDone: () => void;
}) {
  return (
    <>
      <div className="mb-3 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-emerald-400">
          Booking Confirmed
        </div>
        <div className="mt-1 text-lg font-bold text-white">{ticket.movie}</div>
      </div>

      <div className="rounded-xl border border-dashed border-cinema-border bg-cinema-panel2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 text-[11px] text-cinema-muted">
            <div>
              <span className="block uppercase tracking-wider">Theatre</span>
              <span className="text-slate-100">{ticket.theatre}</span>
            </div>
            <div>
              <span className="block uppercase tracking-wider">Format</span>
              <span className="text-slate-100">{ticket.format}</span>
            </div>
            <div>
              <span className="block uppercase tracking-wider">Screen</span>
              <span className="text-slate-100">{ticket.screen}</span>
            </div>
            <div>
              <span className="block uppercase tracking-wider">Show</span>
              <span className="text-slate-100">
                {ticket.date} · {ticket.showtime}
              </span>
            </div>
            {ticket.tiers.length > 0 && (
              <div>
                <span className="block uppercase tracking-wider">Class</span>
                <span className="text-slate-100">{ticket.tiers.join(" · ")}</span>
              </div>
            )}
            <div>
              <span className="block uppercase tracking-wider">Seats</span>
              <span className="font-semibold text-cinema-accent">
                {ticket.seats.join(", ")}
              </span>
            </div>
          </div>
          <QrSvg value={ticket.id} />
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-cinema-border pt-3">
          <span className="text-[11px] uppercase tracking-wider text-cinema-muted">
            Total Paid
          </span>
          <span className="text-xl font-bold text-cinema-gold">
            {ticket.currency}
            {ticket.subtotal}
          </span>
        </div>
        <div className="mt-2 text-[10px] text-cinema-muted">
          Ticket ID: {ticket.id}
        </div>
      </div>

      <button
        onClick={onDone}
        className="mt-4 w-full rounded-lg bg-cinema-accent px-3 py-2.5 text-sm font-semibold text-cinema-bg shadow-glow transition hover:brightness-110"
      >
        Done
      </button>
    </>
  );
}
