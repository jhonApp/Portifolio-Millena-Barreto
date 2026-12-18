// Vitest globalSetup of the integration config: one integration run at a time per database.
// See scripts/integration-lock.mjs for why, and for what happens to a crashed run.
import { acquireLock, lockPathFor } from "../../scripts/integration-lock.mjs";

export default function setup() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No .env.local: the tests fail later with a clear message naming the missing variables.
  }
  const lock = acquireLock({ path: lockPathFor(process.env.SUPABASE_URL ?? "") });
  // Teardown covers a normal end; the exit hook covers a run stopped from the terminal.
  process.once("exit", lock.release);
  return () => lock.release();
}
