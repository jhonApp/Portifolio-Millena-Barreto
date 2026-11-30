# RF-02. Payment-free Test Order: Implementation Plan

Spec: docs/tester-access/RF-02-payment-free-test-order/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- **Features that must already exist:** RF-01 of this PRD (`docs/tester-access/STATUS.md`, `success`: the tester mark `purchase_attempts.is_test`, the registration route and the attempt cookie), and the original product's checkout, approval, generation, delivery, waiting screen and result page (RF-05 to RF-08 of `docs/STATUS.md`, `implemented`). RF-03 of this PRD is not needed.
- **Foundation features:** none pending.
- **Settings:** no new setting. For local runs the RF-01 settings `TESTER_ACCESS_SECRET` (32 or more characters) and `TESTER_ACCESS_EMAILS` are needed in `.env.local`; use throwaway values, never print them, and ask the owner if the main checkout has none.
- **Local environment:** the local Supabase must be running. Create a session database with `npm run db:sandbox -- create` (name with the `portifolio_claude_` prefix) and apply the new migration there first; never apply it to the shared `postgres` database without the owner's approval. Integration tests and browser runs use the shared database and must not run while another session runs them. Use the port reserved in `.env.local` (`APP_PORT`) and check it is free before starting the server. Run Vitest from a shell whose working directory has an upper-case drive letter.
- **Conventions:** one commit per phase, in English, `feat(tester-access/RF-02): phase N <name>` plus the attribution lines the session requires. Update `docs/tester-access/STATUS.md` after each phase. Regenerate `lib/diagnostico/database.types.ts` with `npm run db:types` after the migration. The integration suite must pass with questionnaire version 1 published and with version 2 published (restore the published version afterwards). A migration is a gate the owner approves (schema), as in RF-01.
- **Live checks:** none. The spec declares "Live check: not applicable".

## Phase 1: Order mark and approval without a charge

- **Goal:** the database can create the approved order of a test attempt with no charge, refuses everything else, and the server library exposes it; the running checkout is unchanged.
- **Covers:** RF-02 criteria 2, 6 and 7 at the data level, and Provides (the test mark of the order, for RF-03).
- **Steps:**
  1. **Migration** - Add the test mark to the orders with its immutability guard, and create the function that approves a test order in one transaction, idempotently, reading the attempt mark itself and refusing anything that is not a test (spec Sections 5 and 6).
  2. **Generated types and test helper** - Regenerate the database types after the migration and add the helper that builds a test attempt with 15 answers for the integration tests (spec Section 4).
  3. **Test order library** - Create the server module that answers whether an attempt is a test and that creates the test order, holds the token in memory only, starts the generation once for a new order and records an automation error if the start fails, plus the client-safe constants of the test screen (spec Sections 4 and 5).
  4. **SQL and unit tests** - Write the integration tests of the function contract (creation, refusals, idempotency, concurrency, immutability, normal orders unaffected) and the unit tests of the screen constants.
- **Done when:** `test-order-sql.test.ts`, `test-order-state.test.ts` and the existing `rls.test.ts`, `schema.test.ts`, `checkout-sql.test.ts` and `payment-sql.test.ts` (spec Section 7) pass, `tsc --noEmit` and the whole unit and integration suites are green.

## Phase 2: Test route, checkout branch and "Modo teste" screen

- **Goal:** a test attempt that taps "RECEBER MEU DIAGNÓSTICO" sees the "Modo teste" screen, gets an approved order with the real generation started, and reaches the result; a normal attempt still gets the Pix and cannot approve anything by hand.
- **Covers:** RF-02 criteria 1, 2, 5, 6 and 7, and the cross-feature criterion where RF-02 consumes RF-01.
- **Steps:**
  5. **Test route** - Add the route and its handler: identify the attempt by the cookie, apply the per-attempt limit, create the test order, map every error to the project's error body and never read the request body (spec Section 5).
  6. **Checkout page** - Make the server page choose between the test screen and the unchanged Pix page from the attempt mark, without sending the mark to the browser (spec Section 4).
  7. **Test screen** - Create the client screen that calls the route once, keeps the "Modo teste" title and the loading line for the minimum time, then shows the existing waiting state, follows the payment check and moves to the result, with the error and redirect states of the Pix screen (spec Sections 1 and 4).
  8. **Route, view and hand-off tests** - Write the route tests (creation, no gateway call, refusals, repetition, rate limit, generation failure), the view test of the screen, and the hand-off test that drives the real RF-01 registration route into the test order and its refusal for a normal attempt (spec Section 7).
- **Done when:** `test-order-route.test.ts`, `test-checkout-view.test.ts`, `test-order-handoff.test.ts` and the existing `checkout-route.test.ts`, `checkout-handoff.test.ts`, `attempts-route.test.ts` and `tester-access-route.test.ts` (spec Section 7) pass, `tsc --noEmit` and the whole unit and integration suites are green, and `next build` succeeds.

## Phase 3: E-mail subject, generation parity and hardening

- **Goal:** the e-mail of a test order carries the "[TESTE]" subject and nothing else different, the diagnosis and PDF equal a real order's, static guards keep the payment simulation out, and the browser script passes.
- **Covers:** RF-02 criteria 3, 4 and 8, plus the browser verification of criteria 1, 2, 4, 5, 6 and 7.
- **Steps:**
  9. **E-mail template and delivery** - Let the template prefix the subject when told it is a test, and let the delivery read the order mark and pass it, keeping the body, the attachment and the recipient unchanged (spec Sections 4 and 5).
  10. **Delivery and template tests** - Add the template tests and the delivery tests that prove the prefix, the registered recipient, the PDF attachment and the unprefixed subject of a real order.
  11. **Generation parity test** - Write the test that generates a test order and a real order from the same answers and compares scores, styles, diagnosis and PDF parts (criterion 3).
  12. **Static guards** - Add the guard tests that the test order code never reads or imports the payment simulation or the Pix gateway, writes no personal data to the log, and that no browser component reads the mark.
  13. **Browser verification** - Follow the verification script of the spec against the running app with the throwaway settings and the simulated e-mail, record the evidence per step, and leave the local settings, the session database and the published questionnaire version as they were.
- **Done when:** `delivery.test.ts` (including the two tests of criterion 4), `diagnosis-email.test.ts`, `test-order-generation.test.ts`, `test-order-guard.test.ts` and all earlier test files (spec Section 7) pass, the browser script steps 1 to 8 pass, and the unit and integration suites are green with questionnaire version 1 and with version 2 published.
