# Research: sticky quiz navigation bar

Date: 2026-12-14 · Commit: 5320ccf · Codebase state: complete (no Foundation features in this initiative) · Used by RF-01 and RF-02 of `docs/prd/PRD-Sticky-Quiz-Navigation.md`.

## Layer 1: baseline

- Runtime and framework: Next.js 14 App Router, React 18, TypeScript, Tailwind. `package.json` scripts: `typecheck`, `lint`, `test`, `gates`.
- Questionnaire screen: one client component, `components/Diagnostico/Questionnaire.tsx`. Page shell: `app/diagnostico-estilo/layout.tsx` (`<main className="container mx-auto flex-1 px-6 py-8">`, then privacy link and `Footer`). The component root is `<section className="mx-auto max-w-[640px] py-4 xl:py-10">`.
- Buttons today: "Anterior" (plain `<button>` with `btn border border-neutral-300 ...`) and the forward button, at the end of the section in `<div className="mt-6 flex items-center justify-between gap-4">`. Version 2 uses `components/Diagnostico/ForwardButton.tsx` (grid cell trick, fixed width, `data-saving`); version 1 uses a plain `btn btn-accent` button. `feedbackOn = version >= 2` chooses between them.
- Messages above the buttons: `<div className="mt-4 min-h-[48px]" aria-live="polite">` with "Tentando de novo…", "Sem conexão…" plus "Tentar novamente", and the rejection message.
- Sizes: `.btn` is `h-12 py-3 px-5 rounded-lg` (`app/globals.css`), so the buttons are 48 px tall.
- Validation, API, database: not touched by this initiative.
- Tests: Vitest, `vmThreads` pool only (`vitest.config.mts`), unit tests in `tests/unit/diagnostico/<name>.test.ts`. View tests render a component with `renderToStaticMarkup` and match the markup: `forward-button-view.test.ts`, `chapter-screen-view.test.ts`, `duel-step-view.test.ts`, `questionnaire-two-choice-view.test.ts`. The behavior rules live in `lib/diagnostico/questionnaire-state.ts` (`canAdvance`, `showsSavingFeedback`, `chapterToShow`, `usesTransitionLine`) with tests in `questionnaire-state.test.ts`.
- Browser checks: the `verify-feature` skill follows a "Verification script" from the spec in a real browser. Questionnaire version 1 is made live with `makeVersionOneLive` in `tests/integration/diagnostico/helpers.ts` (restores version 2).

## Layer 2: patterns

- Fixed bar already used: `components/Diagnostico/ResultView.tsx` line 218, `fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-4 xl:static ...`, with a comment that it sits outside the animated article because a transformed ancestor turns `fixed` into "relative to the ancestor". The same applies here: the question block is a framer-motion `motion.div` (`transform`), so the bar must not be inside it. In `Questionnaire.tsx` the buttons are already siblings of the `motion.div`.
- Screens inside the component: a handoff view (`handoff.view !== "idle"`, returns early), the chapter screen (`openChapter`), the 500 ms transition line (`transitioning`) and the question. The buttons render today in the question and in the transition-line branches, not in the chapter or handoff branches.
- Focus: after a navigation the heading gets focus (`headingRef.current?.focus()` in an effect, `navigated` ref skips the first render).
- Design tokens only: Bebas Neue and Inter, existing Tailwind theme (`border-neutral-200`, `bg-white`, `accent`). No new font or color (CLAUDE.md).
- No viewport export exists: `app/layout.jsx` exports only `metadata`; no file under `app/` sets a viewport, so `env(safe-area-inset-bottom)` is 0 in iOS Safari until the page sets `viewport-fit=cover` (inferred from the Next.js default viewport, not observed in a browser).
- Accessibility: `LookProgress.tsx` uses `aria-label="Progresso do questionário"`; the question title has `tabIndex={-1}` and `outline-none`; cards use `focus-within:ring-2 focus-within:ring-accent`.
- Language: UI text in Portuguese, code and docs in English.
