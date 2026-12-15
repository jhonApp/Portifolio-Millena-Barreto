# RF-03. Larger Gallery in the PDF: Technical Specification

PRD: docs/prd/PRD-More-Gallery-Photos.md · Scope covered: whole feature (no Core/Full split) · Complexity: medium

## 1. Technical Overview

**What.** The diagnosis PDF (`DiagnosisDocument` in `lib/diagnostico/diagnosis-pdf.tsx`, rendered by `renderDiagnosisPdf`) draws the six gallery places that RF-01 selects, instead of the three it draws today. The 6 predominant looks go under the style text of page 2, the 3 pieces looks under the pieces list of page 5, the 6 predominant accessories under the accessories list of page 6, and the 4 secondary looks plus the 3 secondary accessories on page 7 under the secondary style label. A new inspiration page (page 8, before the closing page, which becomes page 9) shows up to 8 looks, 2 per style, each group labelled with the style name. Photos are shown whole (never cropped): each photo gets the width of its row and the height that its own manifest width and height give. The PDF stays at or under 5 MB (the size limit and the storage bucket limit move from 2 MB to 5 MB), and the page count grows by at most one.

**Why.** The photos and the selection already exist; pages 2, 3, 5, 6 and 7 keep roughly half of the page empty and the owner said images still feel missing (PRD Section 2). The current `GalleryRow` fixes the box of every photo (150 x 225 or 150 x 190 with `objectFit: "cover"`), which crops photos whose ratio differs (looks in the manifest range from 1.25 to 2.37 in height over width), and cannot hold 30 photos. Rows must therefore be sized from the photo ratio and from the free height of each page, with no ninth-page overflow.

**Scope.**

**Included:**
- Page 2 row of the 6 predominant looks, page 5 row of the 3 pieces looks, page 6 row of the 6 predominant accessories, page 7 rows of the 4 secondary looks and of the 3 secondary accessories, new inspiration page (PRD RF-03, Capabilities; shapes of the rows are decided in Section 3, decisions D1 to D3).
- A pure layout module that sizes a row so every photo is whole and the row fits the free height of its page.
- Whole photos, same width inside a row, no empty frame, no orphan title, no empty inspiration page.
- The size cap: `DIAGNOSIS_PDF_MAX_BYTES` from 2 MB to 5 MB, the storage bucket `diagnostics` limit to 5 MB (one new migration) and the existing fallback renderer using the new constant.
- Input contract (Consumes, from RF-01): `GallerySelection` and `LoadedGallery` with six places (names below), `GalleryImage` with `style`, `file`, `width`, `height`; the light copies read as bytes by `loadGalleryPhotos`. Names are those of `docs/more-gallery-photos/research.md` and are (inferred) until RF-01 is implemented: `predominantLooks` (6), `piecesLooks` (3), `predominantAccessories` (6), `secondaryLooks` (4), `secondaryAccessories` (3), `inspirationLooks` (up to 8, each photo carrying its style through `image.style`). `selectGallery` also takes the percentages (`percentages: content.percentages`, name (inferred)).
- Output contract (Provides): the PDF bytes (same `Uint8Array`), at most 9 pages; nothing new for other features.
- Cross-cutting: size and time limits (5 MB, 10 s render), no personal data in logs, site tokens only (`design-tokens.test.ts`), questionnaire versions 1 and 2 (integration suite).

**Deferred:** none.

**Excluded:** the selection rule, the places, the counts, the manifest and the route (RF-01); the result screen (RF-02); the cover page, the numbers page, the closing page and every text of the diagnosis; regenerating stored PDFs (PRD Section 7); captions, zoom or links on photos; new fonts or colors; page 3 stays as it is (no gallery on the secondary style page).

**Requirements / Business Rules.**
- Pages: 1 cover, 2 predominant, 3 secondary, 4 numbers, 5 pieces, 6 combinations and accessories, 7 guidance, 8 inspiration (new, only when at least one inspiration photo is readable), 9 closing (page 8 when there is no inspiration page).
- Row layout is a function of the photos in the row: with `ratio = height / width` of each photo (from the manifest), the row width of a photo is `min(maxWidth, floor(maxHeight / largestRatio))` and its height is `round(width * ratio, 2)`, so the tallest photo of the row is never higher than `maxHeight` and no photo is stretched or cropped. All photos of a row have the same width. A row of fewer photos keeps that width and is centered. The rows, in points (A4 usable width is 483.28), gap between photos, top margin 18:

| Row | Slots | Gap | maxWidth | maxHeight | Page |
|---|---|---|---|---|---|
| predominant looks | 6 | 6 | 75 | 190 | 2, under the style text |
| pieces looks | 3 | 10 | 150 | 260 | 5, under the list |
| predominant accessories | 6 | 6 | 75 | 180 | 6, under the list |
| secondary looks | 4 | 10 | 113 | 220 | 7, under the title |
| secondary accessories | 3 | 10 | 113 | 150 | 7, under the secondary looks |
| inspiration group | 2 | 10 | 112 | 235 | 8, two groups per line |

  The row widths never exceed the usable width (6 x 75 + 5 x 6 = 480; 4 x 113 + 3 x 10 = 482). These numbers are starting values (inferred) from an estimate of the free height of each page (about 220 pt on page 2, 270 on page 5, 245 on page 6, 530 on page 7, 650 on page 8); Phase 1 measures the real free height with the longest texts, and the worst-case tests of Section 7 are the proof. When a measurement says a row does not fit, `maxHeight` is lowered, never the page count raised.
- A row is one unit (`wrap={false}`); a title is kept with its row (`wrap={false}` on the wrapper), as on page 7 today.
- Page 7 title: "Para se inspirar também: {secondary label}" (existing text), shown once above the secondary looks and secondary accessories when either has a photo. Page 8 title: "Para se inspirar também" with the existing `heading` style; each group is labelled with the style label (`STYLE_LABELS`) in the existing `thumbName` style.
- Inspiration groups: one group per style, in the order the photos come in `inspirationLooks`; a group whose photos are all unreadable draws neither label nor row; the page is added only when at least one group has a photo.
- Photos are read with `loadGalleryPhotos` (RF-01) and passed as `{ data, format: "jpg" }`; a Windows path is never passed.
- Colors, fonts and radius only from `PDF_COLORS` and the existing styles (radius 4 as the current gallery).
- Limits: at most 5 MB (`DIAGNOSIS_PDF_MAX_BYTES`), at most one page more than today (9), render within `PDF_RENDER_TIMEOUT_MS` (10 s).

**Requirements / UX Flows.** The customer opens the PDF. Page 2: the style text and image, then a strip of 6 looks of her style. Page 5: the pieces, then 3 looks. Page 6: the accessories, then a strip of 6 accessories. Page 7: the guidance, then "Para se inspirar também: Romântico", 4 looks and 3 accessories of her second style. Page 8: "Para se inspirar também" and, for each of her other styles, the style name and 2 looks. Page 9: the consultancy offer. A style or place with no photos shows nothing: no frame, no title, no gap. The photos in each place are the same files, in the same order, as on the result screen.

**Error Handling** (PRD RF-03, Capabilities).

| Case | Detection | Response | Log or record |
|---|---|---|---|
| A selected photo is missing, empty or not a JPEG | `loadGalleryPhotos` skips it | The row closes up; the PDF is generated | `console.warn("pdf gallery: photo skipped", style, file)`, no personal data (existing) |
| Every photo of a row or group is unreadable | the loaded list is empty | The row, its title (page 7) or its group label (page 8) is not drawn | One line per skipped photo |
| No inspiration photo is readable | `inspirationLooks` empty after loading | Page 8 is not added; the PDF has 8 pages | Same |
| No attempt, gallery switched off (`gallery: false`) or selection fails | `chooseGallery` returns null | The PDF of before this change (8 pages, no gallery) | Existing `console.warn` when the selection throws |
| PDF with gallery over 5 MB | `renderWithGalleryFallback` compares the bytes with `DIAGNOSIS_PDF_MAX_BYTES` | Render again with `gallery: false` and deliver that PDF | Existing automation error "Gallery removed to fit the size limit." |
| Render exceeds 10 s or throws | existing `PdfRenderError` | Existing retry; the next attempt renders with `gallery: false` | Existing `RENDER_PDF` record |

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/diagnosis-pdf.tsx` (modified): rows on pages 2, 5, 6, 7, new inspiration page, `GalleryRow` replaced by the whole-photo row.
- `lib/diagnostico/pdf-gallery-layout.ts` (new): the row table and the pure sizing function.
- `lib/diagnostico/render-diagnosis-pdf.ts` (modified): `chooseGallery` passes the percentages to `selectGallery`.
- `lib/diagnostico/constants.ts` (modified): `DIAGNOSIS_PDF_MAX_BYTES` is 5 MB.
- `supabase/migrations/<timestamp>_diagnostics_bucket_5mb.sql` (new): the bucket limit.
- `lib/diagnostico/render-with-gallery-fallback.ts` (unchanged code; behavior follows the constant) and its comment about "2 MB" (modified comment only).
- Consumed, not modified: `lib/diagnostico/pdf-gallery-selection.ts`, `pdf-gallery-photos.ts` (RF-01), `pdf-gallery-manifest.ts`, `assets/pdf-gallery/**`. No file is shared with RF-02.

```mermaid
flowchart LR
    Gen["generation.ts"] --> Fallback["render-with-gallery-fallback.ts"]
    Fallback --> Render["renderDiagnosisPdf"]
    Render -->|"attemptId, styles, percentages"| Select["selectGallery (RF-01)"]
    Render -->|"gallery, galleryDir"| Doc["DiagnosisDocument"]
    Doc --> Photos["loadGalleryPhotos (RF-01)"]
    Photos -->|"readFileSync"| Files[("assets/pdf-gallery")]
    Doc --> Layout["pdf-gallery-layout.ts"]
    Layout -->|"width and height per photo"| Doc
    Doc --> Bytes["PDF bytes, 8 or 9 pages"]
    Bytes -->|"over 5 MB: gallery false"| Fallback
```

**Patterns followed:**
- One deterministic selection for screen and PDF, never shuffled in the PDF: `lib/diagnostico/pdf-gallery-selection.ts`, `render-diagnosis-pdf.ts` (`chooseGallery`).
- Photos as bytes, a missing photo never fails the render: `diagnosis-pdf.tsx` (`imageSource`, `GalleryRow`), `pdf-gallery-photos.ts`.
- Size fallback and test-only options (`imagesDir`, `galleryDir`, `renderer`): `render-with-gallery-fallback.ts`, `render-diagnosis-pdf.ts`.
- Real `@react-pdf/renderer` proved through `pdfjs-dist` (images and text per page): `tests/unit/diagnostico/pdf-gallery-helpers.ts` (`paintedImages`, `pageTexts`, `writeMarkerGallery`), `pdf-gallery-pages.test.ts`.
- ES5 target: `for..of` over arrays, no `matchAll` or iterator spreads (`tsconfig.json`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| D1. Shape of the page 2 and page 6 rows | One strip of 6 photos (75 pt wide) | 2 rows of 3 (the shape of the screen and of the PRD wording) | Two rows of 3 at a readable size need about 500 pt; page 2 has about 220 and page 6 about 245. A strip fits without a new page; photos are smaller than on the screen |
| D2. Where the 4 secondary looks and 3 secondary accessories go | Both on page 7 under "Para se inspirar também: {label}", as one row of 4 and one row of 3 | Accessories in page 6 ("combinations") as the PRD says; 2 rows of 2 looks | Page 6 cannot hold two accessory rows (about 245 pt free); page 7 has about 530 pt free. The order of each place is unchanged |
| D3. Where the 6 predominant looks go | Page 2 (cover image and text), the 3 pieces looks on page 5 (research resolution) | Keep the 3 looks on page 5 | Matches the screen places; the first 3 looks of an old attempt move from page 5 to page 2, accepted because stored PDFs are not regenerated |
| Whole photos | Width from the row table, height from the manifest ratio, `objectFit: "contain"` as a guard | Fixed box with `objectFit: "cover"` (today) | Rows have different heights; no photo is cropped (PRD: "never cropped") |
| Fit | Row width reduced until the tallest photo is at most `maxHeight` | A fixed width for all rows | A tall photo makes a row narrower (about 79 pt instead of 113 at ratio 2.37) but the page never overflows |
| Size cap | 5 MB constant and bucket limit, one migration | Keep 2 MB | Thirty photos can pass 2 MB (about 1.5 MB for the 8 photos of today's worst case plus 22 photos of 50 to 60 KB); with 2 MB the fallback would drop the whole gallery for the heaviest diagnoses |
| Fallback | Unchanged: with gallery over the limit, render again without it | An intermediate render with fewer photos | No new code path; the heaviest case is far below 5 MB so the fallback is a safety net |
| Inspiration page | A new `Page` rendered only when a readable inspiration photo exists; groups in two columns | Always render with a notice | PRD: not added when empty |
| Runtime page guard | None; worst-case tests (heaviest and tallest) are the guard | Count pages after render and drop the gallery | No extra code path; the content is published by the owner, listed as a risk |

**Assumptions.** Every Auto-Accept choice took the recommended answer (batch mode, one feature, no Core/Full split, the open points resolved as `research.md` recommends, except D1 and D2, which research.md did not size and which the page budget forces). RF-01 is not implemented; its names are used as given.

- (inferred) `GallerySelection` and `LoadedGallery` keys: `predominantLooks`, `piecesLooks`, `predominantAccessories`, `secondaryLooks`, `secondaryAccessories`, `inspirationLooks`; `selectGallery` takes `percentages`. If RF-01 names them differently, only the property names in this spec change.
- (inferred) The inspiration group order is the order of appearance of `image.style` in `inspirationLooks` (RF-01 orders styles by score, ties by `STYLES`).
- (inferred) The row table values and the free-height estimates; Phase 1 measures and may lower `maxHeight`.
- (inferred) Free heights are measured with the longest published texts (`compose(..., true)` in `pdf-gallery-helpers.ts`).
- (inferred) The PRD criterion wording "2 rows of 3" (accessories) and "2 rows of 2" (guidance) is met as the counts (6, 3, 4) and the places, not as those shapes (D1, D2). The owner should confirm the shapes.
- (inferred) The new bucket limit is applied to the hosted project by a manual step by the owner before the code is deployed (a hosted bucket at 2 MB rejects a larger upload); the migration is a `schema` change and its application to the hosted project is the `prod-data` gate of CLAUDE.md.
- (inferred) The page 8 label of each group uses the existing `thumbName` style (Bebas Neue 22) and the title the existing `heading` style.
- (inferred) The 5 MB figure of the PRD is "about 5 MB"; the constant is exactly `5 * 1024 * 1024`.

**Traceability.** PRD RF-03 Consumes -> Section 1 Scope; Capabilities -> Business Rules; Experience -> UX Flows; Error Handling -> the table above; Section 9 per-feature criteria -> Section 7 acceptance tests; Section 9 cross-feature criteria (RF-01 -> RF-03, RF-02 and RF-03) -> Section 7 hand-off tests. ADR candidate: none.

## 4. Component Overview

**Backend (library)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/diagnosis-pdf.tsx` | Modified | The PDF document | Replace `GalleryRow` with a whole-photo row fed by the layout module; draw the rows of pages 2, 5, 6, 7; title and groups of the inspiration page; add the page only when a group has a photo; remove the fixed `galleryLook` and `galleryAccessory` styles |
| `lib/diagnostico/pdf-gallery-layout.ts` | New | Row sizing | Export `GALLERY_ROWS` (the table of Section 1) and `layoutRow(row, photos)` returning `{ width, items: [{ file, width, height }] }`; pure, no file access |
| `lib/diagnostico/render-diagnosis-pdf.ts` | Modified | Render entry point | `chooseGallery` passes `percentages` to `selectGallery`; no other change to the options |
| `lib/diagnostico/constants.ts` | Modified | Constants | `DIAGNOSIS_PDF_MAX_BYTES = 5 * 1024 * 1024` |
| `lib/diagnostico/render-with-gallery-fallback.ts` | Modified (comment) | Size fallback | Comment says "the size limit" instead of "2 MB"; behavior follows the constant |
| `supabase/migrations/<timestamp>_diagnostics_bucket_5mb.sql` | New | Storage limit | Set `file_size_limit` of the bucket `diagnostics` to 5242880 |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/pdf-gallery-layout.test.ts` | New | The sizing function | Same width in a row, tallest photo within `maxHeight`, ratio kept, row of fewer photos, empty row |
| `tests/unit/diagnostico/pdf-gallery-pages.test.ts` | Modified | Real render of the pages | New counts per page, worst cases, empty and unreadable cases, inspiration page, hand-off |
| `tests/unit/diagnostico/pdf-gallery-helpers.ts` | Modified | Shared helpers | `allSelected` returns the six places; a builder of the heaviest and of the tallest selection |
| `tests/unit/diagnostico/pdf-gallery-preview.test.ts` | Modified | Opt-in real PDFs | Also writes the heaviest and the tallest PDF and a `report.json` (bytes and pages per PDF) |
| `tests/unit/diagnostico/pdf-images.test.ts` | Modified | Existing image tests | Expectations with a gallery change to the new counts; worst-case bound becomes 5 MB |
| `tests/unit/diagnostico/render-gallery-fallback.test.ts`, `constants.test.ts` | Modified | Fallback and constant | Use the new limit (5 MB) |
| `tests/integration/diagnostico/generation-pdf.test.ts`, `generation.test.ts` | Modified | Real PDF from real content | New counts, 9 pages, 5 MB |
| `tests/integration/diagnostico/storage.test.ts` | Modified | Bucket | `file_size_limit` is 5242880 |
| `tests/integration/diagnostico/pdf-gallery-handoff.test.ts` | New | Hand-off RF-01 to RF-03 | Same files per place on the screen contract and in the PDF |

## 5. API Contracts

No HTTP endpoint changes. Internal signatures:

```ts
// lib/diagnostico/pdf-gallery-layout.ts
type GalleryRowSpec = { slots: number; gap: number; maxWidth: number; maxHeight: number };
type RowLayout = { width: number; items: Array<{ file: string; width: number; height: number }> };
GALLERY_ROWS: Record<"predominantLooks" | "piecesLooks" | "predominantAccessories" | "secondaryLooks" | "secondaryAccessories" | "inspirationGroup", GalleryRowSpec>
layoutRow(spec: GalleryRowSpec, photos: Array<{ file: string; width: number; height: number }>): RowLayout

// lib/diagnostico/diagnosis-pdf.tsx  (props unchanged: gallery, galleryDir)
DiagnosisDocument({ content, customerName, imagesDir?, gallery?: GallerySelection | null, galleryDir? })

// consumed from RF-01
GallerySelection = { predominantLooks, piecesLooks, predominantAccessories, secondaryLooks, secondaryAccessories, inspirationLooks }  // GalleryImage[] each
LoadedGallery    = same keys, LoadedPhoto[] each ({ image: GalleryImage; data: Buffer })
```

Example: a row of 6 looks with ratios from 1.4 to 2.37 gives `{ width: 75, items: [{ file: "tradicional/looks/a.jpg", width: 75, height: 105 }, ...] }` (largest ratio 2.37 x 75 = 177.75, within the maximum of 190). A row with a ratio of 2.9 would give `width = floor(190 / 2.9) = 65`.

## 6. Data Model

No table changes. One migration raises the limit of the private bucket:

```sql
update storage.buckets set file_size_limit = 5242880 where id = 'diagnostics';
```

Constraints stay: private, `allowed_mime_types = {application/pdf}`, no policies for browser roles. The result content schema is not changed (the selection is recomputed from the attempt at render time).

## 7. Testing Strategy

All layout proofs use the real `@react-pdf/renderer` and the `pdfjs-dist` helpers (`paintedImages`, `pageTexts`). Unit tests run with `npm test` (Vitest `vmThreads` only); integration tests with `npm run test:integration`, with questionnaire versions 1 and 2, never in parallel with another session. Image counts per page for a full selection with the cover images are `[1, 7, 1, 2, 3, 6, 7, 8, 0]` (page 1 cover, page 2 style image plus 6 looks, page 3 style image, page 4 two thumbs, page 5 three looks, page 6 six accessories, page 7 four looks plus three accessories, page 8 eight looks, page 9 none).

### Acceptance tests (PRD Section 9, RF-03) and how each is proven

| # | Criterion | Proof | Test file and test name |
|---|---|---|---|
| AC-1 | Full selection: pieces row of 3, accessories (6 + 3 of the second style), 4 secondary looks, inspiration page with up to 8 looks and the style names | fake | `pdf-gallery-pages.test.ts`: "the full selection fills pages 2, 5, 6, 7 and the inspiration page in 9 pages" (counts `[1,7,1,2,3,6,7,8,0]`, page 8 text has "para se inspirar também" and the inspiration style names, page 7 text has the secondary label); `pdf-gallery-layout.test.ts`: "a row has the same width for every photo and no photo is higher than the maximum" |
| AC-2 | A style or place with no photos: nothing drawn, no inspiration page | fake | `pdf-gallery-pages.test.ts`: "an empty selection and gallery false give the PDF of before: 8 pages, no rows"; "a selection without inspiration looks has 8 pages and no page 8 title"; "a place with no photos draws no row and no title on its page" |
| AC-3 | Heaviest combination: 5 MB or less and at most one page more | fake | `pdf-gallery-pages.test.ts`: "the heaviest photos in every place give at most 9 pages and at most 5 MB for every style pair" (all predominant and secondary pairs, the heaviest files by `statSync`, time at most 10 s); "the tallest photos in every place still give at most 9 pages" (largest ratio per place) |
| AC-4 | A photo file that cannot be read: PDF produced, photo left out, row closes up | fake | `pdf-gallery-pages.test.ts`: "a selected photo missing from the gallery folder is skipped and logged with style and file only" (counts change by one on its page); "a row whose photos are all unreadable is not drawn"; "a file that is not a JPEG counts as unreadable"; "unreadable inspiration photos remove their group, and all of them remove the page" |
| AC-5 | No gallery or gallery off: the PDF of before | fake | `pdf-gallery-pages.test.ts`: "without an attempt or with gallery false the PDF has no gallery (counts `[1,1,1,2,0,0,0,0]`)"; `pdf-images.test.ts`: "without an attempt the PDF has no gallery" |

Other behaviors, each with a test: the cap and the migration (`constants.test.ts`: "the PDF size limit is 5 MB"; `storage.test.ts`: "bucket diagnostics is private" with limit 5242880); the fallback with the new limit (`render-gallery-fallback.test.ts`: "renders again without the gallery when the bytes exceed the limit and reports the size once"; `generation.test.ts`: "an oversized PDF with the gallery is rendered again without it and the automation error is recorded"); the cover, style, numbers and closing pages unchanged (`pdf-gallery-pages.test.ts`: "the cover, the style pages' text, the numbers page and the closing page are the same with and without the gallery"); the whole-photo rule (`pdf-gallery-pages.test.ts`: "photos keep the ratio of the manifest: width over height of each painted photo matches its manifest entry", using a gallery of marker files written at the manifest sizes); design tokens (`design-tokens.test.ts`, existing, must keep passing); integration with real content (`generation-pdf.test.ts`: "the PDF has the nine parts in order and at most 5 MB", counts for Tradicional and Romântico, both questionnaire versions).

### Live checks

Live check: not applicable. The feature calls no model provider, AbacatePay or Resend; every proof is a local render. `npm run test:live` is not run.

### Verification script (PDF visual output)

The PDF layout is visual, so `verify-feature` renders PDFs and checks size, page count and pages by eye. Commands (bash, from the repository root; the scratch folder is outside the repository, for example the session scratchpad or `$TMPDIR/pdf-more-gallery`):

```
export PDF_GALLERY_PREVIEW_DIR="$TMPDIR/pdf-more-gallery"
npx vitest run --config vitest.config.mts tests/unit/diagnostico/pdf-gallery-preview.test.ts
ls -l "$PDF_GALLERY_PREVIEW_DIR"
node -e "console.log(require(process.env.PDF_GALLERY_PREVIEW_DIR + '/report.json'))"
```

The preview test writes `heaviest.pdf` (the style pair with the largest photos in every place), `tallest.pdf`, `tradicional.pdf` (secondary `romantico`, a sample), `tradicional-regen.pdf` (the same attempt again), `elegante.pdf` (secondary `dramatico`), `no-gallery.pdf` and `report.json` (`{ file, bytes, pages }` per file). Open each page with the Read tool (PDF pages) or render pages to images with a local tool, then:

1. `report.json`: every PDF is at most 5242880 bytes; `heaviest.pdf` and `tallest.pdf` have 9 pages; `no-gallery.pdf` has 8. Proves AC-3, AC-5.
2. `tradicional.pdf`, page 2: below the style text, one strip of 6 looks of equal width, evenly spaced, inside the margins, none cut or stretched. Proves AC-1.
3. Page 5: below the 4 pieces, 3 looks of equal width; page 6: below the accessories, 6 accessories of equal width, no gap or overflow to a new page. Proves AC-1.
4. Page 7: the title "Para se inspirar também: Romântico", then a row of 4 looks and a row of 3 accessories; no second sheet. Proves AC-1.
5. Page 8: the title, then up to 4 groups, each with the style name and 2 looks, no group without photos; page 9 is the consultancy offer. Proves AC-1.
6. `heaviest.pdf` and `tallest.pdf`, pages 2, 5, 6, 7, 8: no page overflows, tall photos give narrower rows, nothing is cropped. Proves AC-3.
7. `tradicional.pdf` against `tradicional-regen.pdf`: the same photos in the same order on every page. Proves the cross-feature criterion on determinism.
8. `no-gallery.pdf`: the PDF of before (8 pages, no rows, no empty space added). Proves AC-5.
9. Boundary states covered by tests and listed for the evaluator: unreadable photo closes its row (AC-4), group and page 8 removed when empty (AC-2, AC-4).

Not verified by automation (judged by eye): sharpness of the small 75 pt photos, balance and white space, the taste of the photo choice. The evaluator reports what the pages show.

### Hand-off tests (cross-feature)

- RF-01 provides, RF-03 consumes: "Given the selection of RF-01, when the PDF (RF-03) is rendered with it, then every photo of every place of the selection is embedded in the PDF, and no photo outside the selection is."
  - `pdf-gallery-pages.test.ts`: "every photo of the six places of the selection is embedded and no other photo is" calls the real `selectGallery` (no mock), writes a marker gallery (one JPEG per selected file with a unique size) plus decoy markers for other manifest files in a scratch `galleryDir`, renders through `renderDiagnosisPdf` with the same `attemptId`, and asserts that the painted sizes per page equal the selected sequences place by place and that no decoy size appears. Proof: fake.
- RF-02 and RF-03 (same attempt, same files per place on the screen and in the PDF; RF-03 consumes the selection, RF-02 consumes the same selection):
  - `tests/integration/diagnostico/pdf-gallery-handoff.test.ts`: "the screen contract and the PDF show the same files per place in the same order" creates a generated order (`createGeneratedOrder`), calls RF-01's `loadResultPhotos` for the result screen contract and `renderDiagnosisPdf` with the order's attempt, both with the same marker `galleryDir`, and asserts that the files per place on the screen contract equal the sequence of painted photos on the matching pages (2, 5, 6, 7, 8). Proof: fake (real database, real render).
  - The browser-side half (the screen opens and shows the photos) is "Covered by the hand-off test of RF-02, implemented in parallel".
- RF-01 as provider of the selection, delivery and the route: "Covered by the tests of RF-01"; RF-03 owns no test for them.

### Test data and fixtures

- The real light copies and the real manifest for the worst cases; the real covers in `assets/pdf-images`.
- Scratch folders under `os.tmpdir()`, created in `beforeAll` and removed in `afterAll`: marker gallery, gallery with one file removed, empty gallery, gallery with a text file named `.jpg`.
- Content from `docs/questions/RF-07-diagnosis-content-and-pdf-generation/content-source.json` through `compose(predominant, secondary, longest)`.
- Tests that depend on which styles have photos use a hand-built `GallerySelection` through `DiagnosisDocument`.

### Not tested here

- The selection rule, counts, routes and screen (RF-01, RF-02).
- Applying the bucket migration to the hosted project (manual step, `prod-data`).
- Quality, sharpness and taste of photos; a structurally valid but corrupt JPEG (the copies come from `sharp`).
- Regenerating stored PDFs (out of scope in the PRD).
