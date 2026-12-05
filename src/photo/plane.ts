// Measuring from one photo: an A4 sheet lying flat on a wall (or the floor) tells us how the photo maps
// onto that flat surface. Four sheet corners give a homography from photo pixels to centimetres on the
// surface; any two points on the same surface then have a true distance. Points off that surface
// (furniture standing in front of the wall) do not measure correctly, so the editor only offers this
// for lengths that lie on a wall: wall lengths, doors, windows, sill and ceiling height.

export type P = [number, number];

/** A4 paper, ISO 216, in cm. */
export const A4 = { long: 29.7, short: 21.0 };

/** 3×3 homography, row-major, h[8] = 1. */
export type H = number[];

/** Solve the 8×8 system for the homography taking src[i] to dst[i]. Null if the points are degenerate. */
export function homography(src: P[], dst: P[]): H | null {
  if (src.length !== 4 || dst.length !== 4) return null;
  // Scale photo pixels to about 1 so the system stays well conditioned.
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
 * Apply a homography. With `side` (the sign of w at points known to be on the surface, such as the
 * sheet's corners), returns null for a point on or beyond the surface's horizon.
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

const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);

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

/**
 * Whether the sheet's long side runs along the first and third edge of the ordered quad, judged by how
 * long those edges look in the photo. Taken roughly square on, this is right; the editor lets you turn it.
 */
export function longSideFirst(q: P[]): boolean {
  return dist(q[0], q[1]) + dist(q[2], q[3]) >= dist(q[1], q[2]) + dist(q[3], q[0]);
}

export interface PlaneReading {
  /** Distance between the two points on the sheet's surface, cm; null if it can't be read. */
  cm: number | null;
  problem: string | null;
  /** How big the sheet is in the photo, as a share of the photo's diagonal (small = less exact). */
  sheetShare: number;
  /** How far the farther end is from the sheet's centre on the surface, cm (far = less exact). */
  reach: number;
}

/**
 * Distance between a and b on the surface of the sheet whose corners are given (any order).
 * turned = the sheet lies the other way to how it looks.
 */
export function measureOnPlane(corners: P[], a: P, b: P, photo: { w: number; h: number }, turned = false): PlaneReading {
  const q = orderCorners(corners);
  const diag = Math.hypot(photo.w, photo.h);
  const sheetShare = Math.max(dist(q[0], q[2]), dist(q[1], q[3])) / diag;
  if (!isConvex(q)) return { cm: null, problem: 'Put each blue dot on a different corner of the sheet.', sheetShare, reach: 0 };
  const first = longSideFirst(q) !== turned;
  const [W, Hh] = first ? [A4.long, A4.short] : [A4.short, A4.long];
  const h = homography(q, [[0, 0], [W, 0], [W, Hh], [0, Hh]]);
  if (!h) return { cm: null, problem: 'The blue dots are too close together. Spread them onto the four corners.', sheetShare, reach: 0 };
  // The sheet's corners are on the surface, so their w gives the surface's side of the horizon.
  const side = Math.sign(wOf(h, q[0]));
  const pa = apply(h, a, side), pb = apply(h, b, side);
  if (!pa || !pb) return { cm: null, problem: "An orange dot is beyond where the sheet's surface can reach in this photo. Check the blue corners.", sheetShare, reach: 0 };
  const cm = Math.round(dist(pa, pb) * 10) / 10;
  if (!Number.isFinite(cm)) return { cm: null, problem: 'This photo cannot be read. Try another.', sheetShare, reach: 0 };
  const centre: P = [W / 2, Hh / 2];
  return { cm, problem: null, sheetShare, reach: Math.max(dist(pa, centre), dist(pb, centre)) };
}
