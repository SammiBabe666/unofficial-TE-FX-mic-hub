# Installation — HOUSE MUSIC collection

## Install a pack

1. **Update first.** Get the latest EP-2350 firmware from teenage.engineering/downloads. Reloading a config by ejecting needs firmware 1.0.5 or newer.
2. **Download** HOUSE_OF_MOTION.zip or AFTERHOURS_TRANSMISSION.zip and unzip it. Each is one folder with `config.json`, `1.wav`–`4.wav` and a README.
3. **Open the FX-MIC.** Remove the lower lid, connect USB-C to your computer and press the handle to power on. The **fx-mic disk** drive appears.
4. **Back up** the files already on the drive into a folder on your computer.
5. **Copy** the pack's five files to the **root** of the drive, replacing what's there. Copy the files, not the folder.
6. **Eject** (Finder → Eject on macOS, "Safely remove" on Windows). The mic restarts with the pack.
7. **Play.** Orange: clean → 1 → 2 → 3 → 4. White picks a sample, grey plays it. Push the handle, shake the mic.

Both packs use the same file names, so switching packs is a straight replacement. Only one pack fits on the mic at a time.

## Only the config.json

The individual `config.json` downloads are the effects on their own. The config names `1.wav`–`4.wav`, so those four files must be on the drive too: either this pack's WAVs or your own (named 1–4, WAV, mono or stereo, up to 96 kHz, about 1 MB in total).

## Restore your original configuration

Copy your backup from step 4 back to the root of the drive, replacing this pack, and eject. teenage engineering doesn't publish a factory config file or a factory-reset procedure, so the backup is the way back. Keep it.

## Troubleshooting

| Problem | Fix |
|---|---|
| Won't start after copying | Connect it and hold **white + grey** while it powers on. The unit skips the config so you can fix or replace the file. |
| White button plays horn / applause | Those are the internal sounds: the WAVs didn't copy. Copy all five files again. |
| "Not enough disk space" on an almost empty drive | Hidden files can fill it. On a Mac run `dot_clean "/Volumes/fx-mic disk"` before ejecting, or reformat the drive as FAT and copy again. |
| Very loud in headphones | The output is line level, meant for a KO II or a mixer. Turn down the volume knob under the lid. |
| CLUB PUMP sounds quieter than clean | Expected: its volume stage rests at 0.7 so the pump stays in range. |
| Pump or chop feels off-tempo | The LFOs are free-running at ~124 BPM. Edit the preset's `lfo` `speed` (BPM ÷ 60 for quarter notes, × 2 for 8ths). |
