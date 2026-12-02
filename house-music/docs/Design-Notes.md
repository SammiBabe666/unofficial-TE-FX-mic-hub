# Design Notes — EP-2350 HOUSE MUSIC collection

- **HOUSE OF MOTION** — *Feel the groove.* The dance floor. Warmth, rhythm, disco, movement.
- **AFTERHOURS TRANSMISSION** — *Lose the clock.* The underground. Darkness, hypnosis, deep textures, late-night energy.

Per-preset detail is in [FX-Reference.md](FX-Reference.md). This file covers the hardware
research, the design translation, and the pack-level material.

---

## 1. Hardware research

Source: teenage.engineering/guides/ep-2350.

| Area | What the EP-2350 actually offers | Consequence |
|---|---|---|
| Effect selection | **Orange** button: built-in *no effect* + 4 preset slots (`pos` 0–3). **White**: pick one of 4 samples. **Grey**: play it. | 4 presets per pack. Clean is the hardware bypass, so it's always untouched. |
| Effects | DIST, LOWPASS, HIGHPASS, DELAY, REVERB, EQUALISER, HARMONY, SAMPLE, SPRING, RING, SSB. DELAY, REVERB, HARMONY, SSB once per chain. Processed in list order. | Every chain uses only these, in a deliberate order. |
| Handle | One parameter: base + depth × position (0–100%), or the LFO's speed. | One expressive move per preset. |
| Shake | One parameter, temporary offset. | A different gesture for every preset. |
| LFO | One: sine, square, sawtooth or random. No documented speed range or polarity. | Treated as bipolar and cycles-per-second; every value checked for the worst case. |
| Samples | 1–4.wav, about 1 MB in total, one-shot / hold / start-stop. | 4 original synthesized samples per pack, 430–520 KB on disk. |
| Output | Line level, "not hi-fi", no limiter. | Saturation and EQ boosts are capped. |

### Design translation

The original brief described orange and green performance banks with eight effects
per pack. The EP-2350 has one effect button with four slots, so each pack was cut to its
strongest four presets, and the clean position is the hardware's own bypass:

| Pack | Kept (the release) | Left out |
|---|---|---|
| HOUSE OF MOTION | CLUB PUMP · DISCO FEVER · VOCAL CHOPPER · HANDS UP | Strobe Machine, Velvet Filter, Warehouse Echo, Golden Hour |
| AFTERHOURS TRANSMISSION | SUB PRESSURE · ACID CIRCUIT · MIDNIGHT DUB · BLACKOUT | Ghost Vocal, Rave Collapse, Concrete Room, Hypnotic Loop |

The left-out designs are in the repo history (commit `8db1d7c`) if they're ever wanted as
a second volume.

### Achievable vs. approximated

| Wanted | EP-2350 reality | What the pack does |
|---|---|---|
| Sidechain pump (CLUB PUMP) | No compressor or sidechain | Sawtooth LFO on a DELAY used only as a volume stage (wet 0). Free-running at ~124 BPM. |
| Gated chops (VOCAL CHOPPER) | No gate | Square LFO on the DELAY dry level at 8th notes; the delay's own short echo fills the gaps. |
| Resonant acid filter (ACID CIRCUIT) | LOWPASS has only `cutoff` | Narrow, high-gain EQUALISER peak = resonance. Handle sweeps it; a sawtooth LFO pulses a LOWPASS after the drive. |
| Handle on pump depth | Only LFO `speed` is a documented handle target | Handle opens a filter instead — the classic filtered-pump move. |
| Handle on two things (feedback *and* darkness) | One handle target | Feedback on the handle; darkness fixed and LFO-drifted (MIDNIGHT DUB). |
| Tempo sync | None | LFO speeds and delay times set from 124 BPM: quarter 0.484 s, dotted 8th 0.363 s, 16th 0.121 s. |
| Parallel dry/wet routing | `BUS` isn't documented | Not used. All chains are serial; dry levels stay at 1.0 where the source should stay present. |

### Safety margins

- Worst case is assumed for every modulation: LFO bipolar (base ± depth), and handle +
  shake + LFO summed where they touch the same parameter. Nothing can leave its range.
- Delay feedback never exceeds 0.85 even mid-shake (highest: BLACKOUT shake, 0.80).
- DIST: amount 3–12 at rest, mix ≤ 0.45; the only big jump is ACID CIRCUIT's shake (to 30).
- CLUB PUMP's volume stage rests at 0.7, so it's slightly quieter than clean.

---

## 2. Pack summaries

### HOUSE OF MOTION — *Feel the groove.*
*House Music / Classic House / Disco House / Funky House*

| Pos | Preset | Role | Handle | Shake | LFO |
|---|---|---|---|---|---|
| 0 | CLEAN | Hardware bypass | — | — | — |
| 1 | CLUB PUMP | Quarter-note pump | Filter: muffled → bright | Kick thump (low boost) | Sawtooth pump on volume |
| 2 | DISCO FEVER | Warm moving disco tone | Filter-house sweep | Wah accent | Swimming presence peak |
| 3 | VOCAL CHOPPER | 8th-note chops | Soft → hard chop | Stutter fill | Square chop on volume |
| 4 | HANDS UP | Big echo + hall | Reverb flood | Echo throw | Slow stereo drift |

Samples: groove loop (start/stop), disco stab, dancefloor riser (hold), clap roll.

### AFTERHOURS TRANSMISSION — *Lose the clock.*
*House Music / Deep House / Tech House / Underground*

| Pos | Preset | Role | Handle | Shake | LFO |
|---|---|---|---|---|---|
| 0 | CLEAN | Hardware bypass | — | — | — |
| 1 | SUB PRESSURE | Low-end weight | Saturation | Sub swell | — |
| 2 | ACID CIRCUIT | Resonant squelch | Resonance sweep | Distortion snarl | 8th-note filter pulse |
| 3 | MIDNIGHT DUB | Dark dub echo | Feedback | Dub throw | Drifting echo tone |
| 4 | BLACKOUT | Massive dark wash | Reverb flood | Feedback surge | Random flicker |

Samples: warehouse loop (start/stop), metal hit, sub drop, blackout drone (hold).

---

## 3. The two packs compared

| | HOUSE OF MOTION | AFTERHOURS TRANSMISSION |
|---|---|---|
| Mood | Daylight, joy, sweat | 3 AM, hypnosis, pressure |
| Filters | Opening, bright, presence peaks | Dark, low-passed tails, a screaming resonance |
| Saturation | Warm and light (DIST 4) | Heavy and controlled (DIST 3–12, snarl to 30) |
| Space | Bright hall, quarter-note throws | Dub echoes, a black wash |
| Movement | Groove-locked pump, chop and wah | Pulsing, drifting, flickering |
| Handle feel | "Open up": brighter, bigger | "Go deeper": heavier, darker, longer |
| Shake feel | Celebratory accents | Violent or immersive events |

Shared: the same clean bypass, the same ~124 BPM tuning, sample-first chains, one handle /
one shake / one job per preset. A set can start in HOUSE OF MOTION and descend into
AFTERHOURS TRANSMISSION.

---

## 4. Recommended effect order

Each pack's slots already run from groove to drama, with the biggest effect one click
before clean so you can slam back to dry on the drop:

- HOUSE OF MOTION: PUMP → FEVER → CHOPPER → HANDS UP
- AFTERHOURS TRANSMISSION: PRESSURE → ACID → DUB → BLACKOUT

Across a set: HOUSE OF MOTION for the warm-up and peak time, AFTERHOURS TRANSMISSION for
the turn into the deep end. Swapping packs means copying files and a restart, so do it
between sets.

---

## 5. Live demonstration plan (≈8 minutes)

Run the mic into a mixer or KO II, not headphones. Set the volume knob with the loudest
preset's handle fully pushed.

**HOUSE OF MOTION (4 min)**
1. Groove loop (white 1, grey). Clean for 4 bars.
2. CLUB PUMP on a held sung note: handle low, push in over 8 bars, shake on the one.
3. DISCO FEVER over the loop with the disco stab: a 16-bar filter sweep.
4. VOCAL CHOPPER on a sustained vocal: push for harder chops, shake for a stutter fill.
5. HANDS UP: shout a word, shake to throw it, push into the hall; click to clean.

**AFTERHOURS TRANSMISSION (4 min)**
1. Warehouse loop + SUB PRESSURE; push on the drop.
2. ACID CIRCUIT: hum one note and ride the handle like a cutoff knob; shake to snarl.
3. MIDNIGHT DUB on metal hits (white 2): dub throws with shake, handle for long trails.
4. BLACKOUT over the drone (white 4, hold): push to total wash, release into silence.

---

## 6. Quality-control checklist

**Static (done for this release — `python3 tools/validate.py`)**
- [x] Both configs are strict JSON with exactly 4 presets at pos 0–3.
- [x] Only documented effects and parameter names; every value in range.
- [x] DELAY / REVERB / HARMONY / SSB at most once per chain.
- [x] SAMPLE at row 0 of every chain; trigger row 0.
- [x] Handle, shake and LFO rows and parameters exist; worst-case reach stays in range.
- [x] Delay feedback ≤ 0.85 in the worst case.
- [x] No duplicate chains.
- [x] Samples named 1–4.wav, valid WAV, valid play modes; disk payload within ≈1 MB.
- [x] Clean bypass untouched (it's hardware; configs only define pos 0–3).

**On hardware (still to do)**
- [ ] Each pack loads after eject; all four presets and clean cycle; samples play in their modes.
- [ ] Handle at 0 / 50 / 100% matches FX-Reference.md; 100% isn't harsh or clipping.
- [ ] Each shake does its own thing and settles back.
- [ ] Tested on: drum loop, four-on-the-floor kick, hats and claps, bassline, synth stab, sampled vocal, spoken word, ambient texture.
- [ ] CLUB PUMP ramps "duck then swell" (if backwards, set `phase` 0.5); VOCAL CHOPPER chops deep enough (if the LFO is unipolar, lower its dry-level base).
- [ ] ACID CIRCUIT doesn't howl at normal speaker distance.
- [ ] Identity: HOUSE OF MOTION warm, vibrant, funky, danceable; AFTERHOURS TRANSMISSION dark, hypnotic, industrial, underground.
