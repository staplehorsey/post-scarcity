// The build version. The one string lives in index.html's loader (window.MEGACITY_BUILD),
// which appends ?v=BUILD to the stylesheet, the entry module, and, through an import map,
// to every module the page imports. Module workers cannot use an import map, so before the
// first worker starts the page re-fetches the worker's modules past the HTTP cache once per
// build (refreshWorkerModules), which leaves fresh copies under the plain URLs the worker asks for.
export const BUILD = (typeof window !== 'undefined' && window.MEGACITY_BUILD) || 'dev';
export const versioned = (url) => { const u = new URL(url, typeof location !== 'undefined' ? location.href : 'http://localhost/'); u.searchParams.set('v', BUILD); return u.href; };

// Everything src/worker.js imports, directly or indirectly (relative to src/).
export const WORKER_MODULES = ['worker.js', 'growth.js', 'geo.js', 'config.js', 'presets.js', 'data/madrid.js', 'data/attractions.js'];

let refreshed = null;
/** Once per build and browser: pull the worker's modules from the network into the HTTP cache. */
export function refreshWorkerModules(base) {
  if (refreshed) return refreshed;
  let last = null;
  try { last = localStorage.getItem('megacity-build'); } catch { /* private mode */ }
  if (last === BUILD || BUILD === 'dev') return (refreshed = Promise.resolve(false));
  refreshed = Promise.all(WORKER_MODULES.map((m) => fetch(new URL(m, base), { cache: 'reload' }).then((r) => r.ok, () => false)))
    .then((oks) => { if (oks.every(Boolean)) { try { localStorage.setItem('megacity-build', BUILD); } catch { /* ignore */ } } return true; });
  return refreshed;
}
