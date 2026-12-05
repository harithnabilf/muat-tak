# Plan reader accuracy check

What is checked: a floor plan image goes in, a room in centimetres comes out (walls, doors, windows, furniture already in the room).
Ground truth: four plans we drew ourselves from rooms whose sizes we chose (tools/make-test-plans.py writes each PNG with a .truth.json). They are our drawings, not real homes.
Code: app/scripts/plan-check.test.ts. The AI's answer and the truth go through the same code the app uses (normalisePlan, snapToDrawing, seedFromReading, planToRoom) and the two rooms are compared.
Model: Gemini Flash-Lite (gemini-flash-lite-latest), 3 to 11 s a plan. Run 5 Dec 2026, about 18:00 MYT.

The plans: a bedroom labelled in mm with dimension lines; a three-room flat labelled in feet and inches inside each room (one room labelled depth first); a hand-drawn sketch in metres photographed at an angle; a studio labelled in cm with Malay furniture labels.

## How a reading becomes a room

1. The AI says where things are in the picture (0 to 1000 positions) and copies the lengths the plan labels. It is told never to estimate a length.
2. Code checks the answer and drops what is malformed (app/src/plan/planRead.ts).
3. Code moves walls, door and window gaps and furniture outlines onto the drawing's own lines, where the image shows them (app/src/plan/planSnap.ts, no AI). Only for plans seen square on.
4. Code turns positions into centimetres using the labelled wall lengths (app/src/plan/planGeom.ts).
5. The person sees the room in 3D and checks every measurement before it is used.

## Result with step 3 (what the app does)

| Plan: room | Walls read, cm | Doors found | Room door swing | Windows found | Furniture found | Model |
|---|---|---|---|---|---|---|
| bedroom-mm: Bedroom | 300 × 340 (true 300 × 340) | 1/1, worst 0 cm | hinge right, side right | 1/1, worst 1 cm | 3/3, edges mean 0 cm, worst 0 cm, 1 extra (chair) | gemini-flash-lite-latest |
| flat-ft: Living / Dining | 518.2 × 335.3 (true 518.2 × 335.3) | 1/1, worst 1 cm | hinge not read, side right | 1/1, worst 1 cm | 3/3, edges mean 2.3 cm, worst 24 cm | gemini-flash-lite-latest |
| flat-ft: Master Bedroom | 335.3 × 304.8 (true 335.3 × 304.8) | 1/1, worst 1 cm | hinge right, side WRONG | 1/1, worst 1 cm | 2/2, edges mean 0.1 cm, worst 1 cm | gemini-flash-lite-latest |
| flat-ft: Bedroom 2 | 274.3 × 304.8 (true 274.3 × 304.8) | 1/1, worst 0 cm | hinge right, side right | 1/1, worst 1 cm | 2/2, edges mean 0 cm, worst 0 cm | gemini-flash-lite-latest |
| sketch-m: My room | 320 × 290 (true 320 × 290) | 1/1, worst 10 cm | hinge WRONG, side right | 1/1, worst 1 cm | 3/3, edges mean 2.3 cm, worst 10 cm | gemini-flash-lite-latest |
| studio-cm: Studio | 365 × 420 (true 365 × 420) | 1/1, worst 1 cm | hinge right, side right | 2/2, worst 1 cm | 4/4, edges mean 0.1 cm, worst 1 cm | gemini-flash-lite-latest |

## Result without step 3 (the AI reader alone, same answers)

| Plan: room | Walls read, cm | Doors found | Room door swing | Windows found | Furniture found | Model |
|---|---|---|---|---|---|---|
| bedroom-mm: Bedroom | 300 × 340 (true 300 × 340) | 1/1, worst 5 cm | hinge right, side right | 1/1, worst 8 cm | 3/3, edges mean 8.3 cm, worst 22 cm, 1 extra (chair) | gemini-flash-lite-latest |
| flat-ft: Living / Dining | 518.2 × 335.3 (true 518.2 × 335.3) | 1/1, worst 8 cm | hinge not read, side right | 1/1, worst 36 cm | 3/3, edges mean 7.6 cm, worst 27.3 cm | gemini-flash-lite-latest |
| flat-ft: Master Bedroom | 335.3 × 304.8 (true 335.3 × 304.8) | 1/1, worst 27 cm | hinge right, side WRONG | 1/1, worst 2 cm | 2/2, edges mean 6 cm, worst 20 cm | gemini-flash-lite-latest |
| flat-ft: Bedroom 2 | 274.3 × 304.8 (true 274.3 × 304.8) | 1/1, worst 24 cm | hinge right, side right | 1/1, worst 39 cm | 2/2, edges mean 2.5 cm, worst 11 cm | gemini-flash-lite-latest |
| sketch-m: My room | 320 × 290 (true 320 × 290) | 1/1, worst 10 cm | hinge WRONG, side right | 1/1, worst 1 cm | 3/3, edges mean 3.3 cm, worst 12 cm | gemini-flash-lite-latest |
| studio-cm: Studio | 365 × 420 (true 365 × 420) | 1/1, worst 4 cm | hinge right, side right | 2/2, worst 38 cm | 4/4, edges mean 4.9 cm, worst 11 cm | gemini-flash-lite-latest |

"Worst" for doors and windows is the largest error in distance from the corner or width. Furniture "edges" compares each side of each piece's footprint.

## What this shows

- Wall lengths: right in all 6 rooms. They are copied from the plan's labels, not measured from the drawing. Bedroom 2's label ("10'0\" x 9'0\"") does not say which wall is which; the code matched it to the drawing's proportions and says so on screen.
- Every door, window and piece of furniture was found (6/6 doors, 7/7 windows, 17/17 pieces). One chair at a desk was listed although the prompt says to leave those out; the person can remove it.
- On plans seen square on, lining up with the drawing's lines takes doors and windows from up to 39 cm off to within 1 cm, and furniture from a mean of 2.5 to 8.3 cm to a mean of 0 to 2.3 cm.
- Still wrong after step 3: the TV cabinet in the flat's living room, 24 cm too deep (the AI's box was far from the outline). The check screen shows it for correcting.
- The photographed sketch is not lined up (it is at an angle and its walls are pen lines): door within 10 cm, furniture within 10 cm.
- Door swing is the weak point: the hinge side was right in 4 of 6 rooms, wrong in 1 and not read in 1; the side it opens to was wrong in 1. The check screen asks the person to set the swing for every door.

## Limits of this check

- Plans 1 to 3 were used to write the prompt and tune step 3, so they are a check, not an unbiased test. Plan 4 (studio-cm) was drawn after that and scored once without changing anything.
- All four are our own clean drawings. Real listing plans (busy, low resolution, watermarked) and real photos of paper plans have not been scored yet. That is the next test.
- Flash-Lite's answers vary a little between calls even at temperature 0, and it was briefly busy (HTTP 503) several times during these runs; the reader retries once and then tries the other Flash-Lite releases.
- An earlier run that fell back to Gemini Flash read the same plans to about 1 cm without step 3, but took 16 to 33 s a plan and has a 20-a-day free quota. Flash-Lite with step 3 is the chosen setup.
