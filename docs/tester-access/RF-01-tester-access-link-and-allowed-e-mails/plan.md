# RF-01. Tester Access Link and Allowed E-mails: Implementation Plan

Spec: docs/tester-access/RF-01-tester-access-link-and-allowed-e-mails/spec.md · Complexity: medium · Phases: 3

## Prerequisites

- **Features that must already exist:** the registration route and form, the attempt cookie, the rate limit and the daily retention job of the original product (RF-02 and RF-09 of `docs/STATUS.md`, both `implemented`). RF-01 of this PRD depends on no other feature of `docs/prd/PRD-Tester-Access-Link.md`.
- **Foundation features:** none pending.
- **Settings:** two new server settings, `TESTER_ACCESS_SECRET` (32 or more characters) and `TESTER_ACCESS_EMAILS`. Real values come from the owner's machine or from the main checkout's `.env.local`, never from the repository, and are never printed or logged; ask the owner if they are missing and use throwaway values for local tests. The two settings must also be set on the hosting platform before production use (an operator task, not part of the code).
- **Local environment:** the local Supabase must be running, with a database that belongs to this session (name with the `<project>_claude_` prefix when a new one is created). Apply the new migration only to that database. Follow the project's rule for the dev server port; do not use a port that belongs to another session. Run Vitest from a shell whose working directory has an upper-case drive letter.
- **Conventions:** one commit per phase, in English, `feat(tester-access/RF-01): phase N <name>` plus the attribution lines the session requires. Update `docs/tester-access/STATUS.md` after each phase. Regenerate `lib/diagnostico/database.types.ts` with `npm run db:types` after the migration. The integration suite must pass with questionnaire version 1 published and with version 2 published (restore the published version afterwards).
- **Live checks:** none. The spec declares "Live check: not applicable".

## Phase 1: Data model, settings and decision rules

- **Goal:** the database knows the tester mark and the check records, the settings reader and the pure decision rules exist and are tested, and the running registration is unchanged.
- **Covers:** RF-01 criteria 3, 4, 8 and 9 for the rules, the settings and the data (the route is wired in Phase 2).
- **Steps:**
  1. **Migration** - Add the tester mark to the attempts with its immutability guard, create the check table with row-level security and `set null` on the attempt, replace the attempt creation function with the version that takes the mark and the check result, and add the purge function (spec Sections 5 and 6).
  2. **Generated types and test helpers** - Regenerate the database types after the migration and add the new table to the list that the row-level security test walks.
  3. **Constants and settings reader** - Add the result list, the limits and the retention batch to the shared constants, add the settings reader that returns the configuration or nothing and never throws, and document the two settings, empty, in the environment example (spec Sections 3 and 4).
  4. **Tester access module and address helper** - Create the pure functions that read the parameter from a body, compare the secret in constant time, normalize the list and decide the result, plus the client-safe helper that reads `teste` from an address (spec Section 5).
  5. **Unit and SQL tests** - Write the unit tests of the rules, the settings and the address helper, and the integration tests of the migration contract: old-signature calls still work, a test mark without an accepted result is refused, the mark cannot change, the record survives the attempt, and the purge keeps recent rows.
- **Done when:** `tester-access.test.ts`, `tester-access-env.test.ts`, `tester-param.test.ts`, `tester-access-sql.test.ts` and the existing `rls.test.ts` and `schema.test.ts` (spec Section 7) pass, `tsc --noEmit` and the whole unit and integration suites are green.

## Phase 2: Registration route, form and Analytics

- **Goal:** registering through the link with an allowed e-mail creates a test attempt with its accepted record, every other case creates a normal attempt with an identical response, and the secret reaches no storage, address or third party.
- **Covers:** RF-01 criteria 1 to 9 (Provides: the tester mark of an attempt, used later by RF-02).
- **Steps:**
  6. **Attempt creation** - Let the creation function pass the mark and the check result to the database function, keeping the idempotency handling unchanged (spec Section 5).
  7. **Registration route** - Read the parameter outside the form schema, run the tester limit before the normal limit, record `limited` when the normal limit refuses, decide the result, create the attempt with the mark and fall back to a normal attempt when the tester-aware creation fails (spec Sections 1 and 5).
  8. **Registration form** - Read the parameter from the address only when the form is submitted, add it to the body only when present, and clear it from the address after a successful registration, with no storage, cookie or prop (spec Section 4).
  9. **Analytics script** - Move the inline Google Analytics configuration into a client-safe builder that sends the address and referrer without the parameter, and use it in the root layout without changing anything else there.
  10. **Route and fallback tests** - Write the integration tests of the route for criteria 1 to 9, the same-response check, the replay, the eleventh-registration case and the failure fallback, and the unit test that runs the Analytics script in a fake browser.
- **Done when:** `tester-access-route.test.ts`, `tester-access-fallback.test.ts`, `analytics-snippet.test.ts` and the existing `attempts-route.test.ts` (spec Section 7) pass, `tsc --noEmit` and the whole unit and integration suites are green, and `next build` succeeds.

## Phase 3: Retention purge and hardening

- **Goal:** check records are purged after 30 days by the daily job, static guards keep the secret out of logs, storage and the entry page, and the browser script passes.
- **Covers:** RF-01 criteria 8 and 9 (retention of the records and the guards), plus the browser verification of criteria 1 to 6 and 9.
- **Steps:**
  11. **Retention run** - Call the purge function from the daily retention run and add the purged count to the counts-only report (spec Sections 4 and 5).
  12. **Retention test** - Add the test that a record older than 30 days is purged and a recent one stays, and update the existing report-keys assertion for the new count.
  13. **Static guards** - Add the guard tests that no console call in the tester code names the secret or the parameter, that the form never writes cookies or browser storage, that the entry page does not read the parameter, and that the example settings have no value.
  14. **Browser verification** - Follow the verification script of the spec against the running app with the throwaway settings, record the evidence per step, and leave the local settings and the published questionnaire version as they were.
- **Done when:** `retention-job.test.ts` (including `the job purges tester checks older than 30 days and keeps newer ones`), `tester-secret-guard.test.ts` and the earlier test files (spec Section 7) pass, the browser script steps 1 to 10 pass, and the unit and integration suites are green with questionnaire version 1 and with version 2 published.
