import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EXAMPLE_ROOM } from './data/fixtures';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import type { FixedItem, Listing, Room } from './data/types';
import { DEFAULT_OPTIONS, type Options } from './verdict';
import { WALKWAY_DEFAULTS, WHEELCHAIR_WALKWAY } from './muat/roomChecks';

export type View = 'muat' | 'berbaloi';
export interface Pos { x: number; y: number; rot: 0 | 90 | 180 | 270 }
export type FixedMove = Pick<FixedItem, 'x' | 'y' | 'rot'>;

/** Where listings were placed in the example room (it has no id of the user's). */
export const EXAMPLE_KEY = 'example';

/** What is drawn over the room besides the fit: each is a switch above the 3D view. The wheelchair one is
 * `household.mobility`, which also widens the walkways the checks ask for. */
export interface Layers { fengShui: boolean; sun: boolean; qibla: boolean }

interface AppState {
  household: { youngChildren: boolean; mobility: boolean };
  layers: Layers;
  setLayer: (layer: keyof Layers, on: boolean) => void;
  setHousehold: (option: 'youngChildren' | 'mobility', enabled: boolean) => void;
  listingId: string;
  view: View;
  /** Where each listing was placed, per room (room id, or EXAMPLE_KEY), then per listing id. */
  positions: Record<string, Record<string, Pos>>;
  /** The user's own rooms, in the order they were made. */
  rooms: Room[];
  /** The room the listings are checked in: one of `rooms`, or null for the example room. */
  roomId: string | null;
  /** Furniture moved in the example room (it is not the user's room, so it is never saved as theirs). */
  exampleMoves: Record<string, FixedMove>;
  tolerance: number;
  ikeaZone: 'A' | 'B' | 'C' | null;
  includeAssembly: boolean;
  /** Listings read live from screenshots in this browser. */
  extraListings: Listing[];
  setListing: (id: string) => void;
  setView: (v: View) => void;
  /** Place a listing in the room being looked at. */
  setPos: (id: string, p: Pos) => void;
  /** Save a room (a new one is added, one with the same id replaced) and look at it. */
  saveRoom: (r: Room) => void;
  /** Look at one of your rooms, or the example room (null). */
  selectRoom: (id: string | null) => void;
  deleteRoom: (id: string) => void;
  /** Move or turn furniture already in the room. Keeps where the new item was placed. */
  moveFixed: (id: string, p: FixedMove) => void;
  /** Keep a place to pray in the room being looked at (one of yours), leaving where things were placed. */
  setRoomPrayer: (prayer: Room['prayer']) => void;
  setTolerance: (t: number) => void;
  setZone: (z: 'A' | 'B' | 'C' | null) => void;
  setAssembly: (b: boolean) => void;
  addListing: (l: Listing) => void;
  removeListing: (id: string) => void;
}

/** The key the active room's placements are kept under. */
export const roomKey = (s: Pick<AppState, 'roomId'>) => s.roomId ?? EXAMPLE_KEY;
/** The active room of the user's, or null while looking at the example room. */
export const activeRoom = (s: Pick<AppState, 'rooms' | 'roomId'>): Room | null => s.rooms.find((r) => r.id === s.roomId) ?? null;
/** A fresh id for a new room, unlike any already saved. */
export function newRoomId(rooms: Pick<Room, 'id'>[]): string {
  let id = `room-${Date.now().toString(36)}`;
  while (rooms.some((r) => r.id === id)) id += 'x';
  return id;
}
/** A name for the next new room: "My room" for the first, then "Room 2", "Room 3"… */
export function nextRoomName(rooms: Pick<Room, 'name'>[]): string {
  if (!rooms.length) return 'My room';
  let n = rooms.length + 1;
  while (rooms.some((r) => r.name === `Room ${n}`)) n++;
  return `Room ${n}`;
}

const without = <T,>(o: Record<string, T>, key: string): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** Same walls, doors, windows and furniture: what decides where a placed listing stands and whether it fits. */
export function sameShape(a: Room, b: Room): boolean {
  const shape = (r: Room) => JSON.stringify([r.width, r.depth, r.doors, r.windows, r.fixed]);
  return shape(a) === shape(b);
}

type Saved = Pick<AppState, 'household' | 'layers' | 'listingId' | 'positions' | 'rooms' | 'roomId' | 'exampleMoves' | 'tolerance' | 'ikeaZone' | 'includeAssembly' | 'extraListings'>;

/** Storage written before version 1 kept one room (`room`) and one set of placements for it. Bring it
 * into the list of rooms, keeping that room and where things were placed in it (or in the example room). */
export function migrateSaved(old: unknown, version: number): Partial<Saved> {
  const o = (old ?? {}) as Record<string, unknown>;
  if (version >= 1) return o as Partial<Saved>;
  const { room, positions, ...rest } = o as { room?: Room | null; positions?: Record<string, Pos> };
  const r = room && typeof room === 'object' ? room : null;
  return {
    ...(rest as Partial<Saved>),
    rooms: r ? [r] : [],
    roomId: r ? r.id : null,
    positions: positions && typeof positions === 'object' ? { [r ? r.id : EXAMPLE_KEY]: positions } : {},
  };
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      household: { youngChildren: false, mobility: false },
      layers: { fengShui: false, sun: false, qibla: false },
      setLayer: (layer, on) => set((s) => ({ layers: { ...s.layers, [layer]: on } })),
      setHousehold: (option, enabled) => set(s => ({ household: { ...s.household, [option]: enabled } })),
      listingId: LISTINGS[0].id,
      view: 'muat',
      positions: {},
      rooms: [],
      roomId: null,
      exampleMoves: {},
      tolerance: DEFAULT_OPTIONS.tolerance,
      ikeaZone: null,
      includeAssembly: false,
      extraListings: [],
      setListing: (id) => set({ listingId: id }),
      setView: (v) => set({ view: v }),
      setPos: (id, p) => set((s) => {
        const k = roomKey(s);
        return { positions: { ...s.positions, [k]: { ...(s.positions[k] ?? {}), [id]: p } } };
      }),
      // A room whose walls, doors, windows or furniture changed invalidates where things were placed in it
      // (and only in it). A new name, direction or place to pray keeps them.
      saveRoom: (r) => set((s) => {
        const old = s.rooms.find((x) => x.id === r.id);
        const keep = !!old && sameShape(old, r);
        return { rooms: old ? s.rooms.map((x) => (x.id === r.id ? r : x)) : [...s.rooms, r], roomId: r.id, positions: keep ? s.positions : without(s.positions, r.id) };
      }),
      selectRoom: (id) => set((s) => ({ roomId: id !== null && s.rooms.some((r) => r.id === id) ? id : null })),
      deleteRoom: (id) => set((s) => {
        const rooms = s.rooms.filter((r) => r.id !== id);
        const positions = without(s.positions, id);
        // Deleting the room being looked at moves on to the last one left, or the example room.
        const roomId = s.roomId === id ? (rooms.at(-1)?.id ?? null) : s.roomId;
        return { rooms, positions, roomId };
      }),
      moveFixed: (id, p) => set((s) => (activeRoom(s)
        ? { rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, fixed: r.fixed.map((f) => (f.id === id ? { ...f, ...p } : f)) } : r)) }
        : { exampleMoves: { ...s.exampleMoves, [id]: p } })),
      setRoomPrayer: (prayer) => set((s) => (activeRoom(s) ? { rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, prayer } : r)) } : {})),
      setTolerance: (t) => set({ tolerance: t }),
      setZone: (z) => set({ ikeaZone: z }),
      setAssembly: (b) => set({ includeAssembly: b }),
      addListing: (l) => set((s) => ({ extraListings: [...s.extraListings.filter((x) => x.id !== l.id), l], listingId: l.id })),
      removeListing: (id) => set((s) => ({ extraListings: s.extraListings.filter((x) => x.id !== id), listingId: s.listingId === id ? LISTINGS[0].id : s.listingId })),
    }),
    {
      name: 'muat-tak-v2',
      version: 1,
      migrate: (old, version) => migrateSaved(old, version) as AppState,
      partialize: (s): Saved => ({ household: s.household, layers: s.layers, listingId: s.listingId, positions: s.positions, rooms: s.rooms, roomId: s.roomId, exampleMoves: s.exampleMoves, tolerance: s.tolerance, ikeaZone: s.ikeaZone, includeAssembly: s.includeAssembly, extraListings: s.extraListings }),
    },
  ),
);

export function allListings(extra: Listing[]): Listing[] {
  return [...LISTINGS, ...CATALOG, ...extra];
}

/** The room to check against: the one of yours you're looking at, or the example while you look around. */
export function useRoom(): Room {
  const room = useApp(activeRoom), moves = useApp((s) => s.exampleMoves);
  return useMemo(() => room ?? withMoves(EXAMPLE_ROOM, moves), [room, moves]);
}

export function withMoves(room: Room, moves: Record<string, FixedMove> | undefined): Room {
  if (!moves || Object.keys(moves).length === 0) return room;
  return { ...room, fixed: room.fixed.map((f) => (moves[f.id] ? { ...f, ...moves[f.id] } : f)) };
}

/** True while looking at one of your own rooms (not the example). */
export function useHasRoom(): boolean {
  return useApp((s) => activeRoom(s) !== null);
}

/** Where listings were placed in the room being looked at. */
export function usePositions(): Record<string, Pos> | undefined {
  return useApp((s) => s.positions[roomKey(s)]);
}

/** The walkway widths the checks ask for: wider when someone in the household uses a wheelchair. */
export function useThresholds(): typeof WALKWAY_DEFAULTS {
  return useApp((s) => (s.household.mobility ? WHEELCHAIR_WALKWAY : WALKWAY_DEFAULTS));
}

export function useOptions(): Options {
  const tolerance = useApp((s) => s.tolerance);
  return { ...DEFAULT_OPTIONS, tolerance };
}
