// Nola Drift Ring Ritual · USB Configurator, the pure part (no DOM, tested in Node).
//
// Teenage Engineering's K.O.-AMP 35 guide (section 15.2, "json file", checked 14 December 2026) documents one JSON
// file in the root folder of the usb drive with exactly four settings:
//   "autoplay": true | false                       start playing the moment the drive is plugged in
//   "shuffle":  true | false                       random track order, on both the a side and the b side
//   "playmode": "loop" | "oneshot" | "normal"      what happens when the current track reaches its end
//   "volume":   0…100                              how loud the drive plays compared with the other inputs
// The guide's example shows the defaults below. It does NOT give the file's name or any folder layout, so nothing here
// invents one: the name is whatever the drive already uses (open that file here and the name is kept).
// These four settings are shared by every track on the drive. There is no per-track setting in this format.

export const KEYS = ['autoplay', 'shuffle', 'playmode', 'volume'];
export const DEFAULTS = Object.freeze({ autoplay: true, shuffle: false, playmode: 'loop', volume: 90 });
export const PLAYMODES = ['loop', 'oneshot', 'normal'];
export const VOLUME_MIN = 0, VOLUME_MAX = 100;
/** Used only until the person opens the drive's own file or types its name; TE does not publish the name. */
export const FALLBACK_FILE_NAME = 'usb-playback-settings.json';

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

/** The file's text: the four documented keys in TE's order, two-space indent, ending in a newline. */
export function toJson(config) {
  const v = validate(config);
  if (!v.ok) throw new Error(Object.values(v.errors)[0]);
  return JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, config[k]])), null, 2) + '\n';
}

export const PLAYMODE_TEXT = Object.freeze({
  loop: 'each track will repeat until playback is changed',
  oneshot: 'each track will play once and then playback will stop',
  normal: 'each track will play once and then the next track will start',
});

/** One plain sentence describing the whole drive's behaviour, built from the current choices. */
export function summarize(config) {
  const v = validate(config);
  if (!v.ok) return 'fix the setting marked in red to see what your usb drive will do.';
  return `Your USB drive will ${config.autoplay ? 'start playing by itself as soon as it is plugged in' : 'wait for you to press the mode button before it plays'}, `
    + `shuffle will be ${config.shuffle ? 'on (random order, on both sides)' : 'off'}, `
    + `volume will be set to ${config.volume}, `
    + `and ${PLAYMODE_TEXT[config.playmode]}. These settings apply to every track on the drive.`;
}

/**
 * Reads a JSON file someone already has (for example the one on their drive).
 * Returns { config, notes, error }. Valid documented values are taken as they are. Anything else is listed in
 * `notes` and its default is used instead, so the person sees every change before saving. `error` means the file
 * could not be read at all.
 */
export function parseImported(text) {
  let data;
  try { data = JSON.parse(String(text).replace(/^﻿/, '')); }
  catch { return { error: "this file isn't valid JSON, so nothing was loaded from it" }; }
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

/** Checks a file name typed by the person. Returns { name } or { error }. */
export function checkFileName(text) {
  const s = String(text ?? '').trim();
  if (!s) return { error: 'type the name of the .json file on your drive' };
  if (/[\\/:*?"<>|\u0000-\u001f]/.test(s)) return { error: 'a file name can’t contain / \\ : * ? " < > |' };
  if (!/\.json$/i.test(s)) return { error: 'the name must end in .json' };
  if (s.length > 200) return { error: 'that name is too long' };
  return { name: s };
}

/** Same object, same values? (used to show "changed from default") */
export const isDefault = (config) => KEYS.every((k) => config[k] === DEFAULTS[k]);
