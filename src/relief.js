// The base map: our own shaded relief, drawn from the same elevation tiles the city is grown
// on (AWS Terrain Tiles, Terrarium encoding). Hypsometric tint + hillshade + water from sea
// level, bathymetry and flat lake surfaces. No imagery, no place names, no roads, no existing
// settlements: the world as terrain only, in the day and night palettes of render.js.
//
// A Leaflet GridLayer. Each 256 px tile is shaded on a canvas from one decoded elevation tile:
// at or below RELIEF.nativeZoom the tile's own, above it a part of its ancestor at the native
// zoom, resampled with a smooth (Catmull-Rom) kernel so that slopes stay soft and the
// coastline follows the zero contour instead of the source pixels. Decoded tiles are cached
// (LRU), shared between the four to 4^n map tiles cut from them, and requests for tiles that
// scroll out of view are cancelled.
import { TERRARIUM_URL, decodeTileBlob } from './terrain.js';
import { metersPerPixel } from './geo.js';
import { CONFIG } from './config.js';

const R = CONFIG.relief;
const T = 256;
const mix = (a, b, m) => [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m];

// ---- decoded elevation tiles, cached

const cache = new Map(); // "z/x/y" -> { promise, elev: Float32Array | null, lake: Uint8Array | null, users, ctrl }
function touch(key, entry) { cache.delete(key); cache.set(key, entry); }
function evict() {
  for (const [key, e] of cache) {
    if (cache.size <= R.cacheTiles) break;
    if (e.users > 0) continue;
    if (e.ctrl) e.ctrl.abort();
    cache.delete(key);
  }
}

// Flat water surfaces: a pixel whose 3x3 neighbourhood is level, inside a patch of such pixels.
// (Elevation models flatten lakes to one height; real ground is never this even.)
export function lakeMask(elev) {
  const flat = new Uint8Array(T * T), lake = new Uint8Array(T * T);
  for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
    const i = y * T + x, e = elev[i];
    if (!(e > 0.5)) continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(elev[i + dy * T + dx] - e) > 0.02) { ok = false; break; }
    if (ok) flat[i] = 1;
  }
  for (let y = 2; y < T - 2; y++) for (let x = 2; x < T - 2; x++) {
    const i = y * T + x;
    if (!flat[i]) continue;
    let n = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) n += flat[i + dy * T + dx];
    if (n >= 19) lake[i] = 1;
  }
  // grow by one pixel: the shore pixels of a lake are not level themselves
  const out = lake.slice();
  for (let y = 1; y < T - 1; y++) for (let x = 1; x < T - 1; x++) {
    const i = y * T + x;
    if (!lake[i] && (lake[i - 1] || lake[i + 1] || lake[i - T] || lake[i + T])) out[i] = 1;
  }
  return out;
}

function loadElev(z, x, y, urlTemplate) {
  const n = 1 << z;
  if (y < 0 || y >= n) return Promise.resolve(null);
  const wx = ((x % n) + n) % n, key = `${z}/${wx}/${y}`;
  let e = cache.get(key);
  if (e) { touch(key, e); e.users++; return e.promise.then((v) => { e.users--; return v; }); }
  const ctrl = new AbortController();
  e = { users: 1, ctrl, elev: null, lake: null, promise: null };
  e.promise = fetch(urlTemplate.replace('{z}', z).replace('{x}', wx).replace('{y}', y), { signal: ctrl.signal, mode: 'cors' })
    .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.blob(); })
    .then(decodeTileBlob)
    .then((elev) => { e.elev = elev; e.lake = lakeMask(elev); e.ctrl = null; return e; })
    .catch((err) => { cache.delete(key); throw err; });
  cache.set(key, e);
  evict();
  return e.promise.then((v) => { e.users--; return v; }, (err) => { e.users--; throw err; });
}

// ---- shading

const clampI = (v) => (v < 0 ? 0 : v > T - 1 ? T - 1 : v);
// Catmull-Rom weights
function cr(t, out) {
  const t2 = t * t, t3 = t2 * t;
  out[0] = -0.5 * t3 + t2 - 0.5 * t; out[1] = 1.5 * t3 - 2.5 * t2 + 1; out[2] = -1.5 * t3 + 2 * t2 + 0.5 * t; out[3] = 0.5 * t3 - 0.5 * t2;
}
// Elevation at integer source pixel (x, y). One or two pixels past the tile's edge the slope
// is continued in a straight line (2 v(edge) - v(mirror)), so the hillshade has no seam there.
function px(a, x, y) {
  if (x >= 0 && x < T && y >= 0 && y < T) { const v = a[y * T + x]; return v === v ? v : 0; }
  const cx = clampI(x), cy = clampI(y);
  const mx = clampI(2 * cx - x), my = clampI(2 * cy - y);
  const e = a[cy * T + cx], m = a[my * T + mx];
  return 2 * (e === e ? e : 0) - (m === m ? m : 0);
}
const wx4 = new Float64Array(4), wy4 = new Float64Array(4);
function sampleCubic(a, fx, fy) {
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  cr(fx - x0, wx4); cr(fy - y0, wy4);
  let s = 0;
  for (let j = 0; j < 4; j++) {
    let r = 0;
    for (let i = 0; i < 4; i++) r += px(a, x0 - 1 + i, y0 - 1 + j) * wx4[i];
    s += r * wy4[j];
  }
  return s;
}
function sampleLinear(a, fx, fy) {
  const x0 = clampI(Math.floor(fx)), y0 = clampI(Math.floor(fy)), x1 = clampI(x0 + 1), y1 = clampI(y0 + 1);
  const tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0));
  return (a[y0 * T + x0] * (1 - tx) + a[y0 * T + x1] * tx) * (1 - ty) + (a[y1 * T + x0] * (1 - tx) + a[y1 * T + x1] * tx) * ty;
}

/** Land colour by elevation: the same ramp as the synthetic relief (render.js hillshadeCanvas). */
export function landTint(P, e) {
  const ee = e > 0 ? e : 0;
  if (ee < 300) return mix(P.landLow, P.landMid, ee / 300);
  if (ee < 900) return mix(P.landMid, P.landDry, (ee - 300) / 600);
  if (ee < 1700) return mix(P.landDry, P.landRock, (ee - 900) / 800);
  return mix(P.landRock, P.landSnow, Math.min(1, (ee - 1700) / 900));
}

/**
 * Shade one map tile into `rgba` (Uint8ClampedArray, n*n*4).
 * src: { elev, lake } of the source tile; (sx, sy, span): the part of it this map tile covers,
 * in source pixels; mpp: metres per source pixel; P: a palette from render.js THEMES.
 */
export function shadeTile(rgba, n, src, sx, sy, span, mpp, P) {
  const { elev, lake } = src;
  const step = span / n, smooth = step < 0.999;
  const W = n + 2, e = shadeTile._e && shadeTile._e.length === W * W ? shadeTile._e : (shadeTile._e = new Float32Array(W * W));
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const fx = sx + (x - 0.5) * step - 0.5, fy = sy + (y - 0.5) * step - 0.5;
    e[y * W + x] = smooth ? sampleCubic(elev, fx, fy) : px(elev, Math.round(fx), Math.round(fy));
  }
  // relief reads at every scale: the coarser the source, the stronger the exaggeration
  const zf = R.exaggeration * Math.pow(Math.max(1, mpp / 250), 0.8) / (2 * mpp * step);
  const lx = -0.62, ly = -0.5, lz = 0.6; // light from the west-north-west, as in the city's shadows
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y + 1) * W + x + 1, ev = e[i];
    const gx = (e[i + 1] - e[i - 1]), gy = (e[i + W] - e[i - W]);
    const fx = sx + (x + 0.5) * step - 0.5, fy = sy + (y + 0.5) * step - 0.5;
    // land colour
    const nx = -gx * zf, ny = -gy * zf;
    let shade = (nx * lx + ny * ly + lz) / Math.hypot(nx, ny, 1);
    shade = Math.max(0, Math.min(1, shade * 1.15));
    const k = P.shadeLo + (P.shadeHi - P.shadeLo) * shade;
    let col = landTint(P, ev);
    col = [col[0] * k, col[1] * k, col[2] * k];
    // sea: everything at or below 0 m; the edge is one output pixel wide along the zero contour
    const slopePx = Math.hypot(gx, gy) / 2 + 1e-3;
    let wet = Math.max(0, Math.min(1, 0.5 - ev / slopePx));
    let depthCol = null;
    if (wet > 0) {
      const depth = Math.sqrt(Math.min(1, Math.max(0, -ev / 900)));
      depthCol = mix(P.seaShallow, P.seaDeep, depth);
      if (ev > -12) depthCol = mix(depthCol, P.shallows, Math.min(1, (ev + 12) / 12) * 0.8);
    }
    // lakes: level patches of the source tile, with a smooth outline
    if (wet < 1 && lake) {
      const lv = sampleLinear(lake, fx, fy);
      if (lv > 0.35) { const a = Math.min(1, (lv - 0.35) / 0.2); if (a > wet) { wet = a; depthCol = mix(P.shallows, P.seaShallow, 0.55); } }
    }
    if (wet > 0) col = wet >= 1 ? depthCol : mix(mix(col, P.sand, Math.min(1, wet * 3) * (ev < 6 ? 1 : 0)), depthCol, wet);
    else if (ev < 5 && ev > 0 && slopePx < 2) col = mix(col, P.sand, (1 - ev / 5) * 0.6); // low shore
    const o = (y * n + x) * 4;
    rgba[o] = col[0]; rgba[o + 1] = col[1]; rgba[o + 2] = col[2]; rgba[o + 3] = 255;
  }
}

// ---- the layer

export function createReliefLayer({ theme = 'day', palettes, urlTemplate = TERRARIUM_URL, onStatus } = {}) {
  const Layer = L.GridLayer.extend({
    options: { tileSize: T, minZoom: 0, maxZoom: 22, updateWhenZooming: false, updateWhenIdle: false, keepBuffer: 2, className: 'relief-layer',
      attribution: 'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> (Mapzen, <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">sources</a>)' },
    initialize(opts) { L.GridLayer.prototype.initialize.call(this, opts); this._theme = theme; this.loaded = 0; this.failed = 0; },
    setTheme(t) { if (t === this._theme) return; this._theme = t; this.redraw(); },
    onAdd(map) { L.GridLayer.prototype.onAdd.call(this, map); this.on('tileunload', this._cancel, this); },
    onRemove(map) { this.off('tileunload', this._cancel, this); L.GridLayer.prototype.onRemove.call(this, map); },
    _cancel(ev) { if (ev.tile) ev.tile._gone = true; },
    createTile(coords, done) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = T;
      const z = coords.z, zs = Math.max(0, Math.min(z, R.nativeZoom)), d = z - zs;
      const sxT = coords.x >> d, syT = coords.y >> d;
      const span = T / (1 << d), sx = (coords.x - (sxT << d)) * span, sy = (coords.y - (syT << d)) * span;
      const P = palettes[this._theme] || palettes.day;
      const ctx = tile.getContext('2d');
      // until the elevation arrives: open water
      ctx.fillStyle = `rgb(${P.seaDeep.map(Math.round).join(',')})`; ctx.fillRect(0, 0, T, T);
      loadElev(zs, sxT, syT, urlTemplate).then((src) => {
        if (tile._gone) { done(null, tile); return; }
        if (!src || !src.elev) { done(null, tile); return; }
        const n = 1 << zs, lat = (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - (2 * (syT + 0.5)) / n)));
        const img = ctx.createImageData(T, T);
        shadeTile(img.data, T, src, sx, sy, span, metersPerPixel(lat, zs), P);
        ctx.putImageData(img, 0, 0);
        this.loaded++;
        if (onStatus) onStatus(this);
        done(null, tile);
      }).catch((err) => {
        if (!tile._gone) { this.failed++; if (onStatus) onStatus(this); }
        done(err, tile);
      });
      return tile;
    },
  });
  return new Layer();
}
