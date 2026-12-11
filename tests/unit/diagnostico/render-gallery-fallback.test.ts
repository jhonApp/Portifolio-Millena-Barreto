import { describe, expect, it, vi } from "vitest";
import { DIAGNOSIS_PDF_MAX_BYTES } from "@/lib/diagnostico/constants";
import { renderWithGalleryFallback } from "@/lib/diagnostico/render-with-gallery-fallback";

const bytes = (n: number) => new Uint8Array(n);

describe("the gallery size fallback", () => {
  it("delivers the first render when it is within the limit", async () => {
    const render = vi.fn(async () => bytes(DIAGNOSIS_PDF_MAX_BYTES));
    const onFallback = vi.fn(async () => {});
    const out = await renderWithGalleryFallback(render, onFallback);
    expect(out.length).toBe(DIAGNOSIS_PDF_MAX_BYTES);
    expect(render).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledWith(true);
    expect(onFallback).not.toHaveBeenCalled();
  });

  it("renders again without the gallery when the bytes exceed the limit and reports the size once", async () => {
    const render = vi.fn(async (gallery: boolean) => bytes(gallery ? DIAGNOSIS_PDF_MAX_BYTES + 1 : 1000));
    const onFallback = vi.fn(async () => {});
    const out = await renderWithGalleryFallback(render, onFallback);
    expect(out.length).toBe(1000);
    expect(render.mock.calls).toEqual([[true], [false]]);
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(onFallback).toHaveBeenCalledWith(DIAGNOSIS_PDF_MAX_BYTES + 1);
  });

  it("a failing report does not stop the delivery of the smaller PDF", async () => {
    const render = async (gallery: boolean) => bytes(gallery ? DIAGNOSIS_PDF_MAX_BYTES + 1 : 5);
    const out = await renderWithGalleryFallback(render, async () => {
      throw new Error("db down");
    });
    expect(out.length).toBe(5);
  });

  it("a render error is passed on to the caller", async () => {
    await expect(
      renderWithGalleryFallback(
        async () => {
          throw new Error("render failed");
        },
        async () => {},
      ),
    ).rejects.toThrow("render failed");
  });

  it("the report carries the size only, no personal data", async () => {
    const onFallback = vi.fn(async (_size: number) => {});
    await renderWithGalleryFallback(async (g) => bytes(g ? DIAGNOSIS_PDF_MAX_BYTES + 10 : 1), onFallback);
    expect(onFallback.mock.calls[0]).toHaveLength(1);
    expect(typeof onFallback.mock.calls[0][0]).toBe("number");
  });
});
