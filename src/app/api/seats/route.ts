import { NextResponse } from "next/server";
import { buildSeats, DEFAULT_SCREEN_ID, SCREEN_ORDER } from "@/config/theatreConfig";
import type { ScreenId, SeatStatus } from "@/types";

/**
 * Lightweight in-memory seat inventory, one map per auditorium.
 *
 * Statuses: "available" | "locked" | "booked".
 * Temporary locks auto-expire after LOCK_TTL so an abandoned checkout frees
 * the seats. State lives in the server process (fine for this prototype).
 */

const LOCK_TTL = 3 * 60 * 1000; // 3 minutes

type Entry = { status: SeatStatus; lockedAt?: number };
type Store = Map<string, Map<string, Entry>>;

let store: Store | null = null;

function isScreenId(v: unknown): v is ScreenId {
  return typeof v === "string" && (SCREEN_ORDER as string[]).includes(v);
}

function init(): Store {
  if (store) return store;
  store = new Map();
  for (const id of SCREEN_ORDER) {
    const m = new Map<string, Entry>();
    for (const s of buildSeats(id)) m.set(s.id, { status: s.status });
    store.set(id, m);
  }
  return store;
}

function getRoom(store: Store, screenId: ScreenId) {
  const m = store.get(screenId);
  if (m) return m;
  // Lazily materialise a room that wasn't initialised.
  const created = new Map<string, Entry>();
  for (const s of buildSeats(screenId)) created.set(s.id, { status: s.status });
  store.set(screenId, created);
  return created;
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

function screenFromUrl(req: Request): ScreenId {
  const url = new URL(req.url);
  const raw = url.searchParams.get("screen");
  return isScreenId(raw) ? raw : DEFAULT_SCREEN_ID;
}

export async function GET(req: Request) {
  const store = init();
  const screenId = screenFromUrl(req);
  const m = getRoom(store, screenId);
  expireLocks(m);
  return NextResponse.json(
    { screenId, seats: snapshot(m), serverTime: Date.now() },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const store = init();

  let body: { action?: string; ids?: unknown; screen?: unknown };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const screenId: ScreenId = isScreenId(body.screen)
    ? body.screen
    : DEFAULT_SCREEN_ID;
  const m = getRoom(store, screenId);
  expireLocks(m);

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
    { screenId, seats: snapshot(m) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
