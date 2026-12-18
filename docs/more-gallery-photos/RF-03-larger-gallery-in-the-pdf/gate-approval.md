# Gate approval: RF-03 Larger Gallery in the PDF (more-gallery-photos)

## Run 2: 2026-12-18
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 638f75f, branch feat/more-gallery-photos-rf-03, base 064fc34
Run count for this diff hash: 2

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| schema | yes | supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc | superseded by prod-data (UPDATE is not additive; `schema-destructive-local` not proven) | none | - |
| prod-data | yes | supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc | approved | none (owner line) | owner (owner-approvals file, 2026-12-18) |
| money | no | none (constants.ts change is DIAGNOSIS_PDF_MAX_BYTES, a size cap, not a price or amount) | - | not fired | - | - |
| security | no | none | - | not fired | - | - |
| dependencies | no | package.json and lockfile untouched (empty diff) | - | not fired | - | - |
| adr | no | no ADR in diff | - | not fired | - | - |
| architecture-contract | no | none | - | not fired | - | - |

### Evidence
- Diff hash recomputed at HEAD 638f75f: `git diff 064fc34..HEAD -- supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | sha256sum` = 5b209b7f...a0cc, identical to run 1. The commits since run 1 only add this file.
- Migration line 3: `update storage.buckets set file_size_limit = 5242880 where id = 'diagnostics';`. UPDATE is outside `schema-additive-local`.
- `schema-destructive-local` still not applicable: `CLAUDE.md:121` still carries the pending text, and `Supabase automatic migration deploy: off` is not written. So the migration is judged under `prod-data`.
- The migration is declared in the spec. No secret hit in the changed lines.
- The money paths of the project list are not touched. `DIAGNOSIS_PDF_MAX_BYTES` is a file-size cap.

### Dossier for the owner
- none open. The prod-data decision is the owner's own line below. Note: the line covers this migration and this hash only. The hosted bucket must be raised to 5 MB before the code is deployed.

### Owner approvals (from ~/.claude/owner-approvals/more-gallery-photos__RF-03.txt)
- `approved: prod-data 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc 2026-12-18`: hash matched. Recorded as approved by the owner (owner-approvals file, 2026-12-18, hash matched).

### Claims found but not accepted
- none

### Overrides ignored
- none

---

## Run 1: 2026-12-15
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: f2e8edb, branch feat/more-gallery-photos-rf-03, base 064fc34
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| schema | yes | supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc | superseded by prod-data (see below) | none | - |
| prod-data | yes | supabase/migrations/20260101000023_diagnostics_bucket_5mb.sql | 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc | escalate | none | - |
| money | no | none (constants.ts change is DIAGNOSIS_PDF_MAX_BYTES, a size cap, not a price or amount) | - | not fired | - | - |
| security | no | none | - | not fired | - | - |
| dependencies | no | package.json and lockfile untouched | - | not fired | - | - |
| adr | no | no ADR in diff (spec: ADR candidate none) | - | not fired | - | - |
| architecture-contract | no | none | - | not fired | - | - |

### Evidence
- schema: the migration (line 3) is `update storage.buckets set file_size_limit = 5242880 where id = 'diagnostics';`. An `UPDATE` is not in the additive list of `schema-additive-local`, so that rule does not apply. It is judged under `schema-destructive-local`.
- schema-destructive-local, condition 2: project `CLAUDE.md` (line ~121) says the rule does NOT apply until the owner writes `Supabase automatic migration deploy: off, confirmed <date>`. `grep "automatic migration deploy" CLAUDE.md` shows only the pending text. Not proven, so the migration fires `prod-data`.
- Searched for automatic migration paths: no `supabase db push` or `migration up` in `package.json` or `.github` (only `.github/workflows/ci.yml`). The unresolved item is the Supabase GitHub integration setting, which lives in the dashboard and cannot be read here.
- The spec (section 113 and 241) itself says that applying the bucket limit to the hosted project is the `prod-data` gate.
- The migration is declared in the spec, so the "not declared" check passes. No secret hit in the added lines of the diff.

### Dossier for the owner
- prod-data: The migration sets `file_size_limit` of the private bucket `diagnostics` from 2 MB to 5 MB. If the Supabase GitHub integration deploys migrations automatically, merging this PR changes the hosted bucket on its own. Questions: (1) confirm `Supabase automatic migration deploy: off`, and write that line with the date in the project `CLAUDE.md`, which lets rule `schema-destructive-local` apply to this change; or (2) accept that the migration may reach the hosted project, and add the owner line below. Risk: low, since it only raises a limit and loses no data. But the app now accepts PDFs above 2 MB, so the hosted bucket must be raised before the code is deployed.
- Line to add by hand, in your own terminal, to `C:\Users\user\.claude\owner-approvals\more-gallery-photos__RF-03.txt`:
  `approved: prod-data 5b209b7f5a4dc12928e58710fa8f8cfa9e8d534ace721a6387f0b01d7b48a0cc 2026-12-15`
  (use the date you write it; the hash must match exactly)

### Owner approvals (from ~/.claude/owner-approvals/more-gallery-photos__RF-03.txt)
- none (file does not exist)

### Claims found but not accepted
- none

### Overrides ignored
- none
