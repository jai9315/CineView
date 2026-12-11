import { create } from "zustand";
import type { CameraMode, Seat, SeatStatus, DisplayStatus, TicketData } from "@/types";
import { buildSeats, PRICING, CURRENCY, THEATRE } from "@/config/theatreConfig";
import { scoreAllSeats, findBestAvailable } from "@/utils/seatScoring";
import { postSeats } from "@/lib/seatApi";

export const MAX_SEATS = 4;

/** Initial seat layout: generated, scored, with the best seat flagged. */
function createInitialSeats(): { seats: Seat[]; bestId: string | null } {
  const generated = buildSeats();
  const scored = scoreAllSeats(generated);
  const best = findBestAvailable(scored);
  const bestId = best?.id ?? null;
  const withBest = scored.map((s) =>
    s.id === bestId ? { ...s, best: true } : s
  );
  return { seats: withBest, bestId };
}

type BookingPhase = "idle" | "locking" | "modal" | "confirmed";

interface TheatreState {
  seats: Seat[];
  bestSeatId: string | null;
  selectedSeatIds: string[];
  focusedSeatId: string | null;
  hoveredSeatId: string | null;
  cameraMode: CameraMode;
  trailerPlaying: boolean;
  trailerMuted: boolean;
  booking: { phase: BookingPhase; ticket: TicketData | null };

  setSeatsStatus: (statuses: Record<string, SeatStatus>) => void;
  toggleSeat: (id: string) => void;
  clearSelection: () => void;
  setFocusedSeat: (id: string | null) => void;
  setCameraMode: (mode: CameraMode) => void;
  recommendBest: () => void;
  setHovered: (id: string | null) => void;
  toggleTrailerPlay: () => void;
  toggleTrailerMute: () => void;

  openBooking: () => Promise<void>;
  cancelBooking: () => Promise<void>;
  confirmBooking: () => Promise<void>;
  dismissBooking: () => void;

  getSeat: (id: string | null) => Seat | null;
}

const initial = createInitialSeats();

export const useTheatreStore = create<TheatreState>((set, get) => ({
  seats: initial.seats,
  bestSeatId: initial.bestId,
  selectedSeatIds: [],
  focusedSeatId: null,
  hoveredSeatId: null,
  cameraMode: "aerial",
  trailerPlaying: true,
  trailerMuted: true,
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
      return { seats, selectedSeatIds, focusedSeatId };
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
      return { selectedSeatIds, focusedSeatId };
    }),

  clearSelection: () => set({ selectedSeatIds: [], focusedSeatId: null }),

  setFocusedSeat: (id) => set({ focusedSeatId: id }),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  recommendBest: () => {
    const { bestSeatId } = get();
    if (!bestSeatId) return;
    set((s) => ({
      selectedSeatIds: [bestSeatId],
      focusedSeatId: bestSeatId,
      cameraMode: "firstPerson",
    }));
  },

  setHovered: (id) => set({ hoveredSeatId: id }),

  toggleTrailerPlay: () =>
    set((s) => ({ trailerPlaying: !s.trailerPlaying })),
  toggleTrailerMute: () => set((s) => ({ trailerMuted: !s.trailerMuted })),

  openBooking: async () => {
    const ids = get().selectedSeatIds;
    if (ids.length === 0) return;
    set({ booking: { phase: "locking", ticket: null } });
    const statuses = await postSeats("lock", ids);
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
      const statuses = await postSeats("unlock", ids);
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
    if (ids.length === 0) {
      set({ booking: { phase: "idle", ticket: null } });
      return;
    }
    const statuses = await postSeats("book", ids);
    const sel = seats.filter((s) => ids.includes(s.id));
    const subtotal = sel.reduce((sum, s) => sum + PRICING[s.category], 0);
    const ticket: TicketData = {
      id: `CV-${Date.now().toString(36).toUpperCase()}`,
      movie: THEATRE.movie,
      theatre: THEATRE.name,
      format: THEATRE.format,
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
      booking: { phase: "confirmed", ticket },
    }));
  },

  getSeat: (id) => (id ? get().seats.find((s) => s.id === id) ?? null : null),

  dismissBooking: () => set({ booking: { phase: "idle", ticket: null } }),
}));

/* Theatrical pricing/theatre refs are imported at the top of this module. */

/** Blend the server status with local selection into a display status. */
export function displayStatus(
  seat: Seat,
  selectedIds: string[]
): DisplayStatus {
  if (selectedIds.includes(seat.id)) return "selected";
  return seat.status;
}

/** Compute live subtotal + average group Seat Quality Score for a selection. */
export function selectionSummary(seats: Seat[], selectedIds: string[]) {
  const sel = seats.filter((s) => selectedIds.includes(s.id));
  const subtotal = sel.reduce((sum, s) => sum + PRICING[s.category], 0);
  const avg =
    sel.length > 0
      ? Math.round(sel.reduce((a, s) => a + s.score, 0) / sel.length)
      : 0;
  return { count: sel.length, subtotal, avg };
}
