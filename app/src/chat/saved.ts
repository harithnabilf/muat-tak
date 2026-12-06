// What Ask Muat Tak? answered to its four suggested questions, saved so a tap on one answers at once and
// with no network (as the sample floor plan's reading is saved). Kept exactly as the live chat returned them
// on 6 Dec 2026, asked from the single example room. The room check under each pick is still worked out
// for the room being looked at; "Ask again" and anything typed go to the live chat.
import type { ChatOutput } from '../../server/chat';

export const SAVED_ANSWERS: Record<string, Pick<ChatOutput, 'reply' | 'picks' | 'budgetRM' | 'model'>> = {
  'A wardrobe under RM300 for my small room': {
    reply: 'Here are a few wardrobe options within your budget that should work well for your room.',
    picks: [
      { id: 'lazada-3124084645', why: 'This flat-packed wardrobe has a shelf and hanger for your clothes and fits nicely within your budget.' },
      { id: 'lazada-essehome-wardrobe', why: 'Another flat-packed option that is very affordable and leaves plenty of room to spare.' },
      { id: 'lazada-3115750649', why: 'A slightly larger two-door wardrobe in a neutral beige that stays under your budget.' },
    ],
    budgetRM: 300,
    model: 'saved',
  },
  'A grey sofa for 3 that isn’t too deep': {
    reply: 'Here are some grey 3-seat sofas that are not too deep for you.',
    picks: [
      { id: 'lazada-4303720655', why: 'A grey 3-seat fabric sofa with a shallower depth for your space.' },
      { id: 'lazada-4149172350', why: 'A grey 3-seat PVC sofa that gives you a compact footprint.' },
      { id: 'lazada-4407913155', why: 'A grey 3-seat velvet sofa with a sleek, space-saving design.' },
    ],
    budgetRM: null,
    model: 'saved',
  },
  'A cheap study desk that fits my room': {
    reply: 'Here are the best study desks within your budget that will fit your room nicely.',
    picks: [
      { id: 'lazada-3479608774', why: 'The cheapest desk here, perfect if you are watching your spending.' },
      { id: 'lazada-4664024047', why: 'Includes a drawer and shelf for extra storage while keeping things compact.' },
      { id: 'lazada-kekee-desk', why: 'A standard straightforward design with great utility for studying.' },
    ],
    budgetRM: null,
    model: 'saved',
  },
  'A chest of drawers, 4th floor, no lift': {
    reply: 'Here are chest of drawers options that arrive flat-packed, making them much easier to carry up to your fourth floor.',
    picks: [
      { id: 'lazada-2180891343', why: 'The cheapest choice here and arrives flat-packed for easier stairs delivery.' },
      { id: 'lazada-2989770478', why: 'An extra-large four-drawer option that also arrives flat-packed.' },
    ],
    budgetRM: null,
    model: 'saved',
  },
};
