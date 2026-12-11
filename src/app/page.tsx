import Link from "next/link";
import Navbar from "@/components/site/Navbar";
import Poster from "@/components/site/Poster";
import { MOVIES, DATE_TABS } from "@/data/vijayawadaData";

function Rating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
        <path d="m12 2 3 6.6 7 .9-5.1 4.9 1.3 7.1L12 18l-6.2 3.5L7.1 14.4 2 9.5l7-.9z" />
      </svg>
      {value.toFixed(1)}/10
    </span>
  );
}

export default function HomePage() {
  const featured = MOVIES.find((m) => m.featured) ?? MOVIES[0];
  const rest = MOVIES.filter((m) => m.id !== featured.id);

  return (
    <main className="min-h-screen bg-[#0b0d12] pb-20">
      <Navbar />

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* ---------------- Hero ---------------- */}
        <section className="relative mt-5 overflow-hidden rounded-2xl border border-white/10">
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(110deg, ${featured.poster.from} 0%, #0b0d12 68%)`,
            }}
          />
          <div className="relative grid gap-6 p-5 sm:grid-cols-[190px_1fr] sm:p-7">
            <Poster
              movie={featured}
              showTitle={false}
              className="mx-auto h-64 w-44 rounded-xl shadow-2xl ring-1 ring-white/15 sm:mx-0"
            />
            <div className="flex flex-col justify-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--brand)]">
                {featured.releaseLabel} · Now showing in Vijayawada
              </p>
              <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
                {featured.title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/70">
                <Rating value={featured.rating} />
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-semibold">
                  {featured.certification}
                </span>
                <span>{featured.genres.join(" · ")}</span>
                <span className="text-white/30">|</span>
                <span>
                  {Math.floor(featured.durationMins / 60)}h{" "}
                  {featured.durationMins % 60}m
                </span>
              </div>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60">
                {featured.synopsis}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {featured.formats.map((f) => (
                  <span
                    key={f}
                    className="rounded border border-white/15 px-2 py-0.5 text-[11px] font-medium text-white/70"
                  >
                    {f}
                  </span>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Link
                  href={`/movie/${featured.id}`}
                  className="rounded-lg bg-[var(--brand)] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-900/30 transition hover:brightness-110"
                >
                  Book now
                </Link>
                <Link
                  href={`/movie/${featured.id}`}
                  className="rounded-lg border border-white/20 px-4 py-2.5 text-sm font-semibold text-white/85 transition hover:bg-white/5"
                >
                  View showtimes
                </Link>
                <span className="text-[11px] text-white/40">
                  {DATE_TABS[0].relative} · {DATE_TABS[0].weekday}{" "}
                  {DATE_TABS[0].day} {DATE_TABS[0].month}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Movie grid ---------------- */}
        <section className="mt-9">
          <div className="flex items-end justify-between">
            <h2 className="text-lg font-bold tracking-tight">
              Now showing in Vijayawada
            </h2>
            <span className="text-xs text-white/40">{MOVIES.length} films</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {rest.map((movie) => (
              <Link
                key={movie.id}
                href={`/movie/${movie.id}`}
                className="group overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.06]"
              >
                <Poster movie={movie} showTitle={false} className="h-56 w-full" />
                <div className="p-3">
                  <p className="truncate text-sm font-bold">{movie.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-white/45">
                    {movie.genres.slice(0, 2).join(" · ")}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <Rating value={movie.rating} />
                    <span className="text-[11px] text-white/40">
                      {movie.certification}
                    </span>
                  </div>
                  <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-white/30">
                    {movie.languages.slice(0, 3).join(" · ")}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
