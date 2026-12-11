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
- **Never run `supabase db reset`, `db push` or a destructive migration against the shared `postgres`
  database** from a parallel session without the owner's approval. It resets everyone's data.
  Exception, authorized in advance (owner, 2026-11-30): a purely additive migration (create table, add
  column, function or index) that already passed in the sandbox may be applied to the local shared database
  with `npx supabase migration up`, followed by `npm run db:types`. Drops, renames, type changes and data
  rewrites still need the owner.
- **Two questionnaire versions:** the integration suite must pass with version 1 and with version 2
  published. Run both (`makeVersionOneLive` in `tests/integration/diagnostico/helpers.ts` restores
  version 2) whenever no other session is running tests.
- **Integration tests and browser runs use the shared `postgres` database.** They delete only what they
  create, but `tests/setup/clean-detached-orders.ts` removes every order without an attempt. Do not run
  them while another session is running them. If unsure, ask.
- Tables have RLS on and no policy for `anon` or `authenticated`: the browser never reads or writes
  them. Keep it that way (tests in `tests/integration/diagnostico/rls.test.ts`).

## Rules that must not break

- No payment simulation or test shortcut may exist in production code paths (guarded by
  `payment-simulation.test.ts` and `no-hardcoded-secrets.test.ts`).
- No hard-coded keys, URLs of providers or secrets. Missing settings fail with a message naming the
  setting (`lib/diagnostico/env.ts`).
- The public question set carries no style and no weight.
- The site design tokens (Bebas Neue headings, Inter body, existing Tailwind theme) are reused. Do not add fonts or colors.
- Use only the Vitest `vmThreads` pool (see the comments in `vitest.config.mts`).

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

## Where the agent stops and asks

Do not decide these alone. Report what is needed and wait:

- Live checks that call AbacatePay or Resend (need the owner's approval and a development-mode key).
  RF-05, RF-06 and RF-08 of `docs/STATUS.md` wait on this.
- Any real key, token or credential that is missing.
- Production: `vercel --prod`, promoting a deployment, changing Vercel environment variables, DNS or domains,
  the webhook registration at AbacatePay.
- Price, consent text, privacy policy text and any other product or legal decision.
- A migration that drops, renames or rewrites data, or that must run on a database that is not local.
- The `security` gate of `verify-feature` (secrets, authentication, permissions, code that approves an
  order, log redaction). The owner approves it by typing `approved: security` to the `gate-approver` or to
  `verify-feature`; it is quoted in `gate-approval.md` for that diff hash. The implementing agent never
  writes a gate approval line, and no gate is approved by the session that wrote the code.
- A merge conflict where both sides changed the same logic and the intent is unclear.
