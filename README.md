# Unofficial TE FX-MIC Hub

📖 **[Open the hub](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/)**

Free custom FX and sample packs for the Teenage Engineering **EP-2350 FX-MIC**, by **Nola Drift**. Nine collections, 20 packs, 80 effects. New packs are added often, so check back.

| Collection | What it is | Guide | Repo |
|---|---|---|---|
| **Nola Drift FX Collection** | 4 packs, 16 effects, 16 original sounds made one per effect. Gothic witch house. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/nola-drift.html) | [repo](https://github.com/SammiBabe666/ep-2350-fx-pack-by-Nola-Drift) |
| **Witch House FX** | 2 packs, 8 effects, 8 original samples. Where it started. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/witch-house.html) | [repo](https://github.com/SammiBabe666/WitchHouseFXforep2350) |
| **Medieval FX Collection** | 2 packs, 8 effects, 8 samples from the EP-1320 Medieval (non-commercial). | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/medieval.html) | [repo](https://github.com/SammiBabe666/Ep2350-Medieval-FX-packs-) |
| **EP-2350 Lo-Fi Collection** | 2 packs (Tape Culture, Digital Decay), 8 effects, 8 original samples. Hosted on the hub with previews and downloads. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/lofi.html) | [repo](https://github.com/SammiBabe666/ep2350-lofi-FX-set-by-Nola-Drift) |
| **Industrial Nightmare** | 2 packs (Factory of the Damned, Industrial Warfare), 8 effects, 8 original samples. Mechanical horror. Hosted on the hub with previews and downloads. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/industrial.html) | [repo](https://github.com/SammiBabe666/PROJECT-EP-2350-INDUSTRIAL-NIGHTMARE) |
| **Dream Eater** | 2 packs (Lucid Dreams, The Dream Is Watching), 8 effects, 8 original samples. Dreamlike, then uncanny. Hosted on the hub with previews and downloads. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/dream-eater.html) | [repo](https://github.com/SammiBabe666/PROJECT-EP-2350-DREAM-EATER) |
| **House Music** | 2 packs (House of Motion, Afterhours Transmission), 8 effects, 8 original samples. The dance floor, then the underground. Hosted on the hub with previews and downloads. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/house-music.html) | [repo](https://github.com/SammiBabe666/EP2350-HOUSE-MUSIC-FX-COLLECTION) |
| **DJ Booth FX** | 2 packs (Club Tools, Late Transmission), 8 effects, 8 original samples. Practical DJ performance tools: filter sweeps, echo throws, sample-speed braking, dub delay, distortion and spring reverb. Hosted on the hub with previews; downloads from the repo. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/dj-booth.html) | [repo](https://github.com/SammiBabe666/EP2350-DJ-booth-FX-pack) |
| **Hip-Hop & Beat Culture** | 2 packs (Boom Bap Laboratory, Trap Signal), 8 effects, 8 original samples. Vocal FX for rappers, beatmakers and samplers: dusty record warmth, cassette flutter, telephone hooks and crate-digger chops, then dark trap space, 808-ready saturation, glitched ad-libs and long echoes. Hosted on the hub with previews; downloads from the repo. | [guide](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/hip-hop.html) | [repo](https://github.com/SammiBabe666/PROJECT-EP-2350-HIP-HOP-BEAT-CULTURE) |

**Download all collections**: one button on the hub builds a single zip of every collection in your browser, a numbered folder per collection (fetched from each collection's own download, so it's always current) plus a README. The list comes from `assistant/collections.js`, so a new collection added there is included automatically.

**[ND FX Maker](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/build.html)**: mix any 4 effects and 4 sounds from all nine collections and download a ready-to-copy pack.

**[ND Custom FX Forge 2.0](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/forge.html)**: design your own effects. **Quick forge** builds a slot from a personality, components and four sliders and shows exactly what it wrote; **advanced forge** gives every documented parameter, chain order, BUS routing, handle, shake and LFO. Starter architectures, "explain this control" help, undo/redo, a browser audition (clearly labelled as an approximation, not the mic's DSP), saved builds with backups, import of any config.json or single effect with every correction listed, single-effect export, and **send to installation assistant**. Everything it writes is checked against the EP-2350 guide. Engine files live in `forge/` (core rules, quick recipes, help, import/repair, library, audition) and share one registry.

**[Sample Forge](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/sample-forge.html)**: bring four sounds of your own (WAV, MP3, AIFF, FLAC, M4A, OGG) and get 1.wav–4.wav converted, size-fitted to the ~1 MB limit and validated for the EP-2350. Runs entirely in your browser.

**[FX-Mic Performance Academy](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/academy.html)**: learn to *perform* with the mic, in any genre. 81 lessons and 13 timed exercises across ten categories (getting started, fundamentals, vocals, instruments, live, genre techniques, studio, advanced, exercises, troubleshooting), nine signal-flow diagrams, search with filters, and progress/favourites saved in your browser (export/import to move devices). Every hardware claim is checked against the official EP-2350 guide and tagged **native**, **external gear**, **extra processing** or **browser sim**. Lessons are plain data in `academy/data/`: add an object (or a new file listed in `academy.html`) and it shows up, with no other changes.

**[Installation Assistant](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/#assistant)**: on the hub page, right below the collections, and one tap away from the **⚡ easy install** button under "download all". It offers the install methods this browser can really do:

- **USB direct install** (Chrome and Edge on a computer: Mac, Windows, Linux, ChromeOS): connect → pack → inspect → back up → validate → review → install → eject → verify. You pick the fx-mic disk in the browser's own folder picker and the page writes `config.json` and `1.wav`–`4.wav` straight onto it with the File System Access API (no WebUSB, no MIDI: the mic is a mounted drive). It lists what's on the drive, makes a timestamped backup zip and checks it before anything is written, refuses packs that fail validation, shows a review screen you have to approve, writes samples first and config.json last (so a stopped install never leaves a new config pointing at missing sounds), reads every file back, and can restore the backup. It never formats, never touches firmware and never deletes unrelated files. Ejecting and checking that the mic loaded the pack stay with you: a web page can do neither.
- **Mobile zip install** (iPhone, iPad, Android): connect → pack → prepare → backup → check → install → verify. Phone browsers can't write to a USB drive, so the assistant builds a zip of just the files the mic reads and walks you through copying them in the Files app. Backups and the final check work by picking the files on the drive.
- **Zip install** (Safari, Firefox and other desktop browsers on Mac, Windows and Linux): the same seven steps with Finder / File Explorer instructions. You choose the fx-mic disk folder and the page reads its top level to make the backup zip and, after you've dragged the files across, to check them byte for byte. Only the drag-and-drop and eject are left to you.
- **Manual install**: the original five steps (choose → check → prepare → install → test).

ND FX Maker, ND Custom FX Forge and Sample Forge all have **send to installation assistant**, which hands the finished pack over in the browser with no download. The engine is `assistant/usb-core.js`; tests are `node tests/usb-install.test.js` (mock drives) and `node tests/browser-e2e.js` (real Chrome, needs playwright-core). Real-mic testing steps: [`assistant/HARDWARE-TESTING.md`](assistant/HARDWARE-TESTING.md).

In manual install, pick what you're installing, drop in your download and get a compatibility report (file structure verified in your browser, nothing uploaded), a backup reminder, install steps for just your pack and a quick test. Every collection card has an **install / check** button, and the three tools link to it after you download. Collection data lives in `assistant/collections.js`: add a collection there (same id as its card) and the assistant picks it up.

**[Recovery & Safety Center](https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/recovery.html)**: *experiment boldly. back up first. know your way home.* A guided recovery wizard, a backup assistant (check the fx-mic disk and save a backup zip through your browser), a config.json checker that points at the broken line and offers a corrected copy only after you've read every change, a sample checker (format, names, ~1 MB), a restore assistant, the white + grey recovery start-up, firmware safety, "not enough disk space" help with formatting as the last resort, and hardware care. Everything runs in your browser and every result says whether it's a file check or something only the mic can confirm. Checks live in `recovery/recovery-core.js` and reuse the Forge's parameter registry and the assistant's file rules, so the tools never disagree.

## Install any pack

On Chrome or Edge on a computer, the easiest way is **⚡ easy install** on the hub: it backs up your mic and installs the pack for you over USB. By hand:

1. Download a collection and unzip it.
2. Connect the FX-MIC with USB-C and power it on. The **fx-mic** disk appears.
3. Copy the pack's `config.json` and `1.wav`–`4.wav` to the **root** of the disk.
4. Eject. The mic restarts with the pack loaded.

Unofficial fan project. EP-2350, EP-1320 and FX-MIC are products of Teenage Engineering; these packs are not made, endorsed or supported by them.
