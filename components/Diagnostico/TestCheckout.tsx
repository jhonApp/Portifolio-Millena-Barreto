"use client";

import { useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PAYMENT_CHECK_INTERVAL_MS, TITLE_PREPARING, shouldOpenResult } from "@/lib/diagnostico/checkout-state";
import { HANDOFF_FILL_MS, HANDOFF_FILL_TO } from "@/lib/diagnostico/loading";
import { EXPIRED_PATH, INCOMPLETE_PATH } from "@/lib/diagnostico/paths";
import { TEST_MODE_ERROR, TEST_MODE_TITLE, remainingTestScreenMs } from "@/lib/diagnostico/test-order-state";
import LoadingLine from "./LoadingLine";

const TEST_URL = "/api/diagnostico/checkout/test";
const CHECK_URL = "/api/diagnostico/payment/check";
const LINK_URL = "/api/diagnostico/result/link";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** The notice of a test attempt: the title and the shared loading line. No hooks, so it can be tested directly. */
export function TestModeNotice({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <div data-testid="test-mode" className="flex flex-col items-center gap-4 text-center" role="status">
      <h2 tabIndex={-1} className="text-[22px] font-semibold text-primary outline-none">
        {TEST_MODE_TITLE}
      </h2>
      <LoadingLine label={TEST_MODE_TITLE} durationMs={HANDOFF_FILL_MS} endAt={HANDOFF_FILL_TO} reduceMotion={reduceMotion} />
    </div>
  );
}

/** The wait after the order is approved: the existing waiting title, then the result. */
export function TestPreparing() {
  return (
    <div className="text-center" role="status">
      <h2 tabIndex={-1} className="text-[22px] font-semibold text-primary outline-none">
        {TITLE_PREPARING}
      </h2>
    </div>
  );
}

type View = "notice" | "preparing" | "error";

export default function TestCheckout() {
  const router = useRouter();
  const reduceMotion = useReducedMotion() ?? false;
  const [view, setView] = useState<View>("notice");
  const started = useRef(false);
  const navigating = useRef(false);

  const approve = useCallback(async () => {
    setView("notice");
    const startedAt = Date.now();
    let response: Response;
    try {
      response = await fetch(TEST_URL, { method: "POST" });
    } catch {
      setView("error");
      return;
    }
    if (response.status === 403) {
      router.replace(EXPIRED_PATH);
      return;
    }
    const body = await response.json().catch(() => null);
    if (response.status === 409 && body?.error?.code === "ANSWERS_INCOMPLETE") {
      router.replace(INCOMPLETE_PATH);
      return;
    }
    if (!response.ok) {
      setView("error");
      return;
    }
    // The notice stays long enough to be read.
    await sleep(remainingTestScreenMs(startedAt, Date.now()));
    setView("preparing");
  }, [router]);

  // The page has no side effect of its own: the order is requested once, on mount.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void approve();
  }, [approve]);

  async function goToResult() {
    if (navigating.current) return;
    navigating.current = true;
    try {
      const response = await fetch(LINK_URL, { method: "POST" });
      if (response.status === 403) {
        router.replace(EXPIRED_PATH);
        return;
      }
      if (response.ok) {
        const { path } = await response.json();
        router.replace(path);
        return;
      }
    } catch {
      // Fall through: the next check tries again.
    }
    navigating.current = false;
  }

  // The generation runs on the server: follow the order until the diagnosis exists.
  const preparing = view === "preparing";
  useEffect(() => {
    if (!preparing) return;
    let active = true;
    async function check() {
      try {
        const response = await fetch(CHECK_URL, { method: "POST" });
        if (!active) return;
        if (response.status === 403) router.replace(EXPIRED_PATH);
        else if (response.ok && shouldOpenResult(await response.json())) void goToResult();
      } catch {
        // Silent: the next tick asks again.
      }
    }
    void check();
    const timer = setInterval(() => void check(), PAYMENT_CHECK_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preparing, router]);

  if (view === "error") {
    return (
      <div role="alert" className="flex flex-col gap-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">
        <h2 tabIndex={-1} className="text-base font-semibold outline-none">
          Algo deu errado
        </h2>
        <p>{TEST_MODE_ERROR}</p>
        <button
          type="button"
          onClick={() => {
            started.current = true;
            void approve();
          }}
          className="btn border border-red-600 text-red-600"
        >
          Tentar novamente
        </button>
      </div>
    );
  }
  if (view === "preparing") return <TestPreparing />;
  return <TestModeNotice reduceMotion={reduceMotion} />;
}
