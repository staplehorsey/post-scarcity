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
import zlib from 'node:zlib';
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
  const dflt = await page.evaluate(() => ({ mode: window.__megacity.state.scenario.mode, checked: document.querySelector('input[name=sqft]:checked')?.value, first: document.querySelector('#chips .chip')?.dataset.chip, note: document.getElementById('scenarioNote').textContent, hash: location.hash, opts: (({ zoomSnap, zoomDelta, maxZoom }) => ({ zoomSnap, zoomDelta, maxZoom }))(window.__megacity.map.options), layers: document.querySelectorAll('.leaflet-control-layers').length }));
  check(dflt.mode === 'hh' && dflt.checked === 'hh' && dflt.first === 'hh' && /s=hh/.test(dflt.hash) && /21% for lifts, stairs, corridors and structure/.test(dflt.note), 'the per-household budget is the default scenario, first in the list, with its allowance line');
  check(dflt.opts.zoomSnap === 0.25 && dflt.opts.zoomDelta === 0.5 && dflt.opts.maxZoom === 19 && dflt.layers === 0, `fractional zoom to level 19 (snap ${dflt.opts.zoomSnap}); no layer switcher`);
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
  await page.evaluate(() => window.__megacity.layoutAttractionMarkers());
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
  await page.waitForTimeout(500); // the sheet and the first fit have settled
  await page.evaluate(() => window.__megacity.layoutAttractionMarkers()); // a fresh layout (fonts may have resized the pin label since the last one)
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
  for (const z of [11, 11.5, 12.25, 13, 13.5, 13.75, 14, 15, 16, 17, 18, 19]) {
    await page.evaluate(({ lat, lon, z }) => window.__megacity.map.setView([lat, lon], z, { animate: false }), { ...ll, z });
    await page.waitForTimeout(900);
    const t = await redrawTimes(page, `${label} day z${z}`, 5);
    if (z >= 13.5) check(t.towers > 0, `buildings drawn at zoom ${z}`);
    if (z === 12.25) check(await page.evaluate(() => window.__megacity.map.getZoom()) === 12.25, 'the map rests at fractional zooms (12.25)');
    await page.screenshot({ path: join(out, `${label}-3-z${z}.png`) });
  }
  // ---- one building: hover outlines it, a click opens its own card
  if (!mobile) {
    await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 16, { animate: false }), ll);
    await page.waitForTimeout(900);
    const pick = await page.evaluate(() => {
      const d = window.__megacity.detail, pk = d._picks[0], cx = 840, cy = 430;
      let b = -1, bd = 1e9;
      for (let q = 0; q < pk.n; q++) { const t = pk.chunks[pk.ci[q]].t; if (t[pk.off[q] + 14] === -1) continue; const dx = pk.x[q] - d._pad.x - cx, dy = pk.y[q] - d._pad.y - cy; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; b = q; } }
      const t = pk.chunks[pk.ci[b]].t, o = pk.off[b];
      const info = pk.city.buildingInfo(t, o);
      return { x: pk.x[b] - d._pad.x, y: pk.y[b] - d._pad.y - pk.h[b] * 0.6, id: info.id, floors: info.floors, people: info.people, households: info.households, heightM: info.heightM, district: info.district, type: info.type.label, n: pk.n, blockPeople: info.block.people };
    });
    await page.mouse.move(pick.x, pick.y);
    await page.waitForTimeout(250);
    const hov = await page.evaluate(() => { const d = window.__megacity.detail, c = d._hover, px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < px.length; i += 16) if (px[i]) n++; return { over: document.getElementById('map').classList.contains('is-over-building'), key: d._hoverKey, inked: n }; });
    check(hov.over && hov.key === pick.id && hov.inked > 20, `hover outlines one building (${pick.id}) of the ${pick.n} on screen`);
    await page.mouse.click(pick.x, pick.y);
    await page.waitForTimeout(500);
    const cardB = await page.evaluate(() => { const el = document.querySelector('.bcard'); return el ? { id: el.dataset.building, text: el.textContent.replace(/\s+/g, ' '), block: el.querySelector('[data-part=block]').textContent.replace(/\s+/g, ' ') } : null; });
    check(cardB && cardB.id === pick.id && cardB.text.includes(pick.type), `a click opens that building's card (${pick.type})`);
    const nf = (v) => Math.round(v).toLocaleString('en-US');
    check(cardB && cardB.text.includes(`${nf(pick.floors)} floors`) && cardB.text.includes(`${nf(pick.heightM)} m`) && cardB.text.includes(`${nf(pick.heightM * 3.28084)} ft`), `card: height in floors, m and ft (${nf(pick.floors)} floors, ${nf(pick.heightM)} m)`);
    check(cardB && cardB.text.includes(`${nf(pick.households)} households`) && cardB.text.includes(`${nf(pick.people)} people`) && Math.abs(pick.people - pick.floors * 25000 / 4500) < 1, `card: its own households and people (${nf(pick.households)} / ${nf(pick.people)} = ${pick.floors} floors x 25,000 sq ft / 4,500)`);
    check(cardB && /Ground floor/.test(cardB.text) && /Footprint/.test(cardB.text) && /Neighborhood/.test(cardB.text) && /Nearest large park/.test(cardB.text) && /To water/.test(cardB.text) && /Elevation/.test(cardB.text), 'card: footprint, ground floor, neighborhood, nearest park, water, elevation');
    check(cardB && /^This block \(one \d+ m map cell, all its buildings together\)/.test(cardB.block.trim()) && pick.people < pick.blockPeople, 'cell totals appear only as "This block", clearly labelled');
    await page.screenshot({ path: join(out, `${label}-4b-building-card.png`) });
    await page.evaluate(() => window.__megacity.map.closePopup());
    // people in the buildings add up to the engine's people for the same cells
    const sum = await page.evaluate(() => {
      const v = window.__megacity.state.views[0], r = v.result, w = r.w;
      let best = 0, bf = -1; for (let i = 0; i < w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
      const out = [];
      for (const [dx, dy, half] of [[0, 0, 20], [35, 30, 20], [-45, 15, 20]]) {
        const cx = (best % w) + dx, cy = ((best / w) | 0) + dy; let eng = 0;
        for (let y = cy - half; y <= cy + half; y++) for (let x = cx - half; x <= cx + half; x++) { const i = y * w + x; if (r.kind[i] === 1) eng += (r.towers[i] * r.floors[i] * v.platefM2) / (v.sqftPerPerson * 0.09290304); }
        const bs = v.buildingsInCells(cx - half, cy - half, cx + half, cy + half); let ppl = 0; const ids = new Set();
        for (const { t, o } of bs) { const b = v.buildingInfo(t, o); ppl += b.people; ids.add(b.id); }
        out.push({ eng, ppl, n: bs.length, unique: ids.size });
      }
      return out;
    });
    for (const sm of sum) check(sm.eng > 0 && Math.abs(sm.ppl / sm.eng - 1) <= 0.02 && sm.unique === sm.n, `people in ${sm.n} buildings over 41 x 41 cells: ${nf(sm.ppl)} vs the engine's ${nf(sm.eng)} (${((sm.ppl / sm.eng - 1) * 100).toFixed(2)}%); ids are unique`);
    // walk around: one flight down to street level, then the arrow keys pan
    await page.evaluate(() => window.__megacity.map.setView(window.__megacity.state.pins[0].marker.getLatLng(), 9, { animate: false }));
    await page.waitForTimeout(600);
    await inPanel('#walkBtn');
    await page.click('#walkBtn');
    await page.waitForFunction(() => window.__megacity.map.getZoom() === window.__megacity.CONFIG.render.streetZoom, null, { timeout: 30000 });
    await page.waitForTimeout(900);
    const c1 = await page.evaluate(() => ({ lng: window.__megacity.map.getCenter().lng, focus: document.activeElement === window.__megacity.map.getContainer(), n: window.__megacity.detail.lastTowerCount }));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
    const c2 = await page.evaluate(() => window.__megacity.map.getCenter().lng);
    check(c1.focus && c1.n > 0 && c2 > c1.lng, `Walk around flies to street level (zoom 17.5, ${c1.n} buildings in view); the arrow keys walk`);
    await page.screenshot({ path: join(out, `${label}-4c-street.png`) });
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
  check((await page.isVisible('.cell-pop')) || (await page.isVisible('#attrCard')), 'a map click opens a card (building, block or attraction)');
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
      stageScroll: st.scrollHeight - st.clientHeight, inner: root.scrollHeight - root.clientHeight, canvases: root.querySelectorAll('canvas').length, rootOverflow: getComputedStyle(root).overflowY, hOverflow: Math.max(st.scrollWidth - st.clientWidth, root.scrollWidth - root.clientWidth), page: document.documentElement.scrollWidth, active: document.activeElement && document.activeElement.id };
  });
  check(geo.kids > 0, 'the explorer rendered into the stage');
  check(mobile ? geo.w === geo.vw && geo.h === geo.vh : geo.w <= geo.vw - 40 && geo.h <= geo.vh - 40 && geo.w > 700, `the sheet is sized to the screen (${Math.round(geo.w)}x${Math.round(geo.h)} of ${geo.vw}x${geo.vh})`);
  // the explorer is either one scrolling page or a full-stage scene; either way it fills the stage and the stage itself never scrolls
  check(geo.fills && geo.stageScroll <= 1 && (geo.inner > 500 || (geo.inner <= 1 && geo.canvases > 0)), `the explorer fills the stage, which does not scroll itself (${geo.inner > 1 ? geo.inner + ' px of page to scroll inside' : 'a full-stage scene with ' + geo.canvases + ' canvas'})`);
  check(geo.hOverflow <= 1 && geo.page <= geo.vw, 'nothing scrolls sideways');
  check(geo.active === 'skiClose', 'focus starts on the close button');
  const z0 = await page.evaluate(() => window.__megacity.map.getZoom());
  await page.mouse.move(vp.width / 2, vp.height * 0.6);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(350);
  const scrolled = await page.evaluate(() => document.getElementById('skiStage').firstElementChild.scrollTop);
  check((geo.inner > 500 ? scrolled > 300 : true) && (await page.evaluate(() => window.__megacity.map.getZoom())) === z0 && (await page.evaluate(() => document.documentElement.scrollTop + document.body.scrollTop)) === 0, `the wheel goes to the explorer (${geo.inner > 500 ? Math.round(scrolled) + ' px scrolled' : 'its own scene'}), not to the map or the page behind it`);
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
  await page.waitForTimeout(900); // let the first fit settle
  await page.evaluate(() => window.__megacity.map.setZoom(10, { animate: false }));
  await page.waitForTimeout(300);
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

// Real mode (no ?synthetic=1) against mocked Terrarium tiles: the base map is our own relief,
// nothing is requested from imagery or map hosts, and a city grows on the mocked terrain.
function pngRGBA(rgba, w, h) {
  const crc32 = (buf) => { let crc = ~0; for (let n = 0; n < buf.length; n++) { let c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return ~crc >>> 0; };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}
function mockElevation(u, v) { // a made-up world: a broad land mass with hills, sea around it, one level lake
  const dx = (u - 0.1625) * 900, dy = (v - 0.3905) * 900; // centred near 36.3 N, 121.5 W
  const rr = Math.hypot(dx, dy);
  let e = 900 * (1 - rr / 2.2) + 260 * Math.sin(dx * 9) * Math.cos(dy * 7) + 120 * Math.sin(dx * 31 + dy * 17);
  if (Math.hypot(dx - 0.35, dy + 0.2) < 0.09) e = 310; // a lake
  return e;
}
async function runRelief() {
  console.log('\n== relief base map (real mode, mocked elevation tiles)');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  watchConsole(page, errors, []);
  const hosts = new Set(); let maxZ = 0, served = 0;
  page.on('request', (r) => { try { const h = new URL(r.url()).hostname; if (h !== 'localhost') hosts.add(h); } catch {} });
  await page.route('**/elevation-tiles-prod/terrarium/**', (route) => {
    const m = route.request().url().match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png/), z = +m[1], x = +m[2], y = +m[3], n = 2 ** z;
    maxZ = Math.max(maxZ, z); served++;
    const rgba = Buffer.alloc(256 * 256 * 4);
    for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) { const e = mockElevation((x + (px + 0.5) / 256) / n, (y + (py + 0.5) / 256) / n) + 32768, o = (py * 256 + px) * 4; rgba[o] = Math.floor(e / 256); rgba[o + 1] = Math.floor(e) % 256; rgba[o + 2] = Math.floor((e - Math.floor(e)) * 256); rgba[o + 3] = 255; }
    route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: pngRGBA(rgba, 256, 256) });
  });
  await page.goto(`http://localhost:${PORT}/tests/local.html`);
  await page.waitForFunction(() => document.body.dataset.status === 'idle');
  await page.evaluate(() => window.__megacity.map.setView([36.3, -121.5], 8, { animate: false }));
  await page.waitForFunction(() => window.__megacity.relief && window.__megacity.relief.loaded >= 8, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const tileStats = () => page.evaluate(() => {
    let land = 0, sea = 0, n = 0, lum = 0;
    for (const c of document.querySelectorAll('.relief-layer canvas')) { const d = c.getContext('2d').getImageData(0, 0, 256, 256).data; for (let i = 0; i < d.length; i += 4 * 97) { n++; lum += d[i] + d[i + 1] + d[i + 2]; if (d[i + 2] > d[i] + 25) sea++; else land++; } }
    return { land, sea, n, lum: lum / (3 * n), tiles: document.querySelectorAll('.relief-layer canvas').length };
  });
  const day = await tileStats();
  const ui = await page.evaluate(() => ({ switcher: document.querySelectorAll('.leaflet-control-layers').length, imgs: document.querySelectorAll('.leaflet-tile-pane img').length, attrib: document.querySelector('.leaflet-control-attribution').textContent, credits: document.querySelector('.credits').textContent }));
  check(day.tiles >= 8 && day.land > 50 && day.sea > 50, `the base map is shaded on canvas tiles: ${day.tiles} tiles, land and sea both drawn`);
  check(ui.switcher === 0 && ui.imgs === 0, 'no layer switcher and no image tiles');
  check(/^Leaflet \| Elevation: AWS Terrain Tiles/.test(ui.attrib.trim()) && !/Esri|CARTO|OpenStreetMap|OpenTopoMap|Maxar/i.test(ui.attrib + ui.credits), `attribution credits the elevation data only: "${ui.attrib.trim()}"`);
  await page.screenshot({ path: join(out, 'relief-1-day-z8.png') });
  await page.evaluate(() => window.__megacity.map.setView([36.3, -121.5], 14.5, { animate: false }));
  await page.waitForTimeout(2500);
  check(maxZ <= CONFIG.relief.nativeZoom, `at zoom 14.5 no elevation tile deeper than zoom ${CONFIG.relief.nativeZoom} is requested (deepest ${maxZ}); closer views are resampled`);
  await page.screenshot({ path: join(out, 'relief-2-day-z14.png') });
  await page.evaluate(() => { window.__megacity.map.setView([36.3, -121.5], 8, { animate: false }); window.__megacity.setTheme('night'); });
  await page.waitForTimeout(2500);
  const night = await tileStats();
  check(night.lum < day.lum * 0.5, `the night look redraws the relief dark (mean ${day.lum.toFixed(0)} -> ${night.lum.toFixed(0)})`);
  await page.screenshot({ path: join(out, 'relief-3-night.png') });
  await page.evaluate(() => window.__megacity.setTheme('day'));
  // grow a small city on it: the real terrain loader, the worker and the water-only overlay
  await page.evaluate(() => { const m = window.__megacity; m.state.scenario.population = 2e6; document.getElementById('population').value = '2,000,000'; m.addPin({ lat: 36.3, lon: -121.5, name: 'Mockton' }); m.generate(); });
  await page.waitForFunction(() => document.body.dataset.status === 'running');
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const grown = await page.evaluate(() => { const m = window.__megacity; return { status: document.body.dataset.status, err: document.getElementById('errorBox').textContent, land: m.state.lastRun?.results[0].stats.total.landKm2, source: m.state.views[0]?.grid.meta?.source, terrain: document.querySelectorAll('.terrain-overlay').length, head: document.getElementById('statsHeadline').textContent }; });
  check(grown.status === 'done' && grown.land > 20 && grown.source === 'terrarium' && grown.terrain === 1, `a city grows on the relief map from the same tiles (${grown.land ? grown.land.toFixed(0) : '?'} km²; "${grown.head}")${grown.err ? ' ' + grown.err : ''}`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, 'relief-4-city.png') });
  const bad = [...hosts].filter((h) => /arcgis|carto|opentopomap|openstreetmap|tile\./i.test(h));
  check(bad.length === 0 && [...hosts].every((h) => h === 's3.amazonaws.com'), `the only outside host contacted is the elevation tile host (${[...hosts].join(', ') || 'none'}); ${served} tiles served`);
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

// Cache-busting, the theme rule, the skyline setting and the densest block by day and by night.
async function runBuild() {
  console.log('\n== build version, theme, skyline, the densest block');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  watchConsole(page, errors, []);
  let urls = [];
  page.on('request', (r) => { if (/\/src\//.test(r.url())) urls.push(r.url()); });
  const HASH = '#p=36.27,-121.81,100,Big+Sur&f=30&pop=40000000';
  await page.goto(`${BASE}${HASH}`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  await page.waitForTimeout(900);
  const build = await page.evaluate(() => ({ b: window.__megacity.BUILD, meta: document.querySelector('meta[http-equiv="Cache-Control"]')?.content, about: document.querySelector('.about__build')?.textContent, map: !!document.querySelector('script[type=importmap]') }));
  const own = (list) => list.filter((u) => /\/src\/[^?]*\.(js|css)/.test(u) && !/vendor|homes|ski\.css/.test(u));
  const unversioned = (list, b) => own(list).filter((u) => !u.endsWith(`?v=${b}`) && !/\/src\/(worker|growth|geo|config|presets|data\/madrid|data\/attractions)\.js$/.test(u));
  check(build.b && build.b !== 'dev' && build.meta === 'no-cache' && build.about === `Build ${build.b}` && build.map, `build ${build.b}: no-cache page, import map, version shown in About the numbers`);
  check(own(urls).length >= 12 && unversioned(urls, build.b).length === 0, `the stylesheet, the entry and every module the page imports carry ?v=${build.b} (${own(urls).length} requests${unversioned(urls, build.b).length ? '; not: ' + unversioned(urls, build.b).join(', ') : ''})`);
  check(urls.some((u) => u.endsWith(`worker.js?v=${build.b}`)), 'the worker is started from a versioned URL');
  const reloads = urls.filter((u) => /\/src\/(growth|geo|config|presets)\.js$/.test(u)).length;
  check(reloads >= 4 && (await page.evaluate(() => localStorage.getItem('megacity-build'))) === build.b, `a new build re-fetches the worker's modules past the cache once (${reloads} plain requests), then remembers the build`);
  // a different BUILD in the page forces a fresh load of everything
  urls = [];
  await page.route('**/tests/local.html*', async (route) => { const res = await route.fetch(); route.fulfill({ response: res, body: (await res.text()).replace(`'${build.b}'`, "'next-build'") }); });
  await page.goto('about:blank');
  await page.goto(`${BASE}${HASH}&t=night`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  const b2 = await page.evaluate(() => window.__megacity.BUILD);
  check(b2 === 'next-build' && own(urls).length >= 12 && unversioned(urls, 'next-build').length === 0 && urls.filter((u) => /\/src\/(growth|geo)\.js$/.test(u)).length >= 2, 'changing BUILD changes every URL: nothing of the old build can be served from cache');
  // theme: day unless the link or the toggle says otherwise; nothing else changes it
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'night' && /t=night/.test(page.url()), 'a link with t=night opens in the night look');
  await page.unroute('**/tests/local.html*');
  await page.goto('about:blank');
  // failing elevation tiles (real mode) must not switch the look
  await page.route('**/elevation-tiles-prod/**', (r) => r.abort());
  const errs2 = [];
  const p2 = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await p2.route('**/elevation-tiles-prod/**', (r) => r.abort());
  await p2.goto(`http://localhost:${PORT}/tests/local.html`);
  await p2.waitForFunction(() => document.body.dataset.status === 'idle');
  await p2.waitForTimeout(2500);
  check(await p2.evaluate(() => document.documentElement.dataset.theme === 'day' && window.__megacity.relief.failed > 0 && !/t=night/.test(location.hash)), 'with every base-map tile failing the look stays day: only the toggle changes the theme');
  await p2.close();
  await page.goto(`${BASE}${HASH}`);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  check(await page.evaluate(() => document.documentElement.dataset.theme) === 'day', 'day is the default look');
  await page.waitForTimeout(900); // the fit after growing has settled
  // skyline: gentle by default; the densest block shows ground by day and by night
  const sky = await page.evaluate(() => { const m = window.__megacity, T = m.state.lastRun.results[0].stats.total; return { sel: document.getElementById('skyline').value, max: T.maxFloors, mean: T.meanFloors, opts: [...document.getElementById('skyline').options].map((o) => o.value).join(',') }; });
  check(sky.sel === 'gentle' && sky.opts === 'gentle,varied,dramatic' && sky.max <= 60 && Math.abs(sky.mean - 30) < 1.5, `skyline "gentle" by default: tallest block averages ${sky.max} floors at a mean of ${sky.mean.toFixed(1)}`);
  const dense = await page.evaluate(() => {
    const m = window.__megacity, v = m.state.views[0], r = v.result; let best = 0, bf = -1;
    for (let i = 0; i < r.w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    const p = v.attractionLatLng({ gx: (best % r.w) + 0.5, gy: Math.floor(best / r.w) + 0.5 });
    return { lat: p.lat, lon: p.lng };
  });
  const look = async (name) => {
    await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 16, { animate: false }), dense);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(out, `dense-${name}-z16.png`) });
    return page.evaluate(() => {
      const d = window.__megacity.detail, c = d._canvas, px = c.getContext('2d').getImageData(c.width * 0.4, c.height * 0.25, c.width * 0.45, c.height * 0.5).data;
      let n = 0, green = 0, black = 0, lum = 0;
      for (let i = 0; i < px.length; i += 4 * 7) { n++; const R = px[i], G = px[i + 1], B = px[i + 2], L = (R + G + B) / 3; lum += L; if (G > R + 6 && G > B + 6) green++; if (L < 24) black++; }
      // gaps between neighbouring buildings (wings left out), from the same records the picture is drawn from
      const pk = d._picks[0]; let touching = 0, pairs = 0, minGap = 1e9, tallest = 0;
      const mine = []; for (let q = 0; q < pk.n; q++) { const t = pk.chunks[pk.ci[q]].t, o = pk.off[q]; if (t[o + 14] !== -1) { mine.push({ x: t[o], y: t[o + 1], r: Math.max(t[o + 3], t[o + 4]), f: t[o + 5], cm: pk.chunks[pk.ci[q]].cellM }); tallest = Math.max(tallest, t[o + 5]); } }
      for (let a = 0; a < mine.length; a++) for (let b = a + 1; b < mine.length; b++) { const dist = Math.hypot(mine[a].x - mine[b].x, mine[a].y - mine[b].y) * mine[a].cm; if (dist > 140) continue; pairs++; const gap = dist - mine[a].r - mine[b].r; if (gap < minGap) minGap = gap; if (gap < 4) touching++; }
      return { green: green / n, black: black / n, lum: lum / n, buildings: mine.length, pairs, touching, minGap, tallest };
    });
  };
  const dayL = await look('day');
  check(dayL.buildings > 100 && dayL.green > 0.3 && dayL.touching / Math.max(1, dayL.pairs) < 0.03, `densest block by day: ${dayL.buildings} buildings, tallest ${dayL.tallest} floors, ${(dayL.green * 100).toFixed(0)}% of the view planted, ${dayL.touching} of ${dayL.pairs} neighbouring pairs closer than 4 m`);
  await page.evaluate(() => window.__megacity.setTheme('night'));
  await page.waitForTimeout(900);
  const nightL = await look('night');
  check(nightL.green > 0.18 && nightL.black < 0.05 && nightL.lum > 38 && nightL.lum < 150, `the same block by night: ${(nightL.green * 100).toFixed(0)}% of the view planted, ${(nightL.black * 100).toFixed(1)}% near-black, mean brightness ${nightL.lum.toFixed(0)} of 255 (moonlit, not black slabs, not a carpet of light)`);
  check(/t=night/.test(page.url()), 'the toggle\'s choice is kept in the link');
  await page.evaluate(() => window.__megacity.setTheme('day'));
  await page.waitForTimeout(600);
  // ---- no flash: through a zoom animation the city stays on screen, frame by frame
  for (const [z0, z1] of [[9.5, 11], [12.75, 14], [15, 16.5], [16, 14.5]]) {
    await page.evaluate(({ dense, z0 }) => window.__megacity.map.setView([dense.lat, dense.lon], z0, { animate: false }), { dense, z0 });
    await page.waitForTimeout(1000);
    const frames = await page.evaluate(({ z1 }) => new Promise((resolve) => {
      const m = window.__megacity, d = m.detail, c = d._canvas, box = m.map.getContainer().getBoundingClientRect();
      const probes = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) probes.push([box.left + box.width / 2 + a * 14, box.top + box.height / 2 + b * 14]); // 25 points around the densest block
      let baseline = -1;
      const out = { frames: 0, bare: 0, hidden: 0, scales: new Set() };
      let done = false;
      m.map.once('zoomend', () => { done = true; });
      const tick = () => {
        out.frames++;
        const r = c.getBoundingClientRect(), vis = getComputedStyle(c).visibility !== 'hidden' && r.width > 0;
        if (!vis) out.hidden++;
        else {
          out.scales.add((r.width / c.offsetWidth).toFixed(2));
          const ctx = c.getContext('2d');
          let city = 0;
          for (const [X, Y] of probes) { // the canvas pixel now under this screen point
            const cx = Math.round(((X - r.left) / r.width) * c.width), cy = Math.round(((Y - r.top) / r.height) * c.height);
            if (cx >= 0 && cy >= 0 && cx < c.width && cy < c.height && ctx.getImageData(cx, cy, 1, 1).data[3] >= 200) city++;
          }
          // the first frame sets the baseline (a few probes may sit on a pond or an unbuilt slope)
          if (baseline < 0) baseline = city; else if (city < baseline - 4 || city < 15) out.bare++;
        }
        if (done) resolve({ frames: out.frames, bare: out.bare, hidden: out.hidden, scales: out.scales.size }); else requestAnimationFrame(tick);
      };
      m.map.setZoom(z1, { animate: true });
      requestAnimationFrame(tick);
    }), { z1 });
    frames.backstop = await page.evaluate(() => { const el = document.querySelector('.city-backstop'); return !!el && getComputedStyle(el).visibility !== 'hidden'; });
    check(frames.frames >= 4 && frames.hidden === 0 && frames.bare === 0 && frames.scales >= 2 && frames.backstop, `zoom ${z0} -> ${z1}: ${frames.frames} frames sampled mid-animation, the city canvas is never hidden and the probes inside the city stay city pixels (${frames.bare} frames with bare ground); the raster backstop lies under it: ${frames.backstop}`);
  }
  // ---- nothing clips: footprints against footprints, lanes, parks, water and recreation grounds
  const clip = await page.evaluate(() => {
    const m = window.__megacity, v = m.state.views[0], r = v.result, w = r.w, h = r.h; v.blockSetup();
    const CS = v.chunkSpan, TREC = 16, laneHalf = m.CONFIG.render.laneWidthM / 2;
    let best = 0, bf = -1; for (let i = 0; i < w * h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    const c0x = Math.floor((best % w) / CS), c0y = Math.floor(((best / w) | 0) / CS);
    const corners = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, q]) => [b.x + u * b.hu * b.ca - q * b.hv * b.sa, b.y + u * b.hu * b.sa + q * b.hv * b.ca]);
    const sat = (A, B) => { // rotated rectangles, metres
      for (const P of [A, B]) for (let k = 0; k < 2; k++) {
        const ax = k ? -P.sa : P.ca, ay = k ? P.ca : P.sa;
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const [x, y] of corners(A)) { const t = x * ax + y * ay; a0 = Math.min(a0, t); a1 = Math.max(a1, t); }
        for (const [x, y] of corners(B)) { const t = x * ax + y * ay; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
        if (a1 <= b0 || b1 <= a0) return false;
      }
      return true;
    };
    const out = { chunks: 0, buildings: 0, bb: 0, lane: 0, land: 0, pairs: 0, lanePts: 0 };
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-2, 1], [3, -2], [-4, -3], [5, 4], [2, 6], [-6, 2], [7, -5], [-3, 7], [9, 1]]) {
      const ch = v.getChunk(c0x + dx, c0y + dy), t = ch.t, cm = ch.cellM;
      if (!ch.n) continue;
      out.chunks++;
      const B = [];
      for (let o = 0; o < t.length; o += TREC) B.push({ x: t[o] * cm, y: t[o + 1] * cm, gx: t[o], gy: t[o + 1], ca: Math.cos(t[o + 2]), sa: Math.sin(t[o + 2]), hu: t[o + 3], hv: t[o + 4], round: t[o + 6] === 3, wing: t[o + 14] === -1, o });
      out.buildings += B.length;
      for (let a = 0; a < B.length; a++) {
        const A = B[a];
        for (let b = a + 1; b < B.length; b++) {
          const C = B[b];
          if (Math.abs(A.x - C.x) > 160 || Math.abs(A.y - C.y) > 160) continue;
          if ((C.wing && C.o === A.o + TREC) ) continue; // a building and its own wing touch by design
          out.pairs++;
          if (A.round && C.round ? Math.hypot(A.x - C.x, A.y - C.y) < A.hu + C.hu : sat(A, C)) out.bb++;
        }
        // land use under the footprint: all four corners and the centre on building land
        for (const [x, y] of [...corners(A), [A.x, A.y]]) { const gx = x / cm, gy = y / cm; if (gx < 0 || gy < 0 || gx >= w || gy >= h || r.kind[(gy | 0) * w + (gx | 0)] !== 1 || v.grid.water[(gy | 0) * w + (gx | 0)]) { out.land++; break; } }
      }
      // lanes and footpaths: points every few metres along each, against every footprint grown by half a lane
      const ln = ch.l;
      for (let o = 0; o < ln.length;) {
        const type = ln[o], np = ln[o + 1], base = o + 2; o = base + np * 2;
        if (type === 2) continue;
        for (let j = 0; j < np - 1; j++) {
          const x0 = ln[base + j * 2] * cm, y0 = ln[base + j * 2 + 1] * cm, x1 = ln[base + j * 2 + 2] * cm, y1 = ln[base + j * 2 + 3] * cm;
          const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
          for (let q = 0; q <= n; q++) {
            const px = x0 + ((x1 - x0) * q) / n, py = y0 + ((y1 - y0) * q) / n; out.lanePts++;
            for (const A of B) { const ddx = px - A.x, ddy = py - A.y; if (Math.abs(ddx) > 80 || Math.abs(ddy) > 80) continue; const u = ddx * A.ca + ddy * A.sa, q2 = -ddx * A.sa + ddy * A.ca; if (Math.abs(u) < A.hu + (type === 0 ? laneHalf : 1) && Math.abs(q2) < A.hv + (type === 0 ? laneHalf : 1)) { out.lane++; break; } }
          }
        }
      }
    }
    return out;
  });
  check(clip.chunks >= 8 && clip.buildings > 3000 && clip.bb === 0, `no building overlaps another: ${clip.buildings} footprints in ${clip.chunks} chunks, ${clip.pairs} neighbouring pairs, ${clip.bb} overlaps`);
  check(clip.lane === 0, `no building stands on a lane or footpath: ${clip.lanePts} lane points tested, ${clip.lane} inside a footprint`);
  check(clip.land === 0, `no footprint crosses a park, water or a recreation ground (${clip.land} do)`);
  // dramatic, through the Advanced control: a taller core on the same land
  await page.evaluate(() => { window.__run0 = window.__megacity.state.lastRun; });
  const land0 = await page.evaluate(() => window.__megacity.state.lastRun.results[0].stats.total.landKm2);
  await page.locator('#advanced > summary').click();
  await page.selectOption('#skyline', 'dramatic');
  await page.waitForFunction(() => window.__megacity.state.lastRun !== window.__run0 && document.body.dataset.status === 'done', null, { timeout: 300000 });
  const dram = await page.evaluate(() => { const T = window.__megacity.state.lastRun.results[0].stats.total; return { max: T.maxFloors, land: T.landKm2, url: location.hash }; });
  check(dram.max > 100 && Math.abs(dram.land - land0) / land0 < 0.01 && /sk=dramatic/.test(dram.url), `skyline "dramatic" regrows with a ${dram.max}-floor core on the same land`);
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
    check(Math.abs(ui.land - land) / land < 0.01 && Math.abs(Number(ui.tLand.replace(/[^0-9]/g, '')) - land) / land < 0.01, `city land: by hand ${Math.round(land).toLocaleString('en-US')} km², engine ${Math.round(ui.land).toLocaleString('en-US')} km², tile "${ui.tLand}"`);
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
  check(split.head.toLowerCase() === split.total.toLowerCase() + '.', `headline compares the total: "${split.head}"`);
  check(split.rows.length === 3 && split.rows.every((r, i) => r.toLowerCase() === split.want[i].toLowerCase()) && new Set(split.rows).size === 3 && split.rows.every((r) => r.toLowerCase() !== split.total.toLowerCase()), `each pin has its own comparison: ${split.rows.join(' | ')}`);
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


// "Look inside": grow the default city, open one building's card, open the explorer, scrub the floors, open a home,
// jump in, go back to the map and reload the link. The map's first load must not fetch any plangen module.
// Screenshots (desktop and phone, day and night): tests/out/look-*.png
async function runLook(vp, tag, theme = 'day') {
  console.log(`\n== look inside (${tag} ${vp.width}x${vp.height}, ${theme})`);
  const mobile = vp.width < 700;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  const errors = [];
  watchConsole(page, errors, [/WebGL|GPU stall|swiftshader/i]);
  const urls = [];
  page.on('request', (r) => { if (/\/src\//.test(r.url())) urls.push(r.url()); });
  await page.goto(`${BASE}${theme === 'night' ? '#t=night' : ''}`);
  await page.waitForFunction(() => document.body.dataset.status === 'idle');
  if (mobile) await page.evaluate(() => document.getElementById('emptyPreset').click()); else await page.click('#emptyPreset');
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  await page.waitForTimeout(600);
  const first = urls.filter((u) => /\/src\/plangen\//.test(u));
  check(first.length === 0 && urls.length > 10, `the map's first load and growing the city fetch no plangen module (${urls.length} module requests, ${first.length} plangen)`);
  // close in on the densest block and click the building nearest the middle of the map
  const ll = await page.evaluate(() => {
    const v = window.__megacity.state.views[0], r = v.result;
    let best = -1, bf = -1;
    for (let i = 0; i < r.w * r.h; i++) if (r.kind[i] === 1 && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
    const p = v.attractionLatLng({ gx: (best % r.w) + 0.5, gy: Math.floor(best / r.w) + 0.5 });
    return { lat: p.lat, lon: p.lng };
  });
  if (mobile) await page.evaluate(() => { const p = document.getElementById('panel'); if (p.dataset.open === 'true') document.getElementById('sheetToggle').click(); });
  await page.evaluate(({ lat, lon }) => window.__megacity.map.setView([lat, lon], 16, { animate: false }), ll);
  await page.waitForTimeout(900);
  const box = await page.locator('#map').boundingBox();
  const cx = mobile ? box.width / 2 : 840, cy = mobile ? box.height * 0.3 : 430;
  const pick = await page.evaluate(({ cx, cy }) => {
    const d = window.__megacity.detail, pk = d._picks[0];
    let b = -1, bd = 1e9;
    for (let q = 0; q < pk.n; q++) { const t = pk.chunks[pk.ci[q]].t; if (t[pk.off[q] + 14] === -1) continue; const dx = pk.x[q] - d._pad.x - cx, dy = pk.y[q] - d._pad.y - cy; if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; b = q; } }
    const t = pk.chunks[pk.ci[b]].t, o = pk.off[b];
    const info = pk.city.buildingInfo(t, o);
    return { x: pk.x[b] - d._pad.x, y: pk.y[b] - d._pad.y - pk.h[b] * 0.6, id: info.id, floors: info.floors, households: info.households, people: info.people, type: info.type.label };
  }, { cx, cy });
  await page.mouse.click(box.x + pick.x, box.y + pick.y);
  await page.waitForSelector('.bcard [data-look]', { timeout: 5000 });
  const btn = await page.evaluate(() => { const b = document.querySelector('.bcard [data-look]'); return { text: b.textContent, key: b.dataset.look }; });
  check(/^Look inside/.test(btn.text) && /Preview/.test(btn.text) && btn.key.endsWith(pick.id), `the building card has "Look inside" (Preview) for building ${pick.id}`);
  await page.waitForTimeout(400);
  if (theme === 'day') await page.screenshot({ path: join(out, `look-0-${tag}-card.png`) });
  const tOpen = Date.now();
  await page.click('.bcard [data-look]');
  await page.waitForSelector('.pgx', { timeout: 15000 });
  check(await page.evaluate(() => document.querySelector('.pgx').dataset.status === 'loading' || document.querySelector('.pgx').dataset.status !== undefined), 'the explorer opens over the map at once, with a drawing state');
  await page.waitForFunction(() => ['ready', 'failed'].includes(document.querySelector('.pgx')?.dataset.status), null, { timeout: 20000 });
  if (await page.evaluate(() => document.querySelector('.pgx').dataset.why === 'time')) {
    // a busy test machine can miss the three-second limit: the plan finishes in the background and "Try again" shows it
    console.log('  (over the time limit on this machine: "Try again")');
    await page.click('.pgx [data-act=retry]');
    await page.waitForFunction(() => ['ready', 'failed'].includes(document.querySelector('.pgx')?.dataset.status), null, { timeout: 20000 });
  }
  const st = await page.evaluate(() => { const e = document.querySelector('.pgx'); return { status: e.dataset.status, why: e.dataset.why, ms: Number(e.dataset.ms), homes: Number(e.dataset.homes), residents: Number(e.dataset.residents), floors: Number(e.dataset.floors), shape: e.dataset.shape,
    title: e.querySelector('.pgx__title').textContent, where: e.querySelector('.pgx__where').textContent, stats: [...e.querySelectorAll('.pgx__stat dd')].map((d) => d.textContent), badge: e.querySelector('.pgx__badge').textContent, note: e.querySelector('[data-part=note]').textContent }; });
  console.log(`  (planned in ${st.ms} ms, ${((Date.now() - tOpen) / 1000).toFixed(1)} s from the click; shape ${st.shape}; ${st.homes} homes, ${st.residents} residents)`);
  check(st.status === 'ready', `the interior is drawn (status ${st.status}${st.why ? ', ' + st.why : ''}) in ${st.ms} ms`);
  const nf = (v) => Math.round(v).toLocaleString('en-US');
  check(st.title === pick.type && /building \d+\.\d+\.\d+/.test(st.where) && st.badge === 'Preview', `the header carries the building's name and address and says Preview: "${st.title}", "${st.where}"`);
  check(st.stats[0] === nf(pick.floors) && st.stats[1] === nf(pick.households) && st.stats[2] === nf(pick.people), `the header carries the card's numbers: ${st.stats.join(' / ')} (card ${nf(pick.floors)} / ${nf(pick.households)} / ${nf(pick.people)})`);
  check(st.floors === pick.floors, `the drawing has the card's ${pick.floors} floors`);
  check(Math.round(pick.households) === st.homes ? /as on the map/.test(st.note) : (new RegExp(`fits ${nf(st.homes)} homes and ${nf(st.residents)} residents`).test(st.note) && /The map counts/.test(st.note)), `homes and residents agree with the card, or the note says by how much and why: "${st.note.slice(0, 170)}..."`);
  // deterministic: the same building draws the same interior
  const sig1 = await page.evaluate(() => JSON.stringify(Object.keys(window.__look.state.result.building.units)) + window.__look.state.result.plan.homes);
  // floors: scrub, the rail and the buttons
  const lv = await page.evaluate(() => window.__look.levels());
  check(lv.length === pick.floors + 1 && lv.some((l) => l.kind === 'ground') && lv.some((l) => l.kind === 'roof') && lv.some((l) => l.kind === 'home'), `every level is in the stack: ${lv.length} (ground, shared floors, homes, roof)`);
  if (tag === 'desktop') await page.screenshot({ path: join(out, `look-1-${tag}-${theme}.png`) });
  await page.locator('.pgx [data-part=scrub]').fill('0');
  await page.waitForTimeout(150);
  const g = await page.evaluate(() => ({ level: window.__look.state.level, cur: document.querySelector('.pgx__rail [aria-current=true]')?.dataset.level, out: document.querySelector('[data-part=levelOut]').textContent, hash: location.hash }));
  check(g.level === 0 && g.cur === '0' && /Level 0 of/.test(g.out) && /lv=0/.test(g.hash), `scrubbing to the ground floor lifts it out: "${g.out}"`);
  if (tag === 'desktop' && theme === 'day') await page.screenshot({ path: join(out, 'look-2-ground.png') });
  await page.click('.pgx [data-act=up]');
  check(await page.evaluate(() => window.__look.state.level) === 1, 'Floor up goes up one level');
  const homeLv = lv.filter((l) => l.kind === 'home');
  await page.click(`.pgx__rail [data-level="${homeLv[homeLv.length - 1].level}"]`);
  check(await page.evaluate(() => window.__look.state.floor) === homeLv[0].floor, 'the rail jumps to a floor of homes');
  // a home: click it on the floor plan
  const before = await page.evaluate(() => window.__look.state.home);
  const homeHit = await page.evaluate(() => {
    // a room of another home whose middle is really that room (an L-shaped room's middle can be next door)
    const cur = document.querySelector('.pgx [data-home][aria-pressed=true]'); const curN = cur ? [...cur.parentNode.children].indexOf(cur) + 1 : 1;
    const h = [...document.querySelectorAll('.pgx [data-part=floor] .hit[data-unit]')].filter((x) => x.dataset.unit !== `Home ${curN}`).sort((p, q) => Number(q.dataset.area) - Number(p.dataset.area));
    for (const el of h) { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; if (document.elementFromPoint(x, y) === el) return { x, y, label: el.dataset.unit }; }
    return null;
  });
  if (homeHit) await page.mouse.click(homeHit.x, homeHit.y);
  else await page.click('.pgx [data-part=homes] [data-home]:last-child');
  await page.waitForTimeout(200);
  const home = await page.evaluate(() => ({ id: window.__look.state.home, title: document.querySelector('[data-part=unitTitle]').textContent, why: document.querySelector('[data-part=why]').textContent, svg: !!document.querySelector('.pgx [data-part=unit] svg'), hash: location.hash }));
  check(home.svg && home.id !== before && /^Home \d+: /.test(home.title) && /(Passes every livability test|Valid, with something)/.test(home.why) && new RegExp(`hm=${home.id}`).test(home.hash), `clicking a home on the floor plan opens it (${home.title}; ${home.why.slice(0, 60)}...)`);
  // jump in
  await page.locator('.pgx [data-act=jump]').scrollIntoViewIfNeeded();
  await page.click('.pgx [data-act=jump]');
  await page.waitForFunction(() => ['yes', 'none'].includes(document.querySelector('.pgx [data-part=walk]')?.dataset.ready), null, { timeout: 20000 });
  const walk = await page.evaluate(() => ({ ready: document.querySelector('.pgx [data-part=walk]').dataset.ready, canvas: !!document.querySelector('.pgx [data-part=walk] canvas'), pressed: document.querySelector('.pgx [data-act=walk]').getAttribute('aria-pressed') }));
  check(walk.ready === 'yes' && walk.canvas && walk.pressed === 'true', `Jump in starts the walk-through of that home (${walk.ready})`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(out, `look-3-${tag}-${theme}-home.png`), fullPage: false });
  if (mobile) {
    await page.evaluate(() => document.querySelector('.pgx__body').scrollTo(0, 0));
    await page.screenshot({ path: join(out, `look-1-${tag}-${theme}.png`) });
  }
  const deep = page.url();
  check(/[#&]in=0\.-?\d+\.-?\d+\.\d+/.test(deep) && deep.includes(`.${pick.id}`), `the link carries the building: ${deep.split('#')[1]}`);
  // back to the map
  await page.click('.pgx [data-act=back]');
  await page.waitForTimeout(200);
  const back = await page.evaluate(() => ({ gone: !document.querySelector('.pgx'), hash: location.hash, popup: !!document.querySelector('.bcard') }));
  check(back.gone && !/[#&]in=/.test(back.hash), 'Back to the map closes the explorer and takes the building out of the link');
  // Escape closes it too
  await page.click('.bcard [data-look]');
  await page.waitForFunction(() => document.querySelector('.pgx')?.dataset.status === 'ready', null, { timeout: 15000 });
  const sig2 = await page.evaluate(() => ({ s: JSON.stringify(Object.keys(window.__look.state.result.building.units)) + window.__look.state.result.plan.homes, cached: !!window.__look.state.result.cached, ms: Number(document.querySelector('.pgx').dataset.ms) }));
  check(sig2.s === sig1 && sig2.cached && sig2.ms < 200, `opening it again gives the same interior, from the cache (${sig2.ms} ms)`);
  await page.keyboard.press('Escape');
  check(await page.evaluate(() => !document.querySelector('.pgx')), 'Escape closes the explorer');
  // the graceful state: a building whose plan is not ready within the time limit (here forced to 1 ms)
  const other = await page.evaluate((id) => { const d = window.__megacity.detail, pk = d._picks[0]; for (let q = 0; q < pk.n; q++) { const t = pk.chunks[pk.ci[q]].t, o = pk.off[q]; if (t[o + 14] === -1) continue; const k = `${t[o + 12]}.${t[o + 13]}.${t[o + 14]}`; if (k !== id) return k; } return null; }, pick.id);
  await page.evaluate((k) => { window.MEGACITY_LOOK_LIMIT_MS = 1; return window.__megacity.openLook('0.' + k); }, other);
  await page.waitForFunction(() => ['ready', 'failed'].includes(document.querySelector('.pgx')?.dataset.status), null, { timeout: 30000 });
  const nd = await page.evaluate(() => { const e = document.querySelector('.pgx'); const sec = e.querySelector('[data-state=failed]'); return { status: e.dataset.status, why: e.dataset.why, text: sec.textContent, home: !!e.querySelector('[data-part=unit] svg') }; });
  check(nd.status === 'failed' && nd.why === 'time' && /Interior not drawn yet/.test(nd.text) && !nd.home, `a plan that takes too long shows "Interior not drawn yet" and no home (${nd.why})`);
  await page.screenshot({ path: join(out, `look-4-${tag}-${theme}-not-drawn.png`) });
  await page.evaluate(() => { delete window.MEGACITY_LOOK_LIMIT_MS; });
  await page.click('.pgx [data-state=failed] [data-act=back]');
  check(await page.evaluate(() => !document.querySelector('.pgx') && !/[#&]in=/.test(location.hash)), 'its Back button returns to the map');
  // the link reopens the same building, floor and home after a reload
  await page.goto('about:blank');
  await page.goto(deep);
  await page.waitForFunction(DONE, null, { timeout: 300000 });
  await page.waitForFunction(() => ['ready', 'failed'].includes(document.querySelector('.pgx')?.dataset.status), null, { timeout: 30000 });
  if (await page.evaluate(() => document.querySelector('.pgx').dataset.why === 'time')) { console.log('  (over the time limit on this machine: "Try again")'); await page.click('.pgx [data-act=retry]'); await page.waitForFunction(() => document.querySelector('.pgx')?.dataset.status === 'ready', null, { timeout: 20000 }); }
  const re = await page.evaluate(() => ({ status: document.querySelector('.pgx').dataset.status, id: document.querySelector('.pgx').dataset.building, home: window.__look.state.home, s: JSON.stringify(Object.keys(window.__look.state.result.building.units)) + window.__look.state.result.plan.homes }));
  check(re.status === 'ready' && re.id === pick.id && re.home === home.id && re.s === sig1, `reloading the link reopens building ${re.id}, home ${re.home}, with the same interior`);
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
}

try {
  await ensureServer();
  const only = process.env.ONLY || '';
  if (!only || only === 'desktop') await run({ width: 1280, height: 800 }, 'desktop');
  if (!only || only === 'mobile') await run({ width: 390, height: 844 }, 'mobile');
  if (!only || only === 'ski') { await runSki({ width: 1280, height: 800 }, 'ski-desktop'); await runSki({ width: 390, height: 844 }, 'ski-mobile'); await runSki({ width: 360, height: 740 }, 'ski-narrow'); }
  if (!only || only === 'relief') await runRelief();
  if (!only || only === 'build') await runBuild();
  if (only === 'look1') await runLook({ width: 1280, height: 800 }, 'desktop');
  if (!only || only === 'look') { await runLook({ width: 1280, height: 800 }, 'desktop'); await runLook({ width: 390, height: 844 }, 'mobile'); await runLook({ width: 1280, height: 800 }, 'desktop', 'night'); await runLook({ width: 390, height: 844 }, 'mobile', 'night'); }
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
