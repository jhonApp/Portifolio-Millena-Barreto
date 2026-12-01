import { afterAll, describe, expect, it } from "vitest";
import { readOutcomeRows, summarizeVersions } from "@/lib/diagnostico/version-comparison.mjs";
import {
  adminClient,
  createCustomerWithAnswers,
  createOrderWithPayment,
  createTestAttemptWithAnswers,
} from "./helpers";

// Tester access RF-03, criteria 1 and 2: with one test order and one real order in the same period,
// the version comparison counts only the real attempt, and the sales views count 1 order and no test.
// The database is shared, so every assertion compares the figures before and after.

const db = adminClient();
const customerIds: string[] = [];

afterAll(async () => {
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

async function comparisonTotals() {
  const summary = summarizeVersions(await readOutcomeRows(db));
  return {
    started: summary.reduce((sum, item) => sum + item.started, 0),
    reached: summary.reduce((sum, item) => sum + item.reachedCheckout, 0),
  };
}

async function salesTotals() {
  const { data: orders } = await db.from("sales_orders").select("id, amount_cents").limit(100000);
  const { data: payments } = await db.from("sales_payments").select("id").limit(100000);
  return {
    orders: (orders ?? []).length,
    revenue: (orders ?? []).reduce((sum, row) => sum + row.amount_cents, 0),
    payments: (payments ?? []).length,
  };
}

/** One real attempt that reached the checkout and one test attempt with a test order, both with 15 answers. */
async function makeBoth() {
  const real = await createCustomerWithAnswers(db);
  customerIds.push(real.customerId);
  const { order: realOrder, payment } = await createOrderWithPayment(db, real.attemptId, "APPROVED");

  const test = await createTestAttemptWithAnswers(db);
  customerIds.push(test.customerId);
  const { data: testOrder } = await db
    .from("orders")
    .insert({ attempt_id: test.attemptId, amount_cents: 990, status: "APPROVED", approved_at: new Date().toISOString(), is_test: true })
    .select()
    .single();
  return { real, realOrder, payment, test, testOrder: testOrder! };
}

describe("figures with one test order and one real order", () => {
  it("the version comparison counts only the real attempt and not the test attempt", async () => {
    const before = await comparisonTotals();
    const { real, test } = await makeBoth();
    const after = await comparisonTotals();
    expect(after.started - before.started).toBe(1);
    expect(after.reached - before.reached).toBe(1);

    const rows = await readOutcomeRows(db);
    const ids = rows.map((row: { attempt_id: string }) => row.attempt_id);
    expect(ids).toContain(real.attemptId);
    expect(ids).not.toContain(test.attemptId);
  });

  it("sales_orders and sales_payments hold the real order and not the test order", async () => {
    const { realOrder, payment, testOrder } = await makeBoth();
    const { data: orders } = await db.from("sales_orders").select("id").in("id", [realOrder.id, testOrder.id]);
    expect((orders ?? []).map((row) => row.id)).toEqual([realOrder.id]);
    const { data: payments } = await db.from("sales_payments").select("id").eq("id", payment.id);
    expect(payments).toHaveLength(1);
    const { data: ofTest } = await db.from("sales_payments").select("id").eq("order_id", testOrder.id);
    expect(ofTest).toHaveLength(0);
  });

  it("a sum of amount_cents over sales_orders ignores the test order: 1 order, R$ 9,90, and the test counts 0 and R$ 0,00", async () => {
    const before = await salesTotals();
    await makeBoth();
    const after = await salesTotals();
    expect(after.orders - before.orders).toBe(1);
    expect(after.revenue - before.revenue).toBe(990);
    expect(after.payments - before.payments).toBe(1);
  });
});
