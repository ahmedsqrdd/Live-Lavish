/* ============================================================
   confirmation.html — renders the booking saved under ?ref=.

   A real URL rather than an in-page swap: it is back-button safe,
   can be re-opened later, and is far easier to test.

   Bookings live in this browser only. When the reference can't be
   found the page says so plainly and offers a route forward — it
   never renders blank or throws.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var store = LL.store;

  var bodyEl = u.$("[data-confirm-body]");
  var missingEl = u.$("[data-confirm-missing]");
  if (!bodyEl && !missingEl) return;

  var ref = (u.params().get("ref") || "").trim();
  var booking = ref ? store.bookingByRef(ref) : null;

  var showMissing = function (reason) {
    if (missingEl) {
      missingEl.hidden = false;
      var reasonEl = u.$("[data-confirm-missing-reason]", missingEl);
      if (reasonEl && reason) reasonEl.textContent = reason;
    }
    if (bodyEl) bodyEl.remove();
  };

  if (!booking) {
    showMissing(
      !ref
        ? "This page needs a booking reference. If you have one, contact us and quote it and we'll pick up where you left off."
        : !store.available
          ? "This browser has storage disabled, so we can't look up reference " + ref +
            ". Contact us and quote it and we'll find your request."
          : "We can't find reference " + ref + " in this browser. Requests are saved on the device that made them, so a different device, browser or a cleared history will lose the record. Contact us and quote it."
    );
    return;
  }

  if (missingEl) missingEl.remove();
  bodyEl.hidden = false;

  document.title = booking.ref + " — Live Lavish";

  var start = u.fromISO(booking.dates.pickup);
  var end = u.fromISO(booking.dates["return"]);

  var text = {
    ref: booking.ref,
    vehicleName: booking.vehicle.name,
    dates: u.formatDate(start) + " – " + u.formatDate(end),
    days: u.pluralise(booking.dates.days, "day"),
    statusLabel: "Awaiting confirmation",
    hire: u.money.format(booking.totals.hire),
    tier: booking.tier || "—",
    total: u.money.format(booking.totals.total),
    deposit: u.money.format(booking.totals.deposit),
    pickupLabel: booking.pickupPoint ? booking.pickupPoint.label : "Sydney CBD studio",
    pickupSurcharge: u.money.format(booking.totals.pickup || 0),
    customerName: booking.customer.name,
    customerEmail: booking.customer.email,
    customerPhone: booking.customer.phone,
    customerNotes: booking.customer.notes || ""
  };

  u.$$("[data-c]").forEach(function (el) {
    var key = el.getAttribute("data-c");
    if (key in text) el.textContent = text[key];
  });

  /* -------------------------------------------- CONDITIONALS */

  var tierLine = u.$("[data-tier-line]");
  if (tierLine) tierLine.hidden = !booking.tier;

  var pickupLine = u.$("[data-pickup-line]");
  if (pickupLine) pickupLine.hidden = !booking.totals.pickup;

  var notesBlock = u.$("[data-notes-block]");
  if (notesBlock) notesBlock.hidden = !booking.customer.notes;

  var extrasBlock = u.$("[data-extras-block]");
  var extrasLines = u.$("[data-extras-lines]");
  if (extrasBlock && extrasLines) {
    var lines = booking.extras || [];
    extrasBlock.hidden = !lines.length;

    lines.forEach(function (line) {
      var row = document.createElement("div");
      row.className = "summary__line";

      var label = document.createElement("span");
      label.className = "muted";
      label.textContent = line.label + (line.per === "day" ? " × " + booking.dates.days : "");

      var amount = document.createElement("span");
      amount.textContent = u.money.format(line.amount);

      row.appendChild(label);
      row.appendChild(amount);
      extrasLines.appendChild(row);
    });
  }

  /* Be honest about where this record actually lives. */
  var storageNote = u.$("[data-storage-note]");
  if (storageNote) {
    storageNote.textContent = store.available
      ? "Saved in this browser so you can return to it. In the live site this request also reaches the team by email."
      : "This browser can't save the request, so it will be lost when you close the tab. Note your reference now.";
  }

  /* Make the "Call us" action a real tel: link from the one source of truth. */
  var phoneLink = u.$("[data-site-phone]");
  if (phoneLink) {
    phoneLink.href = global.LL_DATA.site.phoneHref;
    phoneLink.textContent = "Call " + global.LL_DATA.site.phone;
  }
})(window);
