"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HUD from "@/components/HUD";
import { useBookingStore } from "@/store/useBookingStore";
import { screeningFromPayload } from "@/embed/embedScreening";
import {
  isLoadLayoutMessage,
  MSG_READY,
  MSG_SEATS_CHANGED,
  type EmbedLayoutPayload,
  type SeatsChangedMessage,
} from "@/embed/bridge";

const SceneCanvas = dynamic(() => import("@/components/SceneCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center text-sm text-white/40">
      Preparing the auditorium…
    </div>
  ),
});

/**
 * ---------------------------------------------------------------------------
 * /embed — the surface the Chrome extension drops into the page
 * ---------------------------------------------------------------------------
 * Deliberately minimal: no site navbar, no movie catalogue, no routing. It
 * receives one seat map over `postMessage` and renders that hall in 3D.
 *
 * Handshake
 *   1. the iframe announces `CINEVIEW_EMBED_READY` (and repeats it on request,
 *      because the content script may attach after this frame loads);
 *   2. the host posts `CINEVIEW_LOAD_LAYOUT`;
 *   3. every selection change is mirrored back as `CINEVIEW_SEATS_CHANGED` so
 *      the page's real seat buttons can be clicked or released.
 *
 * A hand-built demo layout is loaded if nothing arrives, so the route can be
 * opened and inspected on its own during development.
 * ---------------------------------------------------------------------------
 */
export default function EmbedApp() {
  const [payload, setPayload] = useState<EmbedLayoutPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadScreeningObject = useBookingStore((s) => s.loadScreeningObject);
  const selectedIds = useBookingStore((s) => s.selectedSeatIds);
  const screening = useBookingStore((s) => s.screening);

  // Seats we last told the host about, so we can diff into add/remove events.
  const lastSent = useRef<Set<string>>(new Set());

  const apply = useCallback(
    (next: EmbedLayoutPayload) => {
      try {
        const screening = screeningFromPayload(next);
        if (screening.seats.length === 0) {
          setError("That seat map had no seats in it.");
          return;
        }
        setError(null);
        setPayload(next);
        loadScreeningObject(screening);
      } catch (e) {
        setError(
          e instanceof Error ? `Could not read the seat map: ${e.message}` : "Could not read the seat map."
        );
      }
    },
    [loadScreeningObject]
  );

  /* ---------------- message channel ---------------- */
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const data = e.data;
      if (!data || typeof data !== "object") return;
      const type = (data as { type?: unknown }).type;
      if (isLoadLayoutMessage(data)) {
        apply(data.payload);
        return;
      }
      // The host asking "are you there?" — answer so it can (re)send the map.
      if (type === "CINEVIEW_PING") {
        window.parent?.postMessage({ type: MSG_READY }, "*");
      }
    };
    window.addEventListener("message", onMessage);

    // Announce readiness to the parent *and* the top window: the extension may
    // mount this iframe inside a shadow root or a nested frame.
    const announce = () => {
      const msg = { type: MSG_READY };
      window.parent?.postMessage(msg, "*");
      if (window.top && window.top !== window.parent) {
        window.top.postMessage(msg, "*");
      }
    };
    announce();
    const retry = setTimeout(announce, 400);
    const retry2 = setTimeout(announce, 1200);

    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(retry);
      clearTimeout(retry2);
    };
  }, [apply]);

  /* ---------------- mirror selection back ---------------- */
  useEffect(() => {
    const domKeys = screening?.embed?.domKeys;
    if (!domKeys) return;
    const now = new Set(selectedIds);
    const prev = lastSent.current;

    const selected: { seatId: string; domKey: string }[] = [];
    const deselected: { seatId: string; domKey: string }[] = [];
    for (const id of now) {
      if (!prev.has(id)) {
        const key = domKeys.get(id);
        if (key) selected.push({ seatId: id, domKey: key });
      }
    }
    for (const id of prev) {
      if (!now.has(id)) {
        const key = domKeys.get(id);
        if (key) deselected.push({ seatId: id, domKey: key });
      }
    }
    lastSent.current = now;
    if (selected.length === 0 && deselected.length === 0) return;

    const msg: SeatsChangedMessage = {
      type: MSG_SEATS_CHANGED,
      payload: { selected, deselected },
    };
    window.parent?.postMessage(msg, "*");
    if (window.top && window.top !== window.parent) {
      window.top.postMessage(msg, "*");
    }
  }, [selectedIds, screening]);

  /* ---------------- dev fallback ---------------- */
  useEffect(() => {
    if (payload) return;
    const t = setTimeout(() => {
      if (payload) return;
      // Only auto-load the sample when nobody is driving us from a host page.
      if (window.parent === window) apply(DEMO_LAYOUT);
    }, 1500);
    return () => clearTimeout(t);
  }, [apply, payload]);

  const header = useMemo(() => {
    if (!payload) return null;
    return {
      title: payload.movieTitle,
      info: payload.theatreInfo,
    };
  }, [payload]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05070c] text-white">
      {screening ? (
        <>
          <div className="absolute inset-0">
            <SceneCanvas />
          </div>

          {/* Header — the host page's context, so the user keeps their bearings */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b from-black/75 to-transparent p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {header?.title ?? "Live seat map"}
              </p>
              <p className="truncate text-[11px] text-white/50">
                {header?.info}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
                3D preview · exact layout
              </p>
            </div>
            <span className="shrink-0 rounded-md border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold text-white/60">
              {screening.seats.length} seats
            </span>
          </div>

          <HUD />
        </>
      ) : (
        <div className="grid h-full place-items-center p-6 text-center">
          {error ? (
            <div>
              <p className="text-sm font-bold text-rose-300">{error}</p>
              <p className="mt-1 text-xs text-white/45">
                Waiting for a new seat map…
              </p>
            </div>
          ) : (
            <div>
              <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              <p className="text-sm text-white/60">
                Waiting for the seat map from the page…
              </p>
              <p className="mt-1 text-[11px] text-white/30">
                Send a <code>{`{ type: "CINEVIEW_LOAD_LAYOUT" }`}</code> message.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Development sample                                                 */
/* ------------------------------------------------------------------ */

/**
 * A hand-built map used only when the route is opened standalone. It mirrors the
 * shape a content script sends (asymmetric wings + cross-aisle) so the contract
 * is exercised without needing the extension installed.
 */
const DEMO_LAYOUT: EmbedLayoutPayload = (() => {
  const rows: EmbedLayoutPayload["rows"] = [];
  const rowDefs = ["AA", "A", "B", "C", "D", "E", "F", "G", "H", "J"];
  rowDefs.forEach((label, i) => {
    const isBack = i >= 7;
    const seats = [];
    // 3-seat left wing on the lower house, 6-seat on the back rows.
    const wing = isBack ? 6 : 3;
    const wingStart = isBack ? 0 : 3;
    for (let c = 0; c < wing; c++) {
      seats.push({
        id: `${label}-${c + 1}`,
        label: String(c + 1),
        colIndex: wingStart + c,
        status: (i * 7 + c) % 3 === 0 ? "booked" : "available",
        domKey: `demo-${label}-${c + 1}`,
      } as const);
    }
    for (let c = 0; c < 10; c++) {
      seats.push({
        id: `${label}-${wing + c + 1}`,
        label: String(wing + c + 1),
        colIndex: 9 + c,
        status: (i * 5 + c) % 4 === 0 ? "booked" : "available",
        domKey: `demo-${label}-${wing + c + 1}`,
      } as const);
    }
    rows.push({
      rowLabel: label,
      rowIndex: i,
      hasCrossAisleBefore: label === "E",
      tierName: isBack ? "Prime" : "Classic",
      price: isBack ? 300 : 200,
      seats,
    });
  });
  return {
    movieTitle: "Live seat map (sample)",
    theatreInfo: "17 Dec, 08:10 AM at Capital Cinemas Trendset Mall, Vijayawada",
    screenPosition: "bottom",
    screenName: "Demo screen",
    tiers: [
      { name: "Prime", price: 300, rowLabels: rowDefs.slice(7) },
      { name: "Classic", price: 200, rowLabels: rowDefs.slice(0, 7) },
    ],
    rows,
  };
})();
