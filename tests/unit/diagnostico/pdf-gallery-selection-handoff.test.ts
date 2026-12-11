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

function count(style: string, kind: string): number {
  return PDF_GALLERY.filter((i) => i.style === style && i.kind === kind).length;
}

describe("selectGallery on the real PDF_GALLERY", () => {
  it("selects only images that exist in the real PDF_GALLERY with their declared style, kind and type", () => {
    pairs.forEach(({ predominant, secondary }) => {
      ids.forEach((attemptId) => {
        const r = selectGallery({ attemptId, predominant, secondary });
        const check = (list: typeof r.predominantLooks, style: string, kind: string) =>
          list.forEach((image) => {
            const found = PDF_GALLERY.find((m) => m.file === image.file);
            expect(found).toBeDefined();
            expect(image).toEqual(found);
            expect(image.style).toBe(style);
            expect(image.kind).toBe(kind);
            if (kind === "accessory") expect(image.type).not.toBeNull();
          });
        check(r.predominantLooks, predominant, "look");
        check(r.predominantAccessories, predominant, "accessory");
        check(r.secondaryLooks, secondary, "look");
      });
    });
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
