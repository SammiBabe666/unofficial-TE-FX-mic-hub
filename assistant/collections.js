/* FX-MIC INSTALLATION ASSISTANT · collection data
 *
 * One entry per collection on the hub. The assistant, the compatibility checker and the
 * "install / check" buttons on the collection cards all read from this list, so adding a
 * collection means adding one entry here (and its card in index.html, with the same id).
 *
 * Every value below was read from the published zips and config.json files of each
 * collection. Nothing here is a hardware rule: those live in assistant-core.js and come
 * from teenage engineering's EP-2350 guide.
 *
 *   id            matches the collection card's <article class="coll" id="…"> on the hub
 *   name          display name
 *   tagline       the card's one-liner
 *   page          the collection's page on the hub
 *   repository    GitHub repo
 *   download      the whole-collection zip (same link as the card's download button)
 *   layout        how the whole-collection zip is laid out (see LAYOUTS in assistant.js):
 *                   'flat'        each pack folder holds config.json + 1.wav–4.wav
 *                   'disk-folder' each pack has an fx-mic-disk/ folder holding the five files
 *                   'samples-sub' each pack folder holds config.json, the wavs sit in samples/
 *   packs         one entry per pack (only one pack fits on the mic at a time)
 *     id          short id, used in links: ?assist=<collection>&pack=<id>#assistant
 *     name        display name
 *     configName  the "name" inside the pack's config.json, used to recognise it
 *     presets     the four orange-button effects, in order
 *     playmodes   how 1.wav–4.wav play (oneshot / hold / startstop), in order
 *     download    the single-pack zip if the hub links one, otherwise omit it
 *   notes         short, collection-specific install notes (optional)
 *   byo           samples aren't included: { builder: url } where people make 1.wav–4.wav from
 *                 their own device (optional). the hub then links the builder, not the bare zip.
 */
(function (root) {
  'use strict';
  const C = [
    {
      id: 'nola', name: 'Nola Drift fx collection', tagline: 'your voice, possessed.',
      page: 'nola-drift.html', repository: 'https://github.com/SammiBabe666/ep-2350-fx-pack-by-Nola-Drift',
      download: 'https://sammibabe666.github.io/ep-2350-fx-pack-by-Nola-Drift/NOLA_DRIFT_FX_COLLECTION.zip',
      layout: 'samples-sub',
      packs: [
        { id: 'hollow-saint', name: 'the hollow saint', configName: 'NOLA DRIFT - THE HOLLOW SAINT', presets: ['CATHEDRAL MOUTH', 'THE CHOIR BELOW', 'CONFESSIONAL', 'SAINT IN RUINS'], playmodes: ['oneshot', 'hold', 'oneshot', 'startstop'] },
        { id: 'dead-frequency', name: 'dead frequency', configName: 'NOLA DRIFT - DEAD FREQUENCY', presets: ['POSSESSED RECEIVER', 'BROKEN TRANSMISSION', 'DIGITAL EXORCISM', 'THE SIGNAL DIES'], playmodes: ['oneshot', 'oneshot', 'hold', 'startstop'] },
        { id: 'dreams-beneath', name: 'dreams beneath the skin', configName: 'NOLA DRIFT - DREAMS BENEATH THE SKIN', presets: ['VELVET GHOST', 'OTHER SELF', 'SLEEPWALKING', 'MOONWATER'], playmodes: ['oneshot', 'hold', 'hold', 'startstop'] },
        { id: 'black-altar', name: 'the black altar', configName: 'NOLA DRIFT - THE BLACK ALTAR', presets: ['IRON TONGUE', 'RITUAL STUTTER', 'FLESH MACHINE', 'FINAL INVOCATION'], playmodes: ['oneshot', 'oneshot', 'oneshot', 'startstop'] }
      ],
      notes: ['in this collection the four wavs sit in each pack\'s <b>samples</b> folder, next to its config.json. copy config.json from the pack folder and 1.wav–4.wav from its samples folder.']
    },
    {
      id: 'witch', name: 'witch house fx', tagline: 'drag your voice down below.',
      page: 'witch-house.html', repository: 'https://github.com/SammiBabe666/WitchHouseFXforep2350',
      download: 'https://sammibabe666.github.io/WitchHouseFXforep2350/WITCH_HOUSE_FX.zip',
      layout: 'flat',
      packs: [
        { id: 'vol-1', name: 'vol. i · witch house', configName: 'witch house', presets: ['dragged demon', 'cavernous ghost', 'haunted radio', 'spectral choir'], playmodes: ['oneshot', 'oneshot', 'hold', 'oneshot'] },
        { id: 'vol-2', name: 'vol. ii · the static oracle', configName: 'nola drift - witch house fx vol. ii', presets: ['black sacrament', 'cathedral collapse', 'flesh transmission', 'the hollow twin'], playmodes: ['startstop', 'oneshot', 'oneshot', 'oneshot'] }
      ]
    },
    {
      id: 'medieval', name: 'medieval fx collection', tagline: 'an ancient cathedral in your hand.',
      page: 'medieval.html', repository: 'https://github.com/SammiBabe666/Ep2350-Medieval-FX-packs-',
      download: 'https://sammibabe666.github.io/Ep2350-Medieval-FX-packs-/MEDIEVAL_FX_COLLECTION.zip',
      layout: 'flat',
      packs: [
        { id: 'bell-tower', name: 'i · the bell tower', configName: 'THE BELL TOWER', presets: ['CATHEDRAL OF ASH', 'THE IRON BELL', 'THE CHOIR BENEATH', 'THE TORTURE CHAMBER'], playmodes: ['oneshot', 'startstop', 'startstop', 'oneshot'], download: 'https://sammibabe666.github.io/Ep2350-Medieval-FX-packs-/downloads/THE_BELL_TOWER.zip' },
        { id: 'void-chapel', name: 'ii · the void chapel', configName: 'THE VOID CHAPEL', presets: ['THE STATIC ORACLE', 'THE DROWNED SIGNAL', 'WITCH BLOOD', 'THE GREAT BELOW'], playmodes: ['startstop', 'hold', 'oneshot', 'oneshot'], download: 'https://sammibabe666.github.io/Ep2350-Medieval-FX-packs-/downloads/THE_VOID_CHAPEL.zip' }
      ],
      byo: { builder: 'https://sammibabe666.github.io/Ep2350-Medieval-FX-packs-/#builder' },
      notes: ['the ep–1320 sounds aren\'t included: <a href="https://sammibabe666.github.io/Ep2350-Medieval-FX-packs-/#builder">build 1.wav–4.wav from your own ep–1320</a> (it gives you the pack as a zip, ready to drop in here). no ep–1320? copy just the pack\'s effects-only/config.json.']
    },
    {
      id: 'lofi', name: 'ep–2350 lo‑fi collection', tagline: 'warm tape, broken bits.',
      page: 'lofi.html', repository: 'https://github.com/SammiBabe666/ep2350-lofi-FX-set-by-Nola-Drift',
      download: 'lofi/EP2350_LOFI_FX_COLLECTION.zip?v=35ff15ee',
      layout: 'flat',
      packs: [
        { id: 'tape-culture', name: 'tape culture', configName: 'TAPE CULTURE', presets: ['TAPE MACHINE', 'WOW & FLUTTER', 'DUSTY SAMPLER', 'SLAPBACK MEMORY'], playmodes: ['startstop', 'oneshot', 'startstop', 'oneshot'], download: 'lofi/TAPE_CULTURE.zip?v=e58a2f49' },
        { id: 'digital-decay', name: 'digital decay', configName: 'DIGITAL DECAY', presets: ['BIT CRUSHER', 'GLITCH REPEAT', 'BROKEN STEREO', 'DIGITAL HAZE'], playmodes: ['oneshot', 'oneshot', 'oneshot', 'oneshot'], download: 'lofi/DIGITAL_DECAY.zip?v=ae353309' }
      ]
    },
    {
      id: 'industrial', name: 'industrial nightmare', tagline: 'mechanical horror. beautiful destruction.',
      page: 'industrial.html', repository: 'https://github.com/SammiBabe666/PROJECT-EP-2350-INDUSTRIAL-NIGHTMARE',
      download: 'industrial/INDUSTRIAL_NIGHTMARE_COLLECTION.zip?v=993f8650',
      layout: 'disk-folder',
      packs: [
        { id: 'factory', name: 'factory of the damned', configName: 'NOLA DRIFT - FACTORY OF THE DAMNED', presets: ['FACTORY FLOOR', 'HYDRAULIC VOICE', 'RUST CATHEDRAL', 'BROKEN MACHINERY'], playmodes: ['oneshot', 'oneshot', 'startstop', 'hold'], download: 'industrial/FACTORY_OF_THE_DAMNED.zip?v=198810c1' },
        { id: 'warfare', name: 'industrial warfare', configName: 'NOLA DRIFT - INDUSTRIAL WARFARE', presets: ['PRESSURE SYSTEM', 'STEEL PULSE', 'EMERGENCY TRANSMISSION', 'COLLAPSE PROTOCOL'], playmodes: ['oneshot', 'oneshot', 'hold', 'startstop'], download: 'industrial/INDUSTRIAL_WARFARE.zip?v=87694767' }
      ],
      notes: ['the whole-collection zip also has a <b>Testing</b> folder per pack with a config that uses the mic\'s built-in sounds. it\'s for testing, not the one to install.']
    },
    {
      id: 'dream-eater', name: 'dream eater', tagline: 'beautiful dreams. unsettling realities.',
      page: 'dream-eater.html', repository: 'https://github.com/SammiBabe666/PROJECT-EP-2350-DREAM-EATER',
      download: 'dream-eater/DREAM_EATER_COLLECTION.zip?v=b6bd2dc8',
      layout: 'disk-folder',
      packs: [
        { id: 'lucid-dreams', name: 'lucid dreams', configName: 'LUCID DREAMS', presets: ['PILLOW TALK', 'LUCID ECHO', 'WEIGHTLESS', 'SLEEP PARALYSIS'], playmodes: ['startstop', 'oneshot', 'oneshot', 'hold'], download: 'dream-eater/LUCID_DREAMS.zip?v=d384e0fa' },
        { id: 'dream-is-watching', name: 'the dream is watching', configName: 'THE DREAM IS WATCHING', presets: ['MEMORY BLOOM', 'MIRROR VOICE', 'MELTING HOURS', 'WAKELESS'], playmodes: ['startstop', 'startstop', 'oneshot', 'hold'], download: 'dream-eater/THE_DREAM_IS_WATCHING.zip?v=1f8c3bcd' }
      ]
    },
    {
      id: 'house-music', name: 'house music', tagline: 'two approaches to the dance floor.',
      page: 'house-music.html', repository: 'https://github.com/SammiBabe666/EP2350-HOUSE-MUSIC-FX-COLLECTION',
      download: 'house-music/HOUSE_MUSIC_COLLECTION.zip?v=cfa09dea',
      layout: 'disk-folder',
      packs: [
        { id: 'house-of-motion', name: 'house of motion', configName: 'HOUSE OF MOTION', presets: ['CLUB PUMP', 'DISCO FEVER', 'VOCAL CHOPPER', 'HANDS UP'], playmodes: ['startstop', 'oneshot', 'hold', 'oneshot'], download: 'house-music/HOUSE_OF_MOTION.zip?v=facb348e' },
        { id: 'afterhours', name: 'afterhours transmission', configName: 'AFTERHOURS TRANSMISSION', presets: ['SUB PRESSURE', 'ACID CIRCUIT', 'MIDNIGHT DUB', 'BLACKOUT'], playmodes: ['startstop', 'oneshot', 'oneshot', 'hold'], download: 'house-music/AFTERHOURS_TRANSMISSION.zip?v=701fd140' }
      ],
      notes: ['the house pumps and chops are set for about 124 bpm and run freely: the fx‑mic has no tempo sync.']
    },
    {
      id: 'dj-booth', name: 'dj booth fx', tagline: 'control the room. shape the moment.',
      page: 'dj-booth.html', repository: 'https://github.com/SammiBabe666/EP2350-DJ-booth-FX-pack',
      download: 'https://github.com/SammiBabe666/EP2350-DJ-booth-FX-pack/raw/main/releases/EP2350-DJ-Booth-Complete-Collection.zip',
      layout: 'flat',
      packs: [
        { id: 'club-tools', name: 'club tools', configName: 'CLUB TOOLS', presets: ['FILTER DROP', 'HIGH CUT', 'ECHO THROW', 'BRAKE DOWN'], playmodes: ['startstop', 'oneshot', 'oneshot', 'startstop'], download: 'https://github.com/SammiBabe666/EP2350-DJ-booth-FX-pack/raw/main/releases/EP2350-DJ-Booth-Club-Tools.zip' },
        { id: 'late-transmission', name: 'late transmission', configName: 'LATE TRANSMISSION', presets: ['CROSSFEED ECHO', 'DUB FILTER', 'DIRTY CHANNEL', 'SPRING EXIT'], playmodes: ['oneshot', 'startstop', 'oneshot', 'oneshot'], download: 'https://github.com/SammiBabe666/EP2350-DJ-booth-FX-pack/raw/main/releases/EP2350-DJ-Booth-Late-Transmission.zip' }
      ]
    },
    {
      id: 'hip-hop', name: 'hip-hop & beat culture', tagline: 'the mic is an instrument.',
      page: 'hip-hop.html', repository: 'https://github.com/SammiBabe666/PROJECT-EP-2350-HIP-HOP-BEAT-CULTURE',
      download: 'https://github.com/SammiBabe666/PROJECT-EP-2350-HIP-HOP-BEAT-CULTURE/raw/main/releases/EP2350-HipHop-Beat-Culture-Complete.zip',
      layout: 'disk-folder',
      packs: [
        { id: 'boom-bap-laboratory', name: 'boom bap laboratory', configName: 'BOOM BAP LABORATORY', presets: ['VINYL SOUL', 'TAPE DECK', 'TELEPHONE SOUL', 'CRATE DIGGER'], playmodes: ['startstop', 'startstop', 'oneshot', 'oneshot'], download: 'https://github.com/SammiBabe666/PROJECT-EP-2350-HIP-HOP-BEAT-CULTURE/raw/main/releases/EP2350-HipHop-Boom-Bap-Laboratory.zip' },
        { id: 'trap-signal', name: 'trap signal', configName: 'TRAP SIGNAL', presets: ['NIGHT RIDER', '808 PRESSURE', 'GLITCH TALK', 'AFTER HOURS'], playmodes: ['startstop', 'oneshot', 'startstop', 'oneshot'], download: 'https://github.com/SammiBabe666/PROJECT-EP-2350-HIP-HOP-BEAT-CULTURE/raw/main/releases/EP2350-HipHop-Trap-Signal.zip' }
      ],
      notes: ['in a single-pack zip the five files sit in the pack folder next to its readme. leave the readme off the mic.', 'slot 0 is the mic\'s own clean position: fx 1–4 are the custom effects.', 'boom bap laboratory is set for 90 bpm and trap signal for 140 bpm, free-running: the fx-mic has no tempo sync.']
    },
    {
      id: 'techno', name: 'techno collection', tagline: 'two worlds of electronic movement. one microphone.',
      page: 'techno.html', repository: 'https://github.com/SammiBabe666/ep2350-techno-pack-',
      download: 'https://github.com/SammiBabe666/ep2350-techno-pack-/raw/main/releases/EP2350-Techno-Collection-Complete.zip',
      layout: 'disk-folder',
      packs: [
        { id: 'concrete-pulse', name: 'concrete pulse', configName: 'CONCRETE PULSE', presets: ['CLEAN SIGNAL', 'PRESSURE DROP', 'STEEL ROTOR', 'TUNNEL FEEDBACK'], playmodes: ['startstop', 'startstop', 'startstop', 'oneshot'], download: 'https://github.com/SammiBabe666/ep2350-techno-pack-/raw/main/releases/EP2350-Techno-Concrete-Pulse.zip' },
        { id: 'neon-euphoria', name: 'neon euphoria', configName: 'NEON EUPHORIA', presets: ['CLEAN SIGNAL', 'STARLIGHT LIFT', 'HANDS UP', 'CANDY RAVE'], playmodes: ['startstop', 'oneshot', 'startstop', 'oneshot'], download: 'https://github.com/SammiBabe666/ep2350-techno-pack-/raw/main/releases/EP2350-Techno-Neon-Euphoria.zip' }
      ],
      notes: ['in a single-pack zip the five files sit in the pack folder next to its readme. leave the readme off the mic.', 'position 0 (the first preset after the mic\'s own no-effect position) is clean signal: no effect, samples still play. positions 1–3 are the effects.', 'concrete pulse is set for 130 bpm and neon euphoria for 140 bpm, free-running: the fx-mic has no tempo sync.']
    },
    {
      id: 'dnb', name: 'drum & bass / jungle', tagline: 'two sides of underground breakbeat culture.',
      page: 'drum-bass-jungle.html', repository: 'https://github.com/SammiBabe666/Drum-Bass-Jungle-for-Ep2350',
      download: 'https://github.com/SammiBabe666/Drum-Bass-Jungle-for-Ep2350/raw/main/Downloads/Drum-Bass-Jungle-Complete.zip',
      layout: 'flat',
      packs: [
        { id: 'bassline-warfare', name: 'bassline warfare', configName: 'BASSLINE WARFARE', presets: ['SUB PRESSURE', 'REESE MUTATION', 'BREAKNECK', 'SIGNAL OVERLOAD'], playmodes: ['oneshot', 'oneshot', 'oneshot', 'startstop'], download: 'https://github.com/SammiBabe666/Drum-Bass-Jungle-for-Ep2350/raw/main/Downloads/Bassline-Warfare.zip' },
        { id: 'concrete-rainforest', name: 'concrete rainforest', configName: 'CONCRETE RAINFOREST', presets: ['DUSTY BREAKS', 'PIRATE FREQUENCY', 'DUB CANOPY', 'JUNGLE CHOPPER'], playmodes: ['startstop', 'oneshot', 'oneshot', 'oneshot'], download: 'https://github.com/SammiBabe666/Drum-Bass-Jungle-for-Ep2350/raw/main/Downloads/Concrete-Rainforest.zip' },
        { id: 'jungle-fx-arsenal', name: 'jungle fx arsenal', configName: 'JUNGLE FX ARSENAL', presets: ['SOUND SYSTEM', 'DUB SIREN', 'REWIND', 'DROP ZONE'], playmodes: ['oneshot', 'oneshot', 'oneshot', 'oneshot'], download: 'https://github.com/SammiBabe666/Drum-Bass-Jungle-for-Ep2350/raw/main/Downloads/Jungle-FX-Arsenal.zip' }
      ],
      notes: ['each pack folder holds config.json and 1.wav–4.wav next to its readme and an fx folder. copy only the five files; leave the readme and fx folder off the mic.', 'jungle fx arsenal: the five files are in its install-ready folder. it puts the four performance hits on the white button with four sound-system effects of its own.', 'positions 1–4 are the custom effects, after the mic\'s own no-effect position.', 'bassline warfare is aimed at 170–176 bpm and concrete rainforest at 160–170 bpm, free-running: the fx-mic has no tempo sync.']
    },
    {
      id: 'lands-between', name: 'the lands between', tagline: 'an elden ring inspired fx collection.',
      page: 'lands-between.html', repository: 'https://github.com/SammiBabe666/unofficial-TE-FX-mic-hub/tree/main/lands-between',
      download: 'lands-between/THE_LANDS_BETWEEN.zip?v=3a698d10',
      layout: 'flat',
      packs: [
        { id: 'the-lands-between', name: 'the lands between', configName: 'THE LANDS BETWEEN', presets: ['TARNISHED VOICE', 'GRACE ECHO', 'SPIRIT VESSEL', 'THE LANDS BETWEEN'], playmodes: [], download: 'lands-between/THE_LANDS_BETWEEN.zip?v=3a698d10' }
      ],
      notes: ['effects only: no samples are included, for legal reasons. voice only: the config has no samples block and no SAMPLE effect, so the grey button is silent in all four presets. your voice always works.', 'copy only config.json to the root of the drive. leave the readme, licence and fx folder off the mic. any 1.wav–4.wav already there stay, but these presets don\'t play them.', 'unofficial fan project, not endorsed by fromsoftware, bandai namco or teenage engineering.']
    },
    {
      id: 'bloodborne', name: 'bloodborne: the old blood', tagline: 'the night is long. the hunt is eternal.',
      page: 'bloodborne.html', repository: 'https://github.com/SammiBabe666/unofficial-TE-FX-mic-hub/tree/main/bloodborne',
      download: 'bloodborne/BLOODBORNE_THE_OLD_BLOOD.zip?v=fbc49008',
      layout: 'flat',
      packs: [
        { id: 'the-old-blood', name: 'the old blood', configName: 'BLOODBORNE - THE OLD BLOOD', presets: ['YHARNAMS LAST BREATH', 'CHOIR OF THE HEALING CHURCH', 'EYES BEYOND THE VEIL', 'THE RED MOON DESCENDS'], playmodes: [], download: 'bloodborne/BLOODBORNE_THE_OLD_BLOOD.zip?v=fbc49008' }
      ],
      notes: ['effects only: no samples are included, for legal reasons. voice only: no sample files needed. the config has no samples block and no SAMPLE effect, so the grey button is silent in all four presets. your voice always works.', 'copy only config.json to the root of the drive. leave the readme, licence and fx folder off the mic. any 1.wav–4.wav already there stay, but these presets don\'t play them.', 'fixed settings: no handle, shake or lfo modulation, no delay or echo.', 'unofficial fan-made collection inspired by the atmosphere of bloodborne. not affiliated with or endorsed by fromsoftware or sony interactive entertainment.']
    }
  ];
  root.ND_COLLECTIONS = C;
  if (typeof module === 'object' && module.exports) module.exports = C;
})(typeof self !== 'undefined' ? self : this);
