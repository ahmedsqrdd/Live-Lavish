/* ============================================================
   LL.render — tiny <template> renderer.

   Deliberately not a templating library. Markup stays in the HTML
   inside <template> elements, so the pages remain readable and the
   designer-facing structure is where you'd expect it. This module
   only clones a template and fills declared slots.

   Contract, all driven by data attributes on the template markup:
     [data-field="name"]      -> textContent
     [data-html="name"]       -> innerHTML (only for trusted data)
     [data-attr="href:url"]   -> sets href from model.url
     [data-if="flag"]         -> removed entirely when falsy
     [data-unless="flag"]     -> removed entirely when truthy

   Values are set with textContent, so nothing in LL_DATA can inject
   markup by accident.
   ============================================================ */
(function (global) {
  "use strict";

  var LL = (global.LL = global.LL || {});
  var u = LL.util;

  var get = function (model, path) {
    return path.split(".").reduce(function (acc, key) {
      return acc == null ? undefined : acc[key];
    }, model);
  };

  /** Clone a <template> by id. Returns a DocumentFragment. */
  var tpl = function (id) {
    var t = document.getElementById(id);
    if (!t || !("content" in t)) {
      throw new Error('LL.render: missing <template id="' + id + '">');
    }
    return t.content.cloneNode(true);
  };

  /** Populate a cloned fragment (or any element) from a model. */
  var fill = function (root, model) {
    // Conditionals first — no point filling a node about to be removed.
    u.$$("[data-if]", root).forEach(function (el) {
      if (!get(model, el.getAttribute("data-if"))) el.remove();
      else el.removeAttribute("data-if");
    });
    u.$$("[data-unless]", root).forEach(function (el) {
      if (get(model, el.getAttribute("data-unless"))) el.remove();
      else el.removeAttribute("data-unless");
    });

    u.$$("[data-field]", root).forEach(function (el) {
      var value = get(model, el.getAttribute("data-field"));
      el.textContent = value == null ? "" : String(value);
      el.removeAttribute("data-field");
    });

    u.$$("[data-html]", root).forEach(function (el) {
      var value = get(model, el.getAttribute("data-html"));
      el.innerHTML = value == null ? "" : String(value);
      el.removeAttribute("data-html");
    });

    u.$$("[data-attr]", root).forEach(function (el) {
      el.getAttribute("data-attr").split(",").forEach(function (pair) {
        var bits = pair.split(":");
        var attr = (bits[0] || "").trim();
        var path = (bits.slice(1).join(":") || "").trim();
        if (!attr || !path) return;
        var value = get(model, path);
        if (value == null || value === false) el.removeAttribute(attr);
        else el.setAttribute(attr, String(value));
      });
      el.removeAttribute("data-attr");
    });

    return root;
  };

  /** Clone + fill in one call. */
  var one = function (templateId, model) {
    return fill(tpl(templateId), model);
  };

  /**
   * Replace a container's children with one filled template per model.
   * `decorate(node, model, index)` runs after fill, for anything
   * declarative attributes can't express (event handlers, etc).
   */
  var list = function (container, templateId, models, decorate) {
    if (!container) return [];
    container.textContent = "";
    var frag = document.createDocumentFragment();
    var nodes = [];

    models.forEach(function (model, i) {
      var clone = one(templateId, model);
      // Capture the element before appending — a fragment empties itself.
      var el = clone.firstElementChild;
      if (decorate && el) decorate(el, model, i);
      if (el) nodes.push(el);
      frag.appendChild(clone);
    });

    container.appendChild(frag);
    return nodes;
  };

  /** Build an <option> list, preserving a selected value if still present. */
  var options = function (select, items, opts) {
    if (!select) return;
    var o = opts || {};
    var previous = select.value;
    select.textContent = "";

    if (o.placeholder) {
      var ph = document.createElement("option");
      ph.value = "";
      ph.textContent = o.placeholder;
      select.appendChild(ph);
    }

    items.forEach(function (item) {
      var opt = document.createElement("option");
      opt.value = item.value;
      opt.textContent = item.label;
      if (item.disabled) opt.disabled = true;
      select.appendChild(opt);
    });

    var wanted = o.selected != null ? o.selected : previous;
    if (wanted) select.value = wanted;
  };

  /**
   * The site's image convention: a real <img> layered over a labelled
   * placeholder that shows through if the file is missing. Keeps the
   * photography drop-in workflow described in README.md working.
   */
  var media = function (image, ratio, opts) {
    var o = opts || {};
    var wrap = document.createElement("div");
    wrap.className = "media" + (o.className ? " " + o.className : "");
    if (ratio) wrap.style.setProperty("--ratio", ratio);

    var img = document.createElement("img");
    img.className = "media__img";
    img.src = image.src;
    img.alt = image.alt || "";
    img.loading = o.eager ? "eager" : "lazy";

    var slot = document.createElement("span");
    slot.className = "media__slot";
    if (o.showPath !== false) {
      var b = document.createElement("b");
      b.textContent = image.src;
      slot.appendChild(b);
    }
    slot.appendChild(document.createTextNode(image.slot || ""));

    wrap.appendChild(img);
    wrap.appendChild(slot);
    return wrap;
  };

  LL.render = {
    tpl: tpl,
    fill: fill,
    one: one,
    list: list,
    options: options,
    media: media
  };
})(window);
