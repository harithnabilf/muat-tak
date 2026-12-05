# Listing reader accuracy check

Ground truth: IKEA Malaysia's published package sizes and weights and assembled sizes for the six saved IKEA listings (read 5 Dec 2026, in app/src/data/listings.ts).
Inputs: each product page's text (as copied from the page, saved in reader-inputs/), and one screenshot of a product page.
Code: app/scripts/reader-check.test.ts, which uses the same server reader (app/server/reader.ts) and browser normaliser (app/src/reader/normalise.ts) as the app.
Sizes count as right within 0.5 cm, weights within 0.05 kg. Where the page gives no overall size (GLOSTAD's height), only "unknown" counts as right.

## Final (5 Dec 2026, about 14:45 MYT)

| Item | Input | Model | Box sizes right | Box weights right | Assembled sizes right | Extra boxes read |
|---|---|---|---|---|---|---|
| KLIPPAN 2-seat sofa | page text | Gemini gemini-flash-lite-latest | 1/1 | 1/1 | 3/3 | 0 |
| GLOSTAD 2-seat sofa (flat-pack) | page text | Gemini gemini-flash-lite-latest | 1/1 | 1/1 | 3/3 | 0 |
| FRIHETEN 3-seat sofa-bed | page text | Gemini gemini-flash-lite-latest | 2/2 | 2/2 | 3/3 | 0 |
| BILLY bookcase | page text | Gemini gemini-flash-lite-latest | 1/1 | 1/1 | 3/3 | 0 |
| KLEPPSTAD 2-door wardrobe | page text | Gemini gemini-flash-lite-latest | 2/2 | 2/2 | 3/3 | 0 |
| LAGKAPTEN desk 120 × 60 | page text | Gemini gemini-flash-lite-latest | 5/5 | 5/5 | 3/3 | 0 |

Total: box sizes 12/12, box weights 12/12, assembled sizes 18/18. Sizes count as right within 0.5 cm, weights within 0.05 kg. Where the page gives no overall size, only `unknown` counts as right.

## Run history (all on the same six pages)

| Run | Model | Change before the run | Box sizes | Box weights | Assembled sizes |
|---|---|---|---|---|---|
| 1 | Gemini Flash (fell back from rate limit) | first prompt | 12/12 | 12/12 | 17/18: GLOSTAD backrest height 68 cm read as overall height |
| 2 | Gemini Flash | prompt: part sizes are not overall sizes | 12/12 | 12/12 | 18/18 |
| 3 | Gemini Flash-Lite (now first, about 7 s a read instead of about 30 s) | prompt: quote "ships assembled" or leave it null | 12/12 | 12/12 | 17/18: the same GLOSTAD mistake |
| 4 | Run 3's answers, unchanged | normaliser drops a number whose quote names a part (backrest, seat, arm, 靠背, 座, tempat duduk...) | 12/12 | 12/12 | 18/18 |

Both fixes were made after seeing errors on this same set, so these six items are a check, not an unbiased test. The team's Taobao and Shopee screenshots are the fresh test.

## Screenshot test

BILLY product page, top of the page (title, price, colour, no package data visible), 1280 × 1600 PNG:
- Read correctly: title, RM 249, assembled 80 × 28 × 202 cm.
- Box size and weight: left unknown, with seller questions. Correct: the screenshot doesn't show them.
- "Ships assembled": the model said "no" without quoting anything. That is a guess, so the normaliser now uses it only when quoted; here it is left unknown.
- Time: 10 to 11 s through the app (Flash-Lite), 42 s with Flash.
