# Evaluation: RF-02 Gallery Photos in the Result Screen

## Cycle 1 of 4: success
Date: 2026-12-15
Commit evaluated: c568257, branch feat/result-gallery-rf-02, base 017a97e
Judging: model-assisted (browser-dependent criteria 4, 5, 7 and 8; criteria judged one at a time from test body, result and browser evidence)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | typecheck exit 0; lint at the 6 known warnings (limit 6); `npm test` 589 passed, 1 skipped (not from this diff); `npm run test:integration` 57 files, 548 passed |
| Named tests exist and ran | pass | the 10 unit tests of result-view-gallery.test.ts and the 2 hand-off tests ran and passed (verbose run) |
| Test diff against the base | pass | only 2 new test files; no test deleted, loosened or skipped |
| Architecture contracts | pass | no architecture test config in the diff |
| Component Overview | pass | ResultGalleryRow.tsx (new), ResultView.tsx and page.tsx (modified) match the spec, `visiblePhotos` exported |
| Live evidence | n/a | spec: no provider is called |

### Criteria
- ✓ 1. Row of 3 predominant looks after the last paragraph, with alt (unit test, passed; browser: 3 photos, alt "(n de 3)")
- ✓ 2. 2 secondary looks after the second style text, thumbnail gone, kept when none (two unit tests; browser: 2 photos after paragraph 2, secondary thumbnail absent)
- ✓ 3. 3 accessories in place of the empty slot (unit test; browser: 3 accessories, no grey block)
- ✓ 4. A third of the column minus the gaps, no sideways scroll (unit test; browser: 99 px at 360 px, 208 px at 1280 px, no horizontal scroll)
- ✓ 5. Reserved space (unit test; browser with the photo route delayed 2.5 s: distances between the 5 section titles identical before and after the photos load, 1142/410/524/382 px)
- ✓ 6. Style without photos identical to today for the 6 styles (unit test compares the markup byte for byte; browser: Elegante predominant has no row and keeps its cover)
- ✓ 7. All photos failing: texts, cover, PDF button kept, no empty row (unit test on `visiblePhotos`; browser with the route aborted: 0 gallery photos, PDF button present, 0 row containers, no horizontal scroll)
- ✓ 8. Fewer photos keep the same width (unit test; browser with one address aborted: remaining 2 looks 99 px each, alt renumbered "1 de 2", "2 de 2")
- ✓ Hand-off: 8 addresses in the right sections, each loads 200 image/jpeg through the RF-01 handler (result-gallery-handoff.test.ts, first test, passed)
- ✓ Hand-off: the 8 screen photos are the PDF photos (result-gallery-handoff.test.ts, second test, passed; compared by file name)

### Application run
Dev server on this session's own port 3001, two paid orders created with `createGeneratedOrder` (predominant Romântico + secondary Criativo; predominant Elegante + secondary Tradicional), driven with headless Chromium at 360 x 640 and 1280 x 800. Orders and customers were deleted afterwards.
- Step 1 (criterion 1): ok. 3 looks, each 99 px, tops aligned.
- Step 2 (criteria 2, 8): ok. 2 secondary looks directly after the second-style paragraph, 99 px, no thumbnail.
- Step 3 (criterion 3): ok. 3 accessories after the list.
- Step 4 (criterion 4): ok. 99 px at 360 px, 208 px at 1280 px, no horizontal scroll at either.
- Step 5 (criterion 5): ok, with a note. Titles are 16 px higher after the load than at 800 ms, the same offset for all 5 titles (the spacing between them is identical), so it is not caused by the photos. It looks like the entrance animation of the page still running at the first reading; not investigated further.
- Step 6: ok. 8 requests, all 200 `image/jpeg`; the same address with one character of the token changed gives 404 `{"error":{"code":"NOT_FOUND","message":"Imagem não encontrada."}}` with no order data.
- Step 7: not run (see What I did not verify).
- Step 8 (criterion 6): differs from the script's wording, no defect. The Elegante order has no predominant row, but it shows 2 secondary looks because its second style (Tradicional) has photos. The "no row at all" case is proven by the markup-equality unit test.
- Step 9 (criterion 7): ok.
- Step 10 (criterion 8): ok, by blocking one address.

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired. `git diff --name-only 017a97e..HEAD` has 7 files: 3 source files, 2 test files, STATUS.md and the gate approval record; none matches the project's gate paths. The committed approval record agrees: no gate fired.

### Findings
none

### Soft-fails
- none

### What I did not verify
- Questionnaire version 1 for the integration suite (this change does not touch the quiz).
- Script step 7: PDF pages 5, 6 and 7 compared by eye with the screen. The hand-off is proven by file name in the integration test, not visually.
- A real iPhone or in-app browser, and a real screen reader (emulation only).
- The slow-network step used a delay on the photo route, not browser network throttling.
