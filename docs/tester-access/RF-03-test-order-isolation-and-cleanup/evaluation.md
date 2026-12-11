# Evaluation: RF-03 Test Order Isolation and Cleanup

## Cycle 1 of 4: needs human
Date: 2026-12-02
Commit evaluated: 3c5fbc6, branch feat/tester-access-rf-03, base 56c942d
Judging: model-assisted (medium complexity, three gates fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | typecheck exit 0; lint only pre-existing warnings (Checkout.tsx x2, diagnosis-pdf.tsx x4, none in the diff); unit 448/448; integration 540/540 (55 files) with questionnaire version 2 published, in one isolated run. Version 1 configuration not re-run by the evaluator |
| Named tests exist and ran | pass | every spec test exists; a few names are shortened inside nested describes (for example `is idempotent`, `the result holds counts only`) |
| Test diff against the base | pass | no deleted test, no skip added; edits to existing tests only extend assertions (retention-job, constants, attempt-version-outcomes) |
| Architecture contracts | pass | no architecture test config changed |
| Component Overview | pass | all files present; deviation: extra SQL function `test_data_due_attempts` (noted by the implementer) |
| Live evidence | n/a | spec declares no live check |

### Criteria
- ✓ 1. Version comparison counts only the real attempt (test-isolation-counts, attempt-version-outcomes, test-isolation-sql)
- ✓ 2. Test order counts 0 orders and R$ 0,00 (test-isolation-counts, sales-views-guard, test-isolation-sql)
- ✓ 3. Data deleted after 72 h (test-cleanup, test-isolation-sql)
- ✓ 4. Real attempt and paid-order attempt kept (test-cleanup, test-isolation-sql)
- ✓ 5. Customer with test and real attempt keeps both (test-cleanup, test-isolation-sql)
- ✓ 6. 71 h kept, 73 h deleted (test-cleanup, test-isolation-sql)
- — 7. Expired link message: unknown. The integration test proves `loadResultByToken` returns invalid, but the page text and the button were not seen in a browser
- ✓ 8. Counts without content (test-cleanup, retention-job, test-data-cleanup)
- ✓ 9. Hand-off RF-02 to RF-03 (test-isolation-handoff, real routes)

### Application run
- The verification script (steps 1 to 7) was not run by the evaluator in this cycle. See Soft-fails.

### Gates
- schema: fired, approved (approval record run 2, diff hash 43f2b032... recomputed and equal)
- adr: fired, approved by rule adr-added (hash 13f43960... equal)
- security: fired, approved from the owner line quoted in the approval record (hash 86c6ed92... equal)
- architecture-contract, dependencies: not fired

### Findings
1. An earlier full integration run failed one pre-existing file (`answers-route.test.ts`, second-choice fixture setup, `fixture` undefined in `afterAll`, 5 skipped). The file passes alone and the full suite passed 540/540 in a later isolated run; treated as a one-off flake, not caused by RF-03 files.
2. Evaluator incident: I started overlapping integration runs on the shared database by mistake and stopped them. They left version 1 published, many archived fixture versions and one draft (133245). I restored version 2 as published and version 1 as archived. The junk fixture rows and the draft remain; the owner should decide on cleaning them.

### Soft-fails
- Browser verification script not run (needs dev server, throwaway settings, and edits to the shared database).
- Integration suite not re-run with questionnaire version 1 published.

### What I did not verify
- Real provider behavior (no live check); the first production run of the cleanup.
