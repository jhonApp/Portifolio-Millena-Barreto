# Evaluation: RF-02 Larger Gallery on the Result Screen

## Cycle 1 of 4: success
Date: 2026-12-15
Commit evaluated: bffc829, branch feat/more-gallery-photos-rf-02, base 868b3e2
Judging: deterministic only (spec complexity simple, no live check, no gate fired); browser script run in full
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | typecheck clean; lint at the 6 known warnings; `npm test` 612 passed, 1 skipped (not in the diff); `npm run test:integration` 548 passed |
| Named tests exist and ran | pass (see finding 1) | all named tests exist and ran; three names differ from the spec by a suffix |
| Test diff against the base | pass | 5 old tests of result-view-gallery.test.ts replaced by the new-count versions the spec asks for; nothing deleted to loosen; no new skip |
| Architecture contracts | pass | no config touched |
| Component Overview | pass | ResultGalleryRow, ResultInspiration, ResultView changed or added; page.tsx unchanged as expected |
| Live evidence | n/a | spec: not applicable |

### Criteria
- ✓ 1. 6 predominant looks as 2 rows of 3 (unit tests; browser step 1: x 24/131/237, 99 px, tops aligned, after the predominant text)
- ✓ 2. 4 secondary looks as 2 rows of 2, thumbnail gone (unit; browser step 2: x 77/184, same 99 px)
- ✓ 3. 3 pieces looks in a row, no empty slot (unit; browser step 3)
- ✓ 4. 6 accessories as 2 rows of 3 and 3 secondary accessories as a row of 3 (unit; browser step 3)
- ✓ 5. Inspiration block, title, name and 2 looks per style (unit; browser step 4: A has 4 groups of 2, B has 1 group, ELEGANTE)
- ✓ 6. 360 px: 99 px photos, scrollWidth 360, no sideways scroll; 1280 px: 208 px photos inside the 640 px column (x 320 to 960)
- ✓ 7. Reserved space and lazy loading (unit; browser step 6: all gallery imgs loading=lazy, 16 of about 31 requested at first on a slow network, section titles at the same y before and after loading)
- ✓ 8. Empty place identical to today (unit, all 6 styles; not run in the browser: RF-01 has no switch to turn the gallery off)
- ✓ 9. Every photo failing keeps texts, cover and PDF button, no title, no empty row (unit; browser step 8, full-page screenshot checked)
- ✓ 10. Fewer photos, same width (unit; browser step 7: 5 predominant looks make rows of 3 and 2 centered at 99 px; 2 secondary looks make one centered row)
- ✓ Hand-off: photos of a real result sit in their sections and load through the route (result-gallery-handoff.test.ts, real RF-01 code, passed; browser: real photos loaded in all six places)
- ✓ Hand-off: screen photos equal the PDF selection, by file name and bytes (result-gallery-handoff.test.ts, passed)

### Application run
Dev server: a server already listening on 3001 (another session's, started from this directory) hung with "Jest worker encountered 2 child process exceptions"; it was left running. A server of this session ran on 3011 and was stopped afterwards. Orders A (predominant Esportivo/Natural, second Tradicional, four other styles above 0%) and B (three styles above 0%) were created through the integration helpers in the shared database and deleted afterwards.
- Verification script step 1 (criterion 1): ok
- Step 2 (2, 10): ok
- Step 3 (3, 4): ok
- Step 4 (5, 10): ok (A: Elegante, Romantico, Criativo, Dramatico, 2 photos each; B: ELEGANTE, 2 photos)
- Step 5 (6): ok at 360 px and 1280 px
- Step 6 (7): ok
- Step 7 (10, 9): ok (blocking the 6th look gives 3 + 2; blocking 2 of 4 secondary gives one row of 2; blocking one inspiration style removed its group and kept the other three groups and the title)
- Step 8 (9): ok
- Step 9 (8): not run in the browser, no gallery switch exists; proven by the unit test
- Step 10: ok (every photo request 200 image/jpeg; address holds only token, place and position; one changed token character gives 404 with a 65 byte body; the PDF button was present, the PDF download itself was not opened, the PDF comparison is automated)

### Gates
- money, prod-data, schema, adr, security, dependencies, architecture-contract: not fired (gate approval record at commit f3e4cfd; HEAD adds only that record)

### Findings
1. Three test names differ from the spec's Testing Strategy: the 6 predominant looks test and the accessories test carry an extra suffix, and the standalone "the pieces and accessories slot images show only when their places have no photos" is folded into the pieces and accessories tests (both assert the slot comes back without photos). Behavior is covered; the spec names should be aligned. Not a failure.

### Soft-fails
- None.

### What I did not verify
- Real iPhone and in-app browsers, a real screen reader (spec: not tested here).
- The PDF download itself and PDF embedding (RF-03).
- Browser step 9 (gallery switched off): no switch exists.
- Behavior of the hung server on port 3001.
