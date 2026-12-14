# RF-01. Fixed Navigation Bar: Implementation Plan

Spec: docs/sticky-quiz-nav/RF-01-fixed-navigation-bar/spec.md · Complexity: simple · Phases: 2

## Prerequisites

- No other feature must be implemented first (PRD Section 8: RF-01 has no dependencies). The questionnaire versions 1 and 2, `ForwardButton` and the look duels already exist.
- Own branch and worktree, with the `APP_PORT` and `CLAUDE_NAMESPACE` from `.env.local` (global rules). Commit messages in English, one commit per phase.
- The browser script of the spec needs the shared `postgres` database and, for version 1, `makeVersionOneLive`; run it only when no other session runs the integration tests.
- No live check, no key and no provider access are needed.

## Phase 1: The bar and its rule

- **Goal:** `QuestionnaireNavBar` and `showsNavBar` exist and are covered by tests; the page does not use them yet.
- **Covers:** RF-01 criteria 2, 4, 5, 6, 7, 8 (markup) and 10 (rule).
- **Steps:**

1. **questionnaire-state** - Add the `showsNavBar` rule that is false while a chapter badge is open or the transition line is on display, with its unit tests (spec Sections 4 and 5).
2. **QuestionnaireNavBar** - Create the fixed bar component with the white background, top border, 640 px content box, the "Anterior" slot and the forward button as child, and export the height constant and the content clearance class (spec Sections 1 and 4).
3. **Bar view tests** - Add the markup tests for the bar: fixed position on every width, border and background, button order, first question, status messages not inside it (spec Section 7).

- **Done when:** `questionnaire-nav-bar-view.test.ts` and `questionnaire-state.test.ts::"the bar shows only while a question is on display"` pass, and `npm run typecheck` is clean.

## Phase 2: Use the bar in the questionnaire

- **Goal:** the questionnaire shows the bar instead of the old buttons row, on both versions, and the browser script passes.
- **Covers:** RF-01 criteria 1 to 10 (page behavior).
- **Steps:**

4. **Questionnaire** - Replace the buttons row with the bar, rendered after the messages area and only when `showsNavBar` allows it, keep both forward buttons and the "Anterior" guard, and add the provisional bottom space so the last alternative is not hidden (spec Sections 1 and 3).
5. **Existing tests and browser script** - Run the existing questionnaire and forward button tests, the full suite, lint and typecheck, then follow the verification script of the spec on version 2 and on version 1, restoring version 2 afterwards (spec Section 7).

- **Done when:** `forward-button-view.test.ts`, `questionnaire-state.test.ts`, `questionnaire-two-choice-view.test.ts`, `duel-step-view.test.ts` and `npm test` pass, `npm run lint` shows only the 6 known warnings, and steps 1 to 10 of the verification script are reported.
