# NOOR MOTION PRO 2.4 — Compatibility

**Designed & Developed by Ahmed Abdulwahid**

## Supported host

| Component | Status |
| --- | --- |
| Adobe Premiere Pro 26.2+ | Target host |
| UXP plugin environment | Required for native/timeline features |
| Windows 10/11 64-bit | Primary development and test target |
| macOS 12+ | UXP-capable builds; requires host smoke testing |
| Browser studio | Chromium, Firefox and Safari |

## Panel sizes

- Minimum: 360 × 420 px
- Recommended docked: 460 × 680 px
- Preferred floating: 1120 × 760 px
- Maximum: 2400 × 2000 px

## Verified through automated tests

- JS syntax and HTML structure.
- Motion keyframe generation, media-time mapping, relative transform preservation.
- Multi-clip preservation.
- Native transition action creation in the UXP mock.
- Transition speed scaling and non-adjacent-cut rejection.
- Native effect insertion and parameter mapping in the UXP mock.
- Speed-ramp keyframes, peak position, smooth/linear modes.
- Motion blur effect insertion in the UXP mock.
- Audio volume/fade keyframes with linear and smooth curves in the UXP mock.
- PNG sequence and WAV export/import actions in the UXP mock.
- All library items render; Arabic RTL and mixed-language output.
- Production package contents and website assets.

## Requires a licensed Premiere smoke test

The following cannot be proven by the mock environment:

- Actual `ComponentParam.getValueAtTime()` behavior on real clips.
- Native transition placement and appearance in the timeline.
- Native effect parameter names and behavior in the installed Premiere build.
- Time Remapping Speed parameter units and playback.
- Audio Volume component names and keyframe behavior.
- PNG/WAV timeline insertion and track targeting.
- Undo grouping behavior.
- Panel and icon appearance in the Premiere UI.

## Compatibility notes

- Native transition and effect names vary by installed Adobe components. The adapter discovers names at runtime and reports missing matches.
- Time Remapping must be enabled by the user before speed ramps can be written.
- Track/submix audio automation is not exposed by the supported UXP API.
- Editable native text clips cannot be created through UXP.
- Browser preview is independent and does not require Premiere.
