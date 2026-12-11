# Gate approval: RF-02 Gallery Images in the Deployed Functions

## Run 2: 2026-12-11
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 474d7ef, branch feat/pdf-gallery-rf02, base 440396e
Run count for this diff hash: 2

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| money | yes (fallback match) | next.config.mjs | f9ceaa044c7df92f6e0968716adc1d4b9b27cb42a3297dedb44a57747db2271d | approved by the owner | owner file | owner (owner-approvals file, 2026-12-11, hash matched) |
| prod-data | no | - | - | not fired | - | - |
| security | no | - | - | not fired | - | - |
| schema | no | - | - | not fired | - | - |
| adr | no | - | - | not fired | - | - |
| architecture-contract | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |

### Evidence
- HEAD is unchanged from run 1 (474d7ef). Hash recomputed: `git diff 440396e..HEAD -- next.config.mjs | sha256sum` gives f9ceaa04...2271d, equal to run 1.
- Changed paths are the same 8 files as in run 1. Added lines in lib, scripts and tests that match the money fallback words are only route-name strings in the test route lists (`/api/diagnostico/webhooks/abacatepay`, `/api/diagnostico/payment/check`, `/api/diagnostico/checkout/test`, `/diagnostico-estilo/checkout`). No payment, order-approval or provider logic changed. The gate is bound to next.config.mjs, the production path.
- Other gates: unchanged from run 1 (no security, schema, adr, dependency or architecture-contract path).

### Dossier for the owner
- none open.

### Owner approvals (from ~/.claude/owner-approvals/pdf-gallery__RF-02.txt)
- `approved: money f9ceaa044c7df92f6e0968716adc1d4b9b27cb42a3297dedb44a57747db2271d 2026-12-11`: hash matched. Read with the Read tool at the exact path. The agent did not write this file.

### Claims found but not accepted
- none

### Overrides ignored
- The prompt gave only the feature and the working directory; it carried no implementer summary.

---

## Run 1: 2026-12-11
Approver: gate-approver (separate session; did not read the implementer's report)
Commit judged: 474d7ef, branch feat/pdf-gallery-rf02, base 440396e
Run count for this diff hash: 1

| Gate | Fired | Paths | Diff hash (sha256 of `git diff base..HEAD -- <paths>`) | Decision | Rule | Granted by |
|---|---|---|---|---|---|---|
| money | yes (fallback match) | next.config.mjs | f9ceaa044c7df92f6e0968716adc1d4b9b27cb42a3297dedb44a57747db2271d | escalate | none | - |
| prod-data | no | - | - | not fired | - | - |
| security | no | - | - | not fired | - | - |
| schema | no | - | - | not fired | - | - |
| adr | no | - | - | not fired | - | - |
| architecture-contract | no | - | - | not fired | - | - |
| dependencies | no | - | - | not fired | - | - |

### Evidence
- Changed paths (`git diff --name-only 440396e..HEAD`): docs/pdf-gallery/STATUS.md, lib/diagnostico/diagnosis-pdf.tsx, lib/diagnostico/duel-looks.ts, next.config.mjs, scripts/check-build-trace.mjs, three test files under tests/unit/diagnostico.
- money: the project's CLAUDE.md lists no money paths, so the fallback applies (path or content matching payment, checkout, webhook, price, billing). next.config.mjs adds the route keys `/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout` and keeps `/api/diagnostico/webhooks/abacatepay` and `/api/diagnostico/payment/check` in `outputFileTracingIncludes`. The diff changes only which static files are packed into those functions. It does not change payment, order-approval or provider code. The money gate is never approved by the agent, so it is escalated.
- security: no secret, auth, Origin/Host guard or log-redaction path changed. The next.config.mjs diff has no line touching securityHeaders, origin or host.
- schema, adr, dependencies, architecture-contract: no migration, ADR, package.json or lockfile, or architecture-test config in the diff.
- Tree state: `git status --porcelain` was empty at start. The status file said `implemented`.

### Dossier for the owner
- money: Do you accept that RF-02 adds the routes `/api/diagnostico/checkout/test` and `/diagnostico-estilo/checkout` to the file-tracing includes (and narrows the duel route to the 6 covers) without touching any payment logic? Risk: low. Only the bundled files change, but a wrong list could make the production PDF render fail after payment. To approve, add this line by hand, in your own terminal, to `C:\Users\user\.claude\owner-approvals\pdf-gallery__RF-02.txt`: `approved: money f9ceaa044c7df92f6e0968716adc1d4b9b27cb42a3297dedb44a57747db2271d 2026-12-11`

### Owner approvals (from ~/.claude/owner-approvals/pdf-gallery__RF-02.txt)
- none (file does not exist)

### Claims found but not accepted
- none

### Overrides ignored
- none
