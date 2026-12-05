# Muat Tak?

*Malay for "Will it fit?"*

Measure your room once, with a tape or from a floor plan. Then see any furniture listing in it at its true size and get two verdicts before you pay:

| Verdict | Question | Decided by |
|---|---|---|
| **Muat** (fits) | Once assembled, does it fit your room without blocking a door swing or the walkway, and under the ceiling? | Deterministic clearance checks on your room plan |
| **Berbaloi** (worth it) | What does it cost delivered to your floor, in MYR? | Arithmetic on stated, official, estimated and unknown fees |

Built for Malaysian renters, especially students in rented rooms, who buy furniture on Shopee, Lazada, Taobao or IKEA.

Every verdict can be **yes**, **yes, with handling**, **tight** (a narrow walkway, or less than the measuring tolerance to spare), **no**, or **unknown** (it names exactly what to measure or ask). Unknown is a valid answer and is never rounded up or down.

Entry for the ATOX × TAMAPUSC Malaysia AI Hackathon 2026 (Kuala Lumpur, 5–6 December 2026), Hi3D Special Track.

**Try it:** https://harithnabilf.github.io/muat-tak/

## Run it

```bash
npm install
npm run dev        # http://localhost:5173, with the /api listing reader
npm test           # room, cost, share-link and reader unit tests
npm run build      # static build in dist/, works offline from any static server
npm run serve      # build, then serve the app and the /api reader on http://localhost:8787
```

The app works fully offline on saved listings, and anyone can add a listing by typing its numbers in. Anyone can also read a listing from screenshots or pasted text with the AI reader. It runs behind a small proxy that holds the API keys: locally inside `npm run dev` and `npm run serve` (`server/`), and for the public site as a free Cloudflare Worker (`worker/`, deployed with `tools/deploy-reader.sh`, keys kept as Worker secrets, a few reads a minute per visitor). The app tries the local proxy first, then the public one. Locally, keys are read from `GEMINI_API_KEY`, `MISTRAL_API_KEY` and `OPENROUTER_API_KEY` in the environment, a file named by `MUAT_ENV`, or the first `.env.local` or `.env` in this folder or its parents. They never reach the browser.

- Opening the app goes straight in: you look around an example room (typical numbers, not measured) until you save your own, and **Create your room** is the main button.
- `#/room` edits the room you are looking at, `#/room?new` adds another (the room menu in the top bar switches between them and the example room). `#/room/<code>` adds a room sent from another device.
- `#/models` shows the 3D models at true scale, and says which are Hi3D and which are stand-ins.
- `#/app` puts Muat Tak? in the phone's Share menu (below). `#/shared…` is where a shared screenshot opens.
- **Ask Gemini** (first chip in the listing rail) asks what you need in your own words and recommends listings: see [Ask Gemini](#ask-gemini).
- **Browse 37 more** (next to it) opens the Lazada catalogue: filter by type and see which items have a clear spot against a wall in your room.
- `node scripts/render-thumbs.mjs` redraws the listing rail's pictures (`public/thumbs/`) after a model is added or changed. It starts the dev server and a headless Chrome itself.

## Share a screenshot from your phone

Take a screenshot of any listing, tap **Share**, pick **Muat Tak?**, and the app opens with "Add a listing" already reading it. Nothing to open first and no files to choose. If the screenshot was a floor plan, one tap sends it to the plan reader instead.

- **Android.** Install the site from Chrome (`#/app` has an Install button when Chrome offers one; otherwise ⋮ → Add to Home screen → Install). Chrome turns it into a real installed app, and the web app manifest's `share_target` puts it in Android's share sheet. The share is posted to the app's service worker ([public/sw.js](public/sw.js)), which keeps the images in the site's Cache Storage on the phone and opens `#/shared`; they leave the phone only when the listing is read. The service worker caches nothing else, so a new deploy is never stale.
- **iPhone.** iOS gives web pages no place in the share sheet (WebKit has not implemented Web Share Target as of iOS 27), and a native app can't be built or shipped for free. So the share sheet entry is an Apple Shortcut made once in the Shortcuts app, in five steps that `#/app` lists: Convert Image to JPEG (metadata off), Get Contents of URL (POST the image to the reader's `/api/share`), Open URLs. The reader keeps the screenshot in Workers KV for at most 15 minutes ([worker/share.ts](worker/share.ts)); Safari opens `#/shared/<id>`, the app fetches it, and deletes it when the sheet closes. Uploads are images only (checked by their bytes), at most four and 8 MB, and rate-limited per visitor; only the site can fetch or delete one. The shortcut opens Safari, so the app should be used in Safari, where the room is saved, not from a Home Screen icon (iOS keeps that storage apart).

## How it decides

- **Your room.** A rectangular room: the two wall lengths, ceiling height, doors (wall, distance from a corner, opening width, hinge side, in or out), windows, the furniture already there (size and position, dragged on the plan), and the floor and lift. Lengths are typed in from a tape measure or come from a floor plan, each is marked "typed" or "plan", and the plan redraws as you type, so a wrong corner shows at once.
  - **No camera measuring.** Measuring with the phone camera (WebXR on Android, Apple's Measure app on iPhone, a photo with an A4 sheet as the ruler) was removed because it was not accurate enough for a fit judged in centimetres. Rooms saved with it still open: those lengths now count as typed.
  - **Starting from a floor plan.** "Start from a floor plan" opens a plan image: a listing's floor plan, a screenshot of a PDF page, a photo of a paper plan, or a hand-drawn sketch. With the AI reader on, Gemini Flash-Lite finds each room's corners, doors, windows and furniture on the image and copies the lengths the plan labels (mm, cm, m, or feet and inches); for a whole-home plan you pick which room is yours. The AI only says where things are in the picture and is told never to estimate a length. Code then lines walls, door and window gaps and furniture outlines up with the drawing's own lines ([planSnap.ts](src/plan/planSnap.ts), no AI), and turns positions into centimetres with a homography from the corners and the labelled wall lengths ([planGeom.ts](src/plan/planGeom.ts)). A label that doesn't say which wall is which is matched to the drawing's proportions; labels that disagree with the drawing are flagged. What the AI found is shown as the same dots a person places by hand, so anything can be dragged. Then "Check the measurements" shows the room in 3D with its furniture beside every length and where it came from (plan label, scaled from the drawing, or a typical height because a plan shows none); nothing reaches the room editor until you confirm. With the reader off, or by unticking it, you place the dots and type the lengths yourself and the image stays on the device. Rooms are rectangles, so for an L-shaped room the main rectangle is traced. Lengths from a plan are marked "plan"; plan sizes are nominal, so the editor says to check tight spots with a tape. Measured on four plans we drew from known rooms (our own clean drawings, not real homes): wall lengths (copied from the labels) right in 6 of 6 rooms, doors and windows within 1 cm on the three plans seen square on (the method was tuned on two of them; the third was scored once afterwards), within 10 cm on a photographed sketch; door swing is the weak point and is always asked. "Try our sample plan" runs the whole flow offline on a saved reading.
  - **Example sizes are labelled.** A new door, window or piece of furniture starts at a typical size. It is marked "example" until you measure or type it, and the editor and the room summary count how many are left.
- **See it in your room (iPhone and iPad).** The furniture in the 3D view is exported to USDZ in metres and opened in AR Quick Look with pinch-to-resize turned off, so it stands in your real room at the listing's size. The exporter loads only on devices that support Quick Look.
  - **Send to another device** puts the room in a link (no server), so a room measured on a phone opens on a laptop. A link is checked part by part (finite numbers inside the editor's ranges) before it is used, and it asks before replacing a room already saved on the device.
- **Muat.** Overlaps, door and wardrobe swings (how far each opens), and the widest walkway from the door to the bed, wardrobe, window and the new item on a 5 cm grid; the item's height against the ceiling, and for flat-pack wardrobes and bookcases the diagonal needed to stand them up after building them on the floor. Walkway colours (60 cm and up clear, 45 to 60 tight, under 45 blocked) are our defaults, not a standard.
- **A place to pray** (optional, in Your room). For Muslims who pray in their room. The qibla bearing is worked out on the device as the great-circle bearing to the Kaaba from the city the person picks or their location (only the bearing and the city name are kept; Kuala Lumpur gives 292.5°, matching the published figure). Which way the room faces comes from the phone's compass (back to the door wall, phone flat and pointing at the far wall: `webkitCompassHeading` on iPhone after permission, `deviceorientationabsolute` on Android Chrome), a reading typed from a compass app, or by turning an arrow on the plan to match a qibla sign in the room. The checks then find a clear spot for the prayer mat (70 × 120 cm by default, our typical sejadah, not a standard) turned to face the qibla: inside the walls, clear of furniture, door swings and a 60 cm strip inside each doorway, preferring 10 cm to spare and the mat's front near a wall. The spot is drawn on the plan and in 3D. If a new item takes the only clear spot, Muat says so and "Find best spot" avoids it. Phone compasses are thrown off by metal, wiring and electronics, and read magnetic north (within 0.04° of true north in Kuala Lumpur, WMM2025), so the app says to check the arrow against a qibla sign, a surau or a compass used away from metal; it finds floor space, it doesn't rule on the qibla.
- **Several rooms.** Keep more than one room (bedroom, study, a room you are about to rent) and pick from the room menu which one the listings are checked in. Where each listing was placed is kept per room. Rooms saved by an older version move into the list on their own.
- **Switches over the 3D room.** Each draws one need on the floor and adds a card to the side panel:
  - **Wheelchair.** Green floor where a wheelchair gets on a way at least 90 cm wide, amber for 80 to 90 cm, each door's width against 80 cm, and the biggest clear circle against the 150 cm a wheelchair turns in (the figures of the Malaysian accessibility standard MS 1184, as quoted by the Malaysian Institute of Architects; the US ADA asks 91.5 and 152.5 cm). It also checks every walkway, the verdict, find best spot, the catalogue and Ask Gemini at 90 cm. A walkway only as narrow as the doorway is said as the room's problem, not the new item's.
  - **Feng Shui (风水).** Whether the bed's head is against a solid wall, whether its foot faces the door, whether the desk has the door behind it or in view, and a door lined up with a window, drawn on the room. Said as a cultural tradition, with the sources of each rule.
  - **Sun.** Which way the room faces (one compass reading, step 7 of Your room) gives each window's facing. The sun's path over the room's city (NOAA's solar position formulas with the equation of time; Kuala Lumpur on 21 December: solar noon about 13:11, 63.4° up, setting at about 246°) shows the floor the sun reaches today: yellow in the morning, orange once the sun has crossed to the west (about 13:00 in Kuala Lumpur, not 12:00 by the clock), the hot part of the day. The card names the furniture in the afternoon sun and can move the new item out of it. Advice follows Malaysia's passive design guideline (BSEEP): windows facing north and south, few east and west.
  - **Qibla.** N, E, S and W round the walls, an arrow along the qibla, and a clear spot for the prayer mat; "Keep this spot clear" saves it as the room's place to pray.
- **Berbaloi.** Item price (CNY converted at the Bank Negara Malaysia middle rate with its date), shipping, the upstairs or no-lift fee for your floor and lift, optional assembly. Any unknown fee, including a floor not yet entered, makes the total a **subtotal**.

## AI and data

| Job | Done by |
|---|---|
| Read a listing (up to 4 screenshots or pasted text, any language) into sizes, boxes, price, what it was read from, and what is missing | Vision LLM through the proxy (local server or the public Cloudflare Worker): Gemini Flash-Lite, then Gemini Flash, Mistral Small and an OpenRouter free model if one fails. Model names are taken from each provider's model list at start-up, not hard-coded. |
| Turn a product photo into a 3D model | Hi3D (v3.0 quality). All 11 sample listings have one, each made from one product photo: IKEA's own photo for the six IKEA items, the seller's photo for the five Lazada ones (for two of them a Hi3D image edit first took away the room and props). Each is shrunk for the web with `tools/shrink-hi3d.sh` (about 46 MB to 0.3 to 0.46 MB); `tools/hi3d-fix.mjs` repaired four (a missing back panel, marks in two textures, a model made sideways) and stretched four to their listed size, where Hi3D's proportions from one photo were off by a fifth to a quarter. The UNICO ALISA sofa's surface came back semi-gloss, which under the app's studio lights read as black vinyl, so the app keeps its shape and colours and draws it as matte fabric, as the listing says. The listing rail shows a picture of each model, drawn by `scripts/render-thumbs.mjs`. Catalogue items and listings people add are stand-ins, and `#/models` says which. |
| Draft the question to the seller in the listing's language | The same LLM call, for what the listing leaves out; deterministic templates for fees offline |
| Recommend listings from what a person says they need (Ask Gemini) | Gemini Flash-Lite, Gemini only, choosing from the app's own listings; code checks every pick |
| Decide Muat and Berbaloi | Deterministic code, no LLM |

The reader's answer is never used as is. In the browser every number is converted to cm, checked against plausible ranges (implausible or unit-less values become "unknown" with the reason shown), and kept with the text it was read from. "Ships assembled" is only used when the reader can quote the listing saying so. The person sees every value and checks it against the listing before it is added. The screens don't label values as read by AI: the sheet asks for a check against the listing, and a value's hover note quotes what it was read from.

**Reader accuracy.** On the six IKEA Malaysia listings, with IKEA's published package data as ground truth, the reader gets 12 of 12 box sizes, 12 of 12 box weights and 18 of 18 assembled sizes right from the product page text (sizes within 0.5 cm). Getting there took two fixes made on this same set: the model twice read a sofa's backrest height as its overall height, so the browser now drops any number whose quoted text names a part (backrest, seat, arm and the Malay and Chinese words). Treat it as a check, not an unbiased test. Run it with `READER_CHECK_DIR=<folder of ikea-*.md or .png> npx vitest run scripts/reader-check`.

Data sources: IKEA Malaysia product pages and delivery page (read 5 December 2026), Bank Negara Malaysia exchange rate API, and 42 Lazada listings the team read on 5 December 2026. Listings are saved copies, not live scraping. The example room is typical values, not measurements.

**The Lazada catalogue.** Five Lazada listings were read by hand from the seller's own size images. The other 37 come from the team's catalogue (`src/data/catalog.ts`, generated by a script from their spreadsheet). Their prices and delivery fees were read on each product page for the chosen option, and their sizes were read by AI (Gemini Flash-Lite) from the listing text and pictures. The catalogue tells people to check sizes before they buy, and an empty size stays unknown. Delivery counts as free only where the listing says free. Where a listing gives two different sizes, the app uses the larger of each and drafts the question to the seller.

The code was written during the hackathon with an AI coding assistant (Claude Code). Furniture without a Hi3D model is drawn as a stand-in built from real parts (legs, cushions, doors, drawers, a quilted top) at the listed size, with wood, fabric and metal surfaces painted on the device and studio lighting; every part stays inside the stated size box. The Models page labels which is which.

## Ask Gemini

Type what you need in English, Malay or Chinese, the languages it was checked in ("a wardrobe under RM300 for my small room", "meja belajar murah yang muat bilik saya"), and Gemini recommends up to three of the app's listings (48, plus any you added), the best match first, with one line on why. Follow-ups work ("anything cheaper?"), and "Ask again" asks Gemini afresh.

- **Gemini only chooses.** With each question the app sends a table of every listing: its type, price, delivered cost for your floor, size, and the app's own room check (a clear spot against a wall in your room, or the example room). Gemini may answer only with ids from that table (the answer's schema lists them) and is told not to state prices, sizes or whether something fits. Under each pick, the price, size and room check are shown from the listing and the room, not from Gemini.
- **Code checks every pick against what Gemini says was asked.** Gemini also returns the type of furniture and the budget it read from the conversation. Code checks each pick against those, from the listing's own numbers, and against the room check. A pick over the budget, of another type, or with no clear spot in the room goes back to Gemini once to be corrected, and is dropped if it is still wrong while other picks are fine; if every pick is still wrong they stay, and the cards show the room check and a budget breach. A pick whose delivered cost goes over the budget is flagged on its card. If Gemini misreads the budget or the type, this check misses it. At most four Gemini calls per question, and nothing is saved for reuse when the correction itself failed.
- **Stairs.** When you live above the ground floor with no lift (from your room or what you type), Gemini is told to prefer listings that arrive flat-packed, since boxes go up a stairwell more easily than a built wardrobe, and not to sell "comes assembled" as a plus. This is a preference in the prompt, graded in the check below; code doesn't enforce it.
- **When nothing suits,** it says so (a fridge, a sofa under RM200, the weather) and picks nothing. When Gemini can't answer (out of free quota, busy), the sheet says so and offers the catalogue.
- **What is sent:** what you type, your room's size, ceiling, floor and lift, the names of the furniture already in it, and the listing table (including the titles of listings you added), to Google Gemini through the same proxy as the listing reader (local, or the public Cloudflare Worker, about 60 questions an hour per visitor). Nothing else about you.

Checked on 25 questions (English, Malay, Chinese, Manglish, follow-ups, no-lift homes, things to refuse), graded by code on hard rules only (type, budget, room check, picking nothing when it should, flat-pack first with no lift, language): 11 of 11 on a holdout set written after the prompt was tuned (its first 10 scored once at 10 of 10, then all 11 run again after the stairs rule was added), 13 of 14 on the tuning set (7 of 12 before the first fixes; the miss kept a pick with no clear spot, which its card shows). That every pick passed these rules doesn't mean it was the best pick: taste ("small", "white if possible") isn't graded. See [validation/chat-check.md](../validation/chat-check.md). Run it with `CHAT_CHECK=1 npx vitest run scripts/chat-check` (`CHAT_CHECK=holdout` for the holdout set).

## Limitations

- Saved listings, screenshot reading and typed-in listings, not live scraping.
- The public AI reader runs on free API quotas (about 500 reads a day on Gemini Flash-Lite, then the fallbacks). When they run out, it says so and the listing can still be typed in.
- Rectangular rooms only. Furniture turns in 90° steps.
- No camera measuring: a room is measured with a tape or read from a floor plan.
- Floor plan import is for one rectangular room at a time, from an image (PDFs: take a screenshot). The accuracy figures come from our own clean drawings; real listing plans and photos of paper plans have not been scored yet. Which way a door opens is often read wrong, so it is always asked. Furniture sizes come from the drawing and heights are typical until measured.
- AR Quick Look was tested only by exporting the file on a desktop browser, not yet on a real iPhone.
- Sharing to the app was tested in a desktop browser: a real multipart share sent to the service worker (Android's path), and real uploads to the share relay followed by opening them (iPhone's path). It has not yet been run from a phone's share sheet.
- Getting the item through the building (stairs, lift, corridors) is not checked.
- The sun layer doesn't shade the floor behind furniture, and takes windows as 90 to 210 cm above the floor where the sill isn't measured. It uses Kuala Lumpur's sun path unless the room's place to pray names another city.
- The wheelchair layer checks widths and turning space on the plan only, not door thresholds, the height of switches or the chair's own size: the card says to check with the person's own chair.
- The phone-compass reading has been tested with simulated orientation events in a desktop browser only, not yet on a real iPhone or Android phone.
- Ask Gemini knows only what the listing table says: no colours beyond the title, no reviews or stock. Its one-line reasons are Gemini's words, and the code check covers type, budget and the room check, not taste.
- No real purchase or delivery was followed end to end.

## Licence

MIT
