// Single source of colors of the diagnosis. This is the ONLY diagnosis file that may hold hex values.
// Plain CommonJS so that tailwind.config.js (Node, no loader) and TypeScript (PDF, e-mails) read the same file.
// Types live in palette.d.ts. Contrast minimums are checked by tests/unit/diagnostico/palette.test.ts.

/** Roles of the diagnosis palette (measured from the site). The error red is NOT here: it stays a Tailwind red class. */
const COLORS = Object.freeze({
  // Buttons and links with small text. White on it is 5.29:1.
  action: "#cc0f84",
  // Hover of `action`. White on it is 7.18:1.
  actionHover: "#a80b6b",
  // Marks with no text (dots, progress fill). Never behind small text: white on it is only 4.02:1.
  decoration: "#ee169b",
  // Main text.
  ink: "#1c132c",
  // Secondary text and control borders.
  muted: "#6f677e",
  // Flat dark surface (PDF, e-mails, borders of dark blocks).
  plum: "#4c1236",
  // Soft background.
  soft: "#f3f1f6",
  // Soft pink background and light text on plum.
  blush: "#f3dbef",
  white: "#ffffff",
});

/** Plum gradient, used on the web screens only. */
const GRADIENT = Object.freeze({
  from: "#71184f",
  via: "#4c1236",
  to: "#200b18",
  angleDeg: 135,
  css: "linear-gradient(135deg, #71184f 0%, #4c1236 50%, #200b18 100%)",
});

/**
 * Text/background pairs that are declared as readable, with the minimum contrast each must reach.
 * `gradientFrom` stands for GRADIENT.from. `surface` marks where a pair is first needed.
 */
const PAIRS = Object.freeze([
  { fg: "ink", bg: "white", min: 4.5, surface: "web" },
  { fg: "muted", bg: "white", min: 4.5, surface: "web" },
  { fg: "muted", bg: "soft", min: 4.5, surface: "web" },
  { fg: "white", bg: "action", min: 4.5, surface: "web" },
  { fg: "white", bg: "actionHover", min: 4.5, surface: "web" },
  { fg: "action", bg: "white", min: 4.5, surface: "web" },
  { fg: "action", bg: "soft", min: 4.5, surface: "web" },
  { fg: "white", bg: "plum", min: 4.5, surface: "web" },
  { fg: "white", bg: "plum", min: 4.5, surface: "pdf" },
  { fg: "white", bg: "plum", min: 4.5, surface: "email" },
  { fg: "blush", bg: "plum", min: 4.5, surface: "pdf" },
  { fg: "white", bg: "gradientFrom", min: 4.5, surface: "web" },
  { fg: "ink", bg: "soft", min: 4.5, surface: "web" },
  // 4.08:1: large text only (24 px, or 18.66 px bold).
  { fg: "action", bg: "blush", min: 3, surface: "web", largeText: true },
  // Control border and focus border.
  { fg: "muted", bg: "white", min: 3, surface: "web" },
  { fg: "action", bg: "white", min: 3, surface: "web" },
  // The same text pairs on the PDF and the e-mails (white page, action buttons and links).
  { fg: "ink", bg: "white", min: 4.5, surface: "pdf" },
  { fg: "muted", bg: "white", min: 4.5, surface: "pdf" },
  { fg: "action", bg: "white", min: 4.5, surface: "pdf" },
  { fg: "white", bg: "action", min: 4.5, surface: "pdf" },
  { fg: "ink", bg: "white", min: 4.5, surface: "email" },
  { fg: "muted", bg: "white", min: 4.5, surface: "email" },
  { fg: "action", bg: "white", min: 4.5, surface: "email" },
  { fg: "white", bg: "action", min: 4.5, surface: "email" },
]);

module.exports = { COLORS, GRADIENT, PAIRS };
