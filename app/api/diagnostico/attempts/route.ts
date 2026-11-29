import { attemptCookie } from "@/lib/diagnostico/attempt-session";
import { createAttempt, findAttemptByIdempotencyKey, hitRateLimit } from "@/lib/diagnostico/attempts";
import { CONSENT_TEXT, CONSENT_VERSION } from "@/lib/diagnostico/consent";
import { TESTER_ACCESS } from "@/lib/diagnostico/constants";
import { ConfigError, getTesterAccessConfig } from "@/lib/diagnostico/env";
import { ApiError, apiError } from "@/lib/diagnostico/errors";
import { clientIpHash } from "@/lib/diagnostico/request-ip";
import { customerFormSchema } from "@/lib/diagnostico/schemas/customer";
import { getSupabaseAdmin } from "@/lib/diagnostico/supabase-server";
import { evaluateTesterAccess, readTesterParam, recordTesterCheck } from "@/lib/diagnostico/tester-access";
import { parseInput, readJson } from "@/lib/diagnostico/validation";

export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;
const RATE_LIMIT_MAX = 10;

function attemptResponse(attemptId: string, status: 200 | 201): Response {
  return new Response(JSON.stringify({ attemptId }), {
    status,
    headers: { "Content-Type": "application/json", "Set-Cookie": attemptCookie(attemptId) },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const raw = await readJson(request);
    const parsed = parseInput(customerFormSchema, raw);
    if (!parsed.ok) {
      return apiError("VALIDATION_ERROR", "Dados inválidos.", 400, (parsed as { fields: Record<string, string[]> }).fields);
    }
    const data = (parsed as { data: ReturnType<typeof customerFormSchema.parse> }).data;
    const db = getSupabaseAdmin();

    // Replay of the same submission: return the original attempt, do not count against the limit.
    const existing = await findAttemptByIdempotencyKey(db, data.idempotencyKey);
    if (existing) return attemptResponse(existing, 200);

    const ipHash = clientIpHash(request);

    // RF-01: the tester limit runs before the normal one, so the 11th registration with the
    // parameter is recorded as limited even though the normal limit answers it.
    const testerParam = readTesterParam(raw);
    const testerConfig = getTesterAccessConfig();
    let testerLimited = false;
    if (testerParam !== null && testerConfig) {
      try {
        testerLimited = !(await hitRateLimit(
          db,
          `tester:${ipHash}`,
          TESTER_ACCESS.RATE_LIMIT_WINDOW_SECONDS,
          TESTER_ACCESS.RATE_LIMIT_MAX,
        ));
      } catch {
        testerLimited = true;
      }
    }

    const allowed = await hitRateLimit(db, `attempt:${ipHash}`, RATE_LIMIT_WINDOW_SECONDS, RATE_LIMIT_MAX);
    if (!allowed) {
      if (testerParam !== null) {
        const result = evaluateTesterAccess({ param: testerParam, email: data.email, limited: true, config: testerConfig });
        if (result) await recordTesterCheck(db, result, null);
      }
      const retryAfter = RATE_LIMIT_WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % RATE_LIMIT_WINDOW_SECONDS);
      const response = apiError("RATE_LIMITED", "Muitas tentativas. Aguarde alguns minutos e tente de novo.", 429);
      response.headers.set("Retry-After", String(retryAfter));
      return response;
    }

    const check = evaluateTesterAccess({
      param: testerParam,
      email: data.email,
      limited: testerLimited,
      config: testerConfig,
    });
    const base = {
      fullName: data.fullName,
      email: data.email,
      whatsapp: data.whatsapp,
      deliveryPreference: data.deliveryPreference,
      ipHash,
      idempotencyKey: data.idempotencyKey,
      consentVersion: CONSENT_VERSION,
      consentText: CONSENT_TEXT,
    };
    let result: { attemptId: string; created: boolean };
    try {
      result = await createAttempt(db, { ...base, isTest: check === "accepted", checkResult: check });
    } catch (error) {
      if (check === null) throw error;
      // A failure while marking or recording never opens the access: register as a normal attempt.
      console.error("attempts route: tester check failed, registered as a normal attempt");
      result = await createAttempt(db, base);
    }
    const { attemptId, created } = result;
    return attemptResponse(attemptId, created ? 201 : 200);
  } catch (error) {
    if (error instanceof ApiError) return apiError(error.code, error.message, error.status);
    if (error instanceof ConfigError) {
      console.error("attempts route: configuration error", error.message);
      return apiError("CONFIG_ERROR", "Configuração do servidor incompleta.", 500);
    }
    // Never log request data: it may contain personal information.
    console.error("attempts route: unexpected error", error instanceof Error ? error.message : "unknown");
    return apiError("INTERNAL_ERROR", "Não foi possível concluir agora. Tente novamente.", 500);
  }
}
