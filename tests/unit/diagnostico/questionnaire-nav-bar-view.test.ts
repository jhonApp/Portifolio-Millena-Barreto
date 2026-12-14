import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ForwardButton from "@/components/Diagnostico/ForwardButton";
import QuestionnaireNavBar, {
  NAV_BAR_CLEARANCE_CLASS,
  NAV_BAR_HEIGHT_PX,
  NAV_BAR_SCROLL_MARGIN_CLASS,
  reserveClearanceBelowPage,
} from "@/components/Diagnostico/QuestionnaireNavBar";

const forward = (label = "Próxima") =>
  createElement(ForwardButton, { label, saving: false, disabled: false, reduceMotion: false, onClick: () => {} });

const render = (showBack: boolean, child = forward()) =>
  renderToStaticMarkup(createElement(QuestionnaireNavBar, { showBack, onBack: () => {}, children: child }));

describe("the questionnaire navigation bar", () => {
  it("is fixed to the bottom edge of the screen on every width", () => {
    const html = render(true);
    expect(html).toMatch(/^<nav [^>]*class="[^"]*\bfixed\b[^"]*\binset-x-0\b[^"]*\bbottom-0\b/);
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
    expect(html).toContain("pt-4");
    expect(html).toContain("pb-[calc(1rem+env(safe-area-inset-bottom))]");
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

  it("leaves the bar height plus 16 px free at the bottom of the content", () => {
    const free = Number(NAV_BAR_CLEARANCE_CLASS.match(/calc\((\d+)px\+/)?.[1]);
    expect(free).toBe(NAV_BAR_HEIGHT_PX + 16);
    expect(NAV_BAR_SCROLL_MARGIN_CLASS).toContain(`calc(${free}px+`);
  });

  it("adds the bottom safe area to the bar padding and to the free space", () => {
    expect(render(true)).toContain("env(safe-area-inset-bottom)");
    expect(NAV_BAR_CLEARANCE_CLASS).toContain("env(safe-area-inset-bottom)");
  });

  it("the free space at the bottom equals the height of the real bar plus 16 px", () => {
    // Hand-off RF-01 to RF-02: read the paddings and the button height the real bar renders.
    const html = render(true);
    const top = Number(html.match(/\bpt-(\d+)\b/)?.[1]) * 4;
    const bottom = Number(html.match(/pb-\[calc\((\d+(?:\.\d+)?)rem\+/)?.[1]) * 16;
    const button = 48; // `btn` is h-12 (app/globals.css)
    const bar = top + button + bottom + 1; // plus the 1 px top border
    const free = Number(NAV_BAR_CLEARANCE_CLASS.match(/calc\((\d+)px\+/)?.[1]);
    expect(free).toBe(bar + 16);
  });

  it("is named Navegação do questionário", () => {
    const html = render(true);
    expect(html).toMatch(/^<nav [^>]*aria-label="Navegação do questionário"/);
  });

  it("does not contain an aria-live area", () => {
    expect(render(true)).not.toContain("aria-live");
  });

  it("has no animation or transition class", () => {
    const html = render(true, forward());
    const barOnly = html.replace(/<button[\s\S]*?<\/button>/g, "");
    expect(barOnly).not.toMatch(/\b(?:transition|animate|duration|ease)[-\w]*/);
  });

  it("keeps the buttons 48 px tall", () => {
    // `btn` is h-12 (48 px); the bar must not override the height.
    // Only the bar's own markup: the spinner inside the forward button has its own h-4.
    const html = render(true).replace(/<button[\s\S]*?<\/button>/g, "");
    expect(render(true)).toContain("btn");
    expect(html).not.toMatch(/\bh-\d+\b/);
  });

  it("keeps the bar after the alternatives in the page order", () => {
    const source = readFileSync("components/Diagnostico/Questionnaire.tsx", "utf8");
    const bar = source.indexOf("<QuestionnaireNavBar");
    expect(bar).toBeGreaterThan(source.indexOf('role="radiogroup"'));
    expect(bar).toBeGreaterThan(source.indexOf('aria-live="polite"'));
  });

  it("keeps the focused card and the title clear of the bar", () => {
    const source = readFileSync("components/Diagnostico/Questionnaire.tsx", "utf8");
    expect(source.match(/\$\{NAV_BAR_SCROLL_MARGIN_CLASS\}/g)?.length).toBe(2);
  });

  it("reserves the same space below the footer while the bar is mounted and releases it", () => {
    // The footer is in the layout, after the questionnaire: without this its end stays under the bar.
    const classes = new Set<string>();
    const body = { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } };
    const release = reserveClearanceBelowPage(body);
    expect(Array.from(classes)).toEqual([NAV_BAR_CLEARANCE_CLASS]);
    release();
    expect(classes.size).toBe(0);
  });
});
