import { globSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config.mjs";
import { PDF_GALLERY, PDF_GALLERY_FOLDER } from "@/lib/diagnostico/pdf-gallery-manifest";

// Hand-off RF-01 (provider) to RF-02 (consumer): the real manifest, not a copy, against the includes.

const ROOT = path.resolve(import.meta.dirname, "../../..");
const includes = nextConfig.experimental.outputFileTracingIncludes as Record<string, string[]>;
const PDF_ROUTES = [
  "/api/diagnostico/webhooks/abacatepay",
  "/api/diagnostico/payment/check",
  "/api/diagnostico/jobs/generation",
  "/api/diagnostico/checkout/test",
  "/diagnostico-estilo/checkout",
];

function matchedBy(route: string): Set<string> {
  const files = new Set<string>();
  for (const pattern of includes[route] ?? []) {
    for (const match of globSync(pattern.replace(/^\.\//, ""), { cwd: ROOT })) {
      files.add(match.split(path.sep).join("/"));
    }
  }
  return files;
}

describe("RF-01 gallery reaches the deployed PDF functions", () => {
  it("every image of the RF-01 manifest is matched by the includes of every PDF route", () => {
    expect(PDF_GALLERY.length).toBeGreaterThan(0);
    for (const route of PDF_ROUTES) {
      const matched = matchedBy(route);
      const missing = PDF_GALLERY.map((entry) => `${PDF_GALLERY_FOLDER}/${entry.file}`).filter(
        (file) => !matched.has(file),
      );
      expect(missing, `${route} misses manifest files`).toEqual([]);
    }
  });

  it("every file under assets/pdf-gallery is matched too", () => {
    const onDisk = globSync(`${PDF_GALLERY_FOLDER}/**/*.jpg`, { cwd: ROOT }).map((f) =>
      f.split(path.sep).join("/"),
    );
    expect(onDisk.length).toBeGreaterThan(0);
    for (const route of PDF_ROUTES) {
      const matched = matchedBy(route);
      expect(onDisk.filter((file) => !matched.has(file)), `${route} misses files on disk`).toEqual([]);
    }
  });
});
