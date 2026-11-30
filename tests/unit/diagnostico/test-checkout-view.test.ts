import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TestModeNotice, TestPreparing } from "@/components/Diagnostico/TestCheckout";
import { TITLE_PREPARING } from "@/lib/diagnostico/checkout-state";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }) }));

describe("the test screen", () => {
  it("the test screen shows the title and the loading line and no Pix", () => {
    const html = renderToStaticMarkup(createElement(TestModeNotice, { reduceMotion: false }));
    expect(html).toContain("Modo teste: pagamento dispensado");
    expect(html).toContain('data-testid="loading-line"');
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Pix");
    expect(html).not.toContain("<button");
  });

  it("the test screen shows no price and no QR code", () => {
    const html = renderToStaticMarkup(createElement(TestModeNotice, { reduceMotion: false }));
    expect(html).not.toContain("R$");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("QR");
    expect(html).not.toContain("Já paguei");
  });

  it("the test screen draws a static line under reduced motion", () => {
    const html = renderToStaticMarkup(createElement(TestModeNotice, { reduceMotion: true }));
    expect(html).toContain('data-animated="false"');
    expect(html).toContain("Modo teste: pagamento dispensado");
  });

  it("the waiting state reuses the preparing title", () => {
    const html = renderToStaticMarkup(createElement(TestPreparing));
    expect(html).toContain(TITLE_PREPARING);
    expect(html).toContain("Estamos preparando seu diagnóstico…");
  });
});
