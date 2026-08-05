/* ============================================================
   LL.Calendar — a date-range picker over real availability.

   Refactored from the original inline block in js/script.js. Two
   substantive changes: unavailable days now come from the vehicle's
   own blackout list in js/data.js rather than a hard-coded "block
   the 13th" rule, and the grid is keyboard-navigable.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var u = LL.util;
  var fleet = LL.fleet;

  /**
   * new LL.Calendar({ root, vehicleId, start, end, onChange })
   * onChange({ start, end }) fires on every selection change.
   */
  function Calendar(config) {
    if (!(this instanceof Calendar)) return new Calendar(config);

    this.root = config.root;
    this.vehicleId = config.vehicleId;
    this.onChange = config.onChange || function () {};

    this.grid = u.$("[data-cal-grid]", this.root);
    this.label = u.$("[data-cal-label]", this.root);
    this.prevBtn = u.$("[data-cal-prev]", this.root);
    this.nextBtn = u.$("[data-cal-next]", this.root);
    this.status = u.$("[data-cal-status]", this.root);

    this.today = u.today();
    this.start = config.start || null;
    this.end = config.end || null;

    // Open on the month of an inbound selection, not blindly on today.
    var anchor = this.start || this.today;
    this.view = new Date(anchor.getFullYear(), anchor.getMonth(), 1);

    this._bind();
    this.render();
  }

  Calendar.prototype._bind = function () {
    var self = this;

    if (this.prevBtn) {
      this.prevBtn.addEventListener("click", function () {
        var floor = new Date(self.today.getFullYear(), self.today.getMonth(), 1);
        var candidate = new Date(self.view.getFullYear(), self.view.getMonth() - 1, 1);
        if (candidate >= floor) { self.view = candidate; self.render(); }
      });
    }

    if (this.nextBtn) {
      this.nextBtn.addEventListener("click", function () {
        self.view = new Date(self.view.getFullYear(), self.view.getMonth() + 1, 1);
        self.render();
      });
    }

    /* Arrow keys move between days the way a date grid is expected to,
       instead of forcing a tab press per day across a 31-cell grid. */
    this.grid.addEventListener("keydown", function (e) {
      var STEP = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
      if (!(e.key in STEP)) return;

      var btn = e.target.closest(".cal__day");
      if (!btn || !btn.dataset.iso) return;

      e.preventDefault();
      var target = u.addDays(u.fromISO(btn.dataset.iso), STEP[e.key]);

      if (target.getMonth() !== self.view.getMonth() || target.getFullYear() !== self.view.getFullYear()) {
        var floor = new Date(self.today.getFullYear(), self.today.getMonth(), 1);
        var candidate = new Date(target.getFullYear(), target.getMonth(), 1);
        if (candidate < floor) return;
        self.view = candidate;
        self.render();
      }

      var next = u.$('[data-iso="' + u.toISO(target) + '"]', self.grid);
      if (next) next.focus();
    });
  };

  Calendar.prototype.setSelection = function (start, end, silent) {
    this.start = start || null;
    this.end = end || null;
    if (this.start) this.view = new Date(this.start.getFullYear(), this.start.getMonth(), 1);
    this.render();
    if (!silent) this.onChange({ start: this.start, end: this.end });
  };

  Calendar.prototype.getSelection = function () {
    return { start: this.start, end: this.end };
  };

  Calendar.prototype._pick = function (date) {
    if (!this.start || (this.start && this.end)) {
      // Nothing selected, or a complete range — begin again.
      this.start = date;
      this.end = null;
    } else if (date <= this.start || !fleet.isRangeAvailable(this.vehicleId, this.start, date)) {
      // An impossible or blocked return date restarts rather than erroring.
      this.start = date;
      this.end = null;
    } else {
      this.end = date;
    }

    this.render();
    this._announce();
    this.onChange({ start: this.start, end: this.end });
  };

  Calendar.prototype._announce = function () {
    if (!this.status) return;
    if (this.start && this.end) {
      this.status.textContent = "Selected " + u.formatDateLong(this.start) +
        " to " + u.formatDateLong(this.end) + ", " +
        u.pluralise(u.daysBetween(this.start, this.end), "day") + ".";
    } else if (this.start) {
      this.status.textContent = "Pickup " + u.formatDateLong(this.start) + ". Now choose a return date.";
    } else {
      this.status.textContent = "No dates selected.";
    }
  };

  Calendar.prototype.render = function () {
    var self = this;
    var view = this.view;

    if (this.label) this.label.textContent = u.MONTHS[view.getMonth()] + " " + view.getFullYear();

    if (this.prevBtn) {
      var atFloor = view.getFullYear() === this.today.getFullYear() &&
                    view.getMonth() === this.today.getMonth();
      this.prevBtn.disabled = atFloor;
    }

    this.grid.textContent = "";

    var first = new Date(view.getFullYear(), view.getMonth(), 1);
    var lead = (first.getDay() + 6) % 7;                    // Monday-first
    var total = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

    for (var i = 0; i < lead; i++) {
      var blank = document.createElement("div");
      blank.className = "cal__day is-empty";
      blank.setAttribute("aria-hidden", "true");
      this.grid.appendChild(blank);
    }

    var focusable = null;

    for (var day = 1; day <= total; day++) {
      var d = new Date(view.getFullYear(), view.getMonth(), day);
      var iso = u.toISO(d);
      var btn = document.createElement("button");

      btn.type = "button";
      btn.className = "cal__day";
      btn.textContent = String(day);
      btn.dataset.iso = iso;
      btn.setAttribute("aria-label", u.formatDateLong(d));

      var available = fleet.isDayAvailable(this.vehicleId, d);
      if (!available) {
        btn.classList.add("is-out");
        btn.disabled = true;
        btn.setAttribute("aria-label", u.formatDateLong(d) + " — unavailable");
      }

      if (u.isSameDay(d, this.today)) btn.classList.add("is-today");

      var isStart = u.isSameDay(d, this.start);
      var isEnd = u.isSameDay(d, this.end);

      if (isStart || isEnd) {
        btn.classList.add("is-sel");
        btn.setAttribute("aria-selected", "true");
      } else if (this.start && this.end && d > this.start && d < this.end) {
        btn.classList.add("is-range");
      }

      // One stop in the tab order for the whole grid; arrows do the rest.
      if (!focusable && !btn.disabled) { focusable = btn; btn.tabIndex = 0; }
      else btn.tabIndex = -1;
      if (isStart) { if (focusable) focusable.tabIndex = -1; btn.tabIndex = 0; focusable = btn; }

      btn.addEventListener("click", (function (dd) {
        return function () { self._pick(dd); };
      })(d));

      this.grid.appendChild(btn);
    }
  };

  LL.Calendar = Calendar;
})(window);
