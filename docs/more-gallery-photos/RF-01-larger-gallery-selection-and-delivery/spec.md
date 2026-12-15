# RF-01. Larger Gallery Selection and Delivery: Technical Specification

PRD: docs/prd/PRD-More-Gallery-Photos.md · Scope covered: Core (the PRD has no Core/Full split) · Complexity: simple (inferred: a handful of existing modules grow, one existing route changes, no new endpoint, no database change, no integration; Section 6 is skipped)

## 1. Technical Overview

**What.** The one deterministic gallery selection grows from 3 places and 8 photos to 6 places and at most 30 photos, and the loaders, the screen contract and the token-gated photo route learn the three new places and the larger counts. The six places are `predominant-looks` (6), `predominant-pieces-looks` (3), `predominant-accessories` (6), `secondary-looks` (4), `secondary-accessories` (3) and `inspiration-looks` (up to 8). RF-02 (screen) and RF-03 (PDF) only consume what this feature exposes.

**Why.** Screen and PDF must show the same photos, so the choice is made once, by one pure function seeded by the attempt (`selectGallery`), and both consumers read its result. The photo route finds a photo by place and position in the same list the page builds, so a listed address always loads (existing design of the `result-gallery` initiative, kept).

**Scope.**

Included:
- `selectGallery` with the new counts, the two new secondary and pieces places, and the inspiration rule.
- `loadGalleryPhotos` and `LoadedGallery` for the six places, with the same skip-and-report behavior.
- `result-gallery-types.ts` and `result-gallery.ts`: six places, new limits, optional `style` on a photo, `buildResultGallery`, `photoAt`, `loadResultPhotos` passing the percentages.
- The photo route handler accepting the six places and positions 1 to 8.
- Output contract (Provides) for RF-02 and RF-03: the list of photos per place with place, position, style (inspiration only), width, height and `src` (RF-02), and the `LoadedGallery` with bytes (RF-03). Section 5 states the signatures.
- Two interim one-line shims so the existing screen and PDF keep working until their features land (see Decisions, D7). They are removed by RF-02 and RF-03.

Excluded: the screen layout (RF-02), the PDF layout, page order and the 5 MB measurement (RF-03), the manifest, the photos, the preparation script and `next.config.mjs` (the gallery files are already traced; no change). Consumes: nothing (no dependencies).

**Business rules (PRD RF-01 Capabilities).**
- Counts: predominant looks 6, pieces looks 3, predominant accessories 6, secondary looks 4, secondary accessories 3, inspiration 2 per style, up to 8. Total at most 30.
- Looks of the predominant style: one list, `shuffleWithSeed(sortedByFile(looks), "<attempt>:gallery:look:<style>")`, the first 6 are `predominantLooks`, the next 3 are `predominantPiecesLooks` (a prefix property: the first 3 looks of an existing attempt stay the same).
- Secondary looks: the same rule as today for the secondary style, count 4, excluding every file of the 9 predominant looks. The first 2 are unchanged because the styles differ and the shuffled list is the same (inferred; for the degenerate case of equal styles the old and new lists may differ, and equal styles do not occur since `DiagnosisContent` carries two different styles (inferred)).
- Accessories: the existing round-robin by type (`pickAccessories`), count 6 for the predominant style and 3 for the secondary style, with the same seeds, so the first 3 predominant accessories are unchanged.
- Inspiration: styles with `percentages[style] > 0`, excluding the predominant and the secondary, sorted by percentage descending, ties by the order of `STYLES` in `lib/diagnostico/constants.ts`; for each, the first 2 of the same shuffled look list that style would use as predominant (seed `<attempt>:gallery:look:<style>`); a style with no looks is skipped; a style with one look gives one. Results are concatenated in that style order. With no `percentages` given, the place is empty (inferred).
- No file appears twice in one selection: looks of different styles never share a file, and inside one style the 9 predominant looks come from one list cut in 6 + 3.
- Fewer photos than a place asks for: the place holds what exists. Never an error and never a placeholder.
- Position inside a place is 1-based and counted after an unreadable photo is left out (existing behavior, kept).

**Error handling (PRD).** The photo route answers one identical 404 `NOT_FOUND "Imagem não encontrada."` for an invalid, expired or revoked link, an unpaid order or a diagnosis not ready, an unknown place, and a position outside the place limit or outside the loaded list. An unexpected error is a 500 `INTERNAL_ERROR` that never logs the token. A selected file that is missing, empty or not a JPEG is left out of the list, the rest is kept, and `console.error("result gallery: photo skipped", <manifest file>)` records it (the manifest path holds no personal data; the attempt, order and token are never logged). Selection or loading failures return an empty gallery, never throw.

**UX.** None direct (PRD Experience): a refused address shows nothing; layout is RF-02 and RF-03.

## 2. Architecture Impact

Affected components:
- `lib/diagnostico/pdf-gallery-selection.ts` (modified)
- `lib/diagnostico/pdf-gallery-photos.ts` (modified)
- `lib/diagnostico/result-gallery-types.ts` (modified)
- `lib/diagnostico/result-gallery.ts` (modified)
- `app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler.ts` (modified; `route.ts` unchanged)
- Interim shims: `lib/diagnostico/diagnosis-pdf.tsx` (slices), `components/Diagnostico/ResultView.tsx` (slices)

```mermaid
flowchart LR
    Manifest["pdf-gallery-manifest.ts"] --> Select["selectGallery"]
    Content["DiagnosisContent (styles, percentages)"] --> Select
    Attempt["orders.attempt_id"] --> Select
    Select --> Load["loadGalleryPhotos"]
    Load --> Loaded["LoadedGallery (6 places, bytes)"]
    Loaded --> Build["buildResultGallery"]
    Build --> Screen["ResultGallery (RF-02)"]
    Loaded --> Pdf["PDF render (RF-03)"]
    Loaded --> PhotoAt["photoAt"]
    PhotoAt --> Route["GET result gallery photo route"]
    Route --> Browser["Browser img request"]
```

Patterns followed: pure selection that reads no file (`pdf-gallery-selection.ts`); skip-and-report loader (`pdf-gallery-photos.ts`); client-safe contract file without `server-only` (`result-gallery-types.ts`); route handler that reuses `loadResultByToken` and answers one generic 404 (`handler.ts`); `shuffleWithSeed` (`seeded-shuffle.ts`); test fixtures in `tests/unit/diagnostico/pdf-gallery-selection-fixtures.ts`.

## 3. Technical Decisions

| Decision | Chosen approach | Alternative considered | Trade-off |
|---|---|---|---|
| D1 Keep one selection function | Grow `selectGallery` and `GallerySelection` | A second function for the new places | One rule feeds screen and PDF; existing tests must be updated for the new counts |
| D2 Prefix property | Same seeds and shuffles, larger `slice` counts | New seeds for the extra photos | Old attempts keep their first photos; proven by a frozen copy of the old rule |
| D3 Pieces looks | The next 3 of the predominant's shuffled list (indexes 6 to 8) | A separate shuffle | No repeat by construction and a stable prefix; if the style has fewer than 9 looks, the pieces place gets what is left |
| D4 Inspiration `style` | Optional `style?: Style` on `ResultGalleryPhoto`, set only for `inspiration-looks` | Required on every photo | Existing photo objects and tests stay equal; RF-02 groups by `style` |
| D5 Percentages input | Optional `percentages?: Partial<Record<Style, number>>` on `selectGallery`; `loadResultPhotos` passes `content.percentages` | Required argument | Existing callers (`chooseGallery`) keep compiling; the PDF gets inspiration only when RF-03 passes it |
| D6 Route validation | Keep `POSITION = /^[1-9]$/`, change the per-place limit from `RESULT_GALLERY_LIMITS` (max 8, still one digit) | A numeric parse with a range | No change to the generic refusal path; "08" and "0" stay refused |
| D7 Interim shims | `diagnosis-pdf.tsx` draws `predominantLooks.slice(0, 3)`, `predominantAccessories.slice(0, 3)`, `secondaryLooks.slice(0, 2)`; `ResultView.tsx` passes `.slice(0, 3)`, `.slice(0, 2)`, `.slice(0, 3)` to the three existing rows | Leave them and let rows of 6 overflow until RF-02 and RF-03 | A 3-line edit outside RF-01's files, keeps the app visually unchanged; RF-02 and RF-03 delete the slices (Wave 2 runs after this feature, so no parallel edit) |
| D8 Place names and order | `RESULT_GALLERY_PLACES = ["predominant-looks","secondary-looks","predominant-accessories","predominant-pieces-looks","secondary-accessories","inspiration-looks"]` (the first three keep their old order) | Reorder | Old arrays stay a prefix |

Assumptions and inferences:
- Six places and counts, the 6+3 cut, the inspiration rule and the optional `style` follow `docs/more-gallery-photos/research.md` "Facts and a point the PRD leaves open" (inferred, Auto-Accept: take the recommended answer).
- Inspiration looks are not excluded against other places because looks of different styles share no file (inferred, from research pattern 9).
- Equal predominant and secondary styles do not occur (inferred).
- Auto-Accept policy applied to every open point above (recommended answer taken, no interview); the status file is edited by the orchestrator, not here.
- Traceability: PRD RF-01 Provides -> Section 5 signatures; Capabilities -> Section 1 rules; Error Handling -> Section 1 and the route; Section 9 RF-01 criteria -> Section 7.

## 4. Component Overview

Backend / library:

| File path | New/Modified | Purpose | Key responsibilities |
|---|---|---|---|
| `lib/diagnostico/pdf-gallery-selection.ts` | Modified | Pure deterministic pick | New `GALLERY_COUNTS`, `GallerySelection` with six lists, `percentages` input, inspiration rule, 9-look cut |
| `lib/diagnostico/pdf-gallery-photos.ts` | Modified | Read bytes | `LoadedGallery` with six lists, `loadGalleryPhotos` reads all, skip-and-report unchanged |
| `lib/diagnostico/result-gallery-types.ts` | Modified | Client-safe contract | Six places, limits 6/3/6/4/3/8, optional `style`, `EMPTY_RESULT_GALLERY` with six keys |
| `lib/diagnostico/result-gallery.ts` | Modified | Server loader | `LOADED_KEY` for six places, `EMPTY_LOADED_GALLERY`, pass `percentages`, set `style` on inspiration photos, `photoAt` |
| `app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler.ts` | Modified | Photo route logic | Uses the new places and limits; response unchanged |
| `lib/diagnostico/diagnosis-pdf.tsx` | Modified (shim) | PDF document | Three `.slice` calls on the existing rows (D7) |
| `components/Diagnostico/ResultView.tsx` | Modified (shim) | Result screen | Three `.slice` calls on the existing rows (D7) |

Tests (see Section 7): `tests/unit/diagnostico/pdf-gallery-selection.test.ts`, `pdf-gallery-selection-compat.test.ts` (new), `pdf-gallery-selection-fixtures.ts`, `pdf-gallery-photos.test.ts`, `result-gallery.test.ts`, `result-gallery-handler.test.ts`, `tests/integration/diagnostico/result-gallery-route.test.ts`, `result-gallery-handoff.test.ts` (updated for the new counts).

## 5. API Contracts

**Selection** (`lib/diagnostico/pdf-gallery-selection.ts`)

```ts
export const GALLERY_COUNTS = {
  predominantLooks: 6, predominantPiecesLooks: 3, predominantAccessories: 6,
  secondaryLooks: 4, secondaryAccessories: 3, inspirationLooksPerStyle: 2, inspirationLooksMax: 8,
} as const;

export type GallerySelection = {
  predominantLooks: GalleryImage[];        // up to 6
  predominantPiecesLooks: GalleryImage[];  // up to 3, the next 3 of the same shuffled list
  predominantAccessories: GalleryImage[];  // up to 6
  secondaryLooks: GalleryImage[];          // up to 4
  secondaryAccessories: GalleryImage[];    // up to 3
  inspirationLooks: GalleryImage[];        // up to 8, grouped by style (GalleryImage.style), 2 per style
};

export function selectGallery(input: {
  attemptId: string; predominant: Style; secondary: Style;
  percentages?: Partial<Record<Style, number>>;  // new, optional
  manifest?: readonly GalleryImage[];
}): GallerySelection;
```

**Loader** (`lib/diagnostico/pdf-gallery-photos.ts`): `LoadedPhoto` is unchanged (`{ image: GalleryImage; data: Buffer }`).

```ts
export type LoadedGallery = {
  predominantLooks: LoadedPhoto[]; predominantPiecesLooks: LoadedPhoto[]; predominantAccessories: LoadedPhoto[];
  secondaryLooks: LoadedPhoto[]; secondaryAccessories: LoadedPhoto[]; inspirationLooks: LoadedPhoto[];
};
export function loadGalleryPhotos(selection: GallerySelection, galleryDir: string, onSkip?: (image: GalleryImage) => void): LoadedGallery;
```

**Screen contract** (`lib/diagnostico/result-gallery-types.ts`):

```ts
export const RESULT_GALLERY_PLACES = ["predominant-looks","secondary-looks","predominant-accessories",
  "predominant-pieces-looks","secondary-accessories","inspiration-looks"] as const;
export const RESULT_GALLERY_LIMITS: Record<ResultGalleryPlace, number> = {
  "predominant-looks": 6, "secondary-looks": 4, "predominant-accessories": 6,
  "predominant-pieces-looks": 3, "secondary-accessories": 3, "inspiration-looks": 8 };
export type ResultGalleryPhoto = { place: ResultGalleryPlace; position: number; src: string;
  width: number; height: number; style?: Style /* inspiration-looks only */ };
export type ResultGallery = Record<ResultGalleryPlace, ResultGalleryPhoto[]>;  // six keys
```
`EMPTY_RESULT_GALLERY`, `isResultGalleryPlace` and `resultPhotoPath(token, place, position)` keep their signatures. `result-gallery.ts` keeps `loadResultPhotos`, `buildResultGallery`, `loadResultGallery`, `photoAt` with the same signatures; `EMPTY_LOADED_GALLERY` gets six empty lists.

Example `ResultGallery["inspiration-looks"]` entry:
```json
{ "place": "inspiration-looks", "position": 3, "src": "/api/diagnostico/result/gallery/<token>/inspiration-looks/3",
  "width": 640, "height": 960, "style": "criativo" }
```

**Route** `GET /api/diagnostico/result/gallery/[token]/[place]/[position]` (existing; only the accepted places and limits change)
- Valid: 200, `Content-Type: image/jpeg`, `Content-Length`, `Cache-Control: private, max-age=3600`.
- Refused (invalid, expired or revoked token; unpaid; not ready; unknown place; position not a single digit 1-9, above the place limit, or beyond the loaded list): 404 `{ "error": { "code": "NOT_FOUND", "message": "Imagem não encontrada." } }`.
- Unexpected failure: 500 `{ "error": { "code": "INTERNAL_ERROR", "message": "Não foi possível carregar a imagem." } }`.

## 6. Data Model

Skipped: no storage, table or migration change. The manifest and the light copies are unchanged.

## 7. Testing Strategy

All tests run with Vitest `vmThreads`. Proof is `fake` for every criterion (real manifest and real light copies on disk, a fake or the local Supabase for the route); no criterion depends on a model provider or an agent. Live check: not applicable (no provider is called; the project forbids `npm run test:live` without the owner's approval and none is needed). Verification script: not applicable (no criterion of RF-01 depends on the DOM; the browser-level proof belongs to RF-02).

Acceptance tests (PRD Section 9, RF-01):

1. Full counts, no repeat (6+3, 6, 4, 3): `tests/unit/diagnostico/pdf-gallery-selection.test.ts`, `it("returns 6 + 3 predominant looks, 6 accessories, 4 secondary looks and 3 secondary accessories with no repeated file")`; also loops the 6 styles as predominant with every other as secondary and asserts at most 30 photos. Proof: fake.
2. First photos unchanged: `tests/unit/diagnostico/pdf-gallery-selection-compat.test.ts` (new), `it("keeps the first 3 looks, first 3 accessories and first 2 secondary looks of the old rule for 100 attempt identifiers")`. The test file holds a frozen copy of the old rule (the code of `pickLooks`, `pickAccessories` and the old `selectGallery` as of commit d9cedc6, with counts 3, 3, 2) built inline, runs it and the new `selectGallery` over 100 fixed attempt identifiers (`attempt-000` to `attempt-099`) and over every ordered pair of different styles with the real manifest, and asserts file-by-file equality of the first 3 predominant looks, the first 3 predominant accessories and the first 2 secondary looks. It also asserts `predominantLooks.slice(0,3)` equals the old list and that the pieces looks are indexes 6 to 8 of the same shuffled list. Proof: fake.
3. Determinism, 100 runs: `pdf-gallery-selection.test.ts`, `it("returns the same files in the same order on 100 runs")`. Proof: fake.
4. Inspiration order and limit: `pdf-gallery-selection.test.ts`, `it("picks 2 looks each of the other styles with a score above 0, by descending score, at most 8")` with the example scores Dramatico 29, Esportivo 19, Criativo 19, Tradicional 14, Romantico 12, Elegante 7 (secondary Esportivo/Natural wins the tie by `STYLES` order), plus `it("breaks ties by STYLES order and skips a style at 0%")` and `it("returns no inspiration looks when percentages are not given")`. Proof: fake.
5. Fewer photos than asked: `pdf-gallery-selection.test.ts`, `it("returns what exists, no error and no placeholder, for a style with few photos")` using a trimmed manifest from `pdf-gallery-selection-fixtures.ts` (including a style with no looks skipped in the inspiration, and a style with 1 look). Proof: fake.
6. Valid link serves the JPEG of any of the six places: `tests/unit/diagnostico/result-gallery-handler.test.ts`, `it.each(places)("serves the JPEG of %s")` and `tests/integration/diagnostico/result-gallery-route.test.ts`, `it("answers 200 image/jpeg with a private cache for every place")`. Proof: fake (local Supabase for the integration test).
7. Invalid, expired, revoked token or unpaid order: `result-gallery-handler.test.ts`, `it("refuses every bad token and an unpaid order with the same 404")`; `result-gallery-route.test.ts`, `it("gives the same answer for an unknown and a revoked link")`. Proof: fake.
8. Place or position outside the selection: `result-gallery-handler.test.ts`, `it("refuses an unknown place, a position of 0, 09 or 10, and a position above the place limit")` and `it("does not serve another photo for position 7 of predominant-looks")`. Proof: fake.
9. Missing or non-JPEG selected file: `tests/unit/diagnostico/pdf-gallery-photos.test.ts`, `it("skips a missing or non-JPEG photo in any of the six places and reports it")`; `result-gallery.test.ts`, `it("leaves a damaged photo out, keeps the others, compacts positions and logs only the manifest file")`. Proof: fake.
10. No file name, folder or attempt id in the page or the addresses: `result-gallery.test.ts`, `it("builds src addresses with only the token, the place and the position for the six places")` and `it("does not put any manifest file or attempt id in the gallery object")`; the rendered-page part is also covered in RF-02's test. Proof: fake.

Also updated in this feature (regression of the grown contract): `pdf-gallery-selection-handoff.test.ts` and `result-gallery-handoff.test.ts` (the existing selection-to-screen and selection-to-PDF hand-offs run with the new counts), `pdf-gallery-pages.test.ts` and `result-view-gallery.test.ts` (must stay green through the shims, D7), `deployed-files.test.ts` (unchanged, must stay green).

Hand-off tests (cross-feature, RF-01 is the provider): the three PRD cross-feature criteria are "Proven by RF-02 and RF-03" and are implemented by those features (screen loads photos through their addresses and each in its place: RF-02; same files in the same order on screen and PDF: RF-02 and RF-03; every selected photo embedded and none outside the selection: RF-03). Covered by the hand-off tests of RF-02 and RF-03, implemented after this feature.

Test data and fixtures: the real manifest (`lib/diagnostico/pdf-gallery-manifest.ts`) and the light copies in `assets/pdf-gallery/`; trimmed manifests in `tests/unit/diagnostico/pdf-gallery-selection-fixtures.ts`; `createGeneratedOrder`, `mintResultToken` in `tests/integration/diagnostico/helpers.ts`. The integration route test uses the shared local `postgres` database; run it only when no other session runs integration tests (project rule).

Not tested here: the screen layout and lazy loading (RF-02), the PDF layout, page count and 5 MB size (RF-03), the photo content itself.
