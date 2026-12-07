/* Noor Motion Pro — Studio diagnostics.
 * Validates the generated libraries, every renderer family, Arabic/RTL output,
 * audio/WAV synthesis and export packaging.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};

  function runStudioSelfTest(options) {
    options = options || {};
    var results = [];
    var onProgress = options.onProgress || function () {};
    var started = Date.now();
    var canvas = document.createElement("canvas");
    canvas.width = 220;
    canvas.height = 124;
    var ctx = canvas.getContext("2d");

    function check(name, ok, detail) {
      results.push({ name: name, status: ok ? "pass" : "fail", detail: detail == null ? "" : String(detail) });
    }
    function ink() {
      try {
        var d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        var count = 0;
        for (var i = 3; i < d.length; i += 32) if (d[i] > 6) count++;
        return count;
      } catch (error) { return 0; }
    }
    function yieldFrame() {
      return new Promise(function (resolve) { setTimeout(resolve, 0); });
    }
    function renderItem(module, item, params, time, samples) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      NOOR.studioRender.render(ctx, module, item, params, time, {
        width: canvas.width,
        height: canvas.height,
        preview: false,
        aspect: params.aspect || item.aspect || "16:9",
        fps: 30,
        samples: samples || null
      });
      return ink();
    }

    return (async function () {
      var data = NOOR.studioData;
      var counts = data.counts;
      check("Studio library counts", counts.titles >= 100 && counts.transitions >= 100 && counts.graphics >= 100 && counts.effects >= 50 && counts.audio >= 50,
        counts.titles + " titles · " + counts.transitions + " transitions · " + counts.effects + " effects · " + counts.graphics + " graphics · " + counts.audio + " sounds");

      var total = counts.titles + counts.transitions + counts.effects + counts.graphics + counts.audio;
      var ids = {};
      var duplicate = null;
      var bad = [];
      ["titles", "transitions", "effects", "graphics", "audio"].forEach(function (module) {
        data.getItems(module).forEach(function (item) {
          if (ids[item.id]) duplicate = item.id;
          ids[item.id] = true;
          if (!item.name || !item.category || !item.duration || !item.params) bad.push(item.id);
          if (module === "titles" && (!item.layout || !item.animation)) bad.push(item.id);
          if (module === "transitions" && (!item.family || !item.direction)) bad.push(item.id);
          if (module === "effects" && !item.effect) bad.push(item.id);
          if (module === "graphics" && !item.template) bad.push(item.id);
          if (module === "audio" && !item.sound) bad.push(item.id);
        });
      });
      check("Studio item definitions", bad.length === 0 && !duplicate, duplicate ? "Duplicate " + duplicate : total + " unique items" + (bad.length ? " · bad: " + bad.slice(0, 3).join(",") : ""));

      var layouts = {};
      data.getItems("titles").forEach(function (item) { layouts[item.layout] = true; });
      var families = {};
      data.getItems("transitions").forEach(function (item) { families[item.family] = true; });
      check("Typography layouts", Object.keys(layouts).length === 14, Object.keys(layouts).length + " layouts");
      check("Transition families", Object.keys(families).length === 15, Object.keys(families).length + " families");
      check("Transition timing styles", data.TRANSITION_STYLES.length === 3, data.TRANSITION_STYLES.length + " styles");
      var speedItem = data.getItems("transitions")[0];
      var speedBase = data.defaultParams(speedItem);
      var speedPair1 = data.buildTransitionMotions(speedItem, Object.assign({}, speedBase, { speed: 1 }), 6, 6);
      var speedPair2 = data.buildTransitionMotions(speedItem, Object.assign({}, speedBase, { speed: 1.6 }), 6, 6);
      check("Transition speed control", speedPair2.duration < speedPair1.duration,
        speedPair1.duration.toFixed(2) + "s → " + speedPair2.duration.toFixed(2) + "s");
      var whipOverlay = data.getItems("transitions").filter(function (t) { return t.family === "whip"; })[0];
      var overlayCanvas = NOOR.studioRender.renderTransitionOverlayFrame(
        whipOverlay, data.defaultParams(whipOverlay), whipOverlay.duration * 0.5, 360, 203
      );
      var overlayInk = 0;
      if (overlayCanvas) {
        var overlayData = overlayCanvas.getContext("2d").getImageData(0, 0, 360, 203).data;
        for (var oi = 3; oi < overlayData.length; oi += 64) if (overlayData[oi] > 4) overlayInk++;
      }
      check("Transition energy overlay", overlayInk > 10, overlayInk + " alpha samples");

      /* Render every preset at low resolution and verify actual pixels. */
      var renderFailures = [];
      var modules = ["titles", "transitions", "effects", "graphics"];
      var audioSamples = (function () {
        var s = new Float32Array(2400);
        for (var i = 0; i < s.length; i++) s[i] = Math.sin(i * 0.04) * Math.exp(-i / s.length * 2);
        return s;
      })();
      for (var m = 0; m < modules.length; m++) {
        var module = modules[m];
        var items = data.getItems(module);
        for (var i = 0; i < items.length; i++) {
          var item = items[i];
          var params = data.defaultParams(item);
          var sampleTime = module === "transitions" ? item.duration * 0.5 : Math.max(0.1, item.duration * 0.55);
          var pixels = renderItem(module, item, params, sampleTime, null);
          if (pixels < 3) renderFailures.push(item.id + ":" + pixels);
          if (i % 25 === 0) await yieldFrame();
        }
      }
      for (var a = 0; a < data.getItems("audio").length; a++) {
        var audioItem = data.getItems("audio")[a];
        var ap = data.defaultParams(audioItem);
        var pixelsA = renderItem("audio", audioItem, ap, ap.duration * 0.3, audioSamples);
        if (pixelsA < 3) renderFailures.push(audioItem.id + ":" + pixelsA);
      }
      check("Every studio preset renders pixels", renderFailures.length === 0, renderFailures.length ? renderFailures.slice(0, 4).join(", ") : total + " artboards checked");
      await yieldFrame();

      /* Arabic RTL shaping and alignment. */
      var arabicItem = data.getItem("titles", "title-arabic-rtl-fade-up");
      var arabicParams = data.defaultParams(arabicItem);
      arabicParams.title = data.ARABIC_SAMPLE.title;
      arabicParams.subtitle = data.ARABIC_SAMPLE.subtitle;
      arabicParams.script = "rtl";
      arabicParams.align = "right";
      check("Arabic shaping detector", NOOR.studioRender.isArabic(data.ARABIC_SAMPLE.title) && !NOOR.studioRender.isArabic("THE QUIET FRAME"), "Arabic sample detected");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      NOOR.studioRender.render(ctx, "titles", arabicItem, arabicParams, 0.9, {
        width: canvas.width, height: canvas.height, preview: false, aspect: "16:9", fps: 30
      });
      var pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      var left = 0, right = 0;
      for (var y = 0; y < canvas.height; y += 2) {
        for (var x = 0; x < canvas.width; x += 2) {
          var alpha = pixels[(y * canvas.width + x) * 4 + 3];
          if (alpha > 12) { if (x < canvas.width / 2) left++; else right++; }
        }
      }
      check("Arabic RTL alignment", right > left * 1.15 && right > 20, "right ink=" + right + " left ink=" + left);

      var mixedItem = data.getItem("titles", "title-kinetic-slide-fade-up") || data.getItem("titles", "title-cinematic-center-fade-up");
      var mixed = data.defaultParams(mixedItem);
      mixed.title = "NOOR نور MOTION";
      mixed.subtitle = "BILINGUAL TITLE / عنوان ثنائي";
      mixed.script = "auto";
      var mixedPixels = renderItem("titles", mixedItem, mixed, 0.8, null);
      check("Mixed-language rendering", mixedPixels > 4, mixedPixels + " ink samples");

      /* Editable typography design controls. */
      var designItem = data.getItem("titles", "title-cinematic-center-fade-up");
      var design = data.defaultParams(designItem);
      design.gradient = true;
      design.gradientColor = "#ff4fd8";
      design.outline = true;
      design.outlineColor = "#ffffff";
      design.outlineWidth = 3;
      design.shadow = true;
      design.shadowBlur = 24;
      design.fontFamily = "Georgia, serif";
      design.fontWeight = "700";
      design.lineSpacing = 1.3;
      design.tracking = 2;
      design.posX = 0.04;
      design.posY = -0.03;
      design.titleScale = 1.1;
      design.titleRotation = 4;
      var designPixels = renderItem("titles", designItem, design, 0.8, null);
      check("Typography design controls", designPixels > 4, designPixels + " ink samples");

      var graphicItem = data.getItems("graphics")[0];
      var graphicParams = data.defaultParams(graphicItem);
      graphicParams.fontFamily = "Tahoma, sans-serif";
      graphicParams.fontWeight = "800";
      graphicParams.outline = true;
      graphicParams.outlineColor = "#5fd8c4";
      graphicParams.posX = 0.03;
      graphicParams.titleScale = 1.05;
      graphicParams.titleRotation = -3;
      var graphicPixels = renderItem("graphics", graphicItem, graphicParams, 0.8, null);
      check("Graphics design controls", graphicPixels > 4, graphicPixels + " ink samples");

      /* Audio synthesis and WAV. */
      var audioFailures = [];
      var types = {};
      data.getItems("audio").forEach(function (item) { types[item.sound] = item; });
      Object.keys(types).forEach(function (typeId) {
        var item = types[typeId];
        var p = data.defaultParams(item);
        try {
          var sound = NOOR.studioAudio.generate(item.sound, item.variant, p);
          var peak = 0;
          for (var s = 0; s < sound.samples.length; s += 16) peak = Math.max(peak, Math.abs(sound.samples[s]));
          var wav = NOOR.studioAudio.encodeWav(sound.samples, sound.sampleRate, p.width);
          var header = String.fromCharCode(wav[0], wav[1], wav[2], wav[3]) + String.fromCharCode(wav[8], wav[9], wav[10], wav[11]);
          if (peak < 0.05 || sound.samples.length < 1000 || header !== "RIFFWAVE" || wav.length !== 44 + sound.samples.length * 4) {
            audioFailures.push(typeId);
          }
        } catch (error) { audioFailures.push(typeId + ":" + error.message); }
      });
      check("Sound synthesis + WAV", audioFailures.length === 0, audioFailures.length ? audioFailures.slice(0, 3).join(", ") : Object.keys(types).length + " sound families · 48 kHz / 16-bit stereo");
      await yieldFrame();

      /* ZIP packaging. */
      try {
        var encoder = global.TextEncoder ? new TextEncoder() : null;
        var payload = encoder ? encoder.encode("noor zip test") : new Uint8Array([78, 79, 79, 82]);
        var zip = NOOR.studioExport.makeZip([{ name: "noor.txt", data: payload }]);
        var isZip = zip[0] === 0x50 && zip[1] === 0x4b && zip[2] === 0x03 && zip[3] === 0x04;
        var hasCentral = false;
        for (var z = 0; z < zip.length - 4; z++) {
          if (zip[z] === 0x50 && zip[z + 1] === 0x4b && zip[z + 2] === 0x01 && zip[z + 3] === 0x02) { hasCentral = true; break; }
        }
        check("PNG/ZIP packaging", isZip && hasCentral && zip.length > payload.length, zip.length + " byte archive");
      } catch (error) {
        check("PNG/ZIP packaging", false, error.message);
      }

      /* Host simulation (browser) or native readiness. */
      try {
        var host = global.__NOOR_APP__ && global.__NOOR_APP__.host ? global.__NOOR_APP__.host() : null;
        if (host && host.kind === "browser") {
          var transitionItem = data.getItem("transitions", "transition-dissolve-center-soft");
          var transitionReport = await host.applyTransition(transitionItem, data.defaultParams(transitionItem));
          check("Studio host transition", transitionReport.ok && transitionReport.keyframes > 0, transitionReport.keyframes + " simulated keys");
          var effectItem = data.getItem("effects", "effect-glow-subtle");
          var effectReport = await host.applyNativeEffect(effectItem, data.defaultParams(effectItem));
          check("Studio host effect", effectReport.ok && !!effectReport.nativeEffect, effectReport.nativeEffect);
        } else if (host && host.kind === "premiere") {
          var caps = host.capabilities();
          var native = caps.filter(function (cap) { return cap.name === "Native transitions" || cap.name === "Native effects"; });
          check("Studio native host paths", native.every(function (cap) { return cap.ok; }), native.map(function (cap) { return cap.name + "=" + cap.ok; }).join(", "));
        } else {
          check("Studio host readiness", false, "Host bridge not ready");
        }
      } catch (error) {
        check("Studio host integration", false, error.message);
      }

      /* UI surface when the studio is loaded. */
      if (global.__NOOR_STUDIO__) {
        var required = ["studio-layout", "studio-list", "studio-chips", "studio-fields", "studio-primary", "studio-export", "studio-play-btn", "studio-scrubber", "studio-canvas", "module-tabs"];
        var missing = required.filter(function (id) { return !document.getElementById(id); });
        check("Studio UI controls", missing.length === 0, missing.length ? "Missing " + missing.join(",") : required.length + " controls present");
        var modules = document.querySelectorAll(".module-tab").length;
        check("Studio module tabs", modules === 6, modules + " tabs");
        var iconCount = document.querySelectorAll(".module-tab .tab-icon svg").length;
        check("Studio module icons", iconCount === 6, iconCount + " icons");
        var brandLogo = document.querySelector(".brand-mark");
        check("Brand logo loaded", !!brandLogo && brandLogo.complete && brandLogo.naturalWidth > 0,
          brandLogo ? brandLogo.naturalWidth + "px" : "missing");
      }

      var failed = results.filter(function (r) { return r.status === "fail"; }).length;
      return {
        ok: failed === 0,
        passed: results.length - failed,
        failed: failed,
        warnings: 0,
        total: results.length,
        duration: Date.now() - started,
        results: results
      };
    })();
  }

  NOOR.studioSelfTest = { run: runStudioSelfTest };
})(typeof window !== "undefined" ? window : this);
