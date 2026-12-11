import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Style } from "@/lib/diagnostico/constants";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { makeAttemptId, makeImages, realInventory, romanticoFive, smallManifest } from "./pdf-gallery-selection-fixtures";

describe("selectGallery", () => {
  it("returns empty lists for a style missing from the manifest", () => {
    const r = selectGallery({ attemptId: makeAttemptId(1), predominant: "elegante", secondary: "dramatico", manifest: realInventory });
    expect(r).toEqual({ predominantLooks: [], predominantAccessories: [], secondaryLooks: [] });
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

  it("returns 3 looks, 3 accessories of 3 different types and 2 secondary looks", () => {
    const r = run(ids[0]);
    expect(r.predominantLooks).toHaveLength(3);
    expect(r.predominantAccessories).toHaveLength(3);
    expect(new Set(r.predominantAccessories.map((a) => a.type)).size).toBe(3);
    expect(r.secondaryLooks).toHaveLength(2);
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

  it("gives at least 20 different sets of 3 looks among 100 attempt ids", () => {
    const sets = new Set(ids.map((id) => files(run(id).predominantLooks).sort().join("|")));
    expect(sets.size).toBeGreaterThanOrEqual(20);
  });

  it("changes the secondary looks between attempts", () => {
    const sets = new Set(ids.map((id) => files(run(id).secondaryLooks).sort().join("|")));
    expect(sets.size).toBeGreaterThan(1);
  });

  it("returns 3 different sunglasses for a style with one accessory type", () => {
    ids.forEach((id) => {
      const r = run(id, romanticoFive, "romantico", "tradicional");
      expect(r.predominantLooks).toHaveLength(3);
      expect(r.predominantAccessories).toHaveLength(3);
      expect(new Set(files(r.predominantAccessories)).size).toBe(3);
      expect(r.predominantAccessories.every((a) => a.type === "oculos")).toBe(true);
    });
  });

  it("fills from the types already used when there are fewer than 3 types", () => {
    ids.slice(0, 30).forEach((id) => {
      const r = run(id, smallManifest);
      const types = r.predominantAccessories.map((a) => a.type);
      expect(r.predominantAccessories).toHaveLength(3);
      expect(types[0]).not.toBe(types[1]);
      expect(types[2]).toBe(types[0]);
      expect(new Set(files(r.predominantAccessories)).size).toBe(3);
    });
  });

  it("returns all images when fewer than the count exist", () => {
    const r = run(ids[3], [...makeImages("esportivo_natural", "look", null, 2), ...makeImages("esportivo_natural", "accessory", "bolsa", 1)]);
    expect(r.predominantLooks).toHaveLength(2);
    expect(r.predominantAccessories).toHaveLength(1);
    expect(r.secondaryLooks).toEqual([]);
  });

  it("returns 1 look for a style with 1 look", () => {
    const r = run(ids[4], smallManifest, "romantico", "tradicional");
    expect(r.predominantLooks).toHaveLength(1);
  });

  it("never repeats a file in any list", () => {
    ids.forEach((id) => {
      const r = run(id);
      [r.predominantLooks, r.predominantAccessories, r.secondaryLooks].forEach((list) => {
        expect(new Set(files(list)).size).toBe(list.length);
      });
    });
  });

  it("secondary looks never repeat predominant looks even when both styles are equal", () => {
    ids.forEach((id) => {
      const r = run(id, realInventory, "tradicional", "tradicional");
      const taken = files(r.predominantLooks);
      expect(r.secondaryLooks).toHaveLength(2);
      expect(files(r.secondaryLooks).some((f) => taken.indexOf(f) !== -1)).toBe(false);
    });
  });

  it("returns empty predominant lists for a style with no images and still fills the secondary looks", () => {
    const r = run(ids[5], realInventory, "elegante", "tradicional");
    expect(r.predominantLooks).toEqual([]);
    expect(r.predominantAccessories).toEqual([]);
    expect(r.secondaryLooks).toHaveLength(2);
  });

  it("returns no accessories for Criativo and 3 looks", () => {
    const r = run(ids[6], realInventory, "criativo", "tradicional");
    expect(r.predominantLooks).toHaveLength(3);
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
      const types = run(id).predominantAccessories.map((a) => a.type);
      expect(new Set(types).size).toBe(3);
    });
  });
});
