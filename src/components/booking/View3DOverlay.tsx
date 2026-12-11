"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import HUD from "@/components/HUD";
import { useBookingStore } from "@/store/useBookingStore";

// R3F cannot be server-rendered; the canvas is client-only.
const SceneCanvas = dynamic(() => import("@/components/SceneCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center text-sm text-white/50">
      Building the auditorium…
    </div>
  ),
});

/**
 * Full-screen 3D view. It renders whatever the store currently holds, so the
 * hall is always the exact matrix + live occupancy of the screening the user
 * opened — never a generic room. Closing it returns to the 2D map with the
 * selection intact, because both views read the same store.
 */
export default function View3DOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const movieTitle = useBookingStore((s) => {
    const id = s.screening?.showtime.movieId;
    return id ?? null;
  });
  const screenName = useBookingStore((s) => s.screening?.showtime.screenName);
  const format = useBookingStore((s) => s.screening?.showtime.format);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#05070c]">
      <div className="absolute inset-0">
        <SceneCanvas />
      </div>

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent p-3 sm:p-4">
        <div className="pointer-events-auto min-w-0">
          <p className="truncate text-sm font-bold text-white">
            {screenName ?? "Auditorium"}
          </p>
          <p className="truncate text-[11px] text-white/50">
            {format} · live 3D from the 2D map
          </p>
          {movieTitle && (
            <p className="mt-0.5 truncate text-[10px] text-white/35">
              3D view · seat selection synced
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="pointer-events-auto shrink-0 rounded-lg border border-white/20 bg-black/50 px-3 py-2 text-xs font-bold text-white backdrop-blur transition hover:bg-white/10"
        >
          ← Back to 2D Map
        </button>
      </div>

      <HUD />
    </div>
  );
}
