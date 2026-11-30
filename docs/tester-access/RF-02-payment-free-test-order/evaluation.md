# Evaluation: RF-02 Payment-free Test Order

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
