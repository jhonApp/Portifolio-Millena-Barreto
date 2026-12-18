# Evaluation: RF-02 Palette on the Web Screens

## Cycle 1 of 4: success
Date: 2026-12-18
Commit evaluated: fe36fa9, branch feat/diagnosis-palette-rf-02, base d31a476 (origin/master, after RF-03 and RF-04 merged)
Judging: model-assisted (medium complexity, a fired gate)
Overrides: none (caller notes: record the globals.css text color as a finding, do not edit it; re-run flaky unit files alone; browser on port 3002 only; no integration suite)

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, unit tests) | pass | `npm run typecheck` clean; `npm run lint` 6 warnings (the known ceiling), exit 0; `npm test`: 89 of 90 files passed, 684 tests; `result-gallery.test.ts` failed to load under load (timeout) and passed when re-run alone (with `palette-web` and `viewport-fit`: 3 files, 26 tests) |
| Integration suite | not run | excluded by the caller; this feature has no data or API change |
| Named tests exist and ran | pass | all 8 named `palette-web.test.ts` tests exist and pass (plus 7 reproduction cases and the clean snippet); `handoff-view`, `duel-step-view`, `questionnaire-nav-bar-view`, `viewport-fit` pass |
| Test diff against the base | pass | the 3 view tests changed one assertion each, old class to new class, no loosening; no deleted test, no new skip |
| Architecture contracts | pass | no architecture test config in the diff |
| Component Overview | pass | all 20 components, 8 pages and the 4 test files are in the diff; no old class, hex or bare `input`/`textarea` class left (own grep); `bg-plum-gradient` appears once, on the consultancy section |
| Live evidence | n/a | no live check in the spec |

### Criteria
- ✓ 1 Buttons `btn btn-action` (palette-web, handoff-view; browser: background rgb(204, 15, 132), white text, hover rgb(168, 11, 107) = action-hover)
- ✓ 2 Roles only, no old class or hex (palette-web, duel-step-view, questionnaire-nav-bar-view; browser: ink headings rgb(28, 19, 44), muted text rgb(111, 103, 126), blush borders rgb(243, 219, 239), decoration bullets rgb(238, 22, 155))
- ✓ 3 Fields `diag-input` (palette-web; browser: border muted, placeholder muted, focused border action)
- ✓ 4 Plum gradient once, on the consultancy block (palette-web; browser: `linear-gradient(135deg, rgb(113, 24, 79) 0%, rgb(76, 18, 54) 50%, rgb(32, 11, 24) 100%)`, white text, the only element on the page with a background image)
- ✓ 5 Errors stay red (palette-web; browser: rgb(220, 38, 38) on registration and deletion forms)
- ✓ 6 No sideways scroll at 360 px; sizes unchanged (viewport-fit; browser scrollWidth equals clientWidth on every page and quiz step reached; the 147 changed lines of app and components, with color tokens replaced by a placeholder, are identical old against new except a comment and `accent-accent` to `accent-action` on the consent checkbox)
- ✓ 7 Site keeps its tokens (palette-web; browser: home `btn-accent` rgb(147, 125, 173))
- ✓ X1 Theme resolves every role used (palette-web "every role class used ... exists in the Tailwind theme")
- ✓ X2 Palette values reach the screens (browser computed styles equal the values of `lib/diagnostico/palette.js`: action, action-hover, ink, muted, soft, blush, plum ring, gradient stops)

### Application run
Dev server on port 3002 (first run default env; second run with throwaway `TESTER_ACCESS_SECRET` and `TESTER_ACCESS_EMAILS` on the command line, no `.env.local` read), local Supabase, 360 x 640. Both servers stopped by PID afterwards.
- Step 1 (criteria 2, 6): ok. h1 ink, text muted, button action with white text, no sideways scroll.
- Step 2 (1, 3, 5): ok with a difference from the script: error text is red, but invalid fields do not get a red border (muted, or action when focused). The base code never had one either (`RegistrationForm.tsx` on master), so this is a script mismatch, not a regression.
- Step 3 (1): ok. Hover background rgb(168, 11, 107).
- Step 4 (3): ok. Focused field border rgb(204, 15, 132).
- Step 5 (2, 6): ok. First question: segments `bg-soft`, current segment `ring-plum`, no sideways scroll. Finished and filled segment colors were not read: the run answered the quiz in a loop.
- Step 6 (2): ok. Unselected card: blush border, muted text. Keyboard focus: 2px action ring. Selected card: 2px action border, blush fill, ink text (read during the transition, within 1 unit of the final value).
- Steps 7 and 8 (duel and chapter screens): reached and crossed in the loop with no sideways scroll; their computed colors were not read. Covered by `duel-step-view.test.ts` and the markup guards only.
- Step 9 (1, 2, 6): ok. Thank-you page: heading ink, button action/white, card blush border. Checkout summary: bullets decoration, blush card. The Pix state was not reached (test checkout skips it).
- Step 10 (4, 1, cross-feature): ok. Reached the result with the tester link and the test checkout. Gradient as above, bullets and hovered Instagram link blush rgb(243, 219, 239), WhatsApp button action/white, kicker texts action, bottom bar border blush, no sideways scroll. The style tile was not found among `bg-action` elements (not investigated).
- Step 11 (2, 5): ok. Privacy and deletion pages: headings ink, body muted, link action, button action/white; empty deletion form shows a red error.
- Step 12 (7): ok. Home `btn-accent` rgb(147, 125, 173). The `Nav` `.active` link was not on the page at read time.
- Step 13 (6): not run as written (no baseline on the earlier commit). Replaced by the diff check under criterion 6.
- Step 14 (2): ok. Expired result link: heading ink, button action/white.
- Extra check by the evaluator: a scratch component with `className="text-accent"` made `palette-web.test.ts` fail naming `components/Diagnostico/ZzScratch.tsx: text-accent`; the file was removed and the tree is clean.

### Gates
- money: fired (`app/diagnostico-estilo/checkout/page.tsx`); approved by the owner on 2026-12-18 through the approval record in the feature folder (run 2); the recomputed diff hash of that file against d31a476 is f4bb0b8c8094fed381d3442e040da26a4ebd7ff18019405048b9a76d0ddfb5fe, equal to the recorded one.
- prod-data, schema, adr, dependencies, security, architecture-contract: not fired (no migration, manifest, ADR, secret or auth file in the diff).

### Findings
1. Open note, not fixed (by instruction): `app/globals.css` (RF-01) keeps `body { @apply ... text-secondary }`, so text typed into `diag-input` fields inherits the old secondary color rgb(71, 84, 103) (#475467). Seen in the browser on the three registration fields; `.diag-input` sets no text color. Fix hint: RF-01 follow-up, give `.diag-input` and `.diag-textarea` `text-ink`, or move the body text to `text-ink`/`text-muted`.
2. Minor: the guard does not catch `accent-accent` (the consent checkbox was renamed by hand to `accent-action`). Fix hint: add the `accent-` prefix to the old-class patterns.
3. Minor: `site files keep the site tokens` does not assert the changed-file scope the spec describes (Section 7, criterion 7); it checks only Work.jsx, Nav.jsx and the old CSS classes.
4. Spec script mismatch: step 2 expects a red border on invalid fields; the code never had one.

### Soft-fails
- Step 13 baseline bounding boxes were not recorded (no run on the earlier commit); the class-level diff check is the evidence for unchanged sizes.

### What I did not verify
- Computed colors on the duel and chapter screens, the finished and filled progress segments, and the Pix state of the checkout.
- Integration suite and `test:integration:both` (excluded by the caller; no data change in this feature).
- Contrast pairs themselves (owned and proved by RF-01).
- Pixel-level appearance (screenshots were not compared).
