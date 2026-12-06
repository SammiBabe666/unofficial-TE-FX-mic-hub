/* VOCAL CHARACTER LIBRARY · A · The Ethereal Collection
 * Four characters, four presets each. Rows count from 0 at SAMPLE. Every value is checked by
 * NDForge.validate in tests/characters.test.js and again in the browser before any download.
 */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  const { S, HP, LP, EQ, DI, HA, RI, SS, DL, RV, M, LFO, P } = V.B;

  V.addCharacters('ethereal', [
    {
      id: 'oracle', name: 'The Oracle', difficulty: 'beginner',
      tagline: 'She answers before the question is asked.',
      description: 'A voice made of breath and distance, speaking from somewhere just behind your shoulder.',
      extended: 'The Oracle is the most forgiving way into the library: air on top, a shadow an octave below, and rooms that open when you lean into them. She moves from a whisper you have to strain to hear, through prophecy and a brief, unstable possession, to an ascension that fills the room. Every slot keeps your words intelligible, so she works as well for spoken word as for song.',
      traits: ['mysterious', 'prophetic', 'atmospheric'], genres: ['ambient', 'witch house', 'dark pop'],
      art: { glyph: 'eye', hue: 268, seed: 3 },
      presets: [
        P('WHISPER', 'intimate and subtle', 'Close, airy and barely there: a bright air band and a small room. Handle lets the room breathe in. Shake lifts the air.',
          [S(), HP(0.12), EQ(0.8, 0.4, 0.25), RV(1.0, 0.18, 0.45, 0.25)],
          M(3, 'wet-level', 0.35), M(2, 'GAIN', 0.3), LFO(2, 'CUTOFF', 0.05, 'sine', 0.2)),
        P('PROPHECY', 'spacious and atmospheric', 'A shadow voice an octave below, long echoes and a deep hall. Handle opens the hall. Shake feeds the echoes.',
          [S(), HP(0.08), HA(0.85, 0.5), DL(0.48, 0.39, 0.28, 0.15, 0.45, 0.2), RV(0.9, 0.45, 0.88, 0.2)],
          M(4, 'wet-level', 0.4), M(3, 'echo', 0.26), LFO(3, 'lowpass-cutoff', 0.15, 'sine', 0.15)),
        P('POSSESSION', 'distorted and unstable', 'A frequency-shifted voice through drive and a twitching filter. Handle pulls the voice further out of tune. Shake throws the drive.',
          [S(), HP(0.1), SS(-14.0), DI(9.0, 0.5, 0.15, 0.45), LP(0.6), RV(0.95, 0.3, 0.6, 0.15)],
          M(2, 'frequency', -26.0), M(3, 'amount', 20.0), LFO(4, 'cutoff', 0.2, 'random', 5.0)),
        P('ASCENSION', 'dramatic and expansive', 'An octave-up voice over wide ping-pong echoes and the biggest room. Handle lets the octave overtake you. Shake floods the hall.',
          [S(), HP(0.1), HA(0.75, 2.0), DL(0.62, 0.55, 0.3, 0.25, 0.6, 0.3), RV(0.85, 0.55, 0.9, 0.3)],
          M(2, 'dry-level', -0.5), M(4, 'wet-level', 0.4), LFO(3, 'time', 0.03, 'sine', 0.12))
      ],
      performance: {
        approach: 'Hold the mic a hand’s width away for Whisper and Prophecy; come in to two fingers’ width for Possession, where proximity adds weight to the drive. Speak slightly across the grille rather than straight into it so breath noise stays soft.',
        delivery: 'Slow, low and certain. Leave gaps between phrases: the rooms and echoes fill them for you. In Whisper, actually whisper; in Ascension, sustain vowels so the octave voice has something to hold.',
        handle: 'Treat the handle like a door to another room. Ease it in on the last word of a line and let it fall back before the next one, so the prophecy blooms and then clears.',
        shake: 'One short, deliberate shake on a key word. In Possession it is a jolt, so save it for the line that should feel taken over.',
        switching: 'Move up the slots as the song builds: Whisper for the verse, Prophecy for the chorus, Possession for the bridge, Ascension for the last chorus. Change on a breath, never mid-word.',
        transitions: 'Before switching from Prophecy to Possession, hold the handle in so the hall is full; the tail masks the change.',
        scenarios: ['Spoken intro over an ambient pad', 'Witch house hook with the shadow voice doubling you', 'Poetry reading where one line in each stanza ascends'],
        exercises: [{ t: 'One line, four oracles', d: 'Say the same sentence on all four slots. Write down what each one makes the sentence mean.' }, { t: 'The door', d: 'In Prophecy, speak eight lines and open the handle only on the last word of each. Keep the timing steady.' }],
        beginner: 'Stay on Whisper and Prophecy. Use only the handle. Let the room do the work.',
        advanced: 'Ride the handle in Possession continuously so the shift drifts with the meaning of the line, and use Ascension’s dry-level handle to hand the melody over to the octave voice on held notes.',
        anyGenre: 'In folk or singer-songwriter sets, Whisper is a gentle doubling for intimate verses; in hip-hop, Prophecy makes a haunted hook under a dry verse.'
      },
      samples: [
        { title: 'Singing bowl', desc: 'One struck singing bowl (or a large wine glass rubbed with a wet finger) ringing out.', how: 'Strike once, record close, and let it decay completely before stopping.', mode: 'oneshot', len: '4–6 s' },
        { title: 'Wind chimes', desc: 'A slow, sparse wind-chime shimmer as an atmospheric bed.', how: 'Brush the chimes gently by hand for an even texture; record 6–8 s without handling noise.', mode: 'startstop', len: '6–8 s' },
        { title: 'Candle-flame hiss', desc: 'A match strike flaring into a soft burn.', how: 'Record 10 cm away in a silent room. Reverse it in an editor first if you want it to swell in: the mic doesn’t reverse audio.', mode: 'oneshot', len: '1–2 s' },
        { title: 'Tarot card shuffle', desc: 'Cards riffled and laid down: the sound of a reading starting.', how: 'One riffle and one card snap, close to the recorder.', mode: 'hold', len: '2 s' }
      ],
      notes: ['HARMONY is used once per preset (guide rule). Prophecy’s octave-down shadow and Ascension’s octave-up voice are both that one block.', 'Possession uses SSB, which shifts every frequency by the same number of hertz: it detunes inharmonically, which is the unsettling part.'],
      evolve: {
        transformation: { desc: 'The Oracle stops waiting to be asked. The air thickens, the echoes repeat longer and her filter starts to flicker of its own accord.', perf: 'Let the movement happen; use the handle less and listen more.', set: { movement: 'drifting', space: 'vast' } },
        transcendence: { desc: 'Pure presence: an endless room, shifted pitch, and a voice that is more weather than words.', perf: 'Sustain. Single words, long vowels, and let the shake decide when the vision breaks.', set: { space: 'cavernous', texture: 'ethereal', movement: 'drifting' } }
      },
      academy: ['vocal-character-texture', 'vocal-fx-reverb', 'expressive-handle']
    },
    {
      id: 'ghost', name: 'The Ghost', difficulty: 'beginner',
      tagline: 'Still here. Further away every time you look.',
      description: 'Hollow, spectral and distant: a voice heard through a wall, a corridor, a century.',
      extended: 'The Ghost is about absence. The low end is gone, the top is softened, and the room is always louder than you are. Push the handle and your direct voice withdraws, leaving only what echoes. The four presets go from faint, to a detuned apparition in a hollow tube, to a trembling poltergeist, to a voice behind a veil that is almost entirely room.',
      traits: ['distant', 'spectral', 'hollow'], genres: ['ambient', 'industrial', 'experimental'],
      art: { glyph: 'veil', hue: 222, seed: 7 },
      presets: [
        P('FAINT', 'intimate and subtle', 'Thin, softened and set back in a quiet room. Handle withdraws your direct voice. Shake lengthens the room.',
          [S(), HP(0.25), LP(0.55), RV(0.55, 0.45, 0.66, 0.3)],
          M(3, 'dry-level', -0.4), M(3, 'time', 0.23), LFO(2, 'cutoff', 0.08, 'sine', 0.25)),
        P('APPARITION', 'spectral and hollow', 'A barely detuned double inside a hollow comb echo. Handle makes the tube ring. Shake drops the double an octave.',
          [S(), HP(0.2), HA(0.9, 0.97), DL(0.009, 0.38, 0.25, 0.15, 0.7, 0.3), RV(0.7, 0.5, 0.82, 0.25)],
          M(3, 'echo', 0.26), M(2, 'pitch', -0.47), LFO(2, 'pitch', 0.015, 'sine', 0.3)),
        P('POLTERGEIST', 'unstable and unpredictable', 'A slow ring-mod tremble and echoes that jump in time. Handle makes it shake harder. Shake feeds the echoes.',
          [S(), HP(0.15), RI(7.0, 0.4), DL(0.31, 0.38, 0.3, 0.15, 0.5, 0.2), RV(0.8, 0.4, 0.75, 0.2)],
          M(2, 'mix', 0.5), M(3, 'echo', 0.26), LFO(3, 'time', 0.2, 'random', 3.0)),
        P('THE VEIL', 'extreme and hollow', 'A gently shifted, darkened voice almost lost in long echoes and a vast room. Handle takes the last of you away. Shake feeds the echoes.',
          [S(), HP(0.3), SS(6.0), LP(0.45), DL(0.75, 0.45, 0.4, 0.15, 0.35, 0.25, 0.6), RV(0.4, 0.7, 0.9, 0.35)],
          M(5, 'dry-level', -0.35), M(4, 'echo', 0.19), LFO(2, 'frequency', 4.0, 'sine', 0.1))
      ],
      performance: {
        approach: 'Further away than feels natural: 20–30 cm. The Ghost already thins the voice; distance makes it airy instead of harsh.',
        delivery: 'Breathy and unhurried. Breathe out on the consonants. Leave long silences; the room tails are the ghost answering.',
        handle: 'Push the handle to disappear. In Faint and The Veil it lowers your dry voice, so a full push leaves only the reflection.',
        shake: 'A shake is a door slamming somewhere in the house. One per section.',
        switching: 'Go deeper as the piece goes on. Faint and Apparition for most of it; Poltergeist for a short disturbance; The Veil for the ending.',
        transitions: 'Fade into The Veil with the handle already pushed, so the switch feels like the voice leaving rather than changing.',
        scenarios: ['A distant vocal layer behind a lead singer', 'Haunted spoken word in an installation', 'Industrial breakdown where the vocal turns spectral'],
        exercises: [{ t: 'Vanishing act', d: 'Speak a sentence in Faint and push the handle slowly so the last word is only room.' }, { t: 'Who is there?', d: 'Alternate a dry question (handle out) with a ghostly answer (handle in) for one minute.' }],
        beginner: 'Faint plus the handle is the whole effect. Practise disappearing slowly and coming back.',
        advanced: 'In Apparition, shake on a sustained note to drop the double an octave, then let the lfo bring the detune back on its own.',
        anyGenre: 'Faint is a beautiful backing-vocal treatment in indie and pop: put it on harmonies so they sit behind the lead.'
      },
      samples: [
        { title: 'Creaking door', desc: 'A slow door or cupboard creak.', how: 'Open it slowly, recorder 30 cm away. Let the room into the recording.', mode: 'oneshot', len: '2–3 s' },
        { title: 'Wind through a gap', desc: 'Draught whistling through a window crack or bottle neck.', how: 'Blow across a bottle or record a real draught; keep it steady so it loops.', mode: 'startstop', len: '6 s' },
        { title: 'Footsteps upstairs', desc: 'Three or four slow footsteps on wooden floor, heard from below.', how: 'Record from the room underneath, or through a closed door.', mode: 'oneshot', len: '2–3 s' },
        { title: 'Music box fragment', desc: 'A few notes of a music box or toy piano, winding down.', how: 'Record close; stop as it slows. Found sounds become haunted through the Ghost’s room.', mode: 'hold', len: '3 s' }
      ],
      notes: ['Apparition’s 0.009 s delay with high feedback is a comb filter: it makes the hollow, tube-like ring. It is a delay setting, not a separate block.', 'The Poltergeist tremble is RING at 7 Hz: at very low frequencies ring modulation is amplitude wobble, not a metallic tone.'],
      evolve: {
        transformation: { desc: 'The Ghost becomes restless. The tremble spreads, the echoes wander, and the room starts to answer back.', perf: 'Play with silences. The space is doing more now; give it gaps to speak in.', set: { movement: 'glitchy', rhythm: 30 } },
        transcendence: { desc: 'No body left at all: a cavern of reflections where your words arrive late, darkened and shifted.', perf: 'Whisper only. Everything you say becomes architecture.', set: { space: 'cavernous', wet: 45, movement: 'drifting' } }
      },
      academy: ['vocal-character-texture', 'vocal-layering-atmosphere', 'ex-dynamic-vocal-space']
    },
    {
      id: 'angel', name: 'The Angel', difficulty: 'intermediate',
      tagline: 'Light, bent through glass and sung back.',
      description: 'Delicate, luminous and expansive: high harmonies, shimmer and rooms with no ceiling.',
      extended: 'The Angel lifts everything upward. Air bands, a fifth and an octave above you, short shimmering doubles and long bright echoes. She needs a steady pitch to sound her best, which is why she is rated intermediate: the harmony voice follows you exactly, wobbles included. In Seraph a faint ring-mod glint turns the top of your voice into a bell.',
      traits: ['delicate', 'luminous', 'expansive'], genres: ['dream pop', 'ambient', 'electronic'],
      art: { glyph: 'halo', hue: 205, seed: 11 },
      presets: [
        P('HALO', 'intimate and subtle', 'An air band on top and a bright, clean room. Handle opens the room. Shake lifts the air further.',
          [S(), HP(0.12), EQ(0.88, 0.35, 0.35), RV(1.0, 0.3, 0.7, 0.4)],
          M(3, 'wet-level', 0.4), M(2, 'GAIN', 0.35), LFO(2, 'GAIN', 0.1, 'sine', 0.3)),
        P('CHOIR OF LIGHT', 'shimmering and harmonised', 'A fifth above you, a shimmering double and a bright hall. Handle lifts the harmony to an octave. Shake floods the hall.',
          [S(), HP(0.1), HA(0.8, 1.5), DL(0.022, 0.3, 0.2, 0.5, 0.8, 0.4), RV(0.9, 0.45, 0.85, 0.35)],
          M(2, 'pitch', 0.5), M(4, 'wet-level', 0.4), LFO(3, 'time', 0.008, 'sine', 0.4)),
        P('RADIANCE', 'bright and expansive', 'An octave above, glowing presence and wide bright echoes. Handle hands the melody to the octave voice. Shake feeds the echoes.',
          [S(), HP(0.15), HA(0.7, 2.0), EQ(0.75, 0.3, 0.3), DL(0.5, 0.38, 0.3, 0.15, 0.75, 0.4), RV(0.85, 0.5, 0.9, 0.4)],
          M(2, 'dry-level', -0.55), M(4, 'echo', 0.26), LFO(3, 'CUTOFF', 0.1, 'sine', 0.2)),
        P('SERAPH', 'dramatic and otherworldly', 'A fifth above, a faint bell glint, long echoes and an endless room. Handle lets the room take you. Shake rings the bell.',
          [S(), HP(0.2), HA(0.5, 1.5), RI(1760.0, 0.12), DL(0.8, 0.65, 0.4, 0.15, 0.7, 0.45), RV(0.7, 0.75, 0.9, 0.45)],
          M(5, 'dry-level', -0.5), M(3, 'mix', 0.35), LFO(3, 'frequency', 220.0, 'sine', 0.15))
      ],
      performance: {
        approach: 'A steady 10–15 cm, pointing straight at your mouth. The harmony voice tracks pitch best from a clear, centred signal.',
        delivery: 'Sing rather than speak, with clean onsets and little vibrato. Long vowels (ah, oh) give the shimmer room.',
        handle: 'In Choir of Light the handle bends the harmony from a fifth to an octave: ease it in on the last note of a phrase so the chord blooms upward.',
        shake: 'In Seraph, a gentle shake rings the bell (more ring mod). Shake on a held note, not on words.',
        switching: 'Halo for verses, Choir of Light for choruses, Radiance for the lift, Seraph for one moment you want to stop time.',
        transitions: 'Switch on a breath and let the previous room ring into the gap.',
        scenarios: ['Dream pop chorus doubled by its own harmony', 'Ambient set over a drone with sustained vowels', 'A capella moment in a live electronic set'],
        exercises: [{ t: 'Fifth to octave', d: 'Hold one note in Choir of Light and move the handle slowly from out to in. Listen to the interval change under you.' }, { t: 'Steady tone', d: 'Sing a five-note scale in Radiance. If the octave voice wobbles, your pitch did: slow down until it doesn’t.' }],
        beginner: 'Halo is effortless. Use it for anything you sing, then try Choir of Light on held notes only.',
        advanced: 'In Radiance, sing the melody while the handle hands it to the octave voice on chosen notes, so the line jumps an octave without you singing it.',
        anyGenre: 'Halo is a lovely general vocal polish for pop, soul and gospel; Choir of Light gives an instant stacked harmony on a hook.'
      },
      samples: [
        { title: 'Glass harmonica tone', desc: 'A wet finger circling the rim of a wine glass: one pure sustained tone.', how: 'Keep pressure even for 5–6 s so the tone doesn’t wobble.', mode: 'startstop', len: '5–6 s' },
        { title: 'Small bell', desc: 'A small hand bell or tingsha struck once.', how: 'Strike once and let it ring out completely before you stop recording.', mode: 'oneshot', len: '3 s' },
        { title: 'Kalimba chord', desc: 'Three kalimba or music-box notes played together.', how: 'Pluck root, third and fifth at once, close to the recorder.', mode: 'hold', len: '3–4 s' },
        { title: 'Feather-light shimmer', desc: 'A chime tree or glockenspiel glissando.', how: 'One slow sweep, high to low. Record dry; the Angel adds the room.', mode: 'oneshot', len: '2–3 s' }
      ],
      notes: ['Choir of Light’s handle moves HARMONY pitch from 1.5 (a fifth up) to 2.0 (an octave up, the maximum).', 'Seraph’s RING is at 1760 Hz and low mix: a high ring frequency at a low level reads as a metallic glint, not a robot.'],
      evolve: {
        transformation: { desc: 'Brighter and wider: the shimmer is louder, the air band higher, and the harmonies begin to drift.', perf: 'Sing less, hold longer. The Angel fills more of each bar now.', set: { space: 'vast', movement: 'drifting' } },
        transcendence: { desc: 'A cathedral of light: the room is endless, the harmony voice leads and your own voice is almost an echo of it.', perf: 'Pure vowels, slow tempo, and the handle as a crescendo.', set: { space: 'vast', texture: 'ethereal', wet: 50 } }
      },
      academy: ['vocal-fx-pitch-modulation', 'vocal-layering-atmosphere', 'vocal-fx-reverb']
    },
    {
      id: 'dreamer', name: 'The Dreamer', difficulty: 'beginner',
      tagline: 'Half asleep, singing to the ceiling.',
      description: 'Soft, floating and hazy: warm, slightly worn, and in no hurry at all.',
      extended: 'The Dreamer is the warm one. Rolled-off highs, a little saturation, a pitch that drifts like a tape that isn’t quite up to speed, and echoes that melt into each other. It loves lo-fi, downtempo and bedroom pop, and it forgives a tired voice. Deep REM goes all the way down: an octave-below shadow, a closed filter and an echo that seems to come from the next dream.',
      traits: ['soft', 'floating', 'hazy'], genres: ['ambient', 'lo-fi', 'downtempo'],
      art: { glyph: 'cloud', hue: 248, seed: 5 },
      presets: [
        P('DRIFT', 'intimate and subtle', 'A softened voice with gentle echoes and a small warm room. Handle closes the filter. Shake brings the echoes forward.',
          [S(), HP(0.06), LP(0.7), DL(0.36, 0.35, 0.2, 0.4, 0.4, 0.15), RV(0.95, 0.3, 0.65, 0.15)],
          M(2, 'cutoff', -0.35), M(3, 'wet-level', 0.35), LFO(2, 'cutoff', 0.08, 'sine', 0.18)),
        P('CLOUDLINE', 'warm and doubled', 'A slowly wavering double, a little warmth and a soft hall. Handle opens the hall. Shake adds warmth.',
          [S(), HP(0.08), HA(1.0, 1.0), DI(2.0, 0.55, 0.05, 0.15), RV(0.9, 0.45, 0.8, 0.15)],
          M(4, 'wet-level', 0.45), M(3, 'mix', 0.3), LFO(2, 'pitch', 0.012, 'sine', 0.35)),
        P('HALF ASLEEP', 'woozy and unstable', 'A tape-like pitch wobble, a dark filter and melting echoes. Handle lets the tape sag. Shake stretches the echoes.',
          [S(), HP(0.07), HA(0.0, 1.0), LP(0.55), DL(0.42, 0.5, 0.3, 0.3, 0.4, 0.1)],
          M(2, 'pitch', -0.15), M(4, 'time', 0.4), LFO(2, 'pitch', 0.025, 'sine', 0.5)),
        P('DEEP REM', 'deep and expansive', 'An octave-below shadow behind a closed filter, long dark echoes and a huge soft room. Handle wakes the filter up. Shake feeds the echoes.',
          [S(), HP(0.05), HA(0.6, 0.5), LP(0.4), DL(0.9, 0.47, 0.38, 0.15, 0.3, 0.1, 0.9), RV(0.8, 0.6, 0.9, 0.1)],
          M(3, 'cutoff', 0.45), M(4, 'echo', 0.17), LFO(4, 'time', 0.05, 'sine', 0.1))
      ],
      performance: {
        approach: 'Relaxed and close, 5–10 cm, the way you would sing when someone is asleep in the next room.',
        delivery: 'Soft, low-effort and a little lazy. Slide into notes. The Dreamer hides imperfection: don’t over-sing.',
        handle: 'In Half Asleep the handle sags the pitch like a slowing tape. Use it on the ends of lines, not the starts.',
        shake: 'In Deep REM a shake makes the echoes swell. Do it once at the end of a section and let it decay.',
        switching: 'Drift and Cloudline for most songs. Half Asleep for a woozy bridge. Deep REM for the outro.',
        transitions: 'Let Half Asleep’s echoes finish before switching: the Dreamer should never feel rushed.',
        scenarios: ['Lo-fi beat with a hummed hook', 'Downtempo set, spoken lines between tracks', 'Bedroom pop demo'],
        exercises: [{ t: 'Tape stop', d: 'In Half Asleep, sing a line and push the handle slowly on the last word, as if the tape is running out.' }, { t: 'Hum along', d: 'Hum a melody over any track in Cloudline for two minutes without words.' }],
        beginner: 'Drift is a warm general-purpose vocal. Start there and only use the handle.',
        advanced: 'Combine Half Asleep’s handle sag with a deliberately flat note so the wobble feels intentional, then recover on the next line.',
        anyGenre: 'Cloudline is a warm doubling for acoustic sets; Drift suits jazz and soul ballads where you want space without a big hall.'
      },
      samples: [
        { title: 'Rain on a window', desc: 'Soft, steady rain as a bed under the verse.', how: 'Record 8 s with the recorder near the glass; avoid gusts so it loops.', mode: 'startstop', len: '8 s' },
        { title: 'Cassette clunk', desc: 'A tape deck play button and the first second of hiss.', how: 'Record the mechanism close. Any old player works.', mode: 'oneshot', len: '1–2 s' },
        { title: 'Ceiling fan / room tone', desc: 'The drone of your room at night: fan, fridge, distant traffic.', how: 'Record 8 s of quiet and turn it up in Sample Forge if it’s too soft.', mode: 'startstop', len: '8 s' },
        { title: 'Rhodes or toy-piano chord', desc: 'One soft, slightly detuned keyboard chord.', how: 'Play it gently and let it fade.', mode: 'hold', len: '3 s' }
      ],
      notes: ['Half Asleep uses HARMONY with dry-level 0 and pitch 1.0: your voice is replaced by its pitch-tracked copy, so the lfo on pitch becomes a tape-like wobble.', 'The Dreamer’s low and mid presets are gentle on levels; Deep REM can get loud when shaken, so keep the output gain modest.'],
      evolve: {
        transformation: { desc: 'The dream turns lucid: wider rooms, slower drift and echoes that seem to know where they are going.', perf: 'Leave more silence and let the echoes finish your sentences.', set: { space: 'vast', movement: 'drifting', rhythm: 35 } },
        transcendence: { desc: 'Sleep without a floor: the deepest room, the darkest filter, and your voice dissolving into it.', perf: 'Single hummed notes. The handle is the only way back up.', set: { space: 'cavernous', wet: 40, aggression: -60 } }
      },
      academy: ['vocal-fx-lofi-experimental', 'vocal-fx-delay', 'ex-building-vocal-atmosphere']
    }
  ]);
})(typeof self !== 'undefined' ? self : this);
