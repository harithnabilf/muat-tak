import { useState } from 'react';
import type { CostResult } from '../berbaloi/cost';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import type { Listing } from '../data/types';
import type { MuatResult } from '../muat/roomChecks';
import { WALKWAY_DEFAULTS } from '../muat/roomChecks';
import { useApp } from '../store';
import { Src, StateBadge, fmtRM } from './bits';

const PLATFORM: Record<string, string> = { ikea: 'IKEA Malaysia', taobao: 'Taobao', shopee: 'Shopee', lazada: 'Lazada', other: 'Other' };

// Listings that come with the app can't be removed; only ones you added can.
const LISTING_IDS = new Set([...LISTINGS, ...CATALOG].map((x) => x.id));

export function ListingCard({ l }: { l: Listing }) {
  const remove = useApp((s) => s.removeListing);
  const d = l.assembled;
  const cm = (v: number | null) => (v === null ? '—' : Math.round(v));
  const boxes = l.boxes.reduce((n, b) => n + b.count, 0);
  return (
    <div className="product">
      <div className="row between eyebrow-row">
        <div className="eyebrow">{PLATFORM[l.platform]}{l.placeholder ? ' · example listing' : ''}</div>
        <div className="product-links">
          {l.url && <a href={l.url} target="_blank" rel="noreferrer">Open listing ↗</a>}
          {!LISTING_IDS.has(l.id) && <button className="link" onClick={() => remove(l.id)}>Remove</button>}
        </div>
      </div>
      <h2 className="product-title">{l.titleEn}</h2>
      {l.titleOriginal !== l.titleEn && <div className="product-sub" lang={l.platform === 'taobao' ? 'zh' : undefined}>{l.titleOriginal}</div>}
      <dl className="facts">
        <div>
          <dt>Price</dt>
          <dd>{l.price.value === null ? '—' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value)} <Src status={l.price.status} source={l.price.source} /></dd>
        </div>
        <div>
          <dt>Assembled, W × D × H</dt>
          <dd>{cm(d.l.value)} × {cm(d.w.value)} × {d.h.value === null ? <span className="warn">?</span> : cm(d.h.value)} cm</dd>
        </div>
      </dl>
      {l.missing.length > 0 && (
        <div className="row small wrap missing">
          <StateBadge state="unknown" text="Seller didn't state" /> {l.missing.map((m) => m.field).join(', ')}
        </div>
      )}
      {boxes > 0 && (
        <details className="disclose">
          <summary>Shipping boxes ({boxes})</summary>
          {l.boxes.map((b, i) => (
            <div key={i} className="row between box-row">
              <span>{b.count > 1 ? `${b.count} × ` : ''}{b.label}</span>
              <span className="num">
                {[b.l.value, b.w.value, b.h.value].map((v) => (v === null ? '?' : Math.round(v))).join(' × ')} cm · {b.kg.value ?? '?'} kg <Src status={b.l.status} source={b.l.source} />
              </span>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

/** One row per door: a wardrobe's two doors share a label, so they show as one row with the narrower opening. */
function swingRows(swings: MuatResult['swings']) {
  const rows: { id: string; owner?: string; label: string; count: number; maxAngle: number; existing: boolean }[] = [];
  for (const s of swings) {
    const row = s.swing.owner ? rows.find((x) => x.owner === s.swing.owner) : undefined;
    if (row) { row.count++; row.maxAngle = Math.min(row.maxAngle, s.maxAngle); row.existing &&= Boolean(s.existing); row.label = `${s.swing.label}s`; }
    else rows.push({ id: s.swing.id, owner: s.swing.owner, label: s.swing.label, count: 1, maxAngle: s.maxAngle, existing: Boolean(s.existing) });
  }
  return rows;
}

export function MuatList({ r, thresholds = WALKWAY_DEFAULTS }: { r: MuatResult; thresholds?: typeof WALKWAY_DEFAULTS }) {
  return (
    <>
      {r.existing.length > 0 && (
        <p className="footnote" style={{ marginTop: 0, marginBottom: 8 }}>
          Already in your room before this item, so not counted against it: {r.existing.map((x) => x[0].toLowerCase() + x.slice(1)).join('; ')}.
        </p>
      )}
      <ul className="seglist">
        {!r.walkways.length && <li className="seg row between"><span>Walkways</span><StateBadge state="unknown" text="Not checked: no door yet" /></li>}
        {r.walkways.map((w) => (
          <li key={w.target} className="seg row between">
            <span>Walkway to {w.target.replace(/^the /, 'the ')}{w.existing && <span className="small muted"> · {w.byDoor ? 'set by the door' : 'already so'}</span>}</span>
            {/* Narrow before this item came (often the doorway itself): the room's problem, not the item's, so it is
                shown plainly rather than red beside a "Yes". The Wheelchair card says what it means for a chair. */}
            {w.existing && w.state !== 'green'
              ? <span className="badge plain" role="status">{w.width === null ? 'Blocked' : `${w.width} cm`}</span>
              : <StateBadge state={w.state === 'green' ? 'yes' : w.state === 'amber' ? 'close' : 'no'} text={w.width === null ? 'Blocked' : `${w.width} cm`} />}
          </li>
        ))}
        {r.prayer && (
          <li className="seg row between">
            <span title={r.prayer.reason}>Place to pray, facing the qibla</span>
            <StateBadge state={r.prayer.state} text={r.prayer.text} />
          </li>
        )}
        {swingRows(r.swings).map((s) => (
          <li key={s.id} className="seg row between">
            <span>{s.label}{s.existing && <span className="small muted"> · already so</span>}</span>
            <StateBadge state={s.maxAngle >= 90 ? 'yes' : 'no'} text={s.maxAngle >= 90 ? (s.count > 1 ? 'Open fully' : 'Opens fully') : `Opens ${s.maxAngle}°`} />
          </li>
        ))}
      </ul>
      {r.prayer && <div className="small" style={{ marginTop: 10, color: r.prayer.state === 'yes' ? 'var(--ink-2)' : r.prayer.state === 'unknown' ? 'var(--unk)' : r.prayer.state === 'close' ? 'var(--close)' : 'var(--no)' }}>{r.prayer.reason}</div>}
      <p className="footnote">
        Walkways: {thresholds.green} cm or more is clear, {thresholds.amber}–{thresholds.green} cm is tight, under {thresholds.amber} cm is blocked.
      </p>
    </>
  );
}

export function CostCard({ c, listing }: { c: CostResult; listing: Listing }) {
  const zone = useApp((s) => s.ikeaZone), setZone = useApp((s) => s.setZone);
  const asm = useApp((s) => s.includeAssembly), setAsm = useApp((s) => s.setAssembly);
  const [copied, setCopied] = useState<number | null>(null);
  return (
    <div className="panel">
      <h2 className="sec-h"><strong>Berbaloi.</strong> {c.isSubtotal ? 'What it costs so far' : 'Delivered to your floor'}</h2>
      <table className="cost">
        <tbody>
          {c.lines.map((x) => (
            <tr key={x.id}>
              <td>
                <div>{x.label}</div>
                <div style={{ marginTop: 3 }}><Src status={x.status} title={x.source} />{x.note && <span className="small muted"> {x.note}</span>}</div>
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
      {c.sellerQuestions.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted">Ask the seller</div>
          {c.sellerQuestions.map((q, i) => (
            <div key={i} className="question">
              <div className="orig" lang={/[一-鿿]/.test(q.original) ? 'zh' : undefined}>{q.original}</div>
              {q.en !== q.original && <div className="en">{q.en}</div>}
              <button className="btn small-btn" style={{ marginTop: 8 }} onClick={() => { navigator.clipboard?.writeText(q.original); setCopied(i); }}>{copied === i ? 'Copied' : 'Copy'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
