// Reference Homes toolkit tests: node --test tests/homes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as G from '../src/homes/geom.js';
import {
  rect, room, unit, door, entry, open, win, f, against, kitchenRun, array, place, floor, building, space, core, mirrorX,
  resolveUnit, resolveBuilding, buildWalls, FURNITURE, TYPES, PRIVATE_TARGET, COMMONS_TARGET,
} from '../src/homes/schema.js';
import { validateBuilding, validateUnit, liftsRequired, RULES } from '../src/homes/validate.js';
import { renderUnit, renderFloor, renderSection, renderAxon, renderSchedule, THEME_CSS, PLAN_CSS } from '../src/homes/plan.js';
import { missingDrawings, drawFurniture } from '../src/homes/furniture.js';
import sample from '../src/homes/buildings/sample.js';
import { buildings } from '../src/homes/buildings/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const clone = (x) => structuredClone(x);
const rules = (list) => new Set(list.map((m) => m.rule));
const flat = (a) => a.flat(Infinity);

// ---------------------------------------------------------------- geometry
test('polygon area: rectangle, L shape, orientation', () => {
  near(G.polyArea(rect(1, 2, 4, 3)), 12);
  const L = [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]];
  near(G.polyArea(L), 6 * 2 + 2 * 3);
  near(G.polyArea(L.slice().reverse()), 18);
  assert.ok(G.signedArea(L) * G.signedArea(L.slice().reverse()) < 0);
  near(G.perimeter(rect(0, 0, 4, 3)), 14);
  assert.deepEqual(G.centroid(rect(0, 0, 4, 2)).map((v) => Math.round(v * 1e6) / 1e6), [2, 1]);
});

test('point in polygon: inside, outside, boundary, concave notch', () => {
  const L = [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]];
  assert.equal(G.pointInPoly([1, 1], L), true);
  assert.equal(G.pointInPoly([4, 4], L), false); // in the notch
  assert.equal(G.pointInPoly([1, 4], L), true);
  assert.equal(G.pointInPoly([6, 1], L), true); // on the edge counts
  assert.equal(G.pointInPoly([6, 1], L, { strict: true }), false);
  assert.equal(G.pointInPoly([7, 1], L), false);
});

test('overlap: area, touching is not overlapping, concave shapes, containment', () => {
  near(G.overlapArea(rect(0, 0, 4, 4), rect(2, 2, 4, 4)), 4);
  near(G.overlapArea(rect(0, 0, 4, 4), rect(4, 0, 4, 4)), 0);
  assert.equal(G.polysOverlap(rect(0, 0, 4, 4), rect(4, 0, 4, 4)), false);
  assert.equal(G.polysOverlap(rect(0, 0, 4, 4), rect(3.995, 0, 4, 4)), false, 'half a centimetre is inside the 1 cm tolerance');
  assert.equal(G.polysOverlap(rect(0, 0, 4, 4), rect(3.9, 0, 4, 4)), true);
  const L = [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]];
  near(G.overlapArea(L, rect(2, 2, 4, 3)), 0); // sits in the notch
  near(G.overlapArea(L, rect(1, 1, 3, 3)), 3 * 1 + 1 * 2);
  assert.equal(G.polyInside(rect(0.5, 0.5, 1, 1), L), true);
  assert.equal(G.polyInside(rect(1, 1, 3, 3), L), false);
  near(G.areaOutside(rect(1, 1, 3, 3), [L]), 4);
  near(G.triangulate(L).reduce((s, t) => s + G.polyArea(t), 0), 18);
});

test('shared edges and outward normals', () => {
  const s = G.sharedEdges(rect(0, 0, 4, 4), rect(4, 1, 3, 2));
  assert.equal(s.length, 1);
  near(s[0].len, 2);
  assert.equal(G.sharedEdges(rect(0, 0, 4, 4), rect(4.2, 1, 3, 2)).length, 0);
  assert.equal(G.sharedEdges(rect(0, 0, 4, 4), rect(4.2, 1, 3, 2), 0.35).length, 1, 'a wall thickness apart still counts with a gap');
  assert.deepEqual(G.outwardNormal(rect(0, 0, 4, 4), [0, 0], [4, 0]).map((v) => Math.round(v) + 0), [0, -1]);
});

test('placement transforms: translate, rotate, mirror keep area and land at `at`', () => {
  const L = [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]];
  for (const o of [{ at: [10, 20] }, { at: [10, 20], rot: 90 }, { at: [10, 20], rot: 180, mirror: 'x' }, { at: [10, 20], mirror: 'xy' }, { at: [10, 20], rot: 270, mirror: 'y' }]) {
    const p = G.polyT(G.placementT(L, o), L), b = G.bbox(p);
    near(G.polyArea(p), 18);
    near(b.x0, 10); near(b.y0, 20);
    if ((o.rot || 0) % 180) { near(b.w, 5); near(b.h, 6); } else { near(b.w, 6); near(b.h, 5); }
  }
  // rot 90 is clockwise on screen: the east end of the top edge goes to the bottom
  const p = G.applyT(G.rotateT(90), [1, 0]);
  near(p[0], 0); near(p[1], 1);
});

// ---------------------------------------------------------------- authoring helpers
test('against() puts furniture back-to-wall with the right footprint', () => {
  const r = rect(10, 20, 6, 4);
  const u = resolveUnit(unit({ id: 't', rooms: [room('a', 'living', r)], furniture: [against(r, 'N', 'sofa.3', 1), against(r, 'E', 'sofa.3', 0.5), against(r, 'S', 'bed.king', 'c'), against(r, 'W', 'wardrobe', -0.2, { w: 2 })] }));
  const bb = u.furniture.map((it) => G.bbox(it.poly));
  near(bb[0].x0, 11); near(bb[0].y0, 20); near(bb[0].w, 2.2);
  near(bb[1].x1, 16); near(bb[1].y0, 20.5); near(bb[1].h, 2.2); near(bb[1].w, 0.95);
  near(bb[2].y1, 24); near((bb[2].x0 + bb[2].x1) / 2, 13);
  near(bb[3].x0, 10); near(bb[3].y1, 23.8); near(bb[3].h, 2);
  // the back of the east-wall sofa (local y = 0) is on the wall
  near(G.applyT(u.furniture[1].m, [0, 0])[0], 16);
});

test('kitchenRun() tags sink, hob and fridge; array() repeats', () => {
  const run = flat(kitchenRun(rect(0, 0, 6, 4), 'S', 0.5, { w: 3.6 }));
  const u = resolveUnit(unit({ id: 't', rooms: [room('k', 'kitchen', rect(0, 0, 6, 4))], furniture: run }));
  assert.deepEqual(u.furniture.map((it) => it.tag).filter(Boolean).sort(), ['fridge', 'hob', 'sink']);
  const a = array(f('table.rest4', 1, 1), { nx: 3, ny: 2, dx: 2, dy: 3 });
  assert.equal(a.length, 6);
  assert.deepEqual([a[5].x, a[5].y], [5, 4]);
  assert.equal(array(space('s', 'cafe', rect(0, 0, 1, 1)), { nx: 2, dx: 5 })[1].parts[0][0][0], 5);
});

test('doors and windows resolve onto the right walls', () => {
  const u = resolveUnit(unit({
    id: 't', rooms: [room('a', 'entry', rect(0, 0, 2, 4)), room('b', 'living', rect(2, 0, 5, 4))],
    doors: [entry('a', { at: [0, 2] }), door('a', 'b', { w: 0.9, offset: 0.5 })], windows: [win('b', 'E', { w: 2 }), win('b', 'N', { count: 2, w: 1 })],
  }));
  assert.equal(u.issues.length, 0);
  near(u.doors[0].c[0], 0); near(u.doors[0].c[1], 2);
  near(u.doors[1].p1[0], 2); near(u.doors[1].p1[1], 0.5); near(u.doors[1].p2[1], 1.4);
  assert.deepEqual(u.doors[1].n.map((v) => Math.round(v) + 0), [1, 0], 'swings into b by default');
  assert.equal(u.windows.length, 3);
  assert.deepEqual(u.windows[0].n.map((v) => Math.round(v) + 0), [1, 0]);
  near(u.windows[0].c[1], 2);
  const bad = resolveUnit(unit({ id: 't2', rooms: [room('a', 'entry', rect(0, 0, 2, 4)), room('b', 'living', rect(5, 0, 5, 4))], doors: [door('a', 'b')] }));
  assert.match(bad.issues[0].msg, /share no wall/);
});

test('walls: one wall between two rooms, none where open, rails round a terrace', () => {
  const regs = [{ id: 'a', polys: [rect(0, 0, 4, 4)] }, { id: 'b', polys: [rect(4, 0, 4, 4)] }, { id: 't', polys: [rect(0, 4, 8, 2)], outdoor: true }];
  const w = buildWalls(regs);
  assert.equal(w.filter((x) => x.type === 'int').length, 1);
  assert.equal(w.filter((x) => x.type === 'rail').length, 3);
  assert.equal(buildWalls(regs, [['a', 'b']]).filter((x) => x.type === 'int').length, 0);
  // two parts of one space leave no seam
  const two = buildWalls([{ id: 'c', polys: [rect(0, 0, 4, 4), rect(4, 0, 4, 4)] }]);
  assert.ok(two.every((x) => !(Math.abs(x.a[0] - 4) < 1e-6 && Math.abs(x.b[0] - 4) < 1e-6)));
});

test('mirrorX() gives a true mirror image with the same areas', () => {
  const A = sample.units.A, M = resolveUnit(mirrorX(A, 'Am')), R = resolveUnit(A);
  near(M.privateArea, R.privateArea, 1e-6);
  const t0 = R.roomById.get('terrace').bbox, t1 = M.roomById.get('terrace').bbox;
  near(t1.x1, R.bbox.x1 - t0.x0);
  assert.equal(validateUnit(M).errors.length, 0);
  assert.equal(M.windows.length, R.windows.length);
});

test('every furniture kind has real dimensions and a drawing', () => {
  assert.deepEqual(missingDrawings(), []);
  for (const [kind, lib] of Object.entries(FURNITURE)) {
    assert.ok(lib.w >= 0.05 && lib.w < 40 && lib.d >= 0.05 && lib.d < 40, kind);
    const u = resolveUnit(unit({ id: 'f-' + kind, rooms: [room('a', 'living', rect(0, 0, 30, 30))], furniture: [f(kind, 2, 2, { rot: 90 })] }));
    const svg = drawFurniture(u.furniture[0]);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), `${kind} draws clean`);
  }
  near(FURNITURE['bed.king'].w, 1.8); near(FURNITURE['bed.king'].d, 2.0); near(FURNITURE.turn.w, 1.5);
});

// ---------------------------------------------------------------- the sample building
test('the sample building passes the validator', () => {
  const r = validateBuilding(sample);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
  near(r.metrics.privatePerHousehold, PRIVATE_TARGET, PRIVATE_TARGET * 0.01);
  near(r.metrics.commonsPerHousehold, COMMONS_TARGET, COMMONS_TARGET * 0.02);
  assert.equal(r.metrics.households, 16);
  assert.ok(r.metrics.netToGross > 0.5 && r.metrics.netToGross < 1);
  assert.ok(r.metrics.litShare > 0.5 && r.metrics.maxTravel > 0 && r.metrics.maxTravel <= 45);
  assert.ok(r.metrics.dualAspectRooms.A.includes('living'));
  for (const b of buildings) assert.ok(b.id && b.name, 'registered buildings have an id and a name');
});

test('the schedule is computed and adds up', () => {
  const m = resolveBuilding(sample), s = m.schedule, t = s.total;
  near(t.private, 8 * resolveUnit(sample.units.A).privateArea + 8 * resolveUnit(sample.units.D).privateArea, 1e-6);
  near(t.private + t.commons + t.circulation + t.overhead + t.unassigned, t.gia, 1e-6);
  for (const fl of s.floors) if (fl.id !== 'roof') near(fl.private + fl.commons + fl.circulation + fl.overhead + fl.unassigned + fl['private-outdoor'] + fl['shared-outdoor'] + fl.void, fl.plate, 1e-6);
  near(s.perHousehold.commons, t.commons / 16);
  // the H, plus the wedge of landing left where the south-east wing is turned 16 degrees about its corner (two triangles)
  const sin16 = Math.sin((16 * Math.PI) / 180), cos16 = Math.cos((16 * Math.PI) / 180);
  near(m.floors.find((x) => x.id === 'home').plateArea, 67.2 * 43.2 - 2 * 19.2 * 9.6 + 0.5 * 16.8 * 16.8 * sin16 + 0.5 * (16.8 * sin16) * (16.8 - 16.8 * cos16), 1e-6);
  assert.equal(m.levels.length, 6);
  near(m.levels[1].z, 4.8);
  const html = renderSchedule(sample);
  assert.match(html, /<table class="sched">/);
  assert.ok(!/NaN|undefined/.test(html));
  assert.match(html, /sq ft|sqft/);
});

// ---------------------------------------------------------------- validator rules: each has a failing fixture (the sample is the passing one)
const A = () => clone(sample.units.A), B = () => clone(sample.units.B);
const unitRules = (u) => { const r = validateUnit(u); return { e: rules(r.errors), w: rules(r.warnings), r }; };
const okA = unitRules(sample.units.A), okB = unitRules(sample.units.B);
const roomOf = (u, id) => u.rooms.find((r) => r.id === id);
const failsUnit = (name, rule, level, mutate, base = A, ok = okA) => test(`rule ${rule}: ${name}`, () => {
  assert.equal(ok[level].has(rule), false, 'the sample unit passes');
  const u = base();
  mutate(u);
  if (u.furniture) u.furniture = flat(u.furniture);
  assert.equal(unitRules(u)[level].has(rule), true, 'the broken fixture is caught');
});

failsUnit('a home 6% too big', 'private-area', 'e', (u) => { roomOf(u, 'terrace').type = 'storage'; });
failsUnit('a room poking out of the outline', 'room-outside', 'e', (u) => { roomOf(u, 'pantry').shape = rect(22.8, -1, 3.6, 4.6); });
failsUnit('two rooms on the same ground', 'room-overlap', 'e', (u) => { roomOf(u, 'study').shape = rect(0, 3.0, 7.2, 3.6); });
failsUnit('a bedroom with no window', 'no-window', 'e', (u) => { u.windows = flat(u.windows).filter((w) => w.room !== 'bed2'); });
failsUnit('a window onto the hall', 'window-interior', 'e', (u) => { u.windows.push(win('bath', 'N', { w: 1 })); });
failsUnit('a room with no door', 'unreachable', 'e', (u) => { u.doors = u.doors.filter((d) => !(d.a === 'gallery' && d.b === 'bath')); });
failsUnit('a front door 0.8 m wide', 'door-width', 'e', (u) => { u.doors[0].w = 0.8; });
failsUnit('an internal door 0.6 m wide', 'door-width', 'e', (u) => { u.doors.find((d) => d.b === 'bed1').w = 0.6; });
failsUnit('a balcony 1.8 m deep', 'outdoor-depth', 'e', (u) => { roomOf(u, 'terrace').shape = rect(0, 0, 7.2, 1.8); });
failsUnit('no outdoor room at all', 'no-outdoor', 'e', (u) => { roomOf(u, 'terrace').type = 'storage'; });
failsUnit('no front door', 'no-entry', 'e', (u) => { u.doors = u.doors.filter((d) => d.b !== 'out'); });
failsUnit('too little storage', 'storage', 'w', (u) => { roomOf(u, 'store').type = 'hall'; roomOf(u, 'pantry').type = 'hall'; });
failsUnit('fridge at the far end of the home', 'work-triangle', 'w', (u) => { const fr = flat(u.furniture).find((it) => it.kind === 'fridge'); fr.x = 1; fr.y = 8; u.furniture = flat(u.furniture); });
failsUnit('a sofa through a wall', 'furniture-outside', 'w', (u) => { u.furniture.push(f('sofa.3', 6.5, 4)); });
failsUnit('two beds in the same spot', 'furniture-overlap', 'w', (u) => { u.furniture.push(f('bed.single', 8, 12.6)); });
failsUnit('a wardrobe behind the door', 'door-swing', 'w', (u) => { u.furniture.push(f('cupboard', 7.6, 9.7, { w: 1.2 })); });
failsUnit('a bed pushed into the corner', 'bed-access', 'w', (u) => { u.furniture = flat(u.furniture).filter((it) => it.kind !== 'bed.king' && it.kind !== 'bedside'); u.furniture.push(f('bed.king', 7.3, 9.7)); });
failsUnit('front door straight into the living room', 'no-threshold', 'w', (u) => { roomOf(u, 'entry').type = 'living'; });
failsUnit('unknown room type', 'schema', 'e', (u) => { roomOf(u, 'study').type = 'ballroom'; });
failsUnit('unknown furniture', 'schema', 'e', (u) => { u.furniture.push(f('jacuzzi.gold', 1, 1)); });

failsUnit('accessible: no turning circles', 'turning-circle', 'e', (u) => { u.furniture = flat(u.furniture).filter((it) => it.kind !== 'turn'); }, B, okB);
failsUnit('accessible: turning circle blocked by a table', 'turning-circle', 'e', (u) => { u.furniture.push(f('table.side', 5.2, 10.2)); }, B, okB);
failsUnit('accessible: a 0.8 m door', 'door-width', 'e', (u) => { u.doors.find((d) => d.b === 'bath1').w = 0.8; }, B, okB);
failsUnit('accessible: a step', 'step-free', 'e', (u) => { roomOf(u, 'living').level = 0.45; }, B, okB);
failsUnit('accessible: not step-free', 'step-free', 'e', (u) => { u.stepFree = false; }, B, okB);
failsUnit('accessible: a tray shower', 'level-shower', 'w', (u) => { u.furniture.push(f('shower', 2.6, 12.7)); }, B, okB);
failsUnit('accessible: bathroom only across the living room', 'bath-from-bed', 'w', (u) => {
  u.doors = u.doors.filter((d) => !(d.a === 'bed1' && d.b === 'bath1') && !(d.a === 'gallery' && d.b === 'bed1') && !(d.a === 'gallery' && d.b === 'bath2') && !(d.a === 'lobby' && d.b === 'wc'));
  u.doors.push(door('wg', 'bed1', { w: 0.9 }), door('gallery', 'bath2', { w: 0.9, into: 'bath2', offset: 0.3 }));
  roomOf(u, 'bath1').type = 'storage'; roomOf(u, 'wg').type = 'living';
}, B, okB);

// small purpose-made fixtures for the plan-logic rules
const mini = (over = {}) => unit({
  id: 'mini', outline: rect(0, 0, 12, 8),
  rooms: [room('entry', 'entry', rect(0, 0, 2, 4)), room('living', 'living', rect(2, 0, 6, 4)), room('kitchen', 'kitchen', rect(8, 0, 4, 4)), room('hall', 'hall', rect(0, 4, 2, 4)),
    room('bed', 'bedroom', rect(2, 4, 6, 4)), room('terrace', 'terrace', rect(8, 4, 4, 4))],
  doors: [entry('entry', { at: [0, 2] }), door('entry', 'living'), open('living', 'kitchen'), door('entry', 'hall'), door('hall', 'bed'), door('kitchen', 'terrace', { kind: 'glazed' })],
  windows: [win('living', 'N'), win('kitchen', 'E'), win('bed', 'S')],
  ...over,
});
const miniRules = (u) => unitRules(u);
test('rule bedroom-off-entry: a bedroom opening off the entry is caught', () => {
  assert.equal(miniRules(mini()).e.has('bedroom-off-entry'), false);
  const bad = mini();
  bad.rooms[3] = room('hall', 'storage', rect(0, 4, 2, 4));
  bad.rooms[4] = room('bed', 'bedroom', rect(2, 4, 6, 4));
  bad.rooms[0] = room('entry', 'entry', rect(0, 0, 2, 8)); bad.rooms.splice(3, 1);
  bad.doors = [entry('entry', { at: [0, 2] }), door('entry', 'living'), open('living', 'kitchen'), door('entry', 'bed', { at: [2, 6] }), door('kitchen', 'terrace', { kind: 'glazed' })];
  assert.equal(miniRules(bad).e.has('bedroom-off-entry'), true);
});
test('rule bedroom-through-kitchen: a bedroom reached only through the kitchen is caught', () => {
  assert.equal(miniRules(mini()).e.has('bedroom-through-kitchen'), false);
  const bad = unit({
    id: 'mini2', outline: rect(0, 0, 12, 8),
    rooms: [room('entry', 'entry', rect(0, 0, 2, 8)), room('living', 'living', rect(2, 0, 6, 4)), room('kitchen', 'kitchen', rect(8, 0, 4, 4)), room('bed', 'bedroom', rect(8, 4, 4, 4)), room('terrace', 'terrace', rect(2, 4, 6, 4))],
    doors: [entry('entry', { at: [0, 2] }), door('entry', 'living'), door('living', 'kitchen'), door('kitchen', 'bed'), door('living', 'terrace', { kind: 'glazed' })],
    windows: [win('living', 'N'), win('kitchen', 'E'), win('bed', 'S')],
  });
  assert.equal(miniRules(bad).e.has('bedroom-through-kitchen'), true);
});
test('rules living-one-side and cross-ventilation', () => {
  const ok = miniRules(mini());
  assert.equal(ok.w.has('living-one-side'), false, 'living and kitchen are open to each other: light from north and east');
  assert.equal(ok.w.has('cross-ventilation'), false);
  const one = mini({ windows: [win('living', 'N'), win('kitchen', 'N')] });
  one.doors = one.doors.filter((d) => d.kind !== 'glazed').concat([door('kitchen', 'terrace', { w: 0.9 })]);
  const bad = miniRules(one);
  assert.equal(bad.w.has('living-one-side'), true);
  assert.equal(bad.w.has('cross-ventilation'), true);
  assert.equal(bad.e.has('no-window'), true, 'and the bedroom has lost its window');
});
test('rule daylight-depth: a 10 m deep room lit from one end is flagged, a room lit from both ends is not', () => {
  const deep = (wins) => unit({
    id: 'deep' + wins.length, outline: rect(0, 0, 6, 15),
    rooms: [room('entry', 'entry', rect(0, 0, 2, 3)), room('terrace', 'terrace', rect(2, 0, 4, 3)), room('living', 'living', rect(0, 3, 6, 12))],
    doors: [entry('entry', { at: [0, 1.5] }), door('entry', 'living'), door('living', 'terrace', { w: 0.9 })], windows: wins,
  });
  const one = validateUnit(deep([win('living', 'S')]));
  assert.equal(rules(one.warnings).has('daylight-depth'), true);
  assert.ok(one.metrics.depth.living > 11);
  assert.ok(one.metrics.litShare < 0.6);
  assert.equal(rules(validateUnit(deep([win('living', 'S'), win('living', 'W', { w: 8 })])).warnings).has('daylight-depth'), false);
});

// building-level rules
const okB0 = validateBuilding(sample);
const failsBuilding = (name, rule, level, mutate, restore) => test(`rule ${rule}: ${name}`, () => {
  assert.equal(rules(okB0[level]).has(rule), false, 'the sample passes');
  const b = clone(sample);
  mutate(b);
  try { assert.equal(rules(validateBuilding(b)[level]).has(rule), true, 'the broken fixture is caught'); } finally { if (restore) restore(); }
});
const flr = (b, id) => b.floors.find((x) => x.id === id);
failsBuilding('too little shared space', 'commons-area', 'errors', (b) => { flr(b, 'ground').spaces.find((s) => s.id === 'restaurant').type = 'store'; });
failsBuilding('too much shared space', 'commons-area', 'errors', (b) => { flr(b, 'ground').spaces.find((s) => s.id === 'lobby').cat = 'commons'; });
failsBuilding('one stair', 'two-stairs', 'errors', (b) => { b.cores = b.cores.filter((c) => c.id !== 's2'); });
failsBuilding('stairs too far away', 'travel-distance', 'errors', () => { RULES.maxTravel = 5; }, () => { RULES.maxTravel = 45; });
failsBuilding('stairs cut off from the landing', 'travel-distance', 'errors', (b) => { b.cores.find((c) => c.id === 's1').shape = rect(32.4, 3.6, 2.4, 4.8); b.cores.find((c) => c.id === 's2').shape = rect(31.2, 35.0, 2.4, 4.8); });
failsBuilding('too many doors on a landing', 'landing-doors', 'errors', () => { RULES.maxDoorsPerLanding = 3; }, () => { RULES.maxDoorsPerLanding = 8; });
failsBuilding('front doors that open onto a room nobody may walk through', 'entry-not-on-circulation', 'errors', (b) => { flr(b, 'home').spaces.find((s) => s.id === 'street').walk = false; });
failsBuilding('no lifts', 'lift-count', 'errors', (b) => { b.cores = b.cores.filter((c) => c.kind !== 'lift'); });
failsBuilding('a lift against a bedroom wall', 'bedroom-lift', 'errors', (b) => { b.cores.push(core('lx', 'lift', rect(8, 17.0, 3, 2.4))); });
failsBuilding('a music room against a bedroom wall', 'bedroom-venue', 'errors', (b) => { flr(b, 'home').spaces.push(space('band', 'music', rect(8, 17.0, 4, 3))); });
failsBuilding('a home hanging off the plate', 'unit-outside-plate', 'errors', (b) => { flr(b, 'home').units[0].at = [-3, 0]; });
failsBuilding('two homes on the same spot', 'unit-overlap', 'errors', (b) => { flr(b, 'home').units[1].at = [2, 0]; });
failsBuilding('a home on top of the stair', 'unit-overlap-core', 'errors', (b) => { flr(b, 'home').units[0].at = [0, 2]; });
failsBuilding('two shared rooms on the same spot', 'space-overlap', 'errors', (b) => { flr(b, 'ground').spaces.push(space('extra', 'cafe', rect(2, 2, 5, 5))); });
failsBuilding('a room outside the plate', 'space-outside-plate', 'errors', (b) => { flr(b, 'ground').spaces.push(space('extra', 'cafe', rect(-6, 2, 5, 5))); });
failsBuilding('court windows walled in by a bigger plate', 'window-not-exterior', 'errors', (b) => { flr(b, 'home').plate = rect(0, 0, 67.2, 43.2); });
failsBuilding('two floor types on one level', 'levels', 'errors', (b) => { flr(b, 'roof').levels = 4; });
failsBuilding('a missing level', 'levels', 'errors', (b) => { flr(b, 'roof').levels = 7; });
failsBuilding('a floor with a hole nobody drew', 'floor-unassigned', 'warnings', (b) => { const g = flr(b, 'ground'); g.spaces = g.spaces.filter((s) => s.id !== 'baths'); });
failsBuilding('residents typed wrong', 'residents', 'warnings', (b) => { b.residents = 99; });
failsBuilding('a unit type nobody placed', 'unit-unused', 'warnings', (b) => { b.units.C = { ...clone(sample.units.A), id: 'C' }; });
test('lift rule of thumb', () => {
  assert.equal(liftsRequired({ householdsAbove: 0, topHeight: 0, storeys: 1 }), 0);
  assert.equal(liftsRequired({ householdsAbove: 16, topHeight: 15.6, storeys: 6 }), 1);
  assert.equal(liftsRequired({ householdsAbove: 16, topHeight: 19.2, storeys: 7 }), 2, 'above 18 m: two');
  assert.equal(liftsRequired({ householdsAbove: 30, topHeight: 12, storeys: 4 }), 2, '30 homes above ground: two');
  assert.equal(liftsRequired({ householdsAbove: 200, topHeight: 150, storeys: 45 }), 4 + 2, 'one per 60 homes, plus one per 20 storeys above 20');
});

// ---------------------------------------------------------------- renderer smoke
const parseVb = (svg) => svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
function checkSvg(svg, what) {
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${what}: is an svg`);
  assert.ok(!/NaN|undefined|Infinity/.test(svg), `${what}: no NaN, undefined or Infinity`);
  for (const tag of ['g', 'svg', 'text', 'defs', 'pattern']) {
    const o = (svg.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length, c = (svg.match(new RegExp(`</${tag}>`, 'g')) || []).length;
    assert.equal(o, c, `${what}: <${tag}> tags balance`);
  }
  assert.ok(!/<(script|foreignObject)/i.test(svg), `${what}: no script`);
  const vb = parseVb(svg);
  assert.ok(vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0, `${what}: finite viewBox`);
  // every piece of text sits inside the sheet
  // (a label set along a room that stands at an angle carries transform="rotate(a)": its x and y are turned about the origin)
  for (const m of svg.matchAll(/<text[^>]* x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>/g)) {
    let x = Number(m[1]), y = Number(m[2]);
    const tr = /transform="rotate\((-?[\d.]+)\)"/.exec(m[3]);
    if (tr) { const a = (Number(tr[1]) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a); [x, y] = [x * c - y * sn, x * sn + y * c]; }
    assert.ok(x >= vb[0] && x <= vb[0] + vb[2] && y >= vb[1] && y <= vb[1] + vb[3], `${what}: text at ${x},${y} is inside the viewBox ${vb}`);
  }
  return vb;
}
function checkLabels(dbg, vb, what) {
  const b = dbg.boxes;
  assert.ok(b.length > 0, `${what}: has labels`);
  for (let i = 0; i < b.length; i++) {
    assert.ok(b[i].x0 * 100 >= vb[0] - 1 && b[i].x1 * 100 <= vb[0] + vb[2] + 1 && b[i].y0 * 100 >= vb[1] - 1 && b[i].y1 * 100 <= vb[1] + vb[3] + 1, `${what}: label box ${i} inside the viewBox`);
    for (let j = i + 1; j < b.length; j++) {
      const hit = b[i].x0 < b[j].x1 - 1e-6 && b[j].x0 < b[i].x1 - 1e-6 && b[i].y0 < b[j].y1 - 1e-6 && b[j].y0 < b[i].y1 - 1e-6;
      assert.ok(!hit, `${what}: labels ${i} and ${j} collide`);
    }
  }
}
for (const width of [360, 720, 1400, 3200]) {
  test(`renderer: unit plans at ${width}px`, () => {
    for (const id of Object.keys(sample.units)) for (const o of [{}, { dims: true, daylight: true, route: true }, { furniture: false, notes: false }]) {
      const debug = {};
      const svg = renderUnit(sample, id, { width, debug, ...o });
      const vb = checkSvg(svg, `unit ${id} at ${width}`);
      checkLabels(debug, vb, `unit ${id} at ${width}`);
      assert.ok(svg.includes('class="poche"') && svg.includes('door-arc') && svg.includes('win-glass'), 'walls, door swings and windows are drawn');
      const rooms = resolveUnit(sample.units[id]).rooms.length;
      assert.ok((svg.match(/class="hit"/g) || []).length === rooms, 'one hover target per room');
      // every room is named: by a label in the room, a leader, or a numbered key
      const named = (svg.match(/class="lb lb-name"/g) || []).length;
      assert.ok(debug.keys.length + named >= rooms, `all ${rooms} rooms are labelled or keyed at ${width}px (${named} + ${debug.keys.length})`);
    }
  });
  test(`renderer: floor plans at ${width}px`, () => {
    for (const fl of sample.floors) for (const o of [{}, { daylight: true, route: 'saturday', grid: false }]) {
      const debug = {};
      const vb = checkSvg(renderFloor(sample, fl.id, { width, debug, ...o }), `floor ${fl.id} at ${width}`);
      checkLabels(debug, vb, `floor ${fl.id} at ${width}`);
    }
  });
}
test('renderer: labels shrink to keys on a small screen and open out on a big one', () => {
  const small = {}, big = {};
  renderUnit(sample, 'A', { width: 300, debug: small });
  renderUnit(sample, 'A', { width: 1600, debug: big });
  assert.ok(small.keys.length > big.keys.length);
  assert.equal(big.keys.length, 0);
});
test('renderer: section, axonometric, standalone output', () => {
  for (const width of [340, 1200]) {
    const sec = renderSection(sample, { width });
    checkSvg(sec, 'section');
    assert.equal((sec.match(/class="sec-lv/g) || []).length, 6, 'one button per level');
    const ax = renderAxon(sample, { width });
    checkSvg(ax, 'axon');
    assert.equal((ax.match(/class="sec-lv/g) || []).length, 5, 'one tray per floor type');
  }
  const alone = renderUnit(sample, 'A', { standalone: true, pxPerM: 30 });
  assert.ok(alone.includes('<style>') && alone.includes('--paper'));
  assert.ok(!renderUnit(sample, 'A', { pxPerM: 30 }).includes('<style>'));
  assert.throws(() => renderUnit(sample, 'nope'));
  assert.throws(() => renderFloor(sample, 'nope'));
});
test('theme: homes.css and plan.js carry the same palette, light and dark', () => {
  const css = readFileSync(join(here, '..', 'src', 'homes', 'homes.css'), 'utf8');
  const norm = (s) => s.replace(/\s+/g, '');
  for (const block of THEME_CSS.trim().split('\n').map(norm)) assert.ok(norm(css).includes(block), `homes.css is missing or differs on: ${block.slice(0, 60)}`);
  assert.match(PLAN_CSS, /prefers|var\(--paper\)/);
  assert.match(css, /prefers-color-scheme:dark/);
  const html = readFileSync(join(here, '..', 'homes.html'), 'utf8');
  assert.ok(!/(href|src)="\//.test(html), 'homes.html uses relative paths only');
  assert.match(html, /href="index\.html"/);
});

// ================================================================ phase H4a: the upgraded toolkit
// Every new rule has a failing fixture here; the sample building (and its units) is the passing one.
import {
  level, frame, put, gridFill, windowRhythm, suite, sightline, floorView, unitPart, LIFT_CARS, route, stop, note,
} from '../src/homes/schema.js';
import { renderSun } from '../src/homes/plan.js';
import { unitTravel, walkLevel, sunAt, sunStudy, occupancyOf, castSight, sightContext, stairLength } from '../src/homes/analysis.js';
import { compassOf, unitSightline } from '../src/homes/validate.js';

const D = () => clone(sample.units.D);
const okD = unitRules(sample.units.D);
const dRooms = (u, lv) => flat(u.levels[lv].rooms);
const fItems = (u) => (u.levels ? flat(u.levels.map((l) => flat(l.furniture))) : flat(u.furniture));
const flatFurn = (x) => { x.furniture = flat(x.furniture); return x.furniture; };

test('the sample units pass every new rule with no warnings', () => {
  for (const [id, ok] of [['A', okA], ['B', okB], ['D', okD]]) { assert.deepEqual(ok.r.errors, [], id); assert.deepEqual(ok.r.warnings, [], id); }
});

// ---- accounting (lead's rulings 1 to 4 and 6)
test('accounting: a landing, lobby, vestibule, gallery and cloister are circulation', () => {
  for (const t of ['landing', 'lobby', 'vestibule', 'gallery', 'cloister', 'coveredwalk', 'link', 'corridor']) { assert.equal(TYPES[t].cat, 'circulation', t); assert.ok(TYPES[t].walk, t); }
  const m = resolveBuilding(sample);
  assert.equal(m.floors.find((x) => x.id === 'home').spaces.find((x) => x.id === 'street').cat, 'circulation');
});
failsBuilding('a front door that opens into a commons room', 'commons-is-route', 'errors', (b) => { const s = flr(b, 'home').spaces.find((x) => x.id === 'street'); s.type = 'lounge'; s.walk = true; });
failsBuilding('a walk-through commons room that is the only way to the rooms behind it', 'commons-is-route', 'errors', (b) => { flr(b, 'ground').spaces.find((x) => x.id === 'gardenroom').walk = true; });
failsBuilding('a category override with no reason', 'override-needs-why', 'errors', (b) => { flr(b, 'ground').spaces.find((s) => s.id === 'plant').cat = 'commons'; });
test('accounting: an override with a reason is listed, not refused; outdoor: true cannot take circulation out of the count', () => {
  const b = clone(sample);
  Object.assign(flr(b, 'ground').spaces.find((s) => s.id === 'plant'), { cat: 'commons', why: 'The boiler house is also the brewing club' });
  const r = validateBuilding(b);
  assert.equal(rules(r.errors).has('override-needs-why'), false);
  assert.equal(rules(r.warnings).has('override'), true);
  assert.equal(r.metrics.overrides.length, 1);
  assert.match(renderSchedule(b), /Category overrides/);
  const b2 = clone(sample);
  flr(b2, 'home').spaces.find((s) => s.id === 'street').outdoor = true;
  const m0 = resolveBuilding(sample).schedule, r2 = validateBuilding(b2), m2 = resolveBuilding(b2).schedule;
  assert.equal(rules(r2.errors).has('override-needs-why'), true, 'it still needs saying');
  near(m2.total.circulation, m0.total.circulation, 1e-6);
  near(m2.total['shared-outdoor'], m0.total['shared-outdoor'], 1e-6);
  assert.ok(m2.total.openCirculation > 500 && m0.total.openCirculation === 0);
  near(m2.total.gia, m0.total.gia, 1e-6);
});
test('accounting: open: true is open circulation, and a window onto it is a second window, never the only one', () => {
  const mk = (open, alsoTrue) => {
    const b = clone(sample);
    if (open) flr(b, 'home').spaces.find((s) => s.id === 'street').open = true;
    const u = b.units.A;
    roomOf(u, 'laundry').type = 'study';
    u.windows.push(win('laundry', 'E', { w: 1.0, at: [26.4, 5.8] }));
    if (alsoTrue) { roomOf(u, 'pantry').type = 'study'; u.windows.push(win('pantry', 'E', { w: 1.0, at: [26.4, 1.8] })); }
    return rules(validateBuilding(b).errors);
  };
  assert.equal(mk(false).has('window-not-exterior'), true, 'onto an enclosed landing it is not a window');
  const open = mk(true);
  assert.equal(open.has('window-not-exterior'), false, 'onto an open gallery it is accepted');
  assert.equal(open.has('no-true-window'), true, 'but the room still needs a real one');
  const b = clone(sample);
  flr(b, 'home').spaces.find((s) => s.id === 'street').open = true;
  const sch = resolveBuilding(b).schedule;
  assert.ok(sch.perHousehold.openCirculation > 0);
  assert.match(renderSchedule(b), /open circulation/);
});
test('accounting: enclosed gross per household and per person, plate and net to gross are computed and shown', () => {
  const s = resolveBuilding(sample).schedule;
  near(s.perHousehold.gia, s.total.gia / 16);
  near(s.perPerson.gia, s.total.gia / 40);
  near(s.perHousehold.gia, s.perHousehold.private + s.perHousehold.commons + s.perHousehold.circulation + s.perHousehold.overhead, 1e-6);
  { const sn = Math.sin((16 * Math.PI) / 180), cs = Math.cos((16 * Math.PI) / 180); near(s.plateMax, 67.2 * 43.2 - 2 * 19.2 * 9.6 + 0.5 * 16.8 * 16.8 * sn + 0.5 * (16.8 * sn) * (16.8 - 16.8 * cs), 1e-6); }
  assert.ok(s.total.pv > 800 && s.perHousehold.outdoor < s.perHousehold.privateOutdoor + s.perHousehold.sharedOutdoor, 'solar roofs are not gardens');
  const html = renderSchedule(sample);
  assert.match(html, /Enclosed gross/); assert.match(html, /Per person/); assert.match(html, /Net to gross/); assert.match(html, /Largest floor plate/);
  assert.match(html, /<details class="sched-floor">/);
  const m = okB0.metrics;
  assert.ok(m.grossPerHousehold > 600 && m.grossPerPerson > 0 && m.plateArea > 2000);
});
failsBuilding('goods lifts do not count as passenger lifts', 'lift-count', 'errors', (b) => { b.cores.find((c) => c.id === 'lifts').use = 'goods'; });
test('lifts: kinds are listed apart, cars have sizes, shafts must fit them', () => {
  assert.deepEqual([okB0.metrics.lifts.cars, okB0.metrics.lifts.goods, okB0.metrics.lifts.robot], [2, 1, 0]);
  assert.deepEqual(LIFT_CARS.stretcher, [1.4, 2.4]); assert.deepEqual(LIFT_CARS.bed, [1.8, 2.7]); assert.deepEqual(LIFT_CARS.standard, [1.1, 1.4]);
  const m = resolveBuilding(sample);
  assert.deepEqual(m.floors[0].cores.find((c) => c.id === 'goods').car, LIFT_CARS.goods);
  assert.equal(rules(okB0.warnings).has('lift-shaft'), false);
  const b = clone(sample); b.cores.find((c) => c.id === 'lifts').car = 'bed';
  assert.equal(rules(validateBuilding(b).warnings).has('lift-shaft'), true, 'two bed lifts do not fit a 4.8 x 2.4 m shaft');
  const b2 = clone(sample); b2.cores.find((c) => c.id === 'lifts').car = [0.9, 1.2];
  assert.equal(rules(validateBuilding(b2).errors).has('lift-car'), true);
  const b3 = clone(sample); b3.care = true;
  assert.equal(rules(validateBuilding(b3).warnings).has('lift-car'), true, 'a care building wants a stretcher lift');
});
failsBuilding('no lift marked for evacuation four storeys up', 'evacuation-lift', 'warnings', (b) => { b.cores.find((c) => c.id === 'lifts').evac = false; });
failsBuilding('no refuge at the stairs of an unsprinklered building', 'refuge', 'warnings', (b) => { b.sprinklered = false; for (const c of b.cores) c.refuge = false; });
failsBuilding('an id used by a core and a space', 'id-collision', 'errors', (b) => { flr(b, 'home').spaces.push(space('s1', 'store', rect(2, 18, 2, 2))); });
failsBuilding('a space drawn in parts that only touch at a corner', 'space-disconnected', 'errors', (b) => { flr(b, 'roof').spaces.find((s) => s.id === 'pvs').parts = [rect(40.8, 26.4, 10, 10), rect(50.8, 36.4, 5, 5)]; });
failsBuilding('a window between two outdoor spaces', 'window-between-outdoor', 'errors', (b) => { flr(b, 'roof').windows.push(win('roofgarden', 'E', { w: 1.5, at: [26.4, 6] })); });

// ---- homes on several levels
test('multi-level unit: levels, areas, the stair link, the part placed on each floor', () => {
  const u = resolveUnit(sample.units.D);
  assert.equal(u.nLevels, 2);
  near(u.privateArea, 2 * 26.4 * 8.4 - 3.0 * 8.4);
  near(u.partPrivate[0] + u.partPrivate[1], u.privateArea);
  assert.equal(u.stairLinks.length, 1); assert.equal(u.stairLinks[0].aligned, true);
  assert.equal(unitPart(u, 1).rooms.every((r) => r.lv === 1), true);
  const m = resolveBuilding(sample), s = m.schedule;
  assert.equal(s.households, 16); assert.equal(s.residents, 40);
  assert.equal(s.units.find((r) => r.id === 'D').count, 8, 'a home on two levels is one home');
  const fe = s.floors.find((f) => f.id === 'duplex-entry'), fu = s.floors.find((f) => f.id === 'duplex-upper');
  near(fe.private, 8 * u.partPrivate[0]); near(fu.private, 8 * u.partPrivate[1]);
  assert.equal(fe.units, 8); assert.equal(fu.units, 0);
  const svg = renderUnit(sample, 'D', { width: 1200 });
  assert.equal((svg.match(/class="g-plan"/g) || []).length, 2, 'drawn as two plans side by side');
  assert.match(svg, /Entry level/); assert.match(svg, /Upper level/);
  const t = unitTravel(u);
  assert.ok(t.exits === 2 && t.upper[0].ok && t.max > 15 && t.max < 38);
  assert.ok(t.perRoom.get('bed1') > t.perRoom.get('study'), 'travel grows with distance from the exit');
  near(stairLength(3.6), Math.hypot(18 * 0.25, 3.6));
});
failsUnit('two levels with no stair between them', 'no-internal-stair', 'e', (u) => { dRooms(u, 1).find((r) => r.id === 'stair1').type = 'storage'; }, D, okD);
failsUnit('a stair that moves between levels', 'stair-aligned', 'e', (u) => { dRooms(u, 1).find((r) => r.id === 'stair1').shape = rect(20.4, 2.6, 2.4, 4.3); }, D, okD);
failsUnit('a stair too short for the storey height', 'stair-size', 'e', (u) => { u.floorToFloor = 12; }, D, okD);
failsUnit('an upper level with no protected stair and no exit of its own', 'duplex-escape', 'e', (u) => { u.levels[1].doors = flat(u.levels[1].doors).filter((d) => !d.escape); for (const l of u.levels) for (const r of flat(l.rooms)) if (r.type === 'stair') r.protected = false; }, D, okD);
failsUnit('a room upstairs with no way to it', 'unreachable', 'e', (u) => { u.levels[1].doors = flat(u.levels[1].doors).filter((d) => !(d.a === 'hall2' && d.b === 'stair1')); }, D, okD);
failsBuilding('the upper level of a maisonette missing from the floor above', 'duplex-stack', 'errors', (b) => { const f2 = flr(b, 'duplex-upper'); f2.units = flat(f2.units).slice(1); });
failsBuilding('a second exit that opens onto a room, not a landing', 'escape-door', 'errors', (b) => { flr(b, 'duplex-upper').spaces.find((s) => s.id === 'street').walk = false; });
test('floor types can alternate (every: 2) and levels stay contiguous', () => {
  const b = clone(sample);
  flr(b, 'duplex-entry').levels = [3, 5]; flr(b, 'duplex-entry').every = 2;
  flr(b, 'duplex-upper').levels = [4, 6]; flr(b, 'duplex-upper').every = 2;
  flr(b, 'roof').levels = 7; b.storeys = 8; b.residents = 64;
  const r = validateBuilding(b);
  assert.equal(rules(r.errors).has('levels'), false); assert.equal(rules(r.errors).has('duplex-stack'), false);
  assert.equal(r.metrics.households, 24);
  assert.deepEqual(resolveBuilding(b).floors.find((f) => f.id === 'duplex-entry').levelList, [3, 5]);
  checkSvg(renderSection(b, { width: 900 }), 'section with alternating floors');
});

// ---- escape and safety
failsUnit('an open-plan home with one way out', 'home-escape', 'e', (u) => { u.doors = flat(u.doors).filter((d) => !d.escape); });
failsUnit('a protected hall left open to the living room', 'home-escape', 'e', (u) => { flat(u.doors).find((d) => d.a === 'gallery' && d.b === 'living').kind = 'opening'; }, B, okB);
failsUnit('a habitable room that does not open onto the protected hall', 'home-escape', 'e', (u) => { roomOf(u, 'lobby').protected = false; }, B, okB);
failsUnit('a second exit beside the first', 'exits-close', 'w', (u) => { const d = flat(u.doors).find((q) => q.escape); d.a = 'entry'; d.at = [26.4, 12.2]; });
test('rule home-travel: one exit has a limit however the hall is protected', () => {
  RULES.homeTravelCap = 20;
  try { assert.equal(unitRules(B()).e.has('home-travel'), true); } finally { RULES.homeTravelCap = 38; }
  assert.equal(okB.e.has('home-travel'), false);
  assert.ok(okA.r.metrics.homeTravel > 9 && okA.r.metrics.homeExits === 2 && okB.r.metrics.protectedHall === true);
});
failsBuilding('far corner of a home to a stair', 'escape-travel', 'errors', () => { RULES.totalTravel = 20; }, () => { RULES.totalTravel = 76; });
failsBuilding('routes to the two stairs that run together too long', 'dead-end', 'errors', () => { RULES.deadEnd = 2; }, () => { RULES.deadEnd = 15; });
failsBuilding('stairs too close together', 'stair-separation', 'errors', () => { RULES.stairSeparation = 0.6; }, () => { RULES.stairSeparation = 1 / 3; });
failsBuilding('every stair off one landing a short walk apart', 'stairs-one-lobby', 'errors', () => { RULES.stairSeparation = 0.6; }, () => { RULES.stairSeparation = 1 / 3; });
failsBuilding('a stair that opens straight onto the landing the front doors are on', 'stair-lobby', 'warnings', (b) => { for (const c of b.cores) c.lobby = false; });
failsBuilding('a stair with no way out at ground level', 'stair-final-exit', 'warnings', (b) => { const g = flr(b, 'ground'); g.doors = flat(g.doors).filter((d) => !(d.a === 'lobby' && d.b === 'out')); });
failsBuilding('only one stair can be reached', 'one-escape', 'errors', (b) => { for (const id of ['home', 'duplex-entry', 'duplex-upper']) { const f1 = flr(b, id); f1.doors = flat(f1.doors).filter((d) => d.b !== 's2'); } b.cores.find((c) => c.id === 's2').shape = rect(32.4, 35.0, 2.4, 4.8); });
failsBuilding('a corridor too narrow to pass in', 'corridor-width', 'errors', (b) => { flr(b, 'home').spaces.push(space('thin', 'corridor', rect(2, 18, 8, 0.9))); });
failsBuilding('a busy room with one exit', 'assembly-exits', 'errors', (b) => { flr(b, 'ground').spaces.find((s) => s.id === 'makers').occupancy = 60; });
failsBuilding('exits too close together', 'exit-separation', 'errors', () => { RULES.exitSeparation = 0.95; }, () => { RULES.exitSeparation = 1 / 3; });
failsBuilding('exit doors too narrow for the crowd', 'exit-width', 'errors', () => { RULES.exitWidthPerPerson = 0.1; }, () => { RULES.exitWidthPerPerson = 0.0051; });
failsBuilding('a deep room with one door', 'common-path', 'errors', (b) => { const g = flr(b, 'ground'); g.doors = flat(g.doors).filter((d) => !(d.a === 'baths' && d.b === 'out')); });
failsBuilding('a shared room too far from any stair', 'commons-travel', 'errors', () => { RULES.totalTravel = 10; }, () => { RULES.totalTravel = 76; });
test('occupancy: area over a load factor, or what is declared', () => {
  assert.equal(occupancyOf({ cat: 'commons', area: 140, load: 1.4 }), 100);
  assert.equal(occupancyOf({ cat: 'commons', area: 140, load: 1.4, occupancy: 30 }), 30);
  assert.equal(occupancyOf({ cat: 'circulation', area: 140, load: 1.4 }), 0);
  assert.equal(TYPES.restaurant.load, 1.4); assert.equal(TYPES.theatre.load, 0.65); assert.equal(TYPES.gym.load, 4.6);
  assert.equal(okB0.metrics.occupancy.ground, 322);
});
failsBuilding('shared rooms with no toilets', 'toilets', 'errors', (b) => { const g = flr(b, 'ground'); g.furniture = flat(g.furniture).filter((it) => !it.kind.startsWith('wc')); });
failsBuilding('toilets with no accessible WC', 'toilets', 'errors', (b) => { const g = flr(b, 'ground'); g.furniture = flat(g.furniture).filter((it) => it.kind !== 'wc.accessible'); });
failsBuilding('too few toilets', 'toilets', 'warnings', (b) => { flr(b, 'ground').spaces.find((s) => s.id === 'theatre').occupancy = 400; });
failsBuilding('an unguarded roof edge', 'guarding', 'errors', (b) => { flr(b, 'roof').spaces.find((s) => s.id === 'glasshouse').wall = false; });
test('rule guarding: a declared balustrade clears it', () => {
  const b = clone(sample); Object.assign(flr(b, 'roof').spaces.find((s) => s.id === 'glasshouse'), { wall: false, guard: true });
  assert.equal(rules(validateBuilding(b).errors).has('guarding'), false);
});
failsBuilding('a ramp steeper than 1:12', 'ramp-gradient', 'errors', (b) => { flat(flr(b, 'ground').furniture).find((it) => it.kind === 'ramp').rise = 0.6; });
failsBuilding('a public room that opens onto a landing of front doors', 'public-into-landing', 'errors', (b) => { flr(b, 'home').spaces.find((s) => s.id === 'north').zone = 'public'; });
failsBuilding('a service room with no door', 'no-door', 'warnings', (b) => { const f1 = flr(b, 'home'); f1.doors = flat(f1.doors).filter((d) => d.b !== 'bins'); });

// ---- sound
test('sound: defaults for loud rooms and rooms people sleep in', () => {
  for (const t of ['ballcourt', 'climbing', 'music', 'workshop', 'dininghall', 'bar', 'theatre', 'restaurant', 'makerspace']) assert.ok(TYPES[t].loud >= 2, t);
  for (const t of ['pool', 'spa', 'cafe', 'playroom', 'plant']) assert.equal(TYPES[t].loud, 1, t);
  for (const t of ['bedroom', 'guest', 'guestsuite', 'care']) assert.ok(TYPES[t].sleep, t);
  assert.ok(FURNITURE.pingpong.loud >= 2 && FURNITURE.drums.loud === 3);
  const m = resolveBuilding(sample);
  assert.equal(m.floors.find((f) => f.id === 'ground').spaces.find((s) => s.id === 'rehearsal').loud, 3);
  assert.ok(okB0.metrics.sound.length >= 6 && okB0.metrics.sound.every((q) => /transfer slab/.test(q.note)), 'cleared pairs are listed with the declared build-up');
});
failsBuilding('loud rooms under bedrooms with no build-up declared', 'sound-floor', 'errors', (b) => { delete flr(b, 'ground').acoustic; });
test('rule sound-floor: lively rooms warn, a buffer on the room clears one pair', () => {
  const b = clone(sample); delete flr(b, 'ground').acoustic;
  for (const s of flr(b, 'ground').spaces) if ((TYPES[s.type].loud || 0) >= 2) s.buffer = 'box-in-box room on isolators';
  flr(b, 'ground').furniture = flat(flr(b, 'ground').furniture).filter((it) => !FURNITURE[it.kind].loud);
  const r = validateBuilding(b);
  assert.equal(rules(r.errors).has('sound-floor'), false);
  assert.equal(rules(r.warnings).has('sound-floor'), true, 'the pool and the play room are still under bedrooms');
});
failsBuilding('table tennis in a room against a bedroom wall', 'sound-wall', 'errors', (b) => { const f1 = flr(b, 'home'); f1.spaces.push(space('ping', 'lounge', rect(8, 17.0, 5, 4))); flatFurn(f1).push(f('pingpong', 9, 17.6)); });
test('rule sound-wall: a declared buffer clears it; a lively room only warns', () => {
  const b = clone(sample); const f1 = flr(b, 'home');
  f1.spaces.push(space('ping', 'lounge', rect(8, 17.0, 5, 4), { buffer: 'twin-leaf wall, 300 mm, on resilient bars' })); flatFurn(f1).push(f('pingpong', 9, 17.6));
  const r = validateBuilding(b);
  assert.equal(rules(r.errors).has('sound-wall'), false);
  assert.ok(r.metrics.sound.some((q) => q.kind === 'wall' && /twin-leaf/.test(q.note)));
  const b2 = clone(sample); flr(b2, 'home').spaces.push(space('wash', 'sharedlaundry', rect(8, 17.0, 5, 4)));
  const r2 = validateBuilding(b2);
  assert.equal(rules(r2.errors).has('sound-wall'), false); assert.equal(rules(r2.warnings).has('sound-wall'), true);
});

// ---- usability
failsUnit('a cupboard across the bedroom door', 'room-blocked', 'e', (u) => { flat(u.furniture).push; u.furniture = [...flat(u.furniture), f('cupboard', 7.5, 9.7)]; });
failsUnit('a wardrobe that faces the wall', 'blocked-furniture', 'w', (u) => { u.furniture = [...flat(u.furniture), f('wardrobe', 8.2, 16.0)]; });
failsUnit('a wardrobe with no room to open', 'appliance-clearance', 'w', (u) => { u.furniture = [...flat(u.furniture), f('wardrobe', 8.2, 16.0)]; });
failsUnit('wardrobes across the study window', 'window-blocked', 'w', (u) => { u.furniture = [...flat(u.furniture).filter((it) => !(it.kind === 'desk' && it.x < 1)), f('wardrobe', 0, 3.7, { rot: 270, w: 2.8 })]; });
failsUnit('a table against the terrace rail', 'chair-pullout', 'w', (u) => { flat(u.furniture).find((it) => it.kind === 'table.dining6').y = 0.1; });
failsUnit('an island too close to the worktop', 'kitchen-aisle', 'w', (u) => { flat(u.furniture).find((it) => it.kind === 'island.stools').y = 3.8; });
failsUnit('a habitable room 2 m wide', 'room-proportion', 'w', (u) => { roomOf(u, 'study').shape = rect(0, 3.6, 7.2, 2.0); });
failsUnit('a second bedroom with the bed in the corner', 'bed-access', 'w', (u) => { flat(u.furniture).find((it) => it.kind === 'bed.double').y = 12.0; });
failsUnit('an accessible room in an ordinary home with no turning circle', 'turning-circle', 'e', (u) => { roomOf(u, 'bed2').accessible = true; });
failsUnit('an accessible room in an ordinary home with a narrow door', 'door-width', 'e', (u) => { roomOf(u, 'bed2').accessible = true; });
failsUnit('a wheelchair user’s kitchen with too little worktop', 'worktop-length', 'w', (u) => { u.furniture = flat(u.furniture).filter((it) => !(it.kind === 'counter' && it.w === 1.4)); }, B, okB);
test('usability: the walk is measured at 0.75 m, and 0.9 m in an accessible home', () => {
  assert.equal(RULES.walk, 0.75); assert.equal(RULES.walkAccessible, 0.9);
  // a 0.8 m gap passes at 0.75 and fails at 0.9
  const mk = () => unit({ id: 'gap', rooms: [room('a', 'living', rect(0, 0, 6, 4)), room('e', 'entry', rect(6, 0, 2, 4)), room('t', 'terrace', rect(0, 4, 8, 3))],
    doors: [entry('e', { at: [8, 2] }), door('e', 'a', { kind: 'opening', w: 1.5 }), door('a', 't', { kind: 'glazed', w: 1.5, at: [5, 4] })], windows: [win('a', 'N'), win('a', 'W')],
    furniture: [f('bookshelf', 3.0, 0, { rot: 90, w: 1.6 }), f('bookshelf', 3.0, 2.4, { rot: 90, w: 1.6 }), f('armchair', 0.6, 1.2)] });
  const u = resolveUnit(mk());
  const seeds = [[7.5, 2]];
  assert.deepEqual(walkLevel(u.parts[0], { clear: 0.75, seeds }).blockedFurniture.map((it) => it.kind), []);
  assert.deepEqual(walkLevel(u.parts[0], { clear: 0.9, seeds }).blockedFurniture.map((it) => it.kind).sort(), ['armchair', 'bookshelf', 'bookshelf']);
});
failsBuilding('a wardrobe in a shared doorway', 'door-swing', 'warnings', (b) => { flatFurn(flr(b, 'ground')).push(f('wardrobe', 24.9, 13.8)); });
failsBuilding('furniture through a wall on a shared floor', 'furniture-outside', 'warnings', (b) => { flatFurn(flr(b, 'ground')).push(f('sofa.3', 18.0, 3.0)); });
failsBuilding('two pieces on one spot on a shared floor', 'furniture-overlap', 'warnings', (b) => { flatFurn(flr(b, 'ground')).push(f('sofa.3', 2.0, 29.8)); });
failsBuilding('shared furniture nobody can reach', 'blocked-furniture', 'warnings', (b) => { flatFurn(flr(b, 'ground')).push(f('wardrobe', 62.0, 16.1)); });

// ---- sightlines
test('sightlines: rays pass glazing and openings, solid walls stop them', () => {
  const u = resolveUnit(sample.units.A);
  const yes = unitSightline(u, sightline('sink', 'terrace')), no = unitSightline(u, sightline('sink', 'studio'));
  assert.equal(yes.visible, true); assert.ok(yes.fraction > 0.2 && yes.distance > 5 && yes.rays.length > 0);
  assert.equal(no.visible, false); assert.equal(no.rays.length, 0);
  assert.ok(unitSightline(u, sightline('nothing', 'terrace')).error);
  const ctx = sightContext([{ walls: [{ a: [0, 0], b: [0, 10], type: 'int' }], windows: [{ p1: [0, 4], p2: [0, 6] }], doors: [] }]);
  assert.equal(castSight(ctx, [-3, 5], { point: [3, 5] }).visible, true, 'through the window');
  assert.equal(castSight(ctx, [-3, 1], { point: [3, 1] }).visible, false, 'through the wall');
  assert.equal(castSight(ctx, [-3, 5], { point: [3, 5] }, { max: 4 }).visible, false, 'beyond the stated distance');
  assert.equal(okB0.metrics.sightlines.filter((q) => q.visible).length, 5);
  assert.equal(okB0.metrics.sightlines.length, 6, 'one optional sightline is reported as not visible');
  const svg = renderFloor(sample, 'home', { width: 1200, sight: true });
  assert.match(svg, /class="sight"/); assert.match(svg, /sight-eye/);
  assert.match(renderUnit(sample, 'A', { width: 1200, sight: true }), /class="sight"/);
  assert.ok(!renderFloor(sample, 'home', { width: 1200 }).includes('class="sight"'));
});
failsUnit('a required sightline through a solid wall', 'sightline-blocked', 'e', (u) => { u.sightlines[1].require = true; });
failsUnit('a sightline from furniture that is not there', 'sightline', 'e', (u) => { u.sightlines.push(sightline('hottub', 'terrace')); });
failsBuilding('play that cannot be seen from the coffee bar', 'sightline-blocked', 'errors', (b) => { flat(flr(b, 'ground').doors).find((d) => d.b === 'play').glazed = false; });
failsBuilding('a family building that shows no sightline', 'play-not-shown', 'warnings', (b) => { b.children = true; for (const fl of b.floors) fl.sightlines = []; for (const u of Object.values(b.units)) u.sightlines = []; });

// ---- sun and orientation
test('sun: altitude at noon, direction, and shade from the building itself', () => {
  near(sunAt(51.5, 0).alt, 38.5, 1e-6); near(sunAt(51.5, 23.44).alt, 61.94, 1e-6); near(sunAt(51.5, -23.44).alt, 15.06, 1e-6);
  const n = sunAt(51.5, 0, 12, 0).dir; near(n[0], 0, 1e-9); near(n[1], 1, 1e-9); // the sun is in the south: down the sheet
  const e = sunAt(51.5, 0, 12, 90).dir; near(e[0], -1, 1e-9);                      // north to the right: the sun is to the left
  assert.ok(sunAt(51.5, 0, 9).dir[0] > 0.5, 'in the morning the sun is in the east');
  const st = sunStudy(resolveBuilding(sample));
  const by = Object.fromEntries(st.spaces.map((s) => [s.id, s]));
  assert.equal(by.westcourt.shade.winter, 1); assert.equal(by.roofgarden.shade.equinox, 0); assert.equal(by.playcourt.covered, 1);
  assert.equal(by.roofgarden.hours, 7);
  // a court three times as deep as the south wing is high gets its noon sun back at midsummer
  const b = clone(sample); b.outdoor[0].parts = [rect(0, -40, 19.2, 30)];
  const far = sunStudy(resolveBuilding(b)).spaces.find((s) => s.id === 'westcourt');
  assert.equal(far.shade.summer, 0);
  const svg = renderSun(sample, { width: 900 });
  checkSvg(svg, 'sun'); assert.match(svg, /Winter solstice/); assert.match(svg, /shade-cell/); assert.match(svg, /sun-cell/);
  checkSvg(renderSun(sample, { width: 360 }), 'sun, narrow');
  assert.equal(okB0.metrics.sun.latitude, 51.5);
});
failsBuilding('a court described as sunny that is in shade at the equinox', 'sunny-but-shaded', 'warnings', (b) => { b.outdoor[0].sunny = true; });
failsBuilding('an "open-air" court with floors above it', 'covered-outdoor', 'warnings', (b) => { delete flr(b, 'ground').spaces.find((s) => s.id === 'playcourt').covered; });
failsBuilding('no latitude given', 'latitude', 'warnings', (b) => { delete b.latitude; });
failsBuilding('terraces that face north only', 'terrace-north', 'warnings', (b) => { b.north = 315; });
test('compass: names follow building.north', () => {
  assert.equal(compassOf([0, -1], 0).name, 'north'); assert.equal(compassOf([1, 0], 0).name, 'east'); assert.equal(compassOf([0, -1], 45).name, 'north-west'); assert.equal(compassOf([1, 0], 90).name, 'north');
  assert.deepEqual(okB0.metrics.terraces['home:A north-west'].sort(), ['north', 'west']);
  const b = clone(sample); b.north = 45;
  assert.match(renderFloor(b, 'home', { width: 1000 }), /north-west side/);
  assert.ok(!renderFloor(sample, 'home', { width: 1000 }).includes('side-name'));
});

// ---- destinations and seats
failsBuilding('a daily destination too far from a front door', 'destination', 'errors', (b) => { b.destinations[0].max = 10; });
failsBuilding('a landing with nowhere to sit', 'seat-spacing', 'warnings', (b) => { for (const id of ['home', 'duplex-entry']) { const f1 = flr(b, id); f1.furniture = flat(f1.furniture).filter((it) => !FURNITURE[it.kind].seat); } });
failsBuilding('front doors on a landing with no window', 'landing-daylight', 'warnings', (b) => { const f1 = flr(b, 'home'); f1.windows = flat(f1.windows).filter((w) => w.room !== 'street'); });
test('destinations: distance from every front door, lift ride not counted', () => {
  const d = okB0.metrics.destinations;
  assert.equal(d.length, 3);
  for (const q of d) assert.ok(q.worst > 10 && q.worst <= 60 && q.unreachable === 0, `${q.name} ${q.worst}`);
});

// ---- civic buildings
test('civic mode: no household budgets, the safety rules still apply', () => {
  const mk = (civic) => {
    const b = clone(sample);
    b.civic = civic; b.id = 'playhouse'; b.units = {}; b.residents = undefined; b.storeys = undefined; b.destinations = [];
    b.floors = [flr(b, 'ground'), flr(b, 'roof')]; flr(b, 'roof').levels = 1;
    return b;
  };
  const r = validateBuilding(mk(true));
  for (const rule of ['no-households', 'commons-area', 'private-area', 'lift-count']) assert.equal(rules(r.errors).has(rule), false, rule);
  assert.equal(r.metrics.civic, true); assert.equal(r.metrics.households, 0);
  assert.equal(rules(validateBuilding(mk(false)).errors).has('no-households'), true);
  const b = mk(true); flr(b, 'ground').furniture = flat(flr(b, 'ground').furniture).filter((it) => !it.kind.startsWith('wc'));
  assert.equal(rules(validateBuilding(b).errors).has('toilets'), true);
  assert.match(renderSchedule(mk(true)), /civic building/);
  checkSvg(renderFloor(mk(true), 'ground', { width: 900 }), 'civic ground');
});

// ---- authoring helpers
test('frame: a group of spaces, doors, windows and furniture is mirrored, turned and moved together', () => {
  const items = [space('a', 'lounge', rect(0, 0, 4, 2)), door('a', 'b', { at: [2, 0] }), win('a', 'N', { at: [1, 0] }), f('sofa.2', 0.5, 0.5), note('hi', [1, 1]), [stop([1, 1], 'x', { via: [[0, 0]] })]];
  const [sp, d, w, it, nt, [st]] = frame({ at: [10, 20], rot: 90 }, items);
  assert.deepEqual(G.bbox(sp.parts[0]), G.bbox(rect(8, 20, 2, 4)));
  near(d.at[0], 10); near(d.at[1], 22); assert.equal(w.edge, 'E'); near(nt.at[0], 9); near(nt.at[1], 21); near(st.via[0][0], 10);
  const [, , wm] = frame({ mirror: 'x' }, items); assert.equal(wm.edge, 'N');
  const [, , wr] = frame({ rot: 180 }, items); assert.equal(wr.edge, 'S');
  // the furniture keeps its place in the group
  const u = resolveUnit(unit({ id: 'fr', rooms: [room('r', 'living', rect(0, 0, 30, 30))], furniture: [it, f('sofa.2', 0.5, 0.5)] }));
  const [moved, plain] = u.furniture;
  const c0 = G.centroid(plain.poly), c1 = G.centroid(moved.poly);
  near(c1[0], 10 - c0[1], 1e-9); near(c1[1], 20 + c0[0], 1e-9);
  assert.throws(() => frame({ at: [1, 1] }, [place('A', { at: [0, 0] })]));
  assert.deepEqual(items[0].parts[0], rect(0, 0, 4, 2), 'the originals are untouched');
});
test('put, gridFill, windowRhythm', () => {
  const r = room('r', 'living', rect(10, 20, 8, 6));
  const p = put(r, 'table.round', { fx: 0.5, fy: 0.5 });
  near(p.x + 2.1 / 2, 14); near(p.y + 2.1 / 2, 23);
  const q = put(r, 'sofa.3', { fx: 0, fy: 0, rot: 90 }); near(q.x + 0.95 / 2, 10); near(q.y + 2.2 / 2, 20);
  const g = gridFill(r, 'table.rest2', { dx: 2, dy: 2.4, margin: 0.6 });
  assert.equal(g.length, 4 * 2);
  for (const it of g) assert.ok(it.x >= 10.6 - 1e-9 && it.x + 0.75 <= 17.4 + 1e-9 && it.y >= 20.6 - 1e-9 && it.y + 1.6 <= 25.4 + 1e-9);
  near(g[0].x - 10, 18 - (g[g.length - 1].x + 0.75), 1e-9); // centred
  assert.equal(gridFill(r, 'table.rest2', { dx: 2, dy: 2.4, max: 3 }).length, 3);
  const ws = windowRhythm(r, 'N', { bay: 2, w: 1.2 });
  assert.equal(ws.length, 4); assert.deepEqual(ws.map((w) => w.at[0]), [11, 13, 15, 17]); assert.ok(ws.every((w) => w.room === 'r' && w.at[1] === 20 && w.w === 1.2));
  assert.equal(windowRhythm(r, 'E', { bay: 3 }).length, 2);
});
test('suite: floor-level commons subdivided like a unit', () => {
  const s = suite('g', { at: [5, 5], name: 'Guest', rooms: [room('bed', 'guestsuite', rect(0, 0, 4, 4)), room('bath', 'bath', rect(4, 0, 2, 4))], doors: [door('bed', 'bath'), door('bed', '@street'), door('bath', 'out')], windows: [win('bed', 'N')], furniture: [f('bed.double', 1, 0)] });
  assert.deepEqual(s.spaces.map((x) => x.id), ['g.bed', 'g.bath']);
  assert.deepEqual(s.spaces[0].parts[0], rect(5, 5, 4, 4));
  assert.deepEqual(s.doors.map((d) => [d.a, d.b]), [['g.bed', 'g.bath'], ['g.bed', 'street'], ['g.bath', 'out']]);
  assert.equal(s.windows[0].room, 'g.bed');
  const m = resolveBuilding(sample), fl = m.floors.find((x) => x.id === 'home');
  const bed = fl.spaces.find((x) => x.id === 'guest.bed');
  assert.equal(bed.cat, 'commons'); assert.equal(bed.sleep, true); assert.equal(bed.suite, 'guest');
  assert.ok(fl.doors.some((d) => d.a === 'guest.sitting' && d.b === 'street'));
  near(fl.spaces.filter((x) => x.suite === 'guest').reduce((a, x) => a + x.area, 0), 74.88);
});
failsBuilding('a guest suite bedroom with no window', 'no-window', 'errors', (b) => { const st = flat(flr(b, 'home').suites)[0]; st.windows = st.windows.filter((w) => w.room !== 'guest.bed'); });
test('per-level overrides and a second state of a floor change names and furniture, not walls', () => {
  const m = resolveBuilding(sample);
  const base = floorView(m, 'home'), l2 = floorView(m, 'home', { level: 2 }), l1 = floorView(m, 'home', { level: 1 }), refit = floorView(m, 'home', { state: 'refit' });
  assert.equal(base.spaces.find((s) => s.id === 'north').name, 'Landing lounge');
  assert.equal(l1, base, 'a level with no override is the type itself');
  assert.equal(l2.spaces.find((s) => s.id === 'north').name, 'Reading room');
  assert.equal(refit.spaces.find((s) => s.id === 'north').name, 'Music corner');
  assert.ok(refit.furniture.some((it) => it.kind === 'piano.baby') && !refit.furniture.some((it) => it.kind === 'hearth'), 'furniture in the named rooms is replaced');
  assert.ok(refit.furniture.some((it) => it.room === 'books'), 'furniture elsewhere stays');
  near(l2.spaces.find((s) => s.id === 'north').area, base.spaces.find((s) => s.id === 'north').area);
  assert.match(renderFloor(sample, 'home', { width: 1100, level: 2 }), /Reading room/);
  assert.match(renderFloor(sample, 'home', { width: 1100, state: 'refit' }), /Music corner/);
  assert.match(renderFloor(sample, 'home', { width: 1100 }), /Landing lounge/);
});
test('kitchenRun can place a dishwasher', () => {
  const k = room('k', 'kitchen', rect(0, 0, 6, 4));
  const run = flat(kitchenRun(k, 'N', 0.3, { w: 3.6, sink: 0.4, dishwasher: true }));
  const dw = run.find((it) => it.kind === 'dishwasher');
  near(dw.x, 0.3 + 0.4 + 0.95); near(dw.y, 0);
  assert.equal(flat(kitchenRun(k, 'N', 0.3)).some((it) => it.kind === 'dishwasher'), false);
});

// ---- furniture and objects
test('the new furniture: true sizes and flags', () => {
  near(FURNITURE['pitch.5v5'].w, 27); near(FURNITURE['pitch.5v5'].d, 37); near(FURNITURE.goal.w, 3.66);
  near(FURNITURE['bed.hospital'].sides, 0.9); near(FURNITURE['wc.accessible'].w, 1.5); near(FURNITURE['wc.accessible'].d, 2.2);
  for (const k of ['robot.dock', 'robot', 'parcel.hatch', 'gate', 'guardrail', 'bollard', 'wc.row', 'wc.cubicle', 'wc.accessible', 'nappy', 'crib.bedside', 'cot', 'bed.hospital', 'hoist.track', 'hoist.pool', 'pool.ramp', 'scooter', 'scooter.bay',
    'path', 'ramp', 'pitch.5v5', 'goal', 'climbing.wall', 'hill', 'den', 'water.play', 'market.stall', 'oven.deck', 'costume.rail', 'piano.baby', 'piano.concert', 'piano.digital', 'stage', 'seats.bank', 'bar.counter', 'gym.rack', 'gym.bike', 'gym.rower',
    'sauna.tier', 'sauna.stove', 'couch.treatment', 'growbed.seated', 'growbed.standing', 'greenhouse', 'hearth', 'firepit', 'table.shared', 'table.refectory', 'lockers', 'bikerack', 'rack.cargo', 'bike.cargo', 'pram.park',
    'bench.changing', 'cubicle.partition', 'grab.rail', 'walker', 'wheelchair', 'call.point', 'pool.steps', 'steps', 'hood']) assert.ok(FURNITURE[k], k);
  assert.ok(FURNITURE.bench.seat && FURNITURE.wardrobe.front === 0.6 && FURNITURE.counter.kit && FURNITURE['table.dining6'].pull === 'both' && FURNITURE.desk.pull === 'front');
  const u = resolveUnit(unit({ id: 'ramp', rooms: [room('a', 'living', rect(0, 0, 30, 30))], furniture: [f('ramp', 2, 2, { d: 6, rise: 0.4 })] }));
  assert.match(drawFurniture(u.furniture[0]), /1:15/);
});
failsUnit('a profiling bed with no room beside it', 'bed-access', 'w', (u) => { u.furniture = [...flat(u.furniture), f('bed.hospital', 13.25, 12.1)]; });

// ---- renderer fixes
test('renderer: label true and false no longer crash; voids are outlined and named for what they look down on', () => {
  const u = A(); roomOf(u, 'living').label = true; roomOf(u, 'pantry').label = false; roomOf(u, 'study').label = 'Den';
  const b = clone(sample); b.units.A = u;
  flr(b, 'home').spaces.find((s) => s.id === 'north').label = true; flr(b, 'home').spaces.find((s) => s.id === 'bins').label = false;
  const svg = renderUnit(b, 'A', { width: 1200 });
  assert.match(svg, />Living room</); assert.match(svg, />Den</); assert.ok(!/>Pantry</.test(svg));
  const fsvg = renderFloor(b, 'home', { width: 1200 });
  assert.match(fsvg, /Landing/); assert.ok(!/>Recycling</.test(fsvg));
  const b2 = clone(sample); { const bk = flr(b2, 'duplex-upper').spaces.find((s) => s.id === 'books'); bk.type = 'void'; delete bk.name; }
  const v = renderFloor(b2, 'duplex-upper', { width: 1200 });
  assert.match(v, /void-line/); assert.match(v, /Void over tea point/);
  near(resolveBuilding(b2).schedule.floors.find((q) => q.id === 'duplex-upper').void, 46.08);
});
test('renderer: upper floors show the gardens below as a ghost; the ground floor does not', () => {
  assert.match(renderFloor(sample, 'home', { width: 1000 }), /West court, below/);
  assert.ok(!renderFloor(sample, 'ground', { width: 1000 }).includes('g-ghost'));
  assert.ok(!renderFloor(sample, 'home', { width: 1000, ghost: false }).includes('g-ghost'));
});
test('renderer: rooms inside homes are named past a zoom threshold or on request', () => {
  const names = (o) => (renderFloor(sample, 'home', o).match(/>Gallery</g) || []).length;
  assert.equal(names({ width: 700 }), 0); assert.ok(names({ width: 700, rooms: true }) >= 4); assert.ok(names({ pxPerM: 13 }) >= 4);
});
test('renderer: several section cuts, along either axis', () => {
  const a = renderSection(sample, { width: 900, cut: 'north' }), w = renderSection(sample, { width: 900, cut: 'waist' });
  checkSvg(a, 'section north'); checkSvg(w, 'section waist');
  assert.match(a, /Section through the north wing/); assert.match(w, /Section through the landings/); assert.match(w, /looking west/);
  assert.notEqual(a.length, w.length);
  assert.equal(resolveBuilding(sample).sections.length, 3);
});
test('renderer: every route of a building and of a unit can be drawn; a unit route may cross levels', () => {
  for (const r of sample.routes) for (const fl of sample.floors) checkSvg(renderFloor(sample, fl.id, { width: 900, route: r.id }), `route ${r.id} on ${fl.id}`);
  assert.equal(sample.routes.length, 3); assert.equal(sample.units.A.routes.length, 2);
  const one = renderUnit(sample, 'A', { width: 1000, route: 'morning' }), two = renderUnit(sample, 'A', { width: 1000, route: 'supper' });
  assert.notEqual(one, two); assert.equal((two.match(/class="stop"/g) || []).length, 5);
  const d = renderUnit(sample, 'D', { width: 1200, route: 'school' });
  checkSvg(d, 'duplex route'); assert.equal((d.match(/class="stop"/g) || []).length, 7);
});
test('page: route pickers, life strip, sun and sightline controls are wired', () => {
  const app = readFileSync(join(here, '..', 'src', 'homes', 'app.js'), 'utf8'), css = readFileSync(join(here, '..', 'src', 'homes', 'homes.css'), 'utf8');
  assert.ok(!/routes\[0\]/.test(app), 'no view is limited to the first route');
  for (const s of ['pick--routes', 'life__strip', 'renderSun', 'Sightlines', 'Room names', 'Section cut', 'updateVariantPick']) assert.ok(app.includes(s), s);
  for (const s of ['.life__strip', '.sched-floor', 'scroll-padding-top', '.sight-list']) assert.ok(css.includes(s), s);
});
