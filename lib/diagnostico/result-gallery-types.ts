// The contract between the server (which picks the gallery photos of a result) and the result screen.
// No "server-only" import: the screen is a client component and imports this file.

import type { Style } from "./constants";

// The first three places keep their old order, so an old list of places stays a prefix of the new one.
export const RESULT_GALLERY_PLACES = [
  "predominant-looks",
  "secondary-looks",
  "predominant-accessories",
  "predominant-pieces-looks",
  "secondary-accessories",
  "inspiration-looks",
] as const;

export type ResultGalleryPlace = (typeof RESULT_GALLERY_PLACES)[number];

/** The most photos a place holds. The same numbers as the PDF gallery (GALLERY_COUNTS). */
export const RESULT_GALLERY_LIMITS: Record<ResultGalleryPlace, number> = {
  "predominant-looks": 6,
  "secondary-looks": 4,
  "predominant-accessories": 6,
  "predominant-pieces-looks": 3,
  "secondary-accessories": 3,
  "inspiration-looks": 8,
};

export type ResultGalleryPhoto = {
  place: ResultGalleryPlace;
  /** 1-based position inside the place, counted after unreadable photos were left out. */
  position: number;
  /** The address that serves the photo. It holds the token, the place and the position only. */
  src: string;
  /** Intrinsic size of the file, from the manifest. */
  width: number;
  height: number;
  /** The style of the photo. Set only for the inspiration looks, so the screen can group them by style. */
  style?: Style;
};

export type ResultGallery = Record<ResultGalleryPlace, ResultGalleryPhoto[]>;

export const EMPTY_RESULT_GALLERY: ResultGallery = {
  "predominant-looks": [],
  "secondary-looks": [],
  "predominant-accessories": [],
  "predominant-pieces-looks": [],
  "secondary-accessories": [],
  "inspiration-looks": [],
};

export function isResultGalleryPlace(value: string): value is ResultGalleryPlace {
  return (RESULT_GALLERY_PLACES as readonly string[]).includes(value);
}

/** The address of one photo. The token is already URL-safe (base64url). */
export function resultPhotoPath(token: string, place: ResultGalleryPlace, position: number): string {
  return `/api/diagnostico/result/gallery/${token}/${place}/${position}`;
}
