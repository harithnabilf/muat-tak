import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import { useApp, withMoves } from '../store';
import { placeOnFloor, turnOnFloor } from './place';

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

describe('turnOnFloor', () => {
  it('turns 90° and moves only as far as needed to stay inside', () => {
    // 200 × 60 against the left wall, turned: now 60 wide and 200 deep.
    expect(turnOnFloor(room, { l: 200, w: 60, rot: 0, x: 100, y: 30 })).toEqual({ x: 100, y: 100, rot: 90 });
    expect(turnOnFloor(room, { l: 200, w: 60, rot: 270, x: 150, y: 170 })).toEqual({ x: 150, y: 170, rot: 0 });
  });
});

describe('moving room furniture', () => {
  it('moves a piece in the user room without forgetting where the new item was placed', () => {
    useApp.setState({ room: { ...EXAMPLE_ROOM, placeholder: false }, positions: { sofa: { x: 100, y: 100, rot: 0 } }, exampleMoves: {} });
    useApp.getState().moveFixed('bed', { x: 150, y: 245, rot: 270 });
    const s = useApp.getState();
    expect(s.room!.fixed.find((f) => f.id === 'bed')).toMatchObject({ x: 150, y: 245, rot: 270 });
    expect(s.positions.sofa).toEqual({ x: 100, y: 100, rot: 0 });
  });
  it('keeps moves in the example room apart, so it never becomes the user room', () => {
    useApp.setState({ room: null, positions: {}, exampleMoves: {} });
    useApp.getState().moveFixed('wardrobe', { x: 100, y: 30, rot: 0 });
    const s = useApp.getState();
    expect(s.room).toBeNull();
    const moved = withMoves(EXAMPLE_ROOM, s.exampleMoves);
    expect(moved.fixed.find((f) => f.id === 'wardrobe')).toMatchObject({ x: 100, y: 30, rot: 0 });
    expect(moved.fixed.find((f) => f.id === 'bed')).toEqual(EXAMPLE_ROOM.fixed[0]);
    expect(EXAMPLE_ROOM.fixed[1].x).toBe(272.5);
  });
});
