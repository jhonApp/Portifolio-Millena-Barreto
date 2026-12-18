# Feature status

Central state of the diagnosis palette aligned with the site (docs/prd/PRD-Diagnosis-Palette.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-04 here are the ones of the diagnosis palette PRD. They are not the IDs of `docs/STATUS.md`, `docs/more-gallery-photos/STATUS.md` or the other initiatives.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Single Source of Colors and Theme Tokens | 1 | none | yes | 3/3 | 6/6 | n/a | success | 2026-12-18 @ 1219eb1 |
| RF-02 | Palette on the Web Screens | 2 | RF-01 | yes | 3/3 | 9/9 | n/a | implemented | 2026-12-18 @ 359042b |
| RF-03 | Palette in the PDF | 2 | RF-01 | yes | 0/2 | 0/7 | n/a | spec ready | none |
| RF-04 | Palette in the E-mails | 2 | RF-01 | yes | 0/3 | 0/6 | n/a | spec ready | none |

## Criteria

### RF-01. Single Source of Colors and Theme Tokens
Run 2026-12-18 at 1219eb1 (verify-feature, cycle 2):
- ✓ 1 Theme exposes the roles and the plum-gradient token (design-tokens.test.ts)
- ✓ 2 Site tokens unchanged (design-tokens.test.ts)
- ✓ 3 No hex outside the single file (design-tokens.test.ts)
- ✓ 4 Reproductions fail naming the file (themeDrift and oldClassOffenders reproductions name role and file)
- ✓ 5 Pair contrast (palette.test.ts)
- ✓ 6 CLAUDE.md rule and row (design-tokens.test.ts)

### RF-02. Palette on the Web Screens
Run 2026-12-18 at 359042b (implement-feature):
- ✓ 1 Buttons use btn btn-action (palette-web.test.ts, handoff-view.test.ts; browser: action background, white text, hover action-hover)
- ✓ 2 Roles only, no old class or hex (palette-web.test.ts, duel-step-view.test.ts, questionnaire-nav-bar-view.test.ts)
- ✓ 3 Fields use diag-input (palette-web.test.ts; browser: focus border action)
- ✓ 4 Plum gradient once, on the consultancy block (palette-web.test.ts; result screen not reached in the browser, no paid result)
- ✓ 5 Errors stay red (palette-web.test.ts; browser: rgb(220, 38, 38))
- ✓ 6 No sideways scroll at 360 px on the pages reached (viewport-fit.test.ts, browser); baseline box comparison not recorded
- ✓ 7 Site keeps its tokens (palette-web.test.ts; browser: home btn-accent rgb(147, 125, 173))
- ✓ X1 Hand-off with RF-01: theme resolves every role used (palette-web.test.ts); computed styles match palette.js on the pages reached
- ✓ X2 Palette values reach the screens (browser computed styles)

### RF-03. Palette in the PDF
Not run yet.

### RF-04. Palette in the E-mails
Not run yet.

## Notes
- Criteria counts: the per-feature criteria of PRD Section 9 plus the cross-feature ones where the feature is the consumer (RF-02: 7 + 2, RF-03: 5 + 2, RF-04: 4 + 2; RF-01 is the provider: 6).
- The cross-feature criteria are proven by the hand-off tests of RF-02, RF-03 and RF-04.
- RF-02, RF-03 and RF-04 edit different files and can run in parallel after RF-01 (see `research.md`, item 11).
