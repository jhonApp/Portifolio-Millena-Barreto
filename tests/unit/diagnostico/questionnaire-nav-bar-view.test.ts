import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ForwardButton from "@/components/Diagnostico/ForwardButton";
import QuestionnaireNavBar, { NAV_BAR_HEIGHT_PX } from "@/components/Diagnostico/QuestionnaireNavBar";

const forward = (label = "Próxima") =>
  createElement(ForwardButton, { label, saving: false, disabled: false, reduceMotion: false, onClick: () => {} });

const render = (showBack: boolean, child = forward()) =>
  renderToStaticMarkup(createElement(QuestionnaireNavBar, { showBack, onBack: () => {}, children: child }));

describe("the questionnaire navigation bar", () => {
  it("is fixed to the bottom edge of the screen on every width", () => {
    const html = render(true);
    expect(html).toMatch(/^<div class="[^"]*\bfixed\b[^"]*\binset-x-0\b[^"]*\bbottom-0\b/);
    // No breakpoint puts the buttons back at the end of the content (unlike the result bar).
    expect(html).not.toMatch(/\b(?:sm|md|lg|xl|2xl):(?:static|relative|absolute)\b/);
    expect(html).not.toMatch(/\bstatic\b/);
  });

  it("has the white background and the top border of the result bar", () => {
    const html = render(true);
    expect(html).toContain("bg-white");
    expect(html).toContain("border-t");
    expect(html).toContain("border-neutral-200");
  });

  it("limits the buttons to the 640 px content width", () => {
    const html = render(true);
    // 640 px of content plus the 24 px side padding of the site shell, in a border-box.
    expect(html).toContain("max-w-[688px]");
    expect(html).toContain("px-6");
  });

  it("is 81 px tall: 16 px of padding around the 48 px buttons and a 1 px border", () => {
    const html = render(true);
    expect(html).toContain("py-4");
    expect(NAV_BAR_HEIGHT_PX).toBe(1 + 16 + 48 + 16);
  });

  it("shows Anterior on the left and the forward button on the right after the first question", () => {
    const html = render(true);
    expect(html).toContain("justify-between");
    expect(html.indexOf("Anterior")).toBeGreaterThan(-1);
    expect(html.indexOf("Anterior")).toBeLessThan(html.indexOf("Próxima"));
  });

  it("shows only the forward button on the first question", () => {
    const html = render(false);
    expect(html).not.toContain("Anterior");
    expect(html).toContain("Próxima");
    // An empty slot keeps the forward button on the right.
    expect(html).toContain("<span></span>");
  });

  it("holds the version 2 forward button without changing it", () => {
    const html = render(true);
    expect(html).toContain('data-saving="false"');
    expect(html).toContain("Concluir");
    const last = render(true, forward("Concluir"));
    expect(last).toContain("Concluir");
  });

  it("does not contain the status messages", () => {
    const html = render(true);
    expect(html).not.toContain("aria-live");
    expect(html).not.toContain("Tentando de novo");
    expect(html).not.toContain("Tentar novamente");
  });

  it("is rendered after the question block, not inside it", () => {
    // The question block is a transformed motion.div: a fixed element inside it would be fixed to it.
    const source = readFileSync("components/Diagnostico/Questionnaire.tsx", "utf8");
    expect(source.indexOf("<QuestionnaireNavBar")).toBeGreaterThan(source.lastIndexOf("</motion.div>"));
  });
});
