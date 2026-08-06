const { test, expect } = require("@playwright/test");

/**
 * GitHub Pages serves this repo at /Live-Lavish/, not at the domain root.
 * These run against a copy staged under that subpath to prove nothing
 * depends on being at /.
 */
const BASE = "http://127.0.0.1:4199/Live-Lavish";

test("every page loads clean under a subpath", async ({ page }) => {
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

  for (const p of ["/index.html", "/fleet.html", "/vehicle.html?id=range-rover-sport",
                   "/booking.html", "/contact.html", "/corporate.html", "/about.html",
                   "/confirmation.html"]) {
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState("networkidle");
  }

  expect(problems, "errors or 404s under the subpath").toEqual([]);
});

test("CSS, fonts and data all resolve", async ({ page }) => {
  await page.goto(BASE + "/fleet.html", { waitUntil: "networkidle" });

  // Stylesheet applied?
  await expect(page.locator("footer.footer")).toHaveCSS("background-color", "rgb(24, 24, 24)");
  // Self-hosted font actually loaded, not a fallback?
  const fontLoaded = await page.evaluate(() => document.fonts.check('500 16px Inter'));
  expect(fontLoaded).toBe(true);
  // Data layer up and rendering?
  await expect(page.locator("[data-fleet-list] [data-vehicle]")).toHaveCount(6);
});

test("the booking journey completes under a subpath", async ({ page }) => {
  await page.goto(BASE + "/fleet.html", { waitUntil: "networkidle" });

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

  // Fleet row -> vehicle page
  await page.locator("[data-fleet-list] [data-vehicle]").first()
    .getByRole("link", { name: "View Vehicle" }).click();
  await expect(page).toHaveURL(/\/Live-Lavish\/vehicle\.html\?id=/);

  // Vehicle -> booking, carrying dates
  await page.goto(`${BASE}/vehicle.html?id=mercedes-c-class&pickup=${start}&return=${end}`);
  await page.locator("[data-out-cta]").click();
  await expect(page).toHaveURL(/\/Live-Lavish\/booking\.html\?/);

  // Booking -> confirmation
  await page.locator("#b-name").fill("Alex Fraser");
  await page.locator("#b-email").fill("alex@example.com");
  await page.locator("#b-phone").fill("+61 400 000 000");
  await page.getByRole("button", { name: "Request booking" }).click();

  await expect(page).toHaveURL(/\/Live-Lavish\/confirmation\.html\?ref=LL-/);
  await expect(page.locator("[data-confirm-body]")).toContainText("Mercedes-Benz C-Class");
});
