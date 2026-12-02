# USB Direct Install: real hardware testing

The automated tests (`tests/usb-install.test.js` and `tests/browser-e2e.js`) use mock drives and a folder in Chrome's private storage. They show that the page drives the File System Access API correctly. **They don't show that an EP-2350 accepts the files.** Only the steps below can show that. Run them before telling anyone that USB Direct Install works on a platform, and write down what happened.

## What you need

- an EP-2350 FX-MIC (firmware 1.0.5 or newer), with the lower cover off
- a USB-C **data** cable
- a computer with Chrome or Edge (desktop): macOS and Windows at least
- for the phone checks: an iPhone/iPad with USB-C and an Android phone

## Before you start

1. Connect the mic, hold the handle to power it on, and wait for the **fx-mic disk**.
2. Copy everything on the drive to a folder on the computer by hand. This is your fallback, separate from the assistant's backup.
3. Write down the drive's name as the computer shows it, and the files on it.

## 1 · Connect (Chrome and Edge, macOS and Windows)

- [ ] Press **⚡ easy install** under "download all": the assistant opens on **usb direct install**.
- [ ] **connect my fx-mic** opens the browser's folder picker.
- [ ] macOS: the fx-mic disk is listed under *Locations* in the picker. Windows: it's listed as a drive.
- [ ] Choosing the drive asks to let the site **edit files**. Allow it.
- [ ] The drive line shows the drive's name, and "looks like the fx-mic disk" (or asks you to confirm).
- [ ] Choose a normal folder (Documents) instead: the assistant does **not** say "looks like the fx-mic" and asks you to confirm.
- [ ] Press cancel in the picker: "no drive chosen", nothing breaks.
- [ ] Deny the edit permission: a clear permission message, and you aren't connected.

Write down the exact drive name the page shows (`FileSystemDirectoryHandle.name`) for each OS. If it isn't something like "fx-mic disk", the recognition rule in `usb-core.js` (`/fx.?mic/i`) needs updating.

## 2 · A full install

Use a collection pack (for example *lo-fi / tape culture*).

- [ ] **get … from the hub** loads the pack with no download.
- [ ] **inspect** lists the files really on the drive, with sizes that match Finder/Explorer.
- [ ] **back up** saves `fx-mic-backup-YYYY-MM-DD_HHMMSS.zip`. Open it: the mic's config.json and wavs are there and play.
- [ ] **validate** shows PASS / WARNING / ERROR counts.
- [ ] **review** shows every file to install and replace. Install stays disabled until you tick the approval.
- [ ] **install** shows each file being written. Afterwards, Finder/Explorer shows config.json and 1.wav–4.wav at the top level with the pack's sizes.
- [ ] Check the drive for leftovers: no `*.crswap` files, and no new `._*` files caused by the install.
- [ ] Eject with the OS. The drive disappears and **the mic restarts and loads the pack**.
- [ ] Orange steps through the pack's four effects. White picks a sound, grey plays it. No horn, applause or beep (the built-in sounds).
- [ ] Reconnect. **verify → check the drive** reports "files on the drive match the pack".

## 3 · Edge cases on the real mic

- [ ] **Nearly full drive:** install a pack whose wavs fill ~950 KB over another large pack. It should succeed (old files are freed only because a backup exists) or stop with "the drive is full". Record which.
- [ ] **Unplug mid-install:** pull the cable while files are being written. The page should say "drive not reachable", list what was and wasn't written, and keep config.json untouched if it hadn't been reached. Reconnect, **reconnect and retry**, eject: the mic loads the pack.
- [ ] **Restore:** after an install, **restore my backup**, eject: the mic is back to how it was.
- [ ] **Sample pack** (Sample Forge → send to installation assistant): only 1.wav–4.wav change; the effects stay.
- [ ] **Forge build with built-in sounds:** only config.json changes; the mic uses its built-in sounds.
- [ ] **ND FX Maker → send to installation assistant:** installs and plays.
- [ ] **Recovery:** install a deliberately broken config.json by hand (not through the assistant, which refuses), then follow the white + grey recovery start-up and restore the backup zip.

## 4 · Safari and Firefox on a computer (zip install)

Mac Safari, Mac Firefox, Windows Firefox, and Linux if you have it:

- [ ] The method screen offers **zip install** first, explains why there's no usb direct install, and still has manual install.
- [ ] **backup → choose the fx-mic disk** opens a folder picker. Choosing the drive makes a backup zip with only its top-level config.json / 1.wav–4.wav.
- [ ] The install steps name Finder (Mac) or File Explorer (Windows), with the right eject instructions.
- [ ] After dragging the files from the install zip onto the drive, **verify → choose the fx-mic disk** says they match. Eject: the mic loads the pack.
- [ ] Mac: check whether Finder left `._1.wav`-style files on the drive, and whether the mic still loads.

## 5 · Phones (mobile zip install)

iPhone/iPad (Safari and Chrome) and Android (Chrome):

- [ ] The method screen offers **mobile zip install**, not usb direct install (Android shows usb direct install only if the browser really supports it, labelled untested).
- [ ] The Files app shows the fx-mic drive when connected. Record phone model, cable or adapter, and whether it appeared.
- [ ] **backup:** "choose the files on the fx-mic" lets you browse to the drive and pick its files; the backup zip lands in Downloads.
- [ ] **download my install zip** saves `FX-MIC-INSTALL-<PACK>.zip`. Unzipping it in Files gives exactly the pack's files.
- [ ] Copy and paste them onto the drive's top level, replacing the old ones. Unplug. The mic loads the pack.
- [ ] **verify:** picking the files on the drive reports they match.

## Record

For each run: date, OS + browser + version, drive name shown, pack, pass/fail per checkbox, and anything odd. Add a line to the README only for platforms that passed section 2 on a real mic.
