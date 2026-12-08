// A listing's picture, in one style everywhere (the listing rail, the catalogue, Ask Gemini, the room's list):
// the item drawn in 3D by the app's own furniture code, from the front right on a clear background. Listings
// with a Hi3D model show the model; the other listings that come with the app show their stand-in at their own
// size and colour (both drawn by scripts/render-thumbs.mjs into public/thumbs/); a listing someone added shows
// its kind's stand-in.
import { useState } from 'react';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import type { Listing } from '../data/types';

const DRAWN = new Set([...LISTINGS, ...CATALOG].map((l) => l.id));

export function thumbSrc(l: Pick<Listing, 'id' | 'kind' | 'model'>): string {
  return l.model || DRAWN.has(l.id) ? `thumbs/${l.id}.webp` : `thumbs/kind-${l.kind}.webp`;
}

export function Thumb({ l, size = 48 }: { l: Pick<Listing, 'id' | 'kind' | 'model'>; size?: number }) {
  const standIn = `thumbs/kind-${l.kind}.webp`;
  const [src, setSrc] = useState(() => thumbSrc(l));
  return <img src={src} alt="" width={size} height={size} decoding="async" loading="lazy" onError={() => { if (src !== standIn) setSrc(standIn); }} />;
}
