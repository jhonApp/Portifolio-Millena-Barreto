# RF-02. Payment-free Test Order: Technical Specification

PRD: docs/prd/PRD-Tester-Access-Link.md · Scope covered: full feature (the PRD has no Core/Full split) · Complexity: medium (one migration with a new SQL function, one new route, one new screen, one change in the delivery path; the most security-sensitive point is that it approves an order without a payment)

## 1. Technical Overview

**What.** An attempt marked as a test by RF-01 (`purchase_attempts.is_test`) skips the Pix. The checkout page `/diagnostico-estilo/checkout` stays the only address: the server page reads the mark from the database and renders either the normal Pix checkout or a "Modo teste: pagamento dispensado" screen. The test screen calls a new route, `POST /api/diagnostico/checkout/test`, which asks a new SQL function, `create_test_order`, to create the order already `APPROVED` and marked as a test, with no charge and no `payments` row, and then starts the real generation once. From there the real path runs unchanged: generation, PDF, e-mail delivery, waiting screen and result page. The only visible difference outside the test screen is the e-mail subject, which starts with `"[TESTE] "`.

**Why.** Millena must review the real product in production without paying, but a way to approve an order without a payment is exactly what must never be reachable by anyone else. So the decision "this attempt is a test" is taken only in the database, inside the function that creates the order, from a mark that RF-01 wrote once and that cannot change; nothing the browser sends can turn a normal attempt into a test, and the browser never receives the mark. The test order carries its own mark (`orders.is_test`) so RF-03 can exclude and clean it without joining to the attempt, and so the delivery can set the subject from the order alone.

**Scope.**

**Included:**
- The order mark: column `orders.is_test` (`boolean not null`, default `false`), set only by `create_test_order`, immutable after creation (Provides, used by RF-03).
- The SQL function `create_test_order`, which checks the attempt mark, the 15 answers and the expiry, and creates the approved order and its result token hash in one transaction, idempotently.
- The route `POST /api/diagnostico/checkout/test` and the generation start, once per order.
- The server branch in the checkout page and the client screen `TestCheckout` (the "Modo teste" screen, then the existing waiting screen and the move to the result).
- The `"[TESTE] "` prefix on the subject of the diagnosis e-mail of a test order.
- Input contract (Consumes): the tester mark of the attempt, `purchase_attempts.is_test`, from RF-01. It is read on the server only (page and SQL function).
- Output contract (Provides), used by RF-03: the test mark of the order, `orders.is_test`, created together with the order of a test attempt.
- Cross-cutting concern: the order mark is consumed by RF-03 (figures and the 72-hour cleanup). RF-02 only exposes it.

**Deferred:** none (the PRD has no Full Scope additions for RF-02).

**Excluded:** excluding tests from counts and from the version comparison, the 72-hour cleanup and the cleanup report (RF-03); any change to the registration, the questionnaire, the completion page, the Pix checkout, the webhook, the generation, the PDF, the body of the e-mail or the result page; the payment simulation of development, which stays off in production and is not used (PRD Section 7).

**Requirements / Business Rules** (PRD RF-02 Capabilities):
- Applies only to attempts with `is_test = true`. Every other attempt keeps the normal checkout, the Pix and the approval, unchanged.
- The order is created `APPROVED` with `approved_at = now()`, `amount_cents = 990` (the column requires `> 0`; the "R$ 0,00 in sales figures" is applied by RF-03 through `is_test`) and `is_test = true`. No charge is created with the payment provider and no `payments` row exists for it.
- The same steps as a real order follow: result token (hash stored, 30 days like a real one), `startGeneration`, `deliverDiagnosis`, retries, and the result page. The real generation runs: six scores, predominant and secondary style, text and PDF are the same as for a customer with the same answers.
- The e-mail goes to the address typed at registration with the PDF attached. The subject is `"[TESTE] " + "Seu diagnóstico de estilo chegou!"`. The HTML body, the `<title>`, the text body and the PDF do not change.
- The test screen shows `"Modo teste: pagamento dispensado"` and the loading line for at least 2 s (`TEST_MODE_MIN_MS`), then the existing waiting screen `"Estamos preparando seu diagnóstico…"`, which polls the payment check route and moves to the result by itself.
- Creation is idempotent: a repeated request for the same attempt returns the existing order (`created = false`) and starts no second generation.
- The authority is the database, never the request: the cookie identifies the attempt, `create_test_order` reads `is_test` itself, and the body is ignored.
- The route is rate limited with the same key as the Pix checkout (`checkout:<attemptId>`, 30 per hour) (inferred).

**Requirements / UX Flows** (PRD RF-02 Experience):
1. Millena finishes the 15 questions, sees the usual loading screens and the completion page with "RECEBER MEU DIAGNÓSTICO" (unchanged).
2. After the tap, the checkout page shows the same heading and the "Modo teste: pagamento dispensado" screen with the loading line. The price line, the benefit list, the Pix, the QR code and the line "Pagamento processado com segurança pela AbacatePay." are not shown (inferred).
3. After at least 2 s, once the order is approved, the screen changes to "Estamos preparando seu diagnóstico…" and then to the result page.
4. A few minutes later the e-mail "[TESTE] Seu diagnóstico de estilo chegou!" arrives with the PDF.
5. Repeating the whole test registers again with the allowed e-mail and creates a new test order.

**Error Handling** (PRD RF-02 Error Handling, plus cases from the code):

| Case | Detection | Response to the visitor | Recorded |
|---|---|---|---|
| Generation fails for a test order | The existing generation retry (30 s, 2 min, 10 min) | Nothing special; the waiting screen keeps polling | Same automation errors as a real order |
| E-mail cannot be sent | The existing delivery retries (1, 5, 15 min) | Result still readable | Delivery `FAILED`, order `FAILED`/`DELIVERY_FAILED`, visible to the developer with `is_test = true` |
| Attempt is not a test and `POST /checkout/test` is called by hand | `create_test_order` raises `NOT_A_TEST_ATTEMPT` | `409 NOT_A_TEST`; the page of a normal attempt already shows the Pix | Nothing; no order is created |
| Attempt cookie missing, invalid or attempt expired | `readAttemptId` is null, or `ATTEMPT_NOT_FOUND` | `403 FORBIDDEN` "Sua sessão expirou."; the screen goes to the existing expired path | Nothing |
| Fewer than 15 answers | `ANSWERS_INCOMPLETE` | `409 ANSWERS_INCOMPLETE`; the screen goes to the incomplete path | Nothing |
| The attempt already has an order with a charge | `CHECKOUT_CONFLICT` (inferred) | `409 CHECKOUT_CONFLICT` and the screen shows the generic error | Nothing |
| Same attempt approved twice (reload, double tap, two tabs) | Advisory lock and existing order | Same answer, `created = false` | One order, one token, one generation |
| Starting the generation throws | The hook throws after the order is approved | `200`; the order stays `APPROVED` for the existing reprocess path | `recordAutomationError(..., "START_GENERATION")`, like the webhook |
| Network or `500` error on the screen | `fetch` rejects or `!response.ok` | "Algo deu errado" with "Tentar novamente", like the Pix screen | One fixed log line, no data |

## 2. Architecture Impact

**Affected components:**
- `supabase/migrations/20260101000021_test_order.sql` (new)
- `lib/diagnostico/database.types.ts` (generated), `lib/diagnostico/constants.ts`
- `lib/diagnostico/test-order.ts` (new, server only), `lib/diagnostico/test-order-state.ts` (new, client safe)
- `app/api/diagnostico/checkout/test/route.ts`, `app/api/diagnostico/checkout/test/handler.ts` (new)
- `app/diagnostico-estilo/checkout/page.tsx`, `components/Diagnostico/TestCheckout.tsx` (new)
- `lib/diagnostico/diagnosis-email.ts`, `lib/diagnostico/delivery.ts`
- `tests/integration/diagnostico/helpers.ts` (new helper)

**Diagram:**

```mermaid
flowchart LR
    Done["Completion page"] -->|"RECEBER MEU DIAGNÓSTICO"| Page["checkout/page.tsx"]
    Page -->|"reads is_test"| Lib["test-order.ts"]
    Lib --> Att[("purchase_attempts.is_test")]
    Page -->|"is_test false"| Pix["Checkout.tsx (Pix)"]
    Page -->|"is_test true"| Screen["TestCheckout.tsx"]
    Screen -->|"POST /api/diagnostico/checkout/test"| Handler["test/handler.ts"]
    Handler --> Lib
    Lib -->|"rpc create_test_order"| Fn[("SQL function")]
    Fn --> Ord[("orders.is_test, status APPROVED")]
    Fn --> Tok[("result_tokens hash")]
    Handler -->|"created only"| Gen["startGeneration"]
    Gen --> Deliv["deliverDiagnosis"]
    Deliv -->|"reads orders.is_test"| Mail["subject [TESTE] prefix"]
    Screen -->|"polls payment/check"| Wait["existing waiting screen"]
    Ord -.->|"read by RF-03"| Next["RF-03"]
```

**Patterns followed** (observed in the code):
- Atomic order logic in a SQL function with advisory lock per attempt and `revoke all ... from public, anon, authenticated`: `supabase/migrations/20260101000008_checkout.sql` (`begin_checkout`), `...000009_payment_confirmation.sql` (`approve_order`).
- Immutable flag by trigger with the trigger function revoked: `supabase/migrations/20260101000020_tester_access.sql` (`forbid_is_test_change`).
- Route handler in `handler.ts` shared by thin `route.ts`, signed-cookie identification, `noStore`, `apiError`, per-attempt rate limit with `hitRateLimit`: `app/api/diagnostico/checkout/handler.ts`.
- Approval followed by `startGeneration(orderId, token)` with the plain token held in memory only, hash stored, failure recorded with `recordAutomationError`: `lib/diagnostico/payment-confirmation.ts`.
- Server page that reads the attempt through `getSupabaseAdmin()` and `cookies()` and is `force-dynamic`: `app/diagnostico-estilo/checkout/page.tsx`.
- Client screen states, focus on the heading, polling of `/payment/check`, `goToResult` through `/result/link`: `components/Diagnostico/Checkout.tsx`; loading line component `components/Diagnostico/LoadingLine.tsx` and constants in `lib/diagnostico/loading.ts`; waiting texts in `lib/diagnostico/checkout-state.ts` (`TITLE_PREPARING`, `PAYMENT_CHECK_INTERVAL_MS`).
- Pure e-mail template: `lib/diagnostico/diagnosis-email.ts`; one send per order: `lib/diagnostico/delivery.ts`.
- Payment simulation only outside production and only when enabled: `lib/diagnostico/payment-simulation.ts` (guarded by `payment-simulation.test.ts`).
- Integration tests call route handlers with `new Request(...)` and the service-role client; the `server-only` package is stubbed in Vitest: `tests/integration/diagnostico/*`, `tests/setup/server-only-stub.ts`.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Which screen the server shows (user decision) | One address, `/diagnostico-estilo/checkout`; the server page branches on `is_test`; `POST /checkout/test` re-reads the mark | A separate `/checkout-teste` address with a redirect | The mark never leaves the server and any hand-typed address shows the normal checkout. Cost: the page needs one extra read |
| How the order is approved (user decision) | `create_test_order` creates the order directly as `APPROVED`, checks `is_test` in SQL, no `payments` row | Create `PENDING` and approve with a second function; reuse `approve_order` with a fake charge | One transaction and no window with a `PENDING` order without a charge. `approve_order` cannot be reused because it needs a charge. Cost: a second approval path, kept tiny and tested |
| Time of the test screen (user decision) | The route runs on mount; the screen stays at least 2 s (`TEST_MODE_MIN_MS`), then moves to the waiting screen | No minimum; a "Continuar" button | The notice can be read without adding a tap. Cost: up to 2 s of fixed wait |
| Where the mark of the order lives | `orders.is_test`, immutable by trigger | Join to `purchase_attempts` | RF-03 and the delivery need no join and the order is self-describing. Cost: one more column |
| Order amount | `amount_cents = 990` kept; RF-03 counts tests as R$ 0,00 by `is_test` | Store `0` | The column check is `> 0` and changing it would touch real orders. Cost: a raw sum over `orders` would include tests until RF-03 |
| Subject prefix | `renderDiagnosisEmail` takes `testMode` and prefixes the subject only; `deliverDiagnosis` reads `orders.is_test` | A different template; a prefix in the provider | The body and the PDF stay identical (PRD). Cost: one new field in a pure function |
| Reuse of the waiting and result path | `TestCheckout` polls the existing `/payment/check` and `/result/link` | New routes for tests | Those routes already treat any `APPROVED` order. Cost: a few lines of the polling code are repeated in `TestCheckout` instead of extracted, so the real checkout is not touched (inferred) |

**Assumptions** (inferences are marked `(inferred)` above; this list gathers them and names their source):
1. The route is `POST /api/diagnostico/checkout/test` and the function is `create_test_order(p_attempt uuid, p_amount integer, p_token_hash text)` (inferred names; user decisions on behavior).
2. Errors of the function are `ATTEMPT_NOT_FOUND`, `ANSWERS_INCOMPLETE`, `NOT_A_TEST_ATTEMPT` and `CHECKOUT_CONFLICT` (inferred; the first two mirror `begin_checkout`).
3. `CHECKOUT_CONFLICT` is raised when the attempt has an order with a `payments` row that is not paid; a `PENDING` order without a charge is removed first, like `begin_checkout` does (inferred).
4. A test order already `FAILED` (generation or delivery) is returned as `existing`, not replaced: the existing retry and reprocess paths own it (inferred).
5. The result token of a test order lives 30 days, like a real one; RF-03 deletes the data after 72 hours (PRD RF-02 Capabilities, "inferred" there).
6. The route reuses the limit key `checkout:<attemptId>`, 30 per hour (inferred).
7. The test screen drops the price, the benefits and the provider line (inferred from the PRD text "instead of the Pix").
8. A direct `POST /api/diagnostico/checkout` from a test attempt still creates a Pix like today; RF-02 does not change the Pix route (inferred; PRD Section 7 forbids changes for real customers, and a test attempt that asks for a Pix gets a real one).
9. `TEST_MODE_TITLE = "Modo teste: pagamento dispensado"` is used verbatim from the PRD.
10. No new setting is needed: the access is the RF-01 mark.

**Traceability.** PRD RF-02 Consumes → Section 1 (input contract), Sections 5 and 6 (function reads `is_test`). Provides → Section 1 (output contract) and Section 6 (`orders.is_test`). Capabilities → Section 1 Business Rules, Sections 4 to 6. Experience → Section 1 UX Flows and the verification script. Error Handling → Section 1 Error Handling. Section 9 RF-02 criteria 1 to 8 and the cross-feature criterion (RF-02 as consumer of RF-01) → Section 7; the part of the cross-feature criterion where RF-02 is the provider (RF-03) → pointer in Section 7. Candidate ADR: "an order is approved without a charge only by a SQL function that reads the attempt mark itself" (structural decision with a security trade-off).

**Residual risks (not testable in the repository).**
- Anyone who can register as a test (secret plus an allowed e-mail) can create free orders; that is the purpose of the feature and its protection is RF-01 (secret, list, rate limit, records).
- The first real e-mail with "[TESTE]" through the real provider is not proven here (see Section 7, Live check).

## 4. Component Overview

### Data

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `supabase/migrations/20260101000021_test_order.sql` | New | Order mark and the approval without a charge | Add `orders.is_test` and its immutability trigger; create `create_test_order`; revoke execution from browser roles |
| `lib/diagnostico/database.types.ts` | Modified (generated) | Types of the new column and function | Regenerate with `npm run db:types` after the migration is applied to the session database |

### Backend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/test-order.ts` | New | Server logic of the test order | `isTestAttempt(db, attemptId)`, `createTestOrder(db, attemptId, startGeneration?)` (token, rpc, generation start once, automation error), `TestOrderError` with the four codes |
| `lib/diagnostico/test-order-state.ts` | New | Client-safe constants | `TEST_MODE_TITLE`, `TEST_MODE_MIN_MS` (2000), `TEST_MODE_ERROR`, `remainingTestScreenMs(startedAt, now)` |
| `app/api/diagnostico/checkout/test/route.ts` | New | Thin route | Exports `POST`, delegates to the handler |
| `app/api/diagnostico/checkout/test/handler.ts` | New | Route handler | Cookie attempt, rate limit, `createTestOrder`, error mapping, `Cache-Control: no-store` |
| `lib/diagnostico/diagnosis-email.ts` | Modified | E-mail template | `TEST_SUBJECT_PREFIX = "[TESTE] "`; `DiagnosisEmailInput.testMode?` prefixes only the subject |
| `lib/diagnostico/delivery.ts` | Modified | E-mail delivery | Read `orders.is_test` in `loadRecipient` and pass `testMode` to the template |

### Frontend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `app/diagnostico-estilo/checkout/page.tsx` | Modified | Checkout page | After the access check, call `isTestAttempt`; render `TestCheckout` for a test attempt (no price line, benefits or provider line) and the unchanged page otherwise |
| `components/Diagnostico/TestCheckout.tsx` | New | "Modo teste" screen | Call the route on mount once, keep the title and `LoadingLine` for `TEST_MODE_MIN_MS`, then show `TITLE_PREPARING` and poll `/payment/check` until the result is ready, then `goToResult`; error with "Tentar novamente"; redirects on `403` and `409 ANSWERS_INCOMPLETE` like `Checkout.tsx` |

`app/diagnostico-estilo/concluido/page.tsx`, `components/Diagnostico/CheckoutLink.tsx`, `components/Diagnostico/Checkout.tsx`, the Pix route, `payment/check`, `result/link` and `lib/diagnostico/payment-simulation.ts` are deliberately **not** modified.

### Tests

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/test-order-state.test.ts` | New | Screen timing | Constants and the remaining-time rule |
| `tests/unit/diagnostico/test-checkout-view.test.ts` | New | Screen markup | Title, loading line, no Pix, no price |
| `tests/unit/diagnostico/diagnosis-email.test.ts` | Modified | Template | The test subject prefix and the unchanged body |
| `tests/unit/diagnostico/test-order-guard.test.ts` | New | Static guards | No simulation, no gateway, no request data in the test route; the browser code never reads `is_test` |
| `tests/integration/diagnostico/test-order-sql.test.ts` | New | SQL contract | Function guards, idempotency, concurrency, immutability |
| `tests/integration/diagnostico/test-order-route.test.ts` | New | Route behavior | Criteria 1, 2, 5, 6, 7 through the real handler |
| `tests/integration/diagnostico/test-order-generation.test.ts` | New | Generation parity | Criterion 3 with the real generation |
| `tests/integration/diagnostico/delivery.test.ts` | Modified | Delivery | Criterion 4 with the recording provider |
| `tests/integration/diagnostico/test-order-handoff.test.ts` | New | Hand-off RF-01 to RF-02 | Real registration route, then the test order |
| `tests/integration/diagnostico/helpers.ts` | Modified | Shared helpers | `createTestAttemptWithAnswers` (a test attempt with 15 answers) |

## 5. API Contracts

### `POST /api/diagnostico/checkout/test` (new)

No request body is read. The attempt is identified only by the signed attempt cookie. Responses carry `Cache-Control: no-store`.

Response for a test attempt, first call (`201`) and any repeat (`200`):

```json
{ "state": "approved", "orderId": "3f9a1c2e-5d4b-4e8a-9c17-0b6d2a8e4f10", "created": true }
```

Errors use the project's body `{ "error": { "code", "message", "fields"? } }`:

| Status | Code | When |
|---|---|---|
| 403 | `FORBIDDEN` | No valid cookie, or the attempt expired (`ATTEMPT_NOT_FOUND`); message "Sua sessão expirou." |
| 409 | `NOT_A_TEST` | The attempt is not a test (message "Indisponível."); nothing is created |
| 409 | `ANSWERS_INCOMPLETE` | Fewer than 15 answers; message "Faltam algumas respostas para concluir." |
| 409 | `CHECKOUT_CONFLICT` | The attempt already has an order with a charge |
| 429 | `RATE_LIMITED` | More than 30 requests per hour for the attempt, with `Retry-After` |
| 500 | `CONFIG_ERROR`, `INTERNAL_ERROR` | As in the Pix route |

The response never contains the mark of the attempt beyond the fact that the call worked, and nothing about the secret or the list.

### Public functions

```ts
// lib/diagnostico/test-order.ts (server only)
isTestAttempt(db, attemptId: string): Promise<boolean>
createTestOrder(
  db, attemptId: string,
  startGeneration?: (orderId: string, token: string) => Promise<void>,
): Promise<{ created: boolean; orderId: string }>
type TestOrderErrorCode = "ATTEMPT_NOT_FOUND" | "ANSWERS_INCOMPLETE" | "NOT_A_TEST" | "CHECKOUT_CONFLICT"

// lib/diagnostico/test-order-state.ts (client safe)
TEST_MODE_TITLE = "Modo teste: pagamento dispensado"
TEST_MODE_MIN_MS = 2000
remainingTestScreenMs(startedAt: number, now: number): number   // 0 when the minimum has passed

// lib/diagnostico/diagnosis-email.ts
TEST_SUBJECT_PREFIX = "[TESTE] "
DiagnosisEmailInput.testMode?: boolean   // true: subject = TEST_SUBJECT_PREFIX + EMAIL_SUBJECT
```

`createTestOrder` generates a 32-byte token (`randomBytes(32).toString("base64url")`), passes only `hashToken(token)` to the function, and calls `startGeneration(orderId, token)` only when `created` is true. A throw from the hook is recorded with `recordAutomationError(db, orderId, "START_GENERATION", ...)` and does not fail the request.

### RPC `create_test_order(p_attempt uuid, p_amount integer, p_token_hash text) returns jsonb`

Returns `{ "state": "created" | "existing", "order_id": "<uuid>" }`. Raises `ATTEMPT_NOT_FOUND` (attempt missing or expired), `NOT_A_TEST_ATTEMPT` (`is_test` is false), `ANSWERS_INCOMPLETE` (as in `begin_checkout`) and `CHECKOUT_CONFLICT`. Takes `pg_advisory_xact_lock(hashtext('checkout:' || p_attempt::text))`, the same lock as `begin_checkout`, so a test order and a Pix order of one attempt can never be created at the same time. Callable by the service role only.

## 6. Data Model

Migration `supabase/migrations/20260101000021_test_order.sql` (next free number after `...020_tester_access.sql`). Conventions followed: snake_case, `boolean not null default false`, trigger plus revoked trigger function for an immutable flag, `revoke all ... from public, anon, authenticated`.

```sql
-- Test mark of an order: set only by create_test_order, immutable afterwards.
alter table public.orders
  add column is_test boolean not null default false;

create function public.forbid_order_is_test_change() returns trigger
language plpgsql as $$
begin
  if new.is_test is distinct from old.is_test then
    raise exception 'orders.is_test cannot change after the order is created';
  end if;
  return new;
end $$;
create trigger orders_is_test_immutable
  before update of is_test on public.orders
  for each row execute function public.forbid_order_is_test_change();
revoke all on function public.forbid_order_is_test_change() from public, anon, authenticated;

-- Creates the approved order of a test attempt, with no charge. Idempotent.
create function public.create_test_order(p_attempt uuid, p_amount integer, p_token_hash text)
returns jsonb
language plpgsql as $$ ... $$;
-- Body (described, not written here): lock as begin_checkout; read expires_at and is_test of the
-- attempt (ATTEMPT_NOT_FOUND when missing or expired; NOT_A_TEST_ATTEMPT when not is_test);
-- answers check as begin_checkout (ANSWERS_INCOMPLETE); if an order of the attempt is
-- APPROVED, PROCESSING, DELIVERED or FAILED with is_test, return state existing; delete a PENDING
-- order without a payment; raise CHECKOUT_CONFLICT when a PENDING order with a payment remains;
-- insert orders (attempt_id, amount_cents, status APPROVED, approved_at now(), is_test true);
-- insert result_tokens (order_id, token_hash, expires_at now() + 30 days); return state created.
revoke all on function public.create_test_order(uuid, integer, text) from public, anon, authenticated;
```

Relationships and indexes: no new table and no new index. `orders.is_test` has no index here: RF-03 adds the one its cleanup and counts need. `orders_one_pending_per_attempt` (unique, `status = 'PENDING'`) is untouched; a test order is never `PENDING`. A normal order keeps `is_test = false` by default, so every existing helper that inserts orders directly (`createOrder`, `createOrderWithPayment` in `tests/integration/diagnostico/helpers.ts`) keeps working. After the migration run `npm run db:types`. Apply the migration only to the session database created with `npm run db:sandbox -- create`; never to the shared `postgres` database without the owner's approval (project rule).

## 7. Testing Strategy

**Acceptance tests.** Criteria numbered in the order of PRD Section 9, RF-02. "Proof" is `fake` for all of them: no model provider, agent or external service is involved, the gateway of the Pix is never called, and the integration tests run against the local Supabase database with the real route handler and the recording e-mail provider.

| # | Criterion (PRD Section 9) | Test | Proof |
|---|---|---|---|
| 1 | Test attempt with 15 answers taps "RECEBER MEU DIAGNÓSTICO": the "Modo teste" screen with the loading line shows instead of the Pix, and no charge is created | `test-order-route.test.ts` :: `a test attempt gets an approved order and the gateway is never called`; `test-checkout-view.test.ts` :: `the test screen shows the title and the loading line and no Pix`, `the test screen shows no price and no QR code`; `test-order-state.test.ts` :: `the title is the PRD text`; browser script steps 1 and 2 | fake |
| 2 | The order is approved without a payment and the real generation starts | `test-order-route.test.ts` :: `the order is APPROVED with is_test true, no payment row and one token`, `the generation starts once for a new test order`; `test-order-sql.test.ts` :: `create_test_order creates an APPROVED order marked as a test with no payment`; browser script steps 2 and 3 | fake |
| 3 | Same diagnosis, scores and PDF as a real order with the same answers | `test-order-generation.test.ts` :: `a test order and a real order with the same answers get the same scores, styles and diagnosis`, `the PDF of a test order is stored and has the same parts as a real one` | fake |
| 4 | E-mail to the typed address with the PDF and the subject starting with "[TESTE] " | `delivery.test.ts` :: `the e-mail of a test order has the TESTE prefix, goes to the registered address and carries the PDF`, `the e-mail of a real order has no prefix`; `diagnosis-email.test.ts` :: `a test e-mail has the TESTE prefix in the subject only`, `the body of a test e-mail equals the normal body`; browser script step 4 | fake |
| 5 | A normal attempt gets the normal checkout and Pix, and the order stays unpaid | `test-order-route.test.ts` :: `a normal attempt gets NOT_A_TEST and no order is created`; `checkout-route.test.ts` (existing, unchanged) :: `first POST creates one order and one payment of 990 cents...`; browser script step 5 | fake |
| 6 | A normal attempt opens the test address by hand: normal checkout, no order approved | `test-order-route.test.ts` :: `a normal attempt calling the test route by hand creates nothing`, `the test route without a cookie answers 403 and creates nothing`; `test-order-sql.test.ts` :: `create_test_order refuses an attempt that is not a test`; browser script step 6 | fake |
| 7 | A repeated approval request approves once and generates once | `test-order-route.test.ts` :: `the same request five times creates one order and one generation`; `test-order-sql.test.ts` :: `two concurrent create_test_order calls create one order and one token`, `a second call returns the existing order`; browser script step 7 | fake |
| 8 | Production settings: the payment simulation is off and not used | `test-order-guard.test.ts` :: `the test order code never reads or imports the payment simulation`, `the test order code never imports the Pix gateway`; `payment-simulation.test.ts` and `no-hardcoded-secrets.test.ts` (existing, unchanged) | fake |

New test functions to create, with the file that holds each:
- `tests/unit/diagnostico/test-order-state.test.ts`: `the title is the PRD text`, `the minimum time of the test screen is 2000 ms`, `remainingTestScreenMs counts down and never goes below zero`.
- `tests/unit/diagnostico/test-checkout-view.test.ts`: the two view tests named in criterion 1, plus `the waiting state reuses the preparing title`.
- `tests/unit/diagnostico/diagnosis-email.test.ts` (modified): `a test e-mail has the TESTE prefix in the subject only`, `the body of a test e-mail equals the normal body`, `the subject of a normal e-mail is unchanged`.
- `tests/unit/diagnostico/test-order-guard.test.ts`: the two guards of criterion 8, plus `the test order code writes no personal data to the log` and `no component reads is_test` (the browser code never receives the mark).
- `tests/integration/diagnostico/test-order-sql.test.ts`: `create_test_order creates an APPROVED order marked as a test with no payment`, `create_test_order refuses an attempt that is not a test`, `create_test_order refuses fewer than 15 answers`, `create_test_order refuses an expired attempt`, `a second call returns the existing order`, `two concurrent create_test_order calls create one order and one token`, `a PENDING order without a payment is removed and a PENDING order with a payment is refused`, `orders.is_test cannot be changed after the order is created`, `an order created by begin_checkout has is_test false`.
- `tests/integration/diagnostico/test-order-route.test.ts`: all route tests named above, plus `the answer carries no mark, no secret and no e-mail`, `the route is rate limited per attempt` and `a failure starting the generation leaves the order APPROVED and records an automation error`. Sets and restores the RF-01 settings through `process.env`.
- `tests/integration/diagnostico/test-order-generation.test.ts`: the two parity tests of criterion 3, driven by the real generation with the same 15 answers on a test order and on an `APPROVED` real order.
- `tests/integration/diagnostico/delivery.test.ts` (modified): the two tests of criterion 4, using `recordingEmailProvider` from `helpers.ts`.
- `tests/integration/diagnostico/helpers.ts` (modified): `createTestAttemptWithAnswers(db)`, which creates a customer, an `is_test` attempt (inserted directly, as RF-01's SQL contract allows) and 15 answers like `createCustomerWithAnswers`.

**Hand-off tests (cross-feature).** PRD cross-feature criterion 1: "Given an attempt marked as a test by RF-01, when the customer reaches the end of the questionnaire, then RF-02 shows the Modo teste screen and creates an order marked as a test; given an attempt not marked as a test, then RF-02 does not". RF-02 is the **consumer** of RF-01:
- `tests/integration/diagnostico/test-order-handoff.test.ts` :: `an attempt registered through the real RF-01 route with the secret and an allowed e-mail gets a test order and the test screen`, `an attempt registered through the real RF-01 route without the secret or with another e-mail is refused by the test route and gets the normal checkout`. Nothing between them is mocked: the real `POST /api/diagnostico/attempts` handler creates the attempt, the answers are saved through the real answers route, then the page decision (`isTestAttempt`) and the test route run.

Second part of the same cross-feature criterion (RF-03 counts orders and deletes after 72 hours): RF-02 is the **provider**. Covered by the hand-off test of RF-03, implemented after this feature.

**Live check:** not applicable. No criterion depends on a model provider or an agent, no charge is created with the payment provider, and the e-mail provider is replaced by the recording provider in the tests. The real Resend acceptance of the "[TESTE]" e-mail is covered by the existing RF-08 live check (`tests/live/resend-email.live.test.ts`), which waits for the owner's approval; this feature does not add one.

**Verification script** (followed by `verify-feature` with `playwright-cli` against the running app). Start: local Supabase running, a session database prepared with the migrations, `.env.local` with the RF-01 settings `TESTER_ACCESS_SECRET` (throwaway, 32 or more characters, never printed; refer to it as `<secret>`) and `TESTER_ACCESS_EMAILS` (`<allowed>`), the e-mail provider in its simulated mode (the existing development simulation that writes the HTML, text and PDF to files), the dev server on the port of `.env.local`, viewport 360 x 640, a clean browser profile. `<other>` is a non-listed address. Database checks use the local database only. Questionnaire version 2 is published (the default).

1. Open `/diagnostico-estilo?teste=<secret>`, register with `<allowed>`, answer the 15 questions and reach the completion page. Expect the usual completion page with "15 de 15 perguntas respondidas" and the button "RECEBER MEU DIAGNÓSTICO", with no mention of a test. (Criteria 1; baseline for RF-01)
2. Tap "RECEBER MEU DIAGNÓSTICO". Expect, at once, the text "Modo teste: pagamento dispensado" and the loading line, with no QR code, no "Pix", no "R$ 9,90" and no "Copiar código Pix". The screen stays for about 2 s. In the database: one order for the attempt, `is_test = true`, `status` APPROVED or later, no row in `payments` for it, one `result_tokens` row. (Criteria 1 and 2)
3. After the test screen, expect "Estamos preparando seu diagnóstico…" and then, by itself, the result page with the predominant and secondary styles, the four blocks and the PDF button. In the database: one `results` row with the PDF path set, order `DELIVERED` or `PROCESSING` then `DELIVERED`. (Criteria 2 and 3)
4. Open the simulated e-mail files of the run. Expect the subject to start with "[TESTE] Seu diagnóstico de estilo chegou!", the recipient to be `<allowed>`, the body and the PDF to be the usual ones, and the PDF attached. (Criterion 4)
5. In a new session open `/diagnostico-estilo?teste=<secret>` with `<other>`, answer the 15 questions, tap "RECEBER MEU DIAGNÓSTICO". Expect "Gerando seu Pix…" then "Pague com Pix" with the QR code, "Copiar código Pix" and "Já paguei". In the database: one `PENDING` order with `is_test = false` and one `payments` row. (Criterion 5)
6. In that normal session, open `/diagnostico-estilo/checkout` again, then send `POST /api/diagnostico/checkout/test` from the browser console. Expect the Pix screen again, an HTTP `409` with the code `NOT_A_TEST`, and the database unchanged (still one `PENDING` order, no approved order). (Criterion 6)
7. In the test session of step 2, press Back to the completion page, tap the button again, then reload the checkout page twice. Expect the test screen and the waiting or result screen each time, never an error, and in the database still one order, one token, one result and one e-mail. (Criterion 7)
8. Error and boundary states: in a test session, block the request of the test route in the browser and tap the button. Expect "Algo deu errado" with "Tentar novamente", and after unblocking, the retry reaches the result. Clear the cookies during the test screen. Expect the registration page with the usual expired-session notice. Open `/diagnostico-estilo/checkout` with fewer than 15 answers. Expect the usual redirect to the first unanswered question. At 360 px no screen has a horizontal scroll. (Criteria 1 and 6; error states)

Criterion 8 is a static and unit proof and is not repeated in the browser.

**Test data and fixtures.** Integration tests create throwaway customers with `example.com` e-mails and a random 40-character secret for the hand-off, through `process.env` for the run, restored in `afterAll`; they delete the customers they create (orders, results, tokens and deliveries go by cascade) and the `tester:` and `attempt:` keys of `rate_limits`. The suite must pass with questionnaire version 1 published and with version 2 published (the project's two-configuration rule), and runs on the session database or, with the owner's approval, the shared one; it must not run at the same time as another session.

**Not tested here.** The real provider answers (Pix and Resend); the exclusion of test orders from counts and the 72-hour deletion (RF-03); the registration and the secret (RF-01, already verified); the test screen on a real phone (the browser script uses a 360 px viewport).
