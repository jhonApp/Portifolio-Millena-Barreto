# Evaluation: RF-02 Gallery Images in the Deployed Functions

## Cycle 1 of 4: success
Date: 2026-12-11
Commit evaluated: b8bc2f1, branch feat/pdf-gallery-rf02, base 440396e
Judging: deterministic only (simple complexity, no live check; the one fired gate has a matching approval record)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` 6 known warnings, within the ceiling of 6 (4 jsx-a11y/alt-text, 2 pre-existing hooks warnings in Checkout.tsx); `npm test` 68 files, 496 tests passed |
| Named tests exist and ran | pass | all 8 named tests ran and passed (verbose run of the two files) |
| Test diff against the base | pass | only new test files; no deleted, loosened or skipped test |
| Architecture contracts | pass | no architecture test config changed |
| Component Overview | pass | next.config.mjs, the 3 test files and scripts/check-build-trace.mjs exist with the described roles |
| Live evidence | n/a | spec declares no live check |

### Criteria
- ✓ 1. PDF routes include gallery, fonts, pdfkit fonts and the 6 covers (3 named tests passed)
- ✓ 2. Duel route includes exactly the 6 covers, no gallery file (named test passed)
- ✓ 3. Uncovered reader route fails (real tree test and fixture-tree test passed)
- ✓ 4. Local build trace (fresh `next build`, then `node scripts/check-build-trace.mjs` exit 0: 126 of 126 files in each of the 5 PDF routes including the checkout page, 6 of 6 in the duel route, 0 extra images)
- ✓ 5. Hand-off with the RF-01 manifest (both hand-off tests passed against the real manifest and the 4-style gallery folder)

### Application run
- Local `next build` with throwaway environment values on the command line; `.env.local` not read. The trace check read the real `.nft.json` files. No server or database used.

### Gates
- money: fired (fallback match on next.config.mjs); approved by the owner on 2026-12-11 via the approval record of the gate-approver (run 2); recomputed hash of `git diff 440396e..HEAD -- next.config.mjs` equals f9ceaa04...2271d
- prod-data, security, schema, adr, architecture-contract, dependencies: not fired

### Findings
none

### Soft-fails
none

### What I did not verify
- That the Vercel function packs the same files as the local trace, and that a production PDF shows the photos (the owner's check in the PRD; needs a deployed environment).
- Deployed function size (no ceiling in the spec).
