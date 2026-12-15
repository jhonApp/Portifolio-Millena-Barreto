import { readFileSync } from "node:fs";
import path from "node:path";
import type { GalleryImage } from "./pdf-gallery-manifest";
import type { GallerySelection } from "./pdf-gallery-selection";

// Reads the selected gallery photos as bytes. A photo that is missing, empty or not a JPEG is skipped
// and reported; nothing here throws, so a bad file never fails a paid diagnosis.

export type LoadedPhoto = { image: GalleryImage; data: Buffer };
export type LoadedGallery = {
  predominantLooks: LoadedPhoto[];
  predominantPiecesLooks: LoadedPhoto[];
  predominantAccessories: LoadedPhoto[];
  secondaryLooks: LoadedPhoto[];
  secondaryAccessories: LoadedPhoto[];
  inspirationLooks: LoadedPhoto[];
};

/** A JPEG starts with FF D8 FF and ends with FF D9. */
function isJpeg(data: Buffer): boolean {
  return (
    data.length > 4 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff &&
    data[data.length - 2] === 0xff &&
    data[data.length - 1] === 0xd9
  );
}

function readPhoto(image: GalleryImage, galleryDir: string): Buffer | null {
  try {
    const data = readFileSync(path.join(galleryDir, ...image.file.split("/")));
    return isJpeg(data) ? data : null;
  } catch {
    return null;
  }
}

function loadList(list: GalleryImage[], galleryDir: string, onSkip?: (image: GalleryImage) => void): LoadedPhoto[] {
  const loaded: LoadedPhoto[] = [];
  for (const image of Array.isArray(list) ? list : []) {
    const data = readPhoto(image, galleryDir);
    if (data) {
      loaded.push({ image, data });
      continue;
    }
    try {
      onSkip?.(image);
    } catch {
      // the report of a skipped photo never fails the render
    }
  }
  return loaded;
}

export function loadGalleryPhotos(
  selection: GallerySelection,
  galleryDir: string,
  onSkip?: (image: GalleryImage) => void,
): LoadedGallery {
  return {
    predominantLooks: loadList(selection.predominantLooks, galleryDir, onSkip),
    predominantPiecesLooks: loadList(selection.predominantPiecesLooks, galleryDir, onSkip),
    predominantAccessories: loadList(selection.predominantAccessories, galleryDir, onSkip),
    secondaryLooks: loadList(selection.secondaryLooks, galleryDir, onSkip),
    secondaryAccessories: loadList(selection.secondaryAccessories, galleryDir, onSkip),
    inspirationLooks: loadList(selection.inspirationLooks, galleryDir, onSkip),
  };
}
