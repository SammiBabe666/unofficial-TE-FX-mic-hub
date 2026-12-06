# PACK 02 · INDUSTRIAL WARFARE

Heavy machinery and underground industrial clubs. Brutalist concrete, metal impacts, failing comms. Where Factory of the Damned is haunted and slow, this pack is pressurised, rhythmic and built to be played hard, ending in a climax effect.

**Install:** copy the five files in `../fx-mic-disk/` (`config.json` and `1.wav`–`4.wav`) to the root of the **fx-mic disk** drive, then eject. See [Installation](Installation.md).

## At a glance

| Orange | Effect | Handle | Shake | LFO |
|---|---|---|---|---|
| no effect | **CLEAN** | — | — | — |
| 1 | **Pressure System** | Pressure + drive | Steam-valve release | — |
| 2 | **Steel Pulse** | Faster pulse | Repeats pile up | Square metal pulse |
| 3 | **Emergency Transmission** | Clarity → corruption | Alarm-tone interference | Crackle and dropouts |
| 4 | **Collapse Protocol** | Feedback toward runaway | Everything drops an octave | Warping repeats |

## Effects

### 1 · Pressure System

Dense, squashed, pressurised. The voice pushed right up against the walls.

- **Handle:** Builds pressure: drive rises from tight compression-like clipping to full saturation. (DIST amount 6 → 32)
- **Shake:** Pressure release: the low end blows out and the voice vents thin and hissy, like a steam valve, then snaps back. (HIGHPASS cutoff 0.1 → 0.8)
- **LFO:** None. Kept steady so it sits under a mix like a compressor would.
- **Use it for:** Aggressive vocals, shouted lines, making a voice cut through loud beats.
- **How it works:** There's no compressor, but DIST at a low amount and high mix soft-clips the peaks, which flattens the dynamics much like heavy compression. Filters either side keep it tight.
- **Its sound:** white button 1, *Steam Release*.

<details><summary>All parameter values</summary>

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

</details>

### 2 · Steel Pulse

Ring-mod metal pulsing on and off in rhythm, with short repeats following each pulse.

- **Handle:** Speeds up the pulse, from a slow march to a fast industrial tremolo. (LFO speed 4 → 16)
- **Shake:** Rapid escalation: the repeats pile up and roll into each other like a machine gun. (DELAY echo 0.16 → 0.64)
- **LFO:** Square wave on the ring mix. This is the pulse. (square, speed 4, RING mix ±0.4)
- **Use it for:** Rhythmic vocal hooks, chants, layering over a beat.
- **How it works:** A square LFO on RING mix switches the metal on and off. A 125 ms DELAY doubles each pulse; shake raises its feedback so the rhythm multiplies.
- **Its sound:** white button 2, *Steel Impact*.

<details><summary>All parameter values</summary>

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

</details>

### 3 · Emergency Transmission

A narrow, broken radio. Thin, crackling bandwidth, ready to fall apart.

- **Handle:** Clarity to corruption: from a clean narrow radio to fully distorted, shredded signal. (DIST mix 0.15 → 0.95)
- **Shake:** Emergency interference: an alarm-like ring tone cuts across the signal. (RING mix 0 → 0.75)
- **LFO:** Random jumps in the bandwidth, like crackle and dropouts. (random, speed 7, LOWPASS cutoff ±0.12)
- **Use it for:** Announcements, spoken word, 'voice from the bunker' interludes.
- **How it works:** HIGHPASS + LOWPASS make the narrow band. The handle raises DIST mix so the signal degrades smoothly. RING at 1100 Hz and zero mix waits silently until shake brings it in.
- **Its sound:** white button 3, *Emergency Signal*.

<details><summary>All parameter values</summary>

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

</details>

### 4 · Collapse Protocol

Everything at once: distortion, a low ring growl, warping feedback repeats and a reverb behind it.

- **Handle:** Escalation: the delay feedback climbs toward runaway, so the repeats build into a wall. (DELAY echo 0.21 → 0.64)
- **Shake:** The final collapse: the whole structure drops an octave. (HARMONY pitch 1 → 0.5)
- **LFO:** Random wobble on the delay time, so the repeats warp and glitch in pitch. (random, speed 5, DELAY time ±0.06)
- **Use it for:** The climax of a set, final choruses, the last line before silence.
- **How it works:** There is no feedback effect, so high DELAY echo with a random LFO on its time gives the unstable, self-feeding sound. HARMONY at the front sits at unison until shake drops it.
- **Its sound:** white button 4, *War Machine Loop*.

<details><summary>All parameter values</summary>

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

</details>

## Samples (white button)

Press the **white button** to pick a sound, then the **grey button** to play it. All four are original, synthesized from scratch (`tools/make_samples.py`), approved by Nola Drift: mono, 16-bit, 22.05 kHz. See the [Sample Inventory](Sample-Inventory.md).

| White | File | Sound | What it is | Length | Mode | Made for |
|---|---|---|---|---|---|---|
| 1 | `Samples/1-steam-release.wav` | **Steam Release** | A valve pops and a bright steam jet slowly dulls, with a falling pipe whistle. | 2.3 s | one-shot | Pressure System |
| 2 | `Samples/2-steel-impact.wav` | **Steel Impact** | A heavy girder strike with a long, beating ring and a sub thump. | 2.0 s | one-shot | Steel Pulse |
| 3 | `Samples/3-emergency-signal.wav` | **Emergency Signal** | A two-tone alarm through distorted radio, static and dropouts. Plays while held. | 4.2 s | hold | Emergency Transmission |
| 4 | `Samples/4-war-machine-loop.wav` | **War Machine Loop** | Seamless 2-bar beat at 128 BPM: distorted kick, metal-clang snare, hats, steam hits, pulsing D sub. | 3.75 s | start/stop loop | Collapse Protocol |

Every chain starts with `SAMPLE`, so each sound runs through whichever effect is active. Mix and match.
