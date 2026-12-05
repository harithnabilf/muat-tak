# Turns the team's Lazada catalogue (inbox/listings/lazada-furniture.csv) into app/src/data/catalog.ts.
# Only the fields a Listing needs go into the app: no seller descriptions, notes or photo links
# (seller text can carry phone numbers, and sellers' photos stay out of the public app).
# Rules: an empty cell stays unknown; AI-read sizes say so; a search-card price is not called stated;
# "Seller's Own Fleet: RM0" is not free delivery unless the listing says free.
# Run from the repo root: python tools/catalog-from-csv.py
import csv, json, re, sys

SRC = 'inbox/listings/lazada-furniture.csv'
OUT = 'app/src/data/catalog.ts'
SKIP = {'1', '2', '7', '12', '17'}  # already in listings.ts, read by hand from the live page

TITLES = {
    '3': 'NAIJIA 3-seat fabric sofa, grey',
    '4': 'KENZZO Khalifa 3-seat PVC sofa, grey',
    '5': 'JFH 3-seat sofa with stool, blue',
    '6': 'F&F Ottawa 3-seat velvet sofa, grey',
    '8': 'COMEW 2-door wardrobe, beige',
    '9': 'GOLD solid wood 2-door wardrobe, 80 cm',
    '10': 'TW 2-door wardrobe, ready assembled',
    '11': 'EsseHome 2-door wardrobe, shelf and hanger',
    '13': '120 cm two-layer study table, yellow',
    '14': 'KEKEE desk with 4-tier shelf, 120 cm',
    '15': 'LALA desk with shelves, 120 cm',
    '16': '120 cm study desk with drawer and shelf',
    '18': 'Lucrezia Marino 10" spring mattress, Queen',
    '19': 'CASA 8" pocket spring mattress, 120 × 200, rolled',
    '20': 'Lucrezia Vesper 10.5" spring mattress, Queen',
    '21': 'EC A-Series divan bed frame, Queen',
    '22': 'Metal and wood bed frame, Queen',
    '23': 'ECOlux Ivy divan bed frame, Queen',
    '24': 'NAIJIA folding metal bed, 75 cm',
    '25': 'KM 3V metal bed frame, super single',
    '26': 'IRIS bed frame with trolley drawer, super single',
    '27': '4-tier steel shelf unit, 60 cm',
    '28': 'EsseHome 12-box bookshelf, 175 cm',
    '29': 'STON 6-tier narrow bookshelf',
    '30': 'KEKEE 8-grid low shelf, 120 cm',
    '31': 'OKURA 5-tier bookcase',
    '32': 'EsseHome 4-drawer chest, XL',
    '33': 'SKL Belle chest of drawers, 83 cm',
    '34': 'KEKEE 4-drawer cabinet, 76 cm',
    '35': 'TW 4-drawer chest, ready assembled',
    '36': 'TSBC Maya office chair, grey',
    '37': 'Ergonomic office chair, black',
    '38': 'TT Airflex mesh office chair',
    '39': 'OKURA Nordic curvy chair, white',
    '40': 'NAIJIA TV cabinet, 140 cm',
    '41': 'EsseHome TV cabinet, 150 cm',
    '42': 'KitchenZ Simona TV cabinet, 6 ft',
}
KIND = {'sofa': 'sofa', 'wardrobe': 'wardrobe', 'desk': 'desk', 'mattress': 'bed', 'bed frame': 'bed',
        'bookshelf': 'bookcase', 'chest of drawers': 'drawers', 'chair': 'chair', 'tv cabinet': 'tv'}
COLOURS = [  # first match wins, on the variant then the title
    ('dark grey', '#4a4c51'), ('rustic grey', '#8a8580'), ('royal grey', '#6e7076'), ('graphite', '#2f3033'),
    ('sandstone', '#cbbfa8'), ('walnut', '#7a5a3c'), ('oak', '#b48a5c'), ('wood', '#a8825a'), ('beige', '#d8cdb8'),
    ('yellow', '#e2c17a'), ('blue', '#4a5f7a'), ('black', '#2b2b2e'), ('kelabu', '#6e7076'), ('grey', '#6e7076'),
    ('white', '#f4f4f2'), ('putih', '#f4f4f2'),
]
KIND_COLOUR = {'sofa': '#6e7076', 'bed': '#f1eee8', 'chair': '#3a3a3c'}

READ = 'read 5 Dec 2026'
AI = 'Read by AI (Gemini Flash-Lite) from the listing'
ASK_BOX = {'field': 'Shipping box size', 'askSeller': {'original': 'Berapa kotak, dan berapa saiz (panjang × lebar × tinggi) serta berat setiap kotak semasa dihantar?', 'en': 'How many boxes does it come in, and what is the size (length × width × height) and weight of each?'}}
ASK_ASSEMBLED = {'field': 'Ships assembled?', 'askSeller': {'original': 'Adakah barang ini dihantar siap dipasang, atau perlu dipasang sendiri?', 'en': 'Does it arrive assembled, or do I put it together?'}}


def num(s):
    s = (s or '').strip()
    return float(s) if re.fullmatch(r'\d+(\.\d+)?', s) else None


def stated(v, src):
    return {'value': v, 'status': 'stated', 'source': src}


def unknown(src='The listing does not say'):
    return {'value': None, 'status': 'unknown', 'source': src}


def q(s, n=160):
    s = ' '.join((s or '').split())
    return s if len(s) <= n else s[:n - 1] + '…'


def colour(r, kind):
    for text in (r['variant'], r['title']):
        t = text.lower()
        for word, c in COLOURS:
            if word in t:
                return c
    return KIND_COLOUR.get(kind, '#d9d4cc')


def row_to_listing(r):
    no, kind = r['no'], KIND[r['category']]
    pid = re.search(r'pdp-i(\d+)', r['link']).group(1)
    variant = r['variant'].strip()
    missing = []

    # Price: rows read on the product page are the chosen variant's; search-card prices may not be.
    price = num(r['price_rm'])
    if r['price_source'].startswith('product page'):
        price_s = stated(price, f'Lazada product page, {READ}, variant "{variant}"; prices change during the day')
    else:
        price_s = {'value': price, 'status': 'estimated', 'source': f'Lazada search results card, {READ}: may be the cheapest option, not "{variant}" (the product page asked us to prove we were human)'}
        missing.append({'field': 'Price of your option', 'askSeller': {'original': f'Berapa harga untuk pilihan "{variant}"?', 'en': f'What is the price for the "{variant}" option?'}})

    # Size.
    sf = r['size_from'].strip()
    where = 'text' if sf.startswith('listing text') else "chosen option's picture" if 'variant-chosen' in sf else "size picture"
    size_src = f'{AI}\'s {where}: "{q(r["size_as_printed"], 120)}"' + (f'. {q(r["size_note"], 140)}' if r['size_note'].strip() else '') + '; not checked by us'
    dims = {k: (stated(num(r[c]), size_src) if num(r[c]) is not None else unknown('The listing does not state it')) for k, c in (('l', 'length_cm'), ('w', 'width_cm'), ('h', 'height_cm'))}
    if no == '3':
        # Text says 140 × 61 × 71, a photo says 170 × 60 × 56. Use the larger of each so a "fits" holds for both.
        src3 = 'The listing text says 140 × 61 × 71 cm and its photo says 170 × 60 × 56 cm; we use the larger of each until the seller confirms'
        dims = {'l': {'value': 170, 'status': 'estimated', 'source': src3}, 'w': {'value': 61, 'status': 'estimated', 'source': src3}, 'h': {'value': 71, 'status': 'estimated', 'source': src3}}
        missing.append({'field': 'Real size', 'askSeller': {'original': 'Saiz sebenar sofa 3 tempat duduk ini berapa? Teks kata 140 × 61 × 71 cm, gambar kata 170 × 60 × 56 cm.', 'en': 'What is the real size of the 3-seater? The text says 140 × 61 × 71 cm and the photo says 170 × 60 × 56 cm.'}})
    if no == '5':
        missing.append({'field': 'Stool size', 'askSeller': {'original': 'Berapa saiz stool (panjang × lebar × tinggi)?', 'en': 'What size is the stool (length × width × height)?'}})
    if dims['h']['value'] is None:
        missing.append({'field': 'Height', 'askSeller': {'original': 'Berapa tinggi barang ini apabila siap dipasang?', 'en': 'How tall is it once assembled?'}})

    # Assembly.
    sa, asm_note = r['ships_assembled'].strip(), q(r['assembly_note'], 140)
    if sa == 'yes':
        ships = {'value': True, 'status': 'stated', 'source': f'{AI}: ' + (f'"{asm_note}"' if asm_note else 'arrives in one piece')}
    elif sa == 'no':
        ships = {'value': False, 'status': 'stated', 'source': f'{AI}: ' + (f'"{asm_note}"' if asm_note else 'assembly required')}
    else:
        ships = unknown()
        missing.append(ASK_ASSEMBLED)
    if re.search(r'free\s+(installation|assemble)', r['assembly_note'], re.I):
        asm_fee = stated(0, f'Listing: "{asm_note}"')
    elif sa == 'yes':
        asm_fee = stated(0, 'Arrives assembled')
    elif asm_note:
        asm_fee = unknown(f'No assembly service mentioned; the listing says "{asm_note}"')
    else:
        asm_fee = unknown()

    # Delivery.
    ship_txt, del_note = r['shipping'].strip(), q(r['delivery_note'], 200)
    m = re.match(r'(.+?):\s*RM\s*([\d.]+)', ship_txt)
    says_free = 'free shipping' in (r['title'] + ' ' + r['delivery_note']).lower()
    if says_free:
        shipping = stated(0, 'Listing: "FREE SHIPPING within Peninsular Malaysia"')
    elif m and m.group(1).startswith('Standard'):
        shipping = stated(float(m.group(2)), f'Lazada page, {READ}: "Standard" delivery RM{float(m.group(2)):.2f}; the fee depends on the postcode')
    elif m:
        shipping = unknown(f'Lazada showed "{m.group(1)}" with no fee; the listing does not say delivery is free')
    else:
        shipping = unknown('Not read: Lazada asked us to prove we were human')
    upstairs = unknown(f'Listing: "{del_note}"') if re.search(r'lift|floor|tingkat|doorstep', r['delivery_note'], re.I) else unknown()

    # Boxes.
    pk = r['package_size'].strip()
    pm = re.match(r'([\d.]+)\s*x\s*([\d.]+)\s*x\s*([\d.]+)\s*cm(?:\s+([\d.]+)\s*kg)?', pk)
    wkg = num(r['weight_kg'])
    if pm:
        bsrc = f'{AI}: "{pk}"; not checked by us'
        kg = float(pm.group(4)) if pm.group(4) else wkg
        box = {'label': 'Carton (number of cartons not stated)', 'l': stated(float(pm.group(1)), bsrc), 'w': stated(float(pm.group(2)), bsrc), 'h': stated(float(pm.group(3)), bsrc),
               'kg': stated(kg, bsrc if pm.group(4) else f'{AI}: item weight {wkg} kg (the box weighs a little more)') if kg is not None else unknown(), 'count': 1}
    else:
        box = {'label': 'Shipping box (size not stated)', 'l': unknown(), 'w': unknown(), 'h': unknown(),
               'kg': stated(wkg, f'{AI}: item weight {wkg} kg (the box weighs a little more)') if wkg is not None else unknown(), 'count': 1}
        missing.append(ASK_BOX)

    return {
        'id': f'lazada-{pid}',
        'platform': 'lazada',
        'url': r['link'].strip(),
        'titleOriginal': q(r['title'], 200),
        'titleEn': TITLES[no],
        'kind': kind,
        'price': price_s,
        'currency': 'MYR',
        'assembled': dims,
        'shipsAssembled': ships,
        'boxes': [box],
        'shipping': shipping,
        **({'shippingNote': del_note} if del_note and not says_free else {}),
        'upstairsFee': upstairs,
        'assemblyFee': asm_fee,
        'mayStandOnEnd': unknown(),
        'missing': missing,
        'provenance': f"From the team's Lazada catalogue (lazada.com.my, {READ}). Sizes were read by AI from the listing and not checked by us.",
        'colour': colour(r, kind),
        'catalogue': r['category'],
    }


def main():
    rows = list(csv.DictReader(open(SRC, encoding='utf-8-sig')))
    out = [row_to_listing(r) for r in rows if r['no'] not in SKIP]
    blob = json.dumps(out, ensure_ascii=False, indent=1)
    # Nothing personal goes out: no phone numbers or emails in what the app ships.
    if re.search(r'\b0\d{1,2}-?\d{7,8}\b|@[\w-]+\.\w', blob):
        sys.exit('catalog contains something that looks like a phone number or email; check the CSV')
    ts = ("// Generated by tools/catalog-from-csv.py from the team's Lazada catalogue. Do not edit by hand.\n"
          "// Sizes were read by AI from each listing and are marked so; empty cells are unknown.\n"
          "import type { Listing } from './types';\n\n"
          f"export const CATALOG: (Listing & {{ catalogue: string }})[] = {blob};\n")
    open(OUT, 'w', encoding='utf-8', newline='\n').write(ts)
    print(f'{len(out)} listings -> {OUT}')


main()
