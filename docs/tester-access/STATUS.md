# Feature status

Central state of the tester access link features (docs/prd/PRD-Tester-Access-Link.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the tester access link PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md` or `docs/quiz-loading/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | none | yes | 3/3 | 9/9 | n/a | success | 2026-11-29, b9c98c0 (cycle 4) |
| RF-02 | Payment-free Test Order | 2 | RF-01 | yes | 3/3 | 9/9 | n/a | success | 2026-11-30, 5c6f9ce (cycle 3) |
| RF-03 | Test Order Isolation and Cleanup | 3 | RF-02 | yes | 3/3 | 9/9 | n/a | success | 2026-12-11, 33628db (cycle 4) |

## Criteria

### RF-01. Tester Access Link and Allowed E-mails
Last run: 2026-11-29, commit b9c98c0 (verify-feature, cycle 4 of 4: success; lint, typecheck, unit 419/419, integration 474/474 with questionnaire version 2 published and again with version 1 published, browser script steps 1 to 10 ok, all 9 criteria ✓; the two points left open by the first pass were decided by the owner on 2026-11-29, see evaluation.md)
- ✓ 1. Allowed e-mail with the link: test attempt, identical screens (tester-access-route.test.ts; browser steps 2 and 3: same visible text, is_test true + accepted)
- ✓ 2. E-mail outside the list: normal attempt, no sign (tester-access-route.test.ts; browser step 4: email_not_allowed, is_test false)
- ✓ 3. Wrong or no secret: normal attempt, same response (tester-access-route.test.ts; browser steps 5 and 10: wrong_secret, no record without parameter, empty and 300-character parameters register normally)
- ✓ 4. Secret or list missing: all normal, nothing accepted (tester-access-route.test.ts, tester-access-env.test.ts; browser step 6: not_configured)
- ✓ 5. Fourth test with the same e-mail works (tester-access-route.test.ts; browser step 7: 4 accepted in a row)
- ✓ 6. Changed secret: old link is normal (tester-access-route.test.ts; browser step 8: wrong_secret, earlier marks kept)
- ✓ 7. 11th registration: normal 429 and a limited record (tester-access-route.test.ts; not repeated in the browser by design)
- ✓ 8. Record has time, result and attempt only (tester-access-route.test.ts, tester-access-sql.test.ts)
- ✓ 9. Secret appears nowhere (tester-secret-guard.test.ts; browser step 9: no request to another host carries it, cookies and storage clean; the only dev-server occurrences are framework request lines, accepted by the owner)
Gates: `security` and `schema` fired, approved by the owner on 2026-11-28.
Owner decisions of 2026-11-29: the secret in the response HTML (Next's bootstrap echo of the address) is an accepted residual risk and spec script step 2 was amended; the integration suite was also run with questionnaire version 1 published (the shared database holds version 2, restored afterwards).
The integration timeouts of cycles 2 and 3 did not recur on a quieter machine.
Implementer notes kept from the previous run:
Deviations from the spec (spec not edited):
- The browser run found two leaks to Google Analytics that no automated test covered: the GA4 `form_start` event sends the page address as `form_destination`, and the history-change `page_view` sends the dirty address as `dr`. Fixes: the form has an explicit clean `action`, and a tester registration leaves with a full page load (`window.location.assign`) instead of `replaceState` plus `router.push`. A normal registration is unchanged.
- The secret does appear once in the response HTML of the link request itself, inside Next's own bootstrap script (`urlParts`, the requested address echoed back, `Cache-Control: no-store`). It is not rendered content and is not in any later request; it cannot be removed without changing how the link works.
- The registration POST and the page assets still carry the full address in the same-origin `Referer` header to our own server until the page is left (residual risk already listed in the spec).
- The database types were first edited by hand and then regenerated with `npm run db:types` after the migration was applied to the local Supabase (with the owner's approval).

### RF-02. Payment-free Test Order
Last run: 2026-11-30, commit 5c6f9ce (verify-feature, cycle 3 of 4: success; typecheck, lint, unit 433/433, integration 502/502 with questionnaire version 2 published and again with version 1 published, browser script steps 1 to 8 ok, all 9 criteria ✓, gates approved through gate-approval.md run 5)
- ✓ 1. Test screen instead of the Pix (browser step 2; test-order-route.test.ts, test-checkout-view.test.ts, page-decision tests in test-order-handoff.test.ts)
- ✓ 2. Order approved without a payment, real generation starts (test-order-route.test.ts, test-order-sql.test.ts; browser steps 2 and 3)
- ✓ 3. Same scores, styles, structure and PDF as a real order (test-order-generation.test.ts; browser step 3)
- ✓ 4. E-mail with the PDF and the "[TESTE] " subject (delivery.test.ts, diagnosis-email.test.ts; browser step 4)
- ✓ 5. Normal attempt keeps the Pix (browser step 5: price and Pix checkout, is_test false, one payments row)
- ✓ 6. Test route by hand on a normal attempt: 409 NOT_A_TEST, no order (browser step 6; route and SQL tests)
- ✓ 7. Repeated request approves once and generates once (browser step 7; route and SQL tests)
- ✓ 8. Payment simulation off and unused (test-order-guard.test.ts, payment-simulation.test.ts)
- ✓ 9. Hand-off RF-01 to RF-02 (test-order-handoff.test.ts; browser: link with secret and allowed e-mail gives the test screen)
Gates: `schema` and `security` approved by the owner (owner-approvals file, 2026-11-30) and `adr` by rule `adr-added`, all recorded in `gate-approval.md` run 5 with diff hashes that match. No soft-fail. Not verified: real Resend and AbacatePay (live checks pending the owner), RF-03 counts and cleanup.

### RF-03. Test Order Isolation and Cleanup
Last run: 2026-12-11, commit 33628db (verify-feature, cycle 4 of 4: success; typecheck clean, lint no new warnings, unit 448/448, integration 540/540 with version 1 and with version 2 published, gates approved with matching hashes; all 9 criteria ok; browser script run, step 6 done with a real development-mode Pix order; no soft-fail, see evaluation.md)
- ✓ 1. Version comparison counts only the real attempt (test-isolation-counts.test.ts, attempt-version-outcomes.test.ts, test-isolation-sql.test.ts; browser step 2: figures unchanged, test attempt not in the view)
- ✓ 2. Test order counts 0 orders and R$ 0,00 (test-isolation-counts.test.ts, test-isolation-sql.test.ts, sales-views-guard.test.ts)
- ✓ 3. Attempt, customer, answers, order, diagnosis, PDF, tokens and deliveries deleted after 72 h (test-cleanup.test.ts, test-isolation-sql.test.ts; browser step 3)
- ✓ 4. Real attempt not deleted, nor a test attempt with a paid order (test-cleanup.test.ts, test-isolation-sql.test.ts; browser step 6)
- ✓ 5. Customer with a test and a real attempt keeps the customer and the real attempt (test-cleanup.test.ts, test-isolation-sql.test.ts; integration only, the product cannot produce it)
- ✓ 6. 71 hours is not deleted, 73 hours is (test-cleanup.test.ts; browser step 5)
- ✓ 7. Deleted order's result link shows the expired message (test-cleanup.test.ts gives invalid for the deleted token; browser step 4: message and button seen on the invalid-token page)
- ✓ 8. Counts recorded without content (test-cleanup.test.ts, retention-job.test.ts, test-data-cleanup.test.ts; browser steps 3 and 7)
- ✓ 9. Hand-off RF-02 to RF-03 (test-isolation-handoff.test.ts: real RF-01 and RF-02 routes, a real order beside it)
Gates expected for `gate-approver`: `schema` (the migration replaces an existing view; applied to the shared database with the owner's approval of 2026-11-30), `security` (functions that delete data, revoked privileges) and `adr` (ADR 0002 written).
Deviations from the spec (spec not edited): a third SQL function `test_data_due_attempts` holds the selection rules for both the plan and the purge (the spec described the conditions written twice); `runRetention` takes an optional `testData` dependency so a test can make the PDF removal fail; the module records automation errors through a guard because `recordAutomationError` throws when the insert rejects. Not run by the implementer: real Resend and AbacatePay (not used by this feature). Left as found: a questionnaire version 133245 fixture row in the shared database is counted by `quiz:compare` (not created by this run).
