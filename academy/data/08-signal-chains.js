/* Signal chains and effect order (added with ND Custom FX Forge 2.5 and its Signal Chain Designer).
   Hardware claims follow the official EP-2350 guide and are tagged N / X / S as everywhere else. */
(function () {
  const { N, X, S, add, tools } = window.ACADEMY;
  tools.chain = { name: 'FX Signal Chain Designer', href: 'chain.html', verb: 'OPEN THE CHAIN DESIGNER', does: 'arrange effects on a visual path from mic to output, check which parts the mic can run, save and share your chains' };

  add({
    id: 'signal-chains-effect-order', cat: 'fund', title: 'Signal chains: why effect order changes everything',
    desc: 'Each orange-button effect is a chain. Learn what order does to a sound, and how to experiment with it on purpose.',
    difficulty: 'intermediate', duration: 15, type: 'lesson',
    perf: ['vocals', 'studio'], equipment: ['EP-2350'], effects: ['distortion', 'reverb', 'delay', 'filter', 'modulation'],
    genres: ['all genres'],
    learn: ['Read a chain from mic to output', 'Hear why distortion before reverb differs from reverb before distortion', 'Know what the mic can and can\'t put in a chain'],
    need: ['Your mic', 'The Signal Chain Designer (optional, for planning)'],
    sections: [
      { h: 'A preset is a journey', list: [N('Each of the four orange-button effects is a list of blocks processed in order, top to bottom. That list is the signal chain.'), N('Ten blocks exist: DELAY, REVERB, DIST, HARMONY, EQUALISER, LOWPASS, HIGHPASS, SAMPLE, RING and SSB. DELAY, REVERB, HARMONY and SSB can be used once per chain.'), 'Every block hands its result to the next one. So a block late in the chain changes everything that came before it.'] },
      { h: 'Order you can hear', list: ['**DIST → REVERB**: a dirty voice in a clean room. The words stay crunchy, the tail is smooth.', '**REVERB → DIST**: the room itself gets distorted. The tail roars and smears into noise. Heavier, messier.', '**LOWPASS → DELAY**: dark echoes of a dark voice. **DELAY → LOWPASS**: the filter closes on the echoes too, so a handle on that filter sweeps the whole thing.', 'A filter at the very end is a master tone control: great for the handle.'] },
      { h: 'Where the sample joins', list: [N('The SAMPLE block is where the grey button\'s sound enters the chain. Blocks after it process the sample too; blocks before it only touch your voice.'), 'Put SAMPLE first if you want the sample to sound like part of the effect. Put it last if you want the sample clean on top of a twisted voice.'] },
      { h: 'One of each control', list: [N('A preset has one handle, one shake and one lfo. Each one moves one parameter of one block.'), 'Plan the chain around what the handle will do: the block it moves is the heart of the performance.'] },
      { h: 'Ideas the mic doesn\'t have', list: [N('There is no chorus, bit-crusher, glitch or tremolo block in the guide.'), X('Get close with real blocks: a slowly detuned HARMONY for chorus, heavy DIST into a low LOWPASS for lo-fi crunch, a fast square lfo on a filter for glitches, a square lfo on a dry level for a pump.'), S('The Signal Chain Designer lets you sketch these as ◇ conceptual stages, keeps them out of the config, and can translate them into the real blocks.')] }
    ],
    tryit: { steps: ['Open the designer and load the example Industrial Cathedral.', 'Move REVERB in front of DIST. Read the path summary and imagine the difference, then move it back.', 'Bypass one module at a time and notice which part of the sound it was carrying.', 'Save your favourite order to My Signal Chains, pick it for a pack, and install it to hear it for real.'], tool: 'chain' },
    mistakes: ['Stacking every block "because it\'s there": each one adds noise and level.', 'Putting a long REVERB before heavy DIST and wondering why it turns to mush.', 'Trusting the screen over your ears: a chain that passes every check can still sound wrong to you. Test on the mic.'],
    tools: ['chain', 'forge', 'assistant'], related: ['effect-chains', 'handle-modulation', 'samples-and-playback-modes', 'adv-designing-a-set'], next: null
  });
})();
