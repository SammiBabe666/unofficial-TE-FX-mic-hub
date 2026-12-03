# nd-signal-chain · recipe format (schema 1)

The FX Signal Chain Designer (`chain.html`, part of ND Custom FX Forge 2.5) saves chains as `.ndchain.json`. One file holds one chain or many (a backup of My Signal Chains is the same format).

```json
{
  "format": "nd-signal-chain",
  "schemaVersion": 1,
  "app": "ND Custom FX Forge 2.5 · Signal Chain Designer",
  "exported": "2026-12-03T13:00:00.000Z",
  "note": "…",
  "chains": [
    {
      "name": "Haunted Broadcast", "description": "…", "tag": "broadcast",
      "created": "…", "updated": "…", "from": { "kind": "example", "title": "Haunted Broadcast" },
      "modules": [
        { "effect": "SAMPLE", "on": true, "params": { "speed": 1.0, "pitch": 0.0, "level": 1.0, "balance": 0.5 }, "tone": false },
        { "effect": "HIGHPASS", "on": true, "params": { "cutoff": 0.3 } },
        { "concept": "tremolo", "on": true },
        { "effect": "DIST", "on": false, "params": { "amount": 6.0, "lowpass-cutoff": 0.55, "highpass-cutoff": 0.2, "mix": 0.45 } }
      ],
      "controls": {
        "handle": { "on": true, "target": "module", "module": 1, "param": "cutoff", "depth": 0.4, "invert": false },
        "shake":  { "on": true, "module": 3, "param": "amount", "depth": 20.0, "invert": false },
        "lfo":    { "on": false, "module": null, "param": null, "depth": 0, "shape": "sine", "speed": 1.0 }
      },
      "compatibility": { "state": "conceptual", "hardwareTested": false, "checkedBy": "browser validation against the EP-2350 guide" },
      "ep2350Preset": { "pos": 0, "name": "HAUNTED BROADCAST", "list": [ … ], "handle": { … }, "trigger": { "row": 0 } }
    }
  ]
}
```

| field | meaning |
|---|---|
| `modules` | the path in order, mic to output. A hardware module is one of the ten blocks in `forge/forge-core.js` (the guide's names, ranges and steps). `on: false` is a bypassed module: kept in the design, left out of the export. `tone` only matters for SAMPLE (write its parameters or leave it bare). `bus` (1 or 2) is kept when a chain came from the Forge's advanced routing. |
| `concept` | a conceptual stage: `chorus`, `bitcrush`, `glitch` or `tremolo`. The EP-2350 has no such block, so it is never written into a config. Each one carries the Forge's "closest route" advice and can be translated into real blocks in the designer. |
| `controls` | the one handle, shake and lfo of the preset. `module` is an index into `modules` and must point at a hardware module. `invert: true` means pushing/shaking lowers the value. `handle.target: "lfo"` is the Forge's handle → lfo speed. |
| `compatibility` | informational. **Recomputed on every import**: `compatible`, `attention` (needs attention), `conceptual` (conceptual only) or `invalid`. `hardwareTested` is always written as `false`; the designer never claims hardware testing. |
| `ep2350Preset` | only for exportable chains: the exact preset the designer would export, the same format as the FX folders in the collections. It is not read back on import (the modules are). |

## Import rules

- A chain naming an effect outside the ten documented blocks, an unknown conceptual stage, or a once-per-chain block twice is **rejected with the reason** in the preview. Nothing is dropped silently.
- Everything else goes through the Forge's own importer (`forge/forge-repair.js`): out-of-range values, unknown parameters and modulation that can't fit are corrected and **listed** before anything is added.
- The preview also reads a `config.json` (one chain per effect; clean SAMPLE-only slots are skipped and listed), a single effect `.json`, a Forge backup and an FX Share recipe that carries a configuration.
- Caps (file safety, not hardware limits): 2 MB per file, 200 chains, 24 modules per chain, names 40 characters, descriptions 300, tags 32.

## Storage

- My Signal Chains: `localStorage["nd-chains-v1"]`. The chain being edited: `localStorage["nd-chain-work-v1"]`. One automatic local backup before every delete, import or restore: `localStorage["nd-chains-snapshot-v1"]`.
- Nothing syncs between browsers or devices. Export all to move them.
- Hand-offs (same tab, nothing in the URL): `sessionStorage["nd-chain-to-forge"]` → `forge.html?from=chain`, `sessionStorage["nd-forge-to-chain"]` → `chain.html?from=forge`, `sessionStorage["nd-chain-to-share"]` → `share.html?from=chain`. Packs go to the installation assistant through `NDHandoff` (IndexedDB). ND FX Maker opens a hub effect in the designer with `chain.html#ndfx=<id>`; `chain.html#ex=<example>` loads an example.

Packs made from chains fill empty slots with `CLEAN SIGNAL`, a bare SAMPLE preset (the same as the Techno collection's position 0).

Tests: `node tests/chain.test.js` (engine) and `node tests/chain-e2e.js` (real Chrome, desktop and phone sizes).
