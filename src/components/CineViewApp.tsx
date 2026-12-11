"use client";

import dynamic from "next/dynamic";
import SeatMap2D from "./SeatMap2D";
import HUD from "./HUD";
import BookingModal from "./BookingModal";
import { useSeatSync } from "@/hooks/useSeatSync";

// The R3F canvas must be client-only (no SSR / window access).
const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-cinema-muted">
      Loading 3D auditorium…
    </div>
  ),
});

export default function CineViewApp() {
  useSeatSync();

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-cinema-bg text-slate-200">
      {/* 2D seat map panel */}
      <aside className="hidden w-[360px] shrink-0 border-r border-cinema-border lg:block">
        <SeatMap2D />
      </aside>

      {/* 3D stage */}
      <main className="relative flex-1">
        <SceneCanvas />
        <HUD />

        {/* Small brand tag */}
        <div className="pointer-events-none absolute left-4 top-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-cinema-accent/80">
          CineView&nbsp;3D
        </div>
      </main>

      {/* Booking flow overlay (modal + ticket) */}
      <BookingModal />
    </div>
  );
}
