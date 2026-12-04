// Offline Node tests for src/growth.js.  Run: node tests/growth.test.mjs
import { fileURLToPath } from 'node:url';
import { growCity, estimateDemand, attractionPlan, DEFAULT_PARAMS, PARK_CLASS_IDS, skylineLimits } from '../src/growth.js';
import { MADRID } from '../src/data/madrid.js';
import { ATTRACTIONS, CITY_POPULATION } from '../src/data/attractions.js';

/** Synthetic terrain from src/synthetic.js (terrain agent) + computeDerived from src/terrain.js. */
export async function loadSynthetic() {
  const { syntheticTerrain } = await import('../src/synthetic.js');
  const { computeDerived } = await import('../src/terrain.js');
  const which = 'src/synthetic.js';
  // a land cell about `inlandM` from the coast, scanning the center row from the west
  // (falls back to the land cell nearest the target water distance anywhere)
  function coastPin(g, inlandM = 5000) {
    let best = -1, bd = Infinity;
    const cy = g.h >> 1, cx = g.w >> 1;
    for (let y = 0; y < g.h; y += 2) for (let x = 0; x < g.w; x += 2) {
      const i = y * g.w + x;
      if (g.water[i] || g.slope[i] > 0.2) continue;
      const d = Math.abs(g.distWater[i] - inlandM) / 1000 + Math.hypot(x - cx, y - cy) * g.cellSizeM[y] / 8000;
      if (d < bd) { bd = d; best = i; }
    }
    return { gx: (best % g.w) + 0.5, gy: Math.floor(best / g.w) + 0.5 };
  }
  return { syntheticTerrain, computeDerived, coastPin, which };
}

let failures = 0;
function check(cond, msg) {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failures++;
}

function validate(grid, res, params, label) {
  let claimedWater = 0, steep = 0, park = 0, land = 0, bridgeOk = true;
  for (let i = 0; i < res.owner.length; i++) {
    if (res.owner[i] >= 0) {
      land++;
      if (grid.water[i]) claimedWater++;
      if (grid.slope[i] > params.maxSlope) steep++;
      if (res.kind[i] === 2 || res.kind[i] === 3) park++;
    }
    if (res.kind[i] === 4 && !grid.water[i]) bridgeOk = false;
  }
  // road points must never sit on open (non-bridge) water
  let roadPts = 0, wetPts = 0;
  for (const r of res.roads) for (let j = 0; j < r.pts.length; j += 2) {
    // wet = every cell within 0.05 cells of the vertex is open water (vertices exactly on a
    // land/water cell edge are on the shore, not in the water)
    roadPts++;
    let wet = true;
    for (const [ox, oy] of [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]]) {
      const c = Math.floor(r.pts[j + 1] + oy) * grid.w + Math.floor(r.pts[j] + ox);
      if (!(grid.water[c] && res.kind[c] !== 4)) { wet = false; break; }
    }
    if (wet) wetPts++;
  }
  checkLayout(grid, res, params, label);
  check(claimedWater === 0, `${label}: zero claimed water cells (${claimedWater})`);
  check(steep === 0, `${label}: no claimed cell steeper than maxSlope (${steep})`);
  check(bridgeOk, `${label}: bridge cells are only on water`);
  check(wetPts === 0, `${label}: road vertices on open water: ${wetPts}/${roadPts}`);
  return { parkShare: res.stats.total.parkShare, parkCellShare: park / Math.max(1, land) };
}

const rel = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));

/** v2 land accounting, field consistency and attraction rules, recomputed from the raw arrays. */
function checkLayout(grid, res, params, label, { people = null, quiet = false } = {}) {
  const { w, h } = res;
  const T = res.stats.total;
  const ltow = params.landPerTowerM2, plate = params.platefM2;
  let land = 0, parkWhole = 0, sub = 0, attr = 0, tland = 0, urban = 0, towers = 0, built = 0, bad = 0;
  const byClass = new Float64Array(8);
  const aCells = new Int32Array(res.attractions.length), aArea = new Float64Array(res.attractions.length);
  for (let i = 0; i < w * h; i++) {
    const k = res.kind[i];
    const a = grid.cellSizeM[(i / w) | 0] ** 2;
    if (res.owner[i] < 0) { if (k !== 0 && k !== 4) bad++; if (res.greenFrac[i] || res.parkClass[i] || res.attrId[i] >= 0) bad++; continue; }
    land += a;
    if (k === 2 || k === 3) {
      parkWhole += a; byClass[res.parkClass[i]] += a;
      if (res.parkClass[i] < 2 || (k === 3) !== (res.parkClass[i] === 7) || res.greenFrac[i] || res.floors[i] || res.towers[i] || res.attrId[i] >= 0) bad++;
    } else if (k === 5) {
      attr += a;
      const id = res.attrId[i];
      if (id < 0 || id >= res.attractions.length || res.floors[i] || res.towers[i] || res.parkClass[i] || res.greenFrac[i]) bad++;
      else { aCells[id]++; aArea[id] += a; }
    } else if (k === 1) {
      const g = (a * res.greenFrac[i]) / 255;
      sub += g; tland += a - g; urban += a;
      towers += res.towers[i]; built += res.towers[i] * res.floors[i] * plate;
      if (res.parkClass[i] || res.attrId[i] >= 0 || res.greenFrac[i] > 230) bad++;
      if (Math.abs(res.towers[i] - (a - g) / ltow) > 1e-3 * (a / ltow)) bad++;
    } else bad++;
  }
  const say = quiet ? (c, m) => { if (!c) check(c, m); } : check;
  say(bad === 0, `${label}: kind / parkClass / greenFrac / attrId / towers consistent on every cell (${bad} bad)`);
  say(rel(parkWhole + sub + attr + tland, land) < 1e-9 && rel(T.landKm2 * 1e6, land) < 1e-6,
    `${label}: land = parks + attractions + tower land exactly (${fmt(land / 1e6)} km2)`);
  say(rel(T.parkKm2 * 1e6, parkWhole + sub) < 1e-6 && rel(T.attractionKm2 * 1e6, attr) < 1e-6 || (attr === 0 && T.attractionKm2 === 0 && rel(T.parkKm2 * 1e6, parkWhole + sub) < 1e-6),
    `${label}: stats park area (incl. greenFrac) and attraction area match the arrays`);
  say(rel(T.towerLandKm2 * 1e6, tland) < 1e-6 && rel(towers * ltow, tland) < 1e-5 && rel(T.towers, towers) < 1e-6,
    `${label}: towers x land per tower = cell area x (1 - greenFrac) summed (${fmt(tland / 1e6)} km2)`);
  say(rel(T.builtM2, built) < 1e-6, `${label}: built floor area matches towers x floors x plate`);
  const pbc = T.parksByClass;
  const sumCls = pbc.reduce((s, c) => s + c.areaKm2, 0);
  let clsOk = pbc.length === 7 && rel(sumCls, T.parkKm2) < 1e-6;
  for (const c of pbc) {
    if (c.id !== PARK_CLASS_IDS[c.cls]) clsOk = false;
    if (c.cls >= 3 && rel(c.areaKm2 * 1e6 + 1, byClass[c.cls] + 1) > 1e-6) clsOk = false;
  }
  if (rel(pbc[0].areaKm2 * 1e6 + pbc[1].areaKm2 * 1e6 + 1, sub + byClass[2] + 1) > 1e-6) clsOk = false;
  say(clsOk, `${label}: parksByClass sums to the park area, class by class`);
  say(T.streetTreesEst === Math.round(MADRID.targets.streetTreesPerKm2 * urban / 1e6) || rel(T.streetTreesEst, MADRID.targets.streetTreesPerKm2 * urban / 1e6) < 1e-4,
    `${label}: streetTreesEst = ${MADRID.targets.streetTreesPerKm2} per km2 of urban cells (${fmt(T.streetTreesEst, 0)})`);
  say(T.greenAccess200m >= 0 && T.greenAccess200m <= 1 && T.greenAccess200mWalk <= T.greenAccess200m + 1e-9, `${label}: green access in range (${(100 * T.greenAccess200m).toFixed(1)}% straight, ${(100 * T.greenAccess200mWalk).toFixed(1)}% walk)`);

  // ---- attractions
  const ppl = people ?? T.demandM2 / (params.sqftPerPerson * 0.09290304);
  const plan = attractionPlan(ppl);
  const got = {};
  for (const a of res.attractions) got[a.type] = (got[a.type] || 0) + 1;
  const blocked = res.stats.perSource.some((p) => p.blocked);
  const planOk = plan.every((p) => (got[p.type] || 0) === p.count);
  if (!blocked) say(planOk, `${label}: attraction counts match the scaling rule (${res.attractions.length} placed: ${plan.filter((p) => p.count).map((p) => `${p.count} ${p.type}`).join(', ') || 'none'})`);
  let footOk = true, worst = 0, spaceOk = true, roadOk = true, metaOk = true;
  const rank1 = res.roads.filter((r) => r.rank === 1);
  const near1 = new Uint8Array(w * h);
  for (const r of rank1) for (let j = 0; j < r.pts.length; j += 2) {
    const x = Math.floor(r.pts[j]), y = Math.floor(r.pts[j + 1]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) near1[ny * w + nx] = 1;
    }
  }
  const reach = new Uint8Array(res.attractions.length);
  for (let i = 0; i < w * h; i++) if (res.attrId[i] >= 0 && near1[i]) reach[res.attrId[i]] = 1;
  res.attractions.forEach((a, k) => {
    const cat = ATTRACTIONS.find((t) => t.id === a.type);
    if (!cat || a.idx !== k || typeof a.name !== 'string' || a.name.length < 3 || a.underground !== !!cat.underground || a.cells !== aCells[k] || rel(a.areaHa * 1e4, aArea[k]) > 1e-6) metaOk = false;
    const e = Math.abs(a.areaHa - cat.footprintHa) / cat.footprintHa;
    if (e > worst) worst = e;
    if (e > 0.1) footOk = false;
    if (!reach[k]) roadOk = false;
    for (let q = 0; q < k; q++) {
      const b = res.attractions[q];
      if (b.type !== a.type) continue;
      const cs = grid.cellSizeM[Math.min(h - 1, Math.max(0, Math.round((a.gy + b.gy) / 2)))];
      const km = (Math.hypot(a.gx - b.gx, a.gy - b.gy) * cs) / 1000;
      if (km < cat.placement.minSpacingKm * 0.98) spaceOk = false;
    }
  });
  if (res.attractions.length) {
    say(metaOk, `${label}: attraction records agree with attrId (idx, cells, areaHa, underground, name)`);
    say(footOk, `${label}: attraction footprints within 10% of footprintHa (worst ${(100 * worst).toFixed(1)}%)`);
    say(spaceOk, `${label}: attractions of one type keep their minSpacingKm`);
    say(roadOk, `${label}: a boulevard reaches every attraction`);
  }
  return { land, park: parkWhole + sub, attr, tland };
}

function touch(res, a, b) {
  const { w, h, owner } = res;
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x;
    if (owner[i] === a) {
      if (owner[i + 1] === b) n++;
      if (y + 1 < h && owner[i + w] === b) n++;
    } else if (owner[i] === b) {
      if (owner[i + 1] === a) n++;
      if (y + 1 < h && owner[i + w] === a) n++;
    }
  }
  return n;
}

/** Parks at US scale against Madrid's measured structure (src/data/madrid.js). */
function madridStructure(g, res, params) {
  console.log('Madrid park structure at US scale');
  const T = res.stats.total;
  const cls = Object.fromEntries(T.parksByClass.map((c) => [c.id, c]));
  const five = MADRID.classes.map((m) => m.id);
  const fiveArea = five.reduce((a, id) => a + cls[id].areaKm2, 0);
  const linear = cls.greenway.areaKm2 + cls.promenade.areaKm2;
  check(Math.abs(T.parkShare - params.parkFraction) <= 0.015, `park share ${(100 * T.parkShare).toFixed(2)}% of city land (target ${(100 * params.parkFraction).toFixed(0)}% +/- 1.5)`);
  console.log(`   linear parks (greenways ${fmt(cls.greenway.areaKm2)} km2 in ${cls.greenway.count} chains, promenades ${fmt(cls.promenade.areaKm2)} km2 in ${cls.promenade.count}): ${(100 * linear / T.parkKm2).toFixed(1)}% of park area`);
  console.log('   class          count   per km2 (Madrid)   mean ha (Madrid)   area share (Madrid)   among five   NN km (Madrid)');
  const csKm = (gy) => g.cellSizeM[Math.min(g.h - 1, Math.max(0, Math.floor(gy)))] / 1000;
  for (const M of MADRID.classes) {
    const c = cls[M.id];
    const perKm2 = c.count / T.landKm2, meanHa = (c.areaKm2 * 100) / Math.max(1, c.count);
    const share = c.areaKm2 / T.parkKm2, share5 = c.areaKm2 / fiveArea;
    let nn = NaN;
    const big = c.cls >= 3;
    if (big) {
      const ps = res.parks.filter((p) => p.cls === c.cls);
      let sum = 0;
      for (const a of ps) {
        let b = Infinity;
        for (const q of ps) if (q !== a) { const d = Math.hypot(a.gx - q.gx, a.gy - q.gy) * csKm((a.gy + q.gy) / 2); if (d < b) b = d; }
        sum += b;
      }
      nn = sum / ps.length;
      check(ps.length === c.count, `${M.id}: every park is listed in result.parks (${ps.length})`);
    }
    console.log(`   ${M.id.padEnd(13)} ${String(c.count).padStart(6)}   ${perKm2.toFixed(4)} (${M.countPerKm2Urban})   ${meanHa.toFixed(2)} (${M.typicalHa})   ${(100 * share).toFixed(1)}% (${(100 * M.shareOfGreenArea).toFixed(1)}%)   ${(100 * share5).toFixed(1)}%   ${big ? `${nn.toFixed(2)} (${M.meanSpacingKm})` : 'sub-cell'}`);
    check(Math.abs(share - M.shareOfGreenArea) <= 0.045, `${M.id}: ${(100 * share).toFixed(1)}% of park area, Madrid ${(100 * M.shareOfGreenArea).toFixed(1)}% (within 4.5 points; linear parks take their share off the top)`);
    check(Math.abs(share5 - M.shareOfGreenArea) <= 0.02, `${M.id}: ${(100 * share5).toFixed(1)}% of the five classes' area (within 2 points of Madrid)`);
    check(Math.abs(perKm2 - M.countPerKm2Urban) / M.countPerKm2Urban <= 0.25, `${M.id}: ${perKm2.toFixed(4)} per km2, Madrid ${M.countPerKm2Urban} (within 25%)`);
    check(Math.abs(meanHa - M.typicalHa) / M.typicalHa <= 0.15, `${M.id}: mean size ${meanHa.toFixed(2)} ha, Madrid ${M.typicalHa} ha (within 15%)`);
    if (big) check(Math.abs(nn - M.meanSpacingKm) / M.meanSpacingKm <= 0.25, `${M.id}: mean nearest-neighbor spacing ${nn.toFixed(2)} km, Madrid ${M.meanSpacingKm} km (within 25%)`);
  }
  // no park larger than 1.5x the metropolitan typical size, by record and by connected green
  // (4-connected whole-cell parks, greenway and promenade chains left out)
  const cap = 1.5 * MADRID.classes.find((m) => m.id === 'metropolitan').typicalHa;
  const maxRec = res.parks.reduce((a, p) => Math.max(a, p.areaHa), 0);
  const { w, h } = res;
  const seen = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let maxComp = 0, comps = 0;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || res.kind[i] !== 2 || res.parkClass[i] === 6) continue;
    let qh = 0, qt = 0, area = 0;
    q[qt++] = i; seen[i] = 1; comps++;
    while (qh < qt) {
      const c = q[qh++];
      const x = c % w, y = (c / w) | 0;
      area += g.cellSizeM[y] ** 2;
      for (const n of [c - 1, c + 1, c - w, c + w]) {
        if (n < 0 || n >= w * h || seen[n] || res.kind[n] !== 2 || res.parkClass[n] === 6) continue;
        if (Math.abs((n % w) - x) > 1) continue;
        seen[n] = 1; q[qt++] = n;
      }
    }
    if (area > maxComp) maxComp = area;
  }
  check(maxRec <= cap * 1.01 && maxComp / 1e4 <= cap * 1.01, `largest park ${fmt(maxRec, 0)} ha, largest connected green ${fmt(maxComp / 1e4, 0)} ha (cap ${fmt(cap, 0)} ha = 1.5x metropolitan typical; ${comps} separate parks)`);
  const mad = MADRID.access.within200mOf0_1ha;
  check(T.greenAccess200m >= 0.72 && T.greenAccess200m <= 0.95, `greenAccess200m ${(100 * T.greenAccess200m).toFixed(1)}% straight-line (Madrid ${(100 * mad).toFixed(1)}% by walking distance); stricter walk estimate ${(100 * T.greenAccess200mWalk).toFixed(1)}%`);
  check(T.greenAccess200mWalk >= 0.5, `walk-distance estimate ${(100 * T.greenAccess200mWalk).toFixed(1)}% is reported alongside`);
  // greenFrac texture: many cells with a little green, not a uniform wash
  let urban = 0, withGreen = 0, sum = 0;
  for (let i = 0; i < w * h; i++) if (res.kind[i] === 1) { urban++; if (res.greenFrac[i]) { withGreen++; sum += res.greenFrac[i] / 255; } }
  check(withGreen / urban > 0.15 && withGreen / urban < 0.7, `greenFrac on ${(100 * withGreen / urban).toFixed(0)}% of urban cells, mean ${(100 * sum / Math.max(1, withGreen)).toFixed(0)}% where present`);
  console.log(`   attractions: ${T.attractionCount} on ${fmt(T.attractionKm2)} km2 = ${(100 * T.attractionKm2 / T.landKm2).toFixed(2)}% of city land; street trees ${fmt(T.streetTreesEst, 0)}`);
}

// (the older checks below were written for the dramatic skyline; the three settings have their own section)
const P = { avgFloors: 60, platefM2: 2322.6, landPerTowerM2: 9290.3, parkFraction: 0.14, maxSlope: 0.35, maxElev: 3200, bridgeCells: 3, seed: 1, sqftPerPerson: 4500, skyline: 'dramatic' };
const fmt = (v, d = 1) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d });

async function main() {
  const { syntheticTerrain, computeDerived, coastPin, which } = await loadSynthetic();
  console.log(`terrain source: ${which}`);

  // ---------------- estimateDemand
  console.log('estimateDemand');
  const est = estimateDemand({ population: 341.8e6, sqftPerPerson: 4500, avgFloors: 60, platefM2: 2322.6, landPerTowerM2: 9290.3 });
  console.log('  ', JSON.stringify(Object.fromEntries(Object.entries(est).map(([k, v]) => [k, +v.toPrecision(5)]))));
  check(Math.abs(est.towers - 1.03e6) / 1.03e6 < 0.02, 'about 1.03M towers at 4,500 sq ft / 60 floors');
  check(Math.abs(est.towerLandKm2 - 9540) / 9540 < 0.03, 'about 9,500 km2 of tower land');
  check(DEFAULT_PARAMS.parkFraction === 0.14 && MADRID.targets.parkShareOfCity_withForestPark === 0.14, 'default parkFraction is Madrid\'s 0.14');
  {
    // attraction scaling rule
    const full = attractionPlan(CITY_POPULATION);
    const landHa = full.reduce((s, a) => s + a.areaHa, 0);
    check(full.every((a, i) => a.count === ATTRACTIONS[i].simCount), `whole-US city gets exactly simCount of every attraction (${full.reduce((s, a) => s + a.count, 0)} in all, ${fmt(landHa / 100)} km2)`);
    check(Math.abs(est.attractionKm2 - landHa / 100) < 1e-9 && Math.abs(est.totalLandKm2 - (est.towerLandKm2 + est.attractionKm2) / 0.86) < 1e-6 && Math.abs(est.parkKm2 - 0.14 * est.totalLandKm2) < 1e-6,
      `estimateDemand: land = (tower land + attraction land) / (1 - parkFraction) = ${fmt(est.totalLandKm2)} km2`);
    const small = attractionPlan(2e6), mid = attractionPlan(25e6);
    check(small.every((a) => a.count === 0), 'a 2 M town gets no catalog attraction');
    const m = Object.fromEntries(mid.map((a) => [a.type, a.count]));
    check(m.safari === 1 && m['theme-park'] === 1 && m['rewilded-reserve'] === 0 && m['surf-lagoon'] === 3, '25 M city: one safari park, one theme resort, three surf lagoons, no rewilded reserve');
    check(mid.every((a) => a.count === (a.expected < 1 / 3 ? 0 : Math.max(1, Math.round(a.expected)))), 'rule: first instance at a third of an instance\'s share, then round to nearest');
    // household scenario: floor area passed directly, people from population
    const hh = estimateDemand({ population: 341.8e6, floorM2Total: 80e9, avgFloors: 30 });
    check(hh.totalFloorM2 === 80e9 && hh.people === 341.8e6 && Math.abs(hh.towers - 80e9 / (30 * 2322.6)) < 1e-6, 'estimateDemand takes floorM2Total directly (household scenario)');
  }

  // ---------------- single coastal pin
  console.log('single coastal pin');
  {
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 60, z: 10, seed: 3 });
    const pin = coastPin(g, 4000);
    const demand = estimateDemand({ population: 25e6 }).totalFloorM2;
    const phases = new Set();
    const t = performance.now();
    const res = growCity(g, [{ id: 'p', name: 'Pin', gx: pin.gx, gy: pin.gy, demandM2: demand }], P, (ph) => phases.add(ph));
    const ms = performance.now() - t;
    const s = res.stats.perSource[0];
    console.log(`   grid ${g.w}x${g.h}  ${ms.toFixed(0)} ms  phases: ${[...phases].join(',')}`);
    console.log(`   built ${fmt(s.builtM2 / 1e6)} km2 floor / demand ${fmt(demand / 1e6)}; land ${fmt(s.landKm2)} km2; towers ${fmt(s.towers, 0)}; mean ${fmt(s.meanFloors)} max ${s.maxFloors} fl; waterfront ${fmt(s.waterfrontKm)} km; roads ${res.roads.length}; districts ${res.districts.length}`);
    check(Math.abs(s.builtM2 - demand) / demand <= 0.005, `demand met within 0.5% (${((s.builtM2 / demand - 1) * 100).toFixed(4)}%)`);
    const v = validate(g, res, P, 'single');
    check(Math.abs(v.parkShare - P.parkFraction) <= 0.015, `park share ${(v.parkShare * 100).toFixed(2)}% within 1.5 points of ${P.parkFraction * 100}% (whole-cell parks ${(v.parkCellShare * 100).toFixed(1)}%, the rest is greenFrac)`);
    check(Math.abs(s.meanFloors - P.avgFloors) / P.avgFloors < 0.03, `mean floors ${fmt(s.meanFloors)} stays at the requested ${P.avgFloors}`);
    check(res.parks.length > 0 && res.parks.every((p) => p.cls >= 2 && p.areaHa > 0) && res.parks.filter((p) => p.cls >= 3).every((p) => p.name.length > 3), `parks listed with names (${res.parks.length}, e.g. ${res.parks.filter((p) => p.cls >= 4).slice(0, 3).map((p) => p.name).join(', ')})`);
    console.log(`   attractions: ${res.attractions.map((a) => `${a.name} [${a.type}, ${fmt(a.areaHa, 0)} ha]`).slice(0, 6).join('; ')} ...`);
    check(res.roads.length > 0 && res.roads.some((r) => r.rank === 1) && res.roads.some((r) => r.rank === 3), `roads of all ranks (${res.roads.length})`);
    check(res.districts.length > 0 && typeof res.districts[0].name === 'string', `districts (${res.districts.length}, e.g. ${res.districts.slice(0, 4).map((d) => d.name).join(', ')})`);
    check(!res.hitEdge && s.unmetM2 === 0, 'no hitEdge, no unmet');
    {
      const e = estimateDemand({ population: 25e6 });
      check(Math.abs(s.landKm2 - e.totalLandKm2) / e.totalLandKm2 < 0.02, `claimed land ${fmt(s.landKm2)} km2 matches estimateDemand ${fmt(e.totalLandKm2)} km2 (parks + attractions included)`);
    }
    check(Math.abs(s.people - 25e6) / 25e6 < 0.005, `people housed ${fmt(s.people, 0)}`);
    let kinds = [0, 0, 0, 0, 0, 0];
    for (const k of res.kind) kinds[k]++;
    console.log(`   kinds none/urban/park/promenade/bridge/attraction = ${kinds.join('/')}`);
    check(kinds[3] > 0, 'has waterfront promenade');
    check(s.maxFloors <= 220 && s.maxFloors > s.meanFloors * 1.5, 'floors clamped and varied');
  }

  // ---------------- two pins 15 km apart, merge
  console.log('two pins 15 km apart (merge)');
  {
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 60, z: 10, seed: 5 });
    const pin = coastPin(g, 5000);
    const off = 7500 / g.cellSizeM[pin.gy | 0];
    const demand = estimateDemand({ population: 15e6 }).totalFloorM2;
    const src = [
      { id: 'a', name: 'North', gx: pin.gx, gy: pin.gy - off, demandM2: demand },
      { id: 'b', name: 'South', gx: pin.gx, gy: pin.gy + off, demandM2: demand * 0.6 },
    ];
    const t = performance.now();
    const res = growCity(g, src, P);
    const ms = performance.now() - t;
    const [a, b] = res.stats.perSource;
    console.log(`   ${ms.toFixed(0)} ms; A land ${fmt(a.landKm2)} km2, B land ${fmt(b.landKm2)} km2; shared border edges ${touch(res, 0, 1)}`);
    check(Math.abs(a.builtM2 - demand) / demand <= 0.005 && Math.abs(b.builtM2 - demand * 0.6) / (demand * 0.6) <= 0.005, 'both demands met within 0.5%');
    check(touch(res, 0, 1) > 10, 'owner sets touch (cities merged)');
    validate(g, res, P, 'merge');
  }

  // ---------------- two pins far apart, separate grids
  console.log('two pins far apart (separate grids)');
  {
    const demand = estimateDemand({ population: 8e6 }).totalFloorM2;
    for (const [lon, lat, seed] of [[-121.81, 36.27, 7], [-110.31, 24.14, 8]]) {
      const g = syntheticTerrain({ lon, lat, radiusKm: 40, z: 10, seed });
      const pin = coastPin(g, 3000);
      const res = growCity(g, [{ id: 's' + seed, name: 'S' + seed, gx: pin.gx, gy: pin.gy, demandM2: demand }], { ...P, seed });
      const s = res.stats.perSource[0];
      check(Math.abs(s.builtM2 - demand) / demand <= 0.005, `grid at ${lat},${lon}: demand met (${fmt(s.landKm2)} km2, ${res.roads.length} roads)`);
      validate(g, res, P, `far ${seed}`);
    }
  }

  // ---------------- tiny island: insufficient land
  console.log('tiny island (insufficient land)');
  {
    const g = syntheticTerrain({ lon: -155.99, lat: 19.64, radiusKm: 15, z: 11, seed: 9 });
    const cx = g.w / 2, cy = g.h / 2, R = g.w * 0.08;
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x, d = Math.hypot(x - cx, y - cy) / R;
      g.elev[i] = d < 1 ? 5 + (1 - d) * 80 : -20 - d * 5;
      g.water[i] = d < 1 ? 0 : 1;
    }
    computeDerived(g);
    const demand = estimateDemand({ population: 50e6 }).totalFloorM2;
    const res = growCity(g, [{ id: 'i', name: 'Isle', gx: cx, gy: cy, demandM2: demand }], P);
    const s = res.stats.perSource[0];
    console.log(`   built ${fmt(s.builtM2 / 1e6)} of ${fmt(demand / 1e6)} km2 floor; unmet ${fmt(s.unmetM2 / 1e6)} km2; cells ${s.cells}`);
    check(res.hitEdge === true, 'hitEdge reported');
    check(s.unmetM2 > 0 && res.unmet[0] > 0, 'unmet > 0');
    check(s.maxFloors <= 220, 'floors still clamped at 220');
    validate(g, res, P, 'island');
  }

  // ---------------- timing on ~2000x2000 at realistic demand
  console.log('timing: ~2000x2000 grid, US population at 4,500 sq ft, 60 floors');
  {
    const est2 = estimateDemand({ population: 341.8e6, sqftPerPerson: 4500, avgFloors: 60 });
    let t = performance.now();
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 244, z: 9, seed: 11 });
    const tTerrain = performance.now() - t;
    const pin = coastPin(g, 8000);
    const phaseT = {};
    let last = performance.now(), lastPh = null;
    t = performance.now();
    const res = growCity(g, [{ id: 'us', name: 'US', gx: pin.gx, gy: pin.gy, demandM2: est2.totalFloorM2 }], P, (ph) => {
      const now = performance.now();
      if (lastPh) phaseT[lastPh] = (phaseT[lastPh] || 0) + now - last;
      last = now; lastPh = ph;
    });
    const ms = performance.now() - t;
    const s = res.stats.total;
    console.log(`   grid ${g.w}x${g.h} (${(g.w * g.h / 1e6).toFixed(2)}M cells); terrain ${tTerrain.toFixed(0)} ms; growCity ${ms.toFixed(0)} ms`);
    console.log('   phase ms: ' + Object.entries(phaseT).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
    console.log(`   towers ${fmt(s.towers, 0)}; people ${fmt(s.people, 0)}; land ${fmt(s.landKm2, 0)} km2 (park ${(s.parkShare * 100).toFixed(1)}%); mean ${fmt(s.meanFloors)} / max ${s.maxFloors} floors; waterfront ${fmt(s.waterfrontKm, 0)} km; roads ${res.roads.length}; districts ${res.districts.length}`);
    check(g.w * g.h >= 3.5e6, 'grid is about 4M cells');
    check(ms < 8000, `growCity under 8 s (${(ms / 1000).toFixed(2)} s)`);
    // Skyline shape: exact demand, a narrow supertall zone, real low-rise, almost nothing at the cap.
    {
      const bins = [0, 10, 20, 30, 45, 60, 80, 100, 130, 160, 190, 215, 221];
      const cnt = new Array(bins.length - 1).fill(0);
      let n = 0, atCap = 0, tall = 0, low = 0, hv = 0;
      for (let i = 0; i < res.kind.length; i++) {
        if (res.kind[i] !== 1) continue;
        const f = res.floors[i]; n++;
        if (f >= 215) atCap++;
        if (f >= 150) tall++;
        if (f < 30) low++;
        hv += res.hvar[i];
        for (let b = bins.length - 2; b >= 0; b--) if (f >= bins[b]) { cnt[b]++; break; }
      }
      console.log('   floor histogram (share of urban cells): ' + cnt.map((c, b) => `${bins[b]}-${bins[b + 1] - 1}:${(100 * c / n).toFixed(1)}%`).join(' '));
      check(atCap / n < 0.005, `few cells at the 220-floor cap (${(100 * atCap / n).toFixed(2)}%)`);
      check(tall / n > 0.002 && tall / n < 0.04, `narrow supertall zone, 150+ floors on ${(100 * tall / n).toFixed(2)}% of cells`);
      check(low / n > 0.1, `low-rise villages, under 30 floors on ${(100 * low / n).toFixed(1)}% of cells`);
      check(s.maxFloors >= 190, `skyline peaks reach ${s.maxFloors} floors`);
      check(hv / n > 40, `per-cell height spread exported for the renderer (mean hvar ${(hv / n).toFixed(0)})`);
      // secondary clusters: local maxima of a 9x9-smoothed floor field away from the core
      const { w } = res; let peaks = 0;
      for (let y = 6; y < res.h - 6; y += 3) for (let x = 6; x < w - 6; x += 3) {
        const i = y * w + x; if (res.kind[i] !== 1 || res.floors[i] < 1.8 * s.meanFloors) continue;
        let top = true;
        for (let dy = -6; dy <= 6 && top; dy++) for (let dx = -6; dx <= 6; dx++) if (res.floors[i + dy * w + dx] > res.floors[i]) { top = false; break; }
        if (top) peaks++;
      }
      check(peaks >= 4, `several distinct high-rise clusters (${peaks} local peaks above 1.8x the mean)`);
    }
    check(Math.abs(s.builtM2 - est2.totalFloorM2) / est2.totalFloorM2 <= 0.005, 'US demand met within 0.5%');
    validate(g, res, P, 'US');
    madridStructure(g, res, P);
  }

  // ---------------- clamping forces extra growth (150 avg floors)
  console.log('avgFloors 150 (clamping forces extra land)');
  {
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 40, z: 10, seed: 13 });
    const pin = coastPin(g, 4000);
    const demand = estimateDemand({ population: 20e6, avgFloors: 150 }).totalFloorM2;
    const res = growCity(g, [{ id: 'h', name: 'High', gx: pin.gx, gy: pin.gy, demandM2: demand }], { ...P, avgFloors: 150 });
    const s = res.stats.perSource[0];
    check(Math.abs(s.builtM2 - demand) / demand <= 0.005, `demand met despite clamp (mean ${fmt(s.meanFloors)} fl, max ${s.maxFloors})`);
  }

  // ---------------- household scenario, fine grid, switches
  console.log('household scenario on a fine grid (z11): floorM2Total + population');
  {
    const population = 3e6, floorM2Total = (population / 2.5) * 6500 * 0.09290304;
    const PH = { ...P, avgFloors: 30, floorM2Total, population, sqftPerPerson: 4500 };
    const est = estimateDemand({ population, floorM2Total, avgFloors: 30 });
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: Math.min(34, est.radiusKm), z: 11, seed: 4 });
    const pin = coastPin(g, 2500);
    const t = performance.now();
    const res = growCity(g, [{ id: 'h', name: 'Homes', gx: pin.gx, gy: pin.gy, demandM2: floorM2Total }], PH);
    const T = res.stats.total;
    console.log(`   grid ${g.w}x${g.h}, cell ${g.cellSizeM[g.h >> 1].toFixed(0)} m, ${(performance.now() - t).toFixed(0)} ms; land ${fmt(T.landKm2)} km2, parks ${(100 * T.parkShare).toFixed(2)}%`);
    console.log('   ' + T.parksByClass.map((c) => `${c.id} ${c.count} / ${fmt(c.areaKm2, 2)} km2`).join('; '));
    check(Math.abs(T.builtM2 - floorM2Total) / floorM2Total <= 0.005, 'demand met within 0.5%');
    check(Math.abs(T.people - population) / population <= 0.005, `people reported from params.population (${fmt(T.people, 0)})`);
    check(Math.abs(T.parkShare - P.parkFraction) <= 0.015, `park share ${(100 * T.parkShare).toFixed(2)}% within 1.5 points`);
    check(res.parks.some((p) => p.cls === 2), `on 60 m cells the larger neighborhood parks are whole cells (${res.parks.filter((p) => p.cls === 2).length})`);
    checkLayout(g, res, PH, 'household', { people: population });
  }
  // ---------------- every knob the UI exposes changes the result and the stats
  console.log('live parameters: park share, park mix, seed, attraction density, tower spacing');
  {
    const population = 25e6;
    const base = { ...P, avgFloors: 30, population };
    const run = (over = {}, seedT = 21) => {
      const pp = { ...base, ...over };
      const est = estimateDemand({ population, avgFloors: 30, parkFraction: pp.parkFraction, landPerTowerM2: pp.landPerTowerM2, attractions: pp.attractions !== false, attractionDensity: pp.attractionDensity });
      const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: est.radiusKm, z: 10, seed: seedT });
      const pin = coastPin(g, 4000);
      const res = growCity(g, [{ id: 'a', name: 'A', gx: pin.gx, gy: pin.gy, demandM2: est.totalFloorM2 }], pp);
      return { g, res, T: res.stats.total, est, pp };
    };
    const cls = (T, id) => T.parksByClass.find((c) => c.id === id).areaKm2;
    const ref = run();
    for (const pf of [0.08, 0.14, 0.30]) {
      const r = pf === 0.14 ? ref : run({ parkFraction: pf });
      check(Math.abs(r.T.parkShare - pf) <= 0.015, `park share ${(100 * pf).toFixed(0)}% asked, ${(100 * r.T.parkShare).toFixed(2)}% built (within 1.5 points)`);
      check(Math.abs(r.T.builtM2 - r.est.totalFloorM2) / r.est.totalFloorM2 <= 0.005, `  demand met at ${(100 * pf).toFixed(0)}% parks; land ${fmt(r.T.landKm2)} km2 (estimate ${fmt(r.est.totalLandKm2)})`);
    }
    const lo = run({ parkFraction: 0.08 }), hi = run({ parkFraction: 0.30 });
    check(lo.T.landKm2 < ref.T.landKm2 && ref.T.landKm2 < hi.T.landKm2, `more park share, more city land (${fmt(lo.T.landKm2)} < ${fmt(ref.T.landKm2)} < ${fmt(hi.T.landKm2)} km2)`);
    // park mix: class shares move the area between classes; the total stays at the park share
    const small = run({ parkClassShares: { pocket: 0.22, neighborhood: 0.46, district: 0.24, urban: 0.08, metropolitan: 0 }, linearParkShare: 0.08 });
    const grand = run({ parkClassShares: { pocket: 0.03, neighborhood: 0.09, district: 0.1, urban: 0.23, metropolitan: 0.55 }, linearParkShare: 0.06 });
    const green = run({ linearParkShare: 0.45 });
    console.log('   reference: ' + ref.T.parksByClass.map((c) => `${c.id} ${fmt(c.areaKm2, 1)}`).join(', '));
    console.log('   small:     ' + small.T.parksByClass.map((c) => `${c.id} ${fmt(c.areaKm2, 1)}`).join(', '));
    console.log('   grand:     ' + grand.T.parksByClass.map((c) => `${c.id} ${fmt(c.areaKm2, 1)}`).join(', '));
    console.log('   greenway:  ' + green.T.parksByClass.map((c) => `${c.id} ${fmt(c.areaKm2, 1)}`).join(', '));
    check(cls(small.T, 'metropolitan') === 0 && cls(small.T, 'neighborhood') > 1.5 * cls(ref.T, 'neighborhood') && cls(small.T, 'pocket') > 2 * cls(ref.T, 'pocket'), 'mix "many small parks": no forest park, far more neighborhood and pocket green');
    check(cls(grand.T, 'metropolitan') > 1.25 * cls(ref.T, 'metropolitan') && cls(grand.T, 'neighborhood') < 0.6 * cls(ref.T, 'neighborhood'), 'mix "few grand parks": more forest park, less neighborhood green');
    const lin = (T) => cls(T, 'greenway') + cls(T, 'promenade');
    check(lin(green.T) > 1.8 * lin(ref.T), `linear share 45%: greenways and promenades grow (${fmt(lin(ref.T), 1)} -> ${fmt(lin(green.T), 1)} km2)`);
    for (const [nm, r] of [['small', small], ['grand', grand], ['greenway', green]]) {
      check(Math.abs(r.T.parkShare - 0.14) <= 0.015, `  mix ${nm}: park share still ${(100 * r.T.parkShare).toFixed(2)}%`);
      checkLayout(r.g, r.res, r.pp, `mix ${nm}`, { quiet: true });
    }
    // seed: same inputs, another city
    const s2 = run({ seed: 2 });
    let diff = 0;
    for (let i = 0; i < ref.res.kind.length; i++) if (ref.res.kind[i] !== s2.res.kind[i]) diff++;
    check(diff > 0.02 * ref.res.kind.length && Math.abs(s2.T.builtM2 - ref.T.builtM2) / ref.T.builtM2 < 0.005 && Math.abs(s2.T.parkShare - 0.14) <= 0.015,
      `seed 2 gives a different city (${(100 * diff / ref.res.kind.length).toFixed(1)}% of cells differ) with the same totals`);
    const again = run();
    let same = true;
    for (let i = 0; i < ref.res.kind.length && same; i++) if (ref.res.kind[i] !== again.res.kind[i] || ref.res.floors[i] !== again.res.floors[i]) same = false;
    check(same, 'the same seed gives the same city again');
    // attraction density
    const none = run({ attractions: false, attractionDensity: 0 }), dbl = run({ attractionDensity: 2 });
    const want1 = attractionPlan(population).reduce((a, x) => a + x.count, 0), want2 = attractionPlan(population, 2).reduce((a, x) => a + x.count, 0);
    check(none.res.attractions.length === 0 && none.T.attractionKm2 === 0, 'attraction density none: no recreation grounds');
    check(ref.res.attractions.length === want1 && dbl.res.attractions.length === want2 && want2 > want1, `attraction density reference ${ref.res.attractions.length}/${want1}, double ${dbl.res.attractions.length}/${want2}`);
    check(dbl.T.attractionKm2 > 1.6 * ref.T.attractionKm2 && dbl.T.landKm2 > ref.T.landKm2, `double density: recreation land ${fmt(ref.T.attractionKm2, 1)} -> ${fmt(dbl.T.attractionKm2, 1)} km2`);
    // tower spacing
    const wide = run({ landPerTowerM2: 1.5 * P.landPerTowerM2 });
    check(Math.abs(wide.T.towerLandKm2 / ref.T.towerLandKm2 - 1.5) < 0.02 && Math.abs(wide.T.towers - ref.T.towers) / ref.T.towers < 0.01, `land per tower x1.5: tower land ${fmt(ref.T.towerLandKm2)} -> ${fmt(wide.T.towerLandKm2)} km2, same towers`);
  }

  // ---------------- skyline settings: the height histogram of each
  console.log('skyline: gentle (default), varied, dramatic at an average of 30 floors');
  {
    check(DEFAULT_PARAMS.skyline === 'gentle', 'the default skyline is gentle');
    const population = 60e6, avg = 30;
    const est = estimateDemand({ population, avgFloors: avg });
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: est.radiusKm, z: 10, seed: 5 });
    const pin = coastPin(g, 4000);
    const stats = {};
    for (const sk of ['gentle', 'varied', 'dramatic']) {
      const PP = { ...P, avgFloors: avg, population, skyline: sk };
      const res = growCity(g, [{ id: 'a', name: 'A', gx: pin.gx, gy: pin.gy, demandM2: est.totalFloorM2 }], PP);
      const L = skylineLimits(sk, avg), T = res.stats.total;
      let tw = 0, mid = 0, tall = 0, max = 0, n = 0, over = 0, dense = 0;
      for (let i = 0; i < res.kind.length; i++) {
        if (res.kind[i] !== 1) continue;
        const f = res.floors[i], t = res.towers[i]; n++;
        tw += t * f; if (f >= 8 && f <= 40) mid += t * f; if (f > 2 * avg) tall += t * f; if (f > max) max = f; if (f > L.cap) over++;
      }
      stats[sk] = { max, mid: mid / tw, tall: tall / tw, land: T.landKm2 };
      console.log(`   ${sk.padEnd(8)} cap ${L.cap}: tallest ${max} floors, mean ${fmt(T.meanFloors)}; homes in 8-40 floor buildings ${(100 * mid / tw).toFixed(0)}%, above ${2 * avg} floors ${(100 * tall / tw).toFixed(1)}%; land ${fmt(T.landKm2)} km2`);
      check(over === 0 && max <= L.cap, `${sk}: no cell above its cap of ${L.cap} floors (tallest ${max})`);
      check(Math.abs(T.builtM2 - est.totalFloorM2) / est.totalFloorM2 <= 0.005 && Math.abs(T.meanFloors - avg) < 1.5, `${sk}: demand met exactly, mean ${fmt(T.meanFloors)} floors`);
      checkLayout(g, res, PP, `skyline ${sk}`, { quiet: true });
    }
    check(stats.gentle.max <= 2 * avg && stats.gentle.mid >= 0.6 && stats.gentle.tall === 0, `gentle: tallest ${stats.gentle.max} (at most ${2 * avg}), ${(100 * stats.gentle.mid).toFixed(0)}% of homes in 8 to 40 floor buildings`);
    check(stats.varied.max > stats.gentle.max && stats.varied.max <= 4 * avg && stats.dramatic.max > stats.varied.max && stats.dramatic.max >= 125, `tallest cell: gentle ${stats.gentle.max} < varied ${stats.varied.max} < dramatic ${stats.dramatic.max}`);
    check(Math.abs(stats.gentle.land - stats.dramatic.land) / stats.dramatic.land < 0.01, `the same land either way: the floor area is spread outward, not added (${fmt(stats.gentle.land)} vs ${fmt(stats.dramatic.land)} km2)`);
  }

  // ---------------- coarse grid, two pins: small grounds must not be dropped (the merged-pins bug)
  console.log('two pins on a coarse grid (z8, ~490 m cells): the full catalog is placed');
  {
    const population = CITY_POPULATION;
    const est = estimateDemand({ population, avgFloors: 30 });
    const g = syntheticTerrain({ lon: -122.16, lat: 37.55, radiusKm: est.radiusKm + 33, z: 8, seed: 77 });
    const a = coastPin(g, 6000);
    const srcs = [{ id: 'a', name: 'A', gx: a.gx, gy: a.gy, demandM2: 0.55 * est.totalFloorM2 }, { id: 'b', name: 'B', gx: a.gx + 55, gy: a.gy + 80, demandM2: 0.45 * est.totalFloorM2 }];
    const bcell = Math.floor(srcs[1].gy) * g.w + Math.floor(srcs[1].gx);
    const PP = { ...P, avgFloors: 30, population };
    const res = growCity(g, srcs, PP);
    const total = ATTRACTIONS.reduce((s, t) => s + t.simCount, 0);
    const cell = g.cellSizeM[g.h >> 1];
    console.log(`   cell ${cell.toFixed(0)} m (${(cell * cell / 1e4).toFixed(1)} ha), second pin on ${g.water[bcell] ? 'water' : 'land'}; placed ${res.attractions.length} of ${total}`);
    check(cell > 400, 'cells are larger than the smallest footprints');
    check(res.attractions.length === total, `all ${total} catalog attractions are placed on the coarse grid (got ${res.attractions.length})`);
    let worst = 0;
    for (const at of res.attractions) { const cat = ATTRACTIONS.find((t) => t.id === at.type); worst = Math.max(worst, Math.abs(at.areaHa - cat.footprintHa) / Math.max(cat.footprintHa, (cell * cell) / 1e4)); }
    check(worst <= 0.6, `footprints are the nearest whole number of cells (worst miss ${(100 * worst).toFixed(0)}% of a cell or footprint)`);
  }

  console.log('switches: parkFraction 0, attractions off');
  {
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 40, z: 10, seed: 6 });
    const pin = coastPin(g, 3000);
    const demand = estimateDemand({ population: 30e6 }).totalFloorM2;
    const res = growCity(g, [{ id: 'n', name: 'N', gx: pin.gx, gy: pin.gy, demandM2: demand }], { ...P, parkFraction: 0, attractions: false });
    const T = res.stats.total;
    check(T.parkKm2 === 0 && T.attractionKm2 === 0 && res.attractions.length === 0 && Math.abs(T.builtM2 - demand) / demand <= 0.005, 'no parks, no attractions, demand still met');
    const est = estimateDemand({ population: 30e6, parkFraction: 0, attractions: false });
    check(Math.abs(T.landKm2 - est.totalLandKm2) / est.totalLandKm2 < 0.03, `land ${fmt(T.landKm2)} km2 matches estimateDemand ${fmt(est.totalLandKm2)} km2`);
  }

  // ---------------- worker wrapper (simulated worker global)
  console.log('worker.js wrapper');
  {
    const msgs = [];
    globalThis.self = { postMessage: (m, tr) => msgs.push({ m, tr }) };
    await import('../src/worker.js');
    const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 25, z: 10, seed: 2 });
    const pin = coastPin(g, 2000);
    self.onmessage({ data: { grid: g, sources: [{ id: 'w', name: 'W', gx: pin.gx, gy: pin.gy, demandM2: 1e9 }], params: P } });
    const done = msgs.find((x) => x.m.type === 'done');
    const progress = msgs.filter((x) => x.m.type === 'progress');
    check(progress.length > 3 && done && done.tr.length >= 9, `progress messages (${progress.length}) and done with ${done ? done.tr.length : 0} transferables`);
    const r = done.m.result;
    check(['greenFrac', 'parkClass', 'attrId', 'parkId'].every((k) => ArrayBuffer.isView(r[k]) && done.tr.includes(r[k].buffer)) && Array.isArray(r.attractions) && Array.isArray(r.parks),
      'v2 fields (greenFrac, parkClass, attrId, parkId) are transferred; attractions and parks are plain lists');
    self.onmessage({ data: { grid: null, sources: [] } });
    check(msgs[msgs.length - 1].m.type === 'error', 'errors are posted as {type:"error"}');
    delete globalThis.self;
  }

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nall growth tests passed');
  process.exitCode = failures ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
