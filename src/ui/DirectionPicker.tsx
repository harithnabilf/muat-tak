// Which way the room faces, asked one way everywhere: stand at the door, look at the far wall, and tap the
// direction you are facing. Eight directions are enough for the sun; the phone's compass or exact degrees
// (one tap away) are there for the qibla, which needs more.
import { useState } from 'react';
import { mayHaveCompass, readCompass } from '../ar/compass';
import type { HeadingHow } from '../data/types';

const DIRS: [string, number][] = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
const nearest = (h: number) => DIRS.reduce((best, d) => (Math.abs(((h - d[1] + 540) % 360) - 180) < Math.abs(((h - best[1] + 540) % 360) - 180) ? d : best));

/** `big`: the page's one question (a new room's direction step): the phone compass first and large, the rose
 *  under it for a laptop or a phone without one, and the page says the instructions. */
export function DirectionPicker({ heading, onChange, big = false }: { heading: number | null; onChange: (h: number, how: HeadingHow) => void; big?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [typed, setTyped] = useState<string | null>(null);
  const on = heading === null ? null : nearest(heading)[0];
  const exact = heading !== null && heading % 45 !== 0;
  // One stop on the rose for Tab, and the arrow keys go round it, as a radio group does.
  const idx = on === null ? 0 : DIRS.findIndex((d) => d[0] === on);
  const roseKey = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const j = (i + step + DIRS.length) % DIRS.length;
    // On the direction step a choice moves on to the room, so the arrows only move focus there.
    if (!big) { setErr(''); onChange(DIRS[j][1], 'typed'); }
    (e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus();
  };
  const read = async () => {
    setErr(''); setBusy(true);
    try { onChange(await readCompass(), 'compass'); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const commit = (t: string) => {
    setTyped(null);
    const v = t.trim().replace(',', '.');
    if (v === '') return;
    const n = /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
    if (!Number.isFinite(n) || n < 0 || n >= 360) { setErr('Enter 0–359°.'); return; }
    setErr('');
    onChange(Math.round(n * 10) / 10, 'typed');
  };
  const phone = mayHaveCompass();
  const compass = phone && (
    <button type="button" className={big ? 'btn primary large dir-compass' : 'btn small-btn'} disabled={busy} onClick={read}>{busy ? 'Hold still…' : 'Use the phone compass'}</button>
  );
  return (
    <div className={`dir-pick${big ? ' big' : ''}`}>
      {!big && <p className="small muted">Stand at the door and face the far wall. Which way are you facing?</p>}
      {big && compass}
      {big && phone && <p className="small muted dir-or">or tap the way you're facing</p>}
      <div className="dir-rose" role="radiogroup" aria-label="Which way you face, looking at the far wall">
        {DIRS.map(([name, b], i) => (
          <button key={name} type="button" role="radio" aria-checked={on === name} tabIndex={i === idx ? 0 : -1} style={{ '--a': `${b}deg` } as React.CSSProperties}
            onClick={() => { setErr(''); onChange(b, 'typed'); }} onKeyDown={(e) => roseKey(e, i)}>{name}</button>
        ))}
        <span className="dir-centre" aria-hidden="true">{heading === null ? '?' : exact ? `${Math.round(heading)}°` : on}</span>
      </div>
      <div className="row wrap dir-more">
        {!big && compass}
        <label className="dir-deg small">Exact
          <input inputMode="decimal" aria-label="Exact compass reading, in degrees" value={typed ?? (heading === null ? '' : String(heading))}
            onChange={(e) => setTyped(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit((e.target as HTMLInputElement).value)} />°
        </label>
      </div>
      {err && <div className="small" role="alert" style={{ color: 'var(--no)' }}>{err}</div>}
    </div>
  );
}
