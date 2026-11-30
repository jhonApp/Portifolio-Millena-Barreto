import { afterAll, describe, expect, it, vi } from "vitest";
import { POST as testRoute } from "@/app/api/diagnostico/checkout/test/route";
import { handleTestCheckout } from "@/app/api/diagnostico/checkout/test/handler";
import { ATTEMPT_COOKIE, signAttemptId } from "@/lib/diagnostico/attempt-session";
import { adminClient, createTestAttemptWithAnswers } from "./helpers";

// RF-02 (tester access): the route that approves a test order without a payment.

const db = adminClient();
const customerIds: string[] = [];
const attemptIds: string[] = [];

const cookieFor = (attemptId: string) => `${ATTEMPT_COOKIE}=${signAttemptId(attemptId)}`;

function request(cookie?: string, body?: string) {
  return new Request("http://localhost/api/diagnostico/checkout/test", {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body,
  });
}

async function fixture(options: Parameters<typeof createTestAttemptWithAnswers>[1] = {}) {
  const created = await createTestAttemptWithAnswers(db, options);
  customerIds.push(created.customerId);
  attemptIds.push(created.attemptId);
  return created;
}

function recorder() {
  const calls: { orderId: string; token: string }[] = [];
  return { calls, startGeneration: async (orderId: string, token: string) => void calls.push({ orderId, token }) };
}

afterAll(async () => {
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
  if (attemptIds.length) {
    await db.from("rate_limits").delete().in("key", attemptIds.map((id) => `checkout:${id}`));
  }
});

describe("POST /api/diagnostico/checkout/test", () => {
  it("a test attempt gets an approved order and the gateway is never called", async () => {
    const { attemptId } = await fixture();
    const { startGeneration } = recorder();
    const response = await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration });
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toMatchObject({ state: "approved", created: true });
    expect(Object.keys(body).sort()).toEqual(["created", "orderId", "state"]);

    // No provider is configured for this call: a charge could not have been created.
    const { data: payments } = await db.from("payments").select("id").eq("order_id", body.orderId);
    expect(payments).toHaveLength(0);
  });

  it("the order is APPROVED with is_test true, no payment row and one token", async () => {
    const { attemptId } = await fixture();
    const { startGeneration } = recorder();
    const body = await (await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration })).json();
    const { data: order } = await db.from("orders").select("*").eq("id", body.orderId).single();
    expect(order).toMatchObject({ status: "APPROVED", is_test: true, amount_cents: 990, attempt_id: attemptId });
    const { data: tokens } = await db.from("result_tokens").select("id").eq("order_id", body.orderId);
    expect(tokens).toHaveLength(1);
  });

  it("the generation starts once for a new test order", async () => {
    const { attemptId } = await fixture();
    const { calls, startGeneration } = recorder();
    const body = await (await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration })).json();
    expect(calls).toHaveLength(1);
    expect(calls[0].orderId).toBe(body.orderId);
    expect(calls[0].token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("the same request five times creates one order and one generation", async () => {
    const { attemptId } = await fixture();
    const { calls, startGeneration } = recorder();
    const responses = [];
    for (let i = 0; i < 5; i++) responses.push(await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration }));
    expect(responses.map((r) => r.status)).toEqual([201, 200, 200, 200, 200]);
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  it("a normal attempt gets NOT_A_TEST and no order is created", async () => {
    const { attemptId } = await fixture({ isTest: false });
    const { calls, startGeneration } = recorder();
    const response = await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration });
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("NOT_A_TEST");
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it("a normal attempt calling the test route by hand creates nothing", async () => {
    const { attemptId } = await fixture({ isTest: false });
    // Whatever the body claims, the database decides.
    const response = await testRoute(request(cookieFor(attemptId), JSON.stringify({ isTest: true, is_test: true, teste: "x" })));
    expect(response.status).toBe(409);
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(0);
    const { data: attempt } = await db.from("purchase_attempts").select("is_test").eq("id", attemptId).single();
    expect(attempt?.is_test).toBe(false);
  });

  it("the test route without a cookie answers 403 and creates nothing", async () => {
    const before = await db.from("orders").select("id", { count: "exact", head: true });
    const response = await testRoute(request());
    expect(response.status).toBe(403);
    const forged = await testRoute(request(`${ATTEMPT_COOKIE}=forged`));
    expect(forged.status).toBe(403);
    const after = await db.from("orders").select("id", { count: "exact", head: true });
    expect(after.count).toBe(before.count);
  });

  it("fewer than 15 answers answers 409 and creates nothing", async () => {
    const { attemptId } = await fixture({ answers: 14 });
    const response = await handleTestCheckout(request(cookieFor(attemptId)), recorder());
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("ANSWERS_INCOMPLETE");
    const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attemptId);
    expect(orders).toHaveLength(0);
  });

  it("the answer carries no mark, no secret and no e-mail", async () => {
    const { attemptId, email } = await fixture();
    const text = await (await handleTestCheckout(request(cookieFor(attemptId)), recorder())).text();
    expect(text).not.toContain(email);
    expect(text).not.toMatch(/is_test|isTest|teste|secret/i);
  });

  it("the route is rate limited per attempt", async () => {
    const { attemptId } = await fixture();
    const { startGeneration } = recorder();
    let last = 0;
    for (let i = 0; i < 31; i++) {
      last = (await handleTestCheckout(request(cookieFor(attemptId)), { startGeneration })).status;
    }
    expect(last).toBe(429);
  });

  it("a failure starting the generation leaves the order APPROVED and records an automation error", async () => {
    const { attemptId } = await fixture();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleTestCheckout(request(cookieFor(attemptId)), {
      startGeneration: async () => {
        throw new Error("render exploded");
      },
    });
    spy.mockRestore();
    expect(response.status).toBe(201);
    const { orderId } = await response.json();
    const { data: order } = await db.from("orders").select("status").eq("id", orderId).single();
    expect(order?.status).toBe("APPROVED");
    const { data: errors } = await db.from("automation_errors").select("step").eq("order_id", orderId);
    expect(errors?.map((e) => e.step)).toContain("START_GENERATION");
  });
});
