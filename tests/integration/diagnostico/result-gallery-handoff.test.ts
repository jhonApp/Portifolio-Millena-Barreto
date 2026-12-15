import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleResultGalleryPhoto } from "@/app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler";
import ResultView from "@/components/Diagnostico/ResultView";
import { STYLES, type Style } from "@/lib/diagnostico/constants";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { loadResultByToken } from "@/lib/diagnostico/result-page";
import { loadResultGallery, loadResultPhotos } from "@/lib/diagnostico/result-gallery";
import { RESULT_GALLERY_PLACES, RESULT_GALLERY_LIMITS, type ResultGalleryPlace } from "@/lib/diagnostico/result-gallery-types";
import { mintResultToken } from "@/lib/diagnostico/result-token";
import { resultImagesFor } from "@/lib/diagnostico/style-images";
import { adminClient, createGeneratedOrder } from "./helpers";

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];

beforeEach(() => {
  vi.stubEnv("APP_URL", "http://localhost:3001");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(async () => {
  if (orderIds.length) {
    await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
    await db.from("automation_errors").delete().in("order_id", orderIds);
  }
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

async function readyResult() {
  const created = await createGeneratedOrder(db);
  customerIds.push(created.customerId);
  orderIds.push(created.orderId);
  const token = await mintResultToken(db, created.orderId);
  const state = await loadResultByToken(db, token);
  if (state.state !== "ready") throw new Error("expected the ready state");
  return { ...created, token, content: state.content };
}

const imgTags = (html: string) => html.match(/<img[^>]*>/g) ?? [];
const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "";

/**
 * Stores, in the order's own result, scores above 0% for every style, so the inspiration block has four other
 * styles. The photo route reads the stored content, so the screen and the route see the same one.
 */
async function withAllStyles(orderId: string, token: string) {
  const { data } = await db.from("results").select("content").eq("order_id", orderId).single();
  const stored = data!.content as { predominant: { style: string }; percentages: Record<string, number> };
  const percentages = Object.fromEntries(STYLES.map((style) => [style, style === stored.predominant.style ? 40 : 12]));
  const { error } = await db
    .from("results")
    .update({ content: { ...stored, percentages } as never })
    .eq("order_id", orderId);
  if (error) throw new Error(error.message);
  const state = await loadResultByToken(db, token);
  if (state.state !== "ready") throw new Error("expected the ready state");
  return state.content;
}

describe("RF-01 gallery photos reach the result screen (RF-02)", () => {
  it("every photo of a real result appears in the section of its place and loads through the photo route", async () => {
    const { orderId, token } = await readyResult();
    const content = await withAllStyles(orderId, token);
    const gallery = await loadResultGallery(db, { token, orderId, content });
    for (const place of RESULT_GALLERY_PLACES) {
      // The default styles have photos, so the test cannot pass on an empty gallery.
      expect(gallery[place].length, place).toBeGreaterThan(0);
      expect(gallery[place].length, place).toBeLessThanOrEqual(RESULT_GALLERY_LIMITS[place]);
    }
    expect(gallery["predominant-looks"]).toHaveLength(6);
    expect(gallery["inspiration-looks"].length).toBeGreaterThanOrEqual(2);
    const listed = RESULT_GALLERY_PLACES.flatMap((place) => gallery[place]);

    const images = resultImagesFor(content.predominant.style as Style, content.secondary.style as Style);
    const html = renderToStaticMarkup(createElement(ResultView, { token, content, hasPdf: true, images, gallery }));

    const blocks = content.blocks as unknown as Array<{ title: string; paragraphs?: string[] }>;
    const result = blocks[0];
    const at = (text: string) => {
      const index = html.indexOf(text);
      expect(index, text).toBeGreaterThan(-1);
      return index;
    };
    const firstParagraph = at(result.paragraphs![0]);
    const secondParagraph = at(result.paragraphs![1]);
    const lastParagraph = at(result.paragraphs![2]);
    const piecesStart = at(blocks[1].title);
    const accessoriesStart = at(blocks[2].title);
    const guidanceStart = at(blocks[3].title);
    const notice = at("Enviamos o seu diagnóstico");

    const bounds: Record<ResultGalleryPlace, [number, number]> = {
      "predominant-looks": [firstParagraph, secondParagraph],
      "secondary-looks": [secondParagraph, lastParagraph],
      "secondary-accessories": [lastParagraph, piecesStart],
      "predominant-pieces-looks": [piecesStart, accessoriesStart],
      "predominant-accessories": [accessoriesStart, guidanceStart],
      "inspiration-looks": [guidanceStart, notice],
    };
    const sources = imgTags(html).map((tag) => attr(tag, "src"));
    for (const photo of listed) {
      expect(sources, photo.src).toContain(photo.src);
      const position = html.indexOf(photo.src);
      const [from, to] = bounds[photo.place];
      expect(position, photo.src).toBeGreaterThan(from);
      expect(position, photo.src).toBeLessThan(to);
    }

    for (const photo of listed) {
      const response = await handleResultGalleryPhoto({ token, place: photo.place, position: String(photo.position) });
      expect(response.status, photo.src).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    }
  });

  it("the screen photos are the photos of the selection the PDF receives, by file name, for all six places", async () => {
    const { orderId, token } = await readyResult();
    const content = await withAllStyles(orderId, token);
    const { data } = await db.from("orders").select("attempt_id").eq("id", orderId).single();
    const attemptId = data?.attempt_id;
    expect(attemptId).toBeTruthy();

    // What the PDF render receives for this order (render-diagnosis-pdf.ts chooseGallery).
    const forPdf = selectGallery({
      attemptId: attemptId as string,
      predominant: content.predominant.style as Style,
      secondary: content.secondary.style as Style,
      percentages: content.percentages,
    });
    // What the screen shows, by place and position.
    const forScreen = await loadResultPhotos(db, orderId, content);
    const gallery = await loadResultGallery(db, { token, orderId, content });

    const mapping = [
      ["predominant-looks", "predominantLooks"],
      ["secondary-looks", "secondaryLooks"],
      ["predominant-accessories", "predominantAccessories"],
      ["predominant-pieces-looks", "predominantPiecesLooks"],
      ["secondary-accessories", "secondaryAccessories"],
      ["inspiration-looks", "inspirationLooks"],
    ] as const;
    for (const [place, key] of mapping) {
      const expected = forPdf[key].map((image) => image.file);
      expect(expected.length, place).toBeGreaterThan(0);
      expect(forScreen[key].map((photo) => photo.image.file), place).toEqual(expected);
      expect(gallery[place], place).toHaveLength(expected.length);
      // The bytes the route returns are the bytes of the selected file.
      for (const [index, file] of Array.from(expected.entries())) {
        const response = await handleResultGalleryPhoto({ token, place, position: String(index + 1) });
        expect(response.status, `${place} ${index + 1}`).toBe(200);
        const body = Buffer.from(await response.arrayBuffer());
        const onDisk = readFileSync(path.join(process.cwd(), "assets", "pdf-gallery", ...file.split("/")));
        expect(body.equals(onDisk), `${place} ${index + 1} ${file}`).toBe(true);
      }
    }
  });
});
