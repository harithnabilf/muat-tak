// Arranges the room off the main thread: trying every spot for every piece takes a second or two (more on a
// phone), and the page must keep answering meanwhile.
import { arrangeRoom, type Arranged, type ArrangePiece, type Needs } from '../muat/arrange';
import type { Room } from '../data/types';

export type ArrangeRequest = { room: Room; pieces: ArrangePiece[]; needs: Needs; preset?: Parameters<typeof arrangeRoom>[3] };
export type ArrangeReply = Arranged;

self.onmessage = (e: MessageEvent<ArrangeRequest>) => {
  const { room, pieces, needs, preset } = e.data;
  self.postMessage(arrangeRoom(room, pieces, needs, preset) satisfies ArrangeReply);
};
