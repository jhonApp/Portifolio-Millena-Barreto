import { describe, expect, it } from "vitest";
import { testerParamFromSearch } from "@/lib/diagnostico/tester-param";

describe("testerParamFromSearch", () => {
  it("testerParamFromSearch reads the teste value", () => {
    expect(testerParamFromSearch("?teste=abc123")).toBe("abc123");
  });
  it("testerParamFromSearch returns null without the parameter", () => {
    expect(testerParamFromSearch("")).toBeNull();
    expect(testerParamFromSearch("?sessao=expirada")).toBeNull();
  });
  it("testerParamFromSearch returns null for an empty value", () => {
    expect(testerParamFromSearch("?teste=")).toBeNull();
  });
  it("testerParamFromSearch ignores other parameters", () => {
    expect(testerParamFromSearch("?a=1&teste=xyz&b=2")).toBe("xyz");
  });
  it("testerParamFromSearch decodes percent-encoding", () => {
    expect(testerParamFromSearch("?teste=a%2Bb%20c")).toBe("a+b c");
  });
});
