/* Drum & Bass and Jungle lessons (added with the DRUM & BASS / JUNGLE collection).
   Techniques work with any pack or with the Forge: the collection is named as one
   place to hear them, never as a requirement. Hardware claims are checked against
   the official EP-2350 guide and tagged N / E / X / S as everywhere else. */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const base = (o) => Object.assign({ cat: 'dnb', perf: ['vocals', 'live'], equipment: ['EP-2350'], effects: [], tools: [], related: [], next: null, genres: ['drum & bass', 'jungle', 'electronic'] }, o);

  add(
  base({
    id: 'dnb-mic-performance', title: 'Understanding drum & bass microphone performance',
    desc: 'Why MCs at 170 BPM sound the way they do, and how to translate that to the FX-Mic.',
    difficulty: 'beginner', duration: 12, effects: ['distortion', 'delay', 'filter'],
    learn: ['Hear the half-time feel under a 170 BPM beat', 'Choose short, rhythmic phrases', 'Plan where effects go in a set'],
    need: ['Your mic', 'A drum & bass track, or a break loop on the white and grey buttons'],
    sections: [
      { h: 'Two tempos at once', list: ['Drum & bass runs around 160–176 BPM, but the bass and the snare often feel half that speed. MCs ride either one: fast double-time flows on the hats, or slow calls on the half-time snare.', 'Count the snare on 2 and 4 of the half-time bar: that\'s where most calls land.'] },
      { h: 'What MCs actually say', list: ['Short calls, hosting, counting into drops and lots of space between lines.', 'Use your own words. Repeating a famous MC\'s lines is copying someone else\'s performance.'] },
      { h: 'Where effects go', list: ['Keep words that matter on the mic\'s own no-effect position.', N('The orange button steps through no effect and the four preset slots, so a set can be: clean → pressure → stutter → space.'), 'Put the heaviest effect on the position you use least.'] }
    ],
    tryit: { steps: ['Loop a break. For two minutes, say one short phrase on every 4th half-time snare, nothing else.'], tool: 'fxmaker' },
    mistakes: ['Filling every bar.', 'Rapping at double time with a long echo on, so every word smears.'],
    tools: ['fxmaker'], related: ['dnb-sub-pressure-drops', 'dnb-breakneck-stutters', 'jungle-chopper-intro']
  }),
  base({
    id: 'dnb-sub-pressure-drops', title: 'Using Sub Pressure for bass-heavy vocal drops',
    desc: 'Make a single word feel like it comes out of the bass bins.',
    difficulty: 'beginner', duration: 10, effects: ['eq', 'distortion', 'filter'],
    learn: ['Build a low-end vocal colour with EQ and DIST', 'Use the handle as a "drop" control', 'Avoid getting too loud'],
    need: ['Sub Pressure (Bassline Warfare), or any position with a low EQUALISER boost into DIST'],
    sections: [
      { h: 'The recipe', list: [N('EQUALISER is a single bell band: CUTOFF, Q and GAIN (−1 to 1). A low CUTOFF with positive GAIN pushes the chest of the voice.'), N('DIST has `amount` (0–40) and `mix` (0–1). Putting the handle on `mix` makes it heavier without a sudden jump.'), 'A LOWPASS after the distortion keeps the grit from fizzing.'] },
      { h: 'Performing a drop', steps: ['Rest the handle and talk over the build.', 'On the last bar, push slowly.', 'On the drop, say one word with the handle fully in, and shake on the first kick.'] },
      { h: 'Level', list: [N('There is no limiter. Set the volume knob under the lid with the handle fully pushed.'), N('The guide says the mic is made for a K.O. II or a mixer, and can be very loud straight into headphones.')] }
    ],
    tryit: { steps: ['Pick one word. Perform it three times: handle at rest, half, full. Which one reads as a drop?'] },
    mistakes: ['Holding the handle fully in for a whole verse.', 'Turning the volume up at rest, then clipping on the drop.'],
    tools: ['forge', 'fxmaker'], related: ['dnb-mic-performance', 'dnb-dub-transitions']
  }),
  base({
    id: 'dnb-breakneck-stutters', title: 'Creating rhythmic stutters with Breakneck',
    desc: 'A square-wave gate on your voice: rhythm without a stutter button.',
    difficulty: 'intermediate', duration: 15, effects: ['modulation', 'delay'],
    learn: ['How an LFO can gate a voice', 'How handle → LFO speed changes the rhythm', 'Why the rates are fixed'],
    need: ['Breakneck (Bassline Warfare), or the Forge'],
    sections: [
      { h: 'How the gate works', list: [N('An LFO has four shapes: sine, square (on/off), sawtooth and random.'), 'Breakneck points a square LFO at the DELAY\'s `dry-level`, so your direct voice switches on and off while the delay\'s short repeats keep sounding.', N('The EP-2350 has no stutter block. This is built from documented LFO and DELAY settings.')] },
      { h: 'The handle speeds it up', list: [N('A handle block with `"target": "lfo"` and `"param": "speed"` changes the LFO speed as you push. That\'s documented in the guide.'), 'Breakneck roughly doubles the gate rate at full push: steady chops at rest, a buzz at full.'] },
      { h: 'No tempo sync', list: [N('The mic has no tempo sync, and the guide gives no unit for LFO speed.'), 'The values were chosen for about 172 BPM, assuming speed is in cycles per second. Treat that as a starting point and tune by ear.'] }
    ],
    tryit: { steps: ['Hold one vowel ("ayyy") and slowly push the handle. Stop where the chop sits with your track.'], tool: 'forge' },
    mistakes: ['Long sentences on a gate: the words fall into the gaps.', 'Expecting the chops to follow a tempo change.'],
    tools: ['forge'], related: ['jungle-chopper-intro', 'live-vs-prerecorded-chopping']
  }),
  base({
    id: 'jungle-chopper-intro', title: 'Introduction to Jungle Chopper',
    desc: 'The signature live vocal-chop effect: what it is, what it isn\'t, and how to play it.',
    difficulty: 'beginner', duration: 18, effects: ['modulation', 'delay', 'samples'],
    learn: ['What vocal chopping is', 'The difference between a live input effect and a triggered sample', 'Handle and shake on Jungle Chopper', 'Short rhythmic phrases and Rewind transitions'],
    need: ['Concrete Rainforest, or the Jungle FX Arsenal install-ready pack (same effects)'],
    sections: [
      { h: 'What vocal chopping is', list: ['In classic jungle, producers cut vocal recordings into pieces and replayed them in new orders, and MCs stuttered and repeated words live. Both turn words into rhythm.'] },
      { h: 'What Jungle Chopper does', list: ['A gate opens and shuts on your **live voice** in uneven random steps while a short DELAY repeats what got through. Phrases come out cut up, stuttered and rearranged.', N('The guide documents no live buffering, freeze, capture or retrigger, so the mic can\'t record your voice and replay it in a new order. Jungle Chopper is the closest honest version: an LFO with the `random` shape on the DELAY `dry-level`, plus the delay\'s repeats.')] },
      { h: 'Live input vs triggered sample', list: ['**Live input effect:** processes whatever the mic hears, as it happens. That\'s Jungle Chopper.', N('**Triggered sample:** a WAV you play with the grey button. With SAMPLE first in the chain, it goes through the same effect.'), 'Together: chop your voice live, then fire a sample through the same gate. More in {{live-vs-prerecorded-chopping}}.'] },
      { h: 'Handle and shake', list: ['**Handle:** speeds up the chops (handle → LFO speed). At rest the chops are loose; fully in they\'re rapid-fire.', '**Shake:** a stutter burst. The delay feedback jumps, so the last fragment repeats before fading.', N('Shake is documented as a change when the unit is shaken. How strong it feels depends on how hard you shake.')] },
      { h: 'Short rhythmic phrases', steps: ['Choose a two- or three-word phrase of your own.', 'Say it on the beat, over and over. Let the gate rearrange it.', 'Push the handle on the last bar of an 8.', 'Shake on the drop.'] },
      { h: 'Transitions with Rewind', list: ['Load the Jungle FX Arsenal: **rewind** is on white 1.', 'Before a switch, chop a phrase, then fire rewind through Jungle Chopper with grey. The spinback gets chopped too.', 'Switch the orange button to a calmer position on the first beat after.'] },
      { h: 'Other characters', list: ['Three more characters (Machine Gun, Ghost Repeat, Rave Cut) are in {{tool:fxmaker}} and in the collection\'s files. Swap one into position 4, or combine Jungle Chopper with Breakneck and Dub Canopy in one custom pack.'] }
    ],
    tryit: { steps: ['Two minutes: chop one phrase live, fire rewind on bar 8, step to Dub Canopy, repeat.'], tool: 'fxmaker' },
    mistakes: ['Long sentences on Jungle Chopper.', 'Expecting it to record and replay your voice: it gates it live.', 'Shaking constantly: a burst means more when it\'s rare.'],
    tools: ['fxmaker', 'sampleforge'], related: ['live-vs-prerecorded-chopping', 'dnb-fx-arsenal-performance', 'dnb-breakneck-stutters']
  }),
  base({
    id: 'live-vs-prerecorded-chopping', title: 'Live vocal gating versus prerecorded vocal chopping',
    desc: 'Two different tools that sound related: when to use each, and how to combine them.',
    difficulty: 'intermediate', duration: 12, effects: ['modulation', 'samples'],
    learn: ['What the mic can do live', 'What needs a prerecorded sample', 'How to combine them'],
    need: ['Any gate-style position (Jungle Chopper, Breakneck), and a WAV of your own phrase'],
    sections: [
      { h: 'Live gating', list: ['Works on anything the mic hears, in real time. The order of your words never changes: the gate decides which parts come through.'] },
      { h: 'Prerecorded chopping', list: [X('Rearranging the order of words (cut, reorder, replay) needs a recording. Record a phrase, chop it in a DAW or sampler, and save the result as a WAV.'), N('Load it as one of the four samples. Play modes: `oneshot` plays it once, `hold` while you hold grey, `startstop` loops until pressed again.'), 'Tapping grey repeatedly retriggers it by hand: hand-played chops.'] },
      { h: 'Combining them', list: ['A rearranged phrase (sample) through a live gate (Jungle Chopper) gives you both: new word order and live rhythm.', 'Bring your own phrase into the mic\'s format with {{tool:sampleforge}}.'] }
    ],
    tryit: { steps: ['Record your phrase, chop it into a new order, make it 1.wav with Sample Forge, and play it through Jungle Chopper.'], tool: 'sampleforge' },
    mistakes: ['Calling a gate "sampling" when you describe your set.'],
    tools: ['sampleforge', 'fxmaker'], related: ['jungle-chopper-intro', 'dnb-fx-arsenal-performance']
  }),
  base({
    id: 'dnb-fx-arsenal-performance', title: 'Performing with the Jungle FX Arsenal',
    desc: 'Rewind, air horn, laser zap and riser: four hits as punctuation, not decoration.',
    difficulty: 'beginner', duration: 10, effects: ['samples', 'delay'],
    learn: ['Where each hit belongs in a set', 'Firing hits through an effect', 'Leaving space'],
    need: ['The Jungle FX Arsenal install-ready pack, or the four hits in your own pack'],
    sections: [
      { h: 'The four hits', list: ['**Rewind:** before a restart or a switch.', '**Air horn:** on a drop, once.', '**Laser zap:** answers a call or marks a fill.', '**Riser:** the last two bars before a drop.'] },
      { h: 'Through the effect', list: [N('White picks a sound, grey plays it. With SAMPLE first in the chain, the hit goes through the active position.'), 'The riser through Dub Canopy, the laser through Jungle Chopper, the rewind through Pirate Frequency: same hit, different meaning.'] },
      { h: 'Restraint', list: ['One horn on the drop is a moment. Ten in a row is noise. Pick one hit per section.'] }
    ],
    tryit: { steps: ['Over a break: riser into a drop, one horn, then nothing for 16 bars.'] },
    mistakes: ['Hitting the horn over your own words.', 'Forgetting which white slot is selected before the drop.'],
    tools: ['fxmaker', 'sampleforge'], related: ['jungle-chopper-intro', 'dnb-call-and-response']
  }),
  base({
    id: 'dnb-pirate-radio-voice', title: 'Pirate-radio vocal processing',
    desc: 'The narrow, hissy, fading voice of an unlicensed station, from clear to degraded.',
    difficulty: 'beginner', duration: 10, effects: ['filter', 'eq', 'distortion', 'ring/ssb'],
    learn: ['Build a radio band with HIGHPASS and LOWPASS', 'Add transmission grit and interference', 'Use the handle as a tuning control'],
    need: ['Pirate Frequency (Concrete Rainforest), or the Forge'],
    sections: [
      { h: 'The band', list: [N('HIGHPASS and LOWPASS each have one `cutoff` (0–1). Raise the high-pass and lower the low-pass and the voice gets narrow.'), 'An EQUALISER bump in the middle gives the "honk" of a small speaker.'] },
      { h: 'Interference', list: ['A little DIST adds broadcast grit.', 'RING at a high frequency with a tiny `mix` adds a thin whine; put shake on that `mix` for interference bursts.', 'A random-shape LFO on the low-pass makes the signal fade in and out.'] },
      { h: 'Tuning in', list: ['Put the handle on the HIGHPASS `cutoff`: clear at rest, degraded at full push. Host clearly, then "lose the signal" on the last word.'] }
    ],
    tryit: { steps: ['Do a station ident of your own: clear, then tune away on the final word with the handle.'], tool: 'forge' },
    mistakes: ['So narrow that the words disappear.'],
    tools: ['forge'], related: ['dnb-call-and-response', 'dnb-dub-transitions']
  }),
  base({
    id: 'dnb-dub-transitions', title: 'Using Dub Canopy for transitions',
    desc: 'Dub echoes and spring reverb to carry a word across a switch.',
    difficulty: 'beginner', duration: 10, effects: ['delay', 'reverb'],
    learn: ['Leave a word hanging in the echoes', 'Throw echoes with shake', 'Switch positions under a tail'],
    need: ['Dub Canopy (Concrete Rainforest), or any DELAY + REVERB position'],
    sections: [
      { h: 'The sound', list: [N('REVERB has a `spring-mix` for the metallic spring sound. DELAY `echo` is the feedback.'), 'A darker delay filter makes each repeat duller than the last, like tape dub.'] },
      { h: 'The transition', steps: ['End a phrase on one strong word.', 'Push the handle as it echoes: the repeats come forward.', 'Shake once for a throw.', 'Switch the orange button while the echoes are still going.'] },
      { h: 'Tempo', list: [N('No tempo sync. Dub Canopy\'s delay time was chosen for a dotted 8th around 165 BPM, assuming the guide\'s unitless `time` is in seconds. Tune by ear.')] }
    ],
    tryit: { steps: ['Practise ending eight phrases in a row on one echoed word, each followed by a switch.'] },
    mistakes: ['Talking over your own echoes.'],
    tools: ['forge'], related: ['dnb-sub-pressure-drops', 'dnb-pirate-radio-voice']
  }),
  base({
    id: 'dnb-call-and-response', title: 'Building call-and-response performances',
    desc: 'Answer yourself: a call on one position, the response on another, or from a sample.',
    difficulty: 'intermediate', duration: 12, effects: ['samples', 'delay', 'filter'],
    learn: ['Structure a call and response', 'Use positions as voices', 'Answer with a sample'],
    need: ['Any pack'],
    sections: [
      { h: 'The shape', list: ['A call (short, strong), a gap, a response (shorter, different colour). Four bars each is a good start.'] },
      { h: 'Positions as two voices', list: ['Call on the clean position, response on Pirate Frequency: you and the radio.', 'Call on Sub Pressure, response through Jungle Chopper.'] },
      { h: 'Answering with a sample', list: [N('The grey button plays the selected sample: the response can be a laser zap, a horn, or a phrase of your own.')] },
      { h: 'With a crowd', list: ['Make the response simple enough for people to shout back. Leave a full bar of silence for them.'] }
    ],
    tryit: { steps: ['Write a four-bar call and a two-word response. Perform it eight times, changing only the response position.'] },
    mistakes: ['Responses longer than the call.'],
    tools: ['fxmaker'], related: ['dnb-fx-arsenal-performance', 'dnb-pirate-radio-voice']
  }),
  base({
    id: 'dnb-koii-mixer-setup', title: 'Combining FX-Mic effects with a K.O. II and external mixers',
    desc: 'Getting the mic, a K.O. II and other gear into one sound system.',
    difficulty: 'intermediate', duration: 12, perf: ['vocals', 'live', 'studio'], equipment: ['EP-2350', 'EP-133 K.O. II', 'mixer'], effects: ['samples'],
    learn: ['What the guide says about connecting the mic', 'A mixer setup for a set', 'Keeping levels safe'],
    need: ['Your mic', 'A K.O. II or a mixer'],
    sections: [
      { h: 'What the guide says', list: [N('The mic has a stereo line output. The guide says to hook it up to your sound system or straight into a K.O. II, and that it\'s made for a K.O. II or a mixer, not headphones.'), N('Volume is the round orange knob under the lid.')] },
      { h: 'Into a K.O. II', list: [N('Plug the mic\'s output into the K.O. II and your voice joins its output.'), E('Check the K.O. II\'s own guide for what it does with its input (sampling it, passing it through). That part is the K.O. II\'s, not the mic\'s.')] },
      { h: 'Into a mixer', list: [E('Mic on one stereo channel, drum machine or DJ setup on others. That lets you EQ and fade the mic separately and send it to an external effect.'), 'No tempo sync on the mic: set the rhythmic effects by ear to the tempo you\'ll play.'] },
      { h: 'Levels', list: ['Set the mic\'s volume with the handle fully pushed on your loudest position, then bring the channel up on the mixer.'] }
    ],
    tryit: { steps: ['Line-check every position at full handle before the set. Mark the loudest one.'] },
    mistakes: ['Headphones straight into the mic.', 'Setting the level at rest, then clipping on full push.'],
    tools: ['assistant'], related: ['dnb-sub-pressure-drops', 'dnb-mic-performance']
  })
  );
})();
