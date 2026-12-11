import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { makeAttemptId, realInventory } from "./pdf-gallery-selection-fixtures";

describe("selectGallery", () => {
  it("returns empty lists for a style missing from the manifest", () => {
    const r = selectGallery({ attemptId: makeAttemptId(1), predominant: "elegante", secondary: "dramatico", manifest: realInventory });
    expect(r).toEqual({ predominantLooks: [], predominantAccessories: [], secondaryLooks: [] });
  });

  it("never throws for an empty manifest, an empty attempt id or malformed entries", () => {
    const bad = [null, {}, { style: "tradicional" }, { style: "tradicional", kind: "look" }] as unknown as GalleryImage[];
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: [] })).not.toThrow();
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: bad })).not.toThrow();
    expect(() => selectGallery({ attemptId: "", predominant: "tradicional", secondary: "romantico", manifest: undefined as never })).not.toThrow();
  });

  it("module reads no file", () => {
    const source = readFileSync(path.join(process.cwd(), "lib/diagnostico/pdf-gallery-selection.ts"), "utf8");
    expect(source).not.toMatch(/from\s+["'](node:)?(fs|path)(\/promises)?["']/);
    expect(source).not.toMatch(/server-only/);
    expect(source).not.toMatch(/readFile|createReadStream/);
  });
});
