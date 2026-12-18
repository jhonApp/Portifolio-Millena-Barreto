import { describe, expect, it } from "vitest";
import { COLORS, GRADIENT, PAIRS, type Pair, type Role } from "@/lib/diagnostico/palette";
import { findHex, findOldClasses, findOldValues } from "./palette-guard";

// WCAG 2.1 relative luminance and contrast ratio.
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function resolve(name: Pair["fg"]): string {
  return name === "gradientFrom" ? GRADIENT.from : COLORS[name as Role];
}
function label(p: Pair): string {
  return `${p.fg} on ${p.bg} (${p.surface})`;
}

describe("contrast function", () => {
  it("matches known values", () => {
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 1);
    expect(contrast(COLORS.white, COLORS.action)).toBeCloseTo(5.29, 2);
    expect(contrast(COLORS.white, COLORS.decoration)).toBeCloseTo(4.02, 2);
  });
});

describe("palette module", () => {
  it("every color is a 6-digit hex", () => {
    for (const [role, value] of Object.entries(COLORS)) {
      expect(value, role).toMatch(/^#[0-9a-f]{6}$/);
    }
    for (const key of ["from", "via", "to"] as const) {
      expect(GRADIENT[key], key).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("holds the measured roles", () => {
    expect(COLORS).toMatchObject({
      action: "#cc0f84",
      decoration: "#ee169b",
      ink: "#1c132c",
      muted: "#6f677e",
      plum: "#4c1236",
      soft: "#f3f1f6",
      blush: "#f3dbef",
      white: "#ffffff",
    });
    expect(GRADIENT.css).toBe("linear-gradient(135deg, #71184f 0%, #4c1236 50%, #200b18 100%)");
    expect(GRADIENT.via).toBe(COLORS.plum);
  });

  it("typed import compiles", () => {
    const role: Role = "action";
    const first: Pair = PAIRS[0];
    expect(COLORS[role]).toBe("#cc0f84");
    expect(first.surface).toBe("web");
    expect(PAIRS[3]).toEqual({ fg: "white", bg: "action", min: 4.5, surface: "web" });
  });

  it("every pair references a declared role", () => {
    for (const p of PAIRS) {
      for (const name of [p.fg, p.bg]) {
        expect(name === "gradientFrom" || name in COLORS, `${label(p)}: unknown role ${name}`).toBe(true);
      }
    }
  });

  it("decoration is in no pair", () => {
    expect(PAIRS.some((p) => p.fg === "decoration" || p.bg === "decoration")).toBe(false);
  });

  it("every normal-text pair reaches 4.5", () => {
    for (const p of PAIRS.filter((x) => x.min === 4.5)) {
      const ratio = contrast(resolve(p.fg), resolve(p.bg));
      expect(ratio, `${label(p)} measured ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("every large-text pair and control border reaches 3", () => {
    for (const p of PAIRS.filter((x) => x.min === 3)) {
      const ratio = contrast(resolve(p.fg), resolve(p.bg));
      expect(ratio, `${label(p)} measured ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("action on blush is declared only for large text", () => {
    const onBlush = PAIRS.filter((p) => p.bg === "blush" && p.fg === "action");
    expect(onBlush).toHaveLength(1);
    expect(onBlush[0].min).toBe(3);
    expect(onBlush[0].largeText).toBe(true);
    expect(contrast(COLORS.action, COLORS.blush)).toBeLessThan(4.5);
  });

  it("actionHover with white reaches 5.29", () => {
    expect(contrast(COLORS.white, COLORS.actionHover)).toBeGreaterThanOrEqual(5.29);
  });
});

describe("palette guard helper", () => {
  it("findHex finds short and long hex and ignores url fragments", () => {
    expect(findHex("a #fff b #aabbcc c #aabbccdd d #abcd")).toEqual(["#fff", "#aabbcc", "#aabbccdd", "#abcd"]);
    expect(findHex('<a href="#main">x</a> page#abc &#169; #gradient')).toEqual([]);
  });

  it("findOldValues is case-insensitive", () => {
    expect(findOldValues("color: #937DAD; x: #FFFFFF")).toEqual(["#937dad"]);
    expect(findOldValues("#cc0f84")).toEqual([]);
  });

  it("findOldClasses matches whole class tokens", () => {
    expect(findOldClasses('className="text-primary bg-accent/10"')).toEqual(["text-primary", "bg-accent"]);
    expect(findOldClasses('className="text-primary-foreground text-accent-hover"')).toEqual([]);
    expect(findOldClasses('className="input w-full"')).toEqual(["input"]);
    expect(findOldClasses('className="diag-input"')).toEqual([]);
    expect(findOldClasses('className="btn btn-accent"')).toEqual(["btn-accent"]);
    expect(findOldClasses('className="text-action bg-plum"')).toEqual([]);
    expect(findOldClasses('className="accent-accent"')).toEqual(["accent-accent"]);
    expect(findOldClasses('className="accent-action"')).toEqual([]);
  });
});
