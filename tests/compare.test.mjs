// Offline Node tests for the "about the size of" comparisons, the reference-area table and the
// config object.  Run: node tests/compare.test.mjs
import { compareArea, COMPARE_BANDS, capitalize } from '../src/compare.js';
import { REFERENCE_AREAS, US_STATES_SQMI, US_CITIES_SQMI, COUNTRIES_SQMI, US_TOTAL_SQMI, areaOf, REGION_SOURCES } from '../src/data/regions.js';
import { CONFIG, parkMix, attractionDensity } from '../src/config.js';
import { estimateDemand, DEFAULT_PARAMS, normalizeClassShares } from '../src/growth.js';
import { PATTERNS, getPattern, patternId, DEFAULT_PATTERN } from '../src/patterns.js';
import { US, TOWER, SCENARIOS } from '../src/presets.js';
import { MADRID } from '../src/data/madrid.js';

let failures = 0;
const check = (cond, msg) => { console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failures++; };

console.log('reference areas');
check(US_STATES_SQMI.length === 51, `50 states and DC (${US_STATES_SQMI.length} rows)`);
check(new Set(US_STATES_SQMI.map((s) => s[0])).size === 51, 'no state listed twice');
const sum = US_STATES_SQMI.reduce((a, s) => a + s[1], 0);
check(Math.abs(sum - US_TOTAL_SQMI) <= 30, `state totals add up to the Census national total (${sum} vs ${US_TOTAL_SQMI} sq mi, rounding only)`);
check(areaOf('Alaska').sqmi === 665384 && areaOf('Rhode Island').sqmi === 1545 && areaOf('Wyoming').sqmi === 97813 && areaOf('New Jersey').sqmi === 8723, 'spot values match the Census table (Alaska, Rhode Island, Wyoming, New Jersey)');
check(REFERENCE_AREAS.every((r, i) => i === 0 || r.sqmi >= REFERENCE_AREAS[i - 1].sqmi), 'the ladder is sorted by area');
check(REFERENCE_AREAS.every((r) => r.sqmi > 0 && r.phrase && REGION_SOURCES.some((s) => s.id === r.src)), 'every reference has an area, a phrase and a cited source');
check(US_CITIES_SQMI.length >= 8 && COUNTRIES_SQMI.length >= 5, `smaller and larger rungs: ${US_CITIES_SQMI.length} cities, ${COUNTRIES_SQMI.length} countries`);
let maxGap = 0;
for (let i = 1; i < REFERENCE_AREAS.length; i++) maxGap = Math.max(maxGap, REFERENCE_AREAS[i].sqmi / REFERENCE_AREAS[i - 1].sqmi);
check(maxGap < 2.6, `no gap in the ladder wider than x2.6 (widest x${maxGap.toFixed(2)})`);

console.log('phrasing thresholds (against one reference of 1,000 sq mi)');
const one = [{ name: 'Testland', phrase: 'Testland', sqmi: 1000, kind: 'state', src: 'census-state-area' }];
const say = (r) => compareArea(1000 * r, one).text;
const cases = [
  [0.1, 'about 10% the size of Testland'], [0.25, 'about a quarter the size of Testland'], [0.29, 'about 29% the size of Testland'],
  [0.33, 'about a third the size of Testland'], [0.4, 'about 40% the size of Testland'], [0.5, 'about half the size of Testland'],
  [0.58, 'about 58% the size of Testland'], [0.667, 'about two-thirds the size of Testland'], [0.8, 'a little smaller than Testland'],
  [0.899, 'a little smaller than Testland'], [0.9, 'about the size of Testland'], [1, 'about the size of Testland'], [1.119, 'about the size of Testland'],
  [1.12, 'a little larger than Testland'], [1.3, 'a little larger than Testland'], [1.5, 'about one and a half times the size of Testland'],
  [1.7, 'about 1.7 times the size of Testland'], [2, 'about twice the size of Testland'], [2.2, 'about twice the size of Testland'],
  [2.5, 'about 2.5 times the size of Testland'], [3, 'about three times the size of Testland'], [4.2, 'about 4.2 times the size of Testland'], [12.3, 'about 12 times the size of Testland'],
];
for (const [r, want] of cases) check(say(r) === want, `ratio ${r}: "${say(r)}"`);
check(COMPARE_BANDS.every((b, i) => i === 0 || b.max > COMPARE_BANDS[i - 1].max), 'bands are in increasing order');
// honesty: a named fraction or multiple is never more than about 12% off the true ratio
let worst = 0;
for (let r = 0.23; r < 3.3; r *= 1.004) {
  const t = say(r);
  const named = /quarter/.test(t) ? 0.25 : /a third/.test(t) ? 1 / 3 : /half the/.test(t) ? 0.5 : /two-thirds/.test(t) ? 2 / 3 : /one and a half/.test(t) ? 1.5 : /twice/.test(t) ? 2 : /three times/.test(t) ? 3 : /about the size/.test(t) ? 1 : null;
  if (named) worst = Math.max(worst, Math.abs(r / named - 1));
}
check(worst <= 0.13, `a named fraction or multiple is at most ${(100 * worst).toFixed(0)}% from the true ratio`);

console.log('nearest reference');
const near = (sqmi) => compareArea(sqmi);
check(near(8804).ref.name === 'New Jersey' && near(8804).text === 'about the size of New Jersey', `8,804 sq mi: "${near(8804).text}"`);
check(near(5600).ref.name === 'Connecticut' && /about the size of Connecticut/.test(near(5600).text), `5,600 sq mi: "${near(5600).text}"`);
check(near(97000).ref.name === 'Wyoming' || near(97000).ref.name === 'Michigan', `97,000 sq mi: "${near(97000).text}"`);
check(near(300).ref.kind === 'city' && /New York City/.test(near(300).text), `300 sq mi: "${near(300).text}"`);
check(near(1.07e6).ref.kind === 'country', `1.07 million sq mi: "${near(1.07e6).text}"`);
check(near(5).ref.name === 'Miami' && /% the size of the city of Miami/.test(near(5).text), `5 sq mi: "${near(5).text}"`);
check(compareArea(0) === null && compareArea(-3) === null, 'no comparison for an empty area');
check(capitalize('about the size of Ohio') === 'About the size of Ohio', 'capitalize for headlines');
// a split: the parts get their own comparisons, different from the whole
const whole = 8804, parts = [0.4, 0.35, 0.25].map((f) => compareArea(whole * f).text);
check(new Set(parts).size === 3 && parts.every((t) => t !== compareArea(whole).text), `a 40/35/25 split of ${whole} sq mi: ${parts.join(' | ')}`);

console.log('config');
check(CONFIG.tower.plateM2 === TOWER.plateM2 && CONFIG.tower.landM2 === TOWER.landM2 && DEFAULT_PARAMS.platefM2 === TOWER.plateM2 && DEFAULT_PARAMS.landPerTowerM2 === TOWER.landM2, 'tower plate and land come from the data module, in config and in the engine defaults');
check(CONFIG.parks.share === MADRID.targets.parkShareOfCity_withForestPark && DEFAULT_PARAMS.parkFraction === CONFIG.parks.share && CONFIG.parks.streetTreesPerKm2 === MADRID.targets.streetTreesPerKm2, 'park share and street-tree density come from the park data');
check(CONFIG.people.circulationAllowance === 1.21, 'circulation allowance defaults to 1.21 (est.)');
for (const m of CONFIG.parks.mixes) {
  const t = Object.values(m.shares).reduce((a, b) => a + b, 0);
  check(Math.abs(t - 1) < 1e-9 && m.linear >= 0 && m.linear <= 0.5 && parkMix(m.id) === m, `park mix "${m.label}": class shares sum to 1, linear ${(100 * m.linear).toFixed(0)}%`);
}
check(parkMix('nope').id === 'reference' && attractionDensity('none') === 0 && attractionDensity('double') === 2 && attractionDensity('x') === 1, 'unknown mix or density falls back to the reference');
const ncs = normalizeClassShares({ pocket: 2, neighborhood: 2, district: 0, urban: 0, metropolitan: 0 });
check(ncs.pocket === 0.5 && ncs.metropolitan === 0 && Math.abs(Object.values(normalizeClassShares(null)).reduce((a, b) => a + b, 0) - 1) < 1e-9, 'class shares are normalised; null gives the reference mix');

console.log('household scenario, by hand');
{
  const HH = SCENARIOS.find((x) => x.per === 'household');
  const allow = CONFIG.people.circulationAllowance, floors = 30;
  const sqft = US.households * HH.sqft * allow;                       // 137.1 M x 6,500 x 1.21
  const towers = sqft / (floors * TOWER.plateSqft);
  const d = estimateDemand({ population: US.population, floorM2Total: sqft * 0.09290304, avgFloors: floors, parkFraction: 0.14 });
  const land = (towers * 9290.3 / 1e6 + d.attractionKm2) / (1 - 0.14);
  console.log(`   ${(sqft / 1e9).toFixed(1)} billion sq ft -> ${(towers / 1e6).toFixed(3)} M towers -> (${(towers * 9290.3 / 1e6).toFixed(0)} + ${d.attractionKm2.toFixed(0)}) / 0.86 = ${land.toFixed(0)} km2`);
  check(Math.abs(sqft - 1078.29e9) < 0.01e9, `floor area ${(sqft / 1e9).toFixed(2)} billion sq ft = 137.1 M x 6,500 x 1.21`);
  check(Math.abs(towers - 1437720) < 5, `towers ${Math.round(towers).toLocaleString('en-US')} = floor area / (30 x 25,000)`);
  // (the engine works in m2 with the plate rounded to 2,322.6 m2, hence 1 part in 10,000)
  check(Math.abs(d.towers - towers) / towers < 1e-4 && Math.abs(d.totalLandKm2 - land) / land < 1e-4, `estimateDemand agrees: ${d.towers.toFixed(0)} towers, ${d.totalLandKm2.toFixed(0)} km2`);
  // the default scenario, as confirmed by the lead: 2.05 M towers, 22,800 km2
  const d0 = estimateDemand({ population: US.population, sqftPerPerson: 4500, avgFloors: 30, parkFraction: 0.14 });
  check(Math.abs(d0.towers - 2.0508e6) < 500 && Math.abs(d0.totalLandKm2 - 22802) < 5, `default scenario: ${(d0.towers / 1e6).toFixed(3)} M towers, ${d0.totalLandKm2.toFixed(0)} km2`);
}

console.log('settlement patterns');
check(DEFAULT_PATTERN === 'garden-city' && Object.keys(PATTERNS).length === 1 && getPattern('homestead').id === 'garden-city' && patternId('x') === 'garden-city', 'one pattern today; unknown ids fall back to the garden city');
{
  const p = getPattern('garden-city');
  check(['estimate', 'params', 'summarize'].every((k) => typeof p[k] === 'function') && p.engine && 'createView' in p, 'the pattern interface: estimate, engine, params, summarize, createView');
  const e = p.estimate({ population: 1e6, sqftPerPerson: 4500, avgFloors: 30, parkFraction: 0.14 });
  check(e.totalLandKm2 > 0 && e.radiusKm > 0, `estimate() returns land and a fetch radius (${e.totalLandKm2.toFixed(0)} km2)`);
  // roadmap arithmetic: 5 acres per household against Wyoming
  const acres = US.households * 5, km2 = acres * 0.00404686, sqmi = km2 / 2.589988;
  console.log(`   homestead sketch: ${(acres / 1e6).toFixed(1)} M acres = ${Math.round(km2).toLocaleString('en-US')} km2 = ${Math.round(sqmi).toLocaleString('en-US')} sq mi = ${(sqmi / areaOf('Wyoming').sqmi).toFixed(1)} x Wyoming, ${(100 * sqmi / US_TOTAL_SQMI).toFixed(0)}% of the US; "${compareArea(sqmi).text}"`);
  check(Math.abs(sqmi / areaOf('Wyoming').sqmi - 10.95) < 0.05, '137.1 M households x 5 acres is about 11 Wyomings');
}

console.log(failures ? `\n${failures} FAILED` : '\nall compare/config tests passed');
process.exit(failures ? 1 : 0);
