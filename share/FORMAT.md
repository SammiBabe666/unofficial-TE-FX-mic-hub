# nola-fx-share · portable recipe format (schema 1)

FX Share Studio (`share.html`) saves recipes in a small JSON envelope **around** a real EP-2350 `config.json`. The envelope holds the descriptive metadata. The hardware configuration is stored as written and is never replaced.

## The envelope

```json
{
  "format": "nola-fx-share",
  "schemaVersion": 1,
  "id": "nfx-k3x9q2m1a7b0c4d8",
  "version": 1,
  "metadata": {
    "title": "Hollow Ritual", "creator": "Nola Drift", "genre": "witch house",
    "description": "…", "device": "EP-2350",
    "createdAt": "2026-12-03T04:00:00.000Z", "updatedAt": null,
    "license": "remix"
  },
  "recipe": {
    "configuration": { "name": "HOLLOW RITUAL", "samples": [ … ], "presets": [ … ] },
    "source": { "tool": "fxmaker", "name": "HOLLOW RITUAL", "fx": ["nola0f0", …], "sounds": [{ "id": "nola0s0", "mode": "oneshot" }, …], "cfgHash": "1a2b3c4d" },
    "effects": [ … ], "samples": [ … ],
    "controls": { "handle": "pull to open the room", "shake": "shake floods the hall" },
    "references": { "audio": [{ "label": "demo", "url": "https://…" }], "notes": "" }
  },
  "compatibility": { "schemaValidated": true, "hardwareTested": true, "problems": [] },
  "attribution": {
    "originalCreator": "Nola Drift", "sourceRecipe": null, "lineage": [],
    "remixAllowed": true, "changes": []
  },
  "assets": { "artwork": { "file": "artwork.jpg" }, "audio": [], "samples": [] }
}
```

| field | meaning |
|---|---|
| `recipe.configuration` | the exact EP-2350 config.json. it's checked against the same rules as ND FX Maker (`hub/fxmaker-core.js` + the catalog's `rules`) and is never auto-corrected. |
| `recipe.source` | `{"tool":"fxmaker", …}`: catalog IDs of 4 effects and 4 sounds. On import, the configuration is **rebuilt with ND FX Maker's own generator**, so an FX Maker recipe always matches what the FX Maker would download. `cfgHash` is a fingerprint (CRC-32 of the sorted-key JSON) that warns when the hub's copy of an effect has changed since sharing. `{"tool":"config"}`: the configuration came from a config.json and is carried as written. |
| `recipe.effects`, `recipe.samples` | readable summaries. **Derived on every import; values in a file are ignored.** |
| `metadata.license` | `remix` (remix permitted with attribution), `personal` (personal use only), `no-remix`. These are preferences the creator declares. They are not legal licences. A variation can't be looser than its source. |
| `compatibility.schemaValidated` | recomputed on every import. `hardwareTested` is the creator's own claim. |
| `attribution` | `originalCreator` is the first creator in the chain and is never dropped. `sourceRecipe` is the recipe this one varies (`id`, `title`, `creator`, `version`). `lineage` holds the whole chain (max 20). `changes` lists what the variation changed (auto-diff plus the creator's note). |
| `id` / `version` | `id` is permanent for a recipe; variations get a new one. `version` goes up when a saved recipe is replaced with changes. |

Limits: title 60 characters, creator 40, genre 32, description 400, handle/shake 200 each, 6 audio links (https only, never fetched), recipe file 512 KB.

## Share links

```
https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/#fxshare=1z.<base64url>
```

- `1` is the schema. `z` means deflate-raw (`CompressionStream`). `j` means uncompressed JSON, used by browsers without compression.
- The payload is a slimmed envelope: it has no derived summaries and no assets, and FX Maker recipes carry IDs instead of the config. Keys outside the configuration are shortened by a fixed per-schema table (`KEYS1` in `share-core.js`). The configuration's own keys are never renamed.
- It sits after `#`, so browsers never send it to a server. `index.html` passes `#fxshare=` to `share.html` with `location.replace`, and the studio removes the payload from the address bar once it has read it.
- Decoding is capped: 12,000 characters of link and 64 KB once inflated. Anything else is rejected with a message.

## QR limits

QR codes are drawn by `share/qr.js`, a dependency-free encoder (byte mode, versions 1–40). It follows ISO/IEC 18004 and the structure of Project Nayuki's MIT-licensed generator. Its output is checked by decoding with OpenCV in `tests/share.test.js`.

- The studio stops at **QR version 25** (117 × 117 modules), which holds a **1,273-byte** link at error correction L. ECC M is used whenever it fits.
- Size tiers: ≤ v10 *easy* · ≤ v18 *good* · ≤ v25 *dense* (show it big on a screen, or print it at least 7 cm wide).
- A recipe from ND FX Maker gives a link of about 450–650 bytes (v14–v19), so it fits easily.
- A full custom config (Forge) is usually 1,500 bytes or more, so it doesn't fit. The studio says so, offers JSON and ZIP, and the card prints "shared as a .nolafx.json file". Recipes are never truncated.

## Files

- `name.nolafx.json`: the envelope.
- `name.nolafx.zip`: `name/recipe.json`, `config.json`, `README.txt`, plus optional `artwork.jpg`, `1.wav`–`4.wav` and `audio/*`. Import checks the paths: no `..`, no absolute paths, at most 64 entries, each entry at most 25 MB. WAVs are checked with the Forge's `parseWav`. Artwork must be PNG, JPEG or WebP (checked by magic bytes) and is redrawn on a canvas before use.
- Backups: `fx-share-backup-DATE.zip` holds `recipes/*.nolafx.json` plus artwork.

## Local storage

- Recipes: `localStorage["nd-share-recipes"]`. Artwork: IndexedDB `nd-share` / `art`. Last backup: `localStorage["nd-share-backup"]`.
- Nothing syncs between browsers or devices. Private browsing or clearing site data removes saved recipes. Audio and WAVs are never stored, only packaged.
- Hand-offs between tabs use `sessionStorage` (`nd-share-to-forge`, `nd-share-fxm-origin`). The installation assistant hand-off uses the existing `NDHandoff`.

## Migration

`migrate()` runs `MIGRATE[n]` (schema n → n+1) until the current schema. Schema 0 (drafts with no `schemaVersion`) is upgraded. A file from a **newer** schema is refused with "reload to get the newest studio" rather than guessed at. To add schema 2: add `MIGRATE[1]`, bump `SCHEMA`, add a `KEYS2` table for links, and keep `KEYS1` for decoding old links.

## Browser support

| | make & share | open links | scan in page |
|---|---|---|---|
| Safari iOS/iPadOS 16.4+ | ✓ | ✓ | no `BarcodeDetector`: use the Camera app, which opens the link directly |
| Chrome Android | ✓ | ✓ | ✓ |
| Chrome / Edge desktop | ✓ | ✓ | where `BarcodeDetector` exists, else scan with a phone |
| Safari macOS 16.4+, Firefox 113+ | ✓ | ✓ | use a phone |

Older browsers without `CompressionStream` make larger `1j.` links. They can't open `1z.` links, and the studio tells them to update or ask for the .json file.
