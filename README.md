# VirtualPiano (Airkeys) — Finger-mapped prototype

A vibecoded project built in my free time. It started as an experiment on TouchDesigner, and I thought: why not build a web app that does the same thing? So now you have piano keys on your fingertips... literally.

Airkeys is a local browser-based hand-gesture instrument. It maps ten notes directly to the ten fingers: curl a finger to play its note, hold the curl to sustain it, and relax the finger to release it.

## Current features

- Vite + strict TypeScript, without React or a backend
- User-initiated 1280×720 webcam access
- Aspect-preserving mirrored Canvas 2D rendering
- Local MediaPipe Hand Landmarker model and WASM runtime
- Two tracked hands using thumb, index, middle, ring, and pinky tip landmarks
- Stable per-tip identities such as `left:index` and `right:index`
- Correct landmark projection through the visible mirror/crop transform
- Exponential position and velocity smoothing
- Time-based X/Y velocity and positive downward velocity
- Single-frame position-jump rejection with confirmed-relocation recovery
- Fixed ten-finger C4–E5 note mapping with correct MIDI values and frequencies
- Three-dimensional joint-angle curl detection with press/release hysteresis
- Thumb-specific flexion plus palm-opposition detection and thresholds
- Two-frame stabilization for both note-on and note-off
- Floating note labels and curl meters attached to every tracked fingertip
- Explicit `NO_TRACKING`, `ABOVE_KEYBOARD`, `HOVERING`, `MOVING_DOWN`, `PRESSED`, `RELEASING`, and `COOLDOWN` states
- Event-driven note-on and note-off gesture output
- Independent per-finger audio voices for simultaneous notes and chords
- Five selectable synthesized instruments: Electric Piano, Classic Organ, Analog Synth, Soft Bell, and Synth Bass
- Per-instrument oscillators, filters, and click-free attack/decay/sustain/release envelopes
- Octave shifting from −2 to +2 with live key-label, MIDI, and frequency updates
- Seven-chord guide with exact note names, playable inversions, and highlighted keys
- Master gain, dynamics compression, and a global Panic control
- Entry speed mapped to musical velocity from 0.2–1.0
- Matching note-off when leaving a key, on low confidence, timeout, or tracking loss
- Smoothed cursor, raw-position marker, motion trail, direction indicator, and state colors
- Slim ten-note status strip with finger assignments, chord highlights, and trigger pulses
- Collapsible diagnostics for coordinates, velocity, state, keys, gestures, FPS, and inference time

## Install and run

Requirements: desktop Chrome or Edge, Node.js 20 or newer, npm, and a webcam.

```bash
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://127.0.0.1:5173`, click **Start Instrument**, and allow camera access.

The `postinstall` script copies MediaPipe WASM files into `public/wasm`. The Hand Landmarker model is stored at `public/models/hand_landmarker.task`, so runtime tracking does not require a CDN.

## Testing finger-curl play

1. Keep one or both well-lit, open hands in frame.
2. Hold both hands open; no notes should play.
3. Curl one finger; its floating note label and matching status-strip key should light up and play.
4. Keep the finger curled; the note must sustain without retriggering.
5. Straighten the finger; the note should release.
6. Curl two or more fingers to verify simultaneous notes and chords.
7. Bring in the second hand and verify matching fingers on opposite hands remain independent.
8. Change the **Instrument** selector and verify the next curled notes use the new sound.
9. Use the octave −/+ controls and verify the visible key range and pitch move together.
10. Choose a chord in the **Chord chart** and press the three amber-highlighted keys shown beside it.
11. Press **Panic** to fade and stop every voice immediately.

Press `D` to open the signal monitor. Useful values while tuning the physical gesture are `Smooth Y`, `Velocity Y`, `Down velocity`, `State`, `Active key`, `Note velocity`, `Audio state`, `Active voices`, and `Last gesture`.

## Gesture defaults

| Setting | Value |
| --- | ---: |
| Position smoothing | 0.35 |
| Velocity smoothing | 0.20 |
| Maximum position jump | 0.20 |
| Interaction mode | Finger curl |
| Press threshold | 0.55 curl score |
| Release threshold | 0.32 curl score |
| Thumb press / release | 0.45 / 0.24 |
| Stabilization | 2 frames |
| Tracking-loss timeout | 300 ms |
| Musical velocity | 0.2–1.0 |

All gesture values are centralized in `src/config/settings.ts`, including the initial curl thresholds used by this untuned first pass.

## Instruments and octave controls

| Instrument | Character |
| --- | --- |
| Electric Piano | Soft, percussive default |
| Classic Organ | Steady, full sustain |
| Analog Synth | Bright, filtered lead |
| Soft Bell | Clear attack and long release |
| Synth Bass | Dark, low-frequency tone |

The octave stepper supports −2, −1, 0, +1, and +2. At the default setting the finger map spans C4–E5; every step transposes all ten assignments by 12 semitones. Instrument and octave changes release old voices safely and reevaluate fingers that remain curled.

## Chord chart

The chord selector teaches the seven common chords built from the white keys in C major. Selecting a chord lists the exact three notes to press and highlights those keys in amber. The labels follow octave changes automatically.

| Chord | Keys at octave 0 | Voicing |
| --- | --- | --- |
| C major | C4 · E4 · G4 | Root position |
| D minor | D4 · F4 · A4 | Root position |
| E minor | E4 · G4 · B4 | Root position |
| F major | F4 · A4 · C5 | Root position |
| G major | G4 · B4 · D5 | Root position |
| A minor | A4 · C5 · E5 | Root position |
| B diminished | D4 · F4 · B4 | 1st inversion |

B diminished uses an inversion to remain playable within the ten-finger C-to-E range.

## Finger note mapping

This table shows the default octave (`0`). The interface updates it automatically after transposition.

| Finger | Note | MIDI | Frequency |
| :--- | :--- | ---: | ---: |
| Left pinky | C4 | 60 | 261.63 Hz |
| Left ring | D4 | 62 | 293.66 Hz |
| Left middle | E4 | 64 | 329.63 Hz |
| Left index | F4 | 65 | 349.23 Hz |
| Left thumb | G4 | 67 | 392.00 Hz |
| Right thumb | A4 | 69 | 440.00 Hz |
| Right index | B4 | 71 | 493.88 Hz |
| Right middle | C5 | 72 | 523.25 Hz |
| Right ring | D5 | 74 | 587.33 Hz |
| Right pinky | E5 | 76 | 659.25 Hz |

## Commands

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Automated coverage

Vitest covers:

- Mirrored cover/crop projection
- Keyboard note layout and normalized boundaries
- Hover mapping and out-of-bounds behavior
- Position smoothing and time-based velocity
- Positive downward-velocity convention
- Position-jump rejection and smoother reset
- Activation-line and release-line crossing
- Slow-tap rejection
- Held-note non-retriggering
- Sideways-drift key locking
- Strong-upward release
- Cooldown behavior
- Slow/fast musical-velocity normalization
- Low-confidence and tracking-loss note release
- Polyphonic simultaneous presses and independent releases
- Immediate hover entry, held-key suppression, sliding note changes, and hover exit
- Audio velocity clamping, loudness curves, and brightness curves
- Instrument preset validation and safe envelope bounds
- Whole-octave MIDI, frequency, and note-label transposition
- Common-chord definitions, playable key mappings, inversions, and transposed labels
- Ten unique hand/finger assignments and stable suffixed hand identities
- Straight, curled, and incomplete-landmark curl-score calculations
- Curl stabilization, held-note suppression, hysteresis, and relaxed release

## Troubleshooting

- **No camera:** allow permission from the address-bar camera icon and reload.
- **Camera busy:** close other applications using the webcam.
- **No hand found:** use even front lighting, show the full hand, and simplify the background.
- **Hover is offset:** return browser zoom to 100% and test fullscreen.
- **A finger does not trigger:** open diagnostics with `D` and check that its curl score rises above `0.55`.
- **A note remains active:** fully straighten that finger or press **Panic**.
- **No sound:** confirm the Audio status reads `Audio ready`, raise the system volume, and click **Start Instrument** again after reloading.
- **Stuck sound:** press the always-visible **Panic** button.

## Current limitations

- Two hands maximum
- White keys only
- Instruments are lightweight Web Audio synth approximations rather than recorded samples
- No user-facing settings controls yet
- Finger curl thresholds may need later adjustment for different hands and camera angles
- Desktop Chrome and Edge are the initial targets

## Next milestone

A later tuning pass can expose curl thresholds as live controls and refine thumb sensitivity from real hand-camera feedback.

## Live demo

https://hayat1099.github.io/VirtualPiano/

## License

MIT — see [LICENSE](LICENSE).
