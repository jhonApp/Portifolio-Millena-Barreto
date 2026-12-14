# Feature status

Central state of the sticky navigation bar of the questionnaire (docs/prd/PRD-Sticky-Quiz-Navigation.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 and RF-02 here are the ones of the sticky navigation PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md`, `docs/tester-access/STATUS.md` or `docs/pdf-gallery/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Fixed Navigation Bar | 1 | none | yes | 2/2 | 3/10 | n/a | needs human | 2026-12-14 @ e36e292 |
| RF-02 | Clear Space and Accessibility of the Bar | 2 | RF-01 | yes | 0/2 | 0/8 | n/a | spec ready | none |

## Criteria

### RF-01. Fixed Navigation Bar
Last run: 2026-12-14 (verify-feature, commit e36e292; browser script not run, Docker and local Supabase were down)
- — 1. Forward button visible on all 15 questions at 360 x 640 (browser script steps 1 to 3 not run; fixed-position markup test passes)
- — 2. Bar keeps the bottom edge while scrolling (browser script step 4 not run; `has the white background and the top border of the result bar` passes)
- — 3. Bar does not move between questions (browser script step 5 not run; `is rendered after the question block, not inside it` passes)
- ✓ 4. First question shows only "Próxima" (questionnaire-nav-bar-view.test.ts::shows only the forward button on the first question)
- ✓ 5. Later questions show "Anterior" left and "Próxima" right (questionnaire-nav-bar-view.test.ts::shows Anterior on the left and the forward button on the right after the first question)
- ✓ 6. 1280 px: bar fixed, buttons inside 640 px (questionnaire-nav-bar-view.test.ts::limits the buttons to the 640 px content width, is fixed to the bottom edge of the screen on every width)
- — 7. Version 2 "Salvando…" in the bar (markup tests and forward-button-view.test.ts pass; browser step 7 not run)
- — 8. Messages stay in the page above the bar (markup test `does not contain the status messages` passes; browser step 8 not run)
- — 9. Look duel reachable with the bar visible (browser step 9 not run)
- ✓ 10. No bar on badge, transition line or hand-off (questionnaire-state.test.ts::the bar shows only while a question is on display)
