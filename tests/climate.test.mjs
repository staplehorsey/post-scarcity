// Node 22 offline tests for src/climate.js, src/data/climate-fallback.js and the fixtures.
// Run: node tests/climate.test.mjs        (add --table to print the fixture validation tables)
import {
  CLIMATE, loadClimate, clearClimateCache, parsePowerClimatology, parseOpenMeteoDaily, completeNormals,
  buildClimateGrid, siteFromGrid, downscale, comfort, climateDesirability, upsample, sampleClimate, describeCell, hazards,
  comfortMonth, comfortFromNormals, scoreFromDays, apparentTemperature, satVapourPressure, dewPoint, normCdf,
  dayLengthHours, solarDeclination, wetDayFraction, dailySigma, MONTH_DAYS,
} from '../src/climate.js';
import { modelNormals, seaLevelTempZonal, prevailingWindFrom } from '../src/data/climate-fallback.js';
import { FIXTURES, PUBLISHED_RANKINGS, sunFractionFromHours } from '../src/data/climate-fixtures.js';
import { buildGrid } from '../src/terrain.js';
import { lonLatToGlobalPx, metersPerPixel } from '../src/geo.js';

let passed = 0, failed = 0;
const results = [], notes = [];
async function test(name, fn) {
  try { await fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n       ') : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function near(a, b, tol, msg) { if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg}: ${a} vs ${b} (tol ${tol})`); }
const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => sum(a) / a.length;

// ---- synthetic terrain: elevation from a function of (km east, km north) of the grid centre
// (land gets a 0.4 m ripple so that exactly flat ground is not taken for a lake; `still` exempts a real lake)
function mkGrid(fn, { W = 400, lat = 40, lon = -100, z = 9, still = null } = {}) {
  const c = lonLatToGlobalPx(lon, lat, z);
  const originPx = { x: Math.round(c.x - W / 2), y: Math.round(c.y - W / 2) };
  const km = metersPerPixel(lat, z) / 1000;
  const elev = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const e = (x + 0.5 - W / 2) * km, n = -(y + 0.5 - W / 2) * km;
    let v = fn(e, n);
    if (v > 0 && !(still && still(e, n))) v += 0.4 * Math.sin(x * 1.3) * Math.cos(y * 1.7) + 0.4;
    elev[y * W + x] = v;
  }
  const g = buildGrid({ z, originPx, w: W, h: W, elev });
  g.km = km;
  return g;
}
// climate-grid cell index nearest (km east, km north)
function cellAt(grid, cg, e, n) {
  const gx = grid.w / 2 + e / grid.km, gy = grid.h / 2 - n / grid.km;
  const cx = Math.max(0, Math.min(cg.cw - 1, Math.floor(gx / cg.f))), cy = Math.max(0, Math.min(cg.ch - 1, Math.floor(gy / cg.f)));
  return cy * cg.cw + cx;
}
// flat regional normals: a continental mid-latitude climate, westerly wind
function flatNormals(lat = 40, over = {}) {
  const north = lat >= 0;
  const cyc = (mean, amp) => Array.from({ length: 12 }, (_, m) => mean + amp * Math.cos((2 * Math.PI * (m - (north ? 6.5 : 0.5))) / 12));
  const tmean = cyc(12, 11);
  return {
    source: 'model', lat, lon: -100, elevM: null, footprintKm: 1e5,
    tmean, tmax: tmean.map((t) => t + 7), tmin: tmean.map((t) => t - 7), precip: Array(12).fill(60), rh: Array(12).fill(60),
    wind: Array(12).fill(3.5), windDir: Array(12).fill(270), sun: Array(12).fill(0.6), cloud: Array(12).fill(0.4),
    sst: cyc(14, 3), marineLayer: Array(12).fill(0), ...over,
  };
}
const NONE = { lapse: false, maritime: false, insolation: false, pooling: false, wind: false, orographic: false, fog: false, humidity: false };
const noNaN = (o) => { for (const k of Object.keys(o)) { const a = o[k]; if (a instanceof Float32Array) for (let i = 0; i < a.length; i++) if (a[i] !== a[i] || !Number.isFinite(a[i])) return `${k}[${i}] = ${a[i]}`; } return null; };

// =============================================================================================
// physical helpers
// =============================================================================================
await test('saturation vapour pressure, dew point, day length, declination', () => {
  near(satVapourPressure(20), 23.4, 0.15, 'es(20 C) hPa');           // tabulated 23.37-23.39 hPa
  near(satVapourPressure(0), 6.11, 0.02, 'es(0 C) hPa');
  near(dewPoint(20, 50), 9.3, 0.15, 'dew point at 20 C, 50%');        // standard psychrometric value 9.3 C
  near(dewPoint(30, 100), 30, 1e-6, 'saturated air');
  near(dayLengthHours(0, 80), 12, 0.1, 'equator');
  near(dayLengthHours(45, 172), 15.4, 0.15, '45 N at the June solstice');
  near(dayLengthHours(45, 355), 8.6, 0.15, '45 N at the December solstice');
  near(solarDeclination(172) * 180 / Math.PI, 23.44, 0.1, 'June solstice declination');
  near(normCdf(0), 0.5, 1e-7, 'Phi(0)'); near(normCdf(1.96), 0.975, 1e-4, 'Phi(1.96)'); near(normCdf(-1), 0.158655, 1e-5, 'Phi(-1)');
});

await test('Steadman apparent temperature: hand calculations', () => {
  // AT = Ta + 0.33 e - 0.70 ws - 4.00
  near(apparentTemperature(30, 21.2, 0), 33.0, 0.01, '30 C, 21.2 hPa, calm');
  near(apparentTemperature(25, 14.0, 3), 25 + 4.62 - 2.1 - 4, 1e-9, '25 C, 14 hPa, 3 m/s = 23.52');
  near(apparentTemperature(5, 6, 6), 5 + 1.98 - 4.2 - 4, 1e-9, 'cold and windy = -1.22');
});

await test('comfort index for one month: hand calculation', () => {
  // tmax 25, tmean 20, tmin 15, rh 60%, wind 3 m/s, dry, 35 N, mid-season
  // e = 0.60 * es(20) = 0.60 * 23.33 = 14.0 hPa; AT = 25 + 0.33*14.0 - 2.1 - 4 = 23.52
  // sigma = 0.8 + 0.18*10 + 0.04*15*(1 + 0.6*0.5) = 3.38
  // P(15 < AT < 30) = Phi(6.48/3.38) - Phi(-8.52/3.38) = Phi(1.917) - Phi(-2.521) = 0.9724 - 0.0059 = 0.9665
  const r = comfortMonth({ tmax: 25, tmean: 20, tmin: 15, rh: 60, wind: 3, precip: 0, sun: 0.7, absLat: 35, coolSeason: 0.5 });
  near(r.apparentHigh, 23.52, 0.03, 'apparent high');
  near(r.sigma, 3.38, 1e-9, 'sigma');
  near(r.comfortable, 0.9665, 0.002, 'share of comfortable days');
  near(r.hot, 1 - normCdf((32 - r.apparentHigh) / 3.38), 1e-12, 'hot share');
  assert(r.hot < 0.01 && r.cold < 1e-6, 'no stress');
  // rain: 130 mm in the month = half the days wet, three quarters of those spoiled -> x (1 - 0.375)
  const w = comfortMonth({ tmax: 25, tmean: 20, tmin: 15, rh: 60, wind: 3, precip: 130, sun: 0.7, absLat: 35, coolSeason: 0.5 });
  near(w.rainy, 0.5, 1e-12, 'wet-day share at 130 mm');
  near(w.comfortable, r.comfortable * 0.625, 1e-9, 'rain spoils 37.5% of the days');
  // a 41 C desert afternoon is heat stress, a -5 C high is cold stress
  const hot = comfortMonth({ tmax: 41, tmean: 35, tmin: 29, rh: 30, wind: 3, precip: 0, sun: 0.9, absLat: 33, coolSeason: 0 });
  assert(hot.hot > 0.95 && hot.comfortable < 0.02 && hot.extremeHeat > 0.9, 'Phoenix July is heat stress');
  const cold = comfortMonth({ tmax: -5, tmean: -10, tmin: -15, rh: 70, wind: 3, precip: 20, sun: 0.5, absLat: 45, coolSeason: 1 });
  assert(cold.cold > 0.9 && cold.comfortable < 1e-3, 'a -5 C high is cold stress');
  // score: 300 comfortable, no stress, 300 sunny = 1; nothing = 0.2 from "no stress"
  near(scoreFromDays(300, 0, 0, 300), 1, 1e-12, 'best score');
  near(scoreFromDays(0, 0, 0, 0), 0.2, 1e-12, 'empty score');
  near(scoreFromDays(150, 75, 0, 150), 0.65 * 0.5 + 0.2 * 0.5 + 0.15 * 0.5, 1e-12, 'mid score');
  near(dailySigma(10, 35, 0.5), 3.38, 1e-9, 'dailySigma');
  near(wetDayFraction(0), 0, 0, 'dry'); near(wetDayFraction(130), 0.5, 1e-12, 'half');
});

// =============================================================================================
// downscaling physics on synthetic terrain
// =============================================================================================
await test('lapse: higher is cooler by the stated rate', () => {
  // a plane rising eastward 0..2000 m, no sea
  const g = mkGrid((e) => 1000 + 20 * e, { W: 300 });
  const N = flatNormals(40);
  const F = downscale(g, N, { effects: { ...NONE, lapse: true } });
  const cg = F.cg, n = cg.n, a = cellAt(g, cg, -20, 0), b = cellAt(g, cg, 20, 0);
  const dzKm = (cg.elev[b] - cg.elev[a]) / 1000;
  assert(dzKm > 0.7, 'the test slope rises: ' + dzKm);
  // July: mean lapse = summer 6.0 K/km, maxima +1.0, minima -1.5; January: 5.0 (nearly; mid-month phase)
  const warm = (m) => 0.5 + 0.5 * Math.cos((2 * Math.PI * (m - 6.5)) / 12);
  for (const m of [0, 6]) {
    const lm = CLIMATE.lapseMeanWinter + (CLIMATE.lapseMeanSummer - CLIMATE.lapseMeanWinter) * warm(m);
    near(F.tmax[m * n + a] - F.tmax[m * n + b], (lm + CLIMATE.lapseMaxExtra) * dzKm, 1e-3, `tmax lapse, month ${m}`);
    near(F.tmin[m * n + a] - F.tmin[m * n + b], (lm - CLIMATE.lapseMinLess) * dzKm, 1e-3, `tmin lapse, month ${m}`);
    near(F.tmean[m * n + a] - F.tmean[m * n + b], lm * dzKm, 1e-3, `tmean lapse, month ${m}`);
  }
  assert(CLIMATE.lapseMeanSummer <= 6.5 && CLIMATE.lapseMeanWinter >= 4, 'lapse rates within the published range');
  // the regional value is reproduced on average over the reference area (all land here)
  let s = 0, c = 0; for (let i = 0; i < n; i++) if (cg.land[i]) { s += F.tmean[6 * n + i]; c++; }
  near(s / c, N.tmean[6], 0.05, 'regional mean preserved');
  // with elevM given, the normals refer to that elevation
  const F2 = downscale(g, { ...N, elevM: 1000 }, { effects: { ...NONE, lapse: true } });
  const mid = cellAt(g, cg, 0, 0);
  near(F2.tmean[6 * n + mid], N.tmean[6] - 6.0 * warm(6) * 0 - (CLIMATE.lapseMeanWinter + (CLIMATE.lapseMeanSummer - CLIMATE.lapseMeanWinter) * warm(6)) * (cg.elev[mid] - 1000) / 1000, 1e-3, 'anchored at elevM');
});

await test('insolation: sun-facing slopes get more winter sun (both hemispheres), flat ground = 1', () => {
  // an east-west ridge: south face south of the crest, north face north of it; slope 0.3 (17 deg)
  const ridge = (e, n) => 200 + Math.max(0, 1500 - 300 * Math.abs(n));
  for (const lat of [45, -45]) {
    const g = mkGrid(ridge, { W: 300, lat, z: 10 });
    const F = downscale(g, flatNormals(lat), { effects: { ...NONE, insolation: true } });
    const cg = F.cg, n = cg.n;
    const south = cellAt(g, cg, 0, -2.5), northF = cellAt(g, cg, 0, 2.5), flat = cellAt(g, cg, 0, -12);
    const winter = lat > 0 ? 0 : 6, summer = lat > 0 ? 6 : 0;
    const sunny = lat > 0 ? south : northF, shady = lat > 0 ? northF : south;
    assert(F.sunRatio[winter * n + sunny] > 1.4, `winter sun-facing slope gets > 1.4x flat (${F.sunRatio[winter * n + sunny].toFixed(2)}) at ${lat}`);
    assert(F.sunRatio[winter * n + shady] < 0.5, `winter pole-facing slope gets < 0.5x flat (${F.sunRatio[winter * n + shady].toFixed(2)}) at ${lat}`);
    near(F.sunRatio[winter * n + flat], 1, 0.03, 'open flat ground');
    // hand check, noon geometry at 45 deg in mid-January: sun altitude 23.8 deg, slope 16.7 deg:
    // beam on the sun-facing slope / flat = sin(40.5)/sin(23.8) = 1.61; the daily ratio is a bit
    // higher (low morning and afternoon sun gains even more) and diffuse dilutes it: expect 1.4..2.1
    assert(F.sunRatio[winter * n + sunny] < 2.1, 'winter ratio in the hand-calculated range');
    // in summer the contrast nearly vanishes
    const dS = F.sunRatio[summer * n + sunny] - F.sunRatio[summer * n + shady], dW = F.sunRatio[winter * n + sunny] - F.sunRatio[winter * n + shady];
    assert(dS < 0.4 * dW && dS > 0, `summer contrast (${dS.toFixed(2)}) much smaller than winter (${dW.toFixed(2)})`);
    // warmer afternoons and more sunshine on the sunny side in winter
    assert(F.tmax[winter * n + sunny] > F.tmax[winter * n + shady] + 1, 'sunny side warmer by day');
    assert(F.sun[winter * n + sunny] >= F.sun[winter * n + shady], 'sunny side has at least as much sunshine');
  }
});

await test('insolation: a deep valley loses winter sun to the horizon', () => {
  // an east-west trench 1200 m deep, 4 km wide floor, at 47 N
  const g = mkGrid((e, n) => 1500 - 1200 * Math.max(0, Math.min(1, (5 - Math.abs(n)) / 3)), { W: 300, lat: 47, z: 10 });
  const F = downscale(g, flatNormals(47), { effects: { ...NONE, insolation: true } });
  const cg = F.cg, n = cg.n, floor = cellAt(g, cg, 0, -1.9), plateau = cellAt(g, cg, 0, 20);
  assert(F.sun[0 * n + floor] < 0.6 * F.sun[0 * n + plateau], `January sunshine on the shaded side of the floor (${F.sun[floor].toFixed(2)}) well below the plateau (${F.sun[plateau].toFixed(2)})`);
  assert(F.sun[6 * n + floor] > 0.85 * F.sun[6 * n + plateau], 'July sun reaches the floor');
});

await test('maritime: the coast is milder (cooler summer days, warmer winter nights, smaller swings)', () => {
  // sea west of -30 km, flat land at 20 m
  const g = mkGrid((e) => (e < -30 ? -50 : 20), { W: 400 });
  const N = flatNormals(40);
  const F = downscale(g, N, { effects: { ...NONE, maritime: true } });
  const cg = F.cg, n = cg.n, coast = cellAt(g, cg, -28, 0), mid = cellAt(g, cg, 0, 0), inland = cellAt(g, cg, 40, 0);
  assert(F.hasSea, 'sea detected');
  assert(F.marine[coast] > 0.85 && F.marine[inland] < 0.12 && F.marine[mid] > F.marine[inland], 'marine influence decays inland');
  near(F.marine[mid], Math.exp(-30 / 30), 0.06, 'e-fold at 30 km');
  assert(F.tmax[6 * n + coast] < F.tmax[6 * n + inland] - 4, `July high cooler at the coast (${F.tmax[6 * n + coast].toFixed(1)} vs ${F.tmax[6 * n + inland].toFixed(1)})`);
  assert(F.tmin[0 * n + coast] > F.tmin[0 * n + inland] + 3, `January low warmer at the coast (${F.tmin[coast].toFixed(1)} vs ${F.tmin[inland].toFixed(1)})`);
  const range = (i) => F.tmax[6 * n + i] - F.tmin[0 * n + i];
  assert(range(coast) < range(mid) && range(mid) < range(inland), 'annual range grows inland');
  assert(F.wind[6 * n + coast] > F.wind[6 * n + inland], 'sea breeze: windier at the coast in summer');
  // a 600 m coastal range blocks the marine air: same distance, far less influence behind it
  const g2 = mkGrid((e) => (e < -30 ? -50 : 20 + 600 * Math.exp(-(((e + 15) / 5) ** 2))), { W: 400 });
  const F2 = downscale(g2, N, { effects: { ...NONE, maritime: true } });
  assert(F2.marine[cellAt(g2, F2.cg, 0, 0)] < 0.5 * F.marine[mid], 'range blocks marine air');
  // (each run reproduces the regional mean, so compare contrasts within a run, not absolute values)
  const mid2 = cellAt(g2, F2.cg, 0, 0), coast2 = cellAt(g2, F2.cg, -28, 0);
  assert(F2.tmax[6 * n + mid2] - F2.tmax[6 * n + coast2] > F.tmax[6 * n + mid] - F.tmax[6 * n + coast] + 0.8, 'a bigger coast-to-inland contrast behind the coastal range');
});

await test('cold-air pooling: valley floors are colder at night than the slopes above them', () => {
  // a north-south valley 400 m deep with a flat 1.5 km floor and 1.5 km walls between broad ridges
  const g = mkGrid((e) => 800 + 400 * Math.min(1, Math.max(0, (Math.abs(e) - 0.75) / 1.5)), { W: 300, z: 10 });
  const N = flatNormals(40);
  const F = downscale(g, N, { effects: { ...NONE, pooling: true } });
  const cg = F.cg, n = cg.n, floor = cellAt(g, cg, 0, 0), slope = cellAt(g, cg, 2.0, 0), ridge = cellAt(g, cg, 12, 0);
  assert(F.pool[floor] > 0.5, `floor pools (${F.pool[floor].toFixed(2)})`);
  assert(F.tmin[0 * n + floor] < F.tmin[0 * n + slope] - 1.5, `January night colder on the floor (${F.tmin[floor].toFixed(1)}) than on the slope (${F.tmin[slope].toFixed(1)})`);
  assert(F.tmin[0 * n + floor] < F.tmin[0 * n + ridge], 'and colder than the ridge despite being lower (inversion)');
  near(F.tmax[0 * n + floor], F.tmax[0 * n + slope], 1e-3, 'days unaffected');
  // with the lapse rate on as well, the floor is still colder at night than the slope 330 m above it
  const F2 = downscale(g, N, { effects: { ...NONE, pooling: true, lapse: true } });
  assert(F2.tmin[0 * n + floor] < F2.tmin[0 * n + slope], 'inversion survives the lapse rate');
  // windy or cloudy climates pool less
  const F3 = downscale(g, flatNormals(40, { wind: Array(12).fill(9), sun: Array(12).fill(0.2) }), { effects: { ...NONE, pooling: true } });
  assert(F3.tmin[slope] - F3.tmin[floor] < 0.5 * (F.tmin[slope] - F.tmin[floor]), 'wind and cloud weaken pooling');
});

await test('orographic rain: windward slopes wetter, lee side drier (rain shadow)', () => {
  // a north-south range 1800 m high; wind from the west
  const g = mkGrid((e) => 100 + 1800 * Math.exp(-((e / 12) ** 2)), { W: 400 });
  const N = flatNormals(40);
  const F = downscale(g, N, { effects: { ...NONE, orographic: true } });
  const cg = F.cg, n = cg.n;
  const upwindPlain = cellAt(g, cg, -40, 0), windward = cellAt(g, cg, -9, 0), lee = cellAt(g, cg, 9, 0), leePlain = cellAt(g, cg, 30, 0);
  const p = (i) => F.precip[i];
  assert(p(windward) > 1.6 * p(upwindPlain), `windward slope wetter (${p(windward).toFixed(0)} vs ${p(upwindPlain).toFixed(0)} mm)`);
  assert(p(lee) < 0.6 * p(windward), `lee slope drier than windward at the same height (${p(lee).toFixed(0)} vs ${p(windward).toFixed(0)})`);
  assert(p(leePlain) < 0.6 * p(upwindPlain), `rain shadow on the lee plain (${p(leePlain).toFixed(0)} vs ${p(upwindPlain).toFixed(0)})`);
  // turn the wind round and the pattern flips
  const Fe = downscale(g, flatNormals(40, { windDir: Array(12).fill(90) }), { effects: { ...NONE, orographic: true } });
  assert(Fe.precip[leePlain] > Fe.precip[upwindPlain], 'pattern follows the wind');
  // the regional total is preserved over the reference area (all land), within the clamp's effect
  let s = 0, c = 0; for (let i = 0; i < n; i++) if (cg.land[i]) { s += F.precip[i]; c++; }
  near(s / c, 60, 6, 'regional mean precipitation roughly preserved');
});

await test('wind: ridges exposed, lee slopes and valleys sheltered', () => {
  const g = mkGrid((e) => 100 + 900 * Math.exp(-((e / 4) ** 2)), { W: 300, z: 10 });
  const F = downscale(g, flatNormals(40), { effects: { ...NONE, wind: true } });
  const cg = F.cg, crest = cellAt(g, cg, 0, 0), leeFoot = cellAt(g, cg, 6, 0), windFoot = cellAt(g, cg, -6, 0), plain = cellAt(g, cg, -25, 0);
  assert(F.wind[crest] > 1.2 * F.wind[plain], `crest windier than the plain (${F.wind[crest].toFixed(1)} vs ${F.wind[plain].toFixed(1)})`);
  assert(F.wind[leeFoot] < 0.8 * F.wind[windFoot], `lee foot sheltered (${F.wind[leeFoot].toFixed(1)} vs ${F.wind[windFoot].toFixed(1)})`);
});

await test('fog belt: applied only on marine-layer coasts, below the inversion, near the sea', () => {
  // sea in the west, a coastal bench at 30 m, a 900 m ridge 12 km inland
  const terr = (e) => (e < -30 ? -50 : 30 + 870 * Math.exp(-(((e + 18) / 4) ** 2)));
  const g = mkGrid(terr, { W: 400 });
  const ml = [0, 0, 0, 0.3, 0.7, 1, 1, 1, 0.8, 0.4, 0, 0];
  const F = downscale(g, flatNormals(36, { marineLayer: ml }), { effects: { ...NONE, maritime: true, fog: true } });
  const cg = F.cg, n = cg.n, bench = cellAt(g, cg, -29, 0), ridge = cellAt(g, cg, -18, 0), inland = cellAt(g, cg, 40, 0);
  assert(F.fogBelt[bench] > 0.6 && F.fogBelt[ridge] === 0 && F.fogBelt[inland] < 0.02, 'belt hugs the low coast');
  assert(F.sun[6 * n + bench] < 0.7 * F.sun[6 * n + ridge], `July: grey bench (${F.sun[6 * n + bench].toFixed(2)}), sunny ridge above the fog (${F.sun[6 * n + ridge].toFixed(2)})`);
  near(F.sun[0 * n + bench], F.sun[0 * n + ridge], 1e-4, 'no fog effect in January');
  // no marine layer in the normals -> no fog anywhere
  const F0 = downscale(g, flatNormals(36), { effects: { ...NONE, maritime: true, fog: true } });
  near(F0.sun[6 * n + bench], F0.sun[6 * n + ridge], 1e-4, 'not applied without a marine layer');
  // completeNormals infers a marine layer from land-sea contrast in summer, none in a warm-sea climate
  const cal = completeNormals({ ...flatNormals(36), marineLayer: undefined, tmax: flatNormals(36).tmax.map((t) => t + 6), sst: Array(12).fill(14) }, { hasSea: true });
  assert(cal.marineLayer[6] > 0.6 && cal.marineLayer[0] === 0, 'cool sea under hot land: summer marine layer');
  const fl = completeNormals({ ...flatNormals(26), marineLayer: undefined, sst: Array(12).fill(28) }, { hasSea: true });
  assert(Math.max(...fl.marineLayer) < 0.05, 'warm sea: none');
});

await test('humidity: higher near water, lower at altitude', () => {
  // a lake (flat surface) in a plain that rises gently eastward; no sea
  const g = mkGrid((e, n) => (Math.hypot(e + 20, n) < 6 ? 300 : 300.5 + Math.max(0, e) * 30), { W: 400, still: (e, n) => Math.hypot(e + 20, n) < 6 });
  const N = flatNormals(40);
  const F = downscale(g, N, { effects: { ...NONE, humidity: true } });
  const cg = F.cg, n = cg.n, shore = cellAt(g, cg, -13, 0), far = cellAt(g, cg, -5, 30), high = cellAt(g, cg, 40, 0);
  assert(g.stats.lakeCells > 0 && !F.hasSea, 'lake detected, no sea');
  assert(F.rh[6 * n + shore] > F.rh[6 * n + far] + 2, `more humid by the lake (${F.rh[6 * n + shore].toFixed(1)} vs ${F.rh[6 * n + far].toFixed(1)})`);
  assert(F.rh[6 * n + high] < F.rh[6 * n + far], 'drier air aloft (temperature held fixed)');
});

// =============================================================================================
// whole pipeline: no NaN, ranges, determinism, sampling, desirability, hazards
// =============================================================================================
function coastalTerrain(W = 500, lat = 36.5) {
  // sea in the west, plain, 900 m coast range with gaps, inland valley, 2800 m range in the east
  return mkGrid((e, n) => {
    if (e < -45) return -30 + (e + 45) * 8;
    return 3 + 4 * (e + 45) + 900 * Math.exp(-(((e + 22) / 7) ** 2)) * (0.65 + 0.35 * Math.sin(n / 6)) +
      2700 * Math.exp(-(((e - 38) / 14) ** 2)) * (0.8 + 0.2 * Math.cos(n / 9 + e / 5)) + 40 * Math.sin(e / 2.2) * Math.sin(n / 1.7);
  }, { W, lat, lon: -121.9, z: 9 });
}
let PIPE = null;
await test('pipeline on a coastal mountain terrain: finite, in range, deterministic', async () => {
  const g = coastalTerrain();
  const site = siteFromGrid(g);
  assert(site.hasSea && Math.abs(site.seaBearing - 270) < 20, 'sea to the west: ' + site.seaBearing);
  const N = await loadClimate({ bbox: g.bbox, site, providers: [] });
  assert(N.source === 'model' && N.fallbackReason, 'built-in model used');
  const F = downscale(g, N), O = comfort(F), D = climateDesirability(g, O), H = hazards(F, O);
  PIPE = { g, N, F, O, D, H };
  for (const [name, o] of [['fields', F], ['comfort', O], ['hazards', H], ['desir', { D }]]) { const bad = noNaN(o); assert(!bad, `${name}: ${bad}`); }
  const cg = F.cg, n = cg.n;
  assert(F.tmax.length === 12 * n && O.comfortableByMonth.length === 12 * n && D.length === g.w * g.h, 'shapes');
  for (let m = 0; m < 12; m++) for (let i = 0; i < n; i++) {
    const k = m * n + i;
    if (!(F.tmax[k] >= F.tmin[k] && F.tmax[k] < 60 && F.tmin[k] > -60)) throw new Error(`temperature out of range at ${k}: ${F.tmin[k]}..${F.tmax[k]}`);
    if (!(F.rh[k] >= 3 && F.rh[k] <= 100 && F.sun[k] >= 0.02 && F.sun[k] <= 0.98 && F.wind[k] >= 0.3 && F.precip[k] >= 0)) throw new Error(`field out of range at ${k}`);
    if (!(O.comfortableByMonth[k] >= 0 && O.comfortableByMonth[k] <= MONTH_DAYS[m] + 1e-3)) throw new Error('comfortable days in month out of range');
  }
  for (let i = 0; i < n; i++) {
    let s = 0; for (let m = 0; m < 12; m++) s += O.comfortableByMonth[m * n + i];
    if (Math.abs(s - O.comfortableDays[i]) > 0.02) throw new Error('months do not sum to the year');
    if (!(O.comfortableDays[i] <= 365.3 && O.hotDays[i] + O.coldDays[i] <= 365.3 && O.climateScore[i] >= 0 && O.climateScore[i] <= 1)) throw new Error('annual outputs out of range');
    if (!(O.sunnyDays[i] >= 0 && O.sunnyDays[i] <= 365.3 && O.rainyDays[i] >= 0 && O.rainyDays[i] <= 365.3)) throw new Error('sunny/rainy out of range');
  }
  let mn = 1, mx = 0;
  for (let i = 0; i < D.length; i++) {
    const v = D[i];
    if (!(v >= 0 && v <= 1)) throw new Error('desirability out of 0..1');
    if ((g.water[i] || g.nodata[i]) && v !== 0) throw new Error('desirability must be 0 on water');
    if (!g.water[i]) { if (v < mn) mn = v; if (v > mx) mx = v; }
  }
  assert(mx - mn > 0.5, `desirability has contrast on land (${mn.toFixed(2)}..${mx.toFixed(2)})`);
  // deterministic
  const F2 = downscale(g, N), O2 = comfort(F2), D2 = climateDesirability(g, O2);
  for (const k of ['tmax', 'tmin', 'precip', 'sun', 'wind', 'rh']) for (let i = 0; i < F[k].length; i += 7) if (F[k][i] !== F2[k][i]) throw new Error('not deterministic: ' + k);
  for (let i = 0; i < D.length; i += 11) if (D[i] !== D2[i]) throw new Error('desirability not deterministic');
});

await test('pipeline: the patterns are the expected ones', () => {
  const { g, F, O, N } = PIPE, cg = F.cg, n = cg.n;
  const coast = cellAt(g, cg, -43, 2), valley = cellAt(g, cg, 2, 2), peak = cellAt(g, cg, 38, 0);
  assert(F.tmax[6 * n + coast] < F.tmax[6 * n + valley] - 3, 'cool coast, hot inland valley in July');
  assert(F.tmin[0 * n + coast] > F.tmin[0 * n + valley], 'milder winter nights at the coast');
  assert(F.tmax[6 * n + peak] < F.tmax[6 * n + valley] - 10, 'cold summit');
  assert(O.comfortableDays[coast] > O.comfortableDays[peak] + 80, 'coast far more comfortable than the summit');
  assert(O.coldDays[peak] > 60 && O.coldDays[coast] < 2, 'cold stress on the summit only');
  assert(O.hotDays[valley] > O.hotDays[coast], 'heat stress inland, not at the coast');
  assert(Math.max(...N.marineLayer) > 0.5, 'cool-current coast has a summer marine layer in the model');
  assert(F.sun[6 * n + coast] < F.sun[6 * n + valley], 'summer fog cuts coastal sunshine');
  const txt = describeCell(F, O, coast);
  assert(/comfortable days/.test(txt) && /sea breeze/.test(txt) && /fog/.test(txt), 'reason text: ' + txt);
  notes.push(`reason at the coast:  "${txt}"`);
  notes.push(`reason in the valley: "${describeCell(F, O, valley)}"`);
  notes.push(`reason on the summit: "${describeCell(F, O, peak)}"`);
});

await test('upsample, sampleClimate and the HUD readout', () => {
  const { g, F, O } = PIPE, cg = F.cg, n = cg.n;
  const up = upsample(g, cg, F.tmax, 6);
  assert(up.length === g.w * g.h, 'full-resolution layer');
  // at the centre of a climate cell the upsampled value is the cell's value
  const cx = 60, cy = 80, i = cy * cg.cw + cx, gx = (cx + 0.5) * cg.f, gy = (cy + 0.5) * cg.f;
  near(up[Math.floor(gy) * g.w + Math.floor(gx)], F.tmax[6 * n + i], 0.35, 'upsample at a cell centre');
  const s = sampleClimate(F, O, gx, gy);
  near(s.tmax[6], F.tmax[6 * n + i], 1e-4, 'sample tmax');
  near(s.comfortableDays, O.comfortableDays[i], 1e-3, 'sample comfortable days');
  near(sum(s.comfortableByMonth), s.comfortableDays, 0.05, 'months sum');
  assert(typeof s.reason === 'string' && s.reason.length > 10 && s.source === 'model', 'reason and source');
  // a single month from a 12-month array, and a static array
  near(upsample(g, cg, O.climateScore)[Math.floor(gy) * g.w + Math.floor(gx)], O.climateScore[i], 0.02, 'static layer');
  // modes of climateDesirability
  const abs = climateDesirability(g, O, { mode: 'absolute' }), rel = climateDesirability(g, O, { mode: 'relative' });
  const k = Math.floor(gy) * g.w + Math.floor(gx);
  near(abs[k], O.climateScore[i], 0.02, 'absolute mode is the score');
  let rmax = 0; for (let q = 0; q < rel.length; q += 13) if (rel[q] > rmax) rmax = rel[q];
  assert(rmax > 0.99, 'relative mode stretches to 1');
});

await test('uniform terrain: no spurious contrast, regional values reproduced', () => {
  const g = mkGrid(() => 250, { W: 200 });
  const N = flatNormals(40);
  const F = downscale(g, N), O = comfort(F), D = climateDesirability(g, O);
  const n = F.cg.n;
  for (const k of ['tmax', 'tmin', 'tmean', 'precip', 'wind', 'sun', 'rh']) for (let m = 0; m < 12; m++) {
    near(F[k][m * n + 5], N[k][m], 0.02 * Math.max(1, Math.abs(N[k][m])), `${k} month ${m} equals the regional value`);
    near(F[k][m * n + n - 3], F[k][m * n + 5], 0.02 * Math.max(1, Math.abs(N[k][m])), `${k} uniform`);
  }
  const ref = comfortFromNormals(N);
  near(O.comfortableDays[7], ref.comfortableDays, 0.6, 'grid comfort equals the single-point index');
  near(O.climateScore[7], ref.climateScore, 0.01, 'score equals the single-point index');
  let mn = 2, mx = -1; for (let i = 0; i < D.length; i++) { if (D[i] < mn) mn = D[i]; if (D[i] > mx) mx = D[i]; }
  assert(mx - mn < 0.01, 'flat climate gives a flat desirability, not noise');
  near(mx, ref.climateScore, 0.02, 'and it equals the absolute score');
});

await test('hazard flags: low coast flagged, hot valley has extreme heat days', () => {
  const { g, F, H, O } = PIPE, cg = F.cg;
  const valley = cellAt(g, cg, 2, 2), peak = cellAt(g, cg, 38, 0);
  assert(H.coarse === true, 'labelled coarse');
  // every low land cell by the sea is flagged, and nothing else is
  let shore = -1, flagged = 0;
  for (let i = 0; i < cg.n; i++) {
    const low = cg.land[i] && cg.elevMin[i] < 5 && cg.distW[i] < 10000;
    if (!!H.floodBand[i] !== !!low) throw new Error('flood band disagrees with its definition at cell ' + i);
    if (H.floodBand[i]) { flagged++; if (shore < 0) shore = i; if ((H.floodBand[i] === 2) !== (cg.elevMin[i] < 2)) throw new Error('flood band level'); }
  }
  assert(flagged > 20 && shore >= 0 && H.floodBand[valley] === 0 && H.floodBand[peak] === 0, `flood band only on the low shore (${flagged} cells)`);
  assert(O.extremeHeatDays[valley] > O.extremeHeatDays[shore], 'more 35 C days inland');
  let mx = 0; for (let i = 0; i < cg.n; i++) { if (H.wildfire[i] > mx) mx = H.wildfire[i]; if (!(H.wildfire[i] >= 0 && H.wildfire[i] <= 1)) throw new Error('wildfire proxy out of range'); }
  assert(mx > 0.2, 'dry-summer hills carry a wildfire flag: ' + mx.toFixed(2));
});

// =============================================================================================
// loading: API parsing, fallback, cache, abort
// =============================================================================================
function powerJson() {
  const K = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const mk = (f) => { const o = {}; K.forEach((k, m) => { o[k] = f(m); }); o.ANN = 0; return o; };
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [-117.25, 32.75, 148.2] }, header: { fill_value: -999 },
    properties: { parameter: {
      T2M: mk((m) => 14 + 4 * Math.sin(((m - 3) * Math.PI) / 6)), T2M_MAX: mk(() => 38), T2M_MIN: mk(() => 1), T2M_RANGE: mk(() => 9),
      PRECTOTCORR: mk((m) => (m < 3 || m > 9 ? 1.5 : 0.1)), RH2M: mk(() => 66), WS10M: mk(() => 3.1), WD10M: mk(() => 285),
      ALLSKY_SFC_SW_DWN: mk(() => 5.0), CLRSKY_SFC_SW_DWN: mk(() => 6.5), CLOUD_AMT: mk(() => 40),
    } } };
}
function openMeteoJson() {
  const time = [], tm = [], tx = [], tn = [], pr = [], rh = [], ws = [], wd = [], sd = [], dl = [], cc = [];
  for (let y = 2021; y <= 2022; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) {
    time.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    const t = 10 + 8 * Math.sin(((m - 4) * Math.PI) / 6);
    tm.push(t); tx.push(t + 5); tn.push(t - 5); pr.push(d % 7 === 0 ? 7 : 0); rh.push(70); ws.push(4); wd.push(d % 2 ? 350 : 10); sd.push(21600); dl.push(43200); cc.push(55);
  }
  return { latitude: 47.5, longitude: -122.25, elevation: 56, daily: { time, temperature_2m_mean: tm, temperature_2m_max: tx, temperature_2m_min: tn, precipitation_sum: pr,
    relative_humidity_2m_mean: rh, wind_speed_10m_mean: ws, wind_direction_10m_dominant: wd, sunshine_duration: sd, daylight_duration: dl, cloud_cover_mean: cc } };
}
const okRes = (json) => ({ ok: true, status: 200, json: async () => json });

await test('parse NASA POWER climatology', () => {
  const n = parsePowerClimatology(powerJson(), 32.75, -117.25);
  assert(n.source === 'api' && n.elevM === 148.2 && n.footprintKm === 25, 'meta');
  near(n.tmax[0] - n.tmin[0], 9, 1e-9, 'max/min from the mean daily range, not the period extremes');
  near(n.precip[0], 1.5 * 31, 1e-9, 'mm/day -> mm/month');
  near(n.sun[0], (5 / 6.5 - 0.33) / 0.67, 1e-9, 'sunshine from the clear-sky ratio');
  assert(n.windDir[5] === 285 && n.wind[5] === 3.1 && n.rh[5] === 66, 'wind and humidity');
  // fill values are rejected
  const bad = powerJson(); bad.properties.parameter.T2M.JUL = -999;
  let threw = false; try { parsePowerClimatology(bad, 0, 0); } catch (e) { threw = true; }
  assert(threw, 'fill value in a core field throws');
});

await test('parse Open-Meteo daily archive into monthly normals', () => {
  const n = parseOpenMeteoDaily(openMeteoJson(), 47.5, -122.25);
  near(n.tmean[3], 10, 1e-6, 'April mean'); near(n.tmax[6], 10 + 8 * Math.sin(Math.PI / 2) + 5, 1e-6, 'July max');
  near(n.precip[0], (4 * 7 / 28) * 31, 1e-6, 'daily mean x days in month');
  near(n.wetDays[0], (4 / 28) * 31, 1e-6, 'wet days (>= 1 mm)');
  near(n.sun[0], 0.5, 1e-9, 'sunshine / daylight');
  assert(n.elevM === 56 && n.source === 'api', 'meta');
  const wd = n.windDir[0]; assert(wd < 1 || wd > 359, 'vector-mean wind direction across north: ' + wd);
});

await test('loadClimate: API first, then the next provider, then the model; cache; abort', async () => {
  clearClimateCache();
  const calls = [];
  const fetchOk = async (url) => { calls.push(url); return okRes(powerJson()); };
  const a = await loadClimate({ lon: -117.2, lat: 32.7, fetch: fetchOk });
  assert(a.source === 'api' && /POWER/.test(a.provider) && calls.length === 1 && /power\.larc\.nasa\.gov/.test(calls[0]), 'POWER used first');
  assert(/latitude=32\.75/.test(calls[0]) && /longitude=-117\.25/.test(calls[0]), 'quarter-degree request: ' + calls[0]);
  assert(a.sst.length === 12 && a.marineLayer.length === 12 && a.sstEstimated, 'completed with sea temperature and marine layer');
  const b = await loadClimate({ lon: -117.21, lat: 32.71, fetch: async () => { throw new Error('should not be called'); } });
  assert(b.source === 'api' && b.cached === true, 'second call served from the cache');
  clearClimateCache();
  // POWER down -> Open-Meteo
  const seq = [];
  const fetch2 = async (url) => { seq.push(url); if (/nasa/.test(url)) return { ok: false, status: 503, json: async () => ({}) }; return okRes(openMeteoJson()); };
  const c = await loadClimate({ lon: -122.3, lat: 47.5, fetch: fetch2 });
  assert(c.source === 'api' && /Open-Meteo/.test(c.provider) && seq.length === 2 && /archive-api\.open-meteo\.com/.test(seq[1]), 'falls through to Open-Meteo');
  clearClimateCache();
  // everything down (CORS failure looks like a rejected fetch) -> model, with the reason
  const d = await loadClimate({ lon: 2.3, lat: 48.8, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  assert(d.source === 'model' && /power: Failed to fetch; open-meteo: Failed to fetch/.test(d.fallbackReason), 'model fallback: ' + d.fallbackReason);
  // garbage answers are rejected
  const e = await loadClimate({ lon: 2.3, lat: 48.8, fetch: async () => okRes({ hello: 1 }) });
  assert(e.source === 'model', 'malformed JSON -> model');
  // timeout
  const t0 = Date.now();
  const f = await loadClimate({ lon: 2.3, lat: 48.8, timeoutMs: 60, providers: ['power'], fetch: () => new Promise(() => {}) });
  assert(f.source === 'model' && /timeout/.test(f.fallbackReason) && Date.now() - t0 < 2000, 'hung request times out');
  // abort
  const ctrl = new AbortController(); ctrl.abort();
  let threw = false; try { await loadClimate({ lon: 2.3, lat: 48.8, fetch: fetchOk, signal: ctrl.signal }); } catch (err) { threw = /aborted/.test(err.message); }
  assert(threw, 'aborted signal throws');
  // bbox form, antimeridian
  const h = await loadClimate({ bbox: { west: 179, east: -179, south: -18, north: -16 }, providers: [] });
  assert(Math.abs(Math.abs(h.lon) - 180) < 0.01 && h.lat === -17, 'bbox centre across the antimeridian');
  clearClimateCache();
});

// =============================================================================================
// built-in model and comfort index against the station fixtures
// =============================================================================================
const TABLE = process.argv.includes('--table');
const rows = FIXTURES.map((f) => {
  const mod = modelNormals({ lat: f.lat, lon: f.lon, ...f.site });
  // observed normals; the tables have no wind, and four have no humidity or sunshine: those gaps
  // are filled from the built-in model and flagged
  const obs = { lat: f.lat, tmax: f.tmax, tmean: f.tmean, tmin: f.tmin, precip: f.precip, wetDays: f.precipDays,
    rh: f.rh || mod.rh, wind: mod.wind, sun: sunFractionFromHours(f.lat, f.sunHours) || mod.sun };
  return { f, mod, obs, co: comfortFromNormals(obs), cm: comfortFromNormals(mod), gaps: (f.rh ? '' : 'rh,sun,') + 'wind' };
});
const byId = Object.fromEntries(rows.map((r) => [r.f.id, r]));
function spearman(a, b) {
  const rank = (v) => { const idx = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]); const r = []; idx.forEach(([, i], k) => { r[i] = k; }); return r; };
  const ra = rank(a), rb = rank(b), n = a.length; let d2 = 0; for (let i = 0; i < n; i++) d2 += (ra[i] - rb[i]) ** 2;
  return 1 - (6 * d2) / (n * (n * n - 1));
}

await test('fixtures are complete and plausible', () => {
  assert(FIXTURES.length === 12, 'twelve places');
  for (const f of FIXTURES) {
    for (const k of ['tmax', 'tmean', 'tmin', 'precip', 'precipDays']) assert(Array.isArray(f[k]) && f[k].length === 12 && f[k].every(Number.isFinite), `${f.id}.${k}`);
    for (let m = 0; m < 12; m++) assert(f.tmax[m] > f.tmean[m] && f.tmean[m] > f.tmin[m], `${f.id} max > mean > min in month ${m}`);
    assert(/^https:\/\/en\.wikipedia\.org\/wiki\//.test(f.page) && f.source.length > 10, `${f.id} has a source`);
    const warmest = f.tmean.indexOf(Math.max(...f.tmean));
    assert(f.lat > 0 ? warmest >= 5 && warmest <= 8 : warmest <= 1 || warmest === 11, `${f.id}: warmest month in its hemisphere's summer`);
  }
});

await test('comfort index on real normals: ranking matches common sense', () => {
  const d = (id) => byId[id].co;
  const order = rows.slice().sort((a, b) => b.co.comfortableDays - a.co.comfortableDays).map((r) => r.f.id);
  assert(order[0] === 'san-diego', 'San Diego has the most comfortable days: ' + order.join(' > '));
  assert(order[order.length - 1] === 'jackson-hole', 'Jackson Hole the fewest');
  assert(d('san-diego').comfortableDays > 250 && d('san-diego').hotDays < 5 && d('san-diego').coldDays < 1, 'San Diego: 250+ comfortable days, no stress');
  assert(d('cape-town').comfortableDays > d('seattle').comfortableDays + 60, 'Cape Town well ahead of Seattle');
  assert(d('big-sur').comfortableDays > d('boulder').comfortableDays, 'Big Sur ahead of Boulder');
  assert(d('phoenix').hotDays > 110 && d('phoenix').extremeHeatDays > 100, 'Phoenix: a long heat-stress season');
  assert(d('miami').hotDays > 90 && d('la-paz').hotDays > 120, 'Miami and La Paz: humid or hot summers count as heat stress');
  assert(d('jackson-hole').coldDays > 100 && d('boulder').coldDays > 10 && d('honolulu').coldDays < 0.01, 'cold stress where winters are hard');
  assert(d('seattle').rainyDays > 140 && d('phoenix').rainyDays < 45, 'rainy days from the station tables');
  assert(d('phoenix').sunnyDays > 300 && d('seattle').sunnyDays < 190, 'sunny days');
  const sc = rows.slice().sort((a, b) => b.co.climateScore - a.co.climateScore).map((r) => r.f.id);
  assert(sc[0] === 'san-diego' && sc[1] === 'cape-town' && sc[sc.length - 1] === 'jackson-hole', 'climateScore order: ' + sc.join(' > '));
  notes.push('comfortable days (real normals): ' + order.map((id) => `${id} ${Math.round(d(id).comfortableDays)}`).join(', '));
  notes.push('climateScore   (real normals): ' + sc.map((id) => `${id} ${d(id).climateScore.toFixed(2)}`).join(', '));
});

await test('comfort index against published day-count rankings (order only)', () => {
  let agree = 0, total = 0; const miss = [];
  for (const R of PUBLISHED_RANKINGS) {
    const ids = Object.keys(R.days);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const pa = R.days[ids[i]], pb = R.days[ids[j]];
      if (Math.abs(pa - pb) < 5) continue;                   // a published tie (Miami 53, Denver 52)
      total++;
      const ours = byId[ids[i]].co.comfortableDays - byId[ids[j]].co.comfortableDays;
      if (Math.sign(ours) === Math.sign(pa - pb)) agree++; else miss.push(`${R.id}: ${ids[i]} ${pa} vs ${ids[j]} ${pb}, ours ${Math.round(byId[ids[i]].co.comfortableDays)} vs ${Math.round(byId[ids[j]].co.comfortableDays)}`);
    }
    for (const top of R.nearTop || []) for (const id of ids) { total++; if (byId[top].co.comfortableDays > byId[id].co.comfortableDays) agree++; else miss.push(`${R.id}: ${top} should lead ${id}`); }
  }
  notes.push(`published rankings: ${agree} of ${total} pairwise orders agree` + (miss.length ? `; disagree: ${miss.join('; ')}` : ''));
  assert(total >= 7 && agree >= total - 1, `at most one pairwise disagreement (${agree}/${total}): ${miss.join('; ')}`);
  // Norton's order holds exactly: San Diego > Phoenix > Denver/Boulder
  assert(byId['san-diego'].co.comfortableDays > byId.phoenix.co.comfortableDays && byId.phoenix.co.comfortableDays > byId.boulder.co.comfortableDays, 'Norton order');
});

await test('wet-day estimate from monthly rain fits the station tables', () => {
  let err = 0, k = 0, bias = 0;
  for (const f of FIXTURES) for (let m = 0; m < 12; m++) { const est = wetDayFraction(f.precip[m]) * MONTH_DAYS[m]; err += Math.abs(est - f.precipDays[m]); bias += est - f.precipDays[m]; k++; }
  notes.push(`wet days from monthly rain: mean absolute error ${(err / k).toFixed(1)} days per month, bias ${(bias / k).toFixed(1)} (144 station-months)`);
  assert(err / k < 2.8, 'mean absolute error under 2.8 days per month: ' + (err / k).toFixed(2));
});

await test('built-in model against real normals: right climate type, errors reported', () => {
  const eT = [], eJan = [], eJul = [], eP = [];
  for (const r of rows) {
    eT.push(avg(r.mod.tmean) - avg(r.f.tmean)); eJan.push(r.mod.tmean[0] - r.f.tmean[0]); eJul.push(r.mod.tmean[6] - r.f.tmean[6]);
    eP.push(Math.log(sum(r.mod.precip) / sum(r.f.precip)));
  }
  const mae = (a) => avg(a.map(Math.abs));
  notes.push(`model vs stations (12 places): annual mean T error ${mae(eT).toFixed(1)} C mean abs (worst ${Math.max(...eT.map(Math.abs)).toFixed(1)}), January ${mae(eJan).toFixed(1)}, July ${mae(eJul).toFixed(1)}; annual rain within a factor of ${Math.exp(mae(eP)).toFixed(2)} on average (worst x${Math.exp(Math.max(...eP.map(Math.abs))).toFixed(1)})`);
  assert(mae(eT) < 2.0, 'annual mean temperature: mean abs error under 2 C, got ' + mae(eT).toFixed(2));
  assert(mae(eJan) < 3 && mae(eJul) < 3.5, `seasonal errors bounded (${mae(eJan).toFixed(2)}, ${mae(eJul).toFixed(2)})`);
  assert(Math.exp(mae(eP)) < 2.0, 'annual rain within a factor of two on average');
  // hemispheres and seasons the right way round
  for (const r of rows) { const w = r.mod.tmean.indexOf(Math.max(...r.mod.tmean)); assert(r.f.lat > 0 ? w >= 5 && w <= 8 : w <= 1 || w === 11, `${r.f.id}: model summer in the right half of the year`); }
  // Mediterranean and cool-current coasts: dry summers; Miami: wet summers
  const dryS = (r, lat) => { const s = lat > 0 ? [5, 6, 7] : [11, 0, 1], w = lat > 0 ? [11, 0, 1] : [5, 6, 7]; return sum(s.map((m) => r.mod.precip[m])) < 0.5 * sum(w.map((m) => r.mod.precip[m])); };
  for (const id of ['san-diego', 'big-sur', 'cape-town']) assert(dryS(byId[id], byId[id].f.lat), `${id}: model has dry summers`);
  assert(!dryS(byId.miami, 25) && sum([5, 6, 7].map((m) => byId.miami.mod.precip[m])) > sum([11, 0, 1].map((m) => byId.miami.mod.precip[m])), 'Miami: model has wet summers');
  assert(Math.max(...byId['san-diego'].mod.marineLayer) > 0.5 && Math.max(...byId.miami.mod.marineLayer) < 0.05, 'marine layer on the cool-current coast only');
  // the comfort ranking from modelled normals tracks the ranking from real normals
  const rho = spearman(rows.map((r) => r.cm.comfortableDays), rows.map((r) => r.co.comfortableDays));
  const rhoS = spearman(rows.map((r) => r.cm.climateScore), rows.map((r) => r.co.climateScore));
  const dErr = mae(rows.map((r) => r.cm.comfortableDays - r.co.comfortableDays));
  notes.push(`comfort from the model vs from real normals: Spearman ${rho.toFixed(2)} (days), ${rhoS.toFixed(2)} (score); mean abs error ${dErr.toFixed(0)} comfortable days`);
  assert(rho > 0.6, 'rank correlation of comfortable days above 0.6: ' + rho.toFixed(2));
  near(seaLevelTempZonal(0), 27, 1e-9, 'zonal table'); assert(prevailingWindFrom(45) === 250 && prevailingWindFrom(-10) === 120, 'wind belts');
});

// =============================================================================================
// timing on a 2,000 x 2,000 grid
// =============================================================================================
await test('timing: 2,000 x 2,000 terrain, whole year, under 1 s', async () => {
  const g = mkGrid((e, n) => {
    if (e < -45) return -30 + (e + 45) * 8;
    return 3 + 4 * (e + 45) + 900 * Math.exp(-(((e + 22) / 7) ** 2)) * (0.65 + 0.35 * Math.sin(n / 6)) + 2700 * Math.exp(-(((e - 38) / 14) ** 2)) * (0.8 + 0.2 * Math.cos(n / 9 + e / 5)) + 40 * Math.sin(e / 2.2) * Math.sin(n / 1.7);
  }, { W: 2000, lat: 36.5, lon: -121.9, z: 11 });
  const site = siteFromGrid(g);
  const N = await loadClimate({ bbox: g.bbox, site, providers: [] });
  // CPU time (this process only) so that a busy machine does not fail the test; best of 4
  let best = Infinity, bestWall = Infinity, parts = null, out = null;
  for (let k = 0; k < 4; k++) {
    const c0 = process.cpuUsage(), w0 = performance.now();
    const F = downscale(g, N); const w1 = performance.now();
    const O = comfort(F); const w2 = performance.now();
    const D = climateDesirability(g, O); const w3 = performance.now();
    const c = process.cpuUsage(c0), cpu = (c.user + c.system) / 1000, wall = w3 - w0;
    if (wall < bestWall) { bestWall = wall; parts = { downscale: w1 - w0, comfort: w2 - w1, desirability: w3 - w2 }; }
    if (cpu < best) best = cpu;
    out = { F, O, D };
  }
  const bad = noNaN(out.F) || noNaN(out.O) || noNaN({ D: out.D });
  assert(!bad, 'no NaN on the big grid: ' + bad);
  notes.push(`timing 2000 x 2000 (climate grid ${out.F.cg.cw} x ${out.F.cg.ch}, ${Math.round(out.F.cg.csM)} m cells): best wall ${bestWall.toFixed(0)} ms ` +
    `(downscale ${parts.downscale.toFixed(0)}, comfort ${parts.comfort.toFixed(0)}, desirability ${parts.desirability.toFixed(0)}); best CPU ${best.toFixed(0)} ms`);
  assert(Math.min(best, bestWall) < 1000, `whole pipeline under 1 s (best wall ${bestWall.toFixed(0)} ms, best CPU ${best.toFixed(0)} ms)`);
  const mem = 8 * 12 * out.F.cg.n * 4 / 1e6;
  assert(mem < 40, 'monthly fields under 40 MB: ' + mem.toFixed(1));
});

// ---------------------------------------------------------------------------------------------
console.log(results.join('\n'));
if (notes.length) console.log('\nnotes\n  ' + notes.join('\n  '));
if (TABLE) {
  const p = (v, w = 6, d = 1) => v.toFixed(d).padStart(w);
  console.log('\nBuilt-in model vs station normals (annual mean T, Jan, Jul in C; annual rain in mm)');
  console.log('place          | station: Tann   Jan   Jul  rain | model:  Tann   Jan   Jul  rain');
  for (const r of rows) console.log(r.f.id.padEnd(14), '|        ', p(avg(r.f.tmean)), p(r.f.tmean[0]), p(r.f.tmean[6]), p(sum(r.f.precip), 6, 0), '|       ', p(avg(r.mod.tmean)), p(r.mod.tmean[0]), p(r.mod.tmean[6]), p(sum(r.mod.precip), 6, 0));
  console.log('\nComfort index from station normals (days a year), and from the built-in model');
  console.log('place          | comfortable   hot  cold sunny rainy score | model: comfortable score | gaps filled from the model');
  for (const r of rows.slice().sort((a, b) => b.co.comfortableDays - a.co.comfortableDays)) console.log(r.f.id.padEnd(14), '|     ', p(r.co.comfortableDays, 6, 0), p(r.co.hotDays, 5, 0), p(r.co.coldDays, 5, 0), p(r.co.sunnyDays, 5, 0), p(r.co.rainyDays, 5, 0), p(r.co.climateScore, 5, 2), '|       ', p(r.cm.comfortableDays, 6, 0), '     ', p(r.cm.climateScore, 5, 2), '|', r.gaps);
  console.log('\nComfortable days by month, station normals');
  for (const r of rows) console.log(r.f.id.padEnd(14), r.co.byMonth.map((v) => p(v, 4, 0)).join(''));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
