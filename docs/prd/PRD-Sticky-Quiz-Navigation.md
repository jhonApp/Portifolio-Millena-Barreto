# Descubra Seu Estilo — Sticky Navigation Bar for the Questionnaire

## 1. Executive Summary

This PRD fixes the "Anterior" and "Próxima" buttons of the questionnaire of Descubra Seu Estilo, the style diagnosis published under `/diagnostico-estilo` of the Millena Barreto portfolio, to the bottom of the screen. Today the two buttons sit at the end of the page content, below the alternatives and the status area. On a phone, a question with four or five alternatives, or a look duel, pushes them below the visible area, so the customer scrolls after every answer just to move on.

The change is a layout change only. The bar holds both buttons ("Anterior" on the left, "Próxima" or "Concluir" on the right) and stays at the bottom of the visible screen on every screen size, phone and desktop alike. The buttons keep every behavior they have today, on both questionnaire versions: disabled states, the "Salvando…" state of version 2, the first question without "Anterior", the duel questions, the multi-select questions and the retry and error messages. The price, the questions, the scoring and the diagnosis texts do not change.

Success is measured by one rule: on a 360 px by 640 px phone, the forward button is visible without scrolling on all 15 questions of both versions, and no alternative is ever hidden behind the bar.

## 2. Problem and Opportunity

### The Problem

**The forward button leaves the screen on long questions**
- The buttons are placed after the alternatives, the hint text and the status area, so their position depends on how tall the question is.
- On a 360 px by 640 px phone (inferred), a question with 5 alternatives of 56 px each already pushes them below the fold; look duels with two images do the same.
- The customer must scroll down to reach "Próxima" after every answer, 15 times in one attempt.

**Scrolling after each answer breaks the rhythm of the quiz**
- A customer who answered with one thumb has to change the gesture from tap to scroll and back, on every step.
- A customer who does not notice that the button is below the fold may think the quiz is stuck and leave before the checkout (inferred).

**"Anterior" and "Próxima" move from one question to the next**
- Because the buttons follow the content, they jump up and down between questions, so the customer cannot tap in the same place twice (inferred).

### The Opportunity

A bar fixed at the bottom puts the next action in the same place on all 15 questions, within reach of the thumb. The site already uses this pattern on the result page (a fixed bar with the PDF download button on small screens), so the design language and the technique are known. Applying it to every screen size keeps one behavior to build and to test.

## 3. Target Audience

### Primary Users

**Customer answering on her phone**
- Brazilian woman who reaches the quiz from Millena's Instagram on a smartphone, Android or iPhone (inferred).
- Answers with one hand and wants the next action always in the same place.
- Uses the browser of the phone or an in-app browser (Instagram, WhatsApp), whose visible height changes when the address bar hides (inferred).

**Customer answering on a notebook or desktop**
- Has a tall window where the buttons are already visible in most questions (inferred).
- Expects the quiz to look the same as on the phone, only wider.

**Customer using a screen reader or the keyboard**
- Needs the focus order to stay logical: question, alternatives, then "Anterior" and "Próxima".
- Must be able to reach every alternative and every button with the keyboard, with nothing covered by the bar.

### Behavioral Profile

- All three profiles go through the 15 steps in one sitting and expect each step to take a few seconds.
- None of them should see any change in the questions, the texts or the scoring.
- All value the editorial visual identity of the Millena Barreto website.

## 4. Objectives

### Product Objectives

1. **Keep** the forward button visible on every question of the questionnaire, without scrolling.
2. **Hold** "Anterior" and "Próxima" or "Concluir" together in one bar at the bottom of the screen, on all screen sizes.
3. **Protect** the content: no alternative, hint or message may be hidden behind the bar.
4. **Preserve** every current behavior of both buttons on both questionnaire versions.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Keep | 15 of 15 questions show the forward button fully inside the visible screen with the page scrolled to the top | Browser test at 360 px by 640 px, on questionnaire version 1 and version 2 |
| 2. Hold | 100% of questions show the bar with its bottom edge on the bottom edge of the visible screen, and 0 px of vertical movement of the bar between two questions | Browser test at 360 px by 640 px and at 1280 px by 800 px |
| 3. Protect | The last alternative of every question can be scrolled fully above the bar, with at least 16 px (inferred) between it and the bar | Browser test at 360 px by 640 px, scrolled to the end of the page |
| 4. Preserve | 0 failures in the existing questionnaire tests, and the same enabled and disabled states for the buttons as before in 100% of the checked states | Existing unit and integration tests, plus a browser test of the saving, retry and failure states |

## 5. User Stories

### RF-01. Fixed Navigation Bar
- As a customer on a phone, I want "Próxima" always visible at the bottom of the screen so that I do not need to scroll after each answer
- As a customer, I want "Anterior" next to "Próxima" in the same bar so that I can correct an answer without scrolling
- As a customer on the first question, I want to see only "Próxima" so that I am not offered a step that does not exist
- As a customer, I want the buttons to stay in the same place on every question so that I can tap without looking
- As a customer on a notebook, I want the same bar so that the quiz looks the same as on the phone

### RF-02. Clear Space and Accessibility of the Bar
- As a customer, I want to be able to scroll the last alternative fully above the bar so that no answer is hidden
- As a customer on an iPhone, I want the bar to stay above the home indicator so that the buttons are not cut off or hard to tap
- As a customer using the keyboard or a screen reader, I want the focus order to stay logical so that I reach the alternatives before the buttons
- As a customer who opens the on-screen keyboard or whose browser bar hides, I want the bar to follow the visible screen so that it is never off screen

## 6. Functionalities

### RF-01. Fixed Navigation Bar

**Provides**
- The bar area with its height and its bottom clearance, which the questionnaire content must leave free (used by RF-02)

**Capabilities**
- Applies to the question screens of both questionnaire versions: questions with one choice, questions with a first and a second choice, and look duels. It does not apply to the chapter badge screen, the question transition line, the saving hand-off screens or the registration, completion, checkout and result pages, which have no "Anterior" and "Próxima" pair.
- The bar holds "Anterior" on the left and "Próxima" (or "Concluir" on step 15) on the right, as the two buttons are laid out today. On the first question there is no "Anterior" and "Próxima" stays on the right, as today.
- The bar is fixed to the bottom of the visible screen: its bottom edge is the bottom edge of the viewport, and it spans the full width of the screen with a white background and a 1 px top border in the neutral color already used by the result page bar (`border-neutral-200`). The buttons inside it are limited to the same 640 px content width as the questionnaire.
- The same behavior applies to every screen size: phone (360 px wide and up), tablet and desktop. There is no breakpoint where the buttons go back to the end of the content.
- The bar is 81 px tall (inferred): 16 px of padding above and below the 48 px buttons (the buttons keep the current `btn` size), plus a 1 px top border.
- The buttons keep every current behavior: "Próxima" disabled until the question is answered (and while a save is in flight), the "Salvando…" spinner and the fixed width of the version 2 forward button, "Anterior" disabled during a transition, the retry and failure handling and the plain "Próxima" button of version 1.
- The messages that appear today above the buttons stay in the page content, above the bar: "Tentando de novo…", "Sem conexão…" with its "Tentar novamente" button, and the rejection message. They are not moved into the bar (inferred), so the bar keeps one height.
- The bar uses only the existing design tokens: no new fonts, no new colors.
- The bar is not part of the animated question block, so the 300 ms slide between questions does not move it.
- The bar is only on screen while a question is shown. When the chapter badge screen, the transition line or the hand-off screen appears, the bar is removed, and it comes back with the next question (inferred).

**Experience**
- The customer opens a question: the alternatives are in the page and the bar is at the bottom with "Próxima" disabled (and "Anterior" if it is not the first question).
- The customer taps an alternative, "Próxima" becomes enabled in the bar (or shows "Salvando…" on version 2 until the answer is saved), and the customer taps it without scrolling.
- When the next question slides in, the bar has not moved: the customer can tap "Próxima" again in the same place.
- On a long question the page scrolls under the bar, and the bar stays in place.

### RF-02. Clear Space and Accessibility of the Bar

**Consumes**
- The bar area with its height and its bottom clearance (from RF-01)

**Capabilities**
- The page content of the question screens leaves free a space at the bottom equal to the bar height plus 16 px (inferred), so the last alternative, the hint text and the status messages can be scrolled fully above the bar.
- On an iPhone (and any phone with a home indicator), the bar adds the bottom safe area of the device to its own padding, so the buttons stay above the home indicator. The space left free by the content grows by the same amount.
- The bar follows the visible screen height: when the browser address bar hides or shows, or the on-screen keyboard opens, the bar stays at the bottom of the visible area and does not cover a focused field. The questionnaire has no text field today, so this concerns the browser bar only (inferred).
- The focus order stays: the question title, the alternatives, "Anterior", "Próxima". The bar comes after the alternatives in the page order, even though it is shown at the bottom (inferred).
- When a question appears, the focus still goes to the question title, as today, and the page is scrolled so the title is visible, not hidden behind the bar.
- The bar has a name for screen readers (inferred: `aria-label="Navegação do questionário"`) and keeps the existing `aria-live` area for the saving and error messages in the page content.
- The buttons keep a touch target of at least 48 px by 48 px and a visible focus ring, as today.
- With "reduce motion" on, nothing in the bar moves: it has no animation of its own in any state.

**Experience**
- On a phone, the customer scrolls the page to the end: the last alternative stops 16 px above the bar and is fully visible.
- On an iPhone with a home indicator, the buttons are higher than the indicator and not cut off.
- A keyboard user presses Tab from the last alternative and reaches "Anterior" and then "Próxima" in the bar, and the focus ring is fully visible.

## 7. Out of Scope

**Where it does not apply**
- The registration form, the completion page, the Pix checkout, the result page (which already has its own fixed bar) and the chapter badge screen.
- Any other button of the quiz, such as "Tentar novamente", "Concluir" on other pages, or the buttons of the look duel images.

**Behavior**
- Changing what "Anterior" and "Próxima" do, their texts, their order or their enabled and disabled rules.
- Hiding the bar while scrolling or any other movement of the bar.
- A progress indicator, a step counter or a price inside the bar.
- Swipe gestures to go to the next or the previous question.

**Product**
- New questions, new texts, changes in scoring or in the questionnaire versions.
- New fonts or colors; changes to the site header, footer or privacy link.
- An option for the customer to turn the bar off.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Fixed Navigation Bar | 1 | None |
| RF-02 | Clear Space and Accessibility of the Bar | 1 | RF-01 |

Both features also depend on the existing questionnaire (versions 1 and 2, the forward button of version 2, the look duels), which is already implemented and is not part of this PRD.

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
    RF01["RF-01 Fixed Navigation Bar"] --> RF02["RF-02 Clear Space and Accessibility of the Bar"]
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Fixed Navigation Bar
- Given any of the 15 questions of version 1 or version 2 on a 360 px by 640 px screen, when the question opens with the page scrolled to the top, then "Próxima" (or "Concluir" on step 15) is fully inside the visible screen
- Given a question taller than the screen, when the customer scrolls the page, then the bar stays with its bottom edge on the bottom edge of the visible screen
- Given the customer moves from question 2 to question 3, when the next question has slid in, then the bar is at the same position as before and "Próxima" can be tapped in the same place
- Given the first question, when it opens, then the bar shows only "Próxima", on the right, and no "Anterior"
- Given any question after the first, when it opens, then the bar shows "Anterior" on the left and "Próxima" on the right
- Given a screen width of 1280 px, when a question opens, then the bar is fixed at the bottom of the screen as on the phone, with its buttons inside the 640 px content width
- Given version 2, when the customer taps an alternative, then "Próxima" in the bar shows "Salvando…" with its spinner and the same width until the answer is saved, then goes back to "Próxima" enabled
- Given the first request to save fails, when the retries run, then the message "Tentando de novo…" is shown in the page above the bar, and when all retries fail the message and the "Tentar novamente" button are shown in the page, not in the bar
- Given a look duel on a 360 px by 640 px screen, when the question opens, then both look images can be reached by scrolling and the bar stays visible
- Given the chapter badge screen, the transition line or the hand-off screen, when it is shown, then the bar is not on screen, and it is back when the next question opens

#### RF-02. Clear Space and Accessibility of the Bar
- Given a question with 5 alternatives on a 360 px by 640 px screen, when the page is scrolled to the end, then the last alternative and the hint text are fully above the bar, with at least 16 px between the last element and the bar
- Given an iPhone with a bottom safe area, when a question is shown, then the buttons are above the home indicator and the bar background reaches the bottom edge of the screen
- Given a keyboard user on the last alternative, when pressing Tab, then the focus goes to "Anterior" and then to "Próxima", and each focus ring is fully visible, not covered by the bar
- Given a new question opens, when the focus moves to the question title, then the title is visible on the screen and not behind the bar
- Given a screen reader, when the bar is read, then it is announced as the questionnaire navigation, and the saving and error messages are still announced once from the page content
- Given the browser address bar hides or shows on a phone, when the visible height changes, then the bar stays at the bottom of the visible area
- Given "reduce motion" is on, when the bar is shown or a question changes, then the bar has no animation

### Cross-feature integration
- Given the bar area (height and bottom clearance) provided by RF-01, when RF-02 reserves the free space at the bottom of the page, then the space is the bar height plus 16 px and the last alternative is never hidden behind the bar of RF-01
