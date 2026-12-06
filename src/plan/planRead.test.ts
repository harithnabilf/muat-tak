import { describe, expect, it } from 'vitest';
import { arrangeRoom, type ArrangePiece } from '../muat/arrange';
import { evaluateRoom, footprint, WHEELCHAIR_WALKWAY } from '../muat/roomChecks';
import type { P } from '../photo/plane';
import { validRoom } from '../data/roomShare';
import type { FixedItem } from '../data/types';
import { parseLength, pieceFromRect, planToRoom, previewRoom } from './planGeom';
import { normalisePlan, openingFromBox, roomNameFromPlan, seedFromReading } from './planRead';
import { SAMPLE_PLAN } from './samplePlan';

const IMG = { w: 1000, h: 1000 }; // so 0–1000 positions are pixels
const SAMPLE_IMG = { w: 1020, h: 1060 }; // public/plans/wheelchair-room.png

/** A reading's room all the way to a room, as the app does it. */
function build(raw: unknown, image = IMG, i = 0) {
  const reading = normalisePlan(raw, image);
  const s = seedFromReading(reading.rooms[i]);
  const res = planToRoom(s.corners, s.door!, parseLength(s.doorText, s.unit), parseLength(s.sideText, s.unit), { doors: s.doors, windows: s.windows, furniture: s.furniture }, true);
  if (!res.ok) throw new Error(res.problem);
  return { reading, seed: s, room: res.room };
}

// A 400 × 300 cm room drawn at 2 px per cm, its inside at x 100–900, y 200–800. Door in the bottom
// wall 50–130 cm from the left corner, hinged on the left, opening in. Window in the top wall.
const room = (over: Record<string, unknown> = {}) => ({
  name: 'Bedroom', shape: 'rectangle', left: 100, top: 200, right: 900, bottom: 800,
  across: { text: '4000', unit: 'mm', from: 'dimension line' }, down: { text: '3000', unit: 'mm', from: 'dimension line' },
  doors: [{ left: 200, top: 640, right: 360, bottom: 800, type: 'swing', hinge: 'left', opensInto: 'this room', isEntrance: true }],
  windows: [{ left: 400, top: 180, right: 700, bottom: 200 }],
  furniture: [{ kind: 'bed', label: 'Katil', left: 100, top: 200, right: 280, bottom: 580 }],
  ...over,
});
const plan = (...rooms: unknown[]) => ({ planKind: 'single room', rooms, notes: [] });

describe('Reading a floor plan', () => {
  it('turns positions and labels into a room in centimetres', () => {
    const { room: r, seed } = build(plan(room()));
    expect([r.width, r.depth]).toEqual([400, 300]);
    expect(r.doors[0]).toEqual({ wall: 0, offset: 50, width: 80, hinge: 'start', swingsIn: true });
    // The far wall runs right to left, so the window 150–300 cm from the left is 100 cm from its start corner.
    expect(r.windows[0]).toEqual({ wall: 2, offset: 100, width: 150 });
    expect(seed.unit).toBe('mm');
    expect(seed.doorText).toBe('4000');
    // The bed: 90 × 190 cm in the top-left corner, long side facing the room.
    expect(r.fixed).toEqual([{ kind: 'bed', label: 'Katil', x: 45, y: 205, l: 190, w: 90, rot: 270 }]);
  });

  it('makes a room the app can save and share', () => {
    const { room: r } = build(plan(room()));
    const made = previewRoom(r, 'p-');
    expect(validRoom(JSON.parse(JSON.stringify(made)))).not.toBeNull();
    expect(made.fixed[0].h).toBe(45); // a plan shows no heights: the typical one
  });

  it('reads the saved sample plan: the wheelchair room', () => {
    const { room: r, reading } = build(SAMPLE_PLAN.raw, SAMPLE_IMG);
    expect(reading.rooms).toHaveLength(1);
    // The drawing says only BEDROOM; the room made from it is the Wheelchair room.
    expect(reading.rooms[0].name).toBe('Bedroom');
    expect(SAMPLE_PLAN.name).toBe('Wheelchair room');
    expect([r.width, r.depth]).toEqual([380, 400]);
    expect(r.doors[0].wall).toBe(0);
    expect(r.windows[0].wall).toBe(2);
    expect(r.fixed!.map((f) => f.kind).sort()).toEqual(['bed', 'desk', 'wardrobe']);
  });

  // The demo's wheelchair beat, in the room the sample plan makes (no example layout to fall back on):
  // the desk blocks the door and the way through is too narrow for a wheelchair; Arrange, with the
  // listing on show (the KLIPPAN sofa) in the room too, opens the door and leaves 90 cm and room to turn.
  it('the wheelchair room starts blocked, and Arrange makes it work for a wheelchair', () => {
    const { room: r } = build(SAMPLE_PLAN.raw, SAMPLE_IMG);
    const made = previewRoom(r, 'p-');
    const before = evaluateRoom(made, null, 3, WHEELCHAIR_WALKWAY);
    expect(before.swings[0].maxAngle).toBeLessThan(90);
    expect(Math.min(...before.walkways.map((w) => w.width ?? 0))).toBeLessThan(WHEELCHAIR_WALKWAY.green);
    const sofa: ArrangePiece = { id: 'sofa', label: 'Sofa', kind: 'sofa', l: 177, w: 88, h: 66, accessDepth: 55 };
    const out = arrangeRoom(made, [...made.fixed, sofa], { wheelchair: true, fengShui: false, sun: null, children: false, qibla: false });
    expect(out.stuck).toEqual([]);
    expect(out.narrowest).toBeGreaterThanOrEqual(WHEELCHAIR_WALKWAY.green);
    expect(out.notes.join(' ')).toMatch(/Room to turn a wheelchair round/);
    // Every piece where Arrange put it, the sofa too: the door opens fully and nothing overlaps.
    const after = { ...made, fixed: [...made.fixed, { ...sofa, x: 0, y: 0, rot: 0 } as FixedItem].map((f) => ({ ...f, ...out.moves[f.id] })) };
    expect(out.moves.sofa).toBeDefined();
    expect(evaluateRoom(after, null).swings.every((s) => s.maxAngle >= 90)).toBe(true);
    const rects = after.fixed.map(footprint);
    for (const a of rects) for (const b of rects) if (a !== b) expect(a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.y0 < b.y1 - 0.01 && b.y0 < a.y1 - 0.01).toBe(false);
  });

  it("names the room as the plan does, in sentence case, but not when it only says 'Room'", () => {
    expect(roomNameFromPlan('BEDROOM')).toBe('Bedroom');
    expect(roomNameFromPlan('Master Bedroom')).toBe('Master Bedroom');
    expect(roomNameFromPlan('ROOM')).toBeNull();
    expect(roomNameFromPlan('  ')).toBeNull();
    expect(roomNameFromPlan(undefined)).toBeNull();
  });

  it('puts a door on the wall its symbol touches, even when the box is drawn too tall', () => {
    // 81 wide, 122 tall, in the bottom-left corner of a room: nearer the left wall by its centre.
    const q: P[] = [[551, 78], [917, 78], [917, 483], [551, 483]];
    const o = openingFromBox(q, [[570, 361], [651, 361], [651, 483], [570, 483]])!;
    expect([o.a[1], o.b[1]]).toEqual([483, 483]);
    expect([o.a[0], o.b[0]].sort((a, b) => a - b)).toEqual([570, 651]);
  });

  it('matches a label that does not say which wall is which to the drawing', () => {
    // Drawn 400 across and 300 down, labelled depth first.
    const { room: r, seed } = build(plan(room({ across: { text: "9'10\"", unit: 'ft', from: 'room label' }, down: { text: "13'1\"", unit: 'ft', from: 'room label' } })));
    expect(Math.round(r.width)).toBe(399);
    expect(Math.round(r.depth)).toBe(300);
    expect(seed.notes.join(' ')).toMatch(/matched to the drawing/);
  });

  it('flags dimension-line labels that disagree with the drawing instead of swapping them', () => {
    const { room: r, seed } = build(plan(room({ across: { text: '3000', unit: 'mm', from: 'dimension line' }, down: { text: '4000', unit: 'mm', from: 'dimension line' } })));
    expect([r.width, r.depth]).toEqual([300, 400]);
    expect(seed.notes.join(' ')).toMatch(/don't match the drawing/);
  });

  it('leaves a missing length empty and says what to type', () => {
    const reading = normalisePlan(plan(room({ across: { text: null, unit: null, from: null }, down: null })), IMG);
    const s = seedFromReading(reading.rooms[0]);
    expect([s.doorText, s.sideText]).toEqual(['', '']);
    expect(s.notes.join(' ')).toMatch(/Type the door wall/);
  });

  it('works out a unit only from the size of the number', () => {
    const len = (text: string) => normalisePlan(plan(room({ across: { text, unit: null, from: null } })), IMG).rooms[0].across?.cm;
    expect(len('3400')).toBe(340);
    expect(len('340')).toBe(340);
    expect(len('3.4')).toBe(340);
    expect(len('34000')).toBeUndefined(); // 34 m is not a room
  });

  it('drops what is malformed and never invents a room', () => {
    expect(normalisePlan('nope', IMG).problem).toMatch(/couldn't be read/);
    expect(normalisePlan({ planKind: 'not a floor plan', rooms: [] }, IMG).problem).toMatch(/doesn't look like a floor plan/);
    expect(normalisePlan(plan({ name: 'x', left: 'a' }), IMG).problem).toMatch(/No room/);
    const r = normalisePlan(plan(room({
      doors: [{ left: 1, top: 2 }, 'door', { left: 200, top: 640, right: 360, bottom: 800, type: 'sliding', hinge: 'left', opensInto: 'this room', isEntrance: false }],
      windows: [null, { left: 'x' }],
      furniture: [{ kind: 'spaceship', label: '', left: 300, top: 300, right: 400, bottom: 400 }, { kind: 'bed' }],
    })), IMG).rooms[0];
    expect(r.doors).toHaveLength(1);
    expect(r.doors[0]).toMatchObject({ hinge: null, swingsIn: false }); // a sliding door has no leaf
    expect(r.windows).toHaveLength(0);
    expect(r.furniture).toEqual([expect.objectContaining({ kind: 'other', label: 'Furniture' })]);
  });

  it('lists the entrance door first and keeps positions inside the image', () => {
    const r = normalisePlan(plan(room({
      left: -20, right: 1030,
      doors: [
        { left: 880, top: 300, right: 900, bottom: 400, type: 'opening', hinge: null, opensInto: null, isEntrance: false },
        { left: 200, top: 640, right: 360, bottom: 800, type: 'swing', hinge: 'right', opensInto: 'the other side', isEntrance: true },
      ],
    })), IMG).rooms[0];
    expect(r.corners.map((p) => p[0]).sort((a, b) => a - b)).toEqual([0, 0, 1000, 1000]);
    // Hinged at its right end: whichever of the two ends has the larger x.
    const d = r.doors[0];
    expect(d.swingsIn).toBe(false);
    expect((d.hinge === 'a' ? d.a : d.b)[0]).toBeGreaterThan((d.hinge === 'a' ? d.b : d.a)[0]);
  });
});

describe('Openings on a wall that is not a whole number of centimetres', () => {
  it("stops a door at the wall's end instead of running past it", () => {
    // A 9'0" (274.3 cm) door wall drawn 400 px wide; the door runs from 189.6 cm to the corner.
    const q: P[] = [[100, 100], [500, 100], [500, 500], [100, 500]];
    const x = (cm: number) => 100 + (cm / 274.32) * 400;
    const r = planToRoom(q, { a: [x(189.6), 500], b: [x(274.32), 500] }, 274.3, 304.8, { doors: [], windows: [] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = r.room.doors[0];
    expect(d.offset + d.width).toBeLessThanOrEqual(274.3);
    expect(d.width).toBeGreaterThan(84);
  });
});

describe('Furniture from a plan', () => {
  it('keeps the outline it was drawn with', () => {
    for (const rect of [{ x0: 0, y0: 150, x1: 90, y1: 340 }, { x0: 110, y0: 290, x1: 230, y1: 340 }, { x0: 245, y0: 170, x1: 300, y1: 260 }, { x0: 100, y0: 100, x1: 160, y1: 160 }]) {
      const p = pieceFromRect(rect, 300, 340)!;
      expect(footprint(p)).toEqual(rect);
    }
  });

  it('faces the open floor: its long side is its front', () => {
    expect(pieceFromRect({ x0: 0, y0: 150, x1: 90, y1: 340 }, 300, 340)).toMatchObject({ l: 190, w: 90, rot: 270 }); // on the left wall, faces right
    expect(pieceFromRect({ x0: 245, y0: 170, x1: 300, y1: 260 }, 300, 340)).toMatchObject({ rot: 90 }); // on the right wall, faces left
    expect(pieceFromRect({ x0: 110, y0: 290, x1: 230, y1: 340 }, 300, 340)).toMatchObject({ rot: 180 }); // on the far wall, faces the door wall
    expect(pieceFromRect({ x0: 110, y0: 0, x1: 230, y1: 50 }, 300, 340)).toMatchObject({ rot: 0 });
  });

  it('stands a piece drawn a few cm off a wall against it, and keeps it inside', () => {
    expect(footprint(pieceFromRect({ x0: 4, y0: 150, x1: 94, y1: 345 }, 300, 340)!)).toEqual({ x0: 0, y0: 150, x1: 90, y1: 340 });
    expect(footprint(pieceFromRect({ x0: 20, y0: 20, x1: 80, y1: 60 }, 300, 340)!)).toEqual({ x0: 20, y0: 20, x1: 80, y1: 60 });
  });

  it('leaves out what cannot be furniture in this room', () => {
    expect(pieceFromRect({ x0: 320, y0: 10, x1: 400, y1: 60 }, 300, 340)).toBeNull(); // outside
    expect(pieceFromRect({ x0: 100, y0: 100, x1: 104, y1: 160 }, 300, 340)).toBeNull(); // a line, not a piece
  });
});
