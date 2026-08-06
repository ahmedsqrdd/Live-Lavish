/* ============================================================
   LL.validate — accessible, config-driven form validation.

   Replaces the `novalidate` + data-mock-form theatre, where the
   `required` attributes were inert and any input submitted fine.

   Accessibility is the point, not a bonus:
     - aria-invalid on the field itself
     - aria-describedby wired to the message, so screen readers
       hear the error when focus lands
     - an error summary that takes focus on a failed submit, with
       links that move focus to the offending field
     - re-validation on blur only AFTER a first submit attempt, so
       nobody is scolded for a field they haven't finished typing
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var u = LL.util;

  /* --------------------------------------------------- RULES */
  /* Each rule returns an error string, or "" when the value passes. */

  var rules = {
    required: function (value, _arg, field) {
      var empty = field.type === "checkbox" ? !field.checked : !String(value).trim();
      return empty ? (field.dataset.requiredMessage || "This field is required") : "";
    },

    minLength: function (value, n) {
      return String(value).trim().length < n
        ? "Use at least " + u.pluralise(n, "character") : "";
    },

    maxLength: function (value, n) {
      return String(value).trim().length > n
        ? "Keep this under " + u.pluralise(n, "character") : "";
    },

    email: function (value) {
      var v = String(value).trim();
      if (!v) return "";
      // Deliberately permissive: one @, something either side, a dot in the
      // domain. Stricter patterns reject valid addresses far more often than
      // they catch typos.
      return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v)
        ? "" : "Enter a valid email address, like name@example.com";
    },

    phone: function (value) {
      var v = String(value).trim();
      if (!v) return "";
      var digits = v.replace(/[^\d]/g, "");
      if (!/^[\d\s()+\-]+$/.test(v)) return "Use digits, spaces and + ( ) - only";
      // Australian numbers are 10 digits locally, 11 with the +61 country code.
      if (digits.length < 8 || digits.length > 15) return "Enter a valid phone number";
      return "";
    },

    dateISO: function (value) {
      var v = String(value).trim();
      if (!v) return "";
      return u.fromISO(v) ? "" : "Enter a valid date";
    },

    notPast: function (value) {
      var d = u.fromISO(String(value).trim());
      if (!d) return "";
      return d < u.today() ? "Choose a date from today onwards" : "";
    },

    after: function (value, otherName, field, form) {
      var v = u.fromISO(String(value).trim());
      var other = form.elements[otherName];
      var o = other ? u.fromISO(String(other.value).trim()) : null;
      if (!v || !o) return "";
      return v <= o ? "Must be after the pickup date" : "";
    },

    oneOf: function (value, allowed) {
      var v = String(value).trim();
      if (!v) return "";
      return allowed.indexOf(v) > -1 ? "" : "Choose one of the listed options";
    },

    /** Escape hatch for page-specific checks: fn(value, form) -> message. */
    custom: function (value, fn, field, form) {
      return fn(value, form, field) || "";
    }
  };

  /* ------------------------------------------------ MESSAGES */

  var messageId = function (field) {
    return (field.id || field.name) + "-error";
  };

  var showError = function (field, message) {
    var wrap = field.closest(".field") || field.parentNode;
    var id = messageId(field);
    var el = document.getElementById(id);

    if (!el) {
      el = document.createElement("p");
      el.className = "field__error";
      el.id = id;
      wrap.appendChild(el);
    }

    el.textContent = message;
    field.setAttribute("aria-invalid", "true");

    // Preserve any describedby the markup already had.
    var described = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/).filter(Boolean);
    if (described.indexOf(id) === -1) described.push(id);
    field.setAttribute("aria-describedby", described.join(" "));

    wrap.classList.add("field--invalid");
  };

  var clearError = function (field) {
    var wrap = field.closest(".field") || field.parentNode;
    var id = messageId(field);
    var el = document.getElementById(id);

    /* The message is emptied but deliberately LEFT IN THE LAYOUT. Collapsing
       it would reflow the form the instant a field is fixed on blur — which,
       for the last remaining error, moves the submit button out from under
       the pointer between mousedown and mouseup and silently swallows the
       click. `.field__error` reserves one line, so nothing shifts. */
    if (el) el.textContent = "";
    field.removeAttribute("aria-invalid");

    var described = (field.getAttribute("aria-describedby") || "")
      .split(/\s+/).filter(Boolean)
      .filter(function (x) { return x !== id; });
    if (described.length) field.setAttribute("aria-describedby", described.join(" "));
    else field.removeAttribute("aria-describedby");

    wrap.classList.remove("field--invalid");
  };

  /* -------------------------------------------------- ENGINE */

  /**
   * LL.validate.attach(form, {
   *   fields: { name: [["required"], ["minLength", 2]] },
   *   onValid: function (values, form) { ... }
   * })
   */
  var attach = function (form, config) {
    if (!form) return null;

    var fieldConfig = config.fields || {};
    var summary = u.$("[data-error-summary]", form);
    var summaryList = u.$("[data-error-summary-list]", form);
    var submitted = false;

    var fieldsFor = function () {
      return Object.keys(fieldConfig)
        .map(function (name) { return { name: name, el: form.elements[name] }; })
        .filter(function (f) { return f.el; });
    };

    var checkField = function (name) {
      var field = form.elements[name];
      if (!field) return "";

      var value = field.type === "checkbox" ? field.checked : field.value;
      var specs = fieldConfig[name] || [];

      for (var i = 0; i < specs.length; i++) {
        var spec = specs[i];
        var ruleName = spec[0];
        var arg = spec[1];
        var rule = rules[ruleName];
        if (!rule) continue;

        var message = rule(value, arg, field, form);
        if (message) return spec[2] || message;      // optional custom message
      }
      return "";
    };

    var renderSummary = function (errors) {
      if (!summary || !summaryList) return;

      summaryList.textContent = "";
      if (!errors.length) { summary.hidden = true; return; }

      errors.forEach(function (err) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + (form.elements[err.name].id || err.name);
        a.textContent = err.message;
        a.addEventListener("click", function (e) {
          e.preventDefault();
          var target = form.elements[err.name];
          if (target) target.focus();
        });
        li.appendChild(a);
        summaryList.appendChild(li);
      });

      summary.hidden = false;
    };

    /**
     * The summary is a SUBMIT-TIME artifact and is only redrawn from the
     * submit handler. Collapsing it during live re-validation would remove
     * ~80px from the top of the form the moment someone fixed their last
     * error — which, if they were on their way to the submit button, moves
     * it out from under the pointer between mousedown and mouseup and eats
     * the click. Field-level messages update live; the summary waits.
     */
    var validateAll = function (updateSummary) {
      var errors = [];

      fieldsFor().forEach(function (f) {
        var message = checkField(f.name);
        if (message) {
          showError(f.el, message);
          errors.push({ name: f.name, message: message });
        } else {
          clearError(f.el);
        }
      });

      if (updateSummary) renderSummary(errors);
      return errors;
    };

    /* Live re-checking only starts once someone has tried to submit. */
    fieldsFor().forEach(function (f) {
      f.el.addEventListener("blur", function () {
        if (!submitted) return;
        var message = checkField(f.name);
        if (message) showError(f.el, message);
        else clearError(f.el);
      });

      f.el.addEventListener("change", function () {
        if (!submitted) return;
        // A change here can fix an error on a *different* field
        // (a new pickup date resolving "must be after pickup").
        validateAll(false);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      submitted = true;

      var errors = validateAll(true);

      if (errors.length) {
        if (summary) summary.focus();
        else {
          var first = form.elements[errors[0].name];
          if (first) first.focus();
        }
        return;
      }

      var values = {};
      Object.keys(fieldConfig).forEach(function (name) {
        var el = form.elements[name];
        if (!el) return;
        values[name] = el.type === "checkbox" ? el.checked : String(el.value).trim();
      });

      if (config.onValid) config.onValid(values, form);
    });

    return {
      validate: function () { return validateAll(true); },
      check: checkField,
      clear: function () {
        fieldsFor().forEach(function (f) { clearError(f.el); });
        renderSummary([]);
        submitted = false;
      }
    };
  };

  LL.validate = {
    attach: attach,
    rules: rules,
    showError: showError,
    clearError: clearError
  };
})(window);
