# RF-01. Larger Gallery Selection and Delivery: Implementation Plan

Spec: docs/more-gallery-photos/RF-01-larger-gallery-selection-and-delivery/spec.md · Complexity: simple · Phases: 3

## Prerequisites

- No feature dependencies (PRD Section 8, Wave 1). The `result-gallery` and `pdf-gallery` initiatives are merged and `success`.
- No migration, no key, no live check. Work on its own branch and worktree; use `npm run typecheck`, `npm run lint` (6 known warnings, no new one), `npm test`; run `npm run test:integration` only when no other session uses the shared database.
- RF-02 and RF-03 start only after this feature is `success`; they remove the interim slices of the spec (Decision D7).

## Phase 1: Selection

- **Goal:** the pure selection returns the six places with the new counts, and the first photos of every existing attempt are unchanged.
- **Covers:** RF-01 criteria 1 to 5 of Section 9 (full counts, first photos unchanged, determinism, inspiration, fewer photos than asked).
- **Steps:**
  1. **Selection (`selectGallery`)** - Grow the counts and the selection type to six lists, cut the predominant's shuffled looks 6 + 3, add the secondary accessories and the optional percentages input (spec Sections 1 and 5).
  2. **Selection (inspiration rule)** - Add the inspiration pick by score order with ties by the product's style order, 2 looks per style, skipping styles without looks.
  3. **Selection tests** - Update the existing selection tests and fixtures for the new counts and add the compat test that compares against a frozen copy of the old rule for 100 attempt identifiers (spec Section 7, items 1 to 5).
- **Done when:** `pdf-gallery-selection.test.ts` and `pdf-gallery-selection-compat.test.ts` pass, plus `npm run typecheck`.

## Phase 2: Loading and screen contract

- **Goal:** the bytes and the addresses exist for the six places, and the existing screen and PDF still look as before.
- **Covers:** RF-01 criteria 9 and 10 (damaged file left out; no file name or attempt id in addresses).
- **Steps:**
  4. **Photo loader** - Read the six lists with the same skip-and-report behavior.
  5. **Screen contract and result gallery** - Grow the places, limits, empty gallery and the optional style on a photo; map the six places in the loader, pass the percentages, set the style on inspiration photos (spec Section 5).
  6. **Interim shims** - Limit the existing PDF rows and screen rows to their old counts so nothing overflows until RF-02 and RF-03 (spec Decision D7), and update the dependent existing tests.
- **Done when:** `pdf-gallery-photos.test.ts`, `result-gallery.test.ts`, `pdf-gallery-pages.test.ts` and `result-view-gallery.test.ts` pass.

## Phase 3: Delivery route and hand-off regression

- **Goal:** the photo route serves and refuses exactly as specified for the six places.
- **Covers:** RF-01 criteria 6, 7 and 8 (valid link serves the JPEG; invalid, unpaid or out-of-selection refused). The cross-feature criteria are proven by RF-02 and RF-03.
- **Steps:**
  7. **Photo route handler** - Accept the six places and the new limits while keeping the one generic 404 and the response headers.
  8. **Route and hand-off tests** - Update the handler, route and existing selection and result hand-off tests for the new places and counts, then run the full unit suite and lint.
- **Done when:** `result-gallery-handler.test.ts`, `result-gallery-route.test.ts`, `result-gallery-handoff.test.ts` and `pdf-gallery-selection-handoff.test.ts` pass, and `npm run gates` is green.
