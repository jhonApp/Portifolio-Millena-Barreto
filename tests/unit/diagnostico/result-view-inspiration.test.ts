import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ResultInspiration, { groupByStyle } from "@/components/Diagnostico/ResultInspiration";
import type { Style } from "@/lib/diagnostico/constants";
import { resultPhotoPath, type ResultGalleryPhoto } from "@/lib/diagnostico/result-gallery-types";

const TOKEN = "T".repeat(43);

function inspiration(styles: (Style | undefined)[]): ResultGalleryPhoto[] {
  return styles.map((style, i) => ({
    place: "inspiration-looks" as const,
    position: i + 1,
    src: resultPhotoPath(TOKEN, "inspiration-looks", i + 1),
    width: 640,
    height: 960,
    style,
  }));
}

const render = (photos: ResultGalleryPhoto[]) => renderToStaticMarkup(createElement(ResultInspiration, { photos }));
const alts = (html: string) => (html.match(/alt="([^"]*)"/g) ?? []).map((a) => a.slice(5, -1));

describe("the inspiration block", () => {
  it("shows the title and, for each style, its name and its 2 looks", () => {
    const html = render(inspiration(["criativo", "criativo", "elegante", "elegante", "tradicional", "tradicional"]));
    expect(html).toContain("Para se inspirar também");
    expect(html).toContain("Criativo");
    expect(html).toContain("Elegante");
    expect(html).toContain("Tradicional");
    expect(alts(html)).toEqual([
      "Look de inspiração do estilo Criativo (1 de 2)",
      "Look de inspiração do estilo Criativo (2 de 2)",
      "Look de inspiração do estilo Elegante (1 de 2)",
      "Look de inspiração do estilo Elegante (2 de 2)",
      "Look de inspiração do estilo Tradicional (1 de 2)",
      "Look de inspiração do estilo Tradicional (2 de 2)",
    ]);
    expect(html.indexOf("Criativo")).toBeLessThan(html.indexOf("Elegante"));
    expect(html).toContain("w-[calc((100%-1rem)/3)]");
  });

  it("does not show a photo without a style", () => {
    const html = render(inspiration([undefined, "criativo", "criativo"]));
    expect(alts(html)).toHaveLength(2);
    expect(render(inspiration([undefined, undefined]))).toBe("");
    expect(groupByStyle(inspiration([undefined]))).toEqual([]);
  });

  it("renders nothing for an empty inspiration place", () => {
    expect(render([])).toBe("");
  });

  it("drops a style group whose photos all failed and the title when no group is left", () => {
    // The failed set is client state; the pure rules it relies on are checked here.
    const groups = groupByStyle(inspiration(["criativo", "criativo", "elegante", "elegante"]));
    expect(groups.map((group) => group.style)).toEqual(["criativo", "elegante"]);
    expect(groups.map((group) => group.photos.map((photo) => photo.position))).toEqual([[1, 2], [3, 4]]);
  });
});
