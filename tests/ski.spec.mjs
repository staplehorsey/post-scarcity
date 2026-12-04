// Underground Breckenridge explorer test: node tests/ski.spec.mjs
// 1. Node: recompute() equals tests/breck.test.mjs and the stored values; the 10x rule, the spoil heap
//    and the true-scale layout (src/ski/model.js) are checked against the data without a GPU.
// 2. Playwright (served on :8161, fonts from tests/vendor so no CDN is needed; Chromium runs WebGL on
//    software GL): ski.html at 1440x900 and 390x844: no console errors, a non-blank WebGL canvas, camera
//    stops, hover cards, sliders that recompute and reshape the model, the 10x count, 187 runs, tabs,
//    orbit/zoom/pan and its limits, destroy() freeing the GL context, a modal-like container, motion and
//    frame rate, and the 2D fallback when WebGL is off.  Screenshots go to tests/out/ski3d-*.png.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { BRECK } from '../src/data/breckenridge.js';
import { CITY_LAND_KM2 } from '../src/data/attractions.js';
import { recompute, DIALS, layout, allOfThem, heapFor, DEMAND_MULTIPLE } from '../src/ski.js';
import { assumptionValues, REFS, EXTRA_SOURCES, US_GENERATION_TWH, REPOSE_DEG } from '../src/ski/model.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const failures = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const rel = (x, y) => Math.abs(x - y) / Math.max(Math.abs(y), 1e-12);
const near = (x, y, tol) => Math.abs(x - y) <= tol;
const FT = 0.3048;
const en = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

// ---------------------------------------------------------------- 1. formulas and layout (no GPU)
console.log('== recompute');
const u = BRECK.underground;
const c0 = recompute(BRECK), a0 = assumptionValues(BRECK), L0 = layout(c0, a0), all0 = allOfThem(c0);
{
  const ref = (await import('./breck.test.mjs')).recompute(BRECK);   // also runs the data test
  const bad = Object.keys(ref).filter((k) => rel(c0[k], ref[k]) > 1e-12);
  check(bad.length === 0, `ski recompute matches breck.test.mjs on all ${Object.keys(ref).length} outputs ${bad.join(' ')}`);
  const stored = [
    ['summitFloorM', u.depth.summitFloorM], ['toBaseFloorM', u.depth.toBaseFloorM], ['totalM', u.depth.totalM],
    ['planKm2', u.hall.planKm2], ['openKm2', u.hall.openKm2], ['pillarSpacingM', u.hall.pillarSpacingM], ['pillarWidthM', u.hall.pillarWidthM],
    ['pillarShare', u.hall.pillarShare], ['pillarShareAtBase', u.hall.pillarShareAtBase], ['pillarCount', u.hall.pillarCount],
    ['accessM3', u.accessVolumeM3], ['volumeM3', u.volumeM3], ['rockTonnes', u.rockTonnes], ['excavLow', u.excavationYears.low], ['excavHigh', u.excavationYears.high],
    ['galleryM3', u.galleryOption.volumeM3], ['rockTempAtBaseC', u.geothermal.rockTempAtBaseC], ['rockTempMeanC', u.geothermal.rockTempMeanC],
    ['rockSurfaceKm2', u.geothermal.rockSurfaceKm2], ['heatFluxMW', u.geothermal.heatFluxMW], ['heatFluxYear30MW', u.geothermal.heatFluxRangeMW.low],
    ['heatFluxYear1MW', u.geothermal.heatFluxRangeMW.high], ['steadyGeothermalMW', u.geothermal.steadyStateMW], ['lightingMW', u.lightingMW],
    ['peopleMW', u.loads.peopleMW], ['liftMW', u.loads.liftMW], ['ventMW', u.loads.ventilationMW], ['fanMW', u.loads.fanMW], ['transportMW', u.loads.transportMW],
    ['snowMW', u.loads.snowmakingMW], ['heatLoadMW', u.loads.heatLoadMW], ['refrigerationMW', u.refrigerationMW], ['totalPowerMW', u.totalPowerMW], ['annualGWh', u.annualGWh],
    ['snowInitialT', u.snow.initialTonnes], ['snowTopUpT', u.snow.annualTopUpTonnes], ['perYear', u.capacity.perYear], ['perYearAtCCC', u.capacity.perYearAtCCC],
    ['kWhPerVisit', u.capacity.kWhPerVisit], ['megacityCount', u.perMegacityCount.exact], ['megacityCountAtCCC', u.perMegacityCount.atFullCCC],
  ];
  const off = stored.filter(([k, v]) => rel(c0[k], v) > 0.01).map(([k]) => k);
  check(off.length === 0, `recompute at default settings equals the ${stored.length} stored values within 1% ${off.join(' ')}`);
  const u2 = recompute(BRECK, { lux: 4000 });
  check(rel(u2.lightingMW, 2 * c0.lightingMW) < 1e-12 && u2.totalPowerMW > c0.totalPowerMW, 'doubling the lux doubles the lighting power');
  const u3 = recompute(BRECK, { clearHeightM: 100 });
  check(rel(u3.hallM3, 2 * c0.hallM3) < 1e-12 && u3.toBaseFloorM === c0.toBaseFloorM + 50, 'doubling the clear height doubles the hall volume and deepens the base by 50 m');
  check(DIALS.length === 3 && DIALS.every((d) => u.assumptions[d.key]), 'three dials, each a named assumption');
}

console.log('\n== the 10x rule, the heap and the layout');
{
  const visits = u.assumptions.usSkierVisits.value, per = BRECK.stats.skierVisits.value / u.assumptions.realSeasonDays.value * 365;
  const want = Math.ceil(DEMAND_MULTIPLE * visits / per);
  check(DEMAND_MULTIPLE === 10 && all0.count === want && want === 211, `resorts for 10x today's US skier visits = ceil(10 x ${visits / 1e6}M / ${(per / 1e6).toFixed(3)}M) = ${want} (got ${all0.count})`);
  check(all0.capacityPerYear >= all0.visitsPerYear && (all0.count - 1) * c0.perYear < all0.visitsPerYear, 'that many resorts meet the demand and one fewer would not');
  check(rel(all0.rockGt, 211 * c0.rockTonnes / 1e9) < 1e-12 && rel(all0.volumeKm3, 211 * c0.volumeM3 / 1e9) < 1e-12, `combined excavation ${all0.rockGt.toFixed(0)} Gt, ${all0.volumeKm3.toFixed(0)} km3`);
  check(rel(all0.areaShare, 211 * c0.planKm2 / CITY_LAND_KM2) < 1e-12, `share of the area under the city ${(all0.areaShare * 100).toFixed(1)}% of ${CITY_LAND_KM2} km2`);
  check(rel(all0.powerGW, 211 * c0.totalPowerMW / 1000) < 1e-12 && rel(all0.generationShare, 211 * c0.annualGWh / 1000 / US_GENERATION_TWH.value) < 1e-12 && US_GENERATION_TWH.value === 4178,
    `combined power ${all0.powerGW.toFixed(1)} GW; ${all0.annualTWh.toFixed(0)} TWh a year = ${(all0.generationShare * 100).toFixed(1)}% of US generation (EIA ${US_GENERATION_TWH.year})`);
  const one = allOfThem(c0, BRECK, 1), half = allOfThem(c0, BRECK, 100);
  check(rel(one.yearsFast, all0.rockTonnes / u.assumptions.excavationFastTPerYr.value) < 1e-12 && rel(half.yearsSlow, all0.rockTonnes / (100 * u.assumptions.excavationSlowTPerYr.value)) < 1e-12 && rel(all0.yearsFast, c0.excavLow) < 1e-12,
    `dig time: ${all0.yearsFast.toFixed(1)}-${all0.yearsSlow.toFixed(1)} years with ${all0.count} crews, ${one.yearsFast.toFixed(0)}-${one.yearsSlow.toFixed(0)} with one`);

  const H = heapFor(c0.volumeM3);
  check(rel(Math.PI * H.radiusM ** 2 * H.heightM / 3, c0.volumeM3) < 1e-9 && rel(H.cubeM ** 3, c0.volumeM3) < 1e-9 && rel(H.heightM / H.radiusM, Math.tan(REPOSE_DEG * Math.PI / 180)) < 1e-9,
    `spoil heap holds the rock removed: cone ${H.heightM.toFixed(0)} m high x ${(2 * H.radiusM).toFixed(0)} m across at ${REPOSE_DEG} deg, or a cube ${H.cubeM.toFixed(0)} m a side`);
  check(Math.round(H.cubeM) === 879, 'the cube is 879 m on a side');

  const L = L0;
  check(L.W === BRECK.envelope.ewKm * 1000 && rel(L.W * L.D, c0.planKm2 * 1e6) < 1e-12, `hall plan ${L.W} m x ${L.D.toFixed(0)} m = the gross footprint ${c0.planKm2.toFixed(2)} km2`);
  check(near(L.floorDepth(0), c0.summitFloorM, 1e-9) && near(L.floorDepth(L.W), c0.toBaseFloorM, 1e-9) && near(L.roofDepth(0), a0.rockCoverM, 1e-9), `floor runs from ${c0.summitFloorM} m to ${c0.toBaseFloorM.toFixed(1)} m down; ${a0.rockCoverM} m of cover at the summit end`);
  let mono = true; for (let x = 0; x < L.W; x += 10) if (L.floorDepth(x + 10) <= L.floorDepth(x) || !near(L.floorDepth(x) - L.roofDepth(x), a0.clearHeightM, 1e-9)) mono = false;
  check(mono, 'the floor falls all the way and the roof stays one clear height above it');
  const g = L.pillarGrid;
  check(g.sp === c0.pillarSpacingM && g.pw === c0.pillarWidthM && rel(L.pillars.length, c0.pillarCount) < 0.03, `pillars at true width ${g.pw.toFixed(1)} m and spacing ${g.sp.toFixed(1)} m: ${L.pillars.length} drawn for ${c0.pillarCount.toFixed(0)} computed`);
  const withDims = BRECK.lifts.filter((l) => l.lengthM != null && l.verticalM != null);
  const worst = L.lifts.reduce((w, l) => Math.max(w, rel(l.pathM, l.lift.lengthM), rel(l.drawnVerticalM, l.lift.verticalM)), 0);
  check(L.lifts.length === withDims.length && withDims.length === 23 && worst < 0.005, `23 lifts drawn at their real length and vertical (worst error ${(worst * 100).toFixed(2)}%)`);
  check(L.lifts.every((l) => l.pts.every((p) => p[0] >= 0 && p[0] <= L.W && p[2] >= 0 && p[2] <= L.D && near(p[1], L.floorY(p[0]) + 12, 1e-6))), 'every lift stays inside the hall, on the snow');
  check(L.pods.length === 5 && L.pods.reduce((t, p) => t + p.runs, 0) === 187 && near(L.pods[4].z1, L.D, 1e-6), 'five peak bands share the hall by their run counts (187)');
  check(L.trees.every((t) => t.x >= L.treeLineX) && near(L.floorDepth(L.treeLineX) - c0.summitFloorM, c0.verticalM * BRECK.stats.aboveTreelinePct / 100, 0.01), `no trees in the top ${BRECK.stats.aboveTreelinePct}% of the drop`);
  check(L.shafts.length === a0.shafts && L.tunnels.length === a0.funicularTunnels && L.shafts.every((s) => s.y0 === -c0.totalM) && L.tunnels.every((t) => rel(Math.hypot(t.to[0] - t.from[0], t.to[1] - t.from[1]), c0.inclineM) < 1e-12), 'shafts and funicular tunnels as counted in the access volume');
  check(rel(L.city.side ** 2, CITY_LAND_KM2 * 1e6) < 1e-12 && L.city.cells.length === 211 && L.city.fits && L.city.cells.filter((q) => q.home).length === 1, `megacity square ${(L.city.side / 1000).toFixed(1)} km a side holds 211 cells, each big enough for a resort`);
  check(rel(Math.PI * L.megaHeap.radiusM ** 2 * L.megaHeap.heightM / 3, 211 * c0.volumeM3) < 1e-9, `all the spoil: cone ${(L.megaHeap.heightM / 1000).toFixed(2)} km high, ${(L.megaHeap.radiusM * 2 / 1000).toFixed(1)} km across`);
  const burj = u.comparisons.find((k) => k.src === 'burj' && k.unit === 'm');
  check(REFS.find((r) => r.id === 'burj').heightM === burj.value && REFS.every((r) => r.id === 'person' || BRECK.sources.concat(EXTRA_SOURCES).some((s) => s.id === r.src)), 'reference objects: Burj from the data, the others each with a cited source');
  const L2 = layout(recompute(BRECK, { clearHeightM: 80, rockCoverM: 120 }), assumptionValues(BRECK, { clearHeightM: 80, rockCoverM: 120 }));
  check(near(L2.roofDepth(0), 120, 1e-9) && near(L2.floorDepth(0), 200, 1e-9) && L2.D !== L.D, 'the layout follows the dials');
}

// ---------------------------------------------------------------- 2. browser
const PORT = 8161;
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
})();
const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
let server = null;
async function ensureServer() {
  try { await fetch(`http://localhost:${PORT}/ski.html`); return; } catch {}
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(`http://localhost:${PORT}/ski.html`); return; } catch {} }
  throw new Error('server did not start');
}
const num = (s) => Number(String(s).replace(/,/g, '').replace('−', '-').match(/-?[\d.]+/)[0]);
const STOPS = ['park', 'cut', 'hall', 'base', 'heap', 'all'];

async function open(browser, vp, { reducedMotion = 'reduce', noWebGL = false, url = 'ski.html' } = {}) {
  const mobile = vp.width < 700;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile, reducedMotion });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (noWebGL) await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/.test(type) ? null : get.call(this, type, ...rest); }; });
  await page.goto(`http://localhost:${PORT}/${url}`);
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/fraunces/full.css' });
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/inter-tight/index.css' });
  await page.evaluate(() => window.__ski.ready);
  await page.waitForFunction(() => window.__ski.mode !== 'loading' && (window.__ski.scene || window.__ski.flat));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return { ctx, page, errors };
}

async function run(browser, vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}`);
  const mobile = vp.width < 700;
  const { ctx, page, errors } = await open(browser, vp);
  const shot = (name) => page.screenshot({ path: join(out, `ski3d-${label}-${name}.png`) });
  const count = (sel) => page.locator(sel).count();
  const metrics = () => page.evaluate(() => window.__ski.scene.metrics());
  const settle = () => page.waitForTimeout(140);

  // --- first screen: a WebGL scene, a title, one sentence, five figures
  const first = await page.evaluate(() => {
    const s = window.__ski, r = document.querySelector('.ski'), cv = document.querySelector('.ski-canvas');
    const visibleText = [...r.querySelectorAll('.ski-head, .ski-caption')].map((e) => e.innerText).join(' ');
    return { mode: s.mode, gl: s.scene.rendererName, canvas: [cv.width, cv.height, cv.clientWidth, cv.clientHeight], view: [r.clientWidth, r.clientHeight],
      words: visibleText.split(/\s+/).filter(Boolean).length, drawer: document.querySelector('.ski-drawer').hidden, scroll: r.scrollHeight - r.clientHeight,
      sentences: document.querySelector('.ski-lede').textContent.split('. ').length, title: document.querySelector('.ski-title').textContent };
  });
  check(first.mode === '3d' && first.canvas[0] > 300 && first.canvas[2] === first.view[0] && first.canvas[3] === first.view[1], `WebGL canvas fills the stage (${first.canvas.join('x')}; ${first.gl})`);
  const px = await page.evaluate(() => window.__ski.scene.sample(14));
  const distinct = new Set(px.map((p) => p.map((v) => v >> 3).join(','))).size, lum = px.map((p) => p[0] + p[1] + p[2]);
  check(distinct >= 12 && Math.max(...lum) - Math.min(...lum) > 150, `the canvas is not blank: ${distinct} distinct colours in a 14x14 sample, luminance spread ${Math.max(...lum) - Math.min(...lum)}`);
  check(first.drawer && first.scroll <= 0 && first.words < 110 && first.sentences === 1, `first screen: title, one sentence and the figures (${first.words} words), nothing to scroll, detail closed`);
  check(await count('.ski-chip-fig') === 5, 'five figure chips');
  const chip = async (k) => (await page.textContent(`[data-chip="${k}"] b`)).trim();
  check(num(await chip('depth')) === u.depth.toBaseFloorM && (await chip('depth')).includes(`${en(u.depth.toBaseFloorFt)} ft`), `depth chip ${await chip('depth')}`);
  check((await chip('rock')) === '679 million m³' && rel(c0.volumeM3, u.volumeM3) < 0.01, `rock chip ${await chip('rock')}`);
  check(num(await chip('power')) === u.totalPowerMW && (await chip('power')).endsWith('MW'), `power chip ${await chip('power')}`);
  check((await chip('skiers')) === '2.92 million', `skiers chip ${await chip('skiers')}`);
  check(num(await chip('resorts')) === all0.count && (await page.textContent('[data-chip="resorts"] span')).includes("10× today's US skier visits"), `resorts chip ${await chip('resorts')} = the 10x formula`);
  check((await page.textContent('.ski-note')).includes('True scale') || mobile, 'scale and source note on screen');

  // --- camera stops
  check(await count('.ski-stop') === 6, 'six camera stops');
  check((await page.textContent('.ski-stop[data-stop="all"]')).includes(`All ${all0.count} under one city`) && (await page.textContent('.ski-stop[data-stop="base"]')).includes('1,146 m down'), 'stops are named from the data');
  let caps = new Set();
  for (const id of STOPS) {
    await page.click(`.ski-stop[data-stop="${id}"]`);
    await settle();
    const r = await page.evaluate((sid) => { const sc = window.__ski.scene, st = sc.stops()[sid], m = sc.metrics().camera; return { d: Math.hypot(m.target[0] - st.target.x, m.target[1] - st.target.y, m.target[2] - st.target.z), r: m.radius / st.radius, pressed: document.querySelector(`.ski-stop[data-stop="${sid}"]`).getAttribute('aria-pressed'), cap: document.querySelector('.ski-caption').textContent, mega: sc.metrics().megaVisible }; }, id);
    caps.add(r.cap);
    check(r.d < 1 && near(r.r, 1, 1e-6) && r.pressed === 'true' && r.cap.length > 30 && r.cap.length < 190 && r.mega === (id === 'all'), `stop "${id}": camera there (cut, reduced motion), short caption${id === 'all' ? ', megacity shown' : ''}`);
    if (!mobile || id === 'cut' || id === 'all' || id === 'base') await shot(id);
  }
  check(caps.size === 6, 'each stop has its own caption');
  const px2 = await page.evaluate(() => window.__ski.scene.sample(10));
  check(new Set(px2.map((p) => p.map((v) => v >> 3).join(','))).size >= 6, 'the megacity view is drawn too');

  // --- true scale, measured from the meshes
  await page.click('.ski-stop[data-stop="cut"]'); await settle();
  const m = await metrics();
  const H = L0.heap;
  check(near(m.snow.min[1], -c0.toBaseFloorM, 0.01) && near(m.snow.max[1], -c0.summitFloorM, 0.01) && near(m.snow.max[0] - m.snow.min[0], L0.W, 0.01) && near(m.snow.max[2] - m.snow.min[2], L0.D, 0.01),
    `snow floor mesh: ${(m.snow.max[0] - m.snow.min[0]).toFixed(0)} x ${(m.snow.max[2] - m.snow.min[2]).toFixed(0)} m, from ${(-m.snow.max[1]).toFixed(0)} to ${(-m.snow.min[1]).toFixed(1)} m down`);
  check(near(m.sky.max[1], -a0.rockCoverM, 0.01) && near(m.sky.min[1] - m.snow.min[1], a0.clearHeightM, 0.01), `sky ceiling ${(-m.sky.max[1]).toFixed(0)} m under the ground, ${(m.sky.min[1] - m.snow.min[1]).toFixed(0)} m above the snow`);
  check(m.pillars === L0.pillars.length && near(m.pillarBox.width, c0.pillarWidthM, 0.01) && near(m.pillarBox.depth, c0.pillarWidthM, 0.01) && near(m.pillarBox.pitch, c0.pillarSpacingM, 0.01), `${m.pillars} pillar instances, ${m.pillarBox.width.toFixed(1)} m wide at ${m.pillarBox.pitch.toFixed(1)} m centres`);
  check(near(m.heapCone.max[1] - m.heapCone.min[1], H.heightM, 0.5) && near(m.heapCone.max[0] - m.heapCone.min[0], 2 * H.radiusM, 2) && near(m.heapCube.max[1] - m.heapCube.min[1], H.cubeM, 0.01), `heap meshes: cone ${(m.heapCone.max[1] - m.heapCone.min[1]).toFixed(0)} m high, ${(m.heapCone.max[0] - m.heapCone.min[0]).toFixed(0)} m across; cube ${(m.heapCube.max[1]).toFixed(0)} m`);
  const refOk = REFS.filter((r) => r.id !== 'person').every((r) => near(m.refs[r.id].max[1] - m.refs[r.id].min[1], r.heightM, 0.6) && (r.id === 'burj' || near(m.refs[r.id].max[0] - m.refs[r.id].min[0], r.widthM, 0.6)));
  check(refOk, `reference meshes at their cited sizes (Burj ${(m.refs.burj.max[1]).toFixed(0)} m, Empire State ${(m.refs.empire.max[1]).toFixed(1)} m, pyramid ${(m.refs.pyramid.max[1]).toFixed(1)} m, carrier ${(m.refs.carrier.max[0] - m.refs.carrier.min[0]).toFixed(0)} m)`);
  const liftBad = m.lifts.filter((l) => { const d = BRECK.lifts.find((x) => x.name === l.name); return rel(l.lengthM, d.lengthM) > 0.005 || rel(l.verticalM, d.verticalM) > 0.005; });
  check(m.lifts.length === 23 && liftBad.length === 0, `23 lift lines at real length and vertical ${liftBad.map((l) => l.name).join(', ')}`);
  check(m.skiers === u.capacity.skiersAtOnce, `one dot per skier: ${en(m.skiers)}`);
  check(m.megaHalls === all0.count - 1 && near(m.megaHeap.max[1] - m.megaHeap.min[1], L0.megaHeap.heightM, 1), `${m.megaHalls} more halls under the megacity plus this one; the combined heap is ${(m.megaHeap.max[1] / 1000).toFixed(2)} km high`);
  const unit = await page.evaluate(() => { const s = window.__ski.scene; let ok = true; s.scene.traverse((o) => { if (o.isGroup && (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1)) ok = false; }); return ok; });
  check(unit, 'no group is scaled: one metre is one unit on all three axes');

  // --- hover and tap cards
  const at = (x, y, z) => page.evaluate(([px_, py_, pz_]) => window.__ski.scene.project(px_, py_, pz_), [x, y, z]);
  const point = async (p, want) => {   // hover (or tap on a phone), then wait for the card: picking runs on the next frame
    for (let attempt = 0; attempt < 3; attempt++) {   // touch emulation occasionally drops a tap that follows another closely
      await page.evaluate(() => { document.querySelector('.ski-card').hidden = true; });
      if (mobile) { await page.waitForTimeout(350); await page.touchscreen.tap(p.x, p.y); } else { await page.mouse.move(p.x + 3, p.y + 3); await page.mouse.move(p.x, p.y); }
      try { await page.waitForFunction((w) => { const e = document.querySelector('.ski-card'); return !e.hidden && e.innerText.toLowerCase().includes(w.toLowerCase()); }, want, { timeout: 3000 }); break; } catch { /* retried, then reported by the check */ }
    }
    return page.evaluate(() => { const e = document.querySelector('.ski-card'); return e.hidden ? '' : e.innerText; });
  };
  await page.click('.ski-stop[data-stop="heap"]'); await settle();
  let card = await point(await at(H.x, H.heightM * 0.45, H.z), 'million');
  check(card.includes('679 million m³') && card.includes(`${en(Math.round(H.heightM))} m high`) && card.includes(`cube ${en(Math.round(H.cubeM))} m`), `${mobile ? 'tapping' : 'hovering'} the heap shows the rock removed: "${card.replace(/\n/g, ' / ').slice(0, 90)}"`);
  const bj = REFS.find((r) => r.id === 'burj'), bjBox = m.refs.burj;
  card = await point(await at((bjBox.min[0] + bjBox.max[0]) / 2, bj.heightM * 0.2, (bjBox.min[2] + bjBox.max[2]) / 2), 'Burj');
  check(/burj khalifa/i.test(card) && card.includes('828 m'), 'the Burj Khalifa reference shows 828 m');
  await page.click('.ski-stop[data-stop="hall"]'); await settle();
  const cam = (await metrics()).camera;
  const ahead = L0.pillars.filter((p) => p.x > cam.position[0] + 150 && p.x < cam.position[0] + 900).sort((p, q) => Math.abs(p.z - cam.position[2]) - Math.abs(q.z - cam.position[2])).slice(0, 12);
  let spot = null;   // a pillar face that is on screen and not under the title, the chips or the rail
  for (const p of ahead) { const s2 = await at(p.x - c0.pillarWidthM / 2, (p.y0 + p.y1) / 2, p.z); if (s2.visible && await page.evaluate(([x, y]) => document.elementFromPoint(x, y) === document.querySelector('.ski-canvas'), [s2.x, s2.y])) { spot = s2; break; } }
  card = spot ? await point(spot, 'pillar') : '';
  check(card.includes(`${Math.round(c0.pillarWidthM)} m wide, every ${Math.round(c0.pillarSpacingM)} m`) && card.includes(en(u.hall.pillarCount)), `a pillar shows its real size: "${card.replace(/\n/g, ' / ').slice(0, 80)}"`);
  const texts = await page.evaluate(() => { const s = window.__ski; return { sky: s.cardFor({ kind: 'sky' }), lift: s.cardFor({ kind: 'lift', name: 'Beaver Run SuperChair' }), pod: s.cardFor({ kind: 'snow', pod: 'peak8', depthM: 500 }), lodge: s.cardFor({ kind: 'lodge' }), mega: s.cardFor({ kind: 'megaHeap' }), none: s.cardFor({ kind: 'yard' }) }; });
  check(texts.sky[1] === `${u.lightingMW} MW of light` && texts.lift[1] === '2,758 m long, 485 m vertical' && texts.lift[2].includes('2,800 people') && texts.pod[1].startsWith('77 runs') && texts.lodge[1].includes('1,146 m (3,759 ft)') && texts.mega[1] === '143 km³' && texts.none === null,
    'cards for the sky, a lift, a peak band, the lodge and the combined heap carry the data figures');

  // --- view controls: peel, section, references, heap shape, reset
  await page.click('.ski-stop[data-stop="cut"]'); await settle();
  const setRange = (sel, v) => page.evaluate(([s, val]) => { const el = document.querySelector(s); el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, v]);
  const before = await page.evaluate(() => window.__ski.scene.sample(12));
  await setRange('[data-view="peel"]', 0.6);
  const peeled = await metrics();
  check(peeled.lidY > 1000 && near(peeled.sky.min[1] - m.sky.min[1], peeled.lidY, 0.01), `peeling lifts the overburden ${peeled.lidY.toFixed(0)} m, sky ceiling and city with it`);
  const after = await page.evaluate(() => window.__ski.scene.sample(12));
  check(after.filter((p, i) => Math.abs(p[0] - before[i][0]) + Math.abs(p[1] - before[i][1]) + Math.abs(p[2] - before[i][2]) > 24).length >= 5, 'the picture changes when the overburden is peeled');
  await page.waitForTimeout(120);
  if (!mobile) await shot('peel');
  await setRange('[data-view="section"]', 0.8);
  const cutZ = (await metrics()).sectionZ;
  check(cutZ < m.sectionZ - 800, `the section plane moves north (${m.sectionZ.toFixed(0)} m -> ${cutZ.toFixed(0)} m)`);
  await page.click('[data-view="heap"]');
  check(await page.evaluate(() => window.__ski.scene.state.heapShape === 'cube' && document.querySelector('[data-view="heap"]').getAttribute('aria-pressed') === 'true'), 'the heap can be shown as a cube');
  await page.click('[data-view="refs"]');
  check(await page.evaluate(() => window.__ski.scene.state.refs === false), 'reference objects can be switched off');
  await page.click('[data-view="reset"]'); await settle();
  const rs = await page.evaluate(() => { const s = window.__ski.scene; return { peel: s.state.peel, section: s.state.section, stop: window.__ski.state.stop, peelInput: document.querySelector('[data-view="peel"]').value }; });
  check(rs.peel === 0 && rs.section === 0.38 && rs.stop === 'cut' && Number(rs.peelInput) === 0, 'reset view returns to the cut');
  await page.click('[data-view="heap"]'); await page.click('[data-view="refs"]');

  // --- orbit, zoom, pan and their limits (pointer and wheel events on the canvas)
  const box = await page.locator('.ski-canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.55;
  const fire = (type, x, y, extra = {}) => page.evaluate(([t, px_, py_, ex]) => { const cv = document.querySelector('.ski-canvas'); cv.dispatchEvent(new PointerEvent(t, { pointerId: ex.id || 1, pointerType: ex.kind || 'mouse', button: ex.button || 0, buttons: 1, clientX: px_, clientY: py_, shiftKey: !!ex.shift, bubbles: true, cancelable: true })); }, [type, x, y, extra]);
  const camNow = async () => { await page.waitForTimeout(150); await page.waitForFunction(() => !window.__ski.scene.metrics().camera.settling, null, { timeout: 30000 }); return (await metrics()).camera; };
  const k0 = (await metrics()).camera;
  await fire('pointerdown', cx, cy); await fire('pointermove', cx + 120, cy + 40); await fire('pointerup', cx + 120, cy + 40);
  const k1 = await camNow();
  check(Math.hypot(k1.position[0] - k0.position[0], k1.position[2] - k0.position[2]) > 500 && Math.hypot(k1.target[0] - k0.target[0], k1.target[2] - k0.target[2]) < 1 && near(k1.radius, k0.radius, 1), 'dragging orbits the camera about its target');
  check(await page.evaluate(() => window.__ski.state.stop === null && /Free view/.test(document.querySelector('.ski-caption').textContent)), 'taking the camera leaves the stop');
  await fire('pointerdown', cx, cy, { button: 2 }); await fire('pointermove', cx + 90, cy - 30, { button: 2 }); await fire('pointerup', cx + 90, cy - 30, { button: 2 });
  const k2 = await camNow();
  check(Math.hypot(k2.target[0] - k1.target[0], k2.target[1] - k1.target[1], k2.target[2] - k1.target[2]) > 200 && near(k2.radius, k1.radius, 1), 'right-drag pans');
  const wheel = (dy, n = 1) => page.evaluate(([d, times]) => { const cv = document.querySelector('.ski-canvas'); for (let i = 0; i < times; i++) cv.dispatchEvent(new WheelEvent('wheel', { deltaY: d, clientX: 300, clientY: 300, bubbles: true, cancelable: true })); }, [dy, n]);
  await wheel(-300);
  const k3 = await camNow();
  check(k3.radius < k2.radius * 0.75, `the wheel zooms in (${k2.radius.toFixed(0)} -> ${k3.radius.toFixed(0)} m)`);
  await wheel(-400, 60); const kin = await camNow();
  await wheel(400, 80); const kout = await camNow();
  check(kin.radius >= 59 && kin.radius < 80 && kout.radius <= 3.41e5 && kout.radius > 3e5, `zoom is limited (${kin.radius.toFixed(0)} m to ${(kout.radius / 1000).toFixed(0)} km), so the camera cannot get lost`);
  // two-finger pinch
  await page.click('.ski-stop[data-stop="cut"]'); await settle();
  const p0 = (await metrics()).camera;
  await fire('pointerdown', cx - 60, cy, { id: 11, kind: 'touch' }); await fire('pointerdown', cx + 60, cy, { id: 12, kind: 'touch' });
  await fire('pointermove', cx - 120, cy, { id: 11, kind: 'touch' }); await fire('pointermove', cx + 120, cy, { id: 12, kind: 'touch' });
  await fire('pointerup', cx - 120, cy, { id: 11, kind: 'touch' }); await fire('pointerup', cx + 120, cy, { id: 12, kind: 'touch' });
  const p1 = await camNow();
  check(p1.radius < p0.radius * 0.7, `pinching zooms (${p0.radius.toFixed(0)} -> ${p1.radius.toFixed(0)} m)`);
  await page.focus('.ski-canvas'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+');
  const p2 = await camNow();
  check(p2.radius < p1.radius && Math.hypot(p2.position[0] - p1.position[0], p2.position[2] - p1.position[2]) > 50, 'arrow keys and + work on the focused canvas');
  await page.click('.ski-stop[data-stop="cut"]'); await settle();

  // --- tabs: runs and lifts
  await page.click('.ski-tab[data-tab="runs"]');
  check(await page.isVisible('.ski-drawer') && await page.getAttribute('.ski-tab[data-tab="runs"]', 'aria-selected') === 'true', 'the runs tab opens a drawer');
  check(await count('[data-run]:not([data-difficulty="terrain-park"])') === 187, `187 runs listed (got ${await count('[data-run]:not([data-difficulty="terrain-park"])')})`);
  check(await count('[data-run][data-difficulty="terrain-park"]') === 4 && await count('[data-run] svg.ski-mark') === 191, 'four terrain parks listed apart; every run carries a difficulty mark');
  await page.click('.ski-chip[data-peak="peak6"]');
  check(await count('[data-run]') === 33, `Peak 6 filter shows 33 runs (got ${await count('[data-run]')})`);
  await page.click('.ski-chip[data-diff="double-black"]');
  check(await count('[data-run]') === 20 && (await page.textContent('[data-bind="runCount"]')).includes('20 of 187'), 'Peak 6 + double black shows 20 of 187');
  await page.click('.ski-chip[data-peak="all"]');
  check(await count('[data-run]') === 73, `all peaks + double black shows 73 (got ${await count('[data-run]')})`);
  await page.click('.ski-chip[data-diff="all"]');
  await page.fill('[data-bind="search"]', "o'clock");
  check(await count('[data-run]') === 4, `search "o'clock" finds 4 (got ${await count('[data-run]')})`);
  await page.fill('[data-bind="search"]', '');
  check(await count('[data-run]') === 191, 'clearing filters restores the list');
  check(await count('.ski-liftbtn') === 35, `35 lifts listed (got ${await count('.ski-liftbtn')})`);
  await page.locator('.ski-liftbtn[data-lift="Beaver Run SuperChair"]').click();
  const liftCard = await page.textContent('.ski-liftcard');
  check(liftCard.includes('2,758 m') && liftCard.includes('485 m') && liftCard.includes('2,800 people') && await page.evaluate(() => window.__ski.scene.state.selectedLift === 'Beaver Run SuperChair'), 'lift card shows the real Beaver Run figures and the lift is highlighted in the model');
  check((await page.textContent('[data-panel="runs"]')).includes('schematic'), 'the lift arrangement is labelled schematic');
  if (!mobile) await shot('tab-runs');

  // --- tabs: engineering, the dials reshape the model
  await page.click('.ski-tab[data-tab="engineering"]');
  const outNum = async (k) => num(await page.textContent(`[data-out="l-${k}"]`));
  check(await outNum('toBaseFloorM') === u.depth.toBaseFloorM && (await page.textContent('[data-out="l-toBaseFloorM"]')).includes(`${en(u.depth.toBaseFloorFt)} ft`), `default base depth shows ${u.depth.toBaseFloorM} m and feet`);
  check(await outNum('lightingMW') === u.lightingMW && await outNum('totalPowerMW') === u.totalPowerMW && await outNum('annualGWh') === u.annualGWh, `default lighting ${u.lightingMW} MW, power ${u.totalPowerMW} MW, energy ${u.annualGWh} GWh`);
  if (!mobile) await shot('tab-engineering');
  const setDial = (key, pos) => setRange(`[data-dial="${key}"]`, pos);
  const glow0 = (await metrics()).glow;
  await setDial('lux', 0.72); await setDial('clearHeightM', 80); await setDial('rockCoverM', 120);
  await page.waitForTimeout(400);
  const over = await page.evaluate(() => ({ ...window.__ski.state.over }));
  check(over.clearHeightM === 80 && over.rockCoverM === 120 && over.lux > 2000, `dials moved: ${JSON.stringify(over)}`);
  const exp = recompute(BRECK, over), got = await page.evaluate(() => ({ ...window.__ski.values }));
  const bad = Object.keys(exp).filter((k) => rel(got[k], exp[k]) > 1e-9);
  check(bad.length === 0, `page values equal the formulas after moving the dials ${bad.join(' ')}`);
  check(await outNum('toBaseFloorM') === Math.round(exp.toBaseFloorM) && rel(await outNum('lightingMW'), exp.lightingMW) < 0.006 && rel(await outNum('totalPowerMW'), exp.totalPowerMW) < 0.006 && rel(await outNum('annualGWh'), exp.annualGWh) < 0.006, 'ledger shows the recomputed depth, lighting, power and energy');
  const m2 = await metrics(), Lx = layout(exp, assumptionValues(BRECK, over));
  check(near(m2.sky.max[1], -120, 0.01) && near(m2.sky.min[1] - m2.snow.min[1], 80, 0.01) && near(m2.snow.min[1], -exp.toBaseFloorM, 0.01) && near(m2.snow.max[2] - m2.snow.min[2], Lx.D, 0.01) && m2.snow.min[1] < m.snow.min[1] - 80,
    `the model follows: cover ${(-m2.sky.max[1]).toFixed(0)} m, clear height ${(m2.sky.min[1] - m2.snow.min[1]).toFixed(0)} m, base ${(-m2.snow.min[1]).toFixed(0)} m, hall ${(m2.snow.max[2] - m2.snow.min[2]).toFixed(0)} m wide (was ${L0.D.toFixed(0)})`);
  check(m2.glow > glow0 + 0.05 && near(m2.pillarBox.width, exp.pillarWidthM, 0.01) && near(m2.heapCone.max[1], heapFor(exp.volumeM3).heightM, 0.5), 'brighter sky, wider pillars and a bigger heap follow the dials too');
  check(num(await chip('depth')) === Math.round(exp.toBaseFloorM) && num(await chip('resorts')) === allOfThem(exp).count, 'the figure chips follow');
  if (!mobile) await shot('dials-moved');
  await page.click('[data-reset]'); await page.waitForTimeout(400);
  const m3 = await metrics();
  check(await outNum('lightingMW') === u.lightingMW && await outNum('toBaseFloorM') === u.depth.toBaseFloorM && near(m3.snow.min[1], m.snow.min[1], 0.01) && near(m3.sky.max[1], -a0.rockCoverM, 0.01), 'reset returns the figures and the model to the research defaults');

  // --- tabs: all of them
  await page.click('.ski-tab[data-tab="all"]');
  const allText = async (k) => (await page.textContent(`[data-all="${k}"]`)).trim();
  check(num(await allText('count')) === all0.count && (await allText('formula')).includes(`${en(all0.exact, 1)} → ${all0.count} resorts`), `"All ${all0.count}" tab: ${await allText('formula')}`);
  check(rel(num(await allText('rock')), all0.rockGt) < 0.006 && (await allText('rock')).includes('Gt') && (await allText('rock')).includes('km³') && (await allText('rock')).includes('est.'), `combined excavation: ${await allText('rock')}`);
  check(num(await allText('area')) === Math.round(all0.areaShare * 100) && (await allText('area')).includes(en(CITY_LAND_KM2)), `share under the city: ${await allText('area')}`);
  check(rel(num(await allText('power')), all0.powerGW) < 0.006 && (await allText('energy')).includes(`${en(all0.generationShare * 100, 1)}% of US generation`) && (await allText('energy')).includes('EIA'), `combined power: ${await allText('power')}; ${await allText('energy')}`);
  check((await allText('years')).startsWith(`${all0.yearsFast.toFixed(1)} to ${all0.yearsSlow.toFixed(1)} years`) && (await allText('crewsOut')).startsWith(String(all0.count)), `dig time with ${all0.count} crews: ${(await allText('years')).slice(0, 24)}`);
  await setRange('[data-crews]', 20);
  const t20 = allOfThem(c0, BRECK, 20);
  check(rel(num(await allText('years')), t20.yearsFast) < 0.006 && (await allText('crewsOut')).startsWith('20'), `with 20 crews: ${(await allText('years')).slice(0, 24)}`);
  check((await page.textContent('[data-all="honesty"]')).includes('Estimates'), 'the tab says which numbers are estimates');
  if (!mobile) await shot('tab-all');
  await page.click('[data-showall]'); await settle();
  check(await page.evaluate(() => window.__ski.state.stop === 'all' && window.__ski.scene.metrics().megaVisible), '"Show them all" flies out to the megacity');
  if (!mobile) await shot('all-with-tab');

  // --- tabs: sources
  await page.click('.ski-tab[data-tab="sources"]');
  check(await count('.ski-notes li') === BRECK.notes.length && await count('.ski-sources li') === BRECK.sources.length + EXTRA_SOURCES.length, `all ${BRECK.notes.length} notes and ${BRECK.sources.length + EXTRA_SOURCES.length} sources listed`);
  check(await count('.ski-sources a[href*="eia.gov"]') === 1 && await count('.ski-sources a[href*="USS_Gerald_R._Ford"]') === 1, 'the EIA and reference-object sources are cited');
  check(await count('.ski-table tr') === Object.keys(u.assumptions).length, 'every assumption is in the table');
  if (!mobile) await shot('tab-sources');
  await page.keyboard.press('Escape');
  check(!(await page.isVisible('.ski-drawer')) && await page.evaluate(() => document.activeElement.dataset.tab === 'sources'), 'Escape closes the drawer and returns focus to its tab');

  // --- layout, then destroy
  const lay = await page.evaluate(() => ({ over: document.scrollingElement.scrollWidth - window.innerWidth, v: document.scrollingElement.scrollHeight - window.innerHeight }));
  check(lay.over <= 0 && lay.v <= 0, `no page overflow (${lay.over}px, ${lay.v}px)`);
  check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
  const gone = await page.evaluate(async () => { const sc = window.__ski.scene; window.__ski.destroy(); await new Promise((r) => setTimeout(r, 60)); return { lost: sc.contextLost(), dom: document.querySelector('.ski') === null, labels: document.querySelectorAll('.ski3d-label').length }; });
  check(gone.lost && gone.dom && gone.labels === 0, 'destroy() removes the explorer and frees the GL context');
  await ctx.close();
}

// Motion on (no reduced-motion): flights animate, the idle scene turns slowly, and the frame rate is reported.
async function runMotion(browser) {
  console.log('\n== motion and frame rate 1280x800');
  const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 }, { reducedMotion: 'no-preference' });
  const camT = () => page.evaluate(() => { const c = window.__ski.scene.metrics().camera; return c; });
  const a = await camT(); await page.waitForTimeout(1500); const b = await camT();
  check(Math.hypot(b.position[0] - a.position[0], b.position[2] - a.position[2]) > 20 && !b.flying, 'idle hero turns slowly until the reader takes over');
  await page.click('.ski-stop[data-stop="heap"]');
  await page.waitForTimeout(250);
  const mid = await camT();
  await page.waitForFunction(() => !window.__ski.scene.metrics().camera.flying, null, { timeout: 30000 });
  const end = await page.evaluate(() => { const s = window.__ski.scene, st = s.stops().heap, c = s.metrics().camera; return Math.hypot(c.target[0] - st.target.x, c.target[1] - st.target.y, c.target[2] - st.target.z); });
  check(mid.flying && end < 1, 'a stop flies the camera there');
  await page.waitForTimeout(600); const still = await camT(); await page.waitForTimeout(600); const still2 = await camT();
  check(Math.hypot(still2.position[0] - still.position[0], still2.position[2] - still.position[2]) < 0.5, 'no auto-rotation after the reader has chosen a view');
  await page.click('.ski-stop[data-stop="cut"]');
  await page.waitForFunction(() => !window.__ski.scene.metrics().camera.flying, null, { timeout: 30000 });
  const r0 = await page.evaluate(() => window.__ski.scene.renders); await page.waitForTimeout(3000);
  const f = await page.evaluate(() => ({ renders: window.__ski.scene.renders, fps: window.__ski.scene.fps, pr: window.__ski.scene.pixelRatio, sw: window.__ski.scene.software, info: window.__ski.scene.renderer.info.render }));
  console.log(`  note  software GL: ${((f.renders - r0) / 3).toFixed(1)} frames/s at pixel ratio ${f.pr.toFixed(2)}; ${f.info.calls} draw calls, ${en(f.info.triangles)} triangles, ${en(f.info.points)} points`);
  check(f.renders - r0 >= 3 && f.info.calls < 400 && f.info.triangles < 400000, `the scene animates and stays light: ${f.info.calls} draw calls, ${en(f.info.triangles)} triangles`);
  check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}

// The host's sheet: a flex column whose stage is the only place the explorer may fill.
async function runModalLike(browser) {
  console.log('\n== inside a modal-like container 1280x800');
  const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 });
  const r = await page.evaluate(async () => {
    window.__ski.destroy();
    document.getElementById('ski').remove();
    const sheet = document.createElement('div'); sheet.style.cssText = 'position:fixed;left:40px;top:30px;width:1100px;height:700px;display:flex;flex-direction:column;background:#fff';
    sheet.innerHTML = '<header style="flex:none;height:48px"></header><div id="stage" style="flex:1;min-height:0;overflow:auto;position:relative"></div>';
    document.body.appendChild(sheet);
    const { openSki } = await import('./src/ski.js');
    const h = openSki({ attraction: { name: 'Big Sur <b>' }, container: document.getElementById('stage') });
    window.__ski = h; await h.ready;
    const st = document.getElementById('stage'), root = st.firstElementChild, a = root.getBoundingClientRect(), b = st.getBoundingClientRect(), cv = root.querySelector('canvas');
    return { fills: Math.abs(a.width - b.width) < 2 && Math.abs(a.height - b.height) < 2, scroll: st.scrollHeight - st.clientHeight, canvas: [cv.clientWidth, cv.clientHeight], kicker: root.querySelector('.ski-kicker').textContent, links: document.head.querySelectorAll('link[data-ski-css]').length, mode: h.mode };
  });
  check(r.mode === '3d' && r.fills && r.scroll <= 1 && r.canvas[0] === 1100 && r.canvas[1] === 652, `the explorer fills the stage exactly (${r.canvas.join('x')}) and adds no scrolling`);
  check(r.kicker.startsWith('Beneath Big Sur <b>') && r.links === 1, 'the attraction name is shown as text; the stylesheet is linked once');
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(out, 'ski3d-modal-like.png') });
  check(await page.evaluate(() => { window.__ski.destroy(); return document.getElementById('stage').childElementCount === 0; }), 'destroy() empties the stage');
  check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}

// WebGL off: the same layout as a 2D section, with the tabs and dials still working.
async function runFallback(browser) {
  console.log('\n== 2D fallback (WebGL disabled) 1280x800');
  for (const how of ['getContext returns null', '?webgl=0']) {
    const { ctx, page, errors } = await open(browser, { width: 1280, height: 800 }, how === '?webgl=0' ? { url: 'ski.html?webgl=0' } : { noWebGL: true });
    const s = await page.evaluate(() => ({ mode: window.__ski.mode, canvasHidden: document.querySelector('.ski-canvas').hidden, svg: !!document.querySelector('svg.ski2d'), tools: document.querySelector('.ski-tools').hidden, note: document.querySelector('.ski-note').textContent, hall: window.__ski.flat.metrics().hall }));
    check(s.mode === '2d' && s.canvasHidden && s.svg && s.tools && s.note.includes('2D section'), `${how}: the 2D section takes over and says so`);
    check(near(s.hall.width, L0.W, 1) && near(s.hall.y, a0.rockCoverM, 1) && near(s.hall.y + s.hall.height, c0.toBaseFloorM, 1), `${how}: hall drawn ${s.hall.width.toFixed(0)} m long, from ${s.hall.y.toFixed(0)} m to ${(s.hall.y + s.hall.height).toFixed(0)} m down`);
    if (how !== '?webgl=0') {
      const scale = await page.evaluate(() => { const h = document.querySelector('.ski2d-hall').getBoundingClientRect(), b = document.querySelector('[data-ref="burj"]').getBoundingClientRect(), hb = document.querySelector('.ski2d-hall').getBBox(); return { kx: h.width / hb.width, ky: h.height / hb.height, burjM: b.height / (h.height / hb.height) }; });
      check(rel(scale.kx, scale.ky) < 0.01 && near(scale.burjM, 828, 3), `one scale on both axes (${scale.kx.toFixed(4)} px/m); Burj Khalifa drawn ${scale.burjM.toFixed(0)} m`);
      const vb0 = await page.getAttribute('svg.ski2d', 'viewBox');
      await page.click('.ski-stop[data-stop="base"]');
      check(await page.getAttribute('svg.ski2d', 'viewBox') !== vb0 && (await page.textContent('.ski-caption')).includes('1,146 m'), 'stops reframe the section');
      await page.click('.ski-stop[data-stop="cut"]');
      await page.screenshot({ path: join(out, 'ski3d-fallback.png') });
      await page.click('.ski-tab[data-tab="engineering"]');
      await page.evaluate(() => { const el = document.querySelector('[data-dial="rockCoverM"]'); el.value = '150'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      const h2 = await page.evaluate(() => window.__ski.flat.metrics().hall);
      check(near(h2.y, 150, 1) && num(await page.textContent('[data-chip="depth"] b')) === Math.round(recompute(BRECK, { rockCoverM: 150 }).toBaseFloorM), 'the dials still recompute and redraw the section');
      await page.click('.ski-tab[data-tab="runs"]');
      check(await page.locator('[data-run]:not([data-difficulty="terrain-park"])').count() === 187, '187 runs in the fallback too');
    }
    check(errors.length === 0, `${how}: no console errors ${errors.slice(0, 3).join(' | ')}`);
    check(await page.evaluate(() => { window.__ski.destroy(); return document.querySelector('.ski') === null; }), `${how}: destroy() removes the explorer`);
    await ctx.close();
  }
}

await ensureServer();
const browser = await chromium.launch({ args: GL_ARGS });
try {
  await run(browser, { width: 1440, height: 900 }, 'desktop');
  await run(browser, { width: 390, height: 844 }, 'mobile');
  await runMotion(browser);
  await runModalLike(browser);
  await runFallback(browser);
} finally { await browser.close(); if (server) server.kill(); }
console.log(failures.length ? `\n${failures.length} FAILED:\n - ${failures.join('\n - ')}` : '\nall ski checks passed');
process.exit(failures.length ? 1 : 0);
