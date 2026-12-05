import { describe, expect, it } from 'vitest';
import { computeCost } from '../berbaloi/cost';
import { PLACEHOLDER_ROOM, PLACEHOLDER_ROUTE } from '../data/fixtures';
import { listingById } from '../data/listings';
import type { Room } from '../data/types';
import { evaluateRoom, findBestSpot, footprint, type Placed } from './roomChecks';

const empty: Room = { ...PLACEHOLDER_ROOM, fixed: [] };
const sofa = (x: number, y: number, rot: Placed['rot'] = 0): Placed => ({ id: 'new', label: 'Sofa', x, y, l: 177, w: 88, h: 66, rot, accessDepth: 60 });

describe('Muat room checks', () => {
  it('footprint swaps sides when turned 90 degrees', () => {
    expect(footprint({ x: 100, y: 100, l: 200, w: 80, rot: 90 })).toEqual({ x0: 60, y0: 0, x1: 140, y1: 200 });
  });
  it('an empty room has a wide walkway to the window', () => {
    const r = evaluateRoom(empty, null);
    expect(r.state).toBe('yes');
    expect(r.walkways[0].width).toBeGreaterThanOrEqual(70); // the 76 cm door itself is the narrowest point
  });
  it('overlapping the bed is a no', () => {
    const r = evaluateRoom(PLACEHOLDER_ROOM, sofa(60, 250));
    expect(r.state).toBe('no');
    expect(r.overlaps).toContain('bed');
  });
  it('standing in the door swing stops the door opening fully', () => {
    // Door hinge at x = 286 on the y = 0 wall, 76 cm leaf swinging into the room.
    const r = evaluateRoom(empty, { id: 'box', label: 'Box', x: 250, y: 50, l: 40, w: 40, h: 40, rot: 0, accessDepth: 0 });
    const door = r.swings.find((s) => s.swing.id === 'door');
    expect(door?.maxAngle).toBeLessThan(90);
    expect(door?.intrusion).toBeGreaterThan(20);
    expect(r.state).toBe('no');
  });
  it('find best spot returns a place that overlaps nothing and keeps doors free', () => {
    const best = findBestSpot(PLACEHOLDER_ROOM, { id: 'new', label: 'Desk', l: 120, w: 60, h: 73, accessDepth: 70 });
    expect(best).not.toBeNull();
    expect(best?.result.overlaps).toEqual([]);
    expect(best?.result.swings.every((s) => s.maxAngle >= 90)).toBe(true);
  });
});

describe('Berbaloi landed cost', () => {
  const klippan = listingById('ikea-klippan')!;
  it('an unknown delivery zone makes it a subtotal, never a total', () => {
    const c = computeCost(klippan, PLACEHOLDER_ROUTE, { includeAssembly: false, ikeaZone: null, lepas: 'yes' });
    expect(c.isSubtotal).toBe(true);
    expect(c.known).toBe(1995 + 98); // price + official no-lift fee for floor 4
    expect(c.unknownLabels).toEqual(['Truck delivery']);
  });
  it('with the zone known it adds delivery, 6% SST and the RM98 no-lift fee', () => {
    const c = computeCost(klippan, PLACEHOLDER_ROUTE, { includeAssembly: false, ikeaZone: 'A', lepas: 'yes' });
    expect(c.isSubtotal).toBe(false);
    expect(c.known).toBeCloseTo(1995 + 69 + 4.14 + 98, 2);
  });
  it('IKEA will not stair-carry above the 5th storey', () => {
    const c = computeCost(klippan, { ...PLACEHOLDER_ROUTE, floor: 7 }, { includeAssembly: false, ikeaZone: 'A', lepas: 'yes' });
    expect(c.isSubtotal).toBe(true);
    expect(c.warnings.join(' ')).toMatch(/5th storey/);
  });
});
