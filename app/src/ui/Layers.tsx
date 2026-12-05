// The switches over the 3D room (what to show on its floor) and the card each one adds to the side panel.
// Like a toolbar of toggles on Apple platforms: an icon with its name under it, the pressed one filled.
import type { ReactNode } from 'react';
import { fengShuiGuide } from '../data/fengShuiGuide';
import type { Room } from '../data/types';
import type { Finding } from '../muat/fengShui';
import { mobilityTip } from '../muat/household';
import { doorWidths, turningSpace } from '../muat/layers';
import { WHEELCHAIR_TURN, WHEELCHAIR_WALKWAY, type MuatResult } from '../muat/roomChecks';
import { useApp, type Layers } from '../store';
import { StateBadge } from './bits';

const icon = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const ICONS = {
  wheelchair: icon(<><circle cx="10" cy="4.2" r="1.7" fill="currentColor" stroke="none" /><path d="M10 7.5v5.5h5.5l2.5 5.5" /><path d="M7.2 10.6a5.6 5.6 0 1 0 8.3 6.4" /></>),
  fengShui: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 3a4.5 4.5 0 0 1 0 9a4.5 4.5 0 0 0 0 9" /><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="12" cy="16.5" r="1.1" /></>),
  sun: icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></>),
  qibla: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 5.5l2.6 6.5L12 18.5 9.4 12z" fill="currentColor" fillOpacity="0.25" /></>),
};

type LayerId = 'wheelchair' | keyof Layers;
const NAMES: Record<LayerId, string> = { wheelchair: 'Wheelchair', fengShui: 'Feng Shui', sun: 'Sun', qibla: 'Qibla' };
const HINTS: Record<LayerId, string> = {
  wheelchair: 'Someone uses a wheelchair: show where it can go, the door widths and room to turn',
  fengShui: 'Show Chinese Feng Shui (风水) placement tips on the room',
  sun: 'Show where the sun comes in and what gets hot',
  qibla: 'Show the qibla and a place to pray',
};

/** The layers this build offers, in order. */
export const LAYER_IDS: LayerId[] = ['wheelchair', 'fengShui'];

export function LayerBar() {
  const mobility = useApp((s) => s.household.mobility), setHousehold = useApp((s) => s.setHousehold);
  const layers = useApp((s) => s.layers), setLayer = useApp((s) => s.setLayer);
  const on = (id: LayerId) => (id === 'wheelchair' ? mobility : layers[id]);
  const flip = (id: LayerId) => (id === 'wheelchair' ? setHousehold('mobility', !mobility) : setLayer(id, !layers[id]));
  return (
    <div className="layer-bar" role="toolbar" aria-label="Show on the room">
      {LAYER_IDS.map((id) => (
        <button key={id} aria-pressed={on(id)} onClick={() => flip(id)} title={HINTS[id]}>
          {ICONS[id]}
          <span>{NAMES[id]}</span>
        </button>
      ))}
    </div>
  );
}

function CardHead({ id, children }: { id: LayerId; children?: ReactNode }) {
  const setHousehold = useApp((s) => s.setHousehold), setLayer = useApp((s) => s.setLayer);
  const off = () => (id === 'wheelchair' ? setHousehold('mobility', false) : setLayer(id, false));
  return (
    <div className="layer-head">
      <span className="layer-icon">{ICONS[id]}</span>
      <h2>{children ?? NAMES[id]}</h2>
      <button className="link small" onClick={off} aria-label={`Hide ${NAMES[id]}`}>Hide</button>
    </div>
  );
}

export function WheelchairCard({ room, result }: { room: Room; result: MuatResult }) {
  const doors = doorWidths(room), turn = turningSpace(result);
  // Every walkway counts here, ones the room already had included: they are what the person meets.
  const narrowest = result.walkways.reduce<MuatResult['narrowest']>((m, w) => (m === null || (w.width ?? -1) < (m.width ?? -1) ? w : m), null);
  return (
    <div className="panel layer-card">
      <CardHead id="wheelchair" />
      <ul className="seglist">
        {doors.map((d) => (
          <li key={d.id} className="seg row between"><span>{d.label} width</span><StateBadge state={d.ok ? 'yes' : 'close'} text={d.ok ? `${d.width} cm` : `${d.width} cm · under ${WHEELCHAIR_WALKWAY.amber}`} /></li>
        ))}
        {turn && (
          <li className="seg row between"><span>Room to turn round</span><StateBadge state={turn.ok ? 'yes' : 'close'} text={turn.ok ? `${WHEELCHAIR_TURN} cm circle fits` : `${turn.d} cm of ${WHEELCHAIR_TURN}`} /></li>
        )}
      </ul>
      <p className="small" aria-live="polite">{mobilityTip(narrowest, room.doors.length > 0)}</p>
      <p className="small muted">
        Green floor: the chair gets there on a way {WHEELCHAIR_WALKWAY.green} cm wide; amber: {WHEELCHAIR_WALKWAY.amber}–{WHEELCHAIR_WALKWAY.green} cm. Walkways are checked
        at {WHEELCHAIR_WALKWAY.green} cm and a turn needs a {WHEELCHAIR_TURN} cm circle (Malaysian Standard MS 1184). Check with the person's own chair.
      </p>
      <a className="small" href="https://www.access-board.gov/ada/guides/chapter-3-clear-floor-or-ground-space-and-turning-space/" target="_blank" rel="noreferrer">Wheelchair floor space and turning guide ↗</a>
    </div>
  );
}

export function FengShuiCard({ findings }: { findings: Finding[] }) {
  return (
    <div className="panel layer-card">
      <CardHead id="fengShui">Feng Shui · 风水</CardHead>
      {findings.length ? (
        <ul className="seglist" aria-live="polite">
          {findings.map((f, i) => (
            <li key={i} className="seg">
              <div className="row between"><span className="name">{f.label}</span><StateBadge state={f.tone === 'good' ? 'yes' : 'close'} text={f.tone === 'good' ? 'Followed' : 'Tip'} /></div>
              <div className="detail">{f.text}</div>
            </li>
          ))}
        </ul>
      ) : <p className="small">Nothing to point out in this layout.</p>}
      <p className="small muted">A cultural tradition, not a prediction.</p>
      <details className="small">
        <summary>Check your room · 常见风水自查 ({fengShuiGuide.length})</summary>
        {fengShuiGuide.map((rule) => (
          <details key={rule.title} style={{ margin: '10px 0' }}>
            <summary>{rule.title}</summary><p>{rule.question}</p><p>{rule.meaning}</p><p>{rule.action}</p>
            <a href={rule.source} target="_blank" rel="noreferrer">Read source</a>
            {rule.other && <> · <a href={rule.other} target="_blank" rel="noreferrer">Another school’s view</a></>}
          </details>
        ))}
      </details>
    </div>
  );
}
