# AFTERHOURS TRANSMISSION — LOSE THE CLOCK.

HOUSE MUSIC collection by Nola Drift · custom FX pack for the teenage engineering EP-2350 FX MIC.

**House Music / Deep House / Tech House / Underground**

A darker approach to house music. Inspired by underground warehouses, deep house, minimal electronic music, industrial textures, and hypnotic late-night performances. Designed for dark atmospheres, heavy textures, and dramatic transitions.

## The four presets (orange button)

The orange button cycles **clean → 1 → 2 → 3 → 4**. Clean is the mic's built-in no-effect position: always completely unaffected.

### 1. SUB PRESSURE

Adds weight and chest pressure to bass-heavy material without turning it into fizz.

- **Handle:** Adds saturated pressure, from heavier-but-clean to thick and pushing. (Drive mix 0.20 → Mix 0.65)
- **Shake:** A pressure wave: the sub boost swells for a moment.
- **LFO:** None. The pressure only moves when you move it.
- **Try it on:** Low voices, spoken word, and bassline, kick or drone samples.

### 2. ACID CIRCUIT

Turns ordinary sounds (a voice, a hum, a bassline) into a squelching acid line.

- **Handle:** Sweeps the resonant peak like the cutoff knob on a bass synth. (Peak 0.30 → Peak 0.80)
- **Shake:** A snarl: distortion amount jumps from 12 to 30 for an aggressive moment.
- **LFO:** Pulses the low-pass in 8th notes with a sawtooth, like a filter envelope retriggering.
- **Try it on:** Hummed notes, voices, and bassline, synth or drum-loop samples.

### 3. MIDNIGHT DUB

A deep, dark dub echo: hypnotic repeats that get murkier with every pass, like tape in a basement.

- **Handle:** Raises the feedback from a few repeats to near-endless dub trails. (Feedback 0.40 → Feedback 0.78)
- **Shake:** A dub throw: the echo leaps to 0.95 wet so one hit flies into the delay.
- **LFO:** Slowly opens and closes the tone of the repeats, like a tape echo drifting.
- **Try it on:** Vocals, spoken word, percussion near the mic, and chord-stab or rimshot samples.

### 4. BLACKOUT

The lights go out: a huge, dark atmospheric wash for breakdowns and endings.

- **Handle:** Drowns the source in the wash, from deep atmosphere to total blackout. (Reverb wet 0.35 → Wet 0.85)
- **Shake:** A surge: echo feedback swells to 0.8, pushing a wave of dark repeats into the wash.
- **LFO:** A slow, random flicker on the final low-pass, like failing lights.
- **Try it on:** Vocals, spoken word, and pad, drone or ambient-texture samples.

## The four samples (white picks, grey plays)

1. **warehouse loop** (start/stop loop): 2-bar 122 BPM dark loop: deep kick, off-beat rumble, metallic ticks. Seamless.
2. **metal hit** (one-shot): Inharmonic industrial metal strike with a noise transient.
3. **sub drop** (one-shot): Saturated sine falling from 120 Hz to 30 Hz.
4. **blackout drone** (hold): Dark, slowly beating 55 Hz drone with filtered air. Hold to sustain.

Every chain starts with the SAMPLE block, so the samples run through whichever effect is active.

## Install

1. Update the mic to the latest firmware (teenage.engineering/downloads). Reload-on-eject needs firmware 1.0.5 or newer.
2. Remove the lower lid, connect USB-C to your computer and press the handle to power on. The **fx-mic disk** drive appears.
3. **Back up** everything already on the drive into a folder on your computer.
4. Copy the five files in this folder (`config.json`, `1.wav`, `2.wav`, `3.wav`, `4.wav`) to the **root** of the drive, replacing what's there. Copy the files, not the folder. On a Mac, run `dot_clean "/Volumes/fx-mic disk"` before ejecting.
5. Eject. The mic restarts with the pack.

Want only the effects? Copy just `config.json`, but then the four WAVs must also be on the drive: the config names them.

## Restore your original configuration

Copy the files you backed up in step 3 back to the root of the drive, replacing this pack, and eject. teenage engineering doesn't publish a factory config file or a factory-reset procedure, so your backup is the way back: keep it.

If the mic won't start after copying, connect it and **hold white + grey while it powers on**. That lets you reach the drive to fix or replace config.json.

## Technical limitations

- The EP-2350 has no gate, compressor, sidechain, resonance control or tempo sync. Pumps and chops are LFOs on a volume stage; acid resonance is a narrow EQ peak. They're free-running and tuned to ~124 BPM.
- LFO speed and polarity aren't documented. Every value stays in range under the worst case (bipolar LFO, handle + shake + LFO stacked), so if your mic reads them differently, movements are simply smaller.
- The output is line level and has no limiter. Set the volume knob under the lid with the handle fully pushed.
- Statically validated against the official guide. Not yet confirmed on hardware.

## Credits

Guide: https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/house-music.html  
Source: https://github.com/SammiBabe666/EP2350-HOUSE-MUSIC-FX-COLLECTION

Samples (synthesized from scratch), presets and docs: CC BY 4.0, credit "Nola Drift". Free for any music, including commercial releases. No teenage engineering factory samples or other proprietary assets are included. Unofficial: EP-2350 and FX MIC are products of teenage engineering; this pack is not made, endorsed or supported by them.
