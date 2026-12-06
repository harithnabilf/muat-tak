# Muat Tak? live demo script

> Written for the live demo on 6 December 2026. The public AI reader has since been switched off, so the AI steps (Ask Muat Tak?, reading a listing or a new plan) now work only when the app runs locally with an AI key.

The whole demo happens in one room: the **Wheelchair room**, a 3.8 × 4.0 m bedroom for someone who uses a wheelchair. You upload its floor plan, and every step after that (sun, cost, wheelchair, Arrange, Ask Muat Tak?, adding a listing) is in that room.

This script covers what to click, what the screen shows and what to say, from the first screen to the last. Every step and number below was clicked through on 6 December 2026, on localhost with the build that goes live. The phone compass was tested with simulated readings, not a real phone, so the rehearsal is the real check. The screenshots are in `screens/`.

The judges see an ordinary app, and nothing on screen says "demo". These things are set up in advance:

- **Floor plan and listing.** Both are read from saved readings, so they come up in a second or two with no network.
- **The uploaded room.** It is set to floor 4, with a lift, and a 270 cm ceiling. A wheelchair user's home needs the lift.
- **Arrange.** In the Wheelchair room it works the layout out on the spot, in about 2 seconds, and gives the same layout every time.
- **Ask Muat Tak?** The four suggested questions answer at once.
- **Backups.** The room menu still has the three example rooms (Single room, Family room and Wheelchair user's room) if anything goes wrong.

Anything you type into Ask Muat Tak? still goes to the live AI and needs the internet. So does any other picture or listing.

## What you need

| File | Used in | What it is |
|---|---|---|
| `wheelchair-room.png` | Step 1 | The Wheelchair room's floor plan: 3800 × 4000 mm, a 1 m door, a window, a bed, a wardrobe and a desk drawn in. The desk stands where the door swings. Use it unchanged. A copy that has been edited, resized or re-saved is read live instead and needs the internet. |
| `listing-screenshot.png` | Step 6 | A phone screenshot of a wardrobe listing in Malay, RM 189. It was made for the demo, so it shows no shop's name. Use it unchanged. |
| `listing.txt` | Step 6, backup | The same listing as text, to paste if the screenshot can't be used. |

You also need:

- a phone, for the upload and the compass;
- the laptop, which the judges watch.

The address on both is https://harithnabilf.github.io/muat-tak/.

## Before the judges arrive (5 minutes)

**On the phone**

1. **Put `wheelchair-room.png` on the phone as a file.**
    - Android: open https://harithnabilf.github.io/muat-tak/plans/wheelchair-room.png, long-press the picture and choose **Download image**.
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
    - Click **Choose a plan image** and pick `wheelchair-room.png`.
    - Click **Use this room**, then **W** on the compass rose.
    - The laptop now shows the Wheelchair room facing west with the sun on, the same as the phone will. The room menu (top right) says **Wheelchair room**. Leave it there.
3. **Put the files on the desktop.** That is `listing-screenshot.png`, and `listing.txt` as a backup.

## The demo (about 4 minutes)

### On the phone: upload and compass

Hold the phone so the judges can see it, or mirror it to the screen.

| # | Click | What the screen shows | What to say |
|---|---|---|---|
| 1 | **Choose a plan image**, then pick `wheelchair-room.png` (Android: Files › Downloads; iPhone: Choose File › Browse) | In about 2 seconds, **Your room** in 3D: 380 × 400 cm, with the door, window, bed, wardrobe and desk from the plan. A red **Door blocked** label on the door (`p1`, `p2`) | "This is the floor plan of a room for someone who uses a wheelchair. Take a photo or a screenshot of it. Muat Tak? reads the walls, door, window and furniture, and builds the room in 3D." |
| | **Use this room** | **Which way does your room face?** with a large **Use the phone compass** button (`p3`) | "Then it asks which way the room faces." |
| 2 | Stand facing the west wall. Hold the phone flat, top edge pointing at the wall. Tap **Use the phone compass** | "Hold still…" for a second and a half. Then the room opens with an orange patch of sun on the floor and **Faces west: afternoon sun**. A reading a little off west says "west-south-west" or "west-north-west"; the sun is the same (`p4`) | "It reads the phone's compass. West-facing in Malaysia means the hot afternoon sun." |

### On the laptop: everything else

The laptop already shows the same room. Say: "Here's the same room on the big screen."

| # | Click | What the screen shows | What to say |
|---|---|---|---|
| 3 | Nothing yet: point at the Sun card on the right (scroll the panel down a little if it's below the fold) | **In the hot afternoon sun: Wardrobe, Desk** (`d4`) | "It tells you what will bake in the afternoon sun." |
| | The **Cost** tile | **Total, delivered to your floor: RM 2,068.14**. That is RM 1,995 for the KLIPPAN sofa, RM 69 truck delivery (zone A) and RM 4.14 SST. Carrying upstairs is RM 0: "There is a lift. If the item does not fit in it, IKEA charges RM98 for floors 3 to 5." (`d5`) | "The price on the listing isn't what you pay. It's a fourth floor, so there's delivery and tax on top, and if the sofa doesn't fit in the lift, IKEA adds RM 98." |
| 4 | The **Room fit** tile (to leave Cost), then **Wheelchair** on the left of the room | **Fits, but tight**. Under "Already in the room": "Room door can't open fully", "85 cm of walkway to the wardrobe, the bed and the desk" and "Only 55 cm of walkway to the window". The room shows **Door blocked**, 85 cm, 55 cm and a 150 cm turning circle (`d6`) | "Now tell it someone here uses a wheelchair. The desk blocks the door, and the way to the window is 55 cm. A wheelchair needs 90." |
| | **Arrange for my needs** | In about 2 seconds the furniture moves. **Fits, with room to walk**. A note: "Arranged for Wheelchair and Sun. Narrowest walkway 95 cm. Room to turn a wheelchair round (150 cm circle). Sun: the sofa still gets afternoon sun: shade that window." (`d7`) | "One tap rearranges the whole room for the wheelchair and the sun. Every way through is now 95 cm, there's room to turn round, and it tells you the one thing it couldn't fix: shade that window." Keep talking while it works. |
| 5 | **Ask Muat Tak?** (top bar), then **A wardrobe under RM300 for my small room** (`d8`) | At once: three wardrobes, from RM 100.04 to RM 232.65. Best match: EsseHome 2-door wardrobe, shelf and hanger, RM 101.95. A few seconds later each says **Has a clear spot** (`d9`) | "Ask in your own words. The AI only picks from real listings, and the room check under each pick comes from our code, not the AI." |
| | **See it in your room** on the Best match | The wardrobe is checked in the Wheelchair room: **Fits, with room to walk**, and the Wheelchair card says the narrowest route is about 95 cm (`d10`) | "It still leaves a wheelchair 95 centimetres." |
| 6 | **More** (last tab above the listings), then **Add a listing**. Click **choose files** in the dashed box and pick `listing-screenshot.png` from the desktop, or drag it onto the box (`d11`) | The screenshot appears in the box | "Most people find furniture on Shopee or Lazada. Screenshot the listing and drop it in." |
| | **Read listing** | "Reading…" for a second, then: **Modern 2-Door Wooden Wardrobe**, Other, Wardrobe, RM 189 (`d12`) | "It reads any language and gives back centimetres and ringgit." |
| | **Add listing** (bottom right) | 80 × 50 × 180 cm, checked in the Wheelchair room: **Fits, with room to walk**. Under the price: "The seller doesn't say the shipping box size, box weight or fee to carry it upstairs." (`d13`) | "Whatever the seller didn't say becomes a question to ask them before you buy." |

## No phone?

Do everything on the laptop, with no setup beyond `#/demo`:

1. **Choose a plan image** and pick `wheelchair-room.png`. Then **Use this room** (`d1`, `d2`).
2. Tap **W** on the rose (`d3`) and say: "On a phone, this reads the compass."
3. Carry on from step 3.

## If a judge asks for more

- **Undo** in the note after Arrange puts the room back as it was, with the door blocked again. The note stays up for about 20 seconds. Arrange again gives the same layout.
- **Sun off, then Arrange.** It arranges for the wheelchair alone: "Arranged for Wheelchair".
- **Drag** any piece in the room: labels step aside while it moves, and only problems are labelled after.
- **A typed question** in Ask Muat Tak?, such as "Something cheaper, under RM200", goes to the live AI. It took about 2 seconds on 6 December.
- **The other rooms** (room menu, under Examples): **Family room** shows the Children check, with "3 things to make safe in this room" and a cot under the window that a child could climb to. **Single room** has its wardrobe in the door's swing.
- **More → All 3D models**: every listing drawn at its true size.

## Run it again

Open `#/demo` again on each device. It:

- takes away the Wheelchair room and the listing added in the last run;
- puts the example rooms back as they start;
- switches every need off;
- opens **Upload your floor plan**.

Your own rooms, if a device has any, are left alone. On the laptop, make the room again (plan, then **W**) before the next group.

## If something goes wrong

- **"Hold the phone flat, screen up, then try again."** Hold it flat and tap **Use the phone compass** again.
- **"This device didn't send a compass reading"**, or the compass permission was refused. Tap **W** on the rose instead. It does the same thing.
- **The plan goes to "place the dots" instead of the 3D room.** The file isn't the original `wheelchair-room.png` and the reader is offline. Press **Cancel**, then **Try our sample plan** on the same page. It's the same plan, read the same way, and it makes the same Wheelchair room.
- **The room menu shows another name, such as "Room 2", not "Wheelchair room".** The browser already had a room of yours called Wheelchair room. Everything else works the same; carry on.
- **The upload won't work at all.** Use the backup: room menu → **Wheelchair user's room**, under Examples (`d14`). It is the same room with the same layout. Wheelchair is on by itself and Sun is off, so it opens on **Fits, but tight** with the door blocked and 55 cm to the window. Carry on from **Arrange for my needs** in step 4: it takes under a second and gives "Arranged for Wheelchair", 95 cm and room to turn. Cost there ends in "+", because an example room has no floor set.
- **No dashed box in Add a listing.** That happens with no internet. Paste the text from `listing.txt` into "Paste the listing text" and click **Read listing**. The result is the same.
- **Read listing shows an error.** The screenshot isn't the original file. Paste `listing.txt` instead.
- **The badges in Ask Muat Tak? say "Checking…".** They take a few seconds the first time. Keep talking.
- **No internet at all.** Don't count on it. The page needs the internet to open, and the plan and the listing screenshot are checked against the copies on the site when you pick them. Once the page is open, Arrange, the four suggested questions and pasting `listing.txt` work without it. Use the phone's mobile data if the venue's Wi-Fi is down.
