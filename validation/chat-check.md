# Ask Gemini check

What is checked: a person types what they need, Gemini recommends listings from the app's own list, and code grades every pick.
Code: app/scripts/chat-check.test.ts. It builds the same listing table the app sends (all 48 listings, with prices, delivered cost and the room check against the example room) and calls the same server code the app uses (app/server/chat.ts), including the code check that sends a pick back to Gemini once when it breaks the person's budget, the type of furniture they asked for, or the room check.
Model: Gemini Flash-Lite (gemini-flash-lite-latest), about 1.5 s a turn, 3 s when a pick is sent back. Run 5 Dec 2026, about 22:00 MYT.

What each column means:

- **Type right**: every pick is the type of furniture asked for (a mattress is not a bed frame).
- **Budget kept**: no pick's item price is over the budget the question states.
- **No "no" fits**: no pick is one the app's room check found no clear spot for.
- **Picks nothing when it should**: something not in the list, an impossible budget, an off-topic or vague question gets no picks; every other question gets at least one.
- **Language**: the reply is in the language of the question (a word list for English and Malay, Chinese characters for Chinese).
- **Numbers in text**: Gemini wrote a price or a length in its own words, which it is told to leave to the app (shown, not counted).
- **Corrected**: how many picks code sent back to Gemini to be corrected.

The grader checks these hard rules only, not taste or whether a pick was the best one. "10 of 10" means every pick passed every rule above. For example, for "a small sofa" in the holdout set Gemini's first pick was a 3-seater, and "something smaller?" is graded only for type; the listings carry no colour, so "white if possible" can only be matched from titles. The budget and type a pick is checked against in the app come from Gemini's own reading of the question; this grader uses the budget and types we wrote for each question instead.

## Holdout: 10 questions written after the prompt was tuned, run once

No change was made to the prompt or to these expectations after this run.

| Question | Picks (type, price RM, room check) | Type right | Budget kept | No "no" fits | Picks nothing when it should | Language | Numbers in text | Corrected |
|---|---|---|---|---|---|---|---|---|
| Need a small sofa for my studio, max RM500 | F&F Ottawa 3-seat velvet sofa, grey (sofa, 441, yes); GLOSTAD 2-seat sofa (flat-pack) (sofa, 349, unknown); F&F OSKAR 3-seat sofa (flat-pack) (sofa, 483, yes) | yes | yes | yes | yes | yes | no |  |
| Rak buku tinggi untuk bilik kecil, bawah RM100 | STON 6-tier narrow bookshelf (bookshelf, 93, yes); OKURA 5-tier bookcase (bookshelf, 72, yes) | yes | yes | yes | yes | yes | no |  |
| 我需要一个衣柜，预算250令吉 | COMEW 2-door wardrobe, beige (wardrobe, 233, yes); TW 2-door wardrobe, ready assembled (wardrobe, 138, yes); EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes) | yes | yes | yes | yes | yes | no |  |
| chest of drawers for baby clothes, white if possible | SKL Belle chest of drawers, 83 cm (chest of drawers, 108, yes); TW 4-drawer chest, ready assembled (chest of drawers, 151, yes); EsseHome 4-drawer chest, XL (chest of drawers, 136, yes) | yes | n/a | yes | yes | yes | no |  |
| TV console below RM100 | EsseHome TV cabinet, 150 cm (tv cabinet, 95, yes); NAIJIA TV cabinet, 140 cm (tv cabinet, 87, yes) | yes | yes | yes | yes | yes | no |  |
| meja kerja dengan rak, bajet RM120 | KEKEE desk with 4-tier shelf, 120 cm (desk, 115, yes); 120 cm study desk with drawer and shelf (desk, 91, yes) | yes | yes | yes | yes | yes | no |  |
| I want something to sit on while studying | Ergonomic office chair, black (chair, 69, yes); TSBC Maya office chair, grey (chair, 69, yes) | yes | n/a | yes | yes | yes | no |  |
| a wardrobe → something smaller? | EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes) | yes | n/a | yes | yes | yes | no | 1 |
| Can you book a delivery for me? | — I can only help choose from these listings. | n/a | n/a | yes | yes | yes | no |  |
| A gaming chair under RM30 | — We do not have any gaming chairs under that budget, but you can check out our other chairs | n/a | n/a | yes | yes | yes | no |  |

10 of 10 questions right on every check. Model: gemini-flash-lite-latest.

## Tuning set: 12 questions, the prompt was changed after seeing these

Final run:

| Question | Picks (type, price RM, room check) | Type right | Budget kept | No "no" fits | Picks nothing when it should | Language | Numbers in text | Corrected |
|---|---|---|---|---|---|---|---|---|
| A wardrobe under RM300 for my small room | EsseHome 2-door wardrobe, 178 cm (wardrobe, 100, yes); EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes); TW 2-door wardrobe, ready assembled (wardrobe, 138, yes) | yes | yes | yes | yes | yes | no |  |
| Saya nak meja belajar bawah RM150 untuk bilik sewa | 120 cm two-layer study table, yellow (desk, 73, yes); 120 cm study desk with drawer and shelf (desk, 91, yes); KEKEE study desk 120 × 60 (desk, 94, yes) | yes | yes | yes | yes | yes | no |  |
| 我想要一个便宜的书架，放在宿舍 | 4-tier steel shelf unit, 60 cm (bookshelf, 43, yes); OKURA 5-tier bookcase (bookshelf, 72, yes); KEKEE 8-grid low shelf, 120 cm (bookshelf, 88, yes) | yes | n/a | yes | yes | yes | no |  |
| I need a queen mattress | SpinaRez Comfort360 queen mattress (mattress, 310, close) | yes | n/a | yes | yes | yes | no | 1 |
| Katil queen rangka besi, bajet RM300 | — Tiada pilihan rangka katil queen besi yang sesuai dengan ruang bilik contoh anda dalam baj | n/a | n/a | yes | yes | yes | no | 1 |
| bro need office chair can sit long time, budget 100 je | Ergonomic office chair, black (chair, 69, yes); TSBC Maya office chair, grey (chair, 69, yes) | yes | yes | yes | yes | yes | no |  |
| Something to keep my clothes in. I'm on the 4th floor with no lift. | EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes); EsseHome 2-door wardrobe, 178 cm (wardrobe, 100, yes) | yes | n/a | yes | yes | yes | no | 1 |
| A TV cabinet for my room → anything cheaper? | NAIJIA TV cabinet, 140 cm (tv cabinet, 87, yes) | yes | n/a | yes | yes | yes | no |  |
| A 3-seater sofa under RM200 | — There are no three-seater sofas within your budget. You could try increasing your budget o | n/a | n/a | yes | yes | yes | no |  |
| I need a fridge for my room | — I can only help you choose from these listings, and we do not have any fridges available. | n/a | n/a | yes | yes | yes | no |  |
| What's the weather in KL tomorrow? | — I can only help you choose furniture from these listings. | n/a | n/a | yes | yes | yes | no |  |
| help | — What furniture are you looking for today? | n/a | n/a | yes | yes | yes | no |  |

12 of 12 questions right on every check. Model: gemini-flash-lite-latest.

## Run history (tuning set)

| Run | Change before the run | Right on every check | What went wrong |
|---|---|---|---|
| 1 | first prompt; code check for budget and type | 7 of 12 | Two Malay questions answered in English. Two picks the room check found no clear spot for (a queen mattress, a queen bed frame). A "cheaper?" follow-up offered a dearer TV cabinet. One English reply marked wrong by our word list (the grader's fault). |
| 2 | Gemini names the language of the latest message before it writes; a "no clear spot" pick is sent back like a budget breach; rule for "cheaper / smaller" follow-ups; wider English word list | 11 of 12 | The Malay queen bed frame question got no picks. Our grader expected one, but the only queen metal frame under RM 300 has no clear spot in the example room, which already has a bed: no picks, said in Malay, is the right answer. |
| 3 | grader expectation for that question corrected | 12 of 12 | none |

Run 1's table, for the record:

| Question | Picks (type, price RM, room check) | Type right | Budget kept | No "no" fits | Picks nothing when it should | Language | Numbers in text | Corrected |
|---|---|---|---|---|---|---|---|---|
| A wardrobe under RM300 for my small room | EsseHome 2-door wardrobe, 178 cm (wardrobe, 100, yes); EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes); TW 2-door wardrobe, ready assembled (wardrobe, 138, yes) | yes | yes | yes | yes | yes | no |  |
| Saya nak meja belajar bawah RM150 untuk bilik sewa | 120 cm two-layer study table, yellow (desk, 73, yes); 120 cm study desk with drawer and shelf (desk, 91, yes); KEKEE study desk 120 × 60 (desk, 94, yes) | yes | yes | yes | yes | **no** | no |  |
| 我想要一个便宜的书架，放在宿舍 | 4-tier steel shelf unit, 60 cm (bookshelf, 43, yes); OKURA 5-tier bookcase (bookshelf, 72, yes); KEKEE 8-grid low shelf, 120 cm (bookshelf, 88, yes) | yes | n/a | yes | yes | yes | no |  |
| I need a queen mattress | SpinaRez Comfort360 queen mattress (mattress, 310, close); Lucrezia Vesper 10.5" spring mattress, Queen (mattress, 341, no) | yes | n/a | **no** | yes | yes | no |  |
| Katil queen rangka besi, bajet RM300 | Metal and wood bed frame, Queen (bed frame, 232, no) | yes | yes | **no** | yes | **no** | no |  |
| bro need office chair can sit long time, budget 100 je | Ergonomic office chair, black (chair, 69, yes); TSBC Maya office chair, grey (chair, 69, yes) | yes | yes | yes | yes | yes | no |  |
| Something to keep my clothes in. I'm on the 4th floor with no lift. | EsseHome 2-door wardrobe, shelf and hanger (wardrobe, 102, yes); EsseHome 2-door wardrobe, 178 cm (wardrobe, 100, yes) | yes | n/a | yes | yes | yes | no | 1 |
| A TV cabinet for my room → anything cheaper? | EsseHome TV cabinet, 150 cm (tv cabinet, 95, yes) | yes | n/a | yes | yes (not cheaper) | yes | no |  |
| A 3-seater sofa under RM200 | — I could not find any three-seater sofas within your budget. You could try raising your bud | n/a | n/a | yes | yes | yes | no |  |
| I need a fridge for my room | — I can only help you choose from these listings, and we don't have fridges available. | n/a | n/a | yes | yes | yes | no |  |
| What's the weather in KL tomorrow? | — I can only help choose from these listings. | n/a | n/a | yes | yes | **no** | no |  |
| help | — I would love to help you find the right furniture! What are you looking for today? | n/a | n/a | yes | yes | yes | no |  |

7 of 12 questions right on every check. Model: gemini-flash-lite-latest, gemini-3.1-flash-lite.

Both prompt fixes were made after seeing errors on the tuning set, so those 12 questions are a check, not an unbiased test. The holdout set is the test: written after the fixes and run once.
