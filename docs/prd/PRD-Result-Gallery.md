# Descubra Seu Estilo — Style Gallery on the Result Screen

## 1. Executive Summary

This PRD brings the photo gallery of the diagnosis PDF to the result screen of the site. After paying for "Descubra seu estilo" (R$ 9,90, Pix), the customer opens the result screen from the link she receives (or from the page right after payment). The PDF already shows 3 looks and 3 accessories of her predominant style and 2 looks of her secondary style, chosen by a fixed rule from her attempt. The screen shows none of them: the slots for pieces and accessories photos are empty in all 6 styles, so she reads about pieces and accessories without seeing them, and only later finds the photos in the PDF.

The change shows on the screen the same photos the PDF shows. The 3 looks of the predominant style go in the predominant style section, the 2 looks of the secondary style go next to the text of the second style, and the 3 accessories go in the accessories section, where one reserved image slot sits today. Site and PDF always agree, because the screen reuses the selection rule of the PDF. The gallery files live in a private folder of the server, so a new route delivers each photo only to someone who holds a valid result link. A style without gallery photos (elegante, dramatico, and the accessories of criativo) shows the screen exactly as today. A photo that fails to load never breaks the page.

## 2. Problem and Opportunity

### The Problem

**The result screen is the first thing the customer sees, and it is text-only where it matters**
- The accessories section lists 3 accessories as words, and its photo slot is empty in all 6 styles.
- The predominant and secondary style sections show only one cover image each; the 42 looks and 43 accessories that the owner supplied appear nowhere on the screen.
- The product is visual, but the customer must open the PDF to see what the advice looks like.

**Screen and PDF tell different stories**
- A customer who reads the screen and then opens the PDF finds photos that the screen never showed.
- The PDF photos are personal (chosen from her attempt), while the screen looks the same for every customer of one style.

**The gallery files cannot be used by the browser today**
- The photos sit in `assets/pdf-gallery`, a private server folder bundled into the PDF functions. The browser cannot load them, and copying them to the public folder would let anyone download the whole paid gallery.

### The Opportunity

Reusing the selection rule of the PDF gives the screen personal photos at no new cost and with no new question: the same attempt always gives the same photos on screen and in the PDF. Delivering the photos through a route that checks the result link keeps the gallery inside the product the customer paid for. Styles that still have no photos need no special case: the screen stays as it is until the owner adds files and runs the existing preparation script.

## 3. Target Audience

### Primary Users

**Customer who reads the result on her phone**
- Brazilian woman who paid R$ 9,90 and opens the result from the e-mail link or right after payment, mostly on a smartphone (inferred).
- Wants to see the looks and accessories of her style next to the advice, without opening the PDF.
- Expects the screen to load fast on a mobile network and not to jump while photos load (inferred).

**Millena Barreto (consultant and administrator)**
- Supplied and licensed the photos; wants them to appear on the screen without code changes when she adds new ones.
- Does not want the full gallery to be downloadable by people who did not buy the diagnosis.

### Behavioral Profile

- Both value the editorial look of the Millena Barreto website: same fonts and colors, photos shown whole, never cropped or distorted.
- Neither should ever see a broken page because of a photo.

## 4. Objectives

### Product Objectives

1. **Show** the 3 looks and 3 accessories of the predominant style and the 2 looks of the secondary style on the result screen, the same ones as the PDF.
2. **Keep** screen and PDF in agreement: one attempt, one selection.
3. **Protect** the gallery: a photo is delivered only for a valid result link.
4. **Preserve** the screen when there is nothing to show or something fails: no empty space, no error, no layout jump.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Show | 100% of results whose predominant style has gallery photos show 3 looks and 3 accessories of that style, and 2 looks of the secondary style when it has photos | Automated test that renders the screen for each of the 4 styles with photos and counts the images per section |
| 2. Agree | For 100 fixed attempt identifiers, the file names selected for the screen equal the ones selected for the PDF in 100% of cases | Automated test comparing the two selections |
| 3. Protect | 0 photos are delivered for an invalid, expired or revoked link; 0 file paths or attempt identifiers appear in the page or in the photo addresses | Automated route tests and a test over the rendered page |
| 4. Preserve | For elegante, dramatico and the accessories of criativo, the rendered screen is identical to today's; with every photo failing to load, the page still shows all text and the PDF button | Automated render test and a browser run with the photo route blocked |

## 5. User Stories

### RF-01. Gallery Photo Delivery to the Result Screen
- As the system, I want to pick the gallery photos of a result with the same rule as the PDF so that the screen and the PDF show the same photos
- As the customer, I want my photos to load only through my own result link so that nobody else can browse the gallery
- As the system, I want to skip a photo that is missing or damaged without failing the page so that the result is always readable

### RF-02. Gallery Photos in the Result Screen
- As a customer, I want to see 3 looks of my predominant style in its section so that I see what my style looks like
- As a customer, I want to see 2 looks of my second style next to its text so that I understand the difference between my two styles
- As a customer, I want to see 3 accessories of my style in the accessories section so that I know what the listed accessories look like
- As a customer on a phone, I want the photos to load as I scroll and not move the text so that the page stays fast and steady

## 6. Functionalities

### RF-01. Gallery Photo Delivery to the Result Screen

#### Provides
- The list of gallery photos of one result: for each photo, its place on the screen (predominant looks, secondary looks or predominant accessories), its position inside the place, its width and height, and the address to load it (used by RF-02).

#### Capabilities
- Picks the photos with the same selection rule as the PDF (the existing fixed rule seeded by the attempt): up to 3 looks and up to 3 accessories of the predominant style and up to 2 looks of the secondary style, no look repeated between the two styles.
- Returns fewer photos, or none, when a style has fewer photos (elegante, dramatico and the accessories of criativo have none today): never an error and never a placeholder.
- Delivers a photo only when the result link is valid, the order is paid and the diagnosis exists, the same checks the result screen already does. The photo address carries the result link and the photo place and position, never a file name, a folder or the attempt identifier.
- Delivers the light copy of the gallery (at most 640 x 1100, JPEG) with its real content type. A photo that is missing, empty or not a JPEG is skipped: the screen never receives an address that cannot load (inferred).
- Photos are cached by the browser only for the person who holds the link, never by a shared cache (inferred).
- Does not change the PDF, the manifest, the preparation script or the selection rule.

#### Experience
- The customer sees nothing of this feature directly. A photo address that is refused or fails shows nothing in place of the photo (RF-02 handles the layout).

#### Error Handling
- Invalid, expired or revoked result link: the request is refused with the same answer used for an unknown link, revealing nothing about any order.
- Order not paid or diagnosis not ready: the request is refused and no photo is sent.
- Photo position outside the selection (for example a fourth look): refused as not found, never another photo.
- File missing or damaged on the server: the photo is left out of the list and the failure is recorded for the owner without personal data.

### RF-02. Gallery Photos in the Result Screen

#### Consumes
- From RF-01: the list of gallery photos of the result, with place, position, width, height and address.

#### Capabilities
- Predominant style section: a row of up to 3 looks after the section text, each photo with the same width and its natural height, aligned at the top, shown whole (inferred).
- Second style: up to 2 looks next to the text of the second style, replacing the small cover thumbnail that sits there today when at least one look exists; with no looks, the thumbnail stays as today (inferred).
- Accessories section: a row of up to 3 accessories after the list, replacing the single reserved image slot. With no accessories, the section stays as today.
- The cover image at the top of the screen stays as today.
- Every photo has a descriptive alternative text in Portuguese naming the kind and the style, for example "Look de referência do estilo Tradicional". The first photo that is visible without scrolling is not preloaded; all gallery photos load as they near the viewport (inferred).
- The screen reserves each photo's width and height before it loads, so the text does not move.
- A photo that fails to load is hidden and its row closes up; if every photo of a row fails, the row disappears.
- Uses the site's existing fonts, colors and spacing. No new font or color. The page keeps the 640 px reading width and the fixed PDF button bar.
- The e-mail and the PDF are not changed.

#### Experience
- On a phone (360 px wide), a row of 3 photos fits the 640 px reading column with 8 px gaps (inferred). A row with 2 photos uses the same photo width as a row of 3, so photo size does not change from row to row (inferred).
- The photos appear in the order of the selection, left to right.
- While a photo loads, its space shows the neutral background already used for editorial images on the screen.
- With reduced motion enabled, nothing animates beyond what the screen does today.

## 7. Out of Scope

**Photos and content**
- Adding, removing or editing photos; running the preparation script; photos for elegante, dramatico and the accessories of criativo.
- A text, notice or "coming soon" message for a style without photos.
- Photos for the pieces section and the closing guidance, which the PDF gallery does not show either.

**Screen behavior**
- Zoom, lightbox, carousel, swipe, save or share buttons for photos.
- Letting the customer choose, change or reload the selection.
- Changing the cover image, the texts, the PDF button or the consultancy block.

**Delivery and product**
- Changes to the PDF, its pages, its size limit or the e-mail.
- Public copies of the gallery or a CDN for it.
- New analytics events, new questions, price or consent changes.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Gallery Photo Delivery to the Result Screen | 1 | None |
| RF-02 | Gallery Photos in the Result Screen | 1 | RF-01 |

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.
- **Wave 1**: RF-01
- **Wave 2**: RF-02

### Priority legend
- **1 = Essential:** the product does not work without it.
- **2 = Important:** adds significant value.
- **3 = Desirable:** incremental improvement.

### Dependency diagram

```mermaid
flowchart TB
    RF01["RF-01 Photo delivery"] --> RF02["RF-02 Photos on the screen"]
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Gallery Photo Delivery to the Result Screen
- Given a paid result of the predominant style Tradicional and the secondary style Romantico, when the list of photos is requested, then it holds 3 looks and 3 accessories of Tradicional if the manifest has them and 2 looks of Romantico, and no look appears twice
- Given the same attempt, when the list is requested 100 times and when the PDF selection runs, then the file chosen is the same every time and equal to the PDF's
- Given a style with no gallery photos (elegante), when the list is requested, then that part is empty and the answer is a success, not an error
- Given a valid result link, when a listed photo address is requested, then the response is the JPEG of that photo with its content type and a private cache setting
- Given an invalid, expired or revoked link, or an unpaid order, when a photo address is requested, then nothing is delivered and the answer does not reveal whether the order exists
- Given a photo position outside the selection, when it is requested, then the answer is not found and no other photo is delivered
- Given a selected file that is missing or not a JPEG, when the list is built, then that photo is left out, the others are kept and a failure is recorded without personal data
- Given the rendered result page, when its HTML and the photo addresses are inspected, then they contain no file name, no folder path and no attempt identifier

#### RF-02. Gallery Photos in the Result Screen
- Given a result with 3 looks of the predominant style, when the screen renders, then the predominant style section shows a row of 3 photos, each whole and with its alternative text
- Given a result with 2 looks of the secondary style, when the screen renders, then they appear next to the second style text and the small thumbnail is not shown
- Given a result with 3 accessories, when the screen renders, then the accessories section shows a row of 3 photos and no reserved empty slot
- Given a 360 px wide screen, when a row of 3 photos renders, then no photo is wider than a third of the column minus the gaps and nothing scrolls sideways
- Given photos still loading, when the page is scrolled, then the text above and below does not move because each photo's space is reserved
- Given a style with no gallery photos (elegante, dramatico, accessories of criativo), when the screen renders, then it is identical to today's, with no empty space and no notice
- Given every photo address failing, when the screen renders, then all texts, the cover image and the PDF button are still shown and no empty row or error text remains
- Given the photo route returns fewer photos than the maximum, when the screen renders, then only those photos are shown, with the same photo width as a full row

### Cross-feature integration
- Given a result served by RF-01 with 3 looks, 3 accessories and 2 secondary looks, when the result screen (RF-02) opens in a real browser, then the 8 photos load through their addresses and each appears in the section of its place
- Given the same attempt, when the customer opens the result screen (RF-02) and the PDF, then the 8 photos on the screen are the 8 photos of PDF pages 5, 6 and 7
