# ADR 0003. Result-screen gallery photos are served by a token-gated route, not from `public/`

Status: accepted (2026-12-15) · Feature: result gallery RF-01 (`docs/result-gallery/RF-01-gallery-photo-delivery/spec.md`)

## Context

The result screen must show the same gallery photos as the diagnosis PDF. Those photos (the light copies in `assets/pdf-gallery`, 42 looks and 43 accessories) belong to the paid product and live in a private server folder that is bundled into the functions that need it. The browser cannot read that folder. Anything placed in `public/` is served to everyone without a check, so the whole gallery would be downloadable by people who never paid.

## Decision

- **A route serves each photo:** `GET /api/diagnostico/result/gallery/[token]/[place]/[position]`. It reuses `loadResultByToken`, so it answers only for a valid link of a paid order whose diagnosis exists. Every refusal is the same 404 `NOT_FOUND`.
- **The address holds the token, the place and a 1-based position only.** It never holds a file name, a folder, a style or the attempt identifier. The route recomputes the selection with the same rule as the PDF (`selectGallery`) from `orders.attempt_id`, so screen and PDF always agree.
- **The list and the route use one function** (`loadResultPhotos`), which leaves out a photo that is missing, empty or not a JPEG. A listed address therefore always loads, and positions are counted after the skip.
- **Caching is `private, max-age=3600`.** The browser of the link holder may keep the photo; a shared cache or CDN may not.
- **No rate limit on this route.** A page view makes up to 8 requests, so a PDF-style limit (20 per hour) would block normal use; the token has 256 bits and the files are small.
- **The gallery is traced into the two places that read it** (`next.config.mjs`: the photo route and the result page), guarded by `deployed-files.test.ts`.

## Alternatives considered

- **Copy the photos to `public/`:** simplest, but any visitor could list and download the full gallery. Rejected.
- **Signed storage URLs:** would need the photos uploaded to a bucket and a second source of truth next to `assets/pdf-gallery`. Rejected for now.
- **Put a file name or the photo id in the address:** reveals the folder layout and lets a client probe for other photos. Rejected.
- **List every selected photo on the page and let the route answer 404 for a damaged one:** the screen would show broken images. Rejected.

## Consequences

- Each photo request costs a few database reads (token, order, result, attempt) and reads up to 8 light files from local disk (about 0.7 MB). Acceptable for 8 requests per page view; revisit if the gallery grows or traffic does.
- A new place that reads the gallery must be added to `outputFileTracingIncludes`, or production fails although local works; the scan in `deployed-files.test.ts` catches it.
- The token travels in the photo address. The page already carries it in its own path and sets `referrer: "no-referrer"`, so it does not leak through a Referer header, but it can appear in server logs of the platform.
- Adding photos for elegante, dramatico or the accessories of criativo needs no change here: the route and the page follow the manifest.
