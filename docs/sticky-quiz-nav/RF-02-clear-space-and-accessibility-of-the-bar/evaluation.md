# Evaluation: RF-02 Clear Space and Accessibility of the Bar

## Cycle 2 of 4: success
Date: 2026-12-14
Commit evaluated: cdacfe8 (code identical to d56a2b0; later commits touch only docs), branch feat/sticky-quiz-nav-rf-02, base bc1252c
Judging: deterministic only (spec complexity trivial, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` only the known warnings; `npm test`: 76 files passed, 563 passed, 1 skipped |
| Named tests exist and ran | pass | the full run includes `questionnaire-nav-bar-view.test.ts` and `viewport-fit.test.ts`, all passed (the new footer test too) |
| Test diff against the base | pass | no test deleted or skipped; the one changed assertion (`py-4` to `pt-4` plus safe-area padding) follows the markup change |
| Architecture contracts | pass | config not touched |
| Component Overview | pass | 3 source files and 2 test files exist and match their roles |
| Live evidence | n/a | spec has no live check |

### Criteria
- ✓ 1. 97 px free at the bottom, also below the footer (unit tests; script step 1 at 360 x 640, safe area 0: footer bottom y 543, bar top y 559, so the copyright line is 16 px above the bar; at 480 high: 383 against 399; with a 34 px safe area at 640 high: 509 against 525; privacy link about 494 px above the bar; last alternative about 818 px above the bar, 766 px on duels)
- ✓ 2. Safe area, viewport-fit cover (viewport tag `width=device-width, initial-scale=1, viewport-fit=cover`; with a 34 px safe area override the bar grew 81 to 115 px, bottom padding 50 px, white background to the bottom edge, buttons end 16 px above it; section padding 131 px)
- ✓ 3. Bar after the alternatives, buttons 48 px (script step 3 on question 3: Tab from the last alternative went to "Anterior" then "Próxima", both 48 px tall with the browser focus ring inside the bar; Shift+Tab back left the card 192 px above the bar)
- ✓ 4. Title visible when focused (questions 2 to 15 at 360 x 640 with the title focused and above the bar every time; at a window height of 480, with and without the safe area, questions 2 to 6 the same; scroll margin 131 px)
- ✓ 5. Bar named, no aria-live in it (one navigation landmark "Navegação do questionário" holding only "Próxima" on question 1; offline message and "Tentar novamente" outside it, 0 live areas inside)
- ✓ 6. Bar follows the visible area (mobile emulation, heights 640, 560, 640: bar bottom equal to the inner height, position fixed)
- ✓ 7. No animation (reduced motion on, 20 ms sampling through an answer, a question change and the saving state: one single state `559|81|1|0s|none|none`; no running animation)
- ✓ Hand-off RF-01 to RF-02 (unit test passed; section padding 97 px, 131 px with 34 px)

### Application run
- Dev server on port 3001 (already running, not started by this session); headless Chromium through Playwright at 360 x 640, 360 x 480 and 360 x 640 mobile emulation; questionnaire version 2 only (as the owner allowed). 7 registrations through the public route; the 7 throwaway customers (`rf02-...@example.com`) and their attempts and answers were deleted afterwards (0 left). Published version stayed 2.
- Script steps 1 to 7: ok. The cycle 1 finding (footer under the bar) is fixed.
- Observation: no question has 5 alternatives; 4 alternatives and duels were used.
- Observation: question 1 at height 480 shows the title partly behind the bar until the customer scrolls, because question 1 does not take the focus. Not a spec requirement.

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired. `gate-approval.md` run 2 (judged commit 8bd8816) says `not fired` for all; the commits after it touch only docs.

### Findings
- none

### Soft-fails
- none

### What I did not verify
- A real iPhone or in-app browser: the home indicator and the address bar hiding were checked only through Chrome DevTools emulation.
- Questionnaire version 1 (the owner allowed version 2 only).
- A screen reader reading the landmark (the accessibility tree was read).
- The on-screen keyboard (no field exists).

## Cycle 1 of 4: failed evaluation
Date: 2026-12-14
Commit evaluated: 9651eb4 (code identical to 52f7f54; the later commits touch only docs), branch feat/sticky-quiz-nav-rf-02, base bc1252c
Judging: deterministic only (spec complexity trivial, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` only the known warnings; `npm test`: 76 files passed, 562 passed, 1 skipped |
| Named tests exist and ran | pass | all 11 new tests of `questionnaire-nav-bar-view.test.ts` and `viewport-fit.test.ts` ran (19 passed in the targeted run, verbose list checked) |
| Test diff against the base | pass | no test deleted or skipped; one assertion changed (`py-4` to `pt-4` plus the safe-area padding) and it follows the markup change, not a loosening |
| Architecture contracts | pass | config not touched |
| Component Overview | pass | the 3 source files and the 2 test files exist and match their roles |
| Live evidence | n/a | spec has no live check |

### Criteria
- ✗ 1. 97 px free at the bottom (unit test passes, but script step 1 differs: at the end of the page the footer copyright line is behind the bar; see Findings 1)
- ✓ 2. Safe area in the bar and the free space, viewport-fit cover (unit tests; script step 2: viewport tag `width=device-width, initial-scale=1, viewport-fit=cover`; with a 34 px bottom safe area set through Chrome DevTools, the bar grew from 81 to 115 px, its white background reached the screen bottom, the buttons ended 16 px above the indicator area, the section padding became 131 px)
- ✓ 3. Bar after the alternatives, buttons 48 px (unit tests; script step 3 on question 3: focus went from the last alternative to "Anterior" then "Próxima", both 48 px tall with the browser focus ring (`auto`) inside the bar and the screen; Shift+Tab back scrolled the card 177 px above the bar)
- ✓ 4. Title visible when focused (script step 4: on questions 2 to 15 at 360 x 640 the title had the focus and ended above the bar every time; at a window height of 480 (opened at that height, with and without a 34 px safe area) questions 2 to 6 the same; scroll margin 131 px computed)
- ✓ 5. Bar named Navegação do questionário, no aria-live in it (unit tests; script step 5: one navigation landmark with that name holding only the forward button on question 1; the offline message "Sem conexão..." and "Tentar novamente" are in the page, outside the landmark, 0 live areas in it)
- ✓ 6. Bar follows the visible area (script step 6, mobile emulation: heights 640, 560, 640 gave bar bottom equal to the inner height each time, position `fixed`)
- ✓ 7. No animation in the bar (unit test; script step 7 with reduced motion on: 20 ms sampling through an answer, a question change and the saving state gave one single state, `y 559, h 81, opacity 1, transition 0s, animation none`; no running animation)
- ✓ Hand-off RF-01 to RF-02 (unit test `the free space at the bottom equals the height of the real bar plus 16 px` passed; script: section bottom padding 97 px without safe area, 131 px with 34 px)

### Application run
- Dev server on the port of `.env.local` (3001), started by this session and stopped afterwards; headless Chromium through Playwright at 360 x 640, 360 x 480 and 360 x 640 mobile emulation; questionnaire version 2 only (as the owner allowed). Attempts created through the public registration route (no key read); the 9 throwaway customers (`rf02-...@example.com`) and their attempts were deleted from the local database afterwards.
- Script step 1 (criterion 1): differs. Section bottom is far above the bar at the end of the page (the free space exists), but the layout footer follows the section and its last block is under the bar: at 360 x 640 the "© 2024 Millena Barreto..." line has its bottom at y 592 and the bar top is y 559 (about 33 px of the line, and the footer's 81 px bottom area, hidden); at 480 high the same (432 against 399). Screenshot: session scratchpad `shots2/end-h640-s0.png`.
- Script step 1 gap of the last alternative: not directly measurable at the end of the page, because the footer sits between the last alternative and the bottom of the document (at the end the last alternative is about 440 px above the bar). Questions have at most 4 alternatives (duels 2); no question has 5.
- Script steps 2 to 7: ok, as detailed under Criteria.
- Extra check by the evaluator: question 1 at a window height of 480: on first load the title (y 426 to 487) is partly behind the bar (top 399) until the customer scrolls, because question 1 does not take the focus. Not a spec requirement; not a failure.

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired. `gate-approval.md` (commit 9651eb4, run 1, commit judged 79af5e7) says `not fired` for all; `git diff --name-only bc1252c..HEAD` lists no payment path, migration, manifest, ADR or architecture config.

### Findings
1. Script step 1 differs: the page footer (copyright line) cannot be scrolled above the bar. The spec expects "the privacy link and footer can also be scrolled above the bar". The privacy link is fine (363 px above the bar); the footer's last 81 px are under the bar at the end of the page, so the copyright text is cut (see the screenshot). Cause: the free space is applied to the questionnaire `section` only, while the footer is rendered after it by `app/diagnostico-estilo/layout.tsx`. Fix hint: reserve the same space (`NAV_BAR_CLEARANCE_CLASS`) below the footer while the bar shows, or change the spec to say the footer is out of scope (a spec decision for the owner).
2. Observation: the unit test for criterion 1 cannot see this, because it only checks the class string and the numbers.
3. Observation: no question has 5 alternatives in version 2, so the "5 alternatives" example of the PRD criterion cannot be reproduced; 4 alternatives and the duels were used.
4. Observation: on the offline state two elements match the live selector (`aria-live` container and its `role=alert`) with the same text; both are in the page content, none in the bar, so the bar adds no duplicate.

### Soft-fails
- none

### What I did not verify
- A real iPhone or in-app browser: the home indicator and the address bar hiding were checked only through Chrome DevTools emulation (safe area override, viewport height change).
- Questionnaire version 1 (the owner allowed version 2 only).
- A screen reader reading the landmark (the accessibility tree was read, not a reader).
- The on-screen keyboard (no field exists).
