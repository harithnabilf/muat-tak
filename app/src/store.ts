import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EXAMPLES, exampleRoom, type ExampleId } from './data/fixtures';
import { CATALOG } from './data/catalog';
import { LISTINGS } from './data/listings';
import type { FixedItem, Listing, Room } from './data/types';
import { DEFAULT_OPTIONS, type Options } from './verdict';
import { findBestSpot, WALKWAY_DEFAULTS, WHEELCHAIR_WALKWAY } from './muat/roomChecks';
import { itemOf, KIND_LABEL } from './muat/item';
import { SAVED_LISTING } from './reader/saved';

export type View = 'muat' | 'berbaloi';
export interface Pos { x: number; y: number; rot: 0 | 90 | 180 | 270 }
export type FixedMove = Pick<FixedItem, 'x' | 'y' | 'rot'>;

/** Where listings were placed in the example room (it has no id of the user's). */
export const EXAMPLE_KEY = 'example';
/** A listing kept in the room is one of its pieces of furniture with this id: KEPT + the listing's id. */
export const KEPT = 'kept:';
export const keptId = (listingId: string) => `${KEPT}${listingId}`;
/** The listing a piece of the room is, or null for the room's own furniture. */
export const listingOfPiece = (id: string) => (id.startsWith(KEPT) ? id.slice(KEPT.length) : null);

/** What removing furniture or arranging the room changes: kept to undo it. */
type LayoutSnap = Pick<AppState, 'rooms' | 'exampleMoves' | 'exampleRemoved' | 'positions' | 'inRoom'>;

/** What is drawn over the room besides the fit: each is a switch above the 3D view. The wheelchair one is
 * `household.mobility`, which also widens the walkways the checks ask for. */
export interface Layers { fengShui: boolean; sun: boolean; qibla: boolean }

interface AppState {
  household: { youngChildren: boolean; mobility: boolean };
  layers: Layers;
  setLayer: (layer: keyof Layers, on: boolean) => void;
  setHousehold: (option: 'youngChildren' | 'mobility', enabled: boolean) => void;
  /** The listing being looked at, or null when none is picked (the room is shown on its own). */
  listingId: string | null;
  view: View;
  /** Where each listing was placed, per room (room id, or EXAMPLE_KEY), then per listing id. */
  positions: Record<string, Record<string, Pos>>;
  /** The user's own rooms, in the order they were made. */
  rooms: Room[];
  /** The room the listings are checked in: one of `rooms`, or null for the example room. */
  roomId: string | null;
  /** Which example room is shown while roomId is null. */
  exampleId: ExampleId;
  /** Look at one of the example rooms, fresh, with its household's needs switched on. */
  selectExample: (id: ExampleId) => void;
  /** The needs switched on in the user's own rooms, put aside while an example shows its household's. */
  ownNeeds: { household: AppState['household']; layers: Layers } | null;
  /** Rooms made during a demo (#/demo): the next demo takes them away again. */
  demoRooms: string[];
  /** #/demo: back to how a demo starts (no demo room, the examples as they come, no needs on). */
  startDemo: () => void;
  /** Furniture moved in the example room (it is not the user's room, so it is never saved as theirs). */
  exampleMoves: Record<string, FixedMove>;
  /** Furniture taken out of the example room. */
  exampleRemoved: string[];
  /** Listings kept in each room (room id, or EXAMPLE_KEY) besides the one being looked at, in the order added:
   *  they stand in the room as furniture, so the next listing is checked with them in. */
  inRoom: Record<string, string[]>;
  /** The last remove or arrange, to undo it (not saved): what it was, what it found, and the layout before it
   *  (null for a message with nothing to undo). */
  undo: { label: string; snap: LayoutSnap | null; notes?: string[] } | null;
  tolerance: number;
  ikeaZone: 'A' | 'B' | 'C' | null;
  includeAssembly: boolean;
  /** Listings read live from screenshots in this browser. */
  extraListings: Listing[];
  /** The listing rail's row of items folded away, so the 3D room is taller (the category tabs stay). */
  railFolded: boolean;
  setRailFolded: (folded: boolean) => void;
  setListing: (id: string | null) => void;
  setView: (v: View) => void;
  /** Place a listing in the room being looked at. */
  setPos: (id: string, p: Pos) => void;
  /** Save a room (a new one is added, one with the same id replaced) and look at it. */
  saveRoom: (r: Room) => void;
  /** Look at one of your rooms, or the example room (null). */
  selectRoom: (id: string | null) => void;
  deleteRoom: (id: string) => void;
  /** Move or turn furniture already in the room (a listing kept in it too). Keeps where the new item was placed. */
  moveFixed: (id: string, p: FixedMove) => void;
  /** Keep a listing in the room being looked at, where it stands now. */
  keepInRoom: (id: string, p: Pos) => void;
  /** Take a kept listing out of the room (it stays in the listings). */
  takeOutOfRoom: (id: string) => void;
  /** Take a piece out of the room: the room's own furniture, or a kept listing (KEPT id). */
  removeFixed: (id: string, label: string) => void;
  /** Put the example room's furniture back as it was. */
  resetExample: () => void;
  /** Move several pieces at once (an arranged room): the room's furniture by id, listings by listing id. */
  applyLayout: (fixed: Record<string, FixedMove>, listings: Record<string, Pos>, label: string, notes?: string[]) => void;
  /** Say something in the room's toast with nothing to undo. */
  notify: (label: string, notes?: string[]) => void;
  undoLast: () => void;
  clearUndo: () => void;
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

/** Back from an example to your own room: the needs you had switched on there, or none (an example's
 *  household is the example's, not yours). */
const ownNeedsBack = (s: AppState): Partial<AppState> => ({
  household: s.ownNeeds?.household ?? { youngChildren: false, mobility: false },
  layers: s.ownNeeds?.layers ?? { fengShui: false, sun: false, qibla: false },
  ownNeeds: null,
});

/** This tab is running a demo (opened at #/demo). */
const DEMO = 'mt-demo';
const inDemo = () => { try { return sessionStorage.getItem(DEMO) === '1'; } catch { return false; } };

type Saved = Pick<AppState, 'household' | 'layers' | 'ownNeeds' | 'demoRooms' | 'listingId' | 'positions' | 'rooms' | 'roomId' | 'exampleId' | 'exampleMoves' | 'exampleRemoved' | 'inRoom' | 'tolerance' | 'ikeaZone' | 'includeAssembly' | 'extraListings' | 'railFolded'>;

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

/** Wheelchair and Children as you last set them in each example room (this visit only): picking the room again keeps them. */
const exampleHousehold: Partial<Record<ExampleId, AppState['household']>> = {};
const snap = (s: AppState): LayoutSnap => ({ rooms: s.rooms, exampleMoves: s.exampleMoves, exampleRemoved: s.exampleRemoved, positions: s.positions, inRoom: s.inRoom });

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      household: { youngChildren: false, mobility: false },
      layers: { fengShui: false, sun: false, qibla: false },
      ownNeeds: null,
      demoRooms: [],
      startDemo: () => set((s) => {
        try { sessionStorage.setItem(DEMO, '1'); localStorage.removeItem('mt-touched'); } catch { /* private mode */ }
        const gone = new Set([...s.demoRooms, EXAMPLE_KEY]);
        const keep = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([k]) => !gone.has(k)));
        return {
          rooms: s.rooms.filter((r) => !gone.has(r.id)), demoRooms: [], positions: keep(s.positions), inRoom: keep(s.inRoom),
          roomId: null, exampleId: 'single', exampleMoves: {}, exampleRemoved: [], undo: null,
          household: { youngChildren: false, mobility: false }, layers: { fengShui: false, sun: false, qibla: false }, ownNeeds: null,
          listingId: LISTINGS[0].id, view: 'muat', ikeaZone: 'A', includeAssembly: false,
          // The demo's own listing, added in an earlier run, goes too.
          extraListings: s.extraListings.filter((l) => l.titleOriginal !== SAVED_LISTING.raw.titleOriginal),
        };
      }),
      setLayer: (layer, on) => set((s) => ({ layers: { ...s.layers, [layer]: on } })),
      setHousehold: (option, enabled) => set((s) => {
        const household = { ...s.household, [option]: enabled };
        if (s.roomId === null) exampleHousehold[s.exampleId] = household; // an example room keeps your switches when you come back to it
        return { household };
      }),
      listingId: LISTINGS[0].id,
      view: 'muat',
      positions: {},
      rooms: [],
      roomId: null,
      exampleId: 'single',
      exampleMoves: {},
      exampleRemoved: [],
      inRoom: {},
      undo: null,
      tolerance: DEFAULT_OPTIONS.tolerance,
      ikeaZone: null,
      includeAssembly: false,
      extraListings: [],
      railFolded: false,
      setRailFolded: (folded) => set({ railFolded: folded }),
      setListing: (id) => set({ listingId: id }),
      setView: (v) => set({ view: v }),
      setPos: (id, p) => set((s) => {
        const k = roomKey(s);
        return { positions: { ...s.positions, [k]: { ...(s.positions[k] ?? {}), [id]: p } } };
      }),
      // A room whose walls, doors, windows or furniture changed invalidates where things were placed in it
      // (and only in it). A new name, direction or place to pray keeps them.
      saveRoom: (made) => set((s) => {
        const old = s.rooms.find((x) => x.id === made.id);
        // A room made in a demo (the wheelchair room): up four floors with a lift, as a wheelchair user's home
        // has to be, so Cost shows delivery to the floor and IKEA's fee if it won't fit in the lift; a usual ceiling.
        const demo = !old && inDemo();
        const r = demo ? { ...made, floor: made.floor ?? 4, hasLift: made.hasLift ?? true, ceiling: made.ceiling ?? 270 } : made;
        const keep = !!old && sameShape(old, r);
        return { rooms: old ? s.rooms.map((x) => (x.id === r.id ? r : x)) : [...s.rooms, r], roomId: r.id, positions: keep ? s.positions : without(s.positions, r.id), ...(s.roomId === null ? ownNeedsBack(s) : {}), ...(demo ? { demoRooms: [...s.demoRooms, r.id] } : {}) };
      }),
      selectRoom: (id) => set((s) => {
        const roomId = id !== null && s.rooms.some((r) => r.id === id) ? id : null;
        return { roomId, ...(s.roomId === null && roomId !== null ? ownNeedsBack(s) : {}) };
      }),
      selectExample: (id) => set((s) => ({
        // Leaving your own room: its needs are put aside, and come back with it.
        ownNeeds: s.roomId !== null ? { household: s.household, layers: s.layers } : s.ownNeeds,
        roomId: null, exampleId: id, undo: null, exampleMoves: {}, exampleRemoved: [],
        positions: without(s.positions, EXAMPLE_KEY), inRoom: without(s.inRoom, EXAMPLE_KEY),
        household: { ...(exampleHousehold[id] ?? (EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0]).household) },
        layers: { fengShui: false, sun: false, qibla: false },
      })),
      deleteRoom: (id) => set((s) => {
        const rooms = s.rooms.filter((r) => r.id !== id);
        const positions = without(s.positions, id);
        const inRoom = without(s.inRoom, id);
        // Deleting the room being looked at moves on to the last one left, or the example room.
        const roomId = s.roomId === id ? (rooms.at(-1)?.id ?? null) : s.roomId;
        return { rooms, positions, inRoom, roomId, undo: null };
      }),
      moveFixed: (id, p) => set((s) => {
        const lid = listingOfPiece(id);
        if (lid) { const k = roomKey(s); return { positions: { ...s.positions, [k]: { ...(s.positions[k] ?? {}), [lid]: { x: p.x, y: p.y, rot: p.rot } } } }; }
        return activeRoom(s)
          ? { rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, fixed: r.fixed.map((f) => (f.id === id ? { ...f, ...p } : f)) } : r)) }
          : { exampleMoves: { ...s.exampleMoves, [id]: p } };
      }),
      keepInRoom: (id, p) => set((s) => {
        const k = roomKey(s), list = s.inRoom[k] ?? [];
        return {
          inRoom: { ...s.inRoom, [k]: list.includes(id) ? list : [...list, id] },
          positions: { ...s.positions, [k]: { ...(s.positions[k] ?? {}), [id]: p } },
        };
      }),
      takeOutOfRoom: (id) => set((s) => {
        const k = roomKey(s);
        return { inRoom: { ...s.inRoom, [k]: (s.inRoom[k] ?? []).filter((x) => x !== id) } };
      }),
      removeFixed: (id, label) => set((s) => {
        const undo = { label: `${label} taken out`, snap: snap(s) };
        const lid = listingOfPiece(id);
        if (lid) { const k = roomKey(s); return { undo, inRoom: { ...s.inRoom, [k]: (s.inRoom[k] ?? []).filter((x) => x !== lid) } }; }
        return activeRoom(s)
          ? { undo, rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, fixed: r.fixed.filter((f) => f.id !== id) } : r)) }
          : { undo, exampleRemoved: s.exampleRemoved.includes(id) ? s.exampleRemoved : [...s.exampleRemoved, id] };
      }),
      resetExample: () => set((s) => ({ undo: { label: 'Example room reset', snap: snap(s) }, exampleMoves: {}, exampleRemoved: [], positions: without(s.positions, EXAMPLE_KEY), inRoom: without(s.inRoom, EXAMPLE_KEY) })),
      applyLayout: (fixed, listings, label, notes) => set((s) => {
        const k = roomKey(s);
        const own = activeRoom(s);
        return {
          undo: { label, snap: snap(s), notes },
          positions: { ...s.positions, [k]: { ...(s.positions[k] ?? {}), ...listings } },
          ...(own
            ? { rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, fixed: r.fixed.map((f) => (fixed[f.id] ? { ...f, ...fixed[f.id] } : f)) } : r)) }
            : { exampleMoves: { ...s.exampleMoves, ...fixed } }),
        };
      }),
      notify: (label, notes) => set({ undo: { label, snap: null, notes } }),
      undoLast: () => set((s) => (s.undo?.snap ? { ...s.undo.snap, undo: null } : { undo: null })),
      clearUndo: () => set({ undo: null }),
      setRoomPrayer: (prayer) => set((s) => (activeRoom(s) ? { rooms: s.rooms.map((r) => (r.id === s.roomId ? { ...r, prayer } : r)) } : {})),
      setTolerance: (t) => set({ tolerance: t }),
      setZone: (z) => set({ ikeaZone: z }),
      setAssembly: (b) => set({ includeAssembly: b }),
      addListing: (l) => set((s) => ({ extraListings: [...s.extraListings.filter((x) => x.id !== l.id), l], listingId: l.id })),
      removeListing: (id) => set((s) => ({
        extraListings: s.extraListings.filter((x) => x.id !== id), listingId: s.listingId === id ? null : s.listingId,
        inRoom: Object.fromEntries(Object.entries(s.inRoom).map(([k, v]) => [k, v.filter((x) => x !== id)])),
      })),
    }),
    {
      name: 'muat-tak-v2',
      version: 1,
      migrate: (old, version) => migrateSaved(old, version) as AppState,
      partialize: (s): Saved => ({ household: s.household, layers: s.layers, ownNeeds: s.ownNeeds, demoRooms: s.demoRooms, listingId: s.listingId, positions: s.positions, rooms: s.rooms, roomId: s.roomId, exampleId: s.exampleId, exampleMoves: s.exampleMoves, exampleRemoved: s.exampleRemoved, inRoom: s.inRoom, tolerance: s.tolerance, ikeaZone: s.ikeaZone, includeAssembly: s.includeAssembly, extraListings: s.extraListings, railFolded: s.railFolded }),
    },
  ),
);

export function allListings(extra: Listing[]): Listing[] {
  return [...LISTINGS, ...CATALOG, ...extra];
}

/** The room to check against: the one of yours you're looking at, or the example while you look around, with
 *  the listings kept in it (all but the one being looked at, which is the new item). Dragging the new item
 *  leaves it the same object, so what is worked out from the room alone isn't worked out again. */
export function useRoom(): Room {
  const room = useApp(activeRoom), moves = useApp((s) => s.exampleMoves), removed = useApp((s) => s.exampleRemoved), exampleId = useApp((s) => s.exampleId);
  // The kept listings and where they stand, as a string: the same text is the same room.
  const kept = useApp((s) => {
    const ids = (s.inRoom[roomKey(s)] ?? []).filter((id) => id !== s.listingId);
    const pos = s.positions[roomKey(s)] ?? {};
    return ids.length ? JSON.stringify(ids.map((id) => [id, pos[id] ?? null])) : '';
  });
  const extra = useApp((s) => s.extraListings);
  return useMemo(() => {
    const base = room ?? withMoves(exampleRoom(exampleId), moves, removed);
    if (!kept) return base;
    const list = JSON.parse(kept) as [string, Pos | null][];
    const positions = Object.fromEntries(list.filter(([, p]) => p).map(([id, p]) => [id, p as Pos]));
    return withKept(base, keptListings(list.map(([id]) => id), extra, null), positions);
  }, [room, moves, removed, exampleId, kept, extra]);
}

/** The same room as useRoom, read from the store outside React (a drag that just ended). */
export function roomFromState(s: AppState): Room {
  return withKept(activeRoom(s) ?? withMoves(exampleRoom(s.exampleId), s.exampleMoves, s.exampleRemoved), keptListings(s.inRoom[roomKey(s)] ?? [], s.extraListings, s.listingId), s.positions[roomKey(s)]);
}

/** The listings kept in the room, without the one being looked at. */
export function keptListings(ids: string[], extra: Listing[], except: string | null): Listing[] {
  if (!ids.length) return [];
  const all = allListings(extra);
  return ids.filter((id) => id !== except).map((id) => all.find((l) => l.id === id)).filter((l): l is Listing => !!l);
}

/** The example room as moved and thinned out in this browser. */
export function withMoves(room: Room, moves: Record<string, FixedMove> | undefined, removed: string[] = []): Room {
  if ((!moves || Object.keys(moves).length === 0) && !removed.length) return room;
  return { ...room, fixed: room.fixed.filter((f) => !removed.includes(f.id)).map((f) => (moves?.[f.id] ? { ...f, ...moves[f.id] } : f)) };
}

/** The room with the kept listings stood in it as furniture: each where it was placed, or (never placed in
 *  this room yet) on its best spot among the rest. Labels are the kind of thing ("Wardrobe 2" when the room
 *  already has a wardrobe), so the checks read "the walkway to the wardrobe 2". */
export function withKept(room: Room, listings: Listing[], positions: Record<string, Pos> | undefined): Room {
  if (!listings.length) return room;
  const fixed = [...room.fixed];
  for (const l of listings) {
    const base = itemOf(l);
    if (!base) continue;
    const kind = KIND_LABEL[l.kind];
    let label = kind, n = 1;
    while (fixed.some((f) => f.label === label)) label = `${kind} ${++n}`;
    const at = positions?.[l.id] ?? findBestSpot({ ...room, fixed }, base)?.placed ?? { x: room.width / 2, y: room.depth / 2, rot: 0 as const };
    fixed.push({
      id: keptId(l.id), label, kind: l.kind, x: at.x, y: at.y, rot: at.rot, l: base.l, w: base.w, h: base.h,
      accessDepth: base.accessDepth, colour: l.colour, glb: l.model?.glb, listingId: l.id,
    });
  }
  return { ...room, fixed };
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
