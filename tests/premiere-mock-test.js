/*
 * Premiere host adapter test.
 * Runs the real js/host.js Premiere branch against a mock of the documented
 * Premiere Pro UXP API. This verifies component discovery, keyframe creation,
 * value conversion, transaction execution, markers and error paths without
 * needing Premiere installed.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");

/* ------------------------------------------------------------------ *
 * Mock Premiere UXP objects
 * ------------------------------------------------------------------ */
class MockTickTime {
  constructor(seconds) { this.seconds = Number(seconds) || 0; }
  static createWithSeconds(seconds) { return new MockTickTime(seconds); }
  add(other) { return new MockTickTime(this.seconds + (other.seconds || 0)); }
  subtract(other) { return new MockTickTime(this.seconds - (other.seconds || 0)); }
  multiply(factor) { return new MockTickTime(this.seconds * factor); }
}

function makeParam(displayName, type, startValue) {
  return {
    displayName,
    type,
    timeVarying: false,
    keyframes: [],
    interpolationMode: null,
    interpolationActions: [],
    startValue: startValue !== undefined ? startValue : (type === "point" ? [0, 0] : 0),
    async areKeyframesSupported() { return true; },
    async getValueAtTime(tickTime) {
      const at = tickTime && typeof tickTime.seconds === "number" ? tickTime.seconds : 0;
      if (this.keyframes.length) {
        const sorted = this.keyframes.slice().sort((a, b) => a.time - b.time);
        let chosen = sorted[0];
        for (const kf of sorted) {
          if (kf.time <= at + 1e-9) chosen = kf;
        }
        const value = chosen.value;
        if (type === "point") {
          return { value: Array.isArray(value) ? value.slice() : [value.x, value.y] };
        }
        return { value };
      }
      if (type === "point") {
        if (Array.isArray(this.startValue)) return { value: this.startValue.slice() };
        return { value: [this.startValue.x, this.startValue.y] };
      }
      return { value: Number(this.startValue) };
    },
    async getStartValue() {
      if (type === "point") {
        if (Array.isArray(this.startValue)) return { x: this.startValue[0], y: this.startValue[1] };
        return { x: this.startValue.x, y: this.startValue.y };
      }
      return this.startValue;
    },
    createSetTimeVaryingAction(flag) {
      return { kind: "timeVarying", apply: () => { this.timeVarying = flag; } };
    },
    createSetInterpolationAtKeyframeAction(tickTime, mode) {
      const self = this;
      return {
        kind: "interpolation",
        apply: () => {
          self.interpolationActions.push({ time: tickTime.seconds, mode });
        }
      };
    },
    createKeyframe(value) {
      const self = this;
      return {
        position: new MockTickTime(0),
        value: { value },
        async setTemporalInterpolationMode(mode) {
          self.interpolationMode = mode;
          return true;
        }
      };
    },
    createAddKeyframeAction(keyframe) {
      const self = this;
      return {
        kind: "addKeyframe",
        apply: () => {
          let value = keyframe.value.value;
          if (self.type === "point") {
            value = { x: value.x, y: value.y };
          }
          self.keyframes.push({
            time: keyframe.position.seconds,
            value,
            mode: self.interpolationMode
          });
        }
      };
    },
    createSetValueAction(keyframe) {
      const self = this;
      return {
        kind: "setValue",
        apply: () => {
          let value = keyframe.value.value;
          self.keyframes.push({ time: 0, value, mode: "set" });
        }
      };
    },
    getKeyframeListAsTickTimes() {
      return this.keyframes.map((kf) => new MockTickTime(kf.time));
    }
  };
}

function makeMotionComponent() {
  const params = [
    makeParam("Position", "point", [960, 540]),
    makeParam("Scale", "number", 100),
    makeParam("Rotation", "number", 0),
    makeParam("Anchor Point", "point", [960, 540])
  ];
  return {
    matchName: "ADBE Motion",
    displayName: "Motion",
    getMatchName: async () => "ADBE Motion",
    getDisplayName: async () => "Motion",
    getParamCount: () => params.length,
    getParam: (index) => params[index],
    params
  };
}

function makeOpacityComponent() {
  const params = [makeParam("Opacity", "number", 100), makeParam("Blend Mode", "number")];
  return {
    matchName: "ADBE Opacity",
    displayName: "Opacity",
    getMatchName: async () => "ADBE Opacity",
    getDisplayName: async () => "Opacity",
    getParamCount: () => params.length,
    getParam: (index) => params[index],
    params
  };
}

function makeVolumeComponent() {
  const params = [makeParam("Level", "number"), makeParam("Bypass", "number")];
  return {
    matchName: "ADBE Volume",
    displayName: "Volume",
    getMatchName: async () => "ADBE Volume",
    getDisplayName: async () => "Volume",
    getParamCount: () => params.length,
    getParam: (index) => params[index],
    params
  };
}

function makeTimeRemapComponent() {
  const params = [makeParam("Speed", "number"), makeParam("Source Frame", "number")];
  return {
    matchName: "ADBE Time Remap",
    displayName: "Time Remapping",
    getMatchName: async () => "ADBE Time Remap",
    getDisplayName: async () => "Time Remapping",
    getParamCount: () => params.length,
    getParam: (index) => params[index],
    params
  };
}

function makeChain(motion, opacity, extra) {
  const components = [motion, opacity].concat(extra || []).filter(Boolean);
  return {
    inserted: [],
    getComponentCount: () => components.length,
    getComponentAtIndex: (index) => components[index],
    createInsertComponentAction: (component, index) => ({
      kind: "insertComponent",
      apply: () => { components.splice(index, 0, component); }
    })
  };
}

function makeClip(name, startSeconds, durationSeconds, components) {
  const motion = components.motion === undefined ? makeMotionComponent() : components.motion;
  const opacity = components.opacity === undefined ? makeOpacityComponent() : components.opacity;
  const chain = makeChain(motion, opacity, components.extra);
  const inPoint = components.inPoint === undefined ? 5 : components.inPoint;
  const outPoint = components.outPoint === undefined ? inPoint + durationSeconds : components.outPoint;
  const speed = components.speed === undefined ? 1 : components.speed;
  const reversed = components.reversed === undefined ? false : components.reversed;
  return {
    name,
    startSeconds,
    durationSeconds,
    motion,
    opacity,
    chain,
    getComponentChain: async () => chain,
    getName: async () => name,
    getStartTime: async () => new MockTickTime(startSeconds),
    getEndTime: async () => new MockTickTime(startSeconds + durationSeconds),
    getDuration: async () => new MockTickTime(durationSeconds),
    getInPoint: async () => new MockTickTime(inPoint),
    getOutPoint: async () => new MockTickTime(outPoint),
    speed,
    reversed,
    getSpeed: async function () { return this.speed; },
    isSpeedReversed: async function () { return this.reversed; },
    getTrackIndex: async () => 0,
    transitionActions: [],
    createAddVideoTransitionAction(transition, options) {
      const self = this;
      return {
        kind: "addTransition",
        apply: () => {
          self.transitionActions.push({ transition, options });
        }
      };
    },
    getIsSelected: async () => true,
    getTrackItems: () => []
  };
}

function makeEffectComponent(matchName) {
  const display = matchName.replace(/^(PR\.)?ADBE\s*/, "");
  const names = /Glow/i.test(matchName)
    ? ["Glow Threshold", "Glow Radius", "Glow Intensity"]
    : /Blur/i.test(matchName)
      ? ["Blurriness", "Direction", "Blur Length"]
      : /Noise/i.test(matchName)
        ? ["Amount of Noise"]
        : /Lens Flare/i.test(matchName)
          ? ["Flare Brightness"]
          : /Lumetri/i.test(matchName)
            ? ["Contrast", "Saturation", "Temperature"]
            : ["Amount"];
  const params = names.map((name) => makeParam(name, "number"));
  return {
    matchName,
    displayName: display,
    params,
    getMatchName: async () => matchName,
    getDisplayName: async () => display,
    getParamCount: () => params.length,
    getParam: (index) => params[index]
  };
}

function createMockPremiere(options = {}) {
  const clipA = makeClip("Clip A", 0, 3, { inPoint: 5, outPoint: 8 });
  const clipB = makeClip("Clip B", options.clipBStart == null ? 3 : options.clipBStart, 2.5, { inPoint: 20, outPoint: 22.5 });
  const audioClip = makeClip("Audio A", 0, 4, { motion: null, opacity: null, extra: [makeVolumeComponent()] });
  const remapClip = makeClip("Ramp Clip", 0, 4, { extra: [makeTimeRemapComponent()] });
  let selected = options.selected || [clipA];
  let playhead = options.playhead || 1;
  const markerActions = [];
  const projects = [];
  const importedFiles = [];
  const insertions = [];
  const writes = [];
  let lastFolderName = "";
  let lastImportedName = "";
  const projectItem = { name: "Mock Imported Item", type: 1 };

  const sequence = {
    name: "Mock Sequence",
    getSelection: async () => ({
      getTrackItems: async () => selected
    }),
    getPlayerPosition: async () => new MockTickTime(playhead),
    getVideoTrackCount: async () => 1,
    getVideoTrack: async () => ({
      getTrackItems: () => [clipA, clipB]
    }),
    getAudioTrackCount: async () => 1,
    getSettings: async () => ({
      getVideoFrameRect: async () => ({ width: 1920, height: 1080 }),
      getVideoFrameRate: () => ({ value: 30 })
    }),
    getFrameSize: async () => ({ width: 1920, height: 1080 })
  };

  const root = {
    getItems: async () => (lastImportedName ? [{ name: lastImportedName, type: 1, nameValue: lastImportedName }] : [projectItem])
  };

  const project = {
    name: "Mock Project",
    getActiveSequence: async () => sequence,
    getSequences: async () => [sequence],
    getRootItem: async () => root,
    importFiles: async (paths, suppressUI, targetBin, asStill) => {
      importedFiles.push({ paths: paths.slice(), suppressUI, targetBin, asStill });
      if (paths.length) {
        lastImportedName = String(paths[0]).split(/[\\/]/).pop().replace(/\.\w+$/, "");
      }
      return true;
    },
    lockedAccess: (callback) => callback(),
    executeTransaction: (callback, undoString) => {
      const transaction = { undoString, actions: [] };
      const compound = {
        addAction(action) {
          transaction.actions.push(action);
          action.apply();
          return true;
        }
      };
      callback(compound);
      projects.push(transaction);
      return true;
    }
  };

  function AddTransitionOptions() {
    this.applyToStart = false;
    this.duration = 0;
    this.transitionAlignment = 0;
    this.forceSingleSided = false;
  }
  AddTransitionOptions.prototype.setApplyToStart = function (v) { this.applyToStart = v; return this; };
  AddTransitionOptions.prototype.setDuration = function (v) { this.duration = v; return this; };
  AddTransitionOptions.prototype.setTransitionAlignment = function (v) { this.transitionAlignment = v; return this; };
  AddTransitionOptions.prototype.setForceSingleSided = function (v) { this.forceSingleSided = v; return this; };

  const effectNames = [
    "PR.ADBE Glow",
    "PR.ADBE Gaussian Blur 2",
    "PR.ADBE Directional Blur",
    "PR.ADBE Noise",
    "PR.ADBE Lens Flare",
    "PR.ADBE Lumetri",
    "PR.ADBE VR Digital Glitch"
  ];

  const ppro = {
    Project: {
      getActiveProject: async () => project
    },
    Constants: {
      TrackItemType: { CLIP: 1 },
      InterpolationMode: { BEZIER: 0, HOLD: 1, LINEAR: 2 }
    },
    TickTime: MockTickTime,
    PointF: function PointF(x, y) { this.x = x; this.y = y; },
    Keyframe: {
      INTERPOLATION_MODE_BEZIER: 0
    },
    AddTransitionOptions: AddTransitionOptions,
    Markers: {
      getMarkers: async () => ({
        createAddMarkerAction(name, type, startTime, duration, comments) {
          return {
            apply: () => markerActions.push({ name, type, startTime: startTime.seconds, duration: duration.seconds, comments })
          };
        }
      })
    },
    TransitionFactory: {
      getVideoTransitionMatchNames: async () => ["Cross Dissolve", "Dip to Black", "Cross Zoom", "Wipe", "Iris Round"],
      createVideoTransition: async (name) => ({ name })
    },
    VideoFilterFactory: {
      getMatchNames: async () => effectNames.slice(),
      createComponent: async (name) => makeEffectComponent(name)
    },
    SequenceEditor: {
      getEditor: () => ({
        createOverwriteItemAction: (item, time, videoTrackIndex, audioTrackIndex) => ({
          kind: "overwrite",
          apply: () => insertions.push({ item, time: time.seconds, videoTrackIndex, audioTrackIndex })
        })
      })
    }
  };

  const uxp = {
    storage: {
      localFileSystem: {
        formats: { utf8: "utf8", binary: "binary" },
        getFolder: async () => ({
          createFolder: async (name) => {
            lastFolderName = name;
            return {
              createFile: async (filename) => ({
                name: filename,
                nativePath: "C:/mock/" + name + "/" + filename,
                write: async (data) => { writes.push({ folder: name, name: filename, size: data.byteLength || data.length || 0 }); }
              })
            };
          },
          createFile: async (filename) => ({
            name: filename,
            nativePath: "C:/mock/" + filename,
            write: async (data) => { writes.push({ folder: "", name: filename, size: data.byteLength || data.length || 0 }); }
          })
        }),
        getFileForSaving: async () => ({
          write: async () => true,
          name: "mock.json",
          nativePath: "C:/mock.json"
        }),
        getFileForOpening: async () => ({
          read: async () => "{}",
          name: "mock.json",
          nativePath: "C:/mock.json"
        })
      }
    }
  };

  return {
    ppro,
    uxp,
    sequence,
    project,
    clipA,
    clipB,
    audioClip,
    remapClip,
    markerActions,
    transactions: projects,
    importedFiles,
    insertions,
    writes,
    getLastFolderName: () => lastFolderName,
    setSelection: (clips) => { selected = clips; },
    setPlayhead: (seconds) => { playhead = seconds; }
  };
}

/* ------------------------------------------------------------------ *
 * Load the app scripts in a VM sandbox
 * ------------------------------------------------------------------ */
function loadNoor(mock) {
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Error,
    isFinite,
    parseInt,
    parseFloat,
    navigator: { clipboard: null },
    document: {
      createElement: () => ({
        style: {},
        appendChild() {},
        setAttribute() {},
        select() {}
      }),
      body: { appendChild() {}, removeChild() {} },
      execCommand: () => false
    }
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  sandbox.require = (id) => {
    if (id === "premierepro") return mock.ppro;
    if (id === "uxp") return mock.uxp;
    throw new Error("Unexpected require: " + id);
  };
  vm.createContext(sandbox);
  ["js/core.js", "js/studio-data.js", "js/studio-export.js", "js/host.js"].forEach((file) => {
    const code = fs.readFileSync(path.join(ROOT, file), "utf8");
    vm.runInContext(code, sandbox, { filename: file });
  });
  return sandbox.NOOR;
}

/* ------------------------------------------------------------------ *
 * Tests
 * ------------------------------------------------------------------ */
async function main() {
  const results = [];
  function test(name, fn) {
    try {
      fn();
      results.push({ name, ok: true, detail: "" });
    } catch (error) {
      results.push({ name, ok: false, detail: error.message });
    }
  }
  async function testAsync(name, fn) {
    try {
      await fn();
      results.push({ name, ok: true, detail: "" });
    } catch (error) {
      results.push({ name, ok: false, detail: error.message });
    }
  }

  const mock = createMockPremiere();
  const NOOR = loadNoor(mock);
  const host = await NOOR.createHost({ getState: () => ({ sequence: {} }) });

  test("Premiere host detected", () => assert.strictEqual(host.kind, "premiere"));

  const context = await host.getContext();
  test("Project context", () => {
    assert.strictEqual(context.projectName, "Mock Project");
    assert.strictEqual(context.sequenceName, "Mock Sequence");
    assert.strictEqual(context.width, 1920);
    assert.strictEqual(context.height, 1080);
    assert.strictEqual(context.fps, 30);
  });
  test("Selection context", () => {
    assert.strictEqual(context.selectedCount, 1);
    assert.strictEqual(JSON.stringify(context.selectedNames), JSON.stringify(["Clip A"]));
  });

  const preset = NOOR.core.getPreset("whip-in");
  const motion = NOOR.core.buildMotion(preset, {
    duration: 0.45, intensity: 1, easing: "auto", delay: 0, direction: "left"
  }, 3);

  const report = await host.applyMotion(motion, { width: 1920, height: 1080, addMarker: true });
  test("Apply report", () => {
    assert.strictEqual(report.ok, true);
    assert.strictEqual(report.clipsApplied, 1);
    assert.ok(report.keyframes >= 6, "keyframe count " + report.keyframes);
    assert.strictEqual(report.source, "selection");
  });

  test("Transaction executed once", () => {
    assert.strictEqual(mock.transactions.length, 1);
    assert.ok(mock.transactions[0].undoString.includes("Whip In"));
    assert.ok(mock.transactions[0].actions.length >= 7, "actions " + mock.transactions[0].actions.length);
  });

  test("Motion values converted to native units", () => {
    const params = mock.clipA.motion.params;
    const position = params[0];
    const scale = params[1];
    const rotation = params[2];
    assert.strictEqual(position.timeVarying, true);
    assert.strictEqual(scale.timeVarying, true);
    assert.strictEqual(rotation.timeVarying, true);
    assert.strictEqual(position.keyframes.length, 2);
    assert.strictEqual(scale.keyframes.length, 2);
    assert.strictEqual(rotation.keyframes.length, 2);
    assert.ok(Math.abs(position.keyframes[0].value.x - (960 + 0.45 * 1920)) < 0.01,
      "x=" + position.keyframes[0].value.x);
    assert.ok(Math.abs(position.keyframes[0].value.y - 540) < 0.01);
    assert.ok(Math.abs(position.keyframes[1].value.x - 960) < 0.01);
    assert.ok(Math.abs(scale.keyframes[0].value - 110) < 0.01, "scale=" + scale.keyframes[0].value);
    assert.ok(Math.abs(scale.keyframes[1].value - 100) < 0.01);
    assert.ok(Math.abs(rotation.keyframes[0].value - (-5)) < 0.01);
    assert.ok(Math.abs(rotation.keyframes[1].value - 0) < 0.01);
  });

  test("Keyframes stored in media time from the clip in-point", () => {
    const params = mock.clipA.motion.params;
    assert.ok(Math.abs(params[0].keyframes[0].time - 5) < 0.001,
      "position first=" + params[0].keyframes[0].time);
    assert.ok(Math.abs(params[0].keyframes[1].time - 5.45) < 0.001,
      "position second=" + params[0].keyframes[1].time);
    assert.ok(Math.abs(params[1].keyframes[1].time - 5.45) < 0.001);
    assert.ok(Math.abs(mock.clipA.opacity.params[0].keyframes[1].time - 5.2025) < 0.001,
      "opacity second=" + mock.clipA.opacity.params[0].keyframes[1].time);
  });

  test("Bezier and linear interpolation actions", () => {
    const params = mock.clipA.motion.params;
    assert.ok(params[0].interpolationActions.length >= 2, "interpolation actions " + params[0].interpolationActions.length);
    assert.strictEqual(params[0].interpolationActions[0].mode, 0);
    assert.strictEqual(params[0].interpolationActions[0].time, 5);
  });

  test("Opacity keyframes written", () => {
    const opacity = mock.clipA.opacity.params[0];
    assert.strictEqual(opacity.timeVarying, true);
    assert.strictEqual(opacity.keyframes.length, 2);
    assert.ok(Math.abs(opacity.keyframes[0].value - 35) < 0.01, "opacity=" + opacity.keyframes[0].value);
    assert.ok(Math.abs(opacity.keyframes[1].value - 100) < 0.01);
  });

  test("Readback verification reports matching media times", () => {
    assert.ok(report.verification.length > 0, "verification entries");
    assert.ok(report.verification.every((line) => /\/\d+ keys verified/.test(line)), report.verification.join(" | "));
    assert.ok(report.verification.some((line) => line.startsWith("Position: 2/2")), report.verification.join(" | "));
  });

  test("Marker action added", () => {
    assert.strictEqual(mock.markerActions.length, 1);
    assert.ok(mock.markerActions[0].name.includes("Whip In"));
    assert.strictEqual(mock.markerActions[0].startTime, 0);
    assert.ok(mock.markerActions[0].comments.includes("Noor Motion Pro"));
  });

  /* Second clip is later on the timeline: keyframes must be offset by media in-point. */
  mock.setSelection([mock.clipB]);
  const reportB = await host.applyMotion(motion, {});
  test("Clip-relative time maps to media time", () => {
    const position = mock.clipB.motion.params[0];
    assert.ok(Math.abs(position.keyframes[0].time - 20) < 0.001, "first=" + position.keyframes[0].time);
    assert.ok(Math.abs(position.keyframes[1].time - 20.45) < 0.001,
      "second time=" + position.keyframes[1].time);
    assert.strictEqual(reportB.clipsApplied, 1);
  });

  /* Fallback when nothing is selected: topmost clip under the playhead. */
  mock.setSelection([]);
  mock.setPlayhead(1.2);
  const fallbackReport = await host.applyMotion(motion, {});
  test("Playhead fallback", () => {
    assert.strictEqual(fallbackReport.source, "playhead (V1)");
    assert.strictEqual(fallbackReport.clipsApplied, 1);
  });

  /* No clip under the playhead and no selection. */
  mock.setSelection([]);
  mock.setPlayhead(6);
  let noClipError = null;
  try { await host.applyMotion(motion, {}); } catch (error) { noClipError = error; }
  test("No clip error is descriptive", () => {
    assert.ok(noClipError);
    assert.ok(/No clip selected/i.test(noClipError.message));
  });

  /* Missing Motion component must fail with available component names. */
  const opacityOnlyMock = createMockPremiere();
  const opacityOnlyClip = makeClip("Opacity Only", 0, 2, {
    motion: null,
    opacity: makeOpacityComponent()
  });
  opacityOnlyMock.setSelection([opacityOnlyClip]);
  const NOOR2 = loadNoor(opacityOnlyMock);
  const host2 = await NOOR2.createHost({ getState: () => ({ sequence: {} }) });
  let motionError = null;
  try {
    await host2.applyMotion(NOOR2.core.buildMotion(NOOR2.core.getPreset("fade-in"), NOOR2.core.defaultParams(NOOR2.core.getPreset("fade-in")), 2), {});
  } catch (error) { motionError = error; }
  test("Missing Motion component error", () => {
    assert.ok(motionError);
    assert.ok(/No Motion component/i.test(motionError.message));
    assert.ok(/Opacity/i.test(motionError.message));
  });

  /* Multiple selected clips. */
  const multi = createMockPremiere({ selected: [] });
  multi.setSelection([multi.clipA, multi.clipB]);
  multi.clipA.motion.params[1].startValue = 80;
  multi.clipB.motion.params[1].startValue = 150;
  const NOOR3 = loadNoor(multi);
  const host3 = await NOOR3.createHost({ getState: () => ({ sequence: {} }) });
  const multiReport = await host3.applyMotion(
    NOOR3.core.buildMotion(NOOR3.core.getPreset("pop-in"), NOOR3.core.defaultParams(NOOR3.core.getPreset("pop-in")), 3), {}
  );
  test("Multiple selected clips", () => {
    assert.strictEqual(multiReport.clipsApplied, 2);
    assert.strictEqual(multi.transactions.length, 1);
    assert.strictEqual(multi.clipA.motion.params[1].keyframes.length, 3);
    assert.strictEqual(multi.clipB.motion.params[1].keyframes.length, 3);
    assert.strictEqual(multiReport.preserved, true);
    assert.strictEqual(multiReport.preservedBases[0].scale, 80);
    assert.strictEqual(multiReport.preservedBases[1].scale, 150);
    assert.notStrictEqual(multi.clipA.motion.params[1].keyframes[0].value, multi.clipB.motion.params[1].keyframes[0].value);
  });

  /* Delayed animation includes a hold keyframe at clip start. */
  const delayed = createMockPremiere();
  const NOORD = loadNoor(delayed);
  const hostD = await NOORD.createHost({ getState: () => ({ sequence: {} }) });
  const delayedMotion = NOORD.core.buildMotion(
    NOORD.core.getPreset("fade-in"),
    { duration: 0.5, intensity: 1, delay: 0.4, easing: "auto", direction: "left" },
    2
  );
  await hostD.applyMotion(delayedMotion, {});
  test("Delayed hold keyframe", () => {
    const opacity = delayed.clipA.opacity.params[0];
    assert.ok(Math.abs(opacity.keyframes[0].time - 5) < 0.001, "first=" + opacity.keyframes[0].time);
    assert.ok(Math.abs(opacity.keyframes[0].value - 0) < 0.01);
    assert.ok(Math.abs(opacity.keyframes[1].time - 5.4) < 0.001, "second=" + opacity.keyframes[1].time);
    assert.ok(Math.abs(opacity.keyframes[2].value - 100) < 0.01);
  });

  /* Preserve existing clip transform (intelligent motion engine). */
  const baseMock = createMockPremiere();
  baseMock.clipA.motion.params[0].startValue = [1100, 620];
  baseMock.clipA.motion.params[1].startValue = 140;
  baseMock.clipA.motion.params[2].startValue = 20;
  baseMock.clipA.motion.params[3].startValue = [700, 300];
  baseMock.clipA.opacity.params[0].startValue = 50;
  baseMock.setSelection([baseMock.clipA]);
  const NOORB = loadNoor(baseMock);
  const hostB = await NOORB.createHost({ getState: () => ({ sequence: {} }) });
  const preserveReport = await hostB.applyMotion(
    NOORB.core.buildMotion(NOORB.core.getPreset("whip-in"), { duration: 0.45, intensity: 1, easing: "auto", delay: 0, direction: "left" }, 3),
    {}
  );
  test("Preserves existing Position, Scale and Rotation", () => {
    const params = baseMock.clipA.motion.params;
    assert.strictEqual(preserveReport.preserved, true);
    assert.ok(Math.abs(params[0].keyframes[0].value.x - (1100 + 0.45 * 1920)) < 0.01,
      "x=" + params[0].keyframes[0].value.x);
    assert.ok(Math.abs(params[0].keyframes[0].value.y - 620) < 0.01);
    assert.ok(Math.abs(params[1].keyframes[0].value - 154) < 0.01, "scale=" + params[1].keyframes[0].value);
    assert.ok(Math.abs(params[2].keyframes[0].value - 15) < 0.01, "rotation=" + params[2].keyframes[0].value);
    assert.strictEqual(baseMock.clipA.motion.params[3].keyframes.length, 0, "anchor point untouched");
  });

  test("Preserves existing Opacity as the final value", () => {
    const opacity = baseMock.clipA.opacity.params[0];
    assert.ok(Math.abs(opacity.keyframes[0].value - 17.5) < 0.01, "first=" + opacity.keyframes[0].value);
    assert.ok(Math.abs(opacity.keyframes[opacity.keyframes.length - 1].value - 50) < 0.01,
      "last=" + opacity.keyframes[opacity.keyframes.length - 1].value);
    const base = preserveReport.preservedBases[0];
    assert.strictEqual(base.scale, 140);
    assert.strictEqual(base.rotation, 20);
    assert.strictEqual(base.opacity, 50);
    assert.strictEqual(base.read.anchor, true);
  });

  /* Speed change and reversed clips use media-time mapping. */
  const speedMock = createMockPremiere();
  speedMock.clipA.speed = 2;
  speedMock.setSelection([speedMock.clipA]);
  const NOORS = loadNoor(speedMock);
  const hostS = await NOORS.createHost({ getState: () => ({ sequence: {} }) });
  await hostS.applyMotion(
    NOORS.core.buildMotion(NOORS.core.getPreset("fade-in"), { duration: 0.5, intensity: 1, delay: 0, easing: "auto", direction: "left" }, 3),
    {}
  );
  test("Speed change maps timeline offset to media time", () => {
    const opacity = speedMock.clipA.opacity.params[0];
    assert.ok(Math.abs(opacity.keyframes[0].time - 5) < 0.001, "first=" + opacity.keyframes[0].time);
    assert.ok(Math.abs(opacity.keyframes[1].time - 6) < 0.001, "second=" + opacity.keyframes[1].time);
  });

  const reverseMock = createMockPremiere();
  reverseMock.clipA.reversed = true;
  reverseMock.setSelection([reverseMock.clipA]);
  const NOORR = loadNoor(reverseMock);
  const hostR = await NOORR.createHost({ getState: () => ({ sequence: {} }) });
  await hostR.applyMotion(
    NOORR.core.buildMotion(NOORR.core.getPreset("fade-in"), { duration: 0.5, intensity: 1, delay: 0, easing: "auto", direction: "left" }, 3),
    {}
  );
  test("Reversed clip maps from the out-point", () => {
    const opacity = reverseMock.clipA.opacity.params[0];
    assert.ok(Math.abs(opacity.keyframes[0].time - (8 - 1 / 30)) < 0.001, "first=" + opacity.keyframes[0].time);
    assert.ok(Math.abs(opacity.keyframes[1].time - 7.5) < 0.001, "second=" + opacity.keyframes[1].time);
  });

  /* Studio: native transition insertion. */
  const transitionMock = createMockPremiere();
  transitionMock.setSelection([transitionMock.clipB]);
  const NOORT = loadNoor(transitionMock);
  const hostT = await NOORT.createHost({ getState: () => ({ sequence: {} }) });
  const dissolve = NOORT.studioData.getItem("transitions", "transition-dissolve-center-soft");
  const dissolveReport = await hostT.applyTransition(dissolve, NOORT.studioData.defaultParams(dissolve));
  test("Native transition insertion", () => {
    assert.strictEqual(dissolveReport.ok, true);
    assert.strictEqual(dissolveReport.nativeTransition, "Cross Dissolve");
    assert.strictEqual(dissolveReport.motionFallback, false);
    assert.strictEqual(dissolveReport.status, "submitted");
    assert.strictEqual(dissolveReport.verified, false);
    assert.strictEqual(dissolveReport.gap, 0);
    assert.strictEqual(transitionMock.clipB.transitionActions.length, 1);
    assert.strictEqual(dissolveReport.outgoing, "Clip A");
    assert.strictEqual(dissolveReport.incoming, "Clip B");
  });

  const gapMock = createMockPremiere({ clipBStart: 10 });
  gapMock.setSelection([gapMock.clipB]);
  const NOORG = loadNoor(gapMock);
  const hostG = await NOORG.createHost({ getState: () => ({ sequence: {} }) });
  const gapItem = NOORG.studioData.getItem("transitions", "transition-dissolve-center-soft");
  let gapError = null;
  try {
    await hostG.applyTransition(gapItem, NOORG.studioData.defaultParams(gapItem));
  } catch (error) {
    gapError = error;
  }
  test("Transition rejects a non-adjacent cut", () => {
    assert.ok(gapError, "expected an error");
    assert.ok(/gap/i.test(gapError.message), gapError.message);
  });

  const fastDissolve = NOORT.studioData.defaultParams(dissolve);
  fastDissolve.speed = 2;
  const fastDissolveReport = await hostT.applyTransition(dissolve, fastDissolve);
  test("Transition speed shortens the applied duration", () => {
    assert.strictEqual(fastDissolveReport.ok, true);
    assert.ok(fastDissolveReport.duration < dissolveReport.duration,
      "fast=" + fastDissolveReport.duration + " normal=" + dissolveReport.duration);
    assert.strictEqual(fastDissolveReport.status, "submitted");
  });

  const whip = NOORT.studioData.getItem("transitions", "transition-whip-left-hard");
  const whipReport = await hostT.applyTransition(whip, NOORT.studioData.defaultParams(whip));
  test("Paired motion transition fallback", () => {
    assert.strictEqual(whipReport.ok, true);
    assert.strictEqual(whipReport.nativeTransition, null);
    assert.strictEqual(whipReport.motionFallback, true);
    assert.strictEqual(whipReport.fallbackMode, "paired-motion");
    assert.strictEqual(whipReport.status, "applied");
    assert.strictEqual(whipReport.verified, true);
    assert.ok(whipReport.keyframes > 0, "keyframes " + whipReport.keyframes);
    assert.ok(transitionMock.clipA.motion.params[0].keyframes.length > 0, "clip A keyframes");
    assert.ok(transitionMock.clipB.motion.params[0].keyframes.length > 0, "clip B keyframes");
  });

  const camera = NOORT.studioData.getItem("transitions", "transition-camera-up-soft");
  const cameraReport = await hostT.applyTransition(camera, NOORT.studioData.defaultParams(camera));
  test("Camera transition direction", () => {
    assert.strictEqual(cameraReport.ok, true);
    assert.ok(cameraReport.keyframes > 0);
  });

  /* Studio: native video effect insertion. */
  const effectMock = createMockPremiere();
  effectMock.setSelection([effectMock.clipA]);
  const NOORE = loadNoor(effectMock);
  const hostE = await NOORE.createHost({ getState: () => ({ sequence: {} }) });
  const glow = NOORE.studioData.getItem("effects", "effect-glow-subtle");
  const effectReport = await hostE.applyNativeEffect(glow, NOORE.studioData.defaultParams(glow));
  test("Native effect insertion", () => {
    assert.strictEqual(effectReport.ok, true);
    assert.strictEqual(effectReport.nativeEffect, "PR.ADBE Glow");
    assert.ok(effectReport.paramsSet.length >= 2, effectReport.paramsSet.join(", "));
    const inserted = effectMock.clipA.chain.getComponentAtIndex(2);
    assert.ok(inserted && /Glow/i.test(inserted.matchName), "inserted component");
    assert.ok(inserted.params[0].keyframes.length > 0, "effect parameter written");
  });

  /* Studio: generated PNG sequence write/import/insert. */
  const assetMock = createMockPremiere();
  const NOORA = loadNoor(assetMock);
  const hostA = await NOORA.createHost({ getState: () => ({ sequence: {} }) });
  const frameData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const pngReport = await hostA.savePngSequence({
    name: "Test Title",
    frames: [{ name: "test-title_0001.png", dataUrl: frameData }, { name: "test-title_0002.png", dataUrl: frameData }],
    insert: true,
    videoTrack: 0
  });
  test("PNG sequence write + import + insert", () => {
    assert.strictEqual(pngReport.ok, true);
    assert.strictEqual(pngReport.frames, 2);
    assert.strictEqual(assetMock.writes.length, 2);
    assert.strictEqual(assetMock.importedFiles.length, 1);
    assert.strictEqual(assetMock.importedFiles[0].asStill, true);
    assert.strictEqual(assetMock.insertions.length, 1);
    assert.strictEqual(assetMock.insertions[0].videoTrackIndex, 0);
    assert.strictEqual(pngReport.inserted, true);
  });

  /* Studio: WAV write/import/insert. */
  const wavBytes = new Uint8Array(48);
  wavBytes.set([82, 73, 70, 70, 36, 0, 0, 0, 87, 65, 86, 69]);
  const wavReport = await hostA.saveAudio({
    filename: "test-impact.wav",
    wavBytes: wavBytes,
    insert: true
  });
  test("WAV write + import + audio insertion", () => {
    assert.strictEqual(wavReport.ok, true);
    assert.ok(assetMock.writes.length >= 3, "writes " + assetMock.writes.length);
    assert.strictEqual(assetMock.insertions.length, 2);
    assert.strictEqual(assetMock.insertions[1].audioTrackIndex, 0);
    assert.strictEqual(wavReport.inserted, true);
  });

  /* Selection property reading. */
  mock.setSelection([mock.clipA]);
  const selection = await host.inspectSelection();
  test("Selection properties read", () => {
    assert.strictEqual(selection.sequenceName, "Mock Sequence");
    assert.strictEqual(selection.selectedCount, 1);
    const clip = selection.clips[0];
    assert.strictEqual(clip.name, "Clip A");
    assert.strictEqual(clip.type, "video");
    assert.strictEqual(clip.flags.motion, true);
    assert.strictEqual(clip.flags.opacity, true);
    assert.strictEqual(clip.speed, 1);
    assert.ok(clip.params.length >= 3, "params " + clip.params.length);
    assert.ok(clip.components.join(",").includes("Motion"));
  });

  /* Native speed ramp through Time Remapping. */
  const rampMock = createMockPremiere();
  rampMock.setSelection([rampMock.remapClip]);
  const NOORP = loadNoor(rampMock);
  const hostP = await NOORP.createHost({ getState: () => ({ sequence: {} }) });
  const rampReport = await hostP.applySpeedRamp({ startSpeed: 100, peakSpeed: 40, endSpeed: 120 });
  test("Native speed ramp writes Time Remapping keys", () => {
    assert.strictEqual(rampReport.ok, true);
    assert.strictEqual(rampReport.nativeEffect, "Time Remapping");
    assert.strictEqual(rampReport.keyframes, 3);
    assert.strictEqual(rampReport.verified, true);
    const speedParam = rampMock.remapClip.chain.getComponentAtIndex(2).params[0];
    assert.strictEqual(speedParam.timeVarying, true);
    assert.strictEqual(speedParam.keyframes.length, 3);
    assert.ok(Math.abs(speedParam.keyframes[0].value - 100) < 0.01);
    assert.ok(Math.abs(speedParam.keyframes[1].value - 40) < 0.01);
    assert.ok(Math.abs(speedParam.keyframes[2].value - 120) < 0.01);
    assert.ok(speedParam.keyframes[2].time <= 9, "clamped to out point: " + speedParam.keyframes[2].time);
  });

  const peakReport = await hostP.applySpeedRamp({ startSpeed: 100, peakSpeed: 40, endSpeed: 100, peakPosition: 0.25 });
  test("Speed ramp peak position", () => {
    const speedParam = rampMock.remapClip.chain.getComponentAtIndex(2).params[0];
    const lastThree = speedParam.keyframes.slice(-3);
    assert.strictEqual(peakReport.keyframes, 3);
    assert.ok(Math.abs(lastThree[1].time - (5 + 0.25 * 4)) < 0.01, "peak=" + lastThree[1].time);
  });

  const linearRampReport = await hostP.applySpeedRamp({ startSpeed: 100, peakSpeed: 40, endSpeed: 100, curve: "linear" });
  test("Speed ramp linear curve", () => {
    const speedParam = rampMock.remapClip.chain.getComponentAtIndex(2).params[0];
    const lastModes = speedParam.interpolationActions.slice(-3).map(function (entry) { return entry.mode; });
    assert.strictEqual(linearRampReport.keyframes, 3);
    assert.ok(lastModes.every(function (mode) { return mode === 2; }), "modes=" + lastModes.join(","));
  });

  const noRemapMock = createMockPremiere();
  noRemapMock.setSelection([noRemapMock.clipA]);
  const NOORN = loadNoor(noRemapMock);
  const hostN = await NOORN.createHost({ getState: () => ({ sequence: {} }) });
  let remapError = null;
  try { await hostN.applySpeedRamp({}); } catch (error) { remapError = error; }
  test("Speed ramp without Time Remapping reports clearly", () => {
    assert.ok(remapError, "expected an error");
    assert.ok(/Time Remapping is not available/i.test(remapError.message), remapError.message);
  });

  /* Native motion blur uses a real blur effect. */
  const blurReport = await hostE.applyMotionBlur({ length: 14, angle: 45 });
  test("Native motion blur inserts Directional Blur", () => {
    assert.strictEqual(blurReport.ok, true);
    assert.strictEqual(blurReport.kind, "motion-blur");
    assert.strictEqual(blurReport.nativeEffect, "PR.ADBE Directional Blur");
    assert.strictEqual(blurReport.verified, true);
    assert.ok(blurReport.details[0].includes("motion blur"));
  });

  /* Native audio volume and fades. */
  const audioMock = createMockPremiere();
  audioMock.setSelection([audioMock.audioClip]);
  const NOORU = loadNoor(audioMock);
  const hostU = await NOORU.createHost({ getState: () => ({ sequence: {} }) });
  const audioReport = await hostU.applyAudioFade({ volumeDb: -6, fadeIn: 0.5, fadeOut: 0.5 });
  test("Native audio volume + fades", () => {
    assert.strictEqual(audioReport.ok, true);
    assert.strictEqual(audioReport.kind, "audio-fade");
    assert.strictEqual(audioReport.verified, true);
    assert.strictEqual(audioReport.keyframes, 4);
    const level = audioMock.audioClip.chain.getComponentAtIndex(0).params[0];
    assert.strictEqual(level.timeVarying, true);
    assert.strictEqual(level.keyframes.length, 4);
    assert.ok(Math.abs(level.keyframes[0].value - (-100)) < 0.01);
    assert.ok(Math.abs(level.keyframes[1].value - (-6)) < 0.01);
    assert.ok(Math.abs(level.keyframes[2].value - (-6)) < 0.01);
    assert.ok(Math.abs(level.keyframes[3].value - (-100)) < 0.01);
  });

  const smoothAudioReport = await hostU.applyAudioFade({ volumeDb: -6, fadeIn: 0.5, fadeOut: 0.5, curve: "smooth" });
  test("Audio fade smooth curve", () => {
    assert.strictEqual(smoothAudioReport.keyframes, 10);
    assert.strictEqual(smoothAudioReport.fadeCurve, "smooth");
    const level = audioMock.audioClip.chain.getComponentAtIndex(0).params[0];
    const keys = level.keyframes.slice(-10);
    assert.ok(Math.abs(keys[0].value - (-100)) < 0.01);
    assert.ok(Math.abs(keys[4].value - (-6)) < 0.01);
    const modes = level.interpolationActions.slice(-10).map(function (entry) { return entry.mode; });
    assert.ok(modes.every(function (mode) { return mode === 0; }), "modes=" + modes.join(","));
  });

  /* Studio library size + renderer integration. */
  test("Studio library counts", () => {
    assert.ok(NOOR.studioData.counts.titles >= 100);
    assert.ok(NOOR.studioData.counts.transitions >= 100);
    assert.ok(NOOR.studioData.counts.graphics >= 100);
    assert.ok(NOOR.studioData.counts.effects >= 50);
    assert.ok(NOOR.studioData.counts.audio >= 50);
  });

  /* Capabilities + testConnection. */
  const connection = await host.testConnection();
  test("Connection test", () => {
    assert.strictEqual(connection.ok, true);
    assert.ok(connection.lines.join(" ").includes("Mock Sequence"));
  });

  const failed = results.filter((result) => !result.ok);
  results.forEach((result) => {
    console.log((result.ok ? "PASS " : "FAIL ") + result.name + (result.detail ? " — " + result.detail : ""));
  });
  console.log("\n" + (results.length - failed.length) + "/" + results.length + " Premiere adapter checks passed");
  if (failed.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
