import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderDeletionDoneEmail, renderDeletionRequestEmail } from "@/lib/diagnostico/deletion-email";
import { renderDiagnosisEmail } from "@/lib/diagnostico/diagnosis-email";
import { COLORS, PAIRS, type Role } from "@/lib/diagnostico/palette";
import { findHex, findOldValues } from "./palette-guard";

const root = process.cwd();
const SOURCES = ["lib/diagnostico/diagnosis-email.ts", "lib/diagnostico/deletion-email.ts"];

const INPUT = {
  firstName: "Maria",
  predominantLabel: "Elegante",
  secondaryLabel: "Romântico",
  resultText: "Você busca refinamento e sofisticação em cada detalhe. Sua imagem comunica classe e segurança.",
  link: "http://localhost:3001/diagnostico-estilo/resultado/abc123",
};
const POLICY = "http://localhost:3001/diagnostico-estilo/privacidade";
const DELETION_LINK = "http://localhost:3001/diagnostico-estilo/privacidade/exclusao/abc123";

type Rendered = { subject: string; html: string; text: string };

function variants(): Record<string, Rendered> {
  return {
    diagnosis: renderDiagnosisEmail(INPUT),
    diagnosisTestMode: renderDiagnosisEmail({ ...INPUT, testMode: true }),
    diagnosisPrivacy: renderDiagnosisEmail({ ...INPUT, privacyUrl: POLICY }),
    deletionRequest: renderDeletionRequestEmail({ link: DELETION_LINK, privacyUrl: POLICY }),
    deletionDone: renderDeletionDoneEmail({ privacyUrl: POLICY }),
  };
}

const roleOf = (value: string): string =>
  (Object.entries(COLORS).find(([, v]) => v.toLowerCase() === value.toLowerCase())?.[0]) ?? "none";

/** Colors written in the style attributes of the HTML: the values of color, background* and border* declarations. */
function colorsIn(html: string): string[] {
  const out: string[] = [];
  for (const style of Array.from(html.matchAll(/style="([^"]*)"/g))) {
    for (const decl of Array.from(style[1].matchAll(/(?:^|;)\s*(color|background(?:-color)?|border(?:-[a-z]+)*)\s*:\s*([^;]*)/g))) {
      for (const token of decl[2].trim().split(/\s+/)) {
        if (!token || /^-?[\d.]+(px|em|rem|%)?$/.test(token) || ["solid", "none", "0"].includes(token)) continue;
        out.push(token);
      }
    }
  }
  return out;
}

/** Failure messages that name the file and the role to use instead. */
function sourceOffenders(files: Array<{ file: string; text: string }>): string[] {
  const out: string[] = [];
  for (const { file, text } of files) {
    for (const hex of findHex(text)) out.push(`${file}: hand-written ${hex}, use a COLORS role from lib/diagnostico/palette.js`);
    for (const old of findOldValues(text)) out.push(`${file}: old palette value ${old}, use a COLORS role from lib/diagnostico/palette.js`);
  }
  return out;
}

function htmlOffenders(name: string, html: string): string[] {
  const values = new Set(Object.values(COLORS).map((v) => v.toLowerCase()));
  const out = colorsIn(html)
    .filter((c) => !values.has(c.toLowerCase()))
    .map((c) => `${name}: color ${c} is not a role of COLORS, use one from lib/diagnostico/palette.js`);
  for (const old of findOldValues(html)) out.push(`${name}: old palette value ${old}, use role ${roleOf(COLORS.plum)} or another COLORS role`);
  return out;
}

describe("palette in the e-mails", () => {
  it("the e-mail templates hold no hand-written hex", () => {
    const files = SOURCES.map((file) => ({ file, text: readFileSync(path.join(root, file), "utf8") }));
    expect(sourceOffenders(files)).toEqual([]);
  });

  it("every color in the e-mail HTML is a role of COLORS", () => {
    for (const [name, { html }] of Object.entries(variants())) {
      expect(colorsIn(html).length, name).toBeGreaterThan(0);
      expect(htmlOffenders(name, html), name).toEqual([]);
    }
  });

  it("the diagnosis e-mail has none of the old values", () => {
    for (const name of ["diagnosis", "diagnosisTestMode", "diagnosisPrivacy"]) {
      expect(findOldValues(variants()[name].html), name).toEqual([]);
    }
  });

  it("the deletion e-mails have none of the old values", () => {
    for (const name of ["deletionRequest", "deletionDone"]) {
      expect(findOldValues(variants()[name].html), name).toEqual([]);
    }
  });

  it("the e-mails use only inline flat colors", () => {
    for (const [name, { html }] of Object.entries(variants())) {
      for (const banned of ["<style", "<link", "@import", "url(", "gradient"]) {
        expect(html.toLowerCase().includes(banned), `${name} contains ${banned}`).toBe(false);
      }
      // Every color declaration sits inside a style attribute: stripping them leaves none.
      const withoutStyles = html.replace(/style="[^"]*"/g, "");
      expect(findHex(withoutStyles), name).toEqual([]);
    }
  });

  it("subject, text and masked html equal the e-mails before the palette", () => {
    const golden = JSON.parse(
      readFileSync(path.join(root, "tests/unit/diagnostico/fixtures/email-before-palette.json"), "utf8"),
    ) as Record<string, { subject: string; text: string; htmlMasked: string }>;
    const now = variants();
    expect(Object.keys(golden).sort()).toEqual(Object.keys(now).sort());
    for (const [name, rendered] of Object.entries(now)) {
      expect(rendered.subject, name).toBe(golden[name].subject);
      expect(rendered.text, name).toBe(golden[name].text);
      expect(rendered.html.replace(/#[0-9a-fA-F]{3,8}\b/g, "#"), name).toBe(golden[name].htmlMasked);
    }
  });

  it("the e-mail text and background pairs are declared in PAIRS", () => {
    // Pairs of spec RF-04 rule 4 as [text, background]. RF-01 declares the contrast math per surface: the white on
    // plum pair is declared for "email"; the others are declared for "web" with the same roles and minimum.
    const used: Array<[Role, Role]> = [
      ["white", "plum"],
      ["white", "action"],
      ["action", "white"],
      ["action", "soft"],
      ["ink", "white"],
      ["muted", "white"],
      ["muted", "soft"],
    ];
    const missing = used
      .filter(([fg, bg]) => !PAIRS.some((p) => p.fg === fg && p.bg === bg && p.min === 4.5))
      .map(([fg, bg]) => `${fg} on ${bg} (min 4.5) is not declared in lib/diagnostico/palette.js PAIRS (owned by RF-01)`);
    expect(missing).toEqual([]);
    expect(PAIRS.some((p) => p.fg === "white" && p.bg === "plum" && p.surface === "email")).toBe(true);
  });

  it("the guard fails when an old value comes back", () => {
    const { html } = variants().diagnosis;
    expect(htmlOffenders("diagnosis", html)).toEqual([]);
    const regressed = html.replaceAll(COLORS.plum, "#10151f");
    const msg = htmlOffenders("diagnosis", regressed);
    expect(msg.length).toBeGreaterThan(0);
    expect(msg.join("\n")).toContain("diagnosis");
    expect(msg.join("\n")).toContain("#10151f");

    const source = readFileSync(path.join(root, SOURCES[0]), "utf8");
    const bad = sourceOffenders([{ file: SOURCES[0], text: `${source}\nconst c = "#abcdef";` }]);
    expect(bad).toHaveLength(1);
    expect(bad[0]).toContain(SOURCES[0]);
    expect(bad[0]).toContain("#abcdef");
    expect(bad[0]).toContain("COLORS role");
  });
});

describe("a changed palette value reaches the e-mails", () => {
  afterEach(() => {
    vi.doUnmock("@/lib/diagnostico/palette");
    vi.resetModules();
  });

  it("a changed palette value reaches the diagnosis and deletion e-mails", async () => {
    const real = await import("@/lib/diagnostico/palette");
    vi.resetModules();
    vi.doMock("@/lib/diagnostico/palette", () => {
      const colors = { ...real.COLORS, action: "#123456", plum: "#654321" };
      return { COLORS: colors, GRADIENT: real.GRADIENT, PAIRS: real.PAIRS, default: { COLORS: colors } };
    });
    const diag = await import("@/lib/diagnostico/diagnosis-email");
    const del = await import("@/lib/diagnostico/deletion-email");
    const html = [
      diag.renderDiagnosisEmail({ ...INPUT, privacyUrl: POLICY }).html,
      del.renderDeletionRequestEmail({ link: DELETION_LINK, privacyUrl: POLICY }).html,
      del.renderDeletionDoneEmail({ privacyUrl: POLICY }).html,
    ];
    for (const h of html) {
      expect(h).toContain("#654321");
      expect(h).toContain("#123456");
      expect(h).not.toContain(real.COLORS.plum);
      expect(h).not.toContain(real.COLORS.action);
    }
  });
});
