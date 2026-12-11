import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/site/Navbar";
import Poster from "@/components/site/Poster";
import ShowtimeList from "@/components/site/ShowtimeList";
import { MOVIES, getMovie, DATE_TABS } from "@/data/vijayawadaData";
import { THEATRES } from "@/data/vijayawadaData";

export function generateStaticParams() {
  return MOVIES.map((m) => ({ id: m.id }));
}

export default function MoviePage({ params }: { params: { id: string } }) {
  const movie = getMovie(params.id);
  if (!movie) notFound();

  return (
    <main className="min-h-screen bg-[#0b0d12] pb-24">
      <Navbar />

      {/* ---------------- Movie header ---------------- */}
      <section className="border-b border-white/10">
        <div
          className="relative"
          style={{
            background: `linear-gradient(100deg, ${movie.poster.from} 0%, #0b0d12 72%)`,
          }}
        >
          <div className="mx-auto flex max-w-7xl gap-5 px-4 py-6 sm:px-6">
            <Poster
              movie={movie}
              showTitle={false}
              className="hidden h-40 w-28 shrink-0 rounded-lg ring-1 ring-white/15 sm:block"
            />
            <div className="min-w-0">
              <Link
                href="/"
                className="mb-2 inline-flex items-center gap-1 text-[11px] text-white/45 hover:text-white"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
                Back to movies
              </Link>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                {movie.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/65">
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-300">
                  ★ {movie.rating.toFixed(1)}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-semibold">
                  {movie.certification}
                </span>
                <span>{movie.genres.join(" · ")}</span>
                <span className="text-white/30">|</span>
                <span>
                  {Math.floor(movie.durationMins / 60)}h{" "}
                  {movie.durationMins % 60}m
                </span>
              </div>
              <p className="mt-2 line-clamp-2 max-w-2xl text-xs leading-relaxed text-white/50">
                {movie.synopsis}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Date strip + filters + theatre cards (client: tab state) */}
        <ShowtimeList
          movieId={movie.id}
          dates={DATE_TABS}
          theatres={THEATRES.map((t) => ({
            id: t.id,
            name: t.name,
            area: t.area,
            distanceKm: t.distanceKm,
            amenities: t.amenities,
          }))}
        />
      </div>
    </main>
  );
}
