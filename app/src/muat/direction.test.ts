import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROOM } from '../data/fixtures';
import { decodeRoom, encodeRoom } from '../data/roomShare';
import type { Room } from '../data/types';
import { compassMarks, inRoom, qiblaMarks, roomHeading, suggestedPrayer } from './direction';
import { newPrayer } from './prayer';
import { evaluateRoom } from './roomChecks';

const room = (over: Partial<Room> = {}): Room => ({ ...EXAMPLE_ROOM, placeholder: false, heading: null, ...over });

describe("the room's direction", () => {
  it('comes from the place to pray when there is one, else from the room', () => {
    expect(roomHeading(room())).toBeNull();
    expect(roomHeading(room({ heading: 90 }))).toBe(90);
    expect(roomHeading(room({ heading: 90, prayer: { ...newPrayer(), heading: 120 } }))).toBe(120);
    // A place to pray without its direction yet falls back to the room's.
    expect(roomHeading(room({ heading: 90, prayer: newPrayer() }))).toBe(90);
  });
  it('turns a compass bearing into the room, clockwise from facing the far wall', () => {
    expect(inRoom(room({ heading: 270 }), 292.5)).toBeCloseTo(22.5);
    expect(inRoom(room({ heading: 10 }), 0)).toBe(350);
  });
  it('puts N past the far wall when the room faces north, and on the left when it faces east', () => {
    const north = compassMarks(room({ heading: 0 })).find((m) => m.kind === 'note' && m.label === 'N')!;
    expect(north.kind === 'note' && north.at).toEqual([150, 340 + 30]);
    const east = compassMarks(room({ heading: 90 })).find((m) => m.kind === 'note' && m.label === 'N')!;
    if (east.kind === 'note') { expect(east.at[0]).toBeCloseTo(-30); expect(east.at[1]).toBeCloseTo(170); }
  });
  it('survives the share link', () => {
    expect(decodeRoom(encodeRoom(room({ heading: 271.5 })))?.heading).toBe(271.5);
    expect(decodeRoom(encodeRoom(room({ heading: 400 })))).toBeNull();
  });
});

describe('the qibla layer', () => {
  it('suggests a clear spot facing the qibla in the example room, with the arrow on it', () => {
    const s = suggestedPrayer(EXAMPLE_ROOM, null)!;
    expect(s.from).toBe('Kuala Lumpur');
    expect(s.spot).not.toBeNull();
    const marks = qiblaMarks(EXAMPLE_ROOM, evaluateRoom(EXAMPLE_ROOM, null), null);
    expect(marks.some((m) => m.kind === 'mat')).toBe(true);
    const arrow = marks.find((m) => m.kind === 'line')!;
    expect(arrow.kind === 'line' && arrow.from).toEqual([s.spot!.x, s.spot!.y]);
  });
  it("doesn't draw a second mat in a room that keeps its own place to pray", () => {
    const r = room({ prayer: { ...newPrayer(), heading: 270 } });
    expect(qiblaMarks(r, evaluateRoom(r, null), null).some((m) => m.kind === 'mat')).toBe(false);
  });
  it('draws nothing until the direction is set', () => {
    expect(qiblaMarks(room(), evaluateRoom(room(), null), null)).toEqual([]);
  });
});
