// Screenshot tour for visual review: node tests/shots.mjs [tag]
// Serves the repo on :8091 (PORT), grows the default city (one pin at San Francisco) on synthetic terrain and saves
// frames to tests/out/. Uses tests/mocks/worker-v2.js while src/growth.js lacks the v2 fields.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const tag = process.argv[2] || 'r';
const only = (process.env.ONLY || '').split(',').filter(Boolean);
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  for (const g of [execSync('npm root -g').toString().trim(), '/opt/npm-tools/node_modules']) { try { return require(join(g, 'playwright')); } catch {} }
  throw new Error('playwright not found');
}
const { chromium } = loadPlaywright();
execSync(`node ${join(here, 'make-local.mjs')}`);
const PORT = Number(process.env.PORT || 8091);
let server = null;
try { await fetch(`http://localhost:${PORT}/index.html`); } catch {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(`http://localhost:${PORT}/index.html`); break; } catch {} }
}
const needShim = !/greenFrac/.test(readFileSync(join(root, 'src', 'growth.js'), 'utf8'));
console.log(needShim ? 'engine lacks v2 fields: using tests/mocks/worker-v2.js' : 'using the real engine');

const browser = await chromium.launch();
async function open(vp, hash) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 700, isMobile: vp.width < 700 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.log('  console error:', m.text()); });
  page.on('pageerror', (e) => console.log('  pageerror:', e.message));
  if (needShim) await page.addInitScript(() => { window.MEGACITY_WORKER_URL = new URL('/tests/mocks/worker-v2.js', location.href); });
  await page.goto(`http://localhost:${PORT}/tests/local.html?synthetic=1${hash}`);
  await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 240000 });
  await page.waitForTimeout(900);
  return page;
}
// DOCS=1 also writes the showcase JPEGs into docs/ (see DOCS_NAMES)
const DOCS_NAMES = { overview: 'overview', 'downtown-z15': 'downtown-z15', 'downtown-z16': 'downtown-z16', 'waterfront-z14': 'waterfront-z14', 'waterfront-z15': 'waterfront-z15',
  'village-z16': 'village-z16', 'street-z18': 'street-level', 'building-card': 'building-card', 'parkedge-z15': 'park-edge-z15', 'attr-glasshouse': 'attraction-glasshouse', 'attr-thermal-baths': 'attraction-hot-springs', card: 'attraction-card',
  'night-downtown-z15': 'night-downtown-z15', 'night-overview': 'night-overview', 'mobile-waterfront-z15': 'mobile-waterfront', merge: 'merge-two-pins', split: 'split-three-pins' };
const shot = async (page, name, opts = {}) => {
  if (only.length && !only.some((o) => name.includes(o))) return;
  await page.screenshot({ path: join(out, `${tag}-${name}.png`), ...opts });
  if (process.env.DOCS && DOCS_NAMES[name]) await page.screenshot({ path: join(root, 'docs', `${DOCS_NAMES[name]}.jpg`), type: 'jpeg', quality: 84, ...opts });
};
// find places of interest in grid space, return lat/lon
const places = (page) => page.evaluate(() => {
  const v = window.__megacity.state.views[0], r = v.result, g = v.grid, w = r.w, h = r.h;
  const ll = (i) => { const n = 256 * 2 ** g.z, x = g.originPx.x + (i % w) + 0.5, y = g.originPx.y + Math.floor(i / w) + 0.5; return { lon: (x / n) * 360 - 180, lat: (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n)) }; };
  const best = (score) => { let b = -1, bs = -Infinity; for (let i = 0; i < w * h; i++) { const s = score(i); if (s > bs) { bs = s; b = i; } } return b; };
  const near = (i, rad, f) => { let c = 0; const x0 = i % w, y0 = (i / w) | 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < w && y < h && f(y * w + x)) c++; } return c; };
  const out = {};
  out.downtown = ll(best((i) => (r.kind[i] === 1 ? r.floors[i] : -1)));
  out.waterfront = ll(best((i) => (r.kind[i] === 1 && r.floors[i] > 18 && r.floors[i] < 60 && i % 5 === 0 ? near(i, 4, (j) => g.water[j]) * (near(i, 4, (j) => r.kind[j] === 1) > 30 ? 1 : 0) - Math.abs(near(i, 4, (j) => g.water[j]) - 28) * 2 : -1e9)));
  out.village = ll(best((i) => (r.kind[i] === 1 && r.floors[i] < 12 && i % 3 === 0 ? near(i, 3, (j) => r.kind[j] === 1 && r.floors[j] < 14) + near(i, 3, (j) => r.kind[j] === 0 && !g.water[j]) * 0.4 : -1e9)));
  out.parkedge = ll(best((i) => (r.kind[i] === 1 && i % 3 === 0 ? -Math.abs(near(i, 4, (j) => r.kind[j] === 2) - 34) - Math.abs(near(i, 4, (j) => r.kind[j] === 1) - 40) : -1e9)));
  out.attractions = (v.attractions || []).map((a) => ({ type: a.type, name: a.name, idx: a.idx, areaHa: a.areaHa, ...ll(Math.floor(a.gy) * w + Math.floor(a.gx)) }));
  return out;
});
const go = async (page, p, z) => {
  await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...p, z });
  await page.waitForTimeout(700);
  const fm = await page.evaluate(() => ({ ms: window.__megacity.detail.lastFrameMs, n: window.__megacity.detail.lastTowerCount }));
  return fm;
};
const timeRedraw = (page, n = 5) => process.env.NOTIME ? Promise.resolve({ median: 0, max: 0, towers: 0 }) : page.evaluate(async (n) => {
  const d = window.__megacity.detail; const ts = [];
  for (let k = 0; k < n; k++) { const f = d.frames; d.redraw(); while (d.frames === f) await new Promise((r) => requestAnimationFrame(r)); ts.push(d.lastFrameMs); }
  ts.sort((a, b) => a - b); return { median: ts[n >> 1], max: ts[n - 1], towers: d.lastTowerCount };
}, n);

const HASH = process.env.HASH || '#p=37.7749,-122.4194,100,San+Francisco&s=4500&f=30';
const page = await open({ width: 1280, height: 800 }, HASH);
const P = await places(page);
await page.evaluate(() => { document.getElementById('zoomHint').hidden = true; });
await shot(page, 'overview');
for (const z of [11.5, 12.25, 13, 13.5, 13.75, 14, 15, 16, 17, 18, 19]) {
  const fm = await go(page, P.downtown, z);
  const t = await timeRedraw(page);
  if (!process.env.NOTIME) console.log(`downtown z${z}: redraw median ${t.median.toFixed(1)} ms (max ${t.max.toFixed(1)}), ${t.towers} towers`);
  if (Number.isInteger(z) && z >= 14 && z <= 16) await shot(page, `downtown-z${z}`);
}
for (const [name, z] of [['waterfront', 14], ['waterfront', 15], ['village', 15], ['village', 16], ['parkedge', 15], ['parkedge', 14]]) {
  await go(page, P[name], z);
  const t = await timeRedraw(page, 3);
  if (!process.env.NOTIME) console.log(`${name} z${z}: redraw median ${t.median.toFixed(1)} ms, ${t.towers} towers`);
  await shot(page, `${name}-z${z}`);
}
// street level, and one building's card
{
  await go(page, P.village, 18);
  await shot(page, 'street-z18');
  await go(page, P.village, 16);
  const pt = await page.evaluate(() => { const d = window.__megacity.detail, pk = d._picks[0]; if (!pk) return null; let b = -1, bd = 1e9; for (let q = 0; q < pk.n; q++) { if (pk.chunks[pk.ci[q]].t[pk.off[q] + 14] === -1) continue; const dx = pk.x[q] - d._pad.x - 760, dy = pk.y[q] - d._pad.y - 560; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; b = q; } } return { x: pk.x[b] - d._pad.x, y: pk.y[b] - d._pad.y - pk.h[b] * 0.5 }; });
  if (pt) { await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(600); await shot(page, 'building-card'); await page.evaluate(() => window.__megacity.map.closePopup()); }
}
const want = (process.env.ATTR || 'glasshouse,theme-park,stadium-grounds,thermal-baths,underground-ski,marine-lagoon,surf-lagoon,safari,quarry-amphitheater,sculpture-park,canyon-park,dark-sky,rewilded-reserve,greenway-loop').split(',');
for (const type of want) {
  const a = P.attractions.find((x) => x.type === type);
  if (!a) continue;
  const R = Math.sqrt((a.areaHa * 1e4) / Math.PI);
  await go(page, a, R > 2500 ? 13 : R > 1200 ? 14 : R > 500 ? 15 : 16);
  await shot(page, `attr-${type}`);
}
// attraction card
if (P.attractions.length) {
  const a = P.attractions.find((x) => x.type === 'glasshouse') || P.attractions[0];
  await go(page, a, 14);
  await page.evaluate((idx) => { const m = window.__megacity; const v = m.state.views[0]; m.openAttraction(v, v.attractions.find((x) => x.idx === idx)); }, a.idx);
  await page.waitForTimeout(300);
  await shot(page, 'card');
  await page.evaluate(() => window.__megacity.closeAttraction());
}
// night
await page.evaluate(() => window.__megacity.setTheme('night'));
await page.waitForTimeout(900);
for (const z of [14, 15]) { await go(page, P.downtown, z); const t = await timeRedraw(page, 3); if (!process.env.NOTIME) console.log(`night downtown z${z}: redraw median ${t.median.toFixed(1)} ms`); await shot(page, `night-downtown-z${z}`); }
await go(page, P.waterfront, 15); await shot(page, 'night-waterfront-z15');
await page.evaluate(() => { const m = window.__megacity; const b = L.latLngBounds([]); const v = m.state.views[0]; m.map.fitBounds(v.bounds.pad(-0.25), { animate: false }); });
await page.waitForTimeout(900);
await shot(page, 'night-overview');
await page.close();

if (!process.env.NOMOBILE) {
  const m = await open({ width: 390, height: 844 }, HASH);
  await m.evaluate(() => { document.getElementById('zoomHint').hidden = true; });
  await shot(m, 'mobile-overview');
  const MP = await places(m);
  await go(m, MP.waterfront, 15); await shot(m, 'mobile-waterfront-z15');
  await m.click('#sheetToggle'); await m.waitForTimeout(400); await shot(m, 'mobile-panel');
  await m.close();
}
if (process.env.DOCS || process.env.MULTI) {
  for (const [name, hash] of [['merge', '#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=30'], ['split', '#p=36.27,-121.81,40,Big+Sur;40.01,-105.27,35,Boulder;24.14,-110.31,25,La+Paz&s=4500&f=30']]) {
    const pg = await open({ width: 1280, height: 800 }, hash);
    await pg.evaluate(() => { document.getElementById('zoomHint').hidden = true; });
    await pg.waitForTimeout(800);
    await shot(pg, name);
    await pg.close();
  }
}
await browser.close();
if (server) server.kill();
