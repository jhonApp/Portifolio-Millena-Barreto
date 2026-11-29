# Evaluation: RF-01 Tester Access Link and Allowed E-mails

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
