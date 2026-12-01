import { afterAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import {
  addPaidOrder,
  adminClient,
  anonClient,
  ageAttempt,
  createAttempt,
  createCustomerWithAnswers,
  createOrderWithPayment,
  createTestAttemptWithAnswers,
  createTestOrderWithRecords,
} from "./helpers";

// Tester access RF-03: the SQL contract of the sales views and of the cleanup functions. The
// database is shared, so every assertion is about the rows this file creates.

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];

afterAll(async () => {
  if (orderIds.length) await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

type Plan = { attempts: string[]; pdf_orders: string[]; forced_orders: number };
type Purged = { attempts: number; orders: number; customers: number };

async function plan(hours = 72, grace = 24): Promise<Plan> {
  const { data, error } = await db.rpc("test_data_plan", { p_limit: 100000, p_hours: hours, p_grace_hours: grace });
  expect(error).toBeNull();
  return data as unknown as Plan;
}
async function purge(ids: string[], hours = 72, grace = 24): Promise<Purged> {
  const { data, error } = await db.rpc("purge_test_data", { p_attempts: ids, p_hours: hours, p_grace_hours: grace });
  expect(error).toBeNull();
  return data as unknown as Purged;
}
async function testOrder(options: Parameters<typeof createTestOrderWithRecords>[1] = {}) {
  const created = await createTestOrderWithRecords(db, options);
  customerIds.push(created.customerId);
  orderIds.push(created.orderId);
  return created;
}
const count = async (table: "purchase_attempts" | "orders" | "customers", id: string) =>
  ((await db.from(table).select("id").eq("id", id)).data ?? []).length;

describe("the sales views and the version comparison view", () => {
  it("attempt_version_outcomes keeps its columns for real attempts", async () => {
    const { attemptId, customerId } = await createCustomerWithAnswers(db);
    customerIds.push(customerId);
    const { data } = await db.from("attempt_version_outcomes").select("*").eq("attempt_id", attemptId);
    expect(data).toHaveLength(1);
    expect(Object.keys(data![0]).sort()).toEqual(["attempt_id", "reached_checkout", "started_at", "version", "version_id"]);
  });

  it("the sales views hold a real order and its payment and no test order", async () => {
    const real = await createCustomerWithAnswers(db);
    customerIds.push(real.customerId);
    const { order, payment } = await createOrderWithPayment(db, real.attemptId, "APPROVED");
    const test = await testOrder({ records: false });

    const { data: orders } = await db.from("sales_orders").select("id, amount_cents").in("id", [order.id, test.orderId]);
    expect(orders).toEqual([{ id: order.id, amount_cents: 990 }]);
    const { data: payments } = await db.from("sales_payments").select("id, order_id").in("order_id", [order.id, test.orderId]);
    expect(payments).toEqual([{ id: payment.id, order_id: order.id }]);
  });

  it("the sales views carry no Pix code and no QR image", async () => {
    const { data } = await db.from("sales_payments").select("*").limit(1);
    for (const row of data ?? []) {
      expect(Object.keys(row)).not.toContain("pix_br_code");
      expect(Object.keys(row)).not.toContain("pix_qr_image");
    }
  });

  it("the sales views are not readable with the anonymous key", async () => {
    for (const view of ["sales_orders", "sales_payments"] as const) {
      const { data, error } = await anonClient().from(view).select("*").limit(1);
      expect(error, view).not.toBeNull();
      expect(data).toBeNull();
    }
  });
});

describe("test_data_plan", () => {
  it("never lists a real attempt, however old", async () => {
    const real = await createCustomerWithAnswers(db);
    customerIds.push(real.customerId);
    await ageAttempt(db, real.attemptId, 500);
    expect((await plan()).attempts).not.toContain(real.attemptId);
  });

  it("respects the hours it is given", async () => {
    const young = await testOrder({ hoursAgo: 71 });
    const old = await testOrder({ hoursAgo: 73 });
    const standard = await plan();
    expect(standard.attempts).toContain(old.attemptId);
    expect(standard.attempts).not.toContain(young.attemptId);
    expect((await plan(70)).attempts).toContain(young.attemptId);
  });

  it("lists the orders that have a stored PDF and counts the orders still in flight", async () => {
    const done = await testOrder({ hoursAgo: 80, status: "DELIVERED" });
    const stuck = await testOrder({ hoursAgo: 100, status: "PROCESSING", records: false });
    const found = await plan();
    expect(found.pdf_orders).toContain(done.orderId);
    expect(found.attempts).toContain(stuck.attemptId);
    expect(found.forced_orders).toBeGreaterThanOrEqual(1);
  });

  it("defers an order in flight until the grace period is over", async () => {
    const waiting = await testOrder({ hoursAgo: 73, status: "PROCESSING", records: false });
    const late = await testOrder({ hoursAgo: 97, status: "APPROVED", records: false });
    const found = await plan();
    expect(found.attempts).not.toContain(waiting.attemptId);
    expect(found.attempts).toContain(late.attemptId);
  });

  it("keeps whole a test attempt that owns a paid order", async () => {
    const created = await createTestAttemptWithAnswers(db);
    customerIds.push(created.customerId);
    await addPaidOrder(db, created.attemptId, { status: "DELIVERED" });
    await ageAttempt(db, created.attemptId, 200);
    expect((await plan()).attempts).not.toContain(created.attemptId);
    expect(await purge([created.attemptId])).toEqual({ attempts: 0, orders: 0, customers: 0 });
    expect(await count("purchase_attempts", created.attemptId)).toBe(1);
  });
});

describe("purge_test_data", () => {
  it("deletes the orders before the attempts, with their records, and the customer left alone", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const result = await purge([created.attemptId]);
    expect(result).toEqual({ attempts: 1, orders: 1, customers: 1 });
    expect(await count("purchase_attempts", created.attemptId)).toBe(0);
    expect(await count("orders", created.orderId)).toBe(0);
    expect(await count("customers", created.customerId)).toBe(0);
    for (const table of ["results", "deliveries", "result_tokens"] as const) {
      expect((await db.from(table).select("id").eq("order_id", created.orderId)).data ?? [], table).toHaveLength(0);
    }
    expect((await db.from("answers").select("id").eq("attempt_id", created.attemptId)).data ?? []).toHaveLength(0);
    expect((await db.from("consent_records").select("id").eq("attempt_id", created.attemptId)).data ?? []).toHaveLength(0);
  });

  it("skips an id that is not a test", async () => {
    const real = await createCustomerWithAnswers(db);
    customerIds.push(real.customerId);
    await ageAttempt(db, real.attemptId, 500);
    expect(await purge([real.attemptId])).toEqual({ attempts: 0, orders: 0, customers: 0 });
    expect(await count("purchase_attempts", real.attemptId)).toBe(1);
    expect(await count("customers", real.customerId)).toBe(1);
  });

  it("skips a test attempt that is too young", async () => {
    const young = await testOrder({ hoursAgo: 71 });
    expect(await purge([young.attemptId])).toEqual({ attempts: 0, orders: 0, customers: 0 });
    expect(await count("orders", young.orderId)).toBe(1);
  });

  it("deletes a customer only when no attempt is left", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const real = await createAttempt(db, created.customerId);
    const result = await purge([created.attemptId]);
    expect(result).toEqual({ attempts: 1, orders: 1, customers: 0 });
    expect(await count("customers", created.customerId)).toBe(1);
    expect(await count("purchase_attempts", real.id)).toBe(1);
  });

  it("an unpaid Pix order of a test attempt is deleted with it", async () => {
    const created = await testOrder({ hoursAgo: 73, records: false });
    const { order } = await createOrderWithPayment(db, created.attemptId, "FAILED");
    // A second, unpaid, non-test order is a leftover of the Pix route; it goes with the attempt.
    const result = await purge([created.attemptId]);
    expect(result.attempts).toBe(1);
    expect(result.orders).toBe(2);
    expect(await count("orders", order.id)).toBe(0);
  });

  it("is idempotent", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    expect((await purge([created.attemptId])).attempts).toBe(1);
    expect(await purge([created.attemptId])).toEqual({ attempts: 0, orders: 0, customers: 0 });
  });

  it("two concurrent calls leave one consistent result", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const [first, second] = await Promise.all([purge([created.attemptId]), purge([created.attemptId])]);
    expect(first.attempts + second.attempts).toBe(1);
    expect(first.orders + second.orders).toBe(1);
    expect(await count("purchase_attempts", created.attemptId)).toBe(0);
  });

  it("defers an order in flight and deletes it after the grace period", async () => {
    const waiting = await testOrder({ hoursAgo: 73, status: "PROCESSING", records: false });
    expect((await purge([waiting.attemptId])).attempts).toBe(0);
    await ageAttempt(db, waiting.attemptId, 97);
    expect((await purge([waiting.attemptId])).attempts).toBe(1);
  });
});

describe("privileges and migration", () => {
  it("the cleanup functions are not callable with the anonymous key", async () => {
    const anon = anonClient();
    const calls = [
      anon.rpc("test_data_plan", { p_limit: 1, p_hours: 72, p_grace_hours: 24 }),
      anon.rpc("purge_test_data", { p_attempts: [], p_hours: 72, p_grace_hours: 24 }),
      anon.rpc("test_data_due_attempts", { p_hours: 72, p_grace_hours: 24 }),
    ];
    for (const call of calls) {
      const { error } = await call;
      expect(error).not.toBeNull();
    }
  });

  it("the new index is partial on test attempts", () => {
    const sql = readFileSync(path.resolve(import.meta.dirname, "../../../supabase/migrations/20260101000022_test_isolation.sql"), "utf8");
    expect(sql).toMatch(/create index purchase_attempts_test_created_idx\s+on public\.purchase_attempts \(created_at\) where is_test;/);
  });
});
