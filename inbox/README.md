# Team drop folder

Everything the team collects goes in here. The build session checks this folder at the start of every work block. Send files to Harith in whatever way is fastest; he drops them into the matching subfolder.

No personal data: no faces in photos, no names, phone numbers or emails in survey exports.

## 1. Hi3D models → `inbox/hi3d/`

Make these in the Hi3D workshop (Saturday 13:00–15:00). Split them between the three of you. If credits run short, go in this order.

| # | Item | Why |
|---|---|---|
| 1 | Taobao 3-seater fabric sofa that ships assembled | The one that jams on the stairs |
| 2 | Shopee 2-door flat-pack wardrobe | Long panel box; common student buy |
| 3 | IKEA wardrobe or bookcase | IKEA publishes box sizes, which is our ground truth |
| 4 | Study desk, about 120 × 60 cm | Room-fit example |
| 5 | Your own bed, from a photo of the real room | Makes the room look like the real one |
| 6 | Your own wardrobe, same room | Same |
| 7 | A smaller or modular sofa that ships in boxes | The alternative that clears the stairs |
| 8 | Queen mattress (not rolled) | Second stairs example, only if credits remain |

For each item:

- Use the cleanest product photo: plain background, three-quarter view, whole item in frame. If the listing has front, side and back photos, give Hi3D all of them.
- Settings: latest model, texture on, the lowest polygon count offered. Export **GLB**.
- Screenshot Hi3D while it generates and again when the model is done. These screenshots are the proof the Hi3D award asks for.
- Copy the model's share link if Hi3D gives one, and note the credits used.

Save as `inbox/hi3d/<item>/model.glb`, `inbox/hi3d/<item>/source.jpg`, `inbox/hi3d/<item>/process-1.png` and so on, plus `inbox/hi3d/<item>/notes.txt` with the share link and credits.

## 2. Listings → `inbox/listings/<item>/`

For every item in the table above that comes from a shop (same folder names as the models):

- `url.txt`: the listing link.
- Screenshots of: the main photo, the size chart or dimensions, the price, the shipping and delivery panel, and any text about packaging, number of boxes, weight, assembly or delivery upstairs.
- For IKEA, also screenshot the "Measurements and packaging" section, which lists each package's size and weight.

Pick real listings you would actually consider buying. Do not edit the screenshots.

## 3. The route → `inbox/route/`

Measure one real way in, from the building entrance to the room door, with a tape measure. A team member's walk-up is best. The staircase beside the venue also works.

Write `inbox/route/measurements.md` with every value in cm, and take one photo of each spot.

- **Floor** the room is on, and whether there is a lift.
- **Each door or gate** on the way: clear opening width and height (measure the opening with the door open, not the door leaf).
- **Each corridor:** narrowest width, ceiling height.
- **Each corner** where the corridor turns: width before and after the turn.
- **Stairs:** clear width between wall and handrail, one step's height (riser) and depth (tread), number of steps per flight, lowest headroom.
- **Each landing:** depth (in the direction you walk), full width, the gap or wall between the two flights, handrail height, ceiling height above the landing.
- **Lift, if any:** door width and height; inside width, depth and height.

If you could not measure something, write "not measured". Do not guess.

## 4. The room → `inbox/room/`

One real rented room. Write `inbox/room/measurements.md` in cm and add photos from each corner.

- Length of every wall, and ceiling height.
- Room door: which wall, distance from the nearest corner, width, which side the hinges are on, whether it opens into the room.
- Each window: which wall, distance from the corner, width, height of the sill from the floor, and the direction it faces (use the phone compass).
- Each piece of furniture already there: width, depth, height, and where it stands (distance from two walls). For the wardrobe, note the door width and whether doors swing or slide.
- A quick hand-drawn sketch with the measurements written on it, photographed. This also becomes a test for the sketch reader.

## 5. Survey → `inbox/survey/`

Ask other participants on Saturday afternoon. A Google Form with a QR code is fastest. Aim for 30 or more answers. Export the responses as CSV, with no names or contact details.

1. **Where do you live during the semester?**
   On-campus hostel / Rented room / Rented whole unit with housemates / Family home
2. **What floor is your room on, and is there a lift you can use for big items?**
   Ground or 1st / 2nd–3rd / 4th–5th / 6th or higher, then: Lift / No lift / Lift, but big items don't fit
3. **Have you bought furniture or another bulky item online for your room** (Shopee, Lazada, Taobao, TikTok Shop, IKEA online)?
   Yes / Not yet, but I plan to / No
4. **Which of these has happened to you or a housemate?** (tick all that apply)
   - It didn't fit the space once it arrived
   - It was a struggle, or impossible, to get through the door, lift or stairs
   - Delivery left it downstairs, or charged extra to carry it up
   - Shipping or extra fees made it cost much more than the listed price
   - I wanted to return it, but that was too hard or too expensive
   - I didn't buy something because I wasn't sure it would fit
   - None of these
5. **Before buying, how did you check it would fit?**
   Measured with a tape / Guessed from the photos / Asked the seller / Didn't check

Optional: "Tell us what happened, in one line" and "May we quote this anonymously?"

## 6. User tests → `inbox/tests/`

Sunday morning, five people who are not on the team. Give each the same task: "You want this sofa for this room on the 4th floor. Should you buy it?" Do not help unless they are stuck for 30 seconds.

Write `inbox/tests/results.md` with one row per person: finished or not, time taken, where they got stuck, what they said (one quote, with permission), and whether they would use it.
