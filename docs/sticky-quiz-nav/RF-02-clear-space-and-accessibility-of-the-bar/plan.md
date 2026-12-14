# RF-02. Clear Space and Accessibility of the Bar: Implementation Plan

Spec: docs/sticky-quiz-nav/RF-02-clear-space-and-accessibility-of-the-bar/spec.md · Complexity: trivial · Phases: 2

## Prerequisites

- RF-01 (Fixed Navigation Bar) must be `success` in `docs/sticky-quiz-nav/STATUS.md`: this feature changes the files RF-01 creates and consumes its height and clearance constants.
- Own branch and worktree, with the `APP_PORT` and `CLAUDE_NAMESPACE` from `.env.local`. Commit messages in English, one commit per phase.
- The browser script needs the shared `postgres` database; run it only when no other session runs the integration tests.
- No live check, no key and no provider access are needed.

## Phase 1: Space, safe area and name

- **Goal:** the bar has the safe area and its name, the page leaves the right free space, and the diagnosis pages ask for the full screen.
- **Covers:** RF-02 criteria 1, 2, 3, 5, 7 and the cross-feature criterion with RF-01.
- **Steps:**

1. **QuestionnaireNavBar** - Make the bar a named navigation landmark, add the bottom safe area to its padding, and export the clearance class that equals the bar height plus 16 px plus the safe area (spec Sections 1 and 3).
2. **Questionnaire** - Replace RF-01's provisional bottom space with the clearance class while the bar is shown, and keep the order of content, messages and bar in the page (spec Section 4).
3. **Diagnosis layout** - Export the viewport setting that asks for the full screen so the safe area has a value on iPhones (spec Section 5).

- **Done when:** `questionnaire-nav-bar-view.test.ts` (clearance, safe area, name, animation, page order, 48 px tests and the hand-off test with RF-01) and `viewport-fit.test.ts` pass.

## Phase 2: Scroll margins and browser check

- **Goal:** focused cards and the title are never left behind the bar, and the browser script passes.
- **Covers:** RF-02 criteria 3, 4, 6 and 7 (page behavior).
- **Steps:**

4. **Questionnaire** - Add the scroll margin to the alternative cards and the question title so a focused item scrolls clear of the bar, then run the full suite, lint and typecheck, and follow the verification script of the spec (spec Sections 3 and 7).

- **Done when:** `"keeps the focused card and the title clear of the bar"` passes, `npm test` is green, `npm run lint` shows only the 6 known warnings, and steps 1 to 7 of the verification script are reported (with the safe area marked "not verified on a device" if no emulation was used).
