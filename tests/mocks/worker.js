// Stand-in for src/worker.js (used only if the real one is missing). Wraps the REAL growth.js.
import { growCity } from '../../src/growth.js';
onmessage = ({ data: { grid, sources, params } }) => {
  try {
    const result = growCity(grid, sources, params, (phase, pct) => postMessage({ type: 'progress', phase, pct }));
    postMessage({ type: 'done', result });
  } catch (e) { postMessage({ type: 'error', message: String((e && e.message) || e) }); }
};
