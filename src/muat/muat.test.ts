import { describe, expect, it } from 'vitest';
import { computeCost } from '../berbaloi/cost';
import { EXAMPLE_ROOM as PLACEHOLDER_ROOM } from '../data/fixtures';
import { decodeRoom, encodeRoom } from '../data/roomShare';
import { horizontalCm } from '../ar/measure';
import { worstState } from '../verdict';
import { CATALOG } from '../data/catalog';
import { LISTINGS, listingById } from '../data/listings';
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
    const c = computeCost(klippan, { floor: 4, hasLift: false }, { includeAssembly: false, ikeaZone: null });
    expect(c.isSubtotal).toBe(true);
    expect(c.known).toBe(1995 + 98); // price + official no-lift fee for floor 4
    expect(c.unknownLabels).toEqual(['Truck delivery']);
  });
  it('with the zone known it adds delivery, 6% SST and the RM98 no-lift fee', () => {
    const c = computeCost(klippan, { floor: 4, hasLift: false }, { includeAssembly: false, ikeaZone: 'A' });
    expect(c.isSubtotal).toBe(false);
    expect(c.known).toBeCloseTo(1995 + 69 + 4.14 + 98, 2);
  });
  it('IKEA will not stair-carry above the 5th storey', () => {
    const c = computeCost(klippan, { floor: 7, hasLift: false }, { includeAssembly: false, ikeaZone: 'A' });
    expect(c.isSubtotal).toBe(true);
    expect(c.warnings.join(' ')).toMatch(/5th storey/);
  });
});

describe("the user's own room", () => {
  const room: Room = { ...PLACEHOLDER_ROOM, placeholder: false, floor: 2, hasLift: false };
  it('nothing to judge is unknown, never a pass', () => {
    expect(worstState([])).toBe('unknown');
  });
  it('a door that opens out still lets you walk in', () => {
    const r = evaluateRoom({ ...room, fixed: [], doors: room.doors.map((d) => ({ ...d, swingsIn: false })) }, null);
    expect(r.walkways.every((w) => w.width !== null)).toBe(true);
    expect(r.state).toBe('yes');
  });
  it('a room without a door cannot be judged', () => {
    expect(evaluateRoom({ ...room, doors: [] }, null).state).toBe('unknown');
  });
  it('checks the ceiling, and the diagonal needed to stand a flat-pack wardrobe up', () => {
    const wardrobe: Placed = { id: 'new', label: 'Wardrobe', x: 150, y: 312.5, l: 60, w: 42, h: 230, rot: 180, accessDepth: 55 };
    expect(evaluateRoom({ ...room, fixed: [], ceiling: 220 }, wardrobe).state).toBe('no');
    const tilt: Placed = { ...wardrobe, h: 178, tiltUp: true }; // needs hypot(178, 42) = 183 cm
    const low = evaluateRoom({ ...room, fixed: [], ceiling: 181 }, tilt);
    expect(low.state).toBe('no');
    expect(low.reasons.join(' ')).toMatch(/183 cm/);
    expect(evaluateRoom({ ...room, fixed: [], ceiling: 240 }, tilt).state).toBe('yes');
    expect(evaluateRoom({ ...room, fixed: [], ceiling: null }, { ...wardrobe, h: 230 }).state).toBe('unknown');
  });
  it('the upstairs cost is unknown until the floor and lift are entered', () => {
    const lz = { ...listingById('ikea-klippan')!, platform: 'lazada' as const };
    expect(computeCost(lz, { floor: null, hasLift: null }, { includeAssembly: false, ikeaZone: null }).unknownLabels).toContain('Carrying it to your floor');
    const ground = computeCost(lz, { floor: 0, hasLift: false }, { includeAssembly: false, ikeaZone: null });
    expect(ground.lines.find((l) => l.id === 'up')?.value).toBe(0);
    expect(computeCost(listingById('ikea-klippan')!, { floor: 5, hasLift: true }, { includeAssembly: false, ikeaZone: 'A' }).lines.find((l) => l.id === 'up')?.value).toBe(0);
  });
  it('a room survives the share link', () => {
    const back = decodeRoom(encodeRoom({ ...room, name: 'Bilik saya' }));
    expect(back?.width).toBe(room.width);
    expect(back?.name).toBe('Bilik saya');
    expect(decodeRoom('not-a-room')).toBeNull();
  });
  it('the camera reading is the distance along the floor', () => {
    expect(horizontalCm({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(500);
    expect(horizontalCm({ x: 0.1, z: 0 }, { x: 0.1, z: 3.124 })).toBe(312.4);
  });
});

describe('what the listing or room leaves out stays unknown', () => {
  const room: Room = { ...PLACEHOLDER_ROOM, placeholder: false, fixed: [], ceiling: 260 };
  const wardrobe: Placed = { id: 'new', label: 'Wardrobe', x: 150, y: 312.5, l: 60, w: 42, h: 180, rot: 180, accessDepth: 55 };
  it('a listing without a height is not passed under the ceiling', () => {
    const r = evaluateRoom(room, { ...wardrobe, heightUnknown: true });
    expect(r.state).toBe('unknown');
    expect(r.reasons.join(' ')).toMatch(/height/);
  });
  it('not knowing whether it comes flat-packed matters only when standing it up would not clear', () => {
    expect(evaluateRoom({ ...room, ceiling: 240 }, { ...wardrobe, tiltUp: null }).state).toBe('yes');
    const low = evaluateRoom({ ...room, ceiling: 182 }, { ...wardrobe, tiltUp: null }); // hypot(180, 42) = 185 cm
    expect(low.state).toBe('unknown');
    expect(low.reasons.join(' ')).toMatch(/flat-packed.*185 cm/);
  });
  it('an unmeasured ceiling is said, even when the item clears 200 cm', () => {
    const r = evaluateRoom({ ...room, ceiling: null }, wardrobe);
    expect(r.state).toBe('yes');
    expect(r.reasons.join(' ')).toMatch(/ceiling is not measured/);
    // Blocked by something else: the headline must not blame the ceiling.
    const door = { ...room, ceiling: null, doors: [{ id: 'door', label: 'Room door', wall: 0 as const, offset: 100, width: 80, hinge: 'start' as const, swingsIn: false }] };
    const blocked = evaluateRoom(door, { ...wardrobe, x: 140, y: 15, l: 120, w: 30, h: 45, rot: 0 });
    expect(blocked.state).toBe('no');
    expect(blocked.headline).not.toMatch(/ceiling/);
    expect(blocked.reasons[0]).not.toMatch(/ceiling/);
  });
});

describe('walkways start in the doorway', () => {
  const room: Room = { ...PLACEHOLDER_ROOM, placeholder: false, fixed: [], doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 100, width: 80, hinge: 'start', swingsIn: false }] };
  it('an item standing in front of an outward door does not fit', () => {
    const tv: Placed = { id: 'new', label: 'TV cabinet', x: 140, y: 15, l: 120, w: 30, h: 45, rot: 0, accessDepth: 40 };
    const r = evaluateRoom(room, tv);
    expect(r.state).toBe('no');
    expect(r.reasons.join(' ')).toMatch(/doorway/);
  });
  it('a walkway is never wider than the room', () => {
    const inward = { ...room, doors: [{ ...room.doors[0], swingsIn: true }] };
    const shelf: Placed = { id: 'new', label: 'Shelf', x: 75, y: 60, l: 120, w: 30, h: 60, rot: 270, accessDepth: 55 };
    for (const w of evaluateRoom(inward, shelf).walkways) if (w.width !== null) expect(w.width).toBeLessThanOrEqual(Math.max(room.width, room.depth));
  });
});

describe('the Lazada catalogue', () => {
  it('has no listing twice, and none of the hand-read five again', () => {
    const urls = [...LISTINGS, ...CATALOG].map((l) => l.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
  it('keeps every empty size unknown, and says when AI read a size', () => {
    for (const l of CATALOG) for (const d of [l.assembled.l, l.assembled.w, l.assembled.h]) {
      if (d.value === null) expect(d.status).toBe('unknown');
      else expect(d.status === 'estimated' || d.source?.startsWith('Read by AI')).toBe(true);
    }
  });
  it('never counts delivery as free unless the listing says free', () => {
    for (const l of CATALOG) if (l.shipping.value === 0) expect(l.shipping.source).toMatch(/free/i);
  });
  it('a price that may be for another option makes the cost a subtotal', () => {
    const l = { ...CATALOG[0], price: { value: 100, status: 'estimated' as const, source: 'search card' }, shipping: { value: 10, status: 'stated' as const } };
    const c = computeCost(l, { floor: 0, hasLift: true }, { includeAssembly: false, ikeaZone: null });
    expect(c.isSubtotal).toBe(true);
  });
});
