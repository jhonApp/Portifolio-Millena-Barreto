// Sizes a row of gallery photos for the PDF so every photo is shown whole: all photos of a row share one
// width, each height follows the photo's own ratio (from the manifest), and the tallest photo never passes
// the row's maximum height. Pure: no file access, so it is tested without rendering.

export type GalleryRowSpec = { slots: number; gap: number; maxWidth: number; maxHeight: number };

export type RowPhoto = { file: string; width: number; height: number };

export type RowLayout = { width: number; items: Array<{ file: string; width: number; height: number }> };

// Points on an A4 page (usable width 483.28 inside the 56 pt margins). The maximum heights are the free height
// of the page that holds the row, measured with the longest published texts (pdf-gallery-pages.test.ts proves
// that no page overflows); when a page does not fit, lower the maximum height here, never add a page.
export const GALLERY_ROWS = {
  predominantLooks: { slots: 6, gap: 6, maxWidth: 75, maxHeight: 190 },
  piecesLooks: { slots: 3, gap: 10, maxWidth: 150, maxHeight: 260 },
  predominantAccessories: { slots: 6, gap: 6, maxWidth: 75, maxHeight: 180 },
  secondaryLooks: { slots: 4, gap: 10, maxWidth: 113, maxHeight: 220 },
  secondaryAccessories: { slots: 3, gap: 10, maxWidth: 113, maxHeight: 150 },
  inspirationGroup: { slots: 2, gap: 10, maxWidth: 112, maxHeight: 235 },
} as const satisfies Record<string, GalleryRowSpec>;

/** Never throws: a photo with no usable size is left out, and an empty row has width 0. */
export function layoutRow(spec: GalleryRowSpec, photos: RowPhoto[]): RowLayout {
  const usable = photos.filter((photo) => photo.width > 0 && photo.height > 0).slice(0, spec.slots);
  if (usable.length === 0) return { width: 0, items: [] };
  const largestRatio = Math.max(...usable.map((photo) => photo.height / photo.width));
  const width = Math.max(1, Math.min(spec.maxWidth, Math.floor(spec.maxHeight / largestRatio)));
  return {
    width,
    items: usable.map((photo) => ({
      file: photo.file,
      width,
      height: Math.round((width * photo.height) / photo.width * 100) / 100,
    })),
  };
}
