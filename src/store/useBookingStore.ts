import { create } from "zustand";
import type {
  AuditoriumGrid,
  CameraMode,
  DisplayStatus,
  GridLayout,
  RecommendMode,
  ScreenPreset,
  Seat,
  SeatStatus,
  Showtime,
  TicketData,
} from "@/types";
import { buildGridLayout, presetFromLayout, occupancyFor } from "@/config/theatreGeometry";
import { CURRENCY, getGrid, getMovie, getShowtime, getTheatre } from "@/data/vijayawadaData";
import {
  findBestAvailable,
  recommendSeats,
  scoreAllSeats,
} from "@/utils/seatScoring";
import { postSeats } from "@/lib/seatApi";

export const MAX_SEATS = 8;

/** Everything the auditorium view needs for one showtime. */
export interface Screening {
  showtime: Showtime;
  grid: AuditoriumGrid;
  layout: GridLayout;
  preset: ScreenPreset;
  seats: Seat[];
  bestSeatId: string | null;
}

/** Build + score a screening from the exact grid for that showtime. */
export function buildScreening(showtimeId: string): Screening | null {
  const showtime = getShowtime(showtimeId);
  if (!showtime) return null;
  const grid = getGrid(showtime.screenId);
  if (!grid) return null;

  const layout = buildGridLayout(grid, showtime.id, showtime.occupancy);
  const preset = presetFromLayout(layout);
  const scored = scoreAllSeats(layout.seats, preset);
  const best = findBestAvailable(scored);
  const bestSeatId = best?.id ?? null;
  const seats = scored.map((s) =>
    s.id === bestSeatId ? { ...s, best: true } : s
  );
  return { showtime, grid, layout, preset, seats, bestSeatId };
}

/** Re-derive the layout object's seat list after a status change. */
function withSeats(layout: GridLayout, seats: Seat[]): GridLayout {
  return { ...layout, seats };
}

type BookingPhase = "idle" | "locking" | "modal" | "confirmed";

interface BookingState {
  /* --- screening ------------------------------------------------------- */
  showtimeId: string | null;
  screening: Screening | null;

  /* --- interaction ----------------------------------------------------- */
  selectedSeatIds: string[];
  focusedSeatId: string | null;
  hoveredSeatId: string | null;
  cameraMode: CameraMode;
  trailerPlaying: boolean;
  trailerMuted: boolean;
  recommendMode: RecommendMode;
  recommendation: { ids: string[]; reason: string } | null;
  compareOpen: boolean;
  booking: { phase: BookingPhase; ticket: TicketData | null };

  /* --- actions --------------------------------------------------------- */
  loadScreening: (showtimeId: string) => void;
  setSeatsStatus: (statuses: Record<string, SeatStatus>) => void;
  toggleSeat: (id: string) => void;
  clearSelection: () => void;
  setFocusedSeat: (id: string | null) => void;
  setCameraMode: (mode: CameraMode) => void;
  setRecommendMode: (mode: RecommendMode) => void;
  recommend: () => void;
  setHovered: (id: string | null) => void;
  toggleTrailerPlay: () => void;
  toggleTrailerMute: () => void;
  toggleCompare: () => void;

  openBooking: () => Promise<void>;
  cancelBooking: () => Promise<void>;
  confirmBooking: () => Promise<void>;
  dismissBooking: () => void;

  getSeat: (id: string | null) => Seat | null;
}

export const useBookingStore = create<BookingState>((set, get) => ({
  showtimeId: null,
  screening: null,

  selectedSeatIds: [],
  focusedSeatId: null,
  hoveredSeatId: null,
  cameraMode: "aerial",
  trailerPlaying: true,
  trailerMuted: true,
  recommendMode: "bestOverall",
  recommendation: null,
  compareOpen: false,
  booking: { phase: "idle", ticket: null },

  /**
   * Load a screening. Rebuilding is idempotent, so navigating back and forth
   * between the 2D map and the 3D hall preserves the user's selection: callers
   * pass the ids they want re-applied after the swap.
   */
  loadScreening: (showtimeId) => {
    const current = get();
    if (current.showtimeId === showtimeId && current.screening) return;
    const next = buildScreening(showtimeId);
    if (!next) return;
    set({
      showtimeId,
      screening: next,
      selectedSeatIds: [],
      focusedSeatId: null,
      hoveredSeatId: null,
      cameraMode: "aerial",
      recommendation: null,
      booking: { phase: "idle", ticket: null },
    });
  },

  setSeatsStatus: (statuses) =>
    set((s) => {
      if (!s.screening) return {};
      const { layout } = s.screening;
      const seats = layout.seats.map((seat) =>
        statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
      );
      // Drop any selected seat that has been taken by someone else.
      const selectedSeatIds = s.selectedSeatIds.filter((id) => {
        const st = statuses[id];
        return st === undefined || st === "available";
      });
      const focusedSeatId = selectedSeatIds.includes(s.focusedSeatId ?? "")
        ? s.focusedSeatId
        : selectedSeatIds[selectedSeatIds.length - 1] ?? null;
      const best = findBestAvailable(seats);
      const flagged = seats.map((x) =>
        x.id === best?.id ? { ...x, best: true } : { ...x, best: false }
      );
      return {
        screening: {
          ...s.screening,
          seats: flagged,
          layout: withSeats(layout, flagged),
          bestSeatId: best?.id ?? null,
        },
        selectedSeatIds,
        focusedSeatId,
      };
    }),

  toggleSeat: (id) =>
    set((s) => {
      if (!s.screening) return {};
      const seat = s.screening.seats.find((x) => x.id === id);
      if (!seat || seat.status !== "available") return {};
      const isSelected = s.selectedSeatIds.includes(id);
      let selectedSeatIds: string[];
      if (isSelected) {
        selectedSeatIds = s.selectedSeatIds.filter((x) => x !== id);
      } else {
        if (s.selectedSeatIds.length >= MAX_SEATS) return {};
        selectedSeatIds = [...s.selectedSeatIds, id];
      }
      const focusedSeatId =
        selectedSeatIds.length > 0
          ? selectedSeatIds.includes(s.focusedSeatId ?? "")
            ? s.focusedSeatId
            : selectedSeatIds[selectedSeatIds.length - 1]
          : null;
      return { selectedSeatIds, focusedSeatId, recommendation: null };
    }),

  clearSelection: () =>
    set({ selectedSeatIds: [], focusedSeatId: null, recommendation: null }),

  setFocusedSeat: (id) => set({ focusedSeatId: id }),
  setCameraMode: (mode) => set({ cameraMode: mode }),
  setRecommendMode: (mode) => set({ recommendMode: mode }),

  recommend: () => {
    const { screening, recommendMode } = get();
    if (!screening) return;
    const rec = recommendSeats(
      screening.seats,
      screening.preset,
      recommendMode
    );
    if (!rec) return;
    set({
      selectedSeatIds: rec.ids,
      focusedSeatId: rec.primaryId,
      cameraMode: "firstPerson",
      recommendation: { ids: rec.ids, reason: rec.reason },
    });
  },

  setHovered: (id) => set({ hoveredSeatId: id }),
  toggleTrailerPlay: () => set((s) => ({ trailerPlaying: !s.trailerPlaying })),
  toggleTrailerMute: () => set((s) => ({ trailerMuted: !s.trailerMuted })),
  toggleCompare: () => set((s) => ({ compareOpen: !s.compareOpen })),

  openBooking: async () => {
    const { selectedSeatIds, showtimeId } = get();
    if (selectedSeatIds.length === 0 || !showtimeId) return;
    set({ booking: { phase: "locking", ticket: null } });
    const statuses = await postSeats("lock", showtimeId, selectedSeatIds);
    set((s) =>
      s.screening
        ? {
            screening: {
              ...s.screening,
              seats: s.screening.seats.map((seat) =>
                statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
              ),
            },
            booking: { phase: "modal", ticket: null },
          }
        : { booking: { phase: "modal", ticket: null } }
    );
  },

  cancelBooking: async () => {
    const { selectedSeatIds, showtimeId } = get();
    if (selectedSeatIds.length > 0 && showtimeId) {
      const statuses = await postSeats("unlock", showtimeId, selectedSeatIds);
      set((s) =>
        s.screening
          ? {
              screening: {
                ...s.screening,
                seats: s.screening.seats.map((seat) =>
                  statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
                ),
              },
            }
          : {}
      );
    }
    set({ booking: { phase: "idle", ticket: null } });
  },

  confirmBooking: async () => {
    const { selectedSeatIds, screening, showtimeId } = get();
    if (selectedSeatIds.length === 0 || !screening || !showtimeId) {
      set({ booking: { phase: "idle", ticket: null } });
      return;
    }
    const statuses = await postSeats("book", showtimeId, selectedSeatIds);
    const sel = screening.seats.filter((s) => selectedSeatIds.includes(s.id));
    const subtotal = sel.reduce((sum, s) => sum + s.price, 0);
    const movie = getMovie(screening.showtime.movieId);
    const theatre = getTheatre(screening.showtime.theatreId);

    const ticket: TicketData = {
      id: `CV-${Date.now().toString(36).toUpperCase()}`,
      movie: movie?.title ?? "CineView",
      theatre: theatre?.name ?? "CineView",
      screen: screening.showtime.screenName,
      format: screening.showtime.format,
      showtime: screening.showtime.time,
      date: screening.showtime.dateKey,
      seats: [...selectedSeatIds].sort(),
      tiers: Array.from(new Set(sel.map((s) => s.tierLabel))),
      subtotal,
      currency: CURRENCY,
      issuedAt: Date.now(),
    };

    set((s) =>
      s.screening
        ? {
            screening: {
              ...s.screening,
              seats: s.screening.seats.map((seat) =>
                statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
              ),
            },
            selectedSeatIds: [],
            focusedSeatId: null,
            recommendation: null,
            booking: { phase: "confirmed", ticket },
          }
        : { booking: { phase: "confirmed", ticket } }
    );
  },

  getSeat: (id) =>
    id ? get().screening?.seats.find((s) => s.id === id) ?? null : null,

  dismissBooking: () => set({ booking: { phase: "idle", ticket: null } }),
}));

/* ------------------------------------------------------------------ */
/* Derived selectors                                                   */
/* ------------------------------------------------------------------ */

/** Blend the server status with local selection into a display status. */
export function displayStatus(
  seat: Seat,
  selectedIds: string[]
): DisplayStatus {
  if (selectedIds.includes(seat.id)) return "selected";
  return seat.status;
}

/** Live subtotal + average Seat Quality Score for the current selection. */
export function selectionSummary(seats: Seat[], selectedIds: string[]) {
  const sel = seats.filter((s) => selectedIds.includes(s.id));
  const subtotal = sel.reduce((sum, s) => sum + s.price, 0);
  const avg =
    sel.length > 0
      ? Math.round(sel.reduce((a, s) => a + s.score, 0) / sel.length)
      : 0;
  return { count: sel.length, subtotal, avg, seats: sel };
}

/** Occupancy maths used by the showtime pills. */
export function occupancyOf(seats: Seat[]) {
  if (seats.length === 0) return { booked: 0, total: 0, ratio: 0 };
  const booked = seats.filter((s) => s.status === "booked").length;
  return { booked, total: seats.length, ratio: booked / seats.length };
}

/** Deterministic availability of a screening without materialising it. */
export function previewOccupancy(showtimeId: string): number {
  const showtime = getShowtime(showtimeId);
  if (!showtime) return 0;
  const grid = getGrid(showtime.screenId);
  if (!grid) return 0;
  const layout = buildGridLayout(grid);
  let booked = 0;
  const centre =
    layout.seats.reduce((a, s) => a + s.gridCol, 0) / Math.max(1, layout.seats.length);
  for (const s of layout.seats) {
    if (
      occupancyFor(showtimeId, s.row, s.gridCol, showtime.occupancy, centre, 1) ===
      "booked"
    ) {
      booked++;
    }
  }
  return booked / Math.max(1, layout.seats.length);
}
