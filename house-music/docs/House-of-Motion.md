# HOUSE OF MOTION — FEEL THE GROOVE.

HOUSE MUSIC collection by Nola Drift · custom FX pack for the teenage engineering EP-2350 FX MIC.

**House Music / Classic House / Disco House / Funky House**

A celebration of house music. Inspired by Chicago house, classic 90s house, disco house, soulful vocals, funky basslines, and energetic dance-floor performances. Designed for warmth, movement, rhythm, and exciting transitions.

## The four presets (orange button)

The orange button cycles **clean → 1 → 2 → 3 → 4**. Clean is the mic's built-in no-effect position: always completely unaffected.

### 1. CLUB PUMP

Makes sustained material breathe with the quarter-note pulse of a sidechained house record.

- **Handle:** Opens the filter from muffled to full brightness — the breakdown-to-drop move. (Cutoff 0.30 → Cutoff 1.0)
- **Shake:** A heavier kick on the sidechain: the low boost jumps for a moment, a thump accent on the one.
- **LFO:** The pump itself: a sawtooth on the volume stage, once per beat at ~124 BPM.
- **Try it on:** Sustained vocals, spoken word, and pad, organ, Rhodes or loop samples.

### 2. DISCO FEVER

Turns plain material into a bright, saturated, moving disco sample: the filtered-loop sound of disco and French house.

- **Handle:** The filter-house sweep, from a dark filtered loop to full sparkle. (Cutoff 0.35 → Cutoff 1.0)
- **Shake:** Throws the presence peak upward for a moment: a quick 'wah' accent.
- **LFO:** Swims the presence peak up and down every two seconds, so the tone moves even when the handle is still.
- **Try it on:** Vocal hooks, and disco, funk guitar, Rhodes, string-stab or bassline samples.

### 3. VOCAL CHOPPER

Makes sustained vocals and pads percussive: the chopped-diva sound of 90s vocal house.

- **Handle:** Hardens the chop: pushing in removes the ghost echoes until only dry, percussive chops remain. (Echo wet 0.5 → Wet 0)
- **Shake:** A stutter fill: echo feedback jumps to 0.7, so the last chop repeats several times and fades.
- **LFO:** The chopper: a square wave switching the dry voice on and off in 8th notes.
- **Try it on:** Sung lines, spoken word, and vocal, organ, pad or synth-chord samples.

### 4. HANDS UP

The 'everybody put your hands up' moment: big, bright, dramatic space for vocal throws, breakdowns and transitions.

- **Handle:** Floods the hall, from big-but-tasteful to a full wash. (Reverb wet 0.25 → Wet 0.75)
- **Shake:** An echo throw: the delay jumps to 0.9 wet, so one shouted word flies out across the room.
- **LFO:** Slowly drifts the echoes left and right.
- **Try it on:** Vocals, MC shouts, real hand claps, spoken word, and piano or crowd samples.

## The four samples (white picks, grey plays)

1. **groove loop** (start/stop loop): 2-bar 124 BPM four-on-the-floor loop: kick, offbeat open hat, shuffled ticks and a clap on 2 and 4. Seamless.
2. **disco stab** (one-shot): Bright A minor 7 chord stab of detuned saws with a filter blip.
3. **dancefloor riser** (hold): 4-second filtered noise and tone sweep rising from 300 Hz to 12 kHz.
4. **clap roll** (one-shot): Five accelerating, brightening claps for fills.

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
