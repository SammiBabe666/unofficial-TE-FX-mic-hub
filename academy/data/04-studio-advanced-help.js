/* 07 Studio and Recording + 08 Advanced + 10 Troubleshooting */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const ALL = ['all genres'];
  const D = (cat, o) => Object.assign({ cat, genres: ALL, effects: [], tools: [], related: [], next: null, need: ['Your mic'] }, o);
  const St = (o) => D('studio', Object.assign({ perf: ['studio'], difficulty: 'beginner', duration: 12 }, o));

  add(
  St({
    id: 'recording-processed-vocal', title: 'Recording a processed vocal', desc: 'Get the mic’s sound into a recording cleanly.',
    equipment: ['EP-2350', 'audio interface'], need: [E('An audio interface or recorder with a line input'), E('3.5 mm stereo to your interface’s inputs')],
    learn: ['Connect to an interface', 'Record in stereo', 'Commit to the sound'],
    sections: [{ h: 'Steps', steps: [E('Connect the mic’s stereo output to two line inputs.'), E('Phantom power off, instrument/Hi-Z off.'), 'Set levels on your loudest slot.', 'Record a stereo track (or two mono tracks panned L/R).', 'Perform the effect moves live: the handle is part of the take.'] },
      { h: 'Committing', p: ['The mic’s effects are printed into the recording. That is a creative commitment: you can’t remove the reverb later. See the next lesson for a safety net.'] }],
    tryit: { steps: ['Record one verse three times on three slots.'] }, mistakes: ['Recording mono from one side and losing stereo delay movement.'],
    diagram: 'interface', related: ['dry-and-processed', 'monitoring-gain-staging'], tools: []
  }),
  St({
    id: 'dry-and-processed', title: 'Recording dry and processed alternatives', desc: 'The mic has one output. Here is how to keep options anyway.', difficulty: 'intermediate',
    equipment: ['EP-2350', 'second microphone', 'audio interface'], learn: ['Know the single-output limit', 'Capture a dry alternative'],
    need: ['Your mic', E('Optional: a second microphone and a spare interface input')],
    sections: [{ h: 'Facts', list: [N('One stereo output carrying the processed sound. There is no separate dry output.')] },
      { h: 'Options', list: [N('Record a second take with orange on *no effect*.'), E('Put a normal microphone next to the FX-Mic and record both at once: one dry, one processed, same performance.'), N('Design a preset with high `dry-level` / low `mix` so the processed take keeps most of the voice.')] }],
    tryit: { steps: ['Tape a second mic beside the FX-Mic and record both on one take.'] }, mistakes: ['Expecting to “turn off” printed reverb later.'],
    related: ['recording-processed-vocal']
  }),
  St({
    id: 'studio-mixer', title: 'Integrating the FX-Mic with a mixer', desc: 'Channels, gain, EQ and sends for the mic.',
    equipment: ['EP-2350', 'mixer'], learn: ['Choose the right channel', 'Use mixer EQ and sends wisely'],
    sections: [{ h: 'Setup', list: [E('A stereo line channel is ideal. Two mono channels panned hard left/right also work.'), E('Mic channels: gain at minimum, pad if available, phantom off.'), 'Low-cut on the mixer helps with handling rumble.', 'Mixer reverb sends on top of the mic’s reverb usually muddy it. Use one or the other.'] }],
    tryit: { steps: ['Pan the two channels to centre and listen for anything that disappears (mono check).'] }, mistakes: ['Phantom power on a shared bus.'],
    diagram: 'mixer', related: ['managing-signal-levels']
  }),
  St({
    id: 'studio-interface', title: 'Connecting to an audio interface', desc: 'Cables, input settings and what to avoid.',
    equipment: ['EP-2350', 'audio interface'], learn: ['Pick the cable', 'Set the interface inputs'],
    sections: [{ h: 'Cable', list: [E('3.5 mm stereo (TRS) to two 6.35 mm mono (TS) jacks: the “insert” or “Y” cable. One leg to input 1, one to input 2.'), E('If your interface has one stereo 3.5 mm line input, a plain 3.5 mm stereo cable works.')] },
      { h: 'Input settings', list: [E('LINE, not INST/Hi-Z.'), E('48 V phantom off.'), 'Gain low to start.'] }],
    tryit: { steps: ['Check your interface’s manual for which inputs accept line level.'] }, mistakes: ['Using combo XLR sockets with phantom on.'],
    diagram: 'interface', related: ['studio-daw']
  }),
  St({
    id: 'studio-daw', title: 'Recording into a DAW', desc: 'Track setup, monitoring and latency.',
    equipment: ['EP-2350', 'audio interface', 'computer'], learn: ['Set up a stereo track', 'Monitor without latency'],
    sections: [{ h: 'Setup', steps: [E('Create a stereo audio track with inputs 1–2.'), E('Use the interface’s direct monitoring so you hear the mic with no delay.'), E('Turn off software monitoring on that track to avoid doubling.'), 'Record-arm, set levels on your loudest moment, record.'] },
      { h: 'Tempo and delay', p: ['The mic’s delay time is set by ear, not synced to your DAW. Set it while listening to the project at tempo.'] }],
    tryit: { steps: ['Record a take, then nudge it on the timeline until its echoes sit with the grid.'] }, mistakes: ['Hearing yourself twice: direct and through the DAW.'],
    diagram: 'interface', related: ['monitoring-gain-staging']
  }),
  St({
    id: 'studio-dawless', title: 'Using the FX-Mic with DAWless equipment', desc: 'Grooveboxes, mixers and recorders without a computer.',
    equipment: ['EP-2350', 'mixer', 'drum machine', 'synthesizer'], learn: ['Plan a computer-free rig', 'Record it'],
    sections: [{ h: 'Shapes', list: [N('Mic into K.O. II: record and sample the mic right into the groovebox (designed pairing).'), E('Mic, synth and drum machine into a small mixer, mixer into a recorder.'), E('Battery power on the mic means one less wall socket.')] }],
    tryit: { steps: ['Sample a word through the mic into your groovebox and sequence it.'] }, mistakes: ['No recorder in the chain: great jams lost.'],
    diagram: 'dawless', related: ['scenario-electronic-performer']
  }),
  St({
    id: 'monitoring-gain-staging', title: 'Monitoring, gain staging and avoiding clipping', desc: 'Headroom, safe monitoring and clean recordings.', difficulty: 'intermediate',
    equipment: ['EP-2350', 'audio interface'], learn: ['Leave headroom', 'Monitor safely', 'Spot clipping'],
    sections: [
      { h: 'Gain staging', steps: ['Mic volume about halfway.', 'Interface gain low.', 'Perform your loudest moment on your loudest slot.', E('Raise interface gain until peaks sit well below 0 dBFS. Around −12 to −6 dBFS gives comfortable headroom.')] },
      { h: 'Monitoring', list: [N('Not headphones directly from the mic: up to 2 Vrms can be very loud.'), E('Use the interface or mixer headphone output and start quiet.')] },
      { h: 'Clipping', list: ['Digital clipping is a flat, harsh crackle on peaks and can’t be undone. Distortion you designed is different: make sure the crunch you hear is the preset, not the input.'] }
    ],
    tryit: { steps: ['Record a shout on your loudest slot and check the peak meter.'] }, mistakes: ['Fixing a clipped recording with a limiter. Record it again lower.'],
    diagram: 'interface', related: ['managing-signal-levels', 'too-loud-distorted']
  }),
  St({
    id: 'recording-samples-for-later', title: 'Recording samples for future projects', desc: 'Capture sounds now that become mic samples later.',
    equipment: ['EP-2350', 'recorder'], learn: ['Record good sample material', 'Prepare it for the mic'],
    sections: [{ h: 'Workflow', steps: ['Record sounds through the mic’s effects, or clean with another mic.', 'Trim tight to the sound; short is better at ~1 MB total.', 'Name them clearly.', S('Run four of them through Sample Forge to make 1.wav–4.wav.'), 'Install and test playmodes.'] }],
    tryit: { steps: ['Record four sounds from around your home and turn them into a pack.'], tool: 'sampleforge' }, mistakes: ['Long samples with silence at the start: the grey button feels late.'],
    tools: ['sampleforge'], related: ['samples-and-playback-modes']
  }),
  St({
    id: 'organising-recordings', title: 'Organising recordings', desc: 'Name takes so you can find them and know which pack made them.',
    equipment: ['computer'], learn: ['Use a naming scheme', 'Link recordings to packs'],
    sections: [{ h: 'Naming', list: ['`2026-12-02_song-name_take03_slot2-pack-name.wav`', 'Keep a copy of the pack you used alongside the session.', 'Mark favourites as you go, not later.'] }],
    tryit: { steps: ['Rename last week’s takes with the scheme.'] }, mistakes: ['“final_final_v2.wav”.'],
    related: ['configuration-management']
  }),

  /* ───────────── ADVANCED ───────────── */
  D('adv', { id: 'adv-parallel-power', title: 'Parallel power: designing with BUS 1 and 2', desc: 'Two-path presets for clarity and destruction at once.', difficulty: 'advanced', duration: 20, perf: ['studio'], equipment: ['EP-2350'], effects: ['distortion', 'pitch', 'reverb'],
    learn: ['Design two-path presets', 'Balance them by ear'],
    sections: [{ h: 'Designs', list: [N('Clean BUS 1 + DIST BUS 2: power with words.'), N('Dry BUS 1 + HARMONY/REVERB BUS 2: a ghost behind you.'), 'Map the handle to the level of the wild path so you mix it live.'] },
      { h: 'Verify', p: [S('The Forge’s audition approximates routing. Final balance must be checked on the mic.')] }],
    tryit: { steps: ['Build one of the designs, install and compare to the serial version.'], tool: 'forge' }, mistakes: ['Trusting browser audition for final levels.'],
    tools: ['forge'], related: ['bus-routing'] }),
  D('adv', { id: 'adv-meta-modulation', title: 'Meta-modulation: the handle drives the LFO', desc: 'Control the speed of movement instead of the movement itself.', difficulty: 'advanced', duration: 15, perf: ['live', 'studio'], equipment: ['EP-2350'], effects: ['modulation'],
    learn: ['Use `target: "lfo"`', 'Design rest-slow / push-fast behaviour'],
    sections: [{ h: 'How', list: [N('Handle block with `"target": "lfo"`, `param: "speed"`, and a depth.'), 'At rest the LFO moves slowly; push and it accelerates. Wow & Flutter (Lo-Fi) and Broken Machinery (Industrial) use this.'] }],
    tryit: { steps: ['Make a square LFO on DELAY `wet-level` and put its speed on the handle: a stutter you can accelerate.'], tool: 'forge' }, mistakes: ['Too much depth: rest is already frantic.'],
    tools: ['forge'], related: ['lfo-behaviour'] }),
  D('adv', { id: 'adv-inverted-controls', title: 'Inverted controls and resting states', desc: 'Negative depth, open-at-rest filters and presets that sound right untouched.', difficulty: 'advanced', duration: 12, perf: ['live'], equipment: ['EP-2350'], effects: ['filter', 'pitch'],
    learn: ['Use negative depth', 'Design the rest state first'],
    sections: [{ h: 'Ideas', list: [N('Negative depth inverts: push to close a filter, lower pitch or remove the dry voice.'), 'A preset is heard at rest most of the time. Make rest the useful sound and the push the event.', 'Filter Drop (DJ Booth) rests open; Melting Hours (Dream Eater) bends down.'] }],
    tryit: { steps: ['Take a preset you own and invert its handle depth. Which feels more musical?'], tool: 'forge' }, mistakes: ['A rest state that only works when pushed.'],
    tools: ['forge'], related: ['handle-modulation'] }),
  D('adv', { id: 'adv-sample-instrument', title: 'Samples as an instrument', desc: 'Speed, pitch and playmodes turn four slots into a playable instrument.', difficulty: 'advanced', duration: 15, perf: ['live'], equipment: ['EP-2350'], effects: ['samples'],
    learn: ['Modulate SAMPLE speed and pitch', 'Play loops against the live voice'],
    sections: [{ h: 'Ideas', list: [N('Handle on SAMPLE `speed`: tape-stop and speed-up (Brake Down, DJ Booth).'), N('Shake on SAMPLE `pitch`: a pitch hiccup on a loop.'), 'A tonal sample (one sung note) with handle on `pitch` becomes a playable melody instrument, if you practise the positions.'] }],
    tryit: { steps: ['Record one sung note, load it, map the handle to pitch, and find three notes by feel.'], tool: 'sampleforge' }, mistakes: ['Expecting exact pitches from a lever. Learn it by ear.'],
    tools: ['sampleforge', 'forge'], related: ['samples-and-playback-modes'] }),
  D('adv', { id: 'adv-designing-a-set', title: 'Designing a four-slot set', desc: 'Build a pack as a performance arc, from home to chaos.', difficulty: 'advanced', duration: 25, perf: ['live', 'studio'], equipment: ['EP-2350'],
    learn: ['Design four related slots', 'Match samples to slots'],
    sections: [{ h: 'Method', steps: ['Write the arc: home, lift, character, chaos.', 'Give each a different handle job (space, tone, grit, pitch).', 'Make shake safe on slot 1 and wild on slot 4.', 'Choose four samples that each pair with a slot.', 'Name presets and write `comment`s describing handle and shake.'] }],
    tryit: { steps: ['Build it in the Forge, send it to the installation assistant, install and perform it.'], tool: 'forge' }, mistakes: ['Four unrelated favourites.'],
    tools: ['forge', 'fxmaker', 'assistant'], related: ['choosing-effects-for-performance'] }),
  D('adv', { id: 'adv-resampling', title: 'Resampling: the mic processing itself', desc: 'Record the mic’s output, then load it back as a sample and process it again.', difficulty: 'advanced', duration: 20, perf: ['studio'], equipment: ['EP-2350', 'recorder', 'computer'], effects: ['samples'],
    learn: ['Build sounds in generations'],
    sections: [{ h: 'Loop', steps: [E('Record a performance through a heavy slot.'), 'Trim a section.', S('Convert with Sample Forge.'), 'Load it and play it through a different slot.', 'Repeat. Each generation adds character.'] },
      { h: 'Note', list: [X('This is a second pass outside the mic. The mic doesn’t record its own output.')] }],
    tryit: { steps: ['Take one word through three generations.'], tool: 'sampleforge' }, mistakes: ['Losing track of generations. Name them g1, g2, g3.'],
    tools: ['sampleforge'], related: ['recording-samples-for-later'] }),

  /* ───────────── TROUBLESHOOTING ───────────── */
  ...[
    { id: 'mic-wont-start', title: 'The mic won’t start after installing a pack', body: [
      N('Invalid JSON stops the unit starting. Most often a missing or extra comma.'),
      N('Recovery: hold the white and grey buttons during startup to enter recovery mode, then fix or replace `config.json`.'),
      'Check: double quotes everywhere, uppercase effect names, no trailing comma after the last item.',
      S('Paste or import the file into the Forge or the installation assistant to find the error.')], tools: ['checker', 'forge'] },
    { id: 'disk-problems', title: 'The disk doesn’t appear, or says it’s full', body: [
      N('The mic must be on: press the handle after plugging in.'),
      'Use a USB-C cable that carries data, plugged directly into the computer.',
      N('“Not enough disk space” on an empty disk: reformat as FAT (Erase Disk on macOS, Format on Windows).'),
      N('Total sample storage is about 1 MB. Shrink samples with Sample Forge.')], tools: ['sampleforge', 'assistant'] },
    { id: 'no-sound-samples', title: 'No sound, or samples are silent', body: [
      N('Volume pot under the lid turned down?'),
      N('Samples need a SAMPLE row in the preset chain, or no sample sound is generated.'),
      N('The censor-beep sample mutes the mic while it plays.'),
      'Check file names are exactly `1.wav`–`4.wav` and are real WAV files.',
      'Whether samples play on the no-effect position isn’t documented. Test on a slot.'], tools: ['checker'] },
    { id: 'too-loud-distorted', title: 'Too loud, or distorted when it shouldn’t be', body: [
      N('The output is hot line level, up to 2 Vrms. Use line inputs, gain low.'),
      'Plugged into a mic input with gain up? Turn it down or use a line input.',
      'Preset adding level at full handle (DIST, EQ boost, feedback)? Lower its depth or base values.',
      N('Never connect headphones directly. Protect your hearing.')], tools: ['forge'] },
    { id: 'feedback-howl', title: 'Feedback, howling and squealing', body: [
      'The mic hears a speaker that plays the mic. Point speakers and monitors away.',
      'Push effects with lots of reverb or feedback carefully near PA speakers.',
      'Lower the channel volume before lowering your performance.',
      'In-ear or headphone monitoring (through a mixer) removes stage-monitor feedback.'], tools: [] },
    { id: 'power-behaviour', title: 'It keeps switching off / won’t switch on', body: [
      N('Power saving 5 minutes after releasing the handle; off after 20 minutes. Press the handle.'),
      N('LED blinking and won’t start: batteries low.'),
      N('USB-C powers it but doesn’t charge batteries. On USB power it stays on until unplugged.'),
      N('Remove batteries for storage.')], tools: [] },
    { id: 'firmware-updates', title: 'Updating firmware', body: [
      N('Download from teenage.engineering/downloads/ep-2350. The guide currently shows ver 1.1.2.'),
      N('Remove the lower lid, connect USB-C, hold the handle and double-click the small button above the USB port.'),
      N('A disk named FX-MIC BOOT appears. Drag the firmware file onto it and keep holding the handle until it restarts.'),
      'The hub’s troubleshooting notes that reloading by ejecting needs firmware 1.0.5 or newer.'], tools: [] },
    { id: 'best-practices', title: 'Best practices checklist', body: [
      'Back up before every install.', 'Keep one known-good pack.', 'Test every slot, handle, shake and sample before a show.', 'Line inputs, gain low, phantom off.',
      'Spare batteries and cables.', 'Subtle home slot; save chaos for moments.', 'Record your practice and listen back.'], tools: ['assistant'] }
  ].map((t) => D('help', {
    id: t.id, title: t.title, desc: 'Causes and fixes.', difficulty: 'beginner', duration: 6, perf: ['live', 'studio'], equipment: ['EP-2350'],
    learn: ['Find the cause', 'Fix it'], sections: [{ h: 'Check these', list: t.body }],
    tryit: { steps: ['Work down the list in order and test after each change.'] }, mistakes: ['Changing several things at once.'],
    tools: t.tools, related: ['installation-and-backup', 'best-practices'].filter((x) => x !== t.id)
  }))
  );
})();
