# Vocal Character Library · what still needs a real mic

Everything in the library has been checked **in a browser**: all 80 presets, the personality editor, evolution, all 380 mashup pairs and the 20 sound packs pass the Forge's EP-2350 validator, file-format and storage checks (`node tests/characters.test.js`). **None of it has been played on an EP-2350.** These are the things only a mic can confirm.

## Per character (20)

Install the character (with signature sounds) and, for each orange position 1–4:

- [ ] It loads, and the mic shows no error at start-up.
- [ ] Your voice is processed as the preset's comment describes.
- [ ] Handle: pushing changes what the page says it changes, and nothing distorts unpleasantly at the end of travel.
- [ ] Shake does what the page says, and settles back.
- [ ] Grey button: the signature sounds play, and the effect processes them (SAMPLE is first in every chain).
- [ ] Levels: no unexpected clipping at a moderate output gain. Loudest suspects: Machine · Meltdown, Glitch · System Crash, Broadcast · Dead Air, MC · Soundclash, Vessel · Colossus.

## Library-specific questions

- [ ] **Feedback**: delays with high echo plus a shake on echo (Ghost · Poltergeist, Oracle · Prophecy, Hollow · Abyss) stay under control: every exported delay is held at echo ≤ 0.6 and echo + cross-feed ≤ 0.75, and every reverb at time ≤ 0.75 and wet ≤ 0.6 in its worst case.
- [ ] **Comb resonators**: Vessel · The Bell Within (0.005 s comb, feedback held at 0.6 on export) and Hollow · The Well ring musically rather than whistling.
- [ ] **Fast lfos at 7–8 Hz** (Glitch · Stutter Code, System Crash) behave as on the Forge's proven packs.
- [ ] **Handle → lfo speed** (Android · Override, Raver · 6AM, Lost Frequency · Between Stations) speeds the lfo up.
- [ ] **8-block chains** produced by the editor or a mashup load. The library stops at 8; the published packs go up to 7.
- [ ] **Signature sound playmodes**: start/stop loops cleanly with no click for the looping sounds (Oracle, Angel, Dreamer, Coven, Seer, Hollow, Raver, Archivist, Lost Frequency).
- [ ] **Storage**: the largest sound set (Dreamer, ~626 kB) with its config fits, and the mic reports no space problem.

## Hardware demos

To add a real "how it sounds on the mic" demo, record the mic's line out while performing a character. Name it `characters/sounds/hardware-demos/<id>-<preset>.mp3` and list it in `HARDWARE_DEMOS` in `sounds/generate.py`, which writes `data/sounds.js`. Only files recorded this way may be labelled as the mic's sound.

General installation testing steps: [`assistant/HARDWARE-TESTING.md`](../assistant/HARDWARE-TESTING.md).
