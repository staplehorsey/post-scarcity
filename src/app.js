// Megacity Sim: app wiring. Pins, presets, scenario controls, the generation
// pipeline (terrain -> worker -> render), stats, URL hash state.

import { haversineKm, metersPerPixel, STATE_AREAS_SQMI, KM2_PER_SQMI, M2_PER_SQFT } from './geo.js';
import { chooseZoom, loadTerrainForCluster, lonLatToGrid, gridToLonLat, MAX_CELLS } from './terrain.js';
import { syntheticTerrain } from './synthetic.js';
import { estimateDemand } from './growth.js';
import { PRESETS, PRESET_GROUPS } from './presets.js';
import {
  createBaseLayers, ensurePanes, pinIcon, PIN_COLORS, CityView, DetailLayer, TerrainOverlay, DETAIL_ZOOM,
} from './render.js';

// ---------------------------------------------------------------- constants

const SEARCH = new URLSearchParams(location.search);
const SYNTHETIC = SEARCH.get('synthetic') === '1';
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORKER_URL = window.MEGACITY_WORKER_URL || new URL('./worker.js', import.meta.url);

const PLATE_M2 = 2322.6;      // 25,000 sq ft floor plate
const LAND_PER_TOWER_M2 = 9290.3; // 100,000 sq ft (2.3 acres) of land per tower incl. spacing
const MAX_PINS = 6;
const MAX_RETRIES = 2;
const DEFAULTS = { sqft: 4500, population: 341800000, floors: 60, park: 18, water: 1, view: 0.7 };

// More reference areas than geo.js carries, so big cities still get a match (total area, sq mi).
const EXTRA_AREAS = [
  ['Hawaii', 10932], ['Vermont', 9616], ['New Hampshire', 9349], ['West Virginia', 24230],
  ['South Carolina', 32020], ['Maine', 35380], ['Indiana', 36420], ['Kentucky', 40408],
  ['Virginia', 42775], ['Ohio', 44826], ['New York', 54555], ['Florida', 65758],
  ['Washington', 71298], ['Colorado', 104094], ['California', 163695],
];
const AREAS = [...STATE_AREAS_SQMI, ...EXTRA_AREAS.filter(([n]) => !STATE_AREAS_SQMI.some(([m]) => m === n))]
  .sort((a, b) => a[1] - b[1]);

// ---------------------------------------------------------------- state

const state = {
  pins: [],                // {id, name, lat, lon, weight, marker}
  scenario: { ...DEFAULTS },
  dropMode: false,
  running: false,
  stale: false,
  views: [],               // CityView per cluster
  terrainOverlays: [],
  lastRun: null,           // {clusters, stats}
  nextId: 1,
};
let cancelToken = null;

const $ = (id) => document.getElementById(id);
const els = {};

// ---------------------------------------------------------------- formatting

const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
function fmtBig(n) {
  if (!isFinite(n)) return '–';
  const a = Math.abs(n);
  if (a >= 1e9) return nf1.format(n / 1e9) + ' billion';
  if (a >= 1e6) return nf1.format(n / 1e6) + ' million';
  if (a >= 1e4) return nf0.format(Math.round(n / 1000)) + ',000';
  return nf0.format(n);
}
function fmtShort(n) {
  if (!isFinite(n)) return '–';
  const a = Math.abs(n);
  if (a >= 1e9) return nf1.format(n / 1e9) + 'B';
  if (a >= 1e6) return nf1.format(n / 1e6) + 'M';
  if (a >= 1e3) return nf1.format(n / 1e3) + 'k';
  return nf0.format(n);
}
const fmtKm = (m) => (m >= 1000 ? nf1.format(m / 1000) + ' km' : nf0.format(m) + ' m');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;
}

export function compareToState(sqmi) {
  let best = AREAS[0], bestErr = Infinity;
  for (const a of AREAS) {
    const err = Math.abs(Math.log(sqmi / a[1]));
    if (err < bestErr) { bestErr = err; best = a; }
  }
  const ratio = sqmi / best[1];
  if (sqmi < AREAS[0][1] * 0.25) return `About ${nf0.format(sqmi)} square miles, a fraction of ${AREAS[0][0]}`;
  if (ratio > 0.87 && ratio < 1.15) return `About the size of ${best[0]}`;
  if (ratio < 1) {
    if (ratio < 0.6) return `About ${Math.round(ratio * 100)}% the size of ${best[0]}`;
    return `A little smaller than ${best[0]}`;
  }
  if (ratio > 1.6) return `About ${nf1.format(ratio)} times the size of ${best[0]}`;
  return `A little larger than ${best[0]}`;
}

// ---------------------------------------------------------------- map

let map, detailLayer;

function initMap() {
  map = L.map('map', {
    zoomControl: false, worldCopyJump: true, minZoom: 2, maxZoom: 17,
    zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 90,
    preferCanvas: false, fadeAnimation: !REDUCED, zoomAnimation: !REDUCED, markerZoomAnimation: !REDUCED,
  }).setView([30, -100], 3);
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomright', imperial: true, metric: true }).addTo(map);
  ensurePanes(map);
  const { layers, defaultLayer } = createBaseLayers({ synthetic: SYNTHETIC });
  if (defaultLayer) {
    defaultLayer.addTo(map);
    L.control.layers(layers, null, { position: 'topright', collapsed: true }).addTo(map);
    // If the satellite imagery cannot load at all (blocked host, offline), switch to the
    // dark map once, so the city is not floating on a blank background.
    let loaded = 0, failed = 0, switched = false;
    defaultLayer.on('tileload', () => { loaded++; });
    defaultLayer.on('tileerror', () => {
      failed++;
      if (switched || loaded > 0 || failed < 8 || !layers.Dark || !map.hasLayer(defaultLayer)) return;
      switched = true;
      map.removeLayer(defaultLayer);
      layers.Dark.addTo(map);
      announce('Satellite imagery is not loading, so the dark map is shown instead.');
    });
  } else {
    map.getContainer().classList.add('map--synthetic');
    map.attributionControl.addAttribution('Synthetic terrain (offline mode)');
  }
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  map.attributionControl.addAttribution('Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> (Mapzen, <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">sources</a>)');
  detailLayer = new DetailLayer({ reducedMotion: REDUCED });
  detailLayer.addTo(map);
  map.on('click', onMapClick);
  // Keyboard users can drop a pin at the map center.
  map.getContainer().addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && (state.dropMode || state.pins.length === 0) && e.target === map.getContainer()) {
      e.preventDefault();
      onMapClick({ latlng: map.getCenter() });
    }
  });
  map.on('zoomend', updateZoomHint);
}

function flyTo(target, zoom) {
  if (REDUCED) map.setView(target, zoom, { animate: false });
  else map.flyTo(target, zoom, { duration: 1.2 });
}
function fitTo(bounds, opts = {}) {
  const pad = panelPadding();
  map.fitBounds(bounds, { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, animate: !REDUCED, maxZoom: opts.maxZoom ?? 11 });
}
function panelPadding() {
  if (window.innerWidth < 700) return { tl: [20, 20], br: [20, Math.min(window.innerHeight * 0.45, 360)] };
  const w = els.panel.getBoundingClientRect().width;
  return { tl: [w + 40, 40], br: [150, 40] };
}

// ---------------------------------------------------------------- pins

function pinColor(i) { return PIN_COLORS[i % PIN_COLORS.length]; }

function addPin({ lat, lon, name, weight = 1 }, { silent = false } = {}) {
  if (state.pins.length >= MAX_PINS) {
    announce(`You can place up to ${MAX_PINS} pins.`);
    return null;
  }
  const id = state.nextId++;
  const idx = state.pins.length;
  const pin = { id, lat, lon, name: name || `Site ${id}`, weight };
  pin.marker = L.marker([lat, lon], {
    icon: pinIcon({ color: pinColor(idx), index: idx }),
    draggable: true, keyboard: true, title: pin.name, alt: pin.name, riseOnHover: true, autoPanOnFocus: false,
  }).addTo(map);
  pin.marker.on('dragend', () => {
    const ll = pin.marker.getLatLng();
    pin.lat = ll.lat; pin.lon = ll.lng;
    markStale(); renderPins(); writeHash();
  });
  pin.marker.on('click', (e) => { L.DomEvent.stopPropagation(e); focusPinRow(pin.id); });
  state.pins.push(pin);
  if (!silent) { markStale(); renderPins(); writeHash(); announce(`${pin.name} added at ${fmtLatLon(lat, lon)}.`); }
  return pin;
}

function removePin(id) {
  if (state.running) { announce('Wait for the city to finish growing, or cancel it first.'); return; }
  const i = state.pins.findIndex((p) => p.id === id);
  if (i < 0) return;
  map.removeLayer(state.pins[i].marker);
  const [p] = state.pins.splice(i, 1);
  refreshMarkerIcons();
  markStale(); renderPins(); writeHash();
  announce(`${p.name} removed.`);
}

function clearPins() {
  for (const p of state.pins) map.removeLayer(p.marker);
  state.pins = [];
}

function refreshMarkerIcons() {
  state.pins.forEach((p, i) => p.marker.setIcon(pinIcon({ color: pinColor(i), index: i })));
}

function shares() {
  const tot = state.pins.reduce((a, p) => a + Math.max(0.0001, p.weight), 0);
  return state.pins.map((p) => Math.max(0.0001, p.weight) / tot);
}

function renderPins() {
  const list = els.pinList;
  const sh = shares();
  list.innerHTML = '';
  state.pins.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'pin-row';
    li.dataset.id = p.id;
    li.style.setProperty('--pin', pinColor(i));
    const nameId = `pin-name-${p.id}`, shareId = `pin-share-${p.id}`;
    li.innerHTML = `
      <div class="pin-row__top">
        <span class="pin-badge" aria-hidden="true">${i + 1}</span>
        <label class="sr-only" for="${nameId}">Name of pin ${i + 1}</label>
        <input class="pin-name" id="${nameId}" type="text" maxlength="40" value="${esc(p.name)}" autocomplete="off" spellcheck="false">
        <button class="icon-btn" type="button" data-act="locate" aria-label="Show ${esc(p.name)} on the map" title="Show on map">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /><circle cx="12" cy="12" r="7.5" fill="none"/></svg>
        </button>
        <button class="icon-btn icon-btn--danger" type="button" data-act="remove" aria-label="Remove ${esc(p.name)}" title="Remove pin">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="pin-row__meta">${fmtLatLon(p.lat, p.lon)}</div>
      ${state.pins.length > 1 ? `
      <div class="pin-row__share">
        <label for="${shareId}">Share of people</label>
        <input id="${shareId}" type="range" min="1" max="100" step="1" value="${Math.round(Math.min(100, Math.max(1, p.weight)))}"
          aria-valuetext="${Math.round(sh[i] * 100)} percent">
        <output for="${shareId}">${Math.round(sh[i] * 100)}%</output>
      </div>` : ''}
    `;
    const nameInput = li.querySelector('.pin-name');
    nameInput.addEventListener('input', () => {
      p.name = nameInput.value.trim() || `Site ${p.id}`;
      p.marker.options.title = p.name;
      const el = p.marker.getElement(); if (el) el.title = p.name;
      writeHash();
    });
    nameInput.addEventListener('change', () => markStale());
    const range = li.querySelector('input[type=range]');
    if (range) {
      range.addEventListener('input', () => {
        p.weight = Number(range.value);
        updateShareOutputs();
      });
      range.addEventListener('change', () => { markStale(); writeHash(); });
    }
    li.querySelector('[data-act=locate]').addEventListener('click', () => flyTo([p.lat, p.lon], Math.max(map.getZoom(), 9)));
    li.querySelector('[data-act=remove]').addEventListener('click', () => removePin(p.id));
    list.appendChild(li);
  });
  const n = state.pins.length;
  els.pinCount.textContent = n ? `${n} of ${MAX_PINS}` : '';
  els.dropBtn.disabled = n >= MAX_PINS;
  els.dropBtnLabel.textContent = n ? 'Add another pin' : 'Drop a pin';
  els.emptyState.hidden = n > 0 || state.running;
  els.pinsEmpty.hidden = n > 0;
  els.genBtn.disabled = n === 0 || state.running;
  updateEstimate();
}

function updateShareOutputs() {
  const sh = shares();
  state.pins.forEach((p, i) => {
    const row = els.pinList.querySelector(`[data-id="${p.id}"]`);
    if (!row) return;
    const out = row.querySelector('output'), range = row.querySelector('input[type=range]');
    if (out) out.textContent = `${Math.round(sh[i] * 100)}%`;
    if (range) range.setAttribute('aria-valuetext', `${Math.round(sh[i] * 100)} percent`);
  });
}

function focusPinRow(id) {
  const row = els.pinList.querySelector(`[data-id="${id}"]`);
  if (!row) return;
  openSheet(true);
  row.classList.add('pin-row--flash');
  row.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
  setTimeout(() => row.classList.remove('pin-row--flash'), 900);
}

function setDropMode(on) {
  state.dropMode = on && state.pins.length < MAX_PINS;
  map.getContainer().classList.toggle('is-dropping', state.dropMode);
  els.dropBtn.setAttribute('aria-pressed', String(state.dropMode));
  els.dropHint.hidden = !state.dropMode;
  els.emptyState.hidden = state.dropMode || state.pins.length > 0 || state.running;
  if (state.dropMode) {
    announce('Click the map to place a pin. Press Escape to cancel.');
    if (window.innerWidth < 700) openSheet(false);
  }
}

function onMapClick(e) {
  if (state.dropMode || (state.pins.length === 0 && !state.running)) {
    addPin({ lat: e.latlng.lat, lon: L.Util.wrapNum(e.latlng.lng, [-180, 180], true) });
    setDropMode(false);
    return;
  }
  showCellInfo(e.latlng);
}

// ---------------------------------------------------------------- inspector

function showCellInfo(latlng) {
  for (const v of state.views) {
    const info = v.cellInfo(latlng);
    if (!info) continue;
    if (info.kind === 0 && info.owner < 0) {
      if (info.water) { popup(latlng, `<p class="pop__title">Open water</p><p class="pop__sub">Depth ${nf0.format(Math.max(0, -info.elev))} m</p>`); return; }
      popup(latlng, `<p class="pop__title">Outside the city</p><dl class="pop__dl">
        <dt>Elevation</dt><dd>${nf0.format(info.elev)} m</dd>
        <dt>To water</dt><dd>${fmtKm(info.distWater)}</dd></dl>`);
      return;
    }
    const kindLabel = { 1: 'Towers', 2: 'Park', 3: 'Waterfront', 4: 'Bridge' }[info.kind] || 'City';
    const pin = state.lastRun?.sourceNames?.[v.index]?.[info.owner];
    const rows = [];
    if (info.kind === 1) {
      rows.push(['Height', `${nf0.format(info.floors)} floors`]);
      rows.push(['Towers here', nf1.format(info.towers)]);
      rows.push(['People here', fmtBig(info.people)]);
    }
    rows.push(['To water', info.water ? 'On the water' : fmtKm(info.distWater)]);
    rows.push(['Elevation', `${nf0.format(info.elev)} m`]);
    popup(latlng, `
      <p class="pop__title">${esc(info.district || kindLabel)}</p>
      <p class="pop__sub">${esc(kindLabel)}${pin ? ` · grown from ${esc(pin)}` : ''}</p>
      <dl class="pop__dl">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`);
    return;
  }
}

function popup(latlng, html) {
  L.popup({ className: 'cell-pop', maxWidth: 260, autoPanPaddingTopLeft: panelPadding().tl })
    .setLatLng(latlng).setContent(html).openOn(map);
}

// ---------------------------------------------------------------- scenario controls

function readScenario() {
  const s = state.scenario;
  const chip = document.querySelector('input[name=sqft]:checked');
  if (chip && chip.value !== 'custom') s.sqft = Number(chip.value);
  else s.sqft = clampNum(Number(els.sqftCustom.value), 100, 20000, 2500);
  s.population = clampNum(Number(String(els.population.value).replace(/[^0-9.]/g, '')), 1000, 10e9, DEFAULTS.population);
  s.floors = Number(els.floors.value);
  s.park = Number(els.park.value);
  s.water = Number(els.water.value);
  s.view = Number(els.view.value);
}
function clampNum(v, lo, hi, fb) { return isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : fb; }

function writeScenarioToControls() {
  const s = state.scenario;
  const chip = document.querySelector(`input[name=sqft][value="${s.sqft}"]`);
  if (chip) chip.checked = true;
  else { document.querySelector('input[name=sqft][value=custom]').checked = true; els.sqftCustom.value = s.sqft; }
  els.sqftCustomWrap.hidden = !!chip;
  els.population.value = nf0.format(s.population);
  els.floors.value = s.floors; els.park.value = s.park; els.water.value = s.water; els.view.value = s.view;
  updateOutputs();
}

function updateOutputs() {
  const s = state.scenario;
  els.floorsOut.textContent = `${s.floors} floors`;
  els.parkOut.textContent = `${s.park}%`;
  els.waterOut.textContent = pullWord(s.water);
  els.viewOut.textContent = pullWord(s.view);
  els.floors.setAttribute('aria-valuetext', `${s.floors} floors`);
  els.park.setAttribute('aria-valuetext', `${s.park} percent`);
}
function pullWord(v) { return v < 0.25 ? 'Ignore' : v < 0.75 ? 'Gentle' : v < 1.3 ? 'Strong' : 'Fierce'; }

function demand() {
  const s = state.scenario;
  return estimateDemand({
    population: s.population, sqftPerPerson: s.sqft, avgFloors: s.floors,
    platefM2: PLATE_M2, landPerTowerM2: LAND_PER_TOWER_M2, parkFraction: s.park / 100,
  });
}

function updateEstimate() {
  const d = demand();
  const km2 = d.totalLandKm2;
  els.estimate.innerHTML = `${fmtBig(state.scenario.population)} people need about <strong>${fmtShort(d.towers)} towers</strong>
    on <strong>${nf0.format(km2)} km²</strong> (${nf0.format(km2 / KM2_PER_SQMI)} sq mi) of city.`;
  els.aboutLive.textContent = `With your current settings: ${nf1.format((state.scenario.population * state.scenario.sqft) / 1e9)} billion sq ft of floor area, ${fmtBig(d.towers)} towers, ${nf0.format(d.towerLandKm2)} km² of tower land and ${nf0.format(km2 - d.towerLandKm2)} km² of parks.`;
}

function bindScenario() {
  document.querySelectorAll('input[name=sqft]').forEach((r) => r.addEventListener('change', () => {
    els.sqftCustomWrap.hidden = r.value !== 'custom' || !r.checked;
    if (r.value === 'custom' && r.checked) els.sqftCustom.focus();
    onScenarioChange();
  }));
  for (const el of [els.sqftCustom, els.population, els.floors, els.park, els.water, els.view]) {
    el.addEventListener('input', () => { readScenario(); updateOutputs(); updateEstimate(); });
    el.addEventListener('change', onScenarioChange);
  }
  els.population.addEventListener('blur', () => { els.population.value = nf0.format(state.scenario.population); });
  els.resetPop.addEventListener('click', () => { els.population.value = nf0.format(DEFAULTS.population); onScenarioChange(); });
}
function onScenarioChange() { readScenario(); updateOutputs(); updateEstimate(); markStale(); writeHash(); }

function markStale() {
  for (const p of state.pins) p.marker.unbindTooltip();
  if (state.running) { state.changedDuringRun = true; return; }
  if (state.views.length) {
    state.stale = true;
    els.staleNote.hidden = false;
    els.genBtnLabel.textContent = 'Grow it again';
  }
}

// ---------------------------------------------------------------- presets

function renderPresets() {
  const frag = document.createDocumentFragment();
  for (const g of PRESET_GROUPS) {
    const items = PRESETS.filter((p) => p.group === g.id);
    if (!items.length) continue;
    const wrap = document.createElement('div');
    wrap.className = 'preset-group';
    wrap.innerHTML = `<h3 class="preset-group__label">${esc(g.label)}</h3>`;
    const ul = document.createElement('ul');
    ul.className = 'preset-list';
    for (const p of items) {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="preset" data-preset="${p.id}">
        <span class="preset__name">${esc(p.name)}</span>
        <span class="preset__blurb">${esc(p.blurb)}</span></button>`;
      li.querySelector('button').addEventListener('click', () => applyPreset(p.id, true));
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
    frag.appendChild(wrap);
  }
  els.presetList.appendChild(frag);
}

function applyPreset(id, generateNow) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p || state.running) return;
  clearPins();
  for (const pin of p.pins) addPin({ lat: pin.lat, lon: pin.lon, name: pin.name, weight: pin.share }, { silent: true });
  normalizeWeights();
  markStale(); renderPins(); writeHash();
  const b = L.latLngBounds(p.pins.map((x) => [x.lat, x.lon]));
  fitTo(b.pad(0.6), { maxZoom: 9 });
  announce(`${p.name} loaded.`);
  if (generateNow) generate();
}

function normalizeWeights() {
  const tot = state.pins.reduce((a, p) => a + p.weight, 0) || 1;
  for (const p of state.pins) p.weight = Math.max(1, Math.round((p.weight / tot) * 100));
}

// ---------------------------------------------------------------- clustering

export function clusterPins(pins, shareArr, totalLandKm2) {
  const n = pins.length;
  const r = shareArr.map((s) => Math.sqrt((totalLandKm2 * s) / Math.PI));
  const parent = pins.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = haversineKm(pins[i].lon, pins[i].lat, pins[j].lon, pins[j].lat);
      if (d < 1.8 * Math.max(r[i], r[j])) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  pins.forEach((p, i) => {
    const k = find(i);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  });
  return [...groups.values()];
}

// ---------------------------------------------------------------- progress UI

const PHASES = [
  { id: 'tiles', label: SYNTHETIC ? 'Shaping synthetic terrain' : 'Fetching elevation tiles' },
  { id: 'analyzing', label: 'Reading the terrain' },
  { id: 'grow', label: 'Growing the city' },
  { id: 'render', label: 'Drawing the lights' },
];
const WORKER_PHASE_LABELS = {
  desirability: 'Scoring the land', grow: 'Claiming land', parks: 'Laying out parks', heights: 'Raising towers',
  roads: 'Tracing streets', districts: 'Naming neighborhoods', done: 'Finishing up',
};

const progress = {
  start(nClusters) {
    els.progress.hidden = false;
    els.errorBox.hidden = true;
    els.phaseList.innerHTML = PHASES.map((p) => `<li data-phase="${p.id}" data-state="pending"><span class="phase__dot" aria-hidden="true"></span><span class="phase__label">${p.label}</span><span class="phase__detail"></span></li>`).join('');
    this.n = nClusters; this.k = 0;
    this.set('tiles', 0, '');
  },
  cluster(k, name, note = '') {
    this.k = k;
    els.progressTitle.textContent = this.n > 1 ? `City ${k + 1} of ${this.n}: ${name}` : `Growing ${name}`;
    els.progressNote.textContent = note;
    els.progressNote.hidden = !note;
    for (const li of els.phaseList.children) { li.dataset.state = 'pending'; li.querySelector('.phase__detail').textContent = ''; }
  },
  set(phaseId, frac, detail) {
    const idx = PHASES.findIndex((p) => p.id === phaseId);
    [...els.phaseList.children].forEach((li, i) => {
      li.dataset.state = i < idx ? 'done' : i === idx ? 'active' : 'pending';
      if (i === idx && detail != null) li.querySelector('.phase__detail').textContent = detail;
      if (i < idx) li.querySelector('.phase__detail').textContent = '';
    });
    const per = 1 / this.n;
    const within = (idx + Math.max(0, Math.min(1, frac))) / PHASES.length;
    const total = (this.k + within) * per;
    els.progressBar.style.transform = `scaleX(${total.toFixed(4)})`;
    els.progressBarWrap.setAttribute('aria-valuenow', String(Math.round(total * 100)));
  },
  done() { els.progress.hidden = true; },
};

// ---------------------------------------------------------------- generation

class Cancelled extends Error { constructor() { super('Cancelled'); this.name = 'Cancelled'; } }

function runWorker(grid, sources, params, token, onProgress) {
  return new Promise((resolve, reject) => {
    let worker;
    try { worker = new Worker(WORKER_URL, { type: 'module' }); }
    catch (e) { reject(new Error('This browser cannot start the city worker. Try a current version of Chrome, Firefox or Safari.')); return; }
    token.worker = worker;
    const cleanup = () => { worker.terminate(); if (token.worker === worker) token.worker = null; token.rejectWorker = null; };
    token.rejectWorker = () => { cleanup(); reject(new Cancelled()); };
    worker.onmessage = ({ data }) => {
      if (!data) return;
      if (data.type === 'progress') onProgress(data.phase, data.pct);
      else if (data.type === 'done') { cleanup(); resolve(data.result); }
      else if (data.type === 'error') { cleanup(); reject(new Error(data.message || 'The city engine failed.')); }
    };
    worker.onerror = (e) => { e.preventDefault?.(); cleanup(); reject(new Error(e.message || 'The city worker crashed.')); };
    const { slope, distWater, relief, seaView, elev, water, nodata, cellSizeM } = grid;
    // Send only plain data; the main thread keeps its copy for rendering and the inspector.
    const g = { z: grid.z, originPx: grid.originPx, w: grid.w, h: grid.h, bbox: grid.bbox, elev, water, nodata, cellSizeM, slope, distWater, relief, seaView };
    worker.postMessage({ grid: g, sources, params });
  });
}

async function loadClusterTerrain(pins, radiusKm, token, onProgress) {
  if (SYNTHETIC) {
    // Synthetic terrain is a square around the cluster's centroid.
    const lat = pins.reduce((a, p) => a + p.lat, 0) / pins.length;
    const lon = pins.reduce((a, p) => a + p.lon, 0) / pins.length;
    let spread = 0;
    for (const p of pins) spread = Math.max(spread, haversineKm(lon, lat, p.lon, p.lat));
    const r = radiusKm + spread;
    onProgress({ phase: 'tiles', done: 0, total: 1 });
    await nextFrame();
    if (token.cancelled) throw new Cancelled();
    const seed = Math.abs(Math.round(lat * 1000) * 31 + Math.round(lon * 1000)) % 100000 + 1;
    // same grid-size cap as the real loader (terrain.planSquare)
    let z = chooseZoom(r);
    while (z > 1 && (2 * Math.ceil((r * 1000) / metersPerPixel(lat, z))) ** 2 > MAX_CELLS) z--;
    const grid = syntheticTerrain({ lon, lat, radiusKm: r, z, seed });
    onProgress({ phase: 'analyzing', done: 1, total: 1 });
    return grid;
  }
  return loadTerrainForCluster({ pins: pins.map((p) => ({ lon: p.lon, lat: p.lat })), radiusKm, onProgress, signal: token.abort.signal });
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function generate() {
  if (state.running || !state.pins.length) return;
  readScenario();
  setDropMode(false);
  const token = { cancelled: false, abort: new AbortController(), worker: null, rejectWorker: null };
  cancelToken = token;
  state.running = true;
  state.changedDuringRun = false;
  document.body.dataset.status = 'running';
  els.genBtn.disabled = true;
  els.emptyState.hidden = true;
  els.staleNote.hidden = true;
  map.closePopup();

  const s = state.scenario;
  const d = demand();
  const sh = shares();
  const pins = state.pins.map((p, i) => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, share: sh[i], color: pinColor(i) }));
  const clusters = clusterPins(pins, sh, d.totalLandKm2).map((idxs) => idxs.map((i) => pins[i]));
  const params = {
    avgFloors: s.floors, platefM2: PLATE_M2, landPerTowerM2: LAND_PER_TOWER_M2,
    parkFraction: s.park / 100, maxSlope: 0.35, maxElev: 3200, bridgeCells: 3, seed: 1, sqftPerPerson: s.sqft,
    weights: { water: s.water, view: s.view, seaView: 0.8 * Math.min(2, (s.water + s.view) / 1.7), flat: 0.5, noise: 0.35 },
  };
  progress.start(clusters.length);
  revealInPanel(els.progress);
  const built = [];
  const t0 = performance.now();
  let tileWarnings = 0;
  try {
    for (let k = 0; k < clusters.length; k++) {
      const cl = clusters[k];
      const clShare = cl.reduce((a, p) => a + p.share, 0);
      const clName = cl.map((p) => p.name).join(' + ');
      const clDemand = estimateDemand({
        population: s.population * clShare, sqftPerPerson: s.sqft, avgFloors: s.floors,
        platefM2: PLATE_M2, landPerTowerM2: LAND_PER_TOWER_M2, parkFraction: s.park / 100,
      });
      let radiusKm = clDemand.radiusKm;
      let result = null, grid = null, attempt = 0, clFailed = 0;
      for (;;) {
        progress.cluster(k, clName, attempt ? `The city reached the edge of the map, so we are fetching a wider area (attempt ${attempt + 1} of ${MAX_RETRIES + 1}).` : '');
        grid = await loadClusterTerrain(cl, radiusKm, token, (ev) => {
          if (token.cancelled) return;
          if (ev.phase === 'tiles') progress.set('tiles', ev.total ? ev.done / ev.total : 0, ev.total && !SYNTHETIC ? `${ev.done} of ${ev.total}${ev.failed ? `, ${ev.failed} missing` : ''}` : '');
          else progress.set('analyzing', 0.5, ev.failed ? `${ev.failed} tiles missing` : '');
        });
        if (token.cancelled) throw new Cancelled();
        const meta = grid.meta || {};
        if (meta.tilesTotal && meta.tilesFailed / meta.tilesTotal > 0.5) {
          throw new Error(`Only ${meta.tilesTotal - meta.tilesFailed} of ${meta.tilesTotal} elevation tiles could be downloaded, which is not enough to grow a city.`);
        }
        clFailed = meta.tilesFailed || 0;
        progress.set('analyzing', 1, `${nf0.format(grid.w)} × ${nf0.format(grid.h)} cells`);
        await nextFrame();
        const sources = cl.map((p) => {
          const g = lonLatToGrid(grid, p.lon, p.lat);
          return { id: p.id, name: p.name, gx: g.gx, gy: g.gy, demandM2: p.share * d.totalFloorM2 };
        });
        progress.set('grow', 0, '');
        result = await runWorker(grid, sources, params, token, (phase, pct) => {
          const f = (Number(pct) || 0) / 100; // worker reports 0..100
          const order = ['desirability', 'grow', 'parks', 'heights', 'roads', 'districts', 'done'];
          const pi = Math.max(0, order.indexOf(phase));
          const weights = [0.08, 0.6, 0.06, 0.06, 0.12, 0.06, 0.02];
          let acc = 0; for (let q = 0; q < pi; q++) acc += weights[q];
          acc += weights[pi] * Math.min(1, f);
          progress.set('grow', acc, `${WORKER_PHASE_LABELS[phase] || phase}${phase === 'grow' ? ` ${Math.round(f * 100)}%` : ''}`);
        });
        if (token.cancelled) throw new Cancelled();
        const unmet = result.stats.perSource.reduce((a, ps) => a + (ps.unmetM2 || 0), 0);
        const demandSum = sources.reduce((a, ps) => a + ps.demandM2, 0);
        if (result.hitEdge && unmet > demandSum * 0.005 && attempt < MAX_RETRIES) {
          attempt++;
          radiusKm *= 1.6;
          continue;
        }
        break;
      }
      tileWarnings += clFailed;
      progress.set('render', 0.3, '');
      await nextFrame();
      if (SYNTHETIC) {
        const to = await new TerrainOverlay(map, grid).add();
        built.push({ terrain: to });
      }
      const view = await new CityView(map, { grid, result, sqftPerPerson: s.sqft, platefM2: PLATE_M2, index: k }).add();
      view.setOpacity(Number(els.opacity.value) / 100);
      built.push({ view, cluster: cl, result });
      progress.set('render', 1, '');
      if (token.cancelled) throw new Cancelled();
    }
    // Swap in the new cities.
    clearCities();
    state.views = built.filter((b) => b.view).map((b) => b.view);
    state.terrainOverlays = built.filter((b) => b.terrain).map((b) => b.terrain);
    detailLayer.setCities(state.views);
    const runs = built.filter((b) => b.view);
    state.lastRun = {
      clusters: runs.map((b) => b.cluster),
      results: runs.map((b) => b.result),
      sourceNames: runs.map((b) => b.result.stats.perSource.map((ps) => ps.name)),
      scenario: { ...s }, elapsed: (performance.now() - t0) / 1000, tileWarnings,
    };
    state.stale = false;
    renderStats();
    progress.done();
    revealInPanel(els.stats);
    document.body.dataset.status = 'done';
    const all = L.latLngBounds([]);
    for (const v of state.views) all.extend(cityBounds(v));
    if (all.isValid()) fitTo(all, { maxZoom: 11 });
    announce('The city is ready. Zoom in to see the towers.');
  } catch (err) {
    for (const b of built) { b.view?.remove(); b.terrain?.remove(); }
    progress.done();
    if (err instanceof Cancelled || err?.name === 'AbortError' || token.cancelled) {
      document.body.dataset.status = state.views.length ? 'done' : 'idle';
      announce('Generation cancelled.');
    } else {
      console.warn('[megacity] generation failed:', err);
      showError(err);
      revealInPanel(els.errorBox);
      document.body.dataset.status = 'error';
    }
  } finally {
    state.running = false;
    cancelToken = null;
    els.genBtn.disabled = state.pins.length === 0;
    els.genBtnLabel.textContent = state.views.length ? 'Grow it again' : 'Grow the city';
    // pins or settings edited while the city was growing: the result is already out of date
    if (state.changedDuringRun) { state.changedDuringRun = false; markStale(); }
    els.emptyState.hidden = state.pins.length > 0;
    updateZoomHint();
  }
}

function cancel() {
  const t = cancelToken;
  if (!t) return;
  t.cancelled = true;
  t.abort.abort();
  if (t.rejectWorker) t.rejectWorker();
}

function showError(err) {
  const msg = err && err.message ? err.message : String(err);
  const net = /fetch|network|tile|load|elevation/i.test(msg);
  els.errorBox.innerHTML = `<p class="error__title">The city could not be grown.</p><p>${esc(msg)}</p>${net && !SYNTHETIC ? '<p>Elevation tiles may be blocked on this network. You can still try the offline demo with <a href="?synthetic=1">synthetic terrain</a>.</p>' : ''}`;
  els.errorBox.hidden = false;
}

function clearCities() {
  for (const v of state.views) v.remove();
  for (const t of state.terrainOverlays) t.remove();
  state.views = []; state.terrainOverlays = [];
  detailLayer?.setCities([]);
}

function cityBounds(view) {
  const r = view.result, g = view.grid;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < r.h; y += 2) {
    for (let x = 0; x < r.w; x += 2) {
      if (r.kind[y * r.w + x]) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (!isFinite(x0)) return view.bounds;
  const a = gridToLonLat(g, x0, y0), b = gridToLonLat(g, x1 + 1, y1 + 1);
  return L.latLngBounds([b.lat, a.lon], [a.lat, b.lon]);
}

// Tallest cell grown from a given source: "downtown".
function downtownOf(view, src = 0) {
  const r = view.result;
  let best = -1, bf = -1;
  for (let i = 0, n = r.w * r.h; i < n; i++) {
    if (r.kind[i] === 1 && r.owner[i] === src && r.floors[i] > bf) { bf = r.floors[i]; best = i; }
  }
  if (best < 0) return null;
  const ll = gridToLonLat(view.grid, (best % r.w) + 0.5, Math.floor(best / r.w) + 0.5);
  return L.latLng(ll.lat, ll.lon);
}

// ---------------------------------------------------------------- stats

function renderStats() {
  const run = state.lastRun;
  if (!run) { els.stats.hidden = true; return; }
  const s = run.scenario;
  const per = [];
  run.results.forEach((res, k) => {
    res.stats.perSource.forEach((ps, si) => {
      const pin = run.clusters[k].find((p) => p.id === ps.id) || run.clusters[k][si];
      per.push({ ...ps, color: pin?.color || PIN_COLORS[0], share: pin?.share ?? 0, cluster: k, src: si, pinName: pin?.name || ps.name });
    });
  });
  const sum = (key) => per.reduce((a, p) => a + (p[key] || 0), 0);
  const landKm2 = run.results.reduce((a, r) => a + (r.stats.total.landKm2 || 0), 0);
  const parkKm2 = run.results.reduce((a, r) => a + (r.stats.total.parkKm2 || 0), 0);
  const towers = sum('towers');
  const people = sum('people');
  const builtM2 = sum('builtM2');
  const unmetM2 = sum('unmetM2');
  const waterfrontKm = run.results.reduce((a, r) => a + (r.stats.total.waterfrontKm || 0), 0);
  const maxFloors = Math.max(...run.results.map((r) => r.stats.total.maxFloors || 0));
  const meanFloors = towers > 0 ? builtM2 / (towers * PLATE_M2) : 0;
  const sqmi = landKm2 / KM2_PER_SQMI;
  const compare = compareToState(sqmi);
  const merged = run.clusters.some((c) => c.length > 1);
  const nCities = run.clusters.length;
  const housedPct = s.population ? Math.min(100, (people / s.population) * 100) : 0;

  els.statsHeadline.textContent = compare + '.';
  els.statsSub.textContent = nCities > 1
    ? `${nCities} separate cities${merged ? ', some grown together from several pins' : ''}, ${nf0.format(landKm2)} km² in all.`
    : merged ? `One city grown from ${run.clusters[0].length} pins that ran into each other.` : `One city, grown from a single pin.`;
  const tiles = [
    ['People housed', fmtBig(people), housedPct < 99.5 ? `${nf1.format(housedPct)}% of the target` : 'Everyone'],
    ['Towers', fmtShort(towers), `${nf0.format(PLATE_M2 / M2_PER_SQFT / 1000)},000 sq ft plates`],
    ['City land', `${nf0.format(landKm2)} km²`, `${nf0.format(sqmi)} sq mi`],
    ['Parks', `${nf0.format(landKm2 ? (parkKm2 / landKm2) * 100 : 0)}%`, `${nf0.format(parkKm2)} km² of green`],
    ['Waterfront', `${nf0.format(waterfrontKm)} km`, 'of promenade'],
    ['Floors', `${nf0.format(meanFloors)} avg`, `${nf0.format(maxFloors)} tallest`],
  ];
  els.statsGrid.innerHTML = tiles.map(([k, v, sub]) => `<div class="stat"><dt>${k}</dt><dd><span class="stat__v">${v}</span><span class="stat__sub">${sub}</span></dd></div>`).join('');

  els.statsPins.innerHTML = per.map((p) => `
    <li style="--pin:${p.color}">
      <button type="button" class="pin-stat" data-cluster="${p.cluster}" data-src="${p.src}" aria-label="Fly to downtown ${esc(p.pinName)}">
        <span class="pin-stat__dot" aria-hidden="true"></span>
        <span class="pin-stat__name">${esc(p.pinName)}</span>
        <span class="pin-stat__nums">${fmtBig(p.people)} people · ${nf0.format(p.landKm2)} km² · ${Math.round(p.share * 100)}%</span>
        <span class="pin-stat__bar" aria-hidden="true"><span style="transform:scaleX(${Math.max(0.02, p.share).toFixed(3)})"></span></span>
      </button>
    </li>`).join('');
  els.statsPins.querySelectorAll('.pin-stat').forEach((b) => b.addEventListener('click', () => {
    const v = state.views[Number(b.dataset.cluster)];
    const dt = v && downtownOf(v, Number(b.dataset.src));
    if (dt) flyTo(dt, 15);
  }));
  if (unmetM2 > builtM2 * 0.005) {
    const unmetPeople = unmetM2 / (s.sqft * M2_PER_SQFT);
    els.statsWarn.textContent = `${fmtBig(unmetPeople)} people did not fit. The terrain ran out (steep slopes, high ground or open water) even after widening the map twice. Try another spot, lower the floor area or raise the tower height.`;
    els.statsWarn.hidden = false;
  } else els.statsWarn.hidden = true;
  if (run.tileWarnings) {
    els.statsWarn.textContent = (els.statsWarn.hidden ? '' : els.statsWarn.textContent + ' ') +
      `${run.tileWarnings} elevation tiles failed to load. The city treats those areas as off limits.`;
    els.statsWarn.hidden = false;
  }
  els.statsMeta.textContent = `${fmtBig(s.population)} people at ${nf0.format(s.sqft)} sq ft each, ${s.floors}-floor average towers. Grown in ${nf1.format(run.elapsed)} s.`;
  els.stats.hidden = false;
  els.displaySec.hidden = false;
  els.sheetSummary.textContent = `${fmtBig(people)} people on ${nf0.format(sqmi)} sq mi. ${compare}.`;
  els.sheetSummary.hidden = false;
  // Label each pin with what grew there.
  for (const pin of state.pins) {
    const ps = per.find((p) => p.id === pin.id);
    pin.marker.unbindTooltip();
    if (!ps) continue;
    pin.marker.bindTooltip(`${esc(pin.name)}<span>${fmtBig(ps.people)} people</span>`, {
      permanent: true, direction: 'right', offset: [16, -26], className: 'pin-tip', opacity: 1,
    });
  }
}

// ---------------------------------------------------------------- hash state

function writeHash() {
  if (suppressHash) return;
  const s = state.scenario;
  const p = state.pins.map((x) => [x.lat.toFixed(4), x.lon.toFixed(4), Math.round(x.weight), encodeURIComponent(x.name).replace(/%20/g, '+')].join(',')).join(';');
  const parts = [];
  if (p) parts.push('p=' + p);
  parts.push('s=' + s.sqft, 'f=' + s.floors);
  if (s.population !== DEFAULTS.population) parts.push('pop=' + Math.round(s.population));
  if (s.park !== DEFAULTS.park) parts.push('k=' + s.park);
  if (s.water !== DEFAULTS.water) parts.push('wp=' + s.water);
  if (s.view !== DEFAULTS.view) parts.push('vp=' + s.view);
  const h = '#' + parts.join('&');
  if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
}
let suppressHash = false;

export function parseHash(hash) {
  const out = { pins: [], scenario: {} };
  const q = new Map();
  for (const part of String(hash || '').replace(/^#/, '').split('&')) {
    const k = part.indexOf('=');
    if (k > 0) q.set(part.slice(0, k), part.slice(k + 1));
  }
  const num = (k) => (q.has(k) && q.get(k) !== '' && isFinite(Number(q.get(k))) ? Number(q.get(k)) : undefined);
  const pstr = q.get('p');
  if (pstr) {
    for (const item of pstr.split(';').slice(0, MAX_PINS)) {
      const [la, lo, sh, ...nm] = item.split(',');
      const lat = Number(la), lon = Number(lo);
      if (!la || !lo || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 540) continue;
      let name = '';
      try { name = decodeURIComponent(nm.join(',').replace(/\+/g, ' ')); } catch { name = ''; }
      out.pins.push({ lat, lon: L.Util.wrapNum(lon, [-180, 180], true), weight: Math.min(100, Math.max(1, Number(sh) || 1)), name: name.trim().slice(0, 40) });
    }
  }
  const sc = out.scenario;
  if (num('s')) sc.sqft = Math.min(20000, Math.max(100, num('s')));
  if (num('f')) sc.floors = Math.min(150, Math.max(15, Math.round(num('f'))));
  if (num('pop')) sc.population = Math.min(10e9, Math.max(1000, num('pop')));
  if (num('k') !== undefined) sc.park = Math.min(40, Math.max(5, num('k')));
  if (num('wp') !== undefined) sc.water = Math.min(2, Math.max(0, num('wp')));
  if (num('vp') !== undefined) sc.view = Math.min(2, Math.max(0, num('vp')));
  return out;
}

function loadFromHash() {
  const parsed = parseHash(location.hash);
  Object.assign(state.scenario, parsed.scenario);
  writeScenarioToControls();
  suppressHash = true;
  clearPins();
  for (const p of parsed.pins) addPin(p, { silent: true });
  suppressHash = false;
  renderPins();
  if (state.pins.length) {
    const b = L.latLngBounds(state.pins.map((p) => [p.lat, p.lon]));
    fitTo(b.pad(0.6), { maxZoom: 9 });
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- misc UI

function revealInPanel(el) {
  if (!el || el.hidden) return;
  els.panelBody.scrollTo({ top: Math.max(0, el.offsetTop - els.panelBody.offsetTop - 12), behavior: REDUCED ? 'auto' : 'smooth' });
}

function announce(msg) { els.live.textContent = ''; setTimeout(() => { els.live.textContent = msg; }, 30); }

function openSheet(open) {
  els.panel.dataset.open = String(open);
  els.sheetToggle.setAttribute('aria-expanded', String(open));
  els.sheetToggleLabel.textContent = open ? 'Hide controls' : 'Show controls';
}

function updateZoomHint() {
  const show = state.views.length > 0 && map.getZoom() < DETAIL_ZOOM && !state.running;
  els.zoomHint.hidden = !show;
}

function flyDowntown() {
  const v = state.views[0];
  const dt = v && downtownOf(v, 0);
  if (dt) flyTo(dt, 15);
}

function bindUI() {
  const ids = ['panel', 'panelBody', 'sheetSummary', 'sheetToggle', 'sheetToggleLabel', 'pinList', 'pinCount', 'pinsEmpty', 'dropBtn', 'dropBtnLabel', 'dropHint', 'presetList',
    'sqftCustom', 'sqftCustomWrap', 'population', 'resetPop', 'floors', 'floorsOut', 'park', 'parkOut', 'water', 'waterOut', 'view', 'viewOut',
    'estimate', 'genBtn', 'genBtnLabel', 'staleNote', 'progress', 'progressTitle', 'progressNote', 'phaseList', 'progressBar', 'progressBarWrap',
    'cancelBtn', 'errorBox', 'stats', 'statsHeadline', 'statsSub', 'statsGrid', 'statsPins', 'statsWarn', 'statsMeta', 'displaySec',
    'opacity', 'opacityOut', 'nightMap', 'aboutLive', 'emptyState', 'emptyDrop', 'emptyPreset', 'zoomHint', 'zoomHintBtn', 'live', 'downtownBtn'];
  for (const id of ids) els[id] = $(id);
  els.dropBtn.addEventListener('click', () => setDropMode(!state.dropMode));
  els.emptyDrop.addEventListener('click', () => setDropMode(true));
  els.emptyPreset.addEventListener('click', () => applyPreset('big-sur', true));
  els.genBtn.addEventListener('click', generate);
  els.cancelBtn.addEventListener('click', cancel);
  els.sheetToggle.addEventListener('click', () => openSheet(els.panel.dataset.open !== 'true'));
  els.zoomHintBtn.addEventListener('click', flyDowntown);
  els.downtownBtn.addEventListener('click', flyDowntown);
  els.opacity.addEventListener('input', () => {
    const o = Number(els.opacity.value) / 100;
    els.opacityOut.textContent = `${els.opacity.value}%`;
    for (const v of state.views) v.setOpacity(o);
    detailLayer.setOpacity(o);
  });
  els.nightMap.addEventListener('change', () => map.getContainer().classList.toggle('map--night', els.nightMap.checked));
  map.getContainer().classList.toggle('map--night', els.nightMap.checked);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.dropMode) { setDropMode(false); announce('Pin drop cancelled.'); }
      else if (state.running) cancel();
    }
  });
  window.addEventListener('hashchange', () => {
    // Fires only for links the user follows or edits; our own writes use replaceState.
    if (state.running) return;
    if (loadFromHash()) generate();
  });
  if (window.innerWidth < 700) openSheet(false);
  // Keep bottom-right map controls (attribution) above the phone bottom sheet.
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--sheet-h', `${Math.round(els.panel.getBoundingClientRect().height)}px`);
    }).observe(els.panel);
  }
}

// ---------------------------------------------------------------- boot

function boot() {
  if (typeof L === 'undefined') {
    document.body.dataset.status = 'error';
    $('map').innerHTML = '<p class="map-fail">The map library did not load. Check your connection and reload the page.</p>';
    return;
  }
  document.body.classList.toggle('is-synthetic', SYNTHETIC);
  document.body.dataset.status = 'idle';
  initMap();
  bindUI();
  renderPresets();
  bindScenario();
  const hadPins = loadFromHash();
  writeHash();
  if (hadPins) generate();
  // Test and debugging hook.
  window.__megacity = { state, map, get detail() { return detailLayer; }, generate, cancel, addPin, applyPreset, parseHash, clusterPins, compareToState };
}

boot();
