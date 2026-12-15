# RF-02. Gallery Photos in the Result Screen: Implementation Plan

Spec: docs/result-gallery/RF-02-gallery-photos-in-the-result-screen/spec.md · Complexity: simple · Phases: 2

## Prerequisites

- RF-01 of this initiative must be implemented first (PRD Section 8): `result-gallery-types.ts`, `loadResultGallery` and the photo route must exist. Check the status file `docs/result-gallery/STATUS.md`: RF-01 must be `success`.
- Own branch and worktree, with the `APP_PORT` and `CLAUDE_NAMESPACE` from `.env.local` (global rules). Commit messages in English, one commit per phase.
- The hand-off test and the browser script need the local Supabase (`npm run db:start`) and the shared `postgres` database; run them only when no other session runs the integration tests.
- No live check, no key and no provider access are needed. No migration.

## Phase 1: Gallery row and screen layout

- **Goal:** `ResultView` shows the three rows from a `gallery` prop, and the screen is unchanged when the gallery is empty; the page does not pass the prop yet.
- **Covers:** RF-02 criteria 1 to 8 (markup and rules).
- **Steps:**

1. **ResultGalleryRow** - Create the row component with equal-width photos, reserved width and height, lazy loading, the Portuguese alternative text, the hiding of a failed photo, and the pure rule that lists the photos still visible (spec Sections 1 and 4).
2. **ResultView** - Accept the optional `gallery` prop and place the three rows in the predominant section, directly after the second-style paragraph and in the accessories section, skipping the thumbnail and the empty accessories slot only when the gallery has photos for them (spec Section 1).
3. **View tests** - Add the markup tests for the rows, the alternative texts, the equal widths, the reserved space, the empty gallery being identical to today's markup, the failed-photo rule and the markup holding no file name (spec Section 7).

- **Done when:** `result-view-gallery.test.ts`, `result-view-images.test.ts` and `style-images.test.ts` pass, and `npm run typecheck` and `npm run lint` show no new error or warning.

## Phase 2: Result page, hand-off and browser check

- **Goal:** a real result opens with its gallery photos, and the same photos are the ones of the PDF.
- **Covers:** RF-02 criteria 1 to 8 (page behavior) and the two cross-feature criteria.
- **Steps:**

4. **Result page** - Call the gallery loader of RF-01 for a ready result and pass the list to the screen, so a failure of the loader shows the screen without photos (spec Section 1).
5. **Hand-off tests** - Add the integration tests that build the gallery of a real paid order, check the 8 addresses sit in the right sections and load through the RF-01 route, and compare them with the photos the PDF render receives (spec Section 7).
6. **Browser verification** - Follow the verification script of the spec in a real browser at 360 x 640 and 1280 px, including the style without photos and the blocked photo requests (spec Section 7).
7. **Full suite** - Run lint, typecheck, unit tests and integration tests, and record the results in the status file.

- **Done when:** `result-gallery-handoff.test.ts` passes, the verification script passes, and `npm test` and `npm run test:integration` are green.
