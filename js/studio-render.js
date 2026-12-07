/* Noor Motion Pro — Studio renderers.
 * Real canvas rendering for typography, transitions, effects, graphics and
 * audio visualisation. Used by the live preview and by PNG/WAV exporters.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var data = NOOR.studioData;
  var core = NOOR.core;

  var sceneHelper = null;
  function scenes() {
    if (!sceneHelper && NOOR.createRenderer) {
      sceneHelper = NOOR.createRenderer(document.createElement("canvas"));
    }
    return sceneHelper;
  }

  var ARABIC_RE = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeSnap(t) { return 1 - Math.pow(1 - t, 6); }
  function hex(h) {
    var s = String(h || "#ffffff").replace("#", "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return s;
  }
  function rgba(h, a) {
    var s = hex(h);
    var n = parseInt(s, 16);
    if (!isFinite(n)) return "rgba(255,255,255," + a + ")";
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function mix(h1, h2, t) {
    function p(h) { var n = parseInt(hex(h), 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
    var a = p(h1), b = p(h2);
    return "rgb(" + Math.round(lerp(a.r, b.r, t)) + "," + Math.round(lerp(a.g, b.g, t)) + "," + Math.round(lerp(a.b, b.b, t)) + ")";
  }
  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function isArabic(text) { return ARABIC_RE.test(String(text || "")); }
  function rtlFor(params, text) {
    if (params && params.script === "rtl") return true;
    if (params && params.script === "ltr") return false;
    return isArabic(text);
  }
  function fontOf(item, size, weight, params) {
    var family = (params && params.fontFamily) ||
      (item && item.style ? item.style.font : '"Segoe UI", Arial, sans-serif');
    var w = (params && params.fontWeight) || weight || (item && item.style ? item.style.weight : 600);
    return String(w) + " " + Math.round(size) + "px " + family;
  }
  function wrapLines(ctx, text, maxWidth, maxLines) {
    var paragraphs = String(text == null ? "" : text).split(/\n/);
    var lines = [];
    paragraphs.forEach(function (paragraph) {
      var words = paragraph.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(""); return; }
      var current = words[0];
      for (var i = 1; i < words.length; i++) {
        var test = current + " " + words[i];
        if (ctx.measureText(test).width <= maxWidth || current.length === 0) current = test;
        else { lines.push(current); current = words[i]; }
      }
      lines.push(current);
    });
    if (lines.length > (maxLines || 3)) {
      lines = lines.slice(0, maxLines || 3);
      lines[lines.length - 1] = lines[lines.length - 1].replace(/\s+\S*$/, "") + "…";
    }
    return lines;
  }
  function drawSpaced(ctx, text, x, y, spacing) {
    if (!spacing) { ctx.fillText(text, x, y); return; }
    var chars = String(text).split("");
    var widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    var total = widths.reduce(function (s, w) { return s + w + spacing; }, 0) - spacing;
    var cursor = ctx.textAlign === "center" ? x - total / 2 : ctx.textAlign === "right" ? x - total : x;
    chars.forEach(function (ch, i) { ctx.fillText(ch, cursor, y); cursor += widths[i] + spacing; });
  }
  function setText(ctx, item, params, size, weight) {
    ctx.font = fontOf(item, size, weight, params);
    var rtl = rtlFor(params, (params.title || "") + " " + (params.subtitle || ""));
    ctx.direction = rtl ? "rtl" : "ltr";
    return rtl;
  }
  function applyShadow(ctx, shadowColor, shadowBlur, params) {
    if (params && params.shadow === false) {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      return;
    }
    ctx.shadowColor = shadowColor || "transparent";
    ctx.shadowBlur = params && params.shadowBlur != null
      ? Math.max(0, Number(params.shadowBlur))
      : (shadowBlur || 0);
  }
  function styleFor(ctx, item, params, x, y, width, height, styleId) {
    var style = styleId || (item && item.layout) || "cinematic-center";
    if (params && params.gradient) {
      var gradient = ctx.createLinearGradient(x, y, x, y + height);
      gradient.addColorStop(0, params.color || "#ffffff");
      gradient.addColorStop(1, params.gradientColor || params.accent || "#ffb45e");
      return {
        fill: gradient,
        shadow: params.accent || "rgba(0,0,0,.35)",
        shadowBlur: params.shadowBlur != null ? Number(params.shadowBlur) : 18,
        stroke: params.outline ? (params.outlineColor || params.accent || "#000000") : null,
        strokeWidth: params.outline ? (Number(params.outlineWidth) || 2) : 0
      };
    }
    if (style === "gold-foil" || style === "luxury" || style === "gold") {
      var g = ctx.createLinearGradient(x, y, x + width, y + height);
      g.addColorStop(0, "#7b4a17");
      g.addColorStop(0.25, "#ffe7a8");
      g.addColorStop(0.5, "#c9973a");
      g.addColorStop(0.72, "#fff4cf");
      g.addColorStop(1, "#9a6423");
      return { fill: g, shadow: "rgba(255,195,90,.35)", shadowBlur: 18, stroke: null };
    }
    if (style === "metallic-3d" || style === "metal") {
      var m = ctx.createLinearGradient(x, y, x, y + height);
      m.addColorStop(0, "#ffffff");
      m.addColorStop(0.3, "#a9bdd6");
      m.addColorStop(0.55, "#edf4ff");
      m.addColorStop(0.75, "#7f95ae");
      m.addColorStop(1, "#f7fbff");
      return { fill: m, shadow: "rgba(160,200,255,.28)", shadowBlur: 22, stroke: null };
    }
    if (style === "neon-sign" || style === "neon") {
      return { fill: params.color || "#e8fbff", shadow: params.accent || "#ff4fd8", shadowBlur: 26, stroke: params.accent || "#ff4fd8", strokeWidth: 1 };
    }
    if (style === "outline-frame") {
      return { fill: "rgba(0,0,0,0)", shadow: null, shadowBlur: 0, stroke: params.color || "#fff", strokeWidth: Math.max(1.5, width / 400) };
    }
    return { fill: params.color || "#ffffff", shadow: "rgba(0,0,0,.35)", shadowBlur: 16, stroke: null };
  }
  function drawLines(ctx, item, params, lines, x, y, size, lineHeight, align, fill, options) {
    var opts = options || {};
    var spacingFactor = params && isFinite(Number(params.lineSpacing)) && Number(params.lineSpacing) > 0
      ? Number(params.lineSpacing) : 1;
    var tracking = Number(opts.spacing) || (params ? Number(params.tracking) || 0 : 0);
    var strokeColor = opts.stroke;
    var strokeWidth = opts.strokeWidth;
    if (!strokeColor && params && params.outline) {
      strokeColor = params.outlineColor || params.accent || "#000000";
      strokeWidth = opts.strokeWidth || Number(params.outlineWidth) || 2;
    }
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    var bbox = { x: x, y: y, width: 0, height: 0 };
    lines.forEach(function (line, index) {
      var yy = y + index * size * lineHeight * spacingFactor;
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      if (opts.blur) ctx.filter = "blur(" + opts.blur + "px)";
      if (tracking) {
        ctx.letterSpacing = tracking + "px";
        drawSpaced(ctx, line, x, yy, 0);
      } else {
        ctx.fillText(line, x, yy);
      }
      if (strokeColor) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth || 1.5;
        ctx.strokeText(line, x, yy);
      }
      var m = ctx.measureText(line);
      bbox.width = Math.max(bbox.width, m.width);
      bbox.height = size * lineHeight * spacingFactor;
      if (opts.onLine) opts.onLine(index, line, yy, m.width);
    });
    ctx.filter = "none";
    ctx.globalAlpha = 1;
    ctx.letterSpacing = "0px";
    if (align === "center") bbox.x = x - bbox.width / 2;
    else if (align === "right") bbox.x = x - bbox.width;
    return bbox;
  }

  /* ------------------------------------------------------------------ *
   * Studio backdrops
   * ------------------------------------------------------------------ */
  function drawStudioBackdrop(ctx, w, h, look, theme) {
    var l = look || data.LOOKS[0];
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, l.deep);
    g.addColorStop(0.55, mix(l.deep, "#05060a", 0.42));
    g.addColorStop(1, "#05060a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    var glow = ctx.createRadialGradient(w * 0.7, h * 0.3, 10, w * 0.7, h * 0.3, w * 0.6);
    glow.addColorStop(0, rgba(l.tint, 0.3));
    glow.addColorStop(0.35, rgba(l.accent, 0.12));
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    /* Floating bokeh */
    for (var i = 0; i < 9; i++) {
      var bx = ((i * 191 + 57) % 100) / 100 * w;
      var by = ((i * 263 + 111) % 100) / 100 * h;
      var br = (12 + (i % 4) * 11) * (w / 1280);
      ctx.globalAlpha = 0.05 + (i % 3) * 0.02;
      ctx.fillStyle = l.tint;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* Subtle grid */
    ctx.strokeStyle = "rgba(255,255,255,.035)";
    ctx.lineWidth = 1;
    var step = Math.max(32, Math.round(w / 20));
    for (var x = 0; x <= w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (var y = 0; y <= h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    /* Vignette */
    var v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(0.72, "rgba(0,0,0,.18)");
    v.addColorStop(1, "rgba(0,0,0,.68)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
    if (theme === "checker") {
      ctx.save();
      ctx.globalAlpha = 0.05;
      for (var cy = 0; cy < h; cy += 24) {
        for (var cx = 0; cx < w; cx += 24) {
          if (((cx / 24) + (cy / 24)) % 2 === 0) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(cx, cy, 24, 24);
          }
        }
      }
      ctx.restore();
    }
  }

  function drawPreviewChrome(ctx, w, h, module, item, opts) {
    if (!opts || !opts.preview) return;
    var accent = (item && item.params && item.params.accent) || "#ffb45e";
    ctx.save();
    ctx.font = '600 ' + Math.max(10, Math.round(w * 0.0095)) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "left";
    ctx.direction = "ltr";
    ctx.fillStyle = "rgba(5,6,10,.6)";
    var label = (module === "titles" ? "TYPOGRAPHY" : module === "graphics" ? "MOTION GRAPHIC" : module === "effects" ? "VISUAL EFFECT" : module === "transitions" ? "TRANSITION" : "SOUND DESIGN");
    var tw = ctx.measureText(label).width + 24;
    roundRect(ctx, 24, 22, tw, 26, 5);
    ctx.fill();
    ctx.strokeStyle = rgba(accent, 0.45);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillText(label, 36, 40);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillText((opts.aspect || "16:9") + "  ·  " + (opts.fps || 30) + " FPS", w - 24, 40);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * Typography
   * ------------------------------------------------------------------ */
  function titleAnimation(animation, t, intensity) {
    var e = easeOut(t);
    var s = clamp(intensity || 1, 0, 2);
    var state = {
      alpha: 1, dx: 0, dy: 0, scale: 1, rotate: 0, blur: 0, spacing: 0,
      reveal: 1, scaleY: 1, glitch: 0, lineStagger: 0, textProgress: 1
    };
    if (animation === "fade-up") {
      state.alpha = e;
      state.dy = (1 - e) * 46 * s;
      state.blur = (1 - e) * 2.5 * s;
    } else if (animation === "mask-reveal") {
      state.reveal = easeInOut(t);
    } else if (animation === "typewriter") {
      state.textProgress = clamp(t, 0, 1);
    } else if (animation === "kinetic-slide") {
      state.alpha = e;
      state.dx = (1 - e) * 130 * s;
      state.blur = (1 - e) * 3 * s;
    } else if (animation === "tracking-in") {
      state.alpha = e;
      state.spacing = (1 - e) * 22 * s;
      state.scale = 0.985 + 0.015 * e;
    } else if (animation === "pop-in") {
      var p = t < 0.65 ? easeOut(t / 0.65) : 1;
      state.alpha = clamp(t * 3, 0, 1);
      state.scale = 0.72 + 0.32 * p - (t > 0.65 ? Math.sin((t - 0.65) / 0.35 * Math.PI) * 0.045 : 0);
    } else if (animation === "word-cascade") {
      state.alpha = e;
      state.lineStagger = 0.22;
    } else if (animation === "blur-in") {
      state.alpha = e;
      state.blur = (1 - e) * 16 * s;
      state.scale = 1 + (1 - e) * 0.03;
    } else if (animation === "flip-in") {
      state.alpha = e;
      state.scaleY = Math.max(0.02, easeOut(t));
      state.rotate = (1 - e) * -2.5 * s;
    } else if (animation === "glitch-in") {
      state.alpha = clamp(t * 4, 0, 1);
      state.glitch = t < 0.55 ? (1 - t / 0.55) : 0;
      state.dx = state.glitch * (Math.sin(t * 91) * 16 + Math.sin(t * 37) * 7) * s;
      state.spacing = state.glitch * 2;
    }
    return state;
  }

  function visibleText(text, animation, rtl, progress) {
    if (animation !== "typewriter" || progress >= 1) return text;
    if (rtl) {
      var words = String(text).split(/\s+/);
      var count = Math.ceil(words.length * progress);
      return words.slice(0, Math.max(1, count)).join(" ");
    }
    var n = Math.max(1, Math.ceil(String(text).length * progress));
    return String(text).slice(0, n);
  }

  function drawWithTransform(ctx, params, w, h, draw) {
    var posX = Number(params.posX) || 0;
    var posY = Number(params.posY) || 0;
    var titleScale = params.titleScale == null ? 1 : Number(params.titleScale);
    if (!isFinite(titleScale) || titleScale <= 0) titleScale = 1;
    var rotation = (Number(params.titleRotation) || 0) * Math.PI / 180;
    if (!posX && !posY && titleScale === 1 && !rotation) { draw(); return; }
    ctx.save();
    ctx.translate(w / 2 + posX * w, h / 2 + posY * h);
    ctx.rotate(rotation);
    ctx.scale(titleScale, titleScale);
    ctx.translate(-w / 2, -h / 2);
    draw();
    ctx.restore();
  }

  function drawTitle(ctx, item, params, time, opts) {
    var w = opts.width, h = opts.height;
    var layout = item.layout;
    var anim = titleAnimation(item.animation, clamp(time / Math.max(0.2, item.duration), 0, 1), params.intensity);
    var title = String(params.title == null ? "" : params.title);
    var subtitle = String(params.subtitle == null ? "" : params.subtitle);
    var rtl = rtlFor(params, title + " " + subtitle);
    var align = params.align || (item.params && item.params.align) || (rtl ? "right" : "left");
    if (params.script === "rtl") align = align === "center" ? "center" : "right";
    if (params.script === "ltr" && rtl === false && layout !== "cinematic-center") align = align === "center" ? "center" : "left";

    var scale = Math.min(w, h) / 720;
    var baseSize = Math.max(28, Math.min(w * 0.095, (params.fontSize || 1) * 108 * scale * (layout === "lower-third" || layout === "corporate-strap" ? 0.62 : 1)));
    if (params.aspect === "9:16") baseSize = Math.min(baseSize, w * 0.14);
    if (params.aspect === "1:1") baseSize = Math.min(baseSize, w * 0.13);
    var subtitleSize = Math.max(12, baseSize * (layout === "lower-third" ? 0.26 : 0.24));
    var margin = w * 0.075;
    var maxWidth = w - margin * 2;

    ctx.save();
    ctx.globalAlpha = 1;
    ctx.filter = "none";
    ctx.textBaseline = "alphabetic";

    if (layout === "cinematic-credits") {
      var creditsY = h * 0.34;
      var creditsText = visibleText(title, item.animation, rtl, anim.textProgress);
      var creditsStyle = styleFor(ctx, item, params, w / 2 - maxWidth / 2, creditsY - baseSize, maxWidth, baseSize * 2, "cinematic-credits");
      var creditsRule = Math.min(maxWidth * 0.22, w * 0.14);
      ctx.fillStyle = rgba(params.accent, 0.8 * anim.alpha);
      ctx.fillRect(w / 2 - creditsRule / 2, creditsY - baseSize * 1.05, creditsRule, Math.max(1, w * 0.0015));
      setText(ctx, item, params, baseSize * 0.78, item.style.weight);
      var creditsLines = wrapLines(ctx, creditsText, maxWidth * 0.82, 2);
      applyShadow(ctx, creditsStyle.shadow, creditsStyle.shadowBlur, params);
      ctx.fillStyle = creditsStyle.fill;
      drawLines(ctx, item, params, creditsLines, w / 2, creditsY, baseSize * 0.78, 1.1, "center", creditsStyle.fill, {
        alpha: anim.alpha,
        blur: anim.blur,
        spacing: anim.spacing,
        stroke: creditsStyle.stroke,
        strokeWidth: creditsStyle.strokeWidth
      });
      ctx.shadowBlur = 0;
      setText(ctx, item, params, subtitleSize, 500);
      ctx.fillStyle = rgba(params.color, 0.72);
      drawLines(ctx, item, params,
        wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), maxWidth * 0.7, 1),
        w / 2, creditsY + baseSize * 0.78 * 1.75, subtitleSize, 1.1, "center", rgba(params.color, 0.72),
        { alpha: Math.min(1, anim.alpha * 1.1) });
      ctx.fillStyle = rgba(params.accent, 0.45 * anim.alpha);
      ctx.fillRect(w / 2 - creditsRule / 2, creditsY + baseSize * 0.78 * 2.05, creditsRule, Math.max(1, w * 0.001));
      ctx.restore();
      return;
    }

    if (layout === "documentary-strap") {
      var strapY = h * 0.76;
      var strapW = Math.min(maxWidth * 0.72, w * 0.6);
      var strapBar = Math.max(3, w * 0.005);
      var strapX = rtl ? w - margin : margin;
      if (params.panel !== false) {
        ctx.fillStyle = "rgba(5,6,10,.62)";
        ctx.fillRect(rtl ? strapX - strapW - 18 : strapX - 18, strapY - baseSize * 1.18, strapW + 36, baseSize * 2.25);
      }
      ctx.fillStyle = rgba(params.accent, 0.95 * anim.alpha);
      ctx.fillRect(rtl ? strapX - strapBar : strapX, strapY - baseSize * 0.92, strapBar, baseSize * 1.82);
      var strapTextX = rtl ? strapX - strapBar - 12 : strapX + strapBar + 12;
      setText(ctx, item, params, baseSize * 0.8, item.style.weight);
      var strapStyle = styleFor(ctx, item, params, rtl ? strapTextX - strapW : strapTextX, strapY - baseSize, strapW, baseSize * 2, "documentary-strap");
      applyShadow(ctx, strapStyle.shadow, strapStyle.shadowBlur, params);
      ctx.fillStyle = strapStyle.fill;
      drawLines(ctx, item, params,
        wrapLines(ctx, visibleText(title, item.animation, rtl, anim.textProgress), strapW - 24, 1),
        strapTextX, strapY, baseSize * 0.8, 1.05, rtl ? "right" : "left", strapStyle.fill,
        { alpha: anim.alpha, blur: anim.blur, spacing: anim.spacing, stroke: strapStyle.stroke, strokeWidth: strapStyle.strokeWidth });
      ctx.shadowBlur = 0;
      setText(ctx, item, params, subtitleSize, 500);
      ctx.fillStyle = rgba(params.color, 0.7);
      drawLines(ctx, item, params,
        wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), strapW - 24, 1),
        strapTextX, strapY + baseSize * 0.72, subtitleSize, 1.1, rtl ? "right" : "left", rgba(params.color, 0.7),
        { alpha: Math.min(1, anim.alpha * 1.15) });
      ctx.restore();
      return;
    }

    if (layout === "lower-third" || layout === "corporate-strap") {
      var boxW = w * 0.58;
      var boxH = Math.max(74, h * 0.19);
      var boxX = rtl ? w - margin - boxW : margin;
      var boxY = h * 0.69;
      if (params.panel !== false) {
        ctx.fillStyle = "rgba(5,6,10,.72)";
        ctx.strokeStyle = rgba(params.accent, 0.55);
        ctx.lineWidth = Math.max(1, w / 1000);
        roundRect(ctx, boxX, boxY, boxW, boxH, Math.max(0, w * 0.004));
        ctx.fill();
        ctx.stroke();
      }
      if (params.accentBar !== false) {
        ctx.fillStyle = params.accent;
        var barW = Math.max(3, w * 0.0045);
        ctx.fillRect(rtl ? boxX + boxW - barW : boxX, boxY, barW, boxH);
      }
      var tx = rtl ? boxX + boxW - 22 : boxX + 22;
      setText(ctx, item, params, baseSize * 0.66, item.style.weight);
      var titleLines = wrapLines(ctx, visibleText(title, item.animation, rtl, anim.textProgress), boxW - 44, 1);
      var tStyle = styleFor(ctx, item, params, tx, boxY, boxW, boxH, "lower-third");
      ctx.fillStyle = tStyle.fill;
      applyShadow(ctx, tStyle.shadow, tStyle.shadowBlur, params);
      drawLines(ctx, item, params, titleLines, tx, boxY + boxH * 0.47, baseSize * 0.66, 1.05, align, tStyle.fill, { alpha: anim.alpha, blur: anim.blur });
      ctx.shadowBlur = 0;
      setText(ctx, item, params, subtitleSize, 500);
      ctx.fillStyle = rgba(params.color, 0.7);
      var subLines = wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), boxW - 44, 1);
      drawLines(ctx, item, params, subLines, tx, boxY + boxH * 0.78, subtitleSize, 1.1, align, rgba(params.color, 0.7), { alpha: Math.min(1, anim.alpha * 1.2) });
      ctx.restore();
      return;
    }

    if (layout === "arabic-rtl") {
      var x = w - margin;
      var y = h * 0.48;
      setText(ctx, item, params, baseSize, item.style.weight);
      var lines = wrapLines(ctx, visibleText(title, item.animation, rtl, anim.textProgress), maxWidth, 2);
      var style = styleFor(ctx, item, params, x - maxWidth, y - baseSize, maxWidth, baseSize * 2, "arabic-rtl");
      ctx.save();
      applyShadow(ctx, style.shadow, style.shadowBlur, params);
      ctx.fillStyle = style.fill;
      if (anim.reveal < 1) {
        ctx.beginPath();
        ctx.rect(0, h * 0.24, w, h * 0.52 * anim.reveal);
        ctx.clip();
      }
      drawLines(ctx, item, params, lines, x, y, baseSize, 1.16, "right", style.fill, { alpha: anim.alpha, blur: anim.blur, spacing: anim.spacing });
      ctx.restore();
      ctx.fillStyle = params.accent;
      ctx.fillRect(w - margin - 72 * scale, y + baseSize * 0.38, 72 * scale, 2.5 * scale);
      setText(ctx, item, params, subtitleSize, 500);
      var sub = wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), maxWidth, 1);
      drawLines(ctx, item, params, sub, x, y + baseSize * 1.1, subtitleSize, 1.1, "right", rgba(params.color, 0.72), { alpha: anim.alpha });
      ctx.restore();
      return;
    }

    var centerX = layout === "cinematic-center" || layout === "split-frame" || layout === "outline-frame" || layout === "neon-sign" || layout === "gold-foil" || layout === "metallic-3d";
    var textAlign = centerX ? "center" : (rtl ? "right" : "left");
    var textX = centerX ? w / 2 : (rtl ? w - margin : margin);
    var titleY = layout === "split-frame" ? h * 0.38 : h * 0.5;
    if (layout === "editorial-serif") titleY = h * 0.56;
    if (layout === "stacked-block") titleY = h * 0.58;
    if (layout === "grid-modern") titleY = h * 0.5;
    if (layout === "outline-frame") titleY = h * 0.48;

    var effectiveAlign = textAlign;
    var titleStyle = styleFor(ctx, item, params, textX - maxWidth / 2, titleY - baseSize, maxWidth, baseSize * 2, layout);
    setText(ctx, item, params, baseSize, item.style.weight);
    var titleLines = wrapLines(ctx, visibleText(title, item.animation, rtl, anim.textProgress), maxWidth, layout === "stacked-block" ? 2 : 2);

    var scaleX = 1, scaleY = anim.scaleY;
    ctx.save();
    ctx.translate(textX + anim.dx, titleY + anim.dy);
    ctx.scale(anim.scale * scaleX, anim.scale * scaleY);
    ctx.rotate((anim.rotate || 0) * Math.PI / 180);
    ctx.translate(-textX, -titleY);
    if (anim.reveal < 1) {
      ctx.beginPath();
      ctx.rect(0, h * 0.08, w, h * 0.84 * anim.reveal);
      ctx.clip();
    }
    applyShadow(ctx, titleStyle.shadow, titleStyle.shadowBlur, params);
    ctx.fillStyle = titleStyle.fill;
    var titleBox = drawLines(ctx, item, params, titleLines, textX, titleY, baseSize, 1.05, effectiveAlign, titleStyle.fill, {
      alpha: anim.alpha,
      blur: anim.blur,
      spacing: anim.spacing,
      stroke: titleStyle.stroke,
      strokeWidth: titleStyle.strokeWidth
    });
    ctx.shadowBlur = 0;
    ctx.restore();

    if (anim.glitch > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = anim.glitch * 0.5;
      ctx.fillStyle = "#ff315f";
      ctx.textAlign = textAlign;
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.font = fontOf(item, baseSize, item.style.weight, params);
      titleLines.forEach(function (line, i) { ctx.fillText(line, textX + anim.glitch * 10, titleY + i * baseSize * 1.05); });
      ctx.fillStyle = "#38d9ff";
      ctx.globalAlpha = anim.glitch * 0.4;
      titleLines.forEach(function (line, i) { ctx.fillText(line, textX - anim.glitch * 8, titleY + i * baseSize * 1.05); });
      ctx.restore();
    }

    if (layout === "cinematic-center") {
      ctx.fillStyle = params.accent;
      var ruleW = Math.min(titleBox.width * 0.45, w * 0.16);
      ctx.fillRect(w / 2 - ruleW / 2, titleY + 22 * scale, ruleW, Math.max(1.5, 2 * scale));
    }
    if (layout === "split-frame") {
      ctx.strokeStyle = rgba(params.accent, 0.75);
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(margin, h * 0.5);
      ctx.lineTo(w - margin, h * 0.5);
      ctx.stroke();
    }
    if (layout === "outline-frame") {
      ctx.strokeStyle = rgba(params.accent, 0.65);
      ctx.lineWidth = Math.max(1, 2.5 * scale);
      ctx.strokeRect(margin, h * 0.15, w - margin * 2, h * 0.7);
      ctx.strokeStyle = "rgba(255,255,255,.14)";
      ctx.strokeRect(margin + 10, h * 0.15 + 10, w - margin * 2 - 20, h * 0.7 - 20);
    }
    if (layout === "stacked-block") {
      ctx.fillStyle = rgba(params.accent, 0.16);
      ctx.fillRect(margin - 18, titleY - baseSize * 1.55, titleBox.width + 36, baseSize * 2.15);
    }
    if (layout === "grid-modern") {
      ctx.strokeStyle = rgba(params.accent, 0.2);
      ctx.lineWidth = 1;
      for (var gx = margin; gx < w - margin; gx += Math.max(40, w / 12)) {
        ctx.beginPath(); ctx.moveTo(gx, h * 0.18); ctx.lineTo(gx, h * 0.82); ctx.stroke();
      }
      ctx.strokeRect(margin - 4, h * 0.18, w - margin * 2 + 8, h * 0.64);
    }

    setText(ctx, item, params, subtitleSize, 500);
    var subAlign = effectiveAlign;
    var subX = centerX ? w / 2 : textX;
    var subY = titleY + baseSize * (1.12 + Math.max(0, titleLines.length - 1) * 0.92);
    if (layout === "editorial-serif") {
      var serif = styleFor(ctx, item, params, textX - maxWidth / 2, subY - 20, maxWidth, 40, "editorial-serif");
      ctx.fillStyle = rgba(params.color, 0.7);
      drawLines(ctx, item, params, wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), maxWidth, 1), subX, subY, subtitleSize, 1.1, subAlign, rgba(params.color, 0.7), { alpha: anim.alpha });
      ctx.fillStyle = params.accent;
      ctx.fillRect(rtl ? w - margin - 90 * scale : margin, subY - 34 * scale, 90 * scale, 2 * scale);
    } else if (layout === "gold-foil" || layout === "metallic-3d" || layout === "neon-sign") {
      var ornament = params.accent;
      ctx.fillStyle = ornament;
      var ox = w / 2;
      ctx.fillRect(ox - 60 * scale, subY - 28 * scale, 120 * scale, 1.5 * scale);
      ctx.fillStyle = rgba(params.color, 0.7);
      drawLines(ctx, item, params, wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), maxWidth, 1), subX, subY, subtitleSize, 1.1, subAlign, rgba(params.color, 0.7), { alpha: anim.alpha });
    } else {
      drawLines(ctx, item, params, wrapLines(ctx, visibleText(subtitle, "none", rtl, 1), maxWidth, 1), subX, subY, subtitleSize, 1.1, subAlign, rgba(params.color, 0.72), { alpha: anim.alpha });
    }

    var brandText = params.brand || "NOOR MOTION PRO";
    setText(ctx, item, params, Math.max(10, 13 * scale), 600);
    ctx.fillStyle = rgba(params.color, 0.42);
    ctx.textAlign = "left";
    ctx.direction = "ltr";
    if (layout === "editorial-serif" || layout === "grid-modern") {
      ctx.fillText(String(brandText).toUpperCase(), margin, h - margin * 0.8);
    } else {
      ctx.fillText(String(brandText).toUpperCase(), margin, margin * 1.2);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ *
   * Transitions
   * ------------------------------------------------------------------ */
  function drawSceneWithMotion(ctx, scene, motion, localTime, w, h) {
    var pose = core.motionAt(motion, localTime);
    ctx.save();
    ctx.translate(w / 2 + pose.x * w, h / 2 + pose.y * h);
    ctx.rotate(pose.rotation * Math.PI / 180);
    ctx.scale(pose.scale, pose.scale);
    ctx.translate(-w / 2, -h / 2);
    ctx.globalAlpha = pose.opacity;
    ctx.drawImage(scene, 0, 0, w, h);
    ctx.restore();
  }

  function drawTransition(ctx, item, params, time, opts) {
    var w = opts.width, h = opts.height;
    var t = clamp(time / Math.max(0.2, Number(params.duration) || item.duration), 0, 1);
    var scenesObj = scenes();
    var lookA = data.LOOKS[1];
    var lookB = data.LOOKS[2];
    var a = scenesObj.getSceneCanvas(lookA, "Shot A", 1, false);
    var b = scenesObj.getSceneCanvas(lookB, "Shot B", 2, false);
    var pair = data.buildTransitionMotions(item, params, 6, 6);
    var localA = 6 - pair.duration + t * pair.duration;
    var localB = t * pair.duration;
    var family = item.family;

    ctx.save();
    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);

    if (family === "3d-roll") {
      var rollDir = params.direction || "left";
      var rollSign = (rollDir === "right" || rollDir === "down") ? -1 : 1;
      var squeeze = Math.max(0.02, Math.cos(t * Math.PI / 2));
      var grow = Math.max(0.02, Math.sin(t * Math.PI / 2));
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rollSign * t * Math.PI * 0.08);
      ctx.scale(squeeze, 1);
      ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(a, 0, 0, w, h);
      ctx.restore();
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-rollSign * (1 - t) * Math.PI * 0.08);
      ctx.scale(grow, 1);
      ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(b, 0, 0, w, h);
      ctx.restore();
      ctx.fillStyle = "rgba(255,196,120," + (0.55 * Math.sin(t * Math.PI)) + ")";
      var rollEdge = w / 2 + (rollDir === "right" ? -1 : 1) * w * 0.5 * (1 - t) * 0.12;
      ctx.fillRect(rollEdge, 0, Math.max(1, w * 0.004), h);
      ctx.restore();
      drawPreviewChrome(ctx, w, h, "transitions", item, opts);
      return;
    }

    ctx.save();
    if (family === "blur") {
      var blurAmt = Math.sin(t * Math.PI) * 18 * (params.intensity || 1);
      ctx.filter = "blur(" + blurAmt + "px)";
    }
    if (family === "wipe" || family === "iris" || family === "luma") {
      ctx.drawImage(a, 0, 0, w, h);
    } else {
      drawSceneWithMotion(ctx, a, pair.outgoing, localA, w, h);
    }
    ctx.restore();

    if (family === "wipe" || family === "luma") {
      var dir = params.direction || "center";
      ctx.save();
      ctx.beginPath();
      if (dir === "left") ctx.rect(w - w * t, 0, w * t, h);
      else if (dir === "right") ctx.rect(0, 0, w * t, h);
      else if (dir === "up") ctx.rect(0, h - h * t, w, h * t);
      else if (dir === "down") ctx.rect(0, 0, w, h * t);
      else {
        var rw = w * t, rh = h * t;
        ctx.rect(w / 2 - rw / 2, h / 2 - rh / 2, rw, rh);
      }
      ctx.clip();
      ctx.drawImage(b, 0, 0, w, h);
      ctx.restore();
    } else if (family === "iris") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.max(1, Math.hypot(w, h) * 0.55 * t), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(b, 0, 0, w, h);
      ctx.restore();
    } else {
      if (family === "blur") ctx.filter = "blur(" + (1 - t) * 18 * (params.intensity || 1) + "px)";
      drawSceneWithMotion(ctx, b, pair.incoming, localB, w, h);
      ctx.filter = "none";
    }

    if (family === "glitch" && t > 0.08 && t < 0.92) {
      var intensity = (params.intensity || 1) * Math.sin(t * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (var i = 0; i < 7; i++) {
        var yy = ((i * 0.137 + t * 0.7) % 1) * h;
        var hh = Math.max(2, (6 + (i % 3) * 7) * intensity);
        var offset = Math.sin(t * 80 + i * 3) * 26 * intensity;
        ctx.globalAlpha = 0.16 * intensity;
        ctx.drawImage(a, offset, yy, w, hh, 0, yy, w, hh);
        ctx.fillStyle = i % 2 ? "rgba(255,49,95,.45)" : "rgba(56,217,255,.45)";
        ctx.fillRect(0, yy, w, Math.max(1, hh * 0.12));
      }
      ctx.restore();
    }

    if (family === "light") {
      var flash = Math.sin(t * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      var lg = ctx.createRadialGradient(w * 0.7, h * 0.3, 10, w * 0.7, h * 0.3, w * 0.75);
      lg.addColorStop(0, "rgba(255,240,210," + (0.85 * flash) + ")");
      lg.addColorStop(0.35, "rgba(255,190,110," + (0.3 * flash) + ")");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (family === "film-burn") {
      var burn = Math.sin(t * Math.PI) * (params.intensity || 1);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      var burnGradient = ctx.createRadialGradient(w * (0.3 + 0.4 * t), h * 0.42, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
      burnGradient.addColorStop(0, "rgba(255,196,120," + (0.55 * burn) + ")");
      burnGradient.addColorStop(0.5, "rgba(255,84,24," + (0.2 * burn) + ")");
      burnGradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = burnGradient;
      ctx.fillRect(0, 0, w, h);
      for (var bdot = 0; bdot < 28; bdot++) {
        var bx = ((bdot * 73) % 100) / 100 * w;
        var by = ((bdot * 131) % 100) / 100 * h;
        ctx.fillStyle = "rgba(255,214,150," + (0.22 * burn) + ")";
        ctx.beginPath();
        ctx.arc(bx, by, (2 + (bdot % 4)) * w / 1280, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (family === "luma") {
      var lumaDir = params.direction || "center";
      var lumaPulse = Math.sin(t * Math.PI);
      ctx.fillStyle = "rgba(255,206,140," + (0.45 * lumaPulse) + ")";
      if (lumaDir === "left") ctx.fillRect(w - w * t - w * 0.004, 0, Math.max(1, w * 0.008), h);
      else if (lumaDir === "right") ctx.fillRect(w * t - w * 0.004, 0, Math.max(1, w * 0.008), h);
      else if (lumaDir === "up") ctx.fillRect(0, h - h * t - h * 0.004, w, Math.max(1, h * 0.012));
      else if (lumaDir === "down") ctx.fillRect(0, h * t - h * 0.004, w, Math.max(1, h * 0.012));
      else {
        var lw = w * t, lh = h * t;
        ctx.fillRect(w / 2 - lw / 2, h / 2 - lh / 2, lw, Math.max(1, h * 0.006));
        ctx.fillRect(w / 2 - lw / 2, h / 2 + lh / 2, lw, Math.max(1, h * 0.006));
      }
    }

    if (family === "dip-black") {
      var dip = Math.sin(t * Math.PI);
      ctx.fillStyle = "rgba(0,0,0," + (0.85 * dip) + ")";
      ctx.fillRect(0, 0, w, h);
    }

    if (family === "zoom" || family === "camera") {
      ctx.fillStyle = "rgba(255,255,255," + (Math.sin(t * Math.PI) * 0.04) + ")";
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
    drawPreviewChrome(ctx, w, h, "transitions", item, opts);
  }

  /* ------------------------------------------------------------------ *
   * Effects
   * ------------------------------------------------------------------ */
  function noiseCanvas(w, h, seed) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w / 2));
    c.height = Math.max(1, Math.round(h / 2));
    var g = c.getContext("2d");
    var img = g.createImageData(c.width, c.height);
    var v = seed >>> 0;
    for (var i = 0; i < img.data.length; i += 4) {
      v = (v * 1664525 + 1013904223) >>> 0;
      var n = (v >>> 24);
      img.data[i] = n; img.data[i + 1] = n; img.data[i + 2] = n; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function drawEffect(ctx, item, params, time, opts) {
    var w = opts.width, h = opts.height;
    var effect = item.effect;
    var style = item.style;
    var amount = clamp(Number(params.amount) || 0, 0, 2);
    var radius = clamp(Number(params.radius) || 0.5, 0, 2);
    var angle = Number(params.angle) || 0;
    var sceneObj = scenes();
    var look = data.LOOKS[style === "cool" ? 5 : style === "warm" ? 0 : style === "neon" ? 2 : 1];
    var scene = sceneObj.getSceneCanvas(look, "Effect Plate", 0, false);
    var base = document.createElement("canvas");
    base.width = w; base.height = h;
    var b = base.getContext("2d");
    b.drawImage(scene, 0, 0, w, h);

    ctx.save();
    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    ctx.filter = "none";

    if (effect === "blur") {
      ctx.filter = "blur(" + (amount * 18 * (w / 1280)) + "px)";
      ctx.drawImage(base, 0, 0);
      ctx.filter = "none";
    } else if (effect === "motion-blur") {
      var steps = 9;
      var dx = Math.cos(angle * Math.PI / 180) * amount * 36 * (w / 1280);
      var dy = Math.sin(angle * Math.PI / 180) * amount * 36 * (w / 1280);
      for (var i = 0; i < steps; i++) {
        var k = i / (steps - 1) - 0.5;
        ctx.globalAlpha = 0.6 / steps;
        ctx.drawImage(base, dx * k, dy * k);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(base, 0, 0);
    }

    if (effect === "glow") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.4 + amount * 0.35;
      ctx.filter = "blur(" + (10 + radius * 24) + "px)";
      ctx.drawImage(base, 0, 0);
      ctx.filter = "none";
      var gl = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w * 0.55);
      gl.addColorStop(0, rgba(params.color, 0.2 * amount));
      gl.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (effect === "grain") {
      var grain = noiseCanvas(w, h, Math.floor(time * 30) + item.id.length * 7907);
      ctx.save();
      ctx.globalAlpha = 0.12 + amount * 0.35;
      ctx.globalCompositeOperation = "overlay";
      ctx.drawImage(grain, 0, 0, w, h);
      ctx.restore();
    } else if (effect === "vignette") {
      var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.2 + radius * 0.15), w / 2, h / 2, Math.max(w, h) * 0.7);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(0.7, "rgba(0,0,0," + (amount * 0.4) + ")");
      vg.addColorStop(1, "rgba(0,0,0," + (0.3 + amount * 0.55) + ")");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    } else if (effect === "rgb-split" || effect === "chromatic") {
      var off = amount * (w / 1280) * (effect === "chromatic" ? 8 : 22);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.28;
      ctx.drawImage(base, -off, 0);
      ctx.drawImage(base, off, 0);
      ctx.fillStyle = "rgba(255,40,80,.12)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(30,210,255,.12)";
      ctx.fillRect(off, 0, w, h);
      ctx.restore();
    } else if (effect === "lens-flare") {
      var fx = w * (0.5 + Math.cos(angle * Math.PI / 180) * 0.36);
      var fy = h * (0.5 + Math.sin(angle * Math.PI / 180) * 0.28);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, w * 0.35 * (0.5 + amount));
      fg.addColorStop(0, rgba(params.color, 0.9));
      fg.addColorStop(0.15, rgba(params.color, 0.45));
      fg.addColorStop(0.5, rgba(params.color, 0.12));
      fg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, h);
      for (var f = 0; f < 6; f++) {
        var fr = (f + 1) * w * 0.035 * (0.5 + amount);
        ctx.globalAlpha = 0.12 + (f % 2) * 0.05;
        ctx.strokeStyle = rgba(params.color, 0.4);
        ctx.lineWidth = Math.max(1, w * 0.002);
        ctx.beginPath();
        ctx.arc(fx, fy, fr * 2.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (effect === "light-rays") {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.translate(w * 0.68, h * 0.26);
      ctx.rotate(angle * Math.PI / 180);
      for (var r = 0; r < 9; r++) {
        var a1 = (r / 9) * Math.PI * 2;
        var a2 = a1 + 0.1 + (r % 3) * 0.03;
        ctx.globalAlpha = (0.035 + (r % 4) * 0.015) * amount;
        ctx.fillStyle = params.color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a1) * w, Math.sin(a1) * h);
        ctx.lineTo(Math.cos(a2) * w, Math.sin(a2) * h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (effect === "cinematic-grade") {
      ctx.save();
      ctx.globalCompositeOperation = "soft-light";
      var cg = ctx.createLinearGradient(0, 0, 0, h);
      cg.addColorStop(0, rgba("#ff9d5c", 0.38 * amount));
      cg.addColorStop(0.5, "rgba(0,0,0,0)");
      cg.addColorStop(1, rgba("#1f7e86", 0.45 * amount));
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = rgba("#ffffff", 0.08 * amount);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    /* subtle scanline / plate finish */
    ctx.save();
    ctx.globalAlpha = 0.035;
    ctx.fillStyle = "#000";
    for (var sy = 0; sy < h; sy += 4) ctx.fillRect(0, sy, w, 1);
    ctx.restore();
    ctx.restore();
    drawPreviewChrome(ctx, w, h, "effects", item, opts);
  }

  /* ------------------------------------------------------------------ *
   * Motion graphics
   * ------------------------------------------------------------------ */
  function drawGraphic(ctx, item, params, time, opts) {
    var w = opts.width, h = opts.height;
    var t = clamp(time / Math.max(0.4, item.duration), 0, 1);
    var e = easeOut(t);
    var style = item.style;
    var accent = params.accent || "#ffb45e";
    var color = params.color || "#ffffff";
    var deep = params.deep || "#101822";
    var rtl = rtlFor(params, (params.title || "") + " " + (params.subtitle || ""));
    var scale = Math.min(w, h) / 720;
    var margin = Math.min(w, h) * 0.075;
    var title = params.title || "NOOR";
    var subtitle = params.subtitle || "";
    var brand = params.brand || "NOOR MOTION";

    ctx.save();
    if (params.background !== false) {
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, deep);
      bg.addColorStop(0.65, mix(deep, "#000000", 0.45));
      bg.addColorStop(1, "#040509");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      var glow = ctx.createRadialGradient(w * 0.72, h * 0.28, 10, w * 0.72, h * 0.28, w * 0.6);
      glow.addColorStop(0, rgba(accent, 0.34));
      glow.addColorStop(0.45, rgba(accent, 0.08));
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,255,255,.05)";
      for (var gx = 0; gx < w; gx += Math.max(30, w / 18)) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
    } else {
      ctx.clearRect(0, 0, w, h);
    }

    var template = item.template;
    ctx.textBaseline = "alphabetic";

    function textBlock(text, x, y, size, weight, align, colorVal, alpha) {
      var family = params.fontFamily ||
        (style === "editorial" || style === "luxury" ? "Georgia, serif" : '"Segoe UI", Arial, sans-serif');
      ctx.font = String(params.fontWeight || weight || 600) + " " + Math.round(size) + "px " + family;
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.textAlign = align;
      ctx.globalAlpha = alpha == null ? e : alpha;
      ctx.fillStyle = colorVal;
      ctx.fillText(text, x, y);
      if (params.outline) {
        ctx.strokeStyle = params.outlineColor || accent;
        ctx.lineWidth = Number(params.outlineWidth) || 2;
        ctx.strokeText(text, x, y);
      }
      ctx.globalAlpha = 1;
    }

    if (template === "intro") {
      textBlock(brand.toUpperCase(), margin, margin * 1.5, 13 * scale, 600, rtl ? "right" : "left", rgba(color, 0.55), 1);
      ctx.strokeStyle = rgba(accent, 0.75 * e);
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(margin, h * 0.4);
      ctx.lineTo(margin + (w * 0.24) * e, h * 0.4);
      ctx.stroke();
      textBlock(title, rtl ? w - margin : margin, h * 0.53, Math.min(w * 0.1, 94 * scale), 700, rtl ? "right" : "left", color, e);
      textBlock(subtitle, rtl ? w - margin : margin, h * 0.6, 15 * scale, 500, rtl ? "right" : "left", rgba(color, 0.68), e);
      ctx.fillStyle = accent;
      ctx.globalAlpha = e;
      ctx.fillRect(rtl ? w - margin - 70 * scale : margin, h * 0.66, 70 * scale, 2 * scale);
      ctx.globalAlpha = 1;
    } else if (template === "outro") {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(0.94 + e * 0.06, 0.94 + e * 0.06);
      textBlock(brand.toUpperCase(), 0, -20 * scale, 30 * scale, 700, "center", color, e);
      textBlock(subtitle || "THANKS FOR WATCHING", 0, 28 * scale, 14 * scale, 500, "center", rgba(color, 0.72), e);
      ctx.strokeStyle = rgba(accent, 0.8);
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(-40 * scale, 48 * scale);
      ctx.lineTo(40 * scale, 48 * scale);
      ctx.stroke();
      ctx.restore();
      textBlock("@noor.motion", w / 2, h - margin, 12 * scale, 500, "center", rgba(color, 0.5), 1);
    } else if (template === "logo") {
      ctx.save();
      ctx.translate(w / 2, h * 0.44);
      ctx.rotate((1 - e) * -0.25);
      ctx.scale(0.5 + e * 0.5, 0.5 + e * 0.5);
      ctx.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 3;
        var px = Math.cos(a) * 54 * scale;
        var py = Math.sin(a) * 54 * scale;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = rgba(accent, 0.2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5 * scale;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '800 ' + Math.round(50 * scale) + 'px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = "center";
      ctx.direction = "ltr";
      ctx.fillText("N", 0, 18 * scale);
      ctx.restore();
      textBlock(title, w / 2, h * 0.63, Math.min(w * 0.08, 58 * scale), 700, "center", color, e);
      textBlock(subtitle, w / 2, h * 0.69, 13 * scale, 500, "center", rgba(color, 0.6), e);
    } else if (template === "lower-third") {
      var bw = w * 0.58, bh = h * 0.17, bx = rtl ? w - margin - bw : margin, by = h * 0.7;
      ctx.fillStyle = "rgba(5,6,10,.72)";
      ctx.globalAlpha = e;
      roundRect(ctx, bx, by, bw, bh, 3 * scale);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.fillRect(rtl ? bx + bw - 4 * scale : bx, by, 4 * scale, bh);
      textBlock(title, rtl ? bx + bw - 22 * scale : bx + 22 * scale, by + bh * 0.44, 32 * scale, 700, rtl ? "right" : "left", color, e);
      textBlock(subtitle, rtl ? bx + bw - 22 * scale : bx + 22 * scale, by + bh * 0.77, 12 * scale, 500, rtl ? "right" : "left", rgba(color, 0.65), e);
    } else if (template === "story" || template === "square" || template === "quote") {
      var isQuote = template === "quote";
      if (isQuote) {
        textBlock("“", margin, h * 0.3, 90 * scale, 700, "left", rgba(accent, 0.7), e);
        ctx.font = '600 ' + Math.round(34 * scale) + 'px Georgia, serif';
        ctx.direction = rtl ? "rtl" : "ltr";
        ctx.textAlign = rtl ? "right" : "left";
        ctx.fillStyle = color;
        ctx.globalAlpha = e;
        var lines = wrapLines(ctx, params.title || "Light tells what words cannot", w - margin * 2, 4);
        lines.forEach(function (line, i) { ctx.fillText(line, rtl ? w - margin : margin, h * 0.42 + i * 44 * scale); });
        ctx.globalAlpha = 1;
        textBlock(subtitle || "— NOOR", rtl ? w - margin : margin, h * 0.42 + lines.length * 44 * scale + 28 * scale, 14 * scale, 500, rtl ? "right" : "left", rgba(color, 0.6), e);
      } else {
        ctx.fillStyle = rgba(accent, 0.16);
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.28, w * 0.28 * e, 0, Math.PI * 2);
        ctx.fill();
        textBlock(brand.toUpperCase(), margin, margin * 1.4, 12 * scale, 600, rtl ? "right" : "left", rgba(color, 0.55), 1);
        textBlock(title, rtl ? w - margin : margin, h * 0.58, Math.min(w * 0.15, 72 * scale), 800, rtl ? "right" : "left", color, e);
        textBlock(subtitle, rtl ? w - margin : margin, h * 0.66, 14 * scale, 500, rtl ? "right" : "left", rgba(color, 0.7), e);
        textBlock(template === "story" ? (rtl ? "اسحب للأعلى" : "SWIPE UP") : "@noor.motion", w / 2, h - margin, 12 * scale, 600, "center", accent, e);
      }
    } else if (template === "infographic") {
      textBlock(title, rtl ? w - margin : margin, h * 0.3, 34 * scale, 700, rtl ? "right" : "left", color, e);
      textBlock(subtitle, rtl ? w - margin : margin, h * 0.36, 12 * scale, 500, rtl ? "right" : "left", rgba(color, 0.6), e);
      var vals = [0.82, 0.64, 0.91, 0.48];
      vals.forEach(function (v, i) {
        var bx2 = margin + i * (w - margin * 2) / 4;
        var barH = (h * 0.32) * v * e;
        ctx.fillStyle = i === 2 ? accent : rgba(color, 0.28);
        ctx.fillRect(bx2, h * 0.76 - barH, (w - margin * 2) / 4 - 12 * scale, barH);
        textBlock(String(Math.round(v * 100)) + "%", bx2, h * 0.82, 11 * scale, 600, "left", rgba(color, 0.6), e);
      });
    } else if (template === "stat") {
      textBlock(brand.toUpperCase(), margin, margin * 1.4, 12 * scale, 600, rtl ? "right" : "left", rgba(color, 0.55), 1);
      ctx.font = '800 ' + Math.round(Math.min(w * 0.25, 160 * scale)) + 'px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = accent;
      ctx.textAlign = rtl ? "right" : "left";
      ctx.direction = rtl ? "rtl" : "ltr";
      ctx.globalAlpha = e;
      var num = Math.round((Number(params.value) || 87) * e);
      ctx.fillText(String(num) + "%", rtl ? w - margin : margin, h * 0.56);
      ctx.globalAlpha = 1;
      textBlock(title, rtl ? w - margin : margin, h * 0.66, 30 * scale, 700, rtl ? "right" : "left", color, e);
      textBlock(subtitle, rtl ? w - margin : margin, h * 0.72, 13 * scale, 500, rtl ? "right" : "left", rgba(color, 0.6), e);
      ctx.strokeStyle = rgba(accent, 0.3);
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.arc(w - margin - 40 * scale, h * 0.3, 40 * scale, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e);
      ctx.stroke();
    } else if (template === "callout") {
      var cx = w * 0.64, cy = h * 0.42;
      textBlock(title, rtl ? w - margin : margin, h * 0.4, 36 * scale, 700, rtl ? "right" : "left", color, e);
      textBlock(subtitle, rtl ? w - margin : margin, h * 0.47, 13 * scale, 500, rtl ? "right" : "left", rgba(color, 0.65), e);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(w * 0.42, h * 0.53);
      ctx.lineTo(cx - 20 * scale, cy + 24 * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 10 * scale * e, 0, Math.PI * 2);
      ctx.fillStyle = rgba(accent, 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (template === "shape-burst") {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      for (var s = 0; s < 11; s++) {
        var ang = s * Math.PI * 2 / 11 + t * 0.35;
        ctx.rotate(0.02);
        ctx.globalAlpha = 0.1 + (s % 3) * 0.05;
        ctx.fillStyle = s % 2 ? accent : color;
        ctx.beginPath();
        var rad = (70 + s * 12) * scale * e;
        ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, (5 + s) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      textBlock(brand.toUpperCase(), w / 2, h * 0.52, 26 * scale, 700, "center", color, e);
      textBlock(subtitle, w / 2, h * 0.58, 11 * scale, 500, "center", rgba(color, 0.6), e);
    } else if (template === "background-loop") {
      for (var q = 0; q < 5; q++) {
        var qx = w * (0.15 + q * 0.18) + Math.sin(t * Math.PI * 2 + q) * 40 * scale;
        var qy = h * (0.3 + (q % 3) * 0.2) + Math.cos(t * Math.PI * 2 + q * 1.3) * 30 * scale;
        var qr = (60 + q * 20) * scale;
        var grad = ctx.createRadialGradient(qx, qy, 0, qx, qy, qr);
        grad.addColorStop(0, rgba(q % 2 ? accent : color, 0.14));
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(qx, qy, qr, 0, Math.PI * 2);
        ctx.fill();
      }
      textBlock(brand.toUpperCase(), w / 2, h - margin * 0.8, 11 * scale, 600, "center", rgba(color, 0.34), 1);
    }

    ctx.restore();
    drawPreviewChrome(ctx, w, h, "graphics", item, opts);
  }

  /* ------------------------------------------------------------------ *
   * Audio waveform
   * ------------------------------------------------------------------ */
  function drawAudio(ctx, item, params, time, opts) {
    var w = opts.width, h = opts.height;
    var samples = opts.samples || [];
    var look = data.LOOKS[3];
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#11141c");
    g.addColorStop(1, "#05060a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    var glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.6);
    glow.addColorStop(0, "rgba(255,180,94,.12)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,.42)";
    ctx.font = '600 ' + Math.round(w * 0.018) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "left";
    ctx.direction = "ltr";
    ctx.fillText(item.name.toUpperCase(), w * 0.06, h * 0.16);
    ctx.fillStyle = "rgba(255,255,255,.28)";
    ctx.font = '500 ' + Math.round(w * 0.011) + 'px "Segoe UI", Arial, sans-serif';
    ctx.fillText(item.category.toUpperCase() + "  ·  " + item.variant.toUpperCase(), w * 0.06, h * 0.2);

    var waveTop = h * 0.3, waveBottom = h * 0.78;
    var mid = (waveTop + waveBottom) / 2;
    var maxAmp = (waveBottom - waveTop) / 2;
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    ctx.lineWidth = 1;
    for (var line = 0; line < 5; line++) {
      var y = waveTop + line * (waveBottom - waveTop) / 4;
      ctx.beginPath(); ctx.moveTo(w * 0.06, y); ctx.lineTo(w * 0.94, y); ctx.stroke();
    }
    var count = Math.max(1, Math.min(320, samples.length));
    var step = samples.length / count;
    for (var i = 0; i < count; i++) {
      var start = Math.floor(i * step);
      var end = Math.floor((i + 1) * step);
      var peak = 0;
      for (var s = start; s < end; s++) peak = Math.max(peak, Math.abs(samples[s] || 0));
      var x = w * 0.06 + i * (w * 0.88) / count;
      var amp = Math.max(1, peak * maxAmp);
      var active = samples.length ? (i / count) <= (time / Math.max(0.1, item.duration)) : false;
      ctx.strokeStyle = active ? "#ffb45e" : "rgba(255,255,255,.28)";
      ctx.lineWidth = Math.max(1, (w * 0.88) / count * 0.55);
      ctx.beginPath();
      ctx.moveTo(x, mid - amp);
      ctx.lineTo(x, mid + amp);
      ctx.stroke();
    }
    var px = w * 0.06 + clamp(time / Math.max(0.1, item.duration), 0, 1) * w * 0.88;
    ctx.strokeStyle = "#ffb45e";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, waveTop - 12); ctx.lineTo(px, waveBottom + 12); ctx.stroke();
    ctx.fillStyle = "#ffb45e";
    ctx.beginPath(); ctx.arc(px, waveTop - 12, 4, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = '600 ' + Math.round(w * 0.013) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(time.toFixed(2) + "s / " + item.duration.toFixed(2) + "s", w * 0.94, h * 0.88);
    drawPreviewChrome(ctx, w, h, "audio", item, opts);
  }

  /* ------------------------------------------------------------------ *
   * Public render entry
   * ------------------------------------------------------------------ */
  function render(ctx, module, item, params, time, opts) {
    opts = opts || {};
    var w = opts.width || 1280;
    var h = opts.height || 720;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (module === "titles" || module === "graphics" || module === "effects") {
      var lookId = params.look || ((item && item.style && item.style.id) === "neon" ? "violet" : "amber");
      var look = data.look(lookId);
      if (module === "titles" || module === "graphics") {
        if (opts.preview && !opts.alphaPreview) drawStudioBackdrop(ctx, w, h, look, opts.checker ? "checker" : null);
        else if (!opts.preview && module === "titles" && params.background) drawStudioBackdrop(ctx, w, h, look, null);
      }
    }
    if (module === "titles") {
      drawWithTransform(ctx, params, w, h, function () {
        drawTitle(ctx, item, params, time, { width: w, height: h, preview: opts.preview, aspect: params.aspect, fps: opts.fps });
      });
    } else if (module === "transitions") drawTransition(ctx, item, params, time, { width: w, height: h, preview: opts.preview, aspect: "16:9", fps: opts.fps });
    else if (module === "effects") drawEffect(ctx, item, params, time, { width: w, height: h, preview: opts.preview, aspect: "16:9", fps: opts.fps });
    else if (module === "graphics") {
      drawWithTransform(ctx, params, w, h, function () {
        drawGraphic(ctx, item, params, time, { width: w, height: h, preview: opts.preview, aspect: params.aspect, fps: opts.fps });
      });
    } else if (module === "audio") drawAudio(ctx, item, params, time, { width: w, height: h, preview: opts.preview, aspect: "16:9", fps: opts.fps, samples: opts.samples });
    ctx.restore();
  }

  function drawEffectOverlay(ctx, item, params, time, w, h) {
    var effect = item.effect;
    var amount = clamp(Number(params.amount) || 0, 0, 2);
    var radius = clamp(Number(params.radius) || 0.5, 0, 2);
    var angle = Number(params.angle) || 0;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    if (effect === "grain") {
      var grain = noiseCanvas(w, h, Math.floor(time * 30) + item.id.length * 7907);
      ctx.globalAlpha = 0.12 + amount * 0.35;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(grain, 0, 0, w, h);
    } else if (effect === "vignette") {
      var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.2 + radius * 0.15), w / 2, h / 2, Math.max(w, h) * 0.7);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(0.7, "rgba(0,0,0," + (amount * 0.4) + ")");
      vg.addColorStop(1, "rgba(0,0,0," + (0.3 + amount * 0.55) + ")");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    } else if (effect === "lens-flare") {
      var fx = w * (0.5 + Math.cos(angle * Math.PI / 180) * 0.36);
      var fy = h * (0.5 + Math.sin(angle * Math.PI / 180) * 0.28);
      ctx.globalCompositeOperation = "screen";
      var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, w * 0.35 * (0.5 + amount));
      fg.addColorStop(0, rgba(params.color, 0.9));
      fg.addColorStop(0.18, rgba(params.color, 0.42));
      fg.addColorStop(0.55, rgba(params.color, 0.1));
      fg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, h);
    } else if (effect === "light-rays") {
      ctx.globalCompositeOperation = "screen";
      ctx.translate(w * 0.68, h * 0.26);
      ctx.rotate(angle * Math.PI / 180);
      for (var r = 0; r < 9; r++) {
        var a1 = (r / 9) * Math.PI * 2;
        var a2 = a1 + 0.1 + (r % 3) * 0.03;
        ctx.globalAlpha = (0.035 + (r % 4) * 0.015) * amount;
        ctx.fillStyle = params.color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a1) * w, Math.sin(a1) * h);
        ctx.lineTo(Math.cos(a2) * w, Math.sin(a2) * h);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTransitionOverlay(ctx, item, params, time, width, height) {
    var w = width, h = height;
    var duration = Math.max(0.2, Number(params.duration) || item.duration || 1);
    var t = clamp(time / duration, 0, 1);
    var pulse = Math.sin(Math.PI * t);
    var intensity = clamp(Number(params.intensity) || 1, 0, 2);
    var family = item.family;
    ctx.clearRect(0, 0, w, h);
    if (!pulse) return false;
    ctx.save();
    if (family === "light" || family === "blur" || family === "film-burn") {
      var glow = ctx.createRadialGradient(w * (0.2 + 0.6 * t), h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
      glow.addColorStop(0, "rgba(255,235,205," + (0.55 * pulse * intensity) + ")");
      glow.addColorStop(0.4, "rgba(255,180,94," + (0.25 * pulse * intensity) + ")");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    } else if (family === "glitch") {
      for (var i = 0; i < 18; i++) {
        var gy = ((i * 53 + Math.floor(t * 40) * 11) % 100) / 100 * h;
        var gh = Math.max(2, h * 0.012);
        ctx.fillStyle = i % 3 === 0
          ? "rgba(255,49,95," + (0.35 * pulse * intensity) + ")"
          : "rgba(56,217,255," + (0.28 * pulse * intensity) + ")";
        ctx.fillRect(Math.sin(i * 1.7 + t * 9) * w * 0.08, gy, w, gh);
      }
    } else if (family === "whip" || family === "spin") {
      var dir = data.dirVector(params.direction || "left");
      if (!dir || (!dir.x && !dir.y)) dir = { x: 1, y: 0 };
      ctx.strokeStyle = "rgba(255,255,255," + (0.35 * pulse * intensity) + ")";
      ctx.lineWidth = Math.max(1, w / 320);
      for (var s = 0; s < 24; s++) {
        if (family === "whip") {
          var yy = (s / 24) * h;
          var len = w * (0.1 + 0.25 * pulse) * (0.4 + ((s * 37) % 100) / 100);
          ctx.beginPath();
          ctx.moveTo(w / 2 - dir.x * len / 2, yy);
          ctx.lineTo(w / 2 + dir.x * len / 2, yy);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, Math.min(w, h) * (0.12 + s * 0.012), 0, Math.PI * 2 * pulse);
          ctx.stroke();
        }
      }
    } else if (family === "camera") {
      var vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(0,0,0," + (0.5 * pulse * intensity) + ")");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.restore();
      return false;
    }
    ctx.restore();
    return true;
  }

  function renderTransitionOverlayFrame(item, params, time, width, height) {
    var canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    var drawn = drawTransitionOverlay(canvas.getContext("2d"), item, params, time, width, height);
    return drawn ? canvas : null;
  }

  function renderOverlayFrame(item, params, time, width, height) {
    var canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    drawEffectOverlay(canvas.getContext("2d"), item, params, time, width, height);
    return canvas;
  }

  function renderExportFrame(module, item, params, time, width, height, options) {
    var canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext("2d");
    render(ctx, module, item, params, time, {
      width: width,
      height: height,
      preview: false,
      aspect: options && options.aspect,
      fps: options && options.fps,
      samples: options && options.samples
    });
    return canvas;
  }

  NOOR.studioRender = {
    render: render,
    renderExportFrame: renderExportFrame,
    renderOverlayFrame: renderOverlayFrame,
    renderTransitionOverlayFrame: renderTransitionOverlayFrame,
    drawTitle: drawTitle,
    drawTransition: drawTransition,
    drawEffect: drawEffect,
    drawGraphic: drawGraphic,
    drawAudio: drawAudio,
    drawStudioBackdrop: drawStudioBackdrop,
    isArabic: isArabic,
    rtlFor: rtlFor,
    wrapLines: wrapLines,
    titleAnimation: titleAnimation
  };
})(typeof window !== "undefined" ? window : this);
