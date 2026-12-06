// Young children at home: what in the room can tip over, has corners at a toddler's head height, or lets a
// child climb up to a window, worked out from the room plan and the listing's own words. Plain data in room
// centimetres, so it is tested without a browser; the side panel lists it and three/Marks draws it.
// Nothing here asks the person to describe their furniture: table corners are read from the listing (a
// "round" or "oval" table has none), and anything else drawn as a rectangle is taken to have square corners.
import type { FixedKind, Room, RoomWindow } from '../data/types';
import type { Mark, Pt } from './layers';
import { footprint, WALL_N, WALL_T, wallStart, type MuatResult, type Rect } from './roomChecks';

/** A piece in the room, for these checks: its kind, size, where it stands, and the listing's words if any. */
export interface ChildPiece {
  id: string;
  label: string;
  kind: FixedKind;
  x: number; y: number; l: number; w: number; h: number; rot: 0 | 90 | 180 | 270;
  /** The listing's title (both languages), when the piece came from a listing. */
  text?: string;
}

export type ChildTone = 'good' | 'warn' | 'bad';
export interface ChildFinding {
  /** What it is about, for the list: "Tip-over", "Sharp corners"… */
  topic: 'tip' | 'corners' | 'climb' | 'glass' | 'bunk' | 'play';
  tone: ChildTone;
  /** Short words for the badge. */
  badge: string;
  /** Who it is about ("Wardrobe"). */
  label: string;
  /** What to do, in one or two sentences. */
  text: string;
  marks: Mark[];
}

/** Storage that tips forward when a child pulls a drawer or climbs it. US law (the STURDY Act, 2022) asks
 *  clothing storage from 27 inches (68.6 cm) to pass a tip-over test; IKEA and Malaysia's consumer safety
 *  advice say to anchor every chest, wardrobe and bookcase. We flag storage from 60 cm. */
export const TIP_KINDS: FixedKind[] = ['wardrobe', 'bookcase', 'drawers', 'tv'];
export const TIP_FROM = 60;
/** Within this of a wall (cm), a piece can be fixed to it with a tip-over strap. */
export const ANCHOR_GAP = 10;
/** A table or desk top between these heights is at a toddler's head height (most are 70 to 76 cm). */
export const HEAD_HEIGHT = { from: 45, to: 95 };
/** A piece this close to a window wall, under or beside the window, is a step up to it (cm). */
export const CLIMB_REACH = 45;
/** Below this a piece is too low to help a child up; above it (a wardrobe) it is not climbed to a window. */
export const CLIMB_HEIGHT = { from: 25, to: 130 };
/** Play space: a clear circle at least this wide (cm) is room to sit and play on the floor. */
export const PLAY_SPACE = 120;

const ROUND = /\b(?:round(?:ed)?|oval|circular|curved|rounded corners?|bulat|bujur)\b|圆|圓|椭/i;
const GLASS = /\b(?:glass|tempered|mirror(?:ed)?|kaca|cermin)\b|玻璃|镜|鏡/i;
const BUNK = /\b(?:bunk|double[ -]?deck(?:er)?|loft bed|katil (?:dua|2) tingkat|double decker)\b|双层床|雙層床|上下铺|上下舖|高低床/i;
const TABLE = /\b(?:tables?|desks?|meja)\b|桌|枱|檯/i;

/** A table or desk, from its kind or its words. */
export function isTableLike(p: Pick<ChildPiece, 'kind' | 'text'>): boolean {
  if (p.kind === 'desk') return true;
  return p.kind === 'other' && !!p.text && TABLE.test(p.text);
}

/** The corners of a table, worked out from the listing: rounded when its words say round, oval or rounded
 *  corners; square otherwise (a listing that says nothing is drawn, and taken, as a rectangle). */
export function cornerShape(p: Pick<ChildPiece, 'text'>): { shape: 'rounded' | 'square'; how: string } {
  if (p.text && ROUND.test(p.text)) return { shape: 'rounded', how: 'The listing says it is round or has rounded corners.' };
  return { shape: 'square', how: p.text ? "The listing doesn't mention rounded corners, so it is taken as square." : 'Drawn as a rectangle, so it is taken as square.' };
}

/** How far the piece's back stands from the nearest wall behind it (cm). Front faces +y at rot 0. */
function backGap(room: Pick<Room, 'width' | 'depth'>, p: ChildPiece): number {
  const f = footprint(p);
  return p.rot === 0 ? f.y0 : p.rot === 90 ? room.width - f.x1 : p.rot === 180 ? room.depth - f.y1 : f.x0;
}
/** How far the piece stands from the nearest wall on any side (cm). */
function anyWallGap(room: Pick<Room, 'width' | 'depth'>, f: Rect): number {
  return Math.min(f.x0, f.y0, room.width - f.x1, room.depth - f.y1);
}

/** The back edge of a piece, on the floor, for the "anchor it here" mark. */
function backEdge(p: ChildPiece): [Pt, Pt] {
  const f = footprint(p);
  if (p.rot === 0) return [[f.x0, f.y0], [f.x1, f.y0]];
  if (p.rot === 90) return [[f.x1, f.y0], [f.x1, f.y1]];
  if (p.rot === 180) return [[f.x0, f.y1], [f.x1, f.y1]];
  return [[f.x0, f.y0], [f.x0, f.y1]];
}

function windowSpan(room: Room, w: RoomWindow): { a: Pt; b: Pt } {
  const [sx, sy] = wallStart(room, w.wall), [tx, ty] = WALL_T[w.wall];
  return { a: [sx + tx * w.offset, sy + ty * w.offset], b: [sx + tx * (w.offset + w.width), sy + ty * (w.offset + w.width)] };
}

/** Whether a piece stands where a child could climb it to the window: near the window's wall and under or
 *  just beside the opening. */
export function climbsTo(room: Room, p: Pick<ChildPiece, 'x' | 'y' | 'l' | 'w' | 'h' | 'rot'>, w: RoomWindow): boolean {
  if (p.h < CLIMB_HEIGHT.from || p.h > CLIMB_HEIGHT.to) return false;
  const f = footprint(p);
  const gap = [f.y0, room.width - f.x1, room.depth - f.y1, f.x0][w.wall];
  if (gap > CLIMB_REACH) return false;
  // Along the wall: the piece's extent against the window's, with a reach either side.
  const along = w.wall === 0 ? [f.x0, f.x1] : w.wall === 1 ? [f.y0, f.y1] : w.wall === 2 ? [room.width - f.x1, room.width - f.x0] : [room.depth - f.y1, room.depth - f.y0];
  return along[1] > w.offset - 30 && along[0] < w.offset + w.width + 30;
}

/** Everything to know with a baby or young child at home, most urgent first. */
export function childFindings(room: Room, pieces: ChildPiece[], result: Pick<MuatResult, 'turning'> | null): ChildFinding[] {
  const out: ChildFinding[] = [];
  for (const p of pieces) {
    // Tip-over: tall storage must be strapped to the wall, so it must stand against one.
    if (TIP_KINDS.includes(p.kind) && p.h >= TIP_FROM) {
      const gap = backGap(room, p), edge = backEdge(p);
      const tv = p.kind === 'tv';
      if (gap <= ANCHOR_GAP) {
        out.push({
          topic: 'tip', tone: 'warn', badge: 'Anchor it', label: p.label,
          text: tv
            ? `${p.label}: strap the cabinet to the wall behind it, and the TV to the wall or the cabinet. A falling TV is one of the most common furniture injuries to small children.`
            : `${p.label}: ${Math.round(p.h)} cm tall. Fix it to the wall behind it with a tip-over strap (most come with one) before a child can pull a drawer or door.`,
          marks: [{ kind: 'band', from: edge[0], to: edge[1], width: 8, h: Math.min(p.h, 120), tone: 'warn', label: 'Anchor to the wall' }],
        });
      } else {
        out.push({
          topic: 'tip', tone: 'bad', badge: 'Not against a wall', label: p.label,
          text: `${p.label}: ${Math.round(p.h)} cm tall and ${Math.round(gap)} cm from the wall behind it, so it can't be strapped to the wall. Move it back against a wall and anchor it.`,
          marks: [{ kind: 'band', from: edge[0], to: edge[1], width: 8, tone: 'bad', label: "Can't be anchored here" }],
        });
      }
    }
    // Corners at head height: read from the listing, never asked.
    if (isTableLike(p) && p.h >= HEAD_HEIGHT.from && p.h <= HEAD_HEIGHT.to) {
      const c = cornerShape(p);
      const f = footprint(p);
      if (c.shape === 'square') {
        const free = anyWallGap(room, f);
        const corners: Pt[] = [[f.x0, f.y0], [f.x1, f.y0], [f.x1, f.y1], [f.x0, f.y1]];
        // A corner pushed into the room's corner can't be bumped: mark the ones a child can reach.
        const open = corners.filter(([x, y]) => !((x < 2 || x > room.width - 2) && (y < 2 || y > room.depth - 2)));
        out.push({
          topic: 'corners', tone: 'warn', badge: 'Fit corner guards', label: p.label,
          text: `${p.label}: square corners about ${Math.round(p.h)} cm up, a toddler's head height. ${c.how} Fit soft corner guards on the ${open.length} corner${open.length === 1 ? '' : 's'} a child can reach${free > 60 ? ', or push it against a wall' : ''}.`,
          marks: open.map((at, i) => ({ kind: 'ring' as const, at, r: 9, tone: 'warn' as const, label: i === 0 ? 'Sharp corners' : undefined })),
        });
      } else {
        out.push({ topic: 'corners', tone: 'good', badge: 'Rounded', label: p.label, text: `${p.label}: rounded corners. ${c.how}`, marks: [] });
      }
    }
    if (p.text && GLASS.test(p.text)) {
      out.push({ topic: 'glass', tone: 'warn', badge: 'Glass', label: p.label, text: `${p.label}: the listing mentions glass or a mirror. Ask the seller if it is tempered safety glass, or fit safety film, and keep it out of a running child's way.`, marks: [] });
    }
    if (p.kind === 'bed' && p.text && BUNK.test(p.text)) {
      out.push({ topic: 'bunk', tone: 'bad', badge: 'Not under 6', label: p.label, text: `${p.label}: a bunk or loft bed. The top bed is not for children under 6, needs guard rails on both sides, and shouldn't stand under a window or a ceiling fan.`, marks: [] });
    }
  }
  // Climbing to a window: furniture under or beside it is a step up.
  for (const [i, w] of room.windows.entries()) {
    const by = pieces.filter((p) => climbsTo(room, p, w));
    if (!by.length) continue;
    const { a, b } = windowSpan(room, w);
    const [nx, ny] = WALL_N[w.wall];
    const inA: Pt = [a[0] + nx * 6, a[1] + ny * 6], inB: Pt = [b[0] + nx * 6, b[1] + ny * 6];
    out.push({
      topic: 'climb', tone: 'bad', badge: 'Climb risk', label: `Window ${i + 1}`,
      text: `A child can climb the ${by.map((p) => p.label.toLowerCase()).join(' and the ')} to reach window ${i + 1}. Move ${by.length > 1 ? 'them' : 'it'} at least ${CLIMB_REACH} cm away, or fit window locks or restrictors that let it open no more than 10 cm.`,
      marks: [
        { kind: 'band', from: inA, to: inB, width: 10, tone: 'bad', label: 'Climb to the window' },
        ...by.map((p) => ({ kind: 'line' as const, from: [p.x, p.y] as Pt, to: [(inA[0] + inB[0]) / 2, (inA[1] + inB[1]) / 2] as Pt, tone: 'bad' as const, dashed: true, arrow: true })),
      ],
    });
  }
  // Floor to play on: the biggest clear circle the door leads to.
  if (result?.turning) {
    const d = Math.floor((2 * result.turning.r) / 10) * 10;
    const ok = d >= PLAY_SPACE;
    out.push({
      topic: 'play', tone: ok ? 'good' : 'warn', badge: ok ? `${d} cm clear` : `Only ${d} cm`, label: 'Floor to play on',
      text: ok ? `A clear patch about ${d} cm across, away from furniture and the door: room to sit and play on the floor.` : `The biggest clear patch is about ${d} cm across. A play mat needs about ${PLAY_SPACE} cm: move a piece against a wall to open up the floor.`,
      marks: [{ kind: 'ring', at: [result.turning.x, result.turning.y], r: Math.min(d, 200) / 2, tone: ok ? 'good' : 'warn', label: ok ? 'Play space' : 'Small play space' }],
    });
  }
  const rank: Record<ChildTone, number> = { bad: 0, warn: 1, good: 2 };
  return out.sort((x, y) => rank[x.tone] - rank[y.tone]);
}

/** How many things to do: the findings that aren't already fine. */
export const childToDo = (f: ChildFinding[]) => f.filter((x) => x.tone !== 'good').length;

/** For arranging a room: how much a spot for a piece goes against the children's checks (0 is fine). */
export function childPenalty(room: Room, p: ChildPiece): number {
  let n = 0;
  for (const w of room.windows) if (climbsTo(room, p, w)) n += 800;
  if (TIP_KINDS.includes(p.kind) && p.h >= TIP_FROM && backGap(room, p) > ANCHOR_GAP) n += 600;
  return n;
}
