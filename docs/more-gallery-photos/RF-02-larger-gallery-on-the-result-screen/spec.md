# RF-02. Larger Gallery on the Result Screen: Technical Specification

PRD: docs/prd/PRD-More-Gallery-Photos.md · Scope covered: full scope (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** the result screen shows up to 30 gallery photos in six places, using the extended gallery that RF-01 provides. Rows now wrap into rows of 3 (or 2) photos of one fixed width. The predominant section gets 6 looks, the pieces section gets 3 looks, the accessories section gets 6 accessories, the second style gets 4 looks and 3 accessories, and a new inspiration block at the end shows 2 looks of each other style that appeared in the customer's choices, under the title "Para se inspirar também" with the style name over each pair. A place without photos renders exactly as today.

**Why:** the screen is the first thing the paid customer sees, and most of the owner's photos never reach it (PRD Section 2). The earlier result-gallery initiative built a row that holds one line of up to 3 photos; the new counts need a row that wraps and an inspiration block with a title and per-style labels. The rows stay client components because a photo that fails to load must hide itself and close the row up.

**Scope:**

**Included:**
- Input contract (Consumes, from RF-01): the extended `ResultGallery` of the result, a record keyed by six places (`predominant-looks` 6, `predominant-pieces-looks` 3, `predominant-accessories` 6, `secondary-looks` 4, `secondary-accessories` 3, `inspiration-looks` up to 8). Each `ResultGalleryPhoto` has `place`, `position` (1-based inside the place), `src`, `width`, `height` and an optional `style` (a `Style` key, set on inspiration photos). These names come from `docs/more-gallery-photos/research.md` and RF-01.
- `ResultGalleryRow` wraps its photos into rows of 3 or 2 (a `perRow` prop), all photos at the same width.
- A new inspiration block with a title and one labelled group per style.
- `ResultView` places the six places in their sections and drops the reserved slot images when a place has photos.
- The result page keeps calling `loadResultGallery` (RF-01) and passes the whole gallery on (see Section 4).
- Cover image, texts, PDF button bar, consultancy block, e-mail notice: unchanged.

**Deferred:** none.

**Excluded:** zoom, lightbox, carousel, swipe, share and save buttons; a notice for a style with few photos; the selection, the photo route and the PDF (RF-01 and RF-03); new fonts, colors or analytics events.

**Requirements / Business Rules (PRD Capabilities):**
- Predominant section ("Seu resultado" block): 6 `predominant-looks` as 2 rows of 3, each photo whole at its natural height. `(inferred)` Placed directly after paragraph 0 (the text of the predominant style), not after paragraph 2 as today, so each look group sits next to the text it illustrates and the second-style and pair paragraphs keep their own photos. The first 3 files of an existing result stay the same (RF-01), so only their position on the page moves.
- Second style: `secondary-looks` (4) as 2 rows of 2 directly after paragraph 1 (the text of the second style), replacing the small `images.secondary` thumbnail whenever the place holds at least one photo; without photos the thumbnail stays as today (PRD RF-02).
- Combinations: `secondary-accessories` (3) as one row of 3 directly after paragraph 2 of the "Seu resultado" block, the pair paragraph that combines the two styles. `(inferred)` The screen has no section titled "Combinations": the PDF calls the same paragraph "Combinações para o seu dia a dia" (`lib/diagnostico/diagnosis-pdf.tsx`, page 6), so the row goes under that paragraph.
- Pieces section: `predominant-pieces-looks` (3) as one row of 3 after the pieces list, in place of the reserved `images.pieces` slot (rendered only when no pieces looks exist).
- Accessories section: `predominant-accessories` (6) as 2 rows of 3 after the list, in place of the reserved `images.accessories` slot (rendered only when no accessory photos exist).
- Inspiration block: after the guidance section and before the e-mail notice, a title "Para se inspirar também" (same heading style as the other section titles) and, for each style present in `inspiration-looks`, a label with the style name (`STYLE_LABELS`) and its 2 looks as one row of 2. Groups follow the order of the list from RF-01. `(inferred)` A photo without a `style` is not shown, because it cannot be labelled.
- Width: every photo in every row of 3 or 2 has the width of a third of the column minus the gaps, `w-[calc((100%-1rem)/3)]`, with an 8 px gap (`gap-2`, also between rows). A row of 2 or 1 keeps that width and is centered. Photos are never cropped or distorted (`h-auto w-full`, tops aligned).
- Rows are filled in order: `perRow` photos per row, the last row may be shorter `(inferred)`; on 5 visible photos with `perRow` 3 the rows are 3 and 2.
- Reserved space: each photo carries the intrinsic `width` and `height` from RF-01 and `h-auto w-full`, so the text does not move while it loads. Background while loading is `bg-neutral-200` with `rounded-lg`, as the other editorial images.
- Loading: `loading="lazy"` for every gallery photo, none `priority`; `next/image` with `unoptimized` (the files are already light JPEG copies and the optimizer would fetch the address without the customer's link context).
- Alternative text (Portuguese, never empty), numbered over the visible photos of the place, `n de total`: predominant looks "Look de referência do estilo {Estilo} (n de total)"; pieces looks "Look com as peças do estilo {Estilo} (n de total)" `(inferred)`; predominant accessories "Acessório de referência do estilo {Estilo} (n de total)"; secondary looks "Look de referência do estilo {Estilo}, o seu segundo estilo (n de total)"; secondary accessories "Acessório de referência do estilo {Estilo}, o seu segundo estilo (n de total)"; inspiration "Look de inspiração do estilo {Estilo} (n de total)" with n and total inside the style's group.
- No new font, color or spacing token: existing Tailwind classes only (project CLAUDE.md).

**Requirements / UX Flows:**
- Phone (360 px): a row of 3 fits the 312 px column with 8 px gaps, about 98 px per photo, no sideways scroll; rows of 2 use the same photo width, centered.
- A photo whose request fails (network, 404) fires `onError`: it is hidden and the remaining photos of the place are re-flowed into rows (the row closes up). A place whose photos all failed renders nothing. In the inspiration block, a group whose photos all failed disappears with its label, and the title disappears when no group is left. The second-style thumbnail does not come back when its looks fail (as in the earlier initiative).
- A place with fewer photos than its maximum shows only those, at the same photo width.
- With reduced motion enabled, nothing is added to what the screen animates today.
- 1280 px: the same rows inside the 640 px column.

**Error Handling:** display only. The page-level `loadResultGallery` never throws (RF-01) and the screen treats a missing or empty gallery, or an empty place, as "nothing to show". A failed photo is handled by `onError` as above; nothing is logged in the browser and no text is added.

## 2. Architecture Impact

**Affected components:**
- `components/Diagnostico/ResultGalleryRow.tsx` (modified)
- `components/Diagnostico/ResultInspiration.tsx` (new)
- `components/Diagnostico/ResultView.tsx` (modified)
- `app/diagnostico-estilo/resultado/[token]/page.tsx` (checked, no change expected)
- `tests/unit/diagnostico/result-gallery-row.test.ts` (new)
- `tests/unit/diagnostico/result-view-gallery.test.ts` (modified)
- `tests/unit/diagnostico/result-view-inspiration.test.ts` (new)
- `tests/integration/diagnostico/result-gallery-handoff.test.ts` (modified)

```mermaid
flowchart LR
    Page["resultado page.tsx"] -->|"loadResultGallery (RF-01)"| Lib["result-gallery.ts"]
    Page -->|"gallery prop, 6 places"| View["ResultView.tsx"]
    View --> Row["ResultGalleryRow.tsx"]
    View --> Insp["ResultInspiration.tsx"]
    Insp --> Row
    Row -->|"img src, lazy"| Route["gallery route (RF-01)"]
    Row -->|"onError"| Hidden["photo hidden, rows re-flowed"]
```

**Patterns followed:**
- Photo row with `next/image`, `unoptimized`, lazy loading, `bg-neutral-200`, Portuguese alt text, `onError` state and the pure `visiblePhotos` rule: `components/Diagnostico/ResultGalleryRow.tsx` (earlier initiative, result-gallery RF-02).
- Reserved aspect ratio from intrinsic `width` and `height`: `lib/diagnostico/style-images.ts`.
- Client-safe gallery contract and address builder: `lib/diagnostico/result-gallery-types.ts` (extended by RF-01).
- Section titles `font-primary text-[28px] text-primary` and the small accent label `text-xs font-semibold uppercase tracking-[3px] text-accent`: `components/Diagnostico/ResultView.tsx`.
- View tests with `renderToStaticMarkup`, no DOM: `tests/unit/diagnostico/result-view-gallery.test.ts`, `result-view-images.test.ts`.
- Handoff integration tests with `createGeneratedOrder`, `mintResultToken`: `tests/integration/diagnostico/result-gallery-handoff.test.ts`, `helpers.ts`.
- Same selection for screen and PDF: `lib/diagnostico/pdf-gallery-selection.ts` (`selectGallery`) and `render-diagnosis-pdf.ts` (`chooseGallery`).

**Shared files with RF-03:** none. RF-02 does not touch `diagnosis-pdf.tsx` or `render-diagnosis-pdf.ts`; both features only consume RF-01.

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Wrapping into rows | `ResultGalleryRow` takes `perRow` (3 or 2) and a pure `chunkRows(photos, perRow)`; each chunk is a centered flex row | `flex-wrap` on one container | Wrap would turn 4 secondary looks into 3 + 1; explicit chunks give the 2 x 2 the PRD asks for and still re-flow after a failure |
| Same photo width | Every photo `w-[calc((100%-1rem)/3)]`, also in rows of 2 | A half-width photo in rows of 2 | Rows of 2 look smaller than half the column but all photos match (PRD) |
| Failed photo | `onError` state per place, keyed by `position` | Server check only | A photo can fail after the page was built; RF-01 already drops unreadable files, so this is the second line of defense |
| Inspiration state | A separate client component that owns the failed set of all groups and uses `ResultGalleryRow`'s exported pieces (`chunkRows`, `visiblePhotos`, alt text) | One row component per group | The title must disappear when every group failed, which needs state above the groups |
| Where the 6 predominant looks sit | After paragraph 0 of the result block `(inferred)` | After paragraph 2 as today | The 6 looks illustrate the predominant style text; the second style and pair paragraphs keep their own rows; only the position of the first 3 looks moves |
| Combinations row | After paragraph 2 (pair paragraph) `(inferred)` | In the accessories section | Matches the PDF page "Combinações para o seu dia a dia", where the same row belongs |
| Image tag | `next/image` with `unoptimized` | Plain `<img>` | No new lint warning (the script fails above 6) |
| Prop shape | Optional `gallery?: ResultGallery`, default `EMPTY_RESULT_GALLERY` | Required prop | Existing callers and tests keep working; empty equals today's markup |

**Assumptions** (every one is `(inferred)` or an Auto-Accept default):
- Auto-Accept (recommended answer): 6 predominant looks after paragraph 0, second-style looks after paragraph 1, secondary accessories after paragraph 2, pieces row and accessories rows after their lists, inspiration block after the guidance section.
- Auto-Accept: rows are filled in order and the last row may be shorter; a row of 2 or 1 is centered.
- Auto-Accept: alt text numbers the photos over the whole place (not per row); inspiration numbers inside each style group.
- Auto-Accept: a photo without `style` in `inspiration-looks` is not shown.
- Auto-Accept: the thumbnail and the slot images do not come back when the photos that replaced them fail to load.
- Auto-Accept: `sizes` is not set, because `unoptimized` ignores it.
- `(inferred)` The page file needs no edit because RF-01 keeps the `loadResultGallery({ token, orderId, content })` call and returns the extended record. If RF-01 changes that signature, the page is updated in phase 3.
- `(inferred)` The names of the six places and the optional `style` come from `research.md`; the implementer reads the real `result-gallery-types.ts` that RF-01 delivers and uses its exact names.

**Traceability:** PRD RF-02 Consumes gives Section 1 (input contract) and the hand-off tests; Capabilities give the business rules; Experience gives the UX flows; Section 9 criteria (RF-02 and the cross-feature ones with RF-02 as consumer) give Section 7.

## 4. Component Overview

### Frontend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `components/Diagnostico/ResultGalleryRow.tsx` | Modified | Photos of one place, in rows | Accept `perRow` (3 default, or 2); export pure `visiblePhotos`, `chunkRows` and the alt-text builder (now covering the six places); render rows of the same photo width, centered, with reserved space; re-flow after a failed photo; render nothing when no photo is left |
| `components/Diagnostico/ResultInspiration.tsx` | New | Inspiration block | Group `inspiration-looks` by `style`; render the title, one label and one row of 2 per group; own the failed set; hide a group, and the title, when nothing is left |
| `components/Diagnostico/ResultView.tsx` | Modified | Result screen | Place the six places in their sections (Section 1); skip the second-style thumbnail, the pieces slot and the accessories slot when their places hold photos; render `ResultInspiration` before the e-mail notice |
| `app/diagnostico-estilo/resultado/[token]/page.tsx` | Checked, unchanged by default | Page data | Keep `loadResultGallery` and pass the whole `gallery`; update only if RF-01 changes the loader signature |

### Tests

| File Path | New/Modified | Purpose |
|---|---|---|
| `tests/unit/diagnostico/result-gallery-row.test.ts` | New | Pure rules: `chunkRows`, `visiblePhotos`, alt text, failure re-flow |
| `tests/unit/diagnostico/result-view-gallery.test.ts` | Modified | Markup of the five section places, widths, reserved space, empty gallery equal to today |
| `tests/unit/diagnostico/result-view-inspiration.test.ts` | New | Markup and hide rules of the inspiration block |
| `tests/integration/diagnostico/result-gallery-handoff.test.ts` | Modified | Hand-off from RF-01 to the screen, and screen equal to the PDF selection |

## 5. API Contracts

Skipped: this feature exposes no endpoint. It consumes the contract declared in RF-01 (`ResultGallery`, `ResultGalleryPhoto` with the optional `style`, the six places and the photo address `/api/diagnostico/result/gallery/<token>/<place>/<position>`).

## 6. Data Model

Skipped: no storage change, no migration.

## 7. Testing Strategy

**Acceptance tests (PRD Section 9, RF-02)** and **proof**. All criteria are `fake` (no provider is involved); the criteria that depend on real layout or loading are also proven by the browser script below.

| # | Criterion | Test (file::function) | Proof |
|---|---|---|---|
| 1 | 6 predominant looks as 2 rows of 3, whole, with alt | `result-view-gallery.test.ts::shows the 6 predominant looks as 2 rows of 3, each with its alternative text`; `result-gallery-row.test.ts::chunkRows splits 6 photos into rows of 3` | fake; browser step 1 |
| 2 | 4 secondary looks as 2 rows of 2 after the second style text, thumbnail gone | `result-view-gallery.test.ts::shows the 4 secondary looks as 2 rows of 2 after the second style text and not the thumbnail`; `::keeps the thumbnail when there are no secondary looks`; `result-gallery-row.test.ts::chunkRows splits 4 photos into rows of 2` | fake; browser step 2 |
| 3 | 3 pieces looks in a row, no reserved empty slot | `result-view-gallery.test.ts::shows a row of 3 pieces looks after the pieces list in place of the slot` | fake; browser step 3 |
| 4 | 6 predominant and 3 secondary accessories: 2 rows of 3 in the accessories section, a row of 3 after the combination paragraph | `result-view-gallery.test.ts::shows 2 rows of 3 accessories in the accessories section`; `::shows a row of 3 second style accessories after the combination paragraph` | fake; browser step 3 |
| 5 | Inspiration block: title, style name and 2 looks for each style | `result-view-inspiration.test.ts::shows the title and, for each style, its name and its 2 looks`; `::does not show a photo without a style` | fake; browser step 4 |
| 6 | 360 px: each photo at most a third of the column minus the gaps, no sideways scroll | `result-view-gallery.test.ts::each photo is a third of the column minus the gaps in rows of 3 and of 2` | fake; browser step 5 (the real width is measured) |
| 7 | Reserved space and lazy loading | `result-view-gallery.test.ts::every photo carries its width and height, lazy loading and no priority` | fake; browser step 6 |
| 8 | Style or place with no photos: identical to today | `result-view-gallery.test.ts::an empty gallery renders the same markup as no gallery for each of the 6 styles`; `result-view-inspiration.test.ts::renders nothing for an empty inspiration place` | fake; browser step 9 |
| 9 | Every photo failing: texts, cover, PDF button kept, no empty row, title or error text | `result-gallery-row.test.ts::a place whose photos all failed has no rows`; `result-view-inspiration.test.ts::drops a style group whose photos all failed and the title when no group is left` | fake; browser step 8 |
| 10 | Fewer photos than the maximum: same photo width | `result-gallery-row.test.ts::5 visible photos make rows of 3 and 2 and closing up after a failure re-flows the rows`; `result-view-gallery.test.ts::a row of 2 uses the same photo width as a row of 3` | fake; browser steps 2 and 7 |

Other tests:
- `result-view-gallery.test.ts::the markup holds no file name, folder or attempt identifier`: the addresses have only the form `/api/diagnostico/result/gallery/<token>/<place>/<n>` for all six places (also proves RF-01 criterion 10 on the page).
- `result-view-gallery.test.ts::the pieces and accessories slot images show only when their places have no photos`.
- Existing `result-view-images.test.ts` and `style-images.test.ts` must pass unchanged. Tests of `result-view-gallery.test.ts` from the earlier initiative that assert 3 looks, 2 secondary looks, 3 accessories and the old position of the predominant row are updated to the new counts and positions.

**Live check:** not applicable. No model provider, payment provider or e-mail provider is called; the photo route and the selection run on the local database and the files in `assets/pdf-gallery`.

**Hand-off tests (RF-02 is the consumer of RF-01):**
- `tests/integration/diagnostico/result-gallery-handoff.test.ts::every photo of a real result appears in the section of its place and loads through the photo route` — cross-feature criterion "Given a diagnosis served by RF-01 with the full selection, when the result screen (RF-02) opens in a real browser, then the photos load through their addresses and each appears in the section of its place". It creates a paid order whose predominant and secondary styles have photos, with scores above 0% for at least four other styles (`createGeneratedOrder`, `mintResultToken`; the helper takes the scores if it already does, otherwise it is extended `(inferred)`), builds the gallery with `loadResultGallery` (RF-01, real), renders `ResultView` with it, asserts that the addresses of each of the six places sit under the right section (by their order in the markup relative to the section titles), and requests each address through the RF-01 handler, expecting 200 `image/jpeg`. Nothing between RF-01 and RF-02 is mocked. The "real browser" half is the verification script.
- `result-gallery-handoff.test.ts::the screen photos are the photos of the selection the PDF receives, by file name, for all six places` — cross-feature criterion "Given the same attempt, when the customer opens the result screen (RF-02) and the PDF (RF-03), then the photos of each place are the same files, in the same order". It takes, for the same order, the files behind the screen addresses (RF-01 `loadResultPhotos`) and compares them, place by place and position by position, with the output of the `selectGallery` call that `chooseGallery` makes for the PDF (RF-01 signature, same attempt and content), mapping each of the six places. It also hashes the body returned for each screen address and compares it with the bytes of the selected file. The PDF half (the file is embedded in the PDF) belongs to RF-03.
- Criterion "Given the selection of RF-01, when the PDF (RF-03) is rendered with it, then every photo ... is embedded": not RF-02's. Covered by the hand-off test of RF-03.

**Verification script** (`verify-feature` follows it in a real browser against the running app; the criteria that depend on layout and loading):

Starting state: local Supabase and dev server running on the session's `APP_PORT`. Order A: paid, predominant Tradicional, secondary Romantico, scores above 0% for Dramatico, Esportivo Natural, Criativo and Elegante (so 8 inspiration looks). Order B: paid, only three styles above 0% (one inspiration group of 2). Create them with the integration helpers and delete them at the end. Window 360 x 640 unless said.
1. Open A's link. Scroll to the predominant section. Expect 2 rows of 3 whole photos, same width, tops aligned, none cropped, after the text of the predominant style. Proves criterion 1.
2. Read the second style text. Directly after it expect 2 rows of 2 photos, the same width as in step 1, centered; the small thumbnail is gone. Proves 2 and 10.
3. Scroll to "Peças que combinam com você": a row of 3 photos after the list and no grey empty block. In "Seu resultado", after the paragraph that combines both styles, a row of 3 accessories. In "Acessórios e complementos", 2 rows of 3 after the list. Proves 3 and 4.
4. Scroll to the end, above the e-mail notice: the title "Para se inspirar também", then for each of 4 styles its name and 2 photos. Open B: one style group of 2 photos with its name. Proves 5 and 10.
5. At 360 px confirm no sideways scroll and each photo is about 98 px wide; repeat at 1280 px: all rows stay inside the 640 px column. Proves 6.
6. Throttle the network to a slow connection and reload A. Note the position of the section titles before and after the photos load: they do not move; only photos near the screen are requested at first (the network list grows as you scroll). Proves 7.
7. Block one photo address of the predominant looks (the 6th): the place becomes a row of 3 and a row of 2, centered, same width. Block 2 of the 4 secondary looks: one row of 2 remains. Block all requests of one inspiration style: that style's name and photos disappear and the others stay. Proves 10 and 9 in part.
8. Block every request to `/api/diagnostico/result/gallery/` and reload A: all texts, the cover image and the "Baixar meu diagnóstico em PDF" button remain; no empty row, no title "Para se inspirar também", no error text. Proves 9.
9. Empty case: the 6 styles all have photos today, so a style with none is proven by `an empty gallery renders the same markup as no gallery for each of the 6 styles`. In the browser, if RF-01 offers a switch that turns the gallery off, open A with it off and expect the screen of before the initiative; otherwise record "not run in the browser" with the reason. Proves 8.
10. Open the network list for A: every request to `/api/diagnostico/result/gallery/...` is 200 `image/jpeg`; change one character of the token in one address: 404 with no body naming an order (RF-01, seen in the browser). Tap the PDF button and open the PDF only to confirm it still downloads; the photo comparison with the PDF is automated.

**Test data and fixtures:** the `DiagnosisContent` and `ResultImages` fixtures of `result-view-images.test.ts`; a `ResultGallery` built by hand for the unit tests, with `style` on the inspiration photos; real orders from `createGeneratedOrder(db)` for the hand-off tests (local Supabase). The browser script and the integration tests use the shared `postgres` database; run them only when no other session runs the integration tests.

**Not tested here:** the real iPhone and in-app browsers (emulation only, as in the earlier initiatives); a real screen reader; the photo route, the selection and the 30-photo cap (RF-01); embedding in the PDF (RF-03).
