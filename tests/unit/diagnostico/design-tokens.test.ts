import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { COLORS, GRADIENT } from "@/lib/diagnostico/palette";
import { findHex, findOldClasses, findOldValues, listFiles } from "./palette-guard";

const require = createRequire(import.meta.url);
const root = process.cwd();
const tailwind = require(path.join(root, "tailwind.config.js"));
const DIAGNOSIS_DIRS = ["app/diagnostico-estilo", "components/Diagnostico"];

function walk(dir: string): string[] {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(abs)) {
    const full = path.join(abs, entry);
    if (statSync(full).isDirectory()) out.push(...walk(path.join(dir, entry)));
    else if (/\.(ts|tsx|js|jsx|css)$/.test(entry)) out.push(full);
  }
  return out;
}

/** Roles whose theme value differs from the palette; each message names the role. */
function themeDrift(colors: any, palette: Record<string, string>): string[] {
  const expected: Array<[string, unknown, string]> = [
    ["action", colors.action?.DEFAULT, palette.action],
    ["actionHover", colors.action?.hover, palette.actionHover],
    ...(["decoration", "ink", "muted", "plum", "soft", "blush"] as const).map(
      (r): [string, unknown, string] => [r, colors[r], palette[r]],
    ),
  ];
  return expected
    .filter(([, actual, want]) => actual !== want)
    .map(([role, actual, want]) => `theme role ${role} is ${String(actual)}, palette.js says ${want}`);
}

describe("design reuse", () => {
  it("theme keeps primary secondary and accent values", () => {
    expect(tailwind.theme.extend.colors.primary).toBe("#10151f");
    expect(tailwind.theme.extend.colors.secondary).toBe("#475467");
    expect(tailwind.theme.extend.colors.accent.DEFAULT).toBe("#937dad");
  });

  it("theme exposes every role with the value of palette.js", () => {
    expect(themeDrift(tailwind.theme.extend.colors, COLORS)).toEqual([]);
  });

  it("theme exposes the plum-gradient token", () => {
    expect(tailwind.theme.extend.backgroundImage["plum-gradient"]).toBe(GRADIENT.css);
  });

  it("font families are the existing primary and secondary variables", () => {
    expect(tailwind.theme.fontFamily).toEqual({
      primary: "var(--font-bebas)",
      secondary: "var(--font-inter)",
    });
  });

  it("diagnosis files import no additional font", () => {
    for (const file of DIAGNOSIS_DIRS.flatMap(walk)) {
      const text = readFileSync(file, "utf8");
      expect(/next\/font|fonts\.googleapis|@font-face/.test(text), file).toBe(false);
    }
  });

  it("diagnosis files define no new hex color", () => {
    for (const file of DIAGNOSIS_DIRS.flatMap(walk)) {
      const text = readFileSync(file, "utf8");
      expect(/#[0-9a-fA-F]{3,8}\b/.test(text), file).toBe(false);
    }
  });
});

const PALETTE_FILES = ["lib/diagnostico/palette.js", "lib/diagnostico/palette.d.ts"];
// Owned by RF-03 and RF-04: they get their own guard tests (palette-pdf, palette-email) when migrated.
const PENDING_MIGRATION = [
  "lib/diagnostico/diagnosis-pdf.tsx",
  "lib/diagnostico/diagnosis-email.ts",
  "lib/diagnostico/deletion-email.ts",
];

/** Failure message of a guard: names the file and what to use instead. */
function offenders(files: Array<{ file: string; text: string }>): string[] {
  const out: string[] = [];
  for (const { file, text } of files) {
    for (const hex of findHex(text)) out.push(`${file}: hand-written ${hex}, use a role from lib/diagnostico/palette.js`);
    for (const old of findOldValues(text)) out.push(`${file}: old palette value ${old}, use a role from lib/diagnostico/palette.js`);
  }
  return out;
}

function oldClassOffenders(files: Array<{ file: string; text: string }>): string[] {
  return files.flatMap(({ file, text }) =>
    findOldClasses(text).map((c) => `${file}: old class ${c}, use a palette role (action, ink, muted, plum, soft, blush)`),
  );
}

describe("single source of colors", () => {
  it("palette.js is the only diagnosis file with hex", () => {
    const files = listFiles(["lib/diagnostico"])
      .filter((f) => !PALETTE_FILES.includes(f) && !PENDING_MIGRATION.includes(f))
      .map((file) => ({ file, text: readFileSync(path.join(root, file), "utf8") }));
    expect(offenders(files)).toEqual([]);
  });

  it("the new diagnosis classes in globals.css carry no hex", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    const block = css.slice(css.indexOf(".btn-action"), css.indexOf(":root"));
    expect(block).toContain(".diag-textarea");
    expect(findHex(block)).toEqual([]);
  });

  it("theme test fails when a value differs", () => {
    const msg = themeDrift(tailwind.theme.extend.colors, { ...COLORS, action: "#000000" });
    expect(msg).toHaveLength(1);
    expect(msg[0]).toContain("action");
    expect(msg[0]).toContain("#000000");
  });

  it("guard fails on a hex written in a web component", () => {
    const msg = offenders([{ file: "components/Diagnostico/X.tsx", text: 'style={{ color: "#cc0f84" }}' }]);
    expect(msg).toHaveLength(1);
    expect(msg[0]).toContain("components/Diagnostico/X.tsx");
  });

  it("guard fails on #937dad", () => {
    const msg = offenders([{ file: "components/Diagnostico/Y.tsx", text: "border: 1px solid #937DAD" }]);
    expect(msg.some((m) => m.includes("components/Diagnostico/Y.tsx") && m.includes("#937dad"))).toBe(true);
  });

  it("guard fails on a hand-written #fff", () => {
    const msg = offenders([{ file: "lib/diagnostico/z.ts", text: 'const c = "#fff";' }]);
    expect(msg[0]).toContain("lib/diagnostico/z.ts");
    expect(msg[0]).toContain("#fff");
  });

  it("guard fails on bg-accent in a diagnosis component", () => {
    const msg = oldClassOffenders([{ file: "components/Diagnostico/W.tsx", text: '<div className="bg-accent/10 p-4">' }]);
    expect(msg).toHaveLength(1);
    expect(msg[0]).toContain("components/Diagnostico/W.tsx");
    expect(msg[0]).toContain("bg-accent");
  });

  it("CLAUDE.md names the single palette file and the enforcing tests", () => {
    const text = readFileSync(path.join(root, "CLAUDE.md"), "utf8");
    expect(text).toContain("lib/diagnostico/palette.js");
    expect(text).toContain("design-tokens.test.ts");
    expect(text).toContain("palette-web.test.ts");
    expect(text).toContain("palette-pdf.test.ts");
    expect(text).toContain("palette-email.test.ts");
    expect(text).not.toContain("Do not add fonts or colors");
    expect(text).toMatch(/Bebas Neue/);
    expect(text).toMatch(/no (new )?fonts/i);
  });
});
