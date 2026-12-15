import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { visiblePhotos } from "@/components/Diagnostico/ResultGalleryRow";
import ResultView from "@/components/Diagnostico/ResultView";
import { STYLES, STYLE_LABELS } from "@/lib/diagnostico/constants";
import {
  EMPTY_RESULT_GALLERY,
  resultPhotoPath,
  type ResultGallery,
  type ResultGalleryPlace,
} from "@/lib/diagnostico/result-gallery-types";
import type { DiagnosisContent } from "@/lib/diagnostico/schemas/diagnosis-content";
import { resultImagesFor, type ResultImages } from "@/lib/diagnostico/style-images";

const TOKEN = "T".repeat(43);

const content: DiagnosisContent = {
  contentVersionId: "v1",
  customer: { firstName: "Maria", deliveryPreference: "both" },
  predominant: { style: "romantico", label: "Romântico", percent: 40 },
  secondary: { style: "dramatico", label: "Dramático", percent: 27 },
  percentages: { esportivo_natural: 7, tradicional: 7, elegante: 7, romantico: 40, criativo: 12, dramatico: 27 },
  blocks: [
    {
      id: "result",
      title: "Seu resultado",
      paragraphs: ["Maria, o seu estilo predominante é o Romântico.", "O seu segundo estilo é o Dramático.", "Os dois se encontram."],
    },
    { id: "pieces", title: "Peças que combinam com você", intro: "Intro das peças.", items: ["a", "b", "c", "d"] },
    { id: "accessories", title: "Acessórios e complementos", intro: "Intro dos acessórios.", items: ["e", "f", "g"] },
    { id: "guidance", title: "Uma orientação especial", paragraphs: ["Maria, uma orientação."] },
  ],
};

const FULL: Record<ResultGalleryPlace, number> = {
  "predominant-looks": 6,
  "secondary-looks": 4,
  "predominant-accessories": 6,
  "predominant-pieces-looks": 3,
  "secondary-accessories": 3,
  "inspiration-looks": 4,
};

function galleryOf(counts: Partial<Record<ResultGalleryPlace, number>> = {}): ResultGallery {
  const gallery: ResultGallery = { ...EMPTY_RESULT_GALLERY };
  for (const place of Object.keys(gallery) as ResultGalleryPlace[]) {
    const count = counts[place] ?? FULL[place];
    gallery[place] = Array.from({ length: count }, (_, i) => ({
      place,
      position: i + 1,
      src: resultPhotoPath(TOKEN, place, i + 1),
      width: 640,
      height: 960,
      ...(place === "inspiration-looks" ? { style: i < 2 ? ("criativo" as const) : ("elegante" as const) } : {}),
    }));
  }
  return gallery;
}

const noImages: ResultImages = { predominant: null, secondary: null, pieces: null, accessories: null };

const render = (gallery?: ResultGallery, images: ResultImages = resultImagesFor("romantico", "dramatico")) =>
  renderToStaticMarkup(createElement(ResultView, { token: TOKEN, content, hasPdf: true, images, gallery }));

const imgTags = (html: string) => html.match(/<img[^>]*>/g) ?? [];
const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const galleryTags = (html: string) => imgTags(html).filter((tag) => (attr(tag, "src") ?? "").includes("/result/gallery/"));
const indexOf = (html: string, text: string) => {
  const at = html.indexOf(text);
  expect(at, text).toBeGreaterThan(-1);
  return at;
};

const placeTags = (html: string, place: string) =>
  galleryTags(html).filter((tag) => (attr(tag, "src") ?? "").includes(`/${place}/`));
const SLOT_ALT = "Look de referência do estilo Dramático, o seu segundo estilo";

describe("the gallery rows of the result screen", () => {
  it("shows the 6 predominant looks as 2 rows of 3, each with its alternative text, after the predominant text", () => {
    const html = render(galleryOf());
    const tags = placeTags(html, "predominant-looks");
    expect(tags).toHaveLength(6);
    tags.forEach((tag, i) => expect(attr(tag, "alt")).toBe(`Look de referência do estilo Romântico (${i + 1} de 6)`));
    const first = html.indexOf("/predominant-looks/1");
    expect(first).toBeGreaterThan(indexOf(html, "Maria, o seu estilo predominante é o Romântico."));
    expect(html.indexOf("/predominant-looks/6")).toBeLessThan(indexOf(html, "O seu segundo estilo é o Dramático."));
    // 2 rows of 3: the markup of the place holds two flex rows.
    const block = html.slice(first - 400, html.indexOf("/predominant-looks/6") + 200);
    expect((block.match(/flex items-start justify-center gap-2/g) ?? []).length).toBe(2);
  });

  it("shows the 4 secondary looks as 2 rows of 2 after the second style text and not the thumbnail", () => {
    const html = render(galleryOf());
    const tags = placeTags(html, "secondary-looks");
    expect(tags).toHaveLength(4);
    expect(attr(tags[0], "alt")).toBe("Look de referência do estilo Dramático, o seu segundo estilo (1 de 4)");
    expect(html.indexOf("/secondary-looks/1")).toBeGreaterThan(indexOf(html, "O seu segundo estilo é o Dramático."));
    expect(html.indexOf("/secondary-looks/4")).toBeLessThan(indexOf(html, "Os dois se encontram."));
    expect(imgTags(html).some((tag) => attr(tag, "alt") === SLOT_ALT)).toBe(false);
  });

  it("keeps the thumbnail when there are no secondary looks", () => {
    const html = render(galleryOf({ "secondary-looks": 0 }));
    expect(imgTags(html).some((tag) => attr(tag, "alt") === SLOT_ALT)).toBe(true);
  });

  it("shows a row of 3 pieces looks after the pieces list in place of the slot", () => {
    const slot = { src: "/assets/diagnostic/romantico-pecas.jpg", width: 800, height: 1000 };
    const images = { ...resultImagesFor("romantico", "dramatico"), pieces: slot };
    const html = render(galleryOf(), images);
    const tags = placeTags(html, "predominant-pieces-looks");
    expect(tags).toHaveLength(3);
    expect(attr(tags[0], "alt")).toBe("Look com as peças do estilo Romântico (1 de 3)");
    expect(html).not.toContain("romantico-pecas.jpg");
    expect(html.indexOf("/predominant-pieces-looks/1")).toBeGreaterThan(indexOf(html, ">d<"));
    expect(html.indexOf("/predominant-pieces-looks/3")).toBeLessThan(indexOf(html, "Acessórios e complementos"));
    // Without pieces looks the slot image comes back.
    expect(render(galleryOf({ "predominant-pieces-looks": 0 }), images)).toContain("romantico-pecas.jpg");
  });

  it("shows 2 rows of 3 accessories in the accessories section in place of the slot", () => {
    const slot = { src: "/assets/diagnostic/romantico-acessorios.jpg", width: 800, height: 1000 };
    const images = { ...resultImagesFor("romantico", "dramatico"), accessories: slot };
    const html = render(galleryOf(), images);
    const tags = placeTags(html, "predominant-accessories");
    expect(tags).toHaveLength(6);
    expect(attr(tags[5], "alt")).toBe("Acessório de referência do estilo Romântico (6 de 6)");
    expect(html).not.toContain("romantico-acessorios.jpg");
    expect(html.indexOf("/predominant-accessories/1")).toBeGreaterThan(indexOf(html, "Intro dos acessórios."));
    expect(html.indexOf("/predominant-accessories/6")).toBeLessThan(indexOf(html, "Uma orientação especial"));
    expect(render(galleryOf({ "predominant-accessories": 0 }), images)).toContain("romantico-acessorios.jpg");
  });

  it("shows a row of 3 second style accessories after the combination paragraph", () => {
    const html = render(galleryOf());
    const tags = placeTags(html, "secondary-accessories");
    expect(tags).toHaveLength(3);
    expect(attr(tags[0], "alt")).toBe("Acessório de referência do estilo Dramático, o seu segundo estilo (1 de 3)");
    expect(html.indexOf("/secondary-accessories/1")).toBeGreaterThan(indexOf(html, "Os dois se encontram."));
    expect(html.indexOf("/secondary-accessories/3")).toBeLessThan(indexOf(html, "Peças que combinam com você"));
  });

  it("puts the inspiration block after the guidance and before the e-mail notice", () => {
    const html = render(galleryOf());
    expect(indexOf(html, "Para se inspirar também")).toBeGreaterThan(indexOf(html, "Maria, uma orientação."));
    expect(indexOf(html, "Para se inspirar também")).toBeLessThan(indexOf(html, "Enviamos o seu diagnóstico"));
    expect(placeTags(html, "inspiration-looks")).toHaveLength(4);
  });

  it("each photo is a third of the column minus the gaps in rows of 3 and of 2", () => {
    const html = render(galleryOf());
    const widths = html.match(/w-\[calc\(\(100%-1rem\)\/3\)\]/g) ?? [];
    expect(widths).toHaveLength(6 + 4 + 6 + 3 + 3 + 4);
    expect(html).toContain("gap-2");
    expect(html).not.toMatch(/overflow-x-(scroll|auto)/);
  });

  it("every photo carries its width and height, lazy loading and no priority", () => {
    const tags = galleryTags(render(galleryOf()));
    expect(tags).toHaveLength(26);
    for (const tag of tags) {
      expect(attr(tag, "width")).toBe("640");
      expect(attr(tag, "height")).toBe("960");
      expect(tag).toContain("h-auto");
      expect(tag).toContain("w-full");
      expect(tag).toContain('loading="lazy"');
      expect(tag).not.toContain("object-cover");
      expect(tag).not.toContain("fetchPriority");
    }
  });

  it("a row of 2 uses the same photo width as a row of 3", () => {
    const html = render(galleryOf({ "predominant-looks": 2 }));
    const widths = html.match(/w-\[calc\(\(100%-1rem\)\/3\)\]/g) ?? [];
    expect(widths).toHaveLength(2 + 4 + 6 + 3 + 3 + 4);
    expect(html).toContain("justify-center");
  });

  it("an empty gallery renders the same markup as no gallery for each of the 6 styles", () => {
    for (const predominant of STYLES) {
      const secondary = STYLES.find((style) => style !== predominant)!;
      const images = resultImagesFor(predominant, secondary);
      const variant: DiagnosisContent = {
        ...content,
        predominant: { style: predominant, label: STYLE_LABELS[predominant], percent: 40 },
        secondary: { style: secondary, label: STYLE_LABELS[secondary], percent: 27 },
      };
      const without = renderToStaticMarkup(createElement(ResultView, { token: TOKEN, content: variant, hasPdf: true, images }));
      const empty = renderToStaticMarkup(
        createElement(ResultView, { token: TOKEN, content: variant, hasPdf: true, images, gallery: EMPTY_RESULT_GALLERY }),
      );
      expect(empty).toBe(without);
      expect(without).not.toContain("/result/gallery/");
      expect(without).not.toContain("Para se inspirar também");
    }
    expect(render(undefined, noImages)).toBe(render(EMPTY_RESULT_GALLERY, noImages));
  });

  it("a row whose photos all failed renders nothing", () => {
    const photos = galleryOf()["predominant-looks"];
    expect(visiblePhotos(photos, new Set([1, 2, 3, 4, 5, 6]))).toEqual([]);
    expect(visiblePhotos(photos, new Set([2])).map((photo) => photo.position)).toEqual([1, 3, 4, 5, 6]);
    expect(visiblePhotos(photos, new Set())).toHaveLength(6);
  });

  it("the markup holds no file name, folder or attempt identifier", () => {
    const addresses = galleryTags(render(galleryOf())).map((tag) => attr(tag, "src") ?? "");
    expect(addresses).toHaveLength(26);
    for (const address of addresses) {
      expect(address).toMatch(
        new RegExp(
          `^/api/diagnostico/result/gallery/${TOKEN}/(predominant-looks|secondary-looks|predominant-accessories|predominant-pieces-looks|secondary-accessories|inspiration-looks)/[1-9]$`,
        ),
      );
    }
  });
});
