/* VOCAL CHARACTER LIBRARY · C · The Occult Collection */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  const { S, HP, LP, EQ, DI, HA, RI, SS, DL, RV, M, LFO, P } = V.B;

  V.addCharacters('occult', [
    {
      id: 'coven', name: 'The Coven', difficulty: 'intermediate',
      tagline: 'One voice. Then three. Then the whole circle.',
      description: 'Layered, ritualistic and atmospheric: you, multiplied into a chanting circle.',
      extended: 'The Coven turns a single voice into a group. A fifth below, an octave below, a short stereo doubling that spreads the copies around you, and long rooms for the circle to stand in. Invocation adds a growl of drive; Sabbath adds a slow ring-mod pulse and the biggest room, closed down by a lowpass you open with the handle.',
      traits: ['layered', 'ritualistic', 'atmospheric'], genres: ['witch house', 'dark ambient', 'folk horror', 'neoclassical'],
      art: { glyph: 'star5', hue: 292, seed: 29 },
      presets: [
        P('CIRCLE', 'intimate and layered', 'A fifth below you in a candlelit room. Handle lets the lower voice lead. Shake opens the room.',
          [S(), HP(0.08), HA(0.9, 0.667), RV(0.9, 0.35, 0.75, 0.15)],
          M(2, 'dry-level', -0.4), M(3, 'wet-level', 0.4), LFO(2, 'pitch', 0.006, 'sine', 0.25)),
        P('THREE VOICES', 'spread and chanting', 'An octave-below double spread wide by a short stereo echo, in a deep room. Handle deepens the room. Shake multiplies the copies.',
          [S(), HP(0.06), HA(0.85, 0.5), DL(0.03, 0.28, 0.3, 0.15, 0.55, 0.15), RV(0.85, 0.45, 0.85, 0.15)],
          M(4, 'wet-level', 0.4), M(3, 'echo', 0.36), LFO(3, 'time', 0.012, 'sine', 0.3)),
        P('INVOCATION', 'ritual and growling', 'The octave-below voice with a growl of drive, long echoes and a breathing hall. Handle adds the growl. Shake feeds the echoes.',
          [S(), HP(0.05), HA(0.8, 0.5), DI(5.0, 0.45, 0.05, 0.35), DL(0.66, 0.42, 0.3, 0.15, 0.35, 0.15), RV(0.85, 0.5, 0.9, 0.12)],
          M(3, 'mix', 0.45), M(4, 'echo', 0.22), LFO(5, 'wet-level', 0.15, 'sine', 0.6)),
        P('SABBATH', 'extreme and possessed', 'A deep pulsing octave-down chorus in an endless dark room. Handle lifts the veil (opens the filter). Shake makes the pulse take over.',
          [S(), HP(0.05), HA(0.5, 0.5), RI(36.0, 0.3), DI(12.0, 0.4, 0.05, 0.55), RV(0.7, 0.65, 0.9, 0.1, 0.2), LP(0.55)],
          M(6, 'cutoff', 0.4), M(3, 'mix', 0.5), LFO(3, 'frequency', 20.0, 'sine', 0.2))
      ],
      performance: {
        approach: '10 cm, straight on. Harmony voices track a clear signal best, so avoid turning away mid-phrase.',
        delivery: 'Chant: steady pitch, even rhythm, repeated phrases. The Coven sounds most convincing when the words repeat like a ritual.',
        handle: 'In Circle the handle lowers your own voice so the fifth below leads; in Sabbath it opens the filter like lifting a veil.',
        shake: 'Shake in Sabbath brings the ring-mod pulse forward: the circle quickening.',
        switching: 'Begin in Circle, gather into Three Voices, raise Invocation, and save Sabbath for the climax.',
        transitions: 'Change on the last syllable of a repeated chant; the room tail carries into the next preset.',
        scenarios: ['Witch house intro chant', 'Folk horror soundtrack with a drone', 'Choral layer under a live set'],
        exercises: [{ t: 'The round', d: 'Chant a four-word phrase eight times, moving one preset up every two repetitions.' }, { t: 'Lead the shadow', d: 'In Circle, push the handle in on every second line so the fifth-below voice takes the lead.' }],
        beginner: 'Circle and Three Voices with a single repeated phrase are already a ritual.',
        advanced: 'In Sabbath, hold the handle partway and use the shake as punctuation at the ends of chants.',
        anyGenre: 'Three Voices is an instant gang-vocal for punk and metal choruses; Circle makes folk harmonies without a second singer.'
      },
      samples: [
        { title: 'Crackling fire', desc: 'A fireplace or candle-lit hearth crackling.', how: 'Record 6–8 s close to the fire (safely). It loops as a bed.', mode: 'startstop', len: '6–8 s' },
        { title: 'Frame drum hit', desc: 'One deep hand-drum or frame-drum strike.', how: 'Strike once in the centre, let it ring.', mode: 'oneshot', len: '2 s' },
        { title: 'Seed rattle', desc: 'A gourd, seed pod or shaker, shaken slowly.', how: 'Two or three slow shakes, close.', mode: 'hold', len: '2 s' },
        { title: 'Bells on a cord', desc: 'A string of small bells jingled once.', how: 'Lift and drop the cord so the bells fall together.', mode: 'oneshot', len: '2 s' }
      ],
      notes: ['HARMONY pitch 0.667 is a fifth below (2/3). The Coven never uses two HARMONY blocks: the guide allows one per chain, so the "three voices" are a harmony plus a short stereo delay.', 'Sabbath’s RING at 36 Hz is a slow throb, not a tone.'],
      evolve: {
        transformation: { desc: 'The circle grows: more copies, more space, and a chant that starts to pulse on its own.', perf: 'Repeat more and vary less. The repetition becomes the instrument.', set: { movement: 'pulsing', space: 'vast' } },
        transcendence: { desc: 'Possession complete: a cavern full of your own voices, darker and driven.', perf: 'Low, slow and relentless. One phrase for a whole minute.', set: { space: 'cavernous', texture: 'distorted', wet: 30 } }
      },
      academy: ['vocal-layering-atmosphere', 'vocal-fx-pitch-modulation', 'ex-building-vocal-atmosphere']
    },
    {
      id: 'vessel', name: 'The Vessel', difficulty: 'intermediate',
      tagline: 'Something speaks through you. It is very large.',
      description: 'Resonant, ceremonial and imposing: chest, stone and bronze.',
      extended: 'The Vessel is built on resonance. A chest-weight EQ, a tuned comb that rings like a bell inside the voice, an octave-down procession and, in Colossus, heavy drive and a slow pulse in the biggest room the mic has. It is imposing rather than scary: the voice of a temple, a monument, a summons.',
      traits: ['resonant', 'ceremonial', 'imposing'], genres: ['drone', 'doom', 'ritual ambient', 'cinematic'],
      art: { glyph: 'bell', hue: 300, seed: 31 },
      presets: [
        P('OFFERING', 'warm and grounded', 'Chest weight and a long, dark stone room. Handle adds weight. Shake lengthens the room.',
          [S(), HP(0.05), EQ(0.25, 0.4, 0.35), RV(1.0, 0.35, 0.72, 0.08)],
          M(2, 'GAIN', 0.4), M(3, 'time', 0.18), LFO(3, 'wet-level', 0.05, 'sine', 0.15)),
        P('THE BELL WITHIN', 'resonant and ringing', 'A tuned comb that rings inside your voice, in a temple hall. Handle makes the bell louder. Shake opens the hall.',
          [S(), HP(0.06), EQ(0.3, 0.5, 0.25), DL(0.005, 0.65, 0.35, 0.15, 0.85, 0.1), RV(0.95, 0.45, 0.9, 0.1)],
          M(3, 'wet-level', 0.45), M(4, 'wet-level', 0.4), LFO(3, 'time', 0.002, 'sine', 0.2)),
        P('PROCESSION', 'ceremonial and slow', 'An octave-below voice, a slow swelling chest and a distant echo. Handle hands the line to the low voice. Shake feeds the echo.',
          [S(), HP(0.04), HA(1.0, 0.5), EQ(0.2, 0.35, 0.3), DL(0.8, 0.32, 0.25, 0.15, 0.3, 0.1), RV(0.9, 0.5, 0.9, 0.08)],
          M(2, 'dry-level', -0.5), M(4, 'echo', 0.32), LFO(3, 'GAIN', 0.15, 'sine', 0.1)),
        P('COLOSSUS', 'extreme and towering', 'An octave below, heavy drive, a huge low end and a slow throb in the largest room. Handle adds the drive. Shake fills the room.',
          [S(), HP(0.03), HA(0.6, 0.5), DI(18.0, 0.35, 0.03, 0.5), EQ(0.15, 0.4, 0.45), RI(30.0, 0.2), RV(0.8, 0.6, 0.9, 0.05)],
          M(3, 'mix', 0.45), M(6, 'wet-level', 0.4), LFO(5, 'mix', 0.15, 'sine', 0.12))
      ],
      performance: {
        approach: 'Close for weight: 3–5 cm adds proximity bass that the Vessel loves. Back off on loud notes.',
        delivery: 'Sustained and declarative. Long vowels, slow speech, low notes. Every word should feel like a stone placed down.',
        handle: 'In Procession the handle lowers your dry voice so the octave below carries the words. Do it on the final word of each line.',
        shake: 'A shake in The Bell Within or Colossus opens the hall: one strike of the bell.',
        switching: 'Offering for speaking, The Bell Within for held notes, Procession for chant, Colossus for the summit.',
        transitions: 'Let each preset’s long room decay fully before the next one: the Vessel is never in a hurry.',
        scenarios: ['Doom intro over a drone', 'Cinematic narration', 'Ritual ambient performance with a gong'],
        exercises: [{ t: 'Ring the bell', d: 'In The Bell Within, sing slow single notes up a scale and find the ones that make the comb ring loudest.' }, { t: 'Stone words', d: 'Speak ten single words in Offering, one per breath, each slower than the last.' }],
        beginner: 'Offering is warm and safe. Speak slowly and lean in.',
        advanced: 'Use Colossus’ handle as a swell: start clean, finish fully driven, over 8 bars.',
        anyGenre: 'Offering is a strong low-voice treatment for spoken word and soul; The Bell Within adds a metallic halo to sustained jazz notes.'
      },
      samples: [
        { title: 'Gong or pot-lid strike', desc: 'A large gong, a cooking pot or a pot lid hit once.', how: 'Strike with a soft mallet and let it ring fully.', mode: 'oneshot', len: '4–6 s' },
        { title: 'Low frame drum', desc: 'A slow, deep drum hit.', how: 'Record 50 cm away for weight.', mode: 'oneshot', len: '2 s' },
        { title: 'Chain drag', desc: 'A heavy chain dragged across stone or concrete.', how: 'One slow drag, close.', mode: 'hold', len: '3 s' },
        { title: 'Drone bed', desc: 'A low organ, harmonium or bowed note.', how: 'Hold one low note steadily for 6–8 s so it loops.', mode: 'startstop', len: '6–8 s' }
      ],
      notes: ['The Bell Within is a DELAY at 0.005 s with 0.85 feedback: a comb filter tuned to about 200 Hz that rings with your voice.', 'Colossus has 7 blocks; it is long, but inside the library’s 8-block limit.'],
      evolve: {
        transformation: { desc: 'The temple widens: deeper resonance, longer rooms and a slow swell that breathes on its own.', perf: 'Sing lower than feels natural. The Vessel takes the weight.', set: { space: 'vast', movement: 'drifting', aggression: 25 } },
        transcendence: { desc: 'A monument: the comb rings metal, the drive grinds, and the room has no walls.', perf: 'One word per bar, the shake as a bell strike.', set: { space: 'cavernous', texture: 'metallic', aggression: 40 } }
      },
      academy: ['vocal-fx-reverb', 'vocal-fx-filter', 'switching-effect-personalities']
    },
    {
      id: 'seer', name: 'The Seer', difficulty: 'intermediate',
      tagline: 'She sees from the next room over.',
      description: 'Mysterious, distant and prophetic: a voice that moves around you without coming closer.',
      extended: 'Where the Oracle leans in, the Seer stays away. Her echoes drift left and right, her mids are hollowed out, and in The Other Room she is literally behind a wall: a closed filter you open with the handle like a door. Eclipse ends with a fourth-up voice that dives to an octave below when you push the handle.',
      traits: ['mysterious', 'distant', 'prophetic'], genres: ['ambient', 'trip-hop', 'dark pop', 'cinematic'],
      art: { glyph: 'crescent', hue: 276, seed: 37 },
      presets: [
        P('GLIMPSE', 'subtle and moving', 'A slightly darkened voice with echoes that drift across the stereo field. Handle brings the echoes up. Shake darkens it.',
          [S(), HP(0.18), LP(0.65), DL(0.52, 0.3, 0.22, 0.5, 0.45, 0.25)],
          M(3, 'wet-level', 0.45), M(2, 'cutoff', -0.3), LFO(3, 'balance', 0.4, 'sine', 0.2)),
        P('FAR SIGHT', 'distant and hollow', 'Hollowed mids and a room that is louder than you. Handle pulls your direct voice away. Shake fills the mids back in.',
          [S(), HP(0.22), EQ(0.45, 0.6, -0.4), RV(0.65, 0.55, 0.9, 0.3)],
          M(3, 'dry-level', -0.5), M(2, 'GAIN', 0.8), LFO(3, 'wet-level', 0.1, 'sine', 0.25)),
        P('THE OTHER ROOM', 'muffled and uncanny', 'Behind a wall: a closed filter, a faint frequency shift and echoes. Handle opens the door. Shake shifts further.',
          [S(), HP(0.1), SS(-4.0), LP(0.35), DL(0.38, 0.45, 0.3, 0.35, 0.3, 0.1), RV(0.85, 0.4, 0.8, 0.1)],
          M(3, 'cutoff', 0.55), M(2, 'frequency', -10.0), LFO(4, 'time', 0.03, 'sine', 0.15)),
        P('ECLIPSE', 'extreme and visionary', 'A fourth-up voice, a dark shift, wide echoes moving left to right and a vast room. Handle dives the harmony to an octave below. Shake feeds the echoes.',
          [S(), HP(0.2), HA(0.4, 1.335), SS(-9.0), DL(0.95, 0.45, 0.4, 0.15, 0.4, 0.3), RV(0.6, 0.7, 0.9, 0.3)],
          M(2, 'pitch', -0.835), M(4, 'echo', 0.19), LFO(4, 'balance', 0.45, 'sine', 0.1))
      ],
      performance: {
        approach: '15–20 cm. The Seer is a distance character: don’t eat the mic.',
        delivery: 'Calm, low and measured. Speak in short, complete thoughts with space after each. Singing works best in a narrow, low range.',
        handle: 'In The Other Room the handle opens the door: push it slowly through a line so the voice walks into the room with you.',
        shake: 'In Far Sight a shake refills the hollowed mids: the vision suddenly clear.',
        switching: 'Glimpse and Far Sight carry most of a piece; The Other Room is a reveal; Eclipse is the final vision.',
        transitions: 'Go from The Other Room (door open) to Eclipse on a held note.',
        scenarios: ['Trip-hop vocal sitting deep in the mix', 'Cinematic narrator heard from off-screen', 'Ambient performance with stereo speakers, so the drifting echoes are heard'],
        exercises: [{ t: 'Open the door', d: 'In The Other Room, speak a four-line verse opening the handle a quarter more on each line.' }, { t: 'Stereo walk', d: 'In Glimpse, listen on headphones and time your phrases to the echoes’ left–right drift.' }],
        beginner: 'Glimpse is gentle. Wear headphones to hear the echoes move.',
        advanced: 'Eclipse’s handle dives the harmony from a fourth up to an octave down: ride it slowly on a sustained note so the whole interval glides.',
        anyGenre: 'Glimpse adds movement to a jazz or soul vocal without obvious effect; Far Sight suits dream-like indie verses.'
      },
      samples: [
        { title: 'Pendulum clock', desc: 'A slow tick-tock from a wall or mantel clock.', how: 'Record 6 s; trim to whole ticks so it loops.', mode: 'startstop', len: '6 s' },
        { title: 'Water drop in a bowl', desc: 'A single drop falling into a bowl of water.', how: 'Record very close in a silent room.', mode: 'oneshot', len: '1–2 s' },
        { title: 'Spinning coin', desc: 'A coin spun on a table until it settles.', how: 'Close-mic the whole spin.', mode: 'hold', len: '3–4 s' },
        { title: 'Distant thunder', desc: 'A far-off thunder roll, or a sheet of metal shaken slowly.', how: 'Record real thunder through a window, or shake a baking sheet far from the recorder.', mode: 'oneshot', len: '3–4 s' }
      ],
      notes: ['Glimpse and Eclipse move DELAY balance with the lfo, so the echoes travel between left and right. You hear it on stereo outputs only.', 'Eclipse’s handle takes HARMONY pitch from 1.335 to 0.5, the bottom of its range.'],
      evolve: {
        transformation: { desc: 'Her visions spread: echoes wander further, rooms grow, and the shift deepens.', perf: 'Say less. Let each sentence drift for a full bar.', set: { space: 'vast', rhythm: 40, movement: 'drifting' } },
        transcendence: { desc: 'The full eclipse: a vast dark room and a voice heard only as it passes by.', perf: 'Whispers and single notes; the handle is the only light.', set: { space: 'cavernous', wet: 50, aggression: -40 } }
      },
      academy: ['vocal-fx-delay', 'vocal-fx-filter', 'creating-dynamic-transitions']
    },
    {
      id: 'hollow', name: 'The Hollow', difficulty: 'advanced',
      tagline: 'You call into it. It calls back late.',
      description: 'Empty, cavernous and unsettling: a voice with the middle scooped out of it.',
      extended: 'The Hollow is the darkest character in the library and the hardest to keep musical. Its mids are carved away, its echoes are pipe-like and late, and in Abyss everything sinks: an octave-below voice, a closed filter and a near-endless room. Rated advanced because it is easy to bury the voice entirely; the skill is knowing when to let the words through.',
      traits: ['empty', 'cavernous', 'unsettling'], genres: ['dark ambient', 'horror score', 'experimental', 'drone'],
      art: { glyph: 'void', hue: 284, seed: 41 },
      presets: [
        P('EMPTY', 'hollowed and subtle', 'A carved-out middle and a cold room. Handle hollows it further. Shake fills the room.',
          [S(), HP(0.15), EQ(0.5, 0.7, -0.5), RV(0.8, 0.4, 0.8, 0.2)],
          M(2, 'GAIN', -0.4), M(3, 'wet-level', 0.45), LFO(2, 'CUTOFF', 0.15, 'sine', 0.2)),
        P('THE WELL', 'pipe-like and deep', 'A ringing pipe resonance behind a soft filter in a deep shaft. Handle lengthens the pipe. Shake fills the shaft.',
          [S(), HP(0.1), LP(0.55), DL(0.012, 0.65, 0.35, 0.15, 0.5, 0.15), RV(0.8, 0.5, 0.9, 0.1)],
          M(3, 'time', 0.02), M(4, 'wet-level', 0.4), LFO(3, 'time', 0.004, 'sine', 0.1)),
        P('NOTHING ANSWERS', 'unsettling and late', 'An echo that arrives a full second late into a huge, dark room. Handle makes the answer repeat. Shake darkens it.',
          [S(), HP(0.12), DL(1.05, 0.38, 0.35, 0.15, 0.3, 0.2), RV(0.75, 0.55, 0.9, 0.15), LP(0.5)],
          M(2, 'echo', 0.26), M(4, 'cutoff', -0.3), LFO(3, 'wet-level', 0.12, 'sine', 0.1)),
        P('ABYSS', 'extreme and sinking', 'An octave below, slightly shifted, closed down and swallowed by echoes and the largest room. Handle lets the abyss take you. Shake feeds it.',
          [S(), HP(0.03), HA(0.3, 0.5), SS(-2.5), LP(0.3), DL(0.7, 0.53, 0.45, 0.15, 0.25, 0.05, 0.6), RV(0.5, 0.8, 0.9, 0.05)],
          M(6, 'dry-level', -0.45), M(5, 'echo', 0.11), LFO(4, 'cutoff', 0.12, 'random', 0.5))
      ],
      performance: {
        approach: 'Close, 5 cm, and louder than you’d think: the Hollow removes so much that you need a strong source.',
        delivery: 'Spoken, low and deliberate. Pause after every line and wait for the late echo in Nothing Answers before continuing.',
        handle: 'In The Well the handle lengthens the pipe: the pitch of the resonance falls as you push. Use it slowly.',
        shake: 'In Nothing Answers a shake darkens the room: the answer receding.',
        switching: 'Empty is usable throughout; The Well and Nothing Answers for sections; Abyss for the very end.',
        transitions: 'Switch while the echoes are still sounding: the Hollow should never feel like it starts cleanly.',
        scenarios: ['Horror score with a single repeated line', 'Drone performance', 'Installation with long silences'],
        exercises: [{ t: 'Call and wait', d: 'In Nothing Answers, say one word, wait for the echo, then answer it with another word. Two minutes.' }, { t: 'Tune the well', d: 'In The Well, hum one note and move the handle until the pipe rings in tune with you.' }],
        beginner: 'Try Empty only, and keep the handle out until the line ends.',
        advanced: 'Use Abyss with long pauses and short phrases, opening the handle only between words so the room swallows the gaps, not the words.',
        anyGenre: 'Empty makes a lo-fi, telephone-like hollow vocal for indie rock; The Well is a striking one-word effect in hip-hop.'
      },
      samples: [
        { title: 'Dripping water', desc: 'A slow drip into a sink, bucket or cave puddle.', how: 'Record 6 s of drips; it loops as a bed.', mode: 'startstop', len: '6 s' },
        { title: 'Empty tank knock', desc: 'A knuckle knock on an empty water tank, barrel or bin.', how: 'One knock, close, let it boom.', mode: 'oneshot', len: '2 s' },
        { title: 'Stone dropped', desc: 'A pebble dropped down a stairwell or into a deep bucket.', how: 'Record from the top so the fall is distant.', mode: 'oneshot', len: '2–3 s' },
        { title: 'Tunnel rumble', desc: 'A distant train, lorry or underpass rumble.', how: 'Record from far away; low and steady.', mode: 'hold', len: '3–4 s' }
      ],
      notes: ['Empty’s EQ cuts the mids (GAIN −0.5, narrow Q), the "hollow" in the name. EQUALISER gain runs −1 to +1 in the guide.', 'Nothing Answers uses DELAY time 1.05 s, near the 1.1 maximum.'],
      evolve: {
        transformation: { desc: 'The emptiness spreads: the echoes return later and further, and something moves in the dark.', perf: 'Leave longer silences. Count to four before you answer the echo.', set: { rhythm: 50, movement: 'drifting', wet: 25 } },
        transcendence: { desc: 'Pure void: everything is room, everything sinks, nothing comes back the same.', perf: 'One whispered word per section.', set: { space: 'cavernous', wet: 55, experimental: 90 } }
      },
      academy: ['avoiding-excessive-processing', 'vocal-fx-filter', 'ex-dynamic-vocal-space']
    }
  ]);
})(typeof self !== 'undefined' ? self : this);
