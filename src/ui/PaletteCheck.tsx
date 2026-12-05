import { useState } from 'react';
import type { Listing, Room } from '../data/types';
import { compareFinish, readColour, type Swatch } from '../muat/palette';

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
  return <section style={{ marginTop: 16 }}>
    <h3>Colour match</h3>
    <label>Room palette <select value={scheme} onChange={e => setScheme(e.target.value)}>
      {['Room furniture', ...Object.keys(presets)].map(name => <option key={name}>{name}</option>)}
    </select></label>
    <p><label>{finish ? 'Furniture finish' : 'Choose the furniture finish to check'}{' '}
      <input type="color" value={finish ?? '#808080'} onChange={e => setFinishes({ ...finishes, [listing.id]: e.target.value })} />
    </label>{!finish && <button type="button" onClick={() => setFinishes({ ...finishes, [listing.id]: '#808080' })}>Use grey</button>}</p>
    <div aria-live="polite">
      {!palette.length && <p>No room furniture colours recorded. Choose a palette above.</p>}
      {result && <p>{result.matches ? 'This finish is close to your room palette.' :
        'This finish stands out from your room palette. For a closer match, look for one of these finishes:'}</p>}
      {result && !result.matches && <ul>{result.suggestions.map(s => <li key={s.hex}>
        <span aria-hidden="true" style={{ display: 'inline-block', width: 14, height: 14, background: s.hex, border: '1px solid #888', borderRadius: 3 }} /> {s.name} · {s.hex.toUpperCase()}
      </li>)}</ul>}
    </div>
  </section>;
}
