import { readAttemptId } from "@/lib/diagnostico/attempt-session";
import { hitRateLimit } from "@/lib/diagnostico/attempts";
import { ConfigError } from "@/lib/diagnostico/env";
import { ApiError, apiError } from "@/lib/diagnostico/errors";
import { getSupabaseAdmin } from "@/lib/diagnostico/supabase-server";
import { TestOrderError, createTestOrder } from "@/lib/diagnostico/test-order";

// POST /api/diagnostico/checkout/test. The attempt is identified only by the signed cookie and the
// body is never read: whether the attempt is a test is decided by the database function.

export type TestCheckoutDeps = {
  startGeneration?: (orderId: string, token: string) => Promise<void>;
};

const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;
const RATE_LIMIT_MAX = 30;
const SESSION_EXPIRED = "Sua sessão expirou.";

function noStore(response: Response): Response {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function json(body: unknown, status: number): Response {
  return noStore(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

export async function handleTestCheckout(request: Request, deps: TestCheckoutDeps = {}): Promise<Response> {
  try {
    const attemptId = readAttemptId(request);
    if (!attemptId) return noStore(apiError("FORBIDDEN", SESSION_EXPIRED, 403));

    const db = getSupabaseAdmin();
    // Same key as the Pix checkout: one attempt, one budget.
    const allowed = await hitRateLimit(db, `checkout:${attemptId}`, RATE_LIMIT_WINDOW_SECONDS, RATE_LIMIT_MAX);
    if (!allowed) {
      const retryAfter = RATE_LIMIT_WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % RATE_LIMIT_WINDOW_SECONDS);
      const response = apiError("RATE_LIMITED", "Muitas tentativas. Aguarde alguns minutos e tente de novo.", 429);
      response.headers.set("Retry-After", String(retryAfter));
      return noStore(response);
    }

    const { created, orderId } = await createTestOrder(db, attemptId, deps.startGeneration);
    return json({ state: "approved", orderId, created }, created ? 201 : 200);
  } catch (error) {
    if (error instanceof ApiError) return noStore(apiError(error.code, error.message, error.status));
    if (error instanceof TestOrderError) {
      switch (error.code) {
        case "ATTEMPT_NOT_FOUND":
          return noStore(apiError("FORBIDDEN", SESSION_EXPIRED, 403));
        case "ANSWERS_INCOMPLETE":
          return noStore(apiError("ANSWERS_INCOMPLETE", "Faltam algumas respostas para concluir.", 409));
        case "NOT_A_TEST":
          return noStore(apiError("NOT_A_TEST", "Indisponível.", 409));
        case "CHECKOUT_CONFLICT":
          return noStore(apiError("CHECKOUT_CONFLICT", "Não foi possível continuar agora.", 409));
      }
    }
    if (error instanceof ConfigError) {
      console.error("test checkout route: configuration error", error.message);
      return noStore(apiError("CONFIG_ERROR", "Configuração do servidor incompleta.", 500));
    }
    // Never log the request, the cookie or the order.
    console.error("test checkout route: unexpected error", error instanceof Error ? error.message : "unknown");
    return noStore(apiError("INTERNAL_ERROR", "Não foi possível concluir agora. Tente novamente.", 500));
  }
}
