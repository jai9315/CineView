"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DEFAULT_FILTERS,
  matchesFilters,
  showtimesFor,
  type Filters,
} from "@/data/vijayawadaData";
import type { Availability, BookingDate, Showtime } from "@/types";

interface TheatreMeta {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  amenities: string[];
}

const AVAIL_STYLE: Record<Availability, { label: string; cls: string }> = {
  available: {
    label: "Available",
    cls: "border-emerald-500/40 text-emerald-300",
  },
  filling: {
    label: "Filling fast",
    cls: "border-amber-500/45 text-amber-300",
  },
  almostFull: {
    label: "Almost full",
    cls: "border-rose-500/45 text-rose-300",
  },
};

function timeBand(time24: string) {
  return time24 < "12:00" ? "morning" : time24 < "17:00" ? "afternoon" : "evening";
}

function ShowPill({ show }: { show: Showtime }) {
  const a = AVAIL_STYLE[show.availability];
  return (
    <Link
      href={`/book/${show.id}`}
      className={`group flex flex-col items-center rounded-md border bg-white/[0.03] px-3 py-1.5 transition hover:bg-white/[0.1] ${a.cls}`}
    >
      <span className="text-[13px] font-bold leading-tight text-white">
        {show.time}
      </span>
      <span className="text-[9px] font-semibold uppercase tracking-wide opacity-90">
        {a.label}
      </span>
    </Link>
  );
}

export default function ShowtimeList({
  movieId,
  dates,
  theatres,
}: {
  movieId: string;
  dates: BookingDate[];
  theatres: TheatreMeta[];
}) {
  const [dateKey, setDateKey] = useState(dates[0].key);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  const grouped = useMemo(() => {
    const shows = showtimesFor(movieId, dateKey).filter((s) =>
      matchesFilters(s, filters)
    );
    return theatres
      .map((t) => ({
        theatre: t,
        shows: shows.filter((s) => s.theatreId === t.id),
      }))
      .filter((g) => g.shows.length > 0);
  }, [movieId, dateKey, filters, theatres]);

  const toggle = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((f) => ({
      ...f,
      [key]: f[key] === value ? DEFAULT_FILTERS[key] : value,
    }));

  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
      active
        ? "border-white/80 bg-white text-black"
        : "border-white/20 text-white/65 hover:border-white/40 hover:text-white"
    }`;

  return (
    <div className="mt-5">
      {/* ---------------- Date strip ---------------- */}
      <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {dates.map((d) => {
          const active = d.key === dateKey;
          return (
            <button
              key={d.key}
              onClick={() => setDateKey(d.key)}
              className={`flex min-w-[66px] shrink-0 flex-col items-center rounded-lg border px-3 py-2 transition ${
                active
                  ? "border-transparent bg-[var(--brand)] text-white"
                  : "border-white/12 bg-white/[0.03] text-white/70 hover:border-white/30"
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wide">
                {d.relative === d.weekday ? d.weekday : d.relative}
              </span>
              <span className="text-lg font-black leading-tight">{d.day}</span>
              <span className="text-[9px] uppercase opacity-70">{d.month}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- Filters ---------------- */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-white/35">
          Filters
        </span>
        {(["English", "Telugu"] as const).map((l) => (
          <button
            key={l}
            onClick={() => toggle("language", filters.language === l ? "All" : l)}
            className={pill(filters.language === l)}
          >
            {l}
          </button>
        ))}
        {(["3D", "Recliner"] as const).map((f) => (
          <button
            key={f}
            onClick={() => toggle("format", filters.format === f ? "All" : f)}
            className={pill(filters.format === f)}
          >
            {f}
          </button>
        ))}
        {(["Morning", "After 5 PM"] as const).map((t) => (
          <button
            key={t}
            onClick={() => toggle("time", filters.time === t ? "All" : t)}
            className={pill(filters.time === t)}
          >
            {t}
          </button>
        ))}
        {JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS) && (
          <button
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="text-[11px] font-semibold text-[var(--brand)] hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {/* ---------------- Theatre cards ---------------- */}
      {grouped.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-white/15 py-16 text-center">
          <p className="text-sm font-semibold text-white/70">
            No shows match these filters
          </p>
          <p className="mt-1 text-xs text-white/40">
            Try another date or clear the filters.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {grouped.map(({ theatre, shows }) => {
            // Group this theatre's shows by screen, then by language.
            const byScreen = new Map<string, Showtime[]>();
            for (const s of shows) {
              const key = `${s.screenId}`;
              if (!byScreen.has(key)) byScreen.set(key, []);
              byScreen.get(key)!.push(s);
            }
            return (
              <div
                key={theatre.id}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold">{theatre.name}</h3>
                    <p className="mt-0.5 text-[11px] text-white/45">
                      {theatre.area} · {theatre.distanceKm} km away
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {theatre.amenities.slice(0, 3).map((a) => (
                      <span
                        key={a}
                        className="rounded border border-white/12 px-1.5 py-0.5 text-[10px] text-white/45"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {Array.from(byScreen.entries()).map(([screenId, screenShows]) => {
                    const head = screenShows[0];
                    const languages = Array.from(
                      new Set(screenShows.map((s) => s.language))
                    );
                    return (
                      <div key={screenId}>
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded bg-white/10 px-1.5 py-0.5 font-bold uppercase tracking-wide text-white/75">
                            {head.format}
                          </span>
                          <span className="text-white/40">{head.screenName}</span>
                          <span className="text-white/25">·</span>
                          <span className="text-white/40">
                            from ₹{head.priceFrom}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {screenShows.map((s) => (
                            <ShowPill key={s.id} show={s} />
                          ))}
                          <span className="ml-1 text-[10px] text-white/30">
                            {languages.join(" / ")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] text-white/25">
        Green = available · Amber = filling fast · Red = almost full
      </p>
    </div>
  );
}
