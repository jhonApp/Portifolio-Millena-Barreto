import "server-only";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { GalleryImage } from "./pdf-gallery-manifest";
import { loadGalleryPhotos, type LoadedGallery } from "./pdf-gallery-photos";
import { selectGallery } from "./pdf-gallery-selection";
import {
  EMPTY_RESULT_GALLERY,
  RESULT_GALLERY_PLACES,
  resultPhotoPath,
  type ResultGallery,
  type ResultGalleryPhoto,
  type ResultGalleryPlace,
} from "./result-gallery-types";
import type { DiagnosisContent } from "./schemas/diagnosis-content";

type Db = SupabaseClient<Database>;

// The gallery photos of a result screen. The photos are chosen with the rule of the PDF (selectGallery) from
// the same attempt and the same two styles, so the screen and the PDF show the same photos. A photo that is
// missing or damaged is left out here, so the page never lists an address that cannot load and the photo
// route finds the same photo at the same position.

export const EMPTY_LOADED_GALLERY: LoadedGallery = {
  predominantLooks: [],
  predominantPiecesLooks: [],
  predominantAccessories: [],
  secondaryLooks: [],
  secondaryAccessories: [],
  inspirationLooks: [],
};

const LOADED_KEY: Record<ResultGalleryPlace, keyof LoadedGallery> = {
  "predominant-looks": "predominantLooks",
  "secondary-looks": "secondaryLooks",
  "predominant-accessories": "predominantAccessories",
  "predominant-pieces-looks": "predominantPiecesLooks",
  "secondary-accessories": "secondaryAccessories",
  "inspiration-looks": "inspirationLooks",
};

function defaultGalleryDir(): string {
  // Built from a function result, like the PDF does, so the file tracer does not pack the whole tree;
  // next.config.mjs includes the gallery files explicitly for the places that read them.
  return path.join(process.cwd(), ...["assets", "pdf-gallery"]);
}

/** The photos (with their bytes) of one paid order, or an empty gallery. Never throws. */
export async function loadResultPhotos(
  db: Db,
  orderId: string,
  content: DiagnosisContent,
  options: { galleryDir?: string; manifest?: readonly GalleryImage[] } = {},
): Promise<LoadedGallery> {
  try {
    const { data, error } = await db.from("orders").select("attempt_id").eq("id", orderId).maybeSingle();
    if (error) throw new Error(error.message);
    // An order whose customer was erased has no attempt: nothing to choose from.
    if (!data?.attempt_id) return EMPTY_LOADED_GALLERY;

    const selection = selectGallery({
      attemptId: data.attempt_id,
      predominant: content.predominant.style,
      secondary: content.secondary.style,
      percentages: content.percentages,
      ...(options.manifest ? { manifest: options.manifest } : {}),
    });
    return loadGalleryPhotos(selection, options.galleryDir ?? defaultGalleryDir(), (image) => {
      // The manifest path holds no personal data; the token and the attempt are never logged.
      console.error("result gallery: photo skipped", image.file);
    });
  } catch (error) {
    console.error("result gallery: selection failed", error instanceof Error ? error.message : "unknown");
    return EMPTY_LOADED_GALLERY;
  }
}

/** Turns the loaded photos into the ordered list of addresses the screen needs. Pure. */
export function buildResultGallery(token: string, loaded: LoadedGallery): ResultGallery {
  const gallery: ResultGallery = { ...EMPTY_RESULT_GALLERY };
  for (const place of RESULT_GALLERY_PLACES) {
    const photos: ResultGalleryPhoto[] = loaded[LOADED_KEY[place]].map((photo, index) => ({
      place,
      position: index + 1,
      src: resultPhotoPath(token, place, index + 1),
      width: photo.image.width,
      height: photo.image.height,
      // Only the inspiration looks are grouped by style on the screen.
      ...(place === "inspiration-looks" ? { style: photo.image.style } : {}),
    }));
    gallery[place] = photos;
  }
  return gallery;
}

/** The gallery of the result page for a ready result. Never throws; any failure gives an empty gallery. */
export async function loadResultGallery(
  db: Db,
  input: { token: string; orderId: string; content: DiagnosisContent },
  options?: { galleryDir?: string; manifest?: readonly GalleryImage[] },
): Promise<ResultGallery> {
  const loaded = await loadResultPhotos(db, input.orderId, input.content, options);
  return buildResultGallery(input.token, loaded);
}

/** The bytes of the photo at a place and a position, or null. Used by the photo route. */
export function photoAt(loaded: LoadedGallery, place: ResultGalleryPlace, position: number): Buffer | null {
  return loaded[LOADED_KEY[place]][position - 1]?.data ?? null;
}
