"use client";

import Image from "next/image";
import { useState } from "react";
import type { ResultGalleryPhoto, ResultGalleryPlace } from "@/lib/diagnostico/result-gallery-types";

type Props = {
  place: ResultGalleryPlace;
  photos: ResultGalleryPhoto[];
  /** Label of the style the photos belong to, for the alternative text. */
  styleName: string;
};

/** The photos of a row that did not fail to load. Pure, so it is tested without a DOM. */
export function visiblePhotos(photos: ResultGalleryPhoto[], failed: ReadonlySet<number>): ResultGalleryPhoto[] {
  return photos.filter((photo) => !failed.has(photo.position));
}

function altText(place: ResultGalleryPlace, styleName: string, n: number, total: number): string {
  const count = `${n} de ${total}`;
  if (place === "secondary-looks") return `Look de referência do estilo ${styleName}, o seu segundo estilo (${count})`;
  if (place === "predominant-accessories") return `Acessório de referência do estilo ${styleName} (${count})`;
  return `Look de referência do estilo ${styleName} (${count})`;
}

/**
 * One row of gallery photos. Every photo has the width of a third of the column minus the gaps, so a
 * row of 2 or 1 keeps the same size and is centered. A photo that fails to load hides itself.
 */
export default function ResultGalleryRow({ place, photos, styleName }: Props) {
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const shown = visiblePhotos(photos, failed);
  if (shown.length === 0) return null;

  return (
    <div className="mt-5 flex items-start justify-center gap-2">
      {shown.map((photo, index) => (
        <div key={photo.position} className="w-[calc((100%-1rem)/3)]">
          <Image
            src={photo.src}
            width={photo.width}
            height={photo.height}
            alt={altText(place, styleName, index + 1, shown.length)}
            loading="lazy"
            unoptimized
            onError={() => setFailed((current) => new Set(current).add(photo.position))}
            className="h-auto w-full rounded-lg bg-neutral-200"
          />
        </div>
      ))}
    </div>
  );
}
