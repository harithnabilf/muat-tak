// Configuration-space search for a rectangular footprint moving through a plan (x, y, rotation).
// Used for U-turn landings, where closed-form formulas are not enough, and to cross-check the
// analytic corner formula in the tests.
//
// Soundness: every move between neighbouring grid states is checked against the exact region the
// box sweeps (the convex hull of the two placements, padded by the rotation's sagitta), so every
// path found is a real collision-free motion of the box. A failure to find a path is NOT a proof:
// the grid can miss tight passages. Cross-checked against the exact corner formula, the search
// stops 6 to 7.5 cm short of the true limit (SEARCH_CAUTION_CM covers that), never beyond it.

import type { PlanPose } from './types';

export interface AABB {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  name: string;
}

export interface PlanWorld {
  obstacles: AABB[];
  /** Grid bounds for the box centre. */
  gx0: number;
  gx1: number;
  gy0: number;
  gy1: number;
  /** The box starts anywhere entirely inside this region... */
  start: AABB;
  /** ...and must end entirely inside this one. */
  goal: AABB;
  /** Larger = further along the route; used to report how far a failed search got. */
  progress: (x: number, y: number) => number;
}

export interface SearchParams {
  halfL: number;
  halfW: number;
  /** Extra clearance on every side (cm). */
  extra: number;
  step: number;
  maxAngleStepDeg: number;
  maxStates?: number;
}

export interface SearchResult {
  found: boolean;
  poses: PlanPose[];
  furthest: PlanPose;
  contact?: { x: number; y: number; against: string };
  expanded: number;
  angleStepDeg: number;
  step: number;
  inflation: number;
}

export const BIG = 1e5;

/** How much shorter than the true limit the search can be, measured against the corner formula. */
export const SEARCH_CAUTION_CM = 8;

function overlaps(cx: number, cy: number, c: number, s: number, hl: number, hw: number, b: AABB): boolean {
  const ac = Math.abs(c), as = Math.abs(s);
  const ex = hl * ac + hw * as;
  const ey = hl * as + hw * ac;
  if (!(cx + ex > b.x0 && cx - ex < b.x1)) return false;
  if (!(cy + ey > b.y0 && cy - ey < b.y1)) return false;
  const bx = (b.x0 + b.x1) / 2, by = (b.y0 + b.y1) / 2;
  const hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2;
  // Box axis u = (c, s)
  const pu = (bx - cx) * c + (by - cy) * s;
  if (!(Math.abs(pu) < hl + hx * ac + hy * as)) return false;
  // Box axis v = (-s, c)
  const pv = -(bx - cx) * s + (by - cy) * c;
  if (!(Math.abs(pv) < hw + hx * as + hy * ac)) return false;
  return true;
}

/** Convex hull (monotone chain) of a small point set, counter-clockwise. */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/**
 * Does the region swept by the box moving from pose a to pose b (a pure translation, or a pure
 * rotation about its centre) hit any obstacle? For a translation the swept region is exactly the
 * convex hull of the two placements. For a small rotation every point stays within the sagitta
 * r(1 - cos(dθ/2)) of that hull, so the hull is padded by the sagitta. Separating-axis test.
 */
export function sweepCollides(world: PlanWorld, a: PlanPose, b: PlanPose, hl: number, hw: number): boolean {
  const pts = corners(a, hl, hw).concat(corners(b, hl, hw));
  const h = hull(pts);
  const dth = Math.abs(b.theta - a.theta);
  const pad = dth > 0 ? Math.hypot(hl, hw) * (1 - Math.cos(dth / 2)) + 1e-9 : 0;
  const axes: [number, number][] = [[1, 0], [0, 1]];
  for (let i = 0; i < h.length; i++) {
    const [x0, y0] = h[i], [x1, y1] = h[(i + 1) % h.length];
    const ex = x1 - x0, ey = y1 - y0, len = Math.hypot(ex, ey);
    if (len > 1e-9) axes.push([-ey / len, ex / len]);
  }
  outer: for (const o of world.obstacles) {
    const ocs: [number, number][] = [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]];
    for (const [nx, ny] of axes) {
      let pmin = Infinity, pmax = -Infinity, omin = Infinity, omax = -Infinity;
      for (const [x, y] of h) { const d = x * nx + y * ny; if (d < pmin) pmin = d; if (d > pmax) pmax = d; }
      for (const [x, y] of ocs) { const d = x * nx + y * ny; if (d < omin) omin = d; if (d > omax) omax = d; }
      if (pmax + pad <= omin || pmin - pad >= omax) continue outer; // separated on this axis
    }
    return true;
  }
  return false;
}

export function poseCollides(world: PlanWorld, x: number, y: number, theta: number, hl: number, hw: number): boolean {
  const c = Math.cos(theta), s = Math.sin(theta);
  for (const b of world.obstacles) if (overlaps(x, y, c, s, hl, hw, b)) return true;
  return false;
}

function insideRegion(x: number, y: number, ex: number, ey: number, r: AABB): boolean {
  return x - ex >= r.x0 - 1e-9 && x + ex <= r.x1 + 1e-9 && y - ey >= r.y0 - 1e-9 && y + ey <= r.y1 + 1e-9;
}

export function corners(p: PlanPose, hl: number, hw: number): [number, number][] {
  const c = Math.cos(p.theta), s = Math.sin(p.theta);
  const out: [number, number][] = [];
  for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) out.push([p.x + a * hl * c - b * hw * s, p.y + a * hl * s + b * hw * c]);
  return out;
}

function pointToAABB(px: number, py: number, b: AABB): number {
  const dx = Math.max(b.x0 - px, 0, px - b.x1);
  const dy = Math.max(b.y0 - py, 0, py - b.y1);
  return Math.hypot(dx, dy);
}

function pointToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/** Where the (un-inflated) box is closest to an obstacle: the contact to draw in red. */
export function findContact(world: PlanWorld, p: PlanPose, hl: number, hw: number): { x: number; y: number; against: string; distance: number } {
  const cs = corners(p, hl, hw);
  let best = { x: p.x, y: p.y, against: '', distance: Infinity };
  for (const b of world.obstacles) {
    for (const [x, y] of cs) {
      const d = pointToAABB(x, y, b);
      if (d < best.distance) best = { x, y, against: b.name, distance: d };
    }
    // Obstacle corners that are within reach (finite ones) against the box edges.
    for (const [ox, oy] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) {
      if (Math.abs(ox) > BIG / 2 || Math.abs(oy) > BIG / 2) continue;
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = cs[i], [bx, by] = cs[(i + 1) % 4];
        const d = pointToSegment(ox, oy, ax, ay, bx, by);
        if (d < best.distance) best = { x: ox, y: oy, against: b.name, distance: d };
      }
    }
  }
  return best;
}

export function search(world: PlanWorld, prm: SearchParams): SearchResult {
  const step = prm.step;
  // Rotation is a free axis of the search; edges between neighbouring states are checked exactly
  // (swept hull), so the box needs no inflation beyond the requested extra clearance.
  const nT = Math.ceil(180 / prm.maxAngleStepDeg);
  const dTheta = Math.PI / nT;
  const inflate = prm.extra;
  const hl = prm.halfL + inflate, hw = prm.halfW + inflate;

  const nx = Math.floor((world.gx1 - world.gx0) / step) + 1;
  const ny = Math.floor((world.gy1 - world.gy0) / step) + 1;
  const total = nx * ny * nT;
  const maxStates = prm.maxStates ?? 8_000_000;
  if (total > maxStates) throw new Error(`Search space too large (${total} states)`);

  const cosT = new Float64Array(nT), sinT = new Float64Array(nT);
  for (let k = 0; k < nT; k++) { cosT[k] = Math.cos(k * dTheta); sinT[k] = Math.sin(k * dTheta); }

  // 0 = unknown, 1 = free, 2 = blocked, 3 = visited
  const status = new Uint8Array(total);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let qh = 0, qt = 0;

  const idx = (ix: number, iy: number, k: number) => (k * ny + iy) * nx + ix;
  const isFree = (i: number, ix: number, iy: number, k: number): boolean => {
    const st = status[i];
    if (st === 1 || st === 3) return true;
    if (st === 2) return false;
    const x = world.gx0 + ix * step, y = world.gy0 + iy * step;
    const c = cosT[k], s = sinT[k];
    let hit = false;
    for (const b of world.obstacles) if (overlaps(x, y, c, s, hl, hw, b)) { hit = true; break; }
    status[i] = hit ? 2 : 1;
    return !hit;
  };
  const extent = (k: number) => {
    const ac = Math.abs(cosT[k]), as = Math.abs(sinT[k]);
    return [prm.halfL * ac + prm.halfW * as, prm.halfL * as + prm.halfW * ac];
  };

  // Seed with every free state entirely inside the start region.
  for (let k = 0; k < nT; k++) {
    const [ex, ey] = extent(k);
    for (let iy = 0; iy < ny; iy++) {
      const y = world.gy0 + iy * step;
      for (let ix = 0; ix < nx; ix++) {
        const x = world.gx0 + ix * step;
        if (!insideRegion(x, y, ex, ey, world.start)) continue;
        const i = idx(ix, iy, k);
        if (isFree(i, ix, iy, k)) { status[i] = 3; queue[qt++] = i; }
      }
    }
  }

  let goalIdx = -1;
  let bestIdx = qt > 0 ? queue[0] : -1, bestProg = -Infinity;
  const decode = (i: number) => {
    const ix = i % nx; const rest = (i - ix) / nx; const iy = rest % ny; const k = (rest - iy) / ny;
    return [ix, iy, k];
  };

  while (qh < qt) {
    const i = queue[qh++];
    const [ix, iy, k] = decode(i);
    const x = world.gx0 + ix * step, y = world.gy0 + iy * step;
    const pr = world.progress(x, y);
    if (pr > bestProg) { bestProg = pr; bestIdx = i; }
    const [ex, ey] = extent(k);
    if (insideRegion(x, y, ex, ey, world.goal)) { goalIdx = i; break; }
    const from: PlanPose = { x, y, theta: k * dTheta };
    // 26 neighbours: any combination of a step in x, in y and a turn, so the box can slide and
    // turn at once the way people actually walk a sofa round a corner.
    for (let n = 0; n < 27; n++) {
      const di = (n % 3) - 1, dj = (Math.floor(n / 3) % 3) - 1, dk = Math.floor(n / 9) - 1;
      if (di === 0 && dj === 0 && dk === 0) continue;
      const jx = ix + di, jy = iy + dj, jk = (k + dk + nT) % nT;
      if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
      const j = idx(jx, jy, jk);
      if (status[j] === 3) continue;
      if (!isFree(j, jx, jy, jk)) continue;
      const to: PlanPose = { x: world.gx0 + jx * step, y: world.gy0 + jy * step, theta: k * dTheta + dk * dTheta };
      if (sweepCollides(world, from, to, hl, hw)) continue;
      status[j] = 3;
      parent[j] = i;
      queue[qt++] = j;
    }
  }

  const toPose = (i: number): PlanPose => {
    const [ix, iy, k] = decode(i);
    return { x: world.gx0 + ix * step, y: world.gy0 + iy * step, theta: k * dTheta };
  };
  const chain = (end: number): PlanPose[] => {
    const out: PlanPose[] = [];
    for (let i = end; i !== -1; i = parent[i]) out.push(toPose(i));
    return out.reverse();
  };

  const found = goalIdx !== -1;
  const end = found ? goalIdx : bestIdx;
  const raw = end === -1 ? [] : chain(end);
  const poses = raw.length > 2 ? shortcut(world, raw, hl, hw, step) : raw;
  const furthest = end === -1 ? { x: 0, y: 0, theta: 0 } : toPose(end);
  const res: SearchResult = { found, poses, furthest, expanded: qh, angleStepDeg: (dTheta * 180) / Math.PI, step, inflation: inflate };
  if (!found && end !== -1) {
    const c = findContact(world, furthest, prm.halfL, prm.halfW);
    res.contact = { x: c.x, y: c.y, against: c.against };
  }
  return res;
}

/** Normalise an angle difference for a rectangle (180 degree symmetric) to (-pi/2, pi/2]. */
function dAngle(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI / 2) d -= Math.PI;
  while (d <= -Math.PI / 2) d += Math.PI;
  return d;
}

/** Straight-line move between poses, collision-checked finely with the same inflated box. */
function segmentFree(world: PlanWorld, a: PlanPose, b: PlanPose, hl: number, hw: number, _step: number): boolean {
  const dth = dAngle(a.theta, b.theta);
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 60)));
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const cur = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, theta: a.theta + dth * t };
    if (sweepCollides(world, prev, cur, hl, hw)) return false;
    prev = cur;
  }
  return true;
}

/** Greedy string-pulling so the animation moves smoothly instead of in grid steps. */
function shortcut(world: PlanWorld, poses: PlanPose[], hl: number, hw: number, step: number): PlanPose[] {
  const out: PlanPose[] = [poses[0]];
  let i = 0;
  while (i < poses.length - 1) {
    let j = poses.length - 1;
    // Look ahead a bounded distance so this stays fast.
    j = Math.min(j, i + 60);
    while (j > i + 1 && !segmentFree(world, poses[i], poses[j], hl, hw, step)) j--;
    // Unwrap theta so consecutive poses interpolate the short way.
    const prev = out[out.length - 1];
    out.push({ ...poses[j], theta: prev.theta + dAngle(prev.theta, poses[j].theta) });
    i = j;
  }
  return out;
}

/** Arc-length position of the nearest point on a polyline. */
export function polylineProgress(pts: [number, number][]): (x: number, y: number) => number {
  return (x, y) => {
    let best = Infinity, bestS = 0, acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const vx = bx - ax, vy = by - ay, len = Math.hypot(vx, vy);
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (len * len)));
      const d = Math.hypot(x - (ax + t * vx), y - (ay + t * vy));
      if (d < best) { best = d; bestS = acc + t * len; }
      acc += len;
    }
    return bestS;
  };
}

/** A U-turn half landing in plan. Flight 1 strip x in [0, f1], flight 2 strip x in [f1+gap, total]. */
export function landingWorld(o: { total: number; depth: number; gap: number; f1: number; divider: 'wall' | 'rail'; removeDivider: boolean; reach: number; step: number }): PlanWorld {
  const { total, depth, gap, f1 } = o;
  const obstacles: AABB[] = [
    { x0: -BIG, y0: -BIG, x1: 0, y1: BIG, name: 'side wall' },
    { x0: total, y0: -BIG, x1: BIG, y1: BIG, name: 'side wall' },
    { x0: -BIG, y0: depth, x1: BIG, y1: BIG, name: 'back wall of the landing' },
  ];
  if (!o.removeDivider) obstacles.push({ x0: f1, y0: -BIG, x1: f1 + gap, y1: 0, name: o.divider === 'wall' ? 'wall between the flights' : 'handrail between the flights' });
  const f2c = (f1 + gap + total) / 2;
  return {
    obstacles,
    gx0: 0, gx1: total, gy0: -(o.reach + 2 * o.step), gy1: depth,
    start: { x0: 0, y0: -BIG, x1: f1, y1: 0, name: 'flight 1' },
    goal: { x0: f1 + gap, y0: -BIG, x1: total, y1: 0, name: 'flight 2' },
    progress: polylineProgress([[f1 / 2, -BIG / 10], [f1 / 2, depth / 2], [f2c, depth / 2], [f2c, -BIG / 10]]),
  };
}

/** A right-angled corner: corridor 1 (width a) runs up the y axis, corridor 2 (width b) runs along x. */
export function cornerWorld(o: { a: number; b: number; reach: number; step: number }): PlanWorld {
  const { a, b, reach, step } = o;
  return {
    obstacles: [
      { x0: -BIG, y0: -BIG, x1: 0, y1: BIG, name: 'outer wall' },
      { x0: -BIG, y0: b, x1: BIG, y1: BIG, name: 'outer wall' },
      { x0: a, y0: -BIG, x1: BIG, y1: 0, name: 'inside corner' },
    ],
    gx0: 0, gx1: a + reach + 2 * step, gy0: -(reach + 2 * step), gy1: b,
    start: { x0: 0, y0: -BIG, x1: a, y1: 0, name: 'corridor in' },
    goal: { x0: a, y0: 0, x1: BIG, y1: b, name: 'corridor out' },
    progress: polylineProgress([[a / 2, -BIG / 10], [a / 2, b / 2], [BIG / 10, b / 2]]),
  };
}
