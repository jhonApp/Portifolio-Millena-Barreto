# BUG-001 Chapter badge opens above the visible area
Kind: bug
Branch: fix/badge-scroll-to-top   Base: 7744bd4

## Problem (bug)
In questionnaire version 2, when the customer reaches the end of a long question (the first chapter ends at
question 5, a look duel about 1400 px tall on a phone), scrolls to the "Próxima" bar and taps it, the chapter
badge screen opens but the page stays scrolled down. The badge sits partly above the visible area and the
customer has to scroll up by hand to see it. At 360 x 844: `scrollY` 246 and badge top -8 after the tap, and it
stays there.

## Surface
The questionnaire page in a real browser (Chromium through Playwright, window 360 x height), local dev server
and local Supabase. The repro script is `docs/changes/BUG-001-badge-scroll-to-top/repro.cjs`. A unit test cannot
reproduce it: the project has no DOM test environment (view tests use `renderToStaticMarkup`).

## Proof commands
Start the app (`npm run dev`, port from `APP_PORT`) with the local Supabase running, then use that port as `<base>`.
- Before: `node docs/changes/BUG-001-badge-scroll-to-top/repro.cjs http://localhost:<port> 844`  (exit code 1 and
  `"verdict":"FAIL"` with the app at the repro commit f09e97e)
- After: `node docs/changes/BUG-001-badge-scroll-to-top/repro.cjs http://localhost:<port> 844`  (exit code 0,
  `"verdict":"PASS"`, `scrollY` 0 and the badge at 238 to 518 px, with the app at HEAD)
- After, reduced motion: `node docs/changes/BUG-001-badge-scroll-to-top/repro.cjs http://localhost:<port> 844 --reduced`  (exit code 0)
- After, unit: `npx vitest run tests/unit/diagnostico/scroll-to-top.test.ts`  (4 tests pass)
- Neighbors: `grep -rn "\.focus(" components/Diagnostico app/diagnostico-estilo` and
  `grep -n "handoff.view" components/Diagnostico/Questionnaire.tsx`
  - `Questionnaire.tsx:97` focuses the question title after a navigation: the browser scrolls it into view, and the
    owner reported no problem with the normal change of question. Left as is.
  - `Checkout.tsx` and `RegistrationForm.tsx` focus fields and headings on their own pages. Not the same pattern.
  - The hand-off screen after question 15 (`HandoffLoading` and `HandoffError`) also replaces a long question and
    has no scroll code. It probably behaves the same way, but it was not reproduced and the owner limited this
    change to the badge. Left as is; worth a separate report if it shows up.

## Root cause (bug)
`Questionnaire` replaces the question with `ChapterScreen` when the last question of a chapter is left. The new
screen is much shorter, so the browser clamps the scroll position to the new maximum (`scrollY` = `maxScroll` =
246 at 360 x 844) instead of the position the customer was at. The badge sits about 238 px below the top of the
page, so with the page scrolled to its end it ends up above the visible area. Nothing in the code scrolls the
page (`scrollTo` is not used anywhere in `components` or `lib`), and the title focus does not scroll because the
title is already partly visible.

## Commits
- Repro commit: f09e97e
- Fix: c4f8951

## Intended migrations, ADRs and dependencies
None. `framer-motion` is already a dependency (its `animate` is used for the movement).

## Not run
- A real iPhone or an in-app browser (emulation only, as in the earlier changes).
- Window heights other than 844 in the final runs; 640 and 1000 showed the badge on screen before the fix and 480
  showed it above the area for the first frames.
- Questionnaire version 1 (it has no chapters, so no badge).
- The integration suite and the full unit suite: only the unit tests of the area, typecheck and lint were run here.
