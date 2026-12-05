// The listing rail under the top bar, sorted into categories: tabs to filter by Sofas, Storage,
// Desks, Beds or Other, and in "All" the chips grouped under a small label per category. Each
// category has its own colour (never the verdict green, amber or red), shown on hover and on the
// chosen listing. Each chip shows the item itself: a picture of its Hi3D model.
import { useRef, useState } from 'react';
import type { Listing } from '../data/types';
import { SparkIcon } from '../chat/AskGemini';
import { KindIcon, fmtRM } from './bits';

type Cat = 'sofa' | 'storage' | 'desk' | 'bed' | 'other';
const CATS: { id: Cat; label: string; icon: string; kinds: Listing['kind'][] }[] = [
  { id: 'sofa', label: 'Sofas', icon: 'sofa', kinds: ['sofa'] },
  { id: 'storage', label: 'Storage', icon: 'bookcase', kinds: ['wardrobe', 'bookcase', 'drawers', 'tv'] },
  { id: 'desk', label: 'Desks', icon: 'desk', kinds: ['desk'] },
  { id: 'bed', label: 'Beds', icon: 'bed', kinds: ['bed'] },
  { id: 'other', label: 'Other', icon: 'chair', kinds: ['chair', 'other'] },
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
  const price = l.price.value === null ? 'price unknown' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value);
  return (
    <button className={`chip cat-${catOf(l.kind)}`} aria-pressed={active} onClick={onClick} role="listitem">
      <div className="thumb pic"><Thumb l={l} /></div>
      <div>
        <div className="t1">{l.titleEn}</div>
        <div className="t2">{l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1)} · {price}</div>
        <div className="t2">{size} cm</div>
      </div>
    </button>
  );
}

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
  const [cat, setCat] = useState<Cat | 'all'>('all');
  const row = useRef<HTMLDivElement>(null);
  const counts = new Map(CATS.map((c) => [c.id, items.filter((l) => catOf(l.kind) === c.id).length]));
  const present = CATS.filter((c) => counts.get(c.id));
  const groups = (cat === 'all' ? present : present.filter((c) => c.id === cat))
    .map((c) => ({ c, list: items.filter((l) => catOf(l.kind) === c.id) }));
  const pick = (c: Cat | 'all') => { setCat(c); row.current?.scrollTo({ left: 0, behavior: 'smooth' }); };

  return (
    <div className="rail-wrap">
      <div className="rail-tabs" role="group" aria-label="Filter listings by type">
        <button className="rail-tab" aria-pressed={cat === 'all'} onClick={() => pick('all')}>All <span className="n">{items.length}</span></button>
        {present.map((c) => (
          <button key={c.id} className={`rail-tab cat-${c.id}`} aria-pressed={cat === c.id} onClick={() => pick(c.id)}>
            <KindIcon kind={c.icon} size={18} />{c.label} <span className="n">{counts.get(c.id)}</span>
          </button>
        ))}
      </div>
      <div className="rail" role="list" ref={row}>
        {onAsk && (
          <button className="chip add browse ask-chip" onClick={onAsk} role="listitem">
            <div className="thumb" aria-hidden="true"><SparkIcon size={22} /></div>
            <div><div className="t1">Ask Gemini</div><div className="t2">Say what you need, get a pick</div></div>
          </button>
        )}
        <button className="chip add browse" onClick={() => { setCat('all'); onBrowse(); }} role="listitem">
          <div className="thumb pic pair" aria-hidden="true"><img src="thumbs/kind-wardrobe.webp" alt="" /><img src="thumbs/kind-sofa.webp" alt="" /></div>
          <div><div className="t1">Browse {catalogCount} more</div><div className="t2">See which fit your room</div></div>
        </button>
        {groups.map(({ c, list }) => (
          <div key={c.id} className={`rail-group cat-${c.id}`} role="presentation">
            {cat === 'all' && <div className="rail-label" aria-hidden="true">{c.label}</div>}
            {list.map((l) => <Chip key={l.id} l={l} active={l.id === activeId} onClick={() => onPick(l.id)} />)}
          </div>
        ))}
        <button className="chip add" onClick={onAdd} aria-label="Add a listing" role="listitem">
          <div className="thumb" aria-hidden="true">+</div>
          <div><div className="t1">Add a listing</div><div className="t2">Screenshot or type it in</div></div>
        </button>
      </div>
    </div>
  );
}
