# Technical Specifications

## 1. The EP-2350 architecture this collection is built on

From the official guide, teenage.engineering/guides/ep-2350:

- The EP-2350 does **not** run custom DSP. Every sound comes from a fixed set of built-in effects, arranged and modulated through one `config.json` in the root of the "fx-mic disk" drive. Top-level keys: `name`, `samples`, `presets`. Strict JSON: a syntax error stops the unit from starting.
- `presets`: four slots (`pos` 0–3), selected with the orange button. The orange button also has a **no-effect position**, which is the CLEAN setting 0 in this collection.
- Each preset is a serial chain (`list`) processed in order, with one `handle`, one `shake`, one `lfo` and a `trigger`.
- Modulators address an effect by `row` (zero-based index in `list`) and an exact `param` name. The handle sweeps from the base value toward base + `depth` as it moves from 0 to 100%; negative depth inverts. Shake temporarily applies its depth. The LFO cycles a parameter (`sine`, `square`, `sawtooth`, `random`).
- `{ "effect": "SAMPLE" }` is in every chain. Placed first, the samples pass through the whole effect chain.
- Once per chain: `DELAY`, `REVERB`, `HARMONY`, `SSB`.
- Samples: WAV, mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz, playmodes `oneshot`, `hold`, `startstop`, about **1 MB** total.

| Effect | Parameters (range) |
|---|---|
| DELAY | time 0–1.1, echo (feedback), wet-level, dry-level, lowpass-cutoff, highpass-cutoff, cross-feed, balance (0–1) |
| DIST | amount 0–40, lowpass-cutoff, highpass-cutoff, mix (0–1) |
| HARMONY | dry-level 0–1, pitch 0.5–2.0 (ratio) |
| LOWPASS / HIGHPASS | cutoff 0–1 |
| REVERB | dry-level, wet-level, time (0–1) |
| RING | frequency 0–20000 Hz, mix 0–1 |
| SSB (frequency shifter) | frequency −20000–20000 Hz |
| SAMPLE | speed 0–4, pitch −24–24, level 0–1, balance 0–1 |

## 2. Requested vs. possible: limitations and compromises

| Requested | EP-2350 limitation | What this collection does instead |
|---|---|---|
| Shimmer reverb/delay (Lucid Echo) | No pitch shifter inside a delay's feedback path; no shimmer algorithm | Repeats are high-passed (0.3) and kept bright (lowpass 0.85), cross-fed ping-pong and slowly auto-panned by an LFO on `balance`, then into a soft hall. Airy and suspended, but the repeats don't climb in pitch. |
| Chorus (Pillow Talk) | No chorus effect | A 20 ms DELAY whose `time` is swept ±6 ms by a sine LFO: the classic chorus mechanism. The handle brings in its wet level. |
| Handle controlling two things (e.g. "darkness **and** depth", "haze **and** modulation") | One handle mapping per preset | Each FX picks the single most expressive parameter, chosen so it moves both qualities perceptually. Example: in Sleep Paralysis, closing the lowpass darkens the sound **and** pushes the voice back (high-frequency loss reads as distance). The second quality comes from the LFO. |
| Handle controlling modulation **depth** | The handle can target the LFO, but only `speed` is documented | No FX relies on LFO depth from the handle. Depth is fixed; the handle moves a base value the LFO rides on. |
| Reverse, freeze, granular time-stretch (Melting Hours, Mirror Voice) | None of these exist | Melting Hours: a slow pitch LFO plus handle-controlled downward pitch sag, and a shake that throws the delay `time`, which audibly stretches and pitch-dives the repeats. Mirror Voice: a detuned HARMONY twin and a 7 ms resonant comb ("glass"), with the handle trading your dry voice for the twin. |
| Parallel wet/dry paths | `BUS` routing appears in the guide's example but isn't documented | Not used. Every chain is serial, with `dry-level` kept at 1.0 on DELAY/REVERB so the wet signal is added on top. |
| Separate level for the HARMONY voice | HARMONY only exposes `dry-level` and `pitch` | Weightless and Mirror Voice balance the twin against the dry voice with `dry-level`. Exact loudness of the pitched voice must be confirmed on hardware (section 4). |
| Distortion "softness" | DIST is the only saturator | Used only at low `amount` (1.2–1.5) and low `mix` (0.15–0.2), with its own lowpass at 0.55–0.6, as warm parallel saturation. |

## 3. Signal flow and full parameter sheet

Base values are what you hear with the handle at rest. "→" shows where the handle or shake takes the parameter.

### PACK 01 · LUCID DREAMS (`Lucid-Dreams/fx-mic-disk/config.json`)

**FX1 PILLOW TALK**: SAMPLE → HIGHPASS → DIST → DELAY (chorus) → REVERB → LOWPASS

| Row | Effect | Settings | Purpose |
|---|---|---|---|
| 0 | SAMPLE | defaults | samples pass through everything |
| 1 | HIGHPASS | cutoff 0.03 | removes handling rumble and plosive thump |
| 2 | DIST | amount 1.2, lowpass-cutoff 0.6, highpass-cutoff 0.0, mix 0.15 | gentle parallel warmth |
| 3 | DELAY | time 0.02, echo 0.1, wet 0.0, dry 1.0, lp 0.75, hp 0.05, cross-feed 0.5, balance 0.5 | chorus voice, silent at rest |
| 4 | REVERB | dry 1.0, wet 0.12, time 0.35 | small intimate air |
| 5 | LOWPASS | cutoff 0.92 | softens sibilance |

Handle: DELAY wet-level +0.6 (0 → 0.6). · Shake: REVERB wet-level +0.6 (0.12 → 0.72). · LFO: DELAY time ±0.006 (14–26 ms), sine, speed 0.7.

**FX2 LUCID ECHO**: SAMPLE → HIGHPASS → DELAY → REVERB

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.04 |
| 2 | DELAY | time 0.42, echo 0.35, wet 0.2, dry 1.0, lp 0.85, hp 0.3, cross-feed 0.15, balance 0.5 |
| 3 | REVERB | dry 1.0, wet 0.22, time 0.6 |

Handle: DELAY wet-level +0.55 (0.2 → 0.75). · Shake: DELAY echo +0.29 (0.35 → 0.64). · LFO: DELAY balance ±0.35, sine, speed 0.25.

**FX3 WEIGHTLESS**: SAMPLE → HIGHPASS → HARMONY → SSB → DELAY → REVERB → LOWPASS

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.05 |
| 2 | HARMONY | dry-level 0.85, pitch 1.0 |
| 3 | SSB | frequency 0 Hz |
| 4 | DELAY | time 0.06, echo 0.25, wet 0.2, dry 1.0, lp 0.8, hp 0.2, cross-feed 0.55, balance 0.5 |
| 5 | REVERB | dry 1.0, wet 0.3, time 0.65 |
| 6 | LOWPASS | cutoff 0.92 |

Handle: HARMONY pitch +0.5 (1.0 → 1.5, unison → perfect fifth above). · Shake: SSB frequency +90 Hz (the whole voice shifts upward, inharmonically). · LFO: SSB frequency ±5 Hz, sine, speed 0.15 (slow, unstable drift).

**FX4 SLEEP PARALYSIS**: SAMPLE → HIGHPASS → RING → REVERB → LOWPASS

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.04 |
| 2 | RING | frequency 4.5 Hz, mix 0.2 (sub-audio: a throb, not a metallic tone) |
| 3 | REVERB | dry 0.9, wet 0.4, time 0.8 |
| 4 | LOWPASS | cutoff 0.95 |

Handle: LOWPASS cutoff −0.6 (0.95 → 0.35). · Shake: REVERB wet-level +0.55 (0.4 → 0.95). · LFO: RING frequency ±2.5 Hz (2–7 Hz), random, speed 0.6 (an irregular pulse).

### PACK 02 · THE DREAM IS WATCHING (`The-Dream-Is-Watching/fx-mic-disk/config.json`)

**FX1 MEMORY BLOOM**: SAMPLE → HIGHPASS → DIST → LOWPASS → DELAY → REVERB

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.1 (thins the body, like an old recording) |
| 2 | DIST | amount 1.5, lowpass-cutoff 0.55, highpass-cutoff 0.0, mix 0.2 |
| 3 | LOWPASS | cutoff 0.85 |
| 4 | DELAY | time 0.3, echo 0.35, wet 0.1, dry 1.0, lp 0.45, hp 0.15, cross-feed 0.45, balance 0.5 |
| 5 | REVERB | dry 1.0, wet 0.3, time 0.55 |

Handle: LOWPASS cutoff −0.45 (0.85 → 0.4). · Shake: DELAY wet-level +0.7 (0.1 → 0.8). · LFO: LOWPASS cutoff ±0.08, random, speed 0.5 (focus flickers).

**FX2 MIRROR VOICE**: SAMPLE → HIGHPASS → HARMONY → DELAY (comb) → REVERB

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.05 |
| 2 | HARMONY | dry-level 1.0, pitch 0.97 (twin about 53 cents flat) |
| 3 | DELAY | time 0.007, echo 0.55, wet 0.3, dry 1.0, lp 0.9, hp 0.2, cross-feed 0.25, balance 0.5 |
| 4 | REVERB | dry 1.0, wet 0.15, time 0.3 |

Handle: HARMONY dry-level −0.6 (1.0 → 0.4: your own voice recedes behind the twin). · Shake: HARMONY pitch −0.47 (0.97 → 0.5, one octave down). · LFO: DELAY time ±0.002 (5–9 ms), sine, speed 0.3 (glassy flange shimmer).

**FX3 MELTING HOURS**: SAMPLE → HIGHPASS → HARMONY → DELAY → LOWPASS

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.04 |
| 2 | HARMONY | dry-level 0.0, pitch 1.0 (fully pitched path: the whole voice bends) |
| 3 | DELAY | time 0.35, echo 0.5, wet 0.35, dry 1.0, lp 0.55, hp 0.1, cross-feed 0.3, balance 0.5 |
| 4 | LOWPASS | cutoff 0.85 |

Handle: HARMONY pitch −0.25 (1.0 → 0.75, about −5 semitones). · Shake: DELAY time +0.6 (0.35 → 0.95). · LFO: HARMONY pitch ±0.03 (about ±50 cents), sine, speed 0.12.

**FX4 WAKELESS**: SAMPLE → HIGHPASS → SSB → DELAY → REVERB → LOWPASS

| Row | Effect | Settings |
|---|---|---|
| 1 | HIGHPASS | cutoff 0.05 |
| 2 | SSB | frequency −3 Hz (the world is very slightly wrong) |
| 3 | DELAY | time 0.6, echo 0.38, wet 0.25, dry 1.0, lp 0.45, hp 0.15, cross-feed 0.15, balance 0.5 |
| 4 | REVERB | dry 1.0, wet 0.35, time 0.85 |
| 5 | LOWPASS | cutoff 0.9 |

Handle: REVERB dry-level −0.75 (1.0 → 0.25: the direct voice dissolves until mostly the dream is left). · Shake: DELAY echo +0.26 (0.38 → 0.64). · LFO: DELAY time ±0.02, sine, speed 0.1 (echoes bend in slow pitch waves).

## 4. Assumptions to confirm on hardware

The guide doesn't specify these. Values were picked to be safe under either reading.

1. **Depth units** = the parameter's own units, matching the guide's examples.
2. **Modulators stack.** Where handle, shake and LFO touch the same parameter (Mirror Voice pitch/dry-level, Melting Hours pitch, Memory Bloom cutoff), the validator checks the **sum** of all of them stays in range.
3. **LFO polarity** treated as bipolar (worst case). If it's unipolar, sweeps are simply smaller.
4. **DELAY `time`** read as seconds (range 0–1.1). The chorus and comb settings (7–26 ms) depend on this.
5. **HARMONY loudness.** At `dry-level` 0.85–1.0 plus the pitched voice, Weightless and Mirror Voice may be a little louder than CLEAN. If so, lower `dry-level` by 0.1–0.2.
6. **`trigger`** points at the SAMPLE row, following teenage engineering's own example.

## 5. Level and safety rules

- No DELAY feedback can exceed 0.85, even with shake and LFO combined, so the echoes always decay (enforced by `tools/validate.py`).
- DIST is only ever used as gentle, parallel warmth (amount ≤ 1.5, mix ≤ 0.2).
- DELAY and REVERB keep `dry-level` at 1.0 except where removing the dry voice is the point (Mirror Voice and Wakeless handles; Sleep Paralysis at 0.9).
- HIGHPASS in every chain keeps handling noise and low-end build-up out of long tails.

## 6. Storage

| Pack | Payload (config + 4 WAVs) | Of about 1 MB |
|---|---|---|
| Lucid Dreams | 883,812 bytes | 88% |
| The Dream Is Watching | 863,687 bytes | 86% |

All samples: mono, 16-bit PCM, 22.05 kHz, peaks at −3 to −4 dBFS, TPDF dither, no DC offset. Loops are crossfaded so they repeat without a click.
