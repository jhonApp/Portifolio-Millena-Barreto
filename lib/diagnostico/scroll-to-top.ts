import { animate } from "framer-motion";

// Brings the page to the top, used when the chapter badge opens: the screen replaces a long question, the browser
// keeps the old scroll position (clamped to the shorter page) and the badge would sit above the visible area.

/** About half a second, long enough to read as a movement and short enough not to hold the badge back. */
export const SCROLL_TO_TOP_SECONDS = 0.45;

export type ScrollTarget = { scrollY: number; scrollTo: (x: number, y: number) => void };

/**
 * Scrolls the target to the top and returns a function that stops the movement. With reduced motion, or when the
 * page is already at the top, there is no animation: the page is put at the top at once.
 */
export function scrollToTop(target: ScrollTarget, reduceMotion: boolean): () => void {
  const from = target.scrollY;
  if (reduceMotion || from <= 0) {
    target.scrollTo(0, 0);
    return () => {};
  }
  const movement = animate(from, 0, {
    duration: SCROLL_TO_TOP_SECONDS,
    // Slow start, quick middle, slow end: the lever-like movement the owner asked for.
    ease: "easeInOut",
    onUpdate: (value) => target.scrollTo(0, value),
  });
  return () => movement.stop();
}
