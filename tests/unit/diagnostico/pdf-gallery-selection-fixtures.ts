import type { Style } from "@/lib/diagnostico/constants";
import type { GalleryImage } from "@/lib/diagnostico/pdf-gallery-manifest";

// Fixtures of the selection tests. Entries are frozen to prove the selection never mutates its input.

export function makeImages(style: Style, kind: "look" | "accessory", type: string | null, count: number): GalleryImage[] {
  const out: GalleryImage[] = [];
  for (let n = 1; n <= count; n++) {
    const file =
      kind === "look"
        ? `${style}/looks/${style}-${n}.jpg`
        : `${style}/accessories/${style}-acessorio-${type}-${n}.jpg`;
    out.push(Object.freeze({ style, kind, type, file, width: 640, height: 960 }) as GalleryImage);
  }
  return out;
}

export function makeAttemptId(n: number): string {
  return "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
}

function freeze(list: GalleryImage[]): readonly GalleryImage[] {
  return Object.freeze(list);
}

export const smallManifest = freeze([
  ...makeImages("esportivo_natural", "look", null, 4),
  ...makeImages("esportivo_natural", "accessory", "bolsa", 2),
  ...makeImages("esportivo_natural", "accessory", "colar", 2),
  ...makeImages("tradicional", "look", null, 3),
  ...makeImages("romantico", "look", null, 1),
]);

export const realInventory = freeze([
  ...makeImages("esportivo_natural", "look", null, 10),
  ...makeImages("esportivo_natural", "accessory", "bolsa", 3),
  ...makeImages("esportivo_natural", "accessory", "colar", 3),
  ...makeImages("esportivo_natural", "accessory", "oculos", 3),
  ...makeImages("esportivo_natural", "accessory", "relogio", 3),
  ...makeImages("esportivo_natural", "accessory", "mochila", 2),
  ...makeImages("esportivo_natural", "accessory", "bandana", 2),
  ...makeImages("tradicional", "look", null, 10),
  ...makeImages("tradicional", "accessory", "bolsa", 7),
  ...makeImages("tradicional", "accessory", "colar", 5),
  ...makeImages("tradicional", "accessory", "oculos", 4),
  ...makeImages("tradicional", "accessory", "relogio", 3),
  ...makeImages("tradicional", "accessory", "sharpe", 1),
  ...makeImages("romantico", "look", null, 10),
  ...makeImages("romantico", "accessory", "oculos", 7),
  ...makeImages("criativo", "look", null, 12),
]);

export const romanticoFive = freeze([
  ...makeImages("romantico", "look", null, 9),
  ...makeImages("romantico", "accessory", "oculos", 5),
  ...makeImages("tradicional", "look", null, 10),
]);

/** All six styles, so the inspiration looks have styles to draw from. */
export const fullInventory = freeze([
  ...realInventory,
  ...makeImages("elegante", "look", null, 9),
  ...makeImages("elegante", "accessory", "outro", 9),
  ...makeImages("dramatico", "look", null, 12),
  ...makeImages("dramatico", "accessory", "outro", 10),
  ...makeImages("criativo", "accessory", "bolsa", 4),
  ...makeImages("criativo", "accessory", "colar", 3),
  ...makeImages("romantico", "accessory", "bolsa", 2),
]);
