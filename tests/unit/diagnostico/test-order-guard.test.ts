import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// RF-02 (tester access): static guards over the code of the test order. They read source files like
// no-personal-data-in-logs.test.ts does.

const ROOT = process.cwd();
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

// Every file that implements the payment-free order on the server.
const SERVER_FILES = [
  "lib/diagnostico/test-order.ts",
  "app/api/diagnostico/checkout/test/handler.ts",
  "app/api/diagnostico/checkout/test/route.ts",
];

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(path.join(ROOT, dir))) {
    const relative = `${dir}/${entry}`;
    if (statSync(path.join(ROOT, relative)).isDirectory()) walk(relative, found);
    else if (/\.(ts|tsx)$/.test(entry)) found.push(relative);
  }
  return found;
}

describe("the test order code", () => {
  it("the test order code never reads or imports the payment simulation", () => {
    for (const file of SERVER_FILES) {
      const source = read(file);
      expect(source, file).not.toMatch(/payment-simulation|paymentSimulationEnabled|ENABLE_PAYMENT_SIMULATION/);
    }
    expect(read("supabase/migrations/20260101000021_test_order.sql")).not.toMatch(/simulation/i);
  });

  it("the test order code never imports the Pix gateway", () => {
    for (const file of [...SERVER_FILES, "components/Diagnostico/TestCheckout.tsx"]) {
      expect(read(file), file).not.toMatch(/pix-gateway|abacatepay|payment-confirmation|approve_order/i);
    }
  });

  it("the test order code writes no personal data to the log", () => {
    for (const file of SERVER_FILES) {
      const calls = read(file).match(/console\.(log|info|warn|error|debug)\([^;]*\);/g) ?? [];
      for (const call of calls) {
        expect(call, file).not.toMatch(/email|name|whatsapp|token|cookie|body|request/i);
      }
    }
  });

  it("no component reads is_test", () => {
    const files = [...walk("components"), ...walk("app").filter((file) => !file.includes("/api/"))];
    for (const file of files) {
      const source = read(file);
      if (file === "app/diagnostico-estilo/checkout/page.tsx") {
        // The server page decides through isTestAttempt and never passes the mark to a component.
        expect(source).toMatch(/resolveCheckoutScreen/);
        expect(source).not.toMatch(/is_test|isTestAttempt|isTest=/);
        continue;
      }
      expect(source, file).not.toMatch(/is_test|isTestAttempt/);
    }
  });
});
