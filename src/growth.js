// City growth engine (pure; no DOM). Works in Node and in a Web Worker.
// See SPEC.md "Growth engine". Everything is typed arrays; no per-cell objects.
import { hash2, fbm, M2_PER_SQFT } from './geo.js';

export const DEFAULT_PARAMS = {
  avgFloors: 60,
  platefM2: 2322.6,
  landPerTowerM2: 9290.3,
  parkFraction: 0.18,
  maxSlope: 0.35,
  maxElev: 3200,
  bridgeCells: 3,
  seed: 1,
  sqftPerPerson: 4500,
  desirK: 5.0,          // strength of desirability in the edge cost: exp(-k*D)
  bridgeCost: 6,        // cost multiplier for crossing a water cell
  weights: { water: 1.0, view: 0.7, seaView: 0.8, flat: 0.5, noise: 0.35 },
};

const MIN_FLOORS = 4, MAX_FLOORS = 220;

function mergeParams(p) {
  const o = Object.assign({}, DEFAULT_PARAMS, p || {});
  o.weights = Object.assign({}, DEFAULT_PARAMS.weights, (p && p.weights) || {});
  return o;
}

// ---------------------------------------------------------------- demand

export function estimateDemand({
  population = 341.8e6, sqftPerPerson = 4500, avgFloors = 60,
  platefM2 = 2322.6, landPerTowerM2 = 9290.3, parkFraction = 0.18,
} = {}) {
  const totalFloorM2 = population * sqftPerPerson * M2_PER_SQFT;
  const towers = totalFloorM2 / (avgFloors * platefM2);
  const towerLandKm2 = (towers * landPerTowerM2) / 1e6;
  const totalLandKm2 = towerLandKm2 / Math.max(0.05, 1 - parkFraction);
  const radiusKm = Math.sqrt(totalLandKm2 / Math.PI) * 2.4 + 20;
  return { totalFloorM2, towers, towerLandKm2, totalLandKm2, radiusKm };
}

// ---------------------------------------------------------------- desirability

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Desirability D in [0,1] per cell (0 on water / unbuildable). */
export function computeDesirability(grid, params, waterRangeM = 9000) {
  const P = mergeParams(params);
  const { w, h, elev, water, nodata, slope, distWater, relief, seaView } = grid;
  const N = w * h;
  const W = P.weights;
  const ww = 1.5 * W.water; // water is the strongest pull
  const wsum = ww + W.view + W.seaView + W.flat || 1;
  const D = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (water[i] || (nodata && nodata[i])) continue;
    const s = slope[i], e = elev[i];
    if (!(s <= P.maxSlope) || !(e <= P.maxElev)) continue;
    const d = distWater[i];
    const near = 0.6 * Math.exp(-d / 2200) + 0.4 * Math.exp(-d / waterRangeM);
    // a view of mountains is worth most from the foothills, not from inside the range
    const view = clamp01(relief[i] / 1100) * (1 - 0.85 * clamp01((e - 350) / 1000));
    const flat = 1 - clamp01(s / P.maxSlope);
    let v = (ww * near + W.view * view + W.seaView * seaView[i] + W.flat * flat) / wsum;
    // thin air and cliff edges are less pleasant
    v -= 0.35 * clamp01((e - 1400) / 1800);
    v -= 0.25 * clamp01((s / P.maxSlope - 0.6) / 0.4);
    D[i] = clamp01(v);
  }
  return D;
}

// ---------------------------------------------------------------- names

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROOTS = ['Ash', 'Bel', 'Brae', 'Cal', 'Cor', 'Dun', 'El', 'Fern', 'Glen', 'Hal', 'Har', 'Kel', 'Lin', 'Mar', 'Mel', 'Nor', 'Oak', 'Pem', 'Rav', 'Ros', 'Sel', 'Tam', 'Thorn', 'Wil', 'Win', 'Al', 'Bran', 'Car', 'Dal', 'Ev', 'Fal', 'Gil', 'Hol', 'Lor', 'Mor', 'Pen', 'Quin', 'Red', 'Stan', 'Tor', 'Wes', 'Elm', 'Bir', 'Sum', 'Mill', 'Rook', 'Lark', 'Haw', 'Ivy', 'Mere'];
const ONSETS = ['b', 'br', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 'st', 't', 'th', 'v', 'w', 'al', 'el', 'or', 'ar'];
const VOWELS = ['a', 'e', 'i', 'o', 'a', 'e', 'o', 'ea', 'ia', 'u'];
const CODAS = ['', '', '', '', 'n', 'r', 'l', 's', 'm', 'nd', 'rn', 'st', 'ld'];
const SUFFIX = ['ton', 'ford', 'wick', 'field', 'mere', 'haven', 'dale', 'brook', 'bury', 'stead', 'holm', 'worth', 'ley', 'combe', 'vale', 'croft', 'minster', 'port', 'wood', 'ridge', 'gate', 'more', 'cliff', 'ing', 'ham', 'ville'];
const WATER_TAIL = ['Quay', 'Harbor', 'Strand', 'Landing', 'Wharf', 'Shore', 'Point', 'Basin', 'Embankment'];
const HIGH_TAIL = ['Heights', 'Rise', 'Hill', 'Terraces', 'Overlook', 'Bluffs'];
const PARK_TAIL = ['Gardens', 'Green', 'Park', 'Commons', 'Meadows', 'Glen'];
const PREFIX = ['North', 'South', 'East', 'West', 'Upper', 'Lower', 'Old', 'New', 'Little', 'Saint'];

function makeNamer(seed) {
  const rnd = mulberry32((seed * 2654435761) ^ 0x5bd1e995);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const used = new Set();
  const word = () => {
    for (;;) {
      let s;
      if (rnd() < 0.5) s = pick(ROOTS).toLowerCase() + (rnd() < 0.2 ? pick(VOWELS) : '');
      else {
        s = pick(ONSETS) + pick(VOWELS) + pick(CODAS);
        if (rnd() < 0.3) s += pick(ONSETS) + pick(VOWELS);
      }
      s += pick(SUFFIX);
      s = s.replace(/(.)\1\1+/g, '$1$1');
      if (/[^aeiouy]{4,}/.test(s) || /[aeiou]{3,}/.test(s) || s.length > 11) continue;
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
  };
  return function name(ctx) {
    for (let tries = 0; tries < 30; tries++) {
      let n = word();
      if (n.length > 13) continue;
      const r = rnd();
      if (ctx === 'water' && r < 0.7) n = n + ' ' + pick(WATER_TAIL);
      else if (ctx === 'high' && r < 0.7) n = n + ' ' + pick(HIGH_TAIL);
      else if (ctx === 'park' && r < 0.6) n = n + ' ' + pick(PARK_TAIL);
      else if (ctx === 'core') n = (r < 0.5 ? 'Old ' : '') + n + (r >= 0.5 ? ' Center' : '');
      else if (r < 0.18) n = pick(PREFIX) + ' ' + n;
      if (!used.has(n)) { used.add(n); return n; }
    }
    const n = word() + ' ' + (used.size + 1);
    used.add(n);
    return n;
  };
}

// ---------------------------------------------------------------- main

/**
 * @param grid TerrainGrid (with derived fields)
 * @param sources [{id, name, gx, gy, demandM2}]
 * @param params see DEFAULT_PARAMS
 * @param onProgress (phase, pct 0..100)
 */
export function growCity(grid, sources, params, onProgress) {
  const P = mergeParams(params);
  const prog = typeof onProgress === 'function' ? onProgress : () => {};
  const { w, h, elev, water, slope, cellSizeM } = grid;
  const nodata = grid.nodata || new Uint8Array(w * h);
  const N = w * h;
  const S = sources.length;
  const seed = P.seed | 0;
  const plate = P.platefM2, ltow = P.landPerTowerM2;
  const pf = Math.min(0.9, Math.max(0, P.parkFraction));
  const avgF = Math.min(MAX_FLOORS, Math.max(MIN_FLOORS, P.avgFloors));
  const bridgeMax = Math.max(0, P.bridgeCells | 0);

  // Expected city radius sets the scale of the organic noise and of the long-range water pull,
  // so a 5M-person town and a 340M-person megacity both get a handful of lobes and fingers.
  let needLand = 0;
  for (let s = 0; s < S; s++) needLand += (Math.max(0, +sources[s].demandM2 || 0) / (avgF * plate * (1 - pf))) * ltow;
  const cityR = Math.sqrt(needLand / Math.PI / Math.max(1, S)) || 5000;
  const waterRange = Math.min(40000, Math.max(4000, 0.45 * cityR));

  prog('desirability', 0);
  const desir = computeDesirability(grid, P, waterRange);
  // cell area per row
  const rowArea = new Float64Array(h);
  let csSum = 0;
  for (let y = 0; y < h; y++) { rowArea[y] = cellSizeM[y] * cellSizeM[y]; csSum += cellSizeM[y]; }
  const csMean = csSum / h;

  // passability: 0 ok land, 1 water (bridgeable), 2 blocked
  const pass = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (nodata[i] || elev[i] !== elev[i]) pass[i] = 2;
    else if (water[i]) pass[i] = 1;
    else if (!(slope[i] <= P.maxSlope) || !(elev[i] <= P.maxElev)) pass[i] = 2;
  }
  prog('desirability', 100);

  // Lazy cell cost (noise is the expensive part; only computed for visited cells).
  const costCache = new Float32Array(N).fill(-1);
  const lobeL = Math.min(60000, Math.max(6000, 0.6 * cityR));
  const lobeF = csMean / lobeL, fingerF = csMean / (0.42 * lobeL);
  const noiseAmp = Math.max(0, P.weights.noise) * 2.2;
  const K = P.desirK;
  function costOf(c) {
    let v = costCache[c];
    if (v >= 0) return v;
    const x = c % w, y = (c - x) / w;
    const cs = cellSizeM[y];
    if (pass[c] === 1) {
      v = cs * P.bridgeCost * Math.exp(-K * 0.45); // relative to good land
    } else {
      const s = slope[c];
      // low-frequency lobes (+ = expensive) and ridged-noise corridors (cheap fingers)
      const lobe = (fbm(x * lobeF, y * lobeF, seed + 101, 3) - 0.5) * 2.6;
      const fing = 1 - Math.abs(2 * fbm(x * fingerF + 31.7, y * fingerF - 11.3, seed + 202, 3) - 1);
      let n = lobe - (fing - 0.62) * 1.6;
      n = n < -1.6 ? -1.6 : n > 1.6 ? 1.6 : n;
      // fine meander so tree branches (= streets) wander instead of running in 8-way rays
      const fine = 0.62 + 0.5 * fbm(x * 0.23 + 5.1, y * 0.23 - 3.3, seed + 303, 2)
        + 0.36 * fbm(x * 0.07 - 8.4, y * 0.07 + 2.6, seed + 305, 2);
      const jit = 0.85 + 0.3 * hash2(x, y, seed + 304);
      const e = elev[c];
      const hi = e > 700 ? 1 + ((e - 700) / 900) * ((e - 700) / 900) : 1;
      v = cs * (1 + 10 * s * s) * Math.exp(-K * desir[c] + noiseAmp * n) * fine * jit * hi;
    }
    costCache[c] = v;
    return v;
  }

  // ---- outputs
  const owner = new Int16Array(N).fill(-1);
  const kind = new Uint8Array(N);
  const floors = new Uint16Array(N);
  const towers = new Float32Array(N);
  const order = new Int32Array(N).fill(-1);
  const parent = new Int32Array(N).fill(-1);
  const flow = new Float32Array(N);

  // ---- Dijkstra state
  const dist = new Float64Array(N).fill(Infinity);
  const tSrc = new Int16Array(N).fill(-1);   // tentative / visiting source (also kept for settled water)
  const tPar = new Int32Array(N).fill(-1);
  const wrun = new Uint8Array(N);
  const settled = new Uint8Array(N);
  const seq = new Int32Array(N);             // settle sequence (land + bridge-candidate water)
  let nSeq = 0, nClaimed = 0;

  // binary min-heap: parallel typed arrays
  let hCap = 1 << 16, hSize = 0;
  let hIdx = new Int32Array(hCap), hCost = new Float64Array(hCap);
  function hPush(c, k) {
    if (hSize === hCap) {
      hCap *= 2;
      const a = new Int32Array(hCap); a.set(hIdx); hIdx = a;
      const b = new Float64Array(hCap); b.set(hCost); hCost = b;
    }
    let i = hSize++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hCost[p] <= k) break;
      hIdx[i] = hIdx[p]; hCost[i] = hCost[p]; i = p;
    }
    hIdx[i] = c; hCost[i] = k;
  }
  let popCost = 0;
  function hPop() {
    const top = hIdx[0]; popCost = hCost[0];
    const lc = hIdx[--hSize], lk = hCost[hSize];
    let i = 0;
    const half = hSize >> 1;
    while (i < half) {
      let a = 2 * i + 1;
      const b = a + 1;
      if (b < hSize && hCost[b] < hCost[a]) a = b;
      if (hCost[a] >= lk) break;
      hIdx[i] = hIdx[a]; hCost[i] = hCost[a]; i = a;
    }
    hIdx[i] = lc; hCost[i] = lk;
    return top;
  }

  const DX = [1, -1, 0, 0, 1, 1, -1, -1];
  const DY = [0, 0, 1, -1, 1, -1, 1, -1];
  const DM = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

  // per-source bookkeeping
  const demand = new Float64Array(S);
  const landTowers = new Float64Array(S);   // sum cellArea/landPerTower over claimed cells
  const slack = new Float64Array(S).fill(1);
  const done = new Uint8Array(S);
  const exhausted = new Uint8Array(S);
  const srcCell = new Int32Array(S).fill(-1);
  const towerFloorM2 = avgF * plate * (1 - pf);
  let totalTargetLT = 0;
  for (let s = 0; s < S; s++) {
    demand[s] = Math.max(0, +sources[s].demandM2 || 0);
    totalTargetLT += demand[s] / towerFloorM2;
  }

  function relaxFrom(c) {
    const s = tSrc[c];
    const x = c % w, y = (c - x) / w;
    const dc = dist[c];
    const cw = pass[c] === 1;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (settled[n]) continue;
      const pn = pass[n];
      if (pn === 2) continue;
      let run = 0;
      if (pn === 1) { run = cw ? wrun[c] + 1 : 1; if (run > bridgeMax) continue; }
      const nd = dc + costOf(n) * DM[k];
      if (nd < dist[n]) {
        dist[n] = nd; tSrc[n] = s; tPar[n] = c; wrun[n] = run;
        hPush(n, nd);
      }
    }
  }

  // When source s stops, cells it tentatively held must be re-offered to the others.
  const relList = [];
  function release(s) {
    relList.length = 0;
    for (let i = 0; i < hSize; i++) {
      const c = hIdx[i];
      if (!settled[c] && tSrc[c] === s && hCost[i] === dist[c]) { dist[c] = Infinity; tSrc[c] = -1; relList.push(c); }
    }
    for (let j = 0; j < relList.length; j++) {
      const c = relList[j];
      const x = c % w, y = (c - x) / w;
      const pc = pass[c];
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!settled[n]) continue;
        const t = tSrc[n];
        if (t < 0 || done[t]) continue;
        let run = 0;
        if (pc === 1) { run = pass[n] === 1 ? wrun[n] + 1 : 1; if (run > bridgeMax) continue; }
        const nd = dist[n] + costOf(c) * DM[k];
        if (nd < dist[c]) { dist[c] = nd; tSrc[c] = t; tPar[c] = n; wrun[c] = run; hPush(c, nd); }
      }
    }
  }

  function seedSources() {
    for (let s = 0; s < S; s++) {
      let gx = Math.round((sources[s].gx ?? w / 2) - 0.5), gy = Math.round((sources[s].gy ?? h / 2) - 0.5);
      gx = Math.max(0, Math.min(w - 1, gx)); gy = Math.max(0, Math.min(h - 1, gy));
      let c = gy * w + gx;
      if (pass[c] !== 0 || settled[c]) {
        // snap to the nearest buildable land cell (ring search)
        c = -1;
        for (let r = 1; r < 200 && c < 0; r++) {
          let best = -1, bd = Infinity;
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = gx + dx, y = gy + dy;
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            const i = y * w + x;
            if (pass[i] === 0 && !settled[i] && dist[i] !== 0) { const d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = i; } }
          }
          c = best;
        }
      }
      srcCell[s] = c;
      if (c < 0 || demand[s] <= 0) { done[s] = 1; exhausted[s] = c < 0 ? 1 : 0; continue; }
      dist[c] = 0; tSrc[c] = s; tPar[c] = -1; wrun[c] = 0;
      hPush(c, 0);
    }
  }

  function isDone(s) {
    return landTowers[s] * towerFloorM2 >= demand[s] * slack[s];
  }

  let progTick = 0;
  function runDijkstra(label) {
    while (hSize > 0) {
      const c = hPop();
      if (settled[c] || popCost !== dist[c]) continue;
      const s = tSrc[c];
      if (s < 0 || done[s]) continue;
      settled[c] = 1;
      seq[nSeq++] = c;
      parent[c] = tPar[c];
      if (pass[c] === 0) {
        owner[c] = s;
        order[c] = nClaimed++;
        const y = (c / w) | 0;
        landTowers[s] += rowArea[y] / ltow;
        if (isDone(s)) { done[s] = 1; release(s); continue; }
      }
      relaxFrom(c);
      if (++progTick >= 32768) {
        progTick = 0;
        let lt = 0; for (let q = 0; q < S; q++) lt += Math.min(landTowers[q], demand[q] * slack[q] / towerFloorM2);
        prog(label, Math.min(99, (100 * lt) / Math.max(1e-9, totalTargetLT)));
      }
    }
    for (let s = 0; s < S; s++) if (!done[s]) { done[s] = 1; exhausted[s] = 1; }
  }

  prog('grow', 0);
  seedSources();
  runDijkstra('grow');
  prog('grow', 100);

  // ---------------------------------------------------------------- parks + heights (iterated)
  const rankOf = new Float32Array(N);    // rank within its source, 0..1
  const isPark = new Uint8Array(N);
  const raw = new Float32Array(N);
  const lrRaw = new Float32Array(N);     // log(raw height score)
  const hvar = new Uint8Array(N);        // per-cell tower height spread for the renderer
  const srcCount = new Int32Array(S);
  const villages = [];                    // per source: {peaks, clusters} as [x,y,A,inv2s2,...]

  // terrain flow accumulation (for stream greenways), computed over claimed bbox + margin
  function streamField() {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i]; if (owner[c] < 0) continue;
      const x = c % w, y = (c - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    const M = 40;
    x0 = Math.max(0, x0 - M); y0 = Math.max(0, y0 - M); x1 = Math.min(w - 1, x1 + M); y1 = Math.min(h - 1, y1 + M);
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, BN = bw * bh;
    const keys = new Float64Array(BN);
    let nk = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = y * w + x;
      if (water[c] || nodata[c]) continue;
      const li = (y - y0) * bw + (x - x0);
      // descending elevation: sort ascending on negated elevation
      keys[nk++] = Math.round((5000 - Math.min(9000, Math.max(-900, elev[c]))) * 4) * 16777216 + li;
    }
    const ks = keys.subarray(0, nk).sort();
    const acc = new Float32Array(BN).fill(1);
    for (let j = 0; j < nk; j++) {
      const li = ks[j] % 16777216;
      const lx = li % bw, ly = (li - lx) / bw;
      const c = (ly + y0) * w + lx + x0;
      const e = elev[c];
      let best = -1, bdrop = 0;
      for (let k = 0; k < 8; k++) {
        const nx = lx + DX[k], ny = ly + DY[k];
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const n = (ny + y0) * w + nx + x0;
        const drop = (e - elev[n]) / DM[k];
        if (drop > bdrop) { bdrop = drop; best = ny * bw + nx; }
      }
      if (best >= 0) acc[best] += acc[li];
    }
    return { acc, x0, y0, bw, bh };
  }

  function collectSource(s, out) {
    let n = 0;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (owner[c] === s) out[n++] = c; }
    return n;
  }

  let cellsBuf = new Int32Array(Math.max(16, nClaimed));
  const hist = new Float64Array(1024);

  function parksFor(s, cells, n, sf) {
    // reset
    let area = 0;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      isPark[c] = 0; kind[c] = 1;
      rankOf[c] = n > 1 ? i / (n - 1) : 0;
      area += rowArea[(c / w) | 0];
    }
    const budget = pf * area;
    if (budget <= 0 || n < 4) return;
    let used = 0;

    // 1. central park: elongated organic ellipse near (not on) the core
    const cIdx = Math.min(n - 1, Math.floor(n * 0.035));
    const cc = cells[cIdx];
    const cx = cc % w, cy = (cc - cx) / w;
    const meanA = area / n;
    const cpCells = Math.max(3, Math.round(Math.min(0.28 * budget, Math.max(0.1 * budget, 3.4e6)) / meanA));
    const ang = hash2(s, 7, seed) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const rad = Math.ceil(Math.sqrt(cpCells * 2.6 / Math.PI) * 1.8) + 2;
    const cand = [];
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const c = y * w + x;
      if (owner[c] !== s) continue;
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      const mm = Math.sqrt((u * u) / 2.6 + v * v * 2.6) * (0.85 + 0.3 * fbm(x * 0.35, y * 0.35, seed + 404, 2));
      cand.push(Math.floor(mm * 1000) * 1e8 + c);
    }
    cand.sort((a, b) => a - b);
    for (let j = 0; j < cand.length && j < cpCells; j++) {
      const c = Math.round(cand[j] % 1e8);
      if (!isPark[c]) { isPark[c] = 2; used += rowArea[(c / w) | 0]; }
    }

    // 2. waterfront promenade (land adjacent to water), capped at 45% of the budget
    // Where the strip would exceed the cap, smooth noise picks which stretches stay
    // promenade; the rest become harbor districts with towers on the water.
    const promoCap = 0.45 * budget;
    const pv = [];
    let promoArea = 0;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (isPark[c] || grid.distWater[c] > 1.5 * cellSizeM[(c / w) | 0]) continue;
      const x = c % w, y = (c - x) / w;
      pv.push(Math.floor(fbm(x * 0.06, y * 0.06, seed + 505, 2) * 1e6) * 1e8 + c);
      promoArea += rowArea[y];
    }
    pv.sort((a, b) => a - b);
    const nKeep = promoArea > promoCap ? Math.floor(pv.length * (promoCap / promoArea)) : pv.length;
    for (let j = 0; j < nKeep; j++) {
      const c = Math.round(pv[j] % 1e8);
      isPark[c] = 3; used += rowArea[(c / w) | 0];
    }

    // 3. fill the rest by score: blobs + stream greenways + steep hillsides
    const rem = budget - used;
    if (rem <= 0) return;
    hist.fill(0);
    const blobL = Math.min(6500, Math.max(2400, cityR * 0.09));
    const blobF = csMean / blobL, blobF2 = csMean / (blobL * 0.35);
    const coreR = 0.012;
    const streamT = 8e6 / (meanA);
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (isPark[c]) { raw[c] = -1; continue; }
      if (rankOf[c] < coreR) { raw[c] = -1; continue; }
      const x = c % w, y = (c - x) / w;
      let sc = 0.75 * fbm(x * blobF, y * blobF, seed + 606, 3) + 0.25 * fbm(x * blobF2, y * blobF2, seed + 707, 2);
      sc = (sc - 0.5) * 1.6 + 0.5;
      if (sf) {
        const lx = x - sf.x0, ly = y - sf.y0;
        if (lx >= 0 && ly >= 0 && lx < sf.bw && ly < sf.bh) {
          const a = sf.acc[ly * sf.bw + lx];
          // only convergent (concave) cells are streams; planar ramps are not
          const lap = x > 0 && y > 0 && x < w - 1 && y < h - 1
            ? 0.25 * (elev[c - 1] + elev[c + 1] + elev[c - w] + elev[c + w]) - elev[c] : 0;
          if (a >= streamT && lap > 0.0025 * cellSizeM[y]) sc += 0.35 + 0.08 * Math.log2(a / streamT);
          else {
            // widen bigger streams by one cell
            for (let k = 0; k < 4; k++) {
              const nx = lx + DX[k], ny = ly + DY[k];
              if (nx < 0 || ny < 0 || nx >= sf.bw || ny >= sf.bh) continue;
              if (sf.acc[ny * sf.bw + nx] >= streamT * 10) { sc += 0.3; break; }
            }
          }
        }
      }
      sc += 0.35 * clamp01((slope[c] / P.maxSlope - 0.65) / 0.35);
      sc += 0.03 * hash2(x, y, seed + 11);
      sc = clamp01(sc / 1.6);
      raw[c] = sc;
      hist[Math.min(1023, (sc * 1023) | 0)] += rowArea[y];
    }
    let accA = 0, bin = 1023;
    for (; bin >= 0; bin--) { accA += hist[bin]; if (accA >= rem) break; }
    // partial bin: take a fraction by hash so area matches closely
    const over = accA - rem, binA = hist[Math.max(0, bin)];
    const fracTake = binA > 0 ? 1 - over / binA : 1;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      const sc = raw[c];
      if (sc < 0) continue;
      const b = Math.min(1023, (sc * 1023) | 0);
      if (b > bin || (b === bin && hash2(c, 3, seed) < fracTake)) isPark[c] = 2;
    }
    // majority clean-up: drop isolated park specks, fill pinholes inside parks
    let delta = 0;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (raw[c] < 0 && isPark[c] !== 2) continue;      // core / promenade untouched
      const x = c % w, y = (c - x) / w;
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
      let pk = 0;
      for (let k = 0; k < 8; k++) if (isPark[c + DX[k] + DY[k] * w]) pk++;
      if (isPark[c] === 2 && raw[c] >= 0 && pk <= 1) { isPark[c] = 0; delta -= rowArea[y]; }
      else if (!isPark[c] && pk >= 7) { isPark[c] = 2; delta += rowArea[y]; }
    }
    void delta;
  }

  // ---- skyline: a few narrow supertall peaks (Midtown / Lower Manhattan), their shoulders,
  // secondary high-rise clusters, and low-rise village pockets. Arrays of
  // [x, y, A, inv2s2] per center, in grid cells.
  function pickCenters(s, cells, n) {
    const R = Math.sqrt(n / Math.PI);           // city radius in cells
    const cellM = csMean;
    const sig = (m) => Math.max(0.9, m / cellM); // meters -> cells, at least ~1 cell
    const peaks = [], clusters = [];
    const dw = grid.distWater;
    const xy = (c) => [c % w, (c - (c % w)) / w];
    const far = (list, x, y, d) => { for (let j = 0; j < list.length; j += 4) if (Math.hypot(list[j] - x, list[j + 1] - y) < d) return false; return true; };
    // best non-park cell in a rank window by a score function (deterministic hashing)
    const pick = (r0, r1, tries, score, ok) => {
      let best = -1, bs = -Infinity;
      for (let t = 0; t < tries; t++) {
        const r = r0 + (r1 - r0) * hash2(t, s * 31 + peaks.length * 7 + clusters.length, seed + 818);
        const c = cells[Math.min(n - 1, Math.floor(r * n))];
        if (isPark[c]) continue;
        const [x, y] = xy(c);
        if (ok && !ok(x, y)) continue;
        const sc = score(c, x, y) + 0.25 * hash2(t, s, seed + 819);
        if (sc > bs) { bs = sc; best = c; }
      }
      return best;
    };
    // 1. primary supertall peak, right at the core
    {
      const c = pick(0, Math.min(0.004, 40 / n), 24, (c) => desir[c]);
      const cc = c >= 0 ? c : srcCell[s];
      const [x, y] = xy(cc);
      peaks.push(x, y, 1.0, 1 / (2 * sig(850) ** 2));
    }
    // 2. a second downtown, Lower-Manhattan style: near the water, a few km from the first
    const minPeakD = Math.max(3, 5000 / cellM);
    if (n > 400) {
      const c = pick(0.008, 0.07, 80, (c) => Math.exp(-dw[c] / 1500) + 0.5 * desir[c], (x, y) => far(peaks, x, y, minPeakD));
      if (c >= 0) { const [x, y] = xy(c); peaks.push(x, y, 0.9, 1 / (2 * sig(700) ** 2)); }
    }
    // 3. big cities get a few more supertall nodes farther out
    const extra = Math.max(0, Math.min(4, Math.floor((R * cellM) / 14000)));
    for (let k = 0; k < extra; k++) {
      const c = pick(0.06, 0.4, 60, (c) => desir[c] + 0.6 * Math.exp(-dw[c] / 2500), (x, y) => far(peaks, x, y, Math.max(minPeakD * 2, R * 0.28)));
      if (c < 0) break;
      const [x, y] = xy(c);
      peaks.push(x, y, 0.5 + 0.25 * hash2(k, s, seed + 820), 1 / (2 * sig(550 + 250 * hash2(k, s, seed + 821)) ** 2));
    }
    // 4. secondary clusters: mid/high-rise town centers spread through the city
    const K = Math.max(3, Math.min(16, Math.round(n / 4500) + 3));
    const minCD = Math.max(4, R * 0.22);
    for (let k = 0; k < K; k++) {
      const c = pick(0.03, 0.9, 40, (c) => desir[c] + 0.4 * Math.exp(-dw[c] / 2000),
        (x, y) => far(clusters, x, y, minCD) && far(peaks, x, y, minCD * 0.7));
      if (c < 0) continue;
      const [x, y] = xy(c);
      const A = 0.2 + 0.35 * hash2(k, s + 1, seed + 909);
      clusters.push(x, y, A, 1 / (2 * sig(800 + 1300 * hash2(k, s + 2, seed + 919)) ** 2));
    }
    return { peaks: Float64Array.from(peaks), clusters: Float64Array.from(clusters) };
  }

  const LOGH = 4096;
  const histW = new Float64Array(LOGH);
  const histN = new Float64Array(LOGH);
  function heightsFor(s, cells, n) {
    const { peaks: PK, clusters: CL } = villages[s];
    const pocketF = csMean / 2200, texF = csMean / 1100;
    const dw = grid.distWater;
    let urbanN = 0;
    let lrMin = Infinity, lrMax = -Infinity;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (isPark[c]) { kind[c] = isPark[c] === 3 ? 3 : 2; floors[c] = 0; towers[c] = 0; hvar[c] = 0; continue; }
      kind[c] = 1;
      const x = c % w, y = (c - x) / w;
      const r = rankOf[c];
      // regional gradient: a dense inner city that eases into mid-rise outer districts
      const base = 0.24 + 0.2 * Math.exp(-r / 0.12) + 0.05 * Math.exp(-r / 0.02);
      let peak = 0, halo = 0, clus = 0;
      for (let j = 0; j < PK.length; j += 4) {
        const dx = x - PK[j], dy = y - PK[j + 1], d2 = dx * dx + dy * dy;
        const g = PK[j + 2] * Math.exp(-d2 * PK[j + 3]);
        if (g > peak) peak = g;
        const hg = 0.22 * PK[j + 2] * Math.exp(-d2 * PK[j + 3] * 0.09); // shoulders ~3.3x wider
        if (hg > halo) halo = hg;
      }
      for (let j = 0; j < CL.length; j += 4) {
        const dx = x - CL[j], dy = y - CL[j + 1];
        const g = CL[j + 2] * Math.exp(-(dx * dx + dy * dy) * CL[j + 3]);
        if (g > clus) clus = g;
      }
      // low-rise village pockets and taller ribbons, at neighborhood scale
      const pk = fbm(x * pocketF + 3.3, y * pocketF - 7.1, seed + 1001, 3);
      const pocket = 0.27 + 0.85 * smoothstep(0.3, 0.66, pk);
      const tex = 0.85 + 0.3 * fbm(x * texF, y * texF, seed + 1003, 2);
      const jit = 0.95 + 0.1 * hash2(x, y, seed + 1002);
      const shore = 1 + 0.15 * Math.exp(-dw[c] / 700); // towers crowd the waterfront
      // the fabric gets the a*v^p mapping; peaks blend toward a fixed top height afterwards
      const v = (base + halo + clus) * pocket * tex * jit * shore * (1 + 0.15 * desir[c]);
      raw[c] = peak;
      const lr = Math.log(v);
      lrRaw[c] = lr;
      if (lr < lrMin) lrMin = lr; if (lr > lrMax) lrMax = lr;
      towers[c] = rowArea[y] / ltow;
      cells[urbanN++] = c; // compact urban cells to the front (order preserved)
    }
    if (urbanN === 0) return { built: 0, maxBuilt: 0 };
    const target = demand[s];
    const span = Math.max(1e-6, lrMax - lrMin);
    // histogram of log(raw), weighted by towers, for a fast shape search
    histW.fill(0); histN.fill(0);
    for (let i = 0; i < urbanN; i++) {
      const c = cells[i];
      const b = Math.min(LOGH - 1, ((lrRaw[c] - lrMin) / span * LOGH) | 0);
      histW[b] += towers[c]; histN[b]++;
    }
    const lrBin = (b) => lrMin + ((b + 0.5) / LOGH) * span;
    // Soft knee: the fabric eases toward its own ceiling (well under the cap at ordinary
    // averages) so only the designed peaks reach supertall heights.
    const FAB_MAX = Math.min(MAX_FLOORS, Math.max(0.72 * MAX_FLOORS, 1.4 * avgF));
    const KNEE = 0.6 * FAB_MAX, KR = FAB_MAX - KNEE;
    const knee = (f) => (f > KNEE ? KNEE + KR * (1 - Math.exp(-(f - KNEE) / KR)) : f);
    const histBuilt = (la, p) => {
      let sum = 0;
      for (let b = 0; b < LOGH; b++) {
        if (!histW[b]) continue;
        let f = knee(Math.exp(la + p * lrBin(b)));
        if (f < MIN_FLOORS) f = MIN_FLOORS;
        sum += histW[b] * f;
      }
      return sum * plate;
    };
    const solveA = (p, builtFn) => {
      let lo = -30, hi = 30;
      for (let it = 0; it < 60; it++) { const m = 0.5 * (lo + hi); if (builtFn(m, p) >= target) hi = m; else lo = m; }
      return hi;
    };
    // Shape exponent p for the fabric: 1 unless that would put more than 0.25% of the urban
    // cells at the cap (very high averages), in which case the fabric is flattened.
    const capCount = (la, p) => {
      let k = 0;
      for (let b = LOGH - 1; b >= 0; b--) { if (knee(Math.exp(la + p * lrBin(b))) < 0.975 * FAB_MAX) break; k += histN[b]; }
      return k;
    };
    const allowCap = Math.max(1, 0.0025 * urbanN);
    let p = 1;
    if (capCount(solveA(1, histBuilt), 1) > allowCap) {
      let pLo = 0.1, pHi = 1;
      for (let it = 0; it < 22; it++) {
        const pm = 0.5 * (pLo + pHi);
        if (capCount(solveA(pm, histBuilt), pm) > allowCap) pHi = pm; else pLo = pm;
      }
      p = pLo;
    }
    // Supertall peaks: blend from the fabric height toward TOP by the peak weight g (0..1).
    // Their top height scales with the average (a 20-floor city gets ~110-floor spires).
    const TOP = Math.min(0.96 * MAX_FLOORS, 60 + 2.6 * avgF);
    const floorAt = (la, pp, c) => {
      let f = knee(Math.exp(la + pp * lrRaw[c]));
      const g = raw[c];
      if (g > 0.002 && f < TOP) f += (TOP - f) * Math.pow(g, 1.25);
      f = Math.round(f);
      return f < MIN_FLOORS ? MIN_FLOORS : f > MAX_FLOORS ? MAX_FLOORS : f;
    };
    const built = (la, pp) => {
      let b = 0;
      for (let i = 0; i < urbanN; i++) { const c = cells[i]; b += towers[c] * floorAt(la, pp, c); }
      return b * plate;
    };
    const maxBuilt = built(40, p);
    let la = solveA(p, histBuilt);
    if (maxBuilt >= target) {
      let lo = la - 0.3, hi = la + 0.1;
      while (built(lo, p) > target) lo -= 0.3;
      while (built(hi, p) < target) hi += 0.3;
      for (let it = 0; it < 36; it++) { const m = 0.5 * (lo + hi); if (built(m, p) >= target) hi = m; else lo = m; }
      la = Math.abs(built(lo, p) - target) < Math.abs(built(hi, p) - target) ? lo : hi;
    } else la = 40;
    let b = 0;
    for (let i = 0; i < urbanN; i++) {
      const c = cells[i];
      const f = floorAt(la, p, c);
      floors[c] = f;
      b += towers[c] * f;
    }
    // per-cell height spread for the renderer (0..255): how much towers inside the cell
    // differ around the cell mean. Big where heights change fast (peak flanks, cluster edges),
    // small in even mid-rise villages.
    for (let i = 0; i < urbanN; i++) {
      const c = cells[i];
      const x = c % w, y = (c - x) / w;
      const f = floors[c];
      let mn = f, mx = f;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const nf = floors[ny * w + nx];
        if (nf > 0) { if (nf < mn) mn = nf; if (nf > mx) mx = nf; }
      }
      const grad = (mx - mn) / (f + 8);
      const sp = 0.14 + 0.55 * Math.min(1, grad) + 0.22 * hash2(x, y, seed + 1004) + (f > 25 ? 0.1 : 0);
      hvar[c] = Math.max(0, Math.min(255, Math.round(sp * 255)));
    }
    return { built: b * plate, maxBuilt, shapeP: p };
  }

  const builtM2 = new Float64Array(S);
  for (let iter = 0; iter < 5; iter++) {
    prog('parks', 0);
    if (cellsBuf.length < nClaimed) cellsBuf = new Int32Array(nClaimed);
    const sf = streamField();
    let anyShort = false;
    for (let s = 0; s < S; s++) {
      const n = collectSource(s, cellsBuf);
      srcCount[s] = n;
      parksFor(s, cellsBuf, n, sf);
      prog('parks', (100 * (s + 1)) / S);
      villages[s] = pickCenters(s, cellsBuf, n);
      const r = heightsFor(s, cellsBuf, n);
      builtM2[s] = r.built;
      prog('heights', (100 * (s + 1)) / S);
      if (!exhausted[s] && demand[s] > 0 && r.built < demand[s] * 0.999) {
        // clamping (or rounding) kept us short: grow more land for this source
        anyShort = true;
        const ratio = demand[s] / Math.max(1, r.built);
        slack[s] *= Math.min(3, ratio * 1.02 + 0.005);
        done[s] = 0;
      }
    }
    if (!anyShort) break;
    // re-open frontiers of the sources that need more land
    // forget all tentative state, then relax from every settled cell of an open source
    for (let i = 0; i < N; i++) if (!settled[i]) { dist[i] = Infinity; tSrc[i] = -1; }
    hSize = 0;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; const t = tSrc[c]; if (t >= 0 && !done[t]) relaxFrom(c); }
    runDijkstra('grow');
  }

  // ---------------------------------------------------------------- bridges
  for (let i = 0; i < nSeq; i++) {
    const c = seq[i];
    if (owner[c] < 0) continue;
    let p = parent[c];
    while (p >= 0 && pass[p] === 1 && kind[p] !== 4) { kind[p] = 4; p = parent[p]; }
  }
  // settled water that isn't a bridge: drop from the tree
  for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (pass[c] === 1 && kind[c] !== 4) parent[c] = -1; }

  // ---------------------------------------------------------------- roads
  prog('roads', 0);
  for (let i = 0; i < nSeq; i++) { const c = seq[i]; flow[c] = owner[c] >= 0 ? 1 : 0; }
  for (let i = nSeq - 1; i >= 0; i--) {
    const c = seq[i]; const p = parent[c];
    if (p >= 0 && flow[c] > 0) flow[p] += flow[c];
  }
  const roads = extractRoads();
  prog('roads', 100);

  function extractRoads() {
    const out = [];
    if (nClaimed < 2) return out;
    const fl = new Float32Array(nClaimed);
    let m = 0;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (owner[c] >= 0) fl[m++] = flow[c]; }
    fl.sort();
    const q = (p) => fl[Math.min(m - 1, Math.floor(p * m))];
    let t3 = Math.max(25, q(0.9));
    if (m < 2000) t3 = Math.max(8, Math.min(t3, q(0.85)));
    let t2 = Math.max(t3 * 4, q(0.975));
    let t1 = Math.max(t2 * 3, q(0.995));
    // streets (rank 3) stop at park edges; boulevards and avenues cross parks as park drives
    const rankAt = (c) => (flow[c] >= t1 ? 1 : flow[c] >= t2 ? 2 : flow[c] >= t3 && kind[c] !== 2 ? 3 : 0);
    // main child = child with max flow
    const mainChild = new Int32Array(N).fill(-1);
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i]; const p = parent[c];
      if (p < 0 || flow[c] < t3) continue;
      const mc = mainChild[p];
      if (mc < 0 || flow[c] > flow[mc]) mainChild[p] = c;
    }
    const tmp = [];
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i];
      if (flow[c] < t3) continue;
      const p = parent[c];
      if (p >= 0 && mainChild[p] === c) continue; // interior of a chain
      // chain start: c (with its parent as the junction point)
      tmp.length = 0;
      if (p >= 0) tmp.push(p);
      let cur = c;
      let curRank = rankAt(c);
      tmp.push(cur);
      cur = mainChild[cur];
      while (cur >= 0) {
        const r = rankAt(cur);
        if (r !== curRank) {
          emit(tmp, curRank);
          const last = tmp[tmp.length - 1];
          tmp.length = 0; tmp.push(last);
          curRank = r;
        }
        tmp.push(cur);
        cur = mainChild[cur];
      }
      emit(tmp, curRank);
    }
    // major first
    out.sort((a, b) => a.rank - b.rank);
    return out;

    function emit(cells, rank) {
      if (cells.length < 2 || rank === 0) return;
      const pts = new Float64Array(cells.length * 2);
      for (let j = 0; j < cells.length; j++) {
        const c = cells[j]; const x = c % w;
        pts[2 * j] = x + 0.5; pts[2 * j + 1] = (c - x) / w + 0.5;
      }
      const simp = simplify(pts, 0.6);
      let sm = chaikin(chaikin(simp));
      if (!lineOk(sm)) sm = simp;
      out.push({ rank, pts: Float32Array.from(sm) });
    }
  }

  function badPoint(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= w || iy >= h) return true;
    const c = iy * w + ix;
    return pass[c] === 1 && kind[c] !== 4;
  }
  function segOk(ax, ay, bx, by) {
    const L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.ceil(L * 3));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (badPoint(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }
  function lineOk(p) {
    for (let i = 0; i + 3 < p.length; i += 2) if (!segOk(p[i], p[i + 1], p[i + 2], p[i + 3])) return false;
    return true;
  }
  // Douglas-Peucker that refuses shortcuts across open water
  function simplify(p, tol) {
    const n = p.length >> 1;
    if (n <= 2) return Array.from(p);
    const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
    const stack = [0, n - 1];
    while (stack.length) {
      const b = stack.pop(), a = stack.pop();
      if (b - a < 2) continue;
      const ax = p[2 * a], ay = p[2 * a + 1], bx = p[2 * b], by = p[2 * b + 1];
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
      let md = -1, mi = -1;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((p[2 * i] - ax) * dy - (p[2 * i + 1] - ay) * dx) / L;
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol || !segOk(ax, ay, bx, by)) { keep[mi] = 1; stack.push(a, mi, mi, b); }
    }
    const o = [];
    for (let i = 0; i < n; i++) if (keep[i]) o.push(p[2 * i], p[2 * i + 1]);
    return o;
  }
  function chaikin(p) {
    const n = p.length >> 1;
    if (n < 3) return p;
    const o = [p[0], p[1]];
    for (let i = 0; i < n - 1; i++) {
      const ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * i + 2], by = p[2 * i + 3];
      o.push(0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by, 0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by);
    }
    o.push(p[2 * n - 2], p[2 * n - 1]);
    return o;
  }

  // ---------------------------------------------------------------- districts
  prog('districts', 0);
  const district = new Int32Array(N).fill(-1);
  const districts = [];
  {
    const B = 20;
    const bxN = Math.ceil(w / B), byN = Math.ceil(h / B);
    const best = new Int32Array(bxN * byN * S).fill(-1);
    const bestH = new Float32Array(bxN * byN * S).fill(2);
    const cnt = new Int32Array(bxN * byN * S);
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i]; const s = owner[c];
      if (s < 0) continue;
      const x = c % w, y = (c - x) / w;
      const bi = ((((y / B) | 0) * bxN + ((x / B) | 0)) * S) + s;
      cnt[bi]++;
      if (kind[c] !== 1) continue;
      const hv = hash2(x, y, seed + 1201);
      if (hv < bestH[bi]) { bestH[bi] = hv; best[bi] = c; }
    }
    const seeds = [];
    for (let s = 0; s < S; s++) if (srcCell[s] >= 0 && owner[srcCell[s]] === s) seeds.push(srcCell[s]);
    const coreSeeds = seeds.length;
    for (let bi = 0; bi < best.length; bi++) {
      if (best[bi] < 0 || cnt[bi] < 120) continue;
      const c = best[bi];
      // avoid seeds right next to the core seed
      let near = false;
      for (let j = 0; j < coreSeeds; j++) {
        const a = seeds[j];
        if (Math.abs((a % w) - (c % w)) < 8 && Math.abs(((a / w) | 0) - ((c / w) | 0)) < 8) { near = true; break; }
      }
      if (!near) seeds.push(c);
    }
    // geodesic Voronoi by BFS over claimed cells of the same owner
    const queue = new Int32Array(nClaimed + seeds.length + 8);
    let qh = 0, qt = 0;
    for (let j = 0; j < seeds.length; j++) { district[seeds[j]] = j; queue[qt++] = seeds[j]; }
    while (qh < qt) {
      const c = queue[qh++];
      const x = c % w, y = (c - x) / w, s = owner[c], d = district[c];
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (owner[n] !== s || district[n] >= 0) continue;
        district[n] = d; queue[qt++] = n;
      }
    }
    const D = seeds.length;
    const sx = new Float64Array(D), sy = new Float64Array(D), sn = new Float64Array(D);
    const nWater = new Float64Array(D), nHigh = new Float64Array(D), nPark = new Float64Array(D);
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i]; const d = district[c];
      if (d < 0) continue;
      const x = c % w, y = (c - x) / w;
      sx[d] += x + 0.5; sy[d] += y + 0.5; sn[d]++;
      if (grid.distWater[c] < 2 * cellSizeM[y]) nWater[d]++;
      if (grid.relief[c] < 120 && elev[c] > 250) nHigh[d]++;
      if (kind[c] === 2) nPark[d]++;
    }
    const namer = makeNamer(seed);
    for (let d = 0; d < D; d++) {
      if (sn[d] === 0) continue;
      let gx = sx[d] / sn[d], gy = sy[d] / sn[d];
      const ci = Math.floor(gy) * w + Math.floor(gx);
      if (ci < 0 || ci >= N || district[ci] !== d) { const c = seeds[d]; gx = (c % w) + 0.5; gy = Math.floor(c / w) + 0.5; }
      const ctx = d < coreSeeds ? 'core'
        : nWater[d] / sn[d] > 0.12 ? 'water'
        : nHigh[d] / sn[d] > 0.3 ? 'high'
        : nPark[d] / sn[d] > 0.35 ? 'park' : '';
      districts.push({ name: namer(ctx), gx, gy, source: owner[seeds[d]], cells: sn[d] });
    }
    // re-index district map to the emitted list
    const remap = new Int32Array(D).fill(-1);
    for (let d = 0, k = 0; d < D; d++) if (sn[d] > 0) remap[d] = k++;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (district[c] >= 0) district[c] = remap[district[c]]; }
  }
  prog('districts', 100);

  // ---------------------------------------------------------------- stats
  const conv = P.sqftPerPerson * M2_PER_SQFT;
  const perSource = [];
  const tot = { landKm2: 0, parkKm2: 0, towers: 0, people: 0, meanFloors: 0, maxFloors: 0, waterfrontKm: 0, builtM2: 0, demandM2: 0, unmetM2: 0, cells: 0 };
  const st = [];
  for (let s = 0; s < S; s++) st.push({ land: 0, park: 0, towers: 0, fl: 0, max: 0, wf: 0, cells: 0, built: 0, edge: false });
  let touchedEdge = false;
  for (let i = 0; i < nSeq; i++) {
    const c = seq[i]; const s = owner[c];
    if (s < 0) continue;
    const x = c % w, y = (c - x) / w;
    const a = rowArea[y];
    const o = st[s];
    o.cells++; o.land += a;
    if (kind[c] === 2 || kind[c] === 3) o.park += a;
    else { o.towers += towers[c]; o.fl += towers[c] * floors[c]; if (floors[c] > o.max) o.max = floors[c]; o.built += towers[c] * floors[c] * plate; }
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { o.edge = true; touchedEdge = true; }
    let adj = false;
    for (let k = 0; k < 8 && !adj; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (water[ny * w + nx]) adj = true;
    }
    if (adj) o.wf += cellSizeM[y];
  }
  let hitEdge = false;
  const unmet = new Float64Array(S);
  for (let s = 0; s < S; s++) {
    const o = st[s], src = sources[s];
    const um = Math.max(0, demand[s] - o.built);
    unmet[s] = um > demand[s] * 0.005 ? um : 0;
    if (unmet[s] > 0) hitEdge = true;
    const ps = {
      id: src.id, name: src.name, demandM2: demand[s], builtM2: o.built, unmetM2: unmet[s],
      cells: o.cells, landKm2: o.land / 1e6, parkKm2: o.park / 1e6, towers: o.towers,
      people: o.built / conv, meanFloors: o.towers > 0 ? o.fl / o.towers : 0, maxFloors: o.max,
      waterfrontKm: o.wf / 1000,
      gx: srcCell[s] >= 0 ? (srcCell[s] % w) + 0.5 : src.gx, gy: srcCell[s] >= 0 ? Math.floor(srcCell[s] / w) + 0.5 : src.gy,
      touchedEdge: o.edge, blocked: !!exhausted[s],
    };
    perSource.push(ps);
    tot.landKm2 += ps.landKm2; tot.parkKm2 += ps.parkKm2; tot.towers += ps.towers; tot.people += ps.people;
    tot.waterfrontKm += ps.waterfrontKm; tot.builtM2 += o.built; tot.demandM2 += demand[s]; tot.unmetM2 += unmet[s];
    tot.cells += o.cells; tot.meanFloors += o.fl; if (o.max > tot.maxFloors) tot.maxFloors = o.max;
  }
  tot.meanFloors = tot.towers > 0 ? tot.meanFloors / tot.towers : 0;
  tot.parkShare = tot.landKm2 > 0 ? tot.parkKm2 / tot.landKm2 : 0;
  prog('done', 100);

  return {
    w, h, owner, kind, floors, towers, hvar, desir, order, parent, flow,
    roads, districts, district,
    stats: { perSource, total: tot },
    hitEdge, unmet: Array.from(unmet), touchedEdge,
  };
}
