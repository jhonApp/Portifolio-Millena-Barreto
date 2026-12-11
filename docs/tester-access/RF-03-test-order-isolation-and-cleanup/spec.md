# RF-03. Test Order Isolation and Cleanup: Technical Specification

PRD: docs/prd/PRD-Tester-Access-Link.md · Scope covered: full feature (the PRD has no Core/Full split) · Complexity: medium (one migration with two new views, one changed view and two SQL functions, one new server module, one change in the daily retention routine; no new endpoint, no screen; the most sensitive point is that a data-deleting routine must never reach a real customer)

## 1. Technical Overview

**What.** Two things, both driven by the marks that RF-01 and RF-02 already write (`purchase_attempts.is_test`, `orders.is_test`).

1. **Isolation.** Test attempts and test orders never appear in a figure Millena reads. The view `attempt_version_outcomes` (read by the version completion comparison, `npm run quiz:compare`) stops listing attempts marked as a test. Two new views, `sales_orders` and `sales_payments`, expose only real orders and the payments of real orders, and become the only source of any count of orders, payments or revenue (the admin panel RF-10 will read them). A static test keeps new code from counting directly on `orders` or `payments`.
2. **Cleanup.** The existing daily retention run (`runRetention`, cron `0 7 * * *`, `vercel.json`) gets one more step: delete the data of test attempts 72 hours after the attempt was created. It is split in two SQL functions and one server module: `test_data_plan` chooses the due attempts and lists the stored PDFs, the server removes the PDFs from the storage bucket, and `purge_test_data` deletes the database rows and re-checks every mark inside the transaction.

**Why.** The business numbers must stay true and no test personal data may stay in the database. The risk is the opposite one: a cleanup that deletes a real customer. So the deletion never trusts the list it receives: `purge_test_data` re-reads `is_test` and the age of each attempt itself and refuses anything that is not a test, in the same way `create_test_order` re-reads the mark (ADR 0001). The marks are immutable (triggers of RF-01 and RF-02), so a real record can never become selectable.

**Scope.**

**Included:**
- The view `attempt_version_outcomes` filtered to real attempts (`where not pa.is_test`), same columns and same grants.
- The views `sales_orders` and `sales_payments` (real orders only; revenue of a test is 0 because the test is not in them), readable by the service role only.
- A static guard that no code counts orders or payments outside those views.
- The SQL functions `test_data_plan` and `purge_test_data`, the partial index that selects the due attempts, and the server module `lib/diagnostico/test-data-cleanup.ts` that runs plan, PDF removal and purge in that order.
- The new step in `runRetention` and the new field `testDataPurged` in its report (counts only), the batch size, the 72-hour and 24-hour constants, and the log line with counts.
- Input contract (Consumes): the test mark of the order, `orders.is_test` (RF-02, `supabase/migrations/20260101000021_test_order.sql`), and the test mark of the attempt, `purchase_attempts.is_test` (RF-01, via RF-02). Both are read in SQL only.
- Cross-cutting concern: the retention routine is shared with RF-09 (privacy); the new step must not change its existing steps or their report fields.
- Output contract (Provides): none to another feature of this PRD. The views `sales_orders` and `sales_payments` are the contract the original product's admin panel (RF-10 of `docs/STATUS.md`, not started) must read.

**Deferred:** none.

**Excluded:** any change to the registration, the quiz, the checkout, the Pix, the e-mail, the PDF or the result page; the marking of attempts and orders (RF-01, RF-02); a new cron entry; an admin screen or an alert about the cleanup (PRD Section 7); the cleanup of `tester_access_checks`, which hold no personal data and are already purged after 30 days by `purge_tester_checks` (RF-01); the first sales or revenue screen (RF-10).

**Requirements / Business Rules** (PRD RF-03 Capabilities):
- A test attempt is **due** when `is_test` is true and `created_at` is older than 72 hours (`TEST_DATA_RETENTION_HOURS = 72`). The time is the attempt's creation time, not the order's.
- What is deleted for a due attempt: the attempt, the customer record created for it (only when the customer has no other attempt left), the consent record, the answers, the orders of the attempt, and by cascade their payments, results (diagnosis), deliveries and result tokens, plus the stored PDF of every order that has one. Database rows go by the existing foreign keys; the PDF goes through `removeDiagnosisPdfs`.
- Only attempts with `is_test = true` are selected, and `purge_test_data` checks the mark again for every id it receives. A real attempt, a real order and a customer with a real attempt are never deleted by this step.
- A customer who has a test attempt and a real attempt keeps the customer record and the real attempt; only the test attempt and its data go.
- A due attempt whose order is `APPROVED` or `PROCESSING` (still being generated or delivered) is **deferred**, so the cleanup never cuts a generation or an e-mail in half. The deferral is limited: when the attempt is older than 96 hours (`TEST_DATA_RETENTION_HOURS + TEST_DATA_GRACE_HOURS`, 24 more), it is deleted anyway and one automation error with the number of such orders (no content) is recorded for the developer (user decision).
- An attempt marked as a test that also owns an order that is not a test and that is `APPROVED`, `PROCESSING` or `DELIVERED`, or has a `PAID` payment, is never selected (a real paid record is never deleted). A leftover unpaid order of such an attempt (for example a Pix `PENDING` or `FAILED` created through the Pix route, RF-02 assumption 8) is deleted with the attempt (inferred).
- Batch: at most `RETENTION_BATCH.testAttempts = 100` attempts per run, oldest first; the next run continues (inferred, same pattern as the other steps).
- Real orders are never marked as a test by this feature: it only reads the marks.
- Figures: `sales_orders` and `sales_payments` never contain a test order, so any count over them gives 0 orders and R$ 0,00 for tests. `orders.amount_cents` stays 990 (RF-02 decision).

**Requirements / UX Flows** (PRD RF-03 Experience): there is no screen.
1. Millena and the developer see no change in any number when tests are made (the comparison command and, later, the admin panel).
2. Three days after a test, its result link shows the usual message `"Este link expirou ou não é válido. Peça um novo link."` (`EXPIRED_LINK_NOTICE`, `lib/diagnostico/paths.ts`) with the button "Pedir novo link", because the token row is gone and `loadResultByToken` answers `invalid`.
3. The developer sees the number of deleted records of each run in the job answer and in one log line, never their content.

**Error Handling** (PRD RF-03 Error Handling, plus cases from the code):

| Case | Detection | Response | Recorded |
|---|---|---|---|
| The cleanup fails halfway (database or storage) | An error from `test_data_plan`, from the PDF removal or from `purge_test_data` | The rest of the retention run still executes; `testDataPurged.failures` is 1; the next run selects the same attempts again | `recordAutomationError(db, null, "RETENTION_FAILED", ...)` with a fixed message and no data |
| PDF removal fails | `removeDiagnosisPdfs` throws | The database is not touched (files first, then rows, as in `erasure.ts`); nothing is deleted for this batch | Same automation error, stage `STORAGE` |
| The database purge fails after the PDFs were removed | `purge_test_data` returns an error | Only missing files remain; the retry removes the rows (removing a missing file is not an error) | Same automation error, stage `DATABASE` |
| A real record is selected by mistake (mark missing or wrong id) | `purge_test_data` re-reads `is_test` and the age | The id is skipped inside SQL; nothing real is deleted | Counts only |
| A test order is still being generated at 72 hours | The attempt has an order `APPROVED` or `PROCESSING` | Skipped until the generation ends (next run), at most until 96 hours | None before 96 hours |
| The order is still in flight at 96 hours | Same, and the attempt is older than 96 hours | Deleted anyway | One automation error `TEST_DATA_FORCED` with the count of forced orders, no identifiers |
| A paid order exists on a test attempt | The selection excludes it | The attempt and its paid order stay | None |
| The retention route is called without the cron secret | Existing `isAuthorizedCron` | `401`, unchanged | Unchanged |
| The attempt is deleted while the visitor still has the page open | The attempt cookie is no longer valid | The existing expired-session paths (`ATTEMPT_NOT_FOUND`), unchanged | None |

## 2. Architecture Impact

**Affected components:**
- `supabase/migrations/20260101000022_test_isolation.sql` (new)
- `lib/diagnostico/database.types.ts` (generated), `lib/diagnostico/constants.ts`
- `lib/diagnostico/test-data-cleanup.ts` (new, server only), `lib/diagnostico/retention.ts`
- `tests/integration/diagnostico/helpers.ts` (new helpers), `tests/integration/diagnostico/retention-job.test.ts`, `tests/integration/diagnostico/attempt-version-outcomes.test.ts`
- Not changed on purpose: `lib/diagnostico/version-comparison.mjs`, `scripts/quiz-compare.mjs` (they read the view, which now filters), `app/api/diagnostico/jobs/retention/handler.ts` (it returns the report as it is), `vercel.json` (no new cron), `lib/diagnostico/erasure.ts` (RF-09 erasure, untouched).

**Diagram:**

```mermaid
flowchart LR
    Cron["Vercel cron 0 7 * * *"] -->|"GET with CRON_SECRET"| Handler["jobs/retention/handler.ts"]
    Handler --> Run["retention.ts runRetention"]
    Run --> Clean["test-data-cleanup.ts"]
    Clean -->|"1 rpc test_data_plan"| Plan[("is_test attempts older than 72 h")]
    Clean -->|"2 remove PDFs"| Store["Storage bucket diagnostics"]
    Clean -->|"3 rpc purge_test_data"| Purge[("rows deleted, marks re-checked")]
    Run --> Report["report with testDataPurged counts"]
    Cmp["npm run quiz:compare"] --> View[("attempt_version_outcomes, not is_test")]
    Adm["future admin panel RF-10"] --> Sales[("sales_orders, sales_payments")]
    Ord[("orders.is_test, purchase_attempts.is_test")] -.->|"written by RF-01 and RF-02"| Plan
    Ord -.-> View
    Ord -.-> Sales
```

**Patterns followed** (observed in the code):
- Retention step as a SQL function with a batch limit, called through `db.rpc` and reported as a count: `lib/diagnostico/retention.ts` (`purge_unpaid_attempts`, `purge_tester_checks`), `supabase/migrations/20260101000013_privacy.sql`, `...000020_tester_access.sql`.
- Files first, then rows, so a retry always finishes: `lib/diagnostico/erasure.ts`; `removeDiagnosisPdfs` in `lib/diagnostico/diagnosis-storage.ts`.
- Advisory lock `approve:<orderId>` before touching an order, the same one `approve_order` and `erase_customer` take: `supabase/migrations/20260101000013_privacy.sql`.
- Orders are detached from the attempt (`on delete set null`, privacy migration), so a deletion deletes the orders explicitly: `purge_unpaid_attempts`.
- A view with `security_invoker = true`, privileges revoked and `select` granted to `service_role` only: `attempt_version_outcomes` in `supabase/migrations/20260101000019_questionnaire_v2.sql`.
- `revoke all on function ... from public, anon, authenticated`: every migration since `...000008`.
- Failures that need a person go to `recordAutomationError(db, orderId, step, message)`; the step name `RETENTION_FAILED` is already used by `retention.ts`: `lib/diagnostico/automation-errors.ts`.
- The job answer carries counts only and a test checks that: `tests/integration/diagnostico/retention-job.test.ts` (`the job answers only counts`); logs are guarded by `tests/unit/diagnostico/no-personal-data-in-logs.test.ts`.
- Time-dependent integration tests move the stored timestamps back with the service role instead of mocking the clock: `expireAttempt` in `tests/integration/diagnostico/helpers.ts`.
- Integration tests of the version comparison compare figures before and after on the shared database: `tests/integration/diagnostico/version-comparison-handoff.test.ts`.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| How the cleanup is split | Plan (SQL) → remove PDFs (storage) → purge (SQL, re-checks the marks) | One SQL function that deletes everything | The storage is outside the database, so files must go first for a retry to always finish. Cost: two SQL functions instead of one |
| What the purge trusts (security) | `purge_test_data(p_attempts uuid[], ...)` ignores the list's promise: it re-reads `is_test`, age and paid orders per id | Delete the ids the plan returned | A wrong id can never delete a real record. Cost: the conditions are written twice in SQL |
| Orders still in flight at 72 hours (user decision) | Defer while `APPROVED` or `PROCESSING`, but delete after 96 hours and record one automation error | Defer without limit (PRD text); never defer | The test data cannot stay in the database forever, and a generation is never cut in the normal case. Cost: a generation stuck for more than 24 h is cut |
| How tests leave the figures (user decision) | Filter `attempt_version_outcomes`; new views `sales_orders` and `sales_payments`; a static guard | Filter only the existing view; a SQL function `sales_totals` | One place decides what a real sale is and RF-10 cannot forget it. Cost: two views to maintain and a guard that is a heuristic |
| Hours as parameters | Both functions take `p_hours` and `p_grace_hours` from `constants.ts` | Hard-code 72 and 24 in SQL | One source of truth in TypeScript and the tests can use other values if needed. Cost: a caller could pass a small number (service role only; the TypeScript constants are the only caller) |
| Where the step runs | Inside `runRetention`, after the deletion requests and notices, before `purge_unpaid_attempts` | A new cron route | No new cron, no new secret (PRD: "with the existing retention routine, every time it runs"). Cost: a failure must not stop the other steps, so this step catches its own errors |
| Index | Partial index on `purchase_attempts (created_at) where is_test` | Index on `orders.is_test` (ADR 0001 deferred it to RF-03) | The plan selects by attempt, and the views filter a low-volume table, so an index on orders is not needed (inferred). Cost: none now |
| Report | `testDataPurged` object with counts and a `failures` count, plus one `console.info` line with the same counts | A new table for cleanup runs | No new table and no personal data. Cost: the history lives in the platform logs, not in the database |

**Assumptions** (inferences are marked `(inferred)` above; this list gathers them with their source):
1. The migration is `20260101000022_test_isolation.sql` (next free number after `...021_test_order.sql`); the function names `test_data_plan` and `purge_test_data`, the views `sales_orders` and `sales_payments`, and the constants `TEST_DATA_RETENTION_HOURS`, `TEST_DATA_GRACE_HOURS` and `RETENTION_BATCH.testAttempts` are inferred names (user decisions on behavior).
2. The customer is deleted only when no attempt remains (PRD, inferred there); the same rule as `purge_unpaid_attempts`.
3. An attempt marked as a test that has a paid or delivered non-test order is kept whole (inferred; it cannot happen through the product today, because a test attempt is routed to the test screen, but RF-02 assumption 8 allows a hand-made Pix request).
4. A leftover unpaid order of a test attempt goes with the attempt (inferred).
5. The batch is 100 attempts per run, oldest first (inferred).
6. `sales_payments` exposes no Pix code or QR image (`pix_br_code`, `pix_qr_image`): a count needs none (inferred).
7. The log line is `test data cleanup: attempts=<n> orders=<n> customers=<n> pdfs=<n>` and carries no identifier (inferred).
8. A run that finds nothing to delete still reports zeros and writes no log line (inferred).
9. The orphan `automation_errors` of a deleted order stay (their `order_id` becomes null by the existing `set null`); they hold fixed messages, no personal data (observed in `lib/diagnostico/automation-errors.ts` callers; verify in the plan).
10. No new setting is needed.

**Traceability.** PRD RF-03 Consumes → Section 1 (input contract) and Section 6 (functions and views read `is_test`). Capabilities, bullet 1 (exclusion) → Section 1 Business Rules, Section 6 (views). Bullet 2 (the mark is only set by RF-01 and RF-02) → Section 1 (read-only) and the static check in Section 7. Bullets 3 and 4 (72 hours, only test records) → Sections 4 to 6. Bullet 5 (customer with both) → Section 6. Bullet 6 (count recorded) → Section 5. Bullet 7 (30-day check records) → Excluded. Experience → Section 1 UX Flows and the verification script. Error Handling → Section 1 Error Handling. Section 9 RF-03 criteria 1 to 8 and the cross-feature criterion 2 (RF-03 as consumer of RF-02) → Section 7. Candidate ADR: "the test cleanup selects by attempt, re-checks every mark inside the purge, defers an order in flight for at most 24 hours, and the figures read only the sales views" (structural, with a security trade-off; the `adr` gate is autonomous, `~/.claude/CLAUDE.md`).

**Gates expected** (for `gate-approver`, not decided here): `schema` fires (the migration alters an existing view, so it is not purely additive and stays with the owner; applying it to the shared database also needs the owner); `security` is likely to fire (new functions that delete data, permissions revoked, log redaction); `adr` if the ADR above is written.

**Residual risks (not testable in the repository).**
- The first real run in production deletes test data for real; before the deploy Millena or the developer should read the report of the first run.
- A generation stuck for more than 96 hours is cut by design (user decision).

## 4. Component Overview

### Data

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `supabase/migrations/20260101000022_test_isolation.sql` | New | Isolation and cleanup in the database | Partial index on test attempts; `create or replace view attempt_version_outcomes` filtered to real attempts; views `sales_orders` and `sales_payments`; functions `test_data_plan` and `purge_test_data`; revoke execution and view access from browser roles, grant the views to `service_role` |
| `lib/diagnostico/database.types.ts` | Modified (generated) | Types of the new views and functions | Regenerate with `npm run db:types` after the migration is applied to the session database |

### Backend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/test-data-cleanup.ts` | New (server only) | The cleanup of test data | `purgeTestData(db, deps?)`: call `test_data_plan`, remove PDFs, call `purge_test_data`, record `TEST_DATA_FORCED` when orders were cut, return counts; never throws and never carries an identifier or content; `TestDataDeps.removePdfs` for tests |
| `lib/diagnostico/retention.ts` | Modified | The daily retention run | New step after the notices and before `purge_unpaid_attempts`; `RetentionReport.testDataPurged`; one count log line; a failure in this step does not stop the others |
| `lib/diagnostico/constants.ts` | Modified | Shared constants | `TEST_DATA_RETENTION_HOURS = 72`, `TEST_DATA_GRACE_HOURS = 24`, `RETENTION_BATCH.testAttempts = 100` |

Frontend: none. `app/api/diagnostico/jobs/retention/handler.ts` and `route.ts` are unchanged (the handler already returns the whole report).

### Tests

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/test-data-cleanup.test.ts` | New | Order and failure rules of the module | Plan, then files, then rows; no row call when the files fail; counts only in the result and the log |
| `tests/unit/diagnostico/sales-views-guard.test.ts` | New | Static guard for figures | No count or sum over `orders` or `payments` outside the sales views and the migrations |
| `tests/unit/diagnostico/constants.test.ts` | Modified | Constants | 72, 24 and 100 |
| `tests/integration/diagnostico/test-isolation-sql.test.ts` | New | SQL contract | Views and functions: filters, refusals, re-checks, privileges |
| `tests/integration/diagnostico/test-isolation-counts.test.ts` | New | Criteria 1 and 2 | Version comparison and sales views with one test and one real order |
| `tests/integration/diagnostico/test-cleanup.test.ts` | New | Criteria 3 to 8 | The real job, real storage, ages moved with the service role |
| `tests/integration/diagnostico/test-isolation-handoff.test.ts` | New | Hand-off RF-02 to RF-03 | Real RF-01 and RF-02 routes into the counts and the cleanup |
| `tests/integration/diagnostico/retention-job.test.ts` | Modified | Existing job | The new report field in `the job answers only counts` and `a second run changes nothing` |
| `tests/integration/diagnostico/attempt-version-outcomes.test.ts` | Modified | Existing view | An attempt marked as a test has no row |
| `tests/integration/diagnostico/helpers.ts` | Modified | Shared helpers | `ageAttempt(db, attemptId, hours)`, `createTestOrderWithRecords(db, options)` (a test attempt with a test order, result, PDF in storage, delivery and token) |

## 5. API Contracts

No endpoint is added. The only interface that changes is the answer of the existing `GET /api/diagnostico/jobs/retention` (cron, `Authorization: Bearer <CRON_SECRET>`), which gets one new field. Existing fields and status codes do not change.

```json
{
  "deletions": { "processed": 0, "completed": 0, "pending": 0 },
  "notices": { "sent": 0, "failed": 0 },
  "unpaidAttemptsPurged": 0,
  "paidCustomersErased": 0,
  "requestsCleaned": 0,
  "testerChecksPurged": 0,
  "testDataPurged": { "attempts": 3, "orders": 3, "customers": 3, "pdfs": 2, "failures": 0 }
}
```

`testDataPurged` always has the five keys, all non-negative integers. It never holds an identifier, an e-mail, a name or a path. Errors keep the project's body `{ "error": { "code", "message" } }`: `401 UNAUTHORIZED` without the cron secret, `500 CONFIG_ERROR` and `500 INTERNAL_ERROR` as today. A failure of the new step is **not** an HTTP error: it is counted in `failures` (see Error Handling).

### Public functions

```ts
// lib/diagnostico/test-data-cleanup.ts (server only)
type TestDataReport = { attempts: number; orders: number; customers: number; pdfs: number; failures: number }
type TestDataDeps = { removePdfs?: (db: Db, orderIds: string[]) => Promise<void> }
purgeTestData(db: Db, deps?: TestDataDeps): Promise<TestDataReport>   // never throws

// lib/diagnostico/constants.ts
TEST_DATA_RETENTION_HOURS = 72
TEST_DATA_GRACE_HOURS = 24
RETENTION_BATCH.testAttempts = 100
```

`purgeTestData` calls the plan with `RETENTION_BATCH.testAttempts`, the two hour constants, then `removePdfs` (default `removeDiagnosisPdfs`) with the listed order ids, then the purge. A throw or an error at any step returns `failures: 1` after one `recordAutomationError(db, null, "RETENTION_FAILED", "Test data could not be removed (STORAGE|DATABASE).")`. When the plan reports forced orders, it records one `recordAutomationError(db, null, "TEST_DATA_FORCED", "Test orders still in flight were deleted after the grace period.", { count })`.

### RPC `test_data_plan(p_limit integer, p_hours integer, p_grace_hours integer) returns jsonb`

Read only. Returns `{ "attempts": ["<uuid>", ...], "pdf_orders": ["<uuid>", ...], "forced_orders": <integer> }`. Selects at most `p_limit` attempts with `is_test`, `created_at < now() - p_hours hours`, no non-test order that is `APPROVED`, `PROCESSING` or `DELIVERED` or has a `PAID` payment, and either no order in `APPROVED` or `PROCESSING` or `created_at < now() - (p_hours + p_grace_hours) hours`; oldest first. `pdf_orders` are the orders of those attempts whose `results.pdf_path` is set. `forced_orders` counts the orders of the selected attempts that are still `APPROVED` or `PROCESSING`. Callable by the service role only.

### RPC `purge_test_data(p_attempts uuid[], p_hours integer, p_grace_hours integer) returns jsonb`

Takes the `approve:<orderId>` advisory lock of every order of the given attempts (ordered by id), then repeats the selection conditions above for each id and ignores the ids that no longer qualify (not a test, too young, a paid non-test order, an order in flight inside the grace period). For the qualifying ids it deletes the orders (their payments, results, deliveries and tokens go by cascade), the attempts (consent records and answers go by cascade) and the customers left with no attempt. Returns `{ "attempts": <integer>, "orders": <integer>, "customers": <integer> }` (the numbers actually deleted). Idempotent: a second call with the same ids returns zeros. Callable by the service role only.

## 6. Data Model

Migration `supabase/migrations/20260101000022_test_isolation.sql`. Conventions followed: snake_case, `security_invoker` views with privileges revoked and `select` granted to `service_role`, `revoke all ... from public, anon, authenticated` on functions, one transaction, no change to a column or a table. After it, run `npm run db:types`. Apply it only to the session database created with `npm run db:sandbox -- create`; never to the shared `postgres` database without the owner's approval (project rule; this migration alters a view, so it is not covered by the pre-authorization for purely additive migrations).

```sql
-- 1. Selects the due test attempts without scanning every attempt.
create index purchase_attempts_test_created_idx
  on public.purchase_attempts (created_at) where is_test;

-- 2. The version comparison ignores tests: same columns, same order, one more filter.
create or replace view public.attempt_version_outcomes with (security_invoker = true) as
select pa.id as attempt_id, qv.id as version_id, qv.version, f.started_at,
       exists (select 1 from public.orders o where o.attempt_id = pa.id) as reached_checkout
from public.purchase_attempts pa
join lateral ( ... unchanged ... ) f on true
join public.questionnaire_versions qv on qv.id = f.version_id
where not pa.is_test;

-- 3. The only source of orders, payments and revenue figures.
create view public.sales_orders with (security_invoker = true) as
select o.id, o.attempt_id, o.amount_cents, o.status, o.failure_reason,
       o.approved_at, o.delivered_at, o.created_at
from public.orders o where not o.is_test;

create view public.sales_payments with (security_invoker = true) as
select p.id, p.order_id, p.provider, p.status, p.amount_cents, p.paid_at, p.created_at
from public.payments p join public.orders o on o.id = p.order_id where not o.is_test;

revoke all on public.sales_orders, public.sales_payments from public, anon, authenticated;
grant select on public.sales_orders, public.sales_payments to service_role;

-- 4. Functions (bodies described, not written here)
create function public.test_data_plan(p_limit integer, p_hours integer, p_grace_hours integer)
returns jsonb language plpgsql stable as $$ ... $$;
create function public.purge_test_data(p_attempts uuid[], p_hours integer, p_grace_hours integer)
returns jsonb language plpgsql as $$ ... $$;
revoke all on function public.test_data_plan(integer, integer, integer) from public, anon, authenticated;
revoke all on function public.purge_test_data(uuid[], integer, integer) from public, anon, authenticated;
```

`create or replace view` keeps the existing grants and the column list (`attempt_id`, `version_id`, `version`, `started_at`, `reached_checkout`); the two new views are granted explicitly because they are new objects. Relationships: no new table, column or constraint. The deletes rely on the existing cascades (`payments`, `results`, `deliveries`, `result_tokens` on `orders`; `consent_records` and `answers` on `purchase_attempts`; `purchase_attempts` on `customers`) and on the fact that `orders.attempt_id` is `on delete set null`, so `purge_test_data` deletes the orders explicitly before the attempts (as `purge_unpaid_attempts` does). `automation_errors.order_id` and `tester_access_checks.attempt_id` are `on delete set null` and survive, without personal data. Only the existing `orders_attempt_idx` is used to read the orders of an attempt.

## 7. Testing Strategy

**Acceptance tests.** Criteria numbered in the order of PRD Section 9, RF-03. "Proof" is `fake` for all of them: no model provider, agent or external service is involved. The integration tests run against the local Supabase database and its real storage bucket, with the real retention handler and the real RF-01 and RF-02 routes.

| # | Criterion (PRD Section 9) | Test | Proof |
|---|---|---|---|
| 1 | One test order and one real order in the same period: the version comparison counts only the real attempt | `test-isolation-counts.test.ts` :: `the version comparison counts only the real attempt and not the test attempt`; `attempt-version-outcomes.test.ts` (modified) :: `has no row for an attempt marked as a test`; `test-isolation-sql.test.ts` :: `attempt_version_outcomes keeps its columns for real attempts` | fake |
| 2 | One test order and one real order: any count of orders, payments or revenue gives the test order 0 orders and R$ 0,00 | `test-isolation-counts.test.ts` :: `sales_orders and sales_payments hold the real order and not the test order`, `a sum of amount_cents over sales_orders ignores the test order`; `test-isolation-sql.test.ts` :: `the sales views are not readable with the anonymous key`; `sales-views-guard.test.ts` :: `no code counts or sums orders or payments outside the sales views` | fake |
| 3 | A test attempt older than 72 hours: attempt, customer, answers, order, diagnosis, PDF, result links and deliveries are deleted by the retention routine | `test-cleanup.test.ts` :: `the job deletes a test attempt older than 72 hours with its customer, answers, consent, order, result, delivery, token and stored PDF`; `test-isolation-sql.test.ts` :: `purge_test_data deletes the orders before the attempts and the customer left alone` | fake |
| 4 | A real attempt older than 72 hours is not deleted by this cleanup | `test-cleanup.test.ts` :: `a real attempt older than 72 hours is not touched by the test cleanup`, `a test attempt that owns a paid order is kept whole`; `test-isolation-sql.test.ts` :: `purge_test_data skips an id that is not a test`, `test_data_plan never lists a real attempt` | fake |
| 5 | A customer with a test attempt and a real attempt: the test attempt goes, the customer and the real attempt stay | `test-cleanup.test.ts` :: `a customer with a test attempt and a real attempt keeps the customer record and the real attempt`; `test-isolation-sql.test.ts` :: `purge_test_data deletes a customer only when no attempt is left` | fake |
| 6 | A test attempt of 71 hours is not deleted yet | `test-cleanup.test.ts` :: `a test attempt of 71 hours is not deleted and one of 73 hours is`; `test-isolation-sql.test.ts` :: `test_data_plan respects the hours it is given` | fake |
| 7 | A deleted test order: opening its result link shows the usual expired-or-invalid message | `test-cleanup.test.ts` :: `the result link of a deleted test order is invalid` (calls `loadResultByToken` with the token of the deleted order and expects `invalid`); browser script steps 3 and 4 | fake |
| 8 | A run of the cleanup records the number of deleted records without their content | `test-cleanup.test.ts` :: `the job answer carries the counts of the test cleanup and no content`; `retention-job.test.ts` (modified) :: `the job answers only counts`; `test-data-cleanup.test.ts` :: `the result and the log line hold counts only`; `no-personal-data-in-logs.test.ts` (existing, unchanged) | fake |

Extra tests for the rules of Section 1 that no criterion names (they protect the failure cases):
- `tests/unit/diagnostico/test-data-cleanup.test.ts`: `the plan runs first, then the PDF removal, then the purge`, `a failure in the PDF removal skips the purge and counts one failure`, `a failure in the purge counts one failure and records a RETENTION_FAILED automation error without data`, `an empty plan removes nothing and calls no purge`, `forced orders record one TEST_DATA_FORCED automation error with a count only`, `purgeTestData never throws`.
- `tests/unit/diagnostico/sales-views-guard.test.ts`: `no code counts or sums orders or payments outside the sales views` (reads the source of `app`, `lib`, `scripts` and `components`, ignores `database.types.ts`, the migrations and the tests, and fails on `count:` or `head: true` options, or on `count(`, `sum(` over `orders` or `payments`, in the same statement as `.from("orders")` or `.from("payments")`; a heuristic, like `no-personal-data-in-logs.test.ts`), `the version comparison reads only attempt_version_outcomes` (existing `quiz-compare-script.test.ts` stays green).
- `tests/unit/diagnostico/constants.test.ts` (modified): `the test data retention is 72 hours with 24 hours of grace`, `the test attempts batch is 100`.
- `tests/integration/diagnostico/test-cleanup.test.ts`: `a test order still PROCESSING at 73 hours is deferred and deleted by the next run once it is DELIVERED`, `a test order still PROCESSING at 97 hours is deleted and one TEST_DATA_FORCED error is recorded`, `a failure removing the PDFs leaves every row in place and the next run finishes`, `the job respects the batch size of test attempts`, `a second run changes nothing`, `a failure in the test cleanup does not stop the other retention steps` (uses `deps.removePdfs` that throws and checks that `unpaidAttemptsPurged` of a seeded unpaid attempt is still counted).
- `tests/integration/diagnostico/test-isolation-sql.test.ts`: `test_data_plan lists the PDF orders and the forced orders`, `purge_test_data is idempotent`, `purge_test_data waits for the lock of an order being approved` (two concurrent calls leave one consistent result), `an unpaid Pix order of a test attempt is deleted with it`, `both functions are not callable with the anonymous or authenticated key`, `the new index exists and is partial`.
- `tests/integration/diagnostico/helpers.ts` (modified): `ageAttempt(db, attemptId, hours)` moves `purchase_attempts.created_at` back by that many hours with the service role (as `expireAttempt` does for `expires_at`); `createTestOrderWithRecords(db, options)` builds a test attempt with 15 answers, a consent record, a test order in the given status, and, when asked, a result with a stored PDF, a delivery and a token (reusing `createTestAttemptWithAnswers` and `addDiagnosisRecords`).

**Hand-off tests (cross-feature).** PRD cross-feature criterion 2: "Given a test order created by RF-02, when RF-03 counts orders and runs the cleanup, then the order is excluded from the figures and deleted after 72 hours, and a real order created in the same period is not". RF-03 is the **consumer** of RF-02:
- `tests/integration/diagnostico/test-isolation-handoff.test.ts` :: `a test order created through the real RF-01 and RF-02 routes is excluded from the figures and deleted after 72 hours, and a real order created in the same period is not`. Nothing between them is mocked: the real `POST /api/diagnostico/attempts` handler registers with the secret and an allowed e-mail (RF-01), the answers are saved through the real answers route, the real `POST /api/diagnostico/checkout/test` handler creates the order (RF-02), a real order with a payment is created beside it with `createOrderWithPayment`, then the version comparison and the sales views are read, the ages are moved with `ageAttempt`, and the real retention handler runs; the assertions are the ones of criteria 1, 2 and 3 on the order that RF-02 made, and that the real order and its customer are still there.
- `tests/integration/diagnostico/test-isolation-handoff.test.ts` :: `the test order made by RF-02 is deferred while it is still generating and deleted after it is delivered` (the generation hook of the route is replaced only to keep the order `APPROVED`, as `test-order-route.test.ts` does).

The first cross-feature criterion (RF-01 to RF-02) does not involve RF-03; the part of criterion 2 where RF-02 is the provider is the test above.

**Live check:** not applicable. No criterion depends on a model provider or an agent, no charge or e-mail is created, and the storage used is the local Supabase storage. The real behavior in production is covered by the report of the first run (see residual risks).

**Verification script** (followed by `verify-feature` with `playwright-cli` against the running app). Start: local Supabase running, a session database prepared with the migrations including `...022`, `.env.local` with the RF-01 settings `TESTER_ACCESS_SECRET` (throwaway, 32 or more characters, never printed; refer to it as `<secret>`) and `TESTER_ACCESS_EMAILS` (`<allowed>`), a throwaway `CRON_SECRET` passed on the command line (`<cron>`), the e-mail provider in its simulated mode, the dev server on the port of `.env.local`, viewport 360 x 640, a clean browser profile, questionnaire version 2 published. `<other>` is a non-listed address. Database changes (moving `created_at` back) are made only on the session database, with the service role from a throwaway script.

1. Run `npm run quiz:compare -- --json` and keep the figures `<before>` (criteria 1 and 2 baseline).
2. Open `/diagnostico-estilo?teste=<secret>`, register with `<allowed>`, answer the 15 questions, tap "RECEBER MEU DIAGNÓSTICO", wait for the result page and copy its address `<result-1>`. Expect the usual result page. Run `npm run quiz:compare -- --json` again: expect the same figures as `<before>`. In the database: `sales_orders` has no row for the order, and the order has `is_test = true`. (Criteria 1 and 2)
3. In the session database move `created_at` of that attempt back 73 hours. Call `GET /api/diagnostico/jobs/retention` with `Authorization: Bearer <cron>`. Expect `200`, `testDataPurged.attempts` at least 1, the other keys unchanged in meaning, and no name, e-mail or identifier in the answer. In the database: no attempt, order, result, delivery or token left for that customer, and the PDF is gone from the bucket. (Criteria 3 and 8)
4. Open `<result-1>`. Expect the message "Este link expirou ou não é válido. Peça um novo link." and the button "Pedir novo link"; at 360 px no horizontal scroll; tapping the button goes to the page that asks for a new link. (Criterion 7)
5. Boundary: register a second test attempt with `<allowed>` and finish it up to the result page `<result-2>`, move its `created_at` back 71 hours, call the retention route. Expect `testDataPurged.attempts` to be 0 for it, and `<result-2>` still shows the result. Then move it back to 73 hours and call the route again. Expect it deleted and `<result-2>` showing the expired message. (Criterion 6)
6. Real data: in a new session register with `<other>` and the link with `<secret>`, answer the 15 questions, tap "RECEBER MEU DIAGNÓSTICO", and reach the Pix screen. Move that attempt's `created_at` back 100 hours (not its `expires_at`) and call the retention route. Expect the Pix order and the customer to be unchanged in the database. (Criterion 4; the 7-day unpaid purge of RF-09 is not triggered by this)
7. Error and boundary states: call the retention route without the secret and with a wrong one. Expect `401` and no change. Call it twice in a row. Expect the second answer to have zeros in `testDataPurged`. (Criterion 8; error states)

Criteria 2, 4, 5 and 8 also have unit and integration proof; the script covers the parts a user or the developer sees. Criterion 5 (a customer with both attempts) cannot be produced through the product, because every registration creates a new customer record, so it is proven only in the integration tests.

**Test data and fixtures.** Integration tests create throwaway customers with `example.com` e-mails, mark attempts and orders through the helpers, move timestamps with the service role, put a small PDF in the `diagnostics` bucket for the orders that need one, and delete in `afterAll` the customers they create, the PDFs of their orders and the `tester:` and `attempt:` keys of `rate_limits` (as `retention-job.test.ts` and `test-order-route.test.ts` do). `test-isolation-counts.test.ts` and the hand-off compare figures before and after, because the shared database may hold other data. The retention job is global and oldest first, so `test-cleanup.test.ts` drains it with a bounded loop before asserting (as `retention-job.test.ts` does with `drain`). The suite must pass with questionnaire version 1 published and with version 2 published (the two-configuration rule; the version comparison test uses `makeVersionOneLive`), and must not run while another session runs integration tests on the same database (`tests/setup/clean-detached-orders.ts` removes orders without an attempt).

**Not tested here.** The real production run of the cron; the load of the cleanup with thousands of test attempts (the batch limit and the partial index bound it); the sales screen of the admin panel (RF-10); the e-mail provider and the Pix provider (not used); the registration and the secret (RF-01) and the test order creation (RF-02), already verified.
