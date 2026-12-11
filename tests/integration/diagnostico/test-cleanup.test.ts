import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleRetentionJob } from "@/app/api/diagnostico/jobs/retention/handler";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath, downloadDiagnosisPdf } from "@/lib/diagnostico/diagnosis-storage";
import { loadResultByToken } from "@/lib/diagnostico/result-page";
import { findResultToken } from "@/lib/diagnostico/result-token";
import { runRetention } from "@/lib/diagnostico/retention";
import {
  addPaidOrder,
  adminClient,
  ageAttempt,
  createAttempt,
  createCustomerWithAnswers,
  createTestAttemptWithAnswers,
  createTestOrderWithRecords,
  expireAttempt,
  recordingEmailProvider,
} from "./helpers";

// Tester access RF-03, criteria 3 to 8: the real retention job, the real storage bucket, ages moved
// with the service role. The job is global and oldest first, so every assertion is about the rows
// this file creates.

const db = adminClient();
const startedAt = new Date().toISOString();
const SECRET = "t".repeat(32);
const customerIds: string[] = [];
const orderIds: string[] = [];

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("APP_URL", "http://localhost:3001");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(async () => {
  if (orderIds.length) await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
  await db.from("automation_errors").delete().gte("created_at", startedAt).in("step", ["TEST_DATA_FORCED", "RETENTION_FAILED"]);
});

type Report = {
  unpaidAttemptsPurged: number;
  testDataPurged: { attempts: number; orders: number; customers: number; pdfs: number; failures: number };
};

async function runJob(): Promise<{ report: Report; text: string }> {
  const response = await handleRetentionJob(
    new Request("http://localhost/api/diagnostico/jobs/retention", { headers: { authorization: `Bearer ${SECRET}` } }),
    { deletion: { emailProvider: recordingEmailProvider().provider } },
  );
  expect(response.status).toBe(200);
  const text = await response.text();
  return { report: JSON.parse(text) as Report, text };
}

async function testOrder(options: Parameters<typeof createTestOrderWithRecords>[1] = {}) {
  const created = await createTestOrderWithRecords(db, options);
  customerIds.push(created.customerId);
  orderIds.push(created.orderId);
  return created;
}
const exists = async (table: "customers" | "purchase_attempts" | "orders", id: string) =>
  ((await db.from(table).select("id").eq("id", id)).data ?? []).length === 1;

describe("the retention job deletes test data", () => {
  it("the job deletes a test attempt older than 72 hours with its customer, answers, consent, order, result, delivery, token and stored PDF", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    expect(await downloadDiagnosisPdf(db, created.orderId)).not.toBeNull();

    const { report } = await runJob();
    expect(report.testDataPurged.attempts).toBeGreaterThanOrEqual(1);
    expect(report.testDataPurged.pdfs).toBeGreaterThanOrEqual(1);
    expect(report.testDataPurged.failures).toBe(0);

    expect(await exists("purchase_attempts", created.attemptId)).toBe(false);
    expect(await exists("customers", created.customerId)).toBe(false);
    expect(await exists("orders", created.orderId)).toBe(false);
    for (const table of ["results", "deliveries", "result_tokens"] as const) {
      expect((await db.from(table).select("id").eq("order_id", created.orderId)).data ?? [], table).toHaveLength(0);
    }
    expect((await db.from("answers").select("id").eq("attempt_id", created.attemptId)).data ?? []).toHaveLength(0);
    expect((await db.from("consent_records").select("id").eq("attempt_id", created.attemptId)).data ?? []).toHaveLength(0);
    expect(await downloadDiagnosisPdf(db, created.orderId)).toBeNull();
  });

  it("a real attempt older than 72 hours is not touched by the test cleanup", async () => {
    const real = await createCustomerWithAnswers(db);
    customerIds.push(real.customerId);
    await ageAttempt(db, real.attemptId, 100);
    await runJob();
    expect(await exists("purchase_attempts", real.attemptId)).toBe(true);
    expect(await exists("customers", real.customerId)).toBe(true);
    expect((await db.from("answers").select("id").eq("attempt_id", real.attemptId)).data?.length).toBe(15);
  });

  it("a test attempt that owns a paid order is kept whole", async () => {
    const created = await createTestAttemptWithAnswers(db);
    customerIds.push(created.customerId);
    const paid = await addPaidOrder(db, created.attemptId, { status: "DELIVERED" });
    orderIds.push(paid.orderId);
    await ageAttempt(db, created.attemptId, 200);
    await runJob();
    expect(await exists("purchase_attempts", created.attemptId)).toBe(true);
    expect(await exists("orders", paid.orderId)).toBe(true);
  });

  it("a customer with a test attempt and a real attempt keeps the customer record and the real attempt", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const real = await createAttempt(db, created.customerId);
    await runJob();
    expect(await exists("purchase_attempts", created.attemptId)).toBe(false);
    expect(await exists("orders", created.orderId)).toBe(false);
    expect(await exists("customers", created.customerId)).toBe(true);
    expect(await exists("purchase_attempts", real.id)).toBe(true);
  });

  it("a test attempt of 71 hours is not deleted and one of 73 hours is", async () => {
    const young = await testOrder({ hoursAgo: 71 });
    const old = await testOrder({ hoursAgo: 73 });
    await runJob();
    expect(await exists("purchase_attempts", young.attemptId)).toBe(true);
    expect(await exists("orders", young.orderId)).toBe(true);
    expect(await exists("purchase_attempts", old.attemptId)).toBe(false);
  });

  it("the result link of a deleted test order is invalid", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    expect(await findResultToken(db, created.token!)).not.toBeNull();
    await runJob();
    expect(await loadResultByToken(db, created.token!)).toEqual({ state: "invalid" });
  });

  it("the job answer carries the counts of the test cleanup and no content", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const { report, text } = await runJob();
    expect(Object.keys(report.testDataPurged).sort()).toEqual(["attempts", "customers", "failures", "orders", "pdfs"]);
    for (const personal of [created.email, created.customerId, created.attemptId, created.orderId, created.token!]) {
      expect(text).not.toContain(personal);
    }
  });

  it("a second run changes nothing", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    await runJob();
    expect(await exists("purchase_attempts", created.attemptId)).toBe(false);
    const { report } = await runJob();
    expect(report.testDataPurged).toEqual({ attempts: 0, orders: 0, customers: 0, pdfs: 0, failures: 0 });
  });
});

describe("orders in flight and failures", () => {
  it("a test order still PROCESSING at 73 hours is deferred and deleted by the next run once it is DELIVERED", async () => {
    const created = await testOrder({ hoursAgo: 73, status: "PROCESSING" });
    await runJob();
    expect(await exists("orders", created.orderId)).toBe(true);
    await db.from("orders").update({ status: "DELIVERED" }).eq("id", created.orderId);
    await runJob();
    expect(await exists("orders", created.orderId)).toBe(false);
    expect(await exists("purchase_attempts", created.attemptId)).toBe(false);
  });

  it("a test order still PROCESSING at 97 hours is deleted and one TEST_DATA_FORCED error is recorded", async () => {
    const before = new Date().toISOString();
    const created = await testOrder({ hoursAgo: 97, status: "PROCESSING" });
    await runJob();
    expect(await exists("orders", created.orderId)).toBe(false);
    const { data: errors } = await db.from("automation_errors").select("step, order_id, context, message").eq("step", "TEST_DATA_FORCED").gte("created_at", before);
    expect((errors ?? []).length).toBeGreaterThanOrEqual(1);
    for (const error of errors ?? []) {
      expect(error.order_id).toBeNull();
      expect(Object.keys(error.context as object)).toEqual(["count"]);
    }
  });

  it("a failure removing the PDFs leaves every row in place, counts one failure, and the next run finishes", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const report = await runRetention(db, {
      deps: { emailProvider: recordingEmailProvider().provider },
      testData: {
        removePdfs: async () => {
          throw new Error("storage down");
        },
      },
    });
    expect(report.testDataPurged.failures).toBe(1);
    expect(report.testDataPurged.attempts).toBe(0);
    expect(await exists("purchase_attempts", created.attemptId)).toBe(true);
    expect(await exists("orders", created.orderId)).toBe(true);
    expect(await downloadDiagnosisPdf(db, created.orderId)).not.toBeNull();

    await runJob();
    expect(await exists("purchase_attempts", created.attemptId)).toBe(false);
    expect(await downloadDiagnosisPdf(db, created.orderId)).toBeNull();
  });

  it("a failure in the test cleanup does not stop the other retention steps", async () => {
    const created = await testOrder({ hoursAgo: 73 });
    const unpaid = await createCustomerWithAnswers(db);
    customerIds.push(unpaid.customerId);
    await expireAttempt(db, unpaid.attemptId);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const report = await runRetention(db, {
      deps: { emailProvider: recordingEmailProvider().provider },
      testData: {
        removePdfs: async () => {
          throw new Error("storage down");
        },
      },
    });
    expect(report.testDataPurged.failures).toBe(1);
    expect(report.unpaidAttemptsPurged).toBeGreaterThanOrEqual(1);
    expect(await exists("purchase_attempts", unpaid.attemptId)).toBe(false);
    expect(await exists("purchase_attempts", created.attemptId)).toBe(true);
    const { data: errors } = await db.from("automation_errors").select("message, context").eq("step", "RETENTION_FAILED").gte("created_at", startedAt);
    expect((errors ?? []).some((error) => error.message === "Test data could not be removed (STORAGE).")).toBe(true);
  });

  it("the plan respects the batch size it is given, oldest first", async () => {
    const oldest = await testOrder({ hoursAgo: 5000, records: false });
    const middle = await testOrder({ hoursAgo: 4999, records: false });
    const newest = await testOrder({ hoursAgo: 4998, records: false });
    const { data } = await db.rpc("test_data_plan", { p_limit: 2, p_hours: 72, p_grace_hours: 24 });
    const attempts = (data as unknown as { attempts: string[] }).attempts;
    expect(attempts).toHaveLength(2);
    expect(attempts).not.toContain(newest.attemptId);
    expect([oldest.attemptId, middle.attemptId].some((id) => attempts.includes(id))).toBe(true);
  });
});
