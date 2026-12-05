// Small buildings for tests/homes-v3.test.mjs. They are test fixtures, not designs: rooms are bare, and each test asserts the
// rules it is about (they are not expected to pass the whole validator).
import { building, floor, unit, level, room, space, core, door, entry, win, place, rect, bar, arcPlacement, arcStep, f } from '../../src/homes/schema.js';

// ---------------------------------------------------------------- skip-stop: a deck on one level, homes entered from it a flight down
// A bar 54 m long. Level 0 ground; level 1 the "walk-down" floor (no corridor at all); level 2 the deck floor: an open access deck
// on the north side, two step-free flats (F) and the entry pods of the two walk-down homes (W) below them.
//   W: two levels. Level 0 of the unit is the home; level 1 is a 3 x 3 m pod on the deck holding the front door and the head of
//      the private stair. entryLevel: 1.
//   F: one level, an L-shaped outline that leaves the pod's corner free.
export function skipStop({ protectedStair = true, entryLevel = 1, lift = true, accessibleF = true, wLowerLevel = 1 } = {}) {
  const W = unit({
    id: 'W', name: 'Walk-down home', occupants: 1, entryLevel, floorToFloor: 3.6,
    levels: [
      level({ outline: rect(0, 0, 24, 17.8), rooms: [
        room('stair0', 'stair', rect(0, 0, 1.8, 3), { protected: protectedStair }), room('hall0', 'hall', rect(1.8, 0, 1.2, 3), { protected: protectedStair }),
        room('living', 'living', [[3, 0], [24, 0], [24, 15.4], [0, 15.4], [0, 3], [3, 3]]), room('terrace', 'terrace', rect(0, 15.4, 7.5, 2.4)), room('bed', 'bedroom', rect(7.5, 15.4, 16.5, 2.4)),
      ], doors: [door('hall0', 'stair0', { kind: 'opening', w: 1.0 }), door('hall0', 'living', { w: 0.9, at: [2.4, 3] }), door('living', 'terrace', { kind: 'glazed', w: 1.8 }), door('living', 'bed', { w: 0.9 })],
      windows: [win('living', 'N', { w: 6, at: [14, 0] }), win('bed', 'S', { w: 3 })] }),
      level({ outline: rect(0, 0, 3, 3), rooms: [room('stair1', 'stair', rect(0, 0, 1.8, 3), { protected: protectedStair }), room('entry', 'entry', rect(1.8, 0, 1.2, 3), { protected: protectedStair })],
        doors: [entry('entry', { at: [2.4, 0], w: 1.0 }), door('entry', 'stair1', { kind: 'opening', w: 1.0 })] }),
    ],
  });
  const F = unit({
    id: 'F', name: 'Deck flat', occupants: 2, accessible: accessibleF,
    outline: [[3, 0], [24, 0], [24, 17.8], [0, 17.8], [0, 3], [3, 3]],
    rooms: [room('entry', 'entry', rect(10, 0, 4, 3)), room('living', 'living', [[3, 0], [10, 0], [10, 3], [14, 3], [14, 0], [24, 0], [24, 17.8], [0, 17.8], [0, 3], [3, 3]])],
    doors: [entry('entry', { at: [12, 0], w: 1.0 }), door('entry', 'living', { w: 0.9, at: [12, 3] })],
    windows: [win('living', 'N', { w: 4, at: [19, 0] })],
  });
  // the stairs and the lift stand north of the deck, outside the plate and against it: cores in a gap, which become plate of their own
  const cores = [core('sa', 'stair', rect(3, -6, 3, 6)), core('sb', 'stair', rect(45, -6, 3, 6)), ...(lift ? [core('lift', 'lift', rect(24, -3, 3, 3), { cars: 1 })] : [])];
  return building({
    id: 'skip', name: 'Skip-stop bar', household: 1, latitude: 45, plate: rect(0, 0, 54, 20.2), cores, units: { W, F },
    floors: [
      floor({ id: 'ground', levels: 0, spaces: [space('lobby', 'lobby', rect(3, 0, 48, 2.4)), space('hall', 'hallroom', rect(3, 2.4, 48, 17.8), { name: 'Hall' })],
        doors: [door('lobby', 'out', { at: [20, 0], w: 1.6, kind: 'double' }), door('lobby', 'hall', { at: [20, 2.4], w: 1.6, kind: 'double' }), door('lobby', 'sa', { at: [4.5, 0] }), door('lobby', 'sb', { at: [46.5, 0] })] }),
      floor({ id: 'down', name: 'Walk-down floor', levels: wLowerLevel, units: [place('W', { at: [3, 2.4], part: 0, label: 'W west' }), place('W', { at: [27, 2.4], part: 0, label: 'W east' })] }),
      floor({ id: 'deck', name: 'Deck floor', levels: 2, units: [
        place('W', { at: [3, 2.4], part: 1, label: 'W west' }), place('W', { at: [27, 2.4], part: 1, label: 'W east' }),
        place('F', { at: [3, 2.4], label: 'F west' }), place('F', { at: [27, 2.4], label: 'F east' }),
      ], spaces: [space('deck', 'gallery', rect(3, 0, 48, 2.4), { name: 'Access deck', open: true })],
        doors: [door('deck', 'sa', { at: [4.5, 0] }), door('deck', 'sb', { at: [46.5, 0] }), ...(lift ? [door('deck', 'lift', { at: [25.5, 0], kind: 'sliding', w: 1.1 })] : [])] }),
    ],
  });
}

// ---------------------------------------------------------------- two structures, tied by a bridge (and by a core in the gap)
// A (0..30) and B (40..70) are 30 x 12 m blocks 10 m apart, each with a corridor along its north side and a room behind it.
// opts: bridge (a 2.4 m bridge across the gap), stairs: 'ends' (one at the far end of each) | 'inA' (both in A, 6 m apart),
// gapCore: null | 'flag' (a stair standing free in the gap, gap: true) | 'touch' (against A's east wall) | 'loose' (free, no flag)
export function twoBlocks({ bridge = true, stairs = 'ends', gapCore = null } = {}) {
  const A = rect(0, 0, 30, 12), B = rect(40, 0, 30, 12), br = rect(30, 0, 10, 2.4);
  // the stairs stand north of the corridors, outside the blocks and against them (cores in a gap: they become plate of their own)
  const cores = stairs === 'ends' ? [core('sa', 'stair', rect(0, -3, 3, 3)), core('sb', 'stair', rect(67, -3, 3, 3))] : [core('sa', 'stair', rect(3, -3, 3, 3)), core('sb', 'stair', rect(9, -3, 3, 3))];
  if (gapCore === 'flag') cores.push(core('sg', 'stair', rect(33, 4, 4, 4), { gap: true }));
  if (gapCore === 'touch') cores.push(core('sg', 'stair', rect(30, 4, 4, 4)));
  if (gapCore === 'loose') cores.push(core('sg', 'stair', rect(33, 4, 4, 4)));
  const corrA = rect(0, 0, 30, 2.4), corrB = rect(40, 0, 30, 2.4);
  const mk = (id, levels) => floor({
    id, levels, plate: bridge ? [A, B, br] : [A, B],
    spaces: [space('ca', 'corridor', corrA), space('cb', 'corridor', corrB), space('ra', 'lounge', rect(0, 2.4, 30, 9.6), { name: 'Room A' }), space('rb', 'lounge', rect(40, 2.4, 30, 9.6), { name: 'Room B' }),
      ...(bridge ? [space('br', 'bridge', br, { name: 'Bridge' })] : [])],
    doors: [door('ca', 'ra', { at: [15, 2.4] }), door('cb', 'rb', { at: [55, 2.4] }), ...(id === 'g' ? [door('ca', 'out', { at: [15, 0] }), door('cb', 'out', { at: [55, 0] })] : [])],
  });
  return building({ id: 'blocks', name: 'Two blocks', civic: true, latitude: 45, cores, floors: [mk('g', 0), mk('up', 1)] });
}

// ---------------------------------------------------------------- a faceted crescent: bars set out with arcPlacement() and bar()
/** `count` bars L x D on a circle of `radius`, touching at their inner corners. Returns { bars, plate } (no building). */
export function crescentBars(count = 4, L = 29.03, D = 14.4, radius = 110) {
  const step = arcStep(radius, L, D);
  const bars = arcPlacement(radius, count, step, { origin: [0, 0] }).map((p) => bar(L, D, p));
  return { bars, step, plate: bars.map((b) => b.corners) };
}

// ---------------------------------------------------------------- one home with a terrace that has a single open side, placed at any angle
export function terraceAt(rot, north = 0) {
  const T = unit({ id: 'T', occupants: 1, outline: rect(0, 0, 12, 8),
    rooms: [room('entry', 'entry', rect(0, 0, 4, 3)), room('terrace', 'terrace', rect(4, 0, 4, 3)), room('study', 'study', rect(8, 0, 4, 3)), room('living', 'living', rect(0, 3, 12, 5))],
    doors: [entry('entry', { at: [0, 1.5] }), door('entry', 'living'), door('living', 'terrace', { kind: 'glazed', w: 1.8 }), door('living', 'study')], windows: [win('living', 'S'), win('study', 'N')] });
  // the plate is the home's own footprint, so every side of it is open air
  const at = bar(12, 8, { at: [0, 0], bearing: rot });
  return building({ id: 'ter', name: 'Terrace', latitude: 51.5, north, plate: at.corners, units: { T }, floors: [floor({ id: 'f', levels: 0, units: [place('T', { ...at, label: 'T' })] })] });
}
export { f };
