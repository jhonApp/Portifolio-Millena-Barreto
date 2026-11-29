# Descubra Seu Estilo — Tester Access Link

## 1. Executive Summary

This PRD adds a private test access to Descubra Seu Estilo, the style diagnosis published under `/diagnostico-estilo` of the Millena Barreto portfolio. Today the only way to see the whole product in production is to pay the R$ 9,90 Pix, and the payment simulation that exists for development is switched off in production on purpose. Millena, who owns the product, therefore cannot review the real quiz, the real diagnosis, the real PDF and the real e-mail before customers do, unless she pays for her own tests.

The change gives Millena a secret link that opens the normal registration. When the link carries the right secret and the e-mail she types is on a short list kept only on the server, the attempt is marked as a test: after the 15 questions the Pix is skipped, the order is approved without any payment, and the real generation and the real e-mail with the PDF run as for a customer. Any other visitor, including someone who opens the same link with another e-mail, goes through the normal flow and sees nothing different.

Test orders are kept apart from real business: they never count in sales or conversion figures, the e-mail subject starts with "[TESTE]", every use of the link is recorded, and the test data deletes itself after 3 days. The success measure is that Millena completes a full test, from registration to the e-mail with the PDF, in a single session without paying, while no real customer is ever affected.

## 2. Problem and Opportunity

### The Problem

**The full product cannot be tested in production without paying**
- Reaching the diagnosis, the PDF and the e-mail requires an approved Pix of R$ 9,90, so every review costs money and needs a bank app.
- The payment simulation of the development environment is ignored in production by design, so it cannot be reused.
- A review of a new questionnaire version or of a new PDF layout therefore happens only on a developer machine, not where customers will see it.

**Reviews depend on the developer**
- Today a test in production means asking the developer to approve an order by hand in the database.
- This needs database access to production at every test, which is slow and risky.
- Millena cannot test when she wants, at her own pace and on her own phone.

**A shortcut for testing is a risk for sales**
- A way to skip payment, if badly built, could be found and used by anyone to get free diagnoses.
- Test orders mixed with real ones would distort the sales and the version comparison numbers.
- Test personal data would stay in the database for as long as real data.

### The Opportunity

A secret link plus an allowed e-mail gives Millena the real experience without paying, on her own, in production. Requiring both the secret and the e-mail means a leaked link alone is useless. Marking test orders, excluding them from every figure and deleting them after 3 days keeps the business data clean, and recording each use shows whether the link is being tried by someone else.

## 3. Target Audience

### Primary Users

**Millena Barreto (consultant, tester)**
- Owns the product and wants to see exactly what customers see, including the PDF and the e-mail.
- Tests from her own phone or computer and does not want to handle a bank app or the database.
- Reviews every new version of the questionnaire, the texts and the PDF before they reach customers.

**Developer and operator**
- Sets the secret and the list of allowed e-mails on the hosting platform, and changes the secret when needed.
- Needs to know who used the test access and when, and to be sure no real customer is affected.
- Does not want to touch the production database to approve orders by hand.

**Real customer (must not notice anything)**
- Uses the quiz, pays the Pix and receives the diagnosis as before.
- Is never offered, shown or affected by the test access, even if she opens a link with the test parameter by chance.
- Must not see her purchase mixed with tests in any figure.

### Behavioral Profile

- All three profiles use the product mostly on a smartphone and expect conversational Portuguese.
- None of them should ever see the secret in a page, an address that is shared, a log or an e-mail.

## 4. Objectives

### Product Objectives

1. **Enable** Millena to run the whole real flow in production, from registration to the e-mail with the PDF, without paying.
2. **Restrict** the test access to the allowed e-mails, so that the secret alone gives nothing.
3. **Isolate** test orders from real business figures and from real customers.
4. **Clean** test data automatically, so no test personal data stays in the database.
5. **Trace** every use of the test access, so a misuse can be seen and the secret can be replaced.

### Success Metrics

| Objective | Metric | Measurement condition |
|---|---|---|
| 1. Enable | A tester completes 15 answers, reaches the result and receives the e-mail with the PDF in at most 5 minutes after the last answer, with 0 Pix requests | End-to-end test with the allowed e-mail on a production-like environment, and a manual check by Millena before the deploy |
| 2. Restrict | 100% of attempts that use the correct secret with an e-mail outside the list, or a wrong secret with an allowed e-mail, go through the normal flow with a real Pix and no sign of a test | Automated test with 4 combinations of secret and e-mail |
| 3. Isolate | 0 test orders counted in the version completion comparison or in any sales count; 0 real orders marked as test | Automated test with 1 test order and 1 real order in the same period |
| 4. Clean | 100% of test orders, attempts and their data deleted 3 days after creation, and 0 real records deleted by the same routine | Automated test of the retention routine with test and real records older than 3 days |
| 5. Trace | 100% of uses of the test access (accepted or rejected) recorded, with 0 occurrences of the secret in any record or log | Automated test of the records, and a search of the logs of a test run |

## 5. User Stories

### RF-01. Tester Access Link and Allowed E-mails
- As Millena, I want to open a private link and register as usual so that I can test the product without learning anything new
- As Millena, I want the link to work for as many tests as I need so that I can review every new version
- As the developer, I want the access to need both the secret and an allowed e-mail so that a leaked link alone is useless
- As the developer, I want to change the secret and the list on the hosting platform so that I can revoke the access at any time
- As a real customer, I want nothing to change if I open a link with the test parameter so that my purchase is not affected
- As the developer, I want every use of the test access recorded and rate limited so that I can see and slow down a misuse

### RF-02. Payment-free Test Order
- As Millena, I want the checkout to skip the Pix and say "Modo teste" so that I know no payment is needed and this is not a real order
- As Millena, I want the real diagnosis to be generated after the questionnaire so that I review the same result a customer gets
- As Millena, I want to receive the real e-mail with the PDF, with "[TESTE]" in the subject so that I can tell it from a customer e-mail
- As the system, I want the test order to follow the same approval, generation and delivery path as a real order so that a test proves the real flow

### RF-03. Test Order Isolation and Cleanup
- As Millena, I want my tests never to count as sales so that the numbers of the business stay true
- As the developer, I want the version comparison to ignore test attempts so that the conversion figures stay true
- As the developer, I want test data deleted automatically after 3 days so that no test personal data stays in the database
- As the system, I want the cleanup to touch only test records so that real customers are never deleted

## 6. Functionalities

### RF-01. Tester Access Link and Allowed E-mails

**Provides**
- The tester mark of an attempt (yes or no), decided once, when the attempt is created, and kept on the server (used by RF-02)

**Capabilities**
- The link is the registration address with one extra parameter: `/diagnostico-estilo?teste=<secret>`. The registration page, the form and the questionnaire look exactly as for any customer.
- The page passes the parameter with the registration submission. The secret is never saved in the browser (no cookie, no local storage), never shown on the page and never repeated in a later address.
- Two values are kept only on the server, in the hosting platform settings: the secret (at least 32 characters (inferred)) and the list of allowed e-mails (comma separated, compared ignoring upper and lower case and spaces (inferred)). Neither value is in the repository or in the code.
- An attempt is marked as a test only when both conditions hold at the moment of registration: the secret equals the configured one (compared in constant time) and the typed e-mail is on the list.
- In every other case the registration is the normal one and the response does not differ in any way that reveals the test access: a wrong secret, a right secret with an e-mail outside the list, a missing parameter, and a feature that is not configured behave the same (decided: normal flow, no warning).
- If the secret or the list is missing or empty in the settings, the test access is off and every registration is normal.
- The link has no expiry and no use limit: it works for as many tests as needed until the secret is changed (decided). The same allowed e-mail can register any number of test attempts (inferred).
- Rate limit: at most 10 registrations per hour from the same network address carry a test parameter and are checked; beyond that they are treated as normal registrations (inferred; same window as the existing registration limit).
- Every check of the test parameter is recorded: date and time, the result (accepted, wrong secret, e-mail not allowed, or not configured) and the attempt it belongs to. The secret, the typed e-mail and any personal data are not in this record (inferred).
- Changing the secret in the settings stops the old link at once. Attempts already marked as test keep their mark.

**Experience**
- Millena opens the private link on her phone, sees the normal registration page, fills in her name, her allowed e-mail and her WhatsApp, accepts the consent and starts the quiz as usual.
- She cannot tell from the screens that the access is special until she reaches the end of the questionnaire (see RF-02).
- Someone who opens the link without being allowed sees the normal registration and, at the end, the normal Pix checkout.

**Error Handling**
- Wrong secret or e-mail not on the list: the normal flow, with no message; the check is recorded with its result.
- Test access not configured (secret or list missing): the normal flow for everyone; nothing is recorded as accepted.
- More than 10 checks per hour from the same address: the extra registrations are normal ones and the check is recorded as limited.
- Failure to write the record of the check: the registration still completes as a normal one, never as a test, so a recording failure cannot open the access.

### RF-02. Payment-free Test Order

**Consumes**
- The tester mark of the attempt (from RF-01)

**Provides**
- The test mark of the order, created together with the order of a test attempt (used by RF-03)

**Capabilities**
- Applies only to attempts marked as test. Every other attempt keeps the normal checkout, Pix and approval, unchanged.
- At the end of the questionnaire the completion page and the button "RECEBER MEU DIAGNÓSTICO" work as today. For a test attempt, the page that follows the button shows a "Modo teste" screen instead of the Pix: the text "Modo teste: pagamento dispensado" and the loading line used by the other waits of the quiz.
- The test order goes through the same steps as a real one: it is created, approved, generated and delivered by the existing paths. The only difference is that approval does not wait for a Pix: no charge is created with the payment provider and no money is requested.
- The order is marked as a test (inferred: the mark is on the order as well as on the attempt, so the later cleanup and the figures do not need to look at the attempt).
- A test order counts as R$ 0,00 in any sales figure (inferred).
- The real generation runs: the six style scores, the predominant and secondary style, the diagnosis text and the PDF are the same as for a customer with the same answers.
- The real e-mail is sent to the address typed at registration, with the PDF attached. The only difference is the subject, which starts with "[TESTE] " followed by the normal subject. The body and the PDF are unchanged.
- The result page and the access link to the result work as for a customer; their validity for a test order is the same 30 days as for a real order, but the data is deleted after 3 days (see RF-03) (inferred).
- The existing payment simulation of development stays switched off in production and is not used by this feature.

**Experience**
- Millena finishes the 15 questions and sees the usual loading screens, then the completion page with the summary and "RECEBER MEU DIAGNÓSTICO".
- After tapping it she sees "Modo teste: pagamento dispensado" with the loading line, then the usual waiting screen of the diagnosis ("preparing your diagnosis"), and then the result.
- A few minutes later the e-mail "[TESTE] ..." arrives with the PDF. She can open the PDF and compare it with what a customer receives.
- If she repeats the whole test she registers again with the same allowed e-mail and gets a new test order.

**Error Handling**
- Generation fails for a test order: the same retry as for a real order runs; the "[TESTE]" e-mail is sent when it succeeds. Nothing special is shown for tests.
- The e-mail cannot be sent: the same delivery retries as for a real order; the order stays visible to the developer as a failed delivery, marked as test.
- The attempt is not a test (the mark is no) and someone opens the test screen address by hand: the normal checkout is shown and no order is approved without payment.
- A test order is approved twice by a repeated request: the order is approved once and the generation runs once, as for a real order.

### RF-03. Test Order Isolation and Cleanup

**Consumes**
- The test mark of the order and of its attempt (from RF-02)

**Capabilities**
- Test attempts and test orders are excluded from the version completion comparison command and from any count of orders, payments or revenue, so a test never changes a number that Millena reads.
- Real orders are never marked as test: the mark is only ever set by RF-01 and RF-02.
- A routine deletes test data 3 days (72 hours) after the attempt was created: the attempt, the customer record created for it, the answers, the order, the diagnosis, the stored PDF, the result access links and the delivery records. It runs with the existing retention routine of the product, every time that routine runs.
- The routine deletes only records marked as test. A customer who has both a test attempt and a real attempt keeps the real data (inferred: the customer record is deleted only when no real attempt uses it).
- The deleted count (not the content) is recorded after each run (inferred).
- The records of the checks of the test access are kept for 30 days (inferred) and contain no personal data, so they are not part of this cleanup.

**Experience**
- Millena and the developer see no change in the numbers when tests are made.
- Three days after a test the result link of that test stops working with the usual "link expired or not valid" message, and the test data is gone.

**Error Handling**
- The cleanup fails halfway: the next run continues; nothing real is deleted; the failure is recorded for the developer.
- A real record would be selected by mistake (the mark is missing): it is not deleted, because only records with the test mark are selected.
- A test order is still being generated when the 3 days pass: it is deleted on the next run after the generation ends (inferred).

## 7. Out of Scope

**Access and security**
- A login, an admin screen or a page to create, list or revoke test links: the secret and the list live only in the hosting platform settings.
- Per-person secrets, one-time links or links that expire by date.
- Using the payment simulation of development in production, or turning off the payment check for any customer.
- Any way to skip the payment for an e-mail that is not on the list.

**Product behavior**
- Paying a symbolic amount or refunds as a way to test.
- A watermark or any change in the PDF or in the body of the e-mail for tests; only the "[TESTE]" in the subject.
- A different diagnosis, different scoring or shorter questionnaire for tests: the test runs the real flow.
- Changes to the questionnaire, the chapter badges, the loading feedback, the PDF layout or the diagnosis texts.

**Operations**
- A new analytics or tracking tool for the test access; only the records of the checks described in Section 6.
- Automatic alerts or e-mails to the developer when the access is misused.
- Changes for real customers in the registration, the checkout, the Pix or the delivery.

## 8. Dependency Graph

### Dependency table

| # | Feature | Priority | Dependencies |
|---|---|---|---|
| RF-01 | Tester Access Link and Allowed E-mails | 1 | None |
| RF-02 | Payment-free Test Order | 1 | RF-01 |
| RF-03 | Test Order Isolation and Cleanup | 2 | RF-02 |

All three features also depend on the existing product: the registration, the questionnaire, the checkout, the order approval, the generation, the e-mail delivery and the retention routine, which are already implemented and are not part of this PRD.

### Execution Waves
Features within the same wave can be built in parallel. A wave starts only after every feature in earlier waves is complete.
- **Wave 1**: RF-01
- **Wave 2**: RF-02
- **Wave 3**: RF-03

### Priority legend

- **1 = Essential:** the product does not work without it.
- **2 = Important:** adds significant value.
- **3 = Desirable:** incremental improvement.

### Dependency diagram

```mermaid
flowchart TB
    RF01["RF-01 Tester Access Link and Allowed E-mails"] --> RF02["RF-02 Payment-free Test Order"]
    RF02 --> RF03["RF-03 Test Order Isolation and Cleanup"]
```

## 9. Acceptance Criteria

### Per feature

#### RF-01. Tester Access Link and Allowed E-mails
- Given the secret and the list are configured, when someone registers through `/diagnostico-estilo?teste=<secret>` with an allowed e-mail, then the attempt is marked as a test and the registration screens are identical to the normal ones
- Given the same link, when the typed e-mail is not on the list, then the attempt is a normal one and no screen, message or response tells the visitor that a test access exists
- Given an allowed e-mail, when the link carries a wrong secret or no secret, then the attempt is a normal one with the same response as above
- Given the secret or the list is missing or empty, when anyone registers, then every attempt is a normal one and nothing is recorded as accepted
- Given the link was used for 3 tests with the same allowed e-mail, when a fourth test is made, then it works with no use limit
- Given the developer changes the secret in the settings, when the old link is used with an allowed e-mail, then the attempt is a normal one
- Given 11 registrations with a test parameter from the same address within 1 hour, when the 11th arrives, then it is treated as a normal registration and the check is recorded as limited
- Given any check of the test parameter, when it is recorded, then the record has the time, the result and the attempt, and does not contain the secret, the typed e-mail or any personal data
- Given the secret is sent with the registration, when the page, the browser storage, the later addresses and the logs are inspected, then the secret appears nowhere

#### RF-02. Payment-free Test Order
- Given a test attempt with 15 saved answers, when the customer taps "RECEBER MEU DIAGNÓSTICO", then the screen "Modo teste: pagamento dispensado" with the loading line appears instead of the Pix, and no charge is created with the payment provider
- Given the test screen, when it shows, then the order is approved without a payment and the real generation starts
- Given a test order, when the generation finishes, then the diagnosis, the scores and the PDF are the same as a real order with the same answers
- Given a test order, when the e-mail is sent, then it goes to the address typed at registration, with the PDF attached, and the subject starts with "[TESTE] "
- Given a normal attempt, when the customer taps "RECEBER MEU DIAGNÓSTICO", then the normal checkout and Pix appear and the order stays unpaid until the payment is confirmed
- Given a normal attempt, when someone opens the test screen address by hand, then the normal checkout is shown and no order is approved
- Given a repeated approval request for the same test order, when it arrives, then the order is approved once and the generation runs once
- Given production settings, when the feature runs, then the payment simulation of development is off and is not used

#### RF-03. Test Order Isolation and Cleanup
- Given one test order and one real order in the same period, when the version completion comparison runs, then only the real attempt is counted
- Given one test order and one real order, when any count of orders, payments or revenue is made, then the test order counts 0 orders and R$ 0,00
- Given a test attempt older than 72 hours, when the retention routine runs, then its attempt, customer record, answers, order, diagnosis, PDF, result links and deliveries are deleted
- Given a real attempt older than 72 hours, when the same routine runs, then the real data is not deleted by this cleanup
- Given a customer with a test attempt and a real attempt, when the cleanup runs, then the test attempt is deleted and the customer record and the real attempt stay
- Given a test attempt of 71 hours, when the routine runs, then it is not deleted yet
- Given a deleted test order, when its result link is opened, then the usual expired-or-invalid link message appears
- Given a run of the cleanup, when it ends, then the number of deleted records is recorded without their content

### Cross-feature integration
- Given an attempt marked as a test by RF-01, when the customer reaches the end of the questionnaire, then RF-02 shows the "Modo teste" screen and creates an order marked as a test; given an attempt not marked as a test, then RF-02 does not
- Given a test order created by RF-02, when RF-03 counts orders and runs the cleanup, then the order is excluded from the figures and deleted after 72 hours, and a real order created in the same period is not
