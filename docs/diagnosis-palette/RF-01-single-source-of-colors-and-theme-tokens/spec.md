# RF-01. Single Source of Colors and Theme Tokens: Technical Specification

PRD: docs/prd/PRD-Diagnosis-Palette.md · Scope covered: Core · Complexity: medium

## 1. Technical Overview

**What.** One CommonJS module, `lib/diagnostico/palette.js` (with `palette.d.ts`), becomes the only diagnosis file that holds hex values. It exports the roles (`COLORS`), the plum gradient (`GRADIENT`) and the declared text/background pairs with their minimum contrast (`PAIRS`). The Tailwind theme reads it and exposes the roles as new color names plus a `plum-gradient` background image. Three diagnosis-only CSS classes (`.btn-action`, `.diag-input`, `.diag-textarea`) are added to `app/globals.css`. A guard helper and an extended `design-tokens.test.ts` lock the rule. The project `CLAUDE.md` rule and its enforcement row are rewritten. No screen, PDF or e-mail changes by itself.

**Why.** The web, the PDF and the e-mails must never disagree on a color. `tailwind.config.js` is plain Node CommonJS, while the PDF and e-mails are TypeScript, so the shared file must be loadable by both. The old site tokens (`primary`, `secondary`, `accent`) are used by the main site and cannot change, so the diagnosis needs new names next to them.

**Scope.**

**Included:**
- The palette file, its types, the Tailwind theme additions, the three diagnosis classes in `app/globals.css`, the guard helper, the new tests in `design-tokens.test.ts`, the `CLAUDE.md` rewrite.
- Output contracts (Provides, for RF-02, RF-03, RF-04): `COLORS`, `GRADIENT`, `PAIRS` (Section 5), the theme color names `action`, `action.hover`, `decoration`, `ink`, `muted`, `plum`, `soft`, `blush`, the `plum-gradient` token, the classes `btn-action`, `diag-input`, `diag-textarea`, and the guard helper `tests/unit/diagnostico/palette-guard.ts`.
- Input contracts (Consumes): none (PRD Section 8: no dependencies).

**Deferred:** none (Core only; the PRD has no Full Scope for this feature).

**Excluded:** changing any component, page, PDF or e-mail (RF-02, RF-03, RF-04); changing `primary`, `secondary`, `accent`, `.btn-accent`, `.input`, `.textarea` or `.active` (the main site uses them); the `error` red (stays the Tailwind red-600/red-50 classes, unchanged, not in the palette file); scanning the PDF and e-mail files and forbidding old classes in web components (RF-02, RF-03 and RF-04 add their own guard tests with the helper).

**Requirements / Business Rules.**
- Roles and values: `action` #cc0f84, `actionHover` #a80b6b (inferred, see Section 3), `decoration` #ee169b, `ink` #1c132c, `muted` #6f677e, `plum` #4c1236, `soft` #f3f1f6, `blush` #f3dbef, `white` #ffffff.
- Gradient: from #71184f, via #4c1236, to #200b18, 135 degrees, css `linear-gradient(135deg, #71184f 0%, #4c1236 50%, #200b18 100%)` (inferred string format).
- `decoration` never carries text (white on it is 4.02:1): it is deliberately absent from `PAIRS`.
- `action` on `blush` is declared only as large text (min 3). It is 4.08:1, so never normal text.
- Minimums: 4.5 normal text, 3 large text (24 px, or 18.66 px bold) and control borders.
- The theme values must equal the palette values (same source, proven by test).

**Requirements / UX Flows.** No customer sees this feature. A developer picks a role by name; a wrong hex, an old value or an old token in a guarded file fails a unit test whose message names the file and the role to use.

**Error Handling.**
- A color in `palette.js` that is not a 6-digit hex, or a pair that references a missing role, fails the palette tests (detection: unit test; response: message naming the entry).
- A pair below its minimum fails the contrast test naming the pair and the measured ratio.
- A hex outside `palette.js` fails the scan naming the file and the match. Nothing is logged at runtime; this feature adds no runtime code path beyond reading constants.

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/palette.js`, `lib/diagnostico/palette.d.ts` (new)
- `tailwind.config.js` (modified)
- `app/globals.css` (modified, additions only)
- `tests/unit/diagnostico/palette-guard.ts` (new helper)
- `tests/unit/diagnostico/design-tokens.test.ts` (modified)
- `tests/unit/diagnostico/palette.test.ts` (new, tests of the module itself) (inferred)
- `CLAUDE.md` (modified)

**Diagram:**

```mermaid
flowchart LR
    Dev["Developer"] --> Pal["lib/diagnostico/palette.js"]
    Pal --> Types["lib/diagnostico/palette.d.ts"]
    Pal -->|"require"| TW["tailwind.config.js"]
    TW --> CSS["app/globals.css new classes"]
    Pal -->|"import"| Later["PDF and e-mails (RF-03, RF-04)"]
    TW --> Web["Diagnosis screens (RF-02)"]
    Pal --> Test["design-tokens.test.ts"]
    Guard["palette-guard.ts"] --> Test
    Guard --> Consumers["Guard tests of RF-02, RF-03, RF-04"]
    Test -->|"fails on drift"| Dev
```

**Patterns followed:**
- Tailwind config is CommonJS `module.exports` and the tests load it with `createRequire` (`tailwind.config.js`, `tests/unit/diagnostico/design-tokens.test.ts`).
- Diagnosis constants live in `lib/diagnostico/*` and are imported with the `@/` alias (`lib/diagnostico/constants.ts`).
- Classes are declared in `@layer base` of `app/globals.css` with `@apply`.
- Unit tests under `tests/unit/diagnostico/*.test.ts`, Vitest `vmThreads` pool, 2-space indent, double quotes (research Layer 1).
- Folder scans by a `walk()` over `.ts .tsx .js .jsx .css` (`design-tokens.test.ts`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Module format | `palette.js` with `module.exports`, plus `palette.d.ts` | A `.ts` file compiled for Tailwind; JSON | The config needs plain `require`; a `.ts` file cannot be required by Node without a loader. JSON cannot hold `GRADIENT.css` derivations or documentation comments. The cost is a hand-kept `.d.ts` (a test keeps it honest through the typecheck). |
| TypeScript import (inferred) | Named imports: `import { COLORS, GRADIENT, PAIRS } from "@/lib/diagnostico/palette"`. `palette.d.ts` declares the named exports and TypeScript prefers `.d.ts` over `.js`; `esModuleInterop` (already on) also allows the default import | Default import `import palette from ...` | Named imports read better and tree-shake in intent; Node `module.exports = { COLORS, ... }` is a plain object, so webpack, Vitest and `tsc` all see the same names. Proven by `npm run typecheck` (a type-only probe in the test file) and by a Tailwind build (`npx tailwindcss -i app/globals.css -o <scratch>/out.css`) that must contain the new classes, plus the CI `next build`. |
| `actionHover` shade (inferred) | #a80b6b (a darker, same-hue shade of #cc0f84); white on it is 7.18:1 | #b00d70 (6.69:1) | The brief asks for at least 5.29 (the contrast of white on `action`); a clear step down is visible on hover and still above `action`. Tested as `>= 5.29`. |
| Exact `PAIRS` (inferred) | 16 entries, listed below | Only the 10 required | The extra entries (muted border, action focus border, white on `actionHover`, blush on plum small text) are the control-border and hover cases RF-02 uses; having them declared lets the guards reuse them |
| New diagnosis classes | `.btn-action`, `.diag-input`, `.diag-textarea` added to the same layer; old classes untouched | Editing `.btn-accent`, `.input` | The main site uses `.btn-accent` (`components/Work/Work.jsx`) and the site keeps its look; RF-02 later switches the diagnosis to the new classes. `.input` and `.textarea` are unused by the site `(verify when implementing)` but stay untouched anyway, to keep the change purely additive |
| Where hex may live | Only `palette.js`; the CSS classes use theme names (`bg-action`, `border-muted`) | A hex in the CSS | Keeps "one file" true, so the css scan has no exceptions beyond the old `.input` / `.textarea` lines |
| Guard scope of RF-01 | RF-01 scans the web folders (already hex-free) and `lib/diagnostico` except the PDF and e-mail files; consumers add their own guard tests | One big guard in RF-01 | RF-01 stays green alone while RF-03 and RF-04 are not done; no file is edited by two features |
| `error` red | Not in the palette | Add `error` | The PRD says unchanged; Tailwind red classes are not hex, so they pass the scans |

**`PAIRS` contents (inferred):** each `{ fg, bg, min, surface }`, `fg` and `bg` being role names.
1. ink on white, 4.5, web
2. muted on white, 4.5, web
3. muted on soft, 4.5, web
4. white on action, 4.5, web
5. white on actionHover, 4.5, web
6. action on white, 4.5, web
7. action on soft, 4.5, web
8. white on plum, 4.5, web
9. white on plum, 4.5, pdf
10. white on plum, 4.5, email
11. blush on plum, 4.5, pdf
12. white on the gradient start (#71184f, key `gradientFrom`), 4.5, web
13. ink on soft, 4.5, web
14. action on blush, 3, web (large text only; the entry carries `largeText: true`)
15. muted on white, 3, web (control border)
16. action on white, 3, web (focus border of a control)

`surface` marks where a pair is first needed; consumers may use any pair. RF-03 and RF-04 never edit `palette.js`.

**Assumptions (Auto-Accept policy):**
- Recommended answer taken for every open question (policy row: "open question, take the recommended answer"): named imports, `actionHover` #a80b6b, the 16 pairs, the new test file `palette.test.ts`.
- Every `(inferred)` mark above (batch mode, no questions asked).
- Role names for JS keys are camelCase (`actionHover`); theme names are kebab/nested (`action.hover`) following the PRD.
- Traceability: PRD Section 6 RF-01 (Provides, Capabilities, Experience) informs Sections 1 to 5; Section 9 RF-01 criteria inform Section 7; Section 4 of the PRD (colors measured from the owner's screenshot) informs the values; research.md items 1, 7, 10, 11 inform the file ownership.

## 4. Component Overview

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/palette.js` | New | Single source of colors | Export `COLORS`, `GRADIENT`, `PAIRS` with `module.exports`; be the only diagnosis file with hex; comments explain each role |
| `lib/diagnostico/palette.d.ts` | New | Types | Declare `Role`, `Pair`, `COLORS`, `GRADIENT`, `PAIRS` as readonly |
| `tailwind.config.js` | Modified | Theme | `require("./lib/diagnostico/palette")`; add `action {DEFAULT, hover}`, `decoration`, `ink`, `muted`, `plum`, `soft`, `blush` to `theme.extend.colors` and `backgroundImage["plum-gradient"] = GRADIENT.css`; keep `primary`, `secondary`, `accent` literal and unchanged |
| `app/globals.css` | Modified | Diagnosis classes | Add `.btn-action`, `.diag-input`, `.diag-textarea` in the `@layer base` block, no hex, existing rules untouched |
| `tests/unit/diagnostico/palette-guard.ts` | New | Guard helper | Export `OLD_VALUES`, `OLD_CLASSES`, `listFiles(dirs)`, `findHex(text)`, `findOldValues(text)`, `findOldClasses(text)` |
| `tests/unit/diagnostico/palette.test.ts` | New | Module tests | Shape of the exports, hex format, pair references, contrast, `actionHover` rule, types probe |
| `tests/unit/diagnostico/design-tokens.test.ts` | Modified | Rule lock | Keep font and site-token tests and the web hex scan; add theme, single-file, contrast and reproduction tests |
| `CLAUDE.md` | Modified | Project rule | Rewrite the color rule and its enforcement row |

The classes (target definitions, no hex):
- `.btn-action`: `@apply rounded-lg h-12 py-3 px-5 bg-action hover:bg-action-hover text-white;` (same geometry as `.btn`).
- `.diag-input, .diag-textarea`: `@apply w-full outline-none border border-muted focus:border-action rounded-lg placeholder:text-muted;` then `.diag-input { @apply h-12 px-[14px]; }` and `.diag-textarea { @apply resize-none p-[14px]; }` (same geometry as `.input`, `.textarea`).

The guard helper rules: `OLD_VALUES` = #937dad, #10151f, #475467, #f4f4f6, #e5e7eb, #e4e0ea, #d0d5dd, #667085. `OLD_CLASSES` = text-primary, text-secondary, text-accent, bg-accent, bg-primary, border-accent, ring-accent, ring-primary, btn-accent, and bare `input` / `textarea` as whole words inside `className` strings (the `find*` functions return the matches, never throw; tests turn them into messages). `findHex` matches `#` followed by 3, 4, 6 or 8 hex digits at a word boundary; it must not match URL fragments such as `#main` (inferred: require at least one digit or the exact length rule, the test of the helper covers `#main`, `#abc`, `#aabbcc`).

## 5. API Contracts

No HTTP endpoint. The public contract is the module (types in `palette.d.ts`), used by RF-02, RF-03, RF-04:

```ts
export type Role = "action" | "actionHover" | "decoration" | "ink" | "muted"
  | "plum" | "soft" | "blush" | "white";
export const COLORS: Readonly<Record<Role, string>>;
export const GRADIENT: Readonly<{ from: string; via: string; to: string; angleDeg: number; css: string }>;
export interface Pair { fg: Role | "gradientFrom"; bg: Role | "gradientFrom"; min: 3 | 4.5; surface: "web" | "pdf" | "email"; largeText?: boolean }
export const PAIRS: ReadonlyArray<Pair>;
```

Example values: `COLORS.action === "#cc0f84"`, `GRADIENT.css === "linear-gradient(135deg, #71184f 0%, #4c1236 50%, #200b18 100%)"`, `PAIRS[3] === { fg: "white", bg: "action", min: 4.5, surface: "web" }`. Errors: none at runtime (static data).

Theme contract: `theme.extend.colors.action.DEFAULT === COLORS.action`, `.action.hover === COLORS.actionHover`, `decoration`, `ink`, `muted`, `plum`, `soft`, `blush` equal their `COLORS` entries; `theme.extend.backgroundImage["plum-gradient"] === GRADIENT.css`. The guard helper contract is in Section 4.

## 6. Data Model

Not applicable: no storage change, no migration.

## 7. Testing Strategy

All criteria are proven `fake` (unit tests, no provider, no database).

**Acceptance tests** (Section 9, RF-01):

| # | Criterion | Test (file, function) | Proof |
|---|---|---|---|
| 1 | Theme exposes the roles with the file values and the gradient token | `design-tokens.test.ts`, `theme exposes every role with the value of palette.js`; `theme exposes the plum-gradient token` | fake |
| 2 | Site tokens unchanged | `design-tokens.test.ts`, `theme keeps primary secondary and accent values` (existing, kept) | fake |
| 3 | No hex outside the single file | `design-tokens.test.ts`, `diagnosis web files define no hex color` (kept), `palette.js is the only diagnosis file with hex` (scans `lib/diagnostico` except `diagnosis-pdf.tsx`, `diagnosis-email.ts`, `deletion-email.ts`, and the new-class lines of `app/globals.css`). The PDF and e-mail scan arrives in `palette-pdf.test.ts` and `palette-email.test.ts` | fake |
| 4 | Reproductions fail naming the file | `design-tokens.test.ts`, `guard fails on a hex written in a web component`, `guard fails on #937dad`, `guard fails on a hand-written #fff`, `guard fails on bg-accent in a diagnosis component` (each writes the text to a temporary file under the OS temp dir or runs the helper on a string, and asserts that the failure message names the file); `palette.test.ts`, `findHex ignores url fragments and finds short hex`. The "changed theme value" reproduction: `theme test fails when a value differs` runs the comparison function on a copy with one changed value. The consumer features also prove `bg-accent` against their real folders | fake |
| 5 | Pair contrast | `palette.test.ts`, `every normal-text pair reaches 4.5`, `every large-text pair and control border reaches 3`, `action on blush is declared only for large text`, `actionHover with white reaches 5.29`, `every pair references a declared role`; the luminance function is written in the test (WCAG formula) and checked on known values (white on black 21, white on #cc0f84 5.29) | fake |
| 6 | `CLAUDE.md` rule and row | `design-tokens.test.ts`, `CLAUDE.md names the single palette file and the enforcing tests` (reads `CLAUDE.md`, asserts it mentions `lib/diagnostico/palette.js`, `design-tokens.test.ts`, and that the old rule text "Do not add fonts or colors" is gone while "fonts" are still named) | fake |

Additional proofs of the technical decisions: `palette.test.ts`, `typed import compiles` (an import with named exports and a typed use, checked by `npm run typecheck`); the Tailwind build command above must succeed and its output must contain `.btn-action`, `.diag-input`, `.diag-textarea` and `bg-plum-gradient` when used (run in the plan, phase 2); `.btn-accent`, `.input`, `.textarea` and `.active` output is byte-identical in its rules to the master version (checked by a diff of the CSS rule text of the old classes, manual step).

**Live checks:** not applicable. No provider (no AbacatePay, no Resend, no model) is called; the feature is static data and tests.

**Verification script:** not applicable. No criterion depends on the DOM: nothing a user sees changes in this feature (screens are RF-02).

**Hand-off tests (cross-feature):** RF-01 is the provider of all four cross-feature criteria of PRD Section 9. Covered by the hand-off tests of RF-02 (web computed styles at 360 px and the theme following a changed value), RF-03 (every color of the PDF is a role) and RF-04 (every color of the e-mails is a role), implemented after this feature.

**Test data and fixtures:** none besides temporary files created and removed inside the test (`os.tmpdir()`), and strings. The "changed value" reproduction uses an in-memory copy of the palette, never a write to `palette.js`.

**Not tested here:** the PDF and e-mail files (RF-03, RF-04); the old classes in the web components (RF-02); the rendering of the new classes in a browser (RF-02 verifies them in use).
