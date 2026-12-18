import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { DIAGNOSIS_PDF_MAX_BYTES, type Style } from "@/lib/diagnostico/constants";
import { DiagnosisDocument, registerPdfFonts } from "@/lib/diagnostico/diagnosis-pdf";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import { ATTEMPT_ID, compose, heaviestSelection, paintedImages, tallestSelection } from "./pdf-gallery-helpers";

// Opt-in generator of real PDFs for the visual check (verification script of more-gallery-photos RF-03). It
// writes nothing unless PDF_GALLERY_PREVIEW_DIR is set, so `npm test` is unchanged. Use a folder outside the
// repository. It also writes report.json with the bytes and the page count of every PDF.
const dir = process.env.PDF_GALLERY_PREVIEW_DIR;
const NAME = "Maria Souza Lima";

const CASES: Array<[string, Style, Style]> = [
  ["tradicional", "tradicional", "romantico"],
  ["elegante", "elegante", "dramatico"],
  ["criativo", "criativo", "tradicional"],
  ["esportivo_natural", "esportivo_natural", "tradicional"],
];

describe("the PDF gallery preview", () => {
  it.skipIf(!dir)("writes the heaviest, tallest, sample, regenerated and no-gallery PDFs and report.json", async () => {
    mkdirSync(dir!, { recursive: true });
    const report: Array<{ file: string; bytes: number; pages: number }> = [];
    const write = async (file: string, bytes: Uint8Array) => {
      writeFileSync(path.join(dir!, file), bytes);
      report.push({ file, bytes: bytes.length, pages: (await paintedImages(bytes)).length });
      expect(bytes.length).toBeLessThanOrEqual(DIAGNOSIS_PDF_MAX_BYTES);
    };
    registerPdfFonts();
    const rendered = async (selection: ReturnType<typeof heaviestSelection>) =>
      new Uint8Array(
        await renderToBuffer(
          createElement(DiagnosisDocument, { content: compose("tradicional", "romantico", true), customerName: NAME, gallery: selection }) as never,
        ),
      );
    await write("heaviest.pdf", await rendered(heaviestSelection("tradicional", "romantico")));
    await write("tallest.pdf", await rendered(tallestSelection("tradicional", "romantico")));
    for (const [file, predominant, secondary] of CASES) {
      await write(`${file}.pdf`, await renderDiagnosisPdf(compose(predominant, secondary), { customerName: NAME, attemptId: ATTEMPT_ID }));
    }
    await write("tradicional-regen.pdf", await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID }));
    await write("no-gallery.pdf", await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, gallery: false }));
    writeFileSync(path.join(dir!, "report.json"), JSON.stringify(report, null, 2));
    const pages = (file: string) => report.find((entry) => entry.file === file)!.pages;
    expect(pages("heaviest.pdf")).toBe(9);
    expect(pages("tallest.pdf")).toBe(9);
    expect(pages("no-gallery.pdf")).toBe(8);
  }, 300_000);

  it("does nothing when the folder is not set", () => {
    if (!dir) expect(process.env.PDF_GALLERY_PREVIEW_DIR).toBeUndefined();
  });
});
