# Feature status

Central state of the tester access link features (docs/prd/PRD-Tester-Access-Link.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the tester access link PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md` or `docs/quiz-loading/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | none | yes | 3/3 | 8/9 | n/a | needs human | 2026-11-27, 7ff4e6d |
| RF-02 | Payment-free Test Order | 2 | RF-01 | no | none | none | none | not started | none |
| RF-03 | Test Order Isolation and Cleanup | 3 | RF-02 | no | none | none | none | not started | none |

## Criteria

### RF-01. Tester Access Link and Allowed E-mails
Last run: 2026-11-27, commit 7ff4e6d (verify-feature, cycle 1 of 4: needs human)
- ✓ 1. Allowed e-mail with the link: test attempt, identical screens (tester-access-route.test.ts; browser steps 2 and 3: same visible text, is_test true + accepted)
- ✓ 2. E-mail outside the list: normal attempt, no sign (tester-access-route.test.ts; browser step 4: email_not_allowed, is_test false)
- ✓ 3. Wrong or no secret: normal attempt, same response (tester-access-route.test.ts; browser steps 5 and 10: wrong_secret, no record without parameter, empty and 300-character parameters register normally)
- ✓ 4. Secret or list missing: all normal, nothing accepted (tester-access-route.test.ts, tester-access-env.test.ts; browser step 6: not_configured)
- ✓ 5. Fourth test with the same e-mail works (tester-access-route.test.ts; browser step 7: 4 accepted in a row)
- ✓ 6. Changed secret: old link is normal (tester-access-route.test.ts; browser step 8: wrong_secret, earlier marks kept)
- ✓ 7. 11th registration: normal 429 and a limited record (tester-access-route.test.ts; not repeated in the browser by design)
- ✓ 8. Record has time, result and attempt only (tester-access-route.test.ts, tester-access-sql.test.ts)
- — 9. Secret appears nowhere: unknown. Page, storage, cookies, later addresses and every Google request are clean, but the Next dev server prints the secret in its own request line `GET /diagnostico-estilo?teste=<secret>` (10 of 10 link requests); spec script step 9 expects zero. Owner decides: accept request-line logs as the residual risk the spec already names, or change the script. Details in evaluation.md
Gates fired and not approved: `security`, `schema`.
Implementer notes kept from the previous run:
Deviations from the spec (spec not edited):
- The browser run found two leaks to Google Analytics that no automated test covered: the GA4 `form_start` event sends the page address as `form_destination`, and the history-change `page_view` sends the dirty address as `dr`. Fixes: the form has an explicit clean `action`, and a tester registration leaves with a full page load (`window.location.assign`) instead of `replaceState` plus `router.push`. A normal registration is unchanged.
- The secret does appear once in the response HTML of the link request itself, inside Next's own bootstrap script (`urlParts`, the requested address echoed back, `Cache-Control: no-store`). It is not rendered content and is not in any later request; it cannot be removed without changing how the link works.
- The registration POST and the page assets still carry the full address in the same-origin `Referer` header to our own server until the page is left (residual risk already listed in the spec).
- The database types were first edited by hand and then regenerated with `npm run db:types` after the migration was applied to the local Supabase (with the owner's approval).
