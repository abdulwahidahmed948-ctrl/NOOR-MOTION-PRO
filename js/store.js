/* Noor Motion Pro — preview project store, persistence and undo history. */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  var STORAGE_KEY = "noor.motionpro.project.v2";
  var STATE_VERSION = 2;
  var MAX_HISTORY = 40;

  var LOOKS = [
    { id: "amber", label: "Golden Hour", accent: "#f2b35c", deep: "#7a3b12", tint: "#ffd9a0" },
    { id: "teal", label: "Coastal Drive", accent: "#57d6c4", deep: "#083b47", tint: "#a9fff0" },
    { id: "violet", label: "Neon District", accent: "#a883ff", deep: "#2a1657", tint: "#ddccff" },
    { id: "rose", label: "Studio Portrait", accent: "#ff7f9f", deep: "#4b1226", tint: "#ffc2d0" },
    { id: "lime", label: "Field Notes", accent: "#b7e36b", deep: "#233c12", tint: "#e6ffb8" },
    { id: "ice", label: "Arctic Light", accent: "#7cc8ff", deep: "#12304a", tint: "#c4e8ff" }
  ];

  function uid(prefix) {
    return (prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function demoClips() {
    return [
      { id: "clip-1", name: "Golden Hour", look: "amber", start: 0, duration: 3, motion: null },
      { id: "clip-2", name: "Coastal Drive", look: "teal", start: 3, duration: 2.5, motion: null },
      { id: "clip-3", name: "Neon District", look: "violet", start: 5.5, duration: 3, motion: null },
      { id: "clip-4", name: "Studio Portrait", look: "rose", start: 8.5, duration: 2.5, motion: null }
    ];
  }

  function defaultSettings() {
    return {
      trails: true,
      safeMargins: false,
      loopPreview: true,
      autoPlayPreview: true,
      previewQuality: "full",
      addMarker: false,
      pane: "stage"
    };
  }

  function initialState() {
    return {
      version: STATE_VERSION,
      projectName: "Noor Demo Project",
      sequence: { name: "NOOR — Demo Sequence", fps: 30, width: 1920, height: 1080 },
      clips: demoClips(),
      selectedClipId: "clip-1",
      selectedPresetId: "fade-in",
      selectedParams: core.defaultParams(core.getPreset("fade-in")),
      favorites: ["whip-in", "ken-burns-in", "title-rise"],
      customPresets: [],
      settings: defaultSettings()
    };
  }

  function sanitizeLoaded(raw) {
    var state = initialState();
    if (!raw || typeof raw !== "object") return state;

    if (raw.sequence && typeof raw.sequence === "object") {
      state.sequence.name = String(raw.sequence.name || state.sequence.name).slice(0, 80);
      state.sequence.fps = [24, 25, 30, 50, 60].indexOf(Number(raw.sequence.fps)) !== -1 ? Number(raw.sequence.fps) : 30;
      state.sequence.width = Math.max(320, Math.min(7680, Number(raw.sequence.width) || 1920));
      state.sequence.height = Math.max(240, Math.min(4320, Number(raw.sequence.height) || 1080));
    }
    if (Array.isArray(raw.customPresets)) {
      raw.customPresets.forEach(function (item) {
        try {
          var preset = hydrateCustom(item);
          if (preset) state.customPresets.push(preset);
        } catch (error) { /* skip invalid persisted presets */ }
      });
    }
    if (Array.isArray(raw.clips) && raw.clips.length) {
      var clips = [];
      raw.clips.forEach(function (clip, index) {
        if (!clip || typeof clip !== "object") return;
        var duration = core.clamp(Number(clip.duration) || 2, 0.5, 60);
        clips.push({
          id: String(clip.id || "clip-" + (index + 1)),
          name: String(clip.name || "Clip " + (index + 1)).slice(0, 60),
          look: typeof clip.look === "string" ? clip.look : "amber",
          start: Math.max(0, Number(clip.start) || 0),
          duration: duration,
          motion: clip.motion && clip.motion.presetId ? {
            presetId: String(clip.motion.presetId),
            params: core.sanitizeParams(
              core.getPreset(clip.motion.presetId, state.customPresets) || core.getPreset("fade-in"),
              clip.motion.params,
              duration
            )
          } : null
        });
      });
      if (clips.length) {
        clips.sort(function (a, b) { return a.start - b.start; });
        state.clips = clips;
      }
    }
    if (Array.isArray(raw.favorites)) {
      state.favorites = raw.favorites.filter(function (id) { return typeof id === "string"; }).slice(0, 200);
    }
    if (raw.settings && typeof raw.settings === "object") {
      var settings = defaultSettings();
      Object.keys(settings).forEach(function (key) {
        if (raw.settings[key] != null) settings[key] = raw.settings[key];
      });
      state.settings = settings;
    }
    if (typeof raw.selectedPresetId === "string") state.selectedPresetId = raw.selectedPresetId;
    if (typeof raw.selectedClipId === "string" && state.clips.some(function (c) { return c.id === raw.selectedClipId; })) {
      state.selectedClipId = raw.selectedClipId;
    } else if (state.clips.length) {
      state.selectedClipId = state.clips[0].id;
    }
    state.selectedParams = sanitizeSelectedParams(state, raw.selectedParams);
    if (typeof raw.projectName === "string") state.projectName = raw.projectName.slice(0, 80);
    return state;
  }

  function hydrateCustom(raw) {
    if (!raw || typeof raw !== "object" || !raw.tracks) return null;
    var preset = core.createCustomPreset(raw);
    if (raw.id) preset.id = String(raw.id);
    return preset;
  }

  function serializeCustom(preset) {
    return {
      id: preset.id,
      name: preset.name,
      category: "custom",
      duration: preset.duration,
      blurb: preset.blurb,
      tags: preset.tags,
      tracks: core.normalizeTracks(preset.tracks)
    };
  }

  function sanitizeSelectedParams(state, incoming) {
    var preset = core.getPreset(state.selectedPresetId, state.customPresets);
    if (!preset) {
      preset = core.getPreset("fade-in");
      state.selectedPresetId = "fade-in";
    }
    var clip = state.clips.filter(function (c) { return c.id === state.selectedClipId; })[0];
    return core.sanitizeParams(preset, incoming, clip ? clip.duration : 4);
  }

  function createStore(options) {
    options = options || {};
    var listeners = [];
    var history = [];
    var future = [];
    var storage = options.storage || null;
    var state = initialState();

    function emit(reason) {
      listeners.forEach(function (listener) {
        try { listener(state, reason); } catch (error) {
          if (global.console) console.error("Store listener failed", error);
        }
      });
    }

    function persist() {
      if (!storage) return;
      try {
        var payload = {
          version: STATE_VERSION,
          projectName: state.projectName,
          sequence: state.sequence,
          clips: state.clips,
          selectedClipId: state.selectedClipId,
          selectedPresetId: state.selectedPresetId,
          selectedParams: state.selectedParams,
          favorites: state.favorites,
          customPresets: state.customPresets.map(serializeCustom),
          settings: state.settings
        };
        storage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (error) {
        /* Storage can be unavailable (private mode / file origin). Preview still works. */
      }
    }

    function snapshot() {
      return clone({
        clips: state.clips,
        selectedClipId: state.selectedClipId,
        selectedPresetId: state.selectedPresetId,
        selectedParams: state.selectedParams
      });
    }

    function pushHistory() {
      history.push(snapshot());
      if (history.length > MAX_HISTORY) history.shift();
      future = [];
    }

    function restore(snap) {
      state.clips = snap.clips;
      state.selectedClipId = snap.selectedClipId;
      state.selectedPresetId = snap.selectedPresetId;
      state.selectedParams = snap.selectedParams;
      if (!state.clips.some(function (c) { return c.id === state.selectedClipId; })) {
        state.selectedClipId = state.clips.length ? state.clips[0].id : null;
      }
    }

    function getClip(id) {
      return state.clips.filter(function (clip) { return clip.id === (id || state.selectedClipId); })[0] || null;
    }

    function getSequenceDuration() {
      var end = 0;
      state.clips.forEach(function (clip) {
        end = Math.max(end, clip.start + clip.duration);
      });
      return Math.max(end, 1);
    }

    function getPresetById(id) {
      return core.getPreset(id, state.customPresets);
    }

    function getAllPresets() {
      return core.PRESETS.concat(state.customPresets);
    }

    function load() {
      if (!storage) return;
      try {
        var text = storage.getItem(STORAGE_KEY);
        if (text) state = sanitizeLoaded(JSON.parse(text));
      } catch (error) {
        state = initialState();
      }
    }

    function selectPreset(id, options) {
      var preset = getPresetById(id);
      if (!preset) return false;
      state.selectedPresetId = id;
      state.selectedParams = core.defaultParams(preset);
      if (options && options.keepParams) {
        state.selectedParams = sanitizeSelectedParams(state, options.keepParams);
      }
      persist();
      emit("preset");
      return true;
    }

    function selectClip(id) {
      var clip = getClip(id);
      if (!clip) return false;
      state.selectedClipId = clip.id;
      /* If the clip already has motion, surface its settings in the inspector. */
      if (clip.motion) {
        var preset = getPresetById(clip.motion.presetId);
        if (preset) {
          state.selectedPresetId = preset.id;
          state.selectedParams = core.sanitizeParams(preset, clip.motion.params, clip.duration);
        }
      }
      persist();
      emit("clip");
      return true;
    }

    function setParam(key, value) {
      if (!(key in state.selectedParams)) return false;
      var preset = getPresetById(state.selectedPresetId);
      var clip = getClip();
      var merged = clone(state.selectedParams);
      merged[key] = value;
      state.selectedParams = core.sanitizeParams(preset, merged, clip ? clip.duration : 4);
      persist();
      emit("params");
      return true;
    }

    function setParams(params) {
      var preset = getPresetById(state.selectedPresetId);
      var clip = getClip();
      state.selectedParams = core.sanitizeParams(preset, params, clip ? clip.duration : 4);
      persist();
      emit("params");
      return true;
    }

    function resetParams() {
      var preset = getPresetById(state.selectedPresetId);
      if (!preset) return false;
      state.selectedParams = core.defaultParams(preset);
      persist();
      emit("params");
      return true;
    }

    function applyToClip(clipId, presetId, params) {
      var clip = getClip(clipId);
      var preset = getPresetById(presetId || state.selectedPresetId);
      if (!clip || !preset) return null;
      var safeParams = core.sanitizeParams(preset, params || state.selectedParams, clip.duration);
      clip.motion = { presetId: preset.id, params: safeParams };
      state.selectedClipId = clip.id;
      return clip.motion;
    }

    function applyToSelected() {
      var clip = getClip();
      if (!clip) throw new Error("No clip selected.");
      pushHistory();
      applyToClip(clip.id, state.selectedPresetId, state.selectedParams);
      persist();
      emit("apply");
      return clip.motion;
    }

    function applyToAll() {
      if (!state.clips.length) throw new Error("The preview timeline has no clips.");
      pushHistory();
      state.clips.forEach(function (clip) {
        applyToClip(clip.id, state.selectedPresetId, state.selectedParams);
      });
      persist();
      emit("apply");
      return state.clips.length;
    }

    function removeMotion(clipId) {
      var clip = getClip(clipId);
      if (!clip || !clip.motion) return false;
      pushHistory();
      clip.motion = null;
      persist();
      emit("remove");
      return true;
    }

    function removeAllMotion() {
      if (!state.clips.some(function (c) { return c.motion; })) return false;
      pushHistory();
      state.clips.forEach(function (clip) { clip.motion = null; });
      persist();
      emit("remove");
      return true;
    }

    function addClip() {
      pushHistory();
      var last = state.clips[state.clips.length - 1];
      var start = last ? last.start + last.duration : 0;
      var look = LOOKS[state.clips.length % LOOKS.length];
      var clip = {
        id: uid("clip"),
        name: "New Shot " + (state.clips.length + 1),
        look: look.id,
        start: start,
        duration: 2.5,
        motion: null
      };
      state.clips.push(clip);
      state.selectedClipId = clip.id;
      persist();
      emit("clips");
      return clip;
    }

    function duplicateClip(clipId) {
      var source = getClip(clipId);
      if (!source) return null;
      pushHistory();
      var last = state.clips[state.clips.length - 1];
      var start = last ? last.start + last.duration : 0;
      var copy = {
        id: uid("clip"),
        name: source.name + " Copy",
        look: source.look,
        start: start,
        duration: source.duration,
        motion: source.motion ? clone(source.motion) : null
      };
      state.clips.push(copy);
      state.selectedClipId = copy.id;
      persist();
      emit("clips");
      return copy;
    }

    function deleteClip(clipId) {
      var id = clipId || state.selectedClipId;
      var index = state.clips.findIndex(function (clip) { return clip.id === id; });
      if (index === -1) return false;
      pushHistory();
      state.clips.splice(index, 1);
      /* Re-flow clips so the demo timeline stays contiguous. */
      var cursor = 0;
      state.clips.forEach(function (clip) {
        clip.start = cursor;
        cursor += clip.duration;
      });
      if (state.selectedClipId === id) {
        state.selectedClipId = state.clips.length ? state.clips[Math.min(index, state.clips.length - 1)].id : null;
      }
      persist();
      emit("clips");
      return true;
    }

    function setSequenceSettings(settings) {
      if (!settings) return;
      if (settings.fps != null && [24, 25, 30, 50, 60].indexOf(Number(settings.fps)) !== -1) {
        state.sequence.fps = Number(settings.fps);
      }
      if (settings.width != null) state.sequence.width = Math.max(320, Math.min(7680, Number(settings.width) || 1920));
      if (settings.height != null) state.sequence.height = Math.max(240, Math.min(4320, Number(settings.height) || 1080));
      persist();
      emit("sequence");
    }

    function setSetting(key, value) {
      state.settings[key] = value;
      persist();
      emit("settings");
    }

    function toggleFavorite(id) {
      var index = state.favorites.indexOf(id);
      if (index === -1) state.favorites.push(id);
      else state.favorites.splice(index, 1);
      persist();
      emit("favorites");
      return index === -1;
    }

    function addCustomPreset(raw) {
      var preset = hydrateCustom(raw);
      if (!preset) throw new Error("Could not read preset.");
      if (state.customPresets.some(function (p) { return p.id === preset.id; })) {
        preset.id = uid("custom");
      }
      state.customPresets.push(preset);
      persist();
      emit("custom");
      return preset;
    }

    function removeCustomPreset(id) {
      var index = state.customPresets.findIndex(function (preset) { return preset.id === id; });
      if (index === -1) return false;
      pushHistory();
      state.customPresets.splice(index, 1);
      state.clips.forEach(function (clip) {
        if (clip.motion && clip.motion.presetId === id) clip.motion = null;
      });
      if (state.selectedPresetId === id) state.selectedPresetId = "fade-in";
      state.favorites = state.favorites.filter(function (fav) { return fav !== id; });
      persist();
      emit("custom");
      return true;
    }

    function exportCurrentPreset() {
      var clip = getClip();
      var preset = getPresetById(state.selectedPresetId);
      if (!preset) throw new Error("No preset selected.");
      var clipDuration = clip ? clip.duration : 4;
      var motion = core.buildMotion(preset, state.selectedParams, clipDuration, state.sequence);
      var payload = {
        format: "noor-motion-preset",
        version: 1,
        name: preset.name,
        category: preset.category,
        duration: motion.duration,
        blurb: preset.blurb,
        tags: preset.tags,
        params: motion.params,
        sequence: { width: state.sequence.width, height: state.sequence.height, fps: state.sequence.fps },
        timeBase: "clip-relative seconds",
        tracks: core.normalizeTracks(motion.tracks),
        native: core.toNative(motion, state.sequence),
        exportedAt: new Date().toISOString(),
        generator: "Noor Motion Pro 1.0.0"
      };
      return { text: JSON.stringify(payload, null, 2), filename: "noor-" + preset.id + ".json" };
    }

    function importPreset(raw) {
      var preset = addCustomPreset(raw);
      selectPreset(preset.id);
      return preset;
    }

    function undo() {
      if (!history.length) return false;
      future.push(snapshot());
      restore(history.pop());
      persist();
      emit("undo");
      return true;
    }

    function redo() {
      if (!future.length) return false;
      history.push(snapshot());
      restore(future.pop());
      persist();
      emit("redo");
      return true;
    }

    function resetDemo() {
      pushHistory();
      var hadCustom = state.customPresets;
      state.clips = demoClips();
      state.selectedClipId = "clip-1";
      state.selectedPresetId = "fade-in";
      state.selectedParams = core.defaultParams(core.getPreset("fade-in"));
      state.favorites = ["whip-in", "ken-burns-in", "title-rise"];
      state.sequence = { name: "NOOR — Demo Sequence", fps: 30, width: 1920, height: 1080 };
      state.customPresets = hadCustom;
      persist();
      emit("reset");
      return true;
    }

    function getStats() {
      var applied = 0;
      var keyframes = 0;
      state.clips.forEach(function (clip) {
        if (!clip.motion) return;
        applied++;
        var preset = getPresetById(clip.motion.presetId);
        if (preset) {
          try {
            keyframes += core.countKeyframes(core.buildMotion(preset, clip.motion.params, clip.duration, state.sequence));
          } catch (error) { /* invalid persisted preset */ }
        }
      });
      return { applied: applied, keyframes: keyframes, clips: state.clips.length };
    }

    function getLook(id) {
      for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
      return LOOKS[0];
    }

    load();

    return {
      STORAGE_KEY: STORAGE_KEY,
      LOOKS: LOOKS,
      subscribe: function (listener) { listeners.push(listener); return function () { listeners = listeners.filter(function (l) { return l !== listener; }); }; },
      emit: emit,
      persist: persist,
      getState: function () { return state; },
      getClip: getClip,
      getClips: function () { return state.clips; },
      getSequenceDuration: getSequenceDuration,
      getLook: getLook,
      getPresetById: getPresetById,
      getAllPresets: getAllPresets,
      getHistoryCount: function () { return { undo: history.length, redo: future.length }; },
      selectPreset: selectPreset,
      selectClip: selectClip,
      setParam: setParam,
      setParams: setParams,
      resetParams: resetParams,
      applyToSelected: applyToSelected,
      applyToAll: applyToAll,
      applyToClip: applyToClip,
      removeMotion: removeMotion,
      removeAllMotion: removeAllMotion,
      addClip: addClip,
      duplicateClip: duplicateClip,
      deleteClip: deleteClip,
      setSequenceSettings: setSequenceSettings,
      setSetting: setSetting,
      toggleFavorite: toggleFavorite,
      addCustomPreset: addCustomPreset,
      removeCustomPreset: removeCustomPreset,
      exportCurrentPreset: exportCurrentPreset,
      importPreset: importPreset,
      undo: undo,
      redo: redo,
      resetDemo: resetDemo,
      getStats: getStats
    };
  }

  NOOR.createStore = createStore;
  NOOR.storeDefaults = {
    storageKey: STORAGE_KEY,
    demoClips: demoClips,
    initialState: initialState,
    sanitizeLoaded: sanitizeLoaded,
    hydrateCustom: hydrateCustom
  };
})(typeof window !== "undefined" ? window : this);
