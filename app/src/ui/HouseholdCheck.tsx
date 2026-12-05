import { useState } from 'react';
import type { Listing } from '../data/types';
import { isTable } from '../muat/household';
import { useApp } from '../store';

function CornerCheck({ listing }: { listing: Listing }) {
  const [shape, setShape] = useState('unknown');
  return <>
    <li className="seg row between">
      <label htmlFor="corner-shape">Table corners</label>
      <select id="corner-shape" className="select" value={shape} onChange={e => setShape(e.target.value)}>
        <option value="unknown">Not sure yet</option><option value="sharp">Sharp or pointed</option><option value="rounded">Rounded</option>
      </select>
    </li>
    <li className="seg" aria-live="polite">
      <p className="footnote" style={{ margin: 0 }}>{shape === 'sharp' ? `Fit corner protectors on the ${listing.titleEn}'s corners a child can reach.` :
        shape === 'rounded' ? 'Rounded corners. Keep the table clear of play and crawling routes.' :
        'Check the tabletop for sharp corners within a child’s reach. If it has them, fit corner protectors.'}
        {shape !== 'rounded' && <> <a href="https://www.ikea.com/my/en/p/undvika-corner-bumper-white-00349024/" target="_blank" rel="noreferrer">Corner protectors at IKEA ↗</a></>}</p>
    </li>
  </>;
}

/** Under More checks: a baby or young child at home, and for a table, its corners. */
export function ChildCheck({ listing, placed }: { listing: Listing; placed: boolean }) {
  const on = useApp(s => s.household.youngChildren);
  const set = useApp(s => s.setHousehold);
  return <section className="check">
    <h3>Young children</h3>
    <ul className="seglist">
      <li className="seg row between">
        <label htmlFor="young-children">Baby or young child at home</label>
        <input id="young-children" className="switch" type="checkbox" role="switch" checked={on} onChange={e => set('youngChildren', e.target.checked)} />
      </li>
      {on && placed && isTable(listing) && <CornerCheck key={listing.id} listing={listing} />}
      {on && !isTable(listing) && <li className="seg"><p className="footnote" style={{ margin: 0 }}>Corner checks are for tables and desks.</p></li>}
    </ul>
  </section>;
}
