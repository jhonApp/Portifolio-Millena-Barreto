# RF-01. Fixed Navigation Bar: Technical Specification

PRD: docs/prd/PRD-Sticky-Quiz-Navigation.md · Scope covered: whole feature (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** the "Anterior" and forward ("Próxima" or "Concluir") buttons of the questionnaire move out of the page flow into a bar fixed to the bottom of the screen, on every screen size. A new component, `QuestionnaireNavBar`, owns the bar markup (position, background, border, 640 px content width, 81 px height). `Questionnaire.tsx` renders it as a sibling of the animated question block, with the same two buttons it renders today. A small pure function in `questionnaire-state.ts` says when the bar is on screen.

**Why:** the buttons follow the content, so on a 360 px by 640 px phone a question with five alternatives or a look duel pushes them below the fold and they move between questions (PRD Section 2). A fixed bar puts the next action in one place. The result page already uses the technique (`ResultView.tsx` line 218), so the design language is known. The question block is a framer-motion `motion.div` (it has a `transform`), and a transformed ancestor would turn `fixed` into "relative to the ancestor", so the bar must stay outside it; today the buttons already are siblings of that block.

**Scope:**

**Included:**
- Core functionality: the bar and its placement (PRD RF-01 Capabilities).
- Output contract (Provides): the bar area, with its height (81 px) and its bottom clearance. It is exported as constants and a class string in `components/Diagnostico/QuestionnaireNavBar.tsx` (`NAV_BAR_HEIGHT_PX`, `NAV_BAR_CLEARANCE_CLASS`) and read by RF-02, which reserves the free space at the bottom of the page. RF-01 itself reserves a provisional space with the same constants, so the last alternative is not hidden between the two phases (inferred; RF-02 then owns the safe-area part and the tests of the clearance).
- The messages "Tentando de novo…", "Sem conexão…" with "Tentar novamente", and the rejection message stay in the page content, above the bar, in the existing `aria-live` area.
- Input contract (Consumes): none from another feature. It relies on the existing questionnaire (versions 1 and 2, `ForwardButton`, the look duels), which is already implemented.

**Deferred:** nothing.

**Excluded:** the safe-area handling, the focus order checks, the scroll margin and the screen reader name (RF-02); any change to what the buttons do, their texts, order or enabled rules; the chapter badge screen, the registration, completion, checkout and result pages; a progress indicator or price in the bar; hiding the bar while scrolling.

**Requirements / Business Rules** (PRD RF-01 Capabilities):
- The bar spans the full width, is fixed with its bottom edge on the bottom edge of the visible screen, has `bg-white` and a 1 px top border `border-neutral-200`. The buttons are inside a box limited to the 640 px content width of the questionnaire, centered.
- The same behavior on every width: no breakpoint puts the buttons back at the end of the content (no `xl:static`, unlike the result bar).
- Height 81 px (inferred): 16 px of padding above and below the 48 px buttons (`.btn` is `h-12`), plus the 1 px top border. The PRD first said 72 px, which does not add up (16 + 48 + 16 = 80); corrected with the owner on 2026-12-14.
- "Anterior" on the left, the forward button on the right. On the first question there is no "Anterior" and the forward button stays on the right (`justify-between` with an empty `<span />`, as today).
- Every button behavior is unchanged: the forward button is disabled until the question is answered and while a save is in flight (`forwardDisabled`); on version 2 `ForwardButton` shows "Salvando…" with its spinner at a fixed width; version 1 keeps the plain button; "Anterior" is blocked while `transitionLock.current` is set.
- Only existing design tokens: no new font or color.
- The bar is not part of the animated question block, so the 300 ms slide does not move it.
- The bar is on screen only while a question is shown. It is removed on the chapter badge screen, on the 500 ms transition line and on the hand-off screens, and comes back with the next question (inferred, PRD criterion 10).

**Requirements / UX Flows** (PRD RF-01 Experience):
1. The customer opens a question: the alternatives are in the page and the bar is at the bottom with the forward button disabled (and "Anterior" if it is not the first question).
2. The customer taps an alternative: the forward button becomes enabled (on version 2 it shows "Salvando…" until the answer is saved) and the customer taps it without scrolling.
3. The next question slides in; the bar does not move and the forward button is tapped in the same place.
4. On a long question the page scrolls under the bar.

**Error Handling:** unchanged. The failure messages (retry, offline with "Tentar novamente", rejected) stay in the `aria-live` area in the page above the bar. They are not moved into the bar so the bar keeps one height (PRD, inferred). Nothing new is logged.

## 2. Architecture Impact

**Affected components:**
- `components/Diagnostico/QuestionnaireNavBar.tsx` (new)
- `components/Diagnostico/Questionnaire.tsx` (modified)
- `lib/diagnostico/questionnaire-state.ts` (modified)
- Tests: `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts` (new), `tests/unit/diagnostico/questionnaire-state.test.ts` (modified)

```mermaid
flowchart LR
    User["Customer"] --> Q["Questionnaire.tsx"]
    Q --> Block["motion.div (question block, animated)"]
    Q --> Bar["QuestionnaireNavBar (fixed)"]
    Bar --> Back["Anterior button"]
    Bar --> Fwd["ForwardButton or plain forward button"]
    Q -->|"showsNavBar"| State["lib/diagnostico/questionnaire-state.ts"]
    Bar -.->|"height and clearance (RF-02)"| Space["Free space at the bottom of the page"]
```

**Patterns followed:**
- A fixed bar outside the animated block: `components/Diagnostico/ResultView.tsx` (line 218 and its comment).
- Pure rules in `lib/diagnostico/questionnaire-state.ts`, tested in `questionnaire-state.test.ts` (`canAdvance`, `chapterToShow`, `usesTransitionLine`).
- View tests with `renderToStaticMarkup` and `createElement`: `tests/unit/diagnostico/forward-button-view.test.ts`.
- Design tokens only (`border-neutral-200`, `bg-white`, `btn`, `btn-accent`): `app/globals.css`, `ResultView.tsx`.
- Vitest `vmThreads` pool only (`vitest.config.mts`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where the bar markup lives | A new component `QuestionnaireNavBar` that takes the back button state and the forward button as children | Keep the markup inline in `Questionnaire.tsx` | One more file, but the markup can be tested alone and RF-02 reads its constants from one place |
| When the bar is shown | A pure function `showsNavBar` in `questionnaire-state.ts`, true only while a question is on display | An inline condition in the JSX | Same rule, but a named test proves criterion 10 without a browser |
| Fixed technique | `position: fixed` with `inset-x-0 bottom-0` (as the result bar) | `position: sticky` at the end of the section | `fixed` follows the visible screen as the browser bar hides and stays put when the section is shorter than the screen; `sticky` would not stay at the bottom of a short page |
| Width of the buttons box | `mx-auto max-w-[688px] px-6` (640 px of content plus the 24 px side padding of the site shell) | A full-width box | The buttons line up with the questionnaire on every width, as the PRD asks |
| Messages | Stay in the page, above the bar | Move them into the bar | The bar keeps one height; a long message in an 81 px bar would grow it |

**Assumptions** (all `(inferred)` unless stated; the Auto-Accept policy of batch mode took the recommended answer for every open question, and no PRD option was left unchosen):
- (inferred) `z-40` is enough above the page content; nothing else in the diagnosis shell is fixed or sticky (no match for `fixed` in `components` and `app` besides `ResultView.tsx`).
- (inferred) The transition line (`transitioning`) removes the bar for about 500 ms, as PRD criterion 10 says, so the bar is absent for that time even though the old buttons stayed (disabled) there. This is a visible change: the bar disappears and returns, which can look like a flicker on version 2. The browser check reports it; if it looks wrong the owner decides whether the bar stays during the line (it then needs the PRD to change). `disabled={transitioning}` on "Anterior" becomes always false and is removed; the `transitionLock` guard stays.
- (inferred) A provisional bottom space on the section (bar height plus 16 px) is added here so the app is usable if RF-01 ships before RF-02. RF-02 replaces it with the safe-area-aware value.
- (inferred) 81 px, 16 px of padding and 16 px of clearance come from the PRD marked inferred; nothing in the code fixes them.
- (inferred) Tailwind arbitrary values (`max-w-[688px]`) are accepted by the project's Tailwind version: the code already uses `max-w-[640px]` and `min-h-[56px]`.

**Traceability:** PRD Section 6 RF-01 Capabilities shaped Section 1 (rules) and Section 4; Experience shaped the UX flows and the verification script; Section 9 RF-01 criteria shaped Section 7. PRD Provides (the bar area) shaped the exported constants.

## 4. Component Overview

**Frontend**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `components/Diagnostico/QuestionnaireNavBar.tsx` | New | The fixed bar | Render the `fixed inset-x-0 bottom-0` wrapper with the white background and top border, the 688 px box, "Anterior" (or an empty `<span />` on the first question) and the forward button passed as `children`; export `NAV_BAR_HEIGHT_PX` (81) and `NAV_BAR_CLEARANCE_CLASS` (bottom space of the content) |
| `components/Diagnostico/Questionnaire.tsx` | Modified | Use the bar | Replace the `mt-6 flex ...` buttons row with `QuestionnaireNavBar` rendered after the messages area, only when `showsNavBar` is true; keep `ForwardButton` and the version 1 button as they are; drop `disabled={transitioning}` from "Anterior"; add the provisional bottom space to the section |

**Rules**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/questionnaire-state.ts` | Modified | Say when the bar is on screen | Add `showsNavBar({ chapterOpen, transitioning })`: false while a chapter badge is open or the transition line is shown; the hand-off screens return before the bar is reached, so they need no input |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts` | New | Markup of the bar | Fixed position classes, border and background, 688 px box, order and presence of the buttons, the forward button as child |
| `tests/unit/diagnostico/questionnaire-state.test.ts` | Modified | Rule for the bar | `showsNavBar` cases |

## 5. API Contracts

Not applicable: no endpoint, command or event is added or changed. The only public shapes are the component props and the function signature:

```ts
export default function QuestionnaireNavBar(props: {
  showBack: boolean;      // false on the first question
  onBack: () => void;
  backDisabled?: boolean; // reserved; "Anterior" is guarded by transitionLock in the page
  children: ReactNode;    // the forward button (ForwardButton or the plain button)
}): JSX.Element;
export const NAV_BAR_HEIGHT_PX = 81;
export function showsNavBar(state: { chapterOpen: number | null; transitioning: boolean }): boolean;
```

## 6. Data Model

Not applicable: no table, column or migration.

## 7. Testing Strategy

Proof: every criterion is `fake` (unit tests on markup and rules) plus the browser script for geometry, which `verify-feature` follows. There is no `live` proof.

**Acceptance tests** (PRD Section 9, RF-01; numbered in the order of the PRD)

| # | Criterion | Proof | Test file and test name |
|---|---|---|---|
| 1 | On a 360 by 640 screen, every question of both versions shows the forward button fully visible with the page at the top | fake + browser | Verification script steps 2 and 3; `questionnaire-nav-bar-view.test.ts`: `"is fixed to the bottom edge of the screen on every width"` (no `static` class, no breakpoint override) |
| 2 | On a question taller than the screen, the bar keeps its bottom edge on the bottom of the visible screen | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"has the white background and the top border of the result bar"`; script step 4 |
| 3 | From question 2 to 3 the bar is at the same position and the button is tapped in the same place | browser | Script step 5 (0 px of vertical movement); the bar is not inside the animated block, guarded by `"is rendered after the question block, not inside it"` in the same view test file (the test renders `Questionnaire` pieces that exist; if the whole screen cannot be rendered without the router, the order is checked in the source text of `Questionnaire.tsx`) |
| 4 | The first question shows only "Próxima", on the right, and no "Anterior" | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"shows only the forward button on the first question"`; script step 2 |
| 5 | Any question after the first shows "Anterior" on the left and "Próxima" on the right | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"shows Anterior on the left and the forward button on the right after the first question"`; script step 3 |
| 6 | At 1280 px the bar is fixed at the bottom as on the phone, with its buttons inside 640 px | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"limits the buttons to the 640 px content width"`; script step 6 |
| 7 | Version 2: after a tap the bar shows "Salvando…" with the spinner and the same width, then "Próxima" enabled | fake + browser | `forward-button-view.test.ts` (existing, must still pass); `questionnaire-nav-bar-view.test.ts`: `"holds the version 2 forward button without changing it"`; script step 7 |
| 8 | When saving fails, the messages and "Tentar novamente" are in the page above the bar, not in the bar | browser | Script step 8 (request blocked in the browser); `questionnaire-nav-bar-view.test.ts`: `"does not contain the status messages"` |
| 9 | A look duel on a 360 by 640 screen: both images can be reached by scrolling and the bar stays visible | browser | Script step 9 |
| 10 | The badge screen, the transition line and the hand-off screen show no bar, and it is back with the next question | fake + browser | `questionnaire-state.test.ts`: `"the bar shows only while a question is on display"`; script step 10 |

**Cross-feature hand-off tests:** RF-01 consumes nothing from another feature of this initiative. Where RF-01 is the provider (PRD cross-feature criterion on the bar area): "Covered by the hand-off test of RF-02, implemented after this feature" (`questionnaire-nav-bar-view.test.ts` in the RF-02 plan).

**Live checks:** Live check: not applicable. No criterion depends on a model provider, an agent or a paid service; nothing calls AbacatePay or Resend.

**Verification script** (a real browser, the app on the `APP_PORT` of `.env.local`, a registered attempt that reaches the questionnaire; run it on questionnaire version 2 and again on version 1 with `makeVersionOneLive`, restoring version 2 afterwards, and only when no other session runs the integration tests):

1. Window 360 by 640. Open the questionnaire at question 1. Expect: the bar at the bottom edge with only "Próxima" on the right, disabled, no "Anterior". The bar is 81 px tall and its bottom edge is at 640 px. (criteria 1, 4)
2. Tap an alternative. Expect: "Próxima" enabled (on version 2 "Salvando…" first) and fully inside the screen with the page at the top, no scrolling. (criteria 1, 7)
3. Tap "Próxima" and look at question 2. Expect: "Anterior" on the left and "Próxima" on the right. Repeat for all 15 questions; for each, the forward button ("Concluir" on question 15) is fully inside the screen with the page at the top. (criteria 1, 5)
4. On a question with 5 alternatives, scroll the page down and up. Expect: the bar stays with its bottom edge on the screen bottom. (criterion 2)
5. Note the position of the bar on question 2, then go to question 3. Expect: after the slide ends, the bar has not moved (0 px) and the same tap point works. (criterion 3)
6. Window 1280 by 800. Open any question. Expect: the bar at the bottom edge, full width, white with a thin top border; the two buttons sit inside a 640 px box in the center, aligned with the questionnaire. (criterion 6)
7. Version 2: tap an alternative and watch "Próxima". Expect: "Salvando…" with a spinner, the same button width, then "Próxima" enabled. Version 1: a plain "Próxima" with no "Salvando…". (criterion 7)
8. Block the answers request in the browser and tap an alternative. Expect: "Tentando de novo…" in the page above the bar; after the retries, "Sem conexão…" and "Tentar novamente" in the page above the bar; the bar still has only its buttons and the same height. Unblock and tap "Tentar novamente": the forward button enables. (criterion 8)
9. Open a look duel question at 360 by 640. Expect: both images reachable by scrolling and the bar visible all the time. (criterion 9)
10. Reach the end of a chapter (version 2). Expect: while the badge screen shows, there is no bar; the next question brings it back. Tap "Próxima" on a question that uses the transition line: expect no bar during the line and a bar again after. Also reach question 15 and tap "Concluir": no bar on the hand-off screen. Report whether the bar disappearing for 500 ms looks like a flicker. (criterion 10)

**Test data and fixtures:** none for the unit tests (props are plain values). The browser script needs a registered attempt with a cookie, as for the other questionnaire scripts, and the shared `postgres` database; follow the CLAUDE.md note on integration runs.

**Commands:** `npx vitest run --config vitest.config.mts tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts tests/unit/diagnostico/questionnaire-state.test.ts tests/unit/diagnostico/forward-button-view.test.ts`, then `npm run typecheck`, `npm run lint` (the 6 known warnings only) and `npm test`.

**Not tested here:** the free space at the bottom, the safe area, the focus order and the screen reader name (RF-02); real devices and in-app browsers (the script uses a desktop browser window of the right size).
