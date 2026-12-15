"use client";

import Image from "next/image";
import { useState } from "react";
import type { ResultGalleryPhoto, ResultGalleryPlace } from "@/lib/diagnostico/result-gallery-types";

type Props = {
  place: ResultGalleryPlace;
  photos: ResultGalleryPhoto[];
  /** Label of the style the photos belong to, for the alternative text. */
  styleName: string;
  /** Photos per row: 3 (default) or 2. Every photo keeps the same width either way. */
  perRow?: 2 | 3;
};

/** The photos of a place that did not fail to load. Pure, so it is tested without a DOM. */
export function visiblePhotos(photos: ResultGalleryPhoto[], failed: ReadonlySet<number>): ResultGalleryPhoto[] {
  return photos.filter((photo) => !failed.has(photo.position));
}

/** Splits photos into rows of `perRow`, in order. The last row may be shorter. */
export function chunkRows<T>(photos: T[], perRow: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < photos.length; start += perRow) rows.push(photos.slice(start, start + perRow));
  return rows;
}

/** Portuguese alternative text of the photo `n` of `total` of a place. Never empty. */
export function galleryAltText(place: ResultGalleryPlace, styleName: string, n: number, total: number): string {
  const count = `${n} de ${total}`;
  switch (place) {
    case "predominant-pieces-looks":
      return `Look com as peças do estilo ${styleName} (${count})`;
    case "predominant-accessories":
      return `Acessório de referência do estilo ${styleName} (${count})`;
    case "secondary-looks":
      return `Look de referência do estilo ${styleName}, o seu segundo estilo (${count})`;
    case "secondary-accessories":
      return `Acessório de referência do estilo ${styleName}, o seu segundo estilo (${count})`;
    case "inspiration-looks":
      return `Look de inspiração do estilo ${styleName} (${count})`;
    default:
      return `Look de referência do estilo ${styleName} (${count})`;
  }
}

type RowsProps = {
  photos: ResultGalleryPhoto[];
  perRow: 2 | 3;
  altFor: (index: number) => string;
  onFail: (position: number) => void;
  className?: string;
};

/** The rows themselves: stateless, shared by the place rows and the inspiration groups. */
export function GalleryRows({ photos, perRow, altFor, onFail, className = "mt-5" }: RowsProps) {
  if (photos.length === 0) return null;
  return (
    <div className={`${className} flex flex-col gap-2`}>
      {chunkRows(photos, perRow).map((row) => (
        <div key={row[0].position} className="flex items-start justify-center gap-2">
          {row.map((photo) => (
            <div key={photo.position} className="w-[calc((100%-1rem)/3)]">
              <Image
                src={photo.src}
                width={photo.width}
                height={photo.height}
                alt={altFor(photos.indexOf(photo))}
                loading="lazy"
                unoptimized
                onError={() => onFail(photo.position)}
                className="h-auto w-full rounded-lg bg-neutral-200"
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * The photos of one place, in rows. Every photo has the width of a third of the column minus the gaps,
 * so a row of 2 or 1 keeps the same size and is centered. A photo that fails to load hides itself and
 * the rest close up.
 */
export default function ResultGalleryRow({ place, photos, styleName, perRow = 3 }: Props) {
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const shown = visiblePhotos(photos, failed);
  return (
    <GalleryRows
      photos={shown}
      perRow={perRow}
      altFor={(index) => galleryAltText(place, styleName, index + 1, shown.length)}
      onFail={(position) => setFailed((current) => new Set(current).add(position))}
    />
  );
}
