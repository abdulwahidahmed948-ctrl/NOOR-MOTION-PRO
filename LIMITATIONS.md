# NOOR MOTION PRO 2.4 — Known Limitations

**Designed & Developed by Ahmed Abdulwahid**

NOOR MOTION PRO reports unsupported operations instead of simulating them. The following boundaries are intentional and documented.

## Adobe UXP limitations

1. **Editable native text clips** — UXP does not expose creation of editable text clips. Typography and graphics are rendered as image sequences and inserted into the timeline. Text is baked into the frames.
2. **Native transition readback** — After a native transition is submitted, UXP does not provide a readback API. Noor reports the operation as **Submitted**, not Applied.
3. **Time Remapping enablement** — UXP cannot enable Time Remapping. The clip must already have a Time Remapping component. Noor returns an explicit instruction when it is missing.
4. **Arbitrary speed curves** — UXP exposes Bezier, Hold and Linear interpolation, not freeform speed curves. Smooth and Linear modes are supported.
5. **Track and submix automation** — Track-level mixing, submixes and full audio automation are not exposed for keyframing. Clip-level Volume/fade keyframes and WAV output are supported.
6. **Temporal Motion Blur** — Noor uses a Directional/Gaussian Blur effect. It is not Premiere's temporal Motion Blur setting.
7. **Transition overlay compositing** — Energy overlays are exported as transparent PNG frames. They are not automatically composited as a track matte.
8. **Browser speed ramping** — Browser preview shows the visual motion of the Speed Ramp preset. Native time remapping runs only in Premiere.

## Verification boundaries

- The Node mock suite validates the adapter contract, not a licensed Premiere installation.
- Native transition placement, effects, Time Remapping, audio keyframes and timeline insertion require a host smoke test.
- Exact component and parameter names depend on the installed Adobe build.

## Output boundaries

- Titles and graphics are baked image sequences.
- Image sequence size grows with duration and frame rate; the exporter caps frame counts where appropriate.
- Web Audio preview is browser-only. WAV export and import work independently.
- Motion presets compose on top of the values read from the clip at its start; existing keyframes outside the applied range are left in place.
- If a property cannot be read, Noor warns and composes that value from a neutral default.
- Audio smooth/exponential native fades are approximated with five Volume keyframes per fade. PCM/WAV fades are sample-accurate.

## Not advertised as complete

- Native editable text clips.
- Native transition verification.
- Full timeline speed-ramp automation without a pre-enabled Time Remapping component.
- Track/submix audio automation.
- Automatic transition matte compositing.
- Host behavior that has not been confirmed in a licensed Premiere installation.
