// City growth engine (pure; no DOM). Works in Node and in a Web Worker.
// See SPEC.md "Growth engine". Everything is typed arrays; no per-cell objects.
import { hash2, fbm, M2_PER_SQFT } from './geo.js';
import { MADRID } from './data/madrid.js';
import { ATTRACTIONS, CITY_POPULATION } from './data/attractions.js';
import { CONFIG } from './config.js';

// Every default below is a parameter (see src/config.js for the documented list and sources).
export const DEFAULT_PARAMS = {
  avgFloors: 60,
  platefM2: CONFIG.tower.plateM2,
  landPerTowerM2: CONFIG.tower.landM2,
  parkFraction: CONFIG.parks.share, // 0.14: the reference city's maintained green incl. its forest park
  linearParkShare: CONFIG.parks.linearShare, // share of the park budget for waterfront promenades + stream greenways
  parkClassShares: null,   // {pocket, neighborhood, district, urban, metropolitan}: split of the rest of the park
                           // budget (any positive weights, normalised here); null = the reference mix in the data
  attractions: true,       // place the large-recreation catalog (src/data/attractions.js)
  attractionDensity: 1,    // multiplier on the catalog's counts (0 = none, 1 = reference, 2 = double)
  skyline: CONFIG.growth.skyline, // 'gentle' | 'varied' | 'dramatic': how far the tallest cells rise above the average
  population: 0,           // with floorM2Total: people = built floor area x population / floorM2Total
  floorM2Total: 0,         // household scenario: total floor area computed by the UI (see estimateDemand)
  maxSlope: 0.35,
  maxElev: 3200,
  bridgeCells: 3,
  seed: 1,
  sqftPerPerson: 4500,
  desirK: 5.0,          // strength of desirability in the edge cost: exp(-k*D)
  bridgeCost: 6,        // cost multiplier for crossing a water cell
  weights: { water: 1.0, view: 0.7, seaView: 0.8, flat: 0.5, noise: 0.35 },
};

const MIN_FLOORS = CONFIG.tower.minFloors, MAX_FLOORS = CONFIG.tower.maxFloors;

function mergeParams(p) {
  const o = Object.assign({}, DEFAULT_PARAMS, p || {});
  o.weights = Object.assign({}, DEFAULT_PARAMS.weights, (p && p.weights) || {});
  return o;
}

// ---------------------------------------------------------------- demand

// Madrid's five size classes by id, and the bins of the city's 2013 size histogram that the
// two smallest classes were regrouped from (counts quoted in src/data/madrid.js, src memoria2013).
// [minHa, maxHa, count]; sizes are drawn log-uniformly inside a bin, which reproduces the
// research note's bin midpoints (1.1 and 3.2 ha) and so the 1.6 ha neighborhood mean.
const MCLS = {};
for (const c of MADRID.classes) MCLS[c.id] = c;
const NBH_BINS = [[0.5, 2, 617], [2, 5, 188]];
const POCKET_BINS = [[0.005, 0.04, 639], [0.04, 0.15, 842], [0.15, 0.5, 879]];
export const PARK_CLASS_IDS = ['none', 'pocket', 'neighborhood', 'district', 'urban', 'metropolitan', 'greenway', 'promenade'];

/**
 * How many of each catalog attraction a city of `people` gets.
 * Rule: expected = simCount x people / 341.8 M (the catalog's simCount is for the whole US
 * population in one city). A city gets its first instance of a type once it holds a third of
 * the people one instance serves (expected >= 1/3); from there the count is the expected
 * number rounded to the nearest whole, never below 1. So the full city gets exactly simCount
 * of everything, a 25 M city gets one safari park and one theme resort but no rewilded
 * reserve, and a 2 M town gets no catalog attraction at all.
 * Inside one growCity call the cluster's counts are shared out between pins in proportion to
 * their demand (largest remainder).
 */
export const ATTRACTION_FIRST_AT = 1 / 3;
export function attractionPlan(people, density = 1) {
  const share = Math.max(0, +people || 0) / CITY_POPULATION;
  const dens = Math.max(0, density == null ? 1 : +density || 0);
  return ATTRACTIONS.map((a, index) => {
    const expected = a.simCount * share * dens;
    const count = expected + 1e-9 < ATTRACTION_FIRST_AT ? 0 : Math.max(1, Math.round(expected + 1e-9));
    return { type: a.id, index, expected, count, footprintHa: a.footprintHa, areaHa: count * a.footprintHa, underground: !!a.underground };
  });
}

/**
 * Land and radius estimate for the terrain fetch.
 * floorM2Total, when given, replaces population x sqftPerPerson (the household scenario:
 * the UI passes households x 6,500 sq ft); population is then only used to count people.
 * Land = (tower land + attraction land) / (1 - parkFraction): parks are a share of all city
 * land, attractions come on top of them.
 */
export function estimateDemand({
  population = 341.8e6, sqftPerPerson = 4500, avgFloors = 60,
  platefM2 = 2322.6, landPerTowerM2 = 9290.3, parkFraction = DEFAULT_PARAMS.parkFraction,
  floorM2Total = 0, attractions = true, attractionDensity = 1,
} = {}) {
  const totalFloorM2 = floorM2Total > 0 ? floorM2Total : population * sqftPerPerson * M2_PER_SQFT;
  const towers = totalFloorM2 / (avgFloors * platefM2);
  const towerLandKm2 = (towers * landPerTowerM2) / 1e6;
  let attractionKm2 = 0;
  if (attractions) for (const a of attractionPlan(population, attractionDensity)) attractionKm2 += a.areaHa / 100;
  const totalLandKm2 = (towerLandKm2 + attractionKm2) / Math.max(0.05, 1 - parkFraction);
  const parkKm2 = totalLandKm2 - towerLandKm2 - attractionKm2;
  const radiusKm = Math.sqrt(totalLandKm2 / Math.PI) * 2.4 + 20;
  return { totalFloorM2, towers, towerLandKm2, parkKm2, attractionKm2, totalLandKm2, radiusKm, people: population };
}

/** The split of the (non-linear) park budget between the five size classes, normalised to 1.
 *  `shares` may be any positive weights by class id; missing or invalid input gives the reference mix. */
export const PARK_SIZE_CLASSES = ['pocket', 'neighborhood', 'district', 'urban', 'metropolitan'];
export function normalizeClassShares(shares) {
  const out = {};
  let tot = 0;
  for (const id of PARK_SIZE_CLASSES) {
    const v = shares && isFinite(+shares[id]) && +shares[id] >= 0 ? +shares[id] : (shares ? 0 : MCLS[id].shareOfGreenArea);
    out[id] = v; tot += v;
  }
  if (!(tot > 0)) return normalizeClassShares(null);
  for (const id of PARK_SIZE_CLASSES) out[id] /= tot;
  return out;
}

/**
 * The skyline setting as numbers, for an average of avgF floors:
 *   cap     no cell's mean height goes above this
 *   top     what the designed peaks reach for
 *   fabMax  where the ordinary fabric levels off
 * gentle:   the tallest cells are about twice the average (60 floors at an average of 30); the
 *           floor area a dramatic skyline stacks downtown is spread outward instead.
 * varied:   up to four times the average (120 at 30).
 * dramatic: supertall cores, up to the 220-floor limit.
 */
export function skylineLimits(skyline, avgF) {
  if (skyline === 'dramatic') return { cap: MAX_FLOORS, top: Math.min(0.96 * MAX_FLOORS, 60 + 2.6 * avgF), fabMax: Math.min(MAX_FLOORS, Math.max(0.72 * MAX_FLOORS, 1.4 * avgF)) };
  const cap = Math.min(MAX_FLOORS, Math.round(skyline === 'varied' ? Math.max(4 * avgF, avgF + 30) : Math.max(2 * avgF, avgF + 10)));
  return { cap, top: skyline === 'varied' ? 0.96 * cap : cap, fabMax: Math.min(cap, Math.max((skyline === 'varied' ? 0.72 : 0.85) * cap, 1.3 * avgF)) };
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
const ATTR_TAILS = {
  'safari': ['Safari', 'Savanna', 'Open Range'],
  'theme-park': ['Wonderland', 'Fairgrounds', 'Pleasure Gardens'],
  'glasshouse': ['Glasshouses', 'Botanic Garden', 'Conservatory'],
  'marine-lagoon': ['Lagoon', 'Sea Gardens', 'Aquarium'],
  'surf-lagoon': ['Surf Bay', 'City Beach', 'Breaks'],
  'rewilded-reserve': ['Wilds', 'Reserve', 'Wildwood'],
  'stadium-grounds': ['Bowl', 'Stadium', 'Festival Grounds'],
  'dark-sky': ['Observatory', 'Dark Sky Park'],
  'canyon-park': ['Canyon', 'Crags', 'Gorge'],
  'underground-ski': ['Deep Snow', 'Snow Halls', 'Underhill'],
  'thermal-baths': ['Baths', 'Hot Springs', 'Thermae'],
  'quarry-amphitheater': ['Quarry Stage', 'Amphitheater', 'Rock Bowl'],
  'sculpture-park': ['Sculpture Park', 'Art Fields'],
  'greenway-loop': ['Loop', 'Greenway', 'Ring'],
};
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
  const SKY = skylineLimits(P.skyline, avgF);
  const bridgeMax = Math.max(0, P.bridgeCells | 0);

  // Expected city radius sets the scale of the organic noise and of the long-range water pull,
  // so a 5M-person town and a 340M-person megacity both get a handful of lobes and fingers.
  const linShare = Math.min(0.5, Math.max(0, +P.linearParkShare || 0));
  // floor area per person: the household scenario passes the totals, otherwise sq ft per person
  const m2PerPerson = P.floorM2Total > 0 && P.population > 0 ? P.floorM2Total / P.population : P.sqftPerPerson * M2_PER_SQFT;
  // attraction plan for this cluster, shared between the pins by demand (largest remainder)
  let demandAll = 0;
  for (let s = 0; s < S; s++) demandAll += Math.max(0, +sources[s].demandM2 || 0);
  const clusterPlan = P.attractions === false || demandAll <= 0 ? [] : attractionPlan(demandAll / m2PerPerson, P.attractionDensity).filter((a) => a.count > 0);
  const classShare = normalizeClassShares(P.parkClassShares);
  clusterPlan.sort((a, b) => b.footprintHa - a.footprintHa || a.index - b.index);
  const srcPlan = [];
  const attrPlanM2 = new Float64Array(S);
  for (let s = 0; s < S; s++) srcPlan.push([]);
  for (const a of clusterPlan) {
    const q = [];
    let given = 0;
    for (let s = 0; s < S; s++) {
      const e = (a.count * Math.max(0, +sources[s].demandM2 || 0)) / demandAll;
      q.push({ s, n: Math.floor(e + 1e-9), r: e - Math.floor(e + 1e-9) });
      given += q[s].n;
    }
    const byRem = q.slice().sort((u, v) => v.r - u.r || u.s - v.s);
    for (let k = 0; given < a.count; k++, given++) byRem[k % S].n++;
    for (const o of q) if (o.n > 0) { srcPlan[o.s].push({ ti: a.index, count: o.n }); attrPlanM2[o.s] += o.n * a.footprintHa * 1e4; }
  }
  let needLand = 0;
  for (let s = 0; s < S; s++) needLand += ((Math.max(0, +sources[s].demandM2 || 0) / (avgF * plate)) * ltow + attrPlanM2[s]) / (1 - pf);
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
  // land (in tower lots) a source must claim: (tower lots + attraction land) / (1 - parkFraction)
  const attrLT = new Float64Array(S);
  const needLT = (s) => ((demand[s] * slack[s]) / (avgF * plate) + attrLT[s]) / (1 - pf);
  let totalTargetLT = 0;
  for (let s = 0; s < S; s++) {
    demand[s] = Math.max(0, +sources[s].demandM2 || 0);
    attrLT[s] = attrPlanM2[s] / ltow;
    totalTargetLT += needLT(s);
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
    return landTowers[s] >= needLT(s);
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
        let lt = 0; for (let q = 0; q < S; q++) lt += Math.min(landTowers[q], needLT(q));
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
  const parkClass = new Uint8Array(N);   // 0 none, 2 neighborhood .. 7 promenade (kind 2/3 cells)
  const greenFrac = new Uint8Array(N);   // 0..255: share of an urban cell given to pocket/neighborhood parks
  const attrId = new Int16Array(N).fill(-1);
  const parkId = new Int32Array(N).fill(-1);
  const reqG = new Float32Array(N);      // m2 of sub-cell green asked of a cell (before quantizing)
  const reqN = new Float32Array(N);      // ... of which neighborhood parks
  const wHome = new Float32Array(N);     // height proxy (floors) used while laying out parks
  const stamp = new Int32Array(N);
  let stampId = 0;
  let parks = [], attractions = [];
  let subC = [], subA = [];              // sub-cell parks: cell, area m2
  const subCount = [0, 0, 0];            // [_, pocket, neighborhood] counts of sub-cell parks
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
    // Priority-flood (Barnes et al.): cells are visited from the outlets (shore, window edge)
    // upward in order of spill level, so every cell drains somewhere and streams stay
    // continuous through pits. A little smooth noise on the elevation makes flow on flat
    // plains gather into wandering streams instead of parallel straight lines.
    const amp = 0.015 * csMean;
    const ep = new Float32Array(BN);
    const state = new Uint8Array(BN);     // 0 unseen land, 1 queued/visited, 2 not land
    for (let ly = 0; ly < bh; ly++) for (let lx = 0; lx < bw; lx++) {
      const li = ly * bw + lx, c = (ly + y0) * w + lx + x0;
      if (water[c] || nodata[c] || elev[c] !== elev[c]) { state[li] = 2; continue; }
      ep[li] = elev[c] + amp * (fbm((lx + x0) * 0.17, (ly + y0) * 0.17, seed + 4001, 2) - 0.5) + 0.2 * hash2(lx + x0, ly + y0, seed + 4002);
    }
    hSize = 0;
    for (let ly = 0; ly < bh; ly++) for (let lx = 0; lx < bw; lx++) {
      const li = ly * bw + lx;
      if (state[li]) continue;
      let outlet = lx === 0 || ly === 0 || lx === bw - 1 || ly === bh - 1;
      for (let k = 0; k < 8 && !outlet; k++) if (state[(ly + DY[k]) * bw + lx + DX[k]] === 2) outlet = true;
      if (outlet) { state[li] = 1; hPush(li, ep[li]); }
    }
    const rcv = new Int32Array(BN).fill(-1);
    const popAt = new Int32Array(BN);
    const ord = new Int32Array(BN);
    let nOrd = 0;
    while (hSize > 0) {
      const li = hPop();
      const lvl = popCost;
      popAt[li] = nOrd; ord[nOrd++] = li;
      const lx = li % bw, ly = (li - lx) / bw;
      for (let k = 0; k < 8; k++) {
        const nx = lx + DX[k], ny = ly + DY[k];
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const ni = ny * bw + nx;
        if (state[ni]) continue;
        state[ni] = 1; rcv[ni] = li;
        hPush(ni, ep[ni] > lvl ? ep[ni] : lvl + 1e-4);
      }
    }
    // where the ground really falls, prefer the steepest-descent neighbour (if it drains earlier)
    for (let j = 0; j < nOrd; j++) {
      const li = ord[j];
      if (rcv[li] < 0) continue;
      const lx = li % bw, ly = (li - lx) / bw;
      let best = -1, bdrop = 0;
      for (let k = 0; k < 8; k++) {
        const nx = lx + DX[k], ny = ly + DY[k];
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        const ni = ny * bw + nx;
        if (state[ni] !== 1 || popAt[ni] >= j) continue;
        const drop = (ep[li] - ep[ni]) / DM[k];
        if (drop > bdrop) { bdrop = drop; best = ni; }
      }
      if (best >= 0) rcv[li] = best;
    }
    const acc = new Float32Array(BN).fill(1);
    for (let j = nOrd - 1; j >= 0; j--) { const li = ord[j]; if (rcv[li] >= 0) acc[rcv[li]] += acc[li]; }
    return { acc, x0, y0, bw, bh };
  }

  function collectSource(s, out) {
    let n = 0;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (owner[c] === s) out[n++] = c; }
    return n;
  }

  let cellsBuf = new Int32Array(Math.max(16, nClaimed));
  const hist = new Float64Array(1024);

  // ---------------------------------------------------------------- land-use layout (v2)
  // Per source, in this order: attractions, linear parks (waterfront promenades and stream
  // greenways), then Madrid's five size classes from the largest down. Metropolitan, urban and
  // district parks are whole cells grown organically from blue-noise sites; neighborhood and
  // pocket parks are smaller than a cell on most grids and become greenFrac.
  //
  // Budget: parkFraction x claimed land of the source. linearParkShare of it goes to linear
  // parks; the rest is split by MADRID.classes[].shareOfGreenArea. A class whose budget is too
  // small for one park of its minimum size (a town too small for a Casa de Campo) hands the
  // budget down to the next class, so the total always comes out at parkFraction.
  // Counts are budget / MADRID typicalHa, so parks per km2 follow the data whenever
  // parkFraction is near Madrid's own 13.9%.

  // Reach kernels for green access (see greenAccess() for the method). R in cells.
  //  kf: share of a cell at offset (dx,dy) within R of a whole park cell.
  //  kernelFor(b): chance that a random point of a cell at offset (dx,dy) is within R of the
  //  edge of a disc-shaped park of radius (10 b + 5) m centred uniformly in the source cell.
  function makeAccess(R) {
    const K = Math.ceil(R), KW = 2 * K + 1;
    const kf = new Float32Array(KW * KW);
    for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) {
      if (dx === 0 && dy === 0) continue;
      let hit = 0;
      for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
        const px = dx + (a + 0.5) / 12, py = dy + (b + 0.5) / 12;
        const ex = px < 0 ? -px : px > 1 ? px - 1 : 0, ey = py < 0 ? -py : py > 1 ? py - 1 : 0;
        if (ex * ex + ey * ey <= R * R) hit++;
      }
      kf[(dy + K) * KW + dx + K] = hit / 144;
    }
    const NS = 6, kernels = new Map();
    const kernelFor = (b) => {
      let k = kernels.get(b);
      if (k) return k;
      const Rc = (b * 10 + 5) / csMean + R;
      const Kc = Math.ceil(Rc), W2 = 2 * Kc + 1;
      const data = new Float32Array(W2 * W2);
      for (let dy = -Kc; dy <= Kc; dy++) for (let dx = -Kc; dx <= Kc; dx++) {
        let hit = 0;
        for (let a = 0; a < NS; a++) for (let b2 = 0; b2 < NS; b2++) {
          const sx = (a + 0.5) / NS, sy = (b2 + 0.5) / NS;
          for (let c2 = 0; c2 < NS; c2++) for (let d = 0; d < NS; d++) {
            const ex = dx + (c2 + 0.5) / NS - sx, ey = dy + (d + 0.5) / NS - sy;
            if (ex * ex + ey * ey <= Rc * Rc) hit++;
          }
        }
        data[(dy + Kc) * W2 + dx + Kc] = hit / (NS * NS * NS * NS);
      }
      k = { Kc, W2, data };
      kernels.set(b, k);
      return k;
    };
    return { R, K, KW, kf, kernelFor };
  }
  const ACCESS_DETOUR = 1.3;
  const accWalk = makeAccess(200 / ACCESS_DETOUR / csMean);

  // small heap for region growth
  let rhCap = 4096, rhN = 0;
  let rhC = new Int32Array(rhCap), rhK = new Float64Array(rhCap);
  function rPush(c, k) {
    if (rhN === rhCap) {
      rhCap *= 2;
      const a = new Int32Array(rhCap); a.set(rhC); rhC = a;
      const b = new Float64Array(rhCap); b.set(rhK); rhK = b;
    }
    let i = rhN++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (rhK[p] <= k) break;
      rhC[i] = rhC[p]; rhK[i] = rhK[p]; i = p;
    }
    rhC[i] = c; rhK[i] = k;
  }
  function rPop() {
    const top = rhC[0];
    const lc = rhC[--rhN], lk = rhK[rhN];
    let i = 0;
    const half = rhN >> 1;
    while (i < half) {
      let a = 2 * i + 1;
      const b = a + 1;
      if (b < rhN && rhK[b] < rhK[a]) a = b;
      if (rhK[a] >= lk) break;
      rhC[i] = rhC[a]; rhK[i] = rhK[a]; i = a;
    }
    rhC[i] = lc; rhK[i] = lk;
    return top;
  }
  let reg = new Int32Array(4096), regN = 0;
  /** Grow a 4-connected region from `seedC` in order of prio(cell) until its area is the
   *  closest it can get to targetM2. Cells land in reg[0..regN); nothing is committed. */
  function growRegion(seedC, targetM2, prio, elig) {
    stampId++; rhN = 0; regN = 0;
    let area = 0;
    stamp[seedC] = stampId;
    rPush(seedC, -1);
    while (rhN > 0) {
      const c = rPop();
      const x = c % w, y = (c - x) / w;
      const a = rowArea[y];
      if (regN > 0 && area + 0.5 * a > targetM2) break;
      if (regN === reg.length) { const t = new Int32Array(reg.length * 2); t.set(reg); reg = t; }
      reg[regN++] = c; area += a;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (stamp[n] === stampId) continue;
        stamp[n] = stampId;
        if (elig(n)) rPush(n, prio(n, nx, ny));
      }
    }
    return area;
  }

  const accAt = (sf, x, y) => {
    if (!sf) return 0;
    const lx = x - sf.x0, ly = y - sf.y0;
    return lx >= 0 && ly >= 0 && lx < sf.bw && ly < sf.bh ? sf.acc[ly * sf.bw + lx] : 0;
  };
  // topographic position: metres above the mean of a ring about 500 m away (hilltops > 0)
  const tpiR = Math.max(2, Math.round(500 / csMean));
  const tpiD = Math.max(1, Math.round(tpiR * 0.7071));
  function tpi(x, y) {
    let sum = 0, k = 0;
    for (let q = 0; q < 8; q++) {
      const nx = x + (q < 4 ? DX[q] * tpiR : DX[q] * tpiD), ny = y + (q < 4 ? DY[q] * tpiR : DY[q] * tpiD);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const e = elev[ny * w + nx];
      if (e === e) { sum += Math.max(0, e); k++; }
    }
    return k ? elev[y * w + x] - sum / k : 0;
  }

  /** Blue-noise sites: a rotated hexagonal lattice whose pitch is calibrated so that close to
   *  `want` lattice points fall on eligible cells of the source; each point then moves to the
   *  best-scoring eligible cell within `jit` pitches (terrain decides where exactly the park
   *  sits; the lattice keeps parks evenly spread). Returns cells in siteBuf[0..n). */
  let siteBuf = new Int32Array(1024);
  let lastPitch = 1;
  function latticeSites(s, n, bb, want, key, elig, score, jit) {
    if (want < 1 || n < 1) return 0;
    const phi = hash2(s, key, seed + 3001) * Math.PI / 3;
    const cph = Math.cos(phi), sph = Math.sin(phi);
    const cxb = 0.5 * (bb.x0 + bb.x1 + 1), cyb = 0.5 * (bb.y0 + bb.y1 + 1);
    const half = 0.5 * Math.hypot(bb.x1 - bb.x0 + 1, bb.y1 - bb.y0 + 1) + 1;
    const ou = hash2(s, key, seed + 3002), ov = hash2(s, key, seed + 3003);
    const walk = (a, cb) => {
      const rh = a * 0.8660254;
      const rows = Math.ceil((2 * half) / rh) + 1, cols = Math.ceil((2 * half) / a) + 1;
      for (let r = 0; r < rows; r++) {
        const v = -half + (r + ov) * rh;
        const u0 = -half + (ou + (r & 1) * 0.5) * a;
        for (let q = 0; q < cols; q++) {
          const u = u0 + q * a;
          const x = Math.floor(cxb + cph * u - sph * v), y = Math.floor(cyb + sph * u + cph * v);
          if (x < bb.x0 || y < bb.y0 || x > bb.x1 || y > bb.y1) continue;
          const c = y * w + x;
          if (owner[c] === s) cb(c, x, y);
        }
      }
    };
    let a = Math.max(0.75, Math.sqrt(n / (want * 0.8660254)));
    let bestA = a, bestErr = Infinity;
    for (let it = 0; it < 9; it++) {
      let m = 0;
      walk(a, (c) => { if (elig(c)) m++; });
      const err = Math.abs(m - want);
      if (err < bestErr) { bestErr = err; bestA = a; }
      if (err <= Math.max(0, Math.floor(0.004 * want))) break;
      a = Math.max(0.75, a * (m > 0 ? Math.pow(m / want, 0.5) : 0.6));
    }
    a = bestA;
    lastPitch = a;
    if (!(jit > 0)) {
      // no terrain search: just the lattice, shaken by up to -jit pitches so that a pitch close
      // to the cell size does not alias into a checkerboard
      let m0 = 0;
      const pj = -jit * a;
      walk(a, (cl, xl, yl) => {
        let c0 = cl;
        if (pj > 0) {
          const x = xl + Math.round((hash2(cl, 1, seed + 3006) * 2 - 1) * pj), y = yl + Math.round((hash2(cl, 2, seed + 3007) * 2 - 1) * pj);
          if (x >= 0 && y >= 0 && x < w && y < h && owner[y * w + x] === s) c0 = y * w + x;
        }
        if (!elig(c0)) return;
        if (m0 === siteBuf.length) { const t = new Int32Array(m0 * 2); t.set(siteBuf); siteBuf = t; }
        siteBuf[m0++] = c0;
      });
      return m0;
    }
    const J = Math.max(0.75, jit * a), Ji = Math.ceil(J);
    const tries = Math.min(40, (2 * Ji + 1) * (2 * Ji + 1));
    const exhaustive = (2 * Ji + 1) * (2 * Ji + 1) <= 40;
    let m = 0;
    stampId++;
    walk(a, (c0, x0, y0) => {
      if (!elig(c0)) return;
      let best = -1, bs = -Infinity;
      for (let t = 0; t < tries; t++) {
        let dx, dy;
        if (exhaustive) { dx = (t % (2 * Ji + 1)) - Ji; dy = ((t / (2 * Ji + 1)) | 0) - Ji; }
        else if (t === 0) { dx = 0; dy = 0; }
        else {
          dx = Math.round((hash2(c0, t, seed + 3004) * 2 - 1) * J);
          dy = Math.round((hash2(c0, t, seed + 3005) * 2 - 1) * J);
        }
        if (dx * dx + dy * dy > J * J + 0.5) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const c = y * w + x;
        if (owner[c] !== s || stamp[c] === stampId || !elig(c)) continue;
        const sc = score(c, x, y);
        if (sc > bs) { bs = sc; best = c; }
      }
      if (best < 0) return;
      stamp[best] = stampId;
      if (m === siteBuf.length) { const t = new Int32Array(m * 2); t.set(siteBuf); siteBuf = t; }
      siteBuf[m++] = best;
    });
    return m;
  }

  // hashed standard normal (sum of four uniforms, variance-corrected)
  const hnorm = (i, key) => (hash2(i, key, seed + 3101) + hash2(i, key, seed + 3102) + hash2(i, key, seed + 3103) + hash2(i, key, seed + 3104) - 2) * 1.7320508;
  /** Scale sizes (m2) to sum to total, clamped to [lo, hi]. */
  function fitSizes(sz, m, total, lo, hi) {
    for (let it = 0; it < 40; it++) {
      let sum = 0;
      for (let i = 0; i < m; i++) sum += sz[i];
      if (sum <= 0 || Math.abs(sum - total) < 1e-4 * total) break;
      const f = total / sum;
      for (let i = 0; i < m; i++) { const v = sz[i] * f; sz[i] = v < lo ? lo : v > hi ? hi : v; }
    }
  }
  function binSizes(sz, m, bins, key) {
    let tot = 0;
    for (const b of bins) tot += b[2];
    for (let i = 0; i < m; i++) {
      let r = hash2(i, key, seed + 3201) * tot, b = bins[bins.length - 1];
      for (const q of bins) { if (r < q[2]) { b = q; break; } r -= q[2]; }
      sz[i] = b[0] * Math.pow(b[1] / b[0], hash2(i, key, seed + 3202)) * 1e4; // log-uniform inside the bin
    }
  }
  let sizeBuf = new Float64Array(1024);

  function resetFor(s, cells, n) {
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      kind[c] = 1; parkClass[c] = 0; greenFrac[c] = 0; attrId[c] = -1; parkId[c] = -1;
      reqG[c] = 0; reqN[c] = 0; floors[c] = 0;
      rankOf[c] = n > 1 ? i / (n - 1) : 0;
    }
  }
  // whole-cell park at c: the share of each nearby urban cell within reach of it (max over parks)
  function splatFull(c) {
    const { K, KW, kf } = accWalk;
    const x = c % w, y = (c - x) / w;
    for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) {
      const f = kf[(dy + K) * KW + dx + K];
      if (f <= 0) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const nn = ny * w + nx;
      if (f > raw[nn]) raw[nn] = f;
    }
  }

  function layoutFor(s, cells, n, sf) {
    // scratch for the layout: raw = share of a cell within reach of a whole-cell park,
    // lrRaw = chance a home in the cell is NOT within reach of a sub-cell park
    let area = 0;
    const bb = { x0: w, y0: h, x1: -1, y1: -1 };
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      raw[c] = 0; lrRaw[c] = 1;
      const x = c % w, y = (c - x) / w;
      area += rowArea[y];
      if (x < bb.x0) bb.x0 = x; if (x > bb.x1) bb.x1 = x; if (y < bb.y0) bb.y0 = y; if (y > bb.y1) bb.y1 = y;
    }
    if (n < 4) return;
    const meanA = area / n;
    const dw = grid.distWater;
    const coreR = Math.min(0.004, 30 / n);          // the first cells stay urban for the core peak

    placeAttractions(s, cells, n, meanA);

    const budget = pf * area;
    if (budget <= 0) return;

    // ---- 1. linear parks
    const linBudget = linShare * budget;
    let usedLin = 0;
    // waterfront promenade: stretches picked by smooth noise, so some shore stays harbor district
    {
      const cap = 0.4 * linBudget;
      const pv = [];
      let promoArea = 0;
      for (let i = 0; i < n; i++) {
        const c = cells[i];
        if (kind[c] !== 1 || dw[c] > 1.5 * cellSizeM[(c / w) | 0]) continue;
        const x = c % w, y = (c - x) / w;
        pv.push(Math.floor(fbm(x * 0.045, y * 0.045, seed + 505, 2) * 1e6) * 1e8 + c);
        promoArea += rowArea[y];
      }
      pv.sort((a, b) => a - b);
      const nKeep = promoArea > cap ? Math.floor(pv.length * (cap / promoArea)) : pv.length;
      for (let j = 0; j < nKeep; j++) {
        const c = Math.round(pv[j] % 1e8);
        kind[c] = 3; parkClass[c] = 7; usedLin += rowArea[(c / w) | 0];
      }
    }
    // stream greenways: the cells with the largest catchments first, so the lower reaches of
    // every valley become a continuous green finger and the budget decides how far upstream
    // they run (Madrid Rio is the model: about 120 m wide).
    if (sf) {
      const tMin = Math.max(6, 1.5e6 / meanA);      // catchment of at least 1.5 km2
      const widen = Math.max(0, Math.round(110 / csMean) - 1);
      const gwBudget = (linBudget - usedLin) / (1 + 1.6 * widen);
      hist.fill(0);
      const binOf = (a) => Math.min(1023, (Math.log2(a / tMin) * 64) | 0);
      for (let i = 0; i < n; i++) {
        const c = cells[i];
        if (kind[c] !== 1 || rankOf[c] < coreR) continue;
        const x = c % w, y = (c - x) / w;
        const a = accAt(sf, x, y);
        if (a >= tMin) hist[binOf(a)] += rowArea[y];
      }
      let accA = 0, bin = 1023;
      for (; bin >= 0; bin--) { accA += hist[bin]; if (accA > gwBudget) break; }
      bin++; // whole bins only, never over budget
      if (bin <= 1023) {
        for (let i = 0; i < n; i++) {
          const c = cells[i];
          if (kind[c] !== 1 || rankOf[c] < coreR) continue;
          const x = c % w, y = (c - x) / w;
          const a = accAt(sf, x, y);
          if (a >= tMin && binOf(a) >= bin) { kind[c] = 2; parkClass[c] = 6; usedLin += rowArea[y]; }
        }
        for (let pass = 0; pass < widen; pass++) {
          const add = [];
          for (let i = 0; i < n; i++) {
            const c = cells[i];
            if (kind[c] !== 1 || rankOf[c] < coreR) continue;
            const x = c % w, y = (c - x) / w;
            for (let k = 0; k < 4; k++) {
              const nx = x + DX[k], ny = y + DY[k];
              if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
              if (parkClass[ny * w + nx] === 6 && hash2(x, y, seed + 515) < 0.8) { add.push(c); break; }
            }
          }
          for (const c of add) {
            if (usedLin >= linBudget) break;
            kind[c] = 2; parkClass[c] = 6; usedLin += rowArea[(c / w) | 0];
          }
        }
      }
    }

    // ---- 2. whole-cell classes, largest first
    const rem = budget - usedLin;
    const tMinV = Math.max(6, 1.5e6 / meanA);
    const terrainScore = (c, x, y, edgeW) => {
      const a = accAt(sf, x, y);
      const valley = a > tMinV ? clamp01(Math.log2(a / tMinV) / 5 + 0.35) : 0;
      const hill = clamp01(tpi(x, y) / 30);
      const wat = Math.exp(-dw[c] / 1200);
      const steep = clamp01(slope[c] / (0.8 * P.maxSlope));
      return Math.max(0.9 * valley, hill, 0.7 * wat, nearGreenway(c, x) ? 1.15 : 0) + 0.45 * steep + 0.3 * hash2(x, y, seed + 3301)
        + edgeW * smoothstep(0.3, 0.9, rankOf[c]);
    };
    // beside a stream greenway: parks seeded here stretch along it, which is what turns a
    // thin stream line into a green finger with parks strung on it
    const nearGreenway = (c, x) => {
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k], nn = c + DX[k] + DY[k] * w;
        if (nx < 0 || nx >= w || nn < 0 || nn >= N) continue;
        if (parkClass[nn] === 6) return true;
      }
      return false;
    };
    let carry = 0;
    const BIG = [
      { cls: 5, id: 'metropolitan', sigma: 0.38, minRank: 0.04, edgeW: 0.5, noise: 1.5, hiHa: 1.5 * MCLS.metropolitan.typicalHa },
      { cls: 4, id: 'urban', sigma: 0.3, minRank: coreR, edgeW: 0, noise: 1.3, hiHa: MCLS.urban.maxHa },
      { cls: 3, id: 'district', sigma: 0.55, minRank: coreR, edgeW: 0, noise: 1.1, hiHa: MCLS.district.maxHa },
    ];
    for (const B of BIG) {
      const M = MCLS[B.id];
      const bud = rem * classShare[B.id] + carry;
      const loM2 = Math.max(M.minHa * 1e4, 0.5 * meanA), hiM2 = Math.max(B.hiHa * 1e4, meanA);
      if (bud < Math.max(M.minHa * 1e4, 0.75 * meanA)) { carry = bud; continue; }
      const want = Math.max(1, Math.round(bud / (M.typicalHa * 1e4)));
      const eligSite = (c) => {
        if (kind[c] !== 1 || rankOf[c] < B.minRank || wHome[c] > 2 * avgF) return false; // not on a skyline peak
        const x = c % w;
        // keep a cell of clear ground to any other park so parks stay separate objects
        for (let k = 0; k < 8; k++) {
          const nx = x + DX[k], nn = c + DX[k] + DY[k] * w;
          if (nx < 0 || nx >= w || nn < 0 || nn >= N) continue;
          if (parkId[nn] >= 0) return false;
        }
        return true;
      };
      const m = latticeSites(s, n, bb, want, 10 + B.cls, eligSite, (c, x, y) => terrainScore(c, x, y, B.edgeW), 0.2);
      if (m === 0) { carry = bud; continue; }
      if (sizeBuf.length < m) sizeBuf = new Float64Array(m * 2);
      for (let i = 0; i < m; i++) sizeBuf[i] = Math.exp(B.sigma * hnorm(i, s * 16 + B.cls));
      fitSizes(sizeBuf, m, bud, loM2, hiM2);
      let used = 0, err = 0;
      for (let i = 0; i < m; i++) {
        const seedC = siteBuf[i];
        if (kind[seedC] !== 1) continue;
        const pid = parks.length;
        const target = Math.min(hiM2, Math.max(0.5 * meanA, sizeBuf[i] + err));
        const sx = seedC % w, sy = (seedC - sx) / w;
        const req = Math.sqrt(target / meanA / Math.PI);
        const ang = hash2(pid, 5, seed + 3401) * Math.PI;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const asp = 1 + 1.6 * hash2(pid, 6, seed + 3402);
        const nf = 1 / Math.max(1.6, 1.1 * req);
        const nz = B.noise;
        const prio = (c, x, y) => {
          const dx = x - sx, dy = y - sy;
          const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          let d = Math.sqrt((u * u) / asp + v * v * asp) * (1 - 0.5 * nz + nz * fbm(x * nf + 9.1, y * nf - 4.7, seed + 3403 + pid, 3));
          // parks run along valley floors and up steep ground that is poor for towers
          if (nearGreenway(c, x)) d *= 0.6;
          d *= 1 - 0.45 * clamp01((1.5 * slope[c]) / P.maxSlope);
          return d;
        };
        const elig = (c) => {
          if (kind[c] !== 1 || owner[c] !== s || rankOf[c] < coreR) return false;
          const x = c % w;
          for (let k = 0; k < 4; k++) {
            const nx = x + DX[k], nn = c + DX[k] + DY[k] * w;
            if (nx < 0 || nx >= w || nn < 0 || nn >= N) continue;
            const q = parkId[nn];
            if (q >= 0 && q !== pid) return false;
          }
          return true;
        };
        const got = growRegion(seedC, target, prio, elig);
        let gx = 0, gy = 0;
        for (let j = 0; j < regN; j++) {
          const c = reg[j];
          kind[c] = 2; parkClass[c] = B.cls; parkId[c] = pid;
          gx += (c % w) + 0.5; gy += ((c / w) | 0) + 0.5;
        }
        // label point: the footprint cell nearest the centroid
        gx /= regN; gy /= regN;
        let lb = seedC, ld = Infinity;
        for (let j = 0; j < regN; j++) {
          const c = reg[j];
          const d2 = ((c % w) + 0.5 - gx) ** 2 + (((c / w) | 0) + 0.5 - gy) ** 2;
          if (d2 < ld) { ld = d2; lb = c; }
        }
        parks.push({ idx: pid, cls: B.cls, classId: B.id, name: '', gx: (lb % w) + 0.5, gy: ((lb / w) | 0) + 0.5, areaHa: got / 1e4, cells: regN, source: s });
        used += got;
        err = target - got;
      }
      carry = bud - used;
    }

    // ---- 3. neighborhood parks and pocket gardens (mostly smaller than a cell)
    // Sites start on a blue-noise lattice and move, within a third of the pitch, to the cell
    // where they bring the most homes within reach of green that have none yet (the same
    // kernels as the greenAccess estimate, homes from the height proxy). Larger pocket
    // gardens go to the sites that serve the most homes; the planted plazas under 0.1 ha,
    // which Madrid's access indicator does not count, go to the rest.
    for (let i = 0; i < n; i++) { const c = cells[i]; if (kind[c] === 2 || kind[c] === 3) splatFull(c); }
    const SUBCAP = 0.85;
    const eligSub = (c) => kind[c] === 1;
    const gainAt = (c, x, y, ker) => {
      const { Kc, W2, data } = ker;
      let g = 0;
      for (let dy = -Kc; dy <= Kc; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -Kc; dx <= Kc; dx++) {
          const f = data[(dy + Kc) * W2 + dx + Kc];
          const nx = x + dx;
          if (f <= 0 || nx < 0 || nx >= w) continue;
          const nn = ny * w + nx;
          if (kind[nn] === 1) g += f * (1 - raw[nn]) * lrRaw[nn] * wHome[nn];
        }
      }
      return g;
    };
    let bestGain = 0;
    const bestCell = (c0, J, ker, room) => {
      const x0 = c0 % w, y0 = (c0 - x0) / w;
      const Ji = Math.ceil(J);
      let best = -1, bg = -1;
      for (let dy = -Ji; dy <= Ji; dy++) for (let dx = -Ji; dx <= Ji; dx++) {
        if (dx * dx + dy * dy > J * J + 0.5) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const c = y * w + x;
        if (owner[c] !== s || kind[c] !== 1 || reqG[c] + room > SUBCAP * rowArea[y]) continue;
        const g = gainAt(c, x, y, ker) * (0.97 + 0.06 * hash2(x, y, seed + 3501));
        if (g > bg) { bg = g; best = c; }
      }
      bestGain = bg;
      return best;
    };
    const cover = (c, ker) => {
      const { Kc, W2, data } = ker;
      const x = c % w, y = (c - x) / w;
      for (let dy = -Kc; dy <= Kc; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -Kc; dx <= Kc; dx++) {
          const f = data[(dy + Kc) * W2 + dx + Kc];
          const nx = x + dx;
          if (f <= 0 || nx < 0 || nx >= w) continue;
          lrRaw[ny * w + nx] *= 1 - f;
        }
      }
    };
    const kerOf = (m2) => accWalk.kernelFor(Math.floor(Math.sqrt(m2 / Math.PI) / 10));
    for (const Sb of [{ cls: 2, id: 'neighborhood', bins: NBH_BINS }, { cls: 1, id: 'pocket', bins: POCKET_BINS }]) {
      const M = MCLS[Sb.id];
      const bud = rem * classShare[Sb.id] + carry;
      const want = Math.round(bud / (M.typicalHa * 1e4));
      if (want < 1) { carry = bud; continue; }
      const m = latticeSites(s, n, bb, want, 10 + Sb.cls, eligSub, null, -0.45);
      if (m === 0) { carry = bud; continue; }
      const J = Math.min(3, Math.max(1, 0.33 * lastPitch));
      if (sizeBuf.length < m) sizeBuf = new Float64Array(m * 2);
      binSizes(sizeBuf, m, Sb.bins, s * 16 + Sb.cls);
      fitSizes(sizeBuf, m, bud, Sb.bins[0][0] * 1e4, M.maxHa * 1e4);
      const sizes = sizeBuf.subarray(0, m);
      let ord = null;
      if (Sb.cls === 1) {
        // rank the sites by how many unserved homes a typical counted garden would reach
        const g0 = new Float64Array(m);
        const ker = kerOf(2500);
        for (let i = 0; i < m; i++) { bestCell(siteBuf[i], J, ker, 0); g0[i] = bestGain; }
        ord = Array.from({ length: m }, (_, i) => i).sort((a, b) => g0[b] - g0[a] || a - b);
        sizes.sort().reverse();
      }
      const sitesCopy = siteBuf.slice(0, m);
      let used = 0, werr = 0;
      for (let k = 0; k < m; k++) {
        const i = ord ? ord[k] : k;
        const size = sizes[k];
        let c0 = sitesCopy[i];
        const counted = size >= 1000;
        const ker = counted ? kerOf(size) : null;
        if (Sb.cls === 2 && size >= meanA) {
          // fine grids: a neighborhood park is one or more whole cells
          const pid = parks.length;
          const elig = (c) => {
            if (kind[c] !== 1 || owner[c] !== s || reqG[c] !== 0) return false;
            const x = c % w;
            for (let q = 0; q < 4; q++) {
              const nx = x + DX[q], nn = c + DX[q] + DY[q] * w;
              if (nx < 0 || nx >= w || nn < 0 || nn >= N) continue;
              if (parkId[nn] >= 0 && parkId[nn] !== pid) return false;
            }
            return true;
          };
          const cb = bestCell(c0, J, ker, 0);
          if (cb >= 0) c0 = cb;
          if (!elig(c0)) continue;
          const sx = c0 % w, sy = (c0 - sx) / w;
          const prio = (c, x, y) => Math.hypot(x - sx, y - sy) * (0.6 + 0.8 * hash2(x, y, seed + 3502));
          const target = Math.max(meanA, size + werr);
          const got = growRegion(c0, target, prio, elig);
          werr = target - got;
          for (let j = 0; j < regN; j++) { const c = reg[j]; kind[c] = 2; parkClass[c] = 2; parkId[c] = pid; reqG[c] = 0; reqN[c] = 0; }
          for (let j = 0; j < regN; j++) splatFull(reg[j]);
          parks.push({ idx: pid, cls: 2, classId: 'neighborhood', name: '', gx: sx + 0.5, gy: sy + 0.5, areaHa: got / 1e4, cells: regN, source: s });
          used += got;
          continue;
        }
        const a0 = rowArea[(c0 / w) | 0];
        const give = Math.min(size, SUBCAP * a0);
        let cb;
        if (counted) cb = bestCell(c0, J, ker, give);
        else {
          // small plazas: anywhere near the site that has room, preferably a cell with no green yet
          cb = -1;
          let bs = -Infinity;
          const x0 = c0 % w, y0 = (c0 - x0) / w;
          for (let q = 0; q < 5; q++) {
            const x = x0 + (q ? DX[q - 1] : 0), y = y0 + (q ? DY[q - 1] : 0);
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            const c = y * w + x;
            if (owner[c] !== s || kind[c] !== 1 || reqG[c] + give > SUBCAP * rowArea[y]) continue;
            const sc = hash2(x, y, seed + 3503) - (reqG[c] > 0 ? 2 : 0) + (q ? 0 : 0.3);
            if (sc > bs) { bs = sc; cb = c; }
          }
        }
        if (cb < 0) continue;
        reqG[cb] += give;
        if (Sb.cls === 2) reqN[cb] += give;
        used += give;
        subCount[Sb.cls]++;
        subC.push(cb); subA.push(give);
        if (counted) cover(cb, ker);
      }
      carry = bud - used;
    }
    // whatever could not be placed is spread over the sub-cell green that exists
    if (carry > 1 && subC.length) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += reqG[cells[i]];
      if (sum > 0) {
        const f = 1 + carry / sum;
        for (let i = 0; i < n; i++) {
          const c = cells[i];
          if (reqG[c] <= 0 || kind[c] !== 1) continue;
          const cap = SUBCAP * rowArea[(c / w) | 0];
          const v = Math.min(cap, reqG[c] * f);
          reqN[c] *= v / reqG[c]; reqG[c] = v;
        }
      }
    }
    // quantize to greenFrac (0..255) with error diffusion, so the 8-bit field sums to the budget
    let qe = 0;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (reqG[c] <= 0 || kind[c] !== 1) continue;
      const a = rowArea[(c / w) | 0];
      let q = Math.round(((reqG[c] + qe) / a) * 255);
      q = q < 1 ? 1 : q > 224 ? 224 : q;
      greenFrac[c] = q;
      qe += reqG[c] - (q / 255) * a;
    }
  }

  // ---- attractions (src/data/attractions.js): see attractionPlan() for the count rule.
  function placeAttractions(s, cells, n, meanA) {
    const plan = srcPlan[s];
    if (!plan || !plan.length) return;
    const dw = grid.distWater;
    const step = Math.max(1, Math.floor(n / 8000));
    const m = Math.floor(n / step);
    if (m < 8) return;
    const cc = new Int32Array(m), fW = new Float32Array(m), fH = new Float32Array(m), fE = new Float32Array(m),
      fC = new Float32Array(m), fF = new Float32Array(m), fN = new Float32Array(m), tried = new Int32Array(m);
    const es = new Float32Array(m);
    for (let j = 0; j < m; j++) {
      const i = Math.min(n - 1, j * step + Math.floor(hash2(j, s, seed + 2101) * step));
      cc[j] = cells[i]; es[j] = elev[cells[i]];
    }
    es.sort();
    const e50 = es[m >> 1], e90 = es[Math.min(m - 1, Math.floor(m * 0.9))];
    for (let j = 0; j < m; j++) {
      const c = cc[j];
      const x = c % w, y = (c - x) / w;
      const r = rankOf[c];
      fW[j] = Math.exp(-dw[c] / 2000);
      fH[j] = 0.5 * clamp01((elev[c] - e50) / (e90 - e50 + 1)) + 0.5 * clamp01(slope[c] / 0.18);
      fE[j] = smoothstep(0.45, 0.95, r);
      fC[j] = 1 - smoothstep(0.02, 0.4, r);
      fF[j] = clamp01(slope[c] / 0.12);
      fN[j] = fbm(x * 0.05, y * 0.05, seed + 2102, 2);
    }
    const first = attractions.length;
    let inst = 0;
    for (const item of plan) {
      const A = ATTRACTIONS[item.ti], pl = A.placement || {};
      const target = A.footprintHa * 1e4;
      const req = Math.sqrt(target / meanA / Math.PI);           // equivalent radius, cells
      const minSp = ((pl.minSpacingKm || 0) * 1000) / csMean;    // cells
      const ring = A.id === 'greenway-loop';
      const needFlat = (pl.needsFlat || 0) >= 0.6;
      for (let k = 0; k < item.count; k++) {
        inst++;
        const idx = attractions.length;
        let placed = false;
        for (let attempt = 0; attempt < 12 && !placed; attempt++) {
          let best = -1, bs = -Infinity;
          for (let j = 0; j < m; j++) {
            if (tried[j] === inst) continue;
            const c = cc[j];
            if (kind[c] !== 1 || rankOf[c] < 0.006) continue;
            const sc = (pl.nearWater || 0) * fW[j] + (pl.onHills || 0) * fH[j] + (pl.atCityEdge || 0) * fE[j]
              + (pl.nearCore || 0) * fC[j] - (pl.needsFlat || 0) * fF[j] + 0.35 * fN[j] + 0.1 * hash2(j, idx, seed + 2103);
            if (sc <= bs) continue;
            const x = c % w, y = (c - x) / w;
            let ok = true;
            for (let q = first; q < attractions.length && ok; q++) {
              const o = attractions[q];
              const d = Math.hypot(o.gx - 0.5 - x, o.gy - 0.5 - y);
              if (o.type === A.id && d < minSp * 1.03 + 1) ok = false;
              else if (d < (req + o._req) * 1.3 + 3) ok = false;
            }
            if (ok) { bs = sc; best = j; }
          }
          if (best < 0) break;
          tried[best] = inst;
          const c0 = cc[best];
          const sx = c0 % w, sy = (c0 - sx) / w;
          const elig = (c) => kind[c] === 1 && owner[c] === s && rankOf[c] >= 0.004 && !(needFlat && slope[c] > 0.22);
          let seedC = c0, prio;
          if (ring) {
            // a noisy ring about one cell wide; its length is footprint / cell width
            const r0 = Math.max(2.5, (target / meanA) / (2 * Math.PI * 1.15));
            const rAt = (x, y) => {
              const th = Math.atan2(y - sy, x - sx);
              return r0 * (1 + 0.28 * (fbm(Math.cos(th) * 1.4 + 7.3, Math.sin(th) * 1.4 - 2.1, seed + 2201 + idx, 2) - 0.5) * 2);
            };
            prio = (c, x, y) => Math.abs(Math.hypot(x - sx, y - sy) - rAt(x, y));
            seedC = -1;
            let bd = 1.2;
            for (let q = 0; q < 64; q++) {
              const th = (q / 64) * 2 * Math.PI;
              for (let rr = r0 * 0.7; rr <= r0 * 1.3; rr += 0.5) {
                const x = Math.round(sx + Math.cos(th) * rr), y = Math.round(sy + Math.sin(th) * rr);
                if (x < 0 || y < 0 || x >= w || y >= h) continue;
                const c = y * w + x;
                if (!elig(c)) continue;
                const d = prio(c, x, y);
                if (d < bd) { bd = d; seedC = c; }
              }
            }
            if (seedC < 0) continue;
          } else {
            const ang = hash2(idx, 1, seed + 2202) * Math.PI;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            const asp = 1 + 0.9 * hash2(idx, 2, seed + 2203);
            const nf = 1 / Math.max(1.6, 0.8 * req);
            const hug = (pl.nearWater || 0) >= 0.8 ? 1 : 0;
            prio = (c, x, y) => {
              const dx = x - sx, dy = y - sy;
              const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
              let d = Math.sqrt((u * u) / asp + v * v * asp) * (0.55 + 0.9 * fbm(x * nf + 3.3, y * nf + 8.8, seed + 2204 + idx, 2));
              if (hug) d *= 1 + 1.2 * clamp01(dw[c] / (3 * req * csMean + 1));
              return d;
            };
          }
          const got = growRegion(seedC, target, prio, elig);
          // Whole cells only: accept the closest the grid can get. On coarse grids (cells of 20+ ha)
          // a 40 to 80 ha footprint cannot land within 8.5%, and used to be dropped silently.
          if (Math.abs(got - target) > Math.max(0.085 * target, 0.52 * meanA)) continue;
          let gx = 0, gy = 0, gate = reg[0];
          for (let j = 0; j < regN; j++) {
            const c = reg[j];
            gx += (c % w) + 0.5; gy += ((c / w) | 0) + 0.5;
            if (order[c] < order[gate]) gate = c;
          }
          gx /= regN; gy /= regN;
          // marker point: the footprint cell nearest the centroid (the ring's centre is not in it)
          let lb = reg[0], ld = Infinity;
          for (let j = 0; j < regN; j++) {
            const c = reg[j];
            const d2 = ((c % w) + 0.5 - gx) ** 2 + (((c / w) | 0) + 0.5 - gy) ** 2;
            if (d2 < ld) { ld = d2; lb = c; }
          }
          // the marker, not the seed, is what the spacing rule is measured on
          const mx = ring ? sx + 0.5 : (lb % w) + 0.5, my = ring ? sy + 0.5 : ((lb / w) | 0) + 0.5;
          let clash = false;
          for (let q = first; q < attractions.length && !clash; q++) {
            const o = attractions[q];
            if (o.type === A.id && Math.hypot(o.gx - mx, o.gy - my) < minSp) clash = true;
          }
          if (clash) continue;
          for (let j = 0; j < regN; j++) { const c = reg[j]; kind[c] = 5; attrId[c] = idx; }
          attractions.push({
            idx, type: A.id, name: '', gx: mx, gy: my,
            areaHa: got / 1e4, cells: regN, source: s, underground: !!A.underground,
            gateGx: (gate % w) + 0.5, gateGy: ((gate / w) | 0) + 0.5, _req: ring ? Math.max(req, (target / meanA) / (2 * Math.PI * 1.15) * 1.3) : req, _gate: gate,
          });
          placed = true;
        }
      }
    }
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
        if (kind[c] !== 1) continue;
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
  // relative height of the urban fabric at a cell (before normalizing to demand); the peak
  // weight of the nearest supertall centre is left in shapePeak
  const pocketF = csMean / 2200, texF = csMean / 1100;
  let shapePeak = 0;
  function shapeAt(c, x, y, PK, CL) {
    const dw = grid.distWater;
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
    shapePeak = peak;
    return (base + halo + clus) * pocket * tex * jit * shore * (1 + 0.15 * desir[c]);
  }
  // Height proxy (floors, roughly) known before the parks are laid out, so that small parks
  // can be put where the homes are and big parks can stay off the skyline peaks.
  function proxyFor(s, cells, n) {
    const { peaks: PK, clusters: CL } = villages[s];
    const TOP = SKY.top;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      const x = c % w, y = (c - x) / w;
      const v = shapeAt(c, x, y, PK, CL);
      wHome[c] = v; lrRaw[c] = shapePeak; sum += v;
    }
    const k = n > 0 && sum > 0 ? avgF / (sum / n) : 1;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      let f = wHome[c] * k;
      const g = lrRaw[c];
      if (g > 0.002 && f < TOP) f += (TOP - f) * Math.pow(g, 1.25);
      wHome[c] = f;
    }
  }

  function heightsFor(s, cells, n) {
    const { peaks: PK, clusters: CL } = villages[s];
    let urbanN = 0;
    let lrMin = Infinity, lrMax = -Infinity;
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      if (kind[c] !== 1) { floors[c] = 0; towers[c] = 0; hvar[c] = 0; continue; }
      const x = c % w, y = (c - x) / w;
      const v = shapeAt(c, x, y, PK, CL);
      raw[c] = shapePeak;
      const lr = Math.log(v);
      lrRaw[c] = lr;
      if (lr < lrMin) lrMin = lr; if (lr > lrMax) lrMax = lr;
      towers[c] = (rowArea[y] * (1 - greenFrac[c] / 255)) / ltow;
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
    const FAB_MAX = SKY.fabMax;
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
    const TOP = SKY.top;
    const floorAt = (la, pp, c) => {
      let f = knee(Math.exp(la + pp * lrRaw[c]));
      const g = raw[c];
      if (g > 0.002 && f < TOP) f += (TOP - f) * Math.pow(g, 1.25);
      f = Math.round(f);
      return f < MIN_FLOORS ? MIN_FLOORS : f > SKY.cap ? SKY.cap : f;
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
    parks = []; attractions = []; subC = []; subA = []; subCount[1] = subCount[2] = 0;
    for (let s = 0; s < S; s++) {
      const n = collectSource(s, cellsBuf);
      srcCount[s] = n;
      resetFor(s, cellsBuf, n);
      villages[s] = pickCenters(s, cellsBuf, n);
      proxyFor(s, cellsBuf, n);
      layoutFor(s, cellsBuf, n, sf);
      prog('parks', (100 * (s + 1)) / S);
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
    // a boulevard reaches every attraction: from its gate (the footprint cell claimed first)
    // down the growth tree until it joins the avenue/boulevard network
    const forced = new Uint8Array(N);
    for (const at of attractions) {
      let c = at._gate, guard = 0;
      do { forced[c] = 1; c = parent[c]; } while (c >= 0 && flow[c] < t2 && !forced[c] && guard++ < N);
    }
    // streets (rank 3) stop at park edges; boulevards and avenues cross parks as park drives
    const rankAt = (c) => (flow[c] >= t1 || forced[c] ? 1 : flow[c] >= t2 ? 2 : flow[c] >= t3 && kind[c] !== 2 && kind[c] !== 5 ? 3 : 0);
    // main child = child with max flow
    const mainChild = new Int32Array(N).fill(-1);
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i]; const p = parent[c];
      if (p < 0 || (flow[c] < t3 && !forced[c])) continue;
      const mc = mainChild[p];
      if (mc < 0 || flow[c] > flow[mc]) mainChild[p] = c;
    }
    const tmp = [];
    for (let i = 0; i < nSeq; i++) {
      const c = seq[i];
      if (flow[c] < t3 && !forced[c]) continue;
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
    for (let i = 0; i + 1 < p.length; i += 2) if (badPoint(p[i], p[i + 1])) return false;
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
  const conv = m2PerPerson;
  const perSource = [];
  const tot = { landKm2: 0, parkKm2: 0, towers: 0, people: 0, meanFloors: 0, maxFloors: 0, waterfrontKm: 0, builtM2: 0, demandM2: 0, unmetM2: 0, cells: 0,
    attractionKm2: 0, urbanKm2: 0, towerLandKm2: 0 };
  const st = [];
  for (let s = 0; s < S; s++) st.push({ land: 0, park: 0, attr: 0, urban: 0, tland: 0, towers: 0, fl: 0, max: 0, wf: 0, cells: 0, built: 0, edge: false });
  const classArea = new Float64Array(8);  // m2 by parkClass id (1 pocket .. 7 promenade)
  let touchedEdge = false;
  for (let i = 0; i < nSeq; i++) {
    const c = seq[i]; const s = owner[c];
    if (s < 0) continue;
    const x = c % w, y = (c - x) / w;
    const a = rowArea[y];
    const o = st[s];
    o.cells++; o.land += a;
    if (kind[c] === 2 || kind[c] === 3) { o.park += a; classArea[parkClass[c]] += a; }
    else if (kind[c] === 5) o.attr += a;
    else {
      // an urban cell: greenFrac of it is pocket/neighborhood park, the rest is tower land
      const g = (a * greenFrac[c]) / 255;
      if (g > 0) {
        o.park += g;
        const nb = reqG[c] > 0 ? (g * reqN[c]) / reqG[c] : 0;
        classArea[2] += nb; classArea[1] += g - nb;
      }
      o.urban += a; o.tland += a - g;
      o.towers += towers[c]; o.fl += towers[c] * floors[c]; if (floors[c] > o.max) o.max = floors[c]; o.built += towers[c] * floors[c] * plate;
    }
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
      cells: o.cells, landKm2: o.land / 1e6, parkKm2: o.park / 1e6, attractionKm2: o.attr / 1e6,
      urbanKm2: o.urban / 1e6, towerLandKm2: o.tland / 1e6, towers: o.towers,
      people: o.built / conv, meanFloors: o.towers > 0 ? o.fl / o.towers : 0, maxFloors: o.max,
      waterfrontKm: o.wf / 1000,
      gx: srcCell[s] >= 0 ? (srcCell[s] % w) + 0.5 : src.gx, gy: srcCell[s] >= 0 ? Math.floor(srcCell[s] / w) + 0.5 : src.gy,
      touchedEdge: o.edge, blocked: !!exhausted[s],
    };
    perSource.push(ps);
    tot.attractionKm2 += ps.attractionKm2; tot.urbanKm2 += ps.urbanKm2; tot.towerLandKm2 += ps.towerLandKm2;
    tot.landKm2 += ps.landKm2; tot.parkKm2 += ps.parkKm2; tot.towers += ps.towers; tot.people += ps.people;
    tot.waterfrontKm += ps.waterfrontKm; tot.builtM2 += o.built; tot.demandM2 += demand[s]; tot.unmetM2 += unmet[s];
    tot.cells += o.cells; tot.meanFloors += o.fl; if (o.max > tot.maxFloors) tot.maxFloors = o.max;
  }
  tot.meanFloors = tot.towers > 0 ? tot.meanFloors / tot.towers : 0;
  tot.parkShare = tot.landKm2 > 0 ? tot.parkKm2 / tot.landKm2 : 0;

  // ---- parks by class: whole-cell parks are counted as objects, linear parks as connected
  // chains, sub-cell parks as the objects that were placed into greenFrac
  const classCount = new Int32Array(8);
  classCount[1] = subCount[1]; classCount[2] = subCount[2];
  for (const p of parks) classCount[p.cls]++;
  {
    const q = new Int32Array(Math.max(1, nClaimed));
    stampId++;
    for (let i = 0; i < nSeq; i++) {
      const c0 = seq[i];
      const pc = parkClass[c0];
      if ((pc !== 6 && pc !== 7) || stamp[c0] === stampId) continue;
      classCount[pc]++;
      let qh = 0, qt = 0;
      q[qt++] = c0; stamp[c0] = stampId;
      while (qh < qt) {
        const c = q[qh++];
        const x = c % w, y = (c - x) / w;
        for (let k = 0; k < 8; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (parkClass[n] === pc && stamp[n] !== stampId) { stamp[n] = stampId; q[qt++] = n; }
        }
      }
    }
  }
  tot.parksByClass = [];
  for (let k = 1; k <= 7; k++) {
    tot.parksByClass.push({ id: PARK_CLASS_IDS[k], cls: k, count: classCount[k], areaKm2: classArea[k] / 1e6, subCell: k <= 2 });
  }
  // Madrid has about 700 street trees per km2 of its urban area (MADRID.targets.streetTreesPerKm2,
  // a lower bound). Applied here to the land of urban cells (parks and attractions excluded).
  tot.streetTreesEst = Math.round(MADRID.targets.streetTreesPerKm2 * tot.urbanKm2);
  tot.attractionCount = attractions.length;
  tot.attractionsPlanned = clusterPlan.reduce((a, b) => a + b.count, 0);

  // ---- names
  {
    const pn = makeNamer(seed + 7001);
    const pick = (arr, i, key) => arr[Math.floor(hash2(i, key, seed + 7002) * arr.length)];
    const PT = {
      5: ['Forest Park', 'Country Park', 'Woods', 'Heath', 'Chase', 'Great Park'],
      4: ['Park', 'Gardens', 'Heath', 'Park', 'Meadows'],
      3: ['Park', 'Gardens', 'Green', 'Common', 'Fields', 'Park'],
    };
    for (const p of parks) if (p.cls >= 3) p.name = pn('') + ' ' + pick(PT[p.cls], p.idx, 1);
    const an = makeNamer(seed + 7003);
    for (const a of attractions) {
      const tails = ATTR_TAILS[a.type];
      a.name = an('') + ' ' + (tails ? pick(tails, a.idx, 2) : (ATTRACTIONS.find((t) => t.id === a.type) || {}).name || a.type);
      delete a._req; delete a._gate;
    }
  }

  // ---- green access
  const access = greenAccess();
  tot.greenAccess200m = access.straight;
  tot.greenAccess200mWalk = access.walk;
  prog('done', 100);

  /**
   * Share of homes within 200 m of a green space of at least 0.1 ha (Madrid measures 84.1% by
   * walking distance along streets, MADRID.access.within200mOf0_1ha).
   *
   * Estimator. Homes are weighted by floor area (towers x floors) and taken as evenly spread
   * inside their cell. A home counts as served if it lies within reach R of
   *   (a) a whole-cell park (any class, promenades and greenways included): the exact share of
   *       the home's cell within R of the nearest park cell, from a precomputed kernel; or
   *   (b) a sub-cell park of at least 0.1 ha recorded in greenFrac. Its position inside its cell
   *       is not modelled, so it is treated as a disc of its own area centred uniformly at
   *       random in that cell; the kernel gives the chance that a random home in a cell at a
   *       given offset is within R of the disc's edge. Several parks combine as independent
   *       events: p = 1 - (1 - a) x prod(1 - b_i).
   * Pocket gardens under 0.1 ha do not count, as in Madrid's indicator. Attraction land does
   * not count either. Two reaches are reported:
   *   stats.total.greenAccess200m      R = 200 m as the crow flies (the spec's definition);
   *   stats.total.greenAccess200mWalk  R = 200 m / 1.3, a usual detour factor between street
   *                                    distance and straight-line distance. This is the
   *                                    like-for-like figure for Madrid's walking indicator.
   * Cell size is taken as the grid mean (rows differ by a few percent). Treating sub-cell
   * parks as randomly placed inside their cell understates a designed layout, more so on
   * coarse grids (about 250 m cells) than on fine ones.
   */
  function greenAccess() {
    const out = { walk: 0, straight: 0 };
    let homes = 0;
    for (let i = 0; i < nSeq; i++) { const c = seq[i]; if (kind[c] === 1) homes += towers[c] * floors[c]; }
    if (!(homes > 0)) return out;
    const full = new Float32Array(N), miss = new Float32Array(N);
    for (const mode of ['walk', 'straight']) {
      const acc = mode === 'walk' ? accWalk : makeAccess(200 / csMean);
      const { K, KW, kf } = acc;
      full.fill(0); miss.fill(1);
      for (let i = 0; i < nSeq; i++) {
        const c = seq[i];
        if (kind[c] !== 2 && kind[c] !== 3) continue;
        const x = c % w, y = (c - x) / w;
        for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) {
          const f = kf[(dy + K) * KW + dx + K];
          if (f <= 0) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (kind[n] === 1 && f > full[n]) full[n] = f;
        }
      }
      for (let j = 0; j < subC.length; j++) {
        const a = subA[j];
        if (a < 1000) continue;                                  // under 0.1 ha
        const c = subC[j];
        if (kind[c] !== 1) continue;
        const { Kc, W2, data } = acc.kernelFor(Math.floor(Math.sqrt(a / Math.PI) / 10));
        const x = c % w, y = (c - x) / w;
        for (let dy = -Kc; dy <= Kc; dy++) for (let dx = -Kc; dx <= Kc; dx++) {
          const f = data[(dy + Kc) * W2 + dx + Kc];
          if (f <= 0) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (kind[n] === 1) miss[n] *= 1 - f;
        }
      }
      let served = 0;
      for (let i = 0; i < nSeq; i++) {
        const c = seq[i];
        if (kind[c] !== 1) continue;
        served += towers[c] * floors[c] * (1 - (1 - full[c]) * miss[c]);
      }
      out[mode] = served / homes;
    }
    return out;
  }

  return {
    w, h, owner, kind, floors, towers, hvar, desir, order, parent, flow,
    parkClass, greenFrac, attrId, parkId,
    roads, districts, district, attractions, parks,
    stats: { perSource, total: tot },
    hitEdge, unmet: Array.from(unmet), touchedEdge,
  };
}
