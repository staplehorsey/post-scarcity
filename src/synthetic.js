// Synthetic TerrainGrid for offline testing (?synthetic=1 and Node tests).
// Same georeferencing as terrain.js (originPx from lonLatToGlobalPx, cellSizeM per row, bbox).
// Features (all relative to the center, so it works at any lon/lat):
//   ocean on one side with an fbm-perturbed coastline, a bay/inlet, a river valley from the
//   mountains to the sea (estuary is water in its lower reach), rolling foothills, a mountain
//   range (peaks 2500–4000 m, steep), a flat-surface lake, and two offshore islands.

import { lonLatToGlobalPx, globalPxToLonLat, metersPerPixel, hash2, fbm } from './geo.js';
import { chooseZoom, computeDerived } from './terrain.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Ridged multifractal-ish noise in [0,1]; octaves rotated + domain-warped to hide the value-noise lattice.
const ROT_C = Math.cos(0.6435), ROT_S = Math.sin(0.6435);
function ridged(x, y, seed, oct) {
  const wx = x + 0.9 * (fbm(x * 0.5 + 13.1, y * 0.5 + 7.7, seed + 900, 2) - 0.5);
  const wy = y + 0.9 * (fbm(x * 0.5 - 4.3, y * 0.5 + 21.9, seed + 950, 2) - 0.5);
  x = wx; y = wy;
  let s = 0, amp = 0.5, norm = 0, prev = 1;
  for (let o = 0; o < oct; o++) {
    const n = fbm(x, y, seed + o * 101, 1);
    let r = 1 - Math.abs(2 * n - 1);
    r *= r;
    s += amp * r * prev;
    norm += amp;
    prev = clamp01(r * 1.6);
    amp *= 0.5;
    const nx = (x * ROT_C - y * ROT_S) * 2.03 + 3.7, ny = (x * ROT_S + y * ROT_C) * 2.03 - 1.3;
    x = nx; y = ny;
  }
  return s / norm;
}

export function syntheticTerrain({ lon = 0, lat = 0, radiusKm = 40, z, seed = 1 } = {}) {
  seed = (seed | 0) || 1;
  const zz = z ?? chooseZoom(radiusKm);
  const R = radiusKm;
  const L = Math.max(R, 30); // feature scale floor (km) so small grids are not absurdly steep

  // --- georeferencing, identical to terrain.planSquare / buildGrid ---
  const c = lonLatToGlobalPx(lon, lat, zz);
  const half = (radiusKm * 1000) / metersPerPixel(lat, zz);
  const size = Math.max(2, 2 * Math.ceil(half));
  const originPx = { x: Math.round(c.x - size / 2), y: Math.round(c.y - size / 2) };
  const w = size, h = size, n = w * h;
  const cellSizeM = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    const la = globalPxToLonLat(originPx.x, originPx.y + y + 0.5, zz).lat;
    cellSizeM[y] = metersPerPixel(la, zz);
  }
  const nw = globalPxToLonLat(originPx.x, originPx.y, zz);
  const se = globalPxToLonLat(originPx.x + w, originPx.y + h, zz);
  const bbox = { west: nw.lon, south: se.lat, east: se.lon, north: nw.lat };
  const cx = c.x - originPx.x, cy = c.y - originPx.y; // center in grid coords
  const cellKmC = metersPerPixel(lat, zz) / 1000;

  // --- layout (seeded) ---
  const H = (k) => hash2(seed, k, 9173);
  const theta = H(1) * Math.PI * 2;           // inland direction
  const ct = Math.cos(theta), st = Math.sin(theta);
  const sg = H(2) < 0.5 ? -1 : 1;             // which side the bay vs river sit on
  const S = seed * 7 + 3;                     // noise seed base
  const coastBase = -0.3 * R;
  const bayS = -0.38 * R * sg, bayDepth = 0.34 * R;
  const riverS0 = 0.3 * R * sg;
  const riverPhase = H(3) * 6.283;
  const peakTarget = 2550 + 1000 * H(4);
  const ridgeBase = 0.3 * R;

  const coastAt = (s) =>
    coastBase +
    0.10 * R * (fbm(s / (0.35 * R), 0.5, S + 1, 4) - 0.5) * 2 +
    0.035 * R * (fbm(s / (0.07 * R), 3.5, S + 2, 3) - 0.5) * 2;
  const bayAt = (s, t) => {
    const ds = s - bayS;
    const wb = 0.06 * R * (0.6 + 0.8 * fbm(t / (0.06 * R), 7.5, S + 3, 2)) * (1 + 0.8 * clamp01((coastBase - t) / (0.3 * R)));
    if (Math.abs(ds) > 4 * wb) return 0;
    return bayDepth * Math.exp(-(ds * ds) / (wb * wb));
  };
  const riverSAt = (t) =>
    riverS0 + 0.05 * R * Math.sin(t / (0.08 * R) + riverPhase) +
    0.09 * R * (fbm(t / (0.25 * R), 11.5, S + 4, 3) - 0.5) * 2;

  const elev = new Float32Array(n);
  const mount = new Float32Array(n);
  let mountMax = 0, mountMaxIdx = -1;

  for (let y = 0; y < h; y++) {
    const ck = cellSizeM[y] / 1000;
    const v = -(y + 0.5 - cy) * cellKmC;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = (x + 0.5 - cx) * ck;
      const t = u * ct + v * st;      // inland
      const s = -u * st + v * ct;     // along coast
      const coast = coastAt(s) + bayAt(s, t);
      const d = t - coast;            // km inland from shore (negative = sea)
      let e;
      if (d < 0) {
        const off = -d;
        e = -(3 + 45 * off + 1800 * smooth(0.08 * R, 0.6 * R, off)) *
            (0.85 + 0.3 * fbm(u / (0.2 * R), v / (0.2 * R), S + 5, 3));
      } else {
        const plain = 2 + 6 * d;
        const amp = 420 * smooth(0.0, 0.3 * R, d);
        const roll = amp * (0.65 * fbm(u / (0.12 * L), v / (0.12 * L), S + 6, 4) +
                            0.35 * fbm(u / (0.03 * L) + 9, v / (0.03 * L) + 9, S + 12, 3));
        e = plain + roll;
        // mountains
        const ridgeT = ridgeBase + 0.08 * R * (fbm(s / (0.5 * R), 21.5, S + 7, 3) - 0.5) * 2;
        const dt = t - ridgeT;
        const sw = dt < 0 ? 0.16 * R : 0.24 * R;
        const mask = Math.exp(-(dt * dt) / (sw * sw));
        if (mask > 0.003) {
          const m = mask * (0.2 + 0.8 * ridged(u / (0.1 * L), v / (0.1 * L), S + 8, 6));
          mount[i] = m;
          if (m > mountMax) { mountMax = m; mountMaxIdx = i; }
        }
      }
      elev[i] = e;
    }
  }

  // scale mountains so the highest peak hits peakTarget
  const mScale = mountMax > 0 ? Math.max(0, peakTarget - elev[mountMaxIdx]) / mountMax : 0;

  // second pass: add mountains, carve river valley + estuary
  for (let y = 0; y < h; y++) {
    const ck = cellSizeM[y] / 1000;
    const v = -(y + 0.5 - cy) * cellKmC;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let e = elev[i];
      if (e <= 0) continue;
      e += mount[i] * mScale;
      const u = (x + 0.5 - cx) * ck;
      const t = u * ct + v * st;
      const s = -u * st + v * ct;
      const ds = Math.abs(s - riverSAt(t));
      if (ds < 0.25 * R) {
        const d = t - (coastAt(s) + bayAt(s, t));
        const fade = smooth(ridgeBase + 0.3 * R, ridgeBase + 0.1 * R, t); // river rises behind the main ridge
        const wv = 0.03 * L + 0.04 * R * clamp01(1 - d / (0.6 * R));
        const V = Math.exp(-(ds * ds) / (wv * wv)) * fade;
        if (V > 0.001) {
          const floor = 1.5 + 5 * Math.max(0, d) + 40 * fbm(u / (0.05 * R), v / (0.05 * R), S + 9, 2) * smooth(0, 0.3 * R, d);
          e = e + (Math.min(e, floor) - e) * 0.93 * V;
        }
        // estuary: water channel in the lower reach, widening to the mouth
        const lower = 0.28 * R;
        if (d < lower) {
          const cw = Math.max(1.4 * ck, 0.12) * (1 + 1.8 * clamp01(1 - d / lower));
          if (ds < cw) e = -1.5 - 3 * (1 - ds / cw);
        }
      }
      elev[i] = e;
    }
  }

  // lake: flat surface in the foothills between bay and river
  {
    const sL = (bayS + riverS0) / 2 + 0.05 * R * (H(5) - 0.5);
    let tL = coastAt(sL) + 0.2 * R;
    tL += bayAt(sL, tL);
    const uL = -sL * st + tL * ct, vL = sL * ct + tL * st;
    const gxL = cx + uL / cellKmC, gyL = cy - vL / cellKmC;
    const rl = 0.05 * R; // km
    const rad = Math.ceil((2.2 * rl) / cellKmC) + 2;
    const ix = Math.round(gxL), iy = Math.round(gyL);
    if (ix >= 0 && ix < w && iy >= 0 && iy < h) {
      const surf = Math.fround(Math.max(20, elev[iy * w + ix]));
      for (let y = Math.max(0, iy - rad); y < Math.min(h, iy + rad + 1); y++) {
        for (let x = Math.max(0, ix - rad); x < Math.min(w, ix + rad + 1); x++) {
          const i = y * w + x;
          const du = (x - gxL) * cellKmC, dv = (y - gyL) * cellKmC;
          const r = Math.hypot(du, dv);
          if (r > 2.2 * rl) continue;
          const a = Math.atan2(dv, du);
          const rEff = rl * (0.7 + 0.6 * fbm(1.5 * Math.cos(a) + 5, 1.5 * Math.sin(a) + 5, S + 10, 3));
          if (r <= rEff) elev[i] = surf;
          else {
            // lift the shore above the lake surface, fading smoothly back to the natural terrain
            const target = surf + 1.5 + 40 * (r - rEff) / rl;
            const lift = (target - elev[i]) * (1 - smooth(rEff + 0.25 * rl, rEff + 1.1 * rl, r));
            if (lift > 0) elev[i] += lift;
          }
        }
      }
    }
  }

  // offshore islands
  for (let k = 0; k < 2; k++) {
    const sI = (k === 0 ? 0.05 : -0.12) * R * sg + 0.1 * R * (H(10 + k) - 0.5);
    const tI = coastAt(sI) - (k === 0 ? 0.11 : 0.19) * R;
    const uI = -sI * st + tI * ct, vI = sI * ct + tI * st;
    const gxI = cx + uI / cellKmC, gyI = cy - vI / cellKmC;
    const ri = (k === 0 ? 0.035 : 0.025) * R;
    const Hh = 150 + 300 * H(20 + k);
    const rad = Math.ceil((3 * ri) / cellKmC) + 1;
    const ix = Math.round(gxI), iy = Math.round(gyI);
    for (let y = Math.max(0, iy - rad); y < Math.min(h, iy + rad + 1); y++) {
      for (let x = Math.max(0, ix - rad); x < Math.min(w, ix + rad + 1); x++) {
        const i = y * w + x;
        const du = (x - gxI) * cellKmC, dv = (y - gyI) * cellKmC;
        const g0 = Math.exp(-(du * du + dv * dv) / (ri * ri));
        // Only touch cells where the island's falloff is significant; blend smoothly into the
        // surrounding sea floor so there is no square shelf around the island.
        if (g0 < 0.01) continue;
        const g = g0 * (0.6 + 0.8 * fbm(du / (0.3 * ri) + 40, dv / (0.3 * ri) + 40, S + 11 + k, 3));
        const ie = Hh * g - 40;
        if (ie > elev[i]) {
          const blend = smooth(0.01, 0.12, g0); // 0 at the fringe, 1 near the island
          elev[i] += (ie - elev[i]) * blend;
        }
      }
    }
  }

  const grid = {
    z: zz, originPx, w, h, bbox,
    elev, water: new Uint8Array(n), nodata: new Uint8Array(n), cellSizeM,
    slope: null, distWater: null, relief: null, seaView: null,
  };
  const timings = computeDerived(grid);
  grid.meta = { source: 'synthetic', seed, center: { lon, lat }, radiusKm, peakTarget, derivedMs: timings };
  return grid;
}
