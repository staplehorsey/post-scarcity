#!/usr/bin/env node
// Independent audit of the open rooms (access: 'open') of the four H5 buildings against the city services model.
// Every table in docs/homes/audit-open-rooms.md is printed by this script. Nothing here edits src/.
//
//   node tests/audit/open-rooms.mjs            all parts, as markdown
//   node tests/audit/open-rooms.mjs 1|2|3|4|5  one part
//   node tests/audit/open-rooms.mjs --json     the raw rows
//
// Part 1  every open venue: declared catchment, type, drawn area, the model's venues per 100,000 and people per venue,
//         its level, how many buildings like this one would share one such venue; flags.
// Part 2  double counting: supply if every building did the same, per venue type; city-wide floor area against the model.
// Part 3  per household type: the residents' own need (HIGH), and the fair share of city venue floor each household brings.
// Part 4  the rationale schedules against the validator's schedule; the venue labels the page prints.
// Part 5  the numbers behind the recommended rule.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateBuilding } from '../../src/homes/validate.js';
import { VENUE_OF, peopleWithin, peoplePerVenue, openDemand, catchmentOf } from '../../src/homes/tiers.js';
import { venuesNeeded, cityWithServices, REF, SERVICES } from '../../src/services.js';
import { PER100K } from '../../src/data/services.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const args = process.argv.slice(2);
const PART = args.find((a) => /^[1-5]$/.test(a));
const JSON_OUT = args.includes('--json');
const IDS = ['crescent', 'trefoil', 'family', 'elder'];
const HH_US = REF.households;                      // 137.1 M households (src/presets.js)
const POP = REF.population;                        // 341.8 M people
const byId = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

// ------------------------------------------------------------------ formatting
const n0 = (v) => (v == null || !isFinite(v) ? '–' : Math.round(v).toLocaleString('en-US'));
const n1 = (v) => (v == null || !isFinite(v) ? '–' : (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const n2 = (v) => (v == null || !isFinite(v) ? '–' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const sig = (v, d = 3) => (v == null || !isFinite(v) ? '–' : v >= 1000 ? n0(v) : String(+v.toPrecision(d)));
const pc = (v) => (v == null || !isFinite(v) ? '–' : `${Math.round(v * 100)}%`);
const sgn = (v) => (v == null || !isFinite(v) ? '–' : `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`);
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const out = [];
const say = (s = '') => out.push(s);

// ------------------------------------------------------------------ load
const B = {};
for (const id of IDS) {
  const b = (await import(`../../src/homes/buildings/${id}.js`)).default;
  const res = validateBuilding(b);
  const spaces = new Map();
  for (const fl of res.model.floors) for (const sp of fl.spaces) spaces.set(`${fl.id}/${sp.id}`, sp);
  B[id] = { b, res, sch: res.model.schedule, tiers: res.tiers, spaces, residents: res.model.schedule.residents, households: res.model.schedule.households };
}

// the services model at the reference city (the per-100k standards) and at the self-consistent city (the 3,335 km2)
const NEED = venuesNeeded(POP, { exact: true });
const CWS = cityWithServices(POP);
const within5 = peopleWithin(5, 'walk'), within15 = peopleWithin(15, 'walk');
const levelRow = (svc, level) => NEED.byId[svc]?.levels.find((l) => l.level === level) || null;
const hOf = (svc, level) => byId[svc]?.hierarchy.find((h) => h.level === level) || null;

// ------------------------------------------------------------------ part 1 rows
const V = [];
for (const id of IDS) {
  const { tiers, spaces, residents, households } = B[id];
  for (const v of tiers.open) {
    const raw = [...new Set(v.rooms.map((r) => JSON.stringify(spaces.get(`${r.floor}/${r.id}`)?.serves)))].join(' / ');
    const lr = v.service ? levelRow(v.service, v.level) : null;
    const perVenue = v.service ? peoplePerVenue(v.service, v.level) : null;
    const per100k = lr ? lr.per100k : null;
    const h = v.service ? hOf(v.service, v.level) : null;
    const standardM2 = h ? h.areaHa * 1e4 : null;
    const venuesDrawn = standardM2 ? v.drawn / standardM2 : null;           // how many standard venues of that level the drawn area is
    const perStdVenue = venuesDrawn ? v.people / venuesDrawn : null;          // declared people per standard venue's worth of area
    const dev = perVenue ? v.people / perVenue - 1 : null;
    const buildingsPerVenue = perVenue ? perVenue / residents : null;          // buildings of this population that share one venue
    const scale = v.service ? (v.level !== 'neighbourhood' ? v.level : v.mode !== 'walk' ? 'neighbourhood (by bike)' : 'neighbourhood') : v.people > within5 * 1.001 ? 'none in model; beyond a 5-min walk' : 'none in model; within a 5-min walk';
    const flags = [];
    if (dev != null && Math.abs(dev) > 0.25) flags.push(`catchment ${sgn(dev)} vs model`);
    if (v.service && v.level !== 'neighbourhood') flags.push(`ABOVE NEIGHBOURHOOD (${v.level})`);
    if (v.service && v.level === 'neighbourhood' && v.mode !== 'walk') flags.push('neighbourhood level reached by bike (15 min)');
    if (!v.service) flags.push('no services type: catchment unchecked');
    if (!v.service && v.people > within5 * 1.001) flags.push('district-scale catchment');
    if (Math.abs(v.ratio - 1) <= 0.03) flags.push('drawn = need ±3%');
    V.push({ building: id, residents, households, name: v.rooms.length > 1 ? `${v.label} (${v.rooms.length} rooms)` : v.rooms[0].name, label: v.label, use: v.use, basis: v.basis, service: v.service, level: v.level, mode: v.mode, minutes: v.minutes, raw,
      people: v.people, drawn: v.drawn, required: v.required, ratio: v.ratio, utilAvg: v.utilAvg, utilPeak: v.utilPeak, targetUtil: v.util, per100k, perVenue, dev, buildingsPerVenue, standardM2, venuesDrawn, perStdVenue,
      capacity: v.capacity, fillsAt: v.fillsAt, scale, flags, households });
  }
}

function part1() {
  say('## Part 1. Every open venue against the services model');
  say();
  say(`Reference city: ${n0(POP)} people, ${REF.densityPerKm2.toFixed(0)} per km²; within a 5-minute walk ${n0(within5)} people, within 15 minutes ${n0(within15)}.`);
  say('`per 100k` and `people per venue` are `venuesNeeded(REF.population, { exact: true })` at the level the validator resolved (src/services.js); `1 in N` is how many buildings of this one\'s population share one such venue in the model.');
  say('`std venues` is the drawn area over the model\'s standard venue area at that level (areaHa × 10,000).');
  say();
  for (const id of IDS) {
    const rows = V.filter((v) => v.building === id);
    say(`### ${id} (${B[id].residents} residents, ${B[id].households} households): ${rows.length} open venues, ${n0(rows.reduce((a, v) => a + v.drawn, 0))} m²`);
    say();
    say(table(['Venue', 'Declared serves', 'Model type / level', 'Catchment people', 'Drawn m²', 'Need m²', 'Drawn ÷ need', 'Use avg / peak', 'Per 100k', 'People per venue', 'Declared vs model', 'Std venues', '1 in N buildings', 'Flags'],
      rows.map((v) => [v.name, '`' + v.raw.replace(/\|/g, '/') + '`', v.service ? `${v.service} / ${v.scale}` : `${v.use} / ${v.scale}`, n0(v.people), n0(v.drawn), n0(v.required), n2(v.ratio), `${pc(v.utilAvg)} / ${pc(v.utilPeak)}`,
        v.per100k != null ? sig(v.per100k) : '–', n0(v.perVenue), sgn(v.dev), v.venuesDrawn != null ? n2(v.venuesDrawn) : '–', v.buildingsPerVenue != null ? n0(v.buildingsPerVenue) : '–', v.flags.join('; ')])));
    say();
  }
  // summary of the signature
  const svc = V.filter((v) => v.basis === 'services');
  const tb = V.filter((v) => v.basis !== 'services');
  const within = (k) => V.filter((v) => Math.abs(v.ratio - 1) <= k).length;
  const at6090 = svc.filter((v) => Math.abs(v.utilAvg - v.targetUtil) <= 0.015).length;
  const exact6090 = svc.filter((v) => Math.abs(v.utilAvg - 0.6) <= 0.015 && Math.abs(v.utilPeak - 0.9) <= 0.015).length;
  say('### Summary of part 1');
  say();
  say(table(['Measure', 'Count'], [
    ['Open venues (validator rows) in the four buildings', V.length],
    ['… sized with the services model / with the time budget (no services type)', `${svc.length} / ${tb.length}`],
    ['Drawn within ±1% of the area the declared catchment needs', within(0.01)],
    ['Drawn within ±3%', within(0.03)],
    ['Drawn within ±5%', within(0.05)],
    ['Validator band allows (0.85 to 1.25 × need); venues outside ±5%', V.length - within(0.05)],
    ['Services venues whose average-day use is the model\'s target utilisation ±1.5 points', `${at6090} of ${svc.length}`],
    ['… of which exactly 60% average / 90% peak (restaurants, branch libraries, pools, conservatories, halls at util 0.6, peak × 1.5)', exact6090],
    ['Services venues whose declared catchment differs from the model\'s people per venue by more than 25%', `${svc.filter((v) => Math.abs(v.dev) > 0.25).length} of ${svc.length}`],
    ['Venues above neighbourhood level (district conservatory, thermal bath with gardens)', V.filter((v) => v.service && v.level !== 'neighbourhood').length],
    ['Neighbourhood-level venues whose catchment is 15 minutes by bike (climbing hall)', V.filter((v) => v.service && v.level === 'neighbourhood' && v.mode !== 'walk').length],
    ['Time-budget venues claiming more people than a 5-minute walk holds', tb.filter((v) => v.people > within5 * 1.001).length],
  ]));
  say();
  // the lead's examples
  const ex = (b, re) => V.find((v) => v.building === b && re.test(v.name));
  const exs = [ex('trefoil', /Planetarium/), ex('trefoil', /Branch library \(4/), ex('crescent', /Climbing/), ex('crescent', /Bath house/)].filter(Boolean);
  const ds = hOf('dark-sky', 'district');
  say(`The Trefoil's planetarium is typed \`cinema\` (time budget), but the services model has a planetarium: dark-sky / district, "${ds.name}", ${sig(PER100K['dark-sky'].district, 4)} per 100,000 = one per ${n0(1e5 / PER100K['dark-sky'].district)} people, catchment ${ds.catchmentMin} minutes by ${ds.mode}; one per ${n0(1e5 / PER100K['dark-sky'].district / 120)} buildings of 120 people.`);
  say();
  say(table(['Lead\'s example', 'Catchment', 'How it was produced', 'Model people per venue', 'Residents of the building', 'Catchment ÷ residents'], exs.map((v) => [`${v.building}: ${v.name}`, n0(v.people), `\`${v.raw}\` → ${v.basis === 'services' ? 'services model' : 'time budget, no services type'}`, n0(v.perVenue), v.residents, `${n0(v.people / v.residents)}×`])));
  say();
}

// ------------------------------------------------------------------ floor area of the model's venues
// whole = areaHa (the model's whole-venue area). indoor = areaHa − landHa where the model gives the venue its own land (a primary school's
// 0.6 ha less its 0.3 ha yard), areaHa where it sits inside a building (landHa 0), and areaHa as an upper bound where landHa = areaHa
// (a conservatory in its garden, a hospital). Courts, fields, playgrounds, parks and greenways are open ground: indoor 0.
const OUTDOOR = new Set(['playgrounds', 'sports', 'parks', 'greenway-loop']);
const VENUE_TYPES = new Set(Object.values(VENUE_OF).map((x) => x.service).filter(Boolean));
const CIVIC = new Set(['secondary-schools', 'hospitals', 'universities']);
function floorOf(id, h) {
  const whole = h.areaHa * 1e4;
  if (OUTDOOR.has(id)) return { whole, indoor: 0, outdoor: whole };
  const indoor = h.landHa > 0 && h.landHa < h.areaHa ? (h.areaHa - h.landHa) * 1e4 : whole;
  return { whole, indoor, outdoor: whole - indoor };
}
const perHH = (m2) => m2 / HH_US;
const CHILD = new Set(['nurseries', 'primary-schools', 'playgrounds']);
const UNDER15 = 0.182;   // src/data/services.js, playgrounds visitsNote: children under 15 are 18.2% of residents
// where a venue of a type and level belongs, by the model's people per venue at the reference density (PER100K)
const CLASS = { A: 'A. inside one building (≤ 1,000 people per venue)', B: 'B. on the block: one or more per 5-minute walk', C: 'C. neighbourhood civic building (one per 15-minute walk or wider)', D: 'D. district or city civic building' };
const classOf = (id, level) => { const pv = 1e5 / PER100K[id][level]; return pv <= 1000 ? 'A' : pv <= within5 * 1.05 ? 'B' : level === 'neighbourhood' ? 'C' : 'D'; };
/** model floor by class and kind, per person, at central demand in the self-consistent city */
function modelFloor() {
  const acc = {};
  for (const t of CWS.venues.types) for (const l of t.levels) {
    if (!(VENUE_TYPES.has(t.id) || CIVIC.has(t.id))) continue;
    const h = hOf(t.id, l.level), f = floorOf(t.id, h), k = classOf(t.id, l.level), kid = CHILD.has(t.id) ? 'child' : 'general';
    for (const what of ['whole', 'indoor', 'outdoor']) { const key = `${k}|${kid}|${what}`; acc[key] = (acc[key] || 0) + l.count * f[what]; }
  }
  const get = (k, kid, what) => (acc[`${k}|${kid}|${what}`] || 0);
  return { get, perPerson: (k, what) => (get(k, 'general', what) + get(k, 'child', what)) / POP, generalPerPerson: (k, what) => get(k, 'general', what) / POP, perChild: (k, what) => get(k, 'child', what) / (POP * UNDER15) };
}

// ------------------------------------------------------------------ part 2
// For each type: the people the drawn area serves at the model's own target use (fillsAt = drawn / need per head), over residents.
// That is how many times over the type's demand is met if every building of the same population did the same.
function typeKey(v) { return v.service || `(${v.use}: no services type)`; }
function part2() {
  say('## Part 2. Double counting');
  say();
  say('If every building hosted the same open rooms, each building\'s residents would be served by their own building, and everything else is surplus. '
    + '`times over` = people the drawn rooms serve at the model\'s target use (drawn ÷ need per head, the validator\'s `fillsAt`), summed over the rooms of that type, ÷ the building\'s residents. '
    + `The ratio does not depend on the size of the neighbourhood: a 5-minute walk at the reference density (${n0(within5)} people) holds ${n0(within5 / 120)} Crescents or Trefoils, ${n0(within5 / 233)} Family buildings or ${n0(within5 / 72)} Elder houses, and each of them would supply the same multiple.`);
  say();
  const types = [...new Set(V.map(typeKey))].sort();
  const rows = [];
  for (const t of types) {
    const r = [t];
    for (const id of IDS) {
      const vs = V.filter((v) => v.building === id && typeKey(v) === t);
      const served = vs.reduce((a, v) => a + (v.fillsAt || 0), 0);
      r.push(vs.length ? `${n0(served / B[id].residents)}×` : '');
    }
    rows.push(r);
  }
  const tot = ['**all open rooms (area-weighted)**'];
  for (const id of IDS) {
    const vs = V.filter((v) => v.building === id);
    const area = vs.reduce((a, v) => a + v.drawn, 0);
    tot.push(`**${n0(vs.reduce((a, v) => a + v.drawn * ((v.fillsAt || 0) / B[id].residents), 0) / area)}×**`);
  }
  rows.push(tot);
  say(table(['Venue type', ...IDS.map((id) => `${id} (${B[id].residents} people)`)], rows));
  say();

  // city-wide floor area
  let nb = { whole: 0, indoor: 0 }, hi = { whole: 0, indoor: 0 }, other = { whole: 0, indoor: 0 }, land = 0;
  for (const t of CWS.venues.types) for (const l of t.levels) {
    land += l.landKm2;
    if (t.id === 'parks') continue;
    const f = floorOf(t.id, hOf(t.id, l.level));
    const bucket = VENUE_TYPES.has(t.id) ? (l.level === 'neighbourhood' ? nb : hi) : other;
    bucket.whole += l.count * f.whole; bucket.indoor += l.count * f.indoor;
  }
  const all = { whole: nb.whole + hi.whole + other.whole, indoor: nb.indoor + hi.indoor + other.indoor };
  say('### City-wide: open space implied by the buildings against the services model');
  say();
  say(`Services model, self-consistent city (\`cityWithServices\`): ${n0(CWS.cityLandKm2)} km² of city land and **${n0(CWS.serviceLandKm2)} km² of service and recreation land** (the "3,335 km²"). `
    + 'That figure is `count × landHa`: only venues on their own land. Every venue the model puts inside a building (restaurants, clinics, nurseries, halls, branch libraries, pool halls, bath houses, climbing halls) has `landHa = 0` and is **not in it**, so the 3,335 km² cannot be compared with floor area directly. '
    + 'The audit converts with `count × areaHa` (the model\'s whole-venue area, an upper bound) and with an indoor floor estimate (`areaHa − landHa` where the model gives a yard; courts, fields, playgrounds, parks and greenways count 0; parks are left out of both). Counts here are the self-consistent city\'s, so coverage-bound venues are about 17% more numerous than in Part 1.');
  say();
  const rowsC = [
    ['Venues of the types open rooms stand in for (VENUE_OF), neighbourhood level', n0(nb.whole / 1e6), n1(perHH(nb.whole)), n0(nb.indoor / 1e6), n1(perHH(nb.indoor))],
    ['… the same types at district, city and regional level', n0(hi.whole / 1e6), n1(perHH(hi.whole)), n0(hi.indoor / 1e6), n1(perHH(hi.indoor))],
    ['All other venue types except parks (stadiums, zoos, hospitals, universities, secondary schools, greenways …)', n0(other.whole / 1e6), n1(perHH(other.whole)), n0(other.indoor / 1e6), n1(perHH(other.indoor))],
    ['**All venues except parks**', `**${n0(all.whole / 1e6)}**`, `**${n1(perHH(all.whole))}**`, `**${n0(all.indoor / 1e6)}**`, `**${n1(perHH(all.indoor))}**`],
    ['Service and recreation land (the 3,335 km², for reference; land, not floor)', n0(land), n1(perHH(land * 1e6)), '', ''],
  ];
  for (const id of IDS) { const p = B[id].tiers.perHousehold; rowsC.push([`If every household lived in a building like **${id}**: its open rooms × 137.1 M households`, n0(p.open * HH_US / 1e6), n1(p.open), n0(p.open * HH_US / 1e6), n1(p.open)]); }
  rowsC.push(['Commons budget, 185.81 m² × 137.1 M households', n0(185.81 * HH_US / 1e6), '185.8', n0(185.81 * HH_US / 1e6), '185.8']);
  say(table(['Floor or land', 'Whole-venue km²', 'm²/hh', 'Indoor km²', 'Indoor m²/hh'], rowsC));
  say();
  const lo = Math.min(...IDS.map((id) => B[id].tiers.perHousehold.open)), hiO = Math.max(...IDS.map((id) => B[id].tiers.perHousehold.open));
  say(`Open rooms of ${n1(lo)}–${n1(hiO)} m² per household against the model's neighbourhood venues of the same types: **${n1(lo / perHH(nb.whole))}–${n1(hiO / perHH(nb.whole))}× over** on whole-venue area, **${n1(lo / perHH(nb.indoor))}–${n1(hiO / perHH(nb.indoor))}× over** on indoor floor. `
    + `Against every venue in the model except parks, ${n1(lo / perHH(all.whole))}–${n1(hiO / perHH(all.whole))}× (whole) and ${n1(lo / perHH(all.indoor))}–${n1(hiO / perHH(all.indoor))}× (indoor).`);
  say();
  say('Per type, the model\'s neighbourhood venues (central demand, self-consistent city):');
  say();
  const perType = CWS.venues.types.filter((t) => VENUE_TYPES.has(t.id)).map((t) => [t.id, t.levels.find((l) => l.level === 'neighbourhood')]).filter(([, l]) => l);
  say(table(['Type', 'Venue', 'Count', 'Whole venue m²', 'Indoor m²', 'People per venue', 'Indoor floor km²', 'Indoor m² per household', 'Indoor m² per person'],
    perType.map(([id, l]) => { const f = floorOf(id, hOf(id, 'neighbourhood')); return [id, l.name, n0(l.count), n0(f.whole), n0(f.indoor), n0(POP / l.count), n1(l.count * f.indoor / 1e6), n2(perHH(l.count * f.indoor)), n2(l.count * f.indoor / POP)]; })));
  say();
  return { nb, hi, other, all };
}

// ------------------------------------------------------------------ part 3
function part3() {
  say('## Part 3. Per household type: residents\' own need and the fair share of open venue floor');
  say();
  const MF = modelFloor();
  const g = (what) => ['A', 'B', 'C'].reduce((a, k) => a + MF.generalPerPerson(k, what), 0), c = (what) => ['A', 'B', 'C'].reduce((a, k) => a + MF.perChild(k, what), 0);
  say(`Model neighbourhood-level venue floor of the VENUE_OF types (classes A–C of Part 5, central demand): indoor ${n2(g('indoor'))} m² per person for everyone's venues plus ${n2(c('indoor'))} m² per child under 15 for nurseries and primary schools `
    + `(whole-venue area: ${n2(g('whole'))} and ${n2(c('whole'))}, with school yards and playgrounds). Children under 15 are taken as ${UNDER15 * 100}% of residents (src/data/services.js). `
    + 'A household\'s fair share = people × the first + children × the second. Residents\' need is `tierReport().residents` (programmeReport at HIGH with `absolute: true`, the validator\'s own figure) summed over room groups; "low" is the same rooms at the low scenario.');
  say();
  const rows = [];
  const R = {};
  for (const id of IDS) {
    const { tiers, households, residents } = B[id];
    const groups = tiers.residents.groups;
    const sumK = (k) => groups.reduce((a, gq) => a + gq[k] * gq.times, 0);
    const guest = groups.filter((gq) => gq.use === 'guest').reduce((a, gq) => a + gq.required * gq.times, 0);
    const children = id === 'family' ? 125 : 0;    // family.md and family.js: 233 residents = 108 parents + 125 children
    const ppl = residents / households, kids = children / households;
    const fairI = ppl * g('indoor') + kids * c('indoor'), fairW = ppl * g('whole') + kids * c('whole');
    R[id] = { ppl, kids, needHigh: sumK('required') / households, needLow: sumK('low') / households, guest: guest / households, fairI, fairW };
    rows.push([id, `${n2(ppl)}${kids ? ` (${n2(kids)} children)` : ''}`, n1(sumK('low') / households), n1(sumK('required') / households), n1(guest / households), n1(tiers.perHousehold.residents), n2(fairI), n2(fairW), n1(tiers.perHousehold.open), `${n0(tiers.perHousehold.open / fairI)}×`]);
  }
  say(table(['Building', 'People per household', 'Residents\' need, low m²/hh', 'Residents\' need, HIGH m²/hh', '… of which guest suites', 'Residents\' rooms drawn m²/hh', 'Fair share of venue floor, indoor m²/hh', 'Fair share, whole venue m²/hh', 'Open rooms drawn m²/hh', 'Open ÷ fair share (indoor)'], rows));
  say();
  return { MF, R, g, c };
}

// ------------------------------------------------------------------ part 4
function parseSchedule(md) {
  const lines = md.split('\n');
  const i0 = lines.findIndex((l) => /^##.*(schedule)/i.test(l));
  const sec = [];
  for (let i = i0 + 1; i < lines.length && !/^## /.test(lines[i]); i++) sec.push({ line: i + 1, text: lines[i] });
  const out = [];
  const num = (s) => { const m = String(s).replace(/\*/g, '').match(/-?[\d,]+(?:\.\d+)?/); return m ? { v: +m[0].replace(/,/g, ''), dp: (m[0].split('.')[1] || '').length } : null; };
  for (const { line, text } of sec) {
    if (!/^\|/.test(text) || /^\|\s*-/.test(text)) continue;
    const cells = text.split('|').slice(1, -1).map((c) => c.trim());
    const label = cells[0].replace(/\*/g, '');
    let key = null;
    if (/^of which residents/i.test(label)) key = 'commonsResidents';
    else if (/^of which open/i.test(label)) key = 'commonsOpen';
    else if (/^private(?! terraces| loggias| outdoor)/i.test(label)) key = 'private';
    else if (/^(shared rooms|commons)/i.test(label)) key = 'commons';
    else if (/^circulation/i.test(label)) key = 'circulation';
    else if (/^(overhead|plant)/i.test(label)) key = 'overhead';
    else if (/^enclosed gross/i.test(label)) key = 'gia';
    if (!key) continue;
    const vals = cells.slice(1);
    const rec = { key, line, label };
    if (vals.length >= 2) { rec.total = num(vals[0]); rec.perHH = num(vals[1]); } else rec.perHH = num(vals[0]);
    out.push(rec);
    if (key === 'commons') {
      const txt = vals.join(' ');
      for (const [k, re] of [['commonsResidents', /residents[’']?\s*([\d,]+(?:\.\d+)?)(?:\s*\(([\d.]+)\))?/i], ['commonsOpen', /open\s*([\d,]+(?:\.\d+)?)(?:\s*\(([\d.]+)\))?/i]]) {
        const m = txt.match(re);
        if (!m) continue;
        const a = num(m[1]), b2 = m[2] ? num(m[2]) : null;
        const r = { key: k, line, label: `${label} (embedded)` };
        if (a.v > 500) { r.total = a; if (b2) r.perHH = b2; } else r.perHH = a;
        out.push(r);
      }
    }
  }
  return out;
}
function part4() {
  say('## Part 4. Rationale schedules against the validator; venue labels');
  say();
  say('Claimed figures are parsed from the "Schedule" table of each docs/homes/<id>.md (line numbers given); computed figures are `validateBuilding(b).model.schedule` (`total` and `perHousehold`). '
    + 'A claim matches when it equals the computed figure rounded to the precision it is written in (±half a unit in its last place).');
  say();
  const rows = [], mism = [];
  for (const id of IDS) {
    const md = readFileSync(join(root, 'docs', 'homes', `${id}.md`), 'utf8');
    const { sch } = B[id];
    for (const c of parseSchedule(md)) {
      for (const [kind, claim, comp] of [['total m²', c.total, sch.total[c.key]], ['m² per household', c.perHH, sch.perHousehold[c.key]]]) {
        if (!claim) continue;
        const tol = 0.5 * 10 ** -claim.dp + 1e-9;
        const ok = Math.abs(claim.v - comp) <= tol;
        const r = [id, `${c.key} (${kind})`, `line ${c.line}`, String(claim.v.toLocaleString('en-US', { minimumFractionDigits: claim.dp })), comp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ok ? 'matches' : `**MISMATCH** (${(claim.v - comp).toFixed(2)})`];
        rows.push(r); if (!ok) mism.push(r);
      }
    }
    // the summary line
    const m = md.match(/(\d+) open venues serving about ([\d,]+) neighbours/i);
    if (m) {
      const t = B[id].tiers.summary;
      const ok = +m[1] === t.venues && m[2].replace(/,/g, '') === String(Math.round(t.neighbours / 10 ** Math.max(0, Math.floor(Math.log10(t.neighbours)) - 1)) * 10 ** Math.max(0, Math.floor(Math.log10(t.neighbours)) - 1));
      const r = [id, 'summary line', 'text', `${m[1]} venues, about ${m[2]}`, `${t.venues} venues, ${n0(t.neighbours)} (${t.line})`, ok ? 'matches' : '**MISMATCH**'];
      rows.push(r); if (!ok) mism.push(r);
    }
  }
  say(table(['Building', 'Figure', 'Where', 'Claimed', 'Computed', 'Verdict'], rows));
  say();
  say(`${mism.length} mismatch(es).`);
  say();
  // "enclosed gross" includes open-air circulation
  say('"Enclosed gross" on the pages and in the rationales is the schedule\'s `gia` = private + commons + circulation + overhead, and `circulation` includes the roofed but open-air decks and galleries (`openCirculation`). The truly enclosed figure is lower:');
  say();
  say(table(['Building', 'Labelled "enclosed gross" m²/hh', 'of which open-air circulation', 'Enclosed, without open-air circulation', 'Check: private + commons + circulation + overhead'],
    IDS.map((id) => { const p = B[id].sch.perHousehold; return [id, n1(p.gia), n1(p.openCirculation), n1(p.gia - p.openCirculation), n1(p.private + p.commons + p.circulation + p.overhead)]; })));
  say();
  // labels
  say('### Venue labels: the services model\'s standard venue name printed for a fraction of a venue');
  say();
  say('`tierReport` sets `label = dem.venueName` (src/homes/tiers.js line 237), and `openDemand` takes `venueName` from `h.name`, the hierarchy row in src/data/services.js (`L(\'neighbourhood\', \'Primary school, 450 pupils\', …)` at line 315, `\'Nursery, 80 children\'` at line 331). '
    + 'The page (`tierHtml`, the small line under each venue) and check.mjs (`tierText`, any pooled venue) print it whatever the catchment. Every services venue whose label names a capacity different from what is drawn:');
  say();
  const lab = V.filter((v) => v.basis === 'services').map((v) => {
    const h = hOf(v.service, v.level);
    const std = h.capPerDay; const unit = /pupils|children|seats|clinicians/.exec(h.name)?.[0] || 'visits a day';
    // what the drawn area holds in the label's own unit: pupils, children, seats (capacity per day = drawn / m2 per visit)
    // the label's own count (pupils, children, seats, clinicians) pro rata by area, as the validator assumes; else visits a day
    const cnt = /([\d,]+) (pupils|children|seats|clinicians)/.exec(h.name);
    const holdsTxt = cnt ? `${n0(+cnt[1].replace(/,/g, '') * v.drawn / (h.areaHa * 1e4))} ${cnt[2]}` : `${n0(v.capacity)} ${unit}`;
    return { v, h, holdsTxt, fraction: v.drawn / (h.areaHa * 1e4) };
  }).filter((q) => /\d/.test(q.h.name));
  say(table(['Building', 'Room(s)', 'Label printed', 'Drawn m²', 'Standard venue m²', 'Fraction of a standard venue', 'Drawn holds (at the model\'s m² per place)', 'Declared catchment'],
    lab.map((q) => [q.v.building, q.v.name, q.h.name, n0(q.v.drawn), n0(q.h.areaHa * 1e4), n2(q.fraction), q.holdsTxt, n0(q.v.people)])));
  say();
}

// ------------------------------------------------------------------ part 5
function part5(P3) {
  say('## Part 5. Numbers behind the recommended rule');
  say();
  const types = Object.entries(PER100K).flatMap(([id, lv]) => Object.entries(lv).map(([level, p]) => ({ id, level, p, perVenue: 1e5 / p, h: hOf(id, level) })))
    .filter((q) => q.h && (VENUE_TYPES.has(q.id) || CIVIC.has(q.id))).sort((a, b) => a.perVenue - b.perVenue);
  const sizes = [72, 120, 233, within5];
  say('Expected venues per building = people in the building ÷ the model\'s people per venue (PER100K in src/data/services.js, reference density). A building hosts a type as a matter of course only when that is near 1 or more; below that, only one building in N can.');
  say();
  say(table(['Type', 'Level', 'Standard venue', 'People per venue', ...sizes.map((s) => `Venues per ${n0(s)} people`), 'Indoor m²', 'Class'],
    types.map((q) => [q.id, q.level, q.h.name, n0(q.perVenue), ...sizes.map((s) => n2(s / q.perVenue)), n0(floorOf(q.id, q.h).indoor), classOf(q.id, q.level)])));
  say();
  say(Object.entries(CLASS).map(([k, v]) => `- ${v}`).join('\n'));
  say();
  // the block's venue list
  say(`A block = the people within a 5-minute walk (${n0(within5)}). Its venues of classes A and B (model, reference density):`);
  say();
  const blk = types.filter((q) => ['A', 'B'].includes(classOf(q.id, q.level)));
  say(table(['Type', 'Level', 'Venues per block', 'Indoor m² per block', 'Open ground m² per block'], blk.map((q) => { const f = floorOf(q.id, q.h), n = within5 / q.perVenue; return [q.id, q.level, n2(n), n0(n * f.indoor), n0(n * f.outdoor)]; })));
  const blkIndoor = blk.reduce((a, q) => a + within5 / q.perVenue * floorOf(q.id, q.h).indoor, 0);
  say();
  say(`Block total: ${n0(blkIndoor)} m² of indoor venue floor for ${n0(within5)} people = ${n2(blkIndoor / within5)} m² per person (reference-density counts; Part 3 uses the self-consistent city's).`);
  say();
  // per household type: in the building vs elsewhere
  const { MF, R } = P3;
  const hh = [['one-person (Crescent, HIGH)', R.crescent], ['one-person (Trefoil, HIGH)', R.trefoil], ['family (Family building, 4.31 people, 2.31 children)', R.family], ['older (Elder house, 2.25 people)', R.elder]];
  const share = (r, k, what) => r.ppl * MF.generalPerPerson(k, what) + r.kids * MF.perChild(k, what);
  say('Per household: what sits inside the residential building under the rule, and what sits elsewhere (indoor floor, m² per household, central demand; residents\' rooms at HIGH):');
  say();
  say(table(['Household', 'Residents\' rooms (need at HIGH)', 'Open rooms: block share, classes A+B', '**Inside the building**', 'Class C civic (15-min walk)', 'Class D civic (district, city)', 'Open ground (courts, playgrounds, fields)', 'Commons budget', 'Budget less inside'],
    hh.map(([name, r]) => { const ab = share(r, 'A', 'indoor') + share(r, 'B', 'indoor'); const inside = r.needHigh + ab; const og = ['A', 'B', 'C', 'D'].reduce((a, k) => a + share(r, k, 'outdoor'), 0);
      return [name, n1(r.needHigh), n1(ab), `**${n1(inside)}**`, n1(share(r, 'C', 'indoor')), n1(share(r, 'D', 'indoor')), n1(og), '185.8', n1(185.81 - inside)]; })));
  say();
}

if (JSON_OUT) { console.log(JSON.stringify({ venues: V }, null, 1)); process.exit(0); }
let P3 = null;
if (!PART || PART === '1') part1();
if (!PART || PART === '2') part2();
if (!PART || PART === '3' || PART === '5') { const before = out.length; P3 = part3(); if (PART === '5') out.length = before; }
if (!PART || PART === '4') part4();
if (!PART || PART === '5') part5(P3);
console.log(out.join('\n'));
void catchmentOf; void openDemand; void within15;
