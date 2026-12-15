import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleResultGalleryPhoto } from "@/app/api/diagnostico/result/gallery/[token]/[place]/[position]/handler";
import { DIAGNOSIS_BUCKET, diagnosisPdfPath } from "@/lib/diagnostico/diagnosis-storage";
import { loadResultByToken } from "@/lib/diagnostico/result-page";
import { loadResultGallery } from "@/lib/diagnostico/result-gallery";
import { RESULT_GALLERY_PLACES } from "@/lib/diagnostico/result-gallery-types";
import { generateResultToken, hashToken, mintResultToken } from "@/lib/diagnostico/result-token";
import { adminClient, createApprovedOrder, createGeneratedOrder } from "./helpers";

const db = adminClient();
const customerIds: string[] = [];
const orderIds: string[] = [];

async function generated() {
  const created = await createGeneratedOrder(db);
  customerIds.push(created.customerId);
  orderIds.push(created.orderId);
  return created;
}

const ask = (token: string, place: string, position: string) => handleResultGalleryPhoto({ token, place, position });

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

/** The gallery of a real result, built the way the result page builds it. */
async function galleryOf(token: string, orderId: string) {
  const state = await loadResultByToken(db, token);
  if (state.state !== "ready") throw new Error("expected the ready state");
  return loadResultGallery(db, { token, orderId, content: state.content });
}

const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[bytes.length - 1] === 0xd9;

describe("GET /api/diagnostico/result/gallery/[token]/[place]/[position]", () => {
  it("returns the JPEG of a listed photo with its content type and a private cache setting", async () => {
    const { orderId } = await generated();
    const token = await mintResultToken(db, orderId);
    const gallery = await galleryOf(token, orderId);
    const listed = RESULT_GALLERY_PLACES.flatMap((place) => gallery[place]);
    // The default answers give a style that has photos, so the test cannot pass on an empty list.
    expect(listed.length).toBeGreaterThan(0);

    for (const photo of listed) {
      const response = await ask(token, photo.place, String(photo.position));
      expect(response.status, photo.src).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/jpeg");
      expect(response.headers.get("Cache-Control")).toBe("private, max-age=3600");
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(Number(response.headers.get("Content-Length"))).toBe(bytes.length);
      expect(isJpeg(bytes)).toBe(true);
    }
  });

  it("refuses an unknown, expired or revoked link and an unpaid order with the same 404", async () => {
    const { orderId } = await generated();
    const good = await mintResultToken(db, orderId);
    const place = "predominant-looks";
    expect((await ask(good, place, "1")).status).toBe(200);

    const expired = await mintResultToken(db, orderId);
    await db.from("result_tokens").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("token_hash", hashToken(expired));
    const revoked = await mintResultToken(db, orderId);
    await db.from("result_tokens").update({ revoked_at: new Date().toISOString() }).eq("token_hash", hashToken(revoked));

    const unpaidOrder = await createApprovedOrder(db);
    customerIds.push(unpaidOrder.customerId);
    orderIds.push(unpaidOrder.orderId);
    await db.from("orders").update({ status: "PENDING", approved_at: null }).eq("id", unpaidOrder.orderId);
    await db.from("payments").update({ status: "PENDING" }).eq("order_id", unpaidOrder.orderId);
    const unpaid = await mintResultToken(db, unpaidOrder.orderId);

    const bodies = new Set<string>();
    for (const token of [generateResultToken(), "abc", "../../etc/passwd", expired, revoked, unpaid]) {
      const response = await ask(token, place, "1");
      expect(response.status, token).toBe(404);
      expect(response.headers.get("Content-Type")).not.toBe("image/jpeg");
      const text = await response.text();
      expect(text).not.toContain(orderId);
      expect(text).not.toContain(unpaidOrder.orderId);
      bodies.add(text);
    }
    // Every refusal says the same thing.
    expect(bodies.size).toBe(1);
  });

  it("a position beyond the selection and an unknown place are 404 and never another photo", async () => {
    const { orderId } = await generated();
    const token = await mintResultToken(db, orderId);
    const gallery = await galleryOf(token, orderId);

    // One position after the last listed photo of each place, and the places' hard limits.
    for (const place of RESULT_GALLERY_PLACES) {
      const next = gallery[place].length + 1;
      expect((await ask(token, place, String(next))).status, `${place}/${next}`).toBe(404);
    }
    for (const [place, position] of [
      ["predominant-looks", "0"],
      ["predominant-looks", "7"],
      ["secondary-looks", "5"],
      ["predominant-pieces-looks", "4"],
      ["secondary-accessories", "4"],
      ["inspiration-looks", "9"],
      ["predominant-looks", "-1"],
      ["predominant-looks", "1.5"],
      ["predominant-looks", "01"],
      ["predominant-looks", "09"],
      ["predominant-looks", "x"],
      ["secondary", "1"],
      ["../../etc", "1"],
      ["", "1"],
    ]) {
      expect((await ask(token, place, position)).status, `${place}/${position}`).toBe(404);
    }
  });
});
