import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleResultGalleryPhoto } from "@/app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler";
import ResultView from "@/components/Diagnostico/ResultView";
import type { Style } from "@/lib/diagnostico/constants";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import { selectGallery } from "@/lib/diagnostico/pdf-gallery-selection";
import { loadResultByToken } from "@/lib/diagnostico/result-page";
import { loadResultGallery, loadResultPhotos } from "@/lib/diagnostico/result-gallery";
import { RESULT_GALLERY_PLACES, type ResultGalleryPlace } from "@/lib/diagnostico/result-gallery-types";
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

describe("RF-01 gallery photos reach the result screen (RF-02)", () => {
  it("every photo address of a real result loads through the photo route and appears in the section of its place", async () => {
    const { orderId, token, content } = await readyResult();
    const gallery = await loadResultGallery(db, { token, orderId, content });
    const listed = RESULT_GALLERY_PLACES.flatMap((place) => gallery[place]);
    // The default answers give styles with photos, so the test cannot pass on an empty gallery. The screen
    // still has rows for the first three places only; the larger gallery has its own feature.
    expect(listed.length).toBeGreaterThanOrEqual(8);
    const ROWS: Partial<Record<ResultGalleryPlace, number>> = {
      "predominant-looks": 3,
      "secondary-looks": 2,
      "predominant-accessories": 3,
    };

    const images = resultImagesFor(content.predominant.style as Style, content.secondary.style as Style);
    const html = renderToStaticMarkup(createElement(ResultView, { token, content, hasPdf: true, images, gallery }));

    const blocks = content.blocks as unknown as Array<{ title: string; paragraphs?: string[] }>;
    const result = blocks[0];
    const at = (text: string) => {
      const index = html.indexOf(text);
      expect(index, text).toBeGreaterThan(-1);
      return index;
    };
    const resultStart = at(result.title);
    const piecesStart = at(blocks[1].title);
    const accessoriesStart = at(blocks[2].title);
    const guidanceStart = at(blocks[3].title);
    const secondParagraph = at(result.paragraphs![1]);
    const lastParagraph = at(result.paragraphs![2]);

    const sources = imgTags(html).map((tag) => attr(tag, "src"));
    for (const photo of listed.filter((item) => item.position <= (ROWS[item.place] ?? 0))) {
      const index = sources.indexOf(photo.src);
      expect(index, photo.src).toBeGreaterThan(-1);
      const position = html.indexOf(photo.src);
      const bounds: Record<ResultGalleryPlace, [number, number]> = {
        "predominant-looks": [lastParagraph, piecesStart],
        "secondary-looks": [secondParagraph, lastParagraph],
        "predominant-accessories": [accessoriesStart, guidanceStart],
        "predominant-pieces-looks": [0, 0],
        "secondary-accessories": [0, 0],
        "inspiration-looks": [0, 0],
      };
      const [from, to] = bounds[photo.place];
      expect(position, photo.src).toBeGreaterThan(from);
      expect(position, photo.src).toBeLessThan(to);
      expect(position).toBeGreaterThan(resultStart);
    }

    for (const photo of listed) {
      const response = await handleResultGalleryPhoto({ token, place: photo.place, position: String(photo.position) });
      expect(response.status, photo.src).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    }
  });

  it("the 8 photos of the screen are the 8 photos of PDF pages 5, 6 and 7", async () => {
    const { orderId, token, content } = await readyResult();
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

    const files = (list: { image: { file: string } }[]) => list.map((photo) => photo.image.file);
    expect(files(forScreen.predominantLooks)).toEqual(forPdf.predominantLooks.map((image) => image.file));
    expect(files(forScreen.secondaryLooks)).toEqual(forPdf.secondaryLooks.map((image) => image.file));
    expect(files(forScreen.predominantAccessories)).toEqual(forPdf.predominantAccessories.map((image) => image.file));
    expect(files(forScreen.predominantPiecesLooks)).toEqual(forPdf.predominantPiecesLooks.map((image) => image.file));
    expect(files(forScreen.secondaryAccessories)).toEqual(forPdf.secondaryAccessories.map((image) => image.file));
    expect(files(forScreen.inspirationLooks)).toEqual(forPdf.inspirationLooks.map((image) => image.file));
    expect(gallery["predominant-looks"]).toHaveLength(forPdf.predominantLooks.length);
    expect(gallery["secondary-looks"]).toHaveLength(forPdf.secondaryLooks.length);
    expect(gallery["predominant-accessories"]).toHaveLength(forPdf.predominantAccessories.length);
    expect(gallery["predominant-pieces-looks"]).toHaveLength(forPdf.predominantPiecesLooks.length);
    expect(gallery["secondary-accessories"]).toHaveLength(forPdf.secondaryAccessories.length);
    expect(gallery["inspiration-looks"]).toHaveLength(forPdf.inspirationLooks.length);
  });
});
