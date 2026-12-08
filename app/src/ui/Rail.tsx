// The listings under the top bar: category tabs (sofas, storage, desks, beds, chairs, More) and the chosen
// category's items under them, each with its picture, name and price. Tapping one checks it in your room, and
// tapping it again puts it back (the room is shown on its own); its "3D" button opens it in 3D. The row of items
// folds away under the tabs, so the 3D room is taller. railGroups also orders the 3D sheet's steps.
import { displayName } from '../data/names';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store';
import type { Listing } from '../data/types';
import { has3D, priceText, shopName, sizeText, type ItemGroup } from './Item3D';
import { Thumb } from './Thumb';
import './rail.css';

type Cat = 'sofa' | 'storage' | 'desk' | 'bed' | 'chair' | 'other';
const CATS: { id: Cat; label: string; kinds: Listing['kind'][] }[] = [
  { id: 'sofa', label: 'Sofas', kinds: ['sofa'] },
  { id: 'storage', label: 'Storage', kinds: ['wardrobe', 'bookcase', 'drawers', 'tv'] },
  { id: 'desk', label: 'Desks', kinds: ['desk'] },
  { id: 'bed', label: 'Beds', kinds: ['bed'] },
  { id: 'chair', label: 'Chairs', kinds: ['chair'] },
  // Listings people add that are none of these: shown only when there is one.
  { id: 'other', label: 'Other', kinds: ['other'] },
];
const catOf = (k: Listing['kind']): Cat => CATS.find((c) => c.kinds.includes(k))?.id ?? 'other';

/** The catalogue listings the rail shows beside the hand-read ones, so each section has five to seven to
 *  choose from, of different kinds and prices. The rest are a tap away in the catalogue (More). */
export const RAIL_CATALOGUE = [
  'lazada-4303720655', 'lazada-4407913155', // sofas
  'lazada-972588723', 'lazada-3474621639', 'lazada-4001462309', // a steel shelf, a low shelf, a TV cabinet
  'lazada-3668963537', 'lazada-3479608774', 'lazada-4664024047', // desks
  'lazada-4407159121', 'lazada-1573114435', 'lazada-3755318304', 'lazada-4001671392', // a mattress and bed frames
  'lazada-1707076057', 'lazada-520118108', 'lazada-3865211451', // chairs
];

/** The rail's listings in their sections, in the order they are shown. Empty sections are left out. */
export function railGroups(items: Listing[]): ItemGroup[] {
  return CATS.map((c) => ({ id: c.id, label: c.label, items: items.filter((l) => catOf(l.kind) === c.id) })).filter((g) => g.items.length > 0);
}

/** One listing: its picture and name check it in your room (and, when it is the one picked, put it back);
 *  "3D" (on the picture, as you point at it) opens it in 3D. */
function Item({ l, active, kept, onPick, onView }: { l: Listing; active: boolean; kept: boolean; onPick: () => void; onView: () => void }) {
  const about = `${displayName(l)} · ${shopName(l)} · ${sizeText(l)} cm${kept ? ' · in your room' : ''}`;
  return (
    <div className={`shelf-item${active ? ' on' : ''}`}>
      <button className="shelf-pick" aria-pressed={active} onClick={onPick} title={about} aria-label={`${displayName(l)}, ${priceText(l)}${kept ? ', in your room' : ''}`}>
        <span className="shelf-pic"><Thumb l={l} size={64} />{kept && <span className="kept-dot" aria-hidden="true">✓</span>}</span>
        <span className="shelf-name">{displayName(l)}</span>
        <span className="shelf-price">{priceText(l)}</span>
      </button>
      {has3D(l) && <button className="shelf-3d" onClick={onView} aria-label={`See ${displayName(l)} in 3D`}>3D</button>}
    </div>
  );
}

/** The listings as Apple's store shows its products: a row of categories, and the chosen one's items under it,
 *  all in view without scrolling sideways. "More" holds the catalogue and adding a listing of your own. */
export function Rail({ items, activeId, kept, onPick, onView, onBrowse, onAdd, catalogCount }: {
  items: Listing[];
  /** The listing picked, or null when none is (the room shown on its own). */
  activeId: string | null;
  /** Listings kept in the room: their pictures get a tick. */
  kept?: string[];
  /** Pick a listing, or null to pick none (the picked one tapped again). */
  onPick: (id: string | null) => void;
  /** Opens the listing in 3D. */
  onView: (id: string) => void;
  onBrowse: () => void;
  onAdd: () => void;
  /** How many catalogue listings are not in the rail. */
  catalogCount: number;
}) {
  const folded = useApp((s) => s.railFolded), setFolded = useApp((s) => s.setRailFolded);
  const groups = railGroups(items);
  const activeKind = items.find((l) => l.id === activeId)?.kind;
  const [open, setOpen] = useState<string>(() => (activeKind ? catOf(activeKind) : groups[0]?.id ?? 'more'));
  // A listing picked anywhere else (the catalogue, Ask, the 3D sheet) opens its own category.
  const [seen, setSeen] = useState(activeId);
  if (seen !== activeId) { setSeen(activeId); if (activeKind) setOpen(catOf(activeKind)); }
  // A category left empty (its only listing removed) falls back to the first one.
  const shown = open === 'more' ? undefined : groups.find((g) => g.id === open) ?? groups[0];
  const current = shown?.id ?? 'more';
  // On a phone the tabs scroll sideways: keep the open one in view.
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabs.current, on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !on) return;
    const r = row.getBoundingClientRect(), t = on.getBoundingClientRect();
    if (t.left < r.left || t.right > r.right) row.scrollTo({ left: row.scrollLeft + t.left - r.left - 8 });
  }, [current, folded]);

  return (
    <nav className="shelf" aria-label="Listings">
      <div className="shelf-top">
        <div className="shelf-tabs" role="group" aria-label="Categories" ref={tabs}>
          {groups.map((g) => (
            <button key={g.id} className="shelf-tab" aria-pressed={!folded && current === g.id} onClick={() => { setOpen(g.id); setFolded(false); }}>{g.label}</button>
          ))}
          <button className="shelf-tab" aria-pressed={!folded && current === 'more'} onClick={() => { setOpen('more'); setFolded(false); }}>More</button>
        </div>
        {/* Folds the row of items away (and back), so the 3D room gets the height. Remembered. */}
        <button className="shelf-fold" aria-expanded={!folded} aria-controls="shelf-row" onClick={() => setFolded(!folded)}
          aria-label={folded ? 'Show the listings' : 'Hide the listings'} title={folded ? 'Show the listings' : 'Hide the listings for a bigger room'}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 10 8 5.5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="shelf-fold-text" aria-hidden="true">{folded ? 'Show' : 'Hide'}</span>
        </button>
      </div>
      <div className="shelf-row" id="shelf-row" role="group" aria-label={shown?.label ?? 'More'} hidden={folded}>
        {current === 'more' ? (
          <>
            <button className="shelf-action" onClick={onBrowse}>
              <span className="shelf-pic pair" aria-hidden="true"><img src="thumbs/kind-wardrobe.webp" alt="" /><img src="thumbs/kind-sofa.webp" alt="" /></span>
              <span className="shelf-name">Browse {catalogCount} more</span>
              <span className="shelf-price">Lazada catalogue</span>
            </button>
            <button className="shelf-action" onClick={onAdd}>
              <span className="shelf-pic plus" aria-hidden="true">+</span>
              <span className="shelf-name">Add a listing</span>
              <span className="shelf-price">From any shop</span>
            </button>
            <a className="shelf-action" href="#/models">
              <span className="shelf-pic plus three" aria-hidden="true">3D</span>
              <span className="shelf-name">All 3D models</span>
              <span className="shelf-price">At true size</span>
            </a>
          </>
        ) : shown?.items.map((l) => (
          <Item key={l.id} l={l} active={l.id === activeId} kept={!!kept?.includes(l.id)} onPick={() => onPick(l.id === activeId ? null : l.id)} onView={() => onView(l.id)} />
        ))}
      </div>
    </nav>
  );
}
