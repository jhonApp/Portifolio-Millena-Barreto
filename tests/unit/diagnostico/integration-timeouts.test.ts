import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// The integration config allows 30 s per test (vitest.integration.config.mts). A slow test (several PDFs
// rendered, several orders generated) must import RENDER_TEST_TIMEOUT_MS from tests/setup/timeouts.ts and
// not write a longer number of its own. Before this check each file raised its own limit after a failed run
// (commits 3da5585, c43a824, 24926c3), and nothing showed which tests were slow or by how much.

const ROOT = path.join(process.cwd(), "tests", "integration");
const DEFAULT_LIMIT_MS = 30_000;

function listTests(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listTests(full) : full.endsWith(".ts") ? [full] : [];
  });
}

/** Numeric timeouts written in a file: `testTimeout: N`, `hookTimeout: N`, `{ timeout: N }` and `}, N);`. */
export function numericTimeouts(source: string): number[] {
  const found: number[] = [];
  const patterns = [/(?:testTimeout|hookTimeout|timeout)\s*:\s*([\d_]+)/g, /\}\s*,\s*([\d_]+)\s*\)\s*;/g];
  for (const pattern of patterns) {
    for (const match of Array.from(source.matchAll(pattern))) found.push(Number(match[1].replace(/_/g, "")));
  }
  return found;
}

describe("integration test timeouts", () => {
  it("the detector reads the forms that were used before", () => {
    expect(numericTimeouts("vi.setConfig({ testTimeout: 120000 });")).toEqual([120000]);
    expect(numericTimeouts("it('x', async () => {\n  }, 120000);")).toEqual([120000]);
    expect(numericTimeouts("it('x', { timeout: 60_000 }, async () => {});")).toEqual([60000]);
    expect(numericTimeouts("await wait(5000);")).toEqual([]);
  });

  it("no integration test file brings its own timeout above 30 s: use RENDER_TEST_TIMEOUT_MS", () => {
    const offenders = listTests(ROOT).flatMap((file) => {
      const long = numericTimeouts(readFileSync(file, "utf8")).filter((ms) => ms > DEFAULT_LIMIT_MS);
      return long.length > 0 ? [`${path.relative(process.cwd(), file)} (${long.join(", ")} ms)`] : [];
    });
    expect(offenders, "import RENDER_TEST_TIMEOUT_MS from tests/setup/timeouts.ts instead").toEqual([]);
  });
});
