# RF-02. Gallery Photos in the Result Screen: Technical Specification

PRD: docs/prd/PRD-Result-Gallery.md · Scope covered: full scope (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** the result screen shows the gallery photos that RF-01 provides: a row of up to 3 looks in the predominant style section, a row of up to 2 looks directly after the text of the second style (replacing its small thumbnail), and a row of up to 3 accessories in the accessories section (replacing the single reserved image slot). A style without photos renders exactly as today.

**Why:** the screen is the first thing the paid customer sees, and today it shows words where the PDF shows photos (PRD Section 2). The rows are a client component inside `ResultView`, because a photo that fails to load must hide itself.

**Scope:**

**Included:**
- Input contract (Consumes, from RF-01): the `ResultGallery` of the result, with for each photo its place, position, address, width and height.
- `ResultView` gets an optional `gallery` prop. Without it, or with an empty gallery, the markup is identical to today's.
- The result page calls `loadResultGallery` (RF-01) for a ready result and passes the list on. The call is wrapped so a failure never breaks the page.
- A gallery row component with reserved space, lazy loading, Portuguese alternative text and hiding of a failed photo.
- Cover image at the top, texts, PDF button bar, consultancy block: unchanged.

**Deferred:** none.

**Excluded:** zoom, lightbox, carousel, share and save buttons; a notice for a style without photos; the pieces section and the closing guidance; any change to the photo route, the selection, the PDF or the e-mail.

**Requirements / Business Rules (PRD Capabilities):**
- Predominant style section: after the last paragraph, a row of up to 3 `predominant-looks`.
- Second style: directly after paragraph 2 of the result block ("O seu segundo estilo é ..."), inside the same block, a row of up to 2 `secondary-looks`. When the gallery holds at least one secondary look, the small `images.secondary` thumbnail is not rendered. With no secondary looks the thumbnail stays as today. `(inferred)` "next to" is read as directly after the paragraph: a pair beside the text would leave a text column of about 100 px on a 360 px screen.
- Accessories section: after the list of accessories, a row of up to 3 `predominant-accessories` in place of the reserved `images.accessories` slot. With no accessories the section renders as today (including the slot image if one is ever supplied).
- Every row photo has the same width: `(100% - 2 gaps) / 3` of the 640 px column, gap 8 px (`gap-2`). A row of 2 or 1 photos keeps that width and is centered `(inferred)`. Each photo is shown whole at its natural height (`h-auto`), tops aligned, never cropped or distorted.
- Reserved space: each `<img>` carries the intrinsic `width` and `height` from RF-01 and `h-auto w-full`, so the browser reserves the aspect ratio and the text does not move. The loading background is `bg-neutral-200` with `rounded-lg`, as the other editorial images.
- Loading: `loading="lazy"` for every gallery photo; none is `priority`. The photos are rendered with `next/image` and `unoptimized` (already light copies of at most 640 x 1100 JPEG; the optimizer would fetch the address without the customer's link context and the plain tag would add a lint warning).
- Alternative text (Portuguese, never empty): predominant looks "Look de referência do estilo {Estilo} ({n} de {total})"; secondary looks "Look de referência do estilo {Estilo}, o seu segundo estilo ({n} de {total})"; accessories "Acessório de referência do estilo {Estilo} ({n} de {total})". `{total}` is the number of photos in that row at render.
- No new font, color or spacing token; existing Tailwind classes only (CLAUDE.md).

**Requirements / UX Flows:**
- Phone (360 px): each row of 3 photos fits the 312 px column, about 98 px per photo, no sideways scroll. Photos appear left to right in the order of the list.
- A photo whose request fails (network, 404) fires `onError`: that photo is hidden and the row closes up (the others keep the same width). If every photo of a row fails the row is not rendered, and the second-style thumbnail does not come back `(inferred)`.
- Reduced motion: no animation is added.
- 1280 px: the same rows inside the 640 px column.

**Error Handling:** not critical (display only). The page-level call to `loadResultGallery` never throws (RF-01), and the screen treats an empty or missing gallery as "nothing to show".

## 2. Architecture Impact

**Affected components:**
- `components/Diagnostico/ResultGalleryRow.tsx` (new)
- `components/Diagnostico/ResultView.tsx` (modified)
- `app/diagnostico-estilo/resultado/[token]/page.tsx` (modified)
- `tests/unit/diagnostico/result-view-gallery.test.ts` (new)
- `tests/integration/diagnostico/result-gallery-handoff.test.ts` (new)

```mermaid
flowchart LR
    Page["resultado page.tsx"] -->|"loadResultGallery (RF-01)"| Lib["result-gallery.ts"]
    Page -->|"gallery prop"| View["ResultView.tsx"]
    View --> Row["ResultGalleryRow.tsx"]
    Row -->|"img src (lazy)"| Route["gallery route (RF-01)"]
    Row -->|"onError"| Hidden["photo hidden"]
```

**Patterns followed:**
- Client component with the editorial images, `next/image`, `bg-neutral-200`, `rounded-lg`, Portuguese alt text: `components/Diagnostico/ResultView.tsx`.
- Reserved aspect ratio from intrinsic `width` and `height`: `lib/diagnostico/style-images.ts` header comment.
- View tests with `renderToStaticMarkup` and a `DiagnosisContent` fixture: `tests/unit/diagnostico/result-view-images.test.ts`.
- Pure rule next to the component, tested without a DOM: `lib/diagnostico/questionnaire-state.ts` (the same approach is used here for `visiblePhotos`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| Where a failed photo is hidden | `onError` state inside the row component | Server-side check only | A photo can fail after the page was built (network); the server already removed unreadable files, so `onError` is the second line of defense |
| Image tag | `next/image` with `unoptimized` | Plain `<img>` with an eslint-disable | No new lint warning (the script fails above 6) and the same markup tests count `<img>`; no resizing, which the light copies do not need |
| Row layout | Flex row, centered, each photo `w-[calc((100%-1rem)/3)]` | CSS grid of 3 columns | Keeps a row of 2 or 1 centered at the same photo width; a grid would left-align |
| Prop shape | Optional `gallery?: ResultGallery`, default `EMPTY_RESULT_GALLERY` | Required prop | Existing tests and callers keep working; empty equals today's markup |
| Row component | New `ResultGalleryRow.tsx` | Inline in `ResultView` | `ResultView` stays readable; the failed-photo state is local to one row |

**Assumptions:**
- `(inferred)` Auto-Accept: rows centered when they have fewer than 3 photos.
- `(inferred)` Auto-Accept: predominant looks after the section's last paragraph; the second-style row directly after paragraph 2.
- `(inferred)` Auto-Accept: alternative texts include "(n de total)" so the photos are distinguishable for a screen reader.
- `(inferred)` Auto-Accept: the thumbnail does not return when all secondary photos fail.
- `(inferred)` Auto-Accept: `sizes` is not set, because `unoptimized` ignores it.

**Traceability:** PRD RF-02 Consumes gives Section 1 (input contract) and the hand-off test; Capabilities give the business rules; Experience gives the UX flows; Section 9 criteria give Section 7.

## 4. Component Overview

### Frontend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `components/Diagnostico/ResultGalleryRow.tsx` | New | One row of gallery photos | Render the photos at equal width with reserved space and alt text; hide a failed photo; render nothing when no photo is left; export `visiblePhotos(photos, failed)` |
| `components/Diagnostico/ResultView.tsx` | Modified | Result screen | Accept `gallery`; render the three rows in their sections; skip the second-style thumbnail and the accessories slot when the gallery has photos for them |
| `app/diagnostico-estilo/resultado/[token]/page.tsx` | Modified | Page data | Call `loadResultGallery({ token, orderId, content })` for a ready result and pass `gallery` |

### Tests

| File Path | New/Modified | Purpose |
|---|---|---|
| `tests/unit/diagnostico/result-view-gallery.test.ts` | New | Markup of the rows, equality with today's markup, failed-photo rule |
| `tests/integration/diagnostico/result-gallery-handoff.test.ts` | New | Hand-off from RF-01 to the screen |

## 5. API Contracts

Skipped: this feature exposes no endpoint. It consumes the contract declared in RF-01 spec Section 5: the `ResultGallery` type (`result-gallery-types.ts`) and the photo address `/api/diagnostico/result/gallery/<token>/<place>/<position>`.

## 6. Data Model

Skipped: no storage change.

## 7. Testing Strategy

**Acceptance tests (PRD Section 9, RF-02)** and **proof** (`fake` for the unit tests; the browser script is the proof of the criteria that need a real layout):

| # | Criterion | Test (file::function) | Proof |
|---|---|---|---|
| 1 | 3 predominant looks in a row, whole, with alt | `tests/unit/diagnostico/result-view-gallery.test.ts::shows a row of 3 looks in the predominant style section, each with its alternative text` | fake; browser step 1 |
| 2 | 2 secondary looks after the second-style text, thumbnail gone | `result-view-gallery.test.ts::shows the 2 secondary looks after the second style text and not the thumbnail`; `::keeps the thumbnail when there are no secondary looks` | fake; browser step 2 |
| 3 | 3 accessories in a row, no reserved empty slot | `result-view-gallery.test.ts::shows a row of 3 accessories in the accessories section in place of the empty slot` | fake; browser step 3 |
| 4 | 360 px: each photo at most a third of the column minus gaps, no sideways scroll | `result-view-gallery.test.ts::each photo is a third of the column minus the gaps and the row does not overflow` | fake; browser step 4 (the real width is measured) |
| 5 | Loading does not move the text | `result-view-gallery.test.ts::every photo carries its width and height and a full-width auto-height class` | fake; browser step 5 |
| 6 | No-photo style identical to today | `result-view-gallery.test.ts::an empty gallery renders the same markup as no gallery for each of the 6 styles` | fake; browser step 8 |
| 7 | Every photo failing: texts, cover, PDF button kept, no empty row | `result-view-gallery.test.ts::a row whose photos all failed renders nothing` (uses `visiblePhotos`) | fake; browser step 9 |
| 8 | Fewer photos than the maximum: same photo width | `result-view-gallery.test.ts::a row of 2 uses the same photo width as a row of 3` | fake; browser step 2 |

Other tests:
- `result-view-gallery.test.ts::the markup holds no file name, folder or attempt identifier` (the addresses have the form `/api/diagnostico/result/gallery/<token>/<place>/<n>` only; this also proves RF-01 criterion 8 on the page).
- Existing `result-view-images.test.ts` and `style-images.test.ts` must pass unchanged.

**Live check:** not applicable. No model provider, payment provider or e-mail provider is called.

**Hand-off tests (RF-02 is the consumer of RF-01):**
- `tests/integration/diagnostico/result-gallery-handoff.test.ts::every photo address of a real result loads through the photo route and appears in the section of its place` — criterion "Given a result served by RF-01 with 3 looks, 3 accessories and 2 secondary looks, when the result screen (RF-02) opens..., then the 8 photos load through their addresses and each appears in the section of its place". It creates a paid order whose styles have photos (`createGeneratedOrder`), mints a token, builds the gallery with `loadResultGallery`, renders `ResultView` with it and asserts the 8 addresses are in the markup under the right sections, then requests each address through the RF-01 handler and expects 200 `image/jpeg`.
- `result-gallery-handoff.test.ts::the 8 photos of the screen are the 8 photos of PDF pages 5, 6 and 7` — criterion "Given the same attempt, when the customer opens the result screen (RF-02) and the PDF, then the 8 photos on the screen are the 8 photos of PDF pages 5, 6 and 7". It compares the file names behind the screen addresses with the `selectGallery` output the PDF render receives for the same order (`chooseGallery` input), by place and position.

**Verification script** (follow it in a real browser against the running app; the criteria that depend on layout and loading):

Starting state: local Supabase and dev server running; two paid orders with result links created with the integration helpers: A with a predominant style that has photos (for example Tradicional, secondary Romântico) and B with Elegante as predominant. Window 360 x 640 unless said.
1. Open A's link. Scroll to the predominant style section. Expect a row of 3 whole photos (none cropped), the same width, tops aligned. Proves 1.
2. In the result block, read "O seu segundo estilo é ...". Expect 2 photos directly after that paragraph, each with the same width as the photos of step 1, centered; the small thumbnail is gone. Proves 2 and 8.
3. Scroll to the accessories section. Expect a row of 3 photos after the list and no grey empty block. Proves 3.
4. Check the page does not scroll sideways and each photo is about 98 px wide (a third of the 312 px column minus the gaps). Repeat at 1280 px: rows stay inside the 640 px column. Proves 4.
5. Throttle the network to a slow connection and reload. Note the position of the section titles before and after the photos load: they do not move. Proves 5.
6. Open the network list: 8 requests to `/api/diagnostico/result/gallery/...`, all 200 `image/jpeg`. Change one character of the token in one address: 404 with no body that names an order. (RF-01 criterion 5, seen in the browser.)
7. Tap "Baixar meu diagnóstico em PDF", open pages 5, 6 and 7 and compare the photos with the screen: the same 8. Proves the PDF hand-off criterion.
8. Open B's link (Elegante). Expect the screen as before: cover, name, texts, no gallery row, no empty gap, no notice. Proves 6.
9. For A, block requests to `/api/diagnostico/result/gallery/` in the browser tools and reload. Expect all texts, the cover image and the PDF button; no empty row, no error text. Proves 7.
10. Boundary: a result with fewer than 3 photos in a row (a style with 2 accessories, if one exists; otherwise block one photo address only): the row closes up and the remaining photos keep the same width.

**Test data and fixtures:** the `DiagnosisContent` and `ResultImages` fixtures of `result-view-images.test.ts`; a `ResultGallery` built by hand for the unit tests; real orders from `createGeneratedOrder(db)` for the hand-off test (local Supabase). The browser script needs the shared `postgres` database; run it only when no other session runs the integration tests, and delete the orders and customers it creates.

**Not tested here:** the real iPhone and in-app browsers (emulation only, as in the earlier initiatives); a real screen reader; the photo route and the selection (RF-01).
