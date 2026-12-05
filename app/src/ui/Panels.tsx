import { useState } from 'react';
import type { CostResult } from '../berbaloi/cost';
import { CATALOG } from '../data/catalog';
import { LISTINGS } from '../data/listings';
import type { Listing } from '../data/types';
import type { MuatResult } from '../muat/roomChecks';
import { WALKWAY_DEFAULTS } from '../muat/roomChecks';
import { useApp } from '../store';
import { Src, StateBadge, fmtCm, fmtRM } from './bits';

const PLATFORM: Record<string, string> = { ikea: 'IKEA Malaysia', taobao: 'Taobao', shopee: 'Shopee', lazada: 'Lazada', other: 'Other' };

// Listings that come with the app can't be removed; only ones you added can.
const LISTING_IDS = new Set([...LISTINGS, ...CATALOG].map((x) => x.id));

export function ListingCard({ l }: { l: Listing }) {
  const remove = useApp((s) => s.removeListing);
  const dims = l.assembled;
  return (
    <div className="panel">
      <div className="row between">
        <h2 style={{ margin: 0 }}>{PLATFORM[l.platform]} listing</h2>
        <span className="row" style={{ gap: 12 }}>
          {!LISTING_IDS.has(l.id) && <button className="link small" onClick={() => remove(l.id)}>Remove</button>}
          {l.url && <a className="small" href={l.url} target="_blank" rel="noreferrer">Open listing ↗</a>}
        </span>
      </div>
      <h3 style={{ marginTop: 8 }}>{l.titleEn}</h3>
      {l.titleOriginal !== l.titleEn && <div className="muted small" lang={l.platform === 'taobao' ? 'zh' : undefined}>{l.titleOriginal}</div>}
      <div className="row wrap" style={{ marginTop: 10, gap: 14 }}>
        <div>
          <div className="small muted">Price</div>
          <div style={{ fontWeight: 600 }}>{l.price.value === null ? '—' : l.currency === 'CNY' ? `¥${l.price.value}` : fmtRM(l.price.value)} <Src status={l.price.status} source={l.price.source} /></div>
        </div>
        <div>
          <div className="small muted">Assembled (w × d × h)</div>
          <div style={{ fontWeight: 600 }}>
            {fmtCm(dims.l.value)} × {fmtCm(dims.w.value)} × {dims.h.value === null ? <span style={{ color: 'var(--close)' }}>not stated</span> : fmtCm(dims.h.value)}
          </div>
        </div>
      </div>
      {l.missing.length > 0 && (
        <div className="row small wrap" style={{ marginTop: 10, gap: 6, color: 'var(--close)' }}>
          <StateBadge state="unknown" text="Seller didn't state" /> {l.missing.map((m) => m.field).join(', ')}
        </div>
      )}
      {l.boxes.length > 0 && (
        <details className="small" style={{ marginTop: 10 }}>
          <summary>Shipping boxes ({l.boxes.reduce((n, b) => n + b.count, 0)})</summary>
          {l.boxes.map((b, i) => (
            <div key={i} className="row between small" style={{ padding: '4px 0', borderTop: i ? '1px solid var(--line-2)' : undefined }}>
              <span>{b.count > 1 ? `${b.count} × ` : ''}{b.label}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {[b.l.value, b.w.value, b.h.value].map((v) => (v === null ? '?' : Math.round(v))).join(' × ')} cm · {b.kg.value ?? '?'} kg <Src status={b.l.status} source={b.l.source} />
              </span>
            </div>
          ))}
        </details>
      )}
      {l.placeholder && <div className="small muted" style={{ marginTop: 8 }}>Example listing</div>}
    </div>
  );
}

export function MuatList({ r, thresholds = WALKWAY_DEFAULTS }: { r: MuatResult; thresholds?: typeof WALKWAY_DEFAULTS }) {
  return (
    <>
      {r.existing.length > 0 && (
        <div className="small muted" style={{ marginBottom: 8 }}>
          Already in your room before this item, so not counted against it: {r.existing.map((x) => x[0].toLowerCase() + x.slice(1)).join('; ')}.
        </div>
      )}
      <ul className="seglist">
        {!r.walkways.length && <li className="seg row between"><span>Walkways</span><StateBadge state="unknown" text="Not checked: no door yet" /></li>}
        {r.walkways.map((w) => (
          <li key={w.target} className="seg row between">
            <span>Walkway to {w.target.replace(/^the /, 'the ')}{w.existing && <span className="small muted"> · {w.byDoor ? 'set by the door' : 'already so'}</span>}</span>
            <StateBadge state={w.state === 'green' ? 'yes' : w.state === 'amber' ? 'close' : 'no'} text={w.width === null ? 'Blocked' : `${w.width} cm`} />
          </li>
        ))}
        {r.prayer && (
          <li className="seg row between">
            <span title={r.prayer.reason}>Place to pray, facing the qibla</span>
            <StateBadge state={r.prayer.state} text={r.prayer.text} />
          </li>
        )}
        {r.swings.map((s) => (
          <li key={s.swing.id} className="seg row between">
            <span>{s.swing.label} swing{s.existing && <span className="small muted"> · already so</span>}</span>
            <StateBadge state={s.maxAngle >= 90 ? 'yes' : 'no'} text={s.maxAngle >= 90 ? 'Opens fully' : `Opens ${s.maxAngle}°`} />
          </li>
        ))}
      </ul>
      {r.prayer && <div className="small" style={{ marginTop: 8, color: r.prayer.state === 'yes' ? 'var(--ink-2)' : r.prayer.state === 'unknown' ? 'var(--unk)' : r.prayer.state === 'close' ? 'var(--close)' : 'var(--no)' }}>{r.prayer.reason}</div>}
      <div className="small muted" style={{ marginTop: 8 }}>
        Walkways: {thresholds.green} cm or more is clear, {thresholds.amber}–{thresholds.green} cm is tight, under {thresholds.amber} cm is blocked.
      </div>
    </>
  );
}

export function CostCard({ c, listing }: { c: CostResult; listing: Listing }) {
  const zone = useApp((s) => s.ikeaZone), setZone = useApp((s) => s.setZone);
  const asm = useApp((s) => s.includeAssembly), setAsm = useApp((s) => s.setAssembly);
  const [copied, setCopied] = useState<number | null>(null);
  return (
    <div className="panel">
      <h2>Berbaloi · landed cost</h2>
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
              <button className="btn" style={{ marginTop: 6, padding: '4px 10px', fontSize: 12 }} onClick={() => { navigator.clipboard?.writeText(q.original); setCopied(i); }}>{copied === i ? 'Copied' : 'Copy'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
