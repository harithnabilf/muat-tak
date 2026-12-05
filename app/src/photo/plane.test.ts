import { describe, expect, it } from 'vitest';
import { A4, apply, homography, isConvex, measureOnPlane, orderCorners, type H, type P } from './plane';

// A made-up camera: a wall plane (cm) seen in perspective, mapped to photo pixels.
const cam: H = [9.5, 1.2, 1800, -0.4, 10.2, 1400, 0.00035, 0.0002, 1];
const toPhoto = (p: P): P => apply(cam, p)!;
const photo = { w: 4032, h: 3024 };

// A4 sheet taped on the wall, landscape, its top-left corner at (120, 60) cm on the wall.
const sheet: P[] = [[120, 60], [120 + A4.long, 60], [120 + A4.long, 60 + A4.short], [120, 60 + A4.short]];

describe('Photo measuring with an A4 sheet', () => {
  it('a homography maps its four points exactly', () => {
    const src: P[] = [[10, 20], [500, 40], [480, 400], [30, 380]];
    const dst: P[] = [[0, 0], [29.7, 0], [29.7, 21], [0, 21]];
    const h = homography(src, dst)!;
    src.forEach((s, i) => { const p = apply(h, s)!; expect(p[0]).toBeCloseTo(dst[i][0], 6); expect(p[1]).toBeCloseTo(dst[i][1], 6); });
  });

  it('reads a 342 cm wall from a perspective photo, corners in any order', () => {
    const corners = [2, 0, 3, 1].map((i) => toPhoto(sheet[i]));
    const r = measureOnPlane(corners, toPhoto([0, 40]), toPhoto([342, 40]), photo);
    expect(r.problem).toBeNull();
    expect(r.cm!).toBeCloseTo(342, 0);
  });

  it('reads a vertical length (ceiling height) on the same wall', () => {
    const r = measureOnPlane(sheet.map(toPhoto), toPhoto([20, 0]), toPhoto([20, 268]), photo);
    expect(r.cm!).toBeCloseTo(268, 0);
  });

  it('turning the sheet the wrong way gives a wrong reading, so the default must pick the right way', () => {
    const right = measureOnPlane(sheet.map(toPhoto), toPhoto([0, 40]), toPhoto([300, 40]), photo);
    const wrong = measureOnPlane(sheet.map(toPhoto), toPhoto([0, 40]), toPhoto([300, 40]), photo, true);
    expect(right.cm!).toBeCloseTo(300, 0);
    expect(Math.abs(wrong.cm! - 300)).toBeGreaterThan(20);
  });

  it('a portrait sheet is recognised too', () => {
    const tall: P[] = [[200, 50], [200 + A4.short, 50], [200 + A4.short, 50 + A4.long], [200, 50 + A4.long]];
    const r = measureOnPlane(tall.map(toPhoto), toPhoto([10, 100]), toPhoto([90, 100]), photo);
    expect(r.cm!).toBeCloseTo(80, 0);
  });

  it('refuses crossed or squashed corners instead of guessing', () => {
    const dart: P[] = [[0, 0], [100, 0], [20, 20], [0, 100]];
    expect(isConvex(orderCorners(dart))).toBe(false);
    const r = measureOnPlane(dart, [0, 0], [50, 50], photo);
    expect(r.cm).toBeNull();
    expect(r.problem).toMatch(/corner/);
  });

  it("reads a steep photo whose top-left corner is above the wall's horizon", () => {
    // A strongly tilted view: the surface's horizon crosses the photo, and pixel (0, 0) lies beyond it.
    const steep: H = [10, 0, 1000, 0, 10, 3000, 0, 0.004, 1];
    const toSteep = (p: P): P => apply(steep, p)!;
    const corners = sheet.map(toSteep);
    const r = measureOnPlane(corners, toSteep([0, 40]), toSteep([342, 40]), { w: 4000, h: 6000 });
    expect(r.problem).toBeNull();
    expect(r.cm!).toBeCloseTo(342, 0);
  });

  it('refuses a point above the horizon', () => {
    const steep: H = [10, 0, 1000, 0, 10, 3000, 0, 0.004, 1];
    const corners = sheet.map((p) => apply(steep, p)!);
    const r = measureOnPlane(corners, apply(steep, [0, 40])!, [2000, 100], { w: 4000, h: 6000 });
    expect(r.cm).toBeNull();
  });

  it('reports how big the sheet is in the photo', () => {
    const r = measureOnPlane(sheet.map(toPhoto), toPhoto([0, 40]), toPhoto([100, 40]), photo);
    expect(r.sheetShare).toBeGreaterThan(0.02);
    expect(r.sheetShare).toBeLessThan(0.5);
  });
});
