// The Trefoil: a slender tower for 120 young people living alone. Building id `trefoil`.
//
// Three straight wings at 120 degrees round a six-sided hub (docs/homes/massing-study.md, form A), one home per wing per floor, so every
// home has light on three sides: both long flanks and its tip. The wings stay strictly radial: no wing is hooked or slid past the hub,
// so the plan keeps its mirror axis (the validator's plan-symbol rule) and reads as a plain Y from the air.
//
//   levels 0-4    the roots: the wings run on 21.6 m further into the park as three long, low arms. Phase H6: a primary school, a
//                 community hall, a quiet hall, a café and a corner grocer (whole venues of the city model), and the heavy, hot and
//                 loud long-tail venues (black box, film stage, skate bowl, boxing, roller rink, chemistry lab, pottery, brewery...)
//   levels 5-49   five neighbourhoods of 24 homes: four floors of homes, a club floor, four floors of homes; each club floor
//                 opens two of its wings to anyone: light labs, studios and games behind box-in-box floors
//   levels 50-52  the sky top, reached by its own two lifts: the supper club, the tea house and the screens; the courts; the
//                 planetarium, the optics lab and the recording studio; two restaurants of the city model
//   level 53      the roof: the observatory, the weather station, a tropical glasshouse room, a honey room and two open decks
//
// Two detached stair towers stand in the two north notches on open bridges, 39 m apart door to door, so the stairs are far enough
// apart (a third of the floor's diagonal) without filling the hub; the hub keeps the lifts, a goods lift for robots and, on every floor
// of homes, a guest room for the three households of that floor.
//
// Coordinates: metres, x east, y south (down), north up. The hub centre is C. Everything in a wing is drawn once in the frame of the
// north wing (w0: x across, -7.2 to 7.2; the root at y = -AP, the tip further up) and turned into place with frame(); homes are
// placed at 0, 120 and 240 degrees with place({ rot }).
import {
  building, floor, unit, level, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  frame, put, gridFill, windowRhythm, sightline, FURNITURE,
} from '../schema.js';
import { rotateT, applyT } from '../geom.js';
import { areaFor } from '../../data/venues-abundance.js';

// ---------------------------------------------------------------- the trefoil
const S3 = Math.sqrt(3);
const WD = 14.4, LEN = 33.6, TER = 4.6;                 // wing width; home length, terrace included; the terrace (66.24 m2)
const AP = 38.4 / (2 * S3);                             // 11.085 m: hub centre to the root of a wing (a 38.4 m triangle cut at the corners)
const AQ = 38.4 / S3 - 6 * S3;                          // 11.777 m: hub centre to the middle of a glazed face (12 m faces)
const ROOT = 21.6;                                      // how much further the arms run at levels 0-4
const C = [96, 84];                                     // hub centre on the sheet
const r6 = (v) => Math.round(v * 1e6) / 1e6;
const turn = (deg, p) => applyT(rotateT(deg), p).map(r6);
/** A point in the hub's own frame (w0 up) to the sheet. */
const S = (p, deg = 0) => { const q = turn(deg, p); return [r6(C[0] + q[0]), r6(C[1] + q[1])]; };
/** A rectangle in a wing, in the north wing's frame: x across (left -7.2 to right 7.2), u out from the root, w wide, du long. */
const wr = (x0, u0, w, du) => rect(x0, -AP - u0 - du, w, du);
/** Draw things in the north wing's frame (or the hub's) and turn them into wing k. */
const WING = (k, items) => frame({ at: C, rot: 120 * k }, items);
const HUB = (items) => frame({ at: C }, items);
const BEAR = [0, 120, 240];
const WNAME = ['North wing', 'East wing', 'West wing'];
// the hub: a 38.4 m triangle with its corners cut off: 14.4 m faces where the wings meet it, 12 m glazed faces between them
const hubLocal = [0, 1, 2].flatMap((k) => [turn(120 * k, [-7.2, -AP]), turn(120 * k, [7.2, -AP])]);
const hubPoly = hubLocal.map((p) => S(p));
const wingPoly = (k, len = LEN) => wr(-7.2, 0, WD, len).map((p) => S(p, 120 * k));
// the two stair towers in the north-east and north-west notches, on open bridges 2.4 m wide
const SLOT = [60, 300];
const radial = (b, u0, u1, v0, v1) => [[v0, -u0], [v1, -u0], [v1, -u1], [v0, -u1]].map((p) => S(p, b));
const STAIR_IN = 22.5, STAIR_OUT = 29.7;
const bridgePoly = (b) => radial(b, AQ, STAIR_IN, -1.2, 1.2);
const stairPoly = (b) => radial(b, STAIR_IN, STAIR_OUT, -1.8, 1.8);
/** Where unit point (7.2, 33.6), the middle of a home's root wall, lands for wing k: the middle of that wing's face of the hub. */
function homeAt(k, mirror = null) {
  const rot = 120 * k;
  let m = [1, 0, 0, 1, 0, 0];
  const mx = mirror === 'x' || mirror === 'xy', my = mirror === 'y' || mirror === 'xy';
  const T = (p) => { let q = [mx ? -p[0] : p[0], my ? -p[1] : p[1]]; return turn(rot, q); };
  void m;
  const box = [[0, 0], [WD, 0], [WD, LEN], [0, LEN]].map(T);
  const x0 = Math.min(...box.map((p) => p[0])), y0 = Math.min(...box.map((p) => p[1]));
  const target = S([0, -AP], rot), p = T([7.2, LEN]);
  return [r6(target[0] - p[0] + x0), r6(target[1] - p[1] + y0)];
}
const home = (unitId, k, opts = {}) => place(unitId, { at: homeAt(k, opts.mirror), rot: 120 * k, ...opts });


// ================================================================ the homes
// Every home is a wing 14.4 m wide and 33.6 m long, drawn in its own frame: x across (0 the left flank, 14.4 the right flank, looking
// out along the wing), y along it (0 the tip, 33.6 the root, where the front door meets the hub). 14.4 x 33.6 = 483.84 m2 less an
// outdoor room of 66.24 m2 = 417.60 m2 private, 0.11% under 418.06.
// Three plans, one per wing, because the three wings face three ways (latitude 40.7):
//   north wing (w0)  long sides east and west, tip north: morning sun on one flank, evening on the other, north light at the tip.
//                    Lofts A (the Maker's) and D (step-free): the terrace at the tip, open on three sides behind glass wind screens.
//   east wing (w1)   left flank north-north-east, right flank south-south-west, tip east-south-east: the morning wing.
//                    Lofts E and F: two-storey homes entered from a small entry court at the root, one flight up or one flight down.
//   west wing (w2)   left flank south-south-east (the sunniest wall in the building), tip west-south-west: the evening wing.
//                    Lofts B (the Host's) and C (the Player's): a court cut 4.8 m into the sunny flank, and a glass lantern at the tip.
// The homes in one wing stack: bedrooms over bedrooms, wet rooms over wet rooms, loud rooms over quiet daytime rooms.

const T = (x, y, w, h) => rect(x, y, w, h);
const screens = (w = WD) => [
  // the wind strategy at height: a 1.8 m glass screen on a 0.3 m upstand along every open edge of the terrace, laminated, with a
  // 100 mm gap at the foot; a hedge in a steel trough on the windward corner. Drawn as rails with a label.
  f('guardrail', 0.15, 0.08, { w: w - 0.3, label: 'Glass wind screen 1.8 m' }),
  f('guardrail', 0.08, 0.2, { rot: 90, w: 4.2, label: 'Wind screen' }), f('guardrail', w - 0.16, 0.2, { rot: 90, w: 4.2, label: 'Wind screen' }),
];

// ---------------------------------------------------------------- A: the Maker's loft (north wing, single level)
// Sequence: entry court with a workshop beside it (materials straight in from the lift) -> a short gallery past the bedrooms, lit
// halfway by a window bay -> the great room across the whole tip, with north light on the work table -> the terrace.
const A = (() => {
  const terrace = room('terrace', 'terrace', T(0, 0, 14.4, 4.6), { name: 'Tip terrace', note: 'Open three sides, glass screens' });
  const living = room('living', 'living', T(0, 4.6, 8.4, 9.6), { name: 'Great room', note: 'West and north light, the long view' });
  const kitchen = room('kitchen', 'kitchen', T(8.4, 4.6, 6.0, 9.6), { name: 'Kitchen', note: 'Oven, dishwasher, an island' });
  const bath = room('bath', 'bath', T(0, 14.2, 6.0, 3.0), { name: 'Bathroom and guest WC', note: 'Five steps from the table' });
  const hall = room('hall', 'hall', T(6.0, 14.2, 2.4, 12.0), { name: 'Gallery', note: 'Pinned drawings, a plan chest', protected: true });
  const bed2 = room('bed2', 'bedroom', T(0, 17.2, 6.0, 5.4), { name: 'Second bedroom', note: 'A partner, a friend for a term' });
  const bay = room('bay', 'hall', T(0, 22.6, 6.0, 3.6), { name: 'Window bay', note: 'Window seat on the west', protected: true });
  const bed1 = room('bed1', 'bedroom', T(8.4, 14.2, 6.0, 6.0), { name: 'Bedroom', main: true, note: 'Morning sun' });
  const dress = room('dress', 'dressing', T(8.4, 20.2, 3.0, 3.0), { name: 'Wardrobe' });
  const ens = room('ens', 'bath', T(11.4, 20.2, 3.0, 3.0), { name: 'Shower room' });
  const shop = room('shop', 'workshop', T(8.4, 23.2, 6.0, 10.4), { name: 'Workshop', note: 'Benches under the east windows; dust extract' });
  const store = room('store', 'storage', T(0, 26.2, 4.8, 4.4), { name: 'Materials store', note: 'Sheet goods and a bike' });
  const laundry = room('laundry', 'laundry', T(0, 30.6, 4.8, 3.0), { name: 'Laundry' });
  const ent = room('entry', 'entry', T(4.8, 26.2, 3.6, 7.4), { name: 'Entry court', note: 'Bench, coats, boots', protected: true });
  return unit({
    id: 'A', name: 'A: the Maker’s loft', occupants: 1,
    description: 'For someone who makes things. A 62 m² workshop sits by the front door, so timber and parts come in from the lift without crossing the home; a short gallery lit by a window bay passes two bedrooms; the great room fills the tip with a work table under the north light, and the terrace is open on three sides behind glass wind screens. North wing: morning sun in the bedroom and workshop, evening sun in the great room.',
    outline: T(0, 0, WD, LEN),
    rooms: [terrace, living, kitchen, bath, hall, bed2, bay, bed1, dress, ens, shop, store, laundry, ent],
    doors: [
      entry('entry', { at: [6.6, 33.6], w: 1.1, hinge: 'end' }),
      door('entry', 'hall', { kind: 'opening', w: 2.0, at: [7.2, 26.2] }),
      door('hall', 'bay', { kind: 'opening', w: 2.4, at: [6.0, 24.4] }),
      door('entry', 'store', { kind: 'sliding', w: 1.2, at: [4.8, 28.2] }),
      door('entry', 'laundry', { kind: 'sliding', w: 0.9, at: [4.8, 32.0] }),
      door('entry', 'shop', { kind: 'double', w: 1.6, at: [8.4, 29.6], into: 'shop' }),
      door('hall', 'bath', { w: 0.9, at: [6.0, 15.7], into: 'bath' }),
      door('hall', 'bed2', { w: 0.9, at: [6.0, 18.2], into: 'bed2' }),
      door('hall', 'bed1', { w: 0.9, at: [8.4, 15.0], into: 'bed1', hinge: 'start' }),
      door('bed1', 'dress', { kind: 'sliding', w: 0.9, at: [9.9, 20.2] }),
      door('bed1', 'ens', { kind: 'sliding', w: 0.9, at: [12.9, 20.2] }),
      door('hall', 'living', { kind: 'double', w: 1.8, at: [7.2, 14.2], into: 'living', glazed: true }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 3.6, at: [3.6, 4.6] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [11.4, 4.6] }),
    ],
    windows: [
      win('living', 'W', { full: true }), win('kitchen', 'E', { w: 6.0 }), win('living', 'N', { w: 2.4, at: [7.2, 4.6] }),
      win('bed1', 'E', { w: 3.6 }), win('bed2', 'W', { w: 3.0 }), win('bay', 'W', { w: 2.4 }), win('bath', 'W', { w: 1.2, kind: 'high' }),
      win('ens', 'E', { w: 1.2, kind: 'high' }), win('shop', 'E', { count: 2, w: 3.0 }), win('store', 'W', { w: 1.2, kind: 'high' }), win('laundry', 'W', { w: 1.2, kind: 'high' }),
    ],
    furniture: [
      screens(), f('table.dining6', 1.0, 1.4), f('lounger', 5.6, 1.6, { rot: 90 }), against(terrace, 'S', 'planter', 6.6, { w: 3.6 }), f('hedge', 12.0, 0.4, { w: 2.0 }), f('plant', 13.6, 3.8),
      // great room: a sofa facing the west windows, the long work table under the north light
      f('rug', 1.2, 9.6, { w: 3.6, d: 2.6 }), f('sofa.corner', 0.4, 11.4, { rot: 0 }), f('table.coffee', 1.9, 10.2), f('armchair', 4.4, 9.8, { rot: 250 }),
      f('table.long', 1.6, 5.4, { w: 4.2 }), against(living, 'E', 'bookshelf', 6.4, { w: 2.8 }), f('easel', 6.8, 6.2), f('plant', 0.2, 4.8),
      // kitchen: a run on the bedroom wall, an island facing the table
      kitchenRun(kitchen, 'S', 1.0, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), f('hood', 11.7, 13.7),
      f('island.stools', 9.6, 9.6, { w: 3.0 }), against(kitchen, 'E', 'shelves', 2.6, { w: 1.8 }),
      // gallery and bay: a plan chest of drawings, the window seat
      against(hall, 'W', 'shelves', 4.6, { w: 2.6 }), against(bay, 'W', 'windowseat', 0.9, { w: 1.8 }), against(bay, 'N', 'bookshelf', 0.4, { w: 2.4 }), f('armchair', 3.6, 23.4, { rot: 200 }),
      // bedrooms
      against(bed1, 'E', 'bed.king', 2.0), f('bedside', 13.95, 15.7, { rot: 90 }), f('bedside', 13.95, 18.05, { rot: 90 }), f('armchair', 12.9, 14.4, { rot: 200 }),
      against(dress, 'W', 'wardrobe', 0.3, { w: 2.4 }), against(dress, 'E', 'shelves', 0.4, { w: 2.0 }),
      against(ens, 'S', 'shower.level', 0.2), against(ens, 'E', 'wc', 0.3), against(ens, 'W', 'basin', 1.8),
      against(bed2, 'W', 'bed.double', 1.7), f('bedside', 0.1, 17.4), against(bed2, 'E', 'wardrobe', 3.2, { w: 1.8 }), against(bed2, 'S', 'desk', 2.6),
      against(bath, 'N', 'bath', 0.3), against(bath, 'S', 'wc', 3.4), against(bath, 'S', 'basin', 4.4), f('shower', 2.4, 14.3),
      // workshop: benches under the windows, the saw by the dust extract, a tool wall
      against(shop, 'E', 'workbench', 0.6, { w: 2.4 }), against(shop, 'E', 'workbench', 4.8, { w: 2.4 }), f('tablesaw', 10.0, 29.2), against(shop, 'W', 'toolwall', 2.0, { w: 2.6 }),
      against(shop, 'S', 'shelves', 3.2, { w: 2.4 }), f('lathe', 9.0, 24.0), f('robot', 9.0, 32.6),
      // store, laundry, entry
      against(store, 'W', 'shelves', 0.3, { w: 3.6 }), against(store, 'N', 'shelves', 0.3, { w: 2.4 }), f('bike', 2.2, 28.0, { rot: 90 }),
      against(laundry, 'S', 'washer', 0.3), against(laundry, 'S', 'dryer', 0.95), against(laundry, 'S', 'sink.utility', 1.7),
      against(ent, 'E', 'coats', 0.2, { w: 1.6 }), against(ent, 'W', 'bootbench', 2.9, { w: 1.4 }), against(ent, 'S', 'parcel.hatch', 0.2),
    ],
    notes: [note('Parcels in through the hatch', [5.6, 32.4])],
    routes: [route('saturday', 'A Saturday making a chair', [
      stop([10.8, 17.0], 'Up with the sun in the east window', { time: '07:10' }),
      stop([12.0, 11.0], 'Coffee at the island', { time: '07:30', via: [[8.4, 15.0], [7.2, 15.0], [7.2, 13.0]] }),
      stop([3.6, 6.4], 'Drawings out on the long table, north light', { time: '08:00' }),
      stop([10.4, 28.0], 'Into the workshop by the gallery', { time: '09:00', via: [[7.2, 13.6], [7.2, 26.2], [7.6, 29.6], [8.4, 29.6]] }),
      stop([6.6, 32.4], 'Oak arrives from the robots at the front door', { time: '11:20', via: [[8.4, 29.6]] }),
      stop([4.0, 2.4], 'Supper on the terrace behind the screens', { time: '19:30', via: [[7.2, 26.2], [7.2, 14.2], [3.6, 4.6]] }),
    ])],
    sightlines: [sightline('sink', 'terrace', { name: 'The terrace from the sink' })],
  });
})();

// ---------------------------------------------------------------- D: the Open loft, step-free (north wing, single level)
// The Maker's plan made step-free: the same bedrooms over and under the Maker's bedrooms, a 2.4 m gallery, 0.9 m doors and more,
// level showers, a turning circle in the kitchen, the shower room and the bedroom; the workshop becomes a studio with a long desk wall.
const D = (() => {
  const terrace = room('terrace', 'terrace', T(0, 0, 14.4, 4.6), { name: 'Tip terrace', note: 'Level threshold, glass screens' });
  const living = room('living', 'living', T(0, 4.6, 8.4, 9.6), { name: 'Great room', note: 'Light on three sides' });
  const kitchen = room('kitchen', 'kitchen', T(8.4, 4.6, 6.0, 9.6), { name: 'Kitchen', note: 'Knee space at the sink and hob; side-opening oven' });
  const bath = room('bath', 'bath', T(0, 14.2, 6.0, 3.0), { name: 'Guest bathroom', note: 'Level shower; the WC for the table' });
  const hall = room('hall', 'hall', T(6.0, 14.2, 2.4, 12.0), { name: 'Gallery', note: '2.4 m wide, a seat halfway', protected: true });
  const bed2 = room('bed2', 'bedroom', T(0, 17.2, 6.0, 5.4), { name: 'Second bedroom', note: 'A friend, a partner, an assistant if wanted' });
  const bay = room('bay', 'hall', T(0, 22.6, 6.0, 3.6), { name: 'Window bay', note: 'Room to turn and look out', protected: true });
  const bed1 = room('bed1', 'bedroom', T(8.4, 14.2, 6.0, 6.0), { name: 'Bedroom', main: true, note: '0.9 m clear each side of the bed' });
  const dress = room('dress', 'dressing', T(8.4, 20.2, 2.4, 3.0), { name: 'Wardrobe' });
  const ens = room('ens', 'bath', T(10.8, 20.2, 3.6, 3.0), { name: 'Shower room', note: 'Level shower, turning circle' });
  const studio = room('studio', 'studio', T(8.4, 23.2, 6.0, 10.4), { name: 'Studio', note: 'A desk wall 6 m long, the good chair' });
  const store = room('store', 'storage', T(0, 26.2, 4.8, 4.4), { name: 'Store', note: 'Chair park and charger' });
  const laundry = room('laundry', 'laundry', T(0, 30.6, 4.8, 3.0), { name: 'Laundry', note: 'Machines on a plinth at reach' });
  const ent = room('entry', 'entry', T(4.8, 26.2, 3.6, 7.4), { name: 'Entry court', note: 'A seat, a shelf for keys, room to turn', protected: true });
  return unit({
    id: 'D', name: 'D: the Open loft (step-free)', occupants: 1, accessible: true, stepFree: true,
    description: 'The Maker’s plan made step-free, for anyone who uses a chair or may: level thresholds to the terrace, 0.9 m doors or wider, a 2.4 m gallery, turning circles in the kitchen, shower room and bedroom, a shower room off the bedroom, a chair park and charger by the door. The workshop becomes a studio with a 6 m desk wall. Nothing about it says “old”.',
    outline: T(0, 0, WD, LEN),
    rooms: [terrace, living, kitchen, bath, hall, bed2, bay, bed1, dress, ens, studio, store, laundry, ent],
    doors: [
      entry('entry', { at: [6.6, 33.6], w: 1.1, hinge: 'end' }),
      door('entry', 'hall', { kind: 'opening', w: 2.0, at: [7.2, 26.2] }),
      door('hall', 'bay', { kind: 'opening', w: 2.4, at: [6.0, 24.4] }),
      door('entry', 'store', { kind: 'sliding', w: 1.2, at: [4.8, 28.2] }),
      door('entry', 'laundry', { kind: 'sliding', w: 0.95, at: [4.8, 32.0] }),
      door('entry', 'studio', { kind: 'double', w: 1.6, at: [8.4, 29.6], into: 'studio' }),
      door('hall', 'bath', { kind: 'sliding', w: 0.95, at: [6.0, 15.7] }),
      door('hall', 'bed2', { w: 0.95, at: [6.0, 18.2], into: 'bed2' }),
      door('hall', 'bed1', { w: 0.95, at: [8.4, 15.0], into: 'bed1', hinge: 'start' }),
      door('bed1', 'dress', { kind: 'sliding', w: 0.95, at: [9.6, 20.2] }),
      door('bed1', 'ens', { kind: 'sliding', w: 0.95, at: [12.6, 20.2] }),
      door('hall', 'living', { kind: 'double', w: 1.8, at: [7.2, 14.2], into: 'living', glazed: true }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 3.6, at: [3.6, 4.6] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [11.4, 4.6] }),
    ],
    windows: [
      win('living', 'W', { full: true }), win('kitchen', 'E', { w: 6.0 }), win('living', 'N', { w: 2.4, at: [7.2, 4.6] }),
      win('bed1', 'E', { w: 3.6 }), win('bed2', 'W', { w: 3.0 }), win('bay', 'W', { w: 2.4 }), win('bath', 'W', { w: 1.2, kind: 'high' }),
      win('ens', 'E', { w: 1.2, kind: 'high' }), win('studio', 'E', { count: 2, w: 3.0 }), win('store', 'W', { w: 1.2, kind: 'high' }), win('laundry', 'W', { w: 1.2, kind: 'high' }),
    ],
    furniture: [
      screens(), f('table.dining6', 1.0, 1.4), f('lounger', 5.8, 1.4, { rot: 90 }), against(terrace, 'S', 'herbbed.high', 7.0, { w: 2.4, d: 0.9 }), f('plant', 13.6, 3.8),
      f('rug', 1.2, 9.4, { w: 3.6, d: 2.6 }), f('sofa.3', 0.4, 12.6, { rot: 0 }), f('table.coffee', 1.9, 10.4), f('armchair', 4.8, 9.4, { rot: 250 }), f('tv', 0.2, 6.6, { rot: 270 }),
      f('table.dining6', 4.6, 5.4), against(living, 'E', 'bookshelf', 6.4, { w: 2.8 }), f('turn', 5.6, 10.6),
      kitchenRun(kitchen, 'S', 1.0, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), f('hood', 11.7, 13.7),
      against(kitchen, 'E', 'counter', 1.0, { w: 2.4 }), against(kitchen, 'E', 'cupboard', 3.6, { w: 1.8 }), f('turn', 10.0, 10.0),
      against(hall, 'W', 'bench', 6.2), against(bay, 'W', 'windowseat', 0.9, { w: 1.8 }), f('armchair', 3.4, 23.0, { rot: 200 }),
      against(bed1, 'E', 'bed.king', 2.0), f('bedside', 13.95, 15.5, { rot: 90 }), f('bedside', 13.95, 18.3, { rot: 90 }), f('turn', 8.8, 16.2),
      against(dress, 'W', 'wardrobe', 0.3, { w: 2.4 }),
      f('shower.level', 13.1, 20.4), against(ens, 'S', 'wc', 1.6), against(ens, 'W', 'basin', 0.3), f('turn', 11.0, 20.9), f('grab.rail', 12.3, 22.6),
      against(bed2, 'W', 'bed.double', 1.7), against(bed2, 'E', 'wardrobe', 3.4, { w: 1.6 }),
      f('shower.level', 0.2, 14.3), against(bath, 'S', 'wc', 3.6), against(bath, 'S', 'basin', 4.6), f('turn', 2.0, 14.9),
      against(studio, 'E', 'desk', 0.6), against(studio, 'E', 'desk', 2.4), against(studio, 'E', 'desk', 4.2), against(studio, 'W', 'bookshelf', 1.6, { w: 3.0 }), f('easel', 10.0, 30.6), f('sofa.2', 12.6, 31.0, { rot: 270 }),
      against(store, 'W', 'shelves', 0.3, { w: 3.6 }), against(store, 'N', 'shelves', 0.3, { w: 2.4 }), f('wheelchair', 2.0, 28.4),
      against(laundry, 'S', 'washer', 0.3), against(laundry, 'S', 'dryer', 0.95), against(laundry, 'N', 'cupboard', 2.0, { w: 1.6 }),
      against(ent, 'E', 'coats', 0.2, { w: 1.6 }), against(ent, 'W', 'bench', 2.9, { w: 1.4 }), against(ent, 'S', 'parcel.hatch', 0.2), f('turn', 5.6, 29.6),
    ],
    routes: [route('weekday', 'A weekday without a single step', [
      stop([10.8, 17.0], 'Awake; the chair is beside the bed', { time: '07:30' }),
      stop([12.0, 21.6], 'Shower room, level floor', { time: '07:40', via: [[12.6, 20.2]] }),
      stop([11.4, 11.2], 'Breakfast at the low counter', { time: '08:15', via: [[12.6, 20.2], [9.6, 16.4], [8.4, 15.0], [7.2, 14.2]] }),
      stop([11.4, 28.0], 'Work at the desk wall in the studio', { time: '09:30', via: [[7.2, 14.2], [7.2, 26.2], [7.6, 29.6], [8.4, 29.6]] }),
      stop([6.6, 32.4], 'Out to the lifts and the club floor', { time: '12:30', via: [[8.4, 29.6]] }),
      stop([3.6, 2.2], 'Back for sunset on the terrace', { time: '19:30', via: [[7.2, 26.2], [7.2, 14.2], [3.6, 4.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- the court plan of the west wing (B and C)
// Sequence: an entry court lit from the sunny flank -> a gallery that runs along an open-air court cut into the flank (the gallery's
// windows look into it) -> the kitchen, which opens onto the court -> the glass lantern at the tip, light on three sides at sunset.
// The court is recessed 4.8 m into the building with walls on three sides: in the west wing the open side faces south-south-east,
// so it has sun from mid-morning and is out of the wind (the calmest outdoor room in the building).
function courtRooms({ lanternName, lanternNote, boxType, boxName, boxNote, boxOpts = {}, storeSplit = false }) {
  return {
    lantern: room('lantern', 'living', T(0, 0, 14.4, 9.6), { name: lanternName, note: lanternNote }),
    court: room('court', 'terrace', T(0, 9.6, 4.8, 13.8), { name: 'Sun court', note: 'Cut into the south-south-east flank, out of the wind' }),
    kitchen: room('kitchen', 'kitchen', T(4.8, 9.6, 9.6, 6.0), { name: 'Kitchen', note: 'Glass doors onto the court' }),
    gallery: room('gallery', 'hall', T(4.8, 15.6, 2.4, 10.8), { name: 'Court gallery', note: 'Windows into the court all along', protected: true }),
    bath: room('bath', 'bath', T(7.2, 15.6, 7.2, 2.4), { name: 'Bathroom and guest WC', note: 'Four steps from the kitchen' }),
    bed2: room('bed2', 'bedroom', T(7.2, 18.0, 7.2, 5.4), { name: 'Second bedroom' }),
    bed1: room('bed1', 'bedroom', T(7.2, 23.4, 7.2, 6.0), { name: 'Bedroom', main: true, note: 'Quiet north side' }),
    dress: room('dress', 'dressing', T(7.2, 29.4, 3.6, 4.2), { name: 'Wardrobe' }),
    ens: room('ens', 'bath', T(10.8, 29.4, 3.6, 4.2), { name: 'Shower room' }),
    box: room('box', boxType, T(0, 23.4, 4.8, 3.0), { name: boxName, note: boxNote, ...boxOpts }),
    entry: room('entry', 'entry', storeSplit ? T(2.4, 26.4, 4.8, 7.2) : T(0, 26.4, 7.2, 7.2), { name: 'Entry court', note: storeSplit ? 'Coats, cases, a bench' : 'Lit from the sunny flank', protected: true }),
    ...(storeSplit ? { store: room('store', 'storage', T(0, 26.4, 2.4, 7.2), { name: 'Instrument store', note: 'Cases, amps, a bike' }) } : {}),
  };
}
function courtDoors(R, boxDoor) {
  return [
    entry('entry', { at: [5.6, 33.6], w: 1.1, hinge: 'end' }),
    door('entry', 'gallery', { kind: 'opening', w: 2.0, at: [6.0, 26.4] }),
    door('gallery', 'kitchen', { kind: 'double', w: 1.8, at: [6.0, 15.6], into: 'kitchen', glazed: true }),
    open('lantern', 'kitchen'),
    door('kitchen', 'court', { kind: 'glazed', w: 2.4, at: [4.8, 12.6] }),
    door('lantern', 'court', { kind: 'glazed', w: 2.4, at: [2.4, 9.6] }),
    door('gallery', 'court', { kind: 'glazed', w: 1.0, at: [4.8, 21.6] }),
    door('gallery', 'bath', { w: 0.9, at: [7.2, 16.8], into: 'bath' }),
    door('gallery', 'bed2', { w: 0.9, at: [7.2, 19.0], into: 'bed2' }),
    door('gallery', 'bed1', { w: 0.9, at: [7.2, 24.6], into: 'bed1', hinge: 'start' }),
    door('bed1', 'dress', { kind: 'sliding', w: 0.9, at: [9.0, 29.4] }),
    door('bed1', 'ens', { kind: 'sliding', w: 0.9, at: [12.6, 29.4] }),
    boxDoor,
    ...(R.store ? [door('entry', 'store', { kind: 'sliding', w: 1.2, at: [2.4, 30.0] })] : []),
  ];
}
const courtWindows = (extra = []) => [
  win('lantern', 'N', { full: true }), win('lantern', 'W', { w: 6.0 }), win('lantern', 'E', { w: 6.0 }), win('kitchen', 'E', { w: 3.6 }),
  win('gallery', 'W', { w: 1.2, at: [4.8, 17.4] }), win('gallery', 'W', { w: 1.2, at: [4.8, 19.8] }),
  win('bath', 'E', { w: 1.2, kind: 'high' }), win('bed2', 'E', { w: 3.0 }), win('bed1', 'E', { w: 3.6 }), win('ens', 'E', { w: 1.2, kind: 'high' }), ...extra,
];
const courtFurniture = (R) => [
  // sun court: a table under a pergola, beds of herbs along the sunny edge, a hammock; walls on three sides stop the wind
  f('pergola', 0.6, 10.4, { w: 3.6, d: 3.4 }), f('table.dining4', 1.6, 10.9), array(f('herbbed', 0.3, 15.2, { w: 0.9, d: 2.0 }), { ny: 3, dy: 2.4 }), f('lounger', 2.8, 18.4), f('tree.small', 2.2, 21.4), f('plant', 4.1, 22.7),
  // bedrooms and wet rooms: the same in both lofts, so they stack
  against(R.bath, 'N', 'wc', 1.4), against(R.bath, 'N', 'basin', 2.4), against(R.bath, 'S', 'bath', 3.4),
  against(R.bed2, 'E', 'bed.double', 1.8), f('bedside', 13.95, 19.2, { rot: 90 }), against(R.bed2, 'W', 'wardrobe', 3.0, { w: 2.0 }), against(R.bed2, 'S', 'desk', 2.6),
  against(R.bed1, 'E', 'bed.king', 2.0), f('bedside', 13.95, 24.7, { rot: 90 }), f('bedside', 13.95, 27.5, { rot: 90 }), f('armchair', 8.2, 27.8, { rot: 45 }),
  against(R.dress, 'W', 'wardrobe', 0.6, { w: 3.0 }), against(R.dress, 'E', 'shelves', 0.6, { w: 3.0 }),
  f('shower.level', 13.1, 32.2), against(R.ens, 'E', 'wc', 0.6), against(R.ens, 'W', 'basin', 1.6),
];

// ---------------------------------------------------------------- B: the Host's loft (west wing)
const B = (() => {
  const R = courtRooms({ lanternName: 'The lantern', lanternNote: 'A table for fourteen at sunset', boxType: 'pantry', boxName: 'Larder', boxNote: 'Filled by robots through the hatch' });
  return unit({
    id: 'B', name: 'B: the Host’s loft', occupants: 1,
    description: 'For someone who feeds people. The glass lantern at the tip holds a table for fourteen facing the sunset; a cook’s kitchen with a range and two ovens opens onto a sun court cut into the south-south-east flank, sheltered on three sides, where summer suppers spill out; the larder is filled through a hatch from the landing. West wing: the court has sun from mid-morning, the lantern from noon to sunset.',
    outline: T(0, 0, WD, LEN),
    rooms: Object.values(R),
    doors: courtDoors(R, door('gallery', 'box', { kind: 'sliding', w: 0.9, at: [4.8, 24.9] })),
    windows: courtWindows([win('entry', 'W', { w: 2.4 })]),
    furniture: [
      courtFurniture(R),
      // the lantern: one long table, sofas round the fire at the kitchen end
      f('table.refectory', 3.2, 2.4, { w: 8.0 }), f('sofa.3', 0.6, 7.6, { rot: 0 }), f('sofa.2', 3.6, 6.2, { rot: 90 }), f('table.coffee', 1.2, 6.4), f('stove', 13.4, 7.6, { rot: 90 }), f('plant', 0.3, 0.3), f('plant', 13.7, 0.3), f('piano.upright', 9.4, 7.9, { rot: 180 }),
      // the cook's kitchen: a range and a second oven, a long island with stools, a pass to the lantern
      kitchenRun(R.kitchen, 'E', 1.4, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), against(R.kitchen, 'S', 'range', 4.2), f('hood', 9.0, 15.0),
      f('island.stools', 7.0, 11.4, { w: 3.6 }), against(R.kitchen, 'S', 'counter', 2.4, { w: 1.6 }),
      against(R.box, 'S', 'shelves', 0.3, { w: 4.2 }), against(R.box, 'N', 'shelves', 0.3, { w: 4.2 }), f('fridge', 0.1, 24.5, { rot: 270 }),
      against(R.entry, 'E', 'coats', 0.4, { w: 2.6 }), against(R.entry, 'W', 'bootbench', 1.0, { w: 2.0 }), against(R.entry, 'S', 'cupboard', 0.3, { w: 2.4 }), against(R.entry, 'S', 'parcel.hatch', 3.0), f('bike', 0.6, 29.6),
      against(R.gallery, 'E', 'bookshelf', 6.6, { w: 1.8 }),
    ],
    routes: [route('supper', 'Twelve for supper', [
      stop([4.6, 32.2], 'Twelve coats on the hooks and the bench', { time: '18:30' }),
      stop([9.6, 12.6], 'Everyone ends up round the island', { time: '18:45', via: [[6.0, 26.4], [6.0, 15.6]] }),
      stop([2.4, 13.6], 'Drinks in the sun court, out of the wind', { time: '19:00', via: [[4.8, 12.6]] }),
      stop([7.2, 3.4], 'Supper at the long table as the sun goes', { time: '20:00', via: [[2.4, 9.6]] }),
      stop([8.4, 16.8], 'The guest WC is four steps from the kitchen', { time: '21:30', via: [[6.0, 15.6], [7.2, 16.8]] }),
      stop([5.6, 32.6], 'Out of the door at midnight', { time: '00:10', via: [[6.0, 17.0], [6.0, 26.4]] }),
    ])],
    sightlines: [sightline('sink', 'court', { name: 'The sun court from the sink' })],
  });
})();

// ---------------------------------------------------------------- C: the Player's loft (west wing)
const C2 = (() => {
  const R = courtRooms({
    lanternName: 'Salon', lanternNote: 'A grand piano and thirty friends', boxType: 'studio', boxName: 'Practice box', boxNote: 'Room in a room: drums at midnight',
    boxOpts: { loud: 3, buffer: 'box-in-box: floating floor on isolators, independent walls and lid, a lobby door' }, storeSplit: true,
  });
  return unit({
    id: 'C', name: 'C: the Player’s loft', occupants: 1,
    description: 'For a musician or a gamer. The lantern is a salon with a grand piano on a floating floor and room for thirty; the practice box by the entry is a room within a room, sealed for drums at midnight; an instrument store takes the cases. The court plan of the west wing, with its sun court and gallery.',
    outline: T(0, 0, WD, LEN),
    rooms: Object.values(R),
    doors: courtDoors(R, door('entry', 'box', { w: 0.9, at: [3.6, 26.4], into: 'box' })),
    windows: courtWindows([win('box', 'W', { w: 1.8 }), win('store', 'W', { w: 1.2, kind: 'high' })]),
    furniture: [
      courtFurniture(R),
      f('piano.grand', 9.6, 1.0, { rot: 0 }), f('rug', 2.0, 2.4, { w: 4.2, d: 3.0 }), f('sofa.3', 1.0, 6.6, { rot: 0 }), f('sofa.2', 0.6, 2.6, { rot: 90 }), f('table.coffee', 2.8, 3.8),
      f('armchair', 5.6, 2.4, { rot: 250 }), array(f('chair', 6.4, 5.6), { nx: 5, dx: 0.7 }), against(R.lantern, 'S', 'bookshelf', 10.4, { w: 3.4 }), f('plant', 0.3, 0.3),
      kitchenRun(R.kitchen, 'E', 1.4, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), f('island.stools', 7.0, 11.4, { w: 3.0 }), f('hood', 13.7, 13.3, { rot: 90 }),
      f('drums', 0.4, 24.9), against(R.box, 'N', 'piano.digital', 2.8),
      against(R.store, 'W', 'shelves', 0.4, { w: 4.0 }), against(R.store, 'W', 'shelves', 4.6, { w: 2.2 }),
      against(R.entry, 'E', 'coats', 0.6, { w: 2.0 }), against(R.entry, 'W', 'bench', 1.6, { w: 1.6 }), against(R.entry, 'S', 'parcel.hatch', 0.3),
      against(R.gallery, 'E', 'bookshelf', 6.6, { w: 1.8 }),
    ],
    routes: [route('concert', 'A house concert', [
      stop([4.6, 32.0], 'Cases in from the lift to the instrument store', { time: '16:00' }),
      stop([2.4, 24.8], 'An hour in the practice box', { time: '16:15', via: [[3.6, 26.4]] }),
      stop([11.0, 2.4], 'Thirty friends round the piano in the salon', { time: '20:00', via: [[3.6, 26.4], [6.0, 26.4], [6.0, 15.6], [8.0, 10.6]] }),
      stop([2.6, 12.4], 'The interval in the sun court', { time: '20:45', via: [[2.4, 9.6]] }),
      stop([11.2, 26.4], 'Bed, on the quiet side', { time: '00:30', via: [[4.8, 12.6], [6.0, 15.6], [6.0, 24.6], [7.2, 24.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- the two-storey homes of the east wing (E and F)
// Each pair shares one wing over two floors. Each home has a small entry court at the root, on the floor of its front door (a "pod":
// a 6 x 6 m court and a private stair), and the whole of the wing, less the other home's pod, one flight up (E) or one flight down (F).
// So from the front door: entry court -> stair -> a great room right across the wing (both flanks) -> a cross hall lit from both
// ends -> bedrooms -> the terrace at the tip. The main floor has its own back door onto the landing beside the stair, so nobody on it
// depends on the stair to get out.
//   level L:    E's pod (x 0-7.2 at the root)       and F's main floor
//   level L+1:  E's main floor                       and F's pod (x 7.2-14.4 at the root)
const mainOutline = (podLeft) => (podLeft
  ? [[0, 0], [14.4, 0], [14.4, 33.6], [7.2, 33.6], [7.2, 27.6], [0, 27.6]]      // F's main floor: E's pod takes the left of the root
  : [[0, 0], [14.4, 0], [14.4, 27.6], [7.2, 27.6], [7.2, 33.6], [0, 33.6]]);    // E's main floor: F's pod takes the right of the root
const greatPoly = [[4.8, 13.0], [9.6, 13.0], [9.6, 17.2], [14.4, 17.2], [14.4, 22.8], [0, 22.8], [0, 17.2], [4.8, 17.2]];

// ---------------------------------------------------------------- E: the Mover's loft, a flight up
const E = (() => {
  const podEntry = room('entry', 'entry', T(1.2, 27.6, 6.0, 6.0), { name: 'Entry court', note: 'Wet kit off here; bench and hooks', protected: true });
  const stair0 = room('stair0', 'stair', T(0, 27.6, 1.2, 6.0), { name: 'Stair up', protected: true });
  const terrace = room('terrace', 'terrace', T(0, 0, 14.4, 4.6), { name: 'Tip terrace', note: 'Morning sun; a pull-up bar' });
  const bed2 = room('bed2', 'bedroom', T(0, 4.6, 6.0, 6.0), { name: 'Second bedroom', note: 'A training partner, a friend between flats' });
  const pass = room('pass', 'hall', T(6.0, 4.6, 2.4, 6.0), { name: 'Terrace hall' });
  const bed1 = room('bed1', 'bedroom', T(8.4, 4.6, 6.0, 6.0), { name: 'Bedroom', main: true, note: 'South-south-west and the terrace' });
  const hall = room('hall', 'hall', T(0, 10.6, 14.4, 2.4), { name: 'Cross hall', note: 'Window at each end' });
  const soak = room('soak', 'bath', T(0, 13.0, 4.8, 4.2), { name: 'Soak room', note: 'A deep tub after a long day' });
  const gear = room('gear', 'storage', T(9.6, 13.0, 4.8, 4.2), { name: 'Gear room', note: 'Boards, ropes, two bikes; a floor drain' });
  const living = room('living', 'living', greatPoly, { name: 'Great room', note: 'Sprung floor at one end, light both sides' });
  const dining = room('dining', 'dining', T(0, 22.8, 4.8, 4.8), { name: 'Table', note: 'Eight round it after training' });
  const kitchen = room('kitchen', 'kitchen', T(4.8, 22.8, 9.6, 4.8), { name: 'Kitchen', note: 'Big fridge, bigger blender' });
  const stair1 = room('stair1', 'stair', T(0, 27.6, 1.2, 6.0), { name: 'Stair down', protected: true });
  const arrive = room('arrive', 'hall', T(1.2, 27.6, 3.6, 6.0), { name: 'Top of the stair', note: 'Back door to the landing' });
  const wc = room('wc', 'wc', T(4.8, 27.6, 2.4, 3.0), { name: 'WC' });
  const coats = room('coats', 'storage', T(4.8, 30.6, 2.4, 3.0), { name: 'Coats' });
  return unit({
    id: 'E', name: 'E: the Mover’s loft (two floors, a flight up)', occupants: 1, floorToFloor: 3.6,
    description: 'For a climber, a swimmer, a dancer. The front door opens into an entry court where wet kit comes off; a stair goes up to the whole wing above: a great room right across it with a sprung floor at one end, a gear room with a floor drain, a soak room, two bedrooms and a terrace in the morning sun at the tip. A back door at the top of the stair opens onto the landing above.',
    outline: T(0, 0, WD, LEN),
    levels: [
      level({
        outline: T(0, 27.6, 7.2, 6.0), rooms: [podEntry, stair0],
        doors: [entry('entry', { at: [4.2, 33.6], w: 1.1 }), door('entry', 'stair0', { kind: 'opening', w: 1.2, at: [1.2, 30.0] })],
        furniture: [against(podEntry, 'E', 'bootbench', 1.0, { w: 1.6 }), against(podEntry, 'N', 'coats', 1.0, { w: 2.4 }), against(podEntry, 'N', 'shelves', 3.6, { w: 2.2 }), against(podEntry, 'S', 'parcel.hatch', 4.6), f('plant', 6.6, 31.6)],
        notes: [note('Up to the home', [0.6, 29.0])],
      }),
      level({
        outline: mainOutline(false),
        rooms: [terrace, bed2, pass, bed1, hall, soak, gear, living, dining, kitchen, stair1, arrive, wc, coats],
        doors: [
          door('stair1', 'arrive', { kind: 'opening', w: 1.2, at: [1.2, 30.0] }),
          door('arrive', 'dining', { kind: 'opening', w: 2.4, at: [3.0, 27.6] }),
          open('dining', 'kitchen'), open('dining', 'living'),
          door('arrive', 'wc', { w: 0.8, at: [4.8, 28.8], into: 'wc' }),
          door('arrive', 'coats', { kind: 'sliding', w: 0.9, at: [4.8, 32.0] }),
          door('arrive', 'out', { escape: true, w: 1.0, at: [3.0, 33.6] }),
          open('kitchen', 'living'),
          door('living', 'hall', { kind: 'double', w: 1.8, at: [7.2, 13.0], into: 'hall' }),
          door('hall', 'soak', { w: 0.9, at: [2.4, 13.0], into: 'soak' }),
          door('hall', 'gear', { kind: 'sliding', w: 1.2, at: [12.0, 13.0] }),
          door('hall', 'bed2', { w: 0.9, at: [3.0, 10.6], into: 'bed2' }),
          door('hall', 'bed1', { w: 0.9, at: [11.4, 10.6], into: 'bed1' }),
          door('hall', 'pass', { kind: 'opening', w: 1.8, at: [7.2, 10.6] }),
          door('pass', 'terrace', { kind: 'glazed', w: 1.8, at: [7.2, 4.6] }),
          door('bed1', 'terrace', { kind: 'glazed', w: 2.4, at: [11.4, 4.6] }),
          door('bed2', 'terrace', { kind: 'glazed', w: 1.8, at: [3.0, 4.6] }),
        ],
        windows: [
          win('bed2', 'W', { w: 3.0 }), win('bed1', 'E', { w: 3.6 }), win('hall', 'W', { w: 1.2 }), win('hall', 'E', { w: 1.2 }), win('soak', 'W', { w: 1.8 }),
          win('living', 'W', { w: 4.2, at: [0, 20.0] }), win('living', 'E', { w: 4.2, at: [14.4, 20.0] }), win('dining', 'W', { w: 3.0 }), win('kitchen', 'E', { w: 3.0 }), win('gear', 'E', { w: 1.2, kind: 'high' }),
        ],
        furniture: [
          screens(), f('table.dining4', 9.8, 1.4), f('lounger', 0.6, 1.0, { rot: 90 }), f('lounger', 0.6, 2.2, { rot: 90 }), against(terrace, 'S', 'planter', 11.8, { w: 2.2 }), f('hedge', 4.6, 0.3, { w: 2.0 }),
          against(bed2, 'W', 'bed.double', 2.0), against(bed2, 'S', 'wardrobe', 3.6, { w: 1.8 }), against(bed2, 'E', 'desk', 1.0),
          against(bed1, 'E', 'bed.king', 2.0), f('bedside', 13.95, 6.1, { rot: 90 }), f('bedside', 13.95, 8.45, { rot: 90 }), against(bed1, 'W', 'wardrobe', 1.8, { w: 2.4 }),
          against(pass, 'W', 'bench', 0.4, { w: 1.4 }), against(hall, 'N', 'bookshelf', 3.8, { w: 1.6 }), against(hall, 'N', 'bookshelf', 9.0, { w: 1.6 }),
          against(soak, 'W', 'bath', 1.8), against(soak, 'N', 'basin', 3.0), against(soak, 'S', 'wc', 3.6), f('shower', 0.1, 13.1),
          against(gear, 'W', 'shelves', 0.3, { w: 3.6 }), f('bike', 13.6, 13.2), f('bike', 12.9, 13.2), against(gear, 'S', 'washer', 1.0), against(gear, 'S', 'dryer', 1.65), against(gear, 'S', 'sink.utility', 2.3),
          // great room: a sprung movement floor at the bedroom end, sofa and screen at the kitchen end
          f('mat', 10.2, 17.6, { w: 3.6, d: 1.8 }), f('mirrorwall', 14.2, 17.4, { rot: 90, w: 3.6 }), f('gym.rack', 5.2, 13.3, { rot: 0 }), f('rug', 1.0, 18.4, { w: 3.6, d: 2.6 }),
          f('sofa.3', 0.8, 21.0, { rot: 0 }), f('armchair', 4.6, 18.6, { rot: 270 }), f('table.coffee', 1.6, 19.4), f('plant', 0.2, 17.4), against(living, 'E', 'shelves', 8.4, { w: 1.2 }),
          f('table.dining8', 1.2, 23.4, { rot: 90 }), against(dining, 'W', 'cupboard', 3.4, { w: 1.2 }),
          kitchenRun(kitchen, 'S', 3.6, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), f('hood', 10.9, 27.1), f('island.stools', 7.0, 23.4, { w: 2.6 }), against(kitchen, 'E', 'shelves', 0.4, { w: 1.6 }),
          against(wc, 'N', 'wc', 1.4), against(wc, 'S', 'basin', 0.3), against(coats, 'E', 'shelves', 0.3, { w: 2.4 }), against(arrive, 'E', 'bench', 2.4, { w: 1.4 }),
        ],
        notes: [note('Down to the front door', [0.6, 29.0])],
      }),
    ],
    routes: [route('morning', 'A training morning', [
      stop([4.2, 32.6], 'In from the 6 am swim; wet kit off in the entry court', { time: '06:50', lv: 0 }),
      stop([0.6, 29.0], 'Up the stair', { time: '06:55', lv: 0, via: [[1.2, 30.0]] }),
      stop([0.6, 29.0], 'At the top', { time: '06:56', lv: 1 }),
      stop([9.6, 24.6], 'Breakfast at the big table', { time: '07:05', lv: 1, via: [[3.0, 27.6], [6.0, 25.0]] }),
      stop([11.8, 18.6], 'Stretch on the sprung floor', { time: '07:40', lv: 1 }),
      stop([2.4, 15.0], 'A long soak', { time: '08:00', lv: 1, via: [[7.2, 13.0], [2.4, 12.0], [2.4, 13.0]] }),
      stop([7.2, 2.4], 'Coffee on the terrace in the morning sun', { time: '08:40', lv: 1, via: [[2.4, 12.0], [7.2, 11.6], [7.2, 4.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- F: the Night owl's loft, a flight down
const F = (() => {
  const podEntry = room('entry', 'entry', T(7.2, 27.6, 6.0, 6.0), { name: 'Entry court', note: 'Quiet floor, soft light, a bench', protected: true });
  const stair1 = room('stair1', 'stair', T(13.2, 27.6, 1.2, 6.0), { name: 'Stair down', protected: true });
  const terrace = room('terrace', 'terrace', T(0, 0, 14.4, 4.6), { name: 'Tip terrace', note: 'Breakfast at noon; morning shade by then' });
  const bed1 = room('bed1', 'bedroom', T(0, 4.6, 6.0, 6.0), { name: 'Blackout bedroom', main: true, note: 'Shutters; sleeps till noon' });
  const pass = room('pass', 'hall', T(6.0, 4.6, 2.4, 6.0), { name: 'Terrace hall' });
  const bed2 = room('bed2', 'bedroom', T(8.4, 4.6, 6.0, 4.2), { name: 'Second bedroom', note: 'For the friend who missed the last train' });
  const records = room('records', 'storage', T(8.4, 8.8, 6.0, 1.8), { name: 'Record store', note: 'Ten thousand records' });
  const hall = room('hall', 'hall', T(0, 10.6, 14.4, 2.4), { name: 'Cross hall', note: 'Window at each end' });
  const soak = room('soak', 'bath', T(0, 13.0, 4.8, 3.0), { name: 'Bathroom', note: 'Under the Mover’s soak room' });
  const linen = room('linen', 'storage', T(0, 16.0, 4.8, 1.2), { name: 'Linen' });
  const late = room('late', 'study', T(9.6, 13.0, 4.8, 4.2), { name: 'Late room', note: 'Desk, monitors, a door that shuts' });
  const living = room('living', 'living', greatPoly, { name: 'Great room', note: 'A screen wall and a sofa for six' });
  const dining = room('dining', 'dining', T(9.6, 22.8, 4.8, 4.8), { name: 'Table', note: 'Supper at 1 am' });
  const kitchen = room('kitchen', 'kitchen', T(0, 22.8, 9.6, 4.8), { name: 'Kitchen', note: 'Late kitchen, low lights' });
  const stair0 = room('stair0', 'stair', T(13.2, 27.6, 1.2, 6.0), { name: 'Stair up', protected: true });
  const arrive = room('arrive', 'hall', T(9.6, 27.6, 3.6, 6.0), { name: 'Foot of the stair', note: 'Back door to the landing' });
  const wc = room('wc', 'wc', T(7.2, 27.6, 2.4, 3.0), { name: 'WC' });
  const coats = room('coats', 'storage', T(7.2, 30.6, 2.4, 3.0), { name: 'Store' });
  return unit({
    id: 'F', name: 'F: the Night owl’s loft (two floors, a flight down)', occupants: 1, floorToFloor: 3.6, entryLevel: 1,
    description: 'For someone who lives late: a DJ, a coder, a baker. The front door opens into an entry court; a stair goes down to the whole wing below: a great room across it with a screen wall, a late room with a door that shuts, a blackout bedroom with shutters and a terrace at the tip that is in shade by the time anyone is up. A back door at the foot of the stair opens onto the landing below.',
    outline: T(0, 0, WD, LEN),
    levels: [
      level({
        outline: mainOutline(true),
        rooms: [terrace, bed1, pass, bed2, records, hall, soak, linen, late, living, dining, kitchen, stair0, arrive, wc, coats],
        doors: [
          door('stair0', 'arrive', { kind: 'opening', w: 1.2, at: [13.2, 30.0] }),
          door('arrive', 'dining', { kind: 'opening', w: 2.4, at: [11.4, 27.6] }),
          open('dining', 'kitchen'), open('dining', 'living'),
          door('hall', 'records', { kind: 'sliding', w: 1.2, at: [12.6, 10.6] }),
          door('living', 'linen', { kind: 'sliding', w: 1.2, at: [2.4, 17.2] }),
          door('arrive', 'wc', { w: 0.8, at: [9.6, 28.8], into: 'wc' }),
          door('arrive', 'coats', { kind: 'sliding', w: 0.9, at: [9.6, 32.0] }),
          door('arrive', 'out', { escape: true, w: 1.0, at: [11.4, 33.6] }),
          open('kitchen', 'living'),
          door('living', 'hall', { kind: 'double', w: 1.8, at: [7.2, 13.0], into: 'hall' }),
          door('hall', 'soak', { w: 0.9, at: [2.4, 13.0], into: 'soak' }),
          door('hall', 'late', { w: 0.9, at: [12.0, 13.0], into: 'late' }),
          door('hall', 'bed1', { w: 0.9, at: [3.0, 10.6], into: 'bed1' }),
          door('pass', 'bed2', { w: 0.9, at: [8.4, 6.0], into: 'bed2', hinge: 'start' }),
          door('hall', 'pass', { kind: 'opening', w: 1.8, at: [7.2, 10.6] }),
          door('pass', 'terrace', { kind: 'glazed', w: 1.8, at: [7.2, 4.6] }),
          door('bed1', 'terrace', { kind: 'glazed', w: 1.8, at: [3.0, 4.6] }),
        ],
        windows: [
          win('bed1', 'W', { w: 2.4 }), win('bed2', 'E', { w: 3.0 }), win('hall', 'W', { w: 1.2 }), win('hall', 'E', { w: 1.2 }), win('soak', 'W', { w: 1.2, kind: 'high' }), win('late', 'E', { w: 2.4 }),
          win('living', 'W', { w: 4.2, at: [0, 20.0] }), win('living', 'E', { w: 4.2, at: [14.4, 20.0] }), win('kitchen', 'W', { w: 3.0 }), win('dining', 'E', { w: 3.0 }),
        ],
        furniture: [
          screens(), f('table.dining4', 9.6, 1.4), f('lounger', 1.4, 1.4, { rot: 90 }), against(terrace, 'S', 'planter', 0.6, { w: 1.8 }), f('plant', 13.6, 3.8),
          against(bed1, 'W', 'bed.king', 2.0), f('bedside', 0.05, 6.1, { rot: 270 }), f('bedside', 0.05, 8.45, { rot: 270 }), against(bed1, 'E', 'wardrobe', 1.2, { w: 3.0 }),
          against(bed2, 'E', 'bed.double', 1.1), against(bed2, 'S', 'wardrobe', 0.4, { w: 1.6 }),
          against(pass, 'W', 'bookshelf', 0.4, { w: 2.0 }), against(records, 'S', 'shelves', 0.3, { w: 5.4 }), against(hall, 'N', 'bookshelf', 3.8, { w: 1.6 }),
          against(soak, 'W', 'bath', 0.9), against(soak, 'N', 'basin', 3.0), against(soak, 'S', 'wc', 3.6), against(linen, 'S', 'shelves', 0.3, { w: 4.2 }),
          against(late, 'E', 'desk', 0.3), against(late, 'E', 'desk', 1.9), against(late, 'W', 'shelves', 0.6, { w: 2.4 }), against(late, 'S', 'cupboard', 0.3, { w: 1.2 }), f('armchair', 11.4, 15.0, { rot: 160 }),
          f('screen', 0.1, 18.4, { rot: 270, w: 3.6 }), f('rug', 1.6, 18.4, { w: 3.6, d: 3.0 }), f('sofa.corner', 4.0, 18.0, { rot: 90 }), f('table.coffee', 2.2, 19.6), f('beanbag', 1.2, 21.6),
          against(living, 'E', 'shelves', 8.4, { w: 1.2 }), f('tv', 13.9, 20.0, { rot: 90 }), f('plant', 13.8, 17.4),
          kitchenRun(kitchen, 'S', 1.2, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), f('hood', 3.5, 27.1), f('island.stools', 4.4, 23.4, { w: 2.6 }),
          f('table.dining6', 11.0, 23.4), against(kitchen, 'W', 'shelves', 0.6, { w: 2.4 }), against(dining, 'E', 'cupboard', 3.4, { w: 1.2 }),
          against(wc, 'N', 'wc', 1.4), against(wc, 'S', 'basin', 1.6), against(coats, 'W', 'shelves', 0.3, { w: 2.4 }), against(arrive, 'W', 'bench', 2.4, { w: 1.4 }),
        ],
        notes: [note('Up to the front door', [13.8, 29.0])],
      }),
      level({
        outline: T(7.2, 27.6, 7.2, 6.0), rooms: [podEntry, stair1],
        doors: [entry('entry', { at: [10.2, 33.6], w: 1.1 }), door('entry', 'stair1', { kind: 'opening', w: 1.2, at: [13.2, 30.0] })],
        furniture: [against(podEntry, 'W', 'bench', 1.0, { w: 1.6 }), against(podEntry, 'N', 'coats', 1.0, { w: 2.4 }), against(podEntry, 'S', 'parcel.hatch', 0.4), against(podEntry, 'N', 'cupboard', 3.8, { w: 1.4 })],
        notes: [note('Down to the home', [13.8, 29.0])],
      }),
    ],
    routes: [route('night', 'A night owl’s day', [
      stop([10.2, 32.6], 'Home from the set at four', { time: '04:10', lv: 1 }),
      stop([13.8, 29.0], 'Down the stair', { time: '04:11', lv: 1, via: [[13.2, 30.0]] }),
      stop([13.8, 29.0], 'At the foot', { time: '04:12', lv: 0 }),
      stop([3.0, 7.6], 'Shutters down in the blackout bedroom', { time: '04:30', lv: 0, via: [[11.4, 27.6], [7.2, 22.0], [7.2, 13.0], [3.0, 11.8], [3.0, 10.6]] }),
      stop([9.6, 1.6], 'Breakfast on the terrace at noon', { time: '12:10', lv: 0, via: [[3.0, 4.6]] }),
      stop([12.0, 15.4], 'Work in the late room till dawn', { time: '22:00', lv: 0, via: [[7.2, 4.6], [7.2, 11.8], [12.0, 11.8], [12.0, 13.0]] }),
    ])],
  });
})();

// ================================================================ the hub, the stair towers, the cores
// In the hub's own frame (w0 up, centre at the origin). The lift block stands just north of the centre:
//   lifts  four passenger cars (1.6 x 1.4 m), doors facing the north landing; one is the evacuation lift (standby power, lobby)
//   sky    two passenger cars, doors facing south: the express to the open rooms of the roots and the sky top; it passes the homes
//   goods  a goods car (1.4 x 2.4 m) for moves and the robots, doors east
//   riser  water, power, extract and the refuse chute
const CORE = { x0: -4.2, x1: 4.2, y0: -6.6, y1: -1.8 };
const faceX = (y, side) => side * (7.2 + (y + AP) * (6 / (AP + turn(120, [-7.2, -AP])[1]))); // the x of the NE (side 1) or NW (-1) face at height y
const NE = (y) => [r6(faceX(y, 1)), y];
const W1 = (y) => [r6(6 + (AQ - y) * (7.2 / (AQ - turn(120, [-7.2, -AP])[1]))), y];     // the w1 face (south-east of the hub) at height y
const hubNorth = [[-7.2, -AP], [7.2, -AP], NE(-6.6), [-NE(-6.6)[0], -6.6]];
const hubEast = [[4.2, -6.6], NE(-6.6), NE(-1.8), [4.2, -1.8]];
const hubWest = hubEast.map(([x, y]) => [-x, y]).reverse();
const V1 = turn(120, [-7.2, -AP]); // (13.2, -0.69): the corner between the NE face and the w1 face
const hubSouth = (cut) => [[-NE(-1.8)[0], -1.8], NE(-1.8), V1, [6, AQ], ...cut, [-6, AQ], [-V1[0], V1[1]]];
// on floors of homes the middle of the south face is the floor's guest room: 6 x 4.58 m, the low sun in its window
const SPARE = rect(-3, 7.2, 6, r6(AQ - 7.2));
const southCut = [[3, AQ], [3, 7.2], [-3, 7.2], [-3, AQ]];
const cores = [
  ...HUB([
    core('lifts', 'lift', rect(-4.2, -6.6, 8.4, 1.8), { name: 'Lifts', cars: 4, car: 'large', use: 'passenger', evac: true }),
    core('sky', 'lift', rect(-2.1, -4.8, 4.2, 1.8), { name: 'Sky lifts', cars: 2, car: 'large', use: 'passenger' }),
    core('goods', 'lift', rect(2.1, -4.8, 2.1, 3.0), { name: 'Goods and robot lift', use: 'goods', car: 'goods' }),
    core('riser', 'riser', rect(-4.2, -4.8, 2.1, 3.0), { name: 'Riser and chute' }),
  ]),
  core('stairNE', 'stair', stairPoly(60), { name: 'North-east stair', lobby: true, gap: true }),
  core('stairNW', 'stair', stairPoly(300), { name: 'North-west stair', lobby: true, gap: true }),
];
const towerPlate = [hubPoly, wingPoly(0), wingPoly(1), wingPoly(2), bridgePoly(60), bridgePoly(300)];
const bridges = [
  space('bridgeNE', 'bridge', bridgePoly(60), { name: 'Bridge', open: true, label: false }),
  space('bridgeNW', 'bridge', bridgePoly(300), { name: 'Bridge', open: true, label: false }),
];
const bridgeDoors = (sp) => [
  door(sp, 'bridgeNE', { kind: 'glazed', w: 1.6, at: S([10.2, -5.889]) }), door(sp, 'bridgeNW', { kind: 'glazed', w: 1.6, at: S([-10.2, -5.889]) }),
  door('bridgeNE', 'stairNE', { w: 1.2, at: S(turn(60, [0, -STAIR_IN])) }), door('bridgeNW', 'stairNW', { w: 1.2, at: S(turn(300, [0, -STAIR_IN])) }),
];

// ---------------------------------------------------------------- authoring helpers in the north wing's frame
const Y = (u) => r6(-AP - u);                                           // the y of a point u metres out along the wing
const sp = (id, type, x0, u0, w, du, opts = {}) => space(id, type, wr(x0, u0, w, du), opts);
const dr = (a, b, x, u, opts = {}) => door(a, b, { at: [x, Y(u)], ...opts });
const wn = (id, side, u, w = 2.4, opts = {}) => win(id, side, { at: [side === 'W' ? -7.2 : side === 'E' ? 7.2 : u, side === 'N' ? Y(opts.tip ?? 0) : Y(u)], w, ...opts });
/** Windows every 4.8 m down both flanks of a wing room from u0 to u1 (and across its tip, when it has one). */
function flankWindows(id, u0, u1, { sides = ['W', 'E'], w = 2.4, bay = 4.8, tip = null } = {}) {
  const out = [];
  for (const side of sides) for (let u = u0 + bay / 2; u < u1 - 0.6; u += bay) out.push(wn(id, side, u, Math.min(w, (u1 - u0) - 0.6)));
  if (tip != null) out.push(win(id, 'N', { at: [0, Y(tip)], w: 12.0 }));
  return out;
}
/** Furniture in a wing by (x across, u along): the piece covers x to x + its width and u to u + its depth (its root-side edge at u). */
const Fu = (kind, x, u, opts = {}) => {
  const L = FURNITURE[kind] || { w: 1, d: 1 }, rot = ((opts.rot || 0) % 360 + 360) % 360;
  const w = opts.w ?? L.w, d = opts.d ?? L.d, dd = rot === 90 || rot === 270 ? w : d;
  return f(kind, x, Y(u + dd), opts);
};

// ---------------------------------------------------------------- the hub on each kind of floor
// The landing is drawn as five pieces round the lift block (a space may be several polygons that share an edge).
const recess = rect(-2.1, -3.0, 4.2, 1.2);                               // in front of the sky lifts' doors
const landingParts = (cut) => [hubNorth, hubEast, hubWest, recess, hubSouth(cut)];
const liftDoors = (sid, { lifts = true, sky = false, goods = true } = {}) => HUB([
  ...(lifts ? [-3.15, -1.05, 1.05, 3.15].map((x) => door(sid, 'lifts', { kind: 'sliding', w: 1.1, at: [x, -6.6] })) : []),
  ...(sky ? [-1.05, 1.05].map((x) => door(sid, 'sky', { kind: 'sliding', w: 1.1, at: [x, -3.0] })) : []),
  ...(goods ? [door(sid, 'goods', { kind: 'sliding', w: 1.4, at: [4.2, -3.3] })] : []),
]);
// daylight on the landing: the two glazed faces either side of the bridges and the south face either side of the middle room
const landingWindows = (sid, { south = true } = {}) => HUB([
  win(sid, { facing: 60 }, { at: NE(-9.2), w: 2.4 }), win(sid, { facing: 300 }, { at: [-NE(-9.2)[0], -9.2], w: 2.4 }),
  win(sid, { facing: 60 }, { at: NE(-2.6), w: 1.2 }), win(sid, { facing: 300 }, { at: [-NE(-2.6)[0], -2.6], w: 1.2 }),
  ...(south ? [win(sid, 'S', { at: [4.5, AQ], w: 2.4 }), win(sid, 'S', { at: [-4.5, AQ], w: 2.4 })] : []),
]);
const bridgeBench = (b) => { const c = S(turn(b, [-0.75, -17.0])); return f('bench', r6(c[0] - 0.8), r6(c[1] - 0.225), { rot: b - 90 }); };
const landingFurniture = () => [bridgeBench(60), bridgeBench(300), ...HUB([
  f('bench', -1.6, -9.6), f('plant', 6.2, -10.6), f('plant', -6.7, -10.6),
  f('robot.dock', 5.0, -3.6, { rot: 90 }), f('bench', 5.2, 4.0, { rot: 300 }), f('bench', -6.6, 4.0, { rot: 60 }), f('plant', 2.4, 3.0),
])];

// ================================================================ floors of homes
// Five neighbourhoods of 24 homes, nine levels each: four floors of homes, the club floor, four floors of homes. Homes come in pairs
// of floors because of the two-storey homes of the east wing, so the floors are drawn by their place in the neighbourhood: the same
// position in every neighbourhood is one floor type (levels 5 + p, 14 + p, ... 41 + p). Low floors of a pair carry A, B and the
// lower halves of E and F; high floors carry D, C and the upper halves.
const NB = [
  { id: 'makers', name: 'The Makers', short: 'Makers', who: 'builders, fixers, coders and robot-tinkerers' },
  { id: 'players', name: 'The Players', short: 'Players', who: 'musicians, gamers, film people' },
  { id: 'movers', name: 'The Movers', short: 'Movers', who: 'climbers, swimmers, dancers' },
  { id: 'hosts', name: 'The Cooks and hosts', short: 'Cooks and hosts', who: 'people who feed people' },
  { id: 'growers', name: 'The Growers and the quiet', short: 'Growers', who: 'gardeners, readers, early risers' },
];
const BASE_TOP = 4, FIRST = 5, PERIOD = 9, CLUB_AT = 4;
const clubLevel = (n) => FIRST + PERIOD * n + CLUB_AT;
const POS = [0, 1, 2, 3, 5, 6, 7, 8];
const posName = ['four floors below the club', 'three floors below the club', 'two floors below the club', 'just below the club', '', 'just above the club', 'two floors above the club', 'three floors above the club', 'four floors above the club'];
function homeFloor(p) {
  const low = p % 2 === 0 ? p !== 6 && p !== 8 : p === 5 || p === 7; // positions 0, 2, 5, 7 are the lower floor of a pair
  const lv = FIRST + p, levels = [lv, lv + PERIOD * 4];
  const list = Array.from({ length: 5 }, (_, n) => lv + PERIOD * n).join(', ');
  return floor({
    id: `homes-${p}`, name: `Homes ${low ? '(lower of a pair)' : '(upper of a pair)'}, ${posName[p]}`, levels, every: PERIOD, height: 3.6, access: 'residents',
    description: `Levels ${list}: one in each neighbourhood. Three front doors on a landing lit from the north-east, north-west and south; the guest room on the south face belongs to the three homes of this floor. ${low ? 'The Maker’s loft in the north wing, the Host’s in the west wing, and in the east wing the entry court of a Mover’s loft (its home is a flight up) beside the main floor of a Night owl’s (whose door is a flight up).' : 'The step-free Open loft in the north wing, the Player’s in the west wing, and in the east wing the main floor of a Mover’s loft beside the entry court of a Night owl’s.'}`,
    units: low ? [
      home('A', 0, { label: 'North: Maker’s' }), home('E', 1, { part: 0, label: 'East: Mover’s entry' }), home('F', 1, { part: 0, label: 'East: Night owl’s home' }), home('B', 2, { label: 'West: Host’s' }),
    ] : [
      home('D', 0, { label: 'North: Open (step-free)' }), home('E', 1, { part: 1, label: 'East: Mover’s home' }), home('F', 1, { part: 1, label: 'East: Night owl’s entry' }), home('C', 2, { label: 'West: Player’s' }),
    ],
    spaces: [
      ...HUB([
        space('landing', 'landing', landingParts(southCut), { name: 'Landing', note: 'Three doors, light from three sides' }),
        space('spare', 'guestsuite', SPARE, { name: 'Spare room', note: 'The floor’s guest room: a bed, a shower, the low sun', host: 'The three homes of the floor', access: 'residents', serves: 'building', use: 'guest' }),
      ]),
      ...bridges,
    ],
    doors: [...liftDoors('landing'), ...bridgeDoors('landing'), ...HUB([door('landing', 'spare', { w: 0.9, at: [-1.6, 7.2], into: 'spare' })])],
    windows: [...landingWindows('landing'), ...HUB([win('spare', 'S', { w: 4.2 })])],
    furniture: [
      landingFurniture(),
      HUB([f('bed.double', -2.6, 9.5, { rot: 270 }), f('bedside', -2.75, 9.05), f('shower.level', 1.6, 10.3), f('wc', 2.5, 7.3), f('basin', 1.7, 7.3), f('wardrobe', -0.6, 7.25, { w: 1.2 }), f('armchair', 0.2, 9.6, { rot: 180 })]),
    ],
  });
}
const homeFloors = POS.map(homeFloor);

// ================================================================ club floors (levels 9, 18, 27, 36, 45)
// One wing is the neighbourhood's own (residents' rooms, re-fitted by its yearly vote), two wings are open rooms for the
// neighbourhood outside, and the tip of each wing is a sky garden: a loggia 14.4 x 4.6 m open on three sides behind glass screens,
// under the floor above. The residents' rooms are sized for 24 people at the programme's HIGH demand (docs: trefoil.md).
// Residents' wing, in the north wing's frame: a spine 1.8 m wide from the landing to the sky garden, rooms either side.
const CLUB_H = 4.8;
const LOGGIA_U = 29.0;
const loggia = (k, access, name, note) => WING(k, [sp(`loggia${k}`, 'roofgarden', -7.2, LOGGIA_U, 14.4, LEN - LOGGIA_U, { name, note: note || 'Glass screens on three sides; under the floor above', covered: true, planting: 0.3 })]);
const loggiaFurniture = (k) => WING(k, [
  f('guardrail', -7.05, Y(LEN) + 0.08, { w: 14.1, label: 'Glass wind screen 1.8 m' }), f('guardrail', -7.12, Y(LEN) + 0.2, { rot: 90, w: 4.2 }), f('guardrail', 7.04, Y(LEN) + 0.2, { rot: 90, w: 4.2 }),
  f('table.round', -5.2, Y(LEN) + 1.0), f('planter', 1.2, Y(LEN) + 0.4, { w: 3.6 }), f('bench.park', 2.0, Y(LOGGIA_U) - 0.8), f('tree.small', 4.8, Y(LEN) + 1.6),
]);
function residentsWing(k, n, N) {
  const id = (s) => `${s}${k}`, xL = -7.2, xS = -1.2, xR = 0.6, wL = 6.0, wR = 6.6;
  const sp = (i, t, x0, u0, w, du, o = {}) => space(i, t, wr(x0, u0, w, du), t === 'corridor' || t === 'store' ? o : { access: 'residents', ...o });
  const R = {
    spine: sp(id('spine'), 'corridor', xS, 0, 1.8, LOGGIA_U, { name: 'Club spine', label: false }),
    table: sp(id('table'), 'dininghall', xL, 0, wL, 6.0, { name: N.table || 'The Table', note: N.tableNote || 'Twenty-four on a Sunday', serves: 'neighbourhood' }),
    kitchen: sp(id('kitchen'), 'sharedkitchen', xL, 6.0, wL, 6.0, { name: 'Club kitchen', note: N.kitchenNote || 'Range, two ovens, a long bench', serves: 'neighbourhood' }),
    lounge: sp(id('lounge'), 'lounge', xL, 12.0, wL, 3.0, { name: N.lounge || 'Fire room', serves: 'neighbourhood' }),
    library: sp(id('library'), 'library', xL, 15.0, wL, 4.0, { name: N.library || 'Reading room', serves: 'neighbourhood' }),
    cowork: sp(id('cowork'), 'cowork', xL, 19.0, wL, 4.0, { name: N.cowork || 'Workroom', note: 'Four desks, a door that shuts', serves: 'neighbourhood' }),
    quiet: sp(id('quiet'), 'lounge', xL, 23.0, wL, 3.0, { name: N.quiet || 'Quiet room', note: 'No screens, no talk', use: 'quiet', serves: 'neighbourhood' }),
    laundry: sp(id('laundry'), 'sharedlaundry', xL, 26.0, wL, 2.4, { name: 'Laundry', note: 'Two pairs; the robots fold', serves: 'neighbourhood' }),
    lstore: sp(id('lstore'), 'store', xL, 28.4, wL, 0.6, { name: 'Linen cupboard', label: false }),
    club: sp(id('club'), 'hallroom', xR, 0, wR, 10.8, { name: N.club || 'Club room', note: N.clubNote || 'Parties, meetings, the yearly vote', serves: 'neighbourhood', occupancy: 48 }),
    shop: sp(id('shop'), 'makerspace', xR, 10.8, wR, 8.2, { name: N.shop || 'Workshop', note: N.shopNote || 'Benches, a saw, the tool wall', serves: 'neighbourhood' }),
    gym: sp(id('gym'), 'gym', xR, 19.0, wR, 4.6, { name: N.gym || 'Gym', serves: 'neighbourhood' }),
    games: sp(id('games'), 'lounge', xR, 23.6, wR, 3.6, { name: N.games || 'Games room', use: 'games', serves: 'neighbourhood' }),
    rstore: sp(id('rstore'), 'store', xR, 27.2, wR, 1.8, { name: 'Club store', note: 'Chairs, the projector' }),
  };
  const doors = [
    dr(id('spine'), id('table'), xS, 3.0, { w: 1.0 }), dr(id('spine'), id('kitchen'), xS, 9.0, { w: 1.0 }), dr(id('spine'), id('lounge'), xS, 13.5, { kind: 'opening', w: 1.6 }),
    dr(id('spine'), id('library'), xS, 17.0, { w: 1.0 }), dr(id('spine'), id('cowork'), xS, 21.0, { w: 1.0 }), dr(id('spine'), id('quiet'), xS, 24.5, { w: 1.0 }), dr(id('spine'), id('laundry'), xS, 27.2, { kind: 'sliding', w: 1.2 }), dr(id('laundry'), id('lstore'), -2.4, 28.4, { kind: 'sliding', w: 1.2 }),
    dr(id('spine'), id('club'), xR, 5.4, { kind: 'double', w: 1.6 }), dr(id('spine'), id('shop'), xR, 14.9, { kind: 'double', w: 1.6 }), dr(id('spine'), id('gym'), xR, 21.3, { w: 1.0 }), dr(id('spine'), id('games'), xR, 25.4, { w: 1.0 }), dr(id('spine'), id('rstore'), xR, 28.1, { kind: 'sliding', w: 1.2 }),
    dr(id('table'), id('kitchen'), -4.2, 6.0, { kind: 'opening', w: 2.4 }),
    dr(id('spine'), `loggia${k}`, -0.3, LOGGIA_U, { kind: 'glazed', w: 1.4 }),
  ];
  const windows = [
    ...flankWindows(id('table'), 0, 6, { sides: ['W'] }), ...flankWindows(id('kitchen'), 6, 12, { sides: ['W'] }), wn(id('lounge'), 'W', 13.5, 2.0), wn(id('library'), 'W', 17.0, 2.4),
    wn(id('cowork'), 'W', 21.0, 2.4), wn(id('quiet'), 'W', 24.5, 2.0), wn(id('laundry'), 'W', 27.2, 1.2, { kind: 'high' }),
    ...flankWindows(id('club'), 0, 10.8, { sides: ['E'] }), ...flankWindows(id('shop'), 10.8, 19.0, { sides: ['E'] }), wn(id('gym'), 'E', 21.3, 3.0), wn(id('games'), 'E', 25.4, 2.4),
  ];
  const sh = (key) => R[key].parts[0];
  const furniture = [
    Fu('table.long', -6.4, 1.2, { w: 3.6, rot: 90 }), f('plant', -6.9, Y(0.6)), Fu('stool', -3.6, 1.0),
    kitchenRun({ shape: sh('kitchen') }, 'W', 1.0, { w: 3.6, sink: 0.6, hob: 2.6, fridge: 'start', oven: true, dishwasher: true }), Fu('island.stools', -4.6, 8.4, { w: 2.2, rot: 90 }),
    f('sofa.2', -6.0, Y(14.6)), f('hearth', -7.1, Y(14.6), { rot: 270 }), f('armchair', -3.2, Y(14.3), { rot: 200 }),
    against({ shape: sh('library') }, 'N', 'bookshelf', 0.4, { w: 5.2 }), f('table.round', -5.0, Y(17.8), { w: 1.8, d: 1.8 }),
    against({ shape: sh('cowork') }, 'W', 'desk', 0.3), against({ shape: sh('cowork') }, 'W', 'desk', 2.0), Fu('desk', -4.2, 21.1, { rot: 90 }),
    f('armchair', -6.6, Y(25.6), { rot: 300 }), f('armchair', -4.4, Y(25.6), { rot: 60 }), f('rug', -6.4, Y(25.2), { w: 2.4, d: 1.6 }),
    against({ shape: sh('laundry') }, 'N', 'washer', 0.4), against({ shape: sh('laundry') }, 'N', 'dryer', 1.05), against({ shape: sh('laundry') }, 'N', 'washer', 1.7), against({ shape: sh('laundry') }, 'N', 'dryer', 2.35),
    // club room: a screen at the far end for films and the vote, sofas, a piano by the door
    f('screen', 1.6, Y(10.8), { w: 4.0 }), Fu('sofa.3', 2.0, 4.6, { rot: 90 }), Fu('sofa.3', 5.6, 4.6, { rot: 270 }), Fu('table.coffee', 3.4, 5.2), Fu('piano.upright', 6.1, 1.4, { rot: 90 }),
    against({ shape: sh('shop') }, 'E', 'workbench', 0.6, { w: 2.4 }), against({ shape: sh('shop') }, 'E', 'workbench', 4.2, { w: 2.4 }), against({ shape: sh('shop') }, 'S', 'toolwall', 0.6, { w: 3.0 }), Fu('tablesaw', 2.0, 14.8),
    Fu('gym.rack', 5.2, 19.6), Fu('treadmill', 2.4, 21.6, { rot: 90 }), Fu('gym.bike', 6.2, 21.8), Fu('mat', 2.0, 19.4, { w: 1.8, d: 0.65 }),
    Fu('pingpong', 2.2, 24.6, { rot: 90 }), Fu('armchair', 6.0, 24.0, { rot: 270 }),
    against({ shape: sh('rstore') }, 'N', 'shelves', 0.4, { w: 3.6 }), against({ shape: sh('lstore') }, 'N', 'shelves', 0.4, { w: 3.4, d: 0.4, noAccess: true }),
  ];
  return { spaces: WING(k, Object.values(R)), doors: WING(k, doors), windows: WING(k, windows), furniture: WING(k, furniture), ids: Object.fromEntries(Object.keys(R).map((q) => [q, id(q)])) };
}


// ================================================================ the open rooms (phase H6)
// HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance". Every open room is one of two kinds, and declares which:
//   DEM  a whole standard venue of the city's services model, from the block's list (venues the city needs at least once in every
//        five-minute walk): the primary school, the community hall and workshop, the quiet hall, the corner grocer, four restaurants.
//        Their catchments are the model's; none is declared here.
//   VEN  a long-tail venue from the catalogue (src/data/venues-abundance.js), sized for what it holds (lanes, benches, seats, domes).
//        No catchment and no use is claimed for these: the city builds more shared room than today's habits would fill.
// Where things go. Heavy, hot, hazardous and thumping venues (the chemistry lab, the pottery, the jeweller's benches, the roastery, the
// brewery, the skate bowl, the boxing gym, the roller rink, the batting cages, the film stage) are in the roots, which have no homes
// above or below them, or in the outer ends of the level 4 arms, which run on beyond the tower; all of them have the goods lift or the
// street. The club floors, over and under homes behind box-in-box floors, take light labs, studios and games (nothing above low
// hazard, nothing that needs a buffer floor). The sky top takes the stars, the studios, the tables and, on its own floating slab with
// no homes above or below, the courts.
const DEM = (venue, count, o = {}) => ({ access: 'open', basis: 'demand', venue, count, ...o });
const VEN = (venue, capacity, o = {}) => ({ access: 'open', basis: 'abundance', venue, capacity, ...o });
const LB = LEN + ROOT;                                                  // 55.2 m: the arms of the roots, hub face to tip
const TIP_U = LB - 4.8;                                                 // where each arm's own stair starts
// a waiver with its reason, on the floors that hold long-tail halls and courts (the programme asks a separate store of them)
const STORE_WHY = "Long-tail venues are drawn at the catalogue's size, whose fixed area already holds each venue's stores, changing and plant (src/data/venues-abundance.js: fixed is 'the support area that does not grow with capacity'); the community hall's store is inside the city model's standard 1,000 m2. No second store is drawn beside them.";                                                         // four whole restaurants: the café here and three rooms up top
const CW = 1.5;                                                         // a corridor down one flank of a wing of small venues
/** A rectangle in a wing from (x0, u0) to (x1, u1). */
const box = (x0, u0, x1, u1) => wr(x0, u0, r6(x1 - x0), r6(u1 - u0));
/** A polygon in a wing from [x, u] points. */
const pts = (list) => list.map(([x, u]) => [r6(x), Y(u)]);
/** The room at the end of an arm wraps round the arm's stair: a U from u0 to the tip. */
const tipShape = (u0, x0 = -7.2, x1 = 7.2) => pts([[x0, u0], [x1, u0], [x1, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [x0, LB]]);
const NOTCH = 4.8 * 4.8;
/**
 * Share u0..u1 among rooms in proportion to their standard areas, so that every room is drawn at the same ratio to its standard;
 * `notch` m2 (the arm's stair) come off the last room. Returns [[ua, ub], ...], cut to 0.1 m.
 */
function split(u0, u1, width, weights, notch = 0) {
  const k = (width * (u1 - u0) - notch) / weights.reduce((a, b) => a + b, 0), out = [];
  let u = u0;
  weights.forEach((wt, i) => { const ub = i === weights.length - 1 ? u1 : Math.round((u + (k * wt) / width) * 10) / 10; out.push([r6(u), r6(ub)]); u = ub; });
  return out;
}
/**
 * Rooms in wing k, drawn in the north wing's frame and turned into place.
 *   { id, type, name, note, at: [x0, u0, x1, u1] | poly: [[x, u], ...] (then main: the rectangle the furniture is set out in), opts,
 *     win: the flanks to glaze where the room touches them (default both; false for none), wins: explicit windows,
 *     tip: the u of a glazed tip, cs: the flank its corridor runs down, furnish: (R) => [...] with R = { sh, x0, u0, x1, u1, w, len, cs, far } }
 */
function wingRooms(k, rooms, doors = []) {
  const spaces = [], furniture = [], windows = [];
  for (const r of rooms) {
    const [x0, u0, x1, u1] = r.main || r.at;
    spaces.push(space(r.id, r.type, r.poly ? pts(r.poly) : r.shape || box(...r.at), { name: r.name, note: r.note, ...(r.opts || {}) }));
    const R = { sh: box(x0, u0, x1, u1), x0, u0, x1, u1, w: r6(x1 - x0), len: r6(u1 - u0), cs: r.cs || null, far: r.cs === 'W' ? 'E' : 'W', near: r.cs || 'E' };
    if (r.furnish) furniture.push(r.furnish(R));
    if (r.wins) windows.push(...r.wins);
    else if (r.win !== false) {
      const sides = (r.win || ['W', 'E']).filter((s) => (s === 'W' && x0 <= -7.2 + 1e-6) || (s === 'E' && x1 >= 7.2 - 1e-6));
      if (sides.length) windows.push(...flankWindows(r.id, u0, u1, { sides, w: 3.0 }));
    }
    if (r.tip != null) windows.push(...(r.tipWin || [win(r.id, 'N', { at: [r6((x0 + x1) / 2), Y(r.tip)], w: Math.min(12, r6(x1 - x0 - 1.2)) })]));
  }
  return { spaces: WING(k, spaces), furniture: WING(k, furniture), windows: WING(k, windows), doors: WING(k, doors) };
}
/**
 * A wing of venues in a row from the landing (u = 0) to `end`: LOGGIA_U where a sky garden lies beyond (loggia: true), or LEN, a glazed
 * tip. With `corridor: 'W' | 'E'` a 1.5 m corridor runs down that flank from the landing to the end and every room opens
 * off it (no one walks through a lab to reach a studio); without, the rooms open one into the next.
 * rooms: [{ id, type, name, note, std (the venue's standard area: it shares out the length), opts, furnish }]
 */
function venueWing(k, { rooms, end, corridor = null, loggia = end === LOGGIA_U }) {
  const glazed = !loggia, cid = `corr${k}`;
  const x0 = corridor === 'W' ? -7.2 + CW : -7.2, x1 = corridor === 'E' ? 7.2 - CW : 7.2, cx = corridor === 'W' ? -7.2 + CW / 2 : 7.2 - CW / 2;
  const segs = split(0, end, x1 - x0, rooms.map((r) => r.std));
  const list = rooms.map((r, i) => ({ ...r, at: [x0, segs[i][0], x1, segs[i][1]], cs: corridor, tip: glazed && i === rooms.length - 1 ? end : null, tipWin: r.tipWin }));
  const doors = [];
  if (corridor) {
    const ex = corridor === 'W' ? x0 : x1;
    list.forEach((r) => {
      const [a, b] = [r.at[1], r.at[3]], two = (r.opts?.occupancy || 0) > 49 && b - a > 5;
      for (const u of r.doorsU ? r.doorsU.map((q) => (q < 0 ? b + q : a + q)) : two ? [a + 1.4, b - 1.4] : [(a + b) / 2]) doors.push(dr(cid, r.id, ex, r6(u), { w: 1.0, into: r.id }));
    });
    if (loggia) doors.push(dr(cid, `loggia${k}`, cx, end, { kind: 'glazed', w: 1.2 }));
    list.unshift({ id: cid, type: 'corridor', name: 'Corridor', at: [corridor === 'W' ? -7.2 : 7.2 - CW, 0, corridor === 'W' ? -7.2 + CW : 7.2, end], opts: { label: false }, win: [corridor], furnish: (R) => [against(R.sh, corridor, 'bench', 6.0, { w: 1.4 })], tip: glazed ? end : null, tipWin: glazed ? [win(cid, 'N', { at: [cx, Y(end)], w: 0.9 })] : null });
  } else {
    for (let i = 0; i + 1 < list.length; i++) doors.push(dr(list[i].id, list[i + 1].id, list[i].doorX ?? 0, segs[i][1], { kind: 'double', w: 1.8 }));
    if (loggia) doors.push(dr(list[list.length - 1].id, `loggia${k}`, 0, end, { kind: 'glazed', w: 2.4 }));
  }
  const out = wingRooms(k, list, doors);
  out.hubDoor = (hub) => corridor
    ? door(hub, cid, { w: 1.2, at: S([cx, -AP], 120 * k), into: cid })
    : door(hub, list[0].id, { kind: 'double', w: 1.8, at: S([0, -AP], 120 * k), into: list[0].id });
  return out;
}
const merge = (...parts) => ({ spaces: parts.flatMap((q) => q.spaces || []), doors: parts.flatMap((q) => q.doors || []), windows: parts.flatMap((q) => q.windows || []), furniture: parts.flatMap((q) => q.furniture || []) });
// toilets in the middle of the south face on every floor of shared rooms (where the guest room is on floors of homes)
const hubToilets = (n = 4) => ({
  spaces: HUB([space('wc', 'toilets', SPARE, { name: 'Toilets', note: `${n} WCs and an accessible WC` })]),
  doors: HUB([door('landing', 'wc', { w: 1.0, at: [0.3, 7.2], into: 'wc' })]),
  windows: HUB([win('wc', 'S', { w: 3.0, kind: 'high' })]),
  furniture: HUB([against(SPARE, 'W', 'wc.accessible', 0.15), against(SPARE, 'S', 'wc.row', 2.2, { w: 0.9 * Math.min(n, 4) }), against(SPARE, 'N', 'basin', 4.3), against(SPARE, 'N', 'basin', 5.0), against(SPARE, 'E', 'nappy', 1.5)]),
});
// ---------------------------------------------------------------- furniture for the venues, so that a visitor can read each one
// Each takes R: the room's rectangle in the north wing's frame (x across, u along: the root wall is 'S', the tip wall 'N'), its corridor
// flank (cs, where the doors are) and the far flank (far). Pieces stand clear of the corridor wall and of the doors.
const named = (items, label) => [items].flat(Infinity).map((it, i) => (i === 0 ? { ...it, label } : it));
/** A grid of one piece over the room, or over a slice of it from a to b metres from its root wall (b < 0: back from the tip). */
const GF = (R, kind, o = {}, a = 0, b = null, xa = null, xb = null) => {
  const x0 = xa ?? (R.cs === 'W' ? R.x0 + 1.2 : R.x0), x1 = xb ?? (R.cs === 'E' ? R.x1 - 1.2 : R.x1);
  const u0 = R.u0 + a, u1 = b == null ? R.u1 : b < 0 ? R.u1 + b : R.u0 + b;
  return gridFill(box(x0, u0, x1, u1), kind, { margin: 0.9, ...o });
};
const FX = {
  // ---- making
  bikeShop: (R) => [against(R.sh, 'W', 'workbench', 0.8, { w: 2.4, label: 'Truing bench' }), against(R.sh, 'W', 'workbench', 3.4, { w: 2.4 }), against(R.sh, 'E', 'toolwall', 1.2, { w: 3.0 }), against(R.sh, 'E', 'shelves', 4.8, { w: 2.4 }),
    named(GF(R, 'bike', { rot: 90, dx: 2.6, dy: 1.6, max: 8 }, 1.2, -1.2, R.x0 + 3.2, R.x1 - 2.0), 'Work stands')],
  droneCage: (R) => [Fu('court.multi', R.x0 + 0.6, R.u0 + 0.6, { w: 6.4, d: R.len - 1.2, label: 'Flight cage, netted' }), Fu('court.multi', R.x1 - 7.0, R.u0 + 0.6, { w: 6.4, d: R.len - 1.2, label: 'Robot cage' }), Fu('robot', R.x1 - 4.0, R.u0 + 2.0)],
  fabLab: (R) => [named(GF(R, 'printer', { dx: 2.2, dy: 1.9, max: 6 }, 1.2, R.len * 0.45), '3D printers'), named(Fu('lathe', R.x1 - 2.6, R.u1 - 2.4), 'Laser cutter'), named(Fu('tablesaw', R.x1 - 2.4, R.u1 - 5.6), 'CNC router'),
    against(R.sh, R.far, 'workbench', 1.0, { w: 2.4 }), against(R.sh, 'N', 'toolwall', 1.0, { w: 3.0 }), named(Fu('lathe', R.x0 + 2.4, R.u1 - 2.4), 'Vinyl and milling')],
  electronics: (R) => [named(GF(R, 'workbench', { dx: 3.2, dy: 2.0 }), 'Soldering benches'), against(R.sh, R.far === 'W' ? 'W' : 'E', 'shelves', 0.6, { w: 3.0 })],
  textile: (R) => [named(GF(R, 'loom', { dx: 2.2, dy: 2.0, max: 12 }, 0, R.len * 0.6), 'Looms'), named(GF(R, 'sewing', { dx: 2.0, dy: 1.8 }, R.len * 0.6), 'Sewing machines')],
  printShop: (R) => [named(GF(R, 'printer', { dx: 2.4, dy: 2.0, max: 8 }, 0, R.len * 0.6), 'Presses: letterpress and riso'), put(R.sh, 'table.long', { fx: 0.55, fy: 0.2, w: 4.2 }), against(R.sh, R.far, 'shelves', 0.6, { w: 3.0, label: 'Type cases' })],
  bindery: (R) => [named(GF(R, 'workbench', { dx: 3.0, dy: 1.8 }), 'Binding benches'), against(R.sh, R.far, 'shelves', 0.4, { w: 2.4 })],
  leather: (R) => [named(GF(R, 'workbench', { dx: 3.0, dy: 2.0 }), 'Cutting benches'), named(against(R.sh, R.far, 'sewing', 0.6), 'Walking-foot machine')],
  railway: (R) => [named(GF(R, 'table.long', { w: 7.0, d: 2.6, dx: 8.2, dy: 3.8, max: 3, margin: 1.2 }), 'Layout')],
  materials: (R) => [named(Fu('lathe', R.x0 + 1.0, R.u0 + 1.2), 'Tensile tester'), named(Fu('weights', R.x0 + 4.2, R.u0 + 1.2), 'Drop tower'), named(Fu('tablesaw', R.x1 - 2.4, R.u0 + 1.4), 'Specimen saw'), against(R.sh, 'W', 'workbench', 1.0, { w: 2.4 }), against(R.sh, 'E', 'shelves', 3.6, { w: 1.8 })],
  chem: (R) => [named(GF(R, 'workbench', { w: 3.0, dx: 3.4, dy: 2.4 }, 1.6, -0.6, R.x0, R.x1 - 1.0), 'Lab benches'), named(against(R.sh, 'E', 'cupboard', 1.2, { w: 1.5 }), 'Fume cupboards'), against(R.sh, 'E', 'cupboard', 4.2, { w: 1.5 }), against(R.sh, 'E', 'cupboard', 7.2, { w: 1.5 }), named(against(R.sh, 'S', 'sink', 1.2), 'Eyewash and sink')],
  pottery: (R) => [named(GF(R, 'wheel', { dx: 1.6, dy: 1.6, max: 12 }, 1.2, R.len * 0.45, R.x0 + 0.8, R.x1 - 0.6), 'Wheels'), named(Fu('kiln', R.x1 - 1.4, R.u1 - 1.4), 'Kiln, 0.5 m off the walls'), Fu('kiln', R.x1 - 3.0, R.u1 - 1.4), put(R.sh, 'table.long', { fx: 0.4, fy: 0.3, w: 3.6 }), against(R.sh, 'W', 'sink.utility', 1.0)],
  jeweller: (R) => [named(GF(R, 'workbench', { dx: 2.4, dy: 1.6, w: 1.6 }, 0.6, -0.6, R.x0 + 0.4, R.x1 - 0.4), 'Jeweller’s benches, a torch each')],
  roastery: (R) => [named(Fu('oven.deck', R.x0 + 1.4, R.u0 + 1.2), 'Roaster'), Fu('oven.deck', R.x0 + 1.4, R.u0 + 3.4), against(R.sh, 'E', 'counter', 1.0, { w: 2.4, label: 'Cupping' }), against(R.sh, 'E', 'shelves', 4.0, { w: 1.8, label: 'Green beans' })],
  brewery: (R) => [named(GF(R, 'raintank', { dx: 2.6, dy: 2.6, max: 8 }, 1.4, -1.2, R.x0 + 1.0, R.x0 + 8.0), 'Fermenters'), named(Fu('hottub', R.x1 - 3.4, R.u0 + 1.4), 'Mash tun and kettle'), against(R.sh, 'E', 'counter', 6.0, { w: 2.4 }), against(R.sh, 'E', 'shelves', 9.0, { w: 2.4 })],
  // ---- science
  physics: (R) => [named(GF(R, 'workbench', { w: 3.0, dx: 3.6, dy: 2.2 }), 'Optical benches'), named(against(R.sh, R.far, 'cupboard', 0.6, { w: 1.8 }), 'Lasers, lenses')],
  bio: (R) => [named(GF(R, 'workbench', { w: 3.0, dx: 3.6, dy: 2.2 }, 0, -2.0), 'Lab benches'), named(against(R.sh, 'N', 'cupboard', 1.0, { w: 1.8 }), 'Safety cabinet'), against(R.sh, 'N', 'sink', 4.0)],
  microscopy: (R) => [named(GF(R, 'desk', { dx: 2.0, dy: 2.2 }), 'Microscopes')],
  aquariumLab: (R) => [named(GF(R, 'counter', { rot: 90, dx: 2.2, dy: 3.0 }), 'Tank racks'), against(R.sh, 'N', 'sink.utility', 1.0)],
  hydroponics: (R) => [named(GF(R, 'growbed.standing', { dx: 1.8, dy: 3.2 }), 'Grow racks under lights')],
  aquaponics: (R) => [named(GF(R, 'hottub', { dx: 3.4, dy: 3.0, max: 8 }), 'Fish tank and bed')],
  mushroom: (R) => [named(GF(R, 'shelves', { rot: 90, dx: 1.6, dy: 2.6 }), 'Racks: oyster, shiitake')],
  seeds: (R) => [named(against(R.sh, R.far, 'cupboard', 0.4, { w: Math.min(4.2, R.len - 0.8) }), 'Seed cabinets'), against(R.sh, 'N', 'cupboard', 1.4, { w: 6.0 }), put(R.sh, 'table.long', { fx: 0.5, fy: 0.62, w: 3.6 })],
  potting: (R) => [named(GF(R, 'workbench', { dx: 2.8, dy: 1.8 }), 'Potting benches'), against(R.sh, 'N', 'sink.utility', 1.0)],
  radio: (R) => [named(GF(R, 'desk', { dx: 2.0, dy: 2.0, max: 8 }), 'Operating positions')],
  planetarium: (R) => [named(put(R.sh, 'table.round', { fx: 0.5, fy: 0.5, w: 1.2, d: 1.2 }), 'Star projector'), ...[0, 1, 2].map((i) => Fu('seats', R.x0 + 0.9 + i * 0.0, R.u0 + 0.6 + i * 0, { w: 0, d: 0 })).slice(0, 0),
    Fu('seats', (R.x0 + R.x1) / 2 - 4.0, R.u0 + 0.6, { w: 8.0, d: 1.6, label: 'Reclining seats under the dome' }), Fu('seats', (R.x0 + R.x1) / 2 - 4.0, R.u1 - 2.2, { w: 8.0, d: 1.6, rot: 180 }),
    Fu('seats', R.x0 + 0.4, R.u0 + 2.6, { w: 1.6, d: 1.6, rot: 90 }), Fu('seats', R.x1 - 2.0, R.u0 + 2.6, { w: 1.6, d: 1.6, rot: 270 })],
  observatory: (R) => [named(Fu('table.round', R.x0 + 0.8, R.u0 + 1.0, { w: 3.4, d: 3.4 }), 'Reflector'), named(Fu('table.round', R.x1 - 4.2, R.u0 + 1.0, { w: 3.4, d: 3.4 }), 'Solar dome')],
  weather: (R) => [named(against(R.sh, 'S', 'desk', 1.0), 'Logger'), against(R.sh, 'S', 'shelves', 3.6, { w: 1.8 }), named(Fu('raintank', R.x1 - 2.4, R.u1 - 2.4, { w: 1.2, d: 1.2 }), 'Rain gauge')],
  // ---- play and sport
  boxing: (R) => [named(Fu('court.multi', R.x0 + 0.8, R.u0 + 2.0, { w: 6.1, d: 6.1 }), 'Ring'), named(Fu('court.multi', R.x1 - 6.9, R.u0 + 2.0, { w: 6.1, d: 6.1 }), 'Ring'), named(GF(R, 'weights', { dx: 3.0, dy: 2.4, max: 4 }, 10.0, -1.0), 'Bags and weights'), against(R.sh, 'W', 'lockers', 0.6, { w: 2.4 })],
  rink: (R) => [named(Fu('court.multi', R.x0 + 1.2, R.u0 + 1.6, { w: R.w - 2.4, d: R.len - 3.2 }), 'Rink: 80 skaters'), against(R.sh, 'S', 'lockers', 9.0, { w: 2.4 }), against(R.sh, 'S', 'bench', 12.0)],
  boulder: (R) => [named(against(R.sh, 'W', 'climbing.wall', 1.0, { w: R.len - 2.0 }), 'Bouldering wall 4.5 m'), against(R.sh, 'E', 'climbing.wall', 1.0, { w: R.len - 2.0 }), named(Fu('mat', R.x0 + 1.4, R.u0 + 2.0, { w: R.w - 2.8, d: R.len - 4.0 }), 'Crash mats')],
  tableTennis: (R) => [named(GF(R, 'pingpong', { dx: 5.0, dy: 7.0, max: 6, margin: 1.6 }), 'Table')],
  miniGolf: (R) => [named(Fu('path', R.x0 + 1.2, R.u0 + 1.2, { w: R.w - 2.4, d: 1.5 }), 'Hole 1'), Fu('path', R.x0 + 1.2, R.u0 + 5.0, { w: R.w - 4.0, d: 1.5 }), Fu('water.play', R.x0 + 1.6, R.u0 + 8.4, { w: 4.0, d: 3.0, label: 'The pond hole' }),
    Fu('hill', R.x1 - 6.6, R.u0 + 8.4, { w: 5.0, d: 4.0, label: 'The volcano' }), Fu('path', R.x0 + 1.2, R.u1 - 4.0, { w: R.w - 2.4, d: 1.5, label: 'Hole 18' })],
  batting: (R) => [...[0, 1, 2, 3].map((i) => Fu('court.multi', R.x0 + 1.6 + i * 3.2, R.u0 + 0.6, { w: 3.0, d: R.len - 1.2, ...(i === 0 ? { label: 'Net lane' } : {}) })), named(Fu('robot', R.x0 + 2.8, R.u1 - 1.4), 'Bowling machine')],
  dojo: (R) => [named(Fu('court.multi', R.x0 + 0.4, R.u0 + 1.4, { w: 13.6, d: 14.0 }), 'Contest area'), named(Fu('court.multi', R.x0 + 0.4, R.u0 + 16.2, { w: 13.6, d: 14.0 }), 'Contest area')],
  fencing: (R) => [...[0, 1, 2, 3].map((i) => Fu('court.multi', R.x0 + 1.4 + i * 2.6, R.u0 + 0.2, { w: 1.8, d: Math.min(14.0, R.len - 0.4), ...(i === 0 ? { label: 'Piste' } : {}) })), against(R.sh, R.far, 'lockers', 0.6, { w: 2.4 })],
  golf: (R) => [...[0, 1, 2, 3].map((i) => Fu('screen', R.x0 + 0.4 + i * 3.1, R.u1 - 0.4, { w: 2.9, ...(i === 0 ? { label: 'Impact screen' } : {}) })), ...[0, 1, 2, 3].map((i) => Fu('mat', R.x0 + 1.0 + i * 3.1, R.u1 - 5.2, { w: 1.5, d: 1.5 }))],
  billiards: (R) => [named(GF(R, 'pooltable', { dx: 5.6, dy: 4.4, max: 8, margin: 1.4 }), 'Table')],
  boards: (R) => [named(GF(R, 'table.dining4', { dx: 2.6, dy: 2.8, max: 24 }), 'Game tables'), against(R.sh, R.far, 'bookshelf', 0.6, { w: 3.6, label: 'Six hundred games' })],
  escape: (R) => [...[0.25, 0.75].flatMap((fx) => [0.25, 0.75].map((fy, j) => put(R.sh, 'set.table', { fx, fy, ...(fx === 0.25 && j === 0 ? { label: 'Four rooms, four puzzles' } : {}) }))), Fu('set.flat', (R.x0 + R.x1) / 2 - 1.2, (R.u0 + R.u1) / 2, { rot: 0 }), Fu('set.door', (R.x0 + R.x1) / 2 + 1.6, (R.u0 + R.u1) / 2)],
  vr: (R) => [named(Fu('court.multi', R.x0 + 1.4, R.u0 + 1.4, { w: Math.min(R.w - 2.4, 10), d: R.len - 2.8 }), 'Free-roam floor'), against(R.sh, 'N', 'lockers', 0.6, { w: 2.4, label: 'Headsets' })],
  esports: (R) => [named(GF(R, 'desk', { dx: 1.7, dy: 2.4, max: 40 }), 'Stations'), against(R.sh, 'N', 'screen', 'c', { w: 5.0, label: 'Big screen' })],
  racing: (R) => [named(GF(R, 'desk', { rot: 180, dx: 2.0, dy: 2.4, max: 16 }), 'Racing rigs')],
  archery: (R) => [...Array.from({ length: 12 }, (_, i) => Fu('easel', R.x0 + 0.3 + i * ((R.w - 1.3) / 11), R.u1 - 1.2, { ...(i === 0 ? { label: 'Targets at 18 m' } : {}) })), named(Fu('path', R.x0 + 0.4, R.u0 + 5.0, { w: R.w - 0.8, d: 0.6 }), 'Shooting line'), against(R.sh, 'S', 'bench', 1.0), against(R.sh, 'S', 'bench', 11.0), against(R.sh, 'E', 'lockers', R.len - 4.0, { w: 2.4 })],
  spin: (R) => [named(GF(R, 'gym.bike', { dx: 1.5, dy: 2.2, max: 30 }), 'Bikes and rowers')],
  padel: (R) => [named(Fu('court.multi', R.x0 + 2.2, R.u0 + 2.0, { w: 10.0, d: 20.0 }), '20 x 10 m, glass walls')],
  squash: (R) => [...[0, 1].flatMap((j) => [0, 1].map((i) => Fu('court.multi', R.x0 + 0.4 + i * 7.0, R.u0 + 0.4 + j * 10.6, { w: 6.4, d: 9.75, ...(i === 0 && j === 0 ? { label: 'Squash court' } : {}) })))],
  trampoline: (R) => [named(GF(R, 'trampoline', { dx: 3.6, dy: 3.6, max: 12 }), 'Trampolines')],
  // ---- arts
  blackBox: (R) => [Fu('seats.bank', R.x0 + 0.8, R.u0 + 1.0, { w: 6.0, d: 7.0, rot: 180, label: 'Movable risers' }), Fu('seats.bank', R.x1 - 6.8, R.u0 + 1.0, { w: 6.0, d: 7.0, rot: 180 }),
    named(Fu('stage', R.x0 + 1.2, R.u0 + 10.0, { w: R.w - 2.4, d: R.len - 13.0 }), 'The floor: any shape, any way round'), Fu('set.flat', R.x0 + 1.4, R.u1 - 1.0), Fu('set.flat', R.x1 - 3.8, R.u1 - 1.0)],
  foyer: (R) => [named(against(R.sh, 'W', 'bar.counter', 2.0), 'Bar'), Fu('table.cafe', R.x0 + 3.6, R.u0 + 2.0), Fu('table.cafe', R.x0 + 5.4, R.u0 + 2.0)],
  filmStage: (R) => [named(Fu('stage', R.x0 + 1.0, R.u0 + 0.8, { w: R.w - 2.0, d: R.len - 1.6 }), 'Sound stage'), named(Fu('screen', R.x0 + 0.4, R.u1 - 0.6, { w: 5.0 }), 'Cyclorama'),
    Fu('set.bed', R.x0 + 2.0, R.u0 + 1.6), Fu('set.table', R.x0 + 5.0, R.u0 + 1.6), Fu('set.door', R.x1 - 4.0, R.u0 + 1.6)],
  cinema: (R) => [named(against(R.sh, 'S', 'wc.row', R.w - 2.9), 'WCs'), ...Array.from({ length: Math.max(1, Math.floor((R.len - 5.4) / 1.1)) }, (_, i) => Fu('seats', R.x0 + 1.6, R.u0 + 2.4 + i * 1.1, { w: R.w - 2.8, d: 1.0, rot: 180, ...(i === 0 ? { label: 'Raked seats' } : {}) })), named(against(R.sh, 'N', 'screen', 'c', { w: Math.min(9.0, R.w - 3.0) }), 'Screen')],
  choir: (R) => [named(GF(R, 'chair', { dx: 0.7, dy: 1.4, max: 80, margin: 1.4 }, 0, -3.4), 'Chairs for 80'), named(Fu('piano.grand', (R.x0 + R.x1) / 2 - 0.75, R.u1 - 2.8), 'Grand piano')],
  drama: (R) => [named(against(R.sh, R.far, 'mirrorwall', 0.6, { w: Math.min(6, R.len - 1.2) }), 'Mirror'), Fu('set.door', R.x0 + 2.8, R.u0 + 2.0), Fu('set.table', R.x0 + 5.0, R.u0 + 3.6), against(R.sh, 'N', 'costume.rail', 1.0)],
  puppet: (R) => [named(Fu('stage', (R.x0 + R.x1) / 2 - 2.5, R.u1 - 3.4, { w: 5.0, d: 3.0 }), 'Puppet booth'), named(Fu('seats', R.x0 + 1.6, R.u0 + 1.0, { w: R.w - 2.8, d: 3.6, rot: 180 }), 'Benches for eighty'), Fu('seats', R.x0 + 1.6, R.u0 + 4.8, { w: R.w - 2.8, d: 2.4, rot: 180 })],
  practice: (R) => [named(GF(R, 'piano.upright', { dx: 2.4, dy: 2.4, max: 12 }), 'Twelve booths, a piano in each'), ...GF(R, 'cubicle.partition', { rot: 90, dx: 2.4, dy: 2.4, max: 10 }).slice(0, 0)],
  podcast: (R) => [named(GF(R, 'desk', { dx: 2.2, dy: 2.0, max: 8 }), 'Booths')],
  recording: (R) => [named(against(R.sh, 'N', 'drums', 1.6), 'Live room'), against(R.sh, 'N', 'piano.digital', 4.2), named(against(R.sh, 'E', 'desk', 0.8, { w: 2.4 }), 'Control room desk')],
  bandRooms: (R) => [named(GF(R, 'drums', { dx: 3.2, dy: 3.0, max: 8 }), 'Eight band rooms, boxes in a box')],
  listening: (R) => [named(GF(R, 'armchair', { dx: 1.4, dy: 1.5, max: 24, margin: 1.4 }, 0, -1.6), 'Armchairs'), named(against(R.sh, 'N', 'tv', 'c', { w: 3.0 }), 'Speakers')],
  painting: (R) => [named(GF(R, 'easel', { dx: 1.7, dy: 1.7, max: 30, margin: 1.2 }), 'Easels'), against(R.sh, 'N', 'sink.utility', 1.0)],
  darkroom: (R) => [named(against(R.sh, R.far, 'counter', 0.6, { w: Math.min(4.8, R.len - 1.2) }), 'Enlargers'), named(against(R.sh, 'N', 'sink.utility', 1.0), 'Wet bench')],
  gallery: (R) => [...[0.3, 0.7].map((fy, i) => put(R.sh, 'screen', { fx: 0.5, fy, w: 8.0, ...(i === 0 ? { label: 'Hanging walls' } : {}) })), put(R.sh, 'bench', { fx: 0.5, fy: 0.5 }), put(R.sh, 'bench', { fx: 0.5, fy: 0.12 })],
  dance: (R) => [named(against(R.sh, R.far, 'mirrorwall', 0.6, { w: Math.min(10, R.len - 1.2) }), 'Mirror wall'), against(R.sh, R.far, 'barre', 1.0, { w: Math.min(8, R.len - 2.0), gap: 0.3 }), Fu('piano.upright', (R.x0 + R.x1) / 2, R.u0 + 0.6, { rot: 180 })],
  // ---- food
  testKitchen: (R) => [kitchenRun({ shape: R.sh }, R.far, 0.8, { w: Math.min(6.0, R.len - 1.6), sink: 0.6, hob: 3.0, fridge: 'start', oven: true, dishwasher: true }), named(GF(R, 'island', { dx: 3.2, dy: 2.4, max: 6 }, 0.6, -0.6, R.x0 + (R.cs === 'W' ? 1.4 : 1.4), R.x1 - 1.6), 'Cooking islands')],
  supper: (R) => [named(GF(R, 'table.rest4', { dx: 2.4, dy: 2.8, max: 15, margin: 1.2 }), 'Supper tables'), against(R.sh, 'S', 'bar.counter', R.cs === 'W' ? R.w - 4.6 : 0.6)],
  teaHouse: (R) => [named(GF(R, 'rug', { dx: 3.0, dy: 2.4, max: 6, margin: 1.0 }), 'Tatami and low tables'), named(against(R.sh, 'S', 'counter', R.cs === 'W' ? R.w - 3.0 : 0.6, { w: 2.4 }), 'Tea counter')],
  bakery: (R) => [named(against(R.sh, 'W', 'oven.deck', 0.8), 'Deck ovens'), against(R.sh, 'W', 'oven.deck', 2.8), named(GF(R, 'island', { dx: 3.0, dy: 2.4, max: 4 }, 0.4, -0.2, R.x0 + 2.4, R.x1 - 0.8), 'Benches')],
  foodLine: (R) => [named(GF(R, 'counter', { w: 3.0, dx: 3.6, dy: 2.4, max: 8 }, 0, -2.2), 'Production lines'), named(against(R.sh, 'N', 'oven.deck', 1.0), 'Ovens and kettles'), against(R.sh, 'N', 'oven.deck', 3.2)],
  ferment: (R) => [named(against(R.sh, R.far, 'shelves', 0.6, { w: Math.min(5.4, R.len - 1.2) }), 'Crocks and jars'), named(GF(R, 'island', { dx: 3.0, dy: 2.0, max: 4 }, 0.2, -0.2, null, R.cs === 'E' ? R.x1 - 1.4 : R.x1 - 1.2), 'Stations')],
  cellar: (R) => [named(GF(R, 'shelves', { rot: 90, dx: 1.6, dy: 2.4 }, 0, R.len * 0.5), 'Racks'), named(put(R.sh, 'table.long', { fx: 0.55, fy: 0.22, w: 4.2 }), 'Tasting table')],
  karaoke: (R) => [...[0.2, 0.5, 0.8].map((fy, i) => put(R.sh, 'sofa.3', { fx: 0.4, fy, ...(i === 0 ? { label: 'Eight rooms' } : {}) })), ...[0.2, 0.5, 0.8].map((fy) => put(R.sh, 'tv', { fx: 0.85, fy, rot: 90 }))],
  // ---- quiet
  reading: (R) => [named(GF(R, 'table.long', { dx: 4.4, dy: 3.0, margin: 1.2 }), 'Reading tables'), against(R.sh, R.far, 'bookshelf', 0.6, { w: Math.min(6, R.len - 1.2) })],
  writing: (R) => [named(GF(R, 'desk', { dx: 1.8, dy: 2.3, max: 20 }), 'Carrels')],
  chapel: (R) => [named(GF(R, 'bench', { dx: 2.2, dy: 1.3, max: 20, margin: 1.4 }, 0, -2.0), 'Benches'), put(R.sh, 'plant', { fx: 0.5, fy: 0.1 })],
  nap: (R) => [named(GF(R, 'bed.single', { dx: 1.5, dy: 2.6, max: 16 }), 'Pods')],
  float: (R) => [...[0, 1, 2, 3].map((i) => against(R.sh, 'N', 'bath', 0.8 + i * 3.0, { w: 1.3, d: 2.4, ...(i === 0 ? { label: 'Float tanks' } : {}) })), ...[0, 1, 2].map((i) => against(R.sh, 'N', 'shower', 2.3 + i * 3.0))],
  quietHall: (R) => [named(GF(R, 'mat', { w: 0.8, d: 0.8, dx: 1.6, dy: 1.6, max: 120, margin: 2.4 }, 2.0, -4.0), 'Cushions'), Fu('fountain', -1.0, R.u1 - 3.2), against(R.sh, 'S', 'shelves', 1.0, { w: 3.6, label: 'Shoes off' })],
  // ---- nature
  tropical: (R) => [named(Fu('tree', R.x0 + 0.6, R.u0 + 0.6), 'Cacao and vanilla'), Fu('tree', R.x0 + 5.0, R.u0 + 4.4), named(Fu('herbbed', R.x1 - 2.0, R.u0 + 0.6), 'Benches of orchids'), Fu('bench.park', R.x1 - 4.4, R.u1 - 1.2)],
  honey: (R) => [named(against(R.sh, 'W', 'counter', 0.8, { w: 2.4 }), 'Extractors'), against(R.sh, 'E', 'shelves', 1.2, { w: 2.4, label: 'Jars' }), against(R.sh, 'N', 'sink.utility', 1.0)],
  // ---- the model's venues
  cafe: (R) => [named(against(R.sh, 'S', 'bar.counter', 8.6, { w: 4.4 }), 'Counter'), named(GF(R, 'table.cafe', { dx: 2.4, dy: 2.4, max: 24 }, 3.0, -1.0), 'Café tables'), Fu('sofa.3', R.x0 + 0.2, R.u1 - 3.2, { rot: 90 })],
  grocer: (R) => [named(GF(R, 'shelves', { w: 6.0, d: 1.0, rot: 90, dx: 2.8, dy: 7.6 }, 1.6, -3.0, R.x0 + 1.2, R.x1 - 2.0), 'Aisles'), named(against(R.sh, 'E', 'counter', 1.4, { w: 2.4 }), 'Till'), against(R.sh, 'N', 'fridge', 2.0), against(R.sh, 'N', 'fridge', 3.0), named(Fu('market.stall', R.x0 + 1.0, R.u0 + 1.0), 'Fruit and vegetables')],
  dining: (R) => [named(GF(R, 'table.rest4', { dx: 2.6, dy: 2.8, max: 40, margin: 1.4 }), 'Tables')],
  restKitchen: (R) => [named(against(R.sh, 'E', 'counter', 0.8, { w: 3.0 }), 'Line'), against(R.sh, 'E', 'range', 4.0), against(R.sh, 'E', 'range', 5.1), against(R.sh, 'E', 'fridge', 6.3), named(put(R.sh, 'island', { fx: 0.55, fy: 0.5, w: 3.0 }), 'Pass'), against(R.sh, 'S', 'sink', R.w - 2.4), Fu('robot', R.x0 + 2.0, R.u1 - 1.2)],
  schoolHall: (R) => [named(GF(R, 'table.long', { dx: 4.6, dy: 3.0, max: 9, margin: 1.4 }, 0, -5.6), 'Dinner tables'), named(Fu('stage', R.x0 + 3.2, R.u1 - 4.6, { w: 8.0, d: 4.0 }), 'Stage')],
  classes: (R) => {
    // open class bases either side of a 2 m aisle: four group tables of six, a story rug, a board; low screens between the bases
    const out = [named(against(R.sh, 'S', 'wc.row', 0.3), 'Pupils’ WCs')], n = Math.max(1, Math.floor((R.len - 2.6) / 7.6));
    for (let i = 0; i < n; i++) {
      const u = R.u0 + 2.4 + i * 7.6;
      for (const [xa, xb] of [[R.x0, -1.0], [1.0, R.x1]]) out.push(Fu('table.dining6', xa + 0.6, u + 0.9), Fu('table.dining6', xa + 3.4, u + 0.9), Fu('table.dining6', xa + 0.6, u + 3.8), Fu('table.dining6', xa + 3.4, u + 3.8));
      if (i) out.push(Fu('screen', R.x0 + 0.2, u - 0.3, { w: 5.6 }), Fu('screen', 1.2, u - 0.3, { w: 5.6 }));
    }
    out[1] = { ...out[1], label: 'Class bases of 24' };
    return out;
  },
  schoolLib: (R) => [...[0, 1, 2].map((i) => Fu('bookshelf', R.x0 + 1.0, R.u0 + 2.0 + i * 3.0, { w: 5.0 })), named(Fu('rug', R.x1 - 5.2, R.u0 + 2.0, { w: 4.0, d: 3.0 }), 'Story corner'), named(GF(R, 'table.long', { dx: 4.4, dy: 3.2, max: 6 }, 11.0, -1.0), 'Art tables'), against(R.sh, 'N', 'sink.utility', 1.0)],
  schoolLab: (R) => [named(GF(R, 'workbench', { w: 2.4, dx: 3.2, dy: 2.4, max: 12 }, 1.0, R.len * 0.5), 'Science benches'), named(GF(R, 'piano.upright', { dx: 3.4, dy: 3.0, max: 4 }, R.len * 0.5 + 1.0, -1.0), 'Music room')],
  hall: (R) => [named(Fu('stage', R.x0 + 3.2, R.u1 - 5.0, { w: 8.0, d: 4.4 }), 'Stage'), named(GF(R, 'table.round', { dx: 3.8, dy: 3.8, max: 15, margin: 1.4 }, 1.0, -6.0), 'Round tables for 300')],
  hallKitchen: (R) => [kitchenRun({ shape: R.sh }, 'W', 1.2, { w: 6.0, sink: 0.6, hob: 3.0, fridge: 'start', oven: true, dishwasher: true }), against(R.sh, 'E', 'range', 3.0), named(Fu('island', R.x0 + 4.6, R.u0 + 3.6, { w: 4.0, d: 1.2 }), 'Cook for 300')],
  hallShop: (R) => [named(GF(R, 'workbench', { dx: 3.6, dy: 2.2, max: 6 }, 0.6, -0.4, R.x0 + 1.0, R.x1 - 1.0), 'Benches'), named(Fu('wc.row', R.x1 - 2.9, R.u1 + 0.6), 'Hall WCs'), Fu('wc.row', R.x0 + 0.2, R.u1 + 0.6), named(Fu('tablesaw', R.x0 + 1.2, R.u0 + 0.8), 'Saw'), against(R.sh, 'S', 'toolwall', 8.0, { w: 3.0 })],
  buildBay: (R) => [named(put(R.sh, 'table.long', { fx: 0.5, fy: 0.5, w: 4.2 }), 'Big-build bay'), against(R.sh, 'W', 'shelves', 2.0, { w: 3.6 }), against(R.sh, 'W', 'shelves', 7.0, { w: 3.6 })],
};

// ================================================================ club floors: the open wings
// Each club floor keeps the neighbourhood's own wing (above) and opens its other two wings to anyone: a corridor down one flank from
// the landing to the sky garden at the tip, and long-tail venues off it, light enough to sit over and under homes (nothing above low
// hazard, nothing that needs a buffer floor; ACOUSTIC_CLUB on every slab).
const ACOUSTIC_CLUB = 'Box-in-box shared floors: a 450 mm slab with a 100 mm floating screed on isolators and a sprung ceiling below, so the floors of homes above and below hear nothing of the club room, the gym, the cinema or the karaoke rooms.';
/** One room of a venue wing: R(id, type, name, note, venue options, the venue's standard area, furnisher). */
const RM = (id, type, name, note, opts, std, furnish) => ({ id, type, name, note, opts, std, furnish });
const A_ = (id, cap) => areaFor(id, cap);
function clubFloor(n) {
  const lv = clubLevel(n), N = NB[n];
  const cfg = CLUBS[n];
  const res = residentsWing(cfg.res, n, cfg.names);
  const wings = cfg.open.map(([k, spec]) => venueWing(k, { end: spec.enclosed ? LEN : LOGGIA_U, loggia: !spec.enclosed, ...spec }));
  const shut = cfg.open.filter(([, s]) => s.enclosed).map(([k]) => k), gardens = [0, 1, 2].filter((k) => !shut.includes(k));
  const lg = gardens.map((k) => loggia(k, k === cfg.res ? 'residents' : 'open', k === cfg.res ? `${N.short}’ sky garden` : 'Sky garden', cfg.loggiaNotes?.[k]));
  const parts = merge(res, ...wings, hubToilets(4));
  return floor({
    id: `club-${N.id}`, name: `Club floor: ${N.name}`, levels: lv, height: CLUB_H, acoustic: ACOUSTIC_CLUB, programmeWhy: cfg.why ? STORE_WHY : undefined,
    description: cfg.description,
    spaces: [...HUB([space('landing', 'landing', landingParts(southCut), { name: 'Club landing', note: 'Notice board, the vote box, a bench' })]), ...bridges, ...parts.spaces, ...lg.flat()],
    doors: [
      ...liftDoors('landing'), ...bridgeDoors('landing'), ...parts.doors,
      door('landing', res.ids.spine, { kind: 'double', w: 1.4, at: S([-0.3, -AP], 120 * cfg.res) }), door('landing', res.ids.table, { w: 1.0, at: S([-4.2, -AP], 120 * cfg.res), into: res.ids.table }),
      door('landing', res.ids.club, { kind: 'double', w: 1.6, at: S([3.9, -AP], 120 * cfg.res), into: res.ids.club }),
      ...wings.map((q) => q.hubDoor('landing')),
    ],
    windows: [...landingWindows('landing'), ...parts.windows],
    furniture: [landingFurniture(), ...parts.furniture, ...gardens.map(loggiaFurniture), HUB([f('table.side', -0.6, 4.4)])],
    states: cfg.states || [],
    sightlines: cfg.sightlines || [],
  });
}

const CLUBS = [
  { // 0: the Makers, level 9
    res: 0,
    names: { table: 'The Bench Table', shop: 'Club workshop', shopNote: 'Half-finished things stay out', club: 'Assembly room', clubNote: 'Show-and-tell on Fridays', games: 'Code den', gym: 'Gym' },
    description: 'The Makers’ club floor. The north wing is theirs: a table and kitchen, an assembly room, a workshop, a code den, a gym, a reading room, a quiet room and the laundry. The east and west wings are open to anyone: a fab lab, an electronics lab and a loom room in the morning wing; a print shop, a bindery, a leather and upholstery room and the model railway in the evening wing. All of it is clean, low-hazard making: the hot and heavy work is in the roots.',
    open: [
      [1, { corridor: 'W', enclosed: true, rooms: [
        RM('fab', 'makerspace', 'Fab lab', 'Three machine sets: laser cutter, CNC router, 3D printers, vinyl and milling', VEN('fab-lab', 3, { occupancy: 30 }), A_('fab-lab', 3), FX.fabLab),
        RM('electronics', 'makerspace', 'Electronics lab', 'Twenty-five soldering benches, scopes, a parts library', VEN('electronics-lab', 25, { occupancy: 25 }), A_('electronics-lab', 25), FX.electronics),
        RM('looms', 'makerspace', 'Loom and textile room', 'Twenty-five looms and machines', VEN('textile-loom', 25, { occupancy: 25 }), A_('textile-loom', 25), FX.textile),
      ] }],
      [2, { corridor: 'W', rooms: [
        RM('print', 'makerspace', 'Print shop', 'Eight presses: letterpress and risograph', VEN('print-shop', 8, { occupancy: 16 }), A_('print-shop', 8), FX.printShop),
        RM('bindery', 'makerspace', 'Bindery', 'Twelve benches, a board shear, a nipping press', VEN('bookbinding', 12, { occupancy: 12 }), A_('bookbinding', 12), FX.bindery),
        RM('leather', 'makerspace', 'Leather and upholstery room', 'Twelve benches, a walking-foot machine', VEN('leather-upholstery', 12, { occupancy: 12 }), A_('leather-upholstery', 12), FX.leather),
        RM('railway', 'lounge', 'Model railway room', 'Three layouts, one of them the city', VEN('model-railway', 3, { occupancy: 20 }), A_('model-railway', 3), FX.railway),
      ] }],
    ],
    sightlines: [],
  },
  { // 1: the Players, level 18
    res: 1,
    names: { table: 'The Green Room Table', club: 'Listening room', clubNote: 'A record night every Thursday', games: 'Games den', shop: 'Instrument workshop', shopNote: 'Restringing, soldering pedals', library: 'Scores and scripts', gym: 'Gym' },
    description: 'The Players’ club floor. The east wing is theirs: a table and kitchen, a listening room, a games den, an instrument workshop, a gym, scores and scripts, a quiet room and the laundry. The north wing is a cinema and a choir room; the west wing a drama studio, a puppet theatre, twelve practice rooms and eight podcast booths. Both are open to anyone; the loud ones sit on box-in-box floors.',
    open: [
      [0, { corridor: 'W', enclosed: true, rooms: [
        RM('choir', 'music', 'Choir and orchestra room', 'Eighty players and singers, a grand piano', VEN('choir-room', 80, { occupancy: 80 }), A_('choir-room', 80), FX.choir),
        RM('cinema', 'cinema', 'Cinema', 'A hundred and twenty raked seats', VEN('cinema', 120, { occupancy: 120 }), A_('cinema', 120), FX.cinema),
      ] }],
      [2, { corridor: 'W', rooms: [
        RM('drama', 'rehearsal', 'Drama studio', 'Thirty players; a mirror, a rail of costumes', VEN('drama-studio', 30, { occupancy: 30 }), A_('drama-studio', 30), FX.drama),
        RM('puppets', 'theatre', 'Puppet theatre', 'Eighty seats on benches, a booth', VEN('puppet-theatre', 80, { occupancy: 80 }), A_('puppet-theatre', 80), FX.puppet),
        RM('practice', 'music', 'Practice rooms', 'Twelve booths, a piano in each', VEN('practice-rooms', 12, { occupancy: 24 }), A_('practice-rooms', 12), FX.practice),
        RM('podcast', 'music', 'Podcast and voice booths', 'Eight booths', VEN('podcast-booths', 8, { occupancy: 16 }), A_('podcast-booths', 8), FX.podcast),
      ] }],
    ],
    states: [{
      id: 'refit', name: 'After the 2031 re-fit', voted: 2031, by: 'the 24 households of the Players', tally: { for: 17, against: 5, abstain: 2 },
      spaces: { club1: { name: 'Film room', note: 'Voted in for the winter: a screen and three sofas', host: 'The Sunday film club' }, games1: { name: 'Board games room', note: 'Consoles out, a long table in' }, lounge1: { name: 'Lyric room', note: 'Writing songs by the fire' } },
      furniture: WING(1, [f('screen', 1.2, Y(0.2), { w: 5.6 }), f('sofa.3', 1.2, Y(4.0)), f('sofa.3', 1.2, Y(7.0)), f('sofa.3', 4.4, Y(9.8), { rot: 270 }), f('table.long', 1.4, Y(26.0), { w: 4.2 })]),
    }],
  },
  { // 2: the Movers, level 27
    res: 2, why: true,
    names: { table: 'The Refuel Table', club: 'Stretch room', clubNote: 'Mats out at seven', gym: 'Strength room', games: 'Games room', shop: 'Gear workshop', shopNote: 'Waxing skis, fixing bikes' },
    description: 'The Movers’ club floor. The west wing is theirs: a table and kitchen, a stretch room, a strength room, a gear workshop, games, a reading room, a quiet room and the laundry. The north wing is a dance studio and a fencing salle; the east wing four golf simulator bays and a billiards room. Both are open to anyone. Nothing here thumps: the courts, the rink and the boxing ring are where no one sleeps.',
    open: [
      [0, { corridor: 'E', enclosed: true, rooms: [
        RM('dance', 'rehearsal', 'Dance studio', 'Forty dancers, a sprung floor, a mirror wall', VEN('dance-studio', 40, { occupancy: 40 }), A_('dance-studio', 40), FX.dance),
        RM('fencing', 'rehearsal', 'Fencing salle', 'Four pistes, 14 m each', VEN('fencing', 4, { occupancy: 24 }), A_('fencing', 4), FX.fencing),
      ] }],
      [1, { corridor: 'W', rooms: [
        RM('golf', 'lounge', 'Golf simulators', 'Four bays, a screen each', VEN('golf-sims', 4, { occupancy: 16 }), A_('golf-sims', 4), FX.golf),
        RM('billiards', 'lounge', 'Billiards room', 'Eight tables', VEN('billiards', 8, { occupancy: 32 }), A_('billiards', 8), FX.billiards),
      ] }],
    ],
  },
  { // 3: the Cooks and hosts, level 36
    res: 0,
    names: { table: 'The Family Table', kitchenNote: 'Where the test batches go', club: 'Party room', clubNote: 'Birthdays, wakes, the New Year vote', games: 'Games room', shop: 'Workshop', gym: 'Gym' },
    description: 'The Cooks and hosts’ club floor. The north wing is theirs. The evening wing is the food workshops: a small-batch production kitchen, a fermenting and preserving kitchen and a wine cellar with its tasting table. The morning wing is the parlour wing: a board-game room, four escape rooms and eight karaoke rooms. Both are open to anyone.',
    open: [
      [2, { corridor: 'W', enclosed: true, rooms: [
        RM('foodlab', 'sharedkitchen', 'Small-batch food production kitchen', 'Four production lines: jam, pasta, chocolate, sauce', VEN('food-production', 4, { occupancy: 16 }), A_('food-production', 4), FX.foodLine),
        RM('ferment', 'sharedkitchen', 'Fermenting and preserving kitchen', 'Ten stations; crocks, jars, the autumn glut', VEN('ferment-kitchen', 10, { occupancy: 10 }), A_('ferment-kitchen', 10), FX.ferment),
        RM('cellar', 'lounge', 'Wine cellar and tasting room', 'Thirty tasting seats; the racks behind', VEN('wine-cellar', 30, { occupancy: 30 }), A_('wine-cellar', 30), FX.cellar),
      ] }],
      [1, { corridor: 'W', rooms: [
        RM('boards', 'lounge', 'Board-game and chess room', 'Twenty-four tables, six hundred games', VEN('board-games', 24, { occupancy: 48 }), A_('board-games', 24), FX.boards),
        RM('escape', 'lounge', 'Escape rooms', 'Four rooms, four puzzles, an hour each', VEN('escape-rooms', 4, { occupancy: 24 }), A_('escape-rooms', 4), FX.escape),
        RM('karaoke', 'music', 'Karaoke rooms', 'Eight rooms, a sofa and a screen each', VEN('karaoke', 8, { occupancy: 48 }), A_('karaoke', 8), FX.karaoke),
      ] }],
    ],
    states: [{
      id: 'refit', name: 'After the 2032 re-fit', voted: 2032, by: 'the 24 households of the Cooks and hosts', tally: { for: 15, against: 7, abstain: 2 },
      spaces: { club0: { name: 'Preserving room', note: 'Jars, a dehydrator, the autumn glut', host: 'Whoever has the plums' }, games0: { name: 'Cookbook corner', note: 'Two hundred cookbooks and an armchair' }, shop0: { name: 'Knife and pot workshop', note: 'Sharpening Saturdays' } },
      furniture: WING(0, [f('table.long', 2.0, Y(8.0), { w: 4.2 }), f('shelves', 6.6, Y(10.4), { rot: 90, w: 9.6 }), f('shelves', 1.0, Y(0.5), { w: 4.8 }), f('bookshelf', 1.0, Y(27.1), { w: 5.6 }), f('armchair', 3.0, Y(25.6))]),
    }],
  },
  { // 4: the Growers and the quiet, level 45
    res: 1,
    names: { table: 'The Harvest Table', club: 'Seed room', clubNote: 'Seed swap on the first Sunday', games: 'Games room', shop: 'Potting bench', shopNote: 'Soil, pots, a sink', library: 'Garden library' },
    description: 'The Growers’ club floor, near the top: the east wing is theirs. The north wing is the growing labs (hydroponic racks, aquaponic tanks, a mushroom room, a seed library and herbarium, a potting shed); the west wing the life-science labs (a wet biology lab, a microscopy room and a freshwater aquarium room). Both are open to anyone.',
    open: [
      [0, { corridor: 'E', enclosed: true, rooms: [
        RM('hydro', 'growing', 'Hydroponics and vertical-farm lab', 'Twenty racks under lights', VEN('hydroponics', 20, { occupancy: 20 }), A_('hydroponics', 20), FX.hydroponics),
        RM('aquaponics', 'growing', 'Aquaponics room', 'Eight fish tanks, each with its bed of greens', VEN('aquaponics', 8, { occupancy: 12 }), A_('aquaponics', 8), FX.aquaponics),
        RM('mushrooms', 'growing', 'Mushroom farm', 'Sixteen racks: dark, damp, oyster mushrooms on straw', VEN('mushroom-room', 16, { occupancy: 6 }), A_('mushroom-room', 16), FX.mushroom),
        RM('seeds', 'library', 'Seed library and herbarium', 'Twenty-four cabinets of seeds and pressed plants', VEN('seed-library', 24, { occupancy: 12 }), A_('seed-library', 24), FX.seeds),
        RM('potting', 'growing', 'Potting shed', 'Eight benches; seedlings for the tropical house on the roof', VEN('potting-shed', 8, { occupancy: 8 }), A_('potting-shed', 8), FX.potting),
      ] }],
      [2, { corridor: 'W', rooms: [
        RM('biolab', 'classroom', 'Wet biology lab', 'Sixteen bench places, BSL-1: yeast, soil, pond water', VEN('bio-lab', 16, { occupancy: 16 }), A_('bio-lab', 16), FX.bio),
        RM('microscopy', 'classroom', 'Microscopy room', 'Twelve microscopes, one with a camera on the big screen', VEN('microscopy', 12, { occupancy: 12 }), A_('microscopy', 12), FX.microscopy),
        RM('aquarium', 'classroom', 'Freshwater aquarium room', 'Twenty tanks: the river, the pond, the ditch', VEN('aquarium-lab', 20, { occupancy: 12 }), A_('aquarium-lab', 20), FX.aquariumLab),
      ] }],
    ],
    states: [{
      id: 'refit', name: 'After the 2033 re-fit', voted: 2033, by: 'the 24 households of the Growers', tally: { for: 20, against: 3, abstain: 1 },
      spaces: { club1: { name: 'Mushroom room', note: 'Dark, damp, oyster mushrooms on straw' }, quiet1: { name: 'Meditation room', note: 'Six cushions, a bell' } },
      furniture: WING(1, [f('shelves', 1.2, Y(1.0), { w: 5.0 }), f('shelves', 1.2, Y(4.0), { w: 5.0 }), f('shelves', 1.2, Y(7.0), { w: 5.0 }), f('mat', -6.4, Y(25.6), { w: 4.8, d: 1.6 })]),
    }],
  },
];
const clubFloors = NB.map((_, n) => clubFloor(n));

// ================================================================ the roots (levels 0-4)
// At the bottom the three wings run on into the park as long low arms, 14.4 m wide and 55.2 m from the hub; each arm ends in an
// escape stair of its own (levels 0-4), so a crowd in the black box or the school never has a dead end. Their roofs are planted. Levels
// 0-3 have no homes above or below them, so the heavy, hazardous and thumping venues are here, by the goods lift and the street; on
// level 4 the homes stand over the inner 33.6 m of each arm only, and the hot labs and the brewery are in the outer ends beyond them.
const armPoly = (k) => wingPoly(k, LB);
const rootsPlate = [hubPoly, armPoly(0), armPoly(1), armPoly(2), bridgePoly(60), bridgePoly(300)];
const tipCores = [0, 1, 2].flatMap((k) => WING(k, [core(`tip${k}`, 'stair', wr(-2.4, TIP_U, 4.8, 4.8), { name: `${['North', 'East', 'West'][k]} arm stair`, levels: [0, BASE_TOP], lobby: true })]));
const hubLanding = (name, note, cut = southCut, type = 'landing', opts = {}) => HUB([space('landing', type, landingParts(cut), { name, note, ...opts })]);
const rootsCommon = (extra = {}) => ({ height: 5.4, plate: rootsPlate, acoustic: 'The roots are a separate structure of their own height; level 4’s roof slab under the first homes is 450 mm with a floating floor above.', ...extra });
/** The tip room of an arm (it wraps the arm's stair): its windows either side of the stair, and its door onto the stair. */
const tipWins = (id) => [win(id, 'N', { at: [-4.8, Y(LB)], w: 3.0 }), win(id, 'N', { at: [4.8, Y(LB)], w: 3.0 })];
const toStair = (k, id, x = 0) => dr(id, `tip${k}`, x, TIP_U, { w: 1.2, into: id });
const outDoor = (id, side, u, opts = {}) => dr(id, 'out', side === 'W' ? -7.2 : 7.2, u, { kind: 'double', w: 1.8, into: id, ...opts });
/**
 * An arm laid out as a row of full-width rooms from u0 to the tip (the last one wraps the stair), each sized in proportion to its standard.
 * rooms: [{ id, type, name, note, opts, std, furnish, doorX }]. Returns the room list for wingRooms() and the doors between them.
 */
function armRow(k, u0, rooms) {
  const segs = split(u0, LB, 14.4, rooms.map((r) => r.std), NOTCH);
  const list = rooms.map((r, i) => {
    const [a, b] = segs[i], last = i === rooms.length - 1;
    return last ? { ...r, poly: [[-7.2, a], [7.2, a], [7.2, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [-7.2, LB]], main: [-7.2, a, 7.2, TIP_U], wins: [...flankWindows(r.id, a, TIP_U, { w: 3.0 }), ...tipWins(r.id)] }
      : { ...r, at: [-7.2, a, 7.2, b] };
  });
  const doors = [];
  for (let i = 0; i + 1 < list.length; i++) doors.push(dr(list[i].id, list[i + 1].id, list[i].doorX ?? 0, segs[i][1], { kind: 'double', w: 1.8, into: list[i + 1].id }));
  doors.push(toStair(k, list[list.length - 1].id));
  return { list, doors, segs };
}
function rootsFloor(lv, { id, name, description, arms, hubDoors, toilets = 4, extra = {} }) {
  const parts = merge(...arms, hubToilets(toilets));
  return floor({
    id, name, levels: lv, ...rootsCommon(extra), programmeWhy: lv >= 1 && lv <= 3 ? STORE_WHY : undefined,
    description,
    spaces: [...hubLanding('Landing', 'The sky lifts and the residents’ lifts both stop here'), ...bridges, ...parts.spaces],
    doors: [...liftDoors('landing', { sky: true }), ...bridgeDoors('landing'), ...parts.doors, ...hubDoors],
    windows: [...landingWindows('landing'), ...parts.windows],
    furniture: [landingFurniture(), ...parts.furniture],
  });
}
/** The landing's door into the room at the root of arm k, at x across the hub face. */
const hubInto = (k, id, x = 0, opts = {}) => door('landing', id, { kind: 'double', w: 1.8, at: S([x, -AP], 120 * k), into: id, ...opts });
const REST = 4;

// ---------------------------------------------------------------- level 0: the street
const g0 = (() => {
  const [bs, dc] = split(36.0, LB, 14.4, [A_('bike-workshop', 12), A_('drone-cage', 2)], NOTCH);
  const rooms = [
    { id: 'post', type: 'service', at: [-7.2, 0, 7.2, 7.2], name: 'Post and parcels', note: 'Lockers for every home; robots sort at night', win: false, furnish: (R) => [against(R.sh, 'W', 'lockers', 1.0, { w: 4.8 }), against(R.sh, 'E', 'lockers', 1.0, { w: 4.8 }), against(R.sh, 'N', 'mailboxes', 4.0, { w: 2.4 })] },
    { id: 'bikes', type: 'bikestore', at: [-7.2, 7.2, 7.2, 21.6], name: 'Bike hall', note: '96 racks and 12 cargo bays, its own door to the path', furnish: () => [...array(Fu('bikerack', -6.6, 12.0), { nx: 5, ny: 2, dx: 2.6, dy: -4.0 }), ...array(Fu('bike.cargo', -6.2, 18.8), { nx: 6, dx: 1.1 })] },
    { id: 'depot', type: 'robotdepot', at: [-7.2, 21.6, 7.2, 36.0], name: 'Robot depot and goods-in', note: 'Twenty docks; the robots live here', furnish: () => [...array(Fu('robot.dock', -6.8, 23.0), { nx: 10, dx: 0.9 }), ...array(Fu('robot.dock', -6.8, 34.6), { nx: 9, dx: 0.9 }), Fu('robot', 0.0, 28.0), Fu('robot', 2.0, 30.0), Fu('rack.cargo', 2.0, 33.0)] },
    { id: 'bikeShop', type: 'makerspace', at: [-7.2, bs[0], 7.2, bs[1]], name: 'Bike building and repair shop', note: 'Twelve work stands; build a frame, true a wheel', opts: VEN('bike-workshop', 12, { occupancy: 24 }), furnish: FX.bikeShop },
    { id: 'drones', type: 'makerspace', poly: [[-7.2, dc[0]], [7.2, dc[0]], [7.2, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [-7.2, LB]], main: [-7.2, dc[0], 7.2, TIP_U], name: 'Drone and robot test cages', note: 'Two netted cages, 6 m high under the roof', opts: VEN('drone-cage', 2, { occupancy: 12 }), wins: [...flankWindows('drones', dc[0], TIP_U, { w: 3.0 }), ...tipWins('drones')], furnish: FX.droneCage },
  ];
  const doors = [dr('post', 'bikes', 0, 7.2, { kind: 'double', w: 1.8 }), dr('bikes', 'depot', 3.6, 21.6, { kind: 'sliding', w: 1.8 }), dr('bikeShop', 'drones', 0, bs[1], { kind: 'double', w: 1.8, into: 'drones' }), toStair(0, 'drones'),
    outDoor('bikes', 'W', 14.4), outDoor('depot', 'E', 28.8), outDoor('bikeShop', 'W', bs[0] + 1.2), outDoor('drones', 'E', dc[0] + 3.0, { kind: 'double', w: 2.4 })];
  return { ...wingRooms(0, rooms, doors), hub: hubInto(0, 'post') };
})();
const g1 = (() => {
  const rooms = [
    { id: 'cafe', type: 'cafe', at: [-7.2, 0, 7.2, 24.0], name: 'Café', note: 'Coffee from six; the counter faces the lifts. One of the building’s four restaurants', opts: DEM('restaurants', REST, { occupancy: 90 }), furnish: FX.cafe },
    { id: 'grocer', type: 'shop', at: [-7.2, 24.0, 7.2, 45.6], name: 'Corner grocer', note: 'Bread, fruit, the daily things; its own door to the park', opts: DEM('grocery', 1, { occupancy: 40 }), furnish: FX.grocer },
    { id: 'bakeSchool', type: 'sharedkitchen', poly: [[-7.2, 45.6], [7.2, 45.6], [7.2, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [-7.2, LB]], main: [-7.2, 45.6, 7.2, TIP_U], name: 'Bakery school', note: 'Twenty bakers, two deck ovens; bread for the café', opts: VEN('bakery-school', 20, { occupancy: 20 }), wins: [...flankWindows('bakeSchool', 45.6, TIP_U, { w: 2.4 }), ...tipWins('bakeSchool')], furnish: FX.bakery },
  ];
  const doors = [dr('cafe', 'grocer', 0, 24.0, { kind: 'double', w: 1.8 }), dr('grocer', 'bakeSchool', 0, 45.6, { kind: 'double', w: 1.8, into: 'bakeSchool' }), toStair(1, 'bakeSchool'),
    outDoor('cafe', 'W', 9.6), outDoor('cafe', 'E', 19.2), outDoor('grocer', 'E', 34.8)];
  return { ...wingRooms(1, rooms, doors), hub: hubInto(1, 'cafe') };
})();
const g2 = (() => {
  const [bb, fs] = split(9.6, LB, 14.4, [A_('black-box', 160) - 69.12, A_('film-stage', 1)], NOTCH);
  const rooms = [
    { id: 'foyer', type: 'theatre', at: [-7.2, 0, 0, 9.6], name: 'Black box: foyer and bar', note: 'Coats, programmes, the bar', opts: VEN('black-box', 160, { occupancy: 40 }), win: ['W'], furnish: FX.foyer },
    { id: 'wc2', type: 'toilets', at: [0, 0, 7.2, 9.6], name: 'Toilets', note: 'Eight WCs and an accessible WC', win: false, opts: { toilets: 9 }, furnish: (R) => [Fu('wc.accessible', 5.6, 2.3), against(R.sh, 'N', 'wc.row', 0.2, { w: 5.4 }), Fu('basin', 1.0, 4.8), Fu('basin', 2.0, 4.8), Fu('basin', 3.0, 4.8)] },
    { id: 'blackbox', type: 'theatre', at: [-7.2, bb[0], 7.2, bb[1]], name: 'Black-box theatre', note: '160 seats on movable risers, a 6 m grid, the floor any way round', opts: VEN('black-box', 160, { occupancy: 160 }), furnish: FX.blackBox },
    { id: 'filmStage', type: 'theatre', poly: [[-7.2, fs[0]], [7.2, fs[0]], [7.2, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [-7.2, LB]], main: [-7.2, fs[0], 7.2, TIP_U], name: 'Film stage', note: 'A sound stage with a cyclorama; scenery in by the dock doors', opts: VEN('film-stage', 1, { occupancy: 30 }), wins: tipWins('filmStage'), furnish: FX.filmStage },
  ];
  const doors = [dr('foyer', 'wc2', 0, 4.8, { w: 1.0, into: 'wc2' }), dr('foyer', 'blackbox', -3.6, 9.6, { kind: 'double', w: 2.0, into: 'blackbox' }), dr('blackbox', 'filmStage', -3.6, bb[1], { kind: 'double', w: 2.4, into: 'filmStage' }), toStair(2, 'filmStage'),
    outDoor('blackbox', 'W', bb[1] - 4.0), outDoor('blackbox', 'E', bb[1] - 4.0), outDoor('filmStage', 'E', fs[0] + 4.0, { w: 3.0 })];
  return { ...wingRooms(2, rooms, doors), hub: hubInto(2, 'foyer', -3.6) };
})();
const groundParts = merge(g0, g1, g2);
const ground = floor({
  id: 'street', name: 'Level 0: the street', levels: 0, ...rootsCommon({ height: 6.6 }),
  description: 'The front door is in the south notch, where the sun is. The hub is a public lobby: the sky lifts go straight to the top; the residents’ lifts beside them serve every floor. The east arm is the café (one of the building’s four restaurants), a corner grocer and a bakery school; the west arm a 160-seat black-box theatre with its own doors to the park and, at its tip, a film stage with dock doors; the north arm is the building’s back room (post, a bike hall, the robot depot) with a bike building shop and two drone and robot test cages at its tip.',
  spaces: [...hubLanding('Lobby', 'Open to everyone: lifts, a bench, the noticeboard', [], 'lobby', { zone: 'public' }), ...bridges, ...groundParts.spaces],
  doors: [
    ...liftDoors('landing', { sky: true }), ...bridgeDoors('landing'), ...groundParts.doors, g0.hub, g1.hub, g2.hub,
    ...HUB([door('landing', 'out', { kind: 'double', w: 2.0, at: [-3.0, AQ], into: 'landing' }), door('landing', 'out', { kind: 'double', w: 2.0, at: [3.0, AQ], into: 'landing' })]),
    door('stairNE', 'out', { w: 1.2, at: S(turn(60, [0, -STAIR_OUT])) }), door('stairNW', 'out', { w: 1.2, at: S(turn(300, [0, -STAIR_OUT])) }),
    ...[0, 1, 2].map((k) => door(`tip${k}`, 'out', { w: 1.2, at: S([0, Y(LB)], 120 * k) })),
  ],
  windows: [...landingWindows('landing', { south: false }), ...groundParts.windows],
  furniture: [HUB([f('bench', -1.6, -9.6), f('plant', 6.2, -10.6), f('plant', -6.7, -10.6), f('bench', -2.0, 5.0), f('reception', 1.0, 4.4), f('plant', -5.2, 9.6), f('plant', 4.6, 9.6), f('scooter.bay', 4.6, -1.6)]), ...groundParts.furniture],
  notes: [note('Front door', S([0, 10.4])), note('Robots and goods in', S([7.2, Y(29)], 0))],
});

// ---------------------------------------------------------------- level 1: the school and the community hall
// The primary school is one whole standard school of the city model (3,000 m2 indoors for 450 pupils), across the north and east arms
// of levels 1 and 2; its playground is the park and the south court, its own door the north arm's stair. The community hall and workshop
// (1,000 m2) is the west arm here and the big-build bay on level 2.
const SCHOOL = (o = {}) => DEM('primary-schools', 1, o);
const HALL = (o = {}) => DEM('community-halls', 1, o);
const L1 = (() => {
  const n = armRow(0, 0, [
    { id: 'schoolHall', type: 'classroom', name: 'School: hall and dining room', note: 'Assemblies, lunch, PE on wet days', opts: SCHOOL({ occupancy: 220 }), std: 1, furnish: FX.schoolHall },
    { id: 'schoolA', type: 'classroom', name: 'School: reception and year 1', note: 'Four classrooms off the windows', opts: SCHOOL({ occupancy: 120 }), std: 1.3, furnish: FX.classes },
  ]);
  const e = armRow(1, 0, [
    { id: 'schoolB', type: 'classroom', name: 'School: years 2 and 3', note: 'Four classrooms', opts: SCHOOL({ occupancy: 120 }), std: 1, furnish: FX.classes },
    { id: 'schoolLib', type: 'classroom', name: 'School: library and art room', note: 'A story corner, clay, paint', opts: SCHOOL({ occupancy: 60 }), std: 1, furnish: FX.schoolLib },
  ]);
  const w = armRow(2, 0, [
    { id: 'hall', type: 'hallroom', name: 'Community hall', note: 'Weddings, meetings, dances: 300 at round tables', opts: HALL({ occupancy: 300 }), std: 484, furnish: FX.hall },
    { id: 'hallKitchen', type: 'sharedkitchen', name: 'Hall kitchen', note: 'Cook for 300; the robots wash up', opts: HALL({ occupancy: 12 }), std: 138, furnish: FX.hallKitchen },
    { id: 'hallShop', type: 'makerspace', name: 'Community workshop', note: 'Benches, a saw, tools to borrow', opts: HALL({ occupancy: 24 }), std: 150, furnish: FX.hallShop },
  ]);
  return rootsFloor(1, {
    id: 'school', name: 'Level 1: the school and the community hall',
    description: 'Half of the neighbourhood’s primary school, as the city model counts one (450 pupils, 3,000 m² indoors): the hall and dining room, the reception and year 1 classrooms, years 2 and 3, a library and art room. The west arm is the community hall, its kitchen and the community workshop.',
    arms: [wingRooms(0, n.list, n.doors), wingRooms(1, e.list, e.doors), wingRooms(2, w.list, w.doors)],
    hubDoors: [hubInto(0, 'schoolHall'), hubInto(1, 'schoolB'), hubInto(2, 'hall')],
  });
})();

// ---------------------------------------------------------------- level 2: the school, the skate bowl and the materials lab
const L2 = (() => {
  const n = armRow(0, 0, [
    { id: 'schoolC', type: 'classroom', name: 'School: years 4 to 6', note: 'Six classrooms', opts: SCHOOL({ occupancy: 180 }), std: 1.4, furnish: FX.classes },
    { id: 'schoolD', type: 'classroom', name: 'School: years 5 and 6, the quiet room', note: 'Two classrooms and a room with no bell', opts: SCHOOL({ occupancy: 60 }), std: 1, furnish: FX.classes },
  ]);
  const e = armRow(1, 0, [
    { id: 'schoolLab', type: 'classroom', name: 'School: science and music rooms', note: 'Benches and sinks; four practice pianos', opts: SCHOOL({ occupancy: 90 }), std: 1, furnish: FX.schoolLab },
    { id: 'schoolE', type: 'classroom', name: 'School: staff, the nurse, small-group rooms', note: 'Desks, a couch, four tables', opts: SCHOOL({ occupancy: 40 }), std: 1, furnish: FX.classes },
  ]);
  // the west arm: the community hall's big-build bay (left of the landing door) and an L-shaped skate hall round it, then the materials lab
  const skateA = A_('skate-bowl', 2), matA = A_('materials-lab', 5), k = (14.4 * LB - NOTCH - 7.2 * 16.8) / (skateA + matA);
  const U = r6(Math.round((16.8 + (k * skateA - 7.2 * 16.8) / 14.4) * 10) / 10);
  const w = [
    { id: 'buildBay', type: 'makerspace', at: [-7.2, 0, 0, 16.8], name: 'Community workshop: big-build bay', note: 'Stage sets, a boat, a cargo bike', opts: HALL({ occupancy: 20 }), win: ['W'], furnish: FX.buildBay },
    { id: 'skate', type: 'ballcourt', poly: [[0, 0], [7.2, 0], [7.2, U], [-7.2, U], [-7.2, 16.8], [0, 16.8]], main: [-7.2, 16.8, 7.2, U], name: 'Skate bowl', note: 'Two bowls in timber, 2.4 m deep; a deck along the windows', opts: VEN('skate-bowl', 2, { occupancy: 40 }),
      wins: [...flankWindows('skate', 0, U, { sides: ['E'], w: 3.0 }), ...flankWindows('skate', 16.8, U, { sides: ['W'], w: 3.0 })], furnish: (R) => [named(Fu('court.multi', R.x0 + 0.6, R.u0 + 1.4, { w: 13.2, d: 12.6 }), 'Bowl, 2.4 m deep'), named(Fu('court.multi', R.x0 + 0.6, R.u0 + 15.2, { w: 13.2, d: R.len - 16.4 }), 'Bowl and spine'), Fu('bench', 2.0, 2.0), Fu('bench', 2.0, 8.0), Fu('lockers', 4.4, 12.0, { rot: 90 })] },
    { id: 'matLab', type: 'workshop', poly: [[-7.2, U], [7.2, U], [7.2, LB], [2.4, LB], [2.4, TIP_U], [-2.4, TIP_U], [-2.4, LB], [-7.2, LB]], main: [-7.2, U, 7.2, TIP_U], name: 'Materials testing lab', note: 'Five rigs: a tensile tester, a drop tower, a fatigue rig. 15 kPa floor, low down where it belongs', opts: VEN('materials-lab', 5, { occupancy: 12 }), wins: [...flankWindows('matLab', U, TIP_U, { w: 2.4 }), ...tipWins('matLab')], furnish: FX.materials },
  ];
  return rootsFloor(2, {
    id: 'skate', name: 'Level 2: the school, the skate bowl and the materials lab',
    description: 'The other half of the primary school: years 4 to 6, science and music rooms, the staff and the nurse. In the west arm the community hall’s big-build bay, and round it a skate hall with two timber bowls; at the tip a materials testing lab on a 15 kPa floor. No homes above or below anything here.',
    arms: [wingRooms(0, n.list, n.doors), wingRooms(1, e.list, e.doors), wingRooms(2, w, [dr('skate', 'matLab', 0, U, { kind: 'double', w: 1.8, into: 'matLab' }), toStair(2, 'matLab')])],
    hubDoors: [hubInto(0, 'schoolC'), hubInto(1, 'schoolLab'), hubInto(2, 'buildBay', -3.6, { w: 1.6 }), hubInto(2, 'skate', 3.6, { w: 1.6 })],
  });
})();

// ---------------------------------------------------------------- level 3: the sports floor
const L3 = (() => {
  const n = armRow(0, 0, [
    { id: 'boxing', type: 'gym', name: 'Boxing gym', note: 'Two rings, bags, the weights', opts: VEN('boxing', 2, { occupancy: 40 }), std: A_('boxing', 2), furnish: FX.boxing, doorX: -5.4 },
    { id: 'rink', type: 'ballcourt', name: 'Roller rink', note: 'Eighty skaters, a maple floor, a mirror ball', opts: VEN('roller-rink', 80, { occupancy: 80 }), std: A_('roller-rink', 80), furnish: FX.rink },
  ]);
  const e = armRow(1, 0, [
    { id: 'boulder', type: 'climbing', name: 'Bouldering room', note: 'Forty climbers on 4.5 m walls, crash mats wall to wall', opts: VEN('bouldering', 40, { occupancy: 40 }), std: A_('bouldering', 40), furnish: FX.boulder },
    { id: 'pingpong', type: 'ballcourt', name: 'Table tennis hall', note: 'Five tables, 14 x 7 m each', opts: VEN('table-tennis', 5, { occupancy: 30 }), std: A_('table-tennis', 5), furnish: FX.tableTennis },
  ]);
  // west arm: mini golf, the batting cages, and at the tip the jeweller's benches and the roastery either side of the stair
  const [mg, bt] = split(0, 43.0, 14.4, [A_('mini-golf', 18), A_('batting-cages', 4)]);
  const half = (x0, x1, id) => (x0 < 0 ? [[x0, 43.0], [x1, 43.0], [x1, TIP_U], [-2.4, TIP_U], [-2.4, LB], [x0, LB]] : [[x0, 43.0], [x1, 43.0], [x1, LB], [2.4, LB], [2.4, TIP_U], [x0, TIP_U]]);
  const w = [
    { id: 'minigolf', type: 'lounge', at: [-7.2, mg[0], 7.2, mg[1]], name: 'Indoor crazy golf', note: 'Eighteen holes: the pond, the volcano, the lift shaft', opts: VEN('mini-golf', 18, { occupancy: 40 }), furnish: FX.miniGolf },
    { id: 'batting', type: 'ballcourt', at: [-7.2, bt[0], 7.2, bt[1]], name: 'Batting and bowling nets', note: 'Four 22 m lanes, a bowling machine; walk down the west aisle', opts: VEN('batting-cages', 4, { occupancy: 16 }), furnish: FX.batting },
    { id: 'jeweller', type: 'workshop', poly: half(-7.2, 0), main: [-7.2, 43.0, 0, TIP_U], name: 'Jewellery and metalsmith room', note: 'Sixteen benches, a torch at each; its own fire compartment', opts: VEN('jewellery', 16, { occupancy: 16, compartment: true }), wins: [...flankWindows('jeweller', 43.0, LB, { sides: ['W'], w: 2.4 }), win('jeweller', 'N', { at: [-4.8, Y(LB)], w: 3.0 })], furnish: FX.jeweller },
    { id: 'roastery', type: 'workshop', poly: half(0, 7.2), main: [0, 43.0, 7.2, TIP_U], name: 'Coffee roastery', note: 'Two roasters vented above the roof; its own fire compartment', opts: VEN('roastery', 2, { occupancy: 8, compartment: true }), wins: [...flankWindows('roastery', 43.0, LB, { sides: ['E'], w: 2.4 }), win('roastery', 'N', { at: [4.8, Y(LB)], w: 3.0 })], furnish: FX.roastery },
  ];
  const wd = [dr('minigolf', 'batting', -6.3, mg[1], { w: 1.2, into: 'batting' }), dr('batting', 'jeweller', -3.6, 43.0, { w: 1.0, into: 'jeweller' }), dr('batting', 'roastery', 3.6, 43.0, { w: 1.0, into: 'roastery' }), toStair(2, 'jeweller', -1.2), toStair(2, 'roastery', 1.2)];
  return rootsFloor(3, {
    id: 'sport', name: 'Level 3: the sports floor',
    description: 'The loud floor, with no homes above or below it: a boxing gym and a roller rink in the north arm, a bouldering room and a table tennis hall in the east arm, and in the west arm eighteen holes of crazy golf, four batting nets and, at the tip, a jeweller’s room and a coffee roastery, each its own fire compartment, either side of the arm’s stair.',
    arms: [wingRooms(0, n.list, n.doors), wingRooms(1, e.list, e.doors), wingRooms(2, w, wd)],
    hubDoors: [hubInto(0, 'boxing'), hubInto(1, 'boulder'), hubInto(2, 'minigolf')],
  });
})();

// ---------------------------------------------------------------- level 4: the gallery, the hot labs, the dojo and the quiet hall
// Homes stand over the inner 33.6 m of each arm (level 5), so the hazardous rooms are in the outer 21.6 m, under the planted roof.
const L4 = (() => {
  const pocket = (id, x0, name, note) => ({ id, type: 'store', at: [x0, TIP_U, x0 + 4.8, LB], name, note, win: false, furnish: (R) => [against(R.sh, 'N', 'shelves', 0.4, { w: 4.0 })] });
  const n = [
    { id: 'gallery', type: 'lounge', at: [-7.2, 0, 7.2, 33.6], name: 'Gallery', note: '160 m of hanging wall: the long walls and two free-standing ones', opts: VEN('gallery', 160, { occupancy: 120 }), furnish: FX.gallery },
    { id: 'chemLab', type: 'classroom', at: [-7.2, 33.6, 0, TIP_U], name: 'Chemistry lab', note: 'Thirty workplaces, fume cupboards ducted above the roof; its own fire compartment', opts: VEN('chem-lab', 30, { occupancy: 30, compartment: true }), win: ['W'], tipWin: null, furnish: FX.chem },
    { id: 'pottery', type: 'workshop', at: [0, 33.6, 7.2, TIP_U], name: 'Pottery', note: 'Thirty wheels and benches, two kilns vented outside; its own fire compartment', opts: VEN('pottery', 30, { occupancy: 30, compartment: true }), win: ['E'], furnish: FX.pottery },
    pocket('chemStore', -7.2, 'Chemical store', 'Ventilated, locked; off the prep bench'), pocket('clayStore', 2.4, 'Clay and glaze store', 'Bagged clay, glazes, kiln shelves'),
  ];
  const nd = [dr('gallery', 'chemLab', -3.6, 33.6, { w: 1.0, into: 'chemLab' }), dr('gallery', 'pottery', 3.6, 33.6, { w: 1.2, into: 'pottery' }), toStair(0, 'chemLab', -1.2), toStair(0, 'pottery', 1.2),
    dr('chemLab', 'chemStore', -4.8, TIP_U, { kind: 'sliding', w: 0.9 }), dr('pottery', 'clayStore', 4.8, TIP_U, { kind: 'sliding', w: 0.9 })];
  const e = [
    { id: 'dojo', type: 'gym', at: [-7.2, 0, 7.2, 33.6], name: 'Dojo', note: 'Two 14 x 14 m contest areas of tatami: judo and aikido', opts: VEN('dojo', 2, { occupancy: 40 }), furnish: FX.dojo },
    { id: 'brewery', type: 'workshop', at: [-7.2, 33.6, 7.2, TIP_U], name: 'Brewery', note: 'A fifteen-barrel brewhouse; the grain comes up in the goods lift', opts: VEN('brewery', 15, { occupancy: 12 }), furnish: FX.brewery },
    pocket('maltStore', -7.2, 'Malt store', 'Sacks on pallets'), pocket('kegStore', 2.4, 'Keg store', 'Cold, by the stair'),
  ];
  const ed = [dr('dojo', 'brewery', -5.4, 33.6, { w: 1.2, into: 'brewery' }), toStair(1, 'brewery'), dr('brewery', 'maltStore', -4.8, TIP_U, { kind: 'sliding', w: 0.9 }), dr('brewery', 'kegStore', 4.8, TIP_U, { kind: 'sliding', w: 0.9 })];
  const w = armRow(2, 0, [
    { id: 'quietHall', type: 'lounge', name: 'Quiet hall', note: 'Shoes off at the door; cushions, a bell, the evening light. For any faith or none', opts: DEM('worship', 1, { occupancy: 300 }), std: 600, furnish: FX.quietHall },
    { id: 'readRoom', type: 'library', name: 'Reading room', note: 'Thirty-two seats at long tables beyond the quiet hall', opts: VEN('reading-room', 32, { occupancy: 32 }), std: A_('reading-room', 32), furnish: FX.reading },
  ]);
  return rootsFloor(4, {
    id: 'hotlabs', name: 'Level 4: the gallery, the hot labs, the dojo and the quiet hall',
    description: 'The homes start on the floor above, over the inner 33.6 m of each arm. Under them: a gallery with 160 m of hanging wall, a dojo with two contest areas, and the quiet hall (one whole hall of the city model, for any faith or none) with a reading room beyond. In the outer ends, beyond the tower, with nothing above but the planted roof: a chemistry lab and a pottery, each its own fire compartment, and a brewery by the goods lift.',
    arms: [wingRooms(0, n, nd), wingRooms(1, e, ed), wingRooms(2, w.list, w.doors)],
    hubDoors: [hubInto(0, 'gallery'), hubInto(1, 'dojo'), hubInto(2, 'quietHall')],
  });
})();

// ================================================================ the sky top (levels 50-52) and the roof
// Three floors at the top for everyone, reached from the street by the two sky lifts (about 40 seconds at 6 m/s). Every wing is a
// corridor down one flank and rooms off it, glazed at the tip (a 33.6 m wing needs two ways out of anything big). Level 50 sits on the
// top floor of homes behind a floating floor, so it takes the quiet, the tables and the screens; levels 51 and 52 have no homes above or
// below and are 6.6 m floor to floor (6.0 m clear): the courts, the planetarium, the band rooms. The roof carries the observatory.
const SKY_ACOUSTIC = 'Under the sky top a 450 mm slab, a floating floor on isolators and a sprung ceiling separate level 50 from the top floor of homes; levels 51 and 52 sit on floating floors of their own.';
function skyFloor(lv, { id, name, description, wings, height = 6.6, toilets = 4 }) {
  const parts = merge(...wings, hubToilets(toilets));
  return floor({
    id, name, levels: lv, height, acoustic: SKY_ACOUSTIC, programmeWhy: lv <= 51 ? STORE_WHY : undefined,
    description,
    spaces: [...hubLanding('Sky landing', 'The sky lifts open here; a bench facing the view'), ...bridges, ...parts.spaces],
    doors: [...liftDoors('landing', { lifts: false, sky: true }), ...bridgeDoors('landing'), ...parts.doors, ...wings.map((q) => q.hubDoor('landing'))],
    windows: [...landingWindows('landing'), ...parts.windows],
    furniture: [landingFurniture(), ...parts.furniture],
  });
}
/** A restaurant of the city model in a sky wing: its kitchen by the landing and the goods lift, the dining room out to the glazed tip. */
const skyRestaurant = (k, p, name, note) => venueWing(k, { end: LEN, corridor: 'W', rooms: [
  RM(`${p}Kitchen`, 'sharedkitchen', `${name}: kitchen`, 'Two ranges and the pass; the robots wash up', DEM('restaurants', REST, { occupancy: 12 }), 1, FX.restKitchen),
  RM(`${p}Dining`, 'restaurant', name, note, DEM('restaurants', REST, { occupancy: 110 }), 2.6, FX.dining),
] });
const L50 = skyFloor(50, {
  id: 'sky-table', name: 'Level 50: the supper club, the tea house and the screens', height: 4.8,
  description: 'Two hundred metres up, on the top floor of homes. The north wing is the slow wing: a test kitchen, a supper club for sixty, a nap room, four float tanks and, at the glazed tip, a tea house looking up the city. The east wing is the screens: a free-roam VR floor, forty e-sports stations and sixteen racing rigs. The west wing is a restaurant of the city model, its dining room facing the sunset.',
  wings: [
    venueWing(0, { end: LEN, corridor: 'E', rooms: [
      RM('testKitchen', 'sharedkitchen', 'Test kitchen', 'Twenty-four cooks at six islands', VEN('test-kitchen', 24, { occupancy: 24 }), A_('test-kitchen', 24), FX.testKitchen),
      RM('supperClub', 'restaurant', 'Supper club', 'Sixty covers; a different cook each night', VEN('supper-club', 60, { occupancy: 60 }), A_('supper-club', 60), FX.supper),
      RM('napRoom', 'lounge', 'Nap room', 'Sixteen pods, blackout, white noise', VEN('nap-room', 16, { occupancy: 16 }), A_('nap-room', 16), FX.nap),
      RM('floatRooms', 'spa', 'Float rooms', 'Four float tanks and their showers (10 kPa bay)', VEN('float-rooms', 4, { occupancy: 8 }), A_('float-rooms', 4), FX.float),
      RM('teaHouse', 'cafe', 'Tea house', 'Thirty guests on tatami at the glazed tip', VEN('tea-house', 30, { occupancy: 30 }), A_('tea-house', 30), FX.teaHouse),
    ] }),
    venueWing(1, { end: LEN, corridor: 'W', rooms: [
      RM('vrArena', 'lounge', 'Free-roam VR arena', 'Sixteen players at once on a 10 x 12 m floor', VEN('vr-arena', 16, { occupancy: 16 }), A_('vr-arena', 16), FX.vr),
      RM('esports', 'lounge', 'E-sports room', 'Forty stations and the big screen', VEN('esports', 40, { occupancy: 48 }), A_('esports', 40), FX.esports),
      RM('racing', 'lounge', 'Racing simulators', 'Sixteen rigs facing the sunrise', VEN('racing-sims', 16, { occupancy: 20 }), A_('racing-sims', 16), FX.racing),
    ] }),
    skyRestaurant(2, 'sunset', 'Sunset dining room', 'A hundred covers, the sunset in the glass tip'),
  ],
});
const L51 = skyFloor(51, {
  id: 'sky-courts', name: 'Level 51: the courts in the sky',
  description: 'A floor of sport on its own floating slab, with no homes above or below: an 18 m archery range down the north wing, a spin studio and a glass-walled padel court in the east wing, four squash courts and twelve trampolines in the west wing. 6.6 m floor to floor.',
  wings: [
    venueWing(0, { end: LEN, corridor: 'W', rooms: [
      { ...RM('archery', 'ballcourt', 'Archery range', 'Twelve lanes, 18 m to the targets; in behind the shooting line, the far door only when the range is closed', VEN('archery', 12, { occupancy: 30 }), 1, FX.archery), doorsU: [2.0, -1.6] },
    ] }),
    venueWing(1, { end: LEN, corridor: 'W', rooms: [
      RM('spin', 'gym', 'Spin and rowing studio', 'Thirty bikes and ergs facing the sunrise', VEN('spin-studio', 30, { occupancy: 32 }), 118.7, FX.spin),
      RM('padel', 'ballcourt', 'Padel court', 'One court, glass walls, two hundred metres up', VEN('padel', 1, { occupancy: 12 }), 314.8, FX.padel),
    ] }),
    venueWing(2, { end: LEN, rooms: [
      { ...RM('squash', 'ballcourt', 'Squash courts', 'Four glass-backed courts, 5.64 m clear', VEN('squash', 4, { occupancy: 24 }), A_('squash', 4), FX.squash), doorX: -5.4 },
      RM('trampolines', 'gym', 'Trampoline room', 'Twelve trampolines at the glazed tip', VEN('trampoline', 12, { occupancy: 24 }), A_('trampoline', 12), FX.trampoline),
    ] }),
  ],
});
const L52 = skyFloor(52, {
  id: 'sky-night', name: 'Level 52: the planetarium and the studios',
  description: 'The top floor under the roof. The north wing is the night wing: a radio room, a writing room, a contemplation room, a physics and optics lab and, at the tip, a sixty-seat planetarium under the observatory. The east wing is the studios: a darkroom, a painting studio, a listening room, eight band rooms and, at the glazed tip, the recording studio. The west wing is the top table, the building’s fourth restaurant.',
  wings: [
    venueWing(0, { end: LEN, corridor: 'W', rooms: [
      RM('radio', 'classroom', 'Radio room', 'Eight operating positions; the masts are on the roof', VEN('radio-room', 8, { occupancy: 10 }), A_('radio-room', 8), FX.radio),
      RM('writing', 'library', 'Writing room', 'Twenty carrels, no talking', VEN('writing-room', 20, { occupancy: 20 }), A_('writing-room', 20), FX.writing),
      RM('chapel', 'lounge', 'Contemplation room', 'Forty seats facing north into the dark', VEN('chapel', 40, { occupancy: 40 }), A_('chapel', 40), FX.chapel),
      RM('optics', 'classroom', 'Physics and optics lab', 'Thirty workplaces: optical benches, lasers, the mirror-grinding bench', VEN('physics-lab', 30, { occupancy: 30 }), A_('physics-lab', 30), FX.physics),
      { ...RM('planetarium', 'cinema', 'Planetarium', 'Sixty reclining seats under a 9 m dome, 6 m clear', VEN('planetarium-small', 60, { occupancy: 60 }), A_('planetarium-small', 60), FX.planetarium), tipWin: [] },
    ] }),
    venueWing(1, { end: LEN, corridor: 'W', rooms: [
      RM('darkroom', 'studio', 'Darkroom', 'Eight enlargers; prints from the telescope’s camera', VEN('darkroom', 8, { occupancy: 8 }), A_('darkroom', 8), FX.darkroom),
      RM('painting', 'studio', 'Painting and life-drawing studio', 'Thirty easels under the east light', VEN('painting-studio', 30, { occupancy: 32 }), A_('painting-studio', 30), FX.painting),
      RM('listening', 'lounge', 'Listening room', 'Twenty-four armchairs and a pair of big speakers', VEN('listening-room', 24, { occupancy: 24 }), A_('listening-room', 24), FX.listening),
      RM('bandRooms', 'music', 'Band rooms', 'Eight boxes in a box, a kit in each', VEN('band-rooms', 8, { occupancy: 40 }), A_('band-rooms', 8), FX.bandRooms),
      RM('recording', 'music', 'Recording studio', 'A live room for sixteen and its control room, at the glazed tip', VEN('recording-studio', 16, { occupancy: 20 }), A_('recording-studio', 16), FX.recording),
    ] }),
    skyRestaurant(2, 'top', 'Top table', 'A hundred covers at the top of the tower'),
  ],
});
// The roof: the observatory and the weather station on the north wing among the solar panels, a tropical glasshouse room on the east
// deck and a honey room on the west deck, the hives out on the deck. The pavilions are a 3.6 m storey; the domes and the glasshouse rise
// higher (their clear heights are declared).
const roofDeck = (() => {
  const nRooms = [
    { id: 'pvN', type: 'roofgarden', shape: [box(-7.2, 0, 7.2, 16.2), box(-7.2, 16.2, 0, 22.2), box(-7.2, 22.2, 7.2, 28.2), box(-7.2, 28.2, -5.4, LEN), box(5.4, 28.2, 7.2, LEN)], at: [-7.2, 0, 7.2, 16.2], name: 'Solar roof', note: 'A walkway through the panels to the domes', opts: { planting: false, label: 'Solar roof and the walk to the domes' }, win: false },
    { id: 'weather', type: 'classroom', at: [0, 16.2, 7.2, 22.2], name: 'Weather station', note: 'Three instrument masts and the logger', opts: VEN('weather-station', 3, { occupancy: 6 }), win: ['E'], furnish: FX.weather },
    { id: 'observatory', type: 'classroom', at: [-5.4, 28.2, 5.4, LEN], name: 'Observatory', note: 'Two 5 m domes: a 0.5 m reflector and a solar telescope', opts: VEN('observatory', 2, { occupancy: 16, clearHeight: 5.0 }), win: false, tip: LEN, furnish: FX.observatory },
  ];
  const nd = [dr('pvN', 'weather', 0, 19.2, { w: 1.0, into: 'weather' }), dr('pvN', 'observatory', 0, 28.2, { w: 1.2, into: 'observatory' })];
  const eRooms = [
    { id: 'tropical', type: 'growing', at: [-7.2, 0, 4.8, 9.6], name: 'Tropical glasshouse room', note: 'Sixteen benches: cacao, vanilla, orchids, under glass 4.5 m high', opts: VEN('tropical-house', 16, { occupancy: 16, clearHeight: 4.5, planting: 0.4 }), win: ['W'], furnish: FX.tropical },
    { id: 'deckE', type: 'roofgarden', poly: [[4.8, 0], [7.2, 0], [7.2, LEN], [-7.2, LEN], [-7.2, 9.6], [4.8, 9.6]], at: [-7.2, 9.6, 7.2, LEN], name: 'East deck', note: 'Sunrise; glass screens on every edge', opts: { sunny: true }, win: false },
  ];
  const ed = [dr('tropical', 'deckE', 0, 9.6, { kind: 'glazed', w: 1.8 })];
  const wRooms = [
    { id: 'honey', type: 'sharedkitchen', at: [-7.2, 0, 0, 6.4], name: 'Honey room', note: 'Four extraction stations; the hives are out on the deck', opts: VEN('honey-room', 4, { occupancy: 8 }), win: ['W'], furnish: FX.honey },
    { id: 'deckW', type: 'roofgarden', poly: [[0, 0], [7.2, 0], [7.2, LEN], [-7.2, LEN], [-7.2, 6.4], [0, 6.4]], at: [-7.2, 6.4, 7.2, LEN], name: 'West deck', note: 'Sunset; glass screens on every edge; twelve hives', opts: { sunny: true }, win: false },
  ];
  const wd = [dr('honey', 'deckW', -3.6, 6.4, { w: 1.0 })];
  const N = wingRooms(0, nRooms, nd), E = wingRooms(1, eRooms, ed), W = wingRooms(2, wRooms, wd);
  return floor({
    id: 'roof', name: 'Level 53: the roof and the observatory', levels: 53, height: 3.6, roof: true,
    description: 'The roof. On the north wing, among the solar panels, the observatory (two 5 m domes) and the weather station. On the east deck a tropical glasshouse room; on the west deck a honey room with twelve hives outside it. Open decks behind 1.8 m glass screens over both southern wings.',
    spaces: [...hubLanding('Roof landing', 'Out of the sky lifts into the wind', southCut, 'landing'), ...HUB([space('wc', 'toilets', SPARE, { name: 'Toilets', note: 'Two WCs and an accessible WC' })]), ...bridges, ...N.spaces, ...E.spaces, ...W.spaces],
    doors: [
      ...liftDoors('landing', { lifts: false, sky: true }), ...bridgeDoors('landing'), ...HUB([door('landing', 'wc', { w: 1.0, at: [0, 7.2], into: 'wc' })]),
      door('landing', 'tropical', { kind: 'glazed', w: 1.8, at: S([-1.2, -AP], 120) }), door('landing', 'deckE', { kind: 'glazed', w: 1.6, at: S([6.0, -AP], 120) }),
      door('landing', 'honey', { w: 1.0, at: S([-3.6, -AP], 240), into: 'honey' }), door('landing', 'deckW', { kind: 'glazed', w: 1.8, at: S([3.6, -AP], 240) }),
      door('landing', 'pvN', { w: 1.0, at: S([0, -AP]) }), ...N.doors, ...E.doors, ...W.doors,
    ],
    windows: [...landingWindows('landing'), ...N.windows, ...E.windows, ...W.windows],
    furniture: [
      landingFurniture(), HUB([against(SPARE, 'W', 'wc.accessible', 0.15), against(SPARE, 'S', 'wc.row', 2.2, { w: 1.8 }), against(SPARE, 'N', 'basin', 4.3)]),
      ...N.furniture, ...E.furniture, ...W.furniture,
      ...[1, 2].flatMap((k) => WING(k, [f('guardrail', -7.05, Y(LEN) + 0.08, { w: 14.1, label: 'Glass wind screen 1.8 m' }), f('guardrail', -7.12, Y(LEN) + 0.2, { rot: 90, w: 22.0 }), f('guardrail', 7.04, Y(LEN) + 0.2, { rot: 90, w: 22.0 }),
        ...array(f('bench.park', -6.6, Y(14.0), { rot: 90 }), { ny: 3, dy: -6.0 }), f('table.round', -2.0, Y(22.0)), f('lounger', 0.6, Y(28.0))])),
      ...WING(2, [...array(f('beehive', 4.0, Y(14.0)), { ny: 6, dy: -2.0 }), ...array(f('beehive', 5.6, Y(14.0)), { ny: 6, dy: -2.0 }), f('planter', 4.0, Y(28.5), { w: 2.4 })]),
      ...WING(0, [...array(f('pv', -6.6, Y(4.0)), { nx: 3, ny: 4, dx: 1.7, dy: -2.8 }), ...array(f('pv', 2.2, Y(4.0)), { nx: 3, ny: 4, dx: 1.7, dy: -2.8 }), ...array(f('pv', -6.6, Y(20.0)), { nx: 3, ny: 1, dx: 1.7 }), f('guardrail', -7.05, Y(LEN) + 0.08, { w: 14.1 }), f('bench.park', -3.2, Y(23.4)), f('bench.park', -3.2, Y(12.0))]),
    ],
  });
})();


// ================================================================ the site and the building
// The park: the tower stands in it, the arms reach into it. The south court is the front garden in the sunny notch between the east
// and west arms; paths, trees and bike racks round about.
const flankPt = (k, x, u) => S([x, Y(u)], 120 * k);
const southCourt = [flankPt(1, 7.2, 0), flankPt(1, 7.2, 30), flankPt(2, -7.2, 30), flankPt(2, -7.2, 0)];
const at = (x, y) => S([x, y]);

export default building({
  id: 'trefoil', name: 'The Trefoil', phase: 'Young people',
  tagline: 'A slender tower for 120 young people living alone: three wings, one home per wing per floor, five club floors, and a tower of science, sky and arts for anyone, from the school at its foot to the observatory on its roof.',
  description: 'Three straight wings at 120° round a six-sided hub, one 418 m² home in each wing on every floor, so every home has light on three sides and a long view. 120 homes in five neighbourhoods of 24, each with a club floor of its own in the middle of its nine levels. The shared rooms are supply, not measured demand: at the bottom the wings run on into the park as three low arms holding a primary school, a community hall, a quiet hall, a café and a grocer from the city model, and a black box, a film stage, a skate bowl, a roller rink, a boxing gym, labs, a pottery and a brewery from the long tail; the club floors open labs, studios and games to anyone; at the top the sky lifts carry anyone to a supper club, a tea house, courts, a planetarium, a recording studio and, on the roof, an observatory. Two stair towers stand apart in the north notches on open bridges.',
  household: 1, residents: 120, storeys: 54, north: 0, latitude: 40.7, minOutdoorDepth: 2.4, sprinklered: true,
  cohort: 'young',
  neighbourhoods: NB.map((n, i) => ({ id: n.id, name: n.name, levels: [FIRST + PERIOD * i, FIRST + PERIOD * i + 8] })),
  sections: [{ id: 'axis', name: 'Section through the north wing, the hub and the south court', x: C[0] }],
  plate: towerPlate,
  cores: [...cores, ...tipCores],
  units: { A, B, C: C2, D, E, F },
  floors: [ground, L1, L2, L3, L4, ...homeFloors, ...clubFloors, L50, L51, L52, roofDeck],
  outdoor: [space('southCourt', 'court', southCourt, { name: 'South court', note: 'The front garden: lawn, plane trees, the café’s tables in summer' })],
  siteFurniture: [
    f('tree', ...at(-4.5, 20.5)), f('tree', ...at(5.0, 19.5)), f('tree.small', ...at(-8.5, 22.5)), f('tree.small', ...at(8.0, 22.0)), f('bench.park', ...at(-4.0, 16.0)), f('bench.park', ...at(2.2, 16.0)),
    f('lawn', ...at(-4.0, 22.0), { w: 8, d: 3.5 }), f('path', ...at(-1.0, 12.2), { w: 2.0, d: 14.0 }), f('rack.cargo', ...at(3.6, 12.6)), f('bollard', ...at(-4.0, 13.0)), f('bollard', ...at(4.6, 13.0)), f('table.cafe', ...at(7.0, 14.0)), f('table.cafe', ...at(8.4, 15.6)),
  ],
  destinations: [
    { id: 'spare', name: 'The floor’s spare room', space: 'spare', max: 30 },
    { id: 'tea', name: 'The tea house at the top', floor: 'sky-table', space: 'teaHouse' },
    { id: 'observatory', name: 'The observatory on the roof', floor: 'roof', space: 'observatory' },
  ],
  routes: [
    route('saturday', 'A Maker’s Saturday, from level 5 to the street', [
      stop(S([-0.6, -AP + 0.9]), 'Out of the Maker’s front door onto the landing', { floor: 'homes-0', time: '08:40' }),
      stop(S([-1.05, -7.4]), 'The lift, four steps away', { floor: 'homes-0', time: '08:41' }),
      stop(S([-1.05, -7.4]), 'Up four floors to the Makers’ club', { floor: 'club-makers', time: '08:42' }),
      stop(S([-0.3, Y(4.0)]), 'Coffee at the Bench Table with two neighbours', { floor: 'club-makers', time: '08:45', via: [S([-0.3, -AP + 0.5])] }),
      stop(S([0.6, Y(8.0)], 120), 'Into the fab lab: a housing for the weather station, cut on the laser', { floor: 'club-makers', time: '09:30', via: [S([-0.3, -AP + 0.5]), S([3.0, 2.0]), S([-6.45, -AP + 0.6], 120), S([-6.45, Y(8.0)], 120)] }),
      stop(S([-1.05, -7.4]), 'Down to the street', { floor: 'street', time: '12:30' }),
      stop(S([0, Y(8.0)], 120), 'Lunch in the café', { floor: 'street', time: '12:35', via: [S([4.0, 2.0]), S([0, -AP + 0.6], 120)] }),
      stop(S([0, Y(40.4)]), 'A wheel trued at the bike shop, in through its park door', { floor: 'street', time: '14:00', via: [S([7.4, Y(9.6)], 120), S([9.0, 6.0]), S([-8.0, Y(37.4)]), S([-6.6, Y(37.4)])] }),
    ]),
    route('night', 'A night that starts at the telescope and ends in the recording studio', [
      stop(S([0, -2.2]), 'Out of the sky lift onto the roof, two hundred and fourteen metres up', { floor: 'roof', time: '21:00' }),
      stop(S([0.3, Y(30.4)]), 'Up the walk through the panels to the north dome: Saturn in the 0.5 m reflector', { floor: 'roof', time: '21:10', via: [S([0.3, -AP + 0.6]), S([0.3, Y(27.8)])] }),
      stop(S([0, Y(31.2)]), 'Down one floor to the planetarium: the same sky, explained', { floor: 'sky-night', time: '22:15', via: [S([-1.05, -3.6]), S([-6.45, -AP + 0.6]), S([-6.45, Y(31.2)])] }),
      stop(S([0.6, Y(21.0)]), 'Next door in the optics lab, a mirror half ground for next winter', { floor: 'sky-night', time: '23:00', via: [S([-6.45, Y(31.2)]), S([-6.45, Y(21.0)])] }),
      stop(S([0.6, Y(2.4)], 120), 'Across the landing to the darkroom: tonight’s moon, printed', { floor: 'sky-night', time: '23:40', via: [S([-6.45, Y(21.0)]), S([-6.45, -AP + 0.6]), S([3.0, 2.0]), S([-6.45, -AP + 0.6], 120), S([-6.45, Y(2.4)], 120)] }),
      stop(S([0.6, Y(31.8)], 120), 'And at the glazed tip, the recording studio: a song about it, down on tape before two', { floor: 'sky-night', time: '00:30', via: [S([-6.45, Y(2.4)], 120), S([-6.45, Y(31.8)], 120)] }),
    ]),
    route('sky', 'A neighbour goes up to the top', [
      stop(S([0, 18.0]), 'Across the south court from the street', { floor: 'street', time: '16:00' }),
      stop(S([0, -2.2]), 'In at the front door, straight to the sky lifts', { floor: 'street', time: '16:02', via: [S([0, AQ])] }),
      stop(S([0, -2.2]), 'Forty seconds later, two hundred metres up', { floor: 'sky-table', time: '16:03' }),
      stop(S([-0.6, Y(31.0)]), 'Tea on the tatami at the glazed tip, the city laid out to the north', { floor: 'sky-table', time: '16:05', via: [S([-1.05, -3.6]), S([6.45, -AP + 0.6]), S([6.45, Y(31.0)])] }),
      stop(S([0.6, Y(16.0)], 120), 'Upstairs, an hour on the padel court', { floor: 'sky-courts', time: '17:00', via: [S([3.0, 2.0]), S([-6.45, -AP + 0.6], 120), S([-6.45, Y(16.0)], 120)] }),
      stop(S([0, Y(20.0)], 240), 'Sunset from the west deck, behind the glass', { floor: 'roof', time: '19:10', via: [S([-3.0, 2.0]), S([3.6, -AP + 0.6], 240), S([3.6, Y(8.0)], 240)] }),
    ]),
    route('robot', 'A parcel, carried by a robot', [
      stop(S([0, Y(30.0)]), 'Goods in from the service road', { floor: 'street', time: '05:10', via: [S([7.6, Y(28.8)])] }),
      stop(S([5.0, -3.3]), 'Into the goods lift by the hub', { floor: 'street', time: '05:12', via: [S([0, Y(14.0)]), S([0, -AP + 0.6]), S([5.0, -6.0])] }),
      stop(S([5.0, -3.3]), 'Out on level 23 (a Movers’ floor)', { floor: 'homes-0', time: '05:14' }),
      stop(S([-8.8, 6.4]), 'Into the parcel hatch of the Host’s loft; nobody woken', { floor: 'homes-0', time: '05:15', via: [S([6.0, 0.0]), S([0, 5.5])] }),
      stop(S([5.0, -3.6]), 'Back to its dock by the lifts', { floor: 'homes-0', time: '05:17', via: [S([0, 5.5]), S([6.0, 0.0])] }),
    ]),
    route('theatre', 'A night at the black box', [
      stop(S([-4.0, 15.0]), 'Across the south court at dusk', { floor: 'street', time: '19:15' }),
      stop(S([-3.0, 5.0]), 'In at the front door; coats in the black box’s foyer', { floor: 'street', time: '19:20', via: [S([-3.0, AQ])] }),
      stop(S([-3.6, Y(4.0)], 240), 'A drink at the foyer bar', { floor: 'street', time: '19:25', via: [S([-3.6, -AP + 0.6], 240)] }),
      stop(S([0, Y(24.0)], 240), 'On the risers: tonight the floor is a ship', { floor: 'street', time: '19:30', via: [S([-3.6, Y(9.6)], 240)] }),
      stop(S([-8.0, Y(36.6)], 240), 'Out by the side doors into the park at ten', { floor: 'street', time: '22:05', via: [S([-6.0, Y(36.6)], 240)] }),
    ]),
    route('vote', 'The Players vote on their club floor', [
      stop(S([-1.05, -7.4]), 'Out of the lift on level 18', { floor: 'club-players', time: '19:00' }),
      stop(S([3.9, Y(4.0)], 120), 'Twenty-two of the 24 in the listening room', { floor: 'club-players', time: '19:05', via: [S([6.0, 0.0]), S([3.9, -AP + 0.6], 120)] }),
      stop(S([-0.3, Y(22.0)], 120), 'The count: 17 for a film room, 5 against', { floor: 'club-players', time: '20:15', via: [S([-0.3, Y(5.4)], 120)] }),
      stop(S([0, Y(31.0)], 120), 'Out to the Players’ sky garden to celebrate', { floor: 'club-players', time: '20:30' }),
      stop(S([0.6, Y(27.0)]), 'Then the cinema next door for the late film', { floor: 'club-players', time: '21:30', via: [S([-0.3, -AP + 0.6], 120), S([-3.0, -9.0]), S([-6.45, -AP + 0.6]), S([-6.45, Y(27.0)])] }),
    ]),
    route('fire', 'The alarm at night: two ways down', [
      stop(S([5.4, 3.0]), 'Out of the Night owl’s back door onto the landing', { floor: 'homes-1', time: '03:12' }),
      stop(S([10.2, -5.9]), 'Through the glazed door to the open bridge', { floor: 'homes-1', time: '03:12' }),
      stop(S(turn(60, [0, -21.5])), 'Fresh air on the bridge; the stair tower ahead', { floor: 'homes-1', time: '03:13' }),
      stop(S(turn(60, [0, -STAIR_OUT - 1.0])), 'Down the north-east stair and out into the park', { floor: 'street', time: '03:19' }),
    ]),
  ],
});
