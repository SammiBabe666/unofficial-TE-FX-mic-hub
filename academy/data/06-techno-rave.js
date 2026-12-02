/* Techno, rave and Eurodance lessons (added with the TECHNO COLLECTION).
   Every technique works with any pack or with the Forge: the collection is
   mentioned as one place to hear it, never as a requirement. */
(function () {
  const { N, E, X, S, add } = window.ACADEMY;
  const base = (o) => Object.assign({ perf: ['vocals', 'live'], equipment: ['EP-2350'], effects: [], tools: [], related: [], next: null }, o);

  add(
  base({
    id: 'techno-underground-performance', cat: 'genre', title: 'Performing underground techno with the FX-Mic',
    desc: 'Short phrases, repetition and pressure: using the mic as one more machine in a warehouse set.',
    difficulty: 'beginner', duration: 15, genres: ['techno', 'industrial', 'electronic'], effects: ['distortion', 'eq', 'filter', 'delay', 'samples'],
    learn: ['Choose words and phrases that work over a kick', 'Build a four-position set: clean, pressure, machine, space', 'Use repetition as a performance tool'],
    need: ['Your mic', 'A techno track, a drum machine, or a loop sample on the white and grey buttons'],
    sections: [
      { h: 'The voice in techno', list: ['Techno vocals are rarely songs. They are **chants, counts, single words and breaths** repeated until they become part of the groove.', 'Leave space: one phrase every 8 or 16 bars hits harder than constant talking.', 'Low and close to the mic reads as pressure; a whisper through heavy drive can be louder than a shout.'] },
      { h: 'A four-position set', list: ['**Clean:** for anything the crowd must understand.', '**Pressure:** HIGHPASS → low EQUALISER boost → DIST, handle on DIST `mix` so it gets heavier without jumping in level.', '**Machine:** RING at a few hundred Hz plus a short DELAY, so one word becomes a mechanical rhythm.', '**Space:** a dark, dotted-8th DELAY into REVERB for breakdowns.', S('Build any of these in the Forge, or hear them in Pressure Drop, Steel Rotor and Tunnel Feedback (Techno Collection: Concrete Pulse).')] },
      { h: 'Locking to the kick', list: [N('The mic has no tempo sync. Delay `time` and LFO `speed` run freely.'), 'For a beat-rate LFO, speed = BPM ÷ 60 (130 BPM → 2.17). For 16th-note echoes, time = 15 ÷ BPM (130 BPM → 0.115).', 'Retune by ear at soundcheck; a slightly drifting LFO can sound hypnotic, a drifting delay usually doesn’t.'] },
      { h: 'Samples as instruments', list: [N('Each pack has four samples: a startstop loop keeps going until you press grey again, a oneshot fires once.'), 'Use a loop as a bed and a oneshot (a stab, a hit) as punctuation. Every sample runs through the active effect when SAMPLE is row 0 of the chain.'] }
    ],
    tryit: { steps: ['Pick one word. Repeat it on every 4th bar for two minutes over a kick, moving only between clean and your pressure position.'], tool: 'forge' },
    mistakes: ['Talking over every bar.', 'Putting the heaviest effect on the slot you use most.'],
    tools: ['forge', 'fxmaker'], related: ['genre-techno-industrial', 'handle-industrial-rhythm', 'effects-without-losing-clarity']
  }),
  base({
    id: 'handle-industrial-rhythm', cat: 'live', title: 'Using handle movement for industrial rhythmic expression',
    desc: 'Play the handle like a fader on a drum machine: in time, in short strokes, as rhythm.',
    difficulty: 'intermediate', duration: 15, genres: ['techno', 'industrial', 'electronic', 'all genres'], effects: ['distortion', 'ring/ssb', 'filter', 'modulation'],
    learn: ['Move the handle in rhythm, not just up and down once', 'Choose handle targets that respond quickly', 'Combine handle rhythm with an LFO'],
    need: ['A position with the handle on a fast-responding parameter (DIST `mix`, RING `mix`, a filter `cutoff`)'],
    sections: [
      { h: 'How the handle works', list: [N('Each preset maps the handle to one setting with `row`, `param` and `depth`. Negative depth inverts it.'), 'The hub packs read that as value = base + depth × handle position, so the handle is a continuous controller you can play in rhythm, like a crossfader.'] },
      { h: 'Good rhythmic targets', list: ['**DIST `mix`:** grit on, grit off. Strong on chants.', '**RING `mix`:** voice to metal and back. Very mechanical.', '**LOWPASS `cutoff`:** muffled to open. Classic and forgiving.', 'Avoid long reverb tails as a rhythm target: they smear every stroke.'] },
      { h: 'Strokes', steps: ['Hold a sustained sound ("ahh", a hum or a looping sample).', 'Push in on every kick for one bar: four short strokes.', 'Now on the off-beats only.', 'Now a pattern: short-short-long, repeated.', 'Release fully between strokes so each one has a clear attack.'] },
      { h: 'Handle against an LFO', list: ['A position with an 8th-note LFO already moves on its own. Your handle strokes on the beat play against it: two rhythms from one hand.', S('Steel Rotor (Techno Collection) does exactly this: ring mix on the handle, an 8th-note resonant band on the LFO.')] }
    ],
    tryit: { steps: ['Loop any drum sample. Play the handle on the off-beats for 32 bars without losing time.'] },
    mistakes: ['Big slow sweeps when you meant rhythm.', 'Strokes so deep the level jumps: set the output volume with the handle fully pushed.'],
    tools: ['forge'], related: ['techno-underground-performance', 'shake-rave-transitions', 'creating-dynamic-transitions']
  }),
  base({
    id: 'eurodance-euphoric-vocals', cat: 'genre', title: 'Creating euphoric Eurodance vocal performances',
    desc: 'Big hooks, bright air, harmonies and echoes: the 90s rave chorus on one microphone.',
    difficulty: 'beginner', duration: 15, genres: ['eurodance', 'pop', 'electronic'], effects: ['eq', 'pitch', 'delay', 'reverb', 'modulation'],
    learn: ['Brighten a voice without making it harsh', 'Add a harmony or octave layer with HARMONY', 'Lift a chorus with space on the handle'],
    need: ['Your mic', 'A track or loop around 135–140 BPM, or the samples in your pack'],
    sections: [
      { h: 'The Eurodance voice', list: ['Choruses are **big, simple and repeated**: "oh-oh", "hey", one-line hooks.', 'Verses are often spoken or rapped in rhythm, then the chorus opens up.', 'Brightness and space say "euphoric"; low-mid weight says "club". You can have both on different positions.'] },
      { h: 'Brightness and air', list: ['HIGHPASS to clear rumble, then an EQUALISER band high up (CUTOFF around 0.8) with a small positive GAIN.', 'A slow sine LFO with a small depth on that GAIN makes the air glitter without sounding like an effect.'] },
      { h: 'Harmonies', list: [N('HARMONY has `pitch` from 0.5 to 2.0 (an octave down to an octave up). With `dry-level` up, your voice and the harmony sound together.'), '1.5 is a fifth up, 2.0 an octave up. Only the exact ratios are in tune: map the handle across them only if you want a playful bend.', X('For full three-part harmonies, record layers in a DAW. The mic adds one harmony voice per position.')] },
      { h: 'The lift', list: ['Put REVERB `wet-level` on the handle: verse at rest, chorus pushed. Shake on REVERB `time` for a long tail on the final word.', S('Hear it in Starlight Lift and Candy Rave (Techno Collection: Neon Euphoria), or build it in the Forge.')] }
    ],
    tryit: { steps: ['Sing a four-word hook three times: dry, bright with air, then bright with the handle pushed into the hall on the last word.'], tool: 'forge' },
    mistakes: ['A harmony sitting between notes for a whole chorus.', 'So much reverb the hook stops being singable along with.'],
    tools: ['forge', 'fxmaker'], related: ['effects-without-losing-clarity', 'shake-rave-transitions', 'genre-pop-rnb']
  }),
  base({
    id: 'shake-rave-transitions', cat: 'live', title: 'Using shake for dynamic rave transitions',
    desc: 'One flick of the wrist as a build, a drop or a full stop.',
    difficulty: 'intermediate', duration: 12, genres: ['techno', 'eurodance', 'house', 'electronic', 'all genres'], effects: ['delay', 'reverb', 'distortion'],
    learn: ['Know what shake can and can’t do', 'Place shakes on the structure of a track', 'Pick shake targets for builds, drops and tails'],
    need: ['A position with something useful on shake: DELAY `echo`, REVERB `time`, DIST `amount` or `mix`'],
    sections: [
      { h: 'What shake is', list: [N('Shaking the mic briefly changes one setting of the current effect, with the same `row`/`param`/`depth` targeting as the handle.'), 'It is an accent, not a switch: it comes back by itself, which makes it a good home for big moves like a feedback swell.'] },
      { h: 'Three shake jobs', list: ['**Build:** shake on DELAY `echo` on the last beat before a drop: the echoes swell into the silence.', '**Drop:** shake on DIST `amount` exactly on the downbeat: one slammed word.', '**Tail:** shake on REVERB `time` on the final word of a section: a long glow into the breakdown.'] },
      { h: 'Timing', list: ['Count 8 or 16 bars and shake on the "1" or the "and" before it. Shaking on random beats sounds like an accident.', 'One shake per section is usually enough.'] },
      { h: 'Safety', list: [N('Delay feedback near the top of its range can build quickly. Hub packs keep worst-case feedback at or below 0.85 so echoes always decay.'), 'Set the output volume with the handle fully pushed and a shake fired, so the loudest moment never clips.'] }
    ],
    tryit: { steps: ['Play along to a track and shake only on the last beat before each drop. Nowhere else.'] },
    mistakes: ['Shaking constantly so it stops meaning anything.', 'A shake target that does nothing on your voice (e.g. a SAMPLE parameter) when you meant to affect the mic.'],
    tools: ['forge'], related: ['creating-dynamic-transitions', 'handle-industrial-rhythm', 'eurodance-euphoric-vocals']
  }),
  base({
    id: 'effects-without-losing-clarity', cat: 'vocal', title: 'Performing with effects without losing vocal clarity',
    desc: 'Keep every word understandable while the effect still does its job. For every genre and every level.',
    difficulty: 'beginner', duration: 12, genres: ['all genres'], perf: ['vocals', 'live', 'studio'], effects: ['eq', 'filter', 'delay', 'reverb', 'distortion'],
    learn: ['Design presets that rest close to clean', 'Use dry-level and mix so the original voice stays', 'Decide where clarity matters in a set'],
    need: ['Your mic and any pack, or the Forge'],
    sections: [
      { h: 'Rest close to clean', list: ['The most useful performance presets sound almost clean with the handle at rest and only transform as you push.', 'Put the drastic move on the handle, not in the base settings.'] },
      { h: 'Keep the dry voice', list: [N('DELAY and REVERB have a `dry-level`: keep it at 1.0 so your voice stays at full level and the effect sits behind it.'), 'For distortion, put the handle on DIST `mix` rather than `amount`: the clean voice stays underneath the grit.', 'HIGHPASS the space, not the voice: a high `highpass-cutoff` on the delay or reverb stops the low end turning to mud.'] },
      { h: 'Keep a clean position', list: ['The orange button’s cycle includes the mic’s own no-effect position, which no pack overwrites.', 'Some packs also give you a clean preset that still plays samples (Clean Signal in the Techno Collection). Use it for anything people must understand: names, announcements, lyrics that carry the story.'] },
      { h: 'Diction for effects', list: ['Consonants are what make words clear. Exaggerate them slightly on effected positions.', 'Leave tiny gaps between phrases so echoes have somewhere to go.'] }
    ],
    tryit: { steps: ['Read the same sentence on every position of your pack. Rank them by clarity, then move the clearest to where you need words most.'] },
    mistakes: ['Effects so wet that the words disappear.', 'Using the clean position only for soundcheck.'],
    tools: ['forge', 'fxmaker'], related: ['techno-underground-performance', 'eurodance-euphoric-vocals', 'choosing-effects-for-performance']
  })
  );
})();
