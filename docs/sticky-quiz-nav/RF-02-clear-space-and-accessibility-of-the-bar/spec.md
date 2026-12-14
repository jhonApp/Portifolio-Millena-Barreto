# RF-02. Clear Space and Accessibility of the Bar: Technical Specification

PRD: docs/prd/PRD-Sticky-Quiz-Navigation.md · Scope covered: whole feature (no Core/Full split) · Complexity: trivial

## 1. Technical Overview

**What:** the page content of the question screens leaves free a space at the bottom equal to the bar height plus 16 px, so the last alternative, the hint and the status messages can be scrolled fully above the bar. The bar gets the bottom safe area of the device (home indicator) in its own padding, and the free space grows by the same amount. The bar is named for screen readers, keeps the focus order (title, alternatives, "Anterior", "Próxima"), keeps a 48 px touch target and a visible focus ring, and has no animation of its own. Focused alternatives and the question title are scrolled clear of the bar.

**Why:** a fixed bar covers the end of the page (RF-01). Without free space the last alternative cannot be reached; on an iPhone the home indicator would cover the buttons. `env(safe-area-inset-bottom)` is 0 in iOS Safari unless the page asks for `viewport-fit=cover`, and the app sets no viewport today (`app/layout.jsx` exports only `metadata`), so the feature also adds that setting for the diagnosis pages.

**Scope:**

**Included:**
- Core functionality: the free space, the safe area, the screen reader name, the scroll margins (PRD RF-02 Capabilities).
- Input contract (Consumes, from RF-01): the bar area with its height (`NAV_BAR_HEIGHT_PX`, 81) and its content clearance, exported by `components/Diagnostico/QuestionnaireNavBar.tsx`. RF-01 already applied a provisional version of the free space with those constants; RF-02 replaces it with the safe-area-aware value and owns its tests.
- Output contract (Provides): none declared by the PRD.

**Deferred:** nothing.

**Excluded:** the bar itself, its position and its buttons (RF-01); any text field (the questionnaire has none today, so the on-screen keyboard case does not arise); other pages; real-device tests.

**Requirements / Business Rules** (PRD RF-02 Capabilities):
- Free space at the bottom of the question screens: bar height plus 16 px (97 px), plus the bottom safe area.
- The bar adds `env(safe-area-inset-bottom)` to its bottom padding; its background reaches the bottom edge of the screen.
- The bar follows the visible screen height because it is `fixed` with `bottom-0`; no script is needed (inferred: browsers move a fixed bottom edge with the visible area when the address bar hides).
- Focus order in the page: title, alternatives, then "Anterior" and "Próxima". The bar comes after the alternatives in the DOM, even though it is shown at the bottom.
- When a question appears the focus goes to the question title as today, and the title is visible, not behind the bar.
- The bar is a `nav` with `aria-label="Navegação do questionário"` (inferred, PRD). The `aria-live` area of the saving and error messages stays in the page content and is not duplicated in the bar, so a message is announced once.
- The buttons keep 48 px by 48 px at least (`btn` is `h-12`) and the visible focus ring. The bar has no `transition` or `animate` class in any state; with "reduce motion" nothing in it moves.

**Requirements / UX Flows** (PRD RF-02 Experience):
1. On a phone the customer scrolls to the end: the last alternative stops 16 px above the bar and is fully visible.
2. On an iPhone with a home indicator the buttons sit above the indicator and are not cut off.
3. A keyboard user presses Tab from the last alternative and reaches "Anterior", then "Próxima"; each focus ring is fully visible.

**Error Handling:** a browser without `env()` support or without `viewport-fit=cover` gets a safe area of 0, so the bar and the free space are the plain 81 px and 97 px: nothing breaks, the buttons are only close to the home indicator. Nothing is logged.

## 2. Architecture Impact

**Affected components:**
- `components/Diagnostico/QuestionnaireNavBar.tsx` (modified)
- `components/Diagnostico/Questionnaire.tsx` (modified)
- `app/diagnostico-estilo/layout.tsx` (modified)
- Tests: `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts` (modified), `tests/unit/diagnostico/viewport-fit.test.ts` (new)

```mermaid
flowchart LR
    Layout["app/diagnostico-estilo/layout.tsx (viewport)"] -->|"viewport-fit cover"| Browser["Phone browser"]
    Browser -->|"env safe-area-inset-bottom"| Bar["QuestionnaireNavBar"]
    Browser -->|"env safe-area-inset-bottom"| Space["Questionnaire section bottom space"]
    Bar -->|"height + clearance constants"| Space
    Space --> Alt["Last alternative, hint, messages"]
```

**Patterns followed:**
- Next.js route segment config exported from a layout (`metadata` in `app/layout.jsx`; the `viewport` export has the same form) (inferred: the layout is a server component, which is required for the export).
- View tests with `renderToStaticMarkup`: `tests/unit/diagnostico/forward-button-view.test.ts`.
- Guard tests that read source text: `no-hardcoded-secrets.test.ts`, `vitest-pool.test.ts`.
- Focus ring on cards: `focus-within:ring-2 focus-within:ring-accent` in `Questionnaire.tsx`.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Safe area | `viewportFit: "cover"` in the viewport export of `app/diagnostico-estilo/layout.tsx`, and `env(safe-area-inset-bottom)` in the bar padding and the content space | Set it in `app/layout.jsx` for the whole site | Scoped to the diagnosis pages so the rest of the site is untouched; the diagnosis shell has 24 px side padding, so a notch in landscape does not cover text (inferred) |
| Free space value | One class string exported next to the bar height, `pb-[calc(97px+env(safe-area-inset-bottom))]`, with a test that 97 equals the height plus 16 | A CSS variable shared by both | Tailwind needs literal class strings; the test keeps the two numbers in step |
| Keeping focused items above the bar | `scroll-mb` on the alternative cards and on the title, equal to the free space | `scroll-padding-bottom` on `html` | `html` would change every page; the margin on the elements only matters in the questionnaire |
| Bar name | `<nav aria-label="Navegação do questionário">` | A `div` with `role="group"` | A landmark is easy to find with a screen reader; the PRD asks for a name only |

**Assumptions** (all `(inferred)` unless stated; the Auto-Accept policy of batch mode took the recommended answer for every open question, and no PRD option was left unchosen):
- (inferred) The `viewport` export from a layout is supported by the installed Next.js 14 and merges with its defaults (`width=device-width`, `initial-scale=1`); the unit test only checks the export, and the browser script checks the rendered tag.
- (inferred) The safe area cannot be proven in a desktop browser; the unit tests prove the class strings and the viewport tag, and the script reports "not verified on a real iPhone". Chrome device emulation can set a safe area, but this spec does not require it.
- (inferred) The title is near the top of the page (below the logo, the heading and the progress), so it is not behind a bottom bar; `scroll-mb` is added anyway for short screens.
- (inferred) No keyboard or text field exists in the questionnaire, so the on-screen keyboard case of the PRD is not tested.
- Names read from RF-01: `NAV_BAR_HEIGHT_PX`, `NAV_BAR_CLEARANCE_CLASS`, `QuestionnaireNavBar`.

**Traceability:** PRD Section 6 RF-02 Consumes shaped the input contract; Capabilities shaped Section 1; Experience shaped the UX flows and the script; Section 9 RF-02 criteria and the cross-feature criterion shaped Section 7.

## 4. Component Overview

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `components/Diagnostico/QuestionnaireNavBar.tsx` | Modified | Safe area and name | Render a `nav` with `aria-label="Navegação do questionário"`; add the safe area to the bottom padding; export `NAV_BAR_CLEARANCE_CLASS` with the 97 px plus safe area value; no transition or animation class |
| `components/Diagnostico/Questionnaire.tsx` | Modified | Free space and scroll margins | Use `NAV_BAR_CLEARANCE_CLASS` on the section when the bar is shown; add `scroll-mb` to the alternative cards and the title; keep the `aria-live` area and the DOM order (content, messages, bar) |
| `app/diagnostico-estilo/layout.tsx` | Modified | Ask for the full screen | Export `viewport` with `viewportFit: "cover"` |
| `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts` | Modified | Tests of this feature | The clearance, safe area, name, animation and touch target tests of Section 7 |
| `tests/unit/diagnostico/viewport-fit.test.ts` | New | Guard the viewport | The layout exports `viewportFit: "cover"` |

## 5. API Contracts

Not applicable: no endpoint is added or changed. The only public shapes are the exported constants of RF-01 and the viewport export:

```ts
export const viewport = { viewportFit: "cover" } satisfies Viewport; // app/diagnostico-estilo/layout.tsx
export const NAV_BAR_CLEARANCE_CLASS = "pb-[calc(97px+env(safe-area-inset-bottom))]";
```

## 6. Data Model

Not applicable: no table, column or migration.

## 7. Testing Strategy

Proof: `fake` (unit tests on markup, class strings and the layout export) plus the browser script. No `live` proof. The home indicator is not proven on a real device.

**Acceptance tests** (PRD Section 9, RF-02)

| # | Criterion | Proof | Test file and test name |
|---|---|---|---|
| 1 | With 5 alternatives on 360 by 640, scrolled to the end, the last alternative and the hint are at least 16 px above the bar | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"leaves the bar height plus 16 px free at the bottom of the content"`; script step 1 (measures the gap) |
| 2 | On an iPhone with a bottom safe area, the buttons are above the home indicator and the background reaches the bottom edge | fake | `questionnaire-nav-bar-view.test.ts`: `"adds the bottom safe area to the bar padding and to the free space"`; `viewport-fit.test.ts`: `"the diagnosis layout asks for viewport-fit cover"`; script step 2 (the viewport tag) |
| 3 | A keyboard user on the last alternative presses Tab and reaches "Anterior", then "Próxima", with the focus rings fully visible | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"keeps the bar after the alternatives in the page order"`, `"keeps the buttons 48 px tall"`; script step 3 |
| 4 | When a new question opens and the focus moves to the title, the title is visible and not behind the bar | browser | script step 4; `questionnaire-nav-bar-view.test.ts`: `"keeps the focused card and the title clear of the bar"` (the `scroll-mb` class) |
| 5 | A screen reader reads the bar as the questionnaire navigation, and the saving and error messages are announced once, from the page content | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"is named Navegação do questionário"`, `"does not contain an aria-live area"`; script step 5 |
| 6 | When the browser address bar hides or shows, the bar stays at the bottom of the visible area | browser | script step 6 (`fixed` and `bottom-0`, checked in RF-01's `"is fixed to the bottom edge of the screen on every width"`) |
| 7 | With "reduce motion" on, the bar has no animation | fake + browser | `questionnaire-nav-bar-view.test.ts`: `"has no animation or transition class"`; script step 7 |

**Cross-feature hand-off test (RF-02 is the consumer)**

- Criterion: "Given the bar area (height and bottom clearance) provided by RF-01, when RF-02 reserves the free space at the bottom of the page, then the space is the bar height plus 16 px and the last alternative is never hidden behind the bar of RF-01" (provider RF-01, consumer RF-02). Test: `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts`, `"the free space at the bottom equals the height of the real bar plus 16 px"`. It imports `NAV_BAR_HEIGHT_PX` and `NAV_BAR_CLEARANCE_CLASS` from the real `QuestionnaireNavBar` module, renders the real bar, reads the height classes the bar renders (the 16 px paddings and the 48 px buttons), and asserts that the free space in the clearance class is that height plus 16. Script step 1 repeats it with real pixel measures. No mocks of the RF-01 module.

**Live checks:** Live check: not applicable. No criterion depends on a model provider, an agent or a paid service; nothing calls AbacatePay or Resend.

**Verification script** (a real browser, the app on the `APP_PORT` of `.env.local`, a registered attempt; questionnaire version 2 is enough, because the bar and the content are the same on version 1; after RF-01 is implemented):

1. Window 360 by 640. Open a question with 5 alternatives (or a look duel). Scroll to the very end. Expect: the last element is fully visible, with at least 16 px between its bottom edge and the top edge of the bar; the privacy link and footer can also be scrolled above the bar. (criterion 1, hand-off)
2. Inspect the page head. Expect: a viewport tag with `viewport-fit=cover`. In Chrome device emulation with a bottom safe area, if available, expect the bar to grow and its background to reach the screen bottom. Otherwise report "safe area not verified on a device". (criterion 2)
3. Click the last alternative and press Tab. Expect: the focus goes to "Anterior" then "Próxima" (or only "Próxima" on question 1), each with a visible ring fully inside the screen, and the button is 48 px tall. Press Shift+Tab back to the alternatives: the focused card is scrolled above the bar. (criterion 3)
4. Move to the next question. Expect: the title has the focus and is visible, not behind the bar. Do this at a window height of 480 as well. (criterion 4)
5. Read the accessibility tree. Expect: one navigation landmark named "Navegação do questionário" holding the two buttons, and the saving or error message (block the answers request to see it) present once, outside the landmark. (criterion 5)
6. On a phone emulation, scroll so the address bar hides and shows. Expect: the bar stays at the bottom of the visible area. (criterion 6)
7. Turn "reduce motion" on in the browser. Move between questions and put a question in the saving state. Expect: the bar does not move or fade in any state. (criterion 7)

**Test data and fixtures:** none for the unit tests. The script needs a registered attempt and the shared `postgres` database; follow the CLAUDE.md note on integration runs.

**Commands:** `npx vitest run --config vitest.config.mts tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts tests/unit/diagnostico/viewport-fit.test.ts`, then `npm run typecheck`, `npm run lint` (the 6 known warnings only) and `npm test`.

**Not tested here:** a real iPhone or in-app browser; the on-screen keyboard (no field exists); the pages outside the questionnaire.
