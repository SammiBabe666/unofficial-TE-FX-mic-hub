# Installation

The EP-2350 holds **one** `config.json` and **four** WAV files (`1.wav`–`4.wav`) in the root of its internal drive. A pack is installed by replacing those five files.

## Before you start
- Update to the latest EP-2350 firmware from teenage.engineering/downloads. Ejecting the drive to reload a config requires firmware 1.0.5 or newer.
- **Back up** the files currently on the drive (copy them to a folder on your computer) so you can go back to them later.

## Install a pack
1. Remove the lower lid of the EP-2350.
2. Connect it to your computer with a USB-C cable.
3. Press the handle to make sure the unit is on. A drive named **fx-mic disk** mounts.
4. Delete or overwrite the existing `config.json` and `1.wav`–`4.wav` on the drive.
5. Open `Tape-Culture/fx-mic-disk/` **or** `Digital-Decay/fx-mic-disk/` from this repository and copy its **five files** to the **root** of the drive. Copy the files themselves, not the folder.
6. **Eject** the drive (Finder → Eject on macOS, "Safely remove" on Windows). The unit restarts and loads the pack.
7. Test it. Orange button: clean → FX 1 → FX 2 → FX 3 → FX 4. White button: choose a sample. Grey button: play it.

## Switching packs
Repeat the steps with the other pack's `fx-mic-disk` folder. The two packs use the same filenames on purpose, so switching is a straight replacement.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Not enough disk space" on an almost-empty drive | Hidden files can fill it. Reformat the drive as **FAT** (macOS: Disk Utility → Erase; Windows: right-click → Format), then copy again. On a Mac, avoid leaving `._` files: copy with Finder and eject properly, or run `dot_clean "/Volumes/fx-mic disk"` before ejecting. |
| Unit won't start after copying a config | Hold **white + grey** during startup (some on-device readmes say **green + white**, so try both). The unit skips the config so you can fix or replace the file. Both configs in this repo pass a strict JSON check. |
| No sample sound | Each file named in `config.json` must exist on the drive: `1.wav`, `2.wav`, `3.wav`, `4.wav`. |
| Very loud in headphones | The output is line level (up to 2 VRMS), meant for a KO II or mixer. Turn down the orange volume knob under the lid. |

