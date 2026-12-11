import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import { STYLES } from "@/lib/diagnostico/constants";
import { PDF_GALLERY } from "@/lib/diagnostico/pdf-gallery-manifest";
import { GALLERY_COUNTS, selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { makeAttemptId } from "./pdf-gallery-selection-fixtures";

// Hand-off RF-01 (manifest) to RF-03 (selection): runs on the real committed manifest, no mock.

const ids = Array.from({ length: 100 }, (_, n) => makeAttemptId(n));
const pairs = STYLES.flatMap((predominant) =>
  STYLES.filter((secondary) => secondary !== predominant).map((secondary) => ({ predominant, secondary })),
);

const byFile = new Map(PDF_GALLERY.map((m) => [m.file, m]));

function count(style: string, kind: string): number {
  return PDF_GALLERY.filter((i) => i.style === style && i.kind === kind).length;
}

describe("selectGallery on the real PDF_GALLERY", () => {
  it("selects only images that exist in the real PDF_GALLERY with their declared style, kind and type", () => {
    // Violations are collected and asserted once: thousands of expect() calls are what made this slow.
    const violations: string[] = [];
    let checked = 0;
    pairs.forEach(({ predominant, secondary }) => {
      ids.forEach((attemptId) => {
        const r = selectGallery({ attemptId, predominant, secondary });
        const check = (list: typeof r.predominantLooks, style: string, kind: string) =>
          list.forEach((image) => {
            checked += 1;
            const found = byFile.get(image.file);
            const problem =
              found === undefined ? "not in PDF_GALLERY"
              : !isDeepStrictEqual(image, found) ? "differs from the manifest entry"
              : image.style !== style ? `style ${image.style}, expected ${style}`
              : image.kind !== kind ? `kind ${image.kind}, expected ${kind}`
              : kind === "accessory" && image.type === null ? "accessory without type"
              : null;
            if (problem) violations.push(`${image.file}: ${problem}`);
          });
        check(r.predominantLooks, predominant, "look");
        check(r.predominantAccessories, predominant, "accessory");
        check(r.secondaryLooks, secondary, "look");
      });
    });
    expect(checked).toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });

  it("fills the lists according to the real inventory", () => {
    pairs.forEach(({ predominant, secondary }) => {
      const r = selectGallery({ attemptId: ids[0], predominant, secondary });
      expect(r.predominantLooks).toHaveLength(Math.min(GALLERY_COUNTS.predominantLooks, count(predominant, "look")));
      expect(r.predominantAccessories).toHaveLength(Math.min(GALLERY_COUNTS.predominantAccessories, count(predominant, "accessory")));
      expect(r.secondaryLooks).toHaveLength(Math.min(GALLERY_COUNTS.secondaryLooks, count(secondary, "look")));
    });
  });
});
