import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { FixedItem, Room } from '../data/types';
import { arrangeRoom, type Needs } from './arrange';
import { childPenalty } from './children';
import { bedFindings } from './fengShui';
import { accessZone, evaluateRoom, footprint, WHEELCHAIR_WALKWAY } from './roomChecks';
import { parseLength, planToRoom, previewRoom } from '../plan/planGeom';
import { normalisePlan, seedFromReading } from '../plan/planRead';
import { BEDROOM_PLAN } from '../plan/bedroomPlan';
import { sunOver } from './sun';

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

  it('keeps a chair at its desk: the bedroom plan’s chair goes wherever the desk goes', () => {
    const reading = normalisePlan(BEDROOM_PLAN.raw, BEDROOM_PLAN.image);
    const s = seedFromReading(reading.rooms[0]);
    const made = planToRoom(s.corners, s.door!, parseLength(s.doorText, s.unit), parseLength(s.sideText, s.unit), { doors: s.doors, windows: s.windows, furniture: s.furniture }, true);
    if (!made.ok) throw new Error(made.problem);
    const room = previewRoom(made.room, 'p-');
    const desk0 = room.fixed.find((f) => f.kind === 'desk')!, chair0 = room.fixed.find((f) => f.kind === 'chair')!;
    const out = arrangeRoom(room, room.fixed, { ...NONE, wheelchair: true });
    expect(out.stuck).toEqual([]);
    const r = apply(room, out.moves);
    const desk = r.fixed.find((f) => f.id === desk0.id)!, chair = r.fixed.find((f) => f.id === chair0.id)!;
    expect(out.moves[desk0.id]).toBeDefined();
    // Still in front of the desk, turned the same way relative to it, and pushed in against its front.
    const z = accessZone(desk), c = footprint(chair), d = footprint(desk);
    expect(c.x0 < z.x1 && z.x0 < c.x1 && c.y0 < z.y1 && z.y0 < c.y1).toBe(true);
    expect((chair.rot - desk.rot + 360) % 360).toBe((chair0.rot - desk0.rot + 360) % 360);
    expect(Math.max(d.x0 - c.x1, c.x0 - d.x1, d.y0 - c.y1, c.y0 - d.y1)).toBeCloseTo(0);
    for (const f of r.fixed) for (const g of r.fixed) if (f !== g) expect(overlap(f, g)).toBe(false);
  });

  it('with the chair at the desk, still keeps the demo room clear in the afternoon sun', () => {
    // The bedroom plan's room as the app makes it (typical sizes), facing west, with the KLIPPAN sofa in it.
    const room: Room = {
      ...EXAMPLE_ROOM, id: 'plan', fixed: [], heading: 270,
      doors: [{ id: 'd', label: 'Room door', wall: 0, offset: 210, width: 76, hinge: 'end', swingsIn: true }],
      windows: [{ id: 'w', wall: 2, offset: 70, width: 120, sill: null, bearing: null }],
    };
    const pieces: FixedItem[] = [
      { id: 'bed', kind: 'bed', label: 'bed', x: 95, y: 45, l: 190, w: 90, rot: 0, h: 45, accessDepth: 55 },
      { id: 'desk', kind: 'desk', label: 'Desk', x: 168, y: 300, l: 120, w: 50, rot: 180, h: 75, accessDepth: 70 },
      { id: 'chair', kind: 'chair', label: 'chair', x: 168, y: 245, l: 41, w: 40, rot: 180, h: 90, accessDepth: 30 },
      { id: 'wardrobe', kind: 'wardrobe', label: 'wardrobe', x: 262.5, y: 212, l: 90, w: 55, rot: 90, h: 180, accessDepth: 60, frontDoors: { count: 2, width: 45 } },
      { id: 'sofa', kind: 'sofa', label: 'KLIPPAN', x: 88.5, y: 296, l: 177, w: 88, rot: 180, h: 66, accessDepth: 55 },
    ];
    const sun = sunOver(room, new Date('2026-12-06T12:00:00+08:00'))!;
    const out = arrangeRoom(room, pieces, { ...NONE, sun });
    const r = apply({ ...room, fixed: pieces }, out.moves);
    const res = evaluateRoom(r, null);
    // Every way is clear but the strip behind the chair itself (30 cm deep, so about 55 cm on the 5 cm grid).
    res.walkways.forEach((w, i) => { if (r.fixed[i]?.id !== 'chair') expect(w.width).toBeGreaterThanOrEqual(60); });
    const z = accessZone(r.fixed.find((f) => f.id === 'desk')!), c = footprint(r.fixed.find((f) => f.id === 'chair')!);
    expect(c.x0 < z.x1 && z.x0 < c.x1 && c.y0 < z.y1 && z.y0 < c.y1).toBe(true);
  });

  it('says so when a piece has no room at all', () => {
    const huge: FixedItem = { id: 'huge', label: 'Huge', kind: 'other', x: 150, y: 150, l: 400, w: 400, h: 50, rot: 0, accessDepth: 0 };
    const out = arrangeRoom(EXAMPLE_ROOM, [...EXAMPLE_ROOM.fixed, huge], NONE);
    expect(out.stuck).toEqual(['huge']);
    expect(out.notes.join(' ')).toMatch(/No room left for the huge/);
  });
});
