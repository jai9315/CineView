import type { SeatStatus } from "@/types";

export type SeatAction = "lock" | "unlock" | "book";

const CHANNEL = "cineview-seats";

/** Post a mutation to /api/seats and broadcast the new snapshot to other tabs. */
export async function postSeats(
  action: SeatAction,
  ids: string[]
): Promise<Record<string, SeatStatus>> {
  const res = await fetch("/api/seats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ids }),
  });
  const json = (await res.json()) as { seats: Record<string, SeatStatus> };
  broadcast(json.seats);
  return json.seats;
}

/** Instantly push a status snapshot to other tabs in the same browser. */
export function broadcast(statuses: Record<string, SeatStatus>) {
  if (typeof BroadcastChannel === "undefined") return;
  const ch = new BroadcastChannel(CHANNEL);
  ch.postMessage(statuses);
  // close on next tick so the message is flushed
  setTimeout(() => ch.close(), 0);
}

/** Poll the server for the latest snapshot (used on an interval + on mount). */
export async function fetchSeats(): Promise<Record<string, SeatStatus> | null> {
  try {
    const res = await fetch("/api/seats", { cache: "no-store" });
    const json = (await res.json()) as { seats: Record<string, SeatStatus> };
    return json.seats;
  } catch {
    return null;
  }
}
