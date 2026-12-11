"use client";

import { useEffect } from "react";
import { useTheatreStore } from "@/store/useTheatreStore";
import { fetchSeats, broadcast } from "@/lib/seatApi";
import type { SeatStatus } from "@/types";

/**
 * Keeps the active auditorium's seat inventory in sync across browser tabs:
 *  - polls /api/seats for the current screen every 2s,
 *  - listens on a per-screen BroadcastChannel for instant local-tab updates,
 *  - re-binds and refetches whenever the user switches auditoriums.
 */
export function useSeatSync() {
  const setSeatsStatus = useTheatreStore((s) => s.setSeatsStatus);
  const screenId = useTheatreStore((s) => s.screenId);

  useEffect(() => {
    let cancelled = false;

    const apply = (statuses: Record<string, SeatStatus> | null) => {
      // Guard: a snapshot from the previous auditorium must not leak in.
      if (statuses && !cancelled) setSeatsStatus(statuses);
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(`cineview-seats:${screenId}`);
      channel.onmessage = (
        e: MessageEvent<{ screenId: string; statuses: Record<string, SeatStatus> }>
      ) => {
        if (e.data?.screenId === screenId) apply(e.data.statuses);
      };
    }

    const poll = () => fetchSeats(screenId).then(apply);
    poll();
    const iv = setInterval(poll, 2000);

    return () => {
      cancelled = true;
      clearInterval(iv);
      channel?.close();
    };
  }, [setSeatsStatus, screenId]);
}

// Re-export so a single import site can also push updates.
export { broadcast };
