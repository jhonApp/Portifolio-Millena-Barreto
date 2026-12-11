// Builds the light gallery copies used inside the diagnosis PDF and the manifest that lists them (PDF gallery RF-01).
// The owner keeps her photos in assets/pdf-images/<style>/ (looks and accessories, one folder per style). This
// command writes a light JPEG copy of each one into assets/pdf-gallery/<style>/looks|accessories/ and the
// generated module lib/diagnostico/pdf-gallery-manifest.ts. Run: npm run pdf:gallery
// The cover images (lib/diagnostico/pdf-image-files.ts) are never part of the gallery.
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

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

const DEFAULT_SOURCE = "assets/pdf-images";
const DEFAULT_OUT = "assets/pdf-gallery";
const DEFAULT_MANIFEST = "lib/diagnostico/pdf-gallery-manifest.ts";

function repoRelative(absolute) {
  return path.relative(REPO_ROOT, absolute).split(path.sep).join("/");
}

/** Every file under a folder, as paths relative to it with forward slashes, sorted. */
async function listFiles(root) {
  const found = [];
  async function walk(folder, prefix) {
    const items = await readdir(folder, { withFileTypes: true });
    for (const item of items) {
      const relative = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.isDirectory()) await walk(path.join(folder, item.name), relative);
      else if (item.isFile()) found.push(relative);
    }
  }
  await walk(root, "");
  return found.sort(compareText);
}

/**
 * Reads every owner photo under sourceRoot and writes a light JPEG copy of each look and accessory into outRoot,
 * then the manifest. The source folder is never changed. Returns { entries, ignored, covers, failed, warnings, bytes }.
 */
export async function buildGallery(options = {}) {
  const sourceRoot = path.resolve(REPO_ROOT, options.sourceRoot ?? DEFAULT_SOURCE);
  const outRoot = path.resolve(REPO_ROOT, options.outRoot ?? DEFAULT_OUT);
  const manifestPath = path.resolve(REPO_ROOT, options.manifestPath ?? DEFAULT_MANIFEST);
  const coverFiles = options.coverFiles ?? readCoverFiles();
  const minWidth = options.minWidth ?? PDF_GALLERY_MIN_WIDTH;

  if (!existsSync(sourceRoot) || !(await stat(sourceRoot)).isDirectory()) {
    throw new Error(`Source folder not found: ${repoRelative(sourceRoot)}`);
  }

  const covers = [];
  const ignored = [];
  const failed = [];
  const warnings = [];
  const accepted = [];

  for (const relative of await listFiles(sourceRoot)) {
    if (coverFiles.indexOf(relative) !== -1) {
      covers.push(relative);
      continue;
    }
    const parts = relative.split("/");
    const style = STYLE_FOLDERS[plain(parts[0])];
    if (parts.length < 2 || !style) {
      ignored.push({ file: relative, reason: "folder is not a known style" });
      continue;
    }
    const kind = parts.length >= 3 ? classifyFolder(parts[1]) : null;
    if (!kind) {
      ignored.push({ file: relative, reason: "folder is not a look or accessory folder" });
      continue;
    }
    const extension = path.extname(relative).toLowerCase();
    if (IMAGE_EXTENSIONS.indexOf(extension) === -1) {
      ignored.push({ file: relative, reason: "not an image" });
      continue;
    }
    accepted.push({ relative, style, kind, name: parts[parts.length - 1] });
  }

  // Convert everything in memory first: a failure here writes nothing.
  const used = new Set();
  const converted = [];
  for (const item of accepted) {
    let buffer;
    let info;
    try {
      const source = sharp(path.join(sourceRoot, item.relative));
      const meta = await source.metadata();
      if (minWidth > 0 && (meta.width ?? 0) < minWidth) {
        ignored.push({ file: item.relative, reason: `narrower than ${minWidth} px` });
        continue;
      }
      buffer = await source
        .rotate()
        .resize({ width: MAX_WIDTH, height: MAX_HEIGHT, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
        .toBuffer();
      info = await sharp(buffer).metadata();
    } catch (error) {
      failed.push({ file: item.relative, error: error instanceof Error ? error.message : String(error) });
      continue;
    }
    const folder = `${item.style}/${item.kind === "look" ? "looks" : "accessories"}`;
    const slug = slugName(item.name);
    let file = `${folder}/${slug}`;
    for (let n = 2; used.has(file); n += 1) file = `${folder}/${slug.replace(/\.jpg$/, "")}-${n}.jpg`;
    used.add(file);
    const type = item.kind === "accessory" ? accessoryType(item.name) : null;
    if (type === "outro") warnings.push(`accessory type not found in the file name: ${item.relative}`);
    converted.push({ style: item.style, kind: item.kind, type, file, width: info.width, height: info.height, buffer });
  }

  let bytes = 0;
  try {
    for (const item of converted) {
      const target = path.join(outRoot, ...item.file.split("/"));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, item.buffer);
      bytes += item.buffer.length;
    }
    // Remove copies whose source is gone: only .jpg files inside the gallery folder.
    if (existsSync(outRoot)) {
      for (const existing of await listFiles(outRoot)) {
        if (existing.toLowerCase().endsWith(".jpg") && !used.has(existing)) await rm(path.join(outRoot, ...existing.split("/")));
      }
    }
  } catch (error) {
    throw new Error(`Could not write the gallery copies under ${repoRelative(outRoot)}: ${error.message}`);
  }

  const entries = sortEntries(converted.map(({ buffer, ...entry }) => entry));
  const temporary = `${manifestPath}.tmp`;
  try {
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(temporary, renderManifest(entries));
    await rename(temporary, manifestPath);
  } catch (error) {
    await rm(temporary, { force: true });
    throw new Error(`Could not write the manifest ${repoRelative(manifestPath)}: ${error.message}`);
  }

  return { entries, ignored, covers, failed, warnings, bytes };
}

/** The console report of a run. */
export function formatReport(result) {
  const lines = [];
  for (const style of STYLE_KEYS) {
    const own = result.entries.filter((entry) => entry.style === style);
    const looks = own.filter((entry) => entry.kind === "look").length;
    const accessories = own.filter((entry) => entry.kind === "accessory");
    const counts = {};
    for (const entry of accessories) counts[entry.type] = (counts[entry.type] ?? 0) + 1;
    const types = Object.keys(counts)
      .sort(compareText)
      .map((type) => `${type} ${counts[type]}`);
    const lookText = `${looks} ${looks === 1 ? "look" : "looks"}`;
    const accessoryText = `${accessories.length} ${accessories.length === 1 ? "accessory" : "accessories"}`;
    lines.push(`${style}: ${lookText}, ${accessoryText}${types.length ? ` (${types.join(", ")})` : ""}`);
    const missing = [];
    if (looks === 0) missing.push("looks");
    if (accessories.length === 0) missing.push("accessories");
    if (missing.length) lines.push(`  missing: ${missing.join(", ")}`);
  }
  lines.push(`ignored: ${result.ignored.length}`);
  for (const item of result.ignored) lines.push(`  ${item.file} - ${item.reason}`);
  lines.push(`covers skipped: ${result.covers.length}`);
  lines.push(`failed: ${result.failed.length}`);
  for (const item of result.failed) lines.push(`  ${item.file} - ${item.error}`);
  if (result.warnings.length) {
    lines.push(`warnings: ${result.warnings.length}`);
    for (const warning of result.warnings) lines.push(`  ${warning}`);
  }
  lines.push(`total size of copies: ${Math.round(result.bytes / 1024)} KB`);
  return lines.join("\n");
}

/** Compares the manifest entries with the files of the gallery folder. Returns the problems, [] when they agree. */
export async function verifyGallery({ entries, galleryRoot, coverFiles }) {
  const problems = [];
  const root = path.resolve(REPO_ROOT, galleryRoot);
  const known = new Set(entries.map((entry) => entry.file));
  const coverNames = coverGalleryNames(coverFiles ?? []);
  for (const entry of entries) {
    const target = path.join(root, ...entry.file.split("/"));
    if (!existsSync(target)) {
      problems.push(`entry has no file: ${entry.file}`);
    } else {
      const meta = await sharp(target).metadata();
      if (meta.width !== entry.width || meta.height !== entry.height) {
        problems.push(`size mismatch: ${entry.file} (manifest ${entry.width}x${entry.height}, file ${meta.width}x${meta.height})`);
      }
    }
    if (coverNames.indexOf(entry.file) !== -1) problems.push(`cover in gallery: ${entry.file}`);
  }
  if (existsSync(root)) {
    for (const existing of await listFiles(root)) {
      if (existing.toLowerCase().endsWith(".jpg") && !known.has(existing)) problems.push(`file has no entry: ${existing}`);
    }
  }
  return problems;
}

async function main() {
  try {
    const result = await buildGallery();
    console.log(formatReport(result));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
