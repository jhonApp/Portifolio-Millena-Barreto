# Gate approval: RF-01 Gallery Photo Delivery to the Result Screen (result-gallery)

## Run 1: 2026-12-15
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 8cec93c, branch feat/result-gallery-rf-01, base aa4e26d (merge-base with origin/master)
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| money | no | none of the project's money paths; no price, amount, provider or order-approval content in the added lines | - | not fired | - | - |
| prod-data | no | no migration, no script or config targeting a non-local database | - | not fired | - | - |
| schema | no | no migration in the diff | - | not fired | - | - |
| dependencies | no | package.json and lockfile unchanged | - | not fired | - | - |
| architecture-contract | no | no architecture-test configuration changed | - | not fired | - | - |
| security | yes (new public route that grants access to paid content by token) | `app lib next.config.mjs tests` (app/api/diagnostico/result/gallery/..., lib/diagnostico/result-gallery*.ts, next.config.mjs, the 4 tests) | 719162a407a1ff5d720a66a5759039ffa2aa143a5c4b3ce1398d14a24413ed73 | approved | security-checked | gate-approver (rule) |
| adr | yes | docs/adr/0003-result-gallery-photos-are-served-by-a-token-gated-route.md | 8a32531bd16511034db6e22985d6a7a8e57b614d1ad324db9a534971c1b1f310 | approved | adr-added | gate-approver (rule) |

### Evidence
- security (1) secret scan: grep of the added lines in app, lib, tests and next.config.mjs for key, secret, password, token literals, price, amount, abacate, approve_ found nothing (no `secret-in-diff` hit; the only "token" uses are variable names).
- security (2) security tests seen passing: `npx vitest run` on result-gallery, result-gallery-handler, deployed-files, no-hardcoded-secrets, no-personal-data-in-logs, security-headers, payment-simulation, tester-secret-guard, sales-views-guard, webhook-auth, test-order-guard: 11 files, 48 tests passed. Integration (local Supabase, no other test runner active): result-gallery-route.test.ts and rls.test.ts: 2 files, 8 tests passed. The full integration suite was not run.
- security (3) no test removed: `git diff base..HEAD -- tests` has 0 removed lines; no `.skip` or `.only` in the new tests. deployed-files.test.ts was only extended.
- security (4) denied case: `tests/integration/diagnostico/result-gallery-route.test.ts:67` "refuses an unknown, expired or revoked link and an unpaid order with the same 404" and `:99` "a position beyond the selection and an unknown place are 404 and never another photo". The handler (handler.ts:25-36) returns the generic 404 unless `loadResultByToken` is `ready`. Token is not logged (handler.ts:48-49).
- security (5): no money or prod-data path touched (list in the table above checked against the project CLAUDE.md).
- adr: ADR 0003 is new, declared in spec.md Section 3 ("Candidate ADR"), supersedes nothing, and no other ADR file is in the diff.
- next.config.mjs change only adds `outputFileTracingIncludes` entries for the gallery folder; it adds no header, CORS or rewrite change.

### Dossier for the owner
- none

### Owner approvals (from ~/.claude/owner-approvals/result-gallery__RF-01.txt)
- none needed; no gate was open for the owner (file not read).

### Claims found but not accepted
- none

### Overrides ignored
- none
