# Evaluation: RF-03 Larger Gallery in the PDF

## Cycle 1 of 4: success
Date: 2026-12-18
Commit evaluated: da7d0ec, branch feat/more-gallery-photos-rf-03, base 064fc34
Judging: model-assisted (medium complexity, a gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` exit 0 (known warnings only); `npm test` 84 files, 625 passed, 1 skipped (the opt-in preview test); `npm run test:integration` 58 files, 549 passed (questionnaire version 2 live). The four PDF-related integration files (generation-pdf, generation, storage, pdf-gallery-handoff) also pass with version 1 made live: 46 passed, version restored |
| Named tests exist and ran | pass | All files named in the spec exist and ran. Some titles differ from the spec wording (for example "a selection without inspiration looks has 8 pages and no inspiration page"); each covers the named behavior. Not a finding |
| Test diff against the base | pass | Removed tests are replaced by renamed ones with new counts (6/3/4/8, 9 pages, 5 MB); no assertion deleted without replacement; the only new skip is the documented opt-in preview (`skipIf` without `PDF_GALLERY_PREVIEW_DIR`) |
| Architecture contracts | pass | No architecture config in the diff |
| Component Overview | pass | Every listed file exists; `GALLERY_ROWS` and `layoutRow` match the contract; `chooseGallery` passes `percentages`; constant is 5 MB; migration sets 5242880 |
| Live evidence | n/a | Spec: no live check |

### Criteria
- ✓ AC-1 Full selection fills pages 2, 5, 6, 7 and the inspiration page in 9 pages (pdf-gallery-pages "the full selection fills ..."; pdf-gallery-layout tests; PDF pages read by eye)
- ✓ AC-2 A place or style with no photos draws nothing, no inspiration page (pdf-gallery-pages: empty selection, no inspiration looks, place with no photos)
- ✓ AC-3 Heaviest and tallest combinations at most 9 pages and 5 MB (pdf-gallery-pages heaviest and tallest tests; preview report: heaviest 2,323,216 bytes and 9 pages, tallest 1,762,272 bytes and 9 pages)
- ✓ AC-4 Unreadable photo: PDF produced, row closes up (pdf-gallery-pages: missing photo, all unreadable, not a JPEG, inspiration group and page removed)
- ✓ AC-5 No gallery or gallery off gives the PDF of before (pdf-gallery-pages, pdf-images; preview no-gallery.pdf 8 pages, 286,160 bytes)
- ✓ Hand-off RF-01 to RF-03: every selected photo embedded, no other (pdf-gallery-pages, real `selectGallery`)
- ✓ Hand-off RF-02 to RF-03: same files per place on the screen contract and in the PDF (integration pdf-gallery-handoff, real database and render)

### Application run
- Verification script, run via `pdf-gallery-preview.test.ts` with `PDF_GALLERY_PREVIEW_DIR` set to the scratchpad: 2 tests passed.
- Step 1 (report.json): ok. All 8 PDFs at most 5,242,880 bytes; heaviest and tallest 9 pages; no-gallery 8.
- Steps 2-4 (tradicional.pdf pages 2, 5, 6, 7): ok. Pages rasterized with pdfjs and @napi-rs/canvas and viewed: page 2 six looks of equal width under the style text; page 5 three looks; page 6 six accessories, no overflow; page 7 title "Para se inspirar também: Romântico", a row of 4 looks and a row of 3 accessories, no second sheet.
- Step 5 (page 8): ok. Title and four groups (Esportivo/Natural, Elegante, Criativo, Dramático), 2 looks each, names above; page 9 is the closing page.
- Step 6 (tallest pages 2 and 7 viewed): ok. No overflow, nothing cropped, tall photos give narrower rows.
- Step 7 (tradicional vs tradicional-regen): same byte size; the files differ by a few bytes near the end (PDF metadata); the photo order is proven equal by the unit test "the same attempt gives the same photos twice".
- Step 8 (no-gallery.pdf): ok by report.json (8 pages); not viewed.
- Extra check by the evaluator: none lowered a result. Pages 5 and 6 are about half empty below the rows, within the spec's page budget; no finding.

### Gates
- prod-data: fired (bucket migration). Approved by the owner on 2026-12-18 per `gate-approval.md` run 2 (the owner line is quoted there). The diff hash recomputed now, `git diff 064fc34..HEAD -- supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | sha256sum`, is 5b209b7f...a0cc, equal to the recorded one.
- schema: fired, superseded by prod-data in the same record (UPDATE is not additive).
- money, security, dependencies, adr, architecture-contract: not fired.

### Findings
- none

### Soft-fails
- none

### What I did not verify
- Applying the bucket migration to the hosted Supabase project. It is the owner's manual prod-data step and must happen before this code is deployed (the app now accepts PDFs above 2 MB).
- Sharpness of the 75 pt photos, taste of the choice and the white space were judged only from 72 dpi pages I rasterized, not at print size.
- Pages 3, 4, 9 (unchanged) and `no-gallery.pdf` were not viewed; they are covered by tests.
- The full integration suite ran with version 2 live only; with version 1 only the four PDF-related files ran, because the rest do not touch this feature.
