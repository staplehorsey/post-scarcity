// "The Build" page test: node tests/build.spec.mjs
// 1. Node: the page model (src/build/model.js) against the data modules: hash round trip, pile
//    geometry (volume = mass / density), substitution rules.
// 2. Playwright: build.html at 1440x900 and 390x844, light and dark (served on :8171, fonts from
//    tests/vendor so no CDN is needed): no console errors; headline numbers on screen equal
//    computeBill / fleetNeeded / replicate outputs for the default and two changed settings; the
//    scale switch and sliders update figures; hash state round-trips; the piles are drawn to one
//    scale; screenshots of every section to tests/out/build-*.png.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as M from '../src/data/materials.js';
import * as R from '../src/data/robots.js';
import { US } from '../src/presets.js';
import * as B from '../src/build/model.js';
import * as F from '../src/build/format.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });
const failures = [];
const check = (cond, msg) => { if (!cond) { failures.push(msg); console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const rel = (x, y) => Math.abs(x - y) / Math.max(Math.abs(y), 1e-300);
const SCEN = R.DEFAULT_SCENARIO || Object.keys(R.SCENARIOS)[0];

// ---------------------------------------------------------------- 1. model
console.log('== model');
{
  const s = B.normalise({ scale: 'million', years: 37, timber: 0.25, alWire: true, lowClinker: true, scrap: 2, mix: 'solarHeavy', robotsBuild: true, p: 0.8, f: 2e6, g: 1.5, l: 12, h: 14.4, sc: Object.keys(R.SCENARIOS)[1] });
  check(JSON.stringify(B.decodeHash(B.encodeHash(s))) === JSON.stringify(s), `hash round trip keeps every key (${B.encodeHash(s)})`);
  check(JSON.stringify(B.decodeHash('#s=nonsense&y=900&t=7&mix=x&sc=nope')) === JSON.stringify(B.normalise({ years: 50, timber: 0.5 })), 'bad hash values fall back or clamp');
  const d = B.derive({ scale: 'family' });
  for (const p of d.piles) {
    const V = B.geometryVolume(p, p.geo), want = p.kg.central / B.DENSITIES[p.density].kgM3;
    check(rel(V, want) < 1e-9, `${p.id}: drawn solid ${V.toFixed(3)} m3 = ${(p.kg.central / 1000).toFixed(2)} t / ${B.DENSITIES[p.density].kgM3} kg/m3`);
  }
  const bill = M.computeBill();
  check(rel(d.piles.find((p) => p.id === 'concrete').kg.central, bill.perHousehold.materialsKg.concrete) < 1e-12, 'family concrete = computeBill().perHousehold');
  check(rel(B.derive({ scale: 'building' }).piles[0].kg.central, bill.perBuilding.materialsKg.concrete) < 1e-9, 'building concrete = computeBill().perBuilding');
  check(rel(B.derive({ scale: 'million' }).piles[0].kg.central, bill.perMillionHouseholds.materialsKg.concrete) < 1e-9, 'million concrete = computeBill().perMillionHouseholds');
  const title = M.SOURCES.find((x) => x.id === 'iea-cement').title;
  check(title.includes(String(B.SUBSTITUTIONS.lowClinker.from)) && title.includes(String(B.SUBSTITUTIONS.lowClinker.to)), 'low-clinker ratios are the ones in the IEA source line');
  const lc = B.derive({ scale: 'everyone', lowClinker: true }), base = B.derive({ scale: 'everyone' });
  const cem = (x) => x.range.central.components.home.cement;
  check(rel(cem(lc) / cem(base), B.SUBSTITUTIONS.lowClinker.to / B.SUBSTITUTIONS.lowClinker.from) < 1e-9 && lc.production.rows.find((r) => r.id === 'cement').kg.central < base.production.rows.find((r) => r.id === 'cement').kg.central, 'low-clinker scales the cement in building concrete by 0.57 / 0.71');
  const al = B.derive({ scale: 'everyone', alWire: true });
  check(al.piles.find((p) => p.id === 'copper').kg.central < base.piles.find((p) => p.id === 'copper').kg.central && al.piles.find((p) => p.id === 'aluminum').kg.central > base.piles.find((p) => p.id === 'aluminum').kg.central, 'aluminum wiring lowers copper and raises aluminum');
  check(B.scenarioList().filter((x) => x.isDefault).length === 1 && B.scenarioList().find((x) => x.isDefault).id === SCEN, `one headline scenario, the module's default (${SCEN})`);
  check(B.scenarioList().length === new Set(Object.values(R.SCENARIOS)).size, `every scenario in the module is drawn once (${B.scenarioList().length})`);
}

// ---------------------------------------------------------------- expected values, straight from the data modules
function expected(state) {
  const N = state.scale === 'family' ? 1 : state.scale === 'million' ? 1e6 : state.scale === 'building' ? M.computeBill().householdsPerBuilding : US.households;
  const t = state.timber || 0;
  const bill = M.computeBill({ households: N, population: N * US.population / US.households, mix: { highrise: 0.7 * (1 - t), midrise: 0.3 * (1 - t), timber: t }, energyMix: state.mix || 'balanced', buildYears: [state.years] });
  const ro = {}; if (state.p != null) ro.productivity = state.p; if (state.h != null) ro.onsiteHoursPerM2 = state.h;
  const L = R.labourForBuild({ households: N, ...ro }), fleet = R.fleetNeeded({ households: N, ...ro }).forBuild(state.years);
  const run = R.replicate({ id: SCEN, targetBuildYears: state.years, ...ro });
  const k = bill.national.materialsKg;
  return {
    'big-concrete': [k.concrete, F.massRange({ central: k.concrete, low: 0, high: 0 }).v],
    'big-steel': [k.steel, F.massRange({ central: k.steel, low: 0, high: 0 }).v],
    'big-copper': [k.copper, F.massRange({ central: k.copper, low: 0, high: 0 }).v],
    'pile-concrete': [k.concrete, null],
    'cement-factor': [bill.expansion.cement.byYears[state.years].usExpansionFactor, F.factor(bill.expansion.cement.byYears[state.years].usExpansionFactor)],
    'cement-years': [bill.expansion.cement.yearsOfUSOutput, F.duration(bill.expansion.cement.yearsOfUSOutput, 3).v],
    elec: [bill.national.electricityKWhPerYr, F.energy(bill.national.electricityKWhPerYr).v],
    'elec-share': [bill.energyExpansion.electricity.shareOfUSGeneration, null],
    'embodied-years': [bill.energyExpansion.embodied.yearsOfUSPrimaryEnergy, null],
    hours: [L.totalHours, F.hours(L.totalHours).v],
    'years-work': [L.yearsOfAllUsWork, null],
    fleet: [fleet, F.count(fleet)],
    'robots-per-hh': [fleet / N, F.sig(fleet / N, 2)],
    'fleet-twh': [R.fleetLifecycle({ households: N, ...ro, fleet }).fleetTWh, null],
    'complete-year': [run.completeYear, F.year(run.completeYear)],
    'peak-factories': [run.peakFactories, F.count(run.peakFactories, 3)],
  };
}
async function compare(page, state, label) {
  const exp = expected(state);
  const got = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => { const el = document.querySelector(`[data-bind="${k}"]`); return [k, el ? { v: Number(el.dataset.v), text: el.textContent.trim() } : null]; })), Object.keys(exp));
  const bad = [];
  for (const [k, [v, text]] of Object.entries(exp)) {
    if (!got[k]) { bad.push(`${k} missing`); continue; }
    if (rel(got[k].v, v) > 1e-9) bad.push(`${k} ${got[k].v} != ${v}`);
    if (text !== null && !got[k].text.startsWith(text)) bad.push(`${k} text "${got[k].text}" != "${text}"`);
  }
  check(bad.length === 0, `${label}: ${Object.keys(exp).length} on-screen headline numbers equal the data modules' outputs ${bad.join('; ')}`);
}

// ---------------------------------------------------------------- 2. browser
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}
const { chromium } = loadPlaywright();
const PORT = Number(process.env.PORT || 8171);
const URL0 = `http://localhost:${PORT}/build.html`;
let server = null;
async function ensureServer() {
  try { await fetch(URL0); return; } catch {}
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(URL0); return; } catch {} }
  throw new Error('server did not start');
}
const SECS = ['pile', 'make', 'power', 'work', 'robots', 'rep', 'sure'];

async function open(ctx, hash = '') {
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto(URL0 + hash);
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/fraunces/full.css' });
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/inter-tight/index.css' });
  await page.addStyleTag({ content: ':root{--font-ui:"Inter Tight Variable",system-ui,sans-serif;--font-display:"Fraunces Variable",Georgia,serif}' });
  await page.waitForSelector('body[data-status="ready"]');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(250);
  return { page, errors };
}

async function run(vp, label, scheme, full) {
  console.log(`\n== ${label} ${vp.width}x${vp.height} ${scheme}`);
  const browser = await chromium.launch();
  const mobile = vp.width < 700;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce', colorScheme: scheme });
  const { page, errors } = await open(ctx);
  const tag = `${label}-${scheme}`;
  const shots = async (suffix = '') => {
    const st = await page.addStyleTag({ content: '.hud{position:static!important}.dock{display:none!important}' });
    for (let i = 0; i < SECS.length; i++) {
      const el = page.locator(`#sec-${SECS[i]}`);
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(60);
      await el.screenshot({ path: join(out, `build-${tag}-${i + 1}-${SECS[i]}${suffix}.png`) });
    }
    await st.evaluate((n) => n.remove());
  };
  const viewShot = async (sec, name) => { await page.evaluate((id) => { const el = document.getElementById('sec-' + id); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - document.getElementById('hud').offsetHeight); }, sec); await page.waitForTimeout(80); await page.screenshot({ path: join(out, `build-${tag}-view-${name}.png`) }); };

  check(await page.locator('.sec').count() === 7, 'seven sections');
  check(await page.locator('.hud a[href="index.html"], .foot a[href="index.html"]').count() >= 1 && await page.locator('a[href="homes.html"]').count() >= 1, 'links back to the sim and the homes');
  await compare(page, { scale: 'family', years: 20 }, 'default (one family, 20 years)');
  check((await page.evaluate(() => location.hash)).startsWith('#s=family&y=20'), 'default state is written to the hash');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');

  // drawn to one scale
  const geo = await page.evaluate(() => {
    const svg = document.querySelector('.pile-svg'), k = Number(svg.dataset.k);
    return { k, bar: { m: Number(svg.querySelector('.scalebar').dataset.metres), px: svg.querySelector('.scalebar path').getBBox().width }, items: [...svg.querySelectorAll('.pile-item')].map((g) => { const b = g.querySelector('.pile-shape').getBBox(); return { ...g.dataset, bw: b.width, bh: b.height }; }) };
  });
  const C = Math.cos(Math.PI / 6);
  const bad = [];
  for (const it of geo.items) {
    const n = (key) => Number(it[key]);
    let w = null, h = null, vol = null;
    if (it.shape === 'box') { w = (n('w') + n('d')) * C; h = n('h') + (n('w') + n('d')) / 2; vol = n('w') * n('d') * n('h'); }
    if (it.shape === 'cone') { w = 2 * n('r') * Math.SQRT2 * C; vol = Math.PI * n('r') ** 2 * n('h') / 3; }
    if (it.shape === 'reel') { w = 2 * n('r') * Math.SQRT2 * C; h = n('h') + 2 * n('r') * Math.SQRT2 / 2; vol = Math.PI * (n('r') ** 2 - n('bore') ** 2) * n('h'); }
    if (it.shape === 'person') h = n('h');
    if (w !== null && Math.abs(it.bw - w * geo.k) > 1.5) bad.push(`${it.id} width ${it.bw.toFixed(1)}px vs ${(w * geo.k).toFixed(1)}`);
    if (h !== null && Math.abs(it.bh - h * geo.k) > 1.5) bad.push(`${it.id} height ${it.bh.toFixed(1)}px vs ${(h * geo.k).toFixed(1)}`);
    if (it.kind === 'pile' && rel(vol, n('kg') / n('rho')) > 1e-6) bad.push(`${it.id} volume ${vol} vs ${n('kg') / n('rho')}`);
  }
  check(bad.length === 0 && geo.items.filter((i) => i.kind === 'pile').length === 7, `seven piles and ${geo.items.length - 7} reference objects share one scale (${geo.k.toFixed(2)} px/m): drawn px = metres x k, volume = mass / density ${bad.join('; ')}`);
  check(Math.abs(geo.bar.px - geo.bar.m * geo.k) < 1, `scale bar: ${geo.bar.m} m drawn ${geo.bar.px.toFixed(1)} px`);
  check(geo.items.some((i) => i.id === 'person') && geo.items.some((i) => i.id === 'house'), 'a person and a house stand next to one family\'s pile');
  await shots();
  await viewShot('pile', 'pile-family');

  if (full) {
    // scale switch
    const before = await page.textContent('[data-bind="big-concrete"]');
    await page.click('[data-scale="everyone"]');
    check(await page.textContent('[data-bind="big-concrete"]') !== before && (await page.evaluate(() => location.hash)).includes('s=everyone'), 'scale switch changes the figures and the hash');
    await compare(page, { scale: 'everyone', years: 20 }, 'everyone, 20 years');
    const refs = await page.evaluate(() => [...document.querySelectorAll('.pile-item.ref')].map((g) => g.dataset.id));
    check(refs.includes('pyramid') || refs.includes('burj'), `at the scale of everyone the piles stand beside known objects (${refs.join(', ')})`);
    check(await page.locator('.pile-ghost').count() >= 5, 'a year of US output is drawn as a ghost outline');
    await viewShot('pile', 'pile-everyone');
    // keyboard on the radio group and the stepper
    await page.focus('[data-scale="everyone"]'); await page.keyboard.press('ArrowLeft');
    check((await page.evaluate(() => window.__build.state.scale)) === 'million', 'arrow keys move the scale switch');
    await viewShot('pile', 'pile-million');
    await page.click('[data-scale="building"]'); await viewShot('pile', 'pile-building');
    await page.click('[data-scale="everyone"]');
    // sliders
    const f0 = await page.getAttribute('[data-bind="fleet"]', 'data-v');
    await page.focus('#yearsRange'); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
    check(await page.evaluate(() => window.__build.state.years) === 30 && await page.getAttribute('[data-bind="fleet"]', 'data-v') !== f0, 'the duration slider (keyboard) changes the fleet');
    await page.focus('#timber'); await page.keyboard.press('End');
    await compare(page, { scale: 'everyone', years: 30, timber: 0.5 }, 'changed 1 (everyone, 30 years, half mass timber)');
    await viewShot('make', 'make-timber');
    // changed 2, through the hash
    await page.evaluate(() => { location.hash = '#s=million&y=10&mix=nuclearHeavy&p=1'; });
    await page.waitForFunction(() => window.__build.state.scale === 'million' && window.__build.state.p === 1);
    await compare(page, { scale: 'million', years: 10, mix: 'nuclearHeavy', p: 1 }, 'changed 2 (a million households, 10 years, nuclear-heavy, robot = person)');
    // a replication slider moves the completion year
    await page.evaluate(() => { location.hash = '#s=everyone&y=20'; });
    await page.waitForFunction(() => window.__build.state.scale === 'everyone' && window.__build.state.p === null);
    const y0 = await page.getAttribute('[data-bind="complete-year"]', 'data-v');
    await page.focus('[data-slider="p"]'); await page.keyboard.press('End');
    check(await page.evaluate(() => window.__build.state.p) === R_PARAMS_HIGH && await page.getAttribute('[data-bind="complete-year"]', 'data-v') !== y0, 'the productivity slider moves the completion year');
    await page.click('#resetSliders');
    check(await page.evaluate(() => window.__build.state.p) === null, 'reset returns the sliders to the scenario\'s own values');
    // toggles and levers
    const c0 = await page.getAttribute('[data-bind="copper-years"]', 'data-v');
    await page.click('[data-toggle="alWire"]');
    check(Number(await page.getAttribute('[data-bind="copper-years"]', 'data-v')) < Number(c0), 'the aluminum-wiring lever lowers copper');
    await page.click('[data-toggle="alWire"]');
    await page.click('[data-toggle="robotsBuild"]');
    const cap = R.materialsCapacity ? R.materialsCapacity({ id: SCEN, targetBuildYears: 20 }).byYears[20] : null;
    if (cap) check(rel(Number(await page.getAttribute('[data-bind="cap-cement"]', 'data-v')), cap.materials.cement.readyYear) < 1e-9 && (await page.getAttribute('[data-bind="limited-by"]', 'data-v')) === (cap.limitedBy || ''), `"labour is not a limit" shows materialsCapacity(): cement ready ${cap.materials.cement.readyYear.toFixed(1)}, limited by the ${cap.limitedBy}`);
    await viewShot('make', 'make-robots-build');
    await page.click('[data-toggle="robotsBuild"]');
    // scenarios, Tesla statements, play, popover
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-scenario]')].map((b) => b.dataset.scenario));
    check(ids.length === B.scenarioList().length, `${ids.length} scenario cards, one per scenario in the module`);
    for (const id of ids) check(rel(Number(await page.getAttribute(`[data-bind="done-${id}"]`, 'data-v')), R.replicate({ id, targetBuildYears: 20 }).completeYear) < 1e-9, `scenario ${id}: completion year equals replicate()`);
    await page.click(`[data-scenario="${ids[ids.length - 1]}"]`);
    check((await page.evaluate(() => location.hash)).includes('sc=' + ids[ids.length - 1]), 'picking a scenario goes into the hash');
    await page.click(`[data-scenario="${ids[0]}"]`);
    const T = R.TESLA_TIMELINE;
    check(await page.locator('.tl__pin').count() === T.length, `${T.length} dated Tesla markers`);
    check(await page.locator('.tl__pin--projection').count() === T.filter((t) => t.kind === 'projection').length, 'projections and delivered statements are marked apart');
    await page.click('[data-tesla="0"]');
    check(await page.textContent('[data-bind="tesla-text"]') === T[0].text, 'a marker shows the statement verbatim from TESLA_TIMELINE');
    await page.focus('#scrub'); await page.keyboard.press('Home'); for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowRight');
    const ro = await page.textContent(`[data-ro="${ids[0]}"]`);
    await page.screenshot({ path: join(out, `build-${tag}-view-rep-chart.png`) });
    check(/^2037: /.test(ro), `scrubbing by keyboard moves the playhead (${ro})`);
    await viewShot('rep', 'rep-scrubbed');
    await page.keyboard.press('End');
    await page.click('#sec-robots [data-know="fleet"]');
    check(await page.isVisible('#pop') && (await page.textContent('#pop')).includes('robot-hours'), 'the "how we know" popover opens with the formula');
    await page.screenshot({ path: join(out, `build-${tag}-popover.png`) });
    await page.click('[data-know-more="fleet"]');
    check(await page.evaluate(() => document.querySelector('details[data-key="sure-know"]').open && document.activeElement.id === 'know-fleet'), 'the popover links to the formula and sources in section 7');
    // hash round trip in a fresh page
    await page.evaluate(() => window.__build.set({ scale: 'everyone', years: 25, timber: 0.2, alWire: true, mix: 'solarHeavy', g: 1.5 }));
    const hash = await page.evaluate(() => location.hash), want = await page.evaluate(() => window.__build.headlines());
    const two = await open(ctx, hash);
    const got = await two.page.evaluate(() => ({ state: window.__build.state, h: window.__build.headlines() }));
    check(got.state.years === 25 && got.state.timber === 0.2 && got.state.alWire === true && got.state.mix === 'solarHeavy' && got.state.g === 1.5 && JSON.stringify(got.h) === JSON.stringify(want), `a fresh page opened at ${hash} shows the same state and headline numbers`);
    check(two.errors.length === 0, 'no console errors on the page opened from a hash ' + two.errors.slice(0, 2).join(' | '));
    await two.page.close();
    // the everyone view for the screenshots
    await page.evaluate(() => { location.hash = '#s=everyone&y=20'; });
    await page.waitForFunction(() => window.__build.state.scale === 'everyone' && window.__build.state.timber === 0);
    await page.waitForTimeout(100);
    await shots('-everyone');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow at the scale of everyone');
  }
  check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
  await browser.close();
}
const R_PARAMS_HIGH = R.PARAMS.productivity.high;

await ensureServer();
try {
  await run({ width: 1440, height: 900 }, 'desktop', 'light', true);
  await run({ width: 1440, height: 900 }, 'desktop', 'dark', false);
  await run({ width: 390, height: 844 }, 'mobile', 'light', true);
  await run({ width: 390, height: 844 }, 'mobile', 'dark', false);
  // 360 px: nothing spills
  {
    console.log('\n== narrow 360x780');
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const { page, errors } = await open(ctx, '#s=everyone&y=20');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow at 360 px');
    const spill = await page.evaluate(() => [...document.querySelectorAll('.sec *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && !el.closest('.tablewrap, .res, svg'); }).slice(0, 5).map((el) => el.className || el.tagName));
    check(spill.length === 0, `nothing spills past the right edge at 360 px ${spill.join(', ')}`);
    await page.screenshot({ path: join(out, 'build-narrow-360-top.png') });
    check(errors.length === 0, `no console errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
  }
} finally { if (server) server.kill(); }

console.log(failures.length ? `\n${failures.length} FAILED:\n  ${failures.join('\n  ')}` : '\nall build page checks passed');
process.exit(failures.length ? 1 : 0);
