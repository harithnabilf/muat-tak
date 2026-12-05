// Turning a traced floor plan into a room. The user drags four dots onto the room's corners on a plan
// image (a listing's floor plan, a screenshot of a PDF, or a photo of a paper plan), marks the room
// door and any other doors and windows with two dots each, and types the lengths the plan labels.
//
// Rooms here are rectangles: x runs along the door wall (wall 0), y into the room, walls go
// anticlockwise (0 door wall, 1 right, 2 far, 3 left), seen from above with the door wall at the
// bottom, as in the plan view. A plan image is also seen from above, so the mapping must not mirror it:
// the corners are put in clockwise screen order and sent to the room's corners in the same order.
import type { FixedItem, FixedKind, Room } from '../data/types';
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
/** A door as read from a plan: which end the leaf is hinged at and whether it opens into the room, when the plan draws it. */
export interface PlanDoor extends Opening { hinge?: 'a' | 'b' | null; swingsIn?: boolean | null }
/** A piece of furniture drawn on the plan: the four corners of its outline in the image, any order. */
export interface PlanPiece { kind: FixedKind; label: string; quad: P[] }

type Wall = 0 | 1 | 2 | 3;
export interface PlanRoom {
  width: number;
  depth: number;
  doors: { wall: Wall; offset: number; width: number; hinge?: 'start' | 'end'; swingsIn?: boolean }[];
  windows: { wall: Wall; offset: number; width: number }[];
  /** Furniture drawn on the plan, placed and sized from the drawing (so only as good as the drawing's scale). */
  fixed?: Pick<FixedItem, 'kind' | 'label' | 'x' | 'y' | 'l' | 'w' | 'rot'>[];
  /** Pieces on the plan that could not be placed (drawn outside the traced room, or too small or large to be furniture). */
  skipped?: string[];
}

export type PlanResult = { ok: true; room: PlanRoom; doorEdge: number } | { ok: false; problem: string; doorEdge: number | null };

/** Furniture this close to a wall on the drawing (cm) is taken to stand against it. */
const SNAP = 6;

/**
 * A piece's outline (already in room cm) as a piece standing in the room: turned in 90° steps, its long
 * side is its front and faces the side with more free floor. Null when it can't be furniture in this room.
 */
export function pieceFromRect(r: { x0: number; y0: number; x1: number; y1: number }, W: number, D: number): Pick<FixedItem, 'x' | 'y' | 'l' | 'w' | 'rot'> | null {
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  if (cx < 0 || cx > W || cy < 0 || cy > D) return null;
  // An outline drawn past a wall ends at the wall. Whole centimetres, so its edges are whole too.
  const cx0 = Math.max(0, r.x0), cy0 = Math.max(0, r.y0);
  const sx = Math.round(Math.min(W, r.x1) - cx0), sy = Math.round(Math.min(D, r.y1) - cy0);
  // Stand it against a wall it touches or nearly touches, keeping its size.
  const x0 = cx0 < SNAP ? 0 : W - (cx0 + sx) < SNAP ? W - sx : Math.round(cx0);
  const y0 = cy0 < SNAP ? 0 : D - (cy0 + sy) < SNAP ? D - sy : Math.round(cy0);
  if (Math.min(sx, sy) < 10 || Math.max(sx, sy) > 400) return null;
  const x = x0 + sx / 2, y = y0 + sy / 2;
  if (sx >= sy) return { x, y, l: sx, w: sy, rot: D - (y0 + sy) >= y0 ? 0 : 180 };
  return { x, y, l: sy, w: sx, rot: W - (x0 + sx) >= x0 ? 270 : 90 };
}

/**
 * Map the traced plan to a room. `corners` in any order; `roomDoor` decides which edge is the door
 * wall. `side` may be null when the drawing is square on (then its proportions give the side wall).
 */
export function planToRoom(corners: P[], roomDoor: PlanDoor, doorWall: number | null, side: number | null, others: { doors: PlanDoor[]; windows: Opening[]; furniture?: PlanPiece[] }, toScale = true): PlanResult {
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
    // Whole centimetres: a drawing is not read finer than that.
    // An opening that reaches the wall's end stops there, so it never runs past a wall of 274.3 cm.
    const offset = Math.round(Math.min(ta, tb));
    const far = Math.max(ta, tb);
    const width = Math.round(((far > L - 0.5 ? L : Math.round(far)) - offset) * 10) / 10;
    if (width < 1) return null;
    return { wall: w, offset, width, ta, tb };
  };
  // A door also carries what the plan draws of its leaf: the hinge end and the side it opens to.
  const placeDoor = (o: PlanDoor, forceWall?: number): PlanRoom['doors'][number] | null => {
    const x = place(o, forceWall);
    if (!x) return null;
    return {
      wall: x.wall, offset: x.offset, width: x.width,
      ...(o.hinge ? { hinge: (o.hinge === 'a') === (x.ta <= x.tb) ? 'start' as const : 'end' as const } : {}),
      ...(typeof o.swingsIn === 'boolean' ? { swingsIn: o.swingsIn } : {}),
    };
  };
  const placeWindow = (o: Opening): PlanRoom['windows'][number] | null => {
    const x = place(o);
    return x && { wall: x.wall, offset: x.offset, width: x.width };
  };

  const main = placeDoor(roomDoor, 0);
  if (!main) return { ok: false, problem: 'Spread the two orange dots across the room door, one at each side of the opening.', doorEdge: k };
  const doors = [main], windows: PlanRoom['windows'] = [];
  for (const [i, d] of others.doors.entries()) {
    const x = placeDoor(d);
    if (!x) return { ok: false, problem: `Door ${i + 2}: spread its two dots onto the sides of its opening.`, doorEdge: k };
    doors.push(x);
  }
  for (const [i, d] of others.windows.entries()) {
    const x = placeWindow(d);
    if (!x) return { ok: false, problem: `Window ${i + 1}: spread its two dots onto its ends.`, doorEdge: k };
    windows.push(x);
  }
  // The same limits the room editor accepts.
  const badDoor = doors.findIndex((d) => d.width < 40 || d.width > 300);
  if (badDoor >= 0) return { ok: false, problem: `${badDoor === 0 ? 'The room door' : `Door ${badDoor + 1}`} reads ${Math.round(doors[badDoor].width)} cm wide. Put its two dots on the sides of the opening.`, doorEdge: k };
  const badWin = windows.findIndex((w) => w.width < 20 || w.width > 800);
  if (badWin >= 0) return { ok: false, problem: `Window ${badWin + 1} reads ${Math.round(windows[badWin].width)} cm wide. Put its two dots on its ends.`, doorEdge: k };
  if (D < 100 || D > 1500) return { ok: false, problem: `That makes the side wall ${Math.round(D)} cm. Check the corners, or type the side wall's length.`, doorEdge: k };
  // Furniture: each outline goes through the same mapping; its box in the room is the piece.
  const fixed: NonNullable<PlanRoom['fixed']> = [], skipped: string[] = [];
  for (const f of others.furniture ?? []) {
    const pts = f.quad.map((p) => apply(h, p, side0));
    const xs = pts.map((p) => p?.[0] ?? NaN), ys = pts.map((p) => p?.[1] ?? NaN);
    const piece = pts.length >= 3 && [...xs, ...ys].every(Number.isFinite)
      ? pieceFromRect({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }, W, D) : null;
    if (piece) fixed.push({ kind: f.kind, label: f.label, ...piece }); else skipped.push(f.label);
  }
  return { ok: true, room: { width: W, depth: D, doors, windows, ...(others.furniture ? { fixed, skipped } : {}) }, doorEdge: k };
}

/** Typical height and standing room for a piece read from a plan (a plan shows neither), and its colour. */
export const PIECE_DEFAULTS: Record<FixedKind, { h: number; access: number; colour: string }> = {
  bed: { h: 45, access: 55, colour: '#d9d4ca' },
  wardrobe: { h: 180, access: 60, colour: '#c8b9a2' },
  desk: { h: 75, access: 70, colour: '#cfc8bb' },
  sofa: { h: 80, access: 55, colour: '#b9bcc4' },
  bookcase: { h: 180, access: 55, colour: '#c8b9a2' },
  drawers: { h: 80, access: 60, colour: '#c8b9a2' },
  chair: { h: 90, access: 30, colour: '#8e8e93' },
  tv: { h: 50, access: 40, colour: '#c8b9a2' },
  other: { h: 80, access: 40, colour: '#cfc8bb' },
};

/** The traced plan as a room, for the preview. */
export function previewRoom(p: PlanRoom, idPrefix = ''): Room {
  return {
    id: 'plan-preview', name: 'From the plan', source: '', placeholder: false,
    width: p.width, depth: p.depth, ceiling: null, floor: null, hasLift: null,
    doors: p.doors.map((d, i) => ({ id: `${idPrefix}d${i}`, label: i === 0 ? 'Room door' : `Door ${i + 1}`, ...d, hinge: d.hinge ?? 'end', swingsIn: d.swingsIn ?? true })),
    windows: p.windows.map((w, i) => ({ id: `${idPrefix}w${i}`, ...w, sill: null, bearing: null })),
    fixed: (p.fixed ?? []).map((f, i) => {
      const t = PIECE_DEFAULTS[f.kind];
      return {
        id: `${idPrefix}f${i}`, ...f, h: t.h, accessDepth: t.access, colour: t.colour,
        ...(f.kind === 'wardrobe' ? { frontDoors: { count: f.l < 55 ? 1 : f.l < 130 ? 2 : 3, width: f.l / (f.l < 55 ? 1 : f.l < 130 ? 2 : 3) } } : {}),
      };
    }),
  };
}

