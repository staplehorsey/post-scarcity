// Node 22 offline test for src/data/services.js and src/services.js.  Run: node tests/services.test.mjs
// Recomputes the stored venue standards and the headline counts and flows with its own formulas,
// checks conservation (trips produced = attracted, passenger-km consistent between tables and on
// the tree), units, that every source id resolves, low <= central <= high, and that the ski count
// reproduces the >= 10x rule (about 211) from src/data/breckenridge.js.
import {
  SERVICES, SOURCES, PER100K, REF, CATCHMENT_MODES, TRIP_PURPOSES, LENGTH_BANDS, MODES, GRAVITY, PEAK, TRANSIT,
  YARDSTICKS, STREET, FREIGHT, SIM_NOW, NHTS, catchmentRadiusKm,
} from '../src/data/services.js';
import {
  venuesNeeded, utilisation, tripTable, venueTrips, networkSizing, splitSizing, assignFlows, aggregateZones,
  cityLandKm2, cityWithServices, commercialSpeedKmh, doorToDoorMin, requiredTopSpeedKmh, streetCapacity, surge,
  freightFlows, bandLevelShares, annualVisits, gridFaceCapacityPphpd,
} from '../src/services.js';
import { BRECK } from '../src/data/breckenridge.js';
import { ATTRACTIONS, ATTRACTION_SOURCES } from '../src/data/attractions.js';
import { US } from '../src/presets.js';
import { CONFIG } from '../src/config.js';

let passed = 0, failed = 0;
const results = [];
function test(name, fn) {
  try { fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.message ? e.message : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function within(a, b, msg, tol = 0.01) {
  if (!(Number.isFinite(a) && Number.isFinite(b))) throw new Error(`${msg}: not finite (${a}, ${b})`);
  const rel = Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);
  if (rel > tol) throw new Error(`${msg}: ${a} vs recomputed ${b} (${(rel * 100).toFixed(2)}% off)`);
}
const P = US.population;
const sum = (a) => a.reduce((x, y) => x + y, 0);

// ------------------------------------------------------------------ data integrity
test('every src id resolves (SOURCES, attr:, breck:)', () => {
  const ids = new Set(SOURCES.map((s) => s.id)), attr = new Set(ATTRACTION_SOURCES.map((s) => s.id)), breck = new Set(BRECK.sources.map((s) => s.id));
  assert(ids.size === SOURCES.length, 'duplicate source ids');
  for (const s of SOURCES) assert(/^https:\/\//.test(s.url) && s.title && s.accessed, 'source ' + s.id);
  const used = new Set();
  const chk = (list, where) => {
    assert(Array.isArray(list), where + ': src must be an array');
    for (const id of list) {
      const ok = id.startsWith('attr:') ? attr.has(id.slice(5)) : id.startsWith('breck:') ? breck.has(id.slice(6)) : ids.has(id);
      assert(ok, `${where}: unknown src "${id}"`);
      used.add(id);
    }
  };
  for (const s of SERVICES) { chk(s.src, s.id); chk(s.multiplier.src, s.id + '.multiplier'); chk(s.capacity.src, s.id + '.capacity'); }
  for (const [k, m] of Object.entries(CATCHMENT_MODES)) chk([m.src], 'mode ' + k);
  for (const t of TRANSIT.tiers) chk(t.src, 'tier ' + t.id);
  chk(TRANSIT.crushPphpd.src, 'crush'); chk(PEAK.src, 'peak'); chk(FREIGHT.src, 'freight'); chk(NHTS.src, 'nhts');
  for (const [k, y] of Object.entries(YARDSTICKS)) chk(y.src, 'yardstick ' + k);
  for (const k of ['walk', 'bike', 'shuttle', 'tram', 'robot']) chk(STREET[k].src, 'street ' + k);
  for (const s of SOURCES) assert(used.has(s.id), 'source never used: ' + s.id);
});

test('catalog shape: kinds, shares, hierarchy fields, all 14 attraction types present', () => {
  const ids = new Set();
  for (const s of SERVICES) {
    assert(!ids.has(s.id), 'duplicate ' + s.id); ids.add(s.id);
    assert(['fact', 'assumption'].includes(s.kind), s.id + ' kind');
    assert(['fact', 'assumption'].includes(s.multiplier.kind) && ['fact', 'assumption'].includes(s.capacity.kind), s.id + ' kinds');
    assert(s.perCapitaVisits > 0 && Number.isFinite(s.perCapitaVisits), s.id + ' perCapitaVisits');
    assert(typeof s.visitsNote === 'string' && typeof s.multiplier.why === 'string', s.id + ' notes');
    assert(s.capacity.peakDayFactor >= 1 && s.capacity.crushFactor >= 1, s.id + ' capacity factors');
    within(sum(s.hierarchy.map((h) => h.share)), 1, s.id + ' shares', 1e-9);
    for (const h of s.hierarchy) {
      assert(h.areaHa > 0 && h.landHa >= 0 && h.landHa <= h.areaHa, `${s.id}.${h.level} area`);
      assert(h.capPerDay > 0 && h.openDays > 0 && h.openDays <= 400 && h.util > 0 && h.util <= 1, `${s.id}.${h.level} capacity`);
      assert(CATCHMENT_MODES[h.mode] && h.catchmentMin > 0 && catchmentRadiusKm(h.catchmentMin, h.mode) > 0, `${s.id}.${h.level} catchment`);
      assert(Number.isFinite(h.per100k) && h.per100k > 0 && h.per100k === PER100K[s.id][h.level], `${s.id}.${h.level} per100k`);
    }
  }
  for (const a of ATTRACTIONS) {
    const s = SERVICES.find((x) => x.attractionId === a.id);
    assert(s, 'no service entry for attraction ' + a.id);
    assert(SIM_NOW[a.id].count === a.simCount && SIM_NOW[a.id].footprintHa === a.footprintHa, 'SIM_NOW out of date for ' + a.id);
  }
  assert(SERVICES.filter((s) => s.group === 'attraction').length === 14, '14 attraction types');
  for (const id of ['parks', 'playgrounds', 'sports', 'pools', 'libraries', 'primary-schools', 'secondary-schools', 'nurseries', 'clinics', 'hospitals',
    'grocery', 'restaurants', 'community-halls', 'worship', 'theatres', 'universities', 'stadium-grounds']) assert(ids.has(id), 'missing everyday type ' + id);
});

test('low <= central <= high everywhere', () => {
  for (const s of SERVICES) assert(s.multiplier.low <= s.multiplier.central && s.multiplier.central <= s.multiplier.high && s.multiplier.low > 0, s.id);
  for (const p of TRIP_PURPOSES) assert(p.factor.low <= p.factor.central && p.factor.central <= p.factor.high, p.id);
  assert(FREIGHT.multiplier.low <= FREIGHT.multiplier.central && FREIGHT.multiplier.central <= FREIGHT.multiplier.high, 'freight');
  const lo = venuesNeeded(P, { scenario: 'low' }), mid = venuesNeeded(P), hi = venuesNeeded(P, { scenario: 'high' });
  assert(lo.totals.venues <= mid.totals.venues && mid.totals.venues <= hi.totals.venues, 'venue totals ordered');
  assert(lo.totals.landKm2 <= mid.totals.landKm2 && mid.totals.landKm2 <= hi.totals.landKm2, 'land ordered');
  const tl = tripTable(P, { scenario: 'low' }), tm = tripTable(P), th = tripTable(P, { scenario: 'high' });
  assert(tl.trips < tm.trips && tm.trips < th.trips, 'trips ordered');
});

test('per-capita visits recomputed from the published totals', () => {
  const v = Object.fromEntries(SERVICES.map((s) => [s.id, s.perCapitaVisits]));
  within(v['underground-ski'], 61.5e6 / 341.8e6, 'ski');
  within(v.glasshouse, 134586870 / 341.8e6, 'gardens');
  within(v.safari + v['marine-lagoon'], 209e6 / 341.8e6, 'AZA visits split between zoos and aquariums');
  within(v['theme-park'], 300e6 / 341.8e6, 'theme parks');
  within(v['rewilded-reserve'], (323014305 + 67.03e6) / 341.8e6, 'wild land');
  within(v['stadium-grounds'], 147963766 / 341.8e6, 'five leagues');
  within(v.libraries, 1.35e9 / 311e6, 'libraries');
  within(v.clinics, 320.7 / 100, 'office visits');
  within(v['primary-schools'] / 180 * 1e5, 10474, 'K-8 pupils per 100,000', 0.001);
  within(v['secondary-schools'] / 180 * 1e5, 4944, '9-12 pupils per 100,000', 0.001);
  within(v.hospitals / 365 * 1e5, 907216 / 3418, 'beds per 100,000');
  within(v.worship, 16.17, 'worship', 0.001);
  within(v.parks, 16, 'parks');
  within(v['greenway-loop'], 0.4 * (63.4 * 18.4 + 54 * 42.4 + 53 * 54.8) / 341.8, 'greenway outings');
  within(v['thermal-baths'], 1.0114, 'onsen stays per head', 0.001);
  within(v.grocery, 1.6 * 52 * 137.1 / 341.8, 'grocery trips');
});

// ------------------------------------------------------------------ venue counts
// Independent formula: demand = v x m x share x 1e5 / (cap x days x util); coverage = 1.209 x (1e5 / density) / (pi r^2).
function per100kIndependent(s, h) {
  const density = 341.8e6 / 16180;
  if (s.sizing === 'land') return (16180 * 0.14 * 0.9 * h.share * 100 / h.areaHa) / 3418;
  const demand = s.perCapitaVisits * s.multiplier.central * h.share * 1e5 / (h.capPerDay * h.openDays * h.util);
  const m = CATCHMENT_MODES[h.mode];
  const r = (h.catchmentMin - m.accessMin) / 60 * m.speedKmh / m.detour;
  const coverage = h.coverage ? (2 * Math.PI / (3 * Math.sqrt(3))) * (1e5 / density) / (Math.PI * r * r) : 0;
  return Math.max(demand, coverage);
}
test('every stored per100k matches an independent recomputation (1%)', () => {
  let n = 0;
  for (const s of SERVICES) for (const h of s.hierarchy) { within(h.per100k, per100kIndependent(s, h), `${s.id}.${h.level}`); n++; }
  assert(n === Object.values(PER100K).reduce((a, o) => a + Object.keys(o).length, 0), 'PER100K has stray entries');
});

test('reference city: README land, density, catchment radii', () => {
  const towers = 137.1e6 * 6500 * 1.21 / (30 * 25000);
  const land = (towers * 9290.3 / 1e6 + 557.7) / 0.86;
  within(REF.cityLandKm2, land, 'README city land', 0.002);
  within(REF.towerLandKm2, towers * 9290.3 / 1e6, 'tower land', 0.002);
  within(REF.recreationKm2Now, sum(ATTRACTIONS.map((a) => a.simCount * a.footprintHa)) / 100, 'recreation land now', 0.001);
  within(cityLandKm2(P), REF.cityLandKm2, 'cityLandKm2()', 0.002);
  within(REF.densityPerKm2, 21125, 'density', 0.002);
  assert(REF.parkShare === CONFIG.parks.share && CONFIG.attractions.cityPopulation === P, 'config in step');
  within(catchmentRadiusKm(5, 'walk'), 0.288, '5-minute walk', 0.01);
  within(catchmentRadiusKm(15, 'walk'), 0.865, '15-minute walk', 0.01);
  within(catchmentRadiusKm(15, 'bike'), 2.885, '15-minute ride', 0.01);
  within(catchmentRadiusKm(30, 'transit'), 8.0, '30 minutes by metro', 0.01);
  within(catchmentRadiusKm(60, 'regional'), 53.1, '60 minutes regional', 0.01);
});

const need = venuesNeeded(P, { cityLandKm2: REF.cityLandKm2 });
test('ski: at least 10x today, about 211 resorts, from the Breckenridge data', () => {
  const u = BRECK.underground;
  const perResort = BRECK.stats.skierVisits.value / u.assumptions.realSeasonDays.value * 365;
  within(perResort, u.capacity.perYear, 'visits one resort serves', 0.005);
  const want = 10 * u.assumptions.usSkierVisits.value / perResort;
  within(want, 10 * u.perMegacityCount.exact, '10 x the megacity count');
  const lv = need.byId['underground-ski'].levels[0];
  assert(lv.count === Math.round(want) && lv.count === 211, `ski count ${lv.count}, expected 211`);
  assert(lv.count * perResort >= 10 * u.assumptions.usSkierVisits.value, 'serves at least 10x US skier visits');
  assert(SERVICES.find((s) => s.id === 'underground-ski').multiplier.low >= 10, 'the rule is a floor');
  assert(lv.utilPeak <= 1.0001, 'peak day fits the comfortable carrying capacity');
  const now = utilisation('underground-ski', { regional: 3 }, P);
  assert(now.status === 'turned-away' && now.avg > 30, 'three resorts cannot serve it');
});

test('headline counts recomputed by hand', () => {
  const g = need.byId.glasshouse;
  const gv = 134586870 * 3;
  within(g.visitsPerYear, gv, 'garden visits');
  // regional: demand 0.55 x visits / (15,000 x 365 x 0.6) = 67.6; coverage 1.209 x 16,180 / (pi x 8^2) = 97.3
  within(g.levels[1].demandCount, 0.55 * gv / (15000 * 365 * 0.6), 'Kew-scale demand');
  within(g.levels[1].coverageCount, 1.209 * 16180 / (Math.PI * 64), 'Kew-scale coverage', 0.002);
  assert(g.levels[1].count === 97 && g.levels[1].binding === 'coverage', 'Kew-scale gardens: ' + g.levels[1].count);
  assert(g.levels[0].count === 748, 'district conservatories: ' + g.levels[0].count);
  const t = need.byId['theme-park'];
  within(t.levels[2].count, Math.round(0.35 * 900e6 / (240000 * 365 * 0.7)), 'theme resorts', 1e-9);
  const sch = need.byId['primary-schools'].levels[0];
  within(sch.count, (32.5e6 + 3.3e6) / 450, 'primary schools', 0.001);
  const hosp = need.byId.hospitals;
  within(hosp.levels[0].count * 400 + hosp.levels[1].count * 1200, 907216, 'hospital beds kept', 0.002);
  const st = need.byId['stadium-grounds'];
  within(sum(st.levels.map((l) => l.count * SERVICES.find((s) => s.id === 'stadium-grounds').hierarchy.find((h) => h.level === l.level).capPerDay * { district: 120, city: 80, regional: 60 }[l.level] * 0.8)),
    147963766 * 2.5, 'stadium seats filled', 0.03);
  for (const ty of need.types) for (const l of ty.levels) {
    within(l.count, l.per100k * 3418, `${ty.id}.${l.level} count = per100k x 3,418`, 0.01 + 0.5 / Math.max(1, l.count));
    assert(l.count >= 1 && l.spacingKm > 0 && l.spacingKm < 160, `${ty.id}.${l.level} count and spacing`);
  }
});

test('utilisation: units and bounds; sized venues are comfortable on an average day', () => {
  for (const ty of need.types) {
    const s = SERVICES.find((x) => x.id === ty.id);
    for (const l of ty.levels) {
      assert(l.utilAvg > 0.1 && l.utilAvg <= 1.02, `${ty.id}.${l.level} average utilisation ${l.utilAvg.toFixed(2)}`);
      assert(l.utilPeakOfCrush <= 1.02, `${ty.id}.${l.level} peak day exceeds crush capacity (${l.utilPeakOfCrush.toFixed(2)})`);
      within(l.utilPeak, l.utilAvg * s.capacity.peakDayFactor, 'peak = average x peak-day factor', 1e-9);
      within(l.visitsPerOpenDay * s.hierarchy.find((h) => h.level === l.level).openDays, l.visitsPerYear, 'visits per day x days', 1e-9);
    }
    const exact = Object.fromEntries(ty.levels.map((l) => [l.level, l.count]));
    const u = utilisation(ty.id, exact, P);
    assert(u.status !== 'turned-away' && u.avg <= 1.02, `${ty.id} status ${u.status}`);
    within(u.supplyRatio, 1, ty.id + ' supply ratio at the needed counts', 0.03 + 1 / sum(ty.levels.map((l) => l.count)));
  }
  // the catalog as it stands: 24 giant gardens for everyone
  const g = utilisation('glasshouse', { regional: SIM_NOW.glasshouse.count }, P);
  within(g.avg, 134586870 * 3 / (24 * 15000 * 365), 'gardens now', 1e-6);
  assert(g.status === 'turned-away' && g.supplyRatio < 0.25, 'today\'s 24 gardens are overwhelmed');
  const half = utilisation('libraries', need.byId.libraries.levels.reduce((a, l) => a + l.count, 0) / 2, P);
  within(half.supplyRatio, 0.5, 'half the libraries', 0.02);
  // parks: 500 visits per hectare per day comfortable
  const pk = need.byId.parks;
  const parkHa = sum(pk.levels.map((l) => l.count * l.areaHa));
  within(parkHa, 16180 * 0.14 * 0.9 * 100, 'park hectares (non-linear 90% of the 14%)', 0.002);
  within(pk.levels[0].utilAvg, 16 * 2.5 * P / 365 / (parkHa * 500), 'park utilisation', 0.002);
  within(parkHa / 0.9 / 3418, 66.3, 'park land per 100,000 people', 0.005);
});

test('counts scale with population; coverage binds in thin cities; first venue rule', () => {
  const small = venuesNeeded(P / 10);
  for (const ty of need.types) for (let i = 0; i < ty.levels.length; i++) {
    const a = ty.levels[i], b = small.byId[ty.id].levels[i];
    within(b.demandCount, a.demandCount / 10, `${ty.id}.${a.level} demand scales`, 1e-9);
    within(b.coverageCount, a.coverageCount / 10, `${ty.id}.${a.level} coverage scales at equal density`, 1e-9);
  }
  const thin = venuesNeeded(P / 10, { cityLandKm2: REF.cityLandKm2 });   // same land, a tenth of the people
  assert(thin.byId.libraries.levels[0].binding === 'coverage' && thin.byId.libraries.levels[0].count === need.byId.libraries.levels[0].count, 'coverage holds the count up');
  assert(thin.byId.libraries.levels[0].utilAvg < 0.1, 'and utilisation falls');
  const town = venuesNeeded(1e6);
  assert(town.byId['theme-park'].levels[2].count === 0 && town.byId['underground-ski'].levels[0].count === 1, 'a city of a million: no theme resort, one ski resort');
  const fp = cityWithServices(P);
  within(fp.cityLandKm2, (REF.towerLandKm2 + fp.serviceLandKm2) / 0.86, 'fixed point of city land', 1e-6);
  assert(fp.cityLandKm2 > REF.cityLandKm2 && fp.serviceLandKm2 > REF.recreationKm2Now, 'services need more land than the catalog holds now');
});

// ------------------------------------------------------------------ trips
const tt = tripTable(P);
test('trip table: rates recomputed from NHTS 2017; shares sum to 1', () => {
  within(sum(TRIP_PURPOSES.map((p) => p.nhts2017)), NHTS.tripsPerPersonDay2017, 'purpose rates sum to the 2017 total', 0.005);
  const rate = 0.59 * 0.25 + 0.054 * 0.5 + 1.30 * 0.8 + 0.37 * 1.4 + 0.93 * 2.0 + 0.138;
  within(tt.tripsPerPersonDay, rate, 'central trip rate', 1e-9);
  within(tt.trips, rate * P, 'trips a day', 1e-9);
  within(sum(tt.byPurpose.map((p) => p.trips)), tt.trips, 'purposes sum', 1e-9);
  within(sum(LENGTH_BANDS.map((b) => b.share)), 1, 'band shares', 1e-9);
  for (const b of LENGTH_BANDS) { within(sum(MODES.map((m) => b.modes[m.id])), 1, b.id + ' mode shares', 1e-9); assert(b.meanKm > b.minKm && b.meanKm < b.maxKm, b.id + ' mean inside band'); }
  within(sum(Object.values(tt.byMode).map((m) => m.share)), 1, 'mode shares', 1e-9);
  within(sum(bandLevelShares()), 1, 'level shares', 1e-9);
  assert(tt.byPurpose.find((p) => p.id === 'work').tripsPerPersonDay < 0.59 / 2, 'far fewer commutes');
  assert(tt.byMode.walk.share + tt.byMode.bike.share > 0.7, 'walkable: most trips on foot or by bike');
});

test('passenger-km consistent: bands = modes = rate x mean length', () => {
  const pkmBands = sum(LENGTH_BANDS.map((b) => b.share * b.meanKm)) * tt.trips;
  within(tt.pkmPerDay, pkmBands, 'pkm from bands', 1e-9);
  within(sum(Object.values(tt.byMode).map((m) => m.pkm)), tt.pkmPerDay, 'pkm by mode', 1e-9);
  within(tt.kmPerPersonDay * P, tt.pkmPerDay, 'km per person', 1e-9);
  within(tt.meanTripKm * tt.trips, tt.pkmPerDay, 'mean trip length', 1e-9);
  assert(tt.kmPerPersonDay < NHTS.milesPerPersonDay2017 * 1.609 / 2, 'under half of today\'s distance per person');
  const smallCity = tripTable(1e6, { acrossKm: 8 });
  within(sum(smallCity.byBand.map((b) => b.share)), 1, 'folded band shares', 1e-9);
  assert(smallCity.byBand[4].share === 0 && smallCity.byBand[5].share === 0 && smallCity.meanTripKm < tt.meanTripKm, 'long bands fold away in a small city');
});

test('venue visits fit inside the trip table, purpose by purpose', () => {
  const vt = venueTrips(P);
  const rate = Object.fromEntries(tt.byPurpose.map((p) => [p.id, p.tripsPerPersonDay]));
  const v = Object.fromEntries(Object.entries(vt.byPurpose).map(([k, x]) => [k, x / P]));
  assert(v.social <= rate.social && v.social > 0.5 * rate.social, `social venue trips ${v.social.toFixed(2)} vs ${rate.social.toFixed(2)}`);
  assert(v.learning <= rate.learning, `learning ${v.learning.toFixed(2)} vs ${rate.learning.toFixed(2)}`);
  assert(v.shopping + v.errands <= rate.shopping, 'shopping and errands');
  assert(vt.tripsPerPersonDay < tt.tripsPerPersonDay, 'total');
  within(vt.trips, 2 * sum(SERVICES.filter((s) => s.id !== 'hospitals').map((s) => annualVisits(s, P))) / 365, 'two trips per visit', 1e-9);
  within(need.totals.visitsPerPersonDay * 2, vt.tripsPerPersonDay, 'same total as venuesNeeded', 1e-9);
});

// ------------------------------------------------------------------ network
const net = networkSizing(P, { cityLandKm2: REF.cityLandKm2 });
function speedIndependent(vmaxKmh, stopKm, dwellS, a = 1.0) {
  const v = vmaxKmh / 3.6, d = stopKm * 1000;
  const tAcc = v / a, dAcc = v * tAcc;                       // accelerate + brake: distance v^2/a, time 2v/a
  const t = d >= dAcc ? 2 * tAcc + (d - dAcc) / v : 2 * Math.sqrt(d / a);
  return d / (t + dwellS) * 3.6;
}
test('network sizing: geometry, loads and route length recomputed', () => {
  within(net.radiusKm, Math.sqrt(16180 / Math.PI), 'radius', 1e-9);
  within(net.acrossKm, 143.5, 'about 144 km across', 0.005);
  for (const t of net.tiers) {
    const tier = TRANSIT.tiers.find((x) => x.id === t.id);
    within(t.avgSpeedKmh, speedIndependent(tier.vmaxKmh, tier.stopKm, tier.dwellS), t.id + ' commercial speed', 1e-6);
    const peak = tt.byMode[t.id].pkm * 0.09 * 0.55;
    within(t.peakPkmPerHourDir, peak, t.id + ' peak pkm', 1e-9);
    within(t.capacityKm, peak / (tier.pphpd * (tier.loadDiversity ?? 0.5)), t.id + ' capacity km', 1e-9);
    within(t.coverageKm, 2 * 16180 / tier.gridKm, t.id + ' coverage km', 1e-9);
    assert(t.routeKm >= t.capacityKm - 1e-6 && t.routeKm >= t.coverageKm - 1e-6, t.id + ' route km covers both needs');
    assert(t.vc <= 1 + 1e-9 && t.vc > 0.2, t.id + ' v/c ' + t.vc.toFixed(2));
    within(t.meanLoadPphpd * t.routeKm, peak, t.id + ' load x length = peak pkm', 1e-9);
    assert(t.lines >= 1 && t.stations >= 1, t.id + ' lines and stations');
  }
  within(net.totals.railPkmPerDay, tt.byMode.local.pkm + tt.byMode.express.pkm + tt.byMode.trunk.pkm, 'rail pkm = trip table', 1e-9);
  within(net.totals.railTripsPerDay, (tt.byMode.local.share + tt.byMode.express.share + tt.byMode.trunk.share) * tt.trips, 'rail trips', 1e-9);
  within(net.byId.local.avgSpeedKmh, YARDSTICKS.nyc.avgSpeedKmh, 'local metro speed is near the New York subway', 0.3);
  within(net.screenline.crossingsPerDay, net.totals.railPkmPerDay / 16180 * (2 / Math.PI) * net.acrossKm, 'screenline', 1e-9);
});

test('times, yardsticks and split cities', () => {
  const t = net.times;
  assert(t.edgeToCentreMin.via === 'trunk' && t.edgeToCentreMin.best < 60, 'edge to centre under an hour: ' + t.edgeToCentreMin.best.toFixed(0));
  assert(t.crossCityMin.best > 60 && t.crossCityMin.best < 80, 'cross-city at 320 km/h: ' + t.crossCityMin.best.toFixed(0));
  assert(t.expressOnly.crossCityMin > 120, 'without trunk lines a crossing takes over two hours');
  const v60 = t.topSpeedFor.crossCity60;
  assert(v60 > 320 && v60 <= 600, 'top speed for a 60-minute crossing: ' + v60);
  assert(requiredTopSpeedKmh(net.acrossKm, 60) === v60 && requiredTopSpeedKmh(net.acrossKm, 20) === null, 'requiredTopSpeedKmh');
  assert(doorToDoorMin(1).via === 'local' && doorToDoorMin(20).via === 'express' && doorToDoorMin(100).via === 'trunk', 'tier choice by distance');
  within(net.yardsticks.tokyo.routeKmPerMillion, 4714.5 / 36, 'Tokyo km per million', 1e-9);
  within(net.yardsticks.nyc.stationsPerMillion, 472 / 8.584629, 'New York stations per million', 1e-9);
  assert(net.totals.routeKmPerMillion > net.yardsticks.nyc.routeKmPerMillion && net.totals.routeKmPerMillion < net.yardsticks.tokyo.routeKmPerMillion, 'route km per head between New York and Tokyo');
  assert(net.totals.ridesPerPersonDay > net.yardsticks.nyc.ridesPerPersonDay && net.totals.ridesPerPersonDay < net.yardsticks.tokyo.ridesPerPersonDay, 'rides per head between New York and Tokyo');
  const split = splitSizing([40, 35, 25]);
  within(sum(split.map((s) => s.population)), P, 'split population', 1e-9);
  assert(split.every((s) => s.times.crossCityMin.best < t.crossCityMin.best), 'smaller cities are quicker to cross');
  assert(split[2].acrossKm < split[0].acrossKm && split[0].acrossKm < net.acrossKm, 'sizes ordered');
});

test('streets, surges and goods', () => {
  for (const x of STREET.sections) {
    assert(x.widthM === CONFIG.render.roadWidthsM[x.rank], 'rank ' + x.rank + ' width matches the engine');
    within(x.walkM + x.bikeM + x.tramM + x.shuttleM + x.robotM + x.treesM, x.widthM, 'rank ' + x.rank + ' cross-section adds up', 1e-9);
  }
  assert(STREET.blockPitchM === CONFIG.render.blockPitchM, 'block pitch matches the engine');
  const b = streetCapacity(1);
  within(b.walk, 6 * (10 / 0.3048) * 60, 'boulevard walking at LOS C', 1e-9);
  within(STREET.walk.capacity_pPerMinPerM, 75.5, 'walkway capacity per metre', 0.01);
  assert(streetCapacity(1).total > streetCapacity(2).total && streetCapacity(2).total > streetCapacity(3).total, 'ranks ordered');
  const s = surge(100000);
  within(s.transitPerHour, 85000, 'stadium surge', 1e-9);
  assert(s.localLines === 3 && s.expressLines === 2, `lines for a 100,000-seat stadium: ${s.localLines} local or ${s.expressLines} express`);
  within(s.concourseWidthM.capacity, 100000 / 60 / 75.46, 'concourse width', 0.01);
  const f = freightFlows(P);
  within(FREIGHT.parcelsPerHouseholdDay, 22.37e9 / 137.1e6 / 365, 'parcels per household per day', 1e-9);
  within(f.parcelsPerDay, 22.37e9 / 365 * 3, 'parcels a day', 1e-9);
  within(f.robots * FREIGHT.runsPerRobotDay * FREIGHT.parcelsPerRobotRun, f.deliveriesPerDay, 'robots x runs x load = deliveries', 1e-9);
  within(f.streetKm, 16180 * 2 / 0.19, 'street length', 1e-9);
  assert(f.robotPassesPerStreetKmDay / 24 < STREET.robot.perHourPerLane / 10, 'robot traffic is far below a lane\'s capacity');
});

// ------------------------------------------------------------------ flow model
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('assignFlows on a 40-zone city equals a brute-force gravity model walked along the tree', () => {
  const R = rng(7), n = 40;
  const x = new Float32Array(n), y = new Float32Array(n), pop = new Float32Array(n), parent = new Int32Array(n), lenKm = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = R() * 30; y[i] = R() * 30; pop[i] = i % 7 === 3 ? 0 : 20000 + R() * 80000; parent[i] = i === 0 ? -1 : i === 17 ? -1 : Math.floor(R() * i); }
  for (let i = 0; i < n; i++) if (parent[i] >= 0) lenKm[i] = Math.hypot(x[i] - x[parent[i]], y[i] - y[parent[i]]) * 1.25;
  const nv = 60, zone = new Int32Array(nv), level = new Uint8Array(nv), cap = new Float32Array(nv);
  for (let v = 0; v < nv; v++) { zone[v] = Math.floor(R() * n); level[v] = 1 + (v % 4); cap[v] = 500 * (1 + (v % 4)) ** 2 * (0.5 + R()); }
  const capPphpd = new Float32Array(n).fill(20000);
  const params = { tripsPerPersonDay: 3.7, levelShare: [0.38, 0.27, 0.18, 0.115, 0.055], lambdaKm: [0, 0.5, 1.6, 5, 22], homeShare: 0.35, detour: 1.25, bins: 65534 };
  const out = assignFlows({ n, x, y, pop }, { n: nv, zone, level, cap }, { parent, lenKm, capPphpd }, params);

  // brute force
  const popTot = sum(Array.from(pop));
  const T = Array.from({ length: n }, () => new Float64Array(n));
  const venueLoad = new Float64Array(nv);
  let pkm = 0;
  for (let l = 1; l <= 4; l++) {
    const vw = new Float64Array(n); let vtot = 0;
    for (let v = 0; v < nv; v++) if (level[v] === l) { vw[zone[v]] += cap[v]; vtot += cap[v]; }
    const A = Array.from({ length: n }, (_, j) => 0.65 * vw[j] / vtot + 0.35 * pop[j] / popTot);
    for (let i = 0; i < n; i++) {
      const prod = pop[i] * 3.7 * params.levelShare[l] / 2;
      if (!(prod > 0)) continue;
      const w = A.map((a, j) => a * Math.exp(-Math.hypot(x[i] - x[j], y[i] - y[j]) * 1.25 / params.lambdaKm[l]));
      const s = sum(w);
      for (let j = 0; j < n; j++) {
        const t = prod * w[j] / s; T[i][j] += t; pkm += 2 * t * Math.hypot(x[i] - x[j], y[i] - y[j]) * 1.25;
        for (let v = 0; v < nv; v++) if (level[v] === l && zone[v] === j) venueLoad[v] += t * (0.65 * vw[j] / vtot / A[j]) * cap[v] / vw[j];
      }
    }
  }
  const path = (i) => { const p = []; for (let c = i; c >= 0; c = parent[c]) p.push(c); return p; };
  const vol = new Float64Array(n); let pkmTree = 0, cross = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j || !(T[i][j] > 0)) continue;
    const pi = path(i), pj = path(j);
    if (pi[pi.length - 1] !== pj[pj.length - 1]) { cross += T[i][j]; }      // different trees: each climbs to its own root
    const sj = new Set(pj), si = new Set(pi);
    for (const c of pi) { if (sj.has(c)) break; if (parent[c] >= 0) { vol[c] += 2 * T[i][j]; pkmTree += 2 * T[i][j] * lenKm[c]; } }
    for (const c of pj) { if (si.has(c)) break; if (parent[c] >= 0) { vol[c] += 2 * T[i][j]; pkmTree += 2 * T[i][j] * lenKm[c]; } }
  }
  const produced = popTot * 3.7 / 2;
  within(out.produced, produced, 'trips produced = population x rate / 2 (outbound)', 1e-9);
  within(out.attracted, out.produced, 'trips produced = trips attracted', 1e-9);
  within(sum(Array.from(out.zoneAttracted)), out.produced, 'zone arrivals sum to trips', 1e-9);
  for (let z = 0; z < n; z++) { if (vol[z] > 1) within(out.linkVol[z], vol[z], 'link volume above zone ' + z, 2e-3); else assert(out.linkVol[z] < 1, 'empty link ' + z); }
  within(out.pkmTree, pkmTree, 'passenger-km on the tree', 2e-3);
  within(out.pkm, pkm, 'passenger-km of the trips (distance bins)', 0.01);
  for (let v = 0; v < nv; v++) within(out.venueLoad[v], venueLoad[v], 'venue load ' + v, 2e-3);
  assert(sum(Array.from(out.venueLoad)) < produced * (1 - 0.38) && sum(Array.from(out.venueLoad)) > 0.3 * produced * (1 - 0.38), 'venues draw part of the trips that leave the door, homes the rest');
  for (let z = 0; z < n; z++) within(out.linkVC[z] * 20000, out.linkVol[z] * PEAK.hourShare * PEAK.directionSplit, 'v/c units: people per hour per direction', 1e-5 + (out.linkVol[z] < 1 ? 1 : 0));
  assert(out.busiestVenues.length === 10 && out.busiestVenues[0].util >= out.busiestVenues[9].util, 'busiest venues sorted');
  assert(out.busiestLinks.length === 10 && out.busiestLinks[0].peoplePerDay >= out.busiestLinks[1].peoplePerDay, 'busiest links sorted');
  assert(cross > 0, 'the test city has two trees, so the forest case is exercised');
});

test('lattice assignment: long trips ride the grid, half x-first and half y-first, as walked by hand', () => {
  const R = rng(11), zw = 6, zh = 5, n = zw * zh, zoneKm = 3;
  const x = new Float32Array(n), y = new Float32Array(n), pop = new Float32Array(n), parent = new Int32Array(n);
  for (let z = 0; z < n; z++) { x[z] = (z % zw + 0.3 + 0.4 * R()) * zoneKm; y[z] = (((z / zw) | 0) + 0.3 + 0.4 * R()) * zoneKm; pop[z] = z === 8 ? 0 : 5e4 + 1e5 * R(); parent[z] = z === 0 ? -1 : (z % zw ? z - 1 : z - zw); }
  const nv = 12, zone = new Int32Array(nv), level = new Uint8Array(nv), cap = new Float32Array(nv);
  for (let v = 0; v < nv; v++) { zone[v] = Math.floor(R() * n); level[v] = 1 + (v % 4); cap[v] = 1000 + 9000 * R(); }
  const share = [0.38, 0.27, 0.18, 0.115, 0.055], lam = [0, 0.5, 1.6, 5, 22];
  const out = assignFlows({ n, zw, zh, zoneKm, x, y, pop }, { n: nv, zone, level, cap }, { parent, gridCapPphpd: 30000 }, { tripsPerPersonDay: 3.7, levelShare: share, lambdaKm: lam, bins: 65534 });
  const popTot = sum(Array.from(pop));
  const ex = new Float64Array((zw - 1) * zh), ey = new Float64Array(zw * (zh - 1));
  let gridTrips = 0, manhattan = 0, treeTrips = 0;
  for (let l = 1; l <= 4; l++) {
    const vw = new Float64Array(n); let vtot = 0;
    for (let v = 0; v < nv; v++) if (level[v] === l) { vw[zone[v]] += cap[v]; vtot += cap[v]; }
    for (let i = 0; i < n; i++) {
      const prod = pop[i] * 3.7 * share[l] / 2;
      if (!(prod > 0)) continue;
      const w = Array.from({ length: n }, (_, j) => (0.65 * vw[j] / vtot + 0.35 * pop[j] / popTot) * Math.exp(-Math.hypot(x[i] - x[j], y[i] - y[j]) * 1.25 / lam[l]));
      const s = sum(w);
      for (let j = 0; j < n; j++) {
        const t = prod * w[j] / s;
        if (l < 3) { if (i !== j) treeTrips += t; continue; }
        const ci = i % zw, ri = (i / zw) | 0, cj = j % zw, rj = (j / zw) | 0;
        gridTrips += t; manhattan += t * (Math.abs(ci - cj) + Math.abs(ri - rj));
        for (let c = Math.min(ci, cj); c < Math.max(ci, cj); c++) { ex[ri * (zw - 1) + c] += t; ex[rj * (zw - 1) + c] += t; }   // 2 x (half each way)
        for (let r = Math.min(ri, rj); r < Math.max(ri, rj); r++) { ey[r * zw + cj] += t; ey[r * zw + ci] += t; }
      }
    }
  }
  for (let e = 0; e < ex.length; e++) within(out.gridVolX[e], ex[e], 'x edge ' + e, 2e-3);
  for (let e = 0; e < ey.length; e++) within(out.gridVolY[e], ey[e], 'y edge ' + e, 2e-3);
  within(out.pkmGrid, 2 * manhattan * zoneKm, 'grid passenger-km = trips x lattice distance', 2e-3);
  within(out.attracted, out.produced, 'produced = attracted', 1e-9);
  within(out.produced, popTot * 3.7 / 2, 'all levels produced', 1e-9);
  // the tree carries only the short levels: a leaf link carries what its zone exchanges with the rest at levels 1-2
  let treeSum = 0; for (let z = 0; z < n; z++) treeSum += out.linkVol[z];
  assert(treeSum > 0 && treeSum < 2 * treeTrips * (zw + zh), 'tree carries the short trips only');
  const b = out.busiestGridEdges[0];
  within(b.vc * 30000, b.peoplePerDay * PEAK.hourShare * PEAK.directionSplit, 'grid v/c in people per hour per direction', 1e-5);
  const all = assignFlows({ n, zw, zh, zoneKm, x, y, pop }, { n: nv, zone, level, cap }, { parent }, { grid: false });
  assert(all.pkmGrid === 0 && sum(Array.from(all.linkVol)) > treeSum, 'grid: false puts every level on the tree');
});

test('assignFlows rejects a cyclic network', () => {
  let threw = false;
  try { assignFlows({ n: 3, x: new Float32Array(3), y: new Float32Array(3), pop: new Float32Array([1, 1, 1]) }, { n: 0, zone: new Int32Array(0), level: new Uint8Array(0), cap: new Float32Array(0) }, { parent: Int32Array.from([1, 2, 0]) }); }
  catch { threw = true; }
  assert(threw, 'cycle not detected');
});

test('aggregateZones keeps people and builds a tree', () => {
  const w = 50, h = 40, N = w * h, pop = new Float32Array(N), parent = new Int32Array(N).fill(-1);
  const cx = 24, cy = 19;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = j * w + i, dx = cx - i, dy = cy - j;
    if (dx * dx + dy * dy > 18 * 18) continue;
    pop[c] = 100;
    if (dx || dy) parent[c] = Math.abs(dx) >= Math.abs(dy) ? c + Math.sign(dx) : c + Math.sign(dy) * w;
  }
  const { zones, network, cellZone } = aggregateZones({ w, h, cellKm: 0.1, pop, parent }, 8);
  within(sum(Array.from(zones.pop)), sum(Array.from(pop)), 'population kept', 1e-9);
  assert(zones.n === 7 * 5 && cellZone(cy * w + cx) === 2 * 7 + 3, 'zone grid');
  let roots = 0;
  for (let z = 0; z < zones.n; z++) {
    if (network.parent[z] < 0) { if (zones.pop[z] > 0) roots++; continue; }
    let c = z, steps = 0; while (network.parent[c] >= 0 && steps++ <= zones.n) c = network.parent[c];
    assert(steps <= zones.n, 'cycle from zone ' + z);
    assert(c === cellZone(cy * w + cx), 'every zone drains to the centre zone');
    assert(network.lenKm[z] > 0, 'link length');
  }
  assert(roots === 1, 'one populated root: ' + roots);
  const out = assignFlows(zones, { n: 1, zone: Int32Array.from([cellZone(cy * w + cx)]), level: Uint8Array.from([3]), cap: Float32Array.from([5000]) }, network);
  within(out.attracted, out.produced, 'conservation on the aggregated grid', 1e-9);
  assert(out.busiestVenues[0].venue === 0 && out.venueLoad[0] > 0, 'the one venue is the busiest place');
});

let perf = null;
test('4 million cells: aggregate to 2,500 zones and assign in under a second', () => {
  const w = 2000, h = 2000, N = w * h, cellKm = 0.07;                     // 140 km square
  const pop = new Float32Array(N), parent = new Int32Array(N).fill(-1);
  const cx = 1000, cy = 1000, r2 = 980 * 980; let cells = 0;
  for (let j = 0; j < h; j++) { const dy = cy - j; for (let i = 0; i < w; i++) { const dx = cx - i; if (dx * dx + dy * dy <= r2) cells++; } }
  const each = P / cells;
  for (let j = 0, c = 0; j < h; j++) { const dy = cy - j;
    for (let i = 0; i < w; i++, c++) { const dx = cx - i; if (dx * dx + dy * dy > r2) continue;
      pop[c] = each; if (dx || dy) parent[c] = Math.abs(dx) >= Math.abs(dy) ? c + (dx > 0 ? 1 : -1) : c + (dy > 0 ? w : -w); } }
  const R = rng(3), nv = 20000, zone = new Int32Array(nv), level = new Uint8Array(nv), cap = new Float32Array(nv);
  let best = Infinity, out = null, zones = null, network = null;
  for (let run = 0; run < 3; run++) {
    const t0 = performance.now();
    const agg = aggregateZones({ w, h, cellKm, pop, parent }, 40);
    if (run === 0) {
      const live = []; for (let z = 0; z < agg.zones.n; z++) if (agg.zones.pop[z] > 0) live.push(z);
      for (let v = 0; v < nv; v++) { zone[v] = live[Math.floor(R() * live.length)]; level[v] = v < 14000 ? 1 : v < 19000 ? 2 : v < 19900 ? 3 : 4; cap[v] = [0, 12000, 25000, 80000, 300000][level[v]]; }   // centres, sized to the trips of their level
      zone[nv - 1] = agg.cellZone(cy * w + cx); cap[nv - 1] = 240000; level[nv - 1] = 4;           // a theme resort in the middle
    }
    const capPphpd = new Float32Array(agg.zones.n).fill(streetCapacity(1).total * agg.zones.zoneKm);   // a boulevard per km of zone face
    const o = assignFlows(agg.zones, { n: nv, zone, level, cap }, { ...agg.network, capPphpd, gridCapPphpd: gridFaceCapacityPphpd(agg.zones.zoneKm, net) });
    const ms = performance.now() - t0;
    if (ms < best) { best = ms; out = o; zones = agg.zones; network = agg.network; }
  }
  perf = { ms: best, zones: zones.n, assignMs: out.ms };
  within(sum(Array.from(zones.pop)), P, 'population kept through aggregation', 1e-4);
  within(out.produced, P * tt.tripsPerPersonDay / 2, 'outbound trips = people x rate / 2', 1e-4);
  within(out.attracted, out.produced, 'produced = attracted', 1e-9);
  assert(zones.n === 2500, 'zones: ' + zones.n);
  let maxVC = 0, n1 = 0; for (let z = 0; z < zones.n; z++) { if (out.linkVC[z] > maxVC) maxVC = out.linkVC[z]; if (out.linkVC[z] > 1) n1++; }
  let maxG = 0, sumG = 0, nG = 0;
  for (const a of [out.gridVCX, out.gridVCY]) for (let e = 0; e < a.length; e++) { if (a[e] > maxG) maxG = a[e]; if (a[e] > 0) { sumG += a[e]; nG++; } }
  perf.maxTreeVC = maxVC; perf.treeOver = n1; perf.maxGridVC = maxG; perf.meanGridVC = sumG / nG; perf.busiest = out.busiestVenues[0]; perf.meanKm = out.meanTripKm; perf.pkmGrid = out.pkmGrid;
  assert(maxVC > 0.05 && maxVC < 1 && n1 === 0, `short trips fit the boulevards (max v/c ${maxVC.toFixed(2)})`);
  assert(maxG > 0.3 && maxG < 1.2 && perf.meanGridVC < maxG, `rail grid is busiest near the centre (max v/c ${maxG.toFixed(2)})`);
  assert(out.busiestVenues.length === 10 && out.busiestVenues[0].util > 1, 'some centre is over its comfortable capacity');
  within(out.pkmGrid, (tt.byBand[3].pkm + tt.byBand[4].pkm + tt.byBand[5].pkm), 'lattice passenger-km against the trip table (levels 3-4)', 0.25);
  assert(out.meanTripKm > 1 && out.meanTripKm < 15, 'mean trip beyond the door: ' + out.meanTripKm.toFixed(1) + ' km');
  assert(best < 1000, `took ${best.toFixed(0)} ms`);
});

test('gravity decay lengths give trip lengths near the band means on the big city', () => {
  // one level at a time on a coarse uniform disc
  const n1 = 60, n = n1 * n1, x = new Float32Array(n), y = new Float32Array(n), pop = new Float32Array(n), parent = new Int32Array(n).fill(-1);
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) { const z = j * n1 + i; x[z] = (i + 0.5) * 2.4; y[z] = (j + 0.5) * 2.4; pop[z] = Math.hypot(i - 29.5, j - 29.5) <= 30 ? 1e5 : 0; if (z) parent[z] = z - 1 >= 0 && i > 0 ? z - 1 : z - n1; }
  const none = { n: 0, zone: new Int32Array(0), level: new Uint8Array(0), cap: new Float32Array(0) };
  const want = [0, 0, 2.3, 8, (0.04 * 25 + 0.015 * 60) / 0.055];
  for (const l of [3, 4]) {
    const share = [0, 0, 0, 0, 0]; share[l] = 1;
    const o = assignFlows({ n, x, y, pop }, none, { parent }, { levelShare: share });
    const mean = o.pkm / 2 / o.produced;
    assert(mean > want[l] * 0.7 && mean < want[l] * 1.3, `level ${l}: mean ${mean.toFixed(1)} km against band mean ${want[l].toFixed(1)} km`);
  }
  assert(GRAVITY.lambdaKm.length === 5 && GRAVITY.lambdaKm.every((v, i) => i === 0 || v > GRAVITY.lambdaKm[i - 1]), 'lambda increases with level');
});

console.log(results.join('\n'));
if (perf) console.log(`\nflow model: ${perf.zones} zones from 4,000,000 cells in ${perf.ms.toFixed(0)} ms (assignment ${perf.assignMs.toFixed(0)} ms); max v/c tree ${perf.maxTreeVC?.toFixed(2)}, rail grid ${perf.maxGridVC?.toFixed(2)} (mean ${perf.meanGridVC?.toFixed(2)})`);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
