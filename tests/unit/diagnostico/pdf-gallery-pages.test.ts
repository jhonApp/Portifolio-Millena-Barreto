import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { STYLES, type Style } from "@/lib/diagnostico/constants";
import { DIAGNOSIS_PDF_MAX_BYTES } from "@/lib/diagnostico/constants";
import { DiagnosisDocument, registerPdfFonts } from "@/lib/diagnostico/diagnosis-pdf";
import { PDF_GALLERY } from "@/lib/diagnostico/pdf-gallery-manifest";
import { selectGallery, type GallerySelection } from "@/lib/diagnostico/pdf-gallery-selection";
import { PDF_RENDER_TIMEOUT_MS, renderDiagnosisPdf } from "@/lib/diagnostico/render-diagnosis-pdf";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import {
  ATTEMPT_ID,
  EMPTY_SELECTION,
  allSelected,
  compose,
  countsOf,
  heaviestSelection,
  pageTexts,
  paintedBoxes,
  paintedImages,
  tallestSelection,
  writeMarkerGallery,
  type Painted,
} from "./pdf-gallery-helpers";

const REAL_GALLERY = path.join(process.cwd(), "assets", "pdf-gallery");
const NAME = "Maria Souza Lima";
const scratch = mkdtempSync(path.join(tmpdir(), "pdf-gallery-pages-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
afterEach(() => vi.restoreAllMocks());

const EMPTY = EMPTY_SELECTION;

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

const FULL_COUNTS = [1, 7, 1, 2, 3, 6, 7, 8, 0];
const BEFORE_COUNTS = [1, 1, 1, 2, 0, 0, 0, 0];
const MB = 1024 * 1024;

describe("the gallery pages of the diagnosis PDF", () => {
  it("the full selection fills pages 2, 5, 6, 7 and the inspiration page in 9 pages", async () => {
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(9);
    expect(countsOf(painted)).toEqual(FULL_COUNTS);
    const texts = (await pageTexts(pdf)).map(normalized);
    expect(texts[6]).toContain("para se inspirar também: romântico");
    expect(texts[7]).toContain("para se inspirar também");
    expect(texts[7]).not.toContain("romântico");
    for (const name of ["esportivo/natural", "criativo", "elegante", "dramático"]) expect(texts[7], name).toContain(name);
    expect(texts[8]).toContain("quer ir mais fundo");
    expect(texts[4]).not.toContain("para se inspirar");
    expect(pdf.length).toBeLessThanOrEqual(5 * MB);
  }, 60_000);

  it("the heaviest photos in every place give at most 9 pages and at most 5 MB for every style pair", async () => {
    for (const predominant of STYLES) {
      for (const secondary of STYLES.filter((s) => s !== predominant)) {
        const selection = heaviestSelection(predominant, secondary);
        const started = Date.now();
        const pdf = await renderWith(compose(predominant, secondary, true), selection, REAL_GALLERY);
        const label = `${predominant} > ${secondary}`;
        expect(Date.now() - started, `${label}: time`).toBeLessThanOrEqual(PDF_RENDER_TIMEOUT_MS);
        expect(pdf.length, `${label}: size`).toBeLessThanOrEqual(DIAGNOSIS_PDF_MAX_BYTES);
        const painted = await paintedImages(pdf);
        expect(painted, `${label}: pages`).toHaveLength(9);
        expect(countsOf(painted).slice(4, 8), `${label}: rows`).toEqual([3, 6, 7, 8]);
      }
    }
  }, 600_000);

  it("the tallest photos in every place still give at most 9 pages", async () => {
    // Every style is the predominant once, with a rotating second style (the heaviest test covers all pairs).
    for (const [index, predominant] of Array.from(STYLES.entries())) {
      for (const secondary of [STYLES[(index + 1) % STYLES.length]]) {
        const pdf = await renderWith(compose(predominant, secondary, true), tallestSelection(predominant, secondary), REAL_GALLERY);
        const label = `${predominant} > ${secondary}`;
        const painted = await paintedImages(pdf);
        expect(painted, `${label}: pages`).toHaveLength(9);
        expect(countsOf(painted), `${label}: counts`).toEqual(FULL_COUNTS);
      }
    }
  }, 600_000);

  it("an empty selection and gallery false give the PDF of before: 8 pages, no rows", async () => {
    const content = compose("elegante", "dramatico");
    const without = await renderDiagnosisPdf(content, { customerName: NAME, gallery: false });
    const empty = await renderWith(content, EMPTY, REAL_GALLERY);
    for (const pdf of [without, empty]) {
      const painted = await paintedImages(pdf);
      expect(painted).toHaveLength(8);
      expect(countsOf(painted)).toEqual(BEFORE_COUNTS);
    }
    expect(await pageTexts(empty)).toEqual(await pageTexts(without));
    expect((await pageTexts(without)).join(" ")).not.toContain("inspirar");
  }, 60_000);

  it("without an attempt the PDF has no gallery", async () => {
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME });
    expect(countsOf(await paintedImages(pdf))).toEqual(BEFORE_COUNTS);
  }, 60_000);

  it("a selection without inspiration looks has 8 pages and no inspiration page", async () => {
    const dir = path.join(scratch, "no-inspiration");
    const selection = { ...selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages }), inspirationLooks: [] };
    await writeMarkerGallery(dir, allSelected(selection));
    const pdf = await renderWith(compose("tradicional", "romantico"), selection, dir);
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(8);
    expect(countsOf(painted)).toEqual([1, 7, 1, 2, 3, 6, 7, 0]);
    const texts = (await pageTexts(pdf)).map(normalized);
    expect(texts[7]).toContain("quer ir mais fundo");
    expect(texts[7]).not.toContain("para se inspirar");
  }, 60_000);

  it("a place with no photos draws no row and no title on its page", async () => {
    const dir = path.join(scratch, "places");
    const full = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages });
    await writeMarkerGallery(dir, allSelected(full));
    // No second style photos: page 7 has no title at all.
    const noSecondary = await renderWith(compose("tradicional", "romantico"), { ...full, secondaryLooks: [], secondaryAccessories: [] }, dir);
    expect(countsOf(await paintedImages(noSecondary))).toEqual([1, 7, 1, 2, 3, 6, 0, 8, 0]);
    expect((await pageTexts(noSecondary))[6].toLowerCase()).not.toContain("para se inspirar");
    // Only the accessories of the second style: the title stays and holds that one row.
    const onlyAccessories = await renderWith(compose("tradicional", "romantico"), { ...full, secondaryLooks: [] }, dir);
    expect(countsOf(await paintedImages(onlyAccessories))).toEqual([1, 7, 1, 2, 3, 6, 3, 8, 0]);
    expect((await pageTexts(onlyAccessories))[6].toLowerCase()).toContain("para se inspirar também: romântico");
    // No pieces looks and no predominant looks: nothing on pages 2 and 5.
    const bare = await renderWith(compose("tradicional", "romantico"), { ...full, predominantLooks: [], predominantPiecesLooks: [] }, dir);
    expect(countsOf(await paintedImages(bare))).toEqual([1, 1, 1, 2, 0, 6, 7, 8, 0]);
  }, 120_000);

  it("criativo has photos for every place", async () => {
    const pdf = await renderDiagnosisPdf(compose("criativo", "tradicional"), { customerName: NAME, attemptId: ATTEMPT_ID });
    expect(countsOf(await paintedImages(pdf))).toEqual(FULL_COUNTS);
  }, 60_000);

  it("the same attempt gives the same photos twice, and other attempts give other photos", async () => {
    const content = compose("tradicional", "romantico");
    const dir = path.join(scratch, "determinism");
    const attempts = [ATTEMPT_ID, ATTEMPT_ID, "22222222-2222-4222-8222-222222222222", "33333333-3333-4333-8333-333333333333"];
    const selections = attempts.map((attemptId) =>
      selectGallery({ attemptId, predominant: "tradicional", secondary: "romantico", percentages: content.percentages }),
    );
    await writeMarkerGallery(dir, selections.flatMap(allSelected));
    const runs: string[] = [];
    for (const attemptId of attempts) {
      const pdf = await renderDiagnosisPdf(content, { customerName: NAME, attemptId, galleryDir: dir });
      const painted = await paintedImages(pdf);
      runs.push([2, 5, 6, 7, 8].map((p) => pagesSizes(painted, p).join(",")).join("|"));
    }
    expect(runs[0]).toBe(runs[1]);
    expect(new Set(runs).size).toBeGreaterThan(1);
  }, 120_000);

  it("a selected photo missing from the gallery folder is skipped, logged with style and file only, and the row closes up", async () => {
    const dir = path.join(scratch, "one-missing");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages });
    await writeMarkerGallery(dir, allSelected(selection));
    const removed = selection.predominantPiecesLooks[1];
    rmSync(path.join(dir, ...removed.file.split("/")));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), {
      customerName: NAME,
      attemptId: ATTEMPT_ID,
      galleryDir: dir,
    });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(9);
    expect(countsOf(painted)).toEqual([1, 7, 1, 2, 2, 6, 7, 8, 0]);
    // The PDF reader of the test may warn about its own fonts; only the gallery lines count here.
    const ours = warn.mock.calls.filter((call) => call[0] === "pdf gallery: photo skipped");
    expect(ours).toEqual([["pdf gallery: photo skipped", removed.style, removed.file]]);
    expect(JSON.stringify(ours)).not.toContain("Maria");
    expect(JSON.stringify(ours)).not.toContain(ATTEMPT_ID);
  }, 60_000);

  it("a row whose photos are all unreadable is not drawn", async () => {
    const dir = path.join(scratch, "no-accessories");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages });
    await writeMarkerGallery(dir, allSelected({ ...selection, predominantAccessories: [] }));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), {
      customerName: NAME,
      attemptId: ATTEMPT_ID,
      galleryDir: dir,
    });
    expect(countsOf(await paintedImages(pdf))).toEqual([1, 7, 1, 2, 3, 0, 7, 8, 0]);

    const none = path.join(scratch, "nothing");
    mkdirSync(none);
    const bare = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: none });
    expect(countsOf(await paintedImages(bare))).toEqual(BEFORE_COUNTS);
    expect((await pageTexts(bare)).join(" ")).not.toContain("inspirar");
  }, 120_000);

  it("a file that is not a JPEG counts as unreadable", async () => {
    const dir = path.join(scratch, "text-file");
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages });
    await writeMarkerGallery(dir, allSelected(selection));
    writeFileSync(path.join(dir, ...selection.secondaryLooks[0].file.split("/")), "not a picture");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const pdf = await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: dir });
    expect(countsOf(await paintedImages(pdf))).toEqual([1, 7, 1, 2, 3, 6, 6, 8, 0]);
  }, 60_000);

  it("unreadable inspiration photos remove their group, and all of them remove the page", async () => {
    const selection = selectGallery({ attemptId: ATTEMPT_ID, predominant: "tradicional", secondary: "romantico", percentages: compose("tradicional", "romantico").percentages });
    expect(selection.inspirationLooks).toHaveLength(8);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const oneGroup = path.join(scratch, "one-group-gone");
    await writeMarkerGallery(oneGroup, allSelected(selection));
    const firstStyle = selection.inspirationLooks[0].style;
    for (const image of selection.inspirationLooks.filter((i) => i.style === firstStyle)) {
      rmSync(path.join(oneGroup, ...image.file.split("/")));
    }
    const content = compose("tradicional", "romantico");
    const withoutGroup = await renderDiagnosisPdf(content, { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: oneGroup });
    expect(countsOf(await paintedImages(withoutGroup))).toEqual([1, 7, 1, 2, 3, 6, 7, 6, 0]);
    const label = { esportivo_natural: "esportivo/natural", criativo: "criativo", elegante: "elegante", dramatico: "dramático" } as const;
    const page8 = normalized((await pageTexts(withoutGroup))[7]);
    expect(page8).not.toContain(label[firstStyle as keyof typeof label]);

    const noInspiration = path.join(scratch, "no-inspiration-files");
    await writeMarkerGallery(noInspiration, allSelected({ ...selection, inspirationLooks: [] }));
    const withoutPage = await renderDiagnosisPdf(content, { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: noInspiration });
    const painted = await paintedImages(withoutPage);
    expect(painted).toHaveLength(8);
    expect(countsOf(painted)).toEqual([1, 7, 1, 2, 3, 6, 7, 0]);
  }, 120_000);

  it("the cover, the style pages' text, the numbers page and the closing page are the same with and without the gallery", async () => {
    const content = compose("tradicional", "romantico");
    const withGallery = await renderDiagnosisPdf(content, { customerName: NAME, attemptId: ATTEMPT_ID });
    const without = await renderDiagnosisPdf(content, { customerName: NAME, gallery: false });
    const a = await paintedImages(withGallery);
    const b = await paintedImages(without);
    const ta = await pageTexts(withGallery);
    const tb = await pageTexts(without);
    // Pages 1, 3, 4: the same text and images. Page 2: same text, more images. The closing page moves from 8 to 9.
    for (const page of [1, 3, 4]) {
      expect(a[page - 1].map(sizeOf), `page ${page} images`).toEqual(b[page - 1].map(sizeOf));
      expect(ta[page - 1], `page ${page} text`).toBe(tb[page - 1]);
    }
    expect(ta[1]).toBe(tb[1]);
    expect(a[1].map(sizeOf).slice(0, 1)).toEqual(b[1].map(sizeOf));
    expect(ta[8]).toBe(tb[7]);
    for (const page of [5, 6, 7]) expect(ta[page - 1].startsWith(tb[page - 1].slice(0, 20))).toBe(true);
    expect(countsOf(b)).toEqual(BEFORE_COUNTS);
  }, 60_000);

  it("photos keep the ratio of the manifest: the drawn width over height of each photo matches its manifest entry", async () => {
    const selection = tallestSelection("tradicional", "romantico");
    const boxes = await paintedBoxes(await renderWith(compose("tradicional", "romantico", true), selection, REAL_GALLERY));
    const ratios = (list: { width: number; height: number }[]) => list.map((i) => i.width / i.height);
    const expected = (images: { width: number; height: number }[]) => images.map((i) => i.width / i.height);
    const near = (got: number[], want: number[]) => {
      expect(got).toHaveLength(want.length);
      got.forEach((value, i) => expect(Math.abs(value - want[i]) / want[i]).toBeLessThan(0.02));
    };
    near(ratios(boxes[1].slice(1)), expected(selection.predominantLooks));
    near(ratios(boxes[4]), expected(selection.predominantPiecesLooks));
    near(ratios(boxes[5]), expected(selection.predominantAccessories));
    near(ratios(boxes[6]), expected([...selection.secondaryLooks, ...selection.secondaryAccessories]));
    near(ratios(boxes[7]), expected(selection.inspirationLooks));
    // Same width inside a row.
    expect(new Set(boxes[1].slice(1).map((b) => Math.round(b.width))).size).toBe(1);
    expect(new Set(boxes[5].map((b) => Math.round(b.width))).size).toBe(1);
  }, 60_000);

  it("every photo of the six places of the selection is embedded and no other photo is", async () => {
    const dir = path.join(scratch, "handoff");
    const content = compose("romantico", "esportivo_natural");
    // The real selection is used, nothing is mocked: the render picks the same photos by itself.
    const selection = selectGallery({
      attemptId: ATTEMPT_ID,
      predominant: "romantico",
      secondary: "esportivo_natural",
      percentages: content.percentages,
    });
    const chosen = new Set(allSelected(selection).map((image) => image.file));
    const decoys = PDF_GALLERY.filter((image) => !chosen.has(image.file));
    const marker = await writeMarkerGallery(dir, [...allSelected(selection), ...decoys]);
    const pdf = await renderDiagnosisPdf(content, { customerName: NAME, attemptId: ATTEMPT_ID, galleryDir: dir });
    const painted = await paintedImages(pdf);
    expect(painted).toHaveLength(9);
    // Page 2 has the style image first; the looks follow it.
    expect(pagesSizes(painted, 2).slice(1)).toEqual(sizes(marker, selection.predominantLooks));
    expect(pagesSizes(painted, 5)).toEqual(sizes(marker, selection.predominantPiecesLooks));
    expect(pagesSizes(painted, 6)).toEqual(sizes(marker, selection.predominantAccessories));
    expect(pagesSizes(painted, 7)).toEqual(sizes(marker, [...selection.secondaryLooks, ...selection.secondaryAccessories]));
    expect(pagesSizes(painted, 8)).toEqual(sizes(marker, selection.inspirationLooks));
    const decoySizes = new Set(decoys.map((image) => sizeOf(marker.get(image.file)!)));
    for (const page of [2, 5, 6, 7, 8]) {
      for (const size of pagesSizes(painted, page)) expect(decoySizes.has(size), `page ${page}: ${size}`).toBe(false);
    }
  }, 120_000);

  it("no gallery photo is read when the attempt is missing or the gallery is off", async () => {
    const readSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const none = path.join(scratch, "unused");
    mkdirSync(none);
    await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, galleryDir: none });
    await renderDiagnosisPdf(compose("tradicional", "romantico"), { customerName: NAME, attemptId: ATTEMPT_ID, gallery: false, galleryDir: none });
    expect(readSpy.mock.calls.filter((call) => call[0] === "pdf gallery: photo skipped")).toEqual([]);
  }, 60_000);
});
