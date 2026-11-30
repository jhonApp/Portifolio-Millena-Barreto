# Feature status

Central state of the tester access link features (docs/prd/PRD-Tester-Access-Link.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the tester access link PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md` or `docs/quiz-loading/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | none | yes | 3/3 | 9/9 | n/a | success | 2026-11-29, b9c98c0 (cycle 4) |
| RF-02 | Payment-free Test Order | 2 | RF-01 | yes | 3/3 | 9/9 | n/a | implemented | 2026-11-30, 78f6b63 |
| RF-03 | Test Order Isolation and Cleanup | 3 | RF-02 | no | none | none | none | not started | none |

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
Last run: 2026-11-30, commit 78f6b63 (implement-feature; not yet checked by verify-feature; lint, typecheck, `next build` ok, unit 433/433, integration 500/500 with questionnaire version 2 published, browser script steps 1 to 6 ok)
- ✓ 1. Test attempt: "Modo teste: pagamento dispensado" with the loading line, no Pix and no charge (test-order-route.test.ts, test-checkout-view.test.ts, test-order-state.test.ts; browser steps 1 and 2: no QR, no price, no request to the Pix route)
- ✓ 2. The order is approved without a payment and the real generation starts (test-order-route.test.ts, test-order-sql.test.ts; browser steps 2 and 3: order DELIVERED, is_test true, no payment row, result and PDF stored)
- ✓ 3. Same scores, styles and structure as a real order, PDF stored (test-order-generation.test.ts)
- ✓ 4. E-mail to the typed address with the PDF and the subject "[TESTE] ..." (delivery.test.ts, diagnosis-email.test.ts; browser step 4: simulated e-mail file)
- ✓ 5. A normal attempt keeps the Pix and its order stays unpaid (test-order-route.test.ts, checkout-route.test.ts; browser step 5: Pix shown, one PENDING order with one payment)
- ✓ 6. Opening the test route by hand for a normal attempt shows the normal checkout and approves nothing (test-order-route.test.ts, test-order-sql.test.ts; browser step 6: 409 NOT_A_TEST)
- ✓ 7. A repeated approval request approves once and generates once (test-order-route.test.ts, test-order-sql.test.ts; browser step 7 not run)
- ✓ 8. The payment simulation is off and unused (test-order-guard.test.ts, payment-simulation.test.ts)
- ✓ 9. Hand-off RF-01 to RF-02: a test registration gets the test order, any other gets a refusal (test-order-handoff.test.ts)
Soft-fails: browser step 7 (repeat in the same session) and step 8 (error, expired cookie and incomplete states) were not run; the integration suite was not run with questionnaire version 1 published. Gate `schema` (migration 20260101000021) applied to the shared local database with the owner's approval on 2026-11-30.
