// Terrain loading + derived fields for Megacity Sim.
// Works in a browser main thread, in a Web Worker, and (for the pure parts) in Node.
//
// Pure / unit-testable parts: decodeTerrariumRGBA, mosaicTiles, planSquare, planBBox,
// buildGrid, computeDerived, detectLakes, gridToLonLat, lonLatToGrid, estimateMemoryMB.
// Network parts: loadTerrain, loadTerrainBBox, loadTerrainForCluster (need fetch + image decode).

import { TILE, lonLatToGlobalPx, globalPxToLonLat, metersPerPixel } from './geo.js';

export const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const MAX_TILES = 100;
// Also cap the grid size: 100 tiles can be 6.5M cells, and growth needs ~70 bytes per cell in
// the worker on top of the terrain fields, which is too much for phones.
export const MAX_CELLS = 2048 * 2048;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 15;
const FETCH_CONCURRENCY = 8;
const FETCH_TIMEOUT_MS = 12000;
const FETCH_RETRIES = 2;
const RELIEF_RADIUS_M = 6000;
const NO_WATER_DIST_M = 1e7; // distWater value when the grid has no water at all (finite on purpose)

// ---------------------------------------------------------------------------
// Zoom / georeferencing helpers
// ---------------------------------------------------------------------------

export function chooseZoom(radiusKm) {
  if (radiusKm < 35) return 11;
  if (radiusKm < 90) return 10;
  return 9;
}

// Float grid coords -> lon/lat. Cell centers are at (gx+0.5, gy+0.5).
export function gridToLonLat(grid, gx, gy) {
  const p = globalPxToLonLat(grid.originPx.x + gx, grid.originPx.y + gy, grid.z);
  return { lon: p.lon, lat: p.lat };
}

// lon/lat -> float grid coords. Returned as {gx, gy} (also aliased as {x, y}).
export function lonLatToGrid(grid, lon, lat) {
  const p = lonLatToGlobalPx(lon, lat, grid.z);
  const gx = p.x - grid.originPx.x, gy = p.y - grid.originPx.y;
  return { gx, gy, x: gx, y: gy };
}

export function tilesInPxRange(x0, y0, w, h) {
  const tx0 = Math.floor(x0 / TILE), tx1 = Math.floor((x0 + w - 1) / TILE);
  const ty0 = Math.floor(y0 / TILE), ty1 = Math.floor((y0 + h - 1) / TILE);
  return { tx0, tx1, ty0, ty1, count: (tx1 - tx0 + 1) * (ty1 - ty0 + 1) };
}

// Pixel square of ±radiusKm around (lon,lat) at zoom z.
function squareAtZoom(lon, lat, radiusKm, z) {
  const c = lonLatToGlobalPx(lon, lat, z);
  const half = (radiusKm * 1000) / metersPerPixel(lat, z);
  const size = Math.max(2, 2 * Math.ceil(half));
  const originPx = { x: Math.round(c.x - size / 2), y: Math.round(c.y - size / 2) };
  return { z, originPx, w: size, h: size };
}

// Plan a square crop, dropping zoom levels until it fits within maxTiles.
export function planSquare({ lon, lat, radiusKm, z, maxTiles = MAX_TILES, maxCells = MAX_CELLS }) {
  let zz = clampZoom(z ?? chooseZoom(radiusKm));
  let plan = squareAtZoom(lon, lat, radiusKm, zz);
  while (zz > MIN_ZOOM && (tilesInPxRange(plan.originPx.x, plan.originPx.y, plan.w, plan.h).count > maxTiles || plan.w * plan.h > maxCells)) {
    zz--;
    plan = squareAtZoom(lon, lat, radiusKm, zz);
  }
  return plan;
}

function bboxAtZoom(west, south, east, north, z) {
  const a = lonLatToGlobalPx(west, north, z);
  const b = lonLatToGlobalPx(east, south, z);
  const x0 = Math.floor(Math.min(a.x, b.x)), y0 = Math.floor(Math.min(a.y, b.y));
  const x1 = Math.ceil(Math.max(a.x, b.x)), y1 = Math.ceil(Math.max(a.y, b.y));
  return { z, originPx: { x: x0, y: y0 }, w: Math.max(2, x1 - x0), h: Math.max(2, y1 - y0) };
}

export function bboxHalfExtentKm(west, south, east, north) {
  const midLat = (south + north) / 2;
  const kmPerDegLat = 111.32;
  const hw = (Math.abs(east - west) / 2) * kmPerDegLat * Math.cos((midLat * Math.PI) / 180);
  const hh = (Math.abs(north - south) / 2) * kmPerDegLat;
  return Math.max(hw, hh);
}

// Plan a bbox crop (west may be < -180 / east > 180 for antimeridian spans).
export function planBBox({ west, south, east, north, z, maxTiles = MAX_TILES, maxCells = MAX_CELLS }) {
  let zz = clampZoom(z ?? chooseZoom(bboxHalfExtentKm(west, south, east, north)));
  let plan = bboxAtZoom(west, south, east, north, zz);
  while (zz > MIN_ZOOM && (tilesInPxRange(plan.originPx.x, plan.originPx.y, plan.w, plan.h).count > maxTiles || plan.w * plan.h > maxCells)) {
    zz--;
    plan = bboxAtZoom(west, south, east, north, zz);
  }
  return plan;
}

function clampZoom(z) {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z)));
}

// ---------------------------------------------------------------------------
// Decode + mosaic (pure)
// ---------------------------------------------------------------------------

// RGBA bytes (w*h*4) -> elevation meters. elev = (R*256 + G + B/256) - 32768.
// Fully transparent pixels are treated as NaN (no data).
export function decodeTerrariumRGBA(rgba, w, h) {
  const n = w * h;
  const out = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    if (rgba[j + 3] === 0) { out[i] = NaN; continue; }
    out[i] = rgba[j] * 256 + rgba[j + 1] + rgba[j + 2] / 256 - 32768;
  }
  return out;
}

// tiles: [{tx, ty, elev: Float32Array(size*size) | null, size?:256}]
//   tx/ty are *unwrapped* tile indices in the same global-pixel frame as originPx
//   (tx may be <0 or >=2^z for antimeridian spans; the fetcher wraps it).
// Returns { elev: Float32Array(w*h) (NaN where missing), nodata: Uint8Array(w*h) }.
export function mosaicTiles(tiles, originPx, w, h) {
  const elev = new Float32Array(w * h).fill(NaN);
  const nodata = new Uint8Array(w * h).fill(1);
  const ox = originPx.x, oy = originPx.y;
  for (const t of tiles) {
    if (!t || !t.elev) continue;
    const size = t.size || TILE;
    const tpx = t.tx * size, tpy = t.ty * size;
    const gx0 = Math.max(0, tpx - ox), gx1 = Math.min(w, tpx + size - ox);
    const gy0 = Math.max(0, tpy - oy), gy1 = Math.min(h, tpy + size - oy);
    if (gx1 <= gx0 || gy1 <= gy0) continue;
    const src = t.elev;
    for (let gy = gy0; gy < gy1; gy++) {
      const srow = (gy + oy - tpy) * size + (ox - tpx);
      const drow = gy * w;
      for (let gx = gx0; gx < gx1; gx++) {
        const v = src[srow + gx];
        if (v === v) { elev[drow + gx] = v; nodata[drow + gx] = 0; }
      }
    }
  }
  return { elev, nodata };
}

// Assemble a TerrainGrid from a plan + raw elevation, then compute derived fields.
export function buildGrid({ z, originPx, w, h, elev, nodata }, derivedOpts) {
  const n = w * h;
  if (!nodata) nodata = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (elev[i] !== elev[i]) nodata[i] = 1;
  const cellSizeM = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    const lat = globalPxToLonLat(originPx.x, originPx.y + y + 0.5, z).lat;
    cellSizeM[y] = metersPerPixel(lat, z);
  }
  const nw = globalPxToLonLat(originPx.x, originPx.y, z);
  const se = globalPxToLonLat(originPx.x + w, originPx.y + h, z);
  const grid = {
    z, originPx: { x: originPx.x, y: originPx.y }, w, h,
    bbox: { west: nw.lon, south: se.lat, east: se.lon, north: nw.lat },
    elev, water: new Uint8Array(n), nodata, cellSizeM,
    slope: null, distWater: null, relief: null, seaView: null,
  };
  computeDerived(grid, derivedOpts);
  return grid;
}

// ---------------------------------------------------------------------------
// Derived fields
// ---------------------------------------------------------------------------

// Mark flat connected regions (>= minCells, elevation range < maxRange m, above sea) as water.
// Cells are joined when their 4-neighbor elevation difference is <= tol m (Terrarium lakes are
// encoded as exactly flat surfaces). Components must be compact: at least minInterior of their cells
// must have all 4 neighbors in the same flat surface. Returns number of lake cells marked.
export function detectLakes(grid, { minCells = 40, maxRange = 0.5, tol = 0.01, minInterior = 0.2 } = {}) {
  const { w, h, elev, nodata, water } = grid;
  const n = w * h;
  const seen = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qTail = 0, marked = 0;
  // Any dry cell may hold a lake, including basins below sea level (Dead Sea, Salton Sea).
  const ok = (i) => nodata[i] === 0 && water[i] === 0 && elev[i] === elev[i];
  for (let s = 0; s < n; s++) {
    if (seen[s] || !ok(s)) continue;
    const es = elev[s];
    const sx = s % w;
    // quick reject: no flat neighbor -> singleton
    if (!((sx + 1 < w && Math.abs(elev[s + 1] - es) <= tol && ok(s + 1)) ||
          (s + w < n && Math.abs(elev[s + w] - es) <= tol && ok(s + w)))) continue;
    const start = qTail;
    let head = qTail;
    queue[qTail++] = s; seen[s] = 1;
    let mn = es, mx = es;
    while (head < qTail) {
      const i = queue[head++];
      const e = elev[i];
      if (e < mn) mn = e; else if (e > mx) mx = e;
      const x = i % w;
      if (x > 0) { const j = i - 1; if (!seen[j] && ok(j) && Math.abs(elev[j] - e) <= tol) { seen[j] = 1; queue[qTail++] = j; } }
      if (x + 1 < w) { const j = i + 1; if (!seen[j] && ok(j) && Math.abs(elev[j] - e) <= tol) { seen[j] = 1; queue[qTail++] = j; } }
      if (i >= w) { const j = i - w; if (!seen[j] && ok(j) && Math.abs(elev[j] - e) <= tol) { seen[j] = 1; queue[qTail++] = j; } }
      if (i + w < n) { const j = i + w; if (!seen[j] && ok(j) && Math.abs(elev[j] - e) <= tol) { seen[j] = 1; queue[qTail++] = j; } }
    }
    const count = qTail - start;
    if (count >= minCells && mx - mn < maxRange) {
      // compactness: reject thin flat lines (e.g. constant columns/rows, flattened ridgelines).
      let interior = 0;
      for (let k = start; k < qTail; k++) {
        const i = queue[k], x = i % w, e = elev[i];
        if (x > 0 && x + 1 < w && i >= w && i + w < n &&
            Math.abs(elev[i - 1] - e) <= tol && Math.abs(elev[i + 1] - e) <= tol &&
            Math.abs(elev[i - w] - e) <= tol && Math.abs(elev[i + w] - e) <= tol &&
            ok(i - 1) && ok(i + 1) && ok(i - w) && ok(i + w)) interior++;
      }
      if (interior < minInterior * count) continue;
      for (let k = start; k < qTail; k++) water[queue[k]] = 1;
      marked += count;
    }
  }
  return marked;
}

// Cells at or below 0 m are sea only when their 8-connected region reaches the grid edge
// (or a nodata hole, which may hide open sea) or is large (> minFrac of the grid, e.g. the
// Caspian). Smaller enclosed basins below sea level (Death Valley, the Salton Trough, the Dead
// Sea shore, the Qattara Depression) stay land; a flat basin floor can still become a lake in
// detectLakes. Expects grid.water preset to (elev <= 0). Returns the number of basin cells
// turned back into land.
export function markSea(grid, minFrac = 0.02) {
  const { w, h, water, nodata } = grid;
  const n = w * h;
  const label = new Uint8Array(n); // 0 unvisited, 1 visited
  const queue = new Int32Array(n);
  const minCells = Math.max(1, Math.floor(minFrac * n));
  let restored = 0;
  for (let s = 0; s < n; s++) {
    if (!water[s] || label[s]) continue;
    let head = 0, tail = 0, open = false;
    queue[tail++] = s; label[s] = 1;
    while (head < tail) {
      const i = queue[head++];
      const x = i % w, y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) open = true;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if ((dx === 0 && dy === 0) || xx < 0 || xx >= w) continue;
          const j = yy * w + xx;
          if (nodata[j]) { open = true; continue; }
          if (water[j] && !label[j]) { label[j] = 1; queue[tail++] = j; }
        }
      }
    }
    if (!open && tail < minCells) {
      for (let k = 0; k < tail; k++) water[queue[k]] = 0;
      restored += tail;
    }
  }
  return restored;
}

// Compute water, slope, distWater, relief, seaView (+ grid.stats). Mutates and returns timings (ms).
// opts.lakes (default true): run lake detection.
export function computeDerived(grid, opts = {}) {
  const lakes = opts.lakes !== false;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const T = {};
  let t0 = now(), tStart = t0;
  const { w, h, elev, cellSizeM } = grid;
  const n = w * h;
  if (!grid.nodata || grid.nodata.length !== n) grid.nodata = new Uint8Array(n);
  const nodata = grid.nodata;
  if (!grid.water || grid.water.length !== n) grid.water = new Uint8Array(n);
  const water = grid.water;

  // water: sea (elev <= 0, see markSea) + lakes. nodata never water.
  for (let i = 0; i < n; i++) {
    const e = elev[i];
    if (e !== e) { nodata[i] = 1; water[i] = 0; } else water[i] = nodata[i] ? 0 : (e <= 0 ? 1 : 0);
  }
  const basinCells = markSea(grid, opts.seaMinFrac ?? 0.02);
  let lakeCells = 0;
  if (lakes) lakeCells = detectLakes(grid, opts.lakeOpts);
  T.lakes = now() - t0; t0 = now();

  grid.slope = computeSlope(w, h, elev, nodata, cellSizeM);
  T.slope = now() - t0; t0 = now();

  grid.distWater = computeDistWater(w, h, water, cellSizeM);
  T.distWater = now() - t0; t0 = now();

  const med = medianOf(cellSizeM);
  const r = Math.max(1, Math.round(RELIEF_RADIUS_M / med));
  grid.relief = computeRelief(w, h, elev, r);
  grid.reliefRadiusCells = r;
  T.relief = now() - t0; t0 = now();

  const seaView = new Float32Array(n);
  const dw = grid.distWater;
  let mn = Infinity, mx = -Infinity, wc = 0, nd = 0;
  for (let i = 0; i < n; i++) {
    if (nodata[i]) { nd++; continue; }
    const e = elev[i];
    if (e < mn) mn = e;
    if (e > mx) mx = e;
    if (water[i]) { wc++; continue; }
    const a = e / 120;
    seaView[i] = (a <= 0 ? 0 : a >= 1 ? 1 : a) * Math.exp(-dw[i] / 3000);
  }
  grid.seaView = seaView;
  grid.stats = {
    minElev: nd === n ? NaN : mn, maxElev: nd === n ? NaN : mx,
    waterCells: wc, lakeCells, basinCells, nodataCells: nd, landCells: n - wc - nd,
    medianCellSizeM: med,
  };
  T.seaView = now() - t0;
  T.total = now() - tStart;
  return T;
}

function medianOf(arr) {
  const a = Array.from(arr).sort((p, q) => p - q);
  if (!a.length) return 1;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : 0.5 * (a[m - 1] + a[m]);
}

// Central differences; one-sided at edges and next to nodata. 0 on nodata.
function computeSlope(w, h, elev, nodata, cs) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const d = cs[y] || 1;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      if (nodata[i]) continue;
      const e = elev[i];
      // x
      let el = x > 0 && !nodata[i - 1] ? elev[i - 1] : NaN;
      let er = x + 1 < w && !nodata[i + 1] ? elev[i + 1] : NaN;
      let gx = 0;
      if (el === el && er === er) gx = (er - el) / (2 * d);
      else if (er === er) gx = (er - e) / d;
      else if (el === el) gx = (e - el) / d;
      // y
      let eu = y > 0 && !nodata[i - w] ? elev[i - w] : NaN;
      let ed = y + 1 < h && !nodata[i + w] ? elev[i + w] : NaN;
      let gy = 0;
      if (eu === eu && ed === ed) gy = (ed - eu) / (2 * d);
      else if (ed === ed) gy = (ed - e) / d;
      else if (eu === eu) gy = (e - eu) / d;
      out[i] = Math.sqrt(gx * gx + gy * gy);
    }
  }
  return out;
}

// Two-pass 8-connected chamfer distance (meters) to nearest water cell.
// Weights per row: horizontal = cellSizeM[y], vertical = mean of the two rows, diagonal = vertical*sqrt2.
// Distances propagate through nodata (it is geometric distance; growth treats nodata as impassable).
function computeDistWater(w, h, water, cs) {
  const n = w * h;
  const d = new Float32Array(n);
  let any = false;
  for (let i = 0; i < n; i++) { if (water[i]) { d[i] = 0; any = true; } else d[i] = Infinity; }
  if (!any) { d.fill(NO_WATER_DIST_M); return d; }
  const S2 = Math.SQRT2;
  // forward
  for (let y = 0; y < h; y++) {
    const row = y * w;
    const hx = cs[y];
    const hv = y > 0 ? 0.5 * (cs[y] + cs[y - 1]) : 0;
    const hd = hv * S2;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      let v = d[i];
      if (v === 0) continue;
      if (x > 0) { const c = d[i - 1] + hx; if (c < v) v = c; }
      if (y > 0) {
        const u = i - w;
        let c = d[u] + hv; if (c < v) v = c;
        if (x > 0) { c = d[u - 1] + hd; if (c < v) v = c; }
        if (x + 1 < w) { c = d[u + 1] + hd; if (c < v) v = c; }
      }
      d[i] = v;
    }
  }
  // backward
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    const hx = cs[y];
    const hv = y + 1 < h ? 0.5 * (cs[y] + cs[y + 1]) : 0;
    const hd = hv * S2;
    for (let x = w - 1; x >= 0; x--) {
      const i = row + x;
      let v = d[i];
      if (v === 0) continue;
      if (x + 1 < w) { const c = d[i + 1] + hx; if (c < v) v = c; }
      if (y + 1 < h) {
        const b = i + w;
        let c = d[b] + hv; if (c < v) v = c;
        if (x + 1 < w) { c = d[b + 1] + hd; if (c < v) v = c; }
        if (x > 0) { c = d[b - 1] + hd; if (c < v) v = c; }
      }
      d[i] = v;
    }
  }
  return d;
}

// relief = (max elev in a (2r+1)^2 square window) - elev, >= 0. NaN treated as -Inf; 0 on NaN cells.
// Separable van Herk / Gil-Werman sliding max: O(1) per cell per axis.
function computeRelief(w, h, elev, r) {
  const n = w * h;
  const k = 2 * r + 1;
  const NEG = -Infinity;
  const H = new Float32Array(n); // horizontal max
  // horizontal pass, per row with padded buffers
  {
    const m = w + 2 * r;
    const P = new Float32Array(m), S = new Float32Array(m);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let q = 0; q < m; q++) {
        const xi = q - r;
        let v = xi >= 0 && xi < w ? elev[row + xi] : NEG;
        if (v !== v) v = NEG;
        P[q] = q % k === 0 ? v : (P[q - 1] > v ? P[q - 1] : v);
      }
      for (let q = m - 1; q >= 0; q--) {
        const xi = q - r;
        let v = xi >= 0 && xi < w ? elev[row + xi] : NEG;
        if (v !== v) v = NEG;
        S[q] = (q % k === k - 1 || q === m - 1) ? v : (S[q + 1] > v ? S[q + 1] : v);
      }
      for (let x = 0; x < w; x++) {
        const a = S[x], b = P[x + 2 * r];
        H[row + x] = a > b ? a : b;
      }
    }
  }
  // vertical pass, row-vectorised: full suffix buffer, running prefix row.
  const m = h + 2 * r;
  const S = new Float32Array(m * w);
  for (let q = m - 1; q >= 0; q--) {
    const yi = q - r;
    const so = q * w;
    const inside = yi >= 0 && yi < h;
    const ho = yi * w;
    if (q % k === k - 1 || q === m - 1) {
      if (inside) S.set(H.subarray(ho, ho + w), so); else S.fill(NEG, so, so + w);
    } else {
      const no = so + w;
      if (inside) {
        for (let x = 0; x < w; x++) { const a = S[no + x], v = H[ho + x]; S[so + x] = a > v ? a : v; }
      } else {
        S.copyWithin(so, no, no + w); // max(S[q+1], -Inf)
      }
    }
  }
  const P = new Float32Array(w);
  const out = new Float32Array(n);
  for (let q = 0; q < m; q++) {
    const yi = q - r;
    const inside = yi >= 0 && yi < h;
    const ho = yi * w;
    if (q % k === 0) {
      if (inside) P.set(H.subarray(ho, ho + w)); else P.fill(NEG);
    } else if (inside) {
      for (let x = 0; x < w; x++) { const v = H[ho + x]; if (v > P[x]) P[x] = v; }
    }
    if (q >= 2 * r) {
      const y = q - 2 * r;
      const so = y * w, oo = y * w;
      for (let x = 0; x < w; x++) {
        const a = S[so + x], b = P[x];
        const mxv = a > b ? a : b;
        const e = elev[oo + x];
        const rel = mxv - e;
        out[oo + x] = rel > 0 ? rel : 0; // NaN e -> rel NaN -> 0
      }
    }
  }
  return out;
}

// Approximate peak memory (MB) to load + analyze a w×h grid:
// grid fields (elev 4, water 1, nodata 1, slope 4, distWater 4, relief 4, seaView 4 = 22 B/cell)
// + transient computeDerived buffers (relief temp ~4 B/cell + suffix ~4*(h+2r)*w, lake queue 4 + seen 1)
// + tile decode overhead (mosaic over-fetch, ~4 B/cell, + per-tile RGBA).
export function estimateMemoryMB(w, h, z = 10) {
  const n = w * h;
  const r = Math.round(RELIEF_RADIUS_M / metersPerPixel(40, z));
  const grid = 22 * n;
  const transient = 4 * n + 4 * (h + 2 * r) * w + 5 * n;
  const tiles = 4 * n + FETCH_CONCURRENCY * TILE * TILE * 8;
  return (grid + Math.max(transient, tiles)) / (1024 * 1024);
}

// ---------------------------------------------------------------------------
// Network loader (browser main thread or Worker)
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

class HttpError extends Error {
  constructor(status) { super('HTTP ' + status); this.status = status; }
}

async function fetchWithTimeout(url, timeoutMs, outerSignal) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  const onAbort = () => ctrl && ctrl.abort();
  if (outerSignal) {
    if (outerSignal.aborted) throw new Error('aborted');
    outerSignal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const p = fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
    const timeout = new Promise((_, rej) => {
      timer = setTimeout(() => { if (ctrl) ctrl.abort(); rej(new Error('timeout')); }, timeoutMs);
    });
    const res = await Promise.race([p, timeout]);
    if (!res.ok) throw new HttpError(res.status);
    const blob = await Promise.race([res.blob(), timeout]);
    return blob;
  } finally {
    if (timer) clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener('abort', onAbort);
  }
}

function make2dContext(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx) return ctx;
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx) return ctx;
  }
  throw new Error('No 2D canvas available to decode tiles');
}

async function blobToImageSource(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch (e) {
      try { return await createImageBitmap(blob); } catch (e2) { /* fall through */ }
    }
  }
  if (typeof Image !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('image decode failed')); img.src = url; });
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }
  throw new Error('No image decoder available');
}

// Decode a Terrarium PNG blob to a TILE×TILE Float32Array (nearest-resampled if a different size).
export async function decodeTileBlob(blob) {
  const src = await blobToImageSource(blob);
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
  if (!sw || !sh) throw new Error('empty tile image');
  const ctx = make2dContext(sw, sh);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(src, 0, 0);
  if (src.close) try { src.close(); } catch (e) { /* ignore */ }
  const data = ctx.getImageData(0, 0, sw, sh).data;
  const elev = decodeTerrariumRGBA(data, sw, sh);
  if (sw === TILE && sh === TILE) return elev;
  const out = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    const sy = Math.min(sh - 1, Math.floor(((y + 0.5) * sh) / TILE));
    for (let x = 0; x < TILE; x++) {
      const sx = Math.min(sw - 1, Math.floor(((x + 0.5) * sw) / TILE));
      out[y * TILE + x] = elev[sy * sw + sx];
    }
  }
  return out;
}

async function fetchTileElev(z, tx, ty, { urlTemplate, timeoutMs, retries, signal }) {
  const nT = 1 << z;
  if (ty < 0 || ty >= nT) return null; // beyond Mercator limits -> nodata
  const wx = ((tx % nT) + nT) % nT;
  const url = urlTemplate.replace('{z}', z).replace('{x}', wx).replace('{y}', ty);
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal && signal.aborted) throw new Error('aborted');
    try {
      const blob = await fetchWithTimeout(url, timeoutMs, signal);
      return await decodeTileBlob(blob);
    } catch (e) {
      lastErr = e;
      if (signal && signal.aborted) throw e;
      if (e instanceof HttpError && e.status >= 400 && e.status < 500 && e.status !== 429) break; // permanent
      if (attempt < retries) await sleep(400 * Math.pow(2, attempt) + Math.random() * 200);
    }
  }
  if (typeof console !== 'undefined') console.warn(`terrain: tile ${z}/${wx}/${ty} failed: ${lastErr && lastErr.message}`);
  return null;
}

// Fetch all tiles covering a plan, mosaic, crop, build grid. onProgress({phase:'tiles', done, total}).
export async function loadPlan(plan, { onProgress, urlTemplate = TERRARIUM_URL, concurrency = FETCH_CONCURRENCY,
  timeoutMs = FETCH_TIMEOUT_MS, retries = FETCH_RETRIES, signal } = {}) {
  const { z, originPx, w, h } = plan;
  const { tx0, tx1, ty0, ty1 } = tilesInPxRange(originPx.x, originPx.y, w, h);
  const jobs = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push({ tx, ty, elev: null });
  const total = jobs.length;
  let done = 0, failed = 0, next = 0;
  // Internal abort: follows the caller's signal, and also stops in-flight fetches on fail-fast.
  const inner = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onOuter = () => inner && inner.abort();
  if (signal) { if (signal.aborted) onOuter(); else signal.addEventListener('abort', onOuter, { once: true }); }
  const sig = inner ? inner.signal : signal;
  const report = (phase, extra) => { if (onProgress) try { onProgress({ phase, done, total, ...extra }); } catch (e) { /* ignore UI errors */ } };
  report('tiles');
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      try {
        job.elev = await fetchTileElev(z, job.tx, job.ty, { urlTemplate, timeoutMs, retries, signal: sig });
      } catch (e) {
        if (sig && sig.aborted) throw e;
        job.elev = null;
      }
      if (!job.elev) failed++;
      done++;
      report('tiles', { failed });
      // Fail fast when nothing at all comes through (offline, blocked host, CORS failure),
      // instead of retrying every remaining tile.
      if (total > 12 && done >= 12 && failed === done) {
        next = jobs.length; // stop the other fetchers too
        if (inner) inner.abort();
        throw new Error(`Elevation tiles could not be downloaded (0 of ${done} loaded). The network or a content blocker may be stopping requests to s3.amazonaws.com.`);
      }
    }
  };
  const pool = [];
  for (let i = 0; i < Math.min(concurrency, jobs.length); i++) pool.push(worker());
  try { await Promise.all(pool); } finally { if (signal) signal.removeEventListener('abort', onOuter); }
  report('analyzing', { failed });
  const { elev, nodata } = mosaicTiles(jobs, originPx, w, h);
  jobs.length = 0;
  const grid = buildGrid({ z, originPx, w, h, elev, nodata });
  grid.meta = { source: 'terrarium', tilesTotal: total, tilesFailed: failed };
  return grid;
}

export async function loadTerrain({ lon, lat, radiusKm, z, onProgress, signal } = {}) {
  const plan = planSquare({ lon, lat, radiusKm, z });
  const grid = await loadPlan(plan, { onProgress, signal });
  grid.meta.center = { lon, lat };
  grid.meta.radiusKm = radiusKm;
  return grid;
}

export async function loadTerrainBBox({ west, south, east, north, z, onProgress, signal } = {}) {
  const plan = planBBox({ west, south, east, north, z });
  return loadPlan(plan, { onProgress, signal });
}

// Plan (pure) for a cluster of pins: bbox around all pins expanded by radiusKm.
// Longitudes are unwrapped relative to the first pin so clusters can straddle the antimeridian.
export function planCluster({ pins, radiusKm, maxTiles = MAX_TILES }) {
  if (!pins || !pins.length) throw new Error('planCluster: no pins');
  const lon0 = pins[0].lon;
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const p of pins) {
    let lo = p.lon;
    while (lo - lon0 > 180) lo -= 360;
    while (lo - lon0 < -180) lo += 360;
    minLon = Math.min(minLon, lo); maxLon = Math.max(maxLon, lo);
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
  }
  const dLat = radiusKm / 110.574;
  const north = Math.min(85.0, maxLat + dLat), south = Math.max(-85.0, minLat - dLat);
  const latForLon = Math.min(84, Math.max(Math.abs(north), Math.abs(south)));
  const dLon = Math.min(170, radiusKm / (111.32 * Math.max(0.05, Math.cos((latForLon * Math.PI) / 180))));
  const west = minLon - dLon, east = maxLon + dLon;
  const midLat = (minLat + maxLat) / 2;
  const halfW = ((maxLon - minLon) / 2) * 111.32 * Math.cos((midLat * Math.PI) / 180) + radiusKm;
  const halfH = ((maxLat - minLat) / 2) * 110.574 + radiusKm;
  const z = chooseZoom(Math.max(halfW, halfH));
  return planBBox({ west, south, east, north, z, maxTiles });
}

export async function loadTerrainForCluster({ pins, radiusKm, onProgress, signal } = {}) {
  const plan = planCluster({ pins, radiusKm });
  const grid = await loadPlan(plan, { onProgress, signal });
  grid.meta.pins = pins.map((p) => ({ lon: p.lon, lat: p.lat }));
  grid.meta.radiusKm = radiusKm;
  return grid;
}
