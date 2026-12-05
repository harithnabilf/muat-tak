// A place to pray: which way the qibla is in the room, and a clear spot for the prayer mat facing it.
// Deterministic geometry, no AI. The qibla is at any angle to the walls, so the mat is a turned
// rectangle and is checked against the furniture, the doorways and the door swings with the
// separating-axis test (all of them are convex shapes).
import type { Room, RoomPrayer } from '../data/types';
import type { VerdictState } from '../verdict';
import { footprint, itemDoorSwings, roomDoorSwings, type Placed, type Rect, type Swing } from './roomChecks';

// ---------- the qibla bearing ----------

/** The Kaaba in Makkah, degrees. */
export const KAABA = { lat: 21.4225, lon: 39.8262 };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
/** An angle in [0, 360). */
export const norm360 = (a: number) => ((a % 360) + 360) % 360;

/** Initial great-circle bearing from a place to the Kaaba, degrees clockwise from true north. */
export function qiblaBearing(lat: number, lon: number): number {
  const p1 = rad(lat), p2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return norm360(deg(Math.atan2(y, x)));
}

/** Malaysian state capitals and big cities, for when the person would rather not share their location.
 * Only the name and the bearing worked out from it are kept with the room. */
export const PLACES: { name: string; lat: number; lon: number }[] = [
  { name: 'Kuala Lumpur', lat: 3.139, lon: 101.687 },
  { name: 'Putrajaya', lat: 2.926, lon: 101.696 },
  { name: 'Shah Alam', lat: 3.073, lon: 101.518 },
  { name: 'Seremban', lat: 2.726, lon: 101.938 },
  { name: 'Melaka', lat: 2.189, lon: 102.25 },
  { name: 'Johor Bahru', lat: 1.493, lon: 103.741 },
  { name: 'Ipoh', lat: 4.597, lon: 101.09 },
  { name: 'George Town', lat: 5.414, lon: 100.329 },
  { name: 'Alor Setar', lat: 6.121, lon: 100.367 },
  { name: 'Kangar', lat: 6.441, lon: 100.198 },
  { name: 'Kota Bharu', lat: 6.125, lon: 102.238 },
  { name: 'Kuala Terengganu', lat: 5.329, lon: 103.137 },
  { name: 'Kuantan', lat: 3.807, lon: 103.326 },
  { name: 'Kuching', lat: 1.553, lon: 110.359 },
  { name: 'Kota Kinabalu', lat: 5.98, lon: 116.074 },
];

/** A typical prayer mat (sejadah), cm: our default, not a standard. */
export const MAT_DEFAULT = { w: 70, l: 120 };

export function newPrayer(): RoomPrayer {
  const kl = PLACES[0];
  return { heading: null, headingHow: null, qibla: Math.round(qiblaBearing(kl.lat, kl.lon) * 10) / 10, qiblaFrom: kl.name, mat: { ...MAT_DEFAULT } };
}

/** Which way the qibla is in the room: degrees clockwise from facing the far wall from the door wall (+y). */
export function qiblaInRoom(p: RoomPrayer): number | null {
  return p.heading === null ? null : norm360(p.qibla - p.heading);
}

/** Unit vector on the plan for an angle clockwise from +y: 0 = (0, 1), 90 = (1, 0) towards the right wall. */
export function dirOf(angle: number): [number, number] {
  return [Math.sin(rad(angle)), Math.cos(rad(angle))];
}

/** "west-north-west"-style words for a compass bearing, so a number reads as a direction. */
export function compassWords(b: number): string {
  const names = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east',
    'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
  return names[Math.round(norm360(b) / 22.5) % 16];
}

// ---------- convex shapes ----------

type P = [number, number];

function rectPts(r: Rect): P[] {
  return [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
}

/** A door's swing as a convex polygon: the hinge and its arc. */
function swingPts(s: Swing): P[] {
  const out: P[] = [s.hinge];
  for (let d = 0; d <= 90; d += 10) {
    const a = rad(d);
    out.push([s.hinge[0] + s.width * (s.closed[0] * Math.cos(a) + s.open[0] * Math.sin(a)), s.hinge[1] + s.width * (s.closed[1] * Math.cos(a) + s.open[1] * Math.sin(a))]);
  }
  return out;
}

/** The mat's four corners: centre (x, y), facing `angle`, w across and l along. */
export function matCorners(x: number, y: number, angle: number, w: number, l: number): P[] {
  const [ux, uy] = dirOf(angle), vx = uy, vy = -ux; // u: towards the qibla; v: to the right of it
  const hl = l / 2, hw = w / 2;
  return [
    [x + ux * hl - vx * hw, y + uy * hl - vy * hw], [x + ux * hl + vx * hw, y + uy * hl + vy * hw],
    [x - ux * hl + vx * hw, y - uy * hl + vy * hw], [x - ux * hl - vx * hw, y - uy * hl - vy * hw],
  ];
}

function bounds(pts: P[]): Rect {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1 };
}

/** Do two convex polygons overlap (touching edges don't count)? */
function polysOverlap(a: P[], b: P[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
      const nx = y1 - y0, ny = x0 - x1;
      if (nx === 0 && ny === 0) continue;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const [x, y] of a) { const d = x * nx + y * ny; if (d < amin) amin = d; if (d > amax) amax = d; }
      for (const [x, y] of b) { const d = x * nx + y * ny; if (d < bmin) bmin = d; if (d > bmax) bmax = d; }
      const eps = 0.01 * Math.hypot(nx, ny);
      if (amax <= bmin + eps || bmax <= amin + eps) return false;
    }
  }
  return true;
}

// ---------- finding a spot ----------

export interface PrayerSpot { x: number; y: number; angle: number; w: number; l: number }

/** Space kept clear around the mat, from furniture and doors (not walls), for a spot to count as roomy. */
export const PRAYER_MARGIN = 10;
/** How deep the strip just inside every doorway is kept free: you can't pray where people walk in. */
const DOORWAY_DEPTH = 60;
const STEP = 5;

interface Obstacle { pts: P[]; box: Rect }

/** What the mat must keep clear of in the room itself: furniture, door swings and the doorways. */
function obstacles(room: Room): Obstacle[] {
  const out: Obstacle[] = [];
  const add = (pts: P[]) => out.push({ pts, box: bounds(pts) });
  for (const f of room.fixed) add(rectPts(footprint(f)));
  for (const s of [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)]) add(swingPts(s));
  const T: P[] = [[1, 0], [0, 1], [-1, 0], [0, -1]], N: P[] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  for (const d of room.doors) {
    const s: P = d.wall === 0 ? [0, 0] : d.wall === 1 ? [room.width, 0] : d.wall === 2 ? [room.width, room.depth] : [0, room.depth];
    const [tx, ty] = T[d.wall], [nx, ny] = N[d.wall];
    const a: P = [s[0] + tx * d.offset, s[1] + ty * d.offset], b: P = [a[0] + tx * d.width, a[1] + ty * d.width];
    add([a, b, [b[0] + nx * DOORWAY_DEPTH, b[1] + ny * DOORWAY_DEPTH], [a[0] + nx * DOORWAY_DEPTH, a[1] + ny * DOORWAY_DEPTH]]);
  }
  return out;
}

function hits(poly: P[], o: Obstacle): boolean {
  const bb = bounds(poly);
  if (bb.x1 <= o.box.x0 || o.box.x1 <= bb.x0 || bb.y1 <= o.box.y0 || o.box.y1 <= bb.y0) return false;
  return polysOverlap(poly, o.pts);
}

/** How far in front of the mat the wall is (from the middle of its front edge, along the qibla). */
function frontGap(room: Room, x: number, y: number, angle: number, l: number): number {
  const [ux, uy] = dirOf(angle);
  const fx = x + ux * l / 2, fy = y + uy * l / 2;
  const tx = ux > 1e-9 ? (room.width - fx) / ux : ux < -1e-9 ? -fx / ux : Infinity;
  const ty = uy > 1e-9 ? (room.depth - fy) / uy : uy < -1e-9 ? -fy / uy : Infinity;
  return Math.min(tx, ty);
}

/** A spot clear of the room itself, with the mat grown by the margin (what the new item is tested against). */
interface Clear { x: number; y: number; gap: number; big: P[] }

/** Every spot (5 cm grid) where the mat lies inside the walls and keeps `margin` from the room's own
 * furniture, swings and doorways, nearest-the-wall first. Worked out once per room: "Find best spot"
 * tries many places for the new item and then only has to test the item against these. */
const cache = new WeakMap<Room, Map<string, Clear[]>>();
function roomSpots(room: Room, angle: number, mat: { w: number; l: number }, margin: number): Clear[] {
  const key = `${angle}|${mat.w}|${mat.l}|${margin}`;
  let byKey = cache.get(room);
  const hit = byKey?.get(key);
  if (hit) return hit;
  const obs = obstacles(room), out: Clear[] = [];
  for (let y = STEP; y < room.depth; y += STEP) {
    for (let x = STEP; x < room.width; x += STEP) {
      const m = matCorners(x, y, angle, mat.w, mat.l);
      if (m.some(([px, py]) => px < -0.01 || py < -0.01 || px > room.width + 0.01 || py > room.depth + 0.01)) continue;
      const big = margin > 0 ? matCorners(x, y, angle, mat.w + 2 * margin, mat.l + 2 * margin) : m;
      if (obs.some((o) => hits(big, o))) continue;
      out.push({ x, y, gap: frontGap(room, x, y, angle, mat.l), big });
    }
  }
  out.sort((a, b) => a.gap - b.gap); // stable: ties keep grid order
  if (!byKey) { byKey = new Map(); cache.set(room, byKey); }
  byKey.set(key, out);
  return out;
}

/**
 * The best clear spot for the mat facing the qibla, or null. A spot with PRAYER_MARGIN to spare beats
 * one without; among those, the one with its front closest to a wall (out of the way, as people pray).
 */
export function findPrayerSpot(room: Room, placed: Placed | null, angle: number, mat: { w: number; l: number }): { spot: PrayerSpot; roomy: boolean } | null {
  const item: Obstacle | null = placed ? (() => { const pts = rectPts(footprint(placed)); return { pts, box: bounds(pts) }; })() : null;
  for (const margin of [PRAYER_MARGIN, 0]) {
    const best = roomSpots(room, angle, mat, margin).find((c) => !item || !hits(c.big, item));
    if (best) return { spot: { x: best.x, y: best.y, angle, w: mat.w, l: mat.l }, roomy: margin > 0 };
  }
  return null;
}

export interface PrayerResult {
  state: VerdictState;
  /** Short badge text. */
  text: string;
  /** One sentence on what was found. */
  reason: string;
  /** Qibla direction in the room, clockwise from straight in; null until the direction is set. */
  angle: number | null;
  spot: PrayerSpot | null;
  /** The new item is what takes the spot away (or leaves only a tight one). */
  worsenedByItem: boolean;
}

const RANK: Record<string, number> = { yes: 0, close: 1, no: 2 };

type SpotState = 'yes' | 'close' | 'no';

/** The prayer check for a room with the new item in it (or none). */
export function checkPrayer(room: Room, placed: Placed | null): PrayerResult | null {
  const p = room.prayer;
  if (!p) return null;
  // The room's own direction stands in until the place to pray has one (as roomHeading in direction.ts).
  const angle = qiblaInRoom({ ...p, heading: p.heading ?? room.heading ?? null });
  if (angle === null) return { state: 'unknown', text: 'Qibla not set', reason: 'Set which way the qibla is in Your room to keep a clear spot to pray.', angle, spot: null, worsenedByItem: false };
  const at = (pl: Placed | null) => {
    const f = findPrayerSpot(room, pl, angle, p.mat);
    return { f, state: (f ? (f.roomy ? 'yes' : 'close') : 'no') as SpotState };
  };
  const now = at(placed);
  const before = placed && now.state !== 'yes' ? at(null) : now;
  const worsened = !!placed && RANK[now.state] > RANK[before.state];
  const size = `${Math.round(p.mat.w)} × ${Math.round(p.mat.l)} cm`;
  const reason = now.state === 'yes' ? `A ${size} prayer mat fits facing the qibla direction you set, clear of furniture and doors.`
    : now.state === 'close' ? `A ${size} prayer mat fits facing the qibla direction you set, but with less than ${PRAYER_MARGIN} cm to spare beside furniture or a door${worsened ? ' once the new item is in' : ''}.`
    : worsened ? `With the new item in, there is no clear spot for a ${size} prayer mat facing the qibla. Without it there is.`
    : `No clear spot for a ${size} prayer mat facing the qibla, even without the new item.`;
  return {
    state: now.state, angle, spot: now.f?.spot ?? null, worsenedByItem: worsened, reason,
    text: now.state === 'yes' ? 'Clear spot' : now.state === 'close' ? 'Tight spot' : 'No clear spot',
  };
}
