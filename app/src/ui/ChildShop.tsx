// Young children: what to buy to make the room safe, with a picture of each thing and links to search for it
// on Lazada, Shopee and IKEA Malaysia. The pictures are drawn here, in one line style, so they load with the
// app and never break when a shop's listing goes. What fits which finding is in muat/childShop.
import type { ReactNode } from 'react';
import type { ChildFinding } from '../muat/children';
import { shopFor, shoppingList, shopLinks, type ShopId, type ShopItem } from '../muat/childShop';

const INK = '#3a3a3c', SOFT = '#efe4cf', GOLD = '#b0832f', WALL = '#e5e5ea';
const line = { fill: 'none', stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const PICS: Record<ShopId, ReactNode> = {
  antiTip: (<>
    <rect x="6" y="6" width="8" height="52" fill={WALL} />
    <rect {...line} x="22" y="12" width="28" height="44" rx="2" fill={SOFT} />
    <path d="M36 20v28M22 34h28" {...line} strokeWidth={1.4} />
    <path d="M14 16h12" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
    <circle cx="12" cy="16" r="2.4" fill={INK} /><circle cx="27" cy="16" r="2.4" fill={INK} />
  </>),
  tvStrap: (<>
    <rect x="6" y="6" width="8" height="52" fill={WALL} />
    <rect x="20" y="14" width="36" height="24" rx="2" fill="#2c2c2e" />
    <rect x="23" y="17" width="30" height="18" fill="#48484a" />
    <rect {...line} x="22" y="44" width="32" height="12" rx="2" fill={SOFT} />
    <path d="M14 22l8 0" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
    <path d="M38 38v6" {...line} />
  </>),
  cornerGuard: (<>
    <path d="M8 22h40v34" fill="none" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M8 26h36v30h4" fill={SOFT} opacity={0.5} />
    <path d="M34 16h16a6 6 0 0 1 6 6v16" fill="none" stroke={GOLD} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
  </>),
  edgeStrip: (<>
    <rect {...line} x="6" y="30" width="52" height="8" rx="1" fill={SOFT} />
    <path d="M6 30h52" stroke={GOLD} strokeWidth={7} strokeLinecap="round" />
    <path d="M14 38v18M50 38v18" {...line} />
    <path d="M44 10c6 0 10 4 10 8s-4 6-8 6" fill="none" stroke={GOLD} strokeWidth={6} strokeLinecap="round" />
  </>),
  windowLock: (<>
    <rect {...line} x="8" y="8" width="48" height="48" rx="2" fill="#dbe8f4" />
    <path d="M32 8v48" {...line} />
    <path {...line} d="M32 12l10 4v36l-10 4" fill="#c7dbee" />
    <rect x="12" y="38" width="16" height="10" rx="2" fill={GOLD} />
    <path d="M16 38v-4a4 4 0 0 1 8 0v4" fill="none" stroke={GOLD} strokeWidth={2.5} />
    <path d="M28 43h6" stroke={INK} strokeWidth={2} strokeDasharray="2 2" />
  </>),
  safetyFilm: (<>
    <rect {...line} x="10" y="8" width="38" height="48" rx="2" fill="#dbe8f4" />
    <path d="M18 18l8 8M22 34l10-10M30 40l6 6" stroke="#8aa9c8" strokeWidth={1.5} strokeLinecap="round" />
    <path d="M48 8h6v48h-6" fill={GOLD} opacity={0.35} />
    <path d="M48 8c4 4 6 8 6 14" fill="none" stroke={GOLD} strokeWidth={2.5} strokeLinecap="round" />
  </>),
  bedRail: (<>
    <rect {...line} x="6" y="36" width="52" height="12" rx="2" fill={SOFT} />
    <path d="M8 48v8M56 48v8" {...line} />
    <rect {...line} x="10" y="30" width="14" height="8" rx="3" fill="#fff" strokeWidth={1.5} />
    <path d="M20 36V16h34v20" fill="none" stroke={GOLD} strokeWidth={3} strokeLinejoin="round" />
    <path d="M28 18v16M36 18v16M44 18v16" stroke={GOLD} strokeWidth={1.5} />
  </>),
  playMat: (<>
    <path {...line} d="M6 40l18-12 34 8-18 14z" fill={SOFT} />
    <path d="M15 34l34 8M24 28l-1 0M32 30l-10 12 M42 32l-10 14" stroke={GOLD} strokeWidth={1.5} strokeLinecap="round" />
    <circle cx="44" cy="18" r="6" fill={GOLD} />
    <rect {...line} x="16" y="14" width="10" height="10" rx="2" fill="#a7c4e0" strokeWidth={1.5} />
  </>),
  socketCover: (<>
    <rect {...line} x="12" y="10" width="40" height="44" rx="5" fill="#fff" />
    <rect x="18" y="18" width="28" height="28" rx="3" fill={GOLD} />
    <path d="M32 22v6M26 36h4M34 36h4" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
  </>),
  cordCleat: (<>
    <rect x="6" y="6" width="52" height="6" rx="1" fill={WALL} />
    <path d="M22 12v26" stroke={INK} strokeWidth={1.5} />
    <path d="M24 12v26" stroke={INK} strokeWidth={1.5} />
    <path d="M36 30h18M38 26v12M52 26v12" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
    <path d="M23 38c0 6 10 6 15 0s14-6 14 0-12 6-14 0" fill="none" stroke={INK} strokeWidth={1.5} />
  </>),
  doorGuard: (<>
    <rect x="8" y="6" width="6" height="52" fill={WALL} />
    <path {...line} d="M14 8l30 6v42l-30-2z" fill={SOFT} />
    <path d="M14 26c8-2 14 0 14 6s-6 8-14 6" fill={GOLD} />
    <circle cx="38" cy="36" r="2" fill={INK} />
  </>),
  cabinetLock: (<>
    <rect {...line} x="8" y="14" width="48" height="40" rx="2" fill={SOFT} />
    <path d="M8 34h48" {...line} />
    <path d="M28 24h8M28 44h8" {...line} />
    <path d="M46 20v28" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
    <rect x="42" y="30" width="8" height="8" rx="2" fill={GOLD} />
  </>),
};

export function ShopPic({ id, size = 56 }: { id: ShopId; size?: number }) {
  return <svg className="shop-pic" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">{PICS[id]}</svg>;
}

/** Under one finding: the things that fix it, each with its picture, linked to a Lazada search. */
export function FixWith({ finding }: { finding: ChildFinding }) {
  const items = shopFor(finding);
  if (!items.length) return null;
  return (
    <div className="fix-with">
      <span className="fix-lbl small muted">{finding.topic === 'play' ? 'For the floor:' : 'Fix it with:'}</span>
      {items.map((it) => (
        <a key={it.id} className="fix-chip" href={shopLinks(it)[0].url} target="_blank" rel="noreferrer" title={`${it.name}: search Lazada`}>
          <ShopPic id={it.id} size={28} /><span>{it.name}</span><span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );
}

function ShopCard({ it }: { it: ShopItem }) {
  return (
    <li className="shop-card">
      <span className="shop-pic-box"><ShopPic id={it.id} /></span>
      <div className="shop-main">
        <strong>{it.name}</strong>
        <span className="small muted">{it.why}</span>
        <span className="shop-links">
          {shopLinks(it).map((l) => (
            <a key={l.shop} className={`shop-link ${l.shop.toLowerCase()}`} href={l.url} target="_blank" rel="noreferrer" aria-label={`${it.name} on ${l.shop}`}>{l.shop} ↗</a>
          ))}
        </span>
      </div>
    </li>
  );
}

/** Everything to buy for this room, each thing once: the findings' first, then what every home with a child needs. */
export function ShoppingList({ findings }: { findings: ChildFinding[] }) {
  const items = shoppingList(findings);
  return (
    <section className="shop-list" aria-labelledby="child-shop-h">
      <h3 id="child-shop-h">What to buy <span className="muted">{items.length}</span></h3>
      <p className="small muted">Links search Lazada, Shopee and IKEA Malaysia, so you can pick the seller. Check the reviews and that it suits your wall or furniture.</p>
      <ul>{items.map((it) => <ShopCard key={it.id} it={it} />)}</ul>
    </section>
  );
}
