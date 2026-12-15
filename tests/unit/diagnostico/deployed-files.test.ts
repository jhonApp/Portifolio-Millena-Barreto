import { globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import nextConfig from "@/next.config.mjs";
import { PDF_IMAGE_FILES } from "@/lib/diagnostico/pdf-image-files";
import { findCoverageViolations, scanRoutes } from "./helpers/deployed-files-scan";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const includes = nextConfig.experimental.outputFileTracingIncludes as Record<string, string[]>;
const COVERS = Object.values(PDF_IMAGE_FILES);
const COVER_PATHS = COVERS.map((file) => `./assets/pdf-images/${file}`);

const PDF_ROUTES = [
  "/api/diagnostico/webhooks/abacatepay",
  "/api/diagnostico/payment/check",
  "/api/diagnostico/jobs/generation",
  "/api/diagnostico/checkout/test",
  "/diagnostico-estilo/checkout",
];
const DUEL_ROUTE = "/api/diagnostico/duel-look/[alternativeId]";
const RESULT_GALLERY_ROUTES = [
  "/api/diagnostico/result/gallery/[token]/[place]/[position]",
  "/diagnostico-estilo/resultado/[token]",
];

function expand(patterns: string[]): string[] {
  const files = new Set<string>();
  for (const pattern of patterns) {
    for (const match of globSync(pattern.replace(/^\.\//, ""), { cwd: ROOT })) {
      files.add(match.split(path.sep).join("/"));
    }
  }
  return Array.from(files).sort();
}

describe("files carried by the deployed functions", () => {
  it("the 6 cover paths of next.config.mjs equal PDF_IMAGE_FILES", () => {
    const configured = (includes[PDF_ROUTES[0]] ?? []).filter((p) => p.startsWith("./assets/pdf-images/"));
    expect([...configured].sort()).toEqual([...COVER_PATHS].sort());
    expect(COVER_PATHS).toHaveLength(6);
  });

  it("every PDF route includes the gallery folder, the fonts, the pdfkit fonts and the 6 cover images", () => {
    for (const route of PDF_ROUTES) {
      const have = includes[route] ?? [];
      for (const pattern of [
        "./assets/pdf-gallery/**/*",
        "./assets/pdf-fonts/**/*",
        "./node_modules/pdfkit/js/standard-fonts/**/*",
        ...COVER_PATHS,
      ]) {
        expect(have, `${route} must include ${pattern}`).toContain(pattern);
      }
    }
  });

  it("the PDF routes include no other file of assets/pdf-images", () => {
    for (const route of PDF_ROUTES) {
      const images = (includes[route] ?? []).filter((p) => p.includes("pdf-images"));
      expect([...images].sort(), route).toEqual([...COVER_PATHS].sort());
    }
    for (const [route, patterns] of Object.entries(includes)) {
      expect(patterns, route).not.toContain("./assets/pdf-images/**/*");
    }
  });

  it("the duel look route includes exactly the 6 cover images and no gallery file", () => {
    const have = includes[DUEL_ROUTE] ?? [];
    expect(have.some((p) => p.includes("pdf-gallery"))).toBe(false);
    expect(expand(have)).toEqual(COVERS.map((file) => `assets/pdf-images/${file}`).sort());
  });

  it("the photo route and the result page carry the gallery folder and no cover image", () => {
    for (const route of RESULT_GALLERY_ROUTES) {
      const have = includes[route] ?? [];
      expect(have, route).toContain("./assets/pdf-gallery/**/*");
      expect(have.some((p) => p.includes("pdf-images")), route).toBe(false);
      expect(have.some((p) => p.includes("pdf-fonts") || p.includes("pdfkit")), route).toBe(false);
    }
  });

  it("every route that reaches a reader of an assets folder has the includes it needs", () => {
    const reaches = scanRoutes(ROOT);
    const routes = reaches.map((r) => r.route);
    // Sanity: the scan finds the known routes, so an empty result cannot pass this test.
    expect(routes).toEqual(expect.arrayContaining([...PDF_ROUTES.slice(0, 3), DUEL_ROUTE]));
    expect(findCoverageViolations(reaches, includes, COVERS)).toEqual([]);
  });

  describe("the scan on a fixture tree", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "deployed-files-"));
    afterAll(() => rmSync(tmp, { recursive: true, force: true }));

    it("the scan reports a route that reads the gallery without coverage", () => {
      mkdirSync(path.join(tmp, "app", "api", "gallery-reader"), { recursive: true });
      mkdirSync(path.join(tmp, "lib"), { recursive: true });
      writeFileSync(
        path.join(tmp, "app", "api", "gallery-reader", "route.ts"),
        'import { read } from "@/lib/reader";\nexport const GET = () => read();\n',
      );
      writeFileSync(
        path.join(tmp, "lib", "reader.ts"),
        'import path from "node:path";\nexport const read = () => path.join(process.cwd(), "assets", "pdf-gallery");\n',
      );
      const reaches = scanRoutes(tmp);
      expect(reaches.map((r) => r.route)).toEqual(["/api/gallery-reader"]);
      const violations = findCoverageViolations(reaches, {}, COVERS);
      expect(violations).toHaveLength(1);
      expect(violations[0]).toContain("/api/gallery-reader");
      expect(violations[0]).toContain("lib/reader.ts");
      expect(violations[0]).toContain("./assets/pdf-gallery/**/*");
      // The same route with the include in place has no violation.
      expect(
        findCoverageViolations(reaches, { "/api/gallery-reader": ["./assets/pdf-gallery/**/*"] }, COVERS),
      ).toEqual([]);
    });
  });
});
