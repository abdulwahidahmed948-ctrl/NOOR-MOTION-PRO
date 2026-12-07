/* Noor Motion Pro — panel controller */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  var ICONS = {
    entrance: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 19h14"/></svg>',
    exit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V10"/><path d="M8 14l4-4 4 4"/><path d="M5 5h14"/></svg>',
    emphasis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M9 7l1.4-2h3.2L15 7"/></svg>',
    pro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h11v8H4z"/><path d="M15 10l5-2v8l-5-2"/><circle cx="9.5" cy="12" r="2"/></svg>',
    titles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16"/><path d="M12 6v12"/><path d="M8 18h8"/></svg>',
    loops: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V7a3 3 0 013-3h10l-2-2"/><path d="M20 15v2a3 3 0 01-3 3H7l2 2"/></svg>',
    custom: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.8L21 9.5l-4.5 4.4 1 6.1-5.5-3-5.5 3 1-6.1L3 9.5l6.4-.7z"/></svg>'
  };

  var STAR_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.9z"/></svg>';

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function byId(id) { return document.getElementById(id); }

  function seconds(value) {
    return Math.max(0, Number(value) || 0).toFixed(2) + "s";
  }

  function compactTime(value) {
    var total = Math.max(0, Number(value) || 0);
    var mm = Math.floor(total / 60);
    var ss = total - mm * 60;
    return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss.toFixed(1);
  }

  function sequenceDuration(store) {
    return store.getSequenceDuration();
  }

  function init() {
    var store = NOOR.createStore({ storage: NOOR.browserStorage() });
    var renderer = NOOR.createRenderer(byId("preview-canvas"));
    var ui = {
      mode: "preset",
      category: "all",
      pack: "all",
      search: "",
      favoritesOnly: false,
      playing: true,
      previewTime: 0,
      timelineTime: 0,
      lastFrame: 0,
      dirty: true,
      busy: false,
      host: null,
      hostContext: null,
      motionCache: {},
      modal: null,
      lastFocus: null,
      lastSelfTest: null,
      suspended: false
    };

    var motionCache = ui.motionCache;

    /* ---------------------------------------------------------------- *
     * Utility: motion cache
     * ---------------------------------------------------------------- */
    function cachedMotion(presetId, params, clipDuration) {
      var key = presetId + "|" + clipDuration + "|" + params.duration + "|" + params.intensity + "|" +
        params.easing + "|" + params.delay + "|" + params.direction;
      if (motionCache[key]) return motionCache[key];
      var preset = store.getPresetById(presetId);
      if (!preset) return null;
      try {
        var motion = core.buildMotion(preset, params, clipDuration, store.getState().sequence);
        if (Object.keys(motionCache).length > 120) motionCache = {};
        motionCache[key] = motion;
        return motion;
      } catch (error) {
        return null;
      }
    }

    function previewMotion() {
      var clip = store.getClip();
      var preset = store.getPresetById(store.getState().selectedPresetId);
      if (!preset) return null;
      var duration = clip ? clip.duration : 4;
      return cachedMotion(preset.id, store.getState().selectedParams, duration);
    }

    function appliedMotion(clip) {
      if (!clip || !clip.motion) return null;
      return cachedMotion(clip.motion.presetId, clip.motion.params, clip.duration);
    }

    function activeClip(time) {
      var clips = store.getClips();
      for (var i = 0; i < clips.length; i++) {
        if (time >= clips[i].start && time < clips[i].start + clips[i].duration) return clips[i];
      }
      if (!clips.length) return null;
      if (time >= clips[clips.length - 1].start + clips[clips.length - 1].duration) return clips[clips.length - 1];
      return clips[0];
    }

    function model() {
      var sequence = store.getState().sequence;
      var settings = store.getState().settings;
      if (ui.mode === "preset") {
        var clip = store.getClip() || store.getClips()[0] || null;
        var motion = previewMotion();
        var index = clip ? store.getClips().indexOf(clip) : 0;
        return {
          clip: clip,
          look: clip ? store.getLook(clip.look) : null,
          motion: motion,
          localTime: ui.previewTime,
          globalTime: ui.previewTime,
          mode: "preset",
          playing: ui.playing,
          settings: settings,
          sequence: sequence,
          isTitlePreset: motion ? motion.category === "titles" : false,
          emptyMessage: "Select a clip to preview"
        };
      }
      var time = ui.timelineTime;
      var current = activeClip(time);
      var currentIndex = current ? store.getClips().indexOf(current) : 0;
      var currentMotion = appliedMotion(current);
      return {
        clip: current,
        look: current ? store.getLook(current.look) : null,
        motion: currentMotion,
        localTime: current ? time - current.start : 0,
        globalTime: time,
        mode: "timeline",
        playing: ui.playing,
        settings: settings,
        sequence: sequence,
        isTitlePreset: currentMotion ? currentMotion.category === "titles" : false,
        emptyMessage: "This sequence is empty"
      };
    }

    /* ---------------------------------------------------------------- *
     * Status / toasts
     * ---------------------------------------------------------------- */
    function setStatus(text, type) {
      byId("status-text").textContent = text;
      var dot = byId("status-dot");
      dot.className = "status-dot" + (type === "error" ? " is-error" : type === "busy" ? " is-busy" : "");
    }

    function toast(title, message, type) {
      var stack = byId("toast-stack");
      var node = el("div", "toast" + (type ? " " + type : ""));
      node.appendChild(el("span", "toast-dot"));
      var copy = el("div");
      copy.appendChild(el("strong", null, title));
      if (message) copy.appendChild(el("span", null, message));
      node.appendChild(copy);
      stack.appendChild(node);
      setTimeout(function () {
        node.classList.add("is-leaving");
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 180);
      }, type === "error" ? 5200 : 3400);
      return node;
    }

    /* ---------------------------------------------------------------- *
     * Renderer / playback loop
     * ---------------------------------------------------------------- */
    function previewEnd() {
      var motion = previewMotion();
      if (!motion) return Math.max(1, 0.8);
      return Math.max(0.5, motion.animEnd + 0.35);
    }

    function currentDuration() {
      if (ui.mode === "preset") return previewEnd();
      return sequenceDuration(store);
    }

    function currentTime() {
      return ui.mode === "preset" ? ui.previewTime : ui.timelineTime;
    }

    function setCurrentTime(time) {
      var max = currentDuration();
      var clamped = core.clamp(time, 0, max);
      if (ui.mode === "preset") ui.previewTime = clamped;
      else ui.timelineTime = clamped;
      ui.dirty = true;
      updateTimeUI();
    }

    function draw() {
      try {
        renderer.draw(model());
      } catch (error) {
        setStatus("Preview render error: " + error.message, "error");
        if (global.console) console.error(error);
      }
    }

    function frame(timestamp) {
      var last = ui.lastFrame || timestamp;
      var delta = Math.min(0.1, Math.max(0, (timestamp - last) / 1000));
      ui.lastFrame = timestamp;
      if (ui.suspended) {
        if (global.requestAnimationFrame) global.requestAnimationFrame(frame);
        else setTimeout(function () { frame(Date.now()); }, 33);
        return;
      }
      if (ui.playing) {
        if (ui.mode === "preset") {
          ui.previewTime += delta;
          if (ui.previewTime >= previewEnd()) {
            if (store.getState().settings.loopPreview) ui.previewTime = 0;
            else { ui.previewTime = previewEnd(); ui.playing = false; updateTransport(); }
          }
        } else {
          ui.timelineTime += delta;
          var end = sequenceDuration(store);
          if (ui.timelineTime >= end) {
            if (store.getState().settings.loopPreview) ui.timelineTime = 0;
            else { ui.timelineTime = end; ui.playing = false; updateTransport(); }
          }
        }
        ui.dirty = true;
      }
      if (ui.dirty) {
        draw();
        updateTimeUI();
        ui.dirty = false;
      }
      if (global.requestAnimationFrame) global.requestAnimationFrame(frame);
      else setTimeout(function () { frame(Date.now()); }, 33);
    }

    function updateTimeUI() {
      var fps = store.getState().sequence.fps;
      var time = currentTime();
      var total = currentDuration();
      byId("time-current").textContent = NOOR.timecode(time, fps);
      byId("time-total").textContent = NOOR.timecode(total, fps);
      var scrubber = byId("scrubber");
      scrubber.max = String(Math.max(0.1, total));
      scrubber.step = String(1 / fps);
      if (document.activeElement !== scrubber) scrubber.value = String(time);
      var playhead = byId("playhead");
      if (playhead) {
        var playheadTime = time;
        if (ui.mode === "preset") {
          var clip = store.getClip();
          if (clip) playheadTime = clip.start + Math.min(time, clip.duration);
        }
        var sequenceTotal = sequenceDuration(store);
        var left = sequenceTotal > 0 ? (playheadTime / sequenceTotal) * 100 : 0;
        playhead.style.left = core.clamp(left, 0, 100) + "%";
      }
    }

    function updateTransport() {
      var app = byId("app");
      var stage = byId("stage");
      if (ui.playing) {
        app.classList.add("is-playing");
        stage.classList.add("is-playing");
      } else {
        app.classList.remove("is-playing");
        stage.classList.remove("is-playing");
      }
      byId("btn-play").setAttribute("aria-label", ui.playing ? "Pause" : "Play");
      byId("stage-play").setAttribute("aria-label", ui.playing ? "Pause preview" : "Play preview");
      byId("btn-loop").classList.toggle("is-active", !!store.getState().settings.loopPreview);
      byId("btn-loop").setAttribute("aria-pressed", String(!!store.getState().settings.loopPreview));
      byId("mode-preset").classList.toggle("is-active", ui.mode === "preset");
      byId("mode-timeline").classList.toggle("is-active", ui.mode === "timeline");
      byId("btn-safe").classList.toggle("is-active", !!store.getState().settings.safeMargins);
      byId("btn-safe").setAttribute("aria-pressed", String(!!store.getState().settings.safeMargins));
      byId("btn-trails").classList.toggle("is-active", !!store.getState().settings.trails);
      byId("btn-trails").setAttribute("aria-pressed", String(!!store.getState().settings.trails));
      byId("scrubber").setAttribute("aria-valuetext", NOOR.timecode(currentTime(), store.getState().sequence.fps));
    }

    /* ---------------------------------------------------------------- *
     * Preset library
     * ---------------------------------------------------------------- */
    function presetMatches(preset) {
      if (ui.category !== "all" && preset.category !== ui.category) return false;
      if (ui.pack !== "all") {
        var pack = core.PRO_PACKS.filter(function (entry) { return entry.id === ui.pack; })[0];
        if (!pack || pack.presets.indexOf(preset.id) === -1) return false;
      }
      if (ui.favoritesOnly && store.getState().favorites.indexOf(preset.id) === -1) return false;
      var query = ui.search.trim().toLowerCase();
      if (!query) return true;
      var haystack = (preset.name + " " + preset.blurb + " " + preset.tags + " " + preset.category).toLowerCase();
      return haystack.indexOf(query) !== -1;
    }

    function renderPackOptions() {
      var select = byId("preset-pack");
      if (!select) return;
      var current = ui.pack || "all";
      select.innerHTML = "";
      var allOption = document.createElement("option");
      allOption.value = "all";
      allOption.textContent = "All professional packs";
      select.appendChild(allOption);
      core.PRO_PACKS.forEach(function (pack) {
        var option = document.createElement("option");
        option.value = pack.id;
        option.textContent = pack.name + " (" + pack.presets.length + ")";
        select.appendChild(option);
      });
      select.value = current;
      updatePackCount();
    }

    function updatePackCount() {
      var node = byId("pack-count");
      if (!node) return;
      var pack = core.PRO_PACKS.filter(function (entry) { return entry.id === ui.pack; })[0];
      node.textContent = pack ? pack.presets.length + " presets" : core.PRO_PACKS.length + " packs";
    }

    function renderCategoryChips() {
      var container = byId("category-chips");
      container.innerHTML = "";
      var all = store.getAllPresets();
      core.CATEGORIES.forEach(function (category) {
        var count = all.filter(function (preset) { return category.id === "all" || preset.category === category.id; }).length;
        var button = el("button", "category-chip" + (ui.category === category.id ? " is-active" : ""));
        button.type = "button";
        button.setAttribute("role", "tab");
        button.setAttribute("aria-selected", String(ui.category === category.id));
        button.dataset.category = category.id;
        button.appendChild(document.createTextNode(category.label));
        var badge = el("span", "count", String(count));
        button.appendChild(badge);
        container.appendChild(button);
      });
    }

    function renderPresetList() {
      renderCategoryChips();
      var list = byId("preset-list");
      list.innerHTML = "";
      var presets = store.getAllPresets().filter(presetMatches);
      presets.forEach(function (preset) {
        var card = el("div", "preset-card" + (preset.id === store.getState().selectedPresetId ? " is-selected" : ""));
        card.dataset.presetId = preset.id;
        card.dataset.category = preset.category;
        card.setAttribute("role", "option");
        card.setAttribute("aria-selected", String(preset.id === store.getState().selectedPresetId));
        card.setAttribute("tabindex", "0");
        card.title = preset.name + " — " + preset.blurb;

        var icon = el("span", "preset-icon");
        icon.innerHTML = ICONS[preset.category] || ICONS.emphasis;
        card.appendChild(icon);

        var copy = el("span", "preset-copy");
        copy.appendChild(el("span", "preset-name", preset.name));
        copy.appendChild(el("span", "preset-desc", preset.blurb));
        card.appendChild(copy);

        var meta = el("span", "preset-meta");
        meta.appendChild(el("span", "preset-time", Number(preset.duration).toFixed(2) + "s"));
        var star = el("button", "preset-star" + (store.getState().favorites.indexOf(preset.id) !== -1 ? " is-fav" : ""));
        star.type = "button";
        star.dataset.favorite = preset.id;
        star.setAttribute("aria-label", store.getState().favorites.indexOf(preset.id) !== -1 ? "Remove from favorites" : "Add to favorites");
        star.setAttribute("aria-pressed", String(store.getState().favorites.indexOf(preset.id) !== -1));
        star.innerHTML = STAR_ICON;
        meta.appendChild(star);
        card.appendChild(meta);
        list.appendChild(card);
      });

      if (!presets.length) {
        var empty = el("div", "preset-empty");
        empty.appendChild(el("strong", null, "No presets found"));
        empty.appendChild(document.createTextNode("Try another search or category."));
        list.appendChild(empty);
      }
      byId("preset-count").textContent = store.getAllPresets().length + " motion presets";
      byId("filter-summary").textContent = presets.length + " shown";
      byId("btn-clear-search").hidden = !ui.search;
    }

    function updatePresetSelection() {
      var cards = document.querySelectorAll(".preset-card");
      var selected = store.getState().selectedPresetId;
      cards.forEach(function (card) {
        var active = card.dataset.presetId === selected;
        card.classList.toggle("is-selected", active);
        card.setAttribute("aria-selected", String(active));
        var star = card.querySelector(".preset-star");
        if (star) {
          var fav = store.getState().favorites.indexOf(card.dataset.presetId) !== -1;
          star.classList.toggle("is-fav", fav);
          star.setAttribute("aria-pressed", String(fav));
          star.setAttribute("aria-label", fav ? "Remove from favorites" : "Add to favorites");
        }
      });
    }

    function selectPreset(id) {
      if (!store.selectPreset(id)) return;
      var preset = store.getPresetById(id);
      ui.mode = "preset";
      ui.previewTime = 0;
      ui.playing = !!store.getState().settings.autoPlayPreview;
      ui.dirty = true;
      setStatus("Previewing " + (preset ? preset.name : id), "ok");
      updateTransport();
      updateScrubberRange();
      renderInspector();
      updateTimeUI();
      var selectedCard = document.querySelector('.preset-card[data-preset-id="' + id + '"]');
      if (selectedCard && selectedCard.scrollIntoView) {
        try { selectedCard.scrollIntoView({ block: "nearest" }); } catch (error) { /* noop */ }
      }
    }

    function toggleFavorite(id) {
      var added = store.toggleFavorite(id);
      if (ui.favoritesOnly) renderPresetList();
      updatePresetSelection();
      toast(added ? "Added to favorites" : "Removed from favorites", store.getPresetById(id) ? store.getPresetById(id).name : id, "info");
    }

    /* ---------------------------------------------------------------- *
     * Inspector
     * ---------------------------------------------------------------- */
    function renderInspector() {
      var preset = store.getPresetById(store.getState().selectedPresetId);
      var params = store.getState().selectedParams;
      var clip = store.getClip();
      var motion = previewMotion();

      byId("inspector-preset-name").textContent = preset ? preset.name : "Unknown preset";
      byId("custom-chip").hidden = !(preset && preset.custom);
      byId("btn-delete-preset").hidden = !(preset && preset.custom);
      byId("btn-apply").disabled = !clip || ui.busy;
      byId("btn-apply-all").disabled = !store.getClips().length || ui.busy;
      byId("btn-apply").textContent = ui.busy
        ? "Applying…"
        : (ui.host && ui.host.kind === "premiere"
          ? "Apply to Premiere selection"
          : "Apply to selected clip");

      byId("duration-value").textContent = seconds(params.duration);
      byId("intensity-value").textContent = Math.round(params.intensity * 100) + "%";
      byId("delay-value").textContent = seconds(params.delay);

      var durationInput = byId("param-duration");
      var maxDuration = clip ? Math.min(8, Math.max(0.15, clip.duration)) : 5;
      durationInput.max = String(maxDuration);
      durationInput.value = String(params.duration);
      byId("param-intensity").value = String(params.intensity);
      var delayInput = byId("param-delay");
      delayInput.max = String(clip ? Math.min(2, Math.max(0.05, clip.duration - 0.15)) : 2);
      delayInput.value = String(params.delay);
      byId("param-easing").value = params.easing;

      var directionControl = byId("direction-control");
      var directional = !!(preset && preset.directions);
      directionControl.classList.toggle("is-disabled", !directional);
      directionControl.setAttribute("aria-disabled", String(!directional));
      var directionLabel = directionControl.querySelector("label");
      if (directionLabel) directionLabel.textContent = directional ? "Direction" : "Direction (not used)";
      var dirButtons = directionControl.querySelectorAll("button[data-direction]");
      dirButtons.forEach(function (button) {
        var enabled = directional && preset.directions.indexOf(button.dataset.direction) !== -1;
        button.disabled = !enabled;
        button.classList.toggle("is-active", enabled && params.direction === button.dataset.direction);
        button.setAttribute("aria-pressed", String(enabled && params.direction === button.dataset.direction));
      });

      var count = motion ? core.countKeyframes(motion) : 0;
      byId("keyframe-count").textContent = count + " key" + (count === 1 ? "" : "s");
      byId("stats-text").textContent = store.getStats().clips + " clips · " + store.getStats().keyframes + " keys";
      renderKeyframeMap(motion);

      var history = store.getHistoryCount();
      byId("btn-undo").disabled = history.undo === 0;
      byId("btn-redo").disabled = history.redo === 0;
      byId("btn-undo").textContent = "Undo" + (history.undo ? " (" + history.undo + ")" : "");
      byId("btn-redo").textContent = "Redo" + (history.redo ? " (" + history.redo + ")" : "");

      if (clip) {
        byId("selected-clip-name").textContent = clip.name;
        var look = store.getLook(clip.look);
        byId("selected-clip-swatch").style.setProperty("--swatch-a", look.accent);
        byId("selected-clip-swatch").style.setProperty("--swatch-b", look.deep);
        var applied = clip.motion ? store.getPresetById(clip.motion.presetId) : null;
        byId("selected-clip-meta").textContent = compactTime(clip.start) + " – " +
          compactTime(clip.start + clip.duration) + " · " + (applied ? applied.name : "No motion");
        byId("btn-remove-motion").disabled = !clip.motion;
      } else {
        byId("selected-clip-name").textContent = "No clip";
        byId("selected-clip-meta").textContent = "Add a clip to the preview timeline";
        byId("btn-remove-motion").disabled = true;
      }
    }

    function renderKeyframeMap(motion) {
      var map = byId("keyframe-map");
      map.innerHTML = "";
      if (!motion || !Object.keys(motion.tracks).length) {
        map.appendChild(el("div", "keyframe-empty", "No keyframes — raise intensity above 0."));
        return;
      }
      var rows = [
        { key: "position", label: "POS", color: "#7ed6ff" },
        { key: "scale", label: "SCL", color: "#ffd56e" },
        { key: "rotation", label: "ROT", color: "#d7b5ff" },
        { key: "opacity", label: "OPA", color: "#6fe0d2" }
      ];
      rows.forEach(function (row) {
        var points = motion.tracks[row.key];
        if (!points) return;
        var line = el("div", "keyframe-line");
        line.style.setProperty("--kf-color", row.color);
        points.forEach(function (point) {
          var dot = el("i");
          dot.style.left = core.clamp((point.time / motion.clipDuration) * 100, 0, 100) + "%";
          line.appendChild(dot);
        });
        var wrap = el("div", "keyframe-row");
        wrap.appendChild(el("span", "keyframe-label", row.label));
        wrap.appendChild(line);
        map.appendChild(wrap);
      });
    }

    function updateScrubberRange() {
      var max = Math.max(0.1, currentDuration());
      byId("scrubber").max = String(max);
      byId("scrubber").step = String(1 / store.getState().sequence.fps);
      if (currentTime() > max) setCurrentTime(max);
      updateTimeUI();
    }

    /* ---------------------------------------------------------------- *
     * Timeline
     * ---------------------------------------------------------------- */
    function renderTimeline() {
      var lane = byId("clip-lane");
      var ruler = byId("timeline-ruler");
      lane.innerHTML = "";
      ruler.innerHTML = "";
      var total = sequenceDuration(store);
      var clips = store.getClips();
      byId("timeline-summary").textContent = clips.length + " clips · " + total.toFixed(1) + "s";

      clips.forEach(function (clip, index) {
        var node = el("div", "clip" + (clip.id === store.getState().selectedClipId ? " is-selected" : ""));
        node.dataset.clipId = clip.id;
        node.style.left = (clip.start / total) * 100 + "%";
        node.style.width = Math.max(1.5, (clip.duration / total) * 100) + "%";
        var look = store.getLook(clip.look);
        node.style.setProperty("--clip-color", "linear-gradient(135deg, " + look.accent + ", " + look.deep + ")");
        node.title = clip.name + " · " + clip.duration.toFixed(2) + "s";
        var name = el("span", "clip-name", clip.name);
        node.appendChild(name);
        var motion = appliedMotion(clip);
        if (motion) {
          var motionRow = el("span", "clip-motion");
          motionRow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M15 7l5 5-5 5"/></svg>';
          motionRow.appendChild(document.createTextNode(motion.name));
          node.appendChild(motionRow);
          var points = [];
          core.TRACK_KEYS.forEach(function (key) {
            if (motion.tracks[key]) motion.tracks[key].forEach(function (point) { points.push(point.time); });
          });
          var seen = {};
          points.sort(function (a, b) { return a - b; }).forEach(function (time) {
            var percent = Math.round((time / clip.duration) * 100);
            if (seen[percent]) return;
            seen[percent] = true;
            var dot = el("span", "clip-key");
            dot.style.left = percent + "%";
            node.appendChild(dot);
          });
        }
        lane.appendChild(node);
      });

      var step = total <= 12 ? 1 : total <= 30 ? 2 : 5;
      for (var t = 0; t <= total + 0.001; t += step) {
        var tick = el("span", "ruler-tick", t.toFixed(0) + "s");
        tick.style.left = ((t / total) * 100) + "%";
        ruler.appendChild(tick);
      }
      updateTimeUI();
    }

    function renderChrome() {
      var stats = store.getStats();
      var sequence = store.getState().sequence;
      byId("stage-title").textContent = sequence.name;
      byId("stats-text").textContent = stats.clips + " clips · " + stats.keyframes + " keys";
      byId("host-badge").textContent = ui.host ? ui.host.label : "Browser preview";
      byId("host-label").textContent = ui.host ? ui.host.label : "Browser Preview";
      byId("keyframe-count").textContent = (previewMotion() ? core.countKeyframes(previewMotion()) : 0) + " keys";
    }

    function updateAll() {
      updatePresetSelection();
      renderInspector();
      renderTimeline();
      renderChrome();
      updateTransport();
      updateScrubberRange();
      ui.dirty = true;
    }

    function handleStoreEvent(reason) {
      if (reason === "params") {
        renderInspector();
        updateScrubberRange();
        ui.dirty = true;
        return;
      }
      if (reason === "preset" || reason === "clip") {
        updatePresetSelection();
        renderInspector();
        renderTimeline();
        updateTransport();
        updateScrubberRange();
        ui.dirty = true;
        return;
      }
      if (reason === "favorites" || reason === "custom" || reason === "reset") {
        renderPresetList();
        updateAll();
        return;
      }
      if (reason === "settings") {
        updateTransport();
        ui.dirty = true;
        return;
      }
      updateAll();
    }

    /* ---------------------------------------------------------------- *
     * Apply / remove / export / import
     * ---------------------------------------------------------------- */
    async function applyCurrent() {
      if (ui.busy) return;
      var clip = store.getClip();
      var preset = store.getPresetById(store.getState().selectedPresetId);
      if (!clip) { toast("No clip selected", "Select a clip in the preview timeline first.", "error"); return; }
      if (!preset) { toast("Preset unavailable", "Choose a preset from the library.", "error"); return; }
      var motion = previewMotion();
      var errors = motion ? core.validateMotion(motion, store.getState().sequence) : ["No motion built."];
      if (errors.length) {
        toast("Cannot apply preset", errors[0], "error");
        return;
      }

      ui.busy = true;
      var button = byId("btn-apply");
      var oldLabel = button.textContent;
      button.textContent = "Applying…";
      button.disabled = true;
      setStatus("Applying " + preset.name + "…", "busy");

      try {
        var applied = store.applyToSelected();
        var appliedMotion = cachedMotion(applied.presetId, applied.params, clip.duration);
        ui.mode = "timeline";
        ui.timelineTime = clip.start + applied.params.delay + 0.001;
        ui.playing = true;
        updateAll();

        var report = null;
        try {
          report = await ui.host.applyMotion(appliedMotion, {
            width: store.getState().sequence.width,
            height: store.getState().sequence.height,
            fps: store.getState().sequence.fps,
            addMarker: !!store.getState().settings.addMarker
          });
        } catch (hostError) {
          toast("Preview updated — host write failed", hostError.message, "error");
          setStatus("Preview updated; Premiere write failed", "error");
          ui.busy = false;
          button.textContent = oldLabel;
          renderInspector();
          return;
        }

        ui.busy = false;
        button.textContent = oldLabel;
        renderInspector();
        var hostMessage = report && report.simulated
          ? report.keyframes + " simulated keyframes (browser preview)"
          : report.keyframes + " native keyframes written";
        var speedRampNote = "";
        if (preset.hostTool === "speed-ramp") {
          if (ui.host && ui.host.kind === "premiere" && ui.host.applySpeedRamp) {
            try {
              var rampReport = await ui.host.applySpeedRamp({ startSpeed: 100, peakSpeed: 35, endSpeed: 100 });
              speedRampNote = rampReport.verified ? " · time remap verified" : " · time remap submitted";
              if (rampReport.warnings && rampReport.warnings.length) {
                toast("Speed ramp warning", rampReport.warnings[0], "info");
              }
            } catch (rampError) {
              speedRampNote = " · time remap not applied";
              toast("Time remapping unavailable", rampError.message, "info");
            }
          } else {
            speedRampNote = " · time remap requires Premiere";
          }
        }
        toast("Applied " + preset.name, hostMessage + speedRampNote, "info");
        setStatus("Applied " + preset.name + " · " + hostMessage + speedRampNote, "ok");
        if (report && report.warnings && report.warnings.length) {
          toast("Applied with warnings", report.warnings[0], "info");
        }
      } catch (error) {
        ui.busy = false;
        button.textContent = oldLabel;
        renderInspector();
        toast("Apply failed", error.message, "error");
        setStatus("Apply failed: " + error.message, "error");
      }
    }

    async function applyAll() {
      if (ui.busy) return;
      try {
        var count = store.applyToAll();
        ui.mode = "timeline";
        ui.playing = true;
        ui.busy = true;
        updateAll();
        var motion = previewMotion();
        var report = await ui.host.applyMotion(motion, {
          width: store.getState().sequence.width,
          height: store.getState().sequence.height,
          addMarker: !!store.getState().settings.addMarker
        });
        ui.busy = false;
        renderInspector();
        toast("Applied to all preview clips", count + " clips · " + (report ? report.keyframes : 0) + " keys each", "info");
        setStatus("Applied " + (store.getPresetById(store.getState().selectedPresetId) || {}).name + " to " + count + " clips", "ok");
      } catch (error) {
        ui.busy = false;
        renderInspector();
        toast("Apply to all failed", error.message, "error");
      }
    }

    function removeMotion() {
      var clip = store.getClip();
      if (!clip || !clip.motion) { toast("Nothing to remove", "This clip has no applied motion.", "info"); return; }
      store.removeMotion();
      ui.dirty = true;
      toast("Preview motion removed", clip.name, "info");
      setStatus("Removed motion from preview clip " + clip.name, "ok");
    }

    async function exportPreset() {
      try {
        var exported = store.exportCurrentPreset();
        var result = await ui.host.exportText(exported.filename, exported.text);
        if (result.cancelled) { setStatus("Export cancelled", "ok"); return; }
        if (!result.ok) { toast("Export failed", result.error, "error"); return; }
        toast("Preset exported", result.filename || exported.filename, "info");
        setStatus("Exported " + exported.filename, "ok");
        global.__noorLastExport = { filename: exported.filename, text: exported.text, result: result };
      } catch (error) {
        toast("Export failed", error.message, "error");
      }
    }

    async function copyPreset() {
      try {
        var exported = store.exportCurrentPreset();
        var result = await ui.host.copyText(exported.text);
        if (!result.ok) {
          showCopyFallback(exported.text, result.error, "Copy preset JSON");
          return;
        }
        toast("Preset JSON copied", exported.filename, "info");
      } catch (error) {
        toast("Copy failed", error.message, "error");
      }
    }

    function showCopyFallback(text, reason, title) {
      openModal({
        title: title || "Copy text",
        subtitle: reason || "Clipboard access is unavailable.",
        body: function (body) {
          body.appendChild(el("p", null, "Select the JSON below and copy it manually."));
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

    function importFromText(text, sourceName) {
      try {
        var payload = JSON.parse(text);
        if (!payload || typeof payload !== "object") throw new Error("File is not a JSON object.");
        var preset = store.importPreset(payload);
        ui.category = "all";
        ui.search = "";
        byId("preset-search").value = "";
        renderPresetList();
        updateAll();
        toast("Preset imported", preset.name + (sourceName ? " · " + sourceName : ""), "info");
        setStatus("Imported " + preset.name, "ok");
        return preset;
      } catch (error) {
        toast("Import failed", error.message, "error");
        setStatus("Import failed: " + error.message, "error");
        return null;
      }
    }

    function readFile(file) {
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = function () { reject(new Error("Could not read the selected file.")); };
        reader.readAsText(file);
      });
    }

    async function startImport() {
      if (ui.host && ui.host.kind === "premiere") {
        var result = await ui.host.openTextFile();
        if (!result.ok) {
          if (!result.cancelled) toast("Import failed", result.error, "error");
          return;
        }
        importFromText(result.text, result.path);
        return;
      }
      var input = byId("import-file");
      input.value = "";
      input.click();
    }

    /* ---------------------------------------------------------------- *
     * Modal system
     * ---------------------------------------------------------------- */
    function closeModal() {
      var root = byId("modal-root");
      root.hidden = true;
      root.innerHTML = "";
      ui.modal = null;
      if (ui.lastFocus && ui.lastFocus.focus) {
        try { ui.lastFocus.focus(); } catch (error) { /* noop */ }
      }
      ui.lastFocus = null;
    }

    function openModal(options) {
      closeModal();
      ui.lastFocus = document.activeElement;
      var root = byId("modal-root");
      root.hidden = false;
      root.innerHTML = "";
      var modal = el("div", "modal");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", options.title);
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
      root.appendChild(modal);
      ui.modal = { options: options, body: body };
      if (options.body) options.body(body);
      var actions = el("div", "modal-actions");
      if (options.actions) {
        options.actions.forEach(function (action) {
          var button = el("button", action.primary ? "primary" : null, action.label);
          button.type = "button";
          if (action.id) button.id = action.id;
          button.addEventListener("click", function () {
            if (action.onClick) action.onClick(button);
          });
          actions.appendChild(button);
        });
      }
      if (actions.children.length) body.appendChild(actions);
      setTimeout(function () { close.focus(); }, 0);
      return { modal: modal, body: body };
    }

    function openSettings() {
      var sequence = store.getState().sequence;
      var settings = store.getState().settings;
      var resolutions = [
        { id: "1920x1080", label: "1920 × 1080 · 16:9", width: 1920, height: 1080 },
        { id: "1080x1920", label: "1080 × 1920 · 9:16", width: 1080, height: 1920 },
        { id: "1080x1080", label: "1080 × 1080 · 1:1", width: 1080, height: 1080 },
        { id: "1280x720", label: "1280 × 720 · 16:9", width: 1280, height: 720 }
      ];
      openModal({
        title: "Settings",
        subtitle: "Preview format, playback and apply behaviour.",
        body: function (body) {
          var grid = el("div", "settings-grid");
          var fpsLabel = el("label", null, "Frame rate");
          var fpsSelect = document.createElement("select");
          [24, 25, 30, 50, 60].forEach(function (fps) {
            var option = document.createElement("option");
            option.value = String(fps);
            option.textContent = fps + " fps";
            if (fps === sequence.fps) option.selected = true;
            fpsSelect.appendChild(option);
          });
          fpsSelect.id = "settings-fps";
          fpsLabel.appendChild(fpsSelect);
          grid.appendChild(fpsLabel);

          var resLabel = el("label", null, "Preview format");
          var resSelect = document.createElement("select");
          resolutions.forEach(function (res) {
            var option = document.createElement("option");
            option.value = res.id;
            option.textContent = res.label;
            if (res.width === sequence.width && res.height === sequence.height) option.selected = true;
            resSelect.appendChild(option);
          });
          resSelect.id = "settings-resolution";
          resLabel.appendChild(resSelect);
          grid.appendChild(resLabel);
          body.appendChild(grid);

          var checks = el("div", "settings-checks");
          [
            { id: "settings-trails", key: "trails", label: "Motion trails in preview" },
            { id: "settings-safe", key: "safeMargins", label: "Show safe margins" },
            { id: "settings-loop", key: "loopPreview", label: "Loop preview playback" },
            { id: "settings-autoplay", key: "autoPlayPreview", label: "Auto-play when choosing a preset" },
            { id: "settings-marker", key: "addMarker", label: "Add a Premiere marker when applying" }
          ].forEach(function (item) {
            var label = el("label");
            var input = document.createElement("input");
            input.type = "checkbox";
            input.id = item.id;
            input.checked = !!settings[item.key];
            label.appendChild(input);
            label.appendChild(document.createTextNode(item.label));
            checks.appendChild(label);
          });
          body.appendChild(checks);

          var note = el("p", null, "Preview format is independent of Premiere. The host sequence format is used for native keyframe values.");
          note.style.marginTop = "12px";
          body.appendChild(note);
        },
        actions: [
          { label: "Cancel", onClick: closeModal },
          { label: "Reset demo project", onClick: function () {
            store.resetDemo();
            cacheClear();
            ui.mode = "preset";
            ui.previewTime = 0;
            ui.timelineTime = 0;
            ui.playing = true;
            closeModal();
            updateAll();
            toast("Demo project reset", "4 clips · no applied motion", "info");
          } },
          { label: "Save settings", primary: true, onClick: function () {
            var fps = Number(byId("settings-fps").value);
            var resolution = byId("settings-resolution").value.split("x");
            store.setSequenceSettings({ fps: fps, width: Number(resolution[0]), height: Number(resolution[1]) });
            store.setSetting("trails", byId("settings-trails").checked);
            store.setSetting("safeMargins", byId("settings-safe").checked);
            store.setSetting("loopPreview", byId("settings-loop").checked);
            store.setSetting("autoPlayPreview", byId("settings-autoplay").checked);
            store.setSetting("addMarker", byId("settings-marker").checked);
            closeModal();
            updateAll();
            setStatus("Settings saved", "ok");
            toast("Settings saved", fps + " fps · " + resolution[0] + "×" + resolution[1], "info");
          } }
        ]
      });
    }

    function openHelp() {
      openModal({
        title: "Noor Motion Pro",
        subtitle: "A complete motion preset engine for Premiere Pro — with a fully independent browser preview.",
        body: function (body) {
          body.appendChild(el("h3", null, "Quick start"));
          var list = el("ul");
          [
            "Choose a preset in the library. The stage loops that motion immediately.",
            "Adjust duration, intensity, easing, delay and direction.",
            "Press Apply. The preview timeline updates and Premiere receives real Motion + Opacity keyframes.",
            "Export the preset as JSON, or import a preset file with the Import button."
          ].forEach(function (text) {
            var li = document.createElement("li");
            li.textContent = text;
            list.appendChild(li);
          });
          body.appendChild(list);

          body.appendChild(el("h3", null, "Premiere workflow"));
          body.appendChild(el("p", null, "Select a video clip in the Premiere timeline and press Apply. If nothing is selected, Noor uses the topmost clip under the playhead. The panel writes keyframes to the clip's Motion and Opacity components inside one undoable transaction."));
          body.appendChild(el("p", null, "Browser preview is always available. No Premiere project is needed to test presets, timing, export or import."));

          body.appendChild(el("h3", null, "Keyboard shortcuts"));
          var shortcuts = el("ul");
          [
            ["Space", "Play / pause"],
            ["← / →", "Step one frame"],
            ["Home / End", "Jump to start / end"],
            ["A", "Apply selected preset"],
            ["R", "Remove motion from selected clip"],
            ["Ctrl/Cmd + Z", "Undo"],
            ["Ctrl/Cmd + Shift + Z", "Redo"],
            ["?", "Open this help"],
            ["Esc", "Close dialog"]
          ].forEach(function (pair) {
            var li = document.createElement("li");
            var strong = el("strong", null, pair[0]);
            li.appendChild(strong);
            li.appendChild(document.createTextNode(" — " + pair[1]));
            shortcuts.appendChild(li);
          });
          body.appendChild(shortcuts);

          body.appendChild(el("h3", null, "Requirements"));
          body.appendChild(el("p", null, "Premiere Pro 26.2 or newer with UXP support. In UXP Developer Tools, add this manifest.json and load the plugin. Native keyframe APIs require the Premiere host; every other feature runs in the browser preview."));
        },
        actions: [
          { label: "Run diagnostics", onClick: openDiagnostics },
          { label: "Close", primary: true, onClick: closeModal }
        ]
      });
    }

    async function openConnection() {
      var info = ui.hostContext || (ui.host ? await ui.host.getContext() : null);
      var caps = ui.host ? ui.host.capabilities() : [];
      var last = ui.host ? ui.host.getLastApply() : null;
      var selection = null;
      if (ui.host && ui.host.inspectSelection) {
        try { selection = await ui.host.inspectSelection(); } catch (error) { selection = { error: error.message, clips: [] }; }
      }
      openModal({
        title: "Host connection",
        subtitle: ui.host && ui.host.kind === "premiere" ? "Premiere Pro native keyframe bridge" : "Independent browser preview",
        body: function (body) {
          var grid = el("div", "connection-grid");
          function cell(label, value) {
            var box = el("div", "connection-cell");
            box.appendChild(el("span", null, label));
            box.appendChild(el("strong", null, value || "—"));
            grid.appendChild(box);
          }
          cell("Host", ui.host ? ui.host.label : "Unknown");
          cell("Status", ui.host && ui.host.ready ? "Ready" : (ui.host && ui.host.state.reason) || "Preview only");
          if (info) {
            cell("Project", info.projectName);
            cell("Sequence", info.sequenceName);
            cell("Format", info.width + "×" + info.height + " @ " + Number(info.fps).toFixed(2) + " fps");
            cell("Selection", info.selectedCount + " clip(s)");
          }
          body.appendChild(grid);

          if (selection) {
            body.appendChild(el("h3", null, "Selected clip properties"));
            if (selection.error) {
              body.appendChild(el("p", null, selection.error));
            } else if (!selection.clips || !selection.clips.length) {
              body.appendChild(el("p", null, "No clip selected. Select a clip in Premiere to read its components and parameters."));
            } else {
              selection.clips.forEach(function (clip) {
                var card = el("div", "connection-cell");
                card.style.marginBottom = "7px";
                card.appendChild(el("span", null, (clip.type || "clip") + (clip.simulated ? " · simulated" : "") + (clip.trackIndex != null ? " · track " + (clip.trackIndex + 1) : "")));
                card.appendChild(el("strong", null, clip.name || "Unnamed clip"));
                var meta = el("span", null,
                  "Start " + Number(clip.start || 0).toFixed(2) + "s · duration " + Number(clip.duration || 0).toFixed(2) +
                  "s · speed " + Math.round((clip.speed || 1) * 100) + "%" + (clip.reversed ? " reversed" : ""));
                meta.style.textTransform = "none";
                meta.style.letterSpacing = "0";
                meta.style.marginTop = "2px";
                meta.style.color = "var(--muted-2)";
                card.appendChild(meta);
                if (clip.components && clip.components.length) {
                  var comp = el("span", null, "Components: " + clip.components.join(", "));
                  comp.style.textTransform = "none";
                  comp.style.letterSpacing = "0";
                  comp.style.marginTop = "2px";
                  card.appendChild(comp);
                }
                if (clip.flags) {
                  var flags = [];
                  if (clip.flags.motion) flags.push("Motion");
                  if (clip.flags.opacity) flags.push("Opacity");
                  if (clip.flags.volume) flags.push("Volume");
                  if (clip.flags.timeRemapping) flags.push("Time Remapping");
                  var flag = el("span", null, "Editable: " + (flags.join(", ") || "none detected"));
                  flag.style.textTransform = "none";
                  flag.style.letterSpacing = "0";
                  flag.style.marginTop = "2px";
                  card.appendChild(flag);
                }
                if (clip.params && clip.params.length) {
                  var param = el("span", null, "Parameters: " + clip.params.length + " exposed across components");
                  param.style.textTransform = "none";
                  param.style.letterSpacing = "0";
                  param.style.marginTop = "2px";
                  card.appendChild(param);
                }
                body.appendChild(card);
              });
            }
          }

          body.appendChild(el("h3", null, "Capabilities"));
          var capList = el("div");
          caps.forEach(function (cap) {
            var row = el("div", "capability-row" + (cap.ok ? "" : " bad"));
            row.appendChild(el("span", "cap-dot"));
            var copy = el("div");
            copy.appendChild(el("strong", null, cap.name));
            copy.appendChild(el("span", null, cap.detail));
            row.appendChild(copy);
            capList.appendChild(row);
          });
          body.appendChild(capList);

          if (last) {
            body.appendChild(el("h3", null, "Last apply"));
            var report = el("div");
            var applyMeta = (last.preset || "Preset");
            if (last.clipsApplied != null) applyMeta += " · " + last.clipsApplied + " clip(s)";
            if (last.keyframes != null) applyMeta += " · " + last.keyframes + " keyframes";
            if (last.verified != null) applyMeta += last.verified ? " · verified" : " · unverified";
            if (last.preserved != null) applyMeta += last.preserved ? " · existing transform preserved" : " · transform read incomplete";
            report.appendChild(el("p", null, applyMeta));
            (last.details || []).forEach(function (line) {
              var p = el("p", null, "• " + line);
              p.style.margin = "0 0 3px";
              report.appendChild(p);
            });
            if (last.warnings && last.warnings.length) {
              last.warnings.forEach(function (warning) {
                var p = el("p", null, "⚠ " + warning);
                p.style.color = "#ffb45e";
                p.style.margin = "0 0 3px";
                report.appendChild(p);
              });
            }
            body.appendChild(report);
          }

          body.appendChild(el("p", null, ui.host && ui.host.kind === "premiere"
            ? "Noor writes keyframes through one undoable Premiere transaction. Use Ctrl/Cmd+Z in Premiere to undo the whole preset."
            : "The browser preview simulates the exact keyframe mapping and validates every value. Load the panel in Premiere to write to a real sequence."));
        },
        actions: [
          { label: "Refresh selection", onClick: openConnection },
          { label: "Test connection", onClick: async function (button) {
            button.disabled = true;
            button.textContent = "Testing…";
            try {
              var result = await ui.host.testConnection();
              button.disabled = false;
              button.textContent = "Test again";
              toast(result.title, result.lines[result.lines.length - 1], result.ok ? "info" : "error");
              setStatus(result.title, result.ok ? "ok" : "error");
            } catch (error) {
              button.disabled = false;
              button.textContent = "Test again";
              toast("Connection test failed", error.message, "error");
            }
          } },
          { label: "Copy report", onClick: async function () {
            var text = "Noor Motion Pro " + NOOR.hostVersion + "\nHost: " + (ui.host ? ui.host.label : "?") + "\n" +
              JSON.stringify({ context: info, capabilities: caps, selection: selection, lastApply: last }, null, 2);
            var result = await ui.host.copyText(text);
            if (result.ok) toast("Connection report copied", "", "info");
            else showCopyFallback(text, result.error, "Connection report");
          } },
          { label: "Close", primary: true, onClick: closeModal }
        ]
      });
    }

    async function runSelfTest(updateUi) {
      byId("host-dot").classList.add("is-busy");
      setStatus("Running diagnostics…", "busy");
      var report;
      try {
        report = await NOOR.selfTest.run({
          onProgress: function (results) {
            if (updateUi) updateUi(results.length, results);
          }
        });
      } catch (error) {
        report = {
          ok: false, passed: 0, failed: 1, warnings: 0, total: 1,
          duration: 0, results: [{ name: "Diagnostics crashed", status: "fail", detail: error.message }]
        };
      }
      ui.lastSelfTest = report;
      global.__noorLastSelfTest = report;
      byId("host-dot").classList.remove("is-busy");
      setStatus(report.ok ? "Diagnostics passed · " + report.passed + " checks" :
        "Diagnostics found " + report.failed + " failure(s)", report.ok ? "ok" : "error");
      return report;
    }

    function openDiagnostics() {
      var bodyRef = null;
      var summary = el("div", "diag-summary");
      summary.innerHTML = "<span>Preparing checks…</span><strong>—</strong>";
      var progress = el("div", "diag-progress");
      var bar = el("i");
      progress.appendChild(bar);
      var list = el("div", "diag-list");

      openModal({
        title: "Diagnostics",
        subtitle: "Every preset, easing, native mapping, store action and UI control.",
        body: function (body) {
          bodyRef = body;
          body.appendChild(summary);
          body.appendChild(progress);
          body.appendChild(list);
        },
        actions: [
          { label: "Copy report", onClick: async function () {
            if (!ui.lastSelfTest) { toast("Run diagnostics first", "", "info"); return; }
            var lines = ["Noor Motion Pro " + NOOR.hostVersion + " diagnostics",
              "Result: " + (ui.lastSelfTest.ok ? "PASS" : "FAIL") + " · " +
              ui.lastSelfTest.passed + " passed, " + ui.lastSelfTest.failed + " failed, " +
              ui.lastSelfTest.warnings + " warnings · " + ui.lastSelfTest.duration + "ms", ""];
            ui.lastSelfTest.results.forEach(function (row) {
              lines.push("[" + row.status.toUpperCase() + "] " + row.name + (row.detail ? " — " + row.detail : ""));
            });
            var result = await ui.host.copyText(lines.join("\n"));
            if (result.ok) toast("Diagnostics report copied", "", "info");
            else showCopyFallback(lines.join("\n"), result.error, "Diagnostics report");
          } },
          { label: "Run again", onClick: function () { start(); } },
          { label: "Close", primary: true, onClick: closeModal }
        ]
      });

      function renderReport(report) {
        summary.className = "diag-summary" + (report.failed ? " has-fail" : "");
        summary.innerHTML = "";
        summary.appendChild(el("span", (report.ok ? "All checks passed" : report.failed + " check(s) failed") +
          " · " + report.duration + "ms"));
        summary.appendChild(el("strong", null, report.passed + "/" + report.total));
        bar.style.width = "100%";
        list.innerHTML = "";
        report.results.forEach(function (row) {
          var node = el("div", "diag-row " + row.status);
          node.appendChild(el("span", "diag-mark", row.status === "pass" ? "✓" : row.status === "fail" ? "✕" : "!"));
          var copy = el("div", "diag-copy");
          copy.appendChild(el("strong", null, row.name));
          if (row.detail) copy.appendChild(el("span", null, row.detail));
          node.appendChild(copy);
          list.appendChild(node);
        });
      }

      async function start() {
        list.innerHTML = "";
        summary.className = "diag-summary";
        summary.innerHTML = "<span>Running checks…</span><strong>—</strong>";
        bar.style.width = "0%";
        var report = await runSelfTest(function (count, results) {
          bar.style.width = Math.min(95, count * 2) + "%";
          summary.innerHTML = "<span>Running checks…</span><strong>" + count + "</strong>";
        });
        renderReport(report);
      }

      start();
    }

    function cacheClear() {
      motionCache = {};
      ui.motionCache = motionCache;
      renderer.clearSceneCache();
    }

    /* ---------------------------------------------------------------- *
     * Event binding
     * ---------------------------------------------------------------- */
    function bind() {
      byId("preset-list").addEventListener("click", function (event) {
        var star = event.target.closest(".preset-star");
        if (star) {
          event.stopPropagation();
          toggleFavorite(star.dataset.favorite);
          return;
        }
        var card = event.target.closest(".preset-card");
        if (card) selectPreset(card.dataset.presetId);
      });
      byId("preset-list").addEventListener("keydown", function (event) {
        var card = event.target.closest(".preset-card");
        if (!card) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectPreset(card.dataset.presetId);
        }
      });

      byId("category-chips").addEventListener("click", function (event) {
        var chip = event.target.closest(".category-chip");
        if (!chip) return;
        ui.category = chip.dataset.category;
        renderPresetList();
        updatePresetSelection();
      });

      var packSelect = byId("preset-pack");
      if (packSelect) {
        packSelect.addEventListener("change", function () {
          ui.pack = packSelect.value;
          updatePackCount();
          renderPresetList();
          updatePresetSelection();
        });
      }

      var search = byId("preset-search");
      search.addEventListener("input", function () {
        ui.search = search.value;
        renderPresetList();
        updatePresetSelection();
      });
      byId("btn-clear-search").addEventListener("click", function () {
        ui.search = "";
        search.value = "";
        renderPresetList();
        updatePresetSelection();
        search.focus();
      });
      byId("favorites-only").addEventListener("change", function (event) {
        ui.favoritesOnly = event.target.checked;
        renderPresetList();
        updatePresetSelection();
      });

      byId("mode-preset").addEventListener("click", function () {
        ui.mode = "preset";
        ui.previewTime = 0;
        ui.playing = true;
        updateTransport();
        updateScrubberRange();
        ui.dirty = true;
      });
      byId("mode-timeline").addEventListener("click", function () {
        ui.mode = "timeline";
        var clip = store.getClip();
        if (clip && (ui.timelineTime < clip.start || ui.timelineTime >= clip.start + clip.duration)) {
          ui.timelineTime = clip.start;
        }
        ui.playing = true;
        updateTransport();
        updateScrubberRange();
        ui.dirty = true;
      });

      byId("btn-safe").addEventListener("click", function () { store.setSetting("safeMargins", !store.getState().settings.safeMargins); ui.dirty = true; });
      byId("btn-trails").addEventListener("click", function () { store.setSetting("trails", !store.getState().settings.trails); ui.dirty = true; });
      byId("btn-loop").addEventListener("click", function () { store.setSetting("loopPreview", !store.getState().settings.loopPreview); updateTransport(); });

      function togglePlay() {
        if (!ui.playing && currentTime() >= currentDuration() - 0.0001) {
          setCurrentTime(0);
        }
        ui.playing = !ui.playing;
        updateTransport();
        ui.dirty = true;
      }
      byId("btn-play").addEventListener("click", togglePlay);
      byId("stage-play").addEventListener("click", togglePlay);
      byId("preview-canvas").addEventListener("click", togglePlay);
      byId("btn-jump-start").addEventListener("click", function () { setCurrentTime(0); });
      byId("btn-jump-end").addEventListener("click", function () { setCurrentTime(currentDuration()); });
      byId("btn-prev-frame").addEventListener("click", function () {
        setCurrentTime(currentTime() - 1 / store.getState().sequence.fps);
      });
      byId("btn-next-frame").addEventListener("click", function () {
        setCurrentTime(currentTime() + 1 / store.getState().sequence.fps);
      });
      byId("scrubber").addEventListener("input", function (event) {
        setCurrentTime(Number(event.target.value));
      });

      var track = byId("timeline-track");
      function seekFromEvent(event) {
        var rect = track.getBoundingClientRect();
        var ratio = core.clamp((event.clientX - rect.left) / rect.width, 0, 1);
        var total = sequenceDuration(store);
        if (ui.mode !== "timeline") {
          ui.mode = "timeline";
          ui.timelineTime = ratio * total;
          ui.playing = true;
          updateTransport();
        } else {
          ui.timelineTime = ratio * total;
        }
        var clip = activeClip(ui.timelineTime);
        if (clip) store.selectClip(clip.id);
        ui.dirty = true;
        updateScrubberRange();
      }
      track.addEventListener("click", function (event) {
        var clipNode = event.target.closest(".clip");
        seekFromEvent(event);
        if (clipNode) store.selectClip(clipNode.dataset.clipId);
      });
      var dragging = false;
      track.addEventListener("pointerdown", function (event) {
        dragging = true;
        seekFromEvent(event);
        if (track.setPointerCapture) {
          try { track.setPointerCapture(event.pointerId); } catch (error) { /* noop */ }
        }
      });
      track.addEventListener("pointermove", function (event) {
        if (dragging) seekFromEvent(event);
      });
      track.addEventListener("pointerup", function () { dragging = false; });
      track.addEventListener("pointercancel", function () { dragging = false; });

      byId("btn-add-clip").addEventListener("click", function () {
        var clip = store.addClip();
        ui.mode = "timeline";
        ui.timelineTime = clip.start;
        ui.playing = true;
        updateAll();
        toast("Clip added", clip.name, "info");
      });
      byId("btn-duplicate-clip").addEventListener("click", function () {
        var clip = store.duplicateClip();
        if (!clip) { toast("No clip selected", "", "error"); return; }
        ui.mode = "timeline";
        ui.timelineTime = clip.start;
        updateAll();
        toast("Clip duplicated", clip.name, "info");
      });
      byId("btn-delete-clip").addEventListener("click", function () {
        var clip = store.getClip();
        if (!clip) { toast("No clip selected", "", "error"); return; }
        var name = clip.name;
        store.deleteClip();
        ui.mode = "timeline";
        ui.timelineTime = 0;
        updateAll();
        toast("Clip deleted", name, "info");
      });

      byId("param-duration").addEventListener("input", function (event) {
        store.setParam("duration", Number(event.target.value));
        ui.previewTime = Math.min(ui.previewTime, previewEnd());
        ui.dirty = true;
      });
      byId("param-intensity").addEventListener("input", function (event) {
        store.setParam("intensity", Number(event.target.value));
        ui.dirty = true;
      });
      byId("param-delay").addEventListener("input", function (event) {
        store.setParam("delay", Number(event.target.value));
        ui.dirty = true;
      });
      byId("param-easing").addEventListener("change", function (event) {
        store.setParam("easing", event.target.value);
        ui.dirty = true;
      });
      byId("direction-control").addEventListener("click", function (event) {
        var button = event.target.closest("button[data-direction]");
        if (!button || button.disabled) return;
        store.setParam("direction", button.dataset.direction);
        ui.dirty = true;
      });
      byId("btn-reset-params").addEventListener("click", function () {
        store.resetParams();
        ui.previewTime = 0;
        ui.dirty = true;
        toast("Parameters reset", "", "info");
      });

      byId("btn-apply").addEventListener("click", applyCurrent);
      byId("btn-apply-all").addEventListener("click", applyAll);
      byId("btn-remove-motion").addEventListener("click", removeMotion);
      byId("btn-undo").addEventListener("click", function () { if (store.undo()) { ui.dirty = true; updateAll(); toast("Undo", "", "info"); } });
      byId("btn-redo").addEventListener("click", function () { if (store.redo()) { ui.dirty = true; updateAll(); toast("Redo", "", "info"); } });

      byId("btn-export").addEventListener("click", exportPreset);
      byId("btn-copy").addEventListener("click", copyPreset);
      byId("btn-delete-preset").addEventListener("click", function () {
        var preset = store.getPresetById(store.getState().selectedPresetId);
        if (!preset || !preset.custom) return;
        if (store.removeCustomPreset(preset.id)) {
          store.selectPreset("fade-in");
          renderPresetList();
          updateAll();
          toast("Custom preset deleted", preset.name, "info");
          setStatus("Deleted custom preset " + preset.name, "ok");
        }
      });
      byId("btn-import").addEventListener("click", startImport);
      byId("btn-import-inspector").addEventListener("click", startImport);
      byId("import-file").addEventListener("change", async function (event) {
        var file = event.target.files && event.target.files[0];
        if (!file) return;
        try {
          var text = await readFile(file);
          importFromText(text, file.name);
        } catch (error) {
          toast("Import failed", error.message, "error");
        }
      });

      document.addEventListener("dragover", function (event) {
        if (event.dataTransfer && Array.prototype.indexOf.call(event.dataTransfer.types || [], "Files") !== -1) {
          event.preventDefault();
        }
      });
      document.addEventListener("drop", async function (event) {
        if (!event.dataTransfer || !event.dataTransfer.files || !event.dataTransfer.files.length) return;
        event.preventDefault();
        var file = event.dataTransfer.files[0];
        try {
          var text = await readFile(file);
          importFromText(text, file.name);
        } catch (error) {
          toast("Import failed", error.message, "error");
        }
      });

      byId("host-chip").addEventListener("click", openConnection);
      byId("btn-test").addEventListener("click", openDiagnostics);
      byId("btn-settings").addEventListener("click", openSettings);
      byId("btn-help").addEventListener("click", openHelp);
      byId("btn-speed-ramp").addEventListener("click", runSpeedRamp);
      byId("btn-motion-blur").addEventListener("click", runMotionBlur);
      byId("motion-blur-auto").addEventListener("change", refreshHostTools);
      byId("ramp-preset").addEventListener("change", function () {
        applyRampPreset(byId("ramp-preset").value);
      });

      document.querySelectorAll(".pane-tab").forEach(function (tab) {
        tab.addEventListener("click", function () {
          document.querySelectorAll(".pane-tab").forEach(function (other) { other.classList.remove("is-active"); });
          tab.classList.add("is-active");
          var app = byId("app");
          app.dataset.pane = tab.dataset.paneTarget;
          document.querySelectorAll(".pane").forEach(function (pane) {
            pane.classList.toggle("is-mobile-active", pane.dataset.pane === tab.dataset.paneTarget);
          });
          ui.dirty = true;
        });
      });

      byId("modal-root").addEventListener("click", function (event) {
        if (event.target === byId("modal-root")) closeModal();
      });

      document.addEventListener("keydown", function (event) {
        if (byId("app").dataset.module && byId("app").dataset.module !== "motion") return;
        var tag = (event.target && event.target.tagName || "").toLowerCase();
        var typing = tag === "input" || tag === "textarea" || tag === "select" || (event.target && event.target.isContentEditable);
        if (event.key === "Escape") {
          if (ui.modal) { event.preventDefault(); closeModal(); }
          return;
        }
        if (typing) return;
        if (event.code === "Space" || event.key === " " || event.key === "Spacebar" || event.key === "Space") {
          event.preventDefault();
          togglePlay();
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          setCurrentTime(currentTime() - 1 / store.getState().sequence.fps);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          setCurrentTime(currentTime() + 1 / store.getState().sequence.fps);
        } else if (event.key === "Home") {
          event.preventDefault();
          setCurrentTime(0);
        } else if (event.key === "End") {
          event.preventDefault();
          setCurrentTime(currentDuration());
        } else if (event.key === "a" || event.key === "A") {
          event.preventDefault();
          applyCurrent();
        } else if (event.key === "r" || event.key === "R") {
          event.preventDefault();
          removeMotion();
        } else if ((event.ctrlKey || event.metaKey) && (event.key === "z" || event.key === "Z")) {
          event.preventDefault();
          if (event.shiftKey) { if (store.redo()) { updateAll(); } }
          else if (store.undo()) { updateAll(); }
        } else if (event.key === "?") {
          event.preventDefault();
          openHelp();
        }
      });

      global.addEventListener("resize", function () { ui.dirty = true; });
      if (global.ResizeObserver) {
        try {
          new ResizeObserver(function () { ui.dirty = true; }).observe(byId("preview-canvas"));
        } catch (error) { /* noop */ }
      }
    }

    /* ---------------------------------------------------------------- *
     * Initial render
     * ---------------------------------------------------------------- */
    function populateEasing() {
      var select = byId("param-easing");
      select.innerHTML = "";
      core.EASING_OPTIONS.forEach(function (option) {
        var node = document.createElement("option");
        node.value = option.id;
        node.textContent = option.label;
        select.appendChild(node);
      });
    }

    function refreshHostTools() {
      var premiere = !!(ui.host && ui.host.kind === "premiere");
      var badge = byId("host-tools-badge");
      var note = byId("host-tools-note");
      if (badge) badge.textContent = premiere ? "PREMIERE" : "BROWSER";
      if (badge) badge.style.color = premiere ? "var(--ok)" : "var(--accent)";
      if (note) {
        note.textContent = premiere
          ? "Time remapping requires an enabled Time Remapping component. Motion blur uses a native Directional Blur effect. Results are read back where Premiere exposes them."
          : "Native motion blur, time remapping and selection reading run only in Premiere. Browser preview remains independent.";
      }
      [["btn-speed-ramp", "Apply a Time Remapping speed ramp to the selected Premiere clip"],
       ["btn-motion-blur", "Insert a native Directional Blur effect on the selected Premiere clip"]].forEach(function (entry) {
        var button = byId(entry[0]);
        if (!button) return;
        button.disabled = !premiere;
        button.title = premiere ? entry[1] : "Requires the Premiere host";
      });
      ["ramp-start", "ramp-peak", "ramp-end", "ramp-peak-position", "ramp-preset", "ramp-curve", "motion-blur-length", "motion-blur-angle", "motion-blur-auto"].forEach(function (id) {
        var input = byId(id);
        if (input) input.disabled = !premiere;
      });
      var auto = byId("motion-blur-auto");
      var angle = byId("motion-blur-angle");
      if (auto && angle) angle.disabled = !premiere || auto.checked;
    }

    function applyRampPreset(value) {
      var presets = {
        "smooth-slow": { start: 100, peak: 35, end: 100, position: 0.5, curve: "smooth" },
        "fast-start": { start: 200, peak: 100, end: 100, position: 0.3, curve: "smooth" },
        "ramp-up": { start: 60, peak: 100, end: 180, position: 0.65, curve: "smooth" },
        "whip": { start: 100, peak: 400, end: 100, position: 0.5, curve: "linear" }
      };
      var preset = presets[value];
      if (!preset) return;
      byId("ramp-start").value = String(preset.start);
      byId("ramp-peak").value = String(preset.peak);
      byId("ramp-end").value = String(preset.end);
      byId("ramp-peak-position").value = String(preset.position);
      byId("ramp-curve").value = preset.curve;
    }

    async function runSpeedRamp() {
      if (!ui.host || ui.host.kind !== "premiere") {
        toast("Premiere required", "Time Remapping can only be applied to a Premiere clip.", "error");
        return;
      }
      var start = Number(byId("ramp-start").value);
      var peak = Number(byId("ramp-peak").value);
      var end = Number(byId("ramp-end").value);
      var peakPosition = Number(byId("ramp-peak-position").value);
      var curve = byId("ramp-curve").value;
      var button = byId("btn-speed-ramp");
      button.disabled = true;
      setStatus("Applying speed ramp…", "busy");
      try {
        var report = await ui.host.applySpeedRamp({
          startSpeed: start,
          peakSpeed: peak,
          endSpeed: end,
          peakPosition: peakPosition,
          curve: curve
        });
        toast(report.verified ? "Speed ramp applied" : "Speed ramp submitted", (report.details && report.details[0]) || "", "info");
        setStatus(report.verified ? "Speed ramp keyframes verified" : "Speed ramp submitted — verify in Premiere", "ok");
      } catch (error) {
        toast("Speed ramp failed", error.message, "error");
        setStatus("Speed ramp failed", "error");
      } finally {
        button.disabled = false;
      }
    }

    async function runMotionBlur() {
      if (!ui.host || ui.host.kind !== "premiere") {
        toast("Premiere required", "Native motion blur is available only in the Premiere host.", "error");
        return;
      }
      var length = Number(byId("motion-blur-length").value);
      var angle = Number(byId("motion-blur-angle").value);
      var auto = byId("motion-blur-auto");
      if (auto && auto.checked) {
        var motion = previewMotion();
        if (motion) {
          var from = core.motionAt(motion, motion.animStart != null ? motion.animStart : 0);
          var to = core.motionAt(motion, motion.animEnd != null ? motion.animEnd : motion.duration);
          var dx = to.x - from.x;
          var dy = to.y - from.y;
          if (Math.abs(dx) + Math.abs(dy) > 0.0001) {
            angle = Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
            byId("motion-blur-angle").value = String(angle);
          }
        }
      }
      var button = byId("btn-motion-blur");
      button.disabled = true;
      setStatus("Adding native motion blur…", "busy");
      try {
        var report = await ui.host.applyMotionBlur({ length: length, angle: angle });
        toast(report.verified ? "Native motion blur applied" : "Motion blur submitted", report.nativeEffect || "", "info");
        setStatus(report.verified ? "Native motion blur verified" : "Motion blur submitted — verify in Premiere", "ok");
      } catch (error) {
        toast("Motion blur failed", error.message, "error");
        setStatus("Motion blur failed", "error");
      } finally {
        button.disabled = false;
      }
    }

    function applyHostUi() {
      var app = byId("app");
      app.dataset.host = ui.host ? ui.host.kind : "browser";
      byId("host-label").textContent = ui.host ? ui.host.label : "Browser Preview";
      byId("host-badge").textContent = ui.host ? ui.host.label : "Browser preview";
      var versionBadge = byId("version-badge");
      if (versionBadge) versionBadge.textContent = "v" + NOOR.hostVersion;
      byId("host-chip").title = ui.host && ui.host.kind === "premiere"
        ? "Premiere Pro connection — click for details"
        : "Browser preview — independent of Premiere — click for details";
      if (ui.host && ui.host.kind === "premiere") {
        setStatus(ui.host.ready ? "Premiere connected — native keyframes ready" : "Premiere connected — open a project and sequence", ui.host.ready ? "ok" : "error");
      } else {
        setStatus("Browser preview ready — no Premiere required", "ok");
      }
      byId("btn-apply").textContent = ui.host && ui.host.kind === "premiere"
        ? "Apply to Premiere selection"
        : "Apply to selected clip";
      refreshHostTools();
    }

    function setBootStatus(message) {
      var node = byId("boot-status");
      if (node) node.textContent = message;
    }

    function hideBootSplash() {
      var splash = byId("boot-splash");
      if (!splash || splash.hidden) return;
      splash.classList.add("is-hidden");
      setTimeout(function () { splash.hidden = true; }, 420);
    }

    async function boot() {
      setStatus("Starting preview engine…", "busy");
      setBootStatus("Loading motion engine…");
      populateEasing();
      bind();
      store.subscribe(handleStoreEvent);
      var activePane = byId("app").dataset.pane || "stage";
      document.querySelectorAll(".pane").forEach(function (pane) {
        pane.classList.toggle("is-mobile-active", pane.dataset.pane === activePane);
      });
      applyHostUi();
      renderPackOptions();
      renderPresetList();
      updateAll();
      updateTransport();
      updateTimeUI();
      draw();
      global.requestAnimationFrame ? global.requestAnimationFrame(frame) : setTimeout(function () { frame(Date.now()); }, 33);

      setBootStatus("Connecting host bridge…");
      try {
        ui.host = await NOOR.createHost(store);
        ui.hostContext = await ui.host.getContext();
        applyHostUi();
        renderChrome();
      } catch (error) {
        setStatus("Host connection failed: " + error.message, "error");
        toast("Host connection failed", error.message, "error");
      }
      ui.dirty = true;
      hideBootSplash();

      global.__NOOR_APP__ = {
        store: store,
        host: function () { return ui.host; },
        getState: function () {
          return {
            store: store.getState(),
            ui: { mode: ui.mode, playing: ui.playing, previewTime: ui.previewTime, timelineTime: ui.timelineTime, category: ui.category, pack: ui.pack, search: ui.search, favoritesOnly: ui.favoritesOnly, busy: ui.busy },
            host: ui.host ? { kind: ui.host.kind, ready: ui.host.ready, label: ui.host.label, context: ui.hostContext } : null,
            lastSelfTest: ui.lastSelfTest
          };
        },
        selectPreset: selectPreset,
        selectClip: function (id) { store.selectClip(id); return store.getState().selectedClipId; },
        apply: applyCurrent,
        applyAll: applyAll,
        removeMotion: removeMotion,
        setParam: function (key, value) { store.setParam(key, value); return store.getState().selectedParams; },
        setMode: function (mode) {
          ui.mode = mode === "timeline" ? "timeline" : "preset";
          ui.playing = true;
          updateTransport();
          updateScrubberRange();
          ui.dirty = true;
          return ui.mode;
        },
        setTime: setCurrentTime,
        play: function (play) { ui.playing = typeof play === "boolean" ? play : !ui.playing; updateTransport(); ui.dirty = true; return ui.playing; },
        setSearch: function (value) { ui.search = value; byId("preset-search").value = value; renderPresetList(); updatePresetSelection(); },
        setCategory: function (value) { ui.category = value; renderPresetList(); updatePresetSelection(); },
        setPack: function (value) {
          ui.pack = value || "all";
          if (byId("preset-pack")) byId("preset-pack").value = ui.pack;
          updatePackCount();
          renderPresetList();
          updatePresetSelection();
        },
        setFavoritesOnly: function (value) { ui.favoritesOnly = !!value; byId("favorites-only").checked = ui.favoritesOnly; renderPresetList(); updatePresetSelection(); },
        openSettings: openSettings,
        openHelp: openHelp,
        openDiagnostics: openDiagnostics,
        toast: toast,
        setStatus: setStatus,
        setSuspended: function (value) {
          ui.suspended = !!value;
          ui.lastFrame = 0;
          if (!ui.suspended) { ui.dirty = true; draw(); }
        },
        openConnection: openConnection,
        closeModal: closeModal,
        importText: importFromText,
        exportPreset: exportPreset,
        copyPreset: copyPreset,
        runSelfTest: runSelfTest,
        refreshHostTools: refreshHostTools,
        runSpeedRamp: runSpeedRamp,
        runMotionBlur: runMotionBlur,
        getPreviewMotion: previewMotion,
        getAppliedMotion: function (id) { return appliedMotion(store.getClip(id)); },
        getCanvasChecksum: function () {
          var canvas = byId("preview-canvas");
          try {
            var data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
            var hash = 2166136261;
            for (var i = 0; i < data.length; i += 97) {
              hash ^= data[i];
              hash = (hash * 16777619) >>> 0;
            }
            return hash >>> 0;
          } catch (error) { return 0; }
        },
        getCanvasSample: function (x, y) {
          var canvas = byId("preview-canvas");
          try {
            var pixel = canvas.getContext("2d").getImageData(
              Math.floor((x == null ? 0.5 : x) * canvas.width),
              Math.floor((y == null ? 0.5 : y) * canvas.height), 1, 1
            ).data;
            return [pixel[0], pixel[1], pixel[2], pixel[3]];
          } catch (error) { return null; }
        },
        cacheClear: cacheClear,
        refreshHost: async function () {
          ui.hostContext = await ui.host.getContext();
          applyHostUi();
          return ui.hostContext;
        }
      };

      if (byId("app").dataset.module === "motion") {
        setStatus(ui.host && ui.host.kind === "premiere" ? "Premiere connected - native keyframes ready" : "Browser preview ready - no Premiere required", "ok");
      }
      try {
        document.dispatchEvent(new CustomEvent("noor-ready", {
          detail: { host: ui.host, app: global.__NOOR_APP__, store: store }
        }));
      } catch (error) { /* custom events unavailable */ }
    }

    /* Install error hooks before anything else renders. */
    global.addEventListener("error", function (event) {
      global.__noorLastError = (event.message || "Unknown error") + " @ " + (event.filename || "") + ":" + (event.lineno || 0);
      setStatus("Runtime error: " + event.message, "error");
    });
    global.addEventListener("unhandledrejection", function (event) {
      var reason = event.reason && event.reason.message ? event.reason.message : String(event.reason);
      global.__noorLastError = reason;
      setStatus("Unhandled error: " + reason, "error");
    });

    setTimeout(hideBootSplash, 8000);
    boot();
    return { store: store, ui: ui };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(typeof window !== "undefined" ? window : this);
