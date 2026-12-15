# Feature status

Central state of the gallery photos on the result screen (docs/prd/PRD-Result-Gallery.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 and RF-02 here are the ones of the result gallery PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md`, `docs/tester-access/STATUS.md`, `docs/pdf-gallery/STATUS.md` or `docs/sticky-quiz-nav/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Gallery Photo Delivery to the Result Screen | 1 | none | yes | 2/2 | 8/8 | n/a | implemented | 2026-12-15 @ a4dfe61 |
| RF-02 | Gallery Photos in the Result Screen | 2 | RF-01 | yes | 0/2 | 0/10 | n/a | spec ready | none |

## Criteria

### RF-01. Gallery Photo Delivery to the Result Screen
Last run: 2026-12-15, commit a4dfe61 (implement-feature; not yet verified by verify-feature)
- ✓ 1. 3 looks + 3 accessories of the predominant style and 2 looks of the secondary, no look twice (result-gallery.test.ts::lists 3 looks and 3 accessories of the predominant style and 2 looks of the secondary without repeating a look)
- ✓ 2. Same file as the PDF for 100 attempt identifiers, stable across runs (result-gallery.test.ts::the screen selection equals the PDF selection for 100 attempt identifiers and does not change between runs)
- ✓ 3. A style with no photos gives empty lists and a success (result-gallery.test.ts::a style with no gallery photos gives empty lists)
- ✓ 4. A listed address returns the JPEG with content type and private cache (result-gallery-route.test.ts::returns the JPEG of a listed photo with its content type and a private cache setting)
- ✓ 5. Unknown, expired, revoked link and unpaid order get one identical 404 (result-gallery-route.test.ts::refuses an unknown, expired or revoked link and an unpaid order with the same 404)
- ✓ 6. Position beyond the selection and unknown place are 404 (result-gallery-route.test.ts::a position beyond the selection and an unknown place are 404 and never another photo; result-gallery-handler.test.ts)
- ✓ 7. Missing or non-JPEG file left out, others kept, file logged without personal data (result-gallery.test.ts::leaves out a missing or non-JPEG photo, keeps the others and logs the file without personal data)
- ✓ 8. Addresses hold only token, place and position (result-gallery.test.ts::addresses hold only the token, the place and the position; the page markup check belongs to RF-02)
- Open outside this feature: 5 unit and 2 integration tests fail because `assets/pdf-images/elegante.jpg` and `dramatico.jpg` are deleted in the owner's working tree (uncommitted); none touches this feature.

### RF-02. Gallery Photos in the Result Screen
Not run yet. 8 criteria and 2 cross-feature criteria in `RF-02-gallery-photos-in-the-result-screen/spec.md` Section 7.
