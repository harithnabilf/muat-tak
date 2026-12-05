// A listing as an item to place in the room. Pure data, so the catalogue's background worker can use it too.
import type { Listing } from '../data/types';
import type { Placed } from './roomChecks';

/** The listing as an item to place: assembled size, and whether it is stood up after building. */
export const KIND_LABEL: Record<Listing['kind'], string> = { sofa: 'Sofa', wardrobe: 'Wardrobe', bookcase: 'Bookcase', desk: 'Desk', bed: 'Bed', drawers: 'Drawers', chair: 'Chair', tv: 'TV cabinet', other: 'Item' };

export function itemOf(listing: Listing): Omit<Placed, 'x' | 'y' | 'rot'> | null {
  const a = listing.assembled;
  if (a.l.value === null || a.w.value === null) return null;
  return {
    id: 'new',
    label: KIND_LABEL[listing.kind],
    l: a.l.value, w: a.w.value,
    h: a.h.value ?? 80, heightUnknown: a.h.value === null,
    // Room to use it: sit at a desk or chair, open drawers and doors, walk past the rest.
    accessDepth: listing.kind === 'desk' || listing.kind === 'chair' ? 70 : listing.kind === 'tv' ? 40 : 55,
    // You get into a bed from either long side.
    bothSides: listing.kind === 'bed',
    // Wardrobes and bookcases built from flat-pack are stood up after building; unknown stays unknown.
    tiltUp: listing.kind === 'wardrobe' || listing.kind === 'bookcase' ? (listing.shipsAssembled.value === null ? null : !listing.shipsAssembled.value) : false,
  };
}
