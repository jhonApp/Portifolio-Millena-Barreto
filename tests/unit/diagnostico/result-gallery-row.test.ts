import { describe, expect, it } from "vitest";
import { chunkRows, galleryAltText, visiblePhotos } from "@/components/Diagnostico/ResultGalleryRow";
import { RESULT_GALLERY_PLACES, type ResultGalleryPhoto } from "@/lib/diagnostico/result-gallery-types";

const photos = (count: number): ResultGalleryPhoto[] =>
  Array.from({ length: count }, (_, i) => ({
    place: "predominant-looks",
    position: i + 1,
    src: `/x/${i + 1}`,
    width: 640,
    height: 960,
  }));

const positions = (rows: ResultGalleryPhoto[][]) => rows.map((row) => row.map((photo) => photo.position));

describe("gallery row rules", () => {
  it("chunkRows splits 6 photos into rows of 3", () => {
    expect(positions(chunkRows(photos(6), 3))).toEqual([[1, 2, 3], [4, 5, 6]]);
  });

  it("chunkRows splits 4 photos into rows of 2", () => {
    expect(positions(chunkRows(photos(4), 2))).toEqual([[1, 2], [3, 4]]);
  });

  it("chunkRows of nothing is no row", () => {
    expect(chunkRows([], 3)).toEqual([]);
  });

  it("5 visible photos make rows of 3 and 2 and closing up after a failure re-flows the rows", () => {
    expect(positions(chunkRows(photos(5), 3))).toEqual([[1, 2, 3], [4, 5]]);
    const afterFailure = visiblePhotos(photos(6), new Set([6]));
    expect(positions(chunkRows(afterFailure, 3))).toEqual([[1, 2, 3], [4, 5]]);
    const middle = visiblePhotos(photos(6), new Set([2]));
    expect(positions(chunkRows(middle, 3))).toEqual([[1, 3, 4], [5, 6]]);
  });

  it("a place whose photos all failed has no rows", () => {
    const shown = visiblePhotos(photos(6), new Set([1, 2, 3, 4, 5, 6]));
    expect(shown).toEqual([]);
    expect(chunkRows(shown, 3)).toEqual([]);
  });

  it("has a non-empty Portuguese alternative text for each of the six places", () => {
    const texts = RESULT_GALLERY_PLACES.map((place) => galleryAltText(place, "Romântico", 2, 6));
    expect(new Set(texts).size).toBe(6);
    for (const text of texts) expect(text).toContain("Romântico");
    expect(galleryAltText("predominant-looks", "Romântico", 1, 6)).toBe("Look de referência do estilo Romântico (1 de 6)");
    expect(galleryAltText("predominant-pieces-looks", "Romântico", 1, 3)).toBe("Look com as peças do estilo Romântico (1 de 3)");
    expect(galleryAltText("secondary-accessories", "Dramático", 3, 3)).toBe(
      "Acessório de referência do estilo Dramático, o seu segundo estilo (3 de 3)",
    );
    expect(galleryAltText("inspiration-looks", "Criativo", 2, 2)).toBe("Look de inspiração do estilo Criativo (2 de 2)");
  });
});
