/* VOCAL CHARACTER LIBRARY · families
 * A family is a group of characters with a shared world. Add one here (and a data file with its
 * characters, listed in characters.html and tests/characters.test.js) and the library, the filters,
 * the downloads and download-all pick it up. Nothing else needs to change.
 *   id          short id, used in links and file names
 *   name        display name
 *   theme       one line: what binds the family
 *   description a short paragraph for the family header
 *   accent      the family's colour on the page (hsl hue)
 */
(function (root) {
  'use strict';
  const V = (typeof module === 'object' && module.exports) ? require('../library-core.js') : root.NDVoice;
  V.addFamily({
    id: 'ethereal', name: 'The Ethereal Collection', short: 'ethereal', accent: 262,
    theme: 'Dreamlike, supernatural, delicate and spacious.',
    description: 'Voices that float a little above the body. Air, distance, soft halos and long rooms: built for the moment a song opens up, and for words that should feel overheard rather than announced.'
  });
  V.addFamily({
    id: 'synthetic', name: 'The Synthetic Collection', short: 'synthetic', accent: 196,
    theme: 'Mechanized, robotic, artificial and electronically transformed.',
    description: 'Your voice rebuilt from metal and current. Ring modulation, frequency shifting and drive turn breath into machinery, from a calm android to a factory in meltdown.'
  });
  V.addFamily({
    id: 'occult', name: 'The Occult Collection', short: 'occult', accent: 300,
    theme: 'Ritualistic, mysterious, haunting and supernatural.',
    description: 'Voices for the circle and the crypt. Low harmony shadows, resonant chambers and rooms that never quite end. Made for chant, invocation, and the quiet before something answers.'
  });
  V.addFamily({
    id: 'underground', name: 'The Underground Collection', short: 'underground', accent: 318,
    theme: 'Electronic music, club performance and energetic vocals.',
    description: 'Characters that live under strobes. Punchy, rhythmic and loud enough to cut through a system: hooks, hype, divas and MCs, each with a free-running pulse you ride by ear.'
  });
  V.addFamily({
    id: 'transmission', name: 'The Transmission Collection', short: 'transmission', accent: 230,
    theme: 'Analog transmissions, radio, telephone and degraded recordings.',
    description: 'A voice that has travelled before it reaches you: down a phone line, across shortwave, onto wax, or into the static between stations. Band-limited, warm, fragile and strange.'
  });
})(typeof self !== 'undefined' ? self : this);
