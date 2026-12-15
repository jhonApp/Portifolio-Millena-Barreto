# RF-02. Larger Gallery on the Result Screen: Implementation Plan

Spec: docs/more-gallery-photos/RF-02-larger-gallery-on-the-result-screen/spec.md · Complexity: simple · Phases: 3

## Prerequisites

- RF-01 of this initiative must be implemented first (PRD Section 8): the extended `result-gallery-types.ts` (six places, optional `style`), `loadResultGallery` and the photo route with the new place limits must exist. Check `docs/more-gallery-photos/STATUS.md`: RF-01 must be `success`. Read the real type names RF-01 delivered before starting.
- Own branch and worktree, with the `APP_PORT` and `CLAUDE_NAMESPACE` from `.env.local` (global rules). Commit messages in English, one commit per phase.
- The hand-off tests and the browser script need the local Supabase (`npm run db:start`) and the shared `postgres` database; run them only when no other session runs the integration tests.
- No live check, no key and no provider access are needed. No migration. No file is shared with RF-03.

## Phase 1: Gallery rows and inspiration block

- **Goal:** the row component wraps photos into rows of 3 or 2 at one width, re-flows after a failure, and the inspiration block exists as a component, with their pure rules tested; the screen is not wired yet.
- **Covers:** RF-02 criteria 1, 2, 5, 9 and 10 (rules and component markup).
- **Steps:**

1. **ResultGalleryRow** - Extend the row to take a rows-per-line setting, split the visible photos into centered rows of the same photo width, cover the six places in the alternative text, and keep the failed-photo rule and the empty case returning nothing (spec Sections 1 and 4).
2. **ResultInspiration** - Create the inspiration block that groups the inspiration photos by style, shows the title and one labelled row of 2 per group, and hides a group and then the title when their photos failed (spec Sections 1 and 4).
3. **Unit tests of the rules** - Add the tests for the row splitting, the failed-photo re-flow, the alternative texts and the inspiration block (spec Section 7).

- **Done when:** `result-gallery-row.test.ts` and `result-view-inspiration.test.ts` pass, and `npm run typecheck` and `npm run lint` show no new error or warning.

## Phase 2: Screen layout

- **Goal:** `ResultView` shows the six places in their sections and the screen is unchanged when the gallery is empty.
- **Covers:** RF-02 criteria 1 to 8 and 10 (screen markup).
- **Steps:**

4. **ResultView** - Place the predominant looks after the predominant text, the second-style looks after the second-style text, the second-style accessories after the combination paragraph, the pieces and accessories rows after their lists, and the inspiration block before the e-mail notice. Drop the thumbnail and the two slot images only when their places have photos (spec Section 1).
5. **View tests** - Update and add the markup tests for the counts, positions, alternative texts, equal widths, reserved space, the slot rules, the empty gallery being identical to today's markup and the markup holding no file name (spec Section 7).

- **Done when:** `result-view-gallery.test.ts`, `result-view-inspiration.test.ts`, `result-view-images.test.ts` and `style-images.test.ts` pass, and `npm run typecheck` and `npm run lint` show no new error or warning.

## Phase 3: Page, hand-off and browser check

- **Goal:** a real result opens with its larger gallery, each photo in the section of its place, and the screen photos are the ones the PDF selection holds.
- **Covers:** RF-02 criteria 1 to 10 (page behavior), PRD Section 9 cross-feature criteria 1 and 2 (as consumer).
- **Steps:**

6. **Result page** - Confirm the page still calls the gallery loader of RF-01 and passes the whole extended gallery; change it only if the loader signature changed (spec Section 4).
7. **Hand-off tests** - Update the integration tests that build the gallery of a real paid order, check the addresses of the six places sit in the right sections and load through the RF-01 route, and compare the screen photos with the selection the PDF render receives, by file name for all six places (spec Section 7).
8. **Browser verification and full suite** - Follow the verification script at 360 x 640 and 1280 px, including the blocked-photo, few-photos and gallery-off cases, then run lint, typecheck, unit and integration tests and record the results in the status file (spec Section 7).

- **Done when:** `result-gallery-handoff.test.ts` passes (both hand-off tests), the verification script passes, and `npm test` and `npm run test:integration` are green.
