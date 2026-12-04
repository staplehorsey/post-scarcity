// Node 22 offline tests for src/terrain.js and src/synthetic.js.  Run: node tests/terrain.test.mjs
import {
  chooseZoom, gridToLonLat, lonLatToGrid, decodeTerrariumRGBA, mosaicTiles, buildGrid,
  computeDerived, detectLakes, planSquare, planBBox, planCluster, tilesInPxRange, estimateMemoryMB,
  loadTerrain, loadTerrainForCluster, MAX_TILES, markSea,
} from '../src/terrain.js';
import { syntheticTerrain } from '../src/synthetic.js';
import { lonLatToGlobalPx, metersPerPixel, TILE } from '../src/geo.js';

let passed = 0, failed = 0;
const results = [];
async function test(name, fn) {
  try { await fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n       ') : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function near(a, b, tol, msg) { if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg}: ${a} vs ${b} (tol ${tol})`); }
const now = () => performance.now();
const timings = [];

// ---- geo / georeferencing -------------------------------------------------
await test('chooseZoom thresholds', () => {
  assert(chooseZoom(10) === 11 && chooseZoom(34.9) === 11, 'r<35 -> 11');
  assert(chooseZoom(35) === 10 && chooseZoom(89.9) === 10, '35<=r<90 -> 10');
  assert(chooseZoom(90) === 9 && chooseZoom(500) === 9, 'r>=90 -> 9');
});

await test('gridToLonLat / lonLatToGrid round trips + cell centers', () => {
  const g = syntheticTerrain({ lon: 151.2, lat: -33.9, radiusKm: 12, seed: 4 });
  for (const [gx, gy] of [[0, 0], [10.5, 3.25], [g.w - 0.5, g.h - 0.5], [g.w / 2, g.h / 2]]) {
    const ll = gridToLonLat(g, gx, gy);
    const p = lonLatToGrid(g, ll.lon, ll.lat);
    near(p.gx, gx, 1e-6, 'gx'); near(p.gy, gy, 1e-6, 'gy');
    assert(p.x === p.gx && p.y === p.gy, 'x/y aliases');
  }
  // center pin lands at the grid center (within a cell)
  const c = lonLatToGrid(g, 151.2, -33.9);
  near(c.gx, g.w / 2, 1, 'center gx'); near(c.gy, g.h / 2, 1, 'center gy');
  // bbox matches corners
  const nw = gridToLonLat(g, 0, 0), se = gridToLonLat(g, g.w, g.h);
  near(g.bbox.west, nw.lon, 1e-9, 'west'); near(g.bbox.north, nw.lat, 1e-9, 'north');
  near(g.bbox.east, se.lon, 1e-9, 'east'); near(g.bbox.south, se.lat, 1e-9, 'south');
  // cellSizeM per row, row 0 is further from equator (southern hemisphere: row 0 is north => smaller |lat|)
  near(g.cellSizeM[0], metersPerPixel(gridToLonLat(g, 0, 0.5).lat, g.z), 1e-3, 'cellSizeM row 0');
  // grid extent ~ 2*radius
  const extentKm = (g.w * g.cellSizeM[g.h >> 1]) / 1000;
  near(extentKm, 24, 0.3, 'extent km');
});

await test('planSquare: same georef as synthetic, tile cap 100', () => {
  const p = planSquare({ lon: -121.81, lat: 36.27, radiusKm: 40 });
  const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 40, seed: 1 });
  assert(p.z === g.z && p.w === g.w && p.h === g.h, 'size/z');
  assert(p.originPx.x === g.originPx.x && p.originPx.y === g.originPx.y, 'origin');
  for (const r of [5, 30, 60, 89, 150, 300, 800]) {
    const q = planSquare({ lon: 10, lat: 50, radiusKm: r });
    const t = tilesInPxRange(q.originPx.x, q.originPx.y, q.w, q.h).count;
    assert(t <= MAX_TILES, `r=${r} tiles=${t}`);
  }
  const big = planSquare({ lon: 10, lat: 50, radiusKm: 300 });
  assert(big.z < 9, 'big radius drops zoom below 9: ' + big.z);
});

await test('planBBox + planCluster', () => {
  const b = planBBox({ west: -122.6, south: 37.2, east: -121.8, north: 38.0, z: 10 });
  assert(b.z === 10 && b.w > 0 && b.h > 0, 'bbox plan');
  const pins = [{ lon: -122.4, lat: 37.77 }, { lon: -122.0, lat: 37.4 }];
  const c = planCluster({ pins, radiusKm: 30 });
  const t = tilesInPxRange(c.originPx.x, c.originPx.y, c.w, c.h);
  assert(t.count <= MAX_TILES, 'cluster tiles cap');
  // all pins inside with >= radius margin (approx)
  const fake = { z: c.z, originPx: c.originPx };
  for (const p of pins) {
    const q = lonLatToGrid(fake, p.lon, p.lat);
    const mpp = metersPerPixel(p.lat, c.z);
    const margin = (30000 / mpp) * 0.98;
    assert(q.gx > margin && q.gx < c.w - margin && q.gy > margin && q.gy < c.h - margin, 'pin margin');
  }
  // largest half-extent ~ 30 + 25 km => zoom 10
  assert(c.z === 10, 'cluster zoom ' + c.z);
  // far apart pins => tile cap forces lower zoom
  const far = planCluster({ pins: [{ lon: -124, lat: 40 }, { lon: -95, lat: 41 }], radiusKm: 50 });
  assert(tilesInPxRange(far.originPx.x, far.originPx.y, far.w, far.h).count <= MAX_TILES, 'far cap');
  assert(far.z < 9, 'far zoom lowered ' + far.z);
  // antimeridian cluster: unwrapped, compact
  const am = planCluster({ pins: [{ lon: 179.5, lat: -17 }, { lon: -179.5, lat: -17 }], radiusKm: 20 });
  assert(am.w < 2000, 'antimeridian compact width ' + am.w);
});

await test('estimateMemoryMB is sane', () => {
  const m = estimateMemoryMB(2000, 2000);
  assert(m > 80 && m < 400, 'mem ' + m);
  assert(estimateMemoryMB(500, 500) < m, 'monotone');
});

// ---- decode / mosaic -------------------------------------------------------
await test('decodeTerrariumRGBA formula', () => {
  const px = new Uint8ClampedArray([
    128, 0, 0, 255,     // 0 m
    127, 255, 128, 255, // -0.5 m
    130, 10, 64, 255,   // 522.25 m
    0, 0, 0, 0,         // transparent -> NaN
  ]);
  const e = decodeTerrariumRGBA(px, 2, 2);
  near(e[0], 0, 1e-6, 'zero'); near(e[1], -0.5, 1e-6, 'neg'); near(e[2], 522.25, 1e-4, 'pos');
  assert(Number.isNaN(e[3]), 'transparent NaN');
});

await test('mosaicTiles crop + missing tile -> NaN/nodata', () => {
  const mk = (val) => new Float32Array(TILE * TILE).fill(val);
  const tA = mk(1); tA[5 * TILE + 250] = 77; // marker at local (250,5) of tile (10,20)
  const tiles = [{ tx: 10, ty: 20, elev: tA }, { tx: 11, ty: 20, elev: mk(2) }, { tx: 10, ty: 21, elev: null }, { tx: 11, ty: 21, elev: mk(4) }];
  const originPx = { x: 10 * TILE + 200, y: 20 * TILE + 3 };
  const w = 100, h = 300;
  const { elev, nodata } = mosaicTiles(tiles, originPx, w, h);
  near(elev[(5 - 3) * w + (250 - 200)], 77, 0, 'marker');
  near(elev[0], 1, 0, 'tile A'); near(elev[w - 1], 2, 0, 'tile B');
  const yb = TILE - 3 + 1; // a row in tile row 21
  assert(Number.isNaN(elev[yb * w + 0]) && nodata[yb * w + 0] === 1, 'missing tile NaN');
  near(elev[yb * w + (w - 1)], 4, 0, 'tile D');
  assert(nodata[0] === 0, 'nodata clear');
});

// ---- derived fields --------------------------------------------------------
function checkInvariants(g, label) {
  const n = g.w * g.h;
  let nanOutside = 0, badRel = 0, badSlope = 0, badDW = 0, badSV = 0;
  for (let i = 0; i < n; i++) {
    const nd = g.nodata[i];
    if (!nd && (Number.isNaN(g.elev[i]))) nanOutside++;
    for (const f of [g.slope, g.distWater, g.relief, g.seaView]) if (!Number.isFinite(f[i])) nanOutside++;
    if (g.relief[i] < 0) badRel++;
    if (g.slope[i] < 0) badSlope++;
    if (g.water[i] && g.distWater[i] !== 0) badDW++;
    if (!g.water[i] && g.distWater[i] <= 0) badDW++;
    if (g.seaView[i] < 0 || g.seaView[i] > 1 || (g.water[i] && g.seaView[i] !== 0)) badSV++;
    if (g.water[i] && g.nodata[i]) badDW++;
  }
  assert(nanOutside === 0, `${label}: non-finite derived/elev outside nodata: ${nanOutside}`);
  assert(badRel === 0, `${label}: relief<0 ${badRel}`);
  assert(badSlope === 0, `${label}: slope<0 ${badSlope}`);
  assert(badDW === 0, `${label}: distWater bad ${badDW}`);
  assert(badSV === 0, `${label}: seaView bad ${badSV}`);
}

await test('computeDerived invariants on synthetic grids (3 seeds, 2 places)', () => {
  for (const [lon, lat, r, seed] of [[-121.81, 36.27, 40, 1], [18.4, -33.9, 25, 2], [-155.99, 19.64, 60, 3]]) {
    const g = syntheticTerrain({ lon, lat, radiusKm: r, seed });
    checkInvariants(g, `seed ${seed}`);
    assert(g.stats.waterCells > 0 && g.stats.landCells > 0, 'has land and water');
  }
});

await test('distWater: exact-ish on half-water grid, monotone inland', () => {
  const w = 300, h = 120, n = w * h;
  const elev = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) elev[y * w + x] = x < 100 ? -10 : (x - 99) * 3 + Math.sin(y) * 0.5;
  const g = buildGrid({ z: 11, originPx: { x: 1000 * 256, y: 800 * 256 }, w, h, elev, nodata: null }, { lakes: false });
  const y = 60, cs = g.cellSizeM[y];
  for (let x = 0; x < 100; x++) assert(g.distWater[y * w + x] === 0, 'water 0');
  for (let x = 101; x < w; x++) assert(g.distWater[y * w + x] > g.distWater[y * w + x - 1], 'increasing inland');
  near(g.distWater[y * w + 250], 151 * cs, 151 * cs * 0.01, 'straight-line distance');
  // point water source: chamfer error bounded (<9%) along a diagonal-ish direction
  const e2 = new Float32Array(n).fill(50);
  for (let i = 0; i < n; i++) e2[i] = 50 + (i % 7) * 0.3;
  e2[60 * w + 150] = -1;
  const g2 = buildGrid({ z: 11, originPx: { x: 1000 * 256, y: 800 * 256 }, w, h, elev: e2, nodata: null }, { lakes: false, seaMinFrac: 0 });
  const dx = 40, dy = 25;
  const est = g2.distWater[(60 + dy) * w + 150 + dx];
  const truth = Math.hypot(dx, dy) * g2.cellSizeM[60];
  assert(Math.abs(est - truth) / truth < 0.09, `chamfer error ${(est / truth - 1) * 100}%`);
});

await test('relief matches brute-force square-window max; slope matches central difference', () => {
  const w = 90, h = 70, n = w * h;
  const elev = new Float32Array(n);
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) elev[i] = 100 + rnd() * 900;
  elev[30 * w + 40] = NaN; // nodata hole
  // z=6 at this y so 6 km window is a few cells
  const g = buildGrid({ z: 7, originPx: { x: 60 * 256, y: 40 * 256 }, w, h, elev, nodata: null }, { lakes: false });
  const r = g.reliefRadiusCells;
  assert(r >= 2 && r < 20, 'radius cells ' + r);
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 2) {
    const i = y * w + x;
    if (g.nodata[i]) { assert(g.relief[i] === 0 && g.slope[i] === 0, 'nodata zeroed'); continue; }
    let mx = -Infinity;
    for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++)
      for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) { const v = elev[yy * w + xx]; if (v > mx) mx = v; }
    near(g.relief[i], mx - elev[i], 1e-3, `relief @${x},${y}`);
  }
  const y = 10, x = 10, i = y * w + x, d = g.cellSizeM[y];
  const gx = (elev[i + 1] - elev[i - 1]) / (2 * d), gy = (elev[i + w] - elev[i - w]) / (2 * d);
  near(g.slope[i], Math.hypot(gx, gy), 1e-4, 'slope');
  // neighbors of the NaN hole stay finite (no poisoning)
  for (const j of [30 * w + 39, 30 * w + 41, 29 * w + 40, 31 * w + 40]) assert(Number.isFinite(g.slope[j]) && Number.isFinite(g.relief[j]), 'neighbor finite');
  checkInvariants(g, 'random');
});

await test('nodata block: excluded from water/stats, does not poison neighbors', () => {
  const g0 = syntheticTerrain({ lon: 5, lat: 43, radiusKm: 15, seed: 9 });
  const { w, h } = g0;
  const elev = g0.elev.slice();
  const nodata = new Uint8Array(w * h);
  for (let y = 50; y < 120; y++) for (let x = 60; x < 140; x++) { elev[y * w + x] = NaN; nodata[y * w + x] = 1; }
  const g = buildGrid({ z: g0.z, originPx: g0.originPx, w, h, elev, nodata });
  checkInvariants(g, 'nodata');
  assert(g.stats.nodataCells === 70 * 80, 'nodata count');
  assert(g.stats.landCells + g.stats.waterCells + g.stats.nodataCells === w * h, 'stats partition');
  assert(Number.isFinite(g.stats.minElev) && Number.isFinite(g.stats.maxElev), 'stats finite');
});

await test('lake detection finds the synthetic lake and nothing else', () => {
  const g = syntheticTerrain({ lon: -121.81, lat: 36.27, radiusKm: 40, seed: 1 });
  assert(g.stats.lakeCells >= 40, 'lake cells ' + g.stats.lakeCells);
  let surf = null, inland = 0;
  for (let i = 0; i < g.w * g.h; i++) {
    if (g.water[i] && g.elev[i] > 0) {
      inland++;
      if (surf === null) surf = g.elev[i];
      assert(g.elev[i] === surf, 'all lake cells share one flat surface');
    }
  }
  assert(inland === g.stats.lakeCells, 'lake count matches');
  // lake cells are flat and distWater is 0 there
  // re-run without lakes: those cells become land
  const g2 = { ...g, water: new Uint8Array(g.w * g.h) };
  computeDerived(g2, { lakes: false });
  let land = 0;
  for (let i = 0; i < g.w * g.h; i++) if (g.water[i] && !g2.water[i]) land++;
  assert(land === g.stats.lakeCells, 'lakes disabled');
  // small flat patch (< 40 cells) is not a lake; tilted plane is not a lake
  const w = 60, h = 60, n = w * h, e = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) e[y * w + x] = 100 + x * 0.7 + y * 0.3;
  for (let y = 10; y < 16; y++) for (let x = 10; x < 16; x++) e[y * w + x] = 50; // 36 cells
  for (let y = 30; y < 40; y++) for (let x = 30; x < 40; x++) e[y * w + x] = 60; // 100 cells
  for (let y = 2; y < 58; y++) e[y * w + 55] = 70; // thin 1-cell flat line, 56 cells: not a lake
  const g3 = buildGrid({ z: 11, originPx: { x: 0, y: 300000 }, w, h, elev: e, nodata: null });
  assert(g3.stats.lakeCells === 100, 'only the 100-cell flat patch: ' + g3.stats.lakeCells);
});

await test('synthetic: deterministic, features present', () => {
  const a = syntheticTerrain({ lon: 0, lat: 0, radiusKm: 30, seed: 7 });
  const b = syntheticTerrain({ lon: 0, lat: 0, radiusKm: 30, seed: 7 });
  const c = syntheticTerrain({ lon: 0, lat: 0, radiusKm: 30, seed: 8 });
  let same = true, diff = false;
  for (let i = 0; i < a.elev.length; i++) { if (a.elev[i] !== b.elev[i]) same = false; if (a.elev[i] !== c.elev[i]) diff = true; }
  assert(same, 'deterministic'); assert(diff, 'seed changes terrain');
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = syntheticTerrain({ lon: -70 + seed * 30, lat: -50 + seed * 20, radiusKm: 35, seed });
    assert(g.stats.minElev < -100, 'ocean depth');
    assert(g.stats.maxElev >= 2500 && g.stats.maxElev <= 4100, 'peak range ' + g.stats.maxElev);
    assert(g.stats.lakeCells >= 40, 'lake ' + g.stats.lakeCells);
    // steep mountains somewhere
    let steep = 0; for (let i = 0; i < g.slope.length; i++) if (!g.water[i] && g.slope[i] > 0.6) steep++;
    assert(steep > 100, 'steep cells ' + steep);
    // islands: land components not touching the border
    const { w, h } = g, n = w * h, lab = new Int32Array(n).fill(-1), q = new Int32Array(n);
    let islands = 0;
    for (let s = 0; s < n; s++) {
      if (g.water[s] || lab[s] >= 0) continue;
      let qh = 0, qt = 0, size = 0, border = false; q[qt++] = s; lab[s] = s;
      while (qh < qt) {
        const i = q[qh++]; size++;
        const x = i % w, y = (i / w) | 0;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= n || (j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue;
          if (!g.water[j] && lab[j] < 0) { lab[j] = s; q[qt++] = j; }
        }
      }
      if (!border && size >= 20) islands++;
    }
    assert(islands >= 2, `seed ${seed}: islands ${islands}`);
    checkInvariants(g, 'seed ' + seed);
  }
});

// ---- loader paths with mocked browser APIs ---------------------------------
await test('loader: mocked fetch + createImageBitmap + OffscreenCanvas, one 404 tile and one flaky tile', async () => {
  const saved = { fetch: globalThis.fetch, cib: globalThis.createImageBitmap, oc: globalThis.OffscreenCanvas, warn: console.warn };
  const calls = new Map();
  let failXY = null, flakyXY = null;
  globalThis.fetch = async (url, opts) => {
    const m = /terrarium\/(\d+)\/(\d+)\/(\d+)\.png$/.exec(url);
    const key = `${m[2]}/${m[3]}`;
    calls.set(key, (calls.get(key) || 0) + 1);
    if (!failXY) failXY = key;
    if (key === failXY) return new Response('nope', { status: 404 });
    if (!flakyXY && key !== failXY) flakyXY = key;
    if (key === flakyXY && calls.get(key) === 1) throw new TypeError('network flake');
    // "PNG" payload: 4 bytes encode tile x,y; the fake decoder expands to RGBA for 300 m + x
    return new Response(new Blob([new Uint8Array([+m[2] & 255, +m[3] & 255])]));
  };
  globalThis.createImageBitmap = async (blob, opts) => {
    const b = new Uint8Array(await blob.arrayBuffer());
    return { width: 256, height: 256, tag: b[0], close() {} };
  };
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { this.w = w; this.h = h; }
    getContext() {
      let src = null;
      return {
        clearRect() {}, drawImage(s) { src = s; },
        getImageData: (x, y, w, h) => {
          const d = new Uint8ClampedArray(w * h * 4);
          // elev = 300 + tag + column (sloped, so lake detection leaves it alone)
          for (let i = 0; i < w * h; i++) {
            const v = 300 + src.tag + (i % w) + 32768;
            d[i * 4] = v >> 8; d[i * 4 + 1] = v & 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255;
          }
          return { data: d };
        },
      };
    }
  };
  console.warn = () => {};
  try {
    const prog = [];
    const g = await loadTerrain({ lon: -121.81, lat: 36.27, radiusKm: 10, onProgress: (p) => prog.push(p) });
    const total = prog[0].total;
    assert(total >= 1 && prog.some((p) => p.phase === 'tiles' && p.done === total), 'progress reaches total');
    assert(g.meta.tilesFailed === 1, 'one failed tile ' + g.meta.tilesFailed);
    assert(calls.get(failXY) === 1, '404 not retried');
    assert(calls.get(flakyXY) === 2, 'flaky tile retried once');
    assert(g.stats.nodataCells > 0 && g.stats.landCells > 0, 'partial nodata ' + JSON.stringify(g.stats) + ' ' + total + ' ' + failXY);
    let ok = true;
    for (let i = 0; i < g.w * g.h; i++) if (!g.nodata[i] && !(g.elev[i] >= 300 && g.elev[i] < 811)) ok = false;
    assert(ok, 'decoded elevations');
    checkInvariants(g, 'mock loader');
    const p2 = await loadTerrainForCluster({ pins: [{ lon: -121.81, lat: 36.27 }, { lon: -121.7, lat: 36.4 }], radiusKm: 8 });
    assert(p2.w > 0 && p2.meta.pins.length === 2, 'cluster loader');
    // total failure: fetch missing / throws -> all nodata, no throw
    globalThis.fetch = async () => new Response('', { status: 403 });
    const g3 = await loadTerrain({ lon: 0, lat: 0, radiusKm: 3 });
    assert(g3.stats.nodataCells === g3.w * g3.h, 'all nodata');
    checkInvariants(g3, 'all nodata');
    // big request with nothing coming through: fail fast with a clear message, not 100 x retries
    let nCalls = 0;
    globalThis.fetch = async () => { nCalls++; throw new TypeError('Failed to fetch'); };
    let err = null;
    try { await loadTerrain({ lon: 0, lat: 0, radiusKm: 60, z: 11, retries: 0 }); } catch (e) { err = e; }
    const nTiles = (() => { const q = planSquare({ lon: 0, lat: 0, radiusKm: 60, z: 11 }); return tilesInPxRange(q.originPx.x, q.originPx.y, q.w, q.h).count; })();
    assert(err && /could not be downloaded/.test(err.message), 'fails fast with a message: ' + (err && err.message));
    assert(nCalls < nTiles, `stopped early (${nCalls} fetch calls for ${nTiles} tiles)`);
  } finally {
    globalThis.fetch = saved.fetch; globalThis.createImageBitmap = saved.cib; globalThis.OffscreenCanvas = saved.oc; console.warn = saved.warn;
  }
});

// ---- sea vs inland basins below sea level ----------------------------------
await test('inland basins below 0 m stay land; edge-connected and huge regions are sea; flat basin floors are lakes', () => {
  const w = 200, h = 200, n = w * h;
  const elev = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let e = 30 + 0.8 * x + 3 * Math.sin(x * 0.31) * Math.cos(y * 0.27);   // rolling land rising east
    if (x < 20) e = -50 - (20 - x) * 4;                                      // ocean along the west edge
    if (x >= 20 && x < 24) e = 1 + (x - 20);                                 // beach
    const d1 = Math.hypot(x - 70, y - 60);                                   // Death-Valley-like dry basin (sloped floor, -86 m)
    if (d1 < 12) e = -86 + d1 * 6 + 0.7 * Math.sin(x * 1.7 + y);
    const d2 = Math.hypot(x - 140, y - 140);                                 // Dead-Sea-like lake, flat at -430 m
    if (d2 < 10) e = -430; else if (d2 < 14) e = -430 + (d2 - 10) * 120;
    elev[i] = e;
  }
  const g = buildGrid({ z: 11, originPx: { x: 345000, y: 812000 }, w, h, elev: elev.slice() });
  const at = (x, y) => g.water[y * w + x];
  assert(at(5, 100) === 1 && at(0, 0) === 1, 'edge ocean is sea');
  assert(at(70, 60) === 0 && at(64, 58) === 0, 'dry basin below sea level is land');
  assert(at(140, 140) === 1, 'flat basin floor below sea level is a lake');
  assert(g.stats.basinCells > 0 && g.stats.lakeCells > 200, `basin ${g.stats.basinCells} lake ${g.stats.lakeCells}`);
  // the dry basin is land for growth: slope finite, distWater > 0
  assert(g.distWater[60 * w + 70] > 0, 'basin distWater > 0');
  // a huge enclosed depression (> 2% of the grid, e.g. the Caspian) is sea even off the edge
  const e2 = new Float32Array(n).fill(40);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - 100, y - 100) < 40) e2[y * w + x] = -28 - 0.5 * Math.hypot(x - 100, y - 100) * Math.random();
  const g2 = buildGrid({ z: 11, originPx: { x: 345000, y: 812000 }, w, h, elev: e2 }, { lakes: false });
  assert(g2.water[100 * w + 100] === 1 && g2.stats.basinCells === 0, 'large enclosed basin is sea');
  // markSea is a no-op on an all-sea edge strip and on a basin touching nodata (unknown, may hide sea)
  const g3 = { w: 10, h: 10, water: new Uint8Array(100), nodata: new Uint8Array(100) };
  for (let i = 0; i < 100; i++) { const x = i % 10, y = (i / 10) | 0; if (x > 3 && x < 7 && y > 3 && y < 7) g3.water[i] = 1; }
  g3.nodata[3 * 10 + 5] = 1;
  assert(markSea(g3) === 0 && g3.water[55] === 1, 'basin next to nodata stays water');
});

// ---- performance -----------------------------------------------------------
await test('timing: 2000x2000 synthetic grid computeDerived < 1500 ms', () => {
  const lat = 36.27;
  const r = metersPerPixel(lat, 11) * 0.9999; // km so that 2*ceil(r*1000/mpp) == 2000
  let t0 = now();
  const g = syntheticTerrain({ lon: -121.81, lat, radiusKm: r, z: 11, seed: 1 });
  const tGen = now() - t0;
  assert(g.w === 2000 && g.h === 2000, `size ${g.w}x${g.h}`);
  g.water = new Uint8Array(g.w * g.h);
  const T = computeDerived(g); // second run (JIT warm)
  timings.push(`  2000x2000 synthetic generation (incl. first computeDerived): ${tGen.toFixed(0)} ms`);
  timings.push(`  computeDerived first run:  ${fmt(g.meta.derivedMs)}`);
  timings.push(`  computeDerived second run: ${fmt(T)}`);
  timings.push(`  stats: ${JSON.stringify(g.stats)}`);
  timings.push(`  estimateMemoryMB(2000,2000) = ${estimateMemoryMB(2000, 2000).toFixed(0)} MB`);
  assert(g.meta.derivedMs.total < 1500, 'first run ' + g.meta.derivedMs.total);
  assert(T.total < 1500, 'second run ' + T.total);
  checkInvariants(g, '2000x2000');
});
function fmt(T) { return Object.entries(T).map(([k, v]) => `${k}=${v.toFixed(0)}ms`).join(' '); }

console.log(results.join('\n'));
console.log('\nTimings:\n' + timings.join('\n'));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
