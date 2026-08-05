const { test, expect } = require("@playwright/test");

const VEHICLES = [
  { id: "mercedes-c-class",   name: "Mercedes-Benz C-Class", rate: "$289" },
  { id: "bmw-5-series",       name: "BMW 5 Series",          rate: "$349" },
  { id: "range-rover-sport",  name: "Range Rover Sport",     rate: "$549" },
  { id: "porsche-macan",      name: "Porsche Macan",         rate: "$479" },
  { id: "audi-q8",            name: "Audi Q8",               rate: "$459" },
  { id: "mercedes-gle",       name: "Mercedes-Benz GLE",     rate: "$429" }
];

test.describe("?id= routing", () => {
  for (const v of VEHICLES) {
    test(`${v.id} renders its own content`, async ({ page }) => {
      await page.goto(`/vehicle.html?id=${v.id}`);

      await expect(page.locator("[data-vehicle-body] h1")).toHaveText(v.name);
      await expect(page).toHaveTitle(new RegExp(v.name.replace(/[-[\]{}()*+?.,\\^$|#]/g, "\\$&")));
      await expect(page.locator("[data-vehicle-body]")).toBeVisible();
      await expect(page.locator("[data-vehicle-missing]")).toHaveCount(0);

      // The rate shown must be this vehicle's, not a leftover default.
      await expect(page.locator(".booking-card .price__amount")).toHaveText(v.rate);

      // Specs come from data, so every vehicle has a full grid.
      await expect(page.locator("[data-spec-list] > div")).toHaveCount(8);
      await expect(page.locator("[data-similar-list] > a")).toHaveCount(2);
    });
  }

  test("similar vehicles never include the vehicle itself", async ({ page }) => {
    for (const v of VEHICLES) {
      await page.goto(`/vehicle.html?id=${v.id}`);
      await expect(page.locator("[data-similar-list]")).not.toContainText(v.name);
    }
  });

  test("an unknown id shows the not-found panel, not a blank page", async ({ page }) => {
    await page.goto("/vehicle.html?id=lamborghini-countach");

    await expect(page.locator("[data-vehicle-missing]")).toBeVisible();
    await expect(page.locator("[data-vehicle-body]")).toHaveCount(0);
    await expect(page.locator("[data-vehicle-missing] h1")).toContainText("can't find that vehicle");
    await expect(page.getByRole("link", { name: "Browse the fleet" })).toBeVisible();
  });

  test("a missing id also degrades gracefully", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/vehicle.html");

    await expect(page.locator("[data-vehicle-missing]")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("gallery", () => {
  test("thumbnails swap the main image", async ({ page }) => {
    await page.goto("/vehicle.html?id=range-rover-sport");

    const main = page.locator("[data-gallery-main] .media__img");
    const thumbs = page.locator(".gallery__thumb");

    await expect(thumbs).toHaveCount(4);
    const before = await main.getAttribute("src");

    await thumbs.nth(2).click();

    await expect(main).not.toHaveAttribute("src", before);
    await expect(thumbs.nth(2)).toHaveAttribute("aria-selected", "true");
    await expect(thumbs.nth(0)).toHaveAttribute("aria-selected", "false");
  });

  test("a single-image vehicle shows no thumbnail strip", async ({ page }) => {
    await page.goto("/vehicle.html?id=bmw-5-series");
    await expect(page.locator(".gallery__thumb")).toHaveCount(0);
    await expect(page.locator("[data-gallery-main] .media__img")).toBeVisible();
  });
});

test.describe("calendar and pricing", () => {
  /** Click a date cell by ISO value, paging forward if needed. */
  const pickDate = async (page, iso) => {
    for (let i = 0; i < 14; i++) {
      const cell = page.locator(`.cal__day[data-iso="${iso}"]`);
      if (await cell.count()) { await cell.click(); return; }
      await page.locator("[data-cal-next]").click();
    }
    throw new Error(`Never found ${iso} in the calendar`);
  };

  test("selecting a range prices the hire", async ({ page }) => {
    await page.goto("/vehicle.html?id=mercedes-c-class");

    const { start, end } = await page.evaluate(() => {
      // First clear 4-day window at least a week out.
      const v = LL.fleet.byId("mercedes-c-class");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 120; i++) {
        const e = LL.util.addDays(d, 4);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear window");
    });

    await pickDate(page, start);
    await expect(page.locator("[data-out-cta]")).toHaveText("Select a return date");

    await pickDate(page, end);

    await expect(page.locator("[data-out-days]")).toHaveText("4 days");
    await expect(page.locator("[data-out-hire]")).toHaveText("$1,156");   // 289 × 4
    await expect(page.locator("[data-out-total]")).toHaveText("$1,156");
    await expect(page.locator("[data-out-cta]")).toBeEnabled();
    await expect(page.locator("[data-out-cta]")).toHaveText("Continue to booking");
  });

  test("extras change the total by their unit", async ({ page }) => {
    await page.goto("/vehicle.html?id=mercedes-c-class");

    const { start, end } = await page.evaluate(() => {
      const v = LL.fleet.byId("mercedes-c-class");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 120; i++) {
        const e = LL.util.addDays(d, 4);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear window");
    });

    await pickDate(page, start);
    await pickDate(page, end);

    // $25/day × 4 days
    await page.locator('[data-extra="additional-driver"]').check();
    await expect(page.locator("[data-out-extras]")).toHaveText("$100");
    await expect(page.locator("[data-out-total]")).toHaveText("$1,256");

    // + $90 once
    await page.locator('[data-extra="premium-cleaning"]').check();
    await expect(page.locator("[data-out-extras]")).toHaveText("$190");
    await expect(page.locator("[data-out-total]")).toHaveText("$1,346");
  });

  test("a delivery pickup point adds its surcharge", async ({ page }) => {
    await page.goto("/vehicle.html?id=mercedes-c-class");

    const { start, end } = await page.evaluate(() => {
      const v = LL.fleet.byId("mercedes-c-class");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 120; i++) {
        const e = LL.util.addDays(d, 3);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear window");
    });

    await pickDate(page, start);
    await pickDate(page, end);
    await page.locator("[data-pickup-point]").selectOption("airport");

    await expect(page.locator("[data-out-pickup-line]")).toBeVisible();
    await expect(page.locator("[data-out-pickup]")).toHaveText("$80");
    await expect(page.locator("[data-out-total]")).toHaveText("$947");   // 289×3 + 80
  });

  test("blackout days are disabled in the grid", async ({ page }) => {
    await page.goto("/vehicle.html?id=range-rover-sport");

    const iso = await page.evaluate(() =>
      LL.util.toISO(LL.fleet.upcomingBlackouts("range-rover-sport")[0])
    );

    for (let i = 0; i < 14; i++) {
      const cell = page.locator(`.cal__day[data-iso="${iso}"]`);
      if (await cell.count()) {
        await expect(cell).toBeDisabled();
        await expect(cell).toHaveClass(/is-out/);
        return;
      }
      await page.locator("[data-cal-next]").click();
    }
    throw new Error("blackout date never appeared");
  });

  test("a range shorter than the minimum is priced but not bookable", async ({ page }) => {
    await page.goto("/vehicle.html?id=range-rover-sport");

    const { start, end } = await page.evaluate(() => {
      const v = LL.fleet.byId("range-rover-sport");
      let d = LL.util.addDays(LL.util.today(), 7);
      for (let i = 0; i < 200; i++) {
        const e = LL.util.addDays(d, 1);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear single night");
    });

    await pickDate(page, start);
    await pickDate(page, end);

    await expect(page.locator("[data-out-hire]")).toHaveText("$549");
    await expect(page.locator("[data-out-cta]")).toBeDisabled();
    await expect(page.locator("[data-out-cta]")).toHaveText("Minimum hire is 2 days");
  });

  test("the previous-month button won't page into the past", async ({ page }) => {
    await page.goto("/vehicle.html?id=bmw-5-series");
    await expect(page.locator("[data-cal-prev]")).toBeDisabled();

    await page.locator("[data-cal-next]").click();
    await expect(page.locator("[data-cal-prev]")).toBeEnabled();

    await page.locator("[data-cal-prev]").click();
    await expect(page.locator("[data-cal-prev]")).toBeDisabled();
  });

  test("arrow keys move between days", async ({ page }) => {
    await page.goto("/vehicle.html?id=bmw-5-series");

    const first = page.locator(".cal__day[data-iso]:not([disabled])").first();
    await first.focus();
    const startIso = await first.getAttribute("data-iso");

    await page.keyboard.press("ArrowRight");

    const focused = await page.evaluate(() => document.activeElement.dataset.iso);
    const expected = await page.evaluate(
      (iso) => LL.util.toISO(LL.util.addDays(LL.util.fromISO(iso), 1)), startIso
    );
    expect(focused).toBe(expected);
  });

  test("the withdrawn vehicle routes to the waitlist, not a booking", async ({ page }) => {
    await page.goto("/vehicle.html?id=audi-q8");

    const cta = page.locator("[data-out-cta]");
    await expect(cta).toHaveText("Join the waitlist");
    await expect(cta).toBeEnabled();

    // Its whole calendar is closed.
    await expect(page.locator(".cal__day[data-iso]:not([disabled])")).toHaveCount(0);

    await cta.click();
    await expect(page).toHaveURL(/contact\.html\?id=audi-q8/);
    await expect(page.locator("#c-vehicle")).toHaveValue("audi-q8");
  });

  test("inbound dates from the fleet page are pre-selected", async ({ page }) => {
    await page.goto("/vehicle.html?id=porsche-macan");

    const window_ = await page.evaluate(() => {
      const v = LL.fleet.byId("porsche-macan");
      let d = LL.util.addDays(LL.util.today(), 10);
      for (let i = 0; i < 120; i++) {
        const e = LL.util.addDays(d, 3);
        if (LL.fleet.isRangeAvailable(v, d, e)) return { start: LL.util.toISO(d), end: LL.util.toISO(e) };
        d = LL.util.addDays(d, 1);
      }
      throw new Error("no clear window");
    });

    await page.goto(`/vehicle.html?id=porsche-macan&pickup=${window_.start}&return=${window_.end}`);

    await expect(page.locator("[data-out-days]")).toHaveText("3 days");
    await expect(page.locator("[data-out-cta]")).toBeEnabled();
  });

  test("inbound dates that aren't available are ignored, not applied", async ({ page }) => {
    await page.goto("/vehicle.html?id=range-rover-sport");

    const range = await page.evaluate(() => {
      const blackout = LL.fleet.upcomingBlackouts("range-rover-sport")[0];
      return {
        pickup: LL.util.toISO(blackout),
        ret: LL.util.toISO(LL.util.addDays(blackout, 2))
      };
    });

    await page.goto(`/vehicle.html?id=range-rover-sport&pickup=${range.pickup}&return=${range.ret}`);

    // A blackout pickup date must never become a selection.
    await expect(page.locator("[data-out-dates]")).toHaveText("Select a pickup date");
    await expect(page.locator("[data-out-cta]")).toBeDisabled();
  });
});
