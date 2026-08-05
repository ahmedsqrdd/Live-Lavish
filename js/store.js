/* ============================================================
   LL.store — versioned local persistence.

   localStorage is not guaranteed: it is origin-opaque under
   file://, absent in some privacy modes, and throws on quota.
   Every access is guarded, and the whole module degrades to an
   in-memory map so the booking flow still completes in-session
   rather than throwing halfway through.

   `available` tells the UI whether persistence survived the tab,
   so the confirmation page can be honest about it.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});

  var VERSION = 1;
  var KEY_BOOKINGS = "ll.v1.bookings";
  var KEY_DRAFT = "ll.v1.draft";
  var MAX_BOOKINGS = 20;

  var memory = {};
  var available = (function () {
    try {
      var probe = "ll.probe";
      global.localStorage.setItem(probe, "1");
      global.localStorage.removeItem(probe);
      return true;
    } catch (e) {
      return false;
    }
  })();

  var readRaw = function (key) {
    if (!available) return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
    try { return global.localStorage.getItem(key); } catch (e) { return null; }
  };

  var writeRaw = function (key, value) {
    if (!available) { memory[key] = value; return true; }
    try { global.localStorage.setItem(key, value); return true; }
    catch (e) { memory[key] = value; return false; }   // quota — keep going in memory
  };

  var removeRaw = function (key) {
    delete memory[key];
    if (!available) return;
    try { global.localStorage.removeItem(key); } catch (e) { /* nothing useful to do */ }
  };

  var readJSON = function (key) {
    var raw = readRaw(key);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      // A payload from a future or corrupt version is discarded, not migrated.
      if (!parsed || parsed.version !== VERSION) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  };

  var writeJSON = function (key, obj) {
    obj.version = VERSION;
    obj.updatedAt = new Date().toISOString();
    return writeRaw(key, JSON.stringify(obj));
  };

  /* ---------------------------------------------------- DRAFT */
  /* The in-progress selection handed from the vehicle page to the
     booking form. The URL is the primary carrier; this is the
     fallback for someone who navigates via "Book Now" in the nav. */

  var getDraft = function () {
    var d = readJSON(KEY_DRAFT);
    if (!d || !d.vehicleId) return null;
    return {
      vehicleId: d.vehicleId,
      start: d.start || "",
      end: d.end || "",
      extraIds: Array.isArray(d.extraIds) ? d.extraIds : [],
      pickupPointId: d.pickupPointId || "",
      createdAt: d.createdAt
    };
  };

  var setDraft = function (draft) {
    return writeJSON(KEY_DRAFT, {
      vehicleId: draft.vehicleId || "",
      start: draft.start || "",
      end: draft.end || "",
      extraIds: draft.extraIds || [],
      pickupPointId: draft.pickupPointId || "",
      createdAt: new Date().toISOString()
    });
  };

  var clearDraft = function () { removeRaw(KEY_DRAFT); };

  /* ------------------------------------------------- BOOKINGS */

  var allBookings = function () {
    var b = readJSON(KEY_BOOKINGS);
    return b && Array.isArray(b.items) ? b.items : [];
  };

  var saveBooking = function (record) {
    var items = allBookings();
    items.unshift(record);
    writeJSON(KEY_BOOKINGS, { items: items.slice(0, MAX_BOOKINGS) });
    return record;
  };

  var bookingByRef = function (ref) {
    if (!ref) return null;
    var needle = String(ref).toUpperCase();
    return allBookings().filter(function (b) {
      return String(b.ref).toUpperCase() === needle;
    })[0] || null;
  };

  var clearBookings = function () { removeRaw(KEY_BOOKINGS); };

  /* ------------------------------------------------ REFERENCE */
  /* Format: LL-YYMMDD-XXXX. Not cryptographically random — it is a
     human-quotable handle for a request, not a secret. */

  var ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // no I/O/0/1

  var makeReference = function (now) {
    var d = now || new Date();
    var yy = String(d.getFullYear()).slice(2);
    var mm = ("0" + (d.getMonth() + 1)).slice(-2);
    var dd = ("0" + d.getDate()).slice(-2);

    var suffix = "";
    var bytes;
    if (global.crypto && global.crypto.getRandomValues) {
      bytes = new Uint8Array(4);
      global.crypto.getRandomValues(bytes);
    } else {
      bytes = [0, 0, 0, 0].map(function () { return Math.floor(Math.random() * 256); });
    }
    for (var i = 0; i < 4; i++) suffix += ALPHABET[bytes[i] % ALPHABET.length];

    return "LL-" + yy + mm + dd + "-" + suffix;
  };

  LL.store = {
    available: available,
    getDraft: getDraft,
    setDraft: setDraft,
    clearDraft: clearDraft,
    allBookings: allBookings,
    saveBooking: saveBooking,
    bookingByRef: bookingByRef,
    clearBookings: clearBookings,
    makeReference: makeReference,
    KEY_BOOKINGS: KEY_BOOKINGS,
    KEY_DRAFT: KEY_DRAFT
  };
})(window);
