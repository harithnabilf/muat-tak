// The route and the room used by the demo.
// PLACEHOLDER values are typical numbers chosen by us, not measurements. The UI labels them as such,
// and they are replaced as soon as the team's tape-measure readings arrive in inbox/route and inbox/room.
import type { Meas, Route } from '../solver/types';
import type { Room } from './types';

const p = (value: number): Meas => ({ value, status: 'placeholder' });

export const PLACEHOLDER_ROUTE: Route = {
  id: 'placeholder-walkup',
  name: 'Typical walk-up, 4th floor, no lift',
  floor: 4,
  hasLift: false,
  source: 'PLACEHOLDER: typical values, not measured. Waiting for the team\'s tape-measure readings.',
  placeholder: true,
  segments: [
    { kind: 'opening', id: 'gate', label: 'Ground-floor gate', width: p(90), height: p(200) },
    { kind: 'corridor', id: 'lobby', label: 'Lobby to the stairs', width: p(120), ceiling: p(260) },
    { kind: 'flight', id: 'flight', label: 'Stair flights', width: p(100), riser: p(17), tread: p(25), headroom: p(210) },
    {
      kind: 'landing', id: 'landing', label: 'Half landing', depth: p(105), totalWidth: p(215), gap: p(15),
      divider: 'wall', railHeight: p(90), ceiling: p(270), repeat: 7,
    },
    { kind: 'opening', id: 'grille', label: 'Unit grille and door', width: p(82), height: p(200) },
    { kind: 'corner', id: 'hall', label: 'Hall corner to the room', widthIn: p(95), widthOut: p(90), ceiling: p(265) },
    { kind: 'opening', id: 'roomdoor', label: 'Room door', width: p(76), height: p(200) },
  ],
};

export const PLACEHOLDER_ROOM: Room = {
  id: 'placeholder-room',
  name: 'Typical rented room, 3.0 × 3.4 m',
  source: 'PLACEHOLDER: typical values, not measured. Waiting for a team member\'s room measurements.',
  placeholder: true,
  width: 300,
  depth: 340,
  ceiling: 270,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 210, width: 76, hinge: 'end', swingsIn: true }],
  windows: [{ id: 'win', wall: 2, offset: 110, width: 120, sill: 95, bearing: null }],
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 45, y: 245, l: 190, w: 90, h: 45, rot: 270, accessDepth: 55, colour: '#d9d4ca' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 272.5, y: 215, l: 90, w: 55, h: 190, rot: 90, accessDepth: 60, frontDoors: { width: 45, count: 2 }, colour: '#c8b9a2' },
  ],
};
