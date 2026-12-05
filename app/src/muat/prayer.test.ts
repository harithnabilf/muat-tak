import { describe, expect, it } from 'vitest';
import { decodeRoom, encodeRoom } from '../data/roomShare';
import type { Room, RoomPrayer } from '../data/types';
import { checkPrayer, dirOf, matCorners, newPrayer, PLACES, qiblaBearing, qiblaInRoom } from './prayer';
import { evaluateRoom, findBestSpot, footprint, type Placed } from './roomChecks';

const place = (name: string) => PLACES.find((p) => p.name === name)!;
const prayer = (p: Partial<RoomPrayer> = {}): RoomPrayer => ({ ...newPrayer(), heading: 0, headingHow: 'typed', qibla: 270, ...p });
// 300 × 340 cm, the door at the bottom right opening in, nothing in it yet.
const room = (p?: Partial<RoomPrayer>, extra: Partial<Room> = {}): Room => ({
  id: 'r', name: 'r', source: '', placeholder: false, width: 300, depth: 340, ceiling: 260, floor: null, hasLift: null,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 210, width: 80, hinge: 'end', swingsIn: true }], windows: [], fixed: [],
  prayer: prayer(p), ...extra,
});

describe('qibla bearing', () => {
  // Published figures: about 292.5° in Kuala Lumpur, 293° in Johor Bahru and 290.6° in Kota Kinabalu
  // (akuislam.com, "Cara Menentukan Arah Kiblat"); the Federal Territories Mufti's office gives 291°–293°
  // for Malaysia (muftiwp.gov.my, "Kiblat").
  it('matches the published bearings for Malaysian cities', () => {
    expect(qiblaBearing(place('Kuala Lumpur').lat, place('Kuala Lumpur').lon)).toBeCloseTo(292.5, 0);
    expect(Math.abs(qiblaBearing(place('Johor Bahru').lat, place('Johor Bahru').lon) - 293)).toBeLessThan(0.6);
    expect(Math.abs(qiblaBearing(place('Kota Kinabalu').lat, place('Kota Kinabalu').lon) - 290.6)).toBeLessThan(0.6);
    for (const p of PLACES.slice(0, 13)) { const b = qiblaBearing(p.lat, p.lon); expect(b).toBeGreaterThan(290.5); expect(b).toBeLessThan(294); }
  });
  it('points the right way from far off', () => {
    expect(qiblaBearing(51.5074, -0.1278)).toBeCloseTo(119, 0); // London: south-east
    expect(qiblaBearing(40.7128, -74.006)).toBeCloseTo(58.5, 0); // New York: north-east (great circle)
  });
  it('starts a new room in Kuala Lumpur with the direction not yet set', () => {
    const p = newPrayer();
    expect(p.qiblaFrom).toBe('Kuala Lumpur');
    expect(p.heading).toBeNull();
    expect(qiblaInRoom(p)).toBeNull();
  });
});

describe('qibla in the room', () => {
  it('turns clockwise from straight in: a qibla 90° right of where you face points at the right wall (+x)', () => {
    expect(qiblaInRoom(prayer({ heading: 0, qibla: 90 }))).toBe(90);
    const [x, y] = dirOf(90);
    expect(x).toBeCloseTo(1); expect(y).toBeCloseTo(0);
    expect(qiblaInRoom(prayer({ heading: 300, qibla: 292.5 }))).toBeCloseTo(352.5); // just left of straight in
    expect(qiblaInRoom(prayer({ heading: 10, qibla: 280 }))).toBe(270); // the left wall
  });
  it('puts the front of the mat towards the qibla', () => {
    const c = matCorners(100, 100, 90, 70, 120);
    // The first two corners are the front edge: 60 cm towards +x.
    expect(c[0][0]).toBeCloseTo(160); expect(c[1][0]).toBeCloseTo(160);
    expect(Math.abs(c[0][1] - c[1][1])).toBeCloseTo(70);
  });
});

describe('a clear spot to pray', () => {
  it('finds one in an empty room, inside the walls and out of the door swing, with its front close to a wall', () => {
    const r = checkPrayer(room(), null)!;
    expect(r.state).toBe('yes');
    const s = r.spot!;
    for (const [x, y] of matCorners(s.x, s.y, s.angle, s.w, s.l)) { expect(x).toBeGreaterThanOrEqual(-0.01); expect(y).toBeGreaterThanOrEqual(-0.01); expect(x).toBeLessThanOrEqual(300.01); expect(y).toBeLessThanOrEqual(340.01); }
    expect(s.x - s.l / 2).toBeLessThan(5); // facing the left wall (270°), front against it
  });
  it('works at an angle to the walls', () => {
    const r = checkPrayer(room({ heading: 340, qibla: 292.5 }), null)!; // 312.5°: towards the far-left corner
    expect(r.state).toBe('yes');
    expect(r.spot!.angle).toBeCloseTo(312.5);
  });
  it('is unknown until the direction is set', () => {
    expect(checkPrayer(room({ heading: null, headingHow: null }), null)!.state).toBe('unknown');
    expect(checkPrayer({ ...room(), prayer: undefined }, null)).toBeNull();
  });
  it("uses the room's own direction while the place to pray has none, as the qibla and sun layers do", () => {
    expect(checkPrayer(room({ heading: null, headingHow: null }, { heading: 0 }), null)!.state).toBe('yes');
  });
  it('keeps clear of furniture', () => {
    const bed = { id: 'bed', label: 'Bed', kind: 'bed' as const, x: 45, y: 245, l: 190, w: 90, h: 45, rot: 270 as const, accessDepth: 55 };
    const r = checkPrayer(room({}, { fixed: [bed] }), null)!;
    expect(r.state).toBe('yes');
    const mat = matCorners(r.spot!.x, r.spot!.y, r.spot!.angle, r.spot!.w, r.spot!.l);
    const f = footprint(bed);
    const xs = mat.map((p) => p[0]), ys = mat.map((p) => p[1]);
    const apart = Math.min(...xs) >= f.x1 || Math.max(...xs) <= f.x0 || Math.min(...ys) >= f.y1 || Math.max(...ys) <= f.y0;
    expect(apart).toBe(true);
  });
  it('says when the new item takes the only spot, and Muat says so too', () => {
    // A 160 × 290 cm room: one mat's length across, facing the left wall, beside the door's swing.
    const small = room({}, { width: 160, depth: 290, doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 80, width: 75, hinge: 'end', swingsIn: true }] });
    expect(checkPrayer(small, null)!.state).not.toBe('no');
    const box: Placed = { id: 'item', label: 'Queen bed', x: 75, y: 190, l: 150, w: 190, h: 45, rot: 0, accessDepth: 0 }; // leaves 20 cm past the swing
    const p = checkPrayer(small, box)!;
    expect(p.state).toBe('no');
    expect(p.worsenedByItem).toBe(true);
    const m = evaluateRoom(small, box);
    expect(m.state).toBe('no');
    expect(m.reasons.join(' ')).toMatch(/pray/);
  });
  it('names the prayer space in the headline when that is all it takes away', () => {
    const small = room({}, { width: 160, depth: 290, doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 80, width: 75, hinge: 'end', swingsIn: true }] });
    // A bed against the far wall, its foot towards the door: walkways stay clear, the floor for the mat doesn't.
    const m = evaluateRoom(small, { id: 'item', label: 'Bed', x: 75, y: 207.5, l: 150, w: 165, h: 45, rot: 180, accessDepth: 60 });
    expect(m.state).toBe('no');
    expect(m.headline).toBe('Fits, but leaves no space to pray');
    expect(m.reasons).toEqual(['It takes the only clear spot to pray facing the qibla']);
  });
  it('without a prayer place set, nothing about prayer changes the verdict', () => {
    const r = evaluateRoom({ ...room(), prayer: undefined }, null);
    expect(r.prayer).toBeNull();
    expect(r.reasons.join(' ')).not.toMatch(/pray/);
  });
  it('Find best spot keeps the place to pray when it can', () => {
    const r = room();
    const best = findBestSpot(r, { id: 'item', label: 'Desk', l: 100, w: 50, h: 75, accessDepth: 70 });
    expect(best).not.toBeNull();
    expect(best!.result.prayer!.state).toBe('yes');
  });
});

describe('sharing a room with a place to pray', () => {
  it('survives the share link', () => {
    const back = decodeRoom(encodeRoom(room({ heading: 123.4, headingHow: 'compass' })))!;
    expect(back.prayer).toEqual(room({ heading: 123.4, headingHow: 'compass' }).prayer);
  });
  it('rejects a broken one', () => {
    expect(decodeRoom(encodeRoom({ ...room(), prayer: { ...prayer(), qibla: 900 } }))).toBeNull();
    expect(decodeRoom(encodeRoom({ ...room(), prayer: { ...prayer(), mat: { w: 5, l: 120 } } }))).toBeNull();
    expect(decodeRoom(encodeRoom({ ...room(), prayer: { ...prayer(), headingHow: 'guess' as never } }))).toBeNull();
  });
});
