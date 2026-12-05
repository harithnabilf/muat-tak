// Ask Gemini: say what you need in your own words (any language) and Gemini recommends listings from the
// app's own list. Under each pick, the price, size and room check come from the listing and the room, not
// from Gemini; only the one-line reason is Gemini's. The conversation stays while the page is open.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import type { ChatListing, ChatOutput, ChatTurn } from '../../server/chat';
import type { Listing, Room } from '../data/types';
import { allListings, useApp, useHasRoom, useRoom } from '../store';
import { KindIcon, StateBadge, fmtRM } from '../ui/bits';
import type { VerdictState } from '../verdict';
import { askGemini, ChatError } from './api';
import type { FitAnswer, FitRequest } from './fit.worker';
import { chatListings, chatRoom, type Fit, modelName, overBudget } from './rows';
import './ask.css';

type Msg =
  | { role: 'user'; text: string }
  | ({ role: 'assistant' } & Pick<ChatOutput, 'reply' | 'picks' | 'budgetRM' | 'model'>)
  | { role: 'error'; text: string; retry: boolean };

/** Kept while the page is open, so closing the sheet to look at a pick doesn't lose the conversation. */
const useChat = create<{ msgs: Msg[]; set: (m: Msg[]) => void }>()((set) => ({ msgs: [], set: (msgs) => set({ msgs }) }));

/** The last room check, kept while the page is open so reopening the sheet doesn't check every listing again. */
let lastFits: { room: Room; listings: Listing[]; fits: Record<string, Fit> } | null = null;

/** Every listing Gemini can choose from: the same array for the same added listings, so the kept check matches. */
let lastList: { extra: Listing[]; all: Listing[] } | null = null;
function listingsFor(extra: Listing[]): Listing[] {
  if (lastList?.extra !== extra) lastList = { extra, all: allListings(extra) };
  return lastList.all;
}

/** Turns sent with each question (the server keeps the same number: server/chat.ts MAX_TURNS). */
const MAX_TURNS = 16;

const EXAMPLES = [
  'A wardrobe under RM300 for my small room',
  'A grey sofa for 3 that isn’t too deep',
  'Meja belajar murah yang muat bilik saya',
  'I’m on the 4th floor with no lift',
];

// The catalogue sheet's words: they hold for the example room as well as the person's own.
const FIT_WORDS: Record<VerdictState, string> = { yes: 'Has a clear spot', handling: 'Fits, with handling', close: 'Tight', no: 'No clear spot', unknown: 'Can’t tell yet' };

export function SparkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
      <path d="M10 2.5c.5 3.6 1.9 5 5.5 5.5-3.6.5-5 1.9-5.5 5.5-.5-3.6-1.9-5-5.5-5.5 3.6-.5 5-1.9 5.5-5.5zM15.5 12.5c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z" fill="currentColor" />
    </svg>
  );
}

function sizeText(l: Listing) {
  const a = l.assembled;
  return [a.l.value, a.w.value, a.h.value].map((x) => (x === null ? '?' : Math.round(x))).join(' × ') + ' cm';
}

function PickCard({ listing, row, why, fit, budget, best, onOpen }: {
  listing: Listing; row: ChatListing | undefined; why: string; fit: Fit | undefined; budget: number | null; best: boolean; onOpen: () => void;
}) {
  const over = overBudget(row, budget);
  const price = listing.price.value === null ? 'Price not stated' : listing.currency === 'CNY' ? `¥${listing.price.value}` : fmtRM(listing.price.value);
  return (
    <li className={`ask-pick${best ? ' best' : ''}`}>
      {best && <div className="ask-pick-tag">Best match</div>}
      <div className="ask-pick-main">
        <span className="thumb" aria-hidden="true"><KindIcon kind={listing.kind} /></span>
        <div className="ask-pick-text">
          <div className="t1">{listing.titleEn}</div>
          <div className="t2">{price} · {sizeText(listing)}</div>
          <div className="ask-pick-badges">
            {fit === undefined ? <span className="small muted">Checking…</span> : fit === null ? <StateBadge state="unknown" text="Size not stated" /> : <StateBadge state={fit} text={FIT_WORDS[fit]} />}
            {over && budget !== null && <StateBadge state="no" text={over === 'price' ? `Over your ${fmtRM(budget)}` : `Over ${fmtRM(budget)} delivered`} />}
          </div>
        </div>
      </div>
      {why && <p className="ask-why">{why}</p>}
      <button className={`btn${best ? ' primary' : ''} ask-open`} onClick={onOpen}>See it in your room</button>
    </li>
  );
}

export function AskGemini({ onClose, onBrowse }: { onClose: () => void; /** Opens the catalogue instead (when Gemini can't answer). */ onBrowse?: () => void }) {
  const room = useRoom(), hasRoom = useHasRoom();
  const extra = useApp((s) => s.extraListings), setListing = useApp((s) => s.setListing), setView = useApp((s) => s.setView);
  const includeAssembly = useApp((s) => s.includeAssembly), ikeaZone = useApp((s) => s.ikeaZone);
  const listings = listingsFor(extra);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const { msgs, set: setMsgs } = useChat();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<null | 'checking' | 'asking'>(null);
  const [fits, setFits] = useState<{ room: Room; listings: Listing[]; fits: Record<string, Fit> } | null>(lastFits);
  const fitsNow = fits && fits.room === room && fits.listings === listings ? fits.fits : null;
  const waiters = useRef<((f: Record<string, Fit>) => void)[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // The room check for every listing, worked out once per room (Gemini needs the whole table to choose),
  // split over a few workers so it is ready by the time a question is typed.
  useEffect(() => {
    if (lastFits && lastFits.room === room && lastFits.listings === listings) return;
    const n = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1, listings.length));
    const workers: Worker[] = [];
    const got: Record<string, Fit> = {};
    let left = n;
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./fit.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<FitAnswer>) => {
        Object.assign(got, e.data.fits);
        w.terminate();
        if (--left) return;
        lastFits = { room, listings, fits: got };
        setFits(lastFits);
        for (const ok of waiters.current.splice(0)) ok(got);
      };
      w.postMessage({ room, listings: listings.filter((_, j) => j % n === i) } satisfies FitRequest);
      workers.push(w);
    }
    return () => workers.forEach((w) => w.terminate());
  }, [room, listings]);
  const fitsReady = useCallback(() => (fitsNow ? Promise.resolve(fitsNow) : new Promise<Record<string, Fit>>((ok) => waiters.current.push(ok))), [fitsNow]);

  const rows = useMemo(() => (fitsNow ? new Map(chatListings(listings, fitsNow, room, { includeAssembly, ikeaZone }).map((r) => [r.id, r])) : null), [fitsNow, listings, room, includeAssembly, ikeaZone]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs.length, busy]);

  /** Ask about the conversation as it stands (its last message is the person's). */
  const run = async (conv: Msg[]) => {
    setMsgs(conv);
    try {
      if (!fitsNow) setBusy('checking');
      const f = await fitsReady();
      setBusy('asking');
      const table = chatListings(listings, f, room, { includeAssembly, ikeaZone });
      const turns: ChatTurn[] = [];
      for (const m of conv) {
        if (m.role === 'user') turns.push({ role: 'user', text: m.text });
        else if (m.role === 'assistant') turns.push({ role: 'assistant', text: m.reply, picks: m.picks.map((p) => p.id) });
      }
      const out = await askGemini({ messages: turns.slice(-MAX_TURNS), listings: table, room: chatRoom(room, hasRoom) });
      setMsgs([...conv, { role: 'assistant', reply: out.reply, picks: out.picks, budgetRM: out.budgetRM, model: out.model }]);
    } catch (e) {
      const err = e instanceof ChatError ? e : new ChatError('Something went wrong asking Gemini.', true);
      setMsgs([...conv, { role: 'error', text: err.message, retry: err.retry }]);
    } finally {
      setBusy(null);
      inputRef.current?.focus();
    }
  };

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setDraft('');
    run([...msgs.filter((m) => m.role !== 'error'), { role: 'user', text: t }]);
  };
  // Ask the last question again: drops the answer (or the error) after it.
  const retry = () => {
    const i = msgs.map((m) => m.role).lastIndexOf('user');
    if (i >= 0 && !busy) run(msgs.slice(0, i + 1));
  };
  const open = (id: string) => { setListing(id); setView('muat'); onClose(); };
  const lastAssistant = msgs.map((m) => m.role).lastIndexOf('assistant');
  const count = listings.length;

  return (
    <div className="sheet-backdrop ask-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet ask" role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <header className="ask-head">
          <div>
            <h2 id="ask-title"><SparkIcon size={18} /> Ask Gemini</h2>
            <p className="small muted">Say what you need. Gemini picks from the {count} listings here.</p>
          </div>
          <div className="ask-head-btns">
            {msgs.length > 0 && <button className="btn" onClick={() => { setMsgs([]); setDraft(''); inputRef.current?.focus(); }} disabled={!!busy}>Start over</button>}
            <button className="btn" onClick={onClose}>Close</button>
          </div>
        </header>

        <div className="ask-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
          {msgs.length === 0 && (
            <div className="ask-empty">
              <p>Tell Gemini what you’re looking for: the type of furniture, your budget, the look, your stairs. Any language.</p>
              <div className="ask-examples" role="group" aria-label="Examples">
                {EXAMPLES.map((x) => <button key={x} className="pill" onClick={() => send(x)}>{x}</button>)}
              </div>
              <p className="small muted">{hasRoom ? 'Each pick is checked against your room.' : <>Picks are checked against the example room. <a href="#/room" onClick={onClose}>Create your room</a> for a real check.</>}</p>
            </div>
          )}
          {msgs.map((m, i) => {
            if (m.role === 'user') return <div key={i} className="ask-msg user"><div className="bubble">{m.text}</div></div>;
            if (m.role === 'error') return (
              <div key={i} className="ask-msg error">
                <p>{m.text}</p>
                <div className="row">
                  {m.retry && <button className="btn small-btn" onClick={retry}>Try again</button>}
                  {!m.retry && onBrowse && <button className="btn small-btn" onClick={onBrowse}>Browse the catalogue</button>}
                </div>
              </div>
            );
            const picks = m.picks.filter((p) => byId.has(p.id));
            return (
              <div key={i} className="ask-msg assistant">
                <div className="ask-who"><SparkIcon /> <span title={m.model}>{modelName(m.model)}</span></div>
                {m.reply && <p className="ask-reply">{m.reply}</p>}
                {picks.length > 0 && (
                  <ul className="ask-picks">
                    {picks.map((p, j) => (
                      <PickCard key={p.id} listing={byId.get(p.id)!} row={rows?.get(p.id)} why={p.why} fit={fitsNow?.[p.id]} budget={m.budgetRM} best={j === 0} onOpen={() => open(p.id)} />
                    ))}
                  </ul>
                )}
                {i === lastAssistant && (
                  <div className="ask-after">
                    <button className="linkbtn" onClick={retry} disabled={!!busy}>Ask again</button>
                    {picks.length > 0 && <span className="small muted">Prices and sizes are from each listing. Check them before you buy.</span>}
                  </div>
                )}
              </div>
            );
          })}
          {busy && (
            <div className="ask-msg assistant pending" aria-label="Waiting for Gemini">
              <div className="ask-who"><SparkIcon /> Gemini</div>
              <p className="ask-reply muted"><span className="ask-dots" aria-hidden="true"><i /><i /><i /></span>{busy === 'checking' ? `Checking ${count} listings against your room…` : `Choosing from ${count} listings…`}</p>
            </div>
          )}
        </div>

        <form className="ask-compose" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
          <div className="ask-field">
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              maxLength={600}
              placeholder={msgs.length ? 'Ask a follow-up, e.g. “anything cheaper?”' : 'e.g. a study desk under RM200'}
              aria-label="What do you need?"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter is a new line; never while an input method is still composing (Chinese, Malay jawi).
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); }
              }}
            />
            <button type="submit" className="ask-send" disabled={!draft.trim() || !!busy} aria-label="Send">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 16V4M5 9l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <p className="ask-privacy">Sent to Google Gemini: what you type, your room’s size and floor, and the list of listings. Gemini can get things wrong.</p>
        </form>
      </div>
    </div>
  );
}
