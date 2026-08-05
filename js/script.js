/* ============================================================
   Live Lavish — prototype behaviour
   Vanilla JS, no dependencies. Every block guards for the
   elements it needs, so one script serves every page.
   ============================================================ */
(function () {
  "use strict";

  var $  = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var money = new Intl.NumberFormat("en-AU", {
    style: "currency", currency: "AUD", maximumFractionDigits: 0
  });

  /* ---------------------------------------------- YEAR STAMP */
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ------------------------------ NAV COLOUR INVERSION ----- */
  // Transparent nav (no solid shift). Text colour inverts to match
  // the section beneath it: white over dark bands, black over white.
  var nav = $("#nav");
  if (nav) {
    var darkSel = ".hero:not(.hero--flat), .band--obsidian, .menu-panel.is-open";
    var updateNav = function () {
      var probe = document.elementFromPoint(Math.round(window.innerWidth / 2), 74);
      var dark = probe && probe.closest && probe.closest(darkSel);
      document.body.classList.toggle("nav-dark", !!dark);
    };
    updateNav();
    window.addEventListener("scroll", updateNav, { passive: true });
    window.addEventListener("resize", updateNav);
  }

  /* --------------------------------------- MOBILE MENU ----- */
  var toggle = $(".nav__toggle");
  var panel  = $("#menu-panel");
  if (toggle && panel) {
    var setMenu = function (open) {
      panel.classList.toggle("is-open", open);
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    };
    toggle.addEventListener("click", function () {
      setMenu(!panel.classList.contains("is-open"));
    });
    $$("a", panel).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }

  /* ------------------------------------------- FAQ ACCORDION */
  $$(".faq__q").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var item = btn.closest(".faq__item");
      var open = item.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  /* ------------------------------------ MISSING IMAGE -> SLOT */
  // A broken photo hides itself so the labelled path placeholder shows.
  $$(".media__img").forEach(function (img) {
    var fail = function () { img.classList.add("is-missing"); };
    if (img.complete && img.naturalWidth === 0) fail();
    img.addEventListener("error", fail);
    img.addEventListener("load", function () {
      if (img.naturalWidth === 0) fail(); else img.classList.remove("is-missing");
    });
  });

  /* --------------------------------------- REVEAL ON SCROLL */
  var reveals = $$(".reveal");
  if (reveals.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var delay = parseInt(el.getAttribute("data-delay") || "0", 10);
        el.style.transitionDelay = delay + "ms";
        el.classList.add("is-visible");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ------------------------------------ MOCK SEARCH SUBMIT -- */
  $$("[data-mock-search]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      window.location.href = form.getAttribute("data-mock-search") || "fleet.html";
    });
  });

  /* -------------------------------------- MOCK FORM SUBMIT -- */
  // Contact / booking request forms — no backend in the prototype,
  // so swap the form for its success panel on submit.
  $$("[data-mock-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var success = document.querySelector(form.getAttribute("data-mock-form"));
      form.hidden = true;
      if (success) {
        success.hidden = false;
        success.setAttribute("tabindex", "-1");
        success.focus();
        success.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });

  /* --------------------------------------- FLEET FILTERS --- */
  var fleet = $("[data-fleet]");
  if (fleet) {
    var rows    = $$("[data-vehicle]", fleet);
    var chips   = $$(".chip", fleet);
    var priceEl = $("[data-filter-price]", fleet);
    var countEl = $("[data-fleet-count]", fleet);
    var emptyEl = $("[data-fleet-empty]", fleet);
    var resetEl = $("[data-filter-reset]", fleet);

    var applyFilters = function () {
      var active = { brand: [], category: [], seats: [] };
      chips.forEach(function (c) {
        if (c.getAttribute("aria-pressed") === "true") active[c.dataset.group].push(c.dataset.value);
      });
      var maxPrice = priceEl && priceEl.value ? parseInt(priceEl.value, 10) : Infinity;

      var shown = 0;
      rows.forEach(function (row) {
        var ok =
          (!active.brand.length    || active.brand.indexOf(row.dataset.brand) > -1) &&
          (!active.category.length || active.category.indexOf(row.dataset.category) > -1) &&
          (!active.seats.length    || active.seats.indexOf(row.dataset.seats) > -1) &&
          (parseInt(row.dataset.price, 10) <= maxPrice);
        row.style.display = ok ? "" : "none";
        if (ok) shown++;
      });

      if (countEl) countEl.textContent = shown + (shown === 1 ? " vehicle" : " vehicles");
      if (emptyEl) emptyEl.hidden = shown !== 0;
    };

    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true");
        applyFilters();
      });
    });
    if (priceEl) priceEl.addEventListener("change", applyFilters);
    if (resetEl) resetEl.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      if (priceEl) priceEl.value = "";
      applyFilters();
    });
  }

  /* ----------------------------------------- GALLERY THUMBS */
  var gallery = $("[data-gallery]");
  if (gallery) {
    var mainImg = $("[data-gallery-main] .media__img", gallery);
    $$(".gallery__thumb", gallery).forEach(function (thumb) {
      thumb.addEventListener("click", function () {
        var src = thumb.getAttribute("data-src");
        if (mainImg && src) {
          mainImg.classList.remove("is-missing");
          mainImg.src = src;
          var alt = $(".media__img", thumb);
          if (alt) mainImg.alt = alt.alt;
        }
        $$(".gallery__thumb", gallery).forEach(function (t) { t.setAttribute("aria-selected", "false"); });
        thumb.setAttribute("aria-selected", "true");
      });
    });
  }

  /* ------------------------------------- BOOKING CALENDAR -- */
  var cal = $("[data-calendar]");
  if (cal) {
    var RATE    = parseFloat(cal.dataset.rate    || "0");
    var DEPOSIT = parseFloat(cal.dataset.deposit || "0");
    var MIN     = parseInt(cal.dataset.minDays   || "1", 10);

    var grid   = $("[data-cal-grid]", cal);
    var label  = $("[data-cal-label]", cal);
    var prevBt = $("[data-cal-prev]", cal);
    var nextBt = $("[data-cal-next]", cal);

    var out = {
      dates:   $("[data-out-dates]", cal),
      days:    $("[data-out-days]", cal),
      hire:    $("[data-out-hire]", cal),
      extras:  $("[data-out-extras]", cal),
      total:   $("[data-out-total]", cal),
      deposit: $("[data-out-deposit]", cal),
      cta:     $("[data-out-cta]", cal)
    };
    var extraInputs = $$(".extra input", cal);

    var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    var startOfDay = function (d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
    var today = startOfDay(new Date());
    var view  = new Date(today.getFullYear(), today.getMonth(), 1);
    var start = null, end = null;

    // Deterministic "unavailable" days for the prototype (plus all past days).
    var isUnavailable = function (d) {
      if (d < today) return true;
      var day = d.getDate();
      return day === 13 || (day >= 24 && day <= 26);
    };
    var key = function (d) { return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
    var rangeHasBlocked = function (a, b) {
      var c = new Date(a);
      while (c < b) { if (isUnavailable(c)) return true; c.setDate(c.getDate() + 1); }
      return false;
    };

    var fmt = function (d) {
      return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
    };

    var render = function () {
      label.textContent = MONTHS[view.getMonth()] + " " + view.getFullYear();
      grid.innerHTML = "";

      var first = new Date(view.getFullYear(), view.getMonth(), 1);
      var lead = (first.getDay() + 6) % 7; // Monday-first
      var total = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

      for (var i = 0; i < lead; i++) {
        var blank = document.createElement("div");
        blank.className = "cal__day is-empty";
        grid.appendChild(blank);
      }
      for (var day = 1; day <= total; day++) {
        var d = new Date(view.getFullYear(), view.getMonth(), day);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cal__day";
        btn.textContent = day;

        if (key(d) === key(today)) btn.classList.add("is-today");
        if (isUnavailable(d)) { btn.classList.add("is-out"); btn.disabled = true; }

        var isStart = start && key(d) === key(start);
        var isEnd   = end && key(d) === key(end);
        if (isStart || isEnd) btn.classList.add("is-sel");
        else if (start && end && d > start && d < end) btn.classList.add("is-range");

        (function (dd) {
          btn.addEventListener("click", function () { pick(dd); });
        })(d);
        grid.appendChild(btn);
      }
    };

    var pick = function (d) {
      if (!start || (start && end)) {
        start = d; end = null;                       // begin a fresh selection
      } else if (d <= start || rangeHasBlocked(start, d)) {
        start = d; end = null;                       // invalid return -> restart
      } else {
        end = d;                                     // valid return
      }
      render();
      update();
    };

    var extrasTotal = function (days) {
      var sum = 0;
      extraInputs.forEach(function (inp) {
        if (!inp.checked) return;
        var price = parseFloat(inp.dataset.price || "0");
        sum += inp.dataset.per === "day" ? price * days : price;
      });
      return sum;
    };

    var update = function () {
      out.deposit.textContent = money.format(DEPOSIT);

      if (start && end) {
        var days = Math.round((end - start) / 86400000);
        var hire = days * RATE;
        var ex   = extrasTotal(days);
        out.dates.textContent  = fmt(start) + " – " + fmt(end);
        out.days.textContent   = days + (days === 1 ? " day" : " days");
        out.hire.textContent   = money.format(hire);
        out.extras.textContent = ex ? money.format(ex) : "—";
        out.total.textContent  = money.format(hire + ex);

        if (days < MIN) {
          out.cta.disabled = true;
          out.cta.textContent = "Minimum hire is " + MIN + " days";
        } else {
          out.cta.disabled = false;
          out.cta.textContent = "Continue to booking";
        }
      } else if (start) {
        out.dates.textContent  = fmt(start) + " – …";
        out.days.textContent   = "—";
        out.hire.textContent   = "—";
        out.extras.textContent = "—";
        out.total.textContent  = "—";
        out.cta.disabled = true;
        out.cta.textContent = "Select a return date";
      } else {
        out.dates.textContent  = "Select a pickup date";
        out.days.textContent   = "—";
        out.hire.textContent   = "—";
        out.extras.textContent = "—";
        out.total.textContent  = "—";
        out.cta.disabled = true;
        out.cta.textContent = "Select your dates";
      }
    };

    prevBt.addEventListener("click", function () {
      var min = new Date(today.getFullYear(), today.getMonth(), 1);
      var candidate = new Date(view.getFullYear(), view.getMonth() - 1, 1);
      if (candidate >= min) { view = candidate; render(); }
    });
    nextBt.addEventListener("click", function () {
      view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render();
    });
    extraInputs.forEach(function (inp) { inp.addEventListener("change", update); });
    out.cta.addEventListener("click", function () {
      if (!out.cta.disabled) {
        out.cta.textContent = "Booking captured — prototype only";
        out.cta.disabled = true;
      }
    });

    render();
    update();
  }
})();
