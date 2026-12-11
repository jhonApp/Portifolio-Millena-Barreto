import { DIAGNOSIS_PDF_MAX_BYTES } from "./constants";

/**
 * Renders the PDF with the gallery; when the bytes exceed the 2 MB bucket limit it renders again
 * without the gallery, reports the first size once, and returns the second render.
 */
export async function renderWithGalleryFallback(
  render: (gallery: boolean) => Promise<Uint8Array>,
  onFallback: (size: number) => Promise<void>,
): Promise<Uint8Array> {
  const withGallery = await render(true);
  if (withGallery.length <= DIAGNOSIS_PDF_MAX_BYTES) return withGallery;
  try {
    await onFallback(withGallery.length);
  } catch {
    // reporting never blocks the delivery of the smaller PDF
  }
  return render(false);
}
