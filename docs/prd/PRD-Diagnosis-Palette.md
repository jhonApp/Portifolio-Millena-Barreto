# Descubra Seu Estilo — Diagnosis Palette Aligned with the Site

## 1. Executive Summary

This PRD changes the colors of the paid diagnosis "Descubra seu estilo" so that it looks like the Millena Barreto website. Today the diagnosis uses a lilac accent (#937dad), a navy (#10151f) and cool grays (#475467, #f4f4f6, #e5e7eb). The site, as shown in a screenshot the owner supplied, uses a magenta pink for actions (#cc0f84), a plum for dark areas (a gradient from #71184f to #200b18), a deep purple ink for text (#1c132c), a soft gray-purple for secondary text (#6f677e) and two soft backgrounds (#f3f1f6 and #f3dbef). A customer who comes from the site to the quiz, and later opens the PDF or the e-mail, sees two different brands.

The change covers every place the customer sees the diagnosis: the web screens (registration, quiz, checkout, result, privacy and deletion pages), the PDF and the two e-mails (the diagnosis e-mail and the data-deletion e-mail). The colors come from one single file, which feeds the Tailwind theme, the PDF and the e-mails, so no list of colors is written by hand in three places. The values were measured from pixels of the screenshot. Text and background pairs keep at least the contrast the web accessibility guidelines ask for: the pink of the screenshot's menu button (#ee169b, contrast 4.02 with white) is used only for decoration, never behind small text. The fonts, the photos, the PDF cover images, the texts, the price and the rest of the site do not change.

## 2. Problem and Opportunity

### The Problem

**The diagnosis does not look like the site it comes from**
- The main button is a lilac (#937dad) on the diagnosis and a magenta pink (#cc0f84) on the site.
- Dark areas are navy (#10151f) on the diagnosis and plum (#71184f to #200b18) on the site.
- Text is navy and cool gray on the diagnosis and a purple ink (#1c132c) and a soft gray-purple (#6f677e) on the site.
- The owner noticed it and asked for the diagnosis to follow the palette of the site.

**The PDF and the e-mails break the brand the customer keeps**
- The PDF cover is navy and its highlights are lilac; the customer saves this file and shares it.
- Both e-mails have a navy header bar and a lilac button, so the first contact after payment does not match the site.
- The PDF and the e-mails hold their own hand-written color values (about 5 in the PDF, about 6 in each e-mail), separate from the web theme.

**The lilac button is hard to read**
- White text on the lilac button has a contrast of 3.63, below the 4.5 asked for small text. The pink button has 5.29.
- Several small texts use the lilac accent on white, with the same low contrast.

**The rules of the project block the change today**
- The project rule says the diagnosis reuses the site tokens and adds no color, and a test (`design-tokens.test.ts`) fails on any new hex value in the diagnosis files. The rule must be changed on purpose, in the same work, or the next agent will undo it.

### The Opportunity

Every color the diagnosis uses is already named by a role (primary text, secondary text, accent, dark background, border). Replacing the values behind those roles, from one file, changes the whole diagnosis at once and gives a test a place to check that no old color remains. A diagnosis in the colors of the site, readable at 4.5 or more, strengthens the link between the site, the quiz, the PDF and the e-mail the customer receives.

## 3. Target Audience

### Primary Users

**Customer who goes through the quiz and the result on her phone**
- Brazilian woman who arrives from the site or from a link and answers 15 questions on a smartphone (inferred).
- Expects the quiz to feel like part of the same brand as the site she just left.
- Needs buttons and texts she can read in daylight on a small screen.

**Customer who keeps the PDF and the e-mail**
- Opens the diagnosis e-mail and the PDF on a phone or computer, and may save or share them.
- Judges the care of the work by how the PDF and the e-mail look.

**Millena Barreto (consultant and administrator)**
- Owns the site palette and asked for the change.
- Wants the diagnosis to look like her site without a redesign, and without touching the pages of the site itself.

### Behavioral Profile

- All of them recognize the brand by color first: pink for actions and plum for dark areas.
- None should find a text that is hard to read or a page that changed in layout.

## 4. Objectives

### Product Objectives

1. **Replace** the lilac and navy palette of the diagnosis by the palette of the site in every web screen, the PDF and both e-mails.
2. **Centralize** the colors: one file holds every color value and feeds the theme, the PDF and the e-mails.
3. **Protect** readability: every text and background pair of the diagnosis keeps the contrast the guidelines ask for.
4. **Isolate** the change: the colors of the rest of the site, the fonts, the photos and the layouts do not change.
5. **Lock** the rule: a test fails when an old color, an old color class or a hand-written hex returns to the diagnosis.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Replace | 0 occurrences of the old values (#937dad, #10151f, #475467, #f4f4f6, #e5e7eb, #e4e0ea, #d0d5dd, #667085) in the diagnosis source files, in the drawing instructions of a generated PDF and in the HTML of both e-mails | Automated test over the files, a rendered PDF and both rendered e-mails |
| 2. Centralize | 1 file defines every hex value of the diagnosis; 0 hex values written in any other diagnosis file | Automated test that scans the diagnosis folders (web, PDF, e-mails, the diagnosis classes of the global stylesheet) |
| 3. Protect | 100% of the declared text and background pairs reach 4.5:1 (3:1 for large text and for the borders of controls) | Automated test that computes the contrast of every pair declared in the single file |
| 4. Isolate | The values of the site tokens `primary`, `secondary` and `accent` stay as they are; the PDF has the same number of pages and the e-mails the same text as before for the same inputs | The existing token test kept, plus automated comparison of page count and e-mail text with the previous values |
| 5. Lock | The new test fails on a reproduction that puts back `#937dad`, `bg-accent` or a hand-written `#fff` in a diagnosis file | Run the test against each of the three reproductions and show it failing |

## 5. User Stories

### RF-01. Single Source of Colors and Theme Tokens
- As the system, I want one file to define every color of the diagnosis so that the web, the PDF and the e-mails never disagree
- As a developer, I want the Tailwind theme to expose the new colors under new names so that the diagnosis uses them and the rest of the site keeps its own
- As the system, I want every text and background pair declared with its contrast so that a test proves the readability
- As the owner, I want a test to fail when an old color or a hand-written hex returns so that the palette does not drift back

### RF-02. Palette on the Web Screens
- As a customer, I want the buttons of the registration, quiz and checkout to be the pink of the site so that I recognize the brand
- As a customer, I want the text, the borders, the progress marks and the form fields to follow the site palette and stay readable so that I can use them on a phone
- As a customer, I want the consultancy block at the end of the result to use the plum gradient of the site so that it matches the site's dark cards
- As a customer, I want error messages to stay red so that a problem is never confused with a normal message

### RF-03. Palette in the PDF
- As a customer, I want the PDF cover to be the plum of the site so that the file I keep looks like the brand
- As a customer, I want the highlights, the progress bars and the texts of the PDF in the site palette so that every page matches the cover
- As a customer, I want the PDF to keep the same pages and photos so that only the colors change

### RF-04. Palette in the E-mails
- As a customer, I want the header bar and the button of the diagnosis e-mail in the site palette so that the first e-mail after payment matches the site
- As a customer who asks to erase her data, I want the deletion e-mails in the same palette so that every message from the product looks the same
- As a customer, I want the e-mails to keep the same texts and links so that only the colors change

## 6. Functionalities

### RF-01. Single Source of Colors and Theme Tokens

#### Provides
- The palette of the diagnosis: for each role, its name and its color value; the plum gradient (start, middle and end colors and its angle); and the list of text and background pairs the diagnosis uses, each with its minimum contrast (used by RF-02, RF-03 and RF-04).

#### Capabilities
- One file, `lib/diagnostico/palette.js` (inferred), written so that the Tailwind configuration, which is a plain Node file, and the TypeScript code of the PDF and of the e-mails can both read it. It is the only file of the diagnosis that holds hex values.
- Roles and values (the values are measured from the owner's screenshot; the role names are inferred):
  - `action` #cc0f84: buttons, links and small accent texts on white and on #f3f1f6.
  - `action-hover` (inferred): a darker shade of `action` for the hover state, chosen in the spec so that white text on it keeps at least 5.29:1.
  - `decoration` #ee169b: marks that carry no text (lines, dots, icons, progress ends). Never a background of small text (contrast 4.02 with white).
  - `ink` #1c132c: titles and main text (contrast 17.81 on white).
  - `muted` #6f677e: secondary text, placeholders and the border of form fields (contrast 5.36 on white and 4.78 on #f3f1f6).
  - `plum` #4c1236 (the middle of the site's dark card): flat dark background (contrast of white on it 14.51).
  - `plum-gradient`: from #71184f to #200b18 at 135 degrees with #4c1236 in the middle (inferred), for the web only (contrast of white on #71184f 10.79).
  - `soft` #f3f1f6: page and bar backgrounds, tracks and skeleton areas.
  - `blush` #f3dbef: soft borders, separators and highlighted areas. Text in `action` on `blush` has 4.08:1, so it is allowed only for large text and never for small text. Small text on a dark background uses white or `blush`.
  - `error`: the red already used for errors (red-600 text, red-50 background and red-600 border), unchanged.
- The Tailwind theme receives the new roles under new color names, read from the file, and a background-image token for the gradient. The existing `primary`, `secondary` and `accent` tokens, which the rest of the site uses, are not changed in any way.
- A list of text and background pairs lives next to the colors, one entry per pair the diagnosis uses (for example `ink` on white, `muted` on `soft`, white on `plum`), each with its minimum ratio: 4.5 for normal text, 3 for large text (24 px, or 18.66 px bold) and for the border of a control.
- `tests/unit/diagnostico/design-tokens.test.ts` changes in the same work: it keeps the tests of the fonts and of the three site tokens, and replaces "diagnosis files define no new hex color" by tests that (a) require the Tailwind theme to expose the roles with the values of the file, (b) fail on any hex value in a diagnosis file other than the single file, (c) fail on any of the 8 old values anywhere in the diagnosis files, (d) fail on the old color classes (`text-primary`, `text-secondary`, `text-accent`, `bg-accent`, `bg-primary`, `border-accent`, `ring-accent`, `ring-primary`) in the diagnosis components and pages, and (e) compute the contrast of every declared pair.
- The rule "site design tokens reused, no new fonts or colors" of the project `CLAUDE.md` and its row in the enforcement table are rewritten: fonts stay, colors come from the single file, and the old site tokens must not be used by the diagnosis.
- Does not change any screen, PDF or e-mail by itself.

#### Experience
- No customer sees this feature directly. For a developer, choosing a color for the diagnosis means choosing a role by name; a wrong value or a forgotten old color fails the unit tests with a message that names the file and the role to use.

### RF-02. Palette on the Web Screens

#### Consumes
- From RF-01: the roles, the plum gradient and the list of contrast pairs of the palette, as theme color names and a gradient token.

#### Capabilities
- Applies to every diagnosis screen: registration, quiz (questions, duels, chapter badge screens, look progress bar, navigation bar, loading line), checkout, result, privacy policy and data-deletion pages.
- Role mapping of the current classes (inferred), in the 23 files that use `text-primary`, the 18 that use `text-secondary`, and the others:
  - `text-primary` becomes `ink`; `text-secondary` becomes `muted`.
  - `bg-accent` and `btn-accent` (10 files) become `action`, with `action-hover` on hover and white text (5.29:1 or more).
  - `text-accent` (9 files) becomes `action` on white or on `soft`; where it sits on `blush` it is only used for large text.
  - `border-accent` (4 files) and `ring-accent` (2 files) become `action`. The focus ring of every control uses `action` and stays visible (3:1 or more).
  - `ring-primary` of the current step in the look progress bar becomes `plum` (inferred).
  - `bg-neutral-200` (5 files, tracks and loading areas) becomes `soft`; `border-neutral-300` (6 files) and `border-neutral-200` (2 files) become `blush`.
  - The form fields of the global stylesheet (`.input`, `.textarea`) move their border from #d0d5dd to `muted` and their placeholder from #667085 to `muted`, so the border of a control keeps 3:1 against white (inferred). Their focus border becomes `action`.
  - `bg-white` and `text-white` stay.
- The consultancy block at the end of the result, today `bg-primary` with white text, uses the plum gradient with white text (10.79:1 at its lightest end). It is the only dark area of the web screens (inferred); no other screen gets a gradient.
- Errors keep red: `text-red-600`, `bg-red-50` and `border-red-600` (9, 5 and 4 files) are not changed.
- The dashed or filled marks that carry no text (progress end dots, separators) may use `decoration`, never behind text.
- Heading and body fonts, the sizes, the spacing, the layout, the 640 px reading width, the fixed navigation bar and the photos do not change.
- Uses only the role names of the theme: no hex value and no old class in any diagnosis component or page.

#### Experience
- On a phone (360 px) the quiz, the checkout and the result look like the site: pink buttons with white text, deep purple titles, soft gray-purple secondary text and soft backgrounds.
- At the end of the result, the consultancy block is a plum gradient card, like the dark card of the site.
- The error messages are red as before. Nothing moves, grows or scrolls sideways because of the change.

### RF-03. Palette in the PDF

#### Consumes
- From RF-01: the roles and values of the palette, as constants the PDF reads (the plum is flat in the PDF).

#### Capabilities
- The color constant of the PDF (`PDF_COLORS` in `lib/diagnostico/diagnosis-pdf.tsx`) is removed and the PDF reads the single file.
- Mapping (inferred): the cover page background (navy today) becomes `plum` with white title text; kicker and highlight text on white pages becomes `action` and on the plum cover becomes `blush`; page text becomes `muted` and titles `ink`; the progress bar track (#e5e7eb) becomes `soft` and its fill becomes `action`; separators become `blush`.
- No gradient: the PDF uses flat colors only.
- Every text and background pair of the PDF is one of the declared pairs, with the contrast of RF-01.
- The style cover images and the gallery photos keep their own colors. Fonts (Bebas Neue and Inter), sizes, margins, page order, page count (9 pages with the full gallery, 8 without) and the photo layout do not change.
- A PDF already generated and stored is not regenerated; the new colors apply to diagnoses generated after the change (inferred).

#### Experience
- The customer opens a PDF with a plum cover, pink highlights and purple ink text, the same brand as the site and the e-mail.
- Pages and photos are where they were before.

### RF-04. Palette in the E-mails

#### Consumes
- From RF-01: the roles and values of the palette, as constants the e-mail templates read (flat colors only).

#### Capabilities
- Applies to the diagnosis e-mail (`lib/diagnostico/diagnosis-email.ts`) and to both data-deletion e-mails, the request and the completion, built by `lib/diagnostico/deletion-email.ts`.
- Mapping (inferred): the header bar (navy today) becomes `plum` with white text; the button becomes `action` with white bold text (5.29:1); links and the small kicker texts (#937dad today) become `action`; main text becomes `ink` and body text `muted`; the outer background and the footer (#f4f4f6) become `soft`; the card border (#e4e0ea) becomes `blush`.
- All colors stay as inline styles with flat values, so they show in the common e-mail clients; no gradient and no external style sheet.
- The test-mode marking, the subject lines, the texts, the plain-text version, the links and the footer content do not change.
- E-mails already sent are not changed.

#### Experience
- The customer receives an e-mail with a plum header, a pink button and purple ink text, the same brand as the site and the PDF.
- The texts and the link are exactly as before, and the button is readable (white on #cc0f84).

## 7. Out of Scope

**The rest of the site**
- Changing the pages, the menu, the fonts or the colors of the Millena Barreto website itself, and the Tailwind tokens `primary`, `secondary` and `accent` it uses.
- Copying the layout of the site screenshot (menu, cards, price block): only the colors are taken from it.

**Content and assets**
- The gallery photos, the PDF style cover images and any other image.
- The texts of the diagnosis, the consent and privacy texts, the price, the subject lines of the e-mails and the plain-text versions.
- New fonts or a change of the heading and body fonts.

**Behavior**
- A dark mode, a color switch, a theme chosen by the customer.
- Regenerating or replacing PDFs and e-mails that were already stored or sent.
- New screens, new components or any change of layout, spacing or size.
- The error color: the red of the error messages does not change.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Single Source of Colors and Theme Tokens | 1 | None |
| RF-02 | Palette on the Web Screens | 1 | RF-01 |
| RF-03 | Palette in the PDF | 2 | RF-01 |
| RF-04 | Palette in the E-mails | 2 | RF-01 |

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.
- **Wave 1**: RF-01
- **Wave 2**: RF-02, RF-03, RF-04

### Priority legend
- **1 = Essential:** the product does not work without it.
- **2 = Important:** adds significant value.
- **3 = Desirable:** incremental improvement.

### Dependency diagram

```mermaid
flowchart TB
    RF01["RF-01 Single source and tokens"] --> RF02["RF-02 Web screens"]
    RF01 --> RF03["RF-03 PDF"]
    RF01 --> RF04["RF-04 E-mails"]
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Single Source of Colors and Theme Tokens
- Given the single file, when the Tailwind theme is loaded, then it exposes the roles `action`, `action-hover`, `decoration`, `ink`, `muted`, `plum`, `soft` and `blush` with the values of the file and a gradient token from #71184f through #4c1236 to #200b18
- Given the Tailwind theme, when the site tokens are read, then `primary` is #10151f, `secondary` is #475467 and `accent` is #937dad, as before
- Given the diagnosis folders (components, pages, PDF, e-mails and the diagnosis classes of the global stylesheet), when the test scans them, then no hex value appears outside the single file
- Given a reproduction that writes `#937dad` in a diagnosis component, when the test runs, then it fails naming the file; the same for `bg-accent` and for a hand-written `#fff`
- Given the declared pairs, when the test computes their contrast, then every normal-text pair is 4.5:1 or more, every large-text pair and control border is 3:1 or more, and `action` on `blush` is not declared for normal text
- Given the project `CLAUDE.md`, when it is read, then the color rule and its enforcement row describe the single file and the forbidden old tokens, and the fonts rule is unchanged

#### RF-02. Palette on the Web Screens
- Given the registration, quiz and checkout screens, when they render, then every primary button has the `action` background with white text and the `action-hover` color on hover
- Given a text, a border or a control in a diagnosis screen, when it renders, then it uses a role of the palette and none of the old color classes or hex values
- Given a form field, when it renders, then its border is `muted`, its placeholder is `muted` and its focus border is `action`
- Given the result screen, when the consultancy block renders, then it uses the plum gradient with white text and no other diagnosis block uses a gradient
- Given an error message, when it renders, then it is red as before
- Given a 360 px screen, when the quiz, the checkout and the result render, then nothing scrolls sideways and the sizes and positions of the elements are the same as before the change
- Given the pages of the site outside the diagnosis, when they render, then their colors are the same as before the change

#### RF-03. Palette in the PDF
- Given a generated PDF, when its drawing instructions are read, then the cover page background is #4c1236 and none of the 8 old values appears
- Given a generated PDF, when its text colors are read, then titles are #1c132c, body text is #6f677e, highlights on white pages are #cc0f84 and highlights on the cover are #f3dbef
- Given the same inputs as before the change, when the PDF is rendered, then it has the same number of pages (9 with the full gallery, 8 without) and the same photos in the same order
- Given the heaviest combination of styles, when the PDF is rendered, then its size is still 5 MB or less
- Given a PDF generated before the change, when the customer opens it, then it is unchanged

#### RF-04. Palette in the E-mails
- Given the diagnosis e-mail, when its HTML is read, then the header bar is #4c1236, the button is #cc0f84 with white text, body text is #6f677e, titles are #1c132c, the page background is #f3f1f6 and none of the 8 old values appears
- Given the deletion request e-mail and the deletion completion e-mail, when their HTML is read, then they use the same roles and none of the 8 old values appears
- Given the same inputs as before the change, when the e-mails are rendered, then the subject, the plain-text version, the links and the texts are the same
- Given any of the e-mails, when its HTML is read, then every color is an inline flat value and there is no gradient or external style sheet

### Cross-feature integration
- Given the palette file of RF-01, when the web screens (RF-02) render in a real browser at 360 px, then the buttons, texts and the consultancy gradient show the values of the file, read from the browser's computed styles
- Given the palette file of RF-01, when a color value in it is changed in a test copy, then the PDF (RF-03) and both e-mails (RF-04) show the new value, and the Tailwind theme (RF-02) too
- Given the palette file of RF-01, when the PDF (RF-03) is rendered, then every color in its drawing instructions is one of the roles of the file
- Given the palette file of RF-01, when the diagnosis e-mail and the deletion e-mails (RF-04) are rendered, then every color in their HTML is one of the roles of the file
