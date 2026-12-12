# My Workshop · data model, storage and backups

*Develop your own sound identity and keep an organised creative library over time.*

My Workshop (`workshop.html`) is the one place everything a person makes on the hub is kept. Every tool saves into it through the same dialog (`hub/workshop-save.js`) and the same store (`workshop/workshop-core.js`), so there is one saving system and one data model, not one per tool.

## Where it's stored

- **IndexedDB `nd-workshop`** in the visitor's browser, on that device: object stores `items` (creations), `favs` (favourites of hub things) and `meta` (the local backup).
- **No account, no server, nothing uploaded, no sync.** The page says so at the top ("stored on this device only") and in the save dialog. Moving to another device or browser = export a backup there and import it.
- If the browser won't keep storage (a private window, storage blocked), the store falls back to memory and the page shows a warning to export before closing.
- "ask the browser to keep it" calls `navigator.storage.persist()`; the browser decides.
- A **local backup** (one snapshot of everything) is written automatically before every delete, import and restore. "restore the local backup" brings it back, and the state it replaces becomes the new local backup.

Nothing in this needs a backend. Optional cloud sync would need one (accounts, an API and storage), and the hub has no authentication system, so there is none, and nothing pretends there is.

## A creation

```json
{
  "schema": 1,
  "id": "wmxkg3qy8021t5j",
  "kind": "fx-config",
  "name": "haunted cathedral pack",
  "description": "four slots of fog and bells for the slow set",
  "category": "witch house",
  "tags": ["live", "slow"],
  "created": "2026-12-12T13:20:00.000Z",
  "modified": "2026-12-12T13:45:10.000Z",
  "status": "finished",
  "favorite": true,
  "reviewed": null,
  "source": { "kind": "duplicate", "original": { "id": "nola0f0", "name": "cathedral mouth", "collection": "Nola Drift fx", "pack": "the hollow saint", "kind": "nola-drift preset" } },
  "payload": { "config": { "name": "…", "presets": [ … ] } },
  "compat": { "outcome": "pass", "label": "Stable", "summary": "…", "rules": "1.0.0", "slots": ["GRAVE", "MIST", "BELL", "VOID"], "effects": [[…]], "samples": "built-in", "hardwareTested": false, "checkedAt": "…" },
  "versions": [ { "id": "v…", "at": "…", "label": "gig version", "note": "…", "name": "…", "description": "…", "payload": { … } } ]
}
```

| kind | payload (the tool's own format, unchanged) | opens in |
|---|---|---|
| `fx-config` | `config` (config.json), `forge` (the Forge's pack state, lossless), `fxmaker` (ND FX Maker's link state), `sounds` | the Forge (or ND FX Maker) |
| `signal-chain` | `chain`: one chain exactly as in `.ndchain.json` | Signal Chain Designer |
| `preset` | `preset`: one effect, the same format as the collections' FX/*.json | My Workshop's parameter editor, the Forge, the designer |
| `collection` | `members`: `{ type: creation · preset · sound · character · chain, ref, name }` | My Workshop |
| `samples` | `sounds`: four `{ name, mode, bytes \| url }` | Sample Forge |
| `character` | `character`: a vocal character as the library holds it | Vocal Character Library |
| `performance` | `config` + `notes` (one per orange-button slot) + `set` | My Workshop |

- **status**: `draft` (saved whatever its state) or `finished`. Finished needs the FX Stability Guard: a blocked configuration can't be finished, and a review-required one only with a recorded review (`reviewed: { mode, at, rules }`). A creation that no longer passes (after an edit, an import or a rules update) goes back to draft and says why.
- **compat** is computed on every save, import and restore, never read from a file. `hardwareTested` is always `false`: the hub never claims a sound was checked on a mic.
- **source** says where it came from: a tool, an import, a duplicate (with the creation it copied) or a Nola Drift original (with its id, name, collection and pack). Originals are never changed: duplicating copies them.

## Versions

- Every save that changes something keeps the previous state as a version (identical saves add nothing). Restoring a version is itself a save, so the state it replaces is kept too.
- Named revisions ("save a named revision", or naming any version) are kept; automatic ones are capped at the newest 15, named ones at 25 (40 in all), so storage stays small.
- Versions of a sample set keep names and play modes but **not the audio** (that would multiply up to ~1 MB per version); restoring keeps the current audio.
- "compare with current" shows every difference in plain words ("slot 01 · row 2 (DELAY) echo: 0.4 → 0.5") and the guard's verdict then and now.

## Favourites

`{ key: "<type>:<ref>", type, ref, name, meta: { collection, pack, family, url }, at }` for Nola Drift presets, vocal characters, collections, example signal chains and sounds; your own creations are favourited on the creation itself. Filter by type, search, sort by date, name or type.

## Backup file (`.ndworkshop.json`)

```json
{ "format": "nd-workshop", "schemaVersion": 1, "app": "Nola Drift FX hub · My Workshop", "exported": "…", "guardRules": "1.0.0", "note": "…", "creations": [ … ], "favorites": [ … ] }
```

Audio is base64 inside the file (`"encoding": "base64"`). One creation exports the same way (`creations` with one item).

**Import** (merge) and **restore** (replace everything) both read the whole file first and show what they found before changing anything:

- every creation is normalised and validated; anything malformed is **left out with its reason** (the readable ones still come through);
- every configuration is checked again by the FX Stability Guard, whatever the file says;
- duplicate identifiers: keep both (the import gets a new id), replace mine, or import only new ones;
- a file from a newer hub version is refused with a message;
- caps: 60 MB per file, 8 MB per creation, 2000 creations, 64 collection members.

## Hand-offs (same tab, nothing in the URL)

| from My Workshop to | key | page |
|---|---|---|
| the Forge | `sessionStorage["nd-workshop-to-forge"]` (`{ name, pack }` or `{ name, text }`) | `forge.html?from=workshop` → the Forge's import review |
| the Signal Chain Designer | `sessionStorage["nd-workshop-to-chain"]` | `chain.html?from=workshop` → import preview |
| the Vocal Character Library | `sessionStorage["nd-workshop-to-voice"]` | `characters.html?from=workshop` → opens like a shared character |
| Sample Forge | reads the store directly | `sample-forge.html?from=workshop#<id>` → each sound through Sample Forge's own load() |
| the Installation Assistant | `NDHandoff` (IndexedDB), gated by the guard | `index.html?assist=handoff#assistant` |

When a creation is opened in a tool from My Workshop, `sessionStorage["nd-workshop-editing"]` remembers it, so "save to my workshop" there offers **update it** (with an overwrite check: a newer copy saved in another tab is never replaced) or **save as a new creation**.

Other open tabs update straight away (`BroadcastChannel("nd-workshop")`); the page also listens for `nd-workshop-change`.

## Bring in from your tools

The tools' own libraries keep working as before. My Workshop lists what's saved in them on this browser (Forge "my builds", My Signal Chains, my characters, FX Share local recipes) and copies them in on request; the originals stay where they are, and things already brought in aren't copied twice.

## Tests

`node tests/workshop.test.js` (the model and store, in memory) and `node tests/workshop-e2e.js` (the page and every tool's save and reopen, in Chrome, desktop and phone).
