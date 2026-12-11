# Codebase research (batch: RF-01 to RF-04 of PRD-PDF-Gallery)

Date: 2026-12-11 · Repository commit: fde9d86 · Branch: chore/enforce-lint-and-pool-rules (the working tree also holds uncommitted changes of another session in `CLAUDE.md`, `package.json`, `scripts/run-gates.mjs`, `vitest.live.config.mts`; this initiative touches none of them)

**Codebase state:** Foundation complete (no Foundation features in this PRD). The diagnosis PDF (RF-07 of the original product) and the look duels (RF-03 of quiz v2) are implemented and `success`. Everything below was observed in the repository unless marked `(inferred)`. This file replaces the older `docs/research.md`, which described another batch.

## Layer 1: baseline

| Category | Observation | Where |
|---|---|---|
| Runtime and language | Node 24; TypeScript 5.8.2; `allowJs: true`, `strict: false`, no `target` (ES5 default: `for..of` over arrays works, `matchAll` or `.entries()` iteration does not; use an `exec` loop) | `tsconfig.json`, `package.json` |
| Framework and layout | Next.js 14.2.14 App Router; server code in `lib/diagnostico/`, routes in `app/api/diagnostico/`, alias `@/*` = repository root; scripts in `scripts/*.mjs` | `lib/diagnostico/`, `scripts/` |
| Database | Supabase local (CLI); not touched by this initiative (no migration) | n/a |
| PDF library | `@react-pdf/renderer@^4.9`, document written in TSX (`DiagnosisDocument`), rendered with `renderToBuffer`; fonts read from `assets/pdf-fonts`; images passed as bytes `{ data, format: "jpg" }` because a Windows path is read as a URL | `lib/diagnostico/diagnosis-pdf.tsx`, `render-diagnosis-pdf.ts` |
| Image processing | `sharp@^0.34.4` (a dependency, used by `scripts/generate-pdf-images.mjs` and `tests/unit/diagnostico/duel-looks.test.ts`) | `package.json` |
| Validation | Zod 4; `diagnosisContentSchema` is the shape saved in `results.content` (4 blocks: result 3 paragraphs, pieces 4 items, accessories 3 items, guidance 1 paragraph); it carries no attempt identifier and must not change | `lib/diagnostico/schemas/diagnosis-content.ts` |
| Testing | Vitest 5, pool `vmThreads` only (a test guards it). Unit `tests/unit/**/*.test.ts` (`npm test`, alias `server-only` is stubbed, JSX runtime automatic); integration `tests/integration/**` (`npm run test:integration`, shared local Supabase, never in parallel with another session). Run from an upper-case drive letter (`D:/...`) | `vitest.config.mts`, `vitest.integration.config.mts` |
| Gates | `npm run typecheck`, `npm run lint` (`--max-warnings 6`, 6 known warnings: no new one allowed), `npm test`, `npm run gates` | `package.json` |
| Error handling | PDF failures: `PdfRenderError` (render over 10 s or failure), `GenerationError` codes `RENDER_PDF`, `UPLOAD_PDF`; `recordAutomationError(db, orderId, step, message, context?)` writes `automation_errors` and never throws; no personal data in logs (a static test guards logs) | `lib/diagnostico/generation.ts`, `automation-errors.ts` |
| Naming | Files `kebab-case.ts`, components `PascalCase.tsx`; tests `tests/unit/diagnostico/<name>.test.ts`; English code and comments, Portuguese product copy | repository tree |

## Layer 2: patterns that matter for this initiative

1. **The PDF today.** `DiagnosisDocument` renders 8 A4 pages (595.28 x 841.89 pt, `padding: 56`, so usable width 483.28 pt and usable height 729.89 pt): 1 cover (predominant cover image full page with a dark layer), 2 predominant, 3 secondary, 4 "styles in numbers" (2 thumbnails 130 x 200), 5 pieces, 6 combinations and accessories, 7 guidance (a single paragraph), 8 closing. The style pages show the style image 190 x 330 beside the text. Pages 5 and 6 can show one side photo each through `pdfSlotImage` (`<style>-pecas.jpg`, `<style>-acessorios.jpg` in the images folder); those files have never existed.
2. **Cover images.** `PDF_IMAGE_FILES` (`lib/diagnostico/pdf-image-files.ts`) maps each style to its cover file: `esportivo/esportivo_natural.jpg`, `tradicional/looks/tradicional.jpg`, `elegante.jpg`, `romantico/looks/romantico.jpg`, `criativo/looks/criativo.jpg`, `dramatico.jpg`. The same files are served to the look duels (`lib/diagnostico/duel-looks.ts`, route `/api/diagnostico/duel-look/[alternativeId]`) and checked by `duel-looks.test.ts` and `duel-public-set.test.ts`. They must not move or change.
3. **The owner's images** (`assets/pdf-images`, tracked in git, 91 files, about 8 MB): `criativo/looks` 13 (12 looks plus the cover), `esportivo/look` 10 and `esportivo/acessorio` 16 (plus the cover in `esportivo/`), `romantico/looks` 11 (10 looks plus the cover) and `romantico/acessorio` 7, `tradicional/looks` 11 (10 looks plus the cover) and `tradicional/acessorio` 20, plus `elegante.jpg` and `dramatico.jpg` at the root. `criativo/acessorio/` exists and is empty. The folder names are inconsistent (`look`, `looks`, `acessorio`). File names include spaces and capitals (`oculos-LA LULAH.jpg`, `oculos-Pink sunglasses.jpg`) and the accessory type is the word after the prefix: `acessorio-bolsa-10`, `acessorio-colar-1`, `acessorio-oculos-11`, `acessorio-relogio-3`, `acessorio-sharpe-16`, `esportivo-acessorio-mochila-1`, `esportivo-acessorio-bandana-1`, `oculos-sol-1`. Widths: most 540 to 740 px, 11 files below 500 px (236 to 480), no file is rejected (owner decision).
4. **Limits that exist today.** PDF at most 8 pages and at most 2 MB (bucket `diagnostics` `file_size_limit` 2097152; `tests/integration/diagnostico/generation-pdf.test.ts` asserts `bytes <= 2 * 1024 * 1024` and `pages <= 8`); render limit `PDF_RENDER_TIMEOUT_MS = 10_000`; the unit test `pdf-images.test.ts` asserts the worst case under 1 MB (the PRD raises the cap to 1.5 MB for the gallery) and asserts the images per page `[1, 1, 1, 2, 0, 0, 0, 0]`, the slots tests, and that a style whose file is missing leaves its place without an image. These assertions change with RF-04.
5. **Where the render is called.** Only `lib/diagnostico/generation.ts`: `runGeneration` has `attemptId` (loaded from the order) and calls `deps.renderPdf(content, { customerName })` or the default `defaultRenderPdf`, which imports `renderDiagnosisPdf`. The `attemptId` is not passed to the render today; `composeDiagnosis` already takes it and uses it as the seed of its picks (`${attemptId}:piece:${style}`). A failed render throws `GenerationError("RENDER_PDF")` (retried on the schedule); the upload is `uploadDiagnosisPdf` (`diagnosis-storage.ts`, bucket limit enforced by Supabase).
6. **Seeded shuffle.** `shuffleWithSeed(items, seed)` (`lib/diagnostico/seeded-shuffle.ts`): sha256 of the seed into a mulberry32 shuffle; same items and seed give the same order; the input array is copied. `diagnosis-composer.ts` picks with `${attemptId}:<kind>:<style>` seeds, so the gallery seeds follow the same shape.
7. **Deployed files.** `next.config.mjs` lists `pdfFiles` (`./assets/pdf-fonts/**/*`, `./assets/pdf-images/**/*`, the pdfkit standard fonts) under `experimental.outputFileTracingIncludes` for 3 PDF routes (`/api/diagnostico/webhooks/abacatepay`, `/api/diagnostico/payment/check`, `/api/diagnostico/jobs/generation`), and `./assets/pdf-images/**/*` for the duel route. The file is plain ESM JavaScript and cannot import TypeScript.
8. **Scripts.** `scripts/generate-pdf-images.mjs` (sharp, resize to 800 x 1360 `fit: inside`, `withoutEnlargement`, flatten white, jpeg quality 78 mozjpeg, prints `file KB`); other scripts are `.mjs` run with `node scripts/<name>.mjs` and exposed in `package.json` only when used often. The cover script also carries `SLOTS` jobs for `<style>-pecas.jpg`/`-acessorios.jpg` that are skipped when the source does not exist: leave them as they are.
9. **Web result screen.** `lib/diagnostico/style-images.ts` has its own `SLOT_IMAGES` (all `null`) for the website result page; it is a separate feature and stays unchanged.
10. **Design tokens.** PDF colors `PDF_COLORS` (`#10151f`, `#475467`, `#937dad`, white) and fonts Bebas Neue and Inter; a test (`design-tokens.test.ts`) refuses new fonts or hex literals in diagnosis files: reuse `PDF_COLORS` and the existing styles. CLAUDE.md: do not add fonts or colors.
11. **Static guards.** `no-hardcoded-secrets.test.ts`, `no-personal-data-in-logs.test.ts` (logs must not carry names, e-mails or identifiers; a log line for a missing photo may carry only the style and the file name), `vitest-pool` guard.
12. **Commits and docs.** Commits in English; feature specs in `docs/<initiative>/RF-xx-<slug>/` (`spec.md`, `plan.md`, later `evaluation.md`); each initiative has its own `STATUS.md` listed in `docs/STATUS.md`.

## Shared contract of the batch (fixed here so the four specs agree)

The four features are written in one batch from the PRD only, and RF-02 to RF-04 are written before RF-01 exists. These names and shapes are decided once, here; every spec uses them unchanged. A spec that needs something else must say so under its assumptions instead of changing them.

**Folders and files**
- Source images (owner): `assets/pdf-images/<style>/...` (unchanged, never written by code).
- Light copies: `assets/pdf-gallery/<style>/looks/<slug>.jpg` and `assets/pdf-gallery/<style>/accessories/<slug>.jpg`. `<style>` is a key of `STYLES` (`esportivo_natural`, `tradicional`, `elegante`, `romantico`, `criativo`, `dramatico`); the source folder `esportivo` maps to `esportivo_natural` (the other source folder names equal the style key).
- Generator: `scripts/generate-pdf-gallery.mjs` (npm script `pdf:gallery`). Constant `PDF_GALLERY_MIN_WIDTH = 0` in that script. Light copy: at most 640 x 1100 px (`fit: inside`, never enlarged), flatten white, JPEG quality 72, mozjpeg.
- Manifest module (generated, header "generated by scripts/generate-pdf-gallery.mjs, do not edit", safe to import anywhere): `lib/diagnostico/pdf-gallery-manifest.ts`.

**Manifest shape** (`lib/diagnostico/pdf-gallery-manifest.ts`)
```ts
import type { Style } from "./constants";
export type GalleryImage = {
  style: Style;
  kind: "look" | "accessory";
  /** Accessory type in lower case without accents (bolsa, colar, oculos, relogio, mochila, bandana, sharpe...); null for a look. */
  type: string | null;
  /** Path of the light copy relative to assets/pdf-gallery, forward slashes: "tradicional/looks/tradicional-3.jpg". */
  file: string;
  width: number;
  height: number;
};
export const PDF_GALLERY: readonly GalleryImage[]; // sorted by style, kind, file
export const PDF_GALLERY_FOLDER = "assets/pdf-gallery";
```

**Selection** (`lib/diagnostico/pdf-gallery-selection.ts`, pure, no file access, no `server-only`)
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
Seeds: looks `${attemptId}:gallery:look:${style}`, accessory types `${attemptId}:gallery:types:${style}`, accessories of one type `${attemptId}:gallery:accessory:${style}:${type}`. Entries are sorted by `file` before shuffling.

**PDF side** (RF-04)
- `renderDiagnosisPdf(content, options)` gains `attemptId?: string` and `gallery?: boolean` (default `true`; `false` renders without the gallery rows). With `attemptId` and `gallery !== false` it calls `selectGallery` and passes the selection to `DiagnosisDocument` as the prop `gallery`; without `attemptId` there is no gallery (existing tests and callers keep working).
- `DiagnosisDocument` gains `gallery?: GallerySelection | null` and `galleryDir?: string` (default `assets/pdf-gallery` under `process.cwd()`).
- `generation.ts` passes `attemptId` to the render, and when the rendered bytes exceed `DIAGNOSIS_PDF_MAX_BYTES` (a new constant, 2 * 1024 * 1024, in `constants.ts`) it renders again with `gallery: false` and records an automation error (`step` `RENDER_PDF`, message "Gallery removed to fit the size limit.", context with style and size, no personal data).
- Geometry (pt): gallery rows 3 photos of 150 x 225 (looks) or 150 x 190 (accessories), gap 14, row width 478 inside 483.28; 2 secondary looks 150 x 225 on page 7.

**Deployed files** (RF-02): the three PDF routes trace `./assets/pdf-gallery/**/*`, the fonts, the pdfkit fonts and exactly the 6 cover files of `PDF_IMAGE_FILES`; the duel route traces exactly those 6 cover files. `next.config.mjs` hardcodes the 6 paths; a test imports `next.config.mjs` and compares them with `PDF_IMAGE_FILES`.

## Auto-Accept bootstrap decisions

Not applicable: the codebase is not empty. Decisions that every feature of the batch follows are the conventions above and the shared contract.
