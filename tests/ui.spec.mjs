// Playwright UI test: node tests/ui.spec.mjs
// Serves the repo on :8080, loads tests/local.html?synthetic=1 (offline: local Leaflet, synthetic terrain),
// drops a pin, grows the city, checks stats + console, and saves screenshots to tests/out/.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  const g = execSync('npm root -g').toString().trim();
  return require(join(g, 'playwright'));
}
const { chromium } = loadPlaywright();
execSync(`node ${join(here, 'make-local.mjs')}`);

const PORT = Number(process.env.PORT || 8080);
let server = null;
async function ensureServer() {
  try { await fetch(`http://localhost:${PORT}/index.html`); return; } catch {}
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try { await fetch(`http://localhost:${PORT}/index.html`); return; } catch {}
  }
  throw new Error('server did not start');
}

const useMockWorker = !existsSync(join(root, 'src', 'worker.js'));
const failures = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };

async function run(vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}${useMockWorker ? ' (mock worker)' : ''}`);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 700, isMobile: vp.width < 700 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (useMockWorker) await page.addInitScript(() => { window.MEGACITY_WORKER_URL = new URL('/tests/mocks/worker.js', location.href); });
  await page.goto(`http://localhost:${PORT}/tests/local.html?synthetic=1`);
  await page.waitForFunction(() => document.body.dataset.status === 'idle');
  await page.screenshot({ path: join(out, `${label}-0-empty.png`) });
  check(await page.isVisible('#emptyState'), 'empty state visible');

  // Put the view somewhere and drop a pin by clicking the map.
  await page.evaluate(() => window.__megacity.map.setView([36.27, -121.81], 8, { animate: false }));
  await page.click('#emptyDrop');
  const box = await page.locator('#map').boundingBox();
  const px = vp.width >= 700 ? box.x + (box.width + 400) / 2 : box.x + box.width / 2;
  const py = vp.width >= 700 ? box.y + box.height / 2 : box.y + box.height * 0.35;
  await page.mouse.click(px, py);
  await page.waitForTimeout(200);
  const nPins = await page.evaluate(() => window.__megacity.state.pins.length);
  check(nPins === 1, `one pin dropped (got ${nPins})`);
  check(/#p=/.test(page.url()), 'URL hash holds the pin');

  const t0 = Date.now();
  await page.click('#genBtn');
  await page.waitForFunction(() => document.body.dataset.status === 'running');
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `${label}-1-progress.png`) });
  await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 180000 });
  const status = await page.evaluate(() => document.body.dataset.status);
  check(status === 'done', `generation finished (status ${status}) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (status !== 'done') console.log(await page.textContent('#errorBox'));
  await page.waitForTimeout(800);

  if (vp.width < 700) {
    await page.screenshot({ path: join(out, `${label}-2-overview.png`) });
    await page.click('#sheetToggle');
    await page.waitForTimeout(300);
    await page.locator('#stats').scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(out, `${label}-2b-stats.png`) });
    check(await page.isVisible('#statsGrid'), 'stats visible');
    await page.click('#sheetToggle');
  } else {
    check(await page.isVisible('#statsGrid'), 'stats visible');
    await page.locator('#stats').scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(out, `${label}-2-overview.png`) });
  }
  const headline = await page.textContent('#statsHeadline');
  check(/size of|times|smaller|larger/.test(headline), `state comparison: "${headline}"`);
  const people = await page.textContent('#statsGrid .stat__v');
  console.log('  people housed:', people);

  // Detail views around downtown.
  const info = await page.evaluate(async () => {
    const m = window.__megacity;
    const v = m.state.views[0];
    const r = v.result; let best = -1, bf = -1;
    for (let i = 0; i < r.w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    return { gx: best % r.w + 0.5, gy: Math.floor(best / r.w) + 0.5, maxF: bf };
  });
  const ll = await page.evaluate(({ gx, gy }) => {
    const v = window.__megacity.state.views[0], g = v.grid;
    const n = 256 * 2 ** g.z, x = g.originPx.x + gx, y = g.originPx.y + gy;
    const lon = (x / n) * 360 - 180, lat = (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n));
    return { lat, lon };
  }, info);
  for (const z of [12, 13, 14, 16]) {
    await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...ll, z });
    await page.waitForTimeout(900);
    const fm = await page.evaluate(() => ({ ms: window.__megacity.detail.lastFrameMs, n: window.__megacity.detail.lastTowerCount }));
    console.log(`  zoom ${z}: frame ${fm.ms.toFixed(1)} ms, ${fm.n} towers`);
    if (z >= 14) check(fm.n > 0, `towers drawn at zoom ${z}`);
    await page.screenshot({ path: join(out, `${label}-3-z${z}.png`) });
  }
  // A mid-rise neighborhood near the water, away from downtown.
  const mid = await page.evaluate(() => {
    const v = window.__megacity.state.views[0], r = v.result, g = v.grid;
    let best = -1, bs = -1;
    for (let i = 0; i < r.w * r.h; i += 7) {
      if (r.kind[i] !== 1 || r.floors[i] < 25 || r.floors[i] > 70) continue;
      const sc = (g.distWater[i] < 1500 ? 2 : 0) + Math.random();
      if (sc > bs) { bs = sc; best = i; }
    }
    const n = 256 * 2 ** g.z, x = g.originPx.x + best % r.w + 0.5, y = g.originPx.y + Math.floor(best / r.w) + 0.5;
    return { lon: (x / n) * 360 - 180, lat: (180 / Math.PI) * Math.atan(Math.sinh(Math.PI - (2 * Math.PI * y) / n)) };
  });
  await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 15, { animate: false }), mid);
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, `${label}-3-z15-midrise.png`) });
  // Inspector popup.
  await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 14, { animate: false }), ll);
  await page.waitForTimeout(400);
  const c = vp.width >= 700 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: box.x + box.width / 2, y: box.y + box.height * 0.3 };
  await page.evaluate(() => { document.getElementById('zoomHint').hidden = true; });
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(400);
  check(await page.isVisible('.cell-pop'), 'cell inspector opens on click');
  await page.screenshot({ path: join(out, `${label}-4-inspect.png`) });

  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

async function runPreset() {
  console.log('\n== preset: Bay Area spillover (2 pins)');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (useMockWorker) await page.addInitScript(() => { window.MEGACITY_WORKER_URL = new URL('/tests/mocks/worker.js', location.href); });
  await page.goto(`http://localhost:${PORT}/tests/local.html?synthetic=1#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=60`);
  await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 180000 });
  check(await page.evaluate(() => document.body.dataset.status) === 'done', 'shared link auto-generates');
  check(await page.evaluate(() => window.__megacity.state.views.length) === 1, 'two close pins share one grid');
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(out, 'preset-bay-overview.png') });
  const parsed = await page.evaluate(() => window.__megacity.parseHash('#p=37.77,-122.43,55,San+Jos%C3%A9;bad,,;10,20,45,A%2BB&s=1500&f=80'));
  check(parsed.pins.length === 2 && parsed.pins[0].name === 'San José' && parsed.pins[1].name === 'A+B' && parsed.scenario.sqft === 1500 && parsed.scenario.floors === 80, 'hash parsing round-trips names and scenario');
  // Keyboard: focus the map and press Enter in drop mode.
  await page.click('#dropBtn');
  await page.focus('#map');
  await page.keyboard.press('Enter');
  check(await page.evaluate(() => window.__megacity.state.pins.length) === 3, 'keyboard drop adds a pin at the map center');
  // Three far-apart pins: three grids, three overlays.
  await page.evaluate(() => window.__megacity.applyPreset('coast-rockies-baja', true));
  await page.waitForFunction(() => document.body.dataset.status === 'running');
  await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 240000 });
  check(await page.evaluate(() => window.__megacity.state.views.length) === 3, 'three far pins grow three cities');
  check((await page.locator('#statsPins li').count()) === 3, 'per-pin breakdown lists three pins');
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, 'preset-split-overview.png') });
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

try {
  await ensureServer();
  await run({ width: 1280, height: 800 }, 'desktop');
  await run({ width: 390, height: 844 }, 'mobile');
  if (!process.env.QUICK) await runPreset();
} finally {
  if (server) server.kill();
}
console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL PASSED');
process.exit(failures.length ? 1 : 0);
