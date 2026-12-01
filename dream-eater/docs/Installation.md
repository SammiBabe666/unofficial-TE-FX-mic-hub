# Installation

The EP-2350 reads **one** `config.json` and **four** samples (`1.wav`–`4.wav`) from the root of its internal drive. Installing a pack means replacing those files.

## Before you start
- Update to the latest EP-2350 firmware from teenage.engineering/downloads. Reloading a config by ejecting needs firmware 1.0.5 or newer.
- **Back up** the files currently on the drive to a folder on your computer.

## Install a pack
1. Remove the lower lid of the EP-2350.
2. Connect it to your computer with a USB-C cable.
3. Press the handle to make sure it's on. A drive called **fx-mic disk** mounts.
4. Open `Lucid-Dreams/fx-mic-disk/` **or** `The-Dream-Is-Watching/fx-mic-disk/` in this repository and copy **all the files inside it** to the **root** of the drive, replacing what's there. Copy the files, not the folder.
   That's `config.json` plus `1.wav`–`4.wav`.
5. **Eject** the drive (Finder → Eject on macOS, "Safely remove" on Windows). The unit restarts and loads the pack.
6. Test: orange button CLEAN → FX 1–4, move the handle, give it a shake. White picks a sample, grey plays it.

## Switching packs
Repeat with the other pack's `fx-mic-disk` folder. Both use the same filenames, so switching is a straight replacement.

## Replacing samples (maintainer)
See [Sample-Inventory.md](Sample-Inventory.md). Once all four new files for a pack are approved:
```
python3 tools/install_samples.py <Pack-Folder> slot1.wav slot2.wav slot3.wav slot4.wav
python3 tools/validate.py
python3 tools/export_fx.py
```

## Troubleshooting
| Problem | Fix |
|---|---|
| Unit won't start after copying | Hold **white + grey** during startup to skip the config, then replace the file. Both configs here pass a strict JSON check. |
| "Not enough disk space" on an almost empty drive | Hidden files can fill it. On a Mac, run `dot_clean "/Volumes/fx-mic disk"` before ejecting, or reformat the drive as FAT and copy again. |
| White button plays horn / applause | The WAVs didn't copy: those are the internal sounds. Copy all five files again. |
| No sample sound | Every file named in `config.json` (`1.wav`–`4.wav`) must be on the drive. |
| Weightless or Mirror Voice louder than CLEAN | Lower that FX's HARMONY `dry-level` by 0.1–0.2 (see Technical Specifications, section 4). |
| Very loud in headphones | The output is line level. Turn down the volume knob under the lid. |
