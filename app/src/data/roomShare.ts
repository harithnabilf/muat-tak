// Moving a room between devices (a share link) and describing it in plain sentences.
import type { Room } from './types';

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
    return ok ? { ...r, placeholder: false } : null;
  } catch {
    return null;
  }
}

/** Plain sentences about a room, for the demo and the summary. */
export function roomFacts(r: Room): string[] {
  const cam = Object.values(r.measured ?? {}).filter((x) => x === 'camera').length;
  const fixed = r.fixed.map((f) => f.label.toLowerCase());
  return [
    `Walls ${Math.round(r.width)} × ${Math.round(r.depth)} cm; ceiling ${r.ceiling === null ? 'not measured' : `${Math.round(r.ceiling)} cm`}.`,
    `${r.doors.length} door${r.doors.length === 1 ? '' : 's'}, ${r.windows.length} window${r.windows.length === 1 ? '' : 's'}.`,
    fixed.length ? `Already in it: ${fixed.join(', ')}.` : 'Nothing else in it yet.',
    r.floor === null || r.hasLift === null ? 'Floor and lift not entered.' : `${r.floor === 0 ? 'Ground floor' : `Floor ${r.floor}`}, ${r.hasLift ? 'with a lift' : 'no lift'}.`,
    ...(r.placeholder ? [] : [cam ? `${cam} length${cam > 1 ? 's' : ''} measured with the phone camera, the rest typed in.` : 'All lengths typed in by you.']),
  ];
}

