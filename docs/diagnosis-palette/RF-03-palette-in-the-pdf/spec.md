# RF-03. Palette in the PDF: Technical Specification

PRD: docs/prd/PRD-Diagnosis-Palette.md · Scope covered: Core · Complexity: simple

## 1. Technical Overview

**What:** the PDF of the diagnosis (`lib/diagnostico/diagnosis-pdf.tsx`) stops using its own color constant and reads the roles of the single palette file of RF-01 (`COLORS` from `lib/diagnostico/palette.js`). The cover and the closing page become flat plum, highlights become the pink of the site, titles and body text use the new ink and muted colors. Only colors change.

**Why:** today the PDF holds four hex values in `PDF_COLORS` (line 15) plus one hand-written `#e5e7eb` in `barTrack` (line 112). RF-01 makes `palette.js` the only diagnosis file with hex, so the PDF must read it, and a test must prove that no old value or stray hex remains and that every color really drawn in a rendered PDF is a role of the palette.

**Scope:**

**Included:**
- Remove `PDF_COLORS` and the hex `#e5e7eb`; every color comes from `COLORS` (RF-01). Flat colors only, no gradient.
- Remap the style entries listed in Section 3 (Mapping table).
- Input contract (Consumes, from RF-01): `COLORS` { action, actionHover, decoration, ink, muted, plum, soft, blush, white } and `PAIRS` (each `{ fg, bg, min, surface }`, surface `"web" | "pdf" | "email"`). The PDF uses the `"pdf"` pairs.
- A new guard test `tests/unit/diagnostico/palette-pdf.test.ts` (source scan plus a real PDF read with pdfjs), using the RF-01 helper `tests/unit/diagnostico/palette-guard.ts`.
- Output contract (Provides): none; RF-03 provides nothing to other features.

**Deferred:** none (the PRD has no Full Scope split for RF-03).

**Excluded:** the web screens (RF-02), the e-mails (RF-04), `palette.js`, `palette.d.ts`, `tailwind.config.js`, `app/globals.css`, `CLAUDE.md`, `design-tokens.test.ts` and `palette-guard.ts` (all RF-01). Fonts, sizes, margins, photos, covers in `assets/pdf-images` and `assets/pdf-gallery`, page order and page count. Stored PDFs are never regenerated.

**Requirements / Business Rules:**
- Page count stays 9 with the full gallery and 8 without; the size cap `DIAGNOSIS_PDF_MAX_BYTES` (5 MB) still holds for the heaviest combination.
- Small text on a white page uses `ink`, `muted` or `action`; small text on a plum page uses `white` or `blush`. `action` on plum is about 2.7:1 `(inferred, not run)` and is forbidden for small text.
- Large text (Bebas 64 style name, 54 cover title) needs 3:1; `action` on white is 5.29:1.
- Every text and background pair drawn must exist in `PAIRS` with surface `"pdf"` and a ratio of at least its `min`.
- A PDF generated and stored before the change is not touched; the new colors apply to diagnoses generated after it `(inferred, PRD)`.

**Requirements / UX Flows:** the customer opens a PDF with a plum cover, pink highlights and purple-ink text. Pages and photos are where they were.

**Error Handling:** no new failure case. A palette role that is missing is a typecheck error (`palette.d.ts` of RF-01), caught before a paid diagnosis. The existing behavior that a missing style image never fails a diagnosis is unchanged.

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/diagnosis-pdf.tsx` (modified)
- `tests/unit/diagnostico/palette-pdf.test.ts` (new)
- Read only: `lib/diagnostico/palette.js`, `palette.d.ts` and `tests/unit/diagnostico/palette-guard.ts` (RF-01), `tests/unit/diagnostico/pdf-gallery-helpers.ts`

```mermaid
flowchart LR
    Palette["lib/diagnostico/palette.js (RF-01)"] -->|"COLORS"| Pdf["lib/diagnostico/diagnosis-pdf.tsx"]
    Pdf --> Render["renderToBuffer"]
    Render --> File["PDF bytes"]
    File -->|"pdfjs operator list"| Test["tests/unit/diagnostico/palette-pdf.test.ts"]
    Pdf -->|"source text"| Test
    Palette -->|"COLORS, PAIRS"| Test
    Guard["tests/unit/diagnostico/palette-guard.ts (RF-01)"] --> Test
```

**Patterns followed:**
- Style entries in one `StyleSheet.create` block: `lib/diagnostico/diagnosis-pdf.tsx:77`.
- A real PDF rendered with `renderToBuffer` and read with `pdfjs-dist/legacy/build/pdf.mjs` (`getOperatorList`): `tests/unit/diagnostico/pdf-gallery-helpers.ts` and `pdf-gallery-pages.test.ts` (`registerPdfFonts()` then `renderToBuffer`).
- Test content from `compose(predominant, secondary, longest)` in `pdf-gallery-helpers.ts`.
- Guard tests per consumer feature that use the RF-01 helper: research.md pattern 11.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where colors come from | `import { COLORS } from "./palette"` in the PDF file | Copy the values into the PDF | One more import; no second source of hex |
| Small text on plum | `blush` or `white`, never `action` | `action` everywhere | Two kicker styles (white page, plum page) instead of one |
| Proof of colors | Read fill and stroke colors from the pdfjs operator list of a real PDF | Only scan the source | A real render needs about a few seconds; proves what the file really draws |
| Rasterizing | Not used | Convert pages to images and sample pixels | `pdftoppm` is not installed on this machine, so colors are proven from the drawing instructions, not by looking |

**Mapping of the style entries read in `diagnosis-pdf.tsx` (old to new role):**

| Style entry (line) | Used on | New color |
|---|---|---|
| `page` (78) background, text | pages 2 to 8 | background `white`, text `muted` |
| `coverPage` (79) | cover | background `plum`, text `white` |
| `kicker` (82) | white pages | `action` |
| new `kickerOnPlum` (inferred) | cover kicker, closing "Com carinho," | `blush` |
| `coverTitle` (83) | cover | `white` |
| `coverName` (85) | cover | `blush` (24 px semibold on plum, was accent) |
| `coverNote` (86) | cover | `white` |
| `heading` (87) | pages 4 to 8 | `ink` |
| `styleName` (88) | pages 2 and 3, Bebas 64 | `action` (large text) |
| `percent` (89) | pages 2 and 3 | `ink` |
| `rule` (90) | under headings | `action` bar |
| `coverShade` (95) | over the cover photo | `plum`, `opacity: 0.78` unchanged `(inferred)` |
| `thumbCaption` (99) | page 4 | `action` |
| `thumbName` (100) | pages 4 and 8 | `ink` |
| `strong` (109), `barLabel` (111), `barValue` (113), `subheading` (117) | white pages | `ink` |
| `barTrack` (112) | page 4 | `soft` (replaces `#e5e7eb`) |
| bar fill, predominant (311) | page 4 | `action` |
| bar fill, other styles (311) | page 4 | `muted` `(inferred; was the old secondary text color, 4.78:1 on soft)` |
| `bullet` (115) in `List` | white pages | `action` (small text on white, 5.29:1) |
| new `ctaBullet` (inferred) | closing page list | `blush` (the shared `bullet` is `action`, 2.7:1 on plum, so it cannot be reused there) |
| `closing` (118) | last page | background `plum`, text `white` |
| `wordmark` (119), `ctaTitle` (121), `ctaIntro` (122), `ctaItemText` (124), `ctaButtonText` (127) | closing page | `white` |
| `cta` (120) border | closing page | `decoration` (non-text border, about 3.6:1 on plum `(inferred, not run)`; `action` would be 2.7) |
| `ctaButton` (125) background | closing page | `action` with `white` text (5.29:1) |
| `ctaButtonOutline` (126) border | closing page | `white` |
| `closingNote` (128) | closing page | `blush` |

The PRD names "separators become blush": the PDF has no separator element today, so no style changes for it. `blush` is used for the text and bullets on plum, and for nothing else `(inferred)`.

**Pairs the PDF needs in `PAIRS` with surface `"pdf"` (RF-01 must declare them; if one is missing the guard test fails naming it):**
- `muted` on `white` (4.5), `ink` on `white` (4.5), `action` on `white` (4.5, covers kicker, caption, bullets and the large style name)
- `white` on `plum` (4.5), `blush` on `plum` (4.5, about 11.8:1 `(inferred, not run)`), `white` on `action` (4.5, button label)
- `decoration` on `plum` (3, the CTA border; non-text)

**Assumptions (`(inferred)` unless stated):**
- Auto-Accept, open question "which role for the bar fills of non-predominant styles": recommended answer `muted`; policy row: take the recommended default.
- Auto-Accept, "small text on plum": `blush` (PRD Capabilities states it for the kicker); extended to `coverName`, `ctaBullet` and `closingNote` (policy row: apply the PRD rule to every same-case element).
- Auto-Accept, "CTA border color": `decoration` instead of `action` because of the 3:1 border rule (policy row: take the safer default that meets the PRD contrast rule).
- The cover text sits over a photo darkened by `plum` at 0.78; the contrast is computed against flat `plum`, as the PRD does.
- Names `kickerOnPlum` and `ctaBullet` for the new style entries; the implementer may choose others.
- pdfjs operator names are given in Section 7 and are to be confirmed by the implementer in pdfjs-dist 6.5.
- Traceability: PRD RF-03 Consumes and Capabilities feed Sections 1 and 3; PRD Section 9 RF-03 and the cross-feature criteria feed Section 7; PRD Experience feeds Section 1 UX.

## 4. Component Overview

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/diagnosis-pdf.tsx` | Modified | The PDF document | Remove `PDF_COLORS` and the header comment about old tokens; import `COLORS`; remap the style entries of Section 3; add `kickerOnPlum` and `ctaBullet`; replace the inline bar fill and `barTrack` colors |
| `tests/unit/diagnostico/palette-pdf.test.ts` | New | Guard test of the PDF colors | Scan the source; render a PDF; read fill and stroke colors from pdfjs; assert roles, cover and closing backgrounds, pair coverage |

## 5. API Contracts

Not applicable: no endpoint, command or public function changes. `PDF_COLORS` is exported today but used only inside `diagnosis-pdf.tsx` (research pattern 5), so removing it breaks no caller `(the implementer confirms with a search and the typecheck)`.

## 6. Data Model

Not applicable: no storage change.

## 7. Testing Strategy

**Reading colors with pdfjs `(inferred; the implementer confirms the names and the argument format in pdfjs-dist 6.5)`:** for each page, `getOperatorList()`; walk `fnArray` and `argsArray`; track `OPS.setFillRGBColor` and `OPS.setStrokeRGBColor` (arguments may be `[r, g, b]` in 0 to 255 or a `#rrggbb` string; normalize to lowercase `#rrggbb`), also `OPS.setFillColorN`/`setStrokeColorN` if present, with `OPS.save`/`OPS.restore` as the existing `paintedBoxes` does. A color counts as used when a paint operator follows it (`OPS.fill`, `OPS.eoFill`, `OPS.stroke`, `OPS.fillStroke`, `OPS.constructPath` with a paint, or `OPS.showText`). The opacity of the cover shade is read from `OPS.setGState`. The cover page background is the first painted fill of page 1 whose rectangle covers the whole page (595.28 by 841); the closing page background is the same on the last page. The PDF cannot be rasterized on this machine (`pdftoppm` is not installed), so no screenshot is taken.

**Acceptance tests** (file `tests/unit/diagnostico/palette-pdf.test.ts`; helpers `compose`, `registerPdfFonts` and `renderToBuffer` as in `pdf-gallery-pages.test.ts`):

| PRD Section 9 criterion (RF-03) | Test function | Proof |
|---|---|---|
| Cover background is `#4c1236`, none of the 8 old values appears | `cover page background is the plum and no old value is drawn` | fake |
| Titles `#1c132c`, body `#6f677e`, highlights on white `#cc0f84`, highlights on cover `#f3dbef` | `text colors follow the roles` (checks the fill used for the first text of each kind: heading, paragraph, kicker on page 2, kicker on the cover) | fake |
| Same page count (9 and 8) and same photos in the same order | `page count and painted images are unchanged`: 9 pages with the full gallery, 8 without; uses `paintedImages` and `countsOf` and compares with the values the existing tests assert (`pdf-gallery-pages.test.ts`), which must keep passing unedited | fake |
| Heaviest combination is 5 MB or less | Covered by the existing `heaviestSelection` test in the PDF size suite (`tests/unit/diagnostico/pdf-gallery-pages.test.ts` and `tests/integration/diagnostico/generation-pdf.test.ts`), which must pass unchanged; colors add no bytes of note | fake |
| A PDF generated before the change is unchanged | Not a code path: nothing reads or rewrites stored PDFs, and the diff touches no storage code. Proof: `no stored PDF is regenerated` greps `lib/` and `app/` for any call that re-renders by stored order (none expected); otherwise listed under Not tested here | fake |

Additional guard tests in the same file:
- `diagnosis-pdf.tsx has no hex and no old value`: reads the source and uses `findHex` and `findOldValues` from `palette-guard.ts`; both must return nothing, and the source must not contain `PDF_COLORS` or `#e5e7eb`.
- `the scanner catches an old value` (reproduction): runs the same scanners on an in-memory copy of the source with `#10151f` put back and expects a hit; proves the guard fails on a reproduction. The implementer also does it once by hand in the real file and records fail then pass in the commit message.
- `every drawn color is a role of the palette`: renders a PDF with `compose` (full gallery, predominant and secondary chosen so all pages appear), collects every fill and stroke color of every page and asserts each is one of `Object.values(COLORS)`; none of the 8 old values (`OLD_VALUES`) appears; the sets differ per page type (page 2 draws `white`, `action`; the cover draws `plum`, `blush`, `white`).
- `every text and background pair is declared for the PDF`: for each page, pairs the test derives (text colors of the page against the page background; cover and closing against `plum`) are looked up in `PAIRS` filtered by surface `"pdf"`; a missing pair fails with the pair named.

**Hand-off tests (RF-03 is the consumer of RF-01):**
- Criterion "when a color value in the palette file is changed in a test copy, the PDF shows the new value": `a changed palette value reaches the PDF` in `tests/unit/diagnostico/palette-pdf.test.ts`. It replaces the `plum` value through a module mock of `@/lib/diagnostico/palette` `(inferred; vi.mock under the vmThreads pool, the implementer confirms it works for a CommonJS file, otherwise copies the file to a temp folder)`, renders, and asserts the cover background is the new value. The real palette file, not a fake contract, is the base.
- Criterion "when the PDF is rendered, every color in its drawing instructions is one of the roles of the file": `every drawn color is a role of the palette` above.

**Live check:** not applicable. No model provider, agent or paid provider is called (no AbacatePay, no Resend); the PDF is rendered locally.

**Verification script:** not applicable. No criterion depends on the DOM; the colors are proven from the PDF drawing instructions read with pdfjs. The PDF cannot be rasterized on this machine because `pdftoppm` is not installed, so a visual check is not offered.

**Test data and fixtures:** `compose` from `pdf-gallery-helpers.ts` (content from `docs/questions/RF-07-diagnosis-content-and-pdf-generation/content-source.json`), real fonts in `assets/pdf-fonts`, real images and gallery in `assets`.

**Not tested here:** the appearance of the cover text over the photo (the shade is read, the pixels are not); the contrast of every web and e-mail pair (RF-01, RF-02, RF-04); that a stored PDF opens unchanged beyond the absence of any regeneration path.
