/* Noor Motion Pro — Studio controller.
 * Powers the Typography, Transitions, Effects, Graphics and Audio modules while
 * leaving the existing Motion module intact.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var data = NOOR.studioData;
  var renderer = NOOR.studioRender;
  var audioEngine = NOOR.studioAudio;
  var exporter = NOOR.studioExport;
  if (!data || !renderer || !audioEngine || !exporter) return;

  var STORAGE_KEY = "noor.motionpro.studio.v2";
  var FPS = 30;

  function byId(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function slug(s) { return exporter.slug(s); }

  function defaults() {
    return {
      version: 2,
      selections: {},
      params: {},
      favorites: [],
      collections: [],
      custom: [],
      settings: {
        loop: true,
        safe: false,
        alpha: false,
        exportFps: 30,
        videoTrack: 1,
        audioVolume: 0.85
      },
      ui: {
        module: "motion",
        category: {},
        search: {},
        favoritesOnly: false,
        collection: "all"
      }
    };
  }

  function loadState() {
    var state = defaults();
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return state;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return state;
      ["selections", "params", "settings", "ui"].forEach(function (key) {
        if (parsed[key] && typeof parsed[key] === "object") {
          Object.keys(parsed[key]).forEach(function (k) { state[key][k] = parsed[key][k]; });
        }
      });
      if (Array.isArray(parsed.favorites)) state.favorites = parsed.favorites.filter(function (x) { return typeof x === "string"; });
      if (Array.isArray(parsed.collections)) {
        state.collections = parsed.collections.filter(function (c) { return c && typeof c.name === "string" && Array.isArray(c.items); })
          .map(function (c) { return { name: c.name.slice(0, 50), items: c.items.filter(function (x) { return typeof x === "string"; }) }; });
      }
      if (Array.isArray(parsed.custom)) {
        state.custom = parsed.custom.filter(function (item) { return item && item.module && item.id && item.name; });
      }
    } catch (error) { /* isolated origin / malformed storage */ }
    return state;
  }

  var state = loadState();
  var host = null;
  var app = null;
  var activeModule = "motion";
  var playing = false;
  var time = 0;
  var dirty = true;
  var lastFrame = 0;
  var busy = false;
  var audioStartedAt = 0;
  var audioPlaying = false;
  var waveCache = {};
  var lastReport = null;
  var persistTimer = null;

  function persist() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(function () {
      try {
        if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) { /* memory-only */ }
    }, 120);
  }

  function moduleMeta(module) { return data.MODULES[module]; }
  function isStudio() { return activeModule !== "motion"; }
  function itemsFor(module) {
    var base = data.getItems(module);
    var custom = state.custom.filter(function (item) { return item.module === module; });
    return custom.concat(base);
  }
  function findItem(module, id) {
    var all = itemsFor(module);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function itemKey(module, id) { return module + ":" + id; }
  function selectedItem() {
    if (!isStudio()) return null;
    var id = state.selections[activeModule];
    var item = findItem(activeModule, id);
    if (!item) {
      var all = itemsFor(activeModule);
      item = all[0] || null;
      if (item) state.selections[activeModule] = item.id;
    }
    return item;
  }
  function paramsFor(item) {
    if (!item) return {};
    var base = clone(item.params || {});
    var overrides = state.params[itemKey(item.module, item.id)] || {};
    Object.keys(overrides).forEach(function (k) { base[k] = overrides[k]; });
    if (item.module === "titles" || item.module === "graphics") {
      if (!base.aspect) base.aspect = item.aspect || "16:9";
    }
    return base;
  }
  function setParam(key, value) {
    var item = selectedItem();
    if (!item) return;
    var id = itemKey(item.module, item.id);
    if (!state.params[id]) state.params[id] = {};
    state.params[id][key] = value;
    if (key === "duration") {
      var d = durationOf(item, paramsFor(item));
      if (time > d) time = d;
    }
    persist();
    dirty = true;
    updateTimeUI();
  }
  function durationOf(item, params) {
    if (!item) return 3;
    if (item.module === "transitions") return clamp(Number(params.duration) || item.duration, 0.2, 6);
    if (item.module === "audio") return clamp(Number(params.duration) || item.duration, 0.1, item.music ? 12 : 8);
    if (item.module === "effects") return 4;
    return clamp(Number(params.duration) || item.duration, 0.5, 10);
  }

  function isFavorite(item) {
    return !!item && state.favorites.indexOf(itemKey(item.module, item.id)) !== -1;
  }
  function toggleFavorite(item) {
    if (!item) return;
    var key = itemKey(item.module, item.id);
    var index = state.favorites.indexOf(key);
    if (index === -1) state.favorites.push(key); else state.favorites.splice(index, 1);
    persist();
    renderLibrary();
    updateActions();
    toast(index === -1 ? "Added to favorites" : "Removed from favorites", item.name, "info");
  }

  function toast(title, message, type) {
    var stack = byId("toast-stack");
    if (!stack) return;
    var node = el("div", "toast" + (type ? " " + type : ""));
    node.appendChild(el("span", "toast-dot"));
    var copy = el("div");
    copy.appendChild(el("strong", null, title));
    if (message) copy.appendChild(el("span", null, message));
    node.appendChild(copy);
    stack.appendChild(node);
    setTimeout(function () {
      node.classList.add("is-leaving");
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 180);
    }, type === "error" ? 6000 : 4000);
  }
  function setStatus(text, type) {
    var t = byId("status-text");
    var d = byId("status-dot");
    if (t) t.textContent = text;
    if (d) d.className = "status-dot" + (type === "error" ? " is-error" : type === "busy" ? " is-busy" : "");
  }
  function setFooterStats() {
    var count = itemsFor(activeModule).length;
    var favs = 0;
    itemsFor(activeModule).forEach(function (item) { if (isFavorite(item)) favs++; });
    var stats = byId("stats-text");
    if (stats) stats.textContent = count + " items · " + favs + " favorites";
    var badge = byId("host-badge");
    if (badge) badge.textContent = host ? host.label : "Browser preview";
  }

  /* ------------------------------------------------------------------ *
   * Modal / prompt
   * ------------------------------------------------------------------ */
  var modalRoot;
  function closeModal() {
    if (!modalRoot) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = "";
  }
  function openModal(options) {
    if (!modalRoot) return;
    closeModal();
    modalRoot.hidden = false;
    modalRoot.innerHTML = "";
    var modal = el("div", "modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    var head = el("div", "modal-head");
    var copy = el("div");
    copy.appendChild(el("h2", null, options.title));
    if (options.subtitle) copy.appendChild(el("p", null, options.subtitle));
    head.appendChild(copy);
    var close = el("button", "modal-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close dialog");
    close.addEventListener("click", closeModal);
    head.appendChild(close);
    modal.appendChild(head);
    var body = el("div", "modal-body");
    modal.appendChild(body);
    modalRoot.appendChild(modal);
    if (options.body) options.body(body);
    var actions = el("div", "modal-actions");
    (options.actions || []).forEach(function (action) {
      var button = el("button", action.primary ? "primary" : null, action.label);
      button.type = "button";
      button.addEventListener("click", function () { if (action.onClick) action.onClick(button); });
      actions.appendChild(button);
    });
    if (actions.children.length) body.appendChild(actions);
    setTimeout(function () { close.focus(); }, 0);
    return body;
  }
  function promptName(title, defaultValue, callback) {
    var value = defaultValue || "";
    openModal({
      title: title,
      subtitle: "Names are stored in this panel.",
      body: function (body) {
        var label = el("label", "studio-field");
        label.appendChild(el("span", null, "Name"));
        var input = document.createElement("input");
        input.type = "text";
        input.value = value;
        input.id = "studio-prompt-name";
        label.appendChild(input);
        body.appendChild(label);
        setTimeout(function () { input.focus(); input.select(); }, 40);
      },
      actions: [
        { label: "Cancel", onClick: closeModal },
        { label: "Save", primary: true, onClick: function () {
          var v = byId("studio-prompt-name").value.trim();
          if (!v) { toast("Name required", "Enter a name for the preset.", "error"); return; }
          closeModal();
          callback(v.slice(0, 60));
        } }
      ]
    });
  }
  function showTextFallback(text, title, reason) {
    openModal({
      title: title || "Copy JSON",
      subtitle: reason || "",
      body: function (body) {
        var area = document.createElement("textarea");
        area.value = text;
        area.style.width = "100%";
        area.style.height = "240px";
        area.style.background = "#0a0c11";
        area.style.color = "#eef1f7";
        area.style.border = "1px solid rgba(255,255,255,.14)";
        area.style.borderRadius = "7px";
        area.style.padding = "8px";
        area.style.fontFamily = "Consolas, monospace";
        area.style.fontSize = "10px";
        body.appendChild(area);
        area.focus();
        area.select();
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * Library
   * ------------------------------------------------------------------ */
  function categoriesFor(module) {
    var counts = {};
    itemsFor(module).forEach(function (item) { counts[item.category] = (counts[item.category] || 0) + 1; });
    return { counts: counts, names: Object.keys(counts).sort() };
  }
  function renderChips() {
    var container = byId("studio-chips");
    container.innerHTML = "";
    var meta = categoriesFor(activeModule);
    var current = state.ui.category[activeModule] || "All";
    var all = el("button", "category-chip" + (current === "All" ? " is-active" : ""));
    all.type = "button";
    all.dataset.category = "All";
    all.appendChild(document.createTextNode("All"));
    var total = itemsFor(activeModule).length;
    all.appendChild(el("span", "count", String(total)));
    container.appendChild(all);
    meta.names.forEach(function (name) {
      var chip = el("button", "category-chip" + (current === name ? " is-active" : ""));
      chip.type = "button";
      chip.dataset.category = name;
      chip.appendChild(document.createTextNode(name));
      chip.appendChild(el("span", "count", String(meta.counts[name])));
      container.appendChild(chip);
    });
  }
  function collectionKeys() {
    if (state.ui.collection === "all" || state.ui.collection === "favorites") return null;
    var col = state.collections.filter(function (c) { return c.name === state.ui.collection; })[0];
    return col ? col.items : null;
  }
  function matches(item) {
    var search = (state.ui.search[activeModule] || "").trim().toLowerCase();
    if (search) {
      var hay = (item.name + " " + item.desc + " " + item.tags + " " + item.category).toLowerCase();
      if (hay.indexOf(search) === -1) return false;
    }
    var category = state.ui.category[activeModule] || "All";
    if (category !== "All" && item.category !== category) return false;
    if (state.ui.favoritesOnly && !isFavorite(item)) return false;
    if (state.ui.collection === "favorites" && !isFavorite(item)) return false;
    var keys = collectionKeys();
    if (keys && keys.indexOf(itemKey(item.module, item.id)) === -1) return false;
    return true;
  }
  function iconFor(module) {
    if (module === "titles") return "T";
    if (module === "transitions") return "⇄";
    if (module === "effects") return "FX";
    if (module === "graphics") return "◇";
    return "♪";
  }
  function renderLibrary() {    var meta = moduleMeta(activeModule);
    byId("studio-library-eyebrow").textContent = meta.eyebrow;
    byId("studio-library-title").textContent = meta.title;
    byId("studio-count").textContent = itemsFor(activeModule).length + " " + meta.noun + "s";
    byId("studio-search").value = state.ui.search[activeModule] || "";
    byId("studio-favorites-only").checked = !!state.ui.favoritesOnly;
    renderChips();
    var list = byId("studio-list");
    list.innerHTML = "";
    var visible = itemsFor(activeModule).filter(matches);
    visible.forEach(function (item) {
      var card = el("div", "preset-card" + (selectedItem() && selectedItem().id === item.id ? " is-selected" : "") + (item.custom ? " studio-saved" : ""));
      card.dataset.presetId = item.id;
      card.dataset.category = item.category;
      card.setAttribute("role", "option");
      card.tabIndex = 0;
      card.setAttribute("aria-selected", String(selectedItem() && selectedItem().id === item.id));
      card.title = item.name + " — " + item.desc;
      var icon = el("span", "preset-icon");
      icon.textContent = iconFor(item.module);
      icon.style.fontWeight = "800";
      icon.style.fontSize = "12px";
      card.appendChild(icon);
      var copy = el("span", "preset-copy");
      copy.appendChild(el("span", "preset-name", item.name));
      copy.appendChild(el("span", "preset-desc", item.desc));
      card.appendChild(copy);
      var metaCol = el("span", "preset-meta");
      var duration = item.module === "effects" ? "FX" : (item.module === "audio" ? item.duration.toFixed(2) + "s" : (item.duration || 0).toFixed(2) + "s");
      metaCol.appendChild(el("span", "preset-time", duration));
      var star = el("button", "preset-star" + (isFavorite(item) ? " is-fav" : ""));
      star.type = "button";
      star.dataset.favorite = item.id;
      star.setAttribute("aria-label", isFavorite(item) ? "Remove favorite" : "Add favorite");
      star.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9z"/></svg>';
      metaCol.appendChild(star);
      card.appendChild(metaCol);
      list.appendChild(card);
    });
    if (!visible.length) {
      var empty = el("div", "preset-empty");
      empty.appendChild(el("strong", null, "No presets found"));
      empty.appendChild(document.createTextNode("Try another search, category or collection."));
      list.appendChild(empty);
    }
    byId("studio-clear-search").hidden = !state.ui.search[activeModule];
    byId("studio-filter-count").textContent = visible.length + " shown";
    var count = byId("module-tab-count");
    count.textContent = itemsFor(activeModule).length + " " + meta.noun + "s";
    renderCollectionFilter();
    setFooterStats();
  }
  function renderCollectionFilter() {
    var select = byId("studio-collection-filter");
    var current = state.ui.collection;
    select.innerHTML = "";
    var all = document.createElement("option");
    all.value = "all"; all.textContent = "All items";
    select.appendChild(all);
    var fav = document.createElement("option");
    fav.value = "favorites"; fav.textContent = "Favorites";
    select.appendChild(fav);
    state.collections.forEach(function (col) {
      var option = document.createElement("option");
      option.value = col.name;
      option.textContent = col.name + " (" + col.items.length + ")";
      select.appendChild(option);
    });
    if (!Array.prototype.some.call(select.options, function (o) { return o.value === current; })) current = "all";
    select.value = current;
    state.ui.collection = current;
  }

  /* ------------------------------------------------------------------ *
   * Fields
   * ------------------------------------------------------------------ */
  function addField(container, labelText, control, outputText) {
    var field = el("div", "studio-field");
    var label = el("label");
    label.appendChild(el("span", null, labelText));
    var outputEl = null;
    if (outputText != null) outputEl = el("output", null, outputText);
    else if (control && control.__noorOutput) outputEl = control.__noorOutput;
    if (outputEl) label.appendChild(outputEl);
    field.appendChild(label);
    field.appendChild(control);
    container.appendChild(field);
    return field;
  }
  function textInput(value, onInput, multiline) {
    var input = document.createElement(multiline ? "textarea" : "input");
    if (!multiline) input.type = "text";
    input.dir = "auto";
    input.value = value == null ? "" : value;
    input.addEventListener("input", function () { onInput(input.value); });
    return input;
  }
  function rangeInput(value, min, max, step, onInput, format) {
    var wrap = el("div");
    var input = document.createElement("input");
    input.type = "range";
    input.min = min; input.max = max; input.step = step;
    input.value = value;
    var output = el("output", null, format(value));
    wrap.__noorOutput = output;
    input.addEventListener("input", function () {
      var v = Number(input.value);
      output.textContent = format(v);
      onInput(v);
    });
    wrap.appendChild(input);
    return wrap;
  }
  function selectInput(value, options, onChange) {
    var select = document.createElement("select");
    options.forEach(function (opt) {
      var o = document.createElement("option");
      o.value = opt.value;
      o.textContent = opt.label;
      select.appendChild(o);
    });
    select.value = value;
    select.addEventListener("change", function () { onChange(select.value); });
    return select;
  }
  function colorInput(value, onInput) {
    var input = document.createElement("input");
    input.type = "color";
    input.value = /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#ffb45e";
    input.addEventListener("input", function () { onInput(input.value); });
    return input;
  }
  function segmented(value, options, onChange) {
    var row = el("div", "field-row");
    options.forEach(function (opt) {
      var b = el("button", opt.value === value ? "is-active" : "", opt.label);
      b.type = "button";
      b.addEventListener("click", function () {
        row.querySelectorAll("button").forEach(function (x) { x.classList.remove("is-active"); });
        b.classList.add("is-active");
        onChange(opt.value);
      });
      row.appendChild(b);
    });
    return row;
  }
  function checkbox(value, labelText, onChange) {
    var label = el("label", "inline-check");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!value;
    input.addEventListener("change", function () { onChange(input.checked); });
    label.appendChild(input);
    label.appendChild(document.createTextNode(labelText));
    return label;
  }

  var FONT_FAMILIES = [
    { value: '"Segoe UI", Arial, sans-serif', label: "Segoe UI" },
    { value: "Arial, Helvetica, sans-serif", label: "Arial" },
    { value: "Tahoma, sans-serif", label: "Tahoma" },
    { value: '"Trebuchet MS", sans-serif', label: "Trebuchet MS" },
    { value: 'Georgia, "Times New Roman", serif', label: "Georgia" },
    { value: '"Times New Roman", serif', label: "Times New Roman" },
    { value: '"Courier New", monospace', label: "Courier New" },
    { value: '"Dubai", "Segoe UI", sans-serif', label: "Dubai (Arabic)" },
    { value: '"Traditional Arabic", "Times New Roman", serif', label: "Traditional Arabic" },
    { value: '"Cairo", "Segoe UI", sans-serif', label: "Cairo (Arabic)" },
    { value: '"Amiri", "Times New Roman", serif', label: "Amiri (Arabic)" },
    { value: '"Noto Naskh Arabic", "Traditional Arabic", serif', label: "Noto Naskh Arabic" }
  ];
  var FONT_WEIGHTS = [
    { value: "300", label: "Light 300" },
    { value: "400", label: "Regular 400" },
    { value: "500", label: "Medium 500" },
    { value: "600", label: "Semibold 600" },
    { value: "700", label: "Bold 700" },
    { value: "800", label: "Extra bold 800" },
    { value: "900", label: "Black 900" }
  ];

  function addTypographyFields(container, p) {
    addField(container, "Font", selectInput(p.fontFamily || "", [{ value: "", label: "Preset default" }].concat(FONT_FAMILIES), function (v) {
      setParam("fontFamily", v); dirty = true;
    }));
    addField(container, "Weight", selectInput(p.fontWeight ? String(p.fontWeight) : "", [{ value: "", label: "Preset default" }].concat(FONT_WEIGHTS), function (v) {
      setParam("fontWeight", v); dirty = true;
    }));
    addField(container, "Line spacing", rangeInput(p.lineSpacing == null ? 1 : p.lineSpacing, 0.8, 1.8, 0.01, function (v) {
      setParam("lineSpacing", v);
    }, function (v) { return v.toFixed(2) + "×"; }));
    addField(container, "Tracking", rangeInput(p.tracking == null ? 0 : p.tracking, -3, 16, 0.5, function (v) {
      setParam("tracking", v);
    }, function (v) { return v.toFixed(1) + "px"; }));

    var styleRow = el("div", "field-row");
    styleRow.appendChild(checkbox(!!p.gradient, "Gradient", function (v) { setParam("gradient", v); }));
    styleRow.appendChild(checkbox(!!p.outline, "Outline", function (v) { setParam("outline", v); }));
    styleRow.appendChild(checkbox(p.shadow !== false, "Shadow", function (v) { setParam("shadow", v); }));
    addField(container, "Text style", styleRow);
    addField(container, "Gradient end", colorInput(p.gradientColor || p.accent, function (v) { setParam("gradientColor", v); }));
    addField(container, "Outline colour", colorInput(p.outlineColor || p.accent, function (v) { setParam("outlineColor", v); }));
    addField(container, "Outline width", rangeInput(p.outlineWidth == null ? 2 : p.outlineWidth, 0.5, 8, 0.5, function (v) {
      setParam("outlineWidth", v);
    }, function (v) { return v.toFixed(1) + "px"; }));
    addField(container, "Shadow blur", rangeInput(p.shadowBlur == null ? 16 : p.shadowBlur, 0, 48, 1, function (v) {
      setParam("shadowBlur", v);
    }, function (v) { return Math.round(v) + "px"; }));

    addField(container, "Position X", rangeInput(p.posX == null ? 0 : p.posX, -0.25, 0.25, 0.005, function (v) {
      setParam("posX", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Position Y", rangeInput(p.posY == null ? 0 : p.posY, -0.25, 0.25, 0.005, function (v) {
      setParam("posY", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Design scale", rangeInput(p.titleScale == null ? 1 : p.titleScale, 0.5, 2, 0.01, function (v) {
      setParam("titleScale", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Design rotation", rangeInput(p.titleRotation == null ? 0 : p.titleRotation, -45, 45, 0.5, function (v) {
      setParam("titleRotation", v);
    }, function (v) { return v.toFixed(1) + "°"; }));
  }

  function addGraphicsTypographyFields(container, p) {
    addField(container, "Font", selectInput(p.fontFamily || "", [{ value: "", label: "Preset default" }].concat(FONT_FAMILIES), function (v) {
      setParam("fontFamily", v); dirty = true;
    }));
    addField(container, "Weight", selectInput(p.fontWeight ? String(p.fontWeight) : "", [{ value: "", label: "Preset default" }].concat(FONT_WEIGHTS), function (v) {
      setParam("fontWeight", v); dirty = true;
    }));
    var row = el("div", "field-row");
    row.appendChild(checkbox(!!p.outline, "Outline", function (v) { setParam("outline", v); }));
    addField(container, "Text style", row);
    addField(container, "Outline colour", colorInput(p.outlineColor || p.accent, function (v) { setParam("outlineColor", v); }));
    addField(container, "Outline width", rangeInput(p.outlineWidth == null ? 2 : p.outlineWidth, 0.5, 8, 0.5, function (v) {
      setParam("outlineWidth", v);
    }, function (v) { return v.toFixed(1) + "px"; }));
    addField(container, "Position X", rangeInput(p.posX == null ? 0 : p.posX, -0.25, 0.25, 0.005, function (v) {
      setParam("posX", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Position Y", rangeInput(p.posY == null ? 0 : p.posY, -0.25, 0.25, 0.005, function (v) {
      setParam("posY", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Design scale", rangeInput(p.titleScale == null ? 1 : p.titleScale, 0.5, 2, 0.01, function (v) {
      setParam("titleScale", v);
    }, function (v) { return Math.round(v * 100) + "%"; }));
    addField(container, "Design rotation", rangeInput(p.titleRotation == null ? 0 : p.titleRotation, -45, 45, 0.5, function (v) {
      setParam("titleRotation", v);
    }, function (v) { return v.toFixed(1) + "°"; }));
  }

  function renderFields() {
    var item = selectedItem();
    var container = byId("studio-fields");
    container.innerHTML = "";
    if (!item) return;
    var p = paramsFor(item);
    if (activeModule === "titles") {
      addField(container, "Title", textInput(p.title, function (v) { setParam("title", v); }, true));
      addField(container, "Subtitle", textInput(p.subtitle, function (v) { setParam("subtitle", v); }, true));
      addField(container, "Brand", textInput(p.brand, function (v) { setParam("brand", v); }));
      var samples = el("div", "field-row");
      var ar = el("button", null, "Arabic sample");
      ar.type = "button";
      ar.addEventListener("click", function () {
        setParam("title", data.ARABIC_SAMPLE.title);
        setParam("subtitle", data.ARABIC_SAMPLE.subtitle);
        setParam("script", "rtl");
        renderFields(); dirty = true;
      });
      var en = el("button", null, "English sample");
      en.type = "button";
      en.addEventListener("click", function () {
        setParam("title", data.ENGLISH_SAMPLE.title);
        setParam("subtitle", data.ENGLISH_SAMPLE.subtitle);
        setParam("script", "ltr");
        renderFields(); dirty = true;
      });
      samples.appendChild(ar); samples.appendChild(en);
      addField(container, "Samples", samples);
      addField(container, "Script", selectInput(p.script || "auto", [
        { value: "auto", label: "Auto detect" },
        { value: "ltr", label: "English LTR" },
        { value: "rtl", label: "Arabic RTL" }
      ], function (v) { setParam("script", v); dirty = true; }));
      addField(container, "Alignment", segmented(p.align || "left", [
        { value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }
      ], function (v) { setParam("align", v); }));
      addField(container, "Font scale", rangeInput(p.fontSize || 1, 0.55, 1.8, 0.01, function (v) { setParam("fontSize", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addTypographyFields(container, p);
      if (item.layout === "lower-third" || item.layout === "corporate-strap") {
        var shapeRow = el("div", "field-row");
        shapeRow.appendChild(checkbox(p.panel !== false, "Panel", function (v) { setParam("panel", v); }));
        shapeRow.appendChild(checkbox(p.accentBar !== false, "Accent bar", function (v) { setParam("accentBar", v); }));
        addField(container, "Background shape", shapeRow);
      }
      addField(container, "Animation intensity", rangeInput(p.intensity || 1, 0.2, 2, 0.01, function (v) { setParam("intensity", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Duration", rangeInput(p.duration || item.duration, 0.5, 8, 0.05, function (v) { setParam("duration", v); }, function (v) { return v.toFixed(2) + "s"; }));
      var colorRow = el("div", "field-row");
      var colorField = el("div", "studio-field");
      colorField.appendChild(el("label", null, "Text colour"));
      colorField.appendChild(colorInput(p.color, function (v) { setParam("color", v); }));
      var accentField = el("div", "studio-field");
      accentField.appendChild(el("label", null, "Accent"));
      accentField.appendChild(colorInput(p.accent, function (v) { setParam("accent", v); }));
      container.appendChild(colorField);
      container.appendChild(accentField);
      addField(container, "Aspect", selectInput(p.aspect || "16:9", data.ASPECTS.map(function (a) { return { value: a.id, label: a.label }; }), function (v) {
        setParam("aspect", v); dirty = true; updateCanvasLabel();
      }));
      addField(container, "Background", checkbox(p.background, "Include background in export", function (v) { setParam("background", v); updateAlphaBadge(); updateActions(); }));
    } else if (activeModule === "graphics") {
      addField(container, "Title", textInput(p.title, function (v) { setParam("title", v); }, true));
      addField(container, "Subtitle", textInput(p.subtitle, function (v) { setParam("subtitle", v); }, true));
      addField(container, "Brand", textInput(p.brand, function (v) { setParam("brand", v); }));
      addField(container, "Value", textInput(p.value, function (v) { setParam("value", v); }));
      addField(container, "Script", selectInput(p.script || "auto", [
        { value: "auto", label: "Auto detect" },
        { value: "ltr", label: "English LTR" },
        { value: "rtl", label: "Arabic RTL" }
      ], function (v) { setParam("script", v); dirty = true; }));
      var gSamples = el("div", "field-row");
      var gAr = el("button", null, "Arabic sample"); gAr.type = "button";
      gAr.addEventListener("click", function () { setParam("script", "rtl"); setParam("title", data.ARABIC_SAMPLE.brand); setParam("subtitle", data.ARABIC_SAMPLE.subtitle); renderFields(); dirty = true; });
      var gEn = el("button", null, "English sample"); gEn.type = "button";
      gEn.addEventListener("click", function () { setParam("script", "ltr"); setParam("title", data.ENGLISH_SAMPLE.brand); setParam("subtitle", "CINEMATIC MOTION GRAPHICS"); renderFields(); dirty = true; });
      gSamples.appendChild(gAr); gSamples.appendChild(gEn);
      addField(container, "Samples", gSamples);
      addField(container, "Duration", rangeInput(p.duration || item.duration, 0.8, 10, 0.1, function (v) { setParam("duration", v); }, function (v) { return v.toFixed(1) + "s"; }));
      addField(container, "Intensity", rangeInput(p.intensity || 1, 0.2, 2, 0.01, function (v) { setParam("intensity", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addGraphicsTypographyFields(container, p);
      var gColor = el("div", "studio-field");
      gColor.appendChild(el("label", null, "Text colour"));
      gColor.appendChild(colorInput(p.color, function (v) { setParam("color", v); }));
      var gAccent = el("div", "studio-field");
      gAccent.appendChild(el("label", null, "Accent"));
      gAccent.appendChild(colorInput(p.accent, function (v) { setParam("accent", v); }));
      container.appendChild(gColor); container.appendChild(gAccent);
      addField(container, "Aspect", selectInput(p.aspect || item.aspect || "16:9", data.ASPECTS.map(function (a) { return { value: a.id, label: a.label }; }), function (v) {
        setParam("aspect", v); dirty = true; updateCanvasLabel();
      }));
      addField(container, "Background", checkbox(p.background !== false, "Include background in export", function (v) { setParam("background", v); updateAlphaBadge(); updateActions(); }));
    } else if (activeModule === "transitions") {
      addField(container, "Duration", rangeInput(p.duration || item.duration, 0.2, 3, 0.05, function (v) { setParam("duration", v); }, function (v) { return v.toFixed(2) + "s"; }));
      addField(container, "Speed", segmented(Number(p.speed) || 1, [
        { value: 0.6, label: "Slow" }, { value: 1, label: "Normal" }, { value: 1.6, label: "Fast" }
      ], function (v) { setParam("speed", Number(v)); }));
      addField(container, "Intensity", rangeInput(p.intensity || 1, 0.2, 2, 0.01, function (v) { setParam("intensity", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Direction", segmented(p.direction || "center", [
        { value: "left", label: "←" }, { value: "right", label: "→" }, { value: "up", label: "↑" }, { value: "down", label: "↓" }, { value: "center", label: "◎" }
      ], function (v) { setParam("direction", v); }));
      addField(container, "Easing", selectInput(p.easing || "easeInOut", NOOR.core.EASING_OPTIONS.filter(function (e) { return e.id !== "auto"; }).map(function (e) { return { value: e.id, label: e.label }; }), function (v) { setParam("easing", v); }));
      addField(container, "Style", el("div", "studio-native-details", "Soft/Hard style is part of the selected preset."));
    } else if (activeModule === "effects") {
      addField(container, "Amount", rangeInput(p.amount || 0.5, 0, 2, 0.01, function (v) { setParam("amount", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Radius / size", rangeInput(p.radius || 0.5, 0, 2, 0.01, function (v) { setParam("radius", v); }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Angle", rangeInput(p.angle || 0, -180, 180, 1, function (v) { setParam("angle", v); }, function (v) { return Math.round(v) + "°"; }));
      addField(container, "Speed", rangeInput(p.speed || 1, 0.2, 3, 0.01, function (v) { setParam("speed", v); }, function (v) { return v.toFixed(2) + "×"; }));
      var eColor = el("div", "studio-field");
      eColor.appendChild(el("label", null, "Colour"));
      eColor.appendChild(colorInput(p.color, function (v) { setParam("color", v); }));
      container.appendChild(eColor);
      var nativeInfo = item.native && item.native.candidates ? item.native.candidates.join(" / ") : "No native match candidate";
      addField(container, "Native candidate", el("div", "studio-native-details", nativeInfo));
    } else if (activeModule === "audio") {
      var audioMax = item.music ? 12 : 6;
      addField(container, "Duration", rangeInput(p.duration || item.duration, item.music ? 2 : 0.1, audioMax, 0.02, function (v) { setParam("duration", v); waveCache = {}; }, function (v) { return v.toFixed(2) + "s"; }));
      addField(container, "Pitch", rangeInput(p.pitch || 1, 0.5, 2, 0.01, function (v) { setParam("pitch", v); waveCache = {}; }, function (v) { return v.toFixed(2) + "×"; }));
      addField(container, "Intensity", rangeInput(p.intensity || 1, 0.2, 2, 0.01, function (v) { setParam("intensity", v); waveCache = {}; }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Volume", rangeInput(p.volumeDb == null ? 0 : p.volumeDb, -60, 12, 0.5, function (v) { setParam("volumeDb", v); waveCache = {}; }, function (v) { return v.toFixed(1) + " dB"; }));
      addField(container, "Fade in", rangeInput(p.fadeIn == null ? 0.01 : p.fadeIn, 0, 2, 0.01, function (v) { setParam("fadeIn", v); waveCache = {}; }, function (v) { return v.toFixed(2) + "s"; }));
      addField(container, "Fade out", rangeInput(p.fadeOut == null ? 0.02 : p.fadeOut, 0, 2, 0.01, function (v) { setParam("fadeOut", v); waveCache = {}; }, function (v) { return v.toFixed(2) + "s"; }));
      addField(container, "Fade curve", selectInput(p.fadeCurve || "linear", [
        { value: "linear", label: "Linear" },
        { value: "smooth", label: "Smooth" },
        { value: "exponential", label: "Exponential" }
      ], function (v) { setParam("fadeCurve", v); waveCache = {}; }));
      addField(container, "Stereo width", rangeInput(p.width == null ? 0.7 : p.width, 0, 1, 0.01, function (v) { setParam("width", v); waveCache = {}; }, function (v) { return Math.round(v * 100) + "%"; }));
      addField(container, "Category", el("div", "studio-native-details", item.category + " · " + item.variant + " variant"));
      addField(container, "Waveform", el("div", "field-hint", "The waveform is generated from the real PCM output, including volume and fades."));
    }
  }

  function updateCanvasLabel() {
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    var aspect = (activeModule === "transitions" || activeModule === "effects" || activeModule === "audio") ? "16:9" : (p.aspect || item.aspect || "16:9");
    var size = data.aspectSize(aspect);
    byId("studio-canvas-label").textContent = size.label + " · " + size.width + "×" + size.height;
  }
  function updateAlphaBadge() {
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    var transparent = (activeModule === "titles" || activeModule === "graphics") && (state.settings.alpha || !p.background);
    var badge = byId("studio-alpha-badge");
    badge.hidden = !transparent;
    if (transparent) badge.textContent = state.settings.alpha ? "ALPHA VIEW" : "ALPHA EXPORT";
  }

  /* ------------------------------------------------------------------ *
   * Actions / native status
   * ------------------------------------------------------------------ */
  function isPremiere() { return host && host.kind === "premiere"; }
  function updateActions() {
    var item = selectedItem();
    if (!item) return;
    var primary = byId("studio-primary");
    var secondary = byId("studio-export");
    secondary.disabled = false;
    byId("studio-save-custom").disabled = false;
    byId("studio-copy").disabled = false;
    secondary.hidden = false;
    if (activeModule === "titles" || activeModule === "graphics") {
      var fullFrame = !!paramsFor(item).background;
      primary.textContent = isPremiere() ? "Export & insert in Premiere" : (fullFrame ? "Download JPEG sequence" : "Download PNG sequence");
      secondary.textContent = isPremiere() ? "Export to folder only" : (fullFrame ? "Download ZIP" : "Download PNG ZIP");
      secondary.disabled = false;
    } else if (activeModule === "transitions") {
      primary.textContent = "Apply transition";
      if (supportsTransitionOverlay(item)) {
        secondary.textContent = "Export energy overlay";
        secondary.disabled = false;
      } else {
        secondary.textContent = "Replay";
        secondary.disabled = false;
      }
    } else if (activeModule === "effects") {
      primary.textContent = isPremiere() ? "Apply native effect" : "Simulate native effect";
      var overlay = ["grain", "vignette", "lens-flare", "light-rays"].indexOf(item.effect) !== -1;
      secondary.textContent = overlay ? "Export overlay ZIP" : "Native required";
      secondary.disabled = !overlay;
    } else if (activeModule === "audio") {
      primary.textContent = isPremiere() ? "Insert at playhead" : "Download WAV";
      secondary.textContent = isPremiere() ? "Export WAV only" : "Download WAV";
      secondary.disabled = false;
      secondary.hidden = !isPremiere();
    }
    primary.disabled = busy;
    secondary.disabled = busy || secondary.disabled;
    byId("studio-alpha-toggle").disabled = !(activeModule === "titles" || activeModule === "graphics");
    renderNativeCard();
    updateAudioPanel();
    updateAlphaBadge();
    updateCanvasLabel();
  }
  function renderNativeCard() {
    var item = selectedItem();
    if (!item) return;
    var badge = byId("studio-native-badge");
    var text = byId("studio-native-text");
    var details = byId("studio-native-details");
    badge.className = "";
    var badgeText = isPremiere() ? "PREMIERE" : "PREVIEW";
    if (isPremiere() && lastReport && lastReport.status) {
      badgeText += " · " + String(lastReport.status).toUpperCase();
      badge.classList.add("status-" + lastReport.status);
    } else if (isPremiere() && lastReport && lastReport.verified === false) {
      badgeText += " · UNVERIFIED";
      badge.classList.add("status-unverified");
    }
    badge.textContent = badgeText;
    if (!badge.className) badge.style.color = isPremiere() ? "var(--ok)" : "var(--accent)";
    var message = "";
    if (activeModule === "titles") message = isPremiere()
      ? "Transparent PNG sequence → project import → timeline insert on V" + ((Number(state.settings.videoTrack) || 0) + 1) + ". Text is baked; native Premiere text creation is not exposed by UXP."
      : "PNG frames are rendered and packaged locally. Download and import as a numbered still sequence.";
    else if (activeModule === "graphics") message = isPremiere()
      ? "The full graphic renders to PNG frames and is inserted on V" + ((Number(state.settings.videoTrack) || 0) + 1) + " at the playhead."
      : "A real PNG sequence is generated in the browser as a ZIP archive.";
    else if (activeModule === "transitions") message = isPremiere()
      ? "Native transition is applied when a matching Premiere transition exists; otherwise paired Motion keyframes are written to both clips."
      : "Paired Motion transitions are simulated. Open in Premiere for native transition insertion.";
    else if (activeModule === "effects") message = isPremiere()
      ? "VideoFilterFactory inserts a native effect and maps known parameters. Overlay effects can also be exported as PNG sequences."
      : "Canvas preview with real PNG overlay export for grain, vignette, flare and light rays.";
    else if (activeModule === "audio") message = isPremiere()
      ? "Real 48 kHz / 16-bit WAV written to disk, imported and inserted on A1 at the playhead."
      : "Real WAV generated in the browser; Web Audio preview uses the same PCM data.";
    text.textContent = message;
    var lines = [];
    if (lastReport && lastReport.kind && lastReport.module === activeModule) {
      (lastReport.details || []).forEach(function (line) { lines.push(line); });
      (lastReport.warnings || []).forEach(function (line) { lines.push("⚠ " + line); });
    } else if (isPremiere() && host && host.state) {
      lines.push(host.state.ready ? "Premiere bridge ready." : (host.state.reason || "Open a project and sequence."));
    } else {
      lines.push("Browser preview is fully independent of Premiere.");
    }
    details.innerHTML = "";
    lines.forEach(function (line) { details.appendChild(el("span", null, line)); });
    var note = byId("studio-output-note");
    if (activeModule === "titles") note.textContent = "Typography is rendered with canvas Arabic shaping / RTL and exported as PNG frames (or JPEG when a background is included). Premiere UXP cannot create editable native text clips.";
    else if (activeModule === "graphics") note.textContent = "Motion graphics render as complete image sequences with real animation frames. Full-frame graphics use JPEG; transparent overlays use PNG.";
    else if (activeModule === "transitions") note.textContent = "Apply uses the incoming clip and the adjacent outgoing clip on the same track (cut gap ≤ 0.12s). Native transitions report submitted; paired Motion fallback reports applied only after keyframe readback.";
    else if (activeModule === "effects") note.textContent = "Native Premiere effects are inserted by match name when available. Overlay effects generate transparent PNG frames for compositing.";
    else if (activeModule === "audio") note.textContent = "Sound effects and music beds are synthesized from PCM. Export is a real WAV; volume and fades are applied to the waveform and can be written as native audio keyframes in Premiere.";
  }
  function showReport(report) {
    lastReport = report ? Object.assign({ module: activeModule }, report) : null;
    renderNativeCard();
    if (report) {
      if (report.warnings && report.warnings.length) toast(report.preset || "Done with warnings", report.warnings[0], "info");
      else toast(report.ok ? "Completed" : "Action failed", report.preset || "", report.ok ? "info" : "error");
    }
  }

  /* ------------------------------------------------------------------ *
   * Canvas / playback
   * ------------------------------------------------------------------ */
  function getSamples() {
    var item = selectedItem();
    if (!item || activeModule !== "audio") return null;
    var p = paramsFor(item);
    var key = item.id + "|" + p.duration + "|" + p.pitch + "|" + p.intensity + "|" + p.width + "|" + p.volumeDb + "|" + p.fadeIn + "|" + p.fadeOut + "|" + p.fadeCurve;
    if (!waveCache[key]) {
      try { waveCache[key] = audioEngine.generate(item.sound, item.variant, p).samples; } catch (error) { waveCache[key] = new Float32Array(64); }
    }
    return waveCache[key];
  }
  function currentAspect() {
    var item = selectedItem();
    var p = item ? paramsFor(item) : { aspect: "16:9" };
    if (activeModule === "transitions" || activeModule === "effects" || activeModule === "audio") return "16:9";
    return p.aspect || (item && item.aspect) || "16:9";
  }
  function drawChecker(ctx, w, h) {
    ctx.fillStyle = "#101318";
    ctx.fillRect(0, 0, w, h);
    var size = Math.max(18, Math.round(w / 40));
    ctx.fillStyle = "rgba(255,255,255,.045)";
    for (var y = 0; y < h; y += size) {
      for (var x = 0; x < w; x += size) {
        if (((x / size) + (y / size)) % 2 === 0) ctx.fillRect(x, y, size, size);
      }
    }
  }
  function fitCanvas(size) {
    var canvas = byId("studio-canvas");
    if (canvas.width !== size.width || canvas.height !== size.height) {
      canvas.width = size.width;
      canvas.height = size.height;
    }
    var stage = byId("studio-stage");
    var availW = Math.max(80, stage.clientWidth - 12);
    var availH = Math.max(80, stage.clientHeight - 12);
    var scale = Math.min(availW / size.width, availH / size.height);
    canvas.style.width = Math.max(1, Math.round(size.width * scale)) + "px";
    canvas.style.height = Math.max(1, Math.round(size.height * scale)) + "px";
  }
  function draw() {
    if (!isStudio()) return;
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    var aspect = currentAspect();
    var size = data.aspectSize(aspect);
    fitCanvas(size);
    var canvas = byId("studio-canvas");
    var ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    var alphaView = state.settings.alpha && (activeModule === "titles" || activeModule === "graphics");
    if (alphaView) {
      drawChecker(ctx, size.width, size.height);
      if (activeModule === "graphics" && p.background !== false) {
        p = Object.assign({}, p, { background: false });
      }
    }
    renderer.render(ctx, activeModule, item, p, time, {
      width: size.width,
      height: size.height,
      preview: !alphaView,
      alphaPreview: alphaView,
      aspect: aspect,
      fps: FPS,
      samples: activeModule === "audio" ? getSamples() : null
    });
    if (state.settings.safe) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,.32)";
      ctx.setLineDash([9, 7]);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(size.width * 0.05, size.height * 0.05, size.width * 0.9, size.height * 0.9);
      ctx.strokeStyle = "rgba(255,255,255,.16)";
      ctx.strokeRect(size.width * 0.1, size.height * 0.1, size.width * 0.8, size.height * 0.8);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(size.width / 2, size.height * 0.46);
      ctx.lineTo(size.width / 2, size.height * 0.54);
      ctx.moveTo(size.width * 0.485, size.height / 2);
      ctx.lineTo(size.width * 0.515, size.height / 2);
      ctx.stroke();
      ctx.restore();
    }
    updateTimeUI();
  }
  function currentDuration() {
    var item = selectedItem();
    if (!item) return 3;
    return durationOf(item, paramsFor(item));
  }
  function updateTimeUI() {
    var dur = currentDuration();
    byId("studio-time-current").textContent = NOOR.timecode(time, FPS);
    byId("studio-time-total").textContent = NOOR.timecode(dur, FPS);
    var scrub = byId("studio-scrubber");
    scrub.max = String(Math.max(0.1, dur));
    scrub.step = String(1 / FPS);
    if (document.activeElement !== scrub) scrub.value = String(Math.min(time, dur));
    byId("studio-wave-info").textContent = activeModule === "audio" ? time.toFixed(2) + "s / " + dur.toFixed(2) + "s" : "—";
  }
  function updatePlayingUi() {
    var stage = byId("studio-stage");
    var appEl = byId("app");
    stage.classList.toggle("is-playing", playing);
    appEl.classList.toggle("is-studio-playing", playing);
    byId("studio-play-btn").setAttribute("aria-label", playing ? "Pause" : "Play");
    byId("studio-stage-play").setAttribute("aria-label", playing ? "Pause preview" : "Play preview");
    byId("studio-loop-toggle").classList.toggle("is-active", !!state.settings.loop);
    byId("studio-loop-toggle").setAttribute("aria-pressed", String(!!state.settings.loop));
    byId("studio-safe-toggle").classList.toggle("is-active", !!state.settings.safe);
    byId("studio-safe-toggle").setAttribute("aria-pressed", String(!!state.settings.safe));
    byId("studio-alpha-toggle").classList.toggle("is-active", !!state.settings.alpha);
    byId("studio-alpha-toggle").setAttribute("aria-pressed", String(!!state.settings.alpha));
    byId("app").dataset.module = activeModule;
  }
  function togglePlay() {
    if (!isStudio()) return;
    if (activeModule === "audio") {
      if (playing || audioPlaying) { stopAudio(); playing = false; updatePlayingUi(); return; }
      playSelectedAudio();
      return;
    }
    if (!playing && time >= currentDuration() - 0.0001) time = 0;
    playing = !playing;
    updatePlayingUi();
    dirty = true;
  }
  function playSelectedAudio() {
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    if (!audioEngine.isAvailable()) { toast("Audio preview unavailable", "Web Audio is not available in this host. WAV export still works.", "error"); return; }
    audioEngine.stop();
    time = 0;
    audioStartedAt = Date.now();
    audioPlaying = true;
    playing = true;
    updatePlayingUi();
    dirty = true;
    audioEngine.play(item.sound, item.variant, p, function () {
      audioPlaying = false;
      playing = false;
      time = currentDuration();
      updatePlayingUi();
      dirty = true;
    }).then(function (result) {
      if (!result.ok) { audioPlaying = false; playing = false; toast("Audio preview failed", result.error, "error"); }
    });
  }
  function stopAudio() {
    audioPlaying = false;
    try { audioEngine.stop(); } catch (error) { /* noop */ }
    updatePlayingUi();
  }

  /* ------------------------------------------------------------------ *
   * Export / apply
   * ------------------------------------------------------------------ */
  function setBusy(value, label) {
    busy = !!value;
    var primary = byId("studio-primary");
    var secondary = byId("studio-export");
    if (busy) {
      primary.dataset.label = primary.textContent;
      primary.textContent = label || "Working…";
      primary.disabled = true;
      secondary.disabled = true;
      setStatus(label || "Working…", "busy");
    } else {
      primary.disabled = false;
      secondary.disabled = false;
      updateActions();
      setStatus("Studio ready", "ok");
    }
  }
  function exportPayloadName(item) {
    return "noor-" + item.module + "-" + slug(item.name);
  }
  async function exportSequence(insert) {
    if (busy) return;
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    var aspect = currentAspect();
    var size = data.aspectSize(aspect);
    var fps = Number(state.settings.exportFps) || 30;
    var duration = currentDuration();
    var frameCount = Math.min(180, Math.max(2, Math.round(duration * fps)));
    setBusy(true, "Rendering " + frameCount + " frames…");
    try {
      await new Promise(function (r) { setTimeout(r, 40); });
      var frames = exporter.renderPngFrames(activeModule, item, p, {
        fps: fps,
        duration: duration,
        width: size.width,
        height: size.height,
        aspect: aspect,
        name: exportPayloadName(item),
        maxFrames: frameCount,
        format: p.background === true ? "jpeg" : "png"
      });
      var report = await host.savePngSequence({
        name: exportPayloadName(item),
        frames: frames,
        insert: !!insert,
        videoTrack: Number(state.settings.videoTrack) || 0,
        fps: fps,
        width: size.width,
        height: size.height
      });
      if (!report.ok) {
        if (!report.cancelled) toast("Export failed", report.error || "Unknown error", "error");
      } else {
        showReport(Object.assign({ ok: true, kind: activeModule, preset: item.name }, report));
        var msg = report.simulated
          ? "Downloaded " + frames.length + " frames as a ZIP."
          : "Export complete: " + frames.length + " image frames.";
        toast(insert ? "Sequence exported" : "Image sequence exported", msg, "info");
      }
    } catch (error) {
      toast("Export failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function exportOverlay() {
    if (busy) return;
    var item = selectedItem();
    if (!item || activeModule !== "effects") return;
    if (["grain", "vignette", "lens-flare", "light-rays"].indexOf(item.effect) === -1) {
      toast("Native effect required", "This effect cannot be represented as a transparent overlay.", "info");
      return;
    }
    var p = paramsFor(item);
    var fps = 12;
    var frameCount = 12;
    var overlayWidth = 720;
    var overlayHeight = 405;
    setBusy(true, "Rendering overlay…");
    try {
      await new Promise(function (r) { setTimeout(r, 40); });
      var frames = [];
      for (var i = 0; i < frameCount; i++) {
        var canvas = renderer.renderOverlayFrame(item, p, i / fps, overlayWidth, overlayHeight);
        frames.push({ index: i + 1, name: exportPayloadName(item) + "_" + String(i + 1).padStart(4, "0") + ".png", dataUrl: canvas.toDataURL("image/png") });
      }
      var report = await host.savePngSequence({
        name: exportPayloadName(item) + "-overlay",
        frames: frames,
        insert: isPremiere(),
        videoTrack: Number(state.settings.videoTrack) || 0,
        fps: fps,
        width: overlayWidth,
        height: overlayHeight
      });
      if (!report.ok) toast("Overlay export failed", report.error || "", "error");
      else {
        showReport(Object.assign({ ok: true, kind: "effects", preset: item.name }, report));
        toast("Overlay exported", frames.length + " transparent PNG frames at 720×405 · 12 fps loop.", "info");
      }
    } catch (error) {
      toast("Overlay export failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  function exportAudio(insert) {
    if (busy) return;
    var item = selectedItem();
    if (!item || activeModule !== "audio") return;
    var p = paramsFor(item);
    setBusy(true, "Rendering WAV…");
    setTimeout(async function () {
      try {
        var sound = audioEngine.generate(item.sound, item.variant, p);
        var wav = audioEngine.encodeWav(sound.samples, sound.sampleRate, sound.width);
        var filename = exportPayloadName(item) + ".wav";
        var report = await host.saveAudio({ filename: filename, wavBytes: wav, insert: !!insert });
        if (!report.ok) {
          if (!report.cancelled) toast("Sound export failed", report.error || "", "error");
        } else {
          showReport(Object.assign({ ok: true, kind: "audio", preset: item.name }, report));
          toast(insert ? "Sound exported" : "WAV downloaded", (wav.length / 1024).toFixed(0) + " KB · " + filename, "info");
        }
      } catch (error) {
        toast("Sound export failed", error.message, "error");
      } finally {
        setBusy(false);
      }
    }, 40);
  }
  async function applyTransition() {
    if (busy) return;
    var item = selectedItem();
    if (!item || activeModule !== "transitions") return;
    var p = paramsFor(item);
    setBusy(true, "Applying transition…");
    try {
      var report = await host.applyTransition(item, p);
      showReport(report);
      var native = report.nativeTransition ? "Native: " + report.nativeTransition : "Paired Motion fallback";
      var title = report.status === "applied" ? "Transition applied & verified"
        : report.status === "submitted" ? "Transition submitted"
        : report.status === "unverified" ? "Transition written — unverified"
        : report.simulated ? "Transition simulated" : "Transition submitted";
      toast(title, native + " · " + (report.keyframes || 0) + " keyframes", report.ok ? "info" : "error");
    } catch (error) {
      toast("Transition failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function applyEffect() {
    if (busy) return;
    var item = selectedItem();
    if (!item || activeModule !== "effects") return;
    setBusy(true, "Applying effect…");
    try {
      var report = await host.applyNativeEffect(item, paramsFor(item));
      showReport(report);
      toast(report.simulated ? "Effect simulated" : report.verified ? "Native effect applied" : "Effect submitted", report.nativeEffect || item.name, "info");
    } catch (error) {
      toast("Effect failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function primaryAction() {
    if (activeModule === "titles" || activeModule === "graphics") return exportSequence(isPremiere());
    if (activeModule === "transitions") return applyTransition();
    if (activeModule === "effects") return applyEffect();
    if (activeModule === "audio") return exportAudio(isPremiere());
  }
  async function secondaryAction() {
    if (activeModule === "titles" || activeModule === "graphics") return exportSequence(false);
    if (activeModule === "transitions") {
      var transitionItem = selectedItem();
      if (supportsTransitionOverlay(transitionItem)) return exportTransitionOverlay();
      time = 0; playing = true; updatePlayingUi(); dirty = true; return;
    }
    if (activeModule === "effects") return exportOverlay();
    if (activeModule === "audio") return exportAudio(!isPremiere());
  }

  function supportsTransitionOverlay(item) {
    return !!item && ["light", "glitch", "blur", "whip", "spin", "camera", "film-burn"].indexOf(item.family) !== -1;
  }

  async function exportTransitionOverlay() {
    if (busy) return;
    var item = selectedItem();
    if (!item || activeModule !== "transitions" || !supportsTransitionOverlay(item)) {
      toast("No overlay available", "This transition family has a native match or should use the paired-Motion fallback.", "info");
      return;
    }
    var p = paramsFor(item);
    var duration = Number(p.duration) || item.duration;
    var fps = 16;
    var frameCount = Math.min(24, Math.max(8, Math.round(duration * fps)));
    var overlayWidth = 720;
    var overlayHeight = 405;
    setBusy(true, "Rendering transition overlay.");
    try {
      await new Promise(function (r) { setTimeout(r, 40); });
      var frames = [];
      for (var i = 0; i < frameCount; i++) {
        var canvas = renderer.renderTransitionOverlayFrame(item, p, i / fps, overlayWidth, overlayHeight);
        if (!canvas) break;
        frames.push({ index: i + 1, name: exportPayloadName(item) + "_" + String(i + 1).padStart(4, "0") + ".png", dataUrl: canvas.toDataURL("image/png") });
      }
      if (!frames.length) throw new Error("This transition produced no overlay frames.");
      var report = await host.savePngSequence({
        name: exportPayloadName(item) + "-overlay",
        frames: frames,
        insert: false,
        videoTrack: Number(state.settings.videoTrack) || 0,
        fps: fps,
        width: overlayWidth,
        height: overlayHeight
      });
      if (!report.ok) toast("Overlay export failed", report.error || "", "error");
      else {
        showReport(Object.assign({ ok: true, kind: "transition-overlay", preset: item.name }, report));
        toast("Energy overlay exported",
          frames.length + " transparent PNG frames at 720×405 · " + fps + " fps. Place above the cut as a compositing layer; it supplements the paired-Motion transition.",
          "info");
      }
    } catch (error) {
      toast("Overlay export failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------------------------------------------ *
   * Custom presets / JSON / collections
   * ------------------------------------------------------------------ */
  function saveCustom() {
    var item = selectedItem();
    if (!item) return;
    var p = paramsFor(item);
    promptName("Save custom preset", item.name + " Custom", function (name) {
      var custom = clone(item);
      custom.id = "custom-" + item.module + "-" + Date.now().toString(36);
      custom.baseId = item.baseId || item.id;
      custom.name = name;
      custom.desc = "Custom preset from " + item.name;
      custom.category = "Custom";
      custom.custom = true;
      custom.params = clone(p);
      custom.tags = ((item.tags || "") + " custom").toLowerCase();
      state.custom.push(custom);
      state.selections[item.module] = custom.id;
      persist();
      renderLibrary();
      selectItem(custom.id);
      toast("Custom preset saved", name, "info");
    });
  }
  function copyJson() {
    var item = selectedItem();
    if (!item) return;
    var payload = {
      format: "noor-studio-preset",
      version: 1,
      exportedAt: new Date().toISOString(),
      generator: "Noor Motion Pro 2.4.0 Studio",
      module: item.module,
      item: Object.assign({}, clone(item), { params: clone(paramsFor(item)) })
    };
    var text = JSON.stringify(payload, null, 2);
    var done = function (ok, error) {
      if (ok) toast("Preset JSON copied", item.name, "info");
      else showTextFallback(text, "Copy preset JSON", error);
    };
    if (host && host.copyText) host.copyText(text).then(function (r) { done(r.ok, r.error); });
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function (e) { done(false, e.message); });
    else done(false, "Clipboard unavailable.");
  }
  function importItem(payload) {
    if (!payload || payload.format !== "noor-studio-preset" || !payload.module || !payload.item) {
      throw new Error("Not a Noor Studio preset file.");
    }
    if (!data.MODULES[payload.module]) throw new Error("Unknown studio module.");
    var source = payload.item;
    var base = clone(source);
    base.id = "custom-" + payload.module + "-" + Date.now().toString(36);
    base.module = payload.module;
    base.name = String(source.name || "Imported Studio Preset").slice(0, 80) + " (imported)";
    base.desc = String(source.desc || "Imported studio preset").slice(0, 120);
    base.category = "Custom";
    base.custom = true;
    base.params = clone(source.params || {});
    base.tags = ((source.tags || "") + " custom imported").toLowerCase();
    state.custom.push(base);
    state.selections[payload.module] = base.id;
    persist();
    if (isStudio() && activeModule === payload.module) { renderLibrary(); renderFields(); updateActions(); }
    return base;
  }
  function importStudioText(text) {
    try {
      var payload = JSON.parse(text);
      var item = importItem(payload);
      activateModule(item.module);
      selectItem(item.id);
      toast("Studio preset imported", item.name, "info");
    } catch (error) {
      toast("Import failed", error.message, "error");
    }
  }
  function openNewCollection(withCurrent) {
    promptName("New collection", "My Collection", function (name) {
      if (state.collections.some(function (c) { return c.name === name; })) {
        toast("Collection exists", name, "error");
        return;
      }
      var items = [];
      if (withCurrent) {
        var item = selectedItem();
        if (item) items.push(itemKey(item.module, item.id));
      }
      state.collections.push({ name: name, items: items });
      state.ui.collection = name;
      persist();
      renderLibrary();
      toast("Collection created", name + (items.length ? " · current item added" : ""), "info");
    });
  }
  function addToCollection() {
    var item = selectedItem();
    if (!item) return;
    var current = state.ui.collection;
    if (current === "all" || current === "favorites") {
      openNewCollection(true);
      return;
    }
    var col = state.collections.filter(function (c) { return c.name === current; })[0];
    if (!col) return;
    var key = itemKey(item.module, item.id);
    if (col.items.indexOf(key) === -1) {
      col.items.push(key);
      persist();
      renderLibrary();
      toast("Added to collection", current, "info");
    } else {
      toast("Already in collection", current, "info");
    }
  }
  function autoFavorite() { /* placeholder for future collection shortcuts */ }

  /* ------------------------------------------------------------------ *
   * Module / UI state
   * ------------------------------------------------------------------ */
  function activateModule(module) {
    if (module === "motion") {
      activeModule = "motion";
      document.querySelectorAll(".module-tab").forEach(function (tab) { tab.classList.toggle("is-active", tab.dataset.module === "motion"); });
      byId("studio-layout").hidden = true;
      byId("motion-layout").hidden = false;
      byId("app").dataset.module = "motion";
      byId("app").classList.remove("is-studio-playing");
      byId("module-tab-count").textContent = (window.NOOR && NOOR.core ? NOOR.core.PRESETS.length : 83) + " motion presets";
      if (app && app.setSuspended) app.setSuspended(false);
      stopAudio();
      playing = false;
      document.querySelectorAll("#motion-layout .pane").forEach(function (pane) {
        pane.classList.toggle("is-mobile-active", pane.dataset.pane === byId("app").dataset.pane);
      });
      setStatus("Motion module ready", "ok");
      return;
    }
    if (!data.MODULES[module]) return;
    activeModule = module;
    stopAudio();
    playing = false;
    time = 0;
    lastReport = null;
    document.querySelectorAll(".module-tab").forEach(function (tab) { tab.classList.toggle("is-active", tab.dataset.module === module); });
    byId("motion-layout").hidden = true;
    byId("studio-layout").hidden = false;
    byId("app").dataset.module = module;
    if (app && app.setSuspended) app.setSuspended(true);
    var item = selectedItem();
    if (!item) {
      var all = itemsFor(module);
      if (all.length) state.selections[module] = all[0].id;
    }
    item = selectedItem();
    if (item) {
      // keep selections consistent
      state.selections[module] = item.id;
    }
    document.querySelectorAll("#studio-layout .pane").forEach(function (pane) {
      pane.classList.toggle("is-mobile-active", pane.dataset.pane === byId("app").dataset.pane);
    });
    renderLibrary();
    renderFields();
    updateActions();
    updatePlayingUi();
    updateTimeUI();
    updateCanvasLabel();
    dirty = true;
    var meta = moduleMeta(module);
    byId("studio-stage-title").textContent = meta.title;
    byId("studio-module-label").textContent = meta.eyebrow;
    playing = module !== "audio";
    updatePlayingUi();
    setStatus(meta.title + " · " + itemsFor(module).length + " presets", "ok");
    setFooterStats();
  }

  function updateSelectedCard() {
    var item = selectedItem();
    document.querySelectorAll("#studio-list .preset-card").forEach(function (card) {
      var active = item && card.dataset.presetId === item.id;
      card.classList.toggle("is-selected", !!active);
      card.setAttribute("aria-selected", String(!!active));
    });
  }

  function selectItem(id) {
    if (!isStudio()) return;
    var item = findItem(activeModule, id);
    if (!item) return;
    state.selections[activeModule] = item.id;
    persist();
    time = 0;
    lastReport = null;
    stopAudio();
    playing = activeModule !== "audio";
    byId("studio-item-name").textContent = item.name;
    byId("studio-item-desc").textContent = item.desc;
    updateSelectedCard();
    renderFields();
    updateActions();
    updatePlayingUi();
    updateTimeUI();
    updateCanvasLabel();
    dirty = true;
    setStatus("Previewing " + item.name, "ok");
    var card = document.querySelector('#studio-list .preset-card[data-preset-id="' + item.id + '"]');
    if (card && card.scrollIntoView) { try { card.scrollIntoView({ block: "nearest" }); } catch (error) { /* noop */ } }
  }

  function resetParams() {
    var item = selectedItem();
    if (!item) return;
    delete state.params[itemKey(item.module, item.id)];
    persist();
    time = 0;
    renderFields();
    updateActions();
    updateTimeUI();
    updateCanvasLabel();
    dirty = true;
    toast("Parameters reset", item.name, "info");
  }

  /* ------------------------------------------------------------------ *
   * Settings / help
   * ------------------------------------------------------------------ */
  function openStudioSettings() {
    openModal({
      title: "Studio settings",
      subtitle: "Export format and preview behaviour for the creative modules.",
      body: function (body) {
        var fps = selectInput(String(state.settings.exportFps || 30), [
          { value: "24", label: "24 fps" }, { value: "25", label: "25 fps" }, { value: "30", label: "30 fps" }, { value: "60", label: "60 fps" }
        ], function (v) { state.settings.exportFps = Number(v); persist(); });
        addField(body, "Export frame rate", fps);
        var track = textInput(String(state.settings.videoTrack == null ? 1 : state.settings.videoTrack), function (v) {
          state.settings.videoTrack = clamp(Number(v) || 0, 0, 8); persist();
        });
        addField(body, "Target video track (0 = V1)", track);
        addField(body, "Preview", checkbox(state.settings.loop, "Loop studio previews", function (v) { state.settings.loop = v; persist(); updatePlayingUi(); }));
        addField(body, "Safe margins", checkbox(state.settings.safe, "Show safe margins", function (v) { state.settings.safe = v; persist(); dirty = true; updatePlayingUi(); }));
        addField(body, "Alpha", checkbox(state.settings.alpha, "Show alpha checkerboard for titles", function (v) { state.settings.alpha = v; persist(); dirty = true; updatePlayingUi(); updateAlphaBadge(); }));
        var note = el("p", null, "Exports render real PNG frames at the item's aspect ratio. Audio exports real 48 kHz / 16-bit stereo WAV files.");
        note.style.fontSize = "10px"; note.style.color = "var(--muted-2)"; note.style.marginTop = "10px";
        body.appendChild(note);
      },
      actions: [
        { label: "Reset studio data", onClick: function () {
          state.favorites = [];
          state.collections = [];
          state.custom = [];
          state.params = {};
          state.ui.category = {};
          state.ui.collection = "all";
          state.ui.favoritesOnly = false;
          persist();
          closeModal();
          activateModule(activeModule);
          toast("Studio data reset", "Favorites, collections and custom presets cleared.", "info");
        } },
        { label: "Close", primary: true, onClick: closeModal }
      ]
    });
  }
  function openStudioHelp() {
    openModal({
      title: "Noor Motion Pro Studio",
      subtitle: "Typography, transitions, effects, motion graphics and sound design.",
      body: function (body) {
        body.appendChild(el("h3", null, "Modules"));
        [
          "Typography: 120 animated titles with Arabic RTL / English LTR, 12 layouts and 10 animation systems.",
          "Transitions: 120 recipes across dissolve, zoom, whip, slide, glitch, blur, light, wipe, iris, spin and camera families.",
          "Effects: 60 colour, light, blur and texture treatments with native effect insertion where Premiere exposes a match.",
          "Motion Graphics: 120 intros, outros, logos, lower thirds, social, infographic and shape templates.",
          "Sound FX: 60 synthesized whooshes, impacts, risers, hits, sub drops, glitches and ambiences with real WAV export."
        ].forEach(function (line) { body.appendChild(el("p", null, line)); });
        body.appendChild(el("h3", null, "Output"));
        body.appendChild(el("p", null, "Typography and graphics produce numbered PNG sequences. In Premiere they are written to disk, imported to the project and inserted on the target video track. Sound produces a real WAV and can be inserted on A1. Effects use native Premiere filters when available; otherwise the panel offers a transparent overlay sequence."));
        body.appendChild(el("h3", null, "Shortcuts"));
        var list = el("ul");
        [
          ["Space", "Play / pause"],
          ["← / →", "Step one frame"],
          ["Home / End", "Start / end"],
          ["E", "Export current item"],
          ["S", "Save custom preset"],
          ["F", "Toggle favorite"],
          ["Esc", "Close dialog"]
        ].forEach(function (pair) {
          var li = document.createElement("li");
          var strong = el("strong", null, pair[0]);
          li.appendChild(strong);
          li.appendChild(document.createTextNode(" — " + pair[1]));
          list.appendChild(li);
        });
        body.appendChild(list);
      },
      actions: [{ label: "Close", primary: true, onClick: closeModal }]
    });
  }

  /* ------------------------------------------------------------------ *
   * Events
   * ------------------------------------------------------------------ */
  function bind() {
    modalRoot = byId("studio-modal-root");
    document.querySelectorAll(".module-tab").forEach(function (tab) {
      tab.addEventListener("click", function () { activateModule(tab.dataset.module); });
    });

    byId("studio-list").addEventListener("click", function (event) {
      var star = event.target.closest(".preset-star");
      if (star) {
        event.stopPropagation();
        var item = findItem(activeModule, star.dataset.favorite);
        if (item) toggleFavorite(item);
        return;
      }
      var card = event.target.closest(".preset-card");
      if (card) selectItem(card.dataset.presetId);
    });
    byId("studio-list").addEventListener("keydown", function (event) {
      var card = event.target.closest(".preset-card");
      if (card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        selectItem(card.dataset.presetId);
      }
    });
    byId("studio-chips").addEventListener("click", function (event) {
      var chip = event.target.closest(".category-chip");
      if (!chip) return;
      state.ui.category[activeModule] = chip.dataset.category;
      persist();
      renderLibrary();
    });
    var search = byId("studio-search");
    search.addEventListener("input", function () {
      state.ui.search[activeModule] = search.value;
      persist();
      renderLibrary();
    });
    byId("studio-clear-search").addEventListener("click", function () {
      state.ui.search[activeModule] = "";
      search.value = "";
      persist();
      renderLibrary();
      search.focus();
    });
    byId("studio-favorites-only").addEventListener("change", function (event) {
      state.ui.favoritesOnly = event.target.checked;
      persist();
      renderLibrary();
    });
    byId("studio-collection-filter").addEventListener("change", function (event) {
      state.ui.collection = event.target.value;
      persist();
      renderLibrary();
    });
    byId("studio-new-collection").addEventListener("click", function () { openNewCollection(false); });
    byId("studio-add-collection").addEventListener("click", addToCollection);

    byId("studio-reset").addEventListener("click", resetParams);
    byId("studio-primary").addEventListener("click", primaryAction);
    byId("studio-export").addEventListener("click", secondaryAction);
    byId("studio-save-custom").addEventListener("click", saveCustom);
    byId("studio-copy").addEventListener("click", copyJson);

    byId("studio-play-btn").addEventListener("click", togglePlay);
    byId("studio-stage-play").addEventListener("click", togglePlay);
    byId("studio-canvas").addEventListener("click", function () {
      if (activeModule === "audio") playSelectedAudio(); else togglePlay();
    });
    byId("studio-jump-start").addEventListener("click", function () { time = 0; dirty = true; });
    byId("studio-jump-end").addEventListener("click", function () { time = currentDuration(); playing = false; updatePlayingUi(); dirty = true; });
    byId("studio-prev-frame").addEventListener("click", function () { time = clamp(time - 1 / FPS, 0, currentDuration()); playing = false; updatePlayingUi(); dirty = true; });
    byId("studio-next-frame").addEventListener("click", function () { time = clamp(time + 1 / FPS, 0, currentDuration()); playing = false; updatePlayingUi(); dirty = true; });
    byId("studio-scrubber").addEventListener("input", function (event) { time = clamp(Number(event.target.value), 0, currentDuration()); dirty = true; updateTimeUI(); });
    byId("studio-loop-toggle").addEventListener("click", function () { state.settings.loop = !state.settings.loop; persist(); updatePlayingUi(); });
    byId("studio-safe-toggle").addEventListener("click", function () { state.settings.safe = !state.settings.safe; persist(); updatePlayingUi(); dirty = true; });
    byId("studio-alpha-toggle").addEventListener("click", function () { state.settings.alpha = !state.settings.alpha; persist(); updatePlayingUi(); updateAlphaBadge(); dirty = true; });
    byId("studio-audio-play").addEventListener("click", playSelectedAudio);
    byId("studio-audio-stop").addEventListener("click", function () { stopAudio(); playing = false; updatePlayingUi(); });
    byId("studio-audio-native").addEventListener("click", applyAudioNative);

    byId("studio-import-json").addEventListener("click", async function () {
      if (host && host.kind === "premiere" && host.openTextFile) {
        var result = await host.openTextFile();
        if (!result.ok) {
          if (!result.cancelled) toast("Import failed", result.error || "Could not open the preset file.", "error");
          return;
        }
        importStudioText(result.text);
        return;
      }
      byId("studio-import-file").click();
    });
    byId("studio-import-file").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importStudioText(String(reader.result || "")); };
      reader.onerror = function () { toast("Import failed", "Could not read the selected file.", "error"); };
      reader.readAsText(file);
    });

    if (modalRoot) {
      modalRoot.addEventListener("click", function (event) { if (event.target === modalRoot) closeModal(); });
    }

    // Intercept settings/help when a studio module is active.
    document.addEventListener("click", function (event) {
      if (!isStudio()) return;
      if (event.target.closest("#btn-settings")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openStudioSettings();
      } else if (event.target.closest("#btn-help")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openStudioHelp();
      }
    }, true);

    document.addEventListener("keydown", function (event) {
      if (!isStudio()) return;
      if (event.key === "Escape" && modalRoot && !modalRoot.hidden) { event.preventDefault(); event.stopImmediatePropagation(); closeModal(); return; }
      var tag = (event.target && event.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || (event.target && event.target.isContentEditable)) return;
      if (event.code === "Space" || event.key === " " || event.key === "Spacebar") {
        event.preventDefault(); event.stopImmediatePropagation(); togglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault(); event.stopImmediatePropagation(); time = clamp(time - 1 / FPS, 0, currentDuration()); playing = false; updatePlayingUi(); dirty = true;
      } else if (event.key === "ArrowRight") {
        event.preventDefault(); event.stopImmediatePropagation(); time = clamp(time + 1 / FPS, 0, currentDuration()); playing = false; updatePlayingUi(); dirty = true;
      } else if (event.key === "Home") {
        event.preventDefault(); event.stopImmediatePropagation(); time = 0; dirty = true;
      } else if (event.key === "End") {
        event.preventDefault(); event.stopImmediatePropagation(); time = currentDuration(); playing = false; updatePlayingUi(); dirty = true;
      } else if (event.key === "e" || event.key === "E") {
        event.preventDefault(); event.stopImmediatePropagation(); primaryAction();
      } else if (event.key === "s" || event.key === "S") {
        event.preventDefault(); event.stopImmediatePropagation(); saveCustom();
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault(); event.stopImmediatePropagation(); toggleFavorite(selectedItem());
      } else if (event.key === "?") {
        event.preventDefault(); event.stopImmediatePropagation(); openStudioHelp();
      }
    }, true);

    global.addEventListener("resize", function () { dirty = true; });
    if (global.ResizeObserver) {
      try { new ResizeObserver(function () { dirty = true; }).observe(byId("studio-stage")); } catch (error) { /* noop */ }
    }

    // Wait for the main panel host.
        document.addEventListener("noor-ready", function (event) {
      host = event.detail.host;
      app = event.detail.app;
      if (isStudio() && app && app.setSuspended) app.setSuspended(true);
      setFooterStats();
      if (isStudio()) { updateActions(); renderNativeCard(); }
    });
    if (global.__NOOR_APP__ && global.__NOOR_APP__.host) {
      host = global.__NOOR_APP__.host();
      app = global.__NOOR_APP__;
    }
  }

  function updateAudioPanel() {
    var card = byId("studio-wave-card");
    if (!card) return;
    card.hidden = activeModule !== "audio";
    var nativeButton = byId("studio-audio-native");
    if (nativeButton) {
      nativeButton.disabled = !isPremiere();
      nativeButton.title = isPremiere()
        ? "Apply the selected clip's volume and fades to the selected Premiere audio clip"
        : "Native audio volume/fades require the Premiere host";
    }
  }

  async function applyAudioNative() {
    if (!isPremiere()) {
      toast("Premiere required", "Native audio volume/fades are available only in the Premiere host.", "error");
      return;
    }
    var item = selectedItem();
    if (!item || activeModule !== "audio") return;
    var p = paramsFor(item);
    setBusy(true, "Applying audio volume/fade…");
    try {
      var report = await host.applyAudioFade({
        volumeDb: Number(p.volumeDb) || 0,
        fadeIn: Number(p.fadeIn) || 0,
        fadeOut: Number(p.fadeOut) || 0,
        curve: p.fadeCurve || "linear"
      });
      showReport(Object.assign({ ok: true, kind: "audio-fade", preset: item.name }, report));
      toast(report.verified ? "Audio volume/fades applied" : "Audio volume submitted", report.keyframes + " volume keys", "info");
    } catch (error) {
      toast("Audio volume/fade failed", error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  function frame(ts) {
    var last = lastFrame || ts;
    var delta = Math.min(0.1, Math.max(0, (ts - last) / 1000));
    lastFrame = ts;
    if (isStudio()) {
      if (playing && activeModule !== "audio") {
        time += delta;
        var dur = currentDuration();
        if (time >= dur) {
          if (state.settings.loop) time = 0;
          else { time = dur; playing = false; updatePlayingUi(); }
        }
        dirty = true;
      } else if (playing && activeModule === "audio") {
        time += delta;
        if (time >= currentDuration()) { time = currentDuration(); playing = false; audioPlaying = false; updatePlayingUi(); }
        dirty = true;
      }
      if (dirty) {
        draw();
        updateTimeUI();
        dirty = false;
      }
    }
    if (global.requestAnimationFrame) global.requestAnimationFrame(frame);
    else setTimeout(function () { frame(Date.now()); }, 33);
  }

  function boot() {
    if (!document.getElementById("studio-layout")) return;
    bind();
    byId("app").dataset.module = "motion";
    if (global.requestAnimationFrame) global.requestAnimationFrame(frame);
    else setTimeout(function () { frame(Date.now()); }, 33);
    global.__NOOR_STUDIO__ = {
      getState: function () { return { activeModule: activeModule, state: state, host: host ? { kind: host.kind, label: host.label } : null, time: time, duration: currentDuration() }; },
      activateModule: activateModule,
      selectItem: selectItem,
      getItems: function (module) { return itemsFor(module); },
      getCurrentItem: selectedItem,
      getCurrentParams: function () { return selectedItem() ? paramsFor(selectedItem()) : {}; },
      setParam: setParam,
      setTime: function (value) { time = clamp(value, 0, currentDuration()); dirty = true; updateTimeUI(); },
      play: function (value) { if (typeof value === "boolean") { playing = value; updatePlayingUi(); } else togglePlay(); return playing; },
      draw: draw,
      exportCurrent: primaryAction,
      exportSecondary: secondaryAction,
      applyCurrent: primaryAction,
      isBusy: function () { return busy; },
      saveAudio: exportAudio,
      getCanvasChecksum: function () {
        var canvas = byId("studio-canvas");
        try {
          var data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
          var hash = 2166136261;
          for (var i = 0; i < data.length; i += 83) { hash ^= data[i]; hash = (hash * 16777619) >>> 0; }
          return hash >>> 0;
        } catch (error) { return 0; }
      },
      getCanvasSample: function (x, y) {
        var canvas = byId("studio-canvas");
        try {
          var px = canvas.getContext("2d").getImageData(Math.floor((x == null ? 0.5 : x) * canvas.width), Math.floor((y == null ? 0.5 : y) * canvas.height), 1, 1).data;
          return [px[0], px[1], px[2], px[3]];
        } catch (error) { return null; }
      },
      toggleFavorite: function () { toggleFavorite(selectedItem()); },
      saveCustom: saveCustom,
      openSettings: openStudioSettings,
      openHelp: openStudioHelp,
      toast: toast,
      stopAudio: stopAudio
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(typeof window !== "undefined" ? window : this);
