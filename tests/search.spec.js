const { test, expect } = require("@playwright/test");

/**
 * The home search bar used to preventDefault and redirect to fleet.html,
 * throwing every input away. These specs pin the handover.
 */

const futureWindow = (page, offset = 30, nights = 4) =>
  page.evaluate(({ offset, nights }) => {
    const start = LL.util.addDays(LL.util.today(), offset);
    return {
      pickup: LL.util.toISO(start),
      ret: LL.util.toISO(LL.util.addDays(start, nights))
    };
  }, { offset, nights });

test.describe("home search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/index.html");
  });

  test("category options come from the data", async ({ page }) => {
    const labels = await page.locator("#category option").allTextContents();
    const expected = await page.evaluate(() =>
      ["All vehicles"].concat(LL_DATA.categories.map((c) => c.label))
    );
    expect(labels).toEqual(expected);
  });

  test("carries dates and category through to the fleet page", async ({ page }) => {
    const { pickup, ret } = await futureWindow(page);

    await page.locator("#pickup-date").fill(pickup);
    await page.locator("#return-date").fill(ret);
    await page.locator("#category").selectOption("suv");
    await page.getByRole("button", { name: "Search availability" }).click();

    await expect(page).toHaveURL(/fleet\.html\?/);

    const url = new URL(page.url());
    expect(url.searchParams.get("category")).toBe("suv");
    expect(url.searchParams.get("pickup")).toBe(pickup);
    expect(url.searchParams.get("return")).toBe(ret);

    // And the fleet page acts on them.
    await expect(page.locator('.chip[data-group="category"][data-value="suv"]'))
      .toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#f-pickup")).toHaveValue(pickup);
  });

  test("previews the number of available vehicles before you click", async ({ page }) => {
    const { pickup, ret } = await futureWindow(page);

    await page.locator("#pickup-date").fill(pickup);
    await page.locator("#return-date").fill(ret);

    await expect(page.locator("[data-search-note]")).toContainText(/\d+ vehicles? available/);
  });

  test("the return date's min stops a backwards range being submitted", async ({ page }) => {
    const { pickup } = await futureWindow(page);

    await page.locator("#pickup-date").fill(pickup);
    // Same day as pickup — below the return field's min of pickup + 1.
    await page.locator("#return-date").fill(pickup);

    await page.getByRole("button", { name: "Search availability" }).click();

    // The browser's own constraint validation refuses; we never navigate.
    await expect(page).toHaveURL(/index\.html/);
  });

  test("a backwards range crafted in the URL is ignored by the fleet page", async ({ page }) => {
    const { pickup, ret } = await futureWindow(page);

    // Deliberately reversed — nothing in the UI can produce this, but a
    // hand-edited or stale link can.
    await page.goto(`/fleet.html?pickup=${ret}&return=${pickup}`);

    await expect(page.locator("[data-fleet-list] [data-vehicle]")).toHaveCount(6);
    await expect(page.locator("[data-fleet-count]")).toHaveText("6 vehicles");
  });

  test("submitting empty still reaches the fleet page", async ({ page }) => {
    await page.getByRole("button", { name: "Search availability" }).click();
    await expect(page).toHaveURL(/fleet\.html/);
    await expect(page.locator("[data-fleet-list] [data-vehicle]")).toHaveCount(6);
  });

  test("the pickup date cannot be in the past", async ({ page }) => {
    const min = await page.locator("#pickup-date").getAttribute("min");
    const today = await page.evaluate(() => LL.util.toISO(LL.util.today()));
    expect(min).toBe(today);
  });
});

test.describe("featured rows", () => {
  test("render from data and link to their own vehicle pages", async ({ page }) => {
    await page.goto("/index.html");

    const rows = page.locator("[data-featured-list] article");
    await expect(rows).toHaveCount(3);

    const expected = await page.evaluate(() => LL.fleet.featured(3).map((v) => v.name));
    await expect(page.locator("[data-featured-list] h3")).toHaveText(expected);

    const ids = await page.locator("[data-featured-list] a[href*='vehicle.html']").evaluateAll(
      (els) => Array.from(new Set(els.map((e) => new URL(e.href).searchParams.get("id"))))
    );
    const expectedIds = await page.evaluate(() => LL.fleet.featured(3).map((v) => v.id));
    expect(ids.sort()).toEqual(expectedIds.sort());
  });

  test("alternate which side the photograph sits on", async ({ page }) => {
    await page.goto("/index.html");
    const rows = page.locator("[data-featured-list] article");

    await expect(rows.nth(0)).not.toHaveClass(/row--flip/);
    await expect(rows.nth(1)).toHaveClass(/row--flip/);
    await expect(rows.nth(2)).not.toHaveClass(/row--flip/);
  });
});
