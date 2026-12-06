# Muat Tak? live demo script

This script covers what to click, what the screen shows and what to say, from the first screen to the last. Every step and number below was clicked through on 6 December 2026, on the live site and on localhost. The phone compass was tested with simulated readings, not a real phone: the rehearsal is the real check. The screenshots are in `screens/`.

The judges see an ordinary app, and nothing on screen says "demo". These things are set up in advance:

- **Floor plan and listing.** Both are read from saved readings, so they come up in a second or two with no network.
- **The uploaded room.** It is set to floor 4, no lift, with a 270 cm ceiling.
- **The example rooms.** They start badly arranged. Arrange puts them right the same way every time, in about half a second.
- **Ask Muat Tak?** The four suggested questions answer at once.

Anything you type into Ask Muat Tak? still goes to the live AI and needs the internet. So does any other picture or listing.

## What you need

| File | Used in | What it is |
|---|---|---|
| `floor-plan.png` | Step 1 | A 3.0 × 3.4 m bedroom plan with a bed, desk, chair and wardrobe drawn in. Use it unchanged. A copy that has been edited, resized or re-saved is read live instead and needs the internet. |
| `listing-screenshot.png` | Step 6 | A phone screenshot of a wardrobe listing in Malay, RM189. It was made for the demo, so it shows no shop's name. Use it unchanged. |
| `listing.txt` | Step 6, backup | The same listing as text, to paste if the screenshot can't be used. |

You also need:

- a phone, for the upload and the compass;
- the laptop, which the judges watch.

The address on both is https://harithnabilf.github.io/muat-tak/. On the laptop, http://localhost:5206 works too.

## Before the judges arrive (5 minutes)

**On the phone**

1. **Put `floor-plan.png` on the phone as a file.**
    - Android: open https://harithnabilf.github.io/muat-tak/plans/sample-bedroom.png, long-press the picture and choose **Download image**.
    - iPhone: open the same link, tap **Share**, then **Save to Files**.
    - Don't send it through WhatsApp as a photo, which shrinks it.
2. **Find west.** Open the phone's compass app and note which wall of the room is west. In the demo, you face that wall.
3. **Rehearse once.**
    - Open the app's address with `#/demo` on the end: https://harithnabilf.github.io/muat-tak/#/demo
    - Do steps 1 and 2 below.
    - If the 3D room appears in about 2 seconds, the file is right.
    - On iPhone, tap **Allow** when it asks for motion and orientation access. It asks only the first time.
4. **Leave the phone ready.** Open `#/demo` again. It clears the rehearsal and opens **Upload your floor plan**. Leave it there.

**On the laptop**

1. **Open the app.** Use Chrome, full screen, at least 1280 × 800, and go to https://harithnabilf.github.io/muat-tak/#/demo.
2. **Make the same room.**
    - Click **Choose a plan image** and pick `floor-plan.png`.
    - Click **Use this room**, then **W** on the compass rose.
    - The laptop now shows the same room as the phone will, facing west with the sun on. Leave it there.
3. **Put the files on the desktop.** That is `listing-screenshot.png`, and `listing.txt` as a backup.

## The demo (about 4 minutes)

### On the phone: upload and compass

Hold the phone so the judges can see it, or mirror it to the screen.

| # | Click | What the screen shows | What to say |
|---|---|---|---|
| 1 | **Choose a plan image**, then pick `floor-plan.png` (Android: Files › Downloads; iPhone: Choose File › Browse) | In about 2 seconds, **Your room** in 3D: 300 × 340 cm, with the door, window, bed, desk, chair and wardrobe from the plan (`p1`, `p2`) | "Take a photo or screenshot of your floor plan. Muat Tak? reads the walls, door, window and furniture, and builds the room in 3D." |
| | **Use this room** | **Which way does your room face?** with a large **Use the phone compass** button (`p3`) | "Then it asks which way the room faces." |
| 2 | Stand facing the west wall. Hold the phone flat, top edge pointing at the wall. Tap **Use the phone compass** | "Hold still…" for a second and a half. Then the room opens with an orange patch of sun on the floor and **Faces west: afternoon sun**. A reading a little off west says "west-south-west" or "west-north-west"; the sun is the same (`p4`) | "It reads the phone's compass. West-facing in Malaysia means the hot afternoon sun." |

### On the laptop: everything else

The laptop already shows the same room. Say: "Here's the same room on the big screen."

| # | Click | What the screen shows | What to say |
|---|---|---|---|
| 3 | Nothing yet: point at the Sun card on the right | **In the hot afternoon sun: Desk, chair, wardrobe** (`d4`) | "It tells you what will bake in the afternoon sun." |
| | The **Cost** tile | **Total, delivered to your floor: RM 2,166.14**. That is RM 1,995 for the KLIPPAN sofa, RM 69 truck delivery (zone A), RM 4.14 SST, and a **RM 98 no-lift fee (floor 4)** (`d5`) | "The price on the listing isn't what you pay. Fourth floor, no lift: RM 98 more, from IKEA's own rules." |
| 4 | The **Room fit** tile (to leave Cost), then the room menu (top right, showing the room's name: **My room**, or **Room 2** and so on if the browser already had rooms), then **Wheelchair user's room** (`d6`) | Wheelchair switches on by itself. **Fits, but tight**. Under "Already in the room": "Room door can't open fully" and "Only 55 cm of walkway to the window". The room shows **Door blocked**, 85 cm and 55 cm (`d7`) | "This is a room for someone in a wheelchair. The desk blocks the door, and the way to the window is 55 cm. A wheelchair needs 90." |
| | **Arrange for my needs** | In about half a second the furniture moves. **Fits, with room to walk**. A note: "Arranged for Wheelchair. Narrowest walkway 95 cm. Room to turn a wheelchair round (150 cm circle)." (`d8`) | "One tap rearranges everything for that need. Every way through is now 95 cm, and there's room to turn round." |
| 5 | **Ask Muat Tak?** (top bar), then **A wardrobe under RM300 for my small room** (`d9`) | At once: three wardrobes, from RM 100.04 to RM 232.65. Best match: EsseHome 2-door wardrobe, shelf and hanger, RM 101.95. A few seconds later each says **Has a clear spot** (`d10`) | "Ask in your own words. The AI only picks from real listings, and the room check under each pick comes from our code, not the AI." |
| | **See it in your room** on the Best match | The wardrobe is checked in the room: **Fits, with room to walk** (`d11`) | |
| 6 | **More** (last tab above the listings), then **Add a listing**. Click **choose files** in the dashed box and pick `listing-screenshot.png` from the desktop, or drag it onto the box (`d12`) | The screenshot appears in the box | "Most people find furniture on Shopee or Lazada. Screenshot the listing and drop it in." |
| | **Read listing** | "Reading…" for a second, then: **Modern 2-Door Wooden Wardrobe**, Other, Wardrobe, RM 189, 80 × 50 × 180 cm (`d13`) | "It reads any language and gives back centimetres and ringgit." |
| | **Add listing** (bottom right) | The wardrobe is checked in the room: **Fits, with room to walk**. Under the price: "The seller doesn't say the shipping box size, box weight or fee to carry it upstairs." (`d14`) | "Whatever the seller didn't say becomes a question to ask them before you buy." |

## No phone?

Do everything on the laptop, with no setup beyond `#/demo`:

1. **Choose a plan image** and pick `floor-plan.png`. Then **Use this room** (`d1`, `d2`).
2. Tap **W** on the rose (`d3`) and say: "On a phone, this reads the compass."
3. Carry on from step 3.

## If a judge asks for more

- **Undo** in the note after Arrange puts the room back as it was. Arrange again does the same thing again.
- **Family room** (room menu): the Children card shows "3 things to make safe in this room", including the cot under the window that a child could climb to. Arrange puts the cot away from the window.
- **Single room** (room menu): the wardrobe is in the door's swing ("Door blocked"). Arrange clears it.
- **A typed question** in Ask Muat Tak?, such as "Something cheaper, under RM200", goes to the live AI. It took about 2 seconds today.
- **Drag** any piece in the room: labels step aside while it moves, and only problems are labelled after.
- **More → All 3D models**: every listing drawn at its true size.

## Run it again

Open `#/demo` again on each device. It:

- takes away the room and the listing added in the last run;
- puts the example rooms back as they start;
- switches every need off;
- opens **Upload your floor plan**.

Your own rooms, if a device has any, are left alone. On the laptop, make the room again (plan, then **W**) before the next group.

## If something goes wrong

- **"Hold the phone flat, screen up, then try again."** Hold it flat and tap **Use the phone compass** again.
- **"This device didn't send a compass reading"**, or the compass permission was refused. Tap **W** on the rose instead. It does the same thing.
- **The plan goes to "place the dots" instead of the 3D room.** The file isn't the original `floor-plan.png` and the reader is offline. Press **Cancel**, then **Try our sample plan** on the same page. It's the same plan, read the same way.
- **No dashed box in Add a listing.** That happens with no internet. Paste the text from `listing.txt` into "Paste the listing text" and click **Read listing**. The result is the same.
- **Read listing shows an error.** The screenshot isn't the original file. Paste `listing.txt` instead.
- **The badges in Ask Muat Tak? say "Checking…".** They take a few seconds the first time. Keep talking.
- **No internet at all.** Don't count on it. The page needs the internet to open, and the plan and the listing screenshot are checked against the copies on the site when you pick them. Once the page is open, Arrange, the four suggested questions and pasting `listing.txt` work without it. Use the phone's mobile data if the venue's Wi-Fi is down.
