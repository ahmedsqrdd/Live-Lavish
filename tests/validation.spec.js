const { test, expect } = require("@playwright/test");

/**
 * Before this work both forms carried `novalidate` and a data-mock-form
 * handler that simply hid the form — every `required` attribute was inert
 * and any input at all "submitted successfully".
 */

test.describe("contact form", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/contact.html");
  });

  test("an empty submit is blocked, summarised and focused", async ({ page }) => {
    await page.getByRole("button", { name: "Send enquiry" }).click();

    const summary = page.locator("[data-error-summary]");
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();

    // Name, email and message are all required.
    await expect(summary.locator("li")).toHaveCount(3);

    await expect(page.locator("#c-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#contact-success")).toBeHidden();
    await expect(page.locator("#contact-form")).toBeVisible();
  });

  test("the error message is wired to the field for screen readers", async ({ page }) => {
    await page.getByRole("button", { name: "Send enquiry" }).click();

    const describedBy = await page.locator("#c-name").getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();

    const message = page.locator(`#${describedBy.split(" ")[0]}`);
    await expect(message).toBeVisible();
    await expect(message).toHaveText("Enter your full name");
  });

  test("a summary link moves focus to its field", async ({ page }) => {
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await page.locator("[data-error-summary] a").first().click();
    await expect(page.locator("#c-name")).toBeFocused();
  });

  test("rejects a malformed email", async ({ page }) => {
    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@nope");
    await page.locator("#c-msg").fill("Looking for an SUV for four days in October.");

    await page.getByRole("button", { name: "Send enquiry" }).click();

    await expect(page.locator("#c-email")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#c-email-error")).toContainText("valid email address");
    await expect(page.locator("#contact-success")).toBeHidden();
  });

  test("rejects a phone number that isn't one, but allows an empty phone", async ({ page }) => {
    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@example.com");
    await page.locator("#c-msg").fill("Looking for an SUV for four days in October.");
    await page.locator("#c-phone").fill("call me maybe");

    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("#c-phone")).toHaveAttribute("aria-invalid", "true");

    await page.locator("#c-phone").fill("");
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("#contact-success")).toBeVisible();
  });

  test("rejects a message that is too short to act on", async ({ page }) => {
    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@example.com");
    await page.locator("#c-msg").fill("car pls");

    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("#c-msg-error")).toContainText("a little more detail");
  });

  test("accepts valid input and shows the success panel", async ({ page }) => {
    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@example.com");
    await page.locator("#c-phone").fill("+61 400 000 000");
    await page.locator("#c-vehicle").selectOption("porsche-macan");
    await page.locator("#c-msg").fill("Looking for the Macan for four days in October.");

    await page.getByRole("button", { name: "Send enquiry" }).click();

    const success = page.locator("#contact-success");
    await expect(success).toBeVisible();
    await expect(success).toBeFocused();
    await expect(success).toContainText("Porsche Macan");
    await expect(success).toContainText("alex@example.com");
    await expect(page.locator("#contact-form")).toBeHidden();
  });

  test("clears an error as soon as the field is fixed", async ({ page }) => {
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("#c-name")).toHaveAttribute("aria-invalid", "true");

    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-name").blur();

    await expect(page.locator("#c-name")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("does not scold before the first submit attempt", async ({ page }) => {
    await page.locator("#c-name").click();
    await page.locator("#c-email").click();     // leaves name empty, on blur

    await expect(page.locator("#c-name")).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("[data-error-summary]")).toBeHidden();
  });

  test("the waitlist link prefills the vehicle and a message", async ({ page }) => {
    await page.goto("/contact.html?id=audi-q8");

    await expect(page.locator("#c-vehicle")).toHaveValue("audi-q8");
    await expect(page.locator("#c-msg")).toHaveValue(/waitlist for the Audi Q8/);
  });
});

test.describe("booking form", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/booking.html");
  });

  test("an empty submit is blocked with one error per required field", async ({ page }) => {
    await page.getByRole("button", { name: "Request booking" }).click();

    const summary = page.locator("[data-error-summary]");
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();

    // vehicle, pickup, return, name, email, phone — pickupPoint defaults.
    await expect(summary.locator("li")).toHaveCount(6);
    await expect(page).toHaveURL(/booking\.html/);
  });

  test("rejects a hire shorter than the vehicle's minimum", async ({ page }) => {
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

    await page.locator("#b-vehicle").selectOption("range-rover-sport");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);
    await page.locator("#b-name").fill("Alex Fraser");
    await page.locator("#b-email").fill("alex@example.com");
    await page.locator("#b-phone").fill("+61 400 000 000");

    await page.getByRole("button", { name: "Request booking" }).click();

    await expect(page.locator("#b-return-error")).toContainText("Minimum hire");
    await expect(page).toHaveURL(/booking\.html/);
  });

  test("rejects dates the vehicle isn't free for", async ({ page }) => {
    const range = await page.evaluate(() => {
      const blackout = LL.fleet.upcomingBlackouts("range-rover-sport")[0];
      return {
        start: LL.util.toISO(LL.util.addDays(blackout, -1)),
        end: LL.util.toISO(LL.util.addDays(blackout, 2))
      };
    });

    await page.locator("#b-vehicle").selectOption("range-rover-sport");
    await page.locator("#b-pickup").fill(range.start);
    await page.locator("#b-return").fill(range.end);
    await page.locator("#b-name").fill("Alex Fraser");
    await page.locator("#b-email").fill("alex@example.com");
    await page.locator("#b-phone").fill("+61 400 000 000");

    await page.getByRole("button", { name: "Request booking" }).click();

    await expect(page.locator("#b-return-error")).toContainText("isn't available");
  });

  test("the withdrawn vehicle is present but not selectable", async ({ page }) => {
    const option = page.locator('#b-vehicle option[value="audi-q8"]');
    await expect(option).toHaveText(/unavailable/);
    await expect(option).toBeDisabled();
  });

  test("the live quote updates as the form is filled", async ({ page }) => {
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

    await expect(page.locator("[data-quote-total]")).toHaveText("—");

    await page.locator("#b-vehicle").selectOption("mercedes-c-class");
    await page.locator("#b-pickup").fill(start);
    await page.locator("#b-return").fill(end);

    await expect(page.locator("[data-quote-vehicle]")).toHaveText("Mercedes-Benz C-Class");
    await expect(page.locator("[data-quote-days]")).toHaveText("4 days");
    await expect(page.locator("[data-quote-total]")).toHaveText("$1,156");
    await expect(page.locator("[data-quote-deposit]")).toHaveText("$1,500");
  });
});

test.describe("the form must not move under the pointer", () => {
  /**
   * Regression guard. Both the field message and the error summary used to
   * collapse during live re-validation on blur. Fixing your last error and
   * clicking Send moved the button up between mousedown and mouseup, so the
   * click landed on nothing and the form silently did not submit.
   */

  test("fixing the last error and clicking send actually submits", async ({ page }) => {
    await page.goto("/contact.html");

    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@example.com");
    await page.locator("#c-msg").fill("Looking for an SUV for four days in October.");
    await page.locator("#c-phone").fill("not a phone number");

    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.locator("#c-phone")).toHaveAttribute("aria-invalid", "true");

    // Fix it and go straight for the button — no intermediate blur.
    await page.locator("#c-phone").fill("+61 400 000 000");
    await page.getByRole("button", { name: "Send enquiry" }).click();

    await expect(page.locator("#contact-success")).toBeVisible();

    // And the button must not have jumped while that happened.
    await page.goto("/contact.html");
    await page.locator("#c-name").fill("Alex Fraser");
    await page.locator("#c-email").fill("alex@example.com");
    await page.locator("#c-msg").fill("Looking for an SUV for four days in October.");
    await page.locator("#c-phone").fill("not a phone number");
    await page.getByRole("button", { name: "Send enquiry" }).click();

    /* Measured against the document, not the viewport — focusing the error
       summary scrolls the page, which would swamp the thing being measured. */
    const buttonTop = () => page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.textContent.includes("Send"));
      return Math.round(b.getBoundingClientRect().top + window.scrollY);
    });

    const withError = await buttonTop();
    await page.locator("#c-phone").fill("+61 400 000 000");
    await page.locator("#c-phone").blur();
    const afterFix = await buttonTop();

    expect(Math.abs(afterFix - withError), "submit button moved when the error cleared").toBeLessThan(2);
  });

  test("the summary stays put until the next submit", async ({ page }) => {
    await page.goto("/booking.html");

    await page.getByRole("button", { name: "Request booking" }).click();
    const summary = page.locator("[data-error-summary]");
    await expect(summary).toBeVisible();

    // Fixing fields live must not collapse the summary mid-interaction.
    await page.locator("#b-name").fill("Alex Fraser");
    await page.locator("#b-email").fill("alex@example.com");
    await page.locator("#b-phone").fill("+61 400 000 000");
    await page.locator("#b-phone").blur();

    await expect(summary).toBeVisible();
  });
});
