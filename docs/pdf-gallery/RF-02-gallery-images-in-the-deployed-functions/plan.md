# RF-02. Gallery Images in the Deployed Functions: Implementation Plan

Spec: docs/pdf-gallery/RF-02-gallery-images-in-the-deployed-functions/spec.md · Complexity: simple · Phases: 2

## Prerequisites

- PRD: `docs/prd/PRD-PDF-Gallery.md` (RF-02, its stories in Section 5, its criteria in Section 9). The plan is written against the PRD and the shared contract of `docs/research.md`.
- RF-01 (gallery folder `assets/pdf-gallery` and manifest `lib/diagnostico/pdf-gallery-manifest.ts`) is not implemented yet; that was resolved by the owner. Phase 1 does not need it. Phase 2 (steps 4 to 6) starts only after RF-01 is merged, because the hand-off test imports the manifest and the trace check reads the gallery files.
- No Foundation feature is pending. No key, live provider or migration is needed; no live check exists for this feature.
- Project conventions: commits in English; Vitest `vmThreads` pool only; no new fonts or colors; no new lint warning (ceiling 6); `package.json` is not edited (another session has uncommitted changes there). Run tests from an upper-case drive letter.
- Throwaway values for `next build`, if it asks for settings, are passed as environment variables on the command line; `.env.local` is never read for this.

## Phase 1: Tracing configuration and its guard tests

- **Goal:** the deployed functions are configured as the PRD asks, and a test fails when a route is not covered or carries too much.
- **Covers:** RF-02 criteria 1, 2 and 3 (Section 9).
- **Steps:**

1. **Scan helper** - Write the helper that follows the imports of every route and page under `app/` and reports, per route, the modules it reaches that read an assets folder and which folder each reads (spec Section 4, Section 3 assumptions on the reader rule). It takes the root folder as a parameter so a fixture tree can be scanned.
2. **Configuration test** - Write the test file that imports `next.config.mjs` and states the expected includes of the PDF routes, of the duel route and of the 6 covers against `PDF_IMAGE_FILES`, and that runs the scan on the real tree and on a fixture tree (spec Section 7, acceptance tests 1 to 3). Run it first and see the expected failures against the old configuration.
3. **Tracing configuration** - Change the configuration so the PDF routes (the three listed ones plus the two that the scan finds) trace the fonts, the gallery folder and the 6 covers, and the duel route traces the 6 covers only; drop the whole `pdf-images` folder pattern (spec Section 1 rules, Section 4). The tests of steps 1 and 2 must now pass.

- **Done when:** every test of `tests/unit/diagnostico/deployed-files.test.ts` passes (the 3 tests named in spec Section 7 for criteria 1 to 3 and the covers test), `npm run typecheck` and `npm run lint` show no new problem, and `npm test` still passes (the duel and PDF image tests are untouched).

## Phase 2: Hand-off with the manifest and proof on a local build

- **Goal:** the real gallery of RF-01 is proven to reach the deployed PDF functions, in the configuration and in the trace files of a local build.
- **Covers:** RF-02 criterion 4 (local build only; the deployed run is not verified here), and the cross-feature criterion "every file listed in the manifest of RF-01 is included in that function" (RF-02 is the consumer).
- **Steps:**

4. **Hand-off test** - Write the test that takes the real manifest and gallery folder of RF-01 and proves that every entry, and every file on disk, is matched by the includes of every PDF route (spec Section 7, hand-off test). It uses the manifest as RF-01 generates it, not a copy.
5. **Build trace check** - Write the script that reads the includes from the configuration, opens the trace file of each route in the local build output and fails when a required file is missing or the duel route carries a gallery file or any image other than the 6 covers (spec Section 4 and Section 7, build trace check).
6. **Local build proof** - Run `next build` locally, then the trace check, and record its report (files expected and found per route) in the feature's evaluation notes. If Next.js ignores a literal file path or the page key, adjust the configuration and the test of step 2 accordingly (spec Section 3 assumptions), and run the whole phase again. Finish with `npm run typecheck`, `npm run lint` and `npm test`.

- **Done when:** `tests/unit/diagnostico/deployed-files-handoff.test.ts` passes (both tests), `node scripts/check-build-trace.mjs` exits 0 after a local `next build`, and the gates of Phase 1 still pass. Not verified here: the Vercel function itself and a PDF generated in production (spec Section 7, "Not verified here"); both stay open for the owner's check after a deployment.
