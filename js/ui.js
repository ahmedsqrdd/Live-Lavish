/* ============================================================
   Live Lavish — shared chrome behaviour.

   Runs on every page: the nav, mobile menu, footer, FAQ accordions,
   scroll reveals and image fallbacks. Replaces the old js/script.js,
   which also carried the fleet filters, gallery and calendar — those
   now live in their own page modules against real data.

   Every block guards for the elements it needs, so one file serves
   all eight pages.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var site = global.LL_DATA.site;

  /* ---------------------------------------------- YEAR STAMP */
  u.$$("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* --------------------------------------- SITE DETAILS ----- */
  /* The footer's contact block is duplicated across all eight pages,
     but the values are not — they come from LL_DATA.site, so updating
     a phone number is a one-line edit in js/data.js. */

  var siteText = {
    hoursShort: site.hoursLines.slice(0, 2).join("\n"),
    hours: site.hoursLines.join("\n"),
    address: site.addressLines.join("\n"),
    tagline: site.tagline
  };

  u.$$("[data-site]").forEach(function (el) {
    var key = el.getAttribute("data-site");
    if (!(key in siteText)) return;
    el.textContent = "";
    siteText[key].split("\n").forEach(function (line, i) {
      if (i) el.appendChild(document.createElement("br"));
      el.appendChild(document.createTextNode(line));
    });
  });

  u.$$("[data-site-phone]").forEach(function (el) {
    el.href = site.phoneHref;
    if (!el.textContent.trim()) el.textContent = site.phone;
  });

  u.$$("[data-site-email]").forEach(function (el) {
    el.href = site.emailHref;
    if (!el.textContent.trim()) el.textContent = site.email;
  });

  /* ------------------------------ NAV COLOUR INVERSION ----- */
  /* The bar carries no background of its own. Its colour inverts to match
     whatever section is passing beneath it: white over the voids, black
     over the white canvas. */

  var nav = u.$("#nav");
  if (nav) {
    var darkSel = ".hero, .band--void, .band--night, .footer, .menu-panel.is-open";
    var heroSel = ".hero, .menu-panel.is-open";

    var updateNav = function () {
      var probe = document.elementFromPoint(Math.round(global.innerWidth / 2), 76);
      var under = probe && probe.closest ? probe : null;

      document.body.classList.toggle("nav-dark", !!(under && under.closest(darkSel)));

      /* Transparent over a hero, as the reference specifies. Past the hero
         it takes the surface colour beneath it — a permanently transparent
         fixed bar sits on top of body copy and becomes unreadable the
         moment you scroll. */
      document.body.classList.toggle("nav-solid", !(under && under.closest(heroSel)));
    };

    updateNav();
    global.addEventListener("scroll", updateNav, { passive: true });
    global.addEventListener("resize", updateNav);
  }

  /* --------------------------------------- MOBILE MENU ----- */
  var toggle = u.$(".nav__toggle");
  var panel = u.$("#menu-panel");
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

    u.$$("a", panel).forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !panel.classList.contains("is-open")) return;
      setMenu(false);
      toggle.focus();      // don't strand focus inside a closed panel
    });
  }

  /* ------------------------------------------- FAQ ACCORDION */
  u.$$(".faq__q").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var item = btn.closest(".faq__item");
      var open = item.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  /* ------------------------------------ MISSING IMAGE -> SLOT */
  /* A photo that fails to load hides itself so the labelled path
     placeholder shows through — this is what makes the photography
     drop-in workflow in README.md work. Delegated to the document so
     it also covers images rendered later from templates. */

  var markMissing = function (img) { img.classList.add("is-missing"); };

  document.addEventListener("error", function (e) {
    var img = e.target;
    if (img && img.classList && img.classList.contains("media__img")) markMissing(img);
  }, true);

  document.addEventListener("load", function (e) {
    var img = e.target;
    if (!img || !img.classList || !img.classList.contains("media__img")) return;
    if (img.naturalWidth === 0) markMissing(img);
    else img.classList.remove("is-missing");
  }, true);

  u.$$(".media__img").forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) markMissing(img);
  });

  /* --------------------------------------- REVEAL ON SCROLL */
  var reveals = u.$$(".reveal");
  if (reveals.length && "IntersectionObserver" in global) {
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
})(window);
