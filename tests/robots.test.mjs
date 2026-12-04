// Node 22 offline test for src/data/robots.js.  Run: node tests/robots.test.mjs
// Recomputes every number in HEADLINES from FACTS and PARAMS with formulas written here (not the
// module's functions), checks the module's functions give the same, replays the replication rule
// by hand for the first generations and with a separately written simulator, and checks sources.
import { FACTS, PARAMS, SOURCES, HEADLINES as H, SCENARIOS, TESLA_TIMELINE, STEPS_PER_YEAR, DEFAULT_SCENARIO,
  paramValues, labourForBuild, fleetNeeded, fleetLifecycle, replicate, sensitivity,
  reserveCeilings, supplyDoublingYears, physicalLimits, materialsCapacity } from '../src/data/robots.js';
import { computeBill, PRODUCTION, INTENSITIES } from '../src/data/materials.js';
import { US } from '../src/presets.js';

let passed = 0, failed = 0;
const results = [];
function test(name, fn) {
  try { fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.message ? e.message : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function within(stored, calc, msg, tol = 0.005) {
  if (!(Number.isFinite(stored) && Number.isFinite(calc))) throw new Error(`${msg}: not finite (${stored}, ${calc})`);
  const rel = Math.abs(stored - calc) / Math.max(Math.abs(calc), 1e-12);
  if (rel > tol) throw new Error(`${msg}: stored ${stored} vs recomputed ${calc} (${(rel * 100).toFixed(2)}% off)`);
}
const SQFT = 0.3048 * 0.3048;
const v = (k) => FACTS[k].value;
const START = 2027;
// years are compared as time elapsed since the start, so 0.5% means 0.5% of the elapsed time
const withinYear = (stored, calc, msg) => within(stored - START, calc - START, msg);

/** Independent parameter pick: best = the end that means less work / fewer robots. */
function pick(which) {
  const o = {};
  for (const [k, p] of Object.entries(PARAMS)) {
    o[k] = which === 'central' ? p.central
      : which === 'best' ? (p.better === 'low' ? p.low : p.high)
      : (p.better === 'low' ? p.high : p.low);
  }
  return o;
}

/** Independent re-derivation of Parts 1 and 2. */
function recompute(a) {
  const o = {};
  o.floorM2 = v('households') * v('grossM2PerHousehold');
  o.buildings = o.floorM2 * a.onsiteHoursPerM2;
  o.onsite = o.buildings * (1 + a.cityShare);
  o.total = o.onsite * (1 + a.upstreamPerOnsiteHour);
  o.conYear = v('usConstructionWeeklyHours') * 52;
  o.usCon = v('usConstructionEmployment') * o.conYear;
  o.usAll = v('usPersonsAtWork') * v('usAverageWeeklyHours') * 52;
  o.personYears = o.total / o.conYear;
  o.maint = o.floorM2 * a.maintHoursPerM2Yr;
  o.clean = o.floorM2 * a.cleanHoursPerM2Yr;
  o.cityUp = (o.maint + o.clean) * a.cityShare;
  o.service = v('households') * 365 * a.serviceHoursPerHouseholdDay;
  o.upkeep = o.maint + o.clean + o.cityUp + o.service;
  o.robotHours = a.workHoursPerDay * 365 * a.availability;
  o.hEq = o.robotHours * a.productivity * (1 - a.repairShare);
  o.fleet = (T) => o.total / o.hEq / T;
  o.steady = o.upkeep / o.hEq;
  return o;
}
const C = recompute(pick('central')), B = recompute(pick('best')), W = recompute(pick('worst'));

test('inputs agree with the rest of the project', () => {
  assert(v('households') === US.households, 'households = presets.US.households');
  assert(v('population') === US.population, 'population = presets.US.population');
  within(v('grossM2PerHousehold'), 733, 'gross m2 per household');
  within(H.floorM2, C.floorM2, 'total floor area');
});

test('hours per m2 of the reference buildings', () => {
  within(H.hoursPerM2.burj, v('burjManHours') / v('burjFloorAreaM2'), 'Burj Khalifa');
  within(v('burjHoursPerM2'), v('burjManHours') / v('burjFloorAreaM2'), 'Burj fact');
  within(H.hoursPerM2.burjBuiltUp, v('burjManHours') / (v('burjBuiltUpSqft') * SQFT), 'Burj on built-up area');
  within(v('burjHoursPerM2BuiltUp'), v('burjManHours') / (v('burjBuiltUpSqft') * SQFT), 'Burj built-up fact');
  within(v('burjFloorAreaM2') / SQFT, 3331100, 'Burj floor area in sq ft', 0.001);
  within(H.hoursPerM2.sgPublicHousing, v('sgManDayHours') / v('sgPublicHousingM2PerManDay'), 'Singapore public housing');
  within(H.hoursPerM2.sgNonLanded, v('sgManDayHours') / v('sgNonLandedM2PerManDay'), 'Singapore non-landed');
  within(H.hoursPerM2.sgLanded, v('sgManDayHours') / v('sgLandedM2PerManDay'), 'Singapore landed');
  within(v('sgPublicHousingHoursPerM2'), 8 / 0.554, 'sg fact a'); within(v('sgNonLandedHoursPerM2'), 8 / 0.395, 'sg fact b'); within(v('sgLandedHoursPerM2'), 8 / 0.204, 'sg fact c');
  within(H.hoursPerM2.usMultifamily1971, v('usMultifamilyOnsiteHoursPer100Sqft') / (100 * SQFT), 'US multifamily');
  within(v('usMultifamilyOnsiteHoursPerM2'), 64.8 / (100 * SQFT), 'US multifamily fact');
  within(H.hoursPerM2.usSingleFamily1969, v('usSingleFamilyOnsiteHoursPer100Sqft') / (100 * SQFT), 'US single-family');
  within(v('usSingleFamilyOnsiteHoursPerM2'), 82 / (100 * SQFT), 'US single-family fact');
  const site = v('miniSkySiteWorkers') * v('miniSkySiteDays') * 8;
  const fac = v('miniSkyFactoryWorkers') * v('miniSkyFactoryMonths') * v('miniSkyFactoryHoursPerMonth');
  within(H.hoursPerM2.miniSkyCitySite, site / v('miniSkyFloorAreaM2'), 'Mini Sky City site');
  within(H.hoursPerM2.miniSkyCity, (site + fac) / v('miniSkyFloorAreaM2'), 'Mini Sky City total');
  within(v('miniSkySiteHoursPerM2'), site / 180000, 'mini fact a'); within(v('miniSkyTotalHoursPerM2'), (site + fac) / 180000, 'mini fact b');
  // the survey's own ratios
  within(v('usMultifamilyUpstreamPerOnsiteHour'), (164 - 64.8) / 64.8, 'multifamily upstream ratio', 0.03);
  within(v('usSingleFamilyUpstreamPerOnsiteHour'), (217 - 82) / 82, 'single-family upstream ratio', 0.03);
  // the chosen range sits on those references
  within(PARAMS.onsiteHoursPerM2.low, H.hoursPerM2.usMultifamily1971, 'low = US multifamily', 0.01);
  within(PARAMS.onsiteHoursPerM2.central, H.hoursPerM2.sgNonLanded, 'central = Singapore towers', 0.02);
  within(PARAMS.onsiteHoursPerM2.high, H.hoursPerM2.burj, 'high = Burj', 0.01);
});

test('upkeep rates come from the benchmarks', () => {
  const fte = v('fteHoursPerYear');
  within(PARAMS.maintHoursPerM2Yr.low, fte / (v('maintSqftPerFteQ1') * SQFT), 'maint low');
  within(PARAMS.maintHoursPerM2Yr.central, fte / (v('maintSqftPerFteMedian') * SQFT), 'maint central');
  within(PARAMS.maintHoursPerM2Yr.high, fte / (v('maintSqftPerFteQ3') * SQFT), 'maint high');
  within(PARAMS.cleanHoursPerM2Yr.low, fte / (v('janSqftPerFteBest') * SQFT), 'clean low');
  within(PARAMS.cleanHoursPerM2Yr.central, fte / (v('janSqftPerFteMid') * SQFT), 'clean central');
  within(PARAMS.cleanHoursPerM2Yr.high, fte / (v('janSqftPerFteWorst') * SQFT), 'clean high');
  within(PARAMS.workPowerKW.central, v('figure03BatteryKWh') / v('figure03RuntimeH'), 'work power = Figure 03 pack / runtime');
});

test('build hours (central, best, worst)', () => {
  const h = H.build.central;
  within(h.onsiteHours, C.onsite, 'on-site hours');
  within(h.totalHours, C.total, 'total hours');
  within(h.personYears, C.personYears, 'person-years');
  within(H.today.usConstructionHoursPerYear, C.usCon, 'US construction hours a year');
  within(H.today.usHoursPerYear, C.usAll, 'US hours a year');
  within(h.yearsOfUsConstructionOnsite, C.onsite / C.usCon, 'years of US construction');
  within(h.yearsOfAllUsWork, C.total / C.usAll, 'years of all US work');
  within(h.hoursPerHousehold, C.total / v('households'), 'hours per household');
  within(H.build.best.totalHours, B.total, 'best total'); within(H.build.worst.totalHours, W.total, 'worst total');
  assert(B.total <= C.total && C.total <= W.total, 'best <= central <= worst');
  const L = labourForBuild();
  within(L.totalHours, C.total, 'labourForBuild total', 1e-9); within(L.onsiteHours, C.onsite, 'labourForBuild onsite', 1e-9);
  within(labourForBuild(paramValues('best')).totalHours, B.total, 'fn best', 1e-9);
  within(labourForBuild(paramValues('worst')).totalHours, W.total, 'fn worst', 1e-9);
});

test('upkeep hours', () => {
  const u = H.upkeep.central;
  within(u.maintHours, C.maint, 'maintenance'); within(u.cleanHours, C.clean, 'cleaning');
  within(u.cityUpkeepHours, C.cityUp, 'city upkeep'); within(u.serviceHours, C.service, 'services');
  within(u.hoursPerYear, C.upkeep, 'upkeep total');
  within(u.hoursPerHouseholdDay, C.upkeep / v('households') / 365, 'per household day');
  within(u.shareOfUsWork, C.upkeep / C.usAll, 'share of US work');
  within(H.upkeep.best.hoursPerYear, B.upkeep, 'best'); within(H.upkeep.worst.hoursPerYear, W.upkeep, 'worst');
  within(labourForBuild().upkeepHoursPerYear, C.upkeep, 'fn upkeep', 1e-9);
});

test('robots needed', () => {
  within(H.robot.robotHoursPerYear, C.robotHours, 'robot-hours a year');
  within(H.robot.humanHoursPerRobotYear, C.hEq, 'human-hours per robot-year');
  within(H.robot.humanWorkerEquivalents, C.hEq / C.conYear, 'worker equivalents');
  for (const [name, R] of [['central', C], ['best', B], ['worst', W]]) {
    const f = H.fleet[name];
    within(f.build10, R.fleet(10), `${name} 10-year`); within(f.build20, R.fleet(20), `${name} 20-year`);
    within(f.build30, R.fleet(30), `${name} 30-year`); within(f.steadyState, R.steady, `${name} steady`);
    const N = fleetNeeded(paramValues(name));
    within(N.build10, R.fleet(10), `fn ${name} 10`, 1e-9); within(N.steadyState, R.steady, `fn ${name} steady`, 1e-9);
    within(N.forBuild(25), R.fleet(25), `fn ${name} forBuild(25)`, 1e-9);
  }
  within(H.fleet.central.perHouseholdBuild20, C.fleet(20) / v('households'), 'per household, 20-year');
  within(H.fleet.central.perHouseholdSteady, C.steady / v('households'), 'per household, steady');
  for (const k of ['build10', 'build20', 'build30', 'steadyState']) assert(H.fleet.best[k] <= H.fleet.central[k] && H.fleet.central[k] <= H.fleet.worst[k], `fleet ${k} ordered`);
});

test('life cycle: power, batteries, materials', () => {
  const a = pick('central'), l = H.lifecycle, N = C.fleet(20);
  const kWh = (C.robotHours * a.workPowerKW + (8760 - C.robotHours) * a.idlePowerKW) / a.chargeEfficiency;
  within(l.kWhPerRobotYear, kWh, 'kWh per robot-year');
  within(l.fleetTWh, N * kWh / 1e9, 'fleet TWh');
  within(l.shareOfUsGeneration, N * kWh / 1e9 / v('usGenerationTWh'), 'share of US generation');
  within(l.averageGW, N * kWh / 1e6 / 8760, 'average GW');
  within(l.steadyStateTWh, C.steady * kWh / 1e9, 'steady-state TWh');
  const life = a.batteryCycleLife / (C.robotHours * a.workPowerKW / a.batteryKWh);
  within(l.batteryLifeYears, life, 'battery life');
  within(l.batteryStockGWh, N * a.batteryKWh / 1e6, 'battery stock');
  within(l.batteryGWhPerYear, N * a.batteryKWh / 1e6 / life, 'battery GWh a year');
  within(l.replacementsPerYear, N / a.serviceLifeYears, 'replacements');
  within(l.repairRobots, N * a.repairShare, 'repair robots');
  within(l.massStockT, N * a.robotMassKg / 1000, 'mass'); within(l.massPerYearT, N / a.serviceLifeYears * a.robotMassKg / 1000, 'mass a year');
  within(l.aluminumStockT, N * a.aluminumKg / 1000, 'aluminium'); within(l.copperStockT, N * a.copperKg / 1000, 'copper');
  within(l.batteryMetalsStockT, N * a.batteryMetalsKg / 1000, 'battery metals'); within(l.rareEarthStockT, N * a.rareEarthKg / 1000, 'rare earths');
  within(l.rareEarthPerYearT, N / a.serviceLifeYears * a.rareEarthKg / 1000, 'rare earths a year');
  within(l.rareEarthVsWorldYear, N * a.rareEarthKg / 1000 / v('worldRareEarthT'), 'rare earth vs world');
  within(l.aluminumVsUsYear, N * a.aluminumKg / 1000 / v('usAluminumConsumptionT'), 'aluminium vs US');
  within(l.copperVsUsYear, N * a.copperKg / 1000 / v('usCopperConsumptionT'), 'copper vs US');
  const f = fleetLifecycle();
  within(f.fleetTWh, N * kWh / 1e9, 'fn TWh', 1e-9); within(f.batteryLifeYears, life, 'fn battery', 1e-9);
  within(f.stockT.rareEarth, N * a.rareEarthKg / 1000, 'fn rare earth', 1e-9);
  within(fleetLifecycle({ fleet: C.steady }).fleetTWh, C.steady * kWh / 1e9, 'fn steady TWh', 1e-9);
  assert(f.kgPerRobot.other > 0, 'named materials weigh less than the robot');
  for (const w of ['best', 'worst']) assert(fleetLifecycle(paramValues(w)).kgPerRobot.other > 0, `${w}: named materials weigh less than the robot`);
});

// ---- replication ------------------------------------------------------------------------------
test('the literal rule, by hand, for the first generations', () => {
  const r = replicate('literal'), s = SCENARIOS.literal;
  // generation g finishes at start + first + g x generation; new factories 1, 1, 2, 4, 8; running 1, 2, 4, 8, 16
  const expectNew = [1, 1, 2, 4, 8, 16], expectAll = [1, 2, 4, 8, 16, 32];
  for (let g = 0; g < 6; g++) {
    const G = r.generations[g];
    assert(G.generation === g, `generation index ${g}`);
    within(G.year, START + s.firstFactoryYears + g * s.generationYears, `generation ${g} year`, 1e-9);
    assert(G.newFactories === expectNew[g], `generation ${g}: new ${G.newFactories} vs ${expectNew[g]}`);
    assert(G.factories === expectAll[g], `generation ${g}: running ${G.factories} vs ${expectAll[g]}`);
    assert(G.factories === 2 ** g, 'factory count doubles each generation');
  }
  // robots in service before anything retires (10-year life): each factory makes 1 M a year
  // 2030: 1 x 2 = 2 M;  2032: 2 + 2 x 2 = 6 M;  2034: 6 + 4 x 2 = 14 M;  2036: 14 + 8 x 2 = 30 M
  const at = (y) => r.series.find((x) => x.year === y);
  const out = s.factoryOutputPerYear, T = s.generationYears;
  let fleet = 0;
  for (let g = 0; g < 5; g++) {
    const y = START + s.firstFactoryYears + g * T;
    within(at(y).fleet, fleet, `fleet at ${y}`, fleet === 0 ? 1 : 1e-6);
    assert(at(y).factories === 2 ** g, `factories at ${y}`);
    fleet += 2 ** g * out * T;
  }
  for (const [y, n] of Object.entries(H.replication.literal.factoriesByYear)) assert(at(+y).factories === n, `stored factories ${y}`);
  for (const [y, n] of Object.entries(H.replication.literal.fleetByYear)) within(n, at(+y).fleet, `stored fleet ${y}`);
  // 2038 and 2040 by hand, with the 2028-2030 output retired after 10 years
  within(at(2038).fleet, 1e6 * (2 + 4 + 8 + 16 + 32), 'fleet 2038 = 62 M', 1e-6);
  within(at(2040).fleet, 1e6 * (62 + 64 - 2), 'fleet 2040 = 124 M (2 M retired)', 1e-6);
  assert(r.doublingYears === T, 'doubling time = one generation');
  // labour never binds: a generation's factories need far fewer robot-years than the reinvested share supplies
  within(H.replication.factoryRobotYears, PARAMS.factoryHumanHours.central / C.hEq, 'robot-years per factory');
  assert(r.factoryRobotYears * 1 < s.reinvestShare * (out * T / 2) * T, 'generation 1 has the labour');
});

/** A separately written simulator of both scenarios (same rule, same step, different code). */
function simulate(id, over = {}) {
  const s = { ...pick('central'), ...SCENARIOS[id], ...over };
  const R = recompute(s);
  const n = STEPS_PER_YEAR, h = 1 / n;
  const want10 = R.fleet(s.targetBuildYears), steady = R.steady, perFactory = s.factoryHumanHours / R.hEq;
  const cap = s.mode === 'capped' ? s.rareEarthShare * v('worldRareEarthT') * 1000 / s.rareEarthKg : Infinity;
  const life = Math.round(s.serviceLifeYears * n);
  const made = [];
  let Fc = 0, fleet = 0, work = 0, finished = null, peakF = 0, peakR = 0, stop = false;
  let pending = 0, since = -1, paid = 0, g = 0;
  const ramp = s.mode === 'literal' ? Math.round((s.rampYears || 0) * n) : 0, born = [];
  const lead = Math.max(1, Math.round((s.supplyLeadYears || 0) * n)), due = {};
  const unit = perFactory * (1 + s.upstreamCapacityMultiple) / s.factoryOutputPerYear;
  const hit = {}; const yearly = {};
  for (let i = 0; i <= 80 * n; i++) {
    const frac = Math.min(1, work / R.total);
    const goal = finished !== null ? steady : want10 + steady * frac;
    if (i === Math.round(s.firstFactoryYears * n)) { Fc = 1; born.push([i, 1]); }
    if (s.mode === 'supply' && due[i]) Fc += due[i];
    let onFactories = 0;
    if (Fc > 0 && finished === null) {
      if (s.mode === 'literal') {
        if (since >= 0 && i - since >= Math.round(s.generationYears * n) && paid >= pending * perFactory * (1 - 1e-9)) { Fc += pending; born.push([i, pending]); g++; since = -1; }
        if (since < 0 && !stop) {
          if (fleet < want10) { since = i; paid = 0; pending = s.repeat ? s.k * Fc : (g === 0 ? s.firstBuilds : s.k * pending); } else stop = true;
        }
        if (since >= 0) { const x = Math.max(0, Math.min(s.reinvestShare * fleet * h, pending * perFactory - paid)); paid += x; onFactories = x / h; }
      } else if (s.mode === 'supply') {
        if (!stop) {
          let ahead = fleet, c = Fc;
          for (let q = 1; q <= lead && ahead < want10; q++) { c += due[i + q] || 0; ahead += c * s.factoryOutputPerYear * h; }
          if (ahead >= want10) stop = true;
          else { onFactories = s.reinvestShare * fleet; due[i + lead] = (due[i + lead] || 0) + onFactories * h / unit / s.factoryOutputPerYear; }
        }
      } else if (!stop) {
        const c = Fc * s.factoryOutputPerYear;
        if (Math.min(c, cap) * s.serviceLifeYears >= want10 + steady) stop = true;
        else if (c < cap) {
          const add = Math.max(0, Math.min(Fc * ((1 + s.capacityGrowthPerYear) ** h - 1), s.reinvestShare * fleet * h / perFactory, (cap - c) / s.factoryOutputPerYear));
          Fc += add; onFactories = add * perFactory / h;
        }
      }
    }
    if (i % n === 0) yearly[START + i / n] = { factories: Fc, fleet };
    for (const T of [10, 20, 30]) if (hit[T] === undefined && fleet >= R.fleet(T) * (1 - 1e-9)) hit[T] = START + i * h;
    if (finished === null) {
      work += Math.max(0, fleet - onFactories - steady * frac) * R.hEq * h;
      if (work >= R.total) finished = START + (i + 1) * h;
    }
    if (i >= life) fleet -= made[i - life] || 0;
    let eff = Fc;
    if (ramp > 0) { eff = 0; for (const [b0, c0] of born) eff += c0 * Math.min(1, (i - b0 + 0.5) / ramp); }
    const m = Math.max(0, Math.min(Math.min(eff * s.factoryOutputPerYear, cap) * h, goal - fleet));
    made.push(m); fleet += m; peakF = Math.max(peakF, Fc); peakR = Math.max(peakR, fleet);
  }
  return { hit, finished, peakF, peakR, yearly, cap };
}

test('replication timelines, both scenarios, against the separate simulator', () => {
  for (const id of ['literal', 'conservative', 'shanghai', 'shanghaiCompound', 'robotSupply']) {
    const s = simulate(id), r = replicate(id), h = H.replication[id];
    withinYear(h.fleet30Year, s.hit[30], `${id} fleet for 30-year build`);
    withinYear(h.fleet20Year, s.hit[20], `${id} fleet for 20-year build`);
    withinYear(h.fleet10Year, s.hit[10], `${id} fleet for 10-year build`);
    withinYear(h.completeYear, s.finished, `${id} completion`);
    within(h.peakFactories, s.peakF, `${id} peak factories`); within(h.peakFleet, s.peakR, `${id} peak fleet`);
    withinYear(r.completeYear, s.finished, `${id} fn completion`); withinYear(r.yearFleetFor[10], s.hit[10], `${id} fn fleet`);
    for (const row of r.series) if (row.year <= 2060) {
      within(row.fleet, s.yearly[row.year].fleet, `${id} fleet ${row.year}`, row.fleet === 0 ? 1 : 0.005);
      within(row.factories, s.yearly[row.year].factories, `${id} factories ${row.year}`, row.factories === 0 ? 1 : 0.005);
    }
    assert(r.yearFleetFor[30] <= r.yearFleetFor[20] && r.yearFleetFor[20] <= r.yearFleetFor[10], `${id} milestones ordered`);
    assert(r.completeYear > r.yearFleetFor[10], `${id} completes after the fleet is there`);
    const last = r.series[r.series.length - 1];
    within(last.fleet, r.steadyFleet, `${id} settles at the upkeep fleet`); assert(last.builtFraction === 1, `${id} built`);
  }
});

test('conservative scenario: growth and cap by hand', () => {
  const r = replicate('conservative'), s = SCENARIOS.conservative, h = H.replication.conservative;
  const cap = s.rareEarthShare * v('worldRareEarthT') * 1000 / PARAMS.rareEarthKg.central;
  within(h.productionCapPerYear, cap, 'rare-earth cap, robots a year'); within(r.productionCap, cap, 'fn cap', 1e-9);
  within(h.doublingYears, Math.log(2) / Math.log(1 + s.capacityGrowthPerYear), 'doubling time');
  // five years after the first factory, capacity = 1.35^5 while neither labour nor the cap binds
  const y = START + s.firstFactoryYears + 5;
  within(r.series.find((x) => x.year === y).factories, (1 + s.capacityGrowthPerYear) ** 5, 'capacity after 5 years', 0.01);
  // expansion stops when capacity x life covers the build fleet plus the upkeep fleet
  within(h.peakFactories, (C.fleet(10) + C.steady) / PARAMS.serviceLifeYears.central / s.factoryOutputPerYear, 'factories at the stop', 0.01);
  assert(h.peakFactories * s.factoryOutputPerYear <= cap, 'under the cap');
  for (const [yr, n] of Object.entries(h.fleetByYear)) within(n, r.series.find((x) => x.year === +yr).fleet, `stored fleet ${yr}`);
  assert(h.completeYear > H.replication.literal.completeYear, 'conservative finishes later than literal');
});

test('Giga Shanghai benchmark and the other factories', () => {
  const days = (a, b) => (Date.UTC(...b) - Date.UTC(...a)) / 86400000;
  const gb = [2019, 0, 7];
  assert(days(gb, [2019, 7, 19]) === v('shanghaiDaysToAcceptance'), 'days to acceptance certificate');
  assert(days(gb, [2019, 9, 1]) === v('shanghaiDaysToTrialProduction'), 'days to 1 October 2019');
  assert(days(gb, [2019, 11, 30]) === v('shanghaiDaysToFirstDeliveries'), 'days to first deliveries');
  assert(days(gb, [2020, 0, 7]) === v('shanghaiDaysToPublicDeliveries'), 'days to public deliveries');
  const b = H.shanghaiBenchmark;
  within(b.yearsToTrialProduction, v('shanghaiDaysToTrialProduction') / 365.25, 'years to trial production');
  within(b.yearsToFirstDeliveries, v('shanghaiDaysToFirstDeliveries') / 365.25, 'years to first deliveries');
  within(b.yearsToPublicDeliveries, v('shanghaiDaysToPublicDeliveries') / 365.25, 'years to public deliveries');
  within(b.megafactoryYears, v('megafactoryMonths') / 12, 'megafactory');
  // the scenario uses the verified interval (rounded to the model's step) and ramp
  within(SCENARIOS.shanghai.generationYears, b.yearsToPublicDeliveries, 'generation = groundbreaking to deliveries', 0.03);
  assert(SCENARIOS.shanghai.rampYears === b.rampYearsToFullRate && PARAMS.rampYears.central === b.rampYearsToFullRate, 'ramp');
  assert(v('shanghaiWeeklyEnd2020') * 52 > v('shanghaiPhase1TargetPerYear'), 'full phase-1 rate within a year of first deliveries');
  within(v('texasYearsToDeliveries'), v('gigaTexasMonthsToDeliveries') / 12, 'Texas');
  assert(b.yearsToFirstDeliveries < v('texasYearsToDeliveries') && v('texasYearsToDeliveries') < v('berlinYearsToOpening') && v('berlinYearsToOpening') < v('nevadaYearsToCells'), 'Shanghai is the fastest');
  assert(DEFAULT_SCENARIO === 'shanghai' && H.replication.default === 'shanghai', 'Shanghai pace is the default headline');
  assert(SCENARIOS.todaysSupply === SCENARIOS.conservative, 'old conservative case kept under both names');
  within(PARAMS.supplyLeadYears.central, v('mineConstructionYears') * PARAMS.leadCompression.central, 'supply lead = mine construction x compression');
  within(PARAMS.steelHoursPerTpy.central, v('steelMillCostUsd') / (v('steelMillShortTons') * 0.90718474) / v('usdPerHumanHour'), 'steel hours per t/yr', 0.01);
});

test('Shanghai pace, by hand, for the first generations (builds two more, once)', () => {
  const r = replicate('shanghai'), s = SCENARIOS.shanghai;
  assert(s.generationYears === 1 && s.rampYears === 1 && s.firstFactoryYears === 1 && s.k === 2 && !s.repeat, 'scenario as documented');
  // factories running 1, 2, 4, 8, ... at 2028, 2029, 2030, ...; new per generation 1, 1, 2, 4, ...
  const expectNew = [1, 1, 2, 4, 8, 16, 32];
  r.generations.slice(0, 7).forEach((G, g) => {
    within(G.year, START + 1 + g, `generation ${g} year`, 1e-9);
    assert(G.newFactories === expectNew[g] && G.factories === 2 ** g, `generation ${g}: ${G.newFactories} new, ${G.factories} running`);
  });
  // output in a year = factories older than a year at full rate + this year's new ones at half (straight-line ramp)
  // 2028-29: 0.5 M; 2029-30: 1 + 0.5 = 1.5; 2030-31: 2 + 1 = 3; 2031-32: 4 + 2 = 6; then 12, 24, 48
  const at = (y) => r.series.find((x) => x.year === y);
  let fleet = 0, old = 0, fresh = 1;
  for (let y = 2028; y <= 2035; y++) {
    within(at(y).fleet, fleet, `fleet at ${y}`, fleet === 0 ? 1 : 1e-6);
    assert(at(y).factories === old + fresh, `factories at ${y}`);
    fleet += (old + fresh / 2) * s.factoryOutputPerYear;
    old += fresh; fresh = y === 2028 ? 1 : 2 * fresh;
  }
  within(at(2035).fleet, 95e6, 'fleet 2035 = 0.5 + 1.5 + 3 + 6 + 12 + 24 + 48 = 95 M', 1e-6);
  for (const [y, n] of Object.entries(H.replication.shanghai.factoriesByYear)) assert(at(+y).factories === n, `stored factories ${y}`);
  for (const [y, n] of Object.entries(H.replication.shanghai.fleetByYear)) within(n, at(+y).fleet, `stored fleet ${y}`);
  assert(r.doublingYears === 1, 'doubling time one year');
  // labour: the first generation needs one factory's worth from half of a fleet that averages about 1/6 M
  assert(r.factoryRobotYears < s.reinvestShare * 0.5e6 / 3, 'generation 1 has the labour');
  withinYear(H.replication.shanghai.completeYearIfFiveYearFleet, replicate({ id: 'shanghai', targetBuildYears: 5 }).completeYear, 'five-year fleet variant');
  withinYear(H.replication.shanghai.completeYearIfFiveYearFleet, simulate('shanghai', { targetBuildYears: 5 }).finished, 'five-year fleet variant, separate simulator');
});

test('Shanghai pace, compounding variant, by hand (every factory builds two more each year)', () => {
  const r = replicate('shanghaiCompound'), s = SCENARIOS.shanghaiCompound;
  assert(s.repeat === true && s.k === 2, 'scenario as documented');
  // factories 1, 3, 9, 27, 81: tripling; new per generation 2, 6, 18, 54
  r.generations.slice(0, 6).forEach((G, g) => {
    within(G.year, START + 1 + g, `generation ${g} year`, 1e-9);
    assert(G.factories === 3 ** g, `generation ${g}: ${G.factories} running`);
    assert(g === 0 || G.newFactories === 2 * 3 ** (g - 1), `generation ${g}: ${G.newFactories} new`);
  });
  // 2028-29: 0.5; 2029-30: 1 + 2/2 = 2; 2030-31: 3 + 6/2 = 6; 2031-32: 9 + 18/2 = 18; 2032-33: 27 + 54/2 = 54
  const at = (y) => r.series.find((x) => x.year === y);
  const expect = { 2029: 0.5e6, 2030: 2.5e6, 2031: 8.5e6, 2032: 26.5e6, 2033: 80.5e6 };
  for (const [y, n] of Object.entries(expect)) within(at(+y).fleet, n, `fleet ${y}`, 1e-6);
  for (const [y, n] of Object.entries(H.replication.shanghaiCompound.factoriesByYear)) assert(at(+y).factories === n, `stored factories ${y}`);
  for (const [y, n] of Object.entries(H.replication.shanghaiCompound.fleetByYear)) within(n, at(+y).fleet, `stored fleet ${y}`);
  within(H.replication.shanghaiCompound.doublingYears, Math.log(2) / Math.log(3), 'doubling time = ln 2 / ln 3 years');
  within(r.doublingYears, Math.log(2) / Math.log(3), 'fn doubling', 1e-9);
  withinYear(H.replication.shanghaiCompound.completeYearIfFiveYearFleet, simulate('shanghaiCompound', { targetBuildYears: 5 }).finished, 'five-year fleet variant');
  const a = H.replication.shanghai, b = H.replication.shanghaiCompound, old = H.replication.literal;
  assert(b.fleet10Year < a.fleet10Year && a.fleet10Year < old.fleet10Year, 'compound < once < two-year generations');
  assert(b.completeYear < a.completeYear && a.completeYear < old.completeYear, 'same order for completion');
});

test('robot-built supply chain: labour, lead time and doubling', () => {
  const r = replicate('robotSupply'), s = { ...pick('central'), ...SCENARIOS.robotSupply }, h = H.replication.robotSupply;
  const unit = (s.factoryHumanHours / C.hEq) * (1 + s.upstreamCapacityMultiple) / s.factoryOutputPerYear;
  within(h.unitLabourRobotYears, unit, 'robot-years per robot-a-year of capacity'); within(r.unitLabour, unit, 'fn', 1e-9);
  // growth rate solves r^2 e^(r lead) = share / unit; check the stored doubling time satisfies it
  const rate = Math.log(2) / h.doublingYears;
  within(rate * rate * Math.exp(rate * s.supplyLeadYears), s.reinvestShare / unit, 'characteristic equation', 0.01);
  within(supplyDoublingYears(s.reinvestShare / unit, s.supplyLeadYears), h.doublingYears, 'fn doubling');
  // before the first new capacity lands (2028 + 2.25 years) the single human-built factory makes 1 M a year
  const at = (y) => r.series.find((x) => x.year === y);
  within(at(2029).fleet, 1e6, 'fleet 2029', 1e-6); within(at(2030).fleet, 2e6, 'fleet 2030', 1e-6);
  assert(at(2030).factories === 1 && at(2031).factories > 1, 'first robot-built capacity arrives after the lead time');
  for (const [y, n] of Object.entries(h.fleetByYear)) within(n, at(+y).fleet, `stored fleet ${y}`);
  assert(r.productionCap === Infinity && r.reserveCapYear === null, 'no rate cap, reserves never reached');
  assert(h.fleet10Year < H.replication.conservative.fleet10Year, "faster than today's supply growth");
});

test('physical limits: reserves and energy, recomputed from the materials module', () => {
  const a = pick('central'), ph = H.physical, bill = computeBill();
  const li = a.batteryKWh * INTENSITIES.battery.lithium.central;
  within(ph.reserveCeilingRobots, Math.min(v('rareEarthReservesT') * 1000 / a.rareEarthKg, PRODUCTION.copper.worldReservesMt * 1e9 / a.copperKg, PRODUCTION.lithium.worldReservesMt * 1e9 / li), 'ceiling');
  within(reserveCeilings().rareEarth, v('rareEarthReservesT') * 1000 / a.rareEarthKg, 'fn ceiling', 1e-9);
  assert(v('copperReservesWorldMt') === PRODUCTION.copper.worldReservesMt && v('copperReservesUsMt') === PRODUCTION.copper.usReservesMt && v('lithiumReservesWorldMt') === PRODUCTION.lithium.worldReservesMt, 'reserve facts match materials.js');
  const sim = simulate('shanghai');
  const doneYear = Math.ceil(sim.finished);                       // first yearly row with the build complete
  let made = 0; { const r = replicate('shanghai'); made = r.series.find((x) => x.year === doneYear).producedTotal; }
  within(ph.robotsBuilt, made, 'robots built by completion');
  const cityCu = bill.national.materialsKg.copper / 1e9 * (1 - bill.params.recycling.copper);
  const cityLi = bill.national.materialsKg.lithium / 1e9;
  within(ph.rareEarthMt, made * a.rareEarthKg / 1e9, 'rare earths'); within(ph.rareEarthShareOfWorldReserves, made * a.rareEarthKg / v('rareEarthReservesT') / 1000, 'rare earth share');
  within(ph.copperMt, made * a.copperKg / 1e9 + cityCu, 'copper');
  within(ph.copperShareOfWorldReserves, (made * a.copperKg / 1e9 + cityCu) / PRODUCTION.copper.worldReservesMt, 'copper share of world reserves');
  within(ph.copperShareOfUsReserves, (made * a.copperKg / 1e9 + cityCu) / PRODUCTION.copper.usReservesMt, 'copper share of US reserves');
  const packs = a.serviceLifeYears / (a.batteryCycleLife / (C.robotHours * a.workPowerKW / a.batteryKWh));
  within(ph.lithiumMt, made * li * packs / 1e9 + cityLi, 'lithium'); within(ph.lithiumShareOfWorldReserves, (made * li * packs / 1e9 + cityLi) / PRODUCTION.lithium.worldReservesMt, 'lithium share');
  const kWh = (C.robotHours * a.workPowerKW + (8760 - C.robotHours) * a.idlePowerKW) / a.chargeEfficiency;
  within(ph.peakFleetTWh, sim.peakR * kWh / 1e9, 'peak fleet TWh'); within(ph.cityTWh, bill.national.electricityKWhPerYr / 1e9, 'city TWh');
  within(ph.shareOfUsGeneration, (sim.peakR * kWh / 1e9 + bill.national.electricityKWhPerYr / 1e9) / v('usGenerationTWh'), 'share of US generation');
  const f = physicalLimits('shanghai');
  assert(f.worldBinding.length === 0, 'no world reserve binds'); assert(f.usBinding.length === 1 && f.usBinding[0] === 'copper', 'US copper reserves bind');
  assert(f.firstToBind.scope === 'US' && f.firstToBind.key === 'copper' && f.usCopperYear === ph.usCopperYear, 'first to bind');
  within(f.rows[0].peakVsWorldOutputToday, ph.rareEarthPeakVsWorldOutputToday, 'peak rare-earth demand vs output today');
  assert(ph.copperShareOfUsReserves > 1 && ph.copperShareOfWorldReserves < 1 && ph.rareEarthShareOfWorldReserves < 0.01, 'the finding');
});

test('materials capacity: needs from computeBill, labour, and what limits the build', () => {
  const a = pick('central'), bill = computeBill({ buildYears: [10, 20, 30] }), m = H.materials;
  const need = (k, T) => bill.national.materialsKg[k] / 1e9 / T * (1 - (bill.params.recycling[k] || 0));
  const hrs = { cement: a.cementHoursPerTpy, steel: a.steelHoursPerTpy, copper: a.copperHoursPerTpy };
  for (const k of ['cement', 'steel', 'copper']) within(m.newMtPerYr10[k], need(k, 10), `${k} new capacity, 10-year build`);
  const ry = (T) => ['cement', 'steel', 'copper'].reduce((sum, k) => sum + need(k, T) * 1e6 * hrs[k] / C.hEq, 0);
  for (const T of [10, 20, 30]) within(m.robotYears[T], ry(T), `robot-years, ${T}-year build`);
  const leads = { cement: v('cementLineBuildYears'), steel: v('steelMillBuildYears'), copper: v('mineConstructionYears') };
  for (const id of ['shanghai', 'shanghaiCompound', 'robotSupply']) {
    const sim = simulate(id), f = materialsCapacity(id), row = f.byYears[10];
    // year the crew (a tenth of the fleet) has worked the robot-years: trapezoid over the yearly fleet
    let cum = 0, funded = null;
    for (let y = START; y < START + 60 && funded === null; y++) {
      const add = a.materialsShare * (sim.yearly[y].fleet + sim.yearly[y + 1].fleet) / 2;
      if (cum + add >= ry(10)) funded = y + (ry(10) - cum) / add; cum += add;
    }
    const ready = funded + Math.max(...Object.values(leads)) * a.leadCompression;
    withinYear(row.readyYear, ready, `${id} capacity ready`); withinYear(m[id].readyYear10, ready, `${id} stored ready year`);
    withinYear(m[id].fleetYear10, sim.hit[10], `${id} fleet year`);
    assert(row.slowest === 'copper', 'copper is the slowest to build');
    assert(row.limitedBy === (ready > sim.hit[10] ? 'materials' : 'fleet') && row.limitedBy === m[id].limitedBy10, `${id} limited by ${row.limitedBy}`);
    within(row.materials.cement.expansionFactor, 1 + need('cement', 10) / PRODUCTION.cement.usMt, `${id} cement expansion factor`);
  }
  within(m.shanghaiCompound.lagYears10, materialsCapacity('shanghaiCompound').byYears[10].materialsLagYears, 'compound lag', 0.02);
  withinYear(m.shanghai.readyYear20, materialsCapacity('shanghai').byYears[20].readyYear, '20-year'); withinYear(m.shanghai.readyYear30, materialsCapacity('shanghai').byYears[30].readyYear, '30-year');
  const custom = materialsCapacity({ id: 'shanghai', copperHoursPerTpy: 500, materialsShare: 0.05 });
  assert(custom.byYears[10].readyYear > materialsCapacity('shanghai').byYears[10].readyYear, 'more hours, smaller crew: later');
});

test('sensitivity behaves', () => {
  const rows = sensitivity();
  const get = (sc, k) => rows.find((r) => r.scenario === sc && r.key === k);
  const g = get('literal', 'generationYears');
  assert(g.low.completeYear < g.central.completeYear && g.central.completeYear < g.high.completeYear, 'slower generations finish later');
  const o = get('literal', 'factoryOutputPerYear');
  assert(o.low.completeYear > o.high.completeYear, 'bigger factories finish sooner');
  const p = get('conservative', 'productivity');
  assert(p.low.completeYear > p.high.completeYear, 'better robots finish sooner');
  const hm = get('conservative', 'onsiteHoursPerM2');
  assert(hm.low.completeYear < hm.high.completeYear, 'more hours per m2 finish later');
  withinYear(g.central.completeYear, H.replication.literal.completeYear, 'central row = headline');
});

test('parameters: low <= central <= high, kinds and sources', () => {
  const ids = new Set(SOURCES.map((s) => s.id));
  const kinds = new Set(['fact', 'projection', 'assumption']);
  for (const [k, p] of Object.entries(PARAMS)) {
    assert(p.low <= p.central && p.central <= p.high, `${k}: low <= central <= high`);
    assert(kinds.has(p.kind), `${k} kind`); assert(p.better === 'low' || p.better === 'high', `${k} better`);
    assert(p.src === null || ids.has(p.src), `${k} src ${p.src}`);
    assert(p.kind === 'assumption' || p.src, `${k}: a ${p.kind} needs a source`);
    assert(typeof p.note === 'string' && p.note.length > 10 && p.unit, `${k} note and unit`);
  }
  for (const [k, f] of Object.entries(FACTS)) {
    assert(Number.isFinite(f.value), `${k} value`); assert(kinds.has(f.kind), `${k} kind`);
    assert(f.src === null || ids.has(f.src), `${k} src ${f.src}`);
    assert(f.kind === 'assumption' || f.src, `${k}: a ${f.kind} needs a source`);
    assert(typeof f.note === 'string' && f.unit, `${k} note and unit`);
  }
  for (const e of TESLA_TIMELINE) { assert(ids.has(e.src), `timeline src ${e.src}`); assert(kinds.has(e.kind) && /^\d{4}/.test(e.date) && e.text, 'timeline entry'); }
  for (let i = 1; i < TESLA_TIMELINE.length; i++) assert(TESLA_TIMELINE[i].date >= TESLA_TIMELINE[i - 1].date, 'timeline in order');
});

test('sources are well formed and all used', () => {
  const ids = new Set(), used = new Set();
  for (const f of Object.values(FACTS)) used.add(f.src);
  for (const p of Object.values(PARAMS)) used.add(p.src);
  for (const e of TESLA_TIMELINE) used.add(e.src);
  for (const s of SOURCES) {
    assert(!ids.has(s.id), `dup source ${s.id}`); ids.add(s.id);
    assert(/^https:\/\//.test(s.url) || /^docs\//.test(s.url), `url ${s.id}`);
    assert(s.accessed === '2026-12-04', `accessed ${s.id}`);
    assert(s.title && s.date, `title and date ${s.id}`);
    assert(used.has(s.id), `source ${s.id} is never cited`);
  }
});

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
