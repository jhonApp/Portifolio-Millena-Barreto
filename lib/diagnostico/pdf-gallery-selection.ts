import { STYLES, type Style } from "./constants";
import { PDF_GALLERY, type GalleryImage } from "./pdf-gallery-manifest";
import { shuffleWithSeed } from "./seeded-shuffle";

// Pure, deterministic pick of the gallery photos of one diagnosis. Reads no file and never throws.

export const GALLERY_COUNTS = {
  predominantLooks: 6,
  predominantPiecesLooks: 3,
  predominantAccessories: 6,
  secondaryLooks: 4,
  secondaryAccessories: 3,
  inspirationLooksPerStyle: 2,
  inspirationLooksMax: 8,
} as const;

export type GallerySelection = {
  /** Up to 6 looks of the predominant style. */
  predominantLooks: GalleryImage[];
  /** Up to 3 more looks of the predominant style: the next 3 of the same shuffled list, so no look repeats. */
  predominantPiecesLooks: GalleryImage[];
  predominantAccessories: GalleryImage[];
  secondaryLooks: GalleryImage[];
  secondaryAccessories: GalleryImage[];
  /** Up to 8 looks, 2 per other style with a score above 0%, grouped by style in descending score order. */
  inspirationLooks: GalleryImage[];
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

/** Every look of a style, in the deterministic order of this attempt. Callers cut the list. */
function shuffledLooks(entries: GalleryImage[], attemptId: string, style: Style, exclude: GalleryImage[]): GalleryImage[] {
  const excluded = exclude.map((entry) => entry.file);
  const looks = entries.filter(
    (entry) => entry.style === style && entry.kind === "look" && excluded.indexOf(entry.file) === -1,
  );
  return shuffleWithSeed(sortedByFile(looks), `${attemptId}:gallery:look:${style}`);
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

/**
 * The styles that feed the inspiration looks: a score above 0%, neither the predominant nor the secondary
 * style, highest score first; a tie keeps the order of STYLES.
 */
function inspirationStyles(
  percentages: Partial<Record<Style, number>> | undefined,
  predominant: Style,
  secondary: Style,
): Style[] {
  if (!percentages) return [];
  return STYLES.filter((style) => style !== predominant && style !== secondary && (percentages[style] ?? 0) > 0)
    .map((style, order) => ({ style, order, score: percentages[style] ?? 0 }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map((entry) => entry.style);
}

export function selectGallery(input: {
  attemptId: string;
  predominant: Style;
  secondary: Style;
  /** The score of every style. Without it the inspiration looks are empty. */
  percentages?: Partial<Record<Style, number>>;
  manifest?: readonly GalleryImage[];
}): GallerySelection {
  const entries = usable(input.manifest === undefined ? PDF_GALLERY : input.manifest);
  const { attemptId, predominant, secondary } = input;

  // One shuffled list per style: the first 6 go to the result section, the next 3 to the pieces section.
  const predominantList = shuffledLooks(entries, attemptId, predominant, []);
  const predominantLooks = predominantList.slice(0, GALLERY_COUNTS.predominantLooks);
  const predominantPiecesLooks = predominantList.slice(
    GALLERY_COUNTS.predominantLooks,
    GALLERY_COUNTS.predominantLooks + GALLERY_COUNTS.predominantPiecesLooks,
  );
  const secondaryLooks = shuffledLooks(entries, attemptId, secondary, [...predominantLooks, ...predominantPiecesLooks]).slice(
    0,
    GALLERY_COUNTS.secondaryLooks,
  );

  const inspirationLooks: GalleryImage[] = [];
  for (const style of inspirationStyles(input.percentages, predominant, secondary)) {
    inspirationLooks.push(...shuffledLooks(entries, attemptId, style, []).slice(0, GALLERY_COUNTS.inspirationLooksPerStyle));
  }

  return {
    predominantLooks,
    predominantPiecesLooks,
    predominantAccessories: pickAccessories(entries, attemptId, predominant, GALLERY_COUNTS.predominantAccessories),
    secondaryLooks,
    secondaryAccessories: pickAccessories(entries, attemptId, secondary, GALLERY_COUNTS.secondaryAccessories),
    inspirationLooks: inspirationLooks.slice(0, GALLERY_COUNTS.inspirationLooksMax),
  };
}
