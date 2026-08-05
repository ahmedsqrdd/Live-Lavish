/* ============================================================
   LL.fleet — read-only access to the fleet, plus availability.

   Pure data functions: no DOM, no side effects. Everything the
   pages know about vehicles comes through here.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var DATA = global.LL_DATA;
  var u = LL.util;

  var byIdIndex = {};
  DATA.vehicles.forEach(function (v) { byIdIndex[v.id] = v; });

  var all = function () { return DATA.vehicles.slice(); };

  var byId = function (id) {
    return Object.prototype.hasOwnProperty.call(byIdIndex, id) ? byIdIndex[id] : null;
  };

  var featured = function (limit) {
    var list = DATA.vehicles.filter(function (v) { return v.featured; });
    return typeof limit === "number" ? list.slice(0, limit) : list;
  };

  var categoryLabel = function (id) {
    var c = DATA.categories.filter(function (x) { return x.id === id; })[0];
    return c ? c.label : u.titleCase(id);
  };

  var brandLabel = function (id) {
    var b = DATA.brands.filter(function (x) { return x.id === id; })[0];
    return b ? b.label : u.titleCase(id);
  };

  var extraById = function (id) {
    return DATA.extras.filter(function (x) { return x.id === id; })[0] || null;
  };

  var pickupPointById = function (id) {
    return DATA.pickupPoints.filter(function (x) { return x.id === id; })[0] || null;
  };

  /* ------------------------------------------- AVAILABILITY --
     A day is bookable if it is not in the past, the vehicle is not
     withdrawn, and the day is not one of the vehicle's blackouts.

     Ranges are half-open: [pickup, return). The return day itself
     is a handover, not a hired night, so a blackout on the return
     date does not block the booking. This matches how the day
     count is computed in LL.pricing. */

  var isDayAvailable = function (vehicleOrId, date) {
    var v = typeof vehicleOrId === "string" ? byId(vehicleOrId) : vehicleOrId;
    if (!v || !date) return false;
    if (v.status === "unavailable") return false;
    if (u.startOfDay(date) < u.today()) return false;
    return v.blackout.indexOf(u.toISO(date)) === -1;
  };

  var isRangeAvailable = function (vehicleOrId, start, end) {
    var v = typeof vehicleOrId === "string" ? byId(vehicleOrId) : vehicleOrId;
    if (!v || !start || !end) return false;
    if (u.daysBetween(start, end) < 1) return false;

    var cursor = u.startOfDay(start);
    var last = u.startOfDay(end);
    while (cursor < last) {
      if (!isDayAvailable(v, cursor)) return false;
      cursor = u.addDays(cursor, 1);
    }
    return true;
  };

  /** Blackout dates that have not yet passed, soonest first. */
  var upcomingBlackouts = function (vehicleOrId) {
    var v = typeof vehicleOrId === "string" ? byId(vehicleOrId) : vehicleOrId;
    if (!v) return [];
    var now = u.today();
    return v.blackout
      .map(u.fromISO)
      .filter(function (d) { return d && d >= now; })
      .sort(function (a, b) { return a - b; });
  };

  /* ------------------------------------------------ FILTERING */
  /**
   * filter({ brands, categories, seats, maxPrice, start, end })
   * Every criterion is optional. Empty arrays mean "no constraint",
   * matching the behaviour of the original chip filters.
   */
  var filter = function (criteria) {
    var c = criteria || {};
    var brandList = c.brands || [];
    var catList = c.categories || [];
    var seatList = (c.seats || []).map(Number);
    var maxPrice = typeof c.maxPrice === "number" && !isNaN(c.maxPrice) ? c.maxPrice : Infinity;

    return DATA.vehicles.filter(function (v) {
      if (brandList.length && brandList.indexOf(v.brand) === -1) return false;
      if (catList.length && catList.indexOf(v.category) === -1) return false;
      if (seatList.length && seatList.indexOf(v.seats) === -1) return false;
      if (v.rateDaily > maxPrice) return false;
      // A date window is a real availability question, not a tag match.
      if (c.start && c.end && !isRangeAvailable(v, c.start, c.end)) return false;
      return true;
    });
  };

  /** Same category first, then anything else; never the vehicle itself. */
  var similar = function (vehicleOrId, limit) {
    var v = typeof vehicleOrId === "string" ? byId(vehicleOrId) : vehicleOrId;
    if (!v) return [];
    var others = DATA.vehicles.filter(function (x) { return x.id !== v.id; });
    var sameCat = others.filter(function (x) { return x.category === v.category; });
    var rest = others.filter(function (x) { return x.category !== v.category; });
    return sameCat.concat(rest).slice(0, limit || 2);
  };

  var statusLabel = function (v) {
    if (!v) return "";
    if (v.status === "unavailable") return "Currently unavailable";
    if (v.status === "limited") return "Limited availability";
    return "Available";
  };

  LL.fleet = {
    all: all,
    byId: byId,
    featured: featured,
    filter: filter,
    similar: similar,
    categoryLabel: categoryLabel,
    brandLabel: brandLabel,
    extraById: extraById,
    pickupPointById: pickupPointById,
    isDayAvailable: isDayAvailable,
    isRangeAvailable: isRangeAvailable,
    upcomingBlackouts: upcomingBlackouts,
    statusLabel: statusLabel
  };
})(window);
