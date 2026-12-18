import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiagnosisDocument, registerPdfFonts } from "@/lib/diagnostico/diagnosis-pdf";
import { COLORS, PAIRS, type Role } from "@/lib/diagnostico/palette";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import { ATTEMPT_ID, compose, countsOf, paintedImages } from "./pdf-gallery-helpers";
import { OLD_VALUES, findHex, findOldValues } from "./palette-guard";

// Guard of the PDF colors (diagnosis-palette RF-03): the source holds no hex, and the colors a real PDF
// draws (read from the pdfjs operator list) are all roles of lib/diagnostico/palette.js.

const SOURCE_FILE = "lib/diagnostico/diagnosis-pdf.tsx";
const NAME = "Maria Souza Lima";
const ROLE_BY_HEX = new Map<string, Role>((Object.entries(COLORS) as Array<[Role, string]>).map(([role, hex]) => [hex.toLowerCase(), role]));

afterEach(() => {
  vi.doUnmock("@/lib/diagnostico/palette");
  vi.resetModules();
});

type Paint = { color: string; alpha: number };
type PageColors = { fills: Paint[]; strokes: string[]; texts: string[] };

/** Colors drawn on each page: filled shapes, stroked shapes and the fill color of every text run. */
async function drawnColors(pdf: Uint8Array): Promise<PageColors[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false }).promise;
  const { OPS } = pdfjs;
  const FILLS = new Set<number>([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  const STROKES = new Set<number>([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  const hex = (arg: unknown): string => String(Array.isArray(arg) ? arg[0] : arg).toLowerCase();
  const pages: PageColors[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const ops = await (await doc.getPage(n)).getOperatorList();
    const page: PageColors = { fills: [], strokes: [], texts: [] };
    let fill = "#000000";
    let stroke = "#000000";
    let alpha = 1;
    const stack: Array<[string, string, number]> = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i];
      const args = ops.argsArray[i] as unknown[];
      if (fn === OPS.save) stack.push([fill, stroke, alpha]);
      else if (fn === OPS.restore) [fill, stroke, alpha] = stack.pop() ?? [fill, stroke, alpha];
      else if (fn === OPS.setFillRGBColor) fill = hex(args);
      else if (fn === OPS.setStrokeRGBColor) stroke = hex(args);
      else if (fn === OPS.setGState) {
        for (const [key, value] of args[0] as Array<[string, unknown]>) if (key === "ca") alpha = Number(value);
      } else if (fn === OPS.constructPath) {
        const paint = args[0] as number;
        if (FILLS.has(paint)) page.fills.push({ color: fill, alpha });
        if (STROKES.has(paint)) page.strokes.push(stroke);
      } else if (fn === OPS.showText) page.texts.push(fill);
    }
    pages.push(page);
  }
  return pages;
}

const sourceText = () => readFileSync(SOURCE_FILE, "utf8");
const FULL = () => compose("tradicional", "romantico");

let cached: Promise<Uint8Array> | null = null;
const fullPdf = () => (cached ??= renderDiagnosisPdf(FULL(), { customerName: NAME, attemptId: ATTEMPT_ID }));

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("the PDF source", () => {
  it("diagnosis-pdf.tsx has no hex and no old value", () => {
    const text = sourceText();
    expect(findHex(text), `${SOURCE_FILE}: hand-written hex, use COLORS`).toEqual([]);
    expect(findOldValues(text), `${SOURCE_FILE}: old palette value`).toEqual([]);
    expect(text).not.toContain("PDF_COLORS");
    expect(text).not.toContain("#e5e7eb");
  });

  it("the scanner catches an old value", () => {
    const tampered = sourceText().replace("COLORS.ink", '"#10151f"');
    expect(findOldValues(tampered)).toContain("#10151f");
    expect(findHex(tampered)).toContain("#10151f");
  });

  it("no stored PDF is regenerated: only the generation path renders a PDF", () => {
    const callers = ["lib", "app"].flatMap((dir) =>
      readdirRecursive(dir).filter((file) => /renderDiagnosisPdf|DiagnosisDocument/.test(readFileSync(file, "utf8"))),
    );
    expect(callers.sort()).toEqual([
      "lib/diagnostico/diagnosis-pdf.tsx",
      "lib/diagnostico/generation.ts",
      "lib/diagnostico/render-diagnosis-pdf.ts",
    ]);
  });
});

function readdirRecursive(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...readdirRecursive(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("the colors of a rendered PDF", { timeout: 60_000 }, () => {
  it("every drawn color is a role of the palette and none is an old value", async () => {
    const pages = await drawnColors(await fullPdf());
    const all = new Set(pages.flatMap((p) => [...p.fills.map((f) => f.color), ...p.strokes, ...p.texts]));
    const strangers = Array.from(all).filter((c) => !ROLE_BY_HEX.has(c) && c !== "#000000");
    expect(strangers, "colors drawn that are not roles of palette.js").toEqual([]);
    for (const old of OLD_VALUES) expect(all.has(old), `old value ${old} is drawn`).toBe(false);
    const roles = (page: PageColors) => new Set([...page.fills.map((f) => f.color), ...page.texts].map((c) => ROLE_BY_HEX.get(c)));
    expect(roles(pages[1])).toContain("white");
    expect(roles(pages[1])).toContain("action");
    for (const role of ["plum", "blush", "white"] as const) expect(roles(pages[0])).toContain(role);
  });

  it("cover page background is the plum and no old value is drawn", async () => {
    const pages = await drawnColors(await fullPdf());
    expect(pages[0].fills[0].color).toBe(COLORS.plum);
    expect(pages[pages.length - 1].fills[0].color).toBe(COLORS.plum);
    expect(pages[1].fills[0].color).toBe(COLORS.white);
    const shade = pages[0].fills.find((f) => f.alpha === 0.78);
    expect(shade?.color).toBe(COLORS.plum);
    for (const page of pages) for (const f of page.fills) expect(OLD_VALUES as readonly string[]).not.toContain(f.color);
  });

  it("text colors follow the roles", async () => {
    const pages = await drawnColors(await fullPdf());
    const [cover, predominant, , numbers] = pages;
    expect(cover.texts).toContain(COLORS.blush); // kicker and name on the plum cover
    expect(cover.texts).toContain(COLORS.white);
    expect(predominant.texts).toContain(COLORS.action); // kicker and style name
    expect(predominant.texts).toContain(COLORS.ink); // percent
    expect(predominant.texts).toContain(COLORS.muted); // paragraph
    expect(numbers.texts).toContain(COLORS.ink); // heading
    expect(numbers.fills.map((f) => f.color)).toContain(COLORS.soft); // bar track
    expect(numbers.fills.map((f) => f.color)).toContain(COLORS.muted); // other bars
  });

  it("every text and background pair is declared in the palette and reaches its minimum", async () => {
    const pages = await drawnColors(await fullPdf());
    const bad: string[] = [];
    for (const [index, page] of Array.from(pages.entries())) {
      const bg = ROLE_BY_HEX.get(page.fills[0].color)!;
      for (const hex of Array.from(new Set(page.texts))) {
        const fg = ROLE_BY_HEX.get(hex)!;
        if (fg === bg) continue;
        // Declared on any surface: the ratio of a pair does not depend on where it is drawn.
        const pair = PAIRS.find((p) => p.fg === fg && p.bg === bg);
        if (!pair) bad.push(`page ${index + 1}: ${fg} on ${bg} is not in PAIRS`);
        else if (contrast(COLORS[fg], COLORS[bg]) < pair.min) bad.push(`page ${index + 1}: ${fg} on ${bg} is below ${pair.min}`);
      }
    }
    expect(bad).toEqual([]);
    // The button label sits on an action rectangle of the closing page.
    expect(PAIRS.some((p) => p.fg === "white" && p.bg === "action")).toBe(true);
    expect(contrast(COLORS.white, COLORS.action)).toBeGreaterThanOrEqual(4.5);
    // The CTA border is a non-text mark: 3:1 on plum.
    expect(contrast(COLORS.decoration, COLORS.plum)).toBeGreaterThanOrEqual(3);
  });

  it("page count and painted images are unchanged", async () => {
    const full = await paintedImages(await fullPdf());
    expect(full).toHaveLength(9);
    expect(countsOf(full)).toEqual([1, 7, 1, 2, 3, 6, 7, 8, 0]);
    registerPdfFonts();
    const bare = new Uint8Array(await renderToBuffer(createElement(DiagnosisDocument, { content: FULL(), customerName: NAME }) as never));
    const without = await paintedImages(bare);
    expect(without).toHaveLength(8);
    expect(countsOf(without)).toEqual([1, 1, 1, 2, 0, 0, 0, 0]);
  });
});

describe("hand-off from the palette file", { timeout: 60_000 }, () => {
  it("a changed palette value reaches the PDF", async () => {
    const real = createRequire(import.meta.url)("../../../lib/diagnostico/palette.js");
    const changed = "#123456";
    vi.resetModules();
    vi.doMock("@/lib/diagnostico/palette", () => ({ ...real, COLORS: { ...real.COLORS, plum: changed } }));
    const pdfModule = await import("@/lib/diagnostico/diagnosis-pdf");
    const renderer = await import("@react-pdf/renderer");
    pdfModule.registerPdfFonts();
    const element = createElement(pdfModule.DiagnosisDocument, { content: FULL(), customerName: NAME });
    const pdf = new Uint8Array(await renderer.renderToBuffer(element as never));
    const pages = await drawnColors(pdf);
    expect(pages[0].fills[0].color).toBe(changed);
  });
});
