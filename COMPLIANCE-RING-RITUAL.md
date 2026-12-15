# Compliance note: Ring Ritual self-audit

**Date:** 14 December 2026

This repository hosts the browser edition of **Nola Drift Ring Ritual** (`ring-ritual/app/`) and its page
(`ring-ritual.html`). Ring Ritual has its own repository:
[SammiBabe666/nola-drift-ring-ritual](https://github.com/SammiBabe666/nola-drift-ring-ritual).

## The audit
Ring Ritual was audited for Teenage Engineering code. Versions 1.0.0 to 1.2.0 had no Teenage Engineering files,
libraries, fonts or images, but parts of their loop rules, loop-file writer and wording followed the code and text
of Teenage Engineering's own loop set tool too closely. Those parts were rewritten from scratch in **1.2.1**.
Loop files come out byte-for-byte the same as before, so nothing already made needs redoing.

Full details: [COMPLIANCE.md in the Ring Ritual repository](https://github.com/SammiBabe666/nola-drift-ring-ritual/blob/main/COMPLIANCE.md).

## What changed here
- `ring-ritual/app/` now holds the **1.2.1** browser edition (the clean rewrite).
- `ring-ritual.html` notes the rewrite, the 5-second minimum and the new file names (`…_4bar-loop.wav`).

## Scope
This audit covered Ring Ritual only. The FX packs, samples and other tools in this hub were not part of it.

*Unofficial fan project. Not affiliated with, sponsored by, or endorsed by Teenage Engineering.*
