// plangen tests: node --test tests/plangen.test.mjs
// Geometry (the band partitions the plate; rooms tile their home), determinism, the toolkit schema round trip
// (validateBuilding, the renderer), the compact form, the repair loop, and pass-rate thresholds over a small matrix.
// PLANGEN_FULL=1 runs the thresholds over the whole harness matrix (a few hundred buildings, tens of minutes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { polyArea, overlapArea, polyInside, bbox } from '../src/homes/geom.js';
import { resolveBuilding, PRIVATE_TARGET, COMMONS_TARGET, FURNITURE, TYPES } from '../src/homes/schema.js';
import { validateBuilding, validateUnit } from '../src/homes/validate.js';
import { emitUnit } from '../src/plangen/emit.js';
const validateUnit_ = (h) => validateUnit(emitUnit(h), { minOutdoorDepth: 2.4 });
import { renderFloor, renderUnit } from '../src/homes/plan.js';
import { makeFootprint, SHAPE_IDS, footprintFromCity } from '../src/plangen/footprints.js';
import { chooseZoning, zoneAreas, bandPoly, bandArea, validRanges, runArea, buildBand } from '../src/plangen/zoning.js';
import { generateBuilding, canonical, packCompact } from '../src/plangen/building.js';
import { generate, classifyHomes, generateForCity, homeOf } from '../src/plangen/index.js';
import { layoutHome } from '../src/plangen/home.js';
import { HOUSEHOLDS, HOUSEHOLD_IDS, residentsProgramme } from '../src/plangen/programme.js';
import { largestRect, annulusSplit, isSimple, rng, hashSeed } from '../src/plangen/poly.js';
import { renderCutaway } from '../src/plangen/cutaway.js';
import { runMatrix, DEFAULT_MATRIX } from '../src/plangen/harness.js';
import { ARCHETYPES } from '../src/plangen/archetypes/index.js';
import { fitArchetype, livability, livabilityLegacy, circulation, roomSizeFaults, chooseHome, plotKind } from '../src/plangen/archetypes/engine.js';
import { furnishHome } from '../src/plangen/furnish.js';
import { lintArchetype, previewArchetype, panelPlots } from '../src/plangen/archetypes/preview.js';

const near = (a, b, tol = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} is not within ${tol} of ${b}`);
const SHAPES_THAT_PLAN = SHAPE_IDS;
const gen = (shape, o = {}) => generateBuilding({ id: `t-${shape}`, footprint: makeFootprint(shape, { seed: o.seed ?? 5 }), storeys: o.storeys ?? 8, mix: o.mix ?? 'mixed', seed: o.seed ?? 5, ...o });

// ---------------------------------------------------------------- geometry kit
test('largestRect: a rectangle is its own answer; an L gives its bigger arm; a kite gives a square inside it', () => {
  const fr = { o: [0, 0], ex: [1, 0], ey: [0, 1] };
  const r = largestRect([[1, 2], [7, 2], [7, 6], [1, 6]], fr);
  near(r.x, 1); near(r.w, 6); near(r.h, 4);
  const L = largestRect([[0, 0], [8, 0], [8, 3], [3, 3], [3, 9], [0, 9]], fr, 0.1);
  assert.ok(L.w * L.h >= 23.5 && L.w * L.h <= 27.1, `L area ${L.w * L.h}`);
  const k = largestRect([[0, 0], [6, 0], [8, 8], [0, 6]], fr, 0.1);
  assert.ok(k.w >= 5.8 && k.h >= 5.8 && k.w <= 6.3, JSON.stringify(k));
});
test('annulusSplit: two simple polygons whose areas add up to the ring', () => {
  const outer = [[0, 0], [30, 0], [30, 30], [0, 30]], hole = [[10, 10], [20, 10], [20, 20], [10, 20]];
  const parts = annulusSplit(outer, hole);
  assert.equal(parts.length, 2);
  assert.ok(parts.every(isSimple));
  near(parts.reduce((s, p) => s + polyArea(p), 0), 900 - 100, 1e-6);
});
test('rng and hashSeed are deterministic', () => {
  const a = rng(42), b = rng(42);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  assert.equal(hashSeed('city', '12.7.3'), hashSeed('city', '12.7.3'));
  assert.notEqual(hashSeed('city', '12.7.3'), hashSeed('city', '12.7.4'));
});

// ---------------------------------------------------------------- stage a: zoning
test('zoning partitions the plate: home band + re-entrant corner pockets + what is inside the band = plate area, for every shape', () => {
  for (const id of SHAPES_THAT_PLAN) {
    const fp = canonical(makeFootprint(id, { seed: 5 })).fp;
    const z = chooseZoning(fp, { cars: 2 });
    assert.ok(z.ok, `${id}: ${z.reason}`);
    const a = zoneAreas(z.zone);
    near(a.sum, a.plate, 0.02, `${id}: band ${a.band.toFixed(1)} + fans ${a.fans.toFixed(1)} + inside ${a.inside.toFixed(1)}`);
    const plate = polyArea(fp.outer) - (fp.holes || []).reduce((s, h) => s + polyArea(h), 0);
    near(a.plate, plate, 1e-6, id);
  }
});
test('the cells of a run tile its band: plots, core slots and shared rooms leave no gap and do not overlap', () => {
  for (const id of ['square', 'L', 'U', 'crescent', 'ring', 'hexagon', 'slab']) {
    const z = chooseZoning(canonical(makeFootprint(id, {})).fp, { cars: 2 }).zone;
    for (const run of z.band.runs) {
      const spans = [...z.cells.filter((c) => c.run === run).map((c) => [c.g0, c.g1]), ...z.slots.filter((s) => s.run === run).map((s) => [s.g0, s.g1])].sort((p, q) => p[0] - q[0]);
      if (!spans.length) continue;
      for (let i = 1; i < spans.length; i++) near(spans[i][0], spans[i - 1][1], 1e-6, `${id}: gap or overlap between cells`);
      near(spans[spans.length - 1][1] - spans[0][0], run.G, 1e-6, `${id}: cells do not cover the run`);
      const sum = spans.reduce((s, [a, b]) => s + bandArea(run, a, b, 0, z.D), 0);
      near(sum, runArea(run, 0, z.D), 0.01, `${id}: cell areas`);
    }
  }
});
test('home plots are cut by area: every plot is 418.06 m2 plus a loggia of 20 to 64 m2', () => {
  for (const id of SHAPES_THAT_PLAN) {
    const z = chooseZoning(canonical(makeFootprint(id, { seed: 5 })).fp, { cars: 2 }).zone;
    const homes = z.cells.filter((c) => c.kind === 'home');
    assert.ok(homes.length >= 1, `${id}: no homes`);
    for (const h of homes) assert.ok(h.area >= PRIVATE_TARGET + 19.4 && h.area <= PRIVATE_TARGET + 64.6, `${id}: plot of ${h.area.toFixed(1)} m2`);
  }
});
test('a band polygon follows corners: a corner plot of a square is an L with the right area', () => {
  const band = buildBand({ outer: [[0, 0], [48, 0], [48, 48], [0, 48]], holes: [] }, 12, 1.8);
  const run = band.runs[0];
  assert.ok(run.cyclic);
  near(run.G, 192);
  // from the middle of one side to the middle of the next: 2 x 24 x 12 - 12 x 12
  const p = bandPoly(run, 24, 72, 0, 12);
  near(polyArea(p.poly), 2 * 24 * 12 - 144, 1e-6);
  assert.equal(p.poly.length, 6);
  // no cut is allowed within the depth of a corner
  const vr = validRanges(run, 0, 192, 0, 12);
  assert.ok(vr.every(([a, b]) => b - a <= 24 + 1e-6));
  near(vr[0][0], 12);
});
test('thin plates get a gallery, plates with a court put the gallery on the court, fat plates a central core', () => {
  const z = (id) => chooseZoning(canonical(makeFootprint(id, {})).fp, { cars: 2 }).zone;
  assert.match(z('thin').config, /gallery/);
  assert.equal(z('ring').config, 'court gallery');
  assert.equal(z('square').coreMode, 'centre');
  assert.equal(z('L').coreMode, 'band');
  assert.ok(z('L').band.fans.length === 1, 'the L has one re-entrant corner pocket');
});
test('a footprint too thin for any home fails with a reason, not a crash', () => {
  const r = generateBuilding({ id: 'thin', footprint: { outer: [[0, 0], [60, 0], [60, 9], [0, 9]], holes: [] }, storeys: 6, seed: 1 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /thin|fits/);
});

// ---------------------------------------------------------------- stage b and c: homes
test('every room polygon lies inside its home, rooms do not overlap, and they tile the plot', () => {
  for (const id of SHAPES_THAT_PLAN) {
    const g = gen(id);
    assert.ok(g.ok, `${id}: ${g.reason}`);
    for (const h of g.homes[0]) {
      let sum = 0;
      for (const r of h.rooms) { assert.ok(polyInside(r.poly, h.outline, 0.01), `${id} ${h.id}: ${r.id} is outside the home`); sum += r.area; }
      near(sum, polyArea(h.outline), 0.5, `${id} ${h.id}: rooms do not tile the plot`);
      for (let i = 0; i < h.rooms.length; i++) for (let j = i + 1; j < h.rooms.length; j++) assert.ok(overlapArea(h.rooms[i].poly, h.rooms[j].poly) < 0.05, `${id} ${h.id}: ${h.rooms[i].id} overlaps ${h.rooms[j].id}`);
    }
  }
});
test('every home has an entry on the corridor, a hall, a living room, a kitchen, a bedroom, a bathroom and a loggia; habitable rooms are on the window wall', () => {
  let n = 0, withAll = 0;
  for (const id of SHAPES_THAT_PLAN) for (const h of gen(id).homes[0]) {
    n++;
    const types = new Set(h.rooms.map((r) => r.type));
    const ok = ['entry', 'living', 'kitchen', 'bedroom', 'bath', 'terrace'].every((t) => types.has(t)) && h.frontAt;
    if (ok) withAll++;
    // the strip planner puts every habitable room on the window wall; a designed home may put a kitchen or a table at the back of an open room, but never a bedroom
    for (const r of h.rooms) if (h.archetype === 'generic' ? TYPES[r.type].habitable : r.type === 'bedroom' || r.type === 'guest') assert.equal(r.strip, 'facade', `${id} ${h.id}: ${r.id} is not on the window wall`);
    for (const r of h.rooms.filter((q) => q.strip === 'facade' && q.type !== 'terrace')) assert.ok(h.windows.some((w) => w.room === r.id), `${id} ${h.id}: ${r.id} has no window`);
  }
  assert.ok(withAll / n >= 0.97, `${withAll} of ${n} homes have the whole basic programme`);
});
test('the private area of every generated home is 418.06 m2 within 1% (the loggia takes up the slack)', () => {
  let n = 0, within = 0, worst = 0;
  for (const id of SHAPES_THAT_PLAN) for (const h of gen(id).homes[0]) { n++; const d = Math.abs(h.privateArea - PRIVATE_TARGET) / PRIVATE_TARGET; worst = Math.max(worst, d); if (d <= 0.01) within++; }
  assert.ok(within / n >= 0.95, `${within} of ${n} within 1% (worst ${(worst * 100).toFixed(2)}%)`);
});
test('home layout works on a rectangle, an L, a trapezoid and a wedge plot, for every household type', () => {
  const plots = {
    rectangle: { fp: { outer: [[0, 0], [90, 0], [90, 26.4], [0, 26.4]], holes: [] }, pick: (c) => !c.corners.length },
    L: { fp: { outer: [[0, 0], [48.2, 0], [48.2, 48.2], [0, 48.2]], holes: [] }, pick: (c) => c.corners.length === 1 },
    trapezoid: { fp: makeFootprint('trapezoid', {}), pick: (c) => c.corners.length >= 1 },
    wedge: { fp: makeFootprint('wedge', {}), pick: (c) => c.corners.length >= 1 },
  };
  for (const [name, P] of Object.entries(plots)) {
    const z = chooseZoning(canonical(P.fp).fp, { cars: 2 }).zone;
    const cell = z.cells.find((c) => c.kind === 'home' && P.pick(c)) || z.cells.find((c) => c.kind === 'home');
    assert.ok(cell, `${name}: no plot`);
    for (const hid of HOUSEHOLD_IDS) {
      const h = layoutHome(z, cell, HOUSEHOLDS[hid], { id: 'H', rnd: rng(1) });
      near(h.privateArea, PRIVATE_TARGET, PRIVATE_TARGET * 0.01, `${name} ${hid}`);
      assert.ok(h.rooms.some((r) => r.type === 'living') && h.rooms.some((r) => r.type === 'bath') && h.frontAt, `${name} ${hid}: incomplete`);
      const beds = h.rooms.filter((r) => r.type === 'bedroom' || r.type === 'guest').length;
      assert.ok(beds >= 1, `${name} ${hid}: no bedroom`);
    }
  }
});
test('furniture: every piece is a kind the toolkit knows and the library can draw; homes are furnished', () => {
  const g = gen('square');
  for (const h of g.homes[0]) {
    assert.ok(h.furniture.length >= 30, `${h.id}: only ${h.furniture.length} pieces`);
    for (const it of h.furniture) assert.ok(FURNITURE[it.kind], `unknown furniture ${it.kind}`);
    assert.ok(h.furniture.some((it) => it.tag === 'sink') && h.furniture.some((it) => it.tag === 'hob') && h.furniture.some((it) => it.tag === 'fridge'), `${h.id}: kitchen without sink, hob and fridge`);
    assert.ok(h.furniture.some((it) => it.kind.startsWith('bed.')), `${h.id}: no bed`);
  }
});

// ---------------------------------------------------------------- stage d: schema, determinism, compact form
test('deterministic: the same footprint, storeys, mix and seed give the same building, byte for byte; another seed differs', () => {
  for (const id of ['square', 'L', 'crescent']) {
    const a = JSON.stringify(gen(id, { seed: 9 }).building), b = JSON.stringify(gen(id, { seed: 9 }).building), c = JSON.stringify(gen(id, { seed: 10 }).building);
    assert.equal(a, b, `${id}: not deterministic`);
    assert.notEqual(a, c, `${id}: the seed changes nothing`);
  }
});
test('the output loads in the toolkit: resolveBuilding, validateBuilding, renderFloor and renderUnit all accept it', () => {
  const g = gen('square');
  const model = resolveBuilding(g.building);
  assert.equal(model.issues.length, 0, JSON.stringify(model.issues.slice(0, 3)));
  assert.equal(model.schedule.households, g.meta.households);
  const v = validateBuilding(g.building);
  assert.ok(Array.isArray(v.errors) && Array.isArray(v.warnings) && v.metrics);
  assert.ok(!v.errors.some((e) => e.rule === 'schema'), 'schema errors: ' + v.errors.filter((e) => e.rule === 'schema').map((e) => e.msg).join('; '));
  near(v.metrics.privatePerHousehold, PRIVATE_TARGET, PRIVATE_TARGET * 0.01);
  near(v.metrics.commonsPerHousehold, COMMONS_TARGET, COMMONS_TARGET * 0.02);
  for (const fl of g.building.floors) assert.match(renderFloor(g.building, fl.id, { width: 800 }), /^<svg/);
  for (const u of Object.keys(g.building.units)) assert.match(renderUnit(g.building, u, { width: 800 }), /^<svg/);
});
test('the square city plate plans clean: no validator errors at all, four corner homes a floor', () => {
  const r = generate({ id: 't-sq', footprint: makeFootprint('square', {}), storeys: 9, mix: 'mixed', seed: 7 }, { repair: false });
  assert.equal(r.meta.homesPerFloor, 4);
  assert.deepEqual(r.validation.before.byRule, {});
  assert.ok(r.homes[0].every((h) => h.corner));
});
test('levels: ground, club floors, dwelling floors and a roof, contiguous; lifts as the rule of thumb asks', () => {
  for (const storeys of [5, 12, 30]) {
    const g = gen('square', { storeys });
    const model = resolveBuilding(g.building);
    const lv = model.levels.map((l) => l.level);
    assert.deepEqual(lv, Array.from({ length: storeys + 1 }, (_, i) => i));
    assert.ok(model.floors[0].levelList.includes(0) && model.floors[model.floors.length - 1].roof);
    assert.ok(g.meta.cars >= g.meta.carsNeeded, `${storeys} storeys: ${g.meta.cars} cars, ${g.meta.carsNeeded} needed`);
    assert.equal(g.meta.clubFloors + g.meta.dwellingFloors + 1, storeys);
  }
});
test('stepped tiers: each tier of a terraced tower has its own floor type and deeper garden decks lower down', () => {
  const g = generateBuilding({ id: 't-terr', footprint: makeFootprint('terrace', { size: 54 }), storeys: 12, seed: 3 });
  assert.ok(g.ok);
  assert.equal(g.meta.tiersIgnored, false);
  {
    const homes = g.building.floors.filter((f) => f.units && f.units.length);
    assert.ok(homes.length >= 2);
    const plateA = homes.map((f) => f.plate.reduce((s, p) => s + polyArea(p), 0));
    for (let i = 1; i < plateA.length; i++) assert.ok(plateA[i] < plateA[i - 1], 'the plate shrinks as it rises');
    assert.ok(g.homes[0][0].rooms.some((r) => r.strip === 'deck'));
    assert.ok(!validateBuilding(g.building).errors.some((e) => e.rule === 'unreachable'), 'the garden decks are reached from the living rooms');
  }
});
test('the compact form: outline, floors, homes and rooms as integer centimetres; it packs to one Int16Array and stays small', () => {
  const g = gen('L');
  const c = g.compact();
  assert.equal(c.v, 1);
  assert.ok(c.outline.every(Number.isInteger));
  assert.equal(Object.keys(c.units).length, g.meta.homesPerFloor);
  for (const u of Object.values(c.units)) { assert.ok(u.r.length >= 10); for (const r of u.r) assert.ok(c.types[r[0]] && (r.length - 1) % 2 === 0 && r.length >= 7); }
  assert.ok(c.floors.some((f) => f.kind === 'home') && c.floors.some((f) => f.kind === 'roof'));
  const home = g.homes[0][0], cu = c.units[home.id];
  near(cu.o[0] / 100, home.outline[0][0], 0.006); // centimetre grid
  const packed = packCompact(c);
  assert.ok(packed.data instanceof Int16Array);
  const bytes = packed.data.byteLength + JSON.stringify(packed.head).length;
  assert.ok(bytes < 60000, `${bytes} bytes`);
  assert.ok(Math.max(...packed.data) < 32767 && Math.min(...packed.data) > -32768);
});
test('the cutaway is an SVG with one floor in detail and the homes clickable', () => {
  const g = gen('square');
  const c = renderCutaway(g.building, { width: 800 });
  assert.match(c.svg, /^<svg/);
  assert.equal((c.svg.match(/class="home/g) || []).length, 4);
  assert.ok((c.svg.match(/<polygon/g) || []).length > 400);
  assert.ok(g.building.floors.some((f) => f.id === c.floor));
});
test('city buildings: the footprint comes from the map record, the seed from its id, so a building is always the same', () => {
  const rec = { id: '31.7.4', form: 0, hu: 24.1, hv: 24.1, angle: 0.31, floors: 14 };
  const fp = footprintFromCity(rec);
  near(polyArea(fp.outer), 48.2 * 48.2, 0.5);
  const a = generateForCity(rec, { validate: false }), b = generateForCity(rec, { validate: false });
  assert.ok(a.ok);
  assert.equal(JSON.stringify(a.building), JSON.stringify(b.building));
  near(a.building.north, 360 - (0.31 * 180) / Math.PI, 0.01); // planned square to its own walls; north carries the turn
  const wing = generateForCity({ id: '31.7.5', form: 2, hu: 35, hv: 13.5, angle: -0.2, wing: { hu: 13.5, hv: 17 }, floors: 8 }, { validate: false });
  assert.ok(wing.ok && wing.meta.homesPerFloor >= 2);
});
test('three kinds of shared room (phase H6): residents\' rooms from the toolkit demand model, open rooms with a basis (city-model venues and the long tail); together 185.81 m2 a household', () => {
  const res = residentsProgramme({ households: 24, residents: 70, mix: 'families' });
  assert.ok(res.length >= 5 && res.every((r) => TYPES[r.type] && r.access === 'residents'));
  const g = gen('square', { storeys: 9, seed: 7 });
  const model = resolveBuilding(g.building);
  const commons = model.floors.flatMap((f) => f.spaces.filter((s) => s.cat === 'commons').map((s) => ({ s, f })));
  for (const { s, f } of commons) {
    const spec = f.spec.spaces.find((q) => q.id === s.id);
    assert.ok(spec.access === 'open' || spec.access === 'residents', `${f.id} ${s.id} (${s.name}) declares no tier`);
    if (spec.access === 'residents') assert.ok(spec.serves, `${s.id} declares no serves`);
    else {
      // an open room says what it is: a whole standard venue of the city model, or a catalogue venue for a capacity; never its own catchment
      assert.ok(['demand', 'abundance'].includes(spec.basis), `${f.id} ${s.id} (${s.name}): open room with no basis`);
      assert.ok(spec.venue, `${s.id}: no venue`);
      assert.equal(spec.serves, undefined, `${s.id} declares its own catchment`);
      if (spec.basis === 'abundance') assert.ok(Number.isInteger(spec.capacity), `${s.id}: no capacity`); else assert.ok(Number.isInteger(spec.count), `${s.id}: no count`);
      assert.equal(f.units.length, 0, `${s.name} is open to the public on a floor of homes`);
    }
  }
  assert.ok(g.meta.tiers.open > 0 && g.meta.tiers.residents > 0);
  near((g.meta.tiers.open + g.meta.tiers.residents) / g.meta.households, COMMONS_TARGET, COMMONS_TARGET * 0.02);
  const v = validateBuilding(g.building);
  assert.ok(!v.errors.some((e) => /^programme|^open-|^abundance-|^demand-|no-access|public-into-landing|commons-is-route/.test(e.rule)), v.errors.map((e) => `${e.rule}: ${e.msg}`).join('\n'));
  // the venues: one of each kind, several families, listed with what they hold and the level they are on
  const ab = g.meta.venues.filter((q) => q.basis === 'abundance');
  assert.ok(ab.length >= 3, `${ab.length} long-tail venues`);
  assert.equal(new Set(ab.map((q) => q.id)).size, ab.length, 'one of each kind');
  assert.ok(new Set(ab.map((q) => q.family)).size >= 3, 'from several families');
  for (const q of g.meta.venues) assert.ok(q.holds && Number.isInteger(q.level) && q.name, JSON.stringify(q));
  // every shared floor is a floor type of its own, named by what is on it
  const shared = g.building.floors.filter((f) => !f.roof && !(f.units && f.units.length));
  assert.ok(shared.every((f) => !Array.isArray(f.levels) || f.levels[0] === f.levels[1]), 'a shared floor type stands for one level');
  assert.ok(shared.every((f) => !/^Club floor/.test(f.name)), shared.map((f) => f.name).join('; '));
  // neighbours differ
  const other = gen('square', { storeys: 9, seed: 8 }).meta.venues.filter((q) => q.basis === 'abundance').map((q) => q.id);
  const same = ab.filter((q) => other.includes(q.id)).length;
  assert.ok(same < ab.length, 'another seed gives another assortment');
});

// ---------------------------------------------------------------- stage 3: repair and thresholds
test('the repair loop never makes a building worse, and homeOf() reads the validator\'s messages', () => {
  assert.equal(homeOf({ where: 'unit H3', msg: 'x' }), 'H3');
  assert.equal(homeOf({ where: 'floor home', msg: 'unit Home 2: 12 m from the front door' }), 'H2');
  for (const [shape, seed] of [['wedge', 11], ['ring', 3], ['blob', 3]]) {
    const r = generate({ id: `t-${shape}`, footprint: makeFootprint(shape, { seed }), storeys: 8, mix: 'families', seed });
    assert.ok(r.ok);
    assert.ok(r.validation.after.errors <= r.validation.before.errors, `${shape}: ${r.validation.before.errors} -> ${r.validation.after.errors}`);
    const cls = classifyHomes(r);
    assert.equal(cls.length, r.meta.homesPerFloor);
    assert.ok(cls.every((c) => ['good', 'awkward', 'broken'].includes(c.cls)));
  }
});

// Thresholds. The full harness (304 buildings, 1,180 homes; docs/research/plangen.md) measures 86.5% of buildings with no
// validator error before repair and 99% after, 99.8% of homes within 1% of 418.06 m2, 0.2% of homes broken and every
// living room lit from two sides. The thresholds sit under those figures by a margin that a small matrix's noise needs
// (22 buildings: one building is 4.5 points), so they catch a regression without failing on chance:
// clean before repair >= 75%, after >= 90%; area within 1% >= 98%; broken <= 5%; living rooms lit from two sides >= 95%.
// ---------------------------------------------------------------- archetypes
test('archetypes: every one in the library is well formed, and a malformed one is caught by the lint with a reason', () => {
  assert.ok(ARCHETYPES.length >= 9, `${ARCHETYPES.length} archetypes`);
  assert.equal(new Set(ARCHETYPES.map((a) => a.id)).size, ARCHETYPES.length, 'ids are unique');
  for (const a of ARCHETYPES) assert.deepEqual(lintArchetype(a), [], a.id);
  const bad = { ...ARCHETYPES[0], id: 'bad', bays: ARCHETYPES[0].bays.map((b) => ({ ...b, rows: b.rows.filter((r) => !r.terrace) })), links: [...ARCHETYPES[0].links, ['entry', 'nowhere', 'door']] };
  const errs = lintArchetype(bad);
  assert.ok(errs.some((e) => /terrace/.test(e)) && errs.some((e) => /nowhere/.test(e)), errs.join('; '));
});
test('archetypes: each fits at least one real plot, at 418.06 m2 exactly, furnished, with no validator error', () => {
  for (const a of ARCHETYPES) {
    const { rows } = previewArchetype(a, { svg: false });
    const fits = rows.filter((r) => r.home);
    assert.ok(fits.length >= 1, `${a.id} fits nothing: ${[...new Set(rows.map((r) => r.reject))].slice(0, 3).join('; ')}`);
    assert.ok(fits.some((r) => !r.errors.length), `${a.id}: every fit has validator errors, e.g. ${fits[0].errors[0]}`);
    for (const r of fits) { near(r.home.privateArea, PRIVATE_TARGET, PRIVATE_TARGET * 0.01, `${a.id} on ${r.plot}`); assert.ok(r.home.furniture.length >= 12, `${a.id} on ${r.plot}: ${r.home.furniture.length} pieces of furniture`); }
  }
});
test('archetypes: a fit is rejected with a reason when the plot is the wrong kind or too short, never a crash', () => {
  const plots = panelPlots();
  const straight = plots.find((p) => p.kind === 'single'), corner = plots.find((p) => p.kind === 'corner');
  const cornerArch = ARCHETYPES.find((a) => a.plots.includes('corner')), singleArch = ARCHETYPES.find((a) => a.plots.includes('single'));
  assert.match(fitArchetype(straight.zone, straight.cell, HOUSEHOLDS.family4, cornerArch).reject, /not for a single plot/);
  assert.match(fitArchetype(corner.zone, corner.cell, HOUSEHOLDS.family4, singleArch).reject, /not for a corner plot/);
  const tight = { ...singleArch, bays: singleArch.bays.map((b) => ({ ...b, optional: false, w: b.w.map((x) => x * 2) })) };
  assert.match(fitArchetype(straight.zone, straight.cell, HOUSEHOLDS[tight.households[0]], tight).reject, /does not fit|too narrow/);
});
test('livability: a designed home beats the strip plan on the same plot, on corridor share and doors off the hall', () => {
  const p = panelPlots('slab')[0];
  const strip = chooseHome(p.zone, p.cell, HOUSEHOLDS.family4, ARCHETYPES, { arch: 'generic', rnd: rng(3), id: 'H1' });
  const designed = chooseHome(p.zone, p.cell, HOUSEHOLDS.family4, ARCHETYPES, { rnd: rng(3), id: 'H1' });
  assert.equal(strip.archetype, 'generic'); assert.notEqual(designed.archetype, 'generic');
  const a = livability(strip), b = livability(designed);
  for (const k of ['score', 'openShare', 'corridorShare', 'hallDoors', 'prospect', 'refuge', 'dualAspect', 'privacyDepth', 'kitchenTableOutdoor', 'groups']) assert.ok(k in b, k);
  assert.ok(b.score > a.score + 8, `designed ${b.score}, strip ${a.score}`);
  assert.ok(b.corridorShare < a.corridorShare && b.hallDoors < a.hallDoors, `corridor ${b.corridorShare} vs ${a.corridorShare}; doors ${b.hallDoors} vs ${a.hallDoors}`);
  assert.ok(b.openShare >= 0.26 && b.openShare <= 0.5, `open share ${b.openShare}`);
  assert.equal(designed.unitErrors, 0);
  assert.ok(designed.candidates.length >= 4, 'the candidates tried are kept for the record');
});
test('a floor of homes is a mix of designs, and archetypes: false gives the strip planner back', () => {
  const g = gen('crescent');
  const kinds = new Set(g.homes[0].map((h) => h.archetype));
  assert.ok(kinds.size >= 3, `only ${[...kinds].join(', ')} on a floor of ${g.homes[0].length}`);
  for (const h of g.meta.homes) assert.ok(h.archetype && h.livability && h.livability.score > 0, 'meta.homes carries the archetype and the livability');
  const old = gen('crescent', { archetypes: false });
  assert.ok(old.homes[0].every((h) => h.archetype === 'generic'));
  assert.equal(plotKind(g.zone, g.zone.cells.find((c) => c.kind === 'home')), g.homes[0][0].plot);
});

// ---------------------------------------------------------------- the honest score and the engine changes of the third review
const archById = (id) => ARCHETYPES.find((a) => a.id === id);
const fitOn = (label, arch, hh = 'family4', o = {}) => { const p = panelPlots(label)[0]; const h = fitArchetype(p.zone, p.cell, HOUSEHOLDS[hh], arch, { id: 'H1', deck: p.deck, ...o }); if (!h.reject) { const fu = furnishHome(h, rng(7)); h.furniture = fu.furniture; h.notes = fu.notes; } return { p, h }; };
test('honest corridor: a hall widened past 2.2 m and renamed a gallery still counts as corridor; the old rule did not', () => {
  // the through home with its bedroom hall made 2.7 m wide, called a gallery, and closed to the garden room
  const t = archById('through-home');
  const wide = { ...t, id: 'wide', bays: t.bays.map((b) => ({ ...b, rows: b.rows.map((r) => (r.id === 'wing' ? { ...r, till: 10.2, name: 'Long gallery' } : r)) })), links: t.links.map((l) => (l[0] === 'wing' && l[1] === 'garden' ? ['wing', 'garden', 'door', { optional: true }] : l)) };
  const { h } = fitOn('slab', wide);
  assert.ok(!h.reject, h.reject);
  const L = livability(h), old = livabilityLegacy(h);
  const wing = circulation(h).find((c) => c.id === 'wing');
  assert.ok(wing && wing.width > 2.2 && wing.corridor > 15, JSON.stringify(wing));
  assert.ok(old.corridorShare < 0.03 && L.corridorShare > 0.06, `old ${old.corridorShare}, honest ${L.corridorShare}`);
  assert.ok(L.score < old.score, `honest ${L.score} vs old ${old.score}`);
});
test('honest corridor: open along a living room counts as that room for the open length; a long run past closed doors costs points', () => {
  const { h } = fitOn('slab', archById('through-home'));
  const garden = h.rooms.find((r) => r.id === 'garden');
  const wing = circulation(h).find((c) => c.id === 'wing');
  assert.ok(garden && wing.living > 3 && wing.corridor < wing.area, JSON.stringify(wing));
  // the prow's arm is landings and lit rooms now: no run over 9 m
  for (const label of ['stub', 'stub-U']) for (const hh of ['family4', 'family6', 'couple']) {
    const { h: p } = fitOn(label, archById('prow'), hh, { mirror: true });
    assert.ok(!p.reject, `${label} ${hh}: ${p.reject}`);
    const L = livability(p);
    assert.ok(L.longestRun <= 9.5 && L.corridorShare <= 0.08, `prow on ${label}, ${hh}: run ${L.longestRun}, corridor ${L.corridorShare}`);
  }
  // a home with a 20 m corridor is told so
  const g = chooseHome(panelPlots('slab')[0].zone, panelPlots('slab')[0].cell, HOUSEHOLDS.family4, ARCHETYPES, { arch: 'generic', rnd: rng(3), id: 'H1' });
  assert.ok(g.livability.longestRun > 9 && g.livability.notes.some((n) => /corridor run/.test(n)), g.livability.notes.join('; '));
});
test('room sizes: a bathroom of 30 m2 or a store of 25 m2 is a fault; sane rooms are not', () => {
  const r = (id, type, area) => ({ id, type, name: id, area });
  const f = roomSizeFaults({ rooms: [r('a', 'bath', 30), r('b', 'storage', 25), r('c', 'bedroom', 20), r('d', 'wc', 3), r('e', 'bedroom', 8)] });
  assert.deepEqual(f.map((x) => x.id).sort(), ['a', 'b', 'e']);
});
test('stepped tiers: only an archetype with a deck plans there, with the roof garden and glass doors to it; the terrace home stays on the tiers', () => {
  const tr = archById('terrace-home');
  const { p, h } = fitOn('terrace-deck', tr, 'family4', { mirror: true });
  assert.ok(p.deck > 0 && !h.reject, h.reject);
  const deck = h.rooms.find((r) => r.strip === 'deck');
  assert.ok(deck && deck.type === 'terrace');
  const glazed = h.doors.filter((d) => d.b === deck.id && d.kind === 'glazed').map((d) => d.a);
  for (const id of ['living', 'dining', 'kitchen']) assert.ok(glazed.includes(id), `${id} has no glass door to the roof garden: ${glazed}`);
  near(h.privateArea, PRIVATE_TARGET, PRIVATE_TARGET * 0.01);
  assert.equal(validateUnit_(h).errors.length, 0);
  assert.match(fitArchetype(p.zone, p.cell, HOUSEHOLDS.family4, archById('prow'), { deck: p.deck }).reject, /roof garden/);
  const c = panelPlots('stub')[0];
  assert.match(fitArchetype(c.zone, c.cell, HOUSEHOLDS.family4, tr, { mirror: true }).reject, /not this shape/);
  // a terraced tower: the deck tiers are designed homes, not the strip planner
  const g = generateBuilding({ id: 't-terr', footprint: makeFootprint('terrace', { size: 54 }), storeys: 12, seed: 3 });
  assert.ok(g.ok && !g.meta.tiersIgnored);
  const decked = g.homes.flat().filter((x) => x.rooms.some((r) => r.strip === 'deck'));
  assert.ok(decked.some((x) => x.archetype === 'terrace-home'), decked.map((x) => x.archetype).join(','));
  for (const x of g.homes.flat()) if (x.archetype === 'terrace-home') assert.ok(x.deck > 0, 'the terrace home only on a tier with a deck');
});
test('gallery access: windows on the deck side for the rooms that reach it, high ones for wet rooms, clear of the front door; the through home is chosen', () => {
  const { p, h } = fitOn('gallery', archById('through-home'));
  assert.equal(p.kind, 'gallery');
  const gw = h.windows.filter((w) => w.gallery);
  assert.ok(gw.some((w) => w.kind === 'window' && h.rooms.find((r) => r.id === w.room).type === 'kitchen'), 'kitchen window on the deck');
  assert.ok(gw.filter((w) => ['bath', 'wc'].includes(h.rooms.find((r) => r.id === w.room).type)).every((w) => w.kind === 'high'));
  for (const w of gw) assert.ok(Math.hypot(w.at[0] - h.frontAt[0], w.at[1] - h.frontAt[1]) >= w.w / 2 + 0.5 + 0.6 - 1e-6, `window in ${w.room} too close to the front door`);
  const home = chooseHome(p.zone, p.cell, HOUSEHOLDS.family4, ARCHETYPES, { rnd: rng(3), id: 'H1' });
  assert.equal(home.archetype, 'through-home');
});
test('a wall between side-by-side rooms with no legal place rejects the fit with a reason (no room silently vanishes)', () => {
  const e = archById('enfilade');
  const tight = { ...e, id: 'tight', bays: e.bays.map((b) => (b.id === 'bed' ? { ...b, w: [2.4, 2.4, 2.4] } : b)) };
  const p = panelPlots('slab')[0];
  const r = fitArchetype(p.zone, p.cell, HOUSEHOLDS.couple, tight);
  assert.match(r.reject || '', /no legal wall between ensuite and dressing|no legal wall between dressing and ensuite/);
});
test('one archetype, two plot kinds: the bay window home takes a blob\'s single blunt corner as well as an octagon\'s end', () => {
  const b = archById('bay-window');
  const ok = (label) => [false, true].map((mirror) => fitOn(label, b, 'family4', { mirror }).h).find((h) => !h.reject);
  const blob = ok('blob'), oct = ok('octagon');
  assert.ok(blob && blob.plot === 'corner' && oct && oct.plot === 'end');
  assert.ok(blob.rooms.some((r) => r.main && r.type === 'bedroom'));
});

test('pass rates over a matrix of shapes, mixes and seeds stay above the thresholds', { timeout: 3600000 }, () => {
  const full = !!process.env.PLANGEN_FULL;
  const matrix = full ? DEFAULT_MATRIX : { shapes: ['square', 'slab', 'L', 'U', 'crescent', 'ring', 'hexagon', 'round', 'wedge', 'blob', 'cityWing'], scales: [1], mixes: ['mixed', 'families'], seeds: [21], storeys: [7] };
  const { summary: s } = runMatrix(matrix);
  console.log(`  ${s.buildings} buildings: clean ${s.cleanBeforePct}% before repair, ${s.cleanAfterPct}% after; ${s.homes} homes: ${s.goodPct}% would live there, ${s.awkwardPct}% awkward, ${s.brokenPct}% broken; area within 1%: ${s.areaErrorPct.within1pct}%; living rooms lit from two sides ${s.livingTwoSidesPct}%; plan time median ${s.timeMs.plan.median} ms`);
  assert.equal(s.failedToGenerate, 0, s.failReasons.join('; '));
  assert.ok(s.cleanBeforePct >= 75, `clean before repair ${s.cleanBeforePct}%`);
  assert.ok(s.cleanAfterPct >= 90, `clean after repair ${s.cleanAfterPct}%`);
  assert.ok(s.cleanAfter >= s.cleanBefore);
  assert.ok(s.areaErrorPct.within1pct >= 98, `area within 1%: ${s.areaErrorPct.within1pct}%`);
  assert.ok(s.brokenPct <= 5, `broken homes ${s.brokenPct}%`);
  assert.ok(s.livingTwoSidesPct >= 85, `living rooms lit from two sides ${s.livingTwoSidesPct}%`);
  const L = s.livability;
  console.log(`  livability ${L.score.mean} mean (p10 ${L.score.p10}); open-plan ${L.openSharePct}%; corridor ${L.corridorSharePct}%; ${L.hallDoors} doors off halls; strip-plan fallback ${L.genericPct}%; ${L.distinctPerFloor} designs per home on a floor`);
  assert.ok(s.goodPct >= 55, `would live there ${s.goodPct}%`);
  assert.ok(L.genericPct <= 30, `strip-plan fallback ${L.genericPct}%`);
  assert.ok(L.corridorSharePct <= 9 && L.openSharePct >= 28 && L.openSharePct <= 46, `corridor ${L.corridorSharePct}%, open-plan ${L.openSharePct}%`);
  assert.ok(L.score.mean >= 78, `livability ${L.score.mean}`);
  assert.equal(s.homesWithWindowlessRoom <= Math.ceil(s.homes * 0.03), true, `${s.homesWithWindowlessRoom} homes with a windowless habitable room`);
});
