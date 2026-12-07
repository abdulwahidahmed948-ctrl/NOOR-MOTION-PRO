# NOOR MOTION PRO 2.4.0 — Release Notes

**Designed & Developed by Ahmed Abdulwahid**

**Official website:** https://abdulwahidahmed948-ctrl.github.io/NOOR-MOTION-PRO/
**Repository:** https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO
**Direct download:** https://github.com/abdulwahidahmed948-ctrl/NOOR-MOTION-PRO/releases/download/v2.4.0/noor-motion-pro-2.4.0.zip

## Release summary

NOOR MOTION PRO 2.4.0 is the advanced professional engine release. It expands the creative library, adds curated professional packs, new cinematic transitions and title layouts, speed-ramp presets, curved audio fades and the official public website.

## Highlights

- **738 creative items**
  - 83 motion presets
  - 140 title designs
  - 225 transitions
  - 60 effects
  - 120 motion graphics
  - 110 audio tracks
- **10 professional packs** for motion: Cinematic, Documentary, Wedding, Commercial, Social Media, Travel, Portrait, Dramatic, Slow Motion, Film Look.
- **15 transition families**, including Luma Wipe, Film Burn and 3D Roll.
- **Speed ramping** with ready-made presets, peak position and smooth/linear curves.
- **140 title designs** with Cinematic Credits and Documentary Strap layouts.
- **110 audio tracks** with linear, smooth and exponential fades.
- **Official NOOR logo** integrated across the plugin and release site.
- **Native motion preservation**: reads existing Position, Scale, Rotation, Anchor Point and Opacity.

## Installation

1. Download `noor-motion-pro-2.4.0.zip`.
2. Extract the archive.
3. Open Adobe UXP Developer Tools.
4. Choose **Add Plugin** and select `manifest.json`.
5. Press **Load**.
6. Open Adobe Premiere Pro 26.2+ and open the panel.

Full instructions are in `INSTALL.md`.

## Compatibility

- Adobe Premiere Pro **26.2+** with UXP support.
- Windows 10/11 64-bit is the primary target.
- macOS 12+ on a UXP-capable Premiere build requires a host smoke test.
- Panel minimum size: 360 × 420 px.
- Browser studio: modern Chromium, Firefox or Safari.
- No runtime dependencies.

Native host operations (transitions, Time Remapping, effects, audio keyframes, timeline insertion) require confirmation in a licensed Premiere installation. Automated mock tests are not proof of host success.

## Verification

Automated checks:

- Premiere adapter mock: **39/39**
- Studio diagnostics: **21/21**
- Combined app diagnostics: **147/147**

These are contract and renderer tests. They are not proof that host-dependent operations succeed inside a licensed Premiere installation. See `COMPATIBILITY.md` and `LIMITATIONS.md`.

## Package contents

- `manifest.json`
- `index.html`
- `style.css`
- `js/`
- `icons/`
- `branding/`
- `README.md`
- `INSTALL.md`
- `FEATURES.md`
- `CHANGELOG.md`
- `COMPATIBILITY.md`
- `LIMITATIONS.md`
- `LICENSE`

## Package verification

- File: `noor-motion-pro-2.4.0.zip`
- Entries: 35
- Size and SHA-256 are published in `dist/SHA256SUMS.txt` after the final package is built.

The ZIP is opened and its entries verified after creation.

## License

MIT License. Copyright (c) 2026 Ahmed Abdulwahid.
