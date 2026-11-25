# Feature status

Central state of the tester access link features (docs/prd/PRD-Tester-Access-Link.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the tester access link PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md` or `docs/quiz-loading/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | none | yes | 0/3 | 0/9 | n/a | aborted at phase 1 | none |
| RF-02 | Payment-free Test Order | 2 | RF-01 | no | none | none | none | not started | none |
| RF-03 | Test Order Isolation and Cleanup | 3 | RF-02 | no | none | none | none | not started | none |

## Criteria

### RF-01. Tester Access Link and Allowed E-mails
Last run: 2026-11-24, implement-feature stopped before the database step (uncommitted work in the tree)
- Written and passing: unit suite 419/419 (tester-access, tester-access-env, tester-param, analytics-snippet, tester-secret-guard, constants), `tsc --noEmit` clean.
- Written, NOT run: integration tests (tester-access-route, tester-access-fallback, tester-access-sql, retention-job) and the browser script. Reason: migration 20260101000020 was not applied to the local Supabase (permission denied: shared database).
- Criteria 1 to 9: — (not proven: integration tests did not run).
