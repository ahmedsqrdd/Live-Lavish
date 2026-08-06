const { test, expect } = require("@playwright/test");

/**
 * Runs against the deployed GitHub Pages site, not localhost. Opt-in:
 *   npx playwright test tests/live.spec.js --grep-invert=SKIP
 * Skipped in the normal suite so `npm test` stays offline and fast.
 */
const LIVE = "https://ahmedsqrdd.github.io/Live-Lavish";

test.describe("deployed site", () => {
  test.skip(!process.env.LIVE_CHECK, "set LIVE_CHECK=1 to run against production");

  test("every page loads with no errors or 404s", async ({ page }) => {
    const problems = [];
    page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(String(e)));
    page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

    for (const p of ["/index.html", "/fleet.html", "/vehicle.html?id=range-rover-sport",
                     "/booking.html", "/contact.html", "/corporate.html", "/about.html"]) {
      await page.goto(LIVE + p, { waitUntil: "networkidle" });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForLoadState("networkidle");
    }
    expect(problems, "errors on the live site").toEqual([]);
  });

  test("the data layer, styling and fonts are all live", async ({ page }) => {
    await page.goto(LIVE + "/fleet.html", { waitUntil: "networkidle" });

    await expect(page.locator("[data-fleet-list] [data-vehicle]")).toHaveCount(6);
    await expect(page.locator("footer.footer")).toHaveCSS("background-color", "rgb(24, 24, 24)");
    expect(await page.evaluate(() => document.fonts.check('500 16px Inter'))).toBe(true);
  });

  test("filtering works in production", async ({ page }) => {
    await page.goto(LIVE + "/fleet.html", { waitUntil: "networkidle" });
    await page.locator('.chip[data-group="brand"][data-value="mercedes"]').click();
    await expect(page.locator("[data-fleet-list] [data-vehicle]")).toHaveCount(2);
    expect(new URL(page.url()).searchParams.get("brand")).toBe("mercedes");
  });

  test("the booking journey completes in production", async ({ page }) => {
    await page.goto(LIVE + "/vehicle.html?id=mercedes-c-class", { waitUntil: "networkidle" });

    const { start, end } = await page.evaluate(() => {
      const v = LL.fleet.byId("mercedes-c-class");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 200; i++) {
        const e = LL.util.addDays(d, 4);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear window");
    });

    await page.goto(`${LIVE}/vehicle.html?id=mercedes-c-class&pickup=${start}&return=${end}`);
    await expect(page.locator("[data-out-total]")).toHaveText("$1,156");
    await page.locator("[data-out-cta]").click();

    await expect(page).toHaveURL(/booking\.html\?/);
    await page.locator("#b-name").fill("Alex Fraser");
    await page.locator("#b-email").fill("alex@example.com");
    await page.locator("#b-phone").fill("+61 400 000 000");
    await page.getByRole("button", { name: "Request booking" }).click();

    // localStorage genuinely persists over HTTPS, unlike file://
    await expect(page).toHaveURL(/confirmation\.html\?ref=LL-/);
    await expect(page.locator("[data-confirm-body]")).toContainText("Mercedes-Benz C-Class");
    await expect(page.locator("[data-confirm-body]")).toContainText("Alex Fraser");
  });

  test("validation blocks a bad submit in production", async ({ page }) => {
    await page.goto(LIVE + "/contact.html", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("[data-error-summary]")).toBeVisible();
    await expect(page.locator("#contact-success")).toBeHidden();
  });
});
