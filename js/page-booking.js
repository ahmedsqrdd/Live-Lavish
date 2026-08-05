/* ============================================================
   booking.html — prefill, live quote, validation, persistence.

   Arrives here either from a vehicle page (URL params, plus a
   draft as backup) or cold from the nav. Submitting writes a real
   booking record and hands off to confirmation.html.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var fleet = LL.fleet;
  var pricing = LL.pricing;
  var store = LL.store;
  var render = LL.render;

  var form = u.$("[data-booking-form]");
  if (!form) return;

  var els = {
    vehicle:  form.elements.vehicle,
    pickup:   form.elements.pickup,
    ret:      form.elements["return"],
    name:     form.elements.name,
    email:    form.elements.email,
    phone:    form.elements.phone,
    pickupPoint: form.elements.pickupPoint,
    notes:    form.elements.notes
  };

  var extrasList = u.$("[data-extras-list]", form);

  var quoteEls = {
    panel:      u.$("[data-quote-panel]"),
    vehicle:    u.$("[data-quote-vehicle]"),
    dates:      u.$("[data-quote-dates]"),
    days:       u.$("[data-quote-days]"),
    hire:       u.$("[data-quote-hire]"),
    tier:       u.$("[data-quote-tier]"),
    tierLine:   u.$("[data-quote-tier-line]"),
    extras:     u.$("[data-quote-extras]"),
    pickup:     u.$("[data-quote-pickup]"),
    pickupLine: u.$("[data-quote-pickup-line]"),
    total:      u.$("[data-quote-total]"),
    deposit:    u.$("[data-quote-deposit]"),
    note:       u.$("[data-quote-note]")
  };

  /* ------------------------------------------------- OPTIONS */

  render.options(els.vehicle, fleet.all().map(function (v) {
    return {
      value: v.id,
      label: v.name + " — " + u.money.format(v.rateDaily) + "/day" +
             (v.status === "unavailable" ? " (unavailable)" : ""),
      disabled: v.status === "unavailable"
    };
  }), { placeholder: "Select a vehicle" });

  render.options(els.pickupPoint, global.LL_DATA.pickupPoints.map(function (p) {
    return {
      value: p.id,
      label: p.label + (p.surcharge ? " (+" + u.money.format(p.surcharge) + ")" : "")
    };
  }), { selected: global.LL_DATA.pickupPoints[0].id });

  if (extrasList) {
    extrasList.textContent = "";
    global.LL_DATA.extras.forEach(function (x) {
      var label = document.createElement("label");
      label.className = "extra";

      var input = document.createElement("input");
      input.type = "checkbox";
      input.name = "extras";
      input.value = x.id;
      input.setAttribute("data-extra", x.id);

      var name = document.createElement("span");
      name.textContent = x.label;

      var price = document.createElement("span");
      price.className = "muted";
      price.textContent = u.money.format(x.price) + (x.per === "day" ? " / day" : "");

      label.appendChild(input);
      label.appendChild(name);
      label.appendChild(price);
      extrasList.appendChild(label);
    });
  }

  /* ------------------------------------------------- PREFILL */
  /* The URL is authoritative; the draft only fills what the URL
     doesn't carry, so a shared link always wins over stale state. */

  var params = u.params();
  var draft = store.getDraft() || {};

  var pick = function (fromUrl, fromDraft) {
    return fromUrl || fromDraft || "";
  };

  var seed = {
    vehicleId: pick(params.get("id"), draft.vehicleId),
    pickup: pick(params.get("pickup"), draft.start),
    ret: pick(params.get("return"), draft.end),
    pickupPoint: pick(params.get("pickupPoint"), draft.pickupPointId),
    extras: params.get("extras")
      ? params.get("extras").split(",").filter(Boolean)
      : (draft.extraIds || [])
  };

  if (seed.vehicleId && fleet.byId(seed.vehicleId)) els.vehicle.value = seed.vehicleId;

  var seedStart = u.fromISO(seed.pickup);
  var seedEnd = u.fromISO(seed.ret);
  if (seedStart && seedStart >= u.today()) els.pickup.value = u.toISO(seedStart);
  if (seedEnd && seedStart && seedEnd > seedStart) els.ret.value = u.toISO(seedEnd);

  if (seed.pickupPoint && fleet.pickupPointById(seed.pickupPoint)) {
    els.pickupPoint.value = seed.pickupPoint;
  }

  seed.extras.forEach(function (id) {
    var input = u.$('[data-extra="' + id + '"]', form);
    if (input) input.checked = true;
  });

  /* Stop the native picker offering dates that can never be valid. */
  els.pickup.min = u.toISO(u.today());
  var syncReturnMin = function () {
    var start = u.fromISO(els.pickup.value);
    els.ret.min = u.toISO(u.addDays(start || u.today(), 1));
  };
  syncReturnMin();

  /* --------------------------------------------- LIVE QUOTE */

  var selectedExtras = function () {
    return u.$$("[data-extra]", form)
      .filter(function (i) { return i.checked; })
      .map(function (i) { return i.value; });
  };

  var currentQuote = function () {
    return pricing.quote({
      vehicleId: els.vehicle.value,
      start: u.fromISO(els.pickup.value),
      end: u.fromISO(els.ret.value),
      extraIds: selectedExtras(),
      pickupPointId: els.pickupPoint.value
    });
  };

  var renderQuote = function () {
    var q = currentQuote();
    var v = q.vehicle;

    quoteEls.vehicle.textContent = v ? v.name : "No vehicle selected";
    quoteEls.deposit.textContent = v ? u.money.format(q.deposit) : "—";

    var priced = q.days > 0 && !!v;
    quoteEls.dates.textContent = priced
      ? u.formatDate(q.start) + " – " + u.formatDate(q.end)
      : "—";
    quoteEls.days.textContent = priced ? u.pluralise(q.days, "day") : "—";
    quoteEls.hire.textContent = priced ? u.money.format(q.hire) : "—";
    quoteEls.extras.textContent = q.extrasTotal ? u.money.format(q.extrasTotal) : "—";
    quoteEls.total.textContent = priced ? u.money.format(q.total) : "—";

    quoteEls.tierLine.hidden = !q.tier;
    if (q.tier) quoteEls.tier.textContent = q.tier.label;

    quoteEls.pickupLine.hidden = !q.pickupSurcharge;
    if (q.pickupSurcharge) quoteEls.pickup.textContent = u.money.format(q.pickupSurcharge);

    quoteEls.note.textContent = q.valid
      ? "Estimate only. Nothing is charged here — we confirm availability before any payment."
      : (pricing.reasonMessage(q) || "Choose a vehicle and dates to see the estimate.");
  };

  ["change", "input"].forEach(function (evt) {
    form.addEventListener(evt, function (e) {
      if (e.target === els.pickup) syncReturnMin();
      renderQuote();
    });
  });

  renderQuote();

  /* -------------------------------------------- VALIDATION */

  var vehicleIds = fleet.all().map(function (v) { return v.id; });
  var pickupPointIds = global.LL_DATA.pickupPoints.map(function (p) { return p.id; });

  LL.validate.attach(form, {
    fields: {
      vehicle: [
        ["required", null, "Choose a vehicle"],
        ["oneOf", vehicleIds],
        ["custom", function (value) {
          var v = fleet.byId(value);
          return v && v.status === "unavailable"
            ? "That vehicle is out of the fleet — contact us to join the waitlist" : "";
        }]
      ],
      pickup: [
        ["required", null, "Choose a pickup date"],
        ["dateISO"],
        ["notPast"]
      ],
      "return": [
        ["required", null, "Choose a return date"],
        ["dateISO"],
        ["after", "pickup"],
        // The availability and minimum-hire checks live on the return date
        // because that is the field that completes the range.
        ["custom", function (value, theForm) {
          var start = u.fromISO(theForm.elements.pickup.value);
          var end = u.fromISO(value);
          var v = fleet.byId(theForm.elements.vehicle.value);
          if (!start || !end || !v || end <= start) return "";

          if (u.daysBetween(start, end) < v.minDays) {
            return "Minimum hire for the " + v.name + " is " + u.pluralise(v.minDays, "day");
          }
          if (!fleet.isRangeAvailable(v, start, end)) {
            return "The " + v.name + " isn't available for the whole of those dates";
          }
          return "";
        }]
      ],
      name: [
        ["required", null, "Enter your full name"],
        ["minLength", 2],
        ["maxLength", 80]
      ],
      email: [
        ["required", null, "Enter your email address"],
        ["email"],
        ["maxLength", 120]
      ],
      phone: [
        ["required", null, "Enter a phone number so we can confirm"],
        ["phone"]
      ],
      pickupPoint: [
        ["required", null, "Choose a pickup point"],
        ["oneOf", pickupPointIds]
      ],
      notes: [
        ["maxLength", 1000]
      ]
    },

    onValid: function (values) {
      var q = currentQuote();

      // Belt and braces: the field rules already cover this, but a booking
      // record must never be written from an invalid quote.
      if (!q.valid) { renderQuote(); return; }

      var record = {
        ref: store.makeReference(),
        createdAt: new Date().toISOString(),
        status: "requested",
        vehicle: {
          id: q.vehicle.id,
          name: q.vehicle.name,
          rateDaily: q.vehicle.rateDaily,
          effectiveRate: q.effectiveRate,
          deposit: q.deposit
        },
        dates: {
          pickup: u.toISO(q.start),
          "return": u.toISO(q.end),
          days: q.days
        },
        tier: q.tier ? q.tier.label : null,
        pickupPoint: q.pickupPoint
          ? { id: q.pickupPoint.id, label: q.pickupPoint.label, surcharge: q.pickupSurcharge }
          : null,
        extras: q.extraLines,
        totals: {
          hire: q.hire,
          extras: q.extrasTotal,
          pickup: q.pickupSurcharge,
          total: q.total,
          deposit: q.deposit
        },
        customer: {
          name: values.name,
          email: values.email,
          phone: values.phone,
          notes: values.notes || ""
        }
      };

      store.saveBooking(record);
      store.clearDraft();

      global.location.href = "confirmation.html?ref=" + encodeURIComponent(record.ref);
    }
  });
})(window);
