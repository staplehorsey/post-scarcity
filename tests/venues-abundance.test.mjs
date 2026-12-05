// The long-tail catalogue (src/data/venues-abundance.js) and pickVenues (src/homes/abundance.js): node --test tests/venues-abundance.test.mjs
// Shape, ranges, every sized example reproducible from its own formula, sources and estimates said plainly, the seeded picker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VENUES, VENUE_BY_ID, FAMILIES, SOURCES, HAZARDS, SEPARATIONS, GOODS, areaFor, bandFor, holdsText, SIZE_BAND } from '../src/data/venues-abundance.js';
import { pickVenues, variety, rng, VARIETY } from '../src/homes/abundance.js';

const KEYS = ['id', 'name', 'family', 'unit', 'one', 'perUnit', 'fixed', 'cap', 'size', 'clear', 'load', 'noise', 'separation', 'hazard', 'goods', 'placement', 'minDims', 'power', 'water',
  'extraction', 'vibration', 'safety', 'robots', 'scale', 'source', 'basis', 'refs'];

test('catalogue: at least 80 venues, unique ids, every family represented by five or more', () => {
  assert.ok(VENUES.length >= 80, `${VENUES.length} venues`);
  assert.equal(new Set(VENUES.map((v) => v.id)).size, VENUES.length, 'ids are unique');
  assert.equal(Object.keys(VENUE_BY_ID).length, VENUES.length);
  const fam = {};
  for (const v of VENUES) fam[v.family] = (fam[v.family] || 0) + 1;
  assert.deepEqual(Object.keys(fam).sort(), Object.keys(FAMILIES).sort(), 'every family is used, and only those');
  for (const [f, n] of Object.entries(fam)) assert.ok(n >= 5, `${f}: ${n}`);
  // the kinds the user and the spec named are all there
  for (const id of ['bowling', 'chem-lab', 'machine-shop', 'fab-lab', 'robot-cell', 'foundry', 'glass-hot-shop', 'pottery', 'woodshop', 'textile-loom', 'electronics-lab', 'bike-workshop', 'boatyard',
    'food-production', 'brewery', 'print-shop', 'bio-lab', 'physics-lab', 'observatory', 'materials-lab', 'hydroponics', 'racing-sims', 'squash', 'bouldering', 'golf-sims', 'archery', 'ice-rink',
    'trampoline', 'esports', 'billiards', 'skate-bowl', 'dojo', 'recording-studio', 'black-box', 'band-rooms', 'dance-studio', 'cinema', 'darkroom', 'gallery', 'film-stage', 'test-kitchen',
    'supper-club', 'tea-house', 'bakery-school', 'wine-cellar', 'reading-room', 'sauna', 'float-rooms', 'chapel', 'listening-room']) assert.ok(VENUE_BY_ID[id], id);
});

test('catalogue: every entry has the full shape, with values from the fixed vocabularies', () => {
  for (const v of VENUES) {
    for (const k of KEYS) assert.ok(k in v, `${v.id}: ${k}`);
    assert.match(v.id, /^[a-z0-9-]+$/);
    assert.ok(v.name && v.unit && v.one, v.id);
    assert.ok(HAZARDS.includes(v.hazard), `${v.id}: hazard ${v.hazard}`);
    assert.ok(SEPARATIONS.includes(v.separation), `${v.id}: separation ${v.separation}`);
    assert.ok(GOODS.includes(v.goods), `${v.id}: goods ${v.goods}`);
    assert.ok(['any', 'ground', 'roof'].includes(v.placement), v.id);
    assert.ok(['home', 'civic'].includes(v.scale), v.id);
    assert.ok(['single', '3-phase'].includes(v.power), v.id);
    assert.ok(['none', 'low', 'high', 'sensitive'].includes(v.vibration), v.id);
    assert.ok(Array.isArray(v.safety) && Array.isArray(v.robots) && Array.isArray(v.refs), v.id);
  }
});

test('catalogue: ranges are physical', () => {
  for (const v of VENUES) {
    const { min, typical, max } = v.cap;
    for (const c of [min, typical, max]) assert.ok(Number.isInteger(c) && c >= 1, `${v.id}: capacity ${c}`);
    assert.ok(min <= typical && typical <= max, `${v.id}: ${min} <= ${typical} <= ${max}`);
    assert.ok(v.perUnit > 0 && v.fixed >= 0, v.id);
    assert.ok(v.clear >= 2.4 && v.clear <= 10, `${v.id}: clear ${v.clear}`);
    assert.ok(v.load >= 2.5 && v.load <= 20, `${v.id}: load ${v.load}`);
    assert.ok(v.noise >= 25 && v.noise <= 120, `${v.id}: noise ${v.noise}`);
    assert.ok(v.size.min >= 15 && v.size.max <= 3000, `${v.id}: ${v.size.min} to ${v.size.max} m2`);
    // noise and separation agree: anything at 70 dB(A) or over asks something of the homes above and below; 100 and over is never ordinary
    if (v.noise >= 70) assert.notEqual(v.separation, 'none', `${v.id}: ${v.noise} dB(A) with no separation`);
    // a hazardous venue lists its safety rules; a high-hazard one needs goods access
    if (HAZARDS.indexOf(v.hazard) >= 2) assert.ok(v.safety.length >= 1, `${v.id}: no safety rules`);
    if (v.hazard === 'high') assert.ok(['goods', 'ground'].includes(v.goods), v.id);
    // the smallest venue in the catalogue's band can hold its minimum footprint
    if (v.minDims) assert.ok(v.minDims[0] * v.minDims[1] <= v.size.min * SIZE_BAND[1] + 1e-9, `${v.id}: ${v.minDims.join(' x ')} m does not fit ${v.size.min} m2`);
    // civic venues are the ones that cannot honestly sit in a home building
    if (v.scale === 'civic') assert.ok(v.size.min >= 250, v.id);
  }
});

test('catalogue: every sized example is reproducible from fixed + perUnit x capacity', () => {
  let n = 0;
  for (const v of VENUES) for (const k of ['min', 'typical', 'max']) {
    const want = Math.round((v.fixed + v.perUnit * v.cap[k]) * 10) / 10;
    assert.equal(v.size[k], want, `${v.id} at ${v.cap[k]} ${v.unit}: ${v.size[k]} != ${want}`);
    assert.equal(areaFor(v, v.cap[k]), want); assert.equal(areaFor(v.id, v.cap[k]), want);
    n++;
  }
  assert.equal(n, VENUES.length * 3);
  // the band is the validator's comfort band
  assert.deepEqual(bandFor('bowling', 8), [Math.round(548 * 0.85 * 10) / 10, Math.round(548 * 1.25 * 10) / 10]);
  assert.equal(areaFor('bowling', 8), 548);
  assert.equal(holdsText('bowling', 8), '8 lanes'); assert.equal(holdsText('bowling', 1), '1 lane'); assert.equal(holdsText('chem-lab', 12), '12 workplaces');
  // worked figures quoted from the sources come out of the formulas
  assert.equal(areaFor('fab-lab', 1), 140); assert.equal(areaFor('fab-lab', 2), 177);          // Fab Foundation: 140 m2, about 177 m2 with two of each
  assert.equal(areaFor('glass-hot-shop', 8), 326);                                              // Pittsburgh Glass Center: 3,500 sq ft, eight workstations
  assert.equal(areaFor('dance-studio', 30), 120);                                               // BB103: at least 120 m2
  for (const [seats, m2] of [[75, 125], [150, 190], [200, 270]]) assert.ok(Math.abs(areaFor('cinema', seats) - m2) / m2 <= 0.11, `cinema ${seats}`); // Independent Cinema Office
  assert.ok(Math.abs(VENUE_BY_ID.bowling.perUnit - (3.38 * 36.07) / 2) < 0.1);                 // Striker: 3.38 m a pair, 36.07 m long
  assert.ok(Math.abs(VENUE_BY_ID.billiards.perUnit - 14 * 18 * 0.0929) < 0.05);                 // Brunswick: 14 x 18 ft
});

test('catalogue: sources were opened, and estimates say so', () => {
  const urls = new Set(Object.values(SOURCES).map((s) => s.url));
  let sourced = 0, estimates = 0;
  for (const v of VENUES) {
    if (v.source == null) { assert.equal(v.basis, 'estimate', `${v.id}: no source, so it is an estimate`); estimates++; }
    else {
      assert.ok(['source', 'derived'].includes(v.basis), `${v.id}: a sourced entry is 'source' or 'derived'`);
      assert.match(v.source.url, /^https:\/\//); assert.ok(urls.has(v.source.url), `${v.id}: ${v.source.url} is in SOURCES`);
      assert.ok(v.source.title && v.source.says && v.source.says.length > 30, `${v.id}: says what it took`);
      sourced++;
    }
    for (const r of v.refs) { assert.ok(urls.has(r.url), `${v.id}: ref ${r.url}`); assert.ok(r.says, v.id); }
  }
  assert.ok(sourced >= 30, `${sourced} entries with an opened source`);
  assert.equal(sourced + estimates, VENUES.length);
});

test('pickVenues: seeded, varied, inside the budget, and different seeds give different buildings', () => {
  const a = pickVenues('crescent', 3000), b = pickVenues('crescent', 3000), c = pickVenues('trefoil', 3000);
  assert.deepEqual(a, b, 'the same seed gives the same assortment');
  assert.notDeepEqual(a.venues.map((v) => v.id), c.venues.map((v) => v.id), 'another seed, another assortment');
  for (const p of [a, c]) {
    assert.ok(p.total <= 3000 + 1e-9 && p.left >= 0, `${p.total}`);
    assert.ok(p.left < 60, `fills the budget: ${p.left} m2 left`);
    assert.deepEqual(variety(p.venues), [], 'no kind twice; enough families');
    assert.ok(p.families.length >= VARIETY.families);
    for (const v of p.venues) {
      const e = VENUE_BY_ID[v.id];
      assert.ok(v.capacity >= e.cap.min && v.capacity <= e.cap.max, v.id);
      assert.equal(v.area, areaFor(e, v.capacity)); assert.equal(v.holds, holdsText(e, v.capacity));
    }
    near(p.total, p.venues.reduce((s, v) => s + v.area, 0));
  }
  // the default constraints are a floor with homes above: nothing hazardous beyond 'low', nothing that needs a buffer floor, no civic venue
  for (const v of a.venues) { const e = VENUE_BY_ID[v.id]; assert.ok(['none', 'low'].includes(e.hazard) && e.separation !== 'buffer-floor' && e.scale === 'home' && e.clear <= 4.2, v.id); }
});
function near(x, y, tol = 0.2) { assert.ok(Math.abs(x - y) <= tol, `${x} vs ${y}`); }

test('pickVenues: constraints shape what can go where', () => {
  // a ground-floor podium with no homes above: hot work and loud venues are allowed, and the street door lets the boatyard in
  const pod = pickVenues('podium', 6000, { maxHazard: 'high', maxSeparation: 'buffer-floor', ground: true, clearHeight: 6.5 });
  assert.ok(pod.venues.some((v) => ['moderate', 'high'].includes(VENUE_BY_ID[v.id].hazard) || VENUE_BY_ID[v.id].separation === 'buffer-floor'));
  // exclude the neighbours' venues
  const first = pickVenues('n1', 1500), second = pickVenues('n1', 1500, { exclude: first.venues.map((v) => v.id) });
  assert.ok(!second.venues.some((v) => first.venues.some((q) => q.id === v.id)), 'neighbours do not repeat');
  // a family filter, a cap on count, and a low ceiling
  const sci = pickVenues('s', 400, { families: ['science'] });
  assert.ok(sci.venues.length && sci.venues.every((v) => v.family === 'science'));
  assert.ok(pickVenues('m', 5000, { maxVenues: 3 }).venues.length <= 3);
  for (const v of pickVenues('low', 2000, { clearHeight: 2.7 }).venues) assert.ok(VENUE_BY_ID[v.id].clear <= 2.7, v.id);
  // a tiny budget: nothing, honestly
  const none = pickVenues('x', 10);
  assert.equal(none.venues.length, 0); assert.equal(none.left, 10);
  // the generator itself
  const r1 = rng('a'), r2 = rng('a');
  for (let i = 0; i < 5; i++) { const x = r1(); assert.equal(x, r2()); assert.ok(x >= 0 && x < 1); }
});
