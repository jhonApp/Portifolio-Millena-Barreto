// Builds the light gallery copies used inside the diagnosis PDF and the manifest that lists them (PDF gallery RF-01).
// The owner keeps her photos in assets/pdf-images/<style>/ (looks and accessories, one folder per style). This
// command writes a light JPEG copy of each one into assets/pdf-gallery/<style>/looks|accessories/ and the
// generated module lib/diagnostico/pdf-gallery-manifest.ts. Run: npm run pdf:gallery
// The cover images (lib/diagnostico/pdf-image-files.ts) are never part of the gallery.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Images narrower than this are skipped. The owner decided to accept every image, so the value is 0. */
export const PDF_GALLERY_MIN_WIDTH = 0;

/** Largest light copy: it is never enlarged. */
export const MAX_WIDTH = 640;
export const MAX_HEIGHT = 1100;
export const JPEG_QUALITY = 72;

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The six style keys (lib/diagnostico/constants.ts STYLES; a test compares them). */
export const STYLE_KEYS = ["esportivo_natural", "tradicional", "elegante", "romantico", "criativo", "dramatico"];

/** Source folder of the owner to style key: only "esportivo" differs from its key. */
export const STYLE_FOLDERS = {
  esportivo: "esportivo_natural",
  tradicional: "tradicional",
  elegante: "elegante",
  romantico: "romantico",
  criativo: "criativo",
  dramatico: "dramatico",
};

/** File name words that are only a style prefix, never an accessory type. */
const STYLE_PREFIXES = ["esportivo", "tradicional", "elegante", "romantico", "criativo", "dramatico"];

export const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

/** Lower case, no accents. */
function plain(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function baseName(fileName) {
  const name = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

/** "look" or "looks" is a look folder, "acessorio" an accessory folder; anything else is neither. */
export function classifyFolder(name) {
  const folder = plain(name);
  if (folder === "look" || folder === "looks") return "look";
  if (folder === "acessorio") return "accessory";
  return null;
}

/**
 * The accessory type is the first word of the file name left after the style prefix and "acessorio":
 * acessorio-bolsa-10.jpg gives bolsa, esportivo-acessorio-colar-1.jpg gives colar, oculos-LA LULAH.jpg gives oculos.
 * With no word left, or only digits, the type is "outro".
 */
export function accessoryType(fileName) {
  const tokens = plain(baseName(fileName)).split(/[^a-z0-9]+/).filter(Boolean);
  while (tokens.length > 0 && (tokens[0] === "acessorio" || STYLE_PREFIXES.indexOf(tokens[0]) !== -1)) tokens.shift();
  if (tokens.length === 0 || /^\d+$/.test(tokens[0])) return "outro";
  return tokens[0];
}

/** The name of a light copy: lower case, no accents, every run of other characters becomes "-", always .jpg. */
export function slugName(fileName) {
  const slug = plain(baseName(fileName)).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${slug || "image"}.jpg`;
}

/**
 * The cover files of the six styles, read from the text of lib/diagnostico/pdf-image-files.ts (a .mjs file
 * cannot import TypeScript; a test proves the list equals PDF_IMAGE_FILES). Paths are relative to assets/pdf-images.
 */
export function readCoverFiles(pdfImageFilesPath = path.join(REPO_ROOT, "lib", "diagnostico", "pdf-image-files.ts")) {
  const text = readFileSync(pdfImageFilesPath, "utf8");
  const pattern = /^\s*[a-z_]+\s*:\s*"([^"]+\.(?:jpg|jpeg|png|webp))"/gim;
  const covers = [];
  let match;
  while ((match = pattern.exec(text))) covers.push(match[1].replace(/\\/g, "/"));
  return covers;
}

/**
 * The gallery file a cover would get if it were treated as a photo (style/kind folder plus slug). A cover
 * that sits outside a look or accessory folder (elegante.jpg at the root) would never enter the gallery.
 */
export function coverGalleryNames(coverFiles) {
  const names = [];
  for (const cover of coverFiles) {
    const parts = cover.split("/");
    if (parts.length !== 3) continue;
    const style = STYLE_FOLDERS[parts[0]];
    const kind = classifyFolder(parts[1]);
    if (!style || !kind) continue;
    names.push(`${style}/${kind === "look" ? "looks" : "accessories"}/${slugName(parts[2])}`);
  }
  return names;
}

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Entries in the order of the manifest: style, then kind, then file, by plain string comparison. */
export function sortEntries(entries) {
  return entries.slice().sort((a, b) => compareText(a.style, b.style) || compareText(a.kind, b.kind) || compareText(a.file, b.file));
}

/** The text of lib/diagnostico/pdf-gallery-manifest.ts: the same entries always give the same bytes. */
export function renderManifest(entries) {
  const lines = sortEntries(entries).map(
    (entry) =>
      `  { style: ${JSON.stringify(entry.style)}, kind: ${JSON.stringify(entry.kind)}, type: ${JSON.stringify(entry.type)}, file: ${JSON.stringify(entry.file)}, width: ${entry.width}, height: ${entry.height} },`,
  );
  return [
    "// generated by scripts/generate-pdf-gallery.mjs, do not edit",
    'import type { Style } from "./constants";',
    "",
    "export type GalleryImage = {",
    "  style: Style;",
    '  kind: "look" | "accessory";',
    "  /** Accessory type in lower case without accents (bolsa, colar, oculos...); null for a look. */",
    "  type: string | null;",
    "  /** Path of the light copy relative to assets/pdf-gallery, forward slashes. */",
    "  file: string;",
    "  width: number;",
    "  height: number;",
    "};",
    "",
    'export const PDF_GALLERY_FOLDER = "assets/pdf-gallery";',
    "",
    "export const PDF_GALLERY: readonly GalleryImage[] = [",
    ...lines,
    "];",
    "",
  ].join("\n");
}
