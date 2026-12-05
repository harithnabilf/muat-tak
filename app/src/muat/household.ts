import type { Listing } from '../data/types';
import { WHEELCHAIR_WALKWAY, type Walkway } from './roomChecks';

export function isTable(listing: Pick<Listing, 'kind' | 'titleEn' | 'titleOriginal'>) {
  if (listing.kind === 'desk') return true;
  if (listing.kind !== 'other') return false;
  return /\b(?:tables?|desks?|meja)\b|桌|枱/i.test(listing.titleEn + ' ' + listing.titleOriginal);
}

export function mobilityTip(route: Walkway | null, hasDoor: boolean) {
  if (!hasDoor) return 'Add the room door to estimate the routes from the entrance.';
  if (!route) return 'No route estimate is available. Measure the route to each piece of furniture.';
  if (route.width === null) return `No clear route to ${route.target} was found. Move furniture out of the approach and recheck.`;
  const width = Math.round(route.width);
  if (route.byDoor && route.width < WHEELCHAIR_WALKWAY.green) return `The door is the narrowest point on the way in, about ${width} cm. Moving furniture won't widen it: measure the door's clear opening with the door fully open.`;
  if (route.width < WHEELCHAIR_WALKWAY.green) return `The way to ${route.target} is about ${width} cm at its narrowest. Move furniture away from the pinch point and measure the doorway too. Try for ${WHEELCHAIR_WALKWAY.green} cm or the space the person's chair or walking aid needs.`;
  return `The narrowest estimated route is about ${width} cm, towards ${route.target}. Check it with the person's own wheelchair or walking aid.`;
}
