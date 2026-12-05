// Turning a traced floor plan into a room. The user drags four dots onto the room's corners on a plan
// image (a listing's floor plan, a screenshot of a PDF, or a photo of a paper plan), marks the room
// door and any other doors and windows with two dots each, and types the lengths the plan labels.
//
// Rooms here are rectangles: x runs along the door wall (wall 0), y into the room, walls go
// anticlockwise (0 door wall, 1 right, 2 far, 3 left), seen from above with the door wall at the
// bottom, as in the plan view. A plan image is also seen from above, so the mapping must not mirror it:
// the corners are put in clockwise screen order and sent to the room's corners in the same order.
import type { Room } from '../data/types';
import { apply, homography, isConvex, orderCorners, wOf, type P } from '../photo/plane';

export type LengthUnit = 'mm' | 'cm' | 'm' | 'ft';

/**
 * A length as written on a plan, in cm. Accepts "3400", "3.4", "340", "11'2\"", "11' 2", "11 ft 2 in",
 * "11.5" (feet) with the unit chosen. A unit written in the text ("3.4m", "3400 mm") wins over the choice.
 */
export function parseLength(text: string, unit: LengthUnit): number | null {
  const t = text.trim().toLowerCase().replace(/,/g, '.').replace(/[’′]/g, "'").replace(/[”″]/g, '"');
  if (!t) return null;
  const ftIn = /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/.exec(t);
  if (ftIn) return round((parseFloat(ftIn[1]) * 12 + (ftIn[2] ? parseFloat(ftIn[2]) : 0)) * 2.54);
  const m = /^(\d+(?:\.\d+)?)\s*(mm|cm|m|ft|in|"|)?$/.exec(t);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const u = m[2] || unit;
  const cm = u === 'mm' ? n / 10 : u === 'cm' ? n : u === 'm' ? n * 100 : u === 'ft' ? n * 30.48 : n * 2.54;
  return Number.isFinite(cm) && cm > 0 ? round(cm) : null;
}
const round = (cm: number) => Math.round(cm * 10) / 10;

const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Distance from p to the segment a–b. */
function segDist(p: P, a: P, b: P): number {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const L2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2));
  return dist(p, [a[0] + t * vx, a[1] + t * vy]);
}

/** Which edge of the ordered quad (edge i runs from q[i] to q[i+1]) is nearest the midpoint of a–b. */
export function nearestEdge(q: P[], a: P, b: P): number {
  const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let best = 0, bd = Infinity;
  for (let i = 0; i < 4; i++) { const d = segDist(mid, q[i], q[(i + 1) % 4]); if (d < bd) { bd = d; best = i; } }
  return best;
}

/**
 * The side wall's length from the drawing's proportions, when the plan is drawn square on (a
 * screenshot, not a photo at an angle): opposite edges within 4 % and corners within 4° of square.
 * Null when the shape is not a clean rectangle, so the user must type the side wall.
 */
export function sideFromDrawing(q: P[], doorEdge: number, doorWallCm: number): number | null {
  const e = (i: number) => dist(q[i % 4], q[(i + 1) % 4]);
  const a1 = e(doorEdge), a2 = e(doorEdge + 2), b1 = e(doorEdge + 1), b2 = e(doorEdge + 3);
  if (Math.abs(a1 - a2) / Math.max(a1, a2) > 0.04 || Math.abs(b1 - b2) / Math.max(b1, b2) > 0.04) return null;
  for (let i = 0; i < 4; i++) {
    const p = q[i], u = q[(i + 1) % 4], v = q[(i + 3) % 4];
    const cos = ((u[0] - p[0]) * (v[0] - p[0]) + (u[1] - p[1]) * (v[1] - p[1])) / (dist(p, u) * dist(p, v));
    if (Math.abs(cos) > Math.sin((4 * Math.PI) / 180)) return null;
  }
  return round((doorWallCm * (b1 + b2)) / (a1 + a2));
}

export interface Opening { a: P; b: P }

export interface PlanRoom {
  width: number;
  depth: number;
  doors: { wall: 0 | 1 | 2 | 3; offset: number; width: number }[];
  windows: { wall: 0 | 1 | 2 | 3; offset: number; width: number }[];
}

export type PlanResult = { ok: true; room: PlanRoom; doorEdge: number } | { ok: false; problem: string; doorEdge: number | null };

/**
 * Map the traced plan to a room. `corners` in any order; `roomDoor` decides which edge is the door
 * wall. `side` may be null when the drawing is square on (then its proportions give the side wall).
 */
export function planToRoom(corners: P[], roomDoor: Opening, doorWall: number | null, side: number | null, others: { doors: Opening[]; windows: Opening[] }, toScale = true): PlanResult {
  const q = orderCorners(corners);
  if (!isConvex(q)) return { ok: false, problem: 'Put each blue dot on a different corner of the room.', doorEdge: null };
  const k = nearestEdge(q, roomDoor.a, roomDoor.b);
  if (!doorWall) return { ok: false, problem: 'Type the length of the door wall, as the plan labels it.', doorEdge: k };
  const W = doorWall;
  if (side === null && !toScale) return { ok: false, problem: "Type the side wall's length too, or tick “drawn to scale” if the plan is a screenshot drawn to scale.", doorEdge: k };
  const D = side ?? sideFromDrawing(q, k, W);
  if (!D) return { ok: false, problem: "This plan isn't drawn square on, so its proportions can't give the side wall. Type the side wall's length too.", doorEdge: k };
  // The door edge q[k] -> q[k+1], clockwise on screen, is the bottom wall run right to left.
  const at = (i: number) => q[(k + i) % 4];
  const h = homography([at(0), at(1), at(2), at(3)], [[W, 0], [0, 0], [0, D], [W, D]]);
  if (!h) return { ok: false, problem: 'The blue dots are too close together. Spread them onto the four corners.', doorEdge: k };
  const side0 = Math.sign(wOf(h, q[0]));

  const len = (w: number) => (w % 2 === 0 ? W : D);
  // Distance along wall w from its start corner (anticlockwise: (0,0), (W,0), (W,D), (0,D)).
  const along = (w: number, [x, y]: P) => (w === 0 ? x : w === 1 ? y : w === 2 ? W - x : D - y);
  const onWall = ([x, y]: P) => [Math.abs(y), Math.abs(x - W), Math.abs(y - D), Math.abs(x)];

  const place = (o: Opening, forceWall?: number) => {
    const pa = apply(h, o.a, side0), pb = apply(h, o.b, side0);
    if (!pa || !pb) return null;
    const mid: P = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
    const ds = onWall(mid);
    const w = (forceWall ?? ds.indexOf(Math.min(...ds))) as 0 | 1 | 2 | 3;
    const L = len(w);
    const ta = Math.max(0, Math.min(L, along(w, pa))), tb = Math.max(0, Math.min(L, along(w, pb)));
    const width = round(Math.abs(tb - ta));
    if (width < 1) return null;
    return { wall: w, offset: round(Math.min(ta, tb)), width };
  };

  const main = place(roomDoor, 0);
  if (!main) return { ok: false, problem: 'Spread the two orange dots across the room door, one at each side of the opening.', doorEdge: k };
  const doors = [main], windows: PlanRoom['windows'] = [];
  for (const [i, d] of others.doors.entries()) {
    const x = place(d);
    if (!x) return { ok: false, problem: `Door ${i + 2}: spread its two dots onto the sides of its opening.`, doorEdge: k };
    doors.push(x);
  }
  for (const [i, d] of others.windows.entries()) {
    const x = place(d);
    if (!x) return { ok: false, problem: `Window ${i + 1}: spread its two dots onto its ends.`, doorEdge: k };
    windows.push(x);
  }
  // The same limits the room editor accepts.
  const badDoor = doors.findIndex((d) => d.width < 40 || d.width > 300);
  if (badDoor >= 0) return { ok: false, problem: `${badDoor === 0 ? 'The room door' : `Door ${badDoor + 1}`} reads ${Math.round(doors[badDoor].width)} cm wide. Put its two dots on the sides of the opening.`, doorEdge: k };
  const badWin = windows.findIndex((w) => w.width < 20 || w.width > 800);
  if (badWin >= 0) return { ok: false, problem: `Window ${badWin + 1} reads ${Math.round(windows[badWin].width)} cm wide. Put its two dots on its ends.`, doorEdge: k };
  if (D < 100 || D > 1500) return { ok: false, problem: `That makes the side wall ${Math.round(D)} cm. Check the corners, or type the side wall's length.`, doorEdge: k };
  return { ok: true, room: { width: W, depth: D, doors, windows }, doorEdge: k };
}

/** The traced plan as a room, for the preview. */
export function previewRoom(p: PlanRoom, idPrefix = ''): Room {
  return {
    id: 'plan-preview', name: 'From the plan', source: '', placeholder: false,
    width: p.width, depth: p.depth, ceiling: null, floor: null, hasLift: null,
    doors: p.doors.map((d, i) => ({ id: `${idPrefix}d${i}`, label: i === 0 ? 'Room door' : `Door ${i + 1}`, ...d, hinge: 'end', swingsIn: true })),
    windows: p.windows.map((w, i) => ({ id: `${idPrefix}w${i}`, ...w, sill: null, bearing: null })),
    fixed: [],
  };
}

