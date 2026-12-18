// Helper shared by the palette guard tests of the diagnosis (RF-01 defines it; RF-02, RF-03 and RF-04 use it).
// The find* functions return matches and never throw: each test turns them into a message that names the file.
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/** Hex values of the old lilac and navy palette and its gray neutrals. They must not return to the diagnosis. */
export const OLD_VALUES = [
  "#937dad",
  "#10151f",
  "#475467",
  "#f4f4f6",
  "#e5e7eb",
  "#e4e0ea",
  "#d0d5dd",
  "#667085",
] as const;

/** Old site classes that the diagnosis must not use (the site itself still does). */
export const OLD_CLASSES = [
  "text-primary",
  "text-secondary",
  "text-accent",
  "bg-accent",
  "bg-primary",
  "border-accent",
  "ring-accent",
  "ring-primary",
  "btn-accent",
  "accent-accent",
] as const;

const SOURCE_FILE = /\.(ts|tsx|js|jsx|css)$/;

/** Every source file (.ts .tsx .js .jsx .css) under the given folders, relative to the repository root. */
export function listFiles(dirs: string[], root: string = process.cwd()): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    const abs = path.join(root, dir);
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs)) {
      const rel = path.join(dir, entry);
      if (statSync(path.join(root, rel)).isDirectory()) walk(rel);
      else if (SOURCE_FILE.test(entry)) out.push(rel.split(path.sep).join("/"));
    }
  };
  dirs.forEach(walk);
  return out;
}

/**
 * Hex colors written in the text: # followed by exactly 3, 4, 6 or 8 hex digits and no other word character.
 * A short hex such as `#fff` is a color (a hand-written one is what the guard forbids). `#main` is not (it has
 * non-hex letters), and a fragment glued to a word (`page#abc`, `&#169;`) is not a color either.
 */
export function findHex(text: string): string[] {
  const out: string[] = [];
  const re = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/g;
  for (const m of Array.from(text.matchAll(re))) {
    const before = text[(m.index ?? 0) - 1];
    if (before && /[0-9a-zA-Z&]/.test(before)) continue;
    out.push(m[0]);
  }
  return out;
}

/** Old palette values (case-insensitive) found in the text. */
export function findOldValues(text: string): string[] {
  const lower = text.toLowerCase();
  return OLD_VALUES.filter((v) => lower.includes(v));
}

/**
 * Old classes found in the text, as whole class tokens, plus bare `input` / `textarea` inside a className string.
 * `text-primary-foreground` is not `text-primary`; `bg-accent/10` is `bg-accent`.
 */
export function findOldClasses(text: string): string[] {
  const out: string[] = [];
  for (const cls of OLD_CLASSES) {
    const re = new RegExp(`(^|[\\s"'\`:])${cls}(?![\\w-])`, "m");
    if (re.test(text)) out.push(cls);
  }
  for (const m of Array.from(text.matchAll(/className\s*=\s*(?:"([^"]*)"|\{?\s*[`'"]([^`'"]*)[`'"])/g))) {
    const classes = (m[1] ?? m[2] ?? "").split(/\s+/);
    for (const bare of ["input", "textarea"]) {
      if (classes.includes(bare)) out.push(bare);
    }
  }
  return out;
}
