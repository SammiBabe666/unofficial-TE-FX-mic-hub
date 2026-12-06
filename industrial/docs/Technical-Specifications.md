# Technical Specifications

## 1. What the EP-2350 can do (what these packs are built on)

From the official guide, [teenage.engineering/guides/ep-2350](https://teenage.engineering/guides/ep-2350) (guide ver 1.1.2):

- **One** `config.json` in the drive root, with top-level keys `name`, `samples` and `presets`. Strict JSON: a syntax error stops the unit from starting.
- `presets`: four slots (`pos` 0–3), selected with the orange button. The orange button also has a **no-effect position**, which is the **CLEAN** setting in both packs. It's built into the hardware, so no config can colour it.
- Each preset is a serial effect chain (`list`) processed in order, plus at most **one** `handle`, **one** `shake`, **one** `lfo`, and a `trigger`.
- Modulation addresses an effect by `row` (its zero-based index in `list`) and an exact `param` name. The handle moves its target from the base value toward base + `depth` as it goes from 0% to 100%. Negative depth inverts. The handle can also target the LFO, but the guide only documents `"target": "lfo", "param": "speed"`.
- LFO shapes: `sine`, `square`, `sawtooth`, `random`.
- `{ "effect": "SAMPLE" }` must be in every chain or samples are silent. Rows after it process the sample too.
- Once per chain: `DELAY`, `REVERB`, `HARMONY`, `SSB`.
- Samples: WAV, mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz. Playmodes `oneshot`, `hold`, `startstop`. Total storage about **1 MB**.

### Effects used

| Effect | Parameters (range) | Used for |
|---|---|---|
| DIST | amount 0–40, lowpass-cutoff, highpass-cutoff, mix (0–1) | saturation, soft-clip "compression", corruption |
| RING | frequency 0–20000, mix 0–1 | metal, robot buzz, pulse, alarm tone |
| HARMONY | pitch 0.5–2.0, dry-level 0–1 | hydraulic pitch drop, the final collapse |
| DELAY | time 0–1.1, echo, wet-level, dry-level, lowpass-cutoff, highpass-cutoff, cross-feed, balance (0–1) | stutter repeats, girder reflections, feedback |
| REVERB | time, wet-level, dry-level, spring-mix, highpass-cutoff (0–1) | the steel cathedral (spring-mix = metallic colour) |
| LOWPASS / HIGHPASS | cutoff 0–1 | radio band, gating, tone |
| SAMPLE | (defaults) | plays the white-button sounds through each chain |

Not used: `SSB`, `EQUALISER` (the guide and on-device readme disagree on its spelling) and `BUS` parallel routing (its behaviour isn't documented).

## 2. What the hardware can't do, and what these packs do instead

| Requested | Limitation | Supported approach used |
|---|---|---|
| **Slot 0 = CLEAN** | Configs only define 4 presets (`pos` 0–3). | CLEAN is the orange button's built-in **no-effect** position, which is a truly unprocessed mic signal. Effects 1–4 are presets `pos` 0–3. |
| **Compression** (Pressure System) | No compressor | DIST at a low amount and high mix soft-clips the peaks, flattening dynamics like heavy compression. |
| **Stutter / glitch / repetition** (Broken Machinery) | No buffer, looper or gate effect | A **square** LFO snaps a LOWPASS between nearly closed and wide open (a rhythmic gate), and a short DELAY repeats the pieces. |
| **Feedback** (Collapse Protocol) | No feedback effect | High DELAY echo, raised further by the handle, with a random LFO on delay time for unstable, warping repeats. Kept below 1.0 so it can't run away forever. |
| **Robotic voice** (Hydraulic Voice) | No vocoder | HARMONY pitch drop plus low-frequency RING (55 Hz) for the robot buzz. |
| **Metallic reverb** (Rust Cathedral) | No convolution or plate | REVERB's `spring-mix`, a faint high RING shimmer and cross-fed DELAY reflections before the reverb. |
| **Shake controlling LFO rate** (Steel Pulse "escalation") | Only the handle can target the LFO, and only its `speed`. | The handle sets pulse speed. Shake raises delay feedback instead, so the pulses multiply into a rolling escalation. |
| **One control doing two things** | One handle and one shake per preset | Each effect uses its single most musical parameter. Secondary motion comes from the LFO. |
| **A short "burst" on shake** | Shake behaviour (envelope, decay time) isn't documented | Every shake target is safe to hold at its full value, so a longer-than-expected burst still sounds right. |

## 3. Assumptions to confirm on hardware

The guide doesn't specify these. Values were chosen to stay safe under either reading.

1. **Depth units.** Treated as the parameter's own units, as in the guide's examples. Every base + depth stays inside the legal range; `tools/validate.py` enforces this.
2. **LFO polarity.** Validated as bipolar (± depth), the worst case. If the LFO turns out to be unipolar (0 to +depth), the two square-wave effects (**Broken Machinery** chop and **Steel Pulse** pulse) will be gentler than intended. The fix is to start the sweep at the bottom and double the depth: Broken Machinery LOWPASS cutoff 0.05 with LFO depth 0.9; Steel Pulse RING mix 0.05 with LFO depth 0.8.
3. **Handle + LFO on the same preset.** Broken Machinery and Steel Pulse use the handle on LFO speed, exactly as in the guide's example.
4. **HARMONY at pitch 1.0** (Collapse Protocol) is assumed to pass the voice at its own pitch. If it colours the sound at rest, raise `dry-level` slightly.
5. **`trigger`.** Not explained in the guide. It's set to the SAMPLE row, as in TE's own example.

## 4. Full parameter sheet

Generated from the configs by `tools/docs.py`.

<!-- PARAMS -->
### PACK 01 · FACTORY OF THE DAMNED (`Factory-of-the-Damned/fx-mic-disk/config.json`)

**FX1 FACTORY FLOOR**

`SAMPLE → HIGHPASS → RING → DIST → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.06 |
| 2 | `RING` | frequency 440, mix 0.12 |
| 3 | `DIST` | amount 8, lowpass-cutoff 0.7, highpass-cutoff 0.1, mix 0.55 |
| 4 | `LOWPASS` | cutoff 0.8 |

- **Handle:** DIST amount 8 → 32
- **Shake:** RING mix 0.12 → 0.72
- **LFO:** random, speed 8, RING frequency ±120

**FX2 HYDRAULIC VOICE**

`SAMPLE → HARMONY → RING → DIST → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HARMONY` | pitch 0.84, dry-level 0.12 |
| 2 | `RING` | frequency 55, mix 0.25 |
| 3 | `DIST` | amount 3, lowpass-cutoff 0.5, highpass-cutoff 0, mix 0.25 |
| 4 | `LOWPASS` | cutoff 0.6 |

- **Handle:** HARMONY pitch 0.84 → 0.5
- **Shake:** RING mix 0.25 → 0.85
- **LFO:** sawtooth, speed 0.6, LOWPASS cutoff ±0.1

**FX3 RUST CATHEDRAL**

`SAMPLE → HIGHPASS → RING → DELAY → REVERB`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.05 |
| 2 | `RING` | frequency 2600, mix 0.08 |
| 3 | `DELAY` | time 0.32, echo 0.3, lowpass-cutoff 0.4, highpass-cutoff 0.2, wet-level 0.22, dry-level 1, cross-feed 0.4, balance 0.5 |
| 4 | `REVERB` | time 0.55, wet-level 0.4, dry-level 0.85, spring-mix 0.55, highpass-cutoff 0.15 |

- **Handle:** REVERB time 0.55 → 0.89
- **Shake:** REVERB wet-level 0.4 → 1
- **LFO:** sine, speed 0.15, RING frequency ±60

**FX4 BROKEN MACHINERY**

`SAMPLE → HIGHPASS → DIST → DELAY → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.08 |
| 2 | `DIST` | amount 6, lowpass-cutoff 0.7, highpass-cutoff 0.1, mix 0.3 |
| 3 | `DELAY` | time 0.14, echo 0.55, lowpass-cutoff 0.6, highpass-cutoff 0.15, wet-level 0.45, dry-level 0.9, cross-feed 0, balance 0.5 |
| 4 | `LOWPASS` | cutoff 0.5 |

- **Handle:** LFO speed 3 → 15
- **Shake:** DELAY time 0.14 → 0.04
- **LFO:** square, speed 3, LOWPASS cutoff ±0.45

### PACK 02 · INDUSTRIAL WARFARE (`Industrial-Warfare/fx-mic-disk/config.json`)

**FX1 PRESSURE SYSTEM**

`SAMPLE → HIGHPASS → DIST → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.1 |
| 2 | `DIST` | amount 6, lowpass-cutoff 0.65, highpass-cutoff 0.12, mix 0.85 |
| 3 | `LOWPASS` | cutoff 0.75 |

- **Handle:** DIST amount 6 → 32
- **Shake:** HIGHPASS cutoff 0.1 → 0.8
- **LFO:** —

**FX2 STEEL PULSE**

`SAMPLE → HIGHPASS → RING → DELAY → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.05 |
| 2 | `RING` | frequency 320, mix 0.45 |
| 3 | `DELAY` | time 0.125, echo 0.16, lowpass-cutoff 0.7, highpass-cutoff 0.2, wet-level 0.35, dry-level 1, cross-feed 0.15, balance 0.5 |
| 4 | `LOWPASS` | cutoff 0.85 |

- **Handle:** LFO speed 4 → 16
- **Shake:** DELAY echo 0.16 → 0.64
- **LFO:** square, speed 4, RING mix ±0.4

**FX3 EMERGENCY TRANSMISSION**

`SAMPLE → HIGHPASS → DIST → RING → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.38 |
| 2 | `DIST` | amount 18, lowpass-cutoff 0.6, highpass-cutoff 0.3, mix 0.15 |
| 3 | `RING` | frequency 1100, mix 0 |
| 4 | `LOWPASS` | cutoff 0.5 |

- **Handle:** DIST mix 0.15 → 0.95
- **Shake:** RING mix 0 → 0.75
- **LFO:** random, speed 7, LOWPASS cutoff ±0.12

**FX4 COLLAPSE PROTOCOL**

`SAMPLE → HARMONY → DIST → RING → DELAY → REVERB → LOWPASS`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HARMONY` | pitch 1, dry-level 0 |
| 2 | `DIST` | amount 14, lowpass-cutoff 0.6, highpass-cutoff 0.05, mix 0.6 |
| 3 | `RING` | frequency 90, mix 0.3 |
| 4 | `DELAY` | time 0.18, echo 0.21, lowpass-cutoff 0.55, highpass-cutoff 0.1, wet-level 0.45, dry-level 0.9, cross-feed 0.15, balance 0.5 |
| 5 | `REVERB` | time 0.7, wet-level 0.3, dry-level 1, spring-mix 0.3, highpass-cutoff 0.1 |
| 6 | `LOWPASS` | cutoff 0.9 |

- **Handle:** DELAY echo 0.21 → 0.64
- **Shake:** HARMONY pitch 1 → 0.5
- **LFO:** random, speed 5, DELAY time ±0.06

<!-- /PARAMS -->
