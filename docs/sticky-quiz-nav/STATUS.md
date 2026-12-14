# Feature status

Central state of the sticky navigation bar of the questionnaire (docs/prd/PRD-Sticky-Quiz-Navigation.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 and RF-02 here are the ones of the sticky navigation PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md`, `docs/quiz-loading/STATUS.md`, `docs/tester-access/STATUS.md` or `docs/pdf-gallery/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Fixed Navigation Bar | 1 | none | yes | 2/2 | 10/10 | n/a | success | 2026-12-14 @ c600247 |
| RF-02 | Clear Space and Accessibility of the Bar | 2 | RF-01 | yes | 3/3 | 8/8 | n/a | implemented | 2026-12-14 @ d56a2b0 |

## Criteria

### RF-01. Fixed Navigation Bar
Last run: 2026-12-14 (verify-feature, commit c600247; browser script run in full on versions 2 and 1)
- ✓ 1. Forward button visible on all 15 questions at 360 x 640 (browser steps 1 to 3, both versions)
- ✓ 2. Bar keeps the bottom edge while scrolling (browser step 4)
- ✓ 3. Bar does not move between questions (browser step 5, dy = 0)
- ✓ 4. First question shows only "Próxima" (browser step 1; questionnaire-nav-bar-view.test.ts::shows only the forward button on the first question)
- ✓ 5. Later questions show "Anterior" left and "Próxima" right (browser; questionnaire-nav-bar-view.test.ts::shows Anterior on the left and the forward button on the right after the first question)
- ✓ 6. 1280 px: bar fixed, buttons inside 640 px (browser step 6; questionnaire-nav-bar-view.test.ts::limits the buttons to the 640 px content width)
- ✓ 7. Version 2 "Salvando…" in the bar, version 1 plain button (browser step 7)
- ✓ 8. Messages stay in the page above the bar (browser step 8; observation: below the fold at the top of the page)
- ✓ 9. Look duel reachable with the bar visible (browser step 9)
- ✓ 10. No bar on badge, transition line or hand-off (browser step 10; questionnaire-state.test.ts::the bar shows only while a question is on display)

### RF-02. Clear Space and Accessibility of the Bar
Last run: 2026-12-14 (implement-feature rework of the cycle 1 finding: footer clearance; verify-feature cycle 1 had run the browser script in full on version 2)
- ✓ 1. 97 px free at the bottom, also below the footer (questionnaire-nav-bar-view.test.ts::leaves the bar height plus 16 px free..., reserves the same space below the footer while the bar is mounted and releases it; browser at 360 x 640: footer bottom y 543, bar top y 559)
- ✓ 2. Safe area in the bar and the free space, viewport-fit cover (unit tests; script step 2 with a 34 px safe area override: bar 115 px, background to the bottom edge)
- ✓ 3. Bar after the alternatives, buttons 48 px (unit tests; script step 3: Tab order Anterior then Próxima, rings inside the screen)
- ✓ 4. Title visible when focused (script step 4 at heights 640 and 480)
- ✓ 5. Bar named Navegação do questionário, no aria-live in it (unit tests; script step 5)
- ✓ 6. Bar follows the visible area (script step 6, heights 640, 560, 640: bar bottom = inner height)
- ✓ 7. No animation in the bar (unit test; script step 7 with reduced motion)
- ✓ Hand-off RF-01 to RF-02 (unit test; section padding 97 px, 131 px with a 34 px safe area)
