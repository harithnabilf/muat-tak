// What the AI plan reader returns, checked and turned into the same things a person places by hand:
// corner dots, door and window dots, furniture outlines (all in image pixels) and the lengths the plan
// labels. The AI only says where things are in the picture and copies the labels; every centimetre in
// the room comes from planGeom's geometry, and the person checks all of it before it is used.
import type { FixedKind } from '../data/types';
import { isConvex, orderCorners, type P } from '../photo/plane';
import { nearestEdge, parseLength, sideFromDrawing, type LengthUnit, type Opening, type PlanDoor, type PlanPiece } from './planGeom';

export interface ReadLength {
  /** The length as the plan writes it, e.g. "3400" or "11'2\"". */
  text: string;
  unit: LengthUnit;
  cm: number;
  /** A dimension line says which wall it measures; a label like "3400 x 3050" does not. */
  from: 'dimension line' | 'room label' | null;
}

export interface ReadRoom {
  name: string;
  /** False when the plan's room is not a rectangle: only its largest rectangle was traced. */
  rectangle: boolean;
  corners: P[];
  across: ReadLength | null;
  down: ReadLength | null;
  /** The room's own door first. */
  doors: PlanDoor[];
  windows: Opening[];
  furniture: PlanPiece[];
}

export interface PlanReading {
  rooms: ReadRoom[];
  notes: string[];
  /** Why nothing usable was read, in words for the person; null when there is at least one room. */
  problem: string | null;
}

type U = Record<string, unknown>;
const isObj = (v: unknown): v is U => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max = 60): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
/** A name as the plan writes it, but not shouted: "MASTER BEDROOM" becomes "Master bedroom". */
const name = (v: unknown, max = 40): string => { const t = str(v, max); return t.length > 2 && t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t; };
/** A 0–1000 position, as a number or a numeric string; a little outside the image is pulled back in. */
const pos = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) && n >= -50 && n <= 1050 ? Math.min(1000, Math.max(0, n)) : null;
};

const UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'ft'];
const KINDS: Record<string, FixedKind> = {
  bed: 'bed', wardrobe: 'wardrobe', desk: 'desk', table: 'desk', sofa: 'sofa', bookcase: 'bookcase',
  drawers: 'drawers', chair: 'chair', tv: 'tv', other: 'other',
};
const KIND_NAME: Record<FixedKind, string> = { bed: 'Bed', wardrobe: 'Wardrobe', desk: 'Desk', sofa: 'Sofa', bookcase: 'Bookcase', drawers: 'Drawers', chair: 'Chair', tv: 'TV cabinet', other: 'Furniture' };

/** A plan label as a room length, or null when it is missing or can't be one (1 to 15 m). */
function length(v: unknown): ReadLength | null {
  if (!isObj(v)) return null;
  const text = typeof v.text === 'number' ? String(v.text) : str(v.text, 24);
  if (!text) return null;
  const said = UNITS.includes(v.unit as LengthUnit) ? (v.unit as LengthUnit) : null;
  // No unit on the plan: a room's wall can only be one of these (3400 mm, 340 cm, 3.4 m).
  const n = parseFloat(text.replace(',', '.'));
  const unit = said ?? (n >= 1000 ? 'mm' : n >= 100 ? 'cm' : 'm');
  const cm = parseLength(text, unit);
  if (cm === null || cm < 100 || cm > 1500) return null;
  return { text, unit, cm, from: v.from === 'dimension line' || v.from === 'room label' ? v.from : null };
}

/**
 * Check a raw AI answer and put its positions into image pixels. Anything malformed is dropped, never
 * guessed: a room without four sound corners is left out, a length that can't be a wall is left empty.
 */
export function normalisePlan(raw: unknown, image: { w: number; h: number }): PlanReading {
  const none = (problem: string): PlanReading => ({ rooms: [], notes: [], problem });
  if (!isObj(raw)) return none("The AI's answer couldn't be read. Try again, or place the dots yourself.");
  if (raw.planKind === 'not a floor plan') return none("This doesn't look like a floor plan. Choose another image, or place the dots yourself.");
  const px = (x: number, y: number): P => [(x / 1000) * image.w, (y / 1000) * image.h];
  const point = (v: unknown): P | null => {
    if (!isObj(v)) return null;
    const x = pos(v.x), y = pos(v.y);
    return x === null || y === null ? null : px(x, y);
  };
  const box = (v: U, min = 4): P[] | null => {
    const l = pos(v.left), t = pos(v.top), r = pos(v.right), b = pos(v.bottom);
    if (l === null || t === null || r === null || b === null) return null;
    const [x0, x1] = [Math.min(l, r), Math.max(l, r)], [y0, y1] = [Math.min(t, b), Math.max(t, b)];
    if (x1 - x0 < min && y1 - y0 < min) return null;
    return [px(x0, y0), px(x1, y0), px(x1, y1), px(x0, y1)];
  };
  // A door or window is read as a box round its symbol; its opening is that box's shadow on the wall it is in.
  const opening = (v: unknown, q: P[]): Opening | null => {
    const b = isObj(v) ? box(v, 1) : null;
    return b && openingFromBox(q, b);
  };

  const rooms: ReadRoom[] = [];
  for (const r of arr(raw.rooms, 12)) {
    if (!isObj(r)) continue;
    // The four corners if they are sound, else the room's box.
    const given = arr(r.corners, 4).map(point).filter((p): p is P => p !== null);
    const sound = given.length === 4 && isConvex(orderCorners(given)) ? orderCorners(given) : null;
    const corners = sound ?? box(r);
    if (!corners) continue;
    const q = orderCorners(corners);
    const doors: (PlanDoor & { entrance: boolean })[] = [];
    for (const d of arr(r.doors, 8)) {
      const o = opening(d, q);
      if (!o || !isObj(d)) continue;
      const swing = d.type !== 'sliding' && d.type !== 'opening';
      // "left"/"top" is the end with the smaller x/y in the image.
      const axis = d.hinge === 'left' || d.hinge === 'right' ? 0 : d.hinge === 'top' || d.hinge === 'bottom' ? 1 : null;
      const low = d.hinge === 'left' || d.hinge === 'top';
      const hinge = !swing || axis === null || Math.abs(o.a[axis] - o.b[axis]) < 1 ? null : (o.a[axis] < o.b[axis]) === low ? 'a' as const : 'b' as const;
      doors.push({
        ...o,
        hinge,
        // A sliding door or an open gap has no leaf to swing into the room.
        swingsIn: !swing ? false : d.opensInto === 'this room' ? true : d.opensInto === 'the other side' ? false : null,
        entrance: d.isEntrance === true,
      });
    }
    doors.sort((a, b) => Number(b.entrance) - Number(a.entrance));
    const furniture: PlanPiece[] = [];
    for (const f of arr(r.furniture, 24)) {
      if (!isObj(f)) continue;
      const quad = box(f);
      const kind = KINDS[str(f.kind).toLowerCase()] ?? 'other';
      if (quad) furniture.push({ kind, label: name(f.label) || KIND_NAME[kind], quad });
    }
    rooms.push({
      name: name(r.name, 60) || 'Room',
      rectangle: r.shape !== 'other',
      corners,
      across: length(r.across), down: length(r.down),
      doors: doors.map(({ entrance: _e, ...d }) => d),
      windows: arr(r.windows, 12).map((w) => opening(w, q)).filter((w): w is Opening => w !== null),
      furniture,
    });
  }
  if (!rooms.length) return none('No room was found on this plan. Try a clearer image, or place the dots yourself.');
  return { rooms, notes: arr(raw.notes, 6).map((n) => str(n, 200)).filter(Boolean), problem: null };
}

export interface PlanSeed {
  corners: P[];
  /** Null when the plan shows no door for this room: the person places it. */
  door: PlanDoor | null;
  doors: PlanDoor[];
  windows: Opening[];
  furniture: PlanPiece[];
  /** The two length fields as the person would type them, and the unit menu's choice. */
  doorText: string;
  sideText: string;
  unit: LengthUnit;
  /** Things the person should check, in plain sentences. */
  notes: string[];
}

/** One length as text for a field whose unit menu says `unit`. */
const fieldText = (l: ReadLength | null, unit: LengthUnit) => (!l ? '' : l.unit === unit || /['"a-z]/i.test(l.text) ? l.text : `${l.text} ${l.unit}`);

/** Distance from p to edge i of the ordered quad. */
function edgeDist(q: P[], i: number, p: P): number {
  const a = q[i], b = q[(i + 1) % 4];
  const e: P = [b[0] - a[0], b[1] - a[1]], l2 = e[0] * e[0] + e[1] * e[1] || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2));
  return Math.hypot(p[0] - a[0] - e[0] * t, p[1] - a[1] - e[1] * t);
}

/**
 * The opening a door or window symbol makes in the room's walls. The symbol's box (a door's includes
 * its leaf and arc) belongs to the wall nearest its centre, and the opening is the box's extent along
 * that wall. Null when that leaves nothing.
 */
export function openingFromBox(q: P[], box: P[]): Opening | null {
  // The wall the symbol touches: the edge its nearest corner is closest to. A box that touches two
  // walls about equally (a door in a corner) goes to the wall nearer its centre.
  const c: P = [box.reduce((s, p) => s + p[0], 0) / box.length, box.reduce((s, p) => s + p[1], 0) / box.length];
  const size = Math.max(...box.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  const touch = [0, 1, 2, 3].map((i) => Math.min(...box.map((p) => edgeDist(q, i, p))));
  const centre = [0, 1, 2, 3].map((i) => edgeDist(q, i, c));
  const near = Math.min(...touch);
  const k = [0, 1, 2, 3].filter((i) => touch[i] <= near + size * 0.15).sort((i, j) => centre[i] - centre[j])[0];
  const a = q[k], b = q[(k + 1) % 4];
  const e: P = [b[0] - a[0], b[1] - a[1]], l2 = e[0] * e[0] + e[1] * e[1] || 1;
  const ts = box.map((p) => Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2)));
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  if ((t1 - t0) * Math.sqrt(l2) < 2) return null;
  return { a: [a[0] + e[0] * t0, a[1] + e[1] * t0], b: [a[0] + e[0] * t1, a[1] + e[1] * t1] };
}

/**
 * Lay a read room out as the tracing screen's starting state. Which label is the door wall follows from
 * where the room door is. Labels that don't say which wall is which are matched to the drawing's
 * proportions, and labels that disagree with the drawing are flagged, never silently trusted.
 */
export function seedFromReading(room: ReadRoom): PlanSeed {
  const notes: string[] = [];
  const q = orderCorners(room.corners);
  const [door = null, ...doors] = room.doors;
  const windows = room.windows;
  // Without a door, the lower edge on screen stands in as the door wall until the person places it.
  const lower = [0, 1, 2, 3].reduce((b, i) => (q[i][1] + q[(i + 1) % 4][1] > q[b][1] + q[(b + 1) % 4][1] ? i : b), 0);
  const k = door ? nearestEdge(q, door.a, door.b) : lower;
  const e: P = [q[(k + 1) % 4][0] - q[k][0], q[(k + 1) % 4][1] - q[k][1]];
  const doorIsAcross = Math.abs(e[0]) >= Math.abs(e[1]);
  let [doorLen, sideLen] = doorIsAcross ? [room.across, room.down] : [room.down, room.across];

  if (doorLen && sideLen) {
    const off = (a: ReadLength, b: ReadLength) => { const s = sideFromDrawing(q, k, a.cm); return s === null ? null : Math.abs(s - b.cm) / b.cm; };
    const asRead = off(doorLen, sideLen), swapped = off(sideLen, doorLen);
    const loose = doorLen.from !== 'dimension line' && sideLen.from !== 'dimension line';
    if (asRead !== null && swapped !== null && asRead > 0.08) {
      if (loose && swapped < 0.05) {
        [doorLen, sideLen] = [sideLen, doorLen];
        notes.push(`The label gives ${doorLen.text} and ${sideLen.text} without saying which wall is which. They were matched to the drawing's proportions: check them.`);
      } else {
        notes.push(`The labels (${doorLen.text} and ${sideLen.text}) don't match the drawing's proportions. Check the blue corners and both lengths.`);
      }
    }
  }
  if (!door) notes.push('No door was found for this room. Drag the orange dots onto the room door.');
  else if (door.hinge == null && door.swingsIn !== false) notes.push("The plan doesn't show which way the room door opens. Set it in the next step.");
  if (!doorLen || !sideLen) notes.push(!doorLen && !sideLen ? "The plan doesn't label this room's lengths. Type the door wall's length." : `The plan labels only one of this room's lengths. Type the ${doorLen ? 'side' : 'door'} wall's length.`);
  if (!room.rectangle) notes.push("This room isn't a rectangle. Only its main rectangle is traced.");

  const unit = doorLen?.unit ?? sideLen?.unit ?? 'm';
  return {
    corners: q, door, doors, windows, furniture: room.furniture,
    doorText: fieldText(doorLen, unit), sideText: fieldText(sideLen, unit), unit, notes,
  };
}

/** A room's name as a plan writes it, in sentence case when it is in capitals; null when it says nothing
 *  more than "Room". */
export function roomNameFromPlan(name: string | undefined): string | null {
  const t = (name ?? '').trim().slice(0, 40);
  if (!t || /^room$/i.test(t)) return null;
  return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
}
