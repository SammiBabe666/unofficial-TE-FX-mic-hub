# BLOODBORNE: THE OLD BLOOD

*"The night is long. The hunt is eternal."*

*Unofficial fan-made EP-2350 FX-MIC collection by Nola Drift.*

Four original vocal transformations inspired by gothic horror, forbidden knowledge, decaying cathedrals, and cosmic terror. Enter the atmosphere of the hunt without bringing the hunt's original sounds.

## No samples are included (legal reasons)

The sounds this collection draws on (the game's audio, dialogue, music, character voices and sound effects) belong to their rights holders, and nothing gives this project permission to redistribute them, processed or not. **So none are included**, and nothing has been swapped in to recreate or imitate them.

This pack ships **zero samples** and its `config.json` has **no `"samples"` block**. It is built for your voice.

None of the four presets contains a `SAMPLE` effect either. TE's guide says a chain without one generates no sample sound, so **the grey button is silent in every preset of this pack**, whether the mic holds its built-in sounds or your own `1.wav`–`4.wav`. That was a deliberate choice: these are vocal transformations, nothing else runs through them. Your voice always works.

No game audio, dialogue, music, character voices or sound effects were recreated, extracted, imitated or included.

## The four presets (orange button)

The orange button steps through the mic's own clean position (not part of this pack, never overwritten) and then fx 1–4 below (`pos 0–3` in the config).

| fx | name | what it is | chain |
|---|---|---|---|
| 1 | **YHARNAMS LAST BREATH** | dark gothic vocal chamber: a distant, cathedral-like atmosphere that makes ordinary speech feel as though it is echoing through an abandoned stone city | `REVERB → LOWPASS` |
| 2 | **CHOIR OF THE HEALING CHURCH** | an unnatural sacred vocal atmosphere with subtle metallic and spectral qualities | `HIGHPASS → REVERB (a touch of spring)` |
| 3 | **EYES BEYOND THE VEIL** | cosmic horror vocal transformation: a strange metallic texture suggesting something incomprehensible beyond human perception | `RING → LOWPASS` |
| 4 | **THE RED MOON DESCENDS** | dark cinematic vocal processing with restrained saturation, softened high frequencies and subtle atmospheric depth | `DIST → LOWPASS → REVERB` |

Every setting is fixed: there is no handle, shake or LFO modulation, so nothing moves, rises or builds on its own. The handle and shake do nothing in this pack.

| preset | settings |
|---|---|
| YHARNAMS LAST BREATH | reverb dry 0.85, wet 0.25, time 0.48, spring 0 · lowpass 0.58 |
| CHOIR OF THE HEALING CHURCH | highpass 0.12 · reverb dry 0.90, wet 0.20, time 0.35, spring 0.12 |
| EYES BEYOND THE VEIL | ring 420 Hz, mix 0.12 · lowpass 0.72 |
| THE RED MOON DESCENDS | dist amount 5 (of 40), mix 0.20 · lowpass 0.48 · reverb dry 0.90, wet 0.15, time 0.30, spring 0 |

## Hardware compatibility

- teenage engineering **EP-2350 FX-MIC** (and the EP-2350 ting), latest firmware recommended; reloading a config by ejecting needs firmware 1.0.5 or newer.
- Only documented effects and parameters: `REVERB`, `LOWPASS`, `HIGHPASS`, `RING`, `DIST`, all in their documented ranges. `REVERB` at most once per chain.
- No `DELAY`, no echo or cross-feed, no `BUS` routing, no `SAMPLE`, no handle/shake/lfo/trigger blocks, no undocumented keys.
- Built against the [official EP-2350 guide](https://teenage.engineering/guides/ep-2350) and checked with `tests/bloodborne.test.js` in the hub repository.

## Install

1. Update the mic's firmware first (teenage.engineering/downloads).
2. Download `BLOODBORNE_THE_OLD_BLOOD.zip` and unzip it.
3. Remove the lower lid, connect USB-C to your computer and press the handle to power on. The **fx-mic disk** drive appears.
4. **Back up** everything on the drive to a folder on your computer.
5. Copy **config.json** to the top level (root) of the drive, replacing the one there. Leave this readme, the licence and the `fx` folder off the mic. On a Mac, run `dot_clean "/Volumes/fx-mic disk"` before ejecting.
6. Eject. The mic restarts and loads the pack.
7. Orange: clean → fx 1 → 2 → 3 → 4. Speak or sing.

No sample files are needed. Any `1.wav`–`4.wav` already on the drive stay there but these presets don't play them. Not sure? Drop the zip on the hub's [installation assistant](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/#assistant) first.

**Restore:** copy your backup back to the root of the drive and eject.

## Audio safety

**Digital feedback** is ruled out in the config: there is no delay or echo at all, one modest reverb at most (time ≤ 0.48, wet ≤ 0.25, dry ≥ 0.85), and nothing is modulated.

**Acoustic feedback** (speaker → mic howl) can't be prevented by a config file. Keep speakers in front of you and the mic pointed away from them, start with the volume low and raise it slowly, and hold the mic close rather than turning it up.

## Known limitations

- **Not yet played on a physical EP-2350.** The files pass static validation and the hub's installation checker; how they sound on the hardware still needs confirming.
- The grey button is silent in all four presets (no `SAMPLE` block, by design).
- The guide doesn't publish the Hz mapping of normalised filter cutoffs, so values were kept moderate.

## Disclaimer

Unofficial fan-made sound-design collection. Inspired by the atmosphere of Bloodborne. Not affiliated with or endorsed by FromSoftware or Sony Interactive Entertainment. "Bloodborne" is a trademark of its owners and is used only to describe what inspired this collection. No game audio, artwork, logos or other game assets are included.

The configuration files and documentation are © 2026 Nola Drift, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): use them in any music, including commercial releases, and credit "Nola Drift". EP-2350, ting and FX MIC are trademarks of teenage engineering AB.
