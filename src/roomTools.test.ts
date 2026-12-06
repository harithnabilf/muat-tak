// Several listings in one room, taking furniture out, arranging, and undo: the store's side of it.
import { beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from './data/fixtures';
import { LISTINGS } from './data/listings';
import type { Room } from './data/types';
import { EXAMPLE_KEY, keptId, keptListings, roomFromState, useApp, withKept, withMoves } from './store';

const sofa = LISTINGS.find((l) => l.kind === 'sofa')!;
const bookcase = LISTINGS.find((l) => l.kind === 'bookcase')!;
const mine: Room = { ...EXAMPLE_ROOM, id: 'mine', name: 'Mine', placeholder: false };

beforeEach(() => {
  useApp.setState({ rooms: [], roomId: null, positions: {}, exampleMoves: {}, exampleRemoved: [], inRoom: {}, undo: null, listingId: bookcase.id, extraListings: [] });
});

describe('listings kept in the room', () => {
  it('stand in the room as furniture where they were put, except the one being looked at', () => {
    useApp.getState().keepInRoom(sofa.id, { x: 100, y: 50, rot: 0 });
    const s = useApp.getState();
    expect(s.inRoom[EXAMPLE_KEY]).toEqual([sofa.id]);
    const r = roomFromState(s);
    const kept = r.fixed.find((f) => f.id === keptId(sofa.id))!;
    expect(kept).toMatchObject({ x: 100, y: 50, rot: 0, kind: 'sofa', label: 'Sofa', listingId: sofa.id, glb: sofa.model?.glb });
    // Looking at the sofa itself: it is the new item, not furniture.
    useApp.getState().setListing(sofa.id);
    expect(roomFromState(useApp.getState()).fixed.some((f) => f.listingId)).toBe(false);
  });

  it('move with the room furniture moves, and leave with Take out', () => {
    useApp.getState().keepInRoom(sofa.id, { x: 100, y: 50, rot: 0 });
    useApp.getState().moveFixed(keptId(sofa.id), { x: 120, y: 60, rot: 90 });
    expect(useApp.getState().positions[EXAMPLE_KEY][sofa.id]).toEqual({ x: 120, y: 60, rot: 90 });
    useApp.getState().takeOutOfRoom(sofa.id);
    expect(useApp.getState().inRoom[EXAMPLE_KEY]).toEqual([]);
  });

  it('get a label of their own when the room already has one of the kind, and a spot when they have none', () => {
    const wardrobe = LISTINGS.find((l) => l.kind === 'wardrobe')!;
    const r = withKept(EXAMPLE_ROOM, [wardrobe], undefined);
    const f = r.fixed.find((x) => x.listingId === wardrobe.id)!;
    expect(f.label).toBe('Wardrobe 2');
    expect(f.x).toBeGreaterThan(0);
    expect(keptListings([sofa.id, 'gone', bookcase.id], [], bookcase.id).map((l) => l.id)).toEqual([sofa.id]);
  });
});

describe('taking furniture out, and undo', () => {
  it('takes a piece out of your own room and puts it back on Undo', () => {
    useApp.setState({ rooms: [mine], roomId: 'mine' });
    useApp.getState().removeFixed('wardrobe', 'Wardrobe');
    expect(useApp.getState().rooms[0].fixed.map((f) => f.id)).toEqual(['bed']);
    expect(useApp.getState().undo?.label).toBe('Wardrobe taken out');
    useApp.getState().undoLast();
    expect(useApp.getState().rooms[0].fixed.map((f) => f.id)).toEqual(['bed', 'wardrobe']);
    expect(useApp.getState().undo).toBeNull();
  });

  it('never changes the example room itself, and resets it', () => {
    useApp.getState().removeFixed('bed', 'Bed');
    const s = useApp.getState();
    expect(s.exampleRemoved).toEqual(['bed']);
    expect(withMoves(EXAMPLE_ROOM, s.exampleMoves, s.exampleRemoved).fixed.map((f) => f.id)).toEqual(['wardrobe']);
    expect(EXAMPLE_ROOM.fixed).toHaveLength(2);
    useApp.getState().resetExample();
    expect(useApp.getState().exampleRemoved).toEqual([]);
  });

  it('takes a kept listing out the same way', () => {
    useApp.getState().keepInRoom(sofa.id, { x: 100, y: 50, rot: 0 });
    useApp.getState().removeFixed(keptId(sofa.id), 'Sofa');
    expect(useApp.getState().inRoom[EXAMPLE_KEY]).toEqual([]);
    useApp.getState().undoLast();
    expect(useApp.getState().inRoom[EXAMPLE_KEY]).toEqual([sofa.id]);
  });

  it('moves everything at once when arranged, as one step to undo', () => {
    useApp.setState({ rooms: [mine], roomId: 'mine' });
    useApp.getState().applyLayout({ bed: { x: 200, y: 245, rot: 270 } }, { [bookcase.id]: { x: 40, y: 14, rot: 0 } }, 'Arranged', ['Narrowest walkway 75 cm.']);
    let s = useApp.getState();
    expect(s.rooms[0].fixed.find((f) => f.id === 'bed')).toMatchObject({ x: 200 });
    expect(s.positions.mine[bookcase.id]).toEqual({ x: 40, y: 14, rot: 0 });
    expect(s.undo?.notes).toEqual(['Narrowest walkway 75 cm.']);
    s.undoLast();
    s = useApp.getState();
    expect(s.rooms[0].fixed.find((f) => f.id === 'bed')).toMatchObject({ x: 45 });
    expect(s.positions.mine).toBeUndefined();
  });
});
