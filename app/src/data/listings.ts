// Saved real listings. IKEA values were read from ikea.com/my on 5 Dec 2026 (product pages,
// "Measurements" and "Packaging" sections). Lazada values were read from each seller's own size
// images and text, and prices from the live page for a KL postcode (50450) on 5 Dec 2026 about
// 15:05-15:10 MYT; Lazada prices change during the day. Nothing here is scraped live.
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
    model: { glb: 'models/ikea-klippan-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/4da0ff826b1044558a313d969c6cb188' },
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
    model: { glb: 'models/ikea-glostad-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/a75dd993d58e48bc8ae1081e5451969c' },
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
    model: { glb: 'models/ikea-friheten-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/0f00259c15bd495180bedf87e2be4cc6' },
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
    model: { glb: 'models/ikea-billy-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/c7cc92bcd6244ad6ae1ca40497a2f9b0' },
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
    model: { glb: 'models/ikea-kleppstad-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/a9aea0bb91654553a594d8d88e4ac309' },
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
    model: { glb: 'models/ikea-lagkapten-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/b6a96a184fea48448ee32644d28060be' },
  },
];

// ---------- Lazada Malaysia ----------
const LZ_READ = 'Lazada page, read 5 Dec 2026 about 15:10 MYT for a KL postcode; prices change during the day';
const st = (value: number, source: string): Sourced<number> => ({ value, status: 'stated', source });
const notStated = <T,>(what = 'The listing does not say'): Sourced<T> => ({ value: null, status: 'unknown', source: what });
const unknownBox = (): ListingBox => ({ label: 'Shipping box (size not stated)', l: notStated(), w: notStated(), h: notStated(), kg: notStated(), count: 1 });
const ASK_BOX = { field: 'Shipping box size', askSeller: { original: 'Berapa kotak, dan berapa saiz (panjang × lebar × tinggi) serta berat setiap kotak semasa dihantar?', en: 'How many boxes does it come in, and what is the size (length × width × height) and weight of each?' } };
const lazadaCommon = {
  platform: 'lazada' as const,
  currency: 'MYR' as const,
  boxes: [unknownBox()],
  mayStandOnEnd: notStated<boolean>(),
  provenance: "Saved from lazada.com.my on 5 Dec 2026 (the team's saved page and photos; price read on the live page)",
};

LISTINGS.push(
  {
    ...lazadaCommon,
    id: 'lazada-unico-alisa',
    url: 'https://www.lazada.com.my/products/pdp-i1679402231.html',
    titleOriginal: 'UNICO ALISA 3 SEATER + STOOL FABRIC SOFA SET (COLOUR GREY BLACK)',
    titleEn: 'UNICO ALISA 3-seat sofa + stool',
    kind: 'sofa',
    price: st(839, `${LZ_READ} (was RM1,388)`),
    assembled: {
      l: st(202, 'Seller\'s "Product Dimensions" image: 202 cm'),
      w: st(84, 'Seller\'s "Product Dimensions" image: 84 cm'),
      h: st(75, 'Seller\'s "Product Dimensions" image: 75 cm'),
    },
    shipsAssembled: notStated<boolean>(),
    shipping: st(0, 'Seller\'s banner: "Free delivery" (T&C) to KL, Putrajaya, Selangor, Negeri Sembilan, Melaka and Johor'),
    shippingNote: 'Free only to KL, Putrajaya, Selangor, Negeri Sembilan, Melaka and Johor (not Mersing, Desaru or Endau); terms apply. Seller\'s own fleet, 4 to 14 days.',
    upstairsFee: notStated<number>(),
    assemblyFee: notStated<number>(),
    missing: [
      { field: 'Ships assembled?', askSeller: { original: 'Sofa ini dihantar dalam keadaan siap dipasang, atau perlu dipasang sendiri?', en: 'Does the sofa arrive assembled, or do I put it together?' } },
      ASK_BOX,
    ],
    colour: '#4a4c51',
    model: { glb: 'models/unico-alisa-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/8119e984dfb0426e84fd3ecb8e8063a3' },
  },
  {
    ...lazadaCommon,
    id: 'lazada-essehome-wardrobe',
    url: 'https://www.lazada.com.my/products/pdp-i4107255566.html',
    titleOriginal: '[178CM] EsseHome 2 Door 2 Drawer Wardrobe Cabinet Cupboard Storage Almari Baju Almari 2 Laci',
    titleEn: 'EsseHome 2-door wardrobe, 178 cm',
    kind: 'wardrobe',
    price: st(100.04, `${LZ_READ}; variant "2 Drawer - White"`),
    assembled: {
      l: st(60, 'Seller\'s specifications image: "(L)60x (W) 42 x (H) 178" cm'),
      w: st(42, 'Seller\'s specifications image: "(L)60x (W) 42 x (H) 178" cm'),
      h: st(178, 'Seller\'s specifications image: "(L)60x (W) 42 x (H) 178" cm'),
    },
    shipsAssembled: { value: false, status: 'stated', source: 'Seller\'s specifications image: "ADULT ASSEMBLY REQUIRED"' },
    shipping: notStated<number>('Lazada shows "Seller\'s Own Fleet" and no fee for a KL postcode'),
    shippingNote: 'Seller\'s own fleet, 3 to 10 working days. Langkawi pays extra. Confirm the fee at checkout.',
    upstairsFee: notStated<number>('Seller\'s FAQ image: "Delivery ke Ground Floor sahaja, naik tingkat ada cas tambahan" (ground floor only; upstairs costs extra, amount not given)'),
    assemblyFee: notStated<number>('No assembly service offered: you build it (the seller says two people)'),
    missing: [ASK_BOX],
    colour: '#f4f4f2',
    model: { glb: 'models/lazada-essehome-wardrobe-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/361c4b88b29b4c86840312df360a7261' },
  },
  {
    ...lazadaCommon,
    id: 'lazada-kekee-desk',
    url: 'https://www.lazada.com.my/products/pdp-i3668999271.html',
    titleOriginal: 'KEKEE/120CM Writing Table Home Office Desks Computer table Modern Simple Study Table Meja Belajar Meja Komputer White学习桌',
    titleEn: 'KEKEE study desk 120 × 60',
    kind: 'desk',
    price: st(93.73, `${LZ_READ}; variant "White 120*60*73cm"`),
    assembled: {
      l: st(120, 'Variant "White 120*60*73cm" and the seller\'s size image'),
      w: st(60, 'Variant "White 120*60*73cm" and the seller\'s size image'),
      h: st(73, 'Variant "White 120*60*73cm" and the seller\'s size image'),
    },
    shipsAssembled: { value: false, status: 'stated', source: 'Listing text: "Pre-drilled holes for legs, for easy assembly."' },
    shipping: st(8, 'Lazada page: "Standard, with shipping fee RM8.00" to a KL postcode (50450), read 5 Dec 2026'),
    shippingNote: 'Courier, 2 to 4 working days. The fee may differ for other postcodes.',
    upstairsFee: notStated<number>('Courier delivery; the listing does not say'),
    assemblyFee: notStated<number>('No assembly service offered: the four legs screw in'),
    missing: [ASK_BOX],
    colour: '#f6f6f4',
    model: { glb: 'models/lazada-kekee-desk-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/529dab03123e47b298fad929d57045e8' },
  },
  {
    ...lazadaCommon,
    id: 'lazada-oskar-sofa',
    url: 'https://www.lazada.com.my/products/pdp-i539036304.html',
    titleOriginal: 'F&F : OSKAR 3 Seater Fabric Sofa / Sofa 3 Seater / Sofa Set / Sofa Murah / Sofa Ruang Tamu / Sofa 2 Seater',
    titleEn: 'F&F OSKAR 3-seat sofa (flat-pack)',
    kind: 'sofa',
    price: st(482.8, `${LZ_READ}; variant "Grey - 3 seater" (was RM532.90)`),
    assembled: {
      l: st(165, 'Seller\'s "OSKAR Sofa Dimension" image: 3 seater length 165 cm'),
      w: st(80, 'Seller\'s "OSKAR Sofa Dimension" image: 80 cm'),
      h: st(63, 'Seller\'s "OSKAR Sofa Dimension" image: 63 cm'),
    },
    shipsAssembled: { value: false, status: 'stated', source: 'Listing text: "Assembly Required: Yes"' },
    shipping: notStated<number>('Lazada shows "Seller\'s Own Fleet" and no fee for a KL postcode'),
    shippingNote: 'Selangor and KL by the seller\'s own team, other states by courier; no East Malaysia or Langkawi. Confirm the fee at checkout.',
    upstairsFee: notStated<number>(),
    assemblyFee: st(30, 'Listing text: "INSTALLATION service may have ADDITIONAL Charges RM 30", Klang Valley only'),
    missing: [ASK_BOX],
    colour: '#7d8084',
    model: { glb: 'models/lazada-oskar-sofa-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/9a296e536e81485996b616251e6607dd' },
  },
  {
    ...lazadaCommon,
    id: 'lazada-spinarez-mattress',
    url: 'https://www.lazada.com.my/products/pdp-i2947889184.html',
    titleOriginal: 'SpinaRez Comfort360 Mattress 10 inch Inner Coil Spring System (King/Queen/Super Single/Single)',
    titleEn: 'SpinaRez Comfort360 queen mattress',
    kind: 'bed',
    price: st(310.02, `${LZ_READ}; size "Queen"`),
    assembled: {
      l: st(190, 'Seller\'s "Mattress size" image: Queen 5ft, 150 × 190 cm'),
      w: st(150, 'Seller\'s "Mattress size" image: Queen 5ft, 150 × 190 cm'),
      h: st(25.4, 'Seller\'s "Mattress size" image: H25.4CM'),
    },
    shipsAssembled: notStated<boolean>('The listing does not say whether it comes rolled or flat'),
    shipping: st(0, 'Listing notice: "FREE SHIPPING if shipping address is available"'),
    shippingNote: 'Free only if your address is in their area: no East Malaysia, FELDA, highland or island areas (some of Penang Island only).',
    upstairsFee: notStated<number>('Listing: apartments get delivery "towards unit\'s doorstep via elevator"; homes with no lift are not mentioned'),
    assemblyFee: { value: 0, status: 'estimated', source: 'A mattress has nothing to assemble' },
    missing: [{ field: 'Packed size', askSeller: { original: 'Tilam ini dihantar dalam gulungan (vakum) atau rata? Berapa saiz dan berat bungkusannya?', en: 'Does the mattress come rolled (vacuum-packed) or flat? What is the size and weight of the package?' } }],
    colour: '#f1eee8',
    model: { glb: 'models/lazada-spinarez-mattress-hi3d.glb', hi3dLink: 'https://www.hi3d.ai/3d-model/8e4b839f71c4405ea3526c263432b92b' },
  },
);

export function listingById(id: string): Listing | undefined {
  return LISTINGS.find((l) => l.id === id);
}
