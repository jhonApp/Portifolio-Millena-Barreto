// Security headers for the style diagnosis pages and its API routes only;
// the rest of the portfolio keeps its current behavior.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

// Files the PDF renderer reads from disk at run time. The pdfkit standard fonts are loaded with a
// dynamic require that the file tracer cannot see, so without them the production render fails
// with "Cannot find module .../pdfkit/js/standard-fonts/Helvetica.cjs".
const pdfFonts = [
  "./assets/pdf-fonts/**/*",
  "./node_modules/pdfkit/js/standard-fonts/**/*",
];

// The 6 cover images, the only files of assets/pdf-images that are read at run time (the PDF cover
// and the look duels). The full-size sources never ship. This list is plain text because this file
// cannot import TypeScript; tests/unit/diagnostico/deployed-files.test.ts compares it with
// PDF_IMAGE_FILES (lib/diagnostico/pdf-image-files.ts).
const coverFiles = [
  "./assets/pdf-images/esportivo/esportivo_natural.jpg",
  "./assets/pdf-images/tradicional/looks/tradicional.jpg",
  "./assets/pdf-images/elegante/acessorio/elegante.jpg",
  "./assets/pdf-images/romantico/looks/romantico.jpg",
  "./assets/pdf-images/criativo/looks/criativo.jpg",
  "./assets/pdf-images/dramatico/look/look-7-acessorio-dramatico.jpg",
];

// Every route that can render the PDF carries the fonts, the gallery light copies (RF-01) and the
// covers. The two last routes reach the render through the test order (checkout/test/handler.ts).
const galleryFiles = ["./assets/pdf-gallery/**/*"];
const pdfFiles = [...pdfFonts, ...galleryFiles, ...coverFiles];

/** @type {import('next').NextConfig} */
const nextConfig = {
  i18n: {
    locales: ['pt-BR'],
    defaultLocale: 'pt-BR',
  },
  experimental: {
    // The PDF library loads its own files at run time, so it stays outside the server bundle (RF-07).
    serverComponentsExternalPackages: ["@react-pdf/renderer"],
    // The PDF files are read from disk: trace them into every route that can render a PDF.
    outputFileTracingIncludes: {
      "/api/diagnostico/webhooks/abacatepay": pdfFiles,
      "/api/diagnostico/payment/check": pdfFiles,
      "/api/diagnostico/jobs/generation": pdfFiles,
      "/api/diagnostico/checkout/test": pdfFiles,
      "/diagnostico-estilo/checkout": pdfFiles,
      // The look duels serve the cover images only, never the gallery.
      "/api/diagnostico/duel-look/[alternativeId]": coverFiles,
      // The result screen shows the gallery photos: the page checks they can be read and the photo route
      // serves them. They need the gallery light copies and no cover image (RF-01 of the result gallery).
      "/api/diagnostico/result/gallery/[token]/[place]/[position]": galleryFiles,
      "/diagnostico-estilo/resultado/[token]": galleryFiles,
    },
  },
  async headers() {
    return [
      { source: "/diagnostico-estilo/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: securityHeaders },
    ];
  },
}

export default nextConfig
