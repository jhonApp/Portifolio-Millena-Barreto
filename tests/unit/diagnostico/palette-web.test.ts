// RF-02 guard: the diagnosis web files use the palette roles and nothing of the old site palette.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { findHex, findOldClasses, findOldValues, listFiles } from "./palette-guard";

const require = createRequire(import.meta.url);
const root = process.cwd();
const tailwind = require(path.join(root, "tailwind.config.js"));
const WEB_DIRS = ["app/diagnostico-estilo", "components/Diagnostico"];
const RESULT_VIEW = "components/Diagnostico/ResultView.tsx";

const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");
const webFiles = () => listFiles(WEB_DIRS, root);

/** Old color classes beyond the shared helper: `neutral-<n>` color classes (`bg-neutral-200`, `hover:border-neutral-300`). */
export function findNeutralClasses(text: string): string[] {
  return Array.from(text.matchAll(/(?<![\w-])(?:text|bg|border|ring|divide|fill|stroke)-neutral-\d+/g)).map((m) => m[0]);
}

/** Every old thing found in one file's text, as messages that name the file. */
export function scanWebFile(file: string, text: string): string[] {
  return [
    ...findOldClasses(text).map((c) => `${file}: old class "${c}" (use the diagnosis role: ink, muted, action, plum, soft, blush)`),
    ...findNeutralClasses(text).map((c) => `${file}: old class "${c}" (use soft or blush)`),
    ...findHex(text).map((h) => `${file}: hex ${h} (use a role from lib/diagnostico/palette.js)`),
    ...findOldValues(text).map((v) => `${file}: old palette value ${v}`),
  ];
}

describe("diagnosis web palette", () => {
  it("no old color class in app/diagnostico-estilo and components/Diagnostico", () => {
    const files = webFiles();
    expect(files.length).toBeGreaterThan(20);
    expect(files.flatMap((f) => findOldClasses(read(f)).map((c) => `${f}: ${c}`))).toEqual([]);
    expect(files.flatMap((f) => findNeutralClasses(read(f)).map((c) => `${f}: ${c}`))).toEqual([]);
  });

  it("no hex value in the web files", () => {
    const files = webFiles();
    expect(files.flatMap((f) => [...findHex(read(f)), ...findOldValues(read(f))].map((h) => `${f}: ${h}`))).toEqual([]);
  });

  it("every diagnosis button uses btn btn-action and no btn-accent", () => {
    const files = webFiles();
    const accent = files.filter((f) => /btn-accent/.test(read(f)));
    expect(accent).toEqual([]);
    const action = files.filter((f) => /btn-action/.test(read(f)));
    expect(action.length).toBeGreaterThanOrEqual(10);
    const bare = action.flatMap((f) => (read(f).match(/className="[^"]*btn-action[^"]*"/g) ?? []).filter((c) => !/\bbtn btn-action\b/.test(c)).map((c) => `${f}: ${c}`));
    expect(bare).toEqual([]);
  });

  it("fields use diag-input and no bare input or textarea class", () => {
    const files = webFiles();
    expect(files.flatMap((f) => findOldClasses(read(f)).filter((c) => c === "input" || c === "textarea").map((c) => `${f}: ${c}`))).toEqual([]);
    for (const f of [
      "components/Diagnostico/RegistrationForm.tsx",
      "components/Diagnostico/DeletionRequestForm.tsx",
      "components/Diagnostico/ResendLinkForm.tsx",
      "components/Diagnostico/Checkout.tsx",
    ]) {
      expect(read(f), f).toMatch(/className="diag-input[ "]/);
    }
  });

  it("bg-plum-gradient appears once, on the consultancy block of ResultView", () => {
    const hits = webFiles().flatMap((f) => (read(f).match(/bg-plum-gradient/g) ?? []).map(() => f));
    expect(hits).toEqual([RESULT_VIEW]);
    expect(read(RESULT_VIEW)).toMatch(/aria-labelledby="consultancy-cta"[^>]*bg-plum-gradient[^>]*text-white/);
    expect(webFiles().filter((f) => /bg-gradient|linear-gradient/.test(read(f)))).toEqual([]);
  });

  it("error classes are kept in the nine files that use them", () => {
    const files = webFiles().filter((f) => /text-red-600|bg-red-50|border-red-600/.test(read(f)));
    expect(files).toHaveLength(9);
  });

  it("every role class used by the web files exists in the Tailwind theme", () => {
    const colors = tailwind.theme.extend.colors as Record<string, unknown>;
    const images = tailwind.theme.extend.backgroundImage as Record<string, string>;
    const roles = ["action", "action-hover", "decoration", "ink", "muted", "plum", "soft", "blush"];
    const known = (name: string) => {
      if (name === "plum-gradient") return Boolean(images["plum-gradient"]);
      if (name === "action-hover") return Boolean((colors.action as Record<string, string>)?.hover);
      return Boolean(colors[name]);
    };
    const used = new Set<string>();
    for (const f of webFiles()) {
      for (const m of Array.from(read(f).matchAll(/(?<![\w-])(?:[a-z-]+:)*(?:text|bg|border|ring)-(action-hover|action|decoration|ink|muted|plum-gradient|plum|soft|blush)(?![\w-])/g))) {
        used.add(m[1]);
      }
    }
    expect(Array.from(used).filter((u) => !known(u))).toEqual([]);
    for (const r of ["action", "decoration", "ink", "muted", "plum", "soft", "blush"]) expect(used.has(r), r).toBe(true);
    expect(roles.every((r) => r === "action-hover" || r in colors)).toBe(true);
  });

  it("site files keep the site tokens", () => {
    expect(read("components/Work/Work.jsx")).toContain("btn btn-accent");
    expect(read("components/Nav.jsx")).toContain("active");
    const css = read("app/globals.css");
    expect(css).toMatch(/\.btn-accent/);
    expect(css).toMatch(/\.input\b/);
    expect(css).toMatch(/\.textarea\b/);
  });

  describe("reproductions", () => {
    const cases: Array<[string, string, string]> = [
      ["text-accent", 'className="text-accent"', "text-accent"],
      ["bg-accent/10", 'className="bg-accent/10 p-4"', "bg-accent"],
      ["bare input", 'className="input"', "input"],
      ["bg-neutral-200", 'className="bg-neutral-200"', "bg-neutral-200"],
      ["hover:text-accent", 'className="x hover:text-accent"', "text-accent"],
      ["old hex", 'const c = "#937dad";', "#937dad"],
      ["short hex", 'const c = "#fff";', "#fff"],
    ];
    it.each(cases)("fails on a reproduction of %s, naming the file and the class", (_name, snippet, expected) => {
      const messages = scanWebFile("components/Diagnostico/Fake.tsx", snippet);
      expect(messages.length).toBeGreaterThan(0);
      expect(messages.join("\n")).toContain("components/Diagnostico/Fake.tsx");
      expect(messages.join("\n")).toContain(expected);
    });

    it("passes a clean snippet", () => {
      const clean = 'className="btn btn-action text-ink bg-soft border-blush ring-plum font-primary diag-input text-red-600"';
      expect(scanWebFile("components/Diagnostico/Fake.tsx", clean)).toEqual([]);
    });
  });
});
