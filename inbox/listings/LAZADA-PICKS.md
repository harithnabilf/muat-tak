# Lazada furniture picks for Hi3D and the app

Read from lazada.com.my on 5 Dec 2026. One real listing for each shop item in `inbox/README.md`. Prices are what the page showed that day and will change.

Price, seller and delivery were read from the live page in the browser and are in `description.md` only; in `listing.json` those fields are empty. Each folder has `url.txt`, `description.md` (sizes, fees, what is missing, listing text quoted as written), `listing.json` (raw fields from the page) and `images/` (every gallery and description photo, full size). The photo for Hi3D is at `inbox/hi3d/<item>/source.jpg`.

| # | Item | Listing | Price | Assembled size (cm) | Ships | Missing (ask the seller) |
|---|---|---|---|---|---|---|
| 1 | `sofa-3-seater-assembled` | [UNICO ALISA 3 seater + stool](https://www.lazada.com.my/products/pdp-i1679402231.html) | RM839.00 | 202 × 84 × 75 (stool 63 × 53 × 42) | Not stated | Ships assembled?, boxes, weight, upstairs fee |
| 2 | `wardrobe-2-door-flatpack` | [EsseHome 2 door 2 drawer, white](https://www.lazada.com.my/products/pdp-i4107255566.html) | RM115.04 | 60 × 42 × 178, 35 kg | Self assembly ("adult assembly required") | Box sizes, number of boxes, upstairs fee amount (the listing says one is charged) |
| 4 | `study-desk-120` | [KEKEE 120 cm writing table, white 120 × 60](https://www.lazada.com.my/products/pdp-i3668999271.html) | RM96.85 + RM8 shipping | 120 × 60 × 73 | Legs screw on; assembly required | Box size, weight |
| 7 | `sofa-modular-boxes` | [F&F OSKAR 3 seater, grey](https://www.lazada.com.my/products/pdp-i539036304.html) | RM482.80 | 165 × 80 × 63 | Assembly required (RM30 in Klang Valley); how much is not stated | What assembly involves, boxes, weight, upstairs fee |
| 8 | `queen-mattress` | [SpinaRez Comfort360 10 inch, Queen](https://www.lazada.com.my/products/pdp-i2947889184.html) | RM310.02 | 150 × 190 × 25.4 | One piece, roll packing not mentioned | Confirm not rolled, weight; delivers to the door only "via elevator" |

Item numbers follow the Hi3D priority table in `inbox/README.md`. Items 3, 5 and 6 are IKEA or the team's own room, so they are not here.

## Hi3D photos

| Item | `source.jpg` | Extra views | Note |
|---|---|---|---|
| Sofa, assembled | Three-quarter, plain background | `view-front.jpg`, `view-back.jpg` | Best of the set |
| Wardrobe | Front, in a room | none | No plain three-quarter photo in the listing; small logo on the door and a badge in the corner |
| Desk | Three-quarter, in a room | none | A "Ready Stock / COD" badge covers part of one leg |
| Sofa, assembly required | Front-left, in a room, title cropped off | none | `reference-2-seater-not-for-hi3d.jpg` is the 2 seater: reference only, not a Hi3D view |
| Mattress | Three-quarter, plain background, logo cropped off | none | |

None of these listings gives shipping box sizes, so Lepas will say "unknown" for each until the seller answers. The app expects that.

## The catalogue CSV: `lazada-furniture.csv`

42 well-selling Lazada listings across 9 types: sofa (6), wardrobe (5), study desk (5), mattress (4), bed frame (6), bookshelf (5), chest of drawers (4), study chair (4) and TV cabinet (3). Rows 1, 2, 7, 12 and 17 are the five picks above. UTF-8, opens in Excel or Google Sheets. One row per listing, for one variant (`variant`).

- **Photos:** every row's Hi3D photo is copied to `inbox/hi3d/catalog/NN-<type>-<id>.<ext>` (`hi3d_image_file`), and its Lazada link is in `hi3d_image_url`. All the listing's photos are in `catalog/<type>-<id>/images/`, with their links in `all_image_urls`.
- **Price:** every row is the chosen variant's price as read on its product page on 5 Dec 2026 (`price_source`), with the shipping fee shown there (`shipping`).
- **Sizes:** Gemini Flash-Lite read them from each listing's text and photos (`sizes_read_by`). `size_as_printed` is what the listing says and `size_from` is where it says it. `length_cm` is the longer side on the floor. Empty means the listing doesn't print it, so keep it unknown. Eight rows were checked by eye against the seller's image: 7 match exactly and the chair chart is too small to read. Row 3 uses the listing text because its photo gives a different size (see `size_note`). Rows 26 and 35 were converted from mm.
- **Assembly and boxes:** `ships_assembled` is yes (7), no (22) or not stated (13). Only 5 listings print a carton size (`package_size`), and 9 give a weight.
- **Row 19:** the CASA mattress is the 120 × 200 cm size, and it ships vacuum rolled in a box.
