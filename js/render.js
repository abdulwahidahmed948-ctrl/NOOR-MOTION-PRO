/* Noor Motion Pro — independent canvas preview renderer. */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  var DESIGN_WIDTH = 1280;
  var DESIGN_HEIGHT = 720;
  var FONT_STACK = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

  function pad(value) { return String(value).padStart(2, "0"); }

  function timecode(seconds, fps) {
    var total = Math.max(0, seconds);
    var frames = Math.round(total * fps);
    var hh = Math.floor(frames / (fps * 3600));
    var mm = Math.floor((frames / (fps * 60)) % 60);
    var ss = Math.floor((frames / fps) % 60);
    var ff = frames % fps;
    return pad(hh) + ":" + pad(mm) + ":" + pad(ss) + ":" + pad(ff);
  }

  function roundRect(ctx, x, y, width, height, radius) {
    var r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawSpacedText(ctx, text, x, y, spacing) {
    var chars = String(text).split("");
    var total = 0;
    var widths = [];
    chars.forEach(function (ch) {
      var width = ctx.measureText(ch).width;
      widths.push(width);
      total += width + spacing;
    });
    total -= spacing;
    var cursor = x;
    if (ctx.textAlign === "right") cursor = x - total;
    else if (ctx.textAlign === "center") cursor = x - total / 2;
    chars.forEach(function (ch, index) {
      ctx.fillText(ch, cursor, y);
      cursor += widths[index] + spacing;
    });
    return total;
  }

  function pseudoRandom(seed) {
    var value = seed >>> 0;
    return function () {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function createRenderer(canvas) {
    var ctx = canvas.getContext("2d");
    var dpr = 1;
    var cssWidth = 640;
    var cssHeight = 360;
    var sceneCache = {};
    var grainCache = {};

    function resize() {
      var rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, Math.round(rect.width || 640));
      cssHeight = Math.max(1, Math.round(cssWidth * 9 / 16));
      dpr = Math.min(2, global.devicePixelRatio || 1);
      var targetWidth = Math.round(cssWidth * dpr);
      var targetHeight = Math.round(cssHeight * dpr);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      return { width: cssWidth, height: cssHeight, dpr: dpr };
    }

    function grainFor(lookId) {
      if (grainCache[lookId]) return grainCache[lookId];
      var grain = document.createElement("canvas");
      grain.width = DESIGN_WIDTH;
      grain.height = DESIGN_HEIGHT;
      var g = grain.getContext("2d");
      var rand = pseudoRandom(lookId.length * 7919 + 13);
      for (var i = 0; i < 420; i++) {
        var x = rand() * DESIGN_WIDTH;
        var y = rand() * DESIGN_HEIGHT;
        var alpha = 0.015 + rand() * 0.045;
        g.fillStyle = rand() > 0.55 ? "rgba(255,255,255," + alpha + ")" : "rgba(0,0,0," + alpha + ")";
        g.fillRect(x, y, 1 + rand() * 1.4, 1 + rand() * 1.4);
      }
      grainCache[lookId] = grain;
      return grain;
    }

    function titleForLook(lookId) {
      if (lookId === "amber") return { title: "THE QUIET FRAME", sub: "A NOOR MOTION STUDY" };
      if (lookId === "teal") return { title: "COASTAL LINES", sub: "FIELD NOTES / 02" };
      if (lookId === "violet") return { title: "AFTER MIDNIGHT", sub: "NEON DISTRICT" };
      if (lookId === "rose") return { title: "SOFT LIGHT", sub: "PORTRAIT SERIES" };
      if (lookId === "lime") return { title: "OPEN COUNTRY", sub: "A SHORT FILM" };
      return { title: "ARCTIC LIGHT", sub: "OBSERVATIONS" };
    }

    function drawLandscape(g, look, seed) {
      var rand = pseudoRandom(seed);
      var sky = g.createLinearGradient(0, 0, 0, DESIGN_HEIGHT);
      sky.addColorStop(0, look.deep);
      sky.addColorStop(0.55, shade(look.deep, 14));
      sky.addColorStop(1, look.accent);
      g.fillStyle = sky;
      g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);

      var glow = g.createRadialGradient(DESIGN_WIDTH * 0.7, DESIGN_HEIGHT * 0.3, 20, DESIGN_WIDTH * 0.7, DESIGN_HEIGHT * 0.3, 380);
      glow.addColorStop(0, hexToRgba(look.tint, 0.85));
      glow.addColorStop(0.25, hexToRgba(look.accent, 0.32));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);

      g.fillStyle = hexToRgba(look.tint, 0.9);
      g.beginPath();
      g.arc(DESIGN_WIDTH * 0.72, DESIGN_HEIGHT * 0.32, 74, 0, Math.PI * 2);
      g.fill();

      var horizon = DESIGN_HEIGHT * 0.66;
      var layers = [
        { y: horizon - 94, amp: 55, alpha: 0.34, color: mix(look.deep, "#000000", 0.2) },
        { y: horizon - 38, amp: 70, alpha: 0.6, color: mix(look.deep, "#000000", 0.42) },
        { y: horizon + 8, amp: 42, alpha: 0.85, color: mix(look.deep, "#000000", 0.62) }
      ];
      layers.forEach(function (layer, layerIndex) {
        g.beginPath();
        g.moveTo(0, DESIGN_HEIGHT);
        g.lineTo(0, layer.y + Math.sin(seed + layerIndex) * 12);
        var steps = 9;
        for (var i = 0; i <= steps; i++) {
          var x = (DESIGN_WIDTH / steps) * i;
          var y = layer.y - Math.sin(i * 0.9 + seed) * layer.amp * 0.5 - rand() * layer.amp * 0.5;
          g.lineTo(x, y);
        }
        g.lineTo(DESIGN_WIDTH, DESIGN_HEIGHT);
        g.closePath();
        g.globalAlpha = layer.alpha;
        g.fillStyle = layer.color;
        g.fill();
        g.globalAlpha = 1;
      });

      var ground = g.createLinearGradient(0, horizon, 0, DESIGN_HEIGHT);
      ground.addColorStop(0, hexToRgba(look.deep, 0.1));
      ground.addColorStop(1, "rgba(0,0,0,0.72)");
      g.fillStyle = ground;
      g.fillRect(0, horizon - 8, DESIGN_WIDTH, DESIGN_HEIGHT - horizon + 8);

      /* Stylized reflective water band. */
      g.globalAlpha = 0.25;
      g.fillStyle = hexToRgba(look.tint, 0.5);
      for (var r = 0; r < 7; r++) {
        var ry = horizon + 34 + r * 24;
        g.fillRect(DESIGN_WIDTH * (0.3 - r * 0.02), ry, DESIGN_WIDTH * (0.4 + r * 0.06), 2);
      }
      g.globalAlpha = 1;

      /* Fine topographic lines. */
      g.strokeStyle = hexToRgba(look.tint, 0.1);
      g.lineWidth = 1;
      for (var k = 0; k < 6; k++) {
        g.beginPath();
        var baseY = DESIGN_HEIGHT * 0.18 + k * 34;
        for (var x2 = 0; x2 <= DESIGN_WIDTH; x2 += 60) {
          var y2 = baseY + Math.sin(x2 * 0.01 + k) * 7;
          if (x2 === 0) g.moveTo(x2, y2); else g.lineTo(x2, y2);
        }
        g.stroke();
      }
    }

    function drawScene(look, clipName, index, isTitle) {
      var key = look.id + "|" + clipName + "|" + index + "|" + (isTitle ? "t" : "s");
      if (sceneCache[key]) return sceneCache[key];

      var scene = document.createElement("canvas");
      scene.width = DESIGN_WIDTH;
      scene.height = DESIGN_HEIGHT;
      var g = scene.getContext("2d");

      drawLandscape(g, look, 17 + index * 31);

      /* Vignette */
      var vignette = g.createRadialGradient(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_HEIGHT * 0.28, DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2, DESIGN_WIDTH * 0.72);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.7, "rgba(0,0,0,0.16)");
      vignette.addColorStop(1, "rgba(0,0,0,0.72)");
      g.fillStyle = vignette;
      g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);

      /* Frame hairlines */
      g.strokeStyle = "rgba(255,255,255,0.18)";
      g.lineWidth = 1;
      g.strokeRect(28.5, 28.5, DESIGN_WIDTH - 57, DESIGN_HEIGHT - 57);
      g.strokeStyle = "rgba(255,255,255,0.06)";
      g.strokeRect(14.5, 14.5, DESIGN_WIDTH - 29, DESIGN_HEIGHT - 29);

      var copy = titleForLook(look.id);
      var isTitleScene = isTitle || index % 4 === 3;

      if (isTitleScene) {
        g.fillStyle = hexToRgba("#000000", 0.2);
        g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
        g.textAlign = "center";
        g.fillStyle = "rgba(255,255,255,0.92)";
        g.font = "600 18px " + FONT_STACK;
        var subWidth = g.measureText(copy.sub).width;
        g.fillText(copy.sub, DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 - 96);
        g.fillStyle = look.tint;
        g.fillRect(DESIGN_WIDTH / 2 - 34, DESIGN_HEIGHT / 2 - 68, 68, 2);
        g.fillStyle = "rgba(255,255,255,0.97)";
        g.font = "600 82px " + FONT_STACK;
        var titleWidth = g.measureText(copy.title).width;
        var scale = Math.min(1, 940 / titleWidth);
        g.save();
        g.translate(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 18);
        g.scale(scale, scale);
        g.fillText(copy.title, 0, 0);
        g.restore();
        g.fillStyle = "rgba(255,255,255,0.58)";
        g.font = "400 19px " + FONT_STACK;
        g.fillText("NOOR MOTION PRO  /  TITLE STUDY", DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 96);
        g.textAlign = "left";
      } else {
        /* Slate details */
        g.fillStyle = "rgba(255,255,255,0.6)";
        g.font = "600 13px " + FONT_STACK;
        drawSpacedText(g, "NOOR ORIGINAL", 72, 92, 3.4);
        g.fillStyle = "rgba(255,255,255,0.34)";
        g.font = "500 12px " + FONT_STACK;
        drawSpacedText(g, "SHOT " + pad(index + 1), 72, 118, 2.6);

        g.fillStyle = "rgba(255,255,255,0.94)";
        g.font = "600 54px " + FONT_STACK;
        g.fillText(clipName, 72, DESIGN_HEIGHT - 98);
        g.fillStyle = hexToRgba(look.tint, 0.75);
        g.font = "500 15px " + FONT_STACK;
        drawSpacedText(g, "A NOOR MOTION PRODUCTION", 75, DESIGN_HEIGHT - 62, 2.2);

        g.fillStyle = hexToRgba(look.tint, 0.8);
        g.fillRect(72, DESIGN_HEIGHT - 128, 42, 3);
        g.fillStyle = "rgba(255,255,255,0.32)";
        g.font = "500 12px " + FONT_STACK;
        g.textAlign = "right";
        drawSpacedText(g, "35MM  /  2.39:1", DESIGN_WIDTH - 72, 92, 1.8);
        g.fillText("ISO 800   ·   1/48", DESIGN_WIDTH - 72, 116);
        g.textAlign = "left";
      }

      g.drawImage(grainFor(look.id), 0, 0);
      sceneCache[key] = scene;
      return scene;
    }

    function drawBackdrop(g) {
      var gradient = g.createLinearGradient(0, 0, 0, DESIGN_HEIGHT);
      gradient.addColorStop(0, "#0b0d12");
      gradient.addColorStop(1, "#040509");
      g.fillStyle = gradient;
      g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
      var glow = g.createRadialGradient(DESIGN_WIDTH * 0.5, DESIGN_HEIGHT * 0.46, 20, DESIGN_WIDTH * 0.5, DESIGN_HEIGHT * 0.46, DESIGN_WIDTH * 0.6);
      glow.addColorStop(0, "rgba(255,180,94,0.035)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
      g.strokeStyle = "rgba(255,255,255,0.014)";
      g.lineWidth = 1;
      for (var x = -DESIGN_HEIGHT; x < DESIGN_WIDTH; x += 34) {
        g.beginPath();
        g.moveTo(x, DESIGN_HEIGHT);
        g.lineTo(x + DESIGN_HEIGHT, 0);
        g.stroke();
      }
    }

    function drawEmpty(g, message) {
      drawBackdrop(g);
      g.textAlign = "center";
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.font = "600 200px " + FONT_STACK;
      g.fillText("N", DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 40);
      g.fillStyle = "rgba(255,255,255,0.8)";
      g.font = "600 26px " + FONT_STACK;
      g.fillText(message || "No clip selected", DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 110);
      g.fillStyle = "rgba(255,255,255,0.4)";
      g.font = "400 15px " + FONT_STACK;
      g.fillText("Add a shot or select a clip in the preview timeline", DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2 + 142);
      g.textAlign = "left";
    }

    function drawSafeMargins(g) {
      g.save();
      g.strokeStyle = "rgba(255,255,255,0.26)";
      g.setLineDash([10, 8]);
      g.lineWidth = 1;
      g.strokeRect(DESIGN_WIDTH * 0.05, DESIGN_HEIGHT * 0.05, DESIGN_WIDTH * 0.9, DESIGN_HEIGHT * 0.9);
      g.strokeStyle = "rgba(255,255,255,0.14)";
      g.strokeRect(DESIGN_WIDTH * 0.1, DESIGN_HEIGHT * 0.1, DESIGN_WIDTH * 0.8, DESIGN_HEIGHT * 0.8);
      g.setLineDash([]);
      g.strokeStyle = "rgba(255,255,255,0.16)";
      g.beginPath();
      g.moveTo(DESIGN_WIDTH / 2, DESIGN_HEIGHT * 0.46);
      g.lineTo(DESIGN_WIDTH / 2, DESIGN_HEIGHT * 0.54);
      g.moveTo(DESIGN_WIDTH * 0.485, DESIGN_HEIGHT / 2);
      g.lineTo(DESIGN_WIDTH * 0.515, DESIGN_HEIGHT / 2);
      g.stroke();
      g.restore();
    }

    function drawBadge(g, text, x, y, align, accent) {
      g.font = "600 12px " + FONT_STACK;
      var width = g.measureText(text).width + 26;
      var left = align === "right" ? x - width : x;
      g.fillStyle = "rgba(5,6,10,0.62)";
      roundRect(g, left, y, width, 28, 6);
      g.fill();
      g.strokeStyle = accent ? hexToRgba(accent, 0.5) : "rgba(255,255,255,0.16)";
      g.lineWidth = 1;
      roundRect(g, left + 0.5, y + 0.5, width - 1, 27, 6);
      g.stroke();
      g.fillStyle = accent || "rgba(255,255,255,0.86)";
      g.fillText(text, left + 13, y + 18);
      return width;
    }

    function drawSceneWithMotion(g, scene, motion, localTime, width, height) {
      var pose = core.motionAt(motion, localTime);
      g.save();
      g.translate(width / 2 + pose.x * width, height / 2 + pose.y * height);
      g.rotate(pose.rotation * Math.PI / 180);
      g.scale(pose.scale, pose.scale);
      g.translate(-width / 2, -height / 2);
      g.globalAlpha = pose.opacity;
      g.drawImage(scene, 0, 0, width, height);
      g.restore();
    }

    function drawFrame(model) {
      resize();
      var width = DESIGN_WIDTH;
      var height = DESIGN_HEIGHT;
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.save();

      var clip = model.clip;
      var motion = model.motion;
      var localTime = model.localTime;
      var look = model.look || { id: "amber", accent: "#f2b35c", deep: "#7a3b12", tint: "#ffd9a0" };
      var sequence = model.sequence || { fps: 30, width: 1920, height: 1080 };
      var settings = model.settings || {};

      drawBackdrop(ctx);

      if (!clip) {
        drawEmpty(ctx, model.emptyMessage);
      } else {
        var scene = drawScene(look, clip.name, clip.index || 0, model.isTitlePreset);
        if (settings.trails && model.playing) {
          var ghost1 = Math.max(0, localTime - 0.05);
          var ghost2 = Math.max(0, localTime - 0.1);
          ctx.globalAlpha = 0.1;
          drawSceneWithMotion(ctx, scene, motion, ghost1, width, height);
          ctx.globalAlpha = 0.06;
          drawSceneWithMotion(ctx, scene, motion, ghost2, width, height);
          ctx.globalAlpha = 1;
        }
        drawSceneWithMotion(ctx, scene, motion, localTime, width, height);
      }

      if (settings.safeMargins) drawSafeMargins(ctx);

      /* UI overlays */
      var modeWidth = drawBadge(ctx, model.mode === "preset" ? "PRESET PREVIEW" : "TIMELINE", 34, 28, "left", look.accent);
      var tc = timecode(model.globalTime, sequence.fps);
      drawBadge(ctx, tc, 34 + modeWidth + 8, 28, "left");
      drawBadge(ctx, sequence.width + "×" + sequence.height + "  ·  " + sequence.fps + " FPS", width - 34, 28, "right");

      if (clip && motion) {
        ctx.font = "500 13px " + FONT_STACK;
        var label = motion.name;
        ctx.fillStyle = "rgba(255,255,255,0.62)";
        var labelWidth = ctx.measureText(label).width;
        gRight(ctx, label, width - 34, height - 34, labelWidth);
        ctx.fillStyle = hexToRgba(look.accent, 0.85);
        ctx.fillRect(width - 48 - labelWidth, height - 47, labelWidth + 14, 1);
      }

      if (model.badge && model.badge.text) {
        drawBadge(ctx, model.badge.text, width / 2, 28, "center", model.badge.accent);
      }

      ctx.restore();
    }

    function gRight(g, text, x, y, width) {
      g.fillText(text, x - width, y);
    }

    function hexToRgba(hex, alpha) {
      var value = String(hex || "#ffffff").replace("#", "");
      if (value.length === 3) value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
      var number = parseInt(value, 16);
      if (!isFinite(number)) return "rgba(255,255,255," + alpha + ")";
      return "rgba(" + ((number >> 16) & 255) + "," + ((number >> 8) & 255) + "," + (number & 255) + "," + alpha + ")";
    }

    function mix(hexA, hexB, amount) {
      function parse(hex) {
        var value = String(hex || "#000000").replace("#", "");
        var n = parseInt(value, 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
      }
      var a = parse(hexA);
      var b = parse(hexB);
      return "rgb(" + Math.round(core.lerp(a.r, b.r, amount)) + "," +
        Math.round(core.lerp(a.g, b.g, amount)) + "," +
        Math.round(core.lerp(a.b, b.b, amount)) + ")";
    }

    function shade(hex, amount) {
      return mix(hex, "#ffffff", Math.max(0, amount) / 100);
    }

    function clearSceneCache() { sceneCache = {}; }

    return {
      resize: resize,
      draw: drawFrame,
      clearSceneCache: clearSceneCache,
      getSceneCanvas: drawScene,
      paintBackdrop: drawBackdrop,
      design: { width: DESIGN_WIDTH, height: DESIGN_HEIGHT },
      timecode: timecode
    };
  }

  NOOR.createRenderer = createRenderer;
  NOOR.timecode = timecode;
})(typeof window !== "undefined" ? window : this);
