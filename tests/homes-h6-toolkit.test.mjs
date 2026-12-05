// Reference Homes toolkit, phase H6 follow-up (the toolkit owner's pass after the four H6 revisions):
// catalogue additions, venue symbols, the second-of-a-kind rule and the cross-building check, and the bugs the architects reported.
// node --test tests/homes-h6-toolkit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { validateBuilding } from '../src/homes/validate.js';
import { resolveBuilding, FURNITURE } from '../src/homes/schema.js';
import { drawFurniture, missingDrawings } from '../src/homes/furniture.js';
import { renderUnit, renderFloor, levelCaption, otherLevelsText } from '../src/homes/plan.js';
import * as T from '../src/homes/tiers.js';
import * as P from '../src/homes/programme.js';
import { variety, similarity, similarityText, segmentOf, VARIETY, SIMILARITY_WARN } from '../src/homes/abundance.js';
import { VENUE_BY_ID, SOURCES, areaFor } from '../src/data/venues-abundance.js';
import sample from '../src/homes/buildings/sample.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const clone = (x) => structuredClone(x);
const flr = (b, id) => b.floors.find((x) => x.id === id);
const sp = (b, fid, id) => flr(b, fid).spaces.flat(Infinity).find((s) => s && s.id === id);
const run = (mut) => { const b = clone(sample); mut(b); return validateBuilding(b); };
const errs = (r, rule) => r.errors.filter((e) => e.rule === rule);
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const load = async (id) => (await import(`../src/homes/buildings/${id}.js`)).default;
const spacesOf = (b) => b.floors.flatMap((f) => f.spaces.flat(Infinity)).filter(Boolean);

// ------------------------------------------------------------------ 1. catalogue additions

test('catalogue: a learner pool, a bath house, a clock and instrument repair shop and a winter garden, each its own kind', () => {
  const lp = VENUE_BY_ID['learner-pool'], bh = VENUE_BY_ID['bath-house'], cr = VENUE_BY_ID['clock-repair'], wg = VENUE_BY_ID['winter-garden'];
  for (const v of [lp, bh, cr, wg]) assert.ok(v, 'present');
  assert.equal(lp.family, 'play'); assert.equal(bh.family, 'quiet'); assert.equal(cr.family, 'making'); assert.equal(wg.family, 'nature');
  // opened sources, and the worked figures come out of the formulas
  assert.equal(lp.source.url, SOURCES.sepools.url); assert.equal(lp.basis, 'derived');
  assert.match(lp.source.says, /Learner pool 13 x 7m 91\.00 m2/); assert.match(lp.source.says, /3 m2 per bather/);
  near(lp.perUnit, Math.round(((17 * 11 + 91) / 30) * 10) / 10);                     // hall with 2 m all round + changing equal to the water, per bather
  assert.equal(areaFor(lp, 30), 304); assert.deepEqual(lp.minDims, [17, 11]); assert.equal(lp.clear, 3.5);
  assert.equal(bh.source.url, SOURCES.fluidra.url); assert.match(bh.source.says, /65 users/);
  near(bh.perUnit, Math.round(((338.84 + 117.84 + 46.63 + 2 * 38) / 65) * 10) / 10);   // water + temperature + relaxation + changing, per bather
  assert.equal(cr.source.url, SOURCES.walsh.url); assert.match(cr.source.says, /1200mm x 600mm/);
  assert.equal(wg.source, null); assert.equal(wg.basis, 'estimate'); assert.equal(wg.placement, 'ground', 'a ground-floor glasshouse, unlike the roof tropical house');
  // distinct from the stand-ins they replace
  assert.notEqual(bh.id, 'sauna'); assert.ok(VENUE_BY_ID.sauna); assert.notEqual(cr.id, 'electronics-lab'); assert.equal(VENUE_BY_ID['tropical-house'].placement, 'roof');
  // a residents' treatment or physio room is not a venue
  for (const id of ['physio', 'treatment-room', 'physio-room']) assert.equal(VENUE_BY_ID[id], undefined, id);
});

test('buildings: the stand-ins are re-pointed (learner pool, bath houses, repair shop) and still pass', async () => {
  const fam = await load('family'), eld = await load('elder'), cre = await load('crescent');
  assert.equal(spacesOf(fam).find((s) => s.id === 'pool').venue, 'learner-pool');
  assert.equal(spacesOf(fam).find((s) => s.id === 'changing' && s.venue).venue, 'learner-pool');
  assert.equal(spacesOf(eld).find((s) => s.id === 'pool').venue, 'bath-house');
  assert.equal(spacesOf(eld).find((s) => s.id === 'repair').venue, 'clock-repair');
  assert.equal(spacesOf(cre).find((s) => s.id === 'skybaths').venue, 'bath-house');
  for (const b of [fam, eld, cre]) {
    const r = validateBuilding(b);
    assert.deepEqual(r.errors.map((e) => `${e.rule}: ${e.msg}`), [], `${b.id} has no errors`);
    assert.ok(!r.tiers.abundance.some((a) => a.id === 'sauna'), `${b.id}: no sauna standing in for a pool or a bath house`);
  }
});

// ------------------------------------------------------------------ 2. venue symbols

const NEW_KINDS = ['bowling.lane', 'lab.bench', 'fume.cupboard', 'microscope.bench', 'mill', 'robot.cell', 'press.print', 'enlarger', 'brew.tun', 'archery.lane', 'archery.target',
  'trampoline.bed', 'court.squash', 'billiard.table', 'climbing.line', 'telescope', 'dome', 'seats.cinema', 'sim.rig', 'sim.golf'];
test('furniture: venue symbols exist at real sizes and draw clean', () => {
  assert.deepEqual(missingDrawings(), []);
  for (const k of NEW_KINDS) {
    const lib = FURNITURE[k];
    assert.ok(lib, k);
    const svg = drawFurniture({ kind: k, w: lib.w, d: lib.d, m: [1, 0, 0, 1, 0, 0], lib });
    assert.ok(!/NaN|undefined|Infinity/.test(svg), `${k} draws clean`);
    assert.ok((svg.match(/<(rect|line|circle|path|ellipse)/g) || []).length >= 4, `${k} is more than a box`);
  }
  // sizes from the same sources as the catalogue
  near(FURNITURE['bowling.lane'].w * 2, 3.38, 0.01); near(FURNITURE['bowling.lane'].d, 25.41);   // Striker: 3.38 m a pair, 25.41 m with pinsetter and approach
  assert.deepEqual([FURNITURE['court.squash'].w, FURNITURE['court.squash'].d], [6.4, 9.75]);       // singles court
  assert.deepEqual([FURNITURE['trampoline.bed'].w, FURNITURE['trampoline.bed'].d], [2.91, 5.05]);
  near(FURNITURE.dome.w, 5.03); near(FURNITURE['archery.lane'].d, 21);                           // Ash-Dome model R; 18 m + 3 m behind the target
  // the bowling lane shows its pins and its foul line; the squash court its short line and service boxes
  const lane = drawFurniture({ kind: 'bowling.lane', w: 1.69, d: 25.41, m: [1, 0, 0, 1, 0, 0], lib: FURNITURE['bowling.lane'] });
  assert.ok((lane.match(/<circle class="fs"/g) || []).length >= 10, 'ten pins');
  assert.match(lane, /class="ac2"/, 'the foul line');
  assert.ok(FURNITURE['bowling.lane'].loud >= 2 && FURNITURE['court.squash'].loud >= 2, 'loud venues make their rooms loud');
});
test('furniture: existing symbols keep their geometry', () => {
  const was = { lathe: [1.8, 0.7], kiln: [0.8, 0.8], wheel: [0.8, 0.8], loom: [1.4, 1.2], pooltable: [1.5, 2.7], 'seats.bank': [8.0, 5.0], seats: [5.0, 3.6], 'climbing.wall': [6.0, 1.2], trampoline: [3.0, 3.0], printer: [1.2, 0.8] };
  for (const [k, [w, d]] of Object.entries(was)) assert.deepEqual([FURNITURE[k].w, FURNITURE[k].d], [w, d], k);
  assert.equal(FURNITURE.lathe.loud, 2); assert.equal(FURNITURE.trampoline.loud, 1);
  const schema = readFileSync(join(root, 'src/homes/SCHEMA.md'), 'utf8');
  for (const k of NEW_KINDS) assert.ok(schema.includes('`' + k + '`'), `SCHEMA.md documents ${k}`);
});

// ------------------------------------------------------------------ 3. variety: a second of a kind, and neighbours

const twoKitchens = (extra = {}, first = {}) => run((b) => {
  Object.assign(sp(b, 'ground', 'kitchen'), first);
  const s = sp(b, 'ground', 'class'); Object.assign(s, { venue: 'test-kitchen', capacity: 24, instance: 'b', ...extra }); delete s.use;
});
test('rule abundance-variety: a second of a kind only in another segment or neighbourhood, and at most twice', () => {
  assert.match(errs(twoKitchens(), 'abundance-variety')[0].msg, /2 test kitchens in one building.*neither says which/);
  // segments declared on the rooms: allowed
  const ok2 = twoKitchens({ segment: 'west wing' }, { segment: 'east wing' });
  assert.equal(errs(ok2, 'abundance-variety').length, 0, errs(ok2, 'abundance-variety').map((e) => e.msg).join(' | '));
  assert.deepEqual(ok2.tiers.abundance.filter((a) => a.id === 'test-kitchen').map((a) => a.segment).sort(), ['east wing', 'west wing']);
  // the same segment, or only one declared: not allowed
  assert.match(errs(twoKitchens({ segment: 'east' }, { segment: 'east' }), 'abundance-variety')[0].msg, /both are in east/);
  assert.match(errs(twoKitchens({ segment: 'west' }), 'abundance-variety')[0].msg, /one says west, the other nothing/);
  // a third is never allowed, segments or not
  const three = run((b) => {
    Object.assign(sp(b, 'ground', 'kitchen'), { segment: 'a' });
    Object.assign(sp(b, 'ground', 'class'), { venue: 'test-kitchen', capacity: 24, instance: 'b', segment: 'b' }); delete sp(b, 'ground', 'class').use;
    Object.assign(sp(b, 'ground', 'makers'), { access: 'open', basis: 'abundance', venue: 'test-kitchen', capacity: 20, instance: 'c', segment: 'c' });
  });
  assert.match(errs(three, 'abundance-variety')[0].msg, /3 test kitchens in one building.*never a third/);
  assert.equal(VARIETY.maxOfKind, 2);
});
test('segments: a floor\'s segment, a declared neighbourhood, and a floor type repeated across two neighbourhoods', () => {
  // the neighbourhood that holds the floor's levels is its segment
  const b = clone(sample); b.neighbourhoods = [{ id: 'low', name: 'Low', levels: [0, 0] }, { id: 'up', name: 'Up', levels: [1, 5] }];
  const m = resolveBuilding(b);
  assert.equal(segmentOf(m, m.floors.find((f) => f.id === 'ground'), {}), 'low');
  assert.equal(segmentOf(m, m.floors.find((f) => f.id === 'ground'), { segment: 'east' }), 'east', 'a room\'s own segment wins');
  // the flats' floor type stands on levels 1 and 2: one venue on it is two venues
  const rep = (nb) => run((x) => { if (nb) x.neighbourhoods = nb; Object.assign(sp(x, 'home', 'north'), { access: 'open', basis: 'abundance', venue: 'board-games', capacity: 12 }); });
  assert.ok(errs(rep(null), 'abundance-variety').some((e) => /repeated on 2 levels/.test(e.msg)), 'no neighbourhoods: still an error');
  assert.ok(errs(rep([{ id: 'a', levels: [1, 2] }]), 'abundance-variety').some((e) => /repeated on 2 levels/.test(e.msg)), 'both levels in one neighbourhood: an error');
  const two = rep([{ id: 'a', levels: [0, 1] }, { id: 'b', levels: [2, 5] }]);
  assert.equal(errs(two, 'abundance-variety').length, 0, 'each level in its own neighbourhood: a second of a kind, allowed');
});
test('variety() on a list: the old behaviour without segments, the ruling with them', () => {
  assert.match(variety([{ id: 'pottery', family: 'making' }, { id: 'pottery', family: 'making' }])[0], /2 pottery studio with kiln rooms in one building/);
  assert.deepEqual(variety([{ id: 'pottery', family: 'making', segment: 'n1' }, { id: 'pottery', family: 'making', segment: 'n2' }]), []);
  assert.equal(variety([1, 2, 3].map((i) => ({ id: 'pottery', family: 'making', segment: 'n' + i }))).length, 1);
});

test('rule demand-*: instance separates two venues of one type, each judged whole (it was ignored)', () => {
  const restaurant2 = (instance) => run((b) => { const s = sp(b, 'ground', 'class'); Object.assign(s, { basis: 'demand', venue: 'restaurants', count: 1, ...(instance ? { instance } : {}) }); delete s.capacity; delete s.use; });
  const pooled = restaurant2(null);
  assert.equal(pooled.tiers.demand.length, 1, 'no instance: the rooms are one venue');
  assert.match(errs(pooled, 'demand-size')[0].msg, /489\.6 m2 drawn as 1 standard restaurant/);
  const apart = restaurant2('second');
  assert.equal(apart.tiers.demand.length, 2, 'two venues');
  const [big, small] = apart.tiers.demand;
  assert.equal(big.verdict, 'whole'); assert.equal(small.verdict, 'too small'); assert.equal(small.instance, 'second');
  assert.match(errs(apart, 'demand-size')[0].msg, /^Reading room: 115\.2 m2 drawn as 1 standard/);
});

test('similarity: shared long-tail ids per pair, the matrix and the repeats, warned above 50%', () => {
  const s = similarity([{ id: 'a', venues: ['x', 'y', 'z', 'w'] }, { id: 'b', venues: ['x', 'y', 'z', 'q', 'r', 's'] }, { id: 'c', venues: ['q'] }, { id: 'd', venues: [] }]);
  assert.equal(SIMILARITY_WARN, 0.5);
  const ab = s.pairs.find((p) => p.a === 'a' && p.b === 'b');
  assert.deepEqual(ab.shared, ['x', 'y', 'z']); near(ab.score, 3 / 4); near(ab.jaccard, 3 / 7); assert.equal(ab.warn, true);
  assert.equal(s.pairs.find((p) => p.a === 'a' && p.b === 'c').warn, false);
  assert.equal(s.pairs.find((p) => p.a === 'b' && p.b === 'c').score, 1, 'one building inside the other');
  assert.equal(s.matrix.a.b, s.matrix.b.a); assert.equal(s.matrix.a.d, null);
  assert.deepEqual(s.repeated.find((r) => r.venue === 'q').buildings, ['b', 'c']);
  const txt = similarityText(s);
  assert.match(txt, /WARN a \/ b: 75%/); assert.match(txt, /repeated across buildings: .*x \(a, b\)/);
});
test('check.mjs --set prints the cross-building matrix of the registered buildings', () => {
  const r = spawnSync(process.execPath, [join(root, 'src/homes/check.mjs'), '--set'], { encoding: 'utf8', timeout: 240000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Shared long-tail venue ids between neighbours/);
  for (const id of ['crescent', 'family', 'elder', 'trefoil']) assert.match(r.stdout, new RegExp(`\\n  ${id}\\s+(\\S+\\s+){5}`), id);
  assert.ok(!/\n {2}sample /.test(r.stdout), 'the sample is not a neighbour');
  assert.match(r.stdout, /\d+ warning\(s\)/);
});

// ------------------------------------------------------------------ 4. bugs

test('programmeWhy: a floor\'s or the building\'s reason is printed once, not beside every room; a room\'s own stays beside it', () => {
  const r = validateBuilding(sample), why = sample.programmeWhy;
  assert.ok(why, 'the sample states one for the building');
  const text = T.tierText(r.tiers), count = (s) => s.split(why).length - 1;
  assert.equal(count(text), 1, 'once in the text');
  assert.match(text, /by choice, for the whole building: a worked example/);
  const html = T.tierHtml(r.tiers, { id: 'sample' });
  assert.equal(count(html), 1, 'once on the page'); assert.match(html, /class="prog__why"/);
  // the waiver itself still applies to every room (nothing that passed now fails)
  assert.deepEqual(r.errors, []);
  // a room's own reason is still printed beside it
  const g = r.tiers.residents.groups[0], room = g.rooms[0];
  const own = run((b) => { sp(b, room.floor, room.id).programmeWhy = 'kept large for the dances'; });
  assert.match(T.tierText(own.tiers), /\(by choice: kept large for the dances\)/);
  assert.equal(count(T.tierText(own.tiers)), 1, 'the building\'s reason is still stated once');
  // and the parts: own against shared
  assert.deepEqual(P.whyParts([{ why: 'a', whyFrom: 'floor', floor: 'f', floorName: 'F' }, { why: 'b', whyFrom: 'room', floor: 'f', floorName: 'F' }]), { whyOwn: 'b', whyShared: [{ from: 'floor', floor: 'f', floorName: 'F', why: 'a' }] });
});
test('programmeWhy on a club floor (trefoil): the reason is stated once for its floor', async () => {
  const t = validateBuilding(await load('trefoil'));
  const text = T.tierText(t.tiers);
  const rows = text.split('\n').filter((l) => /\(by choice: Long-tail venues/.test(l));
  assert.equal(rows.length, 0, 'not beside each residents\' room');
  assert.ok(/by choice, for Club floor/.test(text));
});

test('seat-spacing: the message names the limit it tests (half the spacing), not the spacing', () => {
  const b = clone(sample);
  for (const id of ['home', 'duplex-entry']) { const f1 = flr(b, id); f1.furniture = f1.furniture.flat(Infinity).filter((it) => !FURNITURE[it.kind].seat); }
  const w = validateBuilding(b).warnings.find((q) => q.rule === 'seat-spacing');
  assert.ok(w);
  const far = Number(/route are ([\d.]+) m from the nearest seat/.exec(w.msg)[1]);
  assert.ok(far > 15, `${far} m is over the 15 m it is tested against`);
  assert.match(w.msg, /more than 15 m: a bench or chair at least every 30 m .* leaves nobody more than 15 m from one/);
});

test('walk-down homes: their levels are captioned from the front door, and the floor of their lower levels says so', async () => {
  assert.equal(levelCaption(0, 0, 2), 'Entry level'); assert.equal(levelCaption(1, 0, 2), 'Upper level');
  assert.equal(levelCaption(0, 1, 2), 'Lower level'); assert.equal(levelCaption(1, 1, 2), 'Entry level');
  assert.equal(levelCaption(2, 0, 3), 'Level +2'); assert.equal(levelCaption(0, 1, 3), 'Level −1');
  const c = await load('crescent'), m = resolveBuilding(c);
  const down = [...m.units.values()].find((u) => u.parts.length === 2 && u.entryLevel === 1);
  assert.ok(down, 'the Crescent has walk-down homes');
  const caps = (renderUnit(c, down.id, {}).match(/class="lv-cap"[^>]*>([^<]*)/g) || []).map((x) => x.split('>')[1]);
  assert.deepEqual(caps, ['Lower level', 'Entry level']);
  const up = [...m.units.values()].find((u) => u.parts.length === 2 && u.entryLevel === 0);
  assert.deepEqual((renderUnit(c, up.id, {}).match(/class="lv-cap"[^>]*>([^<]*)/g) || []).map((x) => x.split('>')[1]), ['Entry level', 'Upper level']);
  assert.match(renderFloor(c, 'down', {}), /lower levels of the homes above/);
  assert.ok(!/upper levels of the homes below/.test(renderFloor(c, 'down', {})));
  assert.match(renderFloor(c, 'up', {}), /upper levels of the homes below/);
  assert.equal(otherLevelsText([{ isEntry: false, part: 0, base: { entryLevel: 1 } }, { isEntry: false, part: 1, base: { entryLevel: 0 } }]), 'levels of homes entered from the floors above and below');
});

test('page: long route titles wrap on a phone; the tiers tables clear the sticky tab bar', () => {
  const css = readFileSync(join(root, 'src/homes/homes.css'), 'utf8');
  assert.match(css, /\.pick--routes \.btn \{[^}]*white-space: normal/);
  assert.match(css, /\.tiers, \.tiers__h4, \.prog, [^{]*\{ scroll-margin-top/);
  assert.match(css, /@media \(max-width: 520px\) \{ html \{ scroll-padding-top/);
});
test('screenshots: zoom on the densest drawn region, check it is not blank, and clear a building\'s stale shots first', () => {
  const src = readFileSync(join(root, 'tests/homes.shot.mjs'), 'utf8');
  assert.match(src, /const densest = /); assert.match(src, /zoomShot\(null, 'floor-zoom'\)/); assert.match(src, /zoomShot\('se', 'floor-zoom-se'\)/);
  assert.match(src, /visibleHits/); assert.ok(!/ArrowRight'\);\n/.test(src), 'no fixed pan to a corner');
  assert.match(src, /function clearStale\(id\)/); assert.match(src, /clearStale\(id\);/);
  assert.match(src, /flatBar\(page, true\)/, 'the sticky bar is laid flat for section shots');
});
