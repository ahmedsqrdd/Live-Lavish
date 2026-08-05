/* ============================================================
   vehicle.html — one page, the whole fleet.

   The vehicle comes from ?id=. Previously this page was hard-coded
   to the Range Rover Sport and every "View Vehicle" link in the
   site pointed at it regardless of which car had been clicked.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var fleet = LL.fleet;
  var pricing = LL.pricing;
  var render = LL.render;
  var store = LL.store;

  var bodyEl = u.$("[data-vehicle-body]");
  var missingEl = u.$("[data-vehicle-missing]");
  if (!bodyEl && !missingEl) return;

  var params = u.params();
  var vehicle = fleet.byId(params.get("id"));

  /* --------------------------------------------- UNKNOWN ID */
  if (!vehicle) {
    if (missingEl) missingEl.hidden = false;
    if (bodyEl) bodyEl.remove();
    document.title = "Vehicle not found — Live Lavish";
    document.body.classList.remove("has-sticky-cta");
    return;
  }

  if (missingEl) missingEl.remove();
  bodyEl.hidden = false;

  /* ------------------------------------------------ HEADER */

  document.title = vehicle.name + " — Live Lavish";
  var descEl = u.$('meta[name="description"]');
  if (descEl) descEl.setAttribute("content", vehicle.blurb);

  var text = {
    name: vehicle.name,
    year: String(vehicle.year),
    categoryLabel: fleet.categoryLabel(vehicle.category),
    rate: u.money.format(vehicle.rateDaily),
    ratePerDay: u.money.format(vehicle.rateDaily) + " / day",
    statusLabel: fleet.statusLabel(vehicle),
    about: vehicle.about,
    aboutNote: vehicle.aboutNote,
    minimumCopy: u.titleCase(u.pluralise(vehicle.minDays, "day")) +
      " for this vehicle. Weekly rates apply automatically from seven days and monthly rates from 28 days."
  };

  u.$$("[data-v]").forEach(function (el) {
    var key = el.getAttribute("data-v");
    if (key in text) el.textContent = text[key];
  });

  var stickyEl = u.$("[data-sticky-cta]");
  if (stickyEl) stickyEl.hidden = false;

  /* ----------------------------------------------- GALLERY */

  var galleryMain = u.$("[data-gallery-main]");
  var galleryThumbs = u.$("[data-gallery-thumbs]");
  var gallery = vehicle.images.gallery;

  if (galleryMain) {
    var mainImg = document.createElement("img");
    mainImg.className = "media__img";
    mainImg.src = gallery[0].src;
    mainImg.alt = gallery[0].alt;
    mainImg.loading = "eager";

    var mainSlot = document.createElement("span");
    mainSlot.className = "media__slot";
    var b = document.createElement("b");
    b.textContent = gallery[0].src;
    mainSlot.appendChild(b);
    mainSlot.appendChild(document.createTextNode("2400 × 1350 · hero shot, three-quarter front"));

    galleryMain.appendChild(mainImg);
    galleryMain.appendChild(mainSlot);
  }

  if (galleryThumbs) {
    // A single-image vehicle gets no thumbnail strip rather than a row of one.
    if (gallery.length < 2) {
      galleryThumbs.remove();
    } else {
      gallery.forEach(function (image, i) {
        var btn = document.createElement("button");
        btn.className = "gallery__thumb";
        btn.type = "button";
        btn.setAttribute("aria-selected", i === 0 ? "true" : "false");
        btn.setAttribute("data-src", image.src);
        btn.setAttribute("aria-label", "Show image " + (i + 1) + " of " + gallery.length);
        btn.appendChild(render.media(image, "3 / 2", { showPath: false }));

        btn.addEventListener("click", function () {
          if (!mainImg) return;
          mainImg.classList.remove("is-missing");
          mainImg.src = image.src;
          mainImg.alt = image.alt;
          u.$$(".gallery__thumb", galleryThumbs).forEach(function (t) {
            t.setAttribute("aria-selected", "false");
          });
          btn.setAttribute("aria-selected", "true");
        });

        galleryThumbs.appendChild(btn);
      });
    }
  }

  var galleryNote = u.$("[data-gallery-note]");
  if (galleryNote) {
    galleryNote.textContent = gallery.length > 1
      ? "Photography of the actual vehicle. Each slot shows the file path it loads from."
      : "Further photography of this vehicle is being shot. The slot shows the path to drop it into.";
  }

  /* --------------------------------------- SPECS & POLICIES */

  var specList = u.$("[data-spec-list]");
  if (specList) {
    specList.textContent = "";
    vehicle.specs.forEach(function (spec) {
      var cell = document.createElement("div");
      var k = document.createElement("span");
      k.className = "spec__k";
      k.textContent = spec.k;
      var v = document.createElement("span");
      v.className = "spec__v";
      v.textContent = spec.v;
      cell.appendChild(k);
      cell.appendChild(v);
      specList.appendChild(cell);
    });
  }

  var policyList = u.$("[data-policy-list]");
  if (policyList) {
    policyList.textContent = "";
    global.LL_DATA.policies.forEach(function (p) {
      var li = document.createElement("li");
      var h = document.createElement("h3");
      h.className = "t-body";
      h.textContent = p.title;
      var body = document.createElement("p");
      body.className = "t-body-sm muted";

      // The two policies that vary by vehicle are personalised here rather
      // than duplicated per-vehicle in the data.
      if (p.title === "Security deposit") {
        body.textContent = u.money.format(vehicle.deposit) + " " + p.body.charAt(0).toLowerCase() + p.body.slice(1);
      } else if (p.title === "Minimum hire") {
        body.textContent = text.minimumCopy;
      } else if (p.title === "Included kilometres") {
        body.textContent = p.body.replace("200 km", vehicle.includedKm + " km");
      } else {
        body.textContent = p.body;
      }

      li.appendChild(h);
      li.appendChild(body);
      policyList.appendChild(li);
    });
  }

  /* ------------------------------------- SIMILAR VEHICLES -- */

  var similarList = u.$("[data-similar-list]");
  if (similarList) {
    render.list(similarList, "tpl-similar", fleet.similar(vehicle, 2).map(function (v) {
      return {
        href: "vehicle.html?id=" + encodeURIComponent(v.id),
        name: v.name,
        categoryLabel: fleet.categoryLabel(v.category),
        meta: u.money.format(v.rateDaily) + " per day · " + u.pluralise(v.seats, "seat"),
        image: v.images.card
      };
    }), function (el, model, i) {
      el.classList.add("is-visible");
      if (i > 0) el.setAttribute("data-delay", "120");
    });
  }

  /* ------------------------------------------ BOOKING PANEL */

  var panel = u.$("[data-calendar]");
  if (!panel) return;

  var extrasList = u.$("[data-extras-list]", panel);
  var pickupSelect = u.$("[data-pickup-point]", panel);

  var out = {
    dates:      u.$("[data-out-dates]", panel),
    days:       u.$("[data-out-days]", panel),
    hire:       u.$("[data-out-hire]", panel),
    tier:       u.$("[data-out-tier]", panel),
    tierLine:   u.$("[data-out-tier-line]", panel),
    extras:     u.$("[data-out-extras]", panel),
    pickup:     u.$("[data-out-pickup]", panel),
    pickupLine: u.$("[data-out-pickup-line]", panel),
    total:      u.$("[data-out-total]", panel),
    deposit:    u.$("[data-out-deposit]", panel),
    cta:        u.$("[data-out-cta]", panel),
    note:       u.$("[data-out-note]", panel)
  };

  /* Extras are rendered from data so the vehicle page and booking page
     can no longer offer different lists, as they used to. */
  if (extrasList) {
    extrasList.textContent = "";
    global.LL_DATA.extras.forEach(function (x) {
      var label = document.createElement("label");
      label.className = "extra";

      var input = document.createElement("input");
      input.type = "checkbox";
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

  if (pickupSelect) {
    render.options(pickupSelect, global.LL_DATA.pickupPoints.map(function (p) {
      return {
        value: p.id,
        label: p.label + (p.surcharge ? " (+" + u.money.format(p.surcharge) + ")" : "")
      };
    }), { selected: global.LL_DATA.pickupPoints[0].id });
  }

  var selectedExtras = function () {
    return u.$$("[data-extra]", panel)
      .filter(function (i) { return i.checked; })
      .map(function (i) { return i.value; });
  };

  var calendar = null;

  var update = function () {
    var sel = calendar ? calendar.getSelection() : { start: null, end: null };

    var q = pricing.quote({
      vehicle: vehicle,
      start: sel.start,
      end: sel.end,
      extraIds: selectedExtras(),
      pickupPointId: pickupSelect ? pickupSelect.value : ""
    });

    out.deposit.textContent = u.money.format(q.deposit);

    if (!sel.start) {
      out.dates.textContent = "Select a pickup date";
    } else if (!sel.end) {
      out.dates.textContent = u.formatDate(sel.start) + " – …";
    } else {
      out.dates.textContent = u.formatDate(sel.start) + " – " + u.formatDate(sel.end);
    }

    var priced = q.days > 0;
    out.days.textContent = priced ? u.pluralise(q.days, "day") : "—";
    out.hire.textContent = priced ? u.money.format(q.hire) : "—";
    out.extras.textContent = q.extrasTotal ? u.money.format(q.extrasTotal) : "—";
    out.total.textContent = priced ? u.money.format(q.total) : "—";

    if (out.tierLine) {
      out.tierLine.hidden = !q.tier;
      if (q.tier) out.tier.textContent = q.tier.label;
    }

    if (out.pickupLine) {
      out.pickupLine.hidden = !q.pickupSurcharge;
      if (q.pickupSurcharge) out.pickup.textContent = u.money.format(q.pickupSurcharge);
    }

    if (vehicle.status === "unavailable") {
      out.cta.disabled = true;
      out.cta.textContent = "Join the waitlist";
      out.cta.disabled = false;
      return;
    }

    out.cta.disabled = !q.valid;
    out.cta.textContent = q.valid ? "Continue to booking" : pricing.reasonMessage(q);
  };

  /* Dates arriving from the fleet page are honoured only if they are
     genuinely bookable for this vehicle. */
  var inbound = { start: u.fromISO(params.get("pickup")), end: u.fromISO(params.get("return")) };
  var seed = { start: null, end: null };
  if (inbound.start && inbound.end && fleet.isRangeAvailable(vehicle, inbound.start, inbound.end)) {
    seed = inbound;
  } else if (inbound.start && fleet.isDayAvailable(vehicle, inbound.start)) {
    seed = { start: inbound.start, end: null };
  }

  calendar = new LL.Calendar({
    root: panel,
    vehicleId: vehicle.id,
    start: seed.start,
    end: seed.end,
    onChange: update
  });

  u.$$("[data-extra]", panel).forEach(function (input) {
    input.addEventListener("change", update);
  });
  if (pickupSelect) pickupSelect.addEventListener("change", update);

  out.cta.addEventListener("click", function () {
    if (vehicle.status === "unavailable") {
      global.location.href = "contact.html?id=" + encodeURIComponent(vehicle.id);
      return;
    }
    if (out.cta.disabled) return;

    var sel = calendar.getSelection();
    var extraIds = selectedExtras();
    var pickupPointId = pickupSelect ? pickupSelect.value : "";

    // The URL is the shareable truth; the draft covers arriving at
    // booking.html some other way (the "Book Now" link in the nav).
    store.setDraft({
      vehicleId: vehicle.id,
      start: u.toISO(sel.start),
      end: u.toISO(sel.end),
      extraIds: extraIds,
      pickupPointId: pickupPointId
    });

    global.location.href = "booking.html" + u.buildQuery({
      id: vehicle.id,
      pickup: u.toISO(sel.start),
      "return": u.toISO(sel.end),
      extras: extraIds,
      pickupPoint: pickupPointId
    });
  });

  if (out.note && vehicle.status === "unavailable") {
    out.note.textContent = "This vehicle is out of the hire fleet. Join the waitlist and we will contact you when it returns.";
  }

  update();

  // Deep link from the fleet page's "Check Availability" button.
  if (params.get("book") && global.location.hash !== "#availability") {
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
})(window);
