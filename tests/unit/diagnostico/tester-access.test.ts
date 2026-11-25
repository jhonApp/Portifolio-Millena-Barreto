import { describe, expect, it } from "vitest";
import { evaluateTesterAccess, readTesterParam, secretMatches } from "@/lib/diagnostico/tester-access";

const SECRET = "s".repeat(40);
const config = { secret: SECRET, emails: ["millena@example.com"] };

describe("secretMatches", () => {
  it("secretMatches accepts the exact secret and rejects any other string", () => {
    expect(secretMatches(SECRET, SECRET)).toBe(true);
    expect(secretMatches(SECRET + "x", SECRET)).toBe(false);
    expect(secretMatches("S".repeat(40), SECRET)).toBe(false);
  });
  it("secretMatches rejects a candidate of another length without throwing", () => {
    expect(secretMatches("", SECRET)).toBe(false);
    expect(secretMatches("x".repeat(5000), SECRET)).toBe(false);
  });
});

describe("readTesterParam", () => {
  it("readTesterParam returns null for a missing, empty or non-string value", () => {
    for (const body of [null, undefined, "x", 3, {}, { teste: "" }, { teste: 7 }, { teste: { a: 1 } }, { teste: ["a"] }]) {
      expect(readTesterParam(body)).toBeNull();
    }
  });
  it("readTesterParam returns the string when present", () => {
    expect(readTesterParam({ teste: "abc" })).toBe("abc");
  });
});

describe("evaluateTesterAccess", () => {
  const base = { param: SECRET, email: "millena@example.com", limited: false, config };

  it("evaluateTesterAccess returns null when there is no parameter", () => {
    expect(evaluateTesterAccess({ ...base, param: null })).toBeNull();
  });
  it("evaluateTesterAccess is not_configured when the configuration is off", () => {
    expect(evaluateTesterAccess({ ...base, config: null })).toBe("not_configured");
  });
  it("evaluateTesterAccess is limited when the limit is exceeded", () => {
    expect(evaluateTesterAccess({ ...base, limited: true })).toBe("limited");
  });
  it("evaluateTesterAccess is wrong_secret for a wrong secret even with a listed e-mail", () => {
    expect(evaluateTesterAccess({ ...base, param: "wrong" })).toBe("wrong_secret");
    expect(evaluateTesterAccess({ ...base, param: "wrong", email: "other@example.com" })).toBe("wrong_secret");
  });
  it("evaluateTesterAccess is wrong_secret for a parameter longer than 256 characters", () => {
    expect(evaluateTesterAccess({ ...base, param: "a".repeat(300) })).toBe("wrong_secret");
  });
  it("evaluateTesterAccess is email_not_allowed for an e-mail outside the list", () => {
    expect(evaluateTesterAccess({ ...base, email: "other@example.com" })).toBe("email_not_allowed");
  });
  it("evaluateTesterAccess is accepted for the right secret and a listed e-mail", () => {
    expect(evaluateTesterAccess(base)).toBe("accepted");
    expect(evaluateTesterAccess({ ...base, email: " MILLENA@Example.com " })).toBe("accepted");
  });
});
