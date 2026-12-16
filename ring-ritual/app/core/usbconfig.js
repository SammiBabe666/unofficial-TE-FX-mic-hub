// Nola Drift Ring Ritual · USB Configurator, the pure part (no DOM, tested in Node).
//
// What comes from where (kept apart on purpose):
//
// OFFICIALLY DOCUMENTED — Teenage Engineering's K.O.-AMP 35 guide, section 15.2 "usb–drive" → "json file"
// (teenage.engineering/guides/ep-35, read 14 and 16 December 2026): one JSON file in the root folder of the usb drive,
// with exactly four settings:
//   "autoplay": true | false                       start playing the moment the drive is plugged in
//   "shuffle":  true | false                       random track order, across both the a side and the b side
//   "playmode": "loop" | "oneshot" | "normal"      what happens when the current track reaches its end
//   "volume":   0…100                              how loud the drive plays compared with the other inputs
// The guide's example shows the defaults below. These four settings are shared by every track on the drive. There is
// no per-track setting in this format.
//
// COMMUNITY-CONFIRMED — the file's name. The guide shows only ".json" and never prints a name. People in the
// r/teenageengineering community report that naming the file playback.json is what made the amp pick it up. That is
// real-world experience, not something printed in Teenage Engineering's guide.
//
// NOT YET TESTED ON HARDWARE by this project: everything above, on a physical K.O.-AMP 35.

export const KEYS = ['autoplay', 'shuffle', 'playmode', 'volume'];
export const DEFAULTS = Object.freeze({ autoplay: true, shuffle: false, playmode: 'loop', volume: 90 });
export const PLAYMODES = ['loop', 'oneshot', 'normal'];
export const VOLUME_MIN = 0, VOLUME_MAX = 100;
/** The settings file's name (community-confirmed, see above). Always exactly this, never "playback.json.json". */
export const FILE_NAME = 'playback.json';

const isBool = (v) => v === true || v === false;
const isVolume = (v) => typeof v === 'number' && Number.isInteger(v) && v >= VOLUME_MIN && v <= VOLUME_MAX;

/** Checks a config object. Returns { ok, errors: { key: message } }. Never changes anything. */
export function validate(config) {
  const errors = {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) return { ok: false, errors: { config: 'settings are missing' } };
  if (!isBool(config.autoplay)) errors.autoplay = 'autoplay must be on (true) or off (false)';
  if (!isBool(config.shuffle)) errors.shuffle = 'shuffle must be on (true) or off (false)';
  if (!PLAYMODES.includes(config.playmode)) errors.playmode = 'playmode must be loop, oneshot or normal';
  if (!isVolume(config.volume)) errors.volume = `volume must be a whole number from ${VOLUME_MIN} to ${VOLUME_MAX}`;
  for (const k of Object.keys(config)) if (!KEYS.includes(k)) errors[k] = `"${k}" is not one of the four documented settings`;
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Reads what someone typed in the volume box. Returns { value } or { error }.
 * Nothing is rounded or clamped: 150 or 4.5 is reported, not quietly turned into 100 or 5.
 */
export function parseVolumeInput(text) {
  const s = String(text ?? '').trim();
  if (s === '') return { error: 'type a volume from 0 to 100' };
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { error: 'volume must be a number from 0 to 100' };
  const n = Number(s);
  if (!Number.isInteger(n)) return { error: 'use a whole number (no decimals) from 0 to 100' };
  if (n < VOLUME_MIN) return { error: `${n} is below the lowest volume, 0` };
  if (n > VOLUME_MAX) return { error: `${n} is above the highest volume, 100` };
  return { value: n };
}

/**
 * The file's text: the four documented keys in TE's order, two-space indent, ending in a newline.
 * The text is parsed back and compared before it is returned, so what leaves here is always valid JSON holding exactly
 * the four settings.
 */
export function toJson(config) {
  const v = validate(config);
  if (!v.ok) throw new Error(Object.values(v.errors)[0]);
  const text = JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, config[k]])), null, 2) + '\n';
  const back = JSON.parse(text);
  if (Object.keys(back).join() !== KEYS.join() || KEYS.some((k) => back[k] !== config[k])) throw new Error('the settings file did not come out right');
  return text;
}

/** What happens when the current track finishes, in plain words (one sentence per playmode). */
export const PLAYMODE_TEXT = Object.freeze({
  loop: 'Your current track will repeat until you manually change tracks.',
  oneshot: 'Your current track will play once and then stop.',
  normal: 'Your current track will finish and the next track will start automatically.',
});

/**
 * "What your drive will do": a list of plain sentences built from the current choices, playmode first because it's
 * the one people most often misread.
 */
export function describe(config) {
  const v = validate(config);
  if (!v.ok) return ['Fix the setting marked in red to see what your USB drive will do.'];
  return [
    PLAYMODE_TEXT[config.playmode],
    config.autoplay
      ? 'Playback starts by itself as soon as you plug the drive into the amp.'
      : 'Autoplay is off, so nothing plays when you plug the drive in: press the amp’s mode button once to start playback.',
    config.shuffle
      ? 'Shuffle is on: the track order will be randomized across both the A side and the B side.'
      : 'Shuffle is off: tracks play in their normal order.',
    `Volume is ${config.volume} out of 100, compared with the amp’s other inputs.`,
    'These four settings are shared by every track on the drive.',
  ];
}

/** The same description as one paragraph. */
export const summarize = (config) => describe(config).join(' ');

/**
 * Reads a JSON file someone already has (for example the one on their drive).
 * Returns { config, notes, error }. Valid documented values are taken as they are. Anything else is listed in
 * `notes` and its default is used instead, so the person sees every change before saving. `error` means the file
 * could not be read at all.
 */
export function parseImported(text) {
  let data;
  try { data = JSON.parse(String(text).replace(/^﻿/, '')); }
  catch { return { error: "this file isn't valid JSON, so nothing was loaded from it. a file like this could stop the amp reading your settings" }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: "this JSON file doesn't hold a set of settings, so nothing was loaded from it" };
  const config = { ...DEFAULTS }, notes = [];
  for (const k of KEYS) {
    if (!(k in data)) { notes.push(`"${k}" was missing, so the default (${JSON.stringify(DEFAULTS[k])}) is shown`); continue; }
    const probe = { ...DEFAULTS, [k]: data[k] };
    if (validate(probe).ok) config[k] = data[k];
    else notes.push(`"${k}" was ${JSON.stringify(data[k])}, which isn't allowed (${validate(probe).errors[k]}), so the default (${JSON.stringify(DEFAULTS[k])}) is shown`);
  }
  for (const k of Object.keys(data)) if (!KEYS.includes(k)) notes.push(`"${k}" isn't one of the four documented settings and will not be in the file you save`);
  return { config, notes };
}

/**
 * Is this the expected settings file name? USB drives are usually formatted FAT32 or exFAT, which ignore letter case,
 * so "Playback.JSON" counts; "playback (1).json" (what a browser makes when Downloads already holds one) or
 * "playback.json.json" does not.
 */
export const isExpectedFileName = (name) => String(name ?? '').toLowerCase() === FILE_NAME;

/** Same object, same values? (used to show "changed from default") */
export const isDefault = (config) => KEYS.every((k) => config[k] === DEFAULTS[k]);
