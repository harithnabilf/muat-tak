import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from './fixtures';
import { decodeRoom, encodeRoom, exampleCount, measuredSummary, roomFacts, validRoom } from './roomShare';
import type { Room } from './types';

const room: Room = { ...EXAMPLE_ROOM, placeholder: false };
const code = (x: unknown) => btoa(JSON.stringify(x)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('Room share links', () => {
  it('keeps every measuring method, the floor plan included, through a link', () => {
    const measured = { width: 'plan', depth: 'photo', ceiling: 'measure-app', [`door:${room.doors[0].id}:width`]: 'camera' } as const;
    const back = decodeRoom(encodeRoom({ ...room, measured }));
    expect(back?.measured).toEqual(measured);
    expect(measuredSummary(back!.measured)).toBe("1 length with the phone camera, 1 with Apple's Measure app, 1 from a photo with an A4 sheet, 1 from a floor plan");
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
