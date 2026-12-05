// Screenshots of plangen.html: node tests/plangen.shot.mjs [shape,shape,...]
// Serves the repo on port 8191, opens the gallery at 1500x1000 and saves, for each footprint shape,
// tests/out/plangen-gallery-<shape>.png (the page top with the scores, the floor plan and the cutaway),
// plangen-floor-<shape>.png, plangen-cutaway-<shape>.png and plangen-home-<shape>.png; then the walk-through
// (dollhouse and first person), the outline editor and a drawn outline. Fonts as in tests/homes.shot.mjs.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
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

const PORT = Number(process.env.PORT || 8191);
let server = null;
async function ensureServer() {
  const probe = async () => (await fetch(`http://localhost:${PORT}/plangen.html`)).ok;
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
const failures = [];
const check = (ok, msg) => { console.log(ok ? '  ok  ' : '  FAIL', msg); if (!ok) failures.push(msg); };

const ONLY_COMPARE = process.argv[2] === 'compare';
const SHAPES = ONLY_COMPARE ? ['square'] : (process.argv[2] ? process.argv[2].split(',') : ['square', 'L', 'T', 'U', 'Y', 'trefoil', 'crescent', 'fan', 'ring', 'honeycomb', 'hexagon', 'round', 'terrace', 'blob', 'slab', 'wedge', 'cityWing']);
const SEED = Number(process.env.SEED || 7);

await ensureServer();
const fontCss = localFontCss();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1560 }, deviceScaleFactor: 1, colorScheme: 'light' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|WebGL/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: 'text/css', body: fontCss }));
await page.route(/fonts\.gstatic\.com/, (r) => r.abort());
const ready = async () => { await page.waitForFunction(() => document.body.dataset.status === 'ready', null, { timeout: 120000 }); await page.waitForTimeout(250); };
const calm = async () => { await page.mouse.move(2, 2); await page.evaluate(() => document.activeElement?.blur?.()); };

await page.goto(`http://localhost:${PORT}/plangen.html#shape=${SHAPES[0]}&seed=${SEED}&storeys=9`);
await ready();
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '.bar{position:static !important}' });
const summary = [];
for (const shape of SHAPES) {
  await page.evaluate(([s, seed]) => window.__plangen.set({ shape: s, seed, size: s === 'terrace' ? 112 : 100, storeys: s === 'terrace' ? 12 : 9, mix: 'mixed' }), [shape, SEED]);
  await page.waitForFunction(() => document.body.dataset.status === 'working' || document.body.dataset.status === 'ready');
  await ready();
  const info = await page.evaluate(() => { const r = window.__plangen.state.result; return r.ok ? { ok: true, errors: r.validation.after.errors, before: r.validation.before.errors, warnings: r.validation.after.warnings, homes: r.meta.homesPerFloor, cls: r.classes.map((c) => c.cls), ms: Math.round(r.meta.ms), D: r.meta.D, config: r.meta.config } : { ok: false, reason: r.reason }; });
  summary.push({ shape, ...info });
  console.log(`\n== ${shape}: ${JSON.stringify(info)}`);
  if (!info.ok) { await page.screenshot({ path: join(out, `plangen-gallery-${shape}.png`) }); continue; }
  check(await page.locator('#floor svg').count() === 1, `${shape}: floor plan drawn`);
  check(await page.locator('#cutaway svg polygon').count() > 50, `${shape}: cutaway drawn`);
  check(await page.locator('#unit svg').count() === 1, `${shape}: home plan drawn`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await calm();
  await page.screenshot({ path: join(out, `plangen-gallery-${shape}.png`), fullPage: false });
  await page.locator('#floor').screenshot({ path: join(out, `plangen-floor-${shape}.png`) });
  await page.locator('#cutaway').screenshot({ path: join(out, `plangen-cutaway-${shape}.png`) });
  await page.locator('#unit').scrollIntoViewIfNeeded();
  await page.locator('#unit').screenshot({ path: join(out, `plangen-home-${shape}.png`) });
}

// ---- side by side with a hand-designed home: the Garden house's unit A beside a generated corner home, same renderer, same scale
{
  const html = await page.evaluate(async () => {
    const [{ renderUnit }, elder, single, pg] = await Promise.all([import('./src/homes/plan.js'), import('./src/homes/buildings/elder.js'), import('./src/homes/buildings/single.js'), import('./src/plangen/index.js')]);
    const g = pg.generate({ id: 'cmp', footprint: pg.makeFootprint('square', {}), storeys: 9, mix: 'elders', seed: 7, households: ['couple', 'couple', 'family4', 'single'] }, { validate: false });
    const s = pg.generate({ id: 'cmp2', footprint: pg.makeFootprint('slab', {}), storeys: 9, mix: 'elders', seed: 7, households: ['couple', 'couple', 'couple'] }, { validate: false });
    const straight = s.homes[0].find((h) => !h.corner) || s.homes[0][0];
    const o = { pxPerM: 26, furniture: true };
    const firstUnit = Object.keys(single.default.units)[0];
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:18px;background:#f6f1e7;font:14px Inter Tight,sans-serif">
      <figure style="margin:0"><figcaption style="padding:0 0 8px"><b>Hand-designed</b>: Garden house, unit A (src/homes/buildings/elder.js)</figcaption>${renderUnit(elder.default, 'A', o)}</figure>
      <figure style="margin:0"><figcaption style="padding:0 0 8px"><b>Generated</b>: single-front plot on a slab, older couple (seed 7)</figcaption>${renderUnit(s.building, straight.id, o)}</figure>
      <figure style="margin:0"><figcaption style="padding:0 0 8px"><b>Hand-designed</b>: young people's tower, unit ${firstUnit} (src/homes/buildings/single.js)</figcaption>${renderUnit(single.default, firstUnit, o)}</figure>
      <figure style="margin:0"><figcaption style="padding:0 0 8px"><b>Generated</b>: corner plot on the square city plate, older couple (seed 7)</figcaption>${renderUnit(g.building, 'H1', o)}</figure></div>`;
  });
  await page.evaluate((h) => { const d = document.createElement('div'); d.id = 'compare'; d.innerHTML = h; document.body.appendChild(d); for (const s of d.querySelectorAll('svg')) { s.style.width = '100%'; s.style.height = 'auto'; } }, html);
  await page.locator('#compare').screenshot({ path: join(out, 'plangen-compare-hand-designed.png') });
  await page.evaluate(() => document.querySelector('#compare').remove());
}

// ---- the earlier strip planner beside the archetype engine: the same plots, the same households, the same seed
{
  const html = await page.evaluate(async () => {
    const [{ renderUnit, renderFloor }, pg] = await Promise.all([import('./src/homes/plan.js'), import('./src/plangen/index.js')]);
    const mk = (shape, households, designed) => pg.generate({ id: 'on-' + shape, footprint: pg.makeFootprint(shape, {}), storeys: 9, mix: 'mixed', seed: 7, households, ...(designed ? {} : { archetypes: false }) }, { validate: false });
    const o = { pxPerM: 24, furniture: true };
    const fig = (title, svg) => `<figure style="margin:0"><figcaption style="padding:0 0 8px">${title}</figcaption>${svg}</figure>`;
    const lv = (h) => `livability ${h.livability.score}, ${Math.round(h.livability.openShare * 100)}% open-plan, corridor ${Math.round(h.livability.corridorShare * 100)}%, ${h.livability.hallDoors} doors off the halls`;
    const sq = ['family4', 'couple', 'family3', 'single'], sl = ['family4', 'couple', 'family3'];
    const a = mk('slab', sl, false), b = mk('slab', sl, true), c = mk('square', sq, false), d = mk('square', sq, true);
    const homes = `<div id="cmpHomes" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:18px;background:#f6f1e7;font:14px Inter Tight,sans-serif">
      ${fig(`<b>Before</b>: strip planner, straight plot, family of 4 (${lv(a.homes[0][0])})`, renderUnit(a.building, 'H1', o))}
      ${fig(`<b>After</b>: ${b.homes[0][0].archetypeName}, same plot and family (${lv(b.homes[0][0])})`, renderUnit(b.building, 'H1', o))}
      ${fig(`<b>Before</b>: strip planner, corner plot of the square, family of 4 (${lv(c.homes[0][0])})`, renderUnit(c.building, 'H1', o))}
      ${fig(`<b>After</b>: ${d.homes[0][0].archetypeName}, same plot and family (${lv(d.homes[0][0])})`, renderUnit(d.building, 'H1', o))}</div>`;
    const hf = (r) => r.building.floors.find((f) => f.units && f.units.length).id;
    const floors = `<div id="cmpFloors" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;padding:18px;background:#f6f1e7;font:14px Inter Tight,sans-serif">
      ${fig('<b>Before</b>: the square, a floor of homes from the strip planner', renderFloor(c.building, hf(c), { width: 700, furniture: true }))}
      ${fig(`<b>After</b>: the same floor from the archetype engine (${d.homes[0].map((h) => h.archetypeName).join('; ')})`, renderFloor(d.building, hf(d), { width: 700, furniture: true }))}</div>`;
    return homes + floors;
  });
  await page.evaluate((h) => { const d = document.createElement('div'); d.id = 'compare'; d.innerHTML = h; document.body.appendChild(d); for (const s of d.querySelectorAll('svg')) { s.style.width = '100%'; s.style.height = 'auto'; } }, html);
  await page.locator('#cmpHomes').screenshot({ path: join(out, 'plangen-compare-old-new-homes.png') });
  await page.locator('#cmpFloors').screenshot({ path: join(out, 'plangen-compare-old-new-floor-square.png') });
  await page.evaluate(() => document.querySelector('#compare').remove());
}

// ---- one sheet with every archetype in the library, each on the first panel plot it fits
{
  const { previewArchetype } = await import('../src/plangen/archetypes/preview.js');
  const { ARCHETYPES } = await import('../src/plangen/archetypes/index.js');
  const figs = [];
  for (const a of ARCHETYPES) {
    const { rows } = previewArchetype(a, {});
    const best = rows.filter((r) => r.svg && !r.errors.length).sort((p, q) => q.livability.score - p.livability.score)[0];
    check(!!best, `archetype ${a.id} fits a panel plot with no validator errors`);
    if (best) figs.push(`<figure style="margin:0;background:#fffdf8;padding:12px;border-radius:10px"><figcaption style="padding:0 0 8px"><b>${a.name}</b> (${a.id}), ${best.household} on the ${best.plot} plot: livability ${best.livability.score}, ${Math.round(best.livability.openShare * 100)}% open-plan, corridor ${Math.round(best.livability.corridorShare * 100)}%.<br><span style="color:#6a665f">${a.idea}</span></figcaption>${best.svg}</figure>`);
  }
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 2200, height: 1400 });
  await p2.setContent(`<style>${fontCss}</style><body style="margin:0;background:#f6f1e7;font:14px Inter Tight,sans-serif"><div id="sheet" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;padding:18px">${figs.join('')}</div></body>`);
  await p2.evaluate(() => { for (const s of document.querySelectorAll('svg')) { s.style.width = '100%'; s.style.height = 'auto'; } });
  await p2.locator('#sheet').screenshot({ path: join(out, 'plangen-archetypes.png') });
  await p2.close();
}

// ---- one building in more depth: every floor, a click on a home, the walk-through
await page.evaluate((seed) => window.__plangen.set({ shape: 'square', seed, storeys: 9, mix: 'families' }), SEED);
await page.waitForFunction(() => document.body.dataset.status === 'working' || document.body.dataset.status === 'ready');
await ready();
// step through every kind of floor of the building: ground (entrances and open rooms), club, homes, roof
const levels = await page.evaluate(() => window.__plangen.levels());
const seen = new Set();
for (const l of levels) {
  if (seen.has(l.floor)) continue;
  seen.add(l.floor);
  await page.evaluate((n) => window.__plangen.goLevel(n), l.level);
  await page.waitForTimeout(250);
  await page.locator('#floor').screenshot({ path: join(out, `plangen-square-floor-${l.floor}.png`) });
  await page.locator('.grid--explore').screenshot({ path: join(out, `plangen-explore-${l.floor}.png`) });
}
check(seen.has('ground') && seen.has('roof') && seen.size >= 4, `the explorer steps through every kind of floor (${[...seen].join(', ')})`);
// the scrubber and the rail move the lifted floor
await page.locator('#lvScrub').fill('1');
await page.waitForTimeout(250);
check(await page.evaluate(() => window.__plangen.state.level) === 1, 'the scrubber lifts out level 1');
await page.locator('#rail button[data-kind="home"]').first().click();
await page.waitForTimeout(250);
check(await page.evaluate(() => window.__plangen.state.result.building.floors.find((f) => f.id === window.__plangen.state.floor).units.length) > 0, 'clicking a floor of homes in the stack shows it');
// click a home in the floor plan: it opens below
const before = await page.evaluate(() => window.__plangen.state.home);
{ // a hit area of the third home whose middle is on the home itself (an L-shaped room's middle can fall outside it)
  const pt = await page.evaluate(() => { for (const el of document.querySelectorAll('#floor .hit[data-unit="Home 3"]')) { const b = el.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2; const at = document.elementFromPoint(x, y); if (at && at.closest('.hit') && at.closest('.hit').dataset.unit === 'Home 3') return [x, y]; } return null; });
  if (pt) await page.mouse.click(pt[0], pt[1]);
}
await page.waitForTimeout(600);
const after = await page.evaluate(() => window.__plangen.state.home);
check(after && after !== before, `clicking a home on the floor plan opens it (${before} -> ${after})`);
await page.locator('#cutaway').screenshot({ path: join(out, 'plangen-cutaway-selected.png') });
await page.locator('#turn').click(); await page.waitForTimeout(200);
await page.locator('#cutaway').screenshot({ path: join(out, 'plangen-cutaway-turned.png') });
await page.evaluate(() => window.__plangen.goLevel(0)); await page.waitForTimeout(300);
await page.locator('#cutaway').screenshot({ path: join(out, 'plangen-cutaway-ground.png') });
await page.evaluate(() => window.__plangen.setFloor('home'));
await page.locator('#unit').scrollIntoViewIfNeeded();
await page.evaluate(() => { document.querySelector('.bar').style.position = 'static'; });
await page.locator('.grid').nth(1).screenshot({ path: join(out, 'plangen-home-and-walk.png') });
const gl = await page.evaluate(() => document.querySelector('#walk').dataset.ready);
check(gl === '1', `the walk-through rendered with WebGL (ready=${gl})`);
if (gl === '1') {
  await page.waitForTimeout(300);
  await page.locator('#walk').screenshot({ path: join(out, 'plangen-walk-doll.png') });
  await page.locator('#modeWalk').click();
  await page.waitForTimeout(400);
  await page.locator('#walk').screenshot({ path: join(out, 'plangen-walk-entry.png') });
  // walk in: forward along the hall, then look round
  const moved = await page.evaluate(() => { const w = window.__plangen.walk; let n = 0; for (let i = 0; i < 40; i++) if (w.step(0.15)) n++; w.turn(0.9); for (let i = 0; i < 30; i++) if (w.step(0.15)) n++; return n; });
  check(moved > 10, `the walker can move through the home (${moved} steps taken, walls stop the rest)`);
  await page.waitForTimeout(400);
  await page.locator('#walk').screenshot({ path: join(out, 'plangen-walk-inside.png') });
  // keyboard: W moves the walker
  const p0 = await page.evaluate(() => window.__plangen.walk.state.pos.slice());
  await page.locator('#walk canvas').focus();
  await page.keyboard.down('s'); await page.waitForTimeout(500); await page.keyboard.up('s');
  const p1 = await page.evaluate(() => window.__plangen.walk.state.pos.slice());
  check(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.2, 'the S key walks backward');
  // stand in the living room and look at the window wall
  await page.evaluate(() => { const r = window.__plangen.state.result, b = r.building, u = b.units[window.__plangen.state.home]; const lv = u.rooms.find((q) => q.type === 'living'); const c = lv.shape.reduce((a, p) => [a[0] + p[0] / lv.shape.length, a[1] + p[1] / lv.shape.length], [0, 0]); const k = u.rooms.find((q) => q.type === 'entry') || u.rooms.find((q) => q.type === 'hall'); const h = k.shape[0]; const w = window.__plangen.walk; w.goTo(c, Math.atan2(c[0] - h[0], c[1] - h[1])); });
  await page.waitForTimeout(400);
  await page.locator('#walk').screenshot({ path: join(out, 'plangen-walk-living.png') });
}
// ---- the outline editor, and a drawn outline (an irregular pentagon with a notch)
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('#drawBtn').click();
await page.waitForTimeout(200);
await page.locator('#editor').screenshot({ path: join(out, 'plangen-editor.png') });
const pt = page.locator('#pad .pt').first();
const bb = await pt.boundingBox();
await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + 40, bb.y + 34, { steps: 4 }); await page.mouse.up();
await page.locator('#useOutline').click();
await page.waitForFunction(() => document.body.dataset.status === 'working' || document.body.dataset.status === 'ready');
await ready();
const drawn = await page.evaluate(() => { const r = window.__plangen.state.result; return { ok: r.ok, custom: !!window.__plangen.state.custom, errors: r.ok ? r.validation.after.errors : null, reason: r.reason || null }; });
check(drawn.custom, `a drawn outline is planned (${JSON.stringify(drawn)})`);
await calm();
await page.screenshot({ path: join(out, 'plangen-drawn-outline.png') });
// a hand-drawn irregular outline through the API (what the editor produces)
await page.evaluate(() => window.__plangen.set({ custom: [[0, 6], [38, 0], [74, 10], [80, 44], [52, 62], [50, 36], [22, 34], [20, 60], [0, 56]], floor: null }));
await page.waitForFunction(() => document.body.dataset.status === 'working' || document.body.dataset.status === 'ready');
await ready();
await calm();
await page.screenshot({ path: join(out, 'plangen-drawn-irregular.png') });
await page.locator('#floor').screenshot({ path: join(out, 'plangen-floor-drawn-irregular.png') });

check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
console.log('\nsummary:'); for (const s of summary) console.log(' ', JSON.stringify(s));
await browser.close();
if (server) server.kill();
console.log(failures.length ? `\n${failures.length} FAILED` : '\nall screenshot checks passed');
process.exit(failures.length ? 1 : 0);
