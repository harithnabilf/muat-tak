# Muat Tak?

*Malay for "Will it fit?"*

Paste a furniture listing. Muat Tak? gives three verdicts before you pay:

| Verdict | Question | Decided by |
|---|---|---|
| **Lepas** (gets in) | Will each shipping box get through the gate, corridors, stair landings and doors? | Deterministic path search on the measured route |
| **Muat** (fits) | Once assembled, does it fit the room without blocking a door swing or the walkway? | Deterministic clearance checks on the room plan |
| **Berbaloi** (worth it) | What does it cost delivered to your floor, in MYR? | Arithmetic on stated, official, estimated and unknown fees |

Built for Malaysian renters, especially students in rented rooms in walk-up flats, who buy furniture on Shopee, Lazada, Taobao or IKEA.

Every verdict has five possible states: **yes**, **yes with handling** (for example "stand it on end"), **too close to call** (inside the measuring tolerance), **no**, and **unknown** (it names exactly what to measure or ask). Unknown is a valid answer and is never rounded up or down.

Entry for the ATOX × TAMAPUSC Malaysia AI Hackathon 2026 (Kuala Lumpur, 5–6 December 2026), Hi3D Special Track.

**Try it:** https://harithnabilf.github.io/muat-tak/ (guided demo: https://harithnabilf.github.io/muat-tak/#/demo)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # solver, room and cost unit tests
npm run build      # static build in dist/, works offline from any static server
```

The app works fully offline on saved listings. Reading a new listing from a screenshot needs a server-side proxy that holds the API keys; it is being added and is not on the public site.

- `#/demo` runs the guided demo (space or arrow keys).
- `#/models` shows the Hi3D models at true scale.

## How it decides

- **Lepas.** The route is a list of segments (openings, corridors, corners, stair flights, U-turn half landings, lifts), each with measurements marked measured, estimated, placeholder or unknown. Doors and corridors use an exact rectangle-in-rectangle test (Carver's condition), corners use the closed-form corner formula, and half landings use a configuration-space search over (x, y, rotation) of the box footprint at 2.5 cm and 1.5° steps. Each move between grid states is checked against the exact region the box sweeps, so **a path found is a real path**. A failure is a warning, not a proof: the search is rigid-box, plan-view only, and does not model tilting the box along the stair slope. Cross-checked against the exact corner formula on six geometries, the search stops 6 to 7.5 cm short of the true limit and never beyond it, so a box within 8 cm of passing is reported as "too close to call", not "no".
- **Muat.** Plan-view room with doors, windows and existing furniture. Overlaps, door and wardrobe swings (how far each opens), and the widest walkway from the door to the bed, wardrobe, window and the new item on a 5 cm grid. Walkway colours (60 cm and up clear, 45 to 60 tight, under 45 blocked) are our defaults, not a standard.
- **Berbaloi.** Item price (CNY converted at the Bank Negara Malaysia middle rate with its date), shipping, the upstairs or no-lift fee, optional assembly. Any unknown fee makes the total a **subtotal**.

## AI and data

| Job | Done by |
|---|---|
| Read a listing screenshot (any language) into sizes, boxes, price and what is missing | Vision LLM through a server-side proxy (in progress) |
| Turn a product photo into a 3D model | Hi3D |
| Draft the question to the seller in the listing's language | Deterministic templates (LLM drafting in progress) |
| Decide Lepas, Muat and Berbaloi | Deterministic code, no LLM |

Data sources: IKEA Malaysia product pages and delivery page (read 5 December 2026), Bank Negara Malaysia exchange rate API. Listings are saved copies, not live scraping. The route and room marked PLACEHOLDER are typical values, not measurements.

The code was written during the hackathon with an AI coding assistant (Claude Code). Furniture is drawn as parametric stand-ins built from the listed sizes until the team's Hi3D models are added; the Models page labels which is which.

## Limitations

- Saved listings and screenshot upload, not live scraping.
- One room and one route measured; anything marked PLACEHOLDER is not measured.
- The stairs search is plan-view, rigid-box, at a stated resolution, and does not model tilting a box along the slope.
- No real purchase or delivery was followed end to end.

## Licence

MIT
