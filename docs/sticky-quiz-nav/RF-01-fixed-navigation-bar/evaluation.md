# Evaluation: RF-01 Fixed Navigation Bar

## Cycle 2 of 4: success
Date: 2026-12-14
Commit evaluated: c600247, branch feat/sticky-quiz-nav-rf-01, base 5320ccf
Judging: deterministic only (spec complexity simple, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` only the 6 known warnings; `npm test` run alone: 75 files passed, 552 passed, 1 skipped. (An earlier run, concurrent with lint and typecheck, timed out twice at 5 s in `pdf-gallery-script.test.ts`; that file passes alone and in the clean full run, so it was load, not the feature.) |
| Named tests exist and ran | pass | the view tests of `questionnaire-nav-bar-view.test.ts`, `the bar shows only while a question is on display` and `forward-button-view.test.ts` ran (78 passed in the targeted run) |
| Test diff against the base | pass | only additions; no test deleted, loosened or skipped |
| Architecture contracts | pass | config not touched |
| Component Overview | pass | QuestionnaireNavBar.tsx, Questionnaire.tsx, `showsNavBar` and both test files exist; the bar is rendered after the question block |
| Live evidence | n/a | spec has no live check |

### Criteria
- ✓ 1. Forward button visible on all 15 questions at 360 x 640 (script steps 1 to 3, v2 and v1: every question has the forward button at y 576 to 624 inside a 640 px screen, page at the top; `is fixed to the bottom edge of the screen on every width` passed)
- ✓ 2. Bar keeps the bottom edge while scrolling (script step 4: scroll 0, max, 0 on questions with 4 alternatives and on the duels; bar top 559 and bottom 640 each time)
- ✓ 3. Bar does not move between questions (script step 5: bar at y 559, 81 px tall on question 2 and on question 3, dy = 0, v2 and v1)
- ✓ 4. First question shows only "Próxima" (browser step 1: one disabled button; `shows only the forward button on the first question` passed)
- ✓ 5. "Anterior" left, "Próxima" right (browser, questions 2 to 15: `ANTERIOR, PRÓXIMA`; question 15 `ANTERIOR, CONCLUIR`; unit test passed)
- ✓ 6. 1280 px: fixed, buttons inside 640 px (browser step 6, v2 and v1: bar x 0 to 1280, y 719 to 800, white, 1 px top border rgb(229,229,229); buttons span x 320 to 960, same as the section)
- ✓ 7. Version 2 "Salvando…" in the bar, version 1 plain (browser step 7, sampled every 25 ms: v2 `PRÓXIMA` disabled, `SALVANDO…` disabled, `PRÓXIMA` enabled, all 160 px wide, bar 81 px; v1 `PRÓXIMA` disabled then enabled at 110 px, no "Salvando…")
- ✓ 8. Messages stay in the page above the bar (browser step 8, v2 and v1: "Tentando de novo…" seen, then "Sem conexão…" with "Tentar novamente" after about 5 s; bar text only `PRÓXIMA`, bar 81 px, no retry button inside the bar; after unblocking and tapping "Tentar novamente" the forward button enabled)
- ✓ 9. Look duel reachable with the bar visible (browser step 9, questions 5, 10 and 15 on v2: at max scroll both images end above the bar top (559); bar rect unchanged at every scroll position)
- ✓ 10. No bar on badge, transition line or hand-off (browser step 10, v2: no bar during the chapter screens after questions 5, 10 and 15 (about 2020 ms) and during the 520 ms transition line; bar back with the next question; no bar on the hand-off after "Concluir" (v2 stayed on the loading hand-off with 0 bars, v1 reached /diagnostico-estilo/concluido with 0 bars); `the bar shows only while a question is on display` passed)

### Application run
- Dev server on the port of `.env.local` (3001), headless Chromium through Playwright, throwaway attempts created with the service role and a signed cookie (no secret printed).
- Questionnaire version 2 at 360 x 640 (steps 1 to 5 and 7 to 10, all 15 questions) and 1280 x 800 (step 6): all `ok`.
- Questionnaire version 1 (same logic as `makeVersionOneLive`; version 2 restored afterwards and confirmed as the only published version) at 360 x 640 and 1280 x 800: all `ok`. Version 1 has no chapter screens, duels or transition line, so those parts of steps 9 and 10 apply to version 2 only.
- Screenshots (session scratchpad, not committed): shots/v2-q1-initial.png, v2-q1-offline.png, v2-q5-duel-bottom.png, v2-1280-q2.png and the v1 equivalents.
- The throwaway customers and attempts were deleted afterwards; the dev server was stopped.

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired. The gate approval record of this feature (run 1, commit e36e292) says `not fired` for all; `git diff --name-only e36e292..HEAD` touches only docs (PRD, specs, status, evaluation, the record itself), so no gate path changed since.

### Findings
1. Cycle 1 finding 1 (bar height) is resolved: the spec now says 81 px and the measured bar is 81 px tall with its bottom edge at 640 px.
2. Observation, not a failure: the failure messages ("Tentando de novo…", "Sem conexão…" with "Tentar novamente") sit in the page above the bar, as the spec says. At 360 x 640 with the page at the top they are below the fold (about y 930 to 1016 on a 640 px screen), so the customer has to scroll to see them while the forward button stays disabled. The old buttons were also after these messages, so this is not a regression; RF-02 or the owner may want the messages brought into view.
3. Observation: on version 2 the bar disappears for about 520 ms between questions (transition line), as the spec's assumption says (bar count 1, 0, 1 measured). Whether it looks like a flicker to a person was not judged. Version 1 has no transition line and the bar never disappears.
4. The `backDisabled` prop of the spec's API contract was not implemented (the spec calls it reserved). Harmless.

### Soft-fails
- none

### What I did not verify
- Real devices and in-app browsers (desktop headless Chromium at the right window size, no touch emulation).
- Whether the 520 ms bar removal looks like a flicker to a person (only measured).
- The bottom clearance, safe area, focus order and screen reader name (RF-02).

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
