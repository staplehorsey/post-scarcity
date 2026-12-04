// Leaflet rendering for Megacity Sim.
//   - base layers (satellite / dark / topo), or none in synthetic mode
//   - hillshade overlay for synthetic terrain
//   - CityView: overview raster (city glow + roads at 3x) as L.imageOverlay
//   - DetailLayer: one viewport canvas that draws 2.5D towers, parks, lanes,
//     roads and district labels for every CityView at high zoom
// Uses the global `L` from Leaflet 1.9.4.

import { hash2, fbm, M2_PER_SQFT } from './geo.js';
import { gridToLonLat, lonLatToGrid } from './terrain.js';

export const DETAIL_ZOOM = 13;
const PAD = 0.15; // detail canvas margin, as a fraction of the viewport
export const LABEL_ZOOM = 11;
const FLOOR_M = 3.3;
const PLATE_SIDE_M = Math.sqrt(2322.6); // 25,000 sq ft footprint, about 48 m
const EXTRUDE = 0.3; // screen px of roof lift per px of real height (oblique view)
const MAX_TOWER_FLOORS = 220;
const CH = 16;            // chunk size (cells) for the cached tower layout
const CHUNK_CACHE = 320;  // chunks kept per city (LRU)
const TREC = 10, OREC = 5;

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

// Pin colors: warm and cool accents that read on dark imagery. No purple.
export const PIN_COLORS = ['#ffb547', '#4fd1c5', '#ff7a5c', '#a3e635', '#f472b6', '#60a5fa'];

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
}

// ---------------------------------------------------------------- pins

export function pinIcon({ color, index, active = false }) {
  const label = String(index + 1);
  const html = `
<div class="pin${active ? ' pin--active' : ''}" style="--pin:${color}">
  <span class="pin__pulse" aria-hidden="true"></span>
  <svg class="pin__svg" viewBox="0 0 36 48" width="36" height="48" aria-hidden="true">
    <path d="M18 46c0 0-15-15.6-15-27.5C3 9.9 9.7 3 18 3s15 6.9 15 15.5C33 30.4 18 46 18 46z"
      fill="var(--pin)" stroke="#0b0f17" stroke-width="2.2"/>
    <circle cx="18" cy="18.5" r="8.4" fill="#0b0f17"/>
    <text x="18" y="22.6" text-anchor="middle" font-size="11.5" font-weight="700"
      font-family="Inter Tight, system-ui, sans-serif" fill="var(--pin)">${label}</text>
  </svg>
</div>`;
  return L.divIcon({ html, className: 'pin-icon', iconSize: [36, 48], iconAnchor: [18, 46], popupAnchor: [0, -40] });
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

// Cheap portable blur: downscale then upscale with smoothing (works without ctx.filter).
function softBlur(src, factor) {
  const w = Math.max(1, Math.round(src.width / factor)), h = Math.max(1, Math.round(src.height / factor));
  const small = makeCanvas(w, h);
  const sctx = small.getContext('2d');
  sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(src, 0, 0, w, h);
  return small;
}

// ---------------------------------------------------------------- hillshade

// Dark shaded relief of a TerrainGrid, used in synthetic mode instead of tiles.
export function hillshadeCanvas(grid) {
  const { w, h, elev, water, cellSizeM } = grid;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const lx = -0.6, ly = -0.6, lz = 0.53; // light from the north-west
  for (let y = 0; y < h; y++) {
    const cs = cellSizeM[y] || 100;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, o = i * 4;
      const e = elev[i];
      if (water[i] || !(e > -1e6)) {
        const depth = Math.min(1, Math.max(0, -e / 1200));
        d[o] = 10 - 6 * depth; d[o + 1] = 26 - 14 * depth; d[o + 2] = 44 - 20 * depth; d[o + 3] = 255;
        continue;
      }
      const ex = (elev[y * w + Math.min(w - 1, x + 1)] - elev[y * w + Math.max(0, x - 1)]) / (2 * cs);
      const ey = (elev[Math.min(h - 1, y + 1) * w + x] - elev[Math.max(0, y - 1) * w + x]) / (2 * cs);
      const nx = -ex * 3, ny = -ey * 3, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      let shade = (nx * lx + ny * ly + nz * lz) / len;
      shade = Math.max(0, Math.min(1, shade * 1.15));
      const t = Math.min(1, Math.max(0, e / 2400));
      // hypsometric tint: dark olive lowlands -> brown -> grey rock
      const r = 34 + 46 * t, g = 40 + 30 * t, b = 30 + 34 * t;
      const k = 0.45 + 0.9 * shade;
      d[o] = r * k; d[o + 1] = g * k; d[o + 2] = b * k; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export class TerrainOverlay {
  constructor(map, grid) { this.map = map; this.grid = grid; this.url = null; this.overlay = null; }
  async add() {
    this.url = await canvasToObjectURL(hillshadeCanvas(this.grid));
    this.overlay = L.imageOverlay(this.url, gridBounds(this.grid), { pane: 'terrainPane', interactive: false, className: 'terrain-overlay' });
    this.overlay.addTo(this.map);
    return this;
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
  constructor(map, { grid, result, sqftPerPerson = 4500, platefM2 = 2322.6, index = 0 }) {
    this.map = map; this.grid = grid; this.result = result;
    this.sqftPerPerson = sqftPerPerson; this.platefM2 = platefM2; this.index = index;
    this.urls = []; this.overlays = []; this.opacity = 1;
    this.angle = null; this.ground = null; this.roadBoxes = null;
    this.bounds = gridBounds(grid);
    this.maxFloors = Math.max(1, result.stats?.total?.maxFloors || 200);
  }

  async add() {
    const city = this.drawCityCanvas();
    const roads = this.drawRoadCanvas();
    const [u1, u2] = await Promise.all([canvasToObjectURL(city), canvasToObjectURL(roads)]);
    this.urls.push(u1, u2);
    const opts = { pane: 'cityPane', interactive: false, opacity: this.opacity };
    this.overlays = [
      L.imageOverlay(u1, this.bounds, { ...opts, className: 'city-overlay' }),
      L.imageOverlay(u2, this.bounds, { ...opts, className: 'road-overlay' }),
    ];
    for (const o of this.overlays) o.addTo(this.map);
    this.ground = this.drawGroundCanvas();
    this.glow = this.drawGlowCanvas();
    this.prepareRoads();
    return this;
  }

  remove() {
    for (const o of this.overlays) this.map.removeLayer(o);
    for (const u of this.urls) revoke(u);
    this.overlays = []; this.urls = [];
    this.ground = null; this.glow = null;
    // drop the per-city caches so a re-grow does not keep the old city's memory alive
    this.chunks = null; this.angle = null; this.roadMask = null; this.roadBoxes = null;
  }

  setOpacity(o) { this.opacity = o; for (const ov of this.overlays) ov.setOpacity(o); }
  setOverviewVisible(v) {
    for (const ov of this.overlays) { const el = ov.getElement(); if (el) el.style.visibility = v ? '' : 'hidden'; }
  }

  // Glowing city lights at grid resolution.
  drawCityCanvas() {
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
      } else if (k === 2) {
        const v = 0.8 + 0.2 * hash2(x, y, 3);
        d[o] = 18 * v; d[o + 1] = 62 * v; d[o + 2] = 40 * v; d[o + 3] = 230;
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

  // Road network at up to 3x grid resolution.
  drawRoadCanvas() {
    const { w, h, roads } = this.result;
    const scale = Math.max(1, Math.min(3, 4096 / Math.max(w, h)));
    const c = makeCanvas(w * scale, h * scale);
    const ctx = c.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const styles = {
      1: { glow: 'rgba(255,214,150,0.22)', gw: 7, color: 'rgba(255,244,222,1)', width: 2.2 },
      2: { glow: 'rgba(255,190,110,0.14)', gw: 3.6, color: 'rgba(255,214,150,0.9)', width: 1.2 },
      3: { glow: null, gw: 0, color: 'rgba(255,186,110,0.6)', width: 0.6 },
    };
    for (const rank of [3, 2, 1]) {
      const st = styles[rank];
      ctx.beginPath();
      for (const r of roads || []) {
        if (r.rank !== rank) continue;
        const p = r.pts;
        if (!p || p.length < 4) continue;
        ctx.moveTo(p[0] * scale, p[1] * scale);
        for (let j = 2; j < p.length; j += 2) ctx.lineTo(p[j] * scale, p[j + 1] * scale);
      }
      if (st.glow) { ctx.strokeStyle = st.glow; ctx.lineWidth = st.gw; ctx.stroke(); }
      ctx.strokeStyle = st.color; ctx.lineWidth = st.width; ctx.stroke();
    }
    return c;
  }

  // Land-use ground tint for the detail view (upscaled smoothly so edges look soft), plus
  // a warm reflection of the city lights on the water right next to it.
  drawGroundCanvas() {
    const { w, h, kind } = this.result;
    const water = this.grid.water;
    const N = w * h;
    // distance (0..2 cells) from claimed land, by a separable 5x5 dilation
    const near = new Uint8Array(N), tmp = new Uint8Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let d = -2; d <= 2; d++) { const xx = x + d; if (xx >= 0 && xx < w && kind[y * w + xx] && kind[y * w + xx] !== 4) { const v = 3 - Math.abs(d); if (v > m) m = v; } }
      tmp[y * w + x] = m;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0;
      for (let d = -2; d <= 2; d++) { const yy = y + d; if (yy >= 0 && yy < h) { const v = tmp[yy * w + x] - Math.abs(d); if (v > m) m = v; } }
      near[y * w + x] = m;
    }
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < N; i++) {
      const k = kind[i];
      const o = i * 4;
      if (!k || k === 4) {
        if (water[i] && near[i]) { const a = near[i] === 3 ? 150 : near[i] === 2 ? 95 : 45; d[o] = 92; d[o + 1] = 66; d[o + 2] = 40; d[o + 3] = a; }
        continue;
      }
      if (k === 1) { d[o] = 18; d[o + 1] = 18; d[o + 2] = 25; d[o + 3] = 238; }
      else if (k === 2) { d[o] = 18; d[o + 1] = 50; d[o + 2] = 32; d[o + 3] = 242; }
      else if (k === 3) { d[o] = 28; d[o + 1] = 74; d[o + 2] = 72; d[o + 3] = 242; }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Soft light pooling under the towers in the detail view (one upscaled drawImage per frame).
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
    const roads = this.result.roads || [];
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
    // Road mask at roughly 50 m resolution: towers are not placed on arterials,
    // so the big streets read as open canyons between the blocks.
    const { w, h } = this.result;
    const cell = this.grid.cellSizeM[h >> 1] || 100;
    let f = Math.max(1, Math.min(4, Math.round(cell / 50)));
    while (f > 1 && w * h * f * f > 12e6) f--;
    const W = w * f, Hh = h * f;
    const mask = new Uint8Array(W * Hh);
    const subM = cell / f;
    for (const r of roads) {
      const half = (r.rank === 1 ? 30 : r.rank === 2 ? 18 : 8) / subM; // half-width in mask cells
      const rad = Math.max(0, Math.floor(half));
      const p = r.pts;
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
    }
    this.roadMask = mask; this.maskF = f; this.maskW = W; this.maskH = Hh;
  }

  // Street direction of a cell: vector to an ancestor a few links up the growth tree.
  cellAngle(i) {
    if (!this.angle) { this.angle = new Float32Array(this.result.w * this.result.h).fill(NaN); }
    const a = this.angle[i];
    if (a === a) return a;
    const { parent, w } = this.result;
    let p = i;
    for (let s = 0; s < 4; s++) { const q = parent[p]; if (q < 0) break; p = q; }
    let ang;
    if (p === i) ang = hash2(i % w, (i / w) | 0, 5) * Math.PI;
    else ang = Math.atan2(((p / w) | 0) - ((i / w) | 0), (p % w) - (i % w));
    ang += (hash2(i % w, (i / w) | 0, 9) - 0.5) * 0.12;
    this.angle[i] = ang;
    return ang;
  }

  // ---- cached tower layout, per CH x CH chunk of cells (grid coords + meters, zoom independent)
  // Tower record (TREC floats): gx, gy, angle, halfU m, halfV m, floors, type, podium half m, podium floors, seed
  //   type 0 = square tower, 1 = slender tower on a podium, 2 = mid-rise slab
  // Open record (OREC floats): gx, gy, angle, half m, type (0 plaza, 1 pocket green)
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
    const r = this.result, g = this.grid, w = r.w, h = r.h;
    const { kind, floors, towers } = r;
    const hv = r.hvar;
    const T = [], O = [];
    const mask = this.roadMask, mf = this.maskF, mW = this.maskW, mH = this.maskH;
    const fl = this._flBuf || (this._flBuf = new Float32Array(512));
    const ord = this._ordBuf || (this._ordBuf = new Float64Array(512));
    const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(w, x0 + CH), y1 = Math.min(h, y0 + CH);
    for (let y = y0; y < y1; y++) {
      const cellM = g.cellSizeM[y];
      for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        if (kind[i] !== 1) continue;
        const tw = towers[i];
        let n = Math.floor(tw);
        if (hash2(x, y, 21) < tw - n) n++;
        n = Math.min(n, 300);
        if (!n) continue;
        const F = floors[i];
        const spread = hv ? hv[i] / 255 : 0.35;
        towerFloors(i, n, F, spread, fl);
        const ang = this.cellAngle(i);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        // Slots in an even number of rows either side of the local street through the cell
        // center (which runs along `ang`), with ~30% spare slots for plazas and greens.
        // spare share varies by neighborhood: tight downtown blocks, leafy villages
        const open = 1.12 + 0.9 * fbm(x * 0.09 + 4.1, y * 0.09 - 2.7, 77, 2) * (F < 40 ? 1.2 : F > 110 ? 0.5 : 0.85);
        let slots = n === 1 ? (cellM > 90 ? 2 : 1) : Math.ceil(n * open);
        const rows = n < 2 ? 1 : Math.max(2, 2 * Math.round(Math.sqrt(slots) / 2));
        const cols = Math.ceil(slots / rows);
        slots = rows * cols;
        for (let k = 0; k < slots; k++) ord[k] = Math.floor(hash2(i, k, 41) * 1e6) * 1024 + k;
        const os = ord.subarray(0, slots).sort();
        const pitchU = cellM / cols, pitchV = cellM / rows;
        for (let q = 0; q < slots; q++) {
          const slot = os[q] % 1024;
          const rr = Math.floor(slot / cols), cc = slot % cols;
          let u = ((cc + 0.5) / cols - 0.5) * 0.92, v = rows > 1 ? ((rr + 0.5) / rows - 0.5) * 0.9 : 0;
          if (rows > 1) v += v > 0 ? 0.035 : -0.035;
          const hs = hash2(i, slot, 43);
          u += (hash2(i, slot, 31) - 0.5) * (0.14 / cols);
          v += (hash2(i, slot, 32) - 0.5) * (0.1 / rows);
          const gx = x + 0.5 + u * ca - v * sa, gy = y + 0.5 + u * sa + v * ca;
          if (q >= n) {
            // spare slot: small paved square, or a pocket green
            if (hs < 0.7) O.push(gx, gy, ang, Math.min(pitchU, pitchV) * (0.36 + 0.08 * hash2(i, slot, 44)), hs < (F > 50 ? 0.4 : 0.2) ? 0 : 1);
            continue;
          }
          if (mask) {
            const mx = Math.floor(gx * mf), my = Math.floor(gy * mf);
            if (mx >= 0 && my >= 0 && mx < mW && my < mH && mask[my * mW + mx]) continue;
          }
          const f = fl[q];
          const hb = hash2(i, slot, 34);
          let type = 0, hu, hvv, pod = 0, podF = 0, a = ang;
          if (f >= 90) {
            type = 1;
            hu = hvv = 0.5 * PLATE_SIDE_M * (0.86 + 0.14 * hb);
            pod = 0.5 * PLATE_SIDE_M * (1.35 + 0.35 * hash2(i, slot, 36));
            podF = 3 + Math.floor(4 * hash2(i, slot, 37));
          } else if (f < 24) {
            type = 2;
            hu = 0.5 * PLATE_SIDE_M * (1.5 + 0.3 * hb); hvv = 0.5 * PLATE_SIDE_M * (0.6 + 0.12 * hb);
          } else {
            hu = hvv = 0.5 * PLATE_SIDE_M * (0.85 + 0.3 * hb);
            if (hash2(i, slot, 33) < 0.12) a += 0.785;
          }
          hu = Math.min(hu, 0.47 * pitchU); hvv = Math.min(hvv, 0.47 * pitchV);
          pod = Math.min(pod, 0.49 * Math.min(pitchU, pitchV));
          T.push(gx, gy, a, hu, hvv, f, type, pod, podF, (i * 31 + slot) >>> 0);
        }
      }
    }
    const midY = Math.min(h - 1, (y0 + y1) >> 1);
    return { t: Float32Array.from(T), o: Float32Array.from(O), n: T.length / TREC, cellM: g.cellSizeM[midY] };
  }

  cellIndexAt(latlng) {
    const { gx, gy } = lonLatToGrid(this.grid, latlng.lng, latlng.lat);
    const x = Math.floor(gx), y = Math.floor(gy);
    if (x < 0 || y < 0 || x >= this.grid.w || y >= this.grid.h) return -1;
    return y * this.grid.w + x;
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
    };
    if (kind === 1) {
      info.floors = r.floors[i];
      info.towers = r.towers[i];
      info.people = (r.towers[i] * r.floors[i] * this.platefM2) / (this.sqftPerPerson * M2_PER_SQFT);
    }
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

// ---------------------------------------------------------------- detail layer

// Height classes: colors graded by height so tall clusters pop and villages stay warm and low-key.
// Precomputed strings and patterns so the hot loop never formats colors.
const NC = 8;
const classOf = (f) => Math.min(NC - 1, (floorsT(f) * NC) | 0);
const mixc = (a, b, m) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * m)},${Math.round(a[1] + (b[1] - a[1]) * m)},${Math.round(a[2] + (b[2] - a[2]) * m)})`;
const ROOF = [], RIM = [], CROWN = [], FACE_FLAT_L = [], FACE_FLAT_R = [], LOD_TOP = [];
for (let k = 0; k < NC; k++) {
  const t = k / (NC - 1);
  const c = ramp(0.25 + 0.75 * t);
  // villages: dusky warm roofs; towers: darker glass roofs with bright lit rims at the top
  ROOF.push(mixc([22, 20, 24], c, 0.07 + 0.13 * t));
  RIM.push(`rgba(${c.map(Math.round).join(',')},${(0.08 + 0.32 * t * t).toFixed(2)})`);
  CROWN.push(mixc([30, 28, 32], c, 0.1 + 0.2 * t));
  FACE_FLAT_L.push(mixc([16, 17, 26], c, 0.12 + 0.55 * t * t));
  FACE_FLAT_R.push(mixc([9, 10, 18], c, 0.06 + 0.3 * t * t));
  LOD_TOP.push(mixc([24, 22, 26], c, 0.08 + 0.3 * t * t));
}

// Facade textures: dark glass with lit windows, one per height class and side. Taller classes
// get denser, whiter windows. Patterns are anchored to world pixels so windows do not swim.
const PAT = 60;
function makeFacade(t, side, seed) {
  const c = makeCanvas(PAT, PAT), ctx = c.getContext('2d');
  const [r, g, b] = ramp(0.2 + 0.8 * t);
  const base = side ? [8, 9, 16] : [13, 14, 24];
  const m = side ? 0.02 + 0.12 * t * t : 0.04 + 0.26 * t * t;
  ctx.fillStyle = `rgb(${Math.round(base[0] + (r - base[0]) * m)},${Math.round(base[1] + (g - base[1]) * m)},${Math.round(base[2] + (b - base[2]) * m)})`;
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
const FACADE_CANVASES = [];
for (let k = 0; k < NC; k++) FACADE_CANVASES.push([makeFacade(k / (NC - 1), 0, 101 + k), makeFacade(k / (NC - 1), 1, 201 + k)]);
const POD_FACE = 'rgb(38,30,24)', POD_ROOF = 'rgb(30,28,30)', POD_LIT = 'rgba(255,196,120,0.55)';
const BAND = 8; // px: painter's-order granularity for batched fills
const SHADOW_SCALE = 0.5;

// Guarded so a blocked Leaflet CDN shows the app's friendly error instead of a blank page.
export const DetailLayer = typeof L === 'undefined' ? null : L.Layer.extend({
  initialize(opts = {}) {
    this._cities = [];
    this._raf = 0;
    this._opacity = 1;
    this._reduced = !!opts.reducedMotion;
    this.lastFrameMs = 0;
    this.lastTowerCount = 0;
  },

  setCities(cities) { this._cities = cities.slice(); this.redraw(); },
  setOpacity(o) { this._opacity = o; if (this._canvas) this._canvas.style.opacity = String(o); },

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
    this._resize();
    this.redraw();
  },

  onRemove(map) {
    map.off('moveend resize viewreset', this.redraw, this);
    map.off('move', this._onMove, this);
    map.off('zoomstart', this._onZoomStart, this);
    map.off('zoomend', this._onZoomEnd, this);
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

  _onZoomStart() {
    this._zooming = true;
    if (this._canvas) this._canvas.style.visibility = 'hidden';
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
    // Shadows are drawn at half resolution: soft edges for free and a quarter of the pixels.
    const sc = this._shadowCanvas || (this._shadowCanvas = document.createElement('canvas'));
    const sw = Math.max(1, Math.round(size.x * SHADOW_SCALE)), sh = Math.max(1, Math.round(size.y * SHADOW_SCALE));
    if (sc.width !== sw || sc.height !== sh) { sc.width = sw; sc.height = sh; }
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const zoom = map.getZoom();
    const detail = zoom >= DETAIL_ZOOM;
    for (const city of this._cities) city.setOverviewVisible(!detail);
    if (!this._cities.length) return;
    this._drawnAt = map.getPixelBounds().min;
    const origin = this._drawnAt.subtract(pad);
    const labels = [];
    let towerCount = 0;
    for (const city of this._cities) {
      const view = this._cityViewport(city, origin, size, zoom);
      if (!view) continue;
      if (detail) towerCount += this._drawCityDetail(ctx, city, view, zoom);
      if (zoom >= LABEL_ZOOM) this._collectLabels(city, view, labels, zoom);
    }
    this._drawLabels(ctx, labels, size);
    this.lastTowerCount = towerCount;
    this.lastFrameMs = performance.now() - t0;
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

  _drawCityDetail(ctx, city, v, zoom) {
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    const r = city.result, g = city.grid, w = r.w;
    const { kind, parent, flow } = r;

    // 1. ground tint + light pooling between the towers
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
    ctx.drawImage(city.ground, x0, y0, sw, sh, ox + x0 * s, oy + y0 * s, sw * s, sh * s);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = zoom >= 15 ? 0.08 : 0.13;
    ctx.drawImage(city.glow, x0, y0, sw, sh, ox + x0 * s, oy + y0 * s, sw * s, sh * s);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    const pxPerM = s / g.cellSizeM[(y0 + y1) >> 1];

    // 2. local street fabric: the growth tree's links, smoothed into curves. Skipped in parks;
    //    on fine grids only the busier links, so lanes stay about 150 m apart or more.
    const cellM = g.cellSizeM[(y0 + y1) >> 1];
    const minFlow = cellM >= 150 ? 0 : Math.ceil((150 / cellM) ** 2);
    const lanes = new Path2D();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        const k = kind[i];
        if (!k || k === 2) continue;
        const p = parent[i];
        if (p < 0 || (minFlow && flow[i] < minFlow)) continue;
        const px = p % w, py = (p / w) | 0;
        const pp = parent[p];
        const ax = ox + (x + 0.5) * s, ay = oy + (y + 0.5) * s;
        const bx = ox + (px + 0.5) * s, by = oy + (py + 0.5) * s;
        if (pp >= 0) {
          const cx = ox + ((pp % w) + 0.5) * s, cy = oy + (((pp / w) | 0) + 0.5) * s;
          lanes.moveTo((ax + bx) / 2, (ay + by) / 2);
          lanes.quadraticCurveTo(bx, by, (bx + cx) / 2, (by + cy) / 2);
        } else { lanes.moveTo(ax, ay); lanes.lineTo(bx, by); }
      }
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const laneW = Math.max(0.8, 9 * pxPerM);
    ctx.strokeStyle = 'rgb(9,9,13)'; ctx.lineWidth = laneW * 1.5; ctx.stroke(lanes);
    ctx.strokeStyle = zoom >= 15 ? 'rgba(255,184,112,0.16)' : 'rgba(255,184,112,0.3)'; ctx.lineWidth = laneW; ctx.stroke(lanes);
    if (zoom >= 14.5) { ctx.strokeStyle = 'rgba(255,214,160,0.55)'; ctx.lineWidth = Math.max(0.6, laneW * 0.14); ctx.stroke(lanes); }

    // 3. trees in parks, lamp-lit paths on promenades
    const treeR = Math.max(0.9, 7 * pxPerM);
    const treesPerCell = Math.min(40, Math.max(2, Math.round((s * s) / (treeR * treeR * 14))));
    const dark = new Path2D(), lite = new Path2D(), lamps = new Path2D();
    let nLamp = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        const k = kind[i];
        if (k !== 2 && k !== 3) continue;
        const n = k === 3 ? Math.ceil(treesPerCell * 0.25) : treesPerCell;
        for (let q = 0; q < n; q++) {
          const tx = ox + (x + hash2(i, q, 11)) * s, ty = oy + (y + hash2(i, q, 12)) * s;
          const rr = treeR * (0.7 + 0.6 * hash2(i, q, 13));
          if (rr < 1.8) {
            if (q & 1) lite.rect(tx - rr * 0.6, ty - rr * 0.6, rr * 1.2, rr * 1.2);
            else dark.rect(tx - rr, ty - rr, rr * 2, rr * 2);
            continue;
          }
          dark.moveTo(tx + rr, ty); dark.arc(tx, ty, rr, 0, 6.283);
          lite.moveTo(tx - rr * 0.25 + rr * 0.45, ty - rr * 0.3); lite.arc(tx - rr * 0.25, ty - rr * 0.3, rr * 0.45, 0, 6.283);
        }
        if (k === 3 && zoom >= 14 && nLamp < 6000) {
          const nl = Math.max(1, Math.round(s / 18));
          for (let q = 0; q < nl; q++) {
            const lx = ox + (x + hash2(i, q, 15)) * s, ly = oy + (y + hash2(i, q, 16)) * s;
            lamps.rect(lx - 0.8, ly - 0.8, 1.6, 1.6); nLamp++;
          }
        }
      }
    }
    ctx.fillStyle = 'rgba(12,36,22,0.96)'; ctx.fill(dark);
    ctx.fillStyle = 'rgba(70,128,78,0.55)'; ctx.fill(lite);
    if (nLamp) { ctx.fillStyle = 'rgba(255,226,170,0.85)'; ctx.fill(lamps); }

    // 4. arterials
    this._drawRoads(ctx, city, v, pxPerM, zoom);

    // 5. towers and open spaces from the chunk cache, projected to the screen
    let cap = 60000;
    const buf = this._buf || (this._buf = {
      x: new Float32Array(cap), y: new Float32Array(cap), a: new Float32Array(cap), hu: new Float32Array(cap), hv: new Float32Array(cap),
      hgt: new Float32Array(cap), fl: new Float32Array(cap), type: new Uint8Array(cap), pod: new Float32Array(cap), podH: new Float32Array(cap),
      seed: new Uint32Array(cap), key: new Float64Array(cap),
    });
    cap = buf.x.length;
    let nT = 0;
    // open spaces: small batches (big multi-contour paths fill slowly), lamps as tiny rects
    const opens = [[], []];
    let plazaLamp = new Path2D(), nOpen = 0;
    const cx0 = Math.floor(x0 / CH), cy0 = Math.floor(y0 / CH), cx1 = Math.floor(x1 / CH), cy1 = Math.floor(y1 / CH);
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
          buf.x[nT] = X; buf.y[nT] = Y; buf.a[nT] = t[o + 2];
          buf.hu[nT] = t[o + 3] * ppm; buf.hv[nT] = t[o + 4] * ppm;
          buf.fl[nT] = t[o + 5]; buf.hgt[nT] = t[o + 5] * hk;
          buf.type[nT] = t[o + 6]; buf.pod[nT] = t[o + 7] * ppm; buf.podH[nT] = t[o + 8] * hk;
          buf.seed[nT] = t[o + 9];
          buf.key[nT] = (Math.round(Y * 4) + 4096) * 65536 + nT;
          nT++;
        }
        if (zoom >= 14) {
          const op = ch.o;
          for (let o = 0; o < op.length; o += OREC) {
            const X = ox + op[o] * s, Y = oy + op[o + 1] * s;
            if (X < sx0 || X > sx1 || Y < sy0 || Y > sy1) continue;
            const hs = op[o + 3] * ppm, a = op[o + 2];
            const c = Math.cos(a) * hs, sn = Math.sin(a) * hs;
            const list = opens[op[o + 4] === 0 ? 0 : 1];
            if (!list.length || (nOpen++ & 127) === 127) list.push(new Path2D());
            const P = list[list.length - 1];
            P.moveTo(X - c + sn, Y - sn - c); P.lineTo(X + c + sn, Y + sn - c); P.lineTo(X + c - sn, Y + sn + c); P.lineTo(X - c - sn, Y - sn + c); P.closePath();
            if (op[o + 4] === 0 && hs > 3) plazaLamp.rect(X - 1, Y - 1, 2, 2);
          }
        }
      }
    }
    if (zoom >= 14) {
      ctx.fillStyle = 'rgb(58,52,48)'; for (const p of opens[0]) ctx.fill(p);
      ctx.fillStyle = 'rgb(22,58,36)'; for (const p of opens[1]) ctx.fill(p);
      ctx.fillStyle = 'rgba(255,232,190,0.8)'; ctx.fill(plazaLamp);
    }
    if (!nT) return 0;
    const keys = buf.key.subarray(0, nT).sort();

    // Far LOD (zoom 13.x): tens of thousands of 3 px towers, a handful of fills.
    if (zoom < 14) { this._drawTowersLOD(ctx, buf, keys, nT, v.origin); return nT; }

    // 6. shadows: footprint swept toward the south-east (opaque into a side canvas, one alpha blit)
    const sctx = this._shadowCanvas.getContext('2d');
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, this._shadowCanvas.width, this._shadowCanvas.height);
    sctx.setTransform(SHADOW_SCALE, 0, 0, SHADOW_SCALE, 0, 0);
    sctx.fillStyle = '#000';
    let shadow = new Path2D();
    const SB = 7; // overlapping contours fill slowly: flush every 8 shadows
    const sdx = 0.55, sdy = 0.35;
    const cx4 = this._cx4 || (this._cx4 = new Float32Array(4)), cy4 = this._cy4 || (this._cy4 = new Float32Array(4));
    const corners = (k, hu, hv) => {
      const a = buf.a[k], ca = Math.cos(a), sa = Math.sin(a);
      const ux = ca * hu, uy = sa * hu, vx = -sa * hv, vy = ca * hv;
      const X = buf.x[k], Y = buf.y[k];
      cx4[0] = X - ux - vx; cy4[0] = Y - uy - vy;
      cx4[1] = X + ux - vx; cy4[1] = Y + uy - vy;
      cx4[2] = X + ux + vx; cy4[2] = Y + uy + vy;
      cx4[3] = X - ux + vx; cy4[3] = Y - uy + vy;
    };
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const L2 = buf.hgt[k] * 1.1;
      const dx = sdx * L2, dy = sdy * L2;
      corners(k, buf.hu[k], buf.hv[k]);
      let amin = 0, amax = 0, vmin = Infinity, vmax = -Infinity;
      for (let c = 0; c < 4; c++) {
        const val = (cx4[c] - buf.x[k]) * sdy - (cy4[c] - buf.y[k]) * sdx;
        if (val < vmin) { vmin = val; amin = c; }
        if (val > vmax) { vmax = val; amax = c; }
      }
      shadow.moveTo(cx4[amin], cy4[amin]);
      shadow.lineTo(cx4[amax], cy4[amax]);
      shadow.lineTo(cx4[amax] + dx, cy4[amax] + dy);
      shadow.lineTo(cx4[amin] + dx, cy4[amin] + dy);
      shadow.closePath();
      if ((q & SB) === SB) { sctx.fill(shadow); shadow = new Path2D(); }
    }
    sctx.fill(shadow);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.5;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this._shadowCanvas, 0, 0, this._canvas.width, this._canvas.height);
    ctx.restore();

    // 7. towers, batched per fill style within thin screen-y bands (painter's order by band)
    const pats = this._facadePatterns(ctx, v.origin);
    const beaconFloors = Math.min(0.9 * MAX_TOWER_FLOORS, 0.85 * city.maxFloors);
    const beacons = new Path2D();
    let nBeacon = 0;
    let P = null; // lazily created paths of the current band
    const newBand = () => ({
      podF: null, podR: null, podL: null, fL: new Array(NC).fill(null), fR: new Array(NC).fill(null),
      fLf: new Array(NC).fill(null), fRf: new Array(NC).fill(null), roof: new Array(NC).fill(null), rim: new Array(NC).fill(null), crown: new Array(NC).fill(null),
    });
    const get = (arr, c) => arr[c] || (arr[c] = new Path2D());
    const flush = () => {
      if (!P) return;
      if (P.podF) { ctx.fillStyle = POD_FACE; ctx.fill(P.podF); }
      if (P.podL) { ctx.fillStyle = POD_LIT; ctx.fill(P.podL); }
      if (P.podR) { ctx.fillStyle = POD_ROOF; ctx.fill(P.podR); }
      for (let c = 0; c < NC; c++) {
        if (P.fL[c]) { ctx.fillStyle = pats[c][0]; ctx.fill(P.fL[c]); }
        if (P.fR[c]) { ctx.fillStyle = pats[c][1]; ctx.fill(P.fR[c]); }
        if (P.fLf[c]) { ctx.fillStyle = FACE_FLAT_L[c]; ctx.fill(P.fLf[c]); }
        if (P.fRf[c]) { ctx.fillStyle = FACE_FLAT_R[c]; ctx.fill(P.fRf[c]); }
      }
      for (let c = 0; c < NC; c++) {
        if (P.roof[c]) { ctx.fillStyle = ROOF[c]; ctx.fill(P.roof[c]); }
        if (P.rim[c]) { ctx.strokeStyle = RIM[c]; ctx.stroke(P.rim[c]); }
        if (P.crown[c]) { ctx.fillStyle = CROWN[c]; ctx.fill(P.crown[c]); }
      }
      P = null;
    };
    const quad = (path, ax, ay, bx, by, cxx, cyy, dx, dy) => { path.moveTo(ax, ay); path.lineTo(bx, by); path.lineTo(cxx, cyy); path.lineTo(dx, dy); path.closePath(); };
    ctx.lineWidth = 1;
    let band = -1e9;
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const b = Math.floor(buf.y[k] / BAND);
      if (b !== band) { flush(); band = b; }
      if (!P) P = newBand();
      const fl = buf.fl[k], H = buf.hgt[k];
      const c = classOf(fl);
      const side = 2 * Math.min(buf.hu[k], buf.hv[k]);
      // podium under slender towers
      if (buf.type[k] === 1 && buf.pod[k] > buf.hu[k]) {
        const ph = buf.podH[k];
        corners(k, buf.pod[k], buf.pod[k]);
        for (let e = 0; e < 4; e++) {
          const e2 = (e + 1) & 3;
          if (-(cx4[e2] - cx4[e]) <= 0) continue;
          quad(P.podF || (P.podF = new Path2D()), cx4[e], cy4[e], cx4[e2], cy4[e2], cx4[e2], cy4[e2] - ph, cx4[e], cy4[e] - ph);
          if (ph > 2.5) { const m = 0.35; quad(P.podL || (P.podL = new Path2D()), cx4[e], cy4[e] - ph * m, cx4[e2], cy4[e2] - ph * m, cx4[e2], cy4[e2] - ph * (m + 0.18), cx4[e], cy4[e] - ph * (m + 0.18)); }
        }
        quad(P.podR || (P.podR = new Path2D()), cx4[0], cy4[0] - ph, cx4[1], cy4[1] - ph, cx4[2], cy4[2] - ph, cx4[3], cy4[3] - ph);
      }
      corners(k, buf.hu[k], buf.hv[k]);
      const textured = side >= 5;
      for (let e = 0; e < 4; e++) {
        const e2 = (e + 1) & 3;
        const ex = cx4[e2] - cx4[e], ey = cy4[e2] - cy4[e];
        if (-ex <= 0) continue; // faces whose outward normal points at the viewer (screen +y)
        const left = ey < 0;
        const path = textured ? get(left ? P.fL : P.fR, c) : get(left ? P.fLf : P.fRf, c);
        quad(path, cx4[e], cy4[e], cx4[e2], cy4[e2], cx4[e2], cy4[e2] - H, cx4[e], cy4[e] - H);
      }
      const roof = get(P.roof, c);
      quad(roof, cx4[0], cy4[0] - H, cx4[1], cy4[1] - H, cx4[2], cy4[2] - H, cx4[3], cy4[3] - H);
      if (side > 10) quad(get(P.rim, c), cx4[0], cy4[0] - H, cx4[1], cy4[1] - H, cx4[2], cy4[2] - H, cx4[3], cy4[3] - H);
      if (side > 12 && fl > 30 && hash2(buf.seed[k], 2, 79) < 0.5) {
        // rooftop setback / mechanical crown, lit softly
        const mx = (cx4[0] + cx4[2]) / 2, my = (cy4[0] + cy4[2]) / 2 - H, m = 0.55, lift = 2 + side * 0.12;
        const cp = get(P.crown, c);
        cp.moveTo(mx + (cx4[0] - mx) * m, my + (cy4[0] - H - my) * m - lift);
        for (let e = 1; e < 4; e++) cp.lineTo(mx + (cx4[e] - mx) * m, my + (cy4[e] - H - my) * m - lift);
        cp.closePath();
      }
      if (fl > beaconFloors && nBeacon < 4000 && hash2(buf.seed[k], 1, 77) < 0.12) {
        const bx = (cx4[0] + cx4[2]) / 2, by = (cy4[0] + cy4[2]) / 2 - H - (side > 9 ? 2 + side * 0.12 : 0);
        beacons.moveTo(bx + 1.4, by); beacons.arc(bx, by, 1.4, 0, 6.283);
        nBeacon++;
      }
    }
    flush();
    if (nBeacon) { ctx.fillStyle = 'rgba(255,70,60,0.95)'; ctx.fill(beacons); }
    return nT;
  },

  _facadePatterns(ctx, origin) {
    const pats = this._patterns || (this._patterns = FACADE_CANVASES.map(([l, r]) => [ctx.createPattern(l, 'repeat'), ctx.createPattern(r, 'repeat')]));
    const m = new DOMMatrix().translateSelf(-(origin.x % PAT), -(origin.y % PAT));
    for (const pr of pats) { pr[0].setTransform(m); pr[1].setTransform(m); }
    return pats;
  },

  // zoom 13.x: axis-aligned boxes, one fill per height class (shadow, front, top)
  _drawTowersLOD(ctx, buf, keys, nT, origin) {
    const pats = this._facadePatterns(ctx, origin);
    const front = [], top = [];
    for (let c = 0; c < NC; c++) { front.push(new Path2D()); top.push(new Path2D()); }
    const shadow = new Path2D();
    for (let q = 0; q < nT; q++) {
      const k = keys[q] % 65536;
      const X = buf.x[k], Y = buf.y[k], hu = Math.max(0.7, buf.hu[k]), hv = Math.max(0.7, buf.hv[k]), H = buf.hgt[k];
      const c = classOf(buf.fl[k]);
      const a = buf.a[k], ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
      const ex = hu * ca + hv * sa, ey = hu * sa + hv * ca; // half extents of the rotated box
      front[c].rect(X - ex, Y - ey - H, ex * 2, H + ey);
      top[c].rect(X - ex, Y - ey - H, ex * 2, ey * 2);
      shadow.rect(X - ex, Y - ey, ex * 2 + H * 0.5, ey * 2 + H * 0.3);
    }
    ctx.fillStyle = 'rgba(0,0,6,0.38)';
    ctx.fill(shadow);
    for (let c = 0; c < NC; c++) { ctx.fillStyle = pats[c][0]; ctx.fill(front[c]); }
    for (let c = 0; c < NC; c++) { ctx.fillStyle = LOD_TOP[c]; ctx.fill(top[c]); }
  },

  _drawRoads(ctx, city, v, pxPerM, zoom) {
    const { s, ox, oy, x0, y0, x1, y1 } = v;
    const roads = city.result.roads || [];
    const box = city.roadBoxes;
    const widthsM = { 1: 46, 2: 26, 3: 14 };
    for (const rank of [3, 2, 1]) {
      const path = new Path2D();
      let any = false;
      for (let k = 0; k < roads.length; k++) {
        const r = roads[k];
        if (r.rank !== rank) continue;
        if (box[k * 4 + 2] < x0 || box[k * 4] > x1 + 1 || box[k * 4 + 3] < y0 || box[k * 4 + 1] > y1 + 1) continue;
        const p = r.pts;
        path.moveTo(ox + p[0] * s, oy + p[1] * s);
        for (let j = 2; j < p.length; j += 2) path.lineTo(ox + p[j] * s, oy + p[j + 1] * s);
        any = true;
      }
      if (!any) continue;
      const wpx = Math.max(rank === 1 ? 2 : 1, widthsM[rank] * pxPerM);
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
  },

  _collectLabels(city, v, labels, zoom) {
    const ds = city.result.districts || [];
    const { s, ox, oy, size } = v;
    for (const d of ds) {
      const x = ox + d.gx * s, y = oy + d.gy * s;
      if (x < -50 || y < -20 || x > size.x + 50 || y > size.y + 20) continue;
      labels.push({ x, y, name: d.name });
    }
  },

  _drawLabels(ctx, labels, size) {
    if (!labels.length) return;
    ctx.font = '600 12px "Inter Tight", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const taken = [];
    let drawn = 0;
    for (const lb of labels) {
      if (drawn > 60) break;
      const tw = ctx.measureText(lb.name.toUpperCase()).width + 12;
      const rect = [lb.x - tw / 2, lb.y - 10, lb.x + tw / 2, lb.y + 10];
      if (rect[0] < 4 || rect[2] > size.x - 4 || rect[1] < 4 || rect[3] > size.y - 4) continue;
      let hit = false;
      for (const r of taken) { if (rect[0] < r[2] && rect[2] > r[0] && rect[1] < r[3] && rect[3] > r[1]) { hit = true; break; } }
      if (hit) continue;
      taken.push([rect[0] - 18, rect[1] - 14, rect[2] + 18, rect[3] + 14]);
      const text = lb.name.toUpperCase();
      ctx.letterSpacing = '1.5px';
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(6,8,14,0.85)';
      ctx.strokeText(text, lb.x, lb.y);
      ctx.fillStyle = 'rgba(255,236,206,0.92)';
      ctx.fillText(text, lb.x, lb.y);
      drawn++;
    }
    ctx.letterSpacing = '0px';
  },
});

export { gridToLonLat };
