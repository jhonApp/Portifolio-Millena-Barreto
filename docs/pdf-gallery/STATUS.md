# Feature status

Central state of the style gallery in the diagnosis PDF (docs/prd/PRD-PDF-Gallery.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-04 here are the ones of the PDF gallery PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md` or `docs/tester-access/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Gallery Preparation Script and Manifest | 1 | none | yes | 3/3 | 10/10 | n/a | success | 2026-12-11 @ 051b150 |
| RF-02 | Gallery Images in the Deployed Functions | 2 | RF-01 | yes | 2/2 | 5/5 | n/a | success | 2026-12-11 @ b8bc2f1 |
| RF-03 | Result-based Image Selection | 2 | RF-01 | yes | 3/3 | 8/8 | n/a | success | 2026-12-11 @ 7fafed0 |
| RF-04 | Gallery Pages in the Diagnosis PDF | 3 | RF-01, RF-02, RF-03 | yes | 4/4 | 11/11 | n/a | implemented | 2026-12-11 @ b144b26 |

## Criteria

### RF-01. Gallery Preparation Script and Manifest
Verified 2026-12-11 at 051b150 (verify-feature, cycle 1).
- ✓ 1. Light copy of at most 640 x 1100, never enlarged (`writes a light copy...`, `resizes to at most 640 x 1100...`)
- ✓ 2. Other folders ignored with the reason (`ignores other folders and lists them with the reason`)
- ✓ 3. Accessory type and lower case name (`reads the accessory type from the file name`, `builds a lower case name...`)
- ✓ 4. The 6 covers are not in the gallery (`skips the cover images`, `reads the same cover list as PDF_IMAGE_FILES`, `lists no cover image`)
- ✓ 5. Manifest holds 42 looks and 43 accessories of 4 styles (`holds at least the 42 looks and 43 accessories...`; report shows 42 and 43)
- ✓ 6. Minimum width 0 skips nothing; 500 skips and lists (`skips no image...`, `skips and lists images narrower...`, `the constant is 0`)
- ✓ 7. Byte-identical manifest on a second run (`gives a byte-identical manifest on a second run`, `sorts entries...`, `removes a copy whose source is gone`)
- ✓ 8. Corrupt image named, others processed (`names a corrupt image...`, missing source, no half manifest)
- ✓ 9. Manifest guard fails on missing file, extra file, wrong size, cover (`pdf-gallery-manifest.test.ts`)
- ✓ 10. Sources untouched (`never changes the source folder`; `git status --porcelain assets/pdf-images` empty on the real run)

### RF-02. Gallery Images in the Deployed Functions
Verified 2026-12-11 at b8bc2f1 (verify-feature, cycle 1).
- ✓ 1. PDF routes include the gallery, fonts, pdfkit fonts and the 6 covers (`every PDF route includes...`, `the PDF routes include no other file...`, `the 6 cover paths ... equal PDF_IMAGE_FILES`)
- ✓ 2. Duel route includes exactly the 6 covers, no gallery file (`the duel look route includes exactly the 6 cover images...`)
- ✓ 3. An uncovered reader route fails the test (`every route that reaches a reader...`, `the scan reports a route that reads the gallery without coverage`)
- ✓ 4. Local build trace: `node scripts/check-build-trace.mjs` exit 0; 126 of 126 files per PDF route, 6 of 6 in the duel route, 0 extra images. Deployed run on Vercel not verified here.
- ✓ 5. Hand-off with the RF-01 manifest (`every image of the RF-01 manifest is matched by the includes of every PDF route`)

### RF-03. Result-based Image Selection
Verified 2026-12-11 at 7fafed0 (verify-feature, cycle 2).
- ✓ AC-1. 3 looks, 3 accessories of 3 types, 2 secondary looks
- ✓ AC-2. Deterministic over runs and manifest order
- ✓ AC-3. At least 20 different look sets in 100 ids
- ✓ AC-4. One accessory type gives 3 different pairs; fewer than 3 types fill without repeat
- ✓ AC-5. Fewer images than count: all, no repeat
- ✓ AC-6. Empty predominant lists for Elegante, nothing throws
- ✓ AC-7. Style missing from the manifest gives empty lists
- ✓ Hand-off RF-01 to RF-03 on the real PDF_GALLERY (0.34 s alone; full `npm test` green twice)

### RF-04. Gallery Pages in the Diagnosis PDF
Run 2026-12-11 at b144b26 (implement-feature). Integration suite then run on the shared database from this commit: 55 files, 543 tests passed with questionnaire version 2 published and again with version 1 published; version 2 restored. `verify-feature` not run yet.
- ✓ AC-1. Tradicional/Romantico: 3 + 3 + 2 photos and title in 8 pages (pdf-gallery-pages.test.ts)
- ✓ AC-2. Worst case 8 pages, at most 1.5 MB, within 10 s (measured 1,037,199 bytes, 1.2 s)
- ✓ AC-3. Style without images gives the PDF of before
- ✓ AC-4. Criativo: no accessory row
- ✓ AC-5. Same attempt, same photos
- ✓ AC-6. Missing photo skipped, logged with style and file only
- ✓ AC-7. Unreadable row not drawn; non-JPEG counts as unreadable
- ✓ AC-8. Unit fallback test and generation.test.ts (record and stored file) pass
- ✓ AC-9. Pages 1-4 and 8 unchanged, no new font or color
- ✓ AC-10. generation-pdf.test.ts passes with questionnaire versions 1 and 2
- ✓ Hand-off RF-03 to RF-04: render hand-off and stored-PDF test pass
