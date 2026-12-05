// Reference Homes toolkit, phase H5: node --test tests/homes-v3.test.mjs
// Access tiers (residents' rooms and open rooms), voting, angled geometry, skip-stop access, several structures, the symbol check.
// No test here measures wall-clock time.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/homes/geom.js';
import {
  rect, room, unit, door, entry, win, f, against, kitchenRun, put, gridFill, windowRhythm, frame, place, floor, building, space, core,
  resolveUnit, resolveBuilding, wallOf, bar, arcPlacement, arcStep, structuresOf, floorView, FURNITURE,
} from '../src/homes/schema.js';
import { validateBuilding, travelGrid, floorAngled, openThroughHomes, voteOf, compassOf, RULES } from '../src/homes/validate.js';
import { renderUnit, renderFloor, renderSection, renderSchedule, _drawWalls, _dimsText, _labelAngle } from '../src/homes/plan.js';
import { symbolTest, floorSilhouette, SYMBOL } from '../src/homes/symbol.js';
import * as T from '../src/homes/tiers.js';
import * as P from '../src/homes/programme.js';
import { SERVICES, BUILDING_INTERFACE, REF } from '../src/data/services.js';
import { utilisation, venuesNeeded } from '../src/services.js';
import sample from '../src/homes/buildings/sample.js';
import single from '../src/homes/buildings/single.js';
import { skipStop, twoBlocks, crescentBars, terraceAt } from './fixtures/homes-v3.mjs';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const clone = (x) => structuredClone(x);
const rules = (list) => new Set(list.map((m) => m.rule));
const flr = (b, id) => b.floors.find((x) => x.id === id);
const sp = (b, fid, id) => flr(b, fid).spaces.find((s) => s.id === id);
const okS = validateBuilding(sample);
// The sample as it was in phase H5: open rooms that declare their catchments (no basis). Phase H6 rejects that (open-basis errors), but
// the H5 machinery still reports such rooms, and the tests of that machinery below run on this fixture.
const sampleH5 = (() => {
  const b = clone(sample), g = flr(b, 'ground');
  const EAT = { people: 720, walkMinutes: 5 }, STAGE = { people: 9700, walkMinutes: 15 };
  const h5 = { restaurant: { serves: EAT }, kitchen: { serves: EAT, name: 'Shared kitchen' }, theatre: { serves: STAGE }, rehearsal: { serves: STAGE }, cafe: { serves: EAT },
    baths: { serves: 'neighbourhood' }, clinic: { serves: { people: 440, walkMinutes: 5 }, name: 'Clinic' }, play: { serves: { people: 200, walkMinutes: 5 } },
    class: { serves: { people: 85, walkMinutes: 5 }, name: 'Classroom', use: undefined }, makers: { serves: { people: 760, walkMinutes: 5 } } };
  for (const s of g.spaces.flat(Infinity)) {
    if (!h5[s.id]) continue;
    for (const k of ['basis', 'venue', 'capacity', 'count']) delete s[k];
    Object.assign(s, { access: 'open' }, h5[s.id]);
    if (s.use === undefined) delete s.use;
  }
  return b;
})();
const okH5 = validateBuilding(sampleH5);
const rot = (deg, o = [0, 0]) => (p) => G.applyT(G.compose(G.translateT(o[0], o[1]), G.compose(G.rotateT(deg), G.translateT(-o[0], -o[1]))), p);

// ================================================================ 1. access tiers

test('tiers: the reconciliation table names real programme rooms, real services types and levels they have', () => {
  const svc = Object.fromEntries(SERVICES.map((s) => [s.id, s]));
  for (const [use, v] of Object.entries(T.VENUE_OF)) {
    assert.ok(P.ROOMS[use], `${use} is a programme room type`);
    if (v.service) { assert.ok(svc[v.service], `${use}: ${v.service} is a services type`); assert.ok(svc[v.service].hierarchy.some((h) => h.level === v.level), `${use}: ${v.service} has a ${v.level} level`); }
    for (const s of v.support || []) assert.ok(svc[s], `${use} supports a real services type (${s})`);
    assert.ok(v.note, `${use} says why`);
  }
  // every programme room is in the table, one way or the other
  for (const use of Object.keys(P.ROOMS)) assert.ok(T.VENUE_OF[use], `${use} is reconciled`);
});

test('tiers: scenario names are the same in the programme and the services model', () => {
  assert.deepEqual(P.SCENARIOS, BUILDING_INTERFACE.scenarios);
  for (const s of SERVICES) for (const k of P.SCENARIOS) assert.ok(Number.isFinite(s.multiplier[k]), `${s.id} has a ${k} multiplier`);
});

test('tiers: a catchment is { people, walkMinutes } or a named level of the services hierarchy', () => {
  near(T.peopleWithin(5), Math.PI * (5 / 60 * 4.5 / 1.3) ** 2 * REF.densityPerKm2, 1e-6);
  const a = T.catchmentOf({ people: 720, walkMinutes: 5 }, 'dining');
  assert.ok(a.ok); assert.equal(a.people, 720); assert.equal(a.walkMinutes, 5); assert.equal(a.service, 'restaurants'); assert.equal(a.level, 'neighbourhood'); assert.equal(a.over, null);
  // a named level is one whole venue of that level as the city counts them: its share of the people within the level's catchment
  const n = T.catchmentOf('neighbourhood', 'dining');
  near(n.people, Math.min(T.peopleWithin(5), T.peoplePerVenue('restaurants', 'neighbourhood')), 1e-6);
  near(T.peoplePerVenue('restaurants', 'neighbourhood'), REF.population / venuesNeeded(REF.population, { exact: true }).byId.restaurants.levels[0].count, 1e-6);
  assert.equal(T.catchmentOf('district', 'pool').level, 'district');
  assert.equal(T.catchmentOf({ walkMinutes: 15 }, 'theatre').level, 'neighbourhood', 'a walk alone keeps the level a room in a building normally is');
  // no venue type: everyone within the walk
  const g = T.catchmentOf('neighbourhood', 'gym');
  assert.equal(g.service, null); near(g.people, T.peopleWithin(5), 1e-6);
  near(T.catchmentOf('district', 'gym').people, T.peopleWithin(15), 1e-6);
  assert.equal(T.catchmentOf('building', 'dining').ok, false); assert.match(T.catchmentOf('building', 'dining').error, /not a level/);
  assert.equal(T.catchmentOf(null, 'dining').ok, false);
  assert.equal(T.catchmentOf({ scope: 'public' }, 'dining').ok, false);
  assert.ok(T.catchmentOf({ people: 50000, walkMinutes: 5 }, 'dining').over > 5000, 'more people than live within the walk is noticed');
  assert.ok(T.catchmentOf('neighbourhood', 'growing').levelNote, 'a level the type does not have falls back, and says so');
});

test('tiers: an open room is sized with the services model\'s visit rates and capacities', () => {
  const svc = SERVICES.find((s) => s.id === 'restaurants'), h = svc.hierarchy[0];
  const c = T.catchmentOf({ people: 720, walkMinutes: 5 }, 'dining'), d = T.openDemand('dining', c);
  near(d.visitsDay, 720 * svc.perCapitaVisits * svc.multiplier.central * h.share / h.openDays, 1e-9);
  near(d.peakDay, d.visitsDay * svc.capacity.peakDayFactor, 1e-9);
  near(d.m2PerVisit, h.areaHa * 1e4 / h.capPerDay, 1e-9);
  near(d.required, d.visitsDay / h.util * d.m2PerVisit, 1e-9);
  // one whole venue of the level comes out at the standard venue's own size when demand sets the count
  const whole = T.openDemand('dining', T.catchmentOf('neighbourhood', 'dining'));
  near(whole.required, h.areaHa * 1e4, 0.5);
  // scenarios move it as the multiplier does
  near(T.openDemand('dining', c, { scenario: 'high' }).required / d.required, svc.multiplier.high / svc.multiplier.central, 1e-9);
  // a room with no venue type falls back on the programme's time budget for the catchment
  const g = T.openDemand('gym', T.catchmentOf({ people: 5000, walkMinutes: 5 }, 'gym'));
  assert.equal(g.basis, 'programme');
  near(g.required, P.requiredArea('gym', { all: 5000, households: 2000 }).required, 1e-9);
  assert.equal(T.openDemand('care', T.catchmentOf({ people: 500 }, 'care')).required, null);
});

test('tiers: utilisation on an average and a peak day uses the services model\'s status words, and agrees with it', () => {
  const svc = SERVICES.find((s) => s.id === 'restaurants'), h = svc.hierarchy[0];
  for (const [people, venues] of [[432, 1], [432, 3], [1500, 1], [5000, 1], [40, 1], [700, 1]]) {
    const theirs = utilisation('restaurants', { neighbourhood: venues }, people);
    const dem = T.openDemand('dining', T.catchmentOf({ people, walkMinutes: 5 }, 'dining'));
    const ours = T.utilisationOf('dining', venues * h.areaHa * 1e4, dem);
    near(ours.avg, theirs.avg, 1e-9); near(ours.peak, theirs.peak, 1e-9); near(ours.capacity, theirs.capacityPerDay, 1e-6);
    assert.equal(ours.status, theirs.status, `${people} people, ${venues} venues: ${ours.status}`);
    assert.ok(['empty', 'comfortable', 'busy', 'crush', 'turned-away'].includes(ours.status));
    assert.ok(['empty', 'comfortable', 'busy', 'turned-away'].includes(ours.average) && ['empty', 'comfortable', 'busy', 'crush'].includes(ours.peakDay));
  }
  assert.equal(T.statusOf(0.1, 0.15, 1.3), 'empty'); assert.equal(T.statusOf(0.6, 0.9, 1.3), 'comfortable'); assert.equal(T.statusOf(0.8, 1.2, 1.3), 'busy');
  assert.equal(T.statusOf(1.0, 1.5, 1.3), 'crush'); assert.equal(T.statusOf(1.4, 2.1, 1.3), 'turned-away');
});

test('tiers: the sample declares both kinds; the schedule and the report give their areas per household and the split', () => {
  const t = okH5.tiers, m = okH5.metrics, sch = okH5.model.schedule;
  assert.equal(t.declared, true); assert.equal(t.complete, true); assert.equal(t.missing.length, 0);
  near(t.area.residents + t.area.open, sch.total.commons, 1e-6);
  near(sch.total.commonsResidents, t.area.residents, 1e-6); near(sch.total.commonsOpen, t.area.open, 1e-6);
  near(sch.perHousehold.commonsResidents + sch.perHousehold.commonsOpen, sch.perHousehold.commons, 1e-6);
  near(t.split.residents + t.split.open, 1, 1e-9);
  near(m.tiers.residentsPerHousehold + m.tiers.openPerHousehold, m.commonsPerHousehold, 0.02);
  // the 185.81 m2 rule is on the sum
  assert.ok(Math.abs(m.commonsDeviation) <= RULES.commonsTol && !rules(okH5.errors).has('commons-area'));
  // the summary line
  assert.equal(t.summary.venues, t.open.length);
  assert.match(t.summary.line, /^this building hosts \d+ open venues serving about [\d,]+ neighbours$/);
  assert.equal(t.summary.neighbours, Math.round(Math.max(...t.open.map((v) => v.people))));
  assert.match(m.tiers.summary, /hosts 7 open venues/);
  // support rooms join the venue they serve: the kitchen and the coffee bar are in the restaurant's row, the rehearsal room in the theatre's
  const eat = t.open.find((v) => v.service === 'restaurants');
  assert.deepEqual(eat.rooms.map((r) => r.id).sort(), ['cafe', 'kitchen', 'restaurant']); assert.ok(eat.supportArea > 60);
  assert.deepEqual(t.open.find((v) => v.service === 'theatres').rooms.map((r) => r.id).sort(), ['rehearsal', 'theatre']);
  for (const v of t.open) { assert.ok(v.utilAvg > 0 && v.utilPeak >= v.utilAvg - 1e-9 && v.capacity > 0, v.label); near(v.ratio, v.drawn / v.required, 1e-9); }
  // residents' rooms are sized at HIGH against need itself
  assert.equal(t.residents.scenario, 'high'); assert.equal(t.residents.absolute, true); assert.equal(t.residents.generosity, 1);
  assert.equal(m.programme.scenario, 'high'); assert.equal(m.programme.tier, 'residents');
  for (const g of t.residents.groups) near(g.required, P.requiredArea(g.use, P.groupsOf(okH5.model), { scenario: 'high' }).required, 1e-6);
  assert.ok(!t.residents.rows.some((r) => ['restaurant', 'theatre', 'baths'].includes(r.id)), 'open rooms are not judged against the residents');
});

test('rule no-access: an error once any room declares it; a warning when none does; not for a civic building', () => {
  assert.equal(rules(okH5.errors).has('no-access'), false); assert.equal(rules(okH5.warnings).has('no-access'), false);
  const b = clone(sampleH5); delete sp(b, 'ground', 'cafe').access;
  const r = validateBuilding(b);
  const e = r.errors.filter((x) => x.rule === 'no-access');
  assert.equal(e.length, 1); assert.match(e[0].msg, /Coffee bar/); assert.equal(e[0].where, 'floor ground');
  const b2 = clone(sampleH5); sp(b2, 'ground', 'cafe').access = 'public';
  assert.match(validateBuilding(b2).errors.find((x) => x.rule === 'no-access').msg, /'public' is not one of/);
  // none declared: one warning, and the programme falls back to judging everything against the residents
  const b3 = clone(sampleH5);
  for (const fl of b3.floors) { delete fl.access; for (const s of fl.spaces) delete s.access; }
  const r3 = validateBuilding(b3);
  assert.equal(r3.errors.filter((x) => x.rule === 'no-access').length, 0);
  assert.equal(r3.warnings.filter((x) => x.rule === 'no-access').length, 1);
  assert.equal(r3.tiers.declared, false); assert.equal(r3.metrics.programme.scenario, 'central'); assert.equal(r3.metrics.programme.tier, null);
  const civic = validateBuilding(twoBlocks());
  assert.equal(rules(civic.warnings).has('no-access'), false);
});

test('rule residents-oversized and open-undersubscribed: warnings with the numbers; programmeWhy waives them', () => {
  // the sample waives its sizes (a worked example); take the waiver away
  const b = clone(sampleH5); delete b.programmeWhy;
  const r = validateBuilding(b);
  const ro = r.warnings.filter((x) => x.rule === 'residents-oversized');
  assert.ok(ro.length >= 3, 'the landing rooms are far bigger than sixteen households need');
  assert.match(ro[0].msg, /at the high scenario about [\d.]+ .* need [\d.]+ m2 \(the band is [\d.]+ to [\d.]+ m2\): it is [\d.]+ times its need/);
  assert.equal(rules(r.errors).has('programme-oversized'), false); assert.equal(rules(r.warnings).has('programme-oversized'), false);
  assert.equal(rules(r.warnings).has('open-undersubscribed'), false, 'the open rooms of the sample fit their catchments');
  // an open room with too few people to fill it
  const b2 = clone(sampleH5); delete b2.programmeWhy;
  sp(b2, 'ground', 'makers').serves = { people: 200, walkMinutes: 5 };
  const w = validateBuilding(b2).warnings.find((x) => x.rule === 'open-undersubscribed');
  assert.match(w.msg, /Workshop \(makers\): 103\.\d+ m2 drawn as an open community hall and workshop for 200 people within 5 minutes; about [\d.]+ visits a day on an average day and [\d.]+ on a peak day, against a comfortable capacity of [\d.]+ \(\d+% and \d+%: \w+\)/);
  assert.match(w.msg, /Busy but comfortable would be [\d.]+ m2 \(the band is [\d.]+ to [\d.]+ m2\)/);
  // too many: the room is too small, and turned-away is an error
  const b3 = clone(sampleH5); delete b3.programmeWhy;
  sp(b3, 'ground', 'makers').serves = { people: 5000, walkMinutes: 5 };
  const r3 = validateBuilding(b3);
  assert.ok(r3.errors.some((x) => x.rule === 'programme-undersized' && /makers/.test(x.msg) && /turned-away/.test(x.msg)));
  // a reason given: listed, not flagged
  const b4 = clone(sampleH5); delete b4.programmeWhy;
  Object.assign(sp(b4, 'ground', 'makers'), { serves: { people: 200, walkMinutes: 5 }, programmeWhy: 'kept for the school next door' });
  const r2 = validateBuilding(b4);
  assert.equal(r2.warnings.some((x) => x.rule === 'open-undersubscribed'), false);
  assert.ok(r2.metrics.tiers.waived.some((q) => q.rooms.includes('makers')));
});

test('rule open-catchment: an open room must name a catchment; a head count no walk can supply is flagged', () => {
  const b = clone(sampleH5); sp(b, 'ground', 'clinic').serves = 'building';
  assert.match(validateBuilding(b).errors.find((x) => x.rule === 'open-catchment').msg, /Clinic.*not a level/);
  const b2 = clone(sampleH5); sp(b2, 'ground', 'clinic').serves = { people: 40000, walkMinutes: 5 };
  assert.match(validateBuilding(b2).warnings.find((x) => x.rule === 'open-catchment').msg, /only about 5,500 live that near/);
  const b3 = clone(sampleH5); Object.assign(sp(b3, 'home', 'north'), { type: 'guestsuite', access: 'open', serves: 'neighbourhood' });
  assert.ok(validateBuilding(b3).errors.some((x) => x.rule === 'open-catchment' && /residents' room by nature/.test(x.msg)));
});

test('rule open-through-homes: an open room reached only past front doors is an error; ground-floor rooms are not', () => {
  assert.equal(rules(okH5.errors).has('open-through-homes'), false);
  assert.deepEqual(openThroughHomes(okH5.model), []);
  // the landing lounge on the floors of flats opens off the landing the front doors are on
  const b = clone(sampleH5); Object.assign(sp(b, 'home', 'north'), { access: 'open', serves: { people: 300, walkMinutes: 5 } });
  const e = validateBuilding(b).errors.filter((x) => x.rule === 'open-through-homes');
  assert.equal(e.length, 1);
  assert.match(e[0].msg, /Landing lounge \(north\) is an open room, but a neighbour can reach it from the street only by passing Landing on Floors of flats \(front doors open onto it\)/);
  // an open room behind a residents' room
  const b2 = clone(sampleH5); sp(b2, 'ground', 'gardenroom').access = 'residents';
  flr(b2, 'ground').doors = flr(b2, 'ground').doors.flat(Infinity).filter((d) => !(d.a === 'baths' && d.b === 'out'));
  assert.match(validateBuilding(b2).errors.find((x) => x.rule === 'open-through-homes').msg, /Bath house.*Garden room.*residents' room/);
  // an open room with no door at all
  const b4 = clone(sampleH5); flr(b4, 'ground').doors = flr(b4, 'ground').doors.flat(Infinity).filter((d) => d.a !== 'clinic' && d.b !== 'clinic');
  assert.match(validateBuilding(b4).errors.find((x) => x.rule === 'open-through-homes').msg, /Clinic.*no route was found/);
});

test('tiers on the page: tints and legend on the plan, the two tiers and utilisation bars in the report, rows in the schedule', () => {
  const svg = renderFloor(sampleH5, 'ground', { width: 1200 });
  assert.match(svg, /class="tier tier-open"/); assert.match(svg, /class="tier tier-residents"/);
  assert.match(svg, /Open rooms: neighbours come and go/); assert.match(svg, /Residents’ rooms: private to the house/);
  assert.ok(!/tier-/.test(renderFloor(sampleH5, 'ground', { width: 1200, tiers: false })));
  assert.match(renderFloor(sample, 'home', { width: 1200 }), /tier-residents/);
  const html = T.tierHtml(okH5.tiers, { id: 'sample' });
  assert.match(html, /Two kinds of shared space/); assert.match(html, /tiers__split/);
  assert.equal((html.match(/class="util"/g) || []).length, okH5.tiers.open.length, 'one utilisation bar per open venue');
  assert.match(html, /util__avg/); assert.match(html, /util__peak/); assert.match(html, /util__tick/);
  assert.match(html, /This building hosts 7 open venues serving about 41,000 neighbours\./);
  for (const w of ['comfortable', 'busy']) assert.ok(html.includes(`>${w}<`), `status word ${w} is shown`);
  const whole = P.programmeHtml(okH5.tiers.residents, { id: 'sample', tiers: { html, open: okH5.tiers.open, line: okH5.tiers.summary.line } });
  assert.match(whole, /Does the space fit the people\?/); assert.match(whole, /of 7 open venues fit their catchment/);
  const text = T.tierText(okH5.tiers);
  assert.match(text, /residents' 1,34\d m2 \(83\.\d m2 per household\), open 1,60\d m2 \(10\d m2 per household\): 45% \/ 55%/);
  assert.match(text, /sized at HIGH demand/); assert.match(text, /average day comfortable, peak day/);
  const sched = renderSchedule(sample);
  assert.match(sched, /of which residents' rooms/); assert.match(sched, /of which open rooms/); assert.match(sched, /open room</);
  assert.match(T.tierHtml(validateBuilding(twoBlocks()).tiers), /No shared room in this building says/);
});

// ================================================================ 2. voting and re-fit

test('voting: a floor state may carry { voted, by, tally }; the plan shows the badge; state-area still guards areas', () => {
  const st = flr(sample, 'home').states[0];
  assert.equal(st.voted, 2031);
  const v = voteOf(st);
  assert.deepEqual([v.ok, v.year, v.by, v.tally.for, v.tally.against], [true, 2031, 'the eight households of the landing', 6, 2]);
  assert.equal(v.text, 'Voted in 2031 by the eight households of the landing (6 to 2)');
  assert.equal(voteOf({ voted: 2030, tally: [9, 1, 2] }).text, 'Voted in 2030 (9 to 1, 2 not voting)');
  assert.equal(voteOf({ voted: 2030, tally: 'by show of hands' }).text, 'Voted in 2030 (by show of hands)');
  assert.equal(voteOf({ voted: 'last spring' }).ok, false);
  assert.deepEqual(okS.metrics.votes.map((q) => [q.floor, q.state, q.year]), [['home', 'refit', 2031]]);
  const svg = renderFloor(sample, 'home', { width: 1200, state: 'refit' });
  assert.match(svg, /class="g-vote"/); assert.match(svg, /Voted in 2031 by the eight households of the landing \(6 to 2\)/); assert.match(svg, /voted in 2031/);
  assert.ok(!/g-vote/.test(renderFloor(sample, 'home', { width: 1200 })), 'no badge on the floor as drawn');
  assert.equal(floorView(resolveBuilding(sample), 'home', { state: 'refit' }).spaces.find((s) => s.id === 'north').name, 'Music corner');
  // a vote that is not a year
  const b = clone(sample); flr(b, 'home').states[0].voted = 'last spring';
  assert.ok(validateBuilding(b).errors.some((x) => x.rule === 'schema' && /is not a year/.test(x.msg)));
  // the vote re-fits residents' rooms: a voted state that changes an open room is questioned
  const b2 = clone(sample); flr(b2, 'ground').states = [{ id: 'v', name: 'New bar', voted: 2032, spaces: { kitchen: { name: 'Wine bar' } } }];
  assert.match(validateBuilding(b2).warnings.find((x) => x.rule === 'vote-scope').msg, /Test kitchen.*open room/);
  // a voted state that redraws the floor is still held to the floor's areas
  const b3 = clone(sample), g = flr(b3, 'ground');
  g.states = [{ id: 'v', name: 'Smaller', voted: 2032, spaces: g.spaces.flat(Infinity).filter((s) => s.id !== 'cafe') }];
  assert.ok(validateBuilding(b3).errors.some((x) => x.rule === 'state-area'));
});

// ================================================================ 3. angled geometry

test('geometry: oriented box, rectangle at any angle, diameter, bearings', () => {
  const r = rect(2, 3, 29.03, 14.4).map(rot(16, [5, 5]));
  const o = G.obb(r);
  near(o.w, 29.03, 1e-6); near(o.h, 14.4, 1e-6); near(o.angle, 16, 1e-6);
  assert.equal(G.isRectAny(r), true); assert.equal(G.isOrtho(r), false); assert.equal(G.isOrtho(rect(0, 0, 2, 3)), true);
  assert.equal(G.isRectAny([[0, 0], [4, 0], [5, 3], [0, 3]]), false);
  near(G.diameter([r]), Math.hypot(29.03, 14.4), 1e-6);
  const up = G.obb(rect(0, 0, 3, 7)); near(up.w, 7); near(up.h, 3); assert.equal(up.angle, 90);
  // a triangle: its tightest box lies along one side
  const tri = G.obb([[0, 0], [10, 0], [10, 3]]); near(tri.w * tri.h, 30, 1e-6);
  near(G.sheetBearing([0, -1]), 0); near(G.sheetBearing([1, 0]), 90); near(G.sheetBearing([0, 1]), 180); near(G.sheetBearing([-1, 0]), 270);
  const v = G.bearingVec(16); near(G.sheetBearing(v), 16, 1e-9);
  assert.deepEqual(G.lineMeet([0, 0], [1, 0], [3, -2], [0, 1]).map((x) => Math.round(x * 1e6) / 1e6), [3, 0]);
  assert.equal(G.lineMeet([0, 0], [1, 0], [0, 1], [1, 0]), null);
});

const turned = (deg) => {
  const u0 = unit({
    id: 'q', outline: rect(0, 0, 12, 8),
    rooms: [room('entry', 'entry', rect(0, 0, 2, 4)), room('living', 'living', rect(2, 0, 6, 4)), room('kitchen', 'kitchen', rect(8, 0, 4, 4)), room('hall', 'hall', rect(0, 4, 2, 4)), room('bed', 'bedroom', rect(2, 4, 6, 4)), room('terrace', 'terrace', rect(8, 4, 4, 4))],
    doors: [entry('entry', { at: [0, 2] }), door('entry', 'living'), door('entry', 'hall'), door('hall', 'bed'), door('kitchen', 'terrace', { kind: 'glazed' }), door('living', 'kitchen')],
    windows: [win('living', 'N'), win('kitchen', 'E'), win('bed', 'S')], furniture: [against(rect(2, 4, 6, 4), 'W', 'bed.double', 1)],
  });
  const at = bar(12, 8, { at: [20, 20], bearing: deg });
  return { b: building({ id: 't', plate: at.corners, units: { q: u0 }, floors: [floor({ id: 'f', levels: 0, units: [place('q', { ...at, label: 'Q' })] })] }), at };
};

test('place(): a unit at any angle keeps its areas, walls, doors, windows and furniture', () => {
  for (const deg of [16, 33.3, 120, 344]) {
    const { b, at } = turned(deg), m = resolveBuilding(b), p = m.floors[0].units[0], base = m.units.get('q');
    near(G.polyArea(p.outline), 96, 1e-6); near(p.unit.rooms.reduce((a, r) => a + G.polyArea(r.poly), 0), 96, 1e-6);
    // the outline is the bar's corners
    for (const c of at.corners) assert.ok(p.outline.some((q) => G.dist(q, c) < 1e-6), `${deg}: corner ${c}`);
    assert.equal(G.polyInside(p.outline, m.floors[0].plate[0], 0.01), true);
    assert.equal(p.unit.doors.length, base.doors.length); assert.equal(p.unit.windows.length, 3); assert.equal(p.unit.walls.length, base.walls.length);
    // every door and window still lies on a wall of its room, and window normals turn with the home
    for (const w of p.unit.windows) { const r = p.unit.roomById.get(w.room); assert.ok(G.onBoundary(w.c, r.poly, 1e-6)); near(Math.hypot(w.n[0], w.n[1]), 1, 1e-9); }
    near(G.sheetBearing(p.unit.windows[0].n), deg % 360, 1e-6); // the living room's north window now looks along the bearing
    for (const d of p.unit.doors) assert.ok(p.unit.rooms.some((r) => G.onBoundary(d.c, r.poly, 1e-6)));
    const bed = p.unit.furniture[0]; assert.ok(G.polyInside(bed.poly, p.unit.roomById.get('bed').poly, 0.01), 'the bed turned with its room');
    near(p.rot, deg % 360, 1e-9);
    const tilt = ((deg % 90) + 90) % 90; near(p.tilt, tilt > 45 ? tilt - 90 : tilt, 1e-9);
    // placements at different angles are different homes to the stacking rule
    assert.match(p.key, new RegExp(`/${Math.round((deg % 360) * 1000) / 1000}/`.replace('.', '\\.')));
  }
  const m0 = resolveBuilding(turned(90).b); assert.equal(m0.floors[0].units[0].tilt, 0);
});

test('bar() and arcPlacement(): six bars of the Sun Crescent, tangent to a 110 m circle and turned 16 degrees to each other', () => {
  const step = arcStep(110, 29.03, 14.4);
  near(step, 16.07, 0.01);
  const { bars } = crescentBars(2);
  // the massing study's corners for homes c2 and c3 (docs/homes/massing-study.md, y north there, so y is flipped here)
  const c2 = [[-28.7, 10.2], [-30.8, -4.0], [-2.0, -8.1], [0, 6.2]];
  for (const q of c2) assert.ok(bars[0].corners.some((c) => G.dist(c, q) < 0.06), `corner ${q} of the study`);
  // they touch at their inner corners and open 4 m at the outer side
  near(G.dist(bars[0].corners[2], bars[1].corners[3]), 0, 1e-6);
  near(G.dist(bars[0].corners[1], bars[1].corners[0]), 2 * 14.4 * Math.sin((step / 2) * Math.PI / 180), 1e-6);
  near(G.dist(bars[0].corners[1], bars[1].corners[0]), 4.03, 0.01);
  for (const b of bars) { near(G.polyArea(b.corners), 29.03 * 14.4, 1e-6); near(Math.hypot(b.centre[0], b.centre[1] - 110), 110, 1e-6); const bb = G.bbox(b.corners); near(b.at[0], bb.x0); near(b.at[1], bb.y0); }
  near(bars[1].rot - bars[0].rot + 360, step, 1e-9);
  // a count, a step and explicit bearings; the circle's centre can be given
  const six = arcPlacement(110, 6, 16);
  assert.deepEqual(six.map((p) => p.bearing), [-40, -24, -8, 8, 24, 40]);
  const odd = arcPlacement(50, 3, [-45.2, -29.1, -8], { centre: [0, 110] });
  near(odd[2].at[0], 50 * Math.sin(-8 * Math.PI / 180), 1e-9); near(odd[2].at[1], 110 - 50 * Math.cos(8 * Math.PI / 180), 1e-9);
  // anchors: the outer or the inner long face on the point
  const out = bar(20, 10, { at: [0, 0], bearing: 0, anchor: 'outer' }), inn = bar(20, 10, { at: [0, 0], bearing: 0, anchor: 'inner' });
  near(out.centre[1], 5); near(inn.centre[1], -5);
  // place() takes it as it is
  const u0 = unit({ id: 'E', outline: rect(0, 0, 29.03, 14.4), rooms: [room('r', 'living', rect(0, 0, 29.03, 14.4))] });
  const m = resolveBuilding(building({ id: 'c', plate: crescentBars(6).plate, units: { E: u0 }, floors: [floor({ id: 'f', levels: 0, units: crescentBars(6).bars.map((b, i) => place('E', { ...b, label: `c${i}` })) })] }));
  assert.equal(m.floors[0].units.length, 6);
  assert.equal(m.issues.length, 0);
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) assert.equal(G.polysOverlap(m.floors[0].units[i].outline, m.floors[0].units[j].outline), false);
  assert.equal(rules(validateBuilding(m.spec).errors).has('unit-outside-plate'), false);
});

test('win(), door() and wallOf() on walls that are not N, E, S or W', () => {
  const tr = rot(30, [0, 0]);
  const A = rect(0, 0, 6, 4).map(tr), B = rect(6, 0, 4, 4).map(tr);
  const u0 = resolveUnit(unit({ id: 'a', outline: rect(0, 0, 10, 4).map(tr), rooms: [room('a', 'living', A), room('b', 'bedroom', B)],
    doors: [door('a', 'b', { w: 0.9 }), entry('a', { at: tr([0, 2]) })],
    windows: [win('a', 'N', { w: 2 }), win('a', { facing: 210 }, { w: 2 }), win('b', 'E', { w: 1.5 }), win('b', 1, { w: 1.2 })] }));
  assert.equal(u0.issues.length, 0, JSON.stringify(u0.issues));
  near(G.sheetBearing(u0.windows[0].n), 30, 1e-6);   // 'N' picks the wall that looks most nearly north (30 degrees)
  near(G.sheetBearing(u0.windows[1].n), 210, 1e-6);  // a true bearing
  near(G.sheetBearing(u0.windows[2].n), 120, 1e-6);  // 'E'
  near(G.sheetBearing(u0.windows[3].n), 120, 1e-6);  // an edge index
  for (const w of u0.windows) near(G.dist(w.p1, w.p2), w.w, 1e-9);
  const d = u0.doors[0];
  near(G.dist(d.p1, d.p2), 0.9, 1e-9); near(G.dist(d.c, tr([6, 2])), 0, 1e-6);
  near(Math.abs(d.dir[0] * Math.cos(Math.PI / 6) + d.dir[1] * Math.sin(Math.PI / 6)), 0, 1e-9); // along the shared wall, which runs across the long axis
  // a wall at 45 degrees is nobody's north or east: say which by bearing or by index
  const dia = [[0, 0], [4, 0], [6, 2], [6, 6], [0, 6]];
  assert.equal(wallOf(dia, 'N').len, 4); near(wallOf(dia, { facing: 45 }).len, Math.hypot(2, 2), 1e-9); near(wallOf(dia, 1).bearing, 45, 1e-9);
  assert.equal(wallOf([[0, 0], [4, 0], [0, 4]], { facing: 45 }), null, 'no wall within 45 degrees of that bearing'); near(wallOf(dia, { facing: 200 }).bearing, 180);
  // the start of a wall is its west end
  const wl = wallOf(A, 'N'); assert.ok(wl.a[0] < wl.b[0]); near(wl.len, 6, 1e-9); near(wl.bearing, 30, 1e-6);
  // a rectangular room is found the old way
  const sq = resolveUnit(unit({ id: 'sq', rooms: [room('a', 'living', rect(0, 0, 6, 4))], windows: [win('a', 'S', { w: 2 })] }));
  near(sq.windows[0].c[1], 4);
});

test('against(), kitchenRun(), put(), gridFill() and windowRhythm() in rooms at an angle', () => {
  const tr = rot(16, [3, 2]);
  const R = { id: 'r', shape: rect(0, 0, 8, 6).map(tr) };
  const res = (items) => resolveUnit(unit({ id: 'x' + Math.random(), outline: R.shape, rooms: [room('r', 'living', R.shape)], furniture: items })).furniture;
  const wallDist = (pt, a, b) => Math.abs((pt[0] - a[0]) * (b[1] - a[1]) - (pt[1] - a[1]) * (b[0] - a[0])) / G.dist(a, b);
  for (const edge of ['N', 'E', 'S', 'W']) {
    const wl = wallOf(R, edge);
    const [it] = res([against(R, edge, 'sofa.3', 1.5)]);
    assert.ok(G.polyInside(it.poly, R.shape, 0.01), `${edge}: inside the room`);
    // its back (the first edge of its footprint) lies on the wall, 1.5 m from the wall's start
    near(wallDist(it.poly[0], wl.a, wl.b), 0, 1e-6); near(wallDist(it.poly[1], wl.a, wl.b), 0, 1e-6);
    near(Math.min(G.dist(it.poly[0], wl.a), G.dist(it.poly[1], wl.a)), 1.5, 1e-6);
    near(G.polyArea(it.poly), FURNITURE['sofa.3'].w * FURNITURE['sofa.3'].d, 1e-6);
    // centred, from the far end, and stood off the wall
    const [c] = res([against(R, edge, 'sofa.3', 'c')]);
    const mid = [(c.poly[0][0] + c.poly[1][0]) / 2, (c.poly[0][1] + c.poly[1][1]) / 2]; near(G.dist(mid, [(wl.a[0] + wl.b[0]) / 2, (wl.a[1] + wl.b[1]) / 2]), 0, 1e-6);
    const [e] = res([against(R, edge, 'sofa.3', -1)]); near(Math.min(G.dist(e.poly[0], wl.b), G.dist(e.poly[1], wl.b)), 1, 1e-6);
    const [g] = res([against(R, edge, 'sofa.3', 1, { gap: 0.3 })]); near(wallDist(g.poly[0], wl.a, wl.b), 0.3, 1e-6);
  }
  // an unturned rectangle gives exactly what it always gave
  assert.deepEqual(against(rect(0, 0, 8, 6), 'S', 'sofa.3', 1), f('sofa.3', 1, 6 - 0.95, { rot: 180 }));
  // a kitchen run: worktop, sink, hob and fridge in a row along the wall, tagged for the triangle
  const run = res(kitchenRun(R, 'N', 0.5, { w: 3.6 }));
  assert.deepEqual(run.map((q) => q.kind), ['counter', 'sink', 'hob', 'fridge']);
  for (const q of run) assert.ok(G.polyInside(q.poly, R.shape, 0.01), `${q.kind} inside`);
  assert.deepEqual(run.map((q) => q.tag).filter(Boolean), ['sink', 'hob', 'fridge']);
  // put(): the centre at a fraction of the room's own sides; the piece turns with the room
  const [t] = res([put(R, 'table.round', { fx: 0.25, fy: 0.5 })]);
  near(G.dist(G.centroid(t.poly), tr([2, 3])), 0, 1e-6);
  const [t2] = res([put(R, 'sofa.3', { fx: 0.5, fy: 0.5, rot: 90 })]); near(G.dist(G.centroid(t2.poly), tr([4, 3])), 0, 1e-6); assert.ok(G.polyInside(t2.poly, R.shape, 0.01));
  near(G.obb(t2.poly).angle, 16 - 90 + 180 > 90 ? 16 - 90 : 16 + 90, 1e-6);
  // gridFill(): a grid along the room's own sides, every piece inside
  const grid = res(gridFill(R, 'table.cafe', { dx: 2, dy: 2.4, margin: 0.6 }));
  assert.equal(grid.length, gridFill(rect(0, 0, 8, 6), 'table.cafe', { dx: 2, dy: 2.4, margin: 0.6 }).length);
  for (const q of grid) assert.ok(G.polyInside(q.poly, R.shape, 0.01));
  // a room with a slanting wall that is not a rectangle keeps only the pieces that fit
  const trap = [[0, 0], [10, 0], [6, 6], [0, 6]];
  const kept = gridFill(trap, 'table.cafe', { dx: 2, dy: 2.4, margin: 0.6 });
  assert.ok(kept.length > 0 && kept.length < gridFill(rect(0, 0, 10, 6), 'table.cafe', { dx: 2, dy: 2.4, margin: 0.6 }).length);
  for (const q of kept) for (const c of rect(q.x, q.y, 0.7, 1.5)) assert.ok(G.pointInPoly(c, trap));
  // windowRhythm(): one window per bay along the turned wall, each given its true bearing
  const wr = windowRhythm(R, 'N', { bay: 4, w: 1.8 });
  assert.equal(wr.length, 2); near(wr[0].facing, 16, 1e-6);
  const un = resolveUnit(unit({ id: 'wr', outline: R.shape, rooms: [room('r', 'living', R.shape)], windows: wr }));
  assert.equal(un.windows.length, 2); assert.equal(un.issues.length, 0);
  near(G.dist(un.windows[0].c, tr([2, 0])), 0, 1e-6); near(G.dist(un.windows[1].c, tr([6, 0])), 0, 1e-6);
});

test('frame() at any angle: spaces, doors, furniture and windows swing together; windows keep a true bearing', () => {
  const items = frame({ at: [10, 5], rot: 16 }, [space('a', 'lounge', rect(0, 0, 6, 4)), space('b', 'lounge', rect(6, 0, 4, 4)), door('a', 'b', { at: [6, 2] }), win('a', 'N', { w: 2 }), win('b', 'E', { w: 1.5 }), f('sofa.3', 1, 0.2), against(rect(0, 0, 6, 4), 'S', 'bookshelf', 1)]);
  near(items[3].facing, 16, 1e-9); near(items[4].facing, 106, 1e-9);
  const sq = frame({ at: [0, 0], rot: 90 }, [win('a', 'N')]); assert.equal(sq[0].edge, 'E'); assert.equal(sq[0].facing, undefined);
  const b = building({ id: 'fr', civic: true, plate: G.rect(0, 0, 10, 4).map(rot(16)).map(([x, y]) => [x + 10, y + 5]), floors: [floor({ id: 'f', levels: 0, spaces: items.slice(0, 2), doors: [items[2]], windows: items.slice(3, 5), furniture: items.slice(5) })] });
  const m = resolveBuilding(b), fl = m.floors[0];
  assert.equal(m.issues.length, 0, JSON.stringify(m.issues));
  assert.equal(fl.doors.length, 1); assert.equal(fl.windows.length, 2);
  near(G.sheetBearing(fl.windows[0].n), 16, 1e-6); near(G.sheetBearing(fl.windows[1].n), 106, 1e-6);
  for (const it of fl.furniture) assert.equal(it.room, 'a');
  assert.equal(fl.spaces[0].isRect, true);
  // walls at an angle are found and typed as on a square plan: each room's outside walls, and the one party wall
  assert.equal(fl.walls.filter((w) => w.type === 'ext').length, 6); assert.equal(fl.walls.filter((w) => w.type === 'int').length, 1);
  // (and a wall cut by a neighbour's corner is merged back into one run, as on a square plan)
  const three = resolveBuilding(building({ id: 'm3', civic: true, plate: rect(0, 0, 10, 8).map(rot(16)), floors: [floor({ id: 'f', levels: 0, spaces: frame({ rot: 16 }, [space('a', 'lounge', rect(0, 0, 10, 4)), space('b', 'lounge', rect(0, 4, 5, 4)), space('c', 'lounge', rect(5, 4, 5, 4))]) })] })).floors[0];
  assert.equal(three.walls.filter((w) => w.type === 'ext' && w.ids[0] === 'a').length, 3, 'north, east and west of room a: each one run');
  const r = validateBuilding(b);
  for (const rule of ['space-outside-plate', 'furniture-outside', 'window-not-exterior', 'space-overlap', 'schema']) assert.equal(rules([...r.errors, ...r.warnings]).has(rule), false, rule);
});

test('renderer: room sizes, labels and stairs follow a room that stands at an angle', () => {
  assert.equal(_dimsText({ isRect: true, bbox: G.bbox(rect(0, 0, 12, 7.2)), poly: rect(0, 0, 12, 7.2) }), '12 × 7.2 m');
  const turnedR = rect(0, 0, 12, 7.2).map(rot(16, [4, 4]));
  assert.equal(_dimsText({ isRect: true, bbox: G.bbox(turnedR), poly: turnedR }), '12 × 7.2 m');
  assert.match(_dimsText({ isRect: false, bbox: G.bbox([[0, 0], [10, 0], [10, 3]]), poly: [[0, 0], [10, 0], [10, 3]] }), /^about /);
  near(_labelAngle(turnedR), 16, 1e-6); assert.equal(_labelAngle(rect(0, 0, 3, 9)), 0);
  near(_labelAngle(rect(0, 0, 12, 7.2).map(rot(70))), -20, 1e-6); // never more than 45 degrees off level
  assert.equal(_labelAngle([[0, 0], [10, 0], [10, 1], [1, 9]]), 0, 'a shape far from a rectangle keeps level text');
  const svg = renderFloor(sample, 'ground', { width: 1400 });
  // the reading room (the H5 classroom) of the turned wing: its true size in the readout, its label set along it
  assert.match(svg, /data-name="Reading room"[^>]*data-dims="12 × 9\.6 m"/);
  assert.match(svg, /<text class="lb lb-name"[^>]*transform="rotate\(16\)"[^>]*>Reading room<\/text>/);
  assert.match(svg, /<text class="lb lb-name" x="[\d.-]+" y="[\d.-]+" font-size="[\d.]+">Restaurant<\/text>/, 'a room square to the sheet keeps level text');
  // a home placed at 16 degrees: one label along it; with room names on, each room's label too
  const home = renderFloor(sample, 'home', { width: 800 });
  assert.match(home, /transform="rotate\(16\)"[^>]*>A south-east<\/text>/);
  const rooms = renderFloor(sample, 'home', { width: 2600, rooms: true });
  assert.ok((rooms.match(/transform="rotate\(16\)"/g) || []).length > 20);
  // the maisonettes of the turned wing have their own stairs: drawn in their own frame and turned
  assert.match(renderFloor(sample, 'duplex-entry', { width: 1400 }), /class="g-core-turned" transform="rotate\(/);
  // dimension strings: a unit with a slanting wall gets a dimension along it
  const wedge = unit({ id: 'wd', outline: [[0, 0], [10, 0], [8, 6], [0, 6]], rooms: [room('r', 'living', [[0, 0], [10, 0], [8, 6], [0, 6]])] });
  const us = renderUnit(building({ id: 'w', units: { wd: wedge }, floors: [] }), 'wd', { width: 900, dims: true });
  assert.match(us, new RegExp(`rotate\\(-?[\\d.]+\\)" font-size="[\\d.]+">${Math.hypot(2, 6).toFixed(2)}</text>`));
});

test('renderer: walls meeting at an angle are mitred; square corners are drawn as they always were', () => {
  const pts = (svg) => [...svg.matchAll(/M([^Z]+)Z/g)].map((m) => m[1].split('L').map((q) => q.trim().split(' ').map((v) => Number(v) / 100)));
  // two outside walls (0.3 m) meeting at 60 degrees at the origin
  const a = [10, 0], b = [10 * Math.cos(Math.PI / 3), 10 * Math.sin(Math.PI / 3)];
  const polys = pts(_drawWalls([{ a: [0, 0], b: a, type: 'ext' }, { a: [0, 0], b, type: 'ext' }], []).poche);
  // the mitre reaches the point where the two outer faces meet: th/2 / sin(30 degrees) from the corner, on the bisector away from the room
  const apex = [-0.3 * Math.cos(Math.PI / 6), -0.3 * Math.sin(Math.PI / 6)];
  assert.ok(polys.some((q) => q.length === 4 && q.some((v) => G.dist(v, apex) < 0.002)), 'a four-point mitre with its apex on the bisector');
  // neither wall runs past the corner
  for (const q of polys.filter((x) => x.length === 4 && !x.some((v) => G.dist(v, apex) < 0.002))) for (const v of q) assert.ok(v[0] * Math.cos(Math.PI / 6) + v[1] * Math.sin(Math.PI / 6) > -0.16);
  // a very sharp corner is bevelled, not spiked
  const sharp = pts(_drawWalls([{ a: [0, 0], b: [10, 0], type: 'ext' }, { a: [0, 0], b: [10 * Math.cos(0.15), 10 * Math.sin(0.15)], type: 'ext' }], []).poche);
  for (const q of sharp) for (const v of q) assert.ok(Math.hypot(v[0], v[1]) < 10.3, 'no spike');
  assert.ok(sharp.some((q) => q.length === 3));
  // a square corner: two rectangles, each carried half a thickness past the corner, no joint piece
  const sq = pts(_drawWalls([{ a: [0, 0], b: [10, 0], type: 'ext' }, { a: [0, 0], b: [0, 10], type: 'ext' }], []).poche);
  assert.equal(sq.length, 2); assert.ok(sq[0].some((v) => Math.abs(v[0] + 0.15) < 1e-6));
  // a square corner turned 16 degrees is still a square corner
  const r16 = rot(16);
  assert.equal(pts(_drawWalls([{ a: [0, 0], b: r16([10, 0]), type: 'ext' }, { a: [0, 0], b: r16([0, 10]), type: 'ext' }], []).poche).length, 2);
  // the sample's joint (a wedge of landing) and its turned wing draw without NaN at every scale
  for (const w of [700, 1400, 3000]) for (const fid of ['ground', 'home', 'duplex-entry', 'roof']) assert.ok(!/NaN|undefined/.test(renderFloor(sample, fid, { width: w })));
});

test('travel on an angled floor: a finer grid with sixteen neighbours reads within 3% of the true distance', () => {
  for (const deg of [16, 13.3, 26.6, 37, 45, 60, 81]) {
    const tr = rot(deg, [0, 0]);
    const corridor = rect(0, 0, 60, 2.4).map(tr), stair = rect(-3, 0, 3, 2.4).map(tr);
    const fl = { bbox: G.bbox([...corridor, ...stair]), spaces: [{ id: 'c', walk: true, parts: [corridor] }], cores: [{ id: 's', kind: 'stair', poly: stair }], doors: [], opens: [], units: [] };
    assert.equal(floorAngled(fl), true);
    const g = travelGrid(fl);
    assert.equal(g.step, RULES.gridStepAngled); assert.equal(g.angled, true);
    for (const along of [10, 30, 55]) {
      const k = g.cellNear(tr([along, 1.2]));
      assert.ok(k >= 0);
      const err = g.maps[0][k] / along - 1;
      assert.ok(err > -0.03 && err < 0.035, `${deg} degrees, ${along} m: reads ${g.maps[0][k].toFixed(2)} (${(err * 100).toFixed(1)}%)`);
      // the trace of the path walks down the field to the stair
      const path = g.trace(g.maps[0], k);
      assert.ok(g.maps[0][path[path.length - 1]] <= g.step * 1.01 + 1e-6);
    }
    // the old eight-neighbour grid on the same corridor, for the record: up to 8% long between the axes and the diagonals
    const g8 = travelGrid(fl, 0.3, [], { angled: false });
    const e8 = g8.maps[0][g8.cellNear(tr([55, 1.2]))] / 55 - 1;
    if (deg === 16) assert.ok(e8 > 0.05, `eight neighbours read ${(e8 * 100).toFixed(1)}% long at 16 degrees`);
  }
  // a floor square to the sheet is measured exactly as before
  const sq = { bbox: G.bbox(rect(-3, 0, 63, 2.4)), spaces: [{ id: 'c', walk: true, parts: [rect(0, 0, 60, 2.4)] }], cores: [{ id: 's', kind: 'stair', poly: rect(-3, 0, 3, 2.4) }], doors: [], opens: [], units: [] };
  assert.equal(floorAngled(sq), false); assert.equal(travelGrid(sq).step, RULES.gridStep);
});

test('the sample with its wing turned 16 degrees: walkability, sightlines, travel, sound and sun all run on angled geometry', () => {
  assert.deepEqual(okS.errors, []); assert.deepEqual(okS.warnings, []);
  const m = okS.metrics, home = okS.model.floors.find((q) => q.id === 'home');
  const se = home.units.find((p) => p.label === 'A south-east');
  near(se.rot, 16); near(se.tilt, 16); near(G.polyArea(se.outline), 26.4 * 16.8, 1e-6);
  assert.equal(floorAngled(home), true);
  // the sightline through the glazed door of the turned play room still lands
  const s = m.sightlines.find((q) => q.name === 'Indoor play from the coffee bar'); assert.ok(s.visible && s.fraction > 0.05);
  // the turned home's front door reaches two stairs, and its terrace is read by its true bearing (south and east, turned 16 degrees)
  assert.ok(m.maxTravel < 30 && m.maxDeadEnd < RULES.deadEndWarn);
  assert.deepEqual(m.terraceBearings['home:A south-east'].slice().sort((a, b) => a - b), [106, 196]);
  assert.deepEqual(m.terraces['home:A south-east'].slice().sort(), ['east', 'south']);
  assert.deepEqual(m.terraceBearings['home:A north-west'].slice().sort((a, b) => a - b), [0, 270]);
  // the units of the turned wing are no different from their square twins: same checks, same numbers
  assert.equal(m.units.A.homeTravel, validateBuilding(sample).metrics.units.A.homeTravel);
  // the plate's diagonal is the plate's own, not its bounding box's
  assert.ok(m.stairSeparation > 30);
});

test('rule terrace-north: judged by the true bearing of the open side, with building.north', () => {
  for (const [deg, north, warn, bearing] of [[0, 0, true, 0], [16, 0, true, 16], [60, 0, true, 60], [75, 0, false, 75], [180, 0, false, 180], [300, 0, true, 300], [60, 30, true, 30], [20, 300, false, 80]]) {
    const r = validateBuilding(terraceAt(deg, north));
    near(r.metrics.terraceBearings['f:T'][0], bearing, 0.05);
    assert.equal(r.warnings.some((w) => w.rule === 'terrace-north'), warn, `turned ${deg}, north ${north}: bearing ${bearing}`);
  }
  near(compassOf(G.bearingVec(16), 0).bearing, 16, 1e-9);
});

// ================================================================ 4. skip-stop access

test('skip-stop: a home entered from a deck with its rooms a private flight down (entryLevel)', () => {
  const r = validateBuilding(skipStop()), m = r.model, W = m.units.get('W');
  assert.equal(W.entryLevel, 1); assert.equal(W.nLevels, 2);
  assert.equal(resolveUnit(unit({ id: 'auto', levels: [{ rooms: [room('a', 'living', rect(0, 0, 4, 4))] }, { rooms: [room('b', 'entry', rect(0, 0, 4, 4))], doors: [entry('b', { at: [2, 0] })] }] })).entryLevel, 1, 'found from the front door when not declared');
  // counted once, on the deck floor, where its front door is
  assert.equal(m.schedule.households, 4);
  assert.deepEqual(m.schedule.floors.map((q) => [q.id, q.units]), [['ground', 0], ['down', 0], ['deck', 4]]);
  assert.deepEqual(m.floors.find((q) => q.id === 'deck').units.map((p) => [p.base.id, p.part, p.isEntry]), [['W', 1, true], ['W', 1, true], ['F', 0, true], ['F', 0, true]]);
  assert.deepEqual(m.floors.find((q) => q.id === 'down').units.map((p) => p.isEntry), [false, false]);
  near(W.privateArea, 24 * 17.8 - 7.5 * 2.4 + 9, 1e-6);
  const e = rules(r.errors);
  for (const rule of ['duplex-stack', 'duplex-escape', 'entry-not-on-circulation', 'travel-distance', 'one-escape', 'escape-travel', 'two-stairs', 'stair-separation', 'no-entry', 'unreachable', 'no-internal-stair', 'stair-aligned', 'stair-size', 'unit-overlap', 'space-outside-plate', 'step-free'])
    assert.equal(e.has(rule), false, rule);
  // the escape route follows the private stair up to the deck and on to two separated stairs
  const mu = r.metrics.units.W;
  assert.ok(mu.homeTravel > 3.6 + 15, `the far corner of the lower level to the front door, by the stair: ${mu.homeTravel} m`);
  assert.equal(mu.entryLevel, 1); assert.deepEqual(mu.stepFreeLevels, [false, true]);
  assert.ok(r.metrics.maxEscapeTravel > mu.homeTravel && r.metrics.maxEscapeTravel <= RULES.totalTravel);
  assert.ok(r.metrics.maxTravel > 0 && r.metrics.maxDeadEnd <= RULES.deadEnd);
  assert.ok(r.metrics.stairSeparation >= 40);
  // the walk-down floor has no corridor, and needs none
  assert.equal(m.floors.find((q) => q.id === 'down').spaces.length, 0);
});

test('skip-stop: the level away from the door needs a protected stair or its own way out; the parts must stack about the entry level', () => {
  const bad = validateBuilding(skipStop({ protectedStair: false }));
  assert.match(bad.errors.find((x) => x.rule === 'duplex-escape').msg, /level 0 of this home, a flight below its front door, has no escape of its own/);
  const off = validateBuilding(skipStop({ wLowerLevel: 3 }));
  const st = off.errors.filter((x) => x.rule === 'duplex-stack');
  assert.equal(st.length, 4);
  assert.ok(st.some((x) => /level 0 of unit W is not placed directly below it on level 1/.test(x.msg)) && st.some((x) => /with no entry level above it on level 4/.test(x.msg)));
  // declared the other way up (entryLevel 0), the same drawings are stacked wrongly: the pod would be the lower level
  assert.match(validateBuilding(skipStop({ entryLevel: 0 })).errors.find((x) => x.rule === 'no-entry').msg, /entryLevel says the front door is on level 0 of this home, but it is drawn on level 1/);
});

test('skip-stop: step-free is reported level by level, and a step-free home must be on a floor where a lift can be reached', () => {
  const r = validateBuilding(skipStop());
  assert.deepEqual(r.metrics.stepFree, { homes: 2, of: 4, levels: { 1: { homes: 0, stepFree: 0, deck: false, liftStops: true }, 2: { homes: 4, stepFree: 2, deck: true, liftStops: true } } });
  // without a lift on the deck the flats are not step-free, and saying they are is an error
  const no = validateBuilding(skipStop({ lift: false }));
  assert.equal(no.metrics.stepFree.homes, 0);
  assert.equal(no.errors.filter((x) => x.rule === 'step-free' && /no passenger lift can be reached from its front door on level 2/.test(x.msg)).length, 2);
  // a home on two levels is never step-free, whatever it says
  assert.equal(validateBuilding(skipStop({ accessibleF: false })).metrics.stepFree.homes, 0);
  assert.deepEqual(okS.metrics.stepFree.levels[3], { homes: 8, stepFree: 0, deck: true, liftStops: true });
  assert.equal(okS.metrics.stepFree.levels[1].stepFree, 2); assert.equal(okS.metrics.stepFree.homes, 4);
});

test('skip-stop: the section shows which floors have decks and which are a private flight away', () => {
  const svg = renderSection(skipStop(), { width: 900 });
  assert.match(svg, /data-floor="deck" data-level="2" data-deck="1"/);
  assert.match(svg, /data-floor="down" data-level="1" data-flight="up"/);
  assert.ok(!/data-floor="ground"[^>]*data-(deck|flight)/.test(svg));
  assert.match(svg, /access deck and front doors/); assert.match(svg, /rooms a private flight from the deck/);
  assert.match(svg, /a private flight down from the deck/); assert.match(svg, /4 homes · access deck/);
  // the sample's maisonettes are entered at the bottom: level 3 is the deck floor, level 4 a flight up
  const s2 = renderSection(sample, { width: 900 });
  assert.match(s2, /data-level="3" data-deck="1"/); assert.match(s2, /data-level="4" data-flight="down"/); assert.match(s2, /data-level="1" data-deck="1"/);
  // a building with every home on one level has no marks
  assert.ok(!/data-deck|g-deck-key/.test(renderSection(twoBlocks(), { width: 900 })));
  // floor plans name the part
  assert.match(renderFloor(skipStop(), 'down', { width: 420 }), />lower<|, lower</);
});

// ================================================================ 5. several structures

test('structures: blocks tied by a bridge are separate structures; the bridge and cores in gaps are ties', () => {
  const m = resolveBuilding(twoBlocks()), fl = m.floors[0];
  assert.equal(fl.structures.length, 2);
  assert.deepEqual(fl.structures.map((s) => Math.round(s.area)), [360, 360]);
  near(fl.structures[0].diag, Math.hypot(30, 12), 1e-9);
  assert.deepEqual(fl.structures.ties.map((t) => [t.kind, t.joins]), [['bridge', [0, 1]], ['core', [0]], ['core', [1]]]);
  assert.equal(fl.structures.at([5, 5]), 0); assert.equal(fl.structures.at([55, 5]), 1); assert.equal(fl.structures.at([35, 8]), -1);
  // one polygon, or polygons that share a wall, are one structure
  assert.equal(structuresOf([rect(0, 0, 10, 10), rect(10, 0, 10, 10)]).length, 1);
  assert.equal(structuresOf([rect(0, 0, 10, 10), rect(10.5, 0, 10, 10)]).length, 2);
  assert.equal(resolveBuilding(sample).floors[0].structures.length, 1);
});

test('rule two-stairs and stair-separation: per structure, and across bridges', () => {
  // each block has one stair of its own and reaches the other's over the bridge
  const ok = validateBuilding(twoBlocks());
  assert.equal(rules(ok.errors).has('two-stairs'), false); assert.equal(rules(ok.errors).has('stair-separation'), false);
  assert.equal(ok.metrics.structures, 2); near(ok.metrics.stairSeparation, 67, 0.01);
  // travel runs across the bridge: from the door of room B to the stair of block A
  const g = travelGrid(ok.model.floors[1]);
  const d = g.maps[0][g.cellNear([55, 1.2])];
  assert.ok(d > 50 && d < 56, `from block B to block A's stair over the bridge: ${d} m`);
  assert.ok(ok.metrics.maxCommonsTravel > 0);
  // take the bridge away: each structure is left with one
  const cut = validateBuilding(twoBlocks({ bridge: false })).errors.filter((x) => x.rule === 'two-stairs');
  assert.equal(cut.length, 4);
  assert.match(cut[0].msg, /structure 1 of 2 \(to the west, 360 m2\) can reach 1 stair \(sa\); each structure needs two means of escape/);
  // both stairs in block A, 6 m apart: block B reaches both over the bridge, and both are too close for either block's own diagonal
  const close = validateBuilding(twoBlocks({ stairs: 'inA' }));
  assert.equal(rules(close.errors).has('two-stairs'), false);
  const sep = close.errors.filter((x) => x.rule === 'stair-separation');
  assert.equal(sep.length, 4);
  assert.match(sep[1].msg, /structure 2 of 2 \(to the east, 360 m2\): its stairs are at most 6 m apart in a straight line; two means of escape must be at least a third of that structure's diagonal apart \(10\.8 m of 32\.3 m\)/);
  // one structure: the rule reads as it always did
  const b = clone(sample); b.cores.find((c) => c.id === 's2').shape = rect(31.2, 2.4, 2.4, 7.2);
  assert.ok(validateBuilding(b).errors.some((x) => x.rule === 'stair-separation' && /a third of the floor's diagonal/.test(x.msg)));
});

test('cores in a gap between segments: plate of their own when they touch a segment or say gap: true', () => {
  const touch = validateBuilding(twoBlocks({ gapCore: 'touch' })), flag = validateBuilding(twoBlocks({ gapCore: 'flag' })), loose = validateBuilding(twoBlocks({ gapCore: 'loose' }));
  assert.equal(rules(touch.errors).has('space-outside-plate'), false); assert.equal(rules(flag.errors).has('space-outside-plate'), false);
  assert.ok(loose.errors.some((x) => x.rule === 'space-outside-plate' && /sg reaches 16 m2 outside/.test(x.msg)), 'a core adrift of the plate is still an error');
  const fl = touch.model.floors[0];
  assert.equal(fl.cores.find((c) => c.id === 'sg').gap, true);
  near(fl.plateArea, 2 * 360 + 24 + 9 + 9 + 16, 1e-6);
  assert.deepEqual(fl.structures.ties.map((t) => t.kind), ['bridge', 'core', 'core', 'core']);
  assert.deepEqual(fl.structures.ties[3].joins, [0]); assert.deepEqual(flag.model.floors[0].structures.ties[3].joins, []);
  // it is built, so it is in the gross
  near(touch.model.schedule.floors[0].gia, fl.plateArea, 1e-6);
  // a core need not be a rectangle: a stair in a triangular joint is measured and drawn (clipped to its outline)
  const tri = twoBlocks(); tri.cores.push(core('tj', 'riser', [[30, 2.4], [30, 12], [34, 12]]));
  const rt = validateBuilding(tri);
  assert.equal(rules(rt.errors).has('space-outside-plate'), false);
  near(rt.model.floors[0].cores.find((c) => c.id === 'tj').area, 0.5 * 9.6 * 4, 1e-9);
  const b2 = twoBlocks(); b2.cores.push(core('ts', 'stair', [[30, 2.4], [30, 12], [36, 12], [36, 8]]));
  assert.match(renderFloor(b2, 'g', { width: 1000 }), /g-core-turned[^>]*clip-path="url\(#/);
});

test('the section draws each structure as its own mass and a bridge as a tie between them', () => {
  const b = twoBlocks(); b.sections = [{ id: 'a', name: 'Along the bridge', y: 1.2 }, { id: 'b', name: 'Behind the bridge', y: 6 }];
  const lv = (svg, n) => svg.match(new RegExp(`data-level="${n}"[\\s\\S]*?</g>`))[0];
  const rails = (svg, n) => [...lv(svg, n).matchAll(/class="rail" d="((?:M[^"]+V[^"M]+)+)"/g)].flatMap((m) => m[1].split('M').filter(Boolean));
  // behind the bridge the cut crosses two blocks with open air between: four facade lines per level
  assert.equal(rails(renderSection(b, { width: 900, cut: 'b' }), 1).length, 4);
  // along the bridge the three pieces run on as one: the bridge joins them
  assert.equal(rails(renderSection(b, { width: 900, cut: 'a' }), 1).length, 2);
  // a single block: two, as ever
  assert.equal(rails(renderSection(sample, { width: 900 }), 1).length, 2);
  for (const cut of ['a', 'b']) assert.ok(!/NaN|undefined/.test(renderSection(b, { width: 900, cut })));
});

// ================================================================ 6. the symbol check

const cross = [rect(-30, -8, 60, 16), rect(-8, -30, 16, 60)];
const arm = (deg) => { const r = (deg * Math.PI) / 180, d = [Math.sin(r), Math.cos(r)], n = [Math.sin(r + Math.PI / 2), Math.cos(r + Math.PI / 2)]; const F = (u, v) => [u * d[0] + v * n[0], u * d[1] + v * n[1]]; return [F(-6, 6), F(34, 6), F(34, 18), F(-6, 18)]; };

test('symbol check: the Pinwheel is banned, a plain cross passes, a three-armed hooked figure is flagged', () => {
  const c = symbolTest(cross);
  assert.ok(c.rot[4] > 0.97 && c.mirror > 0.97 && c.arms === 4);
  assert.equal(c.banned, false); assert.equal(c.chiral, false); assert.deepEqual(c.flags, []);
  // four arms offset the same way round a hub: the rejected plan in the abstract
  const pin = symbolTest([0, 90, 180, 270].map(arm));
  assert.equal(pin.banned, true); assert.ok(pin.rot[4] >= SYMBOL.symmetric && pin.mirror < SYMBOL.symmetric && pin.arms >= 4);
  assert.match(pin.flags[0], /four arms hooked/);
  // its mirror image is banned too; turning the whole figure changes nothing
  assert.equal(symbolTest([0, 90, 180, 270].map(arm).map((p) => p.map(([x, y]) => [-x, y]))).banned, true);
  assert.equal(symbolTest([0, 90, 180, 270].map(arm).map((p) => p.map(rot(23)))).banned, true);
  const tri = symbolTest([0, 120, 240].map(arm));
  assert.equal(tri.banned, false); assert.equal(tri.hooked3, true); assert.match(tri.flags[0], /three-armed hooked/);
  // figures that are fine: a square, an H, an L, a plain Y, a crescent of six bars
  for (const [name, polys] of [['square', [rect(0, 0, 40, 40)]], ['H', [sample.plate]], ['L', [[[0, 0], [40, 0], [40, 12], [12, 12], [12, 40], [0, 40]]]], ['Y', [0, 120, 240].map((d) => { const r = (d * Math.PI) / 180, s = Math.sin(r), k = Math.cos(r); return [[-6 * k, 6 * s], [6 * k, -6 * s], [6 * k + 30 * s, -6 * s + 30 * k], [-6 * k + 30 * s, 6 * s + 30 * k]]; })], ['crescent', crescentBars(6).plate]]) {
    const t = symbolTest(polys);
    assert.equal(t.banned, false, name); assert.equal(t.hooked3, false, name);
  }
  // holes are cut out: a square ring is still a square
  assert.equal(symbolTest([rect(0, 0, 40, 40)], [rect(10, 10, 20, 20)]).banned, false);
  assert.equal(symbolTest([]).banned, false);
});

test('rule plan-symbol: the current single.js (the Pinwheel) fails on every floor, the roof and the ground; a cross-shaped building passes', () => {
  const r = validateBuilding(single);
  const e = r.errors.filter((x) => x.rule === 'plan-symbol');
  assert.ok(e.length >= 1, 'the Pinwheel is caught');
  assert.match(e[0].msg, /banned figure: four arms hooked in one rotational sense \(turned 90 degrees it matches itself 9\d%.*best mirror image only 6\d%, 4 arms\)/);
  assert.match(e[0].msg, /\(the ground floor\)/);
  const tested = r.metrics.symbols.flatMap((q) => q.floors);
  for (const fl of r.model.floors) assert.ok(tested.includes(fl.id), `${fl.id} was tested`);
  assert.ok(r.metrics.symbols.every((q) => q.banned), 'every outline of the Pinwheel is the banned figure');
  assert.ok(r.model.floors.some((f) => f.roof) && tested.includes(r.model.floors.find((f) => f.roof).id), 'the roof is tested');
  // a Greek cross: four-fold, four arms, but it has mirror axes
  const b = building({ id: 'x', civic: true, latitude: 45, plate: cross, floors: [floor({ id: 'g', levels: 0, spaces: [space('a', 'lounge', cross[0])] }), floor({ id: 'r', levels: 1, roof: true })] });
  const rc = validateBuilding(b);
  assert.equal(rules(rc.errors).has('plan-symbol'), false); assert.equal(rules(rc.warnings).has('plan-symbol'), false);
  assert.deepEqual(rc.metrics.symbols.map((q) => [q.floors, q.banned, q.arms]), [[['g', 'r'], false, 4]]);
  // the same building with its arms slid sideways into a pinwheel fails; with three hooked arms it is flagged for a look
  const pin = validateBuilding({ ...b, plate: [0, 90, 180, 270].map(arm) });
  assert.equal(pin.errors.filter((x) => x.rule === 'plan-symbol').length, 1);
  const tri = validateBuilding({ ...b, plate: [0, 120, 240].map(arm) });
  assert.equal(rules(tri.errors).has('plan-symbol'), false);
  assert.match(tri.warnings.find((x) => x.rule === 'plan-symbol').msg, /three-armed hooked figure/);
  // the sample: clear
  assert.ok(okS.metrics.symbols.length >= 1 && okS.metrics.symbols.every((q) => !q.banned && !q.flags.length));
  assert.deepEqual(floorSilhouette(okS.model.floors[0]).polys, okS.model.floors[0].plate);
});
