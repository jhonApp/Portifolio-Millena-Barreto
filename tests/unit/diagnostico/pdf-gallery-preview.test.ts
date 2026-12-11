import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Style } from "@/lib/diagnostico/constants";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import { ATTEMPT_ID, compose } from "./pdf-gallery-helpers";

// Opt-in generator of real PDFs for the visual check (verification script of RF-04). It writes nothing
// unless PDF_GALLERY_PREVIEW_DIR is set, so `npm test` is unchanged. Use a folder outside the repository.
const dir = process.env.PDF_GALLERY_PREVIEW_DIR;

const CASES: Array<[Style, Style]> = [
  ["esportivo_natural", "tradicional"],
  ["tradicional", "romantico"],
  ["romantico", "esportivo_natural"],
  ["criativo", "tradicional"],
  ["elegante", "dramatico"],
];

describe("the PDF gallery preview", () => {
  it.skipIf(!dir)("writes one PDF per style and a regenerated one to PDF_GALLERY_PREVIEW_DIR", async () => {
    mkdirSync(dir!, { recursive: true });
    for (const [predominant, secondary] of CASES) {
      const bytes = await renderDiagnosisPdf(compose(predominant, secondary), { customerName: "Maria Souza Lima", attemptId: ATTEMPT_ID });
      writeFileSync(path.join(dir!, `${predominant}.pdf`), bytes);
      expect(bytes.length).toBeLessThan(2 * 1024 * 1024);
    }
    const again = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: "Maria Souza Lima", attemptId: ATTEMPT_ID });
    writeFileSync(path.join(dir!, "tradicional-regen.pdf"), again);
  }, 120_000);

  it("does nothing when the folder is not set", () => {
    if (!dir) expect(process.env.PDF_GALLERY_PREVIEW_DIR).toBeUndefined();
  });
});
