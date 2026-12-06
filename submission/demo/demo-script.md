# Muat Tak? live demo script

What to click, what the screen shows, and what to say, from the first screen to the last. Every step and number below was clicked through on localhost on 6 December 2026.

The judges see an ordinary app. Nothing on screen says "demo". The presets are behind the scenes:

- the floor plan and the listing are read from saved readings, so they appear in about a second with no network;
- the room you upload is set to floor 4, no lift, 270 cm ceiling;
- the example rooms start untidy, and Arrange puts them right the same way every time, in about half a second;
- the four suggested questions in Ask Muat Tak? answer at once.

Anything you type into Ask Muat Tak?, and any other picture or listing, still goes to the live AI and needs the internet.

## Files

Both are in this folder. Put them on the demo laptop's desktop.

| File | Used in | What it is |
|---|---|---|
| `floor-plan.png` | Step 1 | A 3.0 × 3.4 m bedroom plan with a bed, desk, chair and wardrobe drawn in. Upload this one, unchanged. A copy that has been edited, resized or re-saved is read live instead and needs the internet. |
| `listing.txt` | Step 6 | A wardrobe listing in Malay: "Almari Pakaian 2 Pintu Kayu Moden - RM189…". Copy the whole line to the clipboard before you start. |

## Before the judges arrive (2 minutes)

1. Open the app in Chrome, full screen, at least 1280 × 800. On this laptop that is http://localhost:5206. The live site gets these changes only once they are pushed and published.
2. Go to the app's address with `#/demo` on the end, for example http://localhost:5206/#/demo. It clears any earlier run and opens **Upload your floor plan**. This is your opening screen.
3. Copy the text in `listing.txt` to the clipboard.

## The demo (about 3 minutes)

| # | Click | What the screen shows | What to say |
|---|---|---|---|
| 1 | **Choose a plan image**, then pick `floor-plan.png` from the desktop | In about 2 seconds, **Your room** in 3D: 300 × 340 cm, with the door, window, bed, desk, chair and wardrobe from the plan | "Take a photo or screenshot of your floor plan. Muat Tak? reads the walls, door, window and furniture, and builds the room in 3D." |
| | **Use this room** | The app opens in your room. KLIPPAN 2-seat sofa: **Fits, with room to walk**. Under "Already in the room": "No way through to the window" | "Every listing is now checked against your room: door swings, walkways, the ceiling." |
| 2 | **Sun** in the column on the left of the room | The Sun card asks: "Stand at the door and face the far wall. Which way are you facing?" with a compass rose | "On a phone it uses the phone's compass. Here I'll tap the direction." |
| | **W** on the rose | An orange patch of afternoon sun on the floor, "Faces west: afternoon sun" on the room, and the card says **In the hot afternoon sun: Desk, chair, wardrobe** | "West-facing in Malaysia means the hot afternoon sun. It tells you what will bake in it." |
| 3 | The **Cost** tile | **Total, delivered to your floor: RM 2,166.14**. That is RM 1,995 for the sofa, RM 69 truck delivery (zone A), RM 4.14 SST, and a **RM 98 no-lift fee (floor 4)** | "The price on the listing isn't what you pay. Fourth floor, no lift: RM 98 more, from IKEA's own rules." |
| 4 | The **Room fit** tile (to leave Cost), then the room menu (top right, "My room"), then **Wheelchair user's room** | Wheelchair switches on by itself. **Fits, but tight**. Under "Already in the room": "Room door can't open fully" and "Only 55 cm of walkway to the window". The room shows **Door blocked**, 85 cm and 55 cm | "This is a room for someone in a wheelchair. The desk blocks the door, and the way to the window is 55 cm. A wheelchair needs 90." |
| | **Arrange for my needs** | In about half a second the furniture moves. **Fits, with room to walk**. A note: "Arranged for Wheelchair. Narrowest walkway 95 cm. Room to turn a wheelchair round (150 cm circle)." | "One tap rearranges everything for that need. Now every way through is 95 cm and there's room to turn round." |
| 5 | **Ask Muat Tak?** (top bar), then **A wardrobe under RM300 for my small room** | Three wardrobes from RM 100.04 to RM 232.65. After a few seconds each says **Has a clear spot** | "Ask in your own words. The AI only picks from real listings, and the room check under each pick comes from our code, not the AI." |
| | **See it in your room** on the Best match | EsseHome 2-door wardrobe, checked in the room | |
| 6 | **More** (last tab above the listings), then **Add a listing**. Paste the text into "…or paste the listing text", then **Read listing** | In about a second: **Modern 2-Door Wooden Wardrobe**, RM 189, 80 × 50 × 180 cm, and three questions for the seller (box size, box weight, a fee to carry it upstairs) | "Paste a listing in any language. It comes back in English with centimetres and ringgit, and whatever the seller didn't say becomes a question to ask them." |
| | **Add listing** | The wardrobe is checked in the room: **Fits, with room to walk**. "The seller doesn't say the shipping box size, box weight or fee to carry it upstairs." | Close. |

## If a judge asks for more

- **Undo** in the note after Arrange puts the room back as it was. Arrange again does the same thing again.
- **Family room** (room menu): the Children card shows "3 things to make safe in this room", including the cot under the window that a child could climb to. Arrange puts the cot away from the window.
- **Single room** (room menu): the wardrobe is in the door's swing ("Door blocked"). Arrange clears it.
- **Ask Muat Tak?** with a typed question, such as "Something cheaper, under RM200", goes to the live AI. It took about 2 seconds today.
- **Drag** any piece in the room: labels step aside while it moves, and only problems are labelled after.
- **More → All 3D models**: every listing drawn at its true size.

## Run it again

Open `#/demo` again. It takes away the room and the listing added in the last run, puts the example rooms back as they start, switches every need off, and opens **Upload your floor plan**. Your own rooms, if the laptop has any, are left alone.

## If something goes wrong

- **No internet.** Steps 1 to 6 still work once the page has loaded: the plan, the listing and the suggested questions are saved, and Arrange runs on the laptop. Only typed questions and other pictures need the internet.
- **The plan goes to "place the dots" instead of the 3D room.** The file isn't the original `floor-plan.png` and the reader is offline. Press Cancel, then **Try our sample plan** on the same page. It's the same plan, read the same way.
- **Read listing shows an error.** The pasted text isn't exactly the line in `listing.txt`. Paste it again, all of it.
- **The badges in Ask Muat Tak? say "Checking…".** They take a few seconds the first time. Keep talking.
