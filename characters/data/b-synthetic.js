/* VOCAL CHARACTER LIBRARY · B · The Synthetic Collection */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  const { S, HP, LP, EQ, DI, HA, RI, SS, DL, RV, M, LFO, TO_LFO, P } = V.B;

  V.addCharacters('synthetic', [
    {
      id: 'machine', name: 'The Machine', difficulty: 'intermediate',
      tagline: 'Flesh in, steel out.',
      description: 'Metallic, mechanical and aggressive: a voice stamped, riveted and run through the line.',
      extended: 'The Machine uses ring modulation as its spine. At low frequencies it chops your voice into a mechanical pulse; higher up it turns metallic and clanging. Drive adds the grind, an octave-down shadow adds hydraulic weight, and Meltdown throws in a frequency shifter and fast feedback for a factory tearing itself apart. Loud presets: start with the output gain low.',
      traits: ['metallic', 'mechanical', 'aggressive'], genres: ['industrial', 'EBM', 'techno', 'metal'],
      art: { glyph: 'gear', hue: 190, seed: 13 },
      presets: [
        P('SERVO', 'controlled and subtle', 'A low ring-mod hum stepping under your voice, mid push and a soft top. Handle brings the metal forward. Shake pushes the mids.',
          [S(), HP(0.1), RI(110.0, 0.25), EQ(0.6, 0.5, 0.3), LP(0.8)],
          M(2, 'mix', 0.45), M(3, 'GAIN', 0.4), LFO(2, 'frequency', 30.0, 'square', 2.0)),
        P('ASSEMBLY LINE', 'rhythmic and mechanical', 'Drive into a stamping ring mod and a short slap echo. Handle cranks the drive. Shake runs the line faster.',
          [S(), HP(0.12), DI(10.0, 0.6, 0.15, 0.45), RI(220.0, 0.35), DL(0.25, 0.26, 0.2, 0.15, 0.5, 0.3)],
          M(2, 'amount', 22.0), M(4, 'echo', 0.39), LFO(3, 'mix', 0.25, 'square', 3.0)),
        P('HYDRAULIC', 'heavy and pressurised', 'An octave-down shadow, heavy drive and a slow ring-mod pump behind a closed filter. Handle opens the valve. Shake adds pressure.',
          [S(), HP(0.05), HA(0.7, 0.5), DI(16.0, 0.45, 0.08, 0.55), RI(55.0, 0.35), LP(0.6)],
          M(5, 'cutoff', 0.35), M(3, 'amount', 20.0), LFO(4, 'frequency', 25.0, 'sawtooth', 1.5)),
        P('MELTDOWN', 'extreme and violent', 'Heavy drive, a jumping ring mod, a frequency shift and fast feedback. Handle drags the shift down. Shake pushes the feedback to the edge.',
          [S(), HP(0.15), DI(28.0, 0.55, 0.2, 0.75), RI(440.0, 0.45), SS(-60.0), DL(0.12, 0.53, 0.35, 0.15, 0.55, 0.35)],
          M(4, 'frequency', -200.0), M(5, 'echo', 0.11), LFO(3, 'frequency', 300.0, 'random', 6.0))
      ],
      performance: {
        approach: 'Close, 3–5 cm, slightly off-axis to tame plosives: the drive exaggerates every pop.',
        delivery: 'Monotone and percussive. Clipped consonants, flat pitch, words as hits. Shouting through Meltdown is less effective than a firm, controlled voice.',
        handle: 'In Assembly Line the handle is a throttle: push on the stressed syllables only.',
        shake: 'Shake in Meltdown pushes the echo feedback towards 0.85: short bursts, then let it settle.',
        switching: 'Servo for verses, Assembly Line for rhythmic sections, Hydraulic for breakdowns, Meltdown for one peak.',
        transitions: 'Drop to Servo after Meltdown with the handle out; the contrast sells the explosion.',
        scenarios: ['EBM chant over a 4/4 kick', 'Industrial noise set with a drum machine', 'Robot narration in a theatre piece'],
        exercises: [{ t: 'Stamp the beat', d: 'In Assembly Line, speak one syllable per beat for a minute. Notice how the square lfo lines up (or doesn’t) with your tempo.' }, { t: 'Throttle control', d: 'Hold one note in Hydraulic and open the handle in four equal steps.' }],
        beginner: 'Use Servo and Assembly Line. Keep the output gain low and only push the handle on a few words.',
        advanced: 'Ride Meltdown’s handle continuously while speaking so the frequency shift follows the phrasing, and use shake as a release at the end of a bar.',
        anyGenre: 'Servo works on rock and metal backing vocals for a mechanical edge; Assembly Line is a great hip-hop ad-lib throw.'
      },
      samples: [
        { title: 'Metal pipe strike', desc: 'A steel pipe or scaffold pole hit once.', how: 'Hit it with a hammer wrapped in cloth, record 50 cm away, let it ring.', mode: 'oneshot', len: '2 s' },
        { title: 'Power-tool burst', desc: 'A short drill or electric screwdriver rev.', how: 'One second of rev and release. Mind your ears.', mode: 'oneshot', len: '1 s' },
        { title: 'Printer / conveyor loop', desc: 'A steady mechanical rhythm: printer, sewing machine, washing machine.', how: 'Record 6–8 s of the steadiest part so it loops.', mode: 'startstop', len: '6–8 s' },
        { title: 'Pneumatic hiss', desc: 'A bike pump or compressed-air release.', how: 'Close, one long hiss.', mode: 'hold', len: '2 s' }
      ],
      notes: ['RING below ~60 Hz is a pulse (amplitude wobble); above a few hundred Hz it turns metallic. The Machine uses both.', 'Meltdown is loud. Its drive amount (28) is well inside the 0–40 range, but turn the mic’s output down before you try it.'],
      evolve: {
        transformation: { desc: 'The line speeds up: more drive, stronger metal, and the pulses lock into a pounding rhythm.', perf: 'Stay on the beat. The Machine is less forgiving of loose timing now.', set: { movement: 'pulsing', aggression: 45 } },
        transcendence: { desc: 'A factory with no off switch: everything metallic, everything distorted, the voice a component.', perf: 'Short words, firm delivery, gain down. Let the shake be the alarm.', set: { texture: 'metallic', aggression: 70, movement: 'glitchy' } }
      },
      academy: ['vocal-fx-distortion', 'vocal-character-texture', 'avoiding-excessive-processing']
    },
    {
      id: 'android', name: 'The Android', difficulty: 'intermediate',
      tagline: 'Perfectly calm. Almost human.',
      description: 'Controlled, synthetic and futuristic: clean lines, precise harmony, nothing out of place.',
      extended: 'Where the Machine is brute force, the Android is precision. A small frequency shift makes your voice subtly inhuman, a fifth-up harmony and a ring-mod tone make it a synth, and a short metallic comb turns it into a choir of copies. Override is the system taking control: a handle that speeds up its own modulator and a shake that throws the frequency shift far out.',
      traits: ['controlled', 'synthetic', 'futuristic'], genres: ['synthpop', 'electro', 'hyperpop', 'future pop'],
      art: { glyph: 'visor', hue: 200, seed: 17 },
      presets: [
        P('UNIT', 'clean and controlled', 'A small frequency shift makes your voice just slightly inhuman. Handle shifts it further. Shake lifts the presence.',
          [S(), HP(0.1), SS(18.0), EQ(0.7, 0.5, 0.25), LP(0.85)],
          M(2, 'frequency', 32.0), M(3, 'GAIN', 0.3), LFO(4, 'cutoff', 0.05, 'sine', 0.5)),
        P('CALIBRATED', 'precise and harmonised', 'A fifth-up harmony, a ring-mod tone and a short stereo echo. Handle brings in the synth tone. Shake jumps the harmony to an octave.',
          [S(), HP(0.12), HA(0.8, 1.5), RI(330.0, 0.2), DL(0.18, 0.25, 0.18, 0.55, 0.7, 0.4)],
          M(3, 'mix', 0.4), M(2, 'pitch', 0.5), LFO(4, 'lowpass-cutoff', 0.1, 'square', 2.0)),
        P('SYNTH CHOIR', 'layered and artificial', 'A fourth below, a shifting metallic comb and a room. Handle lets the copies take over. Shake opens the room.',
          [S(), HP(0.1), HA(0.6, 0.75), SS(8.0), DL(0.016, 0.55, 0.3, 0.25, 0.75, 0.35), RV(0.9, 0.35, 0.7, 0.3)],
          M(2, 'dry-level', -0.5), M(5, 'wet-level', 0.4), LFO(3, 'frequency', 6.0, 'sine', 0.4)),
        P('OVERRIDE', 'extreme and futuristic', 'Frequency shift, a square-stepping ring tone, drive and fast echoes. Handle speeds the stepping. Shake throws the shift far out.',
          [S(), HP(0.15), SS(120.0), RI(880.0, 0.35), DI(8.0, 0.7, 0.25, 0.35), DL(0.09, 0.6, 0.35, 0.2, 0.65, 0.4)],
          TO_LFO(6.0), M(2, 'frequency', 300.0), LFO(3, 'frequency', 400.0, 'square', 4.0))
      ],
      performance: {
        approach: 'Steady 8–12 cm, straight on. Consistency is the character: every word at the same distance.',
        delivery: 'Even, emotionless and exact. Sing on pitch; speak on one note. Pronounce consonants crisply.',
        handle: 'In Calibrated the handle fades the ring-mod tone in: use it as a synth swell on sustained notes.',
        shake: 'In Calibrated a shake jumps the harmony from a fifth to an octave; in Override it throws the frequency shift to 420 Hz. Use either as a glitch accent.',
        switching: 'Unit for spoken lines, Calibrated for melodic hooks, Synth Choir for choruses, Override for a break.',
        transitions: 'Switch on rests. The Android shouldn’t carry tails between presets.',
        scenarios: ['Synthpop verse sung deadpan', 'Hyperpop hook with stacked artificial harmony', 'A sci-fi narration for film or games'],
        exercises: [{ t: 'Monotone mantra', d: 'Speak a sentence on one pitch in Unit, then sing it on one pitch in Calibrated. Compare.' }, { t: 'Override pulse', d: 'In Override, push the handle slowly while holding a vowel and listen to the stepping speed up.' }],
        beginner: 'Unit is clean and safe on any vocal. Add Calibrated once you are singing in tune.',
        advanced: 'In Override, play the handle as an lfo-speed controller in time with the track, from slow steps to a blur.',
        anyGenre: 'Unit gives pop and R&B vocals a subtle futuristic sheen; Synth Choir thickens a chorus in any style.'
      },
      samples: [
        { title: 'Startup chime', desc: 'A computer, console or phone startup tone.', how: 'Record it from the speaker at 20 cm, or play a simple two-note synth chime.', mode: 'oneshot', len: '2 s' },
        { title: 'Servo whirr', desc: 'A small motor moving: camera zoom, toy robot, electric toothbrush.', how: 'Close and short; record a few and pick the cleanest.', mode: 'oneshot', len: '1 s' },
        { title: 'Keyboard typing loop', desc: 'Even, steady typing on a mechanical keyboard.', how: 'Type at a constant tempo for 6 s so it loops.', mode: 'startstop', len: '6 s' },
        { title: 'Sine blip sequence', desc: 'Three clean synth blips rising.', how: 'Any synth with a sine wave, short envelope, no effects.', mode: 'hold', len: '1–2 s' }
      ],
      notes: ['Override’s handle targets the lfo speed (handle → lfo, guide 7.9). It needs the lfo in the same preset, which Override has.', 'Synth Choir’s HARMONY pitch 0.75 is a perfect fourth below.'],
      evolve: {
        transformation: { desc: 'The Android starts improvising: tighter pulses, more metal, a harmony that won’t stay put.', perf: 'Keep your delivery perfectly still and let the instability come from the machine.', set: { movement: 'pulsing', texture: 'metallic' } },
        transcendence: { desc: 'Fully synthetic: shifted further, ringing brighter, a voice that has never needed lungs.', perf: 'Single words, held long. The handle is now a dial on the future.', set: { texture: 'metallic', movement: 'glitchy', experimental: 100 } }
      },
      academy: ['vocal-fx-pitch-modulation', 'vocal-character-texture', 'lfo-behaviour']
    },
    {
      id: 'glitch', name: 'The Glitch', difficulty: 'advanced',
      tagline: 'Every word arrives in pieces.',
      description: 'Fractured, unstable and unpredictable: skipping, stuttering and corrupting in real time.',
      extended: 'The mic has no stutter or bit-crush block, so the Glitch builds them from real parts: fast square and random lfos on filters and echo levels, very short delays at high feedback, and drive with a bright ring mod for digital grit. It is rated advanced because the randomness fights back: you have to perform with it, not against it.',
      traits: ['fractured', 'unstable', 'unpredictable'], genres: ['glitch', 'IDM', 'hyperpop', 'experimental'],
      art: { glyph: 'shard', hue: 176, seed: 19 },
      presets: [
        P('SKIP', 'subtle and twitching', 'A filter that skips on and off and a tiny slap echo. Handle brings the slap forward. Shake makes it repeat.',
          [S(), HP(0.08), LP(0.85), DL(0.07, 0.18, 0.25, 0.15, 0.7, 0.2)],
          M(3, 'wet-level', 0.5), M(3, 'echo', 0.46), LFO(2, 'cutoff', 0.12, 'square', 6.0)),
        P('STUTTER CODE', 'rhythmic and stuttering', 'A gated, fast-repeating echo. Handle makes the repeats hang on. Shake stretches the repeat time.',
          [S(), HP(0.1), DL(0.11, 0.45, 0.45, 0.15, 0.75, 0.25, 0.8), LP(0.8)],
          M(2, 'echo', 0.19), M(2, 'time', 0.6), LFO(2, 'dry-level', 0.2, 'square', 7.0)),
        P('BAD SECTOR', 'corrupted and gritty', 'Drive, a bright digital ring tone and a comb whose length jumps at random. Handle corrupts further. Shake overloads.',
          [S(), HP(0.12), DI(14.0, 0.4, 0.2, 0.5), RI(2400.0, 0.2), DL(0.045, 0.55, 0.35, 0.25, 0.6, 0.3)],
          M(3, 'mix', 0.5), M(2, 'amount', 24.0), LFO(4, 'time', 0.035, 'random', 7.5)),
        P('SYSTEM CRASH', 'extreme and broken', 'Shifted, overdriven and ringing into a screaming comb, through a filter that randomly cuts out. Handle drags the shift. Shake crashes the ring mod in.',
          [S(), HP(0.15), SS(-35.0), DI(22.0, 0.6, 0.25, 0.65), RI(3200.0, 0.3), DL(0.03, 0.65, 0.4, 0.15, 0.7, 0.4), LP(0.75)],
          M(2, 'frequency', -160.0), M(4, 'mix', 0.6), LFO(6, 'cutoff', 0.25, 'random', 8.0))
      ],
      performance: {
        approach: 'Close and steady, 5 cm. The lfos already move: your hand shouldn’t.',
        delivery: 'Short syllables and sudden stops. Repeating a word ("I-I-I") with the stutter makes it sound programmed. Silence is part of the rhythm.',
        handle: 'Use the handle in short stabs rather than sweeps: in, out, in. Glitches are events.',
        shake: 'Shake in Stutter Code stretches the repeat time from 0.11 to 0.71 s: a stutter suddenly becomes an echo.',
        switching: 'Skip and Stutter Code most of the time; Bad Sector for one section; System Crash only at the very end.',
        transitions: 'Cut instead of crossfading: stop singing, switch, start again. Glitch transitions should be abrupt.',
        scenarios: ['IDM live set over a drum machine', 'Hyperpop hook with chopped syllables', 'Experimental improvisation'],
        exercises: [{ t: 'Counter-rhythm', d: 'In Stutter Code, speak quarter notes at a slow tempo and listen to how the 7 Hz gate cuts across them.' }, { t: 'Corrupt one word', d: 'Read a paragraph in Skip and push the handle on only one word per sentence.' }],
        beginner: 'Start with Skip and keep the handle still: hear what the lfo alone does.',
        advanced: 'Combine Stutter Code’s shake and handle: hold the repeat with the handle, then shake to stretch it mid-phrase.',
        anyGenre: 'Skip is a subtle modern touch on pop ad-libs; Stutter Code gives trap and drill vocals a chopped hook.'
      },
      samples: [
        { title: 'CD skip', desc: 'A scratched CD or a skipping disc player looping a fragment.', how: 'Record the skip directly from the speaker; keep 2–3 loops.', mode: 'startstop', len: '2–3 s' },
        { title: 'Hard drive clicks', desc: 'Clicks, seeks and spin-up of an old hard drive.', how: 'Hold the recorder against the case (gently).', mode: 'oneshot', len: '1–2 s' },
        { title: 'Dial-up handshake', desc: 'A modem-style screech, or any digital data noise.', how: 'Record from a speaker or synthesise it; keep it short.', mode: 'hold', len: '2 s' },
        { title: 'Circuit-bent toy', desc: 'A battery toy with a glitching sound chip.', how: 'Record bursts close; pick the strangest second.', mode: 'oneshot', len: '1 s' }
      ],
      notes: ['There is no stutter or bit-crush block on the EP-2350. Stutter Code is a square lfo on DELAY dry-level at 7 Hz; Bad Sector’s digital grit is drive plus a 2400 Hz ring mod.', 'lfo speed is capped at 8 Hz by the hub (the guide gives no range; 8 is the fastest proven on hardware in the Nola Drift packs).'],
      evolve: {
        transformation: { desc: 'More errors per second: the gates tighten, the repeats overlap and the filter forgets where it was.', perf: 'Simplify what you sing. The Glitch is adding enough.', set: { movement: 'glitchy', rhythm: -50 } },
        transcendence: { desc: 'The file is unrecoverable: frequency-shifted, crushed and ringing, held together by its own feedback.', perf: 'Speak, don’t sing. Make each word a separate event.', set: { movement: 'glitchy', texture: 'distorted', experimental: 100 } }
      },
      academy: ['vocal-fx-lofi-experimental', 'lfo-behaviour', 'ex-the-unexpected-shake']
    },
    {
      id: 'broadcast', name: 'The Broadcast', difficulty: 'beginner',
      tagline: 'This is not a test.',
      description: 'Distorted, transmitted and electronic: a voice pushed through a speaker it was never meant for.',
      extended: 'The Broadcast band-limits your voice the way a loudspeaker, radio or PA does, then adds drive, mains hum and interference. It is the easiest way to make a line jump out of a mix. It runs from a clean on-air announcer to a station losing power, with a spring reverb for the empty studio at the end.',
      traits: ['distorted', 'transmitted', 'electronic'], genres: ['industrial', 'post-punk', 'electronic', 'hip-hop'],
      art: { glyph: 'antenna', hue: 214, seed: 23 },
      presets: [
        P('ON AIR', 'clear and present', 'A focused announcer voice: thin, mid-forward and lightly driven. Handle closes the band like a small speaker. Shake adds grit.',
          [S(), HP(0.28), EQ(0.55, 0.45, 0.35), DI(4.0, 0.6, 0.3, 0.25), LP(0.6)],
          M(4, 'cutoff', -0.3), M(3, 'mix', 0.4), LFO(2, 'CUTOFF', 0.04, 'sine', 0.7)),
        P('SIGNAL BLEED', 'gritty and humming', 'Driven, a faint 50 Hz hum and a tight echo. Handle pushes the drive. Shake feeds the echo.',
          [S(), HP(0.32), DI(9.0, 0.5, 0.35, 0.5), RI(50.0, 0.15), LP(0.5), DL(0.24, 0.3, 0.22, 0.15, 0.4, 0.35)],
          M(2, 'amount', 18.0), M(5, 'echo', 0.34), LFO(3, 'mix', 0.1, 'sine', 1.0)),
        P('INTERFERENCE', 'unstable and distorted', 'A shifted, heavily driven voice through a filter that crackles at random. Handle detunes the station. Shake overloads it.',
          [S(), HP(0.35), SS(22.0), DI(12.0, 0.45, 0.35, 0.55), LP(0.45)],
          M(2, 'frequency', 80.0), M(3, 'amount', 25.0), LFO(4, 'cutoff', 0.2, 'random', 6.5)),
        P('DEAD AIR', 'extreme and collapsing', 'A whining ring tone, crushed drive, dark echoes and a spring room: the station going down. Handle opens the filter. Shake floods the spring.',
          [S(), HP(0.4), RI(1000.0, 0.3), DI(26.0, 0.4, 0.4, 0.7), LP(0.4), DL(0.55, 0.55, 0.35, 0.1, 0.3, 0.4, 0.8), RV(0.9, 0.25, 0.5, 0.3, 0.8)],
          M(4, 'cutoff', 0.4), M(6, 'wet-level', 0.6), LFO(2, 'frequency', 600.0, 'random', 4.0))
      ],
      performance: {
        approach: 'Close, 3–5 cm. Band-limited voices need strong mids, and proximity gives you those.',
        delivery: 'Announce. Projected, clear consonants, a slightly formal cadence. A shout through On Air is the classic megaphone.',
        handle: 'In On Air the handle narrows the band: push it to sound like a smaller and smaller speaker.',
        shake: 'In Dead Air a shake floods the spring reverb: the empty studio rattling. Use it as a full stop.',
        switching: 'On Air for verses and hooks, Signal Bleed for the chorus, Interference for a breakdown, Dead Air to end a set.',
        transitions: 'Switch from On Air to Interference mid-phrase for a sudden loss of signal.',
        scenarios: ['Post-punk verse through a megaphone voice', 'Hip-hop hook that cuts through a busy beat', 'Spoken samples for an industrial track'],
        exercises: [{ t: 'Shrinking speaker', d: 'Read a headline in On Air, pushing the handle a little further on each word.' }, { t: 'Emergency bulletin', d: 'Improvise a 30-second bulletin moving through all four presets.' }],
        beginner: 'On Air is one of the easiest presets in the library. Try it on any spoken line.',
        advanced: 'Use Interference’s handle to "tune" the station in and out during a phrase, landing exactly in tune on the key word.',
        anyGenre: 'On Air works in rock, indie and funk as a megaphone vocal; Signal Bleed suits blues and garage rock.'
      },
      samples: [
        { title: 'Radio tuning sweep', desc: 'An AM/FM dial swept through static and stations.', how: 'Record the radio speaker close; one slow sweep.', mode: 'oneshot', len: '3 s' },
        { title: 'TV static bed', desc: 'White noise from an untuned TV or radio.', how: 'Record 6 s at a moderate level; it loops easily.', mode: 'startstop', len: '6 s' },
        { title: 'PA mic thump', desc: 'A microphone tapped on a PA or speaker: thump-thump.', how: 'Tap gently twice. Protect your speakers.', mode: 'oneshot', len: '1 s' },
        { title: 'Test tone', desc: 'A 1 kHz test tone or emergency-alert style beep.', how: 'Generate it in any audio editor, 1–2 s, then fade in and out.', mode: 'hold', len: '1–2 s' }
      ],
      notes: ['Signal Bleed’s RING at 50 Hz and low mix is a mains-hum colour, not a robot voice.', 'Dead Air uses 7 blocks, the longest chain in this family; it is within the 8-block limit the library keeps to.'],
      evolve: {
        transformation: { desc: 'The signal weakens: more interference, more drift, a carrier that won’t hold steady.', perf: 'Speak in fragments, as if you might be cut off at any moment.', set: { movement: 'glitchy', texture: 'broadcast' } },
        transcendence: { desc: 'The last transmission: crushed, ringing and swallowed by its own echo.', perf: 'Repeat one message, slower each time.', set: { texture: 'distorted', space: 'cavernous', aggression: 50 } }
      },
      academy: ['vocal-fx-radio', 'vocal-fx-distortion', 'managing-signal-levels']
    }
  ]);
})(typeof self !== 'undefined' ? self : this);
