import type { ReactNode } from "react";

/** Height of the bar: 16 px of padding above and below the 48 px buttons (`btn` is `h-12`) plus the 1 px top border. */
export const NAV_BAR_HEIGHT_PX = 81;

/**
 * Space the page content leaves free at the bottom so the last alternative can be scrolled above
 * the bar: the bar height plus 16 px. Tailwind needs the literal class string.
 */
export const NAV_BAR_CLEARANCE_CLASS = "pb-[97px]";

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
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-[688px] items-center justify-between gap-4 px-6 py-4">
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
    </div>
  );
}
