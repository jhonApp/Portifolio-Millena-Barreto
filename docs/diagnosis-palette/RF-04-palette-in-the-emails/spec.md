# RF-04. Palette in the E-mails: Technical Specification

PRD: docs/prd/PRD-Diagnosis-Palette.md · Scope covered: full scope (the feature has no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** the diagnosis e-mail (`renderDiagnosisEmail` in `lib/diagnostico/diagnosis-email.ts`) and the two data-deletion e-mails (`renderDeletionRequestEmail` and `renderDeletionDoneEmail` in `lib/diagnostico/deletion-email.ts`) stop writing hex values by hand. They import `COLORS` from the single palette file of RF-01 (`lib/diagnostico/palette.js`) and build every inline `style=""` from the role names. The values change from the navy and lilac of the old site tokens to the plum and pink of the new palette. Subjects, plain-text versions, links, button labels, the test-mode marking, the footer content and every text stay as they are. E-mails already sent are not changed.

**Why:** the e-mails are the first message after payment and must look like the site and the PDF (RF-02, RF-03). Two rules from the PRD drive the design: the palette file is the only diagnosis file with hex (RF-01), and e-mail clients need flat colors in inline styles (no gradient, no `<style>` block, no external sheet). A guard test makes a hand-written hex or a forgotten old value fail with a message that names the file and the role to use.

**Scope**

**Included:**
- Mapping of every hex of the two template files to a role of `COLORS` (table below).
- Input contract (Consumes, from RF-01): `COLORS` (`action`, `actionHover`, `decoration`, `ink`, `muted`, `plum`, `soft`, `blush`, `white`) and `PAIRS` (each `{ fg, bg, min, surface }`, `surface` is `"web"`, `"pdf"` or `"email"`). RF-04 reads only `action`, `ink`, `muted`, `plum`, `soft`, `blush`, `white`. `GRADIENT` is not read.
- Output contract (Provides): none. The public signatures of `renderDiagnosisEmail`, `renderDeletionRequestEmail`, `renderDeletionDoneEmail`, `escapeHtml`, `shortResultText` and the exported constants do not change.
- A guard test `tests/unit/diagnostico/palette-email.test.ts` (new) and the rewrite of the color test of `diagnosis-email.test.ts`.

**Deferred:** nothing (no Core/Full split in the PRD).

**Excluded:** the web screens (RF-02), the PDF (RF-03), `palette.js`, `palette.d.ts`, `tailwind.config.js`, `app/globals.css`, `tests/unit/diagnostico/design-tokens.test.ts`, `tests/unit/diagnostico/palette-guard.ts` and the project `CLAUDE.md` (all owned by RF-01); sending, retry and logging of e-mails; any real Resend call; any text change; dark-mode styling for e-mail clients (inferred: out of scope, the PRD does not ask for it).

### Requirements / Business Rules

Color mapping, with the position in the current code (line numbers of commit a462ca0). `white` stays `COLORS.white` (`#ffffff`).

| Current value | Where (`diagnosis-email.ts`) | Where (`deletion-email.ts`) | New role |
|---|---|---|---|
| `#10151f` header bar background | 64 | 26 | `plum` (flat), with `white` "Millena Barreto" (22 px) |
| `#10151f` titles and strong text | 68, 73, 74 | 45, 74 | `ink` |
| `#475467` body text (`<body>` color) | 60 | 22 | `muted` |
| `#475467` footer text | 86 | 32 | `muted` |
| `#937dad` button cell background | 79 | 48 | `action` (white bold 15 px text, 5.29:1) |
| `#937dad` kicker "Seu estilo predominante" (12 px) | 72 | n/a | `action` on white |
| `#937dad` links (link under the button, 13 px) | 83 | 52 | `action` on white |
| `#937dad` footer privacy link (12 px, on the footer) | 50 | 33 | `action` on `soft` |
| `#f4f4f6` outer background | 60, 61 | 22, 23 | `soft` |
| `#f4f4f6` footer background | 86 | 32 | `soft` |
| `#e4e0ea` card border | 71 | n/a | `blush` |
| `#ffffff` card, button text, header text | 63, 65, 80 | 25, 27, 49 | `white` |
| Comment naming the old tokens | 2 | n/a | rewritten without any hex (a comment with a hex would fail the guard) |

Counts before the change (observed): diagnosis e-mail has `#10151f` x5 (4 in the HTML plus the comment), `#937dad` x5 (4 plus the comment), `#ffffff` x3, `#f4f4f6` x3, `#475467` x2, `#e4e0ea` x1; the deletion e-mail has `#ffffff` x3, `#f4f4f6` x3, `#937dad` x3, `#10151f` x3, `#475467` x2.

Rules:
1. Every color in the two files is written as `COLORS.<role>` inside the template string. No hex, `rgb()`, `hsl()` or color name is written by hand.
2. The shared look is the same in both files. The deletion template repeats the same inline styles today, so the mapping is applied to each file; extracting a shared module is not part of this feature (inferred: it would be a refactor, not a color change).
3. Flat colors only: no `linear-gradient`, no `<style>` element, no `<link>`, no `@import`, no `url(`. The header bar is `plum`, never `GRADIENT`.
4. Contrast: every text and background pair the e-mails use must exist in `PAIRS` with `surface: "email"` (RF-01 declares them; RF-04 does not edit `palette.js`):

| Pair (fg on bg) | Used for | Size | Min | Expected ratio |
|---|---|---|---|---|
| `white` on `plum` | header title | 22 px | 4.5 | 14.51 |
| `white` on `action` | button label | 15 px bold (not large text) | 4.5 | 5.29 |
| `action` on `white` | kicker, link under the button | 12 px, 13 px | 4.5 | 5.29 |
| `action` on `soft` | footer privacy link | 12 px | 4.5 | about 4.7 (computed from the luminance of `#cc0f84` and `#f3f1f6`; the contrast test of RF-01 is the source of truth) (inferred) |
| `ink` on `white` | titles, strong secondary style | 14 to 26 px | 4.5 | 17.81 |
| `muted` on `white` | body text, notes | 13 to 15 px | 4.5 | 5.36 |
| `muted` on `soft` | footer text | 12 px | 4.5 | 4.78 |

   Footer check requested by the PRD: the footer text is 12 px (`font-size:12px`), which is normal text, so the 4.5 minimum applies. `muted` on `soft` is 4.78:1, so it passes with a margin of 0.28. No font-size change is made and none is needed. If a later change moved either color so that the ratio fell below 4.5, the test of RF-01 that computes every declared pair would fail first.
5. The `blush` card border (`1px solid`) is decoration around text, not a control, so it has no contrast pair (inferred; the 3:1 rule of the PRD is for the border of a control).
6. The first palette-file read happens at module load. The templates stay pure: no database, no network, no clock.

### Requirements / UX Flows

The customer sees the same e-mail with new colors: a plum header with white "Millena Barreto", ink titles, muted body text, a card with a blush border and the pink kicker and links, a pink button with white bold text, and a soft footer and outer background. Nothing moves: sizes, paddings, widths (600 px table), letter spacing, fonts and order of blocks do not change.

Variants and how each is covered:
- **Diagnosis e-mail, normal:** rendered with the shared test input; checked by role.
- **Diagnosis e-mail, test mode (`testMode: true`):** the existing test "the body of a test e-mail equals the normal body" proves the HTML is identical to the normal one (only the subject has `[TESTE] `), so it has the same colors by construction. The guard test also renders it and runs the same color check, so the equality cannot hide a divergence.
- **Diagnosis e-mail with and without `privacyUrl`:** the footer privacy link (the only `action` on `soft`) exists only with `privacyUrl`; the guard renders both.
- **Deletion request e-mail:** has the button (`action`/`white`) and the link under it; checked by role.
- **Deletion completion e-mail:** has no button and no link under it, only title, text and footer link; the guard renders it too and the role checks that apply to it (header `plum`, titles `ink`, body `muted`, footer `soft`) are asserted.

### Error Handling

No runtime error path is added. A palette role missing from `COLORS` would make the template render `undefined` in a style; the guard test catches it because it asserts every color of the HTML is a value of `COLORS`, and the typecheck catches it through `palette.d.ts` (inferred: depends on RF-01 typing `COLORS` with the nine role names). Nothing is logged (the project forbids personal data in logs and these templates never log).

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/diagnosis-email.ts` (modified)
- `lib/diagnostico/deletion-email.ts` (modified)
- `tests/unit/diagnostico/diagnosis-email.test.ts` (modified)
- `tests/unit/diagnostico/deletion-email.test.ts` (modified)
- `tests/unit/diagnostico/palette-email.test.ts` (new)
- `tests/unit/diagnostico/fixtures/email-before-palette.json` (new, golden masked copy of the e-mails before the change)

**Diagram:**

```mermaid
flowchart LR
    Palette["lib/diagnostico/palette.js (RF-01)"] -->|"COLORS"| DiagEmail["lib/diagnostico/diagnosis-email.ts"]
    Palette -->|"COLORS"| DelEmail["lib/diagnostico/deletion-email.ts"]
    DiagEmail -->|"escapeHtml"| DelEmail
    DiagEmail --> Html["html with inline flat colors"]
    DelEmail --> Html
    Palette -->|"COLORS, PAIRS"| Guard["tests/unit/diagnostico/palette-email.test.ts"]
    Helper["tests/unit/diagnostico/palette-guard.ts (RF-01)"] --> Guard
    Html --> Guard
    Golden["fixtures/email-before-palette.json"] --> Guard
```

**Patterns followed:**
- Pure string templates with inline `style=""` and a 600 px table layout: `lib/diagnostico/diagnosis-email.ts` and `deletion-email.ts` (observed).
- `@/` alias imports and Vitest unit tests under `tests/unit/diagnostico/` with the `vmThreads` pool and no database (`vitest.config.mts`, observed in research.md).
- One guard test per consumer feature, using the RF-01 helper (`research.md`, item 11).
- Tests named after the behavior, double quotes, 2-space indent (observed).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| How the templates read colors | `import { COLORS } from "./palette"` and interpolate `${COLORS.role}` in the existing template strings | A local `const` map of hex per file | A local map would be a second source of hex and fail the guard; interpolation keeps the HTML shape identical and the diff small |
| How to prove "only colors changed" | A golden JSON captured from the current code before any edit: subject, plain text and HTML with every hex replaced by a placeholder; the test compares the new output with every hex masked | Compare only subject and text | Masked HTML also proves layout, sizes and texts are unchanged; the cost is one fixture file that must be generated before the templates are touched |
| How to read colors from the HTML | A regex over the declarations `color`, `background`, `background-color` and `border*` inside `style=""` values, taking hex, `rgb(`, `hsl(` and color names; each must equal a value of `COLORS` (case-insensitive) | A full CSS/HTML parser | No new dependency (the `dependencies` gate would apply); the templates are small and generated, so a regex is enough and a new unsupported syntax fails closed |
| Test-mode variant | Same HTML as the normal e-mail (existing equality test) plus the guard renders it and runs the same check | A separate color assertion for the variant | Cheap; the variant cannot drift silently |
| Propagation proof (cross-feature criterion) | In the guard test, `vi.resetModules()` and `vi.doMock` of the palette module with a changed `action` value, then re-import the templates and assert the new value appears | Edit `palette.js` in a temporary copy on disk | `vi.doMock` touches no file and no RF-01 test; it is `(inferred)` to work with the `vmThreads` pool and must be confirmed when writing the test (fallback: a second test file with a hoisted `vi.mock`) |
| Shared template code | Not extracted | A shared `email-layout.ts` | Extraction is a refactor with its own flow; both files keep their repeated styles |

**Assumptions** (every item is a review point; policy rows are from the batch Auto-Accept policy of `spec-writer`):
- A1 (policy row "Any interview question": recommended answer) Scope is the whole feature, no Core/Full split in the PRD.
- A2 (row "Anything the PRD and the code leave open": infer) `import { COLORS } from "./palette"` works as a named import of the CommonJS file through `esModuleInterop` and `palette.d.ts`. RF-01 decides and proves the import form `(inferred)`; if RF-01 exports only a default object, use `import palette from "./palette"` and `palette.COLORS`.
- A3 (same row) The seven `surface: "email"` pairs above are declared by RF-01 in `PAIRS`. If one is missing, the guard fails with a message naming it, and the fix belongs to RF-01 (RF-04 never edits `palette.js`). The `action` on `soft` ratio of about 4.7 is computed by hand and must be confirmed by the contrast test of RF-01 `(inferred)`.
- A4 (same row) The fixture path `tests/unit/diagnostico/fixtures/email-before-palette.json` (no `fixtures` folder exists today) and the guard file name `palette-email.test.ts` follow `research.md` item 11 `(inferred)`.
- A5 (same row) `COLORS.white` is `#ffffff` and the guard compares case-insensitively `(inferred)`.
- A6 (same row) The "8 old values" are the ones in `OLD_VALUES` of `palette-guard.ts` (RF-01); RF-04 does not copy the list. The old white `#ffffff` is not an old value (it stays).
- A7 (same row) The guard also scans the two source files for a hand-written hex; the existing guard of RF-01 (`design-tokens.test.ts`) scans only the web folders today `(inferred: RF-01 may extend it to `lib/diagnostico`; both checks may overlap and that is fine)`.
- A8 (same row) The hover role `actionHover` is not used: e-mails have no hover state.
- A9 (same row) The PDF-only and web-only roles (`decoration`, `GRADIENT`) are not used by e-mails.

Traceability: PRD RF-04 Consumes -> Section 1 Scope (input contract); Capabilities -> Requirements / Business Rules (mapping table, rules 1 to 6); Experience -> Requirements / UX Flows; Section 9 per-feature criteria -> Section 7; cross-feature criteria 2 and 4 -> Section 7 hand-off tests. The PRD has no Error Handling block for RF-04, so the error handling above is `(inferred)`.

## 4. Component Overview

Backend (pure templates)

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/diagnosis-email.ts` | Modified | Diagnosis e-mail template | Import `COLORS`; replace the 15 hex occurrences in the HTML by roles; rewrite the header comment without hex; keep exports and text unchanged |
| `lib/diagnostico/deletion-email.ts` | Modified | Request and completion e-mail templates | Import `COLORS`; replace the 12 hex occurrences in `layout`, `renderDeletionRequestEmail` and `renderDeletionDoneEmail`; keep exports and text unchanged |

Tests

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/palette-email.test.ts` | New | Guard of the e-mail colors | Source scan for hex and old values; render the four HTML variants and check every color; masked golden comparison; failing-case proof; propagation test |
| `tests/unit/diagnostico/diagnosis-email.test.ts` | Modified | Behavior of the diagnosis template | Rewrite "uses the site colors" (lines 84 to 87) to assert the new roles |
| `tests/unit/diagnostico/deletion-email.test.ts` | Modified | Behavior of the deletion templates | Add a role test for the request and the completion e-mails |
| `tests/unit/diagnostico/fixtures/email-before-palette.json` | New | Golden of the e-mails before the change | Subject, text and masked HTML of the four variants, generated once from the pre-change code |

Not touched: `tests/live/resend-email.live.test.ts` (it imports `renderDiagnosisEmail` but asserts no hex, observed by search; it is never run).

## 5. API Contracts

Skipped: no endpoint, command or event is added or changed. The public function signatures are unchanged (see Section 1, Provides).

## 6. Data Model

Skipped: no storage change.

## 7. Testing Strategy

Everything is proven by unit tests with no database and no network (`fake`). The real Resend call is never made.

### Acceptance tests

| # | Criterion (PRD Section 9, RF-04) | Test (file, function) | Proof |
|---|---|---|---|
| 1 | Diagnosis e-mail: header bar `#4c1236`, button `#cc0f84` with white text, body `#6f677e`, titles `#1c132c`, page background `#f3f1f6`, none of the 8 old values | `tests/unit/diagnostico/diagnosis-email.test.ts`, test "uses the palette roles" (replaces "uses the site colors"): asserts the HTML contains `background:${COLORS.plum}` in the header cell, `background:${COLORS.action}` in the button cell with `color:${COLORS.white}`, `color:${COLORS.muted}`, `color:${COLORS.ink}` and `background:${COLORS.soft}`; and `tests/unit/diagnostico/palette-email.test.ts`, test "the diagnosis e-mail has none of the old values" (uses `findOldValues`) | fake |
| 2 | Deletion request and completion e-mails use the same roles, none of the 8 old values | `tests/unit/diagnostico/deletion-email.test.ts`, tests "the confirmation e-mail uses the palette roles" and "the completion e-mail uses the palette roles"; `palette-email.test.ts`, test "the deletion e-mails have none of the old values" | fake |
| 3 | Same inputs: subject, plain text, links and texts are the same | `palette-email.test.ts`, test "subject, text and masked html equal the e-mails before the palette" (compares the four variants with `fixtures/email-before-palette.json`; hex masked, so layout, texts and links must be equal). The existing tests of both files stay unchanged and green | fake |
| 4 | Every color is an inline flat value, no gradient or external style sheet | `palette-email.test.ts`, test "the e-mails use only inline flat colors" (no `<style`, `<link`, `@import`, `url(`, `gradient`; every color declaration is inside a `style` attribute) | fake |

Also in `palette-email.test.ts`:
- "the e-mail templates hold no hand-written hex" scans `lib/diagnostico/diagnosis-email.ts` and `lib/diagnostico/deletion-email.ts` with `findHex` and `findOldValues` (comments included).
- "every color in the e-mail HTML is a role of COLORS" renders the diagnosis e-mail (normal, test mode, with `privacyUrl`), the deletion request e-mail and the deletion completion e-mail, parses every color and asserts each is a value of `COLORS` (case-insensitive).
- "the e-mail text and background pairs are declared in PAIRS with surface email" derives the pairs from the seven in Section 1 and asserts each exists in `PAIRS` with `surface: "email"` and `min` of 4.5.
- "the guard fails when an old value comes back" (the failing-case proof): applies the same scan function to a copy of the rendered HTML in which `COLORS.plum` is replaced by the old navy, and to a copy of the source text with a hex added, and asserts the scan reports the file, the value and the role to use. It also asserts the real, unmodified output reports nothing. This is a deterministic reproduction that edits no file. During implementation the guard is also seen failing on the real templates before the change (red), then passing after (green); the red run is recorded in the plan phase 1.

### Hand-off tests (cross-feature)

| Criterion (Section 9, cross-feature) | Provider -> consumer | Test |
|---|---|---|
| "Given the palette file of RF-01, when a color value in it is changed in a test copy, then the PDF (RF-03) and both e-mails (RF-04) show the new value, and the Tailwind theme (RF-02) too" (the e-mail part) | RF-01 -> RF-04 | `palette-email.test.ts`, test "a changed palette value reaches the diagnosis and deletion e-mails": mocks the palette module with a different `action` and `plum`, re-imports the templates and asserts the new values appear in the HTML and the old ones do not. The real `palette.js` is not mocked in any other test |
| "Given the palette file of RF-01, when the diagnosis e-mail and the deletion e-mails (RF-04) render, then every color in their HTML is one of the roles of the file" | RF-01 -> RF-04 | `palette-email.test.ts`, test "every color in the e-mail HTML is a role of COLORS" (above), against the real palette file |

The PDF, Tailwind theme and web parts of the first criterion are covered by the hand-off tests of RF-03 and RF-02. The provider side (RF-01) of both criteria is "Covered by the hand-off test of RF-04, implemented after RF-01" (nothing is planned in RF-01 for them).

### Live check

Live check: not applicable. No criterion depends on a model provider or an agent. The real Resend call is never made for this feature: `tests/live/resend-email.live.test.ts` exists but is never run here (it needs the owner's approval and a development-mode key, and the project forbids running `npm run test:live` without it). The templates are pure, so the rendered HTML is the complete evidence.

### Verification script

Verification script: not applicable as a criterion. No acceptance criterion depends on a running application: the e-mails are strings checked by unit tests. A short manual step is offered (optional, not a criterion, not required by `verify-feature`):
1. In a scratch script or a Vitest one-off, render `renderDiagnosisEmail` with the test input and write `.html` to a file in the scratch directory (never in the repository).
2. Open that file in a browser with a 600 px wide window and look at it: plum header with white "Millena Barreto", pink button with white label, pink kicker and links, soft outer background and footer.
3. Repeat for `renderDeletionRequestEmail` and `renderDeletionDoneEmail`.
Real e-mail clients are not available here; the check is only a visual sanity pass.

### Test data and fixtures

- The shared test inputs already in `diagnosis-email.test.ts` (`INPUT`) and `deletion-email.test.ts` (`LINK`, `POLICY`).
- `tests/unit/diagnostico/fixtures/email-before-palette.json`, generated from the unchanged templates (phase 1 of the plan) for: diagnosis normal, diagnosis test mode, diagnosis with `privacyUrl`, deletion request and deletion completion. Each entry holds `subject`, `text` and `htmlMasked` (every `#hex` replaced by `#`). It holds no personal data (names and links are the test inputs).

### Not tested here

- Rendering in real e-mail clients (Gmail, Outlook, Apple Mail): not available; the flat inline styles are the compatibility measure.
- Contrast math: owned by the contrast test of RF-01; RF-04 only requires the pairs to be declared.
- Web and PDF colors: RF-02 and RF-03.
- E-mails already sent: unchanged by definition (nothing to test).
