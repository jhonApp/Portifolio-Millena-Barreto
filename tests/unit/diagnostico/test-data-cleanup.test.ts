import { afterEach, describe, expect, it, vi } from "vitest";
import { purgeTestData } from "@/lib/diagnostico/test-data-cleanup";

// Tester access RF-03: the order of the steps and the failure rules of the cleanup module, with a
// fake database. The SQL itself is proven by tests/integration/diagnostico/test-isolation-sql.test.ts.

type Call = { kind: "rpc" | "pdfs" | "error"; name: string; args?: unknown };

function fakeDb(options: {
  plan?: { attempts: string[]; pdf_orders: string[]; forced_orders: number };
  planError?: boolean;
  purge?: { attempts: number; orders: number; customers: number };
  purgeError?: boolean;
}) {
  const calls: Call[] = [];
  const db = {
    rpc: async (name: string, args: unknown) => {
      calls.push({ kind: "rpc", name, args });
      if (name === "test_data_plan") {
        return options.planError
          ? { data: null, error: { message: "boom with secret@example.com" } }
          : { data: options.plan ?? { attempts: [], pdf_orders: [], forced_orders: 0 }, error: null };
      }
      return options.purgeError
        ? { data: null, error: { message: "boom" } }
        : { data: options.purge ?? { attempts: 0, orders: 0, customers: 0 }, error: null };
    },
    from: (table: string) => ({
      insert: async (row: { step: string; message: string; context: unknown }) => {
        calls.push({ kind: "error", name: `${table}:${row.step}`, args: row });
        return { error: null };
      },
    }),
  };
  return { db: db as never, calls };
}

const names = (calls: Call[]) => calls.map((call) => call.name);
afterEach(() => vi.restoreAllMocks());

describe("purgeTestData", () => {
  it("the plan runs first, then the PDF removal, then the purge", async () => {
    const { db, calls } = fakeDb({
      plan: { attempts: ["a1", "a2"], pdf_orders: ["o1"], forced_orders: 0 },
      purge: { attempts: 2, orders: 2, customers: 1 },
    });
    const removePdfs = async (_db: unknown, ids: string[]) => {
      calls.push({ kind: "pdfs", name: "removePdfs", args: ids });
    };
    const report = await purgeTestData(db, { removePdfs });
    expect(names(calls)).toEqual(["test_data_plan", "removePdfs", "purge_test_data"]);
    expect(calls[1].args).toEqual(["o1"]);
    expect(calls[2].args).toEqual({ p_attempts: ["a1", "a2"], p_hours: 72, p_grace_hours: 24 });
    expect(report).toEqual({ attempts: 2, orders: 2, customers: 1, pdfs: 1, failures: 0 });
  });

  it("the plan is asked for the batch of test attempts and the 72 and 24 hours", async () => {
    const { db, calls } = fakeDb({});
    await purgeTestData(db);
    expect(calls[0].args).toEqual({ p_limit: 100, p_hours: 72, p_grace_hours: 24 });
  });

  it("an empty plan removes nothing and calls no purge", async () => {
    const { db, calls } = fakeDb({});
    const removePdfs = vi.fn();
    const report = await purgeTestData(db, { removePdfs });
    expect(names(calls)).toEqual(["test_data_plan"]);
    expect(removePdfs).not.toHaveBeenCalled();
    expect(report).toEqual({ attempts: 0, orders: 0, customers: 0, pdfs: 0, failures: 0 });
  });

  it("a failure in the PDF removal skips the purge and counts one failure", async () => {
    const { db, calls } = fakeDb({ plan: { attempts: ["a1"], pdf_orders: ["o1"], forced_orders: 0 } });
    const report = await purgeTestData(db, {
      removePdfs: async () => {
        throw new Error("storage down");
      },
    });
    expect(names(calls)).toEqual(["test_data_plan", "automation_errors:RETENTION_FAILED"]);
    expect(report.failures).toBe(1);
    expect(report.attempts).toBe(0);
  });

  it("a failure in the purge counts one failure and records a RETENTION_FAILED automation error without data", async () => {
    const { db, calls } = fakeDb({ plan: { attempts: ["a1"], pdf_orders: [], forced_orders: 0 }, purgeError: true });
    const report = await purgeTestData(db, { removePdfs: async () => {} });
    const recorded = calls.find((call) => call.kind === "error");
    expect(recorded?.name).toBe("automation_errors:RETENTION_FAILED");
    expect(JSON.stringify(recorded?.args)).toBe(
      JSON.stringify({ order_id: null, step: "RETENTION_FAILED", message: "Test data could not be removed (DATABASE).", context: null }),
    );
    expect(report.failures).toBe(1);
  });

  it("a failure of the plan is counted and its message is never recorded", async () => {
    const { db, calls } = fakeDb({ planError: true });
    const report = await purgeTestData(db);
    expect(report.failures).toBe(1);
    expect(JSON.stringify(calls)).not.toContain("secret@example.com");
  });

  it("forced orders record one TEST_DATA_FORCED automation error with a count only", async () => {
    const { db, calls } = fakeDb({
      plan: { attempts: ["a1"], pdf_orders: [], forced_orders: 2 },
      purge: { attempts: 1, orders: 2, customers: 1 },
    });
    await purgeTestData(db, { removePdfs: async () => {} });
    const forced = calls.filter((call) => call.name === "automation_errors:TEST_DATA_FORCED");
    expect(forced).toHaveLength(1);
    expect((forced[0].args as { context: unknown }).context).toEqual({ count: 2 });
    expect((forced[0].args as { order_id: unknown }).order_id).toBeNull();
  });

  it("purgeTestData never throws", async () => {
    const db = {
      rpc: async () => {
        throw new Error("network");
      },
      from: () => ({
        insert: async () => {
          throw new Error("network");
        },
      }),
    } as never;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(purgeTestData(db)).resolves.toMatchObject({ failures: 1 });
  });

  it("the result holds counts only", async () => {
    const { db } = fakeDb({
      plan: { attempts: ["a1"], pdf_orders: ["o1"], forced_orders: 0 },
      purge: { attempts: 1, orders: 1, customers: 1 },
    });
    const report = await purgeTestData(db, { removePdfs: async () => {} });
    expect(Object.keys(report).sort()).toEqual(["attempts", "customers", "failures", "orders", "pdfs"]);
    for (const value of Object.values(report)) expect(typeof value).toBe("number");
  });
});
