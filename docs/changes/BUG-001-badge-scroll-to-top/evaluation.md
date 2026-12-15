# Evaluation: BUG-001 Chapter badge opens above the visible area (bug)

## Cycle 1 of 4: 2026-12-15
Commit evaluated: 8410064, branch fix/badge-scroll-to-top, base 7744bd4
Status: success

### Deterministic checks (6 of 6 passed)
1. Full suite: `npm run typecheck` clean; `npm run lint` 6 known warnings, no new one; `GATES_FULL=1 npm test` 79 files, 579 passed, 1 skipped (pre-existing), 0 failed.
2. Repro and unit test exist and ran: `tests/unit/diagnostico/scroll-to-top.test.ts` (4 tests, in the full run); `repro.cjs` run in a browser (below).
3. Test diff against base: only a new test file; nothing deleted, loosened or skipped.
4. Architecture contracts: config untouched.
5. Component Overview: n/a.
6. Live evidence: none named by the record; n/a.
7. Proof commands unchanged: `record.md` has a single commit (e0d89a5), after the repro commit f09e97e; the section was not edited.
8. Code review of `base..HEAD` (read in full, small diff): no provable defect. The effect cleanup stops the animation. `preventScroll` keeps the focus from jumping. The `exhaustive-deps` disable is explained and adds no lint warning.

### Surface runs (own ports 3057 and 3058, local Supabase, throwaway env, 360 x 844)
- Before, detached worktree at f09e97e (own `npm ci`, no linked node_modules): `"verdict":"FAIL"`, exit 1, scrollY 246, badge top -8.
- After, HEAD: `"verdict":"PASS"`, exit 0, scrollY 0, badge 238 to 518 (scrollYBeforeClick 1433).
- After, reduced motion: PASS, exit 0, same numbers.
- Worktree removed, `git worktree list` as before; both dev servers stopped.

### Criteria
| # | Result | Evidence |
|---|---|---|
| B1 | ✓ | Repro fails at f09e97e for the stated reason (scroll clamped to 246, badge at -8) |
| B2 | ✓ | Same script on the same surface passes at HEAD, normal and reduced motion |
| B3 | ✓ | The diff scrolls to the top when the badge mounts (the mechanism in the record) and stops on unmount; nothing unrelated |
| B4 | ✓ | Step 3.3: no test deleted, loosened or skipped |
| B5 | ✓ | Neighbors re-run: the matches are the ones the record lists (Questionnaire title focus, Checkout, RegistrationForm); the hand-off screen is justified as out of scope by the owner |

Criteria: 5 of 5.

### Gates
Fired: none. `gate-approval.md` (run 1, judged at e0d89a5) says none fired; the only commit after it, 8410064, adds that file itself. My recomputed diff paths match (no money, prod-data, schema, adr, security, dependencies or architecture path).

### Soft-fails
None.

### Not verified
- A real iPhone or in-app browser; heights other than 844; questionnaire version 1 (no badge).
- Integration suite and live checks (not applicable to this change).
- The hand-off screen after question 15 may have the same symptom; not reproduced, a separate report.
