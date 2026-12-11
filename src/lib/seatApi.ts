import type { ScreenId, SeatStatus } from "@/types";

export type SeatAction = "lock" | "unlock" | "book";

const CHANNEL = "cineview-seats";

function channelName(screenId: ScreenId) {
  return `${CHANNEL}:${screenId}`;
}

/** Post a mutation to /api/seats and broadcast the new snapshot to other tabs. */
export async function postSeats(
  action: SeatAction,
  screenId: ScreenId,
  ids: string[]
): Promise<Record<string, SeatStatus>> {
  const res = await fetch("/api/seats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, screen: screenId, ids }),
  });
  const json = (await res.json()) as { seats: Record<string, SeatStatus> };
  broadcast(screenId, json.seats);
  return json.seats;
}

/** Instantly push a status snapshot to other tabs in the same browser. */
export function broadcast(screenId: ScreenId, statuses: Record<string, SeatStatus>) {
  if (typeof BroadcastChannel === "undefined") return;
  const ch = new BroadcastChannel(channelName(screenId));
  ch.postMessage({ screenId, statuses });
  // close on next tick so the message is flushed
  setTimeout(() => ch.close(), 0);
}

/** Poll the server for the latest snapshot of one auditorium. */
export async function fetchSeats(
  screenId: ScreenId
): Promise<Record<string, SeatStatus> | null> {
  try {
    const res = await fetch(`/api/seats?screen=${screenId}`, {
      cache: "no-store",
    });
    const json = (await res.json()) as { seats: Record<string, SeatStatus> };
    return json.seats;
  } catch {
    return null;
  }
}
