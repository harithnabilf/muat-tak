import { displayName } from '../data/names';
import { useState } from 'react';
import type { CostResult } from '../berbaloi/cost';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import type { Listing } from '../data/types';
import type { MuatResult } from '../muat/roomChecks';
import { useApp } from '../store';
import { Src, fmtRM } from './bits';

const orList = (xs: string[]) => (xs.length < 2 ? xs[0] : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`);

const PLATFORM: Record<string, string> = { ikea: 'IKEA Malaysia', taobao: 'Taobao', shopee: 'Shopee', lazada: 'Lazada', other: 'Other' };

// Listings that come with the app can't be removed; only ones you added can.
const LISTING_IDS = new Set([...LISTINGS, ...CATALOG].map((x) => x.id));

/** The listing as apple.com's buy panel shows a product: the shop as a quiet eyebrow, the name (a link to the
 *  listing, in a new tab), then the price and size on one calm line. */
export function ListingCard({ l }: { l: Listing }) {
  const remove = useApp((s) => s.removeListing);
  const d = l.assembled;
  const cm = (v: number | null) => (v === null ? '?' : Math.round(v));
  const price = l.price.value === null ? 'Price not stated' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value);
  const name = displayName(l);
  return (
    <div className="product">
      <div className="product-eyebrow">
        <span>{PLATFORM[l.platform]}</span>
        {!LISTING_IDS.has(l.id) && <button className="link" onClick={() => remove(l.id)}>Remove</button>}
      </div>
      <h2 className="product-title">
        {l.url ? (
          <a href={l.url} target="_blank" rel="noreferrer" title={`Open the listing on ${PLATFORM[l.platform]}`}>
            {name}<span className="product-out" aria-hidden="true">↗</span><span className="vh"> (opens the listing in a new tab)</span>
          </a>
        ) : name}
      </h2>
      <p className="product-line"><span className="product-price">{price}</span><span className="product-size">{cm(d.l.value)} × {cm(d.w.value)} × {cm(d.h.value)} cm</span></p>
      {l.missing.length > 0 && <p className="small missing">The seller doesn't say the {orList(l.missing.map((m) => m.field.charAt(0).toLowerCase() + m.field.slice(1)))}.</p>}
    </div>
  );
}

/** The listing's shipping boxes, for the cost view: what arrives at the door. */
function Boxes({ l }: { l: Listing }) {
  const n = l.boxes.reduce((k, b) => k + b.count, 0);
  if (!n) return null;
  return (
    <details className="disclose">
      <summary>Arrives in {n} box{n > 1 ? 'es' : ''}</summary>
      {l.boxes.map((b, i) => (
        <div key={i} className="row between box-row">
          <span>{b.count > 1 ? `${b.count} × ` : ''}{b.label}</span>
          <span className="num">{[b.l.value, b.w.value, b.h.value].map((v) => (v === null ? '?' : Math.round(v))).join(' × ')} cm · {b.kg.value ?? '?'} kg</span>
        </div>
      ))}
    </details>
  );
}

const andList = (xs: string[]) => (xs.length < 2 ? xs[0] : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The fit headline, said plainly: what it overlaps, or what goes wrong, without "Fits, but" when it doesn't. */
export function fitHeadline(r: MuatResult): string {
  if (r.state !== 'no') return r.headline;
  if (r.overlaps.length) return `Overlaps ${andList(r.overlaps.map((o) => (o.startsWith('the ') ? o : `the ${o}`)))}`;
  return r.headline.replace(/^Fits, but (\w)/, (_, c: string) => c.toUpperCase());
}

/** The reasons, said once each: walkways with the same problem in one line, a wardrobe's two doors as one. */
export function tidyReasons(reasons: string[]): string[] {
  const out: string[] = [], ways = new Map<string, string[]>(), doors = new Map<string, number>();
  for (const t of reasons) {
    const w = t.match(/^(No way through|Only \d+ cm of walkway|Tight: \d+ cm of walkway) to (.+)$/);
    if (w) { if (!ways.has(w[1])) { ways.set(w[1], []); out.push(w[1]); } if (!ways.get(w[1])!.includes(w[2])) ways.get(w[1])!.push(w[2]); continue; }
    const d = t.match(/^(.+?) (?:opens only \d+°|only just clears)/);
    if (d) { const k = `${d[1]}${/only just clears/.test(t) ? ' only just clears' : " can't open fully"}`; doors.set(k, (doors.get(k) ?? 0) + 1); if (!out.includes(k)) out.push(k); continue; }
    out.push(t);
  }
  return out.map((k) => (ways.has(k) ? `${k} to ${andList(ways.get(k)!)}` : doors.get(k)! > 1 ? k.replace(/ door /, ' doors ').replace(/ clears$/, ' clear') : k));
}

/** Room fit, as Apple's apps report status: people expect it to fit, so only what is wrong is listed. When
 *  nothing is, the headline alone says so. Problems the room already had are said once, quietly. */
export function MuatList({ r, onArrange }: { r: MuatResult; /** Arrange the room: offered when the room itself has problems. */ onArrange?: () => void }) {
  const tone = (t: string) => (/^Tight|only just clears|less than \d+ cm to spare/.test(t) ? 'close' : r.state === 'unknown' ? 'unknown' : 'no');
  // A note (the ceiling taken as a door's height because it wasn't measured) is said quietly, not as a problem.
  const isNote = (t: string) => /is not measured/.test(t);
  // The headline already names what it overlaps, so that line isn't said twice.
  const reasons = tidyReasons(r.reasons.filter((t) => !isNote(t) && !(r.overlaps.length && /^Overlaps /.test(t))));
  const notes = r.reasons.filter(isNote);
  return (
    <>
      {reasons.length > 0 && (
        <ul className="fit-problems">
          {reasons.map((t) => <li key={t} className={`fit-problem ${tone(t)}`}>{t.replace(/^Tight: /, '')}</li>)}
        </ul>
      )}
      {notes.map((t) => <p key={t} className="footnote">{t}.</p>)}
      {r.existing.length > 0 && (
        <>
          <h3 className="fit-sub">Already in the room</h3>
          <ul className="fit-problems existing">
            {tidyReasons(r.existing).map((t) => <li key={t} className="fit-problem close">{t.replace(/^Tight: /, '')}</li>)}
          </ul>
          {onArrange && <button className="btn fit-fix" onClick={onArrange}>Arrange the room</button>}
        </>
      )}
    </>
  );
}

export function CostCard({ c, listing }: { c: CostResult; listing: Listing }) {
  const zone = useApp((s) => s.ikeaZone), setZone = useApp((s) => s.setZone);
  const asm = useApp((s) => s.includeAssembly), setAsm = useApp((s) => s.setAssembly);
  const [copied, setCopied] = useState<number | null>(null);
  return (
    <div className="panel">
      <h2 className="sec-h"><strong>Cost.</strong> {c.isSubtotal ? 'What it costs so far' : 'Delivered to your floor'}</h2>
      <table className="cost">
        <tbody>
          {c.lines.map((x) => (
            <tr key={x.id}>
              <td>
                <div>{x.label}</div>
                {(x.status === 'estimated' || x.status === 'unknown' || x.note) && <div style={{ marginTop: 3 }}>{(x.status === 'estimated' || x.status === 'unknown') && <Src status={x.status} title={x.source} />}{x.note && <span className="small muted"> {x.note}</span>}</div>}
              </td>
              <td className="v">{x.value === null ? <span style={{ color: 'var(--unk)' }}>unknown</span> : fmtRM(x.value)}</td>
            </tr>
          ))}
          <tr className="total">
            <td>{c.isSubtotal ? 'Subtotal (not the total)' : 'Total, delivered to your floor'}</td>
            <td className="v">{fmtRM(c.known)}{c.isSubtotal ? '+' : ''}</td>
          </tr>
        </tbody>
      </table>
      {c.isSubtotal && <div className="small" style={{ marginTop: 8, color: 'var(--close)' }}>Not yet known: {c.unknownLabels.join(', ')}.</div>}
      {c.warnings.map((w) => <div key={w} className="small" style={{ marginTop: 8, color: 'var(--no)' }}>{w}</div>)}
      {c.notes.map((n) => <div key={n} className="small muted" style={{ marginTop: 8 }}>{n}</div>)}
      {listing.platform === 'lazada' && LISTING_IDS.has(listing.id) && <div className="small muted" style={{ marginTop: 8 }}>Delivery quoted for Kuala Lumpur. Elsewhere may cost more.</div>}
      {listing.platform === 'ikea' && (
        <div className="row wrap" style={{ marginTop: 12 }}>
          {c.ikeaParcel !== true && <>
            <span className="small muted">Your IKEA delivery zone:</span>
            <div className="segmented">
              {(['A', 'B', 'C'] as const).map((z) => <button key={z} aria-pressed={zone === z} onClick={() => setZone(zone === z ? null : z)}>{z}</button>)}
            </div>
          </>}
          <label className="small row"><input type="checkbox" checked={asm} onChange={(e) => setAsm(e.target.checked)} /> Add assembly</label>
        </div>
      )}
      <Boxes l={listing} />
      {c.sellerQuestions.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted">Ask the seller</div>
          {c.sellerQuestions.map((q, i) => (
            <div key={i} className="question">
              <div className="orig">{q.en}</div>
              <button className="btn small-btn" style={{ marginTop: 8 }} onClick={() => { navigator.clipboard?.writeText(q.en); setCopied(i); }}>{copied === i ? 'Copied' : 'Copy'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
