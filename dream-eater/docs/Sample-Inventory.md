# Sample Inventory

Every sound in this collection was approved by Nola Drift before it was installed. All eight samples are **synthesized from scratch** with `tools/generate_samples.py` (deterministic, fixed seed), so nothing is sampled from anyone else's recordings.

Format for all eight: WAV, mono, 16-bit PCM, 22.05 kHz, peak −3 to −4 dBFS, TPDF dither, no DC offset. Loops are crossfaded so they repeat without a click.

## PACK 01 · LUCID DREAMS

| White | Sample | How it's made | Playmode | Length | Status |
|---|---|---|---|---|---|
| 1 | **Dream Pad** | Fmaj9 chord of detuned soft saws under a slowly breathing lowpass, in a small hall | startstop (seamless loop) | 7.0 s | ✅ APPROVED |
| 2 | **Music Box Fragment** | Six music-box tines (fundamental, octave and a high inharmonic partial) in a soft room | oneshot | 3.0 s | ✅ APPROVED |
| 3 | **Sleep Breath** | Formant-shaped noise: a soft inhale, then a longer, lower exhale | oneshot | 2.95 s | ✅ APPROVED |
| 4 | **Shimmer Swell** | Glassy sine choir on A (A3 up to A6) with slow vibrato and air, swelling in | hold | 7.0 s | ✅ APPROVED |

## PACK 02 · THE DREAM IS WATCHING

| White | Sample | How it's made | Playmode | Length | Status |
|---|---|---|---|---|---|
| 1 | **Distant Lullaby** | Original lullaby melody on a soft hummed tone, band-limited like an old speaker, with slow wow | startstop (seamless loop) | 8.0 s | ✅ APPROVED |
| 2 | **Melting Clock** | Tick-tock that slows and sinks in pitch, then catches itself; its reverb tail wraps into the loop | startstop (loop) | 3.0 s | ✅ APPROVED |
| 3 | **Reversed Whisper** | Synthetic whispered "sleep" with a long reverb, played backwards | oneshot | 1.49 s | ✅ APPROVED |
| 4 | **Wakeless Drone** | D1/A1 sub with slowly beating detuned saws under a moving dark filter | hold | 7.0 s | ✅ APPROVED |

## Changing a sample

1. Make or record the new sound. To tweak a synthesized one, edit its function in `tools/generate_samples.py` and run it: the candidates are written to `candidates/` (not committed) for auditioning.
2. Nola Drift listens and approves.
3. Install the four approved files for that pack and check them:
   ```
   python3 tools/install_samples.py Lucid-Dreams 1.wav 2.wav 3.wav 4.wav
   python3 tools/validate.py
   ```
   Playmodes come from `PLAN` in `tools/install_samples.py`; change it there if a slot's playmode changes.
4. Keep each pack under about 1 MB in total (config + 4 WAVs). That's roughly 22 seconds of mono 16-bit audio at 22.05 kHz.
