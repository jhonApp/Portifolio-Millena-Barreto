import { beforeEach, describe, expect, it, vi } from "vitest";

const stop = vi.fn();
const animate = vi.fn((_from: number, _to: number, _options: { onUpdate: (value: number) => void }) => ({ stop }));
vi.mock("framer-motion", () => ({ animate: (...args: Parameters<typeof animate>) => animate(...args) }));

import { SCROLL_TO_TOP_SECONDS, scrollToTop } from "@/lib/diagnostico/scroll-to-top";

beforeEach(() => {
  animate.mockClear();
  stop.mockClear();
});

function target(scrollY: number) {
  const calls: Array<[number, number]> = [];
  return { scrollY, scrollTo: (x: number, y: number) => calls.push([x, y]), calls };
}

describe("scrollToTop", () => {
  it("moves a scrolled page to the top with an ease-in-out of about half a second", () => {
    const page = target(246);
    scrollToTop(page, false);
    expect(animate).toHaveBeenCalledTimes(1);
    const [from, to, options] = animate.mock.calls[0] as unknown as [number, number, { duration: number; ease: string; onUpdate: (v: number) => void }];
    expect(from).toBe(246);
    expect(to).toBe(0);
    expect(options.duration).toBe(SCROLL_TO_TOP_SECONDS);
    expect(SCROLL_TO_TOP_SECONDS).toBeGreaterThanOrEqual(0.4);
    expect(SCROLL_TO_TOP_SECONDS).toBeLessThanOrEqual(0.5);
    expect(options.ease).toBe("easeInOut");
    // Every frame of the movement scrolls the window; nothing jumps before the first frame.
    expect(page.calls).toEqual([]);
    options.onUpdate(120.5);
    options.onUpdate(0);
    expect(page.calls).toEqual([[0, 120.5], [0, 0]]);
  });

  it("goes to the top at once, with no animation, when the person asked for reduced motion", () => {
    const page = target(1300);
    scrollToTop(page, true);
    expect(animate).not.toHaveBeenCalled();
    expect(page.calls).toEqual([[0, 0]]);
  });

  it("does not animate a page that is already at the top", () => {
    const page = target(0);
    scrollToTop(page, false);
    expect(animate).not.toHaveBeenCalled();
    expect(page.calls).toEqual([[0, 0]]);
  });

  it("returns a function that stops the movement, and a harmless one when there was none", () => {
    const stopMoving = scrollToTop(target(500), false);
    stopMoving();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(() => scrollToTop(target(500), true)()).not.toThrow();
  });
});
