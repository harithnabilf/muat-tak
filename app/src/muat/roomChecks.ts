// Muat: does the assembled item fit the room without blocking a door or the way through?
// Deterministic geometry, no AI. Lengths in cm. Furniture turns in 90 degree steps, so every
// footprint is an axis-aligned rectangle.
import type { FixedItem, Room, RoomDoor } from '../data/types';
import type { VerdictState } from '../verdict';
import { checkPrayer, type PrayerResult } from './prayer';

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Placed {
  id: string; label: string; x: number; y: number; l: number; w: number; h: number; rot: 0 | 90 | 180 | 270; accessDepth: number;
  /** Built lying on the floor and then stood up (flat-pack wardrobes and bookcases): needs ceiling for its diagonal. */
  /** Built lying down and stood up (flat-pack): true; arrives assembled: false; not stated: null. */
  tiltUp?: boolean | null;
  /** The height is not stated by the seller (h is then only a drawing height). */
  heightUnknown?: boolean;
  /** Reached from either long side, like a bed: the walkway may arrive at its front or its back. */
  bothSides?: boolean;
}

export const WALKWAY_DEFAULTS = { green: 60, amber: 45 }; // our defaults, adjustable; not a standard
/** With someone in a wheelchair: a route 90 cm clear (MS 1184:2014 for a route where people seldom pass,
 *  as quoted by the Malaysian Institute of Architects; the US ADA 2010 asks 91.5 cm), and a short pinch
 *  of 80 cm, about a door's clear opening (ADA 81.5 cm), counted as tight. */
export const WHEELCHAIR_WALKWAY = { green: 90, amber: 80 };
/** A wheelchair turns round in a 150 cm circle (MS 1184 as quoted above; ADA 152.5 cm). */
export const WHEELCHAIR_TURN = 150;
export const CELL = 5;

type AnyItem = Pick<FixedItem, 'x' | 'y' | 'l' | 'w' | 'rot'>;

export function footprint(it: AnyItem): Rect {
  const side = it.rot === 0 || it.rot === 180;
  const ex = (side ? it.l : it.w) / 2, ey = (side ? it.w : it.l) / 2;
  return { x0: it.x - ex, y0: it.y - ey, x1: it.x + ex, y1: it.y + ey };
}

/** Unit vector the item's front faces. rot 0: +y, 90: -x, 180: -y, 270: +x. */
export function frontDir(rot: number): [number, number] {
  return rot === 0 ? [0, 1] : rot === 90 ? [-1, 0] : rot === 180 ? [0, -1] : [1, 0];
}

export function accessZone(it: AnyItem & { accessDepth: number }): Rect {
  const f = footprint(it);
  const [fx, fy] = frontDir(it.rot);
  const d = it.accessDepth;
  if (fx === 1) return { x0: f.x1, y0: f.y0, x1: f.x1 + d, y1: f.y1 };
  if (fx === -1) return { x0: f.x0 - d, y0: f.y0, x1: f.x0, y1: f.y1 };
  if (fy === 1) return { x0: f.x0, y0: f.y1, x1: f.x1, y1: f.y1 + d };
  return { x0: f.x0, y0: f.y0 - d, x1: f.x1, y1: f.y0 };
}

/** Where you stand to use it: the front, and for a bed the back too (you get in from either long side). */
export function accessZones(it: AnyItem & { accessDepth: number }, bothSides: boolean): Rect[] {
  const front = accessZone(it);
  if (!bothSides) return [front];
  return [front, accessZone({ ...it, rot: ((it.rot + 180) % 360) as AnyItem['rot'] })];
}

const overlap = (a: Rect, b: Rect, eps = 0.01) => a.x0 < b.x1 - eps && b.x0 < a.x1 - eps && a.y0 < b.y1 - eps && b.y0 < a.y1 - eps;
const inside = (px: number, py: number, r: Rect) => px > r.x0 && px < r.x1 && py > r.y0 && py < r.y1;
function pointRectDist(px: number, py: number, r: Rect): number {
  const dx = Math.max(r.x0 - px, 0, px - r.x1), dy = Math.max(r.y0 - py, 0, py - r.y1);
  return Math.hypot(dx, dy);
}

/** Along each wall from its start corner (WALL_T), and from it into the room (WALL_N). */
export const WALL_T: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const WALL_N: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
export function wallStart(room: Room, wall: number): [number, number] {
  return wall === 0 ? [0, 0] : wall === 1 ? [room.width, 0] : wall === 2 ? [room.width, room.depth] : [0, room.depth];
}

export interface Swing {
  id: string;
  label: string;
  hinge: [number, number];
  closed: [number, number];
  open: [number, number]; // direction the leaf swings towards
  width: number;
  owner?: string; // the item the door belongs to (ignored as an obstacle)
}

export function roomDoorSwings(room: Room): Swing[] {
  return room.doors.filter((d) => d.swingsIn).map((d: RoomDoor) => {
    const [sx, sy] = wallStart(room, d.wall), [tx, ty] = WALL_T[d.wall], n = WALL_N[d.wall];
    const s: [number, number] = [sx + tx * d.offset, sy + ty * d.offset];
    const e: [number, number] = [s[0] + tx * d.width, s[1] + ty * d.width];
    return d.hinge === 'start'
      ? { id: d.id, label: d.label, hinge: s, closed: [tx, ty], open: n, width: d.width }
      : { id: d.id, label: d.label, hinge: e, closed: [-tx, -ty], open: n, width: d.width };
  });
}

export function itemDoorSwings(it: FixedItem): Swing[] {
  if (!it.frontDoors) return [];
  const f = footprint(it);
  const [fx, fy] = frontDir(it.rot);
  const sx = -fy, sy = fx; // along the front face
  const cx = (f.x0 + f.x1) / 2 + fx * ((f.x1 - f.x0) / 2), cy = (f.y0 + f.y1) / 2 + fy * ((f.y1 - f.y0) / 2);
  const half = (it.rot === 0 || it.rot === 180 ? f.x1 - f.x0 : f.y1 - f.y0) / 2;
  const out: Swing[] = [];
  const { width, count } = it.frontDoors;
  if (count >= 1) out.push({ id: `${it.id}-d1`, label: `${it.label} door`, hinge: [cx - sx * half, cy - sy * half], closed: [sx, sy], open: [fx, fy], width, owner: it.id });
  if (count >= 2) out.push({ id: `${it.id}-d2`, label: `${it.label} door`, hinge: [cx + sx * half, cy + sy * half], closed: [-sx, -sy], open: [fx, fy], width, owner: it.id });
  return out;
}

export interface SwingResult {
  swing: Swing;
  maxAngle: number; // degrees the leaf can open before it hits something (90 = fully)
  intrusion: number; // how far something reaches into the swing arc, cm
  blockedBy?: string;
  /** Already this way in the room before the new item, which doesn't make it worse. */
  existing?: boolean;
}

export function checkSwing(room: Room, swing: Swing, obstacles: { id: string; label: string; rect: Rect }[]): SwingResult {
  const obs = obstacles.filter((o) => o.id !== swing.owner);
  const at = (deg: number, r: number): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [swing.hinge[0] + r * (swing.closed[0] * Math.cos(a) + swing.open[0] * Math.sin(a)), swing.hinge[1] + r * (swing.closed[1] * Math.cos(a) + swing.open[1] * Math.sin(a))];
  };
  let minR = Infinity, by: string | undefined, maxAngle = 90;
  for (let deg = 0; deg <= 90; deg += 1) {
    for (let r = 1; r <= swing.width; r += 1) {
      const [px, py] = at(deg, r);
      const outside = px < 0 || py < 0 || px > room.width || py > room.depth;
      const hit = outside ? { label: 'wall' } : obs.find((o) => inside(px, py, o.rect));
      if (hit) {
        if (r < minR) { minR = r; by = hit.label; }
        if (deg - 1 < maxAngle) maxAngle = Math.max(0, deg - 1);
        break;
      }
    }
  }
  return { swing, maxAngle, intrusion: minR === Infinity ? 0 : swing.width - minR + 1, blockedBy: by };
}

export interface Walkway {
  target: string;
  width: number | null; // null = no way through
  state: 'green' | 'amber' | 'red' | 'blocked';
  pinch?: { x: number; y: number; r: number };
  /** Already this narrow (or blocked) before the new item, which doesn't make it narrower. */
  existing?: boolean;
  /** No narrower than the doorway itself: the door, not the furniture, sets its width. */
  byDoor?: boolean;
}

export interface MuatResult {
  state: VerdictState;
  headline: string;
  reasons: string[];
  /** Problems the room already had before the new item: said, but not counted against the item. */
  existing: string[];
  overlaps: string[];
  swings: SwingResult[];
  walkways: Walkway[];
  narrowest: Walkway | null;
  /** The place to pray, when the room has one set (null otherwise). */
  prayer: PrayerResult | null;
  /** The biggest clear circle on the floor that can be reached from the door (to turn a wheelchair in):
   *  centre and radius, cm. */
  turning: { x: number; y: number; r: number } | null;
  /** For every CELL-sized square of floor, row by row from the door wall (y = 0): how far its centre is
   *  from the nearest wall or piece, cm. */
  clearance: { nx: number; ny: number; clear: Float32Array };
}

interface Grid { nx: number; ny: number; clear: Float32Array }

/** Solid wall pieces: the four walls with the door openings cut out. */
function wallSegments(room: Room): [number, number, number, number][] {
  const segs: [number, number, number, number][] = [];
  const len = [room.width, room.depth, room.width, room.depth];
  for (let w = 0; w < 4; w++) {
    const [sx, sy] = wallStart(room, w), [tx, ty] = WALL_T[w];
    const gaps = room.doors.filter((d) => d.wall === w).map((d) => [d.offset, d.offset + d.width]).sort((a, b) => a[0] - b[0]);
    let t = 0;
    for (const [g0, g1] of [...gaps, [len[w], len[w]]]) {
      if (g0 > t) segs.push([sx + tx * t, sy + ty * t, sx + tx * g0, sy + ty * g0]);
      t = Math.max(t, g1);
    }
  }
  return segs;
}

function segDist(px: number, py: number, [ax, ay, bx, by]: [number, number, number, number]): number {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function clearanceGrid(room: Room, rects: Rect[]): Grid {
  const nx = Math.round(room.width / CELL), ny = Math.round(room.depth / CELL);
  const clear = new Float32Array(nx * ny);
  const walls = wallSegments(room);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      let c = Infinity;
      for (const w of walls) { const d = segDist(x, y, w); if (d < c) c = d; }
      for (const r of rects) { const d = inside(x, y, r) ? 0 : pointRectDist(x, y, r); if (d < c) c = d; }
      clear[j * nx + i] = c;
    }
  }
  return { nx, ny, clear };
}

/** Widest path: for every cell, the best possible narrowest clearance on a way from the start cells. */
function widestFrom(g: Grid, starts: number[]): { best: Float32Array; prev: Int32Array } {
  const best = new Float32Array(g.nx * g.ny).fill(-1);
  const prev = new Int32Array(g.nx * g.ny).fill(-1);
  // Max-heap of (value, cell) pairs; stale pairs are skipped when popped.
  const hv: number[] = [], hi: number[] = [];
  const swap = (a: number, b: number) => { [hv[a], hv[b]] = [hv[b], hv[a]]; [hi[a], hi[b]] = [hi[b], hi[a]]; };
  const push = (i: number, v: number) => { hv.push(v); hi.push(i); let k = hv.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (hv[p] >= hv[k]) break; swap(p, k); k = p; } };
  const pop = (): number => { const top = hi[0]; const lv = hv.pop() as number, li = hi.pop() as number; if (hv.length) { hv[0] = lv; hi[0] = li; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hv.length && hv[l] > hv[m]) m = l; if (r < hv.length && hv[r] > hv[m]) m = r; if (m === k) break; swap(m, k); k = m; } } return top; };
  for (const s of starts) if (g.clear[s] > best[s]) { best[s] = g.clear[s]; push(s, best[s]); }
  const done = new Uint8Array(g.nx * g.ny);
  while (hv.length) {
    const i = pop();
    if (done[i]) continue;
    done[i] = 1;
    const x = i % g.nx, y = (i - x) / g.nx;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx2 = x + dx, ny2 = y + dy;
      if (nx2 < 0 || ny2 < 0 || nx2 >= g.nx || ny2 >= g.ny) continue;
      const j = ny2 * g.nx + nx2;
      const v = Math.min(best[i], g.clear[j]);
      if (v > best[j]) { best[j] = v; prev[j] = i; push(j, v); }
    }
  }
  return { best, prev };
}

function cellsIn(g: Grid, r: Rect, room: Room): number[] {
  const out: number[] = [];
  const x0 = Math.max(0, r.x0), y0 = Math.max(0, r.y0), x1 = Math.min(room.width, r.x1), y1 = Math.min(room.depth, r.y1);
  for (let j = Math.floor(y0 / CELL); j < Math.ceil(y1 / CELL); j++)
    for (let i = Math.floor(x0 / CELL); i < Math.ceil(x1 / CELL); i++)
      if (i >= 0 && j >= 0 && i < g.nx && j < g.ny) out.push(j * g.nx + i);
  return out;
}

/** The cell furthest from every wall and piece (among those `reached`, when given): the centre of the
 *  biggest clear circle. */
function biggestCircle(g: Grid, reached?: Float32Array): { x: number; y: number; r: number } | null {
  let best = -1, r = 0;
  for (let c = 0; c < g.clear.length; c++) if (g.clear[c] > r && (!reached || reached[c] > 0)) { r = g.clear[c]; best = c; }
  return best < 0 ? null : { x: (best % g.nx + 0.5) * CELL, y: (Math.floor(best / g.nx) + 0.5) * CELL, r: Math.floor(r) };
}

function walkwayState(width: number | null, t = WALKWAY_DEFAULTS): Walkway['state'] {
  if (width === null) return 'blocked';
  return width >= t.green ? 'green' : width >= t.amber ? 'amber' : 'red';
}

export function evaluateRoom(room: Room, placed: Placed | null, tolerance = 3, thresholds = WALKWAY_DEFAULTS): MuatResult {
  const items: { id: string; label: string; rect: Rect }[] = room.fixed.map((f) => ({ id: f.id, label: f.label, rect: footprint(f) }));
  const overlaps: string[] = [];
  if (placed) {
    const pr = footprint(placed);
    if (pr.x0 < -0.01 || pr.y0 < -0.01 || pr.x1 > room.width + 0.01 || pr.y1 > room.depth + 0.01) overlaps.push('the wall');
    for (const it of items) if (overlap(pr, it.rect)) overlaps.push(it.label.toLowerCase());
    items.push({ id: placed.id, label: placed.label, rect: pr });
  }
  const swings = [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)].map((s) => checkSwing(room, s, items));
  // The same room without the new item: what was already blocked or narrow is said, but not counted
  // against the item, unless the item makes it worse. Swings and walkways come in the same order.
  const before = placed && room.doors.length ? roomAlone(room, tolerance, thresholds) : null;
  if (before) swings.forEach((s, i) => {
    const b = before.swings[i];
    if (s.maxAngle < 90 && b && b.swing.id === s.swing.id && s.maxAngle >= b.maxAngle) s.existing = true;
  });

  // Walkways from the room door to each thing you need to reach.
  const g = clearanceGrid(room, items.map((i) => i.rect));
  // Walks start in the doorway itself: the strip of cells just inside each opening. A walk's width
  // is the narrowest clearance on its way, the doorway included, so an item in front of the door
  // blocks every walk instead of being stepped around.
  const doorways = room.doors.map((d) => {
    const [sx, sy] = wallStart(room, d.wall), [tx, ty] = WALL_T[d.wall], [nx, ny] = WALL_N[d.wall];
    const a = [sx + tx * d.offset, sy + ty * d.offset], b = [a[0] + tx * d.width + nx * CELL, a[1] + ty * d.width + ny * CELL];
    return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) };
  });
  const starts = doorways.flatMap((z) => cellsIn(g, z, room));
  const { best, prev } = widestFrom(g, starts);

  const targets: { name: string; zones: Rect[] }[] = room.fixed.map((f) => ({ name: f.kind === 'bed' ? 'the bed' : `the ${f.label.toLowerCase()}`, zones: accessZones(f, f.kind === 'bed') }));
  for (const w of room.windows) {
    const [sx, sy] = wallStart(room, w.wall), [tx, ty] = WALL_T[w.wall], [nx, ny] = WALL_N[w.wall];
    const a = [sx + tx * w.offset, sy + ty * w.offset], b = [a[0] + tx * w.width + nx * 50, a[1] + ty * w.width + ny * 50];
    targets.push({ name: 'the window', zones: [{ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) }] });
  }
  if (placed) targets.push({ name: `the new ${placed.label.toLowerCase()}`, zones: accessZones(placed, Boolean(placed.bothSides)) });

  const walkways: Walkway[] = targets.map(({ name, zones }) => {
    const cells = zones.flatMap((zone) => cellsIn(g, zone, room));
    let bestCell = -1, v = -1;
    for (const c of cells) if (best[c] > v) { v = best[c]; bestCell = c; }
    if (bestCell === -1 || v <= 5) return { target: name, width: null, state: 'blocked' as const };
    // Walk back to find where the path is narrowest: that is the pinch to draw.
    let pinch = bestCell, pv = Infinity;
    for (let c = bestCell; c !== -1; c = prev[c]) if (g.clear[c] < pv) { pv = g.clear[c]; pinch = c; }
    if (pv === Infinity) pv = g.clear[bestCell];
    const width = Math.round((2 * v) / CELL) * CELL;
    const px = (pinch % g.nx + 0.5) * CELL, py = (Math.floor(pinch / g.nx) + 0.5) * CELL;
    return { target: name, width, state: walkwayState(width, thresholds), pinch: { x: px, y: py, r: pv } };
  });
  if (before) walkways.forEach((w, i) => {
    const b = before.walkways[i];
    if (w.state !== 'green' && b && b.target === w.target && (w.width ?? -1) >= (b.width ?? -1)) w.existing = true;
  });
  // The widest way in that the doorways allow on their own (in the room without the new item): a walkway
  // that wide is as wide as the door lets it be, so the new item, even when it is the one walked to,
  // isn't answerable for it. Matters with a wheelchair, where a 76 cm door is under what it needs.
  // When something just inside the door (furniture, a wall corner) narrows the way in more than the door
  // does, the walkway is still the room's, not the new item's, but it isn't the door's fault: it is said
  // as a walkway the room already had, and moving that furniture would widen it.
  if (before) {
    let cap = -1;
    for (const c of starts) cap = Math.max(cap, before.clearance.clear[c]);
    const wayIn = Math.round((2 * cap) / CELL) * CELL;
    // The way in is the widest of the doors' (cap is taken over them all), so it is set by the doors when it
    // is about as wide as the widest door.
    const setByDoor = room.doors.length > 0 && wayIn >= Math.max(...room.doors.map((d) => d.width)) - 2 * CELL;
    for (const w of walkways) if (w.state !== 'green' && w.width !== null && w.width >= wayIn) { w.existing = true; if (setByDoor) w.byDoor = true; }
  }
  // The narrowest walkway the new item is answerable for (one the room already had is said separately).
  const narrowest = walkways.filter((w) => !w.existing).reduce<Walkway | null>((m, w) => (m === null || (w.width ?? -1) < (m.width ?? -1) ? w : m), null);

  const reasons: string[] = [];
  const existing: string[] = [];
  let state: VerdictState = 'yes';
  const bump = (s: VerdictState) => { const order = ['yes', 'handling', 'close', 'unknown', 'no']; if (order.indexOf(s) > order.indexOf(state)) state = s; };
  if (overlaps.length) { bump('no'); reasons.push(`Overlaps ${overlaps.join(' and ')}`); }
  for (const s of swings) {
    if (s.maxAngle >= 90) continue;
    if (s.existing) { existing.push(`${s.swing.label} opens only ${s.maxAngle}°: the ${s.blockedBy?.toLowerCase()} is ${Math.round(s.intrusion)} cm into its swing`); continue; }
    if (s.intrusion < tolerance) { bump('close'); reasons.push(`${s.swing.label} only just clears (${Math.round(s.intrusion)} cm into its swing)`); }
    else { bump('no'); reasons.push(`${s.swing.label} opens only ${s.maxAngle}°: the ${s.blockedBy?.toLowerCase()} is ${Math.round(s.intrusion)} cm into its swing`); }
  }
  if (!room.doors.length) { bump('unknown'); reasons.push('The room has no door yet, so walkways cannot be checked. Add the door in Your room.'); }
  // Height: against the ceiling, and the diagonal needed to stand a flat-pack item up after building it on the floor.
  let tooTall = false;
  // Said after every problem, so the first reason shown is always what actually stands in the way.
  let ceilingNote: string | null = null;
  if (placed && placed.heightUnknown) {
    bump('unknown'); reasons.push("The listing doesn't state its height, so it is not checked against the ceiling");
  } else if (placed) {
    const ceil = room.ceiling;
    // A room without a measured ceiling is checked against 200 cm, about the height of a door, and says so.
    const limit = ceil ?? 200;
    const ceilText = ceil === null ? 'the ceiling is not measured (checked against 200 cm, about the height of a door)' : `the ceiling is ${Math.round(ceil)} cm`;
    const diag = Math.hypot(placed.h, Math.min(placed.l, placed.w));
    const need = placed.tiltUp ? diag : placed.h;
    const what = placed.tiltUp ? `Standing it up after building it on the floor needs ${Math.round(need)} cm (its height and depth on the diagonal)` : `It is ${Math.round(need)} cm tall`;
    if (need > limit) { tooTall = ceil !== null; bump(ceil === null ? 'unknown' : 'no'); reasons.push(`${what}; ${ceilText}`); }
    else if (ceil === null) ceilingNote = `${what}; ${ceilText}`;
    else if (ceil - need < tolerance) { bump('close'); reasons.push(`${what}; ${ceilText}, less than ${tolerance} cm to spare`); }
    // Not stated whether it comes flat-packed: if it does, it has to be stood up.
    if (placed.tiltUp === null && diag > limit) {
      bump('unknown'); reasons.push(`If it arrives flat-packed, standing it up needs ${Math.round(diag)} cm; ${ceilText}. Ask the seller whether it comes assembled`);
    }
  }
  if (placed && room.doors.length && doorways.some((z) => overlap(footprint(placed), { x0: z.x0, y0: z.y0, x1: z.x1, y1: z.y1 }))) {
    bump('no'); reasons.push('It stands in the doorway');
  }
  const doorBound = walkways.filter((w) => w.byDoor);
  if (doorBound.length && room.doors.length) existing.push(`The doorway lets through only ${doorBound[0].width} cm, so the way in is that narrow`);
  for (const w of walkways) {
    if (!room.doors.length) break;
    if (w.byDoor) continue;
    if (w.existing) {
      existing.push(w.state === 'blocked' ? `No way through to ${w.target}` : w.state === 'red' ? `Only ${w.width} cm of walkway to ${w.target}` : `Tight: ${w.width} cm of walkway to ${w.target}`);
      continue;
    }
    if (w.state === 'blocked') { bump('no'); reasons.push(`No way through to ${w.target}`); }
    else if (w.state === 'red') { bump('no'); reasons.push(`Only ${w.width} cm of walkway to ${w.target}`); }
    else if (w.state === 'amber') { bump('close'); reasons.push(`Tight: ${w.width} cm of walkway to ${w.target}`); }
  }
  // A room set up for prayer keeps a clear spot facing the qibla: the new item may not take it away.
  // Said after what blocks the way, so the headline names the bigger problem first.
  const blocksWay = (state as VerdictState) === 'no'; // bump() changes it, which TypeScript can't see
  const prayer = checkPrayer(room, placed);
  const prayerLost = !!prayer?.worsenedByItem && prayer.state === 'no';
  if (prayer?.worsenedByItem) {
    bump(prayerLost ? 'no' : 'close');
    reasons.push(prayerLost ? 'It takes the only clear spot to pray facing the qibla' : 'Tight: it leaves only a tight spot to pray facing the qibla');
  }
  const headline = state === 'yes' ? 'Fits, with room to walk'
    : state === 'close' ? 'Fits, but tight'
    : state === 'unknown' ? "Can't tell yet: a measurement is missing"
    : overlaps.length ? `Doesn't fit here: it overlaps ${overlaps.join(' and ')}`
    : tooTall ? "Doesn't fit under the ceiling"
    : prayerLost && !blocksWay ? 'Fits, but leaves no space to pray'
    : 'Fits, but blocks the way';
  if (ceilingNote) reasons.push(ceilingNote);
  // Without a door there is no way in, so no walkway is reported (the reason above says why).
  if (!room.doors.length) return { state, headline, reasons, existing, overlaps, swings, walkways: [], narrowest: null, prayer, turning: biggestCircle(g), clearance: g };
  return { state, headline, reasons, existing, overlaps, swings, walkways, narrowest, prayer, turning: biggestCircle(g, best), clearance: g };
}

// The room on its own, worked out once per room (the best-spot search asks for it hundreds of times).
const alone = new WeakMap<Room, Map<string, MuatResult>>();
function roomAlone(room: Room, tolerance: number, thresholds: typeof WALKWAY_DEFAULTS): MuatResult {
  const key = `${tolerance}:${thresholds.green}:${thresholds.amber}`;
  let byKey = alone.get(room);
  if (!byKey) { byKey = new Map(); alone.set(room, byKey); }
  let r = byKey.get(key);
  if (!r) { r = evaluateRoom(room, null, tolerance, thresholds); byKey.set(key, r); }
  return r;
}

/** Score for "find best spot": narrowest walkway, with hard rules first. What the room already had doesn't count. */
function score(r: MuatResult): number {
  if (r.overlaps.length) return -1e6;
  const swingPenalty = r.swings.filter((s) => s.maxAngle < 90 && !s.existing).length;
  // Taking away the place to pray is worse than a narrower walkway, but not as bad as a blocked door.
  const prayerPenalty = r.prayer?.worsenedByItem ? (r.prayer.state === 'no' ? 5e3 : 1e3) : 0;
  const counted = r.walkways.filter((w) => !w.existing);
  const blocked = counted.filter((w) => w.width === null).length;
  // Nothing counted means the item narrows no walkway at all (each is as the room or its door already had it).
  const narrow = counted.length ? Math.min(...counted.map((w) => w.width ?? 0)) : 1000;
  // Between spots that are otherwise as good, the one that leaves the biggest open floor (room to turn).
  return -1e4 * (swingPenalty + blocked) - prayerPenalty + narrow + (r.turning?.r ?? 0) / 1000;
}

/** Brute force over wall-backed positions and the four turns; keeps the one with the widest narrowest walkway. */
export function findBestSpot(room: Room, item: Omit<Placed, 'x' | 'y' | 'rot'>, step = 10, thresholds = WALKWAY_DEFAULTS,
  /** Something else to keep away from (the afternoon sun): subtracted from a spot's score, in cm of walkway. */
  penalty?: (p: Placed) => number): { placed: Placed; result: MuatResult } | null {
  let best: { placed: Placed; result: MuatResult; s: number } | null = null;
  for (const rot of [0, 90, 180, 270] as const) {
    const side = rot === 0 || rot === 180;
    const ex = (side ? item.l : item.w) / 2, ey = (side ? item.w : item.l) / 2;
    // Back against the wall opposite to where the front faces.
    const [fx, fy] = frontDir(rot);
    const cands: [number, number][] = [];
    if (fx !== 0) {
      const x = fx === 1 ? ex : room.width - ex;
      for (let y = ey; y <= room.depth - ey + 0.01; y += step) cands.push([x, y]);
    } else {
      const y = fy === 1 ? ey : room.depth - ey;
      for (let x = ex; x <= room.width - ex + 0.01; x += step) cands.push([x, y]);
    }
    for (const [x, y] of cands) {
      const placed: Placed = { ...item, x, y, rot };
      const result = evaluateRoom(room, placed, 3, thresholds);
      const s = score(result) - (penalty ? penalty(placed) : 0);
      if (!best || s > best.s) best = { placed, result, s };
    }
  }
  return best && best.s > -1e6 ? { placed: best.placed, result: best.result } : null;
}

/** A piece dragged front-first to within 30 cm of a wall (too close to stand at it) is turned round to
 *  face into the room. Beds stay as they are: they're reached from either long side. A half turn keeps
 *  the footprint, so it still fits. */
export function faceIntoRoom(room: Pick<Room, 'width' | 'depth'>, it: AnyItem & { kind?: string }): AnyItem['rot'] {
  if (it.kind === 'bed') return it.rot;
  const f = footprint(it);
  const gap = ([dx, dy]: [number, number]) => (dx === 1 ? room.width - f.x1 : dx === -1 ? f.x0 : dy === 1 ? room.depth - f.y1 : f.y0);
  const [fx, fy] = frontDir(it.rot);
  const front = gap([fx, fy]), back = gap([-fx, -fy]);
  return front < 30 && back > front ? (((it.rot + 180) % 360) as AnyItem['rot']) : it.rot;
}
