// Runs file preparation and tempo detection off the main thread.
import { prepare, redetect } from './prepare.js';

self.onmessage = (e) => {
  const { id, kind } = e.data;
  try {
    if (kind === 'prepare') {
      const r = prepare(e.data.input, (step) => self.postMessage({ id, progress: step }));
      self.postMessage({ id, result: r }, [r.buffer, ...r.channels.map((c) => c.buffer)].filter((b, i, a) => a.indexOf(b) === i));
    } else if (kind === 'detect') {
      self.postMessage({ id, result: { bpm: redetect(e.data.channels, e.data.sampleRate) } });
    }
  } catch (err) {
    self.postMessage({ id, error: err && err.message ? err.message : String(err) });
  }
};
