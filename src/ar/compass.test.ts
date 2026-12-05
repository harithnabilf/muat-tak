import { describe, expect, it } from 'vitest';
import { circularMean, headingOf } from './compass';

const ev = (o: Record<string, unknown>) => o as unknown as DeviceOrientationEvent;

describe('compass heading', () => {
  it("uses iPhone's webkitCompassHeading as it is", () => {
    expect(headingOf(ev({ webkitCompassHeading: 292.5, alpha: 10, absolute: false }), false)).toBe(292.5);
  });
  it('turns Android absolute alpha (anticlockwise) into a clockwise heading', () => {
    expect(headingOf(ev({ alpha: 90, absolute: true }), true)).toBe(270); // top edge pointing west
    expect(headingOf(ev({ alpha: 0, absolute: true }), true)).toBe(0);
  });
  it('ignores relative readings, which are not tied to north', () => {
    expect(headingOf(ev({ alpha: 90, absolute: false }), false)).toBeNull();
  });
  it('averages across north without landing on south', () => {
    const { mean, spread } = circularMean([358, 2, 0, 1, 359]);
    expect(Math.min(mean, 360 - mean)).toBeLessThan(0.5);
    expect(spread).toBeLessThanOrEqual(2.1);
    expect(circularMean([280, 300]).spread).toBeCloseTo(10);
  });
});
