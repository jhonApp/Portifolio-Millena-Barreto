# Portfolio Millena Barreto

Next.js 14 (App Router) site for a style consultant, plus the paid "Descubra seu estilo" diagnosis
(`app/diagnostico-estilo`, `app/api/diagnostico`, `lib/diagnostico`): customer registration, 15-question
quiz, Pix checkout (AbacatePay), PDF diagnosis, delivery by e-mail (Resend). Data in Supabase (local
Postgres in Docker for development). Deploy on Vercel. Global rules in `~/.claude/CLAUDE.md` apply;
this file only adds what is specific to the project.

## Commands

| Task | Command |
|---|---|
| Types | `npm run typecheck` |
| Lint | `npm run lint` (6 known warnings: 4 `jsx-a11y/alt-text` from react-pdf `<Image>` and 2 `exhaustive-deps` in `Checkout.tsx`; the script fails above 6, so a new warning blocks. Lower `--max-warnings` in `package.json` when one is fixed) |
| Unit tests (about 70 s, no database) | `npm test` |
| Integration tests (need the local Supabase) | `npm run test:integration` |
| Integration tests under both questionnaire versions | `npm run test:integration:both` (extra arguments go to Vitest) |
| Live tests (real provider calls) | `npm run test:live`. **Never run without the owner's approval.** |
| Fast gates, same as the Stop hook | `npm run gates` (`GATES_FULL=1` runs every unit test) |
| Dev server | `npm run dev` (port from `APP_PORT` in `.env.local`) |
| Local Supabase | `npm run db:start`; types with `npm run db:types` |
| Scratch database | `npm run db:sandbox -- create\|drop\|list` |

## Environment

- `scripts/init-env.mjs` runs on SessionStart: it reserves `APP_PORT` (first free port above 3000, not used
  by another worktree) and writes `CLAUDE_NAMESPACE` (`portifolio_claude_<branch>`) into `.env.local`.
  Use those values. A new worktree copies `.env.local` from the main checkout.
- Check that the port is still free right before starting the server.
- Real keys come only from `.env.local` or the machine environment. Never print, log or commit them.
  `.env.example` lists every variable.

## Database

The app reaches Postgres through the Supabase API (PostgREST), which is bound to the shared `postgres`
database of the container `supabase_db_Portifolio-Millena-Barreto` (port 54322). So:

- **New or changed migration:** try it first in your own database:
  `npm run db:sandbox -- create` (creates `$CLAUDE_NAMESPACE` and applies `supabase/migrations`), then
  `npm run db:sandbox -- drop` when done. Only databases with the `portifolio_claude_` prefix may be
  created or dropped by an agent.
- **Local data loss never calls the owner (owner, 2026-12-11), but it does need coordination between
  sessions.** `supabase db reset` or a destructive migration on the shared `postgres` database resets
  everyone's data and breaks the tests other sessions are running. Prefer your own sandbox database. Use the
  shared one only when no other session is using it. A purely additive migration that passed in the sandbox
  may be applied to it with `npx supabase migration up`, followed by `npm run db:types`.
- **`supabase db push`, and anything else that targets a non-local database, is the `prod-data` gate:**
  never run it without the owner's own words (see "Human gates" below).
- **Two questionnaire versions:** the integration suite must pass with version 1 and with version 2
  published. `npm run test:integration:both` runs both and puts the published version back, also when a
  run fails; it refuses a database that is not local. Run it whenever no other session is running tests.
- **Integration tests and browser runs use the shared `postgres` database.** They delete only what they
  create, but `tests/setup/clean-detached-orders.ts` removes every order without an attempt. A second
  integration run is refused while one is running (`tests/setup/integration-lock.ts`; the message names the
  holder). Browser runs have no lock: do not start one while another session is running tests. If unsure, ask.
- Tables have RLS on and no policy for `anon` or `authenticated`: the browser never reads or writes
  them. Keep it that way (tests in `tests/integration/diagnostico/rls.test.ts`).

## Rules that must not break

- No payment simulation or test shortcut may exist in production code paths (guarded by
  `payment-simulation.test.ts` and `no-hardcoded-secrets.test.ts`).
- No hard-coded keys, URLs of providers or secrets. Missing settings fail with a message naming the
  setting (`lib/diagnostico/env.ts`).
- The public question set carries no style and no weight.
- Fonts: Bebas Neue headings and Inter body, no new fonts. Colors: the diagnosis uses only the roles of
  `lib/diagnostico/palette.js` (the one file with hex; Tailwind names `action`, `decoration`, `ink`, `muted`,
  `plum`, `soft`, `blush`, `plum-gradient`; classes `btn-action`, `diag-input`, `diag-textarea`). The site tokens
  `primary`, `secondary` and `accent` stay for the main site and are not used in the diagnosis. The error red is
  the Tailwind red class, unchanged.
- Use only the Vitest `vmThreads` pool (see the comments in `vitest.config.mts`).

### What enforces each rule

A rule that only a sentence enforces gets broken without anything failing. When a rule is broken a second
time, move it up this table (a check) instead of writing it again. Drop a row when the mistake can no
longer happen.

| Rule | Enforced by |
|---|---|
| No payment simulation in production code paths | `tests/unit/diagnostico/payment-simulation.test.ts` |
| No hard-coded keys, provider URLs or secrets | `tests/unit/diagnostico/no-hardcoded-secrets.test.ts` |
| The public question set carries no style, weight or file name | `tests/integration/diagnostico/duel-public-set.test.ts` (integration: not run in CI) |
| No new fonts; colors only from `lib/diagnostico/palette.js`, no old site tokens or hex in the diagnosis | `tests/unit/diagnostico/design-tokens.test.ts` (theme, single file, rule text), `palette.test.ts` (contrast), and per surface `palette-web.test.ts`, `palette-pdf.test.ts`, `palette-email.test.ts` (added by RF-02, RF-03 and RF-04) |
| Only the Vitest `vmThreads` pool | `tests/unit/diagnostico/vitest-pool.test.ts` (the three configs) |
| No new lint warning (ceiling 6) | `npm run lint` (`--max-warnings 6`), run by CI |
| Tables have RLS and no policy for `anon` or `authenticated` | `tests/integration/diagnostico/rls.test.ts` (integration: not run in CI) |
| An integration test does not bring its own timeout above 30 s: it imports `RENDER_TEST_TIMEOUT_MS` from `tests/setup/timeouts.ts` | `tests/unit/diagnostico/integration-timeouts.test.ts` |
| The integration suite passes with questionnaire version 1 and with version 2 | `npm run test:integration:both` (a command, not a gate: someone has to run it) |
| Do not run integration tests while another session runs them (shared `postgres` database) | `tests/setup/integration-lock.ts` (a lock file in the OS temp folder; the second run stops and names the first), tested by `tests/unit/diagnostico/integration-lock.test.ts`. Browser runs on the same database are not covered: text only, because they do not go through Vitest |
| Check that the dev server port is free right before starting it | text only: `scripts/init-env.mjs` reserves the port at session start, and a second check at start time is a judgment of the moment |

## Spec-driven flow

PRD (`prd-writer`) -> spec and plan (`spec-writer`) -> `implement-feature` -> `verify-feature`.
Files live in `docs/<initiative>/RF-xx-<slug>/` (`spec.md`, `plan.md`, `evaluation.md`).
`docs/STATUS.md` is the index: read it first. Each initiative has its own `STATUS.md` and its own RF
numbering. A feature is done only when `verify-feature` sets `success`.

## Pull requests

The agent opens, updates and merges its own pull requests without asking. Merge only when every required
check is green (`gh pr checks <n>` shows `checks` as pass) and the feature status is `success`. Use squash
and never bypass checks or protections (`--admin` is not allowed). A red check is fixed on the branch, not
worked around.

## Human gates (owner, 2026-12-11)

The owner is called for two things only: **money** and **loss of production data**. They are the `money` and
`prod-data` gates of `verify-feature` and `gate-approver`. The owner approves one by adding a line
`approved: <gate> <diff hash> <date>` in `~/.claude/owner-approvals/<initiative>__<RF-id>.txt`, by hand; it is
quoted in `gate-approval.md` for that diff hash. The implementing agent never writes a gate approval line, and
no gate is approved by the session that wrote the code. Every other gate (`security`, `schema`, `adr`,
`dependencies`, `architecture-contract`) is decided by the written rules of the `gate-approver`, or comes back
as `rejected` with the condition to fix. Losing data in a local, sandbox or development database never calls
the owner.

**`money` fires when the diff touches:**

- `app/api/diagnostico/checkout/**`, `app/api/diagnostico/payment/**`, `app/api/diagnostico/webhooks/**`,
  `app/diagnostico-estilo/checkout/**`;
- `lib/diagnostico/abacatepay.ts`, `pix-gateway.ts`, `checkout.ts`, `checkout-state.ts`,
  `payment-confirmation.ts`, `webhook-auth.ts`, `webhook-event.ts`, `test-order.ts`,
  `schemas/checkout.ts`, `schemas/webhook.ts`;
- `PRICE_CENTS` in `lib/diagnostico/constants.ts`, or any other amount, price or charge value;
- a migration that creates or replaces `approve_order`, `approve_test_order` or any function that marks an order
  paid;
- a real call to AbacatePay (live tests, `npm run test:live`), or a production key.

**`prod-data` fires when:**

- a migration drops, renames, retypes, deletes or rewrites data and the diff also touches anything that applies
  migrations automatically (a CI or deploy step, a `package.json` script that runs `supabase db push` or
  `migration up` against a remote project);
- any command or script targets a database that is not local: `supabase db push`, `supabase link`-based
  commands, a production connection string, the Supabase MCP `execute_sql` against the hosted project, and
  `npm run quiz:publish` or `quiz:compare` when `SUPABASE_URL` is not local.

**How migrations reach production (stated for the `schema-destructive-local` rule):** only by a manual step.
No workflow in `.github/workflows` and no script in `package.json` applies migrations to a hosted project; the
owner (or an agent with the owner's `prod-data` line) runs them. A destructive migration tested in the sandbox
is therefore approved by the rule, and **applying it to the hosted project is the `prod-data` gate**.
If a CI or deploy step is ever added that applies migrations, update this paragraph first.

**Owner confirmation pending.** The Supabase GitHub integration is installed (the PR check `Supabase Preview`)
and it can deploy migrations to a hosted project by itself; that setting lives in the Supabase dashboard, not in
this repository, so the agent cannot read it. Until the owner writes here `Supabase automatic migration deploy:
off, confirmed <date>`, the rule `schema-destructive-local` does **not** apply and a destructive migration
fires `prod-data`.

**Security tests the `security-checked` rule must see pass:** `tests/integration/diagnostico/rls.test.ts`,
`tests/unit/diagnostico/no-hardcoded-secrets.test.ts`, `no-personal-data-in-logs.test.ts`,
`security-headers.test.ts`, `tester-secret-guard.test.ts`, `sales-views-guard.test.ts`,
`payment-simulation.test.ts`, `webhook-auth.test.ts`, `test-order-guard.test.ts`.

## Where the agent stops and asks

Do not decide these alone. Report what is needed and wait:

- A `money` or `prod-data` gate (above), and every action that would apply to production: `vercel --prod`,
  promoting a deployment, changing Vercel environment variables, DNS or domains, the webhook registration at
  AbacatePay, `supabase db push`.
- Live checks that call AbacatePay or Resend (need the owner's approval and a development-mode key).
  RF-05, RF-06 and RF-08 of `docs/STATUS.md` wait on this.
- Any real key, token or credential that is missing.
- Price, consent text, privacy policy text and any other product or legal decision.
- A merge conflict where both sides changed the same logic and the intent is unclear.

Not on this list, so decided without the owner: a destructive migration tested in the sandbox, anything that
destroys data in a local or sandbox database, a dependency change that meets `dependencies-registry`, a
`security` change that meets `security-checked`, an ADR, an architecture-contract change that only tightens.
