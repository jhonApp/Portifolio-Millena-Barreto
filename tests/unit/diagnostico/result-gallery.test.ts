import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Style } from "@/lib/diagnostico/constants";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { GALLERY_COUNTS, selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import {
  buildResultGallery,
  loadResultGallery,
  loadResultPhotos,
  photoAt,
} from "@/lib/diagnostico/result-gallery";
import {
  EMPTY_RESULT_GALLERY,
  RESULT_GALLERY_LIMITS,
  RESULT_GALLERY_PLACES,
  resultPhotoPath,
} from "@/lib/diagnostico/result-gallery-types";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import { writeMarkerGallery } from "./pdf-gallery-helpers";
import { makeAttemptId, realInventory } from "./pdf-gallery-selection-fixtures";

const dir = mkdtempSync(path.join(tmpdir(), "result-gallery-"));
const TOKEN = "A".repeat(43);
const ORDER = "order-1";

beforeAll(async () => {
  await writeMarkerGallery(dir, [...realInventory]);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));
afterEach(() => vi.restoreAllMocks());

function contentOf(predominant: Style, secondary: Style): DiagnosisContent {
  return { predominant: { style: predominant }, secondary: { style: secondary } } as unknown as DiagnosisContent;
}

type FakeDb = Parameters<typeof loadResultPhotos>[0];
/** Answers the one read of the loader: orders.attempt_id of the order. */
function fakeDb(attemptId: string | null, failure?: string): FakeDb {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () =>
            failure ? { data: null, error: { message: failure } } : { data: { attempt_id: attemptId }, error: null },
        }),
      }),
    }),
  } as unknown as FakeDb;
}

const files = (list: { image: GalleryImage }[]) => list.map((photo) => photo.image.file);

describe("the gallery photos of the result screen", () => {
  it("lists 6 + 3 looks and 6 accessories of the predominant style and 4 looks and 3 accessories of the secondary without repeating a photo", async () => {
    const loaded = await loadResultPhotos(fakeDb(makeAttemptId(1)), ORDER, contentOf("esportivo_natural", "tradicional"), {
      galleryDir: dir,
      manifest: realInventory,
    });
    expect(loaded.predominantLooks).toHaveLength(6);
    expect(loaded.predominantPiecesLooks).toHaveLength(3);
    expect(loaded.predominantAccessories).toHaveLength(6);
    expect(loaded.secondaryLooks).toHaveLength(4);
    // Tradicional has no accessories in the test inventory beyond its own list; esportivo is the predominant.
    expect(loaded.secondaryAccessories).toHaveLength(3);
    expect(loaded.predominantLooks.every((p) => p.image.style === "esportivo_natural" && p.image.kind === "look")).toBe(true);
    expect(loaded.predominantAccessories.every((p) => p.image.style === "esportivo_natural" && p.image.kind === "accessory")).toBe(true);
    expect(loaded.secondaryLooks.every((p) => p.image.style === "tradicional" && p.image.kind === "look")).toBe(true);
    const all = Object.values(loaded).flatMap((list) => files(list));
    expect(new Set(all).size).toBe(all.length);
  });

  it("the places and their limits are the ones of the PDF gallery", () => {
    expect(RESULT_GALLERY_LIMITS["predominant-looks"]).toBe(GALLERY_COUNTS.predominantLooks);
    expect(RESULT_GALLERY_LIMITS["predominant-accessories"]).toBe(GALLERY_COUNTS.predominantAccessories);
    expect(RESULT_GALLERY_LIMITS["secondary-looks"]).toBe(GALLERY_COUNTS.secondaryLooks);
    expect(RESULT_GALLERY_LIMITS["predominant-pieces-looks"]).toBe(GALLERY_COUNTS.predominantPiecesLooks);
    expect(RESULT_GALLERY_LIMITS["secondary-accessories"]).toBe(GALLERY_COUNTS.secondaryAccessories);
    expect(RESULT_GALLERY_LIMITS["inspiration-looks"]).toBe(GALLERY_COUNTS.inspirationLooksMax);
    expect(RESULT_GALLERY_PLACES).toHaveLength(6);
    // The first three places keep their old order, so an old list of places stays a prefix.
    expect(RESULT_GALLERY_PLACES.slice(0, 3)).toEqual(["predominant-looks", "secondary-looks", "predominant-accessories"]);
    // Every place fits the single digit the photo route accepts.
    for (const place of RESULT_GALLERY_PLACES) expect(RESULT_GALLERY_LIMITS[place]).toBeLessThanOrEqual(9);
  });

  it("the screen selection equals the PDF selection for 100 attempt identifiers and does not change between runs", async () => {
    for (let n = 1; n <= 100; n++) {
      const attemptId = makeAttemptId(n);
      const pdf = selectGallery({ attemptId, predominant: "tradicional", secondary: "romantico", manifest: realInventory });
      const first = await loadResultPhotos(fakeDb(attemptId), ORDER, contentOf("tradicional", "romantico"), {
        galleryDir: dir,
        manifest: realInventory,
      });
      const second = await loadResultPhotos(fakeDb(attemptId), ORDER, contentOf("tradicional", "romantico"), {
        galleryDir: dir,
        manifest: realInventory,
      });
      expect(files(first.predominantLooks)).toEqual(pdf.predominantLooks.map((i) => i.file));
      expect(files(first.predominantAccessories)).toEqual(pdf.predominantAccessories.map((i) => i.file));
      expect(files(first.secondaryLooks)).toEqual(pdf.secondaryLooks.map((i) => i.file));
      expect(files(second.predominantLooks)).toEqual(files(first.predominantLooks));
      expect(files(second.secondaryLooks)).toEqual(files(first.secondaryLooks));
    }
  });

  it("a style with no gallery photos gives empty lists", async () => {
    for (const style of ["elegante", "dramatico"] as const) {
      const loaded = await loadResultPhotos(fakeDb(makeAttemptId(2)), ORDER, contentOf(style, style === "elegante" ? "dramatico" : "elegante"), {
        galleryDir: dir,
        manifest: realInventory,
      });
      expect(loaded.predominantLooks).toEqual([]);
      expect(loaded.predominantAccessories).toEqual([]);
      expect(loaded.secondaryLooks).toEqual([]);
    }
    // Criativo has looks but no accessories.
    const criativo = await loadResultPhotos(fakeDb(makeAttemptId(3)), ORDER, contentOf("criativo", "elegante"), {
      galleryDir: dir,
      manifest: realInventory,
    });
    expect(criativo.predominantLooks).toHaveLength(6);
    expect(criativo.predominantAccessories).toEqual([]);
    const gallery = buildResultGallery(TOKEN, criativo);
    expect(gallery["predominant-accessories"]).toEqual([]);
    expect(gallery["secondary-looks"]).toEqual([]);
  });

  it("leaves out a missing or non-JPEG photo, keeps the others and logs the file without personal data", async () => {
    const attemptId = makeAttemptId(4);
    const wanted = selectGallery({ attemptId, predominant: "tradicional", secondary: "romantico", manifest: realInventory });
    const broken = wanted.predominantLooks[0];
    const damaged = wanted.predominantAccessories[1];
    const brokenPath = path.join(dir, ...broken.file.split("/"));
    const damagedPath = path.join(dir, ...damaged.file.split("/"));
    const brokenBytes = readFileSync(brokenPath);
    const damagedBytes = readFileSync(damagedPath);
    unlinkSync(brokenPath);
    writeFileSync(damagedPath, "not a picture");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const loaded = await loadResultPhotos(fakeDb(attemptId), ORDER, contentOf("tradicional", "romantico"), {
        galleryDir: dir,
        manifest: realInventory,
      });
      expect(files(loaded.predominantLooks)).toEqual(wanted.predominantLooks.slice(1).map((i) => i.file));
      expect(files(loaded.predominantAccessories)).toEqual(
        wanted.predominantAccessories.filter((i) => i.file !== damaged.file).map((i) => i.file),
      );
      expect(files(loaded.secondaryLooks)).toEqual(wanted.secondaryLooks.map((i) => i.file));
      const lines = logged.mock.calls.map((call) => call.map(String).join(" "));
      expect(lines.some((line) => line.includes(broken.file))).toBe(true);
      expect(lines.some((line) => line.includes(damaged.file))).toBe(true);
      for (const line of lines) {
        expect(line).not.toContain(attemptId);
        expect(line).not.toContain(TOKEN);
      }
      // The positions are counted after the skip, so the list and the route agree.
      const gallery = buildResultGallery(TOKEN, loaded);
      expect(gallery["predominant-looks"].map((p) => p.position)).toEqual([1, 2, 3, 4, 5]);
    } finally {
      writeFileSync(brokenPath, brokenBytes);
      writeFileSync(damagedPath, damagedBytes);
    }
  });

  it("an order without an attempt gives an empty gallery", async () => {
    const gallery = await loadResultGallery(fakeDb(null), { token: TOKEN, orderId: ORDER, content: contentOf("tradicional", "romantico") }, {
      galleryDir: dir,
      manifest: realInventory,
    });
    expect(gallery).toEqual(EMPTY_RESULT_GALLERY);
  });

  it("a read or selection that throws gives an empty gallery and never throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const gallery = await loadResultGallery(
      fakeDb(makeAttemptId(5), "boom"),
      { token: TOKEN, orderId: ORDER, content: contentOf("tradicional", "romantico") },
      { galleryDir: dir, manifest: realInventory },
    );
    expect(gallery).toEqual(EMPTY_RESULT_GALLERY);
  });

  it("addresses hold only the token, the place and the position", async () => {
    const attemptId = makeAttemptId(6);
    const loaded = await loadResultPhotos(fakeDb(attemptId), ORDER, contentOf("esportivo_natural", "tradicional"), {
      galleryDir: dir,
      manifest: realInventory,
    });
    const gallery = buildResultGallery(TOKEN, loaded);
    const all = RESULT_GALLERY_PLACES.flatMap((place) => gallery[place]);
    expect(all).toHaveLength(Object.values(loaded).flat().length);
    expect(all.length).toBeGreaterThan(8);
    for (const place of RESULT_GALLERY_PLACES) {
      gallery[place].forEach((photo, index) => {
        expect(photo.place).toBe(place);
        expect(photo.position).toBe(index + 1);
        expect(photo.src).toBe(resultPhotoPath(TOKEN, place, index + 1));
        expect(photo.src).toMatch(
          new RegExp(`^/api/diagnostico/result/gallery/${TOKEN}/(predominant-looks|secondary-looks|predominant-accessories|predominant-pieces-looks|secondary-accessories|inspiration-looks)/[1-8]$`),
        );
        expect(photo.src).not.toContain(attemptId);
        expect(photo.src).not.toMatch(/\.jpe?g|esportivo|tradicional|romantico|\/looks\/|\/accessories\//);
        const original = Object.values(loaded).flat().find(
          (p) => p.image.width === photo.width && p.image.height === photo.height,
        );
        expect(original).toBeDefined();
      });
    }
  });

  it("the bytes of a photo are found by place and position, and a position beyond the list is null", async () => {
    const loaded = await loadResultPhotos(fakeDb(makeAttemptId(7)), ORDER, contentOf("tradicional", "romantico"), {
      galleryDir: dir,
      manifest: realInventory,
    });
    expect(photoAt(loaded, "predominant-looks", 1)).toBe(loaded.predominantLooks[0].data);
    expect(photoAt(loaded, "secondary-looks", 2)).toBe(loaded.secondaryLooks[1].data);
    expect(photoAt(loaded, "secondary-looks", 5)).toBeNull();
    expect(photoAt(loaded, "predominant-pieces-looks", 1)).toBe(loaded.predominantPiecesLooks[0].data);
    expect(photoAt(loaded, "secondary-accessories", 1)).toBe(loaded.secondaryAccessories[0].data);
    expect(photoAt(loaded, "predominant-looks", 0)).toBeNull();
  });
});
