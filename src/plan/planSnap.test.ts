import { describe, expect, it } from 'vitest';
import type { P } from '../photo/plane';
import type { ReadRoom } from './planRead';
import { inkLevel, snapToDrawing, type Gray } from './planSnap';

/** A white page to draw on. */
function page(w: number, h: number) {
  const g: Gray = { w, h, data: new Uint8Array(w * h).fill(255) };
  const fill = (x0: number, y0: number, x1: number, y1: number, v: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g.data[y * w + x] = v; };
  const outline = (x0: number, y0: number, x1: number, y1: number) => { fill(x0, y0, x1, y0 + 2, 70); fill(x0, y1 - 2, x1, y1, 70); fill(x0, y0, x0 + 2, y1, 70); fill(x1 - 2, y0, x1, y1, 70); };
  return { g, fill, outline };
}

// A room whose floor is x 100–500, y 80–380, inside walls 16 px thick. A door gap in the bottom wall at
// x 300–380, a window gap in the top wall at x 180–300 (drawn as two thin lines), a bed in the top-left
// corner (100–190 × 80–270) with a pillow line, and a table in the middle of the floor.
function drawing() {
  const { g, fill, outline } = page(600, 460);
  fill(84, 64, 516, 396, 40); fill(100, 80, 500, 380, 255);
  fill(300, 380, 380, 396, 255);
  fill(180, 64, 300, 80, 255); fill(180, 69, 300, 70, 70); fill(180, 74, 300, 75, 70);
  fill(100, 80, 190, 270, 232); outline(100, 80, 190, 270); fill(108, 110, 182, 111, 70);
  fill(300, 200, 400, 260, 232); outline(300, 200, 400, 260);
  return g;
}
const box = (l: number, t: number, r: number, b: number): P[] => [[l, t], [r, t], [r, b], [l, b]];
const read = (over: Partial<ReadRoom> = {}): ReadRoom => ({
  name: 'Room', rectangle: true, across: null, down: null,
  corners: box(86, 66, 514, 394), // the outside of the walls, as readers often give it
  doors: [{ a: [372, 394], b: [290, 394], hinge: 'a', swingsIn: true }],
  windows: [{ a: [170, 66], b: [290, 66] }],
  furniture: [{ kind: 'bed', label: 'Bed', quad: box(98, 92, 196, 282) }, { kind: 'desk', label: 'Table', quad: box(296, 206, 404, 263) }],
  ...over,
});
const edges = (q: P[]) => [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
const within = (got: number[], want: number[], tol = 1.5) => got.forEach((v, i) => expect(Math.abs(v - want[i]), `${got} vs ${want}`).toBeLessThanOrEqual(tol));

describe("Lining a reading up with the drawing's lines", () => {
  it('finds ink halfway between the page and the lines', () => {
    const v = inkLevel(drawing());
    expect(v).toBeGreaterThan(100);
    expect(v).toBeLessThan(200);
  });

  it('moves the walls to their inside faces', () => {
    const s = snapToDrawing(read(), drawing());
    within(edges(s.room.corners), [100, 80, 500, 380]);
    expect(s.walls).toBe(4);
  });

  it('puts a door and a window in the gaps of the wall, keeping which end is which', () => {
    const s = snapToDrawing(read(), drawing());
    const d = s.room.doors[0], w = s.room.windows[0];
    within([d.a[0], d.a[1], d.b[0], d.b[1]], [380, 380, 300, 380]);
    expect(d.hinge).toBe('a');
    within([w.a[0], w.a[1], w.b[0], w.b[1]], [180, 80, 300, 80]);
    expect(s.openings).toBe(2);
  });

  it('stands furniture drawn at a wall against it and fits the rest to its outline', () => {
    const s = snapToDrawing(read(), drawing());
    within(edges(s.room.furniture[0].quad), [100, 80, 190, 270]); // not the pillow line at y 110
    within(edges(s.room.furniture[1].quad), [300, 200, 400, 260]);
  });

  it('leaves alone what the drawing does not show', () => {
    const blank: Gray = { w: 600, h: 460, data: new Uint8Array(600 * 460).fill(255) };
    const r = read();
    expect(snapToDrawing(r, blank).room).toEqual({ ...r, corners: box(86, 66, 514, 394) });
    // A room read at an angle (a photo) is not touched at all.
    const tilted = read({ corners: [[86, 66], [514, 90], [500, 394], [80, 380]] });
    expect(snapToDrawing(tilted, drawing()).room).toBe(tilted);
  });

  it('does not take a missing wall for a door', () => {
    const { g, fill } = page(600, 460);
    fill(84, 64, 516, 396, 40); fill(100, 80, 500, 380, 255);
    fill(100, 380, 500, 396, 255); // no bottom wall drawn at all
    const s = snapToDrawing(read(), g);
    within([s.room.doors[0].a[0], s.room.doors[0].b[0]], [372, 290]);
  });
});
