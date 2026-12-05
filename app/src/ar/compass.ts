// The phone's compass, read from the browser. iPhone Safari gives `webkitCompassHeading` after the person
// allows motion and orientation access (asked from a tap); Chrome on Android gives an absolute `alpha`
// on `deviceorientationabsolute`, counted anticlockwise, so the heading is 360 − alpha. Both are read with
// the phone held flat, screen up, in portrait, its top edge pointing the way to read. Laptops have no
// compass: the room editor then takes a reading typed from a compass app.

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type PermissionAPI = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** The heading the phone's top edge points to, degrees clockwise from north, from one event; null if this event has none. */
export function headingOf(e: IOSOrientationEvent, absoluteEvent: boolean): number | null {
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) return e.webkitCompassHeading % 360;
  if ((absoluteEvent || e.absolute) && typeof e.alpha === 'number') return (360 - e.alpha) % 360;
  return null;
}

/** The mean of angles (so 359° and 1° average to 0°, not 180°), and how far apart they are. */
export function circularMean(deg: number[]): { mean: number; spread: number } {
  let s = 0, c = 0;
  for (const d of deg) { s += Math.sin((d * Math.PI) / 180); c += Math.cos((d * Math.PI) / 180); }
  const mean = (((Math.atan2(s, c) * 180) / Math.PI) + 360) % 360;
  const spread = Math.max(0, ...deg.map((d) => Math.abs(((d - mean + 540) % 360) - 180)));
  return { mean, spread };
}

/** Could this browser have a compass at all? (Desktop browsers say yes but never send a heading.) */
export function mayHaveCompass(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && (navigator.maxTouchPoints ?? 0) > 0;
}

/**
 * Read the compass for `ms` milliseconds and average it. Call it straight from a tap: iPhone asks
 * for permission then. Rejects with a sentence to show when there is no compass, permission is
 * refused, the phone is not held flat, or the needle keeps moving.
 */
export async function readCompass(ms = 1500): Promise<number> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) throw new Error('This browser has no compass. Type the reading from a compass app instead.');
  const api = DeviceOrientationEvent as unknown as PermissionAPI;
  if (typeof api.requestPermission === 'function') {
    const ok = await api.requestPermission().catch(() => 'denied' as const);
    if (ok !== 'granted') throw new Error('The compass needs your permission. Allow motion and orientation access, or type the reading from a compass app.');
  }
  return new Promise<number>((resolve, reject) => {
    const got: number[] = [];
    let tilted = 0;
    const on = (absoluteEvent: boolean) => (ev: Event) => {
      const e = ev as IOSOrientationEvent;
      const h = headingOf(e, absoluteEvent);
      if (h === null) return;
      // Flat means screen up, within 25° either way: tilted, the heading is of a different edge.
      if (Math.abs(e.beta ?? 0) > 25 || Math.abs(e.gamma ?? 0) > 25) { tilted++; return; }
      got.push(h);
    };
    const abs = on(true), rel = on(false);
    window.addEventListener('deviceorientationabsolute', abs);
    window.addEventListener('deviceorientation', rel);
    setTimeout(() => {
      window.removeEventListener('deviceorientationabsolute', abs);
      window.removeEventListener('deviceorientation', rel);
      if (got.length < 3) {
        reject(new Error(tilted ? 'Hold the phone flat, screen up, then try again.' : "This device didn't send a compass reading. Type the reading from a compass app instead."));
        return;
      }
      const { mean, spread } = circularMean(got);
      if (spread > 15) { reject(new Error('The compass kept moving. Hold the phone still, away from metal and other electronics, and try again.')); return; }
      resolve(Math.round(mean) % 360);
    }, ms);
  });
}
