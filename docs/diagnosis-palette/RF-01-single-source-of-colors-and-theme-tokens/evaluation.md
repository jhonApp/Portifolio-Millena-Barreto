# Evaluation: RF-01 Single Source of Colors and Theme Tokens

## Cycle 2 of 4: success
Date: 2026-12-18
Commit evaluated: 1219eb1, branch feat/diagnosis-palette-rf-01, base a462ca0
Judging: model-assisted (medium complexity)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | typecheck exit 0; lint exit 0 (6 known warnings); `npm test` 87 files, 657 passed, 1 skipped (pre-existing) |
| Named tests exist and ran | pass | palette.test.ts and design-tokens.test.ts: 27 passed |
| Test diff against the base | pass | no test deleted, no assertion removed, no skip added; the two tests flagged in cycle 1 were strengthened (diff bfd0a12..HEAD) |
| Architecture contracts | pass | no architecture-test configuration changed |
| Component Overview | pass | all 8 files exist; only the test file changed since cycle 1 |
| Live evidence | n/a | spec has no live check |

### Criteria
- ✓ 1 Theme exposes the roles and the plum-gradient token
- ✓ 2 Site tokens unchanged
- ✓ 3 No hex outside the single file
- ✓ 4 Reproductions fail naming the file: `themeDrift` is a real comparison function used by the theme test and run on a copy with action changed (message names role and value); the bg-accent case goes through `oldClassOffenders` and asserts the file name
- ✓ 5 Pair contrast
- ✓ 6 CLAUDE.md rule and row

### Application run
- Non-test files are unchanged since cycle 1 (diff bfd0a12..HEAD touches only the test file and docs), so the cycle 1 Tailwind build result stands. No page, endpoint or migration in scope.

### Gates
- none fired (recomputed from the diff). The gate approval record covers bfd0a12; the later code change is a test file only and no gate fires on it.

### Findings
- none (cycle 1 findings 1 and 2 resolved)

### Soft-fails
- none

### What I did not verify
- Rendering of the new classes in a browser (RF-02).
- `npm run test:integration` (no database change); CI `next build`.

---

## Cycle 1 of 4: failed evaluation
Date: 2026-12-18
Commit evaluated: 7873610, branch feat/diagnosis-palette-rf-01, base a462ca0
Judging: model-assisted (medium complexity)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` exit 0 (6 known warnings); `npm test` exit 0, 87 files, 657 passed, 1 skipped (pre-existing; no skip added in the diff) |
| Named tests exist and ran | pass | all named palette.test.ts and design-tokens.test.ts tests ran and passed (verbose run, 27 passed) |
| Test diff against the base | needs a look, judged below | no test deleted, no assertion removed, no skip added; two new tests are weak (Findings 1 and 2) |
| Architecture contracts | pass | no architecture-test configuration changed |
| Component Overview | pass | all 8 files exist; theme, classes and CLAUDE.md match the spec |
| Live evidence | n/a | spec has no live check |

### Criteria
- ✓ 1 Theme exposes the roles and the plum-gradient token (design-tokens.test.ts, two tests, compare theme to palette.js)
- ✓ 2 Site tokens unchanged (existing test kept; diff of tailwind.config.js and globals.css is additions only)
- ✓ 3 No hex outside the single file (`palette.js is the only diagnosis file with hex`, new classes carry no hex)
- ✗ 4 Reproductions fail naming the file (hex, #937dad and #fff cases are real and name the file; the "changed theme value" case and the bg-accent case are not; see Findings 1 and 2)
- ✓ 5 Pair contrast (palette.test.ts, WCAG formula checked on known values, 16 pairs, action on blush large only)
- ✓ 6 CLAUDE.md rule and row (test reads CLAUDE.md; old rule text gone; row rewritten)

### Application run
- Tailwind build (`npx tailwindcss`, scratch output): without content, the new classes are purged as unused (expected until RF-02 uses them). With a probe file using them, `.btn-action` (hover rgb 168 11 107), `.diag-input`, `.diag-textarea` and `bg-plum-gradient` are emitted with the palette values. `.btn-accent` is still emitted.
- No page, endpoint or migration in scope; no verification script (spec Section 7).

### Gates
- money, prod-data, security, schema, adr, architecture-contract, dependencies: not fired (recomputed from `git diff --name-only a462ca0..HEAD`; the gate approval record agrees, and the only change after its commit is docs)

### Findings
1. `design-tokens.test.ts` > `theme test fails when a value differs` proves nothing: it builds `changed = { ...COLORS, action: "#000000" }` and asserts the real theme is not "#000000". It never runs a comparison function on the changed copy, so it cannot fail when the theme drifts, which spec Section 7 (criterion 4) requires. Fix hint: extract the theme-vs-palette comparison into a function, use it in `theme exposes every role...`, and call it here on a copy with one changed value, expecting a message naming the role.
2. `guard fails on bg-accent in a diagnosis component` asserts only `findOldClasses(...) == ["bg-accent"]`; the spec says each reproduction asserts the failure message names the file. Fix hint: pass the text through an offenders-style function with a file name and assert the message contains it.

### Soft-fails
- none

### What I did not verify
- Rendering of the new classes in a browser (RF-02 does this).
- `npm run test:integration` (out of scope; no database change).
- CI `next build` (not run here; the Tailwind build was).
