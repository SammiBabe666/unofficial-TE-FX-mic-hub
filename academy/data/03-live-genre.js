/* 05 Live Performance + 06 Genre Techniques */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const ALL = ['all genres'];
  const L = (o) => Object.assign({ cat: 'live', genres: ALL, perf: ['live'], effects: [], tools: [], related: [], next: null }, o);

  add(
  L({
    id: 'preparing-live-set', title: 'Preparing your FX-Mic for a live set',
    desc: 'The night-before and the hour-before checklists.', difficulty: 'beginner', duration: 12, equipment: ['EP-2350'],
    learn: ['Prepare power, pack and cables', 'Run a full function test', 'Pack a fallback'],
    need: ['Your mic, spare AAA batteries, a USB-C cable and power source, your output cable and adapters'],
    sections: [
      { h: 'Night before', steps: ['Install the set’s pack and back up the previous one.', 'Test every slot, handle, shake and sample.', 'Fresh batteries in, spares in the bag.', 'Write a one-line card: slot 1–4 and sample 1–4.', 'Pack a known-good pack on your laptop or phone.'] },
      { h: 'At the venue', steps: ['Plug into a line input and set the channel low before switching on.', 'Line check at performance level with the effect you’ll push hardest.', 'Walk the stage with the mic pushed to find feedback spots.'] },
      { h: 'Power on stage', list: [N('If you stop for five minutes it goes into power saving, and after 20 minutes it switches off. Press the handle before your next song.'), N('USB power keeps it on, if you can run a cable safely.')] }
    ],
    tryit: { steps: ['Write your slot card now for your current pack.'] },
    mistakes: ['Discovering mid-set that the mic switched off during a long break.'],
    related: ['configuration-management', 'managing-signal-levels', 'building-repeatable-setup'], tools: ['assistant']
  }),
  L({
    id: 'choosing-effects-for-performance', title: 'Choosing effects for performance',
    desc: 'Four slots is a setlist. Choose them as a set, not as four favourites.', difficulty: 'beginner', duration: 12, equipment: ['EP-2350'],
    learn: ['Pick four slots that cover a performance', 'Keep one slot subtle'],
    need: ['Hub packs or the Forge'],
    sections: [
      { h: 'A balanced four', list: ['**Slot 1 · home:** subtle. You could stay here all night.', '**Slot 2 · lift:** more space or echo for choruses and big moments.', '**Slot 3 · character:** the signature sound of your set.', '**Slot 4 · chaos/transition:** the big gesture, used rarely.'] },
      { h: 'Mixing packs', p: [S('ND FX Maker lets you take effects from different hub collections and put them into one four-slot pack.')] }
    ],
    tryit: { steps: ['Assign your current four slots to home, lift, character and chaos. Is one missing?'], tool: 'fxmaker' },
    mistakes: ['Four chaos slots and nowhere to come home to.'],
    tools: ['fxmaker', 'forge'], related: ['adv-designing-a-set', 'switching-effect-personalities']
  }),
  L({
    id: 'creating-dynamic-transitions', title: 'Creating dynamic transitions',
    desc: 'Builds, drops, throws and cuts between song sections.', difficulty: 'intermediate', duration: 15, equipment: ['EP-2350'], effects: ['filter', 'delay', 'samples'],
    learn: ['Build tension with the handle', 'Release on the downbeat', 'Use samples as transition markers'],
    need: ['A slot with a filter or delay on the handle'],
    sections: [
      { h: 'Techniques', list: ['**Filter build:** HIGHPASS on the handle, push slowly over 8 bars, release on the drop.', '**Echo out:** throw the last word of a section into DELAY and switch to no effect on the downbeat.', '**Riser + hit:** startstop a noise sample during the build, oneshot impact on the drop.', N('**Mute:** the factory censor-beep sample mutes the mic while it plays. Useful for a hard stop if it’s loaded.')] }
    ],
    tryit: { steps: ['Count 8 bars aloud while pushing the handle evenly. Release exactly on “one”.'] },
    mistakes: ['Releasing late. The release is the moment; practise it more than the build.'],
    related: ['ex-the-dynamic-transition', 'genre-house-disco'], tools: ['forge', 'sampleforge']
  }),
  L({
    id: 'expressive-handle', title: 'Using handle movement expressively',
    desc: 'Speed, shape and stillness: what makes handle moves musical.', difficulty: 'intermediate', duration: 12, equipment: ['EP-2350'], effects: ['modulation'],
    learn: ['Control speed of movement', 'Use the handle in time', 'Use stillness'],
    need: ['A slot with an obvious handle mapping'],
    sections: [
      { h: 'Vocabulary', list: ['**Swell:** slow push over a phrase.', '**Accent:** quick push and release on one word.', '**Hold:** push and keep it there for a section.', '**Pulse:** push on every beat, in time.', '**Stillness:** leave it alone. Contrast is what makes the moves land.'] }
    ],
    tryit: { steps: ['Perform one verse using only accents, then the same verse using only one swell.'] },
    mistakes: ['Moving the handle because you can, not because the music asks.'],
    related: ['handle-modulation', 'ex-the-moving-voice']
  }),
  L({
    id: 'creative-shake', title: 'Using shake interaction creatively',
    desc: 'Shake as a hit, a punctuation mark, or a controlled accident.', difficulty: 'intermediate', duration: 10, equipment: ['EP-2350'], effects: ['modulation'],
    learn: ['Shake in time', 'Shake as a visual moment', 'Avoid accidental triggers'],
    need: ['A slot with a clear shake mapping'],
    sections: [
      { h: 'Ideas', list: ['Shake on the snare of the last bar.', 'Shake once at the end of a phrase into echo.', 'A big theatrical shake for the audience, on a preset where it sounds great.', N('What shake changes depends on the preset. Read the hub pack guides to know what each one does.')] }
    ],
    tryit: { steps: ['Find the smallest shake that triggers your preset, and the biggest that still sounds musical.'] },
    mistakes: ['Choosing presets with harsh shake mappings for a set where you move a lot.'],
    related: ['shake-modulation', 'ex-the-unexpected-shake']
  }),
  L({
    id: 'triggering-samples-live', title: 'Triggering samples live',
    desc: 'Timing, pre-selecting and using all three playmodes on stage.', difficulty: 'intermediate', duration: 12, equipment: ['EP-2350'], effects: ['samples'],
    learn: ['Pre-select the next sample', 'Trigger on the beat', 'Manage loops'],
    need: ['A pack with samples you know'],
    sections: [
      { h: 'Technique', list: ['Select with white during a gap, fire with grey on the beat.', N('startstop loops keep playing until you press grey again. Plan where they stop.'), N('hold samples play only while held: gate them rhythmically with your thumb.'), 'Samples go through the active effect in hub packs, so switching slots while a loop plays changes the loop too.'] }
    ],
    tryit: { steps: ['Start a loop, switch through all four slots over it, stop it on a downbeat.'] },
    mistakes: ['A loop left running into the next song.'],
    related: ['samples-and-playback-modes', 'ex-rhythmic-sample-performance'], tools: ['sampleforge']
  }),
  L({
    id: 'switching-effect-personalities', title: 'Switching between effect personalities',
    desc: 'Moving between slots cleanly, and the no-effect position as a reset.', difficulty: 'beginner', duration: 8, equipment: ['EP-2350'],
    learn: ['Count presses to any slot', 'Switch on phrase boundaries'],
    need: ['Your mic'],
    sections: [
      { h: 'Technique', list: [N('Orange steps through no effect and the four slots. Know how many presses from any slot to any other.'), 'Switch in the gap between phrases, never mid-word.', 'Use no effect as a reset between songs.', 'The guide doesn’t say whether reverb and delay tails carry over when you switch. Listen on your unit before relying on it.'] }
    ],
    tryit: { steps: ['Eyes closed: go from slot 3 to slot 1 and back, five times.'] },
    mistakes: ['Overshooting a slot and cycling round again mid-song.'],
    related: ['choosing-effects-for-performance']
  }),
  L({
    id: 'avoiding-excessive-processing', title: 'Avoiding excessive processing',
    desc: 'More effect is rarely more impact. How to keep the audience with you.', difficulty: 'beginner', duration: 8, equipment: ['EP-2350'],
    learn: ['Notice over-processing', 'Use contrast'],
    need: ['A recording of yourself'],
    sections: [
      { h: 'Signs', list: ['People can’t follow the words.', 'Every section sounds the same because everything is huge.', 'The mix gets louder and muddier through the set.'] },
      { h: 'Fixes', list: ['Make slot 1 subtle and spend most time there.', 'Save extreme slots for under a tenth of the set.', 'Record your shows and listen as an audience member.'] }
    ],
    tryit: { steps: ['Time how long you spent on each slot in your last recording.'] },
    mistakes: ['Judging from where you stand. The room hears more reverb than you do.'],
    related: ['ex-the-continuous-performance']
  }),
  L({
    id: 'managing-signal-levels', title: 'Managing signal levels',
    desc: 'A hot line output, effects that change level, and how not to clip or deafen anyone.', difficulty: 'intermediate', duration: 12, equipment: ['EP-2350', 'mixer'], perf: ['live', 'studio'],
    learn: ['Set the mic volume and the channel gain together', 'Plan for effects that add level'],
    need: ['Your mic and a mixer'],
    sections: [
      { h: 'Facts', list: [N('Output up to +8 dBu / 2 Vrms, line level. The guide warns it is not for headphones and that loud sound causes hearing loss.'), N('The volume pot is under the lid.')] },
      { h: 'Routine', steps: [E('Channel gain at minimum, phantom power off, line input if available.'), 'Mic volume about halfway.', 'Perform your loudest part on your loudest slot (distortion, high feedback, pushed handle).', E('Raise the channel gain until that peaks safely, with headroom.'), 'Check the quietest slot is still audible.'] },
      { h: 'Level-changing effects', list: ['DIST, EQUALISER boosts and high DELAY feedback can all raise level. Design presets so full handle isn’t much louder than rest.'] }
    ],
    tryit: { steps: ['Run the routine on your mixer and note the gain setting for next time.'] },
    mistakes: ['Setting gain on a quiet slot, then clipping on the big one.'],
    diagram: 'mixer', related: ['monitoring-gain-staging', 'too-loud-distorted'], tools: []
  }),
  L({
    id: 'building-repeatable-setup', title: 'Building a repeatable performance setup',
    desc: 'Same pack, same cables, same levels: so every show starts from a known place.', difficulty: 'intermediate', duration: 10, equipment: ['EP-2350'], perf: ['live', 'studio'],
    learn: ['Document your rig', 'Make setup fast'],
    need: ['A notebook or phone note'],
    sections: [
      { h: 'Document', list: ['Pack name and version.', 'Slot and sample card.', 'Cables and adapters, with a spare of each.', 'Mixer channel, gain and EQ positions.', 'Mic volume pot position (mark it).'] }
    ],
    tryit: { steps: ['Photograph your mixer settings after a good rehearsal.'] },
    mistakes: ['Relying on memory under stage pressure.'],
    related: ['configuration-management', 'preparing-live-set']
  }),

  /* Scenarios */
  ...[
    { id: 'scenario-solo-vocalist', title: 'Scenario: solo vocalist', diagram: 'mixer', eq: ['mixer or PA with a line input', '3.5 mm stereo cable/adapter', 'spare AAA batteries'],
      body: ['Use the FX-Mic as your vocal mic into the PA’s line input.', 'Slot 1: light room. Slot 2: delay throws. Slot 3: your character effect. Slot 4: big space for the last song.', 'Backing track from a phone or laptop on another channel.', 'Keep the monitor wedge off-axis from the mic.'] },
    { id: 'scenario-electronic-performer', title: 'Scenario: electronic music performer', diagram: 'dawless', eq: ['small line mixer', 'synths/drum machines', 'cables for each'],
      body: ['Everything into a small mixer; the mic is one stereo channel.', 'Use the mic for vocals, spoken samples and processed one-shots over your sequences.', N('With a K.O. II, the mic can go straight into its input (designed pairing).'), 'Set mic delay time by ear to your tempo during soundcheck.'] },
    { id: 'scenario-dj', title: 'Scenario: DJ', diagram: 'dj', eq: ['DJ mixer with an AUX/LINE input', '3.5 mm → RCA or 6.35 mm cable'],
      body: ['Mic into a line/aux channel, not the low-level mic socket if you can avoid it.', 'Hype vocals and shout-outs on a light slot; echo throws on the last word.', 'Samples as performance accents: horns, risers, drops (see DJ Booth FX on the hub).', 'Keep the mic channel’s EQ low cut on to avoid rumble.'] },
    { id: 'scenario-band-member', title: 'Scenario: band member', diagram: 'band', eq: ['stereo DI or two DIs', '3.5 mm → 2× 6.35 mm cable'],
      body: ['Through a DI to the front-of-house desk. Tell the engineer: line level, stereo, no phantom.', 'Use it as a feature mic for some songs, next to your normal vocal mic.', 'Agree with the engineer on how loud slot 4 gets.', 'Check mono at soundcheck if they can only give one channel.'] },
    { id: 'scenario-experimental', title: 'Scenario: experimental performer', diagram: 'acoustic', eq: ['mixer or interface', 'objects and sound sources', 'optional speaker'],
      body: ['The mic is the instrument: point it at objects, your body, a speaker, the room.', 'Load your own field recordings as loops.', 'Map handle and shake to extreme ranges and play them slowly.', X('Controlled feedback through a speaker can be a sound source, at low volume, with a hand on the fader. Protect ears and gear.')] }
  ].map((s) => L({
    id: s.id, title: s.title, desc: 'A complete walkthrough with equipment and signal flow.', difficulty: 'intermediate', duration: 15,
    equipment: ['EP-2350', ...s.eq], need: s.eq.map((x) => E(x)), learn: ['Plan the connections', 'Plan the four slots', 'Run a safe soundcheck'],
    sections: [{ h: 'The setup', list: s.body }, { h: 'Soundcheck', steps: ['Gain low, phantom off.', 'Loudest slot first.', 'Walk the stage for feedback.', 'Test every sample.'] }],
    tryit: { steps: ['Rehearse your first two songs with exactly this rig.'] }, mistakes: ['Assuming the venue has your adapters.'],
    diagram: s.diagram, related: ['preparing-live-set', 'managing-signal-levels']
  }))
  );

  /* ───────────── GENRES ─────────────
     To add a genre: copy one block, change id/title/genres/techniques. It appears automatically. */
  const G = (id, title, genres, intro, techs, ex, tries) => ({
    id, cat: 'genre', title, desc: intro, difficulty: 'intermediate', duration: 15, genres, equipment: ['EP-2350'],
    perf: ['vocals', 'live'], effects: [...new Set(techs.flatMap((t) => t.fx || []))],
    learn: techs.map((t) => t.h), need: ['Your mic', 'The Forge, or the hub pack mentioned'],
    sections: [
      ...techs.map((t) => ({ h: t.h, list: t.list })),
      { h: 'Hub presets to study', list: ex },
      { h: 'Not just for this genre', p: ['Every technique here is a general skill. Borrow it for any music you make.'] }
    ],
    tryit: { steps: tries }, mistakes: ['Thinking an effect defines a genre. The performance does.'],
    tools: ['forge', 'fxmaker'], related: [], next: null
  });

  add(
  G('genre-house-disco', 'House and disco', ['house', 'disco', 'electronic'], 'Rhythmic delay, filter moves and vocal accents that lock to the groove.', [
    { h: 'Vocal processing', fx: ['filter', 'eq'], list: ['Short, bright space so vocals stay upfront.', 'EQUALISER presence lift; HIGHPASS to keep the kick clear.'] },
    { h: 'Rhythmic delay', fx: ['delay'], list: ['Tune DELAY `time` by ear to the groove. Throw on the last word of a phrase.'] },
    { h: 'Transition effects', fx: ['filter'], list: ['LOWPASS or HIGHPASS sweeps on the handle over 8–16 bars.'] },
    { h: 'Sample accents', fx: ['samples'], list: ['Stabs, claps or vocal chops as oneshots; a startstop loop for a breakdown.'] },
    { h: 'Performance dynamics', list: ['Stay dry in the groove, open up in breakdowns, snap back on the drop.'] }
  ], ['Club Pump and Vocal Chopper (House Music)', 'Filter Drop and Echo Throw (DJ Booth FX)'], ['Throw the last word of every 4th bar, nothing else, for a whole track.']),
  G('genre-techno-industrial', 'Techno and industrial', ['techno', 'industrial', 'electronic'], 'Saturation, metal and machine rhythm.', [
    { h: 'Saturation and distortion', fx: ['distortion'], list: ['HIGHPASS → DIST → LOWPASS with the handle on `amount`.'] },
    { h: 'Mechanical textures', fx: ['ring/ssb'], list: ['RING with a random LFO on `frequency` for unstable machinery.'] },
    { h: 'Rhythmic modulation', fx: ['modulation'], list: ['Square LFO on a filter or `wet-level` for pulsing; set speed by ear to tempo.'] },
    { h: 'Noise and atmosphere', fx: ['reverb', 'samples'], list: ['Factory noise as a startstop loop under a filtered reverb voice.'] }
  ], ['Factory Floor and Steel Pulse (Industrial Nightmare)', 'Acid Circuit (House Music)', 'Pressure Drop, Steel Rotor and Tunnel Feedback (Techno Collection: Concrete Pulse)'], ['Speak only in rhythm with a square-LFO slot for 2 minutes.']),
  G('genre-hiphop-trap', 'Hip-hop and trap', ['hip-hop', 'trap'], 'Vocal character, ad-libs, radio voices and sample play.', [
    { h: 'Vocal character', fx: ['eq', 'distortion'], list: ['Keep the verse clear: light EQ and a touch of DIST for presence.'] },
    { h: 'Ad-libs', fx: ['delay', 'pitch'], list: ['A separate slot for ad-libs: HARMONY octave down, or echo throws.'] },
    { h: 'Radio processing', fx: ['filter'], list: ['The radio recipe for intros, hooks and phone-call verses.'] },
    { h: 'Sample manipulation', fx: ['samples'], list: ['Map the handle to SAMPLE `speed` or `pitch` for tape-stop and pitch drops (Brake Down, DJ Booth).'] },
    { h: 'Performance accents', list: ['Horn or tag sample on the drop; shake on the last ad-lib.'] }
  ], ['Vinyl Soul, Telephone Soul and Crate Digger (Hip-Hop & Beat Culture: Boom Bap Laboratory)', '808 Pressure, Glitch Talk and After Hours (Hip-Hop & Beat Culture: Trap Signal)', 'Slapback Memory and Dusty Sampler (Lo-Fi)', 'Brake Down (DJ Booth FX)'], ['Perform a verse on slot 1 and every ad-lib on slot 2.']),
  G('genre-ambient-drone', 'Ambient and drone', ['ambient', 'drone', 'sound art'], 'Space, slowness and long-form texture.', [
    { h: 'Spacious processing', fx: ['reverb', 'delay'], list: ['DELAY into REVERB, low-passed, high feedback but controlled.'] },
    { h: 'Long-form textures', fx: ['samples'], list: ['Startstop drones of your own voice or field recordings.'] },
    { h: 'Slow movement', fx: ['modulation'], list: ['Very slow sine LFOs. Handle moves that take a minute.'] },
    { h: 'Atmospheric layering', list: ['Hum, breathe and whisper into the space instead of singing over it.'] },
    { h: 'Soundscape construction', list: [E('Record several long takes and layer them later in a DAW or on a multitrack.')] }
  ], ['Lucid Echo and Weightless (Dream Eater)', 'Digital Haze (Lo-Fi)'], ['Perform a five-minute piece with one slot and no more than three handle moves.']),
  G('genre-rock-metal', 'Rock, metal and punk', ['rock', 'metal', 'punk'], 'Grit, aggression and big dynamic vocal effects.', [
    { h: 'Vocal grit', fx: ['distortion'], list: ['DIST with `mix` around half to keep words; parallel BUS for screams.'] },
    { h: 'Distorted textures', fx: ['distortion', 'filter'], list: ['Megaphone: HIGHPASS + heavy DIST + LOWPASS.'] },
    { h: 'Feedback-inspired processing', fx: ['delay'], list: [N('DELAY `echo` near the top for a runaway build, brought back by releasing the handle.'), X('Real acoustic feedback is uncontrolled. Keep it a sound design trick at low volume, not a stage habit.')] },
    { h: 'Dynamic vocal effects', list: ['Clean verse, handle into grit for the chorus.'] },
    { h: 'Instrument processing', list: ['Mic a guitar amp through a spring slot (see {{inst-electric-guitar}}).'] }
  ], ['Pressure System and Collapse Protocol (Industrial Nightmare)', 'Dirty Channel (DJ Booth FX)'], ['Sing a chorus clean, then repeat it with the handle driving `amount`.']),
  G('genre-pop-rnb', 'Pop and R&B', ['pop', 'r&b'], 'Polished space, smooth movement and tasteful accents.', [
    { h: 'Vocal space', fx: ['reverb'], list: ['Short reverb, highpassed, dry-level high.'] },
    { h: 'Layering techniques', fx: ['pitch'], list: ['HARMONY with dry voice for a subtle double; record extra layers in the studio.'] },
    { h: 'Delay accents', fx: ['delay'], list: ['Echo throws on the end of hook lines.'] },
    { h: 'Smooth modulation', fx: ['modulation'], list: ['Slow sine LFO on filter cutoff, very small depth.'] },
    { h: 'Character effects', list: ['One special slot for a bridge or intro.'] }
  ], ['Hands Up (House Music)', 'Pillow Talk (Dream Eater)', 'Starlight Lift and Candy Rave (Techno Collection: Neon Euphoria)'], ['Sing a hook three times: dry, with throws, with a doubled HARMONY.']),
  G('genre-witch-house-experimental', 'Witch house and experimental', ['witch house', 'experimental'], 'Dark texture, lo-fi decay and unusual modulation.', [
    { h: 'Dark vocal textures', fx: ['pitch', 'reverb'], list: ['HARMONY down, huge reverb, whisper.'] },
    { h: 'Lo-fi processing', fx: ['distortion', 'filter'], list: ['Low-passed DIST, slow pitch wobble.'] },
    { h: 'Unusual modulation', fx: ['ring/ssb', 'modulation'], list: ['SSB with the handle driving the shift; random LFOs.'] },
    { h: 'Distorted ambience', fx: ['reverb', 'distortion'], list: ['DIST *after* REVERB so the room itself breaks.'] },
    { h: 'Experimental performance', list: ['Perform with breath and silence; use samples of your own body sounds.'] }
  ], ['Nola Drift FX and Witch House FX collections', 'Wakeless and Mirror Voice (Dream Eater)'], ['Make a 60-second piece using only breath and one slot.']),
  G('genre-acoustic-folk', 'Acoustic and folk', ['acoustic', 'folk'], 'Natural space and subtle enhancement that respects the song.', [
    { h: 'Natural-sounding space', fx: ['reverb'], list: ['Short reverb or SPRING at low mix.'] },
    { h: 'Vocal enhancement', fx: ['eq'], list: ['Gentle HIGHPASS to remove rumble.'] },
    { h: 'Instrument ambience', list: ['Mic the instrument through a light space slot as a layer (see {{inst-acoustic}}).'] },
    { h: 'Subtle processing', list: ['If listeners notice the effect, it might be too much here, unless that’s the point.'] },
    { h: 'Creative performance accents', list: ['One echo throw per song; an octave-down HARMONY for a final line.'] }
  ], ['Spring Exit (DJ Booth FX)', 'Slapback Memory (Lo-Fi)'], ['Play a whole song on slot 1 and use slot 2 only once.'])
  );
})();
