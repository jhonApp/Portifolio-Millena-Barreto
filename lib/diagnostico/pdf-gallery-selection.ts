import type { Style } from "./constants";
import { PDF_GALLERY, type GalleryImage } from "./pdf-gallery-manifest";
import { shuffleWithSeed } from "./seeded-shuffle";

// Pure, deterministic pick of the gallery photos of one diagnosis. Reads no file and never throws.

export const GALLERY_COUNTS = { predominantLooks: 3, predominantAccessories: 3, secondaryLooks: 2 } as const;

export type GallerySelection = {
  predominantLooks: GalleryImage[];
  predominantAccessories: GalleryImage[];
  secondaryLooks: GalleryImage[];
};

// Code-unit comparison: does not depend on the runtime locale.
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sortedByFile(list: GalleryImage[]): GalleryImage[] {
  return list.slice().sort((a, b) => compare(a.file, b.file));
}

function usable(manifest: readonly GalleryImage[] | undefined): GalleryImage[] {
  if (!Array.isArray(manifest)) return [];
  return manifest.filter(
    (entry) => !!entry && typeof entry.style === "string" && typeof entry.kind === "string" && typeof entry.file === "string",
  );
}

function pickLooks(
  entries: GalleryImage[],
  attemptId: string,
  style: Style,
  count: number,
  exclude: GalleryImage[],
): GalleryImage[] {
  const excluded = exclude.map((entry) => entry.file);
  const looks = entries.filter(
    (entry) => entry.style === style && entry.kind === "look" && excluded.indexOf(entry.file) === -1,
  );
  return shuffleWithSeed(sortedByFile(looks), `${attemptId}:gallery:look:${style}`).slice(0, count);
}

function pickAccessories(entries: GalleryImage[], attemptId: string, style: Style, count: number): GalleryImage[] {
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

export function selectGallery(input: {
  attemptId: string;
  predominant: Style;
  secondary: Style;
  manifest?: readonly GalleryImage[];
}): GallerySelection {
  const entries = usable(input.manifest === undefined ? PDF_GALLERY : input.manifest);
  const { attemptId, predominant, secondary } = input;
  const predominantLooks = pickLooks(entries, attemptId, predominant, GALLERY_COUNTS.predominantLooks, []);
  const secondaryLooks = pickLooks(entries, attemptId, secondary, GALLERY_COUNTS.secondaryLooks, predominantLooks);
  const predominantAccessories = pickAccessories(entries, attemptId, predominant, GALLERY_COUNTS.predominantAccessories);
  return { predominantLooks, predominantAccessories, secondaryLooks };
}
