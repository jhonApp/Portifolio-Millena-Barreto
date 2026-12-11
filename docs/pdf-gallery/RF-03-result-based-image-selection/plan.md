# RF-03. Result-based Image Selection: Implementation Plan

Spec: docs/pdf-gallery/RF-03-result-based-image-selection/spec.md · Complexity: simple · Phases: 3

## Prerequisites

- RF-01 (PRD Section 8) provides the manifest `lib/diagnostico/pdf-gallery-manifest.ts`. The spec was written against the PRD and the shared contract, before RF-01 exists. Phases 1 and 2 only need the type `GalleryImage` and a stub or the real manifest so that the default parameter compiles; the hand-off test of Phase 3 needs RF-01 merged.
- The existing `shuffleWithSeed` and `Style` (`lib/diagnostico/seeded-shuffle.ts`, `lib/diagnostico/constants.ts`); no Foundation feature is pending.
- No settings, keys, database or migration. No live check exists, so no key, model or cost cap is needed.
- Project conventions: commits in English, a dedicated worktree and branch for the feature, Vitest `vmThreads` pool only, no new fonts or colors, lint with no new warning.

## Phase 1: Fixtures and contract

- **Goal:** the module exists with the fixed public contract, the fixtures exist, and the project type-checks.
- **Covers:** RF-03 contract (Consumes and Provides); Section 9 criterion AC-6 and AC-7 in part (empty results).
- **Steps:**

1. **pdf-gallery-selection module** - Create the module with `GALLERY_COUNTS`, `GallerySelection` and the `selectGallery` signature exactly as in spec Section 5, returning empty lists for now, so RF-04 can depend on the contract.
2. **Selection fixtures** - Build the fixture helper and the small and real-inventory manifests (deep-frozen) and the fixed attempt identifier generator described in spec Section 7.
3. **Selection test file** - Add the first tests for the empty and missing-style cases (AC-6, AC-7) and the "reads no file" guard.

- **Done when:** the tests `returns empty lists for a style missing from the manifest`, `never throws for an empty manifest, an empty attempt id or malformed entries` and `module reads no file` pass, and `npm run typecheck` is clean.

## Phase 2: Selection algorithm

- **Goal:** `selectGallery` implements the full algorithm of spec Section 1 and every per-feature criterion passes on fixtures.
- **Covers:** RF-03; Section 9 criteria AC-1 to AC-7.
- **Steps:**

4. **pdf-gallery-selection module (looks)** - Implement the look selection and the secondary looks with the sort by file, the look seed and the exclusion rule, so looks are deterministic, varied and never repeated.
5. **pdf-gallery-selection module (accessories)** - Implement the type order, the per-type photo order and the round filling with the type and accessory seeds, so 3 different types are chosen when they exist and fewer than 3 types are filled without repeating a file.
6. **Selection test file** - Add the acceptance tests AC-1 to AC-5 and the guards (no mutation, new arrays, no same type while another type has a photo, locale-independent sort) from spec Section 7.

- **Done when:** every test of the table in spec Section 7 (AC-1 to AC-7) and the extra guards pass in `tests/unit/diagnostico/pdf-gallery-selection.test.ts`, with the 100 fixed identifiers giving at least 20 different sets of looks.

## Phase 3: Hand-off with the manifest and gates

- **Goal:** the selection is proven against the real manifest of RF-01 and the whole project gates are green.
- **Covers:** RF-03; cross-feature criterion "manifest provided by RF-01, selection by RF-03"; Section 9 criteria AC-1 to AC-7 re-checked together.
- **Steps:**

7. **Selection hand-off test** - Add the test that runs the selection on the real `PDF_GALLERY` for every ordered pair of styles and the 100 fixed identifiers, and checks each pick against the manifest and the real inventory counts (spec Section 7); run the typecheck, lint (no new warning) and the whole unit suite.

- **Done when:** `selects only images that exist in the real PDF_GALLERY with their declared style, kind and type` and `fills the lists according to the real inventory` pass, and `npm run typecheck`, `npm run lint` and `npm test` are green. The hand-off with RF-04 (photos shown equal the selected ones) is covered by the hand-off test of RF-04, implemented after this feature.
