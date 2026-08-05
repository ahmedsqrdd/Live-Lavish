const { test, expect } = require("@playwright/test");

/**
 * Exercises the pure modules (data, util, fleet, pricing, store) in a real
 * browser. Any page loads them, so /about.html is used as a cheap host.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/about.html");
  await page.waitForFunction(() => window.LL && window.LL.fleet && window.LL.pricing);
});

test.describe("data integrity", () => {
  test("exposes six vehicles with unique ids", async ({ page }) => {
    const { count, ids } = await page.evaluate(() => ({
      count: LL.fleet.all().length,
      ids: LL.fleet.all().map((v) => v.id)
    }));

    expect(count).toBe(6);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every vehicle has the fields the pages depend on", async ({ page }) => {
    const problems = await page.evaluate(() => {
      const required = ["id", "name", "brand", "category", "rateDaily", "deposit",
                        "minDays", "seats", "transmission", "status", "blurb", "about"];
      const out = [];
      LL.fleet.all().forEach((v) => {
        required.forEach((k) => {
          if (v[k] === undefined || v[k] === null || v[k] === "") out.push(`${v.id}.${k}`);
        });
        if (!Array.isArray(v.specs) || !v.specs.length) out.push(`${v.id}.specs`);
        if (!Array.isArray(v.blackout)) out.push(`${v.id}.blackout`);
        if (!v.images || !v.images.card || !Array.isArray(v.images.gallery) || !v.images.gallery.length) {
          out.push(`${v.id}.images`);
        }
        if (!["available", "limited", "unavailable"].includes(v.status)) out.push(`${v.id}.status=${v.status}`);
      });
      return out;
    });

    expect(problems, "missing or invalid fields").toEqual([]);
  });

  test("brand and category ids all resolve to labels", async ({ page }) => {
    const unresolved = await page.evaluate(() => {
      const brandIds = LL_DATA.brands.map((b) => b.id);
      const catIds = LL_DATA.categories.map((c) => c.id);
      return LL.fleet.all()
        .filter((v) => !brandIds.includes(v.brand) || !catIds.includes(v.category))
        .map((v) => `${v.id}: ${v.brand}/${v.category}`);
    });

    expect(unresolved).toEqual([]);
  });

  test("blackout dates are well-formed ISO days", async ({ page }) => {
    const bad = await page.evaluate(() =>
      LL.fleet.all().flatMap((v) =>
        v.blackout
          .filter((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || !LL.util.fromISO(d))
          .map((d) => `${v.id}: ${d}`)
      )
    );

    expect(bad).toEqual([]);
  });

  test("every fleet and gallery image resolves over HTTP", async ({ page, request }) => {
    const srcs = await page.evaluate(() => {
      const out = new Set();
      LL.fleet.all().forEach((v) => {
        out.add(v.images.card.src);
        v.images.gallery.forEach((g) => out.add(g.src));
      });
      return Array.from(out);
    });

    expect(srcs.length).toBeGreaterThan(0);

    const broken = [];
    for (const src of srcs) {
      const res = await request.get("/" + src);
      if (!res.ok()) broken.push(`${res.status()} ${src}`);
    }

    expect(broken, "image paths in data.js that 404").toEqual([]);
  });
});

test.describe("LL.util dates", () => {
  test("round-trips ISO in local time, not UTC", async ({ page }) => {
    const result = await page.evaluate(() => {
      const d = LL.util.fromISO("2026-09-02");
      return {
        iso: LL.util.toISO(d),
        day: d.getDate(),
        month: d.getMonth(),
        hours: d.getHours()
      };
    });

    expect(result.iso).toBe("2026-09-02");
    expect(result.day).toBe(2);
    expect(result.month).toBe(8);
    expect(result.hours).toBe(0);
  });

  test("rejects impossible dates instead of rolling them over", async ({ page }) => {
    const results = await page.evaluate(() =>
      ["2026-02-31", "2026-13-01", "not-a-date", "", "2026-2-1"].map((s) => LL.util.fromISO(s))
    );

    expect(results).toEqual([null, null, null, null, null]);
  });

  test("counts whole days between dates", async ({ page }) => {
    const days = await page.evaluate(() =>
      LL.util.daysBetween(LL.util.fromISO("2026-09-02"), LL.util.fromISO("2026-09-06"))
    );

    expect(days).toBe(4);
  });
});

test.describe("availability", () => {
  test("a blackout day is not available", async ({ page }) => {
    const result = await page.evaluate(() => {
      // Derive from the data so the test can't drift from it.
      const v = LL.fleet.all().find((x) => LL.fleet.upcomingBlackouts(x).length > 0);
      if (!v) return { skipped: true };
      const blackout = LL.fleet.upcomingBlackouts(v)[0];
      const clear = LL.util.addDays(blackout, 1);
      return {
        skipped: false,
        vehicle: v.id,
        blackoutAvailable: LL.fleet.isDayAvailable(v, blackout),
        // Only meaningful if the next day isn't also a blackout.
        nextIsBlackout: v.blackout.includes(LL.util.toISO(clear)),
        clearAvailable: LL.fleet.isDayAvailable(v, clear)
      };
    });

    expect(result.skipped, "no future blackout dates left in js/data.js — refresh them").toBe(false);
    expect(result.blackoutAvailable).toBe(false);
    if (!result.nextIsBlackout) expect(result.clearAvailable).toBe(true);
  });

  test("past days are never available", async ({ page }) => {
    const available = await page.evaluate(() => {
      const yesterday = LL.util.addDays(LL.util.today(), -1);
      return LL.fleet.all().map((v) => LL.fleet.isDayAvailable(v, yesterday));
    });

    expect(available.every((x) => x === false)).toBe(true);
  });

  test("a withdrawn vehicle has no available days at all", async ({ page }) => {
    const result = await page.evaluate(() => {
      const v = LL.fleet.all().find((x) => x.status === "unavailable");
      if (!v) return { skipped: true };
      const soon = LL.util.addDays(LL.util.today(), 30);
      return {
        skipped: false,
        day: LL.fleet.isDayAvailable(v, soon),
        range: LL.fleet.isRangeAvailable(v, soon, LL.util.addDays(soon, 3))
      };
    });

    expect(result.skipped).toBe(false);
    expect(result.day).toBe(false);
    expect(result.range).toBe(false);
  });

  test("a range spanning a blackout is rejected; the return day itself is not a hired night", async ({ page }) => {
    const result = await page.evaluate(() => {
      const v = LL.fleet.all().find((x) => LL.fleet.upcomingBlackouts(x).length > 0);
      const blackout = LL.fleet.upcomingBlackouts(v)[0];

      return {
        vehicle: v.id,
        // [blackout-2, blackout+1) contains the blackout night -> rejected
        spanning: LL.fleet.isRangeAvailable(v, LL.util.addDays(blackout, -2), LL.util.addDays(blackout, 1)),
        // [blackout-2, blackout) ends the morning of the blackout -> allowed
        endingOnIt: LL.fleet.isRangeAvailable(v, LL.util.addDays(blackout, -2), blackout)
      };
    });

    expect(result.spanning).toBe(false);
    // Only assert the positive case when those earlier days are themselves clear.
    const clear = await page.evaluate(() => {
      const v = LL.fleet.all().find((x) => LL.fleet.upcomingBlackouts(x).length > 0);
      const blackout = LL.fleet.upcomingBlackouts(v)[0];
      const a = LL.util.addDays(blackout, -2);
      return LL.fleet.isDayAvailable(v, a) && LL.fleet.isDayAvailable(v, LL.util.addDays(a, 1));
    });
    if (clear) expect(result.endingOnIt).toBe(true);
  });
});

test.describe("filtering", () => {
  test("no criteria returns the whole fleet", async ({ page }) => {
    const n = await page.evaluate(() => LL.fleet.filter({}).length);
    expect(n).toBe(6);
  });

  test("brand, category and seats narrow the list", async ({ page }) => {
    const result = await page.evaluate(() => ({
      mercedes: LL.fleet.filter({ brands: ["mercedes"] }).map((v) => v.id),
      suv: LL.fleet.filter({ categories: ["suv"] }).map((v) => v.id),
      sevenSeat: LL.fleet.filter({ seats: [7] }).map((v) => v.id),
      // seats arrive from the DOM as strings — must still match
      sevenSeatString: LL.fleet.filter({ seats: ["7"] }).map((v) => v.id)
    }));

    expect(result.mercedes.sort()).toEqual(["mercedes-c-class", "mercedes-gle"]);
    expect(result.suv.sort()).toEqual(["audi-q8", "mercedes-gle", "range-rover-sport"]);
    expect(result.sevenSeat).toEqual(["mercedes-gle"]);
    expect(result.sevenSeatString).toEqual(["mercedes-gle"]);
  });

  test("maxPrice is inclusive", async ({ page }) => {
    const ids = await page.evaluate(() => LL.fleet.filter({ maxPrice: 349 }).map((v) => v.id));
    expect(ids.sort()).toEqual(["bmw-5-series", "mercedes-c-class"]);
  });

  test("combining criteria intersects them", async ({ page }) => {
    const ids = await page.evaluate(() =>
      LL.fleet.filter({ brands: ["mercedes"], categories: ["suv"] }).map((v) => v.id)
    );
    expect(ids).toEqual(["mercedes-gle"]);
  });

  test("a date window drops vehicles that aren't free", async ({ page }) => {
    const result = await page.evaluate(() => {
      const v = LL.fleet.all().find((x) => LL.fleet.upcomingBlackouts(x).length > 0);
      const blackout = LL.fleet.upcomingBlackouts(v)[0];
      const start = LL.util.addDays(blackout, -1);
      const end = LL.util.addDays(blackout, 2);
      return {
        vehicle: v.id,
        ids: LL.fleet.filter({ start, end }).map((x) => x.id)
      };
    });

    expect(result.ids).not.toContain(result.vehicle);
    // The withdrawn vehicle can never appear in a dated search.
    expect(result.ids).not.toContain("audi-q8");
  });
});

test.describe("pricing", () => {
  test("multiplies rate by nights and adds extras by their unit", async ({ page }) => {
    const q = await page.evaluate(() =>
      LL.pricing.quote({
        vehicleId: "range-rover-sport",
        start: LL.util.fromISO("2026-12-01"),
        end: LL.util.fromISO("2026-12-05"),
        extraIds: ["additional-driver", "airport-delivery"]
      })
    );

    expect(q.days).toBe(4);
    expect(q.hire).toBe(549 * 4);
    // $25/day × 4 days + $80 once
    expect(q.extrasTotal).toBe(25 * 4 + 80);
    expect(q.total).toBe(549 * 4 + 180);
    expect(q.deposit).toBe(2000);
    expect(q.valid).toBe(true);
  });

  test("applies the weekly tier at seven days and the monthly tier at 28", async ({ page }) => {
    const result = await page.evaluate(() => {
      const mk = (days) => LL.pricing.quote({
        vehicleId: "mercedes-c-class",
        start: LL.util.fromISO("2026-12-01"),
        end: LL.util.addDays(LL.util.fromISO("2026-12-01"), days)
      });
      return { six: mk(6), seven: mk(7), month: mk(28) };
    });

    expect(result.six.effectiveRate).toBe(289);
    expect(result.seven.effectiveRate).toBe(Math.round(289 * 0.9));
    expect(result.month.effectiveRate).toBe(Math.round(289 * 0.8));
    expect(result.seven.hire).toBe(Math.round(289 * 0.9) * 7);
  });

  test("adds the pickup surcharge but never discounts it", async ({ page }) => {
    const q = await page.evaluate(() =>
      LL.pricing.quote({
        vehicleId: "mercedes-c-class",
        start: LL.util.fromISO("2026-12-01"),
        end: LL.util.fromISO("2026-12-29"),
        pickupPointId: "airport"
      })
    );

    expect(q.pickupSurcharge).toBe(80);
    expect(q.total).toBe(q.hire + 80);
  });

  test("flags a below-minimum hire without throwing", async ({ page }) => {
    const q = await page.evaluate(() =>
      LL.pricing.quote({
        vehicleId: "range-rover-sport",
        start: LL.util.fromISO("2026-12-01"),
        end: LL.util.fromISO("2026-12-02")
      })
    );

    expect(q.valid).toBe(false);
    expect(q.reason).toBe("below-minimum");
    expect(q.days).toBe(1);
    expect(q.hire).toBe(549);          // still priced, so the UI can show it
  });

  test("returns a complete object with no vehicle and no dates", async ({ page }) => {
    const result = await page.evaluate(() => ({
      empty: LL.pricing.quote({}),
      noDates: LL.pricing.quote({ vehicleId: "bmw-5-series" })
    }));

    expect(result.empty.valid).toBe(false);
    expect(result.empty.reason).toBe("no-vehicle");
    expect(result.empty.total).toBe(0);
    expect(result.noDates.reason).toBe("no-dates");
    expect(result.noDates.deposit).toBe(1500);
  });

  test("rejects a range that ends before it starts", async ({ page }) => {
    const q = await page.evaluate(() =>
      LL.pricing.quote({
        vehicleId: "bmw-5-series",
        start: LL.util.fromISO("2026-12-05"),
        end: LL.util.fromISO("2026-12-01")
      })
    );

    expect(q.valid).toBe(false);
    expect(q.reason).toBe("bad-range");
  });
});

test.describe("store", () => {
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => { LL.store.clearBookings(); LL.store.clearDraft(); });
  });

  test("persists and retrieves a booking by reference", async ({ page }) => {
    const result = await page.evaluate(() => {
      const ref = LL.store.makeReference(new Date(2026, 7, 5));
      LL.store.saveBooking({ ref, status: "requested", vehicle: { id: "bmw-5-series" } });
      return {
        ref,
        found: LL.store.bookingByRef(ref),
        lowercase: LL.store.bookingByRef(ref.toLowerCase()),
        missing: LL.store.bookingByRef("LL-000000-XXXX")
      };
    });

    expect(result.ref).toMatch(/^LL-260805-[A-Z0-9]{4}$/);
    expect(result.found.vehicle.id).toBe("bmw-5-series");
    expect(result.lowercase).not.toBeNull();
    expect(result.missing).toBeNull();
  });

  test("survives a reload", async ({ page }) => {
    const ref = await page.evaluate(() => {
      const r = LL.store.makeReference();
      LL.store.saveBooking({ ref: r, vehicle: { id: "porsche-macan" } });
      return r;
    });

    await page.reload();
    await page.waitForFunction(() => window.LL && window.LL.store);

    const found = await page.evaluate((r) => LL.store.bookingByRef(r), ref);
    expect(found).not.toBeNull();
    expect(found.vehicle.id).toBe("porsche-macan");
  });

  test("keeps at most 20 bookings, newest first", async ({ page }) => {
    const result = await page.evaluate(() => {
      for (let i = 0; i < 25; i++) LL.store.saveBooking({ ref: `LL-260805-T${String(i).padStart(3, "0")}` });
      const all = LL.store.allBookings();
      return { count: all.length, first: all[0].ref };
    });

    expect(result.count).toBe(20);
    expect(result.first).toBe("LL-260805-T024");
  });

  test("round-trips a draft and clears it", async ({ page }) => {
    const result = await page.evaluate(() => {
      LL.store.setDraft({ vehicleId: "audi-q8", start: "2026-12-01", end: "2026-12-05", extraIds: ["child-seat"] });
      const saved = LL.store.getDraft();
      LL.store.clearDraft();
      return { saved, afterClear: LL.store.getDraft() };
    });

    expect(result.saved.vehicleId).toBe("audi-q8");
    expect(result.saved.extraIds).toEqual(["child-seat"]);
    expect(result.afterClear).toBeNull();
  });

  test("discards corrupt or wrong-version payloads instead of throwing", async ({ page }) => {
    const result = await page.evaluate(() => {
      localStorage.setItem(LL.store.KEY_DRAFT, "{not json");
      const corrupt = LL.store.getDraft();
      localStorage.setItem(LL.store.KEY_DRAFT, JSON.stringify({ version: 99, vehicleId: "x" }));
      const future = LL.store.getDraft();
      return { corrupt, future };
    });

    expect(result.corrupt).toBeNull();
    expect(result.future).toBeNull();
  });

  test("generates references in the documented format", async ({ page }) => {
    const refs = await page.evaluate(() =>
      Array.from({ length: 40 }, () => LL.store.makeReference())
    );

    refs.forEach((r) => expect(r).toMatch(/^LL-\d{6}-[A-Z0-9]{4}$/));
    // Ambiguous glyphs are excluded from the alphabet on purpose.
    refs.forEach((r) => expect(r.slice(-4)).not.toMatch(/[IO01]/));
  });
});
