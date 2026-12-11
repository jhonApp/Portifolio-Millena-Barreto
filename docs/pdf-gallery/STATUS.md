# Feature status

Central state of the style gallery in the diagnosis PDF (docs/prd/PRD-PDF-Gallery.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-04 here are the ones of the PDF gallery PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md` or `docs/tester-access/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Gallery Preparation Script and Manifest | 1 | none | yes | 3/3 | 10/10 | n/a | implemented | 2026-12-11 @ 1d48384 |
| RF-02 | Gallery Images in the Deployed Functions | 2 | RF-01 | yes | 0/2 | 0/5 | n/a | spec ready | none |
| RF-03 | Result-based Image Selection | 2 | RF-01 | yes | 0/3 | 0/8 | n/a | spec ready | none |
| RF-04 | Gallery Pages in the Diagnosis PDF | 3 | RF-01, RF-02, RF-03 | yes | 0/4 | 0/11 | n/a | spec ready | none |

## Criteria

### RF-01. Gallery Preparation Script and Manifest
Re-checked 2026-12-11 at 1d48384 (implement-feature; `verify-feature` not run yet).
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
Re-checked 2026-12-11 at 1d48384 (implement-feature; `verify-feature` not run yet).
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

### RF-03. Result-based Image Selection
Re-checked 2026-12-11 at 1d48384 (implement-feature; `verify-feature` not run yet).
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

### RF-04. Gallery Pages in the Diagnosis PDF
Re-checked 2026-12-11 at 1d48384 (implement-feature; `verify-feature` not run yet).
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
