import { afterAll, describe, expect, it, vi } from "vitest";
import { generateDiagnosis } from "@/lib/diagnostico/generation";
import { downloadDiagnosisPdf, diagnosisPdfPath, DIAGNOSIS_BUCKET } from "@/lib/diagnostico/diagnosis-storage";
import { createTestOrder } from "@/lib/diagnostico/test-order";
import { adminClient, createApprovedOrder, createTestAttemptWithAnswers, readPdf } from "./helpers";
import { RENDER_TEST_TIMEOUT_MS } from "../../setup/timeouts";

// RF-02 (tester access), criterion 3: a test order goes through the real generation and gets the
// same kind of diagnosis as a real order with the same answers. The diagnosis picks some texts from
// a seed of the attempt, so two attempts agree on the scores and the structure, not on every word.

vi.setConfig({ testTimeout: RENDER_TEST_TIMEOUT_MS });

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];

const hookless = { onDiagnosisReady: async () => {} };

async function runBoth() {
  const real = await createApprovedOrder(db, { name: "Maria Teste Silva", choose: () => 0 });
  customerIds.push(real.customerId);
  orderIds.push(real.orderId);

  const attempt = await createTestAttemptWithAnswers(db);
  customerIds.push(attempt.customerId);
  const { orderId } = await createTestOrder(db, attempt.attemptId, async () => {});
  orderIds.push(orderId);

  for (const id of [real.orderId, orderId]) {
    const outcome = await generateDiagnosis(db, id, { deps: hookless });
    expect(["generated", "already_generated"]).toContain(outcome.result);
  }
  const { data: realResult } = await db.from("results").select("*").eq("order_id", real.orderId).single();
  const { data: testResult } = await db.from("results").select("*").eq("order_id", orderId).single();
  return { real: { ...real, result: realResult! }, test: { orderId, result: testResult! } };
}

afterAll(async () => {
  if (orderIds.length) await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

describe("generation of a test order", () => {
  it("a test order and a real order with the same answers get the same scores, styles and diagnosis", async () => {
    const { real, test } = await runBoth();
    expect(test.result.points).toEqual(real.result.points);
    expect(test.result.predominant_style).toBe(real.result.predominant_style);
    expect(test.result.secondary_style).toBe(real.result.secondary_style);

    const shape = (content: unknown) => {
      const value = content as { predominant: { label: string }; secondary: { label: string }; blocks: { paragraphs?: unknown[] }[] };
      return {
        predominant: value.predominant.label,
        secondary: value.secondary.label,
        blocks: value.blocks.length,
      };
    };
    expect(shape(test.result.content)).toEqual(shape(real.result.content));

    const { data: order } = await db.from("orders").select("status, is_test").eq("id", test.orderId).single();
    expect(order?.is_test).toBe(true);
    expect(["PROCESSING", "DELIVERED", "APPROVED"]).toContain(order?.status);
  });

  it("the PDF of a test order is stored and has the same parts as a real one", async () => {
    const { real, test } = await runBoth();
    const realPdf = await readPdf((await downloadDiagnosisPdf(db, real.orderId))!);
    const testPdf = await readPdf((await downloadDiagnosisPdf(db, test.orderId))!);
    expect(test.result.pdf_path).not.toBeNull();
    expect(testPdf.pages.length).toBeGreaterThanOrEqual(6);
    expect(testPdf.pages.length).toBe(realPdf.pages.length);
    expect(testPdf.width).toBe(realPdf.width);
    expect(testPdf.height).toBe(realPdf.height);
    expect(testPdf.pages[0]).toContain("Maria");
    expect(testPdf.bytes).toBeLessThanOrEqual(2 * 1024 * 1024);
  });
});
