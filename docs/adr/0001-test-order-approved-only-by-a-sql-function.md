# ADR 0001. A payment-free order is approved only by a SQL function that reads the attempt mark itself

Status: accepted (2026-11-30) · Feature: tester access RF-02 (`docs/tester-access/RF-02-payment-free-test-order/spec.md`)

## Context

Millena needs to run the whole real flow in production without paying. Any way to approve an order without a payment is also a way for anyone to get free diagnoses if it can be reached by a request the visitor controls. The existing approval (`approve_order`) needs a paid charge and cannot be reused.

## Decision

The only code that creates an approved order without a charge is the SQL function `create_test_order(p_attempt, p_amount, p_token_hash)`:

- It reads `purchase_attempts.is_test` itself and raises `NOT_A_TEST_ATTEMPT` when it is false. Nothing in the request (cookie body, header, query) can supply or change the mark.
- The mark is written once by the registration function (RF-01) and cannot change afterwards (trigger).
- The function creates the order already `APPROVED` with `orders.is_test = true`, no `payments` row and the result token hash, in one transaction, under the same advisory lock as the Pix checkout.
- Execution is revoked from `public`, `anon` and `authenticated`; only the server (service role) calls it, from `POST /api/diagnostico/checkout/test`, which identifies the attempt by the signed cookie and ignores the body.
- The browser never receives the mark: the checkout page decides the screen on the server (`resolveCheckoutScreen`).

## Alternatives considered

- **Approve in application code after reading the mark:** a second reader of the mark, and a window between the read and the write. Rejected.
- **Create a `PENDING` order and approve it with a second function:** leaves a `PENDING` order without a charge. Rejected.
- **Reuse the development payment simulation:** it is switched off in production by design and must stay so. Rejected.

## Consequences

- One small, tested path approves without a payment; guard tests keep the payment simulation and the Pix gateway out of it.
- A second approval path exists next to `approve_order`; both must be kept in mind when the order lifecycle changes.
- RF-03 relies on `orders.is_test` to exclude test orders from figures and to delete them after 72 hours.
