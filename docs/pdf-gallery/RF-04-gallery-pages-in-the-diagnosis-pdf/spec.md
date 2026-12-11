# RF-04. Gallery Pages in the Diagnosis PDF: Technical Specification

PRD: docs/prd/PRD-PDF-Gallery.md · Scope covered: whole feature (no Core/Full split) · Complexity: medium

## 1. Technical Overview

**What.** The diagnosis PDF (`DiagnosisDocument`, rendered by `renderDiagnosisPdf`) gains three photo rows built from the selection of RF-03: 3 looks of the predominant style under the list of pieces (page 5), 3 accessories of the predominant style under the list of accessories (page 6), and a small title plus 2 looks of the secondary style under the guidance paragraph (page 7). The photos are the light copies of RF-01, read as bytes at generation time from the gallery folder. The two never-filled side slots (`<style>-pecas.jpg`, `<style>-acessorios.jpg`) are removed from the PDF. `generation.ts` passes the attempt identifier to the render, renders again without the gallery when the bytes exceed the 2 MB bucket limit, and records an automation error. A photo that cannot be read is skipped and logged; it never fails a paid diagnosis.

**Why.** Pages 5 to 7 are text only and 85 of the 91 owner images are unused (PRD Section 2). The rows must be added without a ninth page, without going over 2 MB and without ever turning a paid diagnosis into a failure (PRD Section 4, objectives 1 and 3). The feature is the last link of the chain RF-01 (manifest and copies) -> RF-03 (selection) -> RF-04 (what the customer sees).

**Scope.**

**Included:**
- Gallery rows on pages 5, 6 and 7 of the PDF, with the geometry of the shared contract: photos 150 x 225 pt (looks) and 150 x 190 pt (accessories), gap 14 pt, row width 478 pt inside the 483.28 pt of usable width; the secondary row is 2 looks of 150 x 225 pt (PRD RF-04, Capabilities).
- Removal of the empty photo slots (`pdfSlotImage`, `ListWithSlot`, the `slotRow` and `slotImage` styles) from the PDF only. The web result screen (`lib/diagnostico/style-images.ts`) is not touched.
- Reading each photo as bytes, skipping a photo that is missing or unreadable, a log line with `style` and `file` only, and no empty frame ever.
- `renderDiagnosisPdf` options `attemptId` and `gallery` and the `DiagnosisDocument` props `gallery` and `galleryDir`, exactly as in the shared contract of `docs/research.md`.
- `DIAGNOSIS_PDF_MAX_BYTES` (2 * 1024 * 1024) in `lib/diagnostico/constants.ts`, and the fallback in `generation.ts`: render again with `gallery: false` plus the automation error "Gallery removed to fit the size limit." (PRD RF-04, Error Handling).
- Cross-cutting concerns: size and time limits (8 pages, 2 MB, 10 s), no personal data in logs (`no-personal-data-in-logs.test.ts`), site tokens only (`design-tokens.test.ts`), questionnaire versions 1 and 2 (integration suite).
- Input contract (Consumes, from RF-03): `GallerySelection` = `{ predominantLooks, predominantAccessories, secondaryLooks }`, each a list of `GalleryImage` (`style`, `kind`, `type`, `file`, `width`, `height`); the file is relative to `assets/pdf-gallery` (shared contract). Indirectly from RF-01: the light copies on disk; from RF-02: the same files traced into the three PDF routes.
- Output contract (Provides): the stored PDF bytes (same `Uint8Array` as today, 8 pages), nothing new for other features.

**Deferred:** none.

**Excluded:** the selection rule (RF-03), the copies and the manifest (RF-01), the tracing configuration (RF-02), the web result screen, the e-mail body, new texts of the diagnosis, a page count above 8, captions and any admin screen (PRD Section 7). The title text is a draft for the owner's review (PRD).

**Requirements / Business Rules.**
- Pages and order are unchanged: cover, predominant, secondary, numbers, pieces, combinations, guidance, closing. The cover, the style pages and the numbers page keep their images.
- Page 5: row of up to 3 looks of the predominant style, 150 x 225 pt, below the list of pieces. Page 6: row of up to 3 accessories, 150 x 190 pt, below the list of accessories. Page 7: the title "Para se inspirar também: {secondary label}" and a row of up to 2 looks of the secondary style, 150 x 225 pt, below the guidance paragraph.
- A photo fills its box and is cropped to fit (`objectFit: "cover"`, same radius as the existing thumbnails); 14 pt between photos.
- A row is one unit: its photos are never split between pages (`wrap={false}`), and the worst-case test proves it fits on its page.
- A style or kind with no images (empty list) draws nothing: no row, no title, no frame, no gap. A PDF whose three lists are empty is the PDF of today.
- Photos are read with `readFileSync` and passed as `{ data, format: "jpg" }`, like the cover images; a Windows path is never passed.
- Limits: at most 8 pages and 2 MB (`DIAGNOSIS_PDF_MAX_BYTES`); worst case at most 1.5 MB; render within `PDF_RENDER_TIMEOUT_MS` (10 s).
- Colors and fonts: only `PDF_COLORS`, Bebas Neue and Inter through the existing styles; no new hex literal or font.

**Requirements / UX Flows.** The customer opens the PDF. Page 5: four pieces, then 3 looks of her style. Page 6: the accessories, then 3 accessories (for example a bag, a necklace, sunglasses). Page 7: the guidance, then "Para se inspirar também: Romântico" and 2 looks. A customer whose style has no photos sees exactly the PDF of today, without empty space and without a message. The same attempt always shows the same photos (the selection is deterministic; the PDF only draws it).

**Error Handling** (PRD RF-04, Error Handling).

| Case | Detection | Response | Log or record |
|---|---|---|---|
| A selected photo is missing from the folder or unreadable | `loadGalleryPhotos` catches the read error or finds that the bytes are not a JPEG | The photo is skipped; the row shows the others; the PDF is generated | `console.warn` with a fixed message, `style` and `file`; no name, e-mail, order or attempt id |
| All photos of a row are unreadable | The loaded list is empty | The row (and the page 7 title) is not drawn | One line per skipped photo, as above |
| PDF with gallery larger than 2 MB | `generation.ts` compares the bytes with `DIAGNOSIS_PDF_MAX_BYTES` | Render again with `gallery: false` and deliver that PDF | `recordAutomationError(db, orderId, "RENDER_PDF", "Gallery removed to fit the size limit.", { style, size })` |
| The render exceeds 10 s or throws | Existing `PdfRenderError`, mapped to `GenerationError("RENDER_PDF")` | Existing retry on the schedule; the next attempt renders with `gallery: false` (inferred) | Existing `RENDER_PDF` automation error |
| Manifest entry whose file is not on disk (deployment problem) | Same as the first row | Skipped; the build already fails through the test of RF-01 | Same |
| `selectGallery` throws although RF-03 promises it never does | try/catch in `renderDiagnosisPdf` (inferred) | The PDF is rendered without the gallery | `console.warn` with a fixed message and no arguments |

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/diagnosis-pdf.tsx` (modified): gallery rows, title, slots removed.
- `lib/diagnostico/pdf-gallery-photos.ts` (new): reads and validates the selected photos.
- `lib/diagnostico/render-diagnosis-pdf.ts` (modified): `attemptId`, `gallery`, test-only `galleryDir`, calls `selectGallery`.
- `lib/diagnostico/render-with-gallery-fallback.ts` (new): the size fallback, testable without a database.
- `lib/diagnostico/generation.ts` (modified): passes `attemptId`, applies the fallback, drops the gallery after a failed render.
- `lib/diagnostico/constants.ts` (modified): `DIAGNOSIS_PDF_MAX_BYTES`.
- Consumed, not modified: `lib/diagnostico/pdf-gallery-selection.ts` (RF-03), `lib/diagnostico/pdf-gallery-manifest.ts` (RF-01), `assets/pdf-gallery/**` (RF-01, traced by RF-02), `lib/diagnostico/automation-errors.ts`, `lib/diagnostico/diagnosis-storage.ts`.
- Tests: see Section 4 and Section 7.

```mermaid
flowchart LR
    Gen["generation.ts runGeneration"] -->|"attemptId, customerName"| Fallback["render-with-gallery-fallback.ts"]
    Fallback --> Render["renderDiagnosisPdf"]
    Render -->|"attemptId, styles"| Select["selectGallery (RF-03)"]
    Select --> Manifest["pdf-gallery-manifest.ts (RF-01)"]
    Render -->|"gallery, galleryDir"| Doc["DiagnosisDocument"]
    Doc --> Photos["pdf-gallery-photos.ts"]
    Photos -->|"readFileSync"| Files[("assets/pdf-gallery (RF-01, RF-02)")]
    Doc --> Bytes["PDF bytes"]
    Bytes -->|"over 2 MB: gallery false"| Fallback
    Bytes --> Upload["uploadDiagnosisPdf"]
    Fallback -.->|"RENDER_PDF record"| Errors[("automation_errors")]
```

**Patterns followed:**
- Images as bytes with the loader `imageSource` and a missing image never fails the render: `lib/diagnostico/diagnosis-pdf.tsx` (`pdfStyleImage`, `StyleBody`, `Thumb`).
- Test-only render options (`imagesDir`, `renderer`): `lib/diagnostico/render-diagnosis-pdf.ts`; `galleryDir` follows the same pattern.
- Injected collaborators in generation (`GenerationDeps.renderPdf`) and the automation error record that never throws: `lib/diagnostico/generation.ts`, `lib/diagnostico/automation-errors.ts`.
- Real `@react-pdf/renderer` proved through the `pdfjs-dist` helper `imagesPerPage` and a scratch folder in `os.tmpdir()`: `tests/unit/diagnostico/pdf-images.test.ts`.
- Seeds shaped `${attemptId}:...` come from RF-03 (`lib/diagnostico/seeded-shuffle.ts`, `diagnosis-composer.ts`); RF-04 never shuffles.
- `target` is ES5 default: use `for..of` over arrays and `exec` loops, never `matchAll` or iterator spreads (`tsconfig.json`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where the selection runs | Inside `renderDiagnosisPdf`, from `attemptId` plus the two styles of the content; the document only receives the result | In `generation.ts`, passing the selection down | The shared contract fixes the first; callers and old tests that pass no `attemptId` keep working without a gallery |
| Reading photos | A small module `pdf-gallery-photos.ts` called once at the top of `DiagnosisDocument`, returning bytes plus the style and file of each skipped photo | Reading inside each row component | One place to log, validate and test; the document stays declarative |
| What "unreadable" means | The file cannot be read, is empty, or its bytes do not start with the JPEG signature (FF D8 FF) and end with FF D9 | Decoding every image with `sharp` before the render | Cheap and synchronous (the React tree is synchronous); a structurally valid but corrupt JPEG would still reach the library (the light copies are produced by RF-01 through `sharp`, so this is unlikely) |
| Keeping a row together | `wrap={false}` on each row plus a worst-case test with the longest texts | A runtime page-count guard that drops the gallery when pages exceed 8 | No extra code path; the test is the guard. The content is published by the owner, so a very long text could in theory overflow: it is listed as a risk, not guarded |
| Size fallback | A helper `renderWithGalleryFallback` (new file) used by `generation.ts`: render, compare with `DIAGNOSIS_PDF_MAX_BYTES`, render again with `gallery: false`, report once | The logic inline in `runGeneration` | The helper is unit-testable without Supabase; one extra module |
| Next attempt after a failed render | `runGeneration` counts earlier `automation_errors` of the order with step `RENDER_PDF` (excluding the "Gallery removed" message); one or more means `gallery: false` | A second render inside the same run; a new column | No schema change and no second 10 s render in one run (the routes have `maxDuration = 60`); the rule is simple and is tested |
| Photo box | `objectFit: "cover"` in a fixed box | Letterbox (contain) with white bars | Matches the existing images; crops the edges of photos with another aspect ratio, which the owner judges by eye |
| Skipped photos in a row | Remaining photos stay left-aligned at the same size and gap | Re-centering or stretching them | No layout calculation; a row of 2 or 1 looks consistent with the secondary row |
| Old slots | Removed from the PDF code and from their tests | Kept behind the gallery | They were never filled; two ways of showing a photo on one page would conflict (PRD: "Old slots removed") |

**Assumptions.** The documents are written against the PRD and the shared contract of `docs/research.md`; RF-01, RF-02 and RF-03 are not implemented yet (the owner resolved this), so the manifest, the copies in `assets/pdf-gallery` and `selectGallery` are used through their contract names only. Every Auto-Accept choice below took the recommended answer (Auto-Accept policy, batch mode, one feature, no Core/Full split).

- (inferred) `renderDiagnosisPdf` also gets a test-only option `galleryDir`, mirroring `imagesDir`, so tests can point the render at a scratch gallery folder. It adds to the contract and changes nothing in it.
- (inferred) A photo is "unreadable" per the JPEG-signature rule above.
- (inferred) The size fallback lives in `lib/diagnostico/render-with-gallery-fallback.ts` and `generation.ts` calls it; the contract only says the fallback is in `generation.ts`.
- (inferred) The automation error context is `{ style, size }`: `style` is the predominant style key, `size` the number of bytes; both are non-personal.
- (inferred) "The next attempt renders without the gallery rows" (PRD Error Handling) is implemented through the count of `RENDER_PDF` automation errors described above; the PRD does not say how the attempt is counted.
- (inferred) The log line is `console.warn("pdf gallery: photo skipped", style, file)`; it passes the static guard `no-personal-data-in-logs.test.ts` (the argument names are `style` and `file`).
- (inferred) A `try/catch` around `selectGallery` in `renderDiagnosisPdf` falls back to no gallery.
- (inferred) The title uses the existing `subheading` style (Bebas Neue, 24) and the rows have a top margin of 18 pt; exact margins are a layout choice the test of the worst case validates.
- (inferred) The e-mail "sent again" delivers the stored PDF, so showing the same photos in the stored PDF and in a re-render of the same attempt proves the PRD cross-feature criterion.
- (inferred) The longest-content fixture takes, per block, the longest body found in `docs/questions/RF-07-diagnosis-content-and-pdf-generation/content-source.json` (about 150 characters per intro, 56 per item, 332 per pair paragraph today) and rebuilds the content with them; the estimated heights (pages 5 to 7 use about 330, 440 and 500 pt of 730 pt before the rows) leave room, but the test is the proof.
- (inferred) The opt-in preview test (Section 7) is skipped unless `PDF_GALLERY_PREVIEW_DIR` is set, so `npm test` is unchanged.
- (inferred) The painted order of images per page in `pdfjs` equals the layout order (left to right, top to bottom), and the width and height of each painted image can be read after `getOperatorList()`; if the object is not available synchronously the helper awaits `page.objs.get(name, callback)`.

**Traceability.** PRD RF-04 Consumes -> Section 1 Scope and Section 5; Capabilities -> Business Rules; Experience -> UX Flows; Error Handling -> the table above; Section 9 per-feature criteria -> Section 7 acceptance tests; Section 9 cross-feature criterion where RF-04 is the consumer (RF-03 -> RF-04) -> Section 7 hand-off test. ADR candidate: none (no structural decision with lasting trade-offs beyond the ones above).

## 4. Component Overview

**Backend (library)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/diagnosis-pdf.tsx` | Modified | The PDF document | Add props `gallery?: GallerySelection \| null` and `galleryDir?: string` (default `assets/pdf-gallery` under `process.cwd()`); add `GalleryRow` (looks 150 x 225, accessories 150 x 190, gap 14, `wrap={false}`) on pages 5, 6 and 7 and the secondary title; remove `pdfSlotImage`, `ListWithSlot`, `slotRow`, `slotImage`; keep every other part and style |
| `lib/diagnostico/pdf-gallery-photos.ts` | New | Read the selected photos | `loadGalleryPhotos(selection, galleryDir, onSkip?)` returns the readable photos as bytes per row; validates the JPEG signature; reports each skipped `style` and `file`; never throws |
| `lib/diagnostico/render-diagnosis-pdf.ts` | Modified | The render entry point | Options `attemptId?`, `gallery?` (default true) and test-only `galleryDir?`; call `selectGallery` with the attempt and the two styles when `attemptId` is present and `gallery !== false`; pass `gallery` and `galleryDir` to the document |
| `lib/diagnostico/render-with-gallery-fallback.ts` | New | Size fallback | `renderWithGalleryFallback`: render, compare with `DIAGNOSIS_PDF_MAX_BYTES`, render again with `gallery: false`, call an `onFallback` callback once |
| `lib/diagnostico/generation.ts` | Modified | Generation run | `GenerationDeps.renderPdf` options gain `attemptId` and `gallery`; `defaultRenderPdf` forwards them; step 3 uses the fallback helper and records the automation error; counts earlier `RENDER_PDF` errors to set `gallery: false` |
| `lib/diagnostico/constants.ts` | Modified | Shared constants | `export const DIAGNOSIS_PDF_MAX_BYTES = 2 * 1024 * 1024;` |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/pdf-gallery-helpers.ts` | New | Shared test helpers (not a test file) | `paintedImages(pdf)` (per page, ordered `{ width, height }`), content builders including the longest texts, the marker gallery builder (one JPEG per selected file with a unique size, made with `sharp`) |
| `tests/unit/diagnostico/pdf-gallery-pages.test.ts` | New | Real render of the gallery pages | Rows, order, page count, worst case, empty and unreadable cases, determinism, unchanged pages |
| `tests/unit/diagnostico/pdf-gallery-photos.test.ts` | New | The photo loader | Readable, missing, empty, not a JPEG, never throws |
| `tests/unit/diagnostico/render-gallery-fallback.test.ts` | New | The size fallback | Within limit, over limit, already off, reported once, no personal data |
| `tests/unit/diagnostico/pdf-gallery-preview.test.ts` | New | Opt-in generator of real PDFs for the verification script | Writes PDFs of 4 styles with images and 1 without to `PDF_GALLERY_PREVIEW_DIR`; skipped when unset |
| `tests/unit/diagnostico/pdf-images.test.ts` | Modified | Existing image tests | See Section 7, "Existing tests that change" |
| `tests/unit/diagnostico/constants.test.ts` | Modified | Constants | One test for `DIAGNOSIS_PDF_MAX_BYTES` |
| `tests/integration/diagnostico/generation-pdf.test.ts` | Modified | Real PDF from the real content | See Section 7 |
| `tests/integration/diagnostico/generation.test.ts` | Modified | Generation with fakes | Fallback with record, next attempt without gallery, stored PDF photos |

## 5. API Contracts

No HTTP endpoint is added or changed. The contracts are internal function signatures (names fixed by the shared contract of `docs/research.md`; `galleryDir` on the render is an addition).

```ts
// lib/diagnostico/render-diagnosis-pdf.ts
renderDiagnosisPdf(content: DiagnosisContent, options?: {
  timeoutMs?: number; customerName?: string; imagesDir?: string; renderer?: ...;
  attemptId?: string;     // with it and gallery !== false the gallery is selected and drawn
  gallery?: boolean;      // default true; false renders without the rows
  galleryDir?: string;    // tests only; default assets/pdf-gallery under process.cwd()
}): Promise<Uint8Array>

// lib/diagnostico/diagnosis-pdf.tsx
DiagnosisDocument({ content, customerName, imagesDir?, gallery?: GallerySelection | null, galleryDir?: string })

// lib/diagnostico/pdf-gallery-photos.ts
type LoadedPhoto = { image: GalleryImage; data: Buffer };
type LoadedGallery = { predominantLooks: LoadedPhoto[]; predominantAccessories: LoadedPhoto[]; secondaryLooks: LoadedPhoto[] };
loadGalleryPhotos(selection: GallerySelection, galleryDir: string, onSkip?: (image: GalleryImage) => void): LoadedGallery

// lib/diagnostico/render-with-gallery-fallback.ts
renderWithGalleryFallback(
  render: (gallery: boolean) => Promise<Uint8Array>,
  onFallback: (size: number) => Promise<void>,
): Promise<Uint8Array>

// lib/diagnostico/generation.ts
GenerationDeps.renderPdf?: (content, options: { customerName: string; attemptId: string; gallery?: boolean }) => Promise<Uint8Array>
```

Error body format: none (no API). The error record reuses the table `automation_errors`; example of the row written by the fallback:

```json
{
  "order_id": "7c1f0a52-0000-4000-8000-000000000001",
  "step": "RENDER_PDF",
  "message": "Gallery removed to fit the size limit.",
  "context": { "style": "tradicional", "size": 2310456 }
}
```

Example of the call from generation (after the change): `renderPdf(content, { customerName: name, attemptId, gallery: true })`; after one earlier `RENDER_PDF` error: `{ ..., gallery: false }`.

## 6. Data Model

No storage change and no migration: the fallback writes an ordinary row of the existing `automation_errors` table through `recordAutomationError`, and the bucket `diagnostics` keeps its `file_size_limit` of 2097152. The `diagnosisContentSchema` (`results.content`) is not changed: it carries no attempt identifier, and the selection is recomputed from the attempt at render time.

## 7. Testing Strategy

All proofs use the real `@react-pdf/renderer` and the same `pdfjs-dist` reading as `pdf-images.test.ts` (images per page and number of pages); the only fakes are the injected `renderPdf` and the stubbed byte size in the generation tests. Unit tests live in `tests/unit/diagnostico/`, run with `npm test` (Vitest `vmThreads` only). Integration tests run with `npm run test:integration`, against the shared local Supabase, with questionnaire versions 1 and 2, and never in parallel with another session.

### Acceptance tests (PRD Section 9, RF-04) and how each is proven

| # | Criterion (PRD Section 9) | Proof | Test file and test name |
|---|---|---|---|
| AC-1 | Tradicional and Romântico: page 5 shows 3 looks, page 6 3 accessories, page 7 the title "Para se inspirar também: Romântico" and 2 looks, exactly 8 pages | fake | `pdf-gallery-pages.test.ts`: "predominant tradicional and secondary romantico: 3 looks on page 5, 3 accessories on page 6, 2 looks and the title on page 7, in 8 pages" (images per page `[1,1,1,2,3,3,2,0]`, page text, number of pages) |
| AC-2 | Longest texts and the 3 + 3 + 2 heaviest photos: 8 pages, at most 1.5 MB, within 10 s | fake | `pdf-gallery-pages.test.ts`: "the longest texts with the heaviest photos give 8 pages, at most 1.5 MB, in 10 s or less"; also `pdf-images.test.ts`: "the worst case with the gallery is under 1.5 MB and renders in 10 s or less". The heaviest files are the 3 largest looks and 3 largest accessories of one style and the 2 largest looks of another, taken from `PDF_GALLERY` by `statSync` size. |
| AC-3 | Elegante and Dramático (no images): identical to the PDF before the change | fake | `pdf-gallery-pages.test.ts`: "a style without images gives the PDF of before: no rows, no title, no empty frame" (empty selection and `gallery: false` give the same images per page `[1,1,1,2,0,0,0,0]`, the same text on every page, 8 pages); `pdf-images.test.ts`: "without an attempt the PDF has no gallery" |
| AC-4 | Criativo (no accessories): pages 5 and 7 show photos, page 6 shows no accessory row | fake | `pdf-gallery-pages.test.ts`: "predominant criativo has looks on page 5, no accessory row on page 6, and the secondary looks on page 7" (hand-built selection with an empty accessory list, so the test does not depend on the owner's files) |
| AC-5 | Same attempt, two PDFs: same photos | fake | `pdf-gallery-pages.test.ts`: "the same attempt gives the same photos twice, and other attempts give other photos" (compares the ordered `{ width, height }` of the painted photos through the marker gallery) |
| AC-6 | One selected photo missing: skipped, log has style and file, no personal data, PDF delivered | fake | `pdf-gallery-pages.test.ts`: "a selected photo missing from the gallery folder is skipped, logged with style and file only, and the PDF has 8 pages" (scratch gallery folder through `galleryDir`; spy on `console.warn`; asserts the arguments hold the style and file and not the customer name); static guard `no-personal-data-in-logs.test.ts` keeps passing |
| AC-7 | All photos of a row unreadable: row not drawn, PDF delivered | fake | `pdf-gallery-pages.test.ts`: "a row whose photos are all unreadable is not drawn" and "a file that is not a JPEG counts as unreadable"; `pdf-gallery-photos.test.ts`: "reports a missing file, an empty file and a text file named jpg, and never throws" |
| AC-8 | Gallery PDF over 2 MB: a version without the rows is generated and delivered, and an automation error is recorded | fake | `render-gallery-fallback.test.ts`: "renders again without the gallery when the bytes exceed the limit and reports the size once" (injected renderer with a stubbed size); `generation.test.ts`: "an oversized PDF with the gallery is rendered again without it and the automation error is recorded" (injected `renderPdf` returning more than `DIAGNOSIS_PDF_MAX_BYTES` when `gallery` is not false; asserts the row `RENDER_PDF` with the message "Gallery removed to fit the size limit.", context `style` and `size`, and that the stored file is the second render) |
| AC-9 | PDF text: headings, fonts and colors of the site; cover, style pages and numbers page unchanged | fake | `pdf-gallery-pages.test.ts`: "the cover, the style pages, the numbers page and the closing page are the same with and without the gallery" (text and images of pages 1 to 4 and 8 equal to the `gallery: false` render; page 5 to 7 headings from `PART_TITLES` present); `design-tokens.test.ts` (existing, unchanged) refuses new fonts or hex literals in `diagnosis-pdf.tsx` |
| AC-10 | Integration test of the PDF generation with questionnaire versions 1 and 2: passes, stored PDF at most 8 pages and 2 MB | fake (real database, real render) | `generation-pdf.test.ts` (changed, below) run with version 1 and with version 2 published (`makeVersionOneLive` in `tests/integration/diagnostico/helpers.ts` restores version 2) |

Other behaviors of this spec, each with a test: the old slots are gone ("the old side slots are gone: files named pecas and acessorios are ignored"), the next attempt after a failed render drops the gallery (`generation.test.ts`: "after a failed render the next attempt renders without the gallery"), the constant (`constants.test.ts`: "the PDF size limit is 2 MB"), the loader (`pdf-gallery-photos.test.ts`: "reads a readable JPEG as bytes", "reports the style and file of a skipped photo").

### Existing tests that this feature must change

`tests/unit/diagnostico/pdf-images.test.ts`:
- Remove the import and every use of `pdfSlotImage`. The first test "every style has its light copy, and the slots of pieces and accessories are empty for now" keeps only the `pdfStyleImage` assertions and is renamed "every style has its light copy".
- Add `const ATTEMPT_ID = "11111111-1111-4111-8111-111111111111"` (the same value `compose` already uses).
- "the cover, the two style pages and the numbers page have images; the other pages have none": the expectation `[1, 1, 1, 2, 0, 0, 0, 0]` now holds only without a gallery. The test renders without `attemptId` and keeps `[1, 1, 1, 2, 0, 0, 0, 0]` (renamed "without an attempt the PDF has no gallery"); a new test renders `compose("romantico", "dramatico")` with `attemptId: ATTEMPT_ID` and expects `[1, 1, 1, 2, 3, 3, 0, 0]` (Romântico has looks and sunglasses; Dramático has no images).
- "a style whose file is missing...", "only the secondary image missing...": keep, render without `attemptId` (expectations unchanged: all zeros, `[1, 1, 0, 1, 0, 0, 0, 0]`).
- "when the slot photos are supplied they appear on the pieces and accessories pages, still in 8 pages": replaced by "the old side slots are gone": the scratch folder keeps its `<style>-pecas.jpg` and `<style>-acessorios.jpg` fixture files, and the render expects `[1, 1, 1, 2, 0, 0, 0, 0]`. The fixture folder is renamed `legacySlotDir`.
- "the worst case (the two largest images) is under 1 MB": the bound becomes `1.5 * 1024 * 1024` and the test renders with `attemptId` and the heaviest gallery (test name "the worst case with the gallery is under 1.5 MB and renders in 10 s or less"); the time bound stays 10 s.
- "the worst case with all the reserved slots filled also stays under 1 MB": removed (the slots no longer exist); its job is done by the worst-case test above.

`tests/integration/diagnostico/generation-pdf.test.ts` (8 pages and 2 MB):
- `sampleScoring` changes to predominant `tradicional` and secondary `romantico` (both have images and Tradicional has accessories), so the real render shows all three rows; `beforeAll` passes `attemptId` (the constant already used by `composeDiagnosis`) to `renderDiagnosisPdf`.
- "the PDF is at most 2 MB" compares with `DIAGNOSIS_PDF_MAX_BYTES`; "the PDF is A4 with 6 to 8 pages" stays and "the PDF has the eight parts in order" keeps asserting exactly 8 pages.
- "the cover, the two style pages and the numbers page carry the images, and no other page does": renamed "the cover, the style pages, the numbers page and the gallery pages carry the images" and expects `[1, 1, 1, 2, 3, 3, 2, 0]`.
- "the PDF with its two images stays well under the 2 MB limit" (1 MB bound) becomes "the PDF with the gallery stays under 1.5 MB" with `1.5 * 1024 * 1024`.
- "a missing image file does not fail the render": unchanged in intent (the working directory is mocked to an empty folder, which hides the covers and the gallery); expectation stays `[0, 0, 0, 0, 0, 0, 0, 0]` with 8 pages, and now also proves that missing gallery photos never fail the render.
- The suite runs twice (questionnaire versions 1 and 2) when no other session is running tests.

### Live checks

Live check: not applicable. The feature calls no model provider, no AbacatePay and no Resend; every proof is a local render, and no criterion needs a key or an agent. `npm run test:live` is not run.

### Verification script (PDF visual output)

The PDF is a visual output, so `verify-feature` opens real generated PDFs and checks page by page what the customer sees. Setup: run `PDF_GALLERY_PREVIEW_DIR=<scratch folder> npx vitest run --config vitest.config.mts tests/unit/diagnostico/pdf-gallery-preview.test.ts` (the folder is under the session scratchpad or the OS temp folder, never in the repository). It writes one PDF per style with images (`esportivo_natural`, `tradicional`, `romantico`, `criativo`, each as predominant with another style with images as secondary), plus `elegante` (predominant) with `dramatico` secondary (no images), plus `tradicional-regen.pdf` (the same attempt rendered again). Then open each page of each PDF with the Read tool (PDF pages), or render pages to images with any local tool, and follow:

1. Start: `tradicional.pdf` (secondary `romantico`). Open page 5. Expect: below the 4 pieces, one row of 3 looks of equal size, evenly spaced, inside the margins; no empty frame; no photo cut by the page edge; the list text is complete. Proves AC-1.
2. Same file, page 6. Expect: below the accessories list, 3 accessories of different kinds (for example a bag, a necklace, sunglasses), equal size and spacing. Proves AC-1.
3. Same file, page 7. Expect: below the guidance, the line "Para se inspirar também: Romântico" and 2 looks; the page has no second sheet; the PDF has 8 pages in total. Proves AC-1.
4. `romantico.pdf`, page 6. Expect: 3 different pairs of sunglasses, not the same photo repeated. Proves AC-1.
5. `criativo.pdf`, pages 5, 6, 7. Expect: looks on page 5, no accessory row and no gap on page 6 (the page looks as before), the secondary row on page 7. Proves AC-4.
6. `esportivo_natural.pdf`, pages 5 to 7. Expect: same layout as step 1 to 3 and photos different from `tradicional.pdf`. Proves AC-1.
7. `elegante.pdf`, pages 5 to 7. Expect: no photo, no title and no empty space on pages 5, 6 and 7; the pages look as they did before the feature. Proves AC-3 and AC-7 (empty row).
8. Every PDF, pages 1 to 4 and 8. Expect: cover, style pages, numbers page and closing page unchanged (images, colors, fonts). Proves AC-9.
9. `tradicional.pdf` and `tradicional-regen.pdf`, pages 5 to 7. Expect: the same photos in the same order. Proves AC-5.
10. Error and boundary states (done by the automated tests and listed for the evaluator): a missing photo leaves a row of 2 with no frame (AC-6), a row with no readable photo is absent (AC-7), the worst-case PDF has 8 pages (AC-2).

Not verified by automation (a person judges by eye): the quality and sharpness of the photos (11 source files are narrower than 500 px and will look softer), the crop of each photo at 2:3 or 150 x 190 (a head or an accessory may be cut), the balance and white space of the pages, whether the draft title text suits the owner, and the taste of the photo choice. The evaluator reports what the pages show and marks these as not verified.

### Hand-off tests (cross-feature)

- RF-03 provides, RF-04 consumes: "Given the selection provided by RF-03, when RF-04 generates the PDF, then the photos shown are exactly the selected ones, in the selected order, and the same attempt shows the same photos in the stored PDF and in the PDF sent again by e-mail."
  - `pdf-gallery-pages.test.ts`: "the photos shown are exactly the selected ones in the selected order" calls the real `selectGallery` for an attempt and styles, builds a marker gallery (one JPEG per selected file with a unique width and height) in a scratch `galleryDir`, renders through `renderDiagnosisPdf` with the same `attemptId` (no mocked contract), and asserts that the painted sizes of pages 5, 6 and 7 equal the selected sequences `predominantLooks`, `predominantAccessories`, `secondaryLooks`. Proof: fake.
  - `generation.test.ts`: "the stored PDF shows the photos selected for the attempt" runs `generateDiagnosis` with the real renderer on an approved order, downloads the stored file with `downloadDiagnosisPdf`, then renders again with `renderDiagnosisPdf` and the same attempt, and asserts equal painted images per page and, for page 5 to 7, the same sequence of sizes as `selectGallery` with the result's styles. Proof: fake (real database, real render).
- RF-01 and RF-02 are providers of files this feature reads: "Covered by the hand-off test of RF-02 (manifest files included in the PDF function), implemented after this feature" and by the RF-01 test that compares the manifest with the folder; RF-04 owns no test for them.

### Test data and fixtures

- The real light copies in `assets/pdf-gallery` (RF-01) and the real manifest, used for worst case and the Tradicional/Romântico page tests; the real covers in `assets/pdf-images`.
- Scratch folders under `os.tmpdir()` (created in `beforeAll`, removed in `afterAll`): a marker gallery, a gallery with one file removed, an empty gallery, a gallery with a zero-byte file and a text file named `.jpg`.
- Content: `docs/questions/RF-07-diagnosis-content-and-pdf-generation/content-source.json` (as in `pdf-images.test.ts`), with a builder that uses the longest body per block.
- Tests that depend on which styles have images use a hand-built `GallerySelection` through `DiagnosisDocument` or an injected manifest, so adding Elegante or Dramático photos later does not break them; the only tests that rely on the real manifest use Tradicional, Romântico, Esportivo Natural and Criativo, which already have images.

### Not tested here

- The quality, crop and look of the photos (judged by the owner and by eye, see above).
- A runtime guard against a ninth page (deliberately absent; the worst-case test is the guard).
- A structurally valid but corrupt JPEG that passes the signature check (RF-01 produces the copies with `sharp`).
- The tracing of the gallery into the deployed functions (RF-02) and the content of the manifest (RF-01).
- The delivery e-mail itself: this spec only proves that the stored PDF shows the same photos as a re-render of the same attempt.
