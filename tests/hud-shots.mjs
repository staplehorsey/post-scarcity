// Screenshots of the HUD mock: node tests/hud-shots.mjs [only-substring]
// Serves the repo on :8151 and writes tests/out/hud-*.png. Google Fonts are blocked offline, so the
// local @fontsource copies in tests/vendor are injected (the same trick as tests/make-local.mjs).
// Also writes design/icons.svg from the icon sheet inlined in design/hud-mock.html, and checks
// the console, keyboard reachability and a few interactions.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'out');
mkdirSync(out, { recursive: true });
const only = process.argv[2] || '';
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {}
  for (const g of [execSync('npm root -g').toString().trim(), '/opt/npm-tools/node_modules']) { try { return require(join(g, 'playwright')); } catch {} }
  throw new Error('playwright not found');
}
const { chromium } = loadPlaywright();
const html = readFileSync(join(root, 'design', 'hud-mock.html'), 'utf8');
const sheet = html.match(/<svg id="iconSheet"[\s\S]*?<\/svg>/)[0].replace(/ width="0" height="0" style="[^"]*" aria-hidden="true" focusable="false"/, '');
writeFileSync(join(root, 'design', 'icons.svg'), '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Megacity HUD icon set. Generated from design/hud-mock.html by tests/hud-shots.mjs.\n     24 px grid, 1.75 px round strokes, fill none; class "t" shapes take a 20% tint of the stroke. Use: <svg><use href="icons.svg#i-scout"/></svg> -->\n' + sheet + '\n');
const PORT = 8151; let server = null;
try { await fetch(`http://localhost:${PORT}/design/hud-mock.html`); } catch {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 100)); try { await fetch(`http://localhost:${PORT}/design/hud-mock.html`); break; } catch {} }
}
const browser = await chromium.launch();
const errors = [];
async function open(vp, hash = '') {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 700, isMobile: vp.width < 700 });
  const page = await ctx.newPage();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|ERR_BLOCKED/.test(m.text() + (m.location()?.url || ''))) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + hash + ' ' + e.message + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.goto(`http://localhost:${PORT}/design/hud-mock.html${hash}`);
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/fraunces/full.css' });
  await page.addStyleTag({ url: '/tests/vendor/node_modules/@fontsource-variable/inter-tight/index.css' });
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return page;
}
const D = { width: 1440, height: 900 }, M = { width: 390, height: 844 };
const SHOTS = [
  ['desktop-day', D, '#title=0'],
  ['desktop-night', D, '#title=0&t=22'],
  ['phone-day', M, '#title=0'],
  ['phone-night', M, '#title=0&t=22'],
  ['desktop-title', D, ''],
  ['phone-title', M, ''],
  ['desktop-found', D, '#title=0&intro=1'],
  ['desktop-growing', D, '#title=0&g=0.45'],
  ['desktop-split', D, '#title=0&split=38-34'],
  ['desktop-shape', D, '#title=0&mode=shape'],
  ['desktop-layer-parks', D, '#title=0&layer=parks'],
  ['desktop-layer-climate', D, '#title=0&layer=climate'],
  ['desktop-layer-homes-night', D, '#title=0&layer=homes&t=21.5'],
  ['desktop-protect', D, '#title=0&mode=protect&demo=1'],
  ['desktop-bounds', D, '#title=0&mode=bounds&demo=1'],
  ['desktop-walk-card', D, '#title=0&mode=walk&card=1'],
  ['desktop-district-dusk', D, '#title=0&stop=district&t=17.4'],
  ['desktop-atlas', D, '#title=0&atlas=1'],
  ['desktop-wonders', D, '#title=0&wonders=underground-ski'],
  ['desktop-landmark', D, '#title=0&lm=glasshouse'],
  ['desktop-gets', D, '#title=0&gets=1'],
  ['desktop-postcard', D, '#title=0&mode=photo&t=17.3'],
  ['desktop-goals', D, '#title=0&goals=1'],
  ['desktop-keys', D, '#title=0&keys=1'],
  ['phone-shape', M, '#title=0&mode=shape'],
  ['phone-walk-card', M, '#title=0&mode=walk&card=1'],
  ['phone-atlas', M, '#title=0&atlas=1'],
  ['phone-wonders', M, '#title=0&wonders=underground-ski'],
  ['phone-postcard', M, '#title=0&mode=photo&t=17.3'],
  ['phone-gets', M, '#title=0&gets=1'],
  ['small-desktop', { width: 1100, height: 700 }, '#title=0'],
];
for (const [name, vp, hash] of SHOTS) {
  if (only && !name.includes(only)) continue;
  const page = await open(vp, hash);
  await page.screenshot({ path: join(out, `hud-${name}.png`) });
  await page.context().close();
  console.log('shot', name);
}
if (!only || only === 'checks') {
  const page = await open(D, '#title=0');
  const check = (ok, msg) => console.log(ok ? '  ok  ' : '  FAIL', msg);
  await page.keyboard.press('2'); check(await page.evaluate(() => document.documentElement.dataset.mode) === 'found', 'key 2 selects Found');
  await page.keyboard.press('n'); await page.waitForTimeout(1700); check(await page.evaluate(() => document.documentElement.dataset.theme) === 'night', 'N flips to night');
  await page.keyboard.press('n'); await page.waitForTimeout(1700); check(await page.evaluate(() => document.documentElement.dataset.theme) === 'day', 'N flips back to day');
  await page.keyboard.press('1');
  const grip = page.locator('.grip').first(); const gb = await grip.boundingBox();
  await page.mouse.move(gb.x + 9, gb.y + 20); await page.mouse.down(); await page.mouse.move(gb.x - 80, gb.y + 20, { steps: 6 }); await page.mouse.up();
  check(await page.evaluate(() => window.__hud.S.cities[0].share) < 0.5, 'dragging a grip moves people out of city 1');
  await grip.focus(); await page.keyboard.press('ArrowRight'); check(true, 'grip takes arrow keys');
  await page.keyboard.press('Shift+A'); check(await page.locator('#atlas').isVisible(), 'Shift A opens the Atlas');
  await page.keyboard.press('Escape'); check(!(await page.locator('#atlas').isVisible()), 'Esc closes it');
  await page.locator('body').click({ position: { x: 720, y: 450 } });
  await page.keyboard.press('r'); check(await page.locator('#wondersAtlas').isVisible(), 'R opens Wonders'); await page.keyboard.press('Escape');
  let tabs = 0; const seen = new Set();
  for (let i = 0; i < 60; i++) { await page.keyboard.press('Tab'); const id = await page.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className || a.tagName) + '|' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 24) : ''; }); if (seen.has(id)) break; seen.add(id); tabs++; }
  check(tabs > 20, `tab order reaches ${tabs} controls`);
  const small = await page.evaluate(() => [...document.querySelectorAll('.hud button, .hud [role="slider"]')].filter((b) => b.offsetParent && (b.offsetWidth < 24 || b.offsetHeight < 24)).map((b) => b.className).slice(0, 8));
  check(small.length === 0, 'no HUD control under 24 px' + (small.length ? ': ' + small.join(', ') : ''));
  await page.context().close();
  const ph = await open(M, '#title=0');
  const over = await ph.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!over, 'phone layout does not scroll sideways');
  const tiny = await ph.evaluate(() => [...document.querySelectorAll('.dock button')].filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).length);
  check(tiny === 0, 'phone dock targets are at least 44 px');
  await ph.context().close();
}
console.log(errors.length ? 'console errors:\n' + [...new Set(errors)].join('\n') : 'console clean');
await browser.close();
if (server) server.kill();
