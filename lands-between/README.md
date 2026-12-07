# THE LANDS BETWEEN — an Elden Ring inspired FX collection

*Unofficial fan-made EP-2350 FX-MIC collection by Nola Drift.*

Four vocal effects for the teenage engineering EP-2350 FX-MIC, inspired by the atmosphere of a ruined fantasy kingdom: dim stone halls, golden light, ceremonial bells and something slightly corrupted underneath. Built for live performance: every preset rests close to a clear, usable voice and changes as you push the handle.

## No samples are included (legal reasons)

This collection was planned around four sound effects from the game. **They are not included.** Those recordings belong to their rights holders, and nothing gives this project permission to redistribute them, processed or not. So this pack ships **effects only**.

Its `config.json` has no `"samples"` block. On the EP-2350 that means the white button plays the **mic's own built-in sounds**, and they run through every preset here (each chain starts with `SAMPLE`). If you have your own recordings or sounds you have the rights to use, you can add them with the hub's [Sample Forge](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/sample-forge.html) or [ND FX Maker](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/build.html).

## The four presets (orange button)

The orange button steps through the mic's own clean position (slot 0, not part of this pack, never overwritten) and then fx 1–4 below (`pos 0–3` in the config).

| fx | name | what it's for | handle | shake | lfo |
|---|---|---|---|---|---|
| 1 | **TARNISHED VOICE** | warm, slightly distant voice in a dim stone room; for speaking and singing, words stay clear | steps further into the hall (reverb wet 0.22 → 0.47) | lengthens the room (time 0.5 → 0.7) | torchlight flicker on the top end (lowpass ±0.03, sine 0.1) |
| 2 | **GRACE ECHO** | soft golden echoes into a gentle hall, a little air on top; the feeling of finding a place of rest | brings the echoes forward (delay wet 0.2 → 0.5) | blooms the hall (reverb wet 0.25 → 0.5) | the echoes glow and dim (echo tone ±0.05, sine 0.15) |
| 3 | **SPIRIT VESSEL** | ceremonial voice with a restrained spring and a faint metallic halo | lets the spring sing (spring mix 0.35 → 0.65) | brightens the halo (ring mix 0.06 → 0.18) | slow bell-like beating (ring 440 Hz ±8, sine 0.2) |
| 4 | **THE LANDS BETWEEN** | ancient, slightly corrupted voice: gentle drive, dark filter, a little space | lets the corruption creep in (drive mix 0.22 → 0.47) | roughens it for a moment (drive 3 → 9) | the darkness wavers (lowpass ±0.04, random 0.3) |

Signal chains (top to bottom, processed in order, serial, no `BUS` routing):

- TARNISHED VOICE: `SAMPLE → HIGHPASS → EQUALISER → LOWPASS → REVERB`
- GRACE ECHO: `SAMPLE → HIGHPASS → DELAY → REVERB → EQUALISER`
- SPIRIT VESSEL: `SAMPLE → HIGHPASS → RING → REVERB (spring) → LOWPASS`
- THE LANDS BETWEEN: `SAMPLE → HIGHPASS → DIST → LOWPASS → REVERB`

`SAMPLE` is row 0 in every chain and each preset has `"trigger": {"row": 0}`, so the white/grey button sounds play through the effects as well as your voice.

## Hardware compatibility

- teenage engineering **EP-2350 FX-MIC** (and the EP-2350 ting), latest firmware recommended; reloading a config by ejecting needs firmware 1.0.5 or newer.
- Only documented effects and parameters: `SAMPLE`, `HIGHPASS`, `LOWPASS`, `EQUALISER`, `DIST`, `RING`, `DELAY`, `REVERB` (spring via `spring-mix`). `DELAY` and `REVERB` appear at most once per chain. No `BUS` routing, no undocumented keys.
- Built against the [official EP-2350 guide](https://teenage.engineering/guides/ep-2350) and checked with the hub's own validator (the same rules as ND Custom FX Forge and ND FX Maker).

## Audio and storage

| item | value |
|---|---|
| samples in this pack | none: the white button uses the mic's built-in sounds |
| config.json | 5,183 bytes (two 4 KB blocks on the drive) |
| total on the drive | about 8 KB of the mic's ~1 MB, under 1% |

If you add your own samples, use WAV (mono is fine), 16-bit, 22,050 Hz and keep all four under ~1 MB together. Sample Forge converts and checks them for you.

## Install

1. Update the mic's firmware first (teenage.engineering/downloads).
2. Download `THE_LANDS_BETWEEN.zip` and unzip it.
3. Remove the lower lid, connect USB-C to your computer and press the handle to power on. The **fx-mic disk** drive appears.
4. **Back up** everything on the drive to a folder on your computer.
5. Copy **config.json** to the top level (root) of the drive, replacing the one there. Leave this readme and the `fx` folder off the mic. On a Mac, run `dot_clean "/Volumes/fx-mic disk"` before ejecting.
6. Eject. The mic restarts and loads the pack.
7. Orange: clean → fx 1 → 2 → 3 → 4. White picks a built-in sound, grey plays it. Push the handle, shake the mic.

Any `1.wav`–`4.wav` already on the drive are ignored by this config (it has no samples block), so you can leave them or remove them. Not sure? Drop the zip on the hub's [installation assistant](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/#assistant) first.

**Restore:** copy your backup back to the root of the drive and eject.

## Audio safety: digital feedback vs. acoustic feedback

**Digital feedback (inside the effect)** is controlled in the config: GRACE ECHO's delay feedback is 0.12 with 0.10 cross-feed (0.22 combined, even at full handle/shake/lfo; the hub's limit is 0.80), so echoes always die away. No reverb time can go above 0.70. Distortion is capped at amount 9 and mix 0.47. Every modulated value stays inside its documented range.

**Acoustic feedback (speaker → mic howl)** can't be prevented by a config file. To avoid it:

- keep speakers in front of you and point the mic away from them, never at a monitor;
- start with the volume low and raise it slowly, with the handle **fully pushed** (the loudest state of each preset);
- hold the mic close to your mouth rather than turning it up;
- GRACE ECHO and SPIRIT VESSEL add the most space: if a room starts to ring, pull the handle back or switch to clean;
- headphones are the safest way to rehearse.

## Troubleshooting

| problem | fix |
|---|---|
| mic won't start after copying | connect it and hold **white + grey** while it powers on: it skips the config so you can fix or replace it |
| white button plays the built-in sounds | that's expected: this pack has no samples (see above) |
| no change after copying | config.json must be at the drive's top level, not inside a folder; eject properly |
| too loud with the handle pushed | there's no limiter on the mic: set the volume knob under the lid with the handle fully pushed |
| a ringing howl builds up | that's acoustic feedback: see audio safety above |

## Known limitations

- **Not yet played on a physical EP-2350.** The files pass static validation and the hub's installation checker; how they sound on the hardware still needs confirming.
- The guide doesn't publish the Hz mapping of normalised filter cutoffs, the delay-time unit or the LFO speed unit, so values were chosen to stay safe under any reading.
- The EP-2350 has no limiter, noise generator or tempo sync, so none of the presets rely on them.

## Copyright and fan-project disclaimer

This is an **unofficial, non-commercial fan project**. It is not made, endorsed, sponsored or supported by FromSoftware, Bandai Namco or teenage engineering. "Elden Ring" is a trademark of its owners and is used here only to describe what inspired the collection. No game audio, artwork, logos or other game assets are included.

The configuration files and documentation are © 2026 Nola Drift, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use them in any music, including commercial releases, and credit "Nola Drift". EP-2350, ting and FX MIC are trademarks of teenage engineering AB.
