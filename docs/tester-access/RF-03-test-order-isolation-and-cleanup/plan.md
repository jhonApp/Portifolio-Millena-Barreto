# RF-03. Test Order Isolation and Cleanup: Implementation Plan

Spec: docs/tester-access/RF-03-test-order-isolation-and-cleanup/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- **Features that must already exist:** RF-01 and RF-02 of this PRD (`docs/tester-access/STATUS.md`, both `success`: `purchase_attempts.is_test`, `orders.is_test`, the registration route, the test route and the test order). Also the original product's retention routine (RF-09 of `docs/STATUS.md`, `implemented`), the version comparison (quiz-v2 RF-05, `success`) and the diagnosis storage (RF-07). RF-10 (admin panel) is not needed: the sales views are its future input.
- **Foundation features:** none pending.
- **Settings:** no new setting. Integration and browser runs need the RF-01 settings `TESTER_ACCESS_SECRET` (32 or more characters) and `TESTER_ACCESS_EMAILS` in `.env.local`, and the existing `CRON_SECRET`; use throwaway values, never print them, and ask the owner if the main checkout has none.
- **Local environment:** the local Supabase must be running. Create a session database with `npm run db:sandbox -- create` (name with the `portifolio_claude_` prefix) and apply the new migration there first. This migration alters an existing view, so it is not covered by the pre-authorization for purely additive migrations: applying it to the shared `postgres` database needs the owner (the `schema` gate). Integration tests and browser runs use the shared database and must not run while another session runs them. Use the port reserved in `.env.local` (`APP_PORT`) and check it is free before starting the server. Run Vitest from a shell whose working directory has an upper-case drive letter.
- **Conventions:** one commit per phase, in English, `feat(tester-access/RF-03): phase N <name>` plus the attribution lines the session requires. Update `docs/tester-access/STATUS.md` after each phase. Regenerate `lib/diagnostico/database.types.ts` with `npm run db:types` after the migration. The integration suite must pass with questionnaire version 1 published and with version 2 published (restore the published version afterwards). The gates `schema` and, likely, `security` are decided by `gate-approver`, never by the implementing session; an ADR is a candidate (spec Section 3).
- **Live checks:** none. The spec declares "Live check: not applicable".

## Phase 1: Isolation and cleanup in the database

- **Goal:** the database excludes test attempts and orders from the version comparison and from the sales views, and can select and delete due test data safely, with every mark re-checked inside the purge; the running product is unchanged.
- **Covers:** RF-03 criteria 1, 2, 3, 4, 5 and 6 at the data level; Consumes (`orders.is_test` and `purchase_attempts.is_test`).
- **Steps:**
  1. **Migration** - Add the partial index on test attempts, filter the version comparison view to real attempts keeping its columns and grants, create the two sales views for real orders and their payments, and create the plan and purge functions with the hours as parameters and every privilege revoked from the browser roles (spec Sections 5 and 6).
  2. **Generated types and test helpers** - Regenerate the database types after the migration and add the helpers that age an attempt and build a test attempt with a test order, result, stored PDF, delivery and token (spec Sections 4 and 7).
  3. **SQL contract tests** - Write the integration tests of the views and of the two functions: the filters, the refusals of anything that is not a test, the customer kept when a real attempt remains, the deferral and the 96-hour limit, the paid order that protects its attempt, idempotency, the lock, and the privileges (spec Section 7).
  4. **Version comparison view test** - Extend the existing view test so that an attempt marked as a test has no row and a real attempt keeps its row (spec Section 7).
- **Done when:** `test-isolation-sql.test.ts`, `attempt-version-outcomes.test.ts` and the existing `rls.test.ts`, `schema.test.ts`, `privacy-sql.test.ts`, `tester-access-sql.test.ts` and `test-order-sql.test.ts` (spec Section 7) pass, `tsc --noEmit` and the whole unit and integration suites are green.

## Phase 2: Cleanup in the daily retention run

- **Goal:** the daily retention run deletes due test data (PDFs first, then rows), reports counts only, never stops the other steps when it fails, and a test result link then shows the expired message.
- **Covers:** RF-03 criteria 3, 4, 5, 6, 7 and 8, and the error handling of Section 1.
- **Steps:**
  5. **Constants** - Add the 72-hour retention, the 24-hour grace and the batch size of test attempts, with their unit test (spec Sections 4 and 5).
  6. **Test data cleanup module** - Create the server module that asks the plan, removes the listed PDFs, runs the purge, records one automation error when orders were cut after the grace period or when a step fails, and returns counts only without ever throwing (spec Section 5).
  7. **Retention run** - Add the cleanup as a step before the unpaid-attempt purge, add its counts to the report, write one log line with counts, and make a failure in this step leave the other steps running (spec Sections 1 and 5).
  8. **Unit and integration tests** - Write the unit tests of the module (order of the steps, failures, counts only) and the integration tests of the real job: deletion of a due attempt with its PDF, real data untouched, the customer with both attempts, 71 and 73 hours, the expired result link, deferral, the forced deletion, storage failure, batch size, idempotency, and the extended assertions of the existing job tests (spec Section 7).
- **Done when:** `test-data-cleanup.test.ts`, `constants.test.ts`, `test-cleanup.test.ts`, `retention-job.test.ts` and the existing `no-personal-data-in-logs.test.ts` and `privacy-sql.test.ts` (spec Section 7) pass, `tsc --noEmit`, lint (no new warnings) and the whole unit and integration suites are green.

## Phase 3: Figures guard, hand-off and browser verification

- **Goal:** no code can count orders or payments around the sales views, the real RF-01 and RF-02 routes drive a test order into the figures and the cleanup with a real order beside it, and the browser script passes.
- **Covers:** RF-03 criteria 1, 2, 7 and 8 end to end, the cross-feature criterion where RF-03 consumes RF-02, and the "no change in any number" experience.
- **Steps:**
  9. **Sales views guard** - Add the static test that fails when code counts or sums orders or payments outside the sales views, and confirm that the version comparison tests still read only the filtered view (spec Section 7).
  10. **Counts tests** - Write the integration tests that compare the version comparison and the sales views with one test order and one real order in the same period (spec Section 7, criteria 1 and 2).
  11. **Hand-off test** - Write the test that drives the real registration, answers and test routes into the counts and the retention run, with a real order created beside, and the deferral of an order still generating (spec Section 7, hand-off tests).
  12. **Browser verification** - Run the verification script of the spec against the running app with throwaway settings, record what was seen and the database checks in the evidence of the feature, and fix any difference found (spec Section 7, verification script).
  13. **Status and documentation** - Update `docs/tester-access/STATUS.md` with the phases and the criteria and list the gates that the diff fires for `gate-approver`. Suggest the ADR described in the spec.
- **Done when:** `sales-views-guard.test.ts`, `test-isolation-counts.test.ts`, `test-isolation-handoff.test.ts` and the existing `quiz-compare-script.test.ts`, `version-comparison-handoff.test.ts`, `test-order-handoff.test.ts` (spec Section 7) pass, the whole unit and integration suites are green with questionnaire version 1 and with version 2 published, `next build` succeeds, and steps 1 to 7 of the verification script pass.
