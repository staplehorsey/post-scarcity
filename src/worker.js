// Web Worker (module) wrapper around growth.js.
//   main: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
//   post: { grid, sources, params }   (grid typed arrays may be transferred in)
//   recv: { type:'progress', phase, pct }  pct 0..100
//         { type:'done', result }          CityResult; its typed-array buffers are transferred
//                                          (v1 fields plus v2: parkClass, greenFrac, attrId, parkId, and
//                                          each road's pts; result.attractions / result.parks are plain
//                                          arrays of objects and are structured-cloned)
//         { type:'error', message, stack }
import { growCity } from './growth.js';

function transferablesOf(result) {
  const list = [];
  const seen = new Set();
  const add = (a) => {
    if (a && ArrayBuffer.isView(a) && a.buffer instanceof ArrayBuffer && !seen.has(a.buffer)) {
      seen.add(a.buffer);
      list.push(a.buffer);
    }
  };
  for (const k of Object.keys(result)) add(result[k]);
  if (Array.isArray(result.roads)) for (const r of result.roads) add(r.pts);
  return list;
}

self.onmessage = (ev) => {
  const data = ev.data || {};
  const { grid, sources, params } = data;
  try {
    if (!grid || !grid.elev || !Array.isArray(sources)) throw new Error('worker: expected {grid, sources, params}');
    let lastPhase = '', lastPct = -10, lastT = 0;
    const onProgress = (phase, pct) => {
      const now = Date.now();
      // throttle: phase changes always go through, otherwise >=1% and >=50 ms apart
      if (phase !== lastPhase || (pct - lastPct >= 1 && now - lastT >= 50) || pct >= 100) {
        lastPhase = phase; lastPct = pct; lastT = now;
        self.postMessage({ type: 'progress', phase, pct: Math.round(pct * 10) / 10 });
      }
    };
    const result = growCity(grid, sources, params || {}, onProgress);
    if (data.id !== undefined) result.id = data.id;
    self.postMessage({ type: 'done', result, id: data.id }, transferablesOf(result));
  } catch (err) {
    self.postMessage({ type: 'error', message: (err && err.message) || String(err), stack: err && err.stack, id: data.id });
  }
};
