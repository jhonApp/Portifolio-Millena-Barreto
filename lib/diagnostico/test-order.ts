import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { recordAutomationError } from "./automation-errors";
import { PRICE_CENTS } from "./constants";
import type { Database } from "./database.types";
import { startGeneration as defaultStartGeneration } from "./generation-hook";
import { generateResultToken, hashToken } from "./result-token";

type Db = SupabaseClient<Database>;

export type TestOrderErrorCode = "ATTEMPT_NOT_FOUND" | "ANSWERS_INCOMPLETE" | "NOT_A_TEST" | "CHECKOUT_CONFLICT";

export class TestOrderError extends Error {
  code: TestOrderErrorCode;

  constructor(code: TestOrderErrorCode) {
    super(code);
    this.name = "TestOrderError";
    this.code = code;
  }
}

// The SQL function raises these names; NOT_A_TEST_ATTEMPT is reported as NOT_A_TEST.
const SQL_ERRORS: [string, TestOrderErrorCode][] = [
  ["ATTEMPT_NOT_FOUND", "ATTEMPT_NOT_FOUND"],
  ["ANSWERS_INCOMPLETE", "ANSWERS_INCOMPLETE"],
  ["NOT_A_TEST_ATTEMPT", "NOT_A_TEST"],
  ["CHECKOUT_CONFLICT", "CHECKOUT_CONFLICT"],
];

/** The tester mark of an attempt (RF-01). Read on the server only; never sent to the browser. */
export async function isTestAttempt(db: Db, attemptId: string): Promise<boolean> {
  const { data, error } = await db
    .from("purchase_attempts")
    .select("is_test")
    .eq("id", attemptId)
    .maybeSingle();
  if (error) throw new Error(`isTestAttempt failed: ${error.message}`);
  return data?.is_test === true;
}

/**
 * Creates the approved order of a test attempt, with no charge. The database function decides
 * whether the attempt is a test; nothing the caller says is trusted. Only the call that creates
 * the order starts the generation, and the plain token lives in memory for that call only.
 */
export async function createTestOrder(
  db: Db,
  attemptId: string,
  startGeneration: (orderId: string, token: string) => Promise<void> = defaultStartGeneration,
): Promise<{ created: boolean; orderId: string }> {
  const token = generateResultToken();
  const { data, error } = await db.rpc("create_test_order", {
    p_attempt: attemptId,
    p_amount: PRICE_CENTS,
    p_token_hash: hashToken(token),
  });
  if (error) {
    const known = SQL_ERRORS.find(([name]) => error.message.includes(name));
    if (known) throw new TestOrderError(known[1]);
    throw new Error(`create_test_order failed: ${error.message}`);
  }
  const outcome = data as unknown as { state: "created" | "existing"; order_id: string };
  const created = outcome.state === "created";

  if (created) {
    try {
      await startGeneration(outcome.order_id, token);
    } catch (hookError) {
      // The order stays APPROVED; the existing reprocess path picks it up.
      await recordAutomationError(db, outcome.order_id, "START_GENERATION", "Starting the generation failed.", {
        reason: hookError instanceof Error ? hookError.message : "unknown",
      });
    }
  }
  return { created, orderId: outcome.order_id };
}
