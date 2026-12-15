import { describe, expect, it } from "vitest";
import { STYLES, type Style } from "@/lib/diagnostico/constants";
import { PDF_GALLERY, type GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { shuffleWithSeed } from "@/lib/diagnostico/seeded-shuffle";

// The selection rule as it was before the larger gallery (commit d9cedc6), copied here on purpose and never
// changed: counts 3 looks + 3 accessories of the predominant style and 2 looks of the secondary style. A customer
// whose result link was already opened must keep seeing the same first photos.

const OLD = { predominantLooks: 3, predominantAccessories: 3, secondaryLooks: 2 };

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
const sortedByFile = (list: GalleryImage[]) => list.slice().sort((a, b) => compare(a.file, b.file));

function oldPickLooks(entries: GalleryImage[], attemptId: string, style: Style, count: number, exclude: GalleryImage[]) {
  const excluded = exclude.map((entry) => entry.file);
  const looks = entries.filter((entry) => entry.style === style && entry.kind === "look" && excluded.indexOf(entry.file) === -1);
  return shuffleWithSeed(sortedByFile(looks), `${attemptId}:gallery:look:${style}`).slice(0, count);
}

function oldPickAccessories(entries: GalleryImage[], attemptId: string, style: Style, count: number) {
  const accessories = sortedByFile(entries.filter((entry) => entry.style === style && entry.kind === "accessory"));
  const types: string[] = [];
  const byType: Record<string, GalleryImage[]> = {};
  accessories.forEach((entry) => {
    const type = entry.type ?? "";
    if (!Object.prototype.hasOwnProperty.call(byType, type)) {
      byType[type] = [];
      types.push(type);
    }
    byType[type].push(entry);
  });
  const typeOrder = shuffleWithSeed(types.sort(compare), `${attemptId}:gallery:types:${style}`);
  const photoOrder = typeOrder.map((type) => shuffleWithSeed(byType[type], `${attemptId}:gallery:accessory:${style}:${type}`));
  const chosen: GalleryImage[] = [];
  for (let round = 0; chosen.length < count; round++) {
    let tookAny = false;
    for (let t = 0; t < photoOrder.length && chosen.length < count; t++) {
      if (round < photoOrder[t].length) {
        chosen.push(photoOrder[t][round]);
        tookAny = true;
      }
    }
    if (!tookAny) break;
  }
  return chosen;
}

function oldSelect(attemptId: string, predominant: Style, secondary: Style) {
  const entries = PDF_GALLERY.slice();
  const predominantLooks = oldPickLooks(entries, attemptId, predominant, OLD.predominantLooks, []);
  return {
    predominantLooks,
    secondaryLooks: oldPickLooks(entries, attemptId, secondary, OLD.secondaryLooks, predominantLooks),
    predominantAccessories: oldPickAccessories(entries, attemptId, predominant, OLD.predominantAccessories),
  };
}

const files = (list: GalleryImage[]) => list.map((image) => image.file);
const ids = Array.from({ length: 100 }, (_, n) => `attempt-${String(n).padStart(3, "0")}`);

describe("the larger gallery keeps what existing attempts already saw", () => {
  it("keeps the first 3 looks, first 3 accessories and first 2 secondary looks of the old rule for 100 attempt identifiers", () => {
    for (const attemptId of ids) {
      for (const predominant of STYLES) {
        for (const secondary of STYLES.filter((style) => style !== predominant)) {
          const before = oldSelect(attemptId, predominant, secondary);
          const now = selectGallery({ attemptId, predominant, secondary });
          const where = `${attemptId} ${predominant}/${secondary}`;
          expect(files(now.predominantLooks.slice(0, 3)), where).toEqual(files(before.predominantLooks));
          expect(files(now.predominantAccessories.slice(0, 3)), where).toEqual(files(before.predominantAccessories));
          expect(files(now.secondaryLooks.slice(0, 2)), where).toEqual(files(before.secondaryLooks));
        }
      }
    }
  }, 60_000);

  it("puts the pieces looks right after the 6 predominant looks in the same shuffled list", () => {
    for (const attemptId of ids.slice(0, 20)) {
      const style: Style = "tradicional";
      const all = oldPickLooks(PDF_GALLERY.slice(), attemptId, style, 99, []);
      const now = selectGallery({ attemptId, predominant: style, secondary: "romantico" });
      expect(files(now.predominantLooks)).toEqual(files(all.slice(0, 6)));
      expect(files(now.predominantPiecesLooks)).toEqual(files(all.slice(6, 9)));
    }
  });
});
