# RF-02. Palette on the Web Screens: Technical Specification

PRD: docs/prd/PRD-Diagnosis-Palette.md · Scope covered: Core · Complexity: medium (many files, one mechanical mapping, no API, no data)

## 1. Technical Overview

**What.** Every diagnosis web screen stops using the site color classes (`primary`, `secondary`, `accent`, `neutral-*`) and uses the palette roles that RF-01 exposes in the Tailwind theme (`ink`, `muted`, `action`, `decoration`, `plum`, `soft`, `blush`, the `bg-plum-gradient` token) and the diagnosis classes it adds to `app/globals.css` (`.btn-action`, `.diag-input`, `.diag-textarea`). The consultancy block of the result becomes the plum gradient. Errors stay red. Fonts, sizes, spacing, layout and photos do not change. A new guard test, `tests/unit/diagnostico/palette-web.test.ts`, fails when an old class or a hex returns in the web files.

**Why.** The diagnosis must look like the owner's site, and the web screens are the first thing a customer sees. The change is a one-to-one rename of class names in 20 components and 8 pages (about 145 occurrences, counted in the 28 files that carry an old class), so the risk is a wrong role, a lost contrast or a changed size, not logic. Contrast is therefore settled once, in the mapping table below, and proved by RF-01's declared pairs plus a browser run.

**Scope.**

**Included:**
- Renaming the old color classes to the roles in every file of `components/Diagnostico` and `app/diagnostico-estilo` (table in 1.Requirements).
- Switching the diagnosis buttons from `btn btn-accent` to `btn btn-action` and the fields from `input` to `diag-input` (RF-01 adds both classes; the old `.btn-accent`, `.input` and `.textarea` stay for the site).
- The gradient on the consultancy block of `components/Diagnostico/ResultView.tsx`.
- Updating the web-view tests that assert old class names: `tests/unit/diagnostico/duel-step-view.test.ts`, `handoff-view.test.ts` and `questionnaire-nav-bar-view.test.ts` (the third one was found by searching the tests for the old names; the PRD and the research named only the first two).
- The new guard test `tests/unit/diagnostico/palette-web.test.ts`.
- Input contracts (Consumes, from RF-01): the Tailwind color names `action` (`DEFAULT`, `hover`), `decoration`, `ink`, `muted`, `plum`, `soft`, `blush`; the `bg-plum-gradient` token; the classes `.btn-action`, `.diag-input`, `.diag-textarea`; the guard helper `tests/unit/diagnostico/palette-guard.ts` (`OLD_VALUES`, `OLD_CLASSES`, `listFiles`, `findHex`, `findOldValues`, `findOldClasses`); the declared pairs in `lib/diagnostico/palette.js` (`PAIRS`).
- Output contracts (Provides): none. This feature provides no data to another feature; its output is the screens themselves, read by the cross-feature criterion of Section 9.

**Deferred:** none (the PRD has no Full Scope for this feature).

**Excluded:** `app/globals.css`, `tailwind.config.js`, `lib/diagnostico/palette.js` and `.d.ts`, `tests/unit/diagnostico/design-tokens.test.ts`, `tests/unit/diagnostico/palette-guard.ts` and `CLAUDE.md` (RF-01 owns them; never edited here). The PDF (RF-03) and the e-mails (RF-04). The site pages outside the diagnosis (`components/Work/Work.jsx` keeps `btn btn-accent`, `components/Nav.jsx` keeps `active`). New fonts, spacing or layout changes. Behavior, copy and accessibility attributes of the components.

**Requirements / Business Rules.** Mapping applied to every occurrence (PRD RF-02 Capabilities; lines read in the code on commit a462ca0):

| Old class | New class | Observed in | Note |
|---|---|---|---|
| `text-primary` | `text-ink` | 23 files (titles, labels, main text) | ink on white 17.81 |
| `text-secondary` | `text-muted` | 18 files (hints, secondary text) | muted on white 5.36, on `soft` 4.78 |
| `btn btn-accent` | `btn btn-action` | `Checkout.tsx:286,320`, `CheckoutLink.tsx:30`, `DeletionConfirm.tsx:48,64`, `DeletionRequestForm.tsx:65`, `ForwardButton.tsx:35`, `PrivacyPolicy.tsx:33`, `Questionnaire.tsx:410`, `RegistrationForm.tsx:248`, `ResendLinkForm.tsx:64`, `ResultView.tsx:232`, pages `concluido/page.tsx:49`, `privacidade/exclusao/[token]/page.tsx:25`, `resultado/[token]/page.tsx:29` | `.btn-action` carries the `action` background, `action-hover` on hover and white text; `btn` keeps the size (inferred: RF-01 defines `.btn-action` as color only, like `.btn-accent`) |
| `bg-accent` (solid) | `bg-action` | `DuelStep.tsx:103` (check badge, white text), `ResultView.tsx:89` (style tile, white 44 px text), `LoadingLine.tsx:29`, `LookProgress.tsx:95` | white on action 5.29 |
| `bg-accent/10` | `bg-blush` | `ChapterScreen.tsx:60`, `DeletionConfirm.tsx:38`, `DeletionRequestForm.tsx:38`, `ResendLinkForm.tsx:37`, `Questionnaire.tsx:261,267`, `app/diagnostico-estilo/page.tsx:21` | text on it is `ink` (never `action`); pale tints are replaced by the real `blush` role, so no opacity of a role is used for a background (inferred) |
| `text-accent` | `text-action` | `Questionnaire.tsx:331`, `ResultView.tsx:96`, `ResultInspiration.tsx:39`, `RegistrationForm.tsx:50`, `exclusao/page.tsx:25`, `LookProgress.tsx:26` (finished piece), `ChapterScreen.tsx:73` (icon) | on white only (5.29); the icons are non-text marks, 3:1 needed, action on `blush` 4.08 is enough |
| `text-accent` on bullets `•` with `aria-hidden` | `text-decoration` | `ResultView.tsx:145,176`, `checkout/page.tsx:59` | marks without text (PRD: `decoration` is for marks); 4.02 on white, above 3:1 (inferred) |
| `hover:text-accent` | `hover:text-action` | `PrivacyLink.tsx:6` | |
| `border-accent`, `ring-accent` | `border-action`, `ring-action` | `DuelStep.tsx:62,63`, `Questionnaire.tsx:260,261` (focus ring and selected border) | focus ring `action` on white 5.29, above 3:1 |
| `ring-primary` | `ring-plum` | `LookProgress.tsx:145` (current step) | plum on white 14.5 (inferred, PRD) |
| `bg-neutral-200` | `bg-soft` | `DuelStep.tsx:93`, `LoadingLine.tsx:25`, `LookProgress.tsx:93,144`, `ResultGalleryRow.tsx:72`, `ResultView.tsx:84,120,165,196` | image placeholders and tracks; text on `soft` is `muted` (4.78) |
| `border-neutral-300`, `border-neutral-200` | `border-blush` | `Checkout.tsx:315,349`, `DuelStep.tsx:63`, `Questionnaire.tsx:261`, `QuestionnaireNavBar.tsx:47,54`, `ResultView.tsx:251`, `checkout/page.tsx:40,67`, `concluido/page.tsx:37` | separators and card edges |
| `text-neutral-400` | `text-muted` | `LookProgress.tsx:26` (unfinished piece outline) | not in the PRD list; found by reading the file (inferred); a non-text mark, muted 5.36 |
| `input` (on `<input>` and the Pix `<textarea>`) | `diag-input` | `RegistrationForm.tsx:169,188,209`, `DeletionRequestForm.tsx:56`, `ResendLinkForm.tsx:55`, `Checkout.tsx:329` | `diag-input` keeps `h-12 px-[14px]`; the Pix textarea at `Checkout.tsx:329` uses `input` today (fixed `h-12` height), so it moves to `diag-input`, not `diag-textarea`, to keep its size (inferred); border and placeholder `muted`, focus border `action` come from RF-01's CSS |
| `bg-primary` + `text-white` (`ResultView.tsx:212`) | `bg-plum-gradient text-white` | consultancy block | white on the lightest end `#71184f` 10.79; the only gradient on the web |
| `bg-white`, `text-white`, `text-white/80`, `border-white/60` | unchanged | | white texts keep their ratio on the gradient (white/80 on `#71184f` stays above 7:1, inferred from 10.79 and 80% opacity) |
| `text-red-600`, `bg-red-50`, `border-red-600` | unchanged | 9 files | errors stay red |

Pieces on the dark consultancy block that cannot keep the old accent: the bullet `•` at `ResultView.tsx:220` was `text-accent`; `action` on `#4c1236` is about 2.7 (inferred, from research), so it becomes `text-blush` (blush on plum is far above 4.5). The Instagram link hover at `ResultView.tsx:240` (`hover:border-accent hover:text-accent`) becomes `hover:border-blush hover:text-blush` for the same reason. The WhatsApp button on that block keeps white text on `action` (5.29); its edge against the dark gradient is below 3:1, but the label carries the meaning (accepted, assumption below).

Progress marks (`LookProgress.tsx`): finished chapter segment `bg-action`, filled segment of an unfinished chapter `bg-decoration` (replacing `bg-accent/60`; 4.02 against white, above the 3:1 needed for a mark without text), unfilled `bg-soft`, current ring `ring-plum`. The single bar of version 1 (`LookProgress.tsx:93-95`) is `bg-soft` with `bg-action`. The unfilled segment (`soft` on white 1.1) is as faint as the old `neutral-200` was; each segment keeps its `aria-label`, so state is not carried by color alone (unchanged behavior).

**Requirements / UX Flows.** No flow changes. The customer sees the same screens with the new colors: registration (name, e-mail, WhatsApp, consent, button), quiz (single, multiple and duel questions, chapter screens, look progress, bottom navigation bar, loading line), checkout (summary, Pix QR and code, copy button), result (style tile, gallery, inspiration, consultancy block, bottom bar), privacy policy, deletion request and confirmation, resend link. Hover and focus states: button hover `action-hover`; field focus border `action`; card focus ring `action`.

**Error Handling.** Error messages (`text-red-600`, `bg-red-50`, `border-red-600`) are not touched. A forgotten old class is caught by `palette-web.test.ts`, which names the file, the line and the class to use. Nothing is logged; no runtime error path is added.

## 2. Architecture Impact

**Affected components:** `components/Diagnostico/*.tsx` (20 files carry an old class: ChapterScreen, Checkout, CheckoutLink, DeletionConfirm, DeletionRequestForm, DuelStep, ForwardButton, LoadingLine, LookProgress, PreparingRefresh, PrivacyLink, PrivacyPolicy, Questionnaire, QuestionnaireNavBar, RegistrationForm, ResendLinkForm, ResultGalleryRow, ResultInspiration, ResultView, TestCheckout); `app/diagnostico-estilo/**` (8 pages: `page.tsx`, `perguntas/page.tsx`, `checkout/page.tsx`, `concluido/page.tsx`, `resultado/page.tsx`, `resultado/[token]/page.tsx`, `privacidade/exclusao/page.tsx`, `privacidade/exclusao/[token]/page.tsx`); tests `duel-step-view.test.ts`, `handoff-view.test.ts`, `questionnaire-nav-bar-view.test.ts`; new `palette-web.test.ts`.

```mermaid
flowchart LR
    Palette["lib/diagnostico/palette.js (RF-01)"] --> Theme["tailwind.config.js (RF-01)"]
    Theme --> Classes["ink, muted, action, plum, soft, blush, bg-plum-gradient"]
    Css["app/globals.css (RF-01)"] --> Btn["btn-action, diag-input, diag-textarea"]
    Classes --> Comps["components/Diagnostico/*.tsx"]
    Btn --> Comps
    Classes --> Pages["app/diagnostico-estilo/**/page.tsx"]
    Comps --> Browser["Customer screen at 360 px"]
    Pages --> Browser
    Guard["palette-guard.ts (RF-01)"] --> WebTest["tests/unit/diagnostico/palette-web.test.ts"]
    WebTest -->|"scans"| Comps
    WebTest -->|"scans"| Pages
```

**Patterns followed:**
- Class-name strings written inline in JSX, with no color constants (`components/Diagnostico/*.tsx`).
- View tests with `renderToStaticMarkup` that assert class strings (`tests/unit/diagnostico/duel-step-view.test.ts`, `handoff-view.test.ts`).
- A guard test that walks the diagnosis folders and fails by file (the pattern of `tests/unit/diagnostico/design-tokens.test.ts`, now applied by RF-01's helper).
- Vitest unit config with `vmThreads` only (`vitest.config.mts`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where the old values are replaced | Directly in each class string | A shared constants module of class names | Mechanical diff, easy to review; no new indirection |
| Buttons | `btn btn-action` (RF-01 class) | Utility classes `bg-action hover:bg-action-hover text-white` in each button | Single place for hover and text color; relies on RF-01 shipping the class first (dependency in the plan) |
| Tinted notices and selected cards | `bg-blush` with `text-ink` | `bg-action/10` | `blush` is a declared role with a proven pair; an opacity of `action` would be an undeclared color |
| Partially filled progress segment | `bg-decoration` | `bg-action/60` | Keeps a visible difference between finished and filled; passes 3:1 for marks (4.02) |
| Pix textarea field | `diag-input` | `diag-textarea` | Keeps today's fixed height (no layout change) |
| Accent items on the dark block | `text-blush` | Keep `action` | `action` on plum is about 2.7, below 3:1 |
| Guard | Own test file using RF-01's helper | Edit `design-tokens.test.ts` | RF-01 owns that file; each consumer feature guards its own folders |

**Assumptions (every inference and every Auto-Accept default):**
- Policy row "take the recommended answer to every open question": `ring-primary` to `ring-plum`; segments `bg-decoration`/`bg-action`; `bg-accent/10` to `bg-blush`; bullets to `text-decoration`; the Pix textarea to `diag-input`; accent items on the dark block to `text-blush`. All marked `(inferred)` above.
- Policy row "mark every inferred detail": `.btn-action` is color-only and used together with `btn`; RF-01 names and signatures of `palette-guard.ts` are used as listed in the shared contract and are confirmed against the real file when this feature is implemented (the file does not exist yet).
- Policy row "take the PRD mapping as is": option cards and the secondary button have a `blush` edge (1.3:1 against white). WCAG 1.4.11 asks 3:1 for a control boundary only when the boundary is the sole identifier; here the text label identifies each control and a selected card gets `border-2 border-action`. Accepted by the PRD mapping; flagged for the verifier (inferred).
- Policy row "no new questions": the white/80 text on the gradient keeps at least 7:1 (inferred from 10.79 at full white).
- The pages outside the diagnosis stay as they are because the old `.btn-accent`, `.input`, `.textarea` and the tokens `primary`, `secondary`, `accent` are not changed by RF-01 (PRD RF-01 Capabilities).

**Traceability:** PRD Section 5 RF-02 stories to Section 1; Section 6 RF-02 Consumes to Scope; Capabilities to the mapping table; Experience to UX Flows; Section 9 criteria to Section 7. No ADR is proposed (a class rename, no structural decision).

## 4. Component Overview

**Frontend (components)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `components/Diagnostico/RegistrationForm.tsx` | Modified | Registration screen | Labels `text-ink`, hints `text-muted`, fields `diag-input`, link `text-action`, button `btn btn-action` |
| `components/Diagnostico/Questionnaire.tsx` | Modified | Quiz questions | Option cards (`border-blush`, selected `border-action bg-blush text-ink`, ring `action`), notices, button |
| `components/Diagnostico/DuelStep.tsx` | Modified | Duel question | Cards, selected border and ring `action`, check badge `bg-action`, placeholder `bg-soft text-muted` |
| `components/Diagnostico/ChapterScreen.tsx` | Modified | Chapter badge screen | Badge `border-action bg-blush`, icon `text-action`, title `ink`, message `muted` |
| `components/Diagnostico/LookProgress.tsx` | Modified | Progress | Segments, bar, current ring `plum`, piece icons |
| `components/Diagnostico/QuestionnaireNavBar.tsx` | Modified | Bottom bar | `border-blush`, back button `text-ink` |
| `components/Diagnostico/LoadingLine.tsx` | Modified | Loading line | Track `bg-soft`, fill `bg-action`, text `muted` |
| `components/Diagnostico/ForwardButton.tsx` | Modified | Forward button | `btn btn-action` |
| `components/Diagnostico/Checkout.tsx` | Modified | Checkout states | Buttons, QR border `blush`, Pix field `diag-input`, texts |
| `components/Diagnostico/CheckoutLink.tsx`, `TestCheckout.tsx` | Modified | Checkout entry and test checkout | Button, heading colors |
| `components/Diagnostico/ResultView.tsx` | Modified | Result | Tile `bg-action`, `text-action` kicker, `bg-soft` placeholders, consultancy `bg-plum-gradient`, bottom bar `border-blush` |
| `components/Diagnostico/ResultGalleryRow.tsx`, `ResultInspiration.tsx` | Modified | Gallery and inspiration | `bg-soft`, `text-ink`, `text-action` |
| `components/Diagnostico/DeletionConfirm.tsx`, `DeletionRequestForm.tsx`, `ResendLinkForm.tsx` | Modified | Deletion and resend forms | Notices `bg-blush text-ink`, fields `diag-input`, buttons |
| `components/Diagnostico/PrivacyPolicy.tsx`, `PrivacyLink.tsx`, `PreparingRefresh.tsx` | Modified | Policy, link, waiting screen | `ink`, `muted`, `btn-action`, hover `action` |

**Frontend (pages)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `app/diagnostico-estilo/page.tsx`, `perguntas/page.tsx` | Modified | Entry and quiz pages | Heading `ink`, text `muted`, notice `blush` |
| `app/diagnostico-estilo/checkout/page.tsx`, `concluido/page.tsx` | Modified | Checkout summary and thank-you | Cards `border-blush`, bullets `decoration`, button |
| `app/diagnostico-estilo/resultado/page.tsx`, `resultado/[token]/page.tsx` | Modified | Result link pages | Headings, button |
| `app/diagnostico-estilo/privacidade/exclusao/page.tsx`, `privacidade/exclusao/[token]/page.tsx` | Modified | Deletion pages | Headings, link `text-action`, button |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/palette-web.test.ts` | New | Guard and mapping tests | Scan the two web folders for old classes and hex, field and button classes, one gradient, error classes kept, site files untouched |
| `tests/unit/diagnostico/duel-step-view.test.ts` | Modified | Duel markup | `border-2 border-accent` (line 58) becomes `border-2 border-action` |
| `tests/unit/diagnostico/handoff-view.test.ts` | Modified | Hand-off markup | `btn btn-accent mt-8 ...` (line 16) becomes `btn btn-action mt-8 ...` |
| `tests/unit/diagnostico/questionnaire-nav-bar-view.test.ts` | Modified | Bar markup | `border-neutral-200` (line 32) becomes `border-blush` |

## 5. API Contracts

Not applicable: no endpoint, command or public function is added or changed. The only contract is the set of class names listed under Consumes, declared by RF-01.

## 6. Data Model

Not applicable: no table, column, migration or stored value changes.

## 7. Testing Strategy

**Acceptance tests** (Section 9 RF-02 criteria, numbered in order):

1. Buttons have the `action` background, white text and `action-hover` on hover. Tests: `palette-web.test.ts` > `every diagnosis button uses btn btn-action and no btn-accent`; `handoff-view.test.ts` (updated assertion on `btn btn-action mt-8 ...`); browser step 3 and 8.
2. Texts, borders and controls use a role; no old class, no hex. Tests: `palette-web.test.ts` > `no old color class in app/diagnostico-estilo and components/Diagnostico` and `no hex value in the web files`; `duel-step-view.test.ts` (selected card `border-action`); `questionnaire-nav-bar-view.test.ts` (`border-blush`).
3. Form fields: border and placeholder `muted`, focus border `action`. Tests: `palette-web.test.ts` > `fields use diag-input and no bare input or textarea class`; computed styles in browser steps 2 and 4 (the CSS itself is RF-01's).
4. Consultancy block is the plum gradient with white text and no other block has a gradient. Tests: `palette-web.test.ts` > `bg-plum-gradient appears once, on the consultancy block of ResultView`; browser step 10.
5. Errors stay red. Test: `palette-web.test.ts` > `error classes are kept in the nine files that use them`; browser step 2.
6. At 360 px nothing scrolls sideways and sizes and positions are unchanged. Tests: browser steps 1 to 11 (scroll width and recorded box sizes against the baseline run); `viewport-fit.test.ts` (existing) must stay green.
7. Pages of the site outside the diagnosis keep their colors. Tests: `palette-web.test.ts` > `site files keep the site tokens` (reads `components/Work/Work.jsx` and asserts `btn btn-accent`, asserts the changed-file scope below); browser step 12.

**Cross-feature hand-off test (this feature consumes RF-01):** criterion "Given the palette file of RF-01, when the web screens (RF-02) render in a real browser at 360 px, then the buttons, texts and the consultancy gradient show the values of the file, read from the browser's computed styles". It is the browser verification script below, which computes the expected rgb from `lib/diagnostico/palette.js` at run time (no value typed in the script). Unit-level proof that the file reaches the theme: `palette-web.test.ts` > `every role class used by the web files exists in the Tailwind theme` loads the theme with `createRequire` and asserts that each `text-*`, `bg-*`, `border-*`, `ring-*` role used resolves to a color of the file.

The other cross-feature criteria (the PDF and e-mails following a changed value) are covered by the hand-off tests of RF-03 and RF-04, implemented in the same wave; the Tailwind-theme part is covered by RF-01's `design-tokens.test.ts`.

**Guard test design (`palette-web.test.ts`):**
- Scans `app/diagnostico-estilo` and `components/Diagnostico` with RF-01's `listFiles`, `findHex`, `findOldClasses`, `findOldValues`. If the helper does not cover the extra names, the test adds its own pattern for: `text-primary`, `text-secondary`, `text-accent`, `bg-accent`, `bg-primary`, `border-accent`, `ring-accent`, `ring-primary`, `btn-accent`, `neutral-<n>` color classes, and a bare `input` or `textarea` token inside a `className` value. A token matches only when not preceded by a letter, digit, `-` or `_` (so `font-primary` and `bg-action` never match; `hover:text-accent` and `bg-accent/10` do).
- Reproduction proof: tests `fails on a reproduction of each forbidden thing` run the same scan function over in-memory strings (`className="text-accent"`, `className="bg-accent/10"`, `className="input"`, `"#937dad"`, `"#fff"`) and assert that each is reported with the file name given and the class named; a second test `passes a clean snippet` asserts a snippet with the new classes is clean. A third step, in the verification: write a temporary line `text-accent` in a scratch copy of a component and see the test fail, then remove it (the evaluator does this by hand and reports it).

**Proof per criterion:** criteria 1 to 5 and 7: `fake` (unit tests on markup and source, no provider). Criterion 6 and the cross-feature criterion: `fake` for the unit part plus a real browser run (a browser run is not a provider call, so the label stays `fake`; the browser script is the evidence).

**Live check: not applicable.** No criterion calls a model, an agent or a paid provider (no AbacatePay, no Resend); `npm run test:live` is never run.

**Verification script** (real browser, 360 x 640, local app on `APP_PORT`, questionnaire version 2 published, local Supabase running; no provider is called; the test checkout path of the project is used for payment with throwaway values passed as environment variables on the command line, never read from `.env.local`). Expected colors are computed from `lib/diagnostico/palette.js` (hex to `rgb(r, g, b)`): at the time of writing `action` rgb(204, 15, 132), `ink` rgb(28, 19, 44), `muted` rgb(111, 103, 126), `soft` rgb(243, 241, 246), `blush` rgb(243, 219, 239), `plum` rgb(76, 18, 54), the gradient `linear-gradient(135deg, rgb(113, 24, 79), rgb(76, 18, 54), rgb(32, 11, 24))`. Before the change, run steps 1 to 12 once on the commit before this feature and record the bounding boxes (width, height, top, left) of the headings, buttons, fields and cards; step 13 compares them.

1. Start: `/diagnostico-estilo` at 360 x 640. Action: read the page. Expected: heading in `ink`, text in `muted`, no horizontal scroll (document scrollWidth equals clientWidth). Proves 2 and 6.
2. Start: registration form, all fields empty. Action: press the main button. Expected: the button is `action` background with white text; error messages are red (`text-red-600` computed rgb(220, 38, 38)) with the red border on invalid fields; the field border is `muted` and the placeholder is `muted`. Proves 1, 3, 5.
3. Start: same page. Action: hover the main button (pointer) and read its background. Expected: it equals the `action-hover` value of the palette file. Proves 1.
4. Start: same page. Action: click into a field. Expected: its border color becomes `action`. Proves 3.
5. Start: fill valid data, accept the consent, submit. Expected: the first quiz question opens; the progress area shows segments (finished `action`, filled `decoration`, unfilled `soft`) and the current segment has a `plum` ring; no sideways scroll. Proves 2, 6.
6. Start: a single-choice question. Action: focus an option with the keyboard (Tab) and then select it. Expected: the focused card shows an `action` ring, the selected card has an `action` border and a `blush` background with `ink` text; unselected cards have a `blush` border and `muted` text. Proves 2.
7. Start: a duel question. Action: select one photo. Expected: the selected card border is `action`; its check badge is `action` with white text; no sideways scroll. Proves 2, 6.
8. Start: finish a chapter. Expected: the chapter screen shows a badge with an `action` border and `blush` fill; the forward button is `action` with white text; the bottom bar has a `blush` top border. Proves 1, 2.
9. Start: the quiz finished, then the checkout page. Action: read the summary, then continue through the project's test checkout. Expected: cards have a `blush` border, bullets are `decoration`, the main button is `action` with white text, no sideways scroll; at the Pix state, if reachable without a provider, the QR frame is `blush` and the code field is `muted` bordered; if not reachable, this state is covered by the markup tests and noted in the evaluation. Proves 1, 2, 6.
10. Start: the result screen. Action: scroll to the consultancy block. Expected: the block background image computes to the plum gradient above and its text is white; its bullets and the hovered Instagram link are `blush`; the WhatsApp button is `action` with white text; the style tile is `action`; no other block shows a gradient (read `background-image` of every `section` and `div` on the page and expect `none` except this block). Proves 4, 1, cross-feature.
11. Start: `/diagnostico-estilo/privacidade` and `/diagnostico-estilo/privacidade/exclusao`. Action: read headings, link and button. Expected: headings `ink`, body `muted`, link `action`, button `action` with white text; submit the deletion form with an empty e-mail and expect a red error. Proves 2, 5.
12. Start: the site home page `/` and the Work section. Action: read the `Nav` active link color and the `btn btn-accent` button. Expected: both equal the pre-change values (accent `#937dad` as rgb(147, 125, 173)). Proves 7.
13. Start: the recorded baseline. Action: compare every recorded bounding box with the same elements after the change. Expected: identical sizes and positions (a color change alone never moves a box). Proves 6.
14. Beyond the happy path: an expired result link (`/diagnostico-estilo/resultado/<expired token>`) shows the heading in `ink` and the `action` button; the privacy link hovered turns `action`. Proves 2.

**Test data and fixtures:** none new; the existing questionnaire version 2 seed and the project's test checkout. The guard test uses in-memory strings.

**Not tested here:** the exact CSS of `.btn-action`, `.diag-input` and `.diag-textarea` and the hover and focus values (RF-01 proves them with its pairs and its theme tests); pixel-level screenshots (the criteria ask for computed styles and sizes, not images); the PDF and e-mails.
