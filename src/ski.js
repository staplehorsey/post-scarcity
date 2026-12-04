// Underground Breckenridge explorer.  Entry point: openSki({ attraction, container }) -> { destroy() }.
// The hero is a real-time 3D cutaway at true scale (src/ski/scene.js, three.js vendored in
// src/vendor); if WebGL is unavailable the same layout is drawn as a 2D long section
// (src/ski/section2d.js).  Every figure shown is read from src/data/breckenridge.js or recomputed
// from it by recompute() in src/ski/model.js, which mirrors tests/breck.test.mjs line for line.
import { BRECK } from './data/breckenridge.js';
import { CITY_POPULATION } from './data/attractions.js';
import { recompute, DIALS, FLUX_RANGE_YEARS, assumptionValues, layout, allOfThem, heapFor, REFS, EXTRA_SOURCES, US_GENERATION_TWH, DEMAND_MULTIPLE, REPOSE_DEG, TREE_HEIGHT_M, FT } from './ski/model.js';

export { recompute, DIALS, FLUX_RANGE_YEARS, layout, allOfThem, heapFor, DEMAND_MULTIPLE };

// ---------------------------------------------------------------------------------- format
const U = BRECK.underground, S = BRECK.stats, A0 = U.assumptions;
const nfCache = new Map();
const nf = (d) => { if (!nfCache.has(d)) nfCache.set(d, new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })); return nfCache.get(d); };
const fmt = (x, d = 0) => nf(d).format(x).replace(/^-/, '−');
/** Three significant figures by default, with thousands separators. */
function sig(x, n = 3) {
  if (!Number.isFinite(x)) return 'n/a';
  if (x === 0) return '0';
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const d = Math.max(0, n - 1 - mag);
  const p = 10 ** (mag - n + 1);
  return fmt(mag >= n ? Math.round(x / p) * p : x, d);
}
function big(x, n = 3) {
  const ax = Math.abs(x);
  if (ax >= 1e9) return `${sig(x / 1e9, n)} billion`;
  if (ax >= 1e6) return `${sig(x / 1e6, n)} million`;
  return sig(x, Math.max(n, Math.floor(Math.log10(Math.max(ax, 1))) + 1));
}
const mft = (x) => `${fmt(x)} m (${fmt(x / FT)} ft)`;
const pct = (x, d = 1) => `${fmt(x * 100, d)}%`;
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const allSources = [...BRECK.sources, ...EXTRA_SOURCES];
const srcOf = (id) => allSources.find((x) => x.id === id);
const cmp = (src, unit) => U.comparisons.find((k) => k.src === src && (!unit || k.unit === unit));

const DIFF = [
  { id: 'green', name: 'Green circle', short: 'Easiest' },
  { id: 'blue', name: 'Blue square', short: 'Intermediate' },
  { id: 'black', name: 'Black diamond', short: 'Advanced' },
  { id: 'double-black', name: 'Double black diamond', short: 'Expert' },
  { id: 'terrain-park', name: 'Terrain park', short: 'Park' },
];
function mark(id, size = 16) {
  const d = DIFF.find((x) => x.id === id);
  const body = {
    green: '<circle cx="12" cy="12" r="8.2" fill="#2f8f4e" stroke="#17522c" stroke-width="1.2"/>',
    blue: '<rect x="4.4" y="4.4" width="15.2" height="15.2" rx="1.2" fill="#2a6fc0" stroke="#163f73" stroke-width="1.2"/>',
    black: '<path d="M12 2.6 20.2 12 12 21.4 3.8 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/>',
    'double-black': '<path d="M7.6 4.6 14 12 7.6 19.4 1.2 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/><path d="M16.4 4.6 22.8 12 16.4 19.4 10 12Z" fill="#1c1b1a" stroke="#fff" stroke-width="1"/>',
    'terrain-park': '<rect x="2.4" y="6.6" width="19.2" height="10.8" rx="5.4" fill="#e08a1e" stroke="#8a4f08" stroke-width="1.2"/>',
  }[id];
  return `<svg class="ski-mark" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${d.name}"><title>${d.name}</title>${body}</svg>`;
}
const dialText = (d, v) => d.key === 'lux' ? `${sig(v, 3)} lux` : `${fmt(v)} m`;
const STOP_IDS = ['park', 'cut', 'hall', 'base', 'heap', 'all'];

// ------------------------------------------------------------------------------------ entry
export function openSki({ attraction, container, webgl } = {}) {
  if (!container) throw new Error('openSki needs a container element');
  const doc = container.ownerDocument, win = doc.defaultView;
  const root = doc.createElement('div');
  root.className = 'ski';
  let link = doc.querySelector('link[data-ski-css]');
  let cssReady = !!link;
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = new URL('./ski.css', import.meta.url).href; link.setAttribute('data-ski-css', '');
    root.style.visibility = 'hidden';
    const show = () => { cssReady = true; root.style.visibility = ''; if (scene) scene.resize(); };
    link.addEventListener('load', show, { once: true });
    link.addEventListener('error', show, { once: true });
    doc.head.appendChild(link);
  }
  const ac = new AbortController();
  const on = (el, ev, fn, opt) => el.addEventListener(ev, fn, { signal: ac.signal, ...opt });
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];
  const reducedMotion = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const defaults = Object.fromEntries(DIALS.map((d) => [d.key, A0[d.key].value]));
  const state = { over: { ...defaults }, stop: 'cut', tab: null, peak: 'all', diff: 'all', q: '', lift: null, crews: null, mode: 'loading' };
  let c = recompute(BRECK, state.over), a = assumptionValues(BRECK, state.over), L = layout(c, a), all = allOfThem(c);
  let scene = null, flat = null, destroyed = false, rebuildRaf = 0, ro = null;

  const runsNamed = BRECK.runs.filter((r) => r.difficulty !== 'terrain-park');
  const place = attraction && (attraction.name || attraction.label);
  const burj = cmp('burj', 'm'), pyramid = cmp('pyramid', 'm3'), metro = cmp('hongyancun', 'm');

  // --------------------------------------------------------------------------- skeleton
  root.innerHTML = `
  <div class="ski-view">
    <canvas class="ski-canvas" tabindex="0" aria-label="3D cutaway of the underground resort at true scale. Drag to rotate, scroll or pinch to zoom, right-drag or two fingers to pan. Arrow keys rotate; plus and minus zoom."></canvas>
    <div class="ski-labels" aria-hidden="true"></div>
    <div class="ski-flat" hidden></div>
    <header class="ski-head">
      <p class="ski-kicker">${place ? `Beneath ${esc(place)} · ` : ''}Drawn to true scale</p>
      <h1 class="ski-title">Breckenridge, underground</h1>
      <p class="ski-lede" data-bind="lede"></p>
      <ul class="ski-chips" aria-label="Key figures">
        <li><button type="button" class="ski-chip-fig" data-chip="depth" data-stop="base"><b data-out="toBaseFloorM"></b><span>deep, to the base lodge</span></button></li>
        <li><button type="button" class="ski-chip-fig" data-chip="rock" data-stop="heap"><b data-out="volumeM3"></b><span>of rock removed <i>(est.)</i></span></button></li>
        <li><button type="button" class="ski-chip-fig" data-chip="power" data-tab="engineering"><b data-out="totalPowerMW"></b><span>while open <i>(est.)</i></span></button></li>
        <li><button type="button" class="ski-chip-fig" data-chip="skiers" data-stop="hall"><b data-out="perYear"></b><span>skier visits a year</span></button></li>
        <li><button type="button" class="ski-chip-fig" data-chip="resorts" data-stop="all"><b data-out="resortCount"></b><span>resorts for ${DEMAND_MULTIPLE}× today's US skier visits</span></button></li>
      </ul>
    </header>
    <div class="ski-card" role="status" aria-live="polite" hidden></div>
    <div class="ski-tools" role="group" aria-label="View controls">
      <label class="ski-slide"><span>Peel the overburden</span><input type="range" min="0" max="1" step="0.01" value="0" data-view="peel"></label>
      <label class="ski-slide"><span>Section plane</span><input type="range" min="0" max="1" step="0.005" value="0.38" data-view="section"></label>
      <div class="ski-toggles">
        <button type="button" class="ski-btn" data-view="reset">Reset view</button>
        <button type="button" class="ski-btn" data-view="refs" aria-pressed="true">References</button>
        <button type="button" class="ski-btn" data-view="heap" aria-pressed="false">Heap as a cube</button>
      </div>
    </div>
    <div class="ski-rail">
      <div class="ski-stops" role="group" aria-label="Camera stops"></div>
      <p class="ski-caption" data-bind="caption" aria-live="polite"></p>
    </div>
    <p class="ski-note" data-bind="note"></p>
  </div>
  <nav class="ski-tabs" role="tablist" aria-label="More detail">
    <button type="button" role="tab" class="ski-tab" data-tab="runs" aria-selected="false">Runs and lifts</button>
    <button type="button" role="tab" class="ski-tab" data-tab="engineering" aria-selected="false">Engineering</button>
    <button type="button" role="tab" class="ski-tab" data-tab="all" aria-selected="false" data-bind="allTab"></button>
    <button type="button" role="tab" class="ski-tab" data-tab="sources" aria-selected="false">Sources</button>
  </nav>
  <aside class="ski-drawer" hidden aria-label="Detail">
    <header class="ski-drawer-head"><h2 class="ski-drawer-title" data-bind="drawerTitle"></h2><button type="button" class="ski-btn ski-close" data-close aria-label="Close the panel">Close</button></header>
    <div class="ski-drawer-body">
      <section data-panel="runs" hidden></section>
      <section data-panel="engineering" hidden></section>
      <section data-panel="all" hidden></section>
      <section data-panel="sources" hidden></section>
    </div>
  </aside>`;
  container.appendChild(root);
  const canvas = $('.ski-canvas'), card = $('.ski-card');

  // --------------------------------------------------------------------------- text that follows the numbers
  const stopNames = () => ({ park: 'From the park', cut: 'The cut', hall: 'Inside the hall', base: `Base lodge, ${fmt(c.toBaseFloorM)} m down`, heap: 'The spoil heap', all: `All ${fmt(all.count)} under one city` });
  function captions() {
    const H = L.heap;
    return {
      park: `At street level the whole resort is one glass pavilion in a park. Everything else is below your feet.`,
      cut: `The ground is cut away on two sides. The pale band is the hall: ${sig(L.W / 1000, 3)} km long, falling ${fmt(c.verticalM)} m under ${fmt(a.rockCoverM)} m of rock.`,
      hall: `${fmt(a.clearHeightM)} m from the snow to a lit ceiling. Rock pillars ${fmt(c.pillarWidthM)} m wide, one every ${fmt(c.pillarSpacingM)} m, hold up the city.`,
      base: `The base lodge is ${mft(c.toBaseFloorM)} down. Burj Khalifa (${fmt(burj.value)} m) standing on this floor stops ${fmt(c.toBaseFloorM - burj.value)} m short of daylight.`,
      heap: `The rock taken out: ${big(c.volumeM3)} m³, ${big(c.rockTonnes)} t. Piled up it is a cone ${fmt(H.heightM)} m high and ${sig(H.radiusM * 2 / 1000, 2)} km across, or a cube ${fmt(H.cubeM)} m on a side.`,
      all: `${DEMAND_MULTIPLE}× today's US skier visits needs ${fmt(all.count)} of these: ${sig(all.rockGt, 3)} Gt of rock, ${sig(all.powerGW, 3)} GW, under ${pct(all.areaShare, 0)} of the city (est.).`,
    };
  }

  function renderHead() {
    $('[data-bind="lede"]').textContent = `All ${fmt(S.trails)} runs and ${fmt(S.lifts)} lifts of the real mountain, rebuilt in one lit hall beneath a flat garden city.`;
    $('[data-out="toBaseFloorM"]').innerHTML = `${fmt(c.toBaseFloorM)} m <small>${fmt(c.toBaseFloorM / FT)} ft</small>`;
    $('[data-out="volumeM3"]').innerHTML = `${big(c.volumeM3)} m³`;
    $('[data-out="totalPowerMW"]').innerHTML = `${sig(c.totalPowerMW)} MW`;
    $('[data-out="perYear"]').innerHTML = `${big(c.perYear)}`;
    $('[data-out="resortCount"]').innerHTML = `${fmt(all.count)}`;
    $('[data-bind="allTab"]').textContent = `All ${fmt(all.count)}`;
    const names = stopNames();
    $('.ski-stops').innerHTML = STOP_IDS.map((id, i) => `<button type="button" class="ski-stop" data-stop="${id}" aria-pressed="${state.stop === id}"><i>${i + 1}</i>${esc(names[id])}</button>`).join('');
    $('[data-bind="caption"]').textContent = state.stop ? captions()[state.stop] : 'Free view. Pick a stop to fly back.';
    const refNote = REFS.filter((r) => r.src).map((r) => `<a href="${esc(srcOf(r.src).url)}" target="_blank" rel="noopener">${esc(r.name.replace(/ \(.*\)/, ''))}</a>`).join(', ');
    $('[data-bind="note"]').innerHTML = state.mode === '2d'
      ? `2D section (WebGL is unavailable here). One scale on both axes. Reference sizes: ${refNote} (Wikipedia).`
      : `True scale on all three axes. Lift lanes and peak bands are schematic; chairs and skiers move at ${8}× speed. Heap at an assumed ${REPOSE_DEG}° slope. Reference sizes: ${refNote} (Wikipedia). <button type="button" class="ski-linkbtn" data-tab="sources">All sources</button>`;
  }

  // --------------------------------------------------------------------------- hover cards
  function cardFor(info) {
    if (!info) return null;
    const temp = (d) => `${fmt(a.surfaceGroundTempC + a.gradientCPerKm * Math.max(0, d) / 1000, 1)} °C`;
    switch (info.kind) {
      case 'pillar': return ['Rock pillar', `${fmt(c.pillarWidthM)} m wide, every ${fmt(c.pillarSpacingM)} m`, `${fmt(c.pillarCount)} pillars keep ${pct(c.pillarShare)} of the plan as rock (est.); ${pct(c.pillarShareAtBase)} would be needed at the base.`];
      case 'lift': { const l = BRECK.lifts.find((x) => x.name === info.name); return [l.name, `${fmt(l.lengthM)} m long, ${fmt(l.verticalM)} m vertical`, `${l.type}${l.capacityPph ? ` · ${fmt(l.capacityPph)} people an hour` : ''}. Real length and rise; its lane is schematic.`]; }
      case 'sky': return ['The artificial sky', `${sig(c.lightingMW)} MW of light`, `${sig(a.lux)} lux on ${sig(c.openKm2)} km² of snow, ${fmt(a.clearHeightM)} m overhead (est.).`];
      case 'heap': return ['The rock removed', `${big(c.volumeM3)} m³`, `${big(c.rockTonnes)} t (est.). ${fmt(c.volumeM3 / pyramid.value)} Great Pyramids. Cone ${fmt(L.heap.heightM)} m high at an assumed ${REPOSE_DEG}°, or a cube ${fmt(L.heap.cubeM)} m a side.`];
      case 'snow': { const p = L.pods.find((q) => q.id === info.pod); return [p.name, `${fmt(p.runs)} runs, ${fmt(p.lifts)} lifts`, `Summit ${fmt(p.summitElevM)} m on the real mountain. Here: ${fmt(info.depthM)} m below the city, snow ${fmt(a.snowDepthM, 1)} m deep. Band is schematic.`]; }
      case 'cover': return ['Rock cover', `${fmt(a.rockCoverM)} m at the summit end`, `${fmt(c.toBaseFloorM - a.clearHeightM)} m of rock above the roof at the base end.`];
      case 'rock': return ['Bedrock', `${fmt(Math.max(0, info.depthM))} m down`, `Rock here is about ${temp(info.depthM)} (est., ${fmt(a.gradientCPerKm, 1)} °C per km). The hall is held at ${fmt(a.hallTempC)} °C.`];
      case 'city': case 'tower': return ['The garden city above', `${sig(c.planKm2)} km² of hall beneath it`, 'At street level the resort takes one pavilion; the towers and parks carry on overhead.'];
      case 'portal': return ['Portal pavilion', `${fmt(c.summitFloorM)} m down to the summit station`, `About as deep as the deepest metro station (${esc(metro.label.split(':')[0])}, ${fmt(metro.value)} m). You ski in from there.`];
      case 'lodge': return ['Base lodge', mft(c.toBaseFloorM), `Rock here is about ${fmt(c.rockTempAtBaseC, 1)} °C (est.). ${fmt(c.skiersAtOnce)} skiers at once; each dot is one.`];
      case 'shaft': return ['Access shaft', `${fmt(a.shafts)} shafts, ${fmt(a.shaftRadiusM * 2)} m across`, `Each runs ${fmt(c.totalM)} m to the sump, for lifts, air, power and spoil.`];
      case 'tunnel': return ['Funicular tunnel', `${fmt(c.inclineM)} m on the incline`, `${fmt(a.funicularTunnels)} tunnels of ${fmt(a.funicularTunnelM2)} m² from the surface to the base lodge.`];
      case 'trees': return ['Spruce below the treeline', `${fmt(TREE_HEIGHT_M)} m tall`, `${fmt(S.aboveTreelinePct)}% of the real terrain is above treeline; the upper bowls are bare here too.`];
      case 'sump': return ['Sump and plant', `${fmt(a.sumpM)} m below the lowest snow`, `Bottom of the dig: ${mft(c.totalM)}.`];
      case 'ref': { const R = REFS.find((x) => x.id === info.id); return [R.name, R.id === 'carrier' ? `${fmt(R.widthM)} m long` : `${fmt(R.heightM, R.heightM < 10 ? 1 : 0)} m tall`, R.note]; }
      case 'burjInPit': return ['Burj Khalifa, on the base floor', `${fmt(c.toBaseFloorM - burj.value)} m short of daylight`, `The tower is ${fmt(burj.value)} m; the base lodge is ${fmt(c.toBaseFloorM)} m down.`];
      case 'megacity': return ['The megacity', `${fmt(all.cityKm2)} km²`, `${sig(CITY_POPULATION / 1e6, 4)} million people. ${fmt(all.count)} halls lie under ${pct(all.areaShare, 0)} of it (est.).`];
      case 'resort': return [`Resort ${fmt(info.index + 1)} of ${fmt(all.count)}`, `${big(c.perYear)} visits a year`, `Each one: ${big(c.volumeM3)} m³ of rock and ${sig(c.totalPowerMW)} MW (est.).`];
      case 'megaHeap': return ['All the spoil in one heap', `${sig(all.volumeKm3, 3)} km³`, `${sig(all.rockGt, 3)} Gt (est.): a cone ${sig(L.megaHeap.heightM / 1000, 2)} km high and ${sig(L.megaHeap.radiusM * 2 / 1000, 3)} km across.`];
      default: return null;
    }
  }
  function showCard(info, x, y) {
    const txt = cardFor(info);
    if (!txt) { card.hidden = true; return; }
    card.innerHTML = `<p class="ski-card-k">${esc(txt[0])}</p><p class="ski-card-v">${txt[1]}</p><p class="ski-card-s">${txt[2]}</p>`;
    card.dataset.kind = info.kind;
    card.hidden = false;
    const r = root.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
    const px = Math.min(Math.max(8, x - r.left + 16), r.width - w - 8), py = y - r.top - h - 14;
    card.style.left = `${px}px`; card.style.top = `${py < 8 ? Math.min(r.height - h - 8, y - r.top + 20) : py}px`;
    if (info.kind === 'lift') { state.lift = info.name; if (state.tab === 'runs') renderLiftCard(); }
  }

  // --------------------------------------------------------------------------- stops, tools
  function goTo(id, instant) {
    if (typeof id === 'number') id = STOP_IDS[id];
    if (!STOP_IDS.includes(id)) return;
    state.stop = id;
    $$('.ski-stop').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stop === id)));
    $('[data-bind="caption"]').textContent = captions()[id];
    const rail = $('.ski-stops'), btn = $(`.ski-stop[data-stop="${id}"]`);
    if (btn && rail.scrollWidth > rail.clientWidth) rail.scrollLeft = btn.offsetLeft - (rail.clientWidth - btn.offsetWidth) / 2;
    if (scene) scene.flyTo(id, instant); else if (flat) flat.goTo(id);
    syncTools();
  }
  function syncTools() {
    if (!scene) return;
    $('[data-view="peel"]').value = String(scene.state.peel);
    $('[data-view="section"]').value = String(scene.state.section);
    $('[data-view="refs"]').setAttribute('aria-pressed', String(scene.state.refs));
    $('[data-view="heap"]').setAttribute('aria-pressed', String(scene.state.heapShape === 'cube'));
  }
  on(root, 'click', (ev) => {
    const b = ev.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.stop) goTo(b.dataset.stop);
    if (b.dataset.tab) openTab(b.dataset.tab, b.classList.contains('ski-tab'));
    if (b.hasAttribute('data-close')) openTab(null);
    if (b.dataset.view === 'reset') { if (scene) scene.reset(); state.stop = 'cut'; goTo('cut'); }
    if (b.dataset.view === 'refs' && scene) { scene.setRefs(!scene.state.refs); syncTools(); }
    if (b.dataset.view === 'heap' && scene) { scene.setHeapShape(scene.state.heapShape === 'cube' ? 'cone' : 'cube'); syncTools(); }
    if (b.dataset.peak) { state.peak = b.dataset.peak; renderRuns(); }
    if (b.dataset.diff) { state.diff = b.dataset.diff; renderRuns(); }
    if (b.dataset.lift) { state.lift = b.dataset.lift; renderLiftCard(); if (scene) scene.selectLift(state.lift); }
    if (b.hasAttribute('data-reset')) { state.over = { ...defaults }; recalc(); renderEngineering(); }
    if (b.hasAttribute('data-showall')) goTo('all');
  });
  on(root, 'input', (ev) => {
    const el = ev.target;
    if (el.dataset.view === 'peel' && scene) scene.setPeel(Number(el.value));
    if (el.dataset.view === 'section' && scene) scene.setSection(Number(el.value));
    if (el.dataset.dial) {
      const d = DIALS.find((x) => x.key === el.dataset.dial), v = Number(el.value);
      state.over[d.key] = d.log ? Math.round(d.min * (d.max / d.min) ** v) : v;
      $(`[data-dial-out="${d.key}"]`).textContent = dialText(d, state.over[d.key]);
      recalc();
    }
    if (el.dataset.bind === 'search') { state.q = el.value; renderRuns(true); }
    if (el.hasAttribute('data-crews')) { state.crews = Number(el.value); renderAllNumbers(); }
  });
  on(root, 'keydown', (ev) => { if (ev.key === 'Escape' && state.tab) { ev.stopPropagation(); const t = $(`.ski-tab[data-tab="${state.tab}"]`); openTab(null); if (t) t.focus(); } });

  function recalc() {
    c = recompute(BRECK, state.over); a = assumptionValues(BRECK, state.over); L = layout(c, a); all = allOfThem(c);
    renderHead(); renderLedgerNumbers(); renderAllNumbers();
    if (flat) flat.update(c, a, L);
    if (scene && !rebuildRaf) rebuildRaf = win.requestAnimationFrame(() => { rebuildRaf = 0; if (!destroyed && scene) scene.update(c, a, L); });
  }

  // --------------------------------------------------------------------------- drawer and tabs
  const TAB_TITLES = () => ({ runs: 'Runs and lifts', engineering: 'What it would take', all: `All ${fmt(all.count)} of them`, sources: 'Sources and assumptions' });
  function openTab(id, toggle) {
    if (toggle && state.tab === id) id = null;
    state.tab = id;
    $$('.ski-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
    const drawer = $('.ski-drawer');
    drawer.hidden = !id; root.classList.toggle('has-drawer', !!id);
    if (scene) scene.setInset(id && root.clientWidth > 900 ? drawer.offsetWidth + 20 : 0);
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
    if (!id) return;
    $('[data-bind="drawerTitle"]').textContent = TAB_TITLES()[id];
    const panel = $(`[data-panel="${id}"]`);
    if (!panel.dataset.built) { ({ runs: buildRuns, engineering: renderEngineering, all: buildAll, sources: buildSources })[id](); panel.dataset.built = '1'; }
    $('.ski-drawer-body').scrollTop = 0;
  }

  // runs and lifts -------------------------------------------------------------------------
  function buildRuns() {
    const peaks = [{ id: 'all', name: 'All peaks' }, ...BRECK.peaks];
    $('[data-panel="runs"]').innerHTML = `
      <p class="ski-p">${fmt(runsNamed.length)} named runs and ${fmt(BRECK.runs.length - runsNamed.length)} terrain parks, by peak and rating. Run lengths are not published in any source we could open, so runs are a list, not drawn lines.</p>
      <div class="ski-filter" role="group" aria-label="Peak">${peaks.map((p) => `<button type="button" class="ski-chip" data-peak="${p.id}">${esc(p.name)}</button>`).join('')}</div>
      <div class="ski-filter" role="group" aria-label="Rating"><button type="button" class="ski-chip" data-diff="all">All ratings</button>${DIFF.map((d) => `<button type="button" class="ski-chip" data-diff="${d.id}">${mark(d.id, 14)}${d.short}</button>`).join('')}</div>
      <label class="ski-search"><span class="ski-sr">Search runs by name</span><input type="search" placeholder="Search runs" data-bind="search" autocomplete="off"></label>
      <p class="ski-count" data-bind="runCount" aria-live="polite"></p>
      <ul class="ski-runlist"></ul>
      <h3 class="ski-h3">Lifts</h3>
      <p class="ski-p">${fmt(BRECK.lifts.length)} lifts. The ${fmt(L.lifts.length)} with a published length and vertical are drawn in the hall at their real length and rise; where each one sits is schematic, because lift coordinates are not in the data.</p>
      <div class="ski-liftlist">${BRECK.lifts.map((l) => `<button type="button" class="ski-liftbtn" data-lift="${esc(l.name)}">${esc(l.name)}</button>`).join('')}</div>
      <div class="ski-liftcard" aria-live="polite"></div>`;
    renderRuns(); renderLiftCard();
  }
  function renderRuns(keepFocus) {
    const panel = $('[data-panel="runs"]'); if (!panel.firstElementChild) return;
    const q = state.q.trim().toLowerCase();
    const list = BRECK.runs.filter((r) => (state.peak === 'all' || r.peak === state.peak) && (state.diff === 'all' || r.difficulty === state.diff) && (!q || r.name.toLowerCase().includes(q)));
    $$('.ski-chip[data-peak]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.peak === state.peak)));
    $$('.ski-chip[data-diff]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.diff === state.diff)));
    const named = list.filter((r) => r.difficulty !== 'terrain-park').length;
    $('[data-bind="runCount"]').textContent = `${fmt(named)} of ${fmt(runsNamed.length)} runs${list.length - named ? `, ${fmt(list.length - named)} terrain parks` : ''}`;
    const peakName = (id) => BRECK.peaks.find((p) => p.id === id).name;
    $('.ski-runlist').innerHTML = list.map((r) => `<li data-run data-difficulty="${r.difficulty}">${mark(r.difficulty)}<span class="ski-run-n">${esc(r.name)}</span><span class="ski-run-m">${esc(peakName(r.peak))} · ${esc(r.pod)}</span></li>`).join('') || '<li class="ski-empty">No runs match.</li>';
  }
  function renderLiftCard() {
    const el = $('.ski-liftcard'); if (!el) return;
    $$('.ski-liftbtn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lift === state.lift)));
    const l = BRECK.lifts.find((x) => x.name === state.lift);
    if (!l) { el.innerHTML = '<p class="ski-p ski-dim">Pick a lift, or tap one in the model.</p>'; return; }
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    el.innerHTML = `<h4>${esc(l.name)}</h4><dl class="ski-dl">${row('Type', esc(l.type))}${row('Slope length', l.lengthM == null ? 'not published' : mft(l.lengthM))}${row('Vertical rise', l.verticalM == null ? 'not published' : mft(l.verticalM))}${row('Capacity', l.capacityPph == null ? 'not published' : `${fmt(l.capacityPph)} people an hour`)}${row('Motor', l.hp == null ? 'not published' : `${fmt(l.hp)} hp`)}${row('Peak', esc(BRECK.peaks.find((p) => p.id === l.peak).name))}</dl>${l.note ? `<p class="ski-p ski-dim">${esc(l.note)}</p>` : ''}${l.lengthM != null && l.verticalM != null ? '' : '<p class="ski-p ski-dim">Not drawn in the model: no published length and vertical.</p>'}`;
  }

  // engineering ----------------------------------------------------------------------------
  function renderEngineering() {
    const row = (k, key, extra = '') => `<div><dt>${k}</dt><dd data-out="${key}"></dd>${extra}</div>`;
    $('[data-panel="engineering"]').innerHTML = `
      <p class="ski-p">An order-of-magnitude estimate, recomputed from the cited assumptions as you move them. The model follows: the hall gets taller, deeper or brighter.</p>
      <div class="ski-dials">${DIALS.map((d) => `<div class="ski-dial"><label for="skiDial-${d.key}">${d.label}</label><output data-dial-out="${d.key}" for="skiDial-${d.key}"></output><input id="skiDial-${d.key}" type="range" data-dial="${d.key}" min="${d.log ? 0 : d.min}" max="${d.log ? 1 : d.max}" step="${d.step}"></div>`).join('')}
        <button type="button" class="ski-btn" data-reset>Reset to the research defaults</button></div>
      <dl class="ski-dl ski-ledger">
        ${row('Base lodge', 'l-toBaseFloorM')}${row('Bottom of the dig', 'l-totalM')}${row('Hall footprint', 'l-planKm2')}${row('Pillars', 'l-pillars')}
        ${row('Rock removed', 'l-rockTonnes')}${row('Time to dig, one crew', 'l-excav')}${row('Rock at the base', 'l-rockTemp')}
        ${row('Lighting', 'l-lightingMW')}${row('Refrigeration', 'l-refrigerationMW')}${row('Lifts, hoists and fans', 'l-machinesMW')}
        ${row('Power while open', 'l-totalPowerMW')}${row('Energy a year', 'l-annualGWh')}${row('Energy per visit', 'l-kWhPerVisit')}${row('Snow on the floor', 'l-snow')}
      </dl>
      <p class="ski-p ski-dim">Estimates, not a design. The largest unknowns are the light level, pillar strength at depth and the heat coming out of the rock. No indoor slope publishes an energy figure to check against.</p>`;
    for (const d of DIALS) {
      const inp = $(`[data-dial="${d.key}"]`), v = state.over[d.key];
      inp.value = String(d.log ? Math.log(v / d.min) / Math.log(d.max / d.min) : v);
      $(`[data-dial-out="${d.key}"]`).textContent = dialText(d, v);
    }
    renderLedgerNumbers();
  }
  function renderLedgerNumbers() {
    const set = (key, html) => { const el = $(`[data-out="l-${key}"]`); if (el) el.innerHTML = html; };
    set('toBaseFloorM', mft(c.toBaseFloorM)); set('totalM', mft(c.totalM));
    set('planKm2', `${sig(c.planKm2)} km² <small>${sig(c.openKm2)} km² open</small>`);
    set('pillars', `${fmt(c.pillarCount)} <small>${fmt(c.pillarWidthM)} m wide, every ${fmt(c.pillarSpacingM)} m</small>`);
    set('rockTonnes', `${big(c.rockTonnes)} t <small>${big(c.volumeM3)} m³</small>`);
    set('excav', `${sig(c.excavLow)} to ${sig(c.excavHigh)} years <small>Bingham Canyon rate to Kiruna rate</small>`);
    set('rockTemp', `${fmt(c.rockTempAtBaseC, 1)} °C <small>hall held at ${fmt(a.hallTempC)} °C</small>`);
    set('lightingMW', `${sig(c.lightingMW)} MW`); set('refrigerationMW', `${sig(c.refrigerationMW)} MW`);
    set('machinesMW', `${sig(c.liftMW + c.transportMW + c.fanMW)} MW`);
    set('totalPowerMW', `${sig(c.totalPowerMW)} MW`); set('annualGWh', `${sig(c.annualGWh)} GWh`);
    set('kWhPerVisit', `${sig(c.kWhPerVisit)} kWh`); set('snow', `${big(c.snowInitialT)} t <small>${fmt(a.snowDepthM, 1)} m deep</small>`);
  }

  // all of them ----------------------------------------------------------------------------
  function buildAll() {
    $('[data-panel="all"]').innerHTML = `
      <p class="ski-p">The rule: the city always has enough underground resorts for <b>${DEMAND_MULTIPLE}×</b> today's US skier visits, on the assumption that a resort an elevator ride away makes skiing far more popular.</p>
      <p class="ski-formula" data-all="formula"></p>
      <button type="button" class="ski-btn ski-btn--go" data-showall>Show them all in the model</button>
      <dl class="ski-dl ski-ledger">
        <div><dt>Resorts</dt><dd data-all="count"></dd></div>
        <div><dt>Rock removed</dt><dd data-all="rock"></dd></div>
        <div><dt>Under the city</dt><dd data-all="area"></dd></div>
        <div><dt>Power while open</dt><dd data-all="power"></dd></div>
        <div><dt>Energy a year</dt><dd data-all="energy"></dd></div>
        <div><dt>All the spoil in one heap</dt><dd data-all="heap"></dd></div>
      </dl>
      <div class="ski-dial"><label for="skiCrews">Crews digging in parallel</label><output data-all="crewsOut" for="skiCrews"></output><input id="skiCrews" type="range" data-crews min="1" step="1"></div>
      <dl class="ski-dl ski-ledger"><div><dt>Time to dig them all</dt><dd data-all="years"></dd></div></dl>
      <p class="ski-p ski-dim" data-all="honesty"></p>`;
    renderAllNumbers();
  }
  function renderAllNumbers() {
    const panel = $('[data-panel="all"]'); if (!panel.firstElementChild) return;
    const crews = Math.min(state.crews || all.count, all.count), T = allOfThem(c, BRECK, crews);
    const set = (k, html) => { $(`[data-all="${k}"]`).innerHTML = html; };
    set('formula', `${DEMAND_MULTIPLE} × ${big(a.usSkierVisits)} US visits a year ÷ ${big(c.perYear)} visits per resort = ${fmt(T.exact, 1)} → <b>${fmt(T.count)} resorts</b>`);
    set('count', `${fmt(T.count)} <small>${sig(T.visitsPerPerson, 2)} visits per person a year; ${big(T.skiersAtOnce)} skiers at once</small>`);
    set('rock', `${sig(T.rockGt)} Gt <small>${sig(T.volumeKm3)} km³ (est.)</small>`);
    set('area', `${pct(T.areaShare, 0)} <small>${fmt(T.planKm2)} of ${fmt(T.cityKm2)} km²</small>`);
    set('power', `${sig(T.powerGW)} GW <small>(est.)</small>`);
    set('energy', `${sig(T.annualTWh)} TWh <small>${pct(T.generationShare, 1)} of US generation (${fmt(T.usGenerationTWh)} TWh, EIA ${US_GENERATION_TWH.year})</small>`);
    set('heap', `${sig(T.heap.heightM / 1000, 2)} km high <small>${sig(T.heap.radiusM * 2 / 1000, 3)} km across at ${REPOSE_DEG}°</small>`);
    const inp = $('[data-crews]'); inp.max = String(T.count); inp.value = String(crews);
    set('crewsOut', `${fmt(crews)} ${crews === 1 ? 'crew' : 'crews'}`);
    set('years', `${sig(T.yearsFast)} to ${sig(T.yearsSlow)} years <small>each crew at the Bingham Canyon rate to the Kiruna rate</small>`);
    set('honesty', `Measured or published: US skier visits, Breckenridge visits and season, the mining rates, the city's area, US generation. Estimates: everything about the hall itself (volume, power, pillars), so every total on this tab is an estimate too. One crew means one mine's worth of machines working one resort's worth of rock.`);
  }

  // sources --------------------------------------------------------------------------------
  function buildSources() {
    const src = (s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <span class="ski-dim">accessed ${esc(s.accessed)}</span></li>`;
    $('[data-panel="sources"]').innerHTML = `
      <h3 class="ski-h3">What is measured and what is estimated</h3>
      <p class="ski-p">The mountain (runs, lifts, elevations, visits) is published data. The hall is an estimate built from the cited assumptions below. In the model, the hall's plan is simplified to a rectangle of the same area and the fall line to one smooth curve; lift lanes and peak bands are schematic. The spoil heap is drawn at the rock's in-place volume and an assumed ${REPOSE_DEG}° slope; loose rock would bulk up further.</p>
      <ul class="ski-notes">${BRECK.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      <details class="ski-details"><summary>The ${fmt(Object.keys(A0).length)} assumptions</summary>
        <table class="ski-table"><tbody>${Object.entries(A0).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(typeof v.value === 'number' && Math.abs(v.value) >= 1e5 ? big(v.value) : v.value)} ${esc(v.unit)}</td><td>${esc(v.why)}</td></tr>`).join('')}</tbody></table></details>
      <h3 class="ski-h3">Sources</h3>
      <ol class="ski-sources">${allSources.map(src).join('')}</ol>
      <p class="ski-p ski-dim">3D drawn with three.js (MIT licence, vendored in src/vendor).</p>`;
  }

  // --------------------------------------------------------------------------- start
  renderHead();
  function startFlat(why) {
    state.mode = '2d'; root.dataset.mode = '2d'; root.dataset.fallback = why || '';
    canvas.hidden = true; $('.ski-labels').hidden = true; $('.ski-tools').hidden = true;
    const host = $('.ski-flat'); host.hidden = false;
    import('./ski/section2d.js').then((m) => { if (destroyed) return; flat = m.mountSection(host, { c, a, layout: L }); flat.goTo(state.stop); renderHead(); });
  }
  const wantGL = webgl !== false && !/[?&]webgl=0\b/.test(win.location.search);
  const ready = (wantGL ? import('./ski/scene.js') : Promise.reject(new Error('WebGL turned off'))).then((m) => {
    if (destroyed) return;
    if (!m.webglAvailable(doc)) throw new Error('WebGL is unavailable');
    scene = m.createScene({ canvas, labelLayer: $('.ski-labels'), c, a, layout: L, reducedMotion,
      onHover: showCard,
      onChange: (what) => { if (what === 'arrived' || what === 'peel' || what === 'refs' || what === 'reset') syncTools(); if (what === 'lift') { state.lift = scene.state.selectedLift; renderLiftCard(); } },
    });
    state.mode = '3d'; root.dataset.mode = '3d';
    if (scene.software) root.dataset.gpu = 'software';
    renderHead(); syncTools();
    on(canvas, 'pointerdown', () => { if (state.stop) { state.stop = null; $$('.ski-stop').forEach((b) => b.setAttribute('aria-pressed', 'false')); $('[data-bind="caption"]').textContent = 'Free view. Pick a stop to fly back.'; } });
    on(canvas, 'wheel', () => { if (state.stop) { state.stop = null; $$('.ski-stop').forEach((b) => b.setAttribute('aria-pressed', 'false')); $('[data-bind="caption"]').textContent = 'Free view. Pick a stop to fly back.'; } }, { passive: true });
    on(canvas, 'webglcontextlost', (ev) => { ev.preventDefault(); if (!destroyed) { try { scene.destroy(); } catch { /* already gone */ } scene = null; startFlat('context lost'); } });
    if (win.ResizeObserver) { ro = new win.ResizeObserver(() => { if (scene) scene.resize(); }); ro.observe($('.ski-view')); }
  }).catch((err) => { if (!destroyed) startFlat(String(err && err.message || err)); });

  return {
    state, ready, goTo, openTab,
    get values() { return c; },
    get all() { return all; },
    get layout() { return L; },
    get scene() { return scene; },
    get flat() { return flat; },
    get mode() { return state.mode; },
    cardFor,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rebuildRaf) win.cancelAnimationFrame(rebuildRaf);
      if (ro) ro.disconnect();
      ac.abort();
      if (scene) { try { scene.destroy(); } catch { /* context already lost */ } scene = null; }
      if (flat) { flat.destroy(); flat = null; }
      root.remove();
    },
  };
}
export default openSki;
