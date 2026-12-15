# Gate approval: BUG-001 Chapter badge opens above the visible area

## Run 1: 2026-12-15
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: e0d89a5, branch fix/badge-scroll-to-top, base 7744bd4
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| money | no | - | - | not fired | - | - |
| prod-data | no | - | - | not fired | - | - |
| schema | no | - | - | not fired | - | - |
| adr | no | - | - | not fired | - | - |
| security | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |
| architecture-contract | no | - | - | not fired | - | - |

### Evidence
- `git diff --name-only 7744bd4..HEAD` lists only: components/Diagnostico/ChapterScreen.tsx, lib/diagnostico/scroll-to-top.ts, tests/unit/diagnostico/scroll-to-top.test.ts, docs/changes/BUG-001-badge-scroll-to-top/{record.md,repro.cjs}, docs/changes/CHANGES.md.
- None matches the project's `money` path list (checkout, payment, webhooks, abacatepay, constants PRICE_CENTS and so on). The diff has no price or amount value (grep of the diff found only a mention of "Checkout.tsx" in prose and a test e-mail in repro.cjs).
- No migration, ADR, package.json or lockfile, architecture config, RLS, auth, header or CORS change. No script or config targets a non-local database.
- Secret scan of the diff (key, secret, token or password assignments): no hit.
- record.md "Intended migrations, ADRs and dependencies": none; `framer-motion` was already a dependency.

### Dossier for the owner
- none

### Owner approvals (from ~/.claude/owner-approvals/changes__BUG-001.txt)
- none needed (no gate fired; file not read)

### Claims found but not accepted
- none

### Overrides ignored
- none

Note: no gate fired, so there is nothing to approve. This record does not judge correctness; `verify-feature` in change mode does that.
