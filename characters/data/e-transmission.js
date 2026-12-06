/* VOCAL CHARACTER LIBRARY · E · The Transmission Collection */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  const { S, HP, LP, EQ, DI, HA, RI, SS, DL, RV, M, LFO, TO_LFO, P } = V.B;

  V.addCharacters('transmission', [
    {
      id: 'numbers-station', name: 'The Numbers Station', difficulty: 'advanced',
      tagline: 'Seven. Four. Nine. Repeat.',
      description: 'Cryptic and mysterious: a shortwave voice reading codes to nobody you know.',
      extended: 'The Numbers Station is a radio you shouldn’t be listening to. A shortwave band, a carrier that drifts slightly out of tune, a beeping tone under the voice, and echoes that repeat each digit back. It is rated advanced because it is a delivery character: it only works if you perform it flat, precise and patient.',
      traits: ['cryptic', 'mysterious', 'repetitive'], genres: ['experimental', 'dark ambient', 'spoken word', 'IDM'],
      art: { glyph: 'dial', hue: 226, seed: 61 },
      presets: [
        P('CALL SIGN', 'subtle and mistuned', 'A shortwave band with a carrier that slowly drifts out of tune. Handle narrows the band. Shake detunes the station.',
          [S(), HP(0.3), SS(3.0), LP(0.5), RV(1.0, 0.15, 0.4, 0.4)],
          M(3, 'cutoff', -0.2), M(2, 'frequency', 25.0), LFO(2, 'frequency', 2.0, 'sine', 0.2)),
        P('CIPHER', 'coded and repeating', 'A pulsing tone beneath the voice and echoes that repeat each digit. Handle brings up the tone. Shake keeps the digits repeating.',
          [S(), HP(0.28), RI(880.0, 0.18), LP(0.5), DL(0.6, 0.35, 0.25, 0.1, 0.35, 0.4)],
          M(2, 'mix', 0.45), M(4, 'echo', 0.35), LFO(2, 'mix', 0.15, 'square', 1.0)),
        P('SHORTWAVE NIGHT', 'fading and distant', 'Shifted and driven, fading in and out at random from a distant tower. Handle drags the tuning. Shake opens the night air.',
          [S(), HP(0.35), SS(-7.0), DI(6.0, 0.45, 0.35, 0.4), LP(0.45), RV(0.9, 0.35, 0.85, 0.45)],
          M(2, 'frequency', -30.0), M(5, 'wet-level', 0.45), LFO(4, 'cutoff', 0.15, 'random', 2.5)),
        P('LAST BROADCAST', 'extreme and decaying', 'A wandering shift, a ringing carrier, crushed drive and long echoes. Handle opens the band. Shake feeds the echoes.',
          [S(), HP(0.4), SS(45.0), RI(1200.0, 0.25), DI(18.0, 0.4, 0.4, 0.6), DL(0.9, 0.49, 0.4, 0.15, 0.3, 0.45), LP(0.4)],
          M(6, 'cutoff', 0.5), M(5, 'echo', 0.15), LFO(2, 'frequency', 40.0, 'random', 3.0))
      ],
      performance: {
        approach: '5–8 cm, steady. Radio voices are compressed and close.',
        delivery: 'Flat, slow and exact. Numbers, letters, call signs. Leave a full second between items so Cipher’s echoes can repeat them.',
        handle: 'In Call Sign the handle narrows the band: push it on the final number of a sequence so it fades.',
        shake: 'In Call Sign a shake detunes the station by 25 Hz: a burst of interference.',
        switching: 'Call Sign to open, Cipher for the codes, Shortwave Night for atmosphere, Last Broadcast to close.',
        transitions: 'Stop speaking, wait for Cipher’s echoes to finish, then switch.',
        scenarios: ['Spoken-word interlude in an ambient set', 'IDM track with coded vocals', 'Sound installation playing on loop'],
        exercises: [{ t: 'Counting down', d: 'Count from ten to zero in Cipher, one number every two seconds, without changing your pitch.' }, { t: 'Lost signal', d: 'Read a short message in Shortwave Night and let the random filter decide which words get through.' }],
        beginner: 'Call Sign with a list of numbers is the whole idea.',
        advanced: 'In Last Broadcast, use the handle to open the band only for the important words in a sequence.',
        anyGenre: 'Call Sign is a subtle vintage-radio vocal for indie and electronica; Cipher adds a spy-film feel to spoken intros.'
      },
      samples: [
        { title: 'Shortwave tuning whistle', desc: 'A shortwave or AM radio tuned between stations: whistles and static.', how: 'Record the speaker close; one slow tune across a station.', mode: 'oneshot', len: '3 s' },
        { title: 'Morse beeps', desc: 'A short sequence of morse-style beeps.', how: 'Generate a 700 Hz tone in an editor and cut it into dots and dashes.', mode: 'oneshot', len: '2 s' },
        { title: 'Interval chime', desc: 'Three music-box or glockenspiel notes, like a station’s interval signal.', how: 'Play them slowly, dry.', mode: 'hold', len: '3 s' },
        { title: 'Static bed', desc: 'Steady shortwave noise to sit under your performance.', how: 'Record 6 s of an untuned station so it loops.', mode: 'startstop', len: '6 s' }
      ],
      notes: ['Call Sign’s SSB at 3 Hz is a tiny shift with an lfo of ±2 Hz: the voice wavers like a mistuned receiver.', 'Last Broadcast is 7 blocks, inside the library’s 8-block limit.'],
      evolve: {
        transformation: { desc: 'The signal destabilises: the tuning wanders further and the codes begin to repeat on their own.', perf: 'Slower still. Let the echoes become the message.', set: { movement: 'glitchy', rhythm: 40 } },
        transcendence: { desc: 'The station goes dark: a ringing, crushed carrier in an empty sky.', perf: 'One number per bar, then silence.', set: { texture: 'metallic', space: 'vast', experimental: 90 } }
      },
      academy: ['vocal-fx-radio', 'vocal-character-texture', 'ex-three-minute-sound-experiment']
    },
    {
      id: 'operator', name: 'The Operator', difficulty: 'beginner',
      tagline: 'Hold the line. I’m putting you through.',
      description: 'Telephone-like and intimate: a voice close to your ear and very far away.',
      extended: 'The Operator is the telephone voice, done several ways. A clean landline band, a long-distance call with line echo, a crossed line where a second caller is almost you, and a dropping connection. It is a beginner character because the band-limit is so clear: anything you say through it sounds like it arrived on a line.',
      traits: ['telephone', 'intimate', 'nostalgic'], genres: ['indie', 'lo-fi', 'hip-hop', 'singer-songwriter'],
      art: { glyph: 'handset', hue: 236, seed: 67 },
      presets: [
        P('LINE ONE', 'clean and close', 'A clean landline band with a nasal push. Handle pushes the mids. Shake thins the line.',
          [S(), HP(0.42), LP(0.48), EQ(0.55, 0.5, 0.3)],
          M(3, 'GAIN', 0.4), M(1, 'cutoff', 0.2)),
        P('LONG DISTANCE', 'distant and warm', 'A slightly driven line with a faint wobble and a line echo. Handle brings up the echo. Shake roughens the line.',
          [S(), HP(0.4), LP(0.45), DI(3.0, 0.45, 0.4, 0.25), DL(0.28, 0.2, 0.15, 0.0, 0.4, 0.45)],
          M(4, 'wet-level', 0.4), M(3, 'amount', 12.0), LFO(2, 'cutoff', 0.04, 'sine', 1.5)),
        P('CROSSED WIRES', 'uncanny and doubled', 'A second caller a semitone down, a faint line tone and short echoes. Handle drops the other caller an octave. Shake brings up the tone.',
          [S(), HP(0.42), RI(425.0, 0.12), HA(1.0, 0.94), LP(0.45), DL(0.06, 0.3, 0.2, 0.5, 0.45, 0.45)],
          M(3, 'pitch', -0.44), M(2, 'mix', 0.4), LFO(3, 'pitch', 0.02, 'random', 1.2)),
        P('DISCONNECTED', 'extreme and dropping', 'A crushed line that cuts in and out, a whine and echoes. Handle closes the line down. Shake brings up the whine.',
          [S(), HP(0.45), DI(15.0, 0.4, 0.45, 0.55), RI(2600.0, 0.2), LP(0.42), DL(0.5, 0.55, 0.35, 0.25, 0.35, 0.45)],
          M(4, 'cutoff', -0.3), M(3, 'mix', 0.5), LFO(2, 'mix', 0.25, 'square', 3.5))
      ],
      performance: {
        approach: 'Close, 3–5 cm, like a handset against your face.',
        delivery: 'Conversational and intimate. Speak or sing as if one person is listening on the other end.',
        handle: 'In Crossed Wires the handle drops the second caller from a semitone below to an octave below: a stranger joining the call.',
        shake: 'In Line One a shake thins the line further, like a bad connection for a moment.',
        switching: 'Line One for verses, Long Distance for choruses, Crossed Wires for a bridge, Disconnected to end the call.',
        transitions: 'Go from Long Distance to Disconnected mid-word for a dropped call.',
        scenarios: ['Indie verse sung "down the phone"', 'Lo-fi hip-hop hook', 'Theatre or podcast phone-call scene'],
        exercises: [{ t: 'One side of a call', d: 'Improvise one side of a phone call for a minute in Line One, leaving pauses for the other person.' }, { t: 'Dropping out', d: 'Sing a chorus in Disconnected and use the handle to close the line on the last word.' }],
        beginner: 'Line One is foolproof. Try it on any lyric.',
        advanced: 'Use Crossed Wires for a duet with yourself: sing a line, then push the handle for the "other caller" to answer.',
        anyGenre: 'Line One is a classic telephone vocal for rock, pop and hip-hop intros.'
      },
      samples: [
        { title: 'Dial tone', desc: 'A steady dial tone.', how: 'Generate 350 Hz + 440 Hz together in an editor, or record a real landline.', mode: 'startstop', len: '4 s' },
        { title: 'Rotary dial', desc: 'A rotary phone dialling one number: click-whirr.', how: 'Record close; one digit.', mode: 'oneshot', len: '2 s' },
        { title: 'Old ringtone', desc: 'A bell telephone ringing twice.', how: 'Record from across the room for some space.', mode: 'oneshot', len: '3 s' },
        { title: 'Engaged tone', desc: 'The busy signal: beep, beep, beep.', how: 'Generate a 425 Hz tone switching on and off every half second.', mode: 'hold', len: '3 s' }
      ],
      notes: ['Line One is the classic telephone band: HIGHPASS 0.42 and LOWPASS 0.48 leave mostly the mid-range.', 'Crossed Wires’ HARMONY pitch 0.94 is about a semitone down; the handle takes it to 0.5, an octave down.'],
      evolve: {
        transformation: { desc: 'The line gets worse: more crackle, more drift, a connection that keeps nearly failing.', perf: 'Speak as if you’re not sure anyone is still there.', set: { movement: 'glitchy', texture: 'broadcast' } },
        transcendence: { desc: 'A call from very far away: crushed, ringing and echoing down an empty line.', perf: 'Short sentences, long gaps. "Hello?" is enough.', set: { texture: 'distorted', rhythm: 40, wet: 30 } }
      },
      academy: ['vocal-fx-radio', 'vocal-fx-filter', 'dry-and-processed']
    },
    {
      id: 'archivist', name: 'The Archivist', difficulty: 'beginner',
      tagline: 'Found in a box in the attic. Still playing.',
      description: 'Aged and recorded: a voice that has been on tape, on wax and on the shelf for decades.',
      extended: 'The Archivist ages your voice. A small, warm room like a field recorder, a tape machine with flutter and slapback, an acoustic wax cylinder with its honking horn, and a faded memory where your voice wobbles and dissolves into echoes. It is warm and forgiving: a quick way to make anything sound like it has a history.',
      traits: ['aged', 'recorded', 'warm'], genres: ['lo-fi', 'folk', 'hip-hop', 'hauntology'],
      art: { glyph: 'reel', hue: 34, seed: 71 },
      presets: [
        P('FIELD NOTES', 'warm and small', 'A softly saturated voice in a small room, like a portable recorder. Handle dulls the top. Shake warms it.',
          [S(), HP(0.1), DI(2.0, 0.65, 0.05, 0.2), LP(0.72), RV(1.0, 0.15, 0.3, 0.2)],
          M(3, 'cutoff', -0.3), M(2, 'mix', 0.35), LFO(3, 'cutoff', 0.03, 'sine', 0.3)),
        P('REEL TO REEL', 'tape and flutter', 'Tape saturation, flutter and a slapback echo. Handle slows the tape. Shake feeds the slapback.',
          [S(), HP(0.08), HA(0.0, 1.0), DI(4.0, 0.6, 0.05, 0.3), LP(0.62), DL(0.13, 0.15, 0.2, 0.2, 0.45, 0.1)],
          M(2, 'pitch', -0.1), M(5, 'echo', 0.4), LFO(2, 'pitch', 0.012, 'sine', 0.9)),
        P('WAX CYLINDER', 'acoustic and honking', 'A narrow, horn-like band with crackling drive. Handle drives the stylus harder. Shake muffles it.',
          [S(), HP(0.38), DI(10.0, 0.35, 0.4, 0.5), EQ(0.6, 0.6, 0.4), LP(0.38)],
          M(2, 'amount', 18.0), M(4, 'cutoff', -0.2), LFO(3, 'CUTOFF', 0.05, 'sine', 1.3)),
        P('FADED MEMORY', 'extreme and dissolving', 'A wobbling, worn voice almost replaced by its own echoes and a faded room. Handle lets it fade away. Shake feeds the echoes.',
          [S(), HP(0.2), HA(0.2, 1.0), DI(7.0, 0.4, 0.15, 0.45), LP(0.4), DL(0.45, 0.42, 0.35, 0.15, 0.3, 0.15, 0.8), RV(0.8, 0.45, 0.8, 0.2)],
          M(6, 'dry-level', -0.5), M(5, 'echo', 0.22), LFO(2, 'pitch', 0.035, 'sine', 0.25))
      ],
      performance: {
        approach: '10 cm. The Archivist adds its own colour, so a normal distance is fine.',
        delivery: 'Unhurried, a little formal, like a recording made for someone in the future. Old songs and spoken memories suit it.',
        handle: 'In Reel to Reel the handle slows the tape: the pitch sags as you push. Use it like a tape stop at the end of a phrase.',
        shake: 'In Reel to Reel a shake makes the slapback repeat more: an old echo unit getting excited.',
        switching: 'Field Notes or Reel to Reel for most material, Wax Cylinder for a single old-time verse, Faded Memory to end.',
        transitions: 'Switch from Wax Cylinder back to Reel to Reel to feel like jumping forward fifty years.',
        scenarios: ['Lo-fi hip-hop vocal sample', 'Folk song recorded "in the past"', 'Hauntology piece with a narrator'],
        exercises: [{ t: 'Time travel', d: 'Sing one verse in each of the four presets and decide what decade each one sounds like.' }, { t: 'Tape stop', d: 'In Reel to Reel, end each line with a slow handle push.' }],
        beginner: 'Field Notes and Reel to Reel are warm and safe for any voice.',
        advanced: 'In Faded Memory, push the handle gradually through a whole verse so the voice disappears into the echo by the end.',
        anyGenre: 'Reel to Reel suits soul, jazz and blues; Wax Cylinder is a fun intro for swing and ragtime.'
      },
      samples: [
        { title: 'Vinyl crackle loop', desc: 'The run-out groove of a record: crackle and pops.', how: 'Record 6 s of the run-out from the speaker; it loops.', mode: 'startstop', len: '6 s' },
        { title: 'Projector rattle', desc: 'A film projector or slide projector running.', how: 'Record 4 s close; or a sewing machine at low speed.', mode: 'hold', len: '4 s' },
        { title: 'Cassette hiss and click', desc: 'A cassette inserted, the door shut and play pressed.', how: 'One take, close to the deck.', mode: 'oneshot', len: '2 s' },
        { title: 'Page turn', desc: 'A page turned in an old book.', how: 'Close and slow, in a quiet room.', mode: 'oneshot', len: '1 s' }
      ],
      notes: ['Reel to Reel uses HARMONY at dry-level 0 and pitch 1.0 so the lfo on pitch becomes tape flutter (about 0.9 Hz).', 'Wax Cylinder’s narrow band (highpass 0.38, lowpass 0.38) plus a mid boost imitates an acoustic horn.'],
      evolve: {
        transformation: { desc: 'The tape stretches: more flutter, more hiss, a longer slap and a slightly darker room.', perf: 'Sing more slowly and let the wobble shape the phrasing.', set: { movement: 'drifting', texture: 'broadcast', rhythm: 25 } },
        transcendence: { desc: 'The last copy: warped, dusty and dissolving into the room it was found in.', perf: 'Hum a tune you half remember.', set: { space: 'vast', wet: 45, aggression: -30 } }
      },
      academy: ['vocal-fx-lofi-experimental', 'recording-processed-vocal', 'vocal-fx-delay']
    },
    {
      id: 'lost-frequency', name: 'The Lost Frequency', difficulty: 'advanced',
      tagline: 'Somewhere between stations, a voice is still singing.',
      description: 'Unstable and atmospheric: tuning, drifting and haunting the space between signals.',
      extended: 'The Lost Frequency lives in the gap between stations. Tiny frequency shifts that drift, a narrow band that sweeps slowly through the spectrum, ghostly flutter, and in Between Stations a heterodyne whistle and a handle that speeds up its own wandering. Advanced because it moves constantly: you sing into an instrument that is already playing.',
      traits: ['unstable', 'atmospheric', 'drifting'], genres: ['ambient', 'hauntology', 'shoegaze', 'experimental'],
      art: { glyph: 'wave', hue: 244, seed: 73 },
      presets: [
        P('TUNING', 'subtle and wavering', 'A voice gently drifting in and out of tune in a soft room. Handle softens the band. Shake swoops the tuning.',
          [S(), HP(0.2), SS(1.5), LP(0.65), RV(0.95, 0.25, 0.6, 0.3)],
          M(3, 'cutoff', -0.3), M(2, 'frequency', 40.0), LFO(2, 'frequency', 1.2, 'sine', 0.15)),
        P('DRIFTING BAND', 'sweeping and atmospheric', 'A narrow band that sweeps slowly through your voice, with wide echoes. Handle brings up the echoes. Shake sharpens the band.',
          [S(), HP(0.25), EQ(0.5, 0.75, 0.5), LP(0.6), DL(0.5, 0.45, 0.28, 0.35, 0.4, 0.3)],
          M(4, 'wet-level', 0.4), M(2, 'GAIN', 0.45), LFO(2, 'CUTOFF', 0.3, 'sine', 0.1)),
        P('SIGNAL GHOSTS', 'flickering and haunted', 'A wandering shift, a slow flutter, long echoes and a room. Handle opens the room. Shake deepens the flutter.',
          [S(), HP(0.22), SS(-12.0), RI(4.5, 0.3), DL(0.66, 0.55, 0.35, 0.25, 0.35, 0.3), RV(0.85, 0.45, 0.9, 0.3)],
          M(5, 'wet-level', 0.45), M(3, 'mix', 0.45), LFO(2, 'frequency', 10.0, 'random', 1.0)),
        P('BETWEEN STATIONS', 'extreme and lost', 'A heterodyne whistle, a wandering shift, drive and a vast room. Handle speeds up the wandering. Shake brings up the drive.',
          [S(), HP(0.3), SS(70.0), DI(12.0, 0.45, 0.3, 0.45), RI(6000.0, 0.15), LP(0.5), RV(0.7, 0.6, 0.9, 0.35)],
          TO_LFO(5.0), M(3, 'mix', 0.5), LFO(2, 'frequency', 60.0, 'random', 0.7))
      ],
      performance: {
        approach: '10–15 cm, steady. The movement is in the effect; keep your position constant.',
        delivery: 'Sustained, soft singing or slow speech. Long notes let you hear the drift; fast words get lost in it.',
        handle: 'In Between Stations the handle speeds up the lfo: from a slow drift to a frantic search for signal.',
        shake: 'In Tuning a shake swoops the frequency shift by 40 Hz: a sudden glimpse of another station.',
        switching: 'Tuning and Drifting Band for most of a piece, Signal Ghosts for a haunted section, Between Stations for the end.',
        transitions: 'Hold a note through the switch: the drift makes it feel like the dial moved, not the preset.',
        scenarios: ['Shoegaze vocal sitting inside the guitars', 'Hauntology piece with half-heard melodies', 'Ambient improvisation over a drone'],
        exercises: [{ t: 'Find the station', d: 'In Between Stations, hold a note and use the handle to find a speed where the drift feels musical.' }, { t: 'Sweep listening', d: 'Hum one note for 30 seconds in Drifting Band and listen to the band move through it.' }],
        beginner: 'Start with Tuning on sustained notes, without the handle.',
        advanced: 'Combine Signal Ghosts’ shake and handle: open the room, then deepen the flutter on the last note.',
        anyGenre: 'Tuning gives folk and indie vocals a subtle analog drift; Drifting Band is a filter-sweep effect for electronic breakdowns.'
      },
      samples: [
        { title: 'FM static between stations', desc: 'The hiss and fragments between two FM stations.', how: 'Record 6 s with the dial slightly off a station so fragments come through.', mode: 'startstop', len: '6 s' },
        { title: 'Heterodyne whistle', desc: 'The rising whistle of an AM radio being tuned.', how: 'Turn the dial slowly near a station; record the whistle.', mode: 'oneshot', len: '2–3 s' },
        { title: 'Sine glide', desc: 'A slow theremin-like sine glide.', how: 'Any synth with portamento: glide between two notes over 3 s.', mode: 'hold', len: '3 s' },
        { title: 'Wind on a wire', desc: 'Wind droning through an antenna, fence wire or guitar string.', how: 'Record outdoors on a windy day, close to the wire.', mode: 'startstop', len: '6 s' }
      ],
      notes: ['RING at 4.5 Hz in Signal Ghosts is a slow amplitude flutter; RING at 6000 Hz in Between Stations is a faint whistle.', 'Between Stations’ handle targets the lfo speed (guide 7.9).'],
      evolve: {
        transformation: { desc: 'The drift widens: further out of tune, more ghosts and a dial that won’t stay still.', perf: 'Commit to long notes and let the instability sing.', set: { movement: 'glitchy', space: 'vast' } },
        transcendence: { desc: 'Lost entirely: a whistling, shifted voice in a cavern of static.', perf: 'Sing one note and turn the handle slowly for a minute.', set: { space: 'cavernous', texture: 'broadcast', experimental: 100 } }
      },
      academy: ['vocal-fx-pitch-modulation', 'lfo-behaviour', 'ex-sound-character-exploration']
    }
  ]);
})(typeof self !== 'undefined' ? self : this);
