const { test, expect } = require("@playwright/test");
const { PAGES } = require("./fixtures/pages");

/**
 * Baseline: every page loads clean. Written against the pre-rework site so it
 * proves later phases didn't break anything.
 */

for (const page_ of PAGES) {
  test.describe(`${page_.name} (${page_.path})`, () => {
    test("loads with no console errors and no failed requests", async ({ page }) => {
      const consoleErrors = [];
      const failedRequests = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(String(err)));
      page.on("response", (res) => {
        // Ignore third-party (Google Fonts) — self-hosting lands in phase 6.
        const url = res.url();
        if (!url.startsWith("http://127.0.0.1")) return;
        if (res.status() >= 400) failedRequests.push(`${res.status()} ${url}`);
      });

      await page.goto(page_.path, { waitUntil: "networkidle" });

      expect(consoleErrors, "console errors").toEqual([]);
      expect(failedRequests, "failed same-origin requests").toEqual([]);
    });

    test("has a title, one h1, a main landmark and a skip link", async ({ page }) => {
      await page.goto(page_.path);

      await expect(page).toHaveTitle(/Live Lavish/);
      await expect(page.locator("main#main")).toHaveCount(1);

      /* Pages with alternate states (not-found panels, no-JS notices) carry
         more than one h1 in the markup, but exactly one may ever be on
         screen — that is the rule worth enforcing. */
      const visibleH1s = await page.locator("h1").evaluateAll(
        (els) => els.filter((el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed").length
      );
      expect(visibleH1s, "visible <h1> elements").toBe(1);
      await expect(page.locator("a.skip-link")).toHaveAttribute("href", "#main");
      await expect(page.locator("html")).toHaveAttribute("lang", "en-AU");
    });

    test("every image resolves and renders", async ({ page }) => {
      await page.goto(page_.path, { waitUntil: "networkidle" });

      // Lazy images below the fold need a scroll before they request.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForLoadState("networkidle");

      const broken = await page.evaluate(() =>
        Array.from(document.images)
          .filter((img) => img.complete && img.naturalWidth === 0)
          .map((img) => img.getAttribute("src"))
      );

      expect(broken, "images that failed to load").toEqual([]);
    });
  });
}
