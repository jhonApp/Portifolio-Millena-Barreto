# RF-03. Result-based Image Selection: Technical Specification

PRD: docs/prd/PRD-PDF-Gallery.md · Scope covered: whole feature (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** a pure, deterministic function `selectGallery` in `lib/diagnostico/pdf-gallery-selection.ts`. From the attempt identifier, the predominant style, the secondary style and the gallery manifest, it returns the photos the diagnosis PDF will show: up to 3 looks and up to 3 accessories of the predominant style and up to 2 looks of the secondary style, in display order. It opens no file, does not mutate its input and never throws.

**Why:** the PDF must feel made for the customer (same styles, varied accessory types), must show identical photos every time the same attempt is rendered (first PDF, regeneration, e-mail resend) and must differ between customers with the same styles. A pure function over the manifest, seeded with the attempt identifier through the existing `shuffleWithSeed` (`lib/diagnostico/seeded-shuffle.ts`), gives all three without storing anything (no migration, no change to `results.content`).

**Scope:**

**Included:**
- The module `lib/diagnostico/pdf-gallery-selection.ts` exporting `GALLERY_COUNTS`, `GallerySelection` and `selectGallery`, exactly as fixed in the "Shared contract of the batch" of `docs/research.md`.
- Input contract (Consumes, from RF-01): the manifest `PDF_GALLERY: readonly GalleryImage[]` of `lib/diagnostico/pdf-gallery-manifest.ts` (style, kind, accessory type, file, width, height). Used as the default value of the `manifest` parameter; tests pass fixture manifests instead.
- Output contract (Provides, to RF-04): `GallerySelection` with `predominantLooks`, `predominantAccessories` and `secondaryLooks`, each a `GalleryImage[]` in the order shown, carrying file, width and height.
- The seeds `${attemptId}:gallery:look:${style}`, `${attemptId}:gallery:types:${style}` and `${attemptId}:gallery:accessory:${style}:${type}`.
- Unit tests with fixture manifests, one hand-off test that reads the real `PDF_GALLERY`, and a static guard that the module reads no file.

**Deferred:** none.

**Excluded:** the manifest and the light copies (RF-01), the deployed-file tracing (RF-02), the drawing of the photos, reading their bytes and the size fallback (RF-04), passing `attemptId` from `generation.ts` to the render (RF-04), the website result screen (`lib/diagnostico/style-images.ts`, unchanged), any migration or stored data.

**Requirements / Business Rules** (PRD RF-03 Capabilities):

Counts: `GALLERY_COUNTS = { predominantLooks: 3, predominantAccessories: 3, secondaryLooks: 2 }`.

Ordering used everywhere: entries are sorted by `file` with a plain code-unit comparison (`a.file < b.file ? -1 : a.file > b.file ? 1 : 0`, not `localeCompare`, so the order does not depend on the runtime locale) before any shuffle. The sort runs on a copy; the manifest is never mutated. The result therefore does not depend on the order of the manifest.

Algorithm of `selectGallery({ attemptId, predominant, secondary, manifest = PDF_GALLERY })`:

1. **Looks of a style** (`pickLooks(style, count, exclude)`): take the entries with `style` and `kind === "look"`, drop the files in `exclude`, sort by `file`, `shuffleWithSeed(list, \`${attemptId}:gallery:look:${style}\`)`, return the first `count` (all of them when fewer exist). `predominantLooks = pickLooks(predominant, 3, [])`.
2. **Secondary looks:** `secondaryLooks = pickLooks(secondary, 2, files of predominantLooks)`. Because the styles differ, the exclusion normally removes nothing; when `secondary === predominant` (defensive, a diagnosis never does this) it guarantees the 2 secondary looks are never photos already chosen for the predominant style (inferred).
3. **Accessories of the predominant style** (`pickAccessories`):
   a. Take the entries with `style === predominant` and `kind === "accessory"`; sort by `file`. A `null` type is treated as the type `""` (inferred; RF-01 gives every accessory a type).
   b. Group them by type. The distinct types are sorted alphabetically (code-unit order) and then `shuffleWithSeed(types, \`${attemptId}:gallery:types:${style}\`)`. The result is the **type order**.
   c. For each type, `shuffleWithSeed(entriesOfType, \`${attemptId}:gallery:accessory:${style}:${type}\`)` gives the **photo order of that type** (the entries of a type are already sorted by `file`).
   d. Fill in rounds. Round 0 takes the first photo of each type in type order. If fewer than 3 are chosen and photos remain, round 1 takes the second photo of each type (types that have one), in type order, and so on. Stop as soon as 3 photos are chosen or no photo is left. The display order is the order of choice.
   e. Consequences: with 3 or more types, the 3 photos come from the first 3 types of the type order, so they are of 3 different types (a type never repeats while another type still has a photo). With 2 types, round 0 gives one photo of each and round 1 starts at the first type of the type order. With 1 type (Romântico: sunglasses only), the 3 photos are the first 3 of that type's shuffled order. No photo is ever repeated.
4. **Result:** `{ predominantLooks, predominantAccessories, secondaryLooks }`. The returned arrays are new arrays; the entries are the same object references as in the manifest (not copies), so the caller must treat them as read-only (inferred).

Edge rules:
- A style with fewer images than the count returns all it has, without repetition. A style with 0 images of a kind, or absent from the manifest, gives `[]` for that kind (Elegante, Dramático, the accessories of Criativo).
- Empty or non-array `manifest`, unknown style values and an empty `attemptId` produce empty lists or a valid selection, never an exception: the function filters with plain comparisons and wraps nothing in `try/catch` because nothing in it can throw for these inputs; entries that are `null` or lack `style`, `kind` or `file` are skipped (inferred).
- The PRD wording "1 look gives 1" is covered by the same rule (`slice` of a shorter list).

**Requirements / UX Flows:** no screen. The visible effect is in the PDF (RF-04): two customers with the same styles see different photos; the same attempt always sees the same photos.

**Error Handling:** the function has no failure mode. It does not read files, call the network or touch a database, so a missing style or an empty manifest returns empty lists (PRD RF-03 and the Section 9 criteria "style missing from the manifest" and "style with no images"). It writes no log (nothing to report, and logs must not carry the attempt identifier: `tests/unit/diagnostico/no-personal-data-in-logs.test.ts`). A photo that is listed but missing on disk is RF-04's concern.

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/pdf-gallery-selection.ts` (new)
- `lib/diagnostico/seeded-shuffle.ts` (used, unchanged)
- `lib/diagnostico/constants.ts` (type `Style`, used, unchanged)
- `lib/diagnostico/pdf-gallery-manifest.ts` (RF-01, imported for the default value and the type `GalleryImage`)
- `tests/unit/diagnostico/pdf-gallery-selection.test.ts` (new)
- `tests/unit/diagnostico/pdf-gallery-selection-handoff.test.ts` (new)

```mermaid
flowchart LR
    Gen["RF-04 caller (renderDiagnosisPdf)"] -->|"attemptId, predominant, secondary"| Sel["selectGallery"]
    Man["PDF_GALLERY (RF-01 manifest)"] -->|"default manifest"| Sel
    Sel --> Shuf["shuffleWithSeed"]
    Sel -->|"GallerySelection"| Gen
```

**Patterns followed:**
- Seeded picks with `${attemptId}:<kind>:<style>` seeds and `shuffleWithSeed`: `lib/diagnostico/diagnosis-composer.ts`, `lib/diagnostico/seeded-shuffle.ts`.
- Pure modules in `lib/diagnostico/` with kebab-case names and unit tests in `tests/unit/diagnostico/<name>.test.ts`.
- TypeScript target is the ES5 default (`tsconfig.json`, no `target`): use arrays and plain objects for grouping, no `for..of` over `Map` or `Set`, no `Object.entries` iteration tricks that need downlevel iteration (observed in research.md).
- Vitest `vmThreads` pool only (`vitest.config.mts`); no new test configuration.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Source of randomness | `shuffleWithSeed` with the attempt identifier in the seed | `Math.random`, or store the picks in `results.content` | No storage and no migration, and re-renders stay identical; the picks change if the manifest changes (a new photo can alter a past attempt's picks on regeneration, accepted: the PRD asks for stable picks for the same manifest) |
| Order of input | Sort by `file` (code-unit comparison) before shuffling | Trust the manifest order | Independent of disk order and locale; costs one sort of at most a few dozen entries |
| Accessory variety | Type order shuffled with its own seed; one photo per type per round | Shuffle all accessories and filter duplicate types | Guarantees 3 different types when 3 exist and fills from used types only when needed; slightly more code |
| Few types | Round-robin by rounds in type order | Take all remaining photos of the first type | Spreads the repetition across types; for one type it equals the first 3 shuffled photos |
| Module placement | Pure module with no `server-only` and no file access | Do the selection inside `diagnosis-pdf.tsx` | Testable without a render; usable by RF-04 on the server and by tests |

**Assumptions:**
- Written against the PRD and the shared contract of `docs/research.md`; RF-01 (manifest) is not implemented yet and that was resolved by the owner. The default `PDF_GALLERY` import compiles only once RF-01 exists; until then the tests of Section 7 that use fixtures are the proof and the hand-off test waits for RF-01 (see the plan's Prerequisites).
- `(inferred)` Sorting uses the code-unit comparison of `file`; the PRD only says "sorted by file name".
- `(inferred)` The type order is sorted alphabetically and then shuffled, so it does not depend on the manifest order; the PRD says "types in shuffled order".
- `(inferred)` Rounds: with fewer than 3 types, the rest is taken by rounds over the types in type order; the PRD says "the rest are taken from the types already used".
- `(inferred)` Accessories with a `null` type are grouped under `""`.
- `(inferred)` Secondary looks exclude the files already chosen as predominant looks when both styles are equal.
- `(inferred)` Malformed manifest entries (null, missing `style`, `kind` or `file`) are skipped instead of throwing.
- `(inferred)` The returned entries are the manifest's own objects (no cloning).
- `(inferred)` The "at least 20 different sets" criterion uses the fixed identifiers `00000000-0000-4000-8000-0000000000NN`, with `NN` from `00` to `99` (a valid UUID v4 shape; 120 possible sets of 3 from 10 looks, so 20 is far below the expected number of distinct sets).
- Auto-Accept policy (batch mode): every item above is the recommended default taken without asking; the feature has no Core/Full split, so the whole PRD block is included.
- Traceability: PRD Section 5 stories of RF-03, Section 6 RF-03 (Consumes, Provides, Capabilities, Experience), Section 8 (depends on RF-01), Section 9 per-feature and cross-feature criteria naming RF-03.
- No ADR candidate: the decisions above are local to one module.

## 4. Component Overview

**Backend (server library)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/pdf-gallery-selection.ts` | New | Pick the photos of one diagnosis | Export `GALLERY_COUNTS`, `GallerySelection`, `selectGallery`; implement the looks, accessory and secondary rules of Section 1 with the three seeds; never throw, never mutate, never read a file |
| `lib/diagnostico/pdf-gallery-manifest.ts` | Existing (RF-01) | Source of images | Provides `GalleryImage` and `PDF_GALLERY`; not edited here |
| `lib/diagnostico/seeded-shuffle.ts` | Existing | Deterministic shuffle | Used as is |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/pdf-gallery-selection.test.ts` | New | Prove the algorithm on fixture manifests | Fixtures (small and realistic inventory), determinism, variety, edge cases, immutability, no file access |
| `tests/unit/diagnostico/pdf-gallery-selection-handoff.test.ts` | New | Prove the RF-01 to RF-03 hand-off | Run the selection on the real `PDF_GALLERY` and check every pick exists in it with the declared style, kind and type |

## 5. API Contracts

The public function is the only interface (no HTTP endpoint).

```ts
export const GALLERY_COUNTS = { predominantLooks: 3, predominantAccessories: 3, secondaryLooks: 2 } as const;
export type GallerySelection = {
  predominantLooks: GalleryImage[];
  predominantAccessories: GalleryImage[];
  secondaryLooks: GalleryImage[];
};
export function selectGallery(input: {
  attemptId: string;
  predominant: Style;
  secondary: Style;
  manifest?: readonly GalleryImage[]; // default PDF_GALLERY
}): GallerySelection;
```

- Inputs: `attemptId` is any string (used only as seed text); `predominant` and `secondary` are keys of `STYLES`; `manifest` is read-only.
- Output: always an object with the 3 arrays; never `null`, never throws. Array lengths are at most 3, 3 and 2.
- Example (Elegante predominant, Tradicional secondary, real inventory): `{ "predominantLooks": [], "predominantAccessories": [], "secondaryLooks": [ { "style": "tradicional", "kind": "look", "type": null, "file": "tradicional/looks/tradicional-4.jpg", "width": 640, "height": 960 }, { "style": "tradicional", "kind": "look", "type": null, "file": "tradicional/looks/tradicional-9.jpg", "width": 640, "height": 960 } ] }` (file names illustrative).

## 6. Data Model

Skipped: no storage, no migration, nothing added to `results.content` or to `diagnosisContentSchema`.

## 7. Testing Strategy

**Fixtures** (in `tests/unit/diagnostico/pdf-gallery-selection.test.ts`, built by a small helper `makeImages(style, kind, type, count)` that generates `file` names like `esportivo_natural/accessories/bolsa-1.jpg`, deep-frozen with `Object.freeze` to prove no mutation):
- `smallManifest`: Esportivo Natural 4 looks and 4 accessories of 2 types, Tradicional 3 looks, Romântico 1 look.
- `realInventory`: Esportivo Natural 10 looks and 16 accessories (several types: bolsa, colar, oculos, relogio, mochila, bandana...); Tradicional 10 looks and 20 accessories; Romântico 10 looks and 7 accessories all of type `oculos`; Criativo 12 looks and 0 accessories; Elegante and Dramático 0 and 0. (This models the inventory of the PRD; the numbers of the PRD criterion "Romântico 5 pairs" are covered by a fixture variant with 5 sunglasses and 9 looks.)
- Attempt identifiers: `makeAttemptId(n) = "00000000-0000-4000-8000-" + String(n).padStart(12, "0")`, which gives `00000000-0000-4000-8000-0000000000NN` for `n` from 0 to 99.

**Proof legend:** all criteria are `fake` (pure function over fixtures; no provider, no agent). The hand-off criterion is `fake` against the real committed manifest.

**Acceptance tests** (file `tests/unit/diagnostico/pdf-gallery-selection.test.ts`, describe `selectGallery`):

| # | PRD Section 9 criterion (RF-03) | Proof | Test names |
|---|---|---|---|
| AC-1 | Esportivo Natural + Tradicional: 3 looks and 3 accessories of Esportivo Natural, 3 different accessory types, 2 looks of Tradicional | fake | `returns 3 looks, 3 accessories of 3 different types and 2 secondary looks`; `accessories come only from the predominant style and looks only from their own style` |
| AC-2 | Same attempt, 100 runs or the manifest in another order: identical result | fake | `gives the same selection for the same attempt over 100 runs`; `gives the same selection when the manifest order is reversed or shuffled`; `uses a code-unit sort that does not depend on the locale` |
| AC-3 | 100 different attempt ids, same styles: at least 20 different sets of 3 looks | fake | `gives at least 20 different sets of 3 looks among 100 attempt ids` (ids from `makeAttemptId(0..99)`; a set is the sorted list of the 3 files joined into a key); `changes the secondary looks between attempts` |
| AC-4 | Romântico (sunglasses only): 3 different pairs of sunglasses (5 exist) and 3 looks | fake | `returns 3 different sunglasses for a style with one accessory type`; `fills from the types already used when there are fewer than 3 types` (2-type fixture: one of each type first, then the first type again, no repeated file) |
| AC-5 | Style with fewer images than the count: all it has, no repeat | fake | `returns all images when fewer than the count exist`; `returns 1 look for a style with 1 look`; `never repeats a file in any list`; `secondary looks never repeat predominant looks even when both styles are equal` |
| AC-6 | Elegante predominant and Tradicional secondary: empty predominant lists, 2 secondary looks, nothing throws | fake | `returns empty predominant lists for a style with no images and still fills the secondary looks`; `returns no accessories for Criativo and 3 looks`; `never throws for an empty manifest, an empty attempt id or malformed entries` |
| AC-7 | Style missing from the manifest: empty lists | fake | `returns empty lists for a style missing from the manifest` |

Additional guards (same file, derived from the PRD capabilities): `does not mutate the manifest` (deep-frozen fixtures plus a JSON snapshot compared before and after), `returns new arrays on every call`, `never selects two accessories of the same type while another type still has a photo` (checked over the 100 ids on the real-inventory fixture), and `module reads no file` (a static test that reads `lib/diagnostico/pdf-gallery-selection.ts` as text and asserts it does not import `fs`, `node:fs`, `path` file access or `server-only`).

**Hand-off test (consumer of RF-01)** in `tests/unit/diagnostico/pdf-gallery-selection-handoff.test.ts`:
- Criterion (cross-feature): "Given the manifest provided by RF-01, when RF-03 runs the selection for a style, then every selected image exists in the manifest and has the style, kind and accessory type the manifest declares". Provider RF-01, consumer RF-03. Test `selects only images that exist in the real PDF_GALLERY with their declared style, kind and type`: imports the real `PDF_GALLERY` (no mock, no `manifest` parameter), runs `selectGallery` for every ordered pair of distinct styles in `STYLES` over the 100 fixed identifiers, and asserts that each returned image is found by `file` in `PDF_GALLERY` and has the same `style`, `kind`, `type`, `width` and `height`, that predominant lists have the predominant style and secondary lists the secondary style, and that accessories have a non-null type. A second test, `fills the lists according to the real inventory`, asserts that the list lengths equal `min(count, number of images of that style and kind in PDF_GALLERY)`. It needs RF-01 merged.
- Where RF-03 is the **provider** (criterion "Given the selection provided by RF-03, when RF-04 generates the PDF..."): covered by the hand-off test of RF-04, implemented after this feature.

**Live checks:** Live check: not applicable. The selection calls no model, provider or agent and reads no file.

**Verification script:** Verification script: not applicable. No criterion depends on the DOM; the feature has no screen.

**Test data and fixtures:** fixtures are generated inside the test file; the hand-off test uses the committed manifest `lib/diagnostico/pdf-gallery-manifest.ts`. No database, no network, no secrets.

**Not tested here:** that the photos are drawn, readable on disk, in the stored PDF or identical in the e-mail resend (RF-04); that the manifest matches the folder (RF-01); the deployed files (RF-02).

**Commands:** `npm test` (unit, the new files run in the existing `vmThreads` pool), `npm run typecheck`, `npm run lint` (no new warning).
