// Plane geometry for reading floor plans: a homography from four points in an image to four points on
// a flat surface (a plan's room corners to centimetres), applying it, and putting corners in order.

export type P = [number, number];

/** 3×3 homography, row-major, h[8] = 1. */
export type H = number[];

/** Solve the 8×8 system for the homography taking src[i] to dst[i]. Null if the points are degenerate. */
export function homography(src: P[], dst: P[]): H | null {
  if (src.length !== 4 || dst.length !== 4) return null;
  // Scale image pixels to about 1 so the system stays well conditioned.
  const s = 1 / Math.max(1, ...src.flat().map(Math.abs));
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = [src[i][0] * s, src[i][1] * s], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-12) return null;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  const h = A.map((row, i) => row[8] / row[i]);
  // Fold the pixel scaling back in: H · diag(s, s, 1).
  return [h[0] * s, h[1] * s, h[2], h[3] * s, h[4] * s, h[5], h[6] * s, h[7] * s, 1];
}

/** The homogeneous w of a point: its sign says which side of the surface's horizon the point is on. */
export const wOf = (h: H, [x, y]: P) => h[6] * x + h[7] * y + h[8];

/**
 * Apply a homography. With `side` (the sign of w at points known to be on the surface, such as a
 * room's corners), returns null for a point on or beyond the surface's horizon.
 */
export function apply(h: H, p: P, side = 1): P | null {
  const w = wOf(h, p);
  if (!(w * side > 1e-12)) return null;
  return [(h[0] * p[0] + h[1] * p[1] + h[2]) / w, (h[3] * p[0] + h[4] * p[1] + h[5]) / w];
}

/** Put four corners in order round the quad (clockwise on screen, starting top left for an upright quad). */
export function orderCorners(pts: P[]): P[] {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
}

/** True when the four ordered corners make a convex quad (no corner pushed inside, nothing crossed). */
export function isConvex(q: P[]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(z) < 1e-9) return false;
    if (sign === 0) sign = Math.sign(z);
    else if (Math.sign(z) !== sign) return false;
  }
  return true;
}
