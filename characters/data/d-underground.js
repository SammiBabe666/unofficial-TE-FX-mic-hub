/* VOCAL CHARACTER LIBRARY · D · The Underground Collection
 * Tempo-related times are set for a target bpm and free-running: the fx-mic has no tempo sync.
 */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  const { S, HP, LP, EQ, DI, HA, RI, DL, RV, M, LFO, TO_LFO, P } = V.B;

  V.addCharacters('underground', [
    {
      id: 'raver', name: 'The Raver', difficulty: 'beginner',
      tagline: 'Hands up until the lights come on.',
      description: 'Energetic, punchy and rhythmic: hooks built to cut through a big system at 128 bpm.',
      extended: 'The Raver is set around 128 bpm: quarter and eighth-note echoes, a filter pulse at beat rate and a sixteenth strobe. The fx-mic has no tempo sync, so these run free; they lock in when your track is at 128 and drift creatively when it isn’t. From a clean warm-up to an octave-up euphoria and a dawn finale with a handle that speeds up its own pulse.',
      traits: ['energetic', 'punchy', 'rhythmic'], genres: ['house', 'trance', 'eurodance', 'rave'],
      art: { glyph: 'bolt', hue: 320, seed: 43 },
      presets: [
        P('WARM UP', 'clean and punchy', 'Presence and a quarter-note echo (128 bpm), with a beat-rate filter bounce. Handle brings the echo up. Shake feeds it.',
          [S(), HP(0.1), EQ(0.65, 0.4, 0.3), DL(0.469, 0.27, 0.18, 0.15, 0.6, 0.35)],
          M(3, 'wet-level', 0.4), M(3, 'echo', 0.37), LFO(2, 'CUTOFF', 0.1, 'sine', 2.13)),
        P('HANDS IN THE AIR', 'euphoric and lifting', 'An octave-up voice, eighth-note ping-pong and a bright room. Handle opens the room. Shake feeds the echoes.',
          [S(), HP(0.12), HA(0.8, 2.0), DL(0.234, 0.32, 0.25, 0.15, 0.65, 0.4), RV(1.0, 0.3, 0.65, 0.4)],
          M(4, 'wet-level', 0.45), M(3, 'echo', 0.32), LFO(3, 'lowpass-cutoff', 0.2, 'sine', 0.53)),
        P('STROBE', 'chopped and driving', 'A filter gated in sixteenths, light drive and a fast echo. Handle adds drive. Shake stretches the echo to a quarter note.',
          [S(), HP(0.12), DI(5.0, 0.75, 0.2, 0.2), LP(0.8), DL(0.117, 0.45, 0.3, 0.3, 0.6, 0.35)],
          M(2, 'mix', 0.5), M(4, 'time', 0.352), LFO(3, 'cutoff', 0.2, 'square', 4.27)),
        P('6AM', 'extreme and euphoric', 'A fifth-up voice, drive, dotted echoes and a room that pumps. Handle speeds the pump. Shake cranks the drive.',
          [S(), HP(0.1), HA(0.7, 1.5), DI(9.0, 0.7, 0.2, 0.4), DL(0.352, 0.6, 0.35, 0.2, 0.55, 0.3), RV(0.9, 0.5, 0.85, 0.35)],
          TO_LFO(4.0), M(3, 'amount', 22.0), LFO(5, 'wet-level', 0.2, 'sawtooth', 2.13))
      ],
      performance: {
        approach: 'Close, 3–5 cm, and off-axis for plosives. Clubs are loud: you need a strong, close signal.',
        delivery: 'Short hooks, repeated. Shout-sing on the beat. One or two words often beat a full sentence.',
        handle: 'In Warm Up, push the handle on the last word of a hook so it echoes into the next bar.',
        shake: 'In Strobe a shake stretches the echo from a sixteenth to a quarter note: a built-in transition.',
        switching: 'Warm Up for MC-style hooks, Hands in the Air for the drop, Strobe for the build, 6AM for the last hour.',
        transitions: 'Use Strobe for an 8-bar build, then switch to Hands in the Air exactly on the drop.',
        scenarios: ['House set with a vocal hook', 'Trance breakdown with an octave-up lift', 'Eurodance live PA'],
        exercises: [{ t: 'Echo on the one', d: 'In Warm Up at 128 bpm, say one word on beat one of every bar and let the echo fill the rest.' }, { t: 'Build and drop', d: 'Practise a Strobe build into a Hands in the Air drop over a track until the switch lands every time.' }],
        beginner: 'Warm Up with a two-word hook will work on any dance track.',
        advanced: 'In 6AM, play the handle as a speed control for the room pump, matching your track’s energy.',
        anyGenre: 'Warm Up works on pop and funk vocals; Strobe is a great effect for drum & bass call-outs at other tempos.'
      },
      samples: [
        { title: 'Rave whistle blast', desc: 'A real referee or samba whistle: two short blasts.', how: 'Record from 1 m away; it is loud.', mode: 'oneshot', len: '1 s' },
        { title: 'Shaker loop', desc: 'A shaker in sixteenths at 128 bpm.', how: 'Play to a metronome for 2 bars and trim to an exact loop.', mode: 'startstop', len: '3.75 s' },
        { title: 'Glowstick crack', desc: 'A glowstick snapped and shaken.', how: 'Close, one snap and a quick rattle.', mode: 'oneshot', len: '1 s' },
        { title: 'Synth stab', desc: 'One bright chord stab from any synth.', how: 'Short envelope, no effects; the Raver adds the echo.', mode: 'oneshot', len: '1 s' }
      ],
      notes: ['Delay times are at 128 bpm: 0.469 s is a quarter note, 0.234 an eighth, 0.117 a sixteenth, 0.352 a dotted eighth. They run free: the fx-mic has no tempo sync.', '6AM’s handle targets the lfo speed: pushing it speeds up the room pump.'],
      evolve: {
        transformation: { desc: 'Peak time: more drive, tighter gates, the echoes snapping to the rhythm.', perf: 'Lock to the kick. Shorter words, harder consonants.', set: { movement: 'pulsing', rhythm: -50, aggression: 35 } },
        transcendence: { desc: 'The sunrise set: everything louder, wider and lifted an octave into the light.', perf: 'Hold long notes and let the room pump do the dancing.', set: { space: 'vast', texture: 'distorted', aggression: 50 } }
      },
      academy: ['scenario-electronic-performer', 'creating-dynamic-transitions', 'ex-rhythmic-sample-performance']
    },
    {
      id: 'warehouse', name: 'The Warehouse', difficulty: 'intermediate',
      tagline: 'Concrete, smoke and a bassline in the dark.',
      description: 'Gritty, industrial and spacious: a voice bouncing off steel and concrete at 124 bpm.',
      extended: 'The Warehouse is about a space, not a person. Grit from drive, a metallic edge from a low ring mod, and big, hard rooms. Fog Machine closes everything down behind a filter you push open with the handle, a classic techno move. Concrete Cathedral is the warehouse at 5 a.m.: an octave-down voice, heavy drive and the largest room.',
      traits: ['gritty', 'industrial', 'spacious'], genres: ['techno', 'industrial techno', 'EBM'],
      art: { glyph: 'pillar', hue: 238, seed: 47 },
      presets: [
        P('LOADING BAY', 'gritty and roomy', 'A little grit in a big hard room. Handle opens the room. Shake roughens the voice.',
          [S(), HP(0.08), DI(3.0, 0.6, 0.1, 0.25), RV(1.0, 0.35, 0.78, 0.25)],
          M(3, 'wet-level', 0.4), M(2, 'amount', 15.0), LFO(3, 'highpass-cutoff', 0.1, 'sine', 0.2)),
        P('IRON GIRDERS', 'metallic and pumping', 'Drive pulsing at 124 bpm, a low metallic ring, eighth echoes and a room. Handle brings the metal forward. Shake feeds the echoes.',
          [S(), HP(0.1), DI(8.0, 0.5, 0.15, 0.4), RI(140.0, 0.15), DL(0.234, 0.36, 0.25, 0.15, 0.4, 0.3), RV(0.9, 0.4, 0.8, 0.25)],
          M(3, 'mix', 0.4), M(4, 'echo', 0.28), LFO(2, 'mix', 0.15, 'square', 2.07)),
        P('FOG MACHINE', 'muffled and smoky', 'Behind a closed filter, dark quarter-note echoes and a springy room. Handle pushes the filter open. Shake fills the room.',
          [S(), HP(0.06), LP(0.45), DL(0.484, 0.55, 0.3, 0.25, 0.3, 0.2), RV(0.85, 0.55, 0.9, 0.15, 0.15)],
          M(2, 'cutoff', 0.5), M(4, 'wet-level', 0.4), LFO(3, 'lowpass-cutoff', 0.15, 'sine', 0.26)),
        P('CONCRETE CATHEDRAL', 'extreme and towering', 'An octave below, heavy drive, scooped mids, long echoes and the biggest room. Handle drives harder. Shake fills the hall.',
          [S(), HP(0.08), HA(0.8, 0.5), DI(15.0, 0.45, 0.1, 0.55), EQ(0.4, 0.5, -0.35), DL(0.726, 0.55, 0.35, 0.25, 0.35, 0.2), RV(0.8, 0.65, 0.9, 0.2)],
          M(3, 'amount', 20.0), M(6, 'wet-level', 0.3), LFO(4, 'CUTOFF', 0.2, 'sine', 0.13))
      ],
      performance: {
        approach: '5–10 cm. The rooms are big; stay close so the words keep their edges.',
        delivery: 'Sparse, spoken, almost bored. Techno vocals work best as texture: single words, repeated phrases, low energy.',
        handle: 'In Fog Machine the handle is a filter sweep: open it over 8 or 16 bars for a build.',
        shake: 'In Loading Bay a shake roughens the voice for a single word.',
        switching: 'Loading Bay for intros, Iron Girders for the groove, Fog Machine for builds, Concrete Cathedral for peaks.',
        transitions: 'End a Fog Machine sweep with the handle fully in, then switch to Concrete Cathedral.',
        scenarios: ['Techno live set with spoken phrases', 'Industrial techno with a drum machine', 'DJ set with a mic on an AUX channel'],
        exercises: [{ t: '16-bar sweep', d: 'In Fog Machine, repeat one word every bar while opening the handle smoothly over 16 bars.' }, { t: 'Less is more', d: 'Perform over a techno track for two minutes using no more than five different words.' }],
        beginner: 'Loading Bay and Fog Machine with a single repeated phrase.',
        advanced: 'Ride Concrete Cathedral’s drive with the handle in time with the kick, pushing on the offbeats.',
        anyGenre: 'Loading Bay is a big-room treatment for rock and punk shouts; Fog Machine is a dub-style filter for reggae and trip-hop.'
      },
      samples: [
        { title: 'Roller shutter', desc: 'A metal roller shutter going up or down.', how: 'Record from across the street or loading bay; one full pass.', mode: 'hold', len: '3 s' },
        { title: 'Steel door slam', desc: 'A heavy fire door or metal gate slamming.', how: 'Record the slam and its tail in a big space.', mode: 'oneshot', len: '2 s' },
        { title: 'Fog machine hiss', desc: 'A fog machine burst, or an aerosol can.', how: 'One burst, close.', mode: 'oneshot', len: '1–2 s' },
        { title: 'Concrete footsteps loop', desc: 'Footsteps on concrete at 124 bpm.', how: 'Walk to a metronome for 2 bars; trim to an exact loop.', mode: 'startstop', len: '3.9 s' }
      ],
      notes: ['Built for 124 bpm: 0.484 s is a quarter, 0.234 roughly an eighth, 0.726 a dotted quarter; 2.07 Hz is the beat rate. All free-running.', 'Concrete Cathedral’s EQ cuts the mids (GAIN −0.35) so the octave-down voice doesn’t mud up the drive.'],
      evolve: {
        transformation: { desc: 'Later in the night: more metal, more drive and a pulse that won’t stop.', perf: 'Fewer words. Repeat until it becomes rhythm.', set: { movement: 'pulsing', texture: 'metallic', aggression: 30 } },
        transcendence: { desc: 'The warehouse becomes a cathedral of noise: crushed, ringing, endless.', perf: 'One word per 8 bars. Let the room perform.', set: { space: 'cavernous', texture: 'distorted', aggression: 60 } }
      },
      academy: ['scenario-dj', 'expressive-handle', 'vocal-fx-filter']
    },
    {
      id: 'diva', name: 'The Diva', difficulty: 'intermediate',
      tagline: 'The spotlight was always going to find her.',
      description: 'Dramatic, expressive and prominent: a lead vocal polished, lifted and made enormous.',
      extended: 'The Diva is the library’s most flattering character, a lead-vocal chain in four sizes. Presence and clarity first, then ballad space, then a major-third harmony for drama, and finally an octave-up finale in the biggest hall with a touch of warmth. She rewards real singing: the better your pitch and dynamics, the bigger she gets.',
      traits: ['dramatic', 'expressive', 'prominent'], genres: ['pop', 'house', 'R&B', 'soul'],
      art: { glyph: 'crown', hue: 330, seed: 53 },
      presets: [
        P('SPOTLIGHT', 'polished and present', 'A clean lead: presence up, mud down, a short bright room. Handle opens the room. Shake adds sparkle.',
          [S(), HP(0.08), EQ(0.72, 0.35, 0.35), EQ(0.25, 0.4, -0.15), RV(1.0, 0.25, 0.6, 0.35)],
          M(4, 'wet-level', 0.4), M(2, 'GAIN', 0.3)),
        P('BALLAD', 'spacious and emotive', 'Presence, a slow stereo echo and a long hall. Handle brings up the echo. Shake lengthens the hall.',
          [S(), HP(0.08), EQ(0.7, 0.35, 0.25), DL(0.5, 0.35, 0.22, 0.45, 0.6, 0.3), RV(0.95, 0.4, 0.81, 0.3)],
          M(3, 'wet-level', 0.4), M(4, 'time', 0.09), LFO(3, 'lowpass-cutoff', 0.1, 'sine', 0.2)),
        P('HIGH DRAMA', 'harmonised and theatrical', 'A major third above you with a gentle vibrato, wide echoes and a hall. Handle hands the line to the harmony. Shake feeds the echoes.',
          [S(), HP(0.1), HA(0.85, 1.26), EQ(0.75, 0.3, 0.3), DL(0.34, 0.34, 0.28, 0.15, 0.65, 0.35), RV(0.9, 0.45, 0.85, 0.35)],
          M(2, 'dry-level', -0.45), M(4, 'echo', 0.3), LFO(2, 'pitch', 0.008, 'sine', 0.5)),
        P('FINALE', 'extreme and enormous', 'An octave above, a little warmth, long echoes and the biggest hall. Handle opens the hall all the way. Shake lets the octave take the lead.',
          [S(), HP(0.1), HA(0.8, 2.0), DI(3.0, 0.8, 0.2, 0.2), DL(0.68, 0.6, 0.35, 0.2, 0.7, 0.4), RV(0.85, 0.65, 0.9, 0.4)],
          M(5, 'wet-level', 0.3), M(2, 'dry-level', -0.6), LFO(4, 'time', 0.02, 'sine', 0.2))
      ],
      performance: {
        approach: 'Work the distance: 5 cm for quiet lines, 20 cm for belts. The Diva rewards dynamics.',
        delivery: 'Sing out with real pitch and phrasing. Hold the long notes; that is where the echoes and harmony shine.',
        handle: 'In High Drama the handle lowers your voice so the third above carries the note: a two-voice moment from one singer.',
        shake: 'In Finale a shake hands the melody to the octave voice for one dramatic note.',
        switching: 'Spotlight for verses, Ballad for slow sections, High Drama for choruses, Finale for the last chorus.',
        transitions: 'Hold the last note of a chorus, switch on the breath after it, and come in big.',
        scenarios: ['House diva vocal over a piano break', 'Pop ballad in a live set', 'Gospel-style call with a harmony answer'],
        exercises: [{ t: 'Three dynamics', d: 'Sing one line three times in Ballad: whisper, normal, belt. Change your distance each time.' }, { t: 'Third above', d: 'In High Drama, sing a scale slowly and listen to the major third follow you.' }],
        beginner: 'Spotlight is a polished vocal on anything. Use it like you would a nice studio chain.',
        advanced: 'Combine Finale’s shake and handle: hand the note to the octave voice and open the hall at the same moment.',
        anyGenre: 'Spotlight is ideal for any genre’s lead vocal; Ballad suits jazz, country and musical theatre.'
      },
      samples: [
        { title: 'Piano chord', desc: 'One rich piano or Rhodes chord.', how: 'Play it with sustain and let it ring.', mode: 'oneshot', len: '3 s' },
        { title: 'String swell', desc: 'A slow string or pad swell from a keyboard.', how: 'Fade in over 2 seconds and hold.', mode: 'hold', len: '4 s' },
        { title: 'Harp glissando', desc: 'A harp or zither glissando (or a keyboard harp sound).', how: 'One sweep up, dry.', mode: 'oneshot', len: '2 s' },
        { title: 'Champagne cork', desc: 'A bottle uncorked with a pop and fizz.', how: 'Record close; the moment before the party.', mode: 'oneshot', len: '1–2 s' }
      ],
      notes: ['High Drama’s HARMONY pitch 1.26 is a major third up (four semitones). The harmony follows your pitch, it doesn’t correct it.', 'Spotlight has no lfo on purpose: a lead vocal should be steady.'],
      evolve: {
        transformation: { desc: 'Bigger stage, bigger sound: wider rooms, more harmony, more shine.', perf: 'Sing more dynamically. The Diva answers every swell.', set: { space: 'vast', wet: 20 } },
        transcendence: { desc: 'Stadium encore: a luminous octave voice, endless hall and drive on the high notes.', perf: 'Belt the last chorus from 20 cm away and let the shake land the final note.', set: { space: 'vast', texture: 'ethereal', aggression: 30 } }
      },
      academy: ['vocal-voice-types', 'vocal-fx-reverb', 'managing-signal-levels']
    },
    {
      id: 'mc', name: 'The MC', difficulty: 'intermediate',
      tagline: 'Rewind. Run it again.',
      description: 'Aggressive, commanding and rhythmic: a voice for the front of the dance.',
      extended: 'The MC is built for hosting a crowd at 170 bpm: a clear, forward voice with echo throws on the beat, a call-and-response octave double that flips above you on a shake, heavy pressure for drops, and a full soundclash chain with spring reverb and dub echoes. The echoes run free: at other tempos they become syncopation rather than a lock.',
      traits: ['aggressive', 'commanding', 'rhythmic'], genres: ['drum & bass', 'jungle', 'grime', 'hip-hop', 'dancehall'],
      art: { glyph: 'mouth', hue: 344, seed: 59 },
      presets: [
        P('MIC CHECK', 'clear and forward', 'A forward voice with a little edge and an eighth-note throw (170 bpm). Handle throws the echo. Shake adds edge.',
          [S(), HP(0.12), EQ(0.6, 0.45, 0.35), DI(3.0, 0.8, 0.2, 0.2), DL(0.176, 0.2, 0.12, 0.2, 0.55, 0.35)],
          M(4, 'wet-level', 0.45), M(3, 'mix', 0.4)),
        P('CALL AND RESPONSE', 'doubled and commanding', 'An octave-down double with grit and quarter echoes. Handle throws the echo. Shake flips the double above you.',
          [S(), HP(0.1), HA(1.0, 0.5), DI(6.0, 0.7, 0.15, 0.3), DL(0.353, 0.45, 0.25, 0.35, 0.55, 0.3)],
          M(4, 'wet-level', 0.45), M(2, 'pitch', 1.0), LFO(4, 'lowpass-cutoff', 0.15, 'sine', 0.35)),
        P('PRESSURE', 'heavy and driving', 'Low-end weight, real drive and a filter pumping at 170 bpm. Handle drives harder. Shake opens the filter.',
          [S(), HP(0.08), EQ(0.2, 0.4, 0.4), DI(14.0, 0.6, 0.1, 0.5), LP(0.75)],
          M(3, 'amount', 22.0), M(4, 'cutoff', 0.25), LFO(4, 'cutoff', 0.12, 'square', 2.83)),
        P('SOUNDCLASH', 'extreme and dubwise', 'A driven, band-limited voice with a hum, dub echoes and a spring room. Handle feeds the dub echo. Shake splashes the spring.',
          [S(), HP(0.3), DI(20.0, 0.5, 0.3, 0.6), RI(70.0, 0.2), LP(0.55), DL(0.353, 0.49, 0.35, 0.15, 0.45, 0.3), RV(1.0, 0.2, 0.55, 0.3, 0.7)],
          M(5, 'echo', 0.15), M(6, 'wet-level', 0.6), LFO(4, 'cutoff', 0.2, 'random', 5.67))
      ],
      performance: {
        approach: 'Very close, 2–3 cm, cupping nothing: keep the grille clear. MC delivery needs proximity and control.',
        delivery: 'On the beat, with breath control. Short phrases, hype words, and space for the echo to answer.',
        handle: 'In Mic Check and Call and Response the handle is an echo throw: punch it on the last word of a bar.',
        shake: 'In Call and Response a shake flips the octave-down double to a fifth above: a hype moment.',
        switching: 'Mic Check for hosting, Call and Response for crowd calls, Pressure for drops, Soundclash for the reload.',
        transitions: 'Call a rewind in Soundclash with the handle in, then switch to Mic Check as the track restarts.',
        scenarios: ['Drum & bass MC over a DJ set', 'Grime bars with a hype double', 'Dancehall soundclash hosting'],
        exercises: [{ t: 'Throw on the four', d: 'In Mic Check at 170 bpm, throw the echo on the last word of every fourth bar.' }, { t: 'Call, response', d: 'Call a phrase dry, then shake on the response in Call and Response. Repeat for a minute.' }],
        beginner: 'Mic Check is clean and loud. Learn the handle throw first.',
        advanced: 'In Soundclash, ride the echo feedback with the handle so dub repeats build and fall between your bars.',
        anyGenre: 'Mic Check is a strong hip-hop and rock-rap vocal; Call and Response gives punk choruses a gang double.'
      },
      samples: [
        { title: 'Vinyl scratch', desc: 'A record scratched back and forth.', how: 'Two baby scratches on any record, close to the speaker.', mode: 'oneshot', len: '1 s' },
        { title: 'Tape spin-back', desc: 'A cassette or reel spun backwards, or a turntable stopped by hand.', how: 'Record the mechanism directly.', mode: 'oneshot', len: '1–2 s' },
        { title: 'Toy siren', desc: 'A toy or bike siren wail.', how: 'Record one up-and-down cycle.', mode: 'hold', len: '2 s' },
        { title: 'Clap stack', desc: 'Several hand claps layered on one beat.', how: 'Clap once, record three takes, and stack them in an editor.', mode: 'oneshot', len: '1 s' }
      ],
      notes: ['Times are at 170 bpm: 0.176 s is an eighth, 0.353 a quarter; 2.83 Hz is the beat rate. Free-running, no tempo sync.', 'Call and Response’s shake moves HARMONY pitch from 0.5 to 1.5: from an octave below to a fifth above.'],
      evolve: {
        transformation: { desc: 'The dance heats up: harder drive, tighter echoes and a filter that pumps on its own.', perf: 'Ride the beat harder; fewer words, more attack.', set: { movement: 'pulsing', rhythm: -40, aggression: 40 } },
        transcendence: { desc: 'Full soundclash mode: distorted, broadcast and dubbed out.', perf: 'Short hype calls only, with the shake as the reload.', set: { texture: 'broadcast', aggression: 70, rhythm: -30 } }
      },
      academy: ['dnb-mic-performance', 'dnb-call-and-response', 'dnb-pirate-radio-voice']
    }
  ]);
})(typeof self !== 'undefined' ? self : this);
