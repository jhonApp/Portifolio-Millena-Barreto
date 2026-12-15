# Evaluation: RF-01 Larger Gallery Selection and Delivery

## Cycle 1 of 4: success
Date: 2026-12-15
Commit evaluated: f54d025, branch feat/more-gallery-photos, base d9cedc6
Judging: deterministic only (simple spec, no live check, no gate fired)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` clean; `npm run lint` exit 0 (known warnings only); `npm test` 81 files, 599 passed, 1 skipped; `npm run test:integration` 57 files, 548 passed (fresh, local Supabase, no other vitest running) |
| Named tests exist and ran | pass | Every file named in the spec exists and ran. Several test titles differ from the spec wording (for example "gives the same selection for the same attempt over 100 runs", "returns the JPEG of a listed photo ..."); each covers the named behavior. Not a finding |
| Test diff against the base | pass | Removed assertions are the old counts (3, 2, 8) replaced by the new ones (6, 3, 4, 30); no deleted test, no new skip |
| Architecture contracts | pass | No architecture config in the diff |
| Component Overview | pass | All listed files modified. The route `handler.ts` is unchanged and takes the six places and limits from `result-gallery-types.ts` (import of `RESULT_GALLERY_LIMITS`), which matches the spec contract |
| Live evidence | n/a | Spec has no live check |

### Criteria
- ✓ 1. 6+3 / 6 / 4 / 3, no repeat, at most 30 (pdf-gallery-selection.test.ts, two tests)
- ✓ 2. First photos unchanged (pdf-gallery-selection-compat.test.ts; frozen old rule, 100 attempts, every ordered style pair, plus the 6 to 9 cut)
- ✓ 3. Same files over 100 runs (pdf-gallery-selection.test.ts)
- ✓ 4. Inspiration order, ties, 0%, no percentages (pdf-gallery-selection.test.ts)
- ✓ 5. Fewer photos than asked (pdf-gallery-selection.test.ts)
- ✓ 6. Valid link serves JPEG with private cache (result-gallery-route.test.ts, handler test)
- ✓ 7. Bad link or unpaid order gives one 404 (result-gallery-route.test.ts)
- ✓ 8. Place or position outside selection is 404 (result-gallery-route.test.ts, handler test)
- ✓ 9. Missing or non-JPEG file left out (pdf-gallery-photos.test.ts, result-gallery.test.ts)
- ✓ 10. Addresses hold only token, place, position (result-gallery.test.ts)

### Application run
- Photo route: exercised by `result-gallery-route.test.ts` through the real handler with a real order and token on the local Supabase (200 and 404 cases, bodies compared). No separate dev-server run.
- Verification script: n/a (spec Section 7: no criterion depends on the DOM).

### Gates
- All seven gates: not fired. The gate approval record (run 1, commit da042ac) says the same; its diff hash 1572591a... equals the recomputed `git diff d9cedc6..da042ac | sha256sum`. The only later commit adds that record.

### Findings
- none

### Soft-fails
- none

### What I did not verify
- The screen and PDF consumers (cross-feature criteria belong to RF-02 and RF-03).
- A real HTTP request against `npm run dev`; the route is proven through its handler in integration tests.
- In the route integration test, "all places serve 200" covers the places that the default test content fills; inspiration depends on the percentages of that content (unit tests cover it).
