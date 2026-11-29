import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TESTER_ACCESS, type TesterCheckResult } from "./constants";
import type { Database } from "./database.types";
import { TESTER_PARAM } from "./tester-param";

type Db = SupabaseClient<Database>;
export type TesterConfig = { secret: string; emails: string[] };

/**
 * The `teste` parameter of a registration body, or null when there is none. It is read outside the
 * form schema (Zod strips unknown keys) and never fails: a non-string or empty value means "no
 * parameter", so the response cannot differ from a normal registration.
 */
export function readTesterParam(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const value = (body as Record<string, unknown>)[TESTER_PARAM];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Constant-time comparison: both sides are hashed first, so the buffers always have the same length. */
export function secretMatches(candidate: string, secret: string): boolean {
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/**
 * The result of one check of the test parameter, or null when there is no parameter (no check, no
 * record). Precedence: not configured, limited, wrong secret, e-mail not allowed, accepted.
 */
export function evaluateTesterAccess(input: {
  param: string | null;
  email: string;
  limited: boolean;
  config: TesterConfig | null;
}): TesterCheckResult | null {
  if (input.param === null) return null;
  if (!input.config) return "not_configured";
  if (input.limited) return "limited";
  if (input.param.length > TESTER_ACCESS.PARAM_MAX_LENGTH) return "wrong_secret";
  if (!secretMatches(input.param, input.config.secret)) return "wrong_secret";
  if (!input.config.emails.includes(input.email.trim().toLowerCase())) return "email_not_allowed";
  return "accepted";
}

/** Best-effort record of a check that created no attempt. Never throws. */
export async function recordTesterCheck(
  db: Db,
  result: TesterCheckResult,
  attemptId: string | null,
): Promise<void> {
  try {
    const { error } = await db.from("tester_access_checks").insert({ result, attempt_id: attemptId });
    if (error) console.error("tester access: a check could not be recorded");
  } catch {
    console.error("tester access: a check could not be recorded");
  }
}
