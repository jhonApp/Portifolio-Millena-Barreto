# Sandbox run of migration 20260101000021_test_order.sql

Date: 2026-11-30. Commit: a51eff8. Database: `portifolio_claude_feat_tester_access_rf02` (own scratch database, dropped afterwards).

Raw command output (second, clean collection at commit 5cb6d1a): `sandbox-migration-21.raw.txt` in this folder. The table below summarizes it.

Command: `npm run db:sandbox -- create`
Result: `portifolio_claude_feat_tester_access_rf02 created, 21 migrations applied.` (no error)

Read-only checks in the sandbox after the migration:

| Check | Result |
|---|---|
| `orders.is_test` | `boolean`, default `false` |
| Triggers on `orders` | `set_updated_at`, `orders_is_test_immutable` |
| Functions | `create_test_order(p_attempt uuid, p_amount integer, p_token_hash text)`, `forbid_is_test_change()`, `forbid_order_is_test_change()` |
| EXECUTE on `create_test_order` | `anon` false, `authenticated` false, `service_role` true (the two REVOKEs take effect) |
| `delete from public.orders` in `create_test_order` | present, once |

Scope of that delete (from the function body): it runs only after the attempt was checked to be a test attempt (`NOT_A_TEST_ATTEMPT` otherwise), and only removes orders of the same attempt that are `PENDING` and have no row in `payments`. Anything else stays and raises `CHECKOUT_CONFLICT`.

Cleanup: `npm run db:sandbox -- drop` ran; `list` shows none.

Not covered: behaviour of the delete with data (the integration suite covers it against the shared database), and the second function `forbid_is_test_change()`, whose origin was not checked.
