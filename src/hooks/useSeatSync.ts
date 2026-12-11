"use client";

import { useEffect } from "react";
import { useBookingStore } from "@/store/useBookingStore";
import { fetchSeats, broadcast } from "@/lib/seatApi";
import type { SeatStatus } from "@/types";

/**
 * Keeps the active showtime's inventory in sync across browser tabs:
 *  - polls /api/seats for the current showtime every 2.5s,
 *  - listens on a per-showtime BroadcastChannel for instant local updates,
 *  - re-binds whenever the user opens a different show or screening.
 */
export function useSeatSync() {
  const setSeatsStatus = useBookingStore((s) => s.setSeatsStatus);
  const showtimeId = useBookingStore((s) => s.showtimeId);

  useEffect(() => {
    if (!showtimeId) return;
    let cancelled = false;

    const apply = (statuses: Record<string, SeatStatus> | null) => {
      if (statuses && !cancelled) setSeatsStatus(statuses);
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(`cineview-seats:${showtimeId}`);
      channel.onmessage = (
        e: MessageEvent<{ showtimeId: string; statuses: Record<string, SeatStatus> }>
      ) => {
        if (e.data?.showtimeId === showtimeId) apply(e.data.statuses);
      };
    }

    const poll = () => fetchSeats(showtimeId).then(apply);
    poll();
    const iv = setInterval(poll, 2500);

    return () => {
      cancelled = true;
      clearInterval(iv);
      channel?.close();
    };
  }, [setSeatsStatus, showtimeId]);
}

export { broadcast };
