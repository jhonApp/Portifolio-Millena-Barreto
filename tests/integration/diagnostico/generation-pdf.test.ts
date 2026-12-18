import { beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DIAGNOSIS_PDF_MAX_BYTES, STYLES, type Style } from "@/lib/diagnostico/constants";
import { loadPublishedContent } from "@/lib/diagnostico/content-store";
import { composeDiagnosis } from "@/lib/diagnostico/diagnosis-composer";
import { PART_TITLES, pdfStyleImage } from "@/lib/diagnostico/diagnosis-pdf";
import { PdfRenderError, renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import type { ScoringResult } from "@/lib/diagnostico/scoring";
import { adminClient, readPdf, type ReadPdf } from "./helpers";
import { RENDER_TEST_TIMEOUT_MS } from "../../setup/timeouts";

const db = adminClient();
const CUSTOMER = "Maria Souza Lima";
const ATTEMPT_ID = "11111111-1111-4111-8111-111111111111";

// Letter-spaced headings come out of the text reader with spaces between letters: compare without them.
const compact = (text: string) => text.toLowerCase().replace(/\s+/g, "");

let content: DiagnosisContent;
let pdf: Uint8Array;
let elapsed = 0;
let read: ReadPdf;

function sampleScoring(): ScoringResult {
  const points = Object.fromEntries(STYLES.map((s) => [s, 1])) as Record<Style, number>;
  points.tradicional = 6;
  points.romantico = 4;
  return { points, predominant: "tradicional", secondary: "romantico", tieBreaks: { predominant: "none", secondary: "none" } };
}

beforeAll(async () => {
  const published = await loadPublishedContent(db);
  content = composeDiagnosis({
    firstName: "Maria",
    deliveryPreference: "both",
    attemptId: ATTEMPT_ID,
    contentVersionId: published.versionId,
    scoring: sampleScoring(),
    content: published,
  });
  const started = Date.now();
  pdf = await renderDiagnosisPdf(content, { customerName: CUSTOMER, attemptId: ATTEMPT_ID });
  elapsed = Date.now() - started;
  read = await readPdf(pdf);
}, RENDER_TEST_TIMEOUT_MS);

describe("the diagnosis PDF", () => {
  it("the PDF has the customer name on the cover", () => {
    expect(compact(read.pages[0])).toContain(compact(CUSTOMER));
  });

  it("the PDF has the nine parts in order", () => {
    const expected = [
      "Diagnóstico de Estilo Pessoal",
      PART_TITLES.predominant,
      PART_TITLES.secondary,
      PART_TITLES.numbers,
      PART_TITLES.pieces,
      PART_TITLES.combinations,
      PART_TITLES.guidance,
      PART_TITLES.inspiration,
      PART_TITLES.closing,
    ];
    // The sample customer chose every style, so the gallery has an inspiration page (page 8).
    expect(read.pages).toHaveLength(9);
    expected.forEach((title, index) => {
      expect(compact(read.pages[index]), `part ${index + 1}`).toContain(compact(title));
    });
    // The closing page carries the signature.
    expect(compact(read.pages[8])).toContain("millenabarreto");
  });

  it("the PDF shows the content of the diagnosis", () => {
    expect(read.pages[1]).toContain(content.predominant.label);
    expect(read.pages[1]).toContain(`${content.predominant.percent}%`);
    expect(read.pages[2]).toContain(content.secondary.label);
    for (const style of STYLES) expect(read.pages[3]).toContain(`${content.percentages[style]}%`);
    const pieces = (content.blocks[1] as unknown as { items: string[] }).items;
    for (const item of pieces) expect(read.pages[4]).toContain(item.slice(0, 20));
  });

  it("the secondary page speaks of the second style, not of the predominant one", () => {
    // The text of the secondary style now opens with "O seu segundo estilo" (no leading first name).
    expect(read.pages[2]).toContain(`seu segundo estilo é o ${content.secondary.label}`);
    expect(read.pages[2]).not.toContain("predominante é o");
    expect(read.pages[1]).toContain(`o seu estilo predominante é o ${content.predominant.label}`);
  });

  it("the PDF is A4 with 6 to 9 pages", () => {
    expect(read.pages.length).toBeGreaterThanOrEqual(6);
    expect(read.pages.length).toBeLessThanOrEqual(9);
    expect(Math.round(read.width)).toBe(595);
    expect(Math.round(read.height)).toBe(842);
  });

  it("the PDF is at most 5 MB", () => {
    expect(read.bytes).toBeLessThanOrEqual(DIAGNOSIS_PDF_MAX_BYTES);
    expect(Array.from(pdf.slice(0, 5)).map((c) => String.fromCharCode(c)).join("")).toBe("%PDF-");
  });

  it("the PDF renders in at most 10 seconds", () => {
    expect(elapsed).toBeLessThanOrEqual(10_000);
  });

  it("a render over the limit is aborted", async () => {
    const never = () => new Promise<Uint8Array>(() => {});
    await expect(renderDiagnosisPdf(content, { timeoutMs: 50, renderer: never })).rejects.toBeInstanceOf(PdfRenderError);
  });

  it("a long customer name still fits the cover", async () => {
    const bytes = await renderDiagnosisPdf(content, {
      customerName: "Maria Aparecida da Conceição Souza de Albuquerque Lima",
    });
    const long = await readPdf(bytes);
    expect(long.pages).toHaveLength(8);
    expect(compact(long.pages[0])).toContain("albuquerque");
  });

  it("the cover, the style pages, the numbers page and the gallery pages carry the images", async () => {
    expect(pdfStyleImage(content.predominant.style)).not.toBeNull();
    expect(pdfStyleImage(content.secondary.style)).not.toBeNull();
    // cover (predominant, under a dark layer), the two style pages, two thumbnails on the numbers page,
    // then 6 looks beside the style image on page 2, 3 pieces looks, 6 accessories, 4 looks and 3 accessories of
    // the second style, 8 inspiration looks, and none on the closing page.
    expect(await imagesPerPage(pdf)).toEqual([1, 7, 1, 2, 3, 6, 7, 8, 0]);
  });

  it("every style has a light image file for the PDF", () => {
    for (const style of STYLES) expect(pdfStyleImage(style), style).not.toBeNull();
  });

  it("the PDF with the full gallery stays under the 5 MB limit", () => {
    expect(read.bytes).toBeLessThanOrEqual(DIAGNOSIS_PDF_MAX_BYTES);
  });

  it("a missing image file does not fail the render: the page keeps its text", async () => {
    // Fonts are registered by now; an empty working directory only hides the image files.
    vi.spyOn(process, "cwd").mockReturnValue(mkdtempSync(path.join(tmpdir(), "no-images-")));
    try {
      // Hidden too: the gallery photos, so a missing photo never fails a paid diagnosis.
      const bytes = await renderDiagnosisPdf(content, { customerName: CUSTOMER, attemptId: ATTEMPT_ID });
      const withoutImages = await readPdf(bytes);
      expect(withoutImages.pages).toHaveLength(8);
      expect(withoutImages.pages[1]).toContain(content.predominant.label);
      expect(await imagesPerPage(bytes)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]); // no photo, so no inspiration page
    } finally {
      vi.restoreAllMocks();
    }
  });
});

/** How many images each page of a PDF paints. */
async function imagesPerPage(bytes: Uint8Array): Promise<number[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loading = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false });
  const doc = await loading.promise;
  const counts: number[] = [];
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const ops = await page.getOperatorList();
    counts.push(ops.fnArray.filter((fn: number) => fn === pdfjs.OPS.paintImageXObject).length);
  }
  await loading.destroy();
  return counts;
}
