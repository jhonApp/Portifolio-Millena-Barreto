import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Tester access RF-03: a test order must never change a number Millena reads. Every count, sum or
// export over orders or payments goes through the views `sales_orders` and `sales_payments`, which
// hold real orders only. This is a static guard, a heuristic like no-personal-data-in-logs.test.ts: it
// reads every query chain that starts on `orders` or `payments` and refuses a count over it, unless the
// chain looks at one order or one attempt (an existence check, not a figure).

const ROOT = path.resolve(import.meta.dirname, "../../..");
const FOLDERS = ["app", "lib", "scripts", "components"];

function sourceFiles(folder: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(folder)) {
    const full = path.join(folder, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== "node_modules" && entry !== ".next") out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|mjs|js|jsx)$/.test(entry) && !entry.endsWith(".d.ts") && entry !== "database.types.ts") out.push(full);
  }
  return out;
}

const CHAIN = /\.from\(\s*["'](orders|payments)["']\s*\)[\s\S]*?;/g;
const COUNTS = /count\s*:|head\s*:\s*true|\bcount\s*\(|\bsum\s*\(/;
const ONE_ROW = /\.eq\(\s*["'](order_id|attempt_id|id)["']/;

/** The query chains over orders or payments in a source text that count something across rows. */
export function offendingChains(source: string): string[] {
  const found: string[] = [];
  const pattern = new RegExp(CHAIN.source, "g");
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const chain = match[0];
    if (COUNTS.test(chain) && !ONE_ROW.test(chain)) found.push(chain);
  }
  return found;
}

describe("no code counts orders or payments outside the sales views", () => {
  it("no code counts or sums orders or payments outside the sales views", () => {
    const offenders: string[] = [];
    for (const folder of FOLDERS) {
      for (const file of sourceFiles(path.join(ROOT, folder))) {
        const found = offendingChains(readFileSync(file, "utf8"));
        if (found.length) offenders.push(path.relative(ROOT, file));
      }
    }
    expect(offenders).toEqual([]);
  });

  it("the guard recognises a count over orders and a sum over payments, and allows a lookup of one order", () => {
    const bad = `const { count } = await db.from("orders").select("*", { count: "exact", head: true });`;
    const sum = `const r = await db.from("payments").select("amount_cents.sum()").gte("paid_at", since);\nconst x = sum(1);`;
    const countOnPayments = `await db.from("payments").select("id", { count: "exact" }).eq("status", "PAID");`;
    const lookup = `const { count } = await db.from("payments").select("*", { count: "exact", head: true }).eq("order_id", id);`;
    expect(offendingChains(bad)).toHaveLength(1);
    expect(offendingChains(countOnPayments)).toHaveLength(1);
    expect(offendingChains(lookup)).toHaveLength(0);
    // a plain select of rows is not a figure
    expect(offendingChains(`await db.from("orders").select("status").eq("id", id);`)).toHaveLength(0);
    expect(offendingChains(sum)).toHaveLength(1);
  });

  it("the version comparison reads only the filtered view", () => {
    const source = readFileSync(path.join(ROOT, "lib/diagnostico/version-comparison.mjs"), "utf8");
    expect(source).toContain('const VIEW = "attempt_version_outcomes"');
    expect(source).not.toMatch(/\.from\(\s*["'](orders|purchase_attempts|payments)["']/);
  });

  it("the sales views and the filtered comparison view are defined with the test filter", () => {
    const sql = readFileSync(path.join(ROOT, "supabase/migrations/20260101000022_test_isolation.sql"), "utf8");
    expect(sql).toMatch(/create view public\.sales_orders[\s\S]*?where not o\.is_test;/);
    expect(sql).toMatch(/create view public\.sales_payments[\s\S]*?where not o\.is_test;/);
    expect(sql).toMatch(/create or replace view public\.attempt_version_outcomes[\s\S]*?where not pa\.is_test;/);
  });
});
