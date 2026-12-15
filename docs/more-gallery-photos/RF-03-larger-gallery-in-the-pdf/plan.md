# RF-03. Larger Gallery in the PDF: Implementation Plan

Spec: docs/more-gallery-photos/RF-03-larger-gallery-in-the-pdf/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- RF-01 (Larger Gallery Selection and Delivery) must be implemented and merged: `GallerySelection` and `LoadedGallery` with six places, `selectGallery` taking the percentages, and the manifest with the 138 light copies. The six names in the spec are (inferred); read them from RF-01's code before starting and adjust the spec names only.
- RF-02 is not required (no shared file); the cross-feature test with the screen contract uses RF-01's `loadResultPhotos`.
- Local Supabase running for the integration tests; use your own sandbox database for the migration (`npm run db:sandbox -- create`), and run the integration suite with questionnaire versions 1 and 2 only when no other session runs tests.
- The migration that raises the bucket limit to 5 MB reaches the hosted project only by a manual step; applying it there is the `prod-data` gate and needs the owner's own approval line. The code must not be deployed before it is applied. The agent never runs `supabase db push`.
- No live check; `npm run test:live` is never run.
- Conventions: English code and comments, commits per phase, lint stays at 6 known warnings, only the Vitest `vmThreads` pool.

## Phase 1: Row sizing and the size cap

- **Goal:** the pure sizing function exists with its tests, the free height of each page is measured, and the 5 MB cap is in place in code, tests and migration.
- **Covers:** RF-03 (Business Rules, size cap); Section 9 criteria AC-3 (size part).
- **Steps:**
  1. **pdf-gallery-layout.ts** - Create the row table and the sizing function described in spec Section 1 and Section 5: same width for every photo of a row, height from the manifest ratio, tallest photo within the row maximum, a row of fewer photos keeps the width.
  2. **pdf-gallery-layout.test.ts** - Cover the sizing function with the cases of spec Section 7 (equal widths, ratio kept, tall photo narrows the row, short row, empty row).
  3. **Free-height measurement** - Render the pages 2, 5, 6, 7 and 8 with the longest texts and a marker gallery, find the real free height of each, and lower any `maxHeight` of the table that does not fit (spec Section 1, "starting values"); record the measured values in the table comment.
  4. **DIAGNOSIS_PDF_MAX_BYTES and the bucket migration** - Raise the constant to 5 MB, update the fallback comment, add the migration that sets the bucket limit, and update the tests that quote 2 MB (`constants.test.ts`, `render-gallery-fallback.test.ts`, `storage.test.ts`, the bound in `generation-pdf.test.ts`). Try the migration first in the sandbox database.
- **Done when:** `pdf-gallery-layout.test.ts` passes, `constants.test.ts` and `render-gallery-fallback.test.ts` pass, and `storage.test.ts` ("bucket diagnostics is private", limit 5242880) passes on the sandbox.

## Phase 2: Rows on the pages and the inspiration page

- **Goal:** the PDF draws the six places on pages 2, 5, 6 and 7 plus the inspiration page, with whole photos, and renders the PDF of before when there is no gallery.
- **Covers:** RF-03 whole feature; Section 9 criteria AC-1, AC-2, AC-4, AC-5.
- **Steps:**
  5. **DiagnosisDocument** - Replace the fixed-box gallery row with a whole-photo row fed by the layout module; draw the predominant looks on page 2, the pieces looks on page 5, the predominant accessories on page 6, and the secondary looks and secondary accessories under the secondary label on page 7. Rows and titles with no photos draw nothing.
  6. **DiagnosisDocument (inspiration page)** - Add the page before the closing page with the title and one group per style (label and a row of 2 looks, two groups per line); add the page only when at least one group has a readable photo.
  7. **renderDiagnosisPdf** - Pass the percentages of the content to `selectGallery` in `chooseGallery`; keep every other option and the failure fallback to no gallery.
  8. **Test helpers and existing tests** - Extend `allSelected` to the six places, add the heaviest and the tallest selection builders, and update the existing PDF tests (`pdf-gallery-pages.test.ts`, `pdf-images.test.ts`) to the new counts and the 9-page, 5 MB bounds.
  9. **pdf-gallery-pages.test.ts** - Add the acceptance tests of spec Section 7 for AC-1, AC-2, AC-4 and AC-5, including the whole-photo ratio test and the unchanged-pages test.
- **Done when:** `pdf-gallery-pages.test.ts` (full selection, empty selection, no inspiration, missing and non-JPEG photos, unchanged pages, ratio), `pdf-images.test.ts` and `design-tokens.test.ts` pass.

## Phase 3: Worst cases, hand-off, integration and visual check

- **Goal:** the heaviest and tallest diagnoses fit 9 pages and 5 MB, the hand-off with RF-01 is proven, and the real PDFs have been looked at.
- **Covers:** RF-03 whole feature; Section 9 criteria AC-3 and the cross-feature criteria for RF-03 as consumer.
- **Steps:**
  10. **Worst-case tests** - Add the heaviest-photos and the tallest-photos tests over every style pair, with the bounds of spec Section 7; lower a row maximum in the layout table if a pair overflows.
  11. **Hand-off tests** - Add the unit hand-off test (every photo of the six places embedded, none outside the selection) and the integration hand-off test with RF-01's `loadResultPhotos` (same files per place on the screen contract and in the PDF).
  12. **Generation integration tests** - Update `generation-pdf.test.ts` and `generation.test.ts` to the nine-part PDF, the new counts and the 5 MB limit, and run them with questionnaire versions 1 and 2.
  13. **Preview generator** - Extend the opt-in preview test to write the heaviest, tallest, sample, regenerated, no-gallery and `report.json` files, and follow the verification script of the spec with the exact commands.
  14. **Gates** - Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run gates`; report anything that failed or was not run.
- **Done when:** `pdf-gallery-pages.test.ts` ("the heaviest photos in every place give at most 9 pages and at most 5 MB for every style pair", "the tallest photos in every place still give at most 9 pages", "every photo of the six places of the selection is embedded and no other photo is"), `pdf-gallery-handoff.test.ts` ("the screen contract and the PDF show the same files per place in the same order"), `generation-pdf.test.ts` and `generation.test.ts` pass, and the verification script of the spec has been run on the generated PDFs.
