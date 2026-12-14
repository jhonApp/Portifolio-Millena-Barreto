import { useEffect, type ReactNode } from "react";

/** Height of the bar: 16 px of padding above and below the 48 px buttons (`btn` is `h-12`) plus the 1 px top border. */
export const NAV_BAR_HEIGHT_PX = 81;

/**
 * Space the page content leaves free at the bottom so the last alternative can be scrolled above
 * the bar: the bar height plus 16 px, plus the bottom safe area of the device (home indicator).
 * Tailwind needs the literal class string, so a test keeps the number in step with the height.
 */
export const NAV_BAR_CLEARANCE_CLASS = "pb-[calc(97px+env(safe-area-inset-bottom))]";

/** The same space as a scroll margin, so a focused card or the title scrolls clear of the bar. */
export const NAV_BAR_SCROLL_MARGIN_CLASS = "scroll-mb-[calc(97px+env(safe-area-inset-bottom))]";

/**
 * The site footer comes after the questionnaire, in the layout, so the free space of the questionnaire
 * alone leaves the end of the footer under the bar. This adds the same space below the footer and
 * returns the function that takes it away again. It takes the element as a parameter so a test can
 * pass a fake.
 */
export function reserveClearanceBelowPage(body: { classList: Pick<DOMTokenList, "add" | "remove"> }): () => void {
  body.classList.add(NAV_BAR_CLEARANCE_CLASS);
  return () => body.classList.remove(NAV_BAR_CLEARANCE_CLASS);
}

/**
 * The "Anterior" and forward buttons of the questionnaire, fixed to the bottom of the screen on every
 * width. It must stay outside the animated question block: a transformed ancestor would turn
 * "fixed" into "relative to the ancestor" (same reason as the bar of ResultView).
 */
export default function QuestionnaireNavBar({
  showBack,
  onBack,
  children,
}: {
  showBack: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  // The space below the footer exists only while the bar is on screen.
  useEffect(() => reserveClearanceBelowPage(document.body), []);

  return (
    <nav
      aria-label="Navegação do questionário"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white"
    >
      <div className="mx-auto flex max-w-[688px] items-center justify-between gap-4 px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {showBack ? (
          <button
            type="button"
            onClick={onBack}
            className="btn border border-neutral-300 text-sm font-semibold uppercase tracking-wider text-primary disabled:opacity-50"
          >
            Anterior
          </button>
        ) : (
          <span />
        )}
        {children}
      </div>
    </nav>
  );
}
