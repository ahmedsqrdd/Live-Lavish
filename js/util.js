/* ============================================================
   LL.util — shared primitives. No DOM writing, no page logic.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var DATA = global.LL_DATA;

  var $  = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var money = new Intl.NumberFormat(DATA.site.locale, {
    style: "currency",
    currency: DATA.site.currency,
    maximumFractionDigits: 0
  });

  var MONTHS = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"];

  /* -------------------------------------------------- DATES --
     Dates are handled as LOCAL calendar days, never UTC. Using
     toISOString() here would shift the day backwards for anyone
     east of Greenwich — which includes every Sydney customer. */

  var startOfDay = function (d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };

  var today = function () { return startOfDay(new Date()); };

  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };

  /** Date -> "YYYY-MM-DD" in local time. */
  var toISO = function (d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  };

  /** "YYYY-MM-DD" -> Date at local midnight, or null if unparseable. */
  var fromISO = function (str) {
    if (typeof str !== "string") return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2] - 1, day = +m[3];
    var d = new Date(y, mo, day);
    // Rejects impossible dates like 2026-02-31, which Date() would roll over.
    if (d.getFullYear() !== y || d.getMonth() !== mo || d.getDate() !== day) return null;
    return d;
  };

  var isSameDay = function (a, b) {
    return !!a && !!b && a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  };

  /** Whole days between two local midnights. */
  var daysBetween = function (a, b) {
    return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
  };

  var addDays = function (d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  };

  /** "2 Sep 2026" */
  var formatDate = function (d) {
    if (!d) return "";
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getFullYear();
  };

  /** "2 September 2026" */
  var formatDateLong = function (d) {
    if (!d) return "";
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  };

  var pluralise = function (n, one, many) {
    return n + " " + (n === 1 ? one : (many || one + "s"));
  };

  /* ---------------------------------------------- QUERYSTRING */

  var params = function () {
    return new URLSearchParams(global.location.search);
  };

  /** Build "?a=1&b=2", skipping empty values. Returns "" if all empty. */
  var buildQuery = function (obj) {
    var sp = new URLSearchParams();
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v === null || v === undefined || v === "") return;
      if (Array.isArray(v)) { if (!v.length) return; v = v.join(","); }
      sp.set(k, String(v));
    });
    var s = sp.toString();
    return s ? "?" + s : "";
  };

  /** Escape for safe interpolation into an HTML string. */
  var escapeHtml = function (str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };

  var titleCase = function (str) {
    return String(str || "").charAt(0).toUpperCase() + String(str || "").slice(1);
  };

  LL.util = {
    $: $, $$: $$,
    money: money,
    MONTHS: MONTHS,
    startOfDay: startOfDay,
    today: today,
    toISO: toISO,
    fromISO: fromISO,
    isSameDay: isSameDay,
    daysBetween: daysBetween,
    addDays: addDays,
    formatDate: formatDate,
    formatDateLong: formatDateLong,
    pluralise: pluralise,
    params: params,
    buildQuery: buildQuery,
    escapeHtml: escapeHtml,
    titleCase: titleCase
  };
})(window);
