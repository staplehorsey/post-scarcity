// Every word the player reads, in one place. Pure: no imports, no DOM, no globals. Each
// function takes the numbers it prints as arguments, so no figure is typed into a sentence.
// The page builds one `facts` object from its data modules with buildFacts() and passes it in;
// tests/copy.test.mjs recomputes the figures from src/config.js and src/presets.js.
//
//   pitch(facts)                     the pitch ladder: five words up to an About paragraph
//   whatEveryoneGets(stats, facts)   the six cards of the one-screen explainer
//   sharePosts(facts)                twelve ready-to-post texts, each with {link}
//   shareText(cityStats, variant)    a post about the city on screen, fitted to 280 characters
//   label(key, params)               every interface string, by key
//
// The copy deck (docs/design/copy-deck.md) lists each current string beside its key.

// ---------------------------------------------------------------- constants

export const M2_PER_SQFT = 0.09290304;
export const KM2_PER_SQMI = 2.589988110336;
export const POST_LIMIT = 280;   // characters in one post
export const LINK_LENGTH = 23;   // what any link counts as, whatever its real length
export const LINK = '{link}';    // the placeholder the app replaces with the city's link

/** Words the copy never uses (tests/copy.test.mjs checks every exported string). */
export const BANNED_WORDS = [
  'utopia', 'utopian', 'paradise', 'revolutionary', 'revolutionize', 'game-changing', 'game changer',
  'unprecedented', 'amazing', 'incredible', 'stunning', 'breathtaking', 'mind-blowing', 'jaw-dropping',
  'world-class', 'cutting-edge', 'next-gen', 'best-in-class', 'state-of-the-art', 'seamless', 'effortless',
  'unleash', 'unlock', 'reimagine', 'disrupt', 'magical', 'limitless', 'infinite', 'ultimate', 'perfect',
  'luxury', 'luxurious', 'epic', 'insane', 'simply', 'just imagine',
  // specification-speak that the interface used to show
  'est.', 'plate', 'plates', 'gross floor area', 'you asked for', 'the brief', 'reference mix', 'catalog',
  'synthetic', 'worker', 'engine', 'scenario',
];

// ---------------------------------------------------------------- numbers

const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** A whole number with thousands separators: 4,500. */
export const int = (n) => nf0.format(Math.round(n));
/** Round to `digits` significant figures: sig(6247, 3) = 6250. */
export function sig(n, digits = 3) {
  if (!Number.isFinite(n) || n === 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(n))) - digits + 1);
  return Number((Math.round(n / p) * p).toPrecision(digits));
}
/** A derived area, rounded for reading: nearest 100 from 1,000 up, nearest 10 from 100, else whole. */
export function roundArea(n) {
  const a = Math.abs(n);
  return a >= 1000 ? Math.round(n / 100) * 100 : a >= 100 ? Math.round(n / 10) * 10 : Math.round(n);
}
/** True when a division came out whole (1,500 each for three), so it is stated without "about". */
const isWhole = (n) => Math.abs(n - Math.round(n)) < 1e-6;
/** "1,500" for an exact share, "about 1,800" for a rounded one. */
export function shareSqft(n) { return isWhole(n) ? int(n) : `about ${int(roundArea(n))}`; }
export const toM2 = (sqft) => sqft * M2_PER_SQFT;
/** "4,500 sq ft (418 m²)". Exact figures keep every digit in both units. */
export const sqftAndM2 = (sqft) => `${int(sqft)} sq ft (${int(toM2(sqft))} m²)`;
/** "341.8 million", "1.2 billion", "12,000", "950". */
export function count(n) {
  if (!Number.isFinite(n)) return '0';
  const a = Math.abs(n);
  if (a >= 1e9) return `${nf1.format(n / 1e9)} billion`;
  if (a >= 1e6) return `${nf1.format(n / 1e6)} million`;
  if (a >= 1e4) return int(Math.round(n / 1000) * 1000);
  return int(n);
}
/** Compact, for stat tiles: 1.4M, 9.3M, 680k. */
export function compact(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${nf1.format(n / 1e9)}B`;
  if (a >= 1e6) return `${nf1.format(n / 1e6)}M`;
  if (a >= 1e3) return `${nf1.format(n / 1e3)}k`;
  return int(n);
}
/** Singular or plural noun for a count: plural(1, 'city', 'cities') = "city". */
export const plural = (n, one, many) => (Math.round(n) === 1 ? one : many);
/** "1 person", "341.8 million people". */
export const people = (n) => `${count(n)} ${plural(n, 'person', 'people')}`;
/** A whole percentage; below 1% one significant figure; below 0.05% "less than 0.1%". */
export function percent(fraction) {
  const p = fraction * 100;
  if (p >= 0.95) return `${int(p)}%`;
  if (p < 0.05) return 'less than 0.1%';
  return `${Number(p.toPrecision(1))}%`;
}
/** "about twice", "about three times", "about 2.4 times". A round multiple is only named
 *  within 10% of it; below 1.15 the two things are "about the same size as". */
export function times(ratio) {
  if (!(ratio > 0)) return '';
  if (ratio < 1.15) return ratio > 0.87 ? 'about the same as' : `about ${int(ratio * 100)}% of`;
  const n = Math.round(ratio);
  const names = { 2: 'twice', 3: 'three times', 4: 'four times', 5: 'five times' };
  if (n >= 2 && Math.abs(ratio - n) / n <= 0.1) return `about ${names[n] || `${n} times`}`;
  return `about ${nf1.format(ratio)} times`;
}
/** What is left after a share, to the same precision the share is printed at: restOf(0.002) = "99.8%". */
export function restOf(fraction) {
  const shown = percent(fraction);
  if (shown.startsWith('less')) return 'more than 99.9%';
  const p = Number(shown.replace('%', ''));
  return `${Number((100 - p).toFixed(4))}%`;
}
/** Land for a sentence: three significant figures, both units. landText(16180) = "6,250 sq mi (16,200 km²)". */
export function landText(km2, { metricFirst = false, both = true } = {}) {
  const mi = `${int(sig(km2 / KM2_PER_SQMI, 3))} sq mi`, km = `${int(sig(km2, 3))} km²`;
  if (!both) return metricFirst ? km : mi;
  return metricFirst ? `${km} (${mi})` : `${mi} (${km})`;
}
/** "Big Sur", "Big Sur and Boulder", "Big Sur, Boulder and La Paz", "6 places". */
export function placeList(names = []) {
  const n = names.filter(Boolean).map((s) => String(s).trim()).filter(Boolean);
  if (!n.length) return '';
  if (n.length === 1) return n[0];
  if (n.length === 2) return `${n[0]} and ${n[1]}`;
  if (n.length === 3) return `${n[0]}, ${n[1]} and ${n[2]}`;
  return `${n.length} places`;
}
/** The multiple without its leading "about", for a sentence that has already said it. */
const bare = (t) => t.replace(/^about /, '');
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ---------------------------------------------------------------- facts

/**
 * Gather the numbers the copy prints from the app's own modules. Nothing is typed in here:
 * pass the modules (and the default city's estimate) and get one plain object back.
 *
 *   buildFacts({
 *     name,                       // the game's name
 *     US, SCENARIOS, CONFIG,      // src/presets.js, src/config.js
 *     ATTRACTIONS, BRECK,         // src/data/attractions.js, src/data/breckenridge.js
 *     ROBOTS,                     // HEADLINES from src/data/robots.js
 *     TODAY,                      // src/data/today.js
 *     usTotalSqmi, alaskaSqmi, hawaiiSqmi,   // src/data/regions.js
 *     city: { landKm2, towers, regionText }, // the default city: estimateDemand() and compareArea()
 *     split,                      // optional: a preset with several pins, for the "share it out" post
 *   })
 */
export function buildFacts({ name = 'Megacity', US, SCENARIOS, CONFIG, ATTRACTIONS = [], BRECK = null, ROBOTS = null, TODAY, usTotalSqmi, alaskaSqmi = 0, hawaiiSqmi = 0, city, split = null }) {
  const hh = SCENARIOS.find((s) => s.per === 'household');
  const ski = ATTRACTIONS.find((a) => a.underground);
  const facts = {
    name,
    population: US.population,
    households: US.households,
    householdsYear: US.householdsYear,
    privateSqft: hh.privateSqft,
    sharedSqft: hh.sharedSqft,
    allowance: CONFIG.people.circulationAllowance,
    avgFloors: CONFIG.tower.avgFloors,
    floorSqft: CONFIG.tower.plateSqft,
    groundPerTowerSqft: CONFIG.tower.landSqft,
    maxPins: CONFIG.growth.maxPins,
    parkShare: CONFIG.parks.share,
    parkAccessTarget: CONFIG.parks.accessTarget,
    parkSpacingKm: CONFIG.parks.anyParkSpacingKm,
    streetTreesPerKm2: CONFIG.parks.streetTreesPerKm2,
    walkM: 200,
    wonderKinds: ATTRACTIONS.length,
    wonderPlaces: ATTRACTIONS.reduce((a, x) => a + (x.simCount || 0), 0),
    wonderKm2: ATTRACTIONS.reduce((a, x) => a + ((x.simCount || 0) * (x.footprintHa || 0)) / 100, 0),
    wonderExamples: ATTRACTIONS.map((a) => a.name),
    ski: BRECK && ski ? {
      name: BRECK.stats.name.replace(/ Ski Resort$/, ''),
      acres: BRECK.stats.skiableAcres, verticalFt: BRECK.stats.verticalFt, trails: BRECK.stats.trails,
      inCity: ski.simCount, toMatchUsVisits: BRECK.underground.perMegacityCount.value,
      depthM: BRECK.underground.depth.toBaseFloorM, hallHeightM: BRECK.underground.hall.clearHeightM,
    } : null,
    robots: ROBOTS ? {
      choreHoursPerHomePerDay: ROBOTS.upkeep.central.hoursPerHouseholdDay,
      perHomeUpkeep: ROBOTS.fleet.central.perHouseholdSteady,
      upkeepFleet: ROBOTS.fleet.central.steadyState,
      buildFleet20: ROBOTS.fleet.central.build20,
      buildHours: ROBOTS.build.central.totalHours,
      buildYearsOfAllUsWork: ROBOTS.build.central.yearsOfAllUsWork,
    } : null,
    today: {
      year: TODAY.home.year, avgSqftPerHome: TODAY.home.avgSqftPerHome, avgSqftPerPerson: TODAY.home.avgSqftPerPerson,
      newHouseYear: TODAY.newHouse.year, newHouseMedianSqft: TODAY.newHouse.medianSqft,
    },
    usTotalSqmi,
    lower48Sqmi: usTotalSqmi - alaskaSqmi - hawaiiSqmi,
    city: { landKm2: city.landKm2, towers: city.towers, regionText: city.regionText },
    split: split ? { names: split.pins.map((p) => p.name), shares: normShares(split.pins.map((p) => p.share)) } : null,
  };
  return facts;
}
function normShares(w) { const t = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / t); }

/** Everything worked out from the facts: per-person shares, today's ratios, the land share. */
export function derive(f) {
  const pph = f.population / f.households;
  const totalSqft = f.privateSqft + f.sharedSqft;
  const landSqmi = f.city.landKm2 / KM2_PER_SQMI;
  return {
    peoplePerHousehold: pph,
    totalSqft,
    privatePerPerson: f.privateSqft / pph,
    totalPerPerson: totalSqft / pph,
    each: (n) => f.privateSqft / n,
    builtPerHousehold: totalSqft * f.allowance,
    homesPerTower: f.city.towers > 0 ? f.households / f.city.towers : 0,
    vsAvgHome: f.privateSqft / f.today.avgSqftPerHome,
    vsAvgPerson: (f.privateSqft / pph) / f.today.avgSqftPerPerson,
    vsNewHouse: f.privateSqft / f.today.newHouseMedianSqft,
    landSqmi,
    shareOfLower48: landSqmi / f.lower48Sqmi,
    shareOfUs: landSqmi / f.usTotalSqmi,
    parkKm2: f.city.landKm2 * f.parkShare,
  };
}

// ---------------------------------------------------------------- the pitch ladder

/** The home in one phrase: "a 4,500 sq ft home". */
const aHome = (f) => `a ${int(f.privateSqft)} sq ft home`;
const perPerson = (f, d = derive(f)) => `${shareSqft(d.privatePerPerson)} sq ft per person`;
const onLand = (f) => `on land ${f.city.regionText}`;

export function pitch(f) {
  const d = derive(f);
  const home = int(f.privateSqft), shared = int(f.sharedSqft);
  const pp = shareSqft(d.privatePerPerson);
  const everyone = people(f.population);
  const lower48 = percent(d.shareOfLower48);
  const headlines = {
    plain: `${cap(aHome(f))} for every household.`,
    playful: 'Everyone fits. Pick the view.',
    grand: `A whole country, well housed, on ${lower48} of its land.`,
  };
  return {
    headlines,
    recommended: 'plain',
    subhead: `That is ${pp} sq ft per person. All ${everyone} fit in one garden city, ${onLand(f)}.`,
    five: `Every household: ${home} square feet.`,
    sentence: `Every household in America gets ${aHome(f)}, which is ${pp} sq ft per person and ${bare(times(d.vsAvgHome))} the average home today, and the whole country fits in one garden city ${onLand(f)}.`,
    post: fit([
      `What if every household in America had ${aHome(f)}? That is ${pp} sq ft per person, ${bare(times(d.vsAvgHome))} today's average home. Parks nearby, robots for the chores, and it all fits ${onLand(f)}. Drop a pin and see. ${LINK}`,
      `What if every household in America had ${aHome(f)}? That is ${pp} sq ft per person, ${bare(times(d.vsAvgHome))} today's average home. It all fits ${onLand(f)}. Drop a pin and see. ${LINK}`,
      `What if every household in America had ${aHome(f)}? That is ${pp} sq ft per person. Drop a pin and see everyone fit. ${LINK}`,
    ]),
    thread: [
      `1/ Start with the home. Every household in America gets ${home} sq ft. That is ${pp} sq ft per person and ${bare(times(d.vsAvgHome))} the average American home today (${int(f.today.avgSqftPerHome)} sq ft). Live alone and all ${home} are yours. ${LINK}`,
      `2/ Downstairs, each building has another ${shared} sq ft per household of shared rooms. Parks cover ${percent(f.parkShare)} of the city. There are ${int(f.wonderPlaces)} wonders of ${int(f.wonderKinds)} kinds, from surf lagoons to a ski mountain underground. Robots do the chores.`,
      `3/ What it costs in land: about ${landText(f.city.landKm2)}, ${f.city.regionText}. That is ${lower48} of the lower 48 for all ${everyone}. Drop a pin anywhere on Earth and watch the city grow toward the water and the views. ${LINK}`,
    ],
    paragraph: `Start with the home. Every household in America gets ${home} sq ft of its own, which is ${pp} sq ft per person and ${bare(times(d.vsAvgHome))} the average home today. Downstairs, each building adds ${shared} sq ft per household of shared rooms: kitchens, workshops, baths, places for children to play. Parks cover ${percent(f.parkShare)} of the city, robots do the chores, and there are ${int(f.wonderPlaces)} wonders to visit, from surf lagoons to a ski mountain underground. All ${everyone} fit ${onLand(f)}, ${lower48} of the lower 48. Drop a pin anywhere on Earth and watch it grow.`,
    about: `${f.name} is a city you grow to see whether everyone fits. The offer is the same for every household in the United States, all ${count(f.households)} of them: ${sqftAndM2(f.privateSqft)} of private home, plus ${sqftAndM2(f.sharedSqft)} of shared rooms in the same building. With ${nf2.format(d.peoplePerHousehold)} people in the average household, that is ${pp} sq ft of private home per person, or ${shareSqft(d.totalPerPerson)} with the shared rooms. The average American home today is ${int(f.today.avgSqftPerHome)} sq ft, ${int(f.today.avgSqftPerPerson)} per person. Housed this way, in towers that average ${int(f.avgFloors)} floors among parks, the whole country needs about ${landText(f.city.landKm2)}: ${f.city.regionText}, or ${lower48} of the lower 48 states. Drop a pin on any coast or valley on Earth and the city grows there on the real terrain. Every number on the screen comes from a named source or from arithmetic you can check, and the ones that are estimates say "about".`,
  };
}

// ---------------------------------------------------------------- what everyone gets

/**
 * The one-screen explainer: six cards, each { id, headline, line, number, unit, sourceKey }.
 * `stats` is the city on screen, or null before one has grown:
 *   { people, landKm2, regionText, parkShare, greenAccess200mWalk, wonders, wonderKinds }
 * Missing fields fall back to the default city in `facts`.
 */
export function whatEveryoneGets(stats, f) {
  const s = stats || {};
  const d = derive(f);
  const landKm2 = s.landKm2 > 0 ? s.landKm2 : f.city.landKm2;
  const regionText = s.regionText || (s.landKm2 > 0 ? '' : f.city.regionText);
  const parkShare = s.parkShare ?? f.parkShare;
  const wonders = s.wonders ?? f.wonderPlaces;
  const kinds = s.wonderKinds ?? f.wonderKinds;
  const walk = s.greenAccess200mWalk;
  const who = people(s.people > 0 ? s.people : f.population);
  const lower48 = percent(landKm2 / KM2_PER_SQMI / f.lower48Sqmi);
  const r = f.robots;
  return [
    {
      id: 'home',
      headline: 'A home with room in it',
      line: `Every household gets ${int(f.privateSqft)} sq ft of its own. That is ${shareSqft(d.privatePerPerson)} sq ft per person: ${shareSqft(d.each(3))} each for a family of three, all ${int(f.privateSqft)} if you live alone. The average American has ${int(f.today.avgSqftPerPerson)} today.`,
      number: int(f.privateSqft), unit: 'sq ft per household',
      sourceKey: 'presets.SCENARIOS.hh.privateSqft; presets.US; today.home',
    },
    {
      id: 'shared',
      headline: 'More rooms downstairs',
      line: `Each building adds ${int(f.sharedSqft)} sq ft per household of shared rooms: kitchens and dining halls, workshops, baths, gardens under cover, places for children to play.`,
      number: int(f.sharedSqft), unit: 'sq ft per household, shared',
      sourceKey: 'presets.SCENARIOS.hh.sharedSqft; HOMES_SPEC.md',
    },
    {
      id: 'parks',
      headline: 'A park down the street',
      line: walk != null
        ? `${percent(parkShare)} of the city is park. About ${percent(walk)} of homes here are within a ${int(f.walkM)} m walk of one; Madrid, the model for the parks, manages ${percent(f.parkAccessTarget)}.`
        : `${percent(parkShare)} of the city is park, from pocket gardens to forests, sized and spaced like Madrid's, where ${percent(f.parkAccessTarget)} of people live within a ${int(f.walkM)} m walk of green.`,
      number: walk != null ? percent(walk) : percent(parkShare), unit: walk != null ? `of homes within a ${int(f.walkM)} m walk of a park` : 'of the city is park',
      sourceKey: 'config.parks.share; madrid.access.within200mOf0_1ha; stats.total.greenAccess200mWalk',
    },
    {
      id: 'wonders',
      headline: 'Wonders hardly any city can afford',
      line: `${int(wonders)} ${plural(wonders, 'place', 'places')} of ${int(kinds)} ${plural(kinds, 'kind', 'kinds')}: safari parks, surf lagoons, hot-spring baths, gardens under glass${f.ski ? `, and a ski mountain the size of ${f.ski.name} built underground` : ''}. Each is sized from a real place.`,
      number: int(wonders), unit: plural(wonders, 'wonder', 'wonders'),
      sourceKey: 'attractions.ATTRACTIONS[].simCount; breckenridge.BRECK.stats',
    },
    {
      id: 'robots',
      headline: 'Robots do the chores',
      line: r
        ? `Cleaning, repairs, dishes and deliveries come to about ${nf1.format(r.choreHoursPerHomePerDay)} hours per household per day. Our middle estimate is one robot for every ${int(1 / r.perHomeUpkeep)} homes to do it. You cook when you feel like cooking.`
        : 'Cleaning, repairs, dishes and deliveries are done by robots. You cook when you feel like cooking.',
      number: r ? nf1.format(r.choreHoursPerHomePerDay) : '', unit: r ? 'hours of chores per household per day, done for you' : '',
      sourceKey: 'robots.HEADLINES.upkeep.central.hoursPerHouseholdDay; robots.HEADLINES.fleet.central.perHouseholdSteady',
    },
    {
      id: 'land',
      headline: 'The whole country on a sliver of it',
      line: `${cap(who)}, with homes, parks and wonders, on about ${landText(landKm2)}${regionText ? `: ${regionText}` : ''}. That is ${lower48} of the lower 48 states.`,
      number: lower48, unit: 'of the lower 48 states',
      sourceKey: 'growth.estimateDemand().totalLandKm2 or stats.total.landKm2; regions.US_TOTAL_SQMI less Alaska and Hawaii',
    },
  ];
}

// ---------------------------------------------------------------- share texts

/** Length of a post as the network counts it: a link (or the {link} placeholder) counts as
 *  LINK_LENGTH; characters outside the Latin, Greek and Cyrillic blocks and common punctuation count double. */
export function postLength(text, linkLength = LINK_LENGTH) {
  const noLinks = String(text).replace(/\{link\}|https?:\/\/\S+/g, '\u0000');
  let n = 0;
  for (const ch of noLinks) {
    if (ch === '\u0000') { n += linkLength; continue; }
    const c = ch.codePointAt(0);
    n += (c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247)) ? 1 : 2;
  }
  return n;
}
export const fitsPost = (text, limit = POST_LIMIT) => postLength(text) <= limit;
/** Placeholders still in a string, e.g. ["{link}"]. */
export const placeholders = (text) => String(text).match(/\{[a-zA-Z_]+\}|\$\{|undefined|NaN/g) || [];
/** Throw if a post is too long: a guard for anything the app is about to offer for sharing. */
export function assertPost(text, limit = POST_LIMIT) {
  const n = postLength(text);
  if (n > limit) throw new RangeError(`Post is ${n} characters, over the limit of ${limit}: ${text}`);
  return text;
}
/** The first candidate that fits; the last one is cut at a word and given "..." if none does. */
function fit(candidates, limit = POST_LIMIT) {
  for (const c of candidates) if (postLength(c) <= limit) return c;
  let last = candidates[candidates.length - 1];
  const tail = last.endsWith(LINK) ? ` ${LINK}` : '';
  let body = tail ? last.slice(0, -tail.length) : last;
  while (body.length > 1 && postLength(`${body}...${tail}`) > limit) body = body.slice(0, body.lastIndexOf(' ') > 0 ? body.lastIndexOf(' ') : body.length - 1);
  return `${body}...${tail}`;
}

/**
 * Twelve posts that stand on their own, built from the facts. Each is { id, hook, text } and
 * ends with {link}. Every one is checked against POST_LIMIT before it is returned.
 */
export function sharePosts(f) {
  const d = derive(f);
  const home = int(f.privateSqft), pp = shareSqft(d.privatePerPerson);
  const lower48 = percent(d.shareOfLower48), restText = restOf(d.shareOfLower48);
  const everyone = people(f.population);
  const r = f.robots, k = f.ski;
  const posts = [
    { id: 'home', hook: 'The home',
      text: `What if every household in America had ${aHome(f)}? That is ${pp} sq ft per person and ${bare(times(d.vsAvgHome))} the average home today. Live alone and all ${home} are yours. See where you would put it. ${LINK}` },
    { id: 'home-shares', hook: 'The home, per person',
      text: `A family of three: ${shareSqft(d.each(3))} sq ft each. A family of four: ${shareSqft(d.each(4))} each. On your own: ${home}. The average American has ${int(f.today.avgSqftPerPerson)} sq ft today. Here every household gets ${aHome(f)}, and you can walk through the floor plans. ${LINK}` },
    { id: 'downstairs', hook: 'The shared rooms',
      text: `Your home is ${home} sq ft. Downstairs there is another ${int(f.sharedSqft)} sq ft per household of shared rooms: restaurants, workshops, baths, gardens, parks for children. Three buildings, one for each stage of life, drawn as real floor plans. ${LINK}` },
    { id: 'land', hook: 'The land',
      text: `${cap(everyone)}. ${cap(aHome(f))} for every household. Parks on ${percent(f.parkShare)} of the city. It all fits on about ${landText(f.city.landKm2, { both: false })}, ${f.city.regionText}. That is ${lower48} of the lower 48. Drop a pin and watch it grow. ${LINK}` },
    { id: 'land-rest', hook: 'The land left over',
      text: `House the whole United States in homes ${times(d.vsNewHouse)} the size of a new house today and the city covers ${lower48} of the lower 48. The other ${restText} is left for everything else. You pick where the city goes. ${LINK}` },
    { id: 'parks', hook: 'The parks',
      text: `No single Central Park. Here ${percent(f.parkShare)} of the city is green, from pocket gardens to forest parks, sized and spaced like Madrid's, where ${percent(f.parkAccessTarget)} of people live within a ${int(f.walkM)} m walk of a park. Zoom in and find yours. ${LINK}` },
    { id: 'wonders', hook: 'The wonders',
      text: `This city has ${int(f.wonderPlaces)} wonders of ${int(f.wonderKinds)} kinds that hardly any city can afford today: safari parks, surf lagoons, hot-spring baths, gardens under glass, dark-sky parks. Each one is sized from a real place. Go and find them. ${LINK}` },
    k && { id: 'mountain', hook: 'The underground mountain',
      text: `One of the wonders is a ski mountain the size of ${k.name}: ${int(k.acres)} acres, ${int(k.verticalFt)} ft from top to bottom, built underground and open all year. Only the entrance takes up land. The city has ${int(k.inCity)}. Open one and look inside. ${LINK}` },
    r && { id: 'robots-chores', hook: 'Robots doing the chores',
      text: `Who cleans ${home} sq ft? Not you. Our middle estimate is ${nf1.format(r.choreHoursPerHomePerDay)} hours of cleaning, repairs, dishes and deliveries per household per day, done by about one robot for every ${int(1 / r.perHomeUpkeep)} homes. The sums and their weak spots are written down. ${LINK}` },
    r && { id: 'robots-build', hook: 'Robots building it',
      text: `Building ${aHome(f)} for every US household is about ${nf1.format(r.buildHours / 1e12)} trillion hours of work, some ${int(r.buildYearsOfAllUsWork)} years of all the paid work done in the US. Or about ${count(sig(r.buildFleet20, 2))} robots working for 20 years. We show the sums, shaky ones included. ${LINK}` },
    { id: 'coastline', hook: 'Pick your coastline',
      text: `Pick your coastline. Big Sur, Puget Sound, Amalfi, Cape Town, Rio. Drop a pin anywhere on Earth and a garden city for ${everyone} grows toward the water and the views, on the real terrain. Where would you put everyone? ${LINK}` },
    f.split
      ? { id: 'split', hook: 'Share the country out',
        text: `You do not have to choose one place. Drop up to ${int(f.maxPins)} pins and share the country out: ${f.split.names.map((n, i) => `${percent(f.split.shares[i])} at ${n}`).join(', ')}. Every household still gets ${aHome(f)}. ${LINK}` }
      : { id: 'split', hook: 'Share the country out',
        text: `You do not have to choose one place. Drop up to ${int(f.maxPins)} pins and share the country out between coasts, lakes and mountains. Every household still gets ${aHome(f)}. ${LINK}` },
  ].filter(Boolean);
  for (const p of posts) assertPost(p.text);
  return posts;
}

export const SHARE_VARIANTS = ['city', 'home', 'land', 'parks', 'wonders', 'short'];

/**
 * A post about the city on screen. Pure: everything comes from `cityStats`.
 *
 *   cityStats = {
 *     people,                 // people housed
 *     places: ['Big Sur'],    // pin names, in order
 *     landKm2,                // city land
 *     regionText,             // "a little larger than Connecticut", from compareArea().text
 *     home: { per: 'household', privateSqft, sharedSqft, peoplePerHousehold }
 *        or { per: 'person', sqft },
 *     usPopulation,           // optional: when `people` matches it, the post says "the whole US"
 *     lower48Sqmi,            // optional: adds the share of the lower 48
 *     parkShare, greenAccess200mWalk, wonders, wonderKinds,   // optional, for those variants
 *     cities,                 // optional: number of separate cities
 *     link,                   // optional: the real link; without it the text keeps {link}
 *   }
 *
 * Tries the fullest wording first and falls back to shorter ones until the post fits.
 */
export function shareText(cityStats, variant = 'city') {
  const c = cityStats || {};
  const link = c.link || LINK;
  const whole = c.usPopulation > 0 && Math.abs(c.people - c.usPopulation) <= 0.005 * c.usPopulation;
  const who = whole ? `the whole US, ${people(c.people)},` : people(c.people);
  const names = (c.places || []).filter(Boolean);
  const place = placeList(names);
  const at = !place ? '' : names.length > 3 ? ` across ${place}` : names.length > 1 ? ` between ${place}` : ` at ${place}`;
  const landShort = `about ${landText(c.landKm2, { both: false })}`, landBoth = `about ${landText(c.landKm2)}`;
  const region = c.regionText ? `, ${c.regionText}` : '';
  const share48 = c.lower48Sqmi > 0 ? percent(c.landKm2 / KM2_PER_SQMI / c.lower48Sqmi) : '';
  const h = c.home || {};
  const perHome = h.per === 'household';
  const gets = perHome
    ? `Every household gets a ${int(h.privateSqft)} sq ft home`
    : `Everyone gets ${int(h.sqft)} sq ft of floor`;
  const pp = perHome && h.peoplePerHousehold > 0 ? `${shareSqft(h.privateSqft / h.peoplePerHousehold)} sq ft per person` : '';
  const ask = 'Where would you put everyone?';
  const end = ` ${link}`;
  let candidates;
  switch (variant) {
    case 'home':
      candidates = [
        `${gets}${pp ? `, ${pp}` : ''}${perHome && h.sharedSqft ? `, plus ${int(h.sharedSqft)} sq ft of shared rooms downstairs` : ''}. I put ${who}${at} and they all fit on ${landShort}${region}.${end}`,
        `${gets}${pp ? `, ${pp}` : ''}. I put ${who}${at} and they all fit on ${landShort}.${end}`,
        `${gets}. ${cap(people(c.people))} fit on ${landShort}.${end}`,
      ];
      break;
    case 'land':
      candidates = [
        `${cap(people(c.people))}${at} take up ${landBoth}${region}.${share48 ? ` That is ${share48} of the lower 48.` : ''} ${gets}. ${ask}${end}`,
        `${cap(people(c.people))}${at} take up ${landShort}${region}. ${gets}.${end}`,
        `${cap(people(c.people))} on ${landShort}${region}. ${gets}.${end}`,
      ];
      break;
    case 'parks': {
      const walk = c.greenAccess200mWalk != null ? ` About ${percent(c.greenAccess200mWalk)} of homes are within a 200 m walk of one.` : '';
      const share = c.parkShare != null ? `${percent(c.parkShare)} of my city${at} is park.` : `My city${at} is full of parks.`;
      candidates = [
        `${share}${walk} ${cap(people(c.people))} live here on ${landShort}${region}. ${gets}.${end}`,
        `${share}${walk} ${cap(people(c.people))} live here. ${gets}.${end}`,
        `${share} ${cap(people(c.people))} live here.${end}`,
      ];
      break;
    }
    case 'wonders': {
      const n = c.wonders || 0, kinds = c.wonderKinds || 0;
      const w = `My city${at} has ${int(n)} ${plural(n, 'wonder', 'wonders')}${kinds ? ` of ${int(kinds)} ${plural(kinds, 'kind', 'kinds')}` : ''}`;
      candidates = [
        `${w}, from surf lagoons to a ski mountain underground. ${cap(people(c.people))} live here on ${landShort}${region}. ${gets}.${end}`,
        `${w}. ${cap(people(c.people))} live here on ${landShort}. ${gets}.${end}`,
        `${w}. ${cap(people(c.people))} live here.${end}`,
      ];
      break;
    }
    case 'short':
      candidates = [
        `${cap(people(c.people))}${at}, on ${landShort}${region}. ${gets}.${end}`,
        `${cap(people(c.people))} on ${landShort}. ${gets}.${end}`,
      ];
      break;
    case 'city':
    default: {
      const nCities = c.cities > 1 ? ` in ${int(c.cities)} ${plural(c.cities, 'city', 'cities')}` : '';
      candidates = [
        `I put ${who}${at}${nCities}: ${landBoth}${region}. ${gets}${pp ? `, ${pp}` : ''}. ${ask}${end}`,
        `I put ${who}${at}: ${landShort}${region}. ${gets}${pp ? `, ${pp}` : ''}. ${ask}${end}`,
        `I put ${who}${at}: ${landShort}${region}. ${gets}. ${ask}${end}`,
        `I put ${people(c.people)}${at} on ${landShort}${region}. ${gets}.${end}`,
        `${cap(people(c.people))} on ${landShort}${region}. ${gets}.${end}`,
        `${cap(people(c.people))} on ${landShort}. ${gets}.${end}`,
      ];
    }
  }
  return fit(candidates);
}

// ---------------------------------------------------------------- interface strings

const acres = (sqft) => nf1.format(sqft / 43560);
const sqmi = (km2) => km2 / KM2_PER_SQMI;
const miles = (km) => km / 1.609344;

/**
 * Every interface string by key. A value is a string, or a function of one params object.
 * Numbers arrive in params; nothing here knows a figure. The copy deck maps each key to the
 * string it replaces and the place it appears.
 */
export const LABELS = {
  // ---- page head
  'meta.title': (p) => `${p.name}: ${int(p.privateSqft)} sq ft for every household, in one garden city`,
  'meta.description': (p) => `Every household in America gets a ${int(p.privateSqft)} sq ft home, ${shareSqft(p.privatePerPerson)} sq ft per person. Drop a pin anywhere on Earth and see the whole country fit in one garden city.`,
  'meta.ogTitle': (p) => `A ${int(p.privateSqft)} sq ft home for every household`,
  'meta.ogDescription': (p) => `${cap(people(p.population))} in one garden city, on land ${p.regionText}. Drop a pin and see everyone fit.`,

  // ---- panel head
  'brand': (p) => p.name,
  'skip': 'Skip to controls',
  'panel.aria': 'City controls',
  'panel.hide': 'Hide controls',
  'panel.show': 'Show controls',
  'theme.aria': 'Time of day',
  'theme.day': 'Day',
  'theme.night': 'Night',
  'theme.dayOn': 'Daylight.',
  'theme.nightOn': 'Night.',
  'lede': (p) => `Every household gets a ${int(p.privateSqft)} sq ft home. Pick the best place on Earth and see the whole country fit there.`,

  // ---- empty state
  'empty.title': (p) => `A ${int(p.privateSqft)} sq ft home for every household`,
  'empty.text': (p) => `That is ${shareSqft(p.privatePerPerson)} sq ft per person and ${bare(times(p.vsAvgHome))} the average American home today. Pick the place you love most and see all ${people(p.population)} fit there.`,
  'empty.drop': 'Drop a pin',
  'empty.preset': (p) => `Try ${p.place}`,

  // ---- pins
  'pins.title': 'Where to build',
  'pins.count': (p) => `${int(p.n)} of ${int(p.max)}`,
  'pins.empty': 'Pick a place you love. Click the map, or start from one below.',
  'pins.drop': 'Drop a pin',
  'pins.add': 'Add another place',
  'pins.dropHint': 'Click anywhere on the map to place the pin. Or focus the map and press Enter to drop it in the middle. Escape cancels.',
  'pins.help': (p) => `Add up to ${int(p.max)} pins to share the country between places. Pins close together grow into one city.`,
  'pins.max': (p) => `That is all ${int(p.max)} pins. Remove one to add another.`,
  'pins.added': (p) => `${p.name} added at ${p.where}.`,
  'pins.removed': (p) => `${p.name} removed.`,
  'pins.busy': 'The city is still growing. Wait for it, or stop it first.',
  'pins.placing': 'Click the map to place a pin. Escape cancels.',
  'pins.cancelled': 'No pin placed.',
  'pins.nameAria': (p) => `Name of pin ${int(p.n)}`,
  'pins.locateAria': (p) => `Show ${p.name} on the map`,
  'pins.locate': 'Show on the map',
  'pins.removeAria': (p) => `Remove ${p.name}`,
  'pins.remove': 'Remove this pin',
  'pins.share': 'Share of the people',
  'pins.tooltip': (p) => `${people(p.people)}, ${p.regionText}`,

  // ---- atlas (presets)
  'atlas.title': 'Start from a place',
  'atlas.us': 'Across North America',
  'atlas.split': 'Share the country out',
  'atlas.world': 'Anywhere on Earth',
  'atlas.loaded': (p) => `${p.name} loaded.`,

  // ---- what everyone gets (was: the scenario)
  'offer.title': 'What everyone gets',
  'offer.home': 'The home',
  'offer.chip.household': (p) => `A ${int(p.privateSqft)} sq ft home per household`,
  'offer.chip.householdSub': (p) => `plus ${int(p.sharedSqft)} sq ft of shared rooms downstairs`,
  'offer.chip.person': (p) => `${int(p.sqft)} sq ft per person`,
  'offer.chip.personSub': 'all floor space, halls and lifts included',
  'offer.chip.custom': 'Your own figure',
  'offer.chip.customSub': 'sq ft per person, halls and lifts included',
  'offer.custom': 'Square feet per person',
  'offer.note.household': (p) => `${count(p.households)} households, ${nf2.format(p.peoplePerHousehold)} people each. Every one gets a ${int(p.privateSqft)} sq ft home, which is ${shareSqft(p.privateSqft / p.peoplePerHousehold)} sq ft per person, plus ${int(p.sharedSqft)} sq ft of shared rooms.`,
  'offer.note.householdScaled': (p) => `${count(p.households)} households for your population, ${nf2.format(p.peoplePerHousehold)} people each. Every one gets a ${int(p.privateSqft)} sq ft home, which is ${shareSqft(p.privateSqft / p.peoplePerHousehold)} sq ft per person, plus ${int(p.sharedSqft)} sq ft of shared rooms.`,
  'offer.note.homesLink': 'Walk through the homes',
  'offer.note.householdsLink': 'Census Bureau count',
  'offer.note.built': (p) => `Lifts, stairs and structure add about ${percent(p.allowance - 1)}, so the buildings come to about ${int(Math.round((p.builtPerHousehold) / 10) * 10)} sq ft per household.`,
  'offer.note.person.4500': (p) => `The whole ${int(p.sqft)} sq ft for each person instead of each household, halls, lifts and stairs included.`,
  'offer.note.person.1500': (p) => `A smaller budget, to see how little land it takes: ${int(p.sqft)} sq ft per person, halls, lifts and stairs included.`,
  'offer.note.person.custom': (p) => `${int(p.sqft)} sq ft of floor for every person, halls, lifts and stairs included.`,
  'offer.people': 'People',
  'offer.peopleReset': 'Back to the US',
  'offer.height': 'How tall to build',
  'offer.heightOut': (p) => `${int(p.floors)} ${plural(p.floors, 'floor', 'floors')} on average`,
  'offer.heightNote': 'Build twice as tall and the towers need half the land.',
  'offer.parks': 'How much of the city is park',
  'offer.parksOut': (p) => `${int(p.percent)}%`,
  'offer.parksNote.default': (p) => `${int(p.default)}% is Madrid's share, with room for forest parks.`,
  'offer.parksNote.changed': (p) => `Madrid's share is ${int(p.default)}%.`,
  'offer.parkKinds': 'Kinds of park',
  'offer.mix.reference': 'Like Madrid',
  'offer.mix.reference.note': 'The measured spread of sizes: a forest park, a few large parks, many small ones.',
  'offer.mix.small': 'Many small parks',
  'offer.mix.small.note': 'Pocket gardens and neighborhood parks on every block; no forest park.',
  'offer.mix.grand': 'Few grand parks',
  'offer.mix.grand.note': 'Most of the green in forest parks and large urban parks.',
  'offer.mix.greenway': 'Greenway city',
  'offer.mix.greenway.note': 'Green threaded along streams and the shore, with smaller parks between.',
  'offer.mix.custom': 'Your own mix',
  'offer.mix.customSub': 'set under Fine tuning',
  'offer.mix.customNote': 'Your own split of the park land between sizes.',
  'offer.seed': 'City number',
  'offer.seedAside': 'Same choices, a different city',
  'offer.reroll': 'Grow another',
  'offer.rerolled': (p) => `City number ${int(p.seed)}.`,
  'offer.liveNote': 'Change the parks or the city number and the city regrows on the spot.',
  'offer.estimate.household': (p) => `${count(p.households)} households fit in about ${count(sig(p.towers, 2))} towers on ${int(sqmi(p.landKm2))} sq mi (${int(p.landKm2)} km²).`,
  'offer.estimate.person': (p) => `${people(p.people)} fit in about ${count(sig(p.towers, 2))} towers on ${int(sqmi(p.landKm2))} sq mi (${int(p.landKm2)} km²).`,

  // ---- fine tuning (was: advanced)
  'tune.title': 'Fine tuning',
  'tune.parkSizes': 'Park land by size',
  'tune.parkSizesNote': 'Shares of all the park land. They are rebalanced to add up to 100%.',
  'tune.skyline': 'Skyline',
  'tune.skylineNote': 'How far the tallest buildings rise above the rest. The homes are the same size either way.',
  'tune.skyline.gentle': 'Gentle: the tallest about twice the average',
  'tune.skyline.varied': 'Varied: up to four times the average',
  'tune.skyline.dramatic': (p) => `Dramatic: a few very tall towers, up to ${int(p.maxFloors)} floors`,
  'tune.wonders': 'Wonders',
  'tune.wonders.none': 'None',
  'tune.wonders.reference': 'The full set',
  'tune.wonders.double': 'Twice as many',
  'tune.ground': 'Ground around each tower',
  'tune.groundOut': (p) => `${int(p.sqft)} sq ft`,
  'tune.groundNote': (p) => `Each tower's own ground, gardens and lanes included: ${acres(p.sqft)} acres. We start from ${int(p.defaultSqft)} sq ft.`,
  'tune.structure': 'Lifts, stairs and structure',
  'tune.structureOut': (p) => `${int((p.allowance - 1) * 100)}%`,
  'tune.structureNote': (p) => `Extra floor on top of every home and shared room. The three home designs came to about ${percent(p.defaultAllowance - 1)}.`,
  'reach.title': 'What the city reaches for',
  'reach.water': 'The water',
  'reach.views': 'Mountain views',
  'reach.ignore': 'Ignore',
  'reach.gentle': 'Gentle',
  'reach.strong': 'Strong',
  'reach.fierce': 'Fierce',
  'display.title': 'Display',
  'display.opacity': 'City opacity',

  // ---- grow button and progress
  'grow.first': 'Grow the city',
  'grow.again': 'Grow it again',
  'grow.stale': 'You changed something. Grow it again to see it.',
  'grow.cancel': 'Stop',
  'grow.cancelled': 'Stopped.',
  'grow.ready': 'The city is ready. Zoom in to see the homes and gardens.',
  'grow.regrown': 'The city has regrown.',
  'progress.title': (p) => `Growing ${p.name}`,
  'progress.titleMany': (p) => `City ${int(p.k)} of ${int(p.n)}: ${p.name}`,
  'progress.aria': 'How far along the city is',
  'progress.retry': (p) => `The city outgrew the map, so we are fetching more land (try ${int(p.attempt)} of ${int(p.max)}).`,
  'progress.tilesMissing': (p) => `${int(p.n)} map ${plural(p.n, 'tile', 'tiles')} missing`,
  'phase.tiles': 'Fetching the terrain',
  'phase.tilesOffline': 'Shaping practice terrain',
  'phase.analyzing': 'Finding the water and the views',
  'phase.grow': 'Growing the city',
  'phase.render': 'Drawing the city',
  'phase.desirability': 'Finding the best ground',
  'phase.claim': 'Spreading out',
  'phase.parks': 'Laying out parks',
  'phase.attractions': 'Placing the wonders',
  'phase.heights': 'Raising towers',
  'phase.roads': 'Tracing streets',
  'phase.districts': 'Naming neighborhoods',
  'phase.done': 'Finishing up',

  // ---- errors
  'error.title': 'The city could not be grown.',
  'error.network': 'This network may be blocking the map data. You can still try the offline demo.',
  'error.networkLink': 'the offline demo',
  'error.browser': 'This browser cannot grow the city. Try a current version of Chrome, Firefox or Safari.',
  'error.failed': 'Something went wrong while the city was growing. Try again.',
  'error.crashed': 'The city stopped growing unexpectedly. Try again.',
  'error.tiles': (p) => `Only ${int(p.got)} of ${int(p.total)} map tiles arrived, too few to grow a city. Check your connection and try again.`,
  'error.relief': 'The map is not loading. This network may be blocking the terrain data. The offline demo still works.',
  'error.mapLibrary': 'The map did not load. Check your connection and reload the page.',
  'map.aria': 'Map. Click to drop a pin. Close up, click a building to look inside. Arrow keys move the map.',
  'map.offlineCredit': 'Practice terrain (offline demo)',
  'credits': 'Relief map drawn from AWS Terrain Tiles (Mapzen / Tilezen elevation data). No imagery or place names. Built with Leaflet.',

  // ---- the stats card
  'stats.headline': (p) => (p.everyone ? `Everyone fits, on land ${p.regionText}.` : `${cap(p.regionText)}.`),
  'stats.sub.one': 'One city, grown from one pin.',
  'stats.sub.merged': (p) => `One city: your ${int(p.pins)} pins grew into each other.`,
  'stats.sub.many': (p) => `${int(p.cities)} ${plural(p.cities, 'city', 'cities')}${p.merged ? ', some grown together,' : ''} on ${int(sqmi(p.landKm2))} sq mi (${int(p.landKm2)} km²) in all.`,
  'stat.home': 'Every household gets',
  'stat.home.value': (p) => `${int(p.privateSqft)} sq ft`,
  'stat.home.sub': (p) => `${shareSqft(p.privateSqft / p.peoplePerHousehold)} per person, plus ${int(p.sharedSqft)} shared`,
  'stat.homePerson': 'Everyone gets',
  'stat.homePerson.value': (p) => `${int(p.sqft)} sq ft`,
  'stat.homePerson.sub': 'of floor, halls and lifts included',
  'stat.people': 'People at home',
  'stat.people.all': 'Everyone',
  'stat.people.some': (p) => `${nf1.format(p.percent)}% of everyone`,
  'stat.floor': 'All the floor space',
  'stat.floor.value': (p) => (p.sqft >= 1e12 ? `${nf2.format(p.sqft / 1e12)} trillion sq ft` : `${int(p.sqft / 1e9)} billion sq ft`),
  'stat.floor.subHousehold': (p) => `${count(p.households)} homes and their shared rooms, plus ${percent(p.allowance - 1)} for lifts and stairs`,
  'stat.floor.subPerson': (p) => `${int(p.sqft)} sq ft per person, lifts and stairs included`,
  'stat.towers': 'Towers',
  'stat.towers.sub': (p) => `about ${int(p.homesPerTower)} ${plural(p.homesPerTower, 'home', 'homes')} in each`,
  'stat.towers.subPerson': (p) => `about ${int(p.peoplePerTower)} people in each`,
  'stat.land': 'Land for everyone',
  'stat.land.value': (p) => `${int(sqmi(p.landKm2))} sq mi`,
  'stat.land.sub': (p) => `${int(p.landKm2)} km²${p.lower48Sqmi > 0 ? `, ${percent(sqmi(p.landKm2) / p.lower48Sqmi)} of the lower 48` : ''}`,
  'stat.height': 'How tall',
  'stat.height.value': (p) => `${int(p.mean)} ${plural(p.mean, 'floor', 'floors')}`,
  'stat.height.sub': (p) => `on average; the tallest has ${int(p.max)}`,
  'stat.parks': 'Parks',
  'stat.parks.value': (p) => `${percent(p.share)} of the city`,
  'stat.parks.sub': (p) => `${int(sqmi(p.parkKm2))} sq mi of green (${int(p.parkKm2)} km²)`,
  'stat.access': (p) => `A park within a ${int(p.walkM)} m walk`,
  'stat.access.value': (p) => `about ${percent(p.walk)} of homes`,
  'stat.access.sub': (p) => `Madrid manages ${percent(p.target)}${p.straight != null ? `. In a straight line: about ${percent(p.straight)}` : ''}`,
  'stat.accessStraight': (p) => `A park within ${int(p.walkM)} m`,
  'stat.accessStraight.value': (p) => `about ${percent(p.straight)} of homes`,
  'stat.accessStraight.sub': (p) => `in a straight line; on foot, Madrid manages ${percent(p.target)}`,
  'stat.trees': 'Street trees',
  'stat.trees.value': (p) => `about ${compact(p.trees)}`,
  'stat.trees.sub': (p) => `${int(p.perKm2)} per km², as on Madrid's streets`,
  'stat.wonders': 'Wonders',
  'stat.wonders.value': (p) => int(p.places),
  'stat.wonders.sub': (p) => `on ${int(sqmi(p.km2))} sq mi (${int(p.km2)} km²), on top of the parks`,
  'stat.waterfront': 'Waterfront walks',
  'stat.waterfront.value': (p) => `${int(miles(p.km))} mi`,
  'stat.waterfront.sub': (p) => `of promenade (${int(p.km)} km)`,
  'stats.tradeoff': 'Build taller, use less land',
  'stats.tradeoffNote.less': (p) => `The same homes at other heights. At ${int(p.floors)} floors the city takes ${int(p.ratio * 100)}% of the land of a ${int(p.otherFloors)}-floor city.`,
  'stats.tradeoffNote.more': (p) => `The same homes at other heights. At ${int(p.floors)} floors the city takes ${nf1.format(p.ratio)} times the land of a ${int(p.otherFloors)}-floor city.`,
  'stats.tradeoffRow': (p) => `${int(p.floors)} floors`,
  'stats.parksBySize': 'Parks, from pocket gardens to forests',
  'stats.parks.kind': 'Kind',
  'stats.parks.count': 'How many',
  'stats.parks.land': 'Land',
  'stats.parksNote': (p) => `No single central park. ${int(p.percent)}% of the city is green, spread through every neighborhood. The sizes follow Madrid, where a pocket garden or neighborhood park turns up about every ${int(p.spacingM)} m and ${percent(p.target)} of people live within a ${int(p.walkM)} m walk of green. Change the share or the kinds of park and the city regrows.`,
  'stats.parksNoteLink': 'Read the research',
  'park.pocket': 'Pocket gardens',
  'park.neighborhood': 'Neighborhood parks',
  'park.district': 'District parks',
  'park.urban': 'Large urban parks',
  'park.metropolitan': 'Forest parks',
  'park.linear': 'Greenways and promenades',
  'park.greenway': 'Stream greenways',
  'park.promenade': 'Waterfront promenades',
  'stats.byPin': 'City by city',
  'stats.pinAria': (p) => `Fly to downtown ${p.name}`,
  'stats.pinNums': (p) => `${people(p.people)} · ${int(sqmi(p.landKm2))} sq mi · ${int(p.share * 100)}%`,
  'stats.walk': 'Walk around',
  'stats.downtown': 'Fly to downtown',
  'stats.warn.unmet': (p) => `${cap(people(p.people))} did not fit here. The buildable land ran out: too steep, too high or under water. Try another spot, build taller, or choose smaller homes.`,
  'stats.warn.tiles': (p) => `${int(p.n)} map ${plural(p.n, 'tile', 'tiles')} did not load, so the city left ${plural(p.n, 'that area', 'those areas')} alone.`,
  'stats.meta.household': (p) => `${count(p.households)} households, ${int(p.sqft)} sq ft each plus ${percent(p.allowance - 1)} for lifts and stairs. Towers average ${int(p.floors)} floors. City number ${int(p.seed)}. Grown in ${nf1.format(p.seconds)} s.`,
  'stats.meta.person': (p) => `${cap(people(p.people))}, ${int(p.sqft)} sq ft each, lifts and stairs included. Towers average ${int(p.floors)} floors. City number ${int(p.seed)}. Grown in ${nf1.format(p.seconds)} s.`,
  'stats.summary.household': (p) => `${cap(people(p.people))}, every household in a ${int(p.privateSqft)} sq ft home, on land ${p.regionText}.`,
  'stats.summary.person': (p) => `${cap(people(p.people))} on ${int(sqmi(p.landKm2))} sq mi, ${p.regionText}.`,

  // ---- wonders (was: grand recreation)
  'wonders.title': 'Wonders',
  'wonders.hideAll': 'Hide all',
  'wonders.showAll': 'Show all',
  'wonders.note': (p) => `${int(p.places)} ${plural(p.places, 'wonder', 'wonders')} of ${int(p.kinds)} ${plural(p.kinds, 'kind', 'kinds')}, on ${int(sqmi(p.km2))} sq mi. Hardly any city can afford one of these today. Pick a kind to show or hide it.`,
  'wonders.inCity': ' in this city',
  'wonder.size': 'Size',
  'wonder.sizeUnderground': 'Land at the surface',
  'wonder.inCity': 'In this city',
  'wonder.inCitySub': (p) => plural(p.n, 'place like this', 'places like this'),
  'wonder.underground': (p) => `Only the entrance and base village take up land; the slopes are below ground. This city has ${int(p.n)}. About ${int(p.toMatch)} this size would cover every ski visit in the US today.`,
  'wonder.real': 'Real places like it',
  'wonder.noArea': 'size not published',
  'wonder.visitors': (p) => `${count(p.visitors)} visitors a year`,
  'wonder.why': 'Why we do not have this now',
  'wonder.today': (p) => `The nearest thing in the US today: ${int(p.count)}`,
  'wonder.todayNone': 'We found no national count of places like this.',
  'wonder.open': 'Open the mountain',
  'wonder.fly': 'Fly here',
  'wonder.close': 'Close',
  'wonder.announce': (p) => `${p.name}, ${p.kind}.`,
  'mountain.title': 'The mountain',
  'mountain.full': 'Full screen',
  'mountain.exitFull': 'Exit full screen',
  'mountain.close': 'Close the mountain',
  'mountain.notBuilt': 'The mountain is not open in this copy of the site yet.',
  'mountain.failed': 'The mountain would not open. Try again.',

  // ---- one building
  'building.eyebrow': 'One building',
  'building.grownFrom': (p) => `Grown from ${p.pin}.`,
  'building.height': 'Height',
  'building.height.value': (p) => `${int(p.floors)} ${plural(p.floors, 'floor', 'floors')}`,
  'building.height.sub': (p) => `${int(p.m)} m · ${int(p.m * 3.28084)} ft`,
  'building.homes': 'Homes',
  'building.homes.value': (p) => `${int(p.households)} ${plural(p.households, 'home', 'homes')}`,
  'building.homes.sub': (p) => `about ${int(p.people)} ${plural(p.people, 'person', 'people')}`,
  'building.inside': 'Inside',
  'building.inside.value': (p) => `${int(p.sqft)} sq ft over ${int(p.floors)} ${plural(p.floors, 'floor', 'floors')}`,
  'building.inside.subHousehold': (p) => `each home ${int(p.privateSqft)} sq ft, plus ${int(p.sharedSqft)} sq ft of shared rooms; lifts and stairs on top`,
  'building.inside.subPerson': (p) => `${int(p.sqftPerPerson)} sq ft a person, lifts and stairs included`,
  'building.ground': 'On the ground',
  'building.ground.value': (p) => `${int(p.floorSqft)} sq ft per floor`,
  'building.ground.sub': (p) => `${int(p.floorM2)} m², standing in about ${acres(p.groundSqft)} acres of garden and lanes`,
  'building.downstairs': 'Downstairs',
  'building.builtOf': 'Built of',
  'building.around': 'Around it',
  'building.neighborhood': 'Neighborhood',
  'building.unnamed': 'Not named yet',
  'building.park': 'Nearest large park',
  'building.noPark': 'None named nearby',
  'building.water': 'To the water',
  'building.elevation': 'Elevation',
  'building.block': (p) => `The block around it: about ${int(p.towers)} ${plural(p.towers, 'tower', 'towers')}, ${int(p.floors)} floors on average, ${people(p.people)}, in one ${int(p.cellM)} m square of the map.`,
  'building.plans': 'The outside is a sketch.',
  'building.plansLink': 'Walk through the floor plans of homes like these',
  'building.announce': (p) => `${p.kind}, ${int(p.floors)} floors, ${int(p.households)} ${plural(p.households, 'home', 'homes')}.`,
  'form.terraced': 'Terraced tower',
  'form.terraced.blurb': 'Steps back as it rises; every setback is a planted terrace.',
  'form.podium': 'Slender tower on a garden base',
  'form.podium.blurb': 'A tall, slim tower above a broad base with a roof garden.',
  'form.court': 'Low courtyard block',
  'form.court.blurb': 'A long low block, often with a wing around a shared court.',
  'form.round': 'Round tower',
  'form.round.blurb': 'A drum of homes with a ring of balconies.',

  // ---- a patch of the map
  'cell.water': 'Open water',
  'cell.depth': (p) => `${int(p.m)} m deep`,
  'cell.outside': 'Outside the city',
  'cell.block': 'A block of towers and gardens',
  'cell.park': 'Park',
  'cell.promenade': 'Waterfront promenade',
  'cell.bridge': 'Bridge',
  'cell.wonder': 'Wonder grounds',
  'cell.city': 'City',
  'cell.grownFrom': (p) => ` · grown from ${p.pin}`,
  'cell.height': 'Average height',
  'cell.towers': 'Towers here',
  'cell.people': 'People here',
  'cell.pocket': 'Pocket parks',
  'cell.pocket.value': (p) => `${percent(p.share)} of the block`,
  'cell.water.label': 'To the water',
  'cell.onWater': 'On the water',
  'cell.note.close': (p) => `This is one ${int(p.m)} m square of the city, not one building. Click a building to look inside.`,
  'cell.note.far': (p) => `This is one ${int(p.m)} m square of the city, not one building. Zoom in and click a building to look inside.`,

  // ---- hints
  'hint.zoom': 'Zoom in to see every building.',
  'hint.walk': 'Walk around',
  'hint.downtown': 'Downtown from above',
  'hint.street': 'Street level. Drag or use the arrow keys to walk around. Click a building to look inside.',

  // ---- share
  'share.button': 'Share this city',
  'share.copy': 'Copy the text',
  'share.copied': 'Copied.',
  'share.post': 'Post it',
  'share.count': (p) => `${int(p.n)} of ${int(p.limit)} characters`,
  'share.variant.city': 'The city',
  'share.variant.home': 'The home',
  'share.variant.land': 'The land',
  'share.variant.parks': 'The parks',
  'share.variant.wonders': 'The wonders',
  'share.variant.short': 'Short',

  // ---- look inside one building (src/plangen/explorer.js; the button on the building card)
  'look.open': 'Look inside',
  'look.openAria': (p) => `Look inside this ${p.kind.toLowerCase()}: every floor, drawn room by room`,
  'look.loading': 'Opening the building',
  'look.preview': 'Preview',
  'look.previewNote': 'Drawn room by room for this building alone. The layouts are still being reviewed.',
  'look.eyebrow': 'Inside one building',
  'look.where': (p) => `${p.district} · building ${p.id}`,
  'look.whereFrom': (p) => `${p.district} · grown from ${p.pin} · building ${p.id}`,
  'look.back': 'Back to the map',
  'look.copy': 'Copy link',
  'look.copied': 'Link copied',
  'look.dialog': (p) => `Inside the ${p.kind.toLowerCase()}`,
  'look.stat.floors': 'Floors',
  'look.stat.homes': 'Homes',
  'look.stat.people': 'People',
  'look.stat.height': (p) => `${int(p.m)} m · ${int(p.m * 3.28084)} ft`,
  'look.stat.homesSub': (p) => `${int(p.homes)} drawn inside`,
  'look.stat.peopleSub': (p) => `${int(p.residents)} drawn inside`,
  'look.drawing': 'Drawing every floor of this building',
  'look.drawingSub': 'Homes, shared rooms, stairs and furniture, checked against the same rules as the reference homes.',
  'look.notYet': 'Interior not drawn yet',
  'look.notYetText': 'This building could not be drawn room by room in time. Its numbers on the map still hold. Try again in a moment, or open another building.',
  'look.notYetLoad': 'The floor plans could not be loaded. Check your connection and try again.',
  'look.retry': 'Try again',
  'look.building': 'The building',
  'look.buildingHint': 'Pick a floor in the stack or slide through them. Click a home to open it.',
  'look.floorDown': 'Floor down',
  'look.floorUp': 'Floor up',
  'look.floorDownAria': 'Go down one floor',
  'look.floorUpAria': 'Go up one floor',
  'look.scrubAria': 'Floor to lift out of the stack',
  'look.turn': 'Turn',
  'look.turnAria': 'Turn the building a quarter',
  'look.rail': 'Floors, roof at the top',
  'look.level': (p) => `Level ${int(p.level)} of ${int(p.top)}: ${p.name}.`,
  'look.kind.ground': 'Ground',
  'look.kind.club': 'Shared rooms',
  'look.kind.home': 'Homes',
  'look.kind.roof': 'Roof',
  'look.kinds': 'Kind of floor',
  'look.floor': 'Floor plan',
  'look.floorHint': 'Click a home to open it.',
  'look.homes': 'Homes on this floor',
  'look.homeChip': (p) => `Home ${int(p.n)}: ${p.who}`,
  'look.home': 'Home',
  'look.homeTitle': (p) => `Home ${int(p.n)}: ${p.name}`,
  'look.homeWho': (p) => `${p.who}, ${int(p.people)} ${plural(p.people, 'person', 'people')}. ${sqftAndM2(p.privateSqft)} of home.`,
  'look.hh.single': 'One person',
  'look.hh.couple': 'A couple',
  'look.hh.family3': 'Family of 3',
  'look.hh.family4': 'Family of 4',
  'look.hh.family6': 'Family of 5 or 6',
  'look.good': 'Passes every livability test',
  'look.awkward': 'Valid, with something still being improved',
  'look.jump': 'Jump in',
  'look.dollhouse': 'Dollhouse',
  'look.walk': 'Walk',
  'look.view': 'View',
  'look.walkHint': 'Dollhouse: drag to turn, scroll to zoom. Walk: click the view, then use W A S D or the arrow keys, and drag to look round.',
  'look.noWebGL': 'This browser cannot show the walk-through. The plans above do not need it.',
  'look.walkFail': 'The walk-through could not start in this browser.',
  'look.match': (p) => `${int(p.floors)} floors, ${int(p.homes)} homes and ${int(p.residents)} residents, as on the map.`,
  'look.fewer': (p) => `The map counts ${int(p.cardHomes)} homes and about ${int(p.cardPeople)} people here; this drawing fits ${int(p.homes)} homes and ${int(p.residents)} residents on the same ${int(p.floors)} floors. The map allows ${int(p.mapSqft)} sq ft of building per home; drawn room by room, the lobby, stairs, lifts and corridors take more, about ${int(p.planSqft)} sq ft.`,
  'look.more': (p) => `The map counts ${int(p.cardHomes)} homes and about ${int(p.cardPeople)} people here; this drawing fits ${int(p.homes)} homes and ${int(p.residents)} residents on the same ${int(p.floors)} floors. At ${int(p.sqftPerPerson)} sq ft a person the map gives a household more room than a ${int(p.privateSqft)} sq ft home and its share of the shared rooms, so the drawing holds more homes.`,
  'look.stack': (p) => `${int(p.homesPerFloor)} homes a floor on ${int(p.homeFloors)} floors; the ${int(p.clubFloors + 1)} floors below hold the shared rooms.`,

  // ---- about the numbers
  'about.title': 'About the numbers',
  'about.intro': 'Every number here comes from a named source or from arithmetic you can check. Where a number is an estimate we say "about", and this section says how it was made.',
  'about.home': 'The home.',
  'about.homeText': (p) => `Every household gets ${sqftAndM2(p.privateSqft)} of private home and ${sqftAndM2(p.sharedSqft)} of shared rooms in its building. The United States has ${count(p.households)} households and ${people(p.population)}, ${nf2.format(p.population / p.households)} per household, so the private home works out to ${int(p.privateSqft)} ÷ ${nf2.format(p.population / p.households)} = ${shareSqft(p.privateSqft / (p.population / p.households))} sq ft per person on average, and ${shareSqft((p.privateSqft + p.sharedSqft) / (p.population / p.households))} with the shared rooms. A family of three has ${shareSqft(p.privateSqft / 3)} each, a family of four ${shareSqft(p.privateSqft / 4)}, and a person living alone all ${int(p.privateSqft)}.`,
  'about.todayText': (p) => `For comparison, the average American home in ${p.year} was ${int(p.avgSqftPerHome)} sq ft, or ${int(p.avgSqftPerPerson)} sq ft per person, and the median new single-family house finished in ${p.newHouseYear} was ${int(p.newHouseMedianSqft)} sq ft. The home here is ${times(p.privateSqft / p.avgSqftPerHome)} the first and ${times(p.privateSqft / p.newHouseMedianSqft)} the second.`,
  'about.people': 'People.',
  'about.households': 'Households.',
  'about.buildings': 'The buildings.',
  'about.buildingsText': (p) => `Homes and shared rooms are not the whole building. Lifts, stairs, corridors and structure add about ${percent(p.allowance - 1)}, measured on the three home designs, which brings the total to about ${int(Math.round((p.privateSqft + p.sharedSqft) * p.allowance / 10) * 10)} sq ft per household. Each tower has ${int(p.floorSqft)} sq ft on every floor and stands in ${int(p.groundSqft)} sq ft of its own ground, about ${acres(p.groundSqft)} acres. Towers average ${int(p.floors)} floors unless you change it.`,
  'about.land': 'The land.',
  'about.landText': (p) => `Towers = all the floor space ÷ (average floors × the floor of one tower). City land = (tower ground + wonders) ÷ the share of the city that is not park. For the whole United States that is about ${landText(p.landKm2)}, ${p.regionText}. The lower 48 states and the District of Columbia cover ${int(p.lower48Sqmi)} sq mi, so the city takes ${percent(sqmi(p.landKm2) / p.lower48Sqmi)} of them.`,
  'about.parks': 'Parks.',
  'about.trees': 'Street trees.',
  'about.wonders': 'Wonders.',
  'about.robots': 'Robots.',
  'about.robotsText': (p) => `The homes assume robots do the cleaning, deliveries, dishes and repairs. Our middle estimate is about ${nf1.format(p.choreHoursPerHomePerDay)} hours of that work per household per day, done by about ${count(sig(p.upkeepFleet, 2))} robots, one for every ${int(1 / p.perHomeUpkeep)} homes. It rests on assumptions about how fast a robot works and how long it lasts, and the range is wide.`,
  'about.compare': '"About the size of".',
  'about.grows': 'How it grows.',
  'about.map': 'The map.',
  'about.drawn': 'What is drawn and what is counted.',
  'about.leftOut': 'What it leaves out.',
  'about.leftOutText': 'Farms, water supply, ports, airports, power and most of what a real city needs. It is a picture of scale, not a plan.',
  'about.sources': 'Sources',
  'about.build': (p) => `Build ${p.build}`,
};

/** The interface string for a key. Throws on an unknown key, so a typo cannot ship as blank text. */
export function label(key, params = {}) {
  if (!Object.prototype.hasOwnProperty.call(LABELS, key)) throw new Error(`copy: no label "${key}"`);
  const v = LABELS[key];
  return typeof v === 'function' ? v(params) : v;
}

/** Params for the labels that state the offer, worked out once from the facts. */
export function offerParams(f) {
  const d = derive(f);
  return {
    name: f.name, population: f.population, households: f.households,
    privateSqft: f.privateSqft, sharedSqft: f.sharedSqft, allowance: f.allowance,
    peoplePerHousehold: d.peoplePerHousehold, privatePerPerson: d.privatePerPerson,
    builtPerHousehold: d.builtPerHousehold, vsAvgHome: d.vsAvgHome,
    regionText: f.city.regionText, landKm2: f.city.landKm2, lower48Sqmi: f.lower48Sqmi,
  };
}
