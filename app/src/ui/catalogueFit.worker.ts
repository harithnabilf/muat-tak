// Checks every catalogue listing (or the listings sent with the request) against the room off the main thread,
// so the page never freezes. Each answer is posted as soon as it is known.
import { CATALOG } from '../data/catalog';
import type { Listing, Room } from '../data/types';
import { itemOf } from '../muat/item';
import { findBestSpot, WALKWAY_DEFAULTS } from '../muat/roomChecks';
import type { VerdictState } from '../verdict';

export type FitMessage = { id: string; fit: VerdictState | null };

export type FitRequest = { room: Room; thresholds: typeof WALKWAY_DEFAULTS; listings?: Listing[] };

self.onmessage = (e: MessageEvent<FitRequest>) => {
  const { room, thresholds, listings } = e.data;
  for (const l of listings ?? CATALOG) {
    const base = itemOf(l);
    // No size: nothing to check. No spot along any wall: 'no'.
    const fit: VerdictState | null = base ? (findBestSpot(room, base, 20, thresholds)?.result.state ?? 'no') : null;
    self.postMessage({ id: l.id, fit } satisfies FitMessage);
  }
};
