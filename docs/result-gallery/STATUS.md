# Feature status

Central state of the gallery photos on the result screen (docs/prd/PRD-Result-Gallery.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 and RF-02 here are the ones of the result gallery PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md`, `docs/tester-access/STATUS.md`, `docs/pdf-gallery/STATUS.md` or `docs/sticky-quiz-nav/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Gallery Photo Delivery to the Result Screen | 1 | none | yes | 2/2 | 8/8 | n/a | success | 2026-12-15 @ ebe00cd |
| RF-02 | Gallery Photos in the Result Screen | 2 | RF-01 | yes | 2/2 | 10/10 | n/a | success | 2026-12-15 @ c568257 |

## Criteria

### RF-01. Gallery Photo Delivery to the Result Screen
Last run: 2026-12-15, commit ebe00cd (verify-feature, cycle 1)
- ✓ 1. 3 looks + 3 accessories of the predominant style and 2 looks of the secondary, no look twice (result-gallery.test.ts::lists 3 looks and 3 accessories of the predominant style and 2 looks of the secondary without repeating a look)
- ✓ 2. Same file as the PDF for 100 attempt identifiers, stable across runs (result-gallery.test.ts::the screen selection equals the PDF selection for 100 attempt identifiers and does not change between runs)
- ✓ 3. A style with no photos gives empty lists and a success (result-gallery.test.ts::a style with no gallery photos gives empty lists)
- ✓ 4. A listed address returns the JPEG with content type and private cache (result-gallery-route.test.ts::returns the JPEG of a listed photo with its content type and a private cache setting)
- ✓ 5. Unknown, expired, revoked link and unpaid order get one identical 404 (result-gallery-route.test.ts::refuses an unknown, expired or revoked link and an unpaid order with the same 404)
- ✓ 6. Position beyond the selection and unknown place are 404 (result-gallery-route.test.ts::a position beyond the selection and an unknown place are 404 and never another photo; result-gallery-handler.test.ts)
- ✓ 7. Missing or non-JPEG file left out, others kept, file logged without personal data (result-gallery.test.ts::leaves out a missing or non-JPEG photo, keeps the others and logs the file without personal data)
- ✓ 8. Addresses hold only token, place and position (result-gallery.test.ts::addresses hold only the token, the place and the position; the page markup check belongs to RF-02)
- Full suites at ebe00cd: 575 unit and 546 integration tests pass.

### RF-02. Gallery Photos in the Result Screen
Last run: 2026-12-15, commit c568257 (verify-feature, cycle 1)
- ✓ 1. Row of 3 predominant looks after the last paragraph, with alt (result-view-gallery.test.ts::shows a row of 3 looks in the predominant style section, each with its alternative text)
- ✓ 2. 2 secondary looks after the second style text, thumbnail gone, kept when none (result-view-gallery.test.ts, two tests)
- ✓ 3. 3 accessories in place of the empty slot (result-view-gallery.test.ts::shows a row of 3 accessories in the accessories section in place of the empty slot)
- ✓ 4. A third of the column minus the gaps, no sideways scroll (unit test; browser: 99 px at 360 px, 208 px at 1280 px, no horizontal scroll)
- ✓ 5. Reserved space: width, height, h-auto w-full (unit test; browser: section titles move by the same offset before and after the photos load)
- ✓ 6. Style without photos identical to today for the 6 styles (result-view-gallery.test.ts::an empty gallery renders the same markup as no gallery for each of the 6 styles; browser: Elegante shows no row)
- ✓ 7. All photos failing: texts, cover and PDF button kept, no empty row (result-view-gallery.test.ts::a row whose photos all failed renders nothing; browser: requests blocked)
- ✓ 8. Fewer photos keep the same width (result-view-gallery.test.ts::a row of 2 uses the same photo width as a row of 3; browser: one photo blocked leaves 2 of 99 px)
- ✓ Hand-off: 8 addresses in the right sections and loading through the RF-01 route (result-gallery-handoff.test.ts, first test)
- ✓ Hand-off: the 8 screen photos are the PDF photos (result-gallery-handoff.test.ts, second test)
- Full suites at c568257: 589 unit (1 skipped, not from this diff) and 548 integration tests pass; typecheck clean; lint at the 6 known warnings.
- Browser run (360 and 1280 px, headless Chromium): criteria 1 to 5, 7 and 8 seen on the page; criterion 6 by the markup test.
- Not run: questionnaire version 1 for the integration suite (this change does not touch the quiz), a real device, a PDF page-by-page visual comparison (compared by file name).
