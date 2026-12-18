# RF-01. Single Source of Colors and Theme Tokens: Implementation Plan

Spec: docs/diagnosis-palette/RF-01-single-source-of-colors-and-theme-tokens/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- No feature dependency (PRD Section 8: wave 1). No migration, dependency, font or provider is involved.
- Own branch and worktree, own `APP_PORT` (no dev server is needed; the Tailwind build runs from the command line).
- Commit convention of the repository (one commit per phase, English messages). Gates: `npm run typecheck`, `npm run lint`, `npm test`.
- RF-02, RF-03 and RF-04 are specified against the contract of spec Section 5; the names there must not change during implementation.

## Phase 1: The palette module and its tests

- **Goal:** the single file exists, is typed, and its contrast and shape are proven.
- **Covers:** RF-01; Section 9 criteria 5 (pair contrast) and the module part of 3.
- **Steps:**
  1. **palette.js** - Create the module with the roles, the gradient and the declared pairs of spec Sections 3 to 5, so it is the only diagnosis file with hex.
  2. **palette.d.ts** - Add the types of the public contract so TypeScript consumers import the named exports without errors.
  3. **palette.test.ts** - Write the shape, contrast, large-text and hover tests, including the WCAG luminance function and its known-value checks.
  4. **palette-guard.ts** - Create the guard helper with the old values, old classes, file listing and finders, and test the finders on short hex, URL fragments and whole-word class matches.
- **Done when:** `palette.test.ts` (all tests of spec Section 7 criterion 5 and the helper tests) pass, and `npm run typecheck` passes.

## Phase 2: Theme and diagnosis classes

- **Goal:** Tailwind exposes the new roles and the three diagnosis classes exist, with the site tokens untouched.
- **Covers:** RF-01; Section 9 criteria 1 and 2.
- **Steps:**
  5. **tailwind.config.js** - Read the palette and add the new color names and the `plum-gradient` background image next to the unchanged site tokens.
  6. **app/globals.css** - Add `.btn-action`, `.diag-input` and `.diag-textarea` in the same layer, without hex and without touching the existing classes.
  7. **design-tokens.test.ts** - Add the theme tests (every role with the palette value, the gradient token) and keep the font and site-token tests.
  8. **Build proof** - Run the Tailwind command-line build and the typecheck to prove the CommonJS module loads from both sides, and confirm the old class rules are unchanged.
- **Done when:** the `design-tokens.test.ts` tests `theme exposes every role with the value of palette.js`, `theme exposes the plum-gradient token`, `theme keeps primary secondary and accent values` pass; the Tailwind build succeeds and lists the new classes.

## Phase 3: Locks and project rule

- **Goal:** drift is impossible to merge and the project rule describes the new system.
- **Covers:** RF-01; Section 9 criteria 3, 4 and 6.
- **Steps:**
  9. **design-tokens.test.ts** - Add the single-file scan (excluding the PDF and e-mail files owned by RF-03 and RF-04 and keeping the web scan) and the reproduction tests that show the guards fail on a hex, an old value and an old class.
  10. **CLAUDE.md** - Rewrite the color rule and its enforcement row: fonts stay, colors come from the palette file, the old site tokens are forbidden in the diagnosis, and name the enforcing tests, including the three guard tests of the consumer features.
  11. **CLAUDE.md test** - Add the test that reads the rule and row, so the text cannot silently revert.
  12. **Full gates** - Run typecheck, lint (still at most 6 warnings) and the unit suite, and report any failure as it is.
- **Done when:** `design-tokens.test.ts` tests `palette.js is the only diagnosis file with hex`, the four `guard fails on ...` reproductions, and `CLAUDE.md names the single palette file and the enforcing tests` pass; `npm run gates` is green. No live check exists for this feature; the hand-off tests belong to the plans of RF-02, RF-03 and RF-04.
