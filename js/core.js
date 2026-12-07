/* Noor Motion Pro — motion engine, preset library and native keyframe mapping.
 * Pure JavaScript: shared by the browser preview and the Premiere UXP host.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};

  /* ------------------------------------------------------------------ *
   * Math helpers
   * ------------------------------------------------------------------ */
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function round(value, decimals) {
    var factor = Math.pow(10, decimals == null ? 3 : decimals);
    return Math.round(value * factor) / factor;
  }

  function isFiniteNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  /* ------------------------------------------------------------------ *
   * Easings. Every easing maps 0 -> 0 and 1 -> 1.
   * These are used by the browser preview. Premiere receives bezier
   * interpolation plus explicit overshoot keyframes where needed.
   * ------------------------------------------------------------------ */
  var EASINGS = {
    linear: function (t) { return t; },
    smooth: function (t) { return t * t * (3 - 2 * t); },
    easeIn: function (t) { return t * t * t; },
    easeOut: function (t) { return 1 - Math.pow(1 - t, 3); },
    easeInOut: function (t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    },
    expoOut: function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); },
    snap: function (t) { return 1 - Math.pow(1 - t, 6); },
    backOut: function (t) {
      var c1 = 1.70158;
      var c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    bounceOut: function (t) {
      var n1 = 7.5625;
      var d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
      if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
      t -= 2.625 / d1;
      return n1 * t * t + 0.984375;
    },
    elasticOut: function (t) {
      if (t === 0 || t === 1) return t;
      var c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
  };

  var EASING_OPTIONS = [
    { id: "auto", label: "Auto (preset)" },
    { id: "linear", label: "Linear" },
    { id: "smooth", label: "Smooth" },
    { id: "easeIn", label: "Ease In" },
    { id: "easeOut", label: "Ease Out" },
    { id: "easeInOut", label: "Ease In-Out" },
    { id: "expoOut", label: "Expo Out" },
    { id: "snap", label: "Snap" },
    { id: "backOut", label: "Back" },
    { id: "bounceOut", label: "Bounce" },
    { id: "elasticOut", label: "Elastic" }
  ];

  var CATEGORIES = [
    { id: "all", label: "All" },
    { id: "entrance", label: "Entrance" },
    { id: "exit", label: "Exit" },
    { id: "emphasis", label: "Emphasis" },
    { id: "camera", label: "Camera" },
    { id: "pro", label: "Pro Camera" },
    { id: "titles", label: "Titles" },
    { id: "loops", label: "Loops" },
    { id: "custom", label: "Custom" }
  ];

  var CATEGORY_LABELS = {
    entrance: "Entrance",
    exit: "Exit",
    emphasis: "Emphasis",
    camera: "Camera",
    pro: "Pro Camera",
    titles: "Titles",
    loops: "Loops",
    custom: "Custom"
  };

  var DIRECTION_VECTORS = {
    left: { x: 1, y: 0 },
    right: { x: -1, y: 0 },
    up: { x: 0, y: 1 },
    down: { x: 0, y: -1 }
  };

  var ALL_DIRECTIONS = ["left", "right", "up", "down"];

  /* ------------------------------------------------------------------ *
   * Keyframe helpers
   * ------------------------------------------------------------------ */
  function key(t, values, ease) {
    var out = { t: t, ease: ease || "smooth" };
    for (var k in values) {
      if (Object.prototype.hasOwnProperty.call(values, k)) out[k] = values[k];
    }
    return out;
  }

  function directionIsValid(direction, allowed) {
    if (!allowed) return direction === "left";
    return allowed.indexOf(direction) !== -1;
  }

  /* ------------------------------------------------------------------ *
   * Preset library
   *
   * Each preset returns normalized tracks:
   *   position: [{ t, x, y, ease }]   x/y are fractions of frame size
   *   scale:    [{ t, value }]       1 = 100%
   *   rotation: [{ t, value }]       degrees
   *   opacity:  [{ t, value }]       0..1
   *
   * The engine applies intensity, delay, duration and easing overrides.
   * ------------------------------------------------------------------ */
  var PRESETS = [
    /* ---------------------------- Entrance ---------------------------- */
    {
      id: "fade-in", name: "Fade In", category: "entrance", duration: 0.6,
      blurb: "Clean opacity ramp", tags: "fade opacity soft intro",
      build: function () {
        return { tracks: { opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")] } };
      }
    },
    {
      id: "rise-in", name: "Rise In", category: "entrance", duration: 0.7,
      blurb: "Lift up with a fade", tags: "rise up lift intro",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0.1 }), key(1, { x: 0, y: 0 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "drop-in", name: "Drop In", category: "entrance", duration: 0.7,
      blurb: "Fall into place", tags: "drop down fall intro",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: -0.12 }), key(1, { x: 0, y: 0 }, "easeOut")],
          scale: [key(0, { value: 1.04 }), key(1, { value: 1 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "slide-in", name: "Slide In", category: "entrance", duration: 0.65,
      blurb: "Glide in from the side", tags: "slide push side intro",
      directions: ALL_DIRECTIONS,
      build: function (p) {
        return { tracks: {
          position: [key(0, { x: p.dir.x * 0.18, y: p.dir.y * 0.18 }), key(1, { x: 0, y: 0 }, "easeOut")],
          opacity: [key(0, { value: 0.4 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pop-in", name: "Pop In", category: "entrance", duration: 0.6,
      blurb: "Scale overshoot entrance", tags: "pop scale spring intro",
      build: function () {
        return { tracks: {
          scale: [
            key(0, { value: 0.55 }),
            key(0.7, { value: 1.06 }, "easeOut"),
            key(1, { value: 1 }, "easeInOut")
          ],
          opacity: [key(0, { value: 0 }), key(0.35, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "zoom-in", name: "Zoom In", category: "entrance", duration: 0.8,
      blurb: "Push in from deep space", tags: "zoom scale intro cinematic",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.35 }), key(1, { value: 1 }, "expoOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "whip-in", name: "Whip In", category: "entrance", duration: 0.45,
      blurb: "Fast lateral slam", tags: "whip fast slide intro energy",
      directions: ALL_DIRECTIONS,
      build: function (p) {
        return { tracks: {
          position: [
            key(0, { x: p.dir.x * 0.45, y: p.dir.y * 0.45 }),
            key(1, { x: 0, y: 0 }, "snap")
          ],
          rotation: [key(0, { value: p.dir.x * -5 }), key(1, { value: 0 }, "snap")],
          scale: [key(0, { value: 1.1 }), key(1, { value: 1 }, "snap")],
          opacity: [key(0, { value: 0.35 }), key(0.45, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "unfold", name: "Unfold", category: "entrance", duration: 0.8,
      blurb: "Tilt open into frame", tags: "unfold tilt rotate intro elegant",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.82 }), key(1, { value: 1 }, "easeOut")],
          rotation: [key(0, { value: -9 }), key(1, { value: 0 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "spin-in", name: "Spin In", category: "entrance", duration: 0.9,
      blurb: "Rotate into frame", tags: "spin rotate intro",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: -180 }), key(1, { value: 0 }, "easeOut")],
          scale: [key(0, { value: 0.6 }), key(1, { value: 1 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(0.5, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "drift-in", name: "Drift In", category: "entrance", duration: 1.1,
      blurb: "Slow diagonal drift", tags: "drift slow float intro ambient",
      build: function () {
        return { tracks: {
          position: [key(0, { x: -0.06, y: 0.04 }), key(1, { x: 0, y: 0 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeInOut")]
        } };
      }
    },

    /* ------------------------------ Exit ------------------------------ */
    {
      id: "fade-out", name: "Fade Out", category: "exit", duration: 0.5,
      blurb: "Clean opacity falloff", tags: "fade opacity soft outro",
      build: function () {
        return { tracks: { opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")] } };
      }
    },
    {
      id: "sink-out", name: "Sink Out", category: "exit", duration: 0.6,
      blurb: "Drop away and fade", tags: "sink down drop outro",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: 0.1 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "lift-out", name: "Lift Out", category: "exit", duration: 0.6,
      blurb: "Rise away and fade", tags: "lift up outro",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: -0.12 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "slide-out", name: "Slide Out", category: "exit", duration: 0.55,
      blurb: "Exit to the side", tags: "slide push outro",
      directions: ALL_DIRECTIONS,
      build: function (p) {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(1, { x: p.dir.x * -0.18, y: p.dir.y * -0.18 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "pop-out", name: "Pop Out", category: "exit", duration: 0.55,
      blurb: "Grow then vanish", tags: "pop scale outro",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(0.25, { value: 1.05 }, "easeOut"), key(1, { value: 0.55 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "zoom-out", name: "Zoom Out", category: "exit", duration: 0.7,
      blurb: "Blow past camera", tags: "zoom scale outro cinematic",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.4 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "whip-out", name: "Whip Out", category: "exit", duration: 0.4,
      blurb: "Fast lateral exit", tags: "whip fast slide outro energy",
      directions: ALL_DIRECTIONS,
      build: function (p) {
        return { tracks: {
          position: [
            key(0, { x: 0, y: 0 }),
            key(1, { x: p.dir.x * -0.45, y: p.dir.y * -0.45 }, "snap")
          ],
          rotation: [key(0, { value: 0 }), key(1, { value: p.dir.x * 5 }, "snap")],
          opacity: [key(0, { value: 1 }), key(0.6, { value: 0.25 }, "easeIn")]
        } };
      }
    },
    {
      id: "spin-out", name: "Spin Out", category: "exit", duration: 0.8,
      blurb: "Rotate away", tags: "spin rotate outro",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: 0 }), key(1, { value: 180 }, "easeIn")],
          scale: [key(0, { value: 1 }), key(1, { value: 0.6 }, "easeIn")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")]
        } };
      }
    },

    /* --------------------------- Emphasis ----------------------------- */
    {
      id: "punch", name: "Punch", category: "emphasis", duration: 0.45,
      blurb: "Quick impact accent", tags: "punch scale hit beat",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(0.35, { value: 1.09 }, "easeOut"), key(0.7, { value: 0.99 }), key(1, { value: 1 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pulse", name: "Pulse", category: "emphasis", duration: 0.9,
      blurb: "Two-beat scale pulse", tags: "pulse scale beat",
      build: function () {
        return { tracks: {
          scale: [
            key(0, { value: 1 }), key(0.25, { value: 1.06 }, "easeOut"),
            key(0.5, { value: 1 }, "easeInOut"), key(0.75, { value: 1.06 }, "easeOut"),
            key(1, { value: 1 }, "easeInOut")
          ]
        } };
      }
    },
    {
      id: "shake", name: "Shake", category: "emphasis", duration: 0.5,
      blurb: "Camera shake burst", tags: "shake impact hit energy",
      build: function () {
        return { tracks: {
          position: [
            key(0, { x: 0, y: 0 }), key(0.12, { x: 0.018, y: -0.012 }, "linear"),
            key(0.26, { x: -0.02, y: 0.013 }, "linear"), key(0.4, { x: 0.014, y: -0.009 }, "linear"),
            key(0.56, { x: -0.01, y: 0.006 }, "linear"), key(0.76, { x: 0.005, y: -0.003 }, "linear"),
            key(1, { x: 0, y: 0 }, "linear")
          ],
          rotation: [key(0, { value: 0 }), key(0.2, { value: -0.8 }), key(0.45, { value: 0.6 }), key(0.7, { value: -0.3 }), key(1, { value: 0 }, "linear")]
        } };
      }
    },
    {
      id: "wiggle", name: "Wiggle", category: "emphasis", duration: 0.8,
      blurb: "Organic handheld energy", tags: "wiggle handheld organic",
      build: function () {
        return { tracks: {
          position: [
            key(0, { x: 0, y: 0 }), key(0.16, { x: 0.008, y: 0.01 }), key(0.32, { x: -0.009, y: 0.004 }),
            key(0.48, { x: 0.006, y: -0.009 }), key(0.64, { x: -0.007, y: -0.004 }),
            key(0.8, { x: 0.004, y: 0.007 }), key(1, { x: 0, y: 0 })
          ],
          rotation: [key(0, { value: 0 }), key(0.25, { value: 0.5 }), key(0.5, { value: -0.45 }), key(0.75, { value: 0.3 }), key(1, { value: 0 }, "linear")]
        } };
      }
    },
    {
      id: "heartbeat", name: "Heartbeat", category: "emphasis", duration: 0.8,
      blurb: "Double thump accent", tags: "heartbeat beat scale",
      build: function () {
        return { tracks: {
          scale: [
            key(0, { value: 1 }), key(0.14, { value: 1.08 }, "easeOut"), key(0.28, { value: 1 }, "easeInOut"),
            key(0.42, { value: 1.05 }, "easeOut"), key(0.58, { value: 1 }, "easeInOut"), key(1, { value: 1 })
          ]
        } };
      }
    },
    {
      id: "bounce", name: "Bounce", category: "emphasis", duration: 0.8,
      blurb: "Playful vertical hop", tags: "bounce hop up fun",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(0.3, { x: 0, y: -0.075 }, "easeOut"), key(0.55, { x: 0, y: 0 }, "easeIn"), key(0.72, { x: 0, y: -0.028 }, "easeOut"), key(1, { x: 0, y: 0 }, "easeIn")]
        } };
      }
    },
    {
      id: "float", name: "Float", category: "emphasis", duration: 1.2,
      blurb: "Gentle vertical hover", tags: "float hover slow",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(0.5, { x: 0, y: -0.03 }, "easeInOut"), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "spin", name: "Spin", category: "emphasis", duration: 1.1,
      blurb: "Full 360° rotation", tags: "spin rotate 360",
      build: function () {
        return { tracks: { rotation: [key(0, { value: 0 }), key(1, { value: 360 }, "linear")] } };
      }
    },
    {
      id: "tilt", name: "Tilt", category: "emphasis", duration: 0.7,
      blurb: "Angular wobble", tags: "tilt rotate wobble",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: 0 }), key(0.3, { value: -3 }, "easeOut"), key(0.65, { value: 2 }, "easeInOut"), key(1, { value: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "flash", name: "Flash", category: "emphasis", duration: 0.35,
      blurb: "One-frame opacity flash", tags: "flash blink opacity",
      build: function () {
        return { tracks: {
          opacity: [key(0, { value: 1 }), key(0.3, { value: 0.45 }, "easeOut"), key(0.65, { value: 1 }, "easeIn"), key(1, { value: 1 })]
        } };
      }
    },

    /* ----------------------------- Camera ----------------------------- */
    {
      id: "ken-burns-in", name: "Ken Burns In", category: "camera", duration: 3,
      blurb: "Slow cinematic push", tags: "ken burns camera zoom push documentary",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.16 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0.018, y: -0.012 }, "easeInOut")]
        } };
      }
    },
    {
      id: "ken-burns-out", name: "Ken Burns Out", category: "camera", duration: 3,
      blurb: "Slow cinematic pull", tags: "ken burns camera zoom pull documentary",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.16 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0.018, y: -0.012 }), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pan-left", name: "Pan Left", category: "camera", duration: 2.5,
      blurb: "Horizontal camera pan", tags: "pan camera slide left",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1.12 })],
          position: [key(0, { x: 0.05, y: 0 }), key(1, { x: -0.05, y: 0 }, "linear")]
        } };
      }
    },
    {
      id: "pan-right", name: "Pan Right", category: "camera", duration: 2.5,
      blurb: "Horizontal camera pan", tags: "pan camera slide right",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1.12 })],
          position: [key(0, { x: -0.05, y: 0 }), key(1, { x: 0.05, y: 0 }, "linear")]
        } };
      }
    },
    {
      id: "tilt-up", name: "Tilt Up", category: "camera", duration: 2.5,
      blurb: "Vertical camera tilt", tags: "tilt camera up",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1.12 })],
          position: [key(0, { x: 0, y: 0.05 }), key(1, { x: 0, y: -0.05 }, "linear")]
        } };
      }
    },
    {
      id: "push-in", name: "Push In", category: "camera", duration: 2,
      blurb: "Straight camera push", tags: "camera zoom push in",
      build: function () {
        return { tracks: { scale: [key(0, { value: 1 }), key(1, { value: 1.22 }, "easeInOut")] } };
      }
    },
    {
      id: "pull-out", name: "Pull Out", category: "camera", duration: 2,
      blurb: "Straight camera pull", tags: "camera zoom pull out",
      build: function () {
        return { tracks: { scale: [key(0, { value: 1.22 }), key(1, { value: 1 }, "easeInOut")] } };
      }
    },
    {
      id: "orbit", name: "Orbit", category: "camera", duration: 3,
      blurb: "Slow parallax orbit", tags: "orbit camera parallax motion",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.1 }), key(1, { value: 1.1 })],
          position: [
            key(0, { x: 0.03, y: 0 }), key(0.25, { x: 0, y: -0.03 }, "easeInOut"),
            key(0.5, { x: -0.03, y: 0 }, "easeInOut"), key(0.75, { x: 0, y: 0.03 }, "easeInOut"),
            key(1, { x: 0.03, y: 0 }, "easeInOut")
          ]
        } };
      }
    },
    {
      id: "dutch", name: "Dutch Angle", category: "camera", duration: 2,
      blurb: "Resolve a canted frame", tags: "dutch tilt angle camera",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: -6 }), key(1, { value: 0 }, "easeInOut")],
          scale: [key(0, { value: 1.08 }), key(1, { value: 1.12 }, "easeInOut")]
        } };
      }
    },

    /* ----------------------------- Titles ----------------------------- */
    {
      id: "title-rise", name: "Title Rise", category: "titles", duration: 0.8,
      blurb: "Elegant lower-third rise", tags: "title text lower third rise",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0.08 }), key(1, { x: 0, y: 0 }, "easeOut")],
          scale: [key(0, { value: 0.98 }), key(1, { value: 1 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "title-pop", name: "Title Pop", category: "titles", duration: 0.7,
      blurb: "Bold title entrance", tags: "title text pop scale",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.7 }), key(0.65, { value: 1.05 }, "easeOut"), key(1, { value: 1 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(0.4, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "lower-third", name: "Lower Third", category: "titles", duration: 0.7,
      blurb: "Slide a name strap on", tags: "title lower third slide",
      build: function () {
        return { tracks: {
          position: [key(0, { x: -0.25, y: 0.02 }), key(1, { x: 0, y: 0 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(0.4, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "credit-roll", name: "Credit Roll", category: "titles", duration: 3,
      blurb: "Slow vertical scroll", tags: "title text credits roll scroll",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0.25 }), key(1, { x: 0, y: -0.25 }, "linear")]
        } };
      }
    },
    {
      id: "title-drop", name: "Title Drop", category: "titles", duration: 0.85,
      blurb: "Drop with a soft landing", tags: "title text drop bounce",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: -0.12 }), key(0.7, { x: 0, y: 0 }, "bounceOut"), key(1, { x: 0, y: 0 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(0.4, { value: 1 }, "easeOut")]
        } };
      }
    },

    /* ------------------------------ Loops ----------------------------- */
    {
      id: "float-loop", name: "Float Loop", category: "loops", duration: 2,
      blurb: "Seamless vertical hover", tags: "loop float hover seamless",
      build: function () {
        return { tracks: {
          position: [key(0, { x: 0, y: 0 }), key(0.5, { x: 0, y: -0.032 }, "easeInOut"), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "breathe-loop", name: "Breathe Loop", category: "loops", duration: 2.5,
      blurb: "Slow breathing scale", tags: "loop breathe scale seamless",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(0.5, { value: 1.045 }, "easeInOut"), key(1, { value: 1 }, "easeInOut")]
        } };
      }
    },
    {
      id: "sway-loop", name: "Sway Loop", category: "loops", duration: 2.5,
      blurb: "Gentle rotational sway", tags: "loop sway rotate seamless",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: 0 }), key(0.25, { value: 2.5 }, "easeInOut"), key(0.75, { value: -2.5 }, "easeInOut"), key(1, { value: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "spin-loop", name: "Spin Loop", category: "loops", duration: 2,
      blurb: "Continuous rotation", tags: "loop spin rotate seamless",
      build: function () {
        return { tracks: { rotation: [key(0, { value: 0 }), key(1, { value: 360 }, "linear")] } };
      }
    },
    {
      id: "pulse-loop", name: "Pulse Loop", category: "loops", duration: 1.5,
      blurb: "Rhythmic scale pulse", tags: "loop pulse scale seamless",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(0.5, { value: 1.055 }, "easeInOut"), key(1, { value: 1 }, "easeInOut")]
        } };
      }
    },
    {
      id: "orbit-loop", name: "Orbit Loop", category: "loops", duration: 3,
      blurb: "Seamless circular drift", tags: "loop orbit circle seamless",
      build: function () {
        return { tracks: {
          position: [
            key(0, { x: 0.025, y: 0 }), key(0.25, { x: 0, y: -0.025 }, "easeInOut"),
            key(0.5, { x: -0.025, y: 0 }, "easeInOut"), key(0.75, { x: 0, y: 0.025 }, "easeInOut"),
            key(1, { x: 0.025, y: 0 }, "easeInOut")
          ]
        } };
      }
    },

    /* --------------------------- Pro Camera --------------------------- */
    {
      id: "pro-cinematic-zoom-in", name: "Cinematic Zoom In", category: "pro", duration: 2.4,
      blurb: "Slow anamorphic push", tags: "pro cinematic zoom push camera",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.22 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0.012, y: -0.008 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-cinematic-zoom-out", name: "Cinematic Zoom Out", category: "pro", duration: 2.4,
      blurb: "Slow reveal pull", tags: "pro cinematic zoom pull camera",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.22 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0.012, y: -0.008 }), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-camera-push", name: "Smooth Camera Push", category: "pro", duration: 2.8,
      blurb: "Layered push with vertical drift", tags: "pro camera push smooth cinematic",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.04 }), key(1, { value: 1.2 }, "easeInOut")],
          position: [key(0, { x: -0.008, y: 0.012 }), key(1, { x: 0.008, y: -0.012 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: 0.6 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-pan-left", name: "Professional Pan Left", category: "pro", duration: 2.8,
      blurb: "Stabilised horizontal pan", tags: "pro pan camera left smooth",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.13 }), key(1, { value: 1.13 })],
          position: [key(0, { x: 0.055, y: 0 }), key(1, { x: -0.055, y: 0 }, "linear")]
        } };
      }
    },
    {
      id: "pro-pan-right", name: "Professional Pan Right", category: "pro", duration: 2.8,
      blurb: "Stabilised horizontal pan", tags: "pro pan camera right smooth",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.13 }), key(1, { value: 1.13 })],
          position: [key(0, { x: -0.055, y: 0 }), key(1, { x: 0.055, y: 0 }, "linear")]
        } };
      }
    },
    {
      id: "pro-cine-shake", name: "Cinematic Shake", category: "pro", duration: 1.3,
      blurb: "Controlled impact shake", tags: "pro shake impact cinematic camera",
      build: function () {
        return { tracks: {
          position: [
            key(0, { x: 0, y: 0 }), key(0.08, { x: 0.012, y: -0.009 }, "linear"),
            key(0.18, { x: -0.014, y: 0.011 }, "linear"), key(0.3, { x: 0.01, y: -0.007 }, "linear"),
            key(0.46, { x: -0.007, y: 0.005 }, "linear"), key(0.68, { x: 0.004, y: -0.003 }, "linear"),
            key(1, { x: 0, y: 0 }, "linear")
          ],
          rotation: [key(0, { value: 0 }), key(0.16, { value: -0.7 }), key(0.34, { value: 0.55 }), key(0.6, { value: -0.25 }), key(1, { value: 0 }, "linear")]
        } };
      }
    },
    {
      id: "pro-handheld", name: "Handheld Camera", category: "pro", duration: 3,
      blurb: "Organic handheld micro-movement", tags: "pro handheld organic camera",
      build: function () {
        return { tracks: {
          position: [
            key(0, { x: 0, y: 0 }), key(0.14, { x: 0.006, y: 0.008 }), key(0.28, { x: -0.007, y: 0.003 }),
            key(0.42, { x: 0.004, y: -0.007 }), key(0.58, { x: -0.005, y: -0.003 }),
            key(0.74, { x: 0.003, y: 0.006 }), key(0.88, { x: -0.002, y: -0.004 }), key(1, { x: 0, y: 0 })
          ],
          rotation: [key(0, { value: 0 }), key(0.24, { value: 0.35 }), key(0.52, { value: -0.3 }), key(0.78, { value: 0.22 }), key(1, { value: 0 }, "linear")]
        } };
      }
    },
    {
      id: "pro-smooth-drift", name: "Smooth Drift", category: "pro", duration: 3.2,
      blurb: "Slow diagonal camera drift", tags: "pro drift smooth camera",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.06 }), key(1, { value: 1.1 }, "easeInOut")],
          position: [key(0, { x: -0.035, y: 0.022 }), key(1, { x: 0.035, y: -0.022 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: 0.4 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-scale-emphasis", name: "Professional Scale Emphasis", category: "pro", duration: 1.2,
      blurb: "Confident scale accent", tags: "pro scale emphasis punch",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(0.4, { value: 1.12 }, "easeOut"), key(1, { value: 1 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-rotate-cw", name: "Professional Rotate CW", category: "pro", duration: 2,
      blurb: "Clean clockwise rotation", tags: "pro rotate clockwise spin",
      build: function () {
        return { tracks: { rotation: [key(0, { value: 0 }), key(1, { value: 360 }, "linear")] } };
      }
    },
    {
      id: "pro-rotate-ccw", name: "Professional Rotate CCW", category: "pro", duration: 2,
      blurb: "Clean counter-clockwise rotation", tags: "pro rotate counter clockwise spin",
      build: function () {
        return { tracks: { rotation: [key(0, { value: 0 }), key(1, { value: -360 }, "linear")] } };
      }
    },
    {
      id: "pro-dutch-push", name: "Dutch Push", category: "pro", duration: 2.2,
      blurb: "Resolve a canted push", tags: "pro dutch angle push camera",
      build: function () {
        return { tracks: {
          rotation: [key(0, { value: -6 }), key(1, { value: 0 }, "easeInOut")],
          scale: [key(0, { value: 1.08 }), key(1, { value: 1.16 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0.01 }), key(1, { x: 0, y: -0.01 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-cinematic-zoom", name: "Cinematic Zoom", category: "pro", duration: 2.6,
      blurb: "Slow anamorphic zoom with drift", tags: "pro cinematic zoom camera drift",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.02 }), key(1, { value: 1.2 }, "easeInOut")],
          position: [key(0, { x: -0.006, y: 0.004 }), key(1, { x: 0.006, y: -0.004 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: 0.35 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-smooth-zoom", name: "Smooth Zoom", category: "pro", duration: 2.4,
      blurb: "Buttery symmetrical zoom", tags: "pro smooth zoom gentle",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.12 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-camera-push-in", name: "Camera Push In", category: "pro", duration: 2.8,
      blurb: "Steady push toward the subject", tags: "pro camera push in dolly",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.16 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: -0.008 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-camera-pull-out", name: "Camera Pull Out", category: "pro", duration: 2.8,
      blurb: "Reveal by pulling away", tags: "pro camera pull out dolly reveal",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.18 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0.008 }), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-pan", name: "Professional Pan", category: "pro", duration: 2.8,
      directions: ALL_DIRECTIONS,
      blurb: "Directional stabilised pan", tags: "pro pan camera left right up down",
      build: function (p) {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1.12 })],
          position: [
            key(0, { x: 0.05 * p.dir.x, y: 0.05 * p.dir.y }),
            key(1, { x: -0.05 * p.dir.x, y: -0.05 * p.dir.y }, "linear")
          ]
        } };
      }
    },
    {
      id: "pro-smooth-rotation", name: "Smooth Rotation", category: "pro", duration: 2.6,
      blurb: "Gentle settling rotation", tags: "pro smooth rotation settle",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.05 }), key(1, { value: 1.05 })],
          rotation: [key(0, { value: -7 }), key(1, { value: 7 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-ken-burns", name: "Ken Burns", category: "pro", duration: 4,
      blurb: "Classic slow photo push and drift", tags: "pro ken burns photo documentary",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.16 }, "easeInOut")],
          position: [key(0, { x: -0.02, y: 0.015 }), key(1, { x: 0.02, y: -0.015 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-parallax", name: "Parallax Drift", category: "pro", duration: 3,
      blurb: "Layered parallax-style movement", tags: "pro parallax depth drift 3d",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.04 }), key(1, { value: 1.12 }, "easeInOut")],
          position: [key(0, { x: -0.03, y: 0.02 }), key(1, { x: 0.03, y: -0.02 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: 0.6 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-cinematic-open", name: "Cinematic Opening", category: "pro", duration: 2.2,
      blurb: "Fade and push into the shot", tags: "pro cinematic opening intro reveal",
      build: function () {
        return { tracks: {
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")],
          scale: [key(0, { value: 1.14 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0.018 }), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-cinematic-close", name: "Cinematic Closing", category: "pro", duration: 2,
      blurb: "Soft cinematic outro", tags: "pro cinematic closing outro fade",
      build: function () {
        return { tracks: {
          opacity: [key(0, { value: 1 }), key(1, { value: 0 }, "easeIn")],
          scale: [key(0, { value: 1 }), key(1, { value: 1.08 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: -0.018 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-social-pop", name: "Social Pop", category: "pro", duration: 0.8,
      blurb: "Snappy social-media pop-on", tags: "pro social media pop short vertical",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.92 }), key(0.45, { value: 1.05 }, "easeOut"), key(1, { value: 1 }, "easeInOut")],
          rotation: [key(0, { value: -2 }), key(1, { value: 0 }, "easeOut")],
          opacity: [key(0, { value: 0 }), key(0.35, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pro-social-slide", name: "Social Slide", category: "pro", duration: 0.9,
      directions: ALL_DIRECTIONS,
      blurb: "Fast directional social card slide", tags: "pro social media slide short",
      build: function (p) {
        return { tracks: {
          position: [key(0, { x: p.dir.x * 0.22, y: p.dir.y * 0.22 }), key(1, { x: 0, y: 0 }, "easeOut")],
          scale: [key(0, { value: 1.06 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pro-speed-ramp", name: "Speed Ramp", category: "pro", duration: 1.8,
      hostTool: "speed-ramp",
      blurb: "Rush push; native time remapping in Premiere", tags: "pro speed ramp time remap rush",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0.012, y: 0.008 }), key(1, { x: 0, y: 0 }, "easeInOut")],
          rotation: [key(0, { value: 0.4 }), key(1, { value: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-wedding-reveal", name: "Wedding Reveal", category: "pro", duration: 3,
      blurb: "Soft reveal for wedding films", tags: "pro wedding reveal romantic soft",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.08 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0.012 }), key(1, { x: 0, y: 0 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(1, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pro-documentary-push", name: "Documentary Push", category: "pro", duration: 4,
      blurb: "Slow observational push", tags: "pro documentary push interview real",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.08 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: -0.004, y: -0.004 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-travel-pan", name: "Travel Pan", category: "pro", duration: 3.4,
      directions: ALL_DIRECTIONS,
      blurb: "Wide travel pan with tilt", tags: "pro travel pan landscape tilt",
      build: function (p) {
        return { tracks: {
          scale: [key(0, { value: 1.1 }), key(1, { value: 1.1 })],
          position: [
            key(0, { x: 0.06 * p.dir.x, y: 0.06 * p.dir.y }),
            key(1, { x: -0.06 * p.dir.x, y: -0.06 * p.dir.y }, "linear")
          ]
        } };
      }
    },
    {
      id: "pro-portrait-focus", name: "Portrait Focus", category: "pro", duration: 2.6,
      blurb: "Settle focus on a portrait", tags: "pro portrait focus beauty close",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.12 }), key(1, { value: 1 }, "easeInOut")],
          rotation: [key(0, { value: 1.2 }), key(1, { value: 0 }, "easeInOut")],
          position: [key(0, { x: 0.006, y: 0 }), key(1, { x: 0, y: 0 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-dramatic-hit", name: "Dramatic Hit", category: "pro", duration: 0.7,
      blurb: "Hard dramatic slam", tags: "pro dramatic hit slam impact",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.3 }), key(1, { value: 1 }, "snap")],
          rotation: [key(0, { value: -2 }), key(1, { value: 0 }, "snap")],
          position: [key(0, { x: 0, y: -0.02 }), key(1, { x: 0, y: 0 }, "snap")],
          opacity: [key(0, { value: 0 }), key(0.35, { value: 1 }, "snap")]
        } };
      }
    },
    {
      id: "pro-film-drift", name: "Film Look Drift", category: "pro", duration: 4.5,
      blurb: "Subtle filmic drift", tags: "pro film look drift cinematic subtle",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.03 }), key(1, { value: 1.08 }, "easeInOut")],
          position: [key(0, { x: -0.015, y: 0.01 }), key(1, { x: 0.015, y: -0.01 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: 0.25 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-commercial-snap", name: "Commercial Snap", category: "pro", duration: 0.6,
      blurb: "Fast commercial snap-on", tags: "pro commercial snap product fast",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.94 }), key(0.5, { value: 1.02 }, "easeOut"), key(1, { value: 1 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(0.3, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pro-social-bounce", name: "Social Bounce", category: "pro", duration: 0.9,
      blurb: "Playful social bounce", tags: "pro social bounce playful vertical",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 0.9 }), key(0.38, { value: 1.06 }, "easeOut"), key(0.68, { value: 0.98 }), key(1, { value: 1 }, "easeInOut")],
          opacity: [key(0, { value: 0 }), key(0.25, { value: 1 }, "easeOut")]
        } };
      }
    },
    {
      id: "pro-slow-push", name: "Slow Motion Push", category: "pro", duration: 5,
      blurb: "Very slow cinematic push", tags: "pro slow motion push long",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1 }), key(1, { value: 1.12 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: -0.006 }, "easeInOut")]
        } };
      }
    },
    {
      id: "pro-cinematic-pull", name: "Cinematic Pull", category: "pro", duration: 3.2,
      blurb: "Pull back to reveal", tags: "pro cinematic pull reveal wide",
      build: function () {
        return { tracks: {
          scale: [key(0, { value: 1.2 }), key(1, { value: 1 }, "easeInOut")],
          position: [key(0, { x: 0, y: 0 }), key(1, { x: 0, y: 0.01 }, "easeInOut")],
          rotation: [key(0, { value: 0 }), key(1, { value: -0.4 }, "easeInOut")]
        } };
      }
    }
  ];

  var PRESETS_BY_ID = {};
  PRESETS.forEach(function (preset) { PRESETS_BY_ID[preset.id] = preset; });

  /* Curated professional packs. A preset may appear in several packs; the
   * packs are filters over the same library, not duplicated definitions. */
  var PRO_PACKS = [
    { id: "cinematic", name: "Cinematic", tags: "cinema film trailer",
      presets: ["pro-cinematic-zoom", "pro-cinematic-open", "pro-cinematic-close", "pro-cinematic-pull", "pro-camera-push", "pro-ken-burns", "pro-dutch-push"] },
    { id: "documentary", name: "Documentary", tags: "documentary interview real",
      presets: ["pro-documentary-push", "pro-camera-push-in", "pro-ken-burns", "pro-smooth-drift", "pro-handheld", "ken-burns-in", "push-in"] },
    { id: "wedding", name: "Wedding", tags: "wedding romantic bride",
      presets: ["pro-wedding-reveal", "pro-cinematic-open", "pro-smooth-zoom", "pro-portrait-focus", "pro-slow-push", "fade-in", "rise-in"] },
    { id: "commercial", name: "Commercial", tags: "commercial product brand",
      presets: ["pro-commercial-snap", "pro-social-pop", "pro-scale-emphasis", "pro-camera-push-in", "pop-in", "punch", "flash"] },
    { id: "social", name: "Social Media", tags: "social vertical story reel tiktok",
      presets: ["pro-social-pop", "pro-social-slide", "pro-social-bounce", "pro-commercial-snap", "pop-in", "bounce", "whip-in"] },
    { id: "travel", name: "Travel", tags: "travel landscape journey",
      presets: ["pro-travel-pan", "pro-pan", "pro-parallax", "pro-ken-burns", "pan-left", "pan-right", "tilt-up"] },
    { id: "portrait", name: "Portrait", tags: "portrait beauty closeup",
      presets: ["pro-portrait-focus", "pro-cinematic-zoom", "pro-smooth-rotation", "pro-slow-push", "pro-wedding-reveal", "float", "breathe-loop"] },
    { id: "dramatic", name: "Dramatic", tags: "dramatic impact tension",
      presets: ["pro-dramatic-hit", "pro-cine-shake", "pro-dutch-push", "pro-cinematic-zoom", "shake", "punch", "heartbeat"] },
    { id: "slow-motion", name: "Slow Motion", tags: "slow motion speed ramp",
      presets: ["pro-slow-push", "pro-smooth-zoom", "pro-cinematic-pull", "pro-ken-burns", "pro-speed-ramp", "float-loop", "drift-in"] },
    { id: "film-look", name: "Film Look", tags: "film look grain cinematic",
      presets: ["pro-film-drift", "pro-cinematic-open", "pro-cinematic-close", "pro-handheld", "pro-ken-burns", "pro-smooth-drift", "ken-burns-out"] }
  ];

  /* ------------------------------------------------------------------ *
   * Custom preset coercion / validation
   * ------------------------------------------------------------------ */
  var TRACK_KEYS = ["position", "scale", "rotation", "opacity"];

  function normalizeTracks(input) {
    var output = {};
    if (!input || typeof input !== "object") return output;
    TRACK_KEYS.forEach(function (track) {
      var source = input[track];
      if (!Array.isArray(source) || source.length < 2) return;
      var points = [];
      source.forEach(function (raw) {
        if (!raw || typeof raw !== "object") return;
        var t = Number(raw.t != null ? raw.t : raw.time);
        if (!isFinite(t)) return;
        var point = { t: clamp(t, 0, 1), ease: EASINGS[raw.ease] ? raw.ease : "smooth" };
        if (track === "position") {
          point.x = clamp(Number(raw.x) || 0, -2, 2);
          point.y = clamp(Number(raw.y) || 0, -2, 2);
        } else {
          point.value = Number(raw.value);
          if (!isFinite(point.value)) return;
          if (track === "opacity") point.value = clamp(point.value, 0, 1);
          if (track === "scale") point.value = clamp(point.value, 0.01, 4);
          if (track === "rotation") point.value = clamp(point.value, -7200, 7200);
        }
        points.push(point);
      });
      points.sort(function (a, b) { return a.t - b.t; });
      if (points.length >= 2) output[track] = points;
    });
    return output;
  }

  function createCustomPreset(raw) {
    if (!raw || typeof raw !== "object") throw new Error("Preset file is empty or invalid.");
    var tracks = normalizeTracks(raw.tracks || (raw.motion && raw.motion.tracks));
    if (!Object.keys(tracks).length) {
      throw new Error("Preset has no valid keyframe tracks. Expected position, scale, rotation or opacity.");
    }
    var name = String(raw.name || "Imported Motion").slice(0, 60);
    var id = "custom-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") +
      "-" + Date.now().toString(36);
    return {
      id: id,
      name: name,
      category: "custom",
      custom: true,
      duration: clamp(Number(raw.duration) || 1, 0.15, 8),
      blurb: String(raw.blurb || raw.description || "Imported preset").slice(0, 80),
      tags: String(raw.tags || "custom imported").slice(0, 120),
      directions: null,
      tracks: tracks,
      build: function () { return { tracks: normalizeTracks(tracks) }; }
    };
  }

  /* ------------------------------------------------------------------ *
   * Engine
   * ------------------------------------------------------------------ */
  function getPreset(id, customPresets) {
    if (PRESETS_BY_ID[id]) return PRESETS_BY_ID[id];
    if (customPresets) {
      for (var i = 0; i < customPresets.length; i++) {
        if (customPresets[i].id === id) return customPresets[i];
      }
    }
    return null;
  }

  function defaultParams(preset) {
    return {
      duration: preset ? preset.duration : 0.8,
      intensity: 1,
      easing: "auto",
      delay: 0,
      direction: preset && preset.directions ? preset.directions[0] : "left"
    };
  }

  function sanitizeParams(preset, incoming, clipDuration) {
    var base = defaultParams(preset);
    var params = incoming || {};
    var maxDuration = Math.max(0.15, Math.min(8, clipDuration || 8));
    var duration = Number(params.duration);
    if (!isFinite(duration)) duration = base.duration;
    var delay = Number(params.delay);
    if (!isFinite(delay)) delay = 0;
    var intensity = Number(params.intensity);
    if (!isFinite(intensity)) intensity = 1;
    var direction = params.direction;
    if (!directionIsValid(direction, preset && preset.directions)) {
      direction = base.direction;
    }
    var easing = params.easing;
    if (!easing || !EASINGS[easing]) easing = "auto";
    return {
      duration: clamp(duration, 0.15, maxDuration),
      intensity: clamp(intensity, 0, 2),
      easing: easing,
      delay: clamp(delay, 0, Math.max(0, (clipDuration || 8) - 0.15)),
      direction: direction
    };
  }

  function applyIntensity(trackName, value, intensity) {
    if (trackName === "opacity") return clamp(1 - (1 - value) * intensity, 0, 1);
    if (trackName === "scale") return clamp(1 + (value - 1) * intensity, 0.01, 4);
    if (trackName === "rotation") return value * intensity;
    return value * intensity;
  }

  function isNeutralTrack(trackName, points) {
    for (var i = 0; i < points.length; i++) {
      var p = points[i];
      if (trackName === "position" && (Math.abs(p.x) > 0.00001 || Math.abs(p.y) > 0.00001)) return false;
      if (trackName === "scale" && Math.abs(p.value - 1) > 0.00001) return false;
      if (trackName === "rotation" && Math.abs(p.value) > 0.00001) return false;
      if (trackName === "opacity" && Math.abs(p.value - 1) > 0.00001) return false;
    }
    return true;
  }

  function buildMotion(preset, incomingParams, clipDuration, settings) {
    if (!preset) throw new Error("Unknown motion preset.");
    var safeDuration = Number(clipDuration);
    if (!isFinite(safeDuration) || safeDuration <= 0) safeDuration = 4;
    var params = sanitizeParams(preset, incomingParams, safeDuration);
    var dir = DIRECTION_VECTORS[params.direction] || DIRECTION_VECTORS.left;
    var built = preset.build({ dir: dir, direction: params.direction, preset: preset }) || {};
    var sourceTracks = built.tracks || {};
    var animStart = params.delay;
    var animEnd = Math.min(safeDuration, params.delay + params.duration);
    if (animEnd - animStart < 0.05) animEnd = Math.min(safeDuration, animStart + 0.05);

    var tracks = {};
    TRACK_KEYS.forEach(function (trackName) {
      var source = sourceTracks[trackName];
      if (!Array.isArray(source) || source.length < 2) return;
      var points = source.map(function (raw) {
        var time = animStart + clamp(Number(raw.t) || 0, 0, 1) * (animEnd - animStart);
        var point = { time: round(time, 4), ease: params.easing === "auto" ? (raw.ease || "smooth") : params.easing };
        if (trackName === "position") {
          point.x = applyIntensity("position", Number(raw.x) || 0, params.intensity);
          point.y = applyIntensity("position", Number(raw.y) || 0, params.intensity);
        } else {
          point.value = applyIntensity(trackName, Number(raw.value), params.intensity);
        }
        return point;
      });
      points.sort(function (a, b) { return a.time - b.time; });

      /* Hold the first pose before a delayed animation starts. */
      if (animStart > 0.0001) {
        var first = points[0];
        var hold = { time: 0, ease: "linear" };
        if (trackName === "position") { hold.x = first.x; hold.y = first.y; }
        else hold.value = first.value;
        points.unshift(hold);
      }

      /* Remove exact duplicate times; the last authored pose wins. */
      var deduped = [];
      points.forEach(function (point) {
        if (deduped.length && Math.abs(deduped[deduped.length - 1].time - point.time) < 0.0005) deduped[deduped.length - 1] = point;
        else deduped.push(point);
      });

      if (!isNeutralTrack(trackName, deduped)) tracks[trackName] = deduped;
    });

    return {
      presetId: preset.id,
      name: preset.name,
      category: preset.category,
      params: params,
      clipDuration: safeDuration,
      animStart: animStart,
      animEnd: animEnd,
      duration: animEnd - animStart,
      tracks: tracks,
      settings: settings || null
    };
  }

  function sampleTrack(points, time, defaultValue, trackName) {
    if (!points || !points.length) return defaultValue;
    if (time <= points[0].time) return valueOf(points[0], trackName);
    if (time >= points[points.length - 1].time) return valueOf(points[points.length - 1], trackName);
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i];
      var b = points[i + 1];
      if (time >= a.time && time <= b.time) {
        var span = b.time - a.time;
        var raw = span <= 0 ? 0 : (time - a.time) / span;
        var ease = EASINGS[b.ease] || EASINGS.smooth;
        var q = ease(raw);
        if (trackName === "position") {
          return { x: lerp(a.x || 0, b.x || 0, q), y: lerp(a.y || 0, b.y || 0, q) };
        }
        return lerp(a.value, b.value, q);
      }
    }
    return valueOf(points[points.length - 1], trackName);
  }

  function valueOf(point, trackName) {
    if (trackName === "position") return { x: point.x || 0, y: point.y || 0 };
    return point.value;
  }

  function motionAt(motion, time) {
    var result = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };
    if (!motion || !motion.tracks) return result;
    var t = clamp(time, 0, motion.clipDuration);
    var pos = sampleTrack(motion.tracks.position, t, { x: 0, y: 0 }, "position");
    result.x = pos.x;
    result.y = pos.y;
    result.scale = clamp(sampleTrack(motion.tracks.scale, t, 1, "scale"), 0.01, 4);
    result.rotation = sampleTrack(motion.tracks.rotation, t, 0, "rotation");
    result.opacity = clamp(sampleTrack(motion.tracks.opacity, t, 1, "opacity"), 0, 1);
    return result;
  }

  function countKeyframes(motion) {
    if (!motion || !motion.tracks) return 0;
    var count = 0;
    TRACK_KEYS.forEach(function (trackName) {
      if (motion.tracks[trackName]) count += motion.tracks[trackName].length;
    });
    return count;
  }

  /* ------------------------------------------------------------------ *
   * Native mapping for Premiere's Motion + Opacity components.
   * Values are converted from normalized keyframes to real units.
   * ------------------------------------------------------------------ */
  function neutralBase(width, height) {
    return {
      position: { x: width / 2, y: height / 2 },
      anchor: { x: width / 2, y: height / 2 },
      scale: 100,
      rotation: 0,
      opacity: 100,
      read: false
    };
  }

  /* Compose authored preset poses onto the clip's existing Motion/Opacity
   * values. Position is additive in pixels, scale and opacity multiply, and
   * rotation is additive in degrees. This preserves user adjustments instead
   * of resetting the clip to a neutral pose. */
  function toNative(motion, options) {
    options = options || {};
    var width = Number(options.width) || 1920;
    var height = Number(options.height) || 1080;
    var base = options.base || neutralBase(width, height);
    var basePos = base.position || { x: width / 2, y: height / 2 };
    var baseScale = isFinite(Number(base.scale)) ? Number(base.scale) : 100;
    var baseRotation = isFinite(Number(base.rotation)) ? Number(base.rotation) : 0;
    var baseOpacity = isFinite(Number(base.opacity)) ? Number(base.opacity) : 100;
    var result = { position: [], scale: [], rotation: [], opacity: [], base: base };
    if (!motion || !motion.tracks) return result;
    var tracks = motion.tracks;

    if (tracks.position) {
      result.position = tracks.position.map(function (p) {
        return {
          time: p.time,
          x: round(basePos.x + (p.x || 0) * width, 3),
          y: round(basePos.y + (p.y || 0) * height, 3),
          easing: p.ease
        };
      });
    }
    if (tracks.scale) {
      result.scale = tracks.scale.map(function (p) {
        return { time: p.time, value: round(baseScale * p.value, 3), easing: p.ease };
      });
    }
    if (tracks.rotation) {
      result.rotation = tracks.rotation.map(function (p) {
        return { time: p.time, value: round(baseRotation + p.value, 3), easing: p.ease };
      });
    }
    if (tracks.opacity) {
      result.opacity = tracks.opacity.map(function (p) {
        return { time: p.time, value: round(clamp(baseOpacity * p.value, 0, 100), 3), easing: p.ease };
      });
    }
    return result;
  }

  function validateMotion(motion, options) {
    options = options || {};
    var errors = [];
    if (!motion) { errors.push("Motion is null."); return errors; }
    if (!motion.tracks || !Object.keys(motion.tracks).length) errors.push("Motion has no keyframe tracks.");
    var duration = motion.clipDuration;
    var nativeValues = toNative(motion, options);
    TRACK_KEYS.forEach(function (trackName) {
      var points = motion.tracks[trackName];
      if (!points) return;
      if (points.length < 2) errors.push(trackName + ": needs at least 2 keyframes.");
      var lastTime = -1;
      points.forEach(function (point, index) {
        if (!isFiniteNumber(point.time)) errors.push(trackName + "[" + index + "]: time is not finite.");
        if (point.time < -0.0001) errors.push(trackName + "[" + index + "]: negative time.");
        if (point.time > duration + 0.001) errors.push(trackName + "[" + index + "]: time exceeds clip duration.");
        if (point.time < lastTime - 0.0001) errors.push(trackName + ": keyframes are not sorted.");
        lastTime = point.time;
        if (trackName === "position") {
          if (!isFiniteNumber(point.x) || !isFiniteNumber(point.y)) errors.push(trackName + "[" + index + "]: point is not finite.");
        } else if (!isFiniteNumber(point.value)) {
          errors.push(trackName + "[" + index + "]: value is not finite.");
        }
        if (trackName === "opacity" && (point.value < -0.0001 || point.value > 1.0001)) errors.push(trackName + "[" + index + "]: opacity out of range.");
        if (trackName === "scale" && point.value <= 0) errors.push(trackName + "[" + index + "]: scale must be positive.");
      });
    });
    if (options.width && options.height) {
      ["position", "scale", "rotation", "opacity"].forEach(function (trackName) {
        nativeValues[trackName].forEach(function (point, index) {
          if (!isFiniteNumber(point.time)) errors.push("native " + trackName + "[" + index + "]: bad time.");
          if (trackName === "position" && (!isFiniteNumber(point.x) || !isFiniteNumber(point.y))) errors.push("native " + trackName + "[" + index + "]: bad point.");
          if (trackName !== "position" && !isFiniteNumber(point.value)) errors.push("native " + trackName + "[" + index + "]: bad value.");
        });
      });
    }
    return errors;
  }

  function fingerprint(motion) {
    if (!motion) return "none";
    return motion.presetId + "|" + motion.params.duration + "|" + motion.params.intensity + "|" +
      motion.params.easing + "|" + motion.params.delay + "|" + motion.params.direction + "|" + motion.clipDuration;
  }

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */
  NOOR.core = {
    clamp: clamp,
    lerp: lerp,
    round: round,
    isFiniteNumber: isFiniteNumber,
    EASINGS: EASINGS,
    EASING_OPTIONS: EASING_OPTIONS,
    CATEGORIES: CATEGORIES,
    CATEGORY_LABELS: CATEGORY_LABELS,
    DIRECTIONS: ALL_DIRECTIONS,
    DIRECTION_VECTORS: DIRECTION_VECTORS,
    TRACK_KEYS: TRACK_KEYS,
    PRESETS: PRESETS,
    PRO_PACKS: PRO_PACKS,
    getPreset: getPreset,
    defaultParams: defaultParams,
    sanitizeParams: sanitizeParams,
    buildMotion: buildMotion,
    motionAt: motionAt,
    countKeyframes: countKeyframes,
    toNative: toNative,
    neutralBase: neutralBase,
    validateMotion: validateMotion,
    fingerprint: fingerprint,
    normalizeTracks: normalizeTracks,
    createCustomPreset: createCustomPreset
  };
})(typeof window !== "undefined" ? window : this);
