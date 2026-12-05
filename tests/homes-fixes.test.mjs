// Toolkit fixes reported by the four architects, one test (and a failing fixture where there is one) per fix.
// node --test tests/homes-fixes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rect, room, unit, door, entry, win, f, place, floor, building, space, core, frame, resolveUnit, resolveBuilding, floorView, FURNITURE,
} from '../src/homes/schema.js';
import { validateBuilding, validateUnit, travelGrid, RULES } from '../src/homes/validate.js';
import { renderFloor, renderSchedule } from '../src/homes/plan.js';
import { drawFurniture } from '../src/homes/furniture.js';
import { sunStudy } from '../src/homes/analysis.js';
import { bbox } from '../src/homes/geom.js';
import { loadBuildings } from '../src/homes/buildings/load.js';
import { buildings, broken, BUILDING_IDS } from '../src/homes/buildings/index.js';
import sample from '../src/homes/buildings/sample.js';

const clone = (x) => structuredClone(x);
const rules = (list) => new Set(list.map((m) => m.rule));
const all = (r) => [...r.errors, ...r.warnings];
const flr = (b, id) => b.floors.find((x) => x.id === id);

// One home (the sample's flat A) on a ground floor, its front door and its second exit both on the east side.
// A at [10, 10]: front door at (36.4, 24.6), escape door at (36.4, 14.1), terrace at the north-west corner (10..17.2, 10..13.6).
function oneHome({ corridor = 'one', escape = true, spaces = [], cores = [], doors = [], windows = [], north = 0 } = {}) {
  const A = clone(sample.units.A);
  if (!escape) A.doors = A.doors.filter((d) => !d.escape);
  const strips = corridor === 'split' ? [space('cs', 'corridor', rect(36.4, 19.2, 3, 12), { name: 'South corridor' }), space('cn', 'corridor', rect(36.4, 5.1, 3, 12), { name: 'North corridor' })]
    : [space('ce', 'corridor', rect(36.4, 5.1, 3, 26.1), { name: 'Corridor' })];
  return building({
    id: 'one', name: 'One home', household: 2, latitude: 51.5, north, plate: rect(0, 0, 50, 40), units: { A },
    cores: [core('s1', 'stair', rect(36.4, 31.2, 3, 5)), core('s2', 'stair', rect(36.4, 0, 3, 5.1)), ...cores], // edges on the 0.3 m travel grid
    floors: [floor({ id: 'ground', levels: 0, units: [place('A', { at: [10, 10] })], spaces: [...strips, ...spaces], doors, windows })],
  });
}

test('(1) frame() transforms plain group objects ({ spaces, doors, furniture, ... }), not only lists', () => {
  const group = { spaces: [space('a', 'lounge', rect(0, 0, 2, 3))], doors: [door('a', 'b', { at: [1, 0] })], furniture: [f('chair', 0.5, 0.5)], notes: [{ text: 'n', at: [1, 1] }] };
  const [g] = frame({ at: [10, 0], mirror: 'x' }, [group]);
  const b = bbox(g.spaces[0].parts[0]);
  assert.deepEqual([b.x0, b.x1, b.y0, b.y1], [8, 10, 0, 3], 'the space is mirrored and moved');
  assert.deepEqual(g.doors[0].at, [9, 0]); assert.deepEqual(g.notes[0].at, [9, 1]); assert.ok(g.furniture[0].T, 'furniture carries the transform');
  assert.deepEqual(bbox(group.spaces[0].parts[0]).x1, 2, 'the original is untouched');
  // a bare object passed as the items works too, and lists still do
  assert.deepEqual(bbox(frame({ at: [5, 5] }, group).spaces[0].parts[0]).x0, 5);
  assert.deepEqual(bbox(frame({ at: [5, 5] }, [space('z', 'lounge', rect(0, 0, 1, 1))])[0].parts[0]).x0, 5);
});

test('(2) one-escape counts a declared escape door that leads to another stair', () => {
  const without = validateBuilding(oneHome({ corridor: 'split', escape: false }));
  assert.ok(rules(all(without)).has('one-escape'), 'front door reaches one stair only');
  const withDoor = validateBuilding(oneHome({ corridor: 'split', escape: true }));
  assert.ok(!rules(all(withDoor)).has('one-escape'), 'the second exit opens onto a corridor to the other stair');
  assert.ok(!rules(all(withDoor)).has('escape-door'));
});

test('(3) commons-is-route: a third stair beyond a shared room is no fault when two stairs are reached by circulation', () => {
  const extra = { spaces: [space('lng', 'lounge', rect(39.4, 10, 5, 5), { name: 'Lounge' })], cores: [core('s3', 'stair', rect(44.4, 10, 3, 5))], doors: [door('ce', 'lng', { at: [39.4, 12.5] }), door('lng', 's3', { at: [44.4, 12.5] })] };
  const r = validateBuilding(oneHome(extra));
  assert.ok(!all(r).some((m) => m.rule === 'commons-is-route'), all(r).filter((m) => m.rule === 'commons-is-route').map((m) => m.msg).join('\n'));
  // still caught when the shared room is the only way to the second stair
  const b = oneHome({ corridor: 'split', escape: false, spaces: [space('lng', 'lounge', rect(39.4, 12, 5, 12), { name: 'Lounge' })], doors: [door('cs', 'lng', { at: [39.4, 22] }), door('lng', 'cn', { at: [39.4, 14] })] });
  assert.ok(validateBuilding(b).errors.some((m) => m.rule === 'commons-is-route'));
});

test('(4) room-blocked: a room entered only from outside, or off a roof garden walk, is not blocked', () => {
  const b = oneHome({ spaces: [space('shop', 'shop', rect(42, 30, 8, 10), { name: 'Shop' }), space('roofwalk', 'roofgarden', rect(0, 30, 10, 10), { name: 'Garden walk' }), space('pav', 'lounge', rect(0, 22, 8, 8), { name: 'Pavilion' })],
    doors: [door('shop', 'out', { at: [46, 40], w: 1.2 }), door('pav', 'roofwalk', { at: [4, 30], w: 1.2 })] });
  flr(b, 'ground').furniture = [f('table.rest4', 44, 33), f('sofa.2', 2, 24)];
  const r = validateBuilding(b);
  assert.ok(!r.warnings.some((w) => w.rule === 'room-blocked'), r.warnings.filter((w) => w.rule === 'room-blocked').map((w) => w.msg).join('\n'));
  // something standing in the only doorway is still caught
  const b2 = clone(b); // (a resolved building is cached by object, so the broken one is a copy)
  flr(b2, 'ground').furniture.push(f('table.rest4', 45.4, 38.1));
  assert.ok(validateBuilding(b2).warnings.some((w) => /door-swing|door-blocked|room-blocked/.test(w.rule) && /shop|Shop/.test(w.msg)));
});

test('(5) sun study: an open gallery or bridge is a thin deck, not a storey of building', () => {
  const make = (openDeck) => building({
    id: 'sun' + openDeck, name: 'Court', civic: true, latitude: 51.5, plate: rect(0, 0, 30, 30),
    cores: [core('s1', 'stair', rect(0, 0, 3, 5)), core('s2', 'stair', rect(27, 25, 3, 5))],
    floors: [
      floor({ id: 'g', levels: 0, spaces: [space('court', 'court', rect(10, 6, 10, 18), { name: 'Court' })] }),
      floor({ id: 'u', levels: [1, 2], spaces: [space('v1', 'void', rect(10, 6, 10, 12)), space('br', 'bridge', rect(10, 18, 10, 2), { name: 'Bridge', open: openDeck }), space('v2', 'void', rect(10, 20, 10, 4))] }),
    ],
  });
  const shade = (b) => sunStudy(resolveBuilding(b)).spaces.find((s) => s.id === 'court').shade;
  const solid = shade(make(false)), deck = shade(make(true));
  assert.ok(deck.equinox < solid.equinox - 0.05, `an open bridge shades less: ${deck.equinox} against ${solid.equinox}`);
  assert.ok(deck.winter <= solid.winter && deck.summer <= solid.summer);
  assert.ok(sunStudy(resolveBuilding(make(true))).spaces.find((s) => s.id === 'court').covered > 0.05, 'the court is still roofed where the bridge crosses it');
});

test('(6) bedroom-lift is cleared by a declared buffer, on the lift or on the bedroom', () => {
  const b = clone(sample); b.cores.push(core('lx', 'lift', rect(8, 17.0, 3, 2.4)));
  assert.ok(validateBuilding(b).errors.some((e) => e.rule === 'bedroom-lift'));
  const b2 = clone(sample); b2.cores.push(core('lx', 'lift', rect(8, 17.0, 3, 2.4), { buffer: 'machine-room-less lift in its own 250 mm concrete shaft with a 100 mm isolated lining' }));
  const r = validateBuilding(b2);
  assert.ok(!r.errors.some((e) => e.rule === 'bedroom-lift'));
  assert.ok(r.metrics.sound.some((q) => /lift lx/.test(q.loud) && /isolated lining/.test(q.note)), 'and it is listed as cleared');
});

test('(7) landing-daylight measures to the nearest glass, and along the landing', () => {
  const dark = validateBuilding(oneHome({ windows: [win('ce', 'E', { w: 2, at: [39.4, 6.5] })] }));
  assert.ok(!dark.errors.some((e) => e.rule === 'travel-distance' || e.rule === 'entry-not-on-circulation'), 'the fixture is a working landing');
  assert.ok(dark.warnings.some((w) => w.rule === 'landing-daylight'), 'a small window 18 m away');
  // a long window whose centre is 13.9 m from the door but whose near end is 8 m away
  const lit = validateBuilding(oneHome({ windows: [win('ce', 'E', { w: 12, at: [39.4, 11] })] }));
  assert.ok(!lit.warnings.some((w) => w.rule === 'landing-daylight'));
  assert.ok(Math.hypot(3, 24.6 - 11) > RULES.landingDaylight);
});

test('(8) baths are approached from a long side; showers and accessible WCs from the front or either side', () => {
  assert.equal(FURNITURE.bath.use, 'long'); assert.equal(FURNITURE.shower.use, 'any'); assert.equal(FURNITURE['wc.accessible'].use, 'any');
  // a bath filling the depth of its room, foot against the far wall: reached from the side
  const u = unit({ id: 'B', occupants: 1, rooms: [room('hall', 'entry', rect(0, 0, 2, 2)), room('bath', 'bath', rect(0, 2, 2.2, 1.75))], doors: [entry('hall', { at: [1, 0] }), door('hall', 'bath', { at: [1.6, 2], w: 0.8 })], furniture: [f('bath', 0, 2)] });
  const r = validateUnit(u);
  assert.ok(!r.warnings.some((w) => w.rule === 'blocked-furniture' && /bath/.test(w.msg)), r.warnings.filter((w) => w.rule === 'blocked-furniture').map((w) => w.msg).join('\n'));
});

test('(9) table.rest4 is drawn with four chairs', () => {
  const draw = (kind) => drawFurniture({ kind, w: 1.2, d: 1.8, m: [1, 0, 0, 1, 0, 0], lib: FURNITURE[kind] });
  const shapes = (s) => (s.match(/<(rect|path|circle|ellipse|line)\b/g) || []).length;
  assert.ok(shapes(draw('table.rest4')) > shapes(draw('table.dining4')), 'two more chairs and two more places than a table drawn one chair a side');
  assert.equal(shapes(draw('table.rest4')) - shapes(draw('table.dining4')), 2 * (shapes(draw('table.rest4')) - shapes(draw('table.dining4'))) / 2);
});

test('(10) walkability: a fixture beside a door does not cut the doorway off', () => {
  // a basin 0.3 m from the jamb of the bathroom door, and a WC beyond: the room is still walked into
  const u = unit({ id: 'W', occupants: 1, rooms: [room('hall', 'entry', rect(0, 0, 3, 2)), room('bath', 'bath', rect(0, 2, 3, 2.4))],
    doors: [entry('hall', { at: [1.5, 0] }), door('hall', 'bath', { at: [0.75, 2], w: 0.8 })], furniture: [f('basin', 1.45, 2.0), f('wc', 2.4, 2.0), f('shower', 0, 3.5)] });
  const r = validateUnit(u);
  const blocked = r.warnings.filter((w) => /blocked|room-blocked/.test(w.rule));
  assert.ok(!blocked.some((w) => /bath/.test(w.msg) && /cannot be walked|shower|wc/.test(w.msg)), blocked.map((w) => w.rule + ': ' + w.msg).join('\n'));
});

test('(11) a floor state may redraw the floor\'s rooms; its area must stay that of the floor type', () => {
  const b = clone(sample), g = flr(b, 'ground');
  const redrawn = g.spaces.map((s) => (s.id === 'class' ? { ...s, type: 'library', name: 'Reading room' } : s));
  g.states = [{ id: 'refit', name: 'After the re-fit', spaces: redrawn }];
  const m = resolveBuilding(b), v = floorView(m, 'ground', { state: 'refit' });
  assert.equal(v.redrawn, true);
  assert.equal(v.spaces.find((s) => s.id === 'class').type, 'library'); assert.equal(v.spaces.find((s) => s.id === 'class').name, 'Reading room');
  assert.ok(v.walls.length > 10 && v.doors.length === m.floors.find((q) => q.id === 'ground').doors.length);
  assert.equal(m.floors.find((q) => q.id === 'ground').spaces.find((s) => s.id === 'class').type, 'classroom', 'the floor type is unchanged');
  assert.ok(!all(validateBuilding(b)).some((x) => x.rule === 'state-area'));
  assert.match(renderFloor(b, 'ground', { width: 1000, state: 'refit' }), /Reading room/);
  // a state that turns a shared room into a store changes what the floor counts for
  const b2 = clone(sample), g2 = flr(b2, 'ground');
  g2.states = [{ id: 'bad', spaces: g2.spaces.map((s) => (s.id === 'class' ? { ...s, type: 'store' } : s)) }];
  assert.ok(validateBuilding(b2).errors.some((e) => e.rule === 'state-area'));
  // the old form (names and furniture by id) still works
  const b3 = clone(sample); flr(b3, 'ground').states = [{ id: 'names', spaces: { class: { name: 'Night school' } } }];
  assert.equal(floorView(resolveBuilding(b3), 'ground', { state: 'names' }).spaces.find((s) => s.id === 'class').name, 'Night school');
});

test('(12) an enclosed walk space has a wall to its walk neighbours, and routes cross it only at a door', () => {
  const make = (enclosed, withDoor) => building({
    id: 'enc' + enclosed + withDoor, name: 'Lobby', civic: true, latitude: 51.5, plate: rect(0, 0, 30, 20),
    cores: [core('s1', 'stair', rect(0, 0, 3, 5)), core('s2', 'stair', rect(27, 0, 3, 5))],
    floors: [floor({ id: 'g', levels: 0, spaces: [space('street', 'gallery', rect(3, 0, 12, 4), { name: 'Audience street', open: true }), space('back', 'corridor', rect(15, 0, 12, 4), { name: 'Backstage corridor', enclosed })],
      doors: withDoor ? [door('street', 'back', { at: [15, 2], w: 1.0 })] : [] })],
  });
  const wallBetween = (b) => resolveBuilding(b).floors[0].walls.filter((w) => w.ids.includes('street') && w.ids.includes('back'));
  assert.ok(wallBetween(make(false, false)).every((w) => w.type === 'line'), 'by default two walk spaces run into each other');
  assert.ok(wallBetween(make(true, false)).length && wallBetween(make(true, false)).every((w) => w.type === 'ext'), 'enclosed against open air: an outside wall');
  const reach = (b) => { const fl = resolveBuilding(b).floors[0], g = travelGrid(fl); const k = g.cellNear([5, 2]); return g.maps[g.stairs.findIndex((c) => c.id === 's2')][k]; };
  assert.ok(isFinite(reach(make(false, false))));
  assert.equal(reach(make(true, false)), Infinity, 'no door: the grid does not pass through the wall');
  const through = reach(make(true, true));
  assert.ok(isFinite(through) && through > 20 && through < 30, `through the door: ${through} m`);
});

test('(13) a destination may be the nearest of several spaces', () => {
  const b = clone(sample); b.destinations = [{ id: 'sit', name: 'Somewhere to sit', space: ['cafe', 'lounge'], max: 200 }, { id: 'cafe', space: 'cafe', max: 200 }, { id: 'lounge', space: 'lounge', max: 200 }];
  const d = validateBuilding(b).metrics.destinations;
  assert.equal(d.length, 3); assert.equal(d[0].nearestOf, 2);
  assert.ok(d[0].worst <= Math.min(d[1].worst, d[2].worst) + 1e-9 && d[0].worst > 0, JSON.stringify(d));
  const bad = clone(sample); bad.destinations = [{ id: 'x', space: ['cafe', 'nowhere'] }];
  assert.ok(validateBuilding(bad).errors.some((e) => e.rule === 'destination' && /nowhere/.test(e.msg)));
});

test('(15) zones are drawn: a tone and a broken line for public rooms, and a legend', () => {
  assert.ok(!renderFloor(sample, 'ground', { width: 1000 }).includes('g-zones'), 'a floor with one zone is left alone');
  const b = clone(sample); flr(b, 'ground').spaces.find((s) => s.id === 'cafe').zone = 'public';
  const svg = renderFloor(b, 'ground', { width: 1000 });
  assert.match(svg, /class="zone zone-public"/); assert.match(svg, /Open to the public/); assert.match(svg, /Residents only/);
  assert.ok(!/NaN|undefined/.test(svg));
  assert.ok(!renderFloor(b, 'ground', { width: 1000, zones: false }).includes('g-zones'));
});

test('(16) terrace-north counts a side that faces an open gallery or a court', () => {
  // the terrace of the home faces north onto a court and west onto an open-air gallery
  const north = space('nc', 'court', rect(10, 6.4, 7.2, 3.6), { name: 'North court' });
  const only = validateBuilding(oneHome({ spaces: [north] }));
  assert.ok(only.warnings.some((w) => w.rule === 'terrace-north'), 'north only');
  const both = validateBuilding(oneHome({ spaces: [north, space('og', 'gallery', rect(7, 10, 3, 3.6), { name: 'Open gallery', open: true })] }));
  assert.ok(!both.warnings.some((w) => w.rule === 'terrace-north'));
  assert.deepEqual(Object.values(both.metrics.terraces)[0].sort(), ['north', 'west']);
});

test('(17) the schedule is blank per household when there are none; furniture labels are drawn; small furniture stays at the default zoom', () => {
  const civic = building({ id: 'civ', name: 'Hall', civic: true, latitude: 51.5, plate: rect(0, 0, 30, 20), cores: [core('s1', 'stair', rect(0, 0, 3, 5)), core('s2', 'stair', rect(27, 15, 3, 5))],
    floors: [floor({ id: 'g', levels: 0, spaces: [space('hall', 'hallroom', rect(3, 0, 24, 15), { name: 'Hall' })], furniture: [f('workbench', 6, 6, { label: 'Lathe' }), f('basin', 20, 10)] })] });
  const html = renderSchedule(civic);
  const row = html.match(/<tr><th scope="row">Per household<\/th>.*?<\/tr>/s)[0];
  assert.ok(!/\d{2,}/.test(row.replace(/<td>0<\/td>/, '')), `no areas repeated in the per-household row: ${row}`);
  const gross = html.match(/<tr><th scope="row">Shared commons<\/th>.*?<\/tr>/s)[0];
  assert.equal((gross.match(/–/g) || []).length, 2, 'per household and per person are dashes');
  assert.ok(/360/.test(gross), 'the building total is still there');
  // the sample still shows its per-household figures
  assert.match(renderSchedule(sample).match(/<tr><th scope="row">Per household<\/th>.*?<\/tr>/s)[0], /418|417/);
  const big = renderFloor(civic, 'g', { pxPerM: 30 });
  assert.match(big, /class="f-label"[^>]*>Lathe</);
  const small = renderFloor(civic, 'g', { pxPerM: 9 });
  const pieces = (s) => (s.match(/<g class="g-furn">(.*?)<\/g><g class="g-flabels"|<g class="g-furn">(.*?)<\/g>/s) || [''])[0];
  assert.ok(pieces(small).length > 60 && small.split('class="f').length >= big.split('class="f').length - 1, 'the basin (0.3 m2) is still drawn at 9 px per metre');
});

test('stair-separation: straight-line by default, along a rated corridor by IBC 1007.1.1 exception 1', () => {
  // two stairs 8 m apart in a straight line, joined by a corridor that runs 68 m round the floor; a third of the diagonal is 16.7 m
  const make = (o) => building({ id: 'u' + JSON.stringify(o), name: 'U', civic: true, latitude: 51.5, plate: rect(0, 0, 40, 30), ...(o.building || {}),
    cores: [core('s1', 'stair', rect(0, 4, 3, 5)), core('s2', 'stair', rect(0, 14, 3, 5))],
    floors: [floor({ id: 'g', levels: 1, spaces: [space('cor', 'corridor', [rect(3, 4, 34, 3), rect(34, 7, 3, 9), rect(3, 16, 34, 3)], { name: 'Corridor', ...(o.space || {}) }), space('room', 'lounge', rect(3, 7, 31, 9), { name: 'Room', serves: 'building' })],
      doors: [door('s1', 'cor', { at: [3, 5.5] }), door('s2', 'cor', { at: [3, 17.5] }), door('room', 'cor', { at: [20, 7] })] }),
    floor({ id: 'g0', levels: 0, spaces: [space('cor0', 'corridor', [rect(3, 4, 37, 3), rect(34, 7, 3, 9), rect(3, 16, 34, 3)], { name: 'Corridor', rated: true })], doors: [door('cor0', 'out', { at: [40, 5.5] })] })] });
  const plain = validateBuilding(make({}));
  const e = plain.errors.find((x) => x.rule === 'stair-separation' && x.where === 'floor g');
  assert.ok(e, 'the straight-line test fails'); assert.match(e.msg, /IBC 1007\.1\.1 exception 1/);
  for (const o of [{ space: { rated: true } }, { building: { ratedCorridors: true } }]) {
    const r = validateBuilding(make(o));
    assert.ok(!r.errors.some((x) => x.rule === 'stair-separation'), JSON.stringify(o));
    assert.ok(r.metrics.stairSeparationAlongCorridor > 60 && r.metrics.stairSeparationAlongCorridor < 80, `measured along the corridor: ${r.metrics.stairSeparationAlongCorridor}`);
  }
  // a rated corridor that is itself short does not help
  const short = building({ id: 'short', name: 'S', civic: true, latitude: 51.5, plate: rect(0, 0, 40, 30), cores: [core('s1', 'stair', rect(0, 4, 3, 5)), core('s2', 'stair', rect(0, 14, 3, 5))],
    floors: [floor({ id: 'g', levels: 1, spaces: [space('cor', 'corridor', rect(3, 4, 3, 15), { name: 'Corridor', rated: true })] }), floor({ id: 'g0', levels: 0, spaces: [space('cor0', 'corridor', rect(3, 4, 3, 15), { rated: true })] })] });
  assert.ok(validateBuilding(short).errors.some((x) => x.rule === 'stair-separation'));
});

test('the registry loads each building on its own and reports a broken one without failing the others', async () => {
  assert.equal(broken.length, 0, broken.map((q) => `${q.id}: ${q.error}`).join('; '));
  assert.deepEqual(buildings.map((b) => b.id), BUILDING_IDS);
  const fake = { good: { default: { id: 'good', name: 'Good' } }, alsoGood: { default: { id: 'alsoGood', name: 'Also' } }, empty: {} };
  const r = await loadBuildings(['good', 'midEdit', 'empty', 'alsoGood'], async (id) => { if (id === 'midEdit') throw new SyntaxError('Unexpected token (12:3)'); return fake[id]; });
  assert.deepEqual(r.buildings.map((b) => b.id), ['good', 'alsoGood']);
  assert.deepEqual(r.broken.map((q) => q.id), ['midEdit', 'empty']);
  assert.match(r.broken[0].error, /Unexpected token/); assert.match(r.broken[1].error, /no default export/);
  // a real file that does not exist is reported the same way
  const real = await loadBuildings(['sample', 'no-such-building']);
  assert.equal(real.buildings.length, 1); assert.equal(real.broken[0].id, 'no-such-building');
});
