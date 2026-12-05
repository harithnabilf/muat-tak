import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import { activeRoom, EXAMPLE_KEY, migrateSaved, newRoomId, nextRoomName, useApp, withMoves } from '../store';
import { followOnFloor, placeOnFloor, turnOnFloor } from './place';

const room = { width: 300, depth: 340 };

describe('placeOnFloor', () => {
  it('snaps the centre to the 5 cm grid', () => {
    expect(placeOnFloor(room, { l: 100, w: 50, rot: 0 }, 151.4, 172.6)).toEqual([150, 175]);
  });
  it('keeps the footprint inside the walls, turned or not', () => {
    expect(placeOnFloor(room, { l: 100, w: 50, rot: 0 }, -40, 900)).toEqual([50, 315]);
    expect(placeOnFloor(room, { l: 100, w: 50, rot: 90 }, -40, 900)).toEqual([25, 290]);
  });
  it('pushes a piece within 8 cm of a wall against it', () => {
    expect(placeOnFloor(room, { l: 100, w: 50, rot: 0 }, 55, 100)).toEqual([50, 100]);
    expect(placeOnFloor(room, { l: 100, w: 50, rot: 0 }, 60, 100)).toEqual([60, 100]);
  });
  it('centres a piece wider than the room instead of putting it through a wall', () => {
    expect(placeOnFloor(room, { l: 400, w: 50, rot: 0 }, 20, 100)).toEqual([150, 100]);
  });
});

describe('followOnFloor', () => {
  it('follows the pointer off the grid, inside the walls', () => {
    expect(followOnFloor(room, { l: 100, w: 50, rot: 0 }, 151.4, 172.6)).toEqual([151.4, 172.6]);
    expect(followOnFloor(room, { l: 100, w: 50, rot: 0 }, -40, 900)).toEqual([50, 315]);
    expect(followOnFloor(room, { l: 100, w: 50, rot: 0 }, 400, 400)).toEqual([250, 315]);
  });
  it('is against a wall exactly when it would land against it', () => {
    expect(followOnFloor(room, { l: 100, w: 50, rot: 0 }, 57.4, 100)).toEqual([50, 100]); // lands at 55: within 8 cm, pushed to the wall
    expect(followOnFloor(room, { l: 100, w: 50, rot: 0 }, 57.6, 100)).toEqual([57.6, 100]); // lands at 60, off the wall
  });
  it('lands at most half a grid step (2.5 cm) from where it was drawn', () => {
    for (const rot of [0, 90] as const) {
      for (let x = -20; x <= 320; x += 0.7) {
        for (const y of [3, 31.2, 48.9, 170.3, 301.6, 338]) {
          const [fx, fy] = followOnFloor(room, { l: 100, w: 50, rot }, x, y);
          const [px, py] = placeOnFloor(room, { l: 100, w: 50, rot }, x, y);
          expect(Math.abs(fx - px)).toBeLessThanOrEqual(2.5 + 1e-9);
          expect(Math.abs(fy - py)).toBeLessThanOrEqual(2.5 + 1e-9);
        }
      }
    }
  });
});

describe('turnOnFloor', () => {
  it('turns 90° and moves only as far as needed to stay inside', () => {
    // 200 × 60 against the left wall, turned: now 60 wide and 200 deep.
    expect(turnOnFloor(room, { l: 200, w: 60, rot: 0, x: 100, y: 30 })).toEqual({ x: 100, y: 100, rot: 90 });
    expect(turnOnFloor(room, { l: 200, w: 60, rot: 270, x: 150, y: 170 })).toEqual({ x: 150, y: 170, rot: 0 });
  });
});

describe('moving room furniture', () => {
  const mine = { ...EXAMPLE_ROOM, id: 'mine', placeholder: false };
  it('moves a piece in the user room without forgetting where the new item was placed', () => {
    useApp.setState({ rooms: [mine], roomId: 'mine', positions: { mine: { sofa: { x: 100, y: 100, rot: 0 } } }, exampleMoves: {} });
    useApp.getState().moveFixed('bed', { x: 150, y: 245, rot: 270 });
    const s = useApp.getState();
    expect(activeRoom(s)!.fixed.find((f) => f.id === 'bed')).toMatchObject({ x: 150, y: 245, rot: 270 });
    expect(s.positions.mine.sofa).toEqual({ x: 100, y: 100, rot: 0 });
  });
  it('keeps moves in the example room apart, so it never becomes the user room', () => {
    useApp.setState({ rooms: [mine], roomId: null, positions: {}, exampleMoves: {} });
    useApp.getState().moveFixed('wardrobe', { x: 100, y: 30, rot: 0 });
    const s = useApp.getState();
    expect(activeRoom(s)).toBeNull();
    expect(s.rooms[0].fixed).toEqual(EXAMPLE_ROOM.fixed);
    const moved = withMoves(EXAMPLE_ROOM, s.exampleMoves);
    expect(moved.fixed.find((f) => f.id === 'wardrobe')).toMatchObject({ x: 100, y: 30, rot: 0 });
    expect(moved.fixed.find((f) => f.id === 'bed')).toEqual(EXAMPLE_ROOM.fixed[0]);
    expect(EXAMPLE_ROOM.fixed[1].x).toBe(272.5);
  });
});

describe('several rooms', () => {
  const a = { ...EXAMPLE_ROOM, id: 'a', name: 'Bedroom', placeholder: false };
  const b = { ...EXAMPLE_ROOM, id: 'b', name: 'Living room', placeholder: false, width: 400 };
  it('keeps where a listing was placed in each room apart', () => {
    useApp.setState({ rooms: [], roomId: null, positions: {}, exampleMoves: {} });
    useApp.getState().saveRoom(a);
    useApp.getState().setPos('sofa', { x: 100, y: 50, rot: 0 });
    useApp.getState().saveRoom(b);
    expect(useApp.getState().roomId).toBe('b');
    useApp.getState().setPos('sofa', { x: 300, y: 50, rot: 90 });
    const s = useApp.getState();
    expect(s.rooms.map((r) => r.name)).toEqual(['Bedroom', 'Living room']);
    expect(s.positions.a.sofa).toEqual({ x: 100, y: 50, rot: 0 });
    expect(s.positions.b.sofa).toEqual({ x: 300, y: 50, rot: 90 });
  });
  it('switches rooms, falls back to the example for an unknown one, and moves on when the active room is deleted', () => {
    useApp.getState().selectRoom('a');
    expect(activeRoom(useApp.getState())?.name).toBe('Bedroom');
    useApp.getState().selectRoom('gone');
    expect(useApp.getState().roomId).toBeNull();
    useApp.getState().selectRoom('a');
    useApp.getState().deleteRoom('a');
    const s = useApp.getState();
    expect(s.rooms.map((r) => r.id)).toEqual(['b']);
    expect(s.roomId).toBe('b');
    expect(s.positions.a).toBeUndefined();
    useApp.getState().deleteRoom('b');
    expect(useApp.getState().roomId).toBeNull();
  });
  it('saving an edited room replaces it and forgets where things were placed in it only', () => {
    useApp.setState({ rooms: [a, b], roomId: 'a', positions: { a: { sofa: { x: 1, y: 1, rot: 0 } }, b: { sofa: { x: 2, y: 2, rot: 0 } } } });
    useApp.getState().saveRoom({ ...a, width: 320 });
    const s = useApp.getState();
    expect(s.rooms).toHaveLength(2);
    expect(s.rooms[0].width).toBe(320);
    expect(s.positions.a).toBeUndefined();
    expect(s.positions.b.sofa).toEqual({ x: 2, y: 2, rot: 0 });
  });
  it('a new name, direction or place to pray keeps where things were placed', () => {
    useApp.setState({ rooms: [a, b], roomId: 'a', positions: { a: { sofa: { x: 1, y: 1, rot: 0 } } } });
    useApp.getState().saveRoom({ ...structuredClone(a), name: 'Main bedroom', heading: 90 });
    expect(useApp.getState().positions.a.sofa).toEqual({ x: 1, y: 1, rot: 0 });
    useApp.getState().saveRoom({ ...a, fixed: a.fixed.map((f, i) => (i === 0 ? { ...f, x: f.x + 10 } : f)) });
    expect(useApp.getState().positions.a).toBeUndefined();
  });
  it('new rooms get their own id and the next free name', () => {
    expect(newRoomId([a, b])).not.toMatch(/^(a|b)$/);
    expect(nextRoomName([])).toBe('My room');
    expect(nextRoomName([a, b])).toBe('Room 3');
    expect(nextRoomName([a, { ...b, name: 'Room 3' }])).toBe('Room 4');
  });
});

describe('a room saved before there could be several', () => {
  it('becomes the first of your rooms, with what was placed in it', () => {
    const old = { room: { ...EXAMPLE_ROOM, id: 'my-room', name: 'Your room', placeholder: false }, positions: { sofa: { x: 10, y: 20, rot: 90 } }, tolerance: 3, listingId: 'x' };
    const m = migrateSaved(old, 0);
    expect(m.rooms).toHaveLength(1);
    expect(m.roomId).toBe('my-room');
    expect(m.positions).toEqual({ 'my-room': { sofa: { x: 10, y: 20, rot: 90 } } });
    expect(m.tolerance).toBe(3);
    expect('room' in m).toBe(false);
  });
  it('without a room, what was placed stays with the example room', () => {
    const m = migrateSaved({ room: null, positions: { sofa: { x: 10, y: 20, rot: 0 } } }, 0);
    expect(m.rooms).toEqual([]);
    expect(m.roomId).toBeNull();
    expect(m.positions).toEqual({ [EXAMPLE_KEY]: { sofa: { x: 10, y: 20, rot: 0 } } });
    expect(migrateSaved(undefined, 0)).toMatchObject({ rooms: [], roomId: null, positions: {} });
  });
});
