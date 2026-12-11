"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCATION } from "@/data/vijayawadaData";

/** Sticky District-style top bar: logo, locked location, search, tabs. */
export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0d12]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--brand)] text-base font-black text-white">
            C
          </span>
          <span className="hidden text-lg font-bold tracking-tight sm:block">
            CineView
          </span>
        </Link>

        {/* Location — locked to Vijayawada, Andhra Pradesh */}
        <button
          type="button"
          className="flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-white/5"
          title="Your city is locked for this demo"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="shrink-0 text-[var(--brand)]"
          >
            <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" />
            <circle cx="12" cy="10" r="2.6" />
          </svg>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold leading-tight">
              {LOCATION.city}
            </span>
            <span className="block truncate text-[10px] leading-tight text-white/45">
              {LOCATION.state}
            </span>
          </span>
        </button>

        <label className="ml-auto flex min-w-0 flex-1 max-w-md items-center gap-2 rounded-lg bg-white/8 px-3 py-2 ring-1 ring-white/10 focus-within:ring-white/25">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-white/40"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            placeholder="Search for movies, theatres…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-white/35"
            aria-label="Search movies and theatres"
          />
        </label>

        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <Link
            href="/"
            className={`rounded-lg px-3 py-1.5 font-medium ${
              pathname === "/"
                ? "bg-white/10 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            Movies
          </Link>
        </nav>
      </div>
    </header>
  );
}
