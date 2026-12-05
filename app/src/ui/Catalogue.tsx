// Browse the team's Lazada catalogue and see at a glance which items have a clear spot in your room.
// The room check runs one listing at a time in the background so the sheet opens at once.
import { useEffect, useMemo, useState } from 'react';
import { CATALOG } from '../data/catalog';
import type { Listing } from '../data/types';
import { findBestSpot } from '../muat/roomChecks';
import { useApp, useHasRoom, useRoom } from '../store';
import type { VerdictState } from '../verdict';
import { KindIcon, StateBadge, fmtRM } from './bits';
import { itemOf } from './Workspace';

const GROUPS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'sofa', label: 'Sofas' },
  { key: 'wardrobe', label: 'Wardrobes' },
  { key: 'desk', label: 'Desks' },
  { key: 'mattress', label: 'Mattresses' },
  { key: 'bed frame', label: 'Bed frames' },
  { key: 'bookshelf', label: 'Shelves' },
  { key: 'chest of drawers', label: 'Drawers' },
  { key: 'chair', label: 'Chairs' },
  { key: 'tv cabinet', label: 'TV cabinets' },
];

const FIT_WORDS: Record<VerdictState, string> = {
  yes: 'Has a clear spot',
  handling: 'Fits, with handling',
  close: 'Tight',
  no: 'No clear spot',
  unknown: "Can't tell yet",
};

/** The best wall spot's verdict, or null when the size isn't known. No spot at all is 'no'. */
function quickFit(l: Listing, room: ReturnType<typeof useRoom>): VerdictState | null {
  const base = itemOf(l);
  if (!base) return null;
  const best = findBestSpot(room, base, 20);
  return best ? best.result.state : 'no';
}

export function Catalogue({ onClose }: { onClose: () => void }) {
  const room = useRoom(), hasRoom = useHasRoom();
  const setListing = useApp((s) => s.setListing);
  const [group, setGroup] = useState('all');
  const [fits, setFits] = useState<Record<string, VerdictState | null>>({});

  // Check every listing against the room, a few at a time, without freezing the page.
  useEffect(() => {
    let i = 0, alive = true;
    setFits({});
    const step = () => {
      if (!alive) return;
      const batch: Record<string, VerdictState | null> = {};
      const end = Math.min(CATALOG.length, i + 3);
      for (; i < end; i++) batch[CATALOG[i].id] = quickFit(CATALOG[i], room);
      setFits((f) => ({ ...f, ...batch }));
      if (i < CATALOG.length) setTimeout(step, 0);
    };
    const t = setTimeout(step, 30);
    return () => { alive = false; clearTimeout(t); };
  }, [room]);

  const shown = useMemo(() => CATALOG.filter((l) => group === 'all' || l.catalogue === group), [group]);
  const counts = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g.key, CATALOG.filter((l) => g.key === 'all' || l.catalogue === g.key).length])), []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet catalogue" role="dialog" aria-modal="true" aria-labelledby="cat-title">
        <div className="row between">
          <div>
            <h2 id="cat-title" style={{ margin: 0 }}>Lazada catalogue</h2>
            <div className="small muted">{CATALOG.length} well-selling listings, read 5 Dec 2026. Sizes were read by AI from each listing: check them before you buy.</div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <div className="cat-filter" role="tablist" aria-label="Type">
          {GROUPS.filter((g) => counts[g.key] > 0).map((g) => (
            <button key={g.key} role="tab" aria-selected={group === g.key} className="pill" onClick={() => setGroup(g.key)}>{g.label} <span className="muted">{counts[g.key]}</span></button>
          ))}
        </div>
        <div className="small muted" style={{ margin: '2px 0 8px' }}>
          {hasRoom ? 'Checked against your room: the best spot against a wall, at its stated size.' : <>Checked against the example room. <a href="#/room" onClick={onClose}>Create your room</a> for a real check.</>}
        </div>
        <ul className="cat-list">
          {shown.map((l) => {
            const a = l.assembled, f = fits[l.id];
            const size = [a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
            return (
              <li key={l.id}>
                <button className="cat-row" onClick={() => { setListing(l.id); onClose(); }}>
                  <span className="thumb" aria-hidden="true"><KindIcon kind={l.kind} /></span>
                  <span className="cat-main">
                    <span className="t1">{l.titleEn}</span>
                    <span className="t2">{l.price.value === null ? 'price unknown' : fmtRM(l.price.value)} · {size} cm</span>
                  </span>
                  <span className="cat-fit">
                    {f === undefined ? <span className="small muted">Checking…</span> : f === null ? <StateBadge state="unknown" text="Size unknown" /> : <StateBadge state={f} text={FIT_WORDS[f]} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
