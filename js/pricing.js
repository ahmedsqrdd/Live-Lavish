/* ============================================================
   LL.pricing — the ONE place a total is calculated.

   The vehicle page and the booking page both call quote(), so the
   number a customer sees can never disagree between the two.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var u = LL.util;
  var fleet = LL.fleet;

  /* Long-hire discounts, applied to the vehicle hire line only —
     never to extras, deposit or delivery. */
  var RATE_TIERS = [
    { minDays: 28, rate: 0.80, label: "Monthly rate (20% off)" },
    { minDays: 7,  rate: 0.90, label: "Weekly rate (10% off)" }
  ];

  var tierFor = function (days) {
    for (var i = 0; i < RATE_TIERS.length; i++) {
      if (days >= RATE_TIERS[i].minDays) return RATE_TIERS[i];
    }
    return null;
  };

  /**
   * quote({ vehicle|vehicleId, start, end, extraIds, pickupPointId })
   *
   * Always returns a complete object — never throws and never returns
   * null — so callers can render a summary in every state, including
   * "no dates chosen yet". Check `.valid` before treating it as a price.
   */
  var quote = function (input) {
    var o = input || {};
    var vehicle = o.vehicle || (o.vehicleId ? fleet.byId(o.vehicleId) : null);

    var result = {
      valid: false,
      reason: "",
      vehicle: vehicle,
      start: o.start || null,
      end: o.end || null,
      days: 0,
      rateDaily: vehicle ? vehicle.rateDaily : 0,
      effectiveRate: vehicle ? vehicle.rateDaily : 0,
      tier: null,
      hire: 0,
      extraLines: [],
      extrasTotal: 0,
      pickupPoint: null,
      pickupSurcharge: 0,
      total: 0,
      deposit: vehicle ? vehicle.deposit : 0,
      minDays: vehicle ? vehicle.minDays : 1
    };

    if (!vehicle) { result.reason = "no-vehicle"; return result; }

    /* Pickup surcharge applies regardless of dates, so compute it first. */
    var point = o.pickupPointId ? fleet.pickupPointById(o.pickupPointId) : null;
    if (point) {
      result.pickupPoint = point;
      result.pickupSurcharge = point.surcharge;
    }

    if (!o.start || !o.end) { result.reason = "no-dates"; return result; }

    var days = u.daysBetween(o.start, o.end);
    result.days = days;

    if (days < 1) { result.reason = "bad-range"; return result; }

    /* Extras are priced even when the range is too short, so the summary
       stays informative while the customer adjusts dates. */
    var ids = o.extraIds || [];
    result.extraLines = ids.map(function (id) {
      var x = fleet.extraById(id);
      if (!x) return null;
      return {
        id: x.id,
        label: x.label,
        price: x.price,
        per: x.per,
        amount: x.per === "day" ? x.price * days : x.price
      };
    }).filter(Boolean);

    result.extrasTotal = result.extraLines.reduce(function (sum, l) { return sum + l.amount; }, 0);

    var tier = tierFor(days);
    result.tier = tier;
    result.effectiveRate = tier ? Math.round(vehicle.rateDaily * tier.rate) : vehicle.rateDaily;
    result.hire = result.effectiveRate * days;

    result.total = result.hire + result.extrasTotal + result.pickupSurcharge;

    if (days < vehicle.minDays) {
      result.reason = "below-minimum";
      return result;                       // priced, but not bookable
    }
    if (!fleet.isRangeAvailable(vehicle, o.start, o.end)) {
      result.reason = "unavailable";
      return result;
    }

    result.valid = true;
    return result;
  };

  /** Human-readable explanation of why a quote is not bookable. */
  var reasonMessage = function (q) {
    switch (q.reason) {
      case "no-vehicle":     return "Choose a vehicle";
      case "no-dates":       return q.start ? "Select a return date" : "Select your dates";
      case "bad-range":      return "The return date must be after the pickup date";
      case "below-minimum":  return "Minimum hire is " + u.pluralise(q.minDays, "day");
      case "unavailable":    return "Those dates aren't available for this vehicle";
      default:               return "";
    }
  };

  LL.pricing = {
    quote: quote,
    reasonMessage: reasonMessage,
    RATE_TIERS: RATE_TIERS
  };
})(window);
