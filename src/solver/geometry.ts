// Closed-form geometry used by the analytic checks. Lengths in cm.

/**
 * Does a p x q rectangle fit inside a P x Q rectangle, allowing any rotation in the plane?
 * Carver's condition (1956): with p >= q and P >= Q, it fits iff
 *   (p <= P and q <= Q), or
 *   (p > P, q <= Q and ((P+Q)/(p+q))^2 + ((P-Q)/(p-q))^2 >= 2).
 */
export function rectFits(p0: number, q0: number, P0: number, Q0: number): boolean {
  const p = Math.max(p0, q0), q = Math.min(p0, q0);
  const P = Math.max(P0, Q0), Q = Math.min(P0, Q0);
  if (q > Q) return false;
  if (p <= P) return true;
  if (p === q) return false;
  const s = ((P + Q) / (p + q)) ** 2 + ((P - Q) / (p - q)) ** 2;
  return s >= 2;
}

/** True when the fit needs the rectangle tilted (not axis-aligned). */
export function rectNeedsTilt(p0: number, q0: number, P0: number, Q0: number): boolean {
  const p = Math.max(p0, q0), q = Math.min(p0, q0);
  const P = Math.max(P0, Q0), Q = Math.min(P0, Q0);
  return !(p <= P && q <= Q) && rectFits(p, q, P, Q);
}

/**
 * Largest slack m (cm) such that `fits(m)` still holds, where fits(m) tests the shape grown by m.
 * Negative when it does not fit (how much smaller it would need to be). Monotone search.
 */
export function slack(fits: (m: number) => boolean, lo = -500, hi = 500): number {
  if (!fits(lo)) return lo;
  if (fits(hi)) return hi;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Longest rectangle of width w that can be rotated around a right-angled corner joining
 * corridors of widths A and B, carried flat:
 *   L(w) = min over t in (0, pi/2) of (A sin t + B cos t - w) / (sin t cos t).
 * With w = 0 this is the ladder limit (A^(2/3) + B^(2/3))^(3/2).
 */
export function cornerMaxLength(A: number, B: number, w: number): number {
  if (w > Math.min(A, B)) return -Infinity;
  const f = (t: number) => (A * Math.sin(t) + B * Math.cos(t) - w) / (Math.sin(t) * Math.cos(t));
  // Coarse scan, then golden-section refine around the best sample.
  const N = 2000;
  let bestT = Math.PI / 4, best = Infinity;
  for (let i = 1; i < N; i++) {
    const t = (i / N) * (Math.PI / 2);
    const v = f(t);
    if (v < best) { best = v; bestT = t; }
  }
  let lo = Math.max(1e-9, bestT - Math.PI / (2 * N)), hi = Math.min(Math.PI / 2 - 1e-9, bestT + Math.PI / (2 * N));
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 80; i++) {
    const m1 = hi - g * (hi - lo), m2 = lo + g * (hi - lo);
    if (f(m1) < f(m2)) hi = m2; else lo = m1;
  }
  return Math.min(best, f((lo + hi) / 2));
}

/**
 * Does an l x w footprint get round a right-angled corner from a corridor of width A into one of
 * width B? Either it translates without turning, or it rotates through the corner.
 */
export function cornerPasses(l0: number, w0: number, A: number, B: number): { pass: boolean; rotates: boolean } {
  const l = Math.max(l0, w0), w = Math.min(l0, w0);
  if (w > Math.min(A, B)) return { pass: false, rotates: false };
  // Translation only: keep the orientation, so the across-corridor extent must fit both corridors.
  if ((l <= A && w <= B) || (w <= A && l <= B)) return { pass: true, rotates: false };
  if (l <= cornerMaxLength(A, B, w)) return { pass: true, rotates: true };
  return { pass: false, rotates: true };
}

/** Ladder limit for checking cornerMaxLength. */
export function ladderLimit(A: number, B: number): number {
  return (A ** (2 / 3) + B ** (2 / 3)) ** 1.5;
}

/** Headroom measured perpendicular to a stair's slope, from vertical headroom. */
export function perpendicularHeadroom(verticalHeadroom: number, riser: number, tread: number): number {
  return (verticalHeadroom * tread) / Math.hypot(riser, tread);
}

export function sortDims(d: [number, number, number]): [number, number, number] {
  return [...d].sort((x, y) => x - y) as [number, number, number];
}
