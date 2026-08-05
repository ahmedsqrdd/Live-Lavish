const { test, expect } = require("@playwright/test");
const { PAGES } = require("./fixtures/pages");

/**
 * Every internal link must resolve, and any link to vehicle.html must carry
 * an ?id= — without one it lands on the not-found panel.
 */
test("no internal link is broken", async ({ page, request }) => {
  const seen = new Set();
  const broken = [];

  for (const p of PAGES) {
    await page.goto(p.path, { waitUntil: "networkidle" });

    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[href]"))
        .map((a) => a.getAttribute("href"))
        .filter((h) => h && !h.startsWith("#") && !h.startsWith("mailto:") && !h.startsWith("tel:") && !h.startsWith("http"))
    );

    for (const href of hrefs) {
      const path = href.split("#")[0].split("?")[0];
      if (!path || seen.has(path)) continue;
      seen.add(path);

      const res = await request.get("/" + path);
      if (!res.ok()) broken.push(`${p.path} → ${href} (${res.status()})`);
    }
  }

  expect(broken, "links to files that don't exist").toEqual([]);
  expect(seen.size).toBeGreaterThan(5);
});

test("every link to a vehicle page carries an id", async ({ page }) => {
  const bad = [];

  for (const p of PAGES) {
    await page.goto(p.path, { waitUntil: "networkidle" });

    const offenders = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href*="vehicle.html"]'))
        .map((a) => a.getAttribute("href"))
        .filter((h) => !new URLSearchParams(h.split("?")[1] || "").get("id"))
    );

    offenders.forEach((h) => bad.push(`${p.path} → ${h}`));
  }

  expect(bad, "vehicle links with no ?id=").toEqual([]);
});
