import { describe, expect, it } from "vitest";
import { TEST_MODE_MIN_MS, TEST_MODE_TITLE, remainingTestScreenMs } from "@/lib/diagnostico/test-order-state";

describe("test order screen constants", () => {
  it("the title is the PRD text", () => {
    expect(TEST_MODE_TITLE).toBe("Modo teste: pagamento dispensado");
  });

  it("the minimum time of the test screen is 2000 ms", () => {
    expect(TEST_MODE_MIN_MS).toBe(2000);
  });

  it("remainingTestScreenMs counts down and never goes below zero", () => {
    expect(remainingTestScreenMs(1000, 1000)).toBe(2000);
    expect(remainingTestScreenMs(1000, 2500)).toBe(500);
    expect(remainingTestScreenMs(1000, 3000)).toBe(0);
    expect(remainingTestScreenMs(1000, 9000)).toBe(0);
  });
});
