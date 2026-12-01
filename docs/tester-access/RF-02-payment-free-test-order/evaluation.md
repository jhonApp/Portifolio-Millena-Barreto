# Evaluation: RF-02 Payment-free Test Order

## Cycle 3 of 4: success
Date: 2026-11-30
Commit evaluated: 5c6f9ce, branch feat/tester-access-rf02, base 112c4ee
Judging: model-assisted (a gate fired and the feature is medium)
Overrides: none. No `approved:` input was given to this run; the gates are approved through `gate-approval.md` (run 5 of the gate-approver).

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` exit 0 (4 known react-pdf alt-text warnings and 2 `exhaustive-deps` warnings in `Checkout.tsx`, a file this feature does not touch); `npm test` 433/433 (61 files); `npm run test:integration` 502/502 (51 files) with questionnaire version 2 published, and again 502/502 with version 1 published (`npm run quiz:publish -- 1`, then `-- 2`; the database was left with version 2 published, version 1 archived) |
| Named tests exist and ran | pass | The named tests checked by name in `tests/` (11 of the spec's Section 7, one match each); all files ran in the two suites, none skipped |
| Test diff against the base | pass | `base..HEAD` adds tests; the only removed test line is an import replaced in `delivery.test.ts`; no deleted test file, no new skip, todo or xfail |
| Architecture contracts | pass | No architecture test configuration changed |
| Component Overview | pass | Every file of the overview is in the `base..HEAD` diff; no non-documentation file changed since cycle 2 (`afd336c..HEAD` touches only `.gitignore`, `CLAUDE.md`, docs and evidence) |
| Live evidence | n/a | The spec declares no live check |

### Criteria
- ✓ 1. Test attempt sees "Modo teste: pagamento dispensado" with the loading line, no Pix, no charge (browser step 2: title shown, no price, no QR code, no Pix; `test-order-route.test.ts`, `test-checkout-view.test.ts`, `test-order-handoff.test.ts`)
- ✓ 2. Order approved without a payment, real generation starts (browser: order `is_test` true, 0 `payments` rows, DELIVERED; `test-order-route.test.ts`, `test-order-sql.test.ts`)
- ✓ 3. Same scores, styles, structure and PDF as a real order (`test-order-generation.test.ts`; browser: result page with predominant and second style, simulated PDF written)
- ✓ 4. E-mail with the PDF and the "[TESTE] " subject (`delivery.test.ts`, `diagnosis-email.test.ts`; browser: simulated e-mail "Assunto: [TESTE] Seu diagnóstico de estilo chegou!", to the typed address, `<title>` unchanged, PDF file written)
- ✓ 5. A normal attempt keeps the Pix (browser step 5: "Pague com Pix", QR code, "Copiar código Pix", "Já paguei", price shown; DB: order PENDING, `is_test` false, one `payments` row; this time the order stayed PENDING because the simulated payment was set to 3600 s)
- ✓ 6. Test route by hand on a normal attempt (browser step 6: checkout shows the Pix, console POST gives 409 `NOT_A_TEST`, order still PENDING, none approved)
- ✓ 7. Repeated request approves once and generates once (browser step 7: back, tap again, two reloads give the result each time with no error; DB: one order, one result, one delivery SENT, one e-mail file)
- ✓ 8. Payment simulation off and unused (`test-order-guard.test.ts`, `payment-simulation.test.ts`, `no-hardcoded-secrets.test.ts`)
- ✓ 9. Hand-off RF-01 to RF-02 (`test-order-handoff.test.ts` through the real registration route; browser: link with the secret and the allowed e-mail gives the test screen, another e-mail gives the Pix)

### Application run
Dev server on port 3011 (this session), throwaway tester secret and allowed e-mail, payment and e-mail simulation passed as process environment variables; viewport 360 x 640; `.env.local` never read by this evaluation (the app and the check scripts load it themselves). Data created by the run (5 customers with `rf02v@example.com` addresses) and the simulated e-mail files were deleted afterwards; the server was stopped.
- Step 1: ok (registration with the secret and the allowed address, 15 answers, completion page "15 de 15 perguntas respondidas" with the button, no mention of a test)
- Step 2: ok (screen "Modo teste: pagamento dispensado", no Pix, price or QR; order `is_test` true, no `payments` row; the screen stayed longer than 2 s only because the route compiled on first use, 9.5 s, see the dev log)
- Step 3: ok (the result page came by itself; order DELIVERED, one result, one delivery SENT)
- Step 4: ok (see criterion 4)
- Step 5: ok (see criterion 5)
- Step 6: ok (see criterion 6)
- Step 7: ok (see criterion 7). Note: `result_tokens` went from 2 to 5 rows for the order after the repeated visits, because the existing `/result/link` route mints a token per visit; it is not changed by this feature and applies to real orders as well. One order, one result, one e-mail hold.
- Step 8: ok (blocked test route gives "Algo deu errado" and one "Tentar novamente"; after unblocking, the retry reaches the result; cookies cleared during the test screen end at `/diagnostico-estilo?sessao=expirada` with "Sua sessão expirou."; checkout with fewer than 15 answers goes to `/perguntas?aviso=incompleto`; `scrollWidth` 360 at 360 px)

### Gates
Source: `gate-approval.md`, run 5 (gate-approver, commit 5c6f9ce, base 112c4ee). Hashes recomputed here with `git diff 112c4ee..HEAD -- <recorded paths> | sha256sum`:
- schema: fired; hash `73a5f440...2eaa67` equals the record; row `approved by the owner` (owner-approvals file, 2026-11-30)
- security: fired; hash `d87fb968...1aa93` equals the record; row `approved by the owner` (owner-approvals file, 2026-11-30)
- adr: fired; hash `3d679bd2...eaab23` equals the record; row `approved` under rule `adr-added`
- architecture-contract: not fired
- dependencies: not fired

### Findings
1. Approval claim without a gate-approval record: `evaluation.md` (cycle 2 text, "approved by the owner" lines) and `docs/tester-access/STATUS.md` (RF-02 gates line) say the gates were approved by the owner. They were not used here. The gates are approved only through the matching `gate-approval.md` rows above.
2. `gate-approval.md` is untracked. It is the only uncommitted file and the skill allows it, but a fresh clone will not hold the approval record; commit it with the evaluation if it must travel with the branch.
3. `CLAUDE.md` is in the `base..HEAD` diff (the `security` bullet wording, commit 3955529). Not a gate path and not judged here.

### Soft-fails
- None. The integration suite ran with both questionnaire versions and the browser script ran in full this cycle. Integration tests and the browser run used the shared `postgres` database; no other session was running tests that this session could see.

### What I did not verify
- The real Resend acceptance of the "[TESTE]" subject (RF-08 live check, owner's approval pending) and real AbacatePay.
- The exclusion of test orders from counts and the 72-hour cleanup (RF-03).
- The origin of `forbid_is_test_change()` listed in the sandbox evidence (the gate-approver assumed migration 20; the tests pass either way).
- The test screen on a real phone.

## Cycle 2 of 4: needs human
Date: 2026-11-30
Commit evaluated: afd336c, branch feat/tester-access-rf02, base 112c4ee
Judging: model-assisted (a gate fired and the feature is medium)
Overrides: owner input "approved: schema, security" (written 2026-11-30: "aprovo schema e security"); owner input "approved: adr" (written 2026-11-30: "aprovo o gate adr também")

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` exit 0 (4 known react-pdf alt-text warnings plus 2 `exhaustive-deps` warnings in `Checkout.tsx`, a file this feature does not touch); `npm test` 433/433 (61 files); `npm run test:integration` 502/502 (51 files) with questionnaire version 2 published |
| Named tests exist and ran | pass | All tests named in spec Section 7 exist and ran in the two suites; the page decision is now covered by `resolveCheckoutScreen` tests in `test-order-handoff.test.ts` |
| Test diff against the base | pass | `base..HEAD` only adds tests (plus one import line in `delivery.test.ts` and a 4-line change in `test-order-guard.test.ts` made after cycle 1, to follow the new `lib` code); no deleted test, no new skip, xfail or todo |
| Architecture contracts | pass | No architecture test configuration changed |
| Component Overview | pass | Every file of the overview exists; contracts match |
| Live evidence | n/a | The spec declares no live check |

### Criteria
- ✓ 1. Test attempt sees "Modo teste: pagamento dispensado" with the loading line, no Pix, no charge (browser step 2: the screen shows the title and then "Estamos preparando seu diagnóstico…", no price, no QR code, no Pix; `test-order-route.test.ts`, `test-checkout-view.test.ts`, `test-order-handoff.test.ts` page-decision tests; screenshots /tmp/rf02/s1.png and s2.png)
- ✓ 2. Order approved without a payment, real generation starts (`test-order-route.test.ts`, `test-order-sql.test.ts`; browser step 2/3: order `is_test` true, 0 `payments` rows, status DELIVERED)
- ✓ 3. Same scores, styles, structure and PDF as a real order (`test-order-generation.test.ts`; browser step 3: result page with predominant and second style and the PDF button)
- ✓ 4. E-mail with the PDF and the "[TESTE] " subject (`delivery.test.ts`, `diagnosis-email.test.ts`; browser step 4: simulated e-mail subject "[TESTE] Seu diagnóstico de estilo chegou!", to the typed address, PDF file written)
- ✓ 5. A normal attempt keeps the Pix (browser step 5: checkout with "R$ 9,90 - pagamento único via Pix"; DB: order `is_test` false and one `payments` row; route tests)
- ✓ 6. Test route by hand on a normal attempt (browser step 6: checkout shows the normal screen, console POST gives 409 `NOT_A_TEST`, no new order; `test-order-route.test.ts`, `test-order-sql.test.ts`)
- ✓ 7. Repeated request approves once and generates once (browser step 7: Back, tap again and two reloads give the result each time; DB: one order, one result, one e-mail file; `test-order-route.test.ts`, `test-order-sql.test.ts`)
- ✓ 8. Payment simulation off and unused (`test-order-guard.test.ts`, `payment-simulation.test.ts`, `no-hardcoded-secrets.test.ts`)
- ✓ 9. Hand-off RF-01 to RF-02 (`test-order-handoff.test.ts` through the real registration route; browser: link with the secret and the allowed e-mail gives the test screen, another e-mail gives the Pix)

### Application run
Dev server on port 3010 (this session), throwaway tester secret and allowed e-mail, payment and e-mail simulation passed as process environment variables; viewport 360 x 640; `.env.local` never read. Data created by the run (3 customers with example.com e-mails) was deleted afterwards.
- Script step 1 (criterion 1): ok (completion page "15 de 15 perguntas respondidas" with the button, no mention of a test)
- Step 2 (1, 2): ok (test screen, no Pix; order is_test true, no payment row)
- Step 3 (2, 3): ok (waiting text, then the result page by itself; order DELIVERED, one result with the PDF path)
- Step 4 (4): ok (subject "[TESTE] Seu diagnóstico de estilo chegou!", recipient the typed address, PDF written)
- Step 5 (5): ok with a note (checkout with price and Pix; the payment simulation paid the order within seconds, so the order was DELIVERED, not PENDING; is_test false, one payments row)
- Step 6 (6): ok (checkout normal, 409 NOT_A_TEST, no new order)
- Step 7 (7): ok (one order, one result, one e-mail)
- Step 8 (1, 6): ok (blocked test route gives "Algo deu errado" and "Tentar novamente", retry reaches the result; cleared cookies give the registration page with "Sua sessão expirou"; checkout with fewer than 15 answers redirects to `/perguntas`; scrollWidth 360 at 360 px)
- Note on step 2 of the script: `result_tokens` holds 2 rows per order after delivery, for test and real orders alike (one at approval, one minted by the delivery). The script says "one token" at approval time, which holds.

### Gates
- schema: fired (migration `20260101000021_test_order.sql`); approved by the owner on 2026-11-30 (`approved: schema` input to this run)
- security: fired (approval of an order without a charge); approved by the owner on 2026-11-30 (`approved: security` input to this run)
- adr: fired (`docs/adr/0001-...md`); approved by the owner on 2026-11-30 (`approved: adr` input) and also autonomous under the global `CLAUDE.md` (new ADR, not superseding)
- architecture-contract: not fired
- dependencies: not fired

### Findings
1. Cycle 1 findings are resolved: the page decision has tests, ADR 0001 exists, and the browser script ran in full.
2. The working tree was modified during this run by something other than this evaluation: `CLAUDE.md` (the `security` gate wording, now says the owner types `approved: security` to `verify-feature`). The evaluator did not touch it; it is not part of the commit evaluated.

### Soft-fails
- The integration suite was run only with questionnaire version 2 published. Running it with version 1 means switching the published version in the shared database; the permission system denied that action in this session and no workaround was attempted. The spec and `CLAUDE.md` ask for both configurations. The implementer's claim of 502/502 with version 1 is not evidence here.
- Integration tests ran against the shared `postgres` database; no other session was running tests.

### What I did not verify
- The suite with questionnaire version 1 published (above).
- The Pix screen before the simulated payment arrived (step 5 reached the result through the payment simulation).
- The real Resend acceptance of the "[TESTE]" subject (RF-08 live check, owner's approval pending) and real AbacatePay.
- The exclusion of test orders from counts and the 72-hour cleanup (RF-03).

## Cycle 1 of 4: needs human
Date: 2026-11-30
Commit evaluated: 3a572a7, branch feat/tester-access-rf02, base 112c4ee
Judging: model-assisted (a gate fired and the feature is medium)
Overrides: none

### Deterministic checks
| Check | Result | Evidence |
|---|---|---|
| Full suite (lint, typecheck, tests) | pass | `npm run typecheck` exit 0; `npm run lint` exit 0 (4 known react-pdf alt-text warnings plus 2 `exhaustive-deps` warnings in `Checkout.tsx`, a file this feature does not touch); `npm test` 433/433 (61 files); `npm run test:integration` 500/500 (51 files), questionnaire version 2 published |
| Named tests exist and ran | pass | Every test named in the spec Section 7 exists and ran in the two suites above (checked by name in the files; the 500 integration tests include `test-order-sql`, `test-order-route`, `test-order-generation`, `test-order-handoff`, `delivery`) |
| Test diff against the base | pass | 676 insertions, 1 changed line (an import line in `delivery.test.ts`); no deleted or loosened test, no new skip, xfail or todo |
| Architecture contracts | pass | No architecture test configuration changed |
| Component Overview | pass | All files of the overview exist in `base..HEAD` (migration, generated types, `test-order.ts`, `test-order-state.ts`, route and handler, email template, delivery, page, `TestCheckout.tsx`, tests, helper); roles and contracts match (`create_test_order` reads `is_test` itself, no `payments` row, `NOT_A_TEST` 409, prefix only in the subject) |
| Live evidence | n/a | The spec declares no live check |

### Criteria
- — 1. Test attempt sees "Modo teste: pagamento dispensado" with the loading line, no Pix, no charge (unknown for the screen: `test-checkout-view.test.ts` renders the notice and the route test proves no charge, but no automated test covers the page branch of `checkout/page.tsx`, and the browser script was not run in this cycle)
- ✓ 2. Order approved without a payment, real generation starts (`test-order-route.test.ts` approved order, `is_test`, no payment row, one token, generation once; `test-order-sql.test.ts`; both passed in this run)
- ✓ 3. Same scores, styles, structure and PDF as a real order (`test-order-generation.test.ts`: points, styles, block count, PDF page count and size equal to a real order with the same answers; passed)
- ✓ 4. E-mail to the typed address with the PDF and the "[TESTE] " subject (`delivery.test.ts` test and real-order cases, `diagnosis-email.test.ts` subject-only prefix and equal body; passed)
- — 5. A normal attempt keeps the Pix and its order stays unpaid (unknown for the display: the route and Pix route tests pass and the Pix code is unchanged, but the page branch that shows the Pix was not exercised in a browser here)
- — 6. Opening the test route by hand for a normal attempt shows the normal checkout and approves nothing (unknown for the display: `NOT_A_TEST` 409 and no order are proven by `test-order-route.test.ts` and `test-order-sql.test.ts`; the "shows the normal checkout" half has no fresh browser evidence)
- ✓ 7. A repeated request approves once and generates once (`test-order-route.test.ts` five requests give 201 then 200s, one order, one generation; `test-order-sql.test.ts` concurrent calls give one order and one token; passed)
- ✓ 8. Payment simulation off and unused (`test-order-guard.test.ts`, `payment-simulation.test.ts`, `no-hardcoded-secrets.test.ts`; passed)
- ✓ 9. Hand-off RF-01 to RF-02 (`test-order-handoff.test.ts` goes through the real registration route, then the test route; both directions passed)

### Application run
- Not run in this cycle. The verification script needs the RF-01 secret and the allowed list from `.env.local`, and the permission system denied this session read access to that file. I did not work around the block.
- Steps 1, 2, 5, 6 of the script (and 3, 4, 7, 8) therefore have no evidence from this session.

### Gates
- schema: fired (migration `20260101000021_test_order.sql` adds a column, a trigger and a function). Not approved in this run. STATUS.md records that the migration was applied to the shared database with the owner's approval on 2026-11-30, but that is not an `approved: schema` for this evaluation.
- security: fired (a function that approves an order without a charge, with execution revoked from browser roles). Not approved.
- adr: not fired
- architecture-contract: not fired
- dependencies: not fired

### Findings
1. The page branch of `app/diagnostico-estilo/checkout/page.tsx` (test screen versus Pix) has no automated test; it depends only on the browser script. Fix hint: a unit or integration test of the page decision, or run the script.
2. Spec says candidate ADR ("an order is approved without a charge only by a SQL function that reads the attempt mark itself"); no ADR file was added. Owner to decide if one is wanted.

### Soft-fails
- Application run and the browser verification script (all 8 steps): no access to `.env.local`, so the RF-01 settings could not be used. Blocks `success`.
- Integration suite was run only with questionnaire version 2 published (the spec asks for version 1 as well).
- Integration tests ran against the shared `postgres` database; no other worktree or session was running them (single worktree, no other vitest process seen).

### What I did not verify
- Anything in a browser: the screen text, the 2 s minimum, no Pix or price on the test screen, the Pix on a normal attempt, the 409 from the console, repeat and error states, 360 px layout.
- The real Resend acceptance of the "[TESTE]" subject (covered by the RF-08 live check, which is pending the owner).
- The exclusion of test orders from counts and the 72-hour cleanup (RF-03).
