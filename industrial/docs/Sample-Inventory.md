# Sample Inventory

✅ **Status: all 8 samples approved by Nola Drift (2026-12-01).**

Every sound is original, synthesized from scratch by `tools/make_samples.py` (no recordings, nothing sampled from anyone else). Tonal sounds are in D minor so they layer together. Each pack has four, one per white-button slot, made for the effect with the same number.

Format: mono, 16-bit PCM WAV, 22.05 kHz, peaks at −1 dBFS (the ambience loop at −1.5), no DC offset. Loops are crossfaded so they repeat without a click. `tools/validate.py` checks all of this.

## Pack 01 · Factory of the Damned (631 KB of ~1 MB, with config)

| White | Device file | Named copy | Sound | What it is | Length | Mode | Made for | Approved |
|---|---|---|---|---|---|---|---|---|
| 1 | `1.wav` | `Samples/1-machine-awakens.wav` | **Machine Awakens** | A motor spins up with a gear whine, a relay clunks, and the metal housing rings out. | 3.6 s | oneshot | Factory Floor | ✅ |
| 2 | `2.wav` | `Samples/2-hydraulic-press.wav` | **Hydraulic Press** | Hiss builds, a deep slam with a metal clang, then the piston breathes out. | 2.6 s | oneshot | Hydraulic Voice | ✅ |
| 3 | `3.wav` | `Samples/3-factory-ambience.wav` | **Factory Ambience** | Seamless loop: a hum on D, low rumble, distant thuds every 1.25 s, creaking metal and drips. | 5.0 s | startstop | Rust Cathedral | ✅ |
| 4 | `4.wav` | `Samples/4-malfunction.wav` | **Malfunction** | A stalling, stuttering motor with grinding gears, clicking teeth, sparks and a final jammed knock. | 3.0 s | hold | Broken Machinery | ✅ |

## Pack 02 · Industrial Warfare (546 KB of ~1 MB, with config)

| White | Device file | Named copy | Sound | What it is | Length | Mode | Made for | Approved |
|---|---|---|---|---|---|---|---|---|
| 1 | `1.wav` | `Samples/1-steam-release.wav` | **Steam Release** | A valve pops and a bright steam jet slowly dulls, with a pipe whistle falling D5 → A4. | 2.3 s | oneshot | Pressure System | ✅ |
| 2 | `2.wav` | `Samples/2-steel-impact.wav` | **Steel Impact** | A heavy girder strike with a long, beating ring and a sub thump. | 2.0 s | oneshot | Steel Pulse | ✅ |
| 3 | `3.wav` | `Samples/3-emergency-signal.wav` | **Emergency Signal** | A two-tone alarm (A4/D5) through distorted radio, with static, crackle and two dropouts. | 4.2 s | hold | Emergency Transmission | ✅ |
| 4 | `4.wav` | `Samples/4-war-machine-loop.wav` | **War Machine Loop** | Seamless 2 bars at 128 BPM: distorted kick, metal-clang snare, 16th hats, steam hits, pulsing D sub. | 3.75 s | startstop | Collapse Protocol | ✅ |

## Replacing a sound

Swap any `fx-mic-disk/N.wav` for your own WAV (mono or stereo, up to 96 kHz, keep the pack under ~1 MB), change its `playmode` in `tools/build.py` if needed, then run `python3 tools/build.py && python3 tools/docs.py && python3 tools/validate.py`.

To regenerate the originals: `python3 tools/make_samples.py /tmp/out` (deterministic, same files every time).
