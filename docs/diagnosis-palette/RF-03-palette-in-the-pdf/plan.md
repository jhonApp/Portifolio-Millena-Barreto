# RF-03. Palette in the PDF: Implementation Plan

Spec: docs/diagnosis-palette/RF-03-palette-in-the-pdf/spec.md · Complexity: simple · Phases: 2

## Prerequisites

- RF-01 is implemented and merged: `palette.js`, `palette.d.ts` (with `COLORS`, `PAIRS`) and `palette-guard.ts` exist, and `PAIRS` declares the "pdf" pairs listed in spec Section 3. Until then RF-03 cannot be implemented (PRD Section 8, Wave 2).
- No migration, dependency, font, key or live provider is involved. No live check exists, so none is run.
- Follow the project conventions: unit tests with the `vmThreads` pool (`npm test`), `npm run typecheck`, `npm run lint` (6 known warnings), `npm run gates`. Commit and branch rules are the project's.

## Phase 1: Guard test first

- **Goal:** a PDF color test exists, reads the colors of a real PDF, and fails on the current code.
- **Covers:** RF-03; cross-feature criterion "every color in the drawing instructions is one of the roles".
- **Steps:**
  1. **palette-pdf.test.ts** - Write the helper that reads fill and stroke colors from the pdfjs operator list of a rendered PDF, confirming the operator names and argument format in pdfjs-dist 6.5 (spec Section 7).
  2. **palette-pdf.test.ts** - Add the source scan, the reproduction test of the scanner, the "every drawn color is a role" test and the pair-coverage test (spec Section 7); confirm they fail against the current PDF.
- **Done when:** the new tests run and fail on the old PDF for the right reason (old values found), and the scanner reproduction test passes.

## Phase 2: Remap the PDF

- **Goal:** the PDF reads `COLORS`, draws only palette roles, and keeps pages, photos and size.
- **Covers:** RF-03 and all five Section 9 criteria of RF-03; the cross-feature hand-off criteria.
- **Steps:**
  3. **diagnosis-pdf.tsx** - Remove `PDF_COLORS`, its header comment and the hand-written track color; import `COLORS` from the palette file.
  4. **diagnosis-pdf.tsx** - Remap every style entry as the spec Section 3 table says, including the two new styles for small text on plum and the bar fills.
  5. **palette-pdf.test.ts** - Add the acceptance tests (cover, text colors, page count and photos) and the changed-value hand-off test.
  6. **Whole suite** - Run typecheck, lint, the PDF unit tests and the integration PDF test, and check by hand once that putting an old value back fails the guard, then restore it. Report the results as they are.
- **Done when:** `palette-pdf.test.ts` passes in full (all functions of spec Section 7), `pdf-gallery-pages.test.ts`, `pdf-images.test.ts` and `generation-pdf.test.ts` pass unedited, `npm run typecheck`, `npm run lint` and `npm run gates` are green.
