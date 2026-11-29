// Client-safe helper for the tester access link (RF-01). Keep this file free of server-only code:
// the registration form and the Analytics script builder both use it.

export const TESTER_PARAM = "teste";

/** The value of the `teste` parameter in a query string, or null when it is missing or empty. */
export function testerParamFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get(TESTER_PARAM);
  return value ? value : null;
}
