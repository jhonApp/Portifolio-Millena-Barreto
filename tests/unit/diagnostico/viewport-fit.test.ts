import { describe, expect, it } from "vitest";
import { viewport } from "@/app/diagnostico-estilo/layout";

describe("the diagnosis layout viewport", () => {
  it("the diagnosis layout asks for viewport-fit cover", () => {
    // Without it `env(safe-area-inset-bottom)` is 0 on an iPhone and the bar sits on the home indicator.
    expect(viewport.viewportFit).toBe("cover");
  });
});
