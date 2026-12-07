/* Noor Motion Pro — asset export helpers.
 * Builds numbered PNG sequences, store-only ZIP archives and WAV downloads
 * entirely in JavaScript. Works in the browser preview; UXP asset writes are
 * handled by the Premiere host.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function u16(view, offset, value) { view.setUint16(offset, value, true); }
  function u32(view, offset, value) { view.setUint32(offset, value, true); }

  function bytesFromBase64(base64) {
    var clean = String(base64 || "").replace(/^data:[^,]+,/, "");
    if (global.atob) {
      var binary = atob(clean);
      var out = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
      return out;
    }
    /* Pure JS fallback (UXP). */
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var lookup = {};
    for (var c = 0; c < chars.length; c++) lookup[chars[c]] = c;
    var len = clean.length;
    var pad = clean.charAt(len - 2) === "=" ? 2 : clean.charAt(len - 1) === "=" ? 1 : 0;
    var size = Math.floor(len * 3 / 4) - pad;
    var bytes = new Uint8Array(size);
    var p = 0;
    for (var j = 0; j < len; j += 4) {
      var a = lookup[clean[j]] || 0;
      var b = lookup[clean[j + 1]] || 0;
      var cc = lookup[clean[j + 2]] || 0;
      var d = lookup[clean[j + 3]] || 0;
      if (p < size) bytes[p++] = (a << 2) | (b >> 4);
      if (p < size) bytes[p++] = ((b & 15) << 4) | (cc >> 2);
      if (p < size) bytes[p++] = ((cc & 3) << 6) | d;
    }
    return bytes;
  }

  function slug(text) {
    return String(text || "noor").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "noor";
  }

  function makeZip(files) {
    var now = new Date();
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
    var dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    var encoder = global.TextEncoder ? new TextEncoder() : null;
    function nameBytes(name) {
      if (encoder) return encoder.encode(name);
      var out = new Uint8Array(name.length);
      for (var i = 0; i < name.length; i++) out[i] = name.charCodeAt(i) & 0xFF;
      return out;
    }

    var entries = files.map(function (file) {
      var name = nameBytes(file.name);
      var data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
      return { name: name, data: data, crc: crc32(data), offset: 0 };
    });

    var localSize = entries.reduce(function (sum, entry) {
      return sum + 30 + entry.name.length + entry.data.length;
    }, 0);
    var centralSize = entries.reduce(function (sum, entry) {
      return sum + 46 + entry.name.length;
    }, 0);
    var total = localSize + centralSize + 22;
    var buffer = new ArrayBuffer(total);
    var view = new DataView(buffer);
    var bytes = new Uint8Array(buffer);
    var offset = 0;

    entries.forEach(function (entry) {
      entry.offset = offset;
      u32(view, offset, 0x04034b50);
      u16(view, offset + 4, 20);
      u16(view, offset + 6, 0);
      u16(view, offset + 8, 0);
      u16(view, offset + 10, dosTime);
      u16(view, offset + 12, dosDate);
      u32(view, offset + 14, entry.crc);
      u32(view, offset + 18, entry.data.length);
      u32(view, offset + 22, entry.data.length);
      u16(view, offset + 26, entry.name.length);
      u16(view, offset + 28, 0);
      offset += 30;
      bytes.set(entry.name, offset);
      offset += entry.name.length;
      bytes.set(entry.data, offset);
      offset += entry.data.length;
    });

    var centralStart = offset;
    entries.forEach(function (entry) {
      u32(view, offset, 0x02014b50);
      u16(view, offset + 4, 20);
      u16(view, offset + 6, 20);
      u16(view, offset + 8, 0);
      u16(view, offset + 10, 0);
      u16(view, offset + 12, dosTime);
      u16(view, offset + 14, dosDate);
      u32(view, offset + 16, entry.crc);
      u32(view, offset + 20, entry.data.length);
      u32(view, offset + 24, entry.data.length);
      u16(view, offset + 28, entry.name.length);
      u16(view, offset + 30, 0);
      u16(view, offset + 32, 0);
      u16(view, offset + 34, 0);
      u16(view, offset + 36, 0);
      u32(view, offset + 38, 0);
      u32(view, offset + 42, entry.offset);
      offset += 46;
      bytes.set(entry.name, offset);
      offset += entry.name.length;
    });

    u32(view, offset, 0x06054b50);
    u16(view, offset + 4, 0);
    u16(view, offset + 6, 0);
    u16(view, offset + 8, entries.length);
    u16(view, offset + 10, entries.length);
    u32(view, offset + 12, offset - centralStart);
    u32(view, offset + 16, centralStart);
    u16(view, offset + 20, 0);
    return new Uint8Array(buffer);
  }

  function canvasBytes(canvas) {
    var dataUrl = canvas.toDataURL("image/png");
    return bytesFromBase64(dataUrl);
  }

  function renderPngFrames(module, item, params, options) {
    options = options || {};
    var fps = options.fps || 30;
    var duration = options.duration || item.duration || 3;
    var width = options.width || 1280;
    var height = options.height || 720;
    var maxFrames = options.maxFrames || 240;
    var format = options.format === "jpeg" ? "jpeg" : "png";
    var extension = format === "jpeg" ? ".jpg" : ".png";
    var frames = [];
    var count = Math.min(maxFrames, Math.max(2, Math.round(duration * fps)));
    for (var i = 0; i < count; i++) {
      var time = (i / fps);
      var canvas = NOOR.studioRender.renderExportFrame(module, item, params, time, width, height, {
        fps: fps,
        aspect: options.aspect,
        samples: options.samples
      });
      frames.push({
        index: i + 1,
        name: options.name + "_" + String(i + 1).padStart(4, "0") + extension,
        dataUrl: canvas.toDataURL(format === "jpeg" ? "image/jpeg" : "image/png", format === "jpeg" ? 0.92 : undefined)
      });
    }
    return frames;
  }

  function framesToZip(frames, folder) {
    return makeZip(frames.map(function (frame) {
      return {
        name: (folder ? folder + "/" : "") + frame.name,
        data: bytesFromBase64(frame.dataUrl)
      };
    }));
  }

  function download(filename, bytes, mime) {
    if (!global.Blob || !global.URL) return { ok: false, error: "Downloads are unavailable in this host." };
    var blob = new Blob([bytes], { type: mime || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (error) { /* noop */ }
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 2000);
    return { ok: true, filename: filename, bytes: bytes.length };
  }

  NOOR.studioExport = {
    crc32: crc32,
    makeZip: makeZip,
    bytesFromBase64: bytesFromBase64,
    canvasBytes: canvasBytes,
    renderPngFrames: renderPngFrames,
    framesToZip: framesToZip,
    download: download,
    slug: slug
  };
})(typeof window !== "undefined" ? window : this);
