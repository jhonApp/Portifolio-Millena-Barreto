# Feature status

Central state of the tester access link features (docs/prd/PRD-Tester-Access-Link.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-03 here are the ones of the tester access link PRD. They are not the IDs of `docs/STATUS.md`, `docs/quiz-v2/STATUS.md` or `docs/quiz-loading/STATUS.md`.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | none | yes | 3/3 | 9/9 | n/a | implemented | 2026-11-25, de3aa7d |
| RF-02 | Payment-free Test Order | 2 | RF-01 | no | none | none | none | not started | none |
| RF-03 | Test Order Isolation and Cleanup | 3 | RF-02 | no | none | none | none | not started | none |

## Criteria

### RF-01. Tester Access Link and Allowed E-mails
Last run: 2026-11-25, commit de3aa7d (implement-feature)
- ✓ 1. Allowed e-mail with the link: test attempt, identical screens (tester-access-route.test.ts::an allowed e-mail with the right secret creates a test attempt and an accepted record, a test registration answers like a normal one; browser steps 2 and 3: same text, is_test true + accepted)
- ✓ 2. E-mail outside the list: normal attempt, no sign (tester-access-route.test.ts::an e-mail outside the list creates a normal attempt and an email_not_allowed record; browser step 4)
- ✓ 3. Wrong or no secret: normal attempt, same response (tester-access-route.test.ts::a wrong secret with an allowed e-mail creates a normal attempt and a wrong_secret record, no parameter creates a normal attempt and no record, a malformed or very long parameter is a wrong secret and never a 400; browser step 5 and 10)
- ✓ 4. Secret or list missing: all normal, nothing accepted (tester-access-route.test.ts::with the secret missing every registration is normal and nothing is accepted, with the list empty ..., a secret shorter than 32 characters turns the access off; tester-access-env.test.ts; browser step 6: not_configured)
- ✓ 5. Fourth test with the same e-mail works (tester-access-route.test.ts::the same allowed e-mail registers four test attempts with no use limit; browser step 7: 4 accepted in a row)
- ✓ 6. Changed secret: old link is normal (tester-access-route.test.ts::after the secret changes the old link is normal and earlier test attempts keep their mark; browser step 8: wrong_secret, earlier marks kept)
- ✓ 7. 11th registration: normal 429 and a limited record (tester-access-route.test.ts::the eleventh registration with the parameter gets the normal 429 and a limited record without an attempt, the tester limit counts only requests that carry the parameter; not repeated in the browser by design)
- ✓ 8. Record has time, result and attempt only (tester-access-route.test.ts::a check record holds only id, time, result and attempt, no record or response contains the secret or the typed e-mail; tester-access-sql.test.ts::the check keeps its record when the attempt is deleted)
- ✓ 9. Secret appears nowhere (tester-access-route.test.ts::the secret is not in the response, the cookie or any logged line; tester-secret-guard.test.ts; analytics-snippet.test.ts; browser step 9: no secret in cookies, storage, final address or any Google Analytics request; see the deviations below)
Unit 419/419, `tsc` and `next build` pass. Integration: the full suite was green once the five time-sensitive tests of other areas (deletion, result-routes, generation-handoff) were re-run alone after the machine slept mid-run; tester-access tests 17/17 route, fallback and SQL included. Lint: not configured in the project. The integration suite was not run with questionnaire version 1 and version 2 published separately (the feature does not touch the questionnaire).
Deviations from the spec (spec not edited):
- The browser run found two leaks to Google Analytics that no automated test covered: the GA4 `form_start` event sends the page address as `form_destination`, and the history-change `page_view` sends the dirty address as `dr`. Fixes: the form has an explicit clean `action`, and a tester registration leaves with a full page load (`window.location.assign`) instead of `replaceState` plus `router.push`. A normal registration is unchanged.
- The secret does appear once in the response HTML of the link request itself, inside Next's own bootstrap script (`urlParts`, the requested address echoed back, `Cache-Control: no-store`). It is not rendered content and is not in any later request; it cannot be removed without changing how the link works.
- The registration POST and the page assets still carry the full address in the same-origin `Referer` header to our own server until the page is left (residual risk already listed in the spec).
- The database types were first edited by hand and then regenerated with `npm run db:types` after the migration was applied to the local Supabase (with the owner's approval).
