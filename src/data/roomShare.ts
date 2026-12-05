// Moving a room between devices (a share link) and describing it in plain sentences.
import type { MeasuredHow, Room } from './types';

const HOW: [MeasuredHow, string][] = [['camera', 'with the phone camera'], ['measure-app', "with Apple's Measure app"], ['photo', 'from a photo with an A4 sheet']];

/** "2 lengths with the phone camera, 1 from a photo with an A4 sheet", or '' when everything was typed. */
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
    const r = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as Room;
    const ok = r && typeof r.width === 'number' && typeof r.depth === 'number' && r.width > 0 && r.depth > 0 && Array.isArray(r.doors) && Array.isArray(r.windows) && Array.isArray(r.fixed);
    if (!ok) return null;
    // Keep only known measuring methods, so a hand-edited link can't break the labels.
    const known = new Set<string>(['camera', 'measure-app', 'photo', 'typed']);
    const measured = Object.fromEntries(Object.entries(r.measured ?? {}).filter(([, v]) => known.has(v as string)));
    return { ...r, measured, placeholder: false };
  } catch {
    return null;
  }
}

/** Plain sentences about a room, for the demo and the summary. */
export function roomFacts(r: Room): string[] {
  const how = measuredSummary(r.measured);
  const fixed = r.fixed.map((f) => f.label.toLowerCase());
  return [
    `Walls ${Math.round(r.width)} × ${Math.round(r.depth)} cm; ceiling ${r.ceiling === null ? 'not measured' : `${Math.round(r.ceiling)} cm`}.`,
    `${r.doors.length} door${r.doors.length === 1 ? '' : 's'}, ${r.windows.length} window${r.windows.length === 1 ? '' : 's'}.`,
    fixed.length ? `Already in it: ${fixed.join(', ')}.` : 'Nothing else in it yet.',
    r.floor === null || r.hasLift === null ? 'Floor and lift not entered.' : `${r.floor === 0 ? 'Ground floor' : `Floor ${r.floor}`}, ${r.hasLift ? 'with a lift' : 'no lift'}.`,
    ...(r.placeholder ? [] : [how ? `Measured: ${how}; the rest typed in.` : 'All lengths typed in by you.']),
  ];
}

