// The listings under the top bar: category tabs (sofas, storage, desks, beds, the rest, More) and the chosen
// category's items under them, each with its picture, name and price. Tapping one checks it in your room; its
// "3D" button opens it in 3D. railGroups also orders the 3D sheet's steps.
import { useEffect, useState } from 'react';
import type { Listing } from '../data/types';
import { has3D, priceText, shopName, sizeText, type ItemGroup } from './Item3D';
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

/** One listing: its picture and name check it in your room; "3D" (on the picture, as you point at it) opens
 *  it in 3D. */
function Item({ l, active, kept, onPick, onView }: { l: Listing; active: boolean; kept: boolean; onPick: () => void; onView: () => void }) {
  const about = `${l.titleEn} · ${shopName(l)} · ${sizeText(l)} cm${kept ? ' · in your room' : ''}`;
  return (
    <div className={`shelf-item${active ? ' on' : ''}`}>
      <button className="shelf-pick" aria-pressed={active} onClick={onPick} title={about} aria-label={`${l.titleEn}, ${priceText(l)}${kept ? ', in your room' : ''}`}>
        <span className="shelf-pic"><Thumb l={l} size={64} />{kept && <span className="kept-dot" aria-hidden="true">✓</span>}</span>
        <span className="shelf-name">{l.titleEn}</span>
        <span className="shelf-price">{priceText(l)}</span>
      </button>
      {has3D(l) && <button className="shelf-3d" onClick={onView} aria-label={`See ${l.titleEn} in 3D`}>3D</button>}
    </div>
  );
}

/** The listings as Apple's store shows its products: a row of categories, and the chosen one's items under it,
 *  all in view without scrolling sideways. "More" holds the catalogue and adding a listing of your own. */
export function Rail({ items, activeId, kept, onPick, onView, onBrowse, onAdd, catalogCount }: {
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
}) {
  const groups = railGroups(items);
  const activeKind = items.find((l) => l.id === activeId)?.kind;
  const [open, setOpen] = useState<string>(() => (activeKind ? catOf(activeKind) : groups[0]?.id ?? 'more'));
  // A listing picked anywhere else (the catalogue, Ask, the 3D sheet) opens its own category.
  useEffect(() => { if (activeKind) setOpen(catOf(activeKind)); }, [activeId, activeKind]);
  const shown = groups.find((g) => g.id === open);

  return (
    <nav className="shelf" aria-label="Listings">
      <div className="shelf-tabs" role="tablist" aria-label="Categories">
        {groups.map((g) => (
          <button key={g.id} role="tab" className="shelf-tab" aria-selected={open === g.id} onClick={() => setOpen(g.id)}>{g.label}</button>
        ))}
        <button role="tab" className="shelf-tab" aria-selected={open === 'more'} onClick={() => setOpen('more')}>More</button>
      </div>
      <div className="shelf-row" role="tabpanel">
        {open === 'more' ? (
          <>
            <button className="shelf-action" onClick={onBrowse}>
              <span className="shelf-pic pair" aria-hidden="true"><img src="thumbs/kind-wardrobe.webp" alt="" /><img src="thumbs/kind-sofa.webp" alt="" /></span>
              <span className="shelf-name">Browse {catalogCount} more</span>
              <span className="shelf-price">Lazada catalogue</span>
            </button>
            <button className="shelf-action" onClick={onAdd}>
              <span className="shelf-pic plus" aria-hidden="true">+</span>
              <span className="shelf-name">Add a listing</span>
              <span className="shelf-price">From a screenshot</span>
            </button>
          </>
        ) : shown?.items.map((l) => (
          <Item key={l.id} l={l} active={l.id === activeId} kept={!!kept?.includes(l.id)} onPick={() => onPick(l.id)} onView={() => onView(l.id)} />
        ))}
      </div>
    </nav>
  );
}
