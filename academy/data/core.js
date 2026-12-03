/* FX-Mic Performance Academy — core data.
   Everything the Academy shows comes from window.ACADEMY. Lesson files in this
   folder push into ACADEMY.lessons, so a new lesson is a new object (or a new file
   listed in academy.html) and nothing else needs to change.

   Text conventions inside lesson strings:
     `code`         monospace
     **bold**       bold
     {{lesson-id}}  link to another lesson (title filled in automatically)
     {{tool:forge}} button to a hub tool (see ACADEMY.tools)
   A string can be tagged with one of the four accuracy labels by wrapping it:
     N('...')  native EP-2350 functionality (from the official guide)
     E('...')  external equipment recommendation
     X('...')  creative technique that needs additional processing / gear
     S('...')  browser-based simulation (hub tools that only approximate the mic)
*/
(function () {
  const tag = (t) => (s) => ({ tag: t, t: s });
  const A = (window.ACADEMY = window.ACADEMY || { lessons: [] });
  A.lessons = A.lessons || [];
  A.N = tag('native'); A.E = tag('external'); A.X = tag('extra'); A.S = tag('sim');
  A.add = (...ls) => A.lessons.push(...ls);

  A.source = {
    guide: 'https://teenage.engineering/guides/ep-2350',
    downloads: 'https://teenage.engineering/downloads/ep-2350',
    checked: '2 Dec 2026',
    firmware: '1.1.2'
  };

  A.labels = {
    native: { name: 'native', long: 'native EP-2350 function', desc: 'Documented in the official Teenage Engineering EP-2350 guide.' },
    external: { name: 'external gear', long: 'external equipment recommendation', desc: 'A setup suggestion that uses other equipment. Check the manual of that equipment too.' },
    extra: { name: 'extra processing', long: 'needs additional processing', desc: 'A creative technique the mic cannot do on its own. It needs other gear, software or a second pass.' },
    sim: { name: 'browser sim', long: 'browser-based simulation', desc: 'Runs in your browser to help you plan. It approximates the mic, it is not the mic’s own sound.' }
  };

  A.tools = {
    fxmaker: { name: 'ND FX Maker', href: 'build.html', verb: 'MIX A PACK', does: 'mix effects and sounds from every hub collection into one installable pack' },
    forge: { name: 'ND Custom FX Forge', href: 'forge.html', verb: 'OPEN FX FORGE', does: 'design your own effect chains, handle, shake and LFO, and export a config.json' },
    sampleforge: { name: 'Sample Forge', href: 'sample-forge.html', verb: 'OPEN SAMPLE FORGE', does: 'turn four of your own sounds into mic-ready 1.wav–4.wav inside the ~1 MB limit' },
    assistant: { name: 'Installation Assistant', href: './#assistant', verb: 'OPEN INSTALLATION ASSISTANT', does: 'check a pack’s files, remind you to back up and walk you through the install' },
    checker: { name: 'Compatibility Checker', href: './#assistant', verb: 'CHECK YOUR FILES', does: 'the compatibility report inside the installation assistant: file names, JSON and WAV checks in your browser' }
  };

  A.categories = [
    { id: 'start', num: '01', title: 'Getting Started', glyph: '◉', blurb: 'A four-lesson path from unboxing to your first recorded performance. No theory needed.' },
    { id: 'fund', num: '02', title: 'FX-Mic Fundamentals', glyph: '⌬', blurb: 'Every documented capability, explained twice: once simply, once in full technical detail.' },
    { id: 'vocal', num: '03', title: 'Vocal Performance', glyph: '◖', blurb: 'Speaking, singing, rapping, beatboxing and texture: how to shape a voice with the mic.' },
    { id: 'inst', num: '04', title: 'Instrument Performance', glyph: '♯', blurb: 'Synths, drums, guitars, acoustic sound and field recordings, with honest notes on how the mic hears them.' },
    { id: 'live', num: '05', title: 'Live Performance', glyph: '▲', blurb: 'Preparing, transitioning, levels and five full stage scenarios with signal diagrams.' },
    { id: 'genre', num: '06', title: 'Genre Techniques', glyph: '≋', blurb: 'Techniques shown through genres. Every one of them works anywhere.' },
    { id: 'studio', num: '07', title: 'Studio and Recording', glyph: '●', blurb: 'Mixers, interfaces, DAWs, DAWless rigs, gain staging and keeping your takes organised.' },
    { id: 'adv', num: '08', title: 'Advanced Techniques', glyph: '✦', blurb: 'Parallel buses, meta-modulation, inverted controls and designing a four-slot set.' },
    { id: 'ex', num: '09', title: 'Creative Exercises', glyph: '◷', blurb: 'Practice, not reading. Timed exercises with something specific to listen for.' },
    { id: 'help', num: '10', title: 'Troubleshooting and Best Practices', glyph: '⚑', blurb: 'When it won’t start, won’t load, howls or clips, and the habits that prevent it.' },
    { id: 'dnb', num: '11', title: 'Drum & Bass and Jungle', glyph: '▲', blurb: 'MC performance at 170 BPM: pressure, stutters, Jungle Chopper, pirate radio, dub transitions and call and response.' }
  ];

  /* Filter chips on the search page. Each maps to a test on a lesson. */
  A.filters = [
    { id: 'vocals', label: 'vocals', test: (l) => l.perf.includes('vocals') },
    { id: 'instruments', label: 'instruments', test: (l) => l.perf.includes('instruments') },
    { id: 'live', label: 'live', test: (l) => l.perf.includes('live') },
    { id: 'studio', label: 'studio', test: (l) => l.perf.includes('studio') },
    { id: 'beginner', label: 'beginner', test: (l) => l.difficulty === 'beginner' },
    { id: 'intermediate', label: 'intermediate', test: (l) => l.difficulty === 'intermediate' },
    { id: 'advanced', label: 'advanced', test: (l) => l.difficulty === 'advanced' },
    { id: 'exercise', label: 'exercises', test: (l) => l.type === 'exercise' }
  ];

  A.effectCats = ['reverb', 'delay', 'distortion', 'filter', 'eq', 'pitch', 'ring/ssb', 'samples', 'modulation'];

  /* Words people type that should find lessons by another name. */
  A.synonyms = {
    echo: ['delay'], delay: ['echo'], reverb: ['space', 'room', 'spring'], space: ['reverb'],
    distortion: ['dist', 'grit', 'saturation', 'drive', 'crunch', 'overdrive'], grit: ['distortion'], saturation: ['distortion'],
    filter: ['lowpass', 'highpass', 'cutoff', 'sweep'], sweep: ['filter'], eq: ['equaliser', 'equalizer'], equalizer: ['equaliser'],
    pitch: ['harmony', 'octave', 'shift'], octave: ['harmony', 'pitch'], robot: ['ring', 'ssb', 'metallic'], metallic: ['ring'],
    vocal: ['vocals', 'voice', 'singing'], vocals: ['vocal', 'voice'], voice: ['vocal'], singing: ['vocal', 'sing'], rap: ['rapping', 'hip-hop'], rave: ['techno', 'eurodance', 'dance'], eurodance: ['rave', 'dance', 'trance'], trance: ['eurodance', 'rave'], warehouse: ['techno'],
    beatbox: ['vocal percussion'], guitar: ['amp'], synth: ['synthesizer', 'synthesiser', 'keys'], synthesizer: ['synth'],
    sample: ['samples', 'playback', 'wav'], samples: ['sample'], loop: ['startstop', 'samples'],
    install: ['installation', 'config.json', 'load'], backup: ['back up', 'copy'], broken: ['troubleshooting', 'not working'],
    lofi: ['lo-fi'], 'lo-fi': ['lofi', 'tape', 'crush'], radio: ['telephone', 'phone', 'bandpass'],
    clipping: ['gain', 'levels', 'distortion'], levels: ['gain staging', 'volume'], gain: ['levels'], loud: ['levels', 'volume'],
    feedback: ['howl', 'squeal'], record: ['recording', 'daw'], daw: ['recording', 'interface'], dj: ['transitions'],
    shake: ['shaking'], handle: ['lever'], lfo: ['modulation', 'wobble'], wobble: ['lfo', 'vibrato'], vibrato: ['lfo', 'harmony'],
    house: ['disco'], techno: ['industrial'], dnb: ['drum & bass', 'jungle'], 'd&b': ['drum & bass'], jungle: ['drum & bass', 'breakbeat'], breakbeat: ['jungle', 'drum & bass'], mc: ['rap', 'hosting'], chop: ['stutter', 'gate'], stutter: ['gate', 'chop'], gate: ['stutter'], metal: ['rock'], ambient: ['drone'], witch: ['witch house'], folk: ['acoustic']
  };

  /* Connection diagrams. kinds: node native|external|computer|adapter, link cable|usb|air */
  A.diagrams = {
    mixer: {
      title: 'FX-Mic to a mixer',
      nodes: [
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'stereo line out', kind: 'native' },
        { id: 'cab', label: '3.5 mm stereo cable', sub: 'to 2× 6.35 mm or 3.5 mm', kind: 'adapter' },
        { id: 'mix', label: 'mixer', sub: 'stereo LINE input · gain low', kind: 'external' },
        { id: 'out', label: 'speakers / headphones', sub: 'from the mixer', kind: 'external' }
      ],
      links: [['mic', 'cab', 'cable'], ['cab', 'mix', 'cable', 'line level'], ['mix', 'out', 'cable']],
      notes: ['The mic’s output is line level (up to 2 Vrms). Use a line input, or a mic channel with the gain right down. Phantom power off.']
    },
    interface: {
      title: 'FX-Mic to an audio interface',
      nodes: [
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'stereo line out', kind: 'native' },
        { id: 'cab', label: '3.5 mm TRS → 2× 6.35 mm TS', sub: 'insert/Y cable', kind: 'adapter' },
        { id: 'ai', label: 'audio interface', sub: 'inputs 1+2 · LINE · 48 V off · Hi-Z off', kind: 'external' },
        { id: 'pc', label: 'computer + DAW', sub: 'stereo track, inputs 1–2', kind: 'computer' }
      ],
      links: [['mic', 'cab', 'cable'], ['cab', 'ai', 'cable', 'L + R'], ['ai', 'pc', 'usb']],
      notes: ['Monitor through the interface’s headphone output, never straight from the mic.']
    },
    synth: {
      title: 'FX-Mic alongside a synthesizer',
      nodes: [
        { id: 'syn', label: 'synthesizer', sub: 'line out', kind: 'external' },
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'your voice + samples', kind: 'native' },
        { id: 'mix', label: 'mixer', sub: 'synth on one channel, mic on another', kind: 'external' },
        { id: 'out', label: 'PA / recorder', sub: '', kind: 'external' }
      ],
      links: [['syn', 'mix', 'cable', 'line'], ['mic', 'mix', 'cable', 'line'], ['mix', 'out', 'cable']],
      notes: ['The synth does not pass through the mic: the official guide lists no audio input. To put the synth through the mic’s effects, play it through a speaker and point the mic at the speaker (an acoustic path, with feedback risk).']
    },
    drum: {
      title: 'FX-Mic with a drum machine or K.O. II',
      nodes: [
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'stereo line out', kind: 'native' },
        { id: 'ko', label: 'K.O. II or drum machine/mixer', sub: 'audio input', kind: 'external' },
        { id: 'out', label: 'speakers / headphones', sub: 'from the K.O. II or mixer', kind: 'external' }
      ],
      links: [['mic', 'ko', 'cable', '3.5 mm'], ['ko', 'out', 'cable']],
      notes: ['The guide says the mic is designed for the K.O. II or a mixer. If your drum machine has no audio input, add a small mixer and plug both in.']
    },
    dj: {
      title: 'FX-Mic in a DJ setup',
      nodes: [
        { id: 'decks', label: 'decks / controller', sub: 'channels 1–2', kind: 'external' },
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'stereo line out', kind: 'native' },
        { id: 'cab', label: '3.5 mm → 2× RCA', sub: 'or 3.5 mm → 6.35 mm', kind: 'adapter' },
        { id: 'djm', label: 'DJ mixer', sub: 'AUX / LINE channel', kind: 'external' },
        { id: 'pa', label: 'PA + booth monitor', sub: '', kind: 'external' }
      ],
      links: [['decks', 'djm', 'cable'], ['mic', 'cab', 'cable'], ['cab', 'djm', 'cable', 'line'], ['djm', 'pa', 'cable']],
      notes: ['A DJ mixer’s MIC socket expects a much quieter signal. Prefer a spare LINE/AUX channel. If the mic channel is all you have, start with its gain at minimum.']
    },
    dawless: {
      title: 'FX-Mic in a DAWless setup',
      nodes: [
        { id: 'syn', label: 'synth', sub: '', kind: 'external' },
        { id: 'drm', label: 'drum machine', sub: '', kind: 'external' },
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: '', kind: 'native' },
        { id: 'mix', label: 'small line mixer', sub: 'one stereo channel per device', kind: 'external' },
        { id: 'rec', label: 'recorder / speakers', sub: 'stereo out', kind: 'external' }
      ],
      links: [['syn', 'mix', 'cable'], ['drm', 'mix', 'cable'], ['mic', 'mix', 'cable', '3.5 mm'], ['mix', 'rec', 'cable']],
      notes: ['Everything meets at the mixer. The mic is its own voice in the mix, not an effects send.']
    },
    band: {
      title: 'FX-Mic on a band stage',
      nodes: [
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'stereo line out', kind: 'native' },
        { id: 'cab', label: '3.5 mm → 2× 6.35 mm', sub: '', kind: 'adapter' },
        { id: 'di', label: 'stereo DI box', sub: 'or two mono DIs · pad on', kind: 'external' },
        { id: 'foh', label: 'stage box → FOH desk', sub: 'two channels, panned L/R', kind: 'external' }
      ],
      links: [['mic', 'cab', 'cable'], ['cab', 'di', 'cable'], ['di', 'foh', 'cable', 'XLR']],
      notes: ['Tell the engineer it is a line-level stereo source with no phantom power needed. If they only have one channel, check how your presets sound summed to mono at soundcheck.']
    },
    acoustic: {
      title: 'Instrument through the mic (acoustic path)',
      nodes: [
        { id: 'src', label: 'instrument / amp / speaker', sub: 'makes sound in the room', kind: 'external' },
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'built-in microphone', kind: 'native' },
        { id: 'mix', label: 'mixer or interface', sub: 'line input', kind: 'external' },
        { id: 'out', label: 'headphones / PA', sub: 'away from the mic', kind: 'external' }
      ],
      links: [['src', 'mic', 'air', 'sound in the air'], ['mic', 'mix', 'cable', 'line'], ['mix', 'out', 'cable']],
      notes: ['This is the only way to put an instrument through the mic’s effects. Keep the output speakers pointing away from the mic to avoid feedback.']
    },
    usb: {
      title: 'Loading packs over USB-C',
      nodes: [
        { id: 'pc', label: 'computer', sub: 'keeps your backups', kind: 'computer' },
        { id: 'mic', label: 'EP-2350 FX-Mic', sub: 'powered on · “fx-mic” disk', kind: 'native' }
      ],
      links: [['pc', 'mic', 'usb', 'USB-C data cable']],
      notes: ['config.json and 1.wav–4.wav go in the root of the disk. Eject to restart and load.']
    }
  };

  A.genres = ['house', 'disco', 'techno', 'industrial', 'drum & bass', 'jungle', 'hip-hop', 'trap', 'pop', 'r&b', 'rock', 'metal', 'punk', 'ambient', 'drone', 'witch house', 'experimental', 'acoustic', 'folk', 'electronic', 'eurodance', 'sound art', 'all genres'];
})();
