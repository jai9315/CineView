import { create } from "zustand";
import type { CameraMode, Seat } from "@/types";
import { buildSeats } from "@/config/theatreConfig";
import { scoreAllSeats, findBestAvailable } from "@/utils/seatScoring";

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

interface TheatreState {
  seats: Seat[];
  bestSeatId: string | null;
  selectedSeatId: string | null;
  hoveredSeatId: string | null;
  cameraMode: CameraMode;
  trailerPlaying: boolean;
  trailerMuted: boolean;

  selectSeat: (id: string, opts?: { fly?: boolean }) => void;
  clearSelection: () => void;
  setCameraMode: (mode: CameraMode) => void;
  recommendBest: () => void;
  setHovered: (id: string | null) => void;
  toggleTrailerPlay: () => void;
  toggleTrailerMute: () => void;
  getSeat: (id: string | null) => Seat | null;
}

const initial = createInitialSeats();

export const useTheatreStore = create<TheatreState>((set, get) => ({
  seats: initial.seats,
  bestSeatId: initial.bestId,
  selectedSeatId: null,
  hoveredSeatId: null,
  cameraMode: "aerial",
  trailerPlaying: true,
  trailerMuted: true,

  selectSeat: (id, opts) => {
    const seat = get().seats.find((s) => s.id === id);
    if (!seat || seat.status !== "available") return; // only available seats
    set((state) => ({
      selectedSeatId: id,
      seats: state.seats.map((s) => ({ ...s, best: s.id === state.bestSeatId })),
      cameraMode: opts?.fly ? "firstPerson" : state.cameraMode,
    }));
  },

  clearSelection: () => set({ selectedSeatId: null }),

  setCameraMode: (mode) => set({ cameraMode: mode }),

  recommendBest: () => {
    const { bestSeatId } = get();
    if (!bestSeatId) return;
    set((state) => ({
      selectedSeatId: bestSeatId,
      cameraMode: "firstPerson",
      seats: state.seats.map((s) => ({ ...s, best: s.id === bestSeatId })),
    }));
  },

  setHovered: (id) => set({ hoveredSeatId: id }),

  toggleTrailerPlay: () =>
    set((s) => ({ trailerPlaying: !s.trailerPlaying })),

  toggleTrailerMute: () => set((s) => ({ trailerMuted: !s.trailerMuted })),

  getSeat: (id) => (id ? get().seats.find((s) => s.id === id) ?? null : null),
}));

/** Display status: `selected` overlay wins over the seeded base status. */
export function displayStatus(
  seat: Seat,
  selectedId: string | null
): "available" | "booked" | "selected" {
  return seat.id === selectedId ? "selected" : seat.status;
}
