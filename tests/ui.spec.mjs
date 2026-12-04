// Playwright UI test: node tests/ui.spec.mjs
// Serves the repo on :8091 (PORT), loads tests/local.html?synthetic=1 (offline: local Leaflet,
// synthetic terrain), and checks at 1280x800 and 390x844: theme toggle, scenario chips (incl.
// households), growing a city, stats fields with units, the recreation legend filter, the
// attraction card, marker thinning by zoom, the ski hook (fallback, stand-in and the real module at three
// sizes), the live controls (park share, mix, seed, density, spacing, allowance), per-pin comparisons,
// the hand arithmetic for the household scenario, detail redraw times and the console.
// Screenshots go to tests/out/. QUICK=1 skips the preset runs.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ATTRACTIONS } from '../src/data/attractions.js';
import { US, TOWER, SCENARIOS } from '../src/presets.js';
import { CONFIG } from '../src/config.js';
import { estimateDemand } from '../src/growth.js';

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

const PORT = Number(process.env.PORT || 8091);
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

const hasSki = existsSync(join(root, 'src', 'ski.js'));
const failures = [];
const timings = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const DONE = () => ['done', 'error'].includes(document.body.dataset.status);

function watchConsole(page, errors, allow) {
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const where = m.location()?.url || '';
    if (allow.some((re) => re.test(m.text()) || re.test(where))) return;
    errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
}

async function redrawTimes(page, label, n = 7) {
  const t = await page.evaluate(async (n) => {
    const d = window.__megacity.detail; const ts = [];
    for (let k = 0; k < n; k++) { const f = d.frames; d.redraw(); while (d.frames === f) await new Promise((r) => requestAnimationFrame(r)); ts.push(d.lastFrameMs); }
    ts.sort((a, b) => a - b);
    return { min: ts[0], median: ts[n >> 1], max: ts[n - 1], towers: d.lastTowerCount };
  }, n);
  timings.push({ label, ...t });
  console.log(`  ${label}: full redraw min ${t.min.toFixed(1)} / median ${t.median.toFixed(1)} / max ${t.max.toFixed(1)} ms, ${t.towers} towers`);
  return t;
}

async function run(vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}`);
  const mobile = vp.width < 700;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const errors = [];
  const allow = []; // console errors we cause on purpose (the blocked ski module)
  watchConsole(page, errors, allow);
  await page.goto(BASE);
  await page.waitForFunction(() => document.body.dataset.status === 'idle');
  await page.screenshot({ path: join(out, `${label}-0-empty.png`) });
  check(await page.isVisible('#emptyState'), 'empty state visible');
  check(/million people/.test(await page.textContent('#emptyText')), 'empty state names the population from the data module');
  const sheet = async (open) => {
    if (!mobile) return;
    const isOpen = await page.evaluate(() => document.getElementById('panel').dataset.open === 'true');
    if (isOpen !== open) { await page.click('#sheetToggle'); await page.waitForTimeout(350); }
  };
  const inPanel = async (sel) => { await sheet(true); await page.locator(sel).scrollIntoViewIfNeeded(); };

  // ---- theme toggle
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'day', 'daylight is the default look');
  await page.locator('.theme__opt:has(input[value=night])').click();
  check(await page.evaluate(() => document.documentElement.dataset.theme === 'night' && document.getElementById('map').classList.contains('map--night')), 'theme toggle switches to night');
  check(/t=night/.test(page.url()), 'night theme is written to the URL hash');
  await page.screenshot({ path: join(out, `${label}-0b-night-empty.png`) });
  await page.locator('.theme__opt:has(input[value=day])').click();
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'day' && !/t=night/.test(page.url()), 'theme toggle switches back to day');

  // ---- scenario chips
  const chips = await page.locator('#chips .chip').count();
  check(chips === 4, `four scenario chips (got ${chips})`);
  check(await page.evaluate(() => Number(document.getElementById('floors').value)) === 30, 'default average height is 30 floors');
  await inPanel('#chips');
  await page.locator('.chip:has(input[value=hh])').click();
  const hh = await page.evaluate(() => {
    const m = window.__megacity, fa = m.floorArea();
    return { mode: m.state.scenario.mode, households: fa.households, sqft: fa.sqftTotal, us: m.US.households, note: document.getElementById('scenarioNote').textContent, est: document.getElementById('estimate').textContent };
  });
  check(hh.mode === 'hh' && Math.abs(hh.households - hh.us) < 1 && Math.abs(hh.sqft - hh.us * 6500 * 1.21) < 1e6, `households scenario: ${(hh.households / 1e6).toFixed(1)} M households x 6,500 sq ft x 1.21 = ${(hh.sqft / 1e9).toFixed(1)} billion sq ft`);
  const chipText = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#chips .chip')].map((c) => [c.dataset.chip, [...c.querySelectorAll('.chip__v, .chip__u')].map((e) => e.textContent.trim())])));
  check(chipText.hh[0] === '6,500 sq ft per household' && chipText.hh[1] === '4,500 private + 2,000 shared', `household chip reads "${chipText.hh.join(' / ')}"`);
  check(chipText['4500'][0] === '4,500 sq ft' && chipText['4500'][1] === 'gross floor area per person' && chipText['1500'][1] === 'gross floor area per person', 'per-person chips are labelled "gross floor area per person"');
  const hhNote = await page.textContent('#scenarioNote [data-note=households]');
  check(/137\.1 million households/.test(hhNote) && /US Census Bureau, Table HH-1/.test(hhNote) && (await page.locator('#scenarioNote a[href*="census.gov"]').count()) === 1, `the Census household count is shown with its source: "${hhNote.replace(/\s+/g, ' ').trim()}"`);
  check(/4,500 sq ft of private home and 2,000 sq ft of shared space/.test(hh.note) && /21% for lifts, stairs, corridors and structure \(est\.\)/.test(hh.note), 'households note explains the budget and the 21% allowance');
  check(/households need about/.test(hh.est) && /km²/.test(hh.est), `estimate follows the scenario: "${hh.est.replace(/\s+/g, ' ').trim()}"`);
  // by hand: households x 6,500 sq ft x 1.21 / (floors x plate) = towers; land = (towers x 9,290.3 m2 + attraction land) / (1 - park share)
  {
    const HHS = SCENARIOS.find((x) => x.per === 'household');
    const sqft = US.households * HHS.sqft * CONFIG.people.circulationAllowance;
    const towers = sqft / (30 * TOWER.plateSqft);
    const attrKm2 = ATTRACTIONS.reduce((a, t) => a + t.simCount * t.footprintHa, 0) / 100;
    const land = ((towers * TOWER.landM2) / 1e6 + attrKm2) / (1 - 0.14);
    const fmtS = (n) => (n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('en-US') + 'M' : String(n));
    const want = `${fmtS(towers)} towers on ${Math.round(land).toLocaleString('en-US')} km²`;
    check(hh.est.replace(/\s+/g, ' ').includes(want), `hand arithmetic matches the estimate line: ${(sqft / 1e9).toFixed(1)} billion sq ft -> ${want} (attraction land ${attrKm2.toFixed(0)} km²)`);
    check(Math.abs(towers - 1437720) < 5 && Math.abs(land - 16180) < 2, `  = ${Math.round(towers).toLocaleString('en-US')} towers, ${Math.round(land).toLocaleString('en-US')} km²`);
  }
  check(/s=hh/.test(page.url()), 'households scenario is written to the URL hash');
  check((await page.locator('#scenarioNote a[href="homes.html"]').count()) === 1, 'households note links to the reference homes');
  await page.locator('.chip:has(input[value="1500"])').click();
  check(await page.evaluate(() => window.__megacity.state.scenario.sqft) === 1500 && /s=1500/.test(page.url()), '1,500 sq ft chip');
  await page.locator('#chips .chip:has(input[value=custom])').click();
  check(await page.isVisible('#sqftCustom'), 'custom chip shows the number field');
  await page.locator('.chip:has(input[value="4500"])').click();
  check(await page.evaluate(() => window.__megacity.state.scenario.sqft) === 4500 && !(await page.isVisible('#sqftCustom')), '4,500 sq ft chip');
  await page.locator('details.about > summary').scrollIntoViewIfNeeded();
  await page.locator('details.about > summary').click();
  const about = await page.textContent('#aboutBody');
  check(/Households\./.test(about) && /Table HH-1/.test(about) && /137\.1 million/.test(about), 'About the numbers cites the Census household count');
  check((await page.locator('#aboutBody a[href*="census.gov"]').count()) >= 2, 'About the numbers links to census.gov');
  check(/includes 21% for elevators, stairs and structure, est\./.test(await page.textContent('#aboutBody [data-about=allowance]')), 'About the numbers states the 21% allowance (est.)');
  // the reference city is credited in the sources list only
  const madrid = await page.evaluate(() => {
    const about = document.getElementById('aboutBody'), src = about.querySelector('.about__sources');
    const clone = document.getElementById('panel').cloneNode(true); clone.querySelector('.about__sources').remove();
    return { outside: /Madrid/.test(clone.textContent), inSources: /Madrid/.test(src.textContent), meta: /Madrid/.test(document.querySelector('meta[name=description]').content) };
  });
  check(!madrid.outside && madrid.inSources && !madrid.meta, 'the reference city is named only in the sources list of About the numbers');
  await page.locator('details.about > summary').click();
  await sheet(false);

  // ---- drop a pin and grow
  await page.evaluate(() => window.__megacity.map.setView([36.27, -121.81], 8, { animate: false }));
  if (mobile) await page.evaluate(() => document.getElementById('emptyDrop').click()); else await page.click('#emptyDrop');
  const box = await page.locator('#map').boundingBox();
  const px = !mobile ? box.x + (box.width + 400) / 2 : box.x + box.width / 2;
  const py = !mobile ? box.y + box.height / 2 : box.y + box.height * 0.3;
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
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const status = await page.evaluate(() => document.body.dataset.status);
  check(status === 'done', `generation finished (status ${status}) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (status !== 'done') console.log(await page.textContent('#errorBox'));
  await page.waitForTimeout(900);
  await page.evaluate(() => { document.getElementById('zoomHint').hidden = true; });
  await page.screenshot({ path: join(out, `${label}-2-overview.png`) });

  // ---- stats: every field present, with its unit
  await inPanel('#stats');
  await page.screenshot({ path: join(out, `${label}-2b-stats.png`) });
  const stats = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#statsGrid .stat')].map((el) => [el.dataset.stat, el.querySelector('dd').textContent.replace(/\s+/g, ' ').trim()])));
  const expect = {
    people: /(million|billion|,000)/, towers: /\d.*sq ft plates/, land: /km².*sq mi/, floors: /floors avg\..*floors tallest/,
    parks: /% of land.*km² of green/, access: /% est\..*Target \d+% \(walking\).*Straight-line: \d+% est\./, trees: /est\..*per km²/,
    floorarea: /trillion sq ft.*4,500 sq ft per person/,
    recreation: /km².*places/, waterfront: /km.*promenade/,
  };
  for (const [k, re] of Object.entries(expect)) check(re.test(stats[k] || ''), `stat "${k}" present with units: ${stats[k] || '(missing)'}`);
  const headline = await page.textContent('#statsHeadline');
  check(/size of|times|smaller|larger/.test(headline), `state comparison: "${headline}"`);
  const parkRows = await page.evaluate(() => [...document.querySelectorAll('#parksTable tbody tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()));
  check(parkRows.length >= 5 && parkRows.every((r) => /km²/.test(r)), `parks by class: ${parkRows.length} rows, areas in km²`);
  check(/Reference mix/.test(await page.textContent('#mixNote')) && (await page.locator('#mixNote a').getAttribute('href')) === 'docs/research/madrid-parks.md', 'the park mix note links the research');
  check(!/Madrid/.test(await page.evaluate(() => document.getElementById('stats').textContent + document.getElementById('legendSec').textContent)), 'no city is named in the stats card or the legend');
  // per-pin comparison in the breakdown and on the pin label
  const cmp = await page.evaluate(() => ({ row: document.querySelector('#statsPins .pin-stat__cmp')?.textContent || '', tip: document.querySelector('.pin-tip .pin-tip__cmp')?.textContent || '', meta: document.getElementById('statsMeta').textContent }));
  check(/size of|smaller|larger/i.test(cmp.row) && cmp.row.toLowerCase() === cmp.tip.toLowerCase(), `per-pin comparison in the breakdown and on the pin label: "${cmp.row}"`);
  check(/Pattern: garden city/.test(cmp.meta) && /Seed 1\b/.test(cmp.meta), 'stats footer names the settlement pattern and the seed');
  const bars = await page.evaluate(() => [...document.querySelectorAll('#tradeoffBars li')].map((li) => ({ t: li.textContent.replace(/\s+/g, ' ').trim(), cur: li.dataset.current })));
  check(bars.length >= 4 && bars.every((b) => /floors.*km²/.test(b.t)) && bars.filter((b) => b.cur === 'true').length === 1, `land-against-height bars: ${bars.map((b) => b.t).join(' | ')}`);
  check(/people at 4,500 sq ft of gross floor area each, 30-floor/.test(await page.textContent('#statsMeta')), 'stats footer states the scenario');

  // ---- attraction markers: glyphs in colour families, thinned by zoom, clear of the pin label
  const mk = () => page.evaluate(() => {
    const m = window.__megacity, box = m.map.getContainer().getBoundingClientRect();
    const tips = [...document.querySelectorAll('.pin-tip, .pin-icon')].map((e) => e.getBoundingClientRect());
    const shown = m.state.attrMarkers.filter((x) => m.map.hasLayer(x.marker));
    let overlap = 0, tooClose = 0, noGlyph = 0;
    const pts = shown.map((x) => { const el = x.marker.getElement().querySelector('.attr-marker'), r = el.getBoundingClientRect(); if (!el.querySelector('svg') || !el.dataset.family) noGlyph++; return { r, pri: x.pri }; });
    for (const p of pts) for (const t of tips) if (p.r.left < t.right && p.r.right > t.left && p.r.top < t.bottom && p.r.bottom > t.top) overlap++;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const a = pts[i].r, b = pts[j].r; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) tooClose++; }
    return { zoom: m.map.getZoom(), total: m.state.attrMarkers.length, shown: shown.length, minPri: Math.min(...pts.map((p) => p.pri)), size: pts[0] ? Math.round(pts[0].r.width) : 0, overlap, tooClose, noGlyph, families: new Set(shown.map((x) => x.marker.getElement().querySelector('.attr-marker').dataset.family)).size, tips: tips.length };
  });
  const far = await mk();
  check(far.zoom < 10 && far.shown > 0 && far.shown < far.total && far.minPri >= CONFIG.render.markerFarMinHa, `whole-city zoom ${far.zoom}: ${far.shown} of ${far.total} markers, only grounds of ${CONFIG.render.markerFarMinHa} ha or more`);
  check(far.noGlyph === 0 && far.families >= 2 && far.size <= 18, `markers are ${far.size} px glyph seals in ${far.families} colour families`);
  check(far.overlap === 0 && far.tooClose === 0 && far.tips >= 2, 'no marker overlaps the pin, its label or another marker');
  const c0 = await page.evaluate(() => { const m = window.__megacity.map; return { lat: m.getCenter().lat, lng: m.getCenter().lng, z: m.getZoom(), pin: window.__megacity.state.pins[0].marker.getLatLng() }; });
  await page.evaluate(({ pin }) => window.__megacity.map.setView([pin.lat, pin.lng], 11, { animate: false }), c0);
  await page.waitForTimeout(700);
  const mid = await mk();
  check(mid.size > far.size && mid.size <= 26 && mid.overlap === 0 && mid.tooClose === 0, `mid zoom 11: ${mid.size} px badges, none on the pin label or on each other`);
  await page.screenshot({ path: join(out, `${label}-2d-markers-z11.png`) });
  const allTypes = await page.evaluate(async () => {
    const m = window.__megacity, seen = new Set();
    // every kind of ground gets its marker by mid zoom: look around each one
    for (const x of m.state.attrMarkers) { if (seen.has(x.a.type)) continue; const ll = x.marker.getLatLng(); m.map.setView([ll.lat, ll.lng], 12, { animate: false }); await new Promise((r) => setTimeout(r, 60)); for (const y of m.state.attrMarkers) if (m.map.hasLayer(y.marker)) seen.add(y.a.type); }
    return { seen: seen.size, types: new Set(m.state.attrMarkers.map((x) => x.a.type)).size };
  });
  check(allTypes.seen === allTypes.types, `all ${allTypes.types} kinds of ground are marked at mid zoom`);
  await page.evaluate((c) => window.__megacity.map.setView([c.lat, c.lng], c.z, { animate: false }), c0);
  await page.waitForTimeout(500);

  // ---- recreation legend and filter
  await inPanel('#legendSec');
  const legend = await page.evaluate(() => [...document.querySelectorAll('#legendList .legend__btn')].map((b) => ({ type: b.dataset.type, count: Number(b.querySelector('.legend__count').firstChild.textContent.replace(/,/g, '')), svg: !!b.querySelector('svg') })));
  const nAttr = await page.evaluate(() => window.__megacity.state.attrMarkers.length);
  check(legend.length > 0 && legend.every((l) => l.svg && l.count > 0), `legend lists ${legend.length} kinds of recreation with glyphs and counts`);
  check(legend.reduce((a, l) => a + l.count, 0) === nAttr, `legend counts add up to the ${nAttr} markers`);
  check(/ha .*acres/.test(await page.textContent('#legendNote')), 'legend note gives the land in ha and acres');
  await page.screenshot({ path: join(out, `${label}-2c-legend.png`) });
  // markers are thinned by zoom, so count by kind among those on the map
  const onMap = (type) => page.evaluate((type) => { const m = window.__megacity; return m.state.attrMarkers.filter((x) => m.map.hasLayer(x.marker) && (!type || x.a.type === type)).length; }, type);
  const first = legend[0];
  const before = { all: await onMap(), mine: await onMap(first.type) };
  await page.locator(`.legend__btn[data-type="${first.type}"]`).click();
  check(before.mine > 0 && await page.getAttribute(`.legend__btn[data-type="${first.type}"]`, 'aria-pressed') === 'false' && (await onMap(first.type)) === 0 && (await onMap()) >= before.all - before.mine, `legend filter hides the "${first.type}" markers (${before.mine} on the map at this zoom)`);
  await page.locator(`.legend__btn[data-type="${first.type}"]`).click();
  check((await onMap(first.type)) === before.mine && (await onMap()) === before.all, 'legend filter shows them again');
  await page.click('#legendAll');
  check((await onMap()) === 0 && (await page.textContent('#legendAll')) === 'Show all', 'Hide all clears the markers');
  await page.click('#legendAll');
  check((await onMap()) === before.all, 'Show all restores them');
  await sheet(false);

  // ---- attraction card: open from the marker, close with Escape
  const target = await page.evaluate(() => {
    const m = window.__megacity;
    const e = m.state.attrMarkers.find((x) => !x.a.underground && x.a.areaHa > 100) || m.state.attrMarkers[0]; // the largest ground: never thinned out
    const ll = e.marker.getLatLng();
    return { idx: e.a.idx, name: e.a.name, lat: ll.lat, lon: ll.lng };
  });
  await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 13, { animate: false }), target);
  await page.waitForTimeout(700);
  await page.locator(`.attr-icon[data-attr="${target.idx}"]`).first().click();
  await page.waitForTimeout(300);
  check(await page.isVisible('#attrCard'), `attraction card opens from its marker (${target.name})`);
  const card = await page.textContent('#attrBody');
  check(card.includes(target.name) && /\d ha/.test(card) && /acres/.test(card), 'card shows the name and the footprint in ha and acres');
  check(/Real places like it/.test(card) && /Why not now/.test(card) && /(Closest count in the United States today|No national count)/.test(card), 'card shows references, why not now and the US count');
  check((await page.locator('#attrBody .acard__refs li').count()) >= 1 && !(await page.isVisible('#attrSki')), 'references listed; no mountain button on an ordinary attraction');
  await page.screenshot({ path: join(out, `${label}-5-card.png`) });
  await page.keyboard.press('Escape');
  check(!(await page.isVisible('#attrCard')), 'Escape closes the card');
  await page.locator(`.attr-icon[data-attr="${target.idx}"]`).first().click();
  await page.click('#attrClose');
  check(!(await page.isVisible('#attrCard')), 'the close button closes the card');

  // ---- ski hook: fallback when src/ski.js is missing, then the real module if it exists
  const skiIdx = await page.evaluate(() => { const e = window.__megacity.state.attrMarkers.find((x) => x.a.underground); return e ? e.a.idx : -1; });
  if (skiIdx < 0) check(false, 'an underground ski resort exists in the full-size city');
  else {
    const openSkiCard = () => page.evaluate((idx) => { const m = window.__megacity; const e = m.state.attrMarkers.find((x) => x.a.idx === idx); m.openAttraction(e.view, e.a); }, skiIdx);
    allow.push(/ski\.js/, /Failed to load resource.*404/);
    await page.route('**/src/ski.js*', (r) => r.fulfill({ status: 404, body: 'not found' }));
    await openSkiCard();
    check(await page.isVisible('#attrSki'), 'underground ski card has an "Open the mountain" button');
    const skiText = await page.textContent('#attrBody');
    check(/This city has \d+; matching today's US skier visits would take about \d+ resorts/.test(skiText), 'ski card says how many the city has and how many would match US skier visits');
    await page.locator('#attrSki').scrollIntoViewIfNeeded();
    await page.click('#attrSki');
    await page.waitForFunction(() => !document.getElementById('attrSkiStatus').hidden, null, { timeout: 15000 });
    check(!(await page.isVisible('#skiModal')) && (await page.isVisible('#attrCard')) && /not open yet/.test(await page.textContent('#attrSkiStatus')), 'missing ski module: the plain card stays, with a quiet note');
    await page.screenshot({ path: join(out, `${label}-6-ski-fallback.png`) });
    await page.unroute('**/src/ski.js*');
    await page.waitForTimeout(200);
    allow.length = 0;
    // a stand-in module checks the hook's contract without depending on the explorer
    await page.route('**/src/ski.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: `
      export function openSki({ attraction, container }) {
        window.__skiArgs = { name: attraction && attraction.name, type: attraction && attraction.type, hasContainer: container instanceof HTMLElement, id: container && container.id };
        container.innerHTML = '<p style="padding:20px">stand-in mountain</p><button id="skiInner1">one</button><button id="skiInner2">two</button>';
        return { destroy() { window.__skiDestroyed = true; } };
      }` }));
    await page.evaluate(() => window.__megacity.closeAttraction());
    await page.reload();
    await page.waitForFunction(DONE, null, { timeout: 300000 });
    await page.waitForTimeout(600);
    const skiIdx2 = await page.evaluate(() => window.__megacity.state.attrMarkers.find((x) => x.a.underground).a.idx);
    await page.evaluate((idx) => { const m = window.__megacity; const e = m.state.attrMarkers.find((x) => x.a.idx === idx); m.openAttraction(e.view, e.a); }, skiIdx2);
    await page.locator('#attrSki').scrollIntoViewIfNeeded();
    await page.click('#attrSki');
    await page.waitForSelector('#skiModal:not([hidden])', { timeout: 15000 });
    const args = await page.evaluate(() => window.__skiArgs);
    check(args && args.type === 'underground-ski' && args.hasContainer && args.id === 'skiStage', 'openSki({ attraction, container }) is called with the attraction and the stage');
    const geo = await page.evaluate(() => { const r = document.querySelector('.modal__sheet').getBoundingClientRect(); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; });
    check(mobile ? geo.w === geo.vw && geo.h === geo.vh : geo.w <= geo.vw && geo.h <= geo.vh && geo.w > 600, `mountain sheet fits the screen (${Math.round(geo.w)}x${Math.round(geo.h)} of ${geo.vw}x${geo.vh})`);
    check(await page.evaluate(() => document.getElementById('skiModal').contains(document.activeElement)), 'focus moves into the mountain sheet');
    for (let k = 0; k < 9; k++) await page.keyboard.press('Tab');
    const trapped = await page.evaluate(() => document.getElementById('skiModal').contains(document.activeElement));
    for (let k = 0; k < 5; k++) await page.keyboard.press('Shift+Tab');
    check(trapped && (await page.evaluate(() => document.getElementById('skiModal').contains(document.activeElement))), 'Tab and Shift+Tab stay inside the sheet (focus trap)');
    if (!mobile) {
      await page.click('#skiFull');
      const full = await page.evaluate(() => { const r = document.querySelector('.modal__sheet').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; });
      check(full, 'Full screen fills the window');
      await page.click('#skiFull');
    }
    await page.screenshot({ path: join(out, `${label}-6b-ski-open.png`) });
    await page.keyboard.press('Escape');
    check(!(await page.isVisible('#skiModal')) && (await page.evaluate(() => window.__skiDestroyed === true)), 'Escape closes the sheet and destroys the explorer');
    check(await page.evaluate(() => document.activeElement && document.activeElement.id === 'attrSki'), 'focus returns to the button that opened it');
    await page.keyboard.press('Escape');
    await page.unroute('**/src/ski.js*');
  }

  // ---- detail views and redraw times
  const ll = await page.evaluate(() => {
    const v = window.__megacity.state.views[0], r = v.result;
    let best = -1, bf = -1;
    for (let i = 0; i < r.w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    const p = v.attractionLatLng({ gx: (best % r.w) + 0.5, gy: Math.floor(best / r.w) + 0.5 });
    return { lat: p.lat, lon: p.lng };
  });
  for (const z of [12, 13, 14, 15, 16]) {
    await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...ll, z });
    await page.waitForTimeout(900);
    const t = z >= 13 ? await redrawTimes(page, `${label} day z${z}`) : null;
    if (z >= 14) check(t.towers > 0, `towers drawn at zoom ${z}`);
    await page.screenshot({ path: join(out, `${label}-3-z${z}.png`) });
  }
  // night look, same place
  await page.evaluate(() => window.__megacity.setTheme('night'));
  await page.waitForTimeout(900);
  for (const z of [14, 15]) {
    await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...ll, z });
    await page.waitForTimeout(700);
    await redrawTimes(page, `${label} night z${z}`, 5);
    await page.screenshot({ path: join(out, `${label}-3-night-z${z}.png`) });
  }
  await page.evaluate(() => window.__megacity.setTheme('day'));
  await page.waitForTimeout(600);

  // ---- inspector popup
  await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 14, { animate: false }), ll);
  await page.waitForTimeout(500);
  const c = !mobile ? { x: box.x + box.width / 2 + 60, y: box.y + box.height / 2 + 60 } : { x: box.x + box.width / 2 + 30, y: box.y + box.height * 0.3 };
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(400);
  check((await page.isVisible('.cell-pop')) || (await page.isVisible('#attrCard')), 'inspector opens on a map click');
  await page.screenshot({ path: join(out, `${label}-4-inspect.png`) });

  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

// The real ski explorer (src/ski.js) inside the host modal: opened from the marker with the
// keyboard, it must size to the sheet, scroll inside it, close cleanly and hand focus back.
async function runSki(vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}: the mountain sheet with the real explorer`);
  const mobile = vp.width < 700;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const errors = [];
  watchConsole(page, errors, hasSki ? [] : [/ski\.js/, /Failed to load resource.*404/]);
  // count listeners on window/document, intervals and animation frames, to catch leaks after close
  await page.addInitScript(() => {
    const live = new Map(); window.__listeners = live;
    for (const [name, t] of [['window', window], ['document', document]]) {
      const add = t.addEventListener.bind(t), rem = t.removeEventListener.bind(t);
      t.addEventListener = (type, fn, o) => { live.set(name + ':' + type, (live.get(name + ':' + type) || 0) + 1); return add(type, fn, o); };
      t.removeEventListener = (type, fn, o) => { live.set(name + ':' + type, (live.get(name + ':' + type) || 0) - 1); return rem(type, fn, o); };
    }
    const raf = window.requestAnimationFrame.bind(window); window.__raf = 0; window.requestAnimationFrame = (f) => { window.__raf++; return raf(f); };
    const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window); window.__iv = 0;
    window.setInterval = (...a) => { window.__iv++; return si(...a); }; window.clearInterval = (id) => { window.__iv--; return ci(id); };
  });
  await page.goto(`${BASE}#p=36.27,-121.81,100,Big+Sur&s=4500&f=30`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  await page.waitForTimeout(600);
  const snap = () => page.evaluate(() => ({ L: Object.fromEntries(window.__listeners), iv: window.__iv, head: document.head.childElementCount, body: document.body.childElementCount, cls: document.body.className, stage: document.getElementById('skiStage').childElementCount, sw: document.documentElement.scrollWidth }));
  const idx = await page.evaluate(() => { const m = window.__megacity; const e = m.state.attrMarkers.find((x) => x.a.underground); const ll = e.marker.getLatLng(); m.map.setView([ll.lat, ll.lng], 13, { animate: false }); return e.a.idx; });
  await page.waitForTimeout(900);
  if (mobile) await page.evaluate(() => { if (document.getElementById('panel').dataset.open === 'true') document.getElementById('sheetToggle').click(); });
  const before = await snap();
  const marker = page.locator(`.attr-icon[data-attr="${idx}"]`).first();
  check((await marker.count()) === 1, 'the underground ski marker is on the map at zoom 13');
  await marker.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  check(await page.isVisible('#attrCard'), 'Enter on the marker opens its card');
  const cardBox = await page.locator('#attrCard').boundingBox();
  check(cardBox.width <= vp.width && cardBox.x >= 0, `attraction card fits a ${vp.width} px screen`);
  await page.locator('#attrSki').scrollIntoViewIfNeeded();
  await page.click('#attrSki');
  if (!hasSki) {
    await page.waitForFunction(() => !document.getElementById('attrSkiStatus').hidden, null, { timeout: 15000 });
    check(!(await page.isVisible('#skiModal')), 'no ski module: the card stays as it is');
    await browser.close();
    return;
  }
  await page.waitForSelector('#skiModal:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(900);
  const geo = await page.evaluate(() => {
    const st = document.getElementById('skiStage'), sheet = document.querySelector('.modal__sheet').getBoundingClientRect(), root = st.firstElementChild, rr = root.getBoundingClientRect(), sr = st.getBoundingClientRect();
    return { w: sheet.width, h: sheet.height, vw: innerWidth, vh: innerHeight, kids: st.childElementCount, fills: Math.abs(rr.width - sr.width) < 2 && Math.abs(rr.height - sr.height) < 2,
      stageScroll: st.scrollHeight - st.clientHeight, inner: root.scrollHeight - root.clientHeight, hOverflow: Math.max(st.scrollWidth - st.clientWidth, root.scrollWidth - root.clientWidth), page: document.documentElement.scrollWidth, active: document.activeElement && document.activeElement.id };
  });
  check(geo.kids > 0, 'the explorer rendered into the stage');
  check(mobile ? geo.w === geo.vw && geo.h === geo.vh : geo.w <= geo.vw - 40 && geo.h <= geo.vh - 40 && geo.w > 700, `the sheet is sized to the screen (${Math.round(geo.w)}x${Math.round(geo.h)} of ${geo.vw}x${geo.vh})`);
  check(geo.fills && geo.stageScroll <= 1 && geo.inner > 500, `the explorer fills the stage and is the one scroller (${geo.inner} px to scroll, stage itself ${geo.stageScroll})`);
  check(geo.hOverflow <= 1 && geo.page <= geo.vw, 'nothing scrolls sideways');
  check(geo.active === 'skiClose', 'focus starts on the close button');
  const z0 = await page.evaluate(() => window.__megacity.map.getZoom());
  await page.mouse.move(vp.width / 2, vp.height * 0.6);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(350);
  const scrolled = await page.evaluate(() => document.getElementById('skiStage').firstElementChild.scrollTop);
  check(scrolled > 300 && (await page.evaluate(() => window.__megacity.map.getZoom())) === z0, `the wheel scrolls the explorer (${Math.round(scrolled)} px), not the map behind it`);
  await page.screenshot({ path: join(out, `${label}-ski-open.png`) });
  const during = await snap();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(!(await page.isVisible('#skiModal')) && (await page.isVisible('#attrCard')), 'Escape closes the mountain and leaves the card');
  check(await page.evaluate(() => document.activeElement && document.activeElement.id === 'attrSki'), 'focus returns to the button that opened it');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(!(await page.isVisible('#attrCard')) && (await page.evaluate((i) => document.activeElement && document.activeElement.dataset && document.activeElement.dataset.attr === String(i), idx)), 'a second Escape closes the card and focus returns to the marker');
  const r0 = await page.evaluate(() => window.__raf);
  await page.waitForTimeout(800);
  const after = await snap(), r1 = await page.evaluate(() => window.__raf);
  const leaked = Object.keys({ ...before.L, ...after.L }).filter((k) => (after.L[k] || 0) > (before.L[k] || 0));
  check(after.stage === 0 && !/modal-open/.test(after.cls) && after.body === before.body, 'after closing: the stage is empty and the page is as it was');
  check(leaked.length === 0 && after.iv <= before.iv && r1 - r0 <= 2, `no listeners, timers or animation frames are left running (${leaked.join(', ') || 'none'}; ${r1 - r0} frames in 0.8 s)`);
  // open and close again: the explorer's stylesheet is added once, not once per visit
  await page.evaluate((i) => { const m = window.__megacity; const e = m.state.attrMarkers.find((x) => x.a.idx === i); m.openAttraction(e.view, e.a); }, idx);
  await page.locator('#attrSki').scrollIntoViewIfNeeded();
  await page.click('#attrSki');
  await page.waitForSelector('#skiModal:not([hidden])', { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.click('#skiClose');
  await page.waitForTimeout(300);
  const again = await snap();
  check(!(await page.isVisible('#skiModal')) && again.stage === 0 && again.head === after.head && after.head - before.head <= 1, `a second visit adds nothing to the page (head: ${before.head} -> ${after.head} -> ${again.head} elements; the one extra is the explorer's stylesheet)`);
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

// Live controls: park share, park mix, seed, attraction density, tower spacing, allowance.
async function runLive() {
  console.log('\n== live controls (a 20-million city)');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  watchConsole(page, errors, []);
  await page.goto(`${BASE}#p=36.27,-121.81,100,Big+Sur&s=4500&f=30&pop=20000000`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const read = () => page.evaluate(() => {
    const m = window.__megacity, r = m.state.lastRun.results[0], T = r.stats.total;
    let hash = 0; for (let i = 0; i < r.kind.length; i += 7) hash = (hash * 31 + r.kind[i]) | 0;
    const tile = (id) => document.querySelector(`#statsGrid [data-stat=${id}] dd`)?.textContent.replace(/\s+/g, ' ').trim() || '';
    return { park: T.parkShare, land: T.landKm2, towers: T.towers, towerLand: T.towerLandKm2, attr: r.attractions.length, cls: Object.fromEntries(T.parksByClass.map((c) => [c.id, c.areaKm2])), hash, built: T.builtM2,
      tiles: { parks: tile('parks'), land: tile('land'), recreation: tile('recreation'), floorarea: tile('floorarea') }, meta: document.getElementById('statsMeta').textContent, url: location.hash,
      zoom: m.map.getZoom(), out: document.getElementById('parkOut').textContent, seed: m.state.scenario.seed, mixNote: document.getElementById('mixNote').textContent };
  });
  // a live control regrows the city by itself: wait for the run to start and finish
  const regrown = async (act) => {
    const n0 = await page.evaluate(() => window.__megacity.state.lastRun);
    await page.evaluate(() => { window.__run0 = window.__megacity.state.lastRun; });
    await act();
    await page.waitForFunction(() => window.__megacity.state.lastRun !== window.__run0 && document.body.dataset.status === 'done', null, { timeout: 300000 });
    await page.waitForTimeout(200);
    return read();
  };
  const setRange = (id, v) => page.evaluate(({ id, v }) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, { id, v });
  const base = await read();
  check((await page.locator('#park').getAttribute('min')) === '5' && (await page.locator('#park').getAttribute('max')) === '40' && base.out === '14%', 'park coverage slider: 5 to 40%, default 14%');
  check(Math.abs(base.park - 0.14) <= 0.015 && /14% of land/.test(base.tiles.parks), `park share at 14%: ${(base.park * 100).toFixed(1)}% built, tile "${base.tiles.parks}"`);
  await page.evaluate(() => window.__megacity.map.setZoom(10, { animate: false }));
  let prev = base;
  for (const pct of [8, 30]) {
    const r = await regrown(() => setRange('park', pct));
    check(Math.abs(r.park - pct / 100) <= 0.015 && new RegExp(`^${pct}% of land`).test(r.tiles.parks) && new RegExp(`k=${pct}\\b`).test(r.url), `park slider at ${pct}% regrows the city: ${(r.park * 100).toFixed(1)}% built, tile "${r.tiles.parks}"`);
    check(r.hash !== prev.hash && r.land !== prev.land, `  the city and its land change (${Math.round(prev.land)} -> ${Math.round(r.land)} km²)`);
    check(r.zoom === 10, '  the map stays where it was');
    prev = r;
  }
  prev = await regrown(() => setRange('park', 14));
  check(Math.abs(prev.land - base.land) < 1e-6 && prev.hash === base.hash, 'back at 14% the same city returns (deterministic)');
  // park mix chips
  check((await page.locator('#mixChips .chip:not([hidden])').count()) === CONFIG.parks.mixes.length, `${CONFIG.parks.mixes.length} named park mixes`);
  const small = await regrown(() => page.locator('#mixChips .chip:has(input[value=small])').click());
  check(small.cls.metropolitan === 0 && small.cls.neighborhood > 1.5 * base.cls.neighborhood && Math.abs(small.park - 0.14) <= 0.015 && /m=small/.test(small.url), `mix "many small parks": forest park ${base.cls.metropolitan.toFixed(1)} -> ${small.cls.metropolitan.toFixed(1)} km², neighborhood ${base.cls.neighborhood.toFixed(1)} -> ${small.cls.neighborhood.toFixed(1)} km², share still ${(small.park * 100).toFixed(1)}%`);
  check(/Park mix: many small parks/.test(small.mixNote), 'the stats note names the mix');
  const grand = await regrown(() => page.locator('#mixChips .chip:has(input[value=grand])').click());
  check(grand.cls.metropolitan > 1.2 * base.cls.metropolitan, `mix "few grand parks": forest park ${grand.cls.metropolitan.toFixed(1)} km²`);
  // advanced sliders: a custom mix
  await page.locator('#advanced > summary').click();
  const custom = await regrown(() => setRange('mix_linear', 50));
  const lin = (r) => r.cls.greenway + r.cls.promenade;
  check(lin(custom) > 1.5 * lin(grand) && /m=c:/.test(custom.url) && (await page.isVisible('[data-chip=mix-custom]')), `Advanced slider (greenways up): linear parks ${lin(grand).toFixed(1)} -> ${lin(custom).toFixed(1)} km², "Your own mix" chip appears`);
  const outs = await page.evaluate(() => [...document.querySelectorAll('#mixSliders output')].map((o) => parseFloat(o.textContent)));
  check(Math.abs(outs.reduce((a, b) => a + b, 0) - 100) <= 3, `the size sliders are rebalanced to 100% (${outs.join(' + ')})`);
  const refAgain = await regrown(() => page.locator('#mixChips .chip:has(input[value=reference])').click());
  check(refAgain.hash === base.hash && !/m=/.test(refAgain.url), 'the reference mix restores the first city');
  // seed
  const rolled = await regrown(() => page.click('#reroll'));
  check(rolled.seed !== 1 && rolled.hash !== base.hash && Math.abs(rolled.built - base.built) / base.built < 0.005 && Math.abs(rolled.park - 0.14) <= 0.015 && new RegExp(`sd=${rolled.seed}\\b`).test(rolled.url) && new RegExp(`Seed ${rolled.seed}\\b`).test(rolled.meta), `Reroll: seed ${rolled.seed} grows a different city with the same floor area and park share`);
  const seeded = await regrown(() => page.evaluate(() => { const el = document.getElementById('seed'); el.value = 1; el.dispatchEvent(new Event('change', { bubbles: true })); }));
  check(seeded.hash === base.hash, 'seed 1 gives the first city again');
  // attraction density
  const none = await regrown(() => page.selectOption('#density', 'none'));
  check(none.attr === 0 && none.land < base.land && /ad=none/.test(none.url), `grand recreation "None": ${base.attr} -> ${none.attr} places, land ${Math.round(base.land)} -> ${Math.round(none.land)} km²`);
  const dbl = await regrown(() => page.selectOption('#density', 'double'));
  check(dbl.attr > base.attr && dbl.land > base.land, `grand recreation "Double": ${dbl.attr} places`);
  await regrown(() => page.selectOption('#density', 'reference'));
  // tower spacing
  const wide = await regrown(() => setRange('landPer', 150000));
  check(Math.abs(wide.towerLand / base.towerLand - 1.5) < 0.02 && Math.abs(wide.towers - base.towers) / base.towers < 0.01 && /lt=150000/.test(wide.url), `land per tower 150,000 sq ft: tower land ${Math.round(base.towerLand)} -> ${Math.round(wide.towerLand)} km², same towers`);
  await regrown(() => setRange('landPer', 100000));
  // allowance (per-household scenario only)
  await page.locator('#chips').scrollIntoViewIfNeeded();
  await page.locator('.chip:has(input[value=hh])').click();
  await page.click('#genBtn');
  await page.waitForFunction(() => document.body.dataset.status === 'running');
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const hh = await read();
  check(/includes 21% for elevators, stairs and structure, est\./.test(hh.tiles.floorarea) && /households × 6,500 sq ft/.test(hh.tiles.floorarea), `households: the floor-area tile shows the allowance as its own line: "${hh.tiles.floorarea}"`);
  const hh0 = await regrown(() => setRange('circ', 100));
  check(Math.abs(hh.built / hh0.built - 1.21) < 0.01 && /includes 0% for elevators/.test(hh0.tiles.floorarea) && /ca=1\.00/.test(hh0.url), `allowance 0%: built floor area drops by the 21% (ratio ${(hh.built / hh0.built).toFixed(3)})`);
  const restored = await page.evaluate(() => window.__megacity.parseHash('#p=1,2,50,A;3,4,50,B&s=hh&k=22&m=c:10,20,20,10,30,10&sd=77&ad=double&lt=120000&ca=1.3&pt=garden-city;homestead'));
  check(restored.scenario.park === 22 && restored.scenario.mix === 'custom' && restored.scenario.mixW.metropolitan === 30 && restored.scenario.seed === 77 && restored.scenario.density === 'double' && restored.scenario.landSqft === 120000 && restored.scenario.circ === 1.3,
    'the link restores park share, mix, seed, density, spacing and allowance');
  check(restored.pins.length === 2 && restored.pins[0].pattern === 'garden-city' && restored.pins[1].pattern === 'garden-city', 'each pin carries a settlement pattern (unknown ids fall back to the garden city)');
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

async function runPreset() {
  console.log('\n== preset: Bay Area spillover (2 pins), households scenario at night');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  watchConsole(page, errors, []);
  await page.goto(`${BASE}#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=hh&f=40&t=night`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  check(await page.evaluate(() => document.body.dataset.status) === 'done', 'shared link auto-generates');
  check(await page.evaluate(() => window.__megacity.state.views.length) === 1, 'two close pins share one grid');
  const st = await page.evaluate(() => { const m = window.__megacity; return { theme: document.documentElement.dataset.theme, mode: m.state.scenario.mode, floors: m.state.scenario.floors, meta: document.getElementById('statsMeta').textContent, people: m.state.lastRun.results[0].stats.total.people, built: m.state.lastRun.results[0].stats.perSource.reduce((a, p) => a + p.builtM2, 0), want: m.floorArea().m2Total }; });
  check(st.theme === 'night' && st.mode === 'hh' && st.floors === 40, 'hash restores theme, households scenario and floors');
  check(/households at 6,500 sq ft each, plus 21% for elevators, stairs and structure \(est\.\)/.test(st.meta), `stats footer states the households scenario: "${st.meta}"`);
  // by hand, at this link's 40 floors: households x 6,500 x 1.21 / (40 x 25,000) towers;
  // land = (towers x 9,290.3 m2 + the attraction land the engine placed) / (1 - 0.14)
  {
    const HHS = SCENARIOS.find((x) => x.per === 'household');
    const sqft = US.households * HHS.sqft * CONFIG.people.circulationAllowance;
    const towers = sqft / (40 * TOWER.plateSqft);
    const ui = await page.evaluate(() => { const m = window.__megacity, T = m.state.lastRun.results[0].stats.total; const tile = (id) => document.querySelector(`#statsGrid [data-stat=${id}] .stat__v`).textContent.trim(); return { towers: T.towers, land: T.landKm2, attr: T.attractionKm2, park: T.parkShare, tTowers: tile('towers'), tLand: tile('land'), tArea: document.querySelector('#statsGrid [data-stat=floorarea] dd').textContent.replace(/\s+/g, ' ') }; });
    const land = ((towers * TOWER.landM2) / 1e6 + ui.attr) / (1 - 0.14);
    console.log(`   by hand: ${(sqft / 1e9).toFixed(1)} billion sq ft / (40 x 25,000) = ${Math.round(towers).toLocaleString('en-US')} towers; (${Math.round(towers * TOWER.landM2 / 1e6)} + ${ui.attr.toFixed(0)}) / 0.86 = ${Math.round(land).toLocaleString('en-US')} km²`);
    check(Math.abs(ui.towers - towers) / towers < 0.006 && ui.tTowers === `${(Math.round(towers / 1e5) / 10)}M`, `towers: by hand ${Math.round(towers).toLocaleString('en-US')}, engine ${Math.round(ui.towers).toLocaleString('en-US')}, tile "${ui.tTowers}"`);
    check(Math.abs(ui.land - land) / land < 0.01 && Math.abs(Number(ui.tLand.replace(/[^0-9]/g, '').slice(0, -1)) - land) / land < 0.01, `city land: by hand ${Math.round(land).toLocaleString('en-US')} km², engine ${Math.round(ui.land).toLocaleString('en-US')} km², tile "${ui.tLand}"`);
    check(/1\.08 trillion sq ft/.test(ui.tArea) && /137\.1 million households × 6,500 sq ft; includes 21% for elevators, stairs and structure, est\./.test(ui.tArea), `floor-area tile: "${ui.tArea.trim()}"`);
  }
  check(Math.abs(st.built - st.want) / st.want < 0.006, `households floor area is built (${(st.built / st.want * 100).toFixed(2)}% of ${(st.want / 0.09290304 / 1e9).toFixed(0)} billion sq ft)`);
  check(Math.abs(st.people - 341.8e6) / 341.8e6 < 0.01, `people housed are counted from the population (${(st.people / 1e6).toFixed(1)} M)`);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(out, 'preset-bay-overview.png') });
  const parsed = await page.evaluate(() => window.__megacity.parseHash('#p=37.77,-122.43,55,San+Jos%C3%A9;bad,,;10,20,45,A%2BB&s=1500&f=80&t=night'));
  check(parsed.pins.length === 2 && parsed.pins[0].name === 'San José' && parsed.pins[1].name === 'A+B' && parsed.scenario.sqft === 1500 && parsed.scenario.mode === '1500' && parsed.scenario.floors === 80 && parsed.theme === 'night', 'hash parsing round-trips names, scenario and theme');
  const parsed2 = await page.evaluate(() => window.__megacity.parseHash('#s=2750'));
  check(parsed2.scenario.mode === 'custom' && parsed2.scenario.sqft === 2750, 'a custom sq ft figure parses as the custom scenario');
  // Keyboard: focus the map and press Enter in drop mode.
  await page.click('#dropBtn');
  await page.focus('#map');
  await page.keyboard.press('Enter');
  check(await page.evaluate(() => window.__megacity.state.pins.length) === 3, 'keyboard drop adds a pin at the map center');
  // Three far-apart pins: three grids, three overlays.
  await page.evaluate(() => window.__megacity.applyPreset('coast-rockies-baja', true));
  await page.waitForFunction(() => document.body.dataset.status === 'running');
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  check(await page.evaluate(() => window.__megacity.state.views.length) === 3, 'three far pins grow three cities');
  check((await page.locator('#statsPins li').count()) === 3, 'per-pin breakdown lists three pins');
  // "about the size of" follows the split: one line for the total, one per pin, and on each pin's label
  const split = await page.evaluate(() => {
    const m = window.__megacity, per = m.state.lastRun.results.map((r) => r.stats.perSource[0]);
    return { head: document.getElementById('statsHeadline').textContent, rows: [...document.querySelectorAll('#statsPins .pin-stat__cmp')].map((e) => e.textContent), tips: [...document.querySelectorAll('.pin-tip')].map((e) => e.textContent),
      want: per.map((p) => m.compareArea(p.landKm2 / 2.589988).text), total: m.compareArea(m.state.lastRun.results.reduce((a, r) => a + r.stats.total.landKm2, 0) / 2.589988).text, patterns: m.state.lastRun.patterns, pins: m.state.pins.map((p) => p.pattern) };
  });
  check(split.head.toLowerCase() === split.total + '.', `headline compares the total: "${split.head}"`);
  check(split.rows.length === 3 && split.rows.every((r, i) => r.toLowerCase() === split.want[i]) && new Set(split.rows).size === 3 && split.rows.every((r) => r.toLowerCase() !== split.total), `each pin has its own comparison: ${split.rows.join(' | ')}`);
  check(split.tips.length === 3 && split.want.every((w) => split.tips.some((t) => t.includes(w) && /million people/.test(t))), `pin labels carry people and comparison: "${split.tips[0]}"`);
  check(split.patterns.length === 3 && split.patterns.every((p) => p === 'garden-city') && split.pins.every((p) => p === 'garden-city'), 'every pin and city carries the garden-city pattern through the run');
  // ---- merged pins at full population: the whole catalog is placed (was 120 of 175 on the coarser grid)
  await page.goto('about:blank');
  await page.goto(`${BASE}#p=37.77,-122.43,55,San+Francisco;37.34,-121.89,45,San+Jose&s=4500&f=30`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const catalog = ATTRACTIONS.reduce((a, t) => a + t.simCount, 0);
  const merged = await page.evaluate(() => { const m = window.__megacity, r = m.state.lastRun.results; return { views: r.length, n: r.reduce((a, x) => a + x.attractions.length, 0), markers: m.state.attrMarkers.length, tile: document.querySelector('#statsGrid [data-stat=recreation] dd').textContent.replace(/\s+/g, ' ').trim(), legend: [...document.querySelectorAll('#legendList .legend__count')].reduce((a, e) => a + Number(e.firstChild.textContent.replace(/,/g, '')), 0), kinds: document.querySelectorAll('#legendList .legend__btn').length, sub: document.getElementById('statsSub').textContent, cell: m.state.views[0].grid.cellSizeM[10] }; });
  check(merged.views === 1 && /2 pins/.test(merged.sub), 'the full-population merge preset grows one city from two pins');
  check(merged.n === catalog && merged.markers === catalog && merged.legend === catalog && merged.kinds === ATTRACTIONS.length, `merged city reports the catalog's total: ${merged.n} of ${catalog} places, ${merged.kinds} of ${ATTRACTIONS.length} kinds (cells of ${Math.round(merged.cell)} m)`);
  check(new RegExp(`${catalog} places`).test(merged.tile), `stats tile: "${merged.tile}"`);
  await page.evaluate(() => window.__megacity.setTheme('day'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, 'preset-split-overview.png') });
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

try {
  await ensureServer();
  const only = process.env.ONLY || '';
  if (!only || only === 'desktop') await run({ width: 1280, height: 800 }, 'desktop');
  if (!only || only === 'mobile') await run({ width: 390, height: 844 }, 'mobile');
  if (!only || only === 'ski') { await runSki({ width: 1280, height: 800 }, 'ski-desktop'); await runSki({ width: 390, height: 844 }, 'ski-mobile'); await runSki({ width: 360, height: 740 }, 'ski-narrow'); }
  if (!process.env.QUICK && (!only || only === 'live')) await runLive();
  if (!process.env.QUICK && (!only || only === 'preset')) await runPreset();
} finally {
  if (server) server.kill();
}
if (timings.length) {
  console.log('\nDetail redraw times (ms, headless, software canvas):');
  for (const t of timings) console.log(`  ${t.label.padEnd(22)} median ${t.median.toFixed(1).padStart(6)}  min ${t.min.toFixed(1).padStart(6)}  max ${t.max.toFixed(1).padStart(6)}  towers ${t.towers}`);
}
console.log(failures.length ? `\n${failures.length} FAILED` : '\nALL PASSED');
process.exit(failures.length ? 1 : 0);
