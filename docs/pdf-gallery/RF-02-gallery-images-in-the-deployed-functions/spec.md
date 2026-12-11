# RF-02. Gallery Images in the Deployed Functions: Technical Specification

PRD: docs/prd/PRD-PDF-Gallery.md · Scope covered: whole feature (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** `next.config.mjs` is changed so that the deployed PDF functions carry the gallery light copies (`assets/pdf-gallery/**/*`) and exactly the 6 cover images, and the look duel route carries exactly the 6 cover images. A new unit test reads the tracing configuration, scans which routes can reach code that reads an assets folder, and fails when a route is not covered (RF-02 criteria 1 to 3). A small script reads the files that `next build` writes (`.nft.json`) so that the production file tracing is proven on a local build (criterion 4, as far as it can be proven without a deployment).

**Why:** Next.js traces only the files it can see through `import` and `require`. The PDF renderer reads images and fonts from disk at run time with `process.cwd()`, so they are in the deployed function only because `experimental.outputFileTracingIncludes` lists them (`next.config.mjs`, `pdfFiles`). Without a gallery entry, the photos exist on a developer machine and are missing in production, where RF-04 would skip every photo and the customer would receive a PDF without the gallery, silently. Today the whole `assets/pdf-images` folder (91 files, about 8 MB) is traced into 4 functions, although only 6 files are used outside of the gallery.

The feature is written against the PRD and the shared contract of `docs/research.md`. Its dependency RF-01 (the gallery folder `assets/pdf-gallery` and the manifest `lib/diagnostico/pdf-gallery-manifest.ts`) is not implemented yet; that was resolved by the owner. Two tests of this spec need RF-01 on disk (the hand-off test and the build trace check) and are scheduled in the last phase of the plan.

**Scope:**

**Included:**
- Core functionality: the new tracing configuration in `next.config.mjs` (PRD RF-02 Capabilities).
- Input contract (Consumes, from RF-01): the folder `assets/pdf-gallery/<style>/{looks,accessories}/<slug>.jpg` and the manifest `PDF_GALLERY` / `PDF_GALLERY_FOLDER` (`lib/diagnostico/pdf-gallery-manifest.ts`), used by the hand-off test.
- Output contract (Provides): none declared by the PRD. In practice RF-04 depends on the result: the PDF routes find `assets/pdf-gallery` at run time. RF-04 owns the PDF-side proof (it reads `galleryDir` and skips a photo it cannot read).
- The test of the tracing configuration, the scan helper it uses, the hand-off test with the manifest, and the build trace script.
- The routes that reach the render without being listed today (`/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout`, see Section 3) (inferred).

**Deferred:** nothing.

**Excluded:** the gallery folder and manifest (RF-01); the selection (RF-03); drawing the photos (RF-04); any change to `assets/pdf-images`, the cover images or the look duel code; the Vercel project settings, a deployment, or a run in the production environment; a size ceiling for the deployed functions.

**Requirements / Business Rules** (PRD RF-02 Capabilities):
- Every route that can render the PDF traces: `./assets/pdf-gallery/**/*`, `./assets/pdf-fonts/**/*`, `./node_modules/pdfkit/js/standard-fonts/**/*` and the 6 files of `PDF_IMAGE_FILES` (`esportivo/esportivo_natural.jpg`, `tradicional/looks/tradicional.jpg`, `elegante.jpg`, `romantico/looks/romantico.jpg`, `criativo/looks/criativo.jpg`, `dramatico.jpg`, each under `./assets/pdf-images/`).
- The look duel route `/api/diagnostico/duel-look/[alternativeId]` traces exactly those 6 cover files: no `pdf-images/**/*` pattern and nothing from `pdf-gallery`.
- No route traces `./assets/pdf-images/**/*` any more (inferred, PRD RF-02: "nothing from `assets/pdf-images` other than the 6 cover images").
- The 6 paths are written in `next.config.mjs` (it is plain ESM and cannot import TypeScript). A test imports the config and compares them with `PDF_IMAGE_FILES`, so a change in one without the other fails.
- The routes that must be covered are not typed by hand in the test: they are found by following the imports of every `route.ts` and `page.tsx` under `app/` (the scan, Section 4).

**Requirements / UX Flows:** no user flow (PRD RF-02 Experience). The owner's check is a PDF generated in the production environment with the gallery photos; this spec cannot run it (Section 7, "Not verified here").

**Error Handling:** a build-time and test-time feature, so the failures are failures of a check:
- A route that reaches a reader of the assets folders without a matching include: the test fails and names the route, the reader module and the missing pattern.
- A route that includes more than it should (for example the duel route with the whole `pdf-images` folder): the test fails and names the extra pattern.
- `next.config.mjs` and `PDF_IMAGE_FILES` disagree: the test fails and names the differing paths.
- A file listed in the manifest is not matched by the PDF routes' includes: the hand-off test fails and names the file.
- A trace file is missing after the build, or a required file is not in it: the build trace script prints the route and the missing file, and exits with code 1.
- Nothing is logged at run time by this feature.

## 2. Architecture Impact

**Affected components:**
- `next.config.mjs` (modified): tracing includes.
- `tests/unit/diagnostico/deployed-files.test.ts` (new): configuration tests.
- `tests/unit/diagnostico/helpers/deployed-files-scan.ts` (new): import scan used by that test.
- `tests/unit/diagnostico/deployed-files-handoff.test.ts` (new): hand-off test with the RF-01 manifest.
- `scripts/check-build-trace.mjs` (new): reads the `.nft.json` files of a local build.

Unchanged but relevant: `lib/diagnostico/pdf-image-files.ts` (the 6 covers), `lib/diagnostico/duel-looks.ts` and `lib/diagnostico/diagnosis-pdf.tsx` (the readers of `assets/pdf-images`), `lib/diagnostico/generation.ts` (loads the renderer with a dynamic import), `lib/diagnostico/pdf-gallery-manifest.ts` (RF-01, generated).

```mermaid
flowchart LR
    Cfg["next.config.mjs (outputFileTracingIncludes)"] --> Build["next build"]
    Build --> Nft[".next/server/app/**/*.nft.json"]
    Nft --> Fn["Deployed PDF functions"]
    Gallery["assets/pdf-gallery (RF-01)"] --> Fn
    Covers["6 cover files of assets/pdf-images"] --> Fn
    Covers --> Duel["Deployed duel look function"]
    CfgTest["deployed-files.test.ts"] -->|"reads"| Cfg
    CfgTest -->|"scans imports of"| Routes["app/**/route.ts and page.tsx"]
    HandOff["deployed-files-handoff.test.ts"] -->|"manifest vs include patterns"| Cfg
    TraceCheck["scripts/check-build-trace.mjs"] -->|"reads"| Nft
```

**Patterns followed:**
- Tracing includes per route key, with `./`-prefixed globs: `next.config.mjs` (`pdfFiles`, `outputFileTracingIncludes`).
- Plain ESM config that cannot import TypeScript, so the shared names are duplicated and guarded by a test: `next.config.mjs` and `lib/diagnostico/pdf-image-files.ts`.
- Unit tests in `tests/unit/diagnostico/<name>.test.ts`, Vitest `vmThreads` only (CLAUDE.md), `@/` alias for the repository root (`vitest.config.mts`).
- Guard tests that read source text and fail on a forbidden pattern: `no-hardcoded-secrets.test.ts`, `no-personal-data-in-logs.test.ts`, `vitest-pool.test.ts`.
- Scripts as `.mjs` run with `node scripts/<name>.mjs`, exposed in `package.json` only when used often: `scripts/generate-pdf-images.mjs`.
- Routes load the render on demand with a dynamic import: `lib/diagnostico/generation.ts` (`await import("./render-diagnosis-pdf")`), so the scan follows dynamic imports too.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| How the 6 covers are listed | Literal file paths in `next.config.mjs`, guarded by a test against `PDF_IMAGE_FILES` | Generate the list at build time by reading the TypeScript module (a `.mjs` loader or a duplicate JSON file) | Two places to edit, but a failing test names the difference; no build step or second source of truth |
| How routes that need coverage are found | A static scan: follow `import` and `import()` from every `route.ts` and `page.tsx` under `app/`, find modules that read an assets folder, and compare with the config | A hand-typed list of routes in the test | The scan is a heuristic (see assumptions) but catches a new route that reaches the renderer; a typed list would be forgotten |
| Proof of production tracing | Run `next build` locally and read the `.nft.json` files (`scripts/check-build-trace.mjs`) | Only the unit test of the config; or deploy a preview | The trace files are what Vercel packs into the function, so this is much closer to production than the config test; only a deployed run proves the real function, which is out of reach here |
| Matching the manifest to the include patterns | Expand the include globs against the repository with `globSync` from `node:fs` (Node 24) and compare the matched files with the manifest | Add a glob library as a dependency, or compare strings | No new dependency; same meaning as the tracer for the plain `**/*` and literal patterns used here |
| Routes that also reach the render | Add `/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout` to the PDF routes (inferred) | Keep the three listed routes only | Slightly larger functions for those two; without it the scan fails, and a test checkout would render a PDF without fonts or photos |

Structural decision: none worth an ADR (a configuration change with a guard test).

**Assumptions** (all `(inferred)` unless stated):
- Written against the PRD and the shared contract of `docs/research.md`; RF-01 (gallery folder and manifest) is not implemented, that was resolved by the owner. Names used exactly as the contract: `assets/pdf-gallery`, `PDF_GALLERY`, `PDF_GALLERY_FOLDER`, `lib/diagnostico/pdf-gallery-manifest.ts`, `PDF_IMAGE_FILES`.
- (inferred) `/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout` can reach the render: `checkout/test/handler.ts` imports `createTestOrder` from `lib/diagnostico/test-order.ts`, which imports `generation-hook.ts` and so `generation.ts`; `app/diagnostico-estilo/checkout/page.tsx` imports `resolveCheckoutScreen` from the same module. Neither is in `outputFileTracingIncludes` today, so a test-order PDF would be rendered without fonts in production. They are added; the scan test is the final judge of which routes need the includes.
- (inferred) The PDF routes drop `./assets/pdf-images/**/*` (PRD RF-02 Capabilities, third bullet, marked inferred there).
- (inferred) A reader of an assets folder is a module under `app/` or `lib/` whose text contains `process.cwd()` and either the quoted segment `"pdf-images"` or `"pdf-gallery"`, or the identifiers `PDF_GALLERY_FOLDER` or `galleryDir`. Today this finds `lib/diagnostico/diagnosis-pdf.tsx` and `lib/diagnostico/duel-looks.ts`. If RF-04 builds its default path differently, the scan test is adjusted in this feature's phase 2, after RF-04 exists, not before.
- (inferred) The scan follows `import x from "..."`, `export ... from "..."` and `import("...")`, resolves `@/` to the repository root and relative paths with the extensions `.ts`, `.tsx`, `.mjs` and `index.*`, and ignores packages. Type-only imports are followed too (a harmless over-approximation).
- (inferred) Next.js 14.2 accepts a literal file path as an include pattern, and keys for pages (`/diagnostico-estilo/checkout`) work like keys for route handlers. The build trace script is what proves this; if it fails, the plan's last phase falls back to a folder glob for the covers and the duel test is adjusted by the owner's review.
- (inferred) The `.nft.json` of a route handler is `.next/server/app/<route path>/route.js.nft.json` and of a page `.next/server/app/<page path>/page.js.nft.json`; its `files` are paths relative to the folder of the trace file.
- (inferred) The build needs some settings to succeed; throwaway values are passed as environment variables on the command line, and `.env.local` is never read for this (global rule).
- (inferred) No npm script is added for the trace check (`package.json` has uncommitted changes of another session); it is run as `node scripts/check-build-trace.mjs`.
- (inferred) No ceiling on the deployed size is asserted (the PRD figure "about 4 MB" is an estimate that depends on the owner's photos).
- Auto-Accept policy (batch mode): the recommended answer was taken for every open question; no PRD option was left unchosen.

**Traceability:** PRD Section 5 stories and Section 6 RF-02 (Consumes, Capabilities, Experience) shaped Sections 1, 3 and 4; Section 9 per-feature criteria and the cross-feature criterion "Given the light copies provided by RF-01, when RF-02 builds the deployed PDF function..." shaped Section 7.

## 4. Component Overview

**Configuration**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `next.config.mjs` | Modified | Declare what each deployed function carries | Split `pdfFiles` into the fonts, the gallery and the 6 cover paths; key the PDF routes (the three existing ones plus `/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout`); key the duel route with the 6 covers only; keep the comments that explain why the files are listed |

**Tests**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/deployed-files.test.ts` | New | Guard the tracing configuration (RF-02 criteria 1 to 3) | Import `next.config.mjs`; compare the covers with `PDF_IMAGE_FILES`; assert what PDF routes and the duel route include; run the scan on the real tree and on a fixture tree |
| `tests/unit/diagnostico/helpers/deployed-files-scan.ts` | New | Find the routes that reach a reader of an assets folder | Build the import graph from `app/**/route.ts` and `app/**/page.tsx`; mark reader modules; return, per route, the readers it reaches and the folder each reads; take the root folder as a parameter so a fixture can be scanned |
| `tests/unit/diagnostico/deployed-files-handoff.test.ts` | New | Hand-off test RF-01 to RF-02 | Expand the include patterns of every PDF route and assert that every manifest entry (and every file of the gallery folder) is matched |

**Scripts**

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `scripts/check-build-trace.mjs` | New | Prove the production file tracing on a local build (criterion 4) | Read `outputFileTracingIncludes` from `next.config.mjs`; for each route read its `.nft.json` under `.next/server/app`; require the gallery files and the covers in the PDF routes; require only the covers (no gallery, no other `pdf-images` file) in the duel route; print what is missing and exit 1 |

## 5. API Contracts

Not applicable: no endpoint is added or changed. The one public shape is the configuration key already used by the project:

```js
experimental: {
  outputFileTracingIncludes: {
    "/api/diagnostico/jobs/generation": pdfFiles, // fonts + "./assets/pdf-gallery/**/*" + 6 cover paths
    "/api/diagnostico/duel-look/[alternativeId]": coverFiles, // "./assets/pdf-images/tradicional/looks/tradicional.jpg", ...
  },
}
```

## 6. Data Model

Not applicable: no table, column or migration (PRD: no migration in this initiative).

## 7. Testing Strategy

Proof column: `fake` = tests on files and configuration with no provider; there is no `live` proof for this feature.

**Acceptance tests**

| # | Criterion (PRD Section 9, RF-02) | Proof | Test file and test name |
|---|---|---|---|
| 1 | Given the tracing configuration, when the PDF function is built, then `assets/pdf-gallery/**/*` and the 6 cover images are included | fake | `tests/unit/diagnostico/deployed-files.test.ts`: `"every PDF route includes the gallery folder, the fonts, the pdfkit fonts and the 6 cover images"`; `"the PDF routes include no other file of assets/pdf-images"`; `"the 6 cover paths of next.config.mjs equal PDF_IMAGE_FILES"` |
| 2 | Given the tracing configuration, when the look duel route is built, then it includes only the 6 cover images and no gallery file | fake | `tests/unit/diagnostico/deployed-files.test.ts`: `"the duel look route includes exactly the 6 cover images and no gallery file"` (expands the patterns on disk and compares the matched files with the 6 covers) |
| 3 | Given a route that reads the gallery folder and is not covered by the configuration, when the test runs, then it fails | fake | `tests/unit/diagnostico/deployed-files.test.ts`: `"every route that reaches a reader of an assets folder has the includes it needs"` (real tree); `"the scan reports a route that reads the gallery without coverage"` (fixture tree in a temp folder: a route importing a module that reads `"pdf-gallery"`, and a config without it, must produce one violation naming the route) |
| 4 | Given a production build, when a PDF is generated for a style with images, then the gallery photos are found at run time | fake (local build) | `scripts/check-build-trace.mjs` run after `next build` (see below); it reads the real trace files, not a mock |

**Cross-feature hand-off test (RF-02 is the consumer)**

- Criterion: "Given the light copies provided by RF-01, when RF-02 builds the deployed PDF function, then every file listed in the manifest of RF-01 is included in that function" (provider RF-01, consumer RF-02). Test: `tests/unit/diagnostico/deployed-files-handoff.test.ts`, `"every image of the RF-01 manifest is matched by the includes of every PDF route"`. It imports the real `PDF_GALLERY` and `PDF_GALLERY_FOLDER` from `lib/diagnostico/pdf-gallery-manifest.ts` (not a copy), expands each PDF route's include patterns with `globSync` from the repository root, and asserts that `${PDF_GALLERY_FOLDER}/${entry.file}` is in the matched set for every entry and every PDF route. A second test in the same file, `"every file under assets/pdf-gallery is matched too"`, asserts the reverse (no file on disk is left out). It does not mock the contract between RF-01 and RF-02.
- Where RF-02 is the provider (the PRD cross-feature criterion on RF-04 reads the photos RF-02 makes available): "Covered by the hand-off test of RF-04, implemented after this feature". The pointer is also the reason for the plan's last-phase trace check: RF-04 can only find photos that this feature put in the function.

**Build trace check (criterion 4, how it is proven)**

1. Run `next build` locally (with throwaway environment values on the command line if the build asks for settings).
2. Run `node scripts/check-build-trace.mjs`. For each route key of `outputFileTracingIncludes`, it opens the `.nft.json` file and, using the files on disk matched by the include patterns, requires:
   - for each PDF route: every file of `assets/pdf-gallery`, the 6 covers, `assets/pdf-fonts/**` and `node_modules/pdfkit/js/standard-fonts/**` are listed;
   - for the duel route: the 6 covers are listed, no `assets/pdf-gallery` file and no other `assets/pdf-images` file is listed.
3. The report to show: per route, the number of files expected and found, and the first missing file if any.

**Not verified here (needs a deployed environment):** that the Vercel function contains the same files as the local trace (the packaging step on Vercel), and that a PDF generated in production shows the photos (the owner's check in PRD RF-02 Experience). A local build trace is strong evidence but is not a production run. The checkout page route key (a page, not a route handler) is covered by the same script and, if Next.js ignores the key for pages, that is reported by the script as a missing trace and handled in the plan.

**Live checks:** Live check: not applicable. No criterion depends on a model provider, an agent or a paid service; nothing calls AbacatePay or Resend.

**Verification script:** Verification script: not applicable. No criterion depends on the DOM, a click, a form or navigation.

**Test data and fixtures:** the real `next.config.mjs`, `lib/diagnostico/pdf-image-files.ts`, the real `assets/pdf-images` and (after RF-01) `assets/pdf-gallery` and the manifest. The fixture tree of test 3 is created in a temporary folder inside the test (`mkdtempSync`) and removed after it.

**Commands:** `npx vitest run --config vitest.config.mts tests/unit/diagnostico/deployed-files.test.ts tests/unit/diagnostico/deployed-files-handoff.test.ts` (from an upper-case drive letter, per `docs/research.md`), then `npm run typecheck`, `npm run lint` and `npm test`.

**Not tested here:** the size of the deployed functions (no ceiling, depends on the owner's photos); the Vercel project settings; routes outside `app/` (the project has none); the behavior of RF-04 when a photo is missing (RF-04).
