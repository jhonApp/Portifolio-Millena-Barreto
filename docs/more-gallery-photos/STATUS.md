# Feature status

Central state of the larger gallery in the PDF and on the result screen (docs/prd/PRD-More-Gallery-Photos.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the more gallery photos PRD. They are not the IDs of `docs/STATUS.md`, `docs/result-gallery/STATUS.md`, `docs/pdf-gallery/STATUS.md` or the other initiatives.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Larger Gallery Selection and Delivery | 1 | none | yes | 3/3 | 10/10 | n/a | success | 2026-12-15 @ f54d025 |
| RF-02 | Larger Gallery on the Result Screen | 2 | RF-01 | yes | 3/3 | 12/12 | n/a | success | 2026-12-15 @ bffc829 |
| RF-03 | Larger Gallery in the PDF | 2 | RF-01 | yes | 3/3 | 7/7 | n/a | success | 2026-12-18 @ da7d0ec |

## Criteria

### RF-01. Larger Gallery Selection and Delivery
Last run: 2026-12-15, commit f54d025 (verify-feature, cycle 1)
- ✓ 1. 6 + 3 predominant looks, 6 accessories, 4 secondary looks, 3 secondary accessories, no repeat; at most 30 for every style pair (pdf-gallery-selection.test.ts)
- ✓ 2. First 3 looks, first 3 accessories and first 2 secondary looks unchanged for 100 attempts and every style pair (pdf-gallery-selection-compat.test.ts, frozen copy of the old rule)
- ✓ 3. Same files over 100 runs (pdf-gallery-selection.test.ts)
- ✓ 4. Inspiration: 2 looks each of the other styles with a score above 0, by score, ties by STYLES order, at most 8 (pdf-gallery-selection.test.ts)
- ✓ 5. Fewer photos than asked: what exists, no error (pdf-gallery-selection.test.ts)
- ✓ 6. A valid link serves the JPEG of every place (result-gallery-route.test.ts)
- ✓ 7. Invalid, expired, revoked link or unpaid order: one 404 (result-gallery-route.test.ts)
- ✓ 8. Place or position outside the selection: 404 (result-gallery-handler.test.ts, result-gallery-route.test.ts)
- ✓ 9. Missing or non-JPEG file left out in all six places (pdf-gallery-photos.test.ts, result-gallery.test.ts)
- ✓ 10. Addresses hold only token, place and position (result-gallery.test.ts)
- Full suites (fresh): 599 unit and 548 integration tests pass; typecheck clean; lint at the 6 known warnings.
- Cross-feature criteria are proven by RF-02 and RF-03.

### RF-02. Larger Gallery on the Result Screen
Last run: 2026-12-15, commit bffc829 (verify-feature, cycle 1)
- ✓ 1. 6 predominant looks as 2 rows of 3, whole, with alt (unit tests; browser step 1)
- ✓ 2. 4 secondary looks as 2 rows of 2, thumbnail gone (unit; browser step 2)
- ✓ 3. 3 pieces looks in a row, no empty slot (unit; browser step 3)
- ✓ 4. 6 accessories in 2 rows of 3, 3 secondary accessories in a row of 3 (unit; browser step 3)
- ✓ 5. Inspiration block with title, style name and 2 looks per style (unit; browser step 4)
- ✓ 6. 360 px: 99 px photos, no sideways scroll; 1280 px inside the 640 px column (browser step 5)
- ✓ 7. Reserved space and lazy loading, titles do not move (unit; browser step 6)
- ✓ 8. Place with no photos renders as today (unit, all 6 styles; not run in the browser, no switch)
- ✓ 9. Every photo failing keeps texts, cover and PDF button, no empty row or title (unit; browser step 8)
- ✓ 10. Fewer photos, same photo width (unit; browser step 7)
- ✓ Hand-off tests (RF-01 to screen, screen equal to the PDF selection) pass.
- Full suites (fresh): 612 unit and 548 integration tests pass; typecheck clean; lint at the 6 known warnings.

### RF-03. Larger Gallery in the PDF
Last run: 2026-12-18, commit da7d0ec (verify-feature, cycle 1)
- ✓ AC-1. Full selection fills pages 2, 5, 6, 7 and the inspiration page in 9 pages (pdf-gallery-pages.test.ts, pdf-gallery-layout.test.ts; PDF pages viewed)
- ✓ AC-2. A place or style with no photos draws nothing, no inspiration page (pdf-gallery-pages.test.ts)
- ✓ AC-3. Heaviest and tallest: at most 9 pages and 5 MB (unit tests; preview 2.32 MB and 1.76 MB, 9 pages)
- ✓ AC-4. Unreadable photo: PDF produced, row closes up (pdf-gallery-pages.test.ts)
- ✓ AC-5. No gallery or gallery off: the PDF of before, 8 pages (pdf-gallery-pages.test.ts, pdf-images.test.ts)
- ✓ Hand-off RF-01 to RF-03: every selected photo embedded, no other (pdf-gallery-pages.test.ts)
- ✓ Hand-off RF-02 to RF-03: same files per place on the screen contract and in the PDF (pdf-gallery-handoff.test.ts)
- Full suites (fresh): 625 unit and 549 integration tests pass (version 1 pass of the 4 PDF-related integration files: 46 pass); typecheck clean; lint at the 6 known warnings.
- The prod-data gate is approved by the owner (gate approval record, run 2, hash matched). The bucket migration `20260101000023_diagnostics_bucket_5mb.sql` is applied to the local Supabase only; applying it to the hosted project must happen before this code is deployed.
