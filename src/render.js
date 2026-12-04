// Leaflet rendering for Megacity Sim.
//   - base layers (satellite / dark / topo), or none in synthetic mode
//   - shaded-relief overlay for synthetic terrain
//   - CityView: overview raster (garden city by day, city lights by night) + roads, as L.imageOverlay
//   - DetailLayer: one viewport canvas that draws terraced towers, planted roofs, street trees,
//     pocket parks, canals, attraction grounds and labels for every CityView at high zoom
//   - attraction glyphs (inline SVG) and marker icons
// Two themes share one geometry pipeline: "day" (solarpunk daylight, the default) and "night".
// Uses the global `L` from Leaflet 1.9.4.

import { hash2, fbm, M2_PER_SQFT } from './geo.js';
import { gridToLonLat, lonLatToGrid } from './terrain.js';
import { ATTRACTIONS } from './data/attractions.js';
import { CONFIG } from './config.js';

// Drawing parameters live in src/config.js (CONFIG.render, CONFIG.tower); the constants below are read from it.
const RC = CONFIG.render;
export const DETAIL_ZOOM = RC.detailZoom;
const PAD = 0.15; // detail canvas margin, as a fraction of the viewport
export const LABEL_ZOOM = RC.labelZoom;
export const ATTRACTION_LABEL_ZOOM = RC.attractionLabelZoom;
const FLOOR_M = CONFIG.tower.floorHeightM;
const PLATE_SIDE_M = Math.sqrt(CONFIG.tower.plateM2); // 25,000 sq ft footprint, about 48 m
const EXTRUDE = RC.extrude; // screen px of roof lift per px of real height (oblique view)
const SHADOW_LEN = RC.shadowLen; // shadow length per unit of real height (one low afternoon sun)
const SUN = RC.sun; // screen direction the shadows fall (to the east-south-east)
const MAX_TOWER_FLOORS = CONFIG.tower.maxFloors;
const CH = 16;            // chunk size (cells) for the cached tower layout
const CHUNK_CACHE = 320;  // chunks kept per city (LRU)
const TREC = 12, OREC = 6, BREC = 5;
const STREET_TREES_PER_KM2 = CONFIG.parks.streetTreesPerKm2;

const ATTR_BY_ID = new Map(ATTRACTIONS.map((a) => [a.id, a]));
// park classes as the engine numbers them (SPEC_V2): index -> id
export const PARK_CLASS_IDS = [null, 'pocket', 'neighborhood', 'district', 'urban', 'metropolitan', 'greenway', 'promenade'];

// Per-tower floors inside one cell: a right-skewed spread around the cell mean F (a few
// taller towers among shorter ones), normalized so the mean stays F, clamped to 4..220.
function towerFloors(i, n, F, spread, out) {
  if (n === 1) { out[0] = F; return; }
  let sum = 0;
  for (let j = 0; j < n; j++) {
    const e = -Math.log(1 - 0.999 * hash2(i, j, 35)); // exponential, mean ~1
    let f = 1 + spread * 1.15 * (e - 1);
    if (f < 0.3) f = 0.3;
    out[j] = f; sum += f;
  }
  const k = (n * F) / sum;
  for (let j = 0; j < n; j++) out[j] *= k;
  for (let pass = 0; pass < 3; pass++) {
    let excess = 0, free = 0;
    for (let j = 0; j < n; j++) {
      if (out[j] > MAX_TOWER_FLOORS) { excess += out[j] - MAX_TOWER_FLOORS; out[j] = MAX_TOWER_FLOORS; }
      else if (out[j] < 4) { excess -= 4 - out[j]; out[j] = 4; }
      else free += out[j];
    }
    if (Math.abs(excess) < 1e-3 || free <= 0) break;
    const m = (free + excess) / free;
    for (let j = 0; j < n; j++) if (out[j] > 4 && out[j] < MAX_TOWER_FLOORS) out[j] *= m;
  }
}

// Pin colors: earthy accents that read on both the daylight map and dark imagery. No purple.
export const PIN_COLORS = ['#d9822b', '#2f8f83', '#c8553d', '#6f9a3a', '#b9892b', '#3f7fb5'];

// ---------------------------------------------------------------- color helpers

const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a, b, m) => [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m];
const mixc = (a, b, m) => rgb(mix(a, b, m));

// Night-glow ramp, t in [0,1]: deep amber -> orange -> gold -> warm white.
const RAMP = [
  [0.0, 92, 34, 10],
  [0.25, 178, 82, 22],
  [0.5, 236, 138, 46],
  [0.75, 255, 200, 118],
  [1.0, 255, 246, 230],
];
export function ramp(t) {
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  for (let i = 1; i < RAMP.length; i++) {
    if (t <= RAMP[i][0]) {
      const a = RAMP[i - 1], b = RAMP[i], u = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u];
    }
  }
  return [255, 246, 230];
}
const floorsT = (f) => Math.max(0, Math.min(1, Math.log(Math.max(4, f) / 4) / Math.log(200 / 4)));

// A gentle, continuous bend applied to everything the detail view draws inside the city
// (lanes, towers, squares, arterials, canals), so the 8-direction growth tree reads as
// curving lanes instead of ruled lines. Offsets are in cells, at most about a third of a cell.
const WARP_A = RC.warpCells, WARP_F = 0.14;
// A second, shorter wave (about three cells long) turns straight block edges into S-curves.
const WARP_B = RC.warpMidCells, WARP_G = 0.31;
const warpX = (gx, gy) => gx + WARP_A * (fbm(gx * WARP_F + 3.7, gy * WARP_F - 1.3, 201, 2) - 0.5) + WARP_B * (fbm(gx * WARP_G + 1.9, gy * WARP_G + 7.7, 203, 1) - 0.5) + 0.22 * (fbm(gx * 0.55, gy * 0.55, 205, 1) - 0.5);
const warpY = (gx, gy) => gy + WARP_A * (fbm(gx * WARP_F - 8.1, gy * WARP_F + 5.9, 202, 2) - 0.5) + WARP_B * (fbm(gx * WARP_G - 5.3, gy * WARP_G + 2.2, 204, 1) - 0.5) + 0.22 * (fbm(gx * 0.55 + 4.4, gy * 0.55, 206, 1) - 0.5);
function warpPts(p) {
  const o = new Float32Array(p.length);
  for (let j = 0; j < p.length; j += 2) { o[j] = warpX(p[j], p[j + 1]); o[j + 1] = warpY(p[j], p[j + 1]); }
  return o;
}

// ---------------------------------------------------------------- themes

// Ground family of each attraction type (drives the land tint under its motif).
const ATTR_GROUND = {
  safari: 'savanna', 'theme-park': 'park', glasshouse: 'garden', 'marine-lagoon': 'sand', 'surf-lagoon': 'sand',
  'rewilded-reserve': 'wild', 'stadium-grounds': 'meadow', 'dark-sky': 'wild', 'canyon-park': 'rock',
  'underground-ski': 'plaza', 'thermal-baths': 'garden', 'quarry-amphitheater': 'rock', 'sculpture-park': 'meadow', 'greenway-loop': 'park',
};

const DAY = {
  name: 'day',
  // synthetic terrain
  seaShallow: [176, 226, 226], seaDeep: [96, 170, 200], shallows: [198, 236, 230], foam: [244, 250, 244],
  landLow: [192, 210, 156], landMid: [186, 198, 146], landDry: [204, 190, 150], landRock: [190, 180, 162], landSnow: [244, 243, 238], sand: [236, 224, 188],
  shadeLo: 0.8, shadeHi: 1.1,
  // city ground
  paving: [236, 228, 206], garden: [186, 212, 154], court: [244, 238, 222],
  park: { 0: [158, 200, 130], 2: [176, 212, 146], 3: [164, 205, 134], 4: [148, 194, 122], 5: [118, 168, 106], 6: [150, 200, 150], 7: [238, 224, 186] },
  attr: { savanna: [214, 208, 150], park: [170, 206, 138], garden: [188, 216, 156], sand: [240, 228, 192], wild: [136, 176, 116], meadow: [190, 216, 150], rock: [214, 196, 168], plaza: [236, 228, 210] },
  nearWater: [196, 236, 230], bridge: [246, 238, 220],
  // overview
  ovStone: [244, 230, 204], ovWhite: [255, 252, 244], ovGreen: [150, 192, 122], ovTile: [232, 190, 158],
  ovPark: { 0: [140, 190, 116], 2: [150, 196, 124], 3: [132, 186, 110], 4: [108, 168, 96], 5: [78, 138, 82], 6: [104, 172, 140], 7: [240, 222, 176] },
  ovRoad: { 1: 'rgba(255,253,246,1)', 2: 'rgba(255,250,238,0.95)', 3: 'rgba(255,248,234,0.75)' },
  ovRoadCase: { 1: 'rgba(116,90,56,0.8)', 2: 'rgba(124,102,70,0.42)', 3: null },
  ovEdge: 'rgba(84,92,60,0.9)', ovShadow: 'rgb(36,58,46)',
  // detail
  water: [128, 196, 212], waterEdge: [190, 232, 228], canal: [132, 200, 214], canalEdge: [246, 240, 224],
  lane: [250, 245, 230], laneCase: [196, 186, 154], path: [242, 233, 208],
  road: [251, 246, 234], roadCase: [176, 164, 134], tram: [176, 164, 138], median: [150, 190, 120],
  treeDark: [82, 138, 84], treeLite: [136, 182, 106], treeGold: [222, 196, 120], treeShadow: 'rgba(52,72,62,0.2)',
  forestDark: [66, 122, 76], forestLite: [112, 164, 96],
  plaza: [246, 238, 220], pocket: [158, 202, 126], pocketEdge: [130, 180, 108], orchard: [188, 212, 148], allot: [[176, 204, 132], [214, 204, 150], [156, 190, 120], [228, 214, 170]],
  awning: [[214, 132, 96], [232, 190, 110], [250, 246, 236], [132, 170, 150], [200, 150, 110]],
  shadow: 'rgb(50,72,76)', shadowAlpha: 0.23,
  // tower materials: [lit face, shaded face]
  mats: [[[245, 234, 212], [216, 200, 170]], [[229, 190, 146], [194, 150, 108]], [[252, 250, 244], [222, 221, 214]]],
  glass: [142, 176, 188], sill: [255, 255, 250],
  terrace: [[146, 190, 120], [126, 176, 108]], terraceRim: [250, 244, 230],
  roofs: [[166, 200, 136], [240, 234, 218], [248, 244, 234], [212, 148, 116]], // green, PV parapet, white, terracotta
  roofGarden: [138, 184, 114], pv: [78, 108, 132], pvLine: [150, 186, 208], roofRidge: [236, 176, 140],
  podFace: [232, 218, 192], podShade: [204, 188, 158], podRoof: [146, 192, 118],
  bridge2: [250, 246, 236], bridgeShade: [176, 160, 132], bridgeGreen: [128, 180, 106],
  glassDome: [214, 238, 240], glassHi: [255, 255, 255], accent: [208, 128, 92], snow: [250, 252, 252], rock: [200, 180, 150], rockShade: [170, 150, 124],
  label: 'rgba(38,52,44,0.94)', labelPark: 'rgba(40,96,58,0.98)', labelHalo: 'rgba(252,249,240,0.9)', labelAttr: 'rgba(44,74,58,0.98)',
  beacon: null, glow: false,
};

const NIGHT = {
  name: 'night',
  seaShallow: [10, 26, 44], seaDeep: [4, 12, 24], shallows: [16, 38, 54], foam: [30, 54, 66],
  landLow: [34, 40, 30], landMid: [46, 48, 36], landDry: [62, 56, 44], landRock: [70, 64, 58], landSnow: [92, 92, 96], sand: [44, 42, 34],
  shadeLo: 0.45, shadeHi: 1.35,
  paving: [22, 22, 30], garden: [18, 34, 26], court: [34, 32, 34],
  park: { 0: [18, 50, 32], 2: [20, 54, 34], 3: [18, 50, 32], 4: [16, 46, 30], 5: [12, 38, 26], 6: [16, 48, 40], 7: [30, 70, 66] },
  attr: { savanna: [40, 44, 28], park: [18, 48, 32], garden: [22, 52, 36], sand: [48, 46, 36], wild: [12, 36, 24], meadow: [24, 52, 34], rock: [50, 42, 36], plaza: [40, 36, 34] },
  nearWater: [92, 66, 40], bridge: [255, 214, 160],
  ovStone: [0, 0, 0], ovWhite: [0, 0, 0], ovGreen: [0, 0, 0],
  ovRoad: { 1: 'rgba(255,244,222,1)', 2: 'rgba(255,214,150,0.9)', 3: 'rgba(255,186,110,0.6)' },
  ovRoadCase: { 1: 'rgba(255,214,150,0.22)', 2: 'rgba(255,190,110,0.14)', 3: null },
  ovEdge: null, ovShadow: null,
  water: [8, 22, 38], waterEdge: [20, 42, 58], canal: [20, 48, 66], canalEdge: [70, 58, 44],
  lane: [70, 54, 38], laneCase: [9, 9, 13], path: [56, 50, 40],
  road: [255, 226, 176], roadCase: [10, 10, 15], tram: [255, 236, 200], median: [20, 52, 34],
  treeDark: [12, 36, 22], treeLite: [44, 92, 56], treeGold: [70, 96, 50], treeShadow: null,
  forestDark: [8, 28, 18], forestLite: [30, 70, 44],
  plaza: [58, 52, 48], pocket: [22, 58, 36], pocketEdge: [16, 44, 28], orchard: [24, 54, 34], allot: [[22, 50, 32], [44, 44, 30], [18, 44, 28], [50, 46, 32]],
  awning: [[255, 196, 120], [255, 224, 170], [255, 240, 214], [200, 160, 110], [255, 180, 110]],
  shadow: 'rgb(0,0,6)', shadowAlpha: 0.45,
  mats: null, // night faces come from the lit-window ramps below
  glass: [255, 214, 150], sill: [255, 240, 214],
  terrace: [[20, 50, 32], [16, 42, 28]], terraceRim: [120, 96, 66],
  roofs: [[18, 44, 30], [26, 26, 32], [34, 32, 36], [46, 30, 26]],
  roofGarden: [28, 66, 40], pv: [16, 24, 40], pvLine: [70, 96, 130], roofRidge: [90, 60, 46],
  podFace: [38, 30, 24], podShade: [26, 22, 20], podRoof: [18, 44, 30],
  bridge2: [255, 214, 150], bridgeShade: [30, 24, 20], bridgeGreen: [40, 84, 52],
  glassDome: [120, 150, 150], glassHi: [255, 236, 200], accent: [255, 170, 100], snow: [150, 160, 170], rock: [58, 50, 42], rockShade: [36, 30, 26],
  label: 'rgba(255,236,206,0.94)', labelPark: 'rgba(170,214,160,0.95)', labelHalo: 'rgba(6,8,14,0.85)', labelAttr: 'rgba(255,224,170,0.98)',
  beacon: 'rgba(255,90,70,0.9)', glow: true,
};
export const THEMES = { day: DAY, night: NIGHT };
const themeOf = (t) => (t === 'night' ? NIGHT : DAY);

// ---------------------------------------------------------------- base layers

export function createBaseLayers({ synthetic }) {
  if (synthetic) return { layers: {}, defaultLayer: null };
  const esri = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19, maxNativeZoom: 18, className: 'base-satellite',
      attribution: 'Imagery &copy; <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community',
    },
  );
  const dark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 20, subdomains: 'abcd', className: 'base-dark',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  });
  const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17, subdomains: 'abc', className: 'base-topo',
    attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
  });
  return { layers: { Satellite: esri, Dark: dark, Topographic: topo }, defaultLayer: esri };
}

export function ensurePanes(map) {
  const mk = (name, z, pointer = false) => {
    if (map.getPane(name)) return;
    const p = map.createPane(name);
    p.style.zIndex = String(z);
    if (!pointer) p.style.pointerEvents = 'none';
  };
  mk('terrainPane', 250);
  mk('cityPane', 380);
  mk('detailPane', 390);
  mk('attractionPane', 590, true);
}

// ---------------------------------------------------------------- pins

export function pinIcon({ color, index, active = false }) {
  const label = String(index + 1);
  const html = `
<div class="pin${active ? ' pin--active' : ''}" style="--pin:${color}">
  <span class="pin__pulse" aria-hidden="true"></span>
  <svg class="pin__svg" viewBox="0 0 36 48" width="36" height="48" aria-hidden="true">
    <path class="pin__body" d="M18 46c0 0-15-15.6-15-27.5C3 9.9 9.7 3 18 3s15 6.9 15 15.5C33 30.4 18 46 18 46z"
      fill="var(--pin)" stroke-width="2.2"/>
    <circle class="pin__hole" cx="18" cy="18.5" r="8.4"/>
    <text x="18" y="22.6" text-anchor="middle" font-size="11.5" font-weight="700"
      font-family="Inter Tight, system-ui, sans-serif" fill="var(--pin)">${label}</text>
  </svg>
</div>`;
  return L.divIcon({ html, className: 'pin-icon', iconSize: [36, 48], iconAnchor: [18, 46], popupAnchor: [0, -40] });
}

// ---------------------------------------------------------------- attraction glyphs

// 24 x 24 line glyphs, drawn with currentColor. Keys are ATTRACTIONS[].glyph.
const G = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const GLYPHS = {
  // giraffe-neck savanna animal under an acacia
  zoo: G('<path d="M3 20h18"/><path d="M8 20v-5l5-7 1-3.5"/><path d="M14 4.5l2.5.8-1.6 1.7"/><path d="M8 15h5.5v5"/><path d="M11 11.5l2.5 3.5"/><path d="M17.5 20v-6"/><path d="M14.8 14c.4-1.8 1.4-2.8 2.7-2.8s2.4 1 2.8 2.8z"/>'),
  coaster: G('<path d="M2 20h20"/><path d="M3 20V9.5c0-3 4-3 4.6 0 .8 4 2 6.5 4.4 6.5 2.6 0 2.8-4.5 4.5-7 1.3-2 4.5-1.5 4.5 1V20"/><path d="M7.6 20v-8M12 20v-4M16.5 20v-9"/>'),
  glasshouse: G('<path d="M3 20h18"/><path d="M4.5 20v-6a7.5 7.5 0 0 1 15 0v6"/><path d="M12 6.5V20M4.7 13h14.6M8.2 20c0-6 1.3-10.5 3.8-13.5M15.8 20c0-6-1.3-10.5-3.8-13.5"/>'),
  aquarium: G('<path d="M3 12c2.8-3.7 6-5.5 9.5-5.5 3 0 5.6 1.8 8 5.5-2.4 3.7-5 5.5-8 5.5C9 17.5 5.8 15.7 3 12z"/><path d="M3 12l-1-3.5M3 12l-1 3.5"/><circle cx="15.5" cy="10.8" r=".7" fill="currentColor" stroke="none"/><path d="M9.5 9.3c1 .9 1.5 1.8 1.5 2.7s-.5 1.8-1.5 2.7"/>'),
  wave: G('<path d="M2 16c2 0 2.5-1.5 4.5-1.5S9 16 11 16s2.5-1.5 4.5-1.5S18 16 20 16h2"/><path d="M2 20c2 0 2.5-1.5 4.5-1.5S9 20 11 20s2.5-1.5 4.5-1.5S18 20 20 20h2"/><path d="M4 12c.6-4.5 3.6-7.5 8-7.5 3.2 0 5 2 5 4.2 0 1.7-1.2 2.8-2.7 2.8-1.2 0-2-.8-2-1.8"/>'),
  reserve: G('<path d="M2 20h20"/><path d="M7 20v-3"/><path d="M7 4.5L3.5 10h2L3 14.5h8L8.5 10h2z"/><path d="M13 20c.4-3.5 1.6-6 4-7.5M17 20c0-2.5.6-4.5 2.5-6"/><path d="M14 9.5c1-1.6 2.4-1.6 3.4 0 1-1.6 2.4-1.6 3.4 0"/>'),
  stadium: G('<ellipse cx="12" cy="13" rx="9.5" ry="6"/><ellipse cx="12" cy="13" rx="5" ry="2.6"/><path d="M2.5 13V9.5C2.5 6.5 6.8 4.5 12 4.5s9.5 2 9.5 5V13"/><path d="M12 10.4v5.2"/>'),
  telescope: G('<path d="M3 20h18"/><path d="M5 20v-6a7 7 0 0 1 14 0v6"/><path d="M12 7l4.5 7"/><path d="M10 14h4"/><path d="M18.5 4.5v2M17.5 5.5h2M6 5.5h.01M21 9h.01"/>'),
  climb: G('<path d="M2 20h20"/><path d="M4 20l5-12 3.5 5L15 9l5 11"/><path d="M9 8V4.5l3 1.2-3 1.2"/><path d="M11 20l1.5-3.5 1.5 2 1-1.5"/>'),
  ski: G('<path d="M2 20h20"/><path d="M3 20L10 7l4 6 2.5-3.5L21 20"/><path d="M8.3 10.2l1.7 1.5 1.7-1.8"/><path d="M9.5 20c0-2.5 1.1-3.8 2.5-3.8s2.5 1.3 2.5 3.8"/><path d="M12 17.5V20"/>'),
  bath: G('<path d="M3 15.5c2 0 2.5-1.3 4.5-1.3s2.5 1.3 4.5 1.3 2.5-1.3 4.5-1.3 2.5 1.3 4.5 1.3"/><path d="M3 19.5c2 0 2.5-1.3 4.5-1.3s2.5 1.3 4.5 1.3 2.5-1.3 4.5-1.3 2.5 1.3 4.5 1.3"/><path d="M8 11c-1.2-1.3-1.2-2.5 0-3.8s1.2-2.5 0-3.7M12.5 11c-1.2-1.3-1.2-2.5 0-3.8s1.2-2.5 0-3.7M17 11c-1.2-1.3-1.2-2.5 0-3.8s1.2-2.5 0-3.7"/>'),
  stage: G('<path d="M4 19.5a8 8 0 0 1 16 0"/><path d="M1.5 19.5a10.5 10.5 0 0 1 21 0"/><path d="M6.8 19.5a5.2 5.2 0 0 1 10.4 0"/><path d="M10 19.5h4v-2.3h-4z"/><path d="M12 4v3M5.5 6.5l1.5 2.3M18.5 6.5L17 8.8"/>'),
  sculpture: G('<path d="M3 20h18"/><path d="M8 20v-3h8v3"/><circle cx="10" cy="9.5" r="4.5"/><path d="M13.5 16.8L18 5l1.8 11.8"/><path d="M10 14v2.8"/>'),
  loop: G('<path d="M12 4.5c5 0 8.5 2.8 8.5 6.5 0 4.3-4 8.5-8.5 8.5S3.5 15.8 3.5 11.5c0-3.7 3.5-7 8.5-7z"/><path d="M12 8.5c2.6 0 4.5 1.3 4.5 3.2 0 2.2-2.1 4.3-4.5 4.3s-4.5-2.1-4.5-4.3c0-1.9 1.9-3.2 4.5-3.2z" stroke-dasharray="1.5 2.2"/>'),
  generic: G('<circle cx="12" cy="12" r="7.5"/><path d="M12 8v4l2.5 2.5"/>'),
};

export function glyphFor(typeId) {
  const a = ATTR_BY_ID.get(typeId);
  return GLYPHS[a?.glyph] || GLYPHS.generic;
}

// A restrained colour family per kind of ground (the colours are CSS variables, see style.css).
const ATTR_FAMILY = {
  safari: 'land', 'rewilded-reserve': 'land', glasshouse: 'land', 'greenway-loop': 'land', 'sculpture-park': 'land',
  'marine-lagoon': 'water', 'surf-lagoon': 'water', 'thermal-baths': 'water',
  'theme-park': 'show', 'stadium-grounds': 'show', 'quarry-amphitheater': 'show',
  'underground-ski': 'peak', 'dark-sky': 'peak', 'canyon-park': 'peak',
};
export const attractionFamily = (typeId) => ATTR_FAMILY[typeId] || 'land';

// tier: 'far' (a small solid seal), 'mid' (a badge), 'near' (a larger badge). The hit area stays 34 px.
export function attractionIcon(typeId, { active = false, tier = 'near' } = {}) {
  const html = `<span class="attr-marker attr-marker--${tier}${active ? ' attr-marker--active' : ''}" data-type="${typeId}" data-family="${attractionFamily(typeId)}">${glyphFor(typeId)}</span>`;
  return L.divIcon({ html, className: 'attr-icon', iconSize: [34, 34], iconAnchor: [17, 17] });
}

// ---------------------------------------------------------------- helpers

export function canvasToObjectURL(canvas) {
  return new Promise((resolve, reject) => {
    if (!canvas.toBlob) { resolve(canvas.toDataURL('image/png')); return; }
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error('Could not encode the city image.')); return; }
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
}

function revoke(url) { if (url && url.startsWith('blob:')) URL.revokeObjectURL(url); }

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}

function gridBounds(grid) {
  const { west, south, east, north } = grid.bbox;
  return L.latLngBounds([south, west], [north, east]);
}

// Cheap portable blur: downscale then upscale with smoothing (works without ctx.filter).
function softBlur(src, factor) {
  const w = Math.max(1, Math.round(src.width / factor)), h = Math.max(1, Math.round(src.height / factor));
  const small = makeCanvas(w, h);
  const sctx = small.getContext('2d');
  sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(src, 0, 0, w, h);
  return small;
}

// Turns the soft alpha edge of a smoothly upscaled mask into a crisp, rounded outline:
// a -> 1-(1-a^2)^2 a few times (threshold near 0.62), using only compositing, no filters.
// With grow, the two steps swap and the threshold drops to about 0.38, so the shape swells.
function crispAlpha(ctx, n = 3, grow = false) {
  const c = ctx.canvas;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  const a = grow ? 'source-over' : 'destination-in', b = grow ? 'destination-in' : 'source-over';
  for (let k = 0; k < n; k++) {
    ctx.globalCompositeOperation = a; ctx.drawImage(c, 0, 0);
    ctx.globalCompositeOperation = b; ctx.drawImage(c, 0, 0);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- shaded relief

// Shaded relief of a TerrainGrid, used in synthetic mode instead of tiles. Rendered at up to
// 3x grid resolution with bilinear elevation, so the coastline is a curve, not a staircase.
export function hillshadeCanvas(grid, theme = 'day') {
  const P = themeOf(theme);
  const { w, h, elev, water, cellSizeM } = grid;
  let F = 3;
  while (F > 1 && w * h * F * F > 9e6) F--;
  const W = w * F, H = h * F;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const lx = -0.62, ly = -0.5, lz = 0.6; // light from the west-north-west
  const E = (x, y) => { const v = elev[y * w + x]; return v > -1e6 ? v : 0; };
  for (let Y = 0; Y < H; Y++) {
    const fy = (Y + 0.5) / F - 0.5;
    const y0 = Math.max(0, Math.min(h - 1, Math.floor(fy))), y1 = Math.min(h - 1, y0 + 1), ty = Math.max(0, Math.min(1, fy - y0));
    const cs = cellSizeM[y0] || 100;
    for (let X = 0; X < W; X++) {
      const fx = (X + 0.5) / F - 0.5;
      const x0 = Math.max(0, Math.min(w - 1, Math.floor(fx))), x1 = Math.min(w - 1, x0 + 1), tx = Math.max(0, Math.min(1, fx - x0));
      const e00 = E(x0, y0), e10 = E(x1, y0), e01 = E(x0, y1), e11 = E(x1, y1);
      const e = (e00 * (1 - tx) + e10 * tx) * (1 - ty) + (e01 * (1 - tx) + e11 * tx) * ty;
      const wv = (water[y0 * w + x0] * (1 - tx) + water[y0 * w + x1] * tx) * (1 - ty) + (water[y1 * w + x0] * (1 - tx) + water[y1 * w + x1] * tx) * ty;
      const o = (Y * W + X) * 4;
      let col;
      if (wv > 0.5) {
        const depth = Math.sqrt(Math.min(1, Math.max(0, -e / 900)));
        col = mix(P.seaShallow, P.seaDeep, depth);
        if (wv < 0.72) col = mix(col, P.shallows, (0.72 - wv) / 0.22 * 0.9);
        const n = fbm(X * 0.02, Y * 0.02, 5, 2) - 0.5;
        col = [col[0] + n * 10, col[1] + n * 10, col[2] + n * 8];
      } else {
        const ex = ((e10 - e00) * (1 - ty) + (e11 - e01) * ty) / cs;
        const ey = ((e01 - e00) * (1 - tx) + (e11 - e10) * tx) / cs;
        const nx = -ex * 3, ny = -ey * 3, nz = 1;
        let shade = (nx * lx + ny * ly + nz * lz) / Math.hypot(nx, ny, nz);
        shade = Math.max(0, Math.min(1, shade * 1.15));
        const ee = Math.max(0, e);
        if (ee < 300) col = mix(P.landLow, P.landMid, ee / 300);
        else if (ee < 900) col = mix(P.landMid, P.landDry, (ee - 300) / 600);
        else if (ee < 1700) col = mix(P.landDry, P.landRock, (ee - 900) / 800);
        else col = mix(P.landRock, P.landSnow, Math.min(1, (ee - 1700) / 900));
        const n = fbm(X * 0.035, Y * 0.035, 9, 3) - 0.5;
        const k = P.shadeLo + (P.shadeHi - P.shadeLo) * shade + n * 0.07;
        col = [col[0] * k, col[1] * k, col[2] * k];
        if (wv > 0.24) col = mix(col, P.sand, Math.min(1, (wv - 0.24) / 0.2)); // beach
      }
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export class TerrainOverlay {
  constructor(map, grid, theme = 'day') { this.map = map; this.grid = grid; this.theme = theme; this.url = null; this.overlay = null; }
  async add() {
    this.url = await canvasToObjectURL(hillshadeCanvas(this.grid, this.theme));
    this.overlay = L.imageOverlay(this.url, gridBounds(this.grid), { pane: 'terrainPane', interactive: false, className: 'terrain-overlay' });
    this.overlay.addTo(this.map);
    return this;
  }
  async setTheme(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    const url = await canvasToObjectURL(hillshadeCanvas(this.grid, theme));
    if (!this.overlay) { revoke(url); return; }
    this.overlay.setUrl(url);
    revoke(this.url); this.url = url;
  }
  remove() {
    if (this.overlay) this.map.removeLayer(this.overlay);
    revoke(this.url); this.overlay = null; this.url = null;
  }
}

// ---------------------------------------------------------------- city view

// One generated city (one cluster). Owns its overview overlays and the
// per-city caches the detail layer needs.
export class CityView {
  constructor(map, { grid, result, sqftPerPerson = 4500, platefM2 = 2322.6, index = 0, theme = 'day', synthetic = false }) {
    this.map = map; this.grid = grid; this.result = result;
    this.sqftPerPerson = sqftPerPerson; this.platefM2 = platefM2; this.index = index;
    this.theme = theme === 'night' ? 'night' : 'day'; this.synthetic = synthetic;
    this.urls = []; this.overlays = []; this.opacity = 1;
    this.angle = null; this.ground = null; this.roadBoxes = null;
    this.bounds = gridBounds(grid);
    this.maxFloors = Math.max(1, result.stats?.total?.maxFloors || 200);
    // v2 engine fields; all optional so an older result still draws
    this.greenFrac = result.greenFrac || null;
    this.parkClass = result.parkClass || null;
    this.attrId = result.attrId || null;
    this.attractions = Array.isArray(result.attractions) ? result.attractions : [];
    this.parkList = Array.isArray(result.parks) ? result.parks.filter((p) => p && p.name && p.cls >= 3) : [];
  }

  async add() {
    this.prepareRoads();
    await this._makeOverlays();
    this._makeDetailCanvases();
    return this;
  }

  async _makeOverlays() {
    // The raster of roofs, gardens and parks is an image overlay; the city's edge and its
    // roads are drawn on the detail canvas at screen resolution (DetailLayer._drawOverview),
    // so they stay crisp and legible at every overview zoom.
    // From orbit, where a grid cell is smaller than a screen pixel, a second, smoothed copy is
    // shown instead, so the weave of roofs and gardens reads as a tone, not as speckle.
    const city = this.drawCityCanvas();
    const { w, h } = this.result;
    const far = makeCanvas(Math.ceil(w / 3), Math.ceil(h / 3)), fx = far.getContext('2d');
    fx.imageSmoothingEnabled = true; fx.imageSmoothingQuality = 'high';
    fx.drawImage(city, 0, 0, far.width, far.height);
    const [u1, u2] = await Promise.all([canvasToObjectURL(city), canvasToObjectURL(far)]);
    if (this.overlays.length) {
      this.overlays[0].setUrl(u1); this.overlays[1].setUrl(u2);
      for (const u of this.urls) revoke(u);
      this.urls = [u1, u2];
      return;
    }
    this.urls.push(u1, u2);
    const opts = { pane: 'cityPane', interactive: false, opacity: this.opacity };
    this.overlays = [
      L.imageOverlay(u1, this.bounds, { ...opts, className: 'city-overlay' }),
      L.imageOverlay(u2, this.bounds, { ...opts, className: 'city-overlay city-overlay--far' }),
    ];
    for (const o of this.overlays) o.addTo(this.map);
    this.setOverviewVisible(this._ovVisible !== false, this._ovScale);
  }

  _makeDetailCanvases() {
    this.ground = this.drawGroundCanvas();
    this.parks = this.drawParkCanvas();
    this.near = this.drawNearWaterCanvas();
    this.glow = this.theme === 'night' ? this.drawGlowCanvas() : null;
    this.waterMask = this.synthetic ? this.drawWaterMask() : null;
  }

  async setTheme(theme) {
    theme = theme === 'night' ? 'night' : 'day';
    if (theme === this.theme) return;
    this.theme = theme;
    this._makeDetailCanvases();
    if (this.overlays.length) await this._makeOverlays();
  }

  remove() {
    for (const o of this.overlays) this.map.removeLayer(o);
    for (const u of this.urls) revoke(u);
    this.overlays = []; this.urls = [];
    this.ground = this.parks = this.near = this.glow = this.waterMask = null;
    // drop the per-city caches so a re-grow does not keep the old city's memory alive
    this._edge = null; this.chunks = null; this.angle = null; this.roadMask = null; this.roadBoxes = null; this.canals = null; this.roads = null; this._warp = null;
  }

  setOpacity(o) { this.opacity = o; for (const ov of this.overlays) ov.setOpacity(o); }
  // v: overview on or off; s: screen px per grid cell (picks the smoothed copy from orbit)
  setOverviewVisible(v, s = 2) {
    this._ovVisible = v; this._ovScale = s;
    const far = s < 1.3;
    this.overlays.forEach((ov, k) => { const el = ov.getElement(); if (el) el.style.visibility = v && (k === 1) === far ? '' : 'hidden'; });
  }

  // The city's outline as grid-edge segments [x1, y1, x2, y2, ...]: every side of a claimed
  // cell that faces open land or water. Built once per city.
  edgeSegments() {
    if (this._edge) return this._edge;
    const { w, h, kind } = this.result;
    const out = [];
    const open = (x, y) => x < 0 || y < 0 || x >= w || y >= h || !kind[y * w + x] || kind[y * w + x] === 4;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = kind[y * w + x];
      if (!k || k === 4) continue;
      if (open(x, y - 1)) out.push(x, y, x + 1, y);
      if (open(x, y + 1)) out.push(x, y + 1, x + 1, y + 1);
      if (open(x - 1, y)) out.push(x, y, x, y + 1);
      if (open(x + 1, y)) out.push(x + 1, y, x + 1, y + 1);
    }
    return (this._edge = Float32Array.from(out));
  }

    attrGroundOf(i) {
    const a = this.attrId ? this.attractions[this.attrId[i]] : null;
    return ATTR_GROUND[a?.type] || 'park';
  }

  // The city from orbit, at grid resolution.
  drawCityCanvas() {
    return this.theme === 'night' ? this._drawCityNight() : this._drawCityDay();
  }

  // Daylight: warm stone and white roofs threaded with green; parks graded by class.
  // The mix is chosen so that, averaged over many cells from orbit, the city reads as warm
  // ivory against the land, with its downtowns a shade brighter and its villages greener.
  _drawCityDay() {
    const P = DAY;
    const { w, h, kind, floors } = this.result;
    const gfA = this.greenFrac, pc = this.parkClass;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0, n = w * h; i < n; i++) {
      const k = kind[i];
      if (!k) continue;
      const o = i * 4, x = i % w, y = (i / w) | 0;
      let col, a = 255;
      if (k === 1) {
        const t = floorsT(floors[i]);
        const gf = gfA ? gfA[i] / 255 : 0.12;
        const hv = hash2(x, y, 7);
        // a weave of roof and garden: each cell shows as one or the other, in proportion
        const greenShare = Math.max(0.04, Math.min(0.5, 0.06 + 0.95 * gf - 0.14 * t));
        if (hash2(x, y, 17) < greenShare) col = mix(P.ovGreen, P.ovPark[4], hash2(x, y, 19) * 0.5);
        else if (t < 0.36 && hash2(x, y, 23) < 0.3) col = mix(P.ovTile, P.ovStone, hash2(x, y, 29) * 0.5); // tile roofs in the villages
        else col = mix(P.ovStone, P.ovWhite, Math.min(1, 0.05 + 1.05 * t + (hv - 0.5) * 0.3));
        // low sun from the west: a rise in the skyline catches light, a drop falls in shade
        const tw = x > 0 && kind[i - 1] === 1 ? floorsT(floors[i - 1]) : t;
        const rel = Math.max(-0.5, Math.min(0.5, (t - tw) * 2.2));
        const kk = 1 + rel * 0.16 + (hv - 0.5) * 0.04;
        col = [Math.min(255, col[0] * kk), Math.min(255, col[1] * kk), Math.min(255, col[2] * kk)];
      } else if (k === 2 || k === 3) {
        const cls = k === 3 ? 7 : pc ? pc[i] : 0;
        const v = 0.96 + 0.08 * hash2(x, y, 3);
        col = P.ovPark[cls] || P.ovPark[0];
        col = [col[0] * v, col[1] * v, col[2] * v];
      } else if (k === 4) { col = P.bridge; a = 235; }
      else if (k === 5) {
        const v = 0.96 + 0.08 * hash2(x, y, 3);
        col = mix(P.attr[this.attrGroundOf(i)], P.ovPark[3], 0.25);
        col = [col[0] * v, col[1] * v, col[2] * v];
      } else continue;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Night: glowing city lights.
  _drawCityNight() {
    const { w, h, kind, floors, towers, flow } = this.result;
    const base = makeCanvas(w, h);
    const ctx = base.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let i = 0, n = w * h; i < n; i++) {
      const k = kind[i];
      if (!k) continue;
      const o = i * 4, x = i % w, y = (i / w) | 0;
      if (k === 1) {
        // City lights from orbit: dim amber fabric, speckled, brightening to white-hot cores.
        const t = floorsT(floors[i]);
        const hv = hash2(x, y, 7);
        const speck = 0.3 + 0.7 * hv * hv;
        const fl = flow ? Math.min(1, Math.log10(1 + flow[i]) / 3.2) : 0.5;
        const I = (0.12 + 0.88 * Math.pow(t, 1.7)) * (0.45 + 0.35 * speck + 0.45 * fl * fl) * Math.min(1, 0.6 + 0.4 * (towers[i] || 0));
        const [r, g, b] = ramp(0.12 + 0.88 * t * (0.85 + 0.15 * speck));
        d[o] = Math.min(255, r * I * 1.15); d[o + 1] = Math.min(255, g * I * 1.1); d[o + 2] = b * I; d[o + 3] = 255;
      } else if (k === 2 || k === 5) {
        const v = 0.8 + 0.2 * hash2(x, y, 3);
        d[o] = 18 * v; d[o + 1] = (k === 5 ? 54 : 62) * v; d[o + 2] = 40 * v; d[o + 3] = 230;
      } else if (k === 3) {
        d[o] = 46; d[o + 1] = 150; d[o + 2] = 146; d[o + 3] = 230;
      } else if (k === 4) {
        d[o] = 255; d[o + 1] = 214; d[o + 2] = 160; d[o + 3] = 170;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Glow: two blurred, additive copies of the lit cells.
    const out = makeCanvas(w, h);
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
    const wide = softBlur(base, 10), mid = softBlur(base, 3.5);
    octx.globalAlpha = 0.5; octx.drawImage(wide, 0, 0, w, h);
    octx.globalCompositeOperation = 'lighter';
    octx.globalAlpha = 0.35; octx.drawImage(mid, 0, 0, w, h);
    octx.globalAlpha = 1; octx.drawImage(base, 0, 0);
    return out;
  }

  // Detail-view ground: every claimed cell, tinted by land use (upscaled smoothly at draw time).
  drawGroundCanvas() {
    const P = themeOf(this.theme);
    const { w, h, kind, floors } = this.result;
    const gfA = this.greenFrac;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0, N = w * h; i < N; i++) {
      const k = kind[i];
      if (!k || k === 4) continue;
      const o = i * 4, x = i % w, y = (i / w) | 0;
      // parks and attractions get the garden tone here; their own colors come from the park layer
      let m = 0.9;
      if (k === 1) {
        const gf = gfA ? gfA[i] / 255 : 0.12;
        m = 0.66 + 0.8 * gf + (fbm(x * 0.35, y * 0.35, 23, 2) - 0.5) * 0.4 - 0.3 * floorsT(floors[i]);
        m = Math.max(0.3, Math.min(0.96, m));
      }
      const col = mix(P.paving, P.garden, m);
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Parks, promenades and attraction land, colored by class; drawn over the ground with a crisp edge.
  drawParkCanvas() {
    const P = themeOf(this.theme);
    const { w, h, kind } = this.result;
    const pc = this.parkClass;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0, N = w * h; i < N; i++) {
      const k = kind[i];
      if (k !== 2 && k !== 3 && k !== 5) continue;
      const o = i * 4, x = i % w, y = (i / w) | 0;
      let col = k === 5 ? P.attr[this.attrGroundOf(i)] : P.park[k === 3 ? 7 : pc ? pc[i] : 0] || P.park[0];
      const v = 0.94 + 0.12 * fbm(x * 0.6, y * 0.6, 31, 2);
      col = [col[0] * v, col[1] * v, col[2] * v];
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Water within two cells of the city: bright shallows by day, reflected city light by night.
  drawNearWaterCanvas() {
    const P = themeOf(this.theme);
    const { w, h, kind } = this.result;
    const water = this.grid.water;
    const N = w * h;
    const near = new Uint8Array(N), tmp = new Uint8Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let dd = -2; dd <= 2; dd++) { const xx = x + dd; if (xx >= 0 && xx < w && kind[y * w + xx] && kind[y * w + xx] !== 4) { const v = 3 - Math.abs(dd); if (v > m) m = v; } }
      tmp[y * w + x] = m;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let dd = -2; dd <= 2; dd++) { const yy = y + dd; if (yy >= 0 && yy < h) { const v = tmp[yy * w + x] - Math.abs(dd); if (v > m) m = v; } }
      near[y * w + x] = m;
    }
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    const col = P.nearWater, day = this.theme !== 'night';
    for (let i = 0; i < N; i++) {
      if (!water[i] || !near[i] || (kind[i] && kind[i] !== 4)) continue;
      const o = i * 4;
      const a = day ? (near[i] === 3 ? 120 : near[i] === 2 ? 70 : 30) : (near[i] === 3 ? 150 : near[i] === 2 ? 95 : 45);
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Synthetic mode only: the water mask, so the detail view can draw a crisp shoreline.
  drawWaterMask() {
    const { w, h, water } = this.grid;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0, N = w * h; i < N; i++) if (water[i]) { const o = i * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Night only: soft light pooling under the towers (one upscaled drawImage per frame).
  drawGlowCanvas() {
    const { w, h, kind, floors } = this.result;
    const c = makeCanvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    for (let i = 0, n = w * h; i < n; i++) {
      if (kind[i] !== 1) continue;
      const t = floorsT(floors[i]), o = i * 4;
      const a = 0.12 + 0.88 * t * t;
      d[o] = 255 * a; d[o + 1] = (130 + 60 * t) * a; d[o + 2] = (50 + 60 * t) * a; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  prepareRoads() {
    if (this.roads) return;
    const roads = this.roads = (this.result.roads || []).filter((r) => r.pts && r.pts.length >= 4).map((r) => ({ rank: r.rank, pts: warpPts(r.pts) }));
    this.roadBoxes = new Float32Array(roads.length * 4);
    roads.forEach((r, k) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const p = r.pts;
      for (let j = 0; j < p.length; j += 2) {
        if (p[j] < x0) x0 = p[j]; if (p[j] > x1) x1 = p[j];
        if (p[j + 1] < y0) y0 = p[j + 1]; if (p[j + 1] > y1) y1 = p[j + 1];
      }
      this.roadBoxes.set([x0, y0, x1, y1], k * 4);
    });
    this.prepareCanals();
    // Mask at roughly 50 m resolution: towers are not placed on arterials or canals,
    // so the big streets read as open, tree-lined rooms between the blocks.
    const { w, h } = this.result;
    const cell = this.grid.cellSizeM[h >> 1] || 100;
    let f = Math.max(1, Math.min(4, Math.round(cell / 50)));
    while (f > 1 && w * h * f * f > 12e6) f--;
    const W = w * f, Hh = h * f;
    const mask = new Uint8Array(W * Hh);
    const subM = cell / f;
    const burn = (p, halfM) => {
      const rad = Math.max(0, Math.floor(halfM / subM));
      for (let j = 0; j + 3 < p.length; j += 2) {
        const ax = p[j] * f, ay = p[j + 1] * f, bx = p[j + 2] * f, by = p[j + 3] * f;
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
        for (let k = 0; k <= steps; k++) {
          const x = Math.floor(ax + ((bx - ax) * k) / steps), y = Math.floor(ay + ((by - ay) * k) / steps);
          for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < W && yy < Hh) mask[yy * W + xx] = 1;
          }
        }
      }
    };
    for (const r of roads) burn(r.pts, r.rank === 1 ? 30 : r.rank === 2 ? 18 : 8);
    for (const cn of this.canals) burn(cn.pts, 16);
    this.roadMask = mask; this.maskF = f; this.maskW = W; this.maskH = Hh;
  }

  // Canals and rills: short channels that carry the water a few blocks into the city,
  // following the fall line toward the shore. About one per kilometre of waterfront.
  prepareCanals() {
    this.canals = [];
    const { w, h, kind } = this.result;
    const g = this.grid, dW = g.distWater, water = g.water;
    if (!dW) return;
    const cell = g.cellSizeM[h >> 1] || 100;
    const p = Math.min(0.5, (cell * cell) / 8e5);
    const boxes = [];
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const i = y * w + x;
        if (kind[i] !== 1 || dW[i] < 300 || dW[i] > 1200 || hash2(x, y, 61) >= p) continue;
        const pts = [x + 0.5, y + 0.5];
        let cx = x, cy = y, ok = false;
        for (let step = 0; step < 40; step++) {
          let bx = -1, by = -1, bd = dW[cy * w + cx];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const xx = cx + dx, yy = cy + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            const dd = dW[yy * w + xx] - (hash2(xx, yy, 63 + step) * 0.3 * cell);
            if (dd < bd) { bd = dd; bx = xx; by = yy; }
          }
          if (bx < 0) break;
          cx = bx; cy = by;
          const j = cy * w + cx;
          if (water[j]) { pts.push((pts[pts.length - 2] + cx + 0.5) / 2 + (cx + 0.5 - pts[pts.length - 2]) * 0.35, (pts[pts.length - 1] + cy + 0.5) / 2 + (cy + 0.5 - pts[pts.length - 1]) * 0.35); ok = true; break; }
          if (kind[j] === 5) break;
          pts.push(cx + 0.5 + (hash2(cx, cy, 65) - 0.5) * 0.3, cy + 0.5 + (hash2(cx, cy, 66) - 0.5) * 0.3);
        }
        if (!ok || pts.length < 6) continue;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let j = 0; j < pts.length; j += 2) { x0 = Math.min(x0, pts[j]); x1 = Math.max(x1, pts[j]); y0 = Math.min(y0, pts[j + 1]); y1 = Math.max(y1, pts[j + 1]); }
        const wp = warpPts(pts);
        // keep the mouth where the water is
        wp[wp.length - 2] = pts[pts.length - 2]; wp[wp.length - 1] = pts[pts.length - 1];
        this.canals.push({ pts: wp, box: [x0 - 1, y0 - 1, x1 + 1, y1 + 1] });
        boxes.push(x0, y0, x1, y1);
      }
    }
  }

  // ---- the lane fabric
  // The growth tree gives the city its boulevards, avenues and streets. Between them, the
  // local fabric is NOT the tree (its 8-direction links drew long ruled parallels): it is a web
  // of irregular blocks. Block seeds sit on a jittered lattice about RC.blockPitchM apart; each
  // block is the Voronoi cell of its seed, the lanes run along the cell edges (bowed a little,
  // then bent by the same warp as everything else), some edges are only footpaths, and some
  // junctions open into small squares. Towers are packed inside each block, set back from its
  // edges, so a building never stands on a lane. Everything is a pure function of the block's
  // lattice coordinates, so chunks can be built independently and cached.
  blockSetup() {
    if (this.pc) return;
    const cellM = this.grid.cellSizeM[this.result.h >> 1] || 100;
    // lattice pitch in cells: several blocks per cell on coarse grids, several cells per block on fine ones
    this.pc = cellM >= 300 ? 1 / Math.round(cellM / (RC.blockPitchM * 1.2)) : Math.max(1, Math.round(RC.blockPitchM / cellM));
    this.CHB = this.pc >= 1 ? Math.max(2, Math.floor(CH / this.pc)) : CH; // blocks per chunk side
    this.chunkSpan = this.CHB * this.pc;                                   // cells per chunk side
    this.blockM = this.pc * cellM;
  }

  // Seed of block (bx, by), in grid coordinates.
  seedX(bx, by) { return (bx + 0.5 + (hash2(bx, by, 301) - 0.5) * 2 * RC.blockJitter * (0.55 + 0.45 * hash2(bx >> 2, by >> 2, 305))) * this.pc; }
  seedY(bx, by) { return (by + 0.5 + (hash2(bx, by, 302) - 0.5) * 2 * RC.blockJitter * (0.55 + 0.45 * hash2(bx >> 2, by >> 2, 306))) * this.pc; }

  // Voronoi cell of block (bx, by): clips a square by the bisectors with the 24 nearest lattice
  // neighbours. Fills this._poly {n, x[], y[], tag[]} where tag[k] is the neighbour index
  // (0..24, or -1) that edge k (vertex k -> k+1) is shared with.
  blockPoly(bx, by) {
    const P = this._poly || (this._poly = { n: 0, x: new Float64Array(64), y: new Float64Array(64), tag: new Int8Array(64), x2: new Float64Array(64), y2: new Float64Array(64), tag2: new Int8Array(64) });
    const sx = this.seedX(bx, by), sy = this.seedY(bx, by), R = 2.4 * this.pc;
    let n = 4;
    P.x[0] = sx - R; P.y[0] = sy - R; P.x[1] = sx + R; P.y[1] = sy - R; P.x[2] = sx + R; P.y[2] = sy + R; P.x[3] = sx - R; P.y[3] = sy + R;
    P.tag[0] = P.tag[1] = P.tag[2] = P.tag[3] = -1;
    let px = P.x, py = P.y, pt = P.tag, qx = P.x2, qy = P.y2, qt = P.tag2;
    for (let q = 0; q < 25 && n >= 3; q++) {
      if (q === 12) continue;
      const nbx = bx + (q % 5) - 2, nby = by + ((q / 5) | 0) - 2;
      const ox = this.seedX(nbx, nby), oy = this.seedY(nbx, nby);
      const nx = ox - sx, ny = oy - sy, d = (nx * (sx + ox) + ny * (sy + oy)) / 2; // inside: nx*x + ny*y <= d
      let any = false;
      for (let k = 0; k < n; k++) if (nx * px[k] + ny * py[k] > d) { any = true; break; }
      if (!any) continue;
      let m = 0;
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n;
        const a = nx * px[k] + ny * py[k] - d, b = nx * px[k2] + ny * py[k2] - d;
        if (a <= 0) {
          qx[m] = px[k]; qy[m] = py[k]; qt[m] = pt[k]; m++;
          if (b > 0) { const t = a / (a - b); qx[m] = px[k] + (px[k2] - px[k]) * t; qy[m] = py[k] + (py[k2] - py[k]) * t; qt[m] = q; m++; }
        } else if (b <= 0) { const t = a / (a - b); qx[m] = px[k] + (px[k2] - px[k]) * t; qy[m] = py[k] + (py[k2] - py[k]) * t; qt[m] = pt[k]; m++; }
      }
      n = m;
      let t = px; px = qx; qx = t; t = py; py = qy; qy = t; t = pt; pt = qt; qt = t;
    }
    if (px !== P.x) { P.x.set(px.subarray(0, n)); P.y.set(py.subarray(0, n)); P.tag.set(pt.subarray(0, n)); }
    P.n = n; P.sx = sx; P.sy = sy;
    return P;
  }

  // Is this cell on the rim of the city (open country within two cells)?
  isEdge(x, y) {
    const { w, h, kind } = this.result, water = this.grid.water;
    for (let d = 1; d <= 2; d++) {
      for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (!kind[j] && !water[j]) return true;
      }
    }
    return false;
  }

  // ---- cached layout, per chunk of CHB x CHB blocks (grid coords + meters, zoom independent)
  // Tower record (TREC floats): gx, gy, angle, halfU m, halfV m, floors, type, podium half m,
  //   podium floors, seed, material (0 limestone, 1 timber, 2 white), roof (0 green, 1 PV, 2 white garden, 3 tile)
  //   type 0 = terraced tower, 1 = slender tower on a garden podium, 2 = low slab, 3 = round tower
  // Open record (OREC floats): gx, gy, angle, half m, type, seed
  //   type 0 = paved square, 1 = pocket park, 2 = orchard, 3 = allotments, 4 = garden court
  // Bridge record (BREC floats): gx1, gy1, gx2, gy2, floors (deck height)
  // Lane records (variable): type (0 lane, 1 footpath, 2 park path), point count n, then n x (gx, gy)
  // Junction squares (4 floats): gx, gy, radius m, seed
  getChunk(cx, cy) {
    const key = cy * 65536 + cx;
    const cache = this.chunks || (this.chunks = new Map());
    let ch = cache.get(key);
    if (ch) { cache.delete(key); cache.set(key, ch); return ch; }
    ch = this.buildChunk(cx, cy);
    cache.set(key, ch);
    if (cache.size > CHUNK_CACHE) cache.delete(cache.keys().next().value);
    return ch;
  }

  buildChunk(cx, cy) {
    this.blockSetup();
    const r = this.result, g = this.grid, w = r.w, h = r.h;
    const { kind, floors, towers } = r;
    const hvA = r.hvar, gfA = this.greenFrac;
    const T = [], O = [], B = [], LN = [], SQ = [];
    const mask = this.roadMask, mf = this.maskF, mW = this.maskW, mH = this.maskH;
    const pc = this.pc, CHB = this.CHB;
    const midY = Math.max(0, Math.min(h - 1, Math.floor((cy + 0.5) * this.chunkSpan)));
    const cellM = g.cellSizeM[midY];
    const kindAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : kind[(y | 0) * w + (x | 0)]);
    const before = (ax, ay, bx, by) => ay < by || (ay === by && ax < bx); // lattice order: who draws a shared edge
    const ord = this._ordBuf || (this._ordBuf = new Float64Array(512));
    const cX = this._cX || (this._cX = new Float32Array(512)), cY = this._cY || (this._cY = new Float32Array(512));
    const cI = this._cI || (this._cI = new Int32Array(512)), cT = this._cT || (this._cT = new Int32Array(512));
    const plN = new Float64Array(16), plM = new Float64Array(16), plD = new Float64Array(16);
    for (let by = cy * CHB; by < (cy + 1) * CHB; by++) {
      for (let bx = cx * CHB; bx < (cx + 1) * CHB; bx++) {
        const s0x = this.seedX(bx, by), s0y = this.seedY(bx, by);
        if (s0x < -pc || s0y < -pc || s0x > w + pc || s0y > h + pc) continue;
        // nothing of the city within reach of this block: skip
        let near = 0;
        for (let q = 0; q < 9 && !near; q++) { const k = kindAt(s0x + ((q % 3) - 1) * pc * 0.75, s0y + (((q / 3) | 0) - 1) * pc * 0.75); if (k && k !== 4) near = 1; }
        if (!near) continue;
        const poly = this.blockPoly(bx, by), n = poly.n;
        if (n < 3) continue;
        const X = poly.x, Y = poly.y, tag = poly.tag;
        const bseed = ((by * 7919 + bx) * 31) >>> 0;
        // ---- lanes along the edges this block owns; squares at the junctions it owns
        let longest = 0, ang = 0, area = 0, gcx = 0, gcy = 0, np = 0;
        for (let k = 0; k < n; k++) {
          const k2 = (k + 1) % n;
          const ax = X[k], ay = Y[k], ex = X[k2] - ax, ey = Y[k2] - ay;
          const cr = ax * Y[k2] - X[k2] * ay;
          area += cr; gcx += (ax + X[k2]) * cr; gcy += (ay + Y[k2]) * cr;
          const len = Math.hypot(ex, ey);
          if (len < 1e-6) continue;
          if (np < 16) { plN[np] = ey / len; plM[np] = -ex / len; plD[np] = (ey / len) * ax + (-ex / len) * ay; np++; }
          const t = tag[k];
          if (t < 0) continue;
          if (len > longest) { longest = len; ang = Math.atan2(ey, ex); }
          const nbx = bx + (t % 5) - 2, nby = by + ((t / 5) | 0) - 2;
          if (before(bx, by, nbx, nby) && len > 0.12 * pc) {
            const km = kindAt(ax + ex / 2, ay + ey / 2);
            const he = hash2(bx * 5 + (t % 5), by * 5 + ((t / 5) | 0), 311);
            let type = -1;
            if (km === 1) type = he < RC.walkShare ? 1 : he > 1 - RC.openShare ? -1 : 0;
            else if (km === 2 || km === 3 || km === 5) type = he < 0.5 ? 2 : -1;
            if (type >= 0) {
              const nseg = Math.max(2, Math.min(7, Math.ceil(len / 0.34)));
              const bow = (hash2(bx * 5 + (t % 5), by * 5 + ((t / 5) | 0), 312) - 0.5) * 0.09 * len;
              LN.push(type, nseg + 1);
              for (let q = 0; q <= nseg; q++) {
                const u = q / nseg, bo = bow * Math.sin(Math.PI * u);
                const ux = ax + ex * u - (ey / len) * bo, uy = ay + ey * u + (ex / len) * bo;
                LN.push(warpX(ux, uy), warpY(ux, uy));
              }
            }
          }
          // junction at vertex k: shared with the neighbours across edge k-1 and edge k
          const tp = tag[(k + n - 1) % n];
          if (tp >= 0) {
            const pbx = bx + (tp % 5) - 2, pby = by + ((tp / 5) | 0) - 2;
            if (before(bx, by, nbx, nby) && before(bx, by, pbx, pby) && kindAt(ax, ay) === 1 && kindAt(ax + 0.2, ay) === 1 && kindAt(ax - 0.2, ay) === 1) {
              const hq = hash2(bx * 25 + tp, by * 25 + t, 313);
              if (hq < RC.squareShare) SQ.push(warpX(ax, ay), warpY(ax, ay), 11 + 9 * hash2(bx * 25 + tp, by * 25 + t, 314), (bseed + k * 131) >>> 0);
            }
          }
        }
        area *= 0.5;
        if (Math.abs(area) < 1e-6) continue;
        gcx /= 6 * area; gcy /= 6 * area;
        area = Math.abs(area);
        // ---- how many towers this block holds: the engine's towers per cell, summed over the block
        let E = 0, gfS = 0, urb = 0, FS = 0;
        {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (let k = 0; k < n; k++) { if (X[k] < x0) x0 = X[k]; if (X[k] > x1) x1 = X[k]; if (Y[k] < y0) y0 = Y[k]; if (Y[k] > y1) y1 = Y[k]; }
          const NS = 6, dx = (x1 - x0) / NS, dy = (y1 - y0) / NS;
          for (let a = 0; a < NS; a++) for (let b = 0; b < NS; b++) {
            const qx = x0 + (a + 0.5) * dx, qy = y0 + (b + 0.5) * dy;
            let inside = true;
            for (let k = 0; k < np && inside; k++) { const sd = plN[k] * qx + plM[k] * qy - plD[k], sc = plN[k] * gcx + plM[k] * gcy - plD[k]; if (sd * sc < 0) inside = false; }
            if (!inside || qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
            const i = (qy | 0) * w + (qx | 0);
            if (kind[i] !== 1) continue;
            E += towers[i] * dx * dy; urb += dx * dy;
            gfS += (gfA ? gfA[i] / 255 : 0.12) * dx * dy; FS += floors[i] * dx * dy;
          }
        }
        if (urb < 0.04 * area) continue;
        const gf = gfS / urb, Fm = FS / urb;
        let N = Math.floor(E);
        if (hash2(bx, by, 21) < E - N) N++;
        N = Math.min(N, 120);
        const edge = Fm < 30 && this.isEdge(Math.max(0, Math.min(w - 1, s0x | 0)), Math.max(0, Math.min(h - 1, s0y | 0)));
        const greenType = (hs) => (edge ? (hs < 0.6 ? 2 : 3) : 1);
        // Slots on a grid aligned with the block's longest side; spare slots become pocket
        // parks (the greenFrac share), squares and courts.
        let slots = Math.max(1, N + (N >= 3 ? 1 : 0), Math.round(N / Math.max(0.4, 1 - gf - 0.07)));
        slots = Math.min(slots, 160);
        const nGreen = Math.min(slots - N, Math.max(gf > 0.03 ? 1 : 0, Math.round(gf * slots)));
        const ca = Math.cos(ang), sa = Math.sin(ang);
        // pitch: what fits the slots, but never wider than a reference lot, so roomy blocks get
        // extra slots (gardens and courts) instead of bare lawn
        let p = Math.min(Math.sqrt(urb / slots) * 0.98, 92 / cellM), nc = 0, marg = 0;
        const reach = Math.sqrt(area) * 1.6;
        const sgn = [];
        for (let k = 0; k < np; k++) sgn[k] = plN[k] * gcx + plM[k] * gcy - plD[k] <= 0 ? 1 : -1;
        for (let it = 0; it < 12; it++) {
          marg = (8 + 0.34 * p * cellM) / cellM; // half a lane, a verge, and half a building
          const R = Math.ceil(reach / p);
          nc = 0;
          for (let iv = -R; iv < R && nc < 500; iv++) for (let iu = -R; iu < R && nc < 500; iu++) {
            const u = (iu + 0.5) * p, v = (iv + 0.5) * p;
            const qx = gcx + u * ca - v * sa, qy = gcy + u * sa + v * ca;
            let ok = true;
            for (let k = 0; k < np; k++) if ((plD[k] - plN[k] * qx - plM[k] * qy) * sgn[k] < marg) { ok = false; break; }
            if (!ok || qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
            const i = (qy | 0) * w + (qx | 0);
            if (kind[i] !== 1) continue;
            cX[nc] = qx; cY[nc] = qy; cI[nc] = i; cT[nc] = (iv + 64) * 128 + (iu + 64); nc++;
          }
          if (nc >= slots || p * cellM < 46) break;
          p *= 0.92;
        }
        if (!nc) continue;
        for (let k = 0; k < nc; k++) ord[k] = Math.floor(hash2(bseed, cT[k], 41) * 1e6) * 512 + k;
        const os = ord.subarray(0, nc).sort();
        const pitch = p * cellM;
        // district character: one dominant material per neighborhood, with exceptions
        const dn = fbm(s0x * 0.05 + 9.3, s0y * 0.05 - 3.1, 91, 2);
        const dom = dn < 0.44 ? 0 : dn < 0.56 ? 2 : 1;
        const placedAt = new Map();
        const nT = Math.min(N, nc), nSlots = Math.min(slots, nc);
        for (let q = 0; q < nc; q++) {
          const k = os[q] % 512, slot = cT[k], i = cI[k];
          const jx = (hash2(bseed, slot, 31) - 0.5) * 0.14 * p, jy = (hash2(bseed, slot, 32) - 0.5) * 0.14 * p;
          const ux = cX[k] + jx, uy = cY[k] + jy;
          const gx = warpX(ux, uy), gy = warpY(ux, uy);
          // nothing stands on a boulevard, an avenue or a canal
          if (mask) { const mx = Math.floor(gx * mf), my = Math.floor(gy * mf); if (mx >= 0 && my >= 0 && mx < mW && my < mH && mask[my * mW + mx]) continue; }
          const hs = hash2(bseed, slot, 43);
          const F = floors[i];
          if (q >= nT) {
            const kk = q - nT;
            if (q >= nSlots && hs > 0.72) continue; // a little open lawn
            const type = kk < nGreen || (q >= nSlots && hs < 0.4) ? greenType(hs * 2.5 % 1) : hs < (F > 50 ? 0.6 : 0.3) ? 0 : 4;
            O.push(gx, gy, ang, pitch * (type === 0 ? 0.34 : 0.46 + 0.1 * hash2(bseed, slot, 44)), type, (bseed + slot) >>> 0);
            continue;
          }
          // this tower's height: the cell's mean with a right-skewed spread (a few tall among shorter)
          const spread = hvA ? hvA[i] / 255 : 0.35;
          const e = -Math.log(1 - 0.999 * hash2(bseed, slot, 35));
          const f = Math.max(4, Math.min(MAX_TOWER_FLOORS, F * Math.max(0.3, 1 + spread * 1.15 * (e - 1))));
          const hb = hash2(bseed, slot, 34), ht = hash2(bseed, slot, 33);
          let type, hu, hvv, pod = 0, podF = 0, a = ang + (hash2(bseed, slot, 38) - 0.5) * 0.22;
          if (f >= 70) type = ht < 0.62 ? 1 : 0;
          else if (f < 9) type = 2;
          else if (f < 20) type = ht < 0.42 ? 2 : ht < 0.86 ? 0 : 3;
          else type = ht < 0.82 ? 0 : ht < 0.93 ? 3 : 1;
          if (type === 1) {
            hu = hvv = 0.5 * PLATE_SIDE_M * (0.84 + 0.14 * hb);
            pod = 0.5 * PLATE_SIDE_M * (1.4 + 0.4 * hash2(bseed, slot, 36));
            podF = 3 + Math.floor(4 * hash2(bseed, slot, 37));
          } else if (type === 2) {
            hu = 0.5 * PLATE_SIDE_M * (1.45 + 0.4 * hb); hvv = 0.5 * PLATE_SIDE_M * (0.6 + 0.14 * hb);
            if (ht > 0.7) a += Math.PI / 2;
          } else if (type === 3) {
            hu = hvv = 0.5 * PLATE_SIDE_M * (1.0 + 0.2 * hb);
          } else {
            hu = 0.5 * PLATE_SIDE_M * (0.95 + 0.3 * hb); hvv = 0.5 * PLATE_SIDE_M * (0.95 + 0.3 * hash2(bseed, slot, 39));
            if (ht < 0.1) a += 0.785;
          }
          hu = Math.min(hu, 0.46 * pitch); hvv = Math.min(hvv, 0.46 * pitch);
          pod = Math.min(pod, 0.49 * pitch);
          let mat = hash2(bseed, slot, 51) < 0.64 ? dom : Math.floor(hash2(bseed, slot, 52) * 3);
          if (f >= 70 && mat === 1) mat = 2;
          const hr = hash2(bseed, slot, 53);
          const roof = type === 2 ? (hr < 0.42 ? 0 : hr < 0.74 ? 3 : 1) : hr < 0.5 ? 0 : hr < 0.8 ? 1 : 2;
          placedAt.set(slot, T.length / TREC);
          T.push(gx, gy, a, hu, hvv, f, type, pod, podF, (bseed + slot) >>> 0, mat, roof);
          // some low blocks grow a wing and wrap a court (an L in plan)
          if (type === 2 && hash2(bseed, slot, 54) < 0.5 && pitch > hu * 2.1) {
            const sg = hash2(bseed, slot, 55) < 0.5 ? 1 : -1, end = hash2(bseed, slot, 56) < 0.5 ? 1 : -1;
            const wl = hvv * (1.0 + 0.6 * hash2(bseed, slot, 60)), ww = hvv * 0.9;
            const du = end * (hu - ww) / cellM, dv = sg * (hvv + wl) / cellM;
            const cA = Math.cos(a), sA = Math.sin(a);
            T.push(gx + du * cA - dv * sA, gy + du * sA + dv * cA, a, ww, wl, Math.max(4, f - (hash2(bseed, slot, 62) < 0.4 ? 1 : 0)), 2, 0, 0, (bseed + slot + 7) >>> 0, mat, roof === 1 ? 0 : roof);
          }
        }
        // sky bridges between some neighboring towers of similar height
        if (nT >= 2) {
          for (const [slot, ta] of placedAt) {
            if (hash2(bseed, slot, 57) > 0.2) continue;
            const tb = placedAt.get(hash2(bseed, slot, 58) < 0.6 ? slot + 1 : slot + 128);
            if (tb === undefined) continue;
            const A = ta * TREC, Bq = tb * TREC;
            const fa = T[A + 5], fb = T[Bq + 5];
            if (fa < 14 || fb < 14 || T[A + 6] === 2 || T[Bq + 6] === 2) continue;
            const distM = Math.hypot(T[A] - T[Bq], T[A + 1] - T[Bq + 1]) * cellM;
            if (distM > 150) continue;
            B.push(T[A], T[A + 1], T[Bq], T[Bq + 1], Math.min(fa, fb) * (0.42 + 0.3 * hash2(bseed, slot, 59)));
          }
        }
      }
    }
    return { t: Float32Array.from(T), o: Float32Array.from(O), b: Float32Array.from(B), l: Float32Array.from(LN), q: Float32Array.from(SQ), n: T.length / TREC, cellM };
  }

  cellIndexAt(latlng) {
    const { gx, gy } = lonLatToGrid(this.grid, latlng.lng, latlng.lat);
    const x = Math.floor(gx), y = Math.floor(gy);
    if (x < 0 || y < 0 || x >= this.grid.w || y >= this.grid.h) return -1;
    return y * this.grid.w + x;
  }

  attractionLatLng(a) {
    const ll = gridToLonLat(this.grid, a.gx, a.gy);
    return L.latLng(ll.lat, ll.lon);
  }

  // Data for the click inspector.
  cellInfo(latlng) {
    const i = this.cellIndexAt(latlng);
    if (i < 0) return null;
    const r = this.result, g = this.grid;
    const x = i % g.w, y = (i / g.w) | 0;
    const kind = r.kind[i];
    const info = {
      kind, owner: r.owner[i], elev: g.elev[i], distWater: g.distWater ? g.distWater[i] : NaN,
      water: g.water[i] === 1, floors: 0, towers: 0, people: 0, district: null, cellKm2: (g.cellSizeM[y] ** 2) / 1e6,
      greenFrac: null, parkClass: null, attraction: null,
    };
    if (kind === 1) {
      info.floors = r.floors[i];
      info.towers = r.towers[i];
      info.people = (r.towers[i] * r.floors[i] * this.platefM2) / (this.sqftPerPerson * M2_PER_SQFT);
      if (this.greenFrac) info.greenFrac = this.greenFrac[i] / 255;
    }
    if ((kind === 2 || kind === 3) && this.parkClass) info.parkClass = PARK_CLASS_IDS[this.parkClass[i]] || null;
    if (kind === 5 && this.attrId && this.attrId[i] >= 0) info.attraction = this.attractions[this.attrId[i]] || null;
    if (r.owner[i] >= 0 && r.districts && r.districts.length) {
      let best = null, bd = Infinity;
      for (const dd of r.districts) {
        if (dd.source !== r.owner[i]) continue;
        const dist = (dd.gx - x) ** 2 + (dd.gy - y) ** 2;
        if (dist < bd) { bd = dist; best = dd; }
      }
      info.district = best ? best.name : null;
    }
    return info;
  }
}

// ---------------------------------------------------------------- facades and motifs

const NC = 8; // night: height classes, so tall clusters glow whiter
const classOf = (f) => Math.min(NC - 1, (floorsT(f) * NC) | 0);
const PAT = 60;

// Night facade: dark glass with lit windows. Taller classes get denser, whiter windows.
function makeNightFacade(t, side, seed) {
  const c = makeCanvas(PAT, PAT), ctx = c.getContext('2d');
  const [r, g, b] = ramp(0.2 + 0.8 * t);
  const base = side ? [8, 9, 16] : [13, 14, 24];
  const m = side ? 0.02 + 0.12 * t * t : 0.04 + 0.26 * t * t;
  ctx.fillStyle = rgb(mix(base, [r, g, b], m));
  ctx.fillRect(0, 0, PAT, PAT);
  const lit = (side ? 0.14 : 0.24) + 0.46 * t;
  const warm = ['255,196,128', '255,224,180', '255,170,92', '255,242,222', '210,226,255'];
  for (let y = 0; y < PAT; y += 3) {
    const rowLit = hash2(y, side, seed) < 0.72 ? 1 : 0.2; // whole floors lit or dark together
    for (let x = 0; x < PAT; x += 3) {
      const hv = hash2(x, y, seed + side * 7);
      if (hv > lit * rowLit) continue;
      const col = warm[(hash2(x, y, seed + 3) * (t > 0.55 ? 5 : 3)) | 0];
      const a = (side ? 0.45 : 0.72) + 0.25 * hash2(x, y, seed + 5);
      ctx.fillStyle = `rgba(${col},${a.toFixed(2)})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }
  return c;
}

// Day facade: stone, timber or white render with quiet window bands and planted balconies.
function makeDayFacade(mat, side, seed) {
  const P = DAY;
  const c = makeCanvas(PAT, PAT), ctx = c.getContext('2d');
  const base = P.mats[mat][side];
  ctx.fillStyle = rgb(base);
  ctx.fillRect(0, 0, PAT, PAT);
  for (let y = 1; y < PAT; y += 3) {
    for (let x = 0; x < PAT; x += 5) {
      const hv = hash2(x, y, seed);
      if (hv < 0.1) continue; // blank bay
      if (hv > 0.9) { ctx.fillStyle = rgba(mix(P.treeLite, P.treeDark, hash2(x, y, seed + 2)), 0.9); ctx.fillRect(x, y, 4, 1); continue; } // planter
      ctx.fillStyle = rgba(P.glass, (side ? 0.5 : 0.4) + 0.2 * hv);
      ctx.fillRect(x, y, 4, 1);
    }
  }
  // a soft vertical grain so tall faces are not flat
  for (let x = 0; x < PAT; x += 5) { ctx.fillStyle = rgba(side ? [0, 0, 0] : [255, 255, 255], 0.035 + 0.03 * hash2(x, 1, seed)); ctx.fillRect(x + 4, 0, 1, PAT); }
  return c;
}
let FACADES = null;
function facadeCanvases() {
  if (FACADES) return FACADES;
  FACADES = { day: [], night: [] };
  for (let m = 0; m < 3; m++) FACADES.day.push([makeDayFacade(m, 0, 301 + m), makeDayFacade(m, 1, 401 + m)]);
  for (let k = 0; k < NC; k++) FACADES.night.push([makeNightFacade(k / (NC - 1), 0, 101 + k), makeNightFacade(k / (NC - 1), 1, 201 + k)]);
  return FACADES;
}
// flat face colors for towers too small to texture
const NIGHT_FLAT = [];
for (let k = 0; k < NC; k++) {
  const t = k / (NC - 1), c = ramp(0.25 + 0.75 * t);
  NIGHT_FLAT.push([mixc([16, 17, 26], c, 0.12 + 0.55 * t * t), mixc([9, 10, 18], c, 0.06 + 0.3 * t * t)]);
}
const DAY_FLAT = DAY.mats.map((m) => [rgb(m[0]), rgb(m[1])]);

const SHADOW_SCALE = 0.5;
const MASK_SCALE = 0.34; // land masks: a third of the resolution is plenty for a soft, rounded edge
const TAU = Math.PI * 2;

// A closed, hand-drawn-looking blob.
function blob(p, x, y, r, seed, n = 9, wob = 0.22, squash = 0.86, rot = 0) {
  let px = 0, py = 0, fx = 0, fy = 0, lx = 0, ly = 0;
  for (let k = 0; k <= n; k++) {
    const kk = k % n, a = rot + (kk / n) * TAU, rr = r * (1 - wob + 2 * wob * hash2(seed, kk, 3));
    const qx = x + Math.cos(a) * rr, qy = y + Math.sin(a) * rr * squash;
    if (k === 0) { fx = qx; fy = qy; } else {
      const mx = (px + qx) / 2, my = (py + qy) / 2;
      if (k === 1) { p.moveTo(mx, my); lx = mx; ly = my; } else p.quadraticCurveTo(px, py, mx, my);
    }
    px = qx; py = qy;
  }
  // close through the first point
  const a1 = rot + (1 / n) * TAU, r1 = r * (1 - wob + 2 * wob * hash2(seed, 1, 3));
  const sx = x + Math.cos(a1) * r1, sy = y + Math.sin(a1) * r1 * squash;
  p.quadraticCurveTo(fx, fy, (fx + sx) / 2, (fy + sy) / 2);
  p.closePath();
}

function fillPath(ctx, color, build) { const p = new Path2D(); build(p); ctx.fillStyle = color; ctx.fill(p); }
function strokePath(ctx, color, width, build, dash) {
  const p = new Path2D(); build(p);
  ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.stroke(p);
  if (dash) ctx.setLineDash([]);
}
function pond(ctx, P, x, y, r, seed) {
  fillPath(ctx, rgb(P.sand), (p) => blob(p, x, y, r * 1.16, seed, 9, 0.2));
  fillPath(ctx, rgb(P.waterEdge), (p) => blob(p, x, y, r * 1.04, seed, 9, 0.2));
  fillPath(ctx, rgb(P.water), (p) => blob(p, x, y, r * 0.84, seed, 9, 0.2));
}
function roofs(ctx, P, x, y, r, seed, n, colors) {
  for (let k = 0; k < n; k++) {
    const a = hash2(seed, k, 5) * TAU, d = r * Math.sqrt(hash2(seed, k, 6));
    const w = Math.max(1.5, r * (0.16 + 0.12 * hash2(seed, k, 7))), hh = w * 0.62;
    const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d * 0.8;
    if (P.treeShadow) { ctx.fillStyle = P.treeShadow; ctx.fillRect(cx - w / 2 + 1.2, cy - hh / 2 + 1.2, w, hh); }
    ctx.fillStyle = rgb(colors[(hash2(seed, k, 8) * colors.length) | 0]);
    ctx.fillRect(cx - w / 2, cy - hh / 2, w, hh);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(cx - w / 2, cy - hh / 2, w, hh * 0.45);
  }
}

// The landmark of one attraction, drawn at its centroid. R = radius (px) of a circle with the
// attraction's footprint area. Purely illustrative; land accounting is the engine's.
function drawMotif(ctx, P, type, X, Y, R, seed) {
  const A = ATTR_BY_ID.get(type);
  const glyph = A ? A.glyph : '';
  const lw = Math.max(1, Math.min(3.2, R * 0.03));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const warmRoofs = [P.accent, P.roofs[3], P.roofs[2], P.mats ? P.mats[1][0] : P.accent];
  switch (glyph) {
    case 'zoo':
    case 'reserve': {
      const n = glyph === 'reserve' ? 7 : 3;
      for (let k = 0; k < n; k++) {
        const a = hash2(seed, k, 11) * TAU, d = R * (0.25 + 0.55 * hash2(seed, k, 12));
        pond(ctx, P, X + Math.cos(a) * d, Y + Math.sin(a) * d * 0.8, R * (0.07 + 0.09 * hash2(seed, k, 13)), seed + k);
      }
      strokePath(ctx, rgb(P.path), lw, (p) => blob(p, X, Y, R * 0.62, seed + 40, 11, 0.3), glyph === 'reserve' ? [lw * 2, lw * 2.5] : null);
      if (glyph === 'zoo') roofs(ctx, P, X, Y + R * 0.1, R * 0.14, seed, 5, warmRoofs);
      break;
    }
    case 'coaster': {
      pond(ctx, P, X + R * 0.05, Y, R * 0.3, seed);
      strokePath(ctx, rgb(P.path), lw * 1.6, (p) => blob(p, X, Y, R * 0.55, seed + 2, 12, 0.12));
      for (let k = 0; k < 4; k++) {
        const a = 0.6 + (k / 4) * TAU + hash2(seed, k, 21) * 0.5;
        roofs(ctx, P, X + Math.cos(a) * R * 0.66, Y + Math.sin(a) * R * 0.56, R * 0.16, seed + k * 7, 7, P.awning);
      }
      // a ribbon of coaster track and a wheel
      const tx = X - R * 0.42, ty = Y - R * 0.3;
      strokePath(ctx, rgb(P.sill), lw * 2.2, (p) => blob(p, tx, ty, R * 0.2, seed + 9, 7, 0.45, 0.7));
      strokePath(ctx, rgb(P.accent), lw * 1.1, (p) => blob(p, tx, ty, R * 0.2, seed + 9, 7, 0.45, 0.7));
      const wx = X + R * 0.46, wy = Y - R * 0.34, wr = Math.max(2, R * 0.1);
      strokePath(ctx, rgb(P.sill), lw * 1.2, (p) => { p.arc(wx, wy, wr, 0, TAU); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; p.moveTo(wx - Math.cos(a) * wr, wy - Math.sin(a) * wr); p.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr); } });
      break;
    }
    case 'glasshouse': {
      for (const rr of [0.78, 0.52]) strokePath(ctx, rgb(P.path), lw, (p) => p.ellipse(X, Y, R * rr, R * rr * 0.8, 0, 0, TAU));
      strokePath(ctx, rgb(P.path), lw, (p) => { p.moveTo(X - R * 0.78, Y); p.lineTo(X + R * 0.78, Y); p.moveTo(X, Y - R * 0.62); p.lineTo(X, Y + R * 0.62); });
      const domes = [[0, -0.04, 0.3], [-0.4, 0.14, 0.19], [0.4, 0.12, 0.21]];
      for (const [dx, dy, dr] of domes) {
        const cx = X + dx * R, cy = Y + dy * R, r = dr * R;
        if (P.treeShadow) fillPath(ctx, P.treeShadow, (p) => p.ellipse(cx + r * 0.25, cy + r * 0.2, r, r * 0.86, 0, 0, TAU));
        fillPath(ctx, rgb(P.glassDome), (p) => p.ellipse(cx, cy, r, r * 0.86, 0, 0, TAU));
        strokePath(ctx, rgba(P.glassHi, 0.9), Math.max(0.7, lw * 0.6), (p) => {
          p.ellipse(cx, cy, r, r * 0.86, 0, 0, TAU);
          p.moveTo(cx - r, cy); p.quadraticCurveTo(cx, cy - r * 0.5, cx + r, cy);
          p.moveTo(cx, cy - r * 0.86); p.quadraticCurveTo(cx - r * 0.4, cy, cx, cy + r * 0.86);
          p.moveTo(cx, cy - r * 0.86); p.quadraticCurveTo(cx + r * 0.4, cy, cx, cy + r * 0.86);
        });
        fillPath(ctx, rgba(P.glassHi, 0.55), (p) => p.ellipse(cx - r * 0.3, cy - r * 0.32, r * 0.3, r * 0.16, -0.5, 0, TAU));
      }
      break;
    }
    case 'aquarium':
    case 'wave': {
      const surf = glyph === 'wave';
      fillPath(ctx, rgb(P.sand), (p) => blob(p, X, Y, R * 0.86, seed, 10, 0.16, 0.7));
      fillPath(ctx, rgb(P.waterEdge), (p) => blob(p, X - R * 0.06, Y, R * 0.7, seed + 1, 10, 0.16, 0.66));
      fillPath(ctx, rgb(P.water), (p) => blob(p, X - R * 0.1, Y, R * 0.56, seed + 1, 10, 0.16, 0.64));
      if (surf) {
        strokePath(ctx, rgba(P.foam, 0.95), Math.max(0.8, lw * 0.8), (p) => {
          for (let k = 0; k < 4; k++) { const wx = X - R * (0.5 - k * 0.14); p.moveTo(wx, Y - R * 0.22); p.quadraticCurveTo(wx + R * 0.1, Y, wx, Y + R * 0.22); }
        });
        roofs(ctx, P, X + R * 0.62, Y + R * 0.05, R * 0.16, seed, 9, P.awning);
      } else {
        // reef patches and the deep-water halls
        for (let k = 0; k < 5; k++) fillPath(ctx, rgba(P.waterEdge, 0.8), (p) => blob(p, X - R * 0.1 + (hash2(seed, k, 31) - 0.5) * R * 0.7, Y + (hash2(seed, k, 32) - 0.5) * R * 0.4, R * 0.06, seed + k, 7, 0.3));
        for (const [dx, dy, rr] of [[0.58, -0.2, 0.2], [0.66, 0.16, 0.15]]) {
          if (P.treeShadow) fillPath(ctx, P.treeShadow, (p) => p.ellipse(X + dx * R + 2, Y + dy * R + 2, rr * R, rr * R * 0.62, 0.3, 0, TAU));
          fillPath(ctx, rgb(P.roofs[2]), (p) => p.ellipse(X + dx * R, Y + dy * R, rr * R, rr * R * 0.62, 0.3, 0, TAU));
          strokePath(ctx, rgb(P.glassDome), Math.max(0.7, lw * 0.7), (p) => p.ellipse(X + dx * R, Y + dy * R, rr * R * 0.6, rr * R * 0.36, 0.3, 0, TAU));
        }
      }
      break;
    }
    case 'stadium': {
      const mx = X + R * 0.34, my = Y + R * 0.16;
      fillPath(ctx, rgba(P.attr.meadow, 0.9), (p) => blob(p, mx, my, R * 0.5, seed, 10, 0.2));
      roofs(ctx, P, mx, my, R * 0.36, seed, 16, P.awning);
      const bx = X - R * 0.3, by = Y - R * 0.12, br = R * 0.42;
      if (P.treeShadow) fillPath(ctx, P.treeShadow, (p) => p.ellipse(bx + br * 0.14, by + br * 0.12, br, br * 0.76, 0.25, 0, TAU));
      fillPath(ctx, rgb(P.roofs[2]), (p) => p.ellipse(bx, by, br, br * 0.76, 0.25, 0, TAU));
      strokePath(ctx, rgb(P.mats ? P.mats[0][1] : P.rockShade), Math.max(0.7, lw * 0.7), (p) => { p.ellipse(bx, by, br * 0.82, br * 0.6, 0.25, 0, TAU); p.ellipse(bx, by, br, br * 0.76, 0.25, 0, TAU); });
      fillPath(ctx, rgb(P.pocket), (p) => p.ellipse(bx, by, br * 0.56, br * 0.36, 0.25, 0, TAU));
      strokePath(ctx, rgba(P.sill, 0.85), Math.max(0.6, lw * 0.5), (p) => { p.ellipse(bx, by, br * 0.56, br * 0.36, 0.25, 0, TAU); p.moveTo(bx - Math.sin(0.25) * br * 0.36, by + Math.cos(0.25) * br * 0.36); p.lineTo(bx + Math.sin(0.25) * br * 0.36, by - Math.cos(0.25) * br * 0.36); });
      break;
    }
    case 'telescope': {
      fillPath(ctx, rgb(P.plaza), (p) => p.ellipse(X, Y, R * 0.22, R * 0.18, 0, 0, TAU));
      const r = R * 0.13;
      if (P.treeShadow) fillPath(ctx, P.treeShadow, (p) => p.arc(X + r * 0.3, Y + r * 0.25, r, 0, TAU));
      fillPath(ctx, rgb(P.roofs[2]), (p) => p.arc(X, Y, r, 0, TAU));
      strokePath(ctx, rgb(P.pv), Math.max(1, r * 0.22), (p) => { p.moveTo(X, Y); p.lineTo(X + r * 0.8, Y - r * 0.5); });
      for (let k = 0; k < 5; k++) { const a = hash2(seed, k, 3) * TAU; fillPath(ctx, rgb(P.plaza), (p) => p.arc(X + Math.cos(a) * R * 0.5, Y + Math.sin(a) * R * 0.4, Math.max(1, R * 0.03), 0, TAU)); }
      strokePath(ctx, rgb(P.path), lw, (p) => { p.moveTo(X - R * 0.7, Y + R * 0.5); p.quadraticCurveTo(X - R * 0.5, Y, X - R * 0.2, Y + R * 0.05); });
      break;
    }
    case 'climb':
    case 'stage': {
      const stage = glyph === 'stage';
      const n = stage ? 3 : 7;
      for (let k = 0; k < n; k++) {
        const a = hash2(seed, k, 41) * TAU, d = R * (stage ? 0.62 : 0.2 + 0.5 * hash2(seed, k, 42));
        const cx = X + Math.cos(a) * d, cy = Y + Math.sin(a) * d * 0.8, r = R * (0.1 + 0.14 * hash2(seed, k, 43));
        fillPath(ctx, rgb(P.rockShade), (p) => blob(p, cx + r * 0.18, cy + r * 0.14, r, seed + k, 6, 0.3, 0.8));
        fillPath(ctx, rgb(P.rock), (p) => blob(p, cx, cy, r, seed + k, 6, 0.3, 0.8));
      }
      if (stage) {
        fillPath(ctx, rgb(P.rockShade), (p) => { p.arc(X, Y, R * 0.5, Math.PI * 0.95, Math.PI * 2.05); p.closePath(); });
        for (let k = 0; k < 6; k++) strokePath(ctx, rgb(k & 1 ? P.rock : P.plaza), Math.max(1, R * 0.055), (p) => p.arc(X, Y + R * 0.02, R * (0.14 + k * 0.058), Math.PI * 1.02, Math.PI * 1.98));
        fillPath(ctx, rgb(P.sill), (p) => p.rect(X - R * 0.12, Y + R * 0.03, R * 0.24, R * 0.09));
      } else {
        strokePath(ctx, rgb(P.waterEdge), lw * 3, (p) => blob(p, X, Y + R * 0.1, R * 0.36, seed + 8, 8, 0.35, 0.6));
        strokePath(ctx, rgb(P.water), lw * 1.8, (p) => blob(p, X, Y + R * 0.1, R * 0.36, seed + 8, 8, 0.35, 0.6));
      }
      break;
    }
    case 'ski': {
      fillPath(ctx, rgb(P.plaza), (p) => blob(p, X, Y + R * 0.1, R * 0.5, seed, 9, 0.14));
      // the door in the hillside and a tongue of snow running into it
      fillPath(ctx, rgb(P.rockShade), (p) => { p.ellipse(X, Y - R * 0.2, R * 0.42, R * 0.34, 0, Math.PI, TAU); p.closePath(); });
      fillPath(ctx, rgb(P.pv), (p) => { p.ellipse(X, Y - R * 0.2, R * 0.26, R * 0.22, 0, Math.PI, TAU); p.closePath(); });
      fillPath(ctx, rgb(P.snow), (p) => { p.moveTo(X - R * 0.16, Y - R * 0.2); p.quadraticCurveTo(X - R * 0.05, Y - R * 0.36, X, Y - R * 0.38); p.quadraticCurveTo(X + R * 0.05, Y - R * 0.36, X + R * 0.16, Y - R * 0.2); p.quadraticCurveTo(X + R * 0.2, Y + R * 0.08, X + R * 0.02, Y + R * 0.16); p.quadraticCurveTo(X - R * 0.2, Y + R * 0.08, X - R * 0.16, Y - R * 0.2); p.closePath(); });
      roofs(ctx, P, X - R * 0.32, Y + R * 0.2, R * 0.12, seed, 4, warmRoofs);
      roofs(ctx, P, X + R * 0.32, Y + R * 0.2, R * 0.12, seed + 5, 4, warmRoofs);
      break;
    }
    case 'bath': {
      roofs(ctx, P, X, Y - R * 0.3, R * 0.2, seed, 4, warmRoofs);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.4, d = R * (0.26 + 0.24 * hash2(seed, k, 51));
        const cx = X + Math.cos(a) * d, cy = Y + R * 0.12 + Math.sin(a) * d * 0.7, r = R * (0.1 + 0.07 * hash2(seed, k, 52));
        fillPath(ctx, rgb(P.plaza), (p) => p.ellipse(cx, cy, r * 1.25, r, 0, 0, TAU));
        fillPath(ctx, rgb(k % 3 ? P.water : P.waterEdge), (p) => p.ellipse(cx, cy, r, r * 0.78, 0, 0, TAU));
        fillPath(ctx, rgba(P.foam, 0.5), (p) => p.ellipse(cx - r * 0.2, cy - r * 0.2, r * 0.5, r * 0.26, -0.4, 0, TAU));
      }
      break;
    }
    case 'sculpture': {
      strokePath(ctx, rgb(P.path), lw, (p) => blob(p, X, Y, R * 0.6, seed + 3, 9, 0.35));
      for (let k = 0; k < 9; k++) {
        const a = hash2(seed, k, 61) * TAU, d = R * (0.15 + 0.6 * hash2(seed, k, 62));
        const cx = X + Math.cos(a) * d, cy = Y + Math.sin(a) * d * 0.8, r = Math.max(1.2, R * (0.03 + 0.035 * hash2(seed, k, 63)));
        const col = rgb([P.accent, P.sill, P.pv, P.roofs[3]][k % 4]);
        if (P.treeShadow) fillPath(ctx, P.treeShadow, (p) => p.ellipse(cx + r * 1.1, cy + r * 0.7, r * 1.3, r * 0.6, 0.5, 0, TAU));
        fillPath(ctx, col, (p) => {
          if (k % 3 === 0) p.arc(cx, cy, r, 0, TAU);
          else if (k % 3 === 1) p.rect(cx - r, cy - r, r * 2, r * 2);
          else { p.moveTo(cx, cy - r * 1.3); p.lineTo(cx + r * 1.1, cy + r); p.lineTo(cx - r * 1.1, cy + r); p.closePath(); }
        });
      }
      break;
    }
    case 'loop': {
      strokePath(ctx, rgb(P.path), lw * 2.4, (p) => blob(p, X, Y, R * 0.7, seed, 12, 0.14));
      strokePath(ctx, rgb(P.tram), Math.max(0.7, lw * 0.6), (p) => blob(p, X, Y, R * 0.7, seed, 12, 0.14), [lw * 2, lw * 2]);
      strokePath(ctx, rgb(P.treeDark), lw * 1.2, (p) => blob(p, X, Y, R * 0.78, seed, 12, 0.14), [lw * 1.2, lw * 1.6]);
      break;
    }
    default: break;
  }
}

// ---------------------------------------------------------------- detail layer

// Guarded so a blocked Leaflet CDN shows the app's friendly error instead of a blank page.
export const DetailLayer = typeof L === 'undefined' ? null : L.Layer.extend({
  initialize(opts = {}) {
    this._cities = [];
    this._raf = 0;
    this._opacity = 1;
    this._reduced = !!opts.reducedMotion;
    this._theme = opts.theme === 'night' ? 'night' : 'day';
    this._hiddenTypes = new Set();
    this.lastFrameMs = 0;
    this.lastTowerCount = 0;
    this.frames = 0;
  },

  setCities(cities) { this._cities = cities.slice(); this.redraw(); },
  setOpacity(o) { this._opacity = o; if (this._canvas) this._canvas.style.opacity = String(o); },
  setTheme(theme) { this._theme = theme === 'night' ? 'night' : 'day'; this._patterns = null; this.redraw(); },
  setHiddenTypes(types) { this._hiddenTypes = new Set(types); this.redraw(); },

  onAdd(map) {
    this._map = map;
    const c = this._canvas = L.DomUtil.create('canvas', 'detail-canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.opacity = String(this._opacity);
    map.getPane('detailPane').appendChild(c);
    this._ctx = c.getContext('2d');
    // The canvas is drawn with a margin around the viewport and rides along with the
    // map pane while panning, so it only needs a redraw once the map settles.
    map.on('moveend resize viewreset', this.redraw, this);
    map.on('move', this._onMove, this);
    map.on('zoomstart', this._onZoomStart, this);
    map.on('zoomend', this._onZoomEnd, this);
    map.on('zoomanim', this._onZoomAnim, this);
    map.on('zoom', this._onZoom, this);
    L.DomUtil.addClass(c, 'leaflet-zoom-animated');
    this._resize();
    this.redraw();
  },

  onRemove(map) {
    map.off('moveend resize viewreset', this.redraw, this);
    map.off('move', this._onMove, this);
    map.off('zoomstart', this._onZoomStart, this);
    map.off('zoomend', this._onZoomEnd, this);
    map.off('zoomanim', this._onZoomAnim, this);
    map.off('zoom', this._onZoom, this);
    if (this._raf) cancelAnimationFrame(this._raf);
    L.DomUtil.remove(this._canvas);
    this._canvas = null;
  },

  // Long drags run past the pre-drawn margin; refresh before blank edges show.
  _onMove() {
    if (!this._drawnAt || this._zooming) return;
    const o = this._map.getPixelBounds().min;
    if (Math.abs(o.x - this._drawnAt.x) > this._pad.x * 0.7 || Math.abs(o.y - this._drawnAt.y) > this._pad.y * 0.7) this.redraw();
  },

  // The overview (edge, roads, labels) rides along with zoom animations, scaled like an image
  // overlay; the close-up is hidden until it can be redrawn at the new zoom.
  _onZoomStart() {
    this._zooming = true;
    if (this._canvas && !(this._drawnZoom < DETAIL_ZOOM)) this._canvas.style.visibility = 'hidden';
  },
  _onZoomAnim(e) { this._zoomTransform(e.center, e.zoom); },
  _onZoom() { if (this._zooming) this._zoomTransform(this._map.getCenter(), this._map.getZoom()); },
  _zoomTransform(center, zoom) {
    if (!this._canvas || !this._drawnLL || !(this._drawnZoom < DETAIL_ZOOM)) return;
    const scale = this._map.getZoomScale(zoom, this._drawnZoom);
    if (scale > 6 || scale < 0.16 || zoom >= DETAIL_ZOOM + 0.5) { this._canvas.style.visibility = 'hidden'; return; }
    L.DomUtil.setTransform(this._canvas, this._map._latLngToNewLayerPoint(this._drawnLL, zoom, center), scale);
  },
  _onZoomEnd() {
    this._zooming = false;
    if (this._canvas) this._canvas.style.visibility = '';
    this.redraw();
  },

  redraw() {
    if (!this._map || this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this._draw(); });
  },

  _resize() {
    const ms = this._map.getSize();
    const pad = L.point(Math.round(ms.x * PAD), Math.round(ms.y * PAD));
    const size = L.point(ms.x + 2 * pad.x, ms.y + 2 * pad.y);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = this._canvas;
    if (c.width !== Math.round(size.x * dpr) || c.height !== Math.round(size.y * dpr)) {
      c.width = Math.round(size.x * dpr); c.height = Math.round(size.y * dpr);
      c.style.width = size.x + 'px'; c.style.height = size.y + 'px';
    }
    // Shadows and land masks are drawn at half resolution: soft edges for free, a quarter of the pixels.
    const sw = Math.max(1, Math.round(size.x * SHADOW_SCALE)), sh = Math.max(1, Math.round(size.y * SHADOW_SCALE));
    const sc = this._shadowCanvas || (this._shadowCanvas = document.createElement('canvas'));
    if (sc.width !== sw || sc.height !== sh) { sc.width = sw; sc.height = sh; }
    const mw = Math.max(1, Math.round(size.x * MASK_SCALE)), mh = Math.max(1, Math.round(size.y * MASK_SCALE));
    for (const key of ['_scratch', '_land']) {
      const mc = this[key] || (this[key] = document.createElement('canvas'));
      if (mc.width !== mw || mc.height !== mh) { mc.width = mw; mc.height = mh; }
    }
    this._dpr = dpr; this._pad = pad; this._size = size;
  },

  _draw() {
    const map = this._map;
    if (!map || !this._canvas) return;
    const t0 = performance.now();
    this._resize();
    const ctx = this._ctx, dpr = this._dpr;
    const size = this._size, pad = this._pad;
    const topLeft = map.containerPointToLayerPoint([-pad.x, -pad.y]);
    L.DomUtil.setPosition(this._canvas, topLeft);
    this._drawnLL = map.layerPointToLatLng(topLeft); this._drawnZoom = map.getZoom();
    if (!this._zooming) this._canvas.style.visibility = '';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const zoom = map.getZoom();
    const detail = zoom >= DETAIL_ZOOM;
    for (const city of this._cities) city.setOverviewVisible(!detail, Math.pow(2, zoom - city.grid.z));
    if (!this._cities.length) { this.lastFrameMs = 0; return; }
    this._drawnAt = map.getPixelBounds().min;
    const origin = this._drawnAt.subtract(pad);
    const labels = [];
    let towerCount = 0;
    for (const city of this._cities) {
      const view = this._cityViewport(city, origin, size, zoom);
      if (!view) continue;
      if (detail) towerCount += this._drawCityDetail(ctx, city, view, zoom);
      else this._drawOverview(ctx, city, view, zoom);
      this._collectLabels(city, view, labels, zoom);
    }
    this._drawLabels(ctx, labels, size);
    this.lastTowerCount = towerCount;
    this.lastFrameMs = performance.now() - t0;
    this.frames++;
  },

  // Screen mapping of one city's grid at the current zoom.
  _cityViewport(city, origin, size, zoom) {
    const g = city.grid;
    const s = Math.pow(2, zoom - g.z);
    const ox = g.originPx.x * s - origin.x, oy = g.originPx.y * s - origin.y;
    const pad = 4;
    const x0 = Math.max(0, Math.floor(-ox / s) - pad), y0 = Math.max(0, Math.floor(-oy / s) - pad);
    const x1 = Math.min(g.w - 1, Math.ceil((size.x - ox) / s) + pad);
    const y1 = Math.min(g.h - 1, Math.ceil((size.y - oy) / s) + pad + Math.ceil(400 / s));
    if (x1 < x0 || y1 < y0) return null;
    return { s, ox, oy, x0, y0, x1, y1, size, origin };
  },

  // The city from orbit, on top of its raster overlay: a crisp edge with a soft shadow, so the
  // city separates from the land at a glance, and the road network with widths in screen
  // pixels, so boulevards read at the whole-city zoom and never turn heavy closer in.
  _drawOverview(ctx, city, v, zoom) {
    const P = themeOf(this._theme), day = P === DAY;
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    const cw = this._canvas.width, chh = this._canvas.height, dpr = this._dpr;
    if (day) {
      const e = city.edgeSegments();
      const path = new Path2D();
      for (let q = 0; q < e.length; q += 4) {
        if (e[q] < x0 - 1 || e[q] > x1 + 2 || e[q + 1] < y0 - 1 || e[q + 1] > y1 + 2) continue;
        path.moveTo(ox + e[q] * s, oy + e[q + 1] * s); path.lineTo(ox + e[q + 2] * s, oy + e[q + 3] * s);
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // a soft shadow to the south-east (three widening strokes), then the line itself
      ctx.save();
      ctx.translate(1.6, 2.2);
      ctx.strokeStyle = P.ovShadow;
      for (const [wd, al] of [[7, 0.1], [4.5, 0.14], [2.5, 0.2]]) { ctx.globalAlpha = al; ctx.lineWidth = wd; ctx.stroke(path); }
      ctx.restore();
      ctx.strokeStyle = P.ovEdge; ctx.lineWidth = Math.max(1.1, Math.min(2, 0.9 + s * 0.25)); ctx.stroke(path);
    }
    // roads: boulevards, avenues, and (once there is room) streets
    const roads = city.roads || [], box = city.roadBoxes;
    const k = Math.max(0, Math.min(1, (s - 0.4) / 5)); // 0 at the whole-city zoom, 1 near the close-up
    const W = { 1: [3.7 + 3.0 * k, 1.9 + 2.2 * k], 2: [2.0 + 2.2 * k, 0.9 + 1.5 * k], 3: [0, 0.55 + 0.9 * k] };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const rank of s >= 1.1 ? [3, 2, 1] : [2, 1]) {
      const path = new Path2D();
      let any = false;
      for (let q = 0; q < roads.length; q++) {
        const rd = roads[q];
        if (rd.rank !== rank) continue;
        if (box[q * 4 + 2] < x0 || box[q * 4] > x1 + 1 || box[q * 4 + 3] < y0 || box[q * 4 + 1] > y1 + 1) continue;
        const p = rd.pts;
        path.moveTo(ox + p[0] * s, oy + p[1] * s);
        for (let j = 2; j < p.length; j += 2) path.lineTo(ox + p[j] * s, oy + p[j + 1] * s);
        any = true;
      }
      if (!any) continue;
      if (!day) ctx.globalCompositeOperation = 'lighter';
      if (P.ovRoadCase[rank] && W[rank][0]) { ctx.strokeStyle = P.ovRoadCase[rank]; ctx.lineWidth = W[rank][0]; ctx.stroke(path); }
      ctx.globalAlpha = rank === 3 ? Math.min(1, (s - 0.9) / 1.2) : 1;
      ctx.strokeStyle = P.ovRoad[rank]; ctx.lineWidth = W[rank][1]; ctx.stroke(path);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  },

  // One land layer: a region of a grid-resolution canvas, upscaled smoothly into the low-res
  // scratch canvas, optionally with its edge made crisp and tinted, then stacked on the low-res
  // land canvas. All layers reach the frame in a single upscaled blit (_landFlush).
  _layer(src, v, { crisp = 0, grow = false, tint = null, alpha = 1, under = false } = {}) {
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    const k = MASK_SCALE;
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
    const lx = this._land.getContext('2d');
    lx.imageSmoothingEnabled = true; lx.imageSmoothingQuality = 'low';
    lx.globalAlpha = alpha;
    lx.globalCompositeOperation = under ? 'destination-over' : 'source-over';
    if (!crisp && !tint) { lx.drawImage(src, x0, y0, sw, sh, (ox + x0 * s) * k, (oy + y0 * s) * k, sw * s * k, sh * s * k); lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; return; }
    const sc = this._scratch, sx = sc.getContext('2d');
    sx.setTransform(1, 0, 0, 1, 0, 0);
    sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1;
    sx.clearRect(0, 0, sc.width, sc.height);
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'low';
    sx.drawImage(src, x0, y0, sw, sh, (ox + x0 * s) * k, (oy + y0 * s) * k, sw * s * k, sh * s * k);
    if (crisp) crispAlpha(sx, crisp, grow);
    if (tint) { sx.globalCompositeOperation = 'source-in'; sx.fillStyle = tint; sx.fillRect(0, 0, sc.width, sc.height); sx.globalCompositeOperation = 'source-over'; }
    lx.drawImage(sc, 0, 0);
    lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over';
  },
  _landClear() { const c = this._land; c.getContext('2d').clearRect(0, 0, c.width, c.height); },
  // A soft mottling so lawns and paving are not flat color (only where land has been drawn).
  _landGrain(origin) {
    const lx = this._land.getContext('2d');
    if (!this._grain) {
      const g = makeCanvas(128, 128), gx = g.getContext('2d'), img = gx.createImageData(128, 128);
      for (let i = 0; i < 128 * 128; i++) { const v = fbm((i % 128) * 0.07, ((i / 128) | 0) * 0.07, 55, 3) - 0.5; const o = i * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = v > 0 ? 255 : 40; img.data[o + 3] = Math.min(255, Math.abs(v) * 70); }
      gx.putImageData(img, 0, 0);
      this._grain = lx.createPattern(g, 'repeat');
    }
    this._grain.setTransform(new DOMMatrix().translateSelf(-((origin.x * MASK_SCALE) % 128), -((origin.y * MASK_SCALE) % 128)));
    lx.globalCompositeOperation = 'source-atop';
    lx.fillStyle = this._grain;
    lx.fillRect(0, 0, this._land.width, this._land.height);
    lx.globalCompositeOperation = 'source-over';
  },
  _landFlush(ctx) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(this._land, 0, 0, this._canvas.width, this._canvas.height);
    ctx.restore();
  },

  _drawCityDetail(ctx, city, v, zoom) {
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    const P = themeOf(this._theme), day = P === DAY;
    const r = city.result, g = city.grid, w = r.w;
    const { kind, parent, flow } = r;
    const pc = city.parkClass;
    const crisp = s >= 10 ? 2 : 0;

    // 0. project the cached layout (towers, open spaces, sky bridges)
    let cap = 60000;
    const buf = this._buf || (this._buf = {
      x: new Float32Array(cap), y: new Float32Array(cap), a: new Float32Array(cap), ca: new Float32Array(cap), sa: new Float32Array(cap), hu: new Float32Array(cap), hv: new Float32Array(cap),
      hgt: new Float32Array(cap), fl: new Float32Array(cap), type: new Uint8Array(cap), pod: new Float32Array(cap), podH: new Float32Array(cap),
      seed: new Uint32Array(cap), mat: new Uint8Array(cap), roof: new Uint8Array(cap), key: new Float64Array(cap),
    });
    cap = buf.x.length;
    let nT = 0;
    const opens = [[], [], [], [], []];
    const openDeco = [];
    const bridges = [];
    let nOpen = 0;
    city.blockSetup();
    const CS = city.chunkSpan;
    const cx0 = Math.floor((x0 - 1) / CS), cy0 = Math.floor((y0 - 1) / CS), cx1 = Math.floor((x1 + 1) / CS), cy1 = Math.floor((y1 + 1) / CS);
    const lanes = new Path2D(), walks = new Path2D(), paths = new Path2D(), sqP = new Path2D();
    const laneList = [], sqList = [];
    const sx0 = -40, sx1 = v.size.x + 40, sy0 = -40, sy1 = v.size.y + 400;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const ch = city.getChunk(cx, cy);
        const ppm = s / ch.cellM;
        const hk = FLOOR_M * ppm * EXTRUDE;
        const t = ch.t;
        for (let q = 0, o = 0; q < ch.n && nT < cap; q++, o += TREC) {
          const X = ox + t[o] * s, Y = oy + t[o + 1] * s;
          if (X < sx0 || X > sx1 || Y < sy0 || Y > sy1) continue;
          buf.x[nT] = X; buf.y[nT] = Y; buf.a[nT] = t[o + 2]; buf.ca[nT] = Math.cos(t[o + 2]); buf.sa[nT] = Math.sin(t[o + 2]);
          buf.hu[nT] = t[o + 3] * ppm; buf.hv[nT] = t[o + 4] * ppm;
          buf.fl[nT] = t[o + 5]; buf.hgt[nT] = t[o + 5] * hk;
          buf.type[nT] = t[o + 6]; buf.pod[nT] = t[o + 7] * ppm; buf.podH[nT] = t[o + 8] * hk;
          buf.seed[nT] = t[o + 9]; buf.mat[nT] = t[o + 10]; buf.roof[nT] = t[o + 11];
          buf.key[nT] = (Math.round(Y * 4) + 4096) * 65536 + nT;
          nT++;
        }
        // lanes, footpaths and park paths: midpoint-smoothed polylines along the block edges
        const ln = ch.l;
        for (let o = 0; o < ln.length;) {
          const type = ln[o], np = ln[o + 1], base = o + 2;
          o = base + np * 2;
          const fx = ox + ln[base] * s, fy = oy + ln[base + 1] * s, lx = ox + ln[o - 2] * s, ly = oy + ln[o - 1] * s;
          if (Math.max(fx, lx) < -30 || Math.min(fx, lx) > v.size.x + 30 || Math.max(fy, ly) < -30 || Math.min(fy, ly) > v.size.y + 30) continue;
          const target = type === 0 ? lanes : type === 1 ? walks : paths;
          target.moveTo(fx, fy);
          let px = fx, py = fy;
          for (let q = 1; q < np - 1; q++) {
            const qx = ox + ln[base + q * 2] * s, qy = oy + ln[base + q * 2 + 1] * s;
            const nx = ox + ln[base + q * 2 + 2] * s, ny = oy + ln[base + q * 2 + 3] * s;
            const ex = q === np - 2 ? nx : (qx + nx) / 2, ey = q === np - 2 ? ny : (qy + ny) / 2;
            target.quadraticCurveTo(qx, qy, ex, ey);
            px = ex; py = ey;
          }
          if (np === 2) target.lineTo(lx, ly);
          if (type === 0) laneList.push(ch, base, np);
        }
        const sq = ch.q;
        for (let o = 0; o < sq.length; o += 4) {
          const X = ox + sq[o] * s, Y = oy + sq[o + 1] * s;
          if (X < -30 || X > v.size.x + 30 || Y < -30 || Y > v.size.y + 30) continue;
          const R = sq[o + 2] * ppm;
          if (R < 1.2) continue;
          blob(sqP, X, Y, R, sq[o + 3], 7, 0.16, 0.92, 0);
          sqList.push(X, Y, R, sq[o + 3]);
        }
        if (zoom >= 14) {
          const op = ch.o;
          for (let o = 0; o < op.length; o += OREC) {
            const X = ox + op[o] * s, Y = oy + op[o + 1] * s;
            if (X < sx0 || X > sx1 || Y < sy0 || Y > sy1 - 360) continue;
            const hs = op[o + 3] * ppm, type = op[o + 4], seed = op[o + 5];
            const list = opens[type];
            if (!list.length || (nOpen++ & 63) === 63) list.push(new Path2D());
            const Pp = list[list.length - 1];
            if (type === 0 || type === 3) {
              const a = op[o + 2], c = Math.cos(a) * hs, sn = Math.sin(a) * hs;
              Pp.moveTo(X - c + sn, Y - sn - c); Pp.lineTo(X + c + sn, Y + sn - c); Pp.lineTo(X + c - sn, Y + sn + c); Pp.lineTo(X - c - sn, Y - sn + c); Pp.closePath();
            } else blob(Pp, X, Y, hs, seed, 8, 0.2, 0.9, op[o + 2]);
            openDeco.push(X, Y, hs, type, seed, op[o + 2]);
          }
          const bb = ch.b;
          for (let o = 0; o < bb.length; o += BREC) {
            const X1 = ox + bb[o] * s, Y1 = oy + bb[o + 1] * s, X2 = ox + bb[o + 2] * s, Y2 = oy + bb[o + 3] * s;
            if (Math.max(X1, X2) < sx0 || Math.min(X1, X2) > sx1 || Math.max(Y1, Y2) < sy0 || Math.min(Y1, Y2) > sy1) continue;
            bridges.push(X1, Y1, X2, Y2, bb[o + 4] * hk, ppm);
          }
        }
      }
    }

    const keys = nT ? buf.key.subarray(0, nT).sort() : null;
    const fine = zoom >= 14.5;

    // 1. water (synthetic terrain only), shallows near the city, then the land itself
    this._landClear();
    this._layer(city.ground, v, { crisp });
    this._layer(city.parks, v, { crisp });
    if (day) this._landGrain(v.origin);
    // zoom 14: tower shadows go into the low-res land canvas (one less full-frame blit)
    if (nT && zoom >= 14 && !fine) this._drawShadows(this._land.getContext('2d'), MASK_SCALE, buf, keys, nT, P, false);
    // water goes underneath: shallows near the city, then (synthetic terrain only) the sea
    // itself, with a pale band that reaches a little past the shoreline
    this._layer(city.near, v, { under: true });
    if (city.waterMask) {
      this._layer(city.waterMask, v, { crisp, tint: rgb(P.water), under: true });
      this._layer(city.waterMask, v, { crisp: crisp || 1, grow: true, tint: rgb(P.waterEdge), under: true });
    }
    this._landFlush(ctx);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
    if (P.glow && city.glow) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = zoom >= 15 ? 0.06 : 0.1;
      ctx.drawImage(city.glow, x0, y0, sw, sh, ox + x0 * s, oy + y0 * s, sw * s, sh * s);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    const cellM = g.cellSizeM[(y0 + y1) >> 1];
    const pxPerM = s / cellM;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // 2. canals and rills
    this._drawCanals(ctx, city, v, pxPerM, P);

    // 3. lanes (the edges of the block fabric), footpaths and park paths, with the street
    //    trees that line the lanes at the reference density.
    const laneW = Math.max(0.9, RC.laneWidthM * pxPerM);
    const treeR = Math.max(0.85, 5.5 * pxPerM);
    const trees = this._trees || (this._trees = { x: new Float32Array(90000), y: new Float32Array(90000), r: new Float32Array(90000), k: new Uint8Array(90000) });
    const TCAP = trees.x.length;
    let nTree = 0;
    const sizeX = v.size.x, sizeY = v.size.y;
    const addTree = (tx, ty, rr, kd) => {
      if (nTree >= TCAP || tx < -8 || ty < -8 || tx > sizeX + 8 || ty > sizeY + 8) return;
      trees.x[nTree] = tx; trees.y[nTree] = ty; trees.r[nTree] = rr; trees.k[nTree] = kd; nTree++;
    };
    const streetLOD = zoom >= 15 ? 1 : zoom >= 14 ? 0.4 : 0;
    const treeOff = laneW * 0.5 + treeR * 0.9 + 0.6;
    if (streetLOD) {
      // Street trees per km2 of urban land (CONFIG.parks.streetTreesPerKm2), spread along the
      // tree-lined lanes in pairs: about 2 / block pitch km of lane per km2, less the footpaths.
      const laneKmPerKm2 = (2000 / city.blockM) * (1 - RC.walkShare);
      const gapPx = Math.max(treeR * 2.3, ((2 * laneKmPerKm2 * 1000) / (STREET_TREES_PER_KM2 * streetLOD)) * pxPerM);
      // each side of a lane is planted on its own rhythm: uneven gaps, the odd missing tree,
      // a mix of sizes, so the rows read as trees, not as stitching
      for (let q = 0; q < laneList.length; q += 3) {
        const ln = laneList[q].l, base = laneList[q + 1], np = laneList[q + 2];
        for (let side = -1; side <= 1; side += 2) {
          let acc = gapPx * (0.15 + 0.6 * hash2(base, side, 11)), t = 0;
          let px = ox + ln[base] * s, py = oy + ln[base + 1] * s;
          for (let j = 1; j < np; j++) {
            const qx = ox + ln[base + j * 2] * s, qy = oy + ln[base + j * 2 + 1] * s;
            const dx = qx - px, dy = qy - py, len = Math.hypot(dx, dy) || 1;
            while (acc < len) {
              const hk = hash2(base + side, ++t, 13);
              const off = treeOff * (0.9 + 0.5 * hash2(base + side, t, 15));
              addTree(px + (dx * acc) / len - (dy / len) * off * side, py + (dy * acc) / len + (dx / len) * off * side, treeR * (0.7 + 0.75 * hk * hk), hash2(base + side, t, 14) < 0.07 ? 2 : 0);
              acc += gapPx * (0.45 + 1.1 * hash2(base + side, t, 16));
            }
            acc -= len; px = qx; py = qy;
          }
        }
      }
    }
    const cover = Math.min(zoom >= 15 ? 150 : 60, (s * s) / (Math.PI * treeR * treeR));
    const DENS = [0.42, 0, 0.36, 0.42, 0.5, 0.95, 0.6, 0.16];
    const ADENS = { savanna: 0.1, park: 0.4, garden: 0.34, sand: 0.06, wild: 0.8, meadow: 0.16, rock: 0.14, plaza: 0.1 };
    const ponds = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        const k = kind[i];
        if (!k || k === 4 || k === 1) continue;
        // parks, promenades, attraction land: canopy by class, with clearings
        let dens, forest = 0;
        if (k === 5) dens = ADENS[city.attrGroundOf(i)] ?? 0.3;
        else { const cls = k === 3 ? 7 : pc ? pc[i] : 0; dens = DENS[cls] ?? 0.4; forest = cls === 5 ? 1 : 0; }
        const n = Math.round(cover * dens * (zoom < 14 ? 0.6 : 1));
        for (let q = 0; q < n; q++) {
          const hx = hash2(i, q, 11), hy = hash2(i, q, 12);
          if (k !== 3 && fbm((x + hx) * 1.3, (y + hy) * 1.3, 37, 2) < 0.34 + 0.2 * (1 - dens)) continue; // meadow clearing
          addTree(ox + (x + hx) * s, oy + (y + hy) * s, treeR * (0.8 + 0.7 * hash2(i, q, 13)) * (forest ? 1.1 : 1), forest ? 1 : hash2(i, q, 14) < 0.05 ? 2 : 0);
        }
        if (k === 2 && pc && pc[i] >= 3 && pc[i] <= 5 && hash2(x, y, 83) < 0.035 && s > 14) ponds.push(ox + (x + 0.5) * s, oy + (y + 0.5) * s, s * (0.22 + 0.2 * hash2(x, y, 84)), i);
      }
    }
    // garden trees beside each building (not street trees: these stand in the courts)
    if (zoom >= 15) {
      for (let q = 0; q < nT; q++) {
        const hs = buf.seed[q];
        const n = 1 + (hs & 1) + ((hs >> 1) & 1);
        const d = Math.max(buf.hu[q], buf.hv[q], buf.pod[q]) * 1.2 + treeR * 1.5;
        for (let j = 0; j < n; j++) {
          const aa = hash2(hs, j, 97) * TAU;
          addTree(buf.x[q] + Math.cos(aa) * d, buf.y[q] + Math.sin(aa) * d * 0.9, treeR * (0.7 + 0.5 * hash2(hs, j, 98)), hash2(hs, j, 99) < 0.08 ? 2 : 0);
        }
      }
    }
    if (day) {
      ctx.strokeStyle = rgb(P.laneCase); ctx.lineWidth = laneW + Math.min(1.6, laneW * 0.5); ctx.stroke(lanes);
      ctx.strokeStyle = rgb(P.lane); ctx.lineWidth = laneW; ctx.stroke(lanes);
      ctx.strokeStyle = rgba(P.path, 0.95); ctx.lineWidth = Math.max(0.8, laneW * 0.42); ctx.stroke(walks);
      ctx.strokeStyle = rgba(P.path, 0.9); ctx.lineWidth = Math.max(0.8, laneW * 0.5); ctx.stroke(paths);
    } else {
      ctx.strokeStyle = rgb(P.laneCase); ctx.lineWidth = laneW * 1.5; ctx.stroke(lanes);
      ctx.strokeStyle = zoom >= 15 ? 'rgba(255,184,112,0.16)' : 'rgba(255,184,112,0.3)'; ctx.lineWidth = laneW; ctx.stroke(lanes);
      if (zoom >= 14.5) { ctx.strokeStyle = 'rgba(255,214,160,0.55)'; ctx.lineWidth = Math.max(0.6, laneW * 0.14); ctx.stroke(lanes); }
      ctx.strokeStyle = 'rgba(255,214,160,0.2)'; ctx.lineWidth = Math.max(0.6, laneW * 0.3); ctx.stroke(paths);
      ctx.strokeStyle = 'rgba(255,196,130,0.22)'; ctx.lineWidth = Math.max(0.6, laneW * 0.4); ctx.stroke(walks);
    }
    // small squares where lanes meet: paving, a rim, and a tree or a fountain in the middle
    if (sqList.length) {
      ctx.fillStyle = rgb(P.plaza); ctx.fill(sqP);
      if (day) { ctx.strokeStyle = rgba(P.laneCase, 0.9); ctx.lineWidth = Math.min(1.2, Math.max(0.5, laneW * 0.25)); ctx.stroke(sqP); }
      if (zoom >= 14) {
        const fount = new Path2D();
        for (let q = 0; q < sqList.length; q += 4) {
          const X = sqList[q], Y = sqList[q + 1], R = sqList[q + 2], sd = sqList[q + 3];
          if (sd % 3 === 0 && R > 3.5) { fount.moveTo(X + R * 0.34, Y); fount.arc(X, Y, R * 0.34, 0, TAU); }
          else addTree(X, Y, treeR * 1.15, sd % 5 === 0 ? 2 : 0);
        }
        ctx.fillStyle = rgb(P.canal); ctx.fill(fount);
        if (day) { ctx.strokeStyle = rgb(P.canalEdge); ctx.lineWidth = 0.8; ctx.stroke(fount); }
      }
    }
    for (let q = 0; q < ponds.length; q += 4) pond(ctx, P, ponds[q], ponds[q + 1], ponds[q + 2], ponds[q + 3]);

    // 5. open spaces: squares, pocket parks, orchards, allotments, garden courts
    if (zoom >= 14) this._drawOpens(ctx, opens, openDeco, P, treeR, zoom, addTree);

    // 6. trees: shadow, canopy, highlight
    this._drawTrees(ctx, trees, nTree, P, zoom);

    // 7. attraction landmarks
    this._drawAttractions(ctx, city, v, pxPerM, P);

    // 8. arterials
    this._drawRoads(ctx, city, v, pxPerM, zoom, P);

    if (!nT) return 0;

    // Far LOD (zoom 13.x): tens of thousands of 3 px towers, a handful of fills.
    if (zoom < 14) { this._drawTowersLOD(ctx, buf, keys, nT, v.origin, P); return nT; }
    this._drawTowers(ctx, city, buf, keys, nT, v, zoom, P, bridges);
    return nT;
  },

  _drawCanals(ctx, city, v, pxPerM, P) {
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    if (!city.canals || !city.canals.length) return;
    const path = new Path2D();
    let any = false;
    for (const cn of city.canals) {
      const b = cn.box;
      if (b[2] < x0 || b[0] > x1 + 1 || b[3] < y0 || b[1] > y1 + 1) continue;
      const p = cn.pts, n = p.length / 2;
      path.moveTo(ox + p[0] * s, oy + p[1] * s);
      for (let j = 1; j < n - 1; j++) {
        const mx = (p[j * 2] + p[j * 2 + 2]) / 2, my = (p[j * 2 + 1] + p[j * 2 + 3]) / 2;
        path.quadraticCurveTo(ox + p[j * 2] * s, oy + p[j * 2 + 1] * s, ox + mx * s, oy + my * s);
      }
      path.lineTo(ox + p[n * 2 - 2] * s, oy + p[n * 2 - 1] * s);
      any = true;
    }
    if (!any) return;
    const wpx = Math.max(1.2, 16 * pxPerM);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = rgb(P.canalEdge); ctx.lineWidth = wpx + Math.max(1.2, 7 * pxPerM); ctx.stroke(path);
    ctx.strokeStyle = rgb(P.waterEdge); ctx.lineWidth = wpx; ctx.stroke(path);
    ctx.strokeStyle = rgb(P.canal); ctx.lineWidth = wpx * 0.62; ctx.stroke(path);
    ctx.lineCap = 'round';
  },

  _drawOpens(ctx, opens, deco, P, treeR, zoom, addTree) {
    const day = P === DAY;
    // squares
    ctx.fillStyle = rgb(P.plaza); for (const p of opens[0]) ctx.fill(p);
    // garden courts: a paler lawn
    ctx.fillStyle = rgb(mix(P.garden, P.court, 0.45)); for (const p of opens[4]) ctx.fill(p);
    // pocket parks
    ctx.fillStyle = rgb(P.pocket); for (const p of opens[1]) ctx.fill(p);
    if (zoom >= 15 && day) { ctx.strokeStyle = rgba(P.pocketEdge, 0.7); ctx.lineWidth = 1; for (const p of opens[1]) ctx.stroke(p); }
    // orchards
    ctx.fillStyle = rgb(P.orchard); for (const p of opens[2]) ctx.fill(p);
    // allotments: base, then strips
    ctx.fillStyle = rgb(P.allot[0]); for (const p of opens[3]) ctx.fill(p);
    const strips = [new Path2D(), new Path2D(), new Path2D()];
    const awn = P.awning.map(() => new Path2D());
    const lamps = new Path2D();
    const pathsP = new Path2D();
    for (let o = 0; o < deco.length; o += 6) {
      const X = deco[o], Y = deco[o + 1], hs = deco[o + 2], type = deco[o + 3], seed = deco[o + 4], a = deco[o + 5];
      if (type === 1) {
        // a few trees and a path across
        const n = Math.max(2, Math.min(14, Math.round((hs * hs) / (treeR * treeR * 5))));
        for (let q = 0; q < n; q++) {
          const aa = hash2(seed, q, 71) * TAU, d = hs * 0.82 * Math.sqrt(hash2(seed, q, 72));
          addTree(X + Math.cos(aa) * d, Y + Math.sin(aa) * d * 0.9, treeR * (0.8 + 0.6 * hash2(seed, q, 73)), hash2(seed, q, 74) < 0.1 ? 2 : 0);
        }
        if (zoom >= 15 && hs > 7) { const c = Math.cos(a + 0.6), sn = Math.sin(a + 0.6); pathsP.moveTo(X - c * hs * 0.9, Y - sn * hs * 0.8); pathsP.quadraticCurveTo(X + sn * hs * 0.3, Y - c * hs * 0.3, X + c * hs * 0.9, Y + sn * hs * 0.8); }
      } else if (type === 2) {
        // orchard: trees in rows along the street angle
        const pitch = Math.max(treeR * 2.6, 2.4);
        const m = Math.min(7, Math.floor((hs * 1.5) / pitch));
        const c = Math.cos(a), sn = Math.sin(a);
        for (let iu = -m; iu <= m; iu++) for (let iv = -m; iv <= m; iv++) {
          const u = iu * pitch, vv = iv * pitch;
          if (u * u + vv * vv > hs * hs * 0.78) continue;
          addTree(X + u * c - vv * sn, Y + u * sn + vv * c, treeR * 0.78, (seed + iu) % 5 === 0 ? 2 : 0);
        }
      } else if (type === 3) {
        if (hs < 4) continue;
        const c = Math.cos(a), sn = Math.sin(a);
        const n = Math.max(3, Math.min(9, Math.round(hs / 3)));
        for (let q = 0; q < n; q++) {
          const v0 = -hs + (2 * hs * q) / n + 0.6, v1 = -hs + (2 * hs * (q + 1)) / n - 0.6;
          const sp = strips[(hash2(seed, q, 75) * 3) | 0];
          const u0 = -hs * 0.92, u1 = hs * 0.92;
          sp.moveTo(X + u0 * c - v0 * sn, Y + u0 * sn + v0 * c); sp.lineTo(X + u1 * c - v0 * sn, Y + u1 * sn + v0 * c);
          sp.lineTo(X + u1 * c - v1 * sn, Y + u1 * sn + v1 * c); sp.lineTo(X + u0 * c - v1 * sn, Y + u0 * sn + v1 * c); sp.closePath();
        }
      } else if (type === 0) {
        // market awnings and a tree or two on the square
        if (zoom >= 15 && hs > 5) {
          const n = 2 + ((hash2(seed, 1, 76) * 5) | 0);
          const c = Math.cos(a), sn = Math.sin(a);
          const aw = Math.max(1.6, hs * 0.2), ah = aw * 0.62;
          for (let q = 0; q < n; q++) {
            const u = (hash2(seed, q, 77) - 0.5) * hs * 1.3, vv = (hash2(seed, q, 78) - 0.5) * hs * 1.3;
            const px = X + u * c - vv * sn, py = Y + u * sn + vv * c;
            const ap = awn[(hash2(seed, q, 79) * awn.length) | 0];
            ap.moveTo(px - aw * c + ah * sn, py - aw * sn - ah * c); ap.lineTo(px + aw * c + ah * sn, py + aw * sn - ah * c);
            ap.lineTo(px + aw * c - ah * sn, py + aw * sn + ah * c); ap.lineTo(px - aw * c - ah * sn, py - aw * sn + ah * c); ap.closePath();
          }
        }
        if (hs > 3) { addTree(X + hs * 0.55, Y - hs * 0.5, treeR * 0.9, 0); if (!day) lamps.rect(X - 1, Y - 1, 2, 2); }
      } else if (type === 4 && hs > 4) {
        const n = 2 + ((hash2(seed, 2, 70) * 3) | 0);
        for (let q = 0; q < n; q++) { const aa = hash2(seed, q, 71) * TAU; addTree(X + Math.cos(aa) * hs * 0.6, Y + Math.sin(aa) * hs * 0.55, treeR * 0.9, 0); }
      }
    }
    for (let k = 0; k < 3; k++) { ctx.fillStyle = rgb(P.allot[k + 1]); ctx.fill(strips[k]); }
    ctx.strokeStyle = rgba(P.path, 0.95); ctx.lineWidth = Math.max(0.8, treeR * 0.36); ctx.stroke(pathsP);
    if (zoom >= 15) for (let k = 0; k < awn.length; k++) { ctx.fillStyle = rgb(P.awning[k]); ctx.fill(awn[k]); }
    if (!day) { ctx.fillStyle = 'rgba(255,232,190,0.8)'; ctx.fill(lamps); }
  },

  _drawAttractions(ctx, city, v, pxPerM, P) {
    const { s, ox, oy, size } = v;
    for (const a of city.attractions) {
      const R = Math.sqrt(((a.areaHa || 0) * 1e4) / Math.PI) * pxPerM;
      if (R < 7) continue;
      const X = ox + a.gx * s, Y = oy + a.gy * s;
      if (X < -R || Y < -R || X > size.x + R || Y > size.y + R) continue;
      // the landmark keeps a human size; bigger grounds are parkland around it
      drawMotif(ctx, P, a.type, X, Y, Math.min(R, 230), (a.idx || 0) * 97 + 13);
    }
  },

  _drawTrees(ctx, trees, n, P, zoom) {
    if (!n) return;
    const day = P === DAY;
    const sets = [[P.treeDark, P.treeLite], [P.forestDark, P.forestLite], [mix(P.treeGold, P.treeDark, 0.25), P.treeGold]];
    const dark = [new Path2D(), new Path2D(), new Path2D()], lite = [new Path2D(), new Path2D(), new Path2D()];
    const shadow = new Path2D();
    const doShadow = day && zoom >= 14.5;
    for (let q = 0; q < n; q++) {
      const x = trees.x[q], y = trees.y[q], rr = trees.r[q], k = trees.k[q];
      if (rr < 1.7) {
        if (doShadow) shadow.rect(x - rr + 0.9, y - rr + 0.7, rr * 2, rr * 2);
        dark[k].rect(x - rr, y - rr, rr * 2, rr * 2);
        if (rr > 1.1) lite[k].rect(x - rr, y - rr, rr * 1.1, rr * 1.1);
        continue;
      }
      if (doShadow) { shadow.moveTo(x + rr * 1.5, y + rr * 0.45); shadow.arc(x + rr * 0.5, y + rr * 0.45, rr, 0, TAU); }
      dark[k].moveTo(x + rr, y); dark[k].arc(x, y, rr, 0, TAU);
      const lr = rr * 0.58, lx = x - rr * 0.24, ly = y - rr * 0.28;
      lite[k].moveTo(lx + lr, ly); lite[k].arc(lx, ly, lr, 0, TAU);
    }
    if (doShadow && P.treeShadow) { ctx.fillStyle = P.treeShadow; ctx.fill(shadow); }
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = day ? rgb(sets[k][0]) : rgba(sets[k][0], 0.96); ctx.fill(dark[k]);
      ctx.fillStyle = day ? rgba(sets[k][1], 0.92) : rgba(sets[k][1], 0.55); ctx.fill(lite[k]);
    }
  },

  _facadePatterns(ctx, origin, P) {
    if (!this._patterns) this._patterns = {};
    const key = P.name;
    const pats = this._patterns[key] || (this._patterns[key] = facadeCanvases()[key].map(([l, r]) => [ctx.createPattern(l, 'repeat'), ctx.createPattern(r, 'repeat')]));
    const m = new DOMMatrix().translateSelf(-(origin.x % PAT), -(origin.y % PAT));
    for (const pr of pats) { pr[0].setTransform(m); pr[1].setTransform(m); }
    return pats;
  },

  // zoom 13.x: axis-aligned boxes, one fill per material and roof (shadow, front, top)
  _drawTowersLOD(ctx, buf, keys, nT, origin, P) {
    const day = P === DAY;
    const flat = day ? DAY_FLAT : NIGHT_FLAT;
    const pats = day ? null : this._facadePatterns(ctx, origin, P);
    const front = flat.map(() => new Path2D()), side = flat.map(() => new Path2D());
    const top = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const shadow = new Path2D();
    const sl = day ? SHADOW_LEN / EXTRUDE : 0.6;
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const X = buf.x[k], Y = buf.y[k], hu = Math.max(0.7, buf.hu[k]), hv = Math.max(0.7, buf.hv[k]), H = buf.hgt[k];
      const c = day ? buf.mat[k] : classOf(buf.fl[k]);
      const a = buf.a[k], ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
      const ex = hu * ca + hv * sa, ey = hu * sa + hv * ca; // half extents of the rotated box
      front[c].rect(X - ex, Y - ey - H, ex * 2, H + ey);
      if (day) side[c].rect(X + ex * 0.2, Y - ey - H, ex * 0.8, H + ey);
      top[buf.roof[k] & 3].rect(X - ex, Y - ey - H, ex * 2, ey * 2);
      shadow.rect(X - ex, Y - ey, ex * 2 + H * sl * SUN[0], ey * 2 + H * sl * SUN[1]);
    }
    ctx.globalAlpha = day ? P.shadowAlpha * 0.8 : 0.38;
    ctx.fillStyle = P.shadow; ctx.fill(shadow);
    ctx.globalAlpha = 1;
    for (let c = 0; c < flat.length; c++) {
      ctx.fillStyle = day ? flat[c][0] : pats[c][0]; ctx.fill(front[c]);
      if (day) { ctx.fillStyle = flat[c][1]; ctx.fill(side[c]); }
    }
    for (let c = 0; c < 4; c++) { ctx.fillStyle = rgb(P.roofs[c]); ctx.fill(top[c]); }
  },

  // Shadows: each base footprint swept away from the one sun. Drawn opaque (so overlaps do not
  // darken twice) into a low-res canvas; `fine` adds the far end of the footprint.
  _drawShadows(sctx, scale, buf, keys, nT, P, fine) {
    const day = P === DAY;
    sctx.save();
    sctx.setTransform(scale, 0, 0, scale, 0, 0);
    sctx.globalAlpha = fine ? 1 : P.shadowAlpha;
    sctx.fillStyle = P.shadow;
    let shadow = new Path2D();
    const SB = fine ? 7 : 31; // overlapping contours fill slowly: flush in small batches
    const sl = day ? SHADOW_LEN / EXTRUDE : 0.62;
    const sdx = SUN[0], sdy = SUN[1];
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const L2 = buf.hgt[k] * sl;
      const dx = sdx * L2, dy = sdy * L2;
      const ca = buf.ca[k], sa = buf.sa[k], hu = buf.hu[k] * 1.08, hv = buf.hv[k] * 1.08;
      const ux = ca * hu, uy = sa * hu, vx = -sa * hv, vy = ca * hv;
      const X = buf.x[k], Y = buf.y[k];
      // the two silhouette corners seen from the sun are a diagonal pair
      const d0 = (-ux - vx) * sdy - (-uy - vy) * sdx, d1 = (ux - vx) * sdy - (uy - vy) * sdx;
      const first = Math.abs(d0) > Math.abs(d1);
      const ax = first ? -ux - vx : ux - vx, ay = first ? -uy - vy : uy - vy;
      shadow.moveTo(X + ax, Y + ay); shadow.lineTo(X - ax, Y - ay);
      shadow.lineTo(X - ax + dx, Y - ay + dy); shadow.lineTo(X + ax + dx, Y + ay + dy);
      if (fine) {
        const bx = first ? ux - vx : -ux - vx, by = first ? uy - vy : -uy - vy;
        shadow.moveTo(X + ax + dx, Y + ay + dy); shadow.lineTo(X + bx + dx, Y + by + dy); shadow.lineTo(X - ax + dx, Y - ay + dy); shadow.lineTo(X - bx + dx, Y - by + dy);
      }
      if ((q & SB) === SB) { sctx.fill(shadow, 'nonzero'); shadow = new Path2D(); }
    }
    sctx.fill(shadow, 'nonzero');
    sctx.restore();
  },

  _drawTowers(ctx, city, buf, keys, nT, v, zoom, P, bridges) {
    const day = P === DAY;
    const fine = zoom >= 14.5;
    const pats = this._facadePatterns(ctx, v.origin, P);
    const flat = day ? DAY_FLAT : NIGHT_FLAT;
    const NF = flat.length;
    const cx4 = this._cx4 || (this._cx4 = new Float32Array(4)), cy4 = this._cy4 || (this._cy4 = new Float32Array(4));
    let ca = 1, sa = 0;
    const corners = (k, hu, hv, du, dv) => {
      const ux = ca * hu, uy = sa * hu, vx = -sa * hv, vy = ca * hv;
      const X = buf.x[k] + du * ca - dv * sa, Y = buf.y[k] + du * sa + dv * ca;
      cx4[0] = X - ux - vx; cy4[0] = Y - uy - vy;
      cx4[1] = X + ux - vx; cy4[1] = Y + uy - vy;
      cx4[2] = X + ux + vx; cy4[2] = Y + uy + vy;
      cx4[3] = X - ux + vx; cy4[3] = Y - uy + vy;
    };
    // fills close their subpaths on their own; only stroked outlines need closePath
    const quad = (path, ax, ay, bx, by, cxx, cyy, dx, dy) => { path.moveTo(ax, ay); path.lineTo(bx, by); path.lineTo(cxx, cyy); path.lineTo(dx, dy); };
    const roofQuad = (path, h) => quad(path, cx4[0], cy4[0] - h, cx4[1], cy4[1] - h, cx4[2], cy4[2] - h, cx4[3], cy4[3] - h);
    const rimQuad = (path, h) => { roofQuad(path, h); path.closePath(); };
    // a smaller quad on the current roof: half-sizes mU, mV and offsets oU, oV as fractions of the roof
    const inset = (path, h, mU, mV, oU, oV) => {
      const mx = (cx4[0] + cx4[2]) / 2, my = (cy4[0] + cy4[2]) / 2 - h;
      const ux = (cx4[1] - cx4[0]) / 2, uy = (cy4[1] - cy4[0]) / 2, vx = (cx4[3] - cx4[0]) / 2, vy = (cy4[3] - cy4[0]) / 2;
      const X = mx + ux * oU + vx * oV, Y = my + uy * oU + vy * oV;
      quad(path, X - ux * mU - vx * mV, Y - uy * mU - vy * mV, X + ux * mU - vx * mV, Y + uy * mU - vy * mV,
        X + ux * mU + vx * mV, Y + uy * mU + vy * mV, X - ux * mU + vx * mV, Y - uy * mU + vy * mV);
    };

    const prof = this.prof; let tp = prof ? performance.now() : 0;
    const mark = (name) => { if (prof) { const n = performance.now(); prof[name] = (prof[name] || 0) + n - tp; tp = n; } };
    // paved aprons: every building stands on its own terrace in the garden
    if (zoom >= 14.5) {
      let ap = new Path2D();
      const m = 4.5 * (buf.hu[keys[0] % 65536] / 24 || 1);
      ctx.fillStyle = rgba(P.court, day ? 0.6 : 0.5);
      for (let q = 0; q < nT; q++) {
        const k = keys[q] % 65536;
        ca = buf.ca[k]; sa = buf.sa[k];
        const e = Math.max(buf.pod[k], buf.hu[k] * 1.14) - buf.hu[k];
        corners(k, buf.hu[k] + e + m * 0.5, buf.hv[k] + e + m * 0.5, 0, 0);
        roofQuad(ap, 0);
        if ((q & 63) === 63) { ctx.fill(ap); ap = new Path2D(); }
      }
      ctx.fill(ap);
    }

    mark('aprons');
    if (fine) {
      const sctx = this._shadowCanvas.getContext('2d');
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, this._shadowCanvas.width, this._shadowCanvas.height);
      this._drawShadows(sctx, SHADOW_SCALE, buf, keys, nT, P, true);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = P.shadowAlpha;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this._shadowCanvas, 0, 0, this._canvas.width, this._canvas.height);
      ctx.restore();
    }
    mark('shadows');

    // towers, batched per fill style and tier level within thin screen-y bands (painter's order)
    const beaconFloors = Math.min(0.9 * MAX_TOWER_FLOORS, 0.85 * city.maxFloors);
    const beacons = new Path2D();
    let nBeacon = 0;
    const LV = 6;
    const BAND = fine ? 8 : 14; // px: painter's-order granularity for batched fills
    // sky bridges, bucketed by the screen band of their southern end
    const brMap = new Map();
    for (let o = 0; o < bridges.length; o += 6) {
      const X1 = bridges[o], Y1 = bridges[o + 1], X2 = bridges[o + 2], Y2 = bridges[o + 3], hh = bridges[o + 4];
      const b = Math.floor(Math.max(Y1, Y2) / BAND);
      let e = brMap.get(b);
      if (!e) { e = { p: new Path2D(), w: Math.max(1.3, 6 * bridges[o + 5]) }; brMap.set(b, e); }
      const dx = X2 - X1, dy = Y2 - Y1;
      e.p.moveTo(X1 + dx * 0.2, Y1 + dy * 0.2 - hh); e.p.lineTo(X2 - dx * 0.2, Y2 - dy * 0.2 - hh);
    }

    const newLevel = () => ({ face: new Array(NF * 4).fill(null), podL: null, podR: null, terr: [null, null], roof: [null, null, null, null], garden: null, pv: null, rim: null, ridge: null });
    let Pb = null, band = -1e9;
    const lvl = (n) => Pb[n] || (Pb[n] = newLevel());
    const rimCol = rgba(P.terraceRim, day ? 0.95 : 0.35), ridgeCol = rgb(P.roofRidge);
    // from further away the roofs calm down toward stone, so the city is not confetti
    const roofCol = P.roofs.map((c, q) => rgb(fine || !day ? c : mix(c, P.roofs[2], q === 0 ? 0.35 : 0.5)));
    const terrCol = P.terrace.map((c) => rgb(fine || !day ? c : mix(c, P.roofs[2], 0.25)));
    const flush = () => {
      if (!Pb) return;
      const br = brMap.get(band);
      if (br) {
        ctx.lineCap = 'butt';
        ctx.save(); ctx.translate(0, br.w * 0.5 + 0.6); ctx.strokeStyle = rgb(P.bridgeShade); ctx.lineWidth = br.w; ctx.stroke(br.p); ctx.restore();
        ctx.strokeStyle = rgb(P.bridge2); ctx.lineWidth = br.w; ctx.stroke(br.p);
        if (br.w > 2.2) { ctx.strokeStyle = rgb(P.bridgeGreen); ctx.lineWidth = br.w * 0.4; ctx.stroke(br.p); }
        ctx.lineCap = 'round';
        ctx.lineWidth = 1;
      }
      for (let n = 0; n < LV; n++) {
        const Lq = Pb[n];
        if (!Lq) continue;
        if (Lq.podL) { ctx.fillStyle = rgb(P.podFace); ctx.fill(Lq.podL); }
        if (Lq.podR) { ctx.fillStyle = rgb(P.podShade); ctx.fill(Lq.podR); }
        for (let c = 0; c < NF; c++) {
          const o = c * 4;
          if (Lq.face[o]) { ctx.fillStyle = flat[c][0]; ctx.fill(Lq.face[o]); }
          if (Lq.face[o + 1]) { ctx.fillStyle = pats[c][0]; ctx.fill(Lq.face[o + 1]); }
          if (Lq.face[o + 2]) { ctx.fillStyle = flat[c][1]; ctx.fill(Lq.face[o + 2]); }
          if (Lq.face[o + 3]) { ctx.fillStyle = pats[c][1]; ctx.fill(Lq.face[o + 3]); }
        }
        for (let c = 0; c < 2; c++) if (Lq.terr[c]) { ctx.fillStyle = terrCol[c]; ctx.fill(Lq.terr[c]); }
        for (let c = 0; c < 4; c++) if (Lq.roof[c]) { ctx.fillStyle = roofCol[c]; ctx.fill(Lq.roof[c]); }
        if (Lq.garden) { ctx.fillStyle = rgb(P.roofGarden); ctx.fill(Lq.garden); }
        if (Lq.pv) { ctx.fillStyle = rgb(P.pv); ctx.fill(Lq.pv); ctx.strokeStyle = rgba(P.pvLine, 0.8); ctx.stroke(Lq.pv); }
        if (Lq.ridge) { ctx.strokeStyle = ridgeCol; ctx.stroke(Lq.ridge); }
        if (Lq.rim) { ctx.strokeStyle = rimCol; ctx.stroke(Lq.rim); }
      }
      Pb = null;
    };
    const get = (arr, c) => arr[c] || (arr[c] = new Path2D());
    const TS = [1, 1, 1, 1], TH = [1, 1, 1, 1];
    ctx.lineWidth = 1;
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const b = Math.floor(buf.y[k] / BAND);
      if (b !== band) { flush(); band = b; }
      if (!Pb) Pb = new Array(LV).fill(null);
      const fl = buf.fl[k], H = buf.hgt[k], type = buf.type[k], seed = buf.seed[k], rt = buf.roof[k];
      const fc = day ? buf.mat[k] : classOf(fl);
      const hu = buf.hu[k], hv = buf.hv[k];
      const side = 2 * Math.min(hu, hv);
      const tex = side >= 6 ? 1 : 0;
      const rims = side > 9;
      const X = buf.x[k], Y = buf.y[k];
      ca = buf.ca[k]; sa = buf.sa[k];
      // tiers: scale of each tier's plan and the share of the height where it ends
      const h1r = hash2(seed, 3, 91), h2r = hash2(seed, 4, 92);
      let nTier = 1, dirU = 0, dirV = 0;
      if (side < 5) { TS[0] = 1; TH[0] = 1; }
      else if (type === 0) {
        nTier = fl < 14 || (side < 8 && fl < 44) ? 1 : fl < 30 || side < 8 ? 2 : fl < 60 ? 3 : 4;
        if (h1r < 0.22 && nTier > 1) nTier--;
        const step = nTier > 1 ? (0.36 + 0.14 * h2r) / (nTier - 1) : 0;
        for (let j = 0; j < nTier; j++) { TS[j] = 1.13 - j * step; TH[j] = nTier === 1 ? 1 : j === nTier - 1 ? 1 : (0.34 + 0.12 * h2r) + (j * (0.62 - 0.12 * h2r)) / (nTier - 1); }
        const d = (h1r * 97) | 0;
        if (d % 5 !== 0) { dirU = [1, -1, 0, 0][d % 4]; dirV = [0, 0, 1, -1][d % 4]; if (d % 3 === 0) { dirU = dirU || 1; dirV = dirV || -1; } }
      } else if (type === 1) { nTier = 2; TS[0] = 1; TS[1] = 0.7; TH[0] = 0.82 + 0.1 * h2r; TH[1] = 1; }
      else if (type === 2) { if (fl > 6 && h1r < 0.4) { nTier = 2; TS[0] = 1; TS[1] = 0.62; TH[0] = 0.78; TH[1] = 1; dirU = h2r < 0.5 ? 1 : -1; } else { TS[0] = 1; TH[0] = 1; } }
      else { nTier = fl > 26 ? 2 : 1; TS[0] = 1.06; TS[1] = 0.74; TH[0] = nTier === 2 ? 0.66 + 0.14 * h2r : 1; TH[1] = 1; }
      let level = 0, h0 = 0;
      // garden podium under slender towers
      if (type === 1 && buf.pod[k] > hu && side >= 6.5) {
        const ph = buf.podH[k];
        corners(k, buf.pod[k], buf.pod[k], 0, 0);
        const Lq = lvl(0);
        for (let e = 0; e < 4; e++) {
          const e2 = (e + 1) & 3;
          if (-(cx4[e2] - cx4[e]) <= 0) continue;
          const left = cy4[e2] - cy4[e] < 0;
          quad(left ? (Lq.podL || (Lq.podL = new Path2D())) : (Lq.podR || (Lq.podR = new Path2D())), cx4[e], cy4[e], cx4[e2], cy4[e2], cx4[e2], cy4[e2] - ph, cx4[e], cy4[e] - ph);
        }
        roofQuad(get(Lq.terr, seed & 1), ph);
        if (rims) rimQuad(Lq.rim || (Lq.rim = new Path2D()), ph);
        level = 1; h0 = ph;
      }
      for (let j = 0; j < nTier; j++) {
        const sc = TS[j], h1 = Math.max(h0 + 0.5, H * TH[j]);
        const Lq = lvl(Math.min(LV - 1, level));
        const top = j === nTier - 1;
        if (type === 3) {
          const r = hu * sc, yb = Y - h0, yt = Y - h1;
          const lit = get(Lq.face, fc * 4 + tex), shd = get(Lq.face, fc * 4 + 2 + tex);
          lit.moveTo(X - r, yt); lit.lineTo(X - r, yb); lit.arc(X, yb, r, Math.PI, 0, true); lit.lineTo(X + r, yt); lit.closePath();
          const xs = X + r * 0.18, a0 = Math.acos(0.18);
          shd.moveTo(xs, yt); shd.lineTo(xs, yb + r * Math.sin(a0)); shd.arc(X, yb, r, a0, 0, true); shd.lineTo(X + r, yt); shd.closePath();
          const rp = top ? get(Lq.roof, rt === 3 ? 2 : rt) : get(Lq.terr, (seed >> j) & 1);
          rp.moveTo(X + r, yt); rp.arc(X, yt, r, 0, TAU);
          if (rims) { const rm = Lq.rim || (Lq.rim = new Path2D()); rm.moveTo(X + r, yt); rm.arc(X, yt, r, 0, TAU); }
          if (top && fine && side > 8) {
            if (rt === 1) { const pp = Lq.pv || (Lq.pv = new Path2D()); pp.moveTo(X + r * 0.66, yt); pp.arc(X, yt, r * 0.66, 0, TAU); }
            else { const gp = Lq.garden || (Lq.garden = new Path2D()); gp.moveTo(X + r * 0.3, yt - r * 0.1); gp.arc(X - r * 0.2, yt - r * 0.1, r * 0.5, 0, TAU); }
          }
        } else {
          corners(k, hu * sc, hv * sc, dirU * (TS[0] - sc) * hu, dirV * (TS[0] - sc) * hv);
          for (let e = 0; e < 4; e++) {
            const e2 = (e + 1) & 3;
            if (-(cx4[e2] - cx4[e]) <= 0) continue; // faces whose outward normal points at the viewer
            const left = cy4[e2] - cy4[e] < 0;
            quad(get(Lq.face, fc * 4 + (left ? 0 : 2) + tex), cx4[e], cy4[e] - h0, cx4[e2], cy4[e2] - h0, cx4[e2], cy4[e2] - h1, cx4[e], cy4[e] - h1);
          }
          if (!top) roofQuad(get(Lq.terr, (seed >> j) & 1), h1);
          else {
            roofQuad(get(Lq.roof, rt), h1);
            if (fine && side * sc > 7) {
              const g1 = hash2(seed, 5, 93) - 0.5, g2 = hash2(seed, 6, 94) - 0.5;
              if (rt === 0) inset(Lq.garden || (Lq.garden = new Path2D()), h1, 0.55, 0.5, g1 * 0.5, g2 * 0.5);
              else if (rt === 1) {
                const pp = Lq.pv || (Lq.pv = new Path2D());
                if (side * sc > 13) { inset(pp, h1, 0.8, 0.3, 0, -0.44); inset(pp, h1, 0.8, 0.3, 0, 0.44); } else inset(pp, h1, 0.74, 0.74, 0, 0);
              } else if (rt === 2) inset(Lq.garden || (Lq.garden = new Path2D()), h1, 0.42, 0.42, g1 > 0 ? 0.42 : -0.42, g2 > 0 ? 0.42 : -0.42);
              else { const rg = Lq.ridge || (Lq.ridge = new Path2D()); rg.moveTo((cx4[0] + cx4[3]) / 2, (cy4[0] + cy4[3]) / 2 - h1); rg.lineTo((cx4[1] + cx4[2]) / 2, (cy4[1] + cy4[2]) / 2 - h1); }
            }
          }
          if (rims && (top || side * sc > 9)) rimQuad(Lq.rim || (Lq.rim = new Path2D()), h1);
        }
        h0 = h1; level++;
      }
      if (P.beacon && fl > beaconFloors && nBeacon < 4000 && hash2(seed, 1, 77) < 0.12) {
        beacons.moveTo(X + 1.4, Y - H - 2); beacons.arc(X, Y - H - 2, 1.4, 0, TAU);
        nBeacon++;
      }
    }
    flush();
    mark('towers');
    if (nBeacon) { ctx.fillStyle = P.beacon; ctx.fill(beacons); }
  },

  _drawRoads(ctx, city, v, pxPerM, zoom, P) {
    const { s, ox, oy, x0, y0, x1, y1, size } = v;
    const day = P === DAY;
    const roads = city.roads || [];
    const box = city.roadBoxes;
    const widthsM = RC.roadWidthsM;
    for (const rank of [3, 2, 1]) {
      const path = new Path2D();
      const dots = new Path2D();
      let any = false;
      const wpx = Math.max(rank === 1 ? 3 : rank === 2 ? 1.8 : 1, widthsM[rank] * pxPerM);
      const tr = Math.max(0.9, 4.6 * pxPerM), gap = Math.max(tr * 3.2, 5);
      const planted = day && rank < 3 && zoom >= 14.5;
      for (let k = 0; k < roads.length; k++) {
        const r = roads[k];
        if (r.rank !== rank) continue;
        if (box[k * 4 + 2] < x0 || box[k * 4] > x1 + 1 || box[k * 4 + 3] < y0 || box[k * 4 + 1] > y1 + 1) continue;
        const p = r.pts;
        let px = ox + p[0] * s, py = oy + p[1] * s, acc = 0;
        path.moveTo(px, py);
        for (let j = 2; j < p.length; j += 2) {
          const qx = ox + p[j] * s, qy = oy + p[j + 1] * s;
          path.lineTo(qx, qy);
          if (planted && !((px < -20 && qx < -20) || (py < -20 && qy < -20) || (px > size.x + 20 && qx > size.x + 20) || (py > size.y + 20 && qy > size.y + 20))) {
            // trees along the median (boulevards) or both kerbs (avenues)
            const len = Math.hypot(qx - px, qy - py) || 1;
            const nx = -(qy - py) / len, ny = (qx - px) / len;
            const off = rank === 1 ? 0 : wpx * 0.5 + tr * 0.7;
            for (let d = gap - acc; d < len; d += gap) {
              const tx = px + ((qx - px) * d) / len, ty = py + ((qy - py) * d) / len;
              if (rank === 1) { dots.moveTo(tx + tr, ty); dots.arc(tx, ty, tr, 0, TAU); } else {
                dots.moveTo(tx + nx * off + tr, ty + ny * off); dots.arc(tx + nx * off, ty + ny * off, tr, 0, TAU);
                dots.moveTo(tx - nx * off + tr, ty - ny * off); dots.arc(tx - nx * off, ty - ny * off, tr, 0, TAU);
              }
            }
            acc = (acc + len) % gap;
          }
          px = qx; py = qy;
        }
        any = true;
      }
      if (!any) continue;
      if (day) {
        ctx.strokeStyle = rgb(P.roadCase); ctx.lineWidth = wpx + Math.min(2, Math.max(0.8, wpx * 0.18)); ctx.stroke(path);
        ctx.strokeStyle = rgb(P.road); ctx.lineWidth = wpx; ctx.stroke(path);
        if (rank === 1) {
          // planted median with a tram line either side
          ctx.strokeStyle = rgb(P.median); ctx.lineWidth = Math.max(0.8, wpx * 0.3); ctx.stroke(path);
        } else if (rank === 2 && wpx > 4) {
          ctx.strokeStyle = rgba(P.tram, 0.55); ctx.lineWidth = Math.max(0.6, wpx * 0.08); ctx.stroke(path);
        }
        if (planted) { ctx.fillStyle = rgb(P.treeDark); ctx.fill(dots); }
      } else {
        // asphalt
        ctx.strokeStyle = 'rgba(10,10,15,0.92)';
        ctx.lineWidth = wpx;
        ctx.stroke(path);
        // street-light spill
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rank === 1 ? 'rgba(255,176,96,0.22)' : rank === 2 ? 'rgba(255,170,90,0.16)' : 'rgba(255,160,80,0.12)';
        ctx.lineWidth = wpx * 1.9 + 2;
        ctx.stroke(path);
        ctx.globalCompositeOperation = 'source-over';
        // lit traffic lanes
        ctx.strokeStyle = rank === 1 ? 'rgba(255,236,200,0.95)' : rank === 2 ? 'rgba(255,212,150,0.9)' : 'rgba(255,190,120,0.75)';
        ctx.lineWidth = Math.max(0.7, wpx * (rank === 3 ? 0.3 : 0.22));
        ctx.stroke(path);
      }
    }
  },

  _collectLabels(city, v, labels, zoom) {
    const { s, ox, oy, size } = v;
    if (zoom >= ATTRACTION_LABEL_ZOOM) {
      for (const a of city.attractions) {
        if (this._hiddenTypes.has(a.type) || a._shown === false) continue; // no label without its marker
        const x = ox + a.gx * s, y = oy + a.gy * s;
        if (x < -50 || y < -20 || x > size.x + 50 || y > size.y + 20) continue;
        const mr = zoom < 10 ? 9 : zoom < 12.5 ? 12.5 : 16; // marker radius at this zoom (style.css)
        labels.push({ x, y: y + mr + 11, my: y, mr, name: a.name, attr: true, pri: 0 });
      }
    }
    if (zoom < LABEL_ZOOM) return;
    // named parks: forest and large urban parks first, district parks from the detail zooms
    for (const p of city.parkList) {
      if (p.cls < 5 && zoom < (p.cls === 4 ? 12 : 14)) continue;
      const x = ox + p.gx * s, y = oy + p.gy * s;
      if (x < -50 || y < -20 || x > size.x + 50 || y > size.y + 20) continue;
      labels.push({ x, y, name: p.name, park: true, pri: p.cls >= 4 ? 1 : 3 });
    }
    for (const d of city.result.districts || []) {
      const x = ox + d.gx * s, y = oy + d.gy * s;
      if (x < -50 || y < -20 || x > size.x + 50 || y > size.y + 20) continue;
      labels.push({ x, y, name: d.name, pri: 2 });
    }
  },

  _drawLabels(ctx, labels, size) {
    if (!labels.length) return;
    const P = themeOf(this._theme);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // labels keep clear of the pins and their labels, and of every attraction marker
    const taken = [];
    if (this.keepOut) for (const r of this.keepOut()) taken.push([r[0] + this._pad.x, r[1] + this._pad.y, r[2] + this._pad.x, r[3] + this._pad.y]);
    for (const lb of labels) if (lb.attr) taken.push([lb.x - lb.mr, lb.my - lb.mr, lb.x + lb.mr, lb.my + lb.mr]);
    let drawn = 0;
    const fontD = '600 11.5px "Inter Tight", "Inter Tight Variable", system-ui, sans-serif';
    const fontA = 'italic 600 14px "Fraunces", "Fraunces Variable", Georgia, serif';
    const fontP = 'italic 500 12.5px "Fraunces", "Fraunces Variable", Georgia, serif';
    labels.sort((a, b) => a.pri - b.pri);
    for (const lb of labels) {
      if (drawn > 70) break;
      const serif = lb.attr || lb.park;
      const text = serif ? lb.name : lb.name.toUpperCase();
      ctx.font = lb.attr ? fontA : lb.park ? fontP : fontD;
      ctx.letterSpacing = serif ? '0px' : '1.6px';
      const tw = ctx.measureText(text).width + 12;
      const rect = [lb.x - tw / 2, lb.y - 9, lb.x + tw / 2, lb.y + 9];
      if (rect[0] < 4 || rect[2] > size.x - 4 || rect[1] < 4 || rect[3] > size.y - 4) continue;
      let hit = false;
      for (const r of taken) { if (rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1]) { hit = true; break; } }
      if (hit) continue;
      // attraction labels also keep their glyph marker clear
      taken.push(lb.attr ? [rect[0] - 10, rect[1] - 2, rect[2] + 10, rect[3] + 8] : [rect[0] - 22, rect[1] - 16, rect[2] + 22, rect[3] + 16]);
      ctx.lineWidth = lb.attr ? 4 : 3.5; ctx.strokeStyle = P.labelHalo;
      ctx.strokeText(text, lb.x, lb.y);
      ctx.fillStyle = lb.attr ? P.labelAttr : lb.park ? P.labelPark : P.label;
      ctx.fillText(text, lb.x, lb.y);
      drawn++;
    }
    ctx.letterSpacing = '0px';
  },
});

export { gridToLonLat };
