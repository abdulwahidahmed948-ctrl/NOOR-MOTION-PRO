# NOOR MOTION PRO 2.4 — Features Overview

**Designed & Developed by Ahmed Abdulwahid**

NOOR MOTION PRO is a UXP panel and an independent browser studio for Adobe Premiere Pro 26.2+.
It contains **738 creative items** across six modules.

## Libraries

| Module | Items | Highlights |
| --- | ---: | --- |
| Motion | 83 | Entrances, exits, emphasis, camera moves, social motion, cinematic movement, loops and speed-ramp look; ten professional packs |
| Typography | 140 | 14 layouts × 10 animation systems; Arabic RTL and English LTR; cinematic credits, documentary straps, lower thirds and social layouts |
| Transitions | 225 | 15 families × 5 directions × 3 timing styles; Cross Dissolve, Dip, Zoom, Whip, Slide, Glitch, Blur, Light Leak, Wipe, Iris, Spin, Camera, Luma Wipe, Film Burn, 3D Roll |
| Visual Effects | 60 | Glow, blur, motion blur, grain, vignette, RGB split, chromatic aberration, lens flare, light rays and cinematic grade |
| Motion Graphics | 120 | Intros, outros, logo reveals, lower thirds, social stories/posts, infographics, stats, callouts, shape bursts, backgrounds, quote cards |
| Audio | 110 | 80 designed SFX (16 families × 5 variants) and 30 music beds (6 moods × 5 variants) |

## Motion engine

- Reads the selected clip's existing **Position, Scale, Rotation, Anchor Point and Opacity**.
- Composes presets relative to those values instead of resetting to a neutral pose.
- Multi-clip selection preserves each clip's own transform.
- Writes Motion and Opacity keyframes in one undoable Premiere transaction.
- Keyframe readback verification reports whether expected times were stored.
- Per-preset duration, intensity, delay, direction and easing controls.
- Easing options include Auto, Linear, Smooth, Ease In, Ease Out, Ease In-Out, Expo Out, Snap, Back, Bounce and Elastic.
- Keyframe map in the Adjust panel.

## Professional packs

The Motion library is filtered by ten curated packs:

Cinematic, Documentary, Wedding, Commercial, Social Media, Travel, Portrait, Dramatic, Slow Motion and Film Look.

## Transitions

- Duration, speed (Slow/Normal/Fast), intensity, direction and easing controls.
- Cut-boundary validation on the same video track.
- Native transition submission when a matching installed transition exists.
- Paired Motion fallback on both clips when no native match exists.
- Readback verification for paired Motion.
- Status reporting: **Applied**, **Submitted**, **Unverified**.
- Transparent energy-overlay export for compatible families.
- Luma Wipe matte-style preview, Film Burn light treatment and a real 3D Roll preview.

## Typography and graphics

- Arabic and English text with automatic RTL detection and Arabic shaping.
- Font family, weight, size, line spacing, tracking, alignment and script controls.
- Gradient, outline, shadow, colour and accent controls.
- Position, design scale and design rotation.
- Background panel and accent-bar toggles for lower thirds.
- Cinematic Credits and Documentary Strap layouts.
- Transparent PNG or JPEG image-sequence export.
- Real import and timeline insertion in Premiere when the host supports it.

**Native editable text clips are not created.** UXP does not expose that capability. The exported text is baked into the frames by design.

## Speed ramping

- Start, peak, end and peak-position controls.
- Ready-made ramps: Smooth Slow-Motion, Fast Start, Ramp Up and Whip.
- Smooth or Linear interpolation.
- Works only when a Time Remapping component is already enabled on the clip.
- Reports the precise reason when Time Remapping is unavailable.

## Motion blur

- Inserts a native Directional Blur or Gaussian Blur effect when installed.
- Auto-angle option computes the blur direction from the selected preset's motion.
- Reports readback verification where the host exposes it.
- This is an effect-based blur, not Premiere's temporal Motion Blur setting.

## Audio

- 110 tracks with waveform preview.
- Volume, fade-in and fade-out controls.
- Linear, smooth and exponential fade envelopes.
- Real 48 kHz / 16-bit stereo WAV export and import.
- Clip-level Volume/fade keyframes when the host exposes a Volume component.
- Insertion at the playhead on A1 in Premiere.

## Browser vs Premiere

The browser studio can preview all libraries, edit parameters, render image sequences, produce WAV files and run diagnostics.

Native or timeline operations are performed only in Premiere and are labelled by their actual state. Mock tests do not prove host success.

## Branding

The official NOOR logo from the project-level `LOGO` folder is used in the panel header, boot screen, favicon, plugin icons and the public website. The black, gold and blue identity is preserved.

## Diagnostics

- Premiere adapter mock: `node tests/premiere-mock-test.js`
- Browser studio self-test: `NOOR.studioSelfTest.run()`
- Combined app self-test: `NOOR.selfTest.run()`
