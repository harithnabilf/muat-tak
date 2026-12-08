// Moving a room between devices (a share link) and describing it in plain sentences.
import { FIXED_KINDS, HEADING_HOW, type MeasuredHow, type Room, type RoomPrayer } from './types';

const HOW: [MeasuredHow, string][] = [['plan', 'from a floor plan']];
export const MEASURED_HOW: readonly MeasuredHow[] = ['plan', 'typed'];
/** Camera measuring (the Android camera, Apple's Measure app, a photo with an A4 sheet) was removed as
 * not accurate enough. Lengths a room saved with it are the user's own numbers, so they count as typed. */
const RETIRED_HOW: readonly unknown[] = ['camera', 'measure-app', 'photo'];

/** How each length was measured, from storage or a link: known methods kept, retired ones read as typed,
 * anything else dropped (so a hand-edited link can't break the labels). */
export function currentMarks(measured: unknown): Record<string, MeasuredHow> {
  const out: Record<string, MeasuredHow> = {};
  if (!isObj(measured)) return out;
  for (const [k, v] of Object.entries(measured)) {
    if (!str(k)) continue;
    if ((MEASURED_HOW as readonly unknown[]).includes(v)) out[k] = v as MeasuredHow;
    else if (RETIRED_HOW.includes(v)) out[k] = 'typed';
  }
  return out;
}

/** "2 lengths from a floor plan", or '' when everything was typed. */
export function measuredSummary(measured: Room['measured']): string {
  const vals = Object.values(measured ?? {});
  return HOW.map(([k, words]) => [vals.filter((v) => v === k).length, words] as const)
    .filter(([n]) => n > 0)
    .map(([n, words], i) => `${n}${i === 0 ? ` length${n > 1 ? 's' : ''}` : ''} ${words}`)
    .join(', ');
}

export function encodeRoom(r: Room): string {
  const bytes = new TextEncoder().encode(JSON.stringify(r));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeRoom(code: string): Room | null {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    return validRoom(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}

// ---------- checking a room from outside (a share link, or storage) ----------
// Every number must be finite and inside the ranges the room editor accepts, so a broken or
// hand-edited link can't crash the checks (or be saved and crash every later visit).
type U = Record<string, unknown>;
const isObj = (v: unknown): v is U => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const numOrNull = (v: unknown, lo: number, hi: number) => v === null || num(v, lo, hi);
const str = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max;
const wall = (v: unknown) => v === 0 || v === 1 || v === 2 || v === 3;
const list = (v: unknown, max = 40): v is unknown[] => Array.isArray(v) && v.length <= max;

/** The room if every part of it is sound, else null. */
export function validRoom(raw: unknown): Room | null {
  if (!isObj(raw)) return null;
  const r = raw;
  if (!num(r.width, 100, 1500) || !num(r.depth, 100, 1500)) return null;
  if (!numOrNull(r.ceiling ?? null, 180, 600) || !(r.floor === null || r.floor === undefined || (Number.isInteger(r.floor) && num(r.floor, 0, 99)))) return null;
  if (!(r.hasLift === null || r.hasLift === undefined || typeof r.hasLift === 'boolean')) return null;
  if (!list(r.doors) || !list(r.windows) || !list(r.fixed)) return null;
  for (const d of r.doors) {
    if (!isObj(d) || !str(d.id) || !str(d.label) || !wall(d.wall) || !num(d.offset, 0, 1500) || !num(d.width, 40, 300)) return null;
    if ((d.hinge !== 'start' && d.hinge !== 'end') || typeof d.swingsIn !== 'boolean') return null;
  }
  for (const w of r.windows) {
    if (!isObj(w) || !str(w.id) || !wall(w.wall) || !num(w.offset, 0, 1500) || !num(w.width, 20, 800)) return null;
    if (!numOrNull(w.sill ?? null, 0, 300) || !numOrNull(w.bearing ?? null, -360, 360)) return null;
  }
  for (const f of r.fixed) {
    if (!isObj(f) || !str(f.id) || !str(f.label) || !num(f.x, -200, 1700) || !num(f.y, -200, 1700)) return null;
    if (!num(f.l, 10, 400) || !num(f.w, 10, 400) || !num(f.h, 5, 400) || ![0, 90, 180, 270].includes(f.rot as number)) return null;
    if (!num(f.accessDepth, 0, 300) || !(FIXED_KINDS as readonly unknown[]).includes(f.kind)) return null;
    if (f.colour !== undefined && !str(f.colour, 40)) return null;
    if (f.frontDoors !== undefined && !(isObj(f.frontDoors) && num(f.frontDoors.width, 1, 400) && Number.isInteger(f.frontDoors.count) && num(f.frontDoors.count, 1, 6))) return null;
  }
  // The place to pray, when set: angles in a turn, the mat inside the editor's ranges.
  let prayer: RoomPrayer | undefined;
  if (r.prayer !== undefined && r.prayer !== null) {
    const p = r.prayer;
    if (!isObj(p) || !numOrNull(p.heading ?? null, 0, 360) || !num(p.qibla, 0, 360) || !str(p.qiblaFrom, 80)) return null;
    if (!(p.headingHow === null || p.headingHow === undefined || (HEADING_HOW as readonly unknown[]).includes(p.headingHow))) return null;
    if (!isObj(p.mat) || !num(p.mat.w, 40, 200) || !num(p.mat.l, 60, 300)) return null;
    prayer = { heading: (p.heading ?? null) as number | null, headingHow: (p.headingHow ?? null) as RoomPrayer['headingHow'], qibla: p.qibla, qiblaFrom: p.qiblaFrom, mat: { w: p.mat.w, l: p.mat.l } };
  }
  if (!numOrNull(r.heading ?? null, 0, 360)) return null;
  const measured = currentMarks(r.measured);
  return {
    ...(r as unknown as Room),
    id: str(r.id) ? r.id : 'my-room', name: str(r.name) ? r.name : 'Your room', source: str(r.source, 400) ? r.source : '',
    ceiling: (r.ceiling ?? null) as number | null, floor: (r.floor ?? null) as number | null, hasLift: (r.hasLift ?? null) as boolean | null,
    measured, placeholder: false, schema: r.schema === 2 ? 2 : undefined, prayer, heading: (r.heading ?? null) as number | null,
    headingMadeUp: r.heading != null && r.headingMadeUp === true ? true : undefined,
  };
}

/** Keys of the lengths in a room that start at one of our example sizes until the user measures them. */
export function exampleKeys(r: Pick<Room, 'doors' | 'windows' | 'fixed'>): string[] {
  return [
    ...r.doors.flatMap((d) => [`door:${d.id}:offset`, `door:${d.id}:width`]),
    ...r.windows.flatMap((w) => [`win:${w.id}:offset`, `win:${w.id}:width`]),
    ...r.fixed.flatMap((f) => [`fixed:${f.id}:l`, `fixed:${f.id}:w`, `fixed:${f.id}:h`]),
  ];
}

/** How many of those are still our example sizes (never entered or measured). */
export function exampleCount(r: Room): number {
  if (r.schema !== 2) return 0; // older rooms: every length was typed by the user
  return exampleKeys(r).filter((k) => !r.measured?.[k]).length;
}

function lengthsLine(r: Room, how: string): string {
  const ex = exampleCount(r);
  const exText = ex ? ` ${ex} size${ex > 1 ? 's are' : ' is'} still our example, not measured.` : '';
  return `${how ? `Measured: ${how}; the rest typed in.` : 'Lengths typed in by you.'}${exText}`;
}

/** Plain sentences about a room, for the room summary. */
export function roomFacts(r: Room): string[] {
  const how = measuredSummary(r.measured);
  const fixed = r.fixed.map((f) => f.label.toLowerCase());
  return [
    `Walls ${Math.round(r.width)} × ${Math.round(r.depth)} cm; ceiling ${r.ceiling === null ? 'not measured' : `${Math.round(r.ceiling)} cm`}.`,
    `${r.doors.length} door${r.doors.length === 1 ? '' : 's'}, ${r.windows.length} window${r.windows.length === 1 ? '' : 's'}.`,
    fixed.length ? `Already in it: ${fixed.join(', ')}.` : 'Nothing else in it yet.',
    ...(r.prayer ? [r.prayer.heading === null ? 'A place to pray: the qibla direction is not set yet.' : r.headingMadeUp ? "A place to pray: the qibla uses the sample plan's made-up direction." : `A place to pray: the qibla is set ${r.prayer.headingHow === 'compass' ? "with the phone's compass" : r.prayer.headingHow === 'sign' ? 'from a qibla sign in the room' : 'from a compass reading'}.`] : []),
    r.floor === null || r.hasLift === null ? 'Floor and lift not entered.' : `${r.floor === 0 ? 'Ground floor' : `Floor ${r.floor}`}, ${r.hasLift ? 'with a lift' : 'no lift'}.`,
    ...(r.placeholder ? [] : [lengthsLine(r, how)]),
  ];
}

