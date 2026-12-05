// Screenshots of homes.html: node tests/homes.shot.mjs [buildingId]
// Serves the repo, opens the page at desktop 1440x900 and mobile 390x844 in light and dark,
// and saves tests/out/homes-<building>-<view>-<theme>-*.png. Google Fonts are replaced by the
// local @fontsource copies in tests/vendor when they are installed, and by nothing when not,
// so the script works offline. A building's old screenshots are deleted before it is photographed again, so a shot that is no longer
// taken (a floor that was renamed, a route that was dropped) cannot be mistaken for a current one.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'out');
mkdirSync(out, { recursive: true });

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const p of ['playwright', join(here, 'vendor', 'node_modules', 'playwright')]) { try { return require(p); } catch {} }
  return require(join(execSync('npm root -g').toString().trim(), 'playwright'));
}
const { chromium } = loadPlaywright();

const PORT = Number(process.env.PORT || 8093);
let server = null;
async function ensureServer() {
  const probe = async () => (await fetch(`http://localhost:${PORT}/homes.html`)).ok;
  try { if (await probe()) return; } catch {}
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 100)); try { if (await probe()) return; } catch {} }
  throw new Error('server did not start');
}

function localFontCss() {
  const base = join(here, 'vendor', 'node_modules', '@fontsource-variable');
  let css = '';
  for (const [pkg, files, family] of [['fraunces', ['full.css', 'full-italic.css'], 'Fraunces'], ['inter-tight', ['index.css'], 'Inter Tight']]) {
    for (const f of files) {
      const p = join(base, pkg, f);
      if (!existsSync(p)) continue;
      css += readFileSync(p, 'utf8').replace(/url\(\.\/files\//g, `url(http://localhost:${PORT}/tests/vendor/node_modules/@fontsource-variable/${pkg}/files/`).replace(/font-family:\s*'[^']+'/g, `font-family: '${family}'`);
    }
  }
  return css;
}
const fontCss = localFontCss();
// stale shots: every homes-<id>-<view>-<theme>-*.png of a building is removed the first time the run reaches that building
const cleared = new Set();
function clearStale(id) {
  if (cleared.has(id)) return;
  cleared.add(id);
  const re = new RegExp(`^homes-${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(desktop|mobile|narrow)-(light|dark)-.*\\.png$`);
  let n = 0;
  for (const f of readdirSync(out)) if (re.test(f)) { unlinkSync(join(out, f)); n++; }
  if (n) console.log(`  cleared ${n} old screenshot(s) of ${id}`);
}
/**
 * The densest drawn region of the floor viewer, in page coordinates: over the box that holds the rooms (not the whole stage, which also
 * holds the key), an 8 x 8 grid of room hit areas; the cell with the most, counting half of each neighbouring cell. Only the south-east
 * quarter of that box when quarter is 'se'. A fixed zoom point landed in the empty middle of a court or an arc.
 */
const densest = (page, quarter) => page.evaluate((q) => {
  const st = document.querySelector('.sec[id^="plans-"] .viewer__stage'), N = 8, g = new Array(N * N).fill(0);
  const pts = [...st.querySelectorAll('svg.hp .hit')].map((el) => el.getBoundingClientRect()).filter((b) => b.width || b.height).map((b) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2]);
  if (!pts.length) return null;
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])) + 1, y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1])) + 1;
  for (const [x, y] of pts) {
    const i = Math.min(N - 1, Math.floor(((x - x0) / (x1 - x0)) * N)), j = Math.min(N - 1, Math.floor(((y - y0) / (y1 - y0)) * N));
    if (q === 'se' && (i < N / 2 || j < N / 2)) continue;
    g[j * N + i]++;
  }
  let best = 0, at = null;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!g[j * N + i]) continue;
    let s = g[j * N + i];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if ((di || dj) && a >= 0 && b >= 0 && a < N && b < N) s += g[b * N + a] / 2; }
    if (s > best) { best = s; at = { x: x0 + ((i + 0.5) / N) * (x1 - x0), y: y0 + ((j + 0.5) / N) * (y1 - y0), n: g[j * N + i] }; }
  }
  return at;
}, quarter);
/** Room hit areas visible in the floor viewer: a zoomed shot with none is blank. */
const visibleHits = (page) => page.evaluate(() => {
  const st = document.querySelector('.sec[id^="plans-"] .viewer__stage'), r = st.getBoundingClientRect();
  return [...st.querySelectorAll('svg.hp .hit')].filter((el) => { const b = el.getBoundingClientRect(); return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom; }).length;
});
/** Zoom the floor viewer in on a page point (the viewer zooms 1.8 times about the point on a double-click). */
async function zoomOn(page, at, times = 3) { for (let i = 0; i < times; i++) { await page.mouse.dblclick(at.x, at.y); await page.waitForTimeout(250); } await page.waitForTimeout(400); }
// the sticky tab bar is laid flat while a section is photographed, so it is not printed over the top of a tall section (the tiers tables)
const flatBar = (page, on) => page.evaluate((v) => { let st = document.getElementById('shot-flat-bar'); if (v && !st) { st = document.createElement('style'); st.id = 'shot-flat-bar'; st.textContent = '.tabs-wrap{position:static!important}'; document.head.append(st); } if (!v && st) st.remove(); }, on);
const failures = [];
const check = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) failures.push(msg); };

async function run(browser, vp, name, theme, only) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vp.width < 700 ? 2 : 1, colorScheme: theme, hasTouch: vp.width < 700, isMobile: vp.width < 700 });
  const page = await ctx.newPage();
  const ctxTouch = vp.width < 700;
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: 'text/css', body: fontCss }));
  await page.route(/fonts\.gstatic\.com/, (r) => r.abort());
  await page.goto(`http://localhost:${PORT}/homes.html${only ? '#' + only : ''}`);
  await page.waitForFunction(() => document.body.dataset.status === 'ready');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const fonts = await page.evaluate(() => ({ fr: document.fonts.check('600 20px Fraunces'), it: document.fonts.check('16px "Inter Tight"'), n: document.fonts.size }));
  if (fontCss && !(fonts.fr && fonts.it)) console.log('  note: local fonts did not load', JSON.stringify(fonts));
  const ids = await page.evaluate(() => window.__homes.buildings.map((b) => b.id));
  const brokenIds = await page.evaluate(() => (window.__homes.broken || []).map((b) => `${b.id}: ${b.error}`));
  for (const q of brokenIds) console.log(`  BROKEN (not drawn, the others go on) ${q}`);
  if (only && !ids.includes(only)) { console.log(`  ${only} could not be loaded; nothing to photograph`); failures.push(`${only} is broken`); await ctx.close(); return; }
  console.log(`\n== ${name} ${vp.width}x${vp.height} ${theme}: ${ids.join(', ')}`);
  for (const id of only ? [only] : ids) {
    clearStale(id);
    await page.evaluate((i) => window.__homes.show(i), id);
    await page.waitForTimeout(500);
    const tag = `homes-${id}-${name}-${theme}`;
    // park the pointer and drop focus so no room is left in its hover or selected state in the pictures
    const calm = async () => { if (!ctxTouch) await page.mouse.move(2, 2); await page.evaluate(() => { document.activeElement?.blur?.(); for (const q of document.querySelectorAll('.hit.is-on')) q.classList.remove('is-on'); }); };
    await page.evaluate(() => window.scrollTo(0, 0));
    await calm();
    await page.screenshot({ path: join(out, `${tag}-0-top.png`) });
    await page.screenshot({ path: join(out, `${tag}-full.png`), fullPage: true });
    const shots = { hero: '.hero', stack: '.stack', floor: '.sec[id^="plans-"] .split', unit: '.sec[aria-labelledby^="u-"] .split', life: '.life', sun: '.sec[aria-labelledby^="sun-"]', schedule: '.sec[aria-labelledby^="a-"]', tiers: '.sec[aria-labelledby^="rp-"]' };
    await flatBar(page, true);
    for (const [k, sel] of Object.entries(shots)) {
      const loc = page.locator(sel).first();
      if (await loc.count()) { await loc.scrollIntoViewIfNeeded(); await calm(); await loc.screenshot({ path: join(out, `${tag}-${k}.png`) }); }
    }
    await flatBar(page, false);
    if (theme === 'light') {
      // every floor, then the overlays
      const floorBtns = page.locator('.sec[id^="plans-"] > .pick:not(.pick--routes) .btn');
      const firstFloor = await page.locator('.sec[id^="plans-"] > .pick:not(.pick--routes) .btn[aria-pressed="true"]').getAttribute('data-id');
      for (let i = 0; i < await floorBtns.count(); i++) {
        await floorBtns.nth(i).click();
        await page.waitForTimeout(350);
        const fid = await floorBtns.nth(i).getAttribute('data-id');
        await calm();
        await page.locator('.sec[id^="plans-"] .viewer').screenshot({ path: join(out, `${tag}-floor-${fid}.png`) });
      }
      await page.locator(`.sec[id^="plans-"] > .pick:not(.pick--routes) .btn[data-id="${firstFloor}"]`).click();
      await page.waitForTimeout(300);
      const tb = page.locator('.sec[id^="plans-"] .toolbar .btn');
      // every route of the building, chosen from the picker with the keyboard
      const routeBtns = page.locator('.sec[id^="plans-"] .pick--routes .btn');
      for (let i = 1; i < await routeBtns.count(); i++) {
        await routeBtns.nth(i).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(450); await calm();
        await page.locator('.sec[id^="plans-"] .split').screenshot({ path: join(out, `${tag}-route-${i}.png`) });
      }
      if (await routeBtns.count()) { await routeBtns.nth(0).click(); await page.waitForTimeout(250); }
      for (const label of ['Sightlines', 'Room names']) {
        const btn = tb.filter({ hasText: label });
        if (await btn.count()) { await btn.click(); await page.waitForTimeout(300); }
      }
      for (let i = 0; i < await floorBtns.count(); i++) {
        await floorBtns.nth(i).click(); await page.waitForTimeout(350); await calm();
        if (await page.locator('.sec[id^="plans-"] .sight-list li').count()) await page.locator('.sec[id^="plans-"] .split').screenshot({ path: join(out, `${tag}-sight-${await floorBtns.nth(i).getAttribute('data-id')}.png`) });
      }
      // a floor type on one of its levels, and in its second state
      const varBtns = page.locator('.sec[id^="plans-"] .variant .btn');
      for (let i = 0; i < await floorBtns.count(); i++) {
        await floorBtns.nth(i).click(); await page.waitForTimeout(300);
        for (let j = 0; j < await varBtns.count(); j++) {
          if ((await varBtns.nth(j).getAttribute('data-id')) === '') continue;
          await varBtns.nth(j).click(); await page.waitForTimeout(350); await calm();
          await page.locator('.sec[id^="plans-"] .viewer').screenshot({ path: join(out, `${tag}-variant-${await floorBtns.nth(i).getAttribute('data-id')}-${j}.png`) });
        }
      }
      await page.locator(`.sec[id^="plans-"] > .pick:not(.pick--routes) .btn[data-id="${firstFloor}"]`).click();
      await page.waitForTimeout(300);
      for (const label of ['Daylight']) { const btn = tb.filter({ hasText: label }); if (await btn.count()) { await btn.click(); await page.waitForTimeout(300); } }
      await calm();
      await page.locator('.sec[id^="plans-"] .split').screenshot({ path: join(out, `${tag}-floor-overlays.png`) });
      // the other section cuts
      const cutBtns = page.locator('.stack__draw .pick .btn');
      for (let i = 1; i < await cutBtns.count(); i++) { await cutBtns.nth(i).click(); await page.waitForTimeout(350); await calm(); await page.locator('.stack').screenshot({ path: join(out, `${tag}-stack-cut${i}.png`) }); }
      if (vp.width > 700) {
        // zoom in on the densest drawn region (labels are re-fitted for the new scale); a fixed point at the middle of the sheet was blank
        // for a court or an arc plan, whose middle is open ground
        const viewer = page.locator('.sec[id^="plans-"] .viewer');
        await viewer.scrollIntoViewIfNeeded();
        const reset = async () => { await page.locator('.sec[id^="plans-"] [data-z="reset"]').click(); await page.waitForTimeout(350); };
        const zoomShot = async (quarter, file) => {
          await reset();
          // the drawing in the middle of the window, and the sticky tab bar out of the way of the double-clicks
          await flatBar(page, true); await viewer.evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
          const at = (await densest(page, quarter)) || (await densest(page, null));
          if (!at) { check(false, `${id}: nothing drawn to zoom in on (${file})`); return; }
          await zoomOn(page, at); await calm();
          const n = await visibleHits(page);
          check(n > 0, `${id}: the ${file} shot shows rooms (${n} in view)`);
          await viewer.screenshot({ path: join(out, `${tag}-${file}.png`) });
          await flatBar(page, false);
        };
        await zoomShot(null, 'floor-zoom');
        // and the busiest part of the south-east quarter of the same floor, close up (in the sample: the home placed at 16 degrees)
        { const dl = tb.filter({ hasText: 'Daylight' }); if (await dl.count() && (await dl.getAttribute('aria-pressed')) === 'true') { await dl.click(); await page.waitForTimeout(300); } }
        await zoomShot('se', 'floor-zoom-se');
        // the state the residents voted in, with its badge and the picker labelled as their choice
        const voteBtn = page.locator('.sec[id^="plans-"] .pick--vote .btn .vote-badge');
        if (await voteBtn.count()) {
          await page.locator('.sec[id^="plans-"] [data-z="reset"]').click(); await page.waitForTimeout(300);
          await voteBtn.first().click(); await page.waitForTimeout(450); await calm();
          await page.locator('.sec[id^="plans-"]').screenshot({ path: join(out, `${tag}-vote.png`) });
          await page.locator('.sec[id^="plans-"] .pick--vote .btn').first().click(); await page.waitForTimeout(250);
        }
      }
      const unitBtns = page.locator('.sec[aria-labelledby^="u-"] > .pick .btn');
      for (let i = 0; i < await unitBtns.count(); i++) {
        await unitBtns.nth(i).click();
        await page.waitForTimeout(300);
        const uid = await unitBtns.nth(i).getAttribute('data-id');
        await calm();
        await page.locator('.sec[aria-labelledby^="u-"] .viewer').screenshot({ path: join(out, `${tag}-unit-${uid}.png`) });
        const ur = page.locator('.sec[aria-labelledby^="u-"] .pick--routes .btn');
        if (await ur.count() > 1) {
          await ur.nth(1).click(); await page.waitForTimeout(300);
          const sg = page.locator('.sec[aria-labelledby^="u-"] .toolbar .btn').filter({ hasText: 'Sightlines' });
          if (await sg.count()) { await sg.click(); await page.waitForTimeout(300); }
          await calm();
          await page.locator('.sec[aria-labelledby^="u-"] .split').screenshot({ path: join(out, `${tag}-unit-${uid}-route.png`) });
          if (await sg.count()) { await sg.click(); await page.waitForTimeout(200); }
        }
      }
      if (await unitBtns.count()) { await unitBtns.first().click(); await page.waitForTimeout(250); }
      const ub = page.locator('.sec[aria-labelledby^="u-"] .toolbar .btn');
      for (const label of ['Dimensions', 'Daylight']) { const btn = ub.filter({ hasText: label }); if (await btn.count()) { await btn.click(); await page.waitForTimeout(250); } }
      await calm();
      // a civic building has no homes, so no unit plan to photograph
      if (await page.locator('.sec[aria-labelledby^="u-"] .split').count()) await page.locator('.sec[aria-labelledby^="u-"] .split').screenshot({ path: join(out, `${tag}-unit-overlays.png`) });
    }
    const info = await page.evaluate(() => ({
      svgs: document.querySelectorAll('svg.hp').length, nan: [...document.querySelectorAll('svg.hp')].some((s) => /NaN|undefined/.test(s.outerHTML)),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1, hits: document.querySelectorAll('svg.hp .hit').length, units: !!document.querySelector('.sec[aria-labelledby^="u-"]'),
    }));
    check(info.svgs >= (info.units ? 4 : 3), `${id}: ${info.units ? 'four' : 'three'} drawings on the page (got ${info.svgs})`);
    check(!info.nan, `${id}: no NaN or undefined in the drawings`);
    check(!info.overflow, `${id}: no sideways scroll at ${vp.width}px`);
    check(info.hits > 10, `${id}: rooms can be hovered (${info.hits} hit areas)`);
  }
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

await ensureServer();
const browser = await chromium.launch();
const only = process.argv[2];
try {
  for (const theme of ['light', 'dark']) {
    await run(browser, { width: 1440, height: 900 }, 'desktop', theme, only);
    await run(browser, { width: 390, height: 844 }, 'mobile', theme, only);
  }
  // the narrowest supported width
  await run(browser, { width: 360, height: 740 }, 'narrow', 'light', only);
} finally {
  await browser.close();
  if (server) server.kill();
}
console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed; screenshots in tests/out/homes-*.png');
process.exit(failures.length ? 1 : 0);
