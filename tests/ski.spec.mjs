// Underground Breckenridge explorer test: node tests/ski.spec.mjs
// 1. Node: src/ski.js recompute() equals tests/breck.test.mjs recompute() and the stored values.
// 2. Playwright: ski.html at 1440x900 and 390x844 (served on :8093, fonts from tests/vendor so no CDN is
//    needed): no console errors, 187 runs, filters, lift card, slider recompute, drawn scale, screenshots
//    to tests/out/ski-*.png.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { BRECK } from '../src/data/breckenridge.js';
import { recompute, DIALS } from '../src/ski.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const failures = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const rel = (x, y) => Math.abs(x - y) / Math.max(Math.abs(y), 1e-12);
const FT = 0.3048;

// ---------------------------------------------------------------- 1. formulas
console.log('== recompute');
{
  const ref = (await import('./breck.test.mjs')).recompute(BRECK);   // also runs the data test
  const mine = recompute(BRECK);
  const bad = Object.keys(ref).filter((k) => rel(mine[k], ref[k]) > 1e-12);
  check(bad.length === 0, `ski.js recompute matches breck.test.mjs on all ${Object.keys(ref).length} outputs ${bad.join(' ')}`);
  const u = BRECK.underground;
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
  const off = stored.filter(([k, v]) => rel(mine[k], v) > 0.01).map(([k]) => k);
  check(off.length === 0, `recompute at default settings equals the ${stored.length} stored values within 1% ${off.join(' ')}`);
  check(Math.round(mine.megacityCount) === u.perMegacityCount.value, 'megacity count rounds to the stored value');
  const u2 = recompute(BRECK, { lux: 1000 });
  check(rel(u2.lightingMW, u.lightingRangeMW.low) < 0.01, 'override lux=1000 reproduces the stored low lighting figure');
  check(DIALS.every((d) => { const v = BRECK.underground.assumptions[d.key].value; return v > d.min && v < d.max; }), 'dial ranges contain the research defaults');
}

// ---------------------------------------------------------------- 2. browser
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}
const { chromium } = loadPlaywright();
const PORT = Number(process.env.PORT || 8093);
let server = null;
async function ensureServer() {
  try { await fetch(`http://localhost:${PORT}/ski.html`); return; } catch {}
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(`http://localhost:${PORT}/ski.html`); return; } catch {} }
  throw new Error('server did not start');
}
const num = (s) => Number(String(s).replace(/,/g, '').replace('−', '-').match(/-?[\d.]+/)[0]);

async function run(vp, label) {
  console.log(`\n== ${label} ${vp.width}x${vp.height}`);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.width < 700 ? 2 : 1, hasTouch: vp.width < 700, isMobile: vp.width < 700, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto(`http://localhost:${PORT}/ski.html`);
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/fraunces/full.css' });
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/inter-tight/index.css' });
  await page.waitForSelector('.ski-stops button');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const shot = (name, opt = {}) => page.screenshot({ path: join(out, `ski-${label}-${name}.png`), ...opt });
  const elShot = async (sel, name) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: join(out, `ski-${label}-${name}.png`) }); };

  // --- descent: stops, captions, scale
  const u = BRECK.underground, c0 = recompute(BRECK);
  await shot('0-top');
  const nStops = await page.locator('.ski-stops button').count();
  check(nStops === 6, `six stops (got ${nStops})`);
  for (let i = 0; i < nStops; i++) {
    await page.evaluate((n) => window.__ski.goTo(n), i);
    await page.waitForTimeout(120);
    await elShot('.ski-stage', `stop${i + 1}`);
  }
  check((await page.textContent('.ski-caption')).includes('3,800 m'), 'last caption cites the Mponeng depth from the data');
  // drawn sizes against the numbers, both axes, at two zooms
  for (const stop of [0, 4]) {
    await page.evaluate((n) => window.__ski.goTo(n), stop);
    const g = await page.evaluate(() => {
      const k = window.__ski.state.cam.k, r = (sel) => document.querySelector(sel).getBoundingClientRect();
      const hall = r('.ski-hall'), sump = r('.ski-sump'), burj = r('.ski-burj'), grass = document.querySelector('.ski-world > rect[fill="#5f8f55"]').getBoundingClientRect();
      const surfaceY = grass.top + grass.height * 2.2 / 4;
      return { k, hallW: hall.width / k, hallTop: (hall.top - surfaceY) / k, hallBottom: (hall.bottom - surfaceY) / k, sumpH: sump.height / k, sumpBottom: (sump.bottom - surfaceY) / k, burjH: burj.height / k };
    });
    const tol = 3 / g.k + 1;   // 3 px of stroke and rounding, in metres
    const a = u.assumptions;
    check(Math.abs(g.hallTop - a.rockCoverM.value) < tol, `stop ${stop + 1}: rock cover drawn ${g.hallTop.toFixed(1)} m vs ${a.rockCoverM.value} m (scale ${g.k.toFixed(3)} px/m)`);
    check(Math.abs(g.hallBottom - c0.toBaseFloorM) < tol, `stop ${stop + 1}: base floor drawn ${g.hallBottom.toFixed(1)} m vs ${c0.toBaseFloorM.toFixed(1)} m`);
    check(Math.abs(g.sumpBottom - c0.totalM) < tol, `stop ${stop + 1}: bottom of dig drawn ${g.sumpBottom.toFixed(1)} m vs ${c0.totalM.toFixed(1)} m`);
    check(Math.abs(g.burjH - 828) < tol, `stop ${stop + 1}: Burj Khalifa drawn ${g.burjH.toFixed(1)} m vs 828 m`);
    check(Math.abs(g.hallW - (BRECK.envelope.ewKm * 1000 + 90)) < tol, `stop ${stop + 1}: hall length drawn ${g.hallW.toFixed(0)} m vs ${BRECK.envelope.ewKm * 1000} m + landing (same px/m across as down)`);
  }
  // keyboard on the scrubber
  await page.evaluate(() => window.__ski.goTo(0));
  await page.focus('[data-bind="scrub"]');
  for (let i = 0; i < 100; i++) await page.keyboard.press('ArrowRight');
  check(await page.evaluate(() => window.__ski.state.t) > 0.9, 'arrow keys on the depth control descend');
  check((await page.textContent('[data-bind="capDepth"]')).startsWith('Stop 2'), 'caption follows the control');
  await page.evaluate(() => window.__ski.goTo(0));

  // --- runs and filters
  const count = (sel) => page.locator(sel).count();
  check(await count('[data-run]:not([data-difficulty="terrain-park"])') === 187, `187 runs listed (got ${await count('[data-run]:not([data-difficulty="terrain-park"])')})`);
  check(await count('[data-run][data-difficulty="terrain-park"]') === 4, 'four terrain parks listed apart');
  check(await count('[data-run] svg.ski-mark') === 191, 'every run carries a difficulty mark');
  await page.click('.ski-chip[data-peak="peak6"]');
  check(await count('[data-run]') === 33, `Peak 6 filter shows 33 runs (got ${await count('[data-run]')})`);
  await page.click('.ski-chip[data-diff="double-black"]');
  check(await count('[data-run]') === 20, `Peak 6 + double black shows 20 (got ${await count('[data-run]')})`);
  check((await page.textContent('[data-bind="runCount"]')).includes('20 of 187'), 'count line says 20 of 187');
  await page.click('.ski-chip[data-peak="all"]');
  check(await count('[data-run]') === 73, `all peaks + double black shows 73 (got ${await count('[data-run]')})`);
  await page.click('.ski-chip[data-diff="all"]');
  await page.fill('[data-bind="search"]', "o'clock");
  check(await count('[data-run]') === 4, `search "o'clock" finds 4 (got ${await count('[data-run]')})`);
  await page.fill('[data-bind="search"]', '');
  check(await count('[data-run]') === 191, 'clearing filters restores the list');
  // lifts
  check(await count('.ski-liftbtn') === 35, `35 lifts listed (got ${await count('.ski-liftbtn')})`);
  check(await count('.ski-fan-lift') === 23, `23 lifts with both dimensions drawn (got ${await count('.ski-fan-lift')})`);
  await page.click('.ski-liftbtn[data-lift="Beaver Run SuperChair"]');
  const card = await page.textContent('.ski-liftcard');
  check(card.includes('2,758 m') && card.includes('485 m') && card.includes('2,800 people'), 'lift card shows the real Beaver Run figures');
  const fan = await page.evaluate(() => {
    const p = document.querySelector('.ski-fan-lift.is-sel path').getBoundingClientRect();
    const top = document.querySelector('.ski-fan-top').getBoundingClientRect(), axis = document.querySelector('.ski-fan-axis').getBoundingClientRect();
    return { ratio: p.height / p.width, vertPx: axis.bottom - top.top, risePx: p.height };
  });
  const bl = BRECK.lifts.find((l) => l.name === 'Beaver Run SuperChair');
  check(Math.abs(fan.ratio - bl.verticalM / Math.sqrt(bl.lengthM ** 2 - bl.verticalM ** 2)) < 0.01, `lift drawn at true gradient (${fan.ratio.toFixed(3)})`);
  check(Math.abs(fan.risePx / fan.vertPx - bl.verticalM / c0.verticalM) < 0.01, 'lift rise is to scale with the full vertical');
  await elShot('.ski-mgrid', 'mountain');
  await elShot('.ski-runs', 'runs');

  // --- ledger and dials
  const outNum = async (k) => num(await page.textContent(`[data-out="${k}"]`));
  check(await outNum('toBaseFloorM') === u.depth.toBaseFloorM, `default base depth shows ${u.depth.toBaseFloorM} m`);
  check((await page.textContent('[data-out="toBaseFloorM"]')).includes(`${u.depth.toBaseFloorFt.toLocaleString('en-US')} ft`), 'and in feet');
  check(await outNum('lightingMW') === u.lightingMW, `default lighting shows ${u.lightingMW} MW`);
  check(await outNum('totalPowerMW') === u.totalPowerMW, `default power shows ${u.totalPowerMW} MW`);
  check(await outNum('annualGWh') === u.annualGWh, `default energy shows ${u.annualGWh} GWh`);
  const needText = await page.textContent('.ski-need');
  check(needText.trim().startsWith(String(u.perMegacityCount.value)), 'megacity need shows 21');
  await elShot('.ski-lgrid', 'ledger');
  const setDial = (key, pos) => page.evaluate(([k, p]) => { const el = document.querySelector(`[data-dial="${k}"]`); el.value = String(p); el.dispatchEvent(new Event('input', { bubbles: true })); }, [key, pos]);
  await setDial('lux', 0.72); await setDial('clearHeightM', 80); await setDial('rockCoverM', 120);
  const over = await page.evaluate(() => ({ ...window.__ski.state.over }));
  check(over.clearHeightM === 80 && over.rockCoverM === 120 && over.lux > 2000, `dials moved: ${JSON.stringify(over)}`);
  const exp = recompute(BRECK, over), got = await page.evaluate(() => ({ ...window.__ski.values }));
  const bad = Object.keys(exp).filter((k) => rel(got[k], exp[k]) > 1e-9);
  check(bad.length === 0, `page values equal the formulas after moving the dials ${bad.join(' ')}`);
  check(await outNum('toBaseFloorM') === Math.round(exp.toBaseFloorM), `base depth display ${Math.round(exp.toBaseFloorM)} m`);
  check(rel(await outNum('lightingMW'), exp.lightingMW) < 0.006, `lighting display matches ${exp.lightingMW.toFixed(1)} MW`);
  check(rel(await outNum('totalPowerMW'), exp.totalPowerMW) < 0.006, `power display matches ${exp.totalPowerMW.toFixed(1)} MW`);
  check(rel(await outNum('annualGWh'), exp.annualGWh) < 0.006, `energy display matches ${exp.annualGWh.toFixed(0)} GWh`);
  const drawnCover = await page.evaluate(() => { window.__ski.goTo(1); const k = window.__ski.state.cam.k; const h = document.querySelector('.ski-portalshaft').getBoundingClientRect(); return h.height / k; });
  check(Math.abs(drawnCover - 120) < 2, `drawing follows the dial: rock cover drawn ${drawnCover.toFixed(1)} m`);
  await elShot('.ski-stage', 'stop2-moved');
  await page.click('[data-reset]');
  check(await outNum('lightingMW') === u.lightingMW && await outNum('toBaseFloorM') === u.depth.toBaseFloorM, 'reset returns to the stored figures');
  await page.evaluate(() => window.__ski.goTo(0));

  // --- honesty
  check(await count('.ski-details[open]') === 0, 'honesty panels are collapsed by default');
  await page.locator('.ski-details summary').first().click();
  check(await count('.ski-notes li') === BRECK.notes.length, 'all notes listed');
  check(await page.locator('.ski-sources li').count() === BRECK.sources.length, 'all sources listed');
  await page.locator('.ski-details summary').nth(1).click();
  await elShot('.ski-honesty', 'honesty');
  await page.locator('.ski-details summary').nth(1).click();
  await page.locator('.ski-details summary').first().click();

  // --- layout
  const overflow = await page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `no horizontal overflow (${overflow}px)`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('full', { fullPage: true });
  check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
  // destroy handle
  check(await page.evaluate(() => { window.__ski.destroy(); return document.querySelector('.ski') === null; }), 'destroy() removes the explorer');
  await browser.close();
}

await ensureServer();
try {
  await run({ width: 1440, height: 900 }, 'desktop');
  await run({ width: 390, height: 844 }, 'mobile');
} finally { if (server) server.kill(); }
console.log(failures.length ? `\n${failures.length} FAILED:\n - ${failures.join('\n - ')}` : '\nall ski checks passed');
process.exit(failures.length ? 1 : 0);
