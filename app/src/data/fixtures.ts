// The example room, for people who want to look around before measuring their own.
// Typical numbers chosen by us, not measurements. The UI labels it as such everywhere.
import type { Room } from './types';

export const EXAMPLE_ROOM: Room = {
  id: 'example-room',
  name: 'Example room, 3.0 × 3.4 m (not measured)',
  source: 'EXAMPLE: typical values chosen by us, not measured. Create your own room to check a real fit.',
  placeholder: true,
  width: 300,
  depth: 340,
  ceiling: 270,
  floor: null,
  hasLift: null,
  doors: [{ id: 'door', label: 'Room door', wall: 0, offset: 210, width: 76, hinge: 'end', swingsIn: true }],
  windows: [{ id: 'win', wall: 2, offset: 110, width: 120, sill: 95, bearing: null }],
  // An example direction too: the window wall faces west, the side that gets the afternoon sun.
  heading: 270,
  fixed: [
    { id: 'bed', label: 'Bed', kind: 'bed', x: 45, y: 245, l: 190, w: 90, h: 45, rot: 270, accessDepth: 55, colour: '#d9d4ca' },
    { id: 'wardrobe', label: 'Wardrobe', kind: 'wardrobe', x: 272.5, y: 215, l: 90, w: 55, h: 190, rot: 90, accessDepth: 60, frontDoors: { width: 45, count: 2 }, colour: '#c8b9a2' },
  ],
};
