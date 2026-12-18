# Feature status

Central state of the diagnosis palette aligned with the site (docs/prd/PRD-Diagnosis-Palette.md). Updated by `spec-writer`, `implement-feature` and `verify-feature`. Read it first when starting a session. A feature is done only when `verify-feature` sets `success`.
Format: see `~/.claude/skills/spec-writer/status-template.md`.
The IDs RF-01 to RF-04 here are the ones of the diagnosis palette PRD. They are not the IDs of `docs/STATUS.md`, `docs/more-gallery-photos/STATUS.md` or the other initiatives.

| ID | Feature | Wave | Depends on | Spec | Phases | Criteria | Live | Status | Verified at |
|---|---|---|---|---|---|---|---|---|---|
| RF-01 | Single Source of Colors and Theme Tokens | 1 | none | yes | 3/3 | 6/6 | n/a | success | 2026-12-18 @ 1219eb1 |
| RF-02 | Palette on the Web Screens | 2 | RF-01 | yes | 3/3 | 9/9 | n/a | success | 2026-12-18 @ fe36fa9 |
| RF-03 | Palette in the PDF | 2 | RF-01 | yes | 2/2 | 7/7 | n/a | success | 2026-12-18 @ 4a5c16a |
| RF-04 | Palette in the E-mails | 2 | RF-01 | yes | 3/3 | 6/6 | n/a | success | 2026-12-18 @ 4ded470 |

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
Run 2026-12-18 at fe36fa9 (verify-feature, cycle 1):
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
Run 2026-12-18 at 4a5c16a (verify-feature, cycle 1):
- ✓ 1 Cover background is plum, no old value drawn (palette-pdf.test.ts)
- ✓ 2 Text colors follow the roles (palette-pdf.test.ts)
- ✓ 3 Page count and photos unchanged (palette-pdf.test.ts, pdf-gallery-pages.test.ts)
- ✓ 4 Heaviest combination within 5 MB (pdf-gallery-pages.test.ts)
- ✓ 5 No stored PDF regenerated (palette-pdf.test.ts)
- ✓ 6 Changed palette value reaches the PDF (palette-pdf.test.ts, hand-off)
- ✓ 7 Every drawn color is a palette role (palette-pdf.test.ts, hand-off)

### RF-04. Palette in the E-mails
Run 2026-12-18 at 4ded470 (verify-feature):
- ✓ 1 Diagnosis e-mail roles, no old values (diagnosis-email.test.ts "uses the palette roles"; palette-email.test.ts)
- ✓ 2 Deletion e-mails roles, no old values (deletion-email.test.ts; palette-email.test.ts)
- ✓ 3 Subject, text and masked html unchanged (palette-email.test.ts golden comparison)
- ✓ 4 Only inline flat colors (palette-email.test.ts)
- ✓ 5 Hand-off: changed palette value reaches the e-mails (palette-email.test.ts)
- ✓ 6 Hand-off: every e-mail color is a role of COLORS (palette-email.test.ts)

## Notes
- Criteria counts: the per-feature criteria of PRD Section 9 plus the cross-feature ones where the feature is the consumer (RF-02: 7 + 2, RF-03: 5 + 2, RF-04: 4 + 2; RF-01 is the provider: 6).
- The cross-feature criteria are proven by the hand-off tests of RF-02, RF-03 and RF-04.
- RF-02, RF-03 and RF-04 edit different files and can run in parallel after RF-01 (see `research.md`, item 11).
