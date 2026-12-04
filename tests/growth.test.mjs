// Offline Node tests for src/growth.js.  Run: node tests/growth.test.mjs
import { fileURLToPath } from 'node:url';
import { growCity, estimateDemand } from '../src/growth.js';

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
  check(claimedWater === 0, `${label}: zero claimed water cells (${claimedWater})`);
  check(steep === 0, `${label}: no claimed cell steeper than maxSlope (${steep})`);
  check(bridgeOk, `${label}: bridge cells are only on water`);
  check(wetPts === 0, `${label}: road vertices on open water: ${wetPts}/${roadPts}`);
  return { parkShare: park / Math.max(1, land) };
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

const P = { avgFloors: 60, platefM2: 2322.6, landPerTowerM2: 9290.3, parkFraction: 0.18, maxSlope: 0.35, maxElev: 3200, bridgeCells: 3, seed: 1, sqftPerPerson: 4500 };
const fmt = (v, d = 1) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d });

async function main() {
  const { syntheticTerrain, computeDerived, coastPin, which } = await loadSynthetic();
  console.log(`terrain source: ${which}`);

  // ---------------- estimateDemand
  console.log('estimateDemand');
  const est = estimateDemand({ population: 341.8e6, sqftPerPerson: 4500, avgFloors: 60, platefM2: 2322.6, landPerTowerM2: 9290.3, parkFraction: 0.18 });
  console.log('  ', JSON.stringify(Object.fromEntries(Object.entries(est).map(([k, v]) => [k, +v.toPrecision(5)]))));
  check(Math.abs(est.towers - 1.03e6) / 1.03e6 < 0.02, 'about 1.03M towers at 4,500 sq ft / 60 floors');
  check(Math.abs(est.towerLandKm2 - 9540) / 9540 < 0.03, 'about 9,500 km2 of tower land');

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
    check(Math.abs(v.parkShare - P.parkFraction) <= 0.03, `park share ${(v.parkShare * 100).toFixed(1)}% near target ${P.parkFraction * 100}%`);
    check(res.roads.length > 0 && res.roads.some((r) => r.rank === 1) && res.roads.some((r) => r.rank === 3), `roads of all ranks (${res.roads.length})`);
    check(res.districts.length > 0 && typeof res.districts[0].name === 'string', `districts (${res.districts.length}, e.g. ${res.districts.slice(0, 4).map((d) => d.name).join(', ')})`);
    check(!res.hitEdge && s.unmetM2 === 0, 'no hitEdge, no unmet');
    check(Math.abs(s.people - 25e6) / 25e6 < 0.005, `people housed ${fmt(s.people, 0)}`);
    let kinds = [0, 0, 0, 0, 0];
    for (const k of res.kind) kinds[k]++;
    console.log(`   kinds none/urban/park/promenade/bridge = ${kinds.join('/')}`);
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
    self.onmessage({ data: { grid: null, sources: [] } });
    check(msgs[msgs.length - 1].m.type === 'error', 'errors are posted as {type:"error"}');
    delete globalThis.self;
  }

  console.log(failures ? `\n${failures} FAILURE(S)` : '\nall growth tests passed');
  process.exitCode = failures ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
