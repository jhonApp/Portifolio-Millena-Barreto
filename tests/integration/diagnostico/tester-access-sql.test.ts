import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { adminClient, createAttempt, createCustomer } from "./helpers";

// RF-01: the SQL contract of migration 20260101000020_tester_access.sql.

const db = adminClient();
const startedAt = new Date().toISOString();
const customerIds: string[] = [];
const emails: string[] = [];

function rpcArgs(extra: Record<string, unknown> = {}) {
  const email = `sql-${randomUUID()}@example.com`;
  emails.push(email);
  return {
    p_name: "Maria Souza",
    p_email: email,
    p_whatsapp: "+5511912345678",
    p_preference: "email",
    p_ip_hash: "hash",
    p_idempotency_key: randomUUID(),
    p_consent_version: "v1",
    p_consent_text: "texto",
    ...extra,
  };
}

afterAll(async () => {
  if (emails.length) await db.from("customers").delete().in("email", emails);
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
  await db.from("tester_access_checks").delete().gte("checked_at", startedAt);
});

describe("tester access SQL", () => {
  it("create_purchase_attempt without the new arguments still creates a normal attempt", async () => {
    const { data, error } = await db.rpc("create_purchase_attempt", rpcArgs());
    expect(error).toBeNull();
    const { data: attempt } = await db.from("purchase_attempts").select("is_test").eq("id", data as string).single();
    expect(attempt?.is_test).toBe(false);
    const { data: checks } = await db.from("tester_access_checks").select("id").eq("attempt_id", data as string);
    expect(checks).toHaveLength(0);
  });

  it("create_purchase_attempt with is_test true and no accepted result is refused", async () => {
    const args = rpcArgs({ p_is_test: true, p_check_result: "wrong_secret" });
    const refused = await db.rpc("create_purchase_attempt", args);
    expect(refused.error).not.toBeNull();
    const noResult = await db.rpc("create_purchase_attempt", rpcArgs({ p_is_test: true }));
    expect(noResult.error).not.toBeNull();
    const { data: customers } = await db.from("customers").select("id").eq("email", args.p_email);
    expect(customers).toHaveLength(0);
  });

  it("create_purchase_attempt with an accepted result creates the test attempt and its record together", async () => {
    const { data, error } = await db.rpc("create_purchase_attempt", rpcArgs({ p_is_test: true, p_check_result: "accepted" }));
    expect(error).toBeNull();
    const { data: attempt } = await db.from("purchase_attempts").select("is_test").eq("id", data as string).single();
    expect(attempt?.is_test).toBe(true);
    const { data: checks } = await db.from("tester_access_checks").select("result").eq("attempt_id", data as string);
    expect(checks?.map((c) => c.result)).toEqual(["accepted"]);
  });

  it("is_test cannot be changed after the attempt is created", async () => {
    const customer = await createCustomer(db);
    customerIds.push(customer.id);
    const attempt = await createAttempt(db, customer.id);
    const { error } = await db.from("purchase_attempts").update({ is_test: true }).eq("id", attempt.id);
    expect(error).not.toBeNull();
    const { data } = await db.from("purchase_attempts").select("is_test").eq("id", attempt.id).single();
    expect(data?.is_test).toBe(false);
  });

  it("the check keeps its record when the attempt is deleted", async () => {
    const { data: attemptId } = await db.rpc("create_purchase_attempt", rpcArgs({ p_is_test: true, p_check_result: "accepted" }));
    const { data: attempt } = await db.from("purchase_attempts").select("customer_id").eq("id", attemptId as string).single();
    await db.from("customers").delete().eq("id", attempt!.customer_id);
    const { data: checks } = await db.from("tester_access_checks").select("attempt_id, result").eq("result", "accepted").gte("checked_at", startedAt);
    expect(checks?.some((row) => row.attempt_id === null)).toBe(true);
  });

  it("purge_tester_checks deletes records older than 30 days and keeps newer ones", async () => {
    const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    const recent = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString();
    const { data: rows } = await db
      .from("tester_access_checks")
      .insert([
        { result: "limited", checked_at: old },
        { result: "limited", checked_at: recent },
      ])
      .select("id, checked_at");
    const ids = rows!.map((row) => row.id);
    const oldId = rows!.find((row) => new Date(row.checked_at).getTime() < Date.now() - 30 * 24 * 60 * 60 * 1000)!.id;
    const { data: purged, error } = await db.rpc("purge_tester_checks", { p_limit: 1000 });
    expect(error).toBeNull();
    expect(purged).toBeGreaterThanOrEqual(1);
    const { data: left } = await db.from("tester_access_checks").select("id").in("id", ids);
    expect(left?.map((row) => row.id)).toEqual(ids.filter((id) => id !== oldId));
  });

  it("purge_tester_checks respects the batch limit", async () => {
    const old = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    await db.from("tester_access_checks").insert([
      { result: "limited", checked_at: old },
      { result: "limited", checked_at: old },
    ]);
    const { data } = await db.rpc("purge_tester_checks", { p_limit: 1 });
    expect(data).toBe(1);
  });
});
