import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { FixedItem, Room } from '../data/types';
import { arrangeRoom, type Needs } from './arrange';
import { childPenalty } from './children';
import { bedFindings } from './fengShui';
import { evaluateRoom, footprint, WHEELCHAIR_WALKWAY } from './roomChecks';

const NONE: Needs = { wheelchair: false, fengShui: false, sun: null, children: false, qibla: false };
const overlap = (a: FixedItem, b: FixedItem) => { const p = footprint(a), q = footprint(b); return p.x0 < q.x1 - 0.01 && q.x0 < p.x1 - 0.01 && p.y0 < q.y1 - 0.01 && q.y0 < p.y1 - 0.01; };
const apply = (room: Room, moves: ReturnType<typeof arrangeRoom>['moves']): Room => ({ ...room, fixed: room.fixed.map((f) => ({ ...f, ...moves[f.id] })) });

// The example room with a desk and a chest of drawers dropped in the middle of the floor.
const messy: Room = {
  ...EXAMPLE_ROOM,
  fixed: [
    ...EXAMPLE_ROOM.fixed,
    { id: 'desk', label: 'Desk', kind: 'desk', x: 150, y: 170, l: 120, w: 60, h: 75, rot: 0, accessDepth: 70 },
    { id: 'drawers', label: 'Drawers', kind: 'drawers', x: 150, y: 90, l: 80, w: 45, h: 100, rot: 0, accessDepth: 55 },
  ],
};

describe('arrange the room', () => {
  it('puts every piece inside the walls, apart, with every door opening and a way to everything', () => {
    const out = arrangeRoom(messy, messy.fixed, NONE);
    expect(out.stuck).toEqual([]);
    const r = apply(messy, out.moves);
    for (const f of r.fixed) {
      const b = footprint(f);
      expect(b.x0).toBeGreaterThanOrEqual(-0.01); expect(b.y0).toBeGreaterThanOrEqual(-0.01);
      expect(b.x1).toBeLessThanOrEqual(r.width + 0.01); expect(b.y1).toBeLessThanOrEqual(r.depth + 0.01);
      for (const g of r.fixed) if (g !== f) expect(overlap(f, g)).toBe(false);
    }
    const res = evaluateRoom(r, null);
    expect(res.swings.every((s) => s.maxAngle >= 90)).toBe(true);
    expect(res.walkways.every((w) => w.width !== null)).toBe(true);
    // Better than the desk and drawers left in the middle of the floor.
    const before = evaluateRoom(messy, null);
    const narrow = (x: typeof res) => Math.min(...x.walkways.map((w) => w.width ?? 0));
    expect(narrow(res)).toBeGreaterThanOrEqual(narrow(before));
    expect(out.narrowest).toBe(narrow(res));
  });

  it('is the same every time for the same room', () => {
    expect(arrangeRoom(messy, messy.fixed, NONE).moves).toEqual(arrangeRoom(messy, messy.fixed, NONE).moves);
  });

  it('with Feng Shui on, gives the bed a solid wall behind its head and keeps its foot off the door', () => {
    const out = arrangeRoom(EXAMPLE_ROOM, EXAMPLE_ROOM.fixed, { ...NONE, fengShui: true });
    const r = apply(EXAMPLE_ROOM, out.moves);
    const bed = r.fixed.find((f) => f.kind === 'bed')!;
    const warn = bedFindings(r, bed).filter((f) => f.tone === 'warn').map((f) => f.label);
    expect(warn).not.toContain('No solid wall behind the head');
    expect(warn).not.toContain('Bed foot faces the door');
  });

  it('with Children on, leaves nothing to climb to the window and tall storage against a wall', () => {
    // The example's bed stands under its window to begin with.
    const out = arrangeRoom(messy, messy.fixed, { ...NONE, children: true });
    const r = apply(messy, out.moves);
    for (const f of r.fixed) expect(childPenalty(r, f)).toBe(0);
  });

  it('with a wheelchair, asks for 90 cm and says when the door is what keeps the way narrower', () => {
    const out = arrangeRoom(EXAMPLE_ROOM, EXAMPLE_ROOM.fixed, { ...NONE, wheelchair: true });
    const r = apply(EXAMPLE_ROOM, out.moves);
    expect(evaluateRoom(r, null, 3, WHEELCHAIR_WALKWAY).walkways.every((w) => w.width !== null)).toBe(true);
    // The example room's door is 76 cm: no layout makes the way in wider.
    expect(out.notes.join(' ')).toMatch(/as wide as the door/);
  });

  it('says so when a piece has no room at all', () => {
    const huge: FixedItem = { id: 'huge', label: 'Huge', kind: 'other', x: 150, y: 150, l: 400, w: 400, h: 50, rot: 0, accessDepth: 0 };
    const out = arrangeRoom(EXAMPLE_ROOM, [...EXAMPLE_ROOM.fixed, huge], NONE);
    expect(out.stuck).toEqual(['huge']);
    expect(out.notes.join(' ')).toMatch(/No room left for the huge/);
  });
});
