# NOOR MOTION PRO 2.4 — Installation Guide

**Designed & Developed by Ahmed Abdulwahid**

## Requirements

| Item | Requirement |
| --- | --- |
| Adobe Premiere Pro | 26.2 or newer (UXP) |
| Adobe UXP Developer Tools | Current release |
| Windows | Windows 10/11 64-bit (primary target) |
| macOS | macOS 12+ on a UXP-capable Premiere build (host smoke test required) |
| Panel size | Minimum 360 × 420 px; recommended docked 460 × 680 px |
| Browser preview | Modern Chromium, Firefox or Safari |
| Runtime dependencies | None |

## Install from the release ZIP

1. Download `noor-motion-pro-2.4.0.zip`.
2. Extract the ZIP to a permanent folder, for example:
   `C:\Users\<you>\Documents\NoorMotionPro\com.noor.motionpro`
3. Open **Adobe UXP Developer Tools**.
4. Press **Add Plugin**.
5. Select the extracted `manifest.json`.
6. Press **Load**.
7. Open Adobe Premiere Pro 26.2+ and open a project and sequence.
8. Open **Window → Extensions → NOOR MOTION PRO** (the exact menu label depends on the Premiere build).
9. Dock or resize the panel. The minimum supported size is 360 × 420 px.

## Install for development

1. Download or clone the project folder.
2. In UXP Developer Tools choose **Add Plugin** and select `manifest.json`.
3. Press **Load**.
4. Reload the panel after editing source files.

## First run

- In Premiere, select a video clip or park the playhead over one before applying a motion preset.
- Open the **Host connection** chip to confirm project, sequence and selection detection.
- In the browser, open `index.html` to use the full preview studio without Premiere.
- The **Premiere host tools** card is disabled outside Premiere and explains why in its tooltip.

## Permissions

The plugin requests:

- `localFileSystem: request` — write image sequences, WAV files and preset JSON.
- `clipboard: readAndWrite` — copy preset and diagnostic reports.

No network access is required. The plugin does not upload media or project data.

## Updating

1. Remove or disable the old plugin entry in UXP Developer Tools.
2. Extract the new release to a new folder.
3. Add the new `manifest.json` and press **Load**.
4. Restart Premiere if the panel does not refresh.

## Uninstall

1. Close Premiere Pro.
2. Remove the plugin entry from UXP Developer Tools.
3. Delete the extracted release folder.
4. Optionally clear the panel's saved preferences from the browser/UXP local storage.

## Troubleshooting

### The panel does not appear

- Confirm Premiere Pro is 26.2 or newer.
- Confirm the plugin is loaded in UXP Developer Tools.
- Check **Window → Extensions** or the panel menu.

### No clip selected

Select a video clip in the timeline, or park the playhead over one. Audio tools require an audio clip.

### Time Remapping is unavailable

Premiere UXP does not expose enabling Time Remapping. Enable it manually on the clip, then retry the speed ramp. The panel reports the requirement instead of pretending the ramp succeeded.

### Native transition not applied

Native transition names differ between Premiere installations. Noor discovers the installed names at runtime. If no match exists, it writes paired Motion keyframes to both clips and verifies them.

### Text is not editable in Premiere

UXP does not expose creation of editable native text clips. Titles and graphics are rendered as real PNG/JPEG sequences and inserted into the timeline.

### Need diagnostics

Open the browser studio and press the diagnostics icon, or run:

```bash
node tests/premiere-mock-test.js
```

The mock suite is a contract test. It is not proof that host-dependent operations succeed inside a licensed Premiere installation.
