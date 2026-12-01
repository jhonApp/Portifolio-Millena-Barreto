import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { recordAutomationError } from "./automation-errors";
import { RETENTION_BATCH, TEST_DATA_GRACE_HOURS, TEST_DATA_RETENTION_HOURS } from "./constants";
import type { Database } from "./database.types";
import { removeDiagnosisPdfs } from "./diagnosis-storage";

type Db = SupabaseClient<Database>;

export type TestDataReport = { attempts: number; orders: number; customers: number; pdfs: number; failures: number };
export type TestDataDeps = { removePdfs?: (db: Db, orderIds: string[]) => Promise<void> };

/** Flagging is best effort: a database that is down must not turn a counted failure into a throw. */
async function flag(...args: Parameters<typeof recordAutomationError>): Promise<void> {
  try {
    await recordAutomationError(...args);
  } catch {
    console.error("test data cleanup: automation error could not be recorded");
  }
}

type Plan = { attempts: string[]; pdf_orders: string[]; forced_orders: number };
type Purged = { attempts: number; orders: number; customers: number };

/**
 * Deletes the data of test attempts older than 72 hours (tester access RF-03). The order is: plan
 * (SQL, read only), remove the stored PDFs, purge (SQL, one transaction that re-checks every mark).
 * A failure in the files leaves the database untouched and a failure in the database leaves only
 * missing files, so a retry always finishes. Never throws and never carries an identifier, a name,
 * an e-mail or a path: the result and the log hold counts only.
 */
export async function purgeTestData(db: Db, deps: TestDataDeps = {}): Promise<TestDataReport> {
  const report: TestDataReport = { attempts: 0, orders: 0, customers: 0, pdfs: 0, failures: 0 };
  let stage: "STORAGE" | "DATABASE" = "DATABASE";
  try {
    const hours = { p_hours: TEST_DATA_RETENTION_HOURS, p_grace_hours: TEST_DATA_GRACE_HOURS };
    const { data: planned, error: planError } = await db.rpc("test_data_plan", {
      p_limit: RETENTION_BATCH.testAttempts,
      ...hours,
    });
    if (planError) throw new Error("test_data_plan failed");
    const plan = planned as unknown as Plan;
    if (plan.attempts.length === 0) return report;

    stage = "STORAGE";
    await (deps.removePdfs ?? removeDiagnosisPdfs)(db, plan.pdf_orders);

    stage = "DATABASE";
    const { data: purged, error: purgeError } = await db.rpc("purge_test_data", { p_attempts: plan.attempts, ...hours });
    if (purgeError) throw new Error("purge_test_data failed");
    const done = purged as unknown as Purged;
    report.attempts = done.attempts;
    report.orders = done.orders;
    report.customers = done.customers;
    report.pdfs = plan.pdf_orders.length;

    if (done.attempts > 0 && plan.forced_orders > 0) {
      await flag(
        db,
        null,
        "TEST_DATA_FORCED",
        "Test orders still in flight were deleted after the grace period.",
        { count: plan.forced_orders },
      );
    }
  } catch {
    report.failures = 1;
    await flag(db, null, "RETENTION_FAILED", `Test data could not be removed (${stage}).`);
  }
  return report;
}
