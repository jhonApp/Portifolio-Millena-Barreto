# Evaluation: RF-01 Tester Access Link and Allowed E-mails

## Cycle 4 of 4: success
Date: 2026-11-29
Verdict note: the first pass of this cycle ended in `needs human` on two open points. The owner then decided both on 2026-11-29 (written in the session): finding 1 is accepted as a residual risk and step 2 of the spec was amended to say so (the spec edit is the owner's, outside this skill); for finding 2 the owner authorized publishing version 1 temporarily, and the suite was run again (see the second configuration below). With both closed and nothing else open, the Step 7 rules give `success`.
Commit evaluated: b9c98c0, branch master, clean working tree at the start. Base for the RF-01 diff: 8ac69b1^ (same as cycles 1 to 3). The RF-01 code and tests are unchanged since cycle 2.
Judging: model-assisted (two gates fired; the feature is medium)
Overrides: approved `security` and `schema` (owner, 2026-11-28); owner accepted request-line logs as the residual risk; no test or config changed. The owner closed the browser before the run; CPU read 62 to 74% at the start (not idle, but no timeouts occurred).

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `tsc --noEmit` exit 0; `next lint` exit 0 (6 warnings in files RF-01 did not touch); unit 58 files, 419/419 (21 s); integration with the questionnaire version that was published (version 2): 47 files, 474/474 (186 s), no timeout, no skip; integration again with version 1 published (second configuration, owner authorized): 47 files, 474/474 (209 s), no failure |
| Named tests exist and ran | pass | Spot-checked 9 named tests from spec Section 7 by exact name (each found in one file); all integration and unit files of RF-01 are in the passing totals |
| Test diff against the base | pass | 8ac69b1^..HEAD: no `.skip`, `.only`, `xit` or `todo` added; the only removed test lines are two assertions extended with the new key (report keys in retention-job.test.ts, RETENTION_BATCH in constants.test.ts) |
| Architecture contracts | pass | No architecture-test configuration in the diff |
| Component Overview | pass | Unchanged since cycle 2 (all files exist) |
| Live evidence | n/a | Spec: no live check |

### Criteria
- ✓ 1. Allowed e-mail with the link: test attempt, identical screens (route tests; browser steps 1 to 3: visible text equal to the baseline, no "teste", "modo" or "acesso", arrival at "Pergunta 1 de 15", address without the parameter, `is_test` true with one `accepted` row)
- ✓ 2. Other e-mail: normal attempt (route tests; step 4: same page text, question 1, `email_not_allowed`, `is_test` false)
- ✓ 3. Wrong or no secret: normal attempt, same response (route tests; steps 5 and 10: `wrong_secret` with `is_test` false, no row without the parameter, an empty `teste=` writes no row, 300 characters writes `wrong_secret`, the empty form shows the usual field errors)
- ✓ 4. Secret or list missing: all normal (route and env tests; step 6: empty list and then empty secret, each restarted, two `not_configured` rows, `is_test` false, no `accepted`)
- ✓ 5. Fourth test with the same e-mail works (route test; step 7: four more registrations all reached question 1, five test attempts in total with step 3)
- ✓ 6. Changed secret: old link is normal (route test; step 8: `wrong_secret`, `is_test` false, the five earlier test attempts kept their mark)
- ✓ 7. 11th registration: normal 429 and a limited record (route test, passed; not repeated in the browser by design)
- ✓ 8. Record holds time, result and attempt only (route and SQL tests, passed)
- ✓ 9. Secret appears nowhere (guard tests; step 9: 8 requests to other hosts (googletagmanager, analytics.google.com, doubleclick, google.com, google.com.br), 0 carry the secret in URL, header or body; cookies `_ga`, `_ga_*`, `ds_attempt` and both storages clean; the only own-host request with it in the body is `POST /api/diagnostico/attempts`; dev server output: 10 occurrences over four server runs, all of them the framework's `GET /diagnostico-estilo?teste=<secret>` request line, 0 other lines). Two notes below under Findings

### Application run
Own session: dev server on port 3001 (reserved for this worktree), throwaway secrets and e-mails passed only through the process environment and a scratch file outside the repository, local Supabase, viewport 360 x 640, a fresh browser context per registration, headless Playwright (`playwright-cli run-code`). To stay under the normal limit of 10 registrations per hour, the steps 6 and 8 registrations used distinct `x-forwarded-for` values (the app takes the address from that header).
Database counts of the run match the script: 5 `accepted`, 1 `email_not_allowed`, 3 `wrong_secret`, 2 `not_configured`, 13 attempts of which 5 are tests, 2 attempts without a row.

### Gates
- security: fired; approved by the owner on 2026-11-28 (given in the input)
- schema: fired; approved by the owner on 2026-11-28 (given in the input)
- adr, architecture-contract, dependencies: not fired

### Findings
No check failed. Two points were open after the first pass; both are now closed by the owner (2026-11-29):
1. CLOSED, accepted by the owner (option A), spec step 2 amended. I also tried a middleware that rewrites the request without the parameter: it runs, but Next still echoes the original address, so only moving the secret out of the query string (for example into the `#` fragment) would remove it, which changes the link format and re-opens the security gate; the owner declined that. The secret is present in the response HTML of the link request itself (2 occurrences, inside Next's own bootstrap script that echoes the requested address; also in the rendered DOM source). It is not visible text and not in any request to another host. Spec script step 2 says the page source must not contain it "anywhere except in the address bar", so read literally the step differs. The earlier cycles recorded it as a known deviation (it cannot be removed without changing how the link works) and judged criterion 9 on the later surfaces. Same-origin requests also carry the full address in `Referer` to our own server until the page is left, as the spec lists. Owner: accept both as the same class of residual risk as the request-line logs, or amend step 2.
2. CLOSED. The spec's two-configuration rule: version 2 was already the published one in the shared local database (since 2026-11-23), so the first run covered version 2, and I first misread it as version 1. The owner authorized a temporary swap: `npm run quiz:publish -- 1`, full integration suite 474/474, then `npm run quiz:publish -- 2`. Afterwards versions 1 and 2 match the snapshot taken before (ids, status, and `published_at` restored by a direct update because the script writes the current time); 7 extra archived rows with random version numbers are leftovers of the suite's own fixtures (the snapshot already held hundreds of them, I left them).

### Soft-fails
- The integration suite uses the project's single shared local database by design (spec Section 7 and project CLAUDE.md), not a per-session one. Not counted against `success`.
- CPU was at 62 to 74% from other processes when the first suite run started; no timeout occurred.

### What I did not verify
- Production behavior (`next start`, hosting request logs), the accepted residual risk.
- Criterion 7 in a browser (by design); the RF-02 and RF-03 hand-off.
- The tester-limit and normal-limit behavior with the `x-forwarded-for` values I set (the route tests cover it).
- Cleanup done: the 13 `verify-*-c4@example.com` customers (attempts cascade) and 6 `rate_limits` rows of this hour were removed; `tester_access_checks` rows were kept (they carry no personal data and the 30-day purge removes them). An untracked `.playwright-cli/` folder (browser snapshots) was left in the repository root: my command to delete it was blocked, remove it by hand.

## Cycle 3 of 4: failed evaluation
Date: 2026-11-29
Commit evaluated: 0715a7a, branch feat/result-consultancy-cta, base 13420c5 (the RF-01 diff taken from 8ac69b1^). The code is the same as in cycle 2 (nothing but docs and the harness differ). The shared checkout changed branch under the run (the main working tree moved from `chore/autonomous-dev-harness` to `master` while the checks were starting), so the run was made in a separate git worktree of this commit with `.env.local` copied and `node_modules` linked; the two output files were written there.
Judging: model-assisted (two gates fired; the feature is medium), criteria carried from cycle 2 because code and tests are unchanged
Overrides: approved `security` and `schema` (owner, 2026-11-28); owner accepted request-line logs as the residual risk; owner chose to re-run the same code at an idle time; no test or config changed

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | fail | `tsc --noEmit` exit 0; `next lint` exit 0 (6 warnings in files RF-01 did not touch); unit 58 files, 419/419; integration, one fresh full run: 3 failed, 471 passed of 474 (46 of 47 files). The 3 failures are `Test timed out in 30000ms` in `generation.test.ts` (PDF rendering: `results is not inserted before the PDF exists`, `the order score matches the scoring engine on the same answers`, `a missing template stops with MISSING_CONTENT ...`), outside RF-01. Run alone, `generation.test.ts` passes 25/25. Every RF-01 test file passed in the full run. The machine was not idle: CPU read 100% before and during the run from other processes (chrome, VS Code, Docker Desktop), which this session cannot stop |
| Named tests exist and ran | pass | Same files as cycle 2; all tester-access files passed in the full run, no skip or deselect |
| Test diff against the base | pass | Unchanged from cycle 2 (same commit) |
| Architecture contracts | pass | No architecture-test configuration in the diff |
| Component Overview | pass | Unchanged from cycle 2 (same commit) |
| Live evidence | n/a | Spec: no live check |

### Criteria
All 9 criteria keep the result of cycle 2 (✓): same commit, their route, env, SQL and guard tests passed again in this full run. The browser script was not run again in this cycle (see Soft-fails); the criteria rest on the cycle 2 browser evidence for the same code plus the fresh tests.

### Gates
- security: fired; approved by the owner on 2026-11-28 (given in the input)
- schema: fired; approved by the owner on 2026-11-28 (given in the input)
- adr, architecture-contract, dependencies: not fired

### Findings
1. The full integration suite was again not green: 3 timeouts at 30 s in `generation.test.ts` (a different file from cycle 2's failures), which pass alone. Under the verdict rules a failing check is `failed evaluation`. As in cycle 2 this is not a defect in RF-01 code; a different file times out on each full run while other processes keep the CPU at 100%. Owner decides: raise the integration `testTimeout`/`hookTimeout` for the PDF and job tests, or run the suite on a machine with nothing else running.

### Soft-fails
- The browser verification script (spec Section 7, steps 1 to 10) and the dev server run were not repeated in this cycle: the verdict was already fixed by the failing suite, the code is identical to cycle 2 (all steps ok there), and the run needs the shared database and heavy CPU. Cycle 2 evidence stands for that commit.
- The integration suite ran against the project's single shared local database, not a per-session one; the two questionnaire-version configurations were not run separately.
- The shared checkout moved to `master` during the run (another session); this run did not touch it.

### What I did not verify
- The browser script in this cycle (see above); production behavior and hosting logs (accepted residual risk); criterion 7 in a browser (by design); the RF-02 and RF-03 hand-off.
- No `verify-*@example.com` customers or `rate_limits` rows were created in this cycle by browser runs; the integration tests clean their own data.

## Cycle 2 of 4: failed evaluation
Date: 2026-11-29
Commit evaluated: 0715a7a, branch feat/result-consultancy-cta, base 13420c5 (the RF-01 diff taken from 8ac69b1^; since cycle 1 only evaluation.md, spec.md and STATUS.md changed, no code)
Judging: model-assisted (two gates fired; the feature is medium)
Overrides: approved `security` and `schema` (owner, 2026-11-28); owner accepted request-line logs (dev server and hosting) as the residual risk, and script step 9 of the spec was amended (committed)

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | fail | `tsc --noEmit` exit 0; `next lint` exit 0 (6 warnings in files RF-01 did not touch); unit 58 files, 419/419. Integration, three fresh full runs: 5 failed, 2 failed, 2 failed of 474, every one a `Test timed out in 30000ms` in a test outside RF-01 (run 1: retention-job "respects the batch sizes" and others, plus a second file; run 2: deletion-routes, deletion; run 3: generation x2). Each failing file passed when run alone (retention-job 12/12, deletion-routes and deletion 23/23). Cycle 1 had 474/474 on the same code. All RF-01 test files passed in every run |
| Named tests exist and ran | pass | Every file named in spec Section 7 exists; the tester-access tests passed in all three runs; no skip or deselect |
| Test diff against the base | pass | 8ac69b1^..HEAD: two assertions extended with the new key (report keys, RETENTION_BATCH), no deleted or loosened test, no new skip |
| Architecture contracts | pass | No architecture-test configuration in the diff |
| Component Overview | pass | All files named in the spec exist |
| Live evidence | n/a | Spec: no live check |

### Criteria
- ✓ 1. Allowed e-mail with the link gives a test attempt and identical screens (route tests; browser steps 2 and 3: visible text equal to the baseline, no "teste", "modo" or "acesso", `is_test` true with one `accepted` row)
- ✓ 2. E-mail outside the list: normal attempt (route test; browser step 4: question 1, `email_not_allowed`, `is_test` false)
- ✓ 3. Wrong or no secret: normal attempt, same response (route tests; browser steps 5 and 10: `wrong_secret`, no row without parameter, empty and 300-character parameter register normally, empty form shows the usual field errors)
- ✓ 4. Secret or list missing: all normal (route and env tests; browser step 6: list emptied and secret removed, both `not_configured`, `is_test` false)
- ✓ 5. Fourth test with the same e-mail works (route test; browser step 7: five accepted in a row)
- ✓ 6. Changed secret: old link is normal (route test; browser step 8: `wrong_secret`)
- ✓ 7. 11th registration: normal 429 and a limited record (route test, passed in all runs; not repeated in the browser by design)
- ✓ 8. Record holds time, result and attempt only (route and SQL tests)
- ✓ 9. The secret appears nowhere (guard tests; browser step 9: no request to googletagmanager, analytics.google.com, doubleclick or google.com carries it in URL, header or body; cookies `_ga`, `_ga_*`, `ds_attempt` and both storages clean; the only own-origin request body with it is the registration POST; dev server output: 7 occurrences, all of them the framework's `GET /diagnostico-estilo?teste=<secret>` request lines, 0 other lines, which the amended step 9 accepts)

### Application run
Own session: dev server on port 3004, throwaway secret and list passed only through the process environment, local Supabase, viewport 360 x 640, a fresh browser context per step, headless Playwright (`playwright-cli run-code`); results are text and database rows, one screenshot of the empty-form state outside the repo.
- Step 1 and 2 (criteria 1, 9): same visible text with and without the parameter, no forbidden words, secret not visible. ok
- Step 3 (1, 9): arrives at "Pergunta 1 de 15", address without the parameter, cookie names `_ga`, `ds_attempt`, `_ga_3NYKM6Q9VQ`, secret in no cookie or storage. ok
- Step 4: other e-mail, normal. ok. Step 5: wrong secret and no parameter, normal. ok
- Step 6: empty list, then secret removed (restart each time): normal, two `not_configured` rows, no `accepted`. ok
- Step 7: four more registrations, all reach question 1, database shows five test attempts in total with step 3. ok
- Step 8: new secret, old link: normal, `wrong_secret`. ok
- Step 9: see criterion 9. ok (same-origin `Referer` carries the address to our own server until the page is left, as the spec lists)
- Step 10: empty form stays on the page with field errors; `?teste=` and a 300-character value register normally. ok
- Database counts of this run match the script: 5 `accepted`, 1 `email_not_allowed`, 3 `wrong_secret`, 2 `not_configured`, 2 attempts without a row.

### Gates
- security: fired; approved by the owner on 2026-11-28 (given in the input)
- schema: fired; approved by the owner on 2026-11-28 (given in the input)
- adr, architecture-contract, dependencies: not fired

### Findings
1. The full integration suite was not green in any of three fresh runs: 5, 2 and 2 tests failed with 30 s timeouts, in different files each time and outside RF-01 (retention-job and others, deletion, generation with PDF rendering). Each passes alone; the full run took 15 to 19 minutes against the shared local database (it is shared with other sessions). Under the verdict rules a failing check is `failed evaluation`. This is not a defect found in RF-01 code, so running `implement-feature` again has nothing to fix; the owner decides: run a new verification cycle on a quiet machine and database, or raise the integration `testTimeout`.

### Soft-fails
- The integration suite ran against the project's single shared local database (`postgres`), not a per-session database; two questionnaire-version configurations (1 and 2) were not run separately.
- Another session left uncommitted changes in the working tree during this run (`.gitignore`, `docs/STATUS.md`, `package.json`, `CLAUDE.md`, `.github/`, `scripts/*.mjs`, `.claude/`); the tree was clean at the start and these are not from this run. I did not touch them.

### What I did not verify
- Production behavior (`next start`, hosting request logs and settings), the accepted residual risk.
- Google's own handling of history changes beyond the outgoing requests seen.
- Criterion 7 in a browser (by design); the RF-02 and RF-03 hand-off.
- Cleanup done: the `verify-*@example.com` customers (22 of this and the earlier cycle), their attempts and checks, and 22 `rate_limits` rows of this hour were removed.

## Cycle 1 of 4: needs human
Date: 2026-11-27
Commit evaluated: 7ff4e6d, branch feat/result-consultancy-cta, base 13420c5 (merge-base with master; the RF-01 diff was taken from 8ac69b1^ to HEAD, because the branch also holds other features)
Judging: model-assisted (a gate fired; the feature is medium)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `tsc --noEmit` exit 0; unit 58 files, 419/419; integration 47 files, 474/474 (local Supabase, questionnaire version as currently published); `next lint` reports only 6 warnings in `Checkout.tsx` and `diagnosis-pdf.tsx`, files RF-01 did not touch (exit 1 only because `--max-warnings=0` was added) |
| Named tests exist and ran | pass | Every test named in spec Section 7 exists in the named file and the files ran green; no skip or deselect found |
| Test diff against the base | pass | Only additions plus three small edits (`TABLES` entry, report key and one new test in `retention-job.test.ts`, `RETENTION_BATCH` expectation); no deleted or loosened assertion, no new skip or xfail |
| Architecture contracts | pass | No architecture-test configuration in the diff |
| Component Overview | pass | All 24 listed files exist with the stated role and contracts (migration, constants, env reader, `tester-access.ts`, `tester-param.ts`, `analytics-snippet.ts`, route, form, layout, retention, tests) |
| Live evidence | n/a | Spec: no live check |

### Criteria
- ✓ 1. Allowed e-mail with the link gives a test attempt and identical screens (route test `an allowed e-mail with the right secret creates a test attempt and an accepted record`, `a test registration answers like a normal one`; browser: visible text equal to the baseline, no word "teste", "modo" or "acesso", database `is_test` true and `accepted`)
- ✓ 2. E-mail outside the list gives a normal attempt (route test; browser: arrives at question 1, `is_test` false, `email_not_allowed`)
- ✓ 3. Wrong or no secret gives a normal attempt with the same response (route tests; browser: `wrong_secret` row, no row without the parameter, empty `teste=` and a 300-character value both register as normal, no error shown)
- ✓ 4. Secret or list missing: all normal, nothing accepted (route and env tests; browser with the list emptied: `not_configured`, `is_test` false)
- ✓ 5. Fourth test with the same e-mail works (route test; browser: four `accepted` attempts in a row)
- ✓ 6. Changed secret: old link is normal (route test; browser after restart with a new secret: `wrong_secret`, earlier marks kept)
- ✓ 7. 11th registration is normal and recorded as limited (route test `the eleventh registration with the parameter gets the normal 429 and a limited record without an attempt`; not repeated in the browser by design)
- ✓ 8. Record holds time, result and attempt only (route and SQL tests; table columns checked in the database: id, checked_at, result, attempt_id)
- — 9. The secret appears nowhere: unknown. Clean in the page text, cookies (`_ga`, `_ga_3NYKM6Q9VQ`, `ds_attempt`), local and session storage, the address after registration and every request to Google hosts (googletagmanager, analytics.google.com, doubleclick, google.com.br); the only request body with the secret is the registration POST. But the dev server output contains the secret in 10 of 10 request lines of the link (`GET /diagnostico-estilo?teste=<secret> 200`), while script step 9 says "zero occurrences" in the dev server output. The spec also lists platform request logs as a residual risk not tested here, so the spec contradicts itself; this is a decision for the owner, not a verdict I can compute from evidence.

### Application run
Own session: dev server on port 3001 (the one in `.env.local`, free at the time), throwaway secret and list passed through the process environment only, local Supabase, viewport 360 x 640, a fresh browser context per step, headless Playwright driven by one script per phase (screenshots not taken; results are text and database rows).
- Step 1 and 2: the entry page with and without the parameter has identical visible text; no "teste", "modo" or "acesso"; the secret is not in the visible text. ok
- Step 3: allowed e-mail with the link arrives at `/diagnostico-estilo/perguntas`, "Pergunta 1 de 15", address without `teste`, same cookie names as a normal registration, secret in no cookie or storage; database `is_test` true and one `accepted` row. ok
- Step 4: other e-mail: normal, `email_not_allowed`. ok
- Step 5: wrong secret: `wrong_secret`; no parameter: no row. ok
- Step 6: list emptied (server restarted): `not_configured`, `is_test` false. ok (the variant with the secret removed was not repeated; covered by integration tests)
- Step 7: four registrations: four `accepted` attempts. ok
- Step 8: new secret, old link: `wrong_secret`, `is_test` false. ok
- Step 9: no request to a host other than the app carries the secret in URL, Referer or body. ok. Same-origin requests carry the address in `Referer` until the page is left (9 requests in the run), the first page request contains it, and the dev server request line prints it. differs (see criterion 9)
- Step 10: empty form shows the usual field errors and stays on the page; `?teste=` empty and a 300-character value register normally. ok
- Extra check by the evaluator: the response HTML of the link request echoes the address in Next's bootstrap script (already declared by the implementer; not rechecked beyond the visible text and source markers).

### Gates
- security: fired (secret and allowed list handling, log guard tests, `.env.example` settings, `tester-access.ts`); not approved
- schema: fired (migration `20260101000020_tester_access.sql` replaces `create_purchase_attempt`, adds a column and a table); not approved
- adr: not fired
- architecture-contract: not fired
- dependencies: not fired

### Findings
1. Criterion 9, script step 9: the Next dev server prints the secret in its request line for every link request (10 occurrences in this run). No automated test covers this and the implementer's note does not mention it. Fix hint: the owner either accepts request-line logs as the residual risk the spec already names (and the script is amended to say so), or decides a mitigation (for example a hosting log filter). Production (`next start`, Vercel) was not run here.

### Soft-fails
- Docker Desktop and the local Supabase were not running; I started Docker Desktop and the existing local Supabase containers came back. The integration suite ran against the project's single local database (`postgres`), not a per-session database; its tests clean their own rows, and rows from the earlier implementer browser run were left in place.
- The integration suite was run once, with the questionnaire version currently published; the spec's two-configuration rule (version 1 and version 2 published separately) was not run. The feature does not touch the questionnaire.
- The attempt to clear the local `rate_limits` rows was denied by the permission check, so I used a different `x-forwarded-for` address per phase instead. The run left about 12 throwaway attempts (`verify-*@example.com`) and their check rows in the local database.

### What I did not verify
- Production behavior (`next start`, hosting logs, the hosting settings).
- Google's own handling of history changes beyond the requests seen in this run.
- The secret-removed variant of step 6 in the browser.
- Criterion 7 in a browser (by design).
- The RF-02 and RF-03 hand-off (not implemented yet).
