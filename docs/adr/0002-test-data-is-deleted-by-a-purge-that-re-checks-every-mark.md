# ADR 0002. Test data is deleted by a purge that re-checks every mark, and figures read only the sales views

Status: accepted (2026-11-30) · Feature: tester access RF-03 (`docs/tester-access/RF-03-test-order-isolation-and-cleanup/spec.md`)

## Context

Test orders (RF-02) must never change a number Millena reads, and their personal data must leave the database 72 hours after the attempt was created. The risk of a deleting routine is the opposite one: deleting a real customer. Counting is spread over future screens (the admin panel RF-10), so a rule that lives only in the head of whoever writes the next query would be forgotten.

## Decision

- **Deletion is split in three steps and never trusts its input.** `test_data_plan` (read only) lists the due attempts and the stored PDFs. The server removes the PDFs from the storage bucket. `purge_test_data(p_attempts, p_hours, p_grace_hours)` deletes the rows and, for every id it receives, reads again `is_test`, the age, the paid orders and the orders in flight, through the same helper the plan uses (`test_data_due_attempts`). A wrong id deletes nothing. Files go before rows, so a retry always finishes (same order as `erasure.ts`).
- **An order in flight is waited for, but not forever.** An attempt with an order `APPROVED` or `PROCESSING` is skipped until 96 hours (72 plus a 24-hour grace). After that it is deleted and one `TEST_DATA_FORCED` automation error with a count is recorded.
- **A test attempt that owns a paid or delivered non-test order is never selected.** A real paid record is never deleted by this routine.
- **Figures read only real orders.** `attempt_version_outcomes` filters `is_test` attempts, and the new views `sales_orders` and `sales_payments` hold real orders and their payments only. A static test fails when code counts or sums orders or payments outside them.
- **The step lives in the existing daily retention run** and catches its own failures, so a failure never stops the other retention steps.

## Alternatives considered

- **One SQL function that deletes everything:** cannot remove the stored PDFs, which live outside the database. Rejected.
- **Delete the ids returned by the plan without checking them again:** a stale or wrong id could delete a real record. Rejected.
- **Wait for an order in flight without a limit (the PRD text):** a stuck generation would keep personal data forever. Rejected by the owner (24-hour grace).
- **Filter only `attempt_version_outcomes` and leave the sales figures to the admin panel:** nothing would force RF-10 to exclude tests. Rejected.

## Consequences

- Two more SQL functions and two views to keep in step with the order lifecycle: a new status that means "in flight" must be added to `test_data_due_attempts`.
- A generation stuck for more than 96 hours is cut by design.
- The sales views are the contract for RF-10: it must read them, not `orders` or `payments`.
- The history of cleanup runs lives in the platform logs and in the job answer (counts only), not in a table.
