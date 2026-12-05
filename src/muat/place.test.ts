import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import { useApp, withMoves } from '../store';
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
