import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getTesterAccessConfig } from "@/lib/diagnostico/env";

const KEYS = ["TESTER_ACCESS_SECRET", "TESTER_ACCESS_EMAILS"];
const SECRET = "k".repeat(40);
let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("getTesterAccessConfig", () => {
  it("getTesterAccessConfig is null when the secret is missing", () => {
    process.env.TESTER_ACCESS_EMAILS = "a@example.com";
    expect(getTesterAccessConfig()).toBeNull();
  });
  it("getTesterAccessConfig is null when the secret is shorter than 32 characters", () => {
    process.env.TESTER_ACCESS_SECRET = "k".repeat(31);
    process.env.TESTER_ACCESS_EMAILS = "a@example.com";
    expect(getTesterAccessConfig()).toBeNull();
  });
  it("getTesterAccessConfig is null when the list is empty or only separators", () => {
    process.env.TESTER_ACCESS_SECRET = SECRET;
    expect(getTesterAccessConfig()).toBeNull();
    process.env.TESTER_ACCESS_EMAILS = " , ,, ";
    expect(getTesterAccessConfig()).toBeNull();
  });
  it("getTesterAccessConfig returns the secret and a trimmed lower-case list without empty entries", () => {
    process.env.TESTER_ACCESS_SECRET = SECRET;
    process.env.TESTER_ACCESS_EMAILS = " Millena@Example.com, ,b@example.com,";
    expect(getTesterAccessConfig()).toEqual({ secret: SECRET, emails: ["millena@example.com", "b@example.com"] });
  });
  it("getTesterAccessConfig never throws", () => {
    expect(() => getTesterAccessConfig()).not.toThrow();
  });
});
