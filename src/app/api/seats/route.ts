import { NextResponse } from "next/server";
import { buildSeats } from "@/config/theatreConfig";
import type { SeatStatus } from "@/types";

/**
 * Lightweight in-memory seat inventory.
 *
 * Statuses: "available" | "locked" | "booked".
 * Temporary locks auto-expire after LOCK_TTL so an abandoned checkout frees
 * the seats. State lives in the server process (fine for this prototype).
 */

const LOCK_TTL = 3 * 60 * 1000; // 3 minutes

type Entry = { status: SeatStatus; lockedAt?: number };

let store: Map<string, Entry> | null = null;

function init(): Map<string, Entry> {
  if (store) return store;
  const seats = buildSeats();
  store = new Map();
  for (const s of seats) store.set(s.id, { status: s.status });
  return store;
}

function expireLocks(m: Map<string, Entry>) {
  const now = Date.now();
  for (const [id, e] of m) {
    if (e.status === "locked" && e.lockedAt && now - e.lockedAt > LOCK_TTL) {
      m.set(id, { status: "available" });
    }
  }
}

function snapshot(m: Map<string, Entry>): Record<string, SeatStatus> {
  const out: Record<string, SeatStatus> = {};
  for (const [id, e] of m) out[id] = e.status;
  return out;
}

export async function GET() {
  const m = init();
  expireLocks(m);
  return NextResponse.json(
    { seats: snapshot(m), serverTime: Date.now() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const m = init();
  expireLocks(m);

  let body: { action?: string; ids?: unknown };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const action = body.action;
  const ids = Array.isArray(body.ids)
    ? (body.ids as unknown[]).filter((x): x is string => typeof x === "string")
    : [];

  if (action === "lock") {
    for (const id of ids) {
      const e = m.get(id);
      if (e && e.status === "available") {
        m.set(id, { status: "locked", lockedAt: Date.now() });
      }
    }
  } else if (action === "unlock") {
    for (const id of ids) {
      const e = m.get(id);
      if (e && e.status === "locked") m.set(id, { status: "available" });
    }
  } else if (action === "book") {
    for (const id of ids) {
      const e = m.get(id);
      if (e && (e.status === "available" || e.status === "locked")) {
        m.set(id, { status: "booked" });
      }
    }
  }

  return NextResponse.json(
    { seats: snapshot(m) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
