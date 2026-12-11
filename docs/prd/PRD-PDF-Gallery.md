# Descubra Seu Estilo — Style Gallery in the Diagnosis PDF

## 1. Executive Summary

This PRD adds a gallery of photos to the PDF that the customer receives after paying for the style diagnosis "Descubra seu estilo" (R$ 9,90, Pix). Today the PDF has eight A4 pages and shows one editorial image per style (the cover and the portraits of the two main styles). The pages that talk about pieces, outfit combinations and accessories are text only: the slots reserved for photos of pieces and accessories have been empty since the start, because the photos were never sent. The owner has now added 91 images to `assets/pdf-images`, grouped in one folder per style, with looks and accessories.

The change shows photos that match the customer's own result. The 4 pages that today have no photos get a row of 3 looks and a row of 3 accessories of the predominant style, and a row of 2 looks of the secondary style. The photos are chosen by a fixed rule from the attempt, so the same diagnosis always produces the same PDF (also when it is generated again or sent again), while two customers with the same style usually see different photos. A script prepares light copies of the images and writes a list of them (a manifest), so the PDF never depends on file names typed by hand.

The PDF keeps its 8 pages, its 2 MB limit and its 10-second render limit. A style that has no images yet (elegante, dramatico, and the accessories of criativo) gets no gallery and the PDF is produced exactly as today, until the owner sends them. The owner confirmed that the photos are licensed. No minimum image size is applied: every image is accepted and the owner will judge the quality in the real PDF.

## 2. Problem and Opportunity

### The Problem

**The pieces and accessories pages have no photos**
- 4 of the 8 pages of the PDF (pieces, combinations, guidance and closing) show no photo at all, and 3 of them carry long text.
- The text lists 4 pieces and 3 accessories as words; the customer has to imagine them, although the product she paid for is visual.
- The two slots of the PDF reserved for a photo of pieces and a photo of accessories have never been filled in any of the 6 styles.

**Most of the images the owner supplied are unused**
- `assets/pdf-images` holds 91 images (about 8 MB): 42 looks, 43 accessories and 6 cover images (one per style).
- Only the 6 cover images are used today (in the PDF and in the look duels of the questionnaire). 85 images, 93% of the folder, are not used by any screen.

**The PDF looks the same for everyone of the same style**
- A customer whose result is Tradicional receives the same photos as every other Tradicional customer.
- The diagnosis is sold as personal, but nothing visual in the PDF changes with the answers beyond the two cover images.

**The files are not ready to be used by code**
- File names are inconsistent (`look` and `looks`, `acessorio`, names with spaces and capital letters such as `oculos-LA LULAH.jpg`) and there is no list that says which file is a look, which is an accessory and of what kind.
- The PDF has a hard limit of 2 MB (bucket limit) and 8 pages, and each image is about 90 KB, so a careless addition can make a paid diagnosis fail.
- The deployed functions include the whole `assets/pdf-images` folder, even the route of the look duels that only needs 6 files.

### The Opportunity

Using the photos the owner already has turns the PDF from a text report into a visual guide: the customer sees looks and accessories of her own style next to the advice. Choosing the photos by a fixed rule from the attempt makes the PDF feel personal without any new question or cost. A generated manifest and recompressed copies make the images safe to use: the size stays under the limit, the page count stays at 8, and a missing photo never breaks a paid diagnosis. Adding photos later (for elegante, dramatico and the accessories of criativo) needs only dropping files in the folder and running the script.

## 3. Target Audience

### Primary Users

**Customer who receives the PDF**
- Brazilian woman who paid R$ 9,90 and reads the PDF on a smartphone, from the e-mail or from the result page, and sometimes prints it (inferred).
- Wants to see what the recommended pieces and accessories look like, not only read their names.
- Expects the PDF to open fast and to be a normal size to download on a mobile network (inferred).

**Millena Barreto (consultant and administrator)**
- Supplies and licenses the photos, and wants the PDF to look refined and consistent with her website.
- Wants new photos to enter the PDF by dropping files in a folder, without asking for code changes.
- Will judge the image quality herself in the real PDF and decide later if any image must be replaced.

### Behavioral Profile

- Both profiles value the editorial look of the Millena Barreto website and expect the PDF to keep its colors and fonts.
- Neither should ever receive a broken or incomplete PDF because of a photo.

## 4. Objectives

### Product Objectives

1. **Enrich** the PDF with photos of looks and accessories of the customer's styles, without adding pages.
2. **Personalize** the photo choice with a fixed rule, so the PDF is stable for one diagnosis and varied between customers.
3. **Protect** every paid diagnosis: the PDF stays within 8 pages, 2 MB and the render time limit, and a missing photo never fails it.
4. **Prepare** the images with a repeatable script that generates the light copies and the manifest, and make a missing or wrong file visible in a test.
5. **Preserve** the cover images and the look duels of the questionnaire, which share the same folder.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Enrich | 100% of PDFs whose predominant style has images show 3 looks and 3 accessories of that style and 2 looks of the secondary style (when it has images), on pages 5, 6 and 7; the PDF has exactly 8 pages | Automated test that renders one PDF for each of the 4 styles with images and counts the images and the pages |
| 2. Personalize | Among 100 different attempt identifiers with the same predominant style Esportivo Natural, at least 20 different sets of 3 looks appear (inferred) | Automated test over 100 fixed identifiers |
| 2. Personalize | The same attempt identifier gives the same selection in 100 consecutive selections, whatever the order of the files on disk | Automated test |
| 3. Protect | Worst-case PDF (longest texts, 3 + 3 + 2 images of the heaviest files) is at most 1.5 MB, 8 pages, and renders within the existing 10 s limit; 0 diagnoses fail because of an image (inferred) | Automated test with the heaviest images and the longest texts, and an integration test with one missing image |
| 4. Prepare | 100% of the images in the gallery folder are listed in the manifest with kind, accessory type, width and height; a file missing from disk or from the manifest fails a test | Unit test comparing the manifest with the files |
| 5. Preserve | 0 of the 6 cover images are moved or renamed; the duel look route serves the same 6 files as today | Existing duel and PDF image tests keep passing |

## 5. User Stories

### RF-01. Gallery Preparation Script and Manifest
- As the owner, I want to drop new photos in the style folders and run one command so that they become available to the PDF
- As the owner, I want the command to list what it found, what it ignored and what is missing for each style so that I know what to send next
- As the system, I want a manifest that says, for each image, its style, whether it is a look or an accessory, its accessory type and its size so that no code depends on file names
- As the system, I want light copies of at most 640 px wide so that a PDF with 8 photos stays under 2 MB
- As a developer, I want a test that fails when the manifest and the files disagree so that a wrong file is found before a customer receives it

### RF-02. Gallery Images in the Deployed Functions
- As the system, I want the production function that renders the PDF to include the gallery copies so that the photos are found at run time and not only on a developer machine
- As the system, I want the look duel route to include only the 6 cover images so that its deployed size does not grow with the gallery
- As a developer, I want a test that fails when a route reads a folder its deployed bundle does not include so that a missing photo is not discovered in production

### RF-03. Result-based Image Selection
- As a customer, I want the photos in my PDF to match my predominant and secondary styles so that the PDF feels made for me
- As a customer, I want my PDF to show the same photos every time it is generated again or sent again so that two copies of my diagnosis do not differ
- As a customer, I want to see different kinds of accessories (for example a bag, a necklace and sunglasses) so that the advice is varied
- As the owner, I want customers with the same style to see different photos so that the diagnosis does not feel repeated
- As the system, I want a style with no images to produce no selection so that the PDF is generated as it is today

### RF-04. Gallery Pages in the Diagnosis PDF
- As a customer, I want to see a row of 3 looks of my style on the pieces page so that I see what the advice looks like
- As a customer, I want to see a row of 3 accessories on the accessories page so that I can recognize what to look for
- As a customer, I want to see 2 looks of my secondary style on the guidance page so that I get ideas from both of my styles
- As a customer, I want the PDF to keep its 8 pages, colors and fonts so that it still reads as the same document
- As the system, I want a photo that cannot be read at generation time to be skipped without failing the diagnosis so that a paid diagnosis is always delivered

## 6. Functionalities

### RF-01. Gallery Preparation Script and Manifest

**Provides**
- The folder of light gallery copies, one subfolder per style with looks and accessories (used by RF-02)
- The manifest: for each gallery image, its style, its kind (look or accessory), its accessory type (for an accessory), its file name and its width and height in pixels (used by RF-03)

**Capabilities**
- One command, `node scripts/generate-pdf-gallery.mjs`, reads the owner's images from `assets/pdf-images/<style>/` and writes the light copies and the manifest. The existing `scripts/generate-pdf-images.mjs` (cover images) is not changed.
- **Kind:** an image in a folder named `look` or `looks` is a look; an image in a folder named `acessorio` is an accessory. Any other folder is ignored and listed in the report.
- **Accessory type:** the word of the file name that follows the style prefix and `acessorio` (for example `acessorio-bolsa-10.jpg` gives `bolsa`, `esportivo-acessorio-colar-1.jpg` gives `colar`, `oculos-LA LULAH.jpg` gives `oculos`), in lower case and without accents. The command prints the list of types found per style so the owner can confirm them (inferred).
- **Cover images are never part of the gallery:** the 6 files named in `PDF_IMAGE_FILES` (`lib/diagnostico/pdf-image-files.ts`) are skipped by the command, so a cover image is never repeated as a gallery photo.
- **Light copies:** each image is resized to at most 640 px wide (and at most 1100 px high), never enlarged, flattened on white, saved as JPEG quality 72 with mozjpeg (inferred), into `assets/pdf-gallery/<style>/looks/` or `assets/pdf-gallery/<style>/accessories/`, with a file name in lower case, without spaces or accents (for example `oculos-la-lulah.jpg`) (inferred).
- **No minimum size:** the owner decided that every image is accepted, whatever its size. The command has one constant, `PDF_GALLERY_MIN_WIDTH`, with the value 0; images narrower than the constant would be skipped and listed. Changing the value is the only change needed to start filtering (inferred).
- **Manifest:** the command writes `lib/diagnostico/pdf-gallery-manifest.ts`, with the entries sorted by style, kind and file name, so the same files always give the same file and the diff is small.
- **Inventory today** (before light copies): Esportivo Natural 10 looks and 16 accessories; Tradicional 10 looks and 20 accessories; Romântico 10 looks and 7 accessories (sunglasses only); Criativo 12 looks and 0 accessories; Elegante 0 and 0; Dramático 0 and 0.
- **Report:** at the end the command prints, per style, the number of looks and of accessories (with the types), the number of ignored files and the total size of the copies.
- **Test:** a unit test compares the manifest with the files on disk: every entry has its file, every file of the gallery folder has its entry, the sizes match the files, and no cover image is in the manifest.
- The original images stay where they are; nothing in `assets/pdf-images` is moved, renamed or deleted.

**Experience**
- The owner adds `elegante/looks/elegante-1.jpg` and runs the command. The report shows `elegante: 1 look, 0 accessories`, the copy appears in `assets/pdf-gallery/elegante/looks/` and the manifest has one more entry. The next PDF of an Elegante customer shows that look.
- A file in an unexpected folder (for example `romantico/novos/x.jpg`) appears in the report under "ignored" with the reason "folder is not a look or accessory folder".
- An unreadable or corrupt image makes the command print its name and continue with the others; it never writes a half manifest (inferred).

### RF-02. Gallery Images in the Deployed Functions

**Consumes**
- The folder of light gallery copies, one subfolder per style (from RF-01)

**Capabilities**
- In `next.config.mjs`, the files traced into the function that renders the PDF include `assets/pdf-gallery/**/*`, the 6 cover images and the fonts it already includes, so the gallery photos exist at run time in production.
- The look duel route (`/api/diagnostico/duel-look/[alternativeId]`) includes only the 6 cover images (the files named in `PDF_IMAGE_FILES`), not the whole `assets/pdf-images` folder and not the gallery.
- The routes that generate the PDF include nothing from `assets/pdf-images` other than the 6 cover images (inferred).
- A test reads the tracing configuration and fails when (a) the PDF function does not include the gallery folder, (b) the duel route includes more than the 6 cover images, or (c) a route that reads the gallery folder is not covered by the configuration.
- The size of the deployed functions does not grow beyond the gallery copies (about 4 MB after recompression, inferred).

**Experience**
- No user flow. The owner's check is the PDF generated in the production environment, which shows the gallery photos for a style that has them.

### RF-03. Result-based Image Selection

**Consumes**
- The manifest of gallery images with style, kind, accessory type, file name and size (from RF-01)

**Provides**
- The selection for one diagnosis: the 3 looks and the 3 accessories of the predominant style, and the 2 looks of the secondary style, each with its file and size, in the order they are shown (used by RF-04)

**Capabilities**
- **Input:** the attempt identifier, the predominant style and the secondary style of the diagnosis, and the manifest.
- **Output:** up to 3 looks of the predominant style, up to 3 accessories of the predominant style, and up to 2 looks of the secondary style.
- **Deterministic:** the choice uses the existing seeded shuffle (`lib/diagnostico/seeded-shuffle.ts`) with the attempt identifier as the seed, over the manifest entries sorted by file name, so the result does not depend on the order of the files on disk. The same attempt always gives the same selection, in the first PDF, after regeneration and in the e-mail resend (inferred).
- **Varied between customers:** another attempt identifier gives another shuffle, so two customers with the same styles usually see different photos.
- **Accessory variety:** the accessories are chosen one per type, taking the types in shuffled order, until there are 3 or no type is left; if there are fewer than 3 types, the rest are taken from the types already used (for Romântico, whose accessories are all sunglasses, 3 different pairs of sunglasses). Two accessories of the same type are never chosen while another type still has a photo.
- **Looks of the secondary style:** 2 looks, never the same photos as the predominant ones, because they belong to a different style.
- **Not enough images:** a style with fewer images than the count gives all it has (for example Romântico gives 3 looks and 3 accessories from 9 looks and 5 accessories, and a style with 1 look gives 1). A style with 0 images in a kind gives an empty list for that kind.
- **No images at all** (Elegante, Dramático; the accessories of Criativo): the empty lists are returned and RF-04 shows nothing for them. The selection never throws because a style is missing from the manifest.
- The selection only reads the manifest and the attempt data; it opens no file and does not change anything.

**Experience**
- No screen. The effect is visible in the PDF: customer A (Tradicional first) and customer B (Tradicional first) see different looks, and a customer who asks for the PDF again sees the same photos as the first time.

### RF-04. Gallery Pages in the Diagnosis PDF

**Consumes**
- The selection of 3 looks and 3 accessories of the predominant style and 2 looks of the secondary style, with files and sizes (from RF-03)

**Capabilities**
- **Pages and order are unchanged:** the PDF keeps its 8 parts in the order of the PRD of RF-07 of the diagnosis (cover, predominant, secondary, numbers, pieces, combinations, guidance, closing). No page is added. The cover, the style pages and the "styles in numbers" page keep their current images.
- **Page 5 (pieces):** below the list of pieces, a row of the 3 looks of the predominant style. Each photo is 150 pt wide and 225 pt high (ratio 2:3), shown filling its box and cropped to fit, with 14 pt between photos, so the row is 478 pt wide inside the 483 pt of usable width (inferred).
- **Page 6 (combinations and accessories):** below the list of accessories, a row of the 3 accessories of the predominant style, each 150 pt wide and 190 pt high, with the same gap (inferred).
- **Page 7 (guidance):** below the guidance paragraph, a small title "Para se inspirar também: {secondary style}" (draft text for the owner's review, inferred) and a row of the 2 looks of the secondary style, each 150 pt wide and 225 pt high.
- **Old slots removed:** the side photo slots of the pieces and accessories lists (`<style>-pecas.jpg` and `<style>-acessorios.jpg`), which were never filled, are removed from the PDF; the result screen of the website is not changed.
- **Style without photos:** when a list is empty, its row is not drawn and the page is as it is today. A page never shows an empty frame.
- **Never a ninth page:** a row is placed so that the page does not overflow; the rows are kept together (the 3 photos are not split between pages). A test with the longest texts proves it.
- **Limits:** the PDF is at most 8 pages and 2 MB, as today. The worst case with the longest texts and the heaviest photos is at most 1.5 MB (inferred). The render keeps its 10 s time limit.
- **Photos are read as bytes at generation time**, as the cover images are today (a Windows path is read as a URL by the library).
- **Photo that cannot be read:** a file that is missing or unreadable at generation time is skipped, the row shows the photos that could be read, and a message without personal data (style and file name) is written to the log; the diagnosis is still generated and delivered (see Error Handling).
- The page colors and fonts do not change (Bebas Neue headings, Inter text, the site tokens); no new color or font is added.

**Experience**
- The customer opens the PDF. On the pieces page she reads the 4 pieces and, below them, sees 3 looks of her style. On the accessories page she sees 3 accessories of different kinds (for example a bag, a necklace and sunglasses). On the guidance page, below the text, she sees 2 looks of her secondary style under a short title.
- A customer whose predominant style has no photos yet sees the PDF exactly as before, with no empty space and no message about missing photos.
- A customer who asks for her PDF again, or whose PDF is sent again by e-mail, sees the same photos.

**Error Handling**
- One of the selected photos is missing from disk or unreadable: it is skipped, the row shows the others, the log records `style` and `file`, and the PDF is generated (a paid diagnosis never fails for a photo).
- All the photos of a row are unreadable: the row is not drawn, as for a style without photos.
- The PDF with the gallery is larger than the 2 MB bucket limit: it is generated again without the gallery rows, so the customer still receives a valid PDF, and an automation error "Gallery removed to fit the size limit." is recorded with the style and the size (inferred). The tests are meant to make this case never happen.
- The render exceeds the 10 s limit: the existing behavior stands (the failure counts as an attempt and is retried), and the next attempt renders without the gallery rows (inferred).
- The manifest has an entry whose file is not on disk (a deployment problem): the selection still returns it, RF-04 skips it as above, and the test of RF-01 fails in the build.

## 7. Out of Scope

**Product screens**
- The result screen of the website (it keeps its own images and its empty `pecas` and `acessorios` slots), the e-mail body, the registration, the questionnaire and the checkout.
- A gallery on the web result page or a "see more looks" screen.
- Captions, product names, prices or purchase links on the photos.

**Content and rules**
- New texts of the diagnosis, new styles, changes in scoring, in the 8 PDF parts or in the order of the pages.
- More than 8 pages, or a PDF larger than 2 MB.
- Choosing photos by the customer's height, body type, colors, season or any answer other than the two styles of the result.
- An admin screen to pick, hide or reorder photos: the owner controls the photos by adding or removing files and running the command.

**Images**
- Creating, editing, cropping by hand, retouching or watermarking photos.
- A minimum image size or an automatic quality check (the owner will review the quality; the constant exists but stays at 0).
- Photos for Elegante, Dramático and the accessories of Criativo (the owner sends them later; until then those styles have no gallery).
- Moving, renaming or recompressing the original images in `assets/pdf-images`, or changing the cover images and the look duels of the questionnaire.
- Storing the photos in a database or a bucket, or serving them from the browser.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Gallery Preparation Script and Manifest | 1 | None |
| RF-02 | Gallery Images in the Deployed Functions | 1 | RF-01 |
| RF-03 | Result-based Image Selection | 1 | RF-01 |
| RF-04 | Gallery Pages in the Diagnosis PDF | 1 | RF-01, RF-02, RF-03 |

All four features also depend on the existing diagnosis PDF (RF-07 of the diagnosis initiative, `lib/diagnostico/diagnosis-pdf.tsx`) and on the look duels of questionnaire version 2, which are already implemented and are not part of this PRD.

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.
- **Wave 1**: RF-01
- **Wave 2**: RF-02, RF-03
- **Wave 3**: RF-04

### Priority legend

- **1 = Essential:** the product does not work without it.
- **2 = Important:** adds significant value.
- **3 = Desirable:** incremental improvement.

### Dependency diagram

```mermaid
flowchart TB
    RF01["RF-01 Gallery Preparation Script and Manifest"] --> RF02["RF-02 Gallery Images in the Deployed Functions"]
    RF01 --> RF03["RF-03 Result-based Image Selection"]
    RF01 --> RF04["RF-04 Gallery Pages in the Diagnosis PDF"]
    RF02 --> RF04
    RF03 --> RF04
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Gallery Preparation Script and Manifest
- Given the images of `assets/pdf-images`, when the command runs, then every image in a `look`, `looks` or `acessorio` folder gets a light copy of at most 640 px wide in `assets/pdf-gallery/<style>/looks/` or `assets/pdf-gallery/<style>/accessories/`, never enlarged
- Given a folder that is neither a look nor an accessory folder, when the command runs, then its files are ignored and listed with the reason in the report
- Given `acessorio-bolsa-10.jpg`, `esportivo-acessorio-colar-1.jpg` and `oculos-LA LULAH.jpg`, when the command runs, then their accessory types are `bolsa`, `colar` and `oculos`
- Given the 6 cover images named in `PDF_IMAGE_FILES`, when the command runs, then none of them is in the manifest or in the gallery folder
- Given the images of the 4 styles that have them, when the command runs, then the manifest holds 42 looks and 43 accessories (before any filtering), each with style, kind, file name, width and height
- Given `PDF_GALLERY_MIN_WIDTH` is 0, when the command runs, then no image is skipped for its size (the owner's decision), and given the constant is 500, then the images narrower than 500 px are skipped and listed
- Given the command runs twice with the same files, when the second run ends, then the manifest file is byte-identical
- Given a corrupt image, when the command runs, then its name is printed, the other images are processed and the manifest is complete
- Given the manifest and the folder, when the unit test runs, then it fails if an entry has no file, a file has no entry, a size is wrong, or a cover image is listed
- Given the command ran, when the files of `assets/pdf-images` are compared with the commit before, then none was moved, renamed or changed

#### RF-02. Gallery Images in the Deployed Functions
- Given the tracing configuration, when the PDF function is built, then `assets/pdf-gallery/**/*` and the 6 cover images are included
- Given the tracing configuration, when the look duel route is built, then it includes only the 6 cover images and no gallery file
- Given a route that reads the gallery folder and is not covered by the configuration, when the test runs, then it fails
- Given a production build, when a PDF is generated for a style with images, then the gallery photos are found at run time

#### RF-03. Result-based Image Selection
- Given a predominant style Esportivo Natural and a secondary style Tradicional, when the selection runs, then it returns 3 looks and 3 accessories of Esportivo Natural, 3 different accessory types among them, and 2 looks of Tradicional
- Given the same attempt identifier, when the selection runs 100 times, or with the manifest in another order, then the result is identical
- Given 100 different attempt identifiers with the same styles, when the selection runs, then at least 20 different sets of 3 looks of Esportivo Natural appear
- Given a predominant style Romântico, whose accessories are all sunglasses, when the selection runs, then it returns 3 different pairs of sunglasses (5 exist) and 3 looks
- Given a style with fewer images than the count, when the selection runs, then it returns all the images it has and does not repeat one
- Given a predominant style Elegante (no images) and a secondary style Tradicional, when the selection runs, then the predominant lists are empty, the secondary list has 2 looks and nothing throws
- Given a style missing from the manifest, when the selection runs, then it returns empty lists for it

#### RF-04. Gallery Pages in the Diagnosis PDF
- Given a diagnosis with predominant Tradicional and secondary Romântico, when the PDF is generated, then page 5 shows 3 looks below the pieces, page 6 shows 3 accessories below the accessories list, and page 7 shows the title "Para se inspirar também: Romântico" and 2 looks, and the PDF has exactly 8 pages
- Given the longest texts of the diagnosis content and the 3 + 3 + 2 heaviest photos, when the PDF is generated, then it has exactly 8 pages, is at most 1.5 MB and renders within 10 s
- Given a diagnosis with predominant Elegante and secondary Dramático, when the PDF is generated, then it is identical to the PDF before this change (no rows, no empty frames)
- Given a diagnosis with predominant Criativo (no accessories), when the PDF is generated, then pages 5 and 7 show their photos and page 6 shows no accessory row
- Given the same attempt, when the PDF is generated twice, then both PDFs show the same photos
- Given one selected photo is missing from disk, when the PDF is generated, then it is skipped, the log has the style and file and no personal data, and the PDF is delivered
- Given all photos of a row are unreadable, when the PDF is generated, then the row is not drawn and the PDF is delivered
- Given a PDF with the gallery that exceeds 2 MB, when it is stored, then a version without the gallery rows is generated and delivered, and an automation error is recorded
- Given the PDF text, when it is read, then the headings, fonts and colors are the ones of the site and the cover, style pages and numbers page are unchanged
- Given the integration test of the PDF generation, when it runs with questionnaire versions 1 and 2, then it passes and the stored PDF has at most 8 pages and 2 MB

### Cross-feature integration
- Given the light copies provided by RF-01, when RF-02 builds the deployed PDF function, then every file listed in the manifest of RF-01 is included in that function
- Given the manifest provided by RF-01, when RF-03 runs the selection for a style, then every selected image exists in the manifest and has the style, kind and accessory type the manifest declares
- Given the selection provided by RF-03, when RF-04 generates the PDF, then the photos shown are exactly the selected ones, in the selected order, and the same attempt shows the same photos in the stored PDF and in the PDF sent again by e-mail
