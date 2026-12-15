# Descubra Seu Estilo — More Gallery Photos in the PDF and on the Result Screen

## 1. Executive Summary

This PRD adds many more photos to the diagnosis of "Descubra seu estilo" (R$ 9,90, Pix), both in the PDF and on the result screen of the site. Today a diagnosis shows at most 8 gallery photos: 3 looks and 3 accessories of the predominant style and 2 looks of the secondary style. Every style now has 9 to 12 looks and 7 to 20 accessories in the private gallery, so most of the photos the owner supplied never reach the customer, and large parts of the pages stay text-only: the "pieces" section has no photo at all, and the lower half of several PDF pages is empty.

The change grows the gallery to at most 30 photos per diagnosis, in the places where words describe something that can be seen. The predominant style gets 6 looks in its section, 3 looks under the pieces list and 6 accessories. The secondary style gets 4 looks and a new row of 3 accessories next to the daily combinations. A new inspiration gallery at the end shows 2 looks of each of the other styles that appeared in the customer's choices (up to 8 photos). No photo repeats inside one diagnosis, and the screen and the PDF always show the same photos, because both use one deterministic selection seeded by the customer's attempt. The photos stay in the private gallery and are delivered by the token-gated route. The PDF stays at or under about 5 MB, so it can be sent by e-mail and opened on a phone.

## 2. Problem and Opportunity

### The Problem

**The customer pays for a visual product and still reads mostly words**
- The pieces section ("Peças que combinam com você") has no photo on the screen or in the PDF: it lists 4 pieces as text.
- The predominant style shows 3 looks and 3 accessories; the secondary style shows 2 looks; the secondary style's accessories are never shown.
- Of the 138 light photos in the gallery, a diagnosis uses at most 8 (about 6%).

**The PDF pages have unused space**
- Pages 2, 3, 5, 6 and 7 of the sample PDF keep roughly half of the page empty below the content.
- The owner reviewed a real PDF and said images still feel missing.

**The end of the diagnosis has no visual closing**
- After the guidance, the customer goes straight to the consultancy offer, with no moment of inspiration from the other styles she scored.

### The Opportunity

The photos, the private gallery, the deterministic selection and the token-gated route already exist. Growing the counts and adding three places costs no new asset and no new question. A diagnosis that is richer in photos is the best argument for the consultancy offer at its end, and the size of the extra photos (about 50 KB each) keeps the PDF far below the 5 MB cap.

## 3. Target Audience

### Primary Users

**Customer who reads the result on her phone**
- Brazilian woman who paid R$ 9,90 and opens the result from the e-mail link or right after payment, mostly on a smartphone (inferred).
- Wants to see what the advice looks like: pieces, accessories and looks of both of her styles.
- Expects the page to load on a mobile network and not to jump while photos load (inferred).

**Customer who reads the PDF**
- Opens the PDF from the e-mail, on a phone or a computer, and may save or share it.
- Needs a PDF that opens quickly and is small enough for e-mail.

**Millena Barreto (consultant and administrator)**
- Supplied the photos and wants her work shown generously, in her editorial style.
- Does not want the gallery to be downloadable by people who did not buy the diagnosis.

### Behavioral Profile

- All value the editorial look of the Millena Barreto website: same fonts and colors, photos shown whole, never cropped or distorted.
- None should ever see a broken page or a broken PDF because of a photo.

## 4. Objectives

### Product Objectives

1. **Show** up to 30 distinct gallery photos per diagnosis, in six places, where today there are at most 8 in three places.
2. **Keep** the screen and the PDF in agreement: one attempt, one selection, no photo twice.
3. **Bound** the size: the heaviest PDF stays at or under about 5 MB.
4. **Protect** the gallery: a photo is delivered only for a valid result link.
5. **Preserve** the experience when photos are missing or fail: no empty frame, no error, no layout jump.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Show | For every style as predominant, the selection returns the full counts of each place the style has photos for (looks 6 + 3 + 4 secondary, accessories 6 + 3, inspiration up to 8), at most 30 photos | Automated test over the 6 styles as predominant with each other style as secondary |
| 2. Agree | For 100 fixed attempt identifiers, the file names of all 6 places are the same on the screen and in the PDF, and no file appears twice in one diagnosis, in 100% of cases | Automated test comparing the two selections |
| 3. Bound | The PDF of the heaviest diagnosis is 5 MB or less | Automated test that renders the PDF for the style combination with the largest photos and measures its bytes |
| 4. Protect | 0 photos delivered for an invalid, expired or revoked link; 0 file paths or attempt identifiers in the page or in the photo addresses | Automated route tests and a test over the rendered page |
| 5. Preserve | With every photo failing to load, the page still shows all text and the PDF button; a style with too few photos shows what it has, with no empty frame | Automated render tests and a browser run with the photo route blocked |

## 5. User Stories

### RF-01. Larger Gallery Selection and Delivery
- As the system, I want to pick up to 30 distinct photos for a diagnosis with one deterministic rule so that the screen and the PDF show the same photos
- As the system, I want the photos the customer already saw to stay the first of their places so that an old result link does not reshuffle
- As the customer, I want every photo to load only through my own result link so that nobody else can browse the gallery
- As the system, I want to skip a photo that is missing or damaged without failing the page or the PDF so that the diagnosis is always readable

### RF-02. Larger Gallery on the Result Screen
- As a customer, I want to see 6 looks of my predominant style in its section and 3 more under the pieces list so that I see what the advice looks like
- As a customer, I want to see 4 looks and 3 accessories of my second style so that I understand how my two styles differ
- As a customer, I want to see 6 accessories of my style in the accessories section so that I know what the listed accessories look like
- As a customer, I want an inspiration gallery at the end with looks of my other styles so that I finish the diagnosis with ideas
- As a customer on a phone, I want the photos to load as I scroll and not move the text so that the long page stays fast and steady

### RF-03. Larger Gallery in the PDF
- As a customer, I want the same photos in the PDF as on the screen so that nothing I saw is missing from the file I keep
- As a customer, I want the pieces page, the accessories page and the guidance page to carry the new photo rows so that the pages are not half empty
- As a customer, I want an inspiration page with looks of my other styles so that the PDF ends on a visual note
- As a customer, I want the PDF to open fast and fit in an e-mail so that I can read it on my phone

## 6. Functionalities

### RF-01. Larger Gallery Selection and Delivery

#### Provides
- The list of gallery photos of one diagnosis, in six places: predominant looks, pieces looks, predominant accessories, secondary looks, secondary accessories and inspiration looks. For each photo: its place, its position inside the place, its style, its width and height, and the address to load it (used by RF-02 and RF-03).

#### Capabilities
- Picks up to 30 photos per diagnosis with the existing deterministic rule seeded by the attempt: predominant looks 6 (result section) and 3 (pieces section), predominant accessories 6, secondary looks 4, secondary accessories 3, and inspiration looks 2 for each of the other styles that appeared in the customer's choices, up to 8 (inferred).
- "Appeared in the customer's choices" means a style with a score above 0% that is neither the predominant nor the secondary style, ordered by score from highest to lowest, with ties by the fixed style order of the product (inferred). A style with no looks in the gallery is skipped.
- The 9 predominant looks come from one shuffled list of the style's looks: the first 6 go to the result section and the next 3 to the pieces section, so the first 3 looks of an existing result stay the same (inferred). No photo appears twice in one diagnosis, in any place.
- Accessories are chosen the same way as today, round by round across accessory types, so a row mixes types (sunglasses, bag, necklace) when the files carry a type (inferred).
- Returns fewer photos, or none, when a style has fewer photos than a place asks for: never an error and never a placeholder. Every style has at least 9 looks and 7 accessories today.
- Delivers a photo only when the result link is valid, the order is paid and the diagnosis exists, the same checks the result screen already does. The address carries the result link, the place and the position, never a file name, a folder or the attempt identifier.
- Delivers the light copy (at most 640 x 1100, JPEG) with its real content type, cached by the browser only for the person who holds the link. A photo that is missing, empty or not a JPEG is skipped, so the screen never receives an address that cannot load.
- The PDF render receives the same selection, so a photo is chosen once and used by both.
- Does not change the photos, the manifest, the preparation script or the cover images.

#### Experience
- The customer sees nothing of this feature directly. A photo address that is refused or fails shows nothing in place of the photo (RF-02 and RF-03 handle the layout).

#### Error Handling
- Invalid, expired or revoked result link: refused with the same answer used for an unknown link, revealing nothing about any order.
- Order not paid or diagnosis not ready: refused and no photo is sent.
- Photo position or place outside the selection (for example a seventh look): refused as not found, never another photo.
- File missing or damaged on the server: left out of the list and recorded for the owner without personal data.

### RF-02. Larger Gallery on the Result Screen

#### Consumes
- From RF-01: the list of gallery photos of the result, with place, position, style, width, height and address.

#### Capabilities
- Predominant style section: 6 looks after the section text, as 2 rows of 3 photos, each whole and with its natural height (inferred).
- Second style: 4 looks directly after the text of the second style, as 2 rows of 2 photos, replacing the small thumbnail there when at least one look exists (inferred). A row of 2 or 1 keeps the width of a row of 3 and is centered.
- Pieces section ("Peças que combinam com você"): a row of 3 looks of the predominant style after the list, in place of the reserved image slot.
- Accessories section: 6 accessories after the list, as 2 rows of 3, in place of the reserved image slot.
- Combinations section (second style): a row of 3 accessories of the second style after the section text (inferred).
- Inspiration block at the end, before the e-mail notice: a title "Para se inspirar também" and up to 8 looks, 2 per style, each group labelled with the style name, as rows of 2 photos (inferred).
- Every photo has the same width: a third of the column minus the gaps in a row of 3, with an 8 px gap. Photos are shown whole, never cropped or distorted.
- Every photo has a descriptive alternative text in Portuguese naming the kind, the style and its number in the row. All gallery photos load as they near the viewport; none is preloaded.
- The screen reserves each photo's width and height before it loads, so the text does not move.
- A photo that fails to load is hidden and its row closes up; a row or block whose photos all failed disappears, and so does its title.
- Uses the site's existing fonts, colors and spacing. The page keeps the 640 px reading width and the fixed PDF button bar.
- The cover image at the top, the texts, the PDF button, the consultancy block and the e-mail are not changed.

#### Experience
- On a phone (360 px), a row of 3 photos fits the column with 8 px gaps, about 99 px per photo, with no sideways scroll.
- A style or place with fewer photos shows only what it has; with none, the section is exactly as today.
- While a photo loads, its space shows the neutral background already used for editorial images.
- With reduced motion enabled, nothing animates beyond what the screen does today.

### RF-03. Larger Gallery in the PDF

#### Consumes
- From RF-01: the list of gallery photos of the diagnosis, with place, position, style, width and height, and the light copy to embed.

#### Capabilities
- Pieces page: a row of 3 looks of the predominant style under the pieces list.
- Accessories page: 6 accessories of the predominant style as 2 rows of 3 under the accessories list, and a row of 3 accessories of the second style in the combinations section (inferred).
- Guidance page: the secondary looks grow from 2 to 4, as 2 rows of 2, under "Para se inspirar também" (inferred).
- Inspiration page (new, before the closing offer page): a title and up to 8 looks, 2 per style, each group labelled with the style name (inferred). With no photo for any style, the page is not added.
- The predominant style section of the PDF keeps its cover image, and the 6 predominant looks go in the first gallery area of the diagnosis, in the same order as on the screen (inferred).
- Each photo is shown whole, never cropped, at the same width inside a row, with the margins and design tokens of the current PDF.
- A photo that cannot be read is left out and its row closes up; a row or page without photos is not drawn and leaves no empty frame or orphan title.
- The heaviest PDF (the largest photos in every place) stays at or under about 5 MB; the page count grows by at most one (the inspiration page) (inferred).
- A diagnosis already generated and stored is not regenerated; the new layout applies to diagnoses generated after the change (inferred).

#### Experience
- The customer opens the PDF and sees fewer half-empty pages: photo rows under the pieces list, under both accessory lists and on the guidance page, and a final inspiration page.
- The photos on a page are the same ones, in the same order, as in the matching section of the result screen.

## 7. Out of Scope

**Photos and content**
- Adding, removing, renaming or editing photos; running the preparation script; changing the manifest or the light copies.
- A notice or "coming soon" message for a style with few photos.
- Photos on the closing offer page, the cover page, the statistics page and the e-mail.

**Screen and PDF behavior**
- Zoom, lightbox, carousel, swipe, save or share buttons for photos.
- Letting the customer choose, change or reload the selection.
- Regenerating or replacing PDFs and e-mails that were already sent or stored.
- Changing the cover images, the diagnosis texts, the PDF button, the consultancy block or the price.

**Delivery and product**
- Public copies of the gallery or a CDN for it.
- New analytics events, new questions, consent changes.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Larger Gallery Selection and Delivery | 1 | None |
| RF-02 | Larger Gallery on the Result Screen | 1 | RF-01 |
| RF-03 | Larger Gallery in the PDF | 1 | RF-01 |

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.
- **Wave 1**: RF-01
- **Wave 2**: RF-02, RF-03

### Priority legend
- **1 = Essential:** the product does not work without it.
- **2 = Important:** adds significant value.
- **3 = Desirable:** incremental improvement.

### Dependency diagram

```mermaid
flowchart TB
    RF01["RF-01 Selection and delivery"] --> RF02["RF-02 Screen"]
    RF01 --> RF03["RF-03 PDF"]
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Larger Gallery Selection and Delivery
- Given a paid diagnosis of the predominant style Tradicional and the secondary style Romantico, when the selection runs, then it holds 6 + 3 predominant looks, 6 predominant accessories, 4 secondary looks and 3 secondary accessories, and no file appears twice in the whole selection
- Given an attempt that already had a diagnosis before this change, when the selection runs, then the first 3 predominant looks, the first 3 predominant accessories and the first 2 secondary looks are the same files as before
- Given the same attempt, when the selection runs 100 times, then the files and their order are the same every time
- Given a diagnosis whose scores are Dramatico 29%, Esportivo 19%, Criativo 19%, Tradicional 14%, Romantico 12%, Elegante 7%, when the selection runs, then the inspiration looks are 2 each of the styles with a score above 0% that are not predominant or secondary, in descending score order, at most 8 photos
- Given a style with fewer photos than a place asks for, when the selection runs, then that place holds what exists, the answer is a success and no placeholder is returned
- Given a valid result link, when a listed photo address of any of the six places is requested, then the response is the JPEG of that photo with its content type and a private cache setting
- Given an invalid, expired or revoked link, or an unpaid order, when a photo address is requested, then nothing is delivered and the answer does not reveal whether the order exists
- Given a place or position outside the selection, when it is requested, then the answer is not found and no other photo is delivered
- Given a selected file that is missing or not a JPEG, when the list is built, then that photo is left out, the others are kept and a failure is recorded without personal data
- Given the rendered result page, when its HTML and the photo addresses are inspected, then they contain no file name, no folder path and no attempt identifier

#### RF-02. Larger Gallery on the Result Screen
- Given a result with 6 predominant looks, when the screen renders, then the predominant style section shows 2 rows of 3 photos, each whole and with its alternative text
- Given a result with 4 secondary looks, when the screen renders, then they appear after the second style text as 2 rows of 2 and the small thumbnail is not shown
- Given a result with 3 pieces looks, when the screen renders, then the pieces section shows a row of 3 photos and no reserved empty slot
- Given a result with 6 predominant accessories and 3 secondary accessories, when the screen renders, then the accessories section shows 2 rows of 3 and the combinations section shows a row of 3 of the second style
- Given a result with inspiration looks, when the screen renders, then the block at the end shows the title and, for each style, its name and its 2 looks
- Given a 360 px wide screen, when any row renders, then no photo is wider than a third of the column minus the gaps and nothing scrolls sideways
- Given photos still loading, when the page is scrolled, then the text above and below does not move because each photo's space is reserved, and only photos near the viewport are requested
- Given a style or place with no gallery photos, when the screen renders, then that part is identical to today's, with no empty space, no title and no notice
- Given every photo address failing, when the screen renders, then all texts, the cover image and the PDF button are still shown and no empty row, title or error text remains
- Given a place with fewer photos than the maximum, when the screen renders, then only those photos are shown, with the same photo width as a full row

#### RF-03. Larger Gallery in the PDF
- Given a diagnosis with the full selection, when the PDF is rendered, then the pieces page carries a row of 3 looks, the accessories page carries 2 rows of 3 and a row of 3 of the second style, the guidance page carries 4 secondary looks and the inspiration page carries up to 8 looks with the style names
- Given a style or place with no photos, when the PDF is rendered, then no row, title or empty frame is drawn for it and the page count does not grow for an empty inspiration page
- Given the heaviest combination of styles, when the PDF is rendered, then its size is 5 MB or less and it has at most one page more than today
- Given a photo file that cannot be read, when the PDF is rendered, then the PDF is still produced, that photo is left out and its row closes up
- Given an attempt with no gallery, or the gallery switched off, when the PDF is rendered, then it is the PDF of before this change

### Cross-feature integration
- Given a diagnosis served by RF-01 with the full selection, when the result screen (RF-02) opens in a real browser, then the photos load through their addresses and each appears in the section of its place
- Given the same attempt, when the customer opens the result screen (RF-02) and the PDF (RF-03), then the photos of each place are the same files, in the same order, on the screen and in the matching pages of the PDF
- Given the selection of RF-01, when the PDF (RF-03) is rendered with it, then every photo of every place of the selection is embedded in the PDF, and no photo outside the selection is
