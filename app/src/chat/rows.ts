// What Ask Gemini sends with each question: every listing as one short row (price, delivered cost, size,
// and the app's own room check) and a summary of the room. Pure, so it is unit-tested.
import type { ChatListing, ChatRoom, FitWord } from '../../server/chat';
import { computeCost, type CostOptions } from '../berbaloi/cost';
import type { Listing, Room } from '../data/types';
import type { VerdictState } from '../verdict';

/** The room check for one listing: a verdict, or null when the listing gives no size to check. */
export type Fit = VerdictState | null;

export function fitWord(f: Fit | undefined): FitWord {
  return f === undefined ? 'unknown' : f === null ? 'size unknown' : f;
}

const TYPE: Record<Listing['kind'], string> = { sofa: 'sofa', wardrobe: 'wardrobe', bookcase: 'bookshelf', desk: 'desk', bed: 'bed frame', drawers: 'chest of drawers', chair: 'chair', tv: 'tv cabinet', other: 'other' };

/** The type of furniture in the words people use: the catalogue's own group where it has one, so a mattress
 * and a bed frame (both kind "bed") stay apart. */
export function typeOf(l: Listing & { catalogue?: string }): string {
  if (l.catalogue) return l.catalogue;
  if (l.kind === 'bed' && /mattress|tilam|床垫/i.test(`${l.titleEn} ${l.titleOriginal}`)) return 'mattress';
  return TYPE[l.kind];
}

export function chatListings(listings: Listing[], fits: Record<string, Fit>, room: Room, opt: CostOptions): ChatListing[] {
  return listings.map((l) => {
    const cost = computeCost(l, { floor: room.floor, hasLift: room.hasLift }, opt);
    const price = cost.lines.find((x) => x.id === 'price')?.value ?? null;
    const a = l.assembled;
    return {
      id: l.id,
      kind: typeOf(l),
      title: l.titleEn,
      priceRM: price,
      deliveredRM: price === null ? null : cost.known,
      subtotal: cost.isSubtotal,
      size: [a.l.value, a.w.value, a.h.value],
      fit: fitWord(fits[l.id]),
      arrivesAssembled: l.shipsAssembled.value,
    };
  });
}

export function chatRoom(room: Room, isTheirs: boolean): ChatRoom {
  return {
    whose: isTheirs ? 'yours' : 'example',
    width: room.width,
    depth: room.depth,
    ceiling: room.ceiling,
    floor: room.floor,
    hasLift: room.hasLift,
    furniture: room.fixed.map((f) => f.label),
  };
}

/** Over the person's budget? Judged by code from the listing's own numbers, never by Gemini. */
export function overBudget(row: ChatListing | undefined, budget: number | null): 'price' | 'delivered' | null {
  if (!row || budget === null) return null;
  if (row.priceRM !== null && row.priceRM > budget) return 'price';
  if (row.deliveredRM !== null && row.deliveredRM > budget) return 'delivered';
  return null;
}

/** "gemini-3.5-flash-lite" -> "Gemini 3.5 Flash-Lite"; "gemini-flash-lite-latest" -> "Gemini Flash-Lite". */
export function modelName(id: string): string {
  const words = id.split('-').filter((w) => w && w !== 'latest' && w !== 'gemini');
  const out = words.map((w) => (/^\d/.test(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
  return `Gemini ${out.replace('Flash Lite', 'Flash-Lite')}`.trim();
}
