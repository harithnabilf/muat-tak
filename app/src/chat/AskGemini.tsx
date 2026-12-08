// Ask Gemini: say what you need in your own words (English, Malay or Chinese) and Gemini recommends listings
// from the app's own list. Under each pick, the price, size and room check come from the listing and the room,
// not from Gemini; only the one-line reason is Gemini's. The conversation, and a question still being answered,
// live in a store outside the sheet, so closing the sheet to look at a pick loses nothing.
import { displayName } from '../data/names';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { create } from 'zustand';
import type { ChatListing, ChatOutput, ChatTurn } from '../../server/chat';
import type { Listing } from '../data/types';
import { allListings, useApp, useHasRoom, useRoom, useThresholds } from '../store';
import { StateBadge, fmtRM } from '../ui/bits';
import { Thumb } from '../ui/Thumb';
import type { VerdictState } from '../verdict';
import { askGemini, type ChatAction, ChatError } from './api';
import { knownFits, roomFits } from './fits';
import { chatListings, chatRoom, type Fit, overBudget } from './rows';
import { SAVED_ANSWERS } from './saved';
import './ask.css';

type Msg =
  | { role: 'user'; text: string }
  | ({ role: 'assistant' } & Pick<ChatOutput, 'reply' | 'picks' | 'budgetRM' | 'model'>)
  | { role: 'error'; text: string; action: ChatAction };

/** The conversation and the question being answered (if any). `pending.id` lets a late answer to a question
 * that was replaced (Start over) be ignored. */
const useChat = create<{ msgs: Msg[]; pending: { id: number; phase: 'checking' | 'asking' } | null }>()(() => ({ msgs: [], pending: null }));
let lastRequest = 0;

/** Every listing Gemini can choose from: the same array for the same added listings, so the kept room check matches. */
let lastList: { extra: Listing[]; all: Listing[] } | null = null;
function listingsFor(extra: Listing[]): Listing[] {
  if (lastList?.extra !== extra) lastList = { extra, all: allListings(extra) };
  return lastList.all;
}

/** Turns sent with each question (the server keeps the same number: server/chat.ts MAX_TURNS). */
const MAX_TURNS = 16;

/** The suggested questions: each has a saved answer (./saved.ts), so a tap answers at once. */
const EXAMPLES = Object.keys(SAVED_ANSWERS);

// The catalogue sheet's words: they hold for the example room as well as the person's own.
const FIT_WORDS: Record<VerdictState, string> = { yes: 'Has a clear spot', handling: 'Fits, with handling', close: 'Tight', no: 'No clear spot', unknown: 'Can’t tell yet' };

/** The button under an error, by what it does; a question to put differently gets none. */
const ACTION_WORDS: Record<ChatAction, string | null> = { retry: 'Try again', restart: 'Start over', browse: 'Browse the catalogue', rephrase: null };

/** A pick's room check as shown: a result, still being worked out, or not worked out (a worker failed). */
type FitShown = Fit | 'pending' | 'unchecked';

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
  listing: Listing; row: ChatListing | undefined; why: string; fit: FitShown; budget: number | null; best: boolean; onOpen: () => void;
}) {
  const over = overBudget(row, budget);
  const price = listing.price.value === null ? 'Price not stated' : listing.currency === 'CNY' ? `¥${listing.price.value}` : fmtRM(listing.price.value);
  return (
    <li className={`ask-pick${best ? ' best' : ''}`}>
      {best && <div className="ask-pick-tag">Best match</div>}
      <div className="ask-pick-main">
        <span className="thumb pic" aria-hidden="true"><Thumb l={listing} size={56} /></span>
        <div className="ask-pick-text">
          <div className="t1">{displayName(listing)}</div>
          <div className="t2">{price} · {sizeText(listing)}</div>
          <div className="ask-pick-badges">
            {fit === 'pending' ? <span className="small muted">Checking…</span>
              : fit === 'unchecked' ? <StateBadge state="unknown" text="Not checked" />
              : fit === null ? <StateBadge state="unknown" text="Size not stated" />
              : <StateBadge state={fit} text={FIT_WORDS[fit]} />}
            {over && budget !== null && <StateBadge state="no" text={over === 'price' ? `Over your ${fmtRM(budget)}` : `Over ${fmtRM(budget)} delivered`} />}
          </div>
        </div>
      </div>
      {why && <p className="ask-why">{why}</p>}
      <button className="ask-open" onClick={onOpen}>See it in your room<Chevron /></button>
    </li>
  );
}

/** The small right-pointing chevron Apple puts after a link and at the end of a row. */
const Chevron = () => (
  <svg className="ask-chev" viewBox="0 0 8 14" width="7" height="12" aria-hidden="true"><path d="M1.5 1.5 6.5 7l-5 5.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** The questions to try, as a grouped list of rows (as Apple's Support pages list topics). */
function Questions({ onAsk }: { onAsk: (q: string) => void }) {
  return (
    <ul className="ask-list" aria-label="Questions to try">
      {EXAMPLES.map((x) => <li key={x}><button onClick={() => onAsk(x)}><span>{x}</span><Chevron /></button></li>)}
    </ul>
  );
}

const FOCUSABLE = 'button:not([disabled]), a[href], textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AskGemini({ onClose, onBrowse, live = true }: {
  onClose: () => void; /** Opens the catalogue instead (when Gemini can't answer). */ onBrowse?: () => void;
  /** False where no AI server answers (the public site since the hackathon): only the saved answers work. */ live?: boolean;
}) {
  const room = useRoom(), hasRoom = useHasRoom(), thresholds = useThresholds();
  const extra = useApp((s) => s.extraListings), setListing = useApp((s) => s.setListing), setView = useApp((s) => s.setView);
  const includeAssembly = useApp((s) => s.includeAssembly), ikeaZone = useApp((s) => s.ikeaZone);
  const listings = listingsFor(extra);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const msgs = useChat((s) => s.msgs), busy = useChat((s) => s.pending?.phase ?? null);
  const [draft, setDraft] = useState('');
  const sheetRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Start the room check as soon as the sheet opens, so it is usually done before a question is typed.
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const fitsNow = knownFits(room, listings, thresholds);
  useEffect(() => {
    let live = true;
    roomFits(room, listings, thresholds).then(() => live && rerender());
    return () => { live = false; };
  }, [room, listings, thresholds]);
  const rows = useMemo(() => (fitsNow ? new Map(chatListings(listings, fitsNow, room, { includeAssembly, ikeaZone }).map((r) => [r.id, r])) : null), [fitsNow, listings, room, includeAssembly, ikeaZone]);

  useEffect(() => {
    // Escape closes, but not while an input method is composing (there Escape cancels the composition).
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.isComposing) onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  useEffect(() => {
    // Focus the field on open (the sheet itself where there is none: no live AI); give focus back to whatever
    // opened the sheet when it closes.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (inputRef.current ?? sheetRef.current)?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);
  // A new question or answer: scroll to the question just asked, so its answer reads from the top (the saved
  // questions under it can wait below).
  useEffect(() => {
    const log = logRef.current, asked = log?.querySelectorAll<HTMLElement>('.ask-msg.user');
    const last = asked?.[asked.length - 1];
    if (log) log.scrollTo({ top: last ? last.offsetTop - 12 : 0, behavior: 'smooth' });
  }, [msgs.length, busy]);

  /** After an answer: back to the field; with no field (no live AI), to the answer's first "See it in your room"
   *  once it is drawn (the effect below), so a keyboard keeps its place in the sheet. */
  const focusAnswer = useRef(false);
  const refocus = () => { if (inputRef.current) inputRef.current.focus(); else focusAnswer.current = true; };
  useEffect(() => {
    if (!focusAnswer.current) return;
    focusAnswer.current = false;
    const sheet = sheetRef.current, answers = sheet?.querySelectorAll<HTMLElement>('.ask-msg.assistant, .ask-msg.error');
    (answers?.[answers.length - 1]?.querySelector<HTMLElement>('.ask-open, button') ?? sheet)?.focus({ preventScroll: true });
  }, [msgs]);
  /** Ask about the conversation as it stands (its last message is the person's). */
  const run = async (conv: Msg[], fresh = false) => {
    const id = ++lastRequest;
    // A suggested question, asked first: its saved answer, at once and with no network.
    const saved = !fresh && conv.length === 1 && conv[0].role === 'user' ? SAVED_ANSWERS[conv[0].text] : undefined;
    if (saved) { useChat.setState({ msgs: [...conv, { role: 'assistant', ...saved }], pending: null }); refocus(); return; }
    if (!live) {
      useChat.setState({ msgs: [...conv, { role: 'error', text: 'Typed questions need the live AI, which is off on this public site. Tap one of the questions above instead.', action: 'rephrase' }], pending: null });
      refocus();
      return;
    }
    const current = () => useChat.getState().pending?.id === id;
    const ready = knownFits(room, listings, thresholds);
    useChat.setState({ msgs: conv, pending: { id, phase: ready ? 'asking' : 'checking' } });
    try {
      const f = ready ?? (await roomFits(room, listings, thresholds));
      if (!current()) return;
      useChat.setState({ pending: { id, phase: 'asking' } });
      const turns: ChatTurn[] = [];
      for (const m of conv) {
        if (m.role === 'user') turns.push({ role: 'user', text: m.text });
        else if (m.role === 'assistant') turns.push({ role: 'assistant', text: m.reply, picks: m.picks.map((p) => p.id) });
      }
      const out = await askGemini({ messages: turns.slice(-MAX_TURNS), listings: chatListings(listings, f, room, { includeAssembly, ikeaZone }), room: chatRoom(room, hasRoom) }, fresh);
      if (!current()) return;
      useChat.setState({ msgs: [...conv, { role: 'assistant', reply: out.reply, picks: out.picks, budgetRM: out.budgetRM, model: out.model }], pending: null });
    } catch (e) {
      if (!current()) return;
      const err = e instanceof ChatError ? e : new ChatError('Something went wrong. Try asking again.', 'retry');
      useChat.setState({ msgs: [...conv, { role: 'error', text: err.message, action: err.action }], pending: null });
    }
    refocus();
  };

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setDraft('');
    if (!live && SAVED_ANSWERS[t]) { run([{ role: 'user', text: t }]); return; }
    run([...msgs.filter((m) => m.role !== 'error'), { role: 'user', text: t }]);
  };
  // Ask the last question again, dropping the answer (or error) after it. `fresh` asks Gemini anew rather than
  // reusing the saved answer to the same conversation.
  const again = (fresh: boolean) => {
    const i = msgs.map((m) => m.role).lastIndexOf('user');
    if (i >= 0 && !busy) run(msgs.slice(0, i + 1), fresh);
  };
  // Start over also drops a question still being answered: its answer, when it comes, is ignored.
  const startOver = () => { useChat.setState({ msgs: [], pending: null }); setDraft(''); (inputRef.current ?? sheetRef.current)?.focus(); };
  const open = (id: string) => { setListing(id); setView('muat'); onClose(); };
  // Keep Tab inside the sheet while it is open.
  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !sheetRef.current) return;
    const f = [...sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    // The sheet itself holds the focus where there is no field (no live AI): Tab goes on from it, never out.
    const atSheet = document.activeElement === sheetRef.current;
    if (e.shiftKey && (atSheet || document.activeElement === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (atSheet || document.activeElement === last)) { e.preventDefault(); first.focus(); }
  };
  const lastAssistant = msgs.map((m) => m.role).lastIndexOf('assistant');
  const count = listings.length;
  const act = (a: ChatAction) => (a === 'retry' ? again(false) : a === 'restart' ? startOver() : a === 'browse' ? onBrowse?.() : undefined);

  return (
    <div className="sheet-backdrop ask-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet ask${msgs.length || busy ? '' : ' fresh'}`} role="dialog" aria-modal="true" aria-labelledby="ask-title" ref={sheetRef} onKeyDown={trapTab} tabIndex={-1}>
        <header className={`ask-head${msgs.length || busy ? ' talking' : ''}`}>
          {(msgs.length > 0 || busy) && <button className="ask-start-over" onClick={startOver}>Start over</button>}
          <h2 id="ask-title" className={msgs.length || busy ? '' : 'vh'}>Ask Muat Tak?</h2>
          <button className="ask-close" onClick={onClose} aria-label="Close"><svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button>
        </header>

        <div className="ask-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
          {msgs.length === 0 && !busy && (
            <div className="ask-empty">
              <div className="ask-hero">
                <span className="ask-hero-mark" aria-hidden="true"><SparkIcon size={26} /></span>
                <p className="ask-hero-title" aria-hidden="true">Ask Muat Tak?</p>
                <p className="ask-hero-sub">Say what you need. It picks from the {count} listings here and checks each against {hasRoom ? 'your room' : 'the example room'}.</p>
              </div>
              {!live && <p className="ask-offline">The live AI is off on this public site. These show the answers it gave.</p>}
              <Questions onAsk={send} />
              {!hasRoom && <p className="ask-foot"><a href="#/room" onClick={onClose}>Create your room</a> to check picks against your own.</p>}
            </div>
          )}
          {msgs.map((m, i) => {
            if (m.role === 'user') return <div key={i} className="ask-msg user"><div className="bubble">{m.text}</div></div>;
            if (m.role === 'error') {
              const label = m.action === 'browse' && !onBrowse ? null : ACTION_WORDS[m.action];
              return (
                <div key={i} className="ask-msg error">
                  <p>{m.text}</p>
                  {label && <button className="btn small-btn" onClick={() => act(m.action)}>{label}</button>}
                </div>
              );
            }
            const picks = m.picks.filter((p) => byId.has(p.id));
            return (
              <div key={i} className="ask-msg assistant">
                <div className="ask-who"><SparkIcon /> Muat Tak?</div>
                {m.reply && <p className="ask-reply">{m.reply}</p>}
                {picks.length > 0 && (
                  <ul className="ask-picks">
                    {picks.map((p, j) => (
                      <PickCard key={p.id} listing={byId.get(p.id)!} row={rows?.get(p.id)} why={p.why} fit={!fitsNow ? 'pending' : p.id in fitsNow ? fitsNow[p.id] : 'unchecked'} budget={m.budgetRM} best={j === 0} onOpen={() => open(p.id)} />
                    ))}
                  </ul>
                )}
                {i === lastAssistant && (
                  <div className="ask-after">
                    {live && <button className="linkbtn" onClick={() => again(true)} disabled={!!busy}>Ask again</button>}
                    {picks.length > 0 && <span className="small muted">Prices and sizes are from each listing. Check them before you buy.</span>}
                  </div>
                )}
              </div>
            );
          })}
          {!live && msgs.length > 0 && !busy && (
            <div className="ask-more">
              <h3 className="ask-more-h">Try another question</h3>
              <Questions onAsk={send} />
            </div>
          )}
          {busy && (
            <div className="ask-msg assistant pending" role="status">
              <div className="ask-who"><SparkIcon /> Muat Tak?</div>
              <p className="ask-reply muted"><span className="ask-dots" aria-hidden="true"><i /><i /><i /></span>{busy === 'checking' ? `Checking ${count} listings against your room…` : `Choosing from ${count} listings…`}</p>
            </div>
          )}
        </div>

        {live && <form className="ask-compose" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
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
                // Enter sends, Shift+Enter is a new line. Never while an input method is composing (Chinese,
                // Malay jawi): Safari sends the confirming Enter with isComposing false but keyCode 229.
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); send(draft); }
              }}
            />
            <button type="submit" className="ask-send" disabled={!draft.trim() || !!busy} aria-label="Send">
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 16V4M5 9l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <p className="ask-privacy">What you type, your room (size, floor, lift, the furniture in it) and the list of listings are sent to Google’s AI to answer. It can get things wrong.</p>
        </form>}
      </div>
    </div>
  );
}
