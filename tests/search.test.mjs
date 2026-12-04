// Node unit test for the city search matcher and its gazetteer: node tests/search.test.mjs
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as DATA from '../src/data/cities.js';
import { buildIndex, searchCities, foldName, parseCoords, prefixDistance } from '../src/search.js';
import { PRESETS, DEFAULT_PRESET } from '../src/presets.js';

const here = dirname(fileURLToPath(import.meta.url));
let fails = 0;
const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok  ', msg); };
const ix = buildIndex(DATA);
const top = (q, n = 3) => searchCities(ix, q, n).map((c) => `${c.name}, ${c.cc}`);
const first = (q) => top(q, 1)[0];

console.log('== gazetteer');
{
  const file = join(here, '..', 'src', 'data', 'cities.js');
  const kb = statSync(file).size / 1024;
  check(kb < 400, `the data module is under 400 KB (${kb.toFixed(0)} KB)`);
  check(ix.cities.length >= 5000 && ix.cities.length === DATA.CITIES_META.count, `${ix.cities.length} places, as the header says`);
  check(/GeoNames, CC BY 4\.0/.test(DATA.CITIES_META.attribution) && /GeoNames/.test(readFileSync(file, 'utf8').slice(0, 300)), 'the module carries the GeoNames attribution');
  check(ix.cities.every((c) => c.name && isFinite(c.lat) && isFinite(c.lon) && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180 && c.pop >= 1000 && c.cc.length === 2 && c.country), 'every row has a name, a country, coordinates and a population');
  const us = ix.cities.filter((c) => c.cc === 'US');
  check(us.length > 700 && us.every((c) => c.region), `${us.length} US places, each with its state`);
  // a spread of US cities between 50,000 and 100,000 people
  const mid = ['Santa Fe', 'Palo Alto', 'Flagstaff', 'Missoula', 'Santa Cruz', 'Cheyenne', 'Ames', 'Bismarck', 'Portland', 'Mountain View', 'Iowa City', 'Bend', 'Asheville', 'Santa Barbara', 'Boulder'];
  const missing = mid.filter((n) => !us.some((c) => c.name === n));
  check(!missing.length, `US cities of 50,000 to 100,000 are in the list${missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''}`);
  const sf = ix.cities.find((c) => c.name === 'San Francisco' && c.cc === 'US');
  check(sf && Math.abs(sf.lat - 37.775) < 0.01 && Math.abs(sf.lon + 122.419) < 0.01 && sf.region === 'California' && sf.country === 'United States', 'San Francisco, California, United States is where it should be');
}

console.log('== folding');
check(foldName('São  Paulo') === 'sao paulo' && foldName('MÜNCHEN') === 'munchen' && foldName("Xi'an") === 'xian' && foldName('Winston-Salem') === 'winston salem' && foldName('Łódź') === 'lodz' && foldName('Straße') === 'strasse', 'accents, case, punctuation and special letters fold away');
check(prefixDistance('yrok', 'york', 1).d === 1 && prefixDistance('sanfran', 'sanfrancisco', 0).d === 0 && prefixDistance('abc', 'xyz', 1).d === -1 && prefixDistance('paris', 'paris', 1).full, 'prefix edit distance: a swap is one typo, a prefix is none');

console.log('== the queries from the brief (right city in the top 3)');
for (const [q, want] of [['san fran', 'San Francisco, US'], ['sanfransisco', 'San Francisco, US'], ['sao paolo', 'São Paulo, BR'], ['munchen', 'Munich, DE'], ['new yrok', 'New York City, US']]) {
  const t = top(q);
  check(t.includes(want), `"${q}" -> ${t.join(' | ')}`);
  check(t[0] === want, `"${q}" puts ${want} first`);
}

console.log('== ranking');
for (const [q, want] of [
  ['paris', 'Paris, FR'], ['london', 'London, GB'], ['portland', 'Portland, US'], ['san jose', 'San Jose, US'], ['boston', 'Boston, US'], ['tokyo', 'Tokyo, JP'],
  ['SAN FRANCISCO', 'San Francisco, US'], ['  san   francisco ', 'San Francisco, US'], ['San Francisco, CA', 'San Francisco, US'], ['san francisco california', 'San Francisco, US'],
  ['sf', 'San Francisco, US'], ['nyc', 'New York City, US'], ['new york', 'New York City, US'], ['la', 'Los Angeles, US'], ['washington dc', 'Washington, US'],
  ['münchen', 'Munich, DE'], ['köln', 'Köln, DE'], ['cologne', 'Köln, DE'], ['zurich', 'Zürich, CH'], ['bogota', 'Bogotá, CO'], ['montreal', 'Montréal, CA'], ['reykjavik', 'Reykjavík, IS'], ['krakow', 'Kraków, PL'],
  ['bombay', 'Mumbai, IN'], ['peking', 'Beijing, CN'], ['saigon', 'Ho Chi Minh City, VN'], ['kiev', 'Kyiv, UA'], ['roma', 'Rome, IT'], ['venice', 'Venice, IT'],
  ['st louis', 'St. Louis, US'], ['saint louis', 'St. Louis, US'], ['st. paul', 'Saint Paul, US'], ['ft worth', 'Fort Worth, US'],
  ['los angles', 'Los Angeles, US'], ['philadelpia', 'Philadelphia, US'], ['pheonix', 'Phoenix, US'], ['albequerque', 'Albuquerque, US'], ['cincinatti', 'Cincinnati, US'], ['bejing', 'Beijing, CN'], ['melborne', 'Melbourne, AU'], ['nashvile', 'Nashville, US'],
  ['san die', 'San Diego, US'], ['seat', 'Seattle, US'], ['chic', 'Chicago, US'], ['hou', 'Houston, US'],
]) check(first(q) === want, `"${q}" -> ${first(q)}`);
check(searchCities(ix, 'portland, me', 1)[0]?.region === 'Maine' && searchCities(ix, 'portland maine', 1)[0]?.region === 'Maine' && searchCities(ix, 'portland or', 1)[0]?.region === 'Oregon', 'a state narrows the search: "portland, me", "portland maine", "portland or"');
check(first('san jose costa rica') === 'San José, CR' && first('london canada') === 'London, CA' && first('athens ga') === 'Athens, US', 'so does a country: "san jose costa rica", "london canada"');
check(top('york', 5).every((x) => /York/.test(x)) && top('boston', 5).length <= 2, 'an exact name is not padded out with near-misses');
check(top('new', 8).length === 8 && top('new', 8)[0] === 'New York City, US', 'a short prefix lists the largest matches first');
check(searchCities(ix, 'springfield', 5).every((c) => c.name === 'Springfield') && new Set(searchCities(ix, 'springfield', 5).map((c) => c.region)).size === 5, 'same-named cities are told apart by their state');
check(searchCities(ix, '', 5).length === 0 && searchCities(ix, '   ', 5).length === 0 && searchCities(ix, ',', 5).length === 0 && searchCities(ix, 'zzzzqqqq', 5).length === 0 && searchCities(ix, 'x'.repeat(200), 5).length === 0, 'nothing for an empty, nonsense or absurdly long query');
check(searchCities(ix, 'big sur', 5).length === 0, '"big sur" is not a city in the list (it can still be pinned by hand or by coordinates)');
{
  const r = searchCities(ix, 'san fran', 1)[0];
  check(r.label === 'San Francisco, California, United States' && r.where === 'California, United States', `rows read "City, Region, Country": ${r.label}`);
  check(searchCities(ix, 'singapore', 1)[0].where === 'Singapore' && searchCities(ix, 'mexico city', 1)[0].label === 'Mexico City, Mexico', 'a region that repeats the city or the country is left out');
}

console.log('== coordinates');
{
  const eq = (a, lat, lon) => a && Math.abs(a.lat - lat) < 1e-9 && Math.abs(a.lon - lon) < 1e-9;
  check(eq(parseCoords('37.77, -122.42'), 37.77, -122.42) && eq(parseCoords('37.77 -122.42'), 37.77, -122.42) && eq(parseCoords(' 37.77,-122.42 '), 37.77, -122.42) && eq(parseCoords('-33.92; 18.42'), -33.92, 18.42), 'decimal pairs with a comma, a space or a semicolon');
  check(eq(parseCoords('37.77° N, 122.42° W'), 37.77, -122.42) && eq(parseCoords('122.42W 37.77N'), 37.77, -122.42) && eq(parseCoords('33.92S, 18.42E'), -33.92, 18.42) && eq(parseCoords('37.77, −122.42'), 37.77, -122.42), 'hemisphere letters, degree signs and a typographic minus');
  check(parseCoords('91, 10') === null && parseCoords('10, 181') === null && parseCoords('37.77') === null && parseCoords('san jose') === null && parseCoords('12 monkeys') === null && parseCoords('37.77N, 122.42') === null && parseCoords('37N 12S') === null, 'out-of-range and half-formed input is not coordinates');
}

console.log('== presets');
check(PRESETS[0] === DEFAULT_PRESET && DEFAULT_PRESET.name === 'San Francisco' && DEFAULT_PRESET.pins.length === 1 && DEFAULT_PRESET.pins[0].lat === 37.7749 && DEFAULT_PRESET.pins[0].lon === -122.4194, 'the first preset, and the default, is San Francisco at 37.7749, -122.4194');
check(PRESETS.some((p) => p.id === 'bay-spillover' && p.pins.length === 2), 'the two-pin Bay Area preset is still there');

console.log('== speed');
{
  const typed = ['san francisco', 'sanfransisco', 'sao paolo', 'munchen', 'new yrok', 'los angeles', 'philadelpia', 'albequerque', 'st petersburg', 'rio de janeiro', 'springfield il', 'kuala lumpur', 'portland maine', 'x', 'zzzzzzzz'];
  const keys = [];
  for (const w of typed) for (let i = 1; i <= w.length; i++) keys.push(w.slice(0, i));
  for (const k of keys) searchCities(ix, k, 8); // warm up
  const times = [];
  for (let rep = 0; rep < 3; rep++) for (const k of keys) { const t0 = performance.now(); searchCities(ix, k, 8); times.push([performance.now() - t0, k]); }
  times.sort((a, b) => a[0] - b[0]);
  const med = times[times.length >> 1][0], p99 = times[Math.floor(times.length * 0.99)][0], max = times[times.length - 1];
  console.log(`  ${keys.length} keystrokes x3 over ${ix.cities.length} places: median ${med.toFixed(2)} ms, 99th percentile ${p99.toFixed(2)} ms, worst ${max[0].toFixed(2)} ms ("${max[1]}")`);
  check(p99 < 15, 'a keystroke takes under 15 ms (99th percentile)');
  check(max[0] < 15 || p99 < 8, 'and the slowest one is not far off');
  const t0 = performance.now(); buildIndex(DATA); const b = performance.now() - t0;
  console.log(`  index built in ${b.toFixed(0)} ms`);
  check(b < 400, 'the index builds in well under half a second');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
