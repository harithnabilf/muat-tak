// Browse the team's Lazada catalogue and see at a glance which items have a clear spot in your room. Each item
// is shown as a 3D picture in the same style as the listing rail (its stand-in at its own size and colour).
// The room check runs in a background worker, one listing at a time, so the sheet opens at once.
// Tapping a picture opens the item in 3D, at its true size, to turn round before checking it in the room.
import { useEffect, useMemo, useState } from 'react';
import { CATALOG } from '../data/catalog';
import type { Listing, Room } from '../data/types';
import { useApp, useHasRoom, useRoom, useThresholds } from '../store';
import type { VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { Viewer } from './Models';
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
  // The listing open in 3D, if any: it takes the place of the grid until Back.
  const [viewing, setViewing] = useState<(typeof CATALOG)[number] | null>(null);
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
    // Escape steps back from the 3D view first, then closes the sheet.
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (viewing) setViewing(null); else onClose(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose, viewing]);
  const pick = (l: Listing) => { setListing(l.id); onClose(); };
  const sizeOf = (l: Listing) => [l.assembled.l.value, l.assembled.w.value, l.assembled.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
  const fitBadge = (f: VerdictState | null | undefined) => (f === undefined ? <span className="small muted">Checking…</span> : f === null ? <StateBadge state="unknown" text="Size unknown" /> : <StateBadge state={f} text={FIT_WORDS[f]} />);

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
        {viewing ? (
          <div className="cat-3d">
            <button className="link cat-back" onClick={() => setViewing(null)}>← All listings</button>
            <h3 className="cat-3d-title">{viewing.titleEn}</h3>
            <Viewer key={viewing.id} l={viewing} glb={viewing.model?.glb} />
            <div className="cat-3d-info">
              <div>
                <div className="t2"><strong>{viewing.price.value === null ? 'Price unknown' : fmtRM(viewing.price.value)}</strong> · {sizeOf(viewing)} cm</div>
                <div className="cat-fit">{fitBadge(fits[viewing.id])}</div>
              </div>
              <div className="cat-3d-actions">
                <a className="btn" href={viewing.url} target="_blank" rel="noreferrer">Open on Lazada ↗</a>
                <button className="btn primary" onClick={() => pick(viewing)}>Check in my room</button>
              </div>
            </div>
            <p className="footnote">Drag to turn it. Drawn from the listing's stated size: the outline box is the true size, and the room check uses the box.</p>
          </div>
        ) : (
          <>
            <div className="cat-filter" role="tablist" aria-label="Type">
              {GROUPS.filter((g) => counts[g.key] > 0).map((g) => (
                <button key={g.key} role="tab" aria-selected={group === g.key} className="pill" onClick={() => setGroup(g.key)}>{g.label} <span className="muted">{counts[g.key]}</span></button>
              ))}
            </div>
            <div className="small muted" style={{ margin: '2px 0 8px' }}>
              {hasRoom ? 'Checked against your room.' : <>Checked against the example room. <a href="#/room" onClick={onClose}>Create your room</a> for a real check.</>}
              {' '}Tap a picture to see it in 3D.
            </div>
            <ul className="cat-list cat-grid">
              {shown.map((l) => (
                <li key={l.id}>
                  <div className="cat-card">
                    <button className="cat-pic" onClick={() => setViewing(l)} aria-label={`See ${l.titleEn} in 3D`}>
                      <Thumb l={l} size={128} />
                      <span className="cat-3d-chip" aria-hidden="true">3D</span>
                    </button>
                    <button className="cat-pick" onClick={() => pick(l)}>
                      <span className="t1">{l.titleEn}</span>
                      <span className="t2"><strong>{l.price.value === null ? 'Price unknown' : fmtRM(l.price.value)}</strong> · {sizeOf(l)} cm</span>
                      <span className="cat-fit">{fitBadge(fits[l.id])}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
