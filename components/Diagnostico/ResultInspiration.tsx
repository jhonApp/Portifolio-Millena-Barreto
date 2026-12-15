"use client";

import { useState } from "react";
import { STYLE_LABELS, type Style } from "@/lib/diagnostico/constants";
import type { ResultGalleryPhoto } from "@/lib/diagnostico/result-gallery-types";
import { GalleryRows, galleryAltText, visiblePhotos } from "@/components/Diagnostico/ResultGalleryRow";

type Props = {
  photos: ResultGalleryPhoto[];
};

/** Groups the inspiration photos by style, in the order the styles first appear. A photo without a style is dropped. */
export function groupByStyle(photos: ResultGalleryPhoto[]): { style: Style; photos: ResultGalleryPhoto[] }[] {
  const groups: { style: Style; photos: ResultGalleryPhoto[] }[] = [];
  for (const photo of photos) {
    if (!photo.style) continue;
    const group = groups.find((entry) => entry.style === photo.style);
    if (group) group.photos.push(photo);
    else groups.push({ style: photo.style, photos: [photo] });
  }
  return groups;
}

/** The closing inspiration block: a title and, for each style, its name over a row of looks. */
export default function ResultInspiration({ photos }: Props) {
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const groups = groupByStyle(photos)
    .map((group) => ({ ...group, photos: visiblePhotos(group.photos, failed) }))
    .filter((group) => group.photos.length > 0);
  if (groups.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-primary text-[28px] text-primary">Para se inspirar também</h2>
      {groups.map((group) => {
        const name = STYLE_LABELS[group.style];
        return (
          <div key={group.style} className="mt-5">
            <p className="text-center text-xs font-semibold uppercase tracking-[3px] text-accent">{name}</p>
            <GalleryRows
              photos={group.photos}
              perRow={2}
              className="mt-3"
              altFor={(index) => galleryAltText("inspiration-looks", name, index + 1, group.photos.length)}
              onFail={(position) => setFailed((current) => new Set(current).add(position))}
            />
          </div>
        );
      })}
    </section>
  );
}
