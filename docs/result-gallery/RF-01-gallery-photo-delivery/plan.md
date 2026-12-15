# RF-01. Gallery Photo Delivery to the Result Screen: Implementation Plan

Spec: docs/result-gallery/RF-01-gallery-photo-delivery/spec.md · Complexity: simple · Phases: 2

## Prerequisites

- No other feature of this initiative must be implemented first (PRD Section 8: RF-01 has no dependencies). The PDF gallery (`docs/pdf-gallery`, RF-01 to RF-04, all `success`) already provides `selectGallery`, `loadGalleryPhotos`, the manifest and `assets/pdf-gallery`.
- Own branch and worktree, with the `APP_PORT` and `CLAUDE_NAMESPACE` from `.env.local` (global rules). Commit messages in English, one commit per phase.
- The integration tests need the local Supabase (`npm run db:start`) and must not run while another session runs the integration suite.
- No live check, no key and no provider access are needed. No migration.

## Phase 1: Contract and server functions

- **Goal:** the list of gallery photo addresses of a result can be built on the server and is covered by unit tests; no route exists yet.
- **Covers:** RF-01 criteria 1, 2, 3, 7 and 8 (addresses).
- **Steps:**

1. **result-gallery-types** - Create the client-safe file with the three places, their limits, the photo and gallery types, the empty gallery and the function that builds a photo address from token, place and position (spec Sections 4 and 5).
2. **result-gallery** - Create the server module that selects the photos with the PDF rule from the order's attempt and the two styles, reads them with the existing photo loader so unreadable photos are left out and logged, and returns an empty gallery on any failure (spec Sections 1 and 3).
3. **Gallery list builder** - Add the pure function that turns the loaded photos into the ordered list of addresses with the manifest width and height, and the `loadResultGallery` entry that the page will call (spec Section 5).
4. **Unit tests** - Cover the selection, the equality with the PDF over 100 identifiers, the styles without photos, the skipped file, the missing attempt and the address format (spec Section 7).

- **Done when:** `result-gallery.test.ts` passes, `npm run typecheck` is clean and `npm run lint` shows no new warning.

## Phase 2: Photo route and deployed files

- **Goal:** a valid result link can load each listed photo, every other request gets the same 404, and the two places that read the gallery carry it in production.
- **Covers:** RF-01 criteria 4, 5 and 6.
- **Steps:**

5. **Gallery photo route** - Create the route file and handler that check the place and position, reuse the result check for the token, find the photo in the same list the page uses and answer the JPEG with a private cache setting or the generic 404 (spec Section 5).
6. **next.config tracing** - Add the gallery folder to the traced files of the photo route and of the result page, without any cover image, and keep the duel route as it is (spec Section 4).
7. **Deployed-files guard** - Extend the existing test so the two new places must carry the gallery and the route scan confirms nothing else is missing (spec Section 7).
8. **Route integration tests** - Add the tests for the JPEG response, the refusals with one answer, the out-of-range position and the unknown place, using a real paid order and token (spec Section 7).
9. **ADR** - Write the candidate ADR on the token-gated route (spec Section 3). The result page is not touched here: the call to `loadResultGallery` is added with the new `gallery` prop of `ResultView` in RF-02, so this phase leaves the project compiling.

- **Done when:** `result-gallery-route.test.ts`, `deployed-files.test.ts`, `no-personal-data-in-logs.test.ts` and `no-hardcoded-secrets.test.ts` pass, and `npm test` and `npm run test:integration` are green.
