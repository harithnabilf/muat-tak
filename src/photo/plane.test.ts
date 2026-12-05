import { describe, expect, it } from 'vitest';
import { apply, homography, isConvex, orderCorners, type P } from './plane';

describe('Plane geometry for floor plans', () => {
  it('a homography maps its four points exactly', () => {
    const src: P[] = [[10, 20], [500, 40], [480, 400], [30, 380]];
    const dst: P[] = [[0, 0], [342, 0], [342, 300], [0, 300]];
    const h = homography(src, dst)!;
    src.forEach((s, i) => { const p = apply(h, s)!; expect(p[0]).toBeCloseTo(dst[i][0], 6); expect(p[1]).toBeCloseTo(dst[i][1], 6); });
  });

  it('puts corners in order, and refuses crossed or squashed ones instead of guessing', () => {
    const shuffled: P[] = [[100, 100], [0, 0], [100, 0], [0, 100]];
    expect(isConvex(orderCorners(shuffled))).toBe(true);
    const dart: P[] = [[0, 0], [100, 0], [20, 20], [0, 100]];
    expect(isConvex(orderCorners(dart))).toBe(false);
  });
});
