/* 03 Vocal Performance + 04 Instrument Performance */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const ALL = ['all genres'];

  /* ───────────── VOCAL ───────────── */
  add(
  {
    id: 'vocal-voice-types', cat: 'vocal', title: 'Voices: speaking, singing, rapping, beatboxing',
    desc: 'How different ways of using your voice hit the mic and its effects, and how to hold it for each.',
    difficulty: 'beginner', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'live'], effects: [],
    learn: ['Adjust distance and angle for each voice type', 'Match effect intensity to how much the words matter', 'Keep your hand free for the handle'],
    need: ['Your FX-Mic', 'A slot with gentle space or echo'],
    sections: [
      { h: 'Spoken word and poetry', p: ['Words are the point. Use short space and light echo; push the handle only on the lines you want to linger.'] },
      { h: 'Singing', p: ['Sustained notes let reverb and delay bloom. Back off the mic a little on loud notes so the lo-fi character doesn’t crack in a way you didn’t choose.'] },
      { h: 'Rap', p: ['Rhythm and consonants carry it. Keep the main verse mostly dry and use the handle for ad-lib throws and the last word of a bar.'] },
      { h: 'Vocal percussion and beatboxing', p: ['Plosives are loud and close. Try distortion and filters for weight, and short delays for rhythm. Watch your levels: kicks and snares from the mouth peak hard.'] },
      { h: 'Background vocals', p: ['Hums, oohs and breaths sit well in heavy reverb or HARMONY. They don’t need to be understood, so you can process them far more.'] },
      { h: 'Holding the mic', list: ['Keep your fingers clear of the grille.', 'Find a grip where your thumb reaches white and grey without shifting your hand on the handle.', 'Same distance every time: your effects will behave the same every time.'] }
    ],
    tryit: { steps: ['Say, sing, rap and beatbox the same four-word phrase on one slot.', 'Notice which one the slot suits best.'] },
    mistakes: ['Eating the mic on every word. Distance is a control too.', 'Processing the most important lyric the hardest.'],
    tools: [], related: ['vocal-character-texture', 'vocal-layering-atmosphere', 'ex-dynamic-vocal-space'], next: 'vocal-character-texture'
  },
  {
    id: 'vocal-character-texture', cat: 'vocal', title: 'Character voices and vocal textures',
    desc: 'Monsters, radios, robots, ghosts and choirs from the documented blocks.',
    difficulty: 'intermediate', duration: 20, genres: ALL, equipment: ['EP-2350'], perf: ['vocals'], effects: ['pitch', 'ring/ssb', 'distortion', 'filter'],
    learn: ['Build character voices from real blocks', 'Combine performance and processing', 'Know which characters need extra gear'],
    need: ['The Forge', 'Your mic'],
    sections: [
      { h: 'Recipes using native blocks', list: [
        N('**Giant:** HARMONY `pitch` 0.5, `dry-level` low, into LOWPASS. Speak slowly.'),
        N('**Small creature:** HARMONY `pitch` 1.5–2.0, low `dry-level`. Speak fast.'),
        N('**Robot:** RING with `frequency` low hundreds, `mix` around 0.5. Speak in a monotone.'),
        N('**Alien / detuned:** SSB with a small `frequency` shift, so your voice goes inharmonic.'),
        N('**Ghost:** HIGHPASS, then REVERB with high `wet-level` and low `dry-level`. Whisper.'),
        N('**Demon:** HARMONY 0.5 with `dry-level` up so both voices sound, into DIST.')
      ]},
      { h: 'Performance does half the work', p: ['A whisper through reverb is creepier than a shout through reverb. Change how you speak, not just the settings.'] },
      { h: 'Characters that need more', list: [X('Real formant shifting, vocoding to a synth carrier and auto-tune style correction are not documented features. Do these in a DAW or a dedicated pedal after the mic.')] }
    ],
    tryit: { steps: ['Build two characters from the list into two slots.', 'Perform a short dialogue between them, switching with orange.'], tool: 'forge' },
    mistakes: ['Pitch so extreme the words vanish.', 'Forgetting to change your delivery to suit the character.'],
    tools: ['forge'], related: ['ex-character-transformation', 'vocal-fx-pitch-modulation'], next: 'vocal-layering-atmosphere'
  },
  {
    id: 'vocal-layering-atmosphere', cat: 'vocal', title: 'Vocal layering and atmosphere',
    desc: 'Make one voice sound like several, or like a space, live and in recording.',
    difficulty: 'intermediate', duration: 20, genres: ALL, equipment: ['EP-2350', 'recorder'], perf: ['vocals', 'studio'], effects: ['reverb', 'delay', 'pitch'],
    learn: ['Use HARMONY and DELAY to thicken one voice live', 'Layer takes in recording', 'Build atmosphere under a performance'],
    need: ['Your mic', E('For multi-take layering: a DAW, looper or multitrack recorder')],
    sections: [
      { h: 'Layering live, in the mic', list: [N('HARMONY with `dry-level` up gives two voices at once, an interval apart.'), N('A short DELAY with `cross-feed` spreads repeats across the stereo field.'), N('A startstop sample of your own hum or drone can sit under everything.')] },
      { h: 'Layering in recording', list: [E('Record a lead take dry or lightly processed, then a second take on a heavy slot, then a third of whispers. Stack them in your DAW.'), E('A looper pedal after the mic gives live layers. The mic itself does not loop your voice.')] },
      { h: 'Atmosphere', p: ['Long reverb, low-passed delay and breaths. Keep the main vocal on a lighter slot and save the atmosphere slot for intros, outros and gaps.'] }
    ],
    tryit: { steps: ['Record a hum on a heavy reverb slot.', 'Load it as a startstop sample with Sample Forge.', 'Start it and sing over it.'], tool: 'sampleforge' },
    mistakes: ['Every layer in the same frequency range. Filter some high, some low.'],
    tools: ['sampleforge'], related: ['ex-building-vocal-atmosphere', 'genre-ambient-drone'], next: 'vocal-fx-reverb'
  },
  {
    id: 'vocal-fx-reverb', cat: 'vocal', title: 'Reverb and spring on vocals',
    desc: 'Space without mud: room size, wet/dry balance and moving reverb.',
    difficulty: 'beginner', duration: 12, genres: ALL, equipment: ['EP-2350'], perf: ['vocals'], effects: ['reverb'],
    learn: ['Set REVERB and SPRING for clarity', 'Move space with the handle', 'Clean up reverb with filters'],
    need: ['Forge or a slot with reverb'],
    sections: [
      { h: 'Settings', list: [N('REVERB: `dry-level`, `wet-level`, `time` (0–1). Once per chain.'), N('SPRING: `spring-mix`, `highpass-cutoff`. A twangy, retro space.')] },
      { h: 'Clarity', list: ['Keep `dry-level` high and `wet-level` modest for lead vocals.', N('Put HIGHPASS before REVERB so low rumble doesn’t become a muddy cloud.'), 'Short `time` for fast lyrics, long for sustained notes.'] },
      { h: 'Movement', p: [N('Map the handle to `wet-level`: rest is close and clear, push is huge. Hands Up (House Music) and Spring Exit (DJ Booth) do this.')] }
    ],
    tryit: { steps: ['Say a line close and dry, then the same line with the handle pushed on the last word only.'] },
    mistakes: ['Reverb on everything all the time. It pushes you to the back of the mix.'],
    tools: ['forge'], related: ['ex-dynamic-vocal-space', 'vocal-fx-delay'], next: 'vocal-fx-delay'
  },
  {
    id: 'vocal-fx-delay', cat: 'vocal', title: 'Delay on vocals',
    desc: 'Slapback, echo throws, dub tails and how to stop repeats burying the words.',
    difficulty: 'beginner', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'live'], effects: ['delay'],
    learn: ['Choose time and feedback for a style', 'Throw echoes on single words', 'Filter repeats to keep them behind you'],
    need: ['A slot with DELAY'],
    sections: [
      { h: 'The settings that matter', list: [N('`time` (0–1.1) sets the gap. Short is slapback, long is echo.'), N('`echo` is feedback: how many repeats. Near 1.0 it can build up and run away.'), N('`wet-level` / `dry-level` balance repeats against your voice.'), N('`lowpass-cutoff` / `highpass-cutoff` darken or thin the repeats so they sit behind you.'), N('`cross-feed` and `balance` shape the stereo spread.')] },
      { h: 'Three classic uses', list: ['**Slapback:** short time, one repeat. Rockabilly to boom-bap (Slapback Memory, lo-fi).', '**Echo throw:** wet-level on the handle. Push on the last word, release (Echo Throw, DJ Booth).', '**Dub tail:** high feedback, darker repeats, shake to splash (Midnight Dub, House Music).'] },
      { h: 'Timing', p: ['The guide gives `time` as 0–1.1 without units, so you cannot type a BPM. Set it by ear against your track and note the value that works for your tempo.'] }
    ],
    tryit: { steps: ['Speak a bar of four words. Throw only the fourth word.', 'Do it four times in a row, in time.'] },
    mistakes: ['Feedback near maximum with no plan to bring it down.', 'Bright repeats competing with your next line.'],
    tools: ['forge'], related: ['ex-controlled-echo', 'genre-house-disco'], next: 'vocal-fx-distortion'
  },
  {
    id: 'vocal-fx-distortion', cat: 'vocal', title: 'Distortion and grit on vocals',
    desc: 'From warmth to scream. Keeping words understandable while they burn.',
    difficulty: 'intermediate', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['vocals'], effects: ['distortion', 'filter'],
    learn: ['Set DIST amount and mix', 'Shape distortion with filters', 'Use parallel distortion'],
    need: ['A slot with DIST'],
    sections: [
      { h: 'Settings', list: [N('`amount` 0–40 is how hard it drives. `mix` blends it with the clean voice. Its own `lowpass-cutoff` and `highpass-cutoff` tame the result.')] },
      { h: 'Ranges by ear', list: ['Low amount, low mix: warmth and presence.', 'Medium amount, half mix: obvious grit, still clear.', 'High amount, full mix: destroyed. Save it for moments.'] },
      { h: 'Keep the words', list: [N('Lower `mix` keeps the clean voice in.'), N('Or use BUS routing: clean on BUS 1, distortion on BUS 2.'), N('A LOWPASS after DIST removes harsh fizz.')] }
    ],
    tryit: { steps: ['Map the handle to `amount`. Speak calmly at rest, push as you get louder.'], tool: 'forge' },
    mistakes: ['Distortion makes everything louder. Turn the mic volume down a little to compensate.'],
    tools: ['forge'], related: ['ex-controlled-distortion', 'bus-routing', 'genre-rock-metal'], next: 'vocal-fx-filter'
  },
  {
    id: 'vocal-fx-filter', cat: 'vocal', title: 'Filtering and EQ on vocals',
    desc: 'Sweeps, thin-outs, presence boosts and resonant peaks.',
    difficulty: 'beginner', duration: 12, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'live'], effects: ['filter', 'eq'],
    learn: ['Use LOWPASS and HIGHPASS as performance controls', 'Use EQUALISER for a peak or cut'],
    need: ['A slot with a filter'],
    sections: [
      { h: 'Settings', list: [N('LOWPASS and HIGHPASS have one setting each, `cutoff` 0–1.'), N('EQUALISER has `CUTOFF`, `Q` and `GAIN` (−1 to 1), uppercase.')] },
      { h: 'Uses', list: ['Handle on LOWPASS cutoff: “underwater” to clear and back.', 'Handle on HIGHPASS cutoff: thins you to a tiny voice for a breakdown (High Cut, DJ Booth).', 'EQUALISER with a narrow `Q` and positive `GAIN`: a resonant, nasal peak. Shake the `GAIN` for a squelch.'] }
    ],
    tryit: { steps: ['Sweep a LOWPASS from closed to open over one line.'] },
    mistakes: ['Big EQ boosts that raise the level into clipping.'],
    tools: ['forge'], related: ['vocal-fx-radio', 'creating-dynamic-transitions'], next: 'vocal-fx-radio'
  },
  {
    id: 'vocal-fx-radio', cat: 'vocal', title: 'Radio-style and telephone vocals',
    desc: 'The narrow, crunchy “transmission” sound built from filters and distortion.',
    difficulty: 'beginner', duration: 10, genres: ALL, equipment: ['EP-2350'], perf: ['vocals'], effects: ['filter', 'distortion'],
    learn: ['Build a band-limited voice', 'Add broken-radio movement'],
    need: ['The Forge'],
    sections: [
      { h: 'Recipe', code: '"list": [\n  { "effect": "SAMPLE" },\n  { "effect": "HIGHPASS", "cutoff": 0.45 },\n  { "effect": "DIST", "amount": 8.0, "mix": 0.5 },\n  { "effect": "LOWPASS", "cutoff": 0.45 }\n]' },
      { h: 'Make it move', list: [N('The guide’s own example, “BAD RECEPTION”, uses DIST then LOWPASS with the handle opening the filter: static that clears up when pushed.'), N('A `random` LFO on the LOWPASS cutoff gives a signal that keeps dropping out.')] }
    ],
    tryit: { steps: ['Build the recipe, then tune both cutoffs until it sounds like a phone in the next room.'], tool: 'forge' },
    mistakes: ['Cutoffs so tight nothing is left. Move them apart a little.'],
    tools: ['forge'], related: ['genre-hiphop-trap', 'vocal-fx-lofi-experimental'], next: 'vocal-fx-pitch-modulation'
  },
  {
    id: 'vocal-fx-pitch-modulation', cat: 'vocal', title: 'Pitch and modulation on vocals',
    desc: 'HARMONY, RING, SSB and LFOs: doubling, vibrato, robots and drift.',
    difficulty: 'intermediate', duration: 18, genres: ALL, equipment: ['EP-2350'], perf: ['vocals'], effects: ['pitch', 'ring/ssb', 'modulation'],
    learn: ['Use HARMONY for intervals and octaves', 'Use LFOs for vibrato and wow', 'Use RING and SSB for metallic tones'],
    need: ['The Forge'],
    sections: [
      { h: 'Pitch', list: [N('HARMONY `pitch` 0.5–2.0 is a ratio: 0.5 an octave down, 2.0 an octave up, 1.5 roughly a fifth up. `dry-level` keeps your own voice alongside.')] },
      { h: 'Modulation', list: [N('A slow sine LFO with small depth on HARMONY `pitch` gives vibrato or tape wow (Wow & Flutter, lo-fi).'), N('RING `frequency` makes bell and robot tones; sweep it with the handle.'), N('SSB shifts every frequency by the same amount, which makes voices inharmonic and alien. Small shifts are eerie, large ones are sci-fi.')] },
      { h: 'Not built in', list: [X('Chorus, flanger and phaser are not documented blocks. A pitch LFO plus a short delay gets you near; for the real thing, use a pedal or plug-in after the mic.')] }
    ],
    tryit: { steps: ['Make a slot with HARMONY 1.0 plus a tiny sine LFO on pitch. Find the depth where it stops sounding like vibrato and starts sounding seasick.'], tool: 'forge' },
    mistakes: ['Expecting HARMONY to correct pitch. It shifts, it doesn’t tune.'],
    tools: ['forge'], related: ['vocal-character-texture', 'lfo-behaviour'], next: 'vocal-fx-lofi-experimental'
  },
  {
    id: 'vocal-fx-lofi-experimental', cat: 'vocal', title: 'Lo-fi and experimental transformations',
    desc: 'Crushed, broken, tape-worn and unrecognisable voices.',
    difficulty: 'advanced', duration: 20, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'studio'], effects: ['distortion', 'ring/ssb', 'delay', 'modulation'],
    learn: ['Build lo-fi voices from native blocks', 'Use randomness on purpose', 'Know which transformations need a second pass'],
    need: ['The Forge'],
    sections: [
      { h: 'Native recipes', list: [N('**Worn tape:** HIGHPASS → DIST (low) → LOWPASS with a slow LFO on the lowpass (Tape Machine).'), N('**Crushed:** DIST high into RING, random LFO on RING frequency (Bit Crusher, Digital Decay).'), N('**Stutter:** short DELAY, square LFO on `wet-level` (Glitch Repeat).'), N('**Melting:** HARMONY with handle bending `pitch` down, into DELAY (Melting Hours, Dream Eater).')] },
      { h: 'Needs a second pass', list: [X('Reversing your voice, true bit-depth reduction of the live mic, granular freezing and time-stretching are not documented on the mic. Record, process in software, then load the result back as a sample.')] }
    ],
    tryit: { steps: ['Record a phrase, reverse it in any audio editor, load it as a sample and play it against the live voice.'], tool: 'sampleforge' },
    mistakes: ['Experimental doesn’t mean random. Decide what should change and when.'],
    tools: ['forge', 'sampleforge'], related: ['genre-witch-house-experimental', 'ex-sound-character-exploration'], next: 'ex-dynamic-vocal-space'
  },

  /* ───────────── INSTRUMENTS ───────────── */
  {
    id: 'instruments-how-the-mic-hears', cat: 'inst', title: 'How the FX-Mic hears instruments',
    desc: 'Read this first. There is no instrument input, so here are the two honest ways to use the mic with instruments.',
    difficulty: 'beginner', duration: 10, genres: ALL, equipment: ['EP-2350'], perf: ['instruments'], effects: [],
    learn: ['Know why you can’t plug an instrument in', 'Use the acoustic path', 'Use the side-by-side path'],
    need: ['Your mic', 'An instrument and something it plays through'],
    sections: [
      { h: 'The facts', list: [N('The official guide lists no line or instrument input. The mic’s effects process what its built-in microphone hears, plus its own samples.'), N('USB-C carries power, files and firmware, not audio input.')] },
      { h: 'Path 1: acoustic', p: ['Point the mic at the sound: an acoustic instrument, a guitar amp, a speaker playing your synth. Whatever it hears goes through the effects. It is lo-fi and you will hear the room too, which can be beautiful.'] },
      { h: 'Path 2: side by side', p: [E('Instrument and mic both go into a mixer on separate channels. The mic adds voice, samples and effected sound next to the instrument, not through it.')] },
      { h: 'Not supported', list: ['Plugging a guitar, synth, drum machine or phone directly into the mic.', X('If you want the mic’s *sound* on a direct instrument, record the instrument, play it back through a speaker into the mic and record that (re-amping through the air).')] }
    ],
    tryit: { steps: ['Play any sound from your phone’s speaker into the mic on each effect slot.'] },
    mistakes: ['Buying an adapter to plug into the mic. There is nothing to plug into.', 'Pointing the mic at the same speaker that plays its output: instant feedback.'],
    tools: [], diagram: 'acoustic', related: ['inst-synths', 'feedback-howl'], next: 'inst-synths'
  },
  ...[
    { id: 'inst-synths', title: 'Synthesizers and keys', eq: ['synthesizer'], diagram: 'synth', fx: ['filter', 'delay', 'ring/ssb'],
      conn: [E('Side by side: synth and mic on separate mixer channels.'), 'Acoustic: synth into a small speaker, mic 10–30 cm in front, output monitored elsewhere.'],
      gain: ['Turn the speaker down until the mic sounds clean at rest, then let the effects add level.', 'Keep the synth channel and mic channel similar in loudness on the mixer.'],
      fxs: ['RING and SSB on a held chord make bell clusters.', 'LOWPASS on the handle doubles as a second filter you can play.', 'DELAY with high feedback for dub stabs.'],
      tech: ['Hold a pad on the synth and “play” the mic’s handle like a second filter.', 'Speak or sing through the mic over the synth instead of processing the synth at all.'],
      rec: [E('Record the synth direct on one track and the mic on another so you can balance them later.')],
      probs: ['Feedback when the speaker faces the mic and the output.', 'Low notes disappear: the mic and small speaker together are not full range. Keep bass on the direct path.'] },
    { id: 'inst-drum-machines', title: 'Drum machines and samplers', eq: ['drum machine', 'sampler', 'K.O. II'], diagram: 'drum', fx: ['delay', 'distortion', 'samples'],
      conn: [N('The guide names the K.O. II as a designed partner: mic output into its audio input.'), E('Any other drum machine or sampler: both into a mixer.'), 'Acoustic: drums from a speaker into the mic for crushed, roomy beats.'],
      gain: ['Drums peak hard. Set levels on the loudest hit, not the average.'],
      fxs: ['Short DELAY on snares through the acoustic path.', 'DIST for crushed room drums.', 'Your own drum hits loaded as mic samples.'],
      tech: ['Load four drum one-shots into the mic and finger-drum with the grey button over a groove.', 'Sample the drum machine into the K.O. II through the mic for a lo-fi version.'],
      rec: [E('Record the drum machine direct and the mic as an extra layer.')],
      probs: ['Mic samples drifting out of time: they are triggered by hand, so practise or use them as accents.'] },
    { id: 'inst-electric-guitar', title: 'Electric guitar', eq: ['guitar', 'amp'], diagram: 'acoustic', fx: ['reverb', 'delay', 'filter'],
      conn: ['Acoustic: mic the amp. Start a hand’s width from the speaker cone, slightly off-centre.', E('Side by side: amp or modeller to the desk, mic on its own channel for voice and samples.')],
      gain: ['Guitar amps are loud. Back the mic away or turn the amp down before turning the mic volume down.'],
      fxs: ['SPRING over a clean amp: surf and twang.', 'HIGHPASS + LOWPASS for a distant, old-radio guitar.', 'DELAY throws on single notes.'],
      tech: ['Hold the mic in your strumming hand’s off moments, or set it on a stand and reach the handle between phrases.', 'Use the mic as a vocal mic and leave the guitar alone.'],
      rec: [E('Record a normal amp mic and the FX-Mic at the same time on two tracks.')],
      probs: ['Feedback with high-gain amps. Keep the mic out of the amp’s direct line when pushing the handle.'] },
    { id: 'inst-bass', title: 'Bass guitar', eq: ['bass', 'amp'], diagram: 'acoustic', fx: ['filter', 'distortion'],
      conn: [E('Side by side is strongly preferred: bass direct or amp to the desk.'), 'Acoustic through the mic gives a thin, textured version, useful as an extra layer, not the main bass.'],
      gain: ['Low frequencies use up headroom. Watch for distortion on the mic channel even when it doesn’t sound loud.'],
      fxs: ['DIST + LOWPASS on the acoustic layer for grind blended under the clean bass.'],
      tech: ['Blend a small amount of the mic’s distorted bass layer under the direct bass.'],
      rec: [E('Direct bass on one track, mic layer on another, blended low.')],
      probs: ['Weak low end through the mic: expected. Don’t use it as the only bass signal.'] },
    { id: 'inst-acoustic', title: 'Acoustic instruments', eq: ['acoustic instrument'], diagram: 'acoustic', fx: ['reverb', 'delay', 'pitch'],
      conn: ['Acoustic path is natural here: hold or stand the mic near the instrument.', E('Use a normal mic or pickup for the main sound and the FX-Mic for a processed layer.')],
      gain: ['Quiet instruments need the mic closer. Closer means more handling noise, so stand-mount it if you can.'],
      fxs: ['REVERB and SPRING for space.', 'HARMONY an octave down under a violin or flute for a ghost layer.', 'Long DELAY for ambient loops of a single phrase.'],
      tech: ['Pluck or bow a phrase, then push the handle to send it into space as it decays.'],
      rec: [E('Record the clean instrument with a normal mic at the same time.')],
      probs: ['Handling noise when held. Mount it.', 'The lo-fi character can feel rough on delicate instruments. Use as a layer.'] },
    { id: 'inst-percussion', title: 'Percussion', eq: ['percussion'], diagram: 'acoustic', fx: ['delay', 'distortion', 'ring/ssb'],
      conn: ['Acoustic path: hold the mic near a shaker, frame drum, cajón or found objects.'],
      gain: ['Transients are sharp. Start further away than you think and come in.'],
      fxs: ['Short DELAY for flams and rhythmic repeats.', 'RING for metallic, gamelan-like hits.', 'DIST for trashy, broken percussion.'],
      tech: ['Play a pattern with one hand and ride the handle with the other, so the effect opens on the accents.', 'Don’t strike the mic itself. Knocks are loud and it is the only microphone you have.'],
      rec: [E('Record with a normal mic in parallel if you want the clean hit.')],
      probs: ['Accidental shake while drumming one-handed. Choose presets where shake is harmless.'] },
    { id: 'inst-field-recordings', title: 'Field recordings and found sound', eq: ['portable recorder'], diagram: 'interface', fx: ['reverb', 'delay', 'samples'],
      conn: ['Live: point the mic at the world through the acoustic path while recording its output.', N('Prepared: turn recordings into the mic’s four samples.')],
      gain: ['Outside sounds vary wildly in level. Ride the mic volume and leave headroom.'],
      fxs: ['Long REVERB and filtered DELAY on wind, rain, traffic or birds.', 'HARMONY down on everyday sounds for something huge.'],
      tech: ['Load four field recordings as startstop loops and layer your voice over a soundscape.'],
      rec: [E('A portable recorder after the mic makes it a processed field-recording rig. Battery power keeps it cable-free.')],
      probs: ['Wind noise. There is no documented windshield, so shelter the mic with your body.'] },
    { id: 'inst-external-audio', title: 'Phones, records and other audio', eq: ['speaker'], diagram: 'acoustic', fx: ['filter', 'distortion', 'samples'],
      conn: ['Acoustic only: play audio from a speaker into the mic.', N('Or convert it into a sample and load it.')],
      gain: ['Phone speakers are small and bright. Expect a thin result, which suits radio and lo-fi presets.'],
      fxs: ['Radio and lo-fi presets suit phone-speaker audio perfectly.'],
      tech: ['Play a voice memo from your phone into the mic and perform the effects over it.'],
      rec: [E('Record the mic’s output, not the phone.')],
      probs: ['Copyright: if you sample other people’s recordings, check you’re allowed to use them.'] }
  ].map((d) => ({
    id: d.id, cat: 'inst', title: d.title,
    desc: 'Connection, levels, effects, technique, recording and common problems.',
    difficulty: 'intermediate', duration: 15, genres: ALL, equipment: ['EP-2350', ...d.eq], perf: ['instruments'], effects: d.fx,
    learn: ['Connect it honestly', 'Set levels', 'Choose effects and techniques that suit it'],
    need: ['Your mic', 'The instrument', E('A mixer or interface')],
    sections: [
      { h: '1 · Connection considerations', list: d.conn },
      { h: '2 · Gain staging', list: d.gain },
      { h: '3 · Effect types that suit it', list: d.fx2 || d.fxs },
      { h: '4 · Performance techniques', list: d.tech },
      { h: '5 · Recording approaches', list: d.rec },
      { h: '6 · Common problems', list: d.probs }
    ],
    tryit: { steps: ['Try the acoustic path and the side-by-side path for one minute each. Which serves the music?'] },
    mistakes: ['Assuming a direct connection into the mic. There is no input.'],
    tools: ['forge'], diagram: d.diagram, related: ['instruments-how-the-mic-hears', 'managing-signal-levels'], next: null
  }))
  );
})();
