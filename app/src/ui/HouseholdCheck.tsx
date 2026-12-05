import { useState } from 'react';
import type { Listing } from '../data/types';
import type { Walkway } from '../muat/roomChecks';
import { isTable, mobilityTip } from '../muat/household';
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

export function HouseholdCheck({ listing, placed, route, hasDoor }: { listing: Listing; placed: boolean; route: Walkway | null; hasDoor: boolean }) {
  const options = useApp(s => s.household);
  const set = useApp(s => s.setHousehold);
  return <section>
    <h3>Household needs</h3>
    <label style={{ display: 'block' }}><input type="checkbox" checked={options.youngChildren} onChange={e => set('youngChildren', e.target.checked)} /> Baby or young child at home</label>
    <label style={{ display: 'block' }}><input type="checkbox" checked={options.mobility} onChange={e => set('mobility', e.target.checked)} /> Someone uses a wheelchair or needs extra walking space</label>
    {options.youngChildren && placed && isTable(listing) && <CornerCheck key={listing.id} listing={listing} />}
    {options.mobility && <div>
      <p aria-live="polite">{mobilityTip(route, hasDoor)}</p>
      <p>Keep clear floor space beside the bed and at the desk for approaching or transferring. Measure a clear turning area for the actual wheelchair. The route estimate checks width only.</p>
      <a href="https://www.access-board.gov/ada/guides/chapter-3-clear-floor-or-ground-space-and-turning-space/" target="_blank" rel="noreferrer">Wheelchair floor space and turning guide ↗</a>
    </div>}
  </section>;
}
