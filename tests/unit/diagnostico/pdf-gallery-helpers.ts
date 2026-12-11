import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { STYLES, type Style } from "@/lib/diagnostico/constants";
import { composeDiagnosis, type ContentTemplate } from "@/lib/diagnostico/diagnosis-composer";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";
import type { GallerySelection } from "@/lib/diagnostico/pdf-gallery-selection";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";

// Shared helpers of the PDF gallery tests (not a test file).

export const ATTEMPT_ID = "11111111-1111-4111-8111-111111111111";

const source = JSON.parse(readFileSync("docs/questions/RF-07-diagnosis-content-and-pdf-generation/content-source.json", "utf8"));

function templatesFrom(): ContentTemplate[] {
  const list: ContentTemplate[] = [];
  for (const style of STYLES as readonly Style[]) {
    const s = source.styles[style];
    for (const [block, key] of [
      ["result", "result"],
      ["secondary", "secondary"],
      ["pieces", "pieces_intro"],
      ["accessories", "accessories_intro"],
      ["guidance", "guidance"],
    ] as const) {
      list.push({ kind: "style_block", style, secondary_style: null, block, position: 1, body: s[key] });
    }
    s.pieces.forEach((body: string, i: number) =>
      list.push({ kind: "piece", style, secondary_style: null, block: null, position: i + 1, body }),
    );
    s.accessories.forEach((body: string, i: number) =>
      list.push({ kind: "accessory", style, secondary_style: null, block: null, position: i + 1, body }),
    );
  }
  for (const [key, body] of Object.entries(source.pairs) as Array<[string, string]>) {
    const [style, secondary] = key.split("|");
    list.push({ kind: "pair_paragraph", style, secondary_style: secondary, block: null, position: 1, body });
  }
  return list;
}

export function compose(predominant: Style, secondary: Style, longest = false): DiagnosisContent {
  const points = Object.fromEntries((STYLES as readonly Style[]).map((s) => [s, 1])) as Record<Style, number>;
  points[predominant] = 6;
  points[secondary] = 4;
  let templates = templatesFrom();
  if (longest) {
    // Every body of a kind is replaced by the longest one found for that kind and position, so the
    // pages 5 to 7 carry the most text the published content can produce.
    const longestOf = (match: (t: ContentTemplate) => boolean) =>
      templates.filter(match).reduce((a, b) => (b.body.length > a.body.length ? b : a)).body;
    templates = templates.map((t) => {
      if (t.kind === "style_block") return { ...t, body: longestOf((o) => o.kind === "style_block" && o.block === t.block) };
      if (t.kind === "piece" || t.kind === "accessory") {
        return { ...t, body: longestOf((o) => o.kind === t.kind && o.position === t.position) };
      }
      return { ...t, body: longestOf((o) => o.kind === "pair_paragraph") };
    });
  }
  return composeDiagnosis({
    firstName: "Maria",
    deliveryPreference: "both",
    attemptId: ATTEMPT_ID,
    contentVersionId: "v1",
    scoring: { points, predominant, secondary, tieBreaks: { predominant: "none", secondary: "none" } },
    content: { versionId: "v1", templates },
  });
}

export type Painted = { width: number; height: number };

/** The intrinsic size of every image painted on each page, in painting order. */
export async function paintedImages(pdf: Uint8Array): Promise<Painted[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false }).promise;
  const pages: Painted[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const ops = await page.getOperatorList();
    const found: Painted[] = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] !== pdfjs.OPS.paintImageXObject) continue;
      const name = ops.argsArray[i][0] as string;
      const image = await new Promise<{ width: number; height: number }>((resolve) => {
        const store = name.startsWith("g_") ? page.commonObjs : page.objs;
        store.get(name, resolve);
      });
      found.push({ width: image.width, height: image.height });
    }
    pages.push(found);
  }
  return pages;
}

export const countsOf = (pages: Painted[][]) => pages.map((p) => p.length);

export async function pageTexts(pdf: Uint8Array): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdf), useSystemFonts: false }).promise;
  const texts: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    texts.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  return texts;
}

export function allSelected(selection: GallerySelection): GalleryImage[] {
  return [...selection.predominantLooks, ...selection.predominantAccessories, ...selection.secondaryLooks];
}

/** One JPEG per selected file, each with a size of its own (40 + n by 60 + n), so a painted image names its file. */
export async function writeMarkerGallery(dir: string, images: GalleryImage[]): Promise<Map<string, Painted>> {
  const sizes = new Map<string, Painted>();
  let n = 0;
  for (const image of images) {
    if (sizes.has(image.file)) continue;
    n += 1;
    const size = { width: 40 + n, height: 60 + n };
    const file = path.join(dir, ...image.file.split("/"));
    mkdirSync(path.dirname(file), { recursive: true });
    const bytes = await sharp({ create: { width: size.width, height: size.height, channels: 3, background: "#888888" } })
      .jpeg()
      .toBuffer();
    writeFileSync(file, bytes);
    sizes.set(image.file, size);
  }
  return sizes;
}
