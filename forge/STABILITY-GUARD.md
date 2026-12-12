# FX Stability Guard

*Creativity should have room to breathe. Unstable configurations should not have room to escape.*

One validator for every way an EP-2350 configuration can leave the hub: saved as a finished creation, exported as JSON or a zip, packaged into a collection, shared, or sent to the Installation Assistant. It is not an optional warning: a **blocked** configuration can't take any of those paths, in any profile.

The guard checks the **file**. It never claims a configuration is safe on the hardware: only the mic can confirm how a preset sounds. Every result says so.

## Architecture

| file | role |
|---|---|
| [`forge/stability-rules.js`](stability-rules.js) | **the one source of truth**: every rule (id, component, restrictions, severity, explanation, fix, source, verification status), every numeric limit, the profiles, the undocumented ranges and the versioned changelog. Data only. |
| [`forge/forge-core.js`](forge-core.js) | reads its feedback limits from the rules file and refuses to start without it. `NDForge.validate()` asks the guard for its review findings and the chain cap, so every existing tool that already validated (Forge, Signal Chain Designer, Vocal Character Library, recovery) now carries the guard too. |
| [`forge/stability-guard.js`](stability-guard.js) | the engine (`NDGuard`): `check()` sorts every finding into **PASS / WARNING / BLOCKED**, `gate()` applies the profile and the confirmation, `repair()` returns a corrected copy with every change listed, `importReport()` is the eight-step check for untrusted files, `diff()` compares before and after. |
| [`hub/guard-ui.js`](../hub/guard-ui.js) | the interface (`NDGuardUI`): the compact indicator (stable · review required · blocked), the explanation panel, the profile switch, the confirmation dialog every export/share/save/install goes through, the before/after repair dialog and the import report. |
| [`assistant/handoff.js`](../assistant/handoff.js) | the shared hand-off to the Installation Assistant runs `NDGuard.gate(…, { action: 'install' })` inside `NDHandoff.put`. A tool can't skip it: no guard on the page, no hand-off. |
| [`assistant/assistant-core.js`](../assistant/assistant-core.js) | `checkSet()` (every install path: USB direct, mobile zip, zip, manual) adds a **stability** row from the same `check()`. Blocked, or review-required outside the chosen profile, is a failure the assistant won't install; manual install loses "continue anyway" for it. |

### Every pathway, one validator

| tool | live status | gated actions |
|---|---|---|
| ND Custom FX Forge (`forge.html`, `forge-studio.js`) | guard panel in validate & export, badge in the dock, **"held back by the stability guard"** list when the feedback limits trim a slider (with "set my sliders to these values") | download zip, config.json, single effect, copy (blocked only), send to installation assistant; imports show the guard's verdict on the file as it arrived and after loading |
| Signal Chain Designer (`chain-studio.js`) | guard panel + held-back list in compatibility | effect .json, hardware-only export, recipe, FX Share, pack config.json, installation assistant; import preview shows a guard badge per chain |
| Vocal Character Library incl. Character Fusion (mashup) and creator (`library-ui.js`) | guard badge next to validation | configuration, package, single preset, mashup package, creator config, install, share, ND FX Maker |
| ND FX Maker (`build.html`) | guard badge under the pack | download pack, send to installation assistant |
| FX Share Studio (`share-studio.js`) | blocked (or review in SAFE) makes the recipe invalid; received recipes show the guard panel | json, zip, link, QR, cards, native share, received-recipe download, installation assistant |
| Recovery & Safety Center (`recovery.js`) | eight-step guard report under the config checker, "repair with the stability guard…" | corrected-copy download |
| My Workshop (`workshop.js`, `workshop-save.js`) | guard panel on every creation; live while editing a preset's parameters | save as finished, config.json, effect .json, zip, build a pack from a collection, installation assistant |
| Installation Assistant | stability row in every report | install (all four methods) |
| Sample Forge | (sounds only, no configuration) | its hand-off carries no config.json; sample references are checked by the assistant |

Not in this repo: the "Compatibility Observatory" named in the brief doesn't exist on the hub (the Observatory lives on noladrift.com and has no configuration pathway). The "custom preset editor" is the Forge's advanced mode and My Workshop's parameter editor; both are covered.

## Outcomes and profiles

- **PASS** (stable): every required check passed. The only outcome for a normal install.
- **WARNING** (review required): a documented-but-unplayed feature or an uncertain interaction. Never treated as safe: it needs a profile that allows that finding **and** an explicit confirmation, and an install is marked as a *reviewed, unverified* install, never a normal one.
- **BLOCKED**: invalid or known unstable. No profile, confirmation, import or manual JSON edit gets it out.

| profile | allows |
|---|---|
| **SAFE** (default) | PASS only |
| **CREATIVE** | PASS, plus review findings marked *creative* (BUS routing, chains longer than 8, EQ boosts above 1.0), after confirmation |
| **EXPERIMENTAL** | also review findings marked *experimental* (heavy drive, stacked distortion, more than 3 gain stages, stacked gain modulation), after confirmation, clearly marked experimental |

There is no unrestricted mode. The profile is stored per browser (`localStorage["nd-guard-profile"]`).

## Enforced limits

"Worst case" = base value + every handle, shake and lfo pointed at that parameter, all at their peak at once.

| limit | value | basis |
|---|---|---|
| DELAY echo | ≤ 0.6 worst case | confirmed unstable above ("The Choir Beneath" fed back on a real mic) |
| DELAY echo + cross-feed | ≤ 0.75 worst case | confirmed unstable above |
| REVERB time | ≤ 0.75 worst case | confirmed unstable above (time 0.9 / wet 0.6 rang on by itself) |
| REVERB wet level | ≤ 0.6 worst case | confirmed unstable above |
| every parameter | the guide's documented range (7.7), base and every modulator | documented |
| DIST amount × mix | review above 30 | the most ever played |
| DIST blocks | review above 1 | none played stacked |
| gain stages (DIST + boosting EQ) | review above 3 | published maximum |
| EQ boost total | review above 1.0 | published maximum 0.9 |
| chain length | review above 8, blocked above 24 | published maximum 7 |
| lfo speed | 0.05–10 | guide gives none; published packs 0.07–9.33 |
| handle → lfo depth | 0.1–12 | guide gives none |
| storage | ~1 MB (guide 6, 7.4) | documented |

## Feedback prevention

- The EP-2350 config is a **one-way list**: there is no send, return or feedback-routing field, so a block can't be routed into itself. Any unknown field is refused (`PR-UNKNOWN`, `ST-SHAPE`), `BUS` can only be 1 or 2 and never on SAMPLE (`FB-ROUTING`).
- The only feedback paths the format exposes are DELAY (echo, cross-feed) and REVERB (time, wet). They are capped in the worst case, including modulation, and the Forge's own writer trims to the same numbers (`NDForge.feedbackSafe`), now *visibly*.
- **Delay into reverb**: 16 published presets run both at their limits together on the mic, so no tighter combined limit is invented; it is shown as a note (`FB-PAIR`).
- An individually safe parameter doesn't make the chain safe: stacked modulators are summed (feedback, `MD-STACK-GAIN`), gain stages are counted and drive is measured at its worst case.
- Output level can't be calculated: the guide documents no output gain structure. The guard reports that instead of pretending to measure it.

## Blocked combinations (always, every profile)

delay echo or echo + cross-feed over the limit (directly or through any handle/shake/lfo) · reverb time or wet over the limit · any parameter outside its documented range, of the wrong type, unknown, or pushed outside its range by a modulator · effects outside the ten blocks · a once-per-chain block (DELAY, REVERB, HARMONY, SAMPLE, SSB) twice · BUS other than 1/2 or on SAMPLE · routing fields that don't exist · empty chains · a trigger that doesn't point at the SAMPLE row · modulators on missing rows or parameters · bad lfo shape/speed/phase · handle → lfo outside 0.1–12 or without an lfo · not exactly four slots at pos 0–3 · malformed JSON (incl. NaN, null, Infinity) · a broken samples list or missing/unreadable WAVs at install · more than ~1 MB · more than 24 blocks.

## Automatic repair

`repair()` (the "repair automatically…" button) fixes what has exactly one safe answer and lists every change, before and after: out-of-range values clamped, unknown parameters removed, text numbers converted, misspelled effect names mapped to the documented block (EQ → EQUALISER, DISTORTION → DIST…), unknown blocks removed, duplicate once-per-chain blocks removed, modulators re-pointed or shrunk, lfo settings corrected, missing slots filled with CLEAN SIGNAL, the samples list fixed, feedback trimmed with the Forge's own `feedbackSafe`. With "bring it back into verified territory" it also lowers drive, scales EQ boosts and removes BUS. Things only a person can decide (which of two distortion blocks to keep, which blocks to drop from a long chain) stay listed and the configuration stays blocked. Nothing is applied until the person accepts the list. Valid names are never shortened.

## Import protection

Every imported file is untrusted, including files the hub exported itself: `importReport()` runs (1) parse, (2) schema, (3) FX slots, (4) every parameter range, (5) effect combinations, (6) sample references, (7) stability, (8) a readable report. My Workshop recomputes compatibility on import and ignores any "stable" label in the file; a creation marked finished that no longer passes goes back to draft.

## All rules (version 1.0.0)

| rule | component | severity | protects | source · status |
|---|---|---|---|---|
| `ST-JSON` | config.json | block | The file isn't valid JSON (or contains NaN, null or Infinity), so the mic can't read it. | JSON standard + EP-2350 guide, teenage.engineering/guides/ep-2350 7.3 · format |
| `ST-SHAPE` | config.json | block | A config has a name, an optional samples list and a presets list, and nothing else. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.3 · documented |
| `ST-SLOTS` | presets | block | The orange button steps through four presets at positions 0–3. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.5 · documented |
| `ST-NAMES` | presets | block | The pack and every preset need a plain-text name. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.5 · format |
| `ST-CHAIN` | presets | block | Every preset needs at least one effect block. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.6 · documented |
| `ST-TRIGGER` | SAMPLE | block | The trigger must point at the SAMPLE row so the grey button knows what to play. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.10 · documented |
| `ST-TRIGGER-MISSING` | SAMPLE | note | The SAMPLE row has no "trigger" field. Published Nola Drift packs leave it out and the grey button still plays, so this is fine. | every published Nola Drift pack in ND FX Maker leaves it out · confirmed |
| `ST-VOICE-ONLY` | SAMPLE | note | There's no SAMPLE block, so the grey button is silent in this slot. Your voice still works. | The Lands Between, Bloodborne (voice-only packs) · confirmed |
| `PR-EFFECT` | effects | block | Only the ten documented effect blocks exist on the EP-2350. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.6 · documented |
| `PR-UNKNOWN` | parameters | block | A block has a parameter the guide doesn't list for it. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-TYPE` | parameters | block | Every parameter value must be a number. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · format |
| `PR-RANGE-DELAY` | DELAY | block | Every DELAY parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-REVERB` | REVERB | block | Every REVERB parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-DIST` | DIST | block | Every DIST parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-HARMONY` | HARMONY | block | Every HARMONY parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-EQUALISER` | EQUALISER | block | Every EQUALISER parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-LOWPASS` | LOWPASS | block | Every LOWPASS parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-HIGHPASS` | HIGHPASS | block | Every HIGHPASS parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-SAMPLE` | SAMPLE | block | Every SAMPLE parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-RING` | RING | block | Every RING parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-RANGE-SSB` | SSB | block | Every SSB parameter must stay inside the range the guide documents. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 · documented |
| `PR-ONCE` | effects | block | DELAY, REVERB, HARMONY, SAMPLE, SSB can be used only once in a chain. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.7 (footnote: use once per effect chain) · documented |
| `MD-TARGET` | handle · shake · lfo | block | A handle, shake or lfo must point at a row in the chain and at a parameter that has a value. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.8–7.9 · documented |
| `MD-RANGE` | handle · shake · lfo | block | Each handle, shake or lfo must keep its parameter inside the documented range at full movement. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.8–7.9 · documented |
| `MD-LFO` | lfo | block | The lfo shape must be sine, square, sawtooth or random, phase 0 and speed 0.05–10. The guide gives no speed range: this is the range published packs use. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.8 (shapes); speed range from Nola Drift hub packs (assistant/collections.js) · unverified |
| `MD-HANDLE-LFO` | handle → lfo | block | A handle that drives the lfo speed must have a depth of 0.1–12 and an lfo in the same preset. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.9 (no range given) · unverified |
| `MD-STACK-GAIN` | handle · shake · lfo | review (experimental) | Two or more modulators push the same level or drive control, and together they go past its range. Each one is fine alone; together the volume can jump. | no published pack does this · conservative |
| `MD-STACK-OTHER` | handle · shake · lfo | note | Two modulators on the same filter or pitch control briefly go a little past its range together. Published packs do this; the mic keeps working. | Drum & Bass / Jungle: Rewind, Drop Zone · confirmed |
| `FB-DELAY-ECHO` | DELAY | block | With the handle, shake and lfo at their peak, delay echo must stay at or below 0.6. Above it the repeats stop dying away. | The Bell Tower: "The Choir Beneath" fed back on a real mic · confirmed-unstable |
| `FB-DELAY-LOOP` | DELAY | block | Echo and cross-feed are two feedback paths that add up: together they must stay at or below 0.75 at full movement, or the echoes keep getting louder until you change preset. | The Bell Tower: "The Choir Beneath" fed back on a real mic · confirmed-unstable |
| `FB-REVERB-TIME` | REVERB | block | Reverb time must stay at or below 0.75 at full movement, or the room can ring on by itself. | a reverb at time 0.9 / wet 0.6 rang on by itself on a real mic · confirmed-unstable |
| `FB-REVERB-WET` | REVERB | block | Reverb wet level must stay at or below 0.6 at full movement. | a reverb at time 0.9 / wet 0.6 rang on by itself on a real mic · confirmed-unstable |
| `FB-PAIR` | DELAY + REVERB | note | Delay and reverb are both near their feedback limits. Each is held under its own limit, and published packs run this pairing on the mic. No tighter combined limit has been measured, so none is invented. | 16 published presets (e.g. Saint in Ruins, Cavernous Ghost) · confirmed |
| `FB-ROUTING` | BUS routing | block | A config is a one-way list of blocks. BUS can only be 1 or 2 and SAMPLE stays on the main path. There is no send or return field, so a block can't be fed back into itself; any other routing field is refused. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.6 (BUS 1 or 2) · format |
| `GN-DRIVE` | DIST | review (experimental) | Distortion amount × mix goes above 30 at full movement, more than any pack that has been played on a mic. It can get much louder and harsher than you expect. | highest in any published pack: amount × mix = 30 · conservative |
| `GN-DIST-STACK` | DIST | review (experimental) | Two or more distortion blocks amplify the same signal one after another. Nobody has played this on a mic. | no published pack uses two DIST blocks · conservative |
| `GN-STAGES` | DIST · EQUALISER | review (experimental) | More than 3 stages make the signal louder (distortion and boosting EQ bands). Each boost multiplies the last. | published packs use at most 3 · conservative |
| `GN-EQ-BOOST` | EQUALISER | review (creative) | The EQ bands boost by more than 1 in total at full movement. Boosts add up and can clip. | published maximum 0.9 · conservative |
| `RT-BUS-USE` | BUS routing | review (creative) | BUS routing is in the guide, but no Nola Drift pack has been played with it, so how it sounds and how loud it gets on the mic is unconfirmed. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.6; no published pack uses BUS · documented |
| `CH-LENGTH` | chain | review (creative) | The chain has more than 8 blocks, longer than anything that has been played on a mic. | published packs reach 7 blocks; the guide gives no maximum · conservative |
| `CH-LENGTH-HARD` | chain | block | More than 24 blocks in one chain is refused. | file-safety cap · conservative |
| `SM-BLOCK` | samples | block | A samples list needs four entries, pos 0–3, files 1.wav–4.wav and play mode oneshot, hold or startstop. | EP-2350 guide, teenage.engineering/guides/ep-2350 7.4 · documented |
| `SM-FILES` | samples | block | Every sound the config asks for must be there and be a WAV the mic reads (mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz). | EP-2350 guide, teenage.engineering/guides/ep-2350 7.4 · documented |
| `SM-UNCHECKED` | samples | note | This config uses custom sounds, but the WAV files aren't attached here. They're checked when you install. | checked again at install · format |
| `SM-STORAGE` | storage | block | Everything together must fit in the mic's ~1 MB. | EP-2350 guide, teenage.engineering/guides/ep-2350 6, 7.4 (~1 MB) · documented |

## Parameters whose safe range isn't documented

| parameter | allowed | why |
|---|---|---|
| lfo speed | 0.05–10 | The guide gives no range. Published packs use 0.07–9.33, so the hub allows 0.05–10 and nothing wider. |
| lfo phase | 0 only | The guide shows it but gives no range. Every published pack uses 0. |
| handle → lfo speed depth | 0.1–12 | The guide gives no range. The Forge has always kept it here; not hardware-tested at the top. |
| chain length | up to 8 (review to 24) | The guide gives no maximum. Published packs reach 7 blocks. |
| BUS routing loudness | BUS 1 or 2, review required | Documented as a field, but how parallel buses sum on the mic isn't documented or tested. |
| output level | not measurable | The guide documents no output gain structure, so the hub can't calculate how loud a preset is. It counts gain stages and compares drive against what has been played instead. |
| delay + reverb combined feedback | each held to its own limit | No combined limit has been measured. Published packs run both at their limits together on the mic. |

## Changing a rule

1. Edit it in `forge/stability-rules.js` and add a `CHANGELOG` entry with a new `VERSION`.
2. Run `node tests/stability.test.js --update-lock` and commit the lock file in the same commit.

`tests/stability.test.js` fails if a rule disappears, a severity drops, a review rule moves to a looser profile, a limit loosens, a range widens or the rules change without a new version, so restrictions can't be weakened by accident. The page `workshop.html#guard` shows every rule, limit and change to anyone.

## Tests

- `node tests/stability.test.js`: rules database consistency, the regression lock, every published config.json, all 109 ND FX Maker presets, ND FX Maker mixes, all 20 vocal characters, every Forge template, 40 blocked cases (feedback, ranges, types, unknown effects and parameters, duplicates, routing, invalid chains, missing slots, malformed JSON), 8 review cases, repair, import report, NDForge.validate, the Installation Assistant, the hand-off and the wiring of every tool.
- `node tests/workshop-e2e.js` (Chrome): live validation, blocked export/install in every profile, repair, and the tools' hand-offs in a real browser.
