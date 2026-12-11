import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

// Vitest 5.1 on Node 24 fails every file under the `threads` and `forks` pools (see the comments in
// both configs and commit 82c86ba), so each config must keep `vmThreads`.
const CONFIGS = ["vitest.config.mts", "vitest.integration.config.mts", "vitest.live.config.mts"];

describe("vitest pool", () => {
  for (const file of CONFIGS) {
    it(`${file} uses the vmThreads pool and no other`, () => {
      const source = readFileSync(path.join(process.cwd(), file), "utf8");
      const pools = Array.from(source.matchAll(/^\s*pool\s*:\s*"([^"]+)"/gm), (m) => m[1]);
      expect(pools).toEqual(["vmThreads"]);
    });
  }
});
