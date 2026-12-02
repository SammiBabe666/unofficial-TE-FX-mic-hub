/* ND CUSTOM FX FORGE 2.0 · help text
 * "Explain this control": a beginner line (what you'll hear) and a technical line (what the value is).
 * Ranges come from forge-core.js; the guide gives most values as 0–1 without units, so the
 * technical lines say so instead of inventing hertz or milliseconds.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NDHelp = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const H = (hear, tech) => ({ hear, tech });
  const norm = 'a 0–1 value across the block\'s range. the guide gives no unit, so think "position", not hertz.';
  const PARAMS = {
    DELAY: {
      time: H('the gap between echoes. short is a slapback, long is a canyon.', '0–1.1. larger values mean longer gaps between repeats.'),
      'lowpass-cutoff': H('darkens the echoes so they sit behind your voice.', 'a lowpass on the delayed signal only. ' + norm),
      'highpass-cutoff': H('thins the echoes so they don\'t muddy the low end.', 'a highpass on the delayed signal only. ' + norm),
      'wet-level': H('how loud the echoes are.', 'level of the delayed signal, 0–1.'),
      'dry-level': H('how loud your direct voice is through this block. turn it down for echoes only.', 'level of the undelayed signal, 0–1.'),
      echo: H('how many repeats. high values give long trails that take ages to fade.', 'feedback, 0–1. near 1 the repeats barely decay.'),
      'cross-feed': H('how much the echoes bounce between left and right.', 'stereo cross-feedback, 0–1.'),
      balance: H('leans the echoes towards one side.', 'left/right weighting of the delay, 0–1, 0.5 is centred.')
    },
    REVERB: {
      'dry-level': H('how loud your direct voice is through the reverb.', 'unprocessed level, 0–1.'),
      'wet-level': H('how much room you hear.', 'reverb level, 0–1.'),
      time: H('the size of the space: a small room to a huge hall.', 'decay time, 0–1.'),
      'spring-mix': H('adds the metallic boing of a spring reverb.', 'blend of the spring character, 0–1.'),
      'highpass-cutoff': H('takes rumble out of the reverb so it stays clear.', 'a highpass on the reverb. ' + norm)
    },
    DIST: {
      amount: H('how hard it drives. low is warm, high is wrecked.', 'drive, 0–40.'),
      'lowpass-cutoff': H('tames the fizz on top of the distortion.', 'a lowpass on the distorted signal. ' + norm),
      'highpass-cutoff': H('removes low mud from the distortion.', 'a highpass on the distorted signal. ' + norm),
      mix: H('blends distorted and clean. 1 is all distortion.', 'wet/dry mix, 0–1.')
    },
    HARMONY: {
      'dry-level': H('how loud your own voice is next to the pitched copy.', 'unpitched level, 0–1.'),
      pitch: H('the pitched copy. 0.5 an octave down, 1.0 your own pitch, 1.5 a fifth up, 2.0 an octave up.', 'pitch ratio, 0.5–2.0.')
    },
    EQUALISER: {
      CUTOFF: H('which part of the sound you boost or cut, from low to high.', 'centre frequency of the band. ' + norm),
      Q: H('how wide the band is: a broad tilt or a narrow peak.', 'band width, 0–1.'),
      GAIN: H('boost (above 0) or cut (below 0) that band.', 'gain, −1 to 1.')
    },
    LOWPASS: { cutoff: H('lower sounds darker, muffled, further away.', 'cutoff of the lowpass filter. ' + norm) },
    HIGHPASS: { cutoff: H('higher sounds thinner, like a radio or a phone.', 'cutoff of the highpass filter. ' + norm) },
    SAMPLE: {
      speed: H('playback speed of the grey-button sound. 0.5 is half speed, 2 double.', 'playback rate, 0–4.'),
      pitch: H('transposes the grey-button sound.', 'semitones, −24 to +24.'),
      level: H('how loud the grey-button sound is.', 'level, 0–1.'),
      balance: H('places the grey-button sound left or right.', '0–1, 0.5 is centred.')
    },
    RING: {
      frequency: H('low values wobble like a tremolo, high values clang like a bell or a robot.', 'carrier frequency in Hz, 0–20000.'),
      mix: H('how much of the ring-modulated sound you hear.', 'wet/dry mix, 0–1.')
    },
    SSB: { frequency: H('shifts every frequency by the same amount: small shifts beat and swirl, big ones turn inhuman.', 'frequency shift in Hz, −20000 to 20000.') }
  };
  const MODS = {
    handle: H('pushing the handle moves one parameter from where you set it towards a new value. let go and it springs back.', 'base value + depth × handle position (0 to 1). negative depth (invert) lowers it.'),
    shake: H('shaking the mic briefly kicks one parameter by the depth, then it settles back.', 'a momentary offset of depth on the target, triggered by motion.'),
    lfo: H('an lfo keeps moving one parameter up and down by itself, so the sound breathes or wobbles.', 'base ± depth, at speed (cycles per second here 0.1–8), in the chosen shape.'),
    handleLfo: H('pushing the handle makes the lfo move faster.', 'adds depth × handle position to the lfo speed.')
  };
  const SHAPES = {
    sine: 'smooth, rounded movement: breathing, swaying.',
    square: 'jumps between two values: on/off, gated, choppy.',
    sawtooth: 'ramps in one direction, then snaps back: pumping or rising sweeps.',
    random: 'jumps to a new value each cycle: unstable, glitchy, broken-machine.'
  };
  const ROUTING = 'by default every block is in series, top to bottom. with advanced routing, any block except SAMPLE can be sent to BUS 1 or BUS 2, a parallel path. it\'s in the official guide, but no tested Nola Drift pack uses it yet, so treat it as an experiment.';
  return { PARAMS, MODS, SHAPES, ROUTING, param: (e, k) => (PARAMS[e] || {})[k] || null };
});
