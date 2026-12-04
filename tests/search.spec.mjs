// Playwright test for the city search and the San Francisco default: node tests/search.spec.mjs
// Serves the repo on :8211 (PORT) and loads tests/local.html?synthetic=1 (offline: local Leaflet,
// synthetic terrain) at 1280x800 and 390x844. Checks the lazy-loaded gazetteer, fuzzy queries,
// keyboard and touch selection, pasted coordinates, the pin limit, the empty-state default and
// the console. Screenshots: tests/out/search-desktop.png, search-phone.png (suggestions open).
// ONLY=desktop|mobile runs one size; GROW=0 skips growing the default city.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  for (const g of [execSync('npm root -g').toString().trim(), '/opt/npm-tools/node_modules']) {
    try { return require(join(g, 'playwright')); } catch {}
  }
  throw new Error('Playwright is not installed');
}
const { chromium } = loadPlaywright();
execSync(`node ${join(here, 'make-local.mjs')}`);

const PORT = Number(process.env.PORT || 8211);
const BASE = `http://localhost:${PORT}/tests/local.html?synthetic=1`;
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

const failures = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const pins = (page) => page.evaluate(() => window.__megacity.state.pins.map((p) => ({ name: p.name, lat: p.lat, lon: p.lon, weight: p.weight })));
const options = (page, box) => page.evaluate((id) => [...document.querySelectorAll(`#${id}-list [role=option]`)].map((li) => `${li.querySelector('.csearch__name').textContent}, ${li.querySelector('.csearch__where').textContent}`), box);

async function run(vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}`);
  const mobile = vp.width < 700;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const errors = [], requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('request', (r) => requests.push(r.url()));
  const sheet = async (open) => {
    if (!mobile) return;
    const isOpen = await page.evaluate(() => document.getElementById('panel').dataset.open === 'true');
    if (isOpen !== open) { await page.click('#sheetToggle'); await page.waitForTimeout(350); }
  };
  const fresh = async (hash = '') => {
    await page.goto('about:blank');
    await page.goto(BASE + hash);
    await page.waitForFunction(() => document.body.dataset.status === 'idle' || document.body.dataset.status === 'done');
  };
  const typeIn = async (box, text) => {
    await page.fill(`#${box}`, '');
    await page.locator(`#${box}`).pressSequentially(text, { delay: 5 });
    await page.waitForFunction((id) => !document.getElementById(`${id}-list`).hidden && !/Loading/.test(document.getElementById(`${id}-list`).textContent), box);
  };

  // ---- first paint: the gazetteer is not fetched until the box is used
  await fresh();
  check(await page.title() === 'Post Scarcity Sim: the whole country in one garden city' && (await page.textContent('.brand')) === 'Post Scarcity Sim', 'the site is still called Post Scarcity Sim');
  check(await page.isVisible('#emptyState') && await page.isVisible('#emptyCityInput'), 'the empty-state card has a city search box');
  check((await page.textContent('#emptyPreset')).trim() === 'Try San Francisco' && !/Big Sur/.test(await page.textContent('#emptyState')), 'the card offers "Try San Francisco", not Big Sur');
  check(await page.evaluate(() => document.querySelector('#presetList .preset__name').textContent) === 'San Francisco' && (await page.locator('#presetList [data-preset=bay-spillover]').count()) === 1, 'the first place in the list is San Francisco; Bay Area spillover is still there');
  check(!requests.some((u) => /data\/cities\.js/.test(u)), 'the city list is not downloaded with the page');
  check(requests.some((u) => /src\/search\.js\?v=2026\.12\.04-7$/.test(u)) && await page.evaluate(() => window.__megacity.BUILD) === '2026.12.04-7', 'search.js is loaded with the build string 2026.12.04-7');
  const box = await page.evaluate(() => { const i = document.getElementById('emptyCityInput'); return { role: i.getAttribute('role'), ac: i.getAttribute('aria-autocomplete'), exp: i.getAttribute('aria-expanded'), ctl: i.getAttribute('aria-controls'), list: document.getElementById('emptyCityInput-list')?.getAttribute('role'), label: document.querySelector('label[for=emptyCityInput]')?.textContent, status: !!document.querySelector('#emptySearch [role=status][aria-live=polite]'), h: i.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(i).fontSize) }; });
  check(box.role === 'combobox' && box.ac === 'list' && box.exp === 'false' && box.ctl === 'emptyCityInput-list' && box.list === 'listbox' && box.label === 'Find a city' && box.status, 'the box is a labelled combobox with a listbox and a status region');
  check(box.h >= 44 && box.fs >= 16, `the box is ${box.h}px tall with ${box.fs}px text (no zoom-on-focus on phones)`);
  await page.focus('#emptyCityInput');
  await page.waitForResponse((r) => /data\/cities\.js/.test(r.url()));
  check(requests.some((u) => /data\/cities\.js\?v=2026\.12\.04-7$/.test(u)), 'focusing the box fetches data/cities.js, with the build string');

  // ---- fuzzy queries
  for (const [q, want] of [['san fran', 'San Francisco, California, United States'], ['sanfransisco', 'San Francisco, California, United States'], ['sao paolo', 'São Paulo, Brazil'], ['munchen', 'Munich, Bavaria, Germany'], ['new yrok', 'New York City, New York, United States']]) {
    await typeIn('emptyCityInput', q);
    const o = await options(page, 'emptyCityInput');
    check(o.slice(0, 3).includes(want), `"${q}" -> ${o.slice(0, 3).join(' | ')}`);
  }

  // ---- keyboard: arrows, Escape, Enter
  await typeIn('emptyCityInput', 'san fran');
  let st = await page.evaluate(() => { const i = document.getElementById('emptyCityInput'); const a = document.getElementById(i.getAttribute('aria-activedescendant')); return { exp: i.getAttribute('aria-expanded'), act: a?.textContent.replace(/\s+/g, ' ').trim(), sel: a?.getAttribute('aria-selected'), n: document.querySelectorAll('#emptyCityInput-list [role=option]').length }; });
  check(st.exp === 'true' && /^San Francisco\s*California, United States$/.test(st.act) && st.sel === 'true' && st.n >= 2, `the list opens with the first suggestion active (${st.n} suggestions)`);
  await page.waitForFunction(() => /suggestions/.test(document.querySelector('#emptySearch [role=status]').textContent));
  check(/^\d suggestions\. San Francisco, California, United States is first\.$/.test(await page.textContent('#emptySearch [role=status]')), `screen readers hear: "${await page.textContent('#emptySearch [role=status]')}"`);
  await page.screenshot({ path: join(out, `search-${mobile ? 'phone' : 'desktop'}.png`) });
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => document.getElementById('emptyCityInput').getAttribute('aria-activedescendant'));
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  const last = await page.evaluate(() => document.getElementById('emptyCityInput').getAttribute('aria-activedescendant'));
  check(second === 'emptyCityInput-opt-1' && last === `emptyCityInput-opt-${st.n - 1}`, 'the arrow keys move the active suggestion and wrap around');
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => document.getElementById('emptyCityInput-list').hidden && document.getElementById('emptyCityInput').getAttribute('aria-expanded') === 'false' && !document.getElementById('emptyCityInput').hasAttribute('aria-activedescendant') && document.getElementById('emptyCityInput').value === 'san fran'), 'Escape closes the list and keeps the text');
  await page.keyboard.press('ArrowDown');
  check(await page.evaluate(() => !document.getElementById('emptyCityInput-list').hidden && document.getElementById('emptyCityInput').getAttribute('aria-activedescendant') === 'emptyCityInput-opt-0'), 'Arrow down opens it again');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__megacity.state.pins.length === 1);
  let p = await pins(page);
  check(p[0].name === 'San Francisco' && Math.abs(p[0].lat - 37.775) < 0.002 && Math.abs(p[0].lon + 122.419) < 0.002, `Enter drops a pin named ${p[0].name} at ${p[0].lat}, ${p[0].lon}`);
  check(/#p=37\.7750,-122\.4190,1,San\+Francisco&/.test(page.url()), `the hash carries the pin: ${new URL(page.url()).hash.slice(0, 60)}`);
  check(await page.isHidden('#emptyState') && await page.evaluate(() => !document.getElementById('genBtn').disabled && document.body.dataset.status === 'idle'), 'the card goes away and the city is ready to grow (nothing grows until asked)');
  if (!mobile) check(await page.evaluate(() => document.activeElement.id) === 'cityInput', 'the keyboard focus moves on to the search box in the panel');
  await page.waitForTimeout(REDUCED_WAIT);
  const view = await page.evaluate(() => { const m = window.__megacity.map, c = m.getCenter(); return { lat: c.lat, lon: c.lng, z: m.getZoom(), tip: [...document.querySelectorAll('.leaflet-marker-icon')].map((e) => e.title || e.getAttribute('alt')) }; });
  check(Math.abs(view.lat - 37.775) < 0.05 && Math.abs(view.lon + 122.419) < 0.05 && view.z === 9, `the map flies to the city (${view.lat.toFixed(3)}, ${view.lon.toFixed(3)}, zoom ${view.z})`);
  check(view.tip.length === 1 && view.tip[0] === 'San Francisco' && await page.evaluate(() => document.querySelectorAll('#map .leaflet-tooltip').length === 0), 'the only place name on the map is the pin\'s own');

  // ---- a second city from the panel's box; the shares follow the existing rule
  await sheet(true);
  await page.locator('#cityInput').scrollIntoViewIfNeeded();
  await page.focus('#cityInput');
  await typeIn('cityInput', 'san jose');
  check((await options(page, 'cityInput'))[0] === 'San Jose, California, United States', 'the panel box finds San Jose, California');
  check(await page.evaluate(() => { const r = document.getElementById('cityInput-opt-0').getBoundingClientRect(), l = document.getElementById('cityInput-list').getBoundingClientRect(); return r.height >= 44 && l.left >= 0 && l.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), 'suggestions are at least 44 px tall and on screen');
  if (mobile) await page.screenshot({ path: join(out, 'search-phone-sheet.png') }); else await page.screenshot({ path: join(out, 'search-desktop-panel.png') });
  // pick with the pointer (a tap on the phone)
  if (mobile) await page.locator('#cityInput-opt-0').tap(); else await page.locator('#cityInput-opt-0').click();
  await page.waitForFunction(() => window.__megacity.state.pins.length === 2);
  p = await pins(page);
  check(p[1].name === 'San Jose' && Math.abs(p[1].lat - 37.34) < 0.01 && p[0].weight === p[1].weight, `a ${mobile ? 'tap' : 'click'} adds ${p[1].name} as a second pin with an equal share`);
  check(/San\+Francisco;37\.3\d+,-121\.8\d+,1,San\+Jose&/.test(page.url()) && (await page.textContent('#pinCount')) === '2 of 6' && (await page.inputValue('#cityInput')) === '', 'the hash and the pin list follow, and the box is cleared');
  check(await page.evaluate(() => [...document.querySelectorAll('#pinList .pin-name')].map((i) => i.value).join('|')) === 'San Francisco|San Jose', 'both pins are listed by city name and can be renamed');

  // ---- pasted coordinates
  await sheet(true);
  await page.focus('#cityInput');
  await page.evaluate(() => { const i = document.getElementById('cityInput'); const dt = new DataTransfer(); dt.setData('text/plain', '37.77, -122.42'); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  if (await page.inputValue('#cityInput') === '') await page.fill('#cityInput', '37.77, -122.42'); // synthetic paste events do not insert text
  await page.waitForFunction(() => !document.getElementById('cityInput-list').hidden);
  const co = await options(page, 'cityInput');
  check(co.length === 1 && co[0] === '37.7700° N, 122.4200° W, Drop a pin at these coordinates', `pasted coordinates are offered as a pin: ${co[0]}`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__megacity.state.pins.length === 3);
  p = await pins(page);
  check(p[2].lat === 37.77 && p[2].lon === -122.42 && /^Site \d+$/.test(p[2].name) && /37\.7700,-122\.4200,1,Site/.test(page.url()), `Enter drops ${p[2].name} at ${p[2].lat}, ${p[2].lon}`);
  await page.fill('#cityInput', '36.27N 121.81W');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__megacity.state.pins.length === 4);
  p = await pins(page);
  check(p[3].lat === 36.27 && p[3].lon === -121.81, 'Big Sur can still be pinned by its coordinates (36.27 N, 121.81 W)');

  // ---- no match, and the pin limit
  await page.fill('#cityInput', 'big sur');
  await page.waitForFunction(() => /No city found/.test(document.getElementById('cityInput-list').textContent));
  await page.keyboard.press('Enter');
  check((await pins(page)).length === 4 && await page.evaluate(() => document.querySelectorAll('#cityInput-list [role=option]').length === 0 && !document.getElementById('cityInput').hasAttribute('aria-activedescendant')), 'a query with no match says so and Enter does nothing');
  for (const q of ['denver', 'seattle']) { await page.fill('#cityInput', q); await page.waitForFunction(() => document.querySelectorAll('#cityInput-list [role=option]').length > 0); await page.keyboard.press('Enter'); }
  await page.waitForFunction(() => window.__megacity.state.pins.length === 6);
  await page.fill('#cityInput', 'miami');
  await page.waitForFunction(() => !document.getElementById('cityInput-list').hidden);
  const lim = await page.textContent('#cityInput-list');
  await page.keyboard.press('Enter');
  check(/All 6 pins are placed/.test(lim) && (await pins(page)).length === 6, `at six pins the box explains the limit: "${lim.trim()}"`);
  await page.keyboard.press('Escape');
  await page.locator('#pinList [data-act=remove]').first().scrollIntoViewIfNeeded();
  await page.locator('#pinList [data-act=remove]').first().click();
  await page.fill('#cityInput', 'miami');
  await page.waitForFunction(() => document.querySelectorAll('#cityInput-list [role=option]').length > 0);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__megacity.state.pins.some((x) => x.name === 'Miami'));
  check((await pins(page)).length === 6, 'with one pin removed the search adds a city again');

  // ---- a shared link still opens (pins by hand at Big Sur keep working)
  await fresh('#p=36.27,-121.81,100,Big+Sur&s=4500&f=30&pop=2000000');
  await page.waitForFunction(() => document.body.dataset.status === 'done', null, { timeout: 180000 });
  p = await pins(page);
  check(p.length === 1 && p[0].name === 'Big Sur' && await page.evaluate(() => window.__megacity.state.views.length === 1 && !document.getElementById('stats').hidden), 'a link with a hand-placed Big Sur pin still grows its city');

  // ---- the empty-state default
  await fresh();
  await page.click('#emptyPreset');
  await page.waitForFunction(() => window.__megacity.state.pins.length === 1);
  p = await pins(page);
  check(p.length === 1 && p[0].name === 'San Francisco' && p[0].lat === 37.7749 && p[0].lon === -122.4194, `"Try San Francisco" drops ${p[0].name} at ${p[0].lat}, ${p[0].lon}`);
  check(/#p=37\.7749,-122\.4194,100,San\+Francisco&/.test(page.url()), 'and writes it to the hash');
  if (process.env.GROW !== '0') {
    const t0 = Date.now();
    await page.waitForFunction(() => ['done', 'error'].includes(document.body.dataset.status), null, { timeout: 600000 });
    const res = await page.evaluate(() => ({ status: document.body.dataset.status, head: document.getElementById('statsHeadline').textContent, views: window.__megacity.state.views.length, err: document.getElementById('errorBox').textContent }));
    check(res.status === 'done' && res.views === 1 && res.head.length > 0, `the San Francisco city grows (${((Date.now() - t0) / 1000).toFixed(0)} s): "${res.head}" ${res.err}`);
    await page.screenshot({ path: join(out, `search-${mobile ? 'phone' : 'desktop'}-grown.png`) });
  } else await page.evaluate(() => window.__megacity.cancel());

  // ---- attribution
  await fresh();
  check(/City names and locations: GeoNames, CC BY 4\.0/.test((await page.textContent('#aboutBody .about__sources')).replace(/\s+/g, ' ')) && /City names and locations: GeoNames, CC BY 4\.0/.test((await page.textContent('.credits')).replace(/\s+/g, ' ')), 'About the numbers and the footer credit GeoNames, CC BY 4.0');

  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await browser.close();
}
const REDUCED_WAIT = 1600; // the flight to a city takes 1.2 s

try {
  await ensureServer();
  const only = process.env.ONLY || '';
  if (!only || only === 'desktop') await run({ width: 1280, height: 800 }, 'desktop');
  if (!only || only === 'mobile') await run({ width: 390, height: 844 }, 'mobile');
} finally {
  if (server) server.kill();
}
console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL PASSED');
process.exit(failures.length ? 1 : 0);
