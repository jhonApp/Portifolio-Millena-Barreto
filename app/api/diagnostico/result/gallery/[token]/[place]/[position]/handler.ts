import { apiError } from "@/lib/diagnostico/errors";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import { loadResultByToken } from "@/lib/diagnostico/result-page";
import { loadResultPhotos, photoAt } from "@/lib/diagnostico/result-gallery";
import { isResultGalleryPlace, RESULT_GALLERY_LIMITS } from "@/lib/diagnostico/result-gallery-types";
import { getSupabaseAdmin } from "@/lib/diagnostico/supabase-server";

const NOT_FOUND = "Imagem não encontrada.";
const POSITION = /^[1-9]$/;

// One generic answer for every refusal: an unknown, expired or revoked link, an unpaid order, an unknown place
// and a position outside the selection look the same, so nothing reveals whether an order exists.
const notFound = () => apiError("NOT_FOUND", NOT_FOUND, 404);

/**
 * Serves one gallery photo of a result to the holder of its access token. The photo is found by place and
 * position in the same list the result page builds (loadResultPhotos), so a listed address always loads.
 * The token, the attempt and the style are never logged.
 */
export async function handleResultGalleryPhoto(
  params: { token: string; place: string; position: string },
  options: { galleryDir?: string; manifest?: readonly GalleryImage[] } = {},
): Promise<Response> {
  const { token, place, position } = params;
  if (!isResultGalleryPlace(place) || !POSITION.test(position)) return notFound();
  const index = Number(position);
  if (index > RESULT_GALLERY_LIMITS[place]) return notFound();

  try {
    const db = getSupabaseAdmin();
    const state = await loadResultByToken(db, token);
    if (state.state !== "ready") return notFound();

    const loaded = await loadResultPhotos(db, state.orderId, state.content, options);
    const bytes = photoAt(loaded, place, index);
    if (!bytes) return notFound();

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(bytes.length),
        // For the person who holds the link only: a shared cache or a CDN must not keep the photo.
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    // Never log the token: it is the credential.
    console.error("result gallery route: unexpected error", error instanceof Error ? error.message : "unknown");
    return apiError("INTERNAL_ERROR", "Não foi possível carregar a imagem.", 500);
  }
}
