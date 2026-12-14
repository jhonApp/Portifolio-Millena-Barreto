# Gate approval: RF-01 Fixed Navigation Bar (sticky-quiz-nav)

## Run 1: 2026-12-14
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: e36e292, branch feat/sticky-quiz-nav-rf-01, base 5320ccf
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| money | no | - | - | not fired | - | - |
| prod-data | no | - | - | not fired | - | - |
| schema | no | - | - | not fired | - | - |
| adr | no | - | - | not fired | - | - |
| security | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |
| architecture-contract | no | - | - | not fired | - | - |

### Evidence
- `git diff --name-only 5320ccf..HEAD` lists: components/Diagnostico/Questionnaire.tsx, components/Diagnostico/QuestionnaireNavBar.tsx, lib/diagnostico/questionnaire-state.ts, two unit tests under tests/unit/diagnostico/, and docs files. None matches a `money` path of the project CLAUDE.md. No migration, ADR, package.json or lockfile, or architecture config is in the diff.
- Grep of the added lines in components, lib and tests for price, amount, cents, checkout, payment, webhook, secret, token, password, api_key, supabase and fetch( found no match. No amount or charge value was changed, and no secret was added.
- Spec states "no table, column or migration" (spec.md:125).
- Code-area diff hash (informational, no gate fired): 4bb1bf4c8107b8cb0de3280e8d49a77eea16f4aa291eaafb8bb29dc76e55464c
- The `security` gate was judged as not fired because no access, auth, RLS, CORS or route change is in the diff. This rests on the file list and the grep, not on a full read of the source.

### Dossier for the owner
- none

### Owner approvals
- none needed (no gate fired)

### Claims found but not accepted
- none

### Overrides ignored
- none
