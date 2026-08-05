/* ============================================================
   fleet.html — listings, filters and shareable filter state.

   Everything on this page derives from js/data.js. The filter
   state lives in the URL, so a filtered view can be bookmarked,
   shared, and survives the back button.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var fleet = LL.fleet;
  var render = LL.render;

  var root = u.$("[data-fleet]");
  if (!root) return;

  var listEl   = u.$("[data-fleet-list]", root);
  var emptyEl  = u.$("[data-fleet-empty]", root);
  var countEl  = u.$("[data-fleet-count]", root);
  var resetEl  = u.$("[data-filter-reset]", root);
  var priceEl  = u.$("[data-filter-price]", root);
  var pickupEl = u.$("#f-pickup", root);
  var returnEl = u.$("#f-return", root);
  var noteEl   = u.$("[data-fleet-note]", root);

  /* ------------------------------------------------ CHIP SETUP */

  var CHIP_GROUPS = {
    brand: function () {
      // Only brands actually represented in the fleet.
      var present = {};
      fleet.all().forEach(function (v) { present[v.brand] = true; });
      return global.LL_DATA.brands
        .filter(function (b) { return present[b.id]; })
        .map(function (b) { return { value: b.id, label: b.label }; });
    },
    category: function () {
      var present = {};
      fleet.all().forEach(function (v) { present[v.category] = true; });
      return global.LL_DATA.categories
        .filter(function (c) { return present[c.id]; })
        .map(function (c) { return { value: c.id, label: c.label }; });
    },
    seats: function () {
      var seen = {};
      fleet.all().forEach(function (v) { seen[v.seats] = true; });
      return Object.keys(seen)
        .map(Number)
        .sort(function (a, b) { return a - b; })
        .map(function (n) { return { value: String(n), label: n + " seats" }; });
    }
  };

  var buildChips = function () {
    Object.keys(CHIP_GROUPS).forEach(function (group) {
      var container = u.$('[data-chip-group="' + group + '"]', root);
      if (!container) return;
      container.textContent = "";

      CHIP_GROUPS[group]().forEach(function (item) {
        var btn = document.createElement("button");
        btn.className = "chip";
        btn.type = "button";
        btn.setAttribute("data-group", group);
        btn.setAttribute("data-value", item.value);
        btn.setAttribute("aria-pressed", "false");
        btn.textContent = item.label;
        container.appendChild(btn);
      });
    });
  };

  var chips = function () { return u.$$(".chip", root); };

  /* ---------------------------------------------------- STATE */

  var readState = function () {
    var active = { brand: [], category: [], seats: [] };
    chips().forEach(function (c) {
      if (c.getAttribute("aria-pressed") === "true") {
        active[c.dataset.group].push(c.dataset.value);
      }
    });

    return {
      brands: active.brand,
      categories: active.category,
      seats: active.seats,
      maxPrice: priceEl && priceEl.value ? parseInt(priceEl.value, 10) : NaN,
      pickup: pickupEl ? pickupEl.value : "",
      ret: returnEl ? returnEl.value : ""
    };
  };

  /** Apply inbound URL params to the controls. Runs once, on load. */
  var applyStateFromUrl = function () {
    var p = u.params();

    var setGroup = function (group, raw) {
      if (!raw) return;
      var wanted = raw.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      chips().forEach(function (c) {
        if (c.dataset.group !== group) return;
        if (wanted.indexOf(c.dataset.value) > -1) c.setAttribute("aria-pressed", "true");
      });
    };

    setGroup("brand", p.get("brand"));
    setGroup("category", p.get("category"));
    setGroup("seats", p.get("seats"));

    if (priceEl && p.get("maxPrice")) {
      // Only accept a value the select actually offers.
      var wanted = p.get("maxPrice");
      var match = u.$$("option", priceEl).some(function (o) { return o.value === wanted; });
      if (match) priceEl.value = wanted;
    }

    // Ignore dates that are malformed or already past.
    var pickup = u.fromISO(p.get("pickup"));
    var ret = u.fromISO(p.get("return"));
    if (pickupEl && pickup && pickup >= u.today()) pickupEl.value = u.toISO(pickup);
    if (returnEl && ret && pickup && ret > pickup) returnEl.value = u.toISO(ret);
  };

  /** Mirror state back to the URL so the view is shareable. */
  var writeStateToUrl = function (state) {
    var query = u.buildQuery({
      brand: state.brands,
      category: state.categories,
      seats: state.seats,
      maxPrice: isNaN(state.maxPrice) ? "" : state.maxPrice,
      pickup: state.pickup,
      "return": state.ret
    });

    var url = global.location.pathname + query + global.location.hash;
    global.history.replaceState(null, "", url);
  };

  /* -------------------------------------------------- RENDER */

  var toModel = function (v) {
    var q = u.buildQuery({
      id: v.id,
      pickup: pickupEl ? pickupEl.value : "",
      "return": returnEl ? returnEl.value : ""
    });
    var href = "vehicle.html" + q;
    var out = v.status === "unavailable";

    return {
      id: v.id,
      name: v.name,
      href: href,
      viewLabel: "View the " + v.name,
      categoryLabel: fleet.categoryLabel(v.category),
      statusLabel: fleet.statusLabel(v),
      // .tag is the one 9999px element in the system.
      statusClass: "tag" +
        (v.status === "limited" ? " tag--limited" : "") +
        (out ? " tag--out" : ""),
      rate: u.money.format(v.rateDaily),
      seats: String(v.seats),
      transmission: v.transmission,
      included: v.includedKm + " km / day",
      secondaryHref: out ? "contact.html" : href + (q ? "&" : "?") + "book=1#availability",
      secondaryLabel: out ? "Join Waitlist" : "Check Availability",
      image: v.images.card
    };
  };

  var describeCount = function (n, state) {
    var base = u.pluralise(n, "vehicle");
    if (state.pickup && state.ret) return base + " available";
    return base;
  };

  var apply = function (options) {
    var state = readState();
    var start = u.fromISO(state.pickup);
    var end = u.fromISO(state.ret);

    // A half-filled or backwards date range filters nothing rather than
    // silently emptying the page while someone is still typing.
    var datesUsable = !!(start && end && end > start);

    var matches = fleet.filter({
      brands: state.brands,
      categories: state.categories,
      seats: state.seats,
      maxPrice: state.maxPrice,
      start: datesUsable ? start : null,
      end: datesUsable ? end : null
    });

    render.list(listEl, "tpl-vehicle-row", matches.map(toModel), function (el) {
      // Rows are injected after the reveal observer has run, so show them.
      el.classList.add("is-visible");
    });

    if (countEl) countEl.textContent = describeCount(matches.length, datesUsable ? state : {});
    if (emptyEl) emptyEl.hidden = matches.length !== 0;

    if (noteEl) {
      noteEl.textContent = datesUsable
        ? "Showing vehicles free for the whole of " + u.formatDate(start) + " – " + u.formatDate(end) + "."
        : "Set both dates to filter by real availability. Each vehicle has its own booked-out days.";
    }

    if (!options || options.pushUrl !== false) writeStateToUrl(state);
  };

  /* --------------------------------------------------- EVENTS */

  var bind = function () {
    root.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (chip && root.contains(chip)) {
        chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") === "true" ? "false" : "true");
        apply();
      }
    });

    if (priceEl) priceEl.addEventListener("change", function () { apply(); });

    [pickupEl, returnEl].forEach(function (el) {
      if (el) el.addEventListener("change", function () { apply(); });
    });

    // Keep the return date from ever preceding the pickup date.
    if (pickupEl && returnEl) {
      pickupEl.min = u.toISO(u.today());
      var syncMin = function () {
        var start = u.fromISO(pickupEl.value);
        returnEl.min = start ? u.toISO(u.addDays(start, 1)) : u.toISO(u.addDays(u.today(), 1));
        if (start && returnEl.value && u.fromISO(returnEl.value) <= start) returnEl.value = "";
      };
      pickupEl.addEventListener("change", syncMin);
      syncMin();
    }

    if (resetEl) {
      resetEl.addEventListener("click", function () {
        chips().forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
        if (priceEl) priceEl.value = "";
        if (pickupEl) pickupEl.value = "";
        if (returnEl) returnEl.value = "";
        apply();
      });
    }
  };

  buildChips();
  applyStateFromUrl();
  bind();
  apply({ pushUrl: false });
})(window);
