import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Style } from "@/lib/diagnostico/constants";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { STYLES } from "@/lib/diagnostico/constants";
import { PDF_GALLERY } from "@/lib/diagnostico/pdf-gallery-manifest";
import { fullInventory, makeAttemptId, makeImages, realInventory, romanticoFive, smallManifest } from "./pdf-gallery-selection-fixtures";

describe("selectGallery", () => {
  it("returns empty lists for a style missing from the manifest", () => {
    const r = selectGallery({ attemptId: makeAttemptId(1), predominant: "elegante", secondary: "dramatico", manifest: realInventory });
    expect(r).toEqual({
      predominantLooks: [],
      predominantPiecesLooks: [],
      predominantAccessories: [],
      secondaryLooks: expect.any(Array),
      secondaryAccessories: expect.any(Array),
      inspirationLooks: [],
    });
  });

  it("never throws for an empty manifest, an empty attempt id or malformed entries", () => {
    const bad = [null, {}, { style: "tradicional" }, { style: "tradicional", kind: "look" }] as unknown as GalleryImage[];
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: [] })).not.toThrow();
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: bad })).not.toThrow();
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: undefined })).not.toThrow();
  });

  it("module reads no file", () => {
    const source = readFileSync(path.join(process.cwd(), "lib/diagnostico/pdf-gallery-selection.ts"), "utf8");
    expect(source).not.toMatch(/from\s+["'](node:)?(fs|path)(\/promises)?["']/);
    expect(source).not.toMatch(/server-only/);
    expect(source).not.toMatch(/readFile|createReadStream/);
  });

  const ids = Array.from({ length: 100 }, (_, n) => makeAttemptId(n));
  const files = (list: GalleryImage[]) => list.map((i) => i.file);
  const run = (attemptId: string, manifest: readonly GalleryImage[] = realInventory, predominant: Style = "esportivo_natural", secondary: Style = "tradicional") =>
    selectGallery({ attemptId, predominant, secondary, manifest });

  it("returns 6 + 3 predominant looks, 6 accessories, 4 secondary looks and 3 secondary accessories with no repeated file", () => {
    const r = run(ids[0]);
    expect(r.predominantLooks).toHaveLength(6);
    expect(r.predominantPiecesLooks).toHaveLength(3);
    expect(r.predominantAccessories).toHaveLength(6);
    expect(new Set(r.predominantAccessories.map((a) => a.type)).size).toBe(6);
    expect(r.secondaryLooks).toHaveLength(4);
    expect(r.secondaryAccessories).toHaveLength(3);
    const all = Object.values(r).flat() as GalleryImage[];
    expect(new Set(files(all)).size).toBe(all.length);
  });

  it("holds at most 30 photos for every style as predominant with every other as secondary", () => {
    for (const predominant of STYLES) {
      for (const secondary of STYLES.filter((style) => style !== predominant)) {
        const r = selectGallery({
          attemptId: ids[8],
          predominant,
          secondary,
          percentages: { esportivo_natural: 10, tradicional: 10, elegante: 10, romantico: 10, criativo: 10, dramatico: 10 },
          manifest: PDF_GALLERY,
        });
        const all = Object.values(r).flat() as GalleryImage[];
        expect(all.length, `${predominant}/${secondary}`).toBeLessThanOrEqual(30);
        expect(new Set(files(all)).size, `${predominant}/${secondary}`).toBe(all.length);
        expect(r.predominantLooks.length).toBeGreaterThan(0);
      }
    }
  });

  it("accessories come only from the predominant style and looks only from their own style", () => {
    const r = run(ids[1]);
    expect(r.predominantLooks.every((i) => i.style === "esportivo_natural" && i.kind === "look")).toBe(true);
    expect(r.predominantAccessories.every((i) => i.style === "esportivo_natural" && i.kind === "accessory")).toBe(true);
    expect(r.secondaryLooks.every((i) => i.style === "tradicional" && i.kind === "look")).toBe(true);
  });

  it("gives the same selection for the same attempt over 100 runs", () => {
    const first = run(ids[2]);
    for (let n = 0; n < 100; n++) expect(run(ids[2])).toEqual(first);
  });

  it("gives the same selection when the manifest order is reversed or shuffled", () => {
    const reversed = realInventory.slice().reverse();
    const rotated = realInventory.slice(17).concat(realInventory.slice(0, 17));
    ids.slice(0, 20).forEach((id) => {
      const base = run(id);
      expect(run(id, reversed)).toEqual(base);
      expect(run(id, rotated)).toEqual(base);
    });
  });

  it("uses a code-unit sort that does not depend on the locale", () => {
    const source = readFileSync(path.join(process.cwd(), "lib/diagnostico/pdf-gallery-selection.ts"), "utf8");
    expect(source).not.toMatch(/localeCompare/);
  });

  it("gives at least 20 different sets of 6 looks among 100 attempt ids", () => {
    const sets = new Set(ids.map((id) => files(run(id).predominantLooks).sort().join("|")));
    expect(sets.size).toBeGreaterThanOrEqual(20);
  });

  it("changes the secondary looks between attempts", () => {
    const sets = new Set(ids.map((id) => files(run(id).secondaryLooks).sort().join("|")));
    expect(sets.size).toBeGreaterThan(1);
  });

  it("returns every different sunglasses for a style with one accessory type and fewer than 6", () => {
    ids.forEach((id) => {
      const r = run(id, romanticoFive, "romantico", "tradicional");
      expect(r.predominantLooks).toHaveLength(6);
      expect(r.predominantAccessories).toHaveLength(5);
      expect(new Set(files(r.predominantAccessories)).size).toBe(5);
      expect(r.predominantAccessories.every((a) => a.type === "oculos")).toBe(true);
    });
  });

  it("alternates the types and fills from the types already used when there are fewer types than photos", () => {
    ids.slice(0, 30).forEach((id) => {
      const r = run(id, smallManifest);
      const types = r.predominantAccessories.map((a) => a.type);
      expect(r.predominantAccessories).toHaveLength(4);
      expect(types[0]).not.toBe(types[1]);
      expect(types[2]).toBe(types[0]);
      expect(types[3]).toBe(types[1]);
      expect(new Set(files(r.predominantAccessories)).size).toBe(4);
    });
  });

  it("returns all images when fewer than the count exist", () => {
    const r = run(ids[3], [...makeImages("esportivo_natural", "look", null, 2), ...makeImages("esportivo_natural", "accessory", "bolsa", 1)]);
    expect(r.predominantLooks).toHaveLength(2);
    expect(r.predominantPiecesLooks).toEqual([]);
    expect(r.predominantAccessories).toHaveLength(1);
    expect(r.secondaryLooks).toEqual([]);
    expect(r.secondaryAccessories).toEqual([]);
  });

  it("returns 1 look for a style with 1 look", () => {
    const r = run(ids[4], smallManifest, "romantico", "tradicional");
    expect(r.predominantLooks).toHaveLength(1);
  });

  it("never repeats a file in any list", () => {
    ids.forEach((id) => {
      const r = run(id);
      [r.predominantLooks, r.predominantPiecesLooks, r.predominantAccessories, r.secondaryLooks, r.secondaryAccessories].forEach((list) => {
        expect(new Set(files(list)).size).toBe(list.length);
      });
    });
  });

  it("secondary looks never repeat predominant looks even when both styles are equal", () => {
    ids.forEach((id) => {
      const r = run(id, realInventory, "tradicional", "tradicional");
      const taken = [...files(r.predominantLooks), ...files(r.predominantPiecesLooks)];
      // 10 looks: 9 are taken by the predominant style, so only 1 is left.
      expect(r.secondaryLooks).toHaveLength(1);
      expect(files(r.secondaryLooks).some((f) => taken.indexOf(f) !== -1)).toBe(false);
    });
  });

  it("returns empty predominant lists for a style with no images and still fills the secondary looks", () => {
    const r = run(ids[5], realInventory, "elegante", "tradicional");
    expect(r.predominantLooks).toEqual([]);
    expect(r.predominantAccessories).toEqual([]);
    expect(r.secondaryLooks).toHaveLength(4);
  });

  it("returns no accessories for a style that has none and 6 + 3 looks", () => {
    const r = run(ids[6], realInventory, "criativo", "tradicional");
    expect(r.predominantLooks).toHaveLength(6);
    expect(r.predominantPiecesLooks).toHaveLength(3);
    expect(r.predominantAccessories).toEqual([]);
  });

  it("does not mutate the manifest", () => {
    const before = JSON.stringify(realInventory);
    ids.forEach((id) => run(id));
    expect(JSON.stringify(realInventory)).toBe(before);
  });

  it("returns new arrays on every call", () => {
    const a = run(ids[7]);
    const b = run(ids[7]);
    expect(a.predominantLooks).not.toBe(b.predominantLooks);
    expect(a.predominantAccessories).not.toBe(b.predominantAccessories);
    expect(a.secondaryLooks).not.toBe(b.secondaryLooks);
  });

  it("never selects two accessories of the same type while another type still has a photo", () => {
    ids.forEach((id) => {
      // Esportivo has 6 accessory types and 6 accessories are chosen: one of each.
      const types = run(id).predominantAccessories.map((a) => a.type);
      expect(new Set(types).size).toBe(6);
    });
  });

  const SCORES = { esportivo_natural: 19, tradicional: 14, elegante: 7, romantico: 12, criativo: 19, dramatico: 29 };
  const withScores = (id: string, percentages: Partial<Record<Style, number>>, manifest: readonly GalleryImage[] = fullInventory) =>
    selectGallery({ attemptId: id, predominant: "dramatico", secondary: "criativo", percentages, manifest });

  it("picks 2 looks each of the other styles with a score above 0, by descending score, at most 8", () => {
    const r = withScores(ids[9], SCORES);
    expect(r.inspirationLooks).toHaveLength(8);
    // Dramatico (29) and Criativo (19) are the main two; the rest by score: Esportivo 19, Tradicional 14, Romantico 12, Elegante 7.
    expect(r.inspirationLooks.map((image) => image.style)).toEqual([
      "esportivo_natural", "esportivo_natural", "tradicional", "tradicional", "romantico", "romantico", "elegante", "elegante",
    ]);
    expect(r.inspirationLooks.every((image) => image.kind === "look")).toBe(true);
  });

  it("breaks ties by the order of STYLES and skips a style at 0%", () => {
    const r = withScores(ids[10], { ...SCORES, tradicional: 12, romantico: 12, esportivo_natural: 0 });
    expect(r.inspirationLooks.map((image) => image.style)).toEqual(["tradicional", "tradicional", "romantico", "romantico", "elegante", "elegante"]);
  });

  it("returns no inspiration looks when the scores are not given", () => {
    expect(selectGallery({ attemptId: ids[11], predominant: "dramatico", secondary: "criativo", manifest: fullInventory }).inspirationLooks).toEqual([]);
  });

  it("returns what exists for a style with few photos: a style with 1 look gives 1, a style with none is skipped", () => {
    const few = [
      ...makeImages("dramatico", "look", null, 9),
      ...makeImages("criativo", "look", null, 5),
      ...makeImages("tradicional", "look", null, 1),
      ...makeImages("romantico", "accessory", "oculos", 3),
    ];
    const r = withScores(ids[12], { ...SCORES, esportivo_natural: 0, elegante: 0 }, few);
    expect(r.inspirationLooks.map((image) => image.style)).toEqual(["tradicional"]);
    expect(r.secondaryAccessories).toEqual([]);
  });

  it("takes the inspiration looks of a style from the same shuffled list that style would use as predominant", () => {
    const r = withScores(ids[13], SCORES);
    const asPredominant = selectGallery({ attemptId: ids[13], predominant: "tradicional", secondary: "elegante", manifest: fullInventory });
    expect(files(r.inspirationLooks.filter((image) => image.style === "tradicional"))).toEqual(files(asPredominant.predominantLooks.slice(0, 2)));
  });
});
