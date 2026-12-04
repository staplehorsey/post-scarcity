// Builds src/data/cities.js, the offline gazetteer behind the city search.
//
//   mkdir /tmp/cities-dl && cd /tmp/cities-dl
//   npm pack @gadicc/geonames-cities@1.0.1 && mkdir g && tar -xzf gadicc-geonames-cities-1.0.1.tgz -C g
//   npm pack all-the-cities@3.1.0          && mkdir y && tar -xzf all-the-cities-3.1.0.tgz -C y
//   node tests/tools/build-cities.mjs /tmp/cities-dl/g/package/places.tsv /tmp/cities-dl/y/package/cities.pbf
//
// Sources (both derived from GeoNames, https://www.geonames.org/, CC BY 4.0):
// - @gadicc/geonames-cities 1.0.1 (CC-BY-4.0): GeoNames cities15000 + admin1CodesASCII of
//   10 November 2026. Names, ASCII names, first-level regions, coordinates to 3 decimals,
//   folded alternate names for places of 300,000 or more; rows in descending population
//   order, but no population column.
// - all-the-cities 3.1.0 (package MIT; data GeoNames cities1000, about 2019): used only for
//   an approximate population per place and the "capital" flag, joined by country, name and
//   position. A place with no match takes the estimate of its neighbour in the ranking.
//
// What is kept: the TOP_N most populous places, every US place of US_MIN people or more,
// and national capitals. Alternates are kept only from the short allow-list below (the
// names people actually type: endonyms, old names, abbreviations), so that a stray
// transliteration cannot pull the wrong city into the suggestions.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { foldName } from '../../src/search.js';

const here = dirname(fileURLToPath(import.meta.url));
const [placesPath, pbfPath] = process.argv.slice(2);
if (!placesPath || !pbfPath) { console.error('usage: node build-cities.mjs <places.tsv> <cities.pbf>'); process.exit(1); }

const TOP_N = Number(process.env.TOP_N || 10000);
const US_MIN = 50000;
const SOURCES = [
  { package: '@gadicc/geonames-cities', version: '1.0.1', license: 'CC-BY-4.0', note: 'GeoNames cities15000 and admin1CodesASCII, downloaded 10 November 2026' },
  { package: 'all-the-cities', version: '3.1.0', license: 'MIT (package); data GeoNames, CC BY 4.0', note: 'approximate populations and capitals, GeoNames cities1000, about 2019' },
];

// Names people type that are more than a typo away from the GeoNames name.
// key: "CC:GeoNames name". Abbreviations and nicknames are ours; the rest are checked
// against the package's own alternates when it lists any (a warning is printed otherwise).
const ALIASES = {
  'US:New York City': ['nyc', 'ny', 'new york', 'big apple'],
  'US:San Francisco': ['sf', 'frisco'],
  'US:Los Angeles': ['la'],
  'US:Washington': ['dc', 'washington dc', 'washington d.c.'],
  'US:Philadelphia': ['philly'],
  'US:Las Vegas': ['vegas'],
  'US:New Orleans': ['nola'],
  'US:Honolulu': ['oahu'],
  'DE:Munich': ['munchen', 'muenchen'],
  'DE:Köln': ['cologne'],
  'DE:Nuremberg': ['nurnberg', 'nuernberg'],
  'DE:Frankfurt am Main': ['frankfurt'],
  'DE:Hannover': ['hanover'],
  'AT:Vienna': ['wien'],
  'CH:Geneva': ['geneve', 'genf'],
  'CH:Zürich': ['zurich', 'zuerich'],
  'IT:Rome': ['roma'],
  'IT:Milan': ['milano'],
  'IT:Naples': ['napoli'],
  'IT:Turin': ['torino'],
  'IT:Florence': ['firenze'],
  'IT:Venice': ['venezia', 'venedig'],
  'IT:Genoa': ['genova'],
  'ES:Sevilla': ['seville'],
  'PT:Lisbon': ['lisboa'],
  'PT:Porto': ['oporto'],
  'CZ:Prague': ['praha'],
  'PL:Warsaw': ['warszawa'],
  'PL:Kraków': ['cracow'],
  'RU:Moscow': ['moskva'],
  'RU:Saint Petersburg': ['sankt-peterburg', 'leningrad'],
  'DK:Copenhagen': ['kobenhavn', 'kopenhagen'],
  'SE:Gothenburg': ['goteborg'],
  'GR:Athens': ['athina'],
  'GR:Thessaloníki': ['salonica', 'saloniki'],
  'RS:Belgrade': ['beograd'],
  'RO:Bucharest': ['bucuresti'],
  'UA:Kyiv': ['kiev'],
  'BE:Brussels': ['bruxelles', 'brussel'],
  'BE:Antwerp': ['antwerpen', 'anvers'],
  'NL:The Hague': ['den haag', 'hague'],
  'TR:Istanbul': ['constantinople'],
  'EG:Cairo': ['al qahirah', 'el qahira'],
  'IN:Mumbai': ['bombay'],
  'IN:Kolkata': ['calcutta'],
  'IN:Chennai': ['madras'],
  'IN:Bengaluru': ['bangalore'],
  'IN:Delhi': ['new delhi'],
  'CN:Beijing': ['peking'],
  'CN:Guangzhou': ['canton'],
  'VN:Ho Chi Minh City': ['saigon', 'hcmc'],
  'MM:Yangon': ['rangoon'],
  'KR:Seoul': ['soul'],
  'JP:Tokyo': ['tokio'],
  'MX:Mexico City': ['ciudad de mexico', 'cdmx', 'mexico df'],
  'BR:Rio de Janeiro': ['rio'],
  'BR:São Paulo': ['sampa'],
  'ZA:Cape Town': ['kaapstad'],
  'ZA:Johannesburg': ['joburg', 'jozi'],
  'MY:Kuala Lumpur': ['kl'],
  'AE:Dubai': ['dubayy'],
  'SA:Makkah': ['mecca'],
  'IL:Jerusalem': ['yerushalayim', 'al quds'],
  'IL:Tel Aviv': ['tel aviv-yafo', 'tel aviv jaffa'],
  'CA:Montréal': ['montreal'],
  'CA:Québec': ['quebec city'],
};

// Well-known places below the population line, kept when the source has them ("CC:name" or "CC:name:region code").
const FORCE = ['IT:Venice', 'NZ:Queenstown', 'IT:Amalfi', 'CH:Interlaken', 'FR:Chamonix-Mont-Blanc', 'CA:Whistler', 'CA:Banff', 'MC:Monaco', 'MC:Monte-Carlo',
  'US:Monterey:CA', 'US:Key West:FL', 'US:South Lake Tahoe:CA', 'US:Kailua-Kona:HI', 'US:Hilo:HI', 'US:Aspen:CO', 'US:Jackson:WY', 'US:Sedona:AZ', 'US:Moab:UT', 'US:Carmel-by-the-Sea:CA',
  // US state capitals under 50,000
  'US:Juneau:AK', 'US:Helena:MT', 'US:Annapolis:MD', 'US:Olympia:WA', 'US:Concord:NH', 'US:Dover:DE', 'US:Frankfort:KY', 'US:Augusta:ME', 'US:Jefferson City:MO', 'US:Charleston:WV', 'US:Montpelier:VT', 'US:Pierre:SD', 'US:Harrisburg:PA'];

// ---- read @gadicc/geonames-cities
const lines = readFileSync(placesPath, 'utf8').split('\n').filter(Boolean);
const header = JSON.parse(lines[0]);
if (header.format !== 2) throw new Error('unexpected places.tsv format ' + header.format);
const places = lines.slice(1).map((ln, rank) => {
  const [name, ascii, region, lat, lon, , district, alternates] = ln.split('\t');
  const [cc, regionName, regionCode] = header.regions[Number(region)];
  return { rank, name, ascii: ascii || name, cc, regionName, regionCode: regionCode || '', lat: Number(lat), lon: Number(lon), district: district === '1', alternates: alternates ? alternates.split('|') : [] };
});
if (places.length !== header.rows) throw new Error('row count does not match the header');

// ---- read all-the-cities (a flat sequence of length-prefixed protobuf messages; see the package's index.js)
function readPbf(buf) {
  let pos = 0;
  const varint = () => { let v = 0, s = 1; for (;;) { const b = buf[pos++]; v += (b & 0x7f) * s; if (b < 0x80) return v; s *= 128; } };
  const svarint = () => { const v = varint(); return v % 2 === 1 ? -(v + 1) / 2 : v / 2; };
  const out = []; let lastLon = 0, lastLat = 0;
  while (pos < buf.length) {
    const end = varint() + pos;
    const c = { name: '', country: '', featureCode: '', population: 0, lon: 0, lat: 0 };
    while (pos < end) {
      const key = varint(), tag = key >> 3, type = key & 7;
      if (tag === 10) { lastLon += svarint(); c.lon = lastLon / 1e5; }
      else if (tag === 11) { lastLat += svarint(); c.lat = lastLat / 1e5; }
      else if (tag === 9) c.population = varint();
      else if (type === 0) varint();
      else if (type === 2) { const n = varint(); const s = buf.toString('utf8', pos, pos + n); pos += n; if (tag === 2) c.name = s; else if (tag === 3) c.country = s; else if (tag === 7) c.featureCode = s; }
      else throw new Error('unexpected wire type ' + type);
    }
    out.push(c);
  }
  return out;
}
const old = readPbf(readFileSync(pbfPath));
const byName = new Map(), byCell = new Map();
const cellKey = (cc, lat, lon) => `${cc}:${Math.round(lat * 10)}:${Math.round(lon * 10)}`;
for (const c of old) {
  const k = c.country + ':' + foldName(c.name);
  (byName.get(k) || byName.set(k, []).get(k)).push(c);
  const ck = cellKey(c.country, c.lat, c.lon);
  (byCell.get(ck) || byCell.set(ck, []).get(ck)).push(c);
}
const d2 = (a, b) => (a.lat - b.lat) ** 2 + ((a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) ** 2;
function match(p) {
  let best = null, bd = 0.3 ** 2;
  for (const key of new Set([foldName(p.name), foldName(p.ascii)])) for (const c of byName.get(p.cc + ':' + key) || []) { const d = d2(p, c); if (d < bd) { bd = d; best = c; } }
  if (best) return best;
  bd = 0.03 ** 2; // same spot under another spelling
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of byCell.get(cellKey(p.cc, p.lat + i / 10, p.lon + j / 10)) || []) { const d = d2(p, c); if (d < bd) { bd = d; best = c; } }
  return best;
}
let matched = 0, last = 3e7;
for (const p of places) {
  const m = match(p);
  if (m && m.population > 0) { matched++; p.pop = m.population; p.capital = m.featureCode === 'PPLC'; last = m.population; } else p.pop = last;
}
// The file's order is today's ranking and the joined counts are older, so "50,000 or more" is
// also read off the order: every row above the point where the counts (median of 101) pass below it.
let cut = places.length;
for (let i = 50; i + 50 < places.length; i += 10) {
  const w = places.slice(i - 50, i + 51).map((p) => p.pop).sort((a, b) => a - b);
  if (w[50] < US_MIN * 0.96) { cut = i; break; }
}
const usBig = (p) => p.cc === 'US' && (p.pop >= US_MIN || p.rank < cut);

// ---- choose
const forced = new Set(), forceHit = new Set();
for (const p of places) for (const k of [`${p.cc}:${p.name}`, `${p.cc}:${p.name}:${p.regionCode}`]) if (FORCE.includes(k) && !forceHit.has(k)) { forced.add(p); forceHit.add(k); }
for (const k of FORCE) if (!forceHit.has(k)) console.log(`  (not in the source: ${k})`);
// city districts listed as places of their own ("Paris 09 Opéra", "Shenzhen City Centre") only crowd the suggestions
const sub = (p) => p.district || /^Paris \d\d /.test(p.name) || / City Centre$/.test(p.name);
const keep = places.filter((p) => forced.has(p) || (!sub(p) && (p.rank < TOP_N || usBig(p) || p.capital)));
const usAll = places.filter((p) => !sub(p) && usBig(p)).length;

// ---- aliases
const aliasUsed = new Set();
for (const p of keep) {
  const k = `${p.cc}:${p.name}`;
  const list = ALIASES[k];
  p.aliases = [];
  if (!list) continue;
  if (aliasUsed.has(k)) continue; // the most populous place of that name takes them
  aliasUsed.add(k);
  const nameFold = foldName(p.name);
  for (const a of list) {
    const f = foldName(a);
    if (f === nameFold || f === foldName(p.ascii)) continue;
    if (p.alternates.length && f.length > 4 && !p.alternates.includes(f) && !p.alternates.some((x) => foldName(x) === f)) console.warn(`  note: "${a}" is not among the package's alternates for ${k}`);
    p.aliases.push(f);
  }
}
for (const k of Object.keys(ALIASES)) if (!aliasUsed.has(k)) console.warn(`  WARNING: no place named ${k}`);

// ---- write
const regions = []; const regionIdx = new Map();
const regionOf = (p) => { const k = `${p.cc}|${p.regionName}|${p.regionCode}`; if (!regionIdx.has(k)) { regionIdx.set(k, regions.length); regions.push([p.cc, p.regionName, p.regionCode]); } return regionIdx.get(k); };
const sig2 = (n) => { const k = n / 1000; if (k < 10) return Math.max(1, Math.round(k)); const m = 10 ** (Math.floor(Math.log10(k)) - 1); return Math.round(k / m) * m; };
const clean = (s) => { if (/[|\n`\\]|\$\{/.test(s)) throw new Error('unsafe character in ' + s); return s; };
const rows = keep.map((p) => [
  clean(p.name),
  foldName(p.ascii) === foldName(p.name) ? '' : clean(p.ascii),
  regionOf(p).toString(36),
  p.lat, p.lon,
  sig2(p.pop).toString(36),
  p.aliases.map(clean).join(','),
].join('|').replace(/\|+$/, ''));
const regionRows = regions.map((r) => r.map(clean).join('|').replace(/\|+$/, ''));

const out = `// GENERATED by tests/tools/build-cities.mjs; do not edit by hand.
// City names and locations: GeoNames (https://www.geonames.org/), CC BY 4.0
// (https://creativecommons.org/licenses/by/4.0/). The data has been modified: a subset of
// places, a few columns, coordinates rounded to 3 decimals, populations rounded.
// ${keep.length} places: the ${TOP_N} most populous, every US place of ${US_MIN.toLocaleString('en-US')} people or more, and national capitals.
// Row: name|ASCII name (when it differs)|region index (base 36)|lat|lon|population in thousands (base 36, approximate)|other names
// Region: country code|first-level region|its code when it is letters
export const CITIES_META = ${JSON.stringify({ count: keep.length, attribution: 'City names and locations: GeoNames, CC BY 4.0', url: 'https://www.geonames.org/', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', sources: SOURCES }, null, 2)};
export const REGIONS = \`${regionRows.join('\n')}\`;
export const CITIES = \`${rows.join('\n')}\`;
`;
const dest = join(here, '..', '..', 'src', 'data', 'cities.js');
writeFileSync(dest, out);
const around = places.slice(TOP_N - 50, TOP_N + 51).map((p) => p.pop).sort((x, y) => x - y)[50];
console.log(`wrote ${dest}: ${keep.length} places, ${regions.length} regions, ${(Buffer.byteLength(out) / 1024).toFixed(0)} KB`);
console.log(`  population matched for ${matched} of ${places.length} source rows; the top ${TOP_N} reach down to about ${Math.round(around).toLocaleString('en-US')} people`);
console.log(`  the ranking passes below ${US_MIN} people near row ${cut}`);
console.log(`  US places of ${US_MIN.toLocaleString('en-US')} or more: ${usAll}, all kept: ${keep.filter(usBig).length === usAll}`);
