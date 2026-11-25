import { describe, expect, it } from "vitest";
import { gaConfigScript } from "@/lib/diagnostico/analytics-snippet";

const SECRET = "topsecretvalue1234567890topsecretvalue";

type ConfigCall = [string, string, { page_location: string; page_referrer: string }];

// Runs the real script text against a fake browser and returns the arguments of gtag('config').
function run(href: string, referrer: string): ConfigCall {
  const dataLayer: unknown[] = [];
  const win = { location: { href }, dataLayer };
  const fn = new Function("window", "document", "URL", "dataLayer", gaConfigScript("G-TEST123"));
  // In a browser `window.dataLayer` is also a global, which the script reads by its bare name.
  fn(win, { referrer }, URL, dataLayer);
  const entries = dataLayer.map((entry) => Array.from(entry as ArrayLike<unknown>));
  return entries.find((call) => call[0] === "config") as ConfigCall;
}

describe("gaConfigScript", () => {
  it("the gtag config sends a page_location without the teste parameter", () => {
    const config = run(`https://site.test/diagnostico-estilo?teste=${SECRET}`, "");
    expect(config[2].page_location).toBe("https://site.test/diagnostico-estilo");
    expect(JSON.stringify(config)).not.toContain(SECRET);
  });
  it("the gtag config keeps the other parameters of the address", () => {
    const config = run(`https://site.test/p?a=1&teste=${SECRET}&b=2`, "");
    expect(config[2].page_location).toBe("https://site.test/p?a=1&b=2");
  });
  it("the gtag config sends a page_referrer without the teste parameter", () => {
    const config = run("https://site.test/p", `https://site.test/diagnostico-estilo?teste=${SECRET}`);
    expect(config[2].page_referrer).toBe("https://site.test/diagnostico-estilo");
  });
  it("the gtag config works with no query string and no referrer", () => {
    const config = run("https://site.test/p", "");
    expect(config[2].page_location).toBe("https://site.test/p");
    expect(config[2].page_referrer).toBe("");
  });
  it("the script keeps the measurement id", () => {
    expect(run("https://site.test/", "")[1]).toBe("G-TEST123");
  });
});
