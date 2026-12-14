# Evaluation: RF-01 Fixed Navigation Bar

## Cycle 1 of 4: needs human
Date: 2026-12-14
Commit evaluated: e36e292, branch feat/sticky-quiz-nav-rf-01, base 5320ccf
Judging: deterministic only (spec complexity simple, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` only the known warnings; `npm test`: 75 files passed, 552 passed, 1 skipped |
| Named tests exist and ran | pass | the 9 view tests, `the bar shows only while a question is on display` and `forward-button-view.test.ts` ran in `npm test` |
| Test diff against the base | pass | only additions; no test deleted, loosened or skipped |
| Architecture contracts | pass | config not touched |
| Component Overview | pass | QuestionnaireNavBar.tsx, Questionnaire.tsx, questionnaire-state.ts (`showsNavBar`) and both test files exist; bar rendered after the last `</motion.div>` |
| Live evidence | n/a | spec has no live check |

### Criteria
- — 1. Forward button visible on all 15 questions at 360 x 640 (unknown: browser script steps 1 to 3 not run; markup test `is fixed to the bottom edge of the screen on every width` passes)
- — 2. Bar keeps the bottom edge while scrolling (unknown: script step 4 not run)
- — 3. Bar does not move between questions (unknown: script step 5 not run)
- ✓ 4. First question shows only "Próxima" (`shows only the forward button on the first question` passed)
- ✓ 5. "Anterior" left, "Próxima" right (`shows Anterior on the left and the forward button on the right after the first question` passed)
- ✓ 6. 1280 px: fixed, buttons inside 640 px (`limits the buttons to the 640 px content width` and `is fixed ...` passed; pixel geometry not measured in a browser)
- — 7. Version 2 "Salvando…" in the bar (unknown: script step 7 not run; markup tests and `forward-button-view.test.ts` pass)
- — 8. Messages stay above the bar (unknown: script step 8 not run; `does not contain the status messages` passes)
- — 9. Look duel reachable with the bar visible (unknown: script step 9 not run)
- ✓ 10. No bar on badge, transition line or hand-off (`the bar shows only while a question is on display` passed; hand-off follows from the early return in code)

### Application run
- Verification script, steps 1 to 10: blocked. The Docker daemon is not running, so the local Supabase and the registered attempt the questionnaire needs cannot be brought up.

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired (the feature's gate approval record, run 1, commit e36e292, says `not fired` for all; the diff paths agree: no payment path, migration, manifest, ADR or architecture config)

### Findings
1. Spec and code disagree on the bar height: the spec says 72 px and `NAV_BAR_HEIGHT_PX` = 72; the code has 81 (1 px border + 16 + 48 + 16) and a 97 px clearance. The code is arithmetically right (16+48+16 is already 80), so the spec is wrong. Test `is 81 px tall` encodes it. Browser step 1 ("72 px tall") would differ. Fix hint: correct the spec and RF-02 to 81 px. Spec decision, not a code defect.
2. The `backDisabled` prop of the spec's API contract was dropped; the component has no such prop. Harmless (the spec calls it reserved).

### Soft-fails
- Browser verification script (all 10 steps, both questionnaire versions): not run because Docker and the local Supabase are down. Blocks `success`.

### What I did not verify
- Real geometry and scrolling in a browser at 360 x 640 and 1280 x 800, the 0 px movement between questions, the "Salvando…" width, the failure messages, the look duel, and whether the 500 ms bar removal looks like a flicker.
- Questionnaire version 1 in a browser.
