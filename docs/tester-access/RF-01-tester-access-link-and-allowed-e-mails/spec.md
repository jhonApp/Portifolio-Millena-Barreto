# RF-01. Tester Access Link and Allowed E-mails: Technical Specification

PRD: docs/prd/PRD-Tester-Access-Link.md · Scope covered: full feature (the PRD has no Core/Full split) · Complexity: medium (adjusted up from `simple`: one endpoint, but a migration that replaces a SQL function, a new table, a change in the daily retention job and the most security-sensitive point of the product)

## 1. Technical Overview

**What.** The registration route `POST /api/diagnostico/attempts` learns to mark an attempt as a test. The link is the normal registration address plus one parameter, `/diagnostico-estilo?teste=<secret>`. The browser form reads the parameter from the address only at submit time and sends it in the request body. The server marks the attempt as a test only when two things hold at the moment of registration: the secret equals the configured one (constant-time comparison) and the typed e-mail is on the allowed list. Both values live only in the hosting settings. Every other case, including a missing parameter, a wrong secret, an e-mail outside the list and a feature that is not configured, produces the normal registration with a response that does not differ. Every check of the parameter is recorded (time, result, attempt) with no secret, no e-mail and no personal data, and the records are purged after 30 days by the existing daily retention job.

**Why.** RF-02 needs a server-side fact that says "this attempt is a test" before it may skip the Pix, and that fact must be impossible to forge from the browser. A mark decided once, stored with the attempt, written in the same transaction as its check record and immutable afterwards gives RF-02 and RF-03 a trustworthy input. It also keeps a leaked link useless on its own (the secret alone gives nothing), keeps the secret out of every page, storage, later address and log, and leaves a trace of every use so a misuse can be seen and the secret replaced.

**Scope.**

**Included:**
- The server settings reader for the secret and the allowed list, which never throws and turns the access off when anything is missing or too short.
- The constant-time secret check and the case-insensitive e-mail list check, as pure functions.
- The tester mark of an attempt, stored on the attempt and decided once (see Provides).
- The check record (`tester_access_checks`), written in the same transaction as the attempt, and its 30-day purge in the existing retention job (user decision: the purge belongs to RF-01).
- The rate limit of 10 checks per hour per network address, applied before the normal registration limit.
- The registration form change: read `teste` from the address at submit time, send it in the body, and clear it from the address bar after a successful registration.
- The Google Analytics change in the root layout so the secret never reaches Google (user decision, see Section 3).
- Input contracts (Consumes): none. RF-01 depends on no other feature of the PRD.
- Output contracts (Provides), used by RF-02: the **tester mark of an attempt**, column `purchase_attempts.is_test` (`boolean not null`, default `false`), set only by `create_purchase_attempt`, immutable after creation. It is read on the server only and is never sent to the browser (see Section 5).
- Cross-cutting concern: the check records and the `is_test` column are later consumed by RF-02 (order mark) and RF-03 (isolation and the 72-hour cleanup). RF-01 only exposes them.

**Deferred:** none (the PRD has no Full Scope additions for RF-01).

**Excluded:** the Modo teste screen, the order mark and the payment skip (RF-02); excluding tests from figures and the 72-hour cleanup (RF-03); any admin screen, per-person secrets, one-time links, alerts, and any change in the PDF or the e-mail (PRD Section 7).

**Requirements / Business Rules** (PRD RF-01 Capabilities):
- Link: `/diagnostico-estilo?teste=<secret>`. The registration page, form and questionnaire look exactly as for any customer.
- Settings, server only: `TESTER_ACCESS_SECRET` (at least 32 characters (inferred)) and `TESTER_ACCESS_EMAILS` (comma separated, trimmed, compared in lower case, empty entries dropped (inferred)). Neither value is in the repository or in the code.
- A secret shorter than 32 characters counts as "not configured" (inferred: a weak secret must fail closed).
- Marked as a test only when the secret matches in constant time **and** the typed e-mail is on the list. The typed e-mail is the one already trimmed and lower-cased by `customerFormSchema`.
- The parameter is read from the raw JSON body field `teste`, outside `customerFormSchema`. A missing, empty or non-string value means "no parameter" and produces no check and no record (inferred). A string longer than 256 characters is a wrong secret (inferred). Neither case may produce a `400`.
- No expiry and no use limit: the same allowed e-mail can register any number of test attempts.
- Rate limit: at most 10 checks per hour per network address, counted only for requests that carry the parameter while the access is configured (key `tester:<ipHash>`, fixed one-hour window, same function and window as the existing `attempt:<ipHash>` limit). The 11th is treated as a normal registration and recorded as `limited`.
- Recording: one row per check with `checked_at`, `result` (`accepted`, `wrong_secret`, `email_not_allowed`, `not_configured`, `limited`) and `attempt_id`. No secret, no typed e-mail, no personal data and no IP hash (inferred). A request without the parameter is not a check and is not recorded. A replay of an already used idempotency key returns the original attempt and records nothing new (inferred).
- Changing the secret in the settings stops the old link at once. Attempts already marked keep their mark.
- The 30-day retention of the records and their purge by the retention job (PRD RF-03 Capabilities, moved here by decision).

**Requirements / UX Flows** (PRD RF-01 Experience):
1. Millena opens the private link on her phone and sees the normal registration page: same heading, same fields, same button "COMEÇAR O QUESTIONÁRIO".
2. She fills name, an allowed e-mail and WhatsApp, accepts the consent and submits. The browser goes to `/diagnostico-estilo/perguntas` and the address no longer carries `teste`.
3. She cannot tell the access is special until the end of the questionnaire (RF-02).
4. A visitor who opens the link without being allowed sees the same page, registers normally and meets the normal Pix checkout at the end. No message mentions a test access.

**Error Handling** (PRD RF-01 Error Handling, plus cases from the code):

| Case | Detection | Response to the visitor | Recorded |
|---|---|---|---|
| Wrong secret, or e-mail not on the list | Pure check | Normal registration, no message | `wrong_secret` or `email_not_allowed` with the new attempt |
| Parameter present, access not configured (missing, empty or short setting) | `getTesterAccessConfig()` returns `null` | Normal registration for everyone | `not_configured` with the attempt; never `accepted` |
| More than 10 checks per hour from one address | `hit_rate_limit` false on `tester:<ipHash>` | Normal registration (the normal limit answers the same `429` the 11th normal registration gets, see below) | `limited`; `attempt_id` is null when no attempt was created |
| Writing the check record or marking fails | The `create_purchase_attempt` call throws (other than the idempotency conflict) | The route creates the attempt again as a normal one, never as a test | Nothing; one fixed log line with no data |
| Tester limiter itself fails | `hitRateLimit` throws | Same as `limited`: normal registration | Best effort |
| Malformed `teste` (number, object, array, very long string) | Type and length check | Same response as a wrong secret, never `400` | `wrong_secret` |
| Replay of the same idempotency key | Existing `findAttemptByIdempotencyKey` | Original attempt, `200`, as today | Nothing new |

**Interaction of the two 10-per-hour limits (decision, proposal A).** The existing registration limit (`attempt:<ipHash>`, 10 per hour) already counts every registration, so the 11th registration with the parameter would reach the normal `429` before any test check. To keep PRD criterion 7 true, the tester limiter runs **before** the normal limiter. The 11th request then gets exactly what any 11th normal registration gets (`429 RATE_LIMITED` with `Retry-After`), and a `limited` record with no attempt is written. In practice the tester limit never fires before the normal one (it counts a subset of the same requests), so its observable effect is the record. The PRD is not changed. If the owner later wants the tester limit below the normal one, change `TESTER_ACCESS.RATE_LIMIT_MAX` and the PRD together.

## 2. Architecture Impact

**Affected components:**
- `supabase/migrations/20260101000020_tester_access.sql` (new)
- `lib/diagnostico/constants.ts`, `lib/diagnostico/env.ts`, `lib/diagnostico/attempts.ts`, `lib/diagnostico/retention.ts`, `lib/diagnostico/database.types.ts` (generated)
- `lib/diagnostico/tester-access.ts` (new, server only), `lib/diagnostico/tester-param.ts` (new, client safe), `lib/diagnostico/analytics-snippet.ts` (new, client safe)
- `app/api/diagnostico/attempts/route.ts`, `app/layout.jsx`
- `components/Diagnostico/RegistrationForm.tsx`
- `.env.example`, `tests/integration/diagnostico/helpers.ts`, `tests/integration/diagnostico/retention-job.test.ts`

**Diagram:**

```mermaid
flowchart LR
    Link["Link /diagnostico-estilo?teste=secret"] --> Form["RegistrationForm.tsx"]
    Form -->|"reads the address at submit"| Param["tester-param.ts"]
    Form -->|"POST /api/diagnostico/attempts"| Route["attempts/route.ts"]
    Route --> Access["tester-access.ts"]
    Access --> Env["env.ts getTesterAccessConfig"]
    Access --> Limit["hit_rate_limit tester key"]
    Route --> Attempts["attempts.ts createAttempt"]
    Attempts -->|"rpc create_purchase_attempt"| Fn[("SQL function")]
    Fn --> Att[("purchase_attempts.is_test")]
    Fn --> Chk[("tester_access_checks")]
    Retention["retention.ts runRetention"] -->|"rpc purge_tester_checks"| Chk
    Layout["app/layout.jsx"] --> GA["analytics-snippet.ts"]
    Att -.->|"read by RF-02"| Next["RF-02 and RF-03"]
```

**Patterns followed** (observed in the code):
- Per-group lazy environment readers with names only in errors: `lib/diagnostico/env.ts`. The new reader differs on purpose: it returns `null` instead of throwing, because "not configured" must be a silent normal flow.
- Fixed-value fields as `text` + `CHECK` mirrored by constants: `supabase/migrations/20260101000001_core_schema.sql`, `lib/diagnostico/constants.ts`.
- Atomic creation through a SQL function with `revoke ... from public, anon, authenticated`: `supabase/migrations/20260101000005_attempt_creation_and_rate_limit.sql`. Trigger functions are also revoked: `...000015_revoke_trigger_function_execute.sql`. Default privileges already give `service_role` access to new tables and functions: `...000016_grant_service_role.sql`.
- RLS on, no policies, browser roles without privileges; every table is listed in `tests/integration/diagnostico/helpers.ts` (`TABLES`) and checked by `rls.test.ts`.
- Rate limiting with `hit_rate_limit` and `hitRateLimit` in `lib/diagnostico/attempts.ts`.
- Route handler error mapping (`ApiError`, `ConfigError`, fixed log lines that never include request data): `app/api/diagnostico/attempts/route.ts`.
- Shared client/server files carry no `server-only`: `lib/diagnostico/schemas/customer.ts`.
- Daily retention: `lib/diagnostico/retention.ts` (`runRetention`, counts-only report), `RETENTION_BATCH` in `constants.ts`.
- Logs never carry personal data, guarded statically: `tests/unit/diagnostico/no-personal-data-in-logs.test.ts`; key-like literals guarded by `no-hardcoded-secrets.test.ts`.
- Integration tests call route handlers directly with `new Request(...)` and the service-role client: `tests/integration/diagnostico/attempts-route.test.ts`. The `server-only` package is aliased to a stub in the Vitest configs (`tests/setup/server-only-stub.ts`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where the mark lives | Column `purchase_attempts.is_test`, immutable by trigger | Separate "tester attempts" table; a flag in the cookie | A column is one read for RF-02 and RF-03 and cannot be forged by the browser. The cookie would be client-controlled. Cost: one column on a hot table |
| Atomicity of mark and record | `create_purchase_attempt` takes `p_is_test` and `p_check_result` and inserts attempt and check in one transaction; a test attempt without an `accepted` record is refused by the function | Insert the record after the attempt in a second call | One transaction means an accepted test always has its record and a record failure cannot leave a test attempt behind. Cost: the route needs a fallback retry as a normal attempt |
| Failure policy | Any failure of the tester-aware create falls back to a normal attempt (PRD: recording failure never opens the access) | Fail the registration with a `500` | The visitor is never blocked, and access is never granted by accident. Cost: a hidden fault shows only as a log line and missing records |
| How the secret is read in the browser | `window.location.search` at submit time, sent in the JSON body (user decision) | Server component reads `searchParams` and passes a prop; read once and strip | Keeps the secret out of the server-rendered page and RSC payload and lets a reload keep working. Cost: the address bar shows the secret until a successful registration |
| Clearing the address after success | `history.replaceState` to the bare path just before `router.push` (inferred) | Leave it, as the redirect target has no parameter anyway | Stops the history entry, the next page's referrer and Analytics from carrying the secret. Cost: one line in the form |
| Secret comparison | SHA-256 of both sides, then `timingSafeEqual` | `===`; `timingSafeEqual` on raw buffers | Hashing makes the buffers equal length so a length difference throws nothing and leaks nothing. Cost: two hashes per check |
| Google Analytics (user decision: sanitize in code) | `gtag('config', ...)` receives a `page_location` and `page_referrer` with `teste` removed, built by `analytics-snippet.ts`; the form also clears the address after success | Redact the key in the GA4 admin panel only; both layers | Code can be tested; the panel cannot. Cost: one change in the shared root layout. A GA4 data-redaction rule is recommended as a second layer but is not part of this spec |
| 30-day purge | `purge_tester_checks(p_limit)` called by `runRetention` (user decision: RF-01 owns it) | Leave it to RF-03; never purge | The table never lacks a cleaner. Cost: one more field in the retention report, and the report test must change |
| Limiter order | Tester limiter first, then the normal limiter (proposal A, confirmed) | Lower tester limit; PRD change | PRD stays unchanged and criterion 7 is provable. Cost: the tester limit is observable only through the `limited` record |

**Assumptions** (every inference is marked `(inferred)` above; this list gathers them and names their source):
1. Setting names `TESTER_ACCESS_SECRET` and `TESTER_ACCESS_EMAILS` (inferred; the PRD gives no names).
2. The secret needs 32 or more characters (PRD says "at least 32 (inferred)"); shorter means off.
3. The list is trimmed, lower-cased and stripped of empty entries (PRD "inferred").
4. A missing or empty `teste` is "no parameter": no check, no record (inferred; PRD records "every check of the test parameter").
5. A `teste` longer than 256 characters or of the wrong type is a wrong secret and never a `400` (inferred: the response must not differ).
6. The record holds no IP hash (inferred from "no personal data").
7. A replay of an idempotency key records nothing and does not count on the tester limit (inferred, mirrors the existing replay rule).
8. A tester limiter failure is treated as `limited` (inferred, fail closed).
9. `is_test` is immutable after insert, enforced by trigger (inferred; PRD says "decided once, kept on the server").
10. `purge_tester_checks` runs with a batch of 500 per day (inferred; `RETENTION_BATCH.testerChecks`).
11. The registration page address is cleared of `teste` after a successful registration (inferred).
12. `tester_access_checks.attempt_id` uses `on delete set null`, so the record survives the 72-hour cleanup of RF-03 and the 7-day purge of unpaid attempts (inferred, required by the 30-day retention).

**Traceability.** PRD RF-01 Provides → Section 1 (output contract) and Section 6. Capabilities → Section 1 Business Rules, Sections 5 and 6. Experience → Section 1 UX Flows and the verification script. Error Handling → Section 1 Error Handling. Section 9 RF-01 criteria 1 to 9 → Section 7. There are no Consumes, no Core/Full split and no cross-feature criterion where RF-01 is the consumer. Candidate ADR: "the tester mark is decided in one SQL transaction with its audit record" (structural decision with trade-offs).

**Residual risks (not testable in the repository).**
- The link itself is the secret: the first page request `GET /diagnostico-estilo?teste=...` can appear in the hosting platform's request logs, in the browser history and in whatever chat the link was pasted. The mitigation is the one the PRD defines: change the secret to revoke.
- Google Analytics behavior on history changes is verified in the browser script by inspecting the real outgoing requests, not by reading Google's code.
- Same-origin requests (the privacy link, the router's own fetches) send the full address as `Referer` to our own server while the address still has the secret. Clearing the address before navigating removes the main case.

## 4. Component Overview

### Data

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `supabase/migrations/20260101000020_tester_access.sql` | New | Tester mark, check records, purge | Add `purchase_attempts.is_test` and its immutability trigger; create `tester_access_checks` with RLS; replace `create_purchase_attempt` with the 10-argument version; create `purge_tester_checks` |
| `lib/diagnostico/database.types.ts` | Modified (generated) | Types of the new column, table and functions | Regenerate with `npm run db:types` after the migration |

### Backend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/constants.ts` | Modified | Fixed values | Add `TESTER_CHECK_RESULTS`, the `TesterCheckResult` type, `TESTER_ACCESS` (`SECRET_MIN_LENGTH` 32, `PARAM_MAX_LENGTH` 256, `RATE_LIMIT_WINDOW_SECONDS` 3600, `RATE_LIMIT_MAX` 10, `CHECK_RETENTION_DAYS` 30) and `RETENTION_BATCH.testerChecks` 500 |
| `lib/diagnostico/env.ts` | Modified | Settings reader | Add `getTesterAccessConfig()`: returns `{ secret, emails }` or `null`, never throws, never logs |
| `lib/diagnostico/tester-access.ts` | New | Access decision | `readTesterParam`, `secretMatches`, `evaluateTesterAccess` (pure), `recordTesterCheck` (best-effort insert for the no-attempt case) |
| `lib/diagnostico/attempts.ts` | Modified | Attempt creation | `createAttempt` accepts `isTest` and `checkResult` and passes them to the RPC |
| `app/api/diagnostico/attempts/route.ts` | Modified | Registration endpoint | Read the parameter, run the tester limiter before the normal one, decide, create with the mark, fall back to a normal attempt on failure |
| `lib/diagnostico/retention.ts` | Modified | Daily retention | Call `purge_tester_checks` and report `testerChecksPurged` |
| `.env.example` | Modified | Documented settings | Add the two settings, empty, with a comment that the values never go in the repository |

### Frontend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/tester-param.ts` | New | Client-safe parameter helper | `TESTER_PARAM = "teste"` and `testerParamFromSearch(search)`; no `server-only` |
| `components/Diagnostico/RegistrationForm.tsx` | Modified | Registration form | Read the parameter from `window.location.search` at submit, add `teste` to the body only when present, clear the address after success; no storage, no cookie, no prop |
| `lib/diagnostico/analytics-snippet.ts` | New | Analytics script text | `gaConfigScript(measurementId)` returns the inline script whose `gtag('config')` sends a `page_location` and `page_referrer` without `teste` |
| `app/layout.jsx` | Modified | Root layout | Use `gaConfigScript('G-3NYKM6Q9VQ')` for the inline Analytics script; nothing else changes |

`app/diagnostico-estilo/page.tsx` is deliberately **not** modified: it must not read the parameter.

### Tests

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `tests/unit/diagnostico/tester-access.test.ts` | New | Pure decision rules | Secret match, list normalization, result precedence |
| `tests/unit/diagnostico/tester-access-env.test.ts` | New | Settings reader | Off and on states, never throws |
| `tests/unit/diagnostico/tester-param.test.ts` | New | Address parsing | Reads, ignores and decodes `teste` |
| `tests/unit/diagnostico/analytics-snippet.test.ts` | New | Analytics sanitizing | The script runs in a fake browser and sends no secret |
| `tests/unit/diagnostico/tester-secret-guard.test.ts` | New | Static guards | No console call names the secret, no storage in the form, page does not read the parameter |
| `tests/integration/diagnostico/tester-access-route.test.ts` | New | Route behavior | Criteria 1 to 9 through the real route and local database |
| `tests/integration/diagnostico/tester-access-fallback.test.ts` | New | Failure fallback | The record failure becomes a normal attempt |
| `tests/integration/diagnostico/tester-access-sql.test.ts` | New | SQL contract | Function guards, immutability, `set null`, purge |
| `tests/integration/diagnostico/retention-job.test.ts` | Modified | Existing retention test | New report key and the purge test |
| `tests/integration/diagnostico/helpers.ts` | Modified | Shared helpers | Add `tester_access_checks` to `TABLES` |

## 5. API Contracts

### `POST /api/diagnostico/attempts` (modified)

One optional field is added. Everything else, the status codes, the cookie and the error body, is unchanged.

| Field | Type | Validation |
|---|---|---|
| `teste` | string, optional | Not part of `customerFormSchema` (Zod strips unknown keys, so it is read from the raw body). A non-string or empty value is treated as absent. More than 256 characters is a wrong secret. Never produces a `400` |

Request with the access link (browser form):

```json
{
  "fullName": "Millena Barreto",
  "email": "millena@example.com",
  "whatsapp": "(11) 91234-5678",
  "deliveryPreference": "email",
  "consent": true,
  "idempotencyKey": "5b0e3f0a-8f0b-4f3e-9d5a-6a1f2c3d4e5f",
  "teste": "<the secret from the address>"
}
```

Response (identical for an accepted test and for a normal registration; no field, header or cookie differs):

```json
{ "attemptId": "8d1c2a4e-7b0f-4c53-9a7d-1e2f3a4b5c6d" }
```

Status `201` (`200` on a replay), `Set-Cookie` with the signed attempt cookie. The mark is **not** in the body, not in the cookie and not in any later page state of RF-01. RF-02 reads it from the database on the server.

Errors are unchanged: `400 VALIDATION_ERROR` (fields of `customerFormSchema` only), `400 INVALID_JSON`, `413 PAYLOAD_TOO_LARGE`, `429 RATE_LIMITED` with `Retry-After`, `500 CONFIG_ERROR`, `500 INTERNAL_ERROR`, all with `{ "error": { "code", "message", "fields"? } }`.

### Public functions

```ts
// lib/diagnostico/env.ts
getTesterAccessConfig(): { secret: string; emails: string[] } | null   // never throws

// lib/diagnostico/tester-access.ts
type TesterCheckResult = "accepted" | "wrong_secret" | "email_not_allowed" | "not_configured" | "limited";
readTesterParam(body: unknown): string | null          // null = no parameter
secretMatches(candidate: string, secret: string): boolean   // SHA-256 + timingSafeEqual
evaluateTesterAccess(input: {
  param: string | null; email: string; limited: boolean;
  config: { secret: string; emails: string[] } | null;
}): TesterCheckResult | null                           // null = no parameter, no check
recordTesterCheck(db, result: TesterCheckResult, attemptId: string | null): Promise<void>  // best effort, never throws

// lib/diagnostico/attempts.ts (CreateAttemptInput gains two optional fields)
isTest?: boolean; checkResult?: TesterCheckResult | null;

// lib/diagnostico/tester-param.ts
testerParamFromSearch(search: string): string | null

// lib/diagnostico/analytics-snippet.ts
gaConfigScript(measurementId: string): string
```

`evaluateTesterAccess` precedence: no parameter → `null`; config `null` → `not_configured`; `limited` → `limited`; parameter longer than 256 or secret mismatch → `wrong_secret`; e-mail not in the list → `email_not_allowed`; otherwise `accepted`.

Route order (all steps after the validation use values the browser cannot influence except the body):
1. `readJson`, `parseInput(customerFormSchema, ...)` (unchanged), `readTesterParam(raw)`.
2. Replay check by idempotency key (unchanged) returns before any tester work.
3. `config = getTesterAccessConfig()`. When the parameter is present and `config` is not null, `hitRateLimit(db, "tester:" + ipHash, 3600, 10)`; `false` or an error means `limited`.
4. Normal limiter (unchanged). When it rejects and the parameter is present, `recordTesterCheck(db, evaluateTesterAccess({..., limited: true}), null)` and return the unchanged `429`.
5. `check = evaluateTesterAccess(...)`; `createAttempt(..., { isTest: check === "accepted", checkResult: check })`.
6. If step 5 throws and `check !== null`: log one fixed line without data, call `createAttempt` again with no mark and no check, and return its result. If `check === null`, rethrow as today.

### RPC `create_purchase_attempt` (replaced)

Adds `p_is_test boolean default false` and `p_check_result text default null` after the existing 8 arguments. Returns the attempt id as before. Raises when `p_is_test` is true and `p_check_result` is not `'accepted'`. When `p_check_result` is not null it inserts the check row with the new attempt id in the same transaction. Called without the two new arguments it behaves as before.

### RPC `purge_tester_checks(p_limit integer) returns integer`

Deletes up to `p_limit` rows older than 30 days (`checked_at < now() - interval '30 days'`, oldest first, `for update skip locked`) and returns how many went. Callable by the service role only.

## 6. Data Model

Migration `supabase/migrations/20260101000020_tester_access.sql` (the next free number after `...019_questionnaire_v2.sql`). Conventions followed: snake_case, `uuid` keys with `gen_random_uuid()`, `timestamptz`, `text` + `CHECK`, RLS enabled, no policy.

```sql
-- Tester mark of an attempt: decided once, at creation.
alter table public.purchase_attempts
  add column is_test boolean not null default false;

create function public.forbid_is_test_change() returns trigger
language plpgsql as $$
begin
  if new.is_test is distinct from old.is_test then
    raise exception 'purchase_attempts.is_test cannot change after the attempt is created';
  end if;
  return new;
end $$;
create trigger purchase_attempts_is_test_immutable
  before update of is_test on public.purchase_attempts
  for each row execute function public.forbid_is_test_change();
revoke all on function public.forbid_is_test_change() from public, anon, authenticated;

-- One row per check of the test parameter. No secret, no e-mail, no personal data.
create table public.tester_access_checks (
  id uuid primary key default gen_random_uuid(),
  checked_at timestamptz not null default now(),
  result text not null check (result in
    ('accepted', 'wrong_secret', 'email_not_allowed', 'not_configured', 'limited')),
  -- set null, not cascade: the record outlives the attempt (72 h for tests, 7 days for unpaid).
  attempt_id uuid references public.purchase_attempts(id) on delete set null
);
create index tester_access_checks_checked_at_idx on public.tester_access_checks (checked_at);
create index tester_access_checks_attempt_idx
  on public.tester_access_checks (attempt_id) where attempt_id is not null;
alter table public.tester_access_checks enable row level security;

-- Replace the 8-argument function by the 10-argument one (signature only; the body keeps the
-- three inserts of migration 5 and adds is_test to the attempt insert, then the check insert).
drop function public.create_purchase_attempt(text, text, text, text, text, text, text, text);
create function public.create_purchase_attempt(
  p_name text, p_email text, p_whatsapp text, p_preference text, p_ip_hash text,
  p_idempotency_key text, p_consent_version text, p_consent_text text,
  p_is_test boolean default false, p_check_result text default null
) returns uuid language plpgsql as $$ ... $$;   -- guard: p_is_test requires p_check_result = 'accepted'
revoke all on function public.create_purchase_attempt(
  text, text, text, text, text, text, text, text, boolean, text) from public, anon, authenticated;

create function public.purge_tester_checks(p_limit integer) returns integer
language plpgsql as $$ ... $$;   -- delete older than 30 days, skip locked, return row count
revoke all on function public.purge_tester_checks(integer) from public, anon, authenticated;
```

Relationships: `tester_access_checks.attempt_id` → `purchase_attempts.id`, `on delete set null`. No change to `customers`, `orders` or `consent_records`. Indexes: by `checked_at` (the purge) and a partial one on `attempt_id` (the `set null` cascade). `purchase_attempts.is_test` has no index here: RF-03 adds the one its cleanup needs. After the migration run `npm run db:types`. Add `tester_access_checks` to `TABLES` in `tests/integration/diagnostico/helpers.ts` so `rls.test.ts` covers it. Existing helpers that insert attempts directly (`createAttempt` in `helpers.ts`) keep working because `is_test` defaults to `false`.

## 7. Testing Strategy

**Acceptance tests.** Criteria numbered in the order of PRD Section 9, RF-01. "Proof" is `fake` for all of them: no model provider, agent or external service is involved, and the integration tests run against the local Supabase database with the real route handler.

| # | Criterion (PRD Section 9) | Test | Proof |
|---|---|---|---|
| 1 | Secret and list configured, allowed e-mail, link: attempt marked as a test and the screens are identical | `tester-access-route.test.ts` :: `an allowed e-mail with the right secret creates a test attempt and an accepted record`, `a test registration answers like a normal one`; `tester-access.test.ts` :: `evaluateTesterAccess is accepted for the right secret and a listed e-mail`; browser script steps 1 to 3 | fake |
| 2 | Same link, e-mail not on the list: normal attempt, nothing reveals the access | `tester-access-route.test.ts` :: `an e-mail outside the list creates a normal attempt and an email_not_allowed record`, `a test registration answers like a normal one`; `tester-access.test.ts` :: `evaluateTesterAccess is email_not_allowed for an e-mail outside the list`; browser script step 4 | fake |
| 3 | Allowed e-mail, wrong or no secret: normal attempt, same response | `tester-access-route.test.ts` :: `a wrong secret with an allowed e-mail creates a normal attempt and a wrong_secret record`, `no parameter creates a normal attempt and no record`, `a malformed or very long parameter is a wrong secret and never a 400`; `tester-access.test.ts` :: `evaluateTesterAccess is wrong_secret for a wrong secret even with a listed e-mail`, `evaluateTesterAccess is wrong_secret for a parameter longer than 256 characters`, `readTesterParam returns null for a missing, empty or non-string value`; browser script step 5 | fake |
| 4 | Secret or list missing or empty: every attempt normal, nothing recorded as accepted | `tester-access-route.test.ts` :: `with the secret missing every registration is normal and nothing is accepted`, `with the list empty every registration is normal and nothing is accepted`, `a secret shorter than 32 characters turns the access off`; `tester-access-env.test.ts` :: `getTesterAccessConfig is null when the secret is missing`, `... is null when the secret is shorter than 32 characters`, `... is null when the list is empty or only separators`, `getTesterAccessConfig never throws`; browser script step 6 | fake |
| 5 | Used for 3 tests with the same e-mail, a fourth works with no limit | `tester-access-route.test.ts` :: `the same allowed e-mail registers four test attempts with no use limit`; browser script step 7 | fake |
| 6 | Secret changed: the old link with an allowed e-mail gives a normal attempt | `tester-access-route.test.ts` :: `after the secret changes the old link is normal and earlier test attempts keep their mark`; browser script step 8 | fake |
| 7 | 11 registrations with the parameter from one address in an hour: the 11th is normal and recorded as limited | `tester-access-route.test.ts` :: `the eleventh registration with the parameter gets the normal 429 and a limited record without an attempt`, `the tester limit counts only requests that carry the parameter`; `tester-access.test.ts` :: `evaluateTesterAccess is limited when the limit is exceeded`. The order of the two limiters is described in Section 1 | fake |
| 8 | The record has time, result and attempt and no secret, e-mail or personal data | `tester-access-route.test.ts` :: `a check record holds only id, time, result and attempt`, `no record or response contains the secret or the typed e-mail`; `tester-access-sql.test.ts` :: `the check keeps its record when the attempt is deleted` | fake |
| 9 | The secret appears nowhere: page, browser storage, later addresses, logs | `tester-access-route.test.ts` :: `the secret is not in the response, the cookie or any logged line`; `tester-secret-guard.test.ts` :: `no console call in the tester code names the secret or the parameter`, `the registration form never writes cookies or browser storage`, `the entry page does not read the teste parameter`, `the tester settings in .env.example have no value`; `analytics-snippet.test.ts` :: `the gtag config sends a page_location without the teste parameter`, `the gtag config sends a page_referrer without the teste parameter`; `tester-param.test.ts` (all); browser script steps 2, 3 and 9 | fake |

New test functions to create, with the file that holds each:
- `tests/unit/diagnostico/tester-access.test.ts`: `secretMatches accepts the exact secret and rejects any other string`, `secretMatches rejects a candidate of another length without throwing`, `readTesterParam returns null for a missing, empty or non-string value`, `readTesterParam returns the string when present`, `evaluateTesterAccess returns null when there is no parameter`, `evaluateTesterAccess is not_configured when the configuration is off`, `evaluateTesterAccess is limited when the limit is exceeded`, `evaluateTesterAccess is wrong_secret for a wrong secret even with a listed e-mail`, `evaluateTesterAccess is wrong_secret for a parameter longer than 256 characters`, `evaluateTesterAccess is email_not_allowed for an e-mail outside the list`, `evaluateTesterAccess is accepted for the right secret and a listed e-mail`.
- `tests/unit/diagnostico/tester-access-env.test.ts`: `getTesterAccessConfig is null when the secret is missing`, `getTesterAccessConfig is null when the secret is shorter than 32 characters`, `getTesterAccessConfig is null when the list is empty or only separators`, `getTesterAccessConfig returns the secret and a trimmed lower-case list without empty entries`, `getTesterAccessConfig never throws`. The file saves and restores the two variables like `env.test.ts`.
- `tests/unit/diagnostico/tester-param.test.ts`: `testerParamFromSearch reads the teste value`, `testerParamFromSearch returns null without the parameter`, `testerParamFromSearch returns null for an empty value`, `testerParamFromSearch ignores other parameters`, `testerParamFromSearch decodes percent-encoding`.
- `tests/unit/diagnostico/analytics-snippet.test.ts`: `the gtag config sends a page_location without the teste parameter`, `the gtag config keeps the other parameters of the address`, `the gtag config sends a page_referrer without the teste parameter`, `the gtag config works with no query string and no referrer`, `the script keeps the measurement id`. The test runs the returned script with `new Function` against a fake `window`, `location` and `document` and records the `gtag` calls; nothing is mocked inside the script.
- `tests/unit/diagnostico/tester-secret-guard.test.ts`: the four guard tests named in criterion 9. They read source files like `no-personal-data-in-logs.test.ts` does.
- `tests/integration/diagnostico/tester-access-route.test.ts`: all route tests named above, plus `a replay of the same idempotency key records nothing new`. It sets the two settings with `process.env` for the run and restores them, uses a random 40-character test secret, spies on `console.*` for criterion 9, and removes its customers and records in `afterAll` (including `rate_limits` keys that start with `tester:` and `attempt:`).
- `tests/integration/diagnostico/tester-access-fallback.test.ts`: `a failure writing the check falls back to a normal attempt and never to a test`, `a tester limiter failure is treated as limited`. It mocks `@/lib/diagnostico/attempts` with `vi.mock` and `importOriginal`, throwing on the first tester-aware call only.
- `tests/integration/diagnostico/tester-access-sql.test.ts`: `create_purchase_attempt without the new arguments still creates a normal attempt`, `create_purchase_attempt with is_test true and no accepted result is refused`, `is_test cannot be changed after the attempt is created`, `the check keeps its record when the attempt is deleted`, `purge_tester_checks deletes records older than 30 days and keeps newer ones`, `purge_tester_checks respects the batch limit`.
- `tests/integration/diagnostico/retention-job.test.ts` (modified): `the job purges tester checks older than 30 days and keeps newer ones`; the existing report-keys assertion (line 110, `Object.keys(body).sort()`) gains `testerChecksPurged`.
- `tests/integration/diagnostico/rls.test.ts` (existing, no edit): the existing `anon role cannot read any diagnostico table` and `anon role cannot insert update or delete` start covering the new table once it is added to `TABLES` in `helpers.ts`.

**Hand-off tests (cross-feature).** RF-01 has no cross-feature criterion where it is the consumer. Where RF-01 is the **provider** (PRD cross-feature criterion 1: "an attempt marked as a test by RF-01 ... then RF-02 shows the Modo teste screen and creates an order marked as a test"): covered by the hand-off test of RF-02, implemented after this feature.

**Live check:** not applicable. No criterion depends on a model provider or an agent, and the feature does not touch the payment provider or the e-mail provider.

**Verification script** (followed by `verify-feature` with `playwright-cli` against the running app). Start: local Supabase running, `.env.local` with `TESTER_ACCESS_SECRET` (a throwaway value of 32 or more characters, never printed in the report, refer to it as `<secret>`) and `TESTER_ACCESS_EMAILS` (one throwaway address, `<allowed>`), the dev server on the port from `.env.local`, viewport 360 x 640, a clean browser profile. A second, non-listed address is `<other>`. Database checks use the local database only.

1. Open `/diagnostico-estilo` (no parameter). Record what is visible: heading "Antes de começar, vamos nos conhecer", the line "15 perguntas · R$ 9,90 no Pix · resultado após a confirmação do pagamento", the fields Nome completo, E-mail, WhatsApp com DDD, the consent box and the button "COMEÇAR O QUESTIONÁRIO". This is the baseline. (Criteria 1 and 2)
2. Open `/diagnostico-estilo?teste=<secret>`. Expect exactly the same visible content and layout as step 1, with no word such as "teste", "modo" or "acesso". Search the visible text and the rendered markup for the secret: it must not appear in the visible text or in any element of the page. The only accepted occurrence in the response HTML is Next's own bootstrap echo of the requested address (`urlParts`, `Cache-Control: no-store`, sent only to the visitor who opened the link); it cannot be removed while the link keeps the secret in the query string (a middleware rewrite does not change it) and is an owner-accepted residual risk, the same class as the request-line logs of step 9 (owner decision, 2026-11-29). (Criteria 1 and 9)
3. Fill the form with `<allowed>` (valid name, WhatsApp, consent checked) and submit. Expect the questionnaire at `/diagnostico-estilo/perguntas` showing "Pergunta 1 de 15", an address bar without `teste`, and the same cookie names as a normal registration. Read cookies, local storage and session storage: the secret must be in none of them. In the database: the attempt has `is_test = true` and one `tester_access_checks` row with `result = 'accepted'` and that attempt id. (Criteria 1 and 9)
4. In a new session open the same link with `<other>`. Expect the same screens and the same arrival at question 1, with no message. In the database: `is_test = false` and one row `email_not_allowed`. (Criterion 2)
5. Open the link with a wrong secret and `<allowed>`, then `/diagnostico-estilo` with no parameter and `<allowed>`. Expect the same behavior as step 4. In the database: `is_test = false`, rows `wrong_secret` for the first and no row for the second. (Criterion 3)
6. Empty `TESTER_ACCESS_EMAILS` (then repeat with the secret removed), restart the dev server, open the real link with `<allowed>`. Expect the normal flow. In the database: `is_test = false`, a row `not_configured`, and no `accepted` row. Restore the settings and restart. (Criterion 4)
7. Repeat the registration of step 3 four times (open the link again each time). Expect all four to reach question 1, and the database to show four test attempts. (Criterion 5)
8. Change the secret to a new throwaway value, restart, open the **old** link with `<allowed>`. Expect the normal flow and `is_test = false`; the four earlier attempts keep `is_test = true`. (Criterion 6)
9. With the network log on, repeat step 3 and read every outgoing request: no URL, header (including `Referer`) or body sent to a host other than the app, in particular `google-analytics.com` and `googletagmanager.com`, contains the secret. The only request carrying it is the `POST /api/diagnostico/attempts` body. After the run, search the dev server output for the secret: the only accepted occurrences are the framework's own request lines (`GET /diagnostico-estilo?teste=<secret>`), an owner-accepted residual risk (the same one as the hosting request logs; the mitigation is changing the secret). Any other occurrence, such as an application log line or an error message, fails the criterion. (Criterion 9)
10. Error and boundary states: submit the form with the link and an empty form. Expect the usual field errors and no difference from a normal visit. Open `/diagnostico-estilo?teste=` (empty value) and `?teste=<very long string of 300 characters>` with `<allowed>`: both register as normal attempts with no error message. (Criterion 3)

The rate limit (criterion 7) is not repeated in the browser: eleven submissions from one address are proven by the integration test, and the registration form's own `429` message already exists.

**Test data and fixtures.** Integration tests create throwaway customers with `example.com` e-mails and a random 40-character test secret, set through `process.env` for the run and restored in `afterAll`; they delete the customers and the `tester_access_checks` rows they created (rows are matched by `checked_at` after the test start, because `attempt_id` becomes null when attempts go) and the `tester:` and `attempt:` keys of `rate_limits`. The integration suite must pass with questionnaire version 1 published and with version 2 published (the project's two-configuration rule); this feature does not depend on the questionnaire.

**Not tested here.** Google's own handling of history changes (only the outgoing requests are inspected); the platform's request logs and the browser history, which hold the link as typed (residual risk, Section 3); the Modo teste screen, the order mark and the cleanup (RF-02 and RF-03); the 72-hour deletion of test attempts (RF-03), although the `set null` behavior that protects the records is tested here.
