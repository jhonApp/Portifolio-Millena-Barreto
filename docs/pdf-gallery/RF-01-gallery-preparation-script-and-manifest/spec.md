# RF-01. Gallery Preparation Script and Manifest: Technical Specification

PRD: docs/prd/PRD-PDF-Gallery.md · Scope covered: whole feature (it has no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** a Node script, `scripts/generate-pdf-gallery.mjs` (npm script `pdf:gallery`), that reads the owner's photos from `assets/pdf-images/<style>/`, writes one light JPEG copy of each look and accessory into `assets/pdf-gallery/<style>/looks/` or `assets/pdf-gallery/<style>/accessories/`, and writes the generated module `lib/diagnostico/pdf-gallery-manifest.ts` that lists every copy (style, kind, accessory type, file, width, height). It also prints a report per style (what was found, ignored, failed and what is missing). A unit test compares the manifest with the files on disk.

**Why:** the owner's folders are inconsistent (`look`, `looks`, `acessorio`; names with spaces and capitals) and heavy (about 8 MB). The PDF has a 2 MB bucket limit and 8 pages, so it must read light copies, and no code may depend on hand-typed file names. A generated manifest gives RF-03 (selection) and RF-04 (PDF) typed, stable data, and a test makes a wrong file visible before a customer receives it.

**Scope:**

**Included:**
- The command and its npm script, the report, the light copies and the manifest module (PRD RF-01 Capabilities and Experience).
- Output contracts (Provides): the folder of light copies, one subfolder per style, used by RF-02; the manifest `PDF_GALLERY` and `PDF_GALLERY_FOLDER` (`GalleryImage`: `style`, `kind`, `type`, `file`, `width`, `height`), used by RF-03 (and read through RF-03 by RF-04). Shapes are the ones fixed in `docs/research.md`, section "Shared contract of the batch".
- Input contracts (Consumes): none from another feature. The script reads the owner's images and the 6 cover paths from `lib/diagnostico/pdf-image-files.ts` (existing code).
- The unit tests of the script and of the manifest (Section 7).

**Deferred:** none.

**Excluded:** the selection (RF-03), the deployed-function tracing (RF-02), drawing photos in the PDF (RF-04); `scripts/generate-pdf-images.mjs` (cover images) stays unchanged; nothing in `assets/pdf-images` is created, moved, renamed or deleted; no photos for Elegante, Dramatico and the accessories of Criativo (the owner sends them later); no quality check and no minimum size beyond the constant at 0.

**Requirements / Business Rules:**
- **Source layout:** a style folder `assets/pdf-images/<folder>/` maps to a style key: `esportivo` to `esportivo_natural`; every other folder name equals the key. A folder that is not a style is ignored with the reason "folder is not a known style".
- **Kind:** an image inside a sub-folder named `look` or `looks` is a look; inside `acessorio` is an accessory (case-insensitive, `(inferred)`). Any other sub-folder, and any image placed directly in a style folder or at the root of `assets/pdf-images`, is ignored and listed with the reason "folder is not a look or accessory folder". A file that is not `.jpg`, `.jpeg`, `.png` or `.webp` is ignored with the reason "not an image" `(inferred)`.
- **Covers:** the 6 files named in `PDF_IMAGE_FILES` are skipped and listed as "cover". The script reads them from `lib/diagnostico/pdf-image-files.ts` by text (the script is plain ESM and cannot import TypeScript); a unit test proves the read list equals the real `PDF_IMAGE_FILES`.
- **Accessory type:** take the file name without extension, lower case, accents removed, split on any run of non-alphanumeric characters; drop leading tokens that are a style prefix (`esportivo`, `tradicional`, `elegante`, `romantico`, `criativo`, `dramatico`) or `acessorio`; the first remaining token is the type. If no token remains, or it is only digits, the type is `outro` and the report lists the file as a warning `(inferred)`. Examples: `acessorio-bolsa-10.jpg` gives `bolsa`; `esportivo-acessorio-colar-1.jpg` gives `colar`; `oculos-LA LULAH.jpg` gives `oculos`; `oculos-sol-1.jpg` gives `oculos`. A look has `type: null`.
- **Light copy:** at most 640 x 1100 px (`fit: inside`), never enlarged, flattened on white, JPEG quality 72 with mozjpeg. Output name: lower case, accents removed, every run of non-alphanumeric characters becomes `-`, trimmed, extension `.jpg` (`oculos-LA LULAH.jpg` gives `oculos-la-lulah.jpg`). If two sources give the same name in one folder, sources are sorted by relative path and the later ones get `-2`, `-3` `(inferred)`; the report lists the collision.
- **Constant:** `PDF_GALLERY_MIN_WIDTH = 0` in the script. A source image whose width is below it is skipped and listed with the reason "narrower than PDF_GALLERY_MIN_WIDTH". With 0 nothing is skipped for its size (owner decision).
- **Manifest:** entries sorted by `style`, then `kind`, then `file`, by plain string comparison (not locale) `(inferred)`; `width` and `height` are those of the light copy (the size RF-04 lays out), read from the written file. The file is `\n`-terminated with `\n` line endings, so two runs on the same files give byte-identical output.
- **Rebuild:** the command rebuilds `assets/pdf-gallery`: a `.jpg` copy that the run did not produce is deleted, so the folder and the manifest never disagree `(inferred)`. It only deletes inside `assets/pdf-gallery`.
- **Inventory today** (before light copies, PRD): Esportivo Natural 10 looks and 16 accessories; Tradicional 10 and 20; Romantico 10 and 7 (sunglasses only); Criativo 12 and 0; Elegante 0 and 0; Dramatico 0 and 0 (42 looks, 43 accessories).

**Requirements / UX Flows:** the user is the owner at a terminal.
1. She adds `assets/pdf-images/elegante/looks/elegante-1.jpg` and runs `npm run pdf:gallery` (or `node scripts/generate-pdf-gallery.mjs`).
2. The report prints, per style: `elegante: 1 look, 0 accessories` (with the accessory types and counts when there are any), then `missing: accessories` for a style that has no look or no accessory, then the ignored files with their reasons, the covers skipped, the failed files, and the total size of the copies in KB.
3. The copy exists in `assets/pdf-gallery/elegante/looks/` and the manifest has one more entry; the next PDF of an Elegante customer can use it (RF-03, RF-04).
4. A file in an unexpected folder (`romantico/novos/x.jpg`) appears under "ignored" with the reason "folder is not a look or accessory folder".

**Error Handling:**
- **Corrupt or unreadable image:** detected when sharp fails to read it; the script prints its relative path and the error message, records it under "failed", continues with the others, and the manifest still lists every other image. Exit code stays 0 so one bad file does not hide the run `(inferred)`. A copy made earlier for that source is removed by the rebuild rule.
- **Source folder missing:** exit code 1 with the message `Source folder not found: assets/pdf-images`; nothing is written.
- **Write failure (disk, permission):** exit code 1 with the path; the manifest is written last and by a temporary file plus rename, so a half manifest is never left (PRD Experience).
- **Logs:** console only; names are photo file names, never personal data.
- **No retry or fallback:** the owner fixes the cause and runs the command again; the run is idempotent.

## 2. Architecture Impact

**Affected components:**
- `scripts/generate-pdf-gallery.mjs` (new): the generator.
- `assets/pdf-gallery/**` (new, generated, committed): the light copies.
- `lib/diagnostico/pdf-gallery-manifest.ts` (new, generated, committed): the manifest module.
- `package.json` (modified): one npm script `pdf:gallery`.
- `tests/unit/diagnostico/pdf-gallery-script.test.ts` and `tests/unit/diagnostico/pdf-gallery-manifest.test.ts` (new).
- Read only: `assets/pdf-images/**`, `lib/diagnostico/pdf-image-files.ts`, `lib/diagnostico/constants.ts` (`STYLES`, type `Style`).

```mermaid
flowchart LR
    Owner["Owner"] -->|"npm run pdf:gallery"| Script["scripts/generate-pdf-gallery.mjs"]
    Src["assets/pdf-images (owner photos)"] --> Script
    Covers["lib/diagnostico/pdf-image-files.ts"] -->|"6 cover paths"| Script
    Script -->|"sharp, 640 x 1100, q72"| Copies["assets/pdf-gallery/style/kind/slug.jpg"]
    Script -->|"generated module"| Manifest["lib/diagnostico/pdf-gallery-manifest.ts"]
    Script --> Report["Console report"]
    Manifest --> Test["pdf-gallery-manifest.test.ts"]
    Copies --> Test
    Copies -.->|"RF-02 traces"| Deploy["Deployed PDF function"]
    Manifest -.->|"RF-03 reads"| Select["selectGallery"]
```

**Patterns followed:**
- Plain `.mjs` script with `sharp`, `existsSync`, `mkdirSync`, `statSync`, console output of `file KB`: `scripts/generate-pdf-images.mjs`.
- File-name-only registry module, safe in browser and server, typed with `Style`: `lib/diagnostico/pdf-image-files.ts`.
- Test that opens real light copies with `sharp` and compares their size with a registry: `tests/unit/diagnostico/duel-looks.test.ts`.
- TypeScript target is the ES5 default (`tsconfig.json`): the test code avoids iterating `matchAll` or `.entries()`; the script is `.mjs` and runs on Node 24.
- Tests live in `tests/unit/diagnostico/`, Vitest pool `vmThreads` only (CLAUDE.md, `vitest.config.mts`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Testability of a `.mjs` script | The script exports pure helpers (`classifyFolder`, `accessoryType`, `slugName`, `renderManifest`, `buildGallery`, `verifyGallery`, `formatReport`) and runs its CLI only when it is the entry file | Test by spawning `node` and reading files | Slightly more structure in the script; fast fixture tests in a temp folder, no write to the real gallery from a test |
| Reading the 6 cover paths | Parse the quoted values of `lib/diagnostico/pdf-image-files.ts` by text in the script, and prove equality with the real `PDF_IMAGE_FILES` in a test | Hard-code the 6 paths in the script | Regex coupling to the file's format, guarded by the test; no second list to forget |
| Where the manifest sizes come from | Width and height of the light copy, read after writing | Size of the source | The copy is what RF-04 draws; the test can re-read the same file |
| Stale copies | The run deletes `.jpg` copies it did not produce, inside `assets/pdf-gallery` only | Leave old copies | Folder and manifest always agree; a removed source removes its copy |
| Idempotence | Sort sources by path, sort entries by plain string comparison, no timestamps in the manifest | Include a generation date | Byte-identical manifest on a second run; no date in the file |
| Manifest write | Build everything in memory, write copies, then write the manifest through a temporary file and rename | Write the manifest while scanning | Never a half manifest; one extra rename |
| Files in git | Commit the copies and the manifest | Generate them in the build | The deployed bundle and tests see them without a build step; about 4 MB in git (PRD estimate) |

**Assumptions:**
- Written against the PRD and the shared contract of `docs/research.md`; none of the dependencies of this batch is implemented yet (RF-01 is the first, resolved by the owner). RF-02, RF-03 and RF-04 consume the names, paths and shapes of this spec unchanged.
- The contract is kept as written: script name, `PDF_GALLERY_MIN_WIDTH = 0`, 640 x 1100, quality 72, mozjpeg, `GalleryImage`, `PDF_GALLERY`, `PDF_GALLERY_FOLDER`.
- Auto-Accept (batch mode, recommended answer taken for each open question): every item below marked `(inferred)` was decided this way.
- (inferred) Folder names `look`, `looks`, `acessorio` match case-insensitively; accepted extensions are `.jpg`, `.jpeg`, `.png`, `.webp`.
- (inferred) The accessory type falls back to `outro` with a warning in the report when no word follows the prefix.
- (inferred) Output name collisions get `-2`, `-3` suffixes after sorting by source path.
- (inferred) Plain string comparison orders the manifest.
- (inferred) A corrupt image leaves exit code 0; a missing source folder or a write failure gives exit code 1.
- (inferred) The run deletes stale copies, only inside `assets/pdf-gallery`.
- (inferred) The manifest test uses lower bounds for the owner's inventory (at least 42 looks and 43 accessories) so adding photos does not break it; the exact 42 and 43 are checked from the report in the plan (step 7).
- (inferred) The generated module is formatted one entry per line with double quotes and a header comment "generated by scripts/generate-pdf-gallery.mjs, do not edit".
- (inferred) `package.json` is modified by another session in the working tree; this feature adds only the `pdf:gallery` line and does not touch the other changes.
- (inferred) Typecheck accepts a test importing the `.mjs` helpers (`allowJs: true`, `**/*.ts` included); if it does not, a JSDoc type or a `.d.mts` next to the script is the fix.

**Traceability:** PRD Section 5 RF-01 stories and Section 6 RF-01 Provides/Capabilities/Experience give Section 1; Section 9 RF-01 criteria give Section 7; the shared contract of `docs/research.md` fixes names and shapes in Sections 4, 5 and 6.

## 4. Component Overview

**Script**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `scripts/generate-pdf-gallery.mjs` | New | The command | Scan sources, classify, name, resize with sharp, write copies and the manifest, print the report; export the pure helpers and `verifyGallery` |
| `package.json` | Modified | Expose the command | Add `"pdf:gallery": "node scripts/generate-pdf-gallery.mjs"` |

**Generated data (committed)**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/pdf-gallery-manifest.ts` | New (generated) | Manifest | Export `GalleryImage`, `PDF_GALLERY`, `PDF_GALLERY_FOLDER`; header "do not edit"; no imports other than `type Style` |
| `assets/pdf-gallery/<style>/looks/<slug>.jpg` | New (generated) | Light look copies | At most 640 x 1100, JPEG q72 |
| `assets/pdf-gallery/<style>/accessories/<slug>.jpg` | New (generated) | Light accessory copies | Same limits |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/pdf-gallery-script.test.ts` | New | Behavior of the script on a temp fixture | Classification, types, names, covers, sizes, minimum width, idempotence, corrupt image, originals untouched, report |
| `tests/unit/diagnostico/pdf-gallery-manifest.test.ts` | New | Guard over the real files | `verifyGallery` on the real manifest and folder, negative cases, shape, sorting, inventory lower bound |

## 5. API Contracts

No HTTP endpoint. The public interfaces of this feature are the command and the manifest module.

**Command:** `node scripts/generate-pdf-gallery.mjs` (or `npm run pdf:gallery`). No arguments. Reads `assets/pdf-images`, writes `assets/pdf-gallery` and `lib/diagnostico/pdf-gallery-manifest.ts`. Exit 0 on a finished run (including ignored or failed files), 1 on a fatal error with a message naming the path. Sample report:

```
tradicional: 10 looks, 20 accessories (bolsa 5, colar 3, oculos 4, ...)
criativo: 12 looks, 0 accessories
  missing: accessories
elegante: 0 looks, 0 accessories
  missing: looks, accessories
ignored: 1
  romantico/novos/x.jpg - folder is not a look or accessory folder
covers skipped: 6
failed: 0
total size of copies: 3900 KB
```

**Script exports** (used by the tests; short signatures):

```js
export const PDF_GALLERY_MIN_WIDTH = 0;
export function classifyFolder(name)            // "look" | "accessory" | null
export function accessoryType(fileName)         // "bolsa", "colar", "oculos", ... or "outro"
export function slugName(fileName)              // "oculos-la-lulah.jpg"
export function readCoverFiles(pdfImageFilesPath) // string[] of "folder/file.jpg"
export function renderManifest(entries)         // deterministic module text
export async function buildGallery(options)     // { entries, ignored, covers, failed, warnings, bytes }
export function formatReport(result)            // string
export async function verifyGallery({ entries, galleryRoot, coverFiles }) // string[] problems, [] when ok
```

`buildGallery` options: `sourceRoot`, `outRoot`, `manifestPath`, `coverFiles`, `minWidth` (defaults: `assets/pdf-images`, `assets/pdf-gallery`, `lib/diagnostico/pdf-gallery-manifest.ts`, the parsed covers, `PDF_GALLERY_MIN_WIDTH`), all resolved from the repository root, not from the current folder.

**Manifest module** (fixed by the shared contract):

```ts
// generated by scripts/generate-pdf-gallery.mjs, do not edit
import type { Style } from "./constants";
export type GalleryImage = {
  style: Style; kind: "look" | "accessory"; type: string | null;
  file: string; width: number; height: number;
};
export const PDF_GALLERY_FOLDER = "assets/pdf-gallery";
export const PDF_GALLERY: readonly GalleryImage[] = [
  { style: "esportivo_natural", kind: "accessory", type: "bandana", file: "esportivo_natural/accessories/esportivo-acessorio-bandana-1.jpg", width: 480, height: 640 },
  { style: "tradicional", kind: "look", type: null, file: "tradicional/looks/tradicional-3.jpg", width: 540, height: 810 },
];
```

`verifyGallery` problems are plain strings such as `entry has no file: tradicional/looks/x.jpg`, `file has no entry: criativo/looks/y.jpg`, `size mismatch: tradicional/looks/z.jpg (manifest 540x810, file 540x800)`, `cover in gallery: tradicional/looks/tradicional.jpg`.

## 6. Data Model

No database and no migration. The data is files plus the manifest.

**Folder layout** (`<style>` is a key of `STYLES`):
- `assets/pdf-gallery/<style>/looks/<slug>.jpg`
- `assets/pdf-gallery/<style>/accessories/<slug>.jpg`

**Manifest entry** (`GalleryImage`, see Section 5):

| Field | Type | Rule |
|---|---|---|
| `style` | `Style` | One of the 6 keys |
| `kind` | `"look" \| "accessory"` | From the source folder |
| `type` | `string \| null` | Accessory type, lower case, no accents; `null` for a look |
| `file` | `string` | Forward slashes, relative to `assets/pdf-gallery`, unique across the manifest |
| `width`, `height` | `number` | Pixels of the light copy, `width <= 640`, `height <= 1100` |

**Constraints:** entries sorted by `style`, `kind`, `file`; no entry for a cover; every entry has its file and every `.jpg` under `assets/pdf-gallery` has its entry. Naming follows the project: kebab-case file names, English identifiers.

## 7. Testing Strategy

Proof for every criterion is `fake`: no model provider, no agent and no network is involved. "Fake" here means a temporary folder of small images generated with `sharp` (script tests) or the real committed files (manifest tests). Tests run under the Vitest `vmThreads` pool (`npm test`); the fixture is created with `fs.mkdtemp` under the OS temp folder and removed in `afterAll`.

**Acceptance tests** (PRD Section 9, RF-01, numbered in order):

| # | Criterion | Proof | Test file and function |
|---|---|---|---|
| 1 | Every image in `look`, `looks` or `acessorio` gets a light copy at most 640 px wide in `looks/` or `accessories/`, never enlarged | fake | `tests/unit/diagnostico/pdf-gallery-script.test.ts`: `"writes a light copy for each look and accessory folder image"`, `"resizes to at most 640 x 1100 and never enlarges a small image"` |
| 2 | A folder that is neither look nor accessory is ignored and listed with the reason | fake | same file: `"ignores other folders and lists them with the reason"` |
| 3 | `acessorio-bolsa-10.jpg`, `esportivo-acessorio-colar-1.jpg`, `oculos-LA LULAH.jpg` give `bolsa`, `colar`, `oculos` | fake | same file: `"reads the accessory type from the file name"` (also `oculos-sol-1`, `acessorio-sharpe-16`, a name with no type gives `outro`); `"builds a lower case name without spaces or accents"` |
| 4 | The 6 covers are in neither the manifest nor the gallery folder | fake | same file: `"skips the cover images"`, `"reads the same cover list as PDF_IMAGE_FILES"`; `tests/unit/diagnostico/pdf-gallery-manifest.test.ts`: `"lists no cover image"` |
| 5 | The manifest holds 42 looks and 43 accessories of the 4 styles, each with style, kind, file, width, height | fake | `tests/unit/diagnostico/pdf-gallery-manifest.test.ts`: `"holds at least the 42 looks and 43 accessories of the first inventory"`, `"every entry has style, kind, type, file, width and height"`; exact 42 and 43 read from the report in plan step 7 |
| 6 | With `PDF_GALLERY_MIN_WIDTH` 0 nothing is skipped for size; with 500, narrower images are skipped and listed | fake | `pdf-gallery-script.test.ts`: `"skips no image for its size when the minimum is 0"`, `"skips and lists images narrower than the minimum"`, `"the constant is 0"` |
| 7 | Two runs on the same files give a byte-identical manifest | fake | `pdf-gallery-script.test.ts`: `"gives a byte-identical manifest on a second run"`, `"sorts entries by style, kind and file"`, `"removes a copy whose source is gone"` |
| 8 | A corrupt image is named, the others are processed, the manifest is complete | fake | `pdf-gallery-script.test.ts`: `"names a corrupt image and still writes the others and the manifest"`, `"fails with a clear message when the source folder is missing"`, `"leaves no manifest behind when a run fails before writing it"` |
| 9 | The manifest test fails if an entry has no file, a file has no entry, a size is wrong or a cover is listed | fake | `pdf-gallery-manifest.test.ts`: `"the real manifest and folder agree"`, `"reports an entry without a file"`, `"reports a file without an entry"`, `"reports a wrong size"`, `"reports a cover in the gallery"` |
| 10 | After the command, no file of `assets/pdf-images` is moved, renamed or changed | fake | `pdf-gallery-script.test.ts`: `"never changes the source folder"` (fixture byte and name listing before and after); on the real folder: `git status --porcelain assets/pdf-images` is empty (plan step 7) |

**Further tests of the contract** (not criteria, same files): `pdf-gallery-script.test.ts`: `"renders a module with the contract exports and no import but the Style type"`, `"the pdf:gallery npm script runs the generator"`; `pdf-gallery-manifest.test.ts`: `"every light copy is a JPEG of at most 640 x 1100"`, `"a look has no type and an accessory has one"`, `"files sit under the style and kind folder"`, `"the manifest is safe to import without server-only"`.

**Live checks:** Live check: not applicable. The feature calls no model provider, no agent and no external service; it reads and writes local files.

**Verification script:** Verification script: not applicable. No criterion depends on the DOM; the owner's flow is a terminal command whose output is asserted by the tests above and read in plan step 7.

**Hand-off tests (cross-feature):** RF-01 is the provider in every cross-feature criterion that names it; the consumers do not exist when it is implemented.
- "Given the light copies provided by RF-01, when RF-02 builds the deployed PDF function, then every file listed in the manifest of RF-01 is included in that function": covered by the hand-off test of RF-02, implemented after this feature.
- "Given the manifest provided by RF-01, when RF-03 runs the selection for a style, then every selected image exists in the manifest and has the style, kind and accessory type the manifest declares": covered by the hand-off test of RF-03, implemented after this feature.

**Test data and fixtures:** the script tests build their own images in a temp folder (`sharp` `create`, small sizes such as 800 x 1200, 300 x 450 and 480 x 640; a text file named `.jpg` for the corrupt case; a fake `pdf-image-files.ts` text for the cover read). The manifest tests use the committed `assets/pdf-gallery` and `lib/diagnostico/pdf-gallery-manifest.ts`.

**Not tested here:** the visual quality of the photos (owner's judgment, PRD Out of Scope); the size of the PDF with the gallery and the deployed bundle (RF-04 and RF-02); the 42 and 43 exact counts as a permanent assertion (a lower bound is tested so adding photos does not break the suite).
