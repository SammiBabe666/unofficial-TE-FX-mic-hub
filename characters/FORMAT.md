# Vocal Character Library · formats

The library ([`characters.html`](../characters.html)) has no effect definitions of its own. Every block, range, once-per-chain rule, modulation limit, the serializer, the validator and the zip writer come from ND Custom FX Forge's registry ([`forge/forge-core.js`](../forge/forge-core.js)), which follows sections 7.3–7.11 of the [official EP-2350 guide](https://teenage.engineering/guides/ep-2350).

## Files

| file | what it is |
|---|---|
| `library-core.js` | the engine: character schema, the personality mapping layer, evolution, mashups, the `.ndvoice.json` format, share links, artwork and package builders. Loaded by the page, by the hub's download-all and by the tests. |
| `data/families.js` | the five families |
| `data/a-ethereal.js` … `e-transmission.js` | four characters each |
| `data/sounds.js` | the signature sounds (written by `sounds/generate.py`) |
| `library-ui.js`, `library.css` | the page |
| `bridge.js` | read-only link to ND FX Maker (catalog ids `vc:<id>:<0-3>`, `vs:<id>:<0-3>`, `vu:<uid>:<0-3>` for my characters, `vt:` for an unsaved hand-off) and to the installation assistant (validated install files, packages). Defines no characters. |

## A character

```js
{
  id: 'oracle', name: 'The Oracle', difficulty: 'beginner',             // beginner | intermediate | advanced
  tagline, description, extended,                                       // poetic line, short, long
  traits: ['mysterious', …], genres: ['ambient', …],
  art: { glyph: 'eye', hue: 268, seed: 3 },                              // generative sigil (artwork())
  presets: [ P(name, role, comment, list, handle, shake, lfo) ×4 ],      // orange 1–4: subtle → extreme
  performance: { approach, delivery, handle, shake, switching, transitions, scenarios[], exercises[{t,d}], beginner, advanced, anyGenre },
  samples: [ { title, desc, how, mode, len } ×4 ],                       // ideas to record yourself
  notes: [ … ],                                                          // hardware notes
  evolve: { transformation: { desc, perf, set }, transcendence: { desc, perf, set } },
  academy: [ lesson ids ]
}
```

`list` uses the guide's own block objects (`{ effect: 'REVERB', 'wet-level': 0.4, … }`). Rows count from 0 at SAMPLE, and every library preset puts SAMPLE first. A preset gets `pos` and `trigger` when it's written out, exactly like a Forge build. A character's `config.json` has no `samples` field, so the mic uses its built-in sounds. With signature sounds it gets a `samples` field and `1.wav`–`4.wav`.

Adding a family: `V.addFamily()` in `families.js`. Adding characters: a data file calling `V.addCharacters(familyId, [...])`, listed in `characters.html`, `index.html` (for download-all) and `tests/characters.test.js`. Nothing else changes.

## Library rules on top of the guide

- At most **8 blocks** per chain. The guide gives no maximum; the longest published Nola Drift chain is 7.
- Every exported preset is held to the hub's feedback limits (delay echo ≤ 0.6, echo + cross-feed ≤ 0.75, reverb time ≤ 0.75 and wet ≤ 0.6, counting full handle/shake/lfo), so nothing can run away or ring on by itself on a live mic.
- The four presets of a character must all differ.

## Personality editor (`personalize`, `customize`)

Settings: `intensity` 0–100 (50 = as designed), `space` (original · intimate · vast · cavernous), `movement` (original · drifting · pulsing · glitchy), `texture` (original · ethereal · metallic · distorted · broadcast), and the bipolar −100…100 `wet`, `rhythm` (rhythmic ↔ atmospheric), `experimental` (stable ↔ experimental) and `aggression` (soft ↔ aggressive). Defaults change nothing.

Each setting maps to documented parameters on a Forge slot model, so modulation rows follow the blocks and `NDForge.settle` keeps every handle, shake and lfo depth inside its range. Applied in order: texture (may insert a block before the space blocks), space, aggression, rhythm, wet, intensity (scales every "how much effect" parameter away from or back toward its neutral value), experimental, movement (the lfo's shape and speed, or adds an lfo). Where a direction can't be represented, it returns a plain-language limit instead of a setting: no room for another block, no wet/dry on this preset, the pulse is free-running, and so on. Every result is validated; a failing one is refused and the original is kept.

## Evolution (`evolve`)

`transformation` = intensity 72, experimental 45, plus the character's own `evolve.transformation.set`. `transcendence` = intensity 94, experimental 80, wet 20, plus its own set. Same chains, so the identity holds; the settings push it further.

## Mashup (`mashup(lead, other)`)

Slot by slot: the lead's chain is the base; the other character's blocks are added if new, or merged by an explicit rule if the block already exists (`RULES`):

- reverb: bigger space wins, wet levels averaged
- delay: lead's timing, averaged feedback held under 0.6
- harmony: a real interval beats a detuned double, lower dry level wins
- frequency shifter: same-direction shifts averaged, otherwise the lead's
- highpass: higher cutoff · lowpass: lower cutoff
- drive: heavier amount, averaged mix
- ring mod: lead's tone, stronger mix
- eq: at most two bands

Order is rebuilt by stage (sample, highpass, harmony, ssb, ring, dist, eq, lowpass, delay, reverb). Over 8 blocks, the second character's additions are dropped, least defining first. Heavy drive with a strong ring mod lowers the ring mix. The lead keeps the handle and lfo, the other brings the shake. A combination is refused, with suggestions, when it's the same character, when the second adds nothing, or when the result fails validation.

## `.ndvoice.json` (format `nd-vocal-character`, schema 1)

```json
{ "format": "nd-vocal-character", "schemaVersion": 1, "id": "ndv-…", "version": 1, "createdAt": "…", "updatedAt": null, "device": "EP-2350",
  "character": { "name", "family", "tagline", "description", "extended", "traits", "genres", "difficulty", "stage", "art" },
  "recipe": { "base": "oracle", "stage": "transformation", "settings": { … }, "name": "…", "author": "…" },
  "presets": [ { "role", "pos", "name", "comment", "list", "handle", "shake", "lfo", "trigger" } ×4 ],
  "samples": [ … ], "performance": { … }, "technicalNotes": [ … ],
  "attribution": { "author", "originalCreator": "Nola Drift", "basedOn": [ … ], "lineage": [ … ] },
  "compatibility": { "schemaValidated": true, "hardwareTested": false },
  "generator": { "tool": "vocal-character-library", "url": "…" } }
```

`recipe` is `{ base }` or `{ mashup: [lead, other] }` plus optional stage/settings/name/author, or `null` for a character built by hand. On import, the presets are validated as written (nothing is auto-corrected). If a recipe is present and resolvable, the import also rebuilds it and notes whether it matches. Strings are trimmed and length-limited; files over 2 MB and newer schemas are refused. A plain `config.json` imports as a character too. A collection is `{ "format": "nd-vocal-character-collection", "schemaVersion": 1, "favorites": [ … ], "characters": [ envelopes ] }`.

## Share links and QR

`characters.html#voice=1.<base64url>`. The payload is the recipe only, with short keys (`b` base, `x` mashup, `g` stage index, `s` non-default settings, `n` name, `a` author), usually 70–200 characters. Whoever opens it rebuilds the exact presets locally. It sits after `#`, so it never reaches a server. QR codes use the hub's own encoder (`share/qr.js`, up to version 25). A character built by hand has no recipe, so it's shared as a `.ndvoice.json` file rather than squeezed into a QR.

## Storage

IndexedDB `nd-voice` / `chars` for saved characters (as envelopes), and localStorage `nd-voice-favs`, `nd-voice-recent`, `nd-voice-filters` and `nd-voice-last-deleted`. Nothing syncs or uploads. Hand-offs: `NDHandoff` to the installation assistant (`source: 'characters'`), and sessionStorage `nd-voice-to-forge` → `forge.html?from=voice`.

## Packages

A character folder holds `config.json` (plus `1.wav`–`4.wav` with sounds), `fx/01-….json`–`04` (single effects, the collections' format), `<name>.ndvoice.json`, `artwork.svg` and `README.txt`. Family and library zips nest these, and the hub's download-all adds a `VOCAL CHARACTER LIBRARY` folder.
