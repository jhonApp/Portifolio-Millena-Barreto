# Evaluation: RF-03 Test Order Isolation and Cleanup

## Cycle 4 of 4: success
Date: 2026-12-11
Commit evaluated: 33628db, branch feat/tester-access-rf-03, base 56c942d (no code change since cycle 3; only the two docs files of cycle 3 were uncommitted at the start)
Judging: model-assisted
Overrides: owner input of this run, quoted: "Aprovar uma execução real da tela do Pix." and "pode ler a chave do AbacatePay no .env.local". Used only for the one development-mode Pix run of script step 6. No other provider was called (Resend stayed simulated: `ENABLE_EMAIL_SIMULATION=true`). No key was printed.

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite | pass | typecheck exit 0; lint exit 0, 6 known warnings, none new; unit 448/448 (63 files); integration 540/540 (55 files) with questionnaire version 2 published; integration 540/540 with version 1 published (`npm run quiz:publish -- 1`), then version 2 restored (`published version 2, archived version 1`) |
| Named tests exist and ran | pass | unchanged test files, all in the green runs |
| Test diff against the base | pass | as cycles 1 to 3 |
| Architecture contracts | pass | not touched |
| Component Overview | pass | as cycle 1 |
| Live evidence | n/a | no live check in the spec |

### Criteria
- ✓ 1 to 9: tests green under both questionnaire versions; browser evidence of cycle 3 (same commit) for 1, 2, 3, 4, 6, 7, 8; criterion 4 is now also proven by the real Pix run below.

### Application run
Dev server on port 3109 (own port, own process), throwaway TESTER_ACCESS_SECRET, TESTER_ACCESS_EMAILS and CRON_SECRET as process environment; the AbacatePay development key came from `.env.local` loaded by the server (never printed). playwright-cli, viewport 360 x 640, clean profile.
- Step 6 (this cycle): link with the secret, non-listed e-mail, full quiz of 15 questions, "Concluir", "RECEBER MEU DIAGNÓSTICO", Pix screen reached ("Pague com Pix", QR code, "Copiar código Pix"); the attempt had `is_test = false`, one `orders` row, one `payments` row (abacatepay). AbacatePay development mode then confirmed the payment by itself, the app's payment check moved the order to `DELIVERED` and the e-mail delivery was recorded as sent by the simulated provider; the result page opened. I moved the attempt's `created_at` back 100 h (not `expires_at`) and called the retention route twice: both 200, `testDataPurged` all zeros, `unpaidAttemptsPurged` 0; customer, attempt, order (`DELIVERED`, `is_test` false) and payment (`PAID`) unchanged (ok). The order being paid is a stronger case than the script's unpaid one; the unpaid case stays covered by the integration test `a real attempt older than 72 hours is not touched by the test cleanup`.
- Step 7 repeated: no secret 401, wrong secret 401, right secret twice 200 with zeros the second time (ok).
- Steps 1 to 5: not repeated in this cycle (no code change since cycle 3, where they passed on this commit).
- Browser console: only `ERR_NAME_NOT_RESOLVED` for analytics.google.com (no network to Google here), nothing from the app.
- Cleanup: the customer, attempt, answers, consent record, order, payment, result, result token, delivery and the PDF in the `diagnostics` bucket created by this run were deleted by id; no customer with that e-mail is left. Dev server (PID 6644) stopped, port 3109 free, browser closed, throwaway files removed. `rate_limits` keys of the run expire on their own. Questionnaire version 2 is published.

### Gates
- schema, security, adr: fired; hashes recomputed now (43f2b032..., 86c6ed92..., 13f43960...) equal those in the feature's gate approval record, run 2; schema and security rest on the owner lines quoted there (2026-11-30), adr on rule adr-added. Approved.
- architecture-contract, dependencies: not fired.

### Findings
- None.

### Soft-fails
- None. The Pix screen and "Pix order unchanged" of script step 6, open in cycle 3, are closed here.

### What I did not verify
- The Resend provider (simulated by design) and the first production run of the cleanup.
- The webhook path of AbacatePay (the payment was confirmed by the app's own payment check in development mode).
- The leftover fixture versions and draft 133245 in the shared database (cycle 1 finding 2) were not touched.

## Cycle 3 of 4: needs human
Date: 2026-12-11
Commit evaluated: 33628db, branch feat/tester-access-rf-03, base 56c942d (no code change since cycle 2; the two docs files of cycle 2 were still uncommitted at the start, nothing else)
Judging: model-assisted
Overrides: input said `approved: soft-fails integration-v1, browser-steps`. It is not a gate id, so it cannot waive a soft-fail under Step 7 (immutable core); ignored for the verdict. I used it as the go-ahead to run the two skipped checks instead.

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite | pass | typecheck exit 0; lint exit 0, only the 6 known warnings (4 alt-text, 2 Checkout.tsx exhaustive-deps), none new; unit 448/448 (63 files); integration 540/540 (55 files) with questionnaire version 2 published; integration 540/540 (55 files) with version 1 published (`npm run quiz:publish -- 1`), then version 2 restored and confirmed |
| Named tests exist and ran | pass | unchanged files, all in the green runs |
| Test diff against the base | pass | as cycles 1 and 2 |
| Architecture contracts | pass | not touched |
| Component Overview | pass | as cycle 1 |
| Live evidence | n/a | no live check in the spec |

### Criteria
- ✓ 1 to 9: tests green under both questionnaire versions; the browser results below back 1, 2, 3, 4, 6, 7, 8.

### Application run
Dev server on port 3108 with throwaway TESTER_ACCESS_SECRET, TESTER_ACCESS_EMAILS and CRON_SECRET as process environment (never printed). playwright-cli, viewport 360 x 640, clean profile. Screenshots in the session scratchpad (step2-result.png, step4-expired.png).
- Step 1/2: allowed e-mail, full quiz (15 questions, chapters, duel), result page reached (ok). The `quiz:compare` baseline taken before was lost (my capture was truncated), so I compared differently: the figures after step 2 equal the figures after the test data was purged, `attempt_version_outcomes` has 0 rows for the test attempt, `sales_orders` has 0 rows for its order, `is_test = true` (ok, with that substitution).
- Step 3: attempt aged 73 h, retention route 200 with `testDataPurged` attempts 1, orders 1, customers 1, pdfs 1, failures 0, no identifier; no customer or attempt left (ok).
- Step 4: result-1 shows "Este link expirou ou não é válido. Peça um novo link.", button "PEDIR NOVO LINK", scrollWidth 360 = clientWidth 360, the button goes to /diagnostico-estilo/resultado (ok).
- Step 5: second test attempt aged 71 h: retention gives zeros and the result page still shows the diagnosis; aged 73 h: purged, the result link shows the expired message (ok).
- Step 6 (partial): registration with a non-listed e-mail and the link secret created a real attempt (`is_test` false); aged 100 h; retention run twice: `testDataPurged` zeros, `unpaidAttemptsPurged` 0, customer and attempt unchanged (ok). I did not finish the quiz or reach the Pix screen: that creates a Pix order at AbacatePay, which project rules reserve for the owner. "Pix order unchanged" was not run in a browser.
- Step 7: no secret 401, wrong secret 401, right secret 200; second run zeros (ok).
- My own leftover rows (the non-listed customer and attempt) were removed; the test rows were removed by the cleanup under test. Questionnaire version 2 is published again.

### Gates
- schema, security, adr: fired; same diff as cycle 2 (no code change), approved in the feature's gate approval record, run 2 (schema and security by the owner lines with matching hashes, adr by rule adr-added). Approved.
- architecture-contract, dependencies: not fired.

### Findings
- None.

### Soft-fails (block success)
- Browser script step 6, Pix screen and "Pix order unchanged": not run, to avoid a call to AbacatePay (needs the owner's approval of a live run with a development-mode key). The same rule is proven by the green integration tests `a test attempt that owns a paid order is kept whole` and `a real attempt older than 72 hours is not touched by the test cleanup`. The step 1 baseline was replaced as described above.
- The cycle 2 soft-fails (integration with version 1; browser steps 1, 2, 3, 5, 7) are closed in this cycle.

### Needs from the owner
This skill cannot count an owner's acceptance of a soft-fail. Either approve a Pix screen run with a development-mode AbacatePay key and run verify-feature again, or accept the integration proof of that single sub-step and set the status by hand.

### What I did not verify
- Real provider behavior; the first production run of the cleanup.
- The leftover fixture versions and draft 133245 in the shared database (cycle 1 finding 2) were not touched.

## Cycle 2 of 4: needs human
Date: 2026-12-11
Commit evaluated: 33628db, branch feat/tester-access-rf-03, base 56c942d (only docs changed since cycle 1's 3c5fbc6)
Judging: model-assisted
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite | pass | typecheck exit 0; lint only the 6 known warnings, none new; unit 448/448 (63 files); integration 540/540 (55 files) in one isolated run, questionnaire version 2 published |
| Named tests exist and ran | pass | as in cycle 1; no change to test files since |
| Test diff against the base | pass | no deleted test, no skip added |
| Architecture contracts | pass | not touched |
| Component Overview | pass | as in cycle 1 (extra SQL function `test_data_due_attempts` noted) |
| Live evidence | n/a | no live check in the spec |

### Criteria
- ✓ 1 to 6, 8, 9: unchanged from cycle 1, tests re-run fresh and green (test-isolation-counts, attempt-version-outcomes, test-isolation-sql, sales-views-guard, test-cleanup, retention-job, test-data-cleanup, test-isolation-handoff)
- ✓ 7. Expired link message: the integration test (`the result link of a deleted test order is invalid`) proves the deleted order's token gives `invalid`; in this cycle the page was opened in a browser at 360 x 640 for an invalid token and shows the heading "Este link expirou ou não é válido. Peça um novo link." and the link "Pedir novo link" pointing to /diagnostico-estilo/resultado. Together the two settle the criterion. The end-to-end chain (a real deleted order's own link) was not walked in one browser run.

### Application run
Dev server on port 3107 with throwaway TESTER_ACCESS_SECRET, TESTER_ACCESS_EMAILS and CRON_SECRET passed as process environment (never printed).
- Script step 4 (partial): invalid-token result page, message and button seen (ok). Scroll check and button navigation not captured (the first page load timed out once on cold compile; the page was seen on the reload).
- Script step 7: retention route without secret 401, with a wrong secret 401, with the cron secret 200 and `testDataPurged` of five zero counts, no identifier in the answer (ok). The second-run-zeros half is shown by the single zero answer and by the integration test `a second run changes nothing`.
- Script steps 1, 2, 3, 5, 6 (quiz:compare before/after, a full tester registration and quiz, moving created_at, 71 h / 73 h boundary, real attempt kept) were not run in a browser in this cycle.

### Gates
- schema, security, adr: fired; the three diff hashes recomputed now (43f2b032..., 86c6ed92..., 13f43960...) equal the ones in gate-approval.md run 2; schema and security rest on the owner lines quoted there, adr on rule adr-added. Approved.
- architecture-contract, dependencies: not fired.

### Findings
- None new. The cycle 1 flake in `answers-route.test.ts` did not recur.

### Soft-fails (block success)
- The integration suite was not re-run with questionnaire version 1 published (project rule: both versions). Doing it means changing the published version of the shared database; I did not.
- Browser script steps 1, 2, 3, 5 and 6 not run (full quiz and Pix flow on the shared database). The criteria they cover are proven by integration tests that call the real routes and handlers.

### Needs from the owner
Either accept these two soft-fails, or ask for a run with version 1 published and the full browser script, then run verify-feature again.

### What I did not verify
- Real provider behavior (no live check); the first production run of the cleanup.
- The leftover fixture versions and draft 133245 in the shared database (cycle 1 finding 2) were not touched.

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
