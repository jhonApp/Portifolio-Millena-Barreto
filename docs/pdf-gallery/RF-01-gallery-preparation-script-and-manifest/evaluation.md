# Evaluation: RF-01 Gallery Preparation Script and Manifest

## Cycle 1 of 4: success
Date: 2026-12-11
Commit evaluated: 051b150, branch feat/pdf-gallery, base b3ec40b
Judging: deterministic only (simple complexity, no live check; the only gate fired was approved by a recorded rule)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` only warnings, none in the diff (4 known alt-text, 2 existing `Checkout.tsx` hook warnings); `npm test` 65 files, 485 tests passed |
| Named tests exist and ran | pass | all 37 tests of the two pdf-gallery files ran (verbose reporter), none skipped; every name in spec Section 7 is present |
| Test diff against the base | pass | only 2 new test files (421 insertions); no deleted or loosened test; no skip/todo/xfail |
| Architecture contracts | pass | no architecture-test config in the diff |
| Component Overview | pass | script, npm script, manifest, copies and both tests exist |
| Live evidence | n/a | spec: not applicable |

### Criteria
- ✓ 1. Light copy at most 640 x 1100, never enlarged (`writes a light copy...`, `resizes to at most 640 x 1100...`, `every light copy is a JPEG of at most 640 x 1100`)
- ✓ 2. Other folders ignored with the reason (`ignores other folders and lists them with the reason`)
- ✓ 3. Accessory type and lower case name (`reads the accessory type from the file name`, `builds a lower case name...`)
- ✓ 4. Covers excluded (`skips the cover images`, `reads the same cover list as PDF_IMAGE_FILES`, `lists no cover image`)
- ✓ 5. Manifest holds 42 looks and 43 accessories (lower-bound test passed; real run report: esportivo 10/16, tradicional 10/20, romantico 10/7, criativo 12/0 = 42/43; manifest counted the same)
- ✓ 6. Minimum width 0 skips nothing, 500 skips and lists (3 named tests)
- ✓ 7. Byte-identical manifest on a second run (named test; a real run of `node scripts/generate-pdf-gallery.mjs` left `git status --porcelain` empty)
- ✓ 8. Corrupt image named, others processed, no half manifest (3 named tests)
- ✓ 9. Manifest guard fails on missing file, extra file, wrong size, cover (4 negative tests plus the positive one)
- ✓ 10. Sources untouched (`never changes the source folder`; nothing under `assets/pdf-images` in `git diff base..HEAD` or after the real run)

### Application run
- CLI `node scripts/generate-pdf-gallery.mjs` on the real folders: report as in the spec (ignored 0, covers 6, failed 0, 4128 KB); working tree stayed clean (idempotent).

### Gates
- dependencies: fired (`package.json`, scripts block only); approved by rule `dependencies-scripts-only` in the gate approval record (Run 2); its diff hash df8a6235...bfab equals the hash recomputed now.
- money, prod-data, security, schema, adr, architecture-contract: not fired.

### Findings
none

### Soft-fails
- none

### What I did not verify
- Visual quality of the photos (owner's judgment, out of scope).
- PDF size and deployed bundle (RF-02 and RF-04).
- Hand-off tests with RF-02 and RF-03 (consumers not implemented yet).
- The status file sections of RF-02 to RF-04 repeat the RF-01 criteria text; not touched by this run.
