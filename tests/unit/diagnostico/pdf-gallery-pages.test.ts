import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Style } from "@/lib/diagnostico/constants";
import { DIAGNOSIS_PDF_MAX_BYTES } from "@/lib/diagnostico/constants";
import { DiagnosisDocument, registerPdfFonts } from "@/lib/diagnostico/diagnosis-pdf";
import { PDF_GALLERY } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery, type GallerySelection } from "@/lib/diagnostico/pdf-gallery-selection";
import { renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import {
  ATTEMPT_ID,
  allSelected,
  compose,
  countsOf,
  pageTexts,
  paintedImages,
  writeMarkerGallery,
  type Painted,
} from "./pdf-gallery-helpers";

const REAL_GALLERY = path.join(process.cwd(), "assets", "pdf-gallery");
const NAME = "Maria Souza Lima";
const scratch = mkdtempSync(path.join(tmpdir(), "pdf-gallery-pages-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
afterEach(() => vi.restoreAllMocks());

const EMPTY: GallerySelection = {
  predominantLooks: [],
  predominantPiecesLooks: [],
  predominantAccessories: [],
  secondaryLooks: [],
  secondaryAccessories: [],
  inspirationLooks: [],
};

/** Renders the document with a hand-built selection. */
async function renderWith(content: DiagnosisContent, gallery: GallerySelection, galleryDir: string): Promise<Uint8Array> {
  registerPdfFonts();
  const element = createElement(DiagnosisDocument, { content, customerName: NAME, gallery, galleryDir });
  return new Uint8Array(await renderToBuffer(element as never));
}

const sizeOf = (p: Painted) => `${p.width}x${p.height}`;
const sizes = (map: Map<string, Painted>, list: { file: string }[]) => list.map((i) => sizeOf(map.get(i.file)!));
const pagesSizes = (pages: Painted[][], page: number) => pages[page - 1].map(sizeOf);

const normalized = (text: string) => text.toLowerCase().replace(/\s+/g, " ");

describe("the gallery pages of the diagnosis PDF", () => {
  it("predominant tradicional and secondary romantico: 3 looks on page 5, 3 accessories on page 6, 2 looks and the title on page 7, in 8 pages", async () => {
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(8);
    expect(countsOf(painted)).toEqual([1, 1, 1, 2, 3, 3, 2, 0]);
    const texts = await pageTexts(pdf);
    expect(normalized(texts[6])).toContain("para se inspirar também: romântico");
    expect(normalized(texts[4])).not.toContain("para se inspirar");
  }, 60_000);

  it("the longest texts with the heaviest photos give 8 pages, at most 1.5 MB, in 10 s or less", async () => {
    const size = (file: string) => statSync(path.join(REAL_GALLERY, file)).size;
    const heaviest = (style: Style, kind: "look" | "accessory", count: number) =>
      PDF_GALLERY.filter((g) => g.style === style && g.kind === kind)
        .sort((a, b) => size(b.file) - size(a.file))
        .slice(0, count);
    const withImages = Array.from(new Set(PDF_GALLERY.map((g) => g.style)));
    for (const predominant of withImages) {
      for (const secondary of withImages.filter((s) => s !== predominant)) {
        const selection: GallerySelection = {
          predominantLooks: heaviest(predominant, "look", 3),
          predominantAccessories: heaviest(predominant, "accessory", 3),
          secondaryLooks: heaviest(secondary, "look", 2),
          predominantPiecesLooks: [],
          secondaryAccessories: [],
          inspirationLooks: [],
        };
        const started = Date.now();
        const pdf = await renderWith(compose(predominant, secondary, true), selection, REAL_GALLERY);
        const label = `${predominant} > ${secondary}`;
        expect(Date.now() - started, `${label}: time`).toBeLessThanOrEqual(10_000);
        expect(pdf.length, `${label}: size`).toBeLessThanOrEqual(1.5 * 1024 * 1024);
        expect(pdf.length).toBeLessThan(DIAGNOSIS_PDF_MAX_BYTES);
        const painted = await paintedImages(pdf);
        expect(painted, `${label}: pages`).toHaveLength(8);
        const accessories = selection.predominantAccessories.length; // Criativo has no accessory photos yet
        expect(countsOf(painted).slice(4, 7), `${label}: rows`).toEqual([3, accessories, 2]);
      }
    }
  }, 240_000);

  it("a style without images gives the PDF of before: no rows, no title, no empty frame", async () => {
    // Every style has gallery photos now, so "no images" is built by hand: no attempt, the gallery switched
    // off, and an empty selection must all give the PDF of before.
    const content = compose("elegante", "dramatico");
    const without = await renderDiagnosisPdf(content, { customerName: NAME, gallery: false });
    const empty = await renderWith(content, EMPTY, REAL_GALLERY);
    for (const pdf of [without, empty]) {
      const painted = await paintedImages(pdf);
      expect(painted).toHaveLength(8);
      expect(countsOf(painted)).toEqual([1, 1, 1, 2, 0, 0, 0, 0]);
    }
    expect(await pageTexts(empty)).toEqual(await pageTexts(without));
    expect((await pageTexts(without)).join(" ")).not.toContain("inspirar");
  }, 60_000);

  it("a style that has photos for every place fills pages 5, 6 and 7", async () => {
    const pdf = await renderDiagnosisPdf(compose("elegante", "dramatico"), { customerName: NAME, attemptId: ATTEMPT_ID });
    expect(countsOf(await paintedImages(pdf))).toEqual([1, 1, 1, 2, 3, 3, 2, 0]);
  }, 60_000);

  it("predominant criativo has looks on page 5, no accessory row on page 6, and the secondary looks on page 7", async () => {
    const dir = path.join(scratch, "criativo");
    const selection: GallerySelection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "criativo", secondary: "tradicional" });
    const handBuilt = { ...selection, predominantAccessories: [] };
    await writeMarkerGallery(dir, allSelected(handBuilt));
    const pdf = await renderWith(compose("criativo", "tradicional"), handBuilt, dir);
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(8);
    expect(countsOf(painted)).toEqual([1, 1, 1, 2, 3, 0, 2, 0]);
  }, 60_000);

  it("the same attempt gives the same photos twice, and other attempts give other photos", async () => {
    const content = compose("tradicional", "romantico");
    const dir = path.join(scratch, "determinism");
    const all = new Map<string, Painted>();
    const attempts = [ATTEMPT_ID, ATTEMPT_ID, "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
    const selections = attempts.map((attemptId) =>
      selectGallery({ attemptId, predominant: "tradicional", secondary: "romantico" }),
    );
    const marker = await writeMarkerGallery(dir, selections.flatMap(allSelected));
    marker.forEach((v, k) => all.set(k, v));
    const runs: string[] = [];
    for (const attemptId of attempts) {
      const pdf = await renderDiagnosisPdf(content, { customerName: NAME, attemptId, galleryDir: dir });
      const painted = await paintedImages(pdf);
      runs.push([5, 6, 7].map((p) => pagesSizes(painted, p).join(",")).join("|"));
    }
    expect(runs[0]).toBe(runs[1]);
    expect(new Set(runs).size).toBeGreaterThan(1);
  }, 120_000);

  it("a selected photo missing from the gallery folder is skipped, logged with style and file only, and the PDF has 8 pages", async () => {
    const dir = path.join(scratch, "one-missing");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico" });
    await writeMarkerGallery(dir, allSelected(selection));
    const removed = selection.predominantLooks[1];
    rmSync(path.join(dir, ...removed.file.split("/")));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), {
      customerName: NAME,
      attemptId: ATTEMPT_ID,
      galleryDir: dir,
    });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(8);
    expect(countsOf(painted)).toEqual([1, 1, 1, 2, 2, 3, 2, 0]);
    // The PDF reader of the test may warn about its own fonts; only the gallery lines count here.
    const ours = warn.mock.calls.filter((call) => call[0] === "pdf gallery: photo skipped");
    expect(ours).toEqual([["pdf gallery: photo skipped", removed.style, removed.file]]);
    expect(JSON.stringify(ours)).not.toContain("Maria");
    expect(JSON.stringify(ours)).not.toContain(ATTEMPT_ID);
  }, 60_000);

  it("a row whose photos are all unreadable is not drawn", async () => {
    const dir = path.join(scratch, "no-accessories");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico" });
    await writeMarkerGallery(dir, [...selection.predominantLooks, ...selection.secondaryLooks]);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), {
      customerName: NAME,
      attemptId: ATTEMPT_ID,
      galleryDir: dir,
    });
    expect(countsOf(await paintedImages(pdf))).toEqual([1, 1, 1, 2, 3, 0, 2, 0]);

    const none = path.join(scratch, "nothing");
    mkdirSync(none);
    const bare = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: none });
    expect(countsOf(await paintedImages(bare))).toEqual([1, 1, 1, 2, 0, 0, 0, 0]);
    expect((await pageTexts(bare)).join(" ")).not.toContain("inspirar");
  }, 120_000);

  it("a file that is not a JPEG counts as unreadable", async () => {
    const dir = path.join(scratch, "text-file");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico" });
    await writeMarkerGallery(dir, allSelected(selection));
    writeFileSync(path.join(dir, ...selection.secondaryLooks[0].file.split("/")), "not a picture");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: dir });
    expect(countsOf(await paintedImages(pdf))).toEqual([1, 1, 1, 2, 3, 3, 1, 0]);
  }, 60_000);

  it("the cover, the style pages, the numbers page and the closing page are the same with and without the gallery", async () => {
    const content = compose("tradicional", "romantico");
    const withGallery = await renderDiagnosisPdf(content, { customerName: NAME, attemptId: ATTEMPT_ID });
    const without = await renderDiagnosisPdf(content, { customerName: NAME, gallery: false });
    const a = await paintedImages(withGallery);
    const b = await paintedImages(without);
    const ta = await pageTexts(withGallery);
    const tb = await pageTexts(without);
    for (const page of [1, 2, 3, 4, 8]) {
      expect(a[page - 1].map(sizeOf), `page ${page} images`).toEqual(b[page - 1].map(sizeOf));
      expect(ta[page - 1], `page ${page} text`).toBe(tb[page - 1]);
    }
    for (const page of [5, 6, 7]) expect(ta[page - 1].startsWith(tb[page - 1].slice(0, 20))).toBe(true);
    expect(countsOf(b)).toEqual([1, 1, 1, 2, 0, 0, 0, 0]);
  }, 60_000);

  it("the photos shown are exactly the selected ones in the selected order", async () => {
    const dir = path.join(scratch, "handoff");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "romantico", secondary: "esportivo_natural" });
    const marker = await writeMarkerGallery(dir, allSelected(selection));
    // The real selection is used, nothing is mocked: the render picks the same photos by itself.
    const pdf = await renderDiagnosisPdf(compose("romantico", "esportivo_natural"), {
      customerName: NAME,
      attemptId: ATTEMPT_ID,
      galleryDir: dir,
    });
    const painted = await paintedImages(pdf);
    // Until the PDF feature of the larger gallery, the PDF draws the first 3 + 3 + 2 photos of the selection.
    expect(pagesSizes(painted, 5)).toEqual(sizes(marker, selection.predominantLooks.slice(0, 3)));
    expect(pagesSizes(painted, 6)).toEqual(sizes(marker, selection.predominantAccessories.slice(0, 3)));
    expect(pagesSizes(painted, 7)).toEqual(sizes(marker, selection.secondaryLooks.slice(0, 2)));
  }, 60_000);

  it("no gallery photo is read when the attempt is missing or the gallery is off", async () => {
    const readSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const none = path.join(scratch, "unused");
    mkdirSync(none);
    await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, galleryDir: none });
    await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, gallery: false, galleryDir: none });
    expect(readSpy.mock.calls.filter((call) => call[0] === "pdf gallery: photo skipped")).toEqual([]);
  }, 60_000);
});
