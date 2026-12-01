# Installation

The EP-2350 holds **one** `config.json` and up to **four** WAV files (`1.wav`–`4.wav`) in the root of its internal drive. A pack is installed by replacing those files.

## Before you start
- Update to the latest EP-2350 firmware from teenage.engineering/downloads. Ejecting the drive to reload a config needs firmware 1.0.5 or newer.
- **Back up** the files currently on the drive (copy them to a folder on your computer) so you can go back later.

## Install a pack
1. Remove the lower lid of the EP-2350.
2. Connect it to your computer with a USB-C cable.
3. Press the handle to power it on. A drive named **fx-mic disk** appears.
4. Open `Factory-of-the-Damned/fx-mic-disk/` **or** `Industrial-Warfare/fx-mic-disk/` from this repository and copy **everything in it** to the **root** of the drive (the files, not the folder), replacing what's there: `config.json` and `1.wav`–`4.wav`.
5. **Eject** the drive (Finder → Eject on macOS, "Safely remove" on Windows). The unit restarts and loads the pack.
6. Play it. Orange button: CLEAN → 1 → 2 → 3 → 4. White button: pick a sound. Grey button: play it. Push the handle, shake the mic.

## Use the effects with the mic's built-in sounds
Each pack also has a `Testing/config.json`: the same four effects with no `samples` block, so the white button plays the mic's factory sounds. Copy just that one file to the drive root and eject.

## Switching packs
Repeat the steps with the other pack's `fx-mic-disk` folder. Both packs use the same file names on purpose, so switching is a straight replacement. Only one pack fits on the mic at a time.

## Troubleshooting
| Problem | Fix |
|---|---|
| Unit won't start after copying a config | Connect it to the computer and hold **white + grey** while it powers on. The unit skips the config so you can fix or replace the file. Both configs here pass a strict JSON check (`python3 tools/validate.py`). |
| White button plays nothing | Every file named in `config.json` (`1.wav`–`4.wav`) must be on the drive. |
| "Not enough disk space" on an almost-empty drive | Reformat the drive as **FAT** (macOS: Disk Utility → Erase; Windows: right-click → Format), then copy again. On a Mac, run `dot_clean "/Volumes/fx-mic disk"` before ejecting to remove hidden `._` files. |
| Very loud in headphones | The output is line level, meant for a KO II or mixer. Turn down the volume knob under the lid. |
