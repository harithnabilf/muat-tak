// The listing rail under the top bar, grouped into sections (sofas, storage, desks, beds, the rest), each with a
// small caption like the shelves in Apple's store. Each item shows its picture (its Hi3D model, or its stand-in),
// its name and its price. Tapping the picture opens the item in 3D, as in the catalogue; tapping its name checks
// it in your room. The catalogue sheet has the filters; a dozen listings don't need them here.
import { useEffect, useRef, useState } from 'react';
import type { Listing } from '../data/types';
import { SparkIcon } from '../chat/AskGemini';
import { has3D, priceText, shopName, sizeText, type ItemGroup } from './Item3D';
import { reducedMotion } from './scroll';
import { Thumb } from './Thumb';
import './rail.css';

type Cat = 'sofa' | 'storage' | 'desk' | 'bed' | 'other';
const CATS: { id: Cat; label: string; kinds: Listing['kind'][] }[] = [
  { id: 'sofa', label: 'Sofas', kinds: ['sofa'] },
  { id: 'storage', label: 'Storage', kinds: ['wardrobe', 'bookcase', 'drawers', 'tv'] },
  { id: 'desk', label: 'Desks', kinds: ['desk'] },
  { id: 'bed', label: 'Beds', kinds: ['bed'] },
  { id: 'other', label: 'Chairs and more', kinds: ['chair', 'other'] },
];
const catOf = (k: Listing['kind']): Cat => CATS.find((c) => c.kinds.includes(k))?.id ?? 'other';

/** The rail's listings in their sections, in the order they are shown. Empty sections are left out. */
export function railGroups(items: Listing[]): ItemGroup[] {
  return CATS.map((c) => ({ id: c.id, label: c.label, items: items.filter((l) => catOf(l.kind) === c.id) })).filter((g) => g.items.length > 0);
}

function Chip({ l, active, kept, onPick, onView }: { l: Listing; active: boolean; kept: boolean; onPick: () => void; onView: () => void }) {
  const can3D = has3D(l);
  const about = `${l.titleEn} · ${shopName(l)} · ${sizeText(l)} cm${kept ? ' · in your room' : ''}`;
  return (
    <div className={`chip item cat-${catOf(l.kind)}${active ? ' on' : ''}`}>
      <button className="chip-pic" onClick={can3D ? onView : onPick} aria-label={can3D ? `See ${l.titleEn} in 3D` : `Check ${l.titleEn} in your room`} title={can3D ? 'See it in 3D' : about}>
        <span className="thumb pic">
          <Thumb l={l} />
          {kept && <span className="kept-dot" aria-hidden="true">✓</span>}
          {can3D && <span className="chip-3d" aria-hidden="true">3D</span>}
        </span>
      </button>
      <button className="chip-pick" aria-pressed={active} onClick={onPick} title={about} aria-label={`${l.titleEn}, ${priceText(l)}${kept ? ', in your room' : ''}`}>
        <span className="t1">{l.titleEn}</span>
        <span className="t2">{priceText(l)}</span>
      </button>
    </div>
  );
}

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={dir === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The listings in a row of sections, like the product shelves in apple.com's store: Ask Muat Tak? and the
 *  catalogue lead, then sofas, storage, desks, beds and the rest; adding a listing of your own comes last. Arrows
 *  at the ends page through the row on a computer; on a phone it is swiped. */
export function Rail({ items, activeId, kept, onPick, onView, onBrowse, onAdd, catalogCount, onAsk }: {
  items: Listing[];
  activeId: string;
  /** Listings kept in the room: their pictures get a tick. */
  kept?: string[];
  onPick: (id: string) => void;
  /** Opens the listing in 3D. */
  onView: (id: string) => void;
  onBrowse: () => void;
  onAdd: () => void;
  catalogCount: number;
  /** Opens Ask Muat Tak? (the chat). */
  onAsk?: () => void;
}) {
  const groups = railGroups(items);
  const row = useRef<HTMLDivElement>(null);
  // The chosen listing stays in view, also when it was picked in the catalogue, by Ask Muat Tak? or in the 3D sheet.
  useEffect(() => {
    // Scrolls the rail only (scrollIntoView would also scroll the page on a phone).
    const r = row.current, el = r?.querySelector<HTMLElement>('.chip.on');
    if (!r || !el) return;
    const rb = r.getBoundingClientRect(), eb = el.getBoundingClientRect(), edge = 48;
    if (eb.left < rb.left + edge || eb.right > rb.right - edge) {
      r.scrollTo({ left: r.scrollLeft + eb.left - rb.left - (rb.width - eb.width) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  }, [activeId]);
  // Which ends have more to see: those get a fade and an arrow.
  const [more, setMore] = useState({ l: false, r: false });
  useEffect(() => {
    const r = row.current;
    if (!r) return;
    const update = () => {
      const l = r.scrollLeft > 4, rt = r.scrollLeft + r.clientWidth < r.scrollWidth - 4;
      setMore((p) => (p.l === l && p.r === rt ? p : { l, r: rt }));
    };
    update();
    r.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(r);
    return () => { r.removeEventListener('scroll', update); ro.disconnect(); };
  }, [items.length]);
  const page = (dir: 1 | -1) => {
    const r = row.current;
    if (r) r.scrollBy({ left: dir * r.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <nav className={`rail-wrap${more.l ? ' more-l' : ''}${more.r ? ' more-r' : ''}`} aria-label="Listings">
      <div className="rail" ref={row}>
        <section className="rsec find" aria-label="Find more">
          <h3 className="rsec-h">Find more</h3>
          <div className="rsec-row">
            {onAsk && (
              <button className="chip action ask-chip" onClick={onAsk}>
                <span className="thumb" aria-hidden="true"><SparkIcon size={24} /></span>
                <span className="t1">Ask Muat{' '}Tak?</span>
                <span className="t2">Say what you need</span>
              </button>
            )}
            <button className="chip action" onClick={onBrowse}>
              <span className="thumb pic pair" aria-hidden="true"><img src="thumbs/kind-wardrobe.webp" alt="" /><img src="thumbs/kind-sofa.webp" alt="" /></span>
              <span className="t1">Browse {catalogCount} more</span>
              <span className="t2">Lazada catalogue</span>
            </button>
          </div>
        </section>
        {groups.map((g) => (
          <section key={g.id} className={`rsec cat-${g.id}`} aria-labelledby={`rsec-${g.id}`}>
            <h3 className="rsec-h" id={`rsec-${g.id}`}>{g.label} <span className="n">{g.items.length}</span></h3>
            <div className="rsec-row">
              {g.items.map((l) => <Chip key={l.id} l={l} active={l.id === activeId} kept={!!kept?.includes(l.id)} onPick={() => onPick(l.id)} onView={() => onView(l.id)} />)}
            </div>
          </section>
        ))}
        <section className="rsec add" aria-label="Add your own">
          <div className="rsec-h" aria-hidden="true" />
          <div className="rsec-row">
            <button className="chip action" onClick={onAdd}>
              <span className="thumb plus" aria-hidden="true">+</span>
              <span className="t1">Add a listing</span>
              <span className="t2">From a screenshot</span>
            </button>
          </div>
        </section>
      </div>
      <button className="rail-paddle prev" tabIndex={-1} aria-hidden="true" onClick={() => page(-1)}><Chevron dir="left" /></button>
      <button className="rail-paddle next" tabIndex={-1} aria-hidden="true" onClick={() => page(1)}><Chevron dir="right" /></button>
    </nav>
  );
}
