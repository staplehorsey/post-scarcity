// Node 22 offline test for src/data/materials.js.  Run: node tests/materials.test.mjs
// Recomputes the headline per-household and national totals straight from the raw intensities
// (its own arithmetic, written out term by term; computeBill is called only to compare), and
// checks units, sources, ordering of ranges and the roll-up.
import { INTENSITIES as I, SOURCES, PRODUCTION, YARDSTICKS, UNITS, ENERGY_MIXES, DEFAULT_PARAMS, RECYCLING_NOTES, MATERIALS,
  ASSUMED, computeBill, computeRange, buildingPerM2 } from '../src/data/materials.js';
import { US, TOWER } from '../src/presets.js';

let passed = 0, failed = 0;
const results = [];
function test(name, fn) {
  try { fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.message ? e.message : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function within(got, want, msg, tol = 0.005) {
  if (!(Number.isFinite(got) && Number.isFinite(want))) throw new Error(`${msg}: not finite (${got}, ${want})`);
  const rel = Math.abs(got - want) / Math.max(Math.abs(want), 1e-12);
  if (rel > tol) throw new Error(`${msg}: model ${got} vs recomputed ${want} (${(rel * 100).toFixed(3)}% off)`);
}

/** Independent recompute of one household's bill at a level, for the default mix and the balanced energy mix. */
function recompute(L, mix = { highrise: 0.7, midrise: 0.3, timber: 0 }, energyMix = 'balanced') {
  const A = I.areaGrossM2[L];
  const S = I.structure, F = I.fitout;
  const HH = 137.1e6, POP = 341.8e6, pph = POP / HH;
  const cem = I.cementInConcrete[L], agg = I.aggregateInConcrete[L];
  const perM2 = (k) => mix.highrise * S.highrise[k][L] + mix.midrise * S.midrise[k][L] + mix.timber * S.timber[k][L];
  // home
  const liftN = I.liftsPerHousehold[L] * I.liftHeightFactor[L];
  const home = {
    concrete: A * perM2('concrete'),
    steel: A * perM2('steel') + liftN * I.liftSteelKg[L],
    timber: A * perM2('timber'),
    copper: A * F.copper[L] + liftN * I.liftCopperKg[L] + I.heatPumpsPerHousehold[L] * I.heatPumpCopperKg[L],
    aluminum: A * F.aluminum[L], glass: A * F.glass[L], gypsum: A * F.gypsum[L],
    insulation: A * F.insulation[L], plastics: A * F.plastics[L], ceramics: A * F.ceramics[L],
  };
  // furnishings
  const furn = I.furnishingFlowKgPerYr[L] * I.furnishingLifeYr[L] * I.furnishingSizeFactor[L];
  const furnSteel = furn * I.furnishingSteelShare[L], furnTimber = furn * I.furnishingTimberShare[L];
  // city
  const land = (A / 30 * (9290.3 / 2322.6) + 557e6 / HH) / (1 - 0.14);
  const street = land * I.streetShare[L];
  const trench = street / I.streetWidthM[L];
  const slab = street * I.streetSlabM[L] * 2400 + trench * I.utilityConcreteKgPerM[L];
  const base = street * I.streetBaseM[L] * I.streetBaseDensity[L];
  const km = I.metroKmPerMillion[L] * pph / 1e6;
  const mCem = km * (1440.2e3 + 9233.9e3), mAgg = km * (15673.0e3 + 100487.0e3), mSteel = km * (1144.6e3 + 9121.6e3);
  const nr = I.nonResidentialM2[L], M = S.midrise;
  const city = {
    concrete: slab + mCem + mAgg + nr * M.concrete[L],
    cement: slab * cem + mCem + nr * M.concrete[L] * cem,
    aggregate: slab * agg + base + mAgg + nr * M.concrete[L] * agg,
    looseAggregate: base,
    steel: trench * I.utilitySteelKgPerM[L] + mSteel + nr * M.steel[L],
    timber: nr * M.timber[L],
    copper: nr * F.copper[L] + I.gridCopperKg[L], aluminum: nr * F.aluminum[L] + I.gridAluminumKg[L],
    glass: nr * F.glass[L], gypsum: nr * F.gypsum[L], insulation: nr * F.insulation[L], plastics: nr * F.plastics[L], ceramics: nr * F.ceramics[L],
  };
  // electricity
  const kWh = A * I.thermalDemand[L] * I.heatPumpInput[L] + A * I.lightingFansKWhM2[L] + I.householdKWh[L] + I.transportKWh[L] + I.cityServicesKWh[L];
  // energy system
  const mx = ENERGY_MIXES[energyMix];
  const kW = {
    solar: mx.shares.solar * kWh / (8760 * 0.25) * I.overbuild[L],
    wind: mx.shares.wind * kWh / (8760 * 0.35) * I.overbuild[L],
    nuclear: mx.shares.nuclear * kWh / (8760 * 0.85),
  };
  const stor = mx.storageHours * kWh / 8760;
  const en = (k) => kW.solar * (I.solar[k]?.[L] || 0) + kW.wind * (I.wind[k]?.[L] || 0) + kW.nuclear * (I.nuclear[k]?.[L] || 0) + stor * (I.battery[k]?.[L] || 0);
  const t = {};
  t.concrete = home.concrete + city.concrete + en('concrete');
  t.cement = home.concrete * cem + city.cement + en('concrete') * cem;
  t.aggregate = home.concrete * agg + city.aggregate + en('concrete') * agg;
  t.looseAggregate = city.looseAggregate;
  t.steel = home.steel + furnSteel + city.steel + en('steel');
  t.timber = home.timber + furnTimber + city.timber;
  t.copper = home.copper + city.copper + en('copper');
  t.aluminum = home.aluminum + city.aluminum + en('aluminum');
  t.glass = home.glass + city.glass + en('glass');
  t.gypsum = home.gypsum + city.gypsum;
  t.insulation = home.insulation + city.insulation;
  t.plastics = home.plastics + city.plastics + en('plastics');
  t.ceramics = home.ceramics + city.ceramics;
  t.silicon = en('silicon'); t.lithium = en('lithium'); t.nickel = en('nickel');
  const Em = I.embodied;
  let MJ = 0, CO2 = 0;
  for (const k of ['concrete', 'steel', 'aluminum', 'copper', 'glass', 'timber', 'gypsum', 'insulation', 'plastics', 'ceramics', 'looseAggregate']) {
    MJ += t[k] * Em[k].energy[L]; CO2 += t[k] * Em[k].carbon[L];
  }
  return { t, kWh, MJ, CO2, land, kW, stor, A };
}

const HEAD = ['concrete', 'cement', 'aggregate', 'steel', 'copper', 'aluminum', 'glass', 'timber', 'gypsum', 'insulation', 'plastics', 'ceramics', 'silicon', 'lithium'];

for (const L of ['low', 'central', 'high']) {
  test(`${L}: per-household totals match an independent recompute within 0.5%`, () => {
    const b = computeBill({ level: L }), r = recompute(L);
    for (const k of HEAD) within(b.perHousehold.materialsKg[k], r.t[k], `${L} ${k}`);
    within(b.perHousehold.electricityKWhPerYr, r.kWh, `${L} electricity`);
    within(b.perHousehold.embodiedMJ, r.MJ, `${L} embodied energy`);
    within(b.perHousehold.embodiedKgCO2, r.CO2, `${L} embodied carbon`);
    within(b.city.landM2, r.land, `${L} land`);
    within(b.energySystem.storageKWhPerHousehold, r.stor, `${L} storage`);
  });
  test(`${L}: per household x 137.1M = national; per person, per building and per million households follow`, () => {
    const b = computeBill({ level: L }), r = recompute(L);
    for (const k of HEAD) {
      within(b.national.materialsKg[k], r.t[k] * 137.1e6, `${L} national ${k}`);
      within(b.national.materialsKg[k], b.perHousehold.materialsKg[k] * US.households, `${L} roll-up ${k}`, 1e-9);
      within(b.perMillionHouseholds.materialsKg[k], r.t[k] * 1e6, `${L} per million ${k}`);
      within(b.perPerson.materialsKg[k] * 341.8e6, b.national.materialsKg[k], `${L} per person x population ${k}`, 1e-9);
      within(b.perBuilding.materialsKg[k], r.t[k] * (2322.6 * 30 / r.A), `${L} per building ${k}`);
    }
    within(b.national.electricityKWhPerYr, r.kWh * 137.1e6, 'national electricity');
    within(b.national.embodiedKgCO2, r.CO2 * 137.1e6, 'national carbon');
  });
}

test('other mixes: all-timber and the two other energy mixes also match the recompute', () => {
  const mix = { highrise: 0, midrise: 0, timber: 1 };
  const b = computeBill({ mix }), r = recompute('central', mix);
  for (const k of HEAD) within(b.perHousehold.materialsKg[k], r.t[k], `timber ${k}`);
  for (const em of ['solarHeavy', 'nuclearHeavy']) {
    const b2 = computeBill({ energyMix: em }), r2 = recompute('central', undefined, em);
    for (const k of HEAD) within(b2.perHousehold.materialsKg[k], r2.t[k], `${em} ${k}`);
    for (const tch of ['solar', 'wind', 'nuclear']) within(b2.energySystem.capacityKWPerHousehold[tch], r2.kW[tch], `${em} ${tch} kW`);
  }
});

test('sliders: area scales the home linearly; overrides and switches work', () => {
  const a = computeBill({ areaGrossM2: 500 }), b = computeBill({ areaGrossM2: 1000 });
  within(b.components.home.concrete, 2 * a.components.home.concrete, 'home concrete doubles with area', 1e-9);
  within(b.components.home.glass, 2 * a.components.home.glass, 'home glass doubles with area', 1e-9);
  const o = computeBill({ overrides: { 'fitout.copper': 0 } });
  assert(o.components.home.copper < computeBill().components.home.copper / 5, 'copper override lowers copper');
  const bare = computeBill({ includeCity: false, includeEnergySystem: false, includeFurnishings: false });
  within(bare.perHousehold.materialsKg.concrete, bare.components.home.concrete, 'home only', 1e-12);
  assert(computeBill({ mix: { timber: 1, highrise: 0, midrise: 0 } }).perHousehold.materialsKg.cement < 0.5 * computeBill().perHousehold.materialsKg.cement, 'timber cuts cement by more than half');
});

test('components add up to the household total; cement and aggregate stay inside concrete', () => {
  const b = computeBill();
  for (const k of MATERIALS) {
    const sum = Object.values(b.components).reduce((s, c) => s + (c[k] || 0), 0);
    within(b.perHousehold.materialsKg[k] || 0, sum, `components ${k}`, 1e-9);
  }
  const m = b.perHousehold.materialsKg;
  assert(m.cement < m.concrete && m.aggregate - m.looseAggregate < m.concrete, 'cement and bound aggregate are parts of concrete');
  const frac = m.cement / m.concrete;
  assert(frac > 0.12 && frac < 0.20, `cement share of concrete ${frac}`);
});

test('expansion table: recomputed from national totals and PRODUCTION', () => {
  const b = computeBill();
  const cementMt = b.national.materialsKg.cement / 1e9;
  within(b.expansion.cement.totalMt, cementMt, 'cement Mt', 1e-9);
  within(b.expansion.cement.yearsOfUSOutput, cementMt / 84, 'cement years of US output');
  within(b.expansion.cement.yearsOfWorldOutput, cementMt / 3800, 'cement years of world output');
  for (const y of [10, 20, 30, 50]) {
    within(b.expansion.cement.byYears[y].usExpansionFactor, 1 + cementMt / y / 84, `cement factor ${y}`);
    const st = b.national.materialsKg.steel / 1e9;
    within(b.expansion.steel.byYears[y].usExpansionFactor, 1 + st / y / 82, `steel factor ${y}`);
    within(b.expansion.steel.byYears[y].usExpansionFactorNetOfScrap, 1 + st * (1 - 0.17) / y / 82, `steel net factor ${y}`);
    const cu = b.national.materialsKg.copper / 1e9;
    within(b.expansion.copper.byYears[y].shareOfWorldOutput, cu / y / 23, `copper world share ${y}`);
    within(b.expansion.copper.byYears[y].usExpansionFactorNetOfScrap, 1 + cu * 0.7 / y / 1.0, `copper net factor ${y}`);
    const ti = b.national.materialsKg.timber / 1e9;
    within(b.expansion.timber.byYears[y].shareOfWorldOutput, ti * 2 / y / (1960 * 0.48), `timber world share ${y}`);
  }
  within(b.energyExpansion.electricity.demandTWhPerYr, b.perHousehold.electricityKWhPerYr * 137.1e6 / 1e9, 'TWh');
  within(b.energyExpansion.electricity.shareOfUSGeneration, b.perHousehold.electricityKWhPerYr * 137.1e6 / 1e9 / 4430, 'share of generation');
  within(b.energyExpansion.embodied.quads, b.national.embodiedMJ / 3.6 * 3412.14 / 1e15, 'quads');
});

test('units: kg, t, Mt, Gt; kWh, TWh, quads', () => {
  assert(UNITS.kgPerT * UNITS.tPerMt === UNITS.kgPerMt && UNITS.kgPerT * UNITS.tPerGt === UNITS.kgPerGt, 'mass ladder');
  within(UNITS.kWhPerQuad, 1e15 / 3412.14, 'kWh per quad', 1e-12);
  within(UNITS.kWhPerQuad / UNITS.kWhPerTWh, 293.07, 'TWh per quad', 1e-4);
  within(UNITS.MJPerQuad, 1.0551e12, 'MJ per quad', 1e-4);
  within(PRODUCTION.electricity.usTWh / (UNITS.kWhPerQuad / 1e9), 15.12, 'US generation in quads of electricity', 1e-3);
  // a t/MW intensity is a kg/kW intensity: 1 kW of solar at 65.3 t/MW is 65.3 kg of steel
  const b = computeBill({ energyMix: { shares: { solar: 1, wind: 0, nuclear: 0 }, storageHours: 0 } });
  within(b.components.energy.steel / b.energySystem.capacityKWPerHousehold.solar, I.solar.steel.central, 't/MW = kg/kW', 1e-9);
  within(b.energySystem.nationalGW.solar, b.energySystem.capacityKWPerHousehold.solar * 137.1e6 / 1e6, 'GW', 1e-9);
  // copper from pounds per square foot
  within(I.fitout.copper.central, 439 * 0.45359237 / (2100 * 0.09290304), 'CDA single-family copper kg/m2', 1e-9);
  within(I.fitout.copper.central, 1.0207, 'about 1.02 kg/m2', 1e-3);
  within(I.furnishingFlowKgPerYr.central, 170.05, 'furnishing flow kg per household a year', 1e-3);
  within(TOWER.plateM2, 25000 * 0.09290304, 'tower plate', 1e-4);
});

test('every src resolves; every value has a unit; low <= central <= high everywhere', () => {
  const ids = new Set(SOURCES.map((s) => s.id));
  assert(ids.size === SOURCES.length, 'source ids are unique');
  for (const s of SOURCES) assert(s.title && s.url && s.accessed === '2026-12-04', `source ${s.id} is complete`);
  let n = 0;
  (function walk(o, path) {
    for (const [k, x] of Object.entries(o)) {
      if (!x || typeof x !== 'object') continue;
      if ('src' in x) {
        n++;
        assert(x.src === 'assumed' || ids.has(x.src), `${path}${k}: src "${x.src}" not in SOURCES`);
        assert(typeof x.unit === 'string' && x.unit.length > 0, `${path}${k}: no unit`);
        if (x.src === 'assumed') assert('central' in x, `${path}${k}: assumed entries are ranges`);
        // sources named inside notes must resolve too
        for (const m of (x.note || '').matchAll(/src ([a-z0-9.-]+[a-z0-9])/g)) assert(ids.has(m[1]), `${path}${k}: note cites unknown src "${m[1]}"`);
        if ('central' in x) {
          for (const l of ['low', 'central', 'high']) assert(Number.isFinite(x[l]), `${path}${k}.${l} is not a number`);
          assert(x.low <= x.central && x.central <= x.high, `${path}${k}: ${x.low} <= ${x.central} <= ${x.high} fails`);
        }
      } else walk(x, path + k + '.');
    }
  })(I, '');
  assert(n > 90, `walked ${n} intensity entries`);
  for (const [k, P] of Object.entries(PRODUCTION)) { assert(ids.has(P.src), `PRODUCTION.${k} src`); assert(Number.isInteger(P.year), `PRODUCTION.${k} year`); }
  for (const [k, R] of Object.entries(RECYCLING_NOTES)) { assert(ids.has(R.src), `RECYCLING_NOTES.${k}`); assert(k in DEFAULT_PARAMS.recycling, k); }
  for (const [k, Y] of Object.entries(YARDSTICKS)) for (const y of Array.isArray(Y) ? Y : [Y]) assert(ids.has(y.src), `YARDSTICKS.${k} src`);
  assert(ASSUMED.length > 0 && ASSUMED.every((a) => typeof a === 'string'), 'assumptions are listed');
});

test('ranges: the low bill never exceeds central, nor central the high, for every material and total', () => {
  const r = computeRange();
  for (const k of MATERIALS) {
    assert(r.low.perHousehold.materialsKg[k] <= r.central.perHousehold.materialsKg[k], `${k} low <= central`);
    assert(r.central.perHousehold.materialsKg[k] <= r.high.perHousehold.materialsKg[k], `${k} central <= high`);
  }
  for (const f of ['electricityKWhPerYr', 'embodiedMJ', 'embodiedKgCO2']) assert(r.low.national[f] <= r.central.national[f] && r.central.national[f] <= r.high.national[f], f);
});

test('sanity against reality', () => {
  const b = computeBill();
  const hr = buildingPerM2('highrise');
  const tor = YARDSTICKS.realBuildings[0];
  assert(hr.concrete >= tor.concreteKgM2[0] && hr.concrete <= tor.concreteKgM2[1], 'high-rise concrete inside the measured Toronto towers');
  assert(hr.concrete < YARDSTICKS.realBuildings[2].concreteKgM2[0], 'and below Burj Khalifa');
  within(YARDSTICKS.realBuildings[2].concreteKgM2[0], 2559, 'Burj Khalifa concrete kg/m2', 1e-3);
  const co2m2 = b.perHousehold.embodiedKgCO2 / b.params.areaGrossM2;
  assert(co2m2 > 200 && co2m2 < 600, `embodied carbon ${co2m2.toFixed(0)} kgCO2/m2 is of the order of published structures (200 to 500)`);
  const cementGt = b.national.materialsKg.cement / 1e12;
  assert(cementGt > YARDSTICKS.chinaCement3yrGt.value && cementGt > YARDSTICKS.usCement20thCenturyGt.value, 'cement exceeds both yardsticks');
  assert(b.electricity.perM2 > 8 && b.electricity.perM2 < 40, 'building electricity per m2 is plausible');
});

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
