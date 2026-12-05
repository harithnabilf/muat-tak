# BRIEF: Muat Tak?

Entry for the ATOX × TAMAPUSC Malaysia AI Hackathon 2026. This file is everything a fresh session needs to build and submit the entry. It was written on Saturday 5 December 2026 at about 13:30 MYT, after research and the user's approval of the idea and plan.

**Hard deadline: Sunday 6 December 2026, 12:00 noon MYT (UTC+8).** Aim to have both forms filled by 11:30.

## 1. Standing rules

These come from the user's `CLAUDE.md` and apply to every session on this entry.

- The user's details are in `C:\Users\User\Documents\Claude\profile.md`. Free tools and API keys are listed in `C:\Users\User\Documents\Claude\resources.md`; the keys are in `C:\Users\User\Documents\Claude\.env`. Read both before building.
- Design follows Apple's approach. Look at apple.com and the Human Interface Guidelines before designing. Do not design from memory.
- Spend nothing. Use only free tiers or what `resources.md` lists.
- Put subagents on smaller models where that is good enough.
- You make the decisions and have full control to do whatever the entry needs. The user has given permission to upload videos to YouTube when the entry needs one. Ask the user only for what only they can give.
- The entry is done when a fresh subagent has checked it, you have improved what it found, and both submission forms are filled in through Claude in Chrome, stopped just before the final submit.
- On the user's WhatsApp Web, open and read only the group named "ATOX x TAMAPUSC Malaysia AI Hackathon 2026". Never other chats.
- Never commit the two `.xlsx` files in this folder (they hold about 350 participants' emails and phone numbers), API keys, or the user's phone and email. `.gitignore` already excludes the spreadsheets and PDFs. Never run `git add .` without checking `git status` first.

## 2. The competition

- **Event:** ATOX × TAMAPUSC Malaysia AI Hackathon 2026, in person at Asia Pacific University (APU), Kuala Lumpur. Theme: "Build for Malaysia. Create for the world."
- **Organisers:** ATOX (youth builder community started by Tsinghua and Peking University students; brands AttraX and TIDE), Watcha (AI product community), TAMAPUSC (Technological Association Malaysia, APU Student Chapter). **Sponsor:** Hi3D (AI 3D generation), which names the special track.
- **Our team:** ID MY-82, working label "UKM". Members on the organisers' sheet: Harith Nabil bin Farouk (the user), Nur Anis Nasuha Binti Rosli, Tan Sye Hng. Roles, team lead, presenter and final team name are not confirmed yet (see section 14).
- **Scale:** about 100 teams registered. Most chose campus-life or education tracks; about 20 chose the Hi3D track.

### Schedule (MYT)

| When | What |
|---|---|
| Sat 5 Dec 13:00–15:00 | Hi3D Creator Workshop (team is generating our 3D models here) |
| Sat 5 Dec 15:00–18:00 | Building, testing, mentoring rounds. Venue closes 18:00, no overnight stay |
| Sun 6 Dec 08:30–09:00 | Check-in and technical checks |
| Sun 6 Dec 09:00–12:00 | Building and rehearsal. **Both submissions due 12:00 noon** |
| Sun 6 Dec 13:00–15:00 | Project walkthrough: 6–8 judges visit tables, score each project, shortlist 8–10 |
| Sun 6 Dec 15:00–16:30 | Finalist pitches: 3 minutes pitch + 3 minutes Q&A |
| Sun 6 Dec 16:30–17:30 | Awards |

### Rubric (the handbook calls it "proposed, pending final approval")

| Criterion | Weight | What judges assess |
|---|---|---|
| Local Need & Potential Impact | 30% | Understanding of Malaysian user needs, evidence, potential benefit |
| Innovation & Creativity | 20% | Originality and relevance of the approach |
| AI Integration | 20% | Value from AI, appropriate tools, data needs and limitations |
| Prototype Execution | 20% | A demonstrable product, coherent user journey, testing evidence |
| Presentation & Pitch | 10% | Clear explanation and demo, evidence, limitations, next steps |

The handbook also says: "Explain what AI contributes, show the core user journey and distinguish measured results from expected benefits."

### Prizes (RM 5,000 total)

Grand Prize RM 1,500, First Runner-up RM 1,000, Second Runner-up RM 500 (mutually exclusive). Special awards, RM 500 each: Hi3D Special Award (Best AI 3D Creation), Best MVP, Best Social Impact, Most Promising Innovation. A placement can be combined with special awards. Only one project per team can receive awards.

**Hi3D Special Award eligibility** (from the briefing slides): use Hi3D in a core stage (AI 3D generation, 3D modelling, or model refinement and iteration), show proof of actual use (a model link, process screenshots, or a short workflow description), and complete both official submissions. There is also a separate Hi3D workshop gallery whose submissions "may be eligible" for the same award (section 11).

### Rules that affect us

- Entry must be in English. Teams are 3–5 people.
- Credit existing work, disclose AI tools and data sources, respect licences and privacy, keep credentials and personal data out of public demos.
- Organisers provide no API tokens.
- Judges must be able to open every shared link. Test each one in a private browser window.
- Keep a playable demo recording and a PDF of the slides as backup.

## 3. What decides the win

1. **The table walkthrough is the first gate.** About 100 teams, 6–8 judges and two hours means a judge spends a minute or two at our laptop. The demo must land in 60–90 seconds, run without wifi, and be striking in the first five seconds. Everything in the product is prioritised by whether a judge sees it in that window.
2. **The Attrax gallery card is the other first impression:** cover image, title and description.
3. **Judges are not announced.** Samantha Tang (Cradle Fund, on the Saturday programme) sat on the Build with AI MyHack 2026 judging panel; Cradle funds idea-to-MVP, so expect a "working MVP with a market" lens. Ts. Dr. Law Foong Li (APU School of Computing; software and requirements engineering, gamification) opened the event. Expect a Hi3D representative and Chinese-speaking organisers from ATOX.
4. **What ATOX shows off from past events:** something concrete you can see or touch, a specific user and place, humour or a personal story. Descriptions in their past gallery that read well name the user and place, say what the prototype shows, and say what is still unvalidated. One past entry stressed that "every number comes from deterministic, traceable code, never from an LLM". Our design principles match that tone; use it.
5. **Evidence is our weak spot and sits under the 30% criterion** (section 9). The team's on-site survey fixes it. Lead the pitch with the survey numbers.

## 4. The product

**Name:** Muat Tak? (Malay for "Will it fit?"). Use exactly this title on the deck, the demo and both forms.

**One line:** Paste a furniture listing. Muat Tak? gives three verdicts before you pay: will the box get up your stairs, will it fit your room, and what will it really cost delivered to your floor.

**User:** Malaysian renters, especially students in small rented rooms in walk-up flats (for example a 4th floor with no lift), who buy furniture on Shopee, Lazada, Taobao, Pinduoduo or IKEA and move into rooms that already have a bed and wardrobe.

**The three verdicts.** Each is shown with the Malay word and an English gloss.

| Verdict | Question | Decided by |
|---|---|---|
| **Lepas** (gets in) | Will each shipping box get through the entrance, corridors, stair landings and doors? | Deterministic path search on the measured route |
| **Muat** (fits) | Once assembled, does it fit the room without blocking a door swing or the walkway? | Deterministic clearance checks on the room plan |
| **Berbaloi** (worth it) | What is the landed cost in MYR, including shipping and upstairs fees? | Arithmetic on stated, official, estimated and unknown fees |

Every verdict has five possible states: **yes**, **yes with handling** (for example "stand it on end, two people"), **too close to call** (margin inside measurement tolerance), **no**, and **unknown** (names exactly what to measure or ask). "Unknown" is a valid answer and must never be hidden or rounded up to yes or no.

### Design principles (from the user's original concept; keep them)

- **Math over eyeballing.** True measurements decide fit and clearance. Visuals build intuition and must not fake precision. In the 3D view, always draw the item's true dimension box; the Hi3D mesh sits inside it as the visual.
- **Expose uncertainty.** Never hide a missing dimension, an unknown door swing or an unconfirmed fee. Each one becomes a specific prompt: "measure this" or "ask the seller this". A total with any unconfirmed fee is labelled "subtotal".
- **Assembled size and package size are different things.** Room fit uses assembled dimensions. Route fit uses each shipping box.

### What is new, and what is not

- **Not new:** photo to 3D furniture in a to-scale student room. A Devpost project called Toova does this with TRELLIS (https://devpost.com/software/toova). IKEA Kreativ, Amazon "View in Your Room" and Wayfair show their own catalogues in AR. Generic "will it fit through the door" calculators exist with manual inputs.
- **New:** nothing found combines delivery-path fit for the shipping boxes, room fit, and landed cost with upstairs fees, for marketplace listings and Malaysian walk-ups, while stating what it does not know. So the product and the pitch lead with the stairs test, not with room visualisation.

### What AI does and what it does not

| Job | Done by | Notes |
|---|---|---|
| Read a listing (screenshots, images, pasted text, any language) into structured data | Vision LLM | Assembled dimensions, each box's dimensions and weight, price, shipping terms, what is missing, with the source image for each value |
| Turn a product photo into a 3D model | Hi3D | Scaled by us to the stated dimensions |
| Cross-check stated size against the photo | Code | Compare the Hi3D model's proportions with the stated L:W:H and flag a mismatch ("the photo's proportions disagree with the size chart; check the variant") |
| Read a photo of a hand-drawn room sketch into a room plan | Vision LLM | Should-have. Always editable by hand afterwards |
| Draft the question to the seller | LLM | In the listing's language (Chinese for Taobao, Malay or English otherwise) with an English gloss |
| Decide Lepas, Muat and Berbaloi | Deterministic code, no LLM | Every verdict shows its numbers |

## 5. The demo (build this first)

A guided **demo mode** that a presenter can run with the space bar or arrow keys, with large captions, entirely on saved data with no network. It uses one real room, one real route and real listings (section 8).

1. **Pick the sofa** (0–15 s). A real Taobao listing in Chinese. The size chart image is read into assembled size and box size; one field is flagged "seller didn't state this".
2. **Muat** (15–35 s). The Hi3D model drops into the rented room at true scale. The presenter drags it; walkway widths update live and the wardrobe door arc turns red when blocked. "Find best spot" places it.
3. **Lepas** (35–60 s). Press "Send it up". The box climbs the stairwell in 3D, turn by turn, and jams at a landing. The pinch point is shown in centimetres, with "the longest box your stairs take is N cm". Swap to the flat-pack alternative: it clears and the verdict turns green.
4. **Berbaloi** (60–75 s). The cost card adds price, shipping and upstairs fee. One fee is unconfirmed, so the total reads "subtotal", with a drafted message to the seller in Chinese.
5. **Close** (75–90 s). The saved "Muat Pass": layout, verdicts and a delivery-day checklist.

**This script is the intended shape, not a known result.** No route or box has been measured yet, so nobody knows which item jams.

- As soon as the route measurements arrive, run the solver on every saved listing and choose the hero item and the alternative by their actual verdicts.
- Never adjust a measurement, the tolerance or a listing's numbers to produce a jam, a pass, a missing field or an unconfirmed fee. Show what the real data gives.
- If nothing fails on the measured route, either measure a tighter real stairwell, or lead step 3 with the route limit ("your stairs take boxes up to N cm") and a "yes with handling" case.
- The same goes for steps 1 and 4: show a "seller didn't state this" field and an unconfirmed fee only where the real listing has them. Marketplace listings usually do.

The jam at the landing is the image judges should remember. Make it look and feel good: smooth camera, readable labels, a clear red contact point. A light touch of humour is welcome (the sofa-on-the-stairs moment is universally recognised) as long as it stays original; do not use film or TV quotes or imagery.

Also build a normal mode in which a judge can try things freely: pick any saved listing, drag furniture, edit a route measurement and watch the verdict change, and upload a screenshot of a listing for live reading when the network and API are available.

## 6. Scope

**Must have (in this order)**
1. Route model and path solver with the 3D stairwell animation (Lepas).
2. Room plan with live clearance checks and drag-to-place (Muat).
3. Listing fixtures with parsed data and the cost card (Berbaloi).
4. Hi3D models loaded at true scale, with the dimension box.
5. Demo mode, offline.
6. Public deployment of the same app.

**Should have**
7. Live listing reading from uploaded screenshots through a server-side proxy.
8. Seller question drafts.
9. "Find best spot" placement search.
10. Muat Pass (printable one-page summary).
11. Hand-drawn sketch to room.
12. "Your route limit": the largest box the measured route takes, shown once and reused to filter listings.

**Could have**
13. Time-of-day sun slider for a window, with a glare warning on a desk (use SunCalc with Kuala Lumpur coordinates and the window's bearing).
14. Live Hi3D generation from a new photo through the API.

**Cut**
- Live scraping of Shopee, Lazada or Taobao (blocked by logins and anti-bot measures). Use saved real listings and screenshot upload, and say so plainly.
- Automatic matching of the same item across platforms. Comparing two or three saved listings side by side is enough.
- Rain exposure.
- Accounts and sign-in. Save state in the browser.

## 7. How to build it

These are decisions, not suggestions, unless a check at build time shows one cannot work.

### Stack

- Vite + React + TypeScript, three.js through `@react-three/fiber` and `@react-three/drei`. State in a small store such as Zustand, persisted to `localStorage`.
- **The app must work fully with no backend, on fixtures.** Live AI features light up only when the `/api` proxy answers. This gives one codebase for the offline table demo and the public URL.
- API keys stay server-side in the proxy. Never ship a key to the browser or commit one.
- Product code lives in `app/` inside this folder. Run the solver in a Web Worker so the UI never stalls.
- Local tools confirmed on this machine: git 2.55, Node 24, npm 11, Python 3.14, ffmpeg, `gh` logged in as `harithnabilf`. Not installed: Vercel CLI, Wrangler, LibreOffice (use `npx` for the first two).

### Deployment (free), in order of preference

1. **Vercel hobby tier** with serverless functions under `/api`. Needs the user to log in once (`npx vercel login`); ask them.
2. **Cloudflare Pages + Functions**, if the existing `CLOUDFLARE_API_TOKEN` has permission to deploy (check; it was issued for Workers AI).
3. **GitHub Pages**, static only. The public site then runs on fixtures and the live AI features run from the team's laptop (`npm run dev` with the proxy) at the table.

Whatever is used, the Attrax form requires a deployed, publicly reachable URL, "not a local or editor-preview URL".

### AI providers (all free; see `resources.md` for limits)

- Vision and structured output: Gemini API first, then Mistral, then Groq or OpenRouter free models as fallbacks. Free limits are small (some Gemini models allow only 20 requests a day, Flash Lite 500), so: cache every result, pre-compute the fixtures, and build a fallback chain.
- Do not hard-code model names from memory. List each provider's current models through its API at build time and pick a vision-capable one.
- Ask for JSON that matches a schema and validate it in code. Normalise units (mm, cm, m, inches) and reject implausible values instead of displaying them.

### Listing data shape (guide)

```ts
type Sourced<T> = { value: T | null; status: 'stated' | 'official' | 'estimated' | 'unknown'; source?: string };
type Box = { l: Sourced<number>; w: Sourced<number>; h: Sourced<number>; kg: Sourced<number> }; // cm
type Listing = {
  id: string; platform: 'taobao' | 'shopee' | 'lazada' | 'ikea' | 'other'; url: string;
  titleOriginal: string; titleEn: string;
  price: Sourced<number>; currency: 'MYR' | 'CNY'; fxRate?: { rate: number; date: string };
  assembled: { l: Sourced<number>; w: Sourced<number>; h: Sourced<number> };
  shipsAssembled: Sourced<boolean>; boxes: Box[];
  shipping: Sourced<number>; upstairsFee: Sourced<number>; assemblyFee: Sourced<number>;
  mayStandOnEnd: Sourced<boolean>;
  missing: { field: string; askSeller: { original: string; en: string } }[];
  model?: { glb: string; hi3dLink?: string };
};
```

Every number the UI shows carries its status as a small label: "from listing", "official rate, checked 5 Dec 2026", "estimate", or "unknown, ask".

### Lepas: route model and solver

The route is an ordered list of segments from the kerb to the room, each with measurements that are marked measured, estimated or unknown:

- **Opening** (door or gate): clear width, clear height.
- **Corridor**: clear width, ceiling height.
- **Corner** (L-turn): width in, width out, ceiling height.
- **Stair flight**: clear width, riser and tread (gives the slope), headroom.
- **Half landing** (U-turn between flights): landing depth, total width, gap or wall between the flights, handrail height, ceiling height above the landing.
- **Lift**: door width and height, car width, depth and height.

For each shipping box (dimensions a ≤ b ≤ c), check every segment:

- **Opening:** the box passes if some pair of its dimensions fits the opening's width × height (allow rotation of the cross-section in the opening plane; use a correct rectangle-in-rectangle test).
- **Corner, carried level:** choose which box axis is vertical (it must be under the ceiling height). The plan footprint l × w passes a corner with corridor widths A and B only if w ≤ min(A, B) and l ≤ the minimum over θ in (0, π/2) of (A·sin θ + B·cos θ − w) / (sin θ · cos θ). Unit-test this against the classic ladder case: with w = 0 the limit is (A^(2/3) + B^(2/3))^(3/2).
- **Half landing:** analytic formulas are not enough. Search the configuration space (x, y, rotation) of the plan footprint inside the free space of the stairwell (two flight strips plus the landing) with breadth-first or A* search at about 2.5 cm and 3° resolution, with rectangle-against-wall collision tests. Try each allowed vertical orientation. Add a "lift over the handrail" mode: if ceiling height allows the box to be carried above the handrail, the wall between flights stops blocking.
- **Stair flight:** check the cross-section against the clear width and the headroom measured perpendicular to the slope.
- **Lift:** fits if the sorted box dimensions fit the car, or diagonally in the depth × height plane with the third dimension under the car width, and the box passes the lift door.

Outputs:

- A verdict per segment and overall, in the five states of section 4. "Yes with handling" covers on-end and over-the-rail solutions, and is only allowed when the listing does not forbid standing the item on end (otherwise it becomes a seller question).
- "Too close to call" when a path exists only with less margin than the measurement tolerance (default 3 cm, adjustable).
- "Unknown" when any needed dimension is missing, listing exactly which.
- The found path, which drives the 3D animation. On failure, animate to the furthest configuration reached and mark the contact.
- **The route limit:** binary-search the longest box length that still passes, for the box's other two dimensions. Show it as "your stairs take boxes up to N cm".

**What the solver can and cannot claim.** As specified it searches plan position and rotation for a box carried level or on end. It does not model a box pitched along the stair slope, which is how movers often get a long item round a landing. So:

- Either add pitch to the search (a few discrete pitch angles, each changing the plan footprint and the height needed), or word a failure as "no level or on-end path found; tilting along the stairs is not modelled". Do not show a flat "won't fit" that the search cannot prove.
- A pass is reliable (a found path is a real path, within the measurements and tolerance). A fail is a warning with a stated limit.
- State the other limits in the UI and the deck too: a search at a stated resolution, rigid boxes, and only the measurements entered.

**Time-box the landing search to 20:00 on Saturday.** If it is not working by then, ship the analytic door, corridor, corner and on-end checks, show the half landing as "unknown, check by hand" with the route limit from the analytic checks, and animate the box only through the segments that are solved.

Write unit tests for the solver first. It is the core claim of the entry, and "testing evidence" is scored.

### Muat: room model and checks

- Plan-view room (rectangle or L-shape) with walls; doors with hinge side, swing direction and leaf width; windows with wall, position, width, sill height and compass bearing; fixed furniture as footprints with height, plus their own use zones (wardrobe door swing, drawer pull-out, chair space at a desk).
- Live while dragging: overlaps; any door or wardrobe swing blocked, with the intrusion in cm; the narrowest walkway from the room door to the bed, wardrobe front, desk and window, computed as the widest available path on a grid.
- Walkway thresholds are ours and adjustable: default green at 60 cm or more, amber from 45 to 60, red below 45. Label them as defaults. Do not present them as a standard unless you verify and cite one.
- Rotate in 90° steps, snap to walls, and "Find best spot": a brute-force search over wall-aligned positions that maximises the narrowest walkway with nothing blocked.

### Berbaloi: landed cost

- Lines: item price (CNY converted to MYR with a stated rate and date), shipping, upstairs or no-lift fee, optional assembly. Each line has a status.
- **IKEA Malaysia, official** (read on 5 Dec 2026 at https://www.ikea.com/my/en/customer-service/services/delivery/): parcel delivery RM9 for 0–3 kg and RM19 for 3–25 kg; for truck delivery, "an additional flat rate of RM98" applies for the 3rd to 5th floor with no lift access "or if items cannot fit in the lift", paid to the service provider, and the service is "only applicable up to the 5th storey". Rates exclude 6% SST. Re-read the page for the truck base rates before using them.
- For marketplaces, the upstairs fee is usually unknown: show it as "unknown, ask the seller", add the drafted question, and label the total "subtotal". If you estimate shipping from volume, cite the rate card and label it an estimate.
- Tie the verdicts together: if Lepas says the box cannot use the lift or stairs, the cost card must say what that means (for IKEA above the 5th storey: no stair carry is offered).

### Hi3D pipeline

- **Guaranteed path:** the team generates models in the Hi3D web app or Hi3D Agent during the workshop and drops GLB files and process screenshots into `inbox/hi3d/` (see `inbox/README.md`). This alone satisfies the award's "core stage plus proof" rule.
- **Until models arrive,** render parametric placeholder furniture from the dimensions so the build is never blocked. Swap in the GLBs when they land.
- **Optimise every GLB for the web.** Hi3D output is very high-poly (default about 2 million faces, minimum 100,000), so a raw file is tens of MB. Use `npx @gltf-transform/cli` (simplify, meshopt or draco, resize textures to 1024 px WebP) to get each model to roughly 1.5 MB or less. Then scale it so its bounding box matches the listing's assembled dimensions, and keep a manual rescale control.
- **Stretch: API or MCP.** These facts were read by a research subagent on 5 Dec 2026; verify against the docs before relying on them.
  - Docs: https://docs.hi3d.ai/en/api. Keys: https://platform.hi3d.ai/console/apiKey (the user must create them).
  - Auth: `POST https://api.hitem3d.ai/open-api/v1/auth/token` with Basic auth returns `data.accessToken`, used as a Bearer token.
  - Submit: `POST /open-api/v1/submit-task` (multipart) with `images` or 2–4 `multi_images`, `model=hi3dv3.0`, `resolution`, `pbr`, `rmbg`, `face` (100,000 to 5,000,000) and `format` (glb, obj, stl, fbx, usdz, 3mf).
  - Poll: `GET /open-api/v1/query-task?task_id=`. Result URLs expire after one hour, so download at once.
  - Cost: about 45 credits per textured v3.0 model at standard quality. The free plan has 100 credits and no downloads. Whether the partner month's credits work through the API is not confirmed. Do not buy credits.
  - MCP server: `https://agent.hi3d.ai/mcp` (Streamable HTTP, OAuth; lists Claude Code as supported). The user must authorise it in a browser.
- **Proof to collect for the award:** the Hi3D share link of each model, the process screenshots, credits used, and a five-line workflow description. Put them in the README, the deck and form field 8.
- Add a `/models` page: a gallery of the Hi3D creations with the source photo, the model viewer, the true-scale dimension box and the workflow. This is also the link for the Hi3D workshop gallery (section 11).

### Design

- Before designing, open apple.com and the Human Interface Guidelines and take the direction from what you see there.
- Intent: a calm, precise measuring instrument. The 3D scene is the hero; text is large and sparse; verdict colours are used sparingly and never as the only signal (add words and icons).
- It will be judged on a laptop at a table and projected on stage. Check it at 1366 × 768 and at 1920 × 1080. Captions in demo mode must be readable from two metres.

## 8. Data for the demo

Use real data and say where it came from. Until the team's data arrives, use placeholders that are marked `PLACEHOLDER` in the fixtures and are never shown or described as measured.

- **Room:** one team member's real rented room: wall lengths, door and window positions, existing bed and wardrobe, with photos. If nobody has one, use a room at the venue or a clearly labelled typical room and say so.
- **Route:** one real stairwell and door, measured with a tape. Either a team member's walk-up or the staircase beside the venue (Block C, APU). A route the judges can walk to is a strong demo detail.
- **Listings (6–8 real ones):** at least a Taobao sofa that ships assembled (should fail the stairs), a flat-pack alternative that passes, a Shopee wardrobe, a desk, and one IKEA item. IKEA publishes package dimensions and weights per box, which gives ground truth for testing the listing reader.
- The team's drop folder and file formats are in `inbox/README.md`. Check `inbox/` at the start of every work block.

## 9. Evidence

Give the source for every number in slides and forms. Keep "measured" and "expected" apart in every sentence.

**Read first-hand by the planning session on 5 Dec 2026**
- IKEA Malaysia's RM98 no-lift flat fee for floors 3–5, parcel rates, and the 5th-storey limit (official page, URL in section 7).

**Reported by research subagents; open each page and confirm the wording before quoting**
- 19.7% of Malaysian households rented in 2024 (DOSM figure reported by The Edge: https://theedgemalaysia.com/node/787122).
- Taobao Malaysia says more than 1 million furniture items now ship directly to Malaysia (Malay Mail, 21 Oct 2026: https://www.malaymail.com/amp/news/life/2026/10/21/taobao-malaysia-kicks-off-1111-sale-with-free-shipping-on-400m-items-with-ai-powered-shopping-features/240027).
- Taobao's own shopping guide tells buyers to "confirm accessibility for narrow staircases or elevators" and says returning bulky goods by standard courier "can be prohibitively expensive" (https://world.taobao.com/lang/en-us/shopping-guide/2042739750338560000.htm). Not Malaysia-specific.
- A Malaysian buyer on Lowyat reports "shipping without assembly cost is RM172!" for IKEA (https://forum.lowyat.net/topic/5512411, March 2025). One anecdote.

**Not verified; do not use as fact**
- "47% of first-year urban students live off-campus" (secondary source).
- "Over 6 million Malaysians rely on room rentals" (a platform's own claim).
- "RM400 to carry a sofa upstairs" (from a freight forwarder's sales page).
- Any count of walk-up flats.

**What research could not find:** recent first-hand Malaysian posts about furniture stuck on stairs or not fitting a room. Both the `last30days` and `agent-reach` skills were run on 5 Dec; Xiaohongshu could not be searched without a login. What did turn up was mostly about cost surprises. So:

- **The team's survey is the main evidence.** The team is surveying renters among the roughly 150 participants on Saturday afternoon (questions in `inbox/README.md`). Report n, say it is a convenience sample of hackathon participants, and lead the pitch with the result.
- **Let the survey choose the emphasis.** If cost surprises outrank stairs problems, give Berbaloi equal billing in the pitch. The demo order can stay.
- **Have the flat-pack answer ready.** Flat-pack shrinks the stairs problem but does not remove it (long wardrobe panels, sofas, mattresses, assembled imports), and it does nothing for room fit or cost.

## 10. Validation to run and report

"Testing evidence" is scored under Prototype Execution, and form field 15 asks for it.

1. **Solver unit tests:** analytic cases with known answers, plus the measured route.
2. **Listing reader accuracy:** on the IKEA items, compare extracted box dimensions with IKEA's published ones. Report the count correct out of the count tested.
3. **Physical check of the hero case (required):** the team carries a real box, or a mock-up of the hero box's length made from a tape measure or a taped-together pole, through the measured stair turn and compares the result with the solver's verdict. Photograph it. If the two disagree, the physical result wins: fix the solver or change the hero case, and report the disagreement as a finding.
4. **Five user tests on Sunday morning:** other participants try the core flow. Record whether they finish, the time taken, where they got stuck, and one quote each (with permission, first name or anonymous).
5. **Survey result:** n and the percentages.

Write limitations plainly: saved listings, not live scraping; one room and one route measured; the solver's resolution and rigid-box assumption; small survey sample; no real purchase or delivery was followed end to end.

## 11. Deliverables

### A. Feishu form: "ATOX AI for Malaysia 2026 — Project & PPT Submission"

URL: https://wcndia7nxaeh.feishu.cn/share/base/form/shrcn2Pf29vzhdVW7FlA7ErT3Zg. It opened without a login. One entry in English per team. Fields as read on 5 Dec (`*` = required):

1. `*` Team name
2. `*` Project title. "Use the same title on your pitch deck and demo."
3. `*` Team contact name
4. `*` Team contact email
5. `*` Team members and roles. "List all 3–5 team members with their full names and roles or contributions. Identify the team lead."
6. `*` Track selection. The options looked like checkboxes in a screenshot, but nobody has clicked them, so verify when filling. If several can be ticked, tick **Hi3D Special Track | Imagine Beyond 3D**, **SMEs & Cross-Border Commerce** and **Smart Mobility & Campus Life**. If only one is allowed, choose **Hi3D Special Track | Imagine Beyond 3D**: it is the only track with its own award, and the other prizes are open to every track.
7. `*` Project summary. "In 100–200 words, describe the problem in Malaysia, who experiences it, what you built and how it helps. Include evidence of the need if available."
8. `*` AI approach and data sources. "Explain what AI does in your solution and why you chose it. List the models, APIs, tools and data sources used, with relevant licences and limitations."
9. `*` Working prototype or live demo. "Share a working demo URL and brief test instructions… Keep credentials and personal data out of shared materials."
10. `*` Pitch deck (.pptx). A link that lets reviewers open or download the PowerPoint file. "Cover the problem, users, solution, core demo, AI approach and what you learned."
11. `*` Pitch deck PDF backup. A link to a PDF export of the same deck.
12. `*` Recorded demo. "A short, playable video showing the prototype and its core user flow."
13. Source code or project files (optional).
14. `*` Existing work and hackathon contributions. "Identify any pre-existing code, assets or research. Explain what your team built or improved during the hackathon and credit third-party or AI-generated material where relevant."
15. `*` Validation and next steps. "Explain what you tested, what you learned from users or prototype runs, and what you would test next. Include any limitations that matter for judging."
16. Final pitch presenter(s) (optional).
17. `*` Submission confirmation (a checkbox confirming details are correct, links work, prior work and AI and data sources are disclosed).
18. `*` Prototype or Webpage Submission. "This form is a technical backup only; successful complete Portfolio submissions do not need it." Put the live demo URL.

For field 14: nothing existed before the event. Everything was built on 5–6 December. Disclose that the code was written with an AI coding assistant (Claude Code), that 3D models were generated with Hi3D, and name every model, library and data source.

### B. Attrax demo gallery

URL: https://portfolio.attrax.ai/tamapusc. Click "Submit". Fields: Project Name `*`, Your Name `*`, Email `*`, WhatsApp `*` (contact details are for organisers only), Live Demo URL `*` ("Must be a deployed, publicly reachable link… Not a local or editor-preview URL"), GitHub Repository (optional), Team Members (optional; separate with commas or line breaks), Session `*` (choose **12.04-12.06 ATOX × TAMAPUSC Malaysia AI Hackathon 2026**), Cover Image `*` (JPG, PNG or WEBP, 5 MB maximum), Description `*`, and a required consent box letting ATOX use the project's materials for showcase and promotion. Ask the user before ticking the consent box.

### C. Hi3D workshop gallery

URL: https://portfolio.attrax.ai/hi3d (same dialog; choose session **12.05 ATOX × Hi3D Workshop**). Deadline also 12:00 noon Sunday. Submit the `/models` page there. Check with the user whether a teammate already submitted something from the workshop.

### D. Files and links the forms need

- Live public demo URL.
- Source repository link (see section 12 on what goes public).
- Pitch deck as `.pptx`, and the same deck as PDF. LibreOffice is not installed; check whether PowerPoint is, or build the deck in a way that produces both files. Keep it to about 8 slides for a 3-minute pitch.
- Recorded demo video, 60–120 seconds, on YouTube (the user has approved uploads). Capture demo mode with on-screen captions; ffmpeg is available.
- Cover image, 16:9, under 5 MB: the box jammed on the stairs with the title.
- Offline backups on the laptop: a local build of the app, the video file, the PDF.

### E. For the room

- A 60–90 second table script that follows section 5, with one line each for "what AI does", "what we measured" and "what we don't know yet".
- A 3-minute pitch script: the user and the moment of pain, the survey number, the three verdicts shown live, what AI does and what math does, Hi3D's role, validation, limits, next step. The next step can be a pilot with a student housing group or a seller-side "Muat-checked" label that cuts returns.
- Q&A answers for: flat-pack, "why not just use a tape measure", "why not AR", how listings get in without scraping, solver accuracy, business model, what was built during the event, and privacy of room data.
- Optional props: a hand-drawn room sketch for a judge to snap, a tape measure, and a printed Muat Pass.

### Prize targeting

- **Grand Prize:** the rubric, through the table demo.
- **Hi3D Special:** Hi3D as a core pipeline step, the `/models` gallery, proof collected, both galleries submitted.
- **Best MVP:** a complete, deployed, tested journey.
- **Most Promising Innovation:** the delivery-path solver and the "unknown is an answer" stance, timed with Taobao's furniture push into Malaysia.
- **Best Social Impact:** the weakest fit. Mention students on tight budgets and avoided waste from returns, but do not bend the entry toward it.

## 12. Repository

- This folder is the private repo `harithnabilf/muat-tak-hq`. It holds this brief and internal notes, so keep it private: a GitHub search for the event name already surfaces other teams' repos.
- Product code goes in `app/`. For the submission, publish the product code as a separate public repo named `muat-tak` with a clean history (for example with `git subtree split --prefix app`), containing no brief, no `inbox/` raw data, no personal data and no keys. Give it a README with what it does, how to run it, AI and data disclosure, Hi3D proof and limitations.
- Commit and push to the private repo often.

## 13. Timeline

| By | Milestone |
|---|---|
| Sat 18:00 | Core flow runs locally on placeholders: route solver with stair animation, room drag with checks, cost card |
| Sat 23:00 | Real room, route, listings and Hi3D models in; deployed publicly; live listing reading works |
| Sun 08:30 | Demo mode polished; deck v1; table and pitch scripts |
| Sun 10:00 | User tests logged; video recorded and uploaded; cover image done |
| Sun 11:00 | Fresh subagent review done and its findings fixed; every link tested in a private window |
| Sun 11:30 | Both forms (and the Hi3D gallery) filled through Claude in Chrome, stopped before submit; user submits |
| Sun 12:00 | Deadline |

If time runs short, cut from the bottom of section 6. Never cut the offline demo mode, the deck, the video or the form answers.

## 14. Open questions for the user

The user approved the plan without answering these. Ask once at the start, then proceed on the defaults.

1. Did Saturday's opening name the judges or confirm the rubric? Default: rubric as in section 2.
2. Are the team's Hi3D accounts on the free Pro month, and can the user create an API key or authorise the MCP server? Default: models come only from the workshop files in `inbox/hi3d/`.
3. Is there a real rented room and walk-up to measure tonight, and does anyone have a true story of furniture not fitting or not making it upstairs? Default: measure the venue staircase; use a labelled typical room. A true story, if there is one, opens the pitch. Never invent one.
4. Final team name, each member's role, the team lead and the presenter. Default: team name "UKM", contact is the user. Note that "anis nasuha" also appears under another team (MY-84) on the organisers' sheet; confirm she is on ours.
5. Deployment: can the user log in to Vercel? Default: try Cloudflare, then GitHub Pages.
6. Survey results and user-test notes, as they come in.
