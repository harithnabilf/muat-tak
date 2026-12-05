# Muat Tak?

*Malay for "Will it fit?"*

Measure your room once, with your phone. Then see any furniture listing in it at its true size and get two verdicts before you pay:

| Verdict | Question | Decided by |
|---|---|---|
| **Muat** (fits) | Once assembled, does it fit your room without blocking a door swing or the walkway, and under the ceiling? | Deterministic clearance checks on your room plan |
| **Berbaloi** (worth it) | What does it cost delivered to your floor, in MYR? | Arithmetic on stated, official, estimated and unknown fees |

Built for Malaysian renters, especially students in rented rooms, who buy furniture on Shopee, Lazada, Taobao or IKEA.

Every verdict can be **yes**, **too close to call** (inside the measuring tolerance), **no**, or **unknown** (it names exactly what to measure or ask). Unknown is a valid answer and is never rounded up or down.

Entry for the ATOX × TAMAPUSC Malaysia AI Hackathon 2026 (Kuala Lumpur, 5–6 December 2026), Hi3D Special Track.

**Try it:** https://harithnabilf.github.io/muat-tak/ (guided demo: https://harithnabilf.github.io/muat-tak/#/demo)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173, with the /api listing reader
npm test           # room, cost, share-link and reader unit tests
npm run build      # static build in dist/, works offline from any static server
npm run serve      # build, then serve the app and the /api reader on http://localhost:8787
```

The app works fully offline on saved listings, and anyone can add a listing by typing its numbers in. Reading a listing from screenshots or pasted text needs the `/api` proxy in `server/`, which holds the API keys: it runs inside `npm run dev` and `npm run serve`, and is not on the public static site. Keys are read from `GEMINI_API_KEY`, `MISTRAL_API_KEY` and `OPENROUTER_API_KEY` in the environment, a file named by `MUAT_ENV`, or the first `.env.local` or `.env` in this folder or its parents. They never reach the browser.

- `#/room` creates or edits your room. `#/room/<code>` opens a room sent from another device.
- `#/example` looks around with an example room (typical numbers, not measured).
- `#/demo` runs the guided demo (space or arrow keys).
- `#/models` shows the Hi3D models at true scale.

## How it decides

- **Your room.** A rectangular room: the two wall lengths, ceiling height, doors (wall, distance from a corner, opening width, hinge side, in or out), windows, the furniture already there (size and position, dragged on the plan), and the floor and lift. Every length is marked as measured with the phone camera or typed in, and the plan redraws as you type, so a wrong corner shows at once.
  - **Camera measuring** uses WebXR hit-testing (Chrome on Android phones with ARCore): tap two points on the floor and the horizontal distance between them fills the field. Heights are typed, because the camera only measures along the floor. Safari on iPhone has no WebXR AR, so iPhone users type lengths from Apple's Measure app or a tape. **Accuracy has not been checked against a tape yet**; until it is, treat camera lengths as approximate and check tight spots by hand.
  - **Send to another device** puts the room in a link (no server), so a room measured on a phone opens on a laptop.
- **Muat.** Overlaps, door and wardrobe swings (how far each opens), and the widest walkway from the door to the bed, wardrobe, window and the new item on a 5 cm grid; the item's height against the ceiling, and for flat-pack wardrobes and bookcases the diagonal needed to stand them up after building them on the floor. Walkway colours (60 cm and up clear, 45 to 60 tight, under 45 blocked) are our defaults, not a standard.
- **Berbaloi.** Item price (CNY converted at the Bank Negara Malaysia middle rate with its date), shipping, the upstairs or no-lift fee for your floor and lift, optional assembly. Any unknown fee, including a floor not yet entered, makes the total a **subtotal**.

## AI and data

| Job | Done by |
|---|---|
| Read a listing (up to 4 screenshots or pasted text, any language) into sizes, boxes, price, what it was read from, and what is missing | Vision LLM through the server-side proxy: Gemini Flash-Lite, then Gemini Flash, Mistral Small and an OpenRouter free model if one fails. Model names are taken from each provider's model list at start-up, not hard-coded. |
| Turn a product photo into a 3D model | Hi3D |
| Draft the question to the seller in the listing's language | The same LLM call, for what the listing leaves out; deterministic templates for fees offline |
| Decide Muat and Berbaloi | Deterministic code, no LLM |

The reader's answer is never used as is. In the browser every number is converted to cm, checked against plausible ranges (implausible or unit-less values become "unknown" with the reason shown), and kept with the text it was read from. "Ships assembled" is only used when the reader can quote the listing saying so. The person sees every value marked "read by AI, check" and corrects it before the listing is added.

**Reader accuracy.** On the six IKEA Malaysia listings, with IKEA's published package data as ground truth, the reader gets 12 of 12 box sizes, 12 of 12 box weights and 18 of 18 assembled sizes right from the product page text (sizes within 0.5 cm). Getting there took two fixes made on this same set: the model twice read a sofa's backrest height as its overall height, so the browser now drops any number whose quoted text names a part (backrest, seat, arm and the Malay and Chinese words). Treat it as a check, not an unbiased test. Run it with `READER_CHECK_DIR=<folder of ikea-*.md or .png> npx vitest run scripts/reader-check`.

Data sources: IKEA Malaysia product pages and delivery page (read 5 December 2026), Bank Negara Malaysia exchange rate API. Listings are saved copies, not live scraping. The example room is typical values, not measurements.

The code was written during the hackathon with an AI coding assistant (Claude Code). Furniture is drawn as parametric stand-ins built from the listed sizes until the team's Hi3D models are added; the Models page labels which is which.

## Limitations

- Saved listings, screenshot reading and typed-in listings, not live scraping.
- The AI reader is on the local server only, not the public static site.
- Rectangular rooms only. Furniture turns in 90° steps.
- Camera measuring needs Chrome on an Android phone with ARCore, and its accuracy is not yet checked against a tape.
- Getting the item through the building (stairs, lift, corridors) is not checked.
- No real purchase or delivery was followed end to end.

## Licence

MIT
