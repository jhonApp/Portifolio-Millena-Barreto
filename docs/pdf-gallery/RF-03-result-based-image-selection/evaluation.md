# Evaluation: RF-03 Result-based Image Selection

## Cycle 2 of 4: success
Date: 2026-12-11
Commit evaluated: 7fafed0, branch feat/pdf-gallery-rf03, base 440396e
Judging: deterministic only (simple feature, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | typecheck clean; lint 0 errors, 6 known warnings (ceiling 6); `npm test`: 68 files, 511 tests passed |
| Named tests exist and ran | pass | all 23 tests of the two RF-03 files ran and passed (verbose run) |
| Test diff against the base | pass | only new files; the cycle 1 fix (bc23c28) keeps every assertion (violations collected, then `toEqual([])`, plus `checked > 0`) |
| Architecture contracts | pass | no config change |
| Component Overview | pass | module, tests and fixtures file exist |
| Live evidence | n/a | none in spec |

### Criteria
- ✓ AC-1 to AC-7 (pdf-gallery-selection.test.ts)
- ✓ Hand-off RF-01 to RF-03 (`selects only images that exist in the real PDF_GALLERY...`, now fast, passes in the full suite)

### Application run
- n/a: no runtime surface, no verification script in the spec.

### Gates
- none fired. The gate record, run 2 (6693ed4), lists all as not fired; later commits touch docs only.

### Findings
- none (the cycle 1 finding, the hand-off timeout, is fixed)

### Soft-fails
- none

### What I did not verify
- Real PDF rendering and photo files on disk (RF-04, RF-01).

## Cycle 1 of 4: failed evaluation
Date: 2026-12-11
Commit evaluated: 1764059, branch feat/pdf-gallery-rf03, base 440396e
Judging: deterministic only (simple feature, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | fail | typecheck clean; lint 0 errors, 6 known warnings (ceiling 6); `npm test` run twice: 510 passed, 1 failed (TestTimeoutError, 5000 ms) |
| Named tests exist and ran | pass | all 23 tests of the two RF-03 files exist; run alone they all pass |
| Test diff against the base | pass | only new files, no deletion, skip or loosening |
| Architecture contracts | pass | no config change |
| Component Overview | pass | module, tests and a fixtures file exist; contract matches Section 5 |
| Live evidence | n/a | none in spec |

### Criteria
AC-1 to AC-7 pass when the two files run alone. The hand-off test fails in the full suite, so the cross-feature criterion is not proven there.
- ✓ AC-1 to AC-7 (pdf-gallery-selection.test.ts, all pass)
- ✗ Hand-off RF-01 to RF-03 (`selects only images that exist in the real PDF_GALLERY...` takes about 4.2 s alone and exceeds the 5 s default timeout under the full suite, twice in a row)

### Application run
- n/a: no runtime surface, no verification script in the spec.

### Gates
- none fired. The gate record (commit 332d348) lists all as not fired, and the only later commit touches that record alone.

### Findings
1. The hand-off test fails in `npm test`: timeout at 5000 ms (5139 ms and 5306 ms), reproduced in 2 full runs. Evidence: `tests/unit/diagnostico/pdf-gallery-selection-handoff.test.ts:19`. Fix hint: reduce the work (fewer attempt ids or pairs, index `PDF_GALLERY` by file in a map) or pass an explicit timeout; do not loosen the assertions.

### Soft-fails
- none

### What I did not verify
- Real PDF rendering and photo files on disk (RF-04, RF-01).
