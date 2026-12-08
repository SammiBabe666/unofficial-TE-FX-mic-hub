# PACK 01 · FACTORY OF THE DAMNED

An abandoned factory that has started running by itself. Rust, steam, worn gears and a voice that echoes off steel. The four effects move through the building: the shop floor, the hydraulic presses, the cathedral-sized main hall, and the machine on the line that keeps jamming.

**Install:** copy the five files in `../fx-mic-disk/` (`config.json` and `1.wav`–`4.wav`) to the root of the **fx-mic disk** drive, then eject. See [Installation](Installation.md).

## At a glance

| Orange | Effect | Handle | Shake | LFO |
|---|---|---|---|---|
| no effect | **CLEAN** | — | — | — |
| 1 | **Factory Floor** | Saturation drive | Metal clang burst | Gear chatter |
| 2 | **Hydraulic Voice** | Pitch sinks to −1 octave | Robot buzz bursts open | Piston pump on the filter |
| 3 | **Rust Cathedral** | Longer decay | Reverb flood | Metal creak shimmer |
| 4 | **Broken Machinery** | Faster chop | Jammed, buzzing repeats | Square chop (the stutter) |

## Effects

### 1 · Factory Floor

Gritty, mechanical saturation with a metallic ring grinding underneath.

- **Handle:** Drives the saturation harder: from gritty to fully crushed iron. (DIST amount 8 → 32)
- **Shake:** Slams the metal ring into the distortion for a short, clanging burst. (RING mix 0.12 → 0.72)
- **LFO:** Random chatter on the ring frequency, like worn gear teeth. (random, speed 8, RING frequency ±120)
- **Use it for:** Verses that need bite, spoken word over industrial beats, aggressive hooks.
- **How it works:** RING at a low mix adds inharmonic metal partials; DIST after it saturates them, so the metal and the grit are welded together instead of sitting side by side.
- **Its sound:** white button 1, *Machine Awakens*.

<details><summary>All parameter values</summary>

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

</details>

### 2 · Hydraulic Voice

The voice pitched down and buzzing, like it's being pushed through an enormous machine.

- **Handle:** Sinks the pitch from a few semitones down to a full octave down. (HARMONY pitch 0.84 → 0.5)
- **Shake:** Opens the low robot buzz wide: the voice turns fully mechanical for a moment. (RING mix 0.25 → 0.85)
- **LFO:** Slow sawtooth on the filter: a hydraulic piston pumping. (sawtooth, speed 0.6, LOWPASS cutoff ±0.1)
- **Use it for:** Monster and machine voices, drops, call-and-response with your clean voice.
- **How it works:** HARMONY does the pitch drop. RING at 55 Hz gives the robotic buzz (the classic 'robot' sound is low-frequency ring modulation). A dark LOWPASS keeps it heavy.
- **Its sound:** white button 2, *Hydraulic Press*.

<details><summary>All parameter values</summary>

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

</details>

### 3 · Rust Cathedral

A huge, metallic space: steel-girder slapback into a long reverb with a spring's metal ring.

- **Handle:** Stretches the reverb decay from a big hall toward an endless steel cavern. (REVERB time 0.46 → 0.74)
- **Shake:** Floods the sound with reverb, a wall of wash that settles back. (REVERB wet-level 0.24 → 0.6)
- **LFO:** Very slow drift on a faint high ring shimmer, like metal creaking in the cold. (sine, speed 0.15, RING frequency ±60)
- **Use it for:** Intros, outros, long held notes, ghostly lines between sections.
- **How it works:** The REVERB's spring-mix gives the metallic colour. A cross-fed DELAY in front acts as pre-delay plus distant wall reflections, so it sounds enormous before the tail even starts.
- **Its sound:** white button 3, *Factory Ambience*.

<details><summary>All parameter values</summary>

`SAMPLE → HIGHPASS → RING → DELAY → REVERB`

| Row | Effect | Settings |
|---|---|---|
| 0 | `SAMPLE` | (defaults) |
| 1 | `HIGHPASS` | cutoff 0.05 |
| 2 | `RING` | frequency 2600, mix 0.08 |
| 3 | `DELAY` | time 0.32, echo 0.3, lowpass-cutoff 0.4, highpass-cutoff 0.2, wet-level 0.22, dry-level 1, cross-feed 0.4, balance 0.5 |
| 4 | `REVERB` | time 0.46, wet-level 0.24, dry-level 0.85, spring-mix 0.55, highpass-cutoff 0.15 |

- **Handle:** REVERB time 0.46 → 0.74
- **Shake:** REVERB wet-level 0.24 → 0.6
- **LFO:** sine, speed 0.15, RING frequency ±60

</details>

### 4 · Broken Machinery

A machine catching on itself: the voice is chopped by a square-wave filter and thrown into short repeats.

- **Handle:** Speeds up the chopping, from a slow clank to a fast mechanical stutter. (LFO speed 3 → 15)
- **Shake:** Jams the repeat time short: the echoes compress into a buzzing, chaotic malfunction. (DELAY time 0.14 → 0.04)
- **LFO:** Square wave on the lowpass cutoff. This is the stutter itself. (square, speed 3, LOWPASS cutoff ±0.45)
- **Use it for:** Breakdowns, glitch transitions, rhythmic vocal chops.
- **How it works:** There is no stutter or buffer effect, so a square LFO snaps the LOWPASS between nearly closed and wide open (a rhythmic gate), and a short DELAY repeats the pieces.
- **Its sound:** white button 4, *Malfunction*.

<details><summary>All parameter values</summary>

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

</details>

## Samples (white button)

Press the **white button** to pick a sound, then the **grey button** to play it. All four are original, synthesized from scratch (`tools/make_samples.py`), approved by Nola Drift: mono, 16-bit, 22.05 kHz. See the [Sample Inventory](Sample-Inventory.md).

| White | File | Sound | What it is | Length | Mode | Made for |
|---|---|---|---|---|---|---|
| 1 | `Samples/1-machine-awakens.wav` | **Machine Awakens** | A motor spins up with a gear whine, a relay clunks, and the metal housing rings out. | 3.6 s | one-shot | Factory Floor |
| 2 | `Samples/2-hydraulic-press.wav` | **Hydraulic Press** | Hiss builds, a deep slam with a metal clang, then the piston breathes out. | 2.6 s | one-shot | Hydraulic Voice |
| 3 | `Samples/3-factory-ambience.wav` | **Factory Ambience** | Seamless loop: a hum on D, low rumble, distant thuds, creaking metal and drips. | 5.0 s | start/stop loop | Rust Cathedral |
| 4 | `Samples/4-malfunction.wav` | **Malfunction** | A stalling, stuttering motor with grinding gears, clicks, sparks and a jammed knock. Plays while held, so you can chop it. | 3.0 s | hold | Broken Machinery |

Every chain starts with `SAMPLE`, so each sound runs through whichever effect is active. Mix and match.
