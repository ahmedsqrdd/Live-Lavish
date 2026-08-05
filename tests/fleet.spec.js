const { test, expect } = require("@playwright/test");

const rows = (page) => page.locator("[data-fleet-list] [data-vehicle]");
const chip = (page, group, value) => page.locator(`.chip[data-group="${group}"][data-value="${value}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto("/fleet.html");
  await expect(rows(page)).toHaveCount(6);
});

test.describe("listings", () => {
  test("renders every vehicle from the data, not from markup", async ({ page }) => {
    const names = await page.locator("[data-fleet-list] h2").allTextContents();
    const expected = await page.evaluate(() => LL.fleet.all().map((v) => v.name));
    expect(names).toEqual(expected);
  });

  test("each row links to its own vehicle page", async ({ page }) => {
    const hrefs = await page.locator("[data-fleet-list] a[href*='vehicle.html']").evaluateAll(
      (els) => Array.from(new Set(els.map((e) => new URL(e.href).searchParams.get("id"))))
    );

    const ids = await page.evaluate(() => LL.fleet.all().map((v) => v.id));
    // Every id appears; no row falls back to a shared generic page.
    expect(hrefs.filter(Boolean).sort()).toEqual(ids.sort());
  });

  test("the withdrawn vehicle offers the waitlist instead of availability", async ({ page }) => {
    const row = page.locator("[data-fleet-list] [data-vehicle]").filter({ hasText: "Audi Q8" });
    await expect(row.getByText("Currently unavailable")).toBeVisible();
    await expect(row.getByRole("link", { name: "Join Waitlist" })).toBeVisible();
    await expect(row.getByRole("link", { name: "Check Availability" })).toHaveCount(0);
  });
});

test.describe("chip filters", () => {
  test("brand narrows the list and the count follows", async ({ page }) => {
    await chip(page, "brand", "mercedes").click();

    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator("[data-fleet-count]")).toHaveText("2 vehicles");
    await expect(chip(page, "brand", "mercedes")).toHaveAttribute("aria-pressed", "true");
  });

  test("chips within a group are additive", async ({ page }) => {
    await chip(page, "brand", "mercedes").click();
    await chip(page, "brand", "bmw").click();
    await expect(rows(page)).toHaveCount(3);
  });

  test("chips across groups intersect", async ({ page }) => {
    await chip(page, "brand", "mercedes").click();
    await chip(page, "category", "suv").click();

    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("Mercedes-Benz GLE");
  });

  test("seats filters numerically", async ({ page }) => {
    await chip(page, "seats", "7").click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("GLE");
  });

  test("the max-rate select caps inclusively", async ({ page }) => {
    await page.locator("[data-filter-price]").selectOption("400");
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator("[data-fleet-count]")).toHaveText("2 vehicles");
  });

  test("the empty state appears when nothing matches, and only then", async ({ page }) => {
    const empty = page.locator("[data-fleet-empty]");
    await expect(empty).toBeHidden();

    await chip(page, "brand", "porsche").click();
    await chip(page, "category", "sedan").click();

    await expect(rows(page)).toHaveCount(0);
    await expect(empty).toBeVisible();
    await expect(page.locator("[data-fleet-count]")).toHaveText("0 vehicles");
  });

  test("clear filters restores the whole fleet and unpresses every chip", async ({ page }) => {
    await chip(page, "brand", "bmw").click();
    await page.locator("[data-filter-price]").selectOption("400");
    await expect(rows(page)).toHaveCount(1);

    await page.getByRole("button", { name: "Clear filters" }).click();

    await expect(rows(page)).toHaveCount(6);
    await expect(page.locator('.chip[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.locator("[data-filter-price]")).toHaveValue("");
  });

  test("count reads singular for one result", async ({ page }) => {
    await chip(page, "seats", "7").click();
    await expect(page.locator("[data-fleet-count]")).toHaveText("1 vehicle");
  });
});

test.describe("date filtering", () => {
  test("a date window hides vehicles that aren't free for all of it", async ({ page }) => {
    const { pickup, ret, vehicle } = await page.evaluate(() => {
      const v = LL.fleet.all().find((x) => LL.fleet.upcomingBlackouts(x).length > 0);
      const blackout = LL.fleet.upcomingBlackouts(v)[0];
      return {
        vehicle: v.name,
        pickup: LL.util.toISO(LL.util.addDays(blackout, -1)),
        ret: LL.util.toISO(LL.util.addDays(blackout, 2))
      };
    });

    await page.locator("#f-pickup").fill(pickup);
    await page.locator("#f-return").fill(ret);

    await expect(page.locator("[data-fleet-list]")).not.toContainText(vehicle);
    // The withdrawn car can never survive a dated search either.
    await expect(page.locator("[data-fleet-list]")).not.toContainText("Audi Q8");
    await expect(page.locator("[data-fleet-count]")).toContainText("available");
  });

  test("a half-filled range filters nothing", async ({ page }) => {
    const pickup = await page.evaluate(() => LL.util.toISO(LL.util.addDays(LL.util.today(), 40)));
    await page.locator("#f-pickup").fill(pickup);
    await expect(rows(page)).toHaveCount(6);
  });

  test("the return date cannot precede the pickup date", async ({ page }) => {
    const pickup = await page.evaluate(() => LL.util.toISO(LL.util.addDays(LL.util.today(), 40)));
    await page.locator("#f-pickup").fill(pickup);

    const min = await page.locator("#f-return").getAttribute("min");
    const expected = await page.evaluate(
      (p) => LL.util.toISO(LL.util.addDays(LL.util.fromISO(p), 1)), pickup
    );
    expect(min).toBe(expected);
  });

  test("dates carry through to the vehicle page links", async ({ page }) => {
    const { pickup, ret } = await page.evaluate(() => {
      const start = LL.util.addDays(LL.util.today(), 60);
      return { pickup: LL.util.toISO(start), ret: LL.util.toISO(LL.util.addDays(start, 3)) };
    });

    await page.locator("#f-pickup").fill(pickup);
    await page.locator("#f-return").fill(ret);

    const href = await page.locator("[data-fleet-list] a[href*='vehicle.html']").first().getAttribute("href");
    const url = new URL(href, "http://x/");
    expect(url.searchParams.get("pickup")).toBe(pickup);
    expect(url.searchParams.get("return")).toBe(ret);
  });
});

test.describe("shareable filter state", () => {
  test("filters are written back to the URL", async ({ page }) => {
    await chip(page, "brand", "porsche").click();
    await page.locator("[data-filter-price]").selectOption("500");

    const url = new URL(page.url());
    expect(url.searchParams.get("brand")).toBe("porsche");
    expect(url.searchParams.get("maxPrice")).toBe("500");
  });

  test("an inbound URL pre-applies the filters", async ({ page }) => {
    await page.goto("/fleet.html?brand=mercedes&category=suv");

    await expect(rows(page)).toHaveCount(1);
    await expect(chip(page, "brand", "mercedes")).toHaveAttribute("aria-pressed", "true");
    await expect(chip(page, "category", "suv")).toHaveAttribute("aria-pressed", "true");
  });

  test("a garbage filter value is ignored rather than emptying the page", async ({ page }) => {
    await page.goto("/fleet.html?brand=ferrari&maxPrice=notanumber");
    await expect(rows(page)).toHaveCount(6);
  });

  test("a past date in the URL is discarded", async ({ page }) => {
    await page.goto("/fleet.html?pickup=2020-01-01&return=2020-01-05");

    await expect(page.locator("#f-pickup")).toHaveValue("");
    await expect(rows(page)).toHaveCount(6);
  });
});
