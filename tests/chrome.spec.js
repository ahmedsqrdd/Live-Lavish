const { test, expect } = require("@playwright/test");
const { PAGES } = require("./fixtures/pages");

/**
 * The nav, mobile menu-panel and footer are deliberately duplicated across
 * every page rather than JS-injected. That is a maintainability risk, so this
 * spec is the guard: the markup must stay identical, modulo aria-current.
 */

/** Strip the one attribute that is legitimately per-page. */
const normalise = (html) =>
  html
    .replace(/\s*aria-current="page"/g, "")
    .replace(/\s+/g, " ")
    .trim();

const chromeHtml = (page, selector) =>
  page.locator(selector).evaluate((el) => el.outerHTML);

test.describe("chrome parity", () => {
  for (const region of [
    { label: "footer", selector: "footer.footer" },
    { label: "mobile menu panel", selector: "#menu-panel" },
    { label: "nav", selector: "header.nav" }
  ]) {
    test(`${region.label} markup is identical on every page`, async ({ page }) => {
      const seen = [];

      for (const p of PAGES) {
        await page.goto(p.path);
        seen.push({ page: p.path, html: normalise(await chromeHtml(page, region.selector)) });
      }

      const baseline = seen[0];
      for (const entry of seen.slice(1)) {
        expect(entry.html, `${region.label} on ${entry.page} drifted from ${baseline.page}`)
          .toBe(baseline.html);
      }
    });
  }

  test("script tags are identical on every page", async ({ page }) => {
    const seen = [];

    for (const p of PAGES) {
      await page.goto(p.path);
      const scripts = await page.evaluate(() =>
        Array.from(document.querySelectorAll("script[src]")).map((s) => s.getAttribute("src"))
      );
      seen.push({ page: p.path, scripts });
    }

    // Page-specific scripts are allowed; the shared core must be a prefix on all.
    const shared = seen[0].scripts.filter((src) =>
      seen.every((entry) => entry.scripts.includes(src))
    );
    expect(shared.length, "no shared scripts found").toBeGreaterThan(0);

    for (const entry of seen) {
      const order = shared.map((src) => entry.scripts.indexOf(src));
      const sorted = [...order].sort((a, b) => a - b);
      expect(order, `shared script order differs on ${entry.page}`).toEqual(sorted);
    }
  });
});

test.describe("navigation marks the current page", () => {
  for (const p of PAGES.filter((x) => x.nav)) {
    test(`${p.path} marks "${p.nav}"`, async ({ page }) => {
      await page.goto(p.path);
      const current = page.locator('.nav__menu a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(p.nav);
    });
  }
});

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 480, height: 900 } });

  test("opens, closes on Escape, and closes when a link is clicked", async ({ page }) => {
    await page.goto("/index.html");

    const toggle = page.locator(".nav__toggle");
    const panel = page.locator("#menu-panel");

    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(panel).not.toHaveClass(/is-open/);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toHaveClass(/is-open/);
    await expect(page.locator("body")).toHaveClass(/menu-open/);

    await page.keyboard.press("Escape");
    await expect(panel).not.toHaveClass(/is-open/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await panel.getByRole("link", { name: "Fleet", exact: true }).click();
    await expect(page).toHaveURL(/fleet\.html/);
    await expect(page.locator("#menu-panel")).not.toHaveClass(/is-open/);
  });

  test("the desktop nav menu is hidden at mobile widths", async ({ page }) => {
    await page.goto("/index.html");
    await expect(page.locator(".nav__menu")).toBeHidden();
  });
});

test.describe("footer", () => {
  test("stamps the current year", async ({ page }) => {
    await page.goto("/index.html");
    await expect(page.locator("[data-year]")).toHaveText(String(new Date().getFullYear()));
  });
});

test.describe("FAQ accordion", () => {
  test("expands and collapses", async ({ page }) => {
    await page.goto("/index.html");

    const first = page.locator(".faq__q").first();
    await expect(first).toHaveAttribute("aria-expanded", "false");

    await first.click();
    await expect(first).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".faq__item").first()).toHaveClass(/is-open/);

    await first.click();
    await expect(first).toHaveAttribute("aria-expanded", "false");
  });
});
