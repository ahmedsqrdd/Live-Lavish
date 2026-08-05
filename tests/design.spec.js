const { test, expect } = require("@playwright/test");
const { PAGES } = require("./fixtures/pages");

/**
 * Pins the non-negotiable rules of the design system so a future edit
 * can't quietly reintroduce a rounded button, a shadow, or a red fill.
 */

const RED = "rgb(218, 41, 28)";
const VOID = "rgb(0, 0, 0)";
const NIGHT = "rgb(24, 24, 24)";

test.describe("zero radius", () => {
  for (const p of PAGES) {
    test(`${p.path} has no rounded corners except the tag pill`, async ({ page }) => {
      await page.goto(p.path, { waitUntil: "networkidle" });

      const offenders = await page.evaluate(() =>
        Array.from(document.querySelectorAll("*"))
          .filter((el) => {
            const r = getComputedStyle(el).borderRadius;
            if (!r || r === "0px") return false;
            // .tag is the single 9999px element the system allows.
            return !el.classList.contains("tag");
          })
          .map((el) => `${el.tagName}.${el.className} → ${getComputedStyle(el).borderRadius}`)
      );

      expect(offenders, "elements with a non-zero border-radius").toEqual([]);
    });
  }
});

test.describe("no elevation", () => {
  for (const p of PAGES) {
    test(`${p.path} paints no box-shadow`, async ({ page }) => {
      await page.goto(p.path, { waitUntil: "networkidle" });

      const shadows = await page.evaluate(() =>
        Array.from(document.querySelectorAll("*"))
          .filter((el) => {
            const s = getComputedStyle(el).boxShadow;
            return s && s !== "none";
          })
          .map((el) => `${el.tagName}.${el.className} → ${getComputedStyle(el).boxShadow}`)
      );

      expect(shadows, "elements with a box-shadow").toEqual([]);
    });
  }
});

test.describe("no gradient backgrounds", () => {
  for (const p of PAGES) {
    test(`${p.path} uses flat surfaces only`, async ({ page }) => {
      await page.goto(p.path, { waitUntil: "networkidle" });

      const gradients = await page.evaluate(() =>
        Array.from(document.querySelectorAll("*"))
          .filter((el) => {
            const img = getComputedStyle(el).backgroundImage;
            if (!img || img === "none") return false;
            // The select chevron is drawn with two tiny 5px triangles.
            if (el.tagName === "SELECT") return false;
            return /gradient/.test(img);
          })
          .map((el) => `${el.tagName}.${el.className}`)
      );

      expect(gradients, "elements with a gradient background").toEqual([]);
    });
  }
});

test.describe("Rosso Corsa is an interaction signal only", () => {
  for (const p of PAGES) {
    test(`${p.path} never fills with the accent`, async ({ page }) => {
      await page.goto(p.path, { waitUntil: "networkidle" });

      const fills = await page.evaluate((red) =>
        Array.from(document.querySelectorAll("*"))
          .filter((el) => getComputedStyle(el).backgroundColor === red)
          .map((el) => `${el.tagName}.${el.className}`),
      RED);

      expect(fills, "elements filled with #da291c").toEqual([]);
    });
  }

  test("nav links turn red on hover", async ({ page }) => {
    await page.goto("/index.html");

    const link = page.locator(".nav__menu a", { hasText: "Fleet" });
    await expect(link).not.toHaveCSS("color", RED);

    await link.hover();
    await expect(link).toHaveCSS("color", RED);
  });

  test("form fields turn red on focus", async ({ page }) => {
    await page.goto("/contact.html");

    const field = page.locator("#c-name");
    await field.focus();
    await expect(field).toHaveCSS("border-color", RED);
  });

  test("the current page is marked by a rule, not by the accent", async ({ page }) => {
    await page.goto("/fleet.html");

    const current = page.locator('.nav__menu a[aria-current="page"]');
    await expect(current).not.toHaveCSS("color", RED);
    await expect(current).toHaveCSS("border-bottom-style", "solid");
  });
});

test.describe("surfaces", () => {
  test("the footer sits on #181818 with a #303030 hairline", async ({ page }) => {
    await page.goto("/index.html");

    const footer = page.locator("footer.footer");
    await expect(footer).toHaveCSS("background-color", NIGHT);
    await expect(footer).toHaveCSS("border-top-color", "rgb(48, 48, 48)");
    await expect(footer).toHaveCSS("border-top-width", "1px");
  });

  test("every hero is a black void with no image", async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.path);
      const hero = page.locator(".hero").first();
      if (!(await hero.count())) continue;

      await expect(hero, `hero background on ${p.path}`).toHaveCSS("background-color", VOID);
      await expect(hero).toHaveCSS("background-image", "none");
    }
  });

  test("the old animated gradient hero is gone for good", async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p.path);
      await expect(page.locator(".hero__media"), `on ${p.path}`).toHaveCount(0);
      await expect(page.locator(".hero__scrim")).toHaveCount(0);
      await expect(page.locator("svg.badge")).toHaveCount(0);
    }
  });
});

test.describe("typography", () => {
  test("interface copy is uppercased by CSS, not hard-coded in the source", async ({ page }) => {
    await page.goto("/index.html");

    // The accessible name keeps its sentence case, so screen readers and
    // Ctrl+F still work; only the rendering is uppercase.
    const link = page.locator(".nav__menu a").first();
    await expect(link).toHaveText("Home");
    await expect(link).toHaveCSS("text-transform", "uppercase");
  });

  test("nav and labels carry the system's wide tracking", async ({ page }) => {
    await page.goto("/index.html");

    const spacing = await page.locator(".nav__menu a").first()
      .evaluate((el) => parseFloat(getComputedStyle(el).letterSpacing) / parseFloat(getComputedStyle(el).fontSize));

    expect(spacing).toBeGreaterThanOrEqual(0.083);
    expect(spacing).toBeLessThanOrEqual(0.091);
  });

  test("display headlines are kept large, not capped at 16px", async ({ page }) => {
    await page.goto("/index.html");
    const size = await page.locator("h1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThan(40);
  });

  test("fonts are self-hosted — no third-party request", async ({ page }) => {
    const external = [];
    page.on("request", (r) => {
      if (!r.url().startsWith("http://127.0.0.1")) external.push(r.url());
    });

    for (const p of PAGES) {
      await page.goto(p.path, { waitUntil: "networkidle" });
    }

    expect(external, "requests leaving the origin").toEqual([]);
  });
});

test.describe("full-bleed photography", () => {
  test("fleet listings reach both viewport edges", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/fleet.html", { waitUntil: "networkidle" });

    const box = await page.locator("[data-fleet-list] .media").first().boundingBox();
    expect(box.x).toBe(0);
    expect(Math.round(box.width)).toBe(1440);
  });

  test("the vehicle hero shot reaches both edges", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/vehicle.html?id=range-rover-sport", { waitUntil: "networkidle" });

    const box = await page.locator("[data-gallery-main]").boundingBox();
    expect(box.x).toBe(0);
    expect(Math.round(box.width)).toBe(1440);
  });

  test("no page scrolls horizontally", async ({ page }) => {
    for (const width of [1440, 1000, 720, 375]) {
      await page.setViewportSize({ width, height: 900 });

      for (const p of PAGES) {
        await page.goto(p.path, { waitUntil: "networkidle" });
        const overflows = await page.evaluate(() =>
          document.documentElement.scrollWidth > document.documentElement.clientWidth
        );
        expect(overflows, `${p.path} overflows horizontally at ${width}px`).toBe(false);
      }
    }
  });
});

test.describe("no-JavaScript fallback", () => {
  test.use({ javaScriptEnabled: false });

  test("static pages still render their content", async ({ page }) => {
    for (const path of ["/index.html", "/about.html", "/corporate.html", "/contact.html"]) {
      await page.goto(path);
      // .reveal starts at opacity 0 and is only revealed by JS, so without
      // the .no-js guard most of every page would be invisible.
      await expect(page.locator("h1").first(), `h1 on ${path}`).toBeVisible();
      await expect(page.locator(".reveal").first()).toHaveCSS("opacity", "1");
    }
  });

  test("data-driven pages explain themselves instead of rendering blank", async ({ page }) => {
    await page.goto("/fleet.html");
    await expect(page.locator("[data-nojs]")).toBeVisible();

    await page.goto("/vehicle.html?id=range-rover-sport");
    await expect(page.locator("[data-nojs]")).toBeVisible();
    await expect(page.locator("[data-nojs] h1")).toContainText("need JavaScript");
  });

  test("the notice is hidden when scripting is on", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: true });
    const p = await ctx.newPage();
    await p.goto("/fleet.html");
    await expect(p.locator("[data-nojs]")).toBeHidden();
    await ctx.close();
  });
});
