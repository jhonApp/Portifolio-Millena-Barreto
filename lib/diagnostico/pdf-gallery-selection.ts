import type { Style } from "./constants";
import { PDF_GALLERY, type GalleryImage } from "./pdf-gallery-manifest";

export const GALLERY_COUNTS = { predominantLooks: 3, predominantAccessories: 3, secondaryLooks: 2 } as const;

export type GallerySelection = {
  predominantLooks: GalleryImage[];
  predominantAccessories: GalleryImage[];
  secondaryLooks: GalleryImage[];
};

export function selectGallery(input: {
  attemptId: string;
  predominant: Style;
  secondary: Style;
  manifest?: readonly GalleryImage[];
}): GallerySelection {
  void input;
  void PDF_GALLERY;
  return { predominantLooks: [], predominantAccessories: [], secondaryLooks: [] };
}
