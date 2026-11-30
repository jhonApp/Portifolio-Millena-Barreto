// Client-safe constants of the "Modo teste" screen (tester access, RF-02). No server-only import:
// the screen and the unit tests read it.

export const TEST_MODE_TITLE = "Modo teste: pagamento dispensado";

// The notice stays at least this long, so it can be read before the screen moves on.
export const TEST_MODE_MIN_MS = 2000;

export const TEST_MODE_ERROR = "Não conseguimos continuar agora. Tente novamente em instantes.";

/** How much longer the test screen must stay visible; never below zero. */
export function remainingTestScreenMs(startedAt: number, now: number): number {
  return Math.max(0, TEST_MODE_MIN_MS - (now - startedAt));
}
