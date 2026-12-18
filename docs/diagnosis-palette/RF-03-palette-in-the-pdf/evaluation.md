# Evaluation: RF-03 Palette in the PDF

## Cycle 1 of 4: success
Date: 2026-12-18
Commit evaluated: 4a5c16a, branch feat/diagnosis-palette-rf-03, base 27e0f22
Judging: deterministic only (spec complexity simple, no live check, no gate fired)
Overrides: none (owner constraints for this run: unit tests only, no integration suite, no browser, no dev server, `.env.local` not read)

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` exit 0 (6 known warnings, ceiling 6); `npm test` exit 0 on the second run: 88 files passed, 666 tests passed, 1 skipped. See finding 1 for the first run |
| Named tests exist and ran | pass | all 9 tests named by Section 7 exist in `palette-pdf.test.ts` and ran; the heaviest-combination test (`pdf-gallery-pages.test.ts:70`) ran and passed |
| Test diff against the base | pass | only one new test file; no test deleted, loosened or skipped |
| Architecture contracts | pass | no architecture config in the diff |
| Component Overview | pass | `diagnosis-pdf.tsx` modified (`PDF_COLORS` and `#e5e7eb` gone, `COLORS` imported, `kickerOnPlum` and `ctaBullet` added); `palette-pdf.test.ts` new |
| Live evidence | n/a | spec: no live check |

### Criteria
- ✓ 1 Cover background is plum, no old value drawn (`cover page background is the plum and no old value is drawn`; pdfjs fills of page 1, last page and shade at 0.78)
- ✓ 2 Text colors follow the roles (`text colors follow the roles`)
- ✓ 3 Page count and photos unchanged (`page count and painted images are unchanged` 9 and 8 pages; `pdf-gallery-pages.test.ts` unedited and passing)
- ✓ 4 Heaviest combination within 5 MB (`pdf-gallery-pages.test.ts` heaviest test, unedited, passing)
- ✓ 5 No stored PDF regenerated (`no stored PDF is regenerated`; callers of the renderer limited to the three expected files)
- ✓ 6 Changed palette value reaches the PDF (`a changed palette value reaches the PDF`; mocks only the palette values, real PDF renderer and pdfjs read; cover fill equals the changed value)
- ✓ 7 Every drawn color is a palette role (`every drawn color is a role of the palette and none is an old value`; plus source scan `diagnosis-pdf.tsx has no hex and no old value` and reproduction `the scanner catches an old value`)

### Application run
- Not applicable by spec (no endpoint, page or CLI; colors proven from the PDF drawing instructions). No server, browser or integration run, per the owner's constraints for this run.

### Gates
- money, prod-data, security, schema, adr, dependencies, architecture-contract: not fired. `gate-approval.md` (judged at f52b602) lists none fired; the only change since is that file itself (4a5c16a), so no diff hash is in play.

### Findings
1. First `npm test` run failed with 2 timeouts (`pdf-gallery-manifest.test.ts`, `result-gallery.test.ts` beforeAll) while the run took 378 s instead of the usual ~70 s (machine under load). Neither file is touched by the diff. Both passed in isolation, and a full second run passed (88/88, 212 s). Treated as load flakiness, not a defect of this feature. Fix hint: none for this feature; the 5 s and 10 s default timeouts are tight on a loaded machine.
2. Deviation from the spec (non-blocking): the spec asks the pair test to look up pairs in `PAIRS` filtered by surface `"pdf"`. `palette.js` (RF-01, excluded from this feature) declares only `white/plum` and `blush/plum` for `"pdf"`; `muted/white`, `ink/white`, `action/white` and `white/action` exist only for `"web"`, and `decoration/plum` does not exist. The test (`palette-pdf.test.ts:159`) matches on any surface and checks `white/action` and `decoration/plum` contrast by direct computation. The ratios are still enforced; what is not enforced is the per-surface declaration. Fix hint: RF-01 follow-up to add the `"pdf"` pairs, then filter by surface in the test.
3. Minor: the "every drawn color is a role" test accepts `#000000` (the pdfjs default fill) as not a stranger, so a stray black fill would not be reported. Not a failure of any criterion.

### Soft-fails
- None.

### What I did not verify
- The look of the PDF (no rasterizer on this machine, and no visual check was run); the cover text over the photo (the shade is read, pixels are not).
- `tests/integration/diagnostico/generation-pdf.test.ts` (integration suite, not run by constraint); the spec cites it as a second place for the size cap.
- A stored PDF opening unchanged beyond the absence of any regeneration path.
