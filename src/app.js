// Megacity Sim: app wiring. Pins, presets, scenario controls, the generation
// pipeline (terrain -> worker -> render), stats, URL hash state.

import { haversineKm, metersPerPixel, KM2_PER_SQMI, M2_PER_SQFT } from './geo.js';
import { chooseZoom, loadTerrainForCluster, lonLatToGrid, gridToLonLat, MAX_CELLS } from './terrain.js';
import { syntheticTerrain } from './synthetic.js';
import { estimateDemand, normalizeClassShares, PARK_SIZE_CLASSES } from './growth.js';
import { CONFIG, parkMix, attractionDensity } from './config.js';
import { compareArea, capitalize } from './compare.js';
import { REGION_SOURCES, US_TOTAL_SQMI, REFERENCE_AREAS } from './data/regions.js';
const compareRefCount = () => REFERENCE_AREAS.length;
import { getPattern, patternId, DEFAULT_PATTERN, PATTERNS } from './patterns.js';
import { PRESETS, PRESET_GROUPS, DEFAULT_PRESET, US, TOWER, SCENARIOS, DEFAULTS as SCN_DEFAULTS, SQFT_PER_ACRE } from './presets.js';
import {
  ensurePanes, pinIcon, PIN_COLORS, CityView, DetailLayer, TerrainOverlay, DETAIL_ZOOM, PICK_ZOOM,
  attractionIcon, attractionFamily, glyphFor, THEMES,
} from './render.js';
import { createReliefLayer } from './relief.js';
import { BUILD, versioned, refreshWorkerModules } from './version.js';
import { ATTRACTIONS, ATTRACTION_SOURCES } from './data/attractions.js';
import { MADRID } from './data/madrid.js';
import { BRECK } from './data/breckenridge.js';
import { createCitySearch } from './search.js';
import { label } from './copy.js';

// ---------------------------------------------------------------- constants

const SEARCH = new URLSearchParams(location.search);
const SYNTHETIC = SEARCH.get('synthetic') === '1';
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SRC_BASE = new URL('./', import.meta.url);
const WORKER_URL = window.MEGACITY_WORKER_URL || versioned(new URL('./worker.js', import.meta.url));
const SKI_URL = window.MEGACITY_SKI_URL || new URL('./ski.js', import.meta.url).href;
// "Look inside" (src/plangen/explorer.js): loaded with import() the first time a building is opened, never before
const LOOK_URL = versioned(new URL('./plangen/explorer.js', import.meta.url));

// Every constant that shapes the city comes from src/config.js (which points at the data modules).
const PLATE_M2 = CONFIG.tower.plateM2;   // 25,000 sq ft floor plate
const MAX_PINS = CONFIG.growth.maxPins;
const MAX_RETRIES = CONFIG.growth.maxRetries;
const HA_PER_ACRE = 0.404686;
const HH = SCENARIOS.find((x) => x.per === 'household');
const PARK_DEFAULT = Math.round(CONFIG.parks.share * 100);
const MIX_KEYS = [...PARK_SIZE_CLASSES, 'linear'];
const MIX_LABEL = { pocket: 'Pocket gardens', neighborhood: 'Neighborhood parks', district: 'District parks', urban: 'Large urban parks', metropolitan: 'Forest parks', linear: 'Greenways and promenades' };
// Shares of all park land, in percent, for a named mix.
function mixWeights(id) {
  const m = parkMix(id), out = {};
  for (const k of PARK_SIZE_CLASSES) out[k] = Math.round((1 - m.linear) * m.shares[k] * 1000) / 10;
  out.linear = Math.round(m.linear * 1000) / 10;
  return out;
}
// mode: a SCENARIOS id, or 'custom' (sq ft per person from the number field)
// mix: a CONFIG.parks.mixes id, or 'custom' (mixW from the Advanced sliders)
const DEFAULTS = {
  mode: CONFIG.people.defaultScenario, sqft: (SCENARIOS.find((x) => x.id === CONFIG.people.defaultScenario) || SCENARIOS[0]).sqft, population: US.population, floors: SCN_DEFAULTS.floors, park: PARK_DEFAULT,
  water: CONFIG.growth.waterPull, view: CONFIG.growth.viewPull,
  mix: 'reference', mixW: mixWeights('reference'), seed: CONFIG.growth.seed, density: CONFIG.attractions.defaultDensity,
  landSqft: CONFIG.tower.landSqft, circ: CONFIG.people.circulationAllowance, skyline: CONFIG.growth.skyline,
};
const TRADEOFF_FLOORS = CONFIG.tower.tradeoffFloors;
const ATTR = new Map(ATTRACTIONS.map((a) => [a.id, a]));
const ATTR_SRC = new Map(ATTRACTION_SOURCES.map((x) => [x.id, x]));
const PARK_CLASS_LABEL = Object.fromEntries(MADRID.classes.map((c) => [c.id, c.label]));
PARK_CLASS_LABEL.greenway = 'Stream greenways';
PARK_CLASS_LABEL.promenade = 'Waterfront promenades';


// The garden city draws itself with render.js's CityView.
PATTERNS['garden-city'].createView = (map, opts) => new CityView(map, opts);

// ---------------------------------------------------------------- state

const state = {
  pins: [],                // {id, name, lat, lon, weight, marker}
  scenario: { ...DEFAULTS, mixW: { ...DEFAULTS.mixW } },
  theme: SCN_DEFAULTS.theme,
  hiddenTypes: new Set(),
  attrMarkers: [],          // {marker, view, a}
  openAttr: null,
  dropMode: false,
  running: false,
  stale: false,
  views: [],               // CityView per cluster
  terrainOverlays: [],
  lastRun: null,           // {clusters, stats}
  look: null,              // the building open in "Look inside": { key: 'view.bx.by.slot', level, home }
  pendingLook: null,       // one asked for by a link, opened when the city has grown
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
const nf2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmtHa = (ha) => `${ha >= 100 ? nf0.format(ha) : nf1.format(ha)} ha`;
const fmtAcres = (ha) => { const ac = ha / HA_PER_ACRE; return `${ac >= 100 ? nf0.format(ac) : nf1.format(ac)} acres`; };
const fmtPct = (f) => `${nf0.format(f * 100)}%`;
const fmtKm = (m) => (m >= 1000 ? nf1.format(m / 1000) + ' km' : nf0.format(m) + ' m');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;
}

// "About the size of New Jersey": nearest reference area by ratio (src/compare.js, src/data/regions.js).
export function compareToState(sqmi) {
  const c = compareArea(sqmi);
  return c ? capitalize(c.text) : '';
}

// ---------------------------------------------------------------- map

let map, detailLayer;

let reliefLayer = null;

function initMap() {
  const RC = CONFIG.render;
  map = L.map('map', {
    zoomControl: false, worldCopyJump: true, minZoom: 2, maxZoom: RC.maxZoom,
    // fractional zoom: small steps and a gentle wheel, so the city comes closer continuously
    zoomSnap: RC.zoomSnap, zoomDelta: RC.zoomDelta, wheelPxPerZoomLevel: RC.wheelPxPerZoomLevel, wheelDebounceTime: 20,
    keyboardPanDelta: 110,
    preferCanvas: false, fadeAnimation: !REDUCED, zoomAnimation: !REDUCED, markerZoomAnimation: !REDUCED,
  }).setView([30, -100], 3);
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomright', imperial: true, metric: true }).addTo(map);
  ensurePanes(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  if (SYNTHETIC) {
    map.getContainer().classList.add('map--synthetic');
    map.attributionControl.addAttribution('Synthetic terrain (offline mode)');
    map.attributionControl.addAttribution('Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> (Mapzen, <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">sources</a>)');
  } else {
    // The base map is our own shaded relief from the elevation tiles: terrain and water only,
    // no imagery, no place names, no existing cities.
    let told = false;
    reliefLayer = createReliefLayer({
      theme: state.theme, palettes: THEMES, urlTemplate: window.MEGACITY_TERRARIUM_URL || undefined,
      onStatus: (ly) => {
        if (told || ly.loaded > 0 || ly.failed < 6) return;
        told = true;
        announce('The relief map is not loading. Elevation tiles may be blocked on this network; the offline demo with synthetic terrain still works.');
      },
    });
    reliefLayer.addTo(map);
    map.getContainer().classList.add('map--relief');
  }
  detailLayer = new DetailLayer({ reducedMotion: REDUCED, theme: state.theme });
  detailLayer.addTo(map);
  // canvas labels keep clear of the pins and their labels (rects in map-container px)
  detailLayer.keepOut = () => {
    const box = map.getContainer().getBoundingClientRect(), out = [];
    for (const el of map.getContainer().querySelectorAll('.pin-tip, .pin-icon')) { const r = el.getBoundingClientRect(); if (r.width) out.push([r.left - box.left - 4, r.top - box.top - 4, r.right - box.left + 4, r.bottom - box.top + 4]); }
    return out;
  };
  map.on('click', onMapClick);
  // hover: outline the building under the pointer
  let hoverRaf = 0, hoverPt = null;
  map.on('mousemove', (e) => {
    hoverPt = e.containerPoint;
    if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      const hit = map.getZoom() >= PICK_ZOOM && !state.dropMode ? detailLayer.buildingAt(hoverPt) : null;
      detailLayer.setHover(hit || state.pickedBuilding || null);
      map.getContainer().classList.toggle('is-over-building', !!hit);
    });
  });
  map.on('mouseout', () => { detailLayer.setHover(state.pickedBuilding || null); map.getContainer().classList.remove('is-over-building'); });
  map.on('popupclose', () => { state.pickedBuilding = null; detailLayer.pickedKey = null; detailLayer.setHover(null); });
  // Keyboard users can drop a pin at the map center.
  map.getContainer().addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && (state.dropMode || state.pins.length === 0) && e.target === map.getContainer()) {
      e.preventDefault();
      onMapClick({ latlng: map.getCenter(), containerPoint: map.latLngToContainerPoint(map.getCenter()) });
    }
  });
  map.on('zoomend', updateZoomHint);
  map.on('zoomend', updateZoomClass);
  map.on('zoomend', layoutAttractionMarkers);
  updateZoomClass();
  // web fonts can resize the pin labels after the first layout: lay the markers out again
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layoutAttractionMarkers()).catch(() => {});
}

function updateZoomClass() {
  const z = map.getZoom(), c = map.getContainer().classList;
  c.toggle('map--far', z < 10); c.toggle('map--mid', z >= 10 && z < 12.5); c.toggle('map--close', z >= DETAIL_ZOOM);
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

function addPin({ lat, lon, name, weight = 1, pattern = DEFAULT_PATTERN }, { silent = false } = {}) {
  if (state.pins.length >= MAX_PINS) {
    announce(`You can place up to ${MAX_PINS} pins.`);
    return null;
  }
  const id = state.nextId++;
  const idx = state.pins.length;
  const pin = { id, lat, lon, name: name || `Site ${id}`, weight, pattern: patternId(pattern) };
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

// A place chosen in the city search (or coordinates pasted there): fly there and drop a pin
// named after it. With pins already down it adds another, like a click on the map.
let citySearches = [];
function placeFromSearch({ name, lat, lon }) {
  if (state.running) return 'Wait for the city to finish growing, or cancel it first.';
  if (state.pins.length >= MAX_PINS) return `You can place up to ${MAX_PINS} pins. Remove one to add another city.`;
  const fromCard = els.emptyState.contains(document.activeElement);
  setDropMode(false);
  const pin = addPin({ lat, lon, name: name ? name.slice(0, 40) : undefined });
  if (!pin) return 'That pin could not be placed.';
  if (state.pins.length === 1) flyTo([lat, lon], 9);
  else fitTo(L.latLngBounds(state.pins.map((p) => [p.lat, p.lon])).pad(0.6), { maxZoom: 9 });
  // the card on the map goes away with the first pin: on a phone put the keyboard away, otherwise carry on in the panel's box
  if (window.innerWidth < 700) document.activeElement?.blur?.();
  else if (fromCard) citySearches[0].input.focus({ preventScroll: true });
  return true;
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
  for (const cs of citySearches) cs.setLimit(n >= MAX_PINS ? `All ${MAX_PINS} pins are placed. Remove one to add another city.` : '');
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
  // close up, a click picks one building; from further out, the block (one map cell)
  const hit = map.getZoom() >= PICK_ZOOM && e.containerPoint ? detailLayer.buildingAt(e.containerPoint) : null;
  if (hit) showBuilding(hit);
  else showCellInfo(e.latlng);
}

// ---------------------------------------------------------------- building card

const FT_PER_M = 3.28084;
function showBuilding(hit) {
  const v = hit.city, b = v.buildingInfo(hit.t, hit.o);
  const hhMode = state.lastRun && state.lastRun.scenario.mode === HH.id;
  const fa = state.lastRun ? state.lastRun.floorArea : floorArea();
  const pin = state.lastRun?.sourceNames?.[v.index]?.[v.result.owner[b.cell]];
  const per = hhMode ? `${nf0.format(HH.sqft * fa.allowance)} sq ft a household, lifts and stairs included` : `${nf0.format(fa.sqftPerPerson)} sq ft a person`;
  const rows = [
    ['Height', `${nf0.format(b.floors)} floors <small>${nf0.format(b.heightM)} m · ${nf0.format(b.heightM * FT_PER_M)} ft</small>`],
    ['Homes', `${nf0.format(b.households)} households <small>${nf0.format(b.people)} people</small>`],
    ['Floor area', `${nf0.format(b.floorAreaM2 / M2_PER_SQFT)} sq ft <small>${nf0.format(b.floors)} floors × ${nf0.format(TOWER.plateSqft)} sq ft; ${per}</small>`],
    ['Footprint', `${nf0.format(TOWER.plateSqft)} sq ft plate <small>${nf0.format(b.plateM2)} m², on about ${nf1.format((state.lastRun?.scenario.landSqft ?? CONFIG.tower.landSqft) / SQFT_PER_ACRE)} acres of ground</small>`],
    ['Ground floor', esc(b.groundFloor)],
    ['Built of', `${esc(b.material)}, ${esc(b.roof)}`],
  ];
  const ctx = [
    ['Neighborhood', esc(b.district || 'Unnamed')],
    ['Nearest large park', b.park ? `${esc(b.park.name)} <small>${fmtKm(b.park.distM)}</small>` : 'None named nearby'],
    ['To water', fmtKm(b.distWater)],
    ['Elevation', `${nf0.format(b.elev)} m`],
  ];
  const dl = (list) => list.map(([a, c]) => `<dt>${a}</dt><dd>${c}</dd>`).join('');
  const lookKey = `${Math.max(0, state.views.indexOf(v))}.${b.id}`;
  state.pickedBuilding = hit;
  detailLayer.setHover(hit);
  const html = `
    <div class="bcard" data-building="${esc(b.id)}">
      <p class="pop__eyebrow">One building</p>
      <p class="pop__title">${esc(b.type.label)}</p>
      <p class="pop__sub">${esc(b.type.blurb)}${pin ? ` Grown from ${esc(pin)}.` : ''}</p>
      <div class="bcard__look"><button class="btn btn--primary btn--block" type="button" data-look="${esc(lookKey)}" aria-label="${esc(label('look.openAria', { kind: b.type.label }))}">${esc(label('look.open'))}<span class="bcard__badge">${esc(label('look.preview'))}</span></button><p class="bcard__lookStatus" role="status" hidden></p></div>
      <dl class="pop__dl" data-part="building">${dl(rows)}</dl>
      <p class="pop__h">Around it</p>
      <dl class="pop__dl" data-part="context">${dl(ctx)}</dl>
      <p class="pop__block" data-part="block"><b>This block</b> (one ${nf0.format(b.block.cellM)} m map cell, all its buildings together): ${nf1.format(b.block.towers)} towers averaging ${nf0.format(b.block.floors)} floors, ${fmtBig(b.block.people)} people.</p>
      <p class="pop__note">The form is one of ${CONFIG.buildings.types.length} drawn by rule. <a href="${esc(CONFIG.buildings.plans)}">See plans of real buildings like it</a>.</p>
    </div>`;
  const p = L.popup({ className: 'cell-pop cell-pop--building', maxWidth: 300, minWidth: 260, autoPanPaddingTopLeft: panelPadding().tl, offset: [0, -Math.min(120, hit.pk.h[hit.q]) - 6] })
    .setLatLng(v.buildingLatLng(hit.t, hit.o)).setContent(html);
  p.openOn(map);
  state.pickedBuilding = hit; // (opening a popup closes the previous one, which clears the pick)
  detailLayer.pickedKey = hit.key;
  detailLayer.setHover(hit);
  announce(`${b.type.label}, ${nf0.format(b.floors)} floors, ${nf0.format(b.households)} households.`);
}

// ---------------------------------------------------------------- look inside one building

// The building's own numbers, exactly as its card shows them, for the explorer's header.
function lookCard(v, t, o) {
  const b = v.buildingInfo(t, o);
  const fa = state.lastRun ? state.lastRun.floorArea : floorArea();
  const pin = state.lastRun?.sourceNames?.[v.index]?.[v.result.owner[b.cell]];
  return {
    viewIndex: Math.max(0, state.views.indexOf(v)), id: b.id, kind: b.type.label, district: b.district || label('building.unnamed'), pin: pin || null,
    floors: b.floors, heightM: b.heightM, households: b.households, people: b.people, plateM2: b.plateM2,
    peoplePerHousehold: v.peoplePerHousehold, onePersonShare: US.onePersonHouseholds / US.households,
    sqftPerPerson: fa.sqftPerPerson, privateSqft: HH.privateSqft,
  };
}

let lookMod = null;
// Open the explorer for building `key` ("view.blockX.blockY.slot"). The plangen modules load here, on first use.
async function openLook(key, { initial = {}, button = null, fromLink = false } = {}) {
  const m = /^(\d+)\.(-?\d+\.-?\d+\.\d+)$/.exec(String(key || ''));
  const v = m && state.views[Number(m[1])];
  const at = v && v.buildingById(m[2]);
  if (!at) { state.look = null; writeHash(); return false; }
  const status = button?.parentElement?.querySelector('.bcard__lookStatus');
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  if (!lookMod) { try { lookMod = await import(LOOK_URL); } catch (err) { console.warn('[megacity] the building explorer did not load:', err); lookMod = null; } }
  if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
  if (!lookMod) { if (status) { status.textContent = label('look.notYetLoad'); status.hidden = false; } return false; }
  if (fromLink) map.setView(v.buildingLatLng(at.t, at.o), Math.max(map.getZoom(), 16), { animate: false });
  state.look = { key, level: initial.level ?? null, home: initial.home ?? null };
  writeHash();
  lookMod.openLook({
    rec: v.buildingRecord(at.t, at.o), card: lookCard(v, at.t, at.o), initial,
    onChange: ({ level, home }) => { if (!state.look) return; state.look.level = level; state.look.home = home; writeHash(); },
    onClose: () => { state.look = null; writeHash(); announce(label('look.back') + '.'); },
  });
  return true;
}
function closeLook() { if (lookMod && state.look) { const h = window.__look; if (h && h.el && h.el.isConnected) h.close(); } }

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
    if (info.kind === 5 && info.attraction) { openAttraction(v, info.attraction); return; }
    let kindLabel = { 1: 'A block of towers and gardens', 2: 'Park', 3: 'Waterfront promenade', 4: 'Bridge', 5: 'Recreation ground' }[info.kind] || 'City';
    if (info.kind === 2 && info.parkClass && PARK_CLASS_LABEL[info.parkClass]) kindLabel = PARK_CLASS_LABEL[info.parkClass];
    const pin = state.lastRun?.sourceNames?.[v.index]?.[info.owner];
    const rows = [];
    if (info.kind === 1) {
      rows.push(['Average height', `${nf0.format(info.floors)} floors`]);
      rows.push(['Towers in this block', nf1.format(info.towers)]);
      rows.push(['People in this block', fmtBig(info.people)]);
      if (info.greenFrac != null) rows.push(['Pocket parks', `${fmtPct(info.greenFrac)} of the block`]);
    }
    rows.push(['To water', info.water ? 'On the water' : fmtKm(info.distWater)]);
    rows.push(['Elevation', `${nf0.format(info.elev)} m`]);
    popup(latlng, `
      <p class="pop__title">${esc(info.district || kindLabel)}</p>
      <p class="pop__sub">${esc(kindLabel)}${pin ? ` · grown from ${esc(pin)}` : ''}</p>
      <dl class="pop__dl">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
      ${info.kind === 1 ? `<p class="pop__note">These are totals for one map cell (${nf0.format(Math.sqrt(info.cellKm2) * 1000)} m across), not one building. ${map.getZoom() >= PICK_ZOOM ? 'Click a building for its own card.' : 'Zoom in and click a building for its own card.'}</p>` : ''}`);
    return;
  }
}

function popup(latlng, html) {
  L.popup({ className: 'cell-pop', maxWidth: 260, autoPanPaddingTopLeft: panelPadding().tl })
    .setLatLng(latlng).setContent(html).openOn(map);
}

// ---------------------------------------------------------------- scenario controls

// Total floor area and what it works out to per person, for the current scenario.
function floorArea(sc = state.scenario) {
  if (sc.mode === HH.id) {
    // households x 6,500 sq ft of private + shared space, plus the allowance for lifts, stairs,
    // corridors and structure (est., from the reference homes audit)
    const households = sc.population * (US.households / US.population);
    const allowance = sc.circ ?? DEFAULTS.circ;
    const netSqftTotal = households * HH.sqft;
    const sqftTotal = netSqftTotal * allowance;
    return { households, allowance, netSqftTotal, sqftTotal, m2Total: sqftTotal * M2_PER_SQFT, sqftPerPerson: sqftTotal / sc.population };
  }
  const sqftTotal = sc.population * sc.sqft;
  return { households: null, allowance: 1, netSqftTotal: sqftTotal, sqftTotal, m2Total: sqftTotal * M2_PER_SQFT, sqftPerPerson: sc.sqft };
}

function readScenario() {
  const s = state.scenario;
  const chip = document.querySelector('input[name=sqft]:checked');
  s.mode = chip ? chip.value : DEFAULTS.mode;
  const def = SCENARIOS.find((x) => x.id === s.mode);
  if (def) s.sqft = def.sqft;
  else s.sqft = clampNum(Number(els.sqftCustom.value), 100, 20000, 2500);
  s.population = clampNum(Number(String(els.population.value).replace(/[^0-9.]/g, '')), 1000, 10e9, DEFAULTS.population);
  s.floors = Number(els.floors.value);
  s.park = Number(els.park.value);
  s.water = Number(els.water.value);
  s.view = Number(els.view.value);
  const mixChip = document.querySelector('input[name=mix]:checked');
  s.mix = mixChip ? mixChip.value : DEFAULTS.mix;
  if (s.mix !== 'custom') s.mixW = mixWeights(s.mix);
  s.seed = Math.round(clampNum(Number(els.seed.value), 1, CONFIG.growth.seedMax, DEFAULTS.seed));
  s.density = els.density.value || DEFAULTS.density;
  s.skyline = els.skyline.value || DEFAULTS.skyline;
  s.landSqft = clampNum(Number(els.landPer.value), CONFIG.tower.landSqftMin, CONFIG.tower.landSqftMax, DEFAULTS.landSqft);
  s.circ = clampNum(Number(els.circ.value) / 100, 1, 1.5, DEFAULTS.circ);
}
// The engine's view of the park mix: the linear share and the five size-class weights.
function mixParams(sc = state.scenario) {
  const wts = sc.mixW || DEFAULTS.mixW;
  const tot = MIX_KEYS.reduce((a, k) => a + Math.max(0, wts[k] || 0), 0) || 1;
  const linear = Math.min(0.5, Math.max(0, wts.linear || 0) / tot);
  const cls = {};
  for (const k of PARK_SIZE_CLASSES) cls[k] = Math.max(0, wts[k] || 0);
  return { linearParkShare: linear, parkClassShares: normalizeClassShares(cls) };
}
// Shares of all park land in percent, after rebalancing (what the engine is asked for).
function mixPercents(sc = state.scenario) {
  const m = mixParams(sc), out = { linear: m.linearParkShare * 100 };
  for (const k of PARK_SIZE_CLASSES) out[k] = (1 - m.linearParkShare) * m.parkClassShares[k] * 100;
  return out;
}
function clampNum(v, lo, hi, fb) { return isFinite(v) && v > 0 ? Math.min(hi, Math.max(lo, v)) : fb; }

function renderChips() {
  const chips = [...SCENARIOS].sort((a, b) => (b.id === DEFAULTS.mode) - (a.id === DEFAULTS.mode)).map((x) => (x.per === 'household'
    ? `<label class="chip chip--wide" data-chip="${x.id}"><input type="radio" name="sqft" value="${x.id}"><span><span class="chip__v">${nf0.format(x.sqft)} sq ft per household</span><span class="chip__u">${nf0.format(x.privateSqft)} private + ${nf0.format(x.sharedSqft)} shared</span></span></label>`
    : `<label class="chip" data-chip="${x.id}"><input type="radio" name="sqft" value="${x.id}"><span><span class="chip__v">${nf0.format(x.sqft)} sq ft</span><span class="chip__u">gross floor area per person</span></span></label>`));
  chips.push('<label class="chip chip--wide" data-chip="custom"><input type="radio" name="sqft" value="custom"><span><span class="chip__v">Custom</span><span class="chip__u">gross floor area per person</span></span></label>');
  els.chips.innerHTML = chips.join('');
  els.floors.min = CONFIG.tower.avgFloorsMin; els.floors.max = CONFIG.tower.avgFloorsMax;
  els.park.min = CONFIG.parks.shareMinPct; els.park.max = CONFIG.parks.shareMaxPct;
  els.sqftCustom.value = 2500;
  // park mix: named mixes, plus "Custom" once the Advanced sliders are touched
  els.mixChips.innerHTML = [...CONFIG.parks.mixes.map((m) => `<label class="chip"><input type="radio" name="mix" value="${m.id}"><span><span class="chip__v">${esc(m.label)}</span></span></label>`),
    '<label class="chip chip--wide" data-chip="mix-custom" hidden><input type="radio" name="mix" value="custom"><span><span class="chip__v">Your own mix</span><span class="chip__u">set under Advanced</span></span></label>'].join('');
  els.mixSliders.innerHTML = MIX_KEYS.map((k) => `<div class="mix-row"><label for="mix_${k}">${MIX_LABEL[k]}</label><input id="mix_${k}" data-mix="${k}" type="range" min="0" max="60" step="1"><output id="mix_${k}_out" for="mix_${k}"></output></div>`).join('');
  els.density.innerHTML = CONFIG.attractions.densities.map((d) => `<option value="${d.id}">${esc(d.label)}${d.k === 1 ? ' (catalog counts)' : d.k === 0 ? '' : ` (${d.k} times the catalog)`}</option>`).join('');
  els.skyline.innerHTML = CONFIG.growth.skylines.map((k) => `<option value="${k.id}">${esc(k.label)}: ${esc(k.note.toLowerCase())}</option>`).join('');
  els.landPer.min = CONFIG.tower.landSqftMin; els.landPer.max = CONFIG.tower.landSqftMax; els.landPer.step = CONFIG.tower.landSqftStep;
  els.seed.max = CONFIG.growth.seedMax;
}

function writeScenarioToControls() {
  const s = state.scenario;
  const chip = document.querySelector(`input[name=sqft][value="${s.mode}"]`) || document.querySelector('input[name=sqft][value=custom]');
  chip.checked = true;
  if (chip.value === 'custom') els.sqftCustom.value = s.sqft;
  els.sqftCustomWrap.hidden = chip.value !== 'custom';
  els.population.value = nf0.format(s.population);
  els.floors.value = s.floors; els.park.value = s.park; els.water.value = s.water; els.view.value = s.view;
  const customMix = s.mix === 'custom';
  const mixChip = document.querySelector(`input[name=mix][value="${customMix ? 'custom' : parkMix(s.mix).id}"]`);
  if (mixChip) mixChip.checked = true;
  document.querySelector('[data-chip=mix-custom]').hidden = !customMix;
  for (const k of MIX_KEYS) $(`mix_${k}`).value = Math.round(s.mixW[k] ?? 0);
  els.seed.value = s.seed; els.skyline.value = s.skyline; els.density.value = s.density; els.landPer.value = s.landSqft; els.circ.value = Math.round(s.circ * 100);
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
  const def = SCENARIOS.find((x) => x.id === s.mode);
  if (s.mode === HH.id) {
    const fa = floorArea();
    const scaled = Math.abs(s.population - US.population) > 1;
    els.scenarioNote.innerHTML = `<span data-note="households"><strong>${nf1.format(US.households / 1e6)} million households</strong> in the United States in ${US.householdsYear}
      (<a href="${esc(US.householdsSource.url)}" target="_blank" rel="noopener">US Census Bureau, Table HH-1</a>), ${nf2.format(US.population / US.households)} people each${scaled ? `; ${fmtBig(fa.households)} for your population` : ''}.</span>
      Each gets ${nf0.format(HH.privateSqft)} sq ft of private home and ${nf0.format(HH.sharedSqft)} sq ft of shared space, <a href="${esc(HH.link)}">as in the reference homes</a>.
      <span data-note="allowance">The towers also include ${nf0.format((fa.allowance - 1) * 100)}% for lifts, stairs, corridors and structure (est.), so the gross floor area is about ${nf0.format((HH.sqft * fa.allowance) / 10) * 10} sq ft per household, ${nf0.format(fa.sqftPerPerson / 10) * 10} per person.</span>`;
  } else els.scenarioNote.textContent = `${def ? def.note : 'Your own figure.'} Gross floor area: it includes lifts, stairs, corridors and structure.`;
  els.floorsNote.textContent = `Taller towers, less land: every doubling of height halves the tower land.`;
  els.parkNote.textContent = s.park === PARK_DEFAULT
    ? `The reference share, enough for one forest park in every large district.`
    : `The reference share is ${PARK_DEFAULT}%.`;
  const mp = mixPercents();
  for (const k of MIX_KEYS) { const o = $(`mix_${k}_out`); if (o) o.textContent = `${nf0.format(mp[k])}%`; }
  els.mixHelp.textContent = s.mix === 'custom' ? 'Your own split of the park land between sizes.' : parkMix(s.mix).note;
  els.landPerOut.textContent = `${nf0.format(s.landSqft)} sq ft`;
  els.landPerNote.textContent = `Ground for each tower, with the gardens and lanes around it: ${nf1.format(s.landSqft / SQFT_PER_ACRE)} acres. The reference is ${nf0.format(CONFIG.tower.landSqft)} sq ft.`;
  els.circOut.textContent = `${nf0.format((s.circ - 1) * 100)}%`;
  els.circNote.textContent = `Added to the per-household budget only. ${nf0.format((CONFIG.people.circulationAllowance - 1) * 100)}% is the estimate from the reference homes (net to gross about ${nf2.format(1 / CONFIG.people.circulationAllowance)}).`;
}
function pullWord(v) { return v < 0.25 ? 'Ignore' : v < 0.75 ? 'Gentle' : v < 1.3 ? 'Strong' : 'Fierce'; }

function demandFor(sc, population = sc.population) {
  const fa = floorArea({ ...sc, population });
  const dens = attractionDensity(sc.density);
  const args = {
    population, sqftPerPerson: fa.sqftPerPerson, floorM2Total: fa.m2Total, avgFloors: sc.floors,
    platefM2: PLATE_M2, landPerTowerM2: (sc.landSqft ?? DEFAULTS.landSqft) * M2_PER_SQFT, parkFraction: sc.park / 100,
    attractions: dens > 0, attractionDensity: dens,
  };
  const d = getPattern(DEFAULT_PATTERN).estimate(args);
  d.args = args;
  // an engine that predates floorM2Total still gets the right total through sqftPerPerson
  if (!(Math.abs(d.totalFloorM2 - fa.m2Total) < fa.m2Total * 1e-6)) d.totalFloorM2 = fa.m2Total;
  return d;
}
function demand() { return demandFor(state.scenario); }

function updateEstimate() {
  const d = demand();
  const fa = floorArea();
  const km2 = d.totalLandKm2;
  const who = fa.households ? `${fmtBig(fa.households)} households` : `${fmtBig(state.scenario.population)} people`;
  els.estimate.innerHTML = `${who} need about <strong>${fmtShort(d.towers)} towers</strong>
    on <strong>${nf0.format(km2)} km²</strong> (${nf0.format(km2 / KM2_PER_SQMI)} sq mi) of city.`;
  const live = document.getElementById('aboutLive');
  if (live) live.textContent = `With your current settings: ${nf1.format(fa.sqftTotal / 1e9)} billion sq ft of gross floor area, ${fmtBig(d.towers)} towers averaging ${state.scenario.floors} floors, ${nf0.format(d.towerLandKm2)} km² of tower land and ${nf0.format(km2)} km² of city in all.`;
}

function bindScenario() {
  document.querySelectorAll('input[name=sqft]').forEach((r) => r.addEventListener('change', () => {
    els.sqftCustomWrap.hidden = r.value !== 'custom' || !r.checked;
    if (r.value === 'custom' && r.checked) els.sqftCustom.focus();
    onScenarioChange();
  }));
  for (const el of [els.sqftCustom, els.population, els.floors, els.water, els.view]) {
    el.addEventListener('input', () => { readScenario(); updateOutputs(); updateEstimate(); });
    el.addEventListener('change', onScenarioChange);
  }
  // Live controls: the city regrows as soon as one of these settles.
  const live = () => { onScenarioChange(); regrowSoon(); };
  for (const el of [els.park, els.landPer, els.circ]) {
    el.addEventListener('input', () => { readScenario(); updateOutputs(); updateEstimate(); });
    el.addEventListener('change', live);
  }
  els.density.addEventListener('change', live);
  els.skyline.addEventListener('change', live);
  els.seed.addEventListener('change', () => { els.seed.value = Math.round(clampNum(Number(els.seed.value), 1, CONFIG.growth.seedMax, DEFAULTS.seed)); live(); });
  els.reroll.addEventListener('click', () => {
    let next = state.scenario.seed;
    while (next === state.scenario.seed) next = 1 + Math.floor(Math.random() * CONFIG.growth.seedMax);
    els.seed.value = next;
    live();
    announce(`Seed ${next}.`);
  });
  document.querySelectorAll('input[name=mix]').forEach((r) => r.addEventListener('change', () => {
    if (!r.checked) return;
    if (r.value !== 'custom') { state.scenario.mix = r.value; state.scenario.mixW = mixWeights(r.value); document.querySelector('[data-chip=mix-custom]').hidden = true; for (const k of MIX_KEYS) $(`mix_${k}`).value = Math.round(state.scenario.mixW[k]); }
    live();
  }));
  els.mixSliders.querySelectorAll('input[type=range]').forEach((r) => {
    const take = () => {
      const wts = {};
      for (const k of MIX_KEYS) wts[k] = Number($(`mix_${k}`).value);
      if (!MIX_KEYS.some((k) => wts[k] > 0)) { wts.neighborhood = 1; }
      state.scenario.mix = 'custom'; state.scenario.mixW = wts;
      const chip = document.querySelector('[data-chip=mix-custom]');
      chip.hidden = false; chip.querySelector('input').checked = true;
    };
    r.addEventListener('input', () => { take(); updateOutputs(); });
    r.addEventListener('change', () => { take(); live(); });
  });
  els.population.addEventListener('blur', () => { els.population.value = nf0.format(state.scenario.population); });
  els.resetPop.addEventListener('click', () => { els.population.value = nf0.format(DEFAULTS.population); onScenarioChange(); });
}
function onScenarioChange() { readScenario(); updateOutputs(); updateEstimate(); markStale(); writeHash(); }

// Regrow in place (no refit of the map) after a live control changes. A run in progress is
// cancelled and restarted with the new settings.
function regrowSoon() {
  if (!state.pins.length || (!state.views.length && !state.running)) return;
  if (state.running) { state.regrowQueued = true; cancel(); return; }
  generate({ keepView: true });
}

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
      // pins of different settlement patterns never share a grid
      if ((pins[i].pattern || DEFAULT_PATTERN) !== (pins[j].pattern || DEFAULT_PATTERN)) continue;
      const d = haversineKm(pins[i].lon, pins[i].lat, pins[j].lon, pins[j].lat);
      if (d < CONFIG.growth.mergeRadii * Math.max(r[i], r[j])) parent[find(i)] = find(j);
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
  { id: 'render', label: 'Drawing the city' },
];
const WORKER_PHASE_LABELS = {
  desirability: 'Scoring the land', grow: 'Claiming land', parks: 'Laying out parks', attractions: 'Setting aside recreation', heights: 'Raising towers',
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

async function generate({ keepView = false } = {}) {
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
  closeAttraction();

  const s = state.scenario;
  const d = demand();
  const sh = shares();
  const pins = state.pins.map((p, i) => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, share: sh[i], color: pinColor(i), pattern: patternId(p.pattern) }));
  const clusters = clusterPins(pins, sh, d.totalLandKm2).map((idxs) => idxs.map((i) => pins[i]));
  const fa = floorArea();
  const ui = { ...mixParams(s), seed: s.seed, water: s.water, view: s.view, skyline: s.skyline };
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
      // each cluster is grown by its settlement pattern: estimate land -> generate -> stats -> layers
      const pattern = getPattern(cl[0].pattern);
      const clDemand = demandFor(s, s.population * clShare);
      const clParams = pattern.params(clDemand.args, ui);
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
        let lastAcc = 0;
        await refreshWorkerModules(SRC_BASE); // a new build: the worker's modules come fresh from the network
        result = await runWorker(grid, sources, clParams, token, (phase, pct) => {
          const f = (Number(pct) || 0) / 100; // worker reports 0..100
          const order = ['desirability', 'grow', 'parks', 'attractions', 'heights', 'roads', 'districts', 'done'];
          const weights = [0.08, 0.56, 0.06, 0.04, 0.06, 0.12, 0.06, 0.02];
          const pi = order.indexOf(phase);
          if (pi >= 0) {
            let acc = 0; for (let q = 0; q < pi; q++) acc += weights[q];
            lastAcc = Math.max(lastAcc, acc + weights[pi] * Math.min(1, f));
          }
          progress.set('grow', lastAcc, `${WORKER_PHASE_LABELS[phase] || 'Working'}${phase === 'grow' ? ` ${Math.round(f * 100)}%` : ''}`);
        });
        if (token.cancelled) throw new Cancelled();
        const unmet = result.stats.perSource.reduce((a, ps) => a + (ps.unmetM2 || 0), 0);
        const demandSum = sources.reduce((a, ps) => a + ps.demandM2, 0);
        if (result.hitEdge && unmet > demandSum * 0.005 && attempt < MAX_RETRIES) {
          attempt++;
          radiusKm *= CONFIG.growth.retryGrow;
          continue;
        }
        break;
      }
      tileWarnings += clFailed;
      progress.set('render', 0.3, '');
      await nextFrame();
      {
        // synthetic mode: the whole relief; on the relief base map: only the engine's water
        const to = await new TerrainOverlay(map, grid, state.theme, { waterOnly: !SYNTHETIC }).add();
        built.push({ terrain: to });
      }
      const view = await pattern.createView(map, { grid, result, sqftPerPerson: fa.sqftPerPerson, platefM2: PLATE_M2, peoplePerHousehold: US.population / US.households, index: k, theme: state.theme, synthetic: true }).add();
      view.pattern = pattern.id;
      view.setOpacity(Number(els.opacity.value) / 100);
      built.push({ view, cluster: cl, result, pattern: pattern.id });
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
      patterns: runs.map((b) => b.pattern),
      sourceNames: runs.map((b) => b.result.stats.perSource.map((ps) => ps.name)),
      scenario: { ...s }, floorArea: fa, elapsed: (performance.now() - t0) / 1000, tileWarnings,
    };
    state.stale = false;
    // a theme switch during the run may have missed the new views
    for (const v of state.views) v.setTheme(state.theme);
    for (const t of state.terrainOverlays) t.setTheme(state.theme);
    buildAttractionMarkers();
    renderStats();
    renderLegend();
    progress.done();
    revealInPanel(els.stats);
    document.body.dataset.status = 'done';
    const all = L.latLngBounds([]);
    for (const v of state.views) all.extend(cityBounds(v));
    if (all.isValid() && !keepView) fitTo(all, { maxZoom: 11 });
    layoutAttractionMarkers();
    announce(keepView ? 'The city has regrown.' : 'The city is ready. Zoom in to see the towers and gardens.');
    if (state.pendingLook) { const pl = state.pendingLook; state.pendingLook = null; openLook(pl.key, { initial: pl, fromLink: true }); }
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
    if (state.regrowQueued) { state.regrowQueued = false; setTimeout(() => generate({ keepView: true }), 0); }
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
  clearAttractionMarkers();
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
  const totals = run.results.map((r) => r.stats.total || {});
  const tsum = (key) => totals.reduce((a, t) => a + (Number(t[key]) || 0), 0);
  const has = (key) => totals.some((t) => t[key] != null);
  const landKm2 = tsum('landKm2');
  const parkKm2 = tsum('parkKm2');
  const towers = sum('towers');
  const people = sum('people');
  const builtM2 = sum('builtM2');
  const unmetM2 = sum('unmetM2');
  const waterfrontKm = tsum('waterfrontKm');
  const maxFloors = Math.max(...totals.map((t) => t.maxFloors || 0));
  const meanFloors = towers > 0 ? builtM2 / (towers * PLATE_M2) : 0;
  const sqmi = landKm2 / KM2_PER_SQMI;
  const compare = compareToState(sqmi);
  const cmpOf = (km2) => compareArea(km2 / KM2_PER_SQMI)?.text || '';
  const fa = run.floorArea;
  const merged = run.clusters.some((c) => c.length > 1);
  const nCities = run.clusters.length;
  const housedPct = s.population ? Math.min(100, (people / s.population) * 100) : 0;
  const nAttr = run.results.reduce((a, r) => a + (Array.isArray(r.attractions) ? r.attractions.length : 0), 0);

  els.statsHeadline.textContent = compare + '.';
  els.statsSub.textContent = nCities > 1
    ? `${nCities} separate cities${merged ? ', some grown together from several pins' : ''}, ${nf0.format(landKm2)} km² in all.`
    : merged ? `One city grown from ${run.clusters[0].length} pins that ran into each other.` : `One city, grown from a single pin.`;
  const faText = fa.sqftTotal >= 1e12 ? `${nf2.format(fa.sqftTotal / 1e12)} trillion sq ft` : `${nf0.format(fa.sqftTotal / 1e9)} billion sq ft`;
  const tiles = [
    ['people', 'People housed', fmtBig(people), housedPct < 99.5 ? `${nf1.format(housedPct)}% of the target` : 'Everyone'],
    ['floorarea', 'Gross floor area', faText, s.mode === HH.id
      ? `${fmtBig(fa.households)} households × ${nf0.format(HH.sqft)} sq ft; includes ${nf0.format((fa.allowance - 1) * 100)}% for elevators, stairs and structure, est.`
      : `${nf0.format(s.sqft)} sq ft per person, lifts and stairs included`],
    ['towers', 'Towers', fmtShort(towers), `${nf0.format(TOWER.plateSqft)} sq ft plates`],
    ['land', 'City land', `${nf0.format(landKm2)} km²`, `${nf0.format(sqmi)} sq mi`],
    ['floors', 'Height', `${nf0.format(meanFloors)} floors <small>avg.</small>`, `${nf0.format(maxFloors)} floors tallest`],
    ['parks', 'Parks', `${nf0.format(landKm2 ? (parkKm2 / landKm2) * 100 : 0)}% <small>of land</small>`, `${nf0.format(parkKm2)} km² of green`],
  ];
  // people-weighted across cities. The reference indicator is a walking distance, so the walking
  // estimate is the headline and the straight-line one is labelled as such.
  const wavg = (key) => {
    let acc = 0, wsum = 0;
    totals.forEach((t) => { if (t[key] != null) { const wgt = t.people || 1; acc += t[key] * wgt; wsum += wgt; } });
    return wsum ? acc / wsum : null;
  };
  const walk = wavg('greenAccess200mWalk'), straight = wavg('greenAccess200m');
  const target = `Target ${nf0.format(CONFIG.parks.accessTarget * 100)}% (walking)`;
  if (walk != null) tiles.push(['access', 'Homes within a 200 m walk of a park', `${nf0.format(walk * 100)}% <small>est.</small>`, `${target}${straight != null ? `. Straight-line: ${nf0.format(straight * 100)}% est.` : ''}`]);
  else if (straight != null) tiles.push(['access', 'Homes within 200 m of a park, straight-line', `${nf0.format(straight * 100)}% <small>est.</small>`, `Not like for like with the walking target, ${nf0.format(CONFIG.parks.accessTarget * 100)}%`]);
  if (has('streetTreesEst')) tiles.push(['trees', 'Street trees', `${fmtShort(tsum('streetTreesEst'))} <small>est.</small>`, `${nf0.format(CONFIG.parks.streetTreesPerKm2)} per km² of urban land`]);
  if (has('attractionKm2') || nAttr) tiles.push(['recreation', 'Grand recreation', `${nf0.format(tsum('attractionKm2'))} km²`, `${nf0.format(nAttr)} places, beyond the parks`]);
  tiles.push(['waterfront', 'Waterfront', `${nf0.format(waterfrontKm)} km`, 'of promenade']);
  els.statsGrid.innerHTML = tiles.map(([id, k, v, sub], i) => `<div class="stat${tiles.length % 2 && i === tiles.length - 1 ? ' stat--wide' : ''}" data-stat="${id}"><dt>${k}</dt><dd><span class="stat__v">${v}</span><span class="stat__sub">${sub}</span></dd></div>`).join('');

  renderTradeoff(run);
  renderParks(run, landKm2);

  els.statsPins.innerHTML = per.map((p) => `
    <li style="--pin:${p.color}">
      <button type="button" class="pin-stat" data-cluster="${p.cluster}" data-src="${p.src}" aria-label="Fly to downtown ${esc(p.pinName)}">
        <span class="pin-stat__dot" aria-hidden="true"></span>
        <span class="pin-stat__name">${esc(p.pinName)}</span>
        <span class="pin-stat__nums">${fmtBig(p.people)} people · ${nf0.format(p.landKm2)} km² · ${Math.round(p.share * 100)}%</span>
        <span class="pin-stat__cmp" data-cmp="${p.id}">${esc(capitalize(cmpOf(p.landKm2)))}</span>
        <span class="pin-stat__bar" aria-hidden="true"><span style="transform:scaleX(${Math.max(0.02, p.share).toFixed(3)})"></span></span>
      </button>
    </li>`).join('');
  els.statsPins.querySelectorAll('.pin-stat').forEach((b) => b.addEventListener('click', () => {
    const v = state.views[Number(b.dataset.cluster)];
    const dt = v && downtownOf(v, Number(b.dataset.src));
    if (dt) flyTo(dt, 15);
  }));
  if (unmetM2 > builtM2 * 0.005) {
    const unmetPeople = unmetM2 / (run.floorArea.sqftPerPerson * M2_PER_SQFT);
    els.statsWarn.textContent = `${fmtBig(unmetPeople)} people did not fit. The terrain ran out (steep slopes, high ground or open water) even after widening the map twice. Try another spot, lower the floor area or raise the tower height.`;
    els.statsWarn.hidden = false;
  } else els.statsWarn.hidden = true;
  if (run.tileWarnings) {
    els.statsWarn.textContent = (els.statsWarn.hidden ? '' : els.statsWarn.textContent + ' ') +
      `${run.tileWarnings} elevation tiles failed to load. The city treats those areas as off limits.`;
    els.statsWarn.hidden = false;
  }
  const basis = s.mode === HH.id
    ? `${fmtBig(run.floorArea.households)} households at ${nf0.format(HH.sqft)} sq ft each, plus ${nf0.format((fa.allowance - 1) * 100)}% for elevators, stairs and structure (est.)`
    : `${fmtBig(s.population)} people at ${nf0.format(s.sqft)} sq ft of gross floor area each`;
  const patt = [...new Set(run.patterns || [])].map((id) => getPattern(id).label.toLowerCase()).join(', ');
  els.statsMeta.textContent = `${basis}, ${s.floors}-floor average towers. Pattern: ${patt || 'garden city'}. Seed ${s.seed}. Grown in ${nf1.format(run.elapsed)} s.`;
  els.stats.hidden = false;
  els.displaySec.hidden = false;
  els.sheetSummary.textContent = `${fmtBig(people)} people on ${nf0.format(sqmi)} sq mi. ${compare}.`;
  els.sheetSummary.hidden = false;
  // Label each pin with what grew there.
  for (const pin of state.pins) {
    const ps = per.find((p) => p.id === pin.id);
    pin.marker.unbindTooltip();
    if (!ps) continue;
    pin.marker.bindTooltip(`${esc(pin.name)}<span>${fmtBig(ps.people)} people</span><span class="pin-tip__cmp">${esc(cmpOf(ps.landKm2))}</span>`, {
      permanent: true, direction: 'right', offset: [16, -26], className: 'pin-tip', opacity: 1,
    });
  }
  layoutAttractionMarkers();
}

// Land against height: the same floor area at other average heights, from the engine's own estimate.
function renderTradeoff(run) {
  const s = run.scenario;
  const levels = [...new Set([...TRADEOFF_FLOORS, s.floors])].sort((a, b) => a - b);
  const rows = levels.map((f) => ({ f, km2: demandFor({ ...s, floors: f }).totalLandKm2 }));
  const max = Math.max(...rows.map((r) => r.km2));
  const cur = rows.find((r) => r.f === s.floors);
  const other = rows.find((r) => r.f === (s.floors >= 60 ? 30 : s.floors * 2)) || rows[rows.length - 1];
  els.tradeoffBars.innerHTML = rows.map((r) => `<li data-current="${r.f === s.floors}"><span>${r.f} floors</span><span class="tb" aria-hidden="true"><span style="transform:scaleX(${(r.km2 / max).toFixed(3)})"></span></span><span class="tv">${nf0.format(r.km2)} km²</span></li>`).join('');
  const ratio = cur.km2 / other.km2;
  els.tradeoffNote.textContent = `City land needed for the same floor area. At ${s.floors} floors it takes ${ratio >= 1 ? `${nf1.format(ratio)} times the land of` : `${nf0.format(ratio * 100)}% of the land of`} a ${other.f}-floor city.`;
  els.tradeoff.hidden = false;
}

function renderParks(run, landKm2) {
  const order = ['pocket', 'neighborhood', 'district', 'urban', 'metropolitan', 'greenway', 'promenade'];
  const agg = new Map();
  for (const r of run.results) {
    for (const c of r.stats.total?.parksByClass || []) {
      const e = agg.get(c.id) || { id: c.id, count: 0, areaKm2: 0 };
      e.count += Number(c.count) || 0; e.areaKm2 += Number(c.areaKm2) || 0;
      agg.set(c.id, e);
    }
  }
  if (!agg.size) { els.greenBlock.hidden = true; return; }
  const sw = THEMES[state.theme].park;
  const swIdx = { pocket: 2, neighborhood: 2, district: 3, urban: 4, metropolitan: 5, greenway: 6, promenade: 7 };
  const rows = [...agg.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  els.parksTable.querySelector('tbody').innerHTML = rows.map((c) => {
    const col = sw[swIdx[c.id]] || sw[0];
    const area = c.areaKm2 >= 10 ? nf0.format(c.areaKm2) : nf1.format(c.areaKm2);
    return `<tr data-class="${esc(c.id)}"><td><span class="sw" style="background:rgb(${col.map(Math.round).join(',')})" aria-hidden="true"></span>${esc(PARK_CLASS_LABEL[c.id] || c.id)}</td>
      <td class="num">${c.count ? fmtShort(c.count) : '–'}</td><td class="num">${area} km²</td></tr>`;
  }).join('');
  const sc = run.scenario;
  const mixName = sc.mix === 'custom' ? 'your own mix' : parkMix(sc.mix).label.toLowerCase();
  els.mixNote.innerHTML = `<strong>${sc.mix === 'reference' ? 'Reference mix.' : `Park mix: ${esc(mixName)}.`}</strong> No single central park: you asked for ${nf0.format(sc.park)}% of the land as parks, split between sizes by the park mix.
    The reference mix is measured from a real city where parks cover about ${fmtPct(CONFIG.parks.share)} of the urban land, a pocket garden or neighborhood park turns up every ${nf0.format(CONFIG.parks.anyParkSpacingKm * 1000)} m or so (est.),
    and ${fmtPct(CONFIG.parks.accessTarget)} of residents live within a 200 m walk of green space. Change the share or the mix under The scenario and the city regrows.
    <a href="docs/research/madrid-parks.md">Read the research</a>.`;
  els.greenBlock.hidden = false;
}

// ---------------------------------------------------------------- attractions

function allAttractions() {
  const out = [];
  for (const v of state.views) for (const a of v.attractions || []) out.push({ view: v, a });
  return out;
}

function clearAttractionMarkers() {
  for (const m of state.attrMarkers) map.removeLayer(m.marker);
  state.attrMarkers = [];
}

function buildAttractionMarkers() {
  clearAttractionMarkers();
  const tier = markerTier();
  for (const { view, a } of allAttractions()) {
    const A = ATTR.get(a.type);
    const label = `${a.name}: ${A ? A.name : 'recreation'}`;
    const marker = L.marker(view.attractionLatLng(a), {
      icon: attractionIcon(a.type, { tier }), pane: 'attractionPane', keyboard: true, title: '', alt: label, riseOnHover: true, autoPanOnFocus: false,
    });
    marker.bindTooltip(`<b>${esc(a.name)}</b><span>${esc(A ? A.name : '')}${a.areaHa ? ` · ${fmtHa(a.areaHa)}` : ''}</span>`, {
      direction: 'top', offset: [0, -16], className: 'attr-tip', opacity: 1,
    });
    marker.on('click', (e) => { L.DomEvent.stopPropagation(e); openAttraction(view, a); });
    marker.on('keypress', (e) => { if (e.originalEvent && (e.originalEvent.key === 'Enter' || e.originalEvent.key === ' ')) openAttraction(view, a); });
    marker.on('add', () => { const el = marker.getElement(); if (el) { el.setAttribute('role', 'button'); el.setAttribute('aria-label', label); el.dataset.attr = String(a.idx); el.dataset.type = a.type; } });
    state.attrMarkers.push({ marker, view, a, tier, culled: false, pri: (A ? A.footprintHa : a.areaHa || 0) });
  }
  // biggest grounds first: they keep their marker when two would collide
  state.attrMarkers.sort((p, q) => q.pri - p.pri || p.a.idx - q.a.idx);
  layoutAttractionMarkers();
}

// far: the whole city on screen; mid: districts; near: streets
function markerTier(z = map.getZoom()) { return z < 10 ? 'far' : z < 12.5 ? 'mid' : 'near'; }
const MARKER_R = { far: 8, mid: 12, near: 16 }; // marker radius in px (see .attr-marker in style.css)

// Which markers show at this zoom. From far away only the largest kinds of ground are marked;
// from mid zoom all of them. Markers never sit on top of each other or on a pin and its label:
// the larger ground wins, the other waits for the next zoom level.
function layoutAttractionMarkers() {
  if (!map) return;
  const tier = markerTier(), R = MARKER_R[tier], gap = tier === 'far' ? 5 : 3;
  const box = map.getContainer().getBoundingClientRect();
  const keepOut = [];
  for (const el of map.getContainer().querySelectorAll('.pin-tip, .pin-icon')) {
    const r = el.getBoundingClientRect();
    if (r.width) keepOut.push([r.left - box.left - 3, r.top - box.top - 3, r.right - box.left + 3, r.bottom - box.top + 3]);
  }
  const farMinHa = CONFIG.render.markerFarMinHa;
  const few = state.attrMarkers.length <= CONFIG.render.markerFarMax;
  const placed = [];
  let changed = false;
  for (const m of state.attrMarkers) {
    // the open card's marker, and a marker that holds keyboard focus, always stay
    const active = (state.openAttr && state.openAttr.a === m.a) || (document.activeElement && document.activeElement === m.marker.getElement());
    let show = !state.hiddenTypes.has(m.a.type);
    if (show && !active) {
      if (tier === 'far' && !few && m.pri < farMinHa) show = false;
      const pt = map.latLngToContainerPoint(m.marker.getLatLng());
      if (show) for (const k of keepOut) { if (pt.x + R > k[0] && pt.x - R < k[2] && pt.y + R > k[1] && pt.y - R < k[3]) { show = false; break; } }
      if (show) for (const q of placed) { const dx = q.x - pt.x, dy = q.y - pt.y, d = 2 * R + gap; if (dx * dx + dy * dy < d * d) { show = false; break; } }
      if (show) placed.push(pt);
    }
    if (m.culled !== !show || m.a._shown !== show) changed = true;
    m.culled = !show; m.a._shown = show;
    const lit = !!(state.openAttr && state.openAttr.a === m.a);
    if (m.tier !== tier || m.active !== lit) { m.tier = tier; m.active = lit; m.marker.setIcon(attractionIcon(m.a.type, { tier, active: lit })); }
    if (!show && map.hasLayer(m.marker)) map.removeLayer(m.marker);
    else if (show && !map.hasLayer(m.marker)) m.marker.addTo(map);
  }
  if (changed) detailLayer?.redraw(); // the canvas labels follow the markers
}

function applyAttractionFilter() {
  layoutAttractionMarkers();
  detailLayer.setHiddenTypes(state.hiddenTypes);
  if (state.openAttr && state.hiddenTypes.has(state.openAttr.a.type)) closeAttraction();
  els.legendList.querySelectorAll('.legend__btn').forEach((b) => b.setAttribute('aria-pressed', String(!state.hiddenTypes.has(b.dataset.type))));
  const shown = [...new Set(state.attrMarkers.map((m) => m.a.type))].filter((t) => !state.hiddenTypes.has(t)).length;
  els.legendAll.textContent = shown ? 'Hide all' : 'Show all';
}

function renderLegend() {
  const counts = new Map();
  let areaHa = 0;
  for (const { a } of allAttractions()) { counts.set(a.type, (counts.get(a.type) || 0) + 1); areaHa += a.areaHa || 0; }
  if (!counts.size) { els.legendSec.hidden = true; return; }
  const total = [...counts.values()].reduce((x, y) => x + y, 0);
  els.legendNote.textContent = `${nf0.format(total)} places on ${fmtHa(areaHa)} (${fmtAcres(areaHa)}) that hardly any city can afford today. Select a kind to show or hide it on the map.`;
  els.legendList.innerHTML = ATTRACTIONS.filter((A) => counts.has(A.id)).map((A) => `
    <li><button type="button" class="legend__btn" data-type="${A.id}" aria-pressed="${!state.hiddenTypes.has(A.id)}">
      <span class="legend__glyph" data-family="${attractionFamily(A.id)}" aria-hidden="true">${glyphFor(A.id)}</span>
      <span class="legend__name">${esc(A.name)}</span>
      <span class="legend__count">${nf0.format(counts.get(A.id))}<span class="sr-only"> in this city</span></span>
    </button></li>`).join('');
  els.legendList.querySelectorAll('.legend__btn').forEach((b) => b.addEventListener('click', () => {
    const t = b.dataset.type;
    if (state.hiddenTypes.has(t)) state.hiddenTypes.delete(t); else state.hiddenTypes.add(t);
    applyAttractionFilter();
  }));
  els.legendSec.hidden = false;
  applyAttractionFilter();
}

function openAttraction(view, a, { focus = true } = {}) {
  const A = ATTR.get(a.type);
  if (!A) return;
  map.closePopup();
  state.openAttr = { view, a, opener: document.activeElement };
  layoutAttractionMarkers();
  const n = allAttractions().filter((x) => x.a.type === a.type).length;
  const src = A.usToday && A.usToday.src ? ATTR_SRC.get(A.usToday.src) : null;
  const underground = !!(a.underground ?? A.underground);
  const refs = (A.references || []).map((r) => {
    const rs = ATTR_SRC.get(r.src);
    const name = rs ? `<a href="${esc(rs.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name);
    const area = r.areaHa != null ? `${fmtHa(r.areaHa)} <span class="muted">(${fmtAcres(r.areaHa)})</span>` : '<span class="muted">area not published</span>';
    const sub = r.annualVisitors != null ? `<span class="r-sub">${fmtBig(r.annualVisitors)} visitors a year</span>` : '';
    return `<li><span>${name}</span><span class="r-area">${area}</span>${sub}</li>`;
  }).join('');
  const today = A.usToday && A.usToday.count != null
    ? `Closest count in the United States today: <strong>${nf0.format(A.usToday.count)}</strong>${src ? ` (<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.title)}</a>)` : ''}.`
    : 'No national count of places like this was found.';
  els.attrBody.innerHTML = `
    <p class="acard__eyebrow"><span class="legend__glyph" data-family="${attractionFamily(a.type)}" aria-hidden="true">${glyphFor(a.type)}</span>${esc(A.name)}</p>
    <h2 id="attrTitle" class="acard__title">${esc(a.name)}</h2>
    <p class="acard__blurb">${esc(A.blurb)}</p>
    <dl class="acard__facts">
      <div><dt>${underground ? 'Footprint at the surface' : 'Footprint'}</dt><dd data-fact="area">${fmtHa(a.areaHa || 0)}<small>${fmtAcres(a.areaHa || 0)}</small></dd></div>
      <div><dt>In this city</dt><dd data-fact="count">${nf0.format(n)}<small>${n === 1 ? 'place' : 'places'} of this kind</small></dd></div>
    </dl>
    ${underground ? `<p class="acard__today" data-fact="ski-count">Only the portal and base village take up land. The slopes run below ground. This city has ${nf0.format(n)}; matching today's US skier visits would take about ${nf0.format(BRECK.underground.perMegacityCount.value)} resorts of this size (est.).</p>` : ''}
    ${refs ? `<h3>Real places like it</h3><ul class="acard__refs">${refs}</ul>` : ''}
    <p class="acard__why"><b>Why not now</b>${esc(A.whyNotNow)}</p>
    <p class="acard__today" data-fact="today">${today}</p>
    <div class="acard__actions">
      ${underground ? '<button id="attrSki" class="btn btn--primary btn--block" type="button">Open the mountain</button><p id="attrSkiStatus" class="acard__status" role="status" hidden></p>' : ''}
      <button id="attrFly" class="btn btn--ghost btn--block" type="button">Fly here</button>
      ${underground ? '<a class="acard__link" href="ski.html">Open the mountain as its own page</a>' : ''}
    </div>`;
  els.attrCard.hidden = false;
  els.attrBody.scrollTop = 0;
  document.getElementById('attrFly').addEventListener('click', () => {
    const R = Math.sqrt(((a.areaHa || 100) * 1e4) / Math.PI);
    flyTo(view.attractionLatLng(a), R > 2500 ? 13 : R > 900 ? 14 : 15);
    if (window.innerWidth < 700) closeAttraction();
  });
  const ski = document.getElementById('attrSki');
  if (ski) ski.addEventListener('click', () => openMountain(view, a, ski));
  if (focus) els.attrCard.focus({ preventScroll: true });
  announce(`${a.name}, ${A.name}.`);
}

function closeAttraction() {
  if (!state.openAttr) { if (els.attrCard) els.attrCard.hidden = true; return; }
  const { opener } = state.openAttr;
  state.openAttr = null;
  els.attrCard.hidden = true;
  if (opener && document.contains(opener) && opener.focus) opener.focus({ preventScroll: true });
  layoutAttractionMarkers();
}

// ---------------------------------------------------------------- the mountain (ski explorer host)

const ski = { open: false, mod: null, handle: null, opener: null };

// Loads src/ski.js on demand. If the module is missing or fails, the card stays as it is.
async function openMountain(view, a, btn) {
  const status = document.getElementById('attrSkiStatus');
  const say = (msg) => { if (status) { status.textContent = msg; status.hidden = !msg; } };
  btn.disabled = true;
  say('');
  let mod = null;
  try { mod = await import(SKI_URL); } catch { mod = null; }
  btn.disabled = false;
  if (!mod || typeof mod.openSki !== 'function') { say('The mountain is not open yet. Its explorer has not been built into this copy of the site.'); return; }
  const ll = view.attractionLatLng(a);
  showSkiModal(a.name, btn);
  try {
    ski.mod = mod;
    ski.handle = await mod.openSki({ attraction: { ...a, lat: ll.lat, lon: ll.lng, catalog: ATTR.get(a.type) || null, theme: state.theme }, container: els.skiStage });
  } catch (err) {
    console.warn('[megacity] the ski explorer failed:', err);
    closeSkiModal();
    say('The mountain could not be opened.');
  }
}

function focusablesIn(root) {
  return [...root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.hidden && el.offsetParent !== null);
}

function showSkiModal(title, opener) {
  ski.open = true; ski.opener = opener || document.activeElement;
  document.getElementById('skiTitle').textContent = title;
  els.skiStage.innerHTML = '';
  els.skiModal.hidden = false;
  els.skiModal.classList.remove('modal--full');
  els.skiFull.setAttribute('aria-pressed', 'false');
  document.body.classList.add('modal-open');
  els.skiClose.focus({ preventScroll: true });
}

function closeSkiModal() {
  if (!ski.open) return;
  ski.open = false;
  try { ski.handle?.destroy?.(); } catch (err) { console.warn('[megacity] closing the ski explorer failed:', err); }
  ski.mod = null; ski.handle = null;
  if (document.fullscreenElement === els.skiModal) document.exitFullscreen?.().catch(() => {});
  els.skiModal.hidden = true;
  els.skiStage.innerHTML = '';
  document.body.classList.remove('modal-open');
  const o = ski.opener; ski.opener = null;
  if (o && document.contains(o) && o.focus) o.focus({ preventScroll: true });
}

function bindSkiModal() {
  els.skiClose.addEventListener('click', closeSkiModal);
  els.skiModal.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.dataset.close) closeSkiModal(); });
  els.skiFull.addEventListener('click', () => {
    const full = !els.skiModal.classList.contains('modal--full');
    els.skiModal.classList.toggle('modal--full', full);
    els.skiFull.setAttribute('aria-pressed', String(full));
    els.skiFull.textContent = full ? 'Exit full screen' : 'Full screen';
    // real full screen where the browser allows it; the full-window sheet is the fallback
    if (full) els.skiModal.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && ski.open && els.skiModal.classList.contains('modal--full')) {
      els.skiModal.classList.remove('modal--full');
      els.skiFull.setAttribute('aria-pressed', 'false'); els.skiFull.textContent = 'Full screen';
    }
  });
  // focus trap
  els.skiModal.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = focusablesIn(els.skiModal);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !els.skiModal.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  document.addEventListener('focusin', (e) => {
    if (ski.open && e.target instanceof Node && !els.skiModal.contains(e.target)) els.skiClose.focus({ preventScroll: true });
  });
}

// ---------------------------------------------------------------- theme

function setTheme(theme, { silent = false } = {}) {
  theme = theme === 'night' ? 'night' : 'day';
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  const mc = map.getContainer();
  mc.classList.toggle('map--night', theme === 'night');
  mc.classList.toggle('map--day', theme === 'day');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'night' ? '#06080d' : '#f6f1e4');
  const radio = document.querySelector(`input[name=theme][value=${theme}]`);
  if (radio) radio.checked = true;
  detailLayer.setTheme(theme);
  reliefLayer?.setTheme(theme);
  for (const v of state.views) v.setTheme(theme).catch((err) => console.warn('[megacity] theme redraw failed:', err));
  for (const t of state.terrainOverlays) t.setTheme(theme).catch((err) => console.warn('[megacity] terrain redraw failed:', err));
  if (state.lastRun && !els.greenBlock.hidden) renderParks(state.lastRun);
  if (!silent) { writeHash(); announce(theme === 'night' ? 'Night view.' : 'Daylight view.'); }
}

// ---------------------------------------------------------------- hash state

function writeHash() {
  if (suppressHash) return;
  const s = state.scenario;
  const p = state.pins.map((x) => [x.lat.toFixed(4), x.lon.toFixed(4), Math.round(x.weight), encodeURIComponent(x.name).replace(/%20/g, '+')].join(',')).join(';');
  const parts = [];
  if (p) parts.push('p=' + p);
  parts.push('s=' + (s.mode === HH.id ? HH.id : s.sqft), 'f=' + s.floors);
  if (s.population !== DEFAULTS.population) parts.push('pop=' + Math.round(s.population));
  if (s.park !== DEFAULTS.park) parts.push('k=' + s.park);
  if (s.water !== DEFAULTS.water) parts.push('wp=' + s.water);
  if (s.view !== DEFAULTS.view) parts.push('vp=' + s.view);
  if (s.mix === 'custom') parts.push('m=c:' + MIX_KEYS.map((k) => Math.round(s.mixW[k] || 0)).join(','));
  else if (s.mix !== DEFAULTS.mix) parts.push('m=' + s.mix);
  if (s.seed !== DEFAULTS.seed) parts.push('sd=' + s.seed);
  if (s.density !== DEFAULTS.density) parts.push('ad=' + s.density);
  if (s.skyline !== DEFAULTS.skyline) parts.push('sk=' + s.skyline);
  if (s.landSqft !== DEFAULTS.landSqft) parts.push('lt=' + Math.round(s.landSqft));
  if (Math.abs(s.circ - DEFAULTS.circ) > 1e-9) parts.push('ca=' + s.circ.toFixed(2));
  if (state.pins.some((x) => x.pattern !== DEFAULT_PATTERN)) parts.push('pt=' + state.pins.map((x) => x.pattern).join(';'));
  if (state.theme !== SCN_DEFAULTS.theme) parts.push('t=' + state.theme);
  const look = state.look || state.pendingLook;
  if (look) {
    parts.push('in=' + look.key);
    if (look.level != null) parts.push('lv=' + look.level);
    if (look.home) parts.push('hm=' + look.home);
  }
  const h = '#' + parts.join('&');
  if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
}
let suppressHash = false;

export function parseHash(hash) {
  const out = { pins: [], scenario: {}, theme: undefined };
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
  if (q.get('s') === HH.id) { sc.mode = HH.id; sc.sqft = HH.sqft; }
  else if (num('s')) {
    sc.sqft = Math.min(20000, Math.max(100, num('s')));
    const def = SCENARIOS.find((x) => x.per === 'person' && x.sqft === sc.sqft);
    sc.mode = def ? def.id : 'custom';
  }
  if (num('f')) sc.floors = Math.min(SCN_DEFAULTS.floorsMax, Math.max(SCN_DEFAULTS.floorsMin, Math.round(num('f'))));
  if (num('pop')) sc.population = Math.min(10e9, Math.max(1000, num('pop')));
  if (num('k') !== undefined) sc.park = Math.min(CONFIG.parks.shareMaxPct, Math.max(CONFIG.parks.shareMinPct, num('k')));
  const m = q.get('m');
  if (m && m.startsWith('c:')) {
    const v = m.slice(2).split(',').map(Number);
    if (v.length === MIX_KEYS.length && v.every((x) => isFinite(x) && x >= 0) && v.some((x) => x > 0)) { sc.mix = 'custom'; sc.mixW = Object.fromEntries(MIX_KEYS.map((k, i) => [k, Math.min(100, v[i])])); }
  } else if (m && CONFIG.parks.mixes.some((x) => x.id === m)) { sc.mix = m; sc.mixW = mixWeights(m); }
  if (num('sd')) sc.seed = Math.min(CONFIG.growth.seedMax, Math.max(1, Math.round(num('sd'))));
  if (CONFIG.attractions.densities.some((x) => x.id === q.get('ad'))) sc.density = q.get('ad');
  if (CONFIG.growth.skylines.some((x) => x.id === q.get('sk'))) sc.skyline = q.get('sk');
  if (num('lt')) sc.landSqft = Math.min(CONFIG.tower.landSqftMax, Math.max(CONFIG.tower.landSqftMin, num('lt')));
  if (num('ca')) sc.circ = Math.min(1.5, Math.max(1, num('ca')));
  // settlement pattern per pin (only 'garden-city' exists; unknown ids fall back to it)
  const pts = (q.get('pt') || '').split(';');
  out.pins.forEach((pin, i) => { pin.pattern = patternId(pts[i]); });
  if (num('wp') !== undefined) sc.water = Math.min(2, Math.max(0, num('wp')));
  if (num('vp') !== undefined) sc.view = Math.min(2, Math.max(0, num('vp')));
  if (q.get('t') === 'night' || q.get('t') === 'day') out.theme = q.get('t');
  // a building opened in "Look inside": in=view.blockX.blockY.slot, and the floor and home on screen
  if (/^\d+\.-?\d+\.-?\d+\.\d+$/.test(q.get('in') || '')) out.look = { key: q.get('in'), level: num('lv') !== undefined ? Math.round(num('lv')) : null, home: /^H\d+$/.test(q.get('hm') || '') ? q.get('hm') : null };
  return out;
}

function loadFromHash() {
  const parsed = parseHash(location.hash);
  Object.assign(state.scenario, parsed.scenario);
  state.pendingLook = parsed.look || null;
  writeScenarioToControls();
  if (parsed.theme && parsed.theme !== state.theme) setTheme(parsed.theme, { silent: true });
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

// ---------------------------------------------------------------- about the numbers

function renderAbout() {
  const p4 = SCENARIOS.find((x) => x.id === '4500'), p1 = SCENARIOS.find((x) => x.id === '1500');
  const T = MADRID.targets, G = MADRID.green;
  const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
  const classRows = MADRID.classes.map((c) => `<li>${esc(c.label)}: ${nf0.format(c.count)} in the reference city, typically ${c.typicalHa >= 10 ? nf0.format(c.typicalHa) : nf2.format(c.typicalHa)} ha, about ${nf2.format(c.meanSpacingKm)} km apart${c.measured ? '' : ' (area est.)'}</li>`).join('');
  const allow = CONFIG.people.circulationAllowance;
  const hhNet = US.households * HH.sqft, hhTotal = hhNet * allow;
  const nTypes = ATTRACTIONS.length;
  const parkSrc = ['ficha', 'memoria2013', 'diag', 'anuario2015'].map((id) => MADRID.sources.find((q) => q.id === id)).filter(Boolean);
  els.aboutBody.innerHTML = `
    <p><strong>People.</strong> ${nf1.format(US.population / 1e6)} million: ${link(US.populationSource.url, US.populationSource.label)}.</p>
    <p><strong>Households.</strong> ${nf1.format(US.households / 1e6)} million in ${US.householdsYear}, or ${nf2.format(US.population / US.households)} people per household:
      ${link(US.householdsSource.url, US.householdsSource.label)}. The figure was read from ${link(US.householdsSource.mirrorUrl, US.householdsSource.mirrorLabel)}, which republishes that table,
      and agrees with the ${link(US.householdsSource.releaseUrl, US.householdsSource.releaseLabel)}. If you change the population, households scale with it.</p>
    <p><strong>Floor area.</strong> Three scenarios. At ${nf0.format(p4.sqft)} sq ft of gross floor area per person the country needs about ${nf2.format((US.population * p4.sqft) / 1e12)} trillion sq ft.
      At ${nf0.format(p1.sqft)} sq ft per person it needs about ${nf0.format((US.population * p1.sqft) / 1e9)} billion.
      At ${nf0.format(HH.sqft)} sq ft per household (${nf0.format(HH.privateSqft)} private and ${nf0.format(HH.sharedSqft)} shared, the budget of the <a href="${esc(HH.link)}">reference homes</a>)
      the homes and commons come to about ${nf0.format(hhNet / 1e9)} billion sq ft.
      <span data-about="allowance">The towers that hold them are larger: the total includes ${nf0.format((allow - 1) * 100)}% for elevators, stairs and structure, est. (net to gross about ${nf2.format(1 / allow)}, from the <a href="docs/homes/audit-numbers.md">reference homes audit</a>),
      which makes about ${nf0.format(hhTotal / 1e9)} billion sq ft, or ${nf0.format(hhTotal / US.population / 10) * 10} sq ft per person.</span>
      The allowance can be changed under Advanced. The per-person figures are gross floor area and already include it. You can also set your own figure.</p>
    <p><strong>Towers.</strong> Every building has a ${nf0.format(TOWER.plateSqft)} sq ft floor plate (about ${nf0.format(TOWER.plateM2)} m²) and by default sits on ${nf0.format(TOWER.landSqft)} sq ft of land
      including the space around it, about ${nf1.format(TOWER.landSqft / SQFT_PER_ACRE)} acres (adjustable under Advanced). The default average height is ${SCN_DEFAULTS.floors} floors. Towers = floor area ÷ (average floors × plate); halve the height and the tower land doubles.
      City land = (tower land + recreation land) ÷ (1 − park share).</p>
    <p id="aboutLive" class="about__live"></p>
    <p><strong>Parks.</strong> There is no single central park. The share of land for parks and the mix of park sizes are yours to set; the defaults are measured from a real city whose maintained green covers ${nf0.format(G.totalHa_municipal)} ha,
      about ${fmtPct(T.parkShareOfCity_withForestPark)} of its urban land (est.), spread over some ${nf0.format(G.greenSpaceCount)} green spaces:</p>
    <ul>${classRows}</ul>
    <p>Areas marked est. are derived from the official counts.
      Pocket and neighborhood parks are smaller than a map cell, so each block carries them as a share of its land.
      The reference city reports ${fmtPct(MADRID.access.within200mOf0_1ha)} of residents within a 200 m walk of at least 0.1 ha of green; that is the target shown in the stats.
      For this city the engine estimates the same thing two ways: by walking distance (200 m along streets, taken as ${nf0.format(200 / CONFIG.parks.walkDetour)} m in a straight line), which is the figure to set beside the target, and by straight-line distance. Both are estimates, because parks smaller than a map cell have no exact position.</p>
    <p><strong>Street trees.</strong> ${nf0.format(T.streetTreesPerKm2)} per km² of urban land, the reference city's ${nf0.format(MADRID.linear.streetTrees)} street trees over an estimated ${nf0.format(MADRID.city.urbanAreaKm2)} km² of urban fabric.</p>
    <p><strong>Grand recreation.</strong> ${nTypes} kinds of large public recreation, each sized from real places and given land on top of the parks. Every card lists its references and the closest count in the United States today,
      from ${nf0.format(ATTRACTION_SOURCES.length)} sources. Underground resorts claim only their surface portal. On coarse maps a small ground is rounded to whole map cells, so its card can show a little more or less land than the catalog. <a href="docs/research/attractions.md">Research notes</a>.</p>
    <p><strong>"About the size of".</strong> The city's land, and each pin's share of it, is compared with the nearest of ${nf0.format(compareRefCount())} reference areas: the 50 states and the District of Columbia (total area), ten large US cities (land area) and a few countries. The whole United States is ${nf0.format(US_TOTAL_SQMI)} sq mi.</p>
    <p><strong>How it grows.</strong> Every patch of land gets a score: close to water, a view of nearby peaks or the sea, and flat enough to build on. The city spreads out from each pin along the cheapest paths through that score, so it hugs coastlines and valleys and stops at cliffs, high ground and open water. It can bridge short stretches of water. Boulevards and avenues follow the routes the city took as it grew; the lanes between them are an irregular web of blocks. Nothing is drawn by hand: change the seed and the same inputs give another city.</p>
    <p><strong>The map.</strong> The base map is drawn by this page from the same elevation data: land tinted by height and shaded by one low sun, sea and lakes from sea level and flat water surfaces. It shows no imagery, place names, roads or existing cities.</p>
    <p><strong>Buildings.</strong> Close up, every building is drawn and can be clicked. A building's people are its own floor area (floors × the ${nf0.format(TOWER.plateSqft)} sq ft plate) divided by the scenario's floor area per person; its households are its people divided by ${nf2.format(US.population / US.households)}. Within each block the drawn heights are scaled so the buildings add up to the engine's floor area for that land. The form, materials and ground-floor uses are picked by rule.</p>
    <p><strong>Terrain.</strong> Elevation and sea depth come from <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> in the Mapzen Terrarium format, sampled at roughly 75 to 500 m per cell depending on the city's size.</p>
    <p><strong>What is drawn and what is counted.</strong> Land, towers, floor area, parks and recreation grounds are counted by the engine. The terraces, roofs, trees, lanes, canals, orchards and market squares in the close-up view are an illustration of that land use, placed by rule, not a survey.</p>
    <p><strong>What it leaves out.</strong> Farms, water supply, ports, airports, power and most of what a real city needs. It is a picture of scale, not a plan.</p>
    <p class="about__build" data-build="${esc(BUILD)}">Build ${esc(BUILD)}</p>
    <h3 class="about__h">Sources</h3>
    <ul class="about__sources">
      <li>Parks, street trees and access to green: the city of Madrid's own figures. ${parkSrc.map((x) => link(x.url, x.title)).join('; ')}. <a href="docs/research/madrid-parks.md">Research notes</a>.</li>
      <li>Reference areas: ${REGION_SOURCES.map((x) => link(x.url, x.title)).join('; ')}.</li>
      <li>Allowance for elevators, stairs and structure: <a href="docs/homes/audit-numbers.md">reference homes audit</a> (est.).</li>
      <li data-about="geonames">City names and locations: ${link('https://www.geonames.org/', 'GeoNames')}, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. The city search uses a list of the world's larger cities kept with the page; nothing you type is sent anywhere, and no place names are drawn on the map.</li>
    </ul>`;
  els.emptyText.textContent = `Pick the place you think is the best on the planet. We will fit ${nf1.format(US.population / 1e6)} million people there and show you the garden city they would make.`;
  els.pinsHelp.textContent = `Add up to ${MAX_PINS} pins to split the population. Pins close together grow into one city.`;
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

// Down to street level at the first pin's downtown, in one smooth flight; the map then has
// the keyboard focus, so the arrow keys walk and + / - zoom.
function walkAround() {
  const v = state.views[0];
  const dt = v && downtownOf(v, 0);
  if (!dt) return;
  map.closePopup();
  const z = CONFIG.render.streetZoom;
  if (REDUCED) map.setView(dt, z, { animate: false });
  else map.flyTo(dt, z, { duration: Math.min(6, 1.2 + 0.45 * Math.abs(z - map.getZoom())), easeLinearity: 0.2 });
  if (window.innerWidth < 700) openSheet(false);
  map.getContainer().focus({ preventScroll: true });
  announce('Street level. Drag or use the arrow keys to walk around; click a building for its card.');
}

function flyDowntown() {
  const v = state.views[0];
  const dt = v && downtownOf(v, 0);
  if (dt) flyTo(dt, 15);
}

function bindUI() {
  const ids = ['panel', 'panelBody', 'sheetSummary', 'sheetToggle', 'sheetToggleLabel', 'pinList', 'pinCount', 'pinsEmpty', 'pinsHelp', 'dropBtn', 'dropBtnLabel', 'dropHint', 'presetList',
    'chips', 'scenarioNote', 'sqftCustom', 'sqftCustomWrap', 'population', 'resetPop', 'floors', 'floorsOut', 'floorsNote', 'park', 'parkOut', 'parkNote', 'water', 'waterOut', 'view', 'viewOut',
    'estimate', 'genBtn', 'genBtnLabel', 'staleNote', 'progress', 'progressTitle', 'progressNote', 'phaseList', 'progressBar', 'progressBarWrap',
    'cancelBtn', 'errorBox', 'stats', 'statsHeadline', 'statsSub', 'statsGrid', 'statsPins', 'statsWarn', 'statsMeta', 'displaySec',
    'tradeoff', 'tradeoffNote', 'tradeoffBars', 'greenBlock', 'parksTable', 'mixNote', 'mixChips', 'mixHelp', 'mixSliders', 'seed', 'reroll', 'density', 'skyline', 'landPer', 'landPerOut', 'landPerNote', 'circ', 'circOut', 'circNote', 'legendSec', 'legendList', 'legendNote', 'legendAll',
    'attrCard', 'attrBody', 'attrClose', 'skiModal', 'skiStage', 'skiClose', 'skiFull', 'aboutBody', 'emptyText',
    'opacity', 'opacityOut', 'emptyState', 'emptyDrop', 'emptyPreset', 'citySearch', 'emptySearch', 'zoomHint', 'zoomHintBtn', 'zoomHintWalk', 'walkBtn', 'live', 'downtownBtn'];
  for (const id of ids) els[id] = $(id);
  renderChips();
  renderAbout();
  els.dropBtn.addEventListener('click', () => setDropMode(!state.dropMode));
  els.emptyDrop.addEventListener('click', () => setDropMode(true));
  els.emptyPreset.textContent = `Try ${DEFAULT_PRESET.name}`;
  els.emptyPreset.addEventListener('click', () => applyPreset(DEFAULT_PRESET.id, true));
  citySearches = [
    createCitySearch(els.citySearch, { id: 'cityInput', onPick: placeFromSearch }),
    createCitySearch(els.emptySearch, { id: 'emptyCityInput', onPick: placeFromSearch, limit: 5 }),
  ];
  els.genBtn.addEventListener('click', generate);
  els.cancelBtn.addEventListener('click', cancel);
  els.sheetToggle.addEventListener('click', () => openSheet(els.panel.dataset.open !== 'true'));
  els.zoomHintBtn.addEventListener('click', flyDowntown);
  els.downtownBtn.addEventListener('click', flyDowntown);
  els.walkBtn.addEventListener('click', walkAround);
  els.zoomHintWalk.addEventListener('click', walkAround);
  els.opacity.addEventListener('input', () => {
    const o = Number(els.opacity.value) / 100;
    els.opacityOut.textContent = `${els.opacity.value}%`;
    for (const v of state.views) v.setOpacity(o);
    detailLayer.setOpacity(o);
  });
  document.querySelectorAll('input[name=theme]').forEach((r) => r.addEventListener('change', () => { if (r.checked) setTheme(r.value); }));
  els.attrClose.addEventListener('click', closeAttraction);
  els.legendAll.addEventListener('click', () => {
    const types = [...new Set(state.attrMarkers.map((m) => m.a.type))];
    const anyShown = types.some((t) => !state.hiddenTypes.has(t));
    state.hiddenTypes = anyShown ? new Set(types) : new Set();
    applyAttractionFilter();
  });
  bindSkiModal();
  document.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-look]');
    if (bt && !bt.disabled) { e.preventDefault(); openLook(bt.dataset.look, { button: bt }); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.look) { closeLook(); return; }
      if (ski.open) { e.preventDefault(); closeSkiModal(); }
      else if (state.dropMode) { setDropMode(false); announce('Pin drop cancelled.'); }
      else if (state.openAttr) closeAttraction();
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
  setTheme(state.theme, { silent: true });
  renderPresets();
  bindScenario();
  const hadPins = loadFromHash();
  writeHash();
  if (hadPins) generate();
  // Test and debugging hook.
  window.__megacity = {
    state, map, get detail() { return detailLayer; }, generate, cancel, addPin, applyPreset, parseHash, clusterPins, compareToState,
    setTheme, openAttraction, closeAttraction, floorArea, US, CONFIG, BUILD, openLook, closeLook, walkAround, showBuilding, get relief() { return reliefLayer; }, compareArea, demandFor, mixParams, layoutAttractionMarkers,
  };
}

boot();
