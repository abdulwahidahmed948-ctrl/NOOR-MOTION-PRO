# NOOR MOTION PRO 2.4

**Professional motion graphics, typography, transitions, visual effects, graphics and sound design for Adobe Premiere Pro 26.2 — with a complete browser studio.**

Noor Motion Pro is a UXP panel with **738 creative items** across six modules. It runs fully in a normal browser for development and client preview, and uses the Premiere UXP API for real timeline output when loaded inside Premiere Pro.

**Designed & Developed by Ahmed Abdulwahid**

> **Live release:** [GitHub repository](https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO) · [Official website](https://abdulwahidahmed948-ctrl.github.io/NOOR-MOTION-PRO/) · [Release v2.4.0](https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO/releases/tag/v2.4.0) · [Download ZIP](https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO/releases/download/v2.4.0/noor-motion-pro-2.4.0.zip)

> **Version 2.4.0** · [Download the production package](dist/noor-motion-pro-2.4.0.zip) · [Website source](docs/index.html) · [Installation guide](INSTALL.md) · [Features](FEATURES.md) · [Changelog](CHANGELOG.md) · [Compatibility](COMPATIBILITY.md) · [Known limitations](LIMITATIONS.md)

<p align="center">
  <img src="branding/logo-320.png" alt="Noor Motion Pro logo" width="180" />
</p>

The official Noor Motion Pro logo is used in the header, boot screen, browser favicon, UXP panel/plugin icons and the public release website. The source artwork is kept in the project-level `LOGO/` folder; the prepared transparent master and optimized UI/icon sizes live in `branding/logo*.png` and `icons/`.

![Noor Motion Pro Studio](docs/desktop.png)

| Presets | Motion | Typography |
| --- | --- | --- |
| ![Presets](docs/presets.png) | ![Motion](docs/desktop.png) | ![Typography](docs/titles.png) |

| Transitions | Effects | Graphics |
| --- | --- | --- |
| ![Transitions](docs/transitions.png) | ![Effects](docs/effects.png) | ![Graphics](docs/graphics.png) |

| Sound Design |
| --- |
| ![Audio](docs/audio.png) |

---

## Official website and release

- **Website source:** `docs/index.html` — a complete responsive GitHub Pages landing page with features, genuine screenshots, installation, compatibility, FAQ, changelog and download.
- **Production package:** `dist/noor-motion-pro-2.4.0.zip` — 35 entries; size and SHA-256 are published in `dist/SHA256SUMS.txt`.
- **Website copy of the package:** `docs/downloads/noor-motion-pro-2.4.0.zip`.
- **Publishing guide:** `GITHUB_RELEASE.md` — exact Git, GitHub Pages and GitHub Release steps.

The project was not published in this environment because no Git repository, remote, GitHub CLI or authentication was present. The website and release package are ready locally; see `GITHUB_RELEASE.md` for the exact remaining publishing steps. No public URL is invented.

---

## What is inside

| Module | Items | What it does |
| --- | ---: | --- |
| **Motion** | 83 | Entrance, exit, emphasis, camera, Pro Camera, wedding/documentary/travel/portrait/dramatic/commercial/social/film-look motion and loops, applied as real Premiere Motion/Opacity keyframes. Ten curated professional packs filter the library. |
| **Typography** | 140 | 14 layouts × 10 animation systems, including cinematic credits and documentary straps; English LTR + Arabic RTL, mixed-language rendering, cinematic/neon/gold/metallic/outline styles, plus editable font, weight, spacing, tracking, gradient, outline, shadow, position, scale and rotation. |
| **Transitions** | 225 | 15 transition families (including Luma Wipe, Film Burn and 3D Roll) × 5 directions × 3 timing styles, with duration, speed, direction, intensity and easing controls; native Premiere transition submission, verified paired-Motion fallback, and transparent energy-overlay export. |
| **Visual Effects** | 60 | Glow, blur, motion blur, film grain, vignette, RGB split, chromatic aberration, lens flare, light rays and cinematic grade; native filter insertion where available. |
| **Motion Graphics** | 120 | Intros, outros, logo reveals, lower thirds, social stories/posts, infographics, stats, callouts, shape bursts, backgrounds and quote cards, with editable font, outline and design transform. |
| **Sound Design** | 110 | 80 designed SFX (16 families × 5 variants) + 30 music beds (6 moods × 5 variants), real 48 kHz / 16-bit WAV output, volume/fade envelopes with linear/smooth/exponential curves, waveform preview and Premiere import/insertion. |

Plus:

- **Professional control system** — search, category filters, ten curated professional packs, favorites, named collections, custom presets, JSON import/export, live preview, adjustable parameters and reset.
- **Advanced motion** — Position, Scale, Rotation, Anchor Point and Opacity preservation; Bezier/Hold/Linear host interpolation where exposed; keyframe map; cinematic motion library across ten professional packs.
- **Branded professional UI** — official logo in the header, animated boot screen, module icons, tooltips and a black/gold/blue identity consistent with the shipped artwork.
- **Intelligent motion engine** — reads the clip's existing transform and composes the preset relative to it instead of resetting to a neutral pose. Multi-clip selection applies each clip its own preserved base.
- **Premiere host tools** — read selected clip components/parameters, native motion blur with auto-angle from the preset motion, Time Remapping speed ramps with ready-made presets, smooth/linear speed curves and peak position, and audio volume/fade keyframes with linear/smooth/exponential curves.
- **Arabic / English typography** — automatic RTL detection, Arabic shaping through the canvas text engine, right-aligned layouts, Arabic sample content and mixed-language bidi rendering.
- **Real output** — native keyframes, native transitions/effects when the host exposes them, generated PNG/JPEG sequences, and WAV audio.
- **One dark, responsive interface** at docked (360/430 px), compact (900 px) and floating (1280 px) sizes.
- **Built-in diagnostics** covering the entire library, typography/Arabic output, WAV/ZIP packaging, host actions and UI surface.

### Professional packs

The Motion library includes ten curated packs, selectable from the **Professional pack** menu. Packs filter the same 83 presets; they do not duplicate definitions.

| Pack | Focus |
| --- | --- |
| Cinematic | Film-trailer zooms, openings, closings, Ken Burns and Dutch angles |
| Documentary | Observational pushes, handheld texture and slow photo moves |
| Wedding | Soft reveals, romantic fades, portrait focus and slow pushes |
| Commercial | Product snaps, punch emphasis and clean pushes |
| Social Media | Vertical-friendly pops, slides, bounces and fast snaps |
| Travel | Directional pans, parallax drift and landscape moves |
| Portrait | Focus settles, subtle rotations and beauty-safe motion |
| Dramatic | Impact hits, shakes and tension accents |
| Slow Motion | Long pushes, smooth zooms and the Speed Ramp preset |
| Film Look | Organic drift, handheld texture and classic film moves |

---

## Run the browser studio

No build step, no dependencies.

### Open directly

Open `index.html` in a modern browser. Every module, preview, parameter, export and import works without Premiere.

### Serve locally (recommended)

```bash
cd com.noor.motionpro
python -m http.server 4173
```

Open <http://localhost:4173/index.html>. Local storage persists favorites, collections, custom presets, module selections and settings across reloads.

Layout harnesses:

- `tests/layout-harness.html` — 430 / 900 / 1280 px side by side.
- `tests/minimum-harness.html` — 360 × 420 manifest minimum and 430 × 760 docked size.
- `tests/mobile-harness.html` — 430 × 760 docked-panel frame.
- `tests/desktop-harness.html` — 1280 × 760 floating-panel frame.

### Workflow

1. Choose a module from the top bar.
2. Pick an item from the library. Typography, transitions, effects, graphics and sound preview live.
3. Open **Adjust** on narrow panels (or use the right inspector on wide panels) to edit text, colours, duration, direction, intensity, aspect and style.
4. Use **Alpha**, **Safe** and **Loop** for the canvas view.
5. Export, save a custom preset, copy JSON, or apply/insert into Premiere.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause the active module |
| `←` / `→` | Step one frame |
| `Home` / `End` | Jump to start / end |
| `E` | Export / apply the current item |
| `S` | Save a custom preset |
| `F` | Toggle favorite |
| `?` | Studio help |
| `Esc` | Close dialog |

---

## Typography studio

- **140 presets** = 14 layouts × 10 animation systems.
- Layouts: Cinematic Center, Editorial Serif, Lower Third, Split Frame, Stacked Block, Outline Frame, Neon Sign, Gold Foil, Metallic 3D, Arabic RTL, Corporate Strap, Grid Modern, Cinematic Credits, Documentary Strap.
- Animations: Fade Up, Mask Reveal, Typewriter, Kinetic Slide, Tracking In, Pop In, Word Cascade, Blur In, Flip In, Glitch In.
- Controls: title, subtitle, brand, script (Auto / English LTR / Arabic RTL), alignment, font family (including Dubai, Traditional Arabic, Cairo, Amiri and Noto Naskh Arabic), weight, line spacing, tracking, gradient, outline, shadow, position, design scale/rotation, font scale, animation intensity, text colour, accent, aspect ratio, duration and export background.
- Aspect ratios: 16:9, 9:16, 1:1 and 4:5.
- Arabic shaping, RTL alignment and mixed-language strings are rendered by the browser canvas text stack. Arabic typewriter uses word-safe reveal to preserve joining.
- Titles render on a procedural dark stage in preview and export as transparent PNG frames by default, or JPEG when a background is included.

**Premiere output:** the title animation is rendered to a numbered image sequence, written to disk, imported as numbered stills and inserted on a target video track. Premiere's UXP API does not expose native text-clip creation, so exported typography is baked frames. The canvas and parameters remain fully editable in Noor.

---

## Transitions library

- **225 presets** = 15 families × 5 directions × 3 timing styles.
- Families: Cross Dissolve, Dip to Black, Zoom, Whip Pan, Slide, Glitch, Blur, Light Leak, Wipe, Iris, Spin, Camera, Luma Wipe, Film Burn, 3D Roll.
- Controls: duration, speed (Slow/Normal/Fast), intensity, direction, easing.
- Preview: real two-scene compositing with motion, masks, flash, glitch slices, film burn, 3D roll and blur.
- Wipe, Luma Wipe and Iris use real clip masks in the preview.

**Premiere output:**

1. Noor locates the selected incoming clip and the adjacent outgoing clip on the same video track.
2. If the family has a native match in the installed Premiere transition list (e.g. Cross Dissolve, Wipe, Iris Round, Cross Zoom), it creates and applies the native transition at the cut with the chosen duration.
3. If no native match exists, it writes paired Motion keyframes to both clips for a real editable motion transition.
4. Everything runs in one undoable transaction.

---

## Visual effects

- **60 presets** = 10 effect engines × 6 styles.
- Engines: Glow, Soft Blur, Motion Blur, Film Grain, Vignette, RGB Split, Chromatic Aberration, Lens Flare, Light Rays, Cinematic Grade.
- Real-time canvas preview with amount, radius, angle, speed and colour controls.

**Premiere output:**

- Native effect path discovers the installed effect list through `VideoFilterFactory`, inserts the matching effect and maps known parameters (Glow threshold/radius/intensity, Gaussian blurriness, directional blur length/angle, noise amount, flare brightness, Lumetri contrast/saturation/temperature).
- When no native match exists, the panel reports it instead of pretending. Grain, vignette, flare and light rays can also export as real transparent PNG overlay sequences at 720×405 / 12 fps for compositing.

---

## Motion graphics library

- **120 presets** = 12 templates × 10 art styles.
- Templates: Cinematic Intro, End Card, Logo Reveal, Lower Third, Social Story, Social Post, Infographic Bars, Stat Counter, Callout, Shape Burst, Background Loop, Quote Card.
- Styles: Gold, Neon, Minimal, Bold, Editorial, Glass, Retro, Tech, Luxury, Arabic.
- Controls: title, subtitle, brand, value, script, duration, intensity, colours, aspect ratio and background.

**Premiere output:** complete rendered image sequences (JPEG for full-frame graphics, PNG for transparent graphics) are written to disk, imported as numbered stills and inserted on the target video track. The insertion is real; the graphic itself is baked by design.

---

## Sound design

- **110 audio presets** = 80 SFX (16 families × 5 variants) + 30 music beds (6 moods × 5 variants).
- SFX families: Whoosh, Swoosh, Impact, Riser, Cinematic Hit, Sub Drop, Glitch, Pop, Click, Shimmer, Drone, Transition, Camera Shutter, Heartbeat, Rain, Cinematic Braam.
- Music moods: Ambient, Cinematic, Corporate, Lo-fi, Epic, Tension.
- Every sound is synthesized from PCM with envelopes, filtered noise, pitch sweeps and layered tones. Results are deterministic.
- Fade curves: linear, smooth and exponential, applied sample-accurately to PCM/WAV and approximated with native Volume keyframes.
- Preview uses Web Audio in the browser.
- **WAV export is real**: 48 kHz, 16-bit stereo, with a generated RIFF header and stereo width delay.
- **Premiere output:** the WAV is written to a selected folder, imported into the project and inserted at the playhead on A1. Clip-level Volume/Fade keyframes are written when the host exposes a Volume component.

---

## Premiere Pro integration

### Install

1. Install **UXP Developer Tools** and Premiere Pro **26.2 or newer**.
2. Add `com.noor.motionpro/manifest.json` in UXP Developer Tools.
3. Press **Load**.
4. Open **Window → UXP Plugins → Noor Motion Pro**.

### Native capability map

| Module | Native result | Editable after apply |
| --- | --- | --- |
| Motion | Motion/Opacity keyframes | Yes — Effect Controls |
| Transitions | Native transition when available; paired Motion keyframes otherwise | Yes |
| Effects | Native effect + mapped parameters when available | Yes |
| Typography | Rendered image sequence imported and inserted | Canvas/params in Noor |
| Graphics | Rendered image sequence imported and inserted | Canvas/params in Noor |
| Audio | Real WAV imported and inserted on A1 | Audio clip |

### Keyframe timing

Premiere stores component keyframes in **media/source time**, not sequence time. The adapter reads the clip's source in-point, maps clip-relative poses to media time, supports speed changes and reversed clips, and keeps the last key on the final visible frame. Motion writes happen inside `project.lockedAccess` + `project.executeTransaction`.

### Permissions

- `localFileSystem: request` — image-sequence folders, WAV saves, preset import/export.
- `clipboard: readAndWrite` — copy preset/report JSON.

---

## Verification report

### Browser studio

- **655/655 studio items** exercised by the diagnostics renderer: every item rendered, checksum verified, non-transparent pixels verified.
  - 140 typography
  - 225 transitions
  - 60 effects
  - 120 graphics
  - 110 sound/music items
- **83/83 motion presets** re-tested alongside the studio, including the 35 Pro Camera presets and all ten professional packs.
- **Arabic RTL** rendered and checked for right-side ink distribution; mixed `NOOR نور MOTION` rendering verified.
- **Branding tested**: official logo loads at 1254×1254, header logo renders, animated boot screen hides after initialization, all six module icons render, favicon and UXP icon assets generated from the same logo.
- **Controls tested**: search, category chips, ten professional pack filters, favorites, favorites-only, collections, collection filter, custom preset save, JSON copy/fallback, JSON file import, reset, all text/range/select/colour/direction controls, font family/weight (including Arabic fonts), line spacing, tracking, gradient/outline/shadow, position/scale/rotation, transition duration/speed/intensity/direction/easing, audio linear/smooth/exponential fade curves, aspect changes (16:9 → 9:16 canvas 720×1280), background toggle, alpha checker, safe margins, loop, transport, scrubber, stage click.
- **Intelligent motion engine tested**: existing Position, Scale, Rotation, Anchor Point and Opacity readback, relative composition, and per-clip preservation with multiple selected clips (mock host).
- **Professional packs tested**: all ten packs filter the library and reference existing presets; Wedding and Social packs verified through the actual UI.
- **Advanced transitions tested**: Luma Wipe, Film Burn and 3D Roll render in the preview; transition speed scales the applied duration; non-adjacent cuts are rejected.
- **Audio curves tested**: linear, smooth and exponential envelopes in PCM/WAV and native Volume keyframes (smooth curve writes Bezier keys).
- **Host tool controls tested**: Time Remapping start/peak/end plus peak position, ready-made ramp presets (smooth slow-motion, fast start, ramp up, whip), smooth/linear curve, native motion blur length/angle with auto-angle from the preset, disabled with explicit tooltips outside Premiere.
- **Exports tested**:
  - Title ZIP: 24 transparent 1280×720 ARGB PNG frames, extracted and inspected.
  - Graphics ZIP: 24 JPEG 1280×720 frames.
  - Overlay ZIP: 12 transparent 720×405 PNG frames with real alpha (effects) and transparent transition energy overlays for non-native families.
  - WAV: 48 kHz, 16-bit stereo, correct RIFF/WAVE header and non-silent samples, including music beds and fade envelopes.
- **Persistence**: favorites, collections, custom preset and module selection survived reload over localhost.
- **Responsive**: 360×420, 430×760, 900×760 and 1280×760 — no horizontal overflow, correct panes, sticky Apply visible.
- **Module switching** returns to Motion and resumes its playback.
- **No console errors or unhandled rejections** in final runs.

### Built-in diagnostics

- `NOOR.studioSelfTest`: **21/21 pass** — counts, unique definitions, all 655 renderer outputs, Arabic alignment, mixed-language, typography/graphics design controls, transition timing/speed styles, transition energy overlay, 22 sound families, WAV headers, ZIP signatures, module icons, brand logo and host simulation.
- Combined app diagnostics: **147/147 pass** in the final run.

### Native adapter tests

```bash
cd com.noor.motionpro
node tests/premiere-mock-test.js
```

Result: **39/39 pass**, covering:

- Motion keyframe writing, media-time mapping, speed/reverse, interpolation, markers and readback;
- relative composition that preserves existing Position, Scale, Rotation, Anchor Point and Opacity;
- per-clip preservation across multiple selected clips;
- native transition submission, direction-aware fallback, transition speed scaling and non-adjacent-cut rejection with Applied/Submitted/Unverified status;
- native effect insertion and parameter mapping;
- PNG sequence folder write → numbered-still import → timeline insertion;
- WAV write → project import → A1 insertion;
- selected-clip property reading (components, parameters, speed, in/out);
- native speed ramps through a real Time Remapping component with configurable peak position and smooth/linear interpolation, plus a clear error when it is not enabled;
- native motion blur through a real Directional Blur effect;
- audio volume and fade keyframes with linear and smooth curves and readback verification;
- playhead fallback, multi-clip selection and error paths.

The adapter is ready for a final smoke test inside a licensed Premiere installation. No Premiere installation is required for development, preview, asset generation or the mocked adapter suite.

---

## Project structure

```
com.noor.motionpro/
├── index.html                  Panel + studio shell
├── style.css                   Dark responsive UI
├── manifest.json               UXP manifest 2.4.0
├── package.json
├── branding/logo.png           Official transparent logo master
├── icons/                      Branded 1×/2× panel and plugin icons
├── docs/                       Screenshots
├── js/
│   ├── core.js                 Motion engine + 83 motion presets + 10 professional packs
│   ├── store.js                Motion project, persistence, undo
│   ├── host.js                 Browser simulation + Premiere UXP adapter
│   ├── render.js               Motion canvas + procedural scenes
│   ├── selftest.js             90 motion checks + studio suite
│   ├── studio-data.js          655 studio item definitions
│   ├── studio-render.js        Typography/transition/effect/graphics/audio renderers
│   ├── studio-audio.js         PCM synthesis + WAV encoder
│   ├── studio-export.js        PNG/JPEG frame builder + ZIP writer
│   ├── studio.js               Studio controller
│   ├── studio-selftest.js      Studio diagnostics
│   └── app.js                  Motion panel controller + shared shell
└── tests/
    ├── premiere-mock-test.js   Premiere adapter suite (Node)
    ├── layout-harness.html
    ├── minimum-harness.html
    ├── mobile-harness.html
    ├── desktop-harness.html
    └── fixtures/               Import test files
```

---

## Known limitations / honest boundaries

- **Native text clips**: Premiere's UXP API does not expose creation of editable native text clips. Typography and graphics are edited inside Noor (text, font, weight, spacing, gradient, outline, shadow, transform) and rendered as image sequences, imported and inserted. This is a real usable result, but the text is baked into the frames.
- **Native transitions/effects** depend on the match names and parameter names installed in the specific Premiere version. Noor discovers them at runtime and reports unsupported cases; paired Motion transitions are the fallback. Native transitions are reported **submitted** (no readback API); paired Motion falls back to **applied** only when keyframe readback succeeds.
- **Transition boundaries**: clips must be adjacent on the same video track (cut gap ≤ 0.12s). Non-adjacent cuts are rejected with an explicit message; overlapping clips produce a warning.
- **Transition energy overlays** export as transparent PNG frames for families without a native match. They are a compositing layer to place above the cut, not an automatic replacement; the paired-Motion keyframes remain the applied transition.
- **Speed ramps** need a Time Remapping component that is already enabled on the clip. Premiere UXP does not expose enabling it, so Noor reports the requirement and points to Clip > Speed/Duration instead of faking the result. The "Speed Ramp" motion preset applies its visual push and attempts native time remapping only in Premiere. Speed curves use Premiere's Bezier or Linear interpolation; arbitrary custom curves are not exposed by UXP.
- **Motion blur** is a native Directional Blur/Gaussian Blur effect when that effect is installed; it is not Premiere's Temporal Motion Blur setting.
- **Audio volume/fades** require an audio Volume component exposed by the host. Track-level audio mixing and submixes are not exposed for keyframing here; the WAV path always works. Smooth/exponential native fades are approximated with five Volume keyframes per fade; PCM/WAV fades are sample-accurate.
- **Image-sequence size**: full-frame graphics export as JPEG (smaller), transparent titles/overlays as PNG. Long durations at high frame rates create large archives; the exporter caps frame count where appropriate.
- **Audio preview** uses Web Audio in the browser. In a UXP host without Web Audio, the WAV export/import still works.
- **Motion presets** now preserve the clip's existing Position, Scale, Rotation, Anchor Point and Opacity by composing relative to the values read at the clip start. If a value cannot be read, the report warns and composes that value from a neutral default.
- The final native insertion/transition/effect smoke test must run inside Premiere; the adapter contract is verified against a full UXP mock here.

---

## Project owner & developer

**Designed & Developed by Ahmed Abdulwahid**

- License: MIT License · Copyright (c) 2026 Ahmed Abdulwahid.
- Website source: `docs/index.html` · publishing guide: `GITHUB_RELEASE.md`.
- Release package: `dist/noor-motion-pro-2.4.0.zip` · checksum: `dist/SHA256SUMS.txt`.

---

**Noor Motion Pro 2.4.0** · 738 creative items · 655 studio + 83 motion
