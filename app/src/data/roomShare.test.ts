import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from './fixtures';
import { currentMarks, decodeRoom, encodeRoom, exampleCount, exampleKeys, measuredSummary, roomFacts, validRoom } from './roomShare';
import type { Room } from './types';

const room: Room = { ...EXAMPLE_ROOM, placeholder: false };
const code = (x: unknown) => btoa(JSON.stringify(x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('Room share links', () => {
  it('keeps how each length was measured (floor plan or typed) through a link', () => {
    const measured = { width: 'plan', depth: 'plan', ceiling: 'typed', [`door:${room.doors[0].id}:width`]: 'typed' } as const;
    const back = decodeRoom(encodeRoom({ ...room, measured }));
    expect(back?.measured).toEqual(measured);
    expect(measuredSummary(back!.measured)).toBe('2 lengths from a floor plan');
  });

  it('reads lengths saved with the removed camera, Measure app and photo methods as typed', () => {
    const door = `door:${room.doors[0].id}:width`;
    const back = decodeRoom(code({ ...room, schema: 2, measured: { width: 'camera', depth: 'photo', ceiling: 'measure-app', [door]: 'camera', 'win:x:width': 'plan' } }));
    expect(back?.measured).toEqual({ width: 'typed', depth: 'typed', ceiling: 'typed', [door]: 'typed', 'win:x:width': 'plan' });
    expect(measuredSummary(back!.measured)).toBe('1 length from a floor plan');
    // A door measured with the camera is still the user's own size, not our example.
    expect(exampleKeys(back!).filter((k) => !back!.measured?.[k])).not.toContain(door);
    expect(currentMarks(null)).toEqual({});
  });

  it('drops an unknown measuring method instead of breaking the labels', () => {
    const back = decodeRoom(code({ ...room, measured: { width: 'laser', depth: 'plan' } }));
    expect(back?.measured).toEqual({ depth: 'plan' });
  });

  it('refuses links that would crash the checks', () => {
    expect(decodeRoom(code({ ...room, doors: [{ id: 'x' }] }))).toBeNull();
    expect(decodeRoom(code({ ...room, width: 1e6 }))).toBeNull();
    expect(decodeRoom(code({ ...room, depth: -5 }))).toBeNull();
    expect(decodeRoom(code({ ...room, doors: [{ ...room.doors[0], wall: 7 }] }))).toBeNull();
    expect(decodeRoom(code({ ...room, fixed: [{ ...room.fixed[0], rot: 45 }] }))).toBeNull();
    expect(decodeRoom(code({ ...room, windows: [{ ...(room.windows[0] ?? { id: 'w', wall: 2, offset: 50, sill: null, bearing: null }), width: 'wide' }] }))).toBeNull();
    expect(decodeRoom(code({ ...room, ceiling: Number.MAX_VALUE }))).toBeNull();
    expect(decodeRoom(code(['not', 'a', 'room']))).toBeNull();
    expect(decodeRoom('%%%')).toBeNull();
  });

  it('keeps the example-size flag through a link', () => {
    expect(decodeRoom(encodeRoom({ ...room, schema: 2 }))?.schema).toBe(2);
  });

  it('accepts a sound room unchanged', () => {
    expect(validRoom(JSON.parse(JSON.stringify(room)))).toMatchObject({ width: room.width, depth: room.depth, doors: room.doors, fixed: room.fixed });
  });

  it('counts sizes that are still our examples and says so', () => {
    const r: Room = { ...room, measured: {}, schema: 2 };
    expect(exampleCount({ ...room, measured: {} })).toBe(0); // rooms saved before example sizes existed
    const n = exampleCount(r);
    expect(n).toBe(room.doors.length * 2 + room.windows.length * 2 + room.fixed.length * 3);
    expect(roomFacts(r).at(-1)).toMatch(/still our example, not measured/);
  });
});
