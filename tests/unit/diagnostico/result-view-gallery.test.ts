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

function galleryOf(counts: Partial<Record<ResultGalleryPlace, number>>): ResultGallery {
  const gallery: ResultGallery = { ...EMPTY_RESULT_GALLERY };
  for (const place of Object.keys(gallery) as ResultGalleryPlace[]) {
    // The screen still lays out the old three rows (the larger gallery comes with its own feature).
    const count = counts[place] ?? SCREEN_ROWS[place] ?? 0;
    gallery[place] = Array.from({ length: count }, (_, i) => ({
      place,
      position: i + 1,
      src: resultPhotoPath(TOKEN, place, i + 1),
      width: 640,
      height: 960,
    }));
  }
  return gallery;
}

// What the screen shows today: the places of the larger gallery that have no row yet are empty.
const SCREEN_ROWS: Partial<Record<ResultGalleryPlace, number>> = {
  "predominant-looks": 3,
  "secondary-looks": 2,
  "predominant-accessories": 3,
};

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

describe("the gallery rows of the result screen", () => {
  it("shows a row of 3 looks in the predominant style section, each with its alternative text", () => {
    const html = render(galleryOf({}));
    const tags = galleryTags(html).filter((tag) => (attr(tag, "src") ?? "").includes("/predominant-looks/"));
    expect(tags).toHaveLength(3);
    tags.forEach((tag, i) =>
      expect(attr(tag, "alt")).toBe(`Look de referência do estilo Romântico (${i + 1} de 3)`),
    );
    const section = indexOf(html, "Seu resultado");
    const lastParagraph = indexOf(html, "Os dois se encontram.");
    const next = indexOf(html, "Peças que combinam com você");
    const first = html.indexOf("/predominant-looks/1");
    expect(first).toBeGreaterThan(lastParagraph);
    expect(first).toBeGreaterThan(section);
    expect(first).toBeLessThan(next);
  });

  it("shows the 2 secondary looks after the second style text and not the thumbnail", () => {
    const html = render(galleryOf({}));
    const tags = galleryTags(html).filter((tag) => (attr(tag, "src") ?? "").includes("/secondary-looks/"));
    expect(tags).toHaveLength(2);
    expect(attr(tags[0], "alt")).toBe("Look de referência do estilo Dramático, o seu segundo estilo (1 de 2)");
    expect(html.indexOf("/secondary-looks/1")).toBeGreaterThan(indexOf(html, "O seu segundo estilo é o Dramático."));
    expect(html.indexOf("/secondary-looks/2")).toBeLessThan(indexOf(html, "Os dois se encontram."));
    expect(imgTags(html).some((tag) => attr(tag, "alt") === "Look de referência do estilo Dramático, o seu segundo estilo")).toBe(false);
  });

  it("keeps the thumbnail when there are no secondary looks", () => {
    const html = render(galleryOf({ "secondary-looks": 0 }));
    expect(imgTags(html).some((tag) => attr(tag, "alt") === "Look de referência do estilo Dramático, o seu segundo estilo")).toBe(
      true,
    );
  });

  it("shows a row of 3 accessories in the accessories section in place of the empty slot", () => {
    const slot = { src: "/assets/diagnostic/romantico-acessorios.jpg", width: 800, height: 1000 };
    const html = render(galleryOf({}), { ...resultImagesFor("romantico", "dramatico"), accessories: slot });
    const tags = galleryTags(html).filter((tag) => (attr(tag, "src") ?? "").includes("/predominant-accessories/"));
    expect(tags).toHaveLength(3);
    expect(attr(tags[2], "alt")).toBe("Acessório de referência do estilo Romântico (3 de 3)");
    expect(html).not.toContain("romantico-acessorios.jpg");
    expect(html.indexOf("/predominant-accessories/1")).toBeGreaterThan(indexOf(html, "Intro dos acessórios."));
    expect(html.indexOf("/predominant-accessories/1")).toBeLessThan(indexOf(html, "Uma orientação especial"));
  });

  it("each photo is a third of the column minus the gaps and the row does not overflow", () => {
    const html = render(galleryOf({}));
    expect(html).toContain("w-[calc((100%-1rem)/3)]");
    expect(html).toContain("gap-2");
    expect(html).not.toMatch(/overflow-x-(scroll|auto)/);
  });

  it("every photo carries its width and height and a full-width auto-height class", () => {
    for (const tag of galleryTags(render(galleryOf({})))) {
      expect(attr(tag, "width")).toBe("640");
      expect(attr(tag, "height")).toBe("960");
      expect(tag).toContain("h-auto");
      expect(tag).toContain("w-full");
      expect(tag).toContain('loading="lazy"');
      expect(tag).not.toContain("object-cover");
    }
  });

  it("a row of 2 uses the same photo width as a row of 3", () => {
    const html = render(galleryOf({ "predominant-looks": 2 }));
    const widths = html.match(/w-\[calc\(\(100%-1rem\)\/3\)\]/g) ?? [];
    expect(widths).toHaveLength(2 + 2 + 3);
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
    }
    expect(render(undefined, noImages)).toBe(render(EMPTY_RESULT_GALLERY, noImages));
  });

  it("a row whose photos all failed renders nothing", () => {
    const photos = galleryOf({})["predominant-looks"];
    expect(visiblePhotos(photos, new Set([1, 2, 3]))).toEqual([]);
    expect(visiblePhotos(photos, new Set([2])).map((photo) => photo.position)).toEqual([1, 3]);
    expect(visiblePhotos(photos, new Set())).toHaveLength(3);
  });

  it("the markup holds no file name, folder or attempt identifier", () => {
    const addresses = galleryTags(render(galleryOf({}))).map((tag) => attr(tag, "src") ?? "");
    expect(addresses).toHaveLength(8);
    for (const address of addresses) {
      expect(address).toMatch(
        new RegExp(`^/api/diagnostico/result/gallery/${TOKEN}/(predominant-looks|secondary-looks|predominant-accessories)/[1-3]$`),
      );
    }
  });
});
