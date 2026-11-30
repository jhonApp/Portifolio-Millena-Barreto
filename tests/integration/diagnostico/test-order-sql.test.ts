import { afterAll, describe, expect, it } from "vitest";
import { PRICE_CENTS } from "@/lib/diagnostico/constants";
import {
  adminClient,
  createOrderWithPayment,
  createTestAttemptWithAnswers,
  expireAttempt,
} from "./helpers";

// RF-02 (tester access): the SQL contract of migration 20260101000021_test_order.sql.

const db = adminClient();
const customerIds: string[] = [];

async function fixture(options: Parameters<typeof createTestAttemptWithAnswers>[1] = {}) {
  const created = await createTestAttemptWithAnswers(db, options);
  customerIds.push(created.customerId);
  return created;
}

function create(attemptId: string, hash = `hash-${Math.random()}`) {
  return db.rpc("create_test_order", { p_attempt: attemptId, p_amount: PRICE_CENTS, p_token_hash: hash });
}

afterAll(async () => {
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

describe("create_test_order", () => {
  it("create_test_order creates an APPROVED order marked as a test with no payment", async () => {
    const { attemptId } = await fixture();
    const { data, error } = await create(attemptId, "hash-one");
    expect(error).toBeNull();
    const outcome = data as unknown as { state: string; order_id: string };
    expect(outcome.state).toBe("created");

    const { data: order } = await db.from("orders").select("*").eq("id", outcome.order_id).single();
    expect(order?.status).toBe("APPROVED");
    expect(order?.is_test).toBe(true);
    expect(order?.amount_cents).toBe(PRICE_CENTS);
    expect(order?.approved_at).not.toBeNull();
    const { data: payments } = await db.from("payments").select("id").eq("order_id", outcome.order_id);
    expect(payments).toHaveLength(0);
    const { data: tokens } = await db.from("result_tokens").select("token_hash").eq("order_id", outcome.order_id);
    expect(tokens?.map((t) => t.token_hash)).toEqual(["hash-one"]);
  });

  it("create_test_order refuses an attempt that is not a test", async () => {
    const { attemptId } = await fixture({ isTest: false });
    const { error } = await create(attemptId);
    expect(error?.message).toContain("NOT_A_TEST_ATTEMPT");
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(0);
  });

  it("create_test_order refuses fewer than 15 answers", async () => {
    const { attemptId } = await fixture({ answers: 14 });
    const { error } = await create(attemptId);
    expect(error?.message).toContain("ANSWERS_INCOMPLETE");
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(0);
  });

  it("create_test_order refuses an expired attempt", async () => {
    const { attemptId } = await fixture();
    await expireAttempt(db, attemptId);
    const { error } = await create(attemptId);
    expect(error?.message).toContain("ATTEMPT_NOT_FOUND");
  });

  it("a second call returns the existing order", async () => {
    const { attemptId } = await fixture();
    const first = (await create(attemptId)).data as unknown as { state: string; order_id: string };
    const second = (await create(attemptId)).data as unknown as { state: string; order_id: string };
    expect(second.state).toBe("existing");
    expect(second.order_id).toBe(first.order_id);
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(1);
    const { data: tokens } = await db.from("result_tokens").select("id").eq("order_id", first.order_id);
    expect(tokens).toHaveLength(1);
  });

  it("two concurrent create_test_order calls create one order and one token", async () => {
    const { attemptId } = await fixture();
    const results = await Promise.all([create(attemptId), create(attemptId), create(attemptId)]);
    for (const result of results) expect(result.error).toBeNull();
    const states = results.map((r) => (r.data as unknown as { state: string }).state).sort();
    expect(states).toEqual(["created", "existing", "existing"]);
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(1);
    const { data: tokens } = await db.from("result_tokens").select("id").eq("order_id", orders![0].id);
    expect(tokens).toHaveLength(1);
  });

  it("a PENDING order without a payment is removed and a PENDING order with a payment is refused", async () => {
    const leftover = await fixture();
    await db.from("orders").insert({ attempt_id: leftover.attemptId, amount_cents: PRICE_CENTS });
    const { data } = await create(leftover.attemptId);
    expect((data as unknown as { state: string }).state).toBe("created");
    const { data: remaining } = await db.from("orders").select("status, is_test").eq("attempt_id", leftover.attemptId);
    expect(remaining).toEqual([{ status: "APPROVED", is_test: true }]);

    const charged = await fixture();
    await createOrderWithPayment(db, charged.attemptId, "PENDING");
    const { error } = await create(charged.attemptId);
    expect(error?.message).toContain("CHECKOUT_CONFLICT");
    const { data: orders } = await db.from("orders").select("is_test").eq("attempt_id", charged.attemptId);
    expect(orders).toEqual([{ is_test: false }]);
  });

  it("orders.is_test cannot be changed after the order is created", async () => {
    const { attemptId } = await fixture();
    const { data } = await create(attemptId);
    const orderId = (data as unknown as { order_id: string }).order_id;
    const { error } = await db.from("orders").update({ is_test: false }).eq("id", orderId);
    expect(error).not.toBeNull();
    const { data: order } = await db.from("orders").select("is_test").eq("id", orderId).single();
    expect(order?.is_test).toBe(true);
  });

  it("an order created by begin_checkout has is_test false", async () => {
    const { attemptId } = await fixture({ isTest: false });
    const { data, error } = await db.rpc("begin_checkout", { p_attempt: attemptId, p_amount: PRICE_CENTS, p_renew: false });
    expect(error).toBeNull();
    const orderId = (data as unknown as { order_id: string }).order_id;
    const { data: order } = await db.from("orders").select("is_test").eq("id", orderId).single();
    expect(order?.is_test).toBe(false);
  });
});
