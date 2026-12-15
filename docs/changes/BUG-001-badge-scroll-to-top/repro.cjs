// BUG-001 repro: the chapter badge opens above the visible area when the customer taps "Próxima" at the bottom of
// a long question. Needs the dev server and the local Supabase running.
//
//   node docs/changes/BUG-001-badge-scroll-to-top/repro.cjs <baseUrl> [height=844] [--reduced]
//
// It registers one throwaway customer (the registration route allows 10 per hour per address), answers the
// quiz until the first chapter badge (question 5), taps "Próxima" with the page scrolled to its end and checks,
// after the animation time, that the page is at the top and the badge is on screen.
// Exit code: 0 = PASS, 1 = FAIL (the bug), 2 = the precondition was not met (the page was not scrolled).
// PLAYWRIGHT_MODULE can point at a playwright install (default: the global @playwright/cli).
const { createRequire } = require("module");
const path = process.env.PLAYWRIGHT_MODULE || process.env.APPDATA + "/npm/node_modules/@playwright/cli/package.json";
const { chromium } = createRequire(path)("playwright");
const crypto = require("crypto");

const [base, heightArg, flag] = process.argv.slice(2);
const height = Number(heightArg && !heightArg.startsWith("--") ? heightArg : 844);
const reduced = [heightArg, flag].includes("--reduced");
const exe = process.env.PLAYWRIGHT_CHROMIUM || process.env.USERPROFILE + "/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe";
const BAR = 'nav[aria-label="Navegação do questionário"]';
// The scroll lasts about 450 ms; a normal run is judged after 1 s, a reduced-motion run after 250 ms.
const SETTLE_MS = reduced ? 250 : 1000;

const waitForward = (page) =>
  page.waitForFunction(() => {
    const buttons = document.querySelector('nav[aria-label="Navegação do questionário"]')?.querySelectorAll("button");
    return buttons && buttons.length && !buttons[buttons.length - 1].disabled;
  }, null, { timeout: 90000 });

const badge = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('[data-testid="chapter-screen"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { scrollY: Math.round(scrollY), badgeTop: Math.round(r.top), badgeBottom: Math.round(r.bottom), innerHeight };
  });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: exe });
  const ctx = await browser.newContext({ viewport: { width: 360, height }, reducedMotion: reduced ? "reduce" : "no-preference" });
  const registered = await ctx.request.post(`${base}/api/diagnostico/attempts`, {
    data: { fullName: "Maria Teste Silva", email: `badge-${crypto.randomUUID()}@example.com`, whatsapp: "11912345678", deliveryPreference: "both", consent: true, idempotencyKey: crypto.randomUUID() },
  });
  if (registered.status() !== 201) throw new Error("registration answered " + registered.status());
  const page = await ctx.newPage();
  await page.goto(`${base}/diagnostico-estilo/perguntas`, { waitUntil: "networkidle" });

  for (let q = 1; q <= 15; q++) {
    await page.locator("h2[id^=question-]").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(400);
    await page.locator("section label").first().click();
    await waitForward(page);
    await page.evaluate(() => scrollTo(0, 99999));
    await page.waitForTimeout(250);
    const before = await page.evaluate(() => Math.round(scrollY));
    await page.locator(`${BAR} button`).last().click();
    let opened = null;
    for (let i = 0; i < 12 && !opened; i++) { await page.waitForTimeout(50); opened = await badge(page); }
    if (!opened) { await page.waitForTimeout(q === 5 || q === 10 ? 5000 : 1800); continue; }

    await page.waitForTimeout(SETTLE_MS);
    const settled = await badge(page);
    await browser.close();
    const atTop = settled.scrollY === 0;
    const visible = settled.badgeTop >= 0 && settled.badgeBottom <= settled.innerHeight;
    const verdict = before <= 0 ? "PRECONDITION" : atTop && visible ? "PASS" : "FAIL";
    console.log(JSON.stringify({ verdict, question: q, viewportHeight: height, reducedMotion: reduced, scrollYBeforeClick: before, settled }));
    process.exit(verdict === "PASS" ? 0 : verdict === "FAIL" ? 1 : 2);
  }
  await browser.close();
  throw new Error("no chapter badge appeared in 15 questions");
})().catch((error) => { console.error("ERROR", error.message); process.exit(3); });
