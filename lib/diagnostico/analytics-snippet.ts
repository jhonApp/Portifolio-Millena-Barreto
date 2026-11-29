import { TESTER_PARAM } from "./tester-param";

/**
 * The inline Google Analytics script of the root layout. The only difference from the plain
 * `gtag('config', id)` is that the page address and the referrer it sends have no `teste`
 * parameter, so the tester secret never reaches Google (RF-01). Client-safe.
 */
export function gaConfigScript(measurementId: string): string {
  return `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            function stripTesterParam(address) {
              try {
                var url = new URL(address);
                url.searchParams.delete(${JSON.stringify(TESTER_PARAM)});
                return url.toString();
              } catch (e) {
                return address;
              }
            }
            gtag('js', new Date());
            gtag('config', ${JSON.stringify(measurementId)}, {
              page_location: stripTesterParam(window.location.href),
              page_referrer: stripTesterParam(document.referrer)
            });
          `;
}
