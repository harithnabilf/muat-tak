import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { Room } from '../data/types';
import { childFindings, childPenalty, childToDo, climbsTo, cornerShape, isTableLike, type ChildPiece } from './children';
import { evaluateRoom } from './roomChecks';

const room = (over: Partial<Room> = {}): Room => ({
  ...EXAMPLE_ROOM, id: 't', width: 300, depth: 300, fixed: [],
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 200, width: 80, hinge: 'start', swingsIn: false }],
  // A window on the far wall (y = 300), from x = 200 down to x = 80.
  windows: [{ id: 'w', wall: 2, offset: 100, width: 120, sill: 90, bearing: null }],
  ...over,
});
const piece = (over: Partial<ChildPiece>): ChildPiece => ({ id: 'p', label: 'Piece', kind: 'other', x: 150, y: 150, l: 80, w: 40, h: 80, rot: 0, ...over });

describe('table corners, read from the listing', () => {
  it('takes a desk as square unless its words say round', () => {
    expect(cornerShape({ text: 'LAGKAPTEN desk 120x60' }).shape).toBe('square');
    expect(cornerShape({ text: 'Round dining table, white' }).shape).toBe('rounded');
    expect(cornerShape({ text: 'Meja bulat kecil' }).shape).toBe('rounded');
    expect(cornerShape({ text: '圆形 茶几' }).shape).toBe('rounded');
    expect(cornerShape({}).shape).toBe('square');
  });
  it('knows a table from its kind or its words', () => {
    expect(isTableLike({ kind: 'desk' })).toBe(true);
    expect(isTableLike({ kind: 'other', text: 'Coffee table, oak' })).toBe(true);
    expect(isTableLike({ kind: 'other', text: 'Floor lamp' })).toBe(false);
    expect(isTableLike({ kind: 'sofa', text: 'Sofa with side table' })).toBe(false);
  });
  it('asks for corner guards on a square desk at head height, marking only the corners a child can reach', () => {
    // In the room's corner: the corner against both walls can't be bumped.
    const desk = piece({ kind: 'desk', label: 'Desk', x: 60, y: 30, l: 120, w: 60, h: 75, text: 'Study desk' });
    const f = childFindings(room(), [desk], null).find((x) => x.topic === 'corners')!;
    expect(f.tone).toBe('warn');
    expect(f.marks).toHaveLength(3);
    const round = childFindings(room(), [{ ...desk, text: 'Round table' }], null).find((x) => x.topic === 'corners')!;
    expect(round.tone).toBe('good');
  });
});

describe('tip-over', () => {
  it('asks to anchor tall storage against a wall, and to move it to one when it stands out', () => {
    // rot 0 faces +y, so its back is on the y = 0 wall.
    const against = piece({ kind: 'wardrobe', label: 'Wardrobe', x: 50, y: 30, l: 90, w: 60, h: 190 });
    expect(childFindings(room(), [against], null)[0]).toMatchObject({ topic: 'tip', tone: 'warn' });
    const out = { ...against, y: 100 };
    expect(childFindings(room(), [out], null)[0]).toMatchObject({ topic: 'tip', tone: 'bad' });
    expect(childPenalty(room(), out)).toBeGreaterThan(childPenalty(room(), against));
  });
  it('leaves low storage alone', () => {
    expect(childFindings(room(), [piece({ kind: 'drawers', h: 50 })], null).filter((f) => f.topic === 'tip')).toHaveLength(0);
  });
});

describe('climbing to a window', () => {
  it('flags a bed under the window, not one across the room or a wardrobe beside it', () => {
    const r = room(), w = r.windows[0];
    const under = piece({ kind: 'bed', x: 140, y: 255, l: 190, w: 90, h: 45 });
    expect(climbsTo(r, under, w)).toBe(true);
    expect(climbsTo(r, { ...under, y: 100 }, w)).toBe(false);
    expect(climbsTo(r, piece({ kind: 'wardrobe', x: 140, y: 270, h: 190 }), w)).toBe(false);
    const f = childFindings(r, [{ ...under, label: 'Bed' }], null);
    expect(f[0]).toMatchObject({ topic: 'climb', tone: 'bad' });
    expect(childToDo(f)).toBe(1);
  });
});

describe('the words in a listing', () => {
  it('warns of glass and of a top bunk', () => {
    const f = childFindings(room(), [
      piece({ text: 'Tempered glass coffee table' }),
      piece({ id: 'b', kind: 'bed', h: 160, text: 'Double deck bunk bed, metal' }),
    ], null);
    expect(f.map((x) => x.topic)).toEqual(expect.arrayContaining(['glass', 'bunk']));
  });
});

describe('floor to play on', () => {
  it('says how big the clear patch is', () => {
    const r = room();
    const f = childFindings(r, [], evaluateRoom(r, null));
    expect(f.find((x) => x.topic === 'play')).toMatchObject({ tone: 'good' });
  });
});
