# RF-04. Gallery Pages in the Diagnosis PDF: Implementation Plan

Spec: docs/pdf-gallery/RF-04-gallery-pages-in-the-diagnosis-pdf/spec.md · Complexity: medium · Phases: 4

## Prerequisites

- RF-01 (script, light copies in `assets/pdf-gallery`, `pdf-gallery-manifest.ts`), RF-02 (tracing of the gallery) and RF-03 (`selectGallery`, `GallerySelection`) are not implemented yet; this plan and the spec are written against the PRD and the shared contract of `docs/research.md` (owner decision). Implementation starts only when RF-01 and RF-03 are `success` (PRD Section 8: RF-04 depends on RF-01, RF-02 and RF-03). RF-02 is needed for production, not for the tests.
- No Foundation feature is pending. No migration, no new key, no live check: the plan never runs `npm run test:live`.
- Work in its own worktree and branch; the port and the sandbox database name come from the dispatch (`APP_PORT`, `CLAUDE_NAMESPACE` in `.env.local`). Integration tests use the shared local Supabase and must not run while another session runs them; run them with questionnaire versions 1 and 2.
- Conventions: commits in English, Vitest `vmThreads` pool only, no new font or color, `npm run lint` keeps its warning ceiling (no new warning), `no-personal-data-in-logs.test.ts` and `design-tokens.test.ts` stay green. Run tests from an upper-case drive letter path.

## Phase 1: Shared building blocks

- **Goal:** the constant, the photo loader and the size fallback exist and are proven in isolation; the PDF is unchanged.
- **Covers:** PRD RF-04 Error Handling (unreadable photo, oversize); Section 9 criteria AC-7 (loader part) and AC-8 (helper part).
- **Steps:**

1. **constants.ts** - Add `DIAGNOSIS_PDF_MAX_BYTES` (2 MB) so the limit has one name shared by the fallback and the tests (spec Section 4).
2. **pdf-gallery-photos.ts** - Create the loader that reads each selected photo as bytes, treats a missing, empty or non-JPEG file as skipped, reports its style and file, and never throws (spec Sections 1 and 5).
3. **render-with-gallery-fallback.ts** - Create the helper that renders, compares with the limit, renders again without the gallery and reports the size once (spec Section 5).
4. **Unit tests of the blocks** - Write the loader and fallback tests and the constant test, plus the shared test helpers (`paintedImages`, longest-content builder, marker gallery) that later phases reuse (spec Section 7).

- **Done when:** `pdf-gallery-photos.test.ts` (all tests), `render-gallery-fallback.test.ts` (all tests) and `constants.test.ts` ("the PDF size limit is 2 MB") pass, and `npm run typecheck` is clean.

## Phase 2: Gallery rows in the PDF

- **Goal:** the real render shows the three rows from a selection, keeps 8 pages, and the old slots are gone.
- **Covers:** PRD RF-04 Capabilities and Experience; Section 9 criteria AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-9 and the hand-off criterion (RF-03 to RF-04).
- **Steps:**

5. **DiagnosisDocument** - Add the `gallery` and `galleryDir` props and draw the rows on pages 5, 6 and 7 with the geometry and the secondary title, using only the existing styles and `PDF_COLORS`; an empty list draws nothing (spec Section 1 rules).
6. **DiagnosisDocument slots** - Remove the side photo slots (`pdfSlotImage`, `ListWithSlot` and their styles) so the lists render plainly; the web result screen is untouched.
7. **renderDiagnosisPdf** - Accept `attemptId`, `gallery` and the test-only `galleryDir`, call `selectGallery` (a contract of RF-03) with the attempt and the two styles, and pass the result to the document; no attempt means no gallery (spec Section 5).
8. **pdf-images.test.ts** - Update the existing image tests as listed in spec Section 7 ("Existing tests that this feature must change"): remove the slot tests, add the attempt-based expectation, and raise the worst-case bound to 1.5 MB.
9. **pdf-gallery-pages.test.ts** - Write the real-render tests of spec Section 7 (rows, worst case with the longest texts and heaviest photos, empty and criativo cases, determinism, missing and unreadable photos, unchanged pages, hand-off with the real selection).

- **Done when:** `pdf-gallery-pages.test.ts` (all tests), `pdf-images.test.ts` (changed tests, including "the worst case with the gallery is under 1.5 MB and renders in 10 s or less" and "the old side slots are gone"), `design-tokens.test.ts` and `no-personal-data-in-logs.test.ts` pass, and `npm run lint` shows no new warning.

## Phase 3: Generation wiring and integration

- **Goal:** a real order generates a PDF with the gallery, falls back without it when too large, and stays within 8 pages and 2 MB with questionnaire versions 1 and 2.
- **Covers:** PRD RF-04 Error Handling (oversize, render failure); Section 9 criteria AC-8, AC-10 and the hand-off criterion (stored PDF and resend).
- **Steps:**

10. **generation.ts render step** - Pass the attempt identifier to the render and run it through the fallback helper; on an oversized result record the automation error with the style and size and deliver the second render (spec Sections 1 and 5).
11. **generation.ts retry rule** - Render with `gallery: false` when an earlier `RENDER_PDF` error exists for the order, so a failed render does not repeat itself (spec Section 3, next attempt).
12. **generation.test.ts** - Add the fallback-with-record test, the next-attempt test and the stored-PDF hand-off test (spec Section 7).
13. **generation-pdf.test.ts** - Update the integration test as listed in spec Section 7 (Tradicional and Romântico, `attemptId`, 8 pages, `DIAGNOSIS_PDF_MAX_BYTES`, 1.5 MB bound) and run the integration suite with questionnaire versions 1 and 2, restoring version 2 afterwards.

- **Done when:** `generation.test.ts` ("an oversized PDF with the gallery is rendered again without it and the automation error is recorded", "after a failed render the next attempt renders without the gallery", "the stored PDF shows the photos selected for the attempt") and `generation-pdf.test.ts` (all tests, with versions 1 and 2) pass; the existing generation tests still pass.

## Phase 4: Visual verification and hardening

- **Goal:** real PDFs for each style are generated and checked page by page, and the full gates are green.
- **Covers:** PRD RF-04 Experience; Section 9 criteria AC-1 to AC-9 as seen by the customer (visual proof); Section 4 objective 3 (protect).
- **Steps:**

14. **pdf-gallery-preview.test.ts** - Add the opt-in test that writes real PDFs (4 styles with images, one without, one regenerated) to a scratch folder when `PDF_GALLERY_PREVIEW_DIR` is set, and does nothing otherwise (spec Section 7, verification script).
15. **Visual check and gates** - Generate the PDFs, follow the verification script of spec Section 7 page by page, record what is judged by eye as not verified, then run `npm run typecheck`, `npm run lint`, `npm test` and `npm run gates` and fix what fails on the branch.

- **Done when:** the verification script of spec Section 7 steps 1 to 10 is done with its evidence (the pages seen), and `pdf-gallery-preview.test.ts` passes with and without `PDF_GALLERY_PREVIEW_DIR`; `npm test` and `npm run gates` are green. The hand-offs with RF-01 and RF-02 (manifest in the PDF function) stay with the tests of those features; there is no live check.
