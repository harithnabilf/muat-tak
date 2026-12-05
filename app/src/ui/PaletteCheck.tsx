import { useState } from 'react';
import type { Listing, Room } from '../data/types';
import { compareFinish, readColour, type Swatch } from '../muat/palette';
import { StateBadge } from './bits';

const presets: Record<string, Swatch[]> = {
  'Warm neutrals': [{ name: 'Ivory', hex: '#ede5d6' }, { name: 'Oak', hex: '#ba946a' }, { name: 'Walnut', hex: '#765643' }],
  'Cool neutrals': [{ name: 'Mist', hex: '#e0e5e7' }, { name: 'Slate', hex: '#84939c' }, { name: 'Charcoal', hex: '#46515b' }],
  'Earth tones': [{ name: 'Sage', hex: '#929c7c' }, { name: 'Clay', hex: '#bd7961' }, { name: 'Sand', hex: '#d5bf9e' }],
};

export function PaletteCheck({ room, listing }: { room: Room; listing: Listing }) {
  const [scheme, setScheme] = useState('Room furniture');
  const [finishes, setFinishes] = useState<Record<string, string>>({});
  const roomColours = new Map<string, Swatch>();
  for (const item of room.fixed) {
    const hex = readColour(item.colour);
    if (hex && !roomColours.has(hex)) roomColours.set(hex, { name: item.label, hex });
  }
  const palette = presets[scheme] ?? [...roomColours.values()];
  const finish = finishes[listing.id] ?? readColour(listing.colour);
  const result = compareFinish(finish ?? '', palette);
  return <section className="check">
    <h3>Colour match</h3>
    <ul className="seglist">
      <li className="seg row between">
        <label htmlFor="palette-scheme">Room palette</label>
        <select id="palette-scheme" className="select" value={scheme} onChange={e => setScheme(e.target.value)}>
          {['Room furniture', ...Object.keys(presets)].map(name => <option key={name}>{name}</option>)}
        </select>
      </li>
      <li className="seg row between">
        <label htmlFor="palette-finish">{finish ? 'Furniture finish' : 'Furniture finish (choose one)'}</label>
        <span className="row">
          {!finish && <button type="button" className="link" onClick={() => setFinishes({ ...finishes, [listing.id]: '#808080' })}>Use grey</button>}
          <input id="palette-finish" className="swatch-in" type="color" value={finish ?? '#808080'} onChange={e => setFinishes({ ...finishes, [listing.id]: e.target.value })} />
        </span>
      </li>
      {result && (
        <li className="seg row between">
          <span>Against your room</span>
          <StateBadge state={result.matches ? 'yes' : 'close'} text={result.matches ? 'Goes with it' : 'Stands out'} />
        </li>
      )}
    </ul>
    <div aria-live="polite">
      {!palette.length && <p className="footnote">This room's furniture has no colours recorded. Choose a palette above.</p>}
      {result && !result.matches && <>
        <p className="footnote">For a closer match, look for one of these finishes:</p>
        <ul className="swatches">{result.suggestions.map(s => <li key={s.hex}>
          <span aria-hidden="true" className="sw" style={{ background: s.hex }} />{s.name}
        </li>)}</ul>
      </>}
    </div>
  </section>;
}
