/* ============================================================
   index.html — featured fleet rows and the availability search.

   The search bar used to redirect to fleet.html and throw its
   inputs away. It now carries them through as query parameters
   that js/page-fleet.js reads back.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var fleet = LL.fleet;
  var render = LL.render;

  /* ------------------------------------------ FEATURED ROWS */

  var listEl = u.$("[data-featured-list]");
  if (listEl) {
    var models = fleet.featured(3).map(function (v) {
      return {
        name: v.name,
        href: "vehicle.html?id=" + encodeURIComponent(v.id),
        viewLabel: "View the " + v.name,
        categoryLabel: fleet.categoryLabel(v.category),
        blurb: v.blurb,
        rate: u.money.format(v.rateDaily),
        transmission: v.transmission,
        seats: String(v.seats),
        image: v.images.card
      };
    });

    render.list(listEl, "tpl-featured-row", models, function (el, model, i) {
      // The editorial rhythm alternates which side the photograph sits on.
      if (i % 2 === 1) el.classList.add("row--flip");
      el.classList.add("is-visible");
      if (i > 0) el.setAttribute("data-delay", String(i * 120));
    });
  }

  /* ------------------------------------------- SEARCH FORM */

  var form = u.$("[data-search-form]");
  if (!form) return;

  var categoryEl = u.$("#category", form);
  var pickupEl = u.$("#pickup-date", form);
  var returnEl = u.$("#return-date", form);
  var noteEl = u.$("[data-search-note]");

  render.options(categoryEl, global.LL_DATA.categories.map(function (c) {
    return { value: c.id, label: c.label };
  }), { placeholder: "All vehicles" });

  /* Stop the picker offering dates that can never be valid. */
  if (pickupEl) pickupEl.min = u.toISO(u.today());

  var syncReturnMin = function () {
    if (!returnEl) return;
    var start = u.fromISO(pickupEl && pickupEl.value);
    returnEl.min = u.toISO(u.addDays(start || u.today(), 1));
    if (start && returnEl.value && u.fromISO(returnEl.value) <= start) returnEl.value = "";
  };

  if (pickupEl) pickupEl.addEventListener("change", function () { syncReturnMin(); preview(); });
  if (returnEl) returnEl.addEventListener("change", preview);
  if (categoryEl) categoryEl.addEventListener("change", preview);
  syncReturnMin();

  /* Tell people what they'll get before they commit to the click. */
  function preview() {
    if (!noteEl) return;

    var start = u.fromISO(pickupEl && pickupEl.value);
    var end = u.fromISO(returnEl && returnEl.value);
    var category = categoryEl ? categoryEl.value : "";

    if (!start || !end || end <= start) {
      noteEl.textContent = "Choose your dates to see only the vehicles free for the whole period.";
      return;
    }

    var matches = fleet.filter({
      categories: category ? [category] : [],
      start: start,
      end: end
    });

    noteEl.textContent = matches.length
      ? u.pluralise(matches.length, "vehicle") + " available for " +
        u.pluralise(u.daysBetween(start, end), "day") + ", " +
        u.formatDate(start) + " – " + u.formatDate(end) + "."
      : "Nothing in the fleet is free for those dates. Try a different window, or contact us.";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    var start = u.fromISO(pickupEl && pickupEl.value);
    var end = u.fromISO(returnEl && returnEl.value);
    // A backwards or half-filled range is dropped rather than carried
    // through to produce a confusingly empty fleet page.
    var datesUsable = !!(start && end && end > start);

    var query = u.buildQuery({
      category: categoryEl ? categoryEl.value : "",
      pickup: datesUsable ? u.toISO(start) : "",
      "return": datesUsable ? u.toISO(end) : ""
    });

    global.location.href = "fleet.html" + query;
  });

  preview();
})(window);
