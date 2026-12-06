// The switches over the 3D room (what to show on its floor) and the card each one adds to the side panel.
// Like a toolbar of toggles on Apple platforms: an icon with its name under it, the pressed one filled.
import { useMemo, type ReactNode } from 'react';
import { fengShuiGuide } from '../data/fengShuiGuide';
import type { Room } from '../data/types';
import type { Finding } from '../muat/fengShui';
import { fromDoorWall, roomHeading, suggestedPrayer } from '../muat/direction';
import { mobilityTip } from '../muat/household';
import { compassWords, newPrayer } from '../muat/prayer';
import { roomPlace, WINDOW_HEAD, WINDOW_SILL, type SunResult } from '../muat/sun';
import { doorWidths, turningSpace } from '../muat/layers';
import { WHEELCHAIR_TURN, WHEELCHAIR_WALKWAY, type MuatResult, type Placed } from '../muat/roomChecks';
import { useApp, useHasRoom, type Layers } from '../store';
import { StateBadge } from './bits';

const icon = (children: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const ICONS = {
  wheelchair: icon(<><circle cx="10" cy="4.2" r="1.7" fill="currentColor" stroke="none" /><path d="M10 7.5v5.5h5.5l2.5 5.5" /><path d="M7.2 10.6a5.6 5.6 0 1 0 8.3 6.4" /></>),
  fengShui: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 3a4.5 4.5 0 0 1 0 9a4.5 4.5 0 0 0 0 9" /><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="12" cy="16.5" r="1.1" /></>),
  sun: icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" /></>),
  qibla: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 5.5l2.6 6.5L12 18.5 9.4 12z" fill="currentColor" fillOpacity="0.25" /></>),
  children: icon(<><circle cx="12" cy="4.6" r="2.4" fill="currentColor" stroke="none" /><path d="M6.5 9.8l5.5 1.4 5.5-1.4M12 11.2v4.3M12 15.5l-3.4 5M12 15.5l3.4 5" /></>),
};

export type LayerId = 'wheelchair' | 'children' | keyof Layers;
export const NAMES: Record<LayerId, string> = { wheelchair: 'Wheelchair', children: 'Children', fengShui: 'Feng Shui', sun: 'Sun', qibla: 'Qibla' };
const HINTS: Record<LayerId, string> = {
  wheelchair: 'Someone uses a wheelchair: show where it can go, the door widths and room to turn',
  children: 'A baby or young child at home: show what can tip over, sharp corners and what a child could climb to a window',
  fengShui: 'Show Chinese Feng Shui (风水) placement tips on the room',
  sun: 'Show where the sun comes in and what gets hot',
  qibla: 'Show the qibla and a place to pray',
};

/** The layers this build offers, in order. */
export const LAYER_IDS: LayerId[] = ['wheelchair', 'children', 'fengShui', 'sun', 'qibla'];

/** Whether a need is switched on, and how to switch it: the wheelchair and children are the household's. */
export function useLayer() {
  const household = useApp((s) => s.household), setHousehold = useApp((s) => s.setHousehold);
  const layers = useApp((s) => s.layers), setLayer = useApp((s) => s.setLayer);
  const on = (id: LayerId) => (id === 'wheelchair' ? household.mobility : id === 'children' ? household.youngChildren : layers[id]);
  const set = (id: LayerId, v: boolean) => (id === 'wheelchair' ? setHousehold('mobility', v) : id === 'children' ? setHousehold('youngChildren', v) : setLayer(id, v));
  return { on, set };
}

export function LayerBar({ counts }: {
  /** Things to fix that a switched-on need found (shown as a badge on its switch). */
  counts?: Partial<Record<LayerId, number>>;
}) {
  const { on, set } = useLayer();
  return (
    <div className="layer-bar" role="group" aria-label="Your needs: show on the room">
      {LAYER_IDS.map((id) => {
        const n = on(id) ? counts?.[id] ?? 0 : 0;
        return (
          <button key={id} className={`layer-${id}`} aria-pressed={on(id)} onClick={() => set(id, !on(id))} title={HINTS[id]} aria-label={n ? `${NAMES[id]}, ${n} to fix` : undefined}>
            {ICONS[id]}
            <span>{NAMES[id]}</span>
            {n > 0 && <b className="layer-count" aria-hidden="true">{n}</b>}
          </button>
        );
      })}
    </div>
  );
}

export function CardHead({ id, children }: { id: LayerId; children?: ReactNode }) {
  const { set } = useLayer();
  const off = () => set(id, false);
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
      <p className="footnote">Green floor: the chair gets there on a way {WHEELCHAIR_WALKWAY.green} cm wide; amber: {WHEELCHAIR_WALKWAY.amber}–{WHEELCHAIR_WALKWAY.green} cm.</p>
      <details className="disclose">
        <summary>About this check</summary>
        <p className="footnote">
          Walkways are checked at {WHEELCHAIR_WALKWAY.green} cm and a turn needs a {WHEELCHAIR_TURN} cm circle: the figures of the Malaysian accessibility standard MS 1184, as quoted by the Malaysian Institute of Architects (PAM). Check with the person's own chair.{' '}
          <a href="https://www.access-board.gov/ada/guides/chapter-3-clear-floor-or-ground-space-and-turning-space/" target="_blank" rel="noreferrer">Wheelchair floor space and turning guide ↗</a>
        </p>
      </details>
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
      ) : <p>Nothing to point out in this layout.</p>}
      <p className="footnote">A cultural tradition, not a prediction.</p>
      <details className="disclose">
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

/** Asks for the room's direction when it isn't set: the sun and the qibla both need it. */
function NeedsDirection({ what }: { what: string }) {
  const own = useHasRoom(), anyRoom = useApp((s) => s.rooms.length > 0);
  return (
    <p className="small">
      {what} needs to know which way the room faces: one compass reading, facing the far wall, in step 7 of{' '}
      {own ? <a href="#/room">Edit room</a> : 'your room'}.
      {!own && (anyRoom ? ' Pick one of your rooms from the room menu first.' : <> <a href="#/room?new">Create your room</a> first.</>)}
    </p>
  );
}

export function QiblaCard({ room, result, placed }: { room: Room; result: MuatResult; placed: Placed | null }) {
  const own = useHasRoom(), setRoomPrayer = useApp((s) => s.setRoomPrayer);
  const s = useMemo(() => suggestedPrayer(room, placed), [room, placed]);
  const state = room.prayer ? (result.prayer?.state ?? 'unknown') : s?.spot ? (s.roomy ? 'yes' : 'close') : 'no';
  return (
    <div className="panel layer-card">
      <CardHead id="qibla" />
      {!s ? <NeedsDirection what="The qibla" /> : (
        <>
          <ul className="seglist">
            <li className="seg row between"><span>Qibla from {s.from}</span><span className="badge plain">{s.qibla}° {compassWords(s.qibla)}</span></li>
            <li className="seg row between"><span>A clear spot to pray</span><StateBadge state={state} text={state === 'yes' ? 'Clear spot' : state === 'close' ? 'Tight spot' : state === 'no' ? 'No clear spot' : 'Not set'} /></li>
          </ul>
          <p className="small">Facing the far wall from the door wall, the qibla is {fromDoorWall(s.angle)}.</p>
          {room.placeholder && <p className="footnote">The example room's direction is made up: its window wall faces west.</p>}
          {own && !room.prayer && s.spot && (
            <p><button className="btn" onClick={() => setRoomPrayer({ ...newPrayer(), heading: roomHeading(room), headingHow: 'typed' })}>Keep this spot clear</button></p>
          )}
          {own && room.prayer && <p className="footnote">The checks keep this spot clear. Change the city or the mat in <a href="#/room">Edit room</a>.</p>}
          <details className="disclose">
            <summary>About this check</summary>
            {own && !room.prayer && <p className="footnote">Kept, the checks say when new furniture would take the spot. The bearing is from Kuala Lumpur; choose your city in Edit room.</p>}
            <p className="footnote">The app finds floor space facing the direction set; it doesn't rule on the qibla. Phone compasses are thrown off by metal and wiring: check the arrow against a qibla sign or a nearby surau.</p>
          </details>
        </>
      )}
    </div>
  );
}

export function SunCard({ room, sun, hot, day, onCool }: {
  room: Room; sun: SunResult | null; hot: string[]; day: Date;
  /** Moves the new item to the best spot out of the afternoon sun; given when the sun is on it. */
  onCool?: () => void;
}) {
  const place = roomPlace(room);
  const date = day.toLocaleDateString('en-MY', { day: 'numeric', month: 'long', timeZone: 'Asia/Kuala_Lumpur' });
  return (
    <div className="panel layer-card">
      <CardHead id="sun" />
      {!sun ? <NeedsDirection what="The sun" /> : (
        <>
          <ul className="seglist">
            {sun.windows.map((w) => (
              <li key={w.id} className="seg row between">
                <span>Window {w.index + 1} faces {w.words}</span>
                <StateBadge state={w.afternoon ? 'close' : 'yes'} text={w.afternoon ? 'Afternoon sun' : w.morning ? 'Morning sun' : 'Little direct sun'} />
              </li>
            ))}
            {!room.windows.length && <li className="seg">No windows: no direct sun.</li>}
          </ul>
          {hot.length > 0 ? (
            <p className="small"><strong>In the afternoon sun:</strong> {hot.join(', ')}. Keep the bed, the desk and anything that fades out of the orange, or shade that window.</p>
          ) : sun.windows.some((w) => w.afternoon) ? <p className="small">Nothing stands in the afternoon sun.</p> : null}
          {onCool && <p><button className="btn" onClick={onCool}>Find a spot out of the afternoon sun</button></p>}
          <p className="footnote">Orange: the afternoon sun on the floor, the hottest part of the day. Yellow: the morning.</p>
          <details className="disclose">
            <summary>About this check</summary>
            <p className="footnote">
              Orange is where the sun reaches through the windows from when it crosses to the west until 6:30 pm.
              Malaysia's passive design guideline (BSEEP) advises windows facing north and south and as few as possible facing east and west,
              where the low sun shines straight in. Blinds, curtains or an awning on those keep the room cooler.
            </p>
            <p className="footnote">
              The sun's path over {place.name} on {date}{room.placeholder ? ", in the example room's made-up direction" : ''}. Windows are taken
              as {WINDOW_SILL}–{WINDOW_HEAD} cm above the floor where not measured, and furniture in the way doesn't cast its shade here.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
