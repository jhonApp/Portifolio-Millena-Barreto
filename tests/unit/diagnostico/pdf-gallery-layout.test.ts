import { describe, expect, it } from "vitest";
import { GALLERY_ROWS, layoutRow, type RowPhoto } from "@/lib/diagnostico/pdf-gallery-layout";

const photo = (file: string, width: number, height: number): RowPhoto => ({ file, width, height });
const spec = GALLERY_ROWS.predominantLooks;

describe("pdf gallery row layout", () => {
  it("a row has the same width for every photo and no photo is higher than the maximum", () => {
    const row = layoutRow(spec, [photo("a", 400, 560), photo("b", 400, 800), photo("c", 400, 948)]);
    expect(new Set(row.items.map((item) => item.width)).size).toBe(1);
    for (const item of row.items) expect(item.height).toBeLessThanOrEqual(spec.maxHeight);
  });

  it("keeps the ratio of each photo", () => {
    const row = layoutRow(spec, [photo("a", 400, 560), photo("b", 400, 800)]);
    expect(row.items[0].height / row.items[0].width).toBeCloseTo(1.4, 1);
    expect(row.items[1].height / row.items[1].width).toBeCloseTo(2, 1);
  });

  it("uses the maximum width when every photo fits", () => {
    expect(layoutRow(spec, [photo("a", 400, 560)]).width).toBe(spec.maxWidth);
  });

  it("a tall photo narrows the whole row", () => {
    const row = layoutRow(spec, [photo("a", 400, 560), photo("b", 100, 290)]);
    expect(row.width).toBe(Math.floor(spec.maxHeight / 2.9));
    expect(row.width).toBeLessThan(spec.maxWidth);
  });

  it("a row of fewer photos keeps the same width", () => {
    const full = layoutRow(spec, Array.from({ length: 6 }, (_, i) => photo(String(i), 400, 600)));
    const short = layoutRow(spec, [photo("a", 400, 600), photo("b", 400, 600)]);
    expect(short.width).toBe(full.width);
    expect(short.items).toHaveLength(2);
  });

  it("an empty row, or photos without a size, draw nothing", () => {
    expect(layoutRow(spec, [])).toEqual({ width: 0, items: [] });
    expect(layoutRow(spec, [photo("a", 0, 0)])).toEqual({ width: 0, items: [] });
  });

  it("holds no more photos than the slots", () => {
    expect(layoutRow(spec, Array.from({ length: 9 }, (_, i) => photo(String(i), 400, 600))).items).toHaveLength(6);
  });

  it("every row fits the usable width of the page", () => {
    for (const row of Object.values(GALLERY_ROWS)) {
      expect(row.slots * row.maxWidth + (row.slots - 1) * row.gap).toBeLessThanOrEqual(483.28);
    }
  });
});
