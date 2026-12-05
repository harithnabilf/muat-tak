import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EXAMPLE_ROOM } from './data/fixtures';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import type { Listing, Room } from './data/types';
import { DEFAULT_OPTIONS, type Options } from './verdict';

export type View = 'muat' | 'berbaloi';
export interface Pos { x: number; y: number; rot: 0 | 90 | 180 | 270 }

interface AppState {
  listingId: string;
  view: View;
  positions: Record<string, Pos>;
  /** The user's own room. null until they create one (or choose the example). */
  room: Room | null;
  tolerance: number;
  ikeaZone: 'A' | 'B' | 'C' | null;
  includeAssembly: boolean;
  /** Listings read live from screenshots in this browser. */
  extraListings: Listing[];
  setListing: (id: string) => void;
  setView: (v: View) => void;
  setPos: (id: string, p: Pos) => void;
  setRoom: (r: Room | null) => void;
  setTolerance: (t: number) => void;
  setZone: (z: 'A' | 'B' | 'C' | null) => void;
  setAssembly: (b: boolean) => void;
  addListing: (l: Listing) => void;
  removeListing: (id: string) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      listingId: LISTINGS[0].id,
      view: 'muat',
      positions: {},
      room: null,
      tolerance: DEFAULT_OPTIONS.tolerance,
      ikeaZone: null,
      includeAssembly: false,
      extraListings: [],
      setListing: (id) => set({ listingId: id }),
      setView: (v) => set({ view: v }),
      setPos: (id, p) => set((s) => ({ positions: { ...s.positions, [id]: p } })),
      // A changed room invalidates where things were placed.
      setRoom: (r) => set({ room: r, positions: {} }),
      setTolerance: (t) => set({ tolerance: t }),
      setZone: (z) => set({ ikeaZone: z }),
      setAssembly: (b) => set({ includeAssembly: b }),
      addListing: (l) => set((s) => ({ extraListings: [...s.extraListings.filter((x) => x.id !== l.id), l], listingId: l.id })),
      removeListing: (id) => set((s) => ({ extraListings: s.extraListings.filter((x) => x.id !== id), listingId: s.listingId === id ? LISTINGS[0].id : s.listingId })),
    }),
    {
      name: 'muat-tak-v2',
      partialize: (s) => ({ listingId: s.listingId, positions: s.positions, room: s.room, tolerance: s.tolerance, ikeaZone: s.ikeaZone, includeAssembly: s.includeAssembly, extraListings: s.extraListings }),
    },
  ),
);

export function allListings(extra: Listing[]): Listing[] {
  return [...LISTINGS, ...CATALOG, ...extra];
}

/** The room to check against: the user's own, or the example while they look around. */
export function useRoom(): Room {
  return useApp((s) => s.room) ?? EXAMPLE_ROOM;
}

export function useHasRoom(): boolean {
  return useApp((s) => s.room !== null);
}

export function useOptions(): Options {
  const tolerance = useApp((s) => s.tolerance);
  return { ...DEFAULT_OPTIONS, tolerance };
}
