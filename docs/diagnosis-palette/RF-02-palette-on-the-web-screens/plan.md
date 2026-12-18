# RF-02. Palette on the Web Screens: Implementation Plan

Spec: docs/diagnosis-palette/RF-02-palette-on-the-web-screens/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- RF-01 is implemented and merged: the palette file, the Tailwind roles and `bg-plum-gradient`, the classes `.btn-action`, `.diag-input` and `.diag-textarea` in the global stylesheet, and the guard helper. Confirm the real names and signatures of the helper against the spec (Section 1, Consumes) before the guard test is written.
- Work in this feature's own worktree and branch, with its own `APP_PORT` and database name assigned in the dispatch. Local Supabase running, questionnaire version 2 published, for the browser run.
- Project conventions: English code and commit messages, one commit per phase, unit tests with the `vmThreads` pool, `npm run gates` before each commit. Never edit the files RF-01 owns (listed in spec Section 1, Excluded).
- No live check, no key, no provider call, no migration, no dependency.
- Record the baseline browser measurements (spec Section 7, verification script) on the commit before this feature starts.

## Phase 1: Quiz, registration and progress screens

Goal: the registration form and every quiz screen use the palette roles, and their view tests assert the new names.

Covers: RF-02, criteria 1, 2, 3 and 5 for these screens.

Steps:

1. **RegistrationForm** - Apply the mapping table (spec Section 1): ink labels, muted hints, `diag-input` fields, `action` link and the `btn-action` button; keep the red errors.
2. **Questionnaire** - Apply the mapping to the option cards, the selected state, the notices and the forward button, keeping every size class.
3. **DuelStep** - Apply the mapping to the cards, the selected border, the focus ring, the check badge and the photo placeholder.
4. **ChapterScreen, ForwardButton, LoadingLine and QuestionnaireNavBar** - Apply the mapping to the badge, the title and message, the button, the loading track and the bar border with its back button.
5. **LookProgress** - Apply the progress decisions of the spec (finished segment `action`, filled segment `decoration`, unfilled `soft`, current ring `plum`, piece icons `action` and `muted`).
6. **View tests** - Update the assertions of the duel and nav-bar view tests that name an old class (spec Section 4).

Done when: `duel-step-view.test.ts`, `questionnaire-nav-bar-view.test.ts`, `look-progress-view.test.ts`, `chapter-screen-view.test.ts`, `loading-line-view.test.ts`, `forward-button-view.test.ts` and `viewport-fit.test.ts` pass, plus typecheck and lint with no new warning.

## Phase 2: Checkout, result, policy, deletion and pages

Goal: every remaining component and page uses the roles, the consultancy block is the plum gradient, and no old class is left.

Covers: RF-02, criteria 1, 2, 3, 4 and 5 for these screens.

Steps:

7. **Checkout, CheckoutLink and TestCheckout** - Apply the mapping to the buttons, the QR border, the Pix field (`diag-input`) and the texts.
8. **ResultView, ResultGalleryRow and ResultInspiration** - Apply the mapping, switch the consultancy block to the plum gradient with white text, and use `blush` for the bullets and the hovered link on that dark block (spec Section 1).
9. **DeletionConfirm, DeletionRequestForm and ResendLinkForm** - Apply the mapping to the notices, the fields and the buttons.
10. **PrivacyPolicy, PrivacyLink and PreparingRefresh** - Apply the mapping to the headings, the text, the link hover and the button.
11. **Diagnosis pages** - Apply the mapping to the eight pages under the diagnosis route (spec Section 4), including the bullets and the card borders.
12. **Hand-off view test** - Update the hand-off assertion that names the old button class.

Done when: `handoff-view.test.ts`, `result-view-images.test.ts`, `result-view-gallery.test.ts`, `result-view-inspiration.test.ts`, `test-checkout-view.test.ts` and `sales-views-guard.test.ts` pass, plus typecheck and lint; a text search of the two web folders finds none of the old class names.

## Phase 3: Guard test and browser proof

Goal: the palette cannot drift back, and the screens are proved in a real browser against the file's values.

Covers: RF-02, criteria 1 to 7 and the cross-feature criterion with RF-01.

Steps:

13. **palette-web guard test** - Write the guard and mapping tests of the spec (Section 7): old classes, hex, fields, the single gradient, error classes kept, theme resolution of every role used, site files untouched, with the reproduction cases; also show it failing on a temporary old class in a scratch copy of a component, then remove it.
14. **Browser verification** - Run the verification script of the spec (Section 7) at 360 x 640, compare with the baseline boxes, and record the computed values and any state not reachable without a provider.
15. **Full gates** - Run the project's fast gates and the whole unit suite and confirm that nothing outside the web files changed (the diff touches only the files of spec Section 4).

Done when: `palette-web.test.ts` passes and fails on its reproductions, the full unit suite passes, and the browser script steps 1 to 14 are recorded. Live check: not applicable.
