import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { loadGalleryPhotos } from "@/lib/diagnostico/pdf-gallery-photos";
import type { GallerySelection } from "@/lib/diagnostico/pdf-gallery-selection";
import { writeMarkerGallery } from "./pdf-gallery-helpers";

const dir = mkdtempSync(path.join(tmpdir(), "gallery-photos-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const image = (file: string, kind: "look" | "accessory" = "look"): GalleryImage => ({
  style: "tradicional",
  kind,
  type: kind === "look" ? null : "bolsa",
  file,
  width: 10,
  height: 10,
});
const good = image("tradicional/looks/a.jpg");
const missing = image("tradicional/looks/missing.jpg");
const empty = image("tradicional/looks/empty.jpg");
const text = image("tradicional/looks/text.jpg");

beforeAll(async () => {
  await writeMarkerGallery(dir, [good]);
  writeFileSync(path.join(dir, "tradicional", "looks", "empty.jpg"), Buffer.alloc(0));
  writeFileSync(path.join(dir, "tradicional", "looks", "text.jpg"), "this is not a picture at all");
});

const selection = (list: GalleryImage[]): GallerySelection => ({
  predominantLooks: list,
  predominantPiecesLooks: [],
  predominantAccessories: [],
  secondaryLooks: [],
  secondaryAccessories: [],
  inspirationLooks: [],
});

describe("the gallery photo loader", () => {
  it("reads a readable JPEG as bytes", () => {
    const loaded = loadGalleryPhotos(selection([good]), dir);
    expect(loaded.predominantLooks).toHaveLength(1);
    expect(loaded.predominantLooks[0].image).toBe(good);
    expect(loaded.predominantLooks[0].data[0]).toBe(0xff);
  });

  it("reports a missing file, an empty file and a text file named jpg, and never throws", () => {
    const skipped: string[] = [];
    const loaded = loadGalleryPhotos(selection([missing, good, empty, text]), dir, (i) => skipped.push(i.file));
    expect(loaded.predominantLooks.map((p) => p.image.file)).toEqual([good.file]);
    expect(skipped).toEqual([missing.file, empty.file, text.file]);
    expect(() => loadGalleryPhotos(selection([missing]), path.join(dir, "no-such-folder"))).not.toThrow();
  });

  it("reports the style and file of a skipped photo", () => {
    const seen: GalleryImage[] = [];
    loadGalleryPhotos(selection([missing]), dir, (i) => seen.push(i));
    expect(seen[0]).toMatchObject({ style: "tradicional", file: missing.file });
  });

  it("a failing report callback does not stop the load", () => {
    const loaded = loadGalleryPhotos(selection([missing, good]), dir, () => {
      throw new Error("boom");
    });
    expect(loaded.predominantLooks).toHaveLength(1);
  });

  it("skips a missing or non-JPEG photo in any of the six places and reports it", () => {
    const bad = [
      { ...good, file: "x/missing.jpg" },
      { ...good, file: "tradicional/looks/empty.jpg" },
      { ...good, file: "tradicional/looks/text.jpg" },
    ];
    const reported: string[] = [];
    const loaded = loadGalleryPhotos(
      {
        predominantLooks: [good, ...bad],
        predominantPiecesLooks: [good, ...bad],
        predominantAccessories: [good, ...bad],
        secondaryLooks: [good, ...bad],
        secondaryAccessories: [good, ...bad],
        inspirationLooks: [good, ...bad],
      },
      dir,
      (image) => reported.push(image.file),
    );
    for (const list of Object.values(loaded)) expect(list).toHaveLength(1);
    expect(reported).toHaveLength(18);
  });

  it("keeps the three rows apart", () => {
    mkdirSync(path.join(dir, "x"), { recursive: true });
    const loaded = loadGalleryPhotos(
      { ...selection([]), predominantLooks: [good], predominantAccessories: [good], secondaryLooks: [] },
      dir,
    );
    expect([loaded.predominantLooks.length, loaded.predominantAccessories.length, loaded.secondaryLooks.length]).toEqual([1, 1, 0]);
  });
});
