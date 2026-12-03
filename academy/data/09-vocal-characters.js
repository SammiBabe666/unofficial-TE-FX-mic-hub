/* 12 Vocal Characters (added with the Vocal Character Library, characters.html).
   One lesson on performing a character, then one per family. Every character's own guide lives on its
   page in the library; these lessons teach the ideas that carry across all of them, in any genre.
   Hardware claims follow the official EP-2350 guide and are tagged N / X / S as everywhere else. */
(function () {
  const { N, X, S, add, tools, categories } = window.ACADEMY;
  categories.push({ id: 'chars', num: '12', title: 'Vocal Characters', glyph: '☾', blurb: 'Performing the twenty characters of the Vocal Character Library: how to become a voice, not just switch an effect.' });
  tools.characters = { name: 'Vocal Character Library', href: 'characters.html', verb: 'OPEN THE CHARACTER LIBRARY', does: 'twenty vocal characters, four presets each, with a personality editor, evolution, mashups and install' };
  const L = (o) => Object.assign({ cat: 'chars', type: 'lesson', equipment: ['EP-2350'], perf: ['vocals', 'live'], genres: ['all genres'], tools: ['characters', 'assistant'] }, o);

  add(
  L({
    id: 'chars-becoming-a-character', title: 'Becoming a character: the four-slot arc',
    desc: 'A character is four presets that tell one story, from subtle to extreme. Learn to perform the arc instead of flicking between effects.',
    difficulty: 'beginner', duration: 15, effects: ['reverb', 'delay', 'pitch', 'filter'],
    learn: ['Read a character’s four slots as one arc', 'Change your delivery, not just the preset', 'Use the handle and shake as the character’s gestures'],
    need: ['Your mic with a character installed', 'A short text or song you know well'],
    sections: [
      { h: 'Four slots, one identity', list: [N('A character is one pack: its four presets sit on the orange button. The mic holds one pack at a time.'), 'Every character goes from subtle (orange 1) to extreme (orange 4). Think of them as the same person in four moods, not four effects.'] },
      { h: 'Performance does half the work', list: ['Each character page tells you how to hold the mic and how to speak or sing. A whisper through the Ghost is a ghost; a shout through it is just loud reverb.', 'Change your delivery when you change slots: get quieter for 1, more dramatic for 4.'] },
      { h: 'The handle and shake are gestures', list: [N('Each preset has one handle, one shake and one lfo. The character page lists what each one moves in every slot.'), 'Decide what a push of the handle *means* for this character (a door opening, a voice leaving, a machine revving) and use it only for that.'] },
      { h: 'Make it yours', list: [S('The personality editor rewrites real parameters (intensity, space, movement, texture and four balances) and checks every change before you download it.'), 'Evolution stages give a more experimental version of the same identity when the piece needs to go further.'] }
    ],
    tryit: { steps: ['Install the Oracle (or any beginner character) from the library.', 'Read four lines of a poem, one line per orange slot, changing your voice to match each one.', 'Repeat it, adding one handle push per line on the most important word.'], tool: 'characters' },
    mistakes: ['Switching slots mid-word.', 'Leaving the delivery the same in every slot.', 'Using the handle and shake on every word: gestures lose meaning if they never stop.'],
    related: ['vocal-character-texture', 'switching-effect-personalities', 'expressive-handle'], next: 'chars-ethereal'
  }),
  L({
    id: 'chars-ethereal', title: 'Ethereal characters: distance, air and space',
    desc: 'The Oracle, the Ghost, the Angel and the Dreamer: performing voices that float, from whispers to sustained harmony.',
    difficulty: 'beginner', duration: 12, effects: ['reverb', 'delay', 'pitch'],
    learn: ['Use distance from the mic as a control', 'Let rooms and echoes fill your silences', 'Sing steadily for harmony characters'],
    need: ['An Ethereal character installed'],
    sections: [
      { h: 'Distance is a control', list: ['Ethereal characters reward space between you and the mic. 10–30 cm keeps breath soft and the room in front of you.', N('Their handles mostly open reverb or pull your dry voice away (REVERB wet and dry levels), so a push makes you more distant, not louder.')] },
      { h: 'Silence is part of it', list: ['Leave gaps. The tails of the rooms and echoes are the character answering you.'] },
      { h: 'Harmony needs a steady pitch', list: [N('HARMONY follows your pitch exactly: the Angel’s fifth and octave voices copy every wobble.'), X('It doesn’t correct pitch. For tuned harmony on an unsteady voice, use pitch correction in a DAW after the mic.')] },
      { h: 'Beyond ambient', list: ['Whisper-level presets are lovely backing vocals in folk, indie and pop; the Dreamer’s warm doubles suit lo-fi and soul.'] }
    ],
    tryit: { steps: ['In the Ghost’s Faint, speak a sentence and push the handle slowly so the last word is only room.', 'In the Angel’s Choir of Light, hold one note and move the handle to hear the harmony go from a fifth to an octave.'], tool: 'characters' },
    mistakes: ['Eating the mic with a whisper character.', 'Filling every gap with words.'],
    related: ['vocal-fx-reverb', 'vocal-layering-atmosphere', 'ex-dynamic-vocal-space'], next: 'chars-synthetic'
  }),
  L({
    id: 'chars-synthetic', title: 'Synthetic characters: precision and metal',
    desc: 'The Machine, the Android, the Glitch and the Broadcast: performing with ring mod, frequency shift, drive and fast modulation.',
    difficulty: 'intermediate', duration: 15, effects: ['ring/ssb', 'distortion', 'modulation'],
    learn: ['Deliver flat, percussive lines that suit machines', 'Keep levels safe with heavy drive', 'Perform against a fast lfo instead of fighting it'],
    need: ['A Synthetic character installed', 'Output gain turned down before you start'],
    sections: [
      { h: 'Monotone is a technique', list: ['Robots and broadcasts sound most convincing when your pitch barely moves and consonants are crisp.'] },
      { h: 'What the blocks do', list: [N('RING multiplies your voice by a tone: below about 60 Hz it pulses, a few hundred Hz turns metallic, thousands of Hz glints.'), N('SSB shifts every frequency by the same number of hertz, so the voice goes inharmonic and alien.'), N('DIST amount runs 0–40. The library’s extreme presets go high: start with the mic’s output low.')] },
      { h: 'Glitches are built, not native', list: [N('There is no stutter or bit-crush block on the EP-2350.'), 'The Glitch fakes them with square and random lfos on filters and echo levels (up to 8 Hz), and short delays with high feedback. Perform short syllables and let the lfo cut them.'] },
      { h: 'Beyond electronic', list: ['The Broadcast’s On Air is a classic megaphone voice in punk and rock; the Android’s Unit is a subtle futuristic sheen on pop.'] }
    ],
    tryit: { steps: ['In the Machine’s Assembly Line, say one syllable per beat for a minute and listen to the square lfo stamp it.', 'In the Broadcast’s On Air, read a headline pushing the handle a little more on each word.'], tool: 'characters' },
    mistakes: ['Shouting through heavy drive: control beats volume.', 'Expecting tempo sync: lfos and echoes run free.'],
    related: ['vocal-fx-distortion', 'vocal-fx-radio', 'lfo-behaviour'], next: 'chars-occult'
  }),
  L({
    id: 'chars-occult', title: 'Occult characters: chant, resonance and the void',
    desc: 'The Coven, the Vessel, the Seer and the Hollow: performing ritual voices, low harmony and very long rooms.',
    difficulty: 'intermediate', duration: 15, effects: ['pitch', 'reverb', 'delay', 'filter'],
    learn: ['Chant with steady pitch and repetition', 'Use proximity for resonance', 'Keep words audible in huge rooms'],
    need: ['An Occult character installed'],
    sections: [
      { h: 'Repetition is ritual', list: ['The Coven and the Vessel work best with a repeated phrase at a steady pitch. The harmony voices and rooms build the circle around it.', N('HARMONY at 0.5 is an octave down, 0.667 a fifth down. One harmony per chain: the extra "voices" come from short stereo delays.')] },
      { h: 'Resonance through closeness', list: ['Close to the mic, proximity adds low end that the Vessel’s chest EQ and tuned comb love. Back off on loud notes.'] },
      { h: 'Don’t drown the words', list: ['The Hollow and the Seer have rooms louder than you. Speak firmly and push the handle between phrases, not during them.'] },
      { h: 'Beyond dark music', list: ['The Coven’s Three Voices is an instant gang vocal for punk and metal; the Seer’s Glimpse adds movement to jazz and soul without obvious effect.'] }
    ],
    tryit: { steps: ['In the Coven’s Circle, chant a four-word phrase eight times, pushing the handle on every second repetition.', 'In the Hollow’s Nothing Answers, say one word, wait for the late echo, and answer it.'], tool: 'characters' },
    mistakes: ['Varying the chant so much that the harmony has nothing steady to hold.', 'Talking over the echoes in Nothing Answers.'],
    related: ['vocal-layering-atmosphere', 'vocal-fx-pitch-modulation', 'avoiding-excessive-processing'], next: 'chars-underground'
  }),
  L({
    id: 'chars-underground', title: 'Underground characters: hooks, drops and the MC',
    desc: 'The Raver, the Warehouse, the Diva and the MC: performing on the beat with free-running echoes and filter pulses.',
    difficulty: 'intermediate', duration: 15, effects: ['delay', 'filter', 'distortion', 'pitch'], perf: ['vocals', 'live'],
    learn: ['Throw echoes on the last word of a bar', 'Build and drop with filter sweeps', 'Ride free-running rhythm by ear'],
    need: ['An Underground character installed', 'A track at the character’s tempo (128, 124 or 170 bpm)'],
    sections: [
      { h: 'Set for a tempo, not synced to one', list: [N('The fx-mic has no tempo sync. The Raver is set for 128 bpm, the Warehouse for 124 and the MC for 170: echoes and lfos lock in at those tempos and drift elsewhere.'), 'At other tempos the drift becomes syncopation. Use it or change character.'] },
      { h: 'The echo throw', list: ['In Warm Up and Mic Check, the handle raises the delay wet level: punch it on the last word of a bar and let the repeats carry into the next.'] },
      { h: 'Builds and drops', list: ['The Warehouse’s Fog Machine opens its lowpass with the handle: sweep it over 8 or 16 bars, then switch slots on the drop.'] },
      { h: 'The Diva rewards dynamics', list: ['Work the distance: close for quiet lines, back for belts. Her presets get bigger as you do.'] }
    ],
    tryit: { steps: ['In the Raver’s Warm Up over a 128 bpm track, say one word on beat one of each bar and throw the echo.', 'Practise a Strobe build into a Hands in the Air drop until the switch lands every time.'], tool: 'characters' },
    mistakes: ['Expecting the echo to follow a tempo change.', 'Throwing the echo on every word.'],
    related: ['creating-dynamic-transitions', 'dnb-mic-performance', 'scenario-electronic-performer'], next: 'chars-transmission'
  }),
  L({
    id: 'chars-transmission', title: 'Transmission characters: band-limits, tape and static',
    desc: 'The Numbers Station, the Operator, the Archivist and the Lost Frequency: performing voices that travelled down a line, onto tape or across the air.',
    difficulty: 'beginner', duration: 12, effects: ['filter', 'distortion', 'ring/ssb', 'delay'],
    learn: ['Use band-limited voices to cut through a mix', 'Perform flat, coded delivery', 'Sing into constantly drifting presets'],
    need: ['A Transmission character installed'],
    sections: [
      { h: 'The telephone band', list: [N('HIGHPASS around 0.4 with LOWPASS around 0.45 leaves mostly the mid-range: the Operator’s Line One is the classic telephone voice.'), 'Speak conversationally, close, as if one person is listening.'] },
      { h: 'Tape is pitch movement', list: [N('The Archivist’s flutter is a HARMONY voice at dry-level 0 with an lfo on its pitch: your voice replaced by a wobbling copy.'), 'Use its handle as a tape stop on the ends of lines.'] },
      { h: 'Drift is the instrument', list: ['The Lost Frequency moves constantly. Sing long notes and let the drift be the melody; fast words get lost.'] },
      { h: 'Beyond experimental', list: ['Telephone and tape voices are staples of rock, hip-hop and indie intros. The Numbers Station turns a spoken interlude into a mystery.'] }
    ],
    tryit: { steps: ['Count from ten to zero in the Numbers Station’s Cipher, one number every two seconds, without changing pitch.', 'Sing one verse in each of the Archivist’s four presets and decide what decade each sounds like.'], tool: 'characters' },
    mistakes: ['Over-singing through a band-limited voice: it already cuts through.', 'Rushing the Lost Frequency.'],
    related: ['vocal-fx-radio', 'vocal-fx-lofi-experimental', 'dry-and-processed'], next: null
  })
  );
})();
