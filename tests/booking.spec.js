const { test, expect } = require("@playwright/test");

/** First clear window of `nights` for a vehicle, at least a week out. */
const clearWindow = (page, vehicleId, nights) =>
  page.evaluate(({ vehicleId, nights }) => {
    const v = LL.fleet.byId(vehicleId);
    let d = LL.util.addDays(LL.util.today(), 7);
    for (let i = 0; i < 200; i++) {
      const e = LL.util.addDays(d, nights);
      if (LL.fleet.isRangeAvailable(v, d, e)) {
        return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
      }
      d = LL.util.addDays(d, 1);
    }
    throw new Error("no clear window for " + vehicleId);
  }, { vehicleId, nights });

const fillDetails = async (page) => {
  await page.locator("#b-name").fill("Alex Fraser");
  await page.locator("#b-email").fill("alex@example.com");
  await page.locator("#b-phone").fill("+61 400 000 000");
};

test.describe("vehicle page to booking form", () => {
  test("hands over the vehicle, dates and extras", async ({ page }) => {
    await page.goto("/vehicle.html?id=porsche-macan");
    const { start, end } = await clearWindow(page, "porsche-macan", 3);

    await page.goto(`/vehicle.html?id=porsche-macan&pickup=${start}&return=${end}`);
    await page.locator('[data-extra="child-seat"]').check();
    await page.locator("[data-pickup-point]").selectOption("airport");

    await page.locator("[data-out-cta]").click();

    await expect(page).toHaveURL(/booking\.html\?/);

    const url = new URL(page.url());
    expect(url.searchParams.get("id")).toBe("porsche-macan");
    expect(url.searchParams.get("pickup")).toBe(start);
    expect(url.searchParams.get("return")).toBe(end);
    expect(url.searchParams.get("extras")).toContain("child-seat");

    // And the booking form arrives prefilled.
    await expect(page.locator("#b-vehicle")).toHaveValue("porsche-macan");
    await expect(page.locator("#b-pickup")).toHaveValue(start);
    await expect(page.locator("#b-return")).toHaveValue(end);
    await expect(page.locator('[data-extra="child-seat"]')).toBeChecked();
    await expect(page.locator("#b-pickup-point")).toHaveValue("airport");
  });

  test("the quote on the booking page matches the vehicle page exactly", async ({ page }) => {
    await page.goto("/vehicle.html?id=range-rover-sport");
    const { start, end } = await clearWindow(page, "range-rover-sport", 4);

    await page.goto(`/vehicle.html?id=range-rover-sport&pickup=${start}&return=${end}`);
    await page.locator('[data-extra="additional-driver"]').check();

    const onVehicle = await page.locator("[data-out-total]").textContent();

    await page.locator("[data-out-cta]").click();
    await expect(page).toHaveURL(/booking\.html/);

    await expect(page.locator("[data-quote-total]")).toHaveText(onVehicle.trim());
  });

  test("a cold arrival via the nav falls back to the saved draft", async ({ page }) => {
    await page.goto("/vehicle.html?id=mercedes-gle");
    const { start, end } = await clearWindow(page, "mercedes-gle", 3);

    await page.goto(`/vehicle.html?id=mercedes-gle&pickup=${start}&return=${end}`);
    await page.locator("[data-out-cta]").click();
    await expect(page).toHaveURL(/booking\.html/);

    // Arrive with no params at all, as the "Book Now" nav link does.
    await page.goto("/booking.html");

    await expect(page.locator("#b-vehicle")).toHaveValue("mercedes-gle");
    await expect(page.locator("#b-pickup")).toHaveValue(start);
  });

  test("the URL wins when it disagrees with the draft", async ({ page }) => {
    await page.goto("/vehicle.html?id=mercedes-gle");
    const { start, end } = await clearWindow(page, "mercedes-gle", 3);

    await page.evaluate(({ start, end }) => {
      LL.store.setDraft({ vehicleId: "mercedes-gle", start, end, extraIds: [] });
    }, { start, end });

    await page.goto("/booking.html?id=bmw-5-series");
    await expect(page.locator("#b-vehicle")).toHaveValue("bmw-5-series");
  });
});

test.describe("submitting a booking", () => {
  test("persists the request and renders the confirmation", async ({ page }) => {
    await page.goto("/booking.html");
    const { start, end } = await clearWindow(page, "mercedes-c-class", 4);

    await page.locator("#b-vehicle").selectOption("mercedes-c-class");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await page.locator('[data-extra="additional-driver"]').check();
    await page.locator("#b-pickup-point").selectOption("airport");
    await fillDetails(page);
    await page.locator("#b-notes").fill("Collecting from the international terminal.");

    await page.getByRole("button", { name: "Request booking" }).click();

    await expect(page).toHaveURL(/confirmation\.html\?ref=LL-\d{6}-[A-Z0-9]{4}/);

    const ref = new URL(page.url()).searchParams.get("ref");
    expect(ref).toMatch(/^LL-\d{6}-[A-Z0-9]{4}$/);

    await expect(page.locator("[data-confirm-body]")).toBeVisible();
    await expect(page.locator("[data-confirm-missing]")).toHaveCount(0);

    // The confirmation reflects what was actually requested.
    const body = page.locator("[data-confirm-body]");
    await expect(body).toContainText(ref);
    await expect(body).toContainText("Mercedes-Benz C-Class");
    await expect(body).toContainText("Alex Fraser");
    await expect(body).toContainText("alex@example.com");
    await expect(body).toContainText("Sydney Airport");
    await expect(body).toContainText("Collecting from the international terminal.");
    await expect(body).toContainText("Additional driver");

    // 289×4 hire + 25×4 extras + 80 delivery
    await expect(page.locator("[data-c='total']").first()).toHaveText("$1,336");
    await expect(page.locator("[data-c='deposit']").first()).toHaveText("$1,500");
  });

  test("the record survives a reload and a fresh visit to the URL", async ({ page }) => {
    await page.goto("/booking.html");
    const { start, end } = await clearWindow(page, "bmw-5-series", 3);

    await page.locator("#b-vehicle").selectOption("bmw-5-series");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await fillDetails(page);
    await page.getByRole("button", { name: "Request booking" }).click();

    await expect(page).toHaveURL(/confirmation\.html/);
    const url = page.url();

    await page.goto("/index.html");
    await page.goto(url);

    await expect(page.locator("[data-confirm-body]")).toBeVisible();
    await expect(page.locator("[data-confirm-body]")).toContainText("BMW 5 Series");
  });

  test("clears the draft so the next booking starts fresh", async ({ page }) => {
    await page.goto("/booking.html");
    const { start, end } = await clearWindow(page, "bmw-5-series", 3);

    await page.locator("#b-vehicle").selectOption("bmw-5-series");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await fillDetails(page);
    await page.getByRole("button", { name: "Request booking" }).click();
    await expect(page).toHaveURL(/confirmation\.html/);

    const draft = await page.evaluate(() => LL.store.getDraft());
    expect(draft).toBeNull();

    await page.goto("/booking.html");
    await expect(page.locator("#b-vehicle")).toHaveValue("");
  });

  test("shows the long-hire tier when it applies", async ({ page }) => {
    await page.goto("/booking.html");

    const clear = await page.evaluate(() => {
      const v = LL.fleet.byId("bmw-5-series");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 300; i++) {
        const e = LL.util.addDays(d, 8);
        if (LL.fleet.isRangeAvailable(v, d, e)) {
          return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        }
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear 8-night window");
    });

    await page.locator("#b-vehicle").selectOption("bmw-5-series");
    await page.locator("#b-pickup").fill(clear.start);
    await page.locator("#b-return").fill(clear.end);

    await expect(page.locator("[data-quote-tier-line]")).toBeVisible();
    await expect(page.locator("[data-quote-tier]")).toContainText("Weekly rate");
    // 349 × 0.9 = 314 (rounded) × 8 nights
    await expect(page.locator("[data-quote-total]")).toHaveText("$2,512");
  });
});

test.describe("confirmation page edge cases", () => {
  test("an unknown reference degrades gracefully", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/confirmation.html?ref=LL-990101-ZZZZ");

    await expect(page.locator("[data-confirm-missing]")).toBeVisible();
    await expect(page.locator("[data-confirm-body]")).toHaveCount(0);
    await expect(page.locator("h1")).toContainText("can't find that reference");
    await expect(page.locator("[data-confirm-missing]")).toContainText("LL-990101-ZZZZ");
    await expect(page.getByRole("link", { name: /Contact us/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("no reference at all still renders a useful page", async ({ page }) => {
    await page.goto("/confirmation.html");

    await expect(page.locator("[data-confirm-missing]")).toBeVisible();
    await expect(page.locator("[data-confirm-missing]")).toContainText("needs a booking reference");
  });

  test("the reference lookup is case-insensitive", async ({ page }) => {
    await page.goto("/booking.html");
    const { start, end } = await clearWindow(page, "bmw-5-series", 3);

    await page.locator("#b-vehicle").selectOption("bmw-5-series");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await fillDetails(page);
    await page.getByRole("button", { name: "Request booking" }).click();
    await expect(page).toHaveURL(/confirmation\.html/);

    const ref = new URL(page.url()).searchParams.get("ref");
    await page.goto(`/confirmation.html?ref=${ref.toLowerCase()}`);

    await expect(page.locator("[data-confirm-body]")).toBeVisible();
  });

  test("hides the extras block when none were chosen", async ({ page }) => {
    await page.goto("/booking.html");
    const { start, end } = await clearWindow(page, "bmw-5-series", 3);

    await page.locator("#b-vehicle").selectOption("bmw-5-series");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await fillDetails(page);
    await page.getByRole("button", { name: "Request booking" }).click();
    await expect(page).toHaveURL(/confirmation\.html/);

    await expect(page.locator("[data-extras-block]")).toBeHidden();
    await expect(page.locator("[data-notes-block]")).toBeHidden();
    await expect(page.locator("[data-pickup-line]")).toBeHidden();
  });
});
