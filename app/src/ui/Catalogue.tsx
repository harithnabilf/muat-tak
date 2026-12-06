// Browse the team's Lazada catalogue and see at a glance which items have a clear spot in your room. Each item
// is shown as a 3D picture in the same style as the listing rail (its stand-in at its own size and colour).
// The room check runs in a background worker, one listing at a time, so the sheet opens at once.
import { useEffect, useMemo, useState } from 'react';
import { CATALOG } from '../data/catalog';
import type { Room } from '../data/types';
import { useApp, useHasRoom, useRoom, useThresholds } from '../store';
import type { VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { Thumb } from './Thumb';
import type { FitMessage, FitRequest } from './catalogueFit.worker';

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

export function Catalogue({ onClose }: { onClose: () => void }) {
  const room = useRoom(), hasRoom = useHasRoom(), thresholds = useThresholds();
  const setListing = useApp((s) => s.setListing);
  const [group, setGroup] = useState('all');
  // Answers belong to the room they were worked out for; a changed room starts again from nothing.
  const [res, setRes] = useState<{ room: Room | null; fits: Record<string, VerdictState | null> }>({ room: null, fits: {} });
  const fits = res.room === room ? res.fits : {};

  useEffect(() => {
    const w = new Worker(new URL('./catalogueFit.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<FitMessage>) => setRes((r) => (r.room === room ? { room, fits: { ...r.fits, [e.data.id]: e.data.fit } } : { room, fits: { [e.data.id]: e.data.fit } }));
    w.postMessage({ room, thresholds } satisfies FitRequest);
    return () => w.terminate();
  }, [room, thresholds]);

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
            <div className="small muted">{CATALOG.length} popular listings. Sizes are as listed: check before you buy.</div>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <div className="cat-filter" role="tablist" aria-label="Type">
          {GROUPS.filter((g) => counts[g.key] > 0).map((g) => (
            <button key={g.key} role="tab" aria-selected={group === g.key} className="pill" onClick={() => setGroup(g.key)}>{g.label} <span className="muted">{counts[g.key]}</span></button>
          ))}
        </div>
        <div className="small muted" style={{ margin: '2px 0 8px' }}>
          {hasRoom ? 'Checked against your room.' : <>Checked against the example room. <a href="#/room" onClick={onClose}>Create your room</a> for a real check.</>}
        </div>
        <ul className="cat-list cat-grid">
          {shown.map((l) => {
            const a = l.assembled, f = fits[l.id];
            const size = [a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
            return (
              <li key={l.id}>
                <button className="cat-card" onClick={() => { setListing(l.id); onClose(); }}>
                  <span className="cat-pic" aria-hidden="true"><Thumb l={l} size={128} /></span>
                  <span className="t1">{l.titleEn}</span>
                  <span className="t2"><strong>{l.price.value === null ? 'Price unknown' : fmtRM(l.price.value)}</strong> · {size} cm</span>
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
