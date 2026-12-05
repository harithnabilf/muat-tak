// The listing rail under the top bar: each chip shows the item itself (a picture of its Hi3D model), its name and
// its price, sorted by category. The catalogue sheet has the filters; eleven listings don't need them here.
import { useEffect, useRef, useState } from 'react';
import type { Listing } from '../data/types';
import { SparkIcon } from '../chat/AskGemini';
import { fmtRM } from './bits';

type Cat = 'sofa' | 'storage' | 'desk' | 'bed' | 'other';
const CATS: { id: Cat; kinds: Listing['kind'][] }[] = [
  { id: 'sofa', kinds: ['sofa'] },
  { id: 'storage', kinds: ['wardrobe', 'bookcase', 'drawers', 'tv'] },
  { id: 'desk', kinds: ['desk'] },
  { id: 'bed', kinds: ['bed'] },
  { id: 'other', kinds: ['chair', 'other'] },
];
const catOf = (k: Listing['kind']): Cat => CATS.find((c) => c.kinds.includes(k))?.id ?? 'other';

/** The listing's picture: its Hi3D model, drawn by scripts/render-thumbs.mjs into public/thumbs/.
 *  A listing with no model (a catalogue pick, one someone added) shows the stand-in for its kind,
 *  and so does a model whose picture has not been drawn yet. */
function Thumb({ l }: { l: Listing }) {
  const standIn = `thumbs/kind-${l.kind}.webp`;
  const [src, setSrc] = useState(l.model ? `thumbs/${l.id}.webp` : standIn);
  return <img src={src} alt="" width={48} height={48} decoding="async" onError={() => setSrc(standIn)} />;
}

function Chip({ l, active, onClick }: { l: Listing; active: boolean; onClick: () => void }) {
  const a = l.assembled;
  const size = [a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
  const price = l.price.value === null ? 'Price unknown' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value);
  const shop = l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1);
  return (
    <button className={`chip cat-${catOf(l.kind)}`} aria-pressed={active} onClick={onClick} title={`${l.titleEn} · ${shop} · ${size} cm`}>
      <div className="thumb pic"><Thumb l={l} /></div>
      <div className="t1">{l.titleEn}</div>
      <div className="t2">{price}</div>
    </button>
  );
}

/** The listings in a row, like the product strip at the top of apple.com's iPhone page: each item's picture over
 *  its name and price, sofas first, then storage, desks, beds and the rest. Ask Gemini and the catalogue lead; adding
 *  a listing of your own comes last. */
export function Rail({ items, activeId, onPick, onBrowse, onAdd, catalogCount, onAsk }: {
  items: Listing[];
  activeId: string;
  onPick: (id: string) => void;
  onBrowse: () => void;
  onAdd: () => void;
  catalogCount: number;
  /** Opens Ask Gemini. */
  onAsk?: () => void;
}) {
  const order = (l: Listing) => CATS.findIndex((c) => c.id === catOf(l.kind));
  const sorted = [...items].sort((a, b) => order(a) - order(b));
  // The chosen listing stays in view, also when it was picked in the catalogue or by Ask Gemini.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scrolls the rail only (scrollIntoView would also scroll the page on a phone). The rail is position: relative.
    const r = row.current, el = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (r && el && (el.offsetLeft < r.scrollLeft || el.offsetLeft + el.offsetWidth > r.scrollLeft + r.clientWidth)) {
      r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
    }
  }, [activeId]);
  return (
    <nav className="rail-wrap" aria-label="Listings">
      <div className="rail" ref={row}>
        {onAsk && (
          <button className="chip action ask-chip" onClick={onAsk}>
            <div className="thumb" aria-hidden="true"><SparkIcon size={24} /></div>
            <div className="t1">Ask Gemini</div>
            <div className="t2">Say what you need</div>
          </button>
        )}
        <button className="chip action" onClick={onBrowse}>
          <div className="thumb pic pair" aria-hidden="true"><img src="thumbs/kind-wardrobe.webp" alt="" /><img src="thumbs/kind-sofa.webp" alt="" /></div>
          <div className="t1">Browse {catalogCount} more</div>
          <div className="t2">Lazada catalogue</div>
        </button>
        <div className="rail-sep" aria-hidden="true" />
        {sorted.map((l) => <Chip key={l.id} l={l} active={l.id === activeId} onClick={() => onPick(l.id)} />)}
        <button className="chip action" onClick={onAdd}>
          <div className="thumb plus" aria-hidden="true">+</div>
          <div className="t1">Add a listing</div>
          <div className="t2">From a screenshot</div>
        </button>
      </div>
    </nav>
  );
}
