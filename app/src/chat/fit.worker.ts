// Checks listings against the room, off the main thread, and posts all the answers at once: Gemini needs the
// whole table before it can choose. Same check as the catalogue sheet. Ask Gemini splits the listings over a
// few of these (about a quarter of a second per listing, so one worker alone takes several seconds).
import type { Listing, Room } from '../data/types';
import { itemOf } from '../muat/item';
import { findBestSpot, type WALKWAY_DEFAULTS } from '../muat/roomChecks';
import type { Fit } from './rows';

export type FitRequest = { room: Room; listings: Listing[]; thresholds: typeof WALKWAY_DEFAULTS };
export type FitAnswer = { fits: Record<string, Fit> };

self.onmessage = (e: MessageEvent<FitRequest>) => {
  const { room, listings, thresholds } = e.data;
  const fits: Record<string, Fit> = {};
  for (const l of listings) {
    const base = itemOf(l);
    fits[l.id] = base ? (findBestSpot(room, base, 20, thresholds)?.result.state ?? 'no') : null;
  }
  self.postMessage({ fits } satisfies FitAnswer);
};
