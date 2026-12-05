import { describe, expect, it } from 'vitest';
import { apply, type H, type P } from '../photo/plane';
import { parseLength, planToRoom, sideFromDrawing } from './planGeom';
import { orderCorners } from '../photo/plane';

// A known room: 300 × 400 cm. Room door on the door wall, 40 cm from its start corner, 80 wide.
// A second door on the right wall at 250 (70 wide); a window on the far wall at 100 (120 wide).
const W = 300, D = 400;
const wallPt = (wall: number, t: number): P => (wall === 0 ? [t, 0] : wall === 1 ? [W, t] : wall === 2 ? [W - t, D] : [0, D - t]);

/** Draw the room as a plan image seen from above (door wall at the bottom), turned by `turns` × 90°. */
function plan(turns: number, warp?: H) {
  const screen = ([x, y]: P): P => [x, D - y]; // plan view: y down on screen
  const rot = ([sx, sy]: P): P => {
    let [u, v] = [sx - W / 2, sy - D / 2];
    for (let i = 0; i < turns; i++) [u, v] = [-v, u]; // 90° clockwise on screen, never a mirror
    return [800 + u * 2, 700 + v * 2];
  };
  const img = (p: P): P => { const s = rot(screen(p)); return warp ? apply(warp, s)! : s; };
  return {
    corners: [img([W, D]), img([0, 0]), img([0, D]), img([W, 0])], // deliberately out of order
    door: { a: img(wallPt(0, 120)), b: img(wallPt(0, 40)) }, // dots given end first
    door2: { a: img(wallPt(1, 250)), b: img(wallPt(1, 320)) },
    win: { a: img(wallPt(2, 100)), b: img(wallPt(2, 220)) },
  };
}

describe('Floor plan import', () => {
  for (const turns of [0, 1, 2, 3]) {
    it(`puts doors and windows on the right walls when the plan is turned ${turns * 90}°`, () => {
      const p = plan(turns);
      const r = planToRoom(p.corners, p.door, W, D, { doors: [p.door2], windows: [p.win] });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.room.width).toBe(W);
      expect(r.room.depth).toBe(D);
      expect(r.room.doors[0]).toEqual({ wall: 0, offset: 40, width: 80 });
      expect(r.room.doors[1]).toEqual({ wall: 1, offset: 250, width: 70 });
      expect(r.room.windows[0]).toEqual({ wall: 2, offset: 100, width: 120 });
    });
  }

  it('the door decides which edge is the door wall: a door on the left wall becomes the door wall', () => {
    const p = plan(0);
    const left = { a: p.win.a, b: p.win.b }; // use the far wall's window as "the room door"
    const r = planToRoom(p.corners, left, W, D, { doors: [], windows: [] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Turned round to face the room from the far wall: the opening ran x 200→80, so it now starts 300-200 = 100 in.
    expect(r.room.doors[0]).toEqual({ wall: 0, offset: 100, width: 120 });
  });

  it('a square-on drawing gives the side wall from its proportions', () => {
    const p = plan(1);
    const r = planToRoom(p.corners, p.door, W, null, { doors: [], windows: [] });
    expect(r.ok && r.room.depth).toBe(D);
  });

  it('a photo of a paper plan at an angle needs the side wall typed, then reads correctly', () => {
    const warp: H = [1.1, 0.15, 30, -0.05, 0.9, 60, 0.00012, 0.00025, 1];
    const p = plan(2, warp);
    const q = orderCorners(p.corners);
    expect(sideFromDrawing(q, 0, W)).toBeNull();
    const without = planToRoom(p.corners, p.door, W, null, { doors: [], windows: [] });
    expect(without.ok).toBe(false);
    const r = planToRoom(p.corners, p.door, W, D, { doors: [p.door2], windows: [p.win] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.room.doors[0].wall).toBe(0);
    expect(r.room.doors[0].offset).toBeCloseTo(40, 0);
    expect(r.room.doors[0].width).toBeCloseTo(80, 0);
    expect(r.room.doors[1].wall).toBe(1);
    expect(r.room.windows[0].wall).toBe(2);
    expect(r.room.windows[0].offset).toBeCloseTo(100, 0);
  });

  it('only takes the side wall from the drawing when the user says the plan is to scale', () => {
    const p = plan(0);
    const r = planToRoom(p.corners, p.door, W, null, { doors: [], windows: [] }, false);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/to scale/);
  });

  it('names a door whose dots sit on one point the way the editor will', () => {
    const p = plan(0);
    const r = planToRoom(p.corners, p.door, W, D, { doors: [{ a: p.door2.a, b: p.door2.a }], windows: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/^Door 2/);
  });

  it('asks for the door wall length before anything else', () => {
    const p = plan(0);
    const r = planToRoom(p.corners, p.door, null, null, { doors: [], windows: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/door wall/);
  });

  it('reads lengths the way Malaysian plans write them', () => {
    expect(parseLength('3400', 'mm')).toBe(340);
    expect(parseLength('3.4', 'm')).toBe(340);
    expect(parseLength('3,4 m', 'cm')).toBe(340);
    expect(parseLength('340', 'cm')).toBe(340);
    expect(parseLength('3400mm', 'm')).toBe(340);
    expect(parseLength(`11'2"`, 'mm')).toBeCloseTo(340.4, 1);
    expect(parseLength('11’ 2', 'cm')).toBeCloseTo(340.4, 1);
    expect(parseLength('11 ft 2 in', 'cm')).toBeCloseTo(340.4, 1);
    expect(parseLength('11.5', 'ft')).toBeCloseTo(350.5, 1);
    expect(parseLength('abc', 'cm')).toBeNull();
    expect(parseLength('', 'cm')).toBeNull();
  });
});
