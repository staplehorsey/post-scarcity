// Space programming (src/homes/programme.js): hand-checked examples, monotonicity, scenario ordering, sources.
// node --test tests/programme.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/homes/programme.js';
import { validateBuilding } from '../src/homes/validate.js';
import { resolveBuilding, building, floor, space, core, door, rect } from '../src/homes/schema.js';
import sample from '../src/homes/buildings/sample.js';

const near = (a, b, tol = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b}, got ${a}`);
const clone = (o) => structuredClone(o);

test('time budget: today is ATUS 2025, hours are conserved, and paid work falls to the stated share', () => {
  for (const g of ['young', 'parent', 'elder', 'all']) for (const s of P.SCENARIOS) {
    const t = P.timeBudget(g, s);
    const majors = ['personal', 'eat', 'household', 'purchasing', 'care', 'work', 'education', 'civic', 'leisure'];
    const before = majors.reduce((a, k) => a + t.todayHours[k], 0), leisureParts = ['sport', 'social', 'tv', 'read', 'relax', 'games', 'other'].reduce((a, k) => a + t.todayHours[k], 0);
    const after = majors.reduce((a, k) => a + t.hours[k], 0);
    near(after - before, leisureParts - t.todayHours.leisure, 1e-6, `${g} ${s}: the day still adds up`); // the two ATUS tables differ by a few minutes
    near(t.activities.work.post, t.todayHours.work * P.SCENARIO[s].workRemaining.value, 1e-9);
    near(t.freed, t.freedWork + t.freedChores + t.freedTv, 1e-9);
  }
  // spot values read from the BLS tables
  near(P.timeBudget('all', 'central').activities.sport.today, 0.34, 1e-9);
  near(P.timeBudget('parent', 'central').todayHours.work, 4.15, 1e-9);
  near(P.timeBudget('elder', 'central').todayHours.leisure, (6.90 + 7.39) / 2, 1e-9);
  near(P.timeBudget('young', 'central').todayHours.work, (3.85 + 2 * 4.58) / 3, 1e-9);
  // the retirement shares come from two rows of Table 3 and sum to one
  near(Object.values(P.RETIREMENT_SHIFT.shares).reduce((a, v) => a + v, 0), 1, 1e-9);
  near(P.RETIREMENT_SHIFT.shares.leisure, 1.69 / (1.69 + 0.56 + 0.18 + 0.13 + 0.08), 1e-6);
});

test('time budget: with work gone people do more of everything shared; the central case leaves television where it is', () => {
  for (const g of ['young', 'parent', 'elder']) {
    const c = P.timeBudget(g, 'central').activities, l = P.timeBudget(g, 'low').activities;
    for (const k of ['sport', 'social', 'read', 'eat', 'cook', 'arts', 'make']) assert.ok(c[k].post > c[k].today, `${g} ${k}`);
    near(c.tv.post, c.tv.today, 1e-9);
    assert.ok(l.tv.post > l.tv.today, 'the low case follows non-workers into television');
    assert.ok(c.sport.participation >= c.sport.todayParticipation && c.sport.participation <= 0.95);
    near(c.sport.participation * c.sport.perParticipant, c.sport.post, 1e-9);
  }
  assert.throws(() => P.timeBudget('nobody'), /unknown group/);
  assert.throws(() => P.timeBudget('all', 'medium'), /unknown scenario/);
});

test('the formula: P x participation x visits x (dwell / open hours) x peak factor, then the 95th percentile', () => {
  const d = P.demand('gym', 1000, { group: 'young' });
  const a = P.timeBudget('young', 'central').activities.sport, part = d.parts[0];
  near(part.participation * part.visits * part.dwell, a.post * P.SPORT_SHARE.gym.value, 1e-9, 'visits x dwell x participation = hours in the room');
  near(d.mean, 1000 * part.participation * part.visits * (part.dwell / 16) * P.PEAK.sport.value, 1e-9);
  near(P.PEAK.sport.value, 0.03 / (0.34 / 16), 1e-9);  // 3.0% at 6 pm against 0.34 h a day (Table A-3)
  near(P.PEAK.eat.value, 0.153 / (1.21 / 16), 1e-9);
  assert.equal(d.users, P.poissonQuantile(d.mean));
  // Poisson: mean 1 -> 3 at 95%; mean 10 -> 15; mean 0 -> 0
  assert.equal(P.poissonQuantile(1), 3); assert.equal(P.poissonQuantile(10), 15); assert.equal(P.poissonQuantile(0), 0);
  assert.ok(P.poissonQuantile(1000) > 1000 && P.poissonQuantile(1000) < 1060);
  assert.throws(() => P.demand('ballroom', 10), /unknown room type/);
});

test('hand-checked: a pool with its changing rooms', () => {
  // 40 bathers at once: 40 x 3 m2 of water x 1.76 of hall per m2 of water = 5.3 m2 each = 212 m2 (Sport England p.10, p.29)
  near(P.requiredArea('pool', 1000, { users: 40 }).required, 40 * 5.3, 1e-9);
  assert.equal(P.requiredArea('pool', 1000, { users: 40 }).binding, 'demand');
  // 3 bathers: the smallest pool worth building, 160 m2 of hall
  near(P.requiredArea('pool', 100, { users: 3 }).required, 160, 1e-9);
  assert.equal(P.requiredArea('pool', 100, { users: 3 }).binding, 'minimum');
  // Sport England's worked example (Table 7): 416 m2 of water / 3 = 138.67 bathers; 0.75 h each; 4.5 changes per place per hour; + 10%
  const se = P.changingFor([{ use: 'pool', capacity: 416 / 3 }], { residents: false });
  assert.equal(se.places, Math.ceil(((416 / 3) / 0.75 / 4.5) * 1.1)); // 46 (Sport England reaches 47 with its call-out groups)
  assert.equal(se.places, 46);
  near(se.area, 46 * 4.65, 0.01);
  // residents: half come down in a robe, so half the places
  assert.equal(P.changingFor([{ use: 'pool', capacity: 416 / 3 }]).places, 23);
  // capacity of a drawn pool hall: 375 m2 of hall is 213 m2 of water, 71 bathers
  near(P.capacityOf('pool', 375), 375 / 1.76 / 3, 1e-9);
  near(P.capacityOf('pool', 375, { water: 212.5 }), 212.5 / 3, 1e-9);
  // a sauna cabin of 12 m2 seats 8; a 15-minute round, but the visit that needs a locker is 45 minutes
  near(P.capacityOf('sauna', 12), 8, 1e-9);
  assert.equal(P.changingFor([{ use: 'sauna', area: 12 }], { residents: false }).places, Math.ceil((8 / 0.75 / 4.5) * 1.1));
  // never less than one accessible changing room
  near(P.changingFor([{ use: 'sauna', area: 3 }]).area, 12, 1e-9);
});

test('hand-checked: a dining hall with its kitchen', () => {
  // 60 seats at 15 sq ft net (IBC) = 1.39 m2 each = 83.4 m2
  near(P.requiredArea('dining', 500, { users: 60 }).required, 60 * 1.39, 1e-9);
  // BB103: 30 m2 + 0.08 m2 per diner, 1.5 sittings: 30 + 0.08 x 90 = 37.2 m2
  near(P.kitchenFor(60), 37.2, 1e-9);
  near(P.capacityOf('dining', 139), 100, 1e-9);
  // demand: everyone eats (96.9% a day, 1.25 h); 30% of it in the shared dining room; twice the mean at 6 pm
  const d = P.demand('dining', 400, { group: 'all' });
  const eat = P.timeBudget('all', 'central').activities.eat;
  near(d.mean, 400 * eat.post * 0.3 / 16 * P.PEAK.eat.value, 1e-9);
  assert.ok(d.mean > 15 && d.mean < 25, `about twenty at table at once, got ${d.mean}`);
});

test('hand-checked: a gym, and its store and changing', () => {
  // 12 stations at 5 m2 (Sport England) = 60 m2; two people still get the 25 m2 minimum
  near(P.requiredArea('gym', 2000, { users: 12 }).required, 60, 1e-9);
  near(P.requiredArea('gym', 50, { users: 2 }).required, 25, 1e-9);
  // a ball court keeps a store of 12.5% inside its line; a hall or studio 10%
  near(P.storeFor('court', 690), 86.25, 1e-9); near(P.storeFor('studio', 81), 8.1, 1e-9);
  near(P.requiredArea('studio', 5000, { users: 20 }).required, 20 * 5.4 * 1.1, 1e-9);
  // a gym for residents: 65% arrive changed, 0.8 h each, 4.5 changes per place per hour, + 10%
  assert.equal(P.changingFor([{ use: 'gym', capacity: 30 }]).places, Math.ceil((30 * 0.35 / 0.8 / 4.5) * 1.1));
});

test('head counts and rates: nursery, play, guest suites, clinic, laundry', () => {
  const fam = { parent: 108, child: 108, households: 54 };
  // under-fives are 5/18 of children; half are present; 2.82 m2 each + 30% support
  const n = P.requiredArea('nursery', fam);
  near(n.mean, 108 * (5 / 18) * 0.5, 1e-9); near(n.raw, n.users * 2.82 * 1.3, 1e-9);
  // 10 m2 of play per resident child (GLA)
  near(P.requiredArea('play', fam).required, 1080, 1e-9);
  // 54 households x 14 guest nights / 365 x 3 at the peak = 6.2 -> 7 suites of 35 m2
  assert.equal(P.demand('guest', fam).users, 7); near(P.requiredArea('guest', fam).required, 245, 1e-9);
  // HBN 11-01: 0.73 consulting rooms per 1,000 people
  near(P.ROOMS.clinic.perThousand.value, 0.7306, 1e-3);
  assert.equal(P.demand('clinic', 10000).users, 8); // the note's own example gives 7.3 rooms
  // one washer-dryer pair per 10 family households, halved because every home has its own laundry
  near(P.demand('laundry', fam).mean, 54 / 10 * 0.5, 1e-9);
});

test('monotone in population, and low <= central <= high', () => {
  const pops = [10, 50, 200, 1000, 5000, 20000];
  for (const [use, R] of Object.entries(P.ROOMS)) {
    if (R.unsized || R.linked) { assert.equal(P.requiredArea(use, 100).required, null, use); continue; }
    for (const g of ['young', 'parent', 'elder', 'all']) {
      let last = 0;
      for (const n of pops) {
        const pop = g === 'parent' ? { parent: n / 2, child: n / 2, households: n / 4 } : { [g]: n, households: g === 'elder' ? n / 2 : n };
        const by = P.requiredAreas(use, pop);
        assert.ok(by.central.required >= last - 1e-9, `${use} ${g}: area never falls as people are added`);
        last = by.central.required;
        assert.ok(by.central.required >= R.min.value - 1e-9, `${use}: never below its minimum`);
        assert.ok(by.central.band[0] < by.central.required && by.central.band[1] > by.central.required);
        // workrooms are the one room that empties as paid work goes: they run the other way, and say so
        if (use === 'cowork') { assert.ok(by.low.mean >= by.central.mean && by.central.mean >= by.high.mean, 'workrooms empty as work goes'); continue; }
        assert.ok(by.low.mean <= by.central.mean + 1e-9 && by.central.mean <= by.high.mean + 1e-9, `${use} ${g} ${n}: low <= central <= high (${by.low.mean}, ${by.central.mean}, ${by.high.mean})`);
        assert.ok(by.low.required <= by.central.required + 1e-9 && by.central.required <= by.high.required + 1e-9, `${use} ${g} ${n}: areas in order`);
      }
    }
  }
  // affinity (a cohort that chose to live by the room) scales demand
  assert.ok(P.demand('climbing', 120, { group: 'young', affinity: 10 }).mean > 9.9 * P.demand('climbing', 120, { group: 'young' }).mean);
});

test('every constant has a value, a unit, a kind and a source that resolves', () => {
  const all = P.constants();
  assert.ok(all.length > 150, `${all.length} constants`);
  for (const k of all) {
    assert.ok(typeof k.value === 'number' && isFinite(k.value), `${k.path} has a number`);
    assert.ok(['fact', 'derived', 'assumption'].includes(k.kind), `${k.path}: kind ${k.kind}`);
    assert.ok(P.SOURCES[k.src], `${k.path}: source "${k.src}" is in SOURCES`);
    if (k.kind === 'assumption') assert.equal(k.src, 'assumption', `${k.path}: an assumption says so`);
    if (k.src === 'assumption' && k.path !== 'BUDGET') assert.equal(k.kind, 'assumption', k.path);
  }
  for (const [id, s] of Object.entries(P.SOURCES)) {
    assert.ok(s.title && s.title.length > 10, id);
    if (id !== 'assumption' && id !== 'method') assert.match(s.url, /^https:\/\//, id);
  }
  for (const g of Object.values(P.GROUPS)) for (const s of g.src) assert.ok(P.SOURCES[s], s);
  // every schema type that is a shared room maps to a programme room
  for (const t of ['restaurant', 'dininghall', 'cafe', 'bar', 'sharedkitchen', 'theatre', 'rehearsal', 'music', 'cinema', 'hallroom', 'gym', 'ballcourt', 'climbing', 'makerspace', 'library', 'classroom', 'nursery', 'clinic', 'spa', 'pool', 'sauna', 'changing', 'lounge', 'guestsuite', 'cowork', 'sharedlaundry', 'park', 'playground', 'growing'])
    assert.ok(P.useOf({ type: t, name: '' }), `type ${t} has a programme room`);
  assert.equal(P.useOf({ type: 'lounge', name: 'The silent room' }), 'quiet');
  assert.equal(P.useOf({ type: 'lounge', name: 'Game and code den' }), 'games');
  assert.equal(P.useOf({ type: 'clinic', name: 'Massage room' }), 'treatment');
  assert.equal(P.useOf({ type: 'lounge', name: 'Anything', use: 'cinema' }), 'cinema');
});

test('the solver: a balanced programme for each cohort, and the budget tested against it', () => {
  for (const [cohort, H, R] of [['young', 120, 120], ['family', 54, 233], ['elder', 32, 72]]) {
    const pr = P.proposeProgramme({ cohort, households: H, residents: R });
    near(pr.budget, 185.81 * H, 1e-6);
    assert.equal(pr.fit, 'under', `${cohort}: the people's own use does not fill 185.81 m2 per household`);
    assert.ok(pr.byScenario.low.total <= pr.byScenario.central.total && pr.byScenario.central.total <= pr.byScenario.high.total, cohort);
    assert.ok(pr.kept.some((r) => r.use === 'dining') && pr.linked.some((r) => r.use === 'kitchen'));
    assert.ok(pr.needPerHousehold > 5 && pr.needPerHousehold < 80, `${cohort}: ${pr.needPerHousehold} m2 per household`);
    // the ceiling: every resident out of the flat at once with 10 m2 each (plus play space) is still under the budget
    assert.ok(R * 10 + (cohort === 'family' ? 1250 : 0) < pr.budget);
  }
  // a budget that is too small drops the last rooms on the menu and says which
  const tight = P.proposeProgramme({ cohort: 'family', households: 54, residents: 233 }, { budget: 1500 });
  assert.equal(tight.fit, 'over'); assert.ok(tight.dropped.length > 0 && tight.kept.length > 0);
  assert.ok(tight.kept.reduce((a, r) => a + r.required, 0) <= 1500 + 1e-6);
  assert.ok(tight.kept.some((r) => r.use === 'play'), 'play comes first for families');
});

test('the report on the sample: pooled rooms, generosity, linked ratios, text and HTML', () => {
  const m = resolveBuilding(sample), rep = P.programmeReport(m);
  assert.ok(rep.groups.length > 8 && rep.rows.length > rep.groups.length);
  assert.ok(rep.generosity > 1, 'the sample draws more than its sixteen households use');
  for (const g of rep.groups) { assert.ok(g.required > 0 && g.balanced >= g.required - 1e-6 && g.drawn > 0, g.use); assert.ok(g.low <= g.required + 1e-6 && g.required <= g.high + 1e-6 || g.use === 'cowork'); }
  assert.equal(rep.undeclared.length, 0, 'the sample says who its rooms serve');
  near(rep.totals.budget, 185.81 * 16, 1e-6);
  assert.ok(rep.totals.subscription < 1);
  assert.ok(rep.linked.some((l) => l.rule === 'changing' && l.verdict === 'far too small'), 'a bath house with no changing room');
  const txt = P.programmeText(rep), html = P.programmeHtml(rep, { id: 'sample' });
  assert.match(txt, /Does the space fit the people\?/); assert.match(txt, /linked changing/);
  assert.match(html, /<details class="prog"/); assert.match(html, /prog__bars/); assert.ok(!/NaN|undefined/.test(html) && !/NaN|undefined/.test(txt));
  assert.equal(P.groupsOf(m).elder, 40);
});

// ---- validator rules, each with a failing fixture
const tiny = (spaces, extra = {}) => building({
  id: 'fix', name: 'Fixture', civic: true, plate: rect(0, 0, 40, 30), latitude: 51.5, ...extra,
  cores: [core('s1', 'stair', rect(0, 0, 3, 5)), core('s2', 'stair', rect(37, 25, 3, 5))],
  floors: [floor({ id: 'ground', levels: 0, spaces: [space('hallway', 'corridor', rect(3, 0, 34, 3), { name: 'Hall' }), ...spaces], doors: [door('hallway', 'out', { at: [20, 0], w: 1.8 })] })],
});
const rulesOf = (r, lv) => r[lv].filter((x) => /programme|linked|no-population/.test(x.rule));

test('rule no-population: a shared room that does not say who it serves', () => {
  const r = validateBuilding(tiny([space('gym', 'gym', rect(3, 3, 10, 10), { name: 'Gym' })]));
  assert.ok(r.warnings.some((w) => w.rule === 'no-population' && /Gym/.test(w.msg)));
  const ok = validateBuilding(tiny([space('gym', 'gym', rect(3, 3, 10, 10), { name: 'Gym', serves: { catchment: 2000 } })]));
  assert.ok(!ok.warnings.some((w) => w.rule === 'no-population'));
  assert.equal(validateBuilding(sample).warnings.filter((w) => w.rule === 'no-population').length, 0);
});

test('rules programme-oversized and programme-undersized: warning outside the band, error beyond twice', () => {
  // 2,000 people: how big a gym do they need?
  const need = P.requiredArea('gym', 2000).required;
  const withGym = (side, o = {}) => validateBuilding(tiny([space('gym', 'gym', rect(3, 3, side, side), { name: 'Gym', serves: { catchment: 2000 }, ...o })]));
  const s = Math.sqrt(need);
  assert.deepEqual(rulesOf(withGym(s), 'errors').concat(rulesOf(withGym(s), 'warnings')).map((x) => x.rule), [], 'a gym of the size the people need passes');
  assert.ok(rulesOf(withGym(s * Math.sqrt(0.7)), 'warnings').some((x) => x.rule === 'programme-undersized'));
  assert.ok(rulesOf(withGym(s * Math.sqrt(0.4)), 'errors').some((x) => x.rule === 'programme-undersized'));
  // too big is judged against the room's share of what the building draws: one room alone always has its share, so add a second kind
  const two = (gymSide) => validateBuilding(tiny([space('gym', 'gym', rect(3, 3, gymSide, gymSide), { name: 'Gym', serves: { catchment: 2000 } }), space('dine', 'dininghall', rect(22, 3, 4, 4), { name: 'Dining', serves: { catchment: 2000 } })]));
  const big = two(18);
  assert.ok([...big.errors, ...big.warnings].some((x) => x.rule === 'programme-oversized' && /Gym/.test(x.msg)), 'a gym with most of the area while the dining room starves');
  assert.ok([...big.errors, ...big.warnings].some((x) => x.rule === 'programme-undersized' && /Dining/.test(x.msg)));
  // a stated reason takes it out of the rules and into the list of waivers
  const waived = withGym(s * Math.sqrt(0.4), { programmeWhy: 'a kit room, not a gym for the district' });
  assert.equal(rulesOf(waived, 'errors').length, 0); assert.equal(waived.metrics.programme.waived.length, 1);
  assert.ok(waived.metrics.programme.groups.length === 1 && waived.metrics.programme.totals.required > 0);
});

test('rule linked-ratio: changing against pool and sauna, kitchen against seats, store against hall', () => {
  const b = (chg, kit, store) => tiny([
    space('pool', 'pool', rect(3, 3, 15, 12), { name: 'Pool', serves: { catchment: 4000 } }), space('sauna', 'sauna', rect(18, 3, 4, 3), { name: 'Sauna', serves: { catchment: 4000 } }),
    ...(chg ? [space('chg', 'changing', rect(22, 3, chg, 5), { name: 'Changing', serves: { catchment: 4000 } })] : []),
    space('dine', 'dininghall', rect(3, 15, 14, 10), { name: 'Dining hall', serves: { catchment: 4000 }, occupancy: 100 }),
    ...(kit ? [space('kit', 'sharedkitchen', rect(17, 15, kit, 5), { name: 'Kitchen', serves: { catchment: 4000 } })] : []),
    space('court', 'ballcourt', rect(22, 15, 14, 12), { name: 'Court', serves: { catchment: 4000 } }),
    ...(store ? [space('st', 'store', rect(17, 21, 5, 4.4), { name: 'Store' })] : []),
  ]);
  const linked = (r) => r.warnings.filter((w) => w.rule === 'linked-ratio').map((w) => w.msg);
  const none = linked(validateBuilding(b(0, 0, 0)));
  assert.ok(none.some((m) => /^Changing/.test(m)) && none.some((m) => /^Kitchen/.test(m)) && none.some((m) => /^Store/.test(m)), none.join('\n'));
  // the pool hall is 180 m2: 102 m2 of water, 34 bathers; the sauna seats 8. A public pool (zone: 'public' is not set, residents false because civic)
  const rep = P.linkedReport(resolveBuilding(b(0, 0, 0)));
  const ch = rep.find((l) => l.rule === 'changing');
  assert.equal(ch.places, Math.ceil(((180 / 1.76 / 3) / 0.75 / 4.5 + 8 / 0.75 / 4.5 + (168 / 1.125 / 34.5) * 0.7 / 2 / 4.5) * 1.1));
  near(rep.find((l) => l.rule === 'kitchen').need, 30 + 0.08 * 100 * 1.5, 1e-9);
  near(rep.find((l) => l.rule === 'store').need, 168 * 0.125, 1e-9);
  const right = linked(validateBuilding(b(ch.need / 5, 8.4, 1)));
  assert.deepEqual(right, [], 'changing, kitchen and store of the right size pass');
  // a changing room three times too big is flagged too (the user's example); a big kitchen is not: people cook there by choice
  assert.ok(linked(validateBuilding(b((ch.need * 3) / 5, 14, 1))).some((m) => /^Changing/.test(m)));
  assert.ok(!linked(validateBuilding(b(ch.need / 5, 14, 1))).some((m) => /^Kitchen/.test(m)));
});

test('serves: floor, neighbourhood, building, public with a catchment; a civic venue infers its catchment from its seats', () => {
  const m = resolveBuilding(sample);
  const home = m.floors.find((f) => f.units.length), sp = home.spaces.find((s) => s.cat === 'commons');
  assert.equal(P.servedBy(m, home, { ...sp, serves: 'floor' }).scope, 'floor');
  assert.ok(P.people(P.servedBy(m, home, { ...sp, serves: 'floor' }).pop) < 40);
  assert.equal(P.people(P.servedBy(m, home, { ...sp, serves: 'building' }).pop), 40);
  assert.equal(P.people(P.servedBy(m, home, { ...sp, serves: { scope: 'public', catchment: 500 } }).pop), 540);
  assert.equal(P.people(P.servedBy(m, home, { ...sp, serves: { households: 4, people: 9 } }).pop), 9);
  assert.equal(P.servedBy(m, home, { ...sp, serves: null }).declared, false);
  const b2 = clone(sample); b2.neighbourhoods = [{ id: 'lower', name: 'Lower floors', levels: [1, 2] }];
  const m2 = resolveBuilding(b2), h2 = m2.floors.find((f) => f.units.length && f.levelList.includes(1));
  const nb = P.servedBy(m2, h2, { ...h2.spaces.find((s) => s.cat === 'commons'), serves: 'neighbourhood' });
  assert.match(nb.label, /Lower floors/); assert.ok(P.people(nb.pop) > 0 && P.people(nb.pop) < 40);
  // 400 seats: at 2.3% of people at an arts event a day (rising with free time), half of them here
  const c = P.inferCatchment(400);
  assert.ok(c > 15000 && c < 40000, `a 400-seat house needs a town: ${c}`);
  near(P.demand('theatre', c, { group: 'all' }).mean, 400, 3);
});
