// "The Build" page model: page state, its URL-hash form, and derive(state), which turns the state
// into every number the page shows by calling the two research modules.  No arithmetic on the
// research figures lives here beyond unit conversion, dividing by the chosen build duration and
// the geometry of the drawn piles (volume = mass / density).  Pure: importable from Node tests.
import * as M from '../data/materials.js';
import * as R from '../data/robots.js';
import { US, TOWER } from '../presets.js';
import { CONFIG } from '../config.js';

export { M, R };

// ---------------------------------------------------------------- scales
export const SCALES = [
  { id: 'family', label: 'One family', short: 'Family', noun: 'one household' },
  { id: 'building', label: 'One building', short: 'Building', noun: `one ${M.INTENSITIES.floors.central}-floor tower` },
  { id: 'million', label: 'A million households', short: 'Million', noun: 'a million households' },
  { id: 'everyone', label: 'Everyone', short: 'Everyone', noun: 'every US household' },
];
const CENTRAL = M.computeBill();
export function householdsAt(scale) {
  return scale === 'family' ? 1 : scale === 'building' ? CENTRAL.householdsPerBuilding : scale === 'million' ? 1e6 : US.households;
}

// ---------------------------------------------------------------- page-level constants (each with its source)
// Densities used to turn a mass into a drawn volume.  Module values are read from the module.
export const DENSITIES = {
  concrete: { kgM3: M.INTENSITIES.concreteDensity.central, src: 'materials.js INTENSITIES.concreteDensity (normal-weight concrete)' },
  timber: { kgM3: M.INTENSITIES.timberDensity.central, src: 'materials.js INTENSITIES.timberDensity (softwood CLT and glulam)' },
  looseAggregate: { kgM3: M.INTENSITIES.streetBaseDensity.central, src: 'materials.js INTENSITIES.streetBaseDensity (compacted crushed stone)' },
  steel: { kgM3: 7850, src: 'standard handbook value for carbon steel (EN 1991-1-1 Annex A gives 77 to 78.5 kN/m3)' },
  copper: { kgM3: 8960, src: 'standard value for pure copper at 20 C (Copper Development Association)' },
  aluminum: { kgM3: 2700, src: 'standard value for aluminium at 20 C' },
  glass: { kgM3: 2500, src: 'soda-lime float glass; the same 10 kg per m2 at 4 mm that materials.js uses for world flat glass' },
};
export const HEAP_ANGLE_DEG = 40;      // angle of repose drawn for the loose-stone heap (assumed; crushed stone 30 to 45 degrees)

// Reference objects for the drawing (metres, m3).  Opened 2026-12-04 unless marked assumed.
export const REFERENCES = {
  person: { label: 'A person', heightM: 1.75, src: 'assumed adult height' },
  house: { label: 'A house', wM: 10, dM: 9, hM: 5.6, roofM: 2.4, src: 'assumed: about 180 m2 (1,940 sq ft) on two floors' },
  tower: {
    label: `One ${M.INTENSITIES.floors.central}-floor tower`, floors: M.INTENSITIES.floors.central, sideM: Math.sqrt(TOWER.plateM2), hM: M.INTENSITIES.floors.central * CONFIG.tower.floorHeightM,
    src: 'src/presets.js floor plate, src/config.js storey height',
  },
  burj: { label: 'Burj Khalifa', hM: 828, wM: 60, src: 'Burj Khalifa official fact sheet: 828 m', url: 'https://www.burjkhalifa.ae/en/assets/FACT-SHEET.pdf' },
  pyramid: {
    label: 'Great Pyramid', baseM: 230.3, hM: 146.6, volumeM3: 2.6e6,
    src: 'Wikipedia, Great Pyramid of Giza: base 230.3 m, original height 146.6 m, about 2.6 million m3', url: 'https://en.wikipedia.org/wiki/Great_Pyramid_of_Giza',
  },
  hoover: {
    label: 'Hoover Dam', volumeM3: 3.25e6 * 0.764554858, yd3: 3.25e6,
    src: 'US Bureau of Reclamation, Hoover Dam FAQ: "Three and one-quarter million cubic yards" in the dam', url: 'https://www.usbr.gov/lc/hooverdam/faqs/damfaqs.html',
  },
};

// Substitutions the page offers.  The research write-up (docs/research/materials.md, "What
// substitution changes") gives the rules; the figures are read from the module where it has them.
export const SUBSTITUTIONS = {
  alWire: {
    share: 0.7, massRatio: 0.5,
    wireKgM2: (level) => M.INTENSITIES.fitout.copper.low,     // building wire only: the module's low copper figure
    note: 'Aluminum replaces 70% of building wire (the wire is the module\'s wire-only copper figure); a tonne of copper wire needs about half a tonne of aluminum for the same current.',
    src: 'cda-home',
  },
  lowClinker: {
    from: 0.71, to: 0.57, src: 'iea-cement',
    note: 'Clinker-to-cement ratio from 0.71 (2022) to 0.57 (IEA net zero pathway, 2050): the cement the kilns must make, at today\'s recipe, falls by the same proportion. The rest is ground limestone, calcined clay and slag.',
  },
  timberMax: 0.5,
  scrapLevels: [
    { id: 0, label: 'No scrap', factor: 0 },
    { id: 1, label: 'Today\'s rates', factor: 1 },
    { id: 2, label: 'Double them', factor: 2 },
  ],
};

// Hours-per-m2 references the visitor can pick from (values read from robots.js FACTS).
export const HOUR_REFS = [
  { id: 'us1971', fact: 'usMultifamilyOnsiteHoursPerM2', label: 'US apartments, 1971', sub: 'low and mid-rise, on site' },
  { id: 'us1969', fact: 'usSingleFamilyOnsiteHoursPerM2', label: 'US houses, 1969', sub: 'single-family, on site' },
  { id: 'minisky', fact: 'miniSkyTotalHoursPerM2', label: 'Mini Sky City', sub: 'factory-built 57 storeys, factory + site' },
  { id: 'sgpublic', fact: 'sgPublicHousingHoursPerM2', label: 'Singapore public housing', sub: 'high-rise, 2021' },
  { id: 'sgcondo', fact: 'sgNonLandedHoursPerM2', label: 'Singapore condo towers', sub: '2021; the model\'s default' },
  { id: 'sglanded', fact: 'sgLandedHoursPerM2', label: 'Singapore houses', sub: 'landed, 2021' },
  { id: 'burjbuilt', fact: 'burjHoursPerM2BuiltUp', label: 'Burj Khalifa, all built-up area', sub: '22 million hours' },
  { id: 'burj', fact: 'burjHoursPerM2', label: 'Burj Khalifa, tower floors', sub: '22 million hours' },
].map((r) => ({ ...r, value: R.FACTS[r.fact].value, src: R.FACTS[r.fact].src, note: R.FACTS[r.fact].note }));

// Sliders of the replication section: key in robots.js PARAMS, how to step between low and high.
export const SLIDERS = [
  { key: 'generationYears', st: 'g', label: 'Time to build a factory', unit: 'years', step: 0.25 },
  { key: 'factoryOutputPerYear', st: 'f', label: 'Robots per factory per year', unit: 'robots/yr', log: true },
  { key: 'productivity', st: 'p', label: 'Robot productivity', unit: '× a person', step: 0.05 },
  { key: 'serviceLifeYears', st: 'l', label: 'Robot service life', unit: 'years', step: 1 },
  { key: 'onsiteHoursPerM2', st: 'h', label: 'Site hours per m²', unit: 'h/m²', step: 1 },
].map((s) => ({ ...s, min: R.PARAMS[s.key].low, max: R.PARAMS[s.key].high, central: R.PARAMS[s.key].central, note: R.PARAMS[s.key].note, kind: R.PARAMS[s.key].kind }));

export const YEARS = { min: 10, max: 50, step: 1, default: 20 };
export const LIMIT_YEARS = [10, 20, 30];   // the build durations robots.js materialsCapacity reports

// ---------------------------------------------------------------- scenarios (data-driven)
export function scenarioList() {
  const ids = Object.keys(R.SCENARIOS).filter((k) => !R.SCENARIOS[k].id || R.SCENARIOS[k].id === k);   // skip aliases
  const flagged = R.DEFAULT_SCENARIO && R.SCENARIOS[R.DEFAULT_SCENARIO] ? R.DEFAULT_SCENARIO
    : ids.find((id) => R.SCENARIOS[id].default || R.SCENARIOS[id].isDefault || R.SCENARIOS[id].headline) || ids[0];
  return ids.map((id) => ({ id, label: R.SCENARIOS[id].label || id, short: R.SCENARIOS[id].short || R.SCENARIOS[id].shortLabel || null, note: R.SCENARIOS[id].note || R.SCENARIOS[id].blurb || '', mode: R.SCENARIOS[id].mode, isDefault: id === flagged, def: R.SCENARIOS[id] }));
}

// ---------------------------------------------------------------- state and hash
export const DEFAULT_STATE = {
  scale: 'family', years: YEARS.default,
  timber: 0, alWire: false, lowClinker: false, scrap: 1, mix: M.DEFAULT_PARAMS.energyMix,
  robotsBuild: false,                   // section 2: "labour is not a limit" framing
  h: null, g: null, f: null, p: null, l: null,   // null = the model's own value
  sc: null,                             // replication scenario in focus; null = the module's default
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function normalise(s) {
  const o = { ...DEFAULT_STATE, ...s };
  if (!SCALES.some((x) => x.id === o.scale)) o.scale = DEFAULT_STATE.scale;
  o.years = clamp(Math.round(Number(o.years) || YEARS.default), YEARS.min, YEARS.max);
  o.timber = clamp(Math.round((Number(o.timber) || 0) * 100) / 100, 0, SUBSTITUTIONS.timberMax);
  o.alWire = !!o.alWire; o.lowClinker = !!o.lowClinker; o.robotsBuild = !!o.robotsBuild;
  o.scrap = [0, 1, 2].includes(Number(o.scrap)) ? Number(o.scrap) : 1;
  if (!M.ENERGY_MIXES[o.mix]) o.mix = DEFAULT_STATE.mix;
  if (o.sc !== null && !scenarioList().some((x) => x.id === o.sc)) o.sc = null;
  for (const sl of SLIDERS) {
    const v = o[sl.st];
    o[sl.st] = v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : clamp(Number(v), sl.min, sl.max);
  }
  return o;
}
const HASH_KEYS = { scale: 's', years: 'y', timber: 't', alWire: 'al', lowClinker: 'lc', scrap: 'rc', mix: 'mix', robotsBuild: 'rb', h: 'h', g: 'g', f: 'f', p: 'p', l: 'l', sc: 'sc' };
export function encodeHash(state) {
  const s = normalise(state), parts = [];
  for (const [k, short] of Object.entries(HASH_KEYS)) {
    const v = s[k];
    if (v === DEFAULT_STATE[k] && k !== 'scale' && k !== 'years') continue;
    parts.push(`${short}=${typeof v === 'boolean' ? (v ? 1 : 0) : encodeURIComponent(v)}`);
  }
  return '#' + parts.join('&');
}
export function decodeHash(hash) {
  const o = {};
  const rev = Object.fromEntries(Object.entries(HASH_KEYS).map(([k, v]) => [v, k]));
  for (const part of String(hash || '').replace(/^#/, '').split('&')) {
    const [a, b] = part.split('=');
    const k = rev[a];
    if (!k || b === undefined) continue;
    const v = decodeURIComponent(b);
    o[k] = typeof DEFAULT_STATE[k] === 'boolean' ? v === '1' : (k === 'scale' || k === 'mix' || k === 'sc') ? v : Number(v);
  }
  return normalise(o);
}

// ---------------------------------------------------------------- parameters handed to the modules
/** Params for computeBill at one level.  households: the scale's household count. */
export function billParams(state, level = 'central', households = US.households) {
  const s = normalise(state);
  const t = s.timber, d = M.DEFAULT_PARAMS;
  const overrides = {};
  if (s.alWire) {
    const A = SUBSTITUTIONS.alWire, wire = Math.min(A.wireKgM2(level), M.INTENSITIES.fitout.copper[level]);
    overrides['fitout.copper'] = M.INTENSITIES.fitout.copper[level] - A.share * wire;
    overrides['fitout.aluminum'] = M.INTENSITIES.fitout.aluminum[level] + A.share * wire * A.massRatio;
  }
  if (s.lowClinker) overrides.cementInConcrete = M.INTENSITIES.cementInConcrete[level] * SUBSTITUTIONS.lowClinker.to / SUBSTITUTIONS.lowClinker.from;
  const k = SUBSTITUTIONS.scrapLevels[s.scrap].factor;
  const recycling = Object.fromEntries(Object.entries(d.recycling).map(([m, r]) => [m, Math.min(1, r * k)]));
  return {
    level, households, population: households * US.population / US.households,
    mix: { highrise: d.mix.highrise * (1 - t), midrise: d.mix.midrise * (1 - t), timber: t },
    energyMix: s.mix, recycling, overrides,
    buildYears: [...new Set([s.years, ...d.buildYears])],
  };
}
/** Overrides of robots.js PARAMS chosen by the visitor (only the ones that were moved). */
export function robotOverrides(state) {
  const s = normalise(state), o = {};
  for (const sl of SLIDERS) if (s[sl.st] !== null) o[sl.key] = s[sl.st];
  return o;
}

// ---------------------------------------------------------------- piles (to-scale geometry)
// Each pile is a simple solid whose volume is mass / density.  Shapes: 'box' (w x d x h),
// 'cone' (radius r, height h = r tan(angle)), 'reel' (a coil lying flat: outer radius r, bore r/2, height r).
export const PILES = [
  { id: 'concrete', label: 'Concrete', density: 'concrete', shape: 'box', aspect: [1, 1, 1], look: 'one solid block' },
  { id: 'timber', label: 'Timber', density: 'timber', shape: 'box', aspect: [1.6, 1, 0.8], look: 'a stack of boards' },
  { id: 'looseAggregate', label: 'Loose stone', density: 'looseAggregate', shape: 'cone', look: 'a heap of street base' },
  { id: 'steel', label: 'Steel', density: 'steel', shape: 'box', aspect: [3, 1, 0.8], look: 'solid bars, stacked tight' },
  { id: 'glass', label: 'Glass', density: 'glass', shape: 'box', aspect: [0.35, 1.5, 1.2], look: 'sheets on edge' },
  { id: 'aluminum', label: 'Aluminum', density: 'aluminum', shape: 'box', aspect: [1.5, 1, 0.6], look: 'ingots' },
  { id: 'copper', label: 'Copper', density: 'copper', shape: 'reel', look: 'a solid coil' },
];
export function pileGeometry(pile, kg) {
  const rho = DENSITIES[pile.density].kgM3, V = kg / rho;
  if (pile.shape === 'box') {
    const [a, b, c] = pile.aspect, u = Math.cbrt(V / (a * b * c));
    return { V, rho, w: a * u, d: b * u, h: c * u, size: Math.max(a, b, c) * u };
  }
  if (pile.shape === 'cone') {
    const tan = Math.tan(HEAP_ANGLE_DEG * Math.PI / 180), r = Math.cbrt(3 * V / (Math.PI * tan));
    return { V, rho, r, h: r * tan, w: 2 * r, d: 2 * r, size: 2 * r };
  }
  // reel lying flat: V = pi (r^2 - (r/2)^2) h, with h = r
  const r = Math.cbrt(V / (Math.PI * 0.75));
  return { V, rho, r, bore: r / 2, w: 2 * r, d: 2 * r, h: r, size: 2 * r };
}
export function geometryVolume(pile, g) {
  if (pile.shape === 'box') return g.w * g.d * g.h;
  if (pile.shape === 'cone') return Math.PI * g.r * g.r * g.h / 3;
  return Math.PI * (g.r * g.r - g.bore * g.bore) * g.h;
}
/** One year of today's US output of the pile's material, in kg (null where the module has none). */
export function usYearKg(id, bill) {
  const P = M.PRODUCTION;
  if (id === 'concrete') return P.cement.usMt * M.UNITS.kgPerMt / (bill.perHousehold.materialsKg.cement / bill.perHousehold.materialsKg.concrete);
  if (id === 'looseAggregate') return P.aggregate.usMt * M.UNITS.kgPerMt;
  return P[id] && P[id].usMt ? P[id].usMt * M.UNITS.kgPerMt : null;
}

// ---------------------------------------------------------------- derive
const tri = (range, f) => ({ low: f(range.low), central: f(range.central), high: f(range.high) });

export function derive(state) {
  const s = normalise(state);
  const N = householdsAt(s.scale);
  const range = {}, whole = {};
  for (const level of ['low', 'central', 'high']) {
    range[level] = M.computeBill(billParams(s, level, N));
    whole[level] = N === US.households ? range[level] : M.computeBill(billParams(s, level, US.households));
  }
  const base = M.computeBill({ households: N, population: N * US.population / US.households, buildYears: [...new Set([s.years, ...M.DEFAULT_PARAMS.buildYears])] }); // no substitutions, for "what the toggles did"
  const c = range.central;

  // 1. piles
  const piles = PILES.map((p) => {
    const kg = tri(range, (b) => b.national.materialsKg[p.id]);
    const yearKg = usYearKg(p.id, c);
    return { ...p, kg, geo: pileGeometry(p, kg.central), yearKg, yearGeo: yearKg ? pileGeometry(p, yearKg) : null,
      inside: p.id === 'concrete' ? { cement: c.national.materialsKg.cement, aggregate: c.national.materialsKg.aggregate - c.national.materialsKg.looseAggregate } : null };
  });

  // 2. production
  const rows = productionRows(range, base, s.years);
  const wholeBase = N === US.households ? base : M.computeBill({ buildYears: [...new Set([s.years, ...M.DEFAULT_PARAMS.buildYears])] });
  const wholeRows = N === US.households ? rows : productionRows(whole, wholeBase, s.years);
  const W = whole.central.national.materialsKg, G = M.UNITS.kgPerGt;
  const yardsticks = {
    cementGt: W.cement / G, concreteGt: W.concrete / G, steelGt: W.steel / G,
    chinaCement3yrGt: M.YARDSTICKS.chinaCement3yrGt.value, usCement20thCenturyGt: M.YARDSTICKS.usCement20thCenturyGt.value,
    usBuildingStockConcreteGt: M.YARDSTICKS.usBuildingStockConcreteGt.value, usBuildingStockSteelGt: M.YARDSTICKS.usBuildingStockSteelGt.value,
  };

  // 3. power
  const f = N;
  const power = {
    kWhPerYr: tri(range, (b) => b.national.electricityKWhPerYr),
    byUse: ['heatingCooling', 'lightingFans', 'household', 'transport', 'cityServices'].map((k) => ({ id: k, kWhPerYr: c.electricity[k] * f })),
    usTWh: M.PRODUCTION.electricity.usTWh,
    shareOfUS: tri(range, (b) => b.energyExpansion.electricity.shareOfUSGeneration),
    mixes: Object.fromEntries(Object.keys(M.ENERGY_MIXES).map((id) => {
      const b = id === s.mix ? c : M.computeBill({ ...billParams(s, 'central', N), energyMix: id });
      return [id, { label: M.ENERGY_MIXES[id].label, shares: M.ENERGY_MIXES[id].shares, storageHours: M.ENERGY_MIXES[id].storageHours,
        GW: b.energySystem.nationalGW, storageGWh: b.energySystem.nationalStorageGWh, copperKg: b.components.energy.copper * N }];
    })),
    embodiedYears: tri(range, (b) => b.energyExpansion.embodied.yearsOfUSPrimaryEnergy),
    embodiedQuads: tri(range, (b) => b.energyExpansion.embodied.quads),
    embodiedSharePerYear: c.energyExpansion.embodied.byYears[s.years].shareOfUSPrimaryEnergy,
    embodiedKgCO2: tri(range, (b) => b.national.embodiedKgCO2),
    usQuads: M.PRODUCTION.primaryEnergy.usQuads,
  };

  // 4 and 5. work and robots
  const ro = robotOverrides(s);
  const rp = (which) => ({ ...R.paramValues(which), ...ro, households: N });
  const labour = { low: R.labourForBuild(rp('best')), central: R.labourForBuild(rp('central')), high: R.labourForBuild(rp('worst')) };
  const fleetN = { low: R.fleetNeeded(rp('best')), central: R.fleetNeeded(rp('central')), high: R.fleetNeeded(rp('worst')) };
  const fleet = tri(fleetN, (x) => x.forBuild(s.years));
  const lifecycle = R.fleetLifecycle({ ...rp('central'), fleet: fleet.central });
  const robotP = rp('central');
  const work = {
    totalHours: tri(labour, (x) => x.totalHours), onsiteHours: labour.central.onsiteHours, upstreamHours: labour.central.upstreamHours,
    yearsOfAllUsWork: tri(labour, (x) => x.yearsOfAllUsWork), yearsOfUsConstructionOnsite: labour.central.yearsOfUsConstructionOnsite,
    hoursPerHousehold: labour.central.hoursPerHousehold, personYears: labour.central.personYears,
    workersForDuration: labour.central.personYears / s.years,
    usConstructionEmployment: R.FACTS.usConstructionEmployment.value, usPersonsAtWork: R.FACTS.usPersonsAtWork.value,
    hoursPerM2: robotP.onsiteHoursPerM2, upkeepHoursPerYear: labour.central.upkeepHoursPerYear, upkeepShareOfUsWork: labour.central.upkeepShareOfUsWork,
    floorM2: labour.central.floorM2,
  };
  const curve = [];
  for (let y = YEARS.min; y <= YEARS.max; y++) curve.push({ years: y, fleet: fleetN.central.forBuild(y), low: fleetN.low.forBuild(y), high: fleetN.high.forBuild(y) });
  const robots = {
    fleet, perHousehold: fleet.central / N, steadyState: tri(fleetN, (x) => x.steadyState), steadyPerHousehold: fleetN.central.steadyState / N,
    curve, humanWorkerEquivalents: fleetN.central.humanWorkerEquivalents, robotHoursPerYear: fleetN.central.robotHoursPerYear,
    lifecycle, params: robotP,
    batterySwaps: robotP.serviceLifeYears / lifecycle.batteryLifeYears,
    repairHoursPerRobotYear: fleetN.central.robotHoursPerYear * robotP.repairShare,
    perYearVsWorld: { rareEarth: lifecycle.perYearT.rareEarth / R.FACTS.worldRareEarthT.value },
  };

  // 6. replication (always the whole country)
  const scenarios = scenarioList().map((sc) => {
    let run = null, error = null;
    try { run = R.replicate({ id: sc.id, targetBuildYears: s.years, ...ro }); } catch (e) { error = String(e.message || e); }
    return { ...sc, run, error };
  }).filter((x) => x.run);
  const focus = scenarios.find((x) => x.id === s.sc) || scenarios.find((x) => x.isDefault) || scenarios[0];
  // what limits the build: the fleet or the materials plants (robots.js materialsCapacity, physicalLimits)
  const T = LIMIT_YEARS.reduce((a, b) => (Math.abs(b - s.years) < Math.abs(a - s.years) ? b : a));
  const wholeBill = billParams(s, 'central', US.households);
  const billArg = { mix: wholeBill.mix, overrides: wholeBill.overrides, recycling: wholeBill.recycling, energyMix: wholeBill.energyMix };
  let capacity = null, physical = null;
  if (focus && typeof R.materialsCapacity === 'function') {
    capacity = safe(() => R.materialsCapacity({ id: focus.id, targetBuildYears: s.years, ...ro, bill: billArg }));
    if (capacity && !capacity.byYears[T]) capacity = null;
  }
  if (focus && typeof R.physicalLimits === 'function') physical = safe(() => R.physicalLimits({ id: focus.id, targetBuildYears: s.years, ...ro, bill: billArg }));

  return { state: s, households: N, range, whole, piles, production: { rows, wholeRows, yardsticks, levers: leverEffects(s) }, power, work, robots, replication: { scenarios, focus, capacity, physical, limitYears: T } };
}
function safe(f) { try { return f(); } catch { return null; } }

const BINDING = ['cement', 'copper', 'steel', 'gypsum'];
function productionRows(range, base, years) {
  const c = range.central;
  return Object.keys(c.expansion).filter((k) => c.expansion[k].totalMt > 0).map((k) => {
    const e = c.expansion[k], y = e.byYears[years], P = M.PRODUCTION[k];
    return {
      id: k, label: e.label, binding: BINDING.includes(k), src: P.src, note: P.note,
      kg: tri(range, (b) => b.national.materialsKg[k]),
      baseKg: base.national.materialsKg[k],
      yearsUS: e.yearsOfUSOutput === null ? null : tri(range, (b) => b.expansion[k].yearsOfUSOutput),
      yearsWorld: e.yearsOfWorldOutput === null ? null : tri(range, (b) => b.expansion[k].yearsOfWorldOutput),
      factor: y.usExpansionFactor === null ? null : tri(range, (b) => b.expansion[k].byYears[years].usExpansionFactor),
      factorNet: y.usExpansionFactorNetOfScrap === null ? null : tri(range, (b) => b.expansion[k].byYears[years].usExpansionFactorNetOfScrap),
      baseFactor: base.expansion[k].byYears[years].usExpansionFactor,
      recycledShare: e.recycledShare, shareOfWorldOutput: y.shareOfWorldOutput, shareOfWorldReserves: e.shareOfWorldReserves,
      usMt: P.usMt, worldMt: P.worldMt, annualMt: y.annualMt,
    };
  });
}

/** What each lever does on its own to the whole build (central bill), against the same bill with no levers. */
export function leverEffects(state) {
  const s = normalise(state), years = [...new Set([s.years, ...M.DEFAULT_PARAMS.buildYears])];
  const off = { ...DEFAULT_STATE, scale: 'everyone', years: s.years, mix: s.mix };
  const run = (patch) => M.computeBill({ ...billParams({ ...off, ...patch }, 'central', US.households), buildYears: years });
  const b0 = run({});
  const pick = (b, k) => ({ kg: b.national.materialsKg[k], factor: b.expansion[k] ? b.expansion[k].byYears[s.years].usExpansionFactor : null, factorNet: b.expansion[k] ? b.expansion[k].byYears[s.years].usExpansionFactorNetOfScrap : null, yearsUS: b.expansion[k] ? b.expansion[k].yearsOfUSOutput : null, yearsWorld: b.expansion[k] ? b.expansion[k].yearsOfWorldOutput : null });
  const tShare = s.timber || SUBSTITUTIONS.timberMax;
  const bt = run({ timber: tShare }), ba = run({ alWire: true }), bc = run({ lowClinker: true }), bs = run({ scrap: s.scrap === 0 ? 1 : s.scrap });
  return {
    timber: { share: tShare, cement: [pick(b0, 'cement'), pick(bt, 'cement')], timber: [pick(b0, 'timber'), pick(bt, 'timber')], co2: [b0.national.embodiedKgCO2, bt.national.embodiedKgCO2] },
    alWire: { copper: [pick(b0, 'copper'), pick(ba, 'copper')], aluminum: [pick(b0, 'aluminum'), pick(ba, 'aluminum')] },
    lowClinker: { cement: [pick(b0, 'cement'), pick(bc, 'cement')] },
    scrap: { steel: pick(bs, 'steel'), copper: pick(bs, 'copper'), aluminum: pick(bs, 'aluminum'), shares: bs.params.recycling },
  };
}

/** The headline values the page prints, by id (used by the page and compared by the test). */
export function headlines(d) {
  const def = d.replication.focus;
  const row = (id) => d.production.rows.find((r) => r.id === id);
  return {
    concreteKg: d.piles.find((p) => p.id === 'concrete').kg.central,
    steelKg: d.piles.find((p) => p.id === 'steel').kg.central,
    copperKg: d.piles.find((p) => p.id === 'copper').kg.central,
    cementFactor: row('cement').factor.central,
    cementYearsUS: row('cement').yearsUS.central,
    copperFactor: row('copper').factor.central,
    electricityKWh: d.power.kWhPerYr.central,
    electricityShare: d.power.shareOfUS.central,
    embodiedYears: d.power.embodiedYears.central,
    totalHours: d.work.totalHours.central,
    yearsOfAllUsWork: d.work.yearsOfAllUsWork.central,
    fleet: d.robots.fleet.central,
    robotsPerHousehold: d.robots.perHousehold,
    fleetTWh: d.robots.lifecycle.fleetTWh,
    completeYear: def ? def.run.completeYear : null,
    peakFactories: def ? def.run.peakFactories : null,
  };
}
