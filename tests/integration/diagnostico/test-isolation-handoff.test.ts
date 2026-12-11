import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { POST as register } from "@/app/api/diagnostico/attempts/route";
import { handleTestCheckout } from "@/app/api/diagnostico/checkout/test/handler";
import { handleRetentionJob } from "@/app/api/diagnostico/jobs/retention/handler";
import { readOutcomeRows, summarizeVersions } from "@/lib/diagnostico/version-comparison.mjs";
import {
  addPaidOrder,
  adminClient,
  ageAttempt,
  createCustomerWithAnswers,
  fillAnswersWith,
  recordingEmailProvider,
} from "./helpers";

// Hand-off of RF-03 as the consumer of RF-02 (the test mark of the order). The real registration
// route (RF-01) and the real test route (RF-02) create the test order; the figures and the real
// retention job (RF-03) read it. Only the generation hook of the test route is replaced, as
// test-order-route.test.ts does, so the order stays as the route leaves it (APPROVED).

const db = adminClient();
const SECRET = "i".repeat(20) + "P".repeat(20);
const CRON = "c".repeat(32);
const ALLOWED = `permitido-${randomUUID()}@example.com`;
const emails: string[] = [];
const customerIds: string[] = [];
const attemptIds: string[] = [];
let saved: Record<string, string | undefined>;

const randomIp = () => {
  const n = () => Math.floor(Math.random() * 250) + 1;
  return `10.${n()}.${n()}.${n()}`;
};

beforeEach(() => {
  saved = { s: process.env.TESTER_ACCESS_SECRET, e: process.env.TESTER_ACCESS_EMAILS };
  process.env.TESTER_ACCESS_SECRET = SECRET;
  process.env.TESTER_ACCESS_EMAILS = ALLOWED;
  vi.stubEnv("CRON_SECRET", CRON);
  vi.stubEnv("APP_URL", "http://localhost:3001");
});
afterEach(() => {
  vi.unstubAllEnvs();
  if (saved.s === undefined) delete process.env.TESTER_ACCESS_SECRET;
  else process.env.TESTER_ACCESS_SECRET = saved.s;
  if (saved.e === undefined) delete process.env.TESTER_ACCESS_EMAILS;
  else process.env.TESTER_ACCESS_EMAILS = saved.e;
});
afterAll(async () => {
  if (emails.length) await db.from("customers").delete().in("email", emails);
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
  await db.from("tester_access_checks").delete().gte("checked_at", new Date(Date.now() - 3600_000).toISOString()).is("attempt_id", null);
  await db.from("rate_limits").delete().like("key", "tester:%");
  await db.from("rate_limits").delete().like("key", "attempt:%");
  if (attemptIds.length) await db.from("rate_limits").delete().in("key", attemptIds.map((id) => `checkout:${id}`));
});

/** RF-01: the real registration route with the secret and an allowed e-mail, then 15 answers. */
async function registerTester() {
  emails.push(ALLOWED);
  const response = await register(
    new Request("http://localhost/api/diagnostico/attempts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": randomIp() },
      body: JSON.stringify({
        fullName: "Maria Souza",
        email: ALLOWED,
        whatsapp: "(11) 91234-5678",
        deliveryPreference: "email",
        consent: true,
        idempotencyKey: randomUUID(),
        teste: SECRET,
      }),
    }),
  );
  expect(response.status).toBe(201);
  const { attemptId } = await response.json();
  attemptIds.push(attemptId);
  await fillAnswersWith(db, attemptId, () => 0);
  return { attemptId: attemptId as string, cookie: (response.headers.get("set-cookie") ?? "").split(";")[0] };
}

/** RF-02: the real test route creates the approved test order. */
async function createTestOrder(cookie: string): Promise<string> {
  const response = await handleTestCheckout(
    new Request("http://localhost/api/diagnostico/checkout/test", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
    }),
    { startGeneration: async () => {} },
  );
  expect(response.status).toBe(201);
  return (await response.json()).orderId as string;
}

async function runJob() {
  const response = await handleRetentionJob(
    new Request("http://localhost/api/diagnostico/jobs/retention", { headers: { authorization: `Bearer ${CRON}` } }),
    { deletion: { emailProvider: recordingEmailProvider().provider } },
  );
  expect(response.status).toBe(200);
  return response.json();
}

async function comparisonTotals() {
  const summary = summarizeVersions(await readOutcomeRows(db));
  return {
    started: summary.reduce((sum, item) => sum + item.started, 0),
    reached: summary.reduce((sum, item) => sum + item.reachedCheckout, 0),
  };
}
async function salesOrders() {
  const { data } = await db.from("sales_orders").select("id, amount_cents").limit(100000);
  return { count: (data ?? []).length, revenue: (data ?? []).reduce((sum, row) => sum + row.amount_cents, 0) };
}
const exists = async (table: "customers" | "purchase_attempts" | "orders", id: string) =>
  ((await db.from(table).select("id").eq("id", id)).data ?? []).length === 1;

describe("RF-02 to RF-03 hand-off", () => {
  it("a test order created through the real RF-01 and RF-02 routes is excluded from the figures and deleted after 72 hours, and a real order created in the same period is not", async () => {
    const comparisonBefore = await comparisonTotals();
    const salesBefore = await salesOrders();

    // The test order, through the real routes.
    const tester = await registerTester();
    const testOrderId = await createTestOrder(tester.cookie);
    const { data: testOrder } = await db.from("orders").select("is_test, status, attempt_id").eq("id", testOrderId).single();
    expect(testOrder).toMatchObject({ is_test: true, status: "APPROVED", attempt_id: tester.attemptId });

    // A real order of the same period.
    const real = await createCustomerWithAnswers(db);
    customerIds.push(real.customerId);
    const paid = await addPaidOrder(db, real.attemptId, { status: "DELIVERED" });

    // Criteria 1 and 2: only the real attempt and the real order are counted.
    const comparisonAfter = await comparisonTotals();
    expect(comparisonAfter.started - comparisonBefore.started).toBe(1);
    expect(comparisonAfter.reached - comparisonBefore.reached).toBe(1);
    const salesAfter = await salesOrders();
    expect(salesAfter.count - salesBefore.count).toBe(1);
    expect(salesAfter.revenue - salesBefore.revenue).toBe(990);
    const ids = (await readOutcomeRows(db)).map((row: { attempt_id: string }) => row.attempt_id);
    expect(ids).not.toContain(tester.attemptId);
    expect(ids).toContain(real.attemptId);

    // Criterion 3: 72 hours later (the route left the order APPROVED; the generation hook was
    // replaced, so it is delivered here as the real path would have done).
    await ageAttempt(db, tester.attemptId, 73);
    await ageAttempt(db, real.attemptId, 73);
    await db.from("orders").update({ status: "DELIVERED" }).eq("id", testOrderId);
    const report = await runJob();
    expect(report.testDataPurged.attempts).toBeGreaterThanOrEqual(1);

    expect(await exists("orders", testOrderId)).toBe(false);
    expect(await exists("purchase_attempts", tester.attemptId)).toBe(false);
    expect((await db.from("customers").select("id").eq("email", ALLOWED)).data ?? []).toHaveLength(0);
    expect(await exists("orders", paid.orderId)).toBe(true);
    expect(await exists("purchase_attempts", real.attemptId)).toBe(true);
    expect(await exists("customers", real.customerId)).toBe(true);
  });

  it("the test order made by RF-02 is deferred while it is still generating and deleted after it is delivered", async () => {
    const tester = await registerTester();
    const testOrderId = await createTestOrder(tester.cookie);
    await ageAttempt(db, tester.attemptId, 73);

    await runJob();
    expect(await exists("orders", testOrderId)).toBe(true); // APPROVED: still in flight

    await db.from("orders").update({ status: "DELIVERED" }).eq("id", testOrderId);
    await runJob();
    expect(await exists("orders", testOrderId)).toBe(false);
    expect(await exists("purchase_attempts", tester.attemptId)).toBe(false);
  });
});
