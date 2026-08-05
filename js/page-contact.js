/* ============================================================
   contact.html — enquiry form and contact details.

   The vehicle list and every contact detail come from js/data.js,
   so nothing here can drift out of step with the rest of the site.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = global.LL;
  var u = LL.util;
  var fleet = LL.fleet;
  var render = LL.render;
  var store = LL.store;

  /* The sidebar and footer details are filled by js/ui.js from
     LL_DATA.site. Only the delivery line is page-specific. */
  var deliveryEl = u.$('[data-site="delivery"]');
  if (deliveryEl) {
    deliveryEl.textContent = "Sydney Airport, hotels and metropolitan addresses from " +
      u.money.format(fleet.pickupPointById("airport").surcharge) + " each way.";
  }

  /* ------------------------------------------------- THE FORM */

  var form = u.$("[data-contact-form]");
  if (!form) return;

  var vehicleSelect = form.elements.vehicle;
  var successEl = u.$("#contact-success");
  var successNote = u.$("[data-contact-success-note]");

  render.options(vehicleSelect, fleet.all().map(function (v) {
    return { value: v.id, label: v.name + (v.status === "unavailable" ? " (waitlist)" : "") };
  }), { placeholder: "No preference" });

  /* Arriving from an unavailable vehicle's "Join Waitlist" button. */
  var inboundId = u.params().get("id");
  if (inboundId && fleet.byId(inboundId)) {
    vehicleSelect.value = inboundId;
    var v = fleet.byId(inboundId);
    var message = form.elements.message;
    if (message && !message.value) {
      message.value = v.status === "unavailable"
        ? "Please add me to the waitlist for the " + v.name + ". My dates are: "
        : "I'm interested in the " + v.name + ". My dates are: ";
    }
  }

  var vehicleIds = fleet.all().map(function (x) { return x.id; });

  LL.validate.attach(form, {
    fields: {
      name: [
        ["required", null, "Enter your full name"],
        ["minLength", 2],
        ["maxLength", 80]
      ],
      email: [
        ["required", null, "Enter your email address"],
        ["email"],
        ["maxLength", 120]
      ],
      // Optional, but must be sane if given — we need a way to reply.
      phone: [["phone"]],
      vehicle: [["oneOf", vehicleIds]],
      message: [
        ["required", null, "Tell us what you need"],
        ["minLength", 10, "Give us a little more detail — dates and what the car is for"],
        ["maxLength", 1000]
      ]
    },

    onValid: function (values) {
      var chosen = values.vehicle ? fleet.byId(values.vehicle) : null;

      store.saveBooking({
        ref: store.makeReference(),
        createdAt: new Date().toISOString(),
        status: "enquiry",
        kind: "enquiry",
        vehicle: chosen ? { id: chosen.id, name: chosen.name } : null,
        customer: {
          name: values.name,
          email: values.email,
          phone: values.phone,
          notes: values.message
        }
      });

      form.hidden = true;

      if (successEl) {
        if (successNote) {
          successNote.textContent = chosen
            ? "We have your enquiry about the " + chosen.name + " and will reply to " +
              values.email + ". " + (store.available
                ? "A copy is saved in this browser."
                : "This browser can't save a copy, so keep your own note of it.")
            : "We have your enquiry and will reply to " + values.email + ". " +
              (store.available
                ? "A copy is saved in this browser."
                : "This browser can't save a copy, so keep your own note of it.");
        }

        successEl.hidden = false;
        successEl.setAttribute("tabindex", "-1");
        successEl.focus();
        successEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  });
})(window);
