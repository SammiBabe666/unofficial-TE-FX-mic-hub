# Compliance note: self-audit, 14 December 2026

This repository was part of a self-audit of every Nola Drift repository on GitHub for intellectual property, licensing, trademark and security issues. The full report is [NOLA_DRIFT_GITHUB_COMPLIANCE_AUDIT.md](https://github.com/SammiBabe666/NolaDrift.com/blob/main/NOLA_DRIFT_GITHUB_COMPLIANCE_AUDIT.md).

## What was checked

- Source code, docs and assets compared against what Teenage Engineering publishes (code, manuals, artwork, logos, product photos, firmware).
- Licence files, copyright notices and attribution for everything that came from someone else.
- Fonts, images, audio and samples: where each came from and whether it may be shared.
- Trademark use: product names only to say what something works with; no implied endorsement.
- Credentials: the working tree and the full Git history were scanned for keys and tokens.

## Findings

| Class | Finding |
| --- | --- |
| HIGH → RESOLVED | ND FX Maker's sound library, the Medieval page and the home page played and served the eight EP-1320 factory sounds from the Medieval collection. |
| MEDIUM → RESOLVED | The home-page mic photo (media/fx_mic_photo.webp) had no recorded source. |
| CLEAR | Every other collection's sounds are synthesized or Nola Drift's own recordings (see each collection's repository). The Vocal Character Library's sounds are generated in code. |
| LOW | The Lands Between and Bloodborne: The Old Blood are fan collections named after video games. They ship no game audio or art (voice only, no samples) and state they are not endorsed by the game publishers. Keep it that way. |
| CLEAR | Fonts in the-low-way/fonts (Grenze Gotisch, IM Fell) are SIL Open Font License, with their licence files included. |
| CLEAR | EP-2350 configs, validators and the installation assistant follow Teenage Engineering's public EP-2350 guide. Config files and other files written in a format a Teenage Engineering device reads were treated as interoperability: using a documented or publicly known file format is not copying. |
| INFO | ring-ritual/ is the Ring Ritual browser edition. It was audited separately (see COMPLIANCE-RING-RITUAL.md) and was not touched in this audit. |

Classes: CRITICAL, HIGH, MEDIUM, LOW, CLEAR (no issue found), INFO. "→ RESOLVED" means it was fixed in this audit.

## Changes made in this audit

- Removed the eight EP-1320 sounds from ND FX Maker's library (also used by the Forge, Workshop and Share Studio). Old share links that named them still load, without them.
- Medieval page and home card: no players or downloads of those sounds; they link the bring-your-own sample builder.
- Installation assistant: collections can be marked bring-your-own (byo). For Medieval it links the builder and does not fetch a sample-less zip for USB direct install.
- Replaced media/fx_mic_photo.webp with a cutout of Nola Drift's own photo (location and device data removed).
- Backup of the previous state: branch backup/pre-compliance-audit-2026-12-14.
- Added this note (COMPLIANCE_AUDIT.md) and a pointer to it in the README.

## Still open

- The repository has no top-level LICENSE. Each collection carries its own licence, but the hub's own pages and tools have none stated. Owner decision.

## Limits

This is a self-audit, not legal advice. It confirms only what was checked above. Anything marked for review should go to someone qualified if it matters commercially. Hardware behaviour was not tested.

*Independent community-developed project. Not affiliated with, endorsed by, sponsored by, or officially connected to Teenage Engineering AB. Teenage Engineering and its product names are trademarks of their respective owners. Product names are referenced solely to identify compatibility and intended use.*
