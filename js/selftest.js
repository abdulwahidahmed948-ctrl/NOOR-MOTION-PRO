/* Noor Motion Pro — comprehensive in-app diagnostics. */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  function memoryStorage() {
    var data = {};
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
      setItem: function (key, value) { data[key] = String(value); },
      removeItem: function (key) { delete data[key]; }
    };
  }

  function runSelfTest(options) {
    options = options || {};
    var results = [];
    var onProgress = options.onProgress || function () {};
    var started = Date.now();

    function report(name, status, detail) {
      results.push({ name: name, status: status, detail: detail || "" });
      onProgress(results);
    }

    function assert(name, condition, detail) {
      if (condition) report(name, "pass", detail || "");
      else report(name, "fail", detail || "Assertion failed");
      return condition;
    }

    async function tick() {
      await new Promise(function (resolve) { setTimeout(resolve, 0); });
    }

    async function run() {
      /* ---------------------------------------------------------------- *
       * 1. Library integrity
       * ---------------------------------------------------------------- */
      var presets = core.PRESETS;
      assert("Preset library loaded", presets.length >= 40, presets.length + " presets available");
      var ids = {};
      var duplicate = false;
      presets.forEach(function (preset) {
        if (ids[preset.id]) duplicate = true;
        ids[preset.id] = true;
      });
      assert("Preset ids are unique", !duplicate, duplicate ? "Duplicate id found" : presets.length + " unique ids");

      var categories = { entrance: 0, exit: 0, emphasis: 0, camera: 0, pro: 0, titles: 0, loops: 0 };
      presets.forEach(function (preset) {
        if (!preset.name || !preset.build || !preset.category) {
          report("Preset definition: " + preset.id, "fail", "Missing name, category or build function");
        }
        if (categories[preset.category] != null) categories[preset.category]++;
      });
      var missingCategory = Object.keys(categories).filter(function (key) { return categories[key] === 0; });
      assert("All categories populated", missingCategory.length === 0,
        missingCategory.length ? "Empty: " + missingCategory.join(", ") :
          "Entrance " + categories.entrance + " · Exit " + categories.exit + " · Emphasis " + categories.emphasis +
          " · Camera " + categories.camera + " · Pro " + categories.pro + " · Titles " + categories.titles +
          " · Loops " + categories.loops);
      await tick();

      var packIds = {};
      presets.forEach(function (preset) { packIds[preset.id] = true; });
      var missingPack = [];
      core.PRO_PACKS.forEach(function (pack) {
        pack.presets.forEach(function (id) { if (!packIds[id]) missingPack.push(pack.id + "→" + id); });
      });
      assert("Professional preset packs", core.PRO_PACKS.length === 10 && missingPack.length === 0,
        core.PRO_PACKS.length + " packs · " + (missingPack.length ? "missing " + missingPack.slice(0, 3).join(", ") : "all referenced presets exist"));

      /* ---------------------------------------------------------------- *
       * 2. Every preset: default, intensity, delay, easing, directions
       * ---------------------------------------------------------------- */
      for (var p = 0; p < presets.length; p++) {
        var preset = presets[p];
        var failures = [];
        var keyCount = 0;
        var directions = preset.directions || ["left"];
        var clipDuration = Math.max(4, preset.duration * 2.2);

        try {
          directions.forEach(function (direction) {
            var params = core.defaultParams(preset);
            params.direction = direction;
            var motion = core.buildMotion(preset, params, clipDuration, { width: 1920, height: 1080, fps: 30 });
            var errors = core.validateMotion(motion, { width: 1920, height: 1080 });
            if (errors.length) failures.push(direction + ": " + errors[0]);
            keyCount = Math.max(keyCount, core.countKeyframes(motion));
            if (!Object.keys(motion.tracks).length) failures.push(direction + ": no tracks generated");

            var startPose = core.motionAt(motion, motion.animStart);
            var endPose = core.motionAt(motion, motion.animEnd);
            [startPose, endPose].forEach(function (pose) {
              if (!isFinite(pose.x) || !isFinite(pose.y) || !isFinite(pose.scale) ||
                  !isFinite(pose.rotation) || !isFinite(pose.opacity)) {
                failures.push(direction + ": non-finite sampled pose");
              }
              if (pose.opacity < 0 || pose.opacity > 1) failures.push(direction + ": opacity out of range");
              if (pose.scale <= 0) failures.push(direction + ": scale must stay positive");
            });
          });

          /* intensity = 0 should neutralise the animation */
          var neutralParams = core.defaultParams(preset);
          neutralParams.intensity = 0;
          var neutral = core.buildMotion(preset, neutralParams, clipDuration);
          if (Object.keys(neutral.tracks).length) failures.push("intensity 0 still generates tracks");

          /* strong intensity */
          var strongParams = core.defaultParams(preset);
          strongParams.intensity = 1.8;
          strongParams.delay = 0.35;
          strongParams.easing = "linear";
          var strong = core.buildMotion(preset, strongParams, clipDuration);
          var strongErrors = core.validateMotion(strong, { width: 1920, height: 1080 });
          if (strongErrors.length) failures.push("intensity/delay: " + strongErrors[0]);
          if (strong.params.easing !== "linear") failures.push("easing override was not applied");
          var firstTimes = Object.keys(strong.tracks).map(function (track) {
            return strong.tracks[track][0].time;
          });
          if (firstTimes.some(function (time) { return time !== 0; })) failures.push("delay hold keyframe missing at t=0");

          /* tight clip clamps duration */
          var tight = core.buildMotion(preset, core.defaultParams(preset), 0.5);
          var tightErrors = core.validateMotion(tight);
          if (tightErrors.length) failures.push("short clip: " + tightErrors[0]);
        } catch (error) {
          failures.push(error.message);
        }

        if (failures.length) report("Preset · " + preset.name, "fail", failures.slice(0, 3).join(" | "));
        else report("Preset · " + preset.name, "pass",
          keyCount + " keyframes · " + core.CATEGORY_LABELS[preset.category] + " · " + preset.duration.toFixed(2) + "s");
        if (p % 8 === 7) await tick();
      }

      /* ---------------------------------------------------------------- *
       * 3. Easing + interpolation correctness
       * ---------------------------------------------------------------- */
      Object.keys(core.EASINGS).forEach(function (name) {
        var fn = core.EASINGS[name];
        var start = fn(0);
        var end = fn(1);
        assert("Easing · " + name, Math.abs(start) < 0.0001 && Math.abs(end - 1) < 0.0001,
          "f(0)=" + start.toFixed(3) + " f(1)=" + end.toFixed(3));
      });
      await tick();

      try {
        var testPreset = core.getPreset("fade-in");
        var testMotion = core.buildMotion(testPreset, { duration: 1, intensity: 1, delay: 0, easing: "linear", direction: "left" }, 4);
        var mid = core.motionAt(testMotion, 0.5);
        assert("Opacity interpolation midpoint", Math.abs(mid.opacity - 0.5) < 0.02, "0.50s → " + mid.opacity.toFixed(3));
        var before = core.motionAt(testMotion, 0);
        var after = core.motionAt(testMotion, 4);
        assert("Hold after animation end", Math.abs(before.opacity - 0) < 0.0001 && Math.abs(after.opacity - 1) < 0.0001,
          "start " + before.opacity + " / end " + after.opacity);
      } catch (error) {
        report("Interpolation sampling", "fail", error.message);
      }

      /* ---------------------------------------------------------------- *
       * 4. Native Premiere value conversion
       * ---------------------------------------------------------------- */
      try {
        var nativePreset = core.getPreset("punch");
        var nativeMotion = core.buildMotion(nativePreset, core.defaultParams(nativePreset), 4);
        var native = core.toNative(nativeMotion, { width: 1920, height: 1080 });
        var centerOK = native.position.length === 0 || (Math.abs(native.position[0].x - 960) < 0.01 && Math.abs(native.position[0].y - 540) < 0.01);
        assert("Native position uses frame centre", centerOK,
          native.position.length ? "(" + native.position[0].x + ", " + native.position[0].y + ")" : "no position track (valid)");
        var scaleOK = native.scale.every(function (key) { return key.value >= 1 && key.value <= 110; });
        assert("Native scale is percentage", scaleOK, native.scale.map(function (k) { return k.value; }).join(", ") + "%");
        var opacityOK = native.opacity.every(function (key) { return key.value >= 0 && key.value <= 100; });
        assert("Native opacity is percentage", opacityOK, native.opacity.length ? native.opacity[0].value + "%" : "no opacity track (valid)");
        var timesSorted = Object.keys(native).every(function (track) {
          var list = native[track];
          for (var i = 1; i < list.length; i++) if (list[i].time < list[i - 1].time) return false;
          return true;
        });
        assert("Native keyframe times sorted", timesSorted, "all tracks ordered");
      } catch (error) {
        report("Native mapping", "fail", error.message);
      }
      await tick();

      /* ---------------------------------------------------------------- *
       * 5. Broken-motion detection (validator must reject bad data)
       * ---------------------------------------------------------------- */
      try {
        var broken = core.buildMotion(core.getPreset("rise-in"), core.defaultParams(core.getPreset("rise-in")), 4);
        broken.tracks.opacity[0].value = 4;
        broken.tracks.scale = [{ time: 1, value: 1 }, { time: 0.5, value: 1 }];
        broken.tracks.rotation = [{ time: 0, value: NaN }, { time: 1, value: 0 }];
        var brokenErrors = core.validateMotion(broken);
        assert("Validator rejects bad keyframes", brokenErrors.length >= 3, brokenErrors.length + " problems detected");
      } catch (error) {
        report("Validator", "fail", error.message);
      }

      /* ---------------------------------------------------------------- *
       * 6. Store: apply, undo, clips, favorites, persistence
       * ---------------------------------------------------------------- */
      try {
        var storage = memoryStorage();
        var testStore = NOOR.createStore({ storage: storage });
        var s = testStore.getState();
        assert("Store initialises", s.clips.length === 4 && s.selectedClipId === "clip-1",
          s.clips.length + " demo clips");

        testStore.selectPreset("whip-in");
        var motionConfig = testStore.applyToSelected();
        assert("Apply preset to clip", !!motionConfig && motionConfig.presetId === "whip-in",
          motionConfig ? "whip-in params stored" : "no motion");

        testStore.undo();
        assert("Undo removes applied motion", testStore.getClip("clip-1").motion === null, "clip reset");
        testStore.redo();
        assert("Redo restores applied motion", !!testStore.getClip("clip-1").motion, "clip motion restored");

        var beforeCount = testStore.getClips().length;
        var added = testStore.addClip();
        assert("Add clip", testStore.getClips().length === beforeCount + 1 && !!added, "now " + testStore.getClips().length + " clips");
        testStore.duplicateClip(added.id);
        assert("Duplicate clip", testStore.getClips().length === beforeCount + 2, "now " + testStore.getClips().length + " clips");
        testStore.deleteClip(added.id);
        assert("Delete clip", testStore.getClips().length === beforeCount + 1, "now " + testStore.getClips().length + " clips");

        var favBefore = testStore.getState().favorites.length;
        testStore.toggleFavorite("punch");
        assert("Toggle favorite", testStore.getState().favorites.length === favBefore + 1, "punch favorited");
        testStore.toggleFavorite("punch");

        var custom = testStore.addCustomPreset({
          name: "Test Custom",
          duration: 1.2,
          tracks: {
            scale: [{ t: 0, value: 0.8, ease: "easeOut" }, { t: 1, value: 1, ease: "easeOut" }],
            opacity: [{ t: 0, value: 0 }, { t: 1, value: 1 }]
          }
        });
        assert("Import custom preset", !!custom && testStore.getAllPresets().length === core.PRESETS.length + 1,
          custom ? custom.id : "failed");
        testStore.selectPreset(custom.id);
        var customMotion = testStore.applyToSelected();
        assert("Custom preset builds motion", !!customMotion && core.countKeyframes(core.buildMotion(custom, customMotion.params, 4)) > 0,
          customMotion ? customMotion.presetId : "failed");
        var exported = testStore.exportCurrentPreset();
        var parsed = JSON.parse(exported.text);
        assert("Export JSON structure", parsed.format === "noor-motion-preset" && parsed.native && parsed.tracks,
          exported.filename);

        var reloaded = NOOR.storeDefaults.sanitizeLoaded(JSON.parse(storage.getItem(testStore.STORAGE_KEY)));
        assert("Persistence round-trip", reloaded.clips.length === testStore.getClips().length &&
          reloaded.customPresets.length === 1, reloaded.clips.length + " clips · " + reloaded.customPresets.length + " custom presets");
      } catch (error) {
        report("Store integration", "fail", error.message + (error.stack ? " @ " + error.stack.split("\n")[1] : ""));
      }
      await tick();

      /* ---------------------------------------------------------------- *
       * 7. Host bridge
       * ---------------------------------------------------------------- */
      try {
        var hostStore = NOOR.createStore({ storage: memoryStorage() });
        var host = await NOOR.createHost(hostStore);
        assert("Host bridge initialises", !!host && !!host.kind, "host=" + host.kind);
        var ctx = await host.getContext();
        assert("Host context", !!ctx.projectName && !!ctx.sequenceName,
          ctx.projectName + " / " + ctx.sequenceName);
        var caps = host.capabilities();
        assert("Host capabilities exposed", caps.length >= 4, caps.length + " capability checks");
        if (host.kind === "browser") {
          var preset = core.getPreset("ken-burns-in");
          var motion = core.buildMotion(preset, core.defaultParams(preset), 3);
          var applyReport = await host.applyMotion(motion, { width: 1920, height: 1080 });
          assert("Mock Premiere apply", applyReport.ok && applyReport.keyframes > 0,
            applyReport.keyframes + " simulated keyframes");
        } else {
          report("Premiere host detected", "pass", "Native keyframe path available");
        }
        var testResult = await host.testConnection();
        assert("Connection self-check", !!testResult && !!testResult.title, testResult.title);
      } catch (error) {
        report("Host integration", "fail", error.message);
      }
      await tick();

      /* ---------------------------------------------------------------- *
       * 8. Studio modules
       * ---------------------------------------------------------------- */
      if (NOOR.studioSelfTest) {
        try {
          var studioReport = await NOOR.studioSelfTest.run();
          studioReport.results.forEach(function (row) {
            results.push({ name: "Studio · " + row.name, status: row.status, detail: row.detail });
          });
        } catch (error) {
          report("Studio diagnostics", "fail", error.message);
        }
      }
      await tick();

      /* ---------------------------------------------------------------- *
       * 9. DOM / UI surface
       * ---------------------------------------------------------------- */
      if (typeof document !== "undefined") {
        var required = [
          "preview-canvas", "preset-list", "category-chips", "preset-search", "btn-apply",
          "btn-apply-all", "btn-remove-motion", "btn-undo", "btn-redo", "btn-play", "btn-loop",
          "btn-safe", "btn-trails", "btn-add-clip", "btn-duplicate-clip", "btn-delete-clip",
          "btn-settings", "btn-help", "btn-test", "btn-export", "btn-copy", "btn-import",
          "param-duration", "param-intensity", "param-delay", "param-easing", "timeline-track",
          "clip-lane", "playhead", "modal-root", "toast-stack"
        ];
        var missing = required.filter(function (id) { return !document.getElementById(id); });
        assert("Required UI elements", missing.length === 0, missing.length ? "Missing: " + missing.join(", ") : required.length + " controls present");
        var cards = document.querySelectorAll("#preset-list .preset-card");
        assert("Preset cards rendered", cards.length > 0,
          cards.length + " cards visible");
        var chips = document.querySelectorAll("#category-chips .category-chip");
        assert("Category chips rendered", chips.length === core.CATEGORIES.length,
          chips.length + " chips");
        var canvas = document.getElementById("preview-canvas");
        var hasPixels = false;
        try {
          var g = canvas.getContext("2d");
          var data = g.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
          hasPixels = data[3] > 0;
        } catch (error) { hasPixels = false; }
        assert("Preview canvas has content", hasPixels, hasPixels ? "Centre pixel is opaque" : "Canvas is blank");
        assert("No uncaught runtime error", !global.__noorLastError,
          global.__noorLastError ? String(global.__noorLastError) : "error hook clean");
      }

      var failed = results.filter(function (r) { return r.status === "fail"; }).length;
      var warned = results.filter(function (r) { return r.status === "warn"; }).length;
      return {
        ok: failed === 0,
        passed: results.length - failed - warned,
        failed: failed,
        warnings: warned,
        total: results.length,
        duration: Date.now() - started,
        results: results
      };
    }

    return run();
  }

  NOOR.selfTest = { run: runSelfTest };
})(typeof window !== "undefined" ? window : this);
