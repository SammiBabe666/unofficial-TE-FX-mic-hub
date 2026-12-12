/* FX STABILITY GUARD · rules database
 * The one place every safety rule of the hub lives. forge-core.js reads its feedback limits from
 * here, stability-guard.js reads every rule from here, and tests/stability.test.js compares this
 * file against tests/stability-rules.lock.json so a release can't quietly loosen a limit, drop a
 * rule or lower a severity. To change a rule: edit it here, add a CHANGELOG entry with a new
 * VERSION, then update the lock file in the same commit (the test says how).
 *
 * Verification status of a rule:
 *   documented          the official EP-2350 guide states it (teenage.engineering/guides/ep-2350, 7.3–7.11)
 *   confirmed           played on a real mic in a published Nola Drift pack
 *   confirmed-unstable  a real mic misbehaved past this point (the limit is set below it)
 *   format              follows from the config.json format itself (nothing else can be written)
 *   conservative        no documentation and no hardware test: the hub stays inside what has been played
 *   unverified          the guide gives no range; the hub keeps to the range published packs use
 *
 * Severity: block  never saved as finished, exported, shared or installed, in any profile
 *           review "review required": allowed only in the profile named in `profile`, after the
 *                  person has read the reason and confirmed
 *           note   shown, never stops anything
 * Nothing here is a hardware guarantee. Software can check a file; only the mic can confirm a sound.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NDGuardRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '1.0.0';
  const GUIDE = 'EP-2350 guide, teenage.engineering/guides/ep-2350';

  // ------------------------------------------------------------------ numeric limits
  // feedback: worst case = base value + every handle/shake/lfo pointed at that parameter at its peak.
  const LIMITS = {
    feedback: {
      echo: 0.6,        // DELAY echo. "The Choir Beneath" (The Bell Tower) fed back on a real mic above this
      loop: 0.75,       // DELAY echo + cross-feed: the two feedback paths add up
      crossFloor: 0.15, // when trimming, cross-feed is kept at least this high so the stereo width survives
      reverb: 0.75,     // REVERB time. time 0.9 with wet 0.6 rang on by itself on a real mic
      wet: 0.6          // REVERB wet level
    },
    gain: {
      driveProduct: 30, // DIST amount × mix, worst case. the highest in any published pack is 30.0
      distBlocks: 1,    // DIST blocks per chain in any published pack
      stages: 3,        // amplification stages (DIST + boosting EQUALISER) in any published pack
      eqBoost: 1.0      // sum of positive EQUALISER gain, worst case (published maximum 0.9)
    },
    chain: {
      played: 8,        // longest chain the hub writes (published packs reach 7)
      hard: 24          // file-safety cap (the Signal Chain Designer's own limit)
    },
    lfo: { speedMin: 0.05, speedMax: 10.0, phase: 0, handleDepthMin: 0.1, handleDepthMax: 12.0 },
    storage: { cap: 1000000, reserve: 16384, block: 4096 }
  };

  // Documented parameter ranges (guide 7.7). forge-core.js REGISTRY must match these exactly:
  // tests/stability.test.js fails if the two ever differ.
  const RANGES = {
    DELAY: { time: [0.0, 1.1], 'lowpass-cutoff': [0, 1], 'highpass-cutoff': [0, 1], 'wet-level': [0, 1], 'dry-level': [0, 1], echo: [0, 1], 'cross-feed': [0, 1], balance: [0, 1] },
    REVERB: { 'dry-level': [0, 1], 'wet-level': [0, 1], time: [0, 1], 'spring-mix': [0, 1], 'highpass-cutoff': [0, 1] },
    DIST: { amount: [0, 40], 'lowpass-cutoff': [0, 1], 'highpass-cutoff': [0, 1], mix: [0, 1] },
    HARMONY: { 'dry-level': [0, 1], pitch: [0.5, 2.0] },
    EQUALISER: { CUTOFF: [0, 1], Q: [0, 1], GAIN: [-1, 1] },
    LOWPASS: { cutoff: [0, 1] },
    HIGHPASS: { cutoff: [0, 1] },
    SAMPLE: { speed: [0, 4], pitch: [-24, 24], level: [0, 1], balance: [0, 1] },
    RING: { frequency: [0, 20000], mix: [0, 1] },
    SSB: { frequency: [-20000, 20000] }
  };
  const ONCE = ['DELAY', 'REVERB', 'HARMONY', 'SAMPLE', 'SSB'];
  // parameters that make a signal louder or harder when raised
  const GAIN_PARAMS = { DIST: ['amount', 'mix'], EQUALISER: ['GAIN'], SAMPLE: ['level'], HARMONY: ['dry-level'], RING: ['mix'], DELAY: ['wet-level', 'dry-level'], REVERB: ['wet-level', 'dry-level'] };
  // common misspellings an automatic repair may correct (the guide's names on the right)
  const ALIASES = { EQ: 'EQUALISER', EQUALIZER: 'EQUALISER', DISTORTION: 'DIST', DRIVE: 'DIST', LPF: 'LOWPASS', HPF: 'HIGHPASS', 'LOW-PASS': 'LOWPASS', 'HIGH-PASS': 'HIGHPASS', RINGMOD: 'RING', 'RING-MOD': 'RING', ECHO: 'DELAY', HARMONIZER: 'HARMONY', PITCH: 'HARMONY' };

  // ------------------------------------------------------------------ rules
  const R = (id, component, group, severity, profile, verification, source, title, explain, fix, extra) =>
    Object.assign({ id, component, group, severity, profile: profile || null, verification, source, title, explain, fix }, extra || {});
  const HUB = 'Nola Drift hub packs (assistant/collections.js)';
  const RULES = [
    // structure ------------------------------------------------------------
    R('ST-JSON', 'config.json', 'structure', 'block', null, 'format', 'JSON standard + ' + GUIDE + ' 7.3',
      'Readable file', 'The file isn\'t valid JSON (or contains NaN, null or Infinity), so the mic can\'t read it.',
      'Check for a missing comma or quote, or rebuild it in the Forge.'),
    R('ST-SHAPE', 'config.json', 'structure', 'block', null, 'documented', GUIDE + ' 7.3',
      'Pack shape', 'A config has a name, an optional samples list and a presets list, and nothing else.',
      'Remove fields the guide doesn\'t describe.'),
    R('ST-SLOTS', 'presets', 'structure', 'block', null, 'documented', GUIDE + ' 7.5',
      'Four orange-button slots', 'The orange button steps through four presets at positions 0–3.',
      'Give the pack exactly four presets, numbered 0 to 3 in order.'),
    R('ST-NAMES', 'presets', 'structure', 'block', null, 'format', GUIDE + ' 7.5',
      'Names', 'The pack and every preset need a plain-text name.', 'Name it with plain letters and numbers.'),
    R('ST-CHAIN', 'presets', 'structure', 'block', null, 'documented', GUIDE + ' 7.6',
      'Effect chain', 'Every preset needs at least one effect block.', 'Add a block (a bare SAMPLE block is a clean signal).'),
    R('ST-TRIGGER', 'SAMPLE', 'structure', 'block', null, 'documented', GUIDE + ' 7.10',
      'Sample trigger', 'The trigger must point at the SAMPLE row so the grey button knows what to play.',
      'Point the trigger at the SAMPLE block\'s row.'),
    R('ST-TRIGGER-MISSING', 'SAMPLE', 'structure', 'note', null, 'confirmed', 'every published Nola Drift pack in ND FX Maker leaves it out',
      'No trigger field', 'The SAMPLE row has no "trigger" field. Published Nola Drift packs leave it out and the grey button still plays, so this is fine.',
      'Nothing to do. (The Forge always writes one.)'),
    R('ST-VOICE-ONLY', 'SAMPLE', 'structure', 'note', null, 'confirmed', 'The Lands Between, Bloodborne (voice-only packs)',
      'Voice only', 'There\'s no SAMPLE block, so the grey button is silent in this slot. Your voice still works.',
      'Add a SAMPLE block if you want the grey button to play.'),
    // parameters -----------------------------------------------------------
    R('PR-EFFECT', 'effects', 'parameter', 'block', null, 'documented', GUIDE + ' 7.6',
      'Known effect', 'Only the ten documented effect blocks exist on the EP-2350.',
      'Use one of DELAY, REVERB, DIST, HARMONY, EQUALISER, LOWPASS, HIGHPASS, SAMPLE, RING or SSB.', { values: Object.keys(RANGES) }),
    R('PR-UNKNOWN', 'parameters', 'parameter', 'block', null, 'documented', GUIDE + ' 7.7',
      'Known parameter', 'A block has a parameter the guide doesn\'t list for it.', 'Remove the unknown parameter.'),
    R('PR-TYPE', 'parameters', 'parameter', 'block', null, 'format', GUIDE + ' 7.7',
      'Numbers only', 'Every parameter value must be a number.', 'Replace the value with a number inside its range.'),
    ...Object.keys(RANGES).map(e => R('PR-RANGE-' + e, e, 'parameter', 'block', null, 'documented', GUIDE + ' 7.7',
      e + ' ranges', `Every ${e} parameter must stay inside the range the guide documents.`, 'Move the value back inside its range.', { ranges: RANGES[e] })),
    R('PR-ONCE', 'effects', 'parameter', 'block', null, 'documented', GUIDE + ' 7.7 (footnote: use once per effect chain)',
      'Once per chain', `${ONCE.join(', ')} can be used only once in a chain.`, 'Remove the second copy.', { values: ONCE }),
    // modulation -----------------------------------------------------------
    R('MD-TARGET', 'handle · shake · lfo', 'modulation', 'block', null, 'documented', GUIDE + ' 7.8–7.9',
      'Modulation target', 'A handle, shake or lfo must point at a row in the chain and at a parameter that has a value.',
      'Point it at an existing block and parameter, or switch it off.'),
    R('MD-RANGE', 'handle · shake · lfo', 'modulation', 'block', null, 'documented', GUIDE + ' 7.8–7.9',
      'Modulation range', 'Each handle, shake or lfo must keep its parameter inside the documented range at full movement.',
      'Lower the depth (or the starting value).'),
    R('MD-LFO', 'lfo', 'modulation', 'block', null, 'unverified', GUIDE + ' 7.8 (shapes); speed range from ' + HUB,
      'LFO settings', `The lfo shape must be sine, square, sawtooth or random, phase 0 and speed ${LIMITS.lfo.speedMin}–${LIMITS.lfo.speedMax}. The guide gives no speed range: this is the range published packs use.`,
      'Pick a listed shape and a speed inside the range.', { limits: { speedMin: LIMITS.lfo.speedMin, speedMax: LIMITS.lfo.speedMax } }),
    R('MD-HANDLE-LFO', 'handle → lfo', 'modulation', 'block', null, 'unverified', GUIDE + ' 7.9 (no range given)',
      'Handle to lfo speed', `A handle that drives the lfo speed must have a depth of ${LIMITS.lfo.handleDepthMin}–${LIMITS.lfo.handleDepthMax} and an lfo in the same preset.`,
      'Set the depth inside the range and switch the lfo on.', { limits: { min: LIMITS.lfo.handleDepthMin, max: LIMITS.lfo.handleDepthMax } }),
    R('MD-STACK-GAIN', 'handle · shake · lfo', 'gain', 'review', 'experimental', 'conservative', 'no published pack does this',
      'Stacked gain modulation', 'Two or more modulators push the same level or drive control, and together they go past its range. Each one is fine alone; together the volume can jump.',
      'Lower one of the depths, or point them at different controls.'),
    R('MD-STACK-OTHER', 'handle · shake · lfo', 'modulation', 'note', null, 'confirmed', 'Drum & Bass / Jungle: Rewind, Drop Zone',
      'Stacked modulation', 'Two modulators on the same filter or pitch control briefly go a little past its range together. Published packs do this; the mic keeps working.',
      'Optional: lower one depth so the pair stays inside the range.'),
    // feedback -------------------------------------------------------------
    R('FB-DELAY-ECHO', 'DELAY', 'feedback', 'block', null, 'confirmed-unstable', 'The Bell Tower: "The Choir Beneath" fed back on a real mic',
      'Delay feedback', `With the handle, shake and lfo at their peak, delay echo must stay at or below ${LIMITS.feedback.echo}. Above it the repeats stop dying away.`,
      'Lower the echo, or the depth of whatever moves it.', { limits: { echo: LIMITS.feedback.echo } }),
    R('FB-DELAY-LOOP', 'DELAY', 'feedback', 'block', null, 'confirmed-unstable', 'The Bell Tower: "The Choir Beneath" fed back on a real mic',
      'Delay feedback loop', `Echo and cross-feed are two feedback paths that add up: together they must stay at or below ${LIMITS.feedback.loop} at full movement, or the echoes keep getting louder until you change preset.`,
      'Lower the cross-feed first, then the echo.', { limits: { loop: LIMITS.feedback.loop } }),
    R('FB-REVERB-TIME', 'REVERB', 'feedback', 'block', null, 'confirmed-unstable', 'a reverb at time 0.9 / wet 0.6 rang on by itself on a real mic',
      'Reverb tail', `Reverb time must stay at or below ${LIMITS.feedback.reverb} at full movement, or the room can ring on by itself.`,
      'Lower the reverb time, or the depth of whatever moves it.', { limits: { time: LIMITS.feedback.reverb } }),
    R('FB-REVERB-WET', 'REVERB', 'feedback', 'block', null, 'confirmed-unstable', 'a reverb at time 0.9 / wet 0.6 rang on by itself on a real mic',
      'Reverb level', `Reverb wet level must stay at or below ${LIMITS.feedback.wet} at full movement.`,
      'Lower the wet level, or the depth of whatever moves it.', { limits: { wet: LIMITS.feedback.wet } }),
    R('FB-PAIR', 'DELAY + REVERB', 'feedback', 'note', null, 'confirmed', '16 published presets (e.g. Saint in Ruins, Cavernous Ghost)',
      'Delay into reverb', 'Delay and reverb are both near their feedback limits. Each is held under its own limit, and published packs run this pairing on the mic. No tighter combined limit has been measured, so none is invented.',
      'Nothing to do. Back the delay echo off if the tail feels long.'),
    R('FB-ROUTING', 'BUS routing', 'routing', 'block', null, 'format', GUIDE + ' 7.6 (BUS 1 or 2)',
      'No recursive routing', 'A config is a one-way list of blocks. BUS can only be 1 or 2 and SAMPLE stays on the main path. There is no send or return field, so a block can\'t be fed back into itself; any other routing field is refused.',
      'Use BUS 1 or 2, or remove the BUS field.'),
    // gain -----------------------------------------------------------------
    R('GN-DRIVE', 'DIST', 'gain', 'review', 'experimental', 'conservative', 'highest in any published pack: amount × mix = 30',
      'Heavy drive', `Distortion amount × mix goes above ${LIMITS.gain.driveProduct} at full movement, more than any pack that has been played on a mic. It can get much louder and harsher than you expect.`,
      'Lower the amount or the mix (or the depth of whatever moves them).', { limits: { driveProduct: LIMITS.gain.driveProduct } }),
    R('GN-DIST-STACK', 'DIST', 'gain', 'review', 'experimental', 'conservative', 'no published pack uses two DIST blocks',
      'Stacked distortion', 'Two or more distortion blocks amplify the same signal one after another. Nobody has played this on a mic.',
      'Keep one DIST block and raise its amount instead.', { limits: { distBlocks: LIMITS.gain.distBlocks } }),
    R('GN-STAGES', 'DIST · EQUALISER', 'gain', 'review', 'experimental', 'conservative', 'published packs use at most 3',
      'Many gain stages', `More than ${LIMITS.gain.stages} stages make the signal louder (distortion and boosting EQ bands). Each boost multiplies the last.`,
      'Remove a boosting EQ band or a distortion block.', { limits: { stages: LIMITS.gain.stages } }),
    R('GN-EQ-BOOST', 'EQUALISER', 'gain', 'review', 'creative', 'conservative', 'published maximum 0.9',
      'Big EQ boost', `The EQ bands boost by more than ${LIMITS.gain.eqBoost} in total at full movement. Boosts add up and can clip.`,
      'Lower an EQ gain, or cut instead of boosting.', { limits: { eqBoost: LIMITS.gain.eqBoost } }),
    // routing / length -------------------------------------------------------
    R('RT-BUS-USE', 'BUS routing', 'routing', 'review', 'creative', 'documented', GUIDE + ' 7.6; no published pack uses BUS',
      'Parallel routing', 'BUS routing is in the guide, but no Nola Drift pack has been played with it, so how it sounds and how loud it gets on the mic is unconfirmed.',
      'Remove the BUS fields to put every block on the main path.'),
    R('CH-LENGTH', 'chain', 'length', 'review', 'creative', 'conservative', 'published packs reach 7 blocks; the guide gives no maximum',
      'Long chain', `The chain has more than ${LIMITS.chain.played} blocks, longer than anything that has been played on a mic.`,
      'Remove blocks you don\'t need.', { limits: { played: LIMITS.chain.played } }),
    R('CH-LENGTH-HARD', 'chain', 'length', 'block', null, 'conservative', 'file-safety cap',
      'Chain limit', `More than ${LIMITS.chain.hard} blocks in one chain is refused.`, 'Shorten the chain.', { limits: { hard: LIMITS.chain.hard } }),
    // samples / storage ------------------------------------------------------
    R('SM-BLOCK', 'samples', 'samples', 'block', null, 'documented', GUIDE + ' 7.4',
      'Sample list', 'A samples list needs four entries, pos 0–3, files 1.wav–4.wav and play mode oneshot, hold or startstop.',
      'Fix the samples list, or remove it to use the mic\'s built-in sounds.'),
    R('SM-FILES', 'samples', 'samples', 'block', null, 'documented', GUIDE + ' 7.4',
      'Sample files', 'Every sound the config asks for must be there and be a WAV the mic reads (mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz).',
      'Add the missing WAV, or convert it in Sample Forge.'),
    R('SM-UNCHECKED', 'samples', 'samples', 'note', null, 'format', 'checked again at install',
      'Sounds not attached', 'This config uses custom sounds, but the WAV files aren\'t attached here. They\'re checked when you install.',
      'Attach the four WAVs when you install.'),
    R('SM-STORAGE', 'storage', 'samples', 'block', null, 'documented', GUIDE + ' 6, 7.4 (~1 MB)',
      'Fits on the mic', 'Everything together must fit in the mic\'s ~1 MB.', 'Shorten the sounds or run them through Sample Forge.')
  ];

  // ------------------------------------------------------------------ profiles
  const PROFILES = {
    safe: { label: 'SAFE', rank: 0, blurb: 'Conservative and verified. Only configurations that pass every check can be finished, exported or installed. The default, and the right choice when you\'re starting out.' },
    creative: { label: 'CREATIVE', rank: 1, blurb: 'Room to experiment inside verified parameter ranges. Uncertain territory (parallel routing, long chains, big EQ boosts) is allowed after you\'ve read why it needs a look. Known instability stays blocked.' },
    experimental: { label: 'EXPERIMENTAL', rank: 2, blurb: 'For people who know their mic. Also allows heavy drive, stacked distortion and stacked gain, clearly marked as experimental. It never lifts a hard limit and never allows an invalid configuration.' }
  };
  const DEFAULT_PROFILE = 'safe';

  // ------------------------------------------------------------------ parameters without a documented range
  const UNVERIFIED = [
    { param: 'lfo speed', allowed: `${LIMITS.lfo.speedMin}–${LIMITS.lfo.speedMax}`, why: 'The guide gives no range. Published packs use 0.07–9.33, so the hub allows 0.05–10 and nothing wider.' },
    { param: 'lfo phase', allowed: '0 only', why: 'The guide shows it but gives no range. Every published pack uses 0.' },
    { param: 'handle → lfo speed depth', allowed: `${LIMITS.lfo.handleDepthMin}–${LIMITS.lfo.handleDepthMax}`, why: 'The guide gives no range. The Forge has always kept it here; not hardware-tested at the top.' },
    { param: 'chain length', allowed: `up to ${LIMITS.chain.played} (review to ${LIMITS.chain.hard})`, why: 'The guide gives no maximum. Published packs reach 7 blocks.' },
    { param: 'BUS routing loudness', allowed: 'BUS 1 or 2, review required', why: 'Documented as a field, but how parallel buses sum on the mic isn\'t documented or tested.' },
    { param: 'output level', allowed: 'not measurable', why: 'The guide documents no output gain structure, so the hub can\'t calculate how loud a preset is. It counts gain stages and compares drive against what has been played instead.' },
    { param: 'delay + reverb combined feedback', allowed: 'each held to its own limit', why: 'No combined limit has been measured. Published packs run both at their limits together on the mic.' }
  ];

  const CHANGELOG = [
    { version: '1.0.0', date: '2026-12-12', changes: [
      'First versioned ruleset. Moves the Forge\'s feedback limits (echo 0.6, echo + cross-feed 0.75, reverb time 0.75, reverb wet 0.6) here unchanged.',
      'Adds gain review rules (drive above any published pack, stacked distortion, more than 3 gain stages, EQ boost above 1.0, stacked gain modulation).',
      'Adds review rules for BUS routing and chains longer than 8 blocks, and a hard cap at 24 blocks.',
      'Adds SAFE / CREATIVE / EXPERIMENTAL profiles. No profile lifts a block rule.'
    ] }
  ];

  const byId = Object.fromEntries(RULES.map(r => [r.id, r]));
  return { VERSION, LIMITS, RANGES, ONCE, GAIN_PARAMS, ALIASES, RULES, byId, PROFILES, DEFAULT_PROFILE, UNVERIFIED, CHANGELOG };
});
