import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { POST } from "@/app/api/diagnostico/attempts/route";
import { adminClient } from "./helpers";

// RF-01: the registration route with the tester access link, against the local database.
// The settings are set through process.env for each test and restored afterwards.

const db = adminClient();
const startedAt = new Date().toISOString();
const SECRET = "t".repeat(20) + "E".repeat(20);
const ALLOWED = `permitido-${randomUUID()}@example.com`;
const emails: string[] = [];
let saved: Record<string, string | undefined>;

function randomIp(): string {
  const n = () => Math.floor(Math.random() * 250) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

function body(overrides: Record<string, unknown> = {}) {
  const email = (overrides.email as string | undefined) ?? `normal-${randomUUID()}@example.com`;
  emails.push(email);
  return {
    fullName: "Maria Souza",
    whatsapp: "(11) 91234-5678",
    deliveryPreference: "email",
    consent: true,
    idempotencyKey: randomUUID(),
    ...overrides,
    email,
  };
}

function post(payload: unknown, ip: string = randomIp()) {
  return POST(
    new Request("http://localhost/api/diagnostico/attempts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(payload),
    }),
  );
}

async function attemptOf(response: Response) {
  const { attemptId } = await response.json();
  const { data } = await db.from("purchase_attempts").select("*").eq("id", attemptId).single();
  const { data: checks } = await db.from("tester_access_checks").select("*").eq("attempt_id", attemptId);
  return { attemptId: attemptId as string, attempt: data!, checks: checks ?? [] };
}

beforeEach(() => {
  saved = { s: process.env.TESTER_ACCESS_SECRET, e: process.env.TESTER_ACCESS_EMAILS };
  process.env.TESTER_ACCESS_SECRET = SECRET;
  process.env.TESTER_ACCESS_EMAILS = ` ${ALLOWED.toUpperCase()} , other-listed@example.com`;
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

describe("registration with the tester access link", () => {
  it("an allowed e-mail with the right secret creates a test attempt and an accepted record", async () => {
    const response = await post(body({ email: ALLOWED, teste: SECRET }));
    expect(response.status).toBe(201);
    const { attempt, checks } = await attemptOf(response);
    expect(attempt.is_test).toBe(true);
    expect(checks).toHaveLength(1);
    expect(checks[0].result).toBe("accepted");
  });

  it("a test registration answers like a normal one", async () => {
    const test = await post(body({ email: ALLOWED, teste: SECRET }));
    const normal = await post(body());
    expect(test.status).toBe(normal.status);
    expect(Object.keys(await test.clone().json())).toEqual(Object.keys(await normal.clone().json()));
    const shape = (cookie: string | null) => (cookie ?? "").replace(/=[^;]*/, "=<value>");
    expect(shape(test.headers.get("set-cookie"))).toBe(shape(normal.headers.get("set-cookie")));
    const names = (r: Response) => {
      const out: string[] = [];
      r.headers.forEach((_v, k) => out.push(k));
      return out.sort();
    };
    expect(names(test)).toEqual(names(normal));
  });

  it("an e-mail outside the list creates a normal attempt and an email_not_allowed record", async () => {
    const { attempt, checks } = await attemptOf(await post(body({ teste: SECRET })));
    expect(attempt.is_test).toBe(false);
    expect(checks.map((c) => c.result)).toEqual(["email_not_allowed"]);
  });

  it("a wrong secret with an allowed e-mail creates a normal attempt and a wrong_secret record", async () => {
    const { attempt, checks } = await attemptOf(await post(body({ email: ALLOWED, teste: "wrong" })));
    expect(attempt.is_test).toBe(false);
    expect(checks.map((c) => c.result)).toEqual(["wrong_secret"]);
  });

  it("no parameter creates a normal attempt and no record", async () => {
    const { attempt, checks } = await attemptOf(await post(body({ email: ALLOWED })));
    expect(attempt.is_test).toBe(false);
    expect(checks).toHaveLength(0);
  });

  it("a malformed or very long parameter is a wrong secret and never a 400", async () => {
    for (const teste of [123, { a: 1 }, ["x"], "z".repeat(5000)]) {
      const response = await post(body({ email: ALLOWED, teste }));
      expect(response.status).toBe(201);
      const { attempt } = await attemptOf(response);
      expect(attempt.is_test).toBe(false);
    }
  });

  it("with the secret missing every registration is normal and nothing is accepted", async () => {
    delete process.env.TESTER_ACCESS_SECRET;
    const { attempt, checks } = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
    expect(attempt.is_test).toBe(false);
    expect(checks.map((c) => c.result)).toEqual(["not_configured"]);
  });

  it("with the list empty every registration is normal and nothing is accepted", async () => {
    process.env.TESTER_ACCESS_EMAILS = " , ";
    const { attempt, checks } = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
    expect(attempt.is_test).toBe(false);
    expect(checks.map((c) => c.result)).toEqual(["not_configured"]);
  });

  it("a secret shorter than 32 characters turns the access off", async () => {
    process.env.TESTER_ACCESS_SECRET = "short-secret";
    const { attempt, checks } = await attemptOf(await post(body({ email: ALLOWED, teste: "short-secret" })));
    expect(attempt.is_test).toBe(false);
    expect(checks.map((c) => c.result)).toEqual(["not_configured"]);
  });

  it("the same allowed e-mail registers four test attempts with no use limit", async () => {
    for (let i = 0; i < 4; i++) {
      const { attempt } = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
      expect(attempt.is_test).toBe(true);
    }
  });

  it("after the secret changes the old link is normal and earlier test attempts keep their mark", async () => {
    const first = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
    process.env.TESTER_ACCESS_SECRET = "n".repeat(40);
    const second = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
    expect(second.attempt.is_test).toBe(false);
    const { data } = await db.from("purchase_attempts").select("is_test").eq("id", first.attemptId).single();
    expect(data?.is_test).toBe(true);
  });

  it("the eleventh registration with the parameter gets the normal 429 and a limited record without an attempt", async () => {
    const ip = randomIp();
    for (let i = 0; i < 10; i++) {
      expect((await post(body({ teste: "wrong" }), ip)).status).toBe(201);
    }
    const eleventh = await post(body({ email: ALLOWED, teste: SECRET }), ip);
    expect(eleventh.status).toBe(429);
    expect((await eleventh.json()).error.code).toBe("RATE_LIMITED");
    const { data } = await db
      .from("tester_access_checks")
      .select("result, attempt_id")
      .eq("result", "limited")
      .gte("checked_at", startedAt);
    expect(data?.length).toBeGreaterThanOrEqual(1);
    expect(data!.every((row) => row.attempt_id === null)).toBe(true);
  });

  it("the tester limit counts only requests that carry the parameter", async () => {
    const countTesterKeys = async () => {
      const { data } = await db.from("rate_limits").select("key").like("key", "tester:%");
      return (data ?? []).length;
    };
    const before = await countTesterKeys();
    const ip = randomIp();
    for (let i = 0; i < 3; i++) await post(body(), ip);
    expect(await countTesterKeys()).toBe(before);
    await post(body({ teste: "wrong" }), ip);
    expect(await countTesterKeys()).toBe(before + 1);
  });

  it("a replay of the same idempotency key records nothing new", async () => {
    const payload = body({ email: ALLOWED, teste: SECRET });
    const first = await post(payload);
    const second = await post(payload);
    expect(second.status).toBe(200);
    const { attemptId } = await first.json();
    const { data } = await db.from("tester_access_checks").select("id").eq("attempt_id", attemptId);
    expect(data).toHaveLength(1);
  });

  it("a check record holds only id, time, result and attempt", async () => {
    const { checks } = await attemptOf(await post(body({ email: ALLOWED, teste: SECRET })));
    expect(Object.keys(checks[0]).sort()).toEqual(["attempt_id", "checked_at", "id", "result"]);
  });

  it("no record or response contains the secret or the typed e-mail", async () => {
    const response = await post(body({ email: ALLOWED, teste: SECRET }));
    const text = await response.clone().text();
    const { checks } = await attemptOf(response);
    expect(text).not.toContain(SECRET);
    expect(JSON.stringify(checks)).not.toContain(SECRET);
    expect(JSON.stringify(checks).toLowerCase()).not.toContain(ALLOWED.toLowerCase());
  });

  it("the secret is not in the response, the cookie or any logged line", async () => {
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(" "));
      });
    }
    const response = await post(body({ email: ALLOWED, teste: SECRET }));
    await post(body({ email: ALLOWED, teste: SECRET.slice(1) }));
    expect(response.headers.get("set-cookie") ?? "").not.toContain(SECRET);
    expect(await response.text()).not.toContain(SECRET);
    expect(lines.join("\n")).not.toContain(SECRET);
  });
});
