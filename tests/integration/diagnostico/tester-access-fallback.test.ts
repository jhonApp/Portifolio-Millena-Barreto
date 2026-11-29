import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { adminClient } from "./helpers";

// RF-01: a failure while marking or recording never opens the access. The first tester-aware
// creation throws; the route must register a normal attempt instead.

const calls: Array<{ isTest?: boolean; checkResult?: string | null }> = [];
let failTesterCreate = true;
let failTesterLimiter = false;

vi.mock("@/lib/diagnostico/attempts", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/diagnostico/attempts")>();
  return {
    ...original,
    hitRateLimit: async (db: unknown, key: string, windowSeconds: number, max: number) => {
      if (failTesterLimiter && key.startsWith("tester:")) throw new Error("simulated limiter failure");
      return original.hitRateLimit(db as never, key, windowSeconds, max);
    },
    createAttempt: async (db: unknown, input: { isTest?: boolean; checkResult?: string | null }) => {
      calls.push({ isTest: input.isTest, checkResult: input.checkResult });
      if (failTesterCreate && input.checkResult) throw new Error("simulated failure writing the check");
      return original.createAttempt(db as never, input as never);
    },
  };
});

const SECRET = "f".repeat(40);
const db = adminClient();
const startedAt = new Date().toISOString();
const emails: string[] = [];
let saved: Record<string, string | undefined>;

async function register(teste: string) {
  const { POST } = await import("@/app/api/diagnostico/attempts/route");
  const email = `fallback-${randomUUID()}@example.com`;
  emails.push(email);
  process.env.TESTER_ACCESS_EMAILS = email;
  const n = () => Math.floor(Math.random() * 250) + 1;
  return POST(
    new Request("http://localhost/api/diagnostico/attempts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `10.${n()}.${n()}.${n()}` },
      body: JSON.stringify({
        fullName: "Maria Souza",
        email,
        whatsapp: "(11) 91234-5678",
        deliveryPreference: "email",
        consent: true,
        idempotencyKey: randomUUID(),
        teste,
      }),
    }),
  );
}

beforeEach(() => {
  calls.length = 0;
  failTesterCreate = true;
  failTesterLimiter = false;
  saved = { s: process.env.TESTER_ACCESS_SECRET, e: process.env.TESTER_ACCESS_EMAILS };
  process.env.TESTER_ACCESS_SECRET = SECRET;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  if (saved.s === undefined) delete process.env.TESTER_ACCESS_SECRET;
  else process.env.TESTER_ACCESS_SECRET = saved.s;
  if (saved.e === undefined) delete process.env.TESTER_ACCESS_EMAILS;
  else process.env.TESTER_ACCESS_EMAILS = saved.e;
  vi.restoreAllMocks();
});
afterAll(async () => {
  if (emails.length) await db.from("customers").delete().in("email", emails);
  await db.from("tester_access_checks").delete().gte("checked_at", startedAt);
  await db.from("rate_limits").delete().like("key", "tester:%");
  await db.from("rate_limits").delete().like("key", "attempt:%");
});

describe("tester access failure fallback", () => {
  it("a failure writing the check falls back to a normal attempt and never to a test", async () => {
    const response = await register(SECRET);
    expect(response.status).toBe(201);
    const { attemptId } = await response.json();
    const { data } = await db.from("purchase_attempts").select("is_test").eq("id", attemptId).single();
    expect(data?.is_test).toBe(false);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual({ isTest: true, checkResult: "accepted" });
    expect(calls[1].isTest ?? false).toBe(false);
    expect(calls[1].checkResult ?? null).toBeNull();
  });

  it("a tester limiter failure is treated as limited", async () => {
    failTesterCreate = false;
    failTesterLimiter = true;
    const response = await register(SECRET);
    expect(response.status).toBe(201);
    const { attemptId } = await response.json();
    const { data } = await db.from("purchase_attempts").select("is_test").eq("id", attemptId).single();
    expect(data?.is_test).toBe(false);
    const { data: checks } = await db.from("tester_access_checks").select("result").eq("attempt_id", attemptId);
    expect(checks?.map((c) => c.result)).toEqual(["limited"]);
  });
});
