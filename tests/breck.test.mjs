// Node 22 offline test for src/data/breckenridge.js.  Run: node tests/breck.test.mjs
// Recomputes every derived figure in BRECK.underground from BRECK.underground.assumptions
// (plus BRECK.stats / BRECK.lifts) and asserts the stored values match within 1%.
import { BRECK } from '../src/data/breckenridge.js';

let passed = 0, failed = 0;
const results = [];
function test(name, fn) {
  try { fn(); passed++; results.push(`  ok   ${name}`); }
  catch (e) { failed++; results.push(`  FAIL ${name}\n       ${e && e.message ? e.message : e}`); }
}
function assert(c, msg) { if (!c) throw new Error('assertion failed: ' + msg); }
function within(stored, calc, msg, tol = 0.01) {
  if (!(Number.isFinite(stored) && Number.isFinite(calc))) throw new Error(`${msg}: not finite (${stored}, ${calc})`);
  const rel = Math.abs(stored - calc) / Math.max(Math.abs(calc), 1e-12);
  if (rel > tol) throw new Error(`${msg}: stored ${stored} vs recomputed ${calc} (${(rel * 100).toFixed(2)}% off)`);
}

const FT = 0.3048, ACRE = 4046.8564224, YEAR_S = 365.25 * 86400, HP = 745.7, GAL = 3.785411784e-3;

/** Independent re-derivation.  Every formula used by docs/research/breckenridge-underground.md. */
export function recompute(B) {
  const a = Object.fromEntries(Object.entries(B.underground.assumptions).map(([k, v]) => [k, v.value]));
  const s = B.stats;
  const out = {};
  // --- real mountain ---
  const verticalM = (s.summitElevFt - s.baseElevFt) * FT;
  const skiableM2 = s.skiableAcres * ACRE;
  out.verticalM = verticalM;
  out.skiableKm2 = skiableM2 / 1e6;
  // --- depth ---
  const summitFloorM = a.rockCoverM + a.clearHeightM;            // floor of the top station below the street
  out.summitFloorM = summitFloorM;
  out.toBaseFloorM = summitFloorM + verticalM;
  out.totalM = out.toBaseFloorM + a.sumpM;
  // --- hall (option A, room and pillar) ---
  const openM2 = skiableM2 * a.openAreaFactor;                   // excavated plan area
  const meanCrownDepthM = a.rockCoverM + verticalM / 2;
  const maxCrownDepthM = a.rockCoverM + verticalM;
  const sigmaV = (z) => a.rockDensityKgM3 * a.gMS2 * z / 1e6;    // MPa
  const share = Math.max(a.minPillarShare, sigmaV(meanCrownDepthM) / a.pillarAllowMPa);
  out.pillarShare = share;
  out.pillarShareAtBase = Math.max(a.minPillarShare, sigmaV(maxCrownDepthM) / a.pillarAllowMPa);
  const r = Math.sqrt(share);
  const pillarW = a.clearSpanM * r / (1 - r);
  out.pillarWidthM = pillarW;
  out.pillarSpacingM = pillarW + a.clearSpanM;
  const grossM2 = openM2 / (1 - share);
  out.openKm2 = openM2 / 1e6;
  out.planKm2 = grossM2 / 1e6;
  const nPillars = grossM2 / out.pillarSpacingM ** 2;
  out.pillarCount = nPillars;
  // --- volume ---
  const inclineM = Math.hypot(B.envelope.ewKm * 1000, out.toBaseFloorM);
  const accessM3 = a.funicularTunnels * inclineM * a.funicularTunnelM2
    + a.shafts * out.totalM * Math.PI * a.shaftRadiusM ** 2;
  out.accessM3 = accessM3;
  out.hallM3 = openM2 * a.clearHeightM;
  out.volumeM3 = out.hallM3 + accessM3;
  out.rockTonnes = out.volumeM3 * a.rockDensityKgM3 / 1000;
  out.excavLow = out.rockTonnes / a.excavationFastTPerYr;
  out.excavHigh = out.rockTonnes / a.excavationSlowTPerYr;
  // option B: one gallery per run
  out.galleryM3 = s.pisteKm * 1000 * a.galleryWidthM * a.galleryHeightM;
  out.galleryKm2 = s.pisteKm * 1000 * a.galleryWidthM / 1e6;
  // --- geothermal ---
  out.rockTempAtBaseC = a.surfaceGroundTempC + a.gradientCPerKm * out.toBaseFloorM / 1000;
  const meanFloorDepthM = summitFloorM + verticalM / 2;
  out.rockTempMeanC = a.surfaceGroundTempC + a.gradientCPerKm * meanFloorDepthM / 1000;
  const alpha = a.rockConductivityWmK / (a.rockDensityKgM3 * a.rockHeatCapJkgK);
  const dT = out.rockTempMeanC - a.hallTempC;
  const wallM2 = 2 * openM2 + nPillars * 4 * pillarW * a.clearHeightM;
  out.rockSurfaceKm2 = wallM2 / 1e6;
  const flux = (yr) => a.rockConductivityWmK * dT / Math.sqrt(Math.PI * alpha * yr * YEAR_S) * wallM2 / 1e6;
  out.heatFluxMW = flux(a.fluxYear);
  out.heatFluxYear1MW = flux(1);
  out.heatFluxYear30MW = flux(30);
  out.steadyGeothermalMW = a.crustHeatFlowWm2 * grossM2 / 1e6;
  // --- lighting ---
  out.lightingMW = a.lux * openM2 / (a.ledLmPerW * a.lightUtilisation) / 1e6;
  // --- people, lifts, air ---
  out.peopleMW = a.cccSkiers * a.metabolicW / 1e6;
  const liftHp = B.lifts.reduce((t, l) => t + (l.hp || 0), 0);
  out.liftInstalledMW = liftHp * HP / 1e6;
  out.liftMW = out.liftInstalledMW * a.liftLoadFactor;
  out.ventM3s = a.cccSkiers * a.ventLPerSPerson / 1000;
  out.ventMW = out.ventM3s * a.airDensityKgM3 * a.ventEnthalpyKJkg / 1000;
  out.fanMW = out.ventM3s * a.fanPressurePa / a.fanEfficiency / 1e6;
  out.transportPph = a.cccSkiers / a.arrivalHours;
  out.transportMW = out.transportPph * a.personKg * a.gMS2 * out.toBaseFloorM / 3600 / a.hoistEfficiency / 1e6;
  // --- snow ---
  out.snowInitialT = skiableM2 * a.snowDepthM * a.snowDensityKgM3 / 1000;
  out.snowWaterM3 = out.snowInitialT;                              // 1 t of snow = 1 m3 of water
  out.snowTopUpT = skiableM2 * a.snowTopUpKgM2Night * 365 / 1000;
  out.snowMW = out.snowTopUpT * 1000 * a.snowEnergyKJkg * 1000 / YEAR_S / 1e6;
  // --- power ---
  out.heatLoadMW = out.heatFluxMW + out.snowMW
    + a.dutyFraction * (out.lightingMW + out.peopleMW + out.liftMW + out.ventMW);
  out.refrigerationMW = out.heatLoadMW / a.cop;
  out.totalPowerMW = out.lightingMW + out.refrigerationMW + out.liftMW + out.transportMW + out.fanMW;
  out.annualGWh = (a.dutyFraction * (out.lightingMW + out.liftMW + out.transportMW + out.fanMW) + out.refrigerationMW) * 8760 / 1000;
  // --- capacity ---
  out.skiersAtOnce = a.cccSkiers;
  out.perYear = s.skierVisits.value / a.realSeasonDays * 365;
  out.perYearAtCCC = a.cccSkiers * 365;
  out.kWhPerVisit = out.annualGWh * 1e6 / out.perYear;
  out.megacityCount = a.usSkierVisits / out.perYear;
  out.megacityCountAtCCC = a.usSkierVisits / out.perYearAtCCC;
  out.liftCapacityPph = B.lifts.reduce((t, l) => t + (l.capacityPph || 0), 0);
  out.breckSnowmakingM3 = a.breckSnowmakingGalPerYr * GAL;
  return out;
}

const c = recompute(BRECK);
const u = BRECK.underground;

test('real-resort stats are internally consistent', () => {
  const s = BRECK.stats;
  within(s.verticalFt, s.summitElevFt - s.baseElevFt, 'verticalFt');
  within(s.verticalM, c.verticalM, 'verticalM');
  within(s.baseElevM, s.baseElevFt * FT, 'baseElevM');
  within(s.summitElevM, s.summitElevFt * FT, 'summitElevM');
  within(s.topLiftElevM, s.topLiftElevFt * FT, 'topLiftElevM');
  within(s.skiableKm2, c.skiableKm2, 'skiableKm2');
  within(BRECK.envelope.skiableKm2, c.skiableKm2, 'envelope.skiableKm2');
  within(BRECK.envelope.bboxKm2, BRECK.envelope.nsKm * BRECK.envelope.ewKm, 'bboxKm2');
  within(s.longestRun.lengthM, s.longestRun.lengthMi * 1609.344, 'longest run m');
  within(s.liftCapacityPph.liftblogSum, c.liftCapacityPph, 'lift capacity sum');
  within(s.snowmakingWaterM3PerYr, c.breckSnowmakingM3, 'snowmaking water');
  assert(s.lifts === BRECK.lifts.length, `lifts ${BRECK.lifts.length} vs official ${s.lifts}`);
});

test('assumptions each carry value, unit, why', () => {
  for (const [k, v] of Object.entries(u.assumptions)) {
    assert(Number.isFinite(v.value), `${k}.value`);
    assert(typeof v.unit === 'string', `${k}.unit`);
    assert(typeof v.why === 'string' && v.why.length > 8, `${k}.why`);
  }
});

test('depth', () => {
  within(u.depth.summitFloorM, c.summitFloorM, 'summitFloorM');
  within(u.depth.toBaseFloorM, c.toBaseFloorM, 'toBaseFloorM');
  within(u.depth.totalM, c.totalM, 'totalM');
  within(u.depth.toBaseFloorFt, c.toBaseFloorM / FT, 'toBaseFloorFt');
  within(u.depth.totalFt, c.totalM / FT, 'totalFt');
});

test('hall geometry', () => {
  within(u.hall.planKm2, c.planKm2, 'planKm2');
  within(u.hall.openKm2, c.openKm2, 'openKm2');
  within(u.hall.clearHeightM, u.assumptions.clearHeightM.value, 'clearHeightM');
  within(u.hall.pillarSpacingM, c.pillarSpacingM, 'pillarSpacingM');
  within(u.hall.pillarWidthM, c.pillarWidthM, 'pillarWidthM');
  within(u.hall.pillarShare, c.pillarShare, 'pillarShare');
  within(u.hall.pillarShareAtBase, c.pillarShareAtBase, 'pillarShareAtBase');
  within(u.hall.pillarCount, c.pillarCount, 'pillarCount');
  assert(u.hall.planKm2 <= BRECK.envelope.bboxKm2, 'gross hall fits inside the real bounding box');
  within(u.galleryOption.volumeM3, c.galleryM3, 'gallery volume');
  within(u.galleryOption.planKm2, c.galleryKm2, 'gallery area');
});

test('volume, mass, time', () => {
  within(u.volumeM3, c.volumeM3, 'volumeM3');
  within(u.accessVolumeM3, c.accessM3, 'accessVolumeM3');
  within(u.rockTonnes, c.rockTonnes, 'rockTonnes');
  within(u.excavationYears.low, c.excavLow, 'excavation low');
  within(u.excavationYears.high, c.excavHigh, 'excavation high');
});

test('geothermal, lighting, refrigeration, power', () => {
  within(u.geothermal.gradientCPerKm, u.assumptions.gradientCPerKm.value, 'gradient');
  within(u.geothermal.rockTempAtBaseC, c.rockTempAtBaseC, 'rockTempAtBaseC');
  within(u.geothermal.rockTempMeanC, c.rockTempMeanC, 'rockTempMeanC');
  within(u.geothermal.heatFluxMW, c.heatFluxMW, 'heatFluxMW');
  within(u.geothermal.heatFluxRangeMW.low, c.heatFluxYear30MW, 'flux yr30');
  within(u.geothermal.heatFluxRangeMW.high, c.heatFluxYear1MW, 'flux yr1');
  within(u.geothermal.steadyStateMW, c.steadyGeothermalMW, 'steady geothermal');
  within(u.geothermal.rockSurfaceKm2, c.rockSurfaceKm2, 'rock surface');
  within(u.lightingMW, c.lightingMW, 'lightingMW');
  within(u.loads.peopleMW, c.peopleMW, 'peopleMW');
  within(u.loads.liftMW, c.liftMW, 'liftMW');
  within(u.loads.ventilationMW, c.ventMW, 'ventMW');
  within(u.loads.fanMW, c.fanMW, 'fanMW');
  within(u.loads.transportMW, c.transportMW, 'transportMW');
  within(u.loads.snowmakingMW, c.snowMW, 'snowMW');
  within(u.loads.heatLoadMW, c.heatLoadMW, 'heatLoadMW');
  within(u.refrigerationMW, c.refrigerationMW, 'refrigerationMW');
  within(u.totalPowerMW, c.totalPowerMW, 'totalPowerMW');
  within(u.annualGWh, c.annualGWh, 'annualGWh');
});

test('snow, capacity, megacity count', () => {
  within(u.snow.initialTonnes, c.snowInitialT, 'snow initial');
  within(u.snow.waterM3, c.snowWaterM3, 'snow water');
  within(u.snow.annualTopUpTonnes, c.snowTopUpT, 'snow top-up');
  within(u.capacity.skiersAtOnce, c.skiersAtOnce, 'skiersAtOnce');
  within(u.capacity.perYear, c.perYear, 'perYear');
  within(u.capacity.perYearAtCCC, c.perYearAtCCC, 'perYearAtCCC');
  within(u.capacity.ventilationM3s, c.ventM3s, 'ventilation');
  within(u.capacity.transportPph, c.transportPph, 'transport pph');
  within(u.capacity.kWhPerVisit, c.kWhPerVisit, 'kWh per visit');
  within(u.perMegacityCount.exact, c.megacityCount, 'megacity count');
  assert(u.perMegacityCount.value === Math.round(c.megacityCount), 'megacity count rounded');
  within(u.perMegacityCount.atFullCCC, c.megacityCountAtCCC, 'megacity count at CCC');
});

test('comparisons: ratio = ours / value', () => {
  assert(u.comparisons.length >= 8, 'at least 8 comparisons');
  const ids = new Set(BRECK.sources.map((x) => x.id));
  for (const k of u.comparisons) {
    within(k.ratio, k.ours / k.value, `ratio for ${k.label}`);
    assert(ids.has(k.src), `source id ${k.src} for ${k.label}`);
  }
  const ours = {
    'm depth': c.toBaseFloorM, 'm3': c.volumeM3, 't rock': c.rockTonnes,
    't snow': c.snowInitialT, 'm3 water': c.snowWaterM3, 'm span': u.assumptions.clearSpanM.value,
    'm lobby': c.summitFloorM, 'km2': c.openKm2,
  };
  for (const k of u.comparisons) {
    assert(k.oursKey in ours, `oursKey ${k.oursKey} for ${k.label}`);
    within(k.ours, ours[k.oursKey], `ours for ${k.label}`);
  }
});

test('runs list: no duplicates, valid values, counts', () => {
  const OK_D = new Set(['green', 'blue', 'black', 'double-black', 'terrain-park']);
  const OK_P = new Set(BRECK.peaks.map((p) => p.id));
  const seen = new Set();
  for (const r of BRECK.runs) {
    assert(typeof r.name === 'string' && r.name.trim() === r.name && r.name.length > 0, `name ${r.name}`);
    const key = r.name.toLowerCase();
    assert(!seen.has(key), `duplicate run ${r.name}`);
    seen.add(key);
    assert(OK_D.has(r.difficulty), `difficulty of ${r.name}: ${r.difficulty}`);
    assert(OK_P.has(r.peak), `peak of ${r.name}: ${r.peak}`);
    assert(r.lengthM === null || (Number.isFinite(r.lengthM) && r.lengthM > 0), `lengthM of ${r.name}`);
    assert(r.verticalM === null || (Number.isFinite(r.verticalM) && r.verticalM > 0), `verticalM of ${r.name}`);
  }
  const by = {};
  for (const r of BRECK.runs) by[r.difficulty] = (by[r.difficulty] || 0) + 1;
  const named = BRECK.runs.filter((r) => r.difficulty !== 'terrain-park').length;
  const rc = BRECK.stats.runCount;
  assert(rc.achievedRuns === named, `achievedRuns ${rc.achievedRuns} vs ${named}`);
  assert(rc.achievedTerrainParks === (by['terrain-park'] || 0), 'terrain park count');
  assert(rc.official === BRECK.stats.trails, 'official count');
  for (const d of Object.keys(rc.byDifficulty)) assert(rc.byDifficulty[d] === (by[d] || 0), `byDifficulty.${d}`);
  results.push(`       runs: ${named} named runs + ${by['terrain-park'] || 0} terrain parks vs official ${rc.official}; ` +
    Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', '));
});

test('lifts list: no duplicates, sane values', () => {
  const seen = new Set();
  for (const l of BRECK.lifts) {
    assert(!seen.has(l.name), `duplicate lift ${l.name}`); seen.add(l.name);
    for (const f of ['lengthM', 'verticalM', 'capacityPph']) assert(l[f] === null || (Number.isFinite(l[f]) && l[f] > 0), `${l.name}.${f}`);
    if (l.lengthM && l.verticalM) assert(l.verticalM < l.lengthM, `${l.name} vertical < length`);
  }
});

test('sources are well formed', () => {
  const ids = new Set();
  for (const s of BRECK.sources) {
    assert(!ids.has(s.id), `dup source ${s.id}`); ids.add(s.id);
    assert(/^https:\/\//.test(s.url), `url ${s.id}`);
    assert(s.accessed === '2026-12-04', `accessed ${s.id}`);
  }
});

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed`);
if (process.argv.includes('--print')) console.log(JSON.stringify(c, null, 1));
if (failed) process.exit(1);
