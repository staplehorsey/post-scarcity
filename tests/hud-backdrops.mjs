// Captures the stand-in map for design/hud-mock.html from the real app (read-only use):
//   node tests/hud-backdrops.mjs
// Serves the repo on :8151, grows a two-pin city on synthetic terrain with the panel hidden, and
// writes design/backdrops/*.jpg (three camera stops by day, plus the bare land),
// design/backdrops/field-*.png (growth order, owner and data-layer scalars at 800x500, one per
// colour channel) and design/backdrops/scene.json (pins, stats, sample buildings).
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { REFERENCE_AREAS } from '../src/data/regions.js';
import { ATTRACTIONS } from '../src/data/attractions.js';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, 'design', 'backdrops');
mkdirSync(out, { recursive: true });
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  for (const g of [execSync('npm root -g').toString().trim(), '/opt/npm-tools/node_modules']) { try { return require(join(g, 'playwright')); } catch {} }
  throw new Error('playwright not found');
}
const { chromium } = loadPlaywright();
execSync(`node ${join(here, 'make-local.mjs')}`);
const PORT = 8151;
let server = null;
try { await fetch(`http://localhost:${PORT}/index.html`); } catch {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(`http://localhost:${PORT}/index.html`); break; } catch {} }
}
const W = 1920, H = 1200, MW = 800, MH = 500;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const HASH = '#p=37.77,-122.43,55,Alder+Bay;37.34,-121.89,45,Heron+Reach';
await page.goto(`http://localhost:${PORT}/tests/local.html?synthetic=1${HASH}`);
await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 240000 });
await page.addStyleTag({ content: `
  .panel, .leaflet-control-container, #zoomHint, .skip-link, .leaflet-marker-pane, .leaflet-tooltip-pane, .leaflet-popup-pane, .leaflet-shadow-pane { display: none !important; }
  .app, #map, .map { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; margin: 0 !important; }
  body.hide-city .leaflet-city-pane, body.hide-city .leaflet-detail-pane, body.hide-city .leaflet-attraction-pane { visibility: hidden !important; }
` });
await page.evaluate(() => { const m = window.__megacity; m.map.invalidateSize(); m.map.fitBounds(m.state.views[0].bounds.pad(0.12), { animate: false }); });
await page.waitForTimeout(1500);
const jpg = (name) => page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 80 });
const theme = async (t) => { await page.evaluate((t) => window.__megacity.setTheme(t), t); await page.waitForTimeout(1200); };
const hide = (on) => page.evaluate((on) => document.body.classList.toggle('hide-city', on), on);

// ---- orbit
await jpg('orbit-day'); await hide(true); await page.waitForTimeout(200); await jpg('orbit-land-day'); await hide(false);

// ---- fields + scene
const scene = await page.evaluate(({ MW, MH, W, H }) => {
  const m = window.__megacity, map = m.map, v = m.state.views[0], r = v.result, g = v.grid, w = r.w, h = r.h, N = w * h;
  const n = 256 * 2 ** g.z;
  const cellOf = (px, py) => {
    const ll = map.containerPointToLatLng([px, py]);
    const x = ((ll.lng + 180) / 360) * n - g.originPx.x;
    const s = Math.sin((ll.lat * Math.PI) / 180);
    const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n - g.originPx.y;
    const cx = Math.floor(x), cy = Math.floor(y);
    return cx >= 0 && cy >= 0 && cx < w && cy < h ? cy * w + cx : -1;
  };
  const ptOf = (c) => { const x = g.originPx.x + (c % w) + 0.5, y = g.originPx.y + Math.floor(c / w) + 0.5;
    const lon = (x / n) * 360 - 180, lat = (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n));
    const p = map.latLngToContainerPoint([lat, lon]); return { x: p.x / W, y: p.y / H, lat, lon }; };
  const cellM = (40075016.7 * Math.cos((m.state.pins[0].lat * Math.PI) / 180)) / n;
  const city = (c) => r.kind[c] !== 0 && r.owner[c] >= 0;
  // order rank per owner, weighted by people (floors*towers) so a threshold is a share of people
  const owners = [...new Set(Array.from(r.owner).filter((o) => o >= 0))].sort();
  const rank = new Float32Array(N).fill(-1);
  for (const o of owners) {
    const cells = []; for (let c = 0; c < N; c++) if (city(c) && r.owner[c] === o) cells.push(c);
    cells.sort((a, b) => r.order[a] - r.order[b]);
    let tot = 0; const wgt = cells.map((c) => (r.kind[c] === 1 ? r.floors[c] * (r.towers ? r.towers[c] : 1) : 0)); for (const x of wgt) tot += x;
    let acc = 0; cells.forEach((c, i) => { acc += wgt[i]; rank[c] = acc / tot; });
  }
  // multi-source BFS distance (in cells) from a predicate
  const dist = (pred, pass) => { const d = new Float32Array(N).fill(1e9); const q = new Int32Array(N); let qh = 0, qt = 0;
    for (let c = 0; c < N; c++) if (pred(c)) { d[c] = 0; q[qt++] = c; }
    while (qh < qt) { const c = q[qh++], x = c % w, y = (c / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (d[k] > d[c] + 1 && (!pass || pass(k))) { d[k] = d[c] + 1; q[qt++] = k; } } }
    return d; };
  const dPark = dist((c) => r.kind[c] === 2);
  const dWater = dist((c) => g.water[c]);
  const dRec = dist((c) => r.kind[c] === 5 || (r.attrId && r.attrId[c] >= 0));
  const elev = g.elev || g.height || g.z_ || null;
  const mk = () => { const c = document.createElement('canvas'); c.width = MW; c.height = MH; return c; };
  const A = mk(), B = mk(), C = mk();
  const ia = new ImageData(MW, MH), ib = new ImageData(MW, MH), ic = new ImageData(MW, MH);
  const cl = (x) => Math.max(0, Math.min(255, Math.round(x)));
  let maxF = 0; for (let c = 0; c < N; c++) if (r.kind[c] === 1 && r.floors[c] > maxF) maxF = r.floors[c];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = cellOf(((x + 0.5) / MW) * W, ((y + 0.5) / MH) * H), i = (y * MW + x) * 4;
    ia.data[i + 3] = ib.data[i + 3] = ic.data[i + 3] = 255;
    if (c < 0) continue;
    const isCity = city(c);
    ia.data[i] = isCity ? cl(1 + rank[c] * 254) : 0;                       // R growth order (share of the owner's people housed when this cell is reached)
    ia.data[i + 1] = isCity ? (owners.indexOf(r.owner[c]) + 1) * 60 : 0;   // G owner
    ia.data[i + 2] = g.water[c] ? 0 : cl(1 + r.desir[c] * 254);            // B desirability (all land)
    const park = r.kind[c] === 2;
    const gf = r.greenFrac ? r.greenFrac[c] / 255 : 0;
    const dens = r.kind[c] === 1 ? r.floors[c] * (r.towers ? r.towers[c] : 1) : 0;
    ib.data[i] = r.kind[c] === 1 ? cl(1 + (r.floors[c] / maxF) * 254) : 0;  // R height
    ib.data[i + 1] = cl(dens);                                               // G homes proxy (floors x towers in the cell), rescaled in the mock
    // B walk to green: metres to the nearest park cell, less for cells with their own pocket green
    const walkM = park ? 0 : Math.max(0, dPark[c] * cellM * (1 - Math.min(0.9, gf * 2.2)));
    ib.data[i + 2] = cl(1 + Math.min(1, walkM / 800) * 254);
    ic.data[i] = cl(1 + Math.min(1, (dWater[c] * cellM) / 12000) * 254);    // R distance to water, 0..12 km
    ic.data[i + 1] = cl(1 + Math.min(1, (dRec[c] * cellM) / 30000) * 254);  // G distance to grand recreation, 0..30 km
    ic.data[i + 2] = park ? 255 : r.kind[c] === 5 ? 200 : 0;                // B park / recreation land
  }
  A.getContext('2d').putImageData(ia, 0, 0); B.getContext('2d').putImageData(ib, 0, 0); C.getContext('2d').putImageData(ic, 0, 0);
  let maxDens = 0; for (let c = 0; c < N; c++) if (r.kind[c] === 1) maxDens = Math.max(maxDens, r.floors[c] * (r.towers ? r.towers[c] : 1));
  const st = m.state.lastRun || {};
  const pick = (o, keys) => { const t = {}; for (const k of keys) if (o && o[k] != null && typeof o[k] !== 'object') t[k] = o[k]; return t; };
  const tot = (r.stats && r.stats.total) || {};
  return {
    fields: [A.toDataURL('image/png'), B.toDataURL('image/png'), C.toDataURL('image/png')],
    scene: {
      note: 'Captured from the app on synthetic terrain by tests/hud-backdrops.mjs. Positions are fractions of the 1920x1200 frame.',
      cellM, maxFloors: maxF, maxDens, gridW: w, gridH: h,
      pins: m.state.pins.map((p) => { const q = map.latLngToContainerPoint([p.lat, p.lon]); return { name: p.name, share: p.share, x: q.x / W, y: q.y / H }; }),
      total: Object.fromEntries(Object.entries(tot).filter(([, v]) => typeof v === 'number' || typeof v === 'string')),
      perPin: (r.stats && (r.stats.pins || r.stats.sources) || []).map((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === 'number' || typeof v === 'string'))),
      attractions: (v.attractions || []).map((a) => ({ type: a.type, name: a.name, areaHa: a.areaHa, ...ptOf(Math.floor(a.gy) * w + Math.floor(a.gx)) })),
      statsKeys: Object.keys(r.stats || {}), elevKey: Object.keys(g).join(','),
    },
  };
}, { MW, MH, W, H });
scene.fields.forEach((d, i) => writeFileSync(join(out, `field-${'abc'[i]}.png`), Buffer.from(d.split(',')[1], 'base64')));

// ---- places for the closer stops
const places = await page.evaluate(() => {
  const v = window.__megacity.state.views[0], r = v.result, g = v.grid, w = r.w, h = r.h;
  const ll = (i) => { const n = 256 * 2 ** g.z, x = g.originPx.x + (i % w) + 0.5, y = g.originPx.y + Math.floor(i / w) + 0.5; return { lon: (x / n) * 360 - 180, lat: (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n)) }; };
  const best = (score) => { let b = -1, bs = -Infinity; for (let i = 0; i < w * h; i++) { const s = score(i); if (s > bs) { bs = s; b = i; } } return b; };
  const near = (i, rad, f) => { let c = 0; const x0 = i % w, y0 = (i / w) | 0; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < w && y < h && f(y * w + x)) c++; } return c; };
  return {
    district: ll(best((i) => (r.kind[i] === 1 && r.floors[i] > 18 && r.floors[i] < 60 && i % 5 === 0 ? near(i, 4, (j) => g.water[j]) * (near(i, 4, (j) => r.kind[j] === 1) > 30 ? 1 : 0) - Math.abs(near(i, 4, (j) => g.water[j]) - 28) * 2 : -1e9))),
    street: ll(best((i) => (r.kind[i] === 1 && r.floors[i] < 12 && i % 3 === 0 ? near(i, 3, (j) => r.kind[j] === 1 && r.floors[j] < 14) + near(i, 3, (j) => r.kind[j] === 0 && !g.water[j]) * 0.4 : -1e9))),
  };
});
const go = async (p, z) => { await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...p, z }); await page.waitForTimeout(1500); };
const buildings = async () => page.evaluate(({ W, H }) => {
  const m = window.__megacity, d = m.detail, seen = new Map();
  for (let y = 60; y < H - 60; y += 28) for (let x = 60; x < W - 60; x += 28) {
    let hit = null; try { hit = d.buildingAt({ x, y }); } catch { }
    if (!hit || seen.has(hit.key)) continue;
    let b = null; try { b = hit.city.buildingInfo(hit.t, hit.o); } catch { }
    if (!b) continue;
    seen.set(hit.key, { x: hit.sx / W, y: hit.sy / H, hpx: hit.pk.h[hit.q] / H, px: x / W, py: y / H, id: b.id, type: b.type && b.type.label, blurb: b.type && b.type.blurb, floors: b.floors, heightM: b.heightM,
      households: b.households, people: b.people, floorAreaM2: b.floorAreaM2, groundFloor: b.groundFloor, material: b.material, roof: b.roof, district: b.district,
      park: b.park ? { name: b.park.name, distM: b.park.distM } : null, distWater: b.distWater, elev: b.elev });
  }
  return [...seen.values()];
}, { W, H });
await go(places.district, 15); await jpg('district-day'); const bDistrict = await buildings();
await go(places.street, 18); await jpg('street-day'); const bStreet = await buildings();
// Night is graded from the day frames in the mock (the app's night look is being reworked to the same garden city).
const thin = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0);
scene.scene.buildings = { district: thin(bDistrict, 90), street: bStreet };
scene.scene.refs = REFERENCE_AREAS.map((r) => [r.phrase || r.name, r.sqmi]);
scene.scene.rec = ATTRACTIONS.map((a) => ({ id: a.id, name: a.name, glyph: a.glyph, footprintHa: a.footprintHa, simCount: a.simCount, usCount: a.usToday?.count ?? null, usVisits: a.usToday?.annualVisits ?? null, blurb: a.blurb, underground: a.underground, ref: a.references?.[0]?.name }));
delete scene.scene.statsKeys; delete scene.scene.elevKey;

writeFileSync(join(out, 'scene.js'), '// Generated by tests/hud-backdrops.mjs. Loaded as a plain script so the mock also opens from file://.\nwindow.HUD_SCENE = ' + JSON.stringify(scene.scene) + ';\n');
console.log('pins', JSON.stringify(scene.scene.pins), 'buildings', bDistrict.length, bStreet.length);
console.log('total', JSON.stringify(scene.scene.total).slice(0, 1500));
console.log('perPin', JSON.stringify(scene.scene.perPin).slice(0, 1500));
await browser.close();
if (server) server.kill();
