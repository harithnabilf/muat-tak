// Saved real listings. IKEA values were read from ikea.com/my on 5 Dec 2026 (product pages,
// "Measurements" and "Packaging" sections). Nothing here is scraped live.
import type { Listing, ListingBox, Sourced } from './types';

const IKEA_SRC = 'IKEA Malaysia product page, read 5 Dec 2026';
const off = (value: number): Sourced<number> => ({ value, status: 'official', source: IKEA_SRC });
const unk = <T,>(source: string): Sourced<T> => ({ value: null, status: 'unknown', source });
const box = (label: string, w: number, h: number, l: number, kg: number, count = 1): ListingBox => ({
  label, l: off(l), w: off(w), h: off(h), kg: off(kg), count,
});

const IKEA_SHIPPING_NOTE = 'IKEA truck delivery is RM69, RM99 or RM149 depending on the postcode zone (plus 6% SST).';
const ikeaCommon = {
  platform: 'ikea' as const,
  currency: 'MYR' as const,
  shipsAssembled: { value: false, status: 'official', source: IKEA_SRC } as Sourced<boolean>,
  shipping: unk<number>('Zone depends on your postcode'),
  shippingNote: IKEA_SHIPPING_NOTE,
  upstairsFee: unk<number>('Worked out from your floor and lift'),
  assemblyFee: unk<number>('Optional: 10% of the product price'),
  mayStandOnEnd: unk<boolean>('IKEA does not say'),
  provenance: 'Saved from ikea.com/my on 5 Dec 2026',
};

export const LISTINGS: Listing[] = [
  {
    ...ikeaCommon,
    id: 'ikea-klippan',
    url: 'https://www.ikea.com/my/en/p/klippan-2-seat-sofa-bomstad-black-10399315/',
    titleOriginal: 'KLIPPAN 2-seat sofa, Bomstad black',
    titleEn: 'KLIPPAN 2-seat sofa',
    kind: 'sofa',
    price: off(1995),
    assembled: { l: off(177), w: off(88), h: off(66) },
    boxes: [box('KLIPPAN 2-seat sofa', 90, 39, 202, 49.18)],
    missing: [],
    colour: '#2b2b2e',
  },
  {
    ...ikeaCommon,
    id: 'ikea-glostad',
    url: 'https://www.ikea.com/my/en/p/glostad-2-seat-sofa-knisa-dark-grey-10489009/',
    titleOriginal: 'GLOSTAD 2-seat sofa, Knisa dark grey',
    titleEn: 'GLOSTAD 2-seat sofa (flat-pack)',
    kind: 'sofa',
    price: off(349),
    assembled: { l: off(121), w: off(78), h: unk('Page gives backrest height 68 cm, but no overall height') },
    boxes: [box('GLOSTAD 2-seat sofa', 66, 21, 118, 20.15)],
    missing: [{ field: 'Overall height', askSeller: { original: 'What is the overall height of the sofa?', en: 'What is the overall height of the sofa?' } }],
    colour: '#4a4d52',
  },
  {
    ...ikeaCommon,
    id: 'ikea-friheten',
    url: 'https://www.ikea.com/my/en/p/friheten-3-seat-sofa-bed-faringe-light-grey-40551226/',
    titleOriginal: 'FRIHETEN 3-seat sofa-bed, Faringe light grey',
    titleEn: 'FRIHETEN 3-seat sofa-bed',
    kind: 'sofa',
    price: off(1795),
    assembled: { l: off(225), w: off(105), h: off(83) },
    boxes: [box('FRIHETEN package 1', 91, 20, 206, 46.86), box('FRIHETEN package 2', 93, 36, 207, 56.45)],
    missing: [],
    colour: '#b9b6ae',
  },
  {
    ...ikeaCommon,
    id: 'ikea-billy',
    url: 'https://www.ikea.com/my/en/p/billy-bookcase-white-00522047/',
    titleOriginal: 'BILLY Bookcase, white, 80x28x202 cm',
    titleEn: 'BILLY bookcase',
    kind: 'bookcase',
    price: off(249),
    assembled: { l: off(80), w: off(28), h: off(202) },
    boxes: [box('BILLY bookcase', 29, 13, 206, 40.0)],
    missing: [],
    colour: '#f2f1ec',
  },
  {
    ...ikeaCommon,
    id: 'ikea-kleppstad',
    url: 'https://www.ikea.com/my/en/p/kleppstad-wardrobe-with-2-doors-white-10437237/',
    titleOriginal: 'KLEPPSTAD Wardrobe with 2 doors, white, 79x55x176 cm',
    titleEn: 'KLEPPSTAD 2-door wardrobe',
    kind: 'wardrobe',
    price: off(399),
    assembled: { l: off(79), w: off(55), h: off(176) },
    boxes: [box('KLEPPSTAD package 1', 56, 5, 181, 24.5), box('KLEPPSTAD package 2', 56, 6, 181, 30.74)],
    missing: [],
    colour: '#f4f4f2',
  },
  {
    ...ikeaCommon,
    id: 'ikea-lagkapten',
    url: 'https://www.ikea.com/my/en/p/lagkapten-adils-desk-white-s09416759/',
    titleOriginal: 'LAGKAPTEN / ADILS Desk, white, 120x60 cm',
    titleEn: 'LAGKAPTEN desk 120 × 60',
    kind: 'desk',
    price: off(149),
    assembled: { l: off(120), w: off(60), h: off(73) },
    boxes: [box('LAGKAPTEN table top', 60, 3, 120, 7.09), box('ADILS leg', 12, 6, 75, 0.86, 4)],
    missing: [],
    colour: '#f6f6f4',
  },
];

export function listingById(id: string): Listing | undefined {
  return LISTINGS.find((l) => l.id === id);
}
