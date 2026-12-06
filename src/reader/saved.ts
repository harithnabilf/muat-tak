// One listing's text and what the reader made of it, saved so pasting exactly this text, or dropping exactly
// its screenshot (public/listings/demo-wardrobe.png, which shows the same text), reads at once and with no
// network (as the sample floor plan's reading is saved): the listing used in the demo. Kept exactly
// as the live reader returned it on 6 Dec 2026; it goes through the same checks as a live reading.
export const SAVED_LISTING = {
  text: 'Almari Pakaian 2 Pintu Kayu Moden - RM189. Saiz: 80cm (P) x 50cm (L) x 180cm (T). Perlu pasang sendiri (DIY). Penghantaran percuma Lembah Klang sahaja.',
  image: 'listings/demo-wardrobe.png',
  provider: 'Gemini',
  model: 'gemini-flash-lite-latest',
  raw: {
    platform: 'other', language: 'ms',
    titleOriginal: 'Almari Pakaian 2 Pintu Kayu Moden', titleEn: 'Modern 2-Door Wooden Wardrobe', kind: 'wardrobe',
    price: { value: 189, currency: 'MYR', quote: 'RM189' },
    assembled: { width: 80, depth: 50, height: 180, unit: 'cm', quote: '80cm (P) x 50cm (L) x 180cm (T)' },
    shipsAssembled: false, shipsAssembledQuote: 'Perlu pasang sendiri (DIY)',
    boxes: [],
    shippingFee: { value: 0, quote: 'Penghantaran percuma Lembah Klang sahaja' },
    upstairsFee: { value: null, quote: null },
    assemblyFee: { value: null, quote: null },
    missing: [
      { field: 'Shipping box size', askSellerOriginal: 'Berapakah saiz kotak pembungkusan untuk almari ini?', askSellerEn: 'What is the shipping box size for this wardrobe?' },
      { field: 'Box weight', askSellerOriginal: 'Berapakah berat kotak bagi almari ini?', askSellerEn: 'What is the weight of the box for this wardrobe?' },
      { field: 'Fee to carry it upstairs', askSellerOriginal: 'Adakah bayaran tambahan untuk mengangkat almari ini naik ke tingkat atas?', askSellerEn: 'Is there an extra fee to carry this wardrobe upstairs?' },
    ],
  },
};
