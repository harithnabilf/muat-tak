// Tools for the room as a whole: keeping several listings in it at once, taking furniture out, arranging every
// piece for the household's needs with one press, and undoing the last of those.
import { useEffect, useRef, useState } from 'react';
import type { Listing, Room } from '../data/types';
import type { ArrangePiece, Needs } from '../muat/arrange';
import { allListings, listingOfPiece, roomKey, useApp, type FixedMove, type Pos } from '../store';
import { fmtRM } from './bits';
import { Thumb } from './Thumb';
import type { ArrangeReply, ArrangeRequest } from './arrange.worker';

const NO_IDS: string[] = [];
const useKept = () => useApp((s) => s.inRoom[roomKey(s)] ?? NO_IDS);

/** The listing's price in ringgit (a Taobao price at its stated rate), or null when it isn't known. */
function priceRM(l: Listing): number | null {
  if (l.price.value === null) return null;
  if (l.currency === 'MYR') return l.price.value;
  return l.fxRate ? l.price.value * l.fxRate.rate : null;
}

const PlusIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);

/** Under the listing: keep it in the room, so the next listing is checked with this one standing there.
 *  `stage`: the same button in the bar over the 3D room, where the eye already is. */
export function KeepButton({ listing, at, stage }: { listing: Listing; at: Pos | null; stage?: boolean }) {
  const kept = useKept().includes(listing.id);
  const keep = useApp((s) => s.keepInRoom), takeOut = useApp((s) => s.takeOutOfRoom);
  if (!at) return null;
  if (stage) {
    return kept
      ? <span className="stage-kept" role="status"><span aria-hidden="true">✓</span> In your room</span>
      : <button className="btn primary stage-keep" onClick={() => keep(listing.id, at)} title="Keep it in the room, then pick more listings to see them together"><PlusIcon /> Add to room</button>;
  }
  if (kept) {
    return (
      <div className="keep-row">
        <span className="keep-state" role="status"><span aria-hidden="true">✓</span> In your room</span>
        <span className="small muted">Pick another listing to check it beside this one.</span>
        <button className="link small" onClick={() => takeOut(listing.id)}>Take out</button>
      </div>
    );
  }
  return (
    <div className="keep-row">
      <button className="btn primary keep-btn" onClick={() => keep(listing.id, at)}><PlusIcon /> Add to room</button>
      <span className="small muted">Keep it here, then pick more listings to see them together.</span>
    </div>
  );
}

/** Every listing kept in the room: tap one to look at it, × to take it out. With what they cost together. */
export function InRoomCard({ activeId }: { activeId: string }) {
  const ids = useKept(), extra = useApp((s) => s.extraListings);
  const setListing = useApp((s) => s.setListing), takeOut = useApp((s) => s.takeOutOfRoom);
  const all = allListings(extra);
  const list = ids.map((id) => all.find((l) => l.id === id)).filter((l): l is Listing => !!l);
  if (!list.length) return null;
  const prices = list.map(priceRM);
  const sum = prices.reduce<number>((a, p) => a + (p ?? 0), 0), unknown = prices.some((p) => p === null);
  return (
    <section className="panel in-room" aria-labelledby="in-room-h">
      <div className="row between">
        <h2 id="in-room-h">In this room <span className="in-room-n">{list.length}</span></h2>
        <span className="in-room-total">{fmtRM(Math.round(sum))}{unknown ? '+' : ''}</span>
      </div>
      <ul className="in-room-list">
        {list.map((l) => (
          <li key={l.id} className={l.id === activeId ? 'on' : ''}>
            <button className="in-room-pick" onClick={() => setListing(l.id)} aria-current={l.id === activeId ? 'true' : undefined}>
              <span className="thumb" aria-hidden="true"><Thumb l={l} size={40} /></span>
              <span className="in-room-name">{l.titleEn}</span>
              <span className="in-room-price">{priceRM(l) === null ? '—' : fmtRM(Math.round(priceRM(l)!))}</span>
            </button>
            <button className="icon-btn" onClick={() => takeOut(l.id)} aria-label={`Take ${l.titleEn} out of the room`} title="Take out of the room">×</button>
          </li>
        ))}
      </ul>
      <p className="footnote">Items only, before delivery. Each is checked as furniture when you look at another.</p>
    </section>
  );
}

/** Runs the arranging in a background worker and puts every piece where it says, as one step to undo. */
export function useArrange() {
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | null>(null);
  const applyLayout = useApp((s) => s.applyLayout), notify = useApp((s) => s.notify);
  useEffect(() => () => worker.current?.terminate(), []);
  const run = (room: Room, pieces: ArrangePiece[], needs: Needs, label: string, extraNotes: string[] = []) => {
    worker.current?.terminate();
    const w = new Worker(new URL('./arrange.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    setBusy(true);
    const done = () => { w.terminate(); if (worker.current === w) worker.current = null; setBusy(false); };
    w.onmessage = (e: MessageEvent<ArrangeReply>) => {
      const fixed: Record<string, FixedMove> = {}, listings: Record<string, Pos> = {};
      for (const [id, m] of Object.entries(e.data.moves)) {
        const lid = listingOfPiece(id);
        if (lid) listings[lid] = m; else fixed[id] = m;
      }
      applyLayout(fixed, listings, label, [...e.data.notes, ...extraNotes]);
      done();
    };
    w.onerror = () => { done(); notify("Couldn't arrange the room", ['Something went wrong while arranging. Nothing was moved.']); };
    w.postMessage({ room, pieces, needs } satisfies ArrangeRequest);
  };
  return { busy, run };
}

export function ArrangeButton({ busy, anyNeed, onClick }: { busy: boolean; anyNeed: boolean; onClick: () => void }) {
  return (
    <button className="btn primary arrange-btn" onClick={onClick} disabled={busy} aria-busy={busy}
      title={anyNeed ? 'Arrange all the furniture for the needs switched on' : 'Arrange all the furniture for clear walkways (switch on a need first to arrange for it)'}>
      {busy ? <><span className="arrange-spin" aria-hidden="true" /> Arranging…</> : <><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9zM18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" /></svg> Arrange<span className="arrange-long"> for my needs</span></>}
    </button>
  );
}

/** What the last remove or arrange did, with Undo. Closes itself after a while; dragging a piece closes it too. */
export function RoomToast() {
  const undo = useApp((s) => s.undo), undoLast = useApp((s) => s.undoLast), clear = useApp((s) => s.clearUndo);
  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(clear, undo.notes?.length ? 20000 : 9000);
    return () => window.clearTimeout(t);
  }, [undo, clear]);
  if (!undo) return null;
  return (
    <div className="room-toast" role="status" aria-live="polite">
      <div className="room-toast-head">
        <strong>{undo.label}</strong>
        {undo.snap && <button className="btn small-btn" onClick={undoLast}>Undo</button>}
        <button className="icon-btn" onClick={clear} aria-label="Close">×</button>
      </div>
      {undo.notes && undo.notes.length > 0 && <ul>{undo.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
    </div>
  );
}
