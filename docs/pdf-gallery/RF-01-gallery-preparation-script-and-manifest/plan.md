# RF-01. Gallery Preparation Script and Manifest: Implementation Plan

Spec: docs/pdf-gallery/RF-01-gallery-preparation-script-and-manifest/spec.md · Complexity: simple · Phases: 3

## Prerequisites

- No other feature must be implemented first: RF-01 is Wave 1 of PRD-PDF-Gallery (PRD Section 8). The existing code it reads is in place: `lib/diagnostico/pdf-image-files.ts`, `lib/diagnostico/constants.ts`, the owner's images in `assets/pdf-images`, `sharp` in `package.json`.
- No Foundation feature is pending; no secret, key, database or migration is needed; no live check exists (spec Section 7).
- Project conventions: commits in English; Vitest `vmThreads` pool only; run tests from an upper-case drive letter (`D:/...`); `npm run lint` allows no new warning; no new font or color.
- `package.json` carries uncommitted changes of another session: add only the one script line and leave the rest untouched.
- The names, paths and shapes of `docs/research.md` ("Shared contract of the batch") are used unchanged.

## Phase 1: Pure building blocks of the script

**Goal:** the classification, naming, cover and manifest-text rules exist as tested, exported functions that touch no real folder.

**Covers:** RF-01 criteria 2, 3, 4 (cover read), 7 (sorting) of PRD Section 9.

**Steps:**

1. **Generator script (classification and naming)** - Create the script with the folder-to-kind and folder-to-style rules, the accessory type rule and the lower case name rule described in spec Section 1, exported as pure functions. The CLI entry is guarded so importing the file runs nothing.
2. **Cover exclusion** - Add the reader of the 6 cover paths from the existing cover registry, as the spec's Technical Decisions describe, and the function that tells which gallery name a cover would take. A test compares the read list with the real registry.
3. **Manifest renderer** - Add the function that turns the entries into the generated module text: header, contract exports, entries sorted by style, kind and file, line endings fixed so the output is deterministic.

**Done when:** `tests/unit/diagnostico/pdf-gallery-script.test.ts` passes for `"ignores other folders and lists them with the reason"` (classification part), `"reads the accessory type from the file name"`, `"builds a lower case name without spaces or accents"`, `"reads the same cover list as PDF_IMAGE_FILES"`, `"renders a module with the contract exports and no import but the Style type"`, `"sorts entries by style, kind and file"`; `npm run typecheck` and `npm run lint` are clean.

## Phase 2: The build pipeline and the command

**Goal:** the command turns a folder of owner photos into light copies, a manifest and a report, on any folder, idempotently and without touching the sources.

**Covers:** RF-01 criteria 1, 2, 4, 6, 7, 8, 10 of PRD Section 9.

**Steps:**

4. **Generator script (build)** - Add the function that scans a source folder, skips covers and ignored files, applies the minimum-width constant, writes each light copy with the size and quality of the shared contract, removes stale copies inside the gallery folder, and writes the manifest last through a temporary file and rename. A corrupt image is recorded as failed and never stops the run; a missing source folder is a fatal error.
5. **Console report** - Add the report text (per style counts and accessory types, "missing" lines, ignored files with reasons, covers skipped, failed files, total size) and the CLI entry with its exit codes (spec Section 5).
6. **package.json** - Add the `pdf:gallery` npm script that runs the generator.

**Done when:** `pdf-gallery-script.test.ts` passes for `"writes a light copy for each look and accessory folder image"`, `"resizes to at most 640 x 1100 and never enlarges a small image"`, `"skips the cover images"`, `"skips no image for its size when the minimum is 0"`, `"skips and lists images narrower than the minimum"`, `"the constant is 0"`, `"gives a byte-identical manifest on a second run"`, `"removes a copy whose source is gone"`, `"names a corrupt image and still writes the others and the manifest"`, `"fails with a clear message when the source folder is missing"`, `"leaves no manifest behind when a run fails before writing it"`, `"never changes the source folder"`, `"the pdf:gallery npm script runs the generator"`; typecheck and lint are clean.

## Phase 3: Real data and the manifest guard

**Goal:** the owner's 85 usable images have their light copies and manifest committed, and a test fails when files and manifest disagree.

**Covers:** RF-01 criteria 4, 5, 9, 10 of PRD Section 9; the Provides block of PRD Section 6 RF-01 (folder and manifest for RF-02 and RF-03).

**Steps:**

7. **Gallery folder and manifest (generated data)** - Run `npm run pdf:gallery` on the owner's images, check in the report that it shows 42 looks, 43 accessories, the 4 styles with images, 2 styles missing everything and the accessories of Criativo missing, check that the covers are absent and that `git status --porcelain assets/pdf-images` is empty, and commit the generated copies and the manifest. A second run must leave `git status` unchanged.
8. **Manifest guard test** - Write the test that runs the verification of the spec against the real manifest and folder, its negative cases, the shape checks, the JPEG size limits and the inventory lower bound, then run `npm run gates` and `npm test`.

**Done when:** `tests/unit/diagnostico/pdf-gallery-manifest.test.ts` passes for `"the real manifest and folder agree"`, `"reports an entry without a file"`, `"reports a file without an entry"`, `"reports a wrong size"`, `"reports a cover in the gallery"`, `"lists no cover image"`, `"holds at least the 42 looks and 43 accessories of the first inventory"`, `"every entry has style, kind, type, file, width and height"`, `"every light copy is a JPEG of at most 640 x 1100"`, `"a look has no type and an accessory has one"`, `"files sit under the style and kind folder"`, `"the manifest is safe to import without server-only"`; `npm test` passes whole; the total size of the copies printed by the report is noted in the commit message (about 4 MB expected). Live check: not applicable. The two cross-feature criteria that name RF-01 are covered by the hand-off tests of RF-02 and RF-03, implemented after this feature.
