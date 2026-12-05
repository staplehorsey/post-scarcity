// Reference Homes: the two kinds of shared space (HOMES_SPEC.md, "Two kinds of shared space").
//
//   access: 'residents'   private to the people who live in the building, chosen and re-fitted by their vote. Sized by the
//                         programme maths (programme.js) for the residents at the HIGH scenario, inside the comfort band.
//   access: 'open'        the building's share of the city's local venues: baths, restaurants, libraries, clinics, halls.
//                         Each declares the catchment it serves and is sized for it with the visit rates and capacities of
//                         the city's services model (src/data/services.js, src/services.js) where the two models have a
//                         matching type, and with the programme's time budget where they do not.
//
//   VENUE_OF                    the one table that reconciles programme room types with services venue types
//   catchmentOf(sp, use, opts)  who an open room serves: { people, walkMinutes, level, ... }
//   openDemand(use, c, opts)    visits on an average and a peak day, the area that is busy but comfortable
//   utilisationOf(...)          average-day and peak-day utilisation with the services model's status words
//   tierReport(model, opts)     the residents' and open rooms of a resolved building against the maths
//   tierText / tierHtml         the report for check.mjs and for the page
//
// Scenario names are the same in both models: 'low' | 'central' | 'high'. Plain data and pure functions; no DOM.
import { SERVICES, REF, catchmentRadiusKm } from '../data/services.js';
import { venuesNeeded, multiplierOf } from '../services.js';
import { ROOMS, COMFORT, SCENARIOS, BUDGET, useOf, requiredArea, capacityOf, programmeReport, reportLines, whyParts, sharedWhys, whyNotesHtml } from './programme.js';
import { checkOpen, drawnLabel, baseName } from './abundance.js';

const byId = Object.fromEntries(SERVICES.map((s) => [s.id, s]));
export const ACCESS = ['residents', 'open'];
export const ACCESS_LABEL = { residents: 'Residents’ rooms', open: 'Open rooms' };
export const ACCESS_NOTE = { residents: 'private to the people who live here, re-fitted by their vote', open: 'the building’s share of the neighbourhood’s venues: neighbours come and go' };

/**
 * The reconciliation table: programme room type (programme.js ROOMS, the `use` of a space) -> services venue type (SERVICES id).
 * `level` is the hierarchy level a room in a building normally is; `support` rooms have no visits of their own and are counted into
 * the venue they serve; null means the services model has no such venue and the programme's time budget sizes the room instead.
 */
export const VENUE_OF = {
  pool: { service: 'pools', level: 'neighbourhood', note: 'a 25 m pool hall; an aquatics centre is the district level' },
  spa: { service: 'thermal-baths', level: 'neighbourhood', note: 'hot and cold pools are the bath house' },
  sauna: { service: 'thermal-baths', level: 'neighbourhood', note: 'part of the bath house' },
  changing: { support: ['pools', 'thermal-baths', 'sports', 'canyon-park'], note: 'counted into the wet or dry venue on its floor' },
  gym: { service: null, note: 'the services model counts trips to pitches and courts, not to a gym: programme time budget' },
  studio: { service: null, note: 'as the gym' },
  climbing: { service: 'canyon-park', level: 'neighbourhood', note: 'the climbing hall' },
  court: { service: 'sports', level: 'neighbourhood', note: 'a ball court; a full-size field is the district level' },
  dining: { service: 'restaurants', level: 'neighbourhood', note: 'restaurant, dining hall' },
  cafe: { service: 'restaurants', level: 'neighbourhood', note: 'cafe, bar, tea house: the same venue type in the services model' },
  sharedkitchen: { support: ['restaurants', 'community-halls'], note: 'the kitchen of the restaurant or hall on its floor' },
  lounge: { service: null, note: 'no venue type: programme time budget' },
  games: { service: null, note: 'no venue type: programme time budget' },
  cinema: { service: null, note: 'the services model has live performance only: programme time budget' },
  library: { service: 'libraries', level: 'neighbourhood', note: 'a branch library; district and central libraries are larger levels' },
  cowork: { service: null, note: 'no venue type: programme time budget' },
  workshop: { service: 'community-halls', level: 'neighbourhood', note: 'the services type is "community hall and workshop"' },
  hall: { service: 'community-halls', level: 'neighbourhood', note: 'the same venue as the workshop' },
  music: { service: null, note: 'no venue type: programme time budget' },
  theatre: { service: 'theatres', level: 'neighbourhood', note: 'a playhouse; capacity is seats, open days are performances' },
  backstage: { support: ['theatres'], note: 'counted into the theatre' },
  quiet: { service: 'worship', level: 'neighbourhood', note: 'hall of worship or quiet' },
  growing: { service: 'glasshouse', level: 'district', note: 'gardens under glass: the district conservatory is the smallest level' },
  nursery: { service: 'nurseries', level: 'neighbourhood', note: 'capacity is children' },
  classroom: { service: 'primary-schools', level: 'neighbourhood', note: 'capacity is pupils' },
  play: { service: 'playgrounds', level: 'neighbourhood', note: 'indoor or outdoor play' },
  clinic: { service: 'clinics', level: 'neighbourhood', note: 'capacity is appointments a day' },
  treatment: { service: 'clinics', level: 'neighbourhood', note: 'treatment rooms are part of the clinic' },
  things: { service: 'grocery', level: 'neighbourhood', note: 'shops and market halls; a library of things is listed, not judged' },
  laundry: { service: null, residentsOnly: true, note: 'a residents\' room by nature' },
  guest: { service: null, residentsOnly: true, note: 'a residents\' room by nature' },
  care: { service: null, note: 'no standard in either model' },
};
/** Peak-day and crush factors for an open room with no matching venue type (this project's assumption: the services model's commonest pair). */
export const PEAK_DAY_DEFAULT = { peakDayFactor: 1.5, crushFactor: 1.5, util: 0.6, kind: 'assumption', note: 'restaurants, libraries and halls in the services model all use 1.5 and 1.3 to 1.5; 0.6 is its usual target utilisation' };
/** The band an open room may sit in, as a share of the area that is busy but comfortable (the validator's comfort band). */
export const OPEN_BAND = [COMFORT.under.value, COMFORT.over.value];

// ------------------------------------------------------------------ catchments

/** Every hierarchy level the services model names, with the catchment of its first use (minutes and mode). */
export const LEVELS = (() => { const m = {}; for (const s of SERVICES) for (const h of s.hierarchy) if (!m[h.level]) m[h.level] = { minutes: h.catchmentMin, mode: h.mode }; m.neighbourhood = { minutes: 5, mode: 'walk' }; m.district = { minutes: 15, mode: 'walk' }; return m; })();
/** People who live within `minutes` of a point, by `mode`, at the reference density (21,125 per km2). */
export function peopleWithin(minutes, mode = 'walk', density = REF.densityPerKm2) {
  const r = catchmentRadiusKm(minutes, mode);
  return Math.PI * r * r * density;
}
const _need = new Map();
/** People per venue of one type and level in the reference city (the population over the count venuesNeeded gives, unrounded). */
export function peoplePerVenue(serviceId, level, scenario = 'central') {
  const k = scenario;
  if (!_need.has(k)) _need.set(k, venuesNeeded(REF.population, { scenario, exact: true }));
  const l = _need.get(k).byId[serviceId]?.levels.find((q) => q.level === level);
  return l && l.count > 0 ? REF.population / l.count : null;
}
/** The hierarchy level of a service type nearest to a named level (the level itself when the type has it). */
function levelOf(S, name) {
  return S.hierarchy.find((h) => h.level === name) || null;
}

/**
 * Who an open room serves. `serves` is
 *   { people, walkMinutes }   the catchment itself: so many people, living within so many minutes' walk
 *   { walkMinutes }           everyone within that walk (shared with the other venues of its kind the city model puts there)
 *   'neighbourhood' | 'district' | any level name in src/data/services.js   one whole venue of that level, as the city counts them
 *   { level, people }         a named level with its own head count
 * Returns { ok, people, walkMinutes, level, service, h (the hierarchy row), within (people inside the walk), perVenue, source, error }.
 */
export function catchmentOf(serves, use, { scenario = 'central' } = {}) {
  const V = VENUE_OF[use] || {};
  const S = V.service ? byId[V.service] : null;
  const d = typeof serves === 'string' ? { level: serves } : serves && typeof serves === 'object' ? { ...serves } : null;
  if (!d) return { ok: false, error: 'no catchment: say serves: { people, walkMinutes } or name a level (\'neighbourhood\', \'district\')' };
  if (d.level == null && d.people == null && d.walkMinutes == null && d.catchment == null) return { ok: false, error: `serves: ${JSON.stringify(serves)} is not a catchment: an open room serves { people, walkMinutes } or a named level` };
  if (d.level != null && !LEVELS[d.level]) return { ok: false, error: `"${d.level}" is not a level of the services hierarchy (${Object.keys(LEVELS).join(', ')})` };
  // the level: the one named; else the level a room of this kind in a building normally is (VENUE_OF); else by the length of the walk
  const levelName = d.level ?? V.level ?? (d.walkMinutes != null && d.walkMinutes > 10 ? 'district' : 'neighbourhood');
  let h = S ? levelOf(S, levelName) : null, levelNote = null;
  if (S && !h) { h = S.hierarchy.find((q) => q.level === V.level) || S.hierarchy[0]; levelNote = `the services model has no ${levelName} level for ${S.name.toLowerCase()}; its ${h.level} level is used`; }
  // the catchment: the declared walk; else the venue level's own (on foot, by bike or by train); else the named level's
  const reach = d.walkMinutes != null ? { minutes: d.walkMinutes, mode: 'walk' } : h ? { minutes: h.catchmentMin, mode: h.mode } : LEVELS[levelName];
  const minutes = reach.minutes, mode = reach.mode, within = peopleWithin(minutes, mode);
  const perVenue = h ? peoplePerVenue(S.id, h.level, scenario) : null;
  let people = d.people ?? d.catchment ?? null, source;
  if (people != null) source = 'declared';
  else if (perVenue != null) { people = Math.min(within, perVenue); source = perVenue <= within ? `one ${h.level} venue's share of the ${Math.round(within).toLocaleString('en-US')} people within ${minutes} minutes` : `everyone within ${minutes} minutes`; }
  else { people = within; source = `everyone within ${minutes} minutes' walk`; }
  return { ok: true, people, walkMinutes: mode === 'walk' ? minutes : null, minutes, mode, level: h ? h.level : levelName, service: S ? S.id : null, h, within, perVenue, source, levelNote,
    over: d.people != null && d.walkMinutes != null && d.people > within * 1.25 ? within : null };
}

// ------------------------------------------------------------------ demand, capacity, utilisation

/** The status words of the services model (src/services.js utilisation()), for an average-day and a peak-day utilisation. */
export function statusOf(avg, peak, crushFactor) {
  return avg > crushFactor ? 'turned-away' : peak / crushFactor > 1 ? 'crush' : peak > 1 ? 'busy' : avg < 0.25 ? 'empty' : 'comfortable';
}
/** The word for one day: under a quarter of comfortable capacity is empty; over it is busy; over crush capacity is `over`. */
const dayWord = (u, crush, over) => (u < 0.25 ? 'empty' : u <= 1 ? 'comfortable' : u <= crush ? 'busy' : over);

/**
 * What a catchment asks of an open room of one kind.
 *   with a services venue type:  visits a year = people x visits per person x multiplier(scenario) x the level's share
 *                                average open day = that / open days;  peak day = average x the type's peak-day factor
 *                                a standard venue (areaHa) takes capPerDay comfortable visits a day, so one daily visit needs
 *                                areaHa x 10,000 / capPerDay m2;  required = average day / target utilisation x that
 *   without one:                 the programme's time budget for `people` (group 'all') at the same scenario
 * Returns { basis, visitsDay, peakDay, m2PerVisit, util, required, band, peakDayFactor, crushFactor, unit, perHead }.
 */
export function openDemand(use, c, { scenario = 'central' } = {}) {
  const S = c.service ? byId[c.service] : null, h = c.h;
  if (S && h) {
    const visitsYear = c.people * S.perCapitaVisits * multiplierOf(S, { scenario }) * h.share;
    const visitsDay = visitsYear / h.openDays, m2PerVisit = (h.areaHa * 1e4) / h.capPerDay;
    const required = (visitsDay / h.util) * m2PerVisit;
    return { basis: 'services', service: S.id, serviceName: S.name, venueName: h.name, level: h.level, visitsYear, visitsDay, peakDay: visitsDay * S.capacity.peakDayFactor, m2PerVisit, util: h.util, openDays: h.openDays,
      required, band: [required * OPEN_BAND[0], required * OPEN_BAND[1]], peakDayFactor: S.capacity.peakDayFactor, crushFactor: S.capacity.crushFactor, unit: 'visits a day', perHead: required / Math.max(1, c.people), standardM2: h.areaHa * 1e4, standardCap: h.capPerDay };
  }
  const R = ROOMS[use];
  if (!R || R.unsized || R.linked) return { basis: 'none', required: null, band: null };
  const q = requiredArea(use, { all: c.people, households: Math.max(1, Math.round(c.people / 2.5)) }, { scenario });
  // "visits" here are people present at the busiest hour of an average day; the room's capacity is people at once
  return { basis: 'programme', visitsDay: q.mean, peakDay: q.mean * PEAK_DAY_DEFAULT.peakDayFactor, designUsers: q.users, required: q.required, band: [q.required * OPEN_BAND[0], q.required * OPEN_BAND[1]], util: PEAK_DAY_DEFAULT.util,
    peakDayFactor: PEAK_DAY_DEFAULT.peakDayFactor, crushFactor: PEAK_DAY_DEFAULT.crushFactor, unit: q.mode === 'time' ? 'people at the busiest hour' : q.unit, perHead: q.perHead, mode: q.mode, binding: q.binding, min: q.min };
}

/** Utilisation of `drawn` m2 against a demand: comfortable capacity, average and peak day as shares of it, and the status words. */
export function utilisationOf(use, drawn, dem) {
  if (!dem || dem.required == null) return null;
  // services: a standard venue takes capPerDay comfortable visits a day, pro rata by area. Programme: people in the room at once
  // (its area over the area each needs), against the people present at the busiest hour of an average day.
  const capacity = dem.basis === 'services' ? drawn / dem.m2PerVisit : capacityOf(use, drawn);
  const avg = capacity > 0 ? dem.visitsDay / capacity : dem.visitsDay > 0 ? Infinity : 0, peak = avg * dem.peakDayFactor;
  return { capacity, crush: capacity * dem.crushFactor, avg, peak, peakOfCrush: peak / dem.crushFactor, status: statusOf(avg, peak, dem.crushFactor),
    average: dayWord(avg, dem.crushFactor, 'turned-away'), peakDay: dayWord(peak, dem.crushFactor, 'crush') };
}

// ------------------------------------------------------------------ the report

const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
/**
 * The two tiers of a resolved building.
 * Returns {
 *   declared (any room says access), complete (every commons room does), missing: [{ floor, id, name }], invalid: [...],
 *   area: { residents, open, undeclared, total }, perHousehold: { residents, open, total }, split: { residents, open } (shares of the declared area),
 *   residents: a programmeReport of the residents' rooms at HIGH, judged against need itself (no generosity),
 *   open: [{ key, use, label, service, venueName, level, rooms, drawn, people, walkMinutes, source, visitsDay, peakDay, capacity, required, band,
 *            ratio, utilAvg, utilPeak, status, average, peakDay (words), verdict, why, unit, fillsAt }],
 *   unsized: [...open rooms with no standard], errors: [{ floor, id, name, msg }],
 *   summary: { venues, neighbours, line } }
 */
export function tierReport(model, opts = {}) {
  const scenario = opts.scenario || 'central';
  const sch = model.schedule, H = Math.max(1, sch.households);
  const all = [];
  for (const fl of model.floors) for (const sp of fl.spaces) if (sp.cat === 'commons') all.push({ fl, sp });
  const declared = all.some((q) => q.sp.access != null);
  const missing = all.filter((q) => q.sp.access == null).map((q) => ({ floor: q.fl.id, id: q.sp.id, name: q.sp.name }));
  const invalid = all.filter((q) => q.sp.access != null && !ACCESS.includes(q.sp.access)).map((q) => ({ floor: q.fl.id, id: q.sp.id, name: q.sp.name, access: q.sp.access }));
  const sum = (acc) => all.filter((q) => q.sp.access === acc).reduce((a, q) => a + q.sp.area * q.fl.n, 0);
  const area = { residents: sum('residents'), open: sum('open'), undeclared: all.filter((q) => !ACCESS.includes(q.sp.access)).reduce((a, q) => a + q.sp.area * q.fl.n, 0) };
  area.total = area.residents + area.open + area.undeclared;
  const dec = area.residents + area.open;
  const out = { declared, complete: declared && !missing.length && !invalid.length, missing, invalid, area, households: sch.households,
    perHousehold: sch.households ? { residents: area.residents / H, open: area.open / H, undeclared: area.undeclared / H, total: area.total / H } : null,
    split: dec > 0 ? { residents: area.residents / dec, open: area.open / dec } : null, scenario, open: [], unsized: [], errors: [], demand: [], abundance: [], findings: [], legacy: 0, residents: null, summary: { venues: 0, neighbours: 0, line: null } };
  if (!declared) return out;

  // ---- residents' rooms: the programme maths at HIGH for the people who live here, judged against need itself
  out.residents = programmeReport(model, { scenario: 'high', absolute: true, filter: (sp) => sp.access !== 'open' });

  // ---- open rooms: pooled by what they are and who they serve
  const pools = new Map();
  const openRooms = all.filter((q) => q.sp.access === 'open');
  // ---- phase H6 (abundance.js): demand venues from the block's list, long-tail venues from the catalogue; rooms with no basis are an
  // error and are still reported the H5 way below (their declared catchments), so the old figures can be seen
  const h6 = checkOpen(model, { open: openRooms });
  out.demand = h6.demand; out.abundance = h6.abundance; out.findings = h6.findings; out.legacy = h6.legacy.length;
  out.area.demand = h6.demand.reduce((a, v) => a + v.drawn, 0); out.area.abundance = h6.abundance.reduce((a, v) => a + v.drawn, 0);
  out.area.legacy = h6.legacy.reduce((a, q) => a + q.sp.area * q.fl.n, 0);
  const legacyRooms = h6.legacy;
  const floorVenues = new Map(); // floor id -> Set of service ids with a room of their own there
  for (const { fl, sp } of legacyRooms) { const V = VENUE_OF[useOf(sp)]; if (V && V.service) (floorVenues.get(fl.id) || floorVenues.set(fl.id, new Set()).get(fl.id)).add(V.service); }
  const buildingVenues = new Set([...floorVenues.values()].flatMap((s) => [...s]));
  for (const { fl, sp } of legacyRooms) {
    const use = useOf(sp), V = use ? VENUE_OF[use] : null, R = use ? ROOMS[use] : null;
    const row = { floor: fl.id, floorName: fl.name, id: sp.id, name: sp.name, use, drawn: sp.area, n: fl.n, why: sp.programmeWhy || null, whyFrom: sp.programmeWhy ? sp.programmeWhyFrom || 'room' : null };
    if (V && V.residentsOnly) out.errors.push({ ...row, msg: `${sp.name} (${sp.id}) is a ${R.label.toLowerCase()}: a residents' room by nature, not an open one` });
    // a support room (changing, kitchen, backstage) joins the venue it serves: on its floor first, else anywhere in the building
    let effUse = use, support = false;
    if (V && V.support) {
      const here = floorVenues.get(fl.id) || new Set();
      const svc = V.support.find((s) => here.has(s)) || V.support.find((s) => buildingVenues.has(s));
      if (!svc) { out.unsized.push({ ...row, label: R ? R.label : 'No programme type', reason: 'no open venue for it to support' }); continue; }
      effUse = Object.keys(VENUE_OF).find((k) => VENUE_OF[k].service === svc); support = true;
    }
    const c = catchmentOf(sp.serves, effUse || use, { scenario });
    if (!c.ok) { out.errors.push({ ...row, msg: `${sp.name} (${sp.id}): ${c.error}` }); continue; }
    if (!use || !R || ((R.unsized || R.linked) && !c.service)) { out.unsized.push({ ...row, label: R ? R.label : 'No programme type', people: c.people, reason: 'no standard in either model' }); continue; }
    const k = `${c.service ? c.service + '/' + c.level : 'use:' + effUse}|${Math.round(c.people)}|${c.minutes}`;
    const pool = pools.get(k) || pools.set(k, { key: k, use: effUse, c, rows: [], drawn: 0, support: 0 }).get(k);
    pool.rows.push({ ...row, support }); pool.drawn += sp.area * fl.n; if (support) pool.support += sp.area * fl.n;
  }
  for (const pool of pools.values()) {
    const dem = openDemand(pool.use, pool.c, { scenario });
    if (dem.required == null) { for (const r of pool.rows) out.unsized.push({ ...r, label: ROOMS[pool.use]?.label || 'No programme type', people: pool.c.people, reason: 'no standard in either model' }); continue; }
    const u = utilisationOf(pool.use, pool.drawn, dem);
    const ratio = pool.drawn / dem.required;
    const verdict = ratio > OPEN_BAND[1] ? 'undersubscribed' : ratio < OPEN_BAND[0] ? 'too small' : 'fits';
    const low = openDemand(pool.use, pool.c, { scenario: 'low' }).required, high = openDemand(pool.use, pool.c, { scenario: 'high' }).required;
    out.open.push({
      // the label names the type; `holds` says what the drawn area holds (the standard venue's name was printed whatever was drawn:
      // "Primary school, 450 pupils" for a school drawn for 118)
      key: pool.key, use: pool.use, label: dem.basis === 'services' ? baseName(dem.venueName) : ROOMS[pool.use].label, holds: dem.basis === 'services' ? drawnLabel(pool.c.h, pool.drawn) : null, standardName: dem.venueName || null, basis: dem.basis, service: dem.service || null, serviceName: dem.serviceName || null, level: pool.c.level,
      rooms: pool.rows.map((r) => ({ floor: r.floor, id: r.id, name: r.name, drawn: r.drawn, n: r.n, support: r.support })), drawn: pool.drawn, supportArea: pool.support,
      people: pool.c.people, walkMinutes: pool.c.walkMinutes, minutes: pool.c.minutes, mode: pool.c.mode, within: pool.c.within, perVenue: pool.c.perVenue, source: pool.c.source, levelNote: pool.c.levelNote, overCatchment: pool.c.over,
      visitsDay: dem.visitsDay, peakVisits: dem.peakDay, unit: dem.unit, m2PerVisit: dem.m2PerVisit ?? null, util: dem.util, required: dem.required, band: dem.band, low, high, ratio,
      capacity: u.capacity, crushCapacity: u.crush, utilAvg: u.avg, utilPeak: u.peak, status: u.status, average: u.average, peakDay: u.peakDay, verdict,
      why: pool.rows.map((r) => r.why).find(Boolean) || null, ...whyParts(pool.rows), fillsAt: dem.perHead > 0 ? Math.round(pool.drawn / dem.perHead) : null, standardM2: dem.standardM2 ?? null,
    });
  }
  out.open.sort((a, b) => b.drawn - a.drawn);
  const venues = out.open.length, neighbours = out.open.reduce((m, v) => Math.max(m, v.people), 0);
  out.summary = { venues, neighbours: Math.round(neighbours), rooms: openRooms.length,
    line: venues ? `this building hosts ${venues} open venue${venues === 1 ? '' : 's'} serving about ${roundPeople(neighbours).toLocaleString('en-US')} neighbours` : openRooms.length ? 'this building has open rooms, none of them with a standard to size it by' : 'this building hosts no open venue' };
  if (out.demand.length || out.abundance.length) {
    const d = out.demand.length, a = out.abundance.length;
    out.summary.demand = d; out.summary.abundance = a;
    out.summary.line = `this building hosts ${d} neighbourhood venue${d === 1 ? '' : 's'} from the city model and ${a} long-tail venue${a === 1 ? '' : 's'} built because we can${venues ? `, and ${venues} open venue${venues === 1 ? '' : 's'} with no basis` : ''}`;
  }
  void r1; void SCENARIOS; void BUDGET;
  return out;
}
/** A head count rounded to two figures, for a sentence. */
export function roundPeople(p) {
  if (!(p > 0)) return 0;
  const k = 10 ** Math.max(0, Math.floor(Math.log10(p)) - 1);
  return Math.round(p / k) * k;
}

// ------------------------------------------------------------------ text and HTML

const f0 = (v) => (v == null || !isFinite(v) ? '-' : v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 100 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString());
const pc = (v) => (v == null ? '-' : !isFinite(v) ? 'over 999%' : `${Math.round(v * 100)}%`);
const escH = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const roomName = (v) => (v.rooms.length > 1 ? `${v.label} (${v.rooms.length} rooms)` : v.rooms[0].name);
const catchText = (v) => `${f0(v.people)} people${v.minutes ? `, ${v.minutes} min ${v.mode === 'walk' ? 'walk' : v.mode === 'bike' ? 'by bike' : 'by ' + v.mode}` : ''}`;

/** The tiers as plain text (check.mjs). */
export function tierText(t) {
  const L = [];
  if (!t.declared) { L.push('Two kinds of shared space: no room declares access: \'residents\' | \'open\''); return L.join('\n'); }
  const p = t.perHousehold;
  L.push(`Two kinds of shared space: residents' ${f0(t.area.residents)} m2${p ? ` (${f0(p.residents)} m2 per household)` : ''}, open ${f0(t.area.open)} m2${p ? ` (${f0(p.open)} m2 per household)` : ''}${t.area.undeclared > 0.5 ? `, undeclared ${f0(t.area.undeclared)} m2` : ''}${t.split ? `: ${pc(t.split.residents)} / ${pc(t.split.open)}` : ''}${p ? `; together ${f0(p.total)} m2 per household against ${BUDGET.value}` : ''}`);
  L.push(`  ${t.summary.line}`);
  const pad = (s, n) => String(s).padEnd(n).slice(0, n), num = (v, n = 8) => String(f0(v)).padStart(n);
  if (t.residents && t.residents.groups.length) {
    L.push(`  residents' rooms, sized at HIGH demand for the people who live here (band ${COMFORT.under.value} to ${COMFORT.over.value} x need)`);
    L.push(`    ${pad('room', 44)} ${pad('serves', 30)} ${'peak'.padStart(6)} ${'need m2'.padStart(8)} ${'drawn m2'.padStart(8)} ${'ratio'.padStart(6)}  verdict`);
    for (const r of reportLines(t.residents)) L.push(`    ${pad(r.room, 44)} ${pad(r.serves, 30)} ${num(r.users, 6)} ${num(r.required)} ${num(r.drawn)} ${String(Math.round(r.absoluteRatio * 100) / 100).padStart(6)}  ${r.verdict}${r.whyOwn ? ' (by choice: ' + r.whyOwn + ')' : ''}`);
    for (const q of sharedWhys(reportLines(t.residents))) L.push(`    by choice, for ${q.where}: ${q.why}`);
  }
  if (t.open.length) {
    L.push('  open rooms, sized for their catchment at central demand (the services model where it has the venue type)');
    L.push(`    ${pad('venue', 40)} ${pad('catchment', 26)} ${'avg day'.padStart(8)} ${'peak day'.padStart(8)} ${'holds'.padStart(7)} ${'need m2'.padStart(8)} ${'drawn m2'.padStart(8)} ${'use avg'.padStart(8)} ${'use peak'.padStart(8)}  status`);
    for (const v of t.open) L.push(`    ${pad(roomName(v), 40)} ${pad(catchText(v), 26)} ${num(v.visitsDay)} ${num(v.peakVisits)} ${num(v.capacity, 7)} ${num(v.required)} ${num(v.drawn)} ${pc(v.utilAvg).padStart(8)} ${pc(v.utilPeak).padStart(8)}  ${v.status} (average day ${v.average}, peak day ${v.peakDay})${v.verdict === 'fits' ? '' : ', ' + v.verdict}${v.whyOwn ? ' (by choice: ' + v.whyOwn + ')' : ''}${v.basis === 'programme' ? ' [time budget]' : ''}`);
  }
  for (const q of sharedWhys(t.open)) L.push(`    by choice, for ${q.where}: ${q.why}`);
  for (const v of t.unsized) L.push(`    ${pad(v.name, 40)} ${f0(v.drawn)} m2 open, not judged: ${v.reason}`);
  if (t.demand.length) {
    L.push('  neighbourhood venues from the city model (whole standard venues of the block\'s list; catchment from the model)');
    for (const v of t.demand) L.push(`    ${pad(v.rooms.map((r) => r.name).join(', '), 40)} ${pad(`${v.label}, ${v.holds}`, 34)} standard ${num(v.standard)} drawn ${num(v.drawn)}  ${v.verdict} (one per ${f0(v.perVenue)} people)`);
  }
  if (t.abundance.length) {
    L.push('  the long tail, built because we can (supply beyond measured demand: no catchment, no utilisation)');
    for (const v of t.abundance) L.push(`    ${pad(v.rooms.map((r) => r.name).join(', '), 40)} ${pad(v.holds, 22)} ${pad(v.name, 34)} standard ${num(v.standard)} drawn ${num(v.drawn)}  ${v.source ? v.source.title : 'estimate'}`);
  }
  return L.join('\n');
}

/** The tiers as an HTML fragment for the page: the split, then each tier's rooms with utilisation bars. */
export function tierHtml(t, { id = 'b' } = {}) {
  if (!t.declared) return `<p class="tiers__none">No shared room in this building says whether it is a residents' room or an open one yet (<code>access: 'residents' | 'open'</code>).</p>`;
  const p = t.perHousehold, total = Math.max(1e-9, t.area.total), H = Math.max(1, t.households || 1);
  const h6 = t.demand.length > 0 || t.abundance.length > 0;
  const seg = (k, a, label = k) => (a > 0.5 ? `<i class="tier-${k}" style="width:${Math.max(1, (a / total) * 100).toFixed(1)}%" title="${escH(label)}: ${f0(a)} square metres"></i>` : '');
  const fact = (k, label, a, small) => `<div><dt><span class="sw tier-${k}"></span>${label}</dt><dd>${f0(a)} m&sup2;<small>${p ? `${f0(a / H)} m&sup2; per household${small ? ' · ' + small : ''}` : small || ''}</small></dd></div>`;
  let h = `<div class="tiers" id="tiers-${escH(id)}"><h3 class="tiers__h">${h6 ? 'Three kinds of shared space' : 'Two kinds of shared space'}</h3>`;
  if (h6) {
    const ar = t.area, legacy = ar.legacy || 0;
    h += `<p class="sec-lede">Every shared room is a <strong>residents' room</strong> (${escH(ACCESS_NOTE.residents)}), a <strong>neighbourhood venue</strong> (a whole standard venue of the city's services model, from the list every 5-minute walk needs), or one of <strong>the long tail</strong>: venues built because the city can. The 185.81 m&sup2; per household is the three together.</p>`
      + `<div class="tiers__split" role="img" aria-label="Residents' rooms ${f0(ar.residents)} square metres, neighbourhood venues ${f0(ar.demand)}, the long tail ${f0(ar.abundance)}">${seg('residents', ar.residents, "residents' rooms")}${seg('demand', ar.demand, 'neighbourhood venues')}${seg('abundance', ar.abundance, 'the long tail')}${seg('open', legacy, 'open rooms with no basis')}${seg('undeclared', ar.undeclared)}</div>`
      + `<dl class="tiers__facts">${fact('residents', "Residents' rooms", ar.residents)}${fact('demand', 'Neighbourhood venues', ar.demand, 'from the city model')}${fact('abundance', 'The long tail', ar.abundance, 'supply beyond measured demand')}`
      + (legacy > 0.5 ? fact('open', 'Open, no basis', legacy, `${t.legacy} rooms: an error`) : '')
      + (p ? `<div><dt>Together</dt><dd>${f0(p.total)} m&sup2;<small>per household, against ${BUDGET.value}</small></dd></div>` : '')
      + (t.area.undeclared > 0.5 ? `<div><dt><span class="sw tier-undeclared"></span>Not declared</dt><dd>${f0(t.area.undeclared)} m&sup2;<small>${t.missing.length} rooms</small></dd></div>` : '') + '</dl>';
  } else {
    h += `<p class="sec-lede">Every shared room is either a <strong>residents' room</strong> (${escH(ACCESS_NOTE.residents)}) or an <strong>open room</strong> (${escH(ACCESS_NOTE.open)}). The 185.81 m&sup2; per household is the two together.</p>`
      + `<div class="tiers__split" role="img" aria-label="Residents' rooms ${f0(t.area.residents)} square metres, open rooms ${f0(t.area.open)} square metres">${seg('residents', t.area.residents)}${seg('open', t.area.open)}${seg('undeclared', t.area.undeclared)}</div>`
      + `<dl class="tiers__facts"><div><dt><span class="sw tier-residents"></span>Residents' rooms</dt><dd>${f0(t.area.residents)} m&sup2;${p ? `<small>${f0(p.residents)} m&sup2; per household${t.split ? ` · ${pc(t.split.residents)}` : ''}</small>` : ''}</dd></div>`
      + `<div><dt><span class="sw tier-open"></span>Open rooms</dt><dd>${f0(t.area.open)} m&sup2;${p ? `<small>${f0(p.open)} m&sup2; per household${t.split ? ` · ${pc(t.split.open)}` : ''}</small>` : ''}</dd></div>`
      + (p ? `<div><dt>Together</dt><dd>${f0(p.total)} m&sup2;<small>per household, against ${BUDGET.value}</small></dd></div>` : '')
      + (t.area.undeclared > 0.5 ? `<div><dt><span class="sw tier-undeclared"></span>Not declared</dt><dd>${f0(t.area.undeclared)} m&sup2;<small>${t.missing.length} rooms</small></dd></div>` : '') + '</dl>';
  }
  h += `<p class="tiers__line">${escH(t.summary.line.charAt(0).toUpperCase() + t.summary.line.slice(1))}.</p>`;
  const cls = (v) => (v === 'fits' || v === 'comfortable' ? 'ok' : v === 'busy' ? 'warn' : /far|turned|crush/.test(v) ? 'bad' : 'warn');
  if (t.residents && t.residents.groups.length) {
    const rows = reportLines(t.residents);
    if (h6) h += `<h4 class="tiers__h4"><span class="sw tier-residents"></span>Residents' rooms: need against drawn</h4>`;
    h += `<div class="table-scroll" tabindex="0" role="region" aria-label="Residents' rooms against the people who live here"><table class="sched prog__table tiers__table"><caption>Residents' rooms: sized for the people who live here at the high demand scenario, within ${COMFORT.under.value} to ${COMFORT.over.value} times need (m&sup2;)</caption><thead><tr><th scope="col">Room</th><th scope="col">Serves</th><th scope="col" class="num">At the peak</th><th scope="col" class="num">Need</th><th scope="col" class="num">Drawn</th><th scope="col">Drawn against need</th><th scope="col">Verdict</th></tr></thead><tbody>`;
    for (const r of rows) {
      const m = Math.max(r.drawn, r.required, 1e-9), wd = Math.max(1, Math.round((r.drawn / m) * 100)), wb = Math.max(1, Math.round((r.required / m) * 100));
      h += `<tr><th scope="row">${escH(r.room)}</th><td>${escH(r.serves)}</td><td class="num">${f0(r.users)} <small>${escH(r.unit)}</small></td><td class="num">${f0(r.required)}</td><td class="num">${f0(r.drawn)}</td>`
        + `<td><span class="prog__bars" role="img" aria-label="drawn ${f0(r.drawn)} square metres, need ${f0(r.required)}"><i class="d tier-residents" style="width:${wd}%"></i><i class="s" style="width:${wb}%"></i></span></td><td><span class="prog__v ${cls(r.verdict)}">${escH(r.verdict)}</span> <small>&times;${Math.round(r.absoluteRatio * 100) / 100}${r.whyOwn ? ' · by choice: ' + escH(r.whyOwn) : ''}</small></td></tr>`;
    }
    h += '</tbody></table></div>' + whyNotesHtml(rows);
  }
  if (t.demand.length) {
    h += `<h4 class="tiers__h4"><span class="sw tier-demand"></span>Neighbourhood venues, from the city model</h4><div class="table-scroll" tabindex="0" role="region" aria-label="Neighbourhood venues from the city model"><table class="sched prog__table tiers__table"><caption>Whole standard venues from the services model's list for a block (everyone within a 5-minute walk). The catchment is the model's share for each venue, not a figure the architect chose.</caption><thead><tr><th scope="col">Venue</th><th scope="col">Holds</th><th scope="col" class="num">Standard</th><th scope="col" class="num">Drawn</th><th scope="col">From the model</th><th scope="col">Verdict</th></tr></thead><tbody>`;
    for (const v of t.demand) h += `<tr><th scope="row">${escH(v.rooms.length > 1 ? `${v.label} (${v.rooms.length} rooms)` : v.rooms[0].name)}<small class="tiers__what">${escH(v.label)}</small></th><td>${escH(v.holds)}</td><td class="num">${f0(v.standard)}</td><td class="num">${f0(v.drawn)}</td>`
      + `<td><small>one per ${f0(v.perVenue)} people; ${f0(v.perBlock)} per 5-minute walk</small></td><td><span class="prog__v ${v.verdict === 'whole' ? 'ok' : 'bad'}">${escH(v.verdict)}</span> <small>&times;${Math.round(v.ratio * 100) / 100}</small></td></tr>`;
    h += '</tbody></table></div>';
  }
  if (t.abundance.length) {
    h += `<h4 class="tiers__h4"><span class="sw tier-abundance"></span>The long tail: built because we can</h4>`
      + `<p class="tiers__honest">This space is supply beyond measured demand: the city builds several times more shared room than today's habits would fill, so no catchment and no utilisation is claimed for these venues. Each says what it holds and where its space standard comes from.</p><ul class="tail">`;
    for (const v of t.abundance) {
      const src = v.source ? `<a href="${escH(v.source.url)}" rel="noopener">${escH(v.source.title)}</a>${v.basis === 'derived' ? ' (worked from its figures)' : ''}` : 'no source found: this project\'s estimate';
      const ok = v.ratio >= 0.85 && v.ratio <= 1.25;
      h += `<li class="tail__v"><span class="tail__holds">${escH(v.holds)}</span><span class="tail__name">${escH(v.rooms.length > 1 ? v.name : v.rooms[0].name)}${v.rooms.length === 1 && v.rooms[0].name !== v.name ? ` <small>${escH(v.name.toLowerCase())}</small>` : ''}</span>`
        + `<span class="tail__fam">${escH(v.familyName)}</span><span class="tail__area">${f0(v.drawn)} m&sup2; <small class="${ok ? '' : 'bad'}">standard ${f0(v.standard)}</small></span><span class="tail__src"><small>Space standard: ${src}</small></span></li>`;
    }
    h += '</ul>';
  }
  if (t.open.length || t.unsized.length) {
    if (h6) h += `<h4 class="tiers__h4"><span class="sw tier-open"></span>Open rooms with no basis</h4><p class="tiers__honest">Under phase H6 an open room must be a neighbourhood venue or a long-tail venue; these still declare their own catchments, which is an error. They are shown as phase H5 reported them.</p>`;
    h += `<div class="table-scroll" tabindex="0" role="region" aria-label="Open rooms against their catchments"><table class="sched prog__table tiers__table"><caption>Open rooms: sized for the neighbours they serve, with the city model's visit rates and capacities. The bar is how full the room is: the dark part an average day, the light part a peak day, against comfortable capacity (the tick) and crush capacity (the end of the track).</caption><thead><tr><th scope="col">Venue</th><th scope="col">Catchment</th><th scope="col" class="num">Average day</th><th scope="col" class="num">Peak day</th><th scope="col" class="num">Holds</th><th scope="col" class="num">Need</th><th scope="col" class="num">Drawn</th><th scope="col">How full</th><th scope="col">Status</th></tr></thead><tbody>`;
    for (const v of t.open) {
      // the track runs to crush capacity (or to the peak, if that is beyond it); comfortable capacity is marked on it
      const crush = v.crushCapacity / Math.max(1e-9, v.capacity), span = Math.max(crush, Math.min(v.utilPeak, crush * 1.6), 1e-9);
      const wa = Math.min(100, (v.utilAvg / span) * 100), wp = Math.min(100, (v.utilPeak / span) * 100), tick = Math.min(100, (1 / span) * 100);
      h += `<tr><th scope="row">${escH(roomName(v))}${v.basis === 'programme' ? ' <span class="tag" title="the city model has no venue of this kind: sized from the time budget">time budget</span>' : ''}<small class="tiers__what">${escH(v.basis === 'services' ? v.holds || v.label : ROOMS[v.use].label)}</small></th>`
        + `<td>${escH(catchText(v))}<small class="tiers__what">${escH(v.source)}</small></td><td class="num">${f0(v.visitsDay)} <small>${escH(v.basis === 'services' ? 'visits' : 'at the peak hour')}</small></td><td class="num">${f0(v.peakVisits)}</td><td class="num">${f0(v.capacity)}</td><td class="num">${f0(v.required)}</td><td class="num">${f0(v.drawn)}</td>`
        + `<td><span class="util" role="img" aria-label="average day ${pc(v.utilAvg)} of comfortable capacity, peak day ${pc(v.utilPeak)}"><i class="util__peak ${cls(v.peakDay)}" style="width:${wp.toFixed(1)}%"></i><i class="util__avg" style="width:${wa.toFixed(1)}%"></i><i class="util__tick" style="left:${tick.toFixed(1)}%"></i></span><small class="util__n">${pc(v.utilAvg)} · ${pc(v.utilPeak)}</small></td>`
        + `<td><span class="prog__v ${cls(v.status)}">${escH(v.status)}</span>${v.verdict !== 'fits' ? ` <small>${escH(v.verdict)}, &times;${Math.round(v.ratio * 100) / 100}</small>` : ''}${v.whyOwn ? `<small> · by choice: ${escH(v.whyOwn)}</small>` : ''}</td></tr>`;
    }
    for (const v of t.unsized) h += `<tr><th scope="row">${escH(v.name)}</th><td>${v.people ? f0(v.people) + ' people' : ''}</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td class="num">–</td><td class="num">${f0(v.drawn)}</td><td></td><td><small>not judged: ${escH(v.reason)}</small></td></tr>`;
    h += '</tbody></table></div>' + whyNotesHtml(t.open);
  }
  return h + '</div>';
}
