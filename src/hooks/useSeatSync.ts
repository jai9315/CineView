"use client";

import { useEffect } from "react";
import { useTheatreStore } from "@/store/useTheatreStore";
import { fetchSeats, broadcast } from "@/lib/seatApi";
import type { SeatStatus } from "@/types";

const CHANNEL = "cineview-seats";

/**
 * Keeps seat inventory in sync across browser tabs:
 *  - polls /api/seats every 2s (handles lock expiry + other clients),
 *  - listens on BroadcastChannel for instant local-tab updates.
 */
export function useSeatSync() {
  const setSeatsStatus = useTheatreStore((s) => s.setSeatsStatus);

  useEffect(() => {
    let cancelled = false;

    const apply = (statuses: Record<string, SeatStatus> | null) => {
      if (statuses && !cancelled) setSeatsStatus(statuses);
    };

    // Listen for instant updates from other tabs in this browser.
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e: MessageEvent<Record<string, SeatStatus>>) =>
        apply(e.data);
    }

    // Initial load + 2s polling.
    const poll = () => fetchSeats().then(apply);
    poll();
    const iv = setInterval(poll, 2000);

    return () => {
      cancelled = true;
      clearInterval(iv);
      channel?.close();
    };
  }, [setSeatsStatus]);
}

// Re-export so a single import site can also push updates.
export { broadcast };
