import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { POST as register } from "@/app/api/diagnostico/attempts/route";
import { handleTestCheckout } from "@/app/api/diagnostico/checkout/test/handler";
import { isTestAttempt } from "@/lib/diagnostico/test-order";
import { adminClient, fillAnswersWith } from "./helpers";

// Hand-off of RF-02 as the consumer of RF-01 (the tester mark of an attempt). The real registration
// route of RF-01 creates the attempt; the real test route of RF-02 reads its mark. Nothing between
// them is mocked. The answers are written straight to the table (fillAnswersWith), as the other
// hand-off tests of the project do for the 15 steps.

const db = adminClient();
const SECRET = "h".repeat(20) + "O".repeat(20);
const ALLOWED = `permitido-${randomUUID()}@example.com`;
const emails: string[] = [];
const attemptIds: string[] = [];
let saved: Record<string, string | undefined>;

function randomIp(): string {
  const n = () => Math.floor(Math.random() * 250) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

async function registerWith(email: string, teste?: string) {
  emails.push(email);
  const response = await register(
    new Request("http://localhost/api/diagnostico/attempts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": randomIp() },
      body: JSON.stringify({
        fullName: "Maria Souza",
        email,
        whatsapp: "(11) 91234-5678",
        deliveryPreference: "email",
        consent: true,
        idempotencyKey: randomUUID(),
        ...(teste === undefined ? {} : { teste }),
      }),
    }),
  );
  expect(response.status).toBe(201);
  const { attemptId } = await response.json();
  attemptIds.push(attemptId);
  await fillAnswersWith(db, attemptId, () => 0);
  return { attemptId: attemptId as string, cookie: (response.headers.get("set-cookie") ?? "").split(";")[0] };
}

function testRoute(cookie: string) {
  const calls: string[] = [];
  const response = handleTestCheckout(
    new Request("http://localhost/api/diagnostico/checkout/test", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
    }),
    { startGeneration: async (orderId) => void calls.push(orderId) },
  );
  return { response, calls };
}

beforeEach(() => {
  saved = { s: process.env.TESTER_ACCESS_SECRET, e: process.env.TESTER_ACCESS_EMAILS };
  process.env.TESTER_ACCESS_SECRET = SECRET;
  process.env.TESTER_ACCESS_EMAILS = ALLOWED;
});
afterEach(() => {
  if (saved.s === undefined) delete process.env.TESTER_ACCESS_SECRET;
  else process.env.TESTER_ACCESS_SECRET = saved.s;
  if (saved.e === undefined) delete process.env.TESTER_ACCESS_EMAILS;
  else process.env.TESTER_ACCESS_EMAILS = saved.e;
});
afterAll(async () => {
  if (emails.length) await db.from("customers").delete().in("email", emails);
  await db.from("tester_access_checks").delete().gte("checked_at", new Date(Date.now() - 3600_000).toISOString()).is("attempt_id", null);
  await db.from("rate_limits").delete().like("key", "tester:%");
  await db.from("rate_limits").delete().like("key", "attempt:%");
  if (attemptIds.length) await db.from("rate_limits").delete().in("key", attemptIds.map((id) => `checkout:${id}`));
});

describe("RF-01 to RF-02 hand-off", () => {
  it("an attempt registered through the real RF-01 route with the secret and an allowed e-mail gets a test order and the test screen", async () => {
    const { attemptId, cookie } = await registerWith(ALLOWED, SECRET);
    // The page decision of the checkout reads the mark RF-01 wrote.
    expect(await isTestAttempt(db, attemptId)).toBe(true);

    const { response, calls } = testRoute(cookie);
    const answer = await response;
    expect(answer.status).toBe(201);
    const { orderId } = await answer.json();
    const { data: order } = await db.from("orders").select("*").eq("id", orderId).single();
    expect(order).toMatchObject({ attempt_id: attemptId, status: "APPROVED", is_test: true });
    const { data: payments } = await db.from("payments").select("id").eq("order_id", orderId);
    expect(payments).toHaveLength(0);
    expect(calls).toEqual([orderId]);
  });

  it("an attempt registered through the real RF-01 route without the secret or with another e-mail is refused by the test route and gets the normal checkout", async () => {
    const wrongSecret = await registerWith(ALLOWED, "wrong-secret");
    const noParameter = await registerWith(ALLOWED);
    const otherEmail = await registerWith(`normal-${randomUUID()}@example.com`, SECRET);
    for (const attempt of [wrongSecret, noParameter, otherEmail]) {
      expect(await isTestAttempt(db, attempt.attemptId)).toBe(false);
      const { response, calls } = testRoute(attempt.cookie);
      const answer = await response;
      expect(answer.status).toBe(409);
      expect((await answer.json()).error.code).toBe("NOT_A_TEST");
      expect(calls).toHaveLength(0);
      const { data: orders } = await db.from("orders").select("id").eq("attempt_id", attempt.attemptId);
      expect(orders).toHaveLength(0);
    }
  });
});
