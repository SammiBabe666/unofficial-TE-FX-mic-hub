# Vocal Character Library · signature sounds

Every character has one **signature sound**, a real-world sound that belongs to its world. None of them is a recording and none uses a voice: all twenty are **synthesised in code** by [`sounds/generate.py`](sounds/generate.py) from small physical and spectral models (struck partials, resonators, stick-slip impulses, filtered noise, FM). The script uses fixed seeds, so running it again rebuilds identical files.

They are generated sounds, not field recordings, and **not recordings of the EP-2350**. The page labels them that way.

## Files

| folder | holds |
|---|---|
| `sounds/preview/<id>.mp3` | the generated sound at 44.1 kHz, for the player on each character's page |
| `sounds/mic-ready/<id>/1.wav`–`4.wav` | a mic-ready set: 16-bit mono 22.05 kHz. 1 = the sound, 2 = a short hit from its start, 3 = the sound reversed (a swell: the mic can't reverse audio), 4 = an octave down at half speed |
| `sounds/hardware-demos/` | empty. Only a recording of the mic's own output may go here and be called a hardware demo |
| `sounds/generated.json` and `data/sounds.js` | durations, sizes and playmodes, written by the script. The page reads `data/sounds.js` |

Each mic-ready set is 270–630 kB, so it fits the mic's ~1 MB together with a character's config.json. The page and the tests check every set with the Forge's WAV parser and storage check before offering it.

| character | signature sound | playmode of 1.wav |
|---|---|---|
| The Oracle | a singing bowl, struck once | start/stop |
| The Ghost | a slowly creaking door | one-shot |
| The Angel | a wet finger on a glass rim | start/stop |
| The Dreamer | rain on a window (loops) | start/stop |
| The Machine | a struck metal pipe | one-shot |
| The Android | a small servo motor | one-shot |
| The Glitch | a CD skipping on a synth phrase | one-shot |
| The Broadcast | an AM radio tuned through a station | one-shot |
| The Coven | a crackling fire (loops) | start/stop |
| The Vessel | a gong | one-shot |
| The Seer | a pendulum clock (loops) | start/stop |
| The Hollow | water dripping in a stone space (loops) | start/stop |
| The Raver | a shaker in sixteenths at 128 bpm (loops) | start/stop |
| The Warehouse | a roller shutter coming down | one-shot |
| The Diva | an electric-piano chord | one-shot |
| The MC | a vinyl scratch on a brass stab | one-shot |
| The Numbers Station | a shortwave whistle, static and an interval chime | one-shot |
| The Operator | a rotary phone dialling a 5 | one-shot |
| The Archivist | a record's run-out groove (loops) | start/stop |
| The Lost Frequency | FM static between stations (loops) | start/stop |

2.wav and 3.wav are one-shot, 4.wav is hold.

## Still needs a real mic

How each sound behaves through a character's effects on the EP-2350 hasn't been heard. Every preset puts SAMPLE first, so the effects process these sounds. Recording the mic's output for a few characters would give real hardware demos. See [HARDWARE-TESTING.md](HARDWARE-TESTING.md).
