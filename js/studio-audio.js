/* Noor Motion Pro — procedural sound design engine.
 * Generates deterministic PCM sound effects, previews them in the browser and
 * writes real 16-bit WAV files for export / Premiere import.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var SAMPLE_RATE = 48000;
  var cache = {};
  var audioContext = null;

  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function attackDecay(t, attack, release) {
    if (t < attack) return t / attack;
    if (t > 1 - release) return Math.max(0, (1 - t) / release);
    return 1;
  }
  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function generate(type, variant, params) {
    var duration = clamp(Number(params.duration) || 1, 0.05, 12);
    var pitch = clamp(Number(params.pitch) || 1, 0.35, 2.5);
    var intensity = clamp(Number(params.intensity) || 1, 0.1, 2);
    var width = clamp(Number(params.width) == null ? 0.7 : Number(params.width), 0, 1);
    var volumeDb = clamp(Number(params.volumeDb) == null ? 0 : Number(params.volumeDb), -60, 12);
    var fadeIn = clamp(Number(params.fadeIn) || 0, 0, duration);
    var fadeOut = clamp(Number(params.fadeOut) || 0, 0, duration);
    var fadeCurve = params.fadeCurve === "smooth" || params.fadeCurve === "exponential" ? params.fadeCurve : "linear";
    function shapeFade(x) {
      var v = clamp(x, 0, 1);
      if (fadeCurve === "smooth") return v * v * (3 - 2 * v);
      if (fadeCurve === "exponential") return v * v;
      return v;
    }
    var key = type + "|" + variant + "|" + duration.toFixed(2) + "|" + pitch.toFixed(3) + "|" + intensity.toFixed(3) +
      "|" + width.toFixed(2) + "|" + volumeDb.toFixed(2) + "|" + fadeIn.toFixed(3) + "|" + fadeOut.toFixed(3) +
      "|" + fadeCurve;
    if (cache[key]) return cache[key];

    var length = Math.max(64, Math.floor(duration * SAMPLE_RATE));
    var out = new Float32Array(length);
    var rand = mulberry((type.charCodeAt(0) * 7919 + variant.charCodeAt(0) * 104729 + 17) >>> 0);
    var low = 0, band = 0, low2 = 0;

    function addNoise(index, amount, bright) {
      var n = rand() * 2 - 1;
      low += (n - low) * (0.02 + bright * 0.2);
      band += (n - band) * (0.004 + bright * 0.05);
      out[index] += (low * (1 - bright) + band * bright) * amount;
    }
    function addSine(index, freq, amount, phase) {
      out[index] += Math.sin(index / SAMPLE_RATE * Math.PI * 2 * freq + (phase || 0)) * amount;
    }

    for (var i = 0; i < length; i++) {
      var t = i / length;
      var sec = i / SAMPLE_RATE;
      var env;
      if (type === "whoosh" || type === "swoosh" || type === "transition") {
        env = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 1.5) * intensity;
        var center = (type === "swoosh" ? 0.22 : 0.1) + smoothstep(t) * (type === "transition" ? 0.5 : 0.14);
        var bright = clamp(center + Math.sin(t * Math.PI) * 0.15, 0, 1);
        addNoise(i, env * 1.15, bright);
        if (type === "transition") {
          addSine(i, (180 + t * 900) * pitch, env * 0.16, 0.4);
          addNoise(i, env * 0.4, 0.65);
        }
        if (type === "swoosh") addSine(i, (420 + Math.sin(t * Math.PI) * 260) * pitch, env * 0.06);
      } else if (type === "impact") {
        env = Math.exp(-t * 7.5) * intensity;
        var thump = Math.sin(2 * Math.PI * (72 - t * 38) * sec * pitch) * Math.exp(-t * 5.2);
        out[i] += thump * 0.72 * intensity;
        addNoise(i, env * 0.55, 0.25);
        if (t < 0.06) addNoise(i, (1 - t / 0.06) * 0.55 * intensity, 0.8);
      } else if (type === "riser") {
        env = Math.pow(clamp(t, 0, 1), 1.25) * (t > 0.94 ? (1 - t) / 0.06 : 1) * intensity;
        var f = (120 + Math.pow(t, 2.2) * 2600) * pitch;
        addSine(i, f, env * 0.22, 0.2);
        addSine(i, f * 1.5, env * 0.08);
        addNoise(i, env * (0.12 + t * 0.32), 0.6);
      } else if (type === "hit") {
        env = Math.exp(-t * 4.2) * intensity;
        addSine(i, 52 * pitch, env * 0.55);
        addSine(i, 104 * pitch, env * 0.18);
        addSine(i, 780 * pitch, env * 0.06);
        addNoise(i, env * 0.35, 0.35);
      } else if (type === "sub-drop") {
        env = Math.exp(-t * 2.4) * intensity;
        addSine(i, (95 - t * 70) * pitch, env * 0.8);
        addSine(i, (190 - t * 140) * pitch, env * 0.12);
        if (t < 0.12) addNoise(i, (1 - t / 0.12) * 0.2, 0.2);
      } else if (type === "glitch") {
        var gate = Math.floor(t * 28) % 3 === 0 ? 1 : 0.18;
        env = Math.exp(-t * 1.8) * intensity * gate;
        addNoise(i, env * 0.55, 0.85);
        addSine(i, (240 + Math.floor(t * 40) * 37) * pitch, env * 0.14);
        if (Math.floor(t * 22) % 5 === 0) out[i] += (rand() > 0.5 ? 0.4 : -0.4) * env;
      } else if (type === "pop") {
        env = Math.exp(-t * 16) * intensity;
        addSine(i, (540 - t * 340) * pitch, env * 0.55);
        addNoise(i, env * 0.14, 0.9);
      } else if (type === "click") {
        env = Math.exp(-t * 45) * intensity;
        addNoise(i, env * 0.5, 0.95);
        addSine(i, 1200 * pitch, env * 0.1);
      } else if (type === "shimmer") {
        env = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 1.1) * intensity;
        var trem = 0.7 + Math.sin(t * Math.PI * 2 * 14) * 0.15;
        addSine(i, (880 + Math.sin(t * 9) * 80) * pitch, env * 0.1 * trem);
        addSine(i, (1320 + Math.sin(t * 7 + 1) * 110) * pitch, env * 0.07 * trem);
        addSine(i, (1760 + Math.sin(t * 5 + 2) * 150) * pitch, env * 0.05 * trem);
        addNoise(i, env * 0.04, 0.9);
      } else if (type === "drone") {
        env = Math.sin(Math.PI * clamp(t, 0, 1)) * 0.8 * intensity;
        addSine(i, (42 + Math.sin(t * 2) * 2) * pitch, env * 0.38);
        addSine(i, (84 + Math.sin(t * 3 + 1) * 3) * pitch, env * 0.14);
        addSine(i, (126 + Math.sin(t * 1.5) * 4) * pitch, env * 0.08);
        addNoise(i, env * 0.035, 0.2);
      } else if (type === "shutter") {
        var click1 = Math.exp(-t * 34);
        var click2 = t > 0.14 ? Math.exp(-(t - 0.14) * 34) : 0;
        addNoise(i, (click1 + click2) * 0.55 * intensity, 0.95);
        addSine(i, 1800 * pitch, click1 * 0.08);
        addSine(i, 2400 * pitch, click2 * 0.05);
      } else if (type === "heartbeat") {
        var beat = sec % 0.5;
        var thump = Math.exp(-beat * 16) * intensity;
        var thump2 = Math.exp(-Math.max(0, beat - 0.13) * 18) * intensity;
        addSine(i, 48 * pitch, thump * 0.7);
        addSine(i, 96 * pitch, thump * 0.18);
        addSine(i, 44 * pitch, thump2 * 0.42);
        addNoise(i, thump * 0.05, 0.2);
      } else if (type === "rain") {
        env = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.35) * intensity;
        addNoise(i, env * 0.18, 0.35);
        addNoise(i, env * 0.05, 0.85);
        addSine(i, (58 + Math.sin(t * 3) * 4) * pitch, env * 0.02);
      } else if (type === "braam") {
        var attack = smoothstep(clamp(t * 8, 0, 1));
        env = attack * Math.exp(-Math.max(0, t - 0.35) * 2.2) * intensity;
        addSine(i, 55 * pitch, env * 0.28);
        addSine(i, 110 * pitch, env * 0.16);
        addSine(i, 165 * pitch, env * 0.09);
        addSine(i, 220 * pitch, env * 0.05);
        addNoise(i, env * 0.09, 0.25);
      } else if (type.indexOf("music-") === 0) {
        var mood = type.slice(6);
        var roots = { ambient: 110, cinematic: 82.41, corporate: 130.81, lofi: 98, epic: 73.42, tension: 92.5 };
        var root = (roots[mood] || 110) * pitch;
        var step = Math.floor(sec / 0.5);
        var chordRatios = mood === "tension"
          ? [1, 1.0595, 1.4142, 1.0595]
          : mood === "epic"
            ? [1, 1.2, 1.5, 1.6]
            : [1, 1.25, 1.5, 1.25];
        var chord = chordRatios[step % chordRatios.length];
        var padEnv = smoothstep(clamp(t * 4, 0, 1)) * smoothstep(clamp((1 - t) * 4, 0, 1)) * intensity;
        addSine(i, root / 2, padEnv * 0.16);
        addSine(i, root / 2 * 1.5, padEnv * 0.07);
        addSine(i, root * chord, padEnv * 0.1, 0.3);
        addSine(i, root * chord * 1.5, padEnv * 0.05);
        if (mood === "lofi") addNoise(i, padEnv * 0.03, 0.15);
        if (mood === "tension") addSine(i, root * 1.0595, padEnv * 0.03, 1.1);
        if (mood === "corporate" || mood === "epic") {
          var pulse = Math.exp(-((sec % 0.5) / 0.5) * 5) * intensity;
          addSine(i, (mood === "epic" ? 55 : 70) * pitch, pulse * 0.18);
          addNoise(i, pulse * 0.06, 0.4);
        }
        if (mood === "epic" && t > 0.6) {
          addSine(i, root * 2, (t - 0.6) * 0.12 * intensity);
        }
      } else {
        env = Math.sin(Math.PI * clamp(t, 0, 1)) * intensity;
        addNoise(i, env * 0.2, 0.5);
      }
    }

    /* Smooth edges, normalize, optional width via subtle short delay on the
     * right channel is applied later by the WAV encoder (kept mono here). */
    var fade = Math.min(Math.floor(SAMPLE_RATE * 0.004), Math.floor(length / 2));
    for (var f = 0; f < fade; f++) {
      var k = f / fade;
      out[f] *= k;
      out[length - 1 - f] *= k;
    }
    var peak = 0;
    for (var p = 0; p < length; p++) peak = Math.max(peak, Math.abs(out[p]));
    var target = 0.9;
    if (peak > 0) {
      var gain = target / peak;
      for (var g = 0; g < length; g++) out[g] *= gain;
    }

    /* Apply user volume and fade envelope after normalization. */
    var volumeGain = Math.pow(10, volumeDb / 20);
    var fadeInSamples = Math.max(0, Math.round(fadeIn * SAMPLE_RATE));
    var fadeOutSamples = Math.max(0, Math.round(fadeOut * SAMPLE_RATE));
    for (var v = 0; v < length; v++) {
      var envelope = 1;
      if (fadeInSamples > 0 && v < fadeInSamples) envelope *= shapeFade(v / fadeInSamples);
      if (fadeOutSamples > 0 && v > length - fadeOutSamples) envelope *= shapeFade((length - v) / fadeOutSamples);
      out[v] = clamp(out[v] * volumeGain * envelope, -1, 1);
    }
    var result = { samples: out, sampleRate: SAMPLE_RATE, duration: duration, width: width, volumeDb: volumeDb, fadeIn: fadeIn, fadeOut: fadeOut, fadeCurve: fadeCurve };
    cache[key] = result;
    return result;
  }

  function writeString(view, offset, text) {
    for (var i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  }

  function encodeWav(samples, sampleRate, width) {
    var sr = sampleRate || SAMPLE_RATE;
    var channels = 2;
    var bytesPerSample = 2;
    var dataLength = samples.length * channels * bytesPerSample;
    var buffer = new ArrayBuffer(44 + dataLength);
    var view = new DataView(buffer);
    writeString(view, 0, "RIFF");
    view.setUint32(4, 36 + dataLength, true);
    writeString(view, 8, "WAVE");
    writeString(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * channels * bytesPerSample, true);
    view.setUint16(32, channels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, "data");
    view.setUint32(40, dataLength, true);
    var offset = 44;
    var delay = Math.max(1, Math.round(sr * 0.0006 * (width == null ? 0.7 : width)));
    for (var i = 0; i < samples.length; i++) {
      var left = clamp(samples[i], -1, 1);
      var right = clamp(samples[Math.max(0, i - delay)] * 0.92, -1, 1);
      view.setInt16(offset, left * 32767, true);
      view.setInt16(offset + 2, right * 32767, true);
      offset += 4;
    }
    return new Uint8Array(buffer);
  }

  function toBase64(bytes) {
    var binary = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return global.btoa ? btoa(binary) : null;
  }

  function peaks(samples, count) {
    var out = [];
    var n = count || 180;
    var step = Math.max(1, samples.length / n);
    for (var i = 0; i < n; i++) {
      var start = Math.floor(i * step);
      var end = Math.min(samples.length, Math.floor((i + 1) * step));
      var peak = 0;
      for (var s = start; s < end; s++) peak = Math.max(peak, Math.abs(samples[s]));
      out.push(peak);
    }
    return out;
  }

  function getContext() {
    if (audioContext) return audioContext;
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    try { audioContext = new Ctx(); } catch (error) { audioContext = null; }
    return audioContext;
  }

  var activeSource = null;
  function stop() {
    if (activeSource) {
      try { activeSource.stop(); } catch (error) { /* already stopped */ }
      activeSource = null;
    }
  }

  function play(type, variant, params, onEnded) {
    var ctx = getContext();
    if (!ctx) return Promise.resolve({ ok: false, error: "Web Audio is not available in this host." });
    stop();
    var sound = generate(type, variant, params);
    var buffer = ctx.createBuffer(1, sound.samples.length, sound.sampleRate);
    buffer.getChannelData(0).set(sound.samples);
    var source = ctx.createBufferSource();
    source.buffer = buffer;
    var gain = ctx.createGain();
    gain.gain.value = 0.85;
    var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = clamp((params.pan == null ? 0 : params.pan), -1, 1);
    source.connect(gain);
    if (pan) gain.connect(pan), pan.connect(ctx.destination);
    else gain.connect(ctx.destination);
    if (ctx.state === "suspended") ctx.resume();
    source.onended = function () { if (onEnded) onEnded(); };
    source.start();
    activeSource = source;
    return Promise.resolve({ ok: true, duration: sound.duration });
  }

  NOOR.studioAudio = {
    SAMPLE_RATE: SAMPLE_RATE,
    generate: generate,
    encodeWav: encodeWav,
    toBase64: toBase64,
    peaks: peaks,
    play: play,
    stop: stop,
    isAvailable: function () { return !!getContext(); }
  };
})(typeof window !== "undefined" ? window : this);
