/* Noor Motion Pro — host bridge.
 * Detects whether the panel is running inside Premiere Pro or a normal
 * browser. The browser host is a complete, independent simulation. The
 * Premiere host writes real Motion/Opacity keyframes through the UXP API.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  var VERSION = "2.4.0";

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function getTimestamp() {
    var d = new Date();
    function pad(value) { return String(value).padStart(2, "0"); }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "_" +
      pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
  }

  function browserStorage() {
    try {
      if (global.localStorage) {
        var probe = "__noor_probe__";
        global.localStorage.setItem(probe, "1");
        global.localStorage.removeItem(probe);
        return global.localStorage;
      }
    } catch (error) { /* file:// or privacy mode */ }
    var memory = {};
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null; },
      setItem: function (key, value) { memory[key] = String(value); },
      removeItem: function (key) { delete memory[key]; }
    };
  }

  function detectPremiere() {
    if (typeof require !== "function") return null;
    try {
      var ppro = require("premierepro");
      if (ppro && ppro.Project) return ppro;
    } catch (error) { /* Not the Premiere runtime. */ }
    return null;
  }

  function getUxp() {
    if (typeof require !== "function") return null;
    try { return require("uxp"); } catch (error) { return null; }
  }

  /* ------------------------------------------------------------------ *
   * Browser host — full preview without Adobe Premiere.
   * ------------------------------------------------------------------ */
  function createBrowserHost(store) {
    var state = {
      kind: "browser",
      label: "Browser Preview",
      connected: false,
      ready: true,
      reason: "No Adobe host detected",
      lastApply: null
    };

    function context() {
      var seq = store.getState().sequence;
      var clips = store.getClips();
      var selected = store.getClip();
      return {
        kind: "browser",
        label: "Browser Preview",
        projectName: store.getState().projectName,
        sequenceName: seq.name,
        fps: seq.fps,
        width: seq.width,
        height: seq.height,
        clipCount: clips.length,
        selectedCount: selected ? 1 : 0,
        selectedNames: selected ? [selected.name] : [],
        ready: true,
        previewOnly: true
      };
    }

    function capabilities() {
      return [
        { name: "Motion engine", ok: true, detail: "Browser simulation active" },
        { name: "Canvas preview", ok: true, detail: "Independent of Premiere" },
        { name: "Timeline playback", ok: true, detail: "Demo media + applied presets" },
        { name: "Local persistence", ok: !!(global.localStorage), detail: global.localStorage ? "localStorage available" : "Memory only" },
        { name: "PNG / WAV export", ok: !!(NOOR.studioExport), detail: "Real ZIP and WAV generation in the browser" },
        { name: "Premiere keyframes", ok: false, detail: "Open the panel in Premiere Pro to write native keyframes" },
        { name: "Preserve clip transform", ok: false, detail: "Reads and composes on the host clip in Premiere" },
        { name: "Native text clips", ok: false, detail: "UXP does not expose editable text-clip creation; titles export as image sequences" },
        { name: "Native transitions", ok: false, detail: "Paired motion simulation runs in preview" },
        { name: "Native effects", ok: false, detail: "Effect preview runs in the browser" },
        { name: "Motion blur", ok: false, detail: "Requires the Premiere host" },
        { name: "Time remapping", ok: false, detail: "Requires Premiere and an enabled Time Remapping component" },
        { name: "Audio volume/fade", ok: false, detail: "Requires the Premiere host" },
        { name: "UXP file dialogs", ok: false, detail: "Using browser downloads / file input" }
      ];
    }

    async function applyMotion(motion, options) {
      options = options || {};
      if (global.NOOR && global.NOOR.testFlags && global.NOOR.testFlags.failApply) {
        await delay(30);
        throw new Error("Simulated Premiere failure (test flag).");
      }
      var errors = core.validateMotion(motion, {
        width: options.width || 1920,
        height: options.height || 1080
      });
      if (errors.length) throw new Error("Motion validation failed: " + errors[0]);
      var native = core.toNative(motion, {
        width: options.width || 1920,
        height: options.height || 1080
      });
      await delay(140);
      var counts = {
        position: native.position.length,
        scale: native.scale.length,
        rotation: native.rotation.length,
        opacity: native.opacity.length
      };
      var total = counts.position + counts.scale + counts.rotation + counts.opacity;
      var report = {
        ok: true,
        simulated: true,
        clipsApplied: 1,
        keyframes: total,
        counts: counts,
        duration: motion.duration,
        preset: motion.name,
        details: [
          "Simulated native keyframe write (browser preview).",
          "Motion component → " + counts.position + " position, " + counts.scale + " scale, " + counts.rotation + " rotation keyframes.",
          "Opacity component → " + counts.opacity + " keyframes.",
          "Open the panel in Premiere Pro to apply to the real timeline."
        ],
        warnings: []
      };
      state.lastApply = report;
      return report;
    }

    async function exportText(filename, text) {
      var safeName = filename || ("noor-motion-" + getTimestamp() + ".json");
      try {
        var blob = new Blob([text], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = safeName;
        anchor.rel = "noopener";
        anchor.style.display = "none";
        document.body.appendChild(anchor);
        anchor.click();
        setTimeout(function () {
          try { URL.revokeObjectURL(url); } catch (error) { /* noop */ }
          if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
        }, 2000);
        return { ok: true, filename: safeName, method: "download" };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function openTextFile() {
      return { ok: false, error: "Use the browser file picker.", useInput: true };
    }

    async function copyText(text) {
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return { ok: true, method: "clipboard" };
        } catch (error) { /* fall through */ }
      }
      try {
        var textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "readonly");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        var copied = document.execCommand && document.execCommand("copy");
        document.body.removeChild(textarea);
        if (copied) return { ok: true, method: "execCommand" };
        return { ok: false, error: "Clipboard permission was denied." };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function testConnection() {
      await delay(220);
      return {
        ok: true,
        title: "Browser preview is fully operational",
        lines: [
          "Preview canvas, presets, timeline and export run without Premiere.",
          "Apply simulates a native keyframe write and validates every value.",
          "To write to a sequence, load this panel in Premiere Pro 26.2+."
        ]
      };
    }

    async function inspectSelection() {
      var selected = store.getClip();
      return {
        projectName: store.getState().projectName,
        sequenceName: store.getState().sequence.name,
        selectedCount: selected ? 1 : 0,
        clips: selected ? [{
          name: selected.name,
          type: "video",
          trackIndex: 0,
          start: selected.start,
          end: selected.start + selected.duration,
          duration: selected.duration,
          inPoint: 0,
          outPoint: selected.duration,
          speed: 1,
          reversed: false,
          components: ["Motion (simulated)", "Opacity (simulated)"],
          flags: { motion: true, opacity: true, volume: false, timeRemapping: false },
          params: [
            { component: "Motion", name: "Position", keyframes: 0 },
            { component: "Motion", name: "Scale", keyframes: 0 },
            { component: "Motion", name: "Rotation", keyframes: 0 },
            { component: "Opacity", name: "Opacity", keyframes: 0 }
          ],
          simulated: true
        }] : []
      };
    }

    async function applySpeedRamp() {
      return { ok: false, simulated: true, kind: "speed-ramp", verified: false, error: "Time Remapping requires the Premiere host. This browser preview does not simulate time remapping." };
    }

    async function applyMotionBlur() {
      return { ok: false, simulated: true, kind: "motion-blur", verified: false, error: "Native motion blur requires the Premiere host." };
    }

    async function applyAudioFade() {
      return { ok: false, simulated: true, kind: "audio-fade", verified: false, error: "Native audio volume/fades require the Premiere host." };
    }

    async function applyTransition(item, params, options) {
      options = options || {};
      if (!NOOR.studioData || !NOOR.studioData.getItem("transitions", item && item.id)) {
        throw new Error("Unknown transition preset.");
      }
      var pair = NOOR.studioData.buildTransitionMotions(item, params || {}, 5, 5);
      var keys = core.countKeyframes(pair.outgoing) + core.countKeyframes(pair.incoming);
      if (!keys) throw new Error("Transition generated no motion keyframes.");
      await delay(140);
      var report = {
        ok: true,
        simulated: true,
        kind: "transition",
        preset: item.name,
        keyframes: keys,
        duration: pair.duration,
        nativeTransition: null,
        motionFallback: true,
        details: [
          "Simulated paired motion transition (browser preview).",
          "Outgoing and incoming clips would receive editable Motion keyframes.",
          "Native transition match name is resolved only inside Premiere."
        ],
        warnings: ["Open the panel in Premiere to apply the transition to real clips."]
      };
      state.lastApply = report;
      return report;
    }

    async function applyNativeEffect(item, params) {
      if (!NOOR.studioData || !NOOR.studioData.getItem("effects", item && item.id)) {
        throw new Error("Unknown effect preset.");
      }
      await delay(140);
      var candidates = item.native && item.native.candidates ? item.native.candidates : [];
      var report = {
        ok: true,
        simulated: true,
        kind: "effect",
        preset: item.name,
        nativeEffect: candidates[0] || null,
        paramsSet: [],
        details: [
          "Simulated native effect insertion (browser preview).",
          candidates.length ? "Candidate Premiere effect: " + candidates.join(" / ") : "No native effect candidate; overlay export is the supported path."
        ],
        warnings: ["Open the panel in Premiere to insert the effect on the selected clip."]
      };
      state.lastApply = report;
      return report;
    }

    async function savePngSequence(payload) {
      if (!NOOR.studioExport) return { ok: false, error: "Export engine unavailable." };
      try {
        var folder = NOOR.studioExport.slug(payload.name || "noor-sequence");
        var bytes = NOOR.studioExport.framesToZip(payload.frames || [], folder);
        var filename = folder + ".zip";
        var result = NOOR.studioExport.download(filename, bytes, "application/zip");
        return {
          ok: result.ok,
          simulated: true,
          filename: filename,
          frames: (payload.frames || []).length,
          bytes: bytes.length,
          inserted: false,
          error: result.error,
          details: ["Downloaded a real ZIP containing " + (payload.frames || []).length + " image frames."]
        };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function saveAudio(payload) {
      if (!NOOR.studioExport) return { ok: false, error: "Export engine unavailable." };
      try {
        var bytes = payload.wavBytes;
        if (!bytes && payload.wavBase64) bytes = NOOR.studioExport.bytesFromBase64(payload.wavBase64);
        var result = NOOR.studioExport.download(payload.filename || "noor-sfx.wav", bytes, "audio/wav");
        return {
          ok: result.ok,
          simulated: true,
          filename: payload.filename || "noor-sfx.wav",
          bytes: bytes ? bytes.length : 0,
          inserted: false,
          error: result.error,
          details: ["Downloaded a real 48 kHz / 16-bit stereo WAV."]
        };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    return {
      get kind() { return state.kind; },
      get label() { return state.label; },
      get connected() { return state.connected; },
      get ready() { return state.ready; },
      state: state,
      init: async function () { return state; },
      getContext: async function () { return context(); },
      capabilities: capabilities,
      applyMotion: applyMotion,
      applyTransition: applyTransition,
      applyNativeEffect: applyNativeEffect,
      applyMotionBlur: applyMotionBlur,
      applySpeedRamp: applySpeedRamp,
      applyAudioFade: applyAudioFade,
      inspectSelection: inspectSelection,
      savePngSequence: savePngSequence,
      saveAudio: saveAudio,
      exportText: exportText,
      openTextFile: openTextFile,
      copyText: copyText,
      testConnection: testConnection,
      refresh: function () { return context(); },
      getLastApply: function () { return state.lastApply; }
    };
  }

  /* ------------------------------------------------------------------ *
   * Premiere Pro host — UXP API.
   * ------------------------------------------------------------------ */
  function createPremiereHost(ppro, store) {
    var uxp = getUxp();
    var state = {
      kind: "premiere",
      label: "Premiere Pro",
      connected: true,
      ready: false,
      reason: "",
      lastApply: null
    };
    var info = {
      projectName: null,
      sequenceName: null,
      fps: 30,
      width: 1920,
      height: 1080,
      clipCount: 0,
      selectedCount: 0,
      selectedNames: []
    };

    function interpolationMode() {
      try {
        if (ppro.Constants && ppro.Constants.InterpolationMode) {
          return ppro.Constants.InterpolationMode.BEZIER;
        }
        if (ppro.Keyframe && ppro.Keyframe.INTERPOLATION_MODE_BEZIER != null) {
          return ppro.Keyframe.INTERPOLATION_MODE_BEZIER;
        }
      } catch (error) { /* noop */ }
      return 0;
    }

    function linearInterpolationMode() {
      try {
        if (ppro.Constants && ppro.Constants.InterpolationMode) {
          return ppro.Constants.InterpolationMode.LINEAR;
        }
        if (ppro.Keyframe && ppro.Keyframe.INTERPOLATION_MODE_LINEAR != null) {
          return ppro.Keyframe.INTERPOLATION_MODE_LINEAR;
        }
      } catch (error) { /* noop */ }
      return 0;
    }

    function tick(seconds) {
      return ppro.TickTime.createWithSeconds(seconds);
    }

    async function getActiveSequence() {
      var project = await ppro.Project.getActiveProject();
      if (!project) throw new Error("No Premiere project is open. Open a project and a sequence first.");
      var sequence = await project.getActiveSequence();
      if (!sequence) throw new Error("No active sequence. Open a sequence in the Timeline panel.");
      return { project: project, sequence: sequence };
    }

    async function resolveSelectedClips(sequence) {
      var selection = await sequence.getSelection();
      var items = await selection.getTrackItems();
      items = items.filter(function (item) {
        return item && typeof item.getComponentChain === "function";
      });
      if (items.length) return { clips: items, source: "selection" };

      /* Fallback: topmost clip under the playhead. */
      var playhead = await sequence.getPlayerPosition();
      var trackCount = await sequence.getVideoTrackCount();
      for (var t = trackCount - 1; t >= 0; t--) {
        var track = await sequence.getVideoTrack(t);
        var trackItems = track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false);
        for (var i = 0; i < trackItems.length; i++) {
          var item = trackItems[i];
          if (!item || typeof item.getComponentChain !== "function") continue;
          var start = await item.getStartTime();
          var end = await item.getEndTime();
          if (playhead.seconds >= start.seconds && playhead.seconds < end.seconds) {
            return { clips: [item], source: "playhead (V" + (t + 1) + ")" };
          }
        }
      }
      return { clips: [], source: "none" };
    }

    async function getContext() {
      var ctx = {
        kind: "premiere",
        label: "Premiere Pro",
        projectName: null,
        sequenceName: null,
        fps: 30,
        width: 1920,
        height: 1080,
        clipCount: 0,
        selectedCount: 0,
        selectedNames: [],
        ready: false,
        previewOnly: false
      };
      try {
        var project = await ppro.Project.getActiveProject();
        if (project) {
          ctx.projectName = project.name || "Premiere Project";
          var sequence = await project.getActiveSequence();
          if (sequence) {
            ctx.sequenceName = sequence.name || "Sequence";
            ctx.ready = true;
            state.ready = true;
            try {
              var settings = await sequence.getSettings();
              var rect = await settings.getVideoFrameRect();
              var frameRate = settings.getVideoFrameRate();
              if (rect) { ctx.width = rect.width; ctx.height = rect.height; }
              if (frameRate) ctx.fps = frameRate.value;
            } catch (error) {
              var seqSettings = await sequence.getFrameSize();
              if (seqSettings) { ctx.width = seqSettings.width; ctx.height = seqSettings.height; }
            }
            try {
              var selection = await sequence.getSelection();
              var selected = await selection.getTrackItems();
              selected = selected.filter(function (item) { return item && item.getComponentChain; });
              ctx.selectedCount = selected.length;
              for (var i = 0; i < selected.length; i++) {
                ctx.selectedNames.push(await selected[i].getName());
              }
            } catch (error) { /* selection may be empty */ }
            try {
              var trackCount = await sequence.getVideoTrackCount();
              for (var t = 0; t < trackCount; t++) {
                var track = await sequence.getVideoTrack(t);
                ctx.clipCount += track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false).length;
              }
            } catch (error) { /* noop */ }
          } else {
            state.ready = false;
            state.reason = "No active sequence";
          }
        } else {
          state.ready = false;
          state.reason = "No open project";
        }
      } catch (error) {
        state.ready = false;
        state.reason = error.message;
      }
      info = ctx;
      return ctx;
    }

    function capabilities() {
      return [
        { name: "Premiere UXP module", ok: !!ppro, detail: "premierepro loaded" },
        { name: "Active project", ok: !!info.projectName, detail: info.projectName || "No project open" },
        { name: "Active sequence", ok: !!info.sequenceName, detail: info.sequenceName || "No active sequence" },
        { name: "Clip selection", ok: info.selectedCount > 0, detail: info.selectedCount + " selected clip(s)" },
        { name: "Keyframe actions", ok: !!(ppro.Project && ppro.TickTime && ppro.Constants), detail: "Motion + Opacity keyframe write path" },
        { name: "Preserve clip transform", ok: true, detail: "Reads Position/Scale/Rotation/Anchor/Opacity and composes relative motion" },
        { name: "Native text clips", ok: false, detail: "UXP cannot create editable text clips; typography exports as a PNG sequence" },
        { name: "Native transitions", ok: !!(ppro.TransitionFactory), detail: ppro.TransitionFactory ? "TransitionFactory available" : "Motion transition fallback" },
        { name: "Native effects", ok: !!(ppro.VideoFilterFactory), detail: ppro.VideoFilterFactory ? "VideoFilterFactory available" : "Overlay export only" },
        { name: "Motion blur", ok: !!(ppro.VideoFilterFactory), detail: ppro.VideoFilterFactory ? "Directional blur effect insertion" : "Unavailable" },
        { name: "Time remapping", ok: false, detail: "Read/write requires a clip with Time Remapping enabled; UXP cannot enable it" },
        { name: "Audio volume/fade", ok: !!(ppro.AudioFilterFactory || ppro.AudioTrack), detail: "Audio component keyframes where the Volume component is exposed" },
        { name: "Timeline insertion", ok: !!(ppro.SequenceEditor), detail: ppro.SequenceEditor ? "SequenceEditor overwrite action" : "Bin import only" },
        { name: "UXP file dialogs", ok: !!(uxp && uxp.storage), detail: uxp ? "uxp.storage available" : "Unavailable" }
      ];
    }

    function findComponent(components) {
      var motion = null;
      var opacity = null;
      for (var i = 0; i < components.length; i++) {
        var component = components[i];
        var match = (component.matchName || "").toLowerCase();
        var display = (component.displayName || "").toLowerCase();
        if (!motion && (match === "adbe motion" || match.indexOf("motion") !== -1 || display === "motion" || display.indexOf("motion") !== -1)) {
          motion = component.component;
        }
        if (!opacity && (match === "adbe opacity" || match.indexOf("opacity") !== -1 || display.indexOf("opacity") !== -1)) {
          opacity = component.component;
        }
      }
      return { motion: motion, opacity: opacity };
    }

    async function describeComponent(component) {
      var displayName = "";
      var matchName = "";
      try { displayName = await component.getDisplayName(); } catch (error) { /* noop */ }
      try { matchName = await component.getMatchName(); } catch (error) { /* noop */ }
      return { component: component, displayName: displayName, matchName: matchName };
    }

    async function findParams(component, wanted) {
      var found = {};
      var available = [];
      if (!component) return { found: found, available: available };
      var count = component.getParamCount();
      for (var i = 0; i < count; i++) {
        var param;
        try { param = component.getParam(i); } catch (error) { continue; }
        if (!param) continue;
        var name = "";
        try { name = param.displayName || ""; } catch (error) { name = ""; }
        available.push(name || ("Param " + i));
        var lower = name.toLowerCase();
        for (var w = 0; w < wanted.length; w++) {
          var key = wanted[w];
          if (found[key]) continue;
          if (lower === key.toLowerCase() || lower.indexOf(key.toLowerCase()) === 0) {
            found[key] = param;
          }
        }
      }
      return { found: found, available: available };
    }

    /* ------------------------------------------------------------------ *
     * Read host/clip properties
     * ------------------------------------------------------------------ */
    function findTimeRemapComponent(components) {
      for (var i = 0; i < components.length; i++) {
        var match = String(components[i].matchName || "").toLowerCase();
        var display = String(components[i].displayName || "").toLowerCase();
        if (match.indexOf("time remap") !== -1 || match.indexOf("timewarp") !== -1 || match.indexOf("time warp") !== -1 ||
            display.indexOf("time remap") !== -1 || display.indexOf("timewarp") !== -1) {
          return components[i];
        }
      }
      return null;
    }

    function findVolumeComponent(components) {
      for (var i = 0; i < components.length; i++) {
        var match = String(components[i].matchName || "").toLowerCase();
        var display = String(components[i].displayName || "").toLowerCase();
        if (display.indexOf("panner") !== -1 || display.indexOf("balance") !== -1) continue;
        if (match.indexOf("volume") !== -1 || display.indexOf("volume") !== -1 || display === "level") return components[i];
      }
      return null;
    }

    async function inspectClip(clip) {
      var name = await clip.getName();
      var start = await clip.getStartTime();
      var end = await clip.getEndTime();
      var duration = await clip.getDuration();
      var inPoint = null, outPoint = null, speed = 1, reversed = false, trackIndex = null;
      try { inPoint = (await clip.getInPoint()).seconds; } catch (error) { /* optional */ }
      try { outPoint = (await clip.getOutPoint()).seconds; } catch (error) { /* optional */ }
      try {
        var rawSpeed = Number(await clip.getSpeed());
        if (isFinite(rawSpeed) && rawSpeed > 0) speed = rawSpeed > 10 ? rawSpeed / 100 : rawSpeed;
      } catch (error) { /* optional */ }
      try { reversed = !!(await clip.isSpeedReversed()); } catch (error) { /* optional */ }
      try { trackIndex = await clip.getTrackIndex(); } catch (error) { /* optional */ }
      var chain = await clip.getComponentChain();
      var components = [];
      for (var i = 0; i < chain.getComponentCount(); i++) {
        components.push(await describeComponent(chain.getComponentAtIndex(i)));
      }
      var flags = { motion: false, opacity: false, volume: false, timeRemapping: false };
      var params = [];
      for (var c = 0; c < components.length; c++) {
        var display = String(components[c].displayName || "").toLowerCase();
        var match = String(components[c].matchName || "").toLowerCase();
        if (display.indexOf("motion") !== -1 || match.indexOf("motion") !== -1) flags.motion = true;
        if (display.indexOf("opacity") !== -1 || match.indexOf("opacity") !== -1) flags.opacity = true;
        if (display.indexOf("volume") !== -1 || match.indexOf("volume") !== -1) flags.volume = true;
        if (display.indexOf("time remap") !== -1 || match.indexOf("time remap") !== -1 || display.indexOf("timewarp") !== -1 || match.indexOf("timewarp") !== -1) flags.timeRemapping = true;
        var component = components[c].component;
        var count = component.getParamCount ? component.getParamCount() : 0;
        for (var p = 0; p < count; p++) {
          try {
            var param = component.getParam(p);
            var keyframes = null;
            try { keyframes = param.getKeyframeListAsTickTimes().length; } catch (error) { keyframes = null; }
            params.push({
              component: components[c].displayName || components[c].matchName || "?",
              name: param.displayName || ("Param " + p),
              keyframes: keyframes
            });
          } catch (error) { /* skip unreadable param */ }
        }
      }
      var type = flags.volume && !flags.motion ? "audio" : "video";
      return {
        name: name,
        type: type,
        trackIndex: trackIndex,
        start: start.seconds,
        end: end.seconds,
        duration: duration.seconds,
        inPoint: inPoint,
        outPoint: outPoint,
        speed: speed,
        reversed: reversed,
        components: components.map(function (c) { return c.displayName || c.matchName || "?"; }),
        flags: flags,
        params: params
      };
    }

    async function inspectSelection() {
      var active = await getActiveSequence();
      var selection = await active.sequence.getSelection();
      var items = await selection.getTrackItems();
      var clips = [];
      for (var i = 0; i < items.length; i++) {
        if (!items[i] || typeof items[i].getComponentChain !== "function") continue;
        try { clips.push(await inspectClip(items[i])); } catch (error) {
          clips.push({ name: "Unreadable clip", error: error.message });
        }
      }
      return {
        projectName: active.project.name || "Premiere Project",
        sequenceName: active.sequence.name || "Sequence",
        selectedCount: clips.length,
        clips: clips
      };
    }

    async function resolveSelectedAudioClips(sequence) {
      var selection = await sequence.getSelection();
      var items = await selection.getTrackItems();
      var audio = [];
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (!item || typeof item.getComponentChain !== "function") continue;
        try {
          var chain = await item.getComponentChain();
          var comps = [];
          for (var c = 0; c < chain.getComponentCount(); c++) comps.push(await describeComponent(chain.getComponentAtIndex(c)));
          var hasVolume = comps.some(function (comp) {
            return /volume|level/i.test(comp.displayName || "") || /volume/i.test(comp.matchName || "");
          });
          var hasMotion = comps.some(function (comp) {
            return /motion|opacity/i.test(comp.displayName || "") || /motion|opacity/i.test(comp.matchName || "");
          });
          if (hasVolume && !hasMotion) audio.push(item);
        } catch (error) { /* skip unreadable */ }
      }
      if (audio.length) return { clips: audio, source: "selection" };

      var playhead = await sequence.getPlayerPosition();
      var trackCount = await sequence.getAudioTrackCount();
      for (var t = 0; t < trackCount; t++) {
        var track = await sequence.getAudioTrack(t);
        var trackItems = track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false);
        for (var k = 0; k < trackItems.length; k++) {
          var start = await trackItems[k].getStartTime();
          var end = await trackItems[k].getEndTime();
          if (playhead.seconds >= start.seconds && playhead.seconds < end.seconds) {
            return { clips: [trackItems[k]], source: "playhead (A" + (t + 1) + ")" };
          }
        }
      }
      return { clips: [], source: "none" };
    }

    function verifyPlanSet(clipPlans) {
      var total = 0, found = 0, lines = [];
      for (var vc = 0; vc < clipPlans.length; vc++) {
        var verifyClip = clipPlans[vc];
        for (var vp = 0; vp < verifyClip.plans.length; vp++) {
          var verifyPlan = verifyClip.plans[vp];
          try {
            var storedTimes = verifyPlan.param.getKeyframeListAsTickTimes();
            var expected = verifyPlan.points.map(function (point) { return point.mediaSeconds; });
            var foundCount = 0;
            expected.forEach(function (seconds) {
              var hit = Array.prototype.some.call(storedTimes, function (stored) {
                return Math.abs(stored.seconds - seconds) < 0.05;
              });
              if (hit) foundCount++;
            });
            total += expected.length;
            found += foundCount;
            lines.push(verifyPlan.label + ": " + foundCount + "/" + expected.length + " keys verified");
          } catch (error) {
            total += verifyPlan.points.length;
            lines.push(verifyPlan.label + ": readback unavailable");
          }
        }
      }
      return { verified: total > 0 && found === total, total: total, found: found, lines: lines };
    }

    /* ------------------------------------------------------------------ *
     * Existing property readback (preserve user adjustments)
     * ------------------------------------------------------------------ */
    function unwrapParamValue(raw) {
      if (raw == null) return raw;
      if (typeof raw === "object" && !Array.isArray(raw) &&
          Object.prototype.hasOwnProperty.call(raw, "value")) {
        return raw.value;
      }
      return raw;
    }

    function pointValue(raw, fallback) {
      var value = unwrapParamValue(raw);
      if (Array.isArray(value) && value.length >= 2) {
        var ax = Number(value[0]);
        var ay = Number(value[1]);
        if (isFinite(ax) && isFinite(ay)) return { x: ax, y: ay };
      }
      if (value && typeof value === "object" && isFinite(Number(value.x)) && isFinite(Number(value.y))) {
        return { x: Number(value.x), y: Number(value.y) };
      }
      return fallback;
    }

    function scalarValue(raw, fallback) {
      var value = unwrapParamValue(raw);
      if (value && typeof value === "object") {
        if (typeof value.value === "number") value = value.value;
        else if (typeof value.x === "number") value = value.x;
      }
      var number = Number(value);
      return isFinite(number) ? number : fallback;
    }

    async function readParamRaw(param, at) {
      if (!param) return null;
      try {
        var current = await param.getValueAtTime(at);
        if (current != null) return current;
      } catch (error) { /* fall through to start value */ }
      try {
        var start = await param.getStartValue();
        if (start != null) return start;
      } catch (error) { /* unreadable */ }
      return null;
    }

    async function readBaseMotion(motionParams, opacityParams, timing, width, height, warnings, clipName) {
      var base = core.neutralBase(width, height);
      base.read = { position: false, scale: false, rotation: false, opacity: false, anchor: false };
      var at = tick(mediaSecondsForTransition(0, timing));

      var rawPosition = await readParamRaw(motionParams && motionParams.found.Position, at);
      if (rawPosition != null) {
        base.position = pointValue(rawPosition, base.position);
        base.read.position = true;
      } else {
        warnings.push("Could not read existing Position on \"" + clipName + "\"; composed from frame centre.");
      }

      var rawScale = await readParamRaw(motionParams && motionParams.found.Scale, at);
      if (rawScale != null) {
        var scale = scalarValue(rawScale, base.scale);
        if (isFinite(scale) && scale > 0) { base.scale = scale; base.read.scale = true; }
      } else {
        warnings.push("Could not read existing Scale on \"" + clipName + "\"; composed from 100%.");
      }

      var rawRotation = await readParamRaw(motionParams && motionParams.found.Rotation, at);
      if (rawRotation != null) {
        base.rotation = scalarValue(rawRotation, base.rotation);
        base.read.rotation = true;
      } else {
        warnings.push("Could not read existing Rotation on \"" + clipName + "\"; composed from 0°.");
      }

      if (motionParams && motionParams.found["Anchor Point"]) {
        var rawAnchor = await readParamRaw(motionParams.found["Anchor Point"], at);
        if (rawAnchor != null) {
          base.anchor = pointValue(rawAnchor, base.anchor);
          base.read.anchor = true;
        }
      }

      var opacityParam = opacityParams && opacityParams.found.Opacity;
      if (opacityParam) {
        var rawOpacity = await readParamRaw(opacityParam, at);
        if (rawOpacity != null) {
          base.opacity = core.clamp(scalarValue(rawOpacity, base.opacity), 0, 100);
          base.read.opacity = true;
        } else {
          warnings.push("Could not read existing Opacity on \"" + clipName + "\"; composed from 100%.");
        }
      } else {
        base.opacity = 100;
      }

      base.preserved = base.read.position && base.read.scale && base.read.rotation && base.read.opacity;
      return base;
    }

    function describeBase(base) {
      return "existing pose preserved: position " +
        Math.round(base.position.x) + "," + Math.round(base.position.y) +
        " · scale " + Math.round(base.scale) + "%" +
        " · rotation " + Math.round(base.rotation) + "°" +
        " · opacity " + Math.round(base.opacity) + "%" +
        (base.read.anchor ? " · anchor " + Math.round(base.anchor.x) + "," + Math.round(base.anchor.y) : "");
    }

    async function applyMotion(motion, options) {
      options = options || {};
      var errors = core.validateMotion(motion, { width: info.width, height: info.height });
      if (errors.length) throw new Error("Motion validation failed: " + errors[0]);

      var active = await getActiveSequence();
      var project = active.project;
      var sequence = active.sequence;
      var resolved = await resolveSelectedClips(sequence);
      if (!resolved.clips.length) {
        throw new Error("No clip selected. Select a video clip in the Premiere timeline, or park the playhead over one.");
      }

      var warnings = [];
      var details = [];
      var verification = [];
      var totalKeyframes = 0;
      var mode = interpolationMode();
      var linearMode = (ppro.Constants && ppro.Constants.InterpolationMode)
        ? ppro.Constants.InterpolationMode.LINEAR
        : mode;
      var settings = null;
      try { settings = await sequence.getSettings(); } catch (error) { /* noop */ }
      var width = info.width;
      var height = info.height;
      if (settings && settings.getVideoFrameRect) {
        try {
          var rect = await settings.getVideoFrameRect();
          if (rect) { width = rect.width; height = rect.height; }
        } catch (error) { /* noop */ }
      }

      var markers = null;
      if (options.addMarker) {
        try {
          markers = await ppro.Markers.getMarkers(sequence);
        } catch (error) {
          warnings.push("Markers unavailable: " + error.message);
        }
      }
      var markerType = (ppro.Marker && ppro.Marker.MARKER_TYPE_COMMENT) || "Comment";

      /* Premiere stores component keyframe positions in source/media time,
       * measured from the clip's in-point. Convert every clip-relative pose
       * accordingly, including speed changes and reversed clips.
       */
      function normalizeSpeed(raw) {
        var value = Number(raw);
        if (!isFinite(value) || value <= 0) return 1;
        if (value > 10) value = value / 100;
        return value;
      }

      function mediaTimeFor(offset, timing) {
        var dt = Math.max(0, offset) * timing.speed;
        var media = timing.reversed ? timing.outPoint - dt : timing.inPoint + dt;
        /* outPoint is exclusive; keep the last key on the final visible frame. */
        var lastVisible = timing.outPoint - (1 / (timing.fps || 30));
        if (lastVisible < timing.inPoint) lastVisible = timing.inPoint;
        return Math.max(timing.inPoint, Math.min(media, lastVisible));
      }

      var clipPlans = [];
      var allPreserved = true;
      for (var c = 0; c < resolved.clips.length; c++) {
        var clip = resolved.clips[c];
        var clipName = await clip.getName();
        var clipStart = await clip.getStartTime();
        var clipDuration = (await clip.getDuration()).seconds;
        var timing = {
          inPoint: 0,
          outPoint: clipDuration,
          speed: 1,
          reversed: false,
          fps: info.fps || 30
        };
        try { timing.inPoint = (await clip.getInPoint()).seconds; } catch (error) { /* use 0 */ }
        try { timing.outPoint = (await clip.getOutPoint()).seconds; } catch (error) { timing.outPoint = timing.inPoint + clipDuration; }
        try { timing.speed = normalizeSpeed(await clip.getSpeed()); } catch (error) { /* 1x */ }
        try { timing.reversed = !!(await clip.isSpeedReversed()); } catch (error) { /* forward */ }

        var clipFps = info.fps || 30;
        var chain = await clip.getComponentChain();
        var componentCount = chain.getComponentCount();
        var components = [];
        for (var i = 0; i < componentCount; i++) {
          var component = chain.getComponentAtIndex(i);
          components.push(await describeComponent(component));
        }
        var found = findComponent(components);
        if (!found.motion) {
          throw new Error("No Motion component found on \"" + clipName + "\". Available components: " +
            components.map(function (item) { return item.displayName || item.matchName || "?"; }).join(", "));
        }

        var plans = [];
        var motionParams = await findParams(found.motion, ["Position", "Scale", "Rotation", "Anchor Point"]);
        if (!motionParams.found.Position || !motionParams.found.Scale || !motionParams.found.Rotation) {
          warnings.push("Motion params on \"" + clipName + "\": found " +
            Object.keys(motionParams.found).join(", ") + "; available " + motionParams.available.join(", "));
        }
        var opacityParams = await findParams(found.opacity, ["Opacity", "Blend Mode"]);

        /* Read the clip's current pose once, then compose the preset on top. */
        var base = await readBaseMotion(motionParams, opacityParams, timing, width, height, warnings, clipName);
        allPreserved = allPreserved && base.preserved;
        var native = core.toNative(motion, { width: width, height: height, fps: clipFps, base: base });
        details.push("“" + clipName + "” — " + describeBase(base));

        async function planParam(param, list, label, valueFactory) {
          if (!param) {
            if (list.length) warnings.push(label + " parameter not found on \"" + clipName + "\"; skipped.");
            return;
          }
          if (!list.length) return;
          var supported = true;
          try { supported = await param.areKeyframesSupported(); } catch (error) { supported = true; }
          if (!supported) {
            warnings.push(label + " does not support keyframes on \"" + clipName + "\"; skipped.");
            return;
          }
          var points = list.map(function (kf) {
            var mediaSeconds = mediaTimeFor(kf.time, timing);
            var pointMode = kf.easing === "linear" ? linearMode : mode;
            return {
              tick: tick(mediaSeconds),
              mediaSeconds: mediaSeconds,
              clipTime: kf.time,
              value: valueFactory(kf),
              mode: pointMode
            };
          });
          plans.push({ param: param, label: label, points: points });
        }

        await planParam(motionParams.found.Position, native.position, "Position", function (kf) {
          return new ppro.PointF(kf.x, kf.y);
        });
        await planParam(motionParams.found.Scale, native.scale, "Scale", function (kf) { return kf.value; });
        await planParam(motionParams.found.Rotation, native.rotation, "Rotation", function (kf) { return kf.value; });

        if (!found.opacity) {
          if (native.opacity.length) warnings.push("No Opacity component on \"" + clipName + "\"; opacity animation was skipped.");
        } else if (!opacityParams.found.Opacity) {
          if (native.opacity.length) warnings.push("Opacity parameter not found on \"" + clipName + "\"; available " + opacityParams.available.join(", "));
        } else {
          await planParam(opacityParams.found.Opacity, native.opacity, "Opacity", function (kf) { return kf.value; });
        }

        if (!plans.length) {
          warnings.push("No writable animation parameters were found on \"" + clipName + "\".");
          continue;
        }

        clipPlans.push({
          clip: clip,
          clipName: clipName,
          clipStart: clipStart,
          clipDuration: clipDuration,
          timing: timing,
          base: base,
          plans: plans
        });
      }

      if (!clipPlans.length) throw new Error("No keyframe parameters could be written. " + warnings.join(" "));

      var actions = [];
      var executed = false;
      var actionCount = 0;

      function buildAndExecute() {
        clipPlans.forEach(function (clipPlan) {
          clipPlan.plans.forEach(function (plan) {
            try {
              actions.push(plan.param.createSetTimeVaryingAction(true));
            } catch (error) {
              warnings.push(plan.label + ": could not enable time-varying value on \"" + clipPlan.clipName + "\".");
            }
            plan.points.forEach(function (point) {
              try {
                var keyframe = plan.param.createKeyframe(point.value);
                keyframe.position = point.tick;
                actions.push(plan.param.createAddKeyframeAction(keyframe));
                actionCount++;
                if (plan.param.createSetInterpolationAtKeyframeAction) {
                  try {
                    actions.push(plan.param.createSetInterpolationAtKeyframeAction(point.tick, point.mode, false));
                  } catch (error) { /* interpolation is best-effort */ }
                }
              } catch (error) {
                warnings.push(plan.label + " keyframe at " + point.clipTime.toFixed(2) + "s on \"" +
                  clipPlan.clipName + "\" failed: " + error.message);
              }
            });
          });

          if (markers) {
            try {
              actions.push(markers.createAddMarkerAction(
                "Noor — " + motion.name,
                markerType,
                clipPlan.clipStart,
                tick(Math.max(0.1, motion.duration)),
                "Noor Motion Pro preset applied (" + motion.params.duration.toFixed(2) + "s)."
              ));
            } catch (error) {
              warnings.push("Marker could not be added on \"" + clipPlan.clipName + "\": " + error.message);
            }
          }
        });

        if (!actionCount) return;
        executed = project.executeTransaction(function (compoundAction) {
          actions.forEach(function (action) {
            try { compoundAction.addAction(action); } catch (error) {
              warnings.push("Premiere rejected an action: " + error.message);
            }
          });
        }, "Noor Motion Pro — " + motion.name);
      }

      try {
        if (typeof project.lockedAccess === "function") {
          project.lockedAccess(buildAndExecute);
        } else {
          buildAndExecute();
        }
      } catch (error) {
        throw new Error("Premiere transaction failed: " + error.message);
      }

      if (!actionCount) throw new Error("No keyframe actions could be created. " + warnings.join(" "));
      if (!executed) throw new Error("Premiere rejected the keyframe transaction.");

      totalKeyframes = actionCount;
      clipPlans.forEach(function (clipPlan) {
        var count = clipPlan.plans.reduce(function (sum, plan) { return sum + plan.points.length; }, 0);
        var speedLabel = Math.round(clipPlan.timing.speed * 100) + "%" +
          (clipPlan.timing.reversed ? " reversed" : "");
        details.push(clipPlan.clipName + ": " + count + " keyframes · media " +
          clipPlan.timing.inPoint.toFixed(2) + "s–" + clipPlan.timing.outPoint.toFixed(2) + "s · " + speedLabel);
      });

      /* Read back stored keyframe times. */
      var verifyResult = verifyPlanSet(clipPlans);
      verification = verifyResult.lines;
      if (!verifyResult.verified) {
        warnings.push("Keyframe readback did not match every expected time. Check the clip's speed, in-point and available parameters.");
      }

      var report = {
        ok: true,
        simulated: false,
        verified: verifyResult.verified,
        clipsApplied: clipPlans.length,
        keyframes: totalKeyframes,
        duration: motion.duration,
        preset: motion.name,
        source: resolved.source,
        timing: "media time from clip in-point",
        preserved: allPreserved,
        preservedBases: clipPlans.map(function (plan) {
          return {
            clip: plan.clipName,
            position: plan.base.position,
            scale: plan.base.scale,
            rotation: plan.base.rotation,
            opacity: plan.base.opacity,
            anchor: plan.base.anchor,
            read: plan.base.read
          };
        }),
        details: details,
        verification: verification,
        warnings: warnings
      };
      state.lastApply = report;
      return report;
    }

    async function exportText(filename, text) {
      if (!uxp || !uxp.storage || !uxp.storage.localFileSystem) {
        return { ok: false, error: "UXP local file system is unavailable." };
      }
      try {
        var ufs = uxp.storage.localFileSystem;
        var file = await ufs.getFileForSaving(filename || "noor-preset.json", { types: ["json"] });
        if (!file) return { ok: false, cancelled: true };
        await file.write(text, { format: ufs.formats.utf8 });
        return { ok: true, path: file.nativePath || file.name, method: "uxp" };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function openTextFile() {
      if (!uxp || !uxp.storage || !uxp.storage.localFileSystem) {
        return { ok: false, error: "UXP local file system is unavailable." };
      }
      try {
        var ufs = uxp.storage.localFileSystem;
        var file = await ufs.getFileForOpening({ types: ["json"], allowMultiple: false });
        if (!file) return { ok: false, cancelled: true };
        var text = await file.read({ format: ufs.formats.utf8 });
        return { ok: true, text: text, path: file.nativePath || file.name };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function copyText(text) {
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return { ok: true, method: "clipboard" };
        } catch (error) { /* fall through */ }
      }
      try {
        var textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        var copied = document.execCommand && document.execCommand("copy");
        document.body.removeChild(textarea);
        return copied ? { ok: true, method: "execCommand" } : { ok: false, error: "Clipboard unavailable." };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function testConnection() {
      var ctx = await getContext();
      return {
        ok: !!ctx.ready,
        title: ctx.ready ? "Premiere Pro is connected" : "Premiere Pro is connected, but not ready",
        lines: [
          "Project: " + (ctx.projectName || "none"),
          "Sequence: " + (ctx.sequenceName || "none"),
          "Format: " + ctx.width + "×" + ctx.height + " @ " + Number(ctx.fps).toFixed(2) + " fps",
          "Selected clips: " + ctx.selectedCount,
          ctx.ready ? "Native Motion + Opacity keyframe writing is available." : "Open a project and sequence, then select a clip."
        ]
      };
    }

    /* ------------------------------------------------------------------ *
     * Studio native integration
     * ------------------------------------------------------------------ */
    var transitionNameCache = null;
    var effectNameCache = null;

    async function availableTransitionNames() {
      if (transitionNameCache) return transitionNameCache;
      if (!ppro.TransitionFactory || !ppro.TransitionFactory.getVideoTransitionMatchNames) return [];
      try { transitionNameCache = await ppro.TransitionFactory.getVideoTransitionMatchNames(); } catch (error) { transitionNameCache = []; }
      return transitionNameCache;
    }
    async function availableEffectNames() {
      if (effectNameCache) return effectNameCache;
      if (!ppro.VideoFilterFactory || !ppro.VideoFilterFactory.getMatchNames) return [];
      try { effectNameCache = await ppro.VideoFilterFactory.getMatchNames(); } catch (error) { effectNameCache = []; }
      return effectNameCache;
    }
    function matchNameFrom(candidates, names) {
      if (!candidates) return null;
      for (var c = 0; c < candidates.length; c++) {
        var wanted = String(candidates[c]).toLowerCase();
        for (var n = 0; n < names.length; n++) {
          var actual = String(names[n]);
          if (actual.toLowerCase() === wanted || actual.toLowerCase().indexOf(wanted) !== -1) return actual;
        }
      }
      return null;
    }
    function mediaSecondsForTransition(offset, timing) {
      var dt = Math.max(0, offset) * timing.speed;
      var media = timing.reversed ? timing.outPoint - dt : timing.inPoint + dt;
      var last = timing.outPoint - 1 / (timing.fps || 30);
      if (last < timing.inPoint) last = timing.inPoint;
      return Math.max(timing.inPoint, Math.min(media, last));
    }
    async function collectMotionPlan(clip, motion, width, height, fps, warnings) {
      var clipName = await clip.getName();
      var clipStart = await clip.getStartTime();
      var clipDuration = (await clip.getDuration()).seconds;
      var timing = { inPoint: 0, outPoint: clipDuration, speed: 1, reversed: false, fps: fps || 30 };
      try { timing.inPoint = (await clip.getInPoint()).seconds; } catch (error) { /* 0 */ }
      try { timing.outPoint = (await clip.getOutPoint()).seconds; } catch (error) { timing.outPoint = timing.inPoint + clipDuration; }
      try {
        var rawSpeed = Number(await clip.getSpeed());
        if (isFinite(rawSpeed) && rawSpeed > 0) timing.speed = rawSpeed > 10 ? rawSpeed / 100 : rawSpeed;
      } catch (error) { /* 1x */ }
      try { timing.reversed = !!(await clip.isSpeedReversed()); } catch (error) { /* forward */ }

      var chain = await clip.getComponentChain();
      var components = [];
      for (var ci = 0; ci < chain.getComponentCount(); ci++) components.push(await describeComponent(chain.getComponentAtIndex(ci)));
      var found = findComponent(components);
      if (!found.motion) {
        throw new Error("No Motion component found on \"" + clipName + "\". Available: " +
          components.map(function (c) { return c.displayName || c.matchName || "?"; }).join(", "));
      }
      var plans = [];
      var motionParams = await findParams(found.motion, ["Position", "Scale", "Rotation", "Anchor Point"]);
      var opacityParams = await findParams(found.opacity, ["Opacity", "Blend Mode"]);

      /* Compose transition motion on top of the clip's own transform. */
      var base = await readBaseMotion(motionParams, opacityParams, timing, width, height, warnings, clipName);
      var native = core.toNative(motion, { width: width, height: height, fps: fps, base: base });

      async function plan(param, list, label, factory) {
        if (!param || !list.length) return;
        var supported = true;
        try { supported = await param.areKeyframesSupported(); } catch (error) { supported = true; }
        if (!supported) { warnings.push(label + " keyframes unsupported on \"" + clipName + "\"."); return; }
        var points = list.map(function (kf) {
          var mediaSeconds = mediaSecondsForTransition(kf.time, timing);
          return {
            tick: tick(mediaSeconds),
            mediaSeconds: mediaSeconds,
            clipTime: kf.time,
            value: factory(kf),
            mode: kf.easing === "linear" ? linearInterpolationMode() : interpolationMode()
          };
        });
        plans.push({ param: param, label: label, points: points });
      }

      await plan(motionParams.found.Position, native.position, "Position", function (kf) { return new ppro.PointF(kf.x, kf.y); });
      await plan(motionParams.found.Scale, native.scale, "Scale", function (kf) { return kf.value; });
      await plan(motionParams.found.Rotation, native.rotation, "Rotation", function (kf) { return kf.value; });
      if (found.opacity && opacityParams.found.Opacity) {
        await plan(opacityParams.found.Opacity, native.opacity, "Opacity", function (kf) { return kf.value; });
      }

      return {
        clip: clip,
        clipName: clipName,
        clipStart: clipStart,
        clipDuration: clipDuration,
        timing: timing,
        base: base,
        plans: plans
      };
    }

    function executePlanTransaction(project, clipPlans, extraActions, undoName, warnings) {
      var actions = extraActions ? extraActions.slice() : [];
      var keyframes = 0;
      function build() {
        clipPlans.forEach(function (clipPlan) {
          clipPlan.plans.forEach(function (plan) {
            try { actions.push(plan.param.createSetTimeVaryingAction(true)); } catch (error) { warnings.push("Could not enable time-varying " + plan.label + "."); }
            plan.points.forEach(function (point) {
              try {
                var keyframe = plan.param.createKeyframe(point.value);
                keyframe.position = point.tick;
                actions.push(plan.param.createAddKeyframeAction(keyframe));
                keyframes++;
                if (plan.param.createSetInterpolationAtKeyframeAction) {
                  try { actions.push(plan.param.createSetInterpolationAtKeyframeAction(point.tick, point.mode, false)); } catch (error) { /* best effort */ }
                }
              } catch (error) {
                warnings.push(plan.label + " keyframe failed: " + error.message);
              }
            });
          });
        });
        if (!actions.length) return;
        executed = project.executeTransaction(function (compound) {
          actions.forEach(function (action) {
            try { compound.addAction(action); } catch (error) { warnings.push("Premiere rejected an action: " + error.message); }
          });
        }, undoName);
      }
      var executed = false;
      try {
        if (typeof project.lockedAccess === "function") project.lockedAccess(build);
        else build();
      } catch (error) {
        throw new Error("Premiere transaction failed: " + error.message);
      }
      return { executed: executed, keyframes: keyframes, actions: actions.length };
    }

    async function applyTransition(item, params, options) {
      options = options || {};
      if (!NOOR.studioData) throw new Error("Studio transition engine is unavailable.");
      var activeSequence = await getActiveSequence();
      var currentProject = activeSequence.project;
      var seq = activeSequence.sequence;
      var resolved = await resolveSelectedClips(seq);
      var clipB = resolved.clips[0];
      if (!clipB) throw new Error("Select the incoming clip (or park the playhead on it) before applying a transition.");
      var bStart = (await clipB.getStartTime()).seconds;
      var bEnd = (await clipB.getEndTime()).seconds;
      var bDuration = (await clipB.getDuration()).seconds;
      var trackIndex = 0;
      try { trackIndex = await clipB.getTrackIndex(); } catch (error) { trackIndex = 0; }
      var track = await seq.getVideoTrack(trackIndex);
      var items = track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false);
      var entries = [];
      for (var i = 0; i < items.length; i++) {
        var itemStart = (await items[i].getStartTime()).seconds;
        var itemEnd = (await items[i].getEndTime()).seconds;
        entries.push({ item: items[i], start: itemStart, end: itemEnd });
      }
      entries.sort(function (a, b) { return a.start - b.start; });
      var clipA = null;
      for (var e = 0; e < entries.length; e++) {
        if (entries[e].end <= bStart + 0.08 && (!clipA || entries[e].end > clipA.end)) clipA = entries[e];
      }
      if (!clipA) throw new Error("No outgoing clip before \"" + (await clipB.getName()) + "\" on V" + (trackIndex + 1) + ". A transition needs two adjacent clips.");
      var warnings = [];
      var aDuration = clipA.end - clipA.start;
      var gap = bStart - clipA.end;
      if (gap > 0.12) {
        throw new Error("The outgoing clip ends at " + clipA.end.toFixed(2) + "s but the incoming clip \"" +
          (await clipB.getName()) + "\" starts at " + bStart.toFixed(2) + "s (gap " + gap.toFixed(2) +
          "s). Move the clips together on V" + (trackIndex + 1) + " so the cut is adjacent (≤ 0.12s), then retry.");
      }
      if (gap < -0.12) {
        warnings.push("The clips overlap by " + Math.abs(gap).toFixed(2) + "s. Verify the transition handles in Premiere.");
      }
      if (aDuration < 0.2 || bDuration < 0.2) {
        warnings.push("One of the clips is shorter than 0.2s; the transition duration will be limited.");
      }

      var settings = null;
      try { settings = await seq.getSettings(); } catch (error) { /* noop */ }
      var width = info.width, height = info.height;
      if (settings && settings.getVideoFrameRect) {
        try { var rect = await settings.getVideoFrameRect(); if (rect) { width = rect.width; height = rect.height; } } catch (error) { /* noop */ }
      }
      var pair = NOOR.studioData.buildTransitionMotions(item, params || {}, aDuration, bDuration);
      var plansA = null, plansB = null;
      try {
        plansA = await collectMotionPlan(clipA.item, pair.outgoing, width, height, info.fps || 30, warnings);
        plansB = await collectMotionPlan(clipB, pair.incoming, width, height, info.fps || 30, warnings);
      } catch (error) {
        throw new Error("Could not prepare transition motion: " + error.message);
      }

      var nativeAction = null;
      var nativeName = null;
      var nativeSkippedForDirection = false;
      /* Native transitions do not expose direction/angle controls. Use the
       * native transition for direction-neutral variants, and paired Motion
       * keyframes whenever direction must be preserved. */
      var directionSensitive = item.family === "zoom" || item.family === "slide" || item.family === "wipe" || item.family === "iris" || item.family === "luma" || item.family === "3d-roll";
      var nativeDirectionAllowed = !directionSensitive || (params && params.direction === "center");
      if (item.nativeCandidates && ppro.TransitionFactory) {
        if (!nativeDirectionAllowed) {
          nativeSkippedForDirection = true;
          warnings.push("Native " + item.family + " transition skipped so the " + params.direction + " direction is preserved; paired Motion keyframes applied.");
        } else {
          try {
            var names = await availableTransitionNames();
            var match = matchNameFrom(item.nativeCandidates, names);
            if (match) {
              var transition = await ppro.TransitionFactory.createVideoTransition(match);
              if (transition && ppro.AddTransitionOptions) {
                var transitionOptions = new ppro.AddTransitionOptions();
                transitionOptions.setApplyToStart(true);
                transitionOptions.setDuration(tick(pair.duration));
                transitionOptions.setTransitionAlignment(0.5);
                transitionOptions.setForceSingleSided(false);
                nativeAction = clipB.createAddVideoTransitionAction(transition, transitionOptions);
                nativeName = match;
              }
            } else {
              warnings.push("No installed native transition matched " + item.nativeCandidates.join(" / ") + "; paired Motion fallback used.");
            }
          } catch (error) {
            warnings.push("Native transition unavailable: " + error.message);
          }
        }
      }

      var plansToUse = nativeAction ? [] : [plansA, plansB];
      var undoName = "Noor Transition — " + item.name;
      var result = executePlanTransaction(currentProject, plansToUse, nativeAction ? [nativeAction] : [], undoName, warnings);
      if (!result.executed) throw new Error("Premiere rejected the transition transaction. " + warnings.join(" "));
      var verification = nativeAction ? null : verifyPlanSet(plansToUse);
      var status = nativeAction
        ? "submitted"
        : (verification && verification.verified ? "applied" : "unverified");
      var report = {
        ok: true,
        simulated: false,
        kind: "transition",
        status: status,
        applied: status === "applied",
        preset: item.name,
        nativeTransition: nativeName,
        motionFallback: !nativeAction,
        fallbackMode: nativeAction ? null : "paired-motion",
        nativeSkippedForDirection: nativeSkippedForDirection,
        verified: nativeAction ? false : !!(verification && verification.verified),
        verification: nativeAction
          ? ["Native transition submitted; no readback API exists to confirm the timeline result."]
          : (verification ? verification.lines : []),
        keyframes: result.keyframes,
        actions: result.actions,
        duration: pair.duration,
        gap: Math.round(gap * 1000) / 1000,
        source: resolved.source,
        outgoing: clipA.item === clipB ? null : (await clipA.item.getName()),
        incoming: await clipB.getName(),
        details: [
          nativeName
            ? "Native transition submitted: " + nativeName + " (status: submitted; verify in the timeline)."
            : "Paired Motion fallback applied and read back (status: " + status + ").",
          "Outgoing \"" + (await clipA.item.getName()) + "\" and incoming \"" + (await clipB.getName()) + "\" on V" + (trackIndex + 1) + ".",
          "Cut gap " + gap.toFixed(2) + "s · duration " + pair.duration.toFixed(2) + "s."
        ],
        warnings: warnings
      };
      if (nativeAction && verification) {
        report.verification = ["Native transition submitted; verify in the timeline."];
      }
      state.lastApply = report;
      return report;
    }

    async function applyNativeEffect(item, params) {
      if (!NOOR.studioData) throw new Error("Studio effect engine is unavailable.");
      var activeSequence = await getActiveSequence();
      var currentProject = activeSequence.project;
      var seq = activeSequence.sequence;
      var resolved = await resolveSelectedClips(seq);
      var clip = resolved.clips[0];
      if (!clip) throw new Error("Select a video clip before applying an effect.");
      if (!ppro.VideoFilterFactory || !ppro.VideoFilterFactory.getMatchNames) throw new Error("The Premiere video effect API is unavailable in this host version.");
      var names = await availableEffectNames();
      var spec = item.native || null;
      var match = spec ? matchNameFrom(spec.candidates, names) : null;
      if (!match) {
        throw new Error("No native effect match for \"" + item.name + "\" in this Premiere install. Use the overlay PNG export instead.");
      }
      var component = await ppro.VideoFilterFactory.createComponent(match);
      if (!component) throw new Error("Premiere could not create " + match + ".");
      var chain = await clip.getComponentChain();
      var insertIndex = chain.getComponentCount();
      var actions = [chain.createInsertComponentAction(component, insertIndex)];
      var warnings = [];
      var paramsSet = [];
      var mappings = spec.params || [];
      var componentParams = [];
      var count = component.getParamCount ? component.getParamCount() : 0;
      for (var i = 0; i < count; i++) {
        try {
          var p = component.getParam(i);
          if (p) componentParams.push({ param: p, name: String(p.displayName || "").toLowerCase() });
        } catch (error) { /* skip */ }
      }
      mappings.forEach(function (mapping) {
        var value = mapping.value(params || {});
        var foundParam = null;
        for (var m = 0; m < componentParams.length; m++) {
          for (var n = 0; n < mapping.names.length; n++) {
            if (componentParams[m].name === mapping.names[n].toLowerCase()) { foundParam = componentParams[m].param; break; }
          }
          if (foundParam) break;
        }
        if (!foundParam) { warnings.push("Parameter not found: " + mapping.names[0]); return; }
        try {
          var kf = foundParam.createKeyframe(value);
          actions.push(foundParam.createSetValueAction(kf, true));
          paramsSet.push(mapping.names[0] + "=" + Math.round(value * 100) / 100);
        } catch (error) {
          warnings.push(mapping.names[0] + ": " + error.message);
        }
      });
      var executed = false;
      var build = function () {
        executed = currentProject.executeTransaction(function (compound) {
          actions.forEach(function (action) { compound.addAction(action); });
        }, "Noor Effect — " + item.name);
      };
      try {
        if (typeof currentProject.lockedAccess === "function") currentProject.lockedAccess(build);
        else build();
      } catch (error) {
        throw new Error("Premiere effect transaction failed: " + error.message);
      }
      if (!executed) throw new Error("Premiere rejected the effect transaction.");
      var verified = false;
      var verification = [];
      try {
        var verifyChain = await clip.getComponentChain();
        for (var v = 0; v < verifyChain.getComponentCount(); v++) {
          var verifyComp = await describeComponent(verifyChain.getComponentAtIndex(v));
          if (verifyComp.matchName === match) {
            verified = true;
            verification.push("Effect component found: " + (verifyComp.displayName || match));
            break;
          }
        }
        if (!verified) warnings.push("Effect action committed, but the inserted component was not found in readback.");
      } catch (error) {
        warnings.push("Effect readback unavailable: " + error.message);
      }
      var report = {
        ok: true,
        simulated: false,
        kind: "effect",
        preset: item.name,
        nativeEffect: match,
        verified: verified,
        verification: verification,
        paramsSet: paramsSet,
        clip: await clip.getName(),
        details: [
          "Inserted native effect " + match + " on \"" + (await clip.getName()) + "\".",
          paramsSet.length ? "Set parameters: " + paramsSet.join(", ") : "Effect inserted with Premiere defaults; adjust in Effect Controls."
        ],
        warnings: warnings
      };
      state.lastApply = report;
      return report;
    }

    async function applySpeedRamp(options) {
      options = options || {};
      var startSpeed = core.clamp(Number(options.startSpeed) || 100, 10, 400);
      var peakSpeed = core.clamp(Number(options.peakSpeed) || 40, 10, 400);
      var endSpeed = core.clamp(Number(options.endSpeed) || 100, 10, 400);
      var peakPosition = core.clamp(Number(options.peakPosition) || 0.5, 0.1, 0.9);
      var activeSequence = await getActiveSequence();
      var currentProject = activeSequence.project;
      var seq = activeSequence.sequence;
      var resolved = await resolveSelectedClips(seq);
      if (!resolved.clips.length) throw new Error("Select a video clip before applying a speed ramp.");
      var warnings = [];
      var details = [];
      var total = 0;
      var verified = true;
      for (var i = 0; i < resolved.clips.length; i++) {
        var clip = resolved.clips[i];
        var clipName = await clip.getName();
        var chain = await clip.getComponentChain();
        var components = [];
        for (var c = 0; c < chain.getComponentCount(); c++) components.push(await describeComponent(chain.getComponentAtIndex(c)));
        var timeRemap = findTimeRemapComponent(components);
        if (!timeRemap) {
          throw new Error("Time Remapping is not available on \"" + clipName + "\". Premiere UXP does not expose enabling it. Enable Time Remapping manually (Clip > Speed/Duration or Effect Controls), then retry. Components: " +
            components.map(function (comp) { return comp.displayName || comp.matchName || "?"; }).join(", "));
        }
        var params = await findParams(timeRemap.component, ["Speed", "Rate", "Time Remap"]);
        var speedParam = params.found.Speed || params.found.Rate || params.found["Time Remap"];
        if (!speedParam) {
          throw new Error("Time Remapping is present on \"" + clipName + "\" but no Speed parameter was found. Available: " + params.available.join(", "));
        }
        var supported = true;
        try { supported = await speedParam.areKeyframesSupported(); } catch (error) { supported = true; }
        if (!supported) throw new Error("The Time Remapping Speed parameter on \"" + clipName + "\" does not support keyframes in this host.");
        var timing = { inPoint: 0, outPoint: 1, speed: 1, reversed: false, fps: info.fps || 30 };
        try { timing.inPoint = (await clip.getInPoint()).seconds; } catch (error) { /* noop */ }
        try { timing.outPoint = (await clip.getOutPoint()).seconds; } catch (error) { /* noop */ }
        try {
          var rawSpeed = Number(await clip.getSpeed());
          if (isFinite(rawSpeed) && rawSpeed > 0) timing.speed = rawSpeed > 10 ? rawSpeed / 100 : rawSpeed;
        } catch (error) { /* noop */ }
        try { timing.reversed = !!(await clip.isSpeedReversed()); } catch (error) { /* noop */ }
        var duration = (await clip.getDuration()).seconds;
        var points = [
          { t: 0, value: startSpeed },
          { t: peakPosition, value: peakSpeed },
          { t: 1, value: endSpeed }
        ];
        var planPoints = points.map(function (point) {
          var media = mediaSecondsForTransition(point.t * duration, timing);
          return { tick: tick(media), mediaSeconds: media, clipTime: point.t * duration, value: point.value, mode: options.curve === "linear" ? linearInterpolationMode() : interpolationMode() };
        });
        var plan = { param: speedParam, label: "Time Remapping Speed", points: planPoints };
        var result = executePlanTransaction(currentProject, [{ clip: clip, plans: [plan] }], [], "Noor Speed Ramp — " + clipName, warnings);
        if (!result.executed) throw new Error("Premiere rejected the speed-ramp transaction on \"" + clipName + "\".");
        var verify = verifyPlanSet([{ clip: clip, plans: [plan] }]);
        verified = verified && verify.verified;
        total += planPoints.length;
        details.push(clipName + ": " + planPoints.length + " speed keys · " + startSpeed + "% → " + peakSpeed + "% → " + endSpeed + "%");
        if (!verify.verified) warnings.push("Speed-ramp keyframe readback did not match on \"" + clipName + "\".");
      }
      var report = {
        ok: true,
        simulated: false,
        kind: "speed-ramp",
        preset: "Speed Ramp",
        nativeEffect: "Time Remapping",
        verified: verified,
        keyframes: total,
        details: details.concat(["Time Remapping keyframes written using the clip's in-point/time base; verify playback and frame blending in Premiere with a host smoke test."]),
        warnings: warnings
      };
      state.lastApply = report;
      return report;
    }

    async function applyMotionBlur(options) {
      options = options || {};
      var length = core.clamp(Number(options.length) || 8, 0, 100);
      var angle = core.clamp(Number(options.angle) || 0, -180, 180);
      var pseudo = {
        name: "Native Motion Blur",
        native: {
          candidates: ["PR.ADBE Directional Blur", "ADBE Directional Blur", "PR.ADBE Gaussian Blur 2", "ADBE Gaussian Blur 2"],
          params: [
            { names: ["Direction", "Angle"], value: function (p) { return p.angle; } },
            { names: ["Blur Length", "Length"], value: function (p) { return p.length; } },
            { names: ["Blurriness", "Blur"], value: function (p) { return p.length; } }
          ]
        }
      };
      var report = await applyNativeEffect(pseudo, { length: length, angle: angle });
      report.kind = "motion-blur";
      report.preset = "Native Motion Blur";
      report.details = ["Directional motion blur applied to the selected clip."].concat(report.details || []);
      state.lastApply = report;
      return report;
    }

    async function applyAudioFade(options) {
      options = options || {};
      var volumeDb = core.clamp(Number(options.volumeDb) == null ? 0 : Number(options.volumeDb), -60, 12);
      var fadeIn = core.clamp(Number(options.fadeIn) || 0, 0, 10);
      var fadeOut = core.clamp(Number(options.fadeOut) || 0, 0, 10);
      var curve = options.curve === "smooth" || options.curve === "exponential" ? options.curve : "linear";
      function shaped(x) {
        var v = core.clamp(x, 0, 1);
        if (curve === "smooth") return v * v * (3 - 2 * v);
        if (curve === "exponential") return v * v;
        return v;
      }
      var activeSequence = await getActiveSequence();
      var currentProject = activeSequence.project;
      var seq = activeSequence.sequence;
      var resolved = await resolveSelectedAudioClips(seq);
      if (!resolved.clips.length) throw new Error("Select an audio clip in the Premiere timeline (or park the playhead over one) before applying volume/fades.");
      var warnings = [];
      var details = [];
      var total = 0;
      var verified = true;
      for (var i = 0; i < resolved.clips.length; i++) {
        var clip = resolved.clips[i];
        var clipName = await clip.getName();
        var chain = await clip.getComponentChain();
        var components = [];
        for (var c = 0; c < chain.getComponentCount(); c++) components.push(await describeComponent(chain.getComponentAtIndex(c)));
        var volume = findVolumeComponent(components);
        if (!volume) {
          throw new Error("No Volume component found on audio clip \"" + clipName + "\". Available components: " +
            components.map(function (comp) { return comp.displayName || comp.matchName || "?"; }).join(", "));
        }
        var params = await findParams(volume.component, ["Level", "Volume", "Gain"]);
        var levelParam = params.found.Level || params.found.Volume || params.found.Gain;
        if (!levelParam) {
          throw new Error("No volume level parameter found on \"" + clipName + "\". Available: " + params.available.join(", "));
        }
        var supported = true;
        try { supported = await levelParam.areKeyframesSupported(); } catch (error) { supported = true; }
        if (!supported) throw new Error("The audio volume parameter on \"" + clipName + "\" does not support keyframes in this host.");
        var duration = (await clip.getDuration()).seconds;
        var timing = { inPoint: 0, outPoint: duration, speed: 1, reversed: false, fps: info.fps || 30 };
        try { timing.inPoint = (await clip.getInPoint()).seconds; } catch (error) { /* noop */ }
        try { timing.outPoint = (await clip.getOutPoint()).seconds; } catch (error) { /* noop */ }
        try {
          var rawSpeed = Number(await clip.getSpeed());
          if (isFinite(rawSpeed) && rawSpeed > 0) timing.speed = rawSpeed > 10 ? rawSpeed / 100 : rawSpeed;
        } catch (error) { /* noop */ }
        var points = [];
        function addPoint(offset, value, mode) {
          var media = mediaSecondsForTransition(offset, timing);
          if (points.length && Math.abs(points[points.length - 1].mediaSeconds - media) < 0.001) {
            points[points.length - 1].value = value;
            return;
          }
          points.push({ tick: tick(media), mediaSeconds: media, clipTime: offset, value: value, mode: mode == null ? linearInterpolationMode() : mode });
        }
        function addFade(start, end, fromDb, toDb) {
          var steps = curve === "linear" ? 2 : 5;
          var mode = curve === "linear" ? linearInterpolationMode() : interpolationMode();
          for (var s = 0; s < steps; s++) {
            var g = steps === 1 ? 1 : s / (steps - 1);
            addPoint(start + (end - start) * g, fromDb + (toDb - fromDb) * shaped(g), mode);
          }
        }
        if (fadeIn > 0) addFade(0, Math.min(fadeIn, duration), -100, volumeDb);
        else addPoint(0, volumeDb);
        if (fadeOut > 0) addFade(Math.max(0, duration - fadeOut), duration, volumeDb, -100);
        else addPoint(duration, volumeDb);
        if (!points.length) throw new Error("Could not build volume keyframes on \"" + clipName + "\".");
        var plan = { param: levelParam, label: "Audio Volume", points: points };
        var result = executePlanTransaction(currentProject, [{ clip: clip, plans: [plan] }], [], "Noor Audio Fade — " + clipName, warnings);
        if (!result.executed) throw new Error("Premiere rejected the audio volume transaction on \"" + clipName + "\".");
        var verify = verifyPlanSet([{ clip: clip, plans: [plan] }]);
        verified = verified && verify.verified;
        total += points.length;
        details.push(clipName + ": " + points.length + " volume keys · " + volumeDb + " dB · fade " + fadeIn.toFixed(2) + "s/" + fadeOut.toFixed(2) + "s · " + curve + " curve");
        if (!verify.verified) warnings.push("Audio volume readback did not match on \"" + clipName + "\".");
      }
      var report = {
        ok: true,
        simulated: false,
        kind: "audio-fade",
        preset: "Audio Volume + Fade",
        verified: verified,
        keyframes: total,
        clipsApplied: resolved.clips.length,
        fadeCurve: curve,
        details: details,
        warnings: warnings
      };
      state.lastApply = report;
      return report;
    }

    async function savePngSequence(payload) {
      var ufs = uxp && uxp.storage && uxp.storage.localFileSystem;
      if (!ufs) return { ok: false, error: "UXP local file system is unavailable." };
      if (!NOOR.studioExport) return { ok: false, error: "PNG encoder is unavailable." };
      var frames = payload.frames || [];
      if (!frames.length) return { ok: false, error: "No frames to export." };
      try {
        var baseFolder = await ufs.getFolder();
        if (!baseFolder) return { ok: false, cancelled: true };
        var base = NOOR.studioExport.slug(payload.name || "noor-title") + "-" + Date.now().toString(36);
        var seqFolder = await baseFolder.createFolder(base);
        var paths = [];
        for (var i = 0; i < frames.length; i++) {
          var bytes = NOOR.studioExport.bytesFromBase64(frames[i].dataUrl);
          var file = await seqFolder.createFile(frames[i].name, { overwrite: true });
          try {
            await file.write(bytes, { format: ufs.formats.binary });
          } catch (writeError) {
            await file.write(bytes.buffer, { format: ufs.formats.binary });
          }
          paths.push(file.nativePath);
        }
        var project = await ppro.Project.getActiveProject();
        var root = await project.getRootItem();
        await project.importFiles(paths, true, root, true);
        var imported = await root.getItems();
        var firstFile = frames[0].name.replace(/\.png$/i, "");
        var projectItem = null;
        for (var p = 0; p < imported.length; p++) {
          var itemName = imported[p].name || "";
          if (itemName.indexOf(base) !== -1 || itemName.indexOf(firstFile) !== -1) { projectItem = imported[p]; break; }
        }
        var inserted = false;
        var insertWarning = null;
        if (payload.insert && projectItem) {
          try {
            var sequence = await project.getActiveSequence();
            if (!sequence) throw new Error("No active sequence.");
            var trackCount = await sequence.getVideoTrackCount();
            var wanted = Number(payload.videoTrack);
            var trackIndex = isFinite(wanted) ? Math.max(0, Math.min(trackCount - 1, wanted)) : Math.max(0, trackCount - 1);
            var playhead = await sequence.getPlayerPosition();
            var editor = ppro.SequenceEditor.getEditor(sequence);
            var action = editor.createOverwriteItemAction(projectItem, playhead, trackIndex, -1);
            project.executeTransaction(function (compound) { compound.addAction(action); }, "Noor — insert generated sequence");
            inserted = true;
          } catch (error) {
            insertWarning = "Sequence imported to the project bin, but timeline insertion failed: " + error.message;
          }
        }
        return {
          ok: true,
          simulated: false,
          folder: base,
          frames: paths.length,
          projectItem: projectItem ? projectItem.name : null,
          inserted: inserted,
          warnings: insertWarning ? [insertWarning] : [],
          details: [
            "Wrote " + paths.length + " image frames to " + base + ".",
            projectItem ? "Imported into the project bin as \"" + projectItem.name + "\"." : "Imported files into the project, but the sequence item could not be identified.",
            inserted ? "Inserted at the playhead on V" + (Number(payload.videoTrack) + 1 || "top") + "." : "Drag the sequence from the bin onto the timeline if it was not inserted."
          ]
        };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    async function saveAudio(payload) {
      var ufs = uxp && uxp.storage && uxp.storage.localFileSystem;
      if (!ufs) return { ok: false, error: "UXP local file system is unavailable." };
      try {
        var folder = await ufs.getFolder();
        if (!folder) return { ok: false, cancelled: true };
        var bytes = payload.wavBytes;
        if (!bytes && payload.wavBase64 && NOOR.studioExport) bytes = NOOR.studioExport.bytesFromBase64(payload.wavBase64);
        if (!bytes) return { ok: false, error: "No WAV data supplied." };
        var filename = NOOR.studioExport ? (NOOR.studioExport.slug(payload.filename || "noor-sfx") + ".wav") : "noor-sfx.wav";
        var file = await folder.createFile(filename, { overwrite: true });
        await file.write(bytes, { format: ufs.formats.binary });
        var project = await ppro.Project.getActiveProject();
        var root = await project.getRootItem();
        await project.importFiles([file.nativePath], true, root, false);
        var imported = await root.getItems();
        var projectItem = null;
        var baseName = filename.replace(/\.wav$/i, "");
        for (var i = 0; i < imported.length; i++) {
          if ((imported[i].name || "").indexOf(baseName) !== -1) { projectItem = imported[i]; break; }
        }
        var inserted = false;
        var warning = null;
        if (payload.insert && projectItem) {
          try {
            var sequence = await project.getActiveSequence();
            if (!sequence) throw new Error("No active sequence.");
            var playhead = await sequence.getPlayerPosition();
            var audioTrackCount = await sequence.getAudioTrackCount();
            var audioTrack = audioTrackCount > 0 ? 0 : -1;
            var editor = ppro.SequenceEditor.getEditor(sequence);
            var action = editor.createOverwriteItemAction(projectItem, playhead, -1, audioTrack);
            project.executeTransaction(function (compound) { compound.addAction(action); }, "Noor — insert sound effect");
            inserted = true;
          } catch (error) {
            warning = "WAV imported to the bin, but audio insertion failed: " + error.message;
          }
        }
        return {
          ok: true,
          simulated: false,
          filename: filename,
          projectItem: projectItem ? projectItem.name : null,
          inserted: inserted,
          warnings: warning ? [warning] : [],
          details: [
            "Wrote a real WAV: " + filename + ".",
            projectItem ? "Imported into the project bin." : "Imported into the project.",
            inserted ? "Inserted at the playhead on A1." : "Drag the WAV from the bin if it was not inserted."
          ]
        };
      } catch (error) {
        return { ok: false, error: error.message };
      }
    }

    return {
      get kind() { return state.kind; },
      get label() { return state.label; },
      get connected() { return state.connected; },
      get ready() { return state.ready; },
      state: state,
      init: async function () { await getContext(); return state; },
      getContext: getContext,
      capabilities: capabilities,
      applyMotion: applyMotion,
      applyTransition: applyTransition,
      applyNativeEffect: applyNativeEffect,
      applyMotionBlur: applyMotionBlur,
      applySpeedRamp: applySpeedRamp,
      applyAudioFade: applyAudioFade,
      inspectSelection: inspectSelection,
      savePngSequence: savePngSequence,
      saveAudio: saveAudio,
      exportText: exportText,
      openTextFile: openTextFile,
      copyText: copyText,
      testConnection: testConnection,
      refresh: getContext,
      getLastApply: function () { return state.lastApply; }
    };
  }

  async function createHost(store) {
    var ppro = detectPremiere();
    var host = ppro ? createPremiereHost(ppro, store) : createBrowserHost(store);
    try { await host.init(); } catch (error) {
      if (host.state) {
        host.state.ready = false;
        host.state.reason = error.message;
      }
    }
    return host;
  }

  NOOR.createHost = createHost;
  NOOR.browserStorage = browserStorage;
  NOOR.hostVersion = VERSION;
  NOOR.testFlags = NOOR.testFlags || {};
})(typeof window !== "undefined" ? window : this);
