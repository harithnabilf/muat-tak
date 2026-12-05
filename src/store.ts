import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PLACEHOLDER_ROOM, PLACEHOLDER_ROUTE } from './data/fixtures';
import { LISTINGS } from './data/listings';
import type { Listing, Room } from './data/types';
import { DEFAULT_OPTIONS, type Meas, type Route, type SolveOptions } from './solver/types';

export type View = 'lepas' | 'muat' | 'berbaloi';
export interface Pos { x: number; y: number; rot: 0 | 90 | 180 | 270 }

interface AppState {
  listingId: string;
  view: View;
  positions: Record<string, Pos>;
  /** Measurements the user typed in: segment id -> field -> cm. */
  routeEdits: Record<string, Record<string, number>>;
  tolerance: number;
  ikeaZone: 'A' | 'B' | 'C' | null;
  includeAssembly: boolean;
  /** Listings read live from screenshots in this browser. */
  extraListings: Listing[];
  sendCount: number; // bump to replay the stair animation
  setListing: (id: string) => void;
  setView: (v: View) => void;
  setPos: (id: string, p: Pos) => void;
  editRoute: (seg: string, field: string, value: number | null) => void;
  resetRoute: () => void;
  setTolerance: (t: number) => void;
  setZone: (z: 'A' | 'B' | 'C' | null) => void;
  setAssembly: (b: boolean) => void;
  addListing: (l: Listing) => void;
  removeListing: (id: string) => void;
  sendItUp: () => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      listingId: 'ikea-klippan',
      view: 'lepas',
      positions: {},
      routeEdits: {},
      tolerance: DEFAULT_OPTIONS.tolerance,
      ikeaZone: null,
      includeAssembly: false,
      extraListings: [],
      sendCount: 0,
      setListing: (id) => set({ listingId: id }),
      setView: (v) => set({ view: v }),
      setPos: (id, p) => set((s) => ({ positions: { ...s.positions, [id]: p } })),
      editRoute: (seg, field, value) => set((s) => {
        const cur = { ...(s.routeEdits[seg] ?? {}) };
        if (value === null) delete cur[field]; else cur[field] = value;
        return { routeEdits: { ...s.routeEdits, [seg]: cur } };
      }),
      resetRoute: () => set({ routeEdits: {} }),
      setTolerance: (t) => set({ tolerance: t }),
      setZone: (z) => set({ ikeaZone: z }),
      setAssembly: (b) => set({ includeAssembly: b }),
      addListing: (l) => set((s) => ({ extraListings: [...s.extraListings.filter((x) => x.id !== l.id), l], listingId: l.id })),
      removeListing: (id) => set((s) => ({ extraListings: s.extraListings.filter((x) => x.id !== id), listingId: s.listingId === id ? 'ikea-klippan' : s.listingId })),
      sendItUp: () => set((s) => ({ sendCount: s.sendCount + 1 })),
    }),
    { name: 'muat-tak-v1', partialize: (s) => ({ listingId: s.listingId, positions: s.positions, routeEdits: s.routeEdits, tolerance: s.tolerance, ikeaZone: s.ikeaZone, includeAssembly: s.includeAssembly, extraListings: s.extraListings }) },
  ),
);

export function allListings(extra: Listing[]): Listing[] {
  return [...LISTINGS, ...extra];
}

/** The route with the user's own measurements applied (marked as measured by you). */
export function routeWithEdits(base: Route, edits: Record<string, Record<string, number>>): Route {
  return {
    ...base,
    segments: base.segments.map((seg) => {
      const e = edits[seg.id];
      if (!e) return seg;
      const copy = { ...seg } as unknown as Record<string, unknown>;
      for (const [k, v] of Object.entries(e)) copy[k] = { value: v, status: 'measured', note: 'entered by you' } as Meas;
      return copy as unknown as typeof seg;
    }),
  };
}

export function useRoute(): Route {
  const edits = useApp((s) => s.routeEdits);
  return routeWithEdits(PLACEHOLDER_ROUTE, edits);
}

export function useRoom(): Room {
  return PLACEHOLDER_ROOM;
}

export function useOptions(): SolveOptions {
  const tolerance = useApp((s) => s.tolerance);
  return { ...DEFAULT_OPTIONS, tolerance };
}
