import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import type { Room } from '../data/types';
import { PLACES } from './prayer';
import { findBestSpot } from './roomChecks';
import { hotPieces, isAfternoon, sunOn, sunOver, sunPatch, sunPosition, windowFacing } from './sun';

const KL = PLACES[0];
/** Malaysia time (UTC+8) on 21 December 2026. */
const myt = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 21, h - 8, m));

describe('the sun over Kuala Lumpur on 21 December', () => {
  const minutes = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  it('is highest at about 13:10, due south, about 63° up', () => {
    // Published: solar noon about 13:11 MYT; 90° − (3.1° + 23.4°) = 63.4° up.
    const best = minutes(12 * 60, 14 * 60).map((m) => ({ m, ...sunPosition(myt(0, m), KL.lat, KL.lon) })).reduce((a, b) => (b.altitude > a.altitude ? b : a));
    expect(best.m).toBeGreaterThanOrEqual(13 * 60 + 8);
    expect(best.m).toBeLessThanOrEqual(13 * 60 + 14);
    expect(best.altitude).toBeCloseTo(63.4, 0);
    expect(best.azimuth).toBeGreaterThan(178);
    expect(best.azimuth).toBeLessThan(182);
  });
  it('is still morning sun at 12:30 by the clock, and afternoon sun by 13:30', () => {
    expect(isAfternoon(sunPosition(myt(12, 30), KL.lat, KL.lon))).toBe(false);
    expect(isAfternoon(sunPosition(myt(13, 30), KL.lat, KL.lon))).toBe(true);
    // In June the sun passes north of Kuala Lumpur: the afternoon is still the western half of the sky.
    const june = (h: number) => sunPosition(new Date(Date.UTC(2026, 5, 21, h - 8)), KL.lat, KL.lon);
    expect(isAfternoon(june(11))).toBe(false);
    expect(isAfternoon(june(15))).toBe(true);
  });
  it('sets in the west-south-west, at about 246°', () => {
    const set = minutes(18 * 60, 20 * 60).map((m) => sunPosition(myt(0, m), KL.lat, KL.lon)).find((s) => s.altitude <= 0)!;
    expect(set.azimuth).toBeGreaterThan(245);
    expect(set.azimuth).toBeLessThan(248);
  });
});

describe('windows and the floor the sun reaches', () => {
  const room = (over: Partial<Room> = {}): Room => ({ ...EXAMPLE_ROOM, placeholder: false, fixed: [], heading: 0, ...over });
  it('with the far wall facing north, the right wall faces east and the left wall west', () => {
    expect(windowFacing(room(), { wall: 1 })).toBe(90);
    expect(windowFacing(room(), { wall: 3 })).toBe(270);
    expect(windowFacing(room(), { wall: 0 })).toBe(180);
  });
  it('a sun in the west shines in through the left wall onto the floor, not through the right one', () => {
    const west = { azimuth: 270, altitude: 30 };
    const left = sunPatch(room(), { id: 'l', wall: 3, offset: 100, width: 100, sill: 90, bearing: null }, west)!;
    expect(left.every(([x]) => x > 0)).toBe(true); // on the room side of the left wall (x = 0)
    expect(sunPatch(room(), { id: 'r', wall: 1, offset: 100, width: 100, sill: 90, bearing: null }, west)).toBeNull();
  });
  it("the example room's west window takes the afternoon sun, and a desk under it is in it", () => {
    const day = new Date(Date.UTC(2026, 11, 6, 4)); // noon, 6 December, Malaysia time
    const s = sunOver(EXAMPLE_ROOM, day)!;
    expect(s.windows[0]).toMatchObject({ words: 'west', afternoon: true, morning: false });
    const desk = { id: 'new', label: 'Desk', x: 150, y: 300, l: 120, w: 60, h: 73, rot: 180 as const, accessDepth: 70 };
    expect(sunOn(s, desk)).toBeGreaterThan(0.1);
    expect(hotPieces({ ...EXAMPLE_ROOM, fixed: [] }, s, desk)).toEqual(['new desk']);
  });
  it('find best spot can keep a desk out of the afternoon sun', () => {
    const s = sunOver(EXAMPLE_ROOM, new Date(Date.UTC(2026, 11, 6, 4)))!;
    const desk = { id: 'new', label: 'Desk', l: 120, w: 60, h: 73, accessDepth: 70 };
    const best = findBestSpot(EXAMPLE_ROOM, desk, 10, undefined, (p) => 200 * sunOn(s, p))!;
    expect(sunOn(s, best.placed)).toBe(0);
    expect(best.result.state).not.toBe('no');
  });
  it('draws no sun until the room has a direction', () => {
    expect(sunOver(room({ heading: null }), new Date())).toBeNull();
  });
});
