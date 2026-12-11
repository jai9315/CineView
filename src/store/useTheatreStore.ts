import { create } from "zustand";
import type {
  CameraMode,
  Seat,
  SeatStatus,
  DisplayStatus,
  TicketData,
  ScreenId,
  ScreenPreset,
  ScreenComparison,
  RecommendMode,
} from "@/types";
import {
  buildSeats,
  CURRENCY,
  DEFAULT_SCREEN_ID,
  getPreset,
  THEATRE,
} from "@/config/theatreConfig";
import {
  scoreAllSeats,
  findBestAvailable,
  recommendSeats,
} from "@/utils/seatScoring";
import { compareSeatAcrossScreens } from "@/utils/compareScreens";
import { postSeats } from "@/lib/seatApi";

export const MAX_SEATS = 4;

/** Build + score a fresh auditorium, with the best seat flagged. */
function buildAuditorium(screenId: ScreenId): {
  seats: Seat[];
  bestSeatId: string | null;
  preset: ScreenPreset;
} {
  const preset = getPreset(screenId);
  const scored = scoreAllSeats(buildSeats(screenId), preset);
  const best = findBestAvailable(scored);
  const bestSeatId = best?.id ?? null;
  const seats = scored.map((s) =>
    s.id === bestSeatId ? { ...s, best: true } : s
  );
  return { seats, bestSeatId, preset };
}

const initial = buildAuditorium(DEFAULT_SCREEN_ID);

type BookingPhase = "idle" | "locking" | "modal" | "confirmed";

interface TheatreState {
  /* --- auditorium ------------------------------------------------------ */
  screenId: ScreenId;
  preset: ScreenPreset;
  seats: Seat[];
  bestSeatId: string | null;

  /* --- interaction ------------------------------------------------------ */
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

  setScreen: (id: ScreenId) => void;
  compareScreens: () => ScreenComparison[];

  openBooking: () => Promise<void>;
  cancelBooking: () => Promise<void>;
  confirmBooking: () => Promise<void>;
  dismissBooking: () => void;

  getSeat: (id: string | null) => Seat | null;
}

export const useTheatreStore = create<TheatreState>((set, get) => ({
  screenId: DEFAULT_SCREEN_ID,
  preset: initial.preset,
  seats: initial.seats,
  bestSeatId: initial.bestSeatId,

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

  setSeatsStatus: (statuses) =>
    set((s) => {
      const seats = s.seats.map((seat) =>
        statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
      );
      // Drop any selected seat that is no longer available.
      const selectedSeatIds = s.selectedSeatIds.filter((id) => {
        const st = statuses[id];
        return st === undefined || st === "available";
      });
      const focusedSeatId =
        selectedSeatIds.length > 0
          ? selectedSeatIds.includes(s.focusedSeatId ?? "")
            ? s.focusedSeatId
            : selectedSeatIds[0]
          : null;
      const best = findBestAvailable(seats);
      return {
        seats: seats.map((x) =>
          x.id === best?.id ? { ...x, best: true } : { ...x, best: false }
        ),
        bestSeatId: best?.id ?? null,
        selectedSeatIds,
        focusedSeatId,
      };
    }),

  toggleSeat: (id) =>
    set((s) => {
      const seat = s.seats.find((x) => x.id === id);
      if (!seat || seat.status !== "available") return {};
      const isSelected = s.selectedSeatIds.includes(id);
      let selectedSeatIds: string[];
      if (isSelected) {
        selectedSeatIds = s.selectedSeatIds.filter((x) => x !== id);
      } else {
        if (s.selectedSeatIds.length >= MAX_SEATS) return {}; // cap at 4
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
    const { seats, preset, recommendMode } = get();
    const rec = recommendSeats(seats, preset, recommendMode);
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

  /**
   * Switch auditoriums. Rebuilds the seat geometry + scores for the new room,
   * clears any selection that belonged to the old room, resets the camera to a
   * clean aerial establishing shot and keeps the compare drawer open if it was.
   */
  setScreen: (id) => {
    const current = get();
    if (current.screenId === id) return;
    // Release any temporary locks held in the previous auditorium.
    if (current.selectedSeatIds.length > 0 && current.booking.phase === "modal") {
      void postSeats(
        "unlock",
        current.screenId,
        current.selectedSeatIds
      );
    }
    const next = buildAuditorium(id);
    set({
      screenId: id,
      preset: next.preset,
      seats: next.seats,
      bestSeatId: next.bestSeatId,
      selectedSeatIds: [],
      focusedSeatId: null,
      hoveredSeatId: null,
      cameraMode: "aerial",
      recommendation: null,
      booking: { phase: "idle", ticket: null },
    });
  },

  compareScreens: () => {
    const { seats, focusedSeatId, selectedSeatIds, screenId } = get();
    const anchor =
      seats.find((s) => s.id === focusedSeatId) ??
      seats.find((s) => selectedSeatIds.includes(s.id)) ??
      null;
    return compareSeatAcrossScreens(anchor, screenId, seats);
  },

  openBooking: async () => {
    const ids = get().selectedSeatIds;
    if (ids.length === 0) return;
    set({ booking: { phase: "locking", ticket: null } });
    const statuses = await postSeats("lock", get().screenId, ids);
    set((s) => ({
      seats: s.seats.map((seat) =>
        statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
      ),
      booking: { phase: "modal", ticket: null },
    }));
  },

  cancelBooking: async () => {
    const ids = get().selectedSeatIds;
    if (ids.length > 0) {
      const statuses = await postSeats("unlock", get().screenId, ids);
      set((s) => ({
        seats: s.seats.map((seat) =>
          statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
        ),
      }));
    }
    set({ booking: { phase: "idle", ticket: null } });
  },

  confirmBooking: async () => {
    const ids = get().selectedSeatIds;
    const seats = get().seats;
    const { preset, screenId } = get();
    if (ids.length === 0) {
      set({ booking: { phase: "idle", ticket: null } });
      return;
    }
    const statuses = await postSeats("book", screenId, ids);
    const sel = seats.filter((s) => ids.includes(s.id));
    const subtotal = sel.reduce((sum, s) => sum + preset.pricing[s.category], 0);
    const ticket: TicketData = {
      id: `CV-${Date.now().toString(36).toUpperCase()}`,
      movie: THEATRE.movie,
      theatre: `${THEATRE.cinema} — ${preset.name} · ${preset.label}`,
      format: preset.format,
      showtime: THEATRE.showtime,
      seats: [...ids].sort(),
      subtotal,
      currency: CURRENCY,
      issuedAt: Date.now(),
    };
    set((s) => ({
      seats: s.seats.map((seat) =>
        statuses[seat.id] ? { ...seat, status: statuses[seat.id] } : seat
      ),
      selectedSeatIds: [],
      focusedSeatId: null,
      recommendation: null,
      booking: { phase: "confirmed", ticket },
    }));
  },

  getSeat: (id) => (id ? get().seats.find((s) => s.id === id) ?? null : null),

  dismissBooking: () => set({ booking: { phase: "idle", ticket: null } }),
}));

/** Blend the server status with local selection into a display status. */
export function displayStatus(
  seat: Seat,
  selectedIds: string[]
): DisplayStatus {
  if (selectedIds.includes(seat.id)) return "selected";
  return seat.status;
}

/** Compute live subtotal + average group Seat Quality Score for a selection. */
export function selectionSummary(
  seats: Seat[],
  selectedIds: string[],
  preset: ScreenPreset = getPreset(DEFAULT_SCREEN_ID)
) {
  const sel = seats.filter((s) => selectedIds.includes(s.id));
  const subtotal = sel.reduce((sum, s) => sum + preset.pricing[s.category], 0);
  const avg =
    sel.length > 0
      ? Math.round(sel.reduce((a, s) => a + s.score, 0) / sel.length)
      : 0;
  return { count: sel.length, subtotal, avg };
}
