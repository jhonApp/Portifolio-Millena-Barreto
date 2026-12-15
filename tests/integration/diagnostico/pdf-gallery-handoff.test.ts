import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import { PDF_GALLERY } from "@/lib/diagnostico/pdf-gallery-manifest";
import { loadResultPhotos } from "@/lib/diagnostico/result-gallery";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import { diagnosisContentSchema } from "@/lib/diagnostico/schemas/diagnosis-content";
import { paintedImages, writeMarkerGallery } from "../../unit/diagnostico/pdf-gallery-helpers";
import { adminClient, createGeneratedOrder } from "./helpers";

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];
const scratch = mkdtempSync(path.join(tmpdir(), "pdf-gallery-handoff-"));

afterAll(async () => {
  rmSync(scratch, { recursive: true, force: true });
  if (orderIds.length) {
    await db.storage.from(DIAGNOSIS_BUCKET).remove(orderIds.map(diagnosisPdfPath));
    await db.from("automation_errors").delete().in("order_id", orderIds);
  }
  if (customerIds.length) await db.from("customers").delete().in("id", customerIds);
});

describe("RF-03: the PDF and the result screen show the same photos", () => {
  it("the screen contract and the PDF show the same files per place in the same order", async () => {
    const created = await createGeneratedOrder(db);
    customerIds.push(created.customerId);
    orderIds.push(created.orderId);
    const content = diagnosisContentSchema.parse(created.result.content);
    const { data } = await db.from("orders").select("attempt_id").eq("id", created.orderId).single();
    const attemptId = data!.attempt_id as string;

    // One marker file per manifest entry (a size of its own), so a painted image names its file.
    const marker = await writeMarkerGallery(scratch, [...PDF_GALLERY]);
    const key = (size: { width: number; height: number }) => `${size.width}x${size.height}`;

    // The screen contract (RF-01 loadResultPhotos, the list the result page and the photo route use).
    const screen = await loadResultPhotos(db, created.orderId, content, { galleryDir: scratch });
    const screenSizes = async (list: { data: Buffer }[]) => {
      const sizes: string[] = [];
      for (const photo of list) {
        const meta = await sharp(photo.data).metadata();
        sizes.push(key({ width: meta.width!, height: meta.height! }));
      }
      return sizes;
    };

    const pdf = await renderDiagnosisPdf(content, { customerName: "Maria", attemptId, galleryDir: scratch });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(9);
    const page = (n: number) => painted[n - 1].map(key);

    expect(screen.predominantLooks).toHaveLength(6);
    expect(page(2).slice(1)).toEqual(await screenSizes(screen.predominantLooks));
    expect(page(5)).toEqual(await screenSizes(screen.predominantPiecesLooks));
    expect(page(6)).toEqual(await screenSizes(screen.predominantAccessories));
    expect(page(7)).toEqual(await screenSizes([...screen.secondaryLooks, ...screen.secondaryAccessories]));
    expect(page(8)).toEqual(await screenSizes(screen.inspirationLooks));
    // Every size above is a marker of a manifest file, never an invented one.
    const known = new Set(Array.from(marker.values()).map(key));
    for (const size of [...page(5), ...page(6), ...page(7), ...page(8)]) expect(known.has(size)).toBe(true);
  });
});
