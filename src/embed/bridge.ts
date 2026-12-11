import type { SeatStatus } from "@/types";

/**
 * ---------------------------------------------------------------------------
 * CineView 3D — bridge protocol
 * ---------------------------------------------------------------------------
 * The Chrome extension scrapes a live seat map (e.g. district.in) and posts it
 * into the `/embed` route. This file is the single contract shared by all three
 * parties, so it lives in the app rather than only in the extension folder:
 *
 *   content script  ──CINEVIEW_LOAD_LAYOUT──▶  /embed (this app)
 *   /embed          ──CINEVIEW_SEATS_CHANGED─▶  content script
 *   content script  ◀──apply to the real DOM──
 *
 * Everything crossing the boundary is plain JSON — no class instances, no
 * functions — because `postMessage` structured-clones the payload and the
 * extension's injector may run in a different world.
 * ---------------------------------------------------------------------------
 */

export const MSG_LOAD_LAYOUT = "CINEVIEW_LOAD_LAYOUT";
export const MSG_SEATS_CHANGED = "CINEVIEW_SEATS_CHANGED";
export const MSG_READY = "CINEVIEW_EMBED_READY";

/** Horizontal position of the screen on the source page's seat map. */
export type ScreenPosition = "bottom" | "top";

export interface EmbedTier {
  name: string;
  price: number;
  rowLabels: string[];
}

export interface EmbedSeat {
  /** e.g. `"F-10"`. */
  id: string;
  /** Printed seat number, e.g. `"10"`. */
  label: string;
  /** 0-based grid column — preserves exact gaps and aisles. */
  colIndex: number;
  status: SeatStatus;
  /** Opaque key used to find the real DOM node on the host page. */
  domKey: string;
}

export interface EmbedRow {
  rowLabel: string;
  /** Physical order from the front row (closest to the screen) to the back. */
  rowIndex: number;
  hasCrossAisleBefore: boolean;
  tierName: string;
  price: number;
  seats: EmbedSeat[];
}

export interface EmbedLayoutPayload {
  movieTitle: string;
  /** e.g. `"17 Dec, 08:10 AM at Capital Cinemas Trendset Mall, Vijayawada"`. */
  theatreInfo: string;
  screenPosition: ScreenPosition;
  tiers: EmbedTier[];
  rows: EmbedRow[];
  /** Optional: the host page's URL, for diagnostics. */
  sourceUrl?: string;
  /** Optional: printed screen name, used in the 3D header. */
  screenName?: string;
}

export interface LoadLayoutMessage {
  type: typeof MSG_LOAD_LAYOUT;
  payload: EmbedLayoutPayload;
}

/** Sent back to the host page whenever the user's selection changes in 3D. */
export interface SeatsChangedMessage {
  type: typeof MSG_SEATS_CHANGED;
  payload: {
    selected: { seatId: string; domKey: string }[];
    deselected: { seatId: string; domKey: string }[];
  };
}

export interface ReadyMessage {
  type: typeof MSG_READY;
}

export type BridgeMessage =
  | LoadLayoutMessage
  | SeatsChangedMessage
  | ReadyMessage;

/** Runtime guard — the payload comes from a content script, so verify it. */
export function isLoadLayoutMessage(data: unknown): data is LoadLayoutMessage {
  if (!data || typeof data !== "object") return false;
  const m = data as Record<string, unknown>;
  if (m.type !== MSG_LOAD_LAYOUT) return false;
  const p = m.payload as Record<string, unknown> | undefined;
  if (!p || typeof p !== "object") return false;
  return (
    typeof p.movieTitle === "string" &&
    typeof p.theatreInfo === "string" &&
    Array.isArray(p.rows) &&
    Array.isArray(p.tiers) &&
    (p.screenPosition === "bottom" || p.screenPosition === "top")
  );
}
