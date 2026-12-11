// Proves the production file tracing on a local build: reads the .nft.json files that `next build`
// writes (the list of files Vercel packs into each function) and compares them with
// experimental.outputFileTracingIncludes of next.config.mjs.
// Usage: next build, then `node scripts/check-build-trace.mjs`. Exits 1 when a file is missing.
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const { default: nextConfig } = await import(pathToFileURL(path.join(root, "next.config.mjs")).href);
const includes = nextConfig.experimental.outputFileTracingIncludes;
const slash = (p) => p.split(path.sep).join("/");

function expand(patterns) {
  const files = new Set();
  for (const pattern of patterns) {
    for (const match of globSync(pattern.replace(/^\.\//, ""), { cwd: root })) {
      if (statSync(path.join(root, match)).isFile()) files.add(slash(match));
    }
  }
  return files;
}

function traceFileOf(route) {
  const base = path.join(root, ".next", "server", "app", ...route.split("/").filter(Boolean));
  return [path.join(base, "route.js.nft.json"), path.join(base, "page.js.nft.json")].find(existsSync);
}

let failed = false;
for (const [route, patterns] of Object.entries(includes)) {
  const traceFile = traceFileOf(route);
  if (!traceFile) {
    console.error(`FAIL ${route}: no .nft.json under .next/server/app (run next build first)`);
    failed = true;
    continue;
  }
  const traced = new Set(
    JSON.parse(readFileSync(traceFile, "utf8")).files.map((f) =>
      slash(path.relative(root, path.resolve(path.dirname(traceFile), f))),
    ),
  );
  const expected = expand(patterns);
  const missing = [...expected].filter((f) => !traced.has(f));
  // No route carries an image that its includes do not list: the tracer must not pack a whole
  // folder. The duel route therefore carries the 6 covers only, no gallery file and no other image.
  const extra = [...traced].filter(
    (f) => (f.startsWith("assets/pdf-gallery/") || f.startsWith("assets/pdf-images/")) && !expected.has(f),
  );
  const ok = missing.length === 0 && extra.length === 0;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${route}: expected ${expected.size}, found ${expected.size - missing.length}` +
      `, extra images ${extra.length}`,
  );
  if (missing.length) console.error(`  first missing: ${missing[0]}`);
  if (extra.length) console.error(`  first extra: ${extra[0]}`);
  if (!ok) failed = true;
}
process.exit(failed ? 1 : 0);
