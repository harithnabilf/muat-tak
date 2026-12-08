// The name a listing is shown by: short, in sentence case, without the shop's capitals, colours or notes in
// brackets ("NAIJIA 3-seat fabric sofa, grey" is shown as "Naijia 3-seat sofa"). The listing keeps its full
// titles as data: the AI prompts, the checks that read a listing's words and the tests use those.
import type { Listing } from './types';

/** The Lazada catalogue's names. Its file is generated from the team's spreadsheet, so they are kept here. */
const CATALOGUE_NAMES: Record<string, string> = {
  'lazada-4303720655': 'Naijia 3-seat sofa',
  'lazada-4149172350': 'Kenzzo Khalifa sofa',
  'lazada-488964105': 'JFH sofa and stool',
  'lazada-4407913155': 'Ottawa velvet sofa',
  'lazada-3115750649': 'Comew 2-door wardrobe',
  'lazada-4808886715': 'Solid wood wardrobe',
  'lazada-4330715847': 'TW 2-door wardrobe',
  'lazada-3124084645': 'EsseHome wardrobe with shelf',
  'lazada-3479608774': 'Two-layer study table',
  'lazada-3668963537': 'Kekee desk with shelf',
  'lazada-3182551143': 'Lala desk with shelves',
  'lazada-4664024047': 'Study desk with drawer',
  'lazada-2004615672': 'Lucrezia Marino mattress',
  'lazada-4407159121': 'Casa rolled mattress',
  'lazada-4248384480': 'Lucrezia Vesper mattress',
  'lazada-4122292654': 'EC divan bed frame',
  'lazada-1573114435': 'Metal and wood bed frame',
  'lazada-1377686280': 'Ecolux Ivy divan bed',
  'lazada-4001671392': 'Naijia folding bed',
  'lazada-1439790221': 'KM metal bed frame',
  'lazada-3755318304': 'Iris bed with drawer',
  'lazada-972588723': '4-tier steel shelf',
  'lazada-3305328565': 'EsseHome 12-box bookshelf',
  'lazada-3370608207': 'Ston narrow bookshelf',
  'lazada-3474621639': 'Kekee low shelf',
  'lazada-2491806361': 'Okura 5-tier bookcase',
  'lazada-2989770478': 'EsseHome 4-drawer chest',
  'lazada-2180891343': 'Belle chest of drawers',
  'lazada-3484127095': 'Kekee 4-drawer cabinet',
  'lazada-4148325755': 'TW 4-drawer chest',
  'lazada-1707076057': 'Maya office chair',
  'lazada-3865211451': 'Ergonomic office chair',
  'lazada-4231159866': 'Airflex mesh chair',
  'lazada-520118108': 'Okura Nordic chair',
  'lazada-4001462309': 'Naijia TV cabinet',
  'lazada-3450685252': 'EsseHome TV cabinet',
  'lazada-866916457': 'Simona TV cabinet',
};

/** Short shop words kept in capitals (IKEA, TV, PVC, a brand's initials). */
const KEEP_CAPS = /^(IKEA|TV|PVC|LED|USB|MDF|UV|XL|XXL|[A-Z]{1,3}|[A-Z]&[A-Z])$/;

/** A name typed in or read from a screenshot, tidied the same way: capitals of four letters or more
 *  ("KLIPPAN") in sentence case, and notes in brackets left out. */
export function tidyName(title: string): string {
  const t = title
    .replace(/\s*[([][^)\]]*[)\]]/g, '')
    .split(/(\s+)/)
    .map((w) => (/^[A-Z][A-Z0-9'-]{3,}$/.test(w) && !KEEP_CAPS.test(w) ? w[0] + w.slice(1).toLowerCase() : w))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return t || title.trim();
}

/** The name to show for a listing: its own short name, the catalogue's, or its title tidied. */
export function displayName(l: Pick<Listing, 'id' | 'titleEn' | 'short'>): string {
  return l.short ?? CATALOGUE_NAMES[l.id] ?? tidyName(l.titleEn);
}
