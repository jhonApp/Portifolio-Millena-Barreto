# RF-04. Palette in the E-mails: Implementation Plan

Spec: docs/diagnosis-palette/RF-04-palette-in-the-emails/spec.md · Complexity: simple · Phases: 3

## Prerequisites

- RF-01 is implemented and merged: `lib/diagnostico/palette.js` with `palette.d.ts` (roles `action`, `ink`, `muted`, `plum`, `soft`, `blush`, `white`, and `PAIRS` with the seven `surface: "email"` pairs of spec Section 1, rule 4) and `tests/unit/diagnostico/palette-guard.ts` (`OLD_VALUES`, `findHex`, `findOldValues`). If a pair is missing, report it to RF-01; do not edit the palette file.
- RF-04 does not edit `palette.js`, `tailwind.config.js`, `app/globals.css`, `design-tokens.test.ts`, `palette-guard.ts` or `CLAUDE.md`, and does not touch the web components or the PDF.
- No migration, dependency, font, live check or real Resend call. Not a `money` or `prod-data` change.
- Unit tests run without a database (`npm test`); fast gates with `npm run gates`. Follow the project commit and branch conventions; one worktree and branch for this feature, with the port and database name assigned in the dispatch (no database is needed).

## Phase 1: Golden fixture and guard (red before the change)

- **Goal:** the pre-change e-mails are saved as a masked golden, and the guard test exists and fails on the current templates, which proves it detects the old values.
- **Covers:** RF-04 criteria 1 to 4 (the tests that prove them), cross-feature criteria 2 and 4 (e-mail side).
- **Steps:**
  1. **Golden fixture** - Before any template edit, render the five variants of spec Section 7 (test data) from the current code and save the subject, the plain text and the hex-masked HTML. This is the baseline for "only colors changed".
  2. **Guard test (`palette-email.test.ts`)** - Write the source scan, the color parser, the pair declaration check, the masked golden comparison, the flat-color check, the failing-case proof and the propagation test, as listed in spec Section 7. Run it and record that the old-value, hex and role tests fail on the unchanged templates while the golden comparison passes.
- **Done when:** `palette-email.test.ts` runs with the expected red (old-value scan, role check) and green (golden, failing-case proof) results, and the red run is noted for `verify-feature`.

## Phase 2: Diagnosis e-mail

- **Goal:** the diagnosis e-mail, normal and test mode, uses only roles of `COLORS`.
- **Covers:** RF-04 criteria 1, 3 and 4 for the diagnosis e-mail.
- **Steps:**
  3. **Diagnosis e-mail template** - Import the palette and replace every hand-written color by its role following the mapping table of spec Section 1, rewrite the header comment without hex, and change nothing else (texts, exports, subject, test-mode behavior).
  4. **Diagnosis e-mail test** - Rewrite "uses the site colors" so it asserts the new roles (header plum, button action with white text, body muted, titles ink, page soft) and keep every other test as is.
- **Done when:** `diagnosis-email.test.ts` (test "uses the palette roles" and all existing tests) and the diagnosis parts of `palette-email.test.ts` ("the e-mail templates hold no hand-written hex" for this file, "every color in the e-mail HTML is a role of COLORS", golden comparison, flat colors) pass, and `npm run typecheck` passes.

## Phase 3: Deletion e-mails and full guard

- **Goal:** both deletion e-mails use the roles, and the whole guard of RF-04 is green with the full gates.
- **Covers:** RF-04 criteria 2, 3 and 4 for the deletion e-mails; cross-feature criteria 2 (e-mail side) and 4.
- **Steps:**
  5. **Deletion e-mail template** - Import the palette and replace the colors in the shared layout and in both bodies by their roles, with no change to texts, links, subjects or button label.
  6. **Deletion e-mail test** - Add the two role tests (request and completion), including that the completion e-mail has no button.
  7. **Guard and gates** - Run the whole `palette-email.test.ts` (including the failing-case proof and the propagation test), `npm test`, `npm run typecheck` and `npm run lint` (6 known warnings, no new one). Confirm `tests/live/resend-email.live.test.ts` was neither edited nor run, and optionally do the manual 600 px look of spec Section 7.
- **Done when:** `deletion-email.test.ts` (both role tests and existing tests) and all of `palette-email.test.ts` pass; `npm test`, `npm run typecheck` and `npm run lint` are green. Live check: none (not applicable, spec Section 7).
