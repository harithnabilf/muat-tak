// A listing in 3D, in one style wherever it is opened: in the catalogue, and in the sheet the listing rail opens
// when you tap an item's picture. The item turns at its true size (Viewer); under it come its price and size,
// whether it has a clear spot in your room, and the two ways on: the shop's page, or checking it in the room.
import { displayName } from '../data/names';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Listing, Room } from '../data/types';
import { useRoom, useThresholds } from '../store';
import type { VerdictState } from '../verdict';
import { StateBadge, fmtRM } from './bits';
import { Viewer } from './Models';
import { Thumb } from './Thumb';
import type { FitMessage, FitRequest } from './catalogueFit.worker';

export const shopName = (l: Listing) => (l.platform === 'ikea' ? 'IKEA' : l.platform[0].toUpperCase() + l.platform.slice(1));
export const priceText = (l: Listing) => (l.price.value === null ? 'Price unknown' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value));
export const sizeText = (l: Listing) => [l.assembled.l.value, l.assembled.w.value, l.assembled.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ');
/** Only a listing that states its width and depth can be drawn at its true size. */
export const has3D = (l: Listing) => l.assembled.l.value !== null && l.assembled.w.value !== null;

const FIT_WORDS: Record<VerdictState, string> = {
  yes: 'Has a clear spot',
  handling: 'Fits, with handling',
  close: 'Tight',
  no: 'No clear spot',
  unknown: "Can't tell yet",
};

/** Whether a listing has a clear spot in the room: undefined while it is being worked out. */
export function FitBadge({ fit }: { fit: VerdictState | null | undefined }) {
  return fit === undefined ? <span className="small muted">Checking…</span> : fit === null ? <StateBadge state="unknown" text="Size unknown" /> : <StateBadge state={fit} text={FIT_WORDS[fit]} />;
}

/** Checks one listing against the room in a background worker, so the 3D view never waits for it. */
export function useFit(l: Listing): VerdictState | null | undefined {
  const room = useRoom(), thresholds = useThresholds();
  const [res, setRes] = useState<{ room: Room; id: string; fit: VerdictState | null } | null>(null);
  useEffect(() => {
    const w = new Worker(new URL('./catalogueFit.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<FitMessage>) => setRes({ room, id: e.data.id, fit: e.data.fit });
    w.postMessage({ room, thresholds, listings: [l] } satisfies FitRequest);
    return () => w.terminate();
  }, [l, room, thresholds]);
  return res && res.room === room && res.id === l.id ? res.fit : undefined;
}

/** The 3D view itself, with the price, size, fit and actions under it. */
export function Item3D({ l, fit, onPick, pickLabel = 'Check in my room' }: { l: Listing; fit: ReactNode; onPick: () => void; pickLabel?: string }) {
  return (
    <>
      <Viewer key={l.id} l={l} glb={l.model?.glb} />
      <div className="cat-3d-info">
        <div>
          <div className="t2"><strong>{priceText(l)}</strong> · {sizeText(l)} cm</div>
          <div className="cat-fit">{fit}</div>
        </div>
        <div className="cat-3d-actions">
          {l.url && <a className="btn" href={l.url} target="_blank" rel="noreferrer">Open on {shopName(l)} ↗</a>}
          <button className="btn primary" onClick={onPick}>{pickLabel}</button>
        </div>
      </div>
      <p className="footnote">Drag to turn it. Drawn from the listing's stated size: the outline box is the true size, and the room check uses the box.</p>
    </>
  );
}

export type ItemGroup = { id: string; label: string; items: Listing[] };

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={dir === 'left' ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The sheet the listing rail opens: one listing in 3D, the others in its section under it, and arrows (or the
 *  arrow keys) to step through the whole rail. Close leaves the room as it was; "Check in my room" picks it. */
export function ItemSheet({ groups, l, activeId, kept, onStep, onPick, onClose }: {
  groups: ItemGroup[];
  l: Listing;
  activeId: string | null;
  kept?: string[];
  onStep: (id: string) => void;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const all = groups.flatMap((g) => g.items);
  const group = groups.find((g) => g.items.some((x) => x.id === l.id));
  const at = all.findIndex((x) => x.id === l.id);
  // Only listings with a stated size have a 3D view, so stepping skips the others.
  const step = (dir: 1 | -1) => {
    for (let i = 1; i < all.length; i++) {
      const next = all[(at + dir * i + all.length) % all.length];
      if (has3D(next)) return next;
    }
    return null;
  };
  const prev = step(-1), next = step(1);
  const isKept = !!kept?.includes(l.id);
  const fit = useFit(l);

  // The sheet takes the focus while it is open and gives it back to what had it (the rail's picture) after.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, []);
  const keys = useRef({ prev, next, onStep, onClose });
  keys.current = { prev, next, onStep, onClose };
  useEffect(() => {
    // Escape closes; ← and → step, unless the 3D view has the focus (there they turn the model).
    const k = (e: KeyboardEvent) => {
      const c = keys.current;
      if (e.key === 'Escape') c.onClose();
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.defaultPrevented && !(e.target as HTMLElement | null)?.closest?.('.viewer')) {
        const to = e.key === 'ArrowLeft' ? c.prev : c.next;
        if (to) { e.preventDefault(); c.onStep(to.id); }
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet item-sheet" role="dialog" aria-modal="true" aria-labelledby="item-sheet-title" tabIndex={-1} ref={box}>
        <div className="item-sheet-head">
          <div className="item-sheet-name">
            <div className="item-sheet-eyebrow">{shopName(l)}{group ? ` · ${group.label}` : ''}</div>
            <h2 id="item-sheet-title">{displayName(l)}</h2>
          </div>
          <div className="item-sheet-nav">
            <button className="icon-btn" disabled={!prev} onClick={() => prev && onStep(prev.id)} aria-label={prev ? `Previous: ${displayName(prev)}` : 'Previous'} title="Previous (←)"><Chevron dir="left" /></button>
            <button className="icon-btn" disabled={!next} onClick={() => next && onStep(next.id)} aria-label={next ? `Next: ${displayName(next)}` : 'Next'} title="Next (→)"><Chevron dir="right" /></button>
            <button className="btn" onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="cat-3d">
          <Item3D
            l={l}
            fit={isKept ? <span className="keep-state small"><span aria-hidden="true">✓</span> In your room</span> : <FitBadge fit={fit} />}
            pickLabel={l.id === activeId ? 'See it in my room' : 'Check in my room'}
            onPick={() => onPick(l.id)}
          />
          {group && group.items.length > 1 && (
            <div className="item-sheet-more">
              <h3>{group.label} <span>{group.items.length}</span></h3>
              <div className="item-sheet-row">
                {group.items.map((x) => (
                  <button key={x.id} className="item-sheet-pick" aria-pressed={x.id === l.id} disabled={!has3D(x)} onClick={() => onStep(x.id)} title={displayName(x)}>
                    <Thumb l={x} size={56} />
                    <span>{displayName(x)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
