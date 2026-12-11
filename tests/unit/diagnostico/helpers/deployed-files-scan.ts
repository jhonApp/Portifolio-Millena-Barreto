import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// Finds the routes that can reach a module that reads an assets folder from disk at run time.
// Next.js traces only what it sees through import and require, so such a route needs an entry in
// outputFileTracingIncludes (next.config.mjs). The scan is a heuristic over the source text.

export type AssetsFolder = "pdf-images" | "pdf-gallery" | "pdf-fonts";

export type RouteReach = {
  /** Route key as used by outputFileTracingIncludes, for example "/api/diagnostico/jobs/generation". */
  route: string;
  /** Source file of the route, relative to the scanned root, forward slashes. */
  file: string;
  /** Reader modules reached by the route and the assets folders each one reads. */
  readers: { module: string; folders: AssetsFolder[] }[];
};

const EXTENSIONS = [".ts", ".tsx", ".mjs"];
const IMPORT_PATTERNS = [
  /\bimport\s+(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/g,
  /\bexport\s+[^"';]*?\sfrom\s+["']([^"']+)["']/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
];

function toSlash(value: string): string {
  return value.split(path.sep).join("/");
}

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
}

function resolveModule(root: string, from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(root, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null; // a package
  const candidates = [
    base,
    ...EXTENSIONS.map((ext) => base + ext),
    ...EXTENSIONS.map((ext) => path.join(base, "index" + ext)),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Which assets folders a module reads: it must use process.cwd() and name the folder. */
export function foldersReadBy(text: string): AssetsFolder[] {
  if (!text.includes("process.cwd()")) return [];
  const folders: AssetsFolder[] = [];
  if (/["']pdf-images["']/.test(text)) folders.push("pdf-images");
  if (/["']pdf-gallery["']/.test(text) || /\bPDF_GALLERY_FOLDER\b/.test(text) || /\bgalleryDir\b/.test(text)) {
    folders.push("pdf-gallery");
  }
  if (/["']pdf-fonts["']/.test(text)) folders.push("pdf-fonts");
  return folders;
}

/** The route key of a route.ts or page.tsx under app/, as outputFileTracingIncludes names it. */
export function routeKey(relativeFile: string): string {
  const withoutApp = relativeFile.replace(/^app\//, "");
  const dir = path.posix.dirname(withoutApp);
  return dir === "." ? "/" : "/" + dir;
}

/**
 * Imports that name a reader module but only use its pure helpers, never its disk reads. Each one
 * needs a reason; question-bank only builds the address of a look (duelLookImage), the file is read by
 * the duel route alone (readDuelLook).
 */
export const IGNORED_EDGES: { from: string; to: string }[] = [
  { from: "lib/diagnostico/question-bank.ts", to: "lib/diagnostico/duel-looks.ts" },
];

export function scanRoutes(root: string, ignoredEdges: { from: string; to: string }[] = IGNORED_EDGES): RouteReach[] {
  const appDir = path.join(root, "app");
  const files: string[] = [];
  if (existsSync(appDir)) walk(appDir, files);
  const entries = files.filter((f) => /[\\/](route\.ts|page\.tsx)$/.test(f));

  const textCache = new Map<string, string>();
  const read = (file: string) => {
    let text = textCache.get(file);
    if (text === undefined) {
      text = readFileSync(file, "utf8");
      textCache.set(file, text);
    }
    return text;
  };

  const result: RouteReach[] = [];
  for (const entry of entries) {
    const seen = new Set<string>();
    const queue = [entry];
    const readers: RouteReach["readers"] = [];
    while (queue.length) {
      const current = queue.pop() as string;
      if (seen.has(current)) continue;
      seen.add(current);
      const text = read(current);
      const folders = foldersReadBy(text);
      if (folders.length) readers.push({ module: toSlash(path.relative(root, current)), folders });
      for (const pattern of IMPORT_PATTERNS) {
        for (const match of Array.from(text.matchAll(pattern))) {
          const resolved = resolveModule(root, current, match[1]);
          if (!resolved || seen.has(resolved)) continue;
          const edge = { from: toSlash(path.relative(root, current)), to: toSlash(path.relative(root, resolved)) };
          if (ignoredEdges.some((e) => e.from === edge.from && e.to === edge.to)) continue;
          queue.push(resolved);
        }
      }
    }
    if (readers.length) {
      const rel = toSlash(path.relative(root, entry));
      result.push({ route: routeKey(rel), file: rel, readers });
    }
  }
  return result.sort((a, b) => a.route.localeCompare(b.route));
}

/** What a route must include for each folder its readers use (patterns as written in next.config.mjs). */
export function requiredPatterns(folder: AssetsFolder, coverFiles: readonly string[]): string[] {
  if (folder === "pdf-gallery") return ["./assets/pdf-gallery/**/*"];
  if (folder === "pdf-fonts") {
    return ["./assets/pdf-fonts/**/*", "./node_modules/pdfkit/js/standard-fonts/**/*"];
  }
  return coverFiles.map((file) => `./assets/pdf-images/${file}`);
}

/** One message per route that reaches a reader without the includes it needs. */
export function findCoverageViolations(
  reaches: RouteReach[],
  includes: Record<string, string[] | undefined>,
  coverFiles: readonly string[],
): string[] {
  const violations: string[] = [];
  for (const reach of reaches) {
    const have = includes[reach.route] ?? [];
    for (const reader of reach.readers) {
      for (const folder of reader.folders) {
        for (const pattern of requiredPatterns(folder, coverFiles)) {
          if (!have.includes(pattern)) {
            violations.push(
              `${reach.route} (${reach.file}) reaches ${reader.module}, which reads ${folder}, but does not include ${pattern}`,
            );
          }
        }
      }
    }
  }
  return violations;
}
