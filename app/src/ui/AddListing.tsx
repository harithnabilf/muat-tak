// Add a listing: read it from screenshots or pasted text with the AI reader (when the proxy is
// running), or type the numbers in. Either way the person sees every value, with what the AI read it
// from, and corrects it before the listing is used. Nothing is added until they press Add.
import { useEffect, useRef, useState } from 'react';
import type { Listing, ListingBox, Platform, Sourced } from '../data/types';
import { fileToDataUrl, readListing, useReaderHealth } from '../reader/api';
import { normalise } from '../reader/normalise';
import { SAVED_LISTING } from '../reader/saved';
import { useApp } from '../store';
import type { Shared } from '../share/inbox';

const TODAY = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const unknownN = (): Sourced<number> => ({ value: null, status: 'unknown', source: 'Not stated' });
const typed = (v: number | null, prev: Sourced<number>): Sourced<number> =>
  v === null ? { value: null, status: 'unknown', source: 'Not stated' }
    : v === prev.value ? prev
      : { value: v, status: 'stated', source: prev.source?.startsWith('Read by') ? `Corrected by you, ${TODAY}` : `Typed in from the listing, ${TODAY}` };
/** Is this picture the demo listing's own screenshot, byte for byte? */
async function isSavedShot(f: Blob): Promise<boolean> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}${SAVED_LISTING.image}`);
    if (!r.ok) return false;
    const a = new Uint8Array(await r.arrayBuffer());
    if (a.length !== f.size) return false;
    const b = new Uint8Array(await f.arrayBuffer());
    return a.every((x, i) => x === b[i]);
  } catch { return false; }
}

const blankBox = (label = 'Box 1'): ListingBox => ({ label, l: unknownN(), w: unknownN(), h: unknownN(), kg: unknownN(), count: 1 });

function blank(): Listing {
  return {
    id: `own-${Date.now().toString(36)}`, platform: 'shopee', url: '', titleOriginal: '', titleEn: '', kind: 'sofa',
    price: unknownN(), currency: 'MYR', assembled: { l: unknownN(), w: unknownN(), h: unknownN() },
    shipsAssembled: { value: null, status: 'unknown', source: 'The listing does not say' }, boxes: [blankBox()],
    shipping: unknownN(), upstairsFee: unknownN(), assemblyFee: unknownN(),
    mayStandOnEnd: { value: null, status: 'unknown', source: 'The listing does not say' }, missing: [],
    provenance: `Typed in on ${TODAY}`,
  };
}

function Num({ label, s, onChange, unit = 'cm' }: { label: string; s: Sourced<number>; onChange: (v: Sourced<number>) => void; unit?: string }) {
  return (
    <label className="field">
      <span className="small muted">{label}</span>
      <span className="row" style={{ gap: 6 }}>
        <input type="number" inputMode="decimal" min={0} step="any" value={s.value ?? ''} placeholder="?" aria-label={label}
          onChange={(e) => onChange(typed(e.target.value === '' ? null : Number(e.target.value), s))} />
        <span className="small muted">{unit}</span>
      </span>
    </label>
  );
}

/** `shared`: screenshots sent from the phone's share sheet, read at once. `onPlan`: it was a floor plan after all. */
export function AddListing({ onClose, shared, onPlan }: { onClose: () => void; shared?: Shared; onPlan?: () => void }) {
  const health = useReaderHealth();
  const addListing = useApp((s) => s.addListing);
  const [images, setImages] = useState<string[]>(() => shared?.images.slice(0, 4) ?? []);
  const [text, setText] = useState(() => shared?.text ?? '');
  const [url, setUrl] = useState(() => shared?.url ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [d, setD] = useState<Listing>(blank);
  const [problems, setProblems] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const live = health !== 'checking' && health !== null;
  const autoRead = useRef(false);
  const savedShots = useRef(new Set<string>()); // the demo listing's own screenshot, as added

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const addFiles = async (files: FileList | File[]) => {
    const imgs = [...files].filter((f) => f.type.startsWith('image/')).slice(0, 4 - images.length);
    const urls = await Promise.all(imgs.map(async (f) => {
      const u = await fileToDataUrl(f);
      if (await isSavedShot(f)) savedShots.current.add(u);
      return u;
    }));
    setImages((x) => [...x, ...urls].slice(0, 4));
  };

  const read = async () => {
    setBusy(true); setErr(null);
    try {
      // The demo listing's text or screenshot: its saved reading, at once and with no network.
      const saved = images.length ? images.every((u) => savedShots.current.has(u)) && (!text.trim() || text.trim() === SAVED_LISTING.text) : text.trim() === SAVED_LISTING.text;
      // A moment of "Reading…", as a live read shows, so the saved one doesn't flash past.
      const r = saved ? await new Promise<typeof SAVED_LISTING>((ok) => setTimeout(() => ok(SAVED_LISTING), 900)) : await readListing({ images, text, url });
      const n = normalise(r.raw, { provider: r.provider, model: r.model, when: TODAY, how: images.length ? 'screenshot' : 'pasted text', url });
      setD({ ...n.listing, id: `read-${Date.now().toString(36)}` });
      setProblems(n.problems);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Shared from the phone: the person already chose to send it here, so read it without another tap.
  useEffect(() => {
    if (!shared || !live || autoRead.current || !(images.length || text.trim())) return;
    autoRead.current = true;
    read();
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Listing>) => setD((x) => ({ ...x, ...patch }));
  // Anything filled in below the size (by the reader or by hand) keeps that part open.
  const hasExtra = d.shipsAssembled.value !== null || d.shipping.value !== null || d.upstairsFee.value !== null || d.assemblyFee.value !== null
    || d.boxes.some((b) => [b.l, b.w, b.h, b.kg].some((x) => x.value !== null));
  const setBox = (i: number, patch: Partial<ListingBox>) => setD((x) => ({ ...x, boxes: x.boxes.map((b, j) => (j === i ? { ...b, ...patch } : b)) }));
  const title = d.titleEn.trim() || d.titleOriginal.trim();
  const canAdd = title.length > 0;

  const add = () => {
    const l: Listing = { ...d, titleEn: title, titleOriginal: d.titleOriginal.trim() || title, url: d.url || url };
    // Anything still unknown becomes a question for the seller.
    const ask: Listing['missing'] = [...l.missing];
    const need = (cond: boolean, field: string, en: string) => { if (cond && !ask.some((m) => m.field.toLowerCase().includes(field.toLowerCase()))) ask.push({ field, askSeller: { original: en, en } }); };
    need(l.boxes.some((b) => b.l.value === null || b.w.value === null || b.h.value === null), 'box size', 'What are the length, width and height of each shipping box?');
    need(l.assembled.h.value === null, 'Overall height', 'What is the overall height of the item?');
    addListing({ ...l, missing: ask });
    onClose();
  };

  return (
    <div className="sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="add-title">
        <div className="row between">
          <h2 id="add-title" style={{ margin: 0 }}>Add a listing</h2>
          <button className="btn" onClick={onClose}>Close</button>
        </div>

        {shared && (
          <p className="small share-note">
            {shared.images.length ? `Shared from your ${shared.via === 'iphone' ? 'iPhone' : 'phone'}.` : 'Shared from your phone, with no screenshot: add one below.'}
            {shared.skipped > 0 && ` ${shared.skipped} of the images couldn't be opened here.`}
            {onPlan && shared.images.length > 0 && <> <button className="link" onClick={onPlan}>It's a floor plan? Start your room from it</button></>}
          </p>
        )}
        {!live && <p className="small muted" style={{ margin: '6px 0 0' }}>Type the size and price from the listing. That's all a fit needs.</p>}
        {(live || images.length > 0) && <section className="sheet-sec">
          {live && <h3>1. Read it from the listing</h3>}
          {!live && images.length > 0 && (
            <div className="thumbs">{images.map((src, i) => <div key={i} className="thumbimg"><img src={src} alt={`Shared screenshot ${i + 1}`} /></div>)}</div>
          )}
          {live && (
            <>
              {live && <div className={`drop ${busy ? 'busy' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
                onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) addFiles(f); }} tabIndex={0}>
                {images.length === 0 ? (
                  <div className="muted">Drop or paste up to 4 screenshots of the listing (any language), or <button className="link" onClick={() => file.current?.click()}>choose files</button>.</div>
                ) : (
                  <div className="row wrap" style={{ gap: 8 }}>
                    {images.map((src, i) => (
                      <div key={i} className="thumbimg"><img src={src} alt={`Screenshot ${i + 1}`} /><button aria-label={`Remove screenshot ${i + 1}`} onClick={() => setImages((x) => x.filter((_, j) => j !== i))}>×</button></div>
                    ))}
                    {images.length < 4 && <button className="btn" onClick={() => file.current?.click()}>Add more</button>}
                  </div>
                )}
                <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
              </div>}
              <textarea className="paste" rows={3} placeholder="…or paste the listing text" value={text} onChange={(e) => setText(e.target.value)} />
              <input className="urlin" placeholder="Listing link (optional)" value={url} onChange={(e) => setUrl(e.target.value)} />
              <div className="row" style={{ gap: 10, marginTop: 8 }}>
                <button className="btn primary" disabled={busy || (!images.length && !text.trim())} onClick={read}>{busy ? 'Reading…' : 'Read listing'}</button>
              </div>
              <p className="small muted" style={{ margin: '6px 0 0' }}>Screenshots and text are sent online to be read.{shared ? ' A shared screenshot is read as soon as it opens, so share only the listing, not your address or phone number.' : ' Crop out your address and phone number first.'}{shared?.via === 'iphone' && ' Shared from iPhone, the screenshots also passed through our server on the way here; they are deleted when you close this, or after 15 minutes.'}</p>
              {err && <p className="small" style={{ color: 'var(--no)' }}>{err}</p>}
              {!shared && <p className="small muted" style={{ margin: '6px 0 0' }}>On your phone, you can send a screenshot here straight from the Share button. <a href="#/app">Get the app</a></p>}
            </>
          )}
        </section>}

        <section className="sheet-sec">
          {live && <h3>2. Check against the listing</h3>}
          {problems.length > 0 && <ul className="problems small">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          <div className="grid2">
            <label className="field wide"><span className="small muted">Name</span><input value={d.titleEn} onChange={(e) => set({ titleEn: e.target.value })} placeholder="e.g. 3-seat fabric sofa" /></label>
            <label className="field"><span className="small muted">Shop</span>
              <select value={d.platform} onChange={(e) => { const platform = e.target.value as Platform; set({ platform, currency: platform === 'taobao' ? 'CNY' : 'MYR' }); }}>
                <option value="shopee">Shopee</option><option value="lazada">Lazada</option><option value="taobao">Taobao</option><option value="ikea">IKEA</option><option value="other">Other</option>
              </select></label>
            <label className="field"><span className="small muted">Kind</span>
              <select value={d.kind} onChange={(e) => set({ kind: e.target.value as Listing['kind'] })}>
                <option value="sofa">Sofa</option><option value="wardrobe">Wardrobe</option><option value="bookcase">Bookcase</option><option value="desk">Desk</option><option value="bed">Bed</option><option value="other">Other</option>
              </select></label>
            <Num label="Price" unit={d.currency === 'CNY' ? '¥' : 'RM'} s={d.price} onChange={(price) => set({ price })} />
          </div>
          <h4>Assembled size</h4>
          <div className="grid3">
            <Num label="Width" s={d.assembled.l} onChange={(l) => set({ assembled: { ...d.assembled, l } })} />
            <Num label="Depth" s={d.assembled.w} onChange={(w) => set({ assembled: { ...d.assembled, w } })} />
            <Num label="Height" s={d.assembled.h} onChange={(h) => set({ assembled: { ...d.assembled, h } })} />
          </div>
          {/* The rest only sharpens the cost: folded away, and open by itself once any of it has a value. */}
          <details className="disclose add-more" open={hasExtra || undefined}>
          <summary>Delivery, boxes and fees <span className="muted">(optional)</span></summary>
          <label className="field"><span className="small muted">Currency</span>
            <select value={d.currency} onChange={(e) => set({ currency: e.target.value as Listing['currency'] })}><option value="MYR">Ringgit (RM)</option><option value="CNY">Yuan (¥)</option></select></label>
          <h4>Shipping boxes</h4>
          <label className="field"><span className="small muted">Ships assembled?</span>
            <select value={d.shipsAssembled.value === null ? '' : d.shipsAssembled.value ? 'yes' : 'no'}
              onChange={(e) => set({ shipsAssembled: e.target.value === '' ? { value: null, status: 'unknown', source: 'The listing does not say' } : { value: e.target.value === 'yes', status: 'stated', source: `Set by you, ${TODAY}` } })}>
              <option value="">Not stated</option><option value="yes">Yes, it arrives whole</option><option value="no">No, flat-pack</option>
            </select></label>
          {d.boxes.map((b, i) => (
            <div key={i} className="boxrow">
              <input className="boxname" value={b.label} onChange={(e) => setBox(i, { label: e.target.value })} aria-label={`Box ${i + 1} name`} />
              <div className="grid5">
                <Num label="Length" s={b.l} onChange={(l) => setBox(i, { l })} />
                <Num label="Width" s={b.w} onChange={(w) => setBox(i, { w })} />
                <Num label="Height" s={b.h} onChange={(h) => setBox(i, { h })} />
                <Num label="Weight" unit="kg" s={b.kg} onChange={(kg) => setBox(i, { kg })} />
                <label className="field"><span className="small muted">How many</span><input type="number" min={1} max={20} value={b.count} onChange={(e) => setBox(i, { count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></label>
              </div>
              {d.boxes.length > 1 && <button className="link small" onClick={() => setD((x) => ({ ...x, boxes: x.boxes.filter((_, j) => j !== i) }))}>Remove this box</button>}
            </div>
          ))}
          <button className="btn" onClick={() => setD((x) => ({ ...x, boxes: [...x.boxes, blankBox(`Box ${x.boxes.length + 1}`)] }))}>Add a box</button>
          <h4>Fees</h4>
          <div className="grid3">
            <Num label="Delivery" unit="RM" s={d.shipping} onChange={(shipping) => set({ shipping })} />
            <Num label="Carry upstairs" unit="RM" s={d.upstairsFee} onChange={(upstairsFee) => set({ upstairsFee })} />
            <Num label="Assembly" unit="RM" s={d.assemblyFee} onChange={(assemblyFee) => set({ assemblyFee })} />
          </div>
          </details>
          <p className="small muted">Leave blank anything the listing doesn't say.</p>
          {d.missing.length > 0 && (
            <>
              <h4>Ask the seller</h4>
              <ul className="small">{d.missing.map((m, i) => <li key={i}><b>{m.field}:</b> {m.askSeller.en}</li>)}</ul>
            </>
          )}
        </section>

        <div className="row between sheet-foot">
          <span className="small muted">Saved in this browser only.</span>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn" onClick={onClose}>Cancel</button>
            <button className="btn primary" disabled={!canAdd} onClick={add}>Add listing</button>
          </div>
        </div>
      </div>
    </div>
  );
}
