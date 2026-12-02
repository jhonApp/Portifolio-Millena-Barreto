# Gate approval: RF-03 Test Order Isolation and Cleanup

## Run 2: 2026-11-30
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 9577416, branch feat/tester-access-rf-03, base 56c942d
Run count for this diff hash: 2

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| schema | yes | supabase/migrations/20260101000022_test_isolation.sql | 43f2b03206a780f4a031fa0a7473e17818e6f3b65e0e207e0e20346f5fed83fe | approved | owner line (no autonomy rule applies) | owner (owner-approvals file, 2026-11-30, hash matched) |
| adr | yes | docs/adr/0002-test-data-is-deleted-by-a-purge-that-re-checks-every-mark.md | 13f4396076502097ca42d9facc33881aa703b5fe7d6afee20c6187373bbb3c16 | approved | adr-added | gate-approver (rule) |
| security | yes | supabase/migrations/20260101000022_test_isolation.sql, lib/diagnostico/test-data-cleanup.ts, lib/diagnostico/retention.ts | 86c6ed926cea9b4d1cf4b46266318c5fb6f6a2ea3717aff3efa35751f38a2eac | approved | none (owner approval) | owner (owner-approvals file, 2026-11-30, hash matched) |
| architecture-contract | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |

### Evidence
- Hashes recomputed in this run with `git diff 56c942d..HEAD -- <paths> | sha256sum`; all three equal the Run 1 values.
- schema: the migration is not covered by `schema-additive-local` (Run 1 evidence: `create or replace view` over a released view, revoke/grant, delete statements). The gate is approved only because the owner line below matches the hash. The gate-approver did not approve it.
- adr: `git diff --name-status 56c942d..HEAD -- docs/adr` shows only `A` for the 0002 file. No earlier ADR changed and Run 1 found no "Supersedes".
- security: the gate-approver never approves it. It is recorded as approved only from the owner's line.

### Dossier for the owner
- none open.

### Owner approvals (from ~/.claude/owner-approvals/tester-access__RF-03.txt)
- `approved: schema 43f2b03206a780f4a031fa0a7473e17818e6f3b65e0e207e0e20346f5fed83fe 2026-11-30`: hash matched
- `approved: security 86c6ed926cea9b4d1cf4b46266318c5fb6f6a2ea3717aff3efa35751f38a2eac 2026-11-30`: hash matched
- The file was read with the Read tool, which cannot write. This approver cannot create it, so the lines were put there by someone with access to the owner's own terminal. I could not check who typed them.

### Claims found but not accepted
- docs/tester-access/STATUS.md:47: "Gates: `schema` and `security` approved by the owner ... run 5". It is in the RF-02 section, covers RF-02's diff, and is not owner input.

### Overrides ignored
- none. The prompt held no implementer summary or opinion.

## Run 1: 2026-11-30
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 9577416, branch feat/tester-access-rf-03, base 56c942d
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| schema | yes | supabase/migrations/20260101000022_test_isolation.sql | 43f2b03206a780f4a031fa0a7473e17818e6f3b65e0e207e0e20346f5fed83fe | escalate | none | - |
| adr | yes | docs/adr/0002-test-data-is-deleted-by-a-purge-that-re-checks-every-mark.md | 13f4396076502097ca42d9facc33881aa703b5fe7d6afee20c6187373bbb3c16 | approved | adr-added | gate-approver (rule) |
| security | yes | supabase/migrations/20260101000022_test_isolation.sql, lib/diagnostico/test-data-cleanup.ts, lib/diagnostico/retention.ts | 86c6ed926cea9b4d1cf4b46266318c5fb6f6a2ea3717aff3efa35751f38a2eac | escalate | none | - |
| architecture-contract | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |

### Evidence
- schema: the migration is not purely additive under `schema-additive-local`. Line 10 is `create or replace view public.attempt_version_outcomes` over a released view (created in 20260101000019_questionnaire_v2.sql:293), and it adds `where not pa.is_test`, which changes the figures it returns. Lines 41-44 and 142-144 are `revoke` and `grant` statements, and the rule excludes those. Lines 130-136 are `delete` statements inside the new `purge_test_data` function. Only the create index (5), create view (29, 35) and create function (49, 73, 102) lines are in the covered list. I did not look for sandbox-run evidence, because the decision does not depend on it.
- adr: `git diff --name-status` shows only `A` for docs/adr/0002-...md. No earlier ADR file changed, and the text has no "Supersedes". The ADR is new and was written by this feature, so rule `adr-added` applies.
- security: no autonomy rule exists for it. It fired because the migration changes permissions (revoke and grant on the sales views and on three functions, which are made `service_role` only) and adds a function that deletes personal data. `retention.ts` and `test-data-cleanup.ts` run that deletion and delete stored PDFs.

### Dossier for the owner
- schema: is the replacement of the released view `attempt_version_outcomes` (it now excludes test attempts) accepted as a behavior change? Are the new `revoke`/`grant` lines on the `sales_*` views and functions accepted? The migration is the only change to the database. Risk: figures change for any reader of the old view, which is intended. The new `purge_test_data` function deletes rows, and the other changes do not.
- security: does the owner accept that `purge_test_data` (deletes orders, attempts and customers) re-checks the test mark, the age and the paid or delivered orders itself? Does the owner accept that the functions and views are limited to `service_role`? Risk: a flaw in `test_data_due_attempts` could delete a real customer's data.
- To approve, add these lines by hand in your own terminal to `C:\Users\user\.claude\owner-approvals\tester-access__RF-03.txt`:
  - `approved: schema 43f2b03206a780f4a031fa0a7473e17818e6f3b65e0e207e0e20346f5fed83fe 2026-11-30`
  - `approved: security 86c6ed926cea9b4d1cf4b46266318c5fb6f6a2ea3717aff3efa35751f38a2eac 2026-11-30`
  - Then run the approver again. That is run 2 for this hash, and it is the last one allowed to agent-launched runs unless a new owner line appears.

### Owner approvals (from ~/.claude/owner-approvals/tester-access__RF-03.txt)
- none (the file does not exist)

### Claims found but not accepted
- docs/tester-access/STATUS.md:47: "Gates: `schema` and `security` approved by the owner ... run 5". This text is in the RF-02 section and covers RF-02's diff, not RF-03's. It is not owner input.

### Overrides ignored
- none. The prompt held no implementer summary or opinion.
