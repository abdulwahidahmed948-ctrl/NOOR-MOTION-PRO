/* Noor Motion Pro — Studio data model.
 * Generates the professional libraries used by the Typography, Transitions,
 * Effects, Graphics and Audio modules. Every item maps to a real renderer,
 * parameter set and (where supported) a native Premiere operation.
 */
(function (global) {
  "use strict";

  var NOOR = global.NOOR = global.NOOR || {};
  var core = NOOR.core;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  function key(t, values, ease) {
    var out = { t: t, ease: ease || "smooth" };
    for (var k in values) if (Object.prototype.hasOwnProperty.call(values, k)) out[k] = values[k];
    return out;
  }

  var LOOKS = [
    { id: "amber", label: "Golden Hour", accent: "#f2b35c", deep: "#7a3b12", tint: "#ffd9a0" },
    { id: "teal", label: "Coastal Drive", accent: "#57d6c4", deep: "#083b47", tint: "#a9fff0" },
    { id: "violet", label: "Neon District", accent: "#a883ff", deep: "#2a1657", tint: "#ddccff" },
    { id: "rose", label: "Studio Portrait", accent: "#ff7f9f", deep: "#4b1226", tint: "#ffc2d0" },
    { id: "lime", label: "Field Notes", accent: "#b7e36b", deep: "#233c12", tint: "#e6ffb8" },
    { id: "ice", label: "Arctic Light", accent: "#7cc8ff", deep: "#12304a", tint: "#c4e8ff" }
  ];

  var ASPECTS = [
    { id: "16:9", label: "16:9 Landscape", width: 1280, height: 720 },
    { id: "9:16", label: "9:16 Vertical", width: 720, height: 1280 },
    { id: "1:1", label: "1:1 Square", width: 1080, height: 1080 },
    { id: "4:5", label: "4:5 Portrait", width: 1080, height: 1350 }
  ];

  var ARABIC_SAMPLE = {
    title: "الإطار الصامت",
    subtitle: "دراسة حركية من نور",
    brand: "نور موشن",
    quote: "الضوء يحكي ما لا تقوله الكلمات"
  };
  var ENGLISH_SAMPLE = {
    title: "THE QUIET FRAME",
    subtitle: "A NOOR MOTION STUDY",
    brand: "NOOR MOTION",
    quote: "Light tells what words cannot"
  };

  /* ------------------------------------------------------------------ *
   * Typography
   * ------------------------------------------------------------------ */
  var TITLE_LAYOUTS = [
    {
      id: "cinematic-center", name: "Cinematic Center", category: "Cinematic",
      font: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', weight: 600,
      align: "center", color: "#ffffff", accent: "#ffb45e", fontSize: 1.0,
      tags: "film trailer center epic cinema"
    },
    {
      id: "editorial-serif", name: "Editorial Serif", category: "Editorial",
      font: 'Georgia, "Times New Roman", serif', weight: 600,
      align: "left", color: "#f4efe4", accent: "#c9a86a", fontSize: 0.94,
      tags: "magazine editorial serif elegant premium"
    },
    {
      id: "lower-third", name: "Lower Third", category: "Corporate",
      font: '"Segoe UI", Arial, sans-serif', weight: 600,
      align: "left", color: "#ffffff", accent: "#5fd8c4", fontSize: 0.72,
      tags: "name strap corporate interview lower third"
    },
    {
      id: "split-frame", name: "Split Frame", category: "Modern",
      font: '"Segoe UI", Arial, sans-serif', weight: 700,
      align: "center", color: "#ffffff", accent: "#a883ff", fontSize: 0.96,
      tags: "split modern layout rule"
    },
    {
      id: "stacked-block", name: "Stacked Block", category: "Bold",
      font: '"Segoe UI", Arial, sans-serif', weight: 800,
      align: "left", color: "#ffffff", accent: "#ff7f9f", fontSize: 1.06,
      tags: "block bold stacked impact"
    },
    {
      id: "outline-frame", name: "Outline Frame", category: "Minimal",
      font: '"Segoe UI", Arial, sans-serif', weight: 700,
      align: "center", color: "#ffffff", accent: "#ffffff", fontSize: 0.98,
      tags: "outline minimal frame stroke"
    },
    {
      id: "neon-sign", name: "Neon Sign", category: "Neon",
      font: '"Segoe UI", Arial, sans-serif', weight: 600,
      align: "center", color: "#d9fbff", accent: "#ff4fd8", fontSize: 1.0,
      tags: "neon glow night electric sign"
    },
    {
      id: "gold-foil", name: "Gold Foil", category: "Gold",
      font: 'Georgia, "Times New Roman", serif', weight: 600,
      align: "center", color: "#ffe7a8", accent: "#c9973a", fontSize: 1.0,
      tags: "gold luxury foil award premium"
    },
    {
      id: "metallic-3d", name: "Metallic 3D", category: "Gold",
      font: '"Segoe UI", Arial, sans-serif', weight: 800,
      align: "center", color: "#f4f7ff", accent: "#9fb7d8", fontSize: 1.02,
      tags: "metal chrome 3d silver cinematic"
    },
    {
      id: "arabic-rtl", name: "Arabic RTL", category: "Arabic",
      font: 'Tahoma, "Segoe UI", Arial, sans-serif', weight: 600,
      align: "right", color: "#ffffff", accent: "#5fd8c4", fontSize: 0.92,
      tags: "arabic rtl arabic typography bilingual"
    },
    {
      id: "corporate-strap", name: "Corporate Strap", category: "Corporate",
      font: '"Segoe UI", Arial, sans-serif', weight: 600,
      align: "left", color: "#ffffff", accent: "#7cc8ff", fontSize: 0.78,
      tags: "corporate business news strap"
    },
    {
      id: "grid-modern", name: "Grid Modern", category: "Modern",
      font: '"Segoe UI", Arial, sans-serif', weight: 700,
      align: "left", color: "#ffffff", accent: "#b7e36b", fontSize: 0.9,
      tags: "grid modern swiss tech layout"
    },
    {
      id: "cinematic-credits", name: "Cinematic Credits", category: "Cinematic",
      font: 'Georgia, "Times New Roman", serif', weight: 400,
      align: "center", color: "#f5efe4", accent: "#c9a86a", fontSize: 0.62,
      tags: "cinematic credits film opening end title serif"
    },
    {
      id: "documentary-strap", name: "Documentary Strap", category: "Documentary",
      font: '"Segoe UI", Arial, sans-serif', weight: 600,
      align: "left", color: "#ffffff", accent: "#ffb45e", fontSize: 0.66,
      tags: "documentary strap interview name lower third"
    }
  ];

  var TITLE_ANIMATIONS = [
    { id: "fade-up", name: "Fade Up", tags: "fade soft rise", duration: 1.1 },
    { id: "mask-reveal", name: "Mask Reveal", tags: "mask reveal wipe", duration: 1.4 },
    { id: "typewriter", name: "Typewriter", tags: "typewriter typing reveal", duration: 2.0 },
    { id: "kinetic-slide", name: "Kinetic Slide", tags: "kinetic slide motion", duration: 1.2 },
    { id: "tracking-in", name: "Tracking In", tags: "tracking spacing letters", duration: 1.5 },
    { id: "pop-in", name: "Pop In", tags: "pop scale spring", duration: 1.0 },
    { id: "word-cascade", name: "Word Cascade", tags: "word cascade stagger", duration: 1.6 },
    { id: "blur-in", name: "Blur In", tags: "blur soft focus", duration: 1.3 },
    { id: "flip-in", name: "Flip In", tags: "flip 3d rotate", duration: 1.2 },
    { id: "glitch-in", name: "Glitch In", tags: "glitch digital rgb", duration: 1.0 }
  ];

  var titles = [];
  TITLE_LAYOUTS.forEach(function (layout) {
    TITLE_ANIMATIONS.forEach(function (animation) {
      var id = "title-" + layout.id + "-" + animation.id;
      var arabicLayout = layout.category === "Arabic";
      titles.push({
        id: id,
        module: "titles",
        name: layout.name + " · " + animation.name,
        desc: animation.name + " typography for " + layout.category.toLowerCase() + " titles",
        category: layout.category,
        tags: (layout.tags + " " + animation.tags + " typography text title").toLowerCase(),
        layout: layout.id,
        animation: animation.id,
        aspect: "16:9",
        duration: animation.duration,
        params: {
          title: arabicLayout ? ARABIC_SAMPLE.title : ENGLISH_SAMPLE.title,
          subtitle: arabicLayout ? ARABIC_SAMPLE.subtitle : ENGLISH_SAMPLE.subtitle,
          brand: ENGLISH_SAMPLE.brand,
          script: arabicLayout ? "rtl" : "ltr",
          align: layout.align,
          fontSize: layout.fontSize,
          color: layout.color,
          accent: layout.accent,
          intensity: 1,
          letterSpacing: 0,
          background: false,
          aspect: "16:9"
        },
        style: { font: layout.font, weight: layout.weight },
        custom: false
      });
    });
  });

  /* ------------------------------------------------------------------ *
   * Transitions
   * ------------------------------------------------------------------ */
  var TRANSITION_FAMILIES = [
    { id: "dissolve", name: "Cross Dissolve", category: "Dissolve", native: ["Cross Dissolve", "Additive Dissolve", "Film Dissolve"], duration: 0.8, tags: "dissolve fade film" },
    { id: "dip-black", name: "Dip to Black", category: "Dissolve", native: ["Dip to Black", "Dip to White"], duration: 0.9, tags: "dip black fade cinematic" },
    { id: "zoom", name: "Zoom", category: "Zoom", native: ["Cross Zoom", "Zoom", "Zoom Trails"], duration: 0.7, tags: "zoom push punch camera" },
    { id: "whip", name: "Whip Pan", category: "Whip", native: null, duration: 0.45, tags: "whip pan fast swipe" },
    { id: "slide", name: "Slide", category: "Slide", native: ["Slide", "Push", "Band Slide"], duration: 0.6, tags: "slide push move" },
    { id: "glitch", name: "Glitch", category: "Glitch", native: null, duration: 0.55, tags: "glitch digital rgb split" },
    { id: "blur", name: "Blur", category: "Blur", native: null, duration: 0.65, tags: "blur focus soft" },
    { id: "light", name: "Light Leak", category: "Light", native: null, duration: 0.8, tags: "light flash leak flare" },
    { id: "wipe", name: "Wipe", category: "Wipe", native: ["Wipe", "Linear Wipe", "Barn Doors", "Clock Wipe"], duration: 0.65, tags: "wipe reveal linear" },
    { id: "iris", name: "Iris", category: "Iris", native: ["Iris Round", "Iris Diamond", "Iris Cross"], duration: 0.7, tags: "iris circle shape reveal" },
    { id: "spin", name: "Spin", category: "Spin", native: null, duration: 0.65, tags: "spin rotate twist" },
    { id: "camera", name: "Camera", category: "Camera", native: null, duration: 0.8, tags: "camera push handheld cinematic" },
    { id: "luma", name: "Luma Wipe", category: "Wipe", native: ["Wipe", "Linear Wipe"], duration: 0.75, tags: "luma wipe matte reveal directional" },
    { id: "film-burn", name: "Film Burn", category: "Light", native: ["Film Dissolve", "Additive Dissolve"], duration: 1.1, tags: "film burn light leak organic" },
    { id: "3d-roll", name: "3D Roll", category: "Camera", native: ["3D Roll", "Page Turn", "Cube Spin"], duration: 0.9, tags: "3d roll page turn cube spin" }
  ];
  var TRANSITION_DIRECTIONS = [
    { id: "center", name: "Center" },
    { id: "left", name: "Left" },
    { id: "right", name: "Right" },
    { id: "up", name: "Up" },
    { id: "down", name: "Down" }
  ];
  var TRANSITION_STYLES = [
    { id: "soft", name: "Soft", intensity: 0.75, durationScale: 1.15, easing: "easeInOut" },
    { id: "hard", name: "Hard", intensity: 1.25, durationScale: 0.8, easing: "snap" },
    { id: "cinematic", name: "Cinematic", intensity: 0.9, durationScale: 1.45, easing: "easeInOut" }
  ];

  var transitions = [];
  TRANSITION_FAMILIES.forEach(function (family) {
    TRANSITION_DIRECTIONS.forEach(function (direction) {
      TRANSITION_STYLES.forEach(function (style) {
        var id = "transition-" + family.id + "-" + direction.id + "-" + style.id;
        transitions.push({
          id: id,
          module: "transitions",
          name: family.name + " · " + direction.name + " " + style.name,
          desc: family.name + " transition, " + direction.name.toLowerCase() + ", " + style.name.toLowerCase() + " timing",
          category: family.category,
          tags: (family.tags + " " + direction.name + " " + style.name + " transition").toLowerCase(),
          family: family.id,
          direction: direction.id,
          style: style.id,
          nativeCandidates: family.native,
          duration: family.duration * style.durationScale,
          params: {
            duration: family.duration * style.durationScale,
            intensity: style.intensity,
            direction: direction.id,
            easing: style.easing,
            speed: 1,
            style: style.id
          }
        });
      });
    });
  });

  /* ------------------------------------------------------------------ *
   * Visual effects
   * ------------------------------------------------------------------ */
  var EFFECTS = [
    {
      id: "glow", name: "Glow", category: "Light", tags: "glow bloom light",
      defaults: { amount: 0.55, radius: 0.4, angle: 0, speed: 1, color: "#ffcf8a" },
      native: {
        candidates: ["PR.ADBE Glow", "ADBE Glow"],
        params: [
          { names: ["Glow Threshold", "Threshold"], value: function (p) { return 100 - p.amount * 70; } },
          { names: ["Glow Radius", "Radius"], value: function (p) { return 2 + p.radius * 60; } },
          { names: ["Glow Intensity", "Intensity"], value: function (p) { return 0.4 + p.amount * 2.2; } }
        ]
      }
    },
    {
      id: "blur", name: "Soft Blur", category: "Blur", tags: "blur gaussian soft focus",
      defaults: { amount: 0.3, radius: 0.5, angle: 0, speed: 1, color: "#bcd7ff" },
      native: {
        candidates: ["PR.ADBE Gaussian Blur 2", "ADBE Gaussian Blur 2", "PR.ADBE Gaussian Blur", "ADBE Gaussian Blur"],
        params: [{ names: ["Blurriness", "Blur"], value: function (p) { return p.amount * 50; } }]
      }
    },
    {
      id: "motion-blur", name: "Motion Blur", category: "Blur", tags: "motion blur directional speed",
      defaults: { amount: 0.55, radius: 0.4, angle: 0, speed: 1, color: "#ffffff" },
      native: {
        candidates: ["PR.ADBE Directional Blur", "ADBE Directional Blur"],
        params: [
          { names: ["Direction", "Angle"], value: function (p) { return p.angle; } },
          { names: ["Blur Length", "Length"], value: function (p) { return 2 + p.amount * 40; } }
        ]
      }
    },
    {
      id: "grain", name: "Film Grain", category: "Film", tags: "grain noise film texture",
      defaults: { amount: 0.35, radius: 0.3, angle: 0, speed: 1, color: "#ffffff" },
      native: {
        candidates: ["PR.ADBE Noise", "ADBE Noise"],
        params: [{ names: ["Amount of Noise", "Amount"], value: function (p) { return p.amount * 60; } }]
      }
    },
    {
      id: "vignette", name: "Vignette", category: "Cinematic", tags: "vignette dark edge cinematic",
      defaults: { amount: 0.55, radius: 0.5, angle: 0, speed: 1, color: "#000000" },
      native: {
        candidates: ["PR.ADBE Vignette", "ADBE Vignette"],
        params: [{ names: ["Amount", "Vignette Amount"], value: function (p) { return p.amount * 100; } }]
      }
    },
    {
      id: "rgb-split", name: "RGB Split", category: "Glitch", tags: "rgb split glitch chromatic",
      defaults: { amount: 0.4, radius: 0.3, angle: 0, speed: 1, color: "#ff3d6e" },
      native: {
        candidates: ["PR.ADBE VR Digital Glitch", "ADBE VR Digital Glitch", "PR.ADBE Digital Glitch"],
        params: []
      }
    },
    {
      id: "chromatic", name: "Chromatic Aberration", category: "Cinematic", tags: "chromatic aberration lens fringing",
      defaults: { amount: 0.35, radius: 0.5, angle: 0, speed: 1, color: "#66d9ff" },
      native: {
        candidates: ["PR.ADBE VR Digital Glitch", "ADBE VR Digital Glitch"],
        params: []
      }
    },
    {
      id: "lens-flare", name: "Lens Flare", category: "Light", tags: "flare lens anamorphic light",
      defaults: { amount: 0.6, radius: 0.5, angle: -18, speed: 1, color: "#ffd18a" },
      native: {
        candidates: ["PR.ADBE Lens Flare", "ADBE Lens Flare"],
        params: [
          { names: ["Flare Brightness", "Brightness"], value: function (p) { return p.amount * 140; } }
        ]
      }
    },
    {
      id: "light-rays", name: "Light Rays", category: "Light", tags: "rays god rays sun light",
      defaults: { amount: 0.5, radius: 0.5, angle: -25, speed: 1, color: "#ffe1a6" },
      native: { candidates: ["PR.ADBE Light Rays", "ADBE Light Rays"], params: [] }
    },
    {
      id: "cinematic-grade", name: "Cinematic Grade", category: "Color", tags: "color grade teal orange cinematic lut",
      defaults: { amount: 0.6, radius: 0.5, angle: 0, speed: 1, color: "#2e8a80" },
      native: {
        candidates: ["PR.ADBE Lumetri", "ADBE Lumetri"],
        params: [
          { names: ["Contrast"], value: function (p) { return p.amount * 40; } },
          { names: ["Saturation"], value: function (p) { return 100 + p.amount * 20; } },
          { names: ["Temperature"], value: function (p) { return -10 + p.amount * 30; } }
        ]
      }
    }
  ];

  var EFFECT_STYLES = [
    { id: "subtle", name: "Subtle", amount: 0.55, radius: 0.8, speed: 0.8, modify: {} },
    { id: "bold", name: "Bold", amount: 1.35, radius: 1.15, speed: 1.2, modify: {} },
    { id: "warm", name: "Warm", amount: 1.0, radius: 1.0, speed: 1.0, modify: { color: "#ffb35c" } },
    { id: "cool", name: "Cool", amount: 1.0, radius: 1.0, speed: 1.0, modify: { color: "#6fd8ff" } },
    { id: "vintage", name: "Vintage", amount: 0.85, radius: 1.15, speed: 0.7, modify: { color: "#d8b686" } },
    { id: "neon", name: "Neon", amount: 1.2, radius: 1.3, speed: 1.1, modify: { color: "#ff4fd8" } }
  ];

  var effects = [];
  EFFECTS.forEach(function (effect) {
    EFFECT_STYLES.forEach(function (style) {
      var params = {};
      Object.keys(effect.defaults).forEach(function (k) { params[k] = effect.defaults[k]; });
      params.amount = clamp(effect.defaults.amount * style.amount, 0, 2);
      params.radius = clamp(effect.defaults.radius * style.radius, 0, 2);
      params.speed = style.speed;
      Object.keys(style.modify).forEach(function (k) { params[k] = style.modify[k]; });
      effects.push({
        id: "effect-" + effect.id + "-" + style.id,
        module: "effects",
        name: effect.name + " · " + style.name,
        desc: style.name + " " + effect.name.toLowerCase() + " treatment",
        category: effect.category,
        tags: (effect.tags + " " + style.name + " effect").toLowerCase(),
        effect: effect.id,
        style: style.id,
        aspect: "16:9",
        duration: 4,
        params: params,
        native: effect.native
      });
    });
  });

  /* ------------------------------------------------------------------ *
   * Motion graphics
   * ------------------------------------------------------------------ */
  var GRAPHIC_TEMPLATES = [
    { id: "intro", name: "Cinematic Intro", category: "Intros", aspect: "16:9", duration: 4.5, tags: "intro opener cinematic title" },
    { id: "outro", name: "End Card", category: "Outros", aspect: "16:9", duration: 3.5, tags: "outro end card subscribe" },
    { id: "logo", name: "Logo Reveal", category: "Logos", aspect: "16:9", duration: 3.0, tags: "logo reveal brand mark" },
    { id: "lower-third", name: "Lower Third", category: "Lower Thirds", aspect: "16:9", duration: 3.5, tags: "lower third name title" },
    { id: "story", name: "Social Story", category: "Social", aspect: "9:16", duration: 4.0, tags: "story vertical social instagram" },
    { id: "square", name: "Social Post", category: "Social", aspect: "1:1", duration: 3.5, tags: "square post social feed" },
    { id: "infographic", name: "Infographic Bars", category: "Infographics", aspect: "16:9", duration: 4.0, tags: "infographic bars chart data" },
    { id: "stat", name: "Stat Counter", category: "Infographics", aspect: "16:9", duration: 3.5, tags: "stat counter number data" },
    { id: "callout", name: "Callout", category: "Callouts", aspect: "16:9", duration: 3.0, tags: "callout pointer label" },
    { id: "shape-burst", name: "Shape Burst", category: "Shapes", aspect: "16:9", duration: 2.5, tags: "shape burst geometric background" },
    { id: "background-loop", name: "Background Loop", category: "Backgrounds", aspect: "16:9", duration: 5.0, tags: "background loop abstract motion" },
    { id: "quote", name: "Quote Card", category: "Social", aspect: "4:5", duration: 4.0, tags: "quote card typography social" }
  ];
  var GRAPHIC_STYLES = [
    { id: "gold", name: "Gold", color: "#ffe2a2", accent: "#c9973a", deep: "#3a220c" },
    { id: "neon", name: "Neon", color: "#e8fbff", accent: "#ff4fd8", deep: "#130b2a" },
    { id: "minimal", name: "Minimal", color: "#ffffff", accent: "#9aa5b8", deep: "#15181f" },
    { id: "bold", name: "Bold", color: "#ffffff", accent: "#ffb45e", deep: "#28130a" },
    { id: "editorial", name: "Editorial", color: "#f6efe3", accent: "#c9a86a", deep: "#1f1b16" },
    { id: "glass", name: "Glass", color: "#f0f8ff", accent: "#7cc8ff", deep: "#102535" },
    { id: "retro", name: "Retro", color: "#ffe8c4", accent: "#ff8f5e", deep: "#3a1612" },
    { id: "tech", name: "Tech", color: "#e8fbff", accent: "#5fd8c4", deep: "#082a2e" },
    { id: "luxury", name: "Luxury", color: "#fdf6e8", accent: "#d6b36a", deep: "#1c170e" },
    { id: "arabic", name: "Arabic", color: "#ffffff", accent: "#5fd8c4", deep: "#0d2528" }
  ];

  var graphics = [];
  GRAPHIC_TEMPLATES.forEach(function (template) {
    GRAPHIC_STYLES.forEach(function (style) {
      var arabic = style.id === "arabic";
      graphics.push({
        id: "graphic-" + template.id + "-" + style.id,
        module: "graphics",
        name: template.name + " · " + style.name,
        desc: style.name + " " + template.name.toLowerCase() + " motion graphic",
        category: template.category,
        tags: (template.tags + " " + style.name + " graphic motion").toLowerCase(),
        template: template.id,
        style: style.id,
        aspect: template.aspect,
        duration: template.duration,
        params: {
          title: arabic ? ARABIC_SAMPLE.brand : ENGLISH_SAMPLE.brand,
          subtitle: arabic ? ARABIC_SAMPLE.subtitle : "CINEMATIC MOTION GRAPHICS",
          brand: arabic ? ARABIC_SAMPLE.brand : ENGLISH_SAMPLE.brand,
          value: "87",
          script: arabic ? "rtl" : "ltr",
          color: style.color,
          accent: style.accent,
          deep: style.deep,
          intensity: 1,
          aspect: template.aspect,
          background: true
        }
      });
    });
  });

  /* ------------------------------------------------------------------ *
   * Sound effects
   * ------------------------------------------------------------------ */
  var AUDIO_TYPES = [
    { id: "whoosh", name: "Whoosh", category: "Whoosh", base: 0.9, pitch: 0.9, tags: "whoosh swipe air movement" },
    { id: "swoosh", name: "Swoosh", category: "Whoosh", base: 0.7, pitch: 1.2, tags: "swoosh transition fast" },
    { id: "impact", name: "Impact", category: "Impacts", base: 1.2, pitch: 0.7, tags: "impact hit boom trailer" },
    { id: "riser", name: "Riser", category: "Risers", base: 2.4, pitch: 0.9, tags: "riser build tension trailer" },
    { id: "hit", name: "Cinematic Hit", category: "Impacts", base: 1.6, pitch: 0.8, tags: "hit cinematic trailer boom" },
    { id: "sub-drop", name: "Sub Drop", category: "Impacts", base: 1.4, pitch: 0.55, tags: "sub bass drop low" },
    { id: "glitch", name: "Glitch", category: "Design", base: 0.8, pitch: 1.0, tags: "glitch digital error" },
    { id: "pop", name: "Pop", category: "Design", base: 0.35, pitch: 1.4, tags: "pop ui click bubble" },
    { id: "click", name: "Click", category: "Design", base: 0.18, pitch: 1.6, tags: "click ui tick" },
    { id: "shimmer", name: "Shimmer", category: "Magic", base: 2.0, pitch: 1.5, tags: "shimmer sparkle magic" },
    { id: "drone", name: "Drone", category: "Ambience", base: 4.0, pitch: 0.6, tags: "drone ambient tension" },
    { id: "transition", name: "Transition", category: "Whoosh", base: 1.3, pitch: 1.0, tags: "transition whoosh riser" },
    { id: "shutter", name: "Camera Shutter", category: "Design", base: 0.5, pitch: 1.0, tags: "camera shutter click photo" },
    { id: "heartbeat", name: "Heartbeat", category: "Impacts", base: 1.2, pitch: 0.8, tags: "heartbeat pulse tension organic" },
    { id: "rain", name: "Rain", category: "Ambience", base: 4.0, pitch: 0.9, tags: "rain ambience weather organic" },
    { id: "braam", name: "Cinematic Braam", category: "Impacts", base: 2.2, pitch: 0.6, tags: "braam trailer cinematic impact brass" }
  ];
  var AUDIO_VARIANTS = [
    { id: "soft", name: "Soft", durationScale: 1.1, pitchScale: 0.92, intensity: 0.6 },
    { id: "hard", name: "Hard", durationScale: 0.85, pitchScale: 1.08, intensity: 1.25 },
    { id: "cinematic", name: "Cinematic", durationScale: 1.25, pitchScale: 0.85, intensity: 1.0 },
    { id: "long", name: "Long", durationScale: 1.6, pitchScale: 0.9, intensity: 0.9 },
    { id: "short", name: "Short", durationScale: 0.65, pitchScale: 1.1, intensity: 1.1 }
  ];

  var MUSIC_TYPES = [
    { id: "ambient", name: "Ambient Bed", category: "Music · Ambient", base: 6, pitch: 0.85, tags: "music ambient pad background underscore" },
    { id: "cinematic", name: "Cinematic Score", category: "Music · Cinematic", base: 6, pitch: 0.8, tags: "music cinematic orchestral trailer score" },
    { id: "corporate", name: "Corporate Pulse", category: "Music · Corporate", base: 5.5, pitch: 1.0, tags: "music corporate business upbeat presentation" },
    { id: "lofi", name: "Lo-fi Groove", category: "Music · Lo-fi", base: 6, pitch: 0.95, tags: "music lofi chill beat study" },
    { id: "epic", name: "Epic Rise", category: "Music · Epic", base: 6, pitch: 0.75, tags: "music epic rise trailer powerful" },
    { id: "tension", name: "Tension Bed", category: "Music · Tension", base: 6, pitch: 0.9, tags: "music tension suspense thriller" }
  ];

  var sounds = [];
  AUDIO_TYPES.forEach(function (type) {
    AUDIO_VARIANTS.forEach(function (variant) {
      sounds.push({
        id: "sfx-" + type.id + "-" + variant.id,
        module: "audio",
        name: type.name + " · " + variant.name,
        desc: variant.name + " " + type.name.toLowerCase() + " designed for editorial and titles",
        category: type.category,
        tags: (type.tags + " " + variant.name + " sound sfx audio").toLowerCase(),
        sound: type.id,
        variant: variant.id,
        duration: type.base * variant.durationScale,
        params: {
          duration: type.base * variant.durationScale,
          pitch: type.pitch * variant.pitchScale,
          intensity: variant.intensity,
          width: 0.7,
          volumeDb: 0,
          fadeIn: 0.01,
          fadeOut: 0.02,
          fadeCurve: "linear"
        }
      });
    });
  });
  MUSIC_TYPES.forEach(function (type) {
    AUDIO_VARIANTS.forEach(function (variant) {
      var duration = clamp(type.base * variant.durationScale, 2, 12);
      sounds.push({
        id: "music-" + type.id + "-" + variant.id,
        module: "audio",
        name: type.name + " · " + variant.name,
        desc: variant.name + " " + type.name.toLowerCase() + " music bed for editorial and titles",
        category: type.category,
        tags: (type.tags + " " + variant.name + " music bed loop").toLowerCase(),
        sound: "music-" + type.id,
        variant: variant.id,
        music: true,
        duration: duration,
        params: {
          duration: duration,
          pitch: type.pitch * variant.pitchScale,
          intensity: variant.intensity,
          width: 0.8,
          volumeDb: -3,
          fadeIn: 0.4,
          fadeOut: 0.6,
          fadeCurve: "smooth"
        }
      });
    });
  });

  var MODULES = {
    titles: { id: "titles", label: "Typography", eyebrow: "Typography", title: "Animated text", noun: "text preset" },
    transitions: { id: "transitions", label: "Transitions", eyebrow: "Transitions", title: "Cinematic transitions", noun: "transition" },
    effects: { id: "effects", label: "Effects", eyebrow: "Visual FX", title: "Effect treatments", noun: "effect" },
    graphics: { id: "graphics", label: "Motion Graphics", eyebrow: "Graphics", title: "Motion graphics", noun: "graphic" },
    audio: { id: "audio", label: "Audio", eyebrow: "Audio", title: "Sound & music", noun: "track" }
  };

  var ITEMS = {
    titles: titles,
    transitions: transitions,
    effects: effects,
    graphics: graphics,
    audio: sounds
  };

  var BY_ID = {};
  Object.keys(ITEMS).forEach(function (module) {
    ITEMS[module].forEach(function (item) {
      BY_ID[module + ":" + item.id] = item;
    });
  });

  function getItems(module) {
    return ITEMS[module] || [];
  }

  function getItem(module, id) {
    return BY_ID[module + ":" + id] || null;
  }

  function defaultParams(item) {
    if (!item) return {};
    var copy = {};
    var source = item.params || {};
    Object.keys(source).forEach(function (k) { copy[k] = source[k]; });
    return copy;
  }

  function defaultSettings(item) {
    var p = defaultParams(item);
    if (item && item.module === "titles") {
      p.duration = item.duration;
    }
    return p;
  }

  function categories(module) {
    var seen = {};
    var out = [];
    getItems(module).forEach(function (item) {
      if (!seen[item.category]) {
        seen[item.category] = true;
        out.push(item.category);
      }
    });
    return out.sort();
  }

  function aspectSize(aspectId) {
    for (var i = 0; i < ASPECTS.length; i++) if (ASPECTS[i].id === aspectId) return ASPECTS[i];
    return ASPECTS[0];
  }

  function look(id) {
    for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i];
    return LOOKS[0];
  }

  /* Direction vector in screen coordinates: left means movement to the left. */
  function dirVector(direction) {
    if (direction === "left") return { x: -1, y: 0 };
    if (direction === "right") return { x: 1, y: 0 };
    if (direction === "up") return { x: 0, y: -1 };
    if (direction === "down") return { x: 0, y: 1 };
    return { x: 0, y: 0 };
  }

  /* Build the outgoing and incoming motion pair used by the native transition
   * fallback. Both motions are clip-relative and end/begin at the cut.
   */
  function buildTransitionMotions(item, params, durationA, durationB) {
    var family = item.family;
    var speed = clamp(Number(params.speed) || 1, 0.4, 3);
    var d = clamp((Number(params.duration) || item.duration) / speed, 0.2, Math.min(durationA, durationB) * 0.92);
    var intensity = clamp(Number(params.intensity) || 1, 0.1, 2);
    var easing = params.easing || "easeInOut";
    var direction = params.direction || "center";
    var vec = dirVector(direction);
    var sign = direction === "left" || direction === "up" ? -1 : 1;
    var outTracks;

    function pair(out, incoming) { return { out: out, in: incoming }; }
    if (family === "dissolve" || family === "dip-black") {
      outTracks = pair(
        { opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "zoom") {
      outTracks = pair(
        { scale: [key(0, { value: 1 }), key(1, { value: 1 + 0.28 * intensity }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { scale: [key(0, { value: 1 - 0.2 * intensity }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "whip") {
      outTracks = pair(
        {
          position: [key(0, { x: 0, y: 0 }), key(1, { x: vec.x * 0.55 * intensity, y: vec.y * 0.55 * intensity }, "snap")],
          rotation: [key(0, { value: 0 }), key(1, { value: sign * 5 * intensity }, "snap")],
          opacity: [key(0, { value: 1 }), key(1, { value: 0.15 }, "snap")]
        },
        {
          position: [key(0, { x: -vec.x * 0.55 * intensity, y: -vec.y * 0.55 * intensity }), key(1, { x: 0, y: 0 }, "snap")],
          rotation: [key(0, { value: -sign * 5 * intensity }), key(1, { value: 0 }, "snap")],
          opacity: [key(0, { value: 0.15 }), key(1, { value: 1 }, "snap")]
        }
      );
    } else if (family === "slide") {
      var slide = vec.x === 0 && vec.y === 0 ? { x: -1, y: 0 } : vec;
      outTracks = pair(
        {
          position: [key(0, { x: 0, y: 0 }), key(1, { x: -slide.x * 0.55 * intensity, y: -slide.y * 0.55 * intensity }, easing)],
          opacity: [key(0, { value: 1 }), key(1, { value: 0.3 }, easing)]
        },
        {
          position: [key(0, { x: slide.x * 0.55 * intensity, y: slide.y * 0.55 * intensity }), key(1, { x: 0, y: 0 }, easing)],
          opacity: [key(0, { value: 0.3 }), key(1, { value: 1 }, easing)]
        }
      );
    } else if (family === "glitch") {
      outTracks = pair(
        {
          position: [key(0, { x: 0, y: 0 }), key(0.18, { x: 0.03 * intensity, y: -0.015 * intensity }, "linear"), key(0.34, { x: -0.025 * intensity, y: 0.02 * intensity }, "linear"), key(0.55, { x: 0.015 * intensity, y: 0.01 * intensity }, "linear"), key(1, { x: -vec.x * 0.2, y: -vec.y * 0.2 }, "linear")],
          rotation: [key(0, { value: 0 }), key(0.25, { value: sign * 1.2 }, "linear"), key(0.5, { value: -sign * 0.8 }, "linear"), key(1, { value: 0 }, "linear")],
          opacity: [key(0, { value: 1 }), key(0.2, { value: 0.4 }), key(0.35, { value: 1 }), key(0.55, { value: 0.2 }), key(0.7, { value: 0.9 }), key(1, { value: 0 })]
        },
        {
          position: [key(0, { x: vec.x * 0.2, y: vec.y * 0.2 }), key(0.2, { x: -0.02 * intensity, y: 0.01 * intensity }, "linear"), key(0.4, { x: 0.02 * intensity, y: -0.015 * intensity }, "linear"), key(1, { x: 0, y: 0 }, "linear")],
          rotation: [key(0, { value: -sign * 1.2 }), key(0.3, { value: sign * 0.8 }, "linear"), key(1, { value: 0 }, "linear")],
          opacity: [key(0, { value: 0 }), key(0.3, { value: 0.5 }), key(0.5, { value: 0.9 }), key(0.7, { value: 0.4 }), key(1, { value: 1 })]
        }
      );
    } else if (family === "blur") {
      outTracks = pair(
        { scale: [key(0, { value: 1 }), key(1, { value: 1 + 0.08 * intensity }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { scale: [key(0, { value: 1 + 0.08 * intensity }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "light") {
      outTracks = pair(
        { scale: [key(0, { value: 1 }), key(1, { value: 1.04 * intensity }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { scale: [key(0, { value: 0.98 }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "wipe" || family === "iris") {
      outTracks = pair(
        { opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "spin") {
      outTracks = pair(
        { rotation: [key(0, { value: 0 }), key(1, { value: sign * 18 * intensity }, easing)], scale: [key(0, { value: 1 }), key(1, { value: 1.15 }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { rotation: [key(0, { value: -sign * 18 * intensity }), key(1, { value: 0 }, easing)], scale: [key(0, { value: 0.88 }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "luma") {
      outTracks = pair(
        { opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "film-burn") {
      outTracks = pair(
        { scale: [key(0, { value: 1 }), key(1, { value: 1.1 }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { scale: [key(0, { value: 1.06 }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else if (family === "3d-roll") {
      var roll = vec.x === 0 && vec.y === 0 ? { x: -1, y: 0 } : vec;
      outTracks = pair(
        { rotation: [key(0, { value: 0 }), key(1, { value: sign * 8 * intensity }, easing)], scale: [key(0, { value: 1 }), key(1, { value: 0.92 }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { rotation: [key(0, { value: -sign * 8 * intensity }), key(1, { value: 0 }, easing)], scale: [key(0, { value: 1.08 }), key(1, { value: 1 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    } else {
      /* camera */
      outTracks = pair(
        { scale: [key(0, { value: 1 }), key(1, { value: 1 + 0.3 * intensity }, easing)], rotation: [key(0, { value: 0 }), key(1, { value: sign * 2 }, easing)], opacity: [key(0, { value: 1 }), key(1, { value: 0 }, easing)] },
        { scale: [key(0, { value: 1 + 0.2 * intensity }), key(1, { value: 1 }, easing)], rotation: [key(0, { value: -sign * 1.5 }), key(1, { value: 0 }, easing)], opacity: [key(0, { value: 0 }), key(1, { value: 1 }, easing)] }
      );
    }

    function makeMotion(tracks, delay, clipDuration) {
      var preset = {
        id: "transition-motion",
        name: item.name,
        category: "transition",
        build: function () { return { tracks: tracks }; }
      };
      return core.buildMotion(preset, {
        duration: d,
        intensity: 1,
        delay: delay,
        easing: "auto",
        direction: "left"
      }, clipDuration);
    }

    return {
      outgoing: makeMotion(outTracks.out, Math.max(0, durationA - d), durationA),
      incoming: makeMotion(outTracks.in, 0, durationB),
      duration: d
    };
  }

  function nativeEffectSpec(effectId) {
    for (var i = 0; i < EFFECTS.length; i++) if (EFFECTS[i].id === effectId) return EFFECTS[i].native;
    return null;
  }

  NOOR.studioData = {
    LOOKS: LOOKS,
    ASPECTS: ASPECTS,
    ARABIC_SAMPLE: ARABIC_SAMPLE,
    ENGLISH_SAMPLE: ENGLISH_SAMPLE,
    MODULES: MODULES,
    TITLE_LAYOUTS: TITLE_LAYOUTS,
    TITLE_ANIMATIONS: TITLE_ANIMATIONS,
    TRANSITION_FAMILIES: TRANSITION_FAMILIES,
    TRANSITION_DIRECTIONS: TRANSITION_DIRECTIONS,
    TRANSITION_STYLES: TRANSITION_STYLES,
    EFFECTS: EFFECTS,
    EFFECT_STYLES: EFFECT_STYLES,
    GRAPHIC_TEMPLATES: GRAPHIC_TEMPLATES,
    GRAPHIC_STYLES: GRAPHIC_STYLES,
    AUDIO_TYPES: AUDIO_TYPES,
    AUDIO_VARIANTS: AUDIO_VARIANTS,
    ITEMS: ITEMS,
    getItems: getItems,
    getItem: getItem,
    defaultParams: defaultParams,
    categories: categories,
    aspectSize: aspectSize,
    look: look,
    dirVector: dirVector,
    buildTransitionMotions: buildTransitionMotions,
    nativeEffectSpec: nativeEffectSpec,
    counts: {
      titles: titles.length,
      transitions: transitions.length,
      effects: effects.length,
      graphics: graphics.length,
      audio: sounds.length
    }
  };
})(typeof window !== "undefined" ? window : this);
