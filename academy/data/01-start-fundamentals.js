/* 01 Getting Started + 02 FX-Mic Fundamentals */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const ALL = ['all genres'];

  add(
  /* ───────────── GETTING STARTED ───────────── */
  {
    id: 'meet-your-fx-mic', cat: 'start', title: 'Meet your FX-Mic',
    desc: 'What every control does, what the handle and shake are for, and where your effects and samples live.',
    difficulty: 'beginner', duration: 10, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'live', 'studio'], effects: [],
    learn: ['Name every control and what it does', 'Understand the handle and shake as performance controls', 'Know what the four effect slots and four sample slots are'],
    need: ['Your EP-2350 with batteries (2× AAA) or a USB-C cable for power', 'Something to listen through: a mixer, a K.O. II, or an audio interface. Not headphones straight from the mic.'],
    sections: [
      { h: 'The controls', list: [
        N('**Handle:** press it to switch the mic on. While you play, how far you push it changes part of the current effect.'),
        N('**Shake:** shaking the mic briefly changes part of the current effect. What it changes depends on the preset.'),
        N('**Orange button:** steps between *no effect* and the four effect slots. Factory slots are ECHO, SPRING, PIXIE and ROBOT.'),
        N('**White button:** picks one of four sample slots. Factory samples are a horn, applause, a ringside bell and a censor beep. The censor beep mutes the mic while it plays.'),
        N('**Grey button:** plays the selected sample.'),
        N('**Volume:** the orange knob under the lid.')
      ]},
      { h: 'The two things it does at once', p: [
        'It is a microphone with an effects processor inside, and it is a small sample player. Your voice and the samples can both run through the active effect. That is why it behaves more like an instrument than a mic.'
      ]},
      { h: 'Where the sound comes out', list: [
        N('One stereo line output. The guide says it is designed to go into a K.O. II or an audio mixer, and warns that 2 Vrms can be very loud on headphones.'),
        N('USB-C is for power, files and firmware updates. It does not charge the batteries.'),
        N('It describes itself as lo-fi by design, not hi-fi. Character is the point.')
      ]},
      { h: 'Power habits', list: [
        N('Five minutes after you let go of the handle it goes into power saving, and after 20 minutes it switches off.'),
        N('On USB power it stays on until you unplug it.'),
        N('If the LED blinks and it will not start, the batteries are low.')
      ]}
    ],
    tryit: { steps: ['Power on with the handle.', 'Say a sentence with the orange button on *no effect*.', 'Step through all four effect slots and say the same sentence on each.', 'Press white to pick each sample and grey to play it.'] },
    mistakes: ['Plugging headphones straight into the mic. Go through a mixer, interface or K.O. II.', 'Thinking the mic is broken when it has gone to sleep after five minutes. Press the handle.', 'Expecting a clean studio mic. It is a lo-fi performance mic.'],
    tools: [], diagram: 'mixer', related: ['inputs-outputs-power', 'understanding-your-effects'], next: 'understanding-your-effects'
  },
  {
    id: 'understanding-your-effects', cat: 'start', title: 'Understanding your effects',
    desc: 'What an effect is, why order matters, and how to hear the difference between your voice and the processed sound.',
    difficulty: 'beginner', duration: 12, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'studio'], effects: ['reverb', 'delay', 'distortion', 'filter', 'pitch', 'ring/ssb'],
    learn: ['Recognise the main effect families', 'Understand that effects are combined in a chain', 'Use the no-effect position as your reference'],
    need: ['Your FX-Mic and a way to listen'],
    sections: [
      { h: 'Effects in plain words', list: [
        '**Space** (REVERB, SPRING): puts your voice in a room, hall or old spring tank.',
        '**Echo** (DELAY): repeats what you said, softer each time.',
        '**Grit** (DIST): breaks the sound up, from warm to destroyed.',
        '**Tone** (LOWPASS, HIGHPASS, EQUALISER): removes or boosts parts of the sound, darker, thinner, or like a radio.',
        '**Pitch** (HARMONY): adds a copy of your voice higher or lower.',
        '**Strange metal** (RING, SSB): robotic, bell-like and alien tones.'
      ]},
      { h: 'Effects are a chain', p: [
        N('Each effect slot is a list of effects processed one after another, in order. A preset can hold several effects.'),
        'Order changes the sound. Distortion *then* echo gives clean repeats of a dirty voice. Echo *then* distortion makes every repeat dirty, and they pile up into a roar.'
      ]},
      { h: 'Dry and processed', p: [
        N('The orange button’s *no effect* position is your clean reference. Flip back to it often so your ears remember what you actually sound like.'),
        N('Some effects have their own balance controls, such as DELAY’s `dry-level` and `wet-level` or DIST’s `mix`. Those decide how much of the untouched voice stays in the sound.')
      ]}
    ],
    tryit: { steps: ['Pick the effect slot you like least.', 'Say one sentence on it, then on *no effect*.', 'Describe the difference in three words. Darker? Further away? Robotic?', 'Do the same for the other three slots.'] },
    mistakes: ['Judging an effect only at full handle. Listen at rest too.', 'Forgetting to compare against no effect, so everything starts to sound normal.'],
    tools: [], related: ['effect-configurations', 'effect-chains'], next: 'understanding-performance-controls'
  },
  {
    id: 'understanding-performance-controls', cat: 'start', title: 'Understanding performance controls',
    desc: 'The handle, shake, effect switching and sample triggering, as things you play rather than settings you set.',
    difficulty: 'beginner', duration: 12, genres: ALL, equipment: ['EP-2350'], perf: ['vocals', 'live'], effects: ['samples'],
    learn: ['Use the handle as a continuous control', 'Use shake as an accent', 'Switch effects and fire samples in time'],
    need: ['Your FX-Mic', 'A preset you know (the factory ECHO slot is fine)'],
    sections: [
      { h: 'Handle: the expression pedal in your hand', p: [
        N('The handle’s position, from 0 to 100%, moves one chosen setting of the current effect. In a factory or hub preset, the preset decides which one.'),
        'Practise three positions: resting, halfway and all the way. Then practise slow movements between them. The slow moves are where it starts to sound like a performance.'
      ]},
      { h: 'Shake: the accent', p: [
        N('Shaking gives a short burst of change, then the sound settles back. In one preset it might splash the echo, in another it kicks the distortion.'),
        'Treat it like a cymbal hit, not a constant. One well-timed shake beats ten random ones.'
      ]},
      { h: 'Switching and triggering', list: [
        N('Orange steps through no effect and the four slots. Practise landing on the slot you want without looking.'),
        N('White picks a sample, grey plays it. Pick the next sample *before* you need it.')
      ]},
      { h: 'Preparation', list: [
        'Know which slot number holds which sound.',
        'Know which sample is in which slot and how it plays (once, while held, or looped).',
        'Set the volume knob under the lid before you start, not mid-song.'
      ]}
    ],
    tryit: { steps: ['Hold one long “ahh”.', 'Move the handle slowly from rest to full and back over eight seconds.', 'Repeat and add one shake at the very end.', 'Fire one sample right after the shake.'] },
    mistakes: ['Pumping the handle constantly. Movement means more when there is stillness around it.', 'Hunting for the right sample slot during a performance.'],
    tools: [], related: ['handle-modulation', 'shake-modulation', 'samples-and-playback-modes'], next: 'your-first-performance'
  },
  {
    id: 'your-first-performance', cat: 'start', title: 'Your first performance',
    desc: 'Choose one effect, practise one movement, record a short take and listen back honestly.',
    difficulty: 'beginner', duration: 20, genres: ALL, equipment: ['EP-2350', 'recorder'], perf: ['vocals', 'studio'], effects: [],
    learn: ['Build a tiny performance from one effect', 'Record it', 'Evaluate it with simple questions'],
    need: ['Your FX-Mic', E('Something to record into: a phone through an interface, a K.O. II, a mixer with a recorder or a computer with an interface')],
    sections: [
      { h: 'The lesson', steps: [
        'Choose one effect slot. Stay on it for the whole take.',
        'Test the controls: rest, half and full handle, one shake, one sample.',
        'Pick something to perform: four lines of a song, a poem, a rap, or one long sound.',
        'Plan one movement: where the handle goes up and where it comes back down.',
        'Record 30–60 seconds. One take, no stopping.',
        'Listen back once without judging, then once with the questions below.'
      ]},
      { h: 'Evaluate it', list: ['Can you still understand the words (if there are words)?', 'Did the handle move happen where you planned?', 'Was there a moment that surprised you? Keep it.', 'Was it ever too loud or distorted in a way you didn’t want?'] }
    ],
    tryit: { steps: ['Record the same 30 seconds on a different effect slot and compare.'] },
    mistakes: ['Switching effects every few seconds on a first take.', 'Deleting the take. Keep it, it is your starting point.'],
    tools: [], diagram: 'interface', related: ['ex-the-moving-voice', 'recording-processed-vocal'], next: 'effect-configurations'
  },

  /* ───────────── FUNDAMENTALS ───────────── */
  {
    id: 'effect-configurations', cat: 'fund', title: 'Effect configurations (config.json)',
    desc: 'How one text file decides the four effect slots, the samples and every control mapping.',
    difficulty: 'beginner', duration: 15, genres: ALL, equipment: ['EP-2350', 'computer'], perf: ['studio'], effects: [],
    learn: ['Read the shape of a config.json', 'Know the golden rules that keep the mic starting', 'Know what each top-level field is for'],
    need: ['A computer', 'Any hub pack’s config.json to look at'],
    beginner: [
      'Your mic’s whole personality lives in one file called `config.json`. It names the pack, says which sound files go on which white-button slot, and describes the four effects on the orange button.',
      'It is plain text you can open in any text editor. You don’t have to write one by hand: the hub’s tools write them for you.'
    ],
    advanced: [
      N('Top level: `name`, optional `samples`, and `presets`. Leave out `samples` to use the internal sounds.'),
      N('Each preset has `pos` (slot 0–3), optional `name` and `comment`, a `list` (the effect chain), and optional `handle`, `shake` and `lfo` blocks.'),
      N('Golden rules from the guide: the JSON must be valid or the unit will not start; all text in double quotes; a comma after every list item except the last (the most common error); effect names are uppercase and case-sensitive.'),
      N('The guide’s example also shows `"trigger": { "row": 2 }` pointing at the SAMPLE row, without documenting it further. Hub packs follow that pattern.')
    ],
    sections: [
      { h: 'A minimal preset', code: '{\n  "pos": 0,\n  "name": "SMALL ROOM",\n  "list": [\n    { "effect": "SAMPLE" },\n    { "effect": "REVERB", "dry-level": 0.8, "wet-level": 0.3, "time": 0.3 }\n  ],\n  "handle": { "row": 1, "param": "wet-level", "depth": 0.5 },\n  "trigger": { "row": 0 }\n}' }
    ],
    tryit: { steps: ['Open a hub pack’s config.json in a text editor.', 'Find the four presets and read each `name` and `comment`.', 'Find which row the handle points at, and what that row is.'], tool: 'forge' },
    mistakes: ['A missing or extra comma. The mic will not start until it is fixed.', 'Writing `delay` instead of `DELAY`.', 'Smart quotes from a word processor. Use a plain text editor.'],
    tools: ['forge', 'checker'], related: ['effect-parameters', 'configuration-management', 'mic-wont-start'], next: 'effect-parameters'
  },
  {
    id: 'effect-parameters', cat: 'fund', title: 'Effect parameters',
    desc: 'All eleven documented effect blocks and the range of every setting.',
    difficulty: 'intermediate', duration: 20, genres: ALL, equipment: ['EP-2350'], perf: ['studio'], effects: ['reverb', 'delay', 'distortion', 'filter', 'eq', 'pitch', 'ring/ssb', 'samples'],
    learn: ['Know every documented effect block', 'Know each parameter’s range', 'Pick the right block for a sound idea'],
    need: ['Nothing but curiosity'],
    beginner: [
      'Each effect has a few settings. Most go from 0 to 1, like a knob from off to full. A few use real units, like pitch in semitones or frequency in hertz.',
      'You rarely need all of them. Each block below has one setting that does most of the work, marked as the key setting.'
    ],
    advanced: [
      N('REVERB and SSB may each be used only once per effect chain.'),
      N('Parameter names are exact: EQUALISER uses uppercase `CUTOFF`, `Q`, `GAIN`; the filters use lowercase `cutoff`.'),
      'Ranges below are the guide’s. Values outside them are not documented, so the hub’s tools never write them.'
    ],
    sections: [
      { h: 'The blocks', table: [
        ['DELAY', '`time` 0–1.1 · `lowpass-cutoff`, `highpass-cutoff`, `wet-level`, `dry-level`, `echo` (feedback), `cross-feed`, `balance` 0–1', 'key: `echo`, `wet-level`'],
        ['DIST', '`amount` 0–40 · `lowpass-cutoff`, `highpass-cutoff`, `mix` 0–1', 'key: `amount`'],
        ['EQUALISER', '`CUTOFF` 0–1 · `Q` 0–1 · `GAIN` −1 to 1', 'key: `GAIN` at a chosen `CUTOFF`'],
        ['HARMONY', '`dry-level` 0–1 · `pitch` 0.5–2.0', 'key: `pitch` (0.5 = octave down, 2.0 = octave up)'],
        ['LOWPASS', '`cutoff` 0–1', 'darker as it goes down'],
        ['HIGHPASS', '`cutoff` 0–1', 'thinner as it goes up'],
        ['SAMPLE', '`speed` 0–4 · `pitch` −24 to 24 · `level` 0–1 · `balance` 0–1', 'where samples enter the chain'],
        ['REVERB', '`dry-level`, `wet-level`, `time` 0–1', 'once per chain'],
        ['SPRING', '`spring-mix` 0–1 · `highpass-cutoff` 0–1', 'key: `spring-mix`'],
        ['RING', '`frequency` 0–20000 · `mix` 0–1', 'ring modulator'],
        ['SSB', '`frequency` −20000 to 20000', 'frequency shifter · once per chain']
      ]}
    ],
    tryit: { steps: ['Pick one block you have never used.', 'In the Forge, build a slot with just that block and audition it.', 'Move only its key setting and listen.'], tool: 'forge' },
    mistakes: ['Pushing every parameter to the max. Most magic is in the middle.', 'Using REVERB twice in one chain. Not allowed.'],
    tools: ['forge'], related: ['effect-chains', 'effect-configurations'], next: 'effect-chains'
  },
  {
    id: 'effect-chains', cat: 'fund', title: 'Effect chains and order',
    desc: 'How effects are stacked, why order changes everything, and where the SAMPLE row goes.',
    difficulty: 'intermediate', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['studio'], effects: ['samples'],
    learn: ['Order a chain on purpose', 'Place the SAMPLE row deliberately', 'Recognise classic chain shapes'],
    need: ['The Forge, or a text editor'],
    beginner: [
      'Sound flows down the list from top to bottom, like pedals on a floor. Change the order and you change the sound.',
      'The SAMPLE row is the spot where your button sounds join the chain. Everything below it processes the samples too.'
    ],
    advanced: [
      N('The `list` is processed serially, top to bottom. Rows are counted from 0, and modulation targets a row by that number.'),
      N('Per the guide, with internal samples you must include `{ "effect": "SAMPLE" }` in the chain or no sample sound is generated. Put it at the end for dry samples, or earlier to process them with the effects.'),
      'Every hub pack puts SAMPLE on row 0, so samples go through the whole chain. Whether samples sound in the no-effect position is not documented: check on your unit.'
    ],
    sections: [
      { h: 'Chain shapes worth knowing', list: [
        '`HIGHPASS → DIST → LOWPASS`: clean the mud, add grit, tame the fizz. A classic.',
        '`DIST → DELAY`: dirty voice, clean echoes (Slapback Memory in the lo-fi collection works this way).',
        '`DELAY → DIST`: echoes that get dirtier and wilder.',
        '`HARMONY → DELAY → REVERB`: big pitched space (see Mirror Voice in Dream Eater).',
        '`RING → DIST → LOWPASS`: mechanical, industrial (Factory Floor in Industrial Nightmare).'
      ]}
    ],
    tryit: { steps: ['Build `DIST → DELAY` in the Forge and audition it.', 'Swap the two rows and audition again.', 'Write down which you prefer for your voice and why.'], tool: 'forge' },
    mistakes: ['Forgetting that moving rows changes their numbers, so handle, shake and LFO may now point at the wrong effect.', 'Leaving out the SAMPLE row and wondering why the grey button is silent.'],
    tools: ['forge'], related: ['bus-routing', 'samples-and-playback-modes'], next: 'bus-routing'
  },
  {
    id: 'bus-routing', cat: 'fund', title: 'BUS routing (parallel paths)',
    desc: 'Split the chain into two paths so one stays clean while the other goes wild.',
    difficulty: 'advanced', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['studio'], effects: ['distortion'],
    learn: ['Understand serial versus parallel', 'Add BUS 1 and BUS 2 to rows', 'Use parallel paths to keep intelligibility'],
    need: ['The Forge (advanced mode)'],
    beginner: [
      'Normally the effects are one line. BUS routing makes a fork: two paths side by side that are mixed back together.',
      'The classic use: keep your voice clear on one path and destroy a copy on the other, so you get power without losing the words.'
    ],
    advanced: [
      N('Add `"BUS": 1` or `"BUS": 2` to an effect line to create parallel paths. The guide’s example keeps the dry signal clean while distorting a copy.'),
      'How rows without a BUS key interact with bused rows, and the exact mix point, are not spelled out in the guide. Build, then verify by ear on the mic.'
    ],
    sections: [
      { h: 'Example from the guide’s idea', code: '"list": [\n  { "effect": "SAMPLE" },\n  { "effect": "HIGHPASS", "cutoff": 0.1, "BUS": 1 },\n  { "effect": "DIST", "amount": 30.0, "mix": 1.0, "BUS": 2 },\n  { "effect": "LOWPASS", "cutoff": 0.5, "BUS": 2 }\n]' }
    ],
    tryit: { steps: ['In advanced Forge, put DIST on BUS 2 and leave a gentle HIGHPASS on BUS 1.', 'Export, install, and test on the mic.', 'Compare against the same DIST without buses.'], tool: 'forge' },
    mistakes: ['Assuming the browser audition reproduces bus mixing exactly. Verify on hardware.'],
    tools: ['forge'], related: ['adv-parallel-power', 'effect-chains'], next: 'handle-modulation'
  },
  {
    id: 'handle-modulation', cat: 'fund', title: 'Handle modulation',
    desc: 'Map the handle to one parameter, choose its depth and direction, and decide what “at rest” sounds like.',
    difficulty: 'intermediate', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['live', 'studio'], effects: ['modulation'],
    learn: ['Write a handle mapping', 'Use positive and negative depth', 'Design the resting sound first'],
    need: ['The Forge or a text editor'],
    beginner: [
      'The handle moves one setting. You choose which one and how far. Push the handle and the setting moves; let go and it comes back.',
      'A good mapping sounds good at rest *and* at full. Design the resting sound first.'
    ],
    advanced: [
      N('`"handle": { "row": 0, "param": "cutoff", "depth": 0.8 }` — `row` is the zero-based index in `list`, `param` the exact name, `depth` the amount of change. Positive depth increases the value as you push; negative depth inverts it.'),
      S('The hub’s Forge models it as base value + depth × handle position (0–1). The guide only says depth is the amount of change, so treat the formula as a planning model.'),
      N('The handle can also drive the LFO instead of an effect: set `"target": "lfo"` with `param` (e.g. `"speed"`) and `depth`.')
    ],
    sections: [
      { h: 'Mappings that always work', list: [
        '`DELAY wet-level` +: push to throw echoes (Echo Throw, DJ Booth).',
        '`LOWPASS cutoff` −: rests open, push to darken (Filter Drop, DJ Booth).',
        '`DIST amount` +: push to add grit (Pressure System, Industrial Nightmare).',
        '`HARMONY dry-level` −: push to leave only the pitched voice (Mirror Voice, Dream Eater).'
      ]}
    ],
    tryit: { steps: ['Make one slot with a single effect.', 'Map the handle to its key setting with depth 0.5, then −0.5.', 'Decide which direction feels natural to push.'], tool: 'forge' },
    mistakes: ['A depth so big the setting slams to the edge in the first centimetre.', 'Pointing `row` at the wrong effect after reordering.'],
    tools: ['forge'], related: ['shake-modulation', 'lfo-behaviour', 'adv-inverted-controls'], next: 'shake-modulation'
  },
  {
    id: 'shake-modulation', cat: 'fund', title: 'Shake modulation',
    desc: 'A motion-triggered burst of change. How to map it so it lands as an accent.',
    difficulty: 'intermediate', duration: 10, genres: ALL, equipment: ['EP-2350'], perf: ['live'], effects: ['modulation'],
    learn: ['Write a shake mapping', 'Choose targets that make good accents', 'Avoid accidental shakes'],
    need: ['The Forge or a text editor'],
    beginner: ['Shaking the mic gives a short kick to one setting, then it settles back. Think splash, hit, glitch.'],
    advanced: [
      N('`"shake": { "row": 1, "param": "mix", "depth": 1.0 }` uses the same row/param/depth targeting as the handle.'),
      'How long the burst lasts and how hard you must shake are not documented. Learn your unit’s feel by practising.'
    ],
    sections: [
      { h: 'Good shake targets', list: ['`DELAY echo`: a splash of repeats that dies away.', '`DIST amount`: a crunch burst on a word.', '`SAMPLE pitch`: a pitch hiccup on a playing sample.', '`REVERB wet-level`: a bloom into space.'] },
      { h: 'Handle and shake together', p: ['Map them to *different* things. Handle for the slow shape, shake for the hit. If both move the same setting, they fight.'] }
    ],
    tryit: { steps: ['Map shake to DELAY `echo` with depth 0.6.', 'Speak four words. Shake once after the last word.', 'Find the gentlest shake that still triggers it.'], tool: 'forge' },
    mistakes: ['Big gestures on stage that trigger shake when you didn’t mean to. Practise holding still.'],
    tools: ['forge'], related: ['ex-the-unexpected-shake', 'handle-modulation'], next: 'lfo-behaviour'
  },
  {
    id: 'lfo-behaviour', cat: 'fund', title: 'LFO behaviour',
    desc: 'Automatic movement: wobble, drift, pulse and randomness without touching anything.',
    difficulty: 'intermediate', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['studio'], effects: ['modulation'],
    learn: ['Write an LFO block', 'Pick a shape for a purpose', 'Let the handle control the LFO'],
    need: ['The Forge'],
    beginner: ['An LFO is an invisible hand that keeps turning one knob back and forth on its own. Slow is breathing; fast is wobble; random is broken machinery.'],
    advanced: [
      N('LFO fields: `row`, `param`, `depth`, `shape`, `speed`, `phase`. Shapes: `sine`, `square`, `sawtooth`, `random`.'),
      N('The handle can target the LFO (`"target": "lfo"`, e.g. `param: "speed"`), so pushing changes how fast it moves.'),
      'The unit of `speed` is not stated in the guide. The Forge uses 0.05–10 as a cycles-per-second planning range.'
    ],
    sections: [
      { h: 'Shapes and uses', list: ['`sine` on HARMONY `pitch` with small depth: vibrato or tape wow (Wow & Flutter, lo-fi).', '`square` on DELAY `wet-level`: rhythmic on/off echoes (Glitch Repeat).', '`sawtooth` on a filter `cutoff`: repeating sweeps.', '`random` on RING `frequency`: unstable machine tones (Steel Pulse).'] }
    ],
    tryit: { steps: ['Add a sine LFO to a LOWPASS cutoff, small depth, slow speed.', 'Map the handle to the LFO speed.', 'Audition: rest is slow breathing, push is fast wobble.'], tool: 'forge' },
    mistakes: ['Depth so large the effect sounds broken all the time (unless that is the point).'],
    tools: ['forge'], related: ['adv-meta-modulation'], next: 'samples-and-playback-modes'
  },
  {
    id: 'samples-and-playback-modes', cat: 'fund', title: 'Samples and playback modes',
    desc: 'Four sample slots, three ways to play them, and the size limits that matter.',
    difficulty: 'beginner', duration: 15, genres: ALL, equipment: ['EP-2350'], perf: ['live', 'studio'], effects: ['samples'],
    learn: ['Choose oneshot, hold or startstop', 'Know the file limits', 'Process samples through effects'],
    need: ['Your mic', 'Optional: four sounds of your own'],
    beginner: [
      'The white button picks one of four sounds; the grey button plays it. Each sound can play once, play only while held, or loop until you press again.',
      'All four sounds together must fit in about 1 MB. That is short: a few seconds of good-quality audio each.'
    ],
    advanced: [
      N('Sample entries: `file` (e.g. `"1.wav"`), `playmode` (`"oneshot"`, `"hold"`, `"startstop"`), `pos` 0–3.'),
      N('WAV only, mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz, about 1 MB total storage.'),
      N('SAMPLE row settings: `speed` 0–4, `pitch` −24 to 24, `level` 0–1, `balance` 0–1. These can be modulated too (Brake Down in DJ Booth maps the handle to `speed`).')
    ],
    sections: [
      { h: 'Which mode when', list: ['**oneshot**: hits, stabs, ad-lib tags, drops.', '**hold**: stutters and gated textures you play with your thumb.', '**startstop**: beds, loops, drones under your voice.'] },
      { h: 'Fitting the space', list: ['Mono halves the size of stereo.', 'Lower sample rates and bit depths shrink files further, and add lo-fi character.', S('Sample Forge does the conversion and size-fitting for you in the browser.')] }
    ],
    tryit: { steps: ['Bring four short sounds into Sample Forge.', 'Set one of each playmode plus one extra oneshot.', 'Install and practise firing them in time.'], tool: 'sampleforge' },
    mistakes: ['A drone set to oneshot that stops after one pass.', 'Files over the size limit, or saved as MP3 renamed to .wav.'],
    tools: ['sampleforge', 'fxmaker'], related: ['recording-samples-for-later', 'ex-rhythmic-sample-performance'], next: 'file-structure'
  },
  {
    id: 'file-structure', cat: 'fund', title: 'File structure on the mic',
    desc: 'The five files, where they go, and why the names must be exact.',
    difficulty: 'beginner', duration: 8, genres: ALL, equipment: ['EP-2350', 'computer', 'USB-C cable'], perf: ['studio'], effects: [],
    learn: ['Know the five files', 'Copy them to the right place', 'Reload by ejecting'],
    need: ['A USB-C cable that carries data'],
    beginner: ['Plug the mic into a computer and switch it on. A disk appears. A pack is just five files on that disk: `config.json` and `1.wav` to `4.wav`.'],
    advanced: [
      N('With USB-C connected and the unit on, the “fx-mic” disk appears with `1.wav`–`4.wav` and `config.json` in the root folder.'),
      N('Eject the disk to restart the unit and load changes.'),
      N('A “not enough disk space” message on an apparently empty disk: reformat as FAT (Erase Disk on macOS, Format on Windows).')
    ],
    sections: [],
    tryit: { steps: ['Connect and power on.', 'Copy everything on the disk to a dated folder on your computer before changing anything.'], tool: 'assistant' },
    mistakes: ['Copying the pack *folder* instead of the five files inside it.', 'Names like `config (1).json` or `1.wav.wav`.', 'Unplugging without ejecting.'],
    tools: ['assistant', 'checker'], diagram: 'usb', related: ['installation-and-backup', 'disk-problems'], next: 'configuration-management'
  },
  {
    id: 'configuration-management', cat: 'fund', title: 'Configuration management',
    desc: 'Name, version and organise your packs so you can always get back to a working setup.',
    difficulty: 'intermediate', duration: 10, genres: ALL, equipment: ['computer'], perf: ['studio', 'live'], effects: [],
    learn: ['Keep a library of packs', 'Version your own configs', 'Keep a known-good pack for emergencies'],
    need: ['A folder on your computer'],
    beginner: ['Treat every pack like a save file. Keep each one in its own folder with all five files, and never only on the mic.'],
    advanced: [
      E('Suggested layout: `FX-MIC/packs/<pack-name>/` with the five files, plus `FX-MIC/backups/<date>/` for what was on the mic before each change.'),
      'Put a version in the pack `name` while you develop (e.g. `"MY SET v3"`), and use preset `comment` fields to describe what the handle and shake do. Hub packs do this.',
      E('Keeping configs in a git repository gives you full history. Optional, but it is how the hub packs are kept.')
    ],
    sections: [
      { h: 'The emergency pack', p: ['Keep one simple, tested pack you trust for live use. If anything misbehaves, you can be back on it in a minute.'] }
    ],
    tryit: { steps: ['Make the folder layout above.', 'Save the factory or current pack as `known-good`.'] },
    mistakes: ['Editing the only copy, directly on the mic.'],
    tools: ['forge', 'assistant'], related: ['installation-and-backup', 'preparing-live-set'], next: 'installation-and-backup'
  },
  {
    id: 'installation-and-backup', cat: 'fund', title: 'Installation and backup',
    desc: 'The safe install routine: back up, check, copy, eject, test.',
    difficulty: 'beginner', duration: 10, genres: ALL, equipment: ['EP-2350', 'computer', 'USB-C cable'], perf: ['studio'], effects: [],
    learn: ['Back up before every install', 'Install a pack', 'Recover if it goes wrong'],
    need: ['A pack (five files)', 'A data USB-C cable'],
    beginner: ['Back up what is on the mic, copy the new five files on, eject, then try every button.'],
    advanced: [
      N('Install: connect via USB-C, power on, put `config.json` (and the WAVs) in the root folder, eject to load.'),
      'The guide does not describe a backup procedure. Copying the disk contents to your computer first is the hub’s recommendation.',
      N('If a broken config stops the unit starting, hold the white and grey buttons during startup to enter recovery mode.')
    ],
    sections: [
      { h: 'The routine', steps: ['Connect and power on.', 'Copy all files from the disk to a dated backup folder.', 'Check the new pack’s files with the assistant’s compatibility report.', 'Copy the five files to the root of the disk, replacing the old ones.', 'Eject. The mic restarts.', 'Test: all four slots, handle, shake, all four samples.'] }
    ],
    tryit: { steps: ['Run the routine with any hub pack.'], tool: 'assistant' },
    mistakes: ['Skipping the backup “just this once”.', 'Not testing every slot before a gig.'],
    tools: ['assistant', 'checker'], diagram: 'usb', related: ['mic-wont-start', 'firmware-updates'], next: 'inputs-outputs-power'
  },
  {
    id: 'inputs-outputs-power', cat: 'fund', title: 'Inputs, outputs and power',
    desc: 'Exactly what goes in, what comes out, and how power behaves.',
    difficulty: 'beginner', duration: 10, genres: ALL, equipment: ['EP-2350'], perf: ['live', 'studio', 'instruments'], effects: [],
    learn: ['Know the only audio input is the built-in mic', 'Treat the output as hot line level', 'Plan power for a set'],
    need: ['Nothing'],
    beginner: [
      'Sound goes in through the microphone itself. There is no socket to plug a guitar or synth into.',
      'Sound comes out of one stereo line output. It is strong, so plug it into a mixer, K.O. II or interface, not headphones.'
    ],
    advanced: [
      N('Output: stereo line, SNR 98 dBA, max +8 dBu / 2 Vrms. The guide recommends a K.O. II or an audio mixer and advises against direct headphone connection.'),
      N('No line input is listed in the official guide. USB-C carries power, file transfer and firmware only.'),
      E('Retail listings describe the output as a 3.5 mm stereo jack on a curly cable. Adapters to 6.35 mm or RCA are standard.'),
      N('2× AAA batteries; USB-C power overrides them and is not a charger. Power saving 5 min after releasing the handle, off after 20 min. Remove batteries for storage.')
    ],
    sections: [],
    tryit: { steps: ['Check what inputs your mixer, interface or K.O. II has, and which cable gets you from 3.5 mm stereo to it.'] },
    mistakes: ['Plugging into a mic input with phantom power on.', 'Planning to “plug the synth into the mic”.'],
    tools: [], diagram: 'mixer', related: ['instruments-how-the-mic-hears', 'managing-signal-levels'], next: 'vocal-voice-types'
  }
  );
})();
