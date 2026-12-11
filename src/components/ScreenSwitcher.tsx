"use client";

import { useTheatreStore } from "@/store/useTheatreStore";
import { SCREEN_ORDER, getPreset } from "@/config/theatreConfig";

/**
 * Auditorium switcher. Available in the 2D panel and the in-scene top bar so
 * the user can hop between IMAX / Atmos / Luxe without losing their flow.
 */
export function ScreenSwitcher({ compact = false }: { compact?: boolean }) {
  const screenId = useTheatreStore((s) => s.screenId);
  const setScreen = useTheatreStore((s) => s.setScreen);

  return (
    <div
      className={`flex gap-1 rounded-full border border-cinema-border bg-cinema-panel/80 p-1 backdrop-blur ${
        compact ? "" : "w-full"
      }`}
      role="tablist"
      aria-label="Auditorium"
    >
      {SCREEN_ORDER.map((id) => {
        const p = getPreset(id);
        const active = id === screenId;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            title={`${p.name} — ${p.label}. ${p.blurb}`}
            onClick={() => setScreen(id)}
            className={`flex-1 rounded-full px-2.5 py-1.5 text-left transition ${
              active
                ? "bg-cinema-accent text-cinema-bg"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className="block text-[9px] font-bold uppercase tracking-wider opacity-80">
              {p.badge}
            </span>
            <span className="block whitespace-nowrap text-[11px] font-semibold leading-tight">
              {compact ? p.badge : p.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default ScreenSwitcher;
