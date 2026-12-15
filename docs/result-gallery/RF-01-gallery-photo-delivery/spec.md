# RF-01. Gallery Photo Delivery to the Result Screen: Technical Specification

PRD: docs/prd/PRD-Result-Gallery.md · Scope covered: full scope (no Core/Full split) · Complexity: simple

## 1. Technical Overview

**What:** a server-side way to hand the gallery photos of one result to the browser. It picks the photos with the existing PDF rule (`selectGallery`), drops any photo that cannot be read, and gives each remaining photo an address that works only for the holder of a valid result link. A new route `GET /api/diagnostico/result/gallery/[token]/[place]/[position]` streams the JPEG. A server function builds the list of addresses that the result page passes to the screen (RF-02).

**Why:** the photos live in `assets/pdf-gallery`, a private folder bundled into the functions. The browser cannot read it, and copying it to `public/` would let anyone download the whole paid gallery (PRD Section 2). Reusing `selectGallery` with the same attempt identifier and the same style pair is what makes the screen and the PDF show the same photos (PRD objectives 1 and 2).

**Scope:**

**Included:**
- Selection with the PDF rule: up to 3 looks and 3 accessories of the predominant style and up to 2 looks of the secondary style, no look repeated between the two styles. No change to `selectGallery`, the manifest, the script or the PDF.
- Fewer photos, or none, when a style has fewer (elegante, dramatico and the accessories of criativo have none today): a success with empty lists, never an error and never a placeholder.
- Output contract (Provides, used by RF-02): for each of the three places, an ordered list of `{ place, position, src, width, height }`. `src` is the photo address; `width` and `height` are the intrinsic size from the manifest.
- Delivery only when the result link is valid, the order is paid and the diagnosis exists (the same checks as the result screen, by reusing `loadResultByToken`).
- A photo address that carries the token, the place and the position only: never a file name, a folder, a style or the attempt identifier.
- Skip of a photo that is missing, empty or not a JPEG: it is left out of the list, so the screen never receives an address that cannot load. The skip is logged without the token or the attempt identifier.
- Private caching and the tracing of the gallery folder into the two places that read it.

**Deferred:** none.

**Excluded:** the layout, alternative text and loading behavior on the screen (RF-02); adding photos or running the preparation script; a rate limit on the photo route (see Section 3); any change to the PDF or the e-mail.

**Requirements / Business Rules (PRD Capabilities):**
- The selection input is `attemptId = orders.attempt_id` of the paid order, `predominant = content.predominant.style`, `secondary = content.secondary.style`. These are the values the PDF render receives (`lib/diagnostico/generation.ts`, `render-diagnosis-pdf.ts` `chooseGallery`).
- Places and their limits: `predominant-looks` (up to 3), `secondary-looks` (up to 2), `predominant-accessories` (up to 3). Positions are 1-based and refer to the list after unreadable photos were skipped, so the list and the route always agree.
- A customer without an attempt (`orders.attempt_id` is null after an erasure) gets an empty gallery.
- The response is the light copy as it is on disk (JPEG, at most 640 x 1100), with `Content-Type: image/jpeg` and its byte length.

**Requirements / UX Flows:** none visible. A refused or failed photo address returns a plain 404 and RF-02 shows nothing in its place.

**Error Handling (PRD Error Handling):**

| Case | Detection | Response | Log |
|---|---|---|---|
| Token malformed, unknown, expired or revoked | `loadResultByToken` returns `invalid` | 404 `NOT_FOUND` "Imagem não encontrada." (the same body as every other refusal) | nothing |
| Order not paid, or diagnosis not ready | `loadResultByToken` returns `unpaid` or `preparing` | the same 404 | nothing |
| Place not one of the three, or position not 1 to 3 | route checks before any database call | the same 404 | nothing |
| Position beyond the selection (for example the 3rd of 2 photos) | `loaded[place][position - 1]` is undefined | the same 404, never another photo | nothing |
| File missing, empty or not a JPEG | `loadGalleryPhotos` calls `onSkip` | the photo is left out of the list; the others are kept | `console.error("result gallery: photo skipped", file)` where `file` is the manifest path (no personal data) |
| Selection or database read throws | try/catch in `loadResultPhotos` | the gallery is empty (page) or the answer is 500 `INTERNAL_ERROR` (route) | `console.error` with `error.message` only |

## 2. Architecture Impact

**Affected components:**
- `lib/diagnostico/result-gallery-types.ts` (new, importable by client code)
- `lib/diagnostico/result-gallery.ts` (new, `server-only`)
- `app/api/diagnostico/result/gallery/[token]/[place]/[position]/route.ts` and `handler.ts` (new)
- `app/diagnostico-estilo/resultado/[token]/page.tsx` (modified by RF-02, one call)
- `next.config.mjs` (modified, tracing)
- `tests/unit/diagnostico/deployed-files.test.ts` (modified)

```mermaid
flowchart LR
    Page["result page.tsx"] -->|"loadResultByToken"| Result["result-page.ts"]
    Page -->|"loadResultGallery"| Gallery["result-gallery.ts"]
    Gallery --> Select["selectGallery"]
    Gallery --> Load["loadGalleryPhotos"]
    Load --> Files[("assets/pdf-gallery")]
    Page -->|"gallery prop"| View["ResultView (RF-02)"]
    View -->|"GET photo address"| Route["gallery route handler"]
    Route -->|"loadResultByToken"| Result
    Route --> Gallery
```

**Patterns followed:**
- Thin route file plus a `handler.ts` and `export const dynamic = "force-dynamic"`: `app/api/diagnostico/result/pdf/route.ts` and `handler.ts`.
- Serving a JPEG with one generic 404 and a log that never names the style: `app/api/diagnostico/duel-look/[alternativeId]/route.ts`.
- Error body through `apiError(code, message, status)`: `lib/diagnostico/errors.ts`.
- Token checks through `loadResultByToken` and `findResultToken`: `lib/diagnostico/result-page.ts`, `result-token.ts`.
- Files read at run time are listed in `outputFileTracingIncludes`: `next.config.mjs`, guarded by `tests/unit/diagnostico/deployed-files.test.ts` and `helpers/deployed-files-scan.ts`.
- Client-safe types and constants in a file without `server-only`, server logic in another: `lib/diagnostico/style-images.ts` (client-safe) versus `result-page.ts` (`server-only`).

## 3. Technical Decisions

| Decision | Chosen Approach | Alternative Considered | Trade-off |
|---|---|---|---|
| How the browser reaches the photos | A token-gated route that reads the file from `assets/pdf-gallery` | Copy the photos to `public/` | The route costs a few database reads per photo; the gallery stays inside the paid product (PRD objective 3) |
| What the address carries | Token, place and 1-based position | A file name, or the photo id from the manifest | The address is stable but reveals nothing; the route recomputes the selection (pure, cheap) |
| Keeping list and route in agreement | Both call `loadResultPhotos`, which already removed unreadable photos | The page lists every selected photo and the route answers 404 for a bad one | Each photo request reads up to 8 light files (about 0.7 MB) from local disk; no address on the page can fail because of a damaged file |
| Where the types live | `result-gallery-types.ts` without `server-only`, because `ResultView` is a client component | Everything in one `server-only` file | One more small file; no server code reaches the browser bundle |
| Rate limit on the photo route | None | `hitRateLimit` per token like the PDF route (20 per hour) | A page view makes up to 8 requests, so a PDF-style limit would block normal use; the token has 256 bits and the files are small |
| Caching | `Cache-Control: private, max-age=3600` | `no-store` like the PDF route, or `public, immutable` like the duel route | A repeat visit reuses the photos; no shared cache or CDN keeps them |

**Assumptions:**
- `(inferred)` Auto-Accept (any open question): the token travels in the photo address path. The page already carries it in its own path and sets `referrer: "no-referrer"`, so the address does not leak through a Referer header.
- `(inferred)` Auto-Accept: `private, max-age=3600` as the cache setting; the PRD only requires "private".
- `(inferred)` Auto-Accept: the skip is logged with `console.error` and not with `recordAutomationError`, which would add a database row at every page view of a result whose photo is damaged.
- `(inferred)` Auto-Accept: `Content-Disposition: inline` is not set; the default is enough for an image used by an `<img>` tag.
- `(inferred)` The two files that read the gallery are the result page and the photo route; the scan helper `scanRoutes` will confirm it and fail the test if another route reaches the reader.
- Candidate ADR (structural decision with trade-offs): "Result-screen gallery photos are served by a token-gated route, not from `public/`". Write it in `docs/adr/` in the same run.

**Traceability:** PRD RF-01 Provides gives the output contract in Section 1 and Section 5; Capabilities give the business rules; Error Handling gives the table above; Section 9 criteria give Section 7.

## 4. Component Overview

### Backend

| File Path | New/Modified | Purpose | Key Responsibilities |
|---|---|---|---|
| `lib/diagnostico/result-gallery-types.ts` | New | Contract shared with the screen | `RESULT_GALLERY_PLACES`, `ResultGalleryPlace`, `ResultGalleryPhoto`, `ResultGallery`, `EMPTY_RESULT_GALLERY`, `resultPhotoPath(token, place, position)`, `RESULT_GALLERY_LIMITS` |
| `lib/diagnostico/result-gallery.ts` | New | Selection, reading and list building | `loadResultPhotos(db, orderId, content, options?)`, `buildResultGallery(token, loaded)`, `loadResultGallery(db, { token, orderId, content })` |
| `app/api/diagnostico/result/gallery/[token]/[place]/[position]/route.ts` | New | Route entry | `GET` calls the handler; `dynamic = "force-dynamic"` |
| `app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler.ts` | New | Photo delivery | Validate params, check the result, find the photo, answer the JPEG or the generic 404 |
| `app/diagnostico-estilo/resultado/[token]/page.tsx` | Modified by RF-02 | Page data | RF-02 calls `loadResultGallery` for a ready result and passes `gallery` to `ResultView`; RF-01 only provides the function |
| `next.config.mjs` | Modified | Deployed files | Add `./assets/pdf-gallery/**/*` for the photo route and the result page |
| `tests/unit/diagnostico/deployed-files.test.ts` | Modified | Guard | Expect the two new routes to carry the gallery and no cover |

## 5. API Contracts

### `GET /api/diagnostico/result/gallery/[token]/[place]/[position]`

- **Inputs (path):** `token` (43-character base64url, checked by `findResultToken`), `place` (`predominant-looks`, `secondary-looks` or `predominant-accessories`), `position` (`1`, `2` or `3`).
- **Success:** 200, body the JPEG bytes, headers `Content-Type: image/jpeg`, `Content-Length`, `Cache-Control: private, max-age=3600`. The global API security headers of `next.config.mjs` apply.
- **Failure:** 404 `{ "error": { "code": "NOT_FOUND", "message": "Imagem não encontrada." } }` for every refusal in the table of Section 1; 500 `{ "error": { "code": "INTERNAL_ERROR", "message": "Não foi possível carregar a imagem." } }` for an unexpected failure. No other status.

```http
GET /api/diagnostico/result/gallery/Kx9...43chars/predominant-looks/2
200 OK
Content-Type: image/jpeg
Cache-Control: private, max-age=3600
```

### Server functions (the contract RF-02 consumes)

```ts
type ResultGalleryPlace = "predominant-looks" | "secondary-looks" | "predominant-accessories";
type ResultGalleryPhoto = { place: ResultGalleryPlace; position: number; src: string; width: number; height: number };
type ResultGallery = Record<ResultGalleryPlace, ResultGalleryPhoto[]>;
// loadResultGallery never throws: any failure gives EMPTY_RESULT_GALLERY.
```

`src` has the form `/api/diagnostico/result/gallery/<token>/<place>/<position>`.

## 6. Data Model

No change. No table, column or migration. The only read is `orders.attempt_id`, already used by the PDF generation.

## 7. Testing Strategy

**Acceptance tests (PRD Section 9, RF-01)** and **proof** (`fake` for all):

| # | Criterion | Test (file::function) | Proof |
|---|---|---|---|
| 1 | Tradicional/Romantico result lists 3 looks, 3 accessories, 2 secondary looks, no look twice | `tests/unit/diagnostico/result-gallery.test.ts::lists 3 looks and 3 accessories of the predominant style and 2 looks of the secondary without repeating a look` | fake |
| 2 | Same attempt, 100 runs, same file as the PDF | `result-gallery.test.ts::the screen selection equals the PDF selection for 100 attempt identifiers and does not change between runs` | fake |
| 3 | Style with no photos gives empty lists and a success | `result-gallery.test.ts::a style with no gallery photos gives empty lists` (elegante, dramatico and the accessories of criativo) | fake |
| 4 | Valid link, listed address returns the JPEG with content type and private cache | `tests/integration/diagnostico/result-gallery-route.test.ts::returns the JPEG of a listed photo with its content type and a private cache setting` | fake |
| 5 | Invalid, expired, revoked link or unpaid order delivers nothing and reveals nothing | `result-gallery-route.test.ts::refuses an unknown, expired or revoked link and an unpaid order with the same 404` | fake |
| 6 | Position outside the selection is not found | `result-gallery-route.test.ts::a position beyond the selection and an unknown place are 404 and never another photo` | fake |
| 7 | Missing or non-JPEG file is left out, others kept, failure recorded | `result-gallery.test.ts::leaves out a missing or non-JPEG photo, keeps the others and logs the file without personal data` | fake |
| 8 | Addresses hold no file name, folder or attempt identifier | `result-gallery.test.ts::addresses hold only the token, the place and the position`; the markup check of the page is `result-view-gallery.test.ts::the markup holds no file name, folder or attempt identifier` (RF-02) | fake |

Other tests:
- `result-gallery.test.ts::an order without an attempt gives an empty gallery`; `::a selection that throws gives an empty gallery`.
- `tests/unit/diagnostico/deployed-files.test.ts::the photo route and the result page carry the gallery folder and no cover image` (the existing route scan fails if a route that reaches the gallery reader is missing from `outputFileTracingIncludes`).
- `tests/unit/diagnostico/no-personal-data-in-logs.test.ts` and `no-hardcoded-secrets.test.ts` must keep passing with the new files.

**Live check:** not applicable. No model provider, no real payment provider and no e-mail provider is called.

**Verification script:** not applicable for RF-01. Its criteria are HTTP and data checks proven by the tests above; the in-browser load of the photos is the RF-02 script.

**Hand-off tests:** RF-01 consumes nothing from another feature. The criterion "Given a result served by RF-01 with 3 looks, 3 accessories and 2 secondary looks, when the result screen (RF-02) opens in a real browser, then the 8 photos load..." is covered by the hand-off test of RF-02, implemented after this feature.

**Test data and fixtures:** unit tests use a small manifest fixture passed through the `manifest` option and a temporary gallery folder (`mkdtempSync`) with valid and invalid JPEG bytes, like `tests/unit/diagnostico/pdf-gallery-photos.test.ts`; the real manifest is used for the 100-identifier equality test (`pdf-gallery-selection-fixtures.ts` has fixtures to reuse). Integration tests use `createGeneratedOrder(db)` and `mintResultToken` from `tests/integration/diagnostico/helpers.ts` and the local Supabase; they delete only what they create.

**Not tested here:** the browser rendering and the layout (RF-02); the real Vercel deployment of the traced files (the scan test is the guard; owner checks production after release).
