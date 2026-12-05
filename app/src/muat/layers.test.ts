import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { Room } from '../data/types';
import { bedFindings, bedTips, deskFindings, fengShuiFindings } from './fengShui';
import { doorWidths, turningSpace, wheelchairFloor, wheelchairMarks } from './layers';
import { CELL, evaluateRoom, findBestSpot, WHEELCHAIR_WALKWAY, type Placed } from './roomChecks';

const room = (over: Partial<Room> = {}): Room => ({
  ...EXAMPLE_ROOM, id: 't', width: 300, depth: 300, fixed: [], windows: [],
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 100, width: 100, hinge: 'start', swingsIn: false }],
  ...over,
});
const cellAt = (r: Room, x: number, y: number) => Math.floor(y / CELL) * Math.round(r.width / CELL) + Math.floor(x / CELL);
const box = (id: string, x: number, y: number, l: number, w: number): Room['fixed'][number] => ({ id, label: id, kind: 'other', x, y, l, w, h: 80, rot: 0, accessDepth: 0 });

describe('the wheelchair layer', () => {
  it('tints the open floor green and says a 150 cm turn fits', () => {
    const r = room(), res = evaluateRoom(r, null, 3, WHEELCHAIR_WALKWAY);
    const floor = wheelchairFloor(r, res.clearance)!;
    expect(floor.tones[cellAt(r, 150, 150)]).toBe(1);
    expect(turningSpace(res)).toMatchObject({ ok: true });
    expect(wheelchairMarks(r, res).some((m) => m.kind === 'ring' && m.tone === 'good')).toBe(true);
  });
  it('tints amber past an 85 cm gap, and nothing past a 60 cm one', () => {
    // A long piece across the room at y = 150 leaves a gap on the right.
    const gap = (g: number) => room({ fixed: [box('wall', (300 - g) / 2, 150, 300 - g, 20)] });
    const r85 = gap(85), f85 = wheelchairFloor(r85, evaluateRoom(r85, null).clearance)!;
    expect(f85.tones[cellAt(r85, 150, 250)]).toBe(2);
    const r60 = gap(60), f60 = wheelchairFloor(r60, evaluateRoom(r60, null).clearance)!;
    expect(f60.tones[cellAt(r60, 150, 250)]).toBe(0);
    expect(f60.tones[cellAt(r60, 150, 60)]).toBe(1); // this side of the piece is still open
  });
  it('a narrow room has no 150 cm turn', () => {
    const r = room({ width: 140, doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 20, width: 90, hinge: 'start', swingsIn: false }] });
    const t = turningSpace(evaluateRoom(r, null))!;
    expect(t.ok).toBe(false);
    expect(t.d).toBeLessThanOrEqual(140);
  });
  it('says which doors are too narrow for a chair', () => {
    const r = room({ doors: [{ id: 'a', label: 'A', wall: 0, offset: 10, width: 76, hinge: 'start', swingsIn: false }, { id: 'b', label: 'B', wall: 1, offset: 10, width: 85, hinge: 'start', swingsIn: false }] });
    expect(doorWidths(r).map((d) => d.ok)).toEqual([false, true]);
  });
});

describe('walkways only as narrow as the door', () => {
  const desk: Placed = { id: 'new', label: 'Desk', x: 60, y: 260, l: 120, w: 60, h: 73, rot: 180, accessDepth: 70 };
  it('are the room’s, not the new item’s, when a wheelchair needs more than the door gives', () => {
    // The example room's door is 76 cm: every way in is about 75 cm, under the 80 cm a chair needs.
    const r = evaluateRoom({ ...EXAMPLE_ROOM, fixed: [] }, desk, 3, WHEELCHAIR_WALKWAY);
    const own = r.walkways.find((w) => w.target === 'the new desk')!;
    expect(own.byDoor).toBe(true);
    expect(own.existing).toBe(true);
    expect(r.state).toBe('yes');
    expect(r.existing.some((t) => t.includes('doorway lets through'))).toBe(true);
  });
  it('are not blamed on the door when furniture just inside it narrows the way in', () => {
    // A 100 cm door at x 100–200, and a tall cabinet just inside it (x 150–200, 100 cm deep) leaving a
    // 50 cm way in: the cabinet sets that width, not the door.
    const r = room({ fixed: [box('cabinet', 175, 50, 50, 100)] });
    const res = evaluateRoom(r, { id: 'new', label: 'Chair', x: 60, y: 250, l: 40, w: 40, h: 80, rot: 180, accessDepth: 50 });
    const own = res.walkways.find((w) => w.target === 'the new chair')!;
    expect(own.state).not.toBe('green');
    expect(own.existing).toBe(true);
    expect(own.byDoor).toBeFalsy();
    expect(res.existing.some((t) => t.includes('doorway'))).toBe(false);
    // With the cabinet gone, the same width at a narrow door is the door's.
    const door = evaluateRoom(room({ doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 100, width: 50, hinge: 'start', swingsIn: false }] }),
      { id: 'new', label: 'Chair', x: 60, y: 250, l: 40, w: 40, h: 80, rot: 180, accessDepth: 50 });
    expect(door.walkways.find((w) => w.target === 'the new chair')!.byDoor).toBe(true);
  });
  it('find best spot prefers a place that narrows nothing', () => {
    const best = findBestSpot(EXAMPLE_ROOM, { id: 'new', label: 'Desk', l: 120, w: 60, h: 73, accessDepth: 70 }, 10, WHEELCHAIR_WALKWAY)!;
    expect(best.result.state).not.toBe('no');
    expect(best.result.walkways.filter((w) => !w.existing && w.state !== 'green')).toEqual([]);
  });
});

describe('Feng Shui on the floor', () => {
  // rot 0: the foot points to wall 3 (x = 0), the head to wall 1 (x = width).
  const bed = { label: 'Bed', x: 200, y: 150, rot: 0 as const, l: 200, w: 90, h: 45 };
  it('a head against a solid wall is said as followed, and the tips stay as they were', () => {
    const f = bedFindings(room(), bed);
    expect(f.find((x) => x.tone === 'good')?.label).toBe('Head against a solid wall');
    expect(bedTips(room(), bed)).toEqual([]);
  });
  it('a foot facing the door gets an arrow to the door', () => {
    const r = room({ doors: [{ id: 'door', label: 'Room door', wall: 3, offset: 100, width: 90, hinge: 'start', swingsIn: false }] });
    const f = bedFindings(r, bed).find((x) => x.label === 'Bed foot faces the door')!;
    const arrow = f.marks[0];
    expect(arrow.kind === 'line' && arrow.arrow).toBe(true);
    // The door on wall 3 is centred 145 cm from that wall's start corner (0, 300): at y = 155.
    if (arrow.kind === 'line') expect(arrow.to).toEqual([0, 155]);
  });
  it('a desk that keeps the door in view is followed; one with its back to the door is a tip', () => {
    const facingIn = { label: 'Desk', x: 150, y: 270, rot: 180 as const, l: 120, w: 60 }; // against the far wall
    expect(deskFindings(room(), facingIn).map((f) => f.tone)).toEqual(['warn']);
    const facingDoor = { label: 'Desk', x: 150, y: 270, rot: 0 as const, l: 120, w: 60 };
    expect(deskFindings(room(), facingDoor).map((f) => f.tone)).toEqual(['warn']); // straight down the door's line
    // Out in the room to one side, the seat between it and the far wall: you face the door, off its line.
    const aside = { label: 'Desk', x: 60, y: 200, rot: 0 as const, l: 120, w: 60 };
    expect(fengShuiFindings(room(), [], [aside])[0].tone).toBe('good');
  });
});
