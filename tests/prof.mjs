// Per-stage timing of the detail layer: node tests/prof.mjs [zoom...]
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); }
execSync(`node ${join(here, 'make-local.mjs')}`);
const PORT = Number(process.env.PORT || 8091);
let server = null;
try { await fetch(`http://localhost:${PORT}/index.html`); } catch {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: join(here, '..'), stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
}
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${PORT}/tests/local.html?synthetic=1${process.env.HASH || '#p=37.7749,-122.4194,100,San+Francisco&s=4500&f=30'}${process.env.THEME ? '&t=' + process.env.THEME : ''}`);
await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 240000 });
const zooms = process.argv.slice(2).map(Number); if (!zooms.length) zooms.push(14, 15);
for (const z of zooms) {
  const res = await page.evaluate(async (z) => {
    const m = window.__megacity, d = m.detail, v = m.state.views[0], r = v.result;
    let best = -1, bf = -1; for (let i = 0; i < r.w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    const ll = v.attractionLatLng({ gx: best % r.w + 0.5, gy: Math.floor(best / r.w) + 0.5 });
    m.map.setView(ll, z, { animate: false });
    await new Promise((r) => setTimeout(r, 600));
    const names = ['_layer', '_drawCanals', '_drawOpens', '_drawAttractions', '_drawTrees', '_drawRoads', '_drawTowers', '_drawTowersLOD', '_drawLabels', '_drawCityDetail'];
    const acc = {}; const orig = {};
    for (const n of names) { orig[n] = d[n]; acc[n] = 0; d[n] = function (...a) { const t = performance.now(); const o = orig[n].apply(this, a); acc[n] += performance.now() - t; return o; }; }
    const C = CanvasRenderingContext2D.prototype; const ops = {};
    for (const n of ['fill', 'stroke', 'drawImage', 'fillRect']) { const o = C[n]; ops[n] = { t: 0, c: 0, o }; C[n] = function (...a) { const t = performance.now(); const r = o.apply(this, a); const k = this.canvas.className === 'detail-canvas' ? ops[n] : (ops[n + '_off'] || (ops[n + '_off'] = { t: 0, c: 0 })); k.t += performance.now() - t; k.c++; return r; }; }
    const N = 5; let tot = 0; d.prof = {};
    for (let k = 0; k < N; k++) { const f = d.frames; d.redraw(); while (d.frames === f) await new Promise((r) => requestAnimationFrame(r)); tot += d.lastFrameMs; }
    for (const n of names) { d[n] = orig[n]; acc[n] = +(acc[n] / N).toFixed(1); }
    for (const n of ['fill', 'stroke', 'drawImage', 'fillRect']) C[n] = ops[n].o;
    for (const k in ops) acc['op_' + k] = `${(ops[k].t / N).toFixed(1)}ms/${Math.round(ops[k].c / N)}`;
    for (const k in d.prof) acc['T_' + k] = +(d.prof[k] / N).toFixed(1); d.prof = null;
    return { z, total: +(tot / N).toFixed(1), towers: d.lastTowerCount, ...acc };
  }, z);
  console.log(JSON.stringify(res));
}
await browser.close(); if (server) server.kill();
