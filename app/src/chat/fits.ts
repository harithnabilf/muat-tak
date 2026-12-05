// The room check for every listing Ask Gemini can choose from (Gemini needs the whole table to choose). Split
// over a few workers (about a quarter of a second per listing, so one worker alone takes several seconds) and
// kept for the page's life, apart from the sheet: closing the sheet neither stops a check nor leaves a question
// waiting on one. A worker that fails, or a check still running after 20 s, leaves those listings unchecked
// ("unknown" to Gemini and on the cards) instead of holding the question up.
import type { Listing, Room } from '../data/types';
import type { FitAnswer, FitRequest } from './fit.worker';
import type { Fit } from './rows';

type Fits = Record<string, Fit>;
let last: { room: Room; listings: Listing[]; fits: Fits | null; done: Promise<Fits> } | null = null;

const same = (room: Room, listings: Listing[]) => last !== null && last.room === room && last.listings === listings;

/** The finished check for this room and list, or null if it isn't done (or started). Has no side effects. */
export function knownFits(room: Room, listings: Listing[]): Fits | null {
  return same(room, listings) ? last!.fits : null;
}

/** Start the check for this room and list if needed; resolves when it is done. */
export function roomFits(room: Room, listings: Listing[]): Promise<Fits> {
  if (same(room, listings)) return last!.done;
  const entry: NonNullable<typeof last> = { room, listings, fits: null, done: Promise.resolve({}) };
  entry.done = new Promise<Fits>((resolve) => {
    const got: Fits = {};
    const workers: Worker[] = [];
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      workers.forEach((w) => w.terminate());
      entry.fits = got;
      resolve(got);
    };
    const timer = setTimeout(finish, 20_000);
    const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1, listings.length));
    let left = n;
    const oneDone = () => { if (--left <= 0) finish(); };
    for (let i = 0; i < n; i++) {
      let w: Worker;
      try {
        w = new Worker(new URL('./fit.worker.ts', import.meta.url), { type: 'module' });
      } catch {
        oneDone();
        continue;
      }
      let answered = false;
      const done = () => { if (!answered) { answered = true; oneDone(); } };
      w.onmessage = (e: MessageEvent<FitAnswer>) => { Object.assign(got, e.data.fits); done(); };
      w.onerror = done;
      w.onmessageerror = done;
      w.postMessage({ room, listings: listings.filter((_, j) => j % n === i) } satisfies FitRequest);
      workers.push(w);
    }
  });
  last = entry;
  return entry.done;
}
