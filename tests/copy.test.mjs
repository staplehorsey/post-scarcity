// Offline Node test for src/copy.js and src/data/today.js.  Run: node tests/copy.test.mjs
// Recomputes every figure the pitch states from src/config.js, src/presets.js and the data
// modules with arithmetic written here, then checks lengths, placeholders, rounding and words.
import * as C from '../src/copy.js';
import { CONFIG } from '../src/config.js';
import { US, SCENARIOS, PRESETS, TOWER } from '../src/presets.js';
import { ATTRACTIONS } from '../src/data/attractions.js';
import { BRECK } from '../src/data/breckenridge.js';
import { HEADLINES } from '../src/data/robots.js';
import { MADRID } from '../src/data/madrid.js';
import { TODAY, TODAY_SOURCES } from '../src/data/today.js';
import { US_TOTAL_SQMI, areaOf } from '../src/data/regions.js';
import { estimateDemand } from '../src/growth.js';
import { compareArea } from '../src/compare.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e && e.message ? e.message : e}`); }
}
function assert(c, msg) { if (!c) throw new Error(msg); }
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
const has = (text, part, msg) => assert(String(text).includes(part), `${msg || 'text'} should contain "${part}": ${text}`);
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

// ---------------------------------------------------------------- the facts, built as the page would
const HH = SCENARIOS.find((s) => s.id === CONFIG.people.defaultScenario);
const SQFT = 0.3048 * 0.3048, SQMI = 1.609344 * 1.609344;
function defaultCity() {
  const m2 = US.households * HH.sqft * CONFIG.people.circulationAllowance * SQFT;
  const d = estimateDemand({ population: US.population, floorM2Total: m2, sqftPerPerson: m2 / SQFT / US.population, avgFloors: CONFIG.tower.avgFloors,
    platefM2: TOWER.plateM2, landPerTowerM2: TOWER.landM2, parkFraction: CONFIG.parks.share, attractions: true, attractionDensity: 1 });
  return { landKm2: d.totalLandKm2, towers: d.towers, regionText: compareArea(d.totalLandKm2 / SQMI).text };
}
const mods = { name: 'Megacity', US, SCENARIOS, CONFIG, ATTRACTIONS, BRECK, ROBOTS: HEADLINES, TODAY, usTotalSqmi: US_TOTAL_SQMI,
  alaskaSqmi: areaOf('Alaska').sqmi, hawaiiSqmi: areaOf('Hawaii').sqmi, city: defaultCity(), split: PRESETS.find((p) => p.pins.length === 3) };
const F = C.buildFacts(mods);
const D = C.derive(F);
const P = C.pitch(F);
const CARDS = C.whatEveryoneGets(null, F);
const POSTS = C.sharePosts(F);

// ---------------------------------------------------------------- sample city stats for the dynamic texts
const home = { per: 'household', privateSqft: HH.privateSqft, sharedSqft: HH.sharedSqft, peoplePerHousehold: US.population / US.households };
const CITIES = [
  { people: US.population, places: ['Big Sur'], landKm2: F.city.landKm2, regionText: F.city.regionText, home, usPopulation: US.population, lower48Sqmi: F.lower48Sqmi, parkShare: 0.14, greenAccess200mWalk: 0.71, wonders: 175, wonderKinds: 14, cities: 1 },
  { people: US.population, places: ['San Francisco', 'San Jose'], landKm2: 16400, regionText: 'a little larger than Connecticut', home, usPopulation: US.population, lower48Sqmi: F.lower48Sqmi, parkShare: 0.2, wonders: 180, wonderKinds: 14, cities: 1 },
  { people: US.population, places: ['Big Sur', 'Boulder', 'La Paz'], landKm2: 16900, regionText: 'about one and a half times the size of the city of Jacksonville', home, usPopulation: US.population, lower48Sqmi: F.lower48Sqmi, parkShare: 0.4, greenAccess200mWalk: 0.93, wonders: 170, wonderKinds: 14, cities: 3 },
  { people: US.population, places: ['A', 'B', 'C', 'D', 'E', 'F'], landKm2: 17500, regionText: 'about two-thirds the size of Massachusetts', home, usPopulation: US.population, cities: 6, wonders: 160, wonderKinds: 14 },
  { people: 1, places: ['Home'], landKm2: 0.01, regionText: 'about 1% the size of the city of Miami', home: { per: 'person', sqft: 1500 }, wonders: 0, wonderKinds: 0 },
  { people: 8.3e9, places: ['Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch', 'The Great Lakes Megalopolis of the North', 'Queenstown under the Remarkables'], landKm2: 393000,
    regionText: 'about one and a half times the size of New York City (all five boroughs)', home: { per: 'person', sqft: 4500 }, usPopulation: US.population, lower48Sqmi: F.lower48Sqmi, parkShare: 0.05, greenAccess200mWalk: 0.5, wonders: 4250, wonderKinds: 14, cities: 3 },
  { people: 5.2e6, places: [], landKm2: 250, regionText: '', home, wonders: 1, wonderKinds: 1 },
  { people: 12345, places: ['Kona'], landKm2: 0.6, regionText: 'about 2% the size of the city of Miami', home, parkShare: 0.14, wonders: 1, wonderKinds: 1 },
];

// every label called with sample values; a missing value throws instead of printing "undefined"
const SAMPLE = {
  name: 'Megacity', privateSqft: HH.privateSqft, sharedSqft: HH.sharedSqft, privatePerPerson: D.privatePerPerson, population: US.population, households: US.households,
  peoplePerHousehold: D.peoplePerHousehold, allowance: CONFIG.people.circulationAllowance, defaultAllowance: CONFIG.people.circulationAllowance, builtPerHousehold: D.builtPerHousehold,
  regionText: F.city.regionText, vsAvgHome: D.vsAvgHome, place: 'Big Sur', n: 3, max: 6, where: '36.27° N, 121.81° W', people: 760, sqft: 4500, floors: 30, percent: 14, default: 14,
  seed: 7, towers: F.city.towers, landKm2: F.city.landKm2, maxFloors: CONFIG.tower.maxFloors, defaultSqft: CONFIG.tower.landSqft, k: 2, attempt: 2, got: 3, total: 20, everyone: true,
  pins: 2, cities: 3, merged: true, homesPerTower: D.homesPerTower, peoplePerTower: 240, lower48Sqmi: F.lower48Sqmi, mean: 30, share: 0.14, parkKm2: D.parkKm2, walkM: 200, walk: 0.71,
  target: CONFIG.parks.accessTarget, straight: 0.86, trees: 9.3e6, perKm2: CONFIG.parks.streetTreesPerKm2, places: 175, km2: 557.7, km: 420, ratio: 0.55, otherFloors: 15, spacingM: 360,
  kinds: 14, toMatch: 21, visitors: 1.6e6, count: 229, kind: 'Terraced tower', pin: 'Big Sur', m: 99, floorSqft: TOWER.plateSqft, floorM2: TOWER.plateM2, groundSqft: TOWER.landSqft,
  sqftPerPerson: 3155, cellM: 250, limit: 280, year: TODAY.home.year, avgSqftPerHome: TODAY.home.avgSqftPerHome, avgSqftPerPerson: TODAY.home.avgSqftPerPerson,
  newHouseYear: TODAY.newHouse.year, newHouseMedianSqft: TODAY.newHouse.medianSqft, choreHoursPerHomePerDay: 4.4, upkeepFleet: 69.8e6, perHomeUpkeep: 0.509, build: '2026.12.04-4', seconds: 3.2,
  // look inside one building
  district: 'Riverside', id: '31.7.4', homes: 80, residents: 200, level: 12, top: 30, who: 'Family of 4', cardHomes: 95, cardPeople: 238, mapSqft: 7865, planSqft: 9367, homesPerFloor: 4, homeFloors: 20, clubFloors: 9,
};
const strict = new Proxy(SAMPLE, { get(t, k) { if (typeof k === 'symbol' || k in t) return t[k]; throw new Error(`label asked for "${String(k)}", which the sample does not have`); } });
const LABEL_TEXT = Object.keys(C.LABELS).map((key) => [key, C.label(key, strict)]);

function allStrings() {
  const out = [];
  const walk = (v, where) => { if (typeof v === 'string') out.push([where, v]); else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`); };
  walk(P, 'pitch'); walk(CARDS, 'cards'); walk(POSTS, 'posts');
  for (const [k, v] of LABEL_TEXT) out.push([`label ${k}`, v]);
  CITIES.forEach((c, i) => { for (const v of C.SHARE_VARIANTS) out.push([`shareText[${i}].${v}`, C.shareText(c, v)]); });
  return out;
}
const ALL = allStrings();

// ---------------------------------------------------------------- per-household and per-person maths
console.log('the offer, recomputed from src/presets.js and src/config.js');
test('the default offer is the per-household one: 4,500 private + 2,000 shared', () => {
  eq(HH.per, 'household', 'default scenario'); eq(F.privateSqft, HH.privateSqft, 'private'); eq(F.sharedSqft, HH.sharedSqft, 'shared');
  eq(HH.privateSqft + HH.sharedSqft, HH.sqft, 'private + shared'); eq(D.totalSqft, HH.sqft, 'derived total');
});
test('people per household is population / households, 2.49', () => {
  const pph = US.population / US.households;
  assert(Math.abs(D.peoplePerHousehold - pph) < 1e-12, 'derive() disagrees'); eq(pph.toFixed(2), '2.49', 'two decimals');
  has(P.about, `${pph.toFixed(2)} people in the average household`, 'about paragraph');
});
test('private home per person: 4,500 / 2.49 = 1,805, printed as "about 1,800"', () => {
  const pp = HH.privateSqft / (US.population / US.households);
  assert(Math.abs(pp - 1805.003) < 0.01, `hand value ${pp}`); assert(Math.abs(D.privatePerPerson - pp) < 1e-9, 'derive() disagrees');
  const shown = `about ${nf0.format(Math.round(pp / 100) * 100)} sq ft per person`;
  eq(shown, 'about 1,800 sq ft per person', 'rounded');
  for (const k of ['subhead', 'sentence', 'post', 'paragraph']) has(P[k], shown, `pitch.${k}`);
  has(P.thread[0], shown, 'thread 1'); has(CARDS[0].line, shown, 'home card'); has(P.about, 'about 1,800 sq ft of private home per person', 'about');
});
test('with the shared rooms: 6,500 / 2.49 = 2,607, printed as "about 2,600"', () => {
  const pp = HH.sqft / (US.population / US.households);
  assert(Math.abs(pp - 2607.23) < 0.01, `hand value ${pp}`); assert(Math.abs(D.totalPerPerson - pp) < 1e-9, 'derive() disagrees');
  has(P.about, `about ${nf0.format(Math.round(pp / 100) * 100)} with the shared rooms`, 'about'); has(P.about, 'about 2,600', 'about');
});
test('family shares are exact: 1,500 each for three, 1,125 for four, 4,500 alone', () => {
  eq(D.each(3), 1500, 'three'); eq(D.each(4), 1125, 'four'); eq(D.each(1), 4500, 'one');
  eq(C.shareSqft(D.each(3)), '1,500', 'no "about" on an exact share'); eq(C.shareSqft(D.each(4)), '1,125', 'four');
  const post = POSTS.find((p) => p.id === 'home-shares').text;
  has(post, 'A family of three: 1,500 sq ft each'); has(post, 'A family of four: 1,125 each'); has(post, 'On your own: 4,500');
});
test('every pitch line leads with the per-household figure', () => {
  for (const k of ['five', 'sentence', 'post', 'paragraph', 'about']) has(P[k], nf0.format(HH.privateSqft), `pitch.${k}`);
  has(P.headlines.plain, '4,500 sq ft home for every household');
  for (const k of ['sentence', 'post', 'paragraph']) assert(P[k].indexOf('4,500') < P[k].indexOf('1,800'), `pitch.${k}: household figure comes before the per-person one`);
});
test('the built total per household: 6,500 x 1.21 = 7,865, shown as about 7,870', () => {
  eq(Math.round(D.builtPerHousehold), Math.round(HH.sqft * CONFIG.people.circulationAllowance), 'built'); eq(Math.round(D.builtPerHousehold), 7865, 'hand value');
  has(C.label('offer.note.built', C.offerParams(F)), 'about 7,870 sq ft per household'); has(C.label('offer.note.built', C.offerParams(F)), 'about 21%');
});

console.log("today's comparison (src/data/today.js)");
test('the yardsticks are the sourced ones and each has a source', () => {
  eq(TODAY.home.avgSqftPerHome, 1845, 'RECS 2024 per home'); eq(TODAY.home.avgSqftPerPerson, 782, 'RECS 2024 per person'); eq(TODAY.newHouse.medianSqft, 2142, 'Census 2025 median new house');
  for (const k of ['home', 'homeFinal2020', 'newHouse']) assert(TODAY_SOURCES.some((s) => s.id === TODAY[k].src && /^https:\/\/www\.(eia|census)\.gov\//.test(s.url)), `${k} has a .gov source`);
  for (const [n, [unit, per]] of Object.entries(TODAY.home.byHouseholdSize)) assert(Math.abs(unit / n - per) <= 1, `RECS row for ${n} members is self-consistent`);
});
test('"2.4 times the average home", "about 2.3 times" per person, "about twice" a new house', () => {
  const vsHome = HH.privateSqft / TODAY.home.avgSqftPerHome, vsPerson = HH.privateSqft / (US.population / US.households) / TODAY.home.avgSqftPerPerson, vsNew = HH.privateSqft / TODAY.newHouse.medianSqft;
  eq(vsHome.toFixed(2), '2.44', 'home ratio'); eq(vsPerson.toFixed(2), '2.31', 'per-person ratio'); eq(vsNew.toFixed(2), '2.10', 'new-house ratio');
  eq(C.times(vsHome), 'about 2.4 times', 'home'); eq(C.times(vsPerson), 'about 2.3 times', 'person'); eq(C.times(vsNew), 'about twice', 'new house');
  has(P.sentence, '2.4 times the average home today'); has(P.post, "2.4 times today's average home");
  has(POSTS.find((p) => p.id === 'land-rest').text, 'about twice the size of a new house today');
  has(CARDS[0].line, `The average American has ${TODAY.home.avgSqftPerPerson} today`);
  const about = C.label('about.todayText', { ...F.today, privateSqft: F.privateSqft });
  has(about, '1,845 sq ft'); has(about, '782 sq ft per person'); has(about, '2,142 sq ft'); has(about, 'about 2.4 times the first and about twice the second');
});

console.log('the land');
test('default city by hand: 137.1 M x 6,500 x 1.21 / (30 x 25,000) towers, + wonders, / (1 - 0.14)', () => {
  const sqft = US.households * HH.sqft * CONFIG.people.circulationAllowance;
  const towers = sqft / (CONFIG.tower.avgFloors * TOWER.plateSqft);
  const wondersKm2 = ATTRACTIONS.reduce((a, x) => a + x.simCount * x.footprintHa / 100, 0);
  const landKm2 = (towers * TOWER.landSqft * SQFT / 1e6 + wondersKm2) / (1 - CONFIG.parks.share);
  assert(Math.abs(landKm2 - F.city.landKm2) / landKm2 < 0.001, `hand ${landKm2} vs estimateDemand ${F.city.landKm2}`);
  assert(Math.abs(towers - F.city.towers) / towers < 0.001, 'towers');
  eq(C.landText(F.city.landKm2), '6,250 sq mi (16,200 km²)', 'land text'); eq(nf0.format(Math.round(D.homesPerTower)), '95', 'homes per tower');
  eq(Math.round(F.wonderKm2 * 10) / 10, Math.round(wondersKm2 * 10) / 10, 'wonder land'); eq(nf0.format(F.wonderKm2), '558', 'wonder km²');
});
test('the region comes from compareArea and is in the pitch', () => {
  const t = compareArea(F.city.landKm2 / SQMI).text;
  eq(F.city.regionText, t, 'region text'); eq(t, 'a little larger than Connecticut', 'default region');
  for (const k of ['subhead', 'sentence', 'post', 'paragraph', 'about']) has(P[k], t, `pitch.${k}`);
  has(P.thread[2], t); has(CARDS[5].line, t);
});
test('share of the lower 48: US total less Alaska and Hawaii, 0.2%; the rest 99.8%', () => {
  const lower48 = US_TOTAL_SQMI - areaOf('Alaska').sqmi - areaOf('Hawaii').sqmi;
  eq(F.lower48Sqmi, lower48, 'lower 48 area'); eq(lower48, 3120426, 'hand value');
  const share = F.city.landKm2 / SQMI / lower48;
  eq((share * 100).toFixed(2), '0.20', 'share'); eq(C.percent(share), '0.2%', 'printed'); eq(C.restOf(share), '99.8%', 'the rest');
  has(P.headlines.grand, '0.2% of its land'); has(P.thread[2], '0.2% of the lower 48'); has(CARDS[5].line, '0.2% of the lower 48'); eq(CARDS[5].number, '0.2%', 'land card number');
  has(POSTS.find((p) => p.id === 'land-rest').text, 'The other 99.8%');
});

console.log('parks, wonders, robots');
test('parks: 14% of the city, Madrid 84% within a 200 m walk', () => {
  eq(F.parkShare, MADRID.targets.parkShareOfCity_withForestPark, 'share'); eq(F.parkAccessTarget, MADRID.access.within200mOf0_1ha, 'access');
  eq(C.percent(F.parkShare), '14%', 'share shown'); eq(C.percent(F.parkAccessTarget), '84%', 'access shown');
  has(CARDS[2].line, "14% of the city is park"); has(CARDS[2].line, "84% of people live within a 200 m walk");
  const live = C.whatEveryoneGets({ greenAccess200mWalk: 0.713, parkShare: 0.2 }, F)[2];
  has(live.line, 'About 71% of homes here are within a 200 m walk'); has(live.line, '20% of the city is park'); eq(live.number, '71%', 'live number');
});
test('wonders: 14 kinds, 175 places, from the attractions data', () => {
  eq(F.wonderKinds, ATTRACTIONS.length, 'kinds'); eq(F.wonderPlaces, ATTRACTIONS.reduce((a, x) => a + x.simCount, 0), 'places');
  assert(ATTRACTIONS.every((a) => a.simCount >= 1), 'at least one of every kind');
  has(CARDS[3].line, `${F.wonderPlaces} places of ${F.wonderKinds} kinds`); has(P.paragraph, `${F.wonderPlaces} wonders`);
});
test('the mountain: Breckenridge acres and vertical, count in the city, count to match US visits', () => {
  const ski = ATTRACTIONS.find((a) => a.underground);
  eq(F.ski.acres, BRECK.stats.skiableAcres, 'acres'); eq(F.ski.verticalFt, BRECK.stats.verticalFt, 'vertical'); eq(F.ski.inCity, ski.simCount, 'in city'); eq(F.ski.toMatchUsVisits, BRECK.underground.perMegacityCount.value, 'to match');
  const post = POSTS.find((p) => p.id === 'mountain').text;
  has(post, `${nf0.format(BRECK.stats.skiableAcres)} acres`); has(post, `${nf0.format(BRECK.stats.verticalFt)} ft`); has(post, `The city has ${ski.simCount}.`);
  has(C.label('wonder.underground', { n: ski.simCount, toMatch: F.ski.toMatchUsVisits }), `About ${F.ski.toMatchUsVisits} this size`);
});
test('robots: chore hours, robots per home and build figures are the central estimates', () => {
  eq(F.robots.choreHoursPerHomePerDay, HEADLINES.upkeep.central.hoursPerHouseholdDay, 'hours'); eq(F.robots.perHomeUpkeep, HEADLINES.fleet.central.perHouseholdSteady, 'per home');
  has(CARDS[4].line, `about ${HEADLINES.upkeep.central.hoursPerHouseholdDay.toFixed(1)} hours per household per day`); has(CARDS[4].line, `one robot for every ${Math.round(1 / HEADLINES.fleet.central.perHouseholdSteady)} homes`);
  const post = POSTS.find((p) => p.id === 'robots-build').text;
  has(post, `${(HEADLINES.build.central.totalHours / 1e12).toFixed(1)} trillion hours`); has(post, `some ${Math.round(HEADLINES.build.central.yearsOfAllUsWork)} years`); has(post, `about ${Math.round(HEADLINES.fleet.central.build20 / 1e6)} million robots`);
});

console.log('nothing is typed in');
test('change the facts and every figure follows', () => {
  const G = C.buildFacts({ ...mods, US: { ...US, population: 60e6, households: 20e6 }, SCENARIOS: [{ id: 'hh', per: 'household', sqft: 4000, privateSqft: 3000, sharedSqft: 1000 }],
    TODAY: { home: { year: 2024, avgSqftPerHome: 1000, avgSqftPerPerson: 400 }, newHouse: { year: 2025, medianSqft: 1500 } }, city: { landKm2: 2000, towers: 100000, regionText: 'about the size of Testland' } });
  const texts = [];
  const walk = (v) => { if (typeof v === 'string') texts.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(C.pitch(G)); walk(C.whatEveryoneGets(null, G)); walk(C.sharePosts(G));
  for (const t of texts) for (const stale of ['4,500', '1,800', '341.8', '137.1', 'Connecticut', '2.4 times', '782', '1,845', '6,250', '2,600', '2,000 sq ft']) assert(!t.includes(stale), `"${stale}" survived a change of facts: ${t}`);
  const p = C.pitch(G);
  has(p.sentence, 'a 3,000 sq ft home'); has(p.sentence, '1,000 sq ft per person'); has(p.sentence, 'three times the average home'); has(p.sentence, 'about the size of Testland'); has(p.subhead, '60 million people');
  eq(C.shareSqft(C.derive(G).privatePerPerson), '1,000', 'exact share has no "about"');
});

// ---------------------------------------------------------------- lengths
console.log('lengths');
test('postLength counts a link as 23 and wide characters as 2', () => {
  eq(C.LINK_LENGTH, 23, 'link length'); eq(C.POST_LIMIT, 280, 'limit');
  eq(C.postLength('abc {link}'), 4 + 23, 'placeholder'); eq(C.postLength('abc https://example.org/a/very/long/path/that/goes/on/and/on?x=1#p=36.27,-121.81'), 4 + 23, 'real link');
  eq(C.postLength('16,200 km²'), 10, 'superscript two counts once'); eq(C.postLength('a\u{1F600}'), 3, 'a wide character counts twice');
  let threw = false; try { C.assertPost('x'.repeat(281)); } catch { threw = true; } assert(threw, 'assertPost throws over the limit');
  assert(C.fitsPost('x'.repeat(256) + ' {link}') && !C.fitsPost('x'.repeat(257) + ' {link}'), 'the boundary is exactly 280');
});
test('twelve share posts, each 280 or under with a 23-character link, each ending in {link}', () => {
  eq(POSTS.length, 12, 'count'); eq(new Set(POSTS.map((p) => p.id)).size, 12, 'unique ids');
  for (const p of POSTS) {
    const n = C.postLength(p.text, 23); assert(n <= 280, `${p.id} is ${n} characters`);
    assert(p.text.endsWith(' {link}') && p.text.split('{link}').length === 2, `${p.id} ends with one {link}`);
    eq(p.text.replace('{link}', 'x'.repeat(23)).length, n, `${p.id}: plain count agrees`);
  }
  for (const hook of ['home', 'land', 'parks', 'mountain', 'robots-build', 'robots-chores', 'coastline', 'wonders', 'split', 'downstairs']) assert(POSTS.some((p) => p.id === hook), `a post for "${hook}"`);
});
test('the pitch ladder: five words, one sentence, a post and a thread that fit, a 100-word paragraph', () => {
  eq(P.five.trim().split(/\s+/).length, 5, 'five-word line'); eq((P.sentence.match(/[.!?](\s|$)/g) || []).length, 1, 'one sentence');
  assert(C.postLength(P.post) <= 280, `post is ${C.postLength(P.post)}`); eq(P.thread.length, 3, 'thread length');
  P.thread.forEach((t, i) => assert(C.postLength(t) <= 280, `thread ${i + 1} is ${C.postLength(t)}`));
  const words = P.paragraph.trim().split(/\s+/).length; assert(words >= 95 && words <= 105, `paragraph is ${words} words`);
  eq(Object.keys(P.headlines).join(), 'plain,playful,grand', 'three voices'); assert(P.headlines[P.recommended], 'a recommendation');
  for (const h of Object.values(P.headlines)) assert(h.length <= 60, `headline is short: ${h}`);
});
test('shareText fits every variant of every sample city, with and without a real link', () => {
  for (const [i, c] of CITIES.entries()) for (const v of C.SHARE_VARIANTS) {
    const t = C.shareText(c, v); assert(C.postLength(t) <= 280, `city ${i} ${v}: ${C.postLength(t)} characters`); assert(t.endsWith('{link}'), `city ${i} ${v} keeps {link}`);
    const url = 'https://example.org/megacity/#p=36.27,-121.81,40,Big+Sur;40.01,-105.27,35,Boulder;24.14,-110.31,25,La+Paz&f=30';
    const u = C.shareText({ ...c, link: url }, v); assert(C.postLength(u) <= 280, `city ${i} ${v} with a link`); assert(u.endsWith(url), 'ends with the link'); eq(C.placeholders(u).length, 0, `city ${i} ${v}: nothing left to fill`);
  }
});
test('shareText says what the city is', () => {
  const t = C.shareText(CITIES[0], 'city');
  eq(t, 'I put the whole US, 341.8 million people, at Big Sur: about 6,250 sq mi (16,200 km²), a little larger than Connecticut. Every household gets a 4,500 sq ft home, about 1,800 sq ft per person. Where would you put everyone? {link}', 'default city');
  has(C.shareText(CITIES[1], 'city'), 'between San Francisco and San Jose'); has(C.shareText(CITIES[2], 'short'), 'between Big Sur, Boulder and La Paz'); has(C.shareText(CITIES[3], 'city'), 'across 6 places');
  has(C.shareText(CITIES[4], 'short'), '1 person'); assert(!C.shareText(CITIES[4], 'short').includes('1 people'), 'singular'); has(C.shareText(CITIES[4], 'short'), 'Everyone gets 1,500 sq ft of floor');
  has(C.shareText(CITIES[4], 'wonders'), '0 wonders'); has(C.shareText(CITIES[7], 'wonders'), '1 wonder of 1 kind'); has(C.shareText(CITIES[0], 'parks'), 'About 71% of homes are within a 200 m walk');
  has(C.shareText(CITIES[0], 'land'), '0.2% of the lower 48'); assert(!C.shareText(CITIES[6], 'city').includes(' at '), 'no place, no "at"');
});

// ---------------------------------------------------------------- placeholders, words, characters
console.log('placeholders, words, characters');
test('no template leaves a placeholder, "undefined" or "NaN"', () => {
  for (const [where, s] of ALL) {
    const left = C.placeholders(s).filter((x) => x !== '{link}');
    assert(!left.length, `${where}: ${left.join(' ')} in "${s}"`); assert(s.trim().length > 0, `${where} is empty`);
    assert(!/\s{2,}|\s[.,;:]|\.\.(?!\.)|,,/.test(s.replace(/\.\.\./g, '')), `${where}: stray spacing or punctuation in "${s}"`);
  }
  for (const [k, v] of LABEL_TEXT) assert(!v.includes('{link}'), `label ${k} has a {link}`);
});
test('label() returns a string for every key and throws on an unknown one', () => {
  assert(LABEL_TEXT.length > 250, `${LABEL_TEXT.length} labels`);
  for (const [k, v] of LABEL_TEXT) assert(typeof v === 'string' && v.length > 0, `label ${k}`);
  let threw = false; try { C.label('no.such.key'); } catch { threw = true; } assert(threw, 'unknown key throws');
});
test(`no banned words (${C.BANNED_WORDS.length} listed)`, () => {
  assert(C.BANNED_WORDS.length >= 40, 'the list is there');
  for (const need of ['utopia', 'est.', 'plates', 'gross floor area', 'you asked for', 'amazing', 'revolutionary']) assert(C.BANNED_WORDS.includes(need), `"${need}" is on the list`);
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const res = C.BANNED_WORDS.map((w) => [w, new RegExp(`(^|[^a-z])${esc(w)}(?![a-z])`, 'i')]);
  for (const [where, s] of ALL) for (const [w, re] of res) assert(!re.test(s), `${where} uses "${w}": ${s}`);
});
test('no emoji, no em or en dashes, no exclamation marks, no "approximately" or "~"', () => {
  for (const [where, s] of ALL) {
    assert(!/\p{Extended_Pictographic}/u.test(s), `${where} has an emoji: ${s}`);
    assert(!/[‒-―]/.test(s), `${where} has a dash: ${s}`);
    assert(!/!|~|\bapprox/i.test(s), `${where}: ${s}`);
    for (const ch of s) { const c = ch.codePointAt(0); assert(c <= 4351 || c === 0x2019, `${where} has a character that counts double (${ch})`); }
  }
});
test('estimates say "about", exact figures do not', () => {
  for (const s of [P.sentence, P.paragraph, CARDS[0].line]) { has(s, 'about 1,800'); assert(!/about 4,500|about 2,000 sq ft/.test(s), `an exact figure got an "about": ${s}`); }
  has(C.label('stat.access.value', SAMPLE), 'about 71% of homes'); has(C.label('stat.trees.value', SAMPLE), 'about 9.3M');
  eq(C.label('stat.home.value', SAMPLE), '4,500 sq ft', 'the offer is exact'); eq(C.label('stat.land.value', SAMPLE), '6,247 sq mi', 'stat tiles keep the whole number');
});

// ---------------------------------------------------------------- rounding rules
console.log('rounding rules');
test('roundArea: nearest 100 from 1,000, nearest 10 from 100, else whole', () => {
  eq(C.roundArea(1805), 1800, '1805'); eq(C.roundArea(2607.2), 2600, '2607'); eq(C.roundArea(1050), 1100, '1050'); eq(C.roundArea(167.7), 170, '167.7'); eq(C.roundArea(418.06), 420, '418'); eq(C.roundArea(72.4), 72, '72.4');
  eq(C.shareSqft(1805.003), 'about 1,800', 'shareSqft rounds'); eq(C.shareSqft(900), '900', 'whole stays exact'); eq(C.sqftAndM2(4500), '4,500 sq ft (418 m²)', 'both units'); eq(C.sqftAndM2(2000), '2,000 sq ft (186 m²)', 'shared');
});
test('sig: three significant figures for land in a sentence', () => {
  eq(C.sig(6246.97, 3), 6250, 'sq mi'); eq(C.sig(16179.57, 3), 16200, 'km²'); eq(C.sig(90672000, 2), 91000000, 'robots'); eq(C.sig(0, 3), 0, 'zero'); eq(C.sig(0.012345, 2), 0.012, 'small');
  eq(C.landText(16179.57, { both: false }), '6,250 sq mi', 'short'); eq(C.landText(16179.57, { metricFirst: true }), '16,200 km² (6,250 sq mi)', 'metric first');
});
test('percent: whole numbers; one significant figure under 1%; a floor', () => {
  eq(C.percent(0.14), '14%', '14'); eq(C.percent(0.8412), '84%', '84'); eq(C.percent(0.002002), '0.2%', '0.2'); eq(C.percent(0.00165), '0.2%', '0.165'); eq(C.percent(0.0049), '0.5%', '0.49');
  eq(C.percent(0.0001), 'less than 0.1%', 'tiny'); eq(C.percent(1), '100%', 'all'); eq(C.percent(0.0096), '1%', 'just under one'); eq(C.restOf(0.0001), 'more than 99.9%', 'rest of tiny'); eq(C.restOf(0.14), '86%', 'rest of 14');
});
test('times: a round multiple only within 10% of it', () => {
  eq(C.times(2.1), 'about twice', '2.1'); eq(C.times(2.19), 'about twice', '2.19'); eq(C.times(2.44), 'about 2.4 times', '2.44'); eq(C.times(2.31), 'about 2.3 times', '2.31'); eq(C.times(3.2), 'about three times', '3.2');
  eq(C.times(3.52), 'about 3.5 times', '3.52'); eq(C.times(1.5), 'about 1.5 times', '1.5'); eq(C.times(1.8), 'about twice', '1.8'); eq(C.times(1.79), 'about 1.8 times', '1.79'); eq(C.times(1.0), 'about the same as', '1'); eq(C.times(7.1), 'about 7 times', '7.1');
});
test('count, compact, people, plural, placeList', () => {
  eq(C.count(341.8e6), '341.8 million', 'millions'); eq(C.count(137.1e6), '137.1 million', 'households'); eq(C.count(60e6), '60 million', 'no trailing .0'); eq(C.count(8.3e9), '8.3 billion', 'billions');
  eq(C.count(12345), '12,000', 'thousands'); eq(C.count(950), '950', 'small'); eq(C.compact(1437707), '1.4M', 'compact'); eq(C.compact(680000), '680k', 'compact k');
  eq(C.people(1), '1 person', 'one'); eq(C.people(2), '2 people', 'two'); eq(C.people(341.8e6), '341.8 million people', 'many');
  eq(C.plural(1, 'city', 'cities'), 'city', 'one'); eq(C.plural(0, 'city', 'cities'), 'cities', 'zero'); eq(C.plural(3, 'city', 'cities'), 'cities', 'three');
  eq(C.placeList(['A']), 'A', 'one'); eq(C.placeList(['A', 'B']), 'A and B', 'two'); eq(C.placeList(['A', 'B', 'C']), 'A, B and C', 'three'); eq(C.placeList(['A', 'B', 'C', 'D']), '4 places', 'four'); eq(C.placeList([]), '', 'none');
});
test('singular and plural in the interface strings', () => {
  eq(C.label('building.homes.value', { households: 1 }), '1 home', 'one home'); eq(C.label('building.homes.value', { households: 95 }), '95 homes', 'homes');
  eq(C.label('offer.heightOut', { floors: 1 }), '1 floor on average', 'one floor'); eq(C.label('progress.tilesMissing', { n: 1 }), '1 map tile missing', 'one tile'); eq(C.label('progress.tilesMissing', { n: 3 }), '3 map tiles missing', 'tiles');
  has(C.label('stats.warn.tiles', { n: 1 }), 'that area alone'); has(C.label('stats.warn.tiles', { n: 4 }), 'those areas alone');
  has(C.label('stats.sub.many', { cities: 2, merged: false, landKm2: 16180 }), '2 cities on 6,247 sq mi (16,180 km²) in all.'); has(C.label('wonders.note', { places: 1, kinds: 1, km2: 12 }), '1 wonder of 1 kind');
});

// ---------------------------------------------------------------- the explainer
console.log('what everyone gets');
test('six cards in the order home, shared, parks, wonders, robots, land; each has a headline, a line, a number and a source key', () => {
  eq(CARDS.map((c) => c.id).join(), 'home,shared,parks,wonders,robots,land', 'order');
  for (const c of CARDS) { assert(c.headline.length <= 40 && !/[.]$/.test(c.headline), `${c.id} headline`); assert(c.line.length <= 210, `${c.id} line is ${c.line.length}`); assert(c.number && c.unit, `${c.id} number`); assert(/[a-zA-Z]+\.[a-zA-Z]/.test(c.sourceKey), `${c.id} source key`); }
  eq(CARDS[0].number, '4,500', 'home number'); eq(CARDS[1].number, '2,000', 'shared number'); eq(CARDS[3].number, String(F.wonderPlaces), 'wonders number');
  assert(CARDS[0].line.indexOf('4,500') < CARDS[0].line.indexOf('1,800'), 'per household first, then per person');
});
test('the cards follow the city on screen', () => {
  const live = C.whatEveryoneGets({ people: 100e6, landKm2: 5000, regionText: 'about the size of Testland', parkShare: 0.3, wonders: 51, wonderKinds: 12 }, F);
  has(live[5].line, '100 million people'); has(live[5].line, 'about 1,930 sq mi (5,000 km²): about the size of Testland'); has(live[3].line, '51 places of 12 kinds'); has(live[2].line, '30% of the city is park');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
