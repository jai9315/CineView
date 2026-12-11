import type { Movie } from "@/types";

/**
 * Procedural poster art. There are no licensed stills in this project, so each
 * film gets a deterministic gradient + typographic motif derived from its own
 * metadata — consistent everywhere it appears (hero, grid, header).
 */
export default function Poster({
  movie,
  className = "",
  showTitle = true,
}: {
  movie: Movie;
  className?: string;
  showTitle?: boolean;
}) {
  const { from, to, accent, motif } = movie.poster;
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(158deg, ${from} 0%, ${to} 82%)`,
      }}
      aria-label={`${movie.title} poster`}
      role="img"
    >
      {/* glowing key light */}
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full blur-2xl"
        style={{ background: accent, opacity: 0.28 }}
      />
      {/* motif letterform */}
      <span
        className="pointer-events-none absolute -bottom-6 -left-1 select-none font-black leading-none"
        style={{
          fontSize: "13rem",
          color: accent,
          opacity: 0.14,
          letterSpacing: "-0.06em",
        }}
      >
        {motif}
      </span>
      {/* film-grain lines */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "repeating-linear-gradient(115deg, rgba(255,255,255,.05) 0 1px, transparent 1px 9px)",
        }}
      />
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
      {showTitle && (
        <div className="absolute inset-x-0 bottom-0 p-3">
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: accent }}
          >
            {movie.certification} · {movie.formats[0]}
          </p>
          <p className="mt-1 text-sm font-bold leading-tight text-white drop-shadow">
            {movie.title}
          </p>
        </div>
      )}
    </div>
  );
}
