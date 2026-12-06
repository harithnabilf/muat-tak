// Young children: what to buy to fix each thing the room check finds, with links to search for it in
// Malaysia (Lazada, Shopee and, where IKEA sells its own, IKEA's PATRULL child-safety range). Links are
// searches, not one seller's listing, so they keep working as listings come and go, and the person picks the
// seller. Plain data, tested without a browser; ui/ChildShop draws each item's picture.
import type { ChildFinding } from './children';

export type ShopId =
  | 'antiTip' | 'tvStrap' | 'cornerGuard' | 'edgeStrip' | 'windowLock' | 'safetyFilm'
  | 'bedRail' | 'playMat' | 'socketCover' | 'cordCleat' | 'doorGuard' | 'cabinetLock';

export interface ShopItem {
  id: ShopId;
  /** What it is, as a shop would call it. */
  name: string;
  /** What it does here, in one short line. */
  why: string;
  /** Words to search the shops for. */
  query: string;
  /** IKEA sells its own (PATRULL range): search IKEA Malaysia for these words. */
  ikea?: string;
}

export const SHOP: Record<ShopId, ShopItem> = {
  antiTip: { id: 'antiTip', name: 'Anti-tip furniture strap', why: 'Screws to the wall and the back of the wardrobe or shelf so it cannot fall forward.', query: 'anti tip furniture wall strap', ikea: 'anti-tip' },
  tvStrap: { id: 'tvStrap', name: 'TV anti-tip strap', why: 'Holds a TV to the wall or its cabinet so a child cannot pull it down.', query: 'tv anti tip safety strap' },
  cornerGuard: { id: 'cornerGuard', name: 'Soft corner guards', why: 'Foam or silicone caps that stick on a table corner at head height.', query: 'baby corner guard', ikea: 'patrull corner bumper' },
  edgeStrip: { id: 'edgeStrip', name: 'Foam edge strip', why: 'Covers a whole table edge, not only its corners.', query: 'baby edge guard foam strip' },
  windowLock: { id: 'windowLock', name: 'Window restrictor lock', why: 'Lets the window open only about 10 cm, so a child cannot climb out.', query: 'window restrictor child safety lock' },
  safetyFilm: { id: 'safetyFilm', name: 'Glass safety film', why: 'Clear film that holds the pieces together if the glass breaks.', query: 'glass safety film shatterproof' },
  bedRail: { id: 'bedRail', name: 'Bed guard rail', why: 'A rail along the side of a bed so a child cannot roll off.', query: 'bed guard rail baby' },
  playMat: { id: 'playMat', name: 'Foam play mat', why: 'A soft floor to play on, laid in the clear patch the check found.', query: 'baby foam play mat' },
  socketCover: { id: 'socketCover', name: 'Socket covers', why: 'Plug into every socket a child can reach.', query: 'baby socket cover malaysia 3 pin', ikea: 'patrull socket' },
  cordCleat: { id: 'cordCleat', name: 'Blind cord cleat', why: 'Winds curtain and blind cords up out of reach.', query: 'blind cord cleat child safety' },
  doorGuard: { id: 'doorGuard', name: 'Door finger guard', why: 'Stops the room door shutting on small fingers.', query: 'door finger pinch guard baby', ikea: 'patrull door stop' },
  cabinetLock: { id: 'cabinetLock', name: 'Drawer and cabinet locks', why: 'Keep low drawers shut, and stop a child using them as steps.', query: 'baby cabinet drawer safety lock', ikea: 'patrull catch' },
};

/** The searches for an item: Lazada and Shopee always, IKEA Malaysia when IKEA sells its own. */
export function shopLinks(it: ShopItem): { shop: 'Lazada' | 'Shopee' | 'IKEA'; url: string }[] {
  const q = encodeURIComponent(it.query);
  return [
    { shop: 'Lazada', url: `https://www.lazada.com.my/catalog/?q=${q}` },
    { shop: 'Shopee', url: `https://shopee.com.my/search?keyword=${q}` },
    ...(it.ikea ? [{ shop: 'IKEA' as const, url: `https://www.ikea.com/my/en/search/?q=${encodeURIComponent(it.ikea)}` }] : []),
  ];
}

/** What fixes one finding. Nothing for what is already fine, except the play space, which a mat goes on. */
export function shopFor(f: Pick<ChildFinding, 'topic' | 'tone' | 'text'>): ShopItem[] {
  if (f.topic === 'play') return [SHOP.playMat];
  if (f.tone === 'good') return [];
  switch (f.topic) {
    case 'tip': return /\bTV\b/.test(f.text) ? [SHOP.tvStrap, SHOP.antiTip] : [SHOP.antiTip, SHOP.cabinetLock];
    case 'corners': return [SHOP.cornerGuard, SHOP.edgeStrip];
    case 'climb': return [SHOP.windowLock];
    case 'glass': return [SHOP.safetyFilm];
    case 'bunk': return [SHOP.bedRail];
  }
}

/** For every room with a young child, whatever the plan shows: the "Also check" list's things to buy. */
export const SHOP_ALWAYS: ShopItem[] = [SHOP.socketCover, SHOP.cordCleat, SHOP.doorGuard];

/** One shopping list for the room: each thing once, the most urgent findings' first, then the always ones. */
export function shoppingList(findings: Pick<ChildFinding, 'topic' | 'tone' | 'text'>[]): ShopItem[] {
  const seen = new Set<ShopId>(), out: ShopItem[] = [];
  for (const it of [...findings.flatMap(shopFor), ...SHOP_ALWAYS]) if (!seen.has(it.id)) { seen.add(it.id); out.push(it); }
  return out;
}
