// Builds the Muat Tak? pitch deck (.pptx). PDF and slide images come from PowerPoint (export.ps1).
//   NODE_PATH=<folder with pptxgenjs> node build.cjs <applyTheme.js path>
// Anything marked PENDING waits for the team's data: survey, measured route and room, physical
// carry test, user tests, Hi3D models. Never fill those in with guesses.
const path = require('path');
const pptxgen = require('pptxgenjs');
const { applyTheme } = require(process.argv[2]);

const IMG = (f) => path.join(__dirname, 'img', f);
const OUT = path.join(__dirname, 'Muat-Tak-pitch.pptx');

const THEME = {
  name: 'Muat Tak',
  headFontFace: 'Arial',
  bodyFontFace: 'Arial',
  colors: {
    dk1: '1D1D1F', lt1: 'FFFFFF', dk2: '6E6E73', lt2: 'F5F5F7',
    accent1: '0071E3', // interactive blue, used sparingly
    accent2: '1D7D3A', // yes
    accent3: '0A6E7A', // yes, with handling
    accent4: 'A05A00', // too close to call
    accent5: 'C8001A', // no
    accent6: '6E6E73', // unknown
    hlink: '0066CC', folHlink: '6E6E73',
  },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Muat Tak? Will it fit?';
pres.author = 'Team UKM';
const C = pres.SchemeColor;
const W = 13.333, M = 0.6;

pres.defineSlideMaster({
  title: 'DARK',
  background: { color: '000000' },
  objects: [],
});
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: 'FFFFFF' },
  margin: [0.5, 0.6, 0.5, 0.6],
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: M, y: 0.42, w: W - 2 * M, h: 0.95, fontSize: 34, bold: true, color: C.text1, valign: 'top', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'Muat Tak?', options: { x: M, y: 7.05, w: 3, h: 0.3, fontSize: 10, color: C.text2, margin: 0 } } },
  ],
  slideNumber: { x: W - M - 0.5, y: 7.05, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, align: 'right' },
});

const sec = (title) => pres.addSection({ title });
const text = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, fontSize: 16, color: C.text1, valign: 'top', ...o });
const card = (s, x, y, w, h, fill = C.background2, name) =>
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.18, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: name });
const pending = (s, x, y, w, h, label) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.18, fill: { color: 'FFF7E8' }, line: { color: 'E8A33D', width: 1.25, dashType: 'dash' }, objectName: 'pending' });
  text(s, label, { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: h - 0.4, fontSize: 14, color: '8A4B00' });
};
const STATES = [
  ['✓', 'Yes', C.accent2, 'E8F5EC'],
  ['✓', 'Yes, with handling', C.accent3, 'E3F3F5'],
  ['≈', 'Too close to call', C.accent4, 'FFF3E0'],
  ['✕', 'No', C.accent5, 'FDECEE'],
  ['?', 'Unknown: ask', C.accent6, 'F2F2F4'],
];

// 1. Title -----------------------------------------------------------------------------------
sec('Opening');
{
  const s = pres.addSlide({ masterName: 'DARK', sectionTitle: 'Opening' });
  text(s, 'ATOX × TAMAPUSC Malaysia AI Hackathon 2026  ·  Hi3D Special Track', { x: M, y: 0.6, w: 7, h: 0.4, fontSize: 14, color: 'A1A1A6' });
  text(s, 'Muat Tak?', { x: M, y: 2.1, w: 6.6, h: 1.4, fontSize: 80, bold: true, color: 'FFFFFF', fontFace: 'Arial' });
  text(s, 'Will it fit? Three answers before you pay for furniture online: will the box get up your stairs, will it fit your room, and what will it really cost at your door.',
    { x: M, y: 3.6, w: 5.9, h: 1.6, fontSize: 20, color: 'D2D2D7' });
  text(s, 'Team UKM  ·  MY-82', { x: M, y: 6.5, w: 5, h: 0.4, fontSize: 14, color: 'A1A1A6' });
  s.addImage({ path: IMG('stairs.png'), x: 7.0, y: 0.75, w: 5.75, h: 4.8, sizing: { type: 'cover', w: 5.75, h: 4.8 }, altText: 'A flat-pack sofa box turning at a stair landing in the Muat Tak? stairwell view', objectName: 'hero' });
  text(s, 'A flat-pack sofa box turning at a half landing. Stairwell numbers are placeholders until our measured one is in.', { x: 7.0, y: 5.7, w: 5.75, h: 0.6, fontSize: 11, color: '86868B' });
  s.addNotes('Open on the box at the landing. One line: "Muat Tak?" is what every Malaysian renter asks before buying a sofa online. We answer it three ways, before you pay.');
}

// 2. The problem -----------------------------------------------------------------------------
sec('Problem');
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Problem' });
  s.addText('It can fit the room and still jam on the stairs', { placeholder: 'title' });
  text(s, 'For example: a student renting a room on the 4th floor of a walk-up, no lift, finds a sofa on Taobao. The listing gives the sofa\'s size. It may not say how big the box is, whether it can stand on end, or what carrying it up four floors costs.',
    { x: M, y: 1.55, w: 4.6, h: 2.6, fontSize: 18, color: C.text1 });
  text(s, 'Assembled size and box size are different things. Room fit needs one, the stairs need the other, and the price needs both.',
    { x: M, y: 4.35, w: 4.6, h: 1.3, fontSize: 16, color: C.text2 });
  const gx = 5.6, gw = 3.45, gh = 2.45, gap = 0.3, gy = 1.55;
  const stat = (x, y, big, small, src) => {
    card(s, x, y, gw, gh);
    text(s, big, { x: x + 0.3, y: y + 0.25, w: gw - 0.6, h: 0.85, fontSize: 38, bold: true });
    text(s, small, { x: x + 0.3, y: y + 1.1, w: gw - 0.6, h: 0.85, fontSize: 14 });
    text(s, src, { x: x + 0.3, y: y + gh - 0.5, w: gw - 0.6, h: 0.35, fontSize: 10, color: C.text2 });
  };
  stat(gx, gy, '19.7%', 'of Malaysians live in rented living quarters.', 'DOSM statement, reported by The Edge');
  stat(gx + gw + gap, gy, 'RM98', 'IKEA\'s flat no-lift fee for floors 3 to 5. It does not carry up the stairs above the 5th.', 'IKEA Malaysia delivery page, read 5 Dec 2026');
  card(s, gx, gy + gh + gap, gw, gh);
  text(s, '“Confirm accessibility for narrow staircases or elevators in advance.”', { x: gx + 0.3, y: gy + gh + gap + 0.25, w: gw - 0.6, h: 1.3, fontSize: 17, italic: true });
  text(s, 'Taobao\'s own guide to shipping bulky items to Malaysia. It also warns that returning a bulky item by courier can be prohibitively expensive.', { x: gx + 0.3, y: gy + gh + gap + 1.35, w: gw - 0.6, h: 0.9, fontSize: 11, color: C.text2 });
  pending(s, gx + gw + gap, gy + gh + gap, gw, gh, 'PENDING: our survey of renters at the hackathon (n = __). Fill in the headline result here, and lead the pitch with it.');
  s.addNotes('Lead with the survey number once it is in. Keep measured and expected apart: the survey is a convenience sample of hackathon participants. The DOSM figure is as reported by The Edge.');
}

// 3. Three answers ---------------------------------------------------------------------------
sec('Product');
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Product' });
  s.addText('Paste a listing. Get three answers.', { placeholder: 'title' });
  const cols = [
    ['Lepas', 'gets in', 'Will every shipping box get through the gate, the stairs, the landings and the doors?', 'Path search on your measured route'],
    ['Muat', 'fits', 'Assembled, does it fit your room without blocking a door or the walkway?', 'Clearance checks on your room plan'],
    ['Berbaloi', 'worth it', 'What does it really cost, delivered to your floor?', 'Arithmetic on stated, official and unknown fees'],
  ];
  const cw = (W - 2 * M - 2 * 0.35) / 3;
  cols.forEach(([word, gloss, q, how], i) => {
    const x = M + i * (cw + 0.35), y = 1.6;
    card(s, x, y, cw, 3.15);
    text(s, [{ text: word, options: { bold: true, fontSize: 32 } }, { text: `  ${gloss}`, options: { fontSize: 16, color: C.text2 } }], { x: x + 0.35, y: y + 0.3, w: cw - 0.7, h: 0.7 });
    text(s, q, { x: x + 0.35, y: y + 1.1, w: cw - 0.7, h: 1.2, fontSize: 17 });
    text(s, how, { x: x + 0.35, y: y + 2.45, w: cw - 0.7, h: 0.5, fontSize: 13, color: C.text2 });
  });
  text(s, 'Every answer is one of five states', { x: M, y: 5.05, w: 6, h: 0.4, fontSize: 14, bold: true, color: C.text2 });
  let x = M;
  for (const [sym, word, col, bg] of STATES) {
    const w = 0.8 + word.length * 0.125;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 5.5, w, h: 0.5, rectRadius: 0.25, fill: { color: bg }, line: { color: bg, width: 0 } });
    text(s, `${sym}  ${word}`, { x: x + 0.18, y: 5.5, w: w - 0.2, h: 0.5, fontSize: 15, bold: true, color: col, valign: 'middle' });
    x += w + 0.2;
  }
  text(s, 'Unknown is an answer. It names exactly what to measure, or what to ask the seller, and is never rounded up to yes.', { x: M, y: 6.2, w: W - 2 * M, h: 0.5, fontSize: 15, color: C.text1 });
  s.addNotes('Malay words because this is a Malaysian problem; English gloss under each. Show the five states: the honest ones (too close to call, unknown) are the point.');
}

// 4. Lepas -----------------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Product' });
  s.addText('Lepas: will the box get up the stairs?', { placeholder: 'title' });
  s.addImage({ path: IMG('stairs.png'), x: M, y: 1.5, w: 6.13, h: 5.0, altText: 'The stairwell view: a box turning at a half landing between two flights', objectName: 'stairs' });
  text(s, 'Stairwell numbers are placeholders until our measured one is in.', { x: M, y: 6.6, w: 6.13, h: 0.3, fontSize: 11, color: C.text2 });
  const x = 7.35, w = W - M - x;
  text(s, 'At each landing it tries every slide and turn of the box, in 2.5 cm and 1.5° steps, carried level, on end, or over the rail.', { x, y: 1.55, w, h: 1.2, fontSize: 17 });
  text(s, 'Each move is checked against the exact space the box sweeps. So a path it finds is a real path.', { x, y: 2.85, w, h: 0.9, fontSize: 17 });
  card(s, x, 3.95, w, 1.75);
  text(s, '6 to 7.5 cm', { x: x + 0.3, y: 4.12, w: w - 0.6, h: 0.65, fontSize: 32, bold: true });
  text(s, 'short of the exact limit on six test corners, and never past it. So inside 8 cm it says "too close to call", not "no".', { x: x + 0.3, y: 4.8, w: w - 0.6, h: 0.85, fontSize: 13, color: C.text2 });
  text(s, 'It also tells you the longest box your stairs take, once, so every other listing is checked against it.', { x, y: 5.9, w, h: 0.8, fontSize: 15, color: C.text1 });
  s.addNotes('Demo: press Send it up. Say what it does not model: tilting the box along the slope. A fail is a warning; a pass is proven.');
}

// 5. Muat ------------------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Product' });
  s.addText('Muat: will it fit the room you already live in?', { placeholder: 'title' });
  const x0 = M, w0 = 5.9;
  text(s, 'Drag it into your room at true scale. Door and wardrobe swings and the walkway widths update as you move it.', { x: x0, y: 1.55, w: w0, h: 1.2, fontSize: 17 });
  text(s, '"Find best spot" tries every wall position and turn, and keeps the one that blocks nothing.', { x: x0, y: 2.85, w: w0, h: 0.9, fontSize: 17 });
  text(s, 'The 3D model sits inside the item\'s true size box. If the model\'s proportions disagree with the listed size, it says so.', { x: x0, y: 3.85, w: w0, h: 1.1, fontSize: 17 });
  pending(s, x0, 5.15, w0, 1.5, 'PENDING: our Hi3D models from the workshop, with share links and process screenshots. Until then the furniture is drawn from the listed sizes, and labelled that way.');
  s.addImage({ path: IMG('room.png'), x: 6.96, y: 1.5, w: 5.77, h: 5.1, altText: 'A rented room in 3D with a bed, wardrobe and a new sofa whose position stops the room door opening, shown in red', objectName: 'room' });
  text(s, 'Room numbers are placeholders until we measure a real rented room.', { x: 6.96, y: 6.7, w: 5.77, h: 0.3, fontSize: 11, color: C.text2 });
  s.addNotes('Demo: drag the sofa; the door arc turns red ("opens only 0°"). Press Find best spot. Walkway colours (60 and 45 cm) are our defaults, not a standard. Room is a placeholder until the team measures one.');
}

// 6. Berbaloi --------------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'Product' });
  s.addText('Berbaloi: what it costs at your door', { placeholder: 'title' });
  s.addImage({ path: IMG('cost.png'), x: M, y: 1.5, w: 4.95, h: 5.32, altText: 'The landed cost card: item price, truck delivery unknown, no-lift fee RM98, subtotal RM2,093+', objectName: 'cost' });
  const x = 6.1, w = W - M - x;
  text(s, 'Price, delivery and the fee for carrying it to your floor. Yuan prices are converted at Bank Negara Malaysia\'s rate, with its date.', { x, y: 1.55, w, h: 1.2, fontSize: 17 });
  card(s, x, 2.95, w, 1.9);
  text(s, 'A subtotal, never a fake total', { x: x + 0.3, y: 3.12, w: w - 0.6, h: 0.55, fontSize: 24, bold: true });
  text(s, 'If any fee is unknown, the number says so. KLIPPAN to a 4th floor with no lift: RM1,995 + RM98 no-lift fee + a truck fee that depends on your postcode.', { x: x + 0.3, y: 3.72, w: w - 0.6, h: 1.05, fontSize: 14, color: C.text2 });
  text(s, 'Whatever the listing leaves out becomes a question for the seller, drafted in the listing\'s language: Chinese for Taobao, Malay or English otherwise.', { x, y: 5.1, w, h: 1.2, fontSize: 17 });
  s.addNotes('Prices and fees are official IKEA Malaysia values read on 5 Dec 2026. Taobao listings get the BNM CNY rate with its date.');
}

// 7. AI and maths ----------------------------------------------------------------------------
sec('How it works');
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'How it works' });
  s.addText('AI reads the listing. Code makes the call.', { placeholder: 'title' });
  const cw = (W - 2 * M - 0.4) / 2, y = 1.6, h = 3.35;
  card(s, M, y, cw, h, C.background2);
  text(s, 'AI reads', { x: M + 0.35, y: y + 0.3, w: cw - 0.7, h: 0.6, fontSize: 26, bold: true });
  text(s, [
    { text: 'Listing screenshots or text in any language become sizes, boxes, weights and fees, each with the words it was read from.', options: { bullet: true, breakLine: true } },
    { text: 'Product photos become 3D models with Hi3D.', options: { bullet: true, breakLine: true } },
    { text: 'Missing details become questions to the seller, in their language.', options: { bullet: true } },
  ], { x: M + 0.35, y: y + 1.0, w: cw - 0.7, h: 2.2, fontSize: 16, paraSpaceAfter: 8 });
  const x2 = M + cw + 0.4;
  card(s, x2, y, cw, h, C.text1);
  text(s, 'Code decides', { x: x2 + 0.35, y: y + 0.3, w: cw - 0.7, h: 0.6, fontSize: 26, bold: true, color: 'FFFFFF' });
  text(s, [
    { text: 'Lepas, Muat and Berbaloi are deterministic. No language model decides a verdict.', options: { bullet: true, breakLine: true } },
    { text: 'Every number on screen can be traced to a measurement, the listing, or an official page.', options: { bullet: true, breakLine: true } },
    { text: 'Read values are checked: units converted, implausible or part sizes dropped, never shown as fact.', options: { bullet: true } },
  ], { x: x2 + 0.35, y: y + 1.0, w: cw - 0.7, h: 2.2, fontSize: 16, color: 'F5F5F7', paraSpaceAfter: 8 });
  const sy = 5.3, sw = (W - 2 * M - 2 * 0.35) / 3;
  [['12 / 12', 'box sizes and weights read right from six IKEA product pages'], ['Free tiers', 'Gemini first, then Mistral and OpenRouter if one fails; keys stay on our server'], ['Offline', 'saved listings, the solver and the 3D views run with no network']].forEach(([big, small], i) => {
    const x = M + i * (sw + 0.35);
    text(s, big, { x, y: sy, w: sw, h: 0.6, fontSize: 28, bold: true });
    text(s, small, { x, y: sy + 0.62, w: sw, h: 0.75, fontSize: 13, color: C.text2 });
  });
  s.addNotes('Reader accuracy: IKEA publishes package sizes, which gave us ground truth. Two fixes were made on that same set, so it is a check, not an unbiased test. The fresh test is the team\'s Taobao screenshots.');
}

// 8. Tested, and limits -----------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: 'CONTENT', sectionTitle: 'How it works' });
  s.addText('What we tested, and what we don\'t know yet', { placeholder: 'title' });
  const cw = (W - 2 * M - 0.4) / 2;
  text(s, 'Tested', { x: M, y: 1.55, w: cw, h: 0.5, fontSize: 22, bold: true });
  const rows = [
    ['47', 'automated tests: the stairs search against the exact corner formula, room checks, costs, the listing reader'],
    ['18 / 18', 'assembled sizes read right on six IKEA pages, with "unknown" kept where IKEA gives none'],
  ];
  rows.forEach(([big, small], i) => {
    const y = 2.15 + i * 1.05;
    text(s, big, { x: M, y, w: 1.7, h: 0.6, fontSize: 28, bold: true });
    text(s, small, { x: M + 1.8, y: y + 0.05, w: cw - 1.8, h: 0.9, fontSize: 14, color: C.text2 });
  });
  pending(s, M, 4.35, cw, 1.0, 'PENDING: carrying the real box (or its length on a pole) through our measured stair turn, against the verdict. Photo.');
  pending(s, M, 5.55, cw, 1.0, 'PENDING: five people at the event try the core flow. Finished, time taken, where they got stuck.');
  const x2 = M + cw + 0.4;
  card(s, x2, 1.55, cw, 5.0);
  text(s, 'Limits', { x: x2 + 0.35, y: 1.8, w: cw - 0.7, h: 0.5, fontSize: 22, bold: true });
  text(s, [
    { text: 'Saved listings and screenshots, not live scraping.', options: { bullet: true, breakLine: true } },
    { text: 'One room and one stairwell measured.', options: { bullet: true, breakLine: true } },
    { text: 'The stairs search is in plan view, for a rigid box, at a stated resolution. It does not model tilting the box along the slope.', options: { bullet: true, breakLine: true } },
    { text: 'Our survey is a small convenience sample.', options: { bullet: true, breakLine: true } },
    { text: 'No real purchase and delivery was followed end to end.', options: { bullet: true } },
  ], { x: x2 + 0.35, y: 2.45, w: cw - 0.7, h: 3.9, fontSize: 15, paraSpaceAfter: 8 });
  s.addNotes('Say the limits out loud. If the physical test disagreed with the solver, say so and what we changed.');
}

// 9. Next ------------------------------------------------------------------------------------
sec('Close');
{
  const s = pres.addSlide({ masterName: 'DARK', sectionTitle: 'Close' });
  text(s, 'Next', { x: M, y: 0.8, w: 6, h: 0.6, fontSize: 18, color: 'A1A1A6' });
  text(s, 'Measure the stairs once.\nCheck every listing after.', { x: M, y: 1.4, w: 11, h: 1.9, fontSize: 48, bold: true, color: 'FFFFFF' });
  text(s, [
    { text: 'A pilot with a student housing group: each building\'s stairwell measured once, shared by everyone who lives there.', options: { bullet: true, breakLine: true } },
    { text: 'For sellers: a "Muat-checked" label on listings that give box sizes, so fewer deliveries fail at the stairs and fewer bulky items come back.', options: { bullet: true } },
  ], { x: M, y: 3.55, w: 10.5, h: 1.6, fontSize: 18, color: 'D2D2D7', paraSpaceAfter: 10 });
  text(s, [
    { text: 'Try it  ', options: { color: 'A1A1A6' } }, { text: 'harithnabilf.github.io/muat-tak', options: { color: 'FFFFFF', bold: true, hyperlink: { url: 'https://harithnabilf.github.io/muat-tak/' }, breakLine: true } },
    { text: 'Code     ', options: { color: 'A1A1A6' } }, { text: 'github.com/harithnabilf/muat-tak', options: { color: 'FFFFFF', bold: true, hyperlink: { url: 'https://github.com/harithnabilf/muat-tak' } } },
  ], { x: M, y: 5.6, w: 8, h: 0.9, fontSize: 18, paraSpaceAfter: 6 });
  text(s, 'Built during the hackathon with an AI coding assistant (Claude Code). Listing data: IKEA Malaysia, read 5 Dec 2026.', { x: M, y: 6.75, w: 11, h: 0.4, fontSize: 11, color: '86868B' });
  s.addNotes('Close on the question: Muat tak? Now you know before you pay.');
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})();
