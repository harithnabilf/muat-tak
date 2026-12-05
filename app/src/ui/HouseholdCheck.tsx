import { useState } from 'react';
import type { Listing } from '../data/types';
import { isTable } from '../muat/household';
import { useApp } from '../store';

function CornerCheck({ listing }: { listing: Listing }) {
  const [shape, setShape] = useState('unknown');
  return <div>
    <p><strong>{listing.titleEn || listing.titleOriginal}</strong></p>
    <label>Table corners <select value={shape} onChange={e => setShape(e.target.value)}>
      <option value="unknown">Check the product</option><option value="sharp">Sharp or pointed</option><option value="rounded">Rounded</option>
    </select></label>
    <div aria-live="polite">
      <p>{shape === 'sharp' ? 'Sharp corners confirmed. Consider fitting corner protectors on exposed corners within a child’s reach.' :
        shape === 'rounded' ? 'Rounded corners selected. Keep the table clear of play and crawling routes.' :
        'Check the actual tabletop for sharp corners within a child’s reach. If present, consider a compatible corner protector.'}</p>
      {shape !== 'rounded' && <a href="https://www.ikea.com/my/en/p/undvika-corner-bumper-white-00349024/" target="_blank" rel="noreferrer">Buy corner protectors at IKEA Malaysia ↗</a>}
    </div>
  </div>;
}

/** Under More checks: a baby or young child at home, and for a table, its corners. */
export function ChildCheck({ listing, placed }: { listing: Listing; placed: boolean }) {
  const on = useApp(s => s.household.youngChildren);
  const set = useApp(s => s.setHousehold);
  return <section style={{ marginTop: 16 }}>
    <h3>Young children</h3>
    <label style={{ display: 'block' }}><input type="checkbox" checked={on} onChange={e => set('youngChildren', e.target.checked)} /> Baby or young child at home</label>
    {on && placed && isTable(listing) && <CornerCheck key={listing.id} listing={listing} />}
    {on && !isTable(listing) && <p className="small muted">Corner checks are for tables and desks.</p>}
  </section>;
}
