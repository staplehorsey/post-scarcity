// Reference Homes toolkit, phase H6: supply-led abundance. node --test tests/homes-h6.test.mjs
// An open room is a neighbourhood venue from the city model (basis: 'demand') or a long-tail venue from the catalogue (basis: 'abundance').
// The sample building is the passing fixture; each rule has a failing one built from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBuilding } from '../src/homes/validate.js';
import { resolveBuilding } from '../src/homes/schema.js';
import { renderSchedule } from '../src/homes/plan.js';
import * as T from '../src/homes/tiers.js';
import * as P from '../src/homes/programme.js';
import { blockVenues, drawnLabel, variety, checkOpen, CLEAR_ALLOWANCE } from '../src/homes/abundance.js';
import { SERVICES } from '../src/data/services.js';
import sample from '../src/homes/buildings/sample.js';

const clone = (x) => structuredClone(x);
const rules = (list) => new Set(list.map((m) => m.rule));
const flr = (b, id) => b.floors.find((x) => x.id === id);
const sp = (b, fid, id) => flr(b, fid).spaces.flat(Infinity).find((s) => s.id === id);
const ok = validateBuilding(sample);
const H6 = ['open-basis', 'demand-venue', 'demand-headcount', 'demand-size', 'demand-count', 'abundance-venue', 'abundance-catchment', 'abundance-size', 'abundance-height', 'abundance-dims',
  'abundance-hazard', 'abundance-compartment', 'abundance-noise', 'abundance-goods', 'abundance-placement', 'abundance-scale', 'abundance-variety'];
const run = (mut) => { const b = clone(sample); mut(b); return validateBuilding(b); };
const errs = (r, rule) => r.errors.filter((e) => e.rule === rule);
// the reading room (the H5 classroom, 12 x 9.6 m = 115.2 m2) in the turned wing, under the flats: the test bed for venue swaps
const swap = (venue, capacity, extra = {}) => run((b) => { const s = sp(b, 'ground', 'class'); Object.assign(s, { venue, capacity, ...extra }); delete s.use; });
// the workshop (14.4 x 7.2 m = 103.7 m2) in the same wing has two bedrooms of the flat above it; the reading room has only its kitchen and living room
const under = (venue, capacity, extra = {}) => run((b) => { const s = sp(b, 'ground', 'makers'); Object.assign(s, { access: 'open', basis: 'abundance', venue, capacity, ...extra }); });

test('H6: the sample passes: one neighbourhood venue, three long-tail venues, no H6 finding', () => {
  assert.deepEqual(ok.errors, []); assert.deepEqual(ok.warnings, []);
  for (const r of H6) assert.equal(rules(ok.errors).has(r), false, r);
  const t = ok.tiers;
  assert.equal(t.demand.length, 1); assert.equal(t.abundance.length, 3); assert.equal(t.legacy, 0); assert.equal(t.open.length, 0, 'no room reported the H5 way');
  const d = t.demand[0];
  assert.equal(d.service, 'restaurants'); assert.equal(d.count, 1); assert.equal(d.standard, 300); assert.equal(d.verdict, 'whole');
  assert.ok(d.catchment > 400 && d.catchment < 470, 'the catchment is the model\'s (about 432 people), not declared');
  assert.deepEqual(t.abundance.map((a) => a.id).sort(), ['reading-room', 'sauna', 'test-kitchen']);
  assert.deepEqual(t.abundance.map((a) => a.holds).sort(), ['12 cooks', '40 bathers at once', '40 reader seats']);
  for (const a of t.abundance) { assert.ok(a.ratio >= 0.85 && a.ratio <= 1.25, a.id); assert.ok(!('people' in a) && !('utilAvg' in a), 'no catchment, no utilisation'); }
  near(t.area.demand + t.area.abundance, t.area.open);
  assert.match(t.summary.line, /^this building hosts 1 neighbourhood venue from the city model and 3 long-tail venues built because we can$/);
  assert.equal(ok.metrics.tiers.demand.length, 1); assert.equal(ok.metrics.tiers.abundance.length, 3);
});
function near(a, b, tol = 1e-6) { assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`); }

test('rule open-basis: an open room with no basis is an error (and is still reported the H5 way)', () => {
  const r = run((b) => { const s = sp(b, 'ground', 'kitchen'); delete s.basis; s.serves = { people: 300, walkMinutes: 5 }; });
  const e = errs(r, 'open-basis');
  assert.equal(e.length, 1); assert.match(e[0].msg, /Test kitchen \(kitchen\) is an open room with no basis/); assert.equal(e[0].where, 'floor ground');
  assert.equal(r.tiers.legacy, 1); assert.equal(r.tiers.unsized.length, 1, 'a kitchen with no open venue to support is listed, not judged');
  const r2 = run((b) => { sp(b, 'ground', 'kitchen').basis = 'whim'; });
  assert.match(errs(r2, 'open-basis')[0].msg, /'whim' is not one of 'demand' \| 'abundance'/);
});

test('rule demand-*: a whole standard venue from the block\'s list; the model\'s catchment, never a declared head count', () => {
  // the block's list: the venue types the city needs at least once per 5-minute walk
  const list = new Set(blockVenues().map((q) => q.service));
  for (const s of ['restaurants', 'nurseries', 'primary-schools', 'grocery', 'community-halls', 'worship']) assert.ok(list.has(s), s);
  for (const s of ['pools', 'libraries', 'clinics', 'theatres', 'thermal-baths', 'glasshouse']) assert.equal(list.has(s), false, `${s} is a civic building's`);
  for (const q of blockVenues()) { assert.ok(q.perVenue <= 5522 * 1.06, q.service); assert.ok(q.standardM2 > 0); }
  // a head count is rejected with a finding
  const hc = run((b) => { sp(b, 'ground', 'restaurant').serves = { people: 720, walkMinutes: 5 }; });
  assert.match(errs(hc, 'demand-headcount')[0].msg, /Restaurant \(restaurant\) declares serves: \{"people":720,"walkMinutes":5\}.*catchment is the services model's/);
  // not on the block's list
  const pool = run((b) => { sp(b, 'ground', 'restaurant').venue = 'pools'; });
  assert.match(errs(pool, 'demand-venue')[0].msg, /"pools" is not on the block's list/);
  // not whole: two restaurants drawn in the room of one
  const two = run((b) => { sp(b, 'ground', 'restaurant').count = 2; });
  assert.match(errs(two, 'demand-size')[0].msg, /374\.4 m2 drawn as 2 standard restaurant or cafes of 300 m2.*510 to 750 m2/);
  const half = run((b) => { sp(b, 'ground', 'restaurant').count = 0.5; });
  assert.ok(errs(half, 'demand-count').length >= 1);
  // the venue may come from the room's own type via the support rooms: a kitchen joins the restaurant
  const k = run((b) => { Object.assign(sp(b, 'ground', 'kitchen'), { basis: 'demand', venue: 'restaurants' }); delete sp(b, 'ground', 'kitchen').capacity; });
  assert.deepEqual(k.tiers.demand[0].rooms.map((q) => q.id).sort(), ['kitchen', 'restaurant']);
  assert.ok(errs(k, 'demand-size').length === 1, 'restaurant and kitchen together are more than one standard restaurant');
});

test('rule abundance-venue, -catchment and -size: a catalogue venue, a capacity, the catalogue\'s standard; no catchment accepted', () => {
  assert.match(errs(swap('ballroom', 4), 'abundance-venue')[0].msg, /"ballroom" is not in the catalogue/);
  assert.match(errs(swap('reading-room', undefined), 'abundance-venue')[0].msg, /has no capacity: say capacity in reader seats \(12 to 60; typically 30\)/);
  assert.match(errs(swap('reading-room', 200), 'abundance-venue')[0].msg, /capacity 200 reader seats is outside the catalogue's range/);
  const c = swap('reading-room', 40, { serves: { people: 900, walkMinutes: 5 } });
  assert.match(errs(c, 'abundance-catchment')[0].msg, /declares serves.*No catchment and no utilisation is claimed/);
  // the building's own serves ('building', inherited) is not a declaration by the room
  assert.equal(rules(ok.errors).has('abundance-catchment'), false);
  const small = swap('reading-room', 12);
  assert.match(errs(small, 'abundance-size')[0].msg, /115\.2 m2 drawn for 12 reader seats; the catalogue's standard is 41\.2 m2 \(10 m2 of support \+ 2\.6 m2 a reader seat, from WebJunction/);
});

test('rule abundance-height, -dims and -noise: a squash court under bedrooms fails twice; a table-tennis table does not fit the room', () => {
  const sq = under('squash', 1);
  assert.equal(errs(sq, 'abundance-size').length, 0, '103.7 m2 is within the band of one court (95 m2)');
  assert.match(errs(sq, 'abundance-height')[0].msg, new RegExp(`about ${4.8 - CLEAR_ALLOWANCE} m clear .* the catalogue asks 5\\.64 m for squash courts`));
  assert.equal(errs(sq, 'abundance-dims').length, 0, '14.4 x 7.2 m holds a 9.75 x 6.4 m court');
  assert.match(errs(sq, 'abundance-noise')[0].msg, /about 88 dB\(A\)\) stands directly below .*bedroom.*buffer floor: no bedroom directly above or below at all/);
  // the same court where only a kitchen and a living room are above: no noise finding (the height still fails)
  const sq2 = swap('squash', 1);
  assert.equal(errs(sq2, 'abundance-noise').length, 0); assert.equal(errs(sq2, 'abundance-height').length, 1);
  const tt = swap('table-tennis', 1);
  assert.match(errs(tt, 'abundance-dims')[0].msg, /its largest room is about 12 x 9\.6 m; the catalogue asks at least 14 x 7 m for table tennis hall/);
  // an 'acoustic' venue under bedrooms passes when the floor declares its isolation (the sample's ground floor does), fails when it does not
  assert.equal(errs(under('choir-room', 32), 'abundance-noise').length, 0);
  const bare = under('choir-room', 32); void bare;
  const b2 = clone(sample); Object.assign(sp(b2, 'ground', 'makers'), { access: 'open', basis: 'abundance', venue: 'choir-room', capacity: 32 }); delete flr(b2, 'ground').acoustic;
  assert.match(errs(validateBuilding(b2), 'abundance-noise')[0].msg, /Declare an isolating floor/);
});

test('rule abundance-hazard and -compartment: no chemistry lab under bedrooms; its own fire compartment', () => {
  const chem = under('chem-lab', 30);
  assert.equal(errs(chem, 'abundance-size').length, 0);
  assert.match(errs(chem, 'abundance-hazard')[0].msg, /moderate hazard: .*\) stands directly below .*No hazardous lab, hot work or machine shop goes directly under or over a bedroom/);
  assert.match(errs(chem, 'abundance-compartment')[0].msg, /say compartment: true on makers/);
  const comp = under('chem-lab', 30, { compartment: true });
  assert.equal(errs(comp, 'abundance-compartment').length, 0); assert.equal(errs(comp, 'abundance-hazard').length, 1, 'a compartment does not make it safe under a bedroom');
  // a low-hazard lab is fine there
  assert.equal(errs(under('electronics-lab', 28), 'abundance-hazard').length, 0);
  // the reading room has only a kitchen and a living room above it: a chemistry lab may go there, as its own compartment
  const here = swap('chem-lab', 30, { compartment: true });
  for (const r of ['abundance-hazard', 'abundance-compartment', 'abundance-size']) assert.equal(errs(here, r).length, 0, r);
  // high hazard: no home of any kind above or below
  const glass = swap('glass-hot-shop', 2, { compartment: true });
  assert.equal(errs(glass, 'abundance-size').length, 0);
  assert.match(errs(glass, 'abundance-hazard')[0].msg, /high hazard: .* directly under or over a home/);
});

test('rule abundance-scale, -placement and -goods: an ice rink needs a civic building; a boatyard the street; an observatory the roof', () => {
  assert.match(errs(swap('ice-rink', 1), 'abundance-scale')[0].msg, /the catalogue puts ice rink in a civic building/);
  assert.match(errs(swap('observatory', 1), 'abundance-placement')[0].msg, /the catalogue puts observatory dome on the roof/);
  const up = run((b) => { Object.assign(sp(b, 'home', 'north'), { access: 'open', basis: 'abundance', venue: 'boatyard', capacity: 1 }); });
  assert.ok(errs(up, 'abundance-placement').some((e) => /the catalogue puts boat-building shed on the ground floor/.test(e.msg)));
  assert.ok(errs(up, 'abundance-goods').some((e) => /asks a door straight to the street/.test(e.msg)));
  // a goods lift on the floor is goods access for a venue that needs it (the sample's goods lift serves every floor)
  const pr = run((b) => { Object.assign(sp(b, 'home', 'north'), { access: 'open', basis: 'abundance', venue: 'print-shop', capacity: 4 }); });
  assert.equal(errs(pr, 'abundance-goods').length, 0);
});

test('rule abundance-variety: one of each kind per building; four families once there are six', () => {
  const dup = run((b) => {
    Object.assign(sp(b, 'ground', 'class'), { venue: 'test-kitchen', capacity: 24, instance: 'b' }); delete sp(b, 'ground', 'class').use;
  });
  assert.match(errs(dup, 'abundance-variety')[0].msg, /2 test kitchens in one building/);
  // a venue on a floor type repeated on several levels is several venues
  const rep = run((b) => { Object.assign(sp(b, 'home', 'north'), { access: 'open', basis: 'abundance', venue: 'board-games', capacity: 12 }); });
  assert.ok(errs(rep, 'abundance-variety').some((e) => /repeated on 2 levels/.test(e.msg)));
  // the family rule, on a list
  const six = ['pottery', 'woodshop', 'chem-lab', 'bio-lab', 'bowling', 'squash'].map((id) => ({ id, family: { pottery: 'making', woodshop: 'making', 'chem-lab': 'science', 'bio-lab': 'science', bowling: 'play', squash: 'play' }[id] }));
  assert.match(variety(six)[0], /6 long-tail venues from only 3 families/);
  assert.deepEqual(variety([...six.slice(0, 5), { id: 'cinema', family: 'arts' }]), []);
});

test('labels: what a drawn share of a standard venue holds, not the standard venue\'s name', () => {
  const h = (id) => SERVICES.find((s) => s.id === id).hierarchy[0];
  assert.equal(drawnLabel(h('primary-schools'), 1572), 'Primary school: 118 pupils (0.26 of a standard 450-pupil school)');
  assert.equal(drawnLabel(h('nurseries'), 524), 'Nursery: 28 children (0.35 of a standard 80-child nursery)');
  assert.equal(drawnLabel(h('restaurants'), 300), 'Restaurant or cafe: 1.00 standard venues (300 m² each)');
  assert.match(drawnLabel(h('community-halls'), 685), /^Community hall and workshop: 0\.69 of a standard venue/);
  // in a legacy (H5) report the row's label is the type and `holds` says what is drawn
  const r = run((b) => { const s = sp(b, 'ground', 'class'); for (const k of ['basis', 'venue', 'capacity']) delete s[k]; s.type = 'classroom'; s.use = 'classroom'; s.serves = { people: 85, walkMinutes: 5 }; });
  const v = r.tiers.open.find((q) => q.service === 'primary-schools');
  assert.equal(v.label, 'Primary school'); assert.match(v.holds, /^Primary school: [\d.]+ pupils \(0\.02 of a standard 450-pupil school\)$/);
  assert.ok(!/450 pupils/.test(T.tierHtml(r.tiers).replace(/standard 450-pupil/g, '')), 'the page no longer prints "Primary school, 450 pupils" for a share of one');
});

test('page: the rooms view shows three groups, the long tail with what each holds and its source, and one honest sentence', () => {
  const html = T.tierHtml(ok.tiers, { id: 'sample' });
  assert.match(html, /Three kinds of shared space/);
  assert.match(html, /Residents' rooms: need against drawn/);
  assert.match(html, /Neighbourhood venues, from the city model/);
  assert.match(html, /The long tail: built because we can/);
  assert.match(html, /This space is supply beyond measured demand/);
  for (const s of ['12 cooks', '40 bathers at once', '40 reader seats']) assert.ok(html.includes(s), s);
  assert.match(html, /href="https:\/\/www\.webjunction\.org/); assert.match(html, /no source found: this project's estimate/);
  assert.equal((html.match(/class="util"/g) || []).length, 0, 'no utilisation bar anywhere under H6');
  assert.match(html, /tier-demand/); assert.match(html, /tier-abundance/);
  const whole = P.programmeHtml(ok.tiers.residents, { id: 'sample', tiers: { html, open: ok.tiers.open, line: ok.tiers.summary.line, answer: '1 neighbourhood venue from the city model · 3 long-tail venues' } });
  assert.match(whole, /1 neighbourhood venue from the city model · 3 long-tail venues/);
  const text = T.tierText(ok.tiers);
  assert.match(text, /the long tail, built because we can/); assert.match(text, /40 reader seats/);
});

test('accounting: "enclosed gross" no longer includes roofed open-air decks', async () => {
  const s = resolveBuilding(sample).schedule;
  near(s.total.enclosed, s.total.gia - s.total.openCirculation); near(s.perHousehold.enclosed, s.total.enclosed / 16);
  const crescent = (await import('../src/homes/buildings/crescent.js')).default;
  const cs = resolveBuilding(crescent).schedule;
  assert.ok(cs.total.openCirculation > 1000, 'the Crescent has open-air decks');
  near(cs.perHousehold.enclosed, cs.perHousehold.gia - cs.perHousehold.openCirculation);
  const html = renderSchedule(crescent);
  assert.match(html, /Gross floor area, with roofed open-air decks/); assert.match(html, /Enclosed gross, without the open-air decks/);
  assert.match(renderSchedule(sample), /Enclosed gross/);
});

// the four buildings were redone under H6 (docs/homes/{crescent,trefoil,family,elder}.md): they now pass, with no open room left the H5 way
test('the four redone buildings pass H6: no open room without a basis, no H6 error', async () => {
  for (const id of ['crescent', 'trefoil', 'family', 'elder']) {
    const b = (await import(`../src/homes/buildings/${id}.js`)).default;
    const r = validateBuilding(b);
    assert.equal(errs(r, 'open-basis').length, 0, `${id}: open-basis`);
    assert.equal(r.tiers.legacy, 0, `${id}: no legacy open room`);
    for (const rule of H6) assert.equal(errs(r, rule).length, 0, `${id}: ${rule}: ${errs(r, rule).map((e) => e.msg).join(' | ')}`);
    assert.ok(r.tiers.abundance.length > 0 && r.tiers.demand.length > 0, `${id}: has both kinds of open venue`);
  }
});

// an H5-style building, kept here so the rule is still seen to fire: the sample with its open rooms declared the H5 way (a catchment, no basis)
const h5Style = () => run((b) => {
  for (const f of b.floors) for (const s of f.spaces.flat(Infinity)) {
    if (!s || s.access !== 'open') continue;
    for (const k of ['basis', 'venue', 'count', 'capacity']) delete s[k];
    s.serves = { people: 400, walkMinutes: 5 };
  }
});
test('rule open-basis still fires on an H5-style fixture: every open room with no basis is an error, and is reported the H5 way', () => {
  const r = h5Style();
  const n = errs(r, 'open-basis').length;
  assert.ok(n >= 4, `${n} open-basis errors`);
  assert.equal(n, r.tiers.legacy);
  assert.equal(r.tiers.demand.length + r.tiers.abundance.length, 0, 'no H6 venue');
  assert.ok(r.tiers.open.length + r.tiers.unsized.length >= 1, 'the old figures can still be seen');
});
