// The Garden house: homes for older people. Phase H2, building id `elder`.
//
// A four-sided house round an orchard court, 86.4 m square, six levels:
//   level 0      the shared ground floor (bath house, dining room, cafe, clinic, workshops) round a glazed cloister
//   levels 1-4   eight homes a floor (32 households), reached from an open garden gallery that loops the court
//   level 5      the roof: guest house for family, glasshouse, potting shed, sky room, growing beds
//
// The plan is a pinwheel. One wing is drawn (the "top" wing, along y = 0) and turned through 90, 180 and 270 degrees
// about the centre (43.2, 43.2) for the other three; `rp`, `rrect`, `rf` below do the turning.
// Each wing, in the top-wing frame:  corner home C  x 0-31.2 | middle home A or B  x 31.2-62.4 | stair, lift and conservatory  x 62.4-72.
// Every home is 31.2 x 14.4 m = 449.28 m2 less a 5.2 x 6.0 m loggia = 418.08 m2 private.
// Coordinates: metres, x right, y down. building.north = 45, so the top of the drawing faces north-west and no wing faces due north.
import {
  building, floor, unit, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect, FURNITURE,
} from '../schema.js';

// ---------------------------------------------------------------- turning things about the centre of the court
const S = 86.4;
const WING = ['n', 'e', 's', 'w'];                 // the stair corner each quarter belongs to (true compass, see north = 45)
const CORNER = ['North', 'East', 'South', 'West'];
const EDGE = ['N', 'E', 'S', 'W'];
const rp = ([x, y], k) => (k === 0 ? [x, y] : k === 1 ? [S - y, x] : k === 2 ? [S - x, S - y] : [y, S - x]);
const rpoly = (poly, k) => poly.map((p) => rp(p, k));
const rrect = (x, y, w, h, k) => {
  const pts = rpoly(rect(x, y, w, h), k);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return rect(+x0.toFixed(3), +y0.toFixed(3), +(Math.max(...xs) - x0).toFixed(3), +(Math.max(...ys) - y0).toFixed(3));
};
const redge = (e, k) => EDGE[(EDGE.indexOf(e) + k) % 4];
/** Turn a furniture item (or a nested list of them) k quarter turns about the centre. */
const rf = (item, k) => {
  if (Array.isArray(item)) return item.map((it) => rf(it, k));
  if (!k) return item;
  const lib = FURNITURE[item.kind] || { w: 1, d: 1 };
  const w = item.w ?? lib.w, d = item.d ?? lib.d, r0 = (((item.rot || 0) % 360) + 360) % 360;
  if (r0 % 90 === 0) {
    const [W, H] = r0 % 180 === 0 ? [w, d] : [d, w];
    const b = rrect(item.x, item.y, W, H, k);
    return { ...item, x: b[0][0], y: b[0][1], rot: (r0 + 90 * k) % 360 };
  }
  const c = rp([item.x + w / 2, item.y + d / 2], k);
  return { ...item, x: +(c[0] - w / 2).toFixed(3), y: +(c[1] - d / 2).toFixed(3), rot: (r0 + 90 * k) % 360 };
};

// ---------------------------------------------------------------- homes A and B: the middle home, 31.2 x 14.4 m
// Unit frame: y = 0 is the garden front (outside), y = 14.4 is the court side (the garden gallery). West and east are party walls.
// Three bands: garden rooms y 0-6, a spine y 6-8.4, court rooms y 8.4-14.4. The entry is at the east end, by the lift.
// A is for a couple (the reference). B is the same shell planned for one person: a guest room, a big studio, bathroom with laundry.
function middleHome(single) {
  const bed2 = room('bed2', single ? 'guest' : 'bedroom', rect(0, 0, 4.8, 6), single
    ? { name: 'Guest or carer’s room', note: 'A daughter for a week, a carer for a month' }
    : { name: 'Second bedroom', note: 'Sleep apart on a bad night, still next door' });
  const wet1 = room('wet1', 'bath', rect(4.8, 0, 3.6, 3.6), { name: 'Wet room', note: 'Six steps from bed, level floor' });
  const dressing = room('dressing', 'dressing', rect(4.8, 3.6, 3.6, 2.4), { name: 'Dressing room' });
  const bed1 = room('bed1', 'bedroom', rect(8.4, 0, 6, 6), { name: 'Main bedroom', main: true, note: 'Bed faces the window; room for a care bed' });
  const terrace = room('terrace', 'terrace', rect(14.4, 0, 5.2, 6), { name: 'Loggia', note: 'Sheltered, level threshold' });
  const living = room('living', 'living', rect(19.6, 0, 7.2, 6), { name: 'Living room', note: 'Long view over the gardens' });
  const snug = room('snug', 'study', rect(26.8, 0, 4.4, 6), { name: single ? 'Library' : 'Library and study', note: 'A lifetime of books, a window seat' });
  const hall = room('hall', 'hall', rect(0, 6, 19.6, 2.4), { name: 'Gallery hall', note: 'Books, a bench halfway, night lights at the skirting' });
  const crossing = room('crossing', 'hall', rect(19.6, 6, 8.4, 2.4), { name: 'Crossing' });
  const hallIn = room('entry', 'entry', rect(28, 6, 3.2, 8.4), { name: 'Entry', note: 'Seat, shelf, coats; the walker parks here' });
  const laundry = single ? null : room('laundry', 'laundry', rect(0, 8.4, 3, 6), { name: 'Laundry' });
  const bath2 = single
    ? room('bath2', 'bath', rect(0, 8.4, 3.6, 6), { name: 'Bathroom and laundry', note: 'A long bath' })
    : room('bath2', 'bath', rect(3, 8.4, 3.6, 6), { name: 'Bathroom', note: 'A long bath, and a second level shower' });
  const store = room('store', 'storage', single ? rect(3.6, 8.4, 3, 6) : rect(6.6, 8.4, 3, 6), { name: 'Store', note: 'The things you could not part with' });
  const work = single
    ? room('work', 'studio', rect(6.6, 8.4, 7.8, 6), { name: 'Studio', note: 'Loom, easel, piano: the neighbours see the light on' })
    : room('work', 'workshop', rect(9.6, 8.4, 4.8, 6), { name: 'Workshop', note: 'Bench at sitting height, window to the gallery' });
  const wg = room('wg', 'wintergarden', rect(14.4, 8.4, 5.2, 6), { name: 'Winter garden', note: 'Green all winter; seedlings at seated height' });
  const kitchen = room('kitchen', 'kitchen', rect(19.6, 8.4, 6.4, 6), { name: 'Kitchen', note: 'Knee space under sink and hob; see who passes' });
  const pantry = room('pantry', 'pantry', rect(26, 8.4, 2, 3), { name: 'Pantry' });
  const wc = room('wc', 'wc', rect(26, 11.4, 2, 3), { name: 'WC' });
  const W0 = single ? 6.6 : 9.6; // west wall of the work room
  return unit({
    id: single ? 'B' : 'A',
    name: single ? 'Garden home for one' : 'Garden home for two',
    occupants: single ? 1 : 2, accessible: true, stepFree: true,
    description: single
      ? 'The same shell as A, planned for one person: one main bedroom with its wet room, a guest or carer’s room, a studio that takes a loom or a piano, and the same kitchen window onto the gallery so that living alone is never living unseen.'
      : 'The reference home for a couple, on one level. Garden rooms on one side, court rooms on the other, a loggia and a winter garden facing each other across the hall so light crosses the middle of the plan. The wet room opens off the bedroom; a second bedroom is next door for the nights one of you is unwell.',
    outline: rect(0, 0, 31.2, 14.4),
    rooms: [bed2, wet1, dressing, bed1, terrace, living, snug, hall, crossing, hallIn, laundry, bath2, store, work, wg, kitchen, pantry, wc],
    doors: [
      entry('entry', { at: [29.6, 14.4], w: 1.0, hinge: 'end' }),
      door('entry', 'crossing', { kind: 'opening', w: 2.0 }),
      door('crossing', 'hall', { kind: 'opening', w: 2.0 }),
      open('crossing', 'living'), open('crossing', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [19.6, 1.6] }),
      door('living', 'snug', { kind: 'double', w: 1.5, at: [26.8, 4.6], into: 'snug' }),
      door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [17.0, 6] }),
      door('bed1', 'terrace', { kind: 'glazed', w: 1.8, at: [14.4, 3.2] }),
      door('hall', 'wg', { kind: 'double', w: 1.8, at: [17.0, 8.4], into: 'wg' }),
      door('kitchen', 'wg', { kind: 'sliding', w: 0.95, at: [19.6, 10.2] }),
      door('work', 'wg', { kind: 'sliding', w: 0.95, at: [14.4, 10.2] }),
      door('hall', 'bed1', { w: 0.95, at: [13.75, 6], into: 'bed1', hinge: 'end' }),
      door('bed1', 'wet1', { kind: 'sliding', w: 0.95, at: [8.4, 1.1] }),
      door('bed1', 'dressing', { kind: 'sliding', w: 0.95, at: [8.4, 4.8] }),
      door('hall', 'bed2', { w: 0.95, at: [4.0, 6], into: 'bed2', hinge: 'end' }),
      single ? null : door('hall', 'laundry', { kind: 'sliding', w: 0.9, at: [1.5, 8.4] }),
      door('hall', 'bath2', { kind: 'sliding', w: 0.95, at: [single ? 1.8 : 4.8, 8.4] }),
      door('hall', 'store', { kind: 'sliding', w: 0.9, at: [single ? 5.1 : 8.1, 8.4] }),
      single ? door('hall', 'work', { kind: 'double', w: 1.6, at: [10.5, 8.4], into: 'work' }) : door('hall', 'work', { w: 1.0, at: [12.0, 8.4], into: 'work' }),
      door('kitchen', 'pantry', { kind: 'sliding', w: 0.9, at: [26, 9.9] }),
      door('entry', 'wc', { kind: 'sliding', w: 0.95, at: [28, 12.9] }),
    ],
    windows: [
      win('bed2', 'N', { w: 2.4 }), win('wet1', 'N', { w: 1.2, kind: 'high' }), win('bed1', 'N', { w: 3.6 }),
      win('living', 'N', { full: true }), win('snug', 'N', { w: 2.4 }),
      single ? null : win('laundry', 'S', { w: 1.2, kind: 'high' }), win('bath2', 'S', { w: 1.2, kind: 'high' }),
      single ? win('work', 'S', { count: 2, w: 2.4 }) : win('work', 'S', { w: 3.0, offset: 0.5 }),
      win('wg', 'S', { full: true }), win('kitchen', 'S', { w: 3.6 }),
    ],
    furniture: [
      // second bedroom or guest room
      against(bed2, 'W', 'bed.double', 1.8), f('bedside', 0.05, 1.3, { rot: 270 }), f('bedside', 0.05, 3.35, { rot: 270 }),
      against(bed2, 'E', 'wardrobe', 0.4, { w: 2.4 }), f('armchair', 2.9, 0.4, { rot: 30 }), against(bed2, 'S', 'desk', 0.5),
      // wet room: level shower with a seat, clear turning, basin with knee space
      f('shower.level', 4.9, 2.3), f('stool', 5.15, 2.75), against(wet1, 'W', 'wc', 1.0), against(wet1, 'N', 'basin', 1.7), f('turn', 6.3, 1.5),
      against(dressing, 'N', 'wardrobe', 0.2, { w: 3.0 }), against(dressing, 'S', 'bench', 0.4),
      // main bedroom: headboard to the hall wall, 2.1 m clear each side
      against(bed1, 'S', single ? 'bed.queen' : 'bed.king', single ? 2.2 : 2.1), f('bedside', 10.0, 5.58, { rot: 180 }), f('bedside', 12.35, 5.58, { rot: 180 }),
      against(bed1, 'W', 'cupboard', 2.2, { w: 1.6 }), f('armchair', 12.0, 0.3, { rot: 200 }), f('turn', 12.2, 1.6),
      // loggia
      f('table.dining4', 16.4, 2.2), f('planter', 17.7, 0.15), f('herbbed.high', 14.55, 0.15, { rot: 90 }), f('rocker', 18.4, 4.6, { rot: 200 }), f('plant', 14.6, 5.3),
      // living room
      f('rug', 21.4, 1.4, { w: 3.6, d: 2.6 }), f('sofa.3', 22.1, 3.9, { rot: 180 }), f('table.coffee', 22.65, 2.4),
      f('armchair', 25.0, 2.2, { rot: 80 }), f('armchair', 21.0, 3.0, { rot: 250 }), against(living, 'E', 'stove', 1.2), against(living, 'W', 'piano.upright', 3.6),
      // library
      against(snug, 'E', 'bookshelf', 0.3, { w: 5.4 }), against(snug, 'S', 'bookshelf', 1.0, { w: 3.0 }), against(snug, 'N', 'windowseat', 0.3),
      against(snug, 'W', 'desk', 1.4), f('armchair', 29.3, 1.7, { rot: 20 }), f('armchair', 29.4, 3.6, { rot: 120 }), f('table.side', 28.7, 3.0),
      // gallery hall
      against(hall, 'N', 'bookshelf', 5.0, { w: 7.4 }), against(hall, 'S', 'bench', single ? 12.0 : 9.2), f('table.side', 0.2, 6.95), f('plant', 0.25, 7.75),
      // kitchen: a straight run under the gallery window, a table for six, a perching stool
      kitchenRun(kitchen, 'S', 0.6, { w: 4.2, sink: 1.5, hob: 3.3, fridge: 'end' }), f('table.dining6', 21.4, 9.0), against(kitchen, 'E', 'cupboard', 3.4, { w: 1.8 }), against(kitchen, 'E', 'oven', 2.75),
      f('turn', 22.0, 11.6), f('stool', 20.6, 13.3),
      against(pantry, 'N', 'shelves', 0.1, { w: 1.8 }), against(pantry, 'E', 'shelves', 0.6, { w: 2.2 }),
      against(wc, 'S', 'wc', 0.5), against(wc, 'W', 'basin', 0.4),
      // entry: the seat and the shelf at the door
      against(hallIn, 'E', 'bootbench', 5.6, { w: 1.8 }), against(hallIn, 'E', 'coats', 3.4, { w: 2.0 }), against(hallIn, 'E', 'cupboard', 0.4, { w: 2.4 }),
      f('table.side', 28.1, 13.8), against(hallIn, 'W', 'bench', 3.0),
      // court side, west end
      single ? [
        f('bath', 0.05, 12.5), f('shower.level', 2.3, 13.1), against(bath2, 'E', 'wc', 2.6), against(bath2, 'E', 'basin', 1.2), f('turn', 1.0, 9.8),
        against(bath2, 'W', 'washer', 0.3), against(bath2, 'W', 'dryer', 0.95),
        against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
        against(work, 'S', 'workbench', 0.5, { w: 3.0 }), against(work, 'W', 'piano.upright', 2.0), against(work, 'E', 'shelves', 3.4, { w: 2.4 }),
        f('drawingtable', 8.8, 10.4), f('loom', 11.2, 12.4), f('easel', 12.7, 9.3, { rot: 45 }), f('stool', 8.4, 13.1),
      ] : [
        against(laundry, 'W', 'washer', 3.0), against(laundry, 'W', 'dryer', 3.65), against(laundry, 'W', 'sink.utility', 4.4),
        against(laundry, 'E', 'shelves', 2.4, { w: 2.4 }), against(laundry, 'S', 'airer', 0.6),
        f('bath', 3.05, 12.5), f('shower.level', 5.3, 13.1), against(bath2, 'E', 'wc', 2.6), against(bath2, 'E', 'basin', 1.2), f('turn', 4.0, 9.8),
        against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
        against(work, 'S', 'workbench', 0.5, { w: 3.0 }), against(work, 'W', 'toolwall', 2.4, { w: 3.0 }), against(work, 'E', 'shelves', 3.4, { w: 2.4 }),
        f('sewing', 9.9, 8.6, { rot: 270 }), f('stool', 11.4, 13.1),
      ],
      // winter garden
      f('tree.small', 14.8, 11.4), against(wg, 'S', 'planter', 0.4, { w: 2.0 }), f('herbbed.high', 17.0, 13.3, { rot: 90 }),
      f('armchair', 17.9, 11.5, { rot: 110 }), f('table.side', 17.2, 11.9), f('plant', 14.6, 8.7), f('plant', 18.9, 8.7),
    ],
    notes: [
      note('Ceiling track for a hoist, bed to wet room', [9.6, 1.6]),
      note('Morning coffee', [17.0, 4.7]),
    ],
    routes: [route(single ? 'alone' : 'night', single ? 'A day at home, alone but seen' : 'A bad night, then a good morning', single ? [
      stop([11.4, 3.2], 'Wake with the light; nobody to mind the curtains open', { time: '07:10' }),
      stop([6.9, 2.2], 'Shower sitting down', { time: '07:20', via: [[9.4, 2.4], [8.4, 1.1]] }),
      stop([22.6, 13.0], 'Kettle on; wave to Annelies passing the kitchen window', { time: '07:50', via: [[8.4, 1.1], [9.6, 3.4], [13.75, 5.4], [13.75, 7.2], [20.6, 7.2], [20.6, 12.4]] }),
      stop([17.9, 12.6], 'Water the seedlings in the winter garden', { time: '08:30', via: [[20.4, 10.2], [19.6, 10.2]] }),
      stop([10.4, 12.9], 'Three hours at the loom', { time: '09:00', via: [[15.6, 10.2], [14.4, 10.2]] }),
      stop([29.9, 12.6], 'Shoes on, sitting down', { time: '12:25', via: [[10.5, 9.2], [10.5, 7.2], [27.0, 7.2], [29.4, 8.4]] }),
      stop([29.6, 14.2], 'Out to the gallery: lunch at the long table', { time: '12:30' }),
    ] : [
      stop([11.4, 3.4], 'Awake; the skirting lights come on as feet touch the floor', { time: '02:40' }),
      stop([6.9, 2.2], 'Wet room: six steps, a sliding door, no threshold', { time: '02:41', via: [[9.6, 2.6], [8.4, 1.1]] }),
      stop([2.6, 3.6], 'Still coughing: sleep next door so the other one can', { time: '02:55', via: [[8.4, 1.1], [9.6, 3.4], [13.75, 5.4], [13.75, 7.2], [4.0, 7.2], [4.0, 6.0]] }),
      stop([22.6, 13.0], 'Kettle on at the gallery window', { time: '07:30', via: [[4.0, 6.0], [4.0, 7.2], [20.6, 7.2], [20.6, 12.4]] }),
      stop([17.2, 3.2], 'Breakfast on the loggia', { time: '08:00', via: [[20.6, 7.4], [18.6, 7.2], [17.0, 6.0]] }),
      stop([11.9, 12.8], 'Mend a chair leg in the workshop', { time: '09:30', via: [[17.0, 6.0], [17.0, 8.4], [15.6, 10.2], [14.4, 10.2]] }),
      stop([29.9, 12.6], 'Coat and shoes at the bench by the door', { time: '11:50', via: [[12.0, 9.4], [12.0, 7.2], [27.0, 7.2], [29.4, 8.4]] }),
      stop([29.6, 14.2], 'Out to the gallery and the lift', { time: '11:55' }),
    ])],
  });
}
const A = middleHome(false);
const B = middleHome(true);

// ---------------------------------------------------------------- home C: the corner home with a suite that has its own door
// Same 31.2 x 14.4 m. The west end is the corner of the building (windows north and west); the first 14.4 m of the
// court side is the party wall to the neighbouring stair and conservatory, so the gallery front runs from x = 14.4 to 31.2.
// The last 6 m is a self-contained suite (own front door, bedroom, shower room, sitting room with a kitchenette)
// joined to the home by one lockable door in the entry.
const C = (() => {
  const bed1 = room('bed1', 'bedroom', rect(0, 0, 6, 6), { name: 'Main bedroom', main: true, note: 'Corner room, light from two sides' });
  const wet1 = room('wet1', 'bath', rect(6, 0, 3.2, 3.6), { name: 'Wet room', note: 'Opens off the bedroom' });
  const dressing = room('dressing', 'dressing', rect(6, 3.6, 3.2, 2.4), { name: 'Dressing room' });
  const terrace = room('terrace', 'terrace', rect(9.2, 0, 5.2, 6), { name: 'Loggia', note: 'Level threshold' });
  const living = room('living', 'living', rect(14.4, 0, 7.2, 6), { name: 'Living room', note: 'Long view; kitchen light behind' });
  const study = room('study', 'study', rect(21.6, 0, 3.6, 6), { name: 'Study', note: 'A room to close the door on' });
  const sBed = room('sBed', 'guest', rect(25.2, 0, 6, 4.8), { name: 'Suite bedroom', note: 'Carer, daughter or a student lodger' });
  const wg = room('wg', 'wintergarden', rect(0, 6, 6, 3.6), { name: 'Garden hall', note: 'A winter garden where the hall ends in light' });
  const hall = room('hall', 'hall', rect(6, 6, 8.4, 2.4), { name: 'Hall', note: 'Bench, books, night lights' });
  const crossing = room('crossing', 'hall', rect(14.4, 6, 7.2, 2.4), { name: 'Crossing' });
  const hallIn = room('entry', 'entry', rect(21.6, 6, 3.6, 8.4), { name: 'Entry', note: 'Seat and shelf; the suite door is here' });
  const sLobby = room('sLobby', 'hall', rect(25.2, 4.8, 3.3, 3.6), { name: 'Suite lobby' });
  const sBath = room('sBath', 'bath', rect(28.5, 4.8, 2.7, 3.6), { name: 'Suite shower' });
  const bed2 = room('bed2', 'bedroom', rect(0, 9.6, 6, 4.8), { name: 'Second bedroom', note: 'Takes a care bed; its own door to the bathroom' });
  const bath2 = room('bath2', 'bath', rect(6, 8.4, 3, 6), { name: 'Bathroom', note: 'Bath and level shower' });
  const store = room('store', 'storage', rect(9, 8.4, 3, 6), { name: 'Store' });
  const wc = room('wc', 'wc', rect(12, 8.4, 2.4, 2.4), { name: 'WC' });
  const laundry = room('laundry', 'laundry', rect(12, 10.8, 2.4, 3.6), { name: 'Laundry' });
  const kitchen = room('kitchen', 'kitchen', rect(14.4, 8.4, 7.2, 6), { name: 'Kitchen', note: 'First window by the lift: everyone waves' });
  const sLiving = room('sLiving', 'studio', [[25.2, 8.4], [31.2, 8.4], [31.2, 12], [28.8, 12], [28.8, 14.4], [25.2, 14.4]], { name: 'Suite sitting room', note: 'Kitchenette, table for two, window to the gallery' });
  const sEntry = room('sEntry', 'entry', rect(28.8, 12, 2.4, 2.4), { name: 'Suite door' });
  const sBox = rect(25.2, 8.4, 6, 6);
  return unit({
    id: 'C', name: 'Corner home with a suite', occupants: 3, accessible: true, stepFree: true,
    description: 'A couple’s home at the corner of the building, with a 85 m² suite behind its own front door for a live-in carer, a grown child, or a student who trades rent for neighbourliness. One door in the entry joins the two; locked, they are neighbours. The second bedroom takes a care bed and has its own way into the bathroom.',
    outline: rect(0, 0, 31.2, 14.4),
    rooms: [bed1, wet1, dressing, terrace, living, study, sBed, wg, hall, crossing, hallIn, sLobby, sBath, bed2, bath2, store, wc, laundry, kitchen, sLiving, sEntry],
    doors: [
      entry('entry', { at: [23.4, 14.4], w: 1.0, hinge: 'end' }),
      entry('sEntry', { at: [30.0, 14.4], w: 1.0, hinge: 'end' }),
      door('entry', 'crossing', { kind: 'opening', w: 2.0 }), door('crossing', 'hall', { kind: 'opening', w: 2.0 }),
      open('crossing', 'living'), open('crossing', 'kitchen'),
      door('hall', 'wg', { kind: 'opening', w: 2.0 }),
      door('wg', 'bed1', { w: 0.95, at: [5.0, 6], into: 'bed1', hinge: 'end' }),
      door('wg', 'bed2', { w: 0.95, at: [5.0, 9.6], into: 'bed2', hinge: 'end' }),
      door('bed1', 'wet1', { kind: 'sliding', w: 0.95, at: [6, 1.2] }),
      door('bed1', 'dressing', { kind: 'sliding', w: 0.95, at: [6, 4.8] }),
      door('bed2', 'bath2', { kind: 'sliding', w: 0.95, at: [6, 12.0] }),
      door('hall', 'bath2', { kind: 'sliding', w: 0.95, at: [7.5, 8.4] }),
      door('hall', 'store', { kind: 'sliding', w: 0.9, at: [10.5, 8.4] }),
      door('hall', 'wc', { kind: 'sliding', w: 0.95, at: [13.2, 8.4] }),
      door('kitchen', 'laundry', { kind: 'sliding', w: 0.9, at: [14.4, 12.6] }),
      door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [11.8, 6] }),
      door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [14.4, 2.0] }),
      door('living', 'study', { w: 0.95, at: [21.6, 4.8], into: 'study' }),
      door('entry', 'sLobby', { w: 0.95, at: [25.2, 7.2], into: 'sLobby' }),
      door('sLobby', 'sBed', { w: 0.95, at: [26.6, 4.8], into: 'sBed' }),
      door('sLobby', 'sBath', { kind: 'sliding', w: 0.9, at: [28.5, 6.0] }),
      door('sLobby', 'sLiving', { w: 0.95, at: [26.6, 8.4], into: 'sLiving' }),
      door('sEntry', 'sLiving', { kind: 'opening', w: 1.4, at: [30.0, 12.0] }),
    ],
    windows: [
      win('bed1', 'N', { w: 3.0 }), win('bed1', 'W', { w: 2.4, at: [0, 2.2] }), win('wet1', 'N', { w: 1.2, kind: 'high' }),
      win('living', 'N', { full: true }), win('study', 'N', { w: 2.0 }), win('sBed', 'N', { w: 3.0 }),
      win('wg', 'W', { full: true }), win('bed2', 'W', { w: 2.4 }),
      win('kitchen', 'S', { w: 3.6 }), win('sLiving', 'S', { w: 2.4, at: [27.0, 14.4] }),
    ],
    furniture: [
      // main bedroom
      against(bed1, 'S', 'bed.king', 1.2), f('bedside', 0.7, 5.58, { rot: 180 }), f('bedside', 3.05, 5.58, { rot: 180 }),
      against(bed1, 'E', 'cupboard', 2.2, { w: 1.6 }), f('armchair', 0.5, 0.5, { rot: 315 }), f('turn', 3.3, 1.4),
      f('shower.level', 7.9, 2.3), f('stool', 8.6, 2.95), against(wet1, 'E', 'wc', 0.9), against(wet1, 'N', 'basin', 1.2), f('turn', 6.35, 1.6),
      against(dressing, 'N', 'wardrobe', 0.4, { w: 2.6 }), against(dressing, 'E', 'shelves', 0.7, { w: 1.6 }),
      // loggia
      f('table.dining4', 11.2, 2.0), f('herbbed.high', 9.35, 0.15, { rot: 90 }), f('planter', 12.4, 0.15), f('rocker', 9.6, 4.4, { rot: 160 }),
      // living room
      f('rug', 16.2, 1.4, { w: 3.6, d: 2.6 }), f('sofa.3', 16.9, 3.9, { rot: 180 }), f('table.coffee', 17.45, 2.4), f('armchair', 19.9, 2.0, { rot: 80 }),
      f('armchair', 15.6, 3.3, { rot: 250 }), against(living, 'E', 'stove', 1.0), against(living, 'W', 'bookshelf', 3.5, { w: 2.2 }),
      // study
      against(study, 'N', 'desk', 1.0), against(study, 'E', 'bookshelf', 1.6, { w: 4.2 }), against(study, 'S', 'bookshelf', 1.2, { w: 2.0 }), f('armchair', 22.0, 2.3, { rot: 290 }),
      // hall and garden hall
      against(hall, 'N', 'bookshelf', 0.2, { w: 2.8 }), against(hall, 'S', 'bench', 2.2),
      f('tree.small', 2.6, 6.1), f('windowseat', 0.05, 6.9, { rot: 270 }), against(wg, 'S', 'planter', 0.9, { w: 2.4 }), f('table.side', 0.9, 6.25), f('plant', 0.3, 9.0),
      // second bedroom: a bed a carer can reach from both sides
      against(bed2, 'S', 'bed.double', 1.5), f('bedside', 1.0, 13.98, { rot: 180 }), against(bed2, 'E', 'wardrobe', 3.0, { w: 1.8 }), f('armchair', 0.4, 10.0, { rot: 300 }),
      f('bath', 8.15, 12.5), f('shower.level', 6.1, 13.1), against(bath2, 'E', 'wc', 2.4), against(bath2, 'E', 'basin', 1.0), f('turn', 6.5, 9.7),
      against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
      against(wc, 'S', 'wc', 0.4), against(wc, 'W', 'basin', 0.3),
      against(laundry, 'W', 'washer', 0.3), against(laundry, 'W', 'dryer', 0.95), against(laundry, 'S', 'sink.utility', 0.2), against(laundry, 'N', 'shelves', 0.5, { w: 1.8 }),
      // kitchen
      kitchenRun(kitchen, 'S', 0.8, { w: 4.4, sink: 1.5, hob: 3.4, fridge: 'end' }), f('table.dining6', 16.6, 9.0), against(kitchen, 'E', 'cupboard', 0.8, { w: 2.4 }), against(kitchen, 'E', 'oven', 3.3),
      f('turn', 17.2, 11.6), f('stool', 15.5, 13.3),
      // entry
      against(hallIn, 'E', 'coats', 3.2, { w: 2.0 }), against(hallIn, 'E', 'bootbench', 5.6, { w: 1.8 }), against(hallIn, 'W', 'cupboard', 3.0, { w: 2.4 }), f('table.side', 21.7, 13.8),
      // the suite
      against(sLobby, 'E', 'coats', 2.0, { w: 1.4 }),
      against(sBed, 'E', 'bed.double', 1.0), f('bedside', 30.75, 0.5, { rot: 90 }), against(sBed, 'W', 'wardrobe', 0.4, { w: 1.8 }), against(sBed, 'S', 'desk', 3.6),
      f('shower.level', 29.9, 7.1), against(sBath, 'E', 'wc', 0.5), against(sBath, 'N', 'basin', 0.9),
      kitchenRun(sBox, 'W', 1.4, { w: 2.6, sink: 0.3, hob: 1.6, fridge: 'end' }), f('table.dining4', 27.0, 10.0), f('sofa.2', 29.4, 8.6), f('armchair', 29.8, 10.4, { rot: 150 }),
      f('bootbench', 30.75, 12.3, { rot: 90, w: 1.4 }), f('coats', 28.8, 12.4, { rot: 270, w: 1.2 }),
    ],
    notes: [note('Lockable door between home and suite', [25.2, 9.0])],
    routes: [route('carer', 'A carer’s morning, without a ward', [
      stop([28.0, 11.0], 'Coffee in the suite; the call light is off', { time: '06:45' }),
      stop([23.4, 8.6], 'Through the joining door into the entry', { time: '07:00', via: [[26.6, 8.4], [26.6, 7.2], [25.2, 7.2]] }),
      stop([4.2, 12.2], 'Help Jan out of the care bed; the chair fits both sides', { time: '07:05', via: [[18.0, 7.2], [7.0, 7.2], [5.0, 8.4], [5.0, 9.6]] }),
      stop([7.2, 11.6], 'Shower through the bedroom’s own bathroom door', { time: '07:15', via: [[6.0, 12.0]] }),
      stop([17.6, 9.9], 'Breakfast for three at the kitchen table', { time: '08:00', via: [[7.5, 8.4], [7.5, 7.2], [15.6, 7.2]] }),
      stop([11.8, 3.2], 'Wheel out to the loggia; Mieke reads the paper', { time: '08:45', via: [[15.4, 7.4], [11.8, 7.0], [11.8, 6.0]] }),
      stop([30.0, 14.2], 'Carer leaves by her own door for the morning swim', { time: '09:15', via: [[11.8, 6.0], [13.0, 7.2], [23.0, 7.2], [25.2, 7.2], [26.6, 8.4], [29.8, 11.4]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- cores: a stair and a bed lift at each corner of the court
const lobbyPoly = [[64.8, 7.2], [72, 7.2], [72, 8.4], [68.4, 8.4], [68.4, 14.4], [64.8, 14.4]];
const cores = WING.flatMap((w, k) => [
  core(`s-${w}`, 'stair', rrect(68.4, 8.4, 3.6, 6, k), { name: `${CORNER[k]} stair` }),
  core(`l-${w}`, 'lift', rrect(62.4, 7.2, 2.4, 3, k), { name: `${CORNER[k]} lift`, cars: 1 }),
  core(`r-${w}`, 'riser', rrect(62.4, 10.2, 2.4, 1.8, k), { name: 'Riser' }),
]);
/** The lift landing every level has at each corner, with its doors. `walk` spaces on dwelling floors carry the landing name. */
const cornerLobby = (k, opts = {}) => {
  const w = WING[k];
  return {
    spaces: [
      space(`lobby-${w}`, 'lobby', rpoly(lobbyPoly, k), { name: `${CORNER[k]} landing`, ...opts }),
      space(`fstore-${w}`, 'store', rrect(62.4, 12, 2.4, 2.4, k), { name: 'Store', note: 'Wheelchairs, hoist slings, the floor’s vacuum', label: false }),
    ],
    doors: [
      door(`lobby-${w}`, `s-${w}`, { w: 1.0, at: rp([68.4, 11.4], k), into: `s-${w}` }),
      door(`lobby-${w}`, `l-${w}`, { kind: 'sliding', w: 1.1, at: rp([64.8, 8.7], k) }),
      door(`lobby-${w}`, `fstore-${w}`, { w: 0.9, at: rp([64.8, 13.2], k), into: `fstore-${w}` }),
    ],
  };
};

// ---------------------------------------------------------------- dwelling floors, levels 1 to 4
const CONS = [
  { name: 'Citrus house', note: 'Lemons, a round table, tea at four', host: 'The north landing' },
  { name: 'Palm house', note: 'Table tennis among the palms', host: 'The east landing' },
  { name: 'Fern house', note: 'A piano, and ferns that like the shade', host: 'The south landing' },
  { name: 'Jigsaw house', note: 'A puzzle always on the go; take a book', host: 'The west landing' },
];
function homeQuarter(k) {
  const w = WING[k];
  const lob = cornerLobby(k, { landing: w });
  const consFurn = [
    f('tree.small', 62.9, 0.5), f('tree.small', 69.6, 0.6), f('planter', 65.0, 0.2, { w: 2.4 }), f('herbbed.high', 62.6, 3.2), f('plant', 71.2, 6.4), f('plant', 62.7, 6.4),
    k === 0 ? [f('table.round', 66.2, 2.4), f('armchair', 69.9, 3.4, { rot: 100 })]
      : k === 1 ? [f('pingpong', 66.6, 2.6, { rot: 90 }), f('bench', 65.6, 6.5, { rot: 180 })]
        : k === 2 ? [f('piano.upright', 66.0, 5.9, { rot: 180 }), f('sofa.2', 66.2, 2.2), f('armchair', 69.6, 3.6, { rot: 100 }), f('table.coffee', 66.4, 3.6)]
          : [f('table.long', 65.6, 2.2, { w: 3.0 }), f('bookshelf', 71.5, 2.6, { rot: 90, w: 2.4 }), f('armchair', 69.7, 5.2, { rot: 160 })],
  ];
  return {
    units: [
      place('C', { at: rrect(0, 0, 31.2, 14.4, k)[0], rot: 90 * k, label: `C ${CORNER[(k + 3) % 4].toLowerCase()} corner` }),
      place(k % 2 ? 'B' : 'A', { at: rrect(31.2, 0, 31.2, 14.4, k)[0], rot: 90 * k, label: `${k % 2 ? 'B' : 'A'} ${['north-west', 'north-east', 'south-east', 'south-west'][k]}` }),
    ],
    spaces: [
      ...lob.spaces,
      space(`cons-${w}`, 'wintergarden', rrect(62.4, 0, 9.6, 7.2, k), CONS[k]),
      space(`gal-${w}`, 'gallery', [rrect(43.2, 14.4, 25.2, 3.6, k), rrect(68.4, 14.4, 3.6, 28.8, k)], { name: 'Garden gallery', note: k === 0 ? 'Open deck, glass screens in winter; a bench at every door' : null, outdoor: true, landing: w, label: k === 0 ? undefined : false }),
    ],
    doors: [
      ...lob.doors,
      door(`lobby-${w}`, `gal-${w}`, { kind: 'double', w: 1.8, at: rp([66.6, 14.4], k), into: `gal-${w}` }),
      door(`cons-${w}`, `lobby-${w}`, { kind: 'double', w: 1.8, at: rp([68.4, 7.2], k), into: `cons-${w}` }),
    ],
    windows: [win(`cons-${w}`, redge('N', k), { full: true })],
    furniture: rf([
      consFurn,
      // the landing: post, a bench by the lift
      f('mailboxes', 68.1, 8.5, { rot: 90, w: 2.0 }), f('bench', 64.85, 10.3, { rot: 270 }),
      // the gallery in front of this wing: a bench and a shelf at each front door, planters along the rail, a seat every 12 m or so
      f('bench', 57.4, 14.55), f('table.side', 59.6, 14.5), f('plant', 61.5, 14.5),
      f('bench', 24.2, 14.55), f('plant', 22.1, 14.5), f('plant', 30.8, 14.5), f('table.side', 28.7, 14.5),
      array(f('planter', 20.0, 17.3, { rot: 180 }), { nx: 8, dx: 5.6 }),
      f('bench.park', 28.6, 17.3, { rot: 180 }), f('bench.park', 39.4, 17.3, { rot: 180 }), f('bench.park', 50.6, 17.3, { rot: 180 }), f('bench.park', 62.0, 17.3, { rot: 180 }),
    ], k),
  };
}
const HQ = [0, 1, 2, 3].map(homeQuarter);
const home = floor({
  id: 'home', name: 'Home floor', levels: [1, 4], height: 3.6,
  description: 'Eight homes round the court, three front doors to a landing. The lift opens beside a conservatory; from there an open garden gallery runs past your neighbours’ kitchen windows to your own door, and on round the court as a 216 m level walk with a seat every 12 m.',
  units: HQ.flatMap((q) => q.units),
  spaces: [...HQ.flatMap((q) => q.spaces), space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the orchard court', label: false })],
  doors: HQ.flatMap((q) => q.doors),
  windows: HQ.flatMap((q) => q.windows),
  furniture: HQ.flatMap((q) => q.furniture),
  notes: [
    note('Open to the orchard court below', [43.2, 43.2]),
    note('Kitchen windows face the gallery', [53.0, 16.3]),
    note('Level walk: 216 m round', [43.2, 66.4]),
  ],
});

// ---------------------------------------------------------------- ground floor: the shared house, open to the street
// Four wings of shared rooms round a glazed cloister; in the middle of the orchard court a glass dining pavilion,
// so that the table everyone eats at is within 35 m of all four lifts.
const G = [0, 1, 2, 3].map((k) => cornerLobby(k));
const cloisterParts = [rect(14.4, 14.4, 54, 3.6), rect(68.4, 14.4, 3.6, 54), rect(18, 68.4, 54, 3.6), rect(14.4, 18, 3.6, 54)];
const R = {
  chairs: rect(0, 0, 12, 7.2), linen: rect(0, 7.2, 12, 7.2), street: rect(12, 0, 12, 14.4), goods: rect(24, 0, 12, 7.2), teachK: rect(24, 7.2, 12, 7.2),
  hall: rect(36, 0, 9.6, 14.4), cafe: rect(45.6, 0, 16.8, 14.4),
  shop: rect(62.4, 0, 9.6, 7.2), repair: rect(72, 0, 14.4, 14.4), workshop: rect(72, 14.4, 14.4, 16.8), library: rect(72, 31.2, 14.4, 14.4), music: rect(72, 45.6, 14.4, 16.8),
  toys: rect(79.2, 62.4, 7.2, 9.6), kids: rect(72, 72, 14.4, 14.4), sauna: rect(66, 72, 6, 4.8), steam: rect(57.6, 81.6, 4.8, 4.8), pool: rect(33.6, 72, 24, 14.4), changing: rect(24, 72, 9.6, 14.4),
  spa: rect(14.4, 79.2, 9.6, 7.2), lounge: rect(0, 79.2, 14.4, 7.2), plant: rect(0, 67.2, 7.2, 4.8), refuse: rect(7.2, 67.2, 7.2, 4.8), quiet: rect(0, 60, 14.4, 7.2),
  careLounge: rect(8.4, 45.6, 6, 14.4), gym: rect(0, 33.6, 14.4, 12), clinic: rect(0, 24, 14.4, 9.6), scooters: rect(0, 14.4, 7.2, 9.6),
  pavK: rect(45.6, 33.6, 7.2, 9.6),
};
const P = {
  thermal: [[57.6, 72], [66, 72], [66, 76.8], [72, 76.8], [72, 86.4], [62.4, 86.4], [62.4, 81.6], [57.6, 81.6]],
  orangery: [[33.6, 33.6], [45.6, 33.6], [45.6, 43.2], [52.8, 43.2], [52.8, 52.8], [33.6, 52.8]],
  memory: [[18, 43.2], [33.6, 43.2], [33.6, 52.8], [39.6, 52.8], [39.6, 68.4], [18, 68.4]],
  growing: [[52.8, 43.2], [68.4, 43.2], [68.4, 68.4], [46.8, 68.4], [46.8, 52.8], [52.8, 52.8]],
  careRoom: [[0, 45.6], [5.4, 45.6], [5.4, 48], [8.4, 48], [8.4, 50.4], [0, 50.4]],
};
const ground = floor({
  id: 'ground', name: 'Ground floor: the shared house', levels: 0, height: 4.8,
  description: 'Everything a day needs, round one glazed cloister. On the square: the café, a corner shop, the repair café and a room the street borrows. On the garden side: the bath house, a lift ride from every home in a dressing gown. In the orchard, a glass dining room within 35 m of all four lifts. Clinic, physiotherapy and a care suite so nobody leaves the building to recover.',
  spaces: [
    ...G.flatMap((g) => g.spaces),
    space('cloister', 'wintergarden', cloisterParts, { name: 'Cloister', note: 'Glazed winter walk, 216 m round, a seat every 14 m', walk: true, planting: false, host: 'The gardeners' }),
    // street wing
    space('chairs', 'store', R.chairs, { name: 'Chair store and green room' }),
    space('linen', 'service', R.linen, { name: 'House laundry and linen' }),
    space('street', 'hallroom', R.street, { name: 'The Street Room', note: 'Choir, films, the school play, polling day', host: 'Whoever booked it; the neighbourhood half the week' }),
    space('goods', 'service', R.goods, { name: 'Goods in and cold store' }),
    space('teachk', 'sharedkitchen', R.teachK, { name: 'Teaching kitchen', note: 'Six stations, two at seated height', host: 'Thursday: grandchildren bake' }),
    space('hall', 'lobby', R.hall, { name: 'Front hall', note: 'A public way through to the orchard by day' }),
    space('cafe', 'cafe', R.cafe, { name: 'Café', note: 'Open to the square from seven', host: 'Residents and neighbours, turn about' }),
    space('shop', 'shop', R.shop, { name: 'Corner shop', note: 'Bread, stamps, seeds, a swap shelf' }),
    // school wing
    space('repair', 'makerspace', R.repair, { name: 'Repair café', note: 'Bring a toaster, leave with a friend', host: 'The menders, Wednesdays and Saturdays' }),
    space('workshop', 'makerspace', R.workshop, { name: 'Workshop', note: 'Wood, metal, clay; shared with the school next door', host: 'The tool keeper' }),
    space('library', 'library', R.library, { name: 'Library', note: 'A fire, and chairs that are easy to get out of' }),
    space('music', 'music', R.music, { name: 'Music and dance room', note: 'Sprung floor, barre, a grand piano', host: 'Tea dance on Fridays' }),
    space('toys', 'toylibrary', R.toys, { name: 'Toy and game library' }),
    space('kids', 'nursery', R.kids, { name: 'Children’s corner', note: 'The nursery has it in the mornings, grandchildren after', host: 'The nursery next door' }),
    // bath house, on the garden side
    space('thermal', 'spa', P.thermal, { name: 'Hot and cold pools', note: 'Hot pool 38 °C, cold plunge, both with steps and a rail' }),
    space('sauna', 'sauna', R.sauna, { name: 'Sauna' }),
    space('steam', 'sauna', R.steam, { name: 'Steam room' }),
    space('pool', 'pool', R.pool, { name: 'Warm pool', note: '32 °C, 16 × 7 m, ramp and pool hoist', host: 'The bath keepers' }),
    space('changing', 'spa', R.changing, { name: 'Changing', note: 'Ceiling hoist, changing bed, level showers' }),
    space('spa', 'spa', R.spa, { name: 'Bath house door', note: 'Arrive by the south lift in your dressing gown' }),
    array(space('treat', 'spa', rect(0, 72, 4.8, 7.2), { name: 'Treatment', label: false }), { nx: 3, dx: 4.8 }),
    space('lounge', 'lounge', R.lounge, { name: 'Quiet lounge', note: 'Loungers, a fire, no talking' }),
    // care wing
    space('plant', 'plant', R.plant, { name: 'Plant' }),
    space('refuse', 'refuse', R.refuse, { name: 'Recycling' }),
    space('quiet', 'lounge', R.quiet, { name: 'Quiet room', note: 'For prayer, for grief, for nothing at all' }),
    array([space('care', 'care', P.careRoom, { name: 'Care room', label: false }), space('carewc', 'bath', rect(5.4, 45.6, 3, 2.4), { name: 'Wet room', label: false })], { ny: 3, dy: 4.8 }),
    space('carelounge', 'care', R.careLounge, { name: 'Care suite', note: 'Three rooms for short stays; a nurse by night', host: 'The house nurse' }),
    space('gym', 'gym', R.gym, { name: 'Physiotherapy gym', note: 'Parallel bars, mats, a view of the orchard' }),
    space('clinic', 'clinic', R.clinic, { name: 'Clinic', note: 'GP, nurse, podiatry, hearing' }),
    space('scooters', 'bikestore', R.scooters, { name: 'Scooter garage', note: 'Charging points, by the west lift' }),
    // the court: a dining pavilion in the middle of three gardens
    space('orangery', 'restaurant', P.orangery, { name: 'The Long Table', note: 'Dining room in the orchard: lunch for the house and the street', host: 'The cooks’ rota and two chefs' }),
    space('pavk', 'sharedkitchen', R.pavK, { name: 'Kitchen', note: 'Cooks from the court and roof beds' }),
    space('orchard', 'court', [rect(18, 18, 50.4, 15.6), rect(18, 33.6, 15.6, 9.6), rect(52.8, 33.6, 15.6, 9.6), rect(39.6, 52.8, 7.2, 15.6)], { name: 'Orchard court', note: 'Apples, pears, a swing; glass-roofed walks to the table', planting: 0.3 }),
    space('memory', 'garden', P.memory, { name: 'Memory garden', note: 'One looped path, no dead ends: pergola, pump, washing line, shed, red bench', host: 'The care suite', planting: 0.15 }),
    space('growing', 'growing', P.growing, { name: 'Kitchen garden', note: 'Beds at standing and seated height', outdoor: true, host: 'The growers', planting: 0.15 }),
  ],
  doors: [
    ...G.flatMap((g) => g.doors),
    // corner landings onto the cloister
    ...[0, 1, 2, 3].map((k) => door(`lobby-${WING[k]}`, 'cloister', { kind: 'double', w: 1.8, at: rp([66.6, 14.4], k), into: 'cloister' })),
    // street wing
    door('hall', 'out', { kind: 'double', w: 2.4, at: [40.8, 0], into: 'hall' }), door('hall', 'cloister', { kind: 'opening', w: 3.6, at: [40.8, 14.4] }),
    door('hall', 'cafe', { kind: 'opening', w: 3.0, at: [45.6, 8.4] }), door('hall', 'teachk', { kind: 'double', w: 1.6, at: [36, 10.8], into: 'teachk' }),
    door('cafe', 'out', { kind: 'glazed', w: 3.0, at: [54, 0] }), door('cafe', 'cloister', { kind: 'double', w: 1.8, at: [54, 14.4], into: 'cloister' }), door('cafe', 'shop', { kind: 'opening', w: 1.8, at: [62.4, 3.6] }),
    door('shop', 'lobby-n', { w: 1.0, at: [68.4, 7.2], into: 'shop' }), door('shop', 'out', { w: 1.0, at: [67.2, 0], into: 'shop' }),
    door('street', 'cloister', { kind: 'double', w: 1.8, at: [19.2, 14.4], into: 'cloister' }), door('street', 'out', { kind: 'double', w: 1.8, at: [15.6, 0], into: 'street' }), door('street', 'out', { kind: 'double', w: 1.8, at: [20.4, 0], into: 'street' }),
    door('street', 'chairs', { kind: 'double', w: 1.6, at: [12, 3.6], into: 'chairs' }), door('street', 'teachk', { w: 1.0, at: [24, 10.8], into: 'teachk' }),
    door('linen', 'out', { w: 1.0, at: [0, 10.8], into: 'linen' }), door('linen', 'lobby-w', { w: 1.0, at: [7.8, 14.4], into: 'linen' }),
    door('goods', 'out', { kind: 'double', w: 1.8, at: [30, 0], into: 'goods' }), door('goods', 'teachk', { w: 1.0, at: [33.6, 7.2], into: 'teachk' }),
    door('teachk', 'cloister', { kind: 'double', w: 1.6, at: [30, 14.4], into: 'cloister' }),
    door('scooters', 'lobby-w', { kind: 'double', w: 1.6, at: [7.2, 19.8], into: 'scooters' }), door('scooters', 'out', { kind: 'double', w: 1.6, at: [0, 19.2], into: 'scooters' }),
    // school wing
    door('repair', 'out', { kind: 'double', w: 1.8, at: [79.2, 0], into: 'repair' }), door('repair', 'shop', { w: 1.0, at: [72, 3.6], into: 'repair' }),
    door('repair', 'workshop', { kind: 'opening', w: 3.0, at: [79.2, 14.4] }),
    door('workshop', 'cloister', { kind: 'double', w: 1.8, at: [72, 22.8], into: 'workshop' }), door('workshop', 'out', { kind: 'double', w: 1.8, at: [86.4, 22.8], into: 'workshop' }),
    door('library', 'cloister', { kind: 'double', w: 1.6, at: [72, 38.4], into: 'library' }),
    door('music', 'cloister', { kind: 'double', w: 1.8, at: [72, 54], into: 'music' }),
    door('toys', 'lobby-e', { w: 1.0, at: [79.2, 66.6], into: 'toys' }), door('toys', 'kids', { kind: 'opening', w: 2.4, at: [82.8, 72] }),
    door('kids', 'lobby-e', { w: 1.0, at: [78.6, 72], into: 'kids' }), door('kids', 'out', { kind: 'double', w: 1.6, at: [86.4, 79.2], into: 'kids' }), door('kids', 'out', { kind: 'glazed', w: 2.4, at: [79.2, 86.4] }),
    // bath house
    door('lobby-s', 'spa', { kind: 'double', w: 1.6, at: [18.0, 79.2], into: 'spa' }), door('spa', 'changing', { kind: 'sliding', w: 1.2, at: [24, 82.8] }),
    door('changing', 'pool', { kind: 'sliding', w: 1.2, at: [33.6, 79.8] }), door('pool', 'thermal', { kind: 'sliding', w: 1.2, at: [57.6, 78.6] }),
    door('thermal', 'sauna', { w: 0.95, at: [69.0, 76.8], into: 'thermal' }), door('thermal', 'steam', { w: 0.95, at: [62.4, 84.0], into: 'thermal' }),
    door('pool', 'out', { kind: 'glazed', w: 3.6, at: [45.6, 86.4] }), door('thermal', 'out', { kind: 'glazed', w: 1.8, at: [64.2, 86.4] }),
    door('thermal', 'cloister', { w: 1.0, at: [63.6, 72], into: 'cloister' }),
    door('spa', 'lounge', { kind: 'sliding', w: 1.2, at: [14.4, 82.8] }),
    door('lounge', 'treat-1', { w: 0.95, at: [2.4, 79.2], into: 'treat-1' }), door('lounge', 'treat-2', { w: 0.95, at: [7.2, 79.2], into: 'treat-2' }), door('lounge', 'treat-3', { w: 0.95, at: [12.0, 79.2], into: 'treat-3' }),
    door('lounge', 'out', { kind: 'glazed', w: 2.4, at: [7.2, 86.4] }),
    // care wing
    door('plant', 'out', { w: 1.0, at: [0, 69.6], into: 'plant' }), door('refuse', 'cloister', { w: 1.2, at: [14.4, 69.6], into: 'refuse' }),
    door('quiet', 'cloister', { kind: 'double', w: 1.6, at: [14.4, 63.6], into: 'quiet' }),
    door('carelounge', 'cloister', { kind: 'double', w: 1.6, at: [14.4, 52.8], into: 'carelounge' }),
    ...[1, 2, 3].flatMap((i) => [
      door('carelounge', `care-${i}`, { kind: 'sliding', w: 1.1, at: [8.4, 44.4 + 4.8 * i] }),
      door(`care-${i}`, `carewc-${i}`, { kind: 'sliding', w: 0.95, at: [6.9, 43.2 + 4.8 * i] }),
    ]),
    door('gym', 'cloister', { kind: 'double', w: 1.6, at: [14.4, 39.6], into: 'gym' }), door('gym', 'clinic', { w: 1.0, at: [10.8, 33.6], into: 'gym' }),
    door('clinic', 'cloister', { kind: 'double', w: 1.6, at: [14.4, 28.8], into: 'clinic' }),
    // cloister to the gardens: a door near every lift and one on each axis
    door('cloister', 'orchard', { kind: 'glazed', w: 3.0, at: [40.8, 18] }), door('cloister', 'orchard', { kind: 'glazed', w: 2.4, at: [62.4, 18] }),
    door('cloister', 'orchard', { kind: 'glazed', w: 2.4, at: [18, 26.4] }), door('cloister', 'orchard', { kind: 'glazed', w: 1.8, at: [18, 38.4] }),
    door('cloister', 'orchard', { kind: 'glazed', w: 2.4, at: [68.4, 26.4] }), door('cloister', 'orchard', { kind: 'glazed', w: 1.8, at: [68.4, 38.4] }),
    door('cloister', 'orchard', { kind: 'glazed', w: 2.4, at: [43.2, 68.4] }),
    door('cloister', 'memory', { kind: 'glazed', w: 1.8, at: [18, 54] }), door('cloister', 'memory', { kind: 'glazed', w: 2.4, at: [24, 68.4] }),
    door('cloister', 'growing', { kind: 'glazed', w: 2.4, at: [68.4, 54] }), door('cloister', 'growing', { kind: 'glazed', w: 1.8, at: [63.0, 68.4] }),
    door('orchard', 'memory', { w: 1.2, at: [39.6, 60], into: 'memory' }), door('orchard', 'growing', { kind: 'opening', w: 1.8, at: [46.8, 63] }),
    // the dining pavilion
    door('orangery', 'orchard', { kind: 'glazed', w: 2.4, at: [39.6, 33.6] }), door('orangery', 'orchard', { kind: 'glazed', w: 2.4, at: [43.2, 52.8] }),
    door('orangery', 'memory', { kind: 'glazed', w: 1.8, at: [33.6, 48] }), door('orangery', 'growing', { kind: 'glazed', w: 1.8, at: [52.8, 48] }),
    door('pavk', 'orangery', { w: 1.0, at: [45.6, 41.4], into: 'pavk' }), door('pavk', 'orangery', { kind: 'opening', w: 2.4, at: [45.6, 37.6] }), door('pavk', 'orchard', { w: 1.0, at: [52.8, 38.4], into: 'pavk' }),
  ],
  windows: [
    win('street', 'N', { w: 2.0, at: [18.0, 0] }), win('street', 'N', { w: 1.6, at: [22.8, 0] }), win('street', 'N', { w: 1.6, at: [13.4, 0] }), win('chairs', 'N', { w: 2.4, kind: 'high' }), win('linen', 'W', { w: 2.4, kind: 'high', at: [0, 9.0] }),
    win('goods', 'N', { w: 2.4, kind: 'high', at: [26.4, 0] }), win('hall', 'N', { w: 2.0, at: [37.6, 0] }), win('hall', 'N', { w: 2.0, at: [44.0, 0] }),
    win('cafe', 'N', { w: 3.6, at: [48.6, 0] }), win('cafe', 'N', { w: 3.6, at: [59.4, 0] }), win('shop', 'N', { w: 2.4, at: [64.4, 0] }),
    win('repair', 'N', { w: 3.6, at: [75, 0] }), win('repair', 'N', { w: 3.0, at: [83.6, 0] }), win('repair', 'E', { count: 2, w: 3.6 }),
    win('workshop', 'E', { w: 3.6, at: [86.4, 17.6] }), win('workshop', 'E', { w: 3.6, at: [86.4, 28.2] }),
    win('library', 'E', { count: 3, w: 2.4 }), win('music', 'E', { count: 3, w: 3.0 }), win('toys', 'E', { w: 2.4 }),
    win('kids', 'E', { w: 3.0, at: [86.4, 74.6] }), win('kids', 'E', { w: 3.0, at: [86.4, 83.6] }), win('kids', 'S', { w: 3.0, at: [75, 86.4] }), win('kids', 'S', { w: 2.4, at: [83.8, 86.4] }),
    win('thermal', 'S', { w: 3.6, at: [69.0, 86.4] }), win('steam', 'S', { w: 1.2, kind: 'high' }),
    win('pool', 'S', { w: 6.0, at: [38.4, 86.4] }), win('pool', 'S', { w: 6.0, at: [52.8, 86.4] }),
    win('changing', 'S', { w: 3.0, kind: 'high' }), win('spa', 'S', { w: 3.0 }),
    win('lounge', 'S', { w: 3.0, at: [2.4, 86.4] }), win('lounge', 'S', { w: 3.0, at: [12.0, 86.4] }), win('lounge', 'W', { w: 3.0 }),
    win('treat-1', 'W', { w: 2.4 }),
    win('quiet', 'W', { count: 2, w: 1.8 }), win('care-1', 'W', { w: 2.4 }), win('care-2', 'W', { w: 2.4 }), win('care-3', 'W', { w: 2.4 }),
    win('gym', 'W', { count: 3, w: 2.4 }), win('clinic', 'W', { count: 2, w: 2.4 }), win('scooters', 'W', { w: 1.6, kind: 'high', at: [0, 16.2] }),
    // the cloister is glass to the gardens on all four sides
    win('cloister', 'S', { w: 8.0, at: [28, 18] }), win('cloister', 'S', { w: 8.0, at: [52, 18] }),
    win('cloister', 'W', { w: 4.6, at: [68.4, 21.8] }), win('cloister', 'W', { w: 6.0, at: [68.4, 32.5] }), win('cloister', 'W', { w: 6.0, at: [68.4, 46.8] }), win('cloister', 'W', { w: 6.0, at: [68.4, 62] }),
    win('cloister', 'N', { w: 8.0, at: [32, 68.4] }), win('cloister', 'N', { w: 8.0, at: [54, 68.4] }),
    win('cloister', 'E', { w: 4.6, at: [18, 21.8] }), win('cloister', 'E', { w: 6.0, at: [18, 32.5] }), win('cloister', 'E', { w: 6.0, at: [18, 46.8] }), win('cloister', 'E', { w: 6.0, at: [18, 62] }),
    // the pavilion is glass on every side
    win('orangery', 'N', { w: 3.6, at: [35.8, 33.6] }), win('orangery', 'N', { w: 3.6, at: [43.4, 33.6] }), win('orangery', 'W', { w: 6.0, at: [33.6, 38.0] }), win('orangery', 'W', { w: 2.4, at: [33.6, 51.0] }),
    win('orangery', 'S', { w: 6.0, at: [37.4, 52.8] }), win('orangery', 'S', { w: 6.0, at: [49.2, 52.8] }), win('orangery', 'E', { w: 2.4, at: [52.8, 45.0] }), win('orangery', 'E', { w: 2.4, at: [52.8, 51.0] }),
    win('pavk', 'N', { w: 3.0 }), win('pavk', 'E', { w: 2.4, at: [52.8, 35.6] }),
  ],
  furniture: [
    // the Street Room: a low stage, eighty chairs that live in the store, a piano
    f('stage', 12.4, 5.2, { w: 3.6, d: 6.0 }), f('piano.upright', 12.4, 11.6, { rot: 270 }), f('seats', 17.2, 4.4, { w: 5.6, d: 3.2 }), f('seats', 17.2, 8.4, { w: 5.6, d: 3.2 }), f('plant', 23.2, 13.4), f('plant', 23.2, 0.4),
    against(R.chairs, 'W', 'shelves', 0.6, { w: 6.0 }), against(R.chairs, 'S', 'shelves', 1.2, { w: 6.0 }), f('sofa.2', 2.0, 0.4), f('mirrorwall', 4.4, 0.2, { w: 3.0 }),
    array(f('washer', 0.6, 13.4, { rot: 180, w: 0.9, d: 0.9 }), { nx: 4, dx: 1.1 }), against(R.linen, 'N', 'shelves', 0.6, { w: 6.0 }), f('table.long', 2.4, 9.4, { w: 4.0, d: 1.2 }),
    // goods in
    against(R.goods, 'S', 'shelves', 0.6, { w: 6.0 }), against(R.goods, 'W', 'fridge', 0.6), against(R.goods, 'W', 'fridge', 1.4), against(R.goods, 'W', 'fridge', 2.2), f('desk', 33.6, 0.4), f('table.dining4', 33.8, 3.4),
    // teaching kitchen
    array(f('island', 25.2, 8.5, { w: 2.2, d: 1.0 }), { nx: 3, ny: 2, dx: 3.3, dy: 2.4 }), against(R.teachK, 'S', 'counter', 6.6, { w: 4.0 }), against(R.teachK, 'S', 'sink', 7.2), against(R.teachK, 'S', 'hob', 9.2), f('blackboard', 35.75, 8.0, { rot: 90, w: 1.6 }),
    // front hall: porter, post, somewhere to wait for a lift home
    against(R.hall, 'W', 'reception', 2.4), against(R.hall, 'E', 'mailboxes', 1.2, { w: 4.8 }), f('sofa.3', 42.9, 12.4, { rot: 180 }), f('bench', 36.2, 6.4, { rot: 270 }), f('plant', 44.8, 11.6), f('plant', 36.3, 13.6), f('bench', 44.9, 6.6, { rot: 90 }),
    // café
    against(R.cafe, 'S', 'bar.counter', 9.6, { w: 5.4 }), array(f('table.cafe', 47.4, 1.2), { nx: 6, dx: 2.4 }), array(f('table.rest4', 47.2, 4.8), { nx: 4, dx: 3.4 }),
    f('sofa.corner', 46.0, 11.8, { rot: 270 }), f('table.coffee', 48.4, 12.4), f('armchair', 50.2, 12.0, { rot: 90 }), f('table.round', 49.0, 8.2), f('bookshelf', 45.65, 2.0, { rot: 270, w: 3.0 }), f('plant', 61.6, 8.4),
    // corner shop
    against(R.shop, 'N', 'shelves', 4.2, { w: 2.6 }), f('shelves', 65.0, 3.0, { w: 3.0 }), f('reception', 68.6, 3.4, { rot: 90, w: 2.0 }), f('bookshelf', 62.45, 5.0, { rot: 270, w: 1.8 }),
    // repair café
    array(f('workbench', 73.2, 3.6, { w: 2.4, d: 0.9 }), { nx: 3, dx: 4.2 }), f('table.long', 74.0, 7.0, { w: 6.0 }), against(R.repair, 'S', 'toolwall', 0.6, { w: 4.2 }), against(R.repair, 'S', 'shelves', 10.2, { w: 3.6 }),
    f('bar.counter', 80.4, 10.2, { w: 3.6, d: 1.1 }), f('sewing', 85.2, 4.4, { rot: 90 }), f('sewing', 85.2, 6.0, { rot: 90 }), f('armchair', 73.0, 11.4, { rot: 300 }), f('plant', 85.6, 0.4),
    // workshop
    array(f('workbench', 73.4, 17.4), { nx: 2, ny: 3, dx: 3.6, dy: 2.6 }), f('tablesaw', 82.0, 17.2), f('lathe', 81.4, 20.6), against(R.workshop, 'E', 'toolwall', 4.6, { w: 4.8 }),
    f('kiln', 85.2, 29.8), f('wheel', 82.6, 29.0), f('wheel', 80.6, 29.0), against(R.workshop, 'S', 'shelves', 1.0, { w: 6.0 }), f('loom', 82.8, 25.4), f('printer', 73.0, 26.6), f('drawingtable', 76.6, 26.2),
    // library with a fire
    against(R.library, 'N', 'bookshelf', 0.6, { w: 9.0 }), against(R.library, 'S', 'bookshelf', 0.6, { w: 13.0 }), array(f('bookshelf', 73.4, 34.0, { w: 3.6, d: 0.6 }), { ny: 2, dy: 2.0 }),
    against(R.library, 'E', 'fireplace', 5.2, { w: 1.6 }), f('armchair', 83.6, 34.6, { rot: 60 }), f('armchair', 82.4, 36.4, { rot: 90 }), f('armchair', 83.6, 38.6, { rot: 120 }), f('sofa.2', 80.4, 35.8, { rot: 270 }), f('rug', 81.4, 35.2, { w: 3.6, d: 3.6 }),
    f('table.long', 78.2, 41.2, { w: 4.8 }), f('desk', 73.2, 41.4), f('plant', 85.6, 44.6),
    // music and dance
    against(R.music, 'N', 'mirrorwall', 1.0, { w: 8.0 }), f('barre', 73.2, 46.1, { w: 7.0 }), f('piano.grand', 82.8, 46.6), f('stage', 74.0, 57.4, { w: 8.0, d: 4.2 }), f('drums', 74.6, 58.0), f('piano.upright', 78.0, 60.8, { rot: 180 }),
    array(f('chair', 83.4, 51.0), { ny: 8, dy: 0.9 }), array(f('chair', 84.6, 51.0), { ny: 8, dy: 0.9 }),
    // toy library and children's corner
    against(R.toys, 'E', 'shelves', 1.0, { w: 4.0 }), against(R.toys, 'N', 'shelves', 1.6, { w: 4.0 }), f('toybox', 81.0, 68.8), f('table.cafe', 82.6, 66.0),
    f('playhouse', 73.0, 79.0), f('den', 73.0, 83.6), f('playmat', 77.4, 78.6), f('climber', 81.6, 81.6), f('toybox', 73.2, 76.6, { rot: 270 }), f('beanbag', 78.4, 82.2), f('beanbag', 79.6, 83.0),
    array(f('schooldesk', 80.4, 73.4), { nx: 2, ny: 2, dx: 2.0, dy: 1.8 }), f('cot', 75.2, 73.0), f('cot', 76.4, 73.0), f('easel', 85.0, 78.0, { rot: 90 }), f('pram', 78.0, 73.0),
    // hot and cold pools, sauna, steam
    f('hottub', 58.6, 73.2, { w: 3.2, d: 3.2 }), f('plunge', 62.6, 73.6, { w: 1.8, d: 1.8 }), f('shower.level', 58.0, 79.9), f('shower.level', 59.6, 79.9), f('stool', 58.4, 80.5), array(f('lounger', 64.0, 82.4), { nx: 4, dx: 1.8 }), f('lounger', 66.6, 78.0), f('lounger', 68.4, 78.0), f('plant', 71.0, 85.4), f('bench', 62.6, 78.0),
    f('sauna.bench', 66.2, 72.2, { w: 5.6 }), f('sauna.bench', 70.6, 73.6, { rot: 90, w: 3.0 }), f('stove', 66.2, 76.1, { rot: 180 }),
    f('sauna.bench', 57.8, 81.8, { rot: 270, w: 4.4 }), f('sauna.bench', 59.2, 85.0, { rot: 180, w: 3.0 }),
    // warm pool
    f('pool', 37.6, 74.6, { w: 16.0, d: 7.0 }), array(f('lounger', 38.0, 83.4), { nx: 4, dx: 1.5 }), array(f('lounger', 49.0, 83.4), { nx: 4, dx: 1.5 }), f('bench', 34.0, 76.0, { rot: 270 }), f('plant', 34.2, 85.2), f('plant', 56.6, 72.6), f('tree.small', 54.8, 82.6),
    // changing: a changing bed under a ceiling track, level showers with seats, two screened WCs
    against(R.changing, 'W', 'locker', 0.6, { w: 5.4 }), f('bench', 27.4, 73.6, { rot: 90 }), f('bench', 27.4, 75.8, { rot: 90 }), f('couch.exam', 32.6, 73.0), f('turn', 30.4, 73.4),
    array(f('shower.level', 24.2, 83.8), { nx: 3, dx: 1.5 }), f('stool', 24.6, 84.4), f('stool', 26.1, 84.4), f('wc', 32.8, 83.6, { rot: 90 }), f('wc', 32.8, 85.4, { rot: 90 }), f('basin.double', 29.2, 85.9, { rot: 180 }),
    f('set.flat', 31.6, 82.9, { w: 2.0, d: 0.1 }), f('set.flat', 31.6, 84.6, { w: 2.0, d: 0.1 }), f('turn', 29.6, 81.0),
    // bath house door, treatment rooms, quiet lounge
    f('reception', 19.4, 83.6, { rot: 180 }), against(R.spa, 'S', 'shelves', 0.6, { w: 3.0 }), f('sofa.2', 14.6, 80.6, { rot: 270 }), f('plant', 23.2, 79.6),
    array(f('massage', 1.2, 73.0), { nx: 3, dx: 4.8 }), array(f('basin', 3.6, 72.05), { nx: 3, dx: 4.8 }), array(f('chair', 3.6, 77.6), { nx: 3, dx: 4.8 }),
    array(f('lounger', 3.0, 81.6, { rot: 0 }), { nx: 5, dx: 1.6 }), against(R.lounge, 'W', 'fireplace', 2.6), f('armchair', 1.4, 84.6, { rot: 300 }), f('armchair', 11.6, 84.8, { rot: 200 }), f('plant', 13.6, 79.6), f('table.side', 12.8, 85.4),
    // plant, recycling
    f('raintank', 0.8, 68.2), f('raintank', 3.4, 68.2), against(R.refuse, 'N', 'shelves', 0.6, { w: 4.0 }), f('cupboard', 8.0, 70.6, { rot: 180, w: 3.0 }),
    // quiet room
    array(f('chair', 4.2, 62.2), { nx: 6, dx: 0.9 }), array(f('chair', 4.2, 64.2), { nx: 6, dx: 0.9 }), f('table.side', 1.2, 63.2), f('bench', 11.6, 62.8, { rot: 90 }), f('plant', 0.5, 60.5), f('piano.upright', 11.8, 60.1),
    // care suite: three rooms a family can sit in, each with its own wet room; a nurse base that looks like a kitchen table
    array([f('bed.single', 0.3, 47.6, { rot: 270 }), f('bedside', 0.2, 47.0, { rot: 270 }), f('armchair', 3.6, 46.0, { rot: 20 }), f('sofa.2', 3.2, 49.4, { rot: 180 }), f('turn', 2.8, 47.4),
      f('shower.level', 7.15, 45.7), f('wc', 5.45, 46.5, { rot: 270 }), f('basin', 6.2, 45.65)], { ny: 3, dy: 4.8 }),
    f('table.dining6', 10.4, 46.4), f('reception', 9.0, 55.6, { rot: 270, w: 2.0 }), f('sofa.2', 11.2, 58.8, { rot: 180 }), f('armchair', 13.2, 50.0, { rot: 100 }), f('plant', 13.6, 57.6),
    // physiotherapy gym
    f('barre', 1.0, 35.0, { w: 4.0 }), f('barre', 1.0, 36.0, { w: 4.0 }), array(f('mat', 1.2, 38.4), { nx: 4, dx: 1.2 }), f('treadmill', 7.4, 38.0), f('treadmill', 8.8, 38.0), f('weights', 11.4, 34.4), f('couch.exam', 7.0, 34.2, { rot: 90 }),
    against(R.gym, 'S', 'mirrorwall', 1.0, { w: 6.0 }), f('bench', 11.0, 43.6), f('plant', 13.6, 34.0), f('stool', 6.4, 42.6),
    // clinic: two consulting bays behind a screen, a place to wait
    f('couch.exam', 0.6, 24.6), f('desk', 2.4, 24.3), f('couch.exam', 0.6, 29.6), f('desk', 2.4, 31.0), f('basin', 0.05, 27.4, { rot: 270 }), f('set.flat', 0.4, 28.6, { w: 5.0, d: 0.12 }),
    f('bench', 9.2, 24.4), f('armchair', 12.6, 25.4, { rot: 90 }), f('armchair', 12.6, 26.8, { rot: 90 }), f('cupboard', 6.6, 32.9, { rot: 180, w: 2.4 }), f('massage', 6.6, 25.0), f('plant', 13.6, 32.8),
    // scooter garage
    array(f('bike', 0.6, 20.0), { nx: 4, dx: 1.2 }), f('workbench', 0.4, 14.6, { w: 2.4 }), f('pram', 5.6, 20.4), f('pram', 5.6, 22.0),
    // corner landings: a bench by each lift
    ...[0, 1, 2, 3].map((k) => rf(f('bench', 64.85, 10.3, { rot: 270 }), k)),
    // cloister: a seat every 14 m against the room side, planters on the glass side
    ...[0, 1, 2, 3].map((k) => rf([f('bench', 22.0, 14.55), f('bench', 34.0, 14.55), f('bench', 47.6, 14.55), f('bench', 59.6, 14.55),
      f('planter', 20.0, 17.3, { rot: 180 }), f('planter', 30.4, 17.3, { rot: 180 }), f('planter', 34.4, 17.3, { rot: 180 }), f('planter', 46.0, 17.3, { rot: 180 }), f('planter', 54.0, 17.3, { rot: 180 }), f('planter', 65.0, 17.3, { rot: 180 })], k)),
    // the Long Table: two long tables, round tables for six, tables for four, a fire, a piano
    f('table.long', 36.0, 44.4, { w: 7.2 }), f('table.long', 36.0, 49.2, { w: 7.2 }), f('table.round', 34.4, 34.8), f('table.round', 42.4, 35.0), f('table.round', 34.4, 39.6), f('table.round', 38.6, 39.4), f('table.round', 42.6, 39.8),
    array(f('table.rest4', 46.6, 44.0), { nx: 2, dx: 3.2 }), array(f('table.rest4', 46.6, 50.4), { nx: 2, dx: 3.2 }), f('fireplace', 36.2, 33.65), f('piano.upright', 33.7, 44.8, { rot: 270 }), f('plant', 52.0, 43.6), f('plant', 34.0, 52.0),
    against(R.pavK, 'N', 'counter', 0.4, { w: 6.4 }), against(R.pavK, 'N', 'range', 1.0), against(R.pavK, 'N', 'range', 2.4), against(R.pavK, 'N', 'sink', 4.6), against(R.pavK, 'E', 'fridge', 1.2), against(R.pavK, 'E', 'fridge', 2.0),
    f('island', 47.4, 36.4, { w: 3.0, d: 1.2 }), against(R.pavK, 'S', 'shelves', 2.4, { w: 4.4 }), f('kitchen.pass', 45.2, 36.4, { rot: 90 }),
    // orchard court: fruit trees, the children's end by the café, glass-roofed walks on the axes
    array(f('tree.small', 20.4, 20.4), { nx: 3, ny: 2, dx: 5.4, dy: 5.6 }), f('bench.park', 22.6, 31.4, { rot: 180 }), f('bench.park', 30.0, 31.4, { rot: 180 }), f('beehive', 19.0, 19.0),
    f('pergola', 38.4, 18.4, { w: 4.8, d: 15.0 }), f('bench.park', 36.2, 24.0, { rot: 270 }), f('bench.park', 43.4, 24.0, { rot: 90 }), f('tree', 46.0, 26.0), f('fountain', 46.8, 20.0),
    f('sandpit', 52.4, 20.2), f('swing', 56.8, 20.4), f('seesaw', 61.0, 20.0), f('hopscotch', 64.0, 20.4), f('bench.park', 54.6, 24.6, { rot: 180 }), f('table.round', 58.4, 27.6), f('tree.small', 64.2, 28.6), f('tree.small', 52.0, 28.6),
    f('pergola', 20.0, 35.2, { w: 7.0, d: 4.4 }), f('table.long', 21.6, 36.4), f('firepit', 29.6, 39.6), f('lawn', 19.0, 40.6, { w: 9.0, d: 2.2 }), f('tree.small', 30.2, 34.2),
    array(f('tree.small', 56.6, 34.6), { nx: 3, dx: 4.0 }), f('bench.park', 58.0, 41.6, { rot: 180 }), f('bench.park', 63.0, 41.6, { rot: 180 }), f('lawn', 56.0, 37.0, { w: 11.0, d: 4.0 }),
    f('pergola', 41.0, 53.2, { w: 4.4, d: 15.0 }), f('bench.park', 39.8, 56.0, { rot: 270 }), f('bench.park', 46.0, 64.0, { rot: 90 }), f('plant', 40.0, 66.0), f('plant', 46.1, 54.0),
    // memory garden: a lawn with one path round it, a landmark at every turn
    f('lawn', 22.4, 49.4, { w: 8.4, d: 13.6 }), f('fountain', 25.8, 55.4, { w: 1.6, d: 1.6 }), f('tree', 24.6, 58.6), f('pergola', 18.6, 44.0, { w: 4.4, d: 3.2 }), f('bench.park', 19.8, 44.4),
    f('bench.park', 29.6, 43.6), f('greenhouse', 35.8, 64.6, { w: 2.8, d: 3.2 }), f('airer', 20.0, 66.6), f('herbbed.high', 18.4, 56.6), f('herbbed.high', 18.4, 59.8), f('tree.small', 34.4, 54.4), f('tree.small', 31.0, 65.6),
    f('bench.park', 26.0, 64.6, { rot: 180 }), f('table.round', 34.8, 59.2), array(f('hedge', 38.9, 53.4, { rot: 90 }), { ny: 2, dy: 2.8 }), array(f('hedge', 38.9, 61.6, { rot: 90 }), { ny: 2, dy: 2.8 }), f('hedge', 20.0, 52.6, { w: 1.2 }),
    // kitchen garden: beds at standing height and at seated height, greenhouse, potting bench, compost, water
    array(f('herbbed.high', 54.4, 44.2), { nx: 5, dx: 2.4 }), array(f('herbbed', 54.4, 49.0), { nx: 4, dx: 3.0 }), array(f('herbbed.high', 48.4, 54.4, { rot: 90 }), { nx: 3, dx: 3.6 }), array(f('herbbed', 48.6, 57.2), { nx: 4, dx: 3.0 }),
    f('greenhouse', 63.6, 56.4), f('workbench', 60.4, 60.6), f('compost', 66.6, 66.6), f('compost', 65.4, 66.6), f('raintank', 66.0, 61.6), f('bench.park', 48.6, 67.0, { rot: 180 }), f('bench.park', 55.0, 67.0, { rot: 180 }),
    f('table.round', 52.6, 62.2), f('tree.small', 58.0, 63.4), f('tree.small', 66.0, 51.0),
  ],
  notes: [
    note('Front door', [40.8, 1.4]),
    note('Pool hoist and ramp', [39.6, 73.6]),
    note('Seated-height beds', [59.8, 52.2]),
    note('Loop path, 60 m', [26.6, 51.0]),
    note('School door', [84.0, 22.8]),
    note('Glass-roofed walk', [40.8, 29.6]),
  ],
});

// ---------------------------------------------------------------- roof: guest house, glasshouse, growing beds
const RF = [0, 1, 2, 3].map((k) => cornerLobby(k));
const ROOFROOM = [
  ['lounge', { name: 'Guests’ breakfast room', note: 'Family staying over wake up to the roof garden' }],
  ['growing', { name: 'Potting shed', note: 'Benches at two heights, the seed library', host: 'The growers' }],
  ['lounge', { name: 'Sky room', note: 'Tea, a telescope, the whole town below', host: 'The south landing' }],
  ['growing', { name: 'Glasshouse', note: 'Tomatoes, and the lemons in winter', host: 'The growers' }],
];
const roofWalkParts = cloisterParts;
const roof = floor({
  id: 'roof', name: 'Roof garden and guest house', levels: 5, height: 3.6,
  description: 'All four lifts come up to the roof. Four rooms for visiting family beside the north lift, a glasshouse and potting shed, a sky room, growing beds on the sunny wings and solar roofs on the others, and a pergola walk the whole way round.',
  spaces: [
    ...RF.flatMap((g) => g.spaces),
    ...[0, 1, 2, 3].map((k) => space(`top-${WING[k]}`, ROOFROOM[k][0], rrect(62.4, 0, 9.6, 7.2, k), ROOFROOM[k][1])),
    array(space('guest', 'guestsuite', rect(38.4, 0, 6, 5.4), { name: 'Guest room', label: false }), { nx: 4, dx: 6 }),
    space('guestway', 'corridor', rect(38.4, 5.4, 24, 1.8), { name: 'Guest corridor', label: false }),
    space('roofwalk', 'roofgarden', roofWalkParts, { name: 'Roof walk', note: 'Pergola loop, 216 m, a seat every 18 m', planting: 0.4 }),
    space('teagarden', 'roofgarden', [rect(0, 0, 38.4, 14.4), rect(38.4, 7.2, 24, 7.2)], { name: 'Guests’ garden and meadow', note: 'Wild until August; hives at the far end' }),
    space('pv-e', 'pv', rect(72, 0, 14.4, 62.4), { name: 'Solar roof', planting: false }),
    space('beds', 'roofgarden', rect(24, 72, 62.4, 14.4), { name: 'Growing roof', note: 'Raised beds, half at seated height; rain tanks' }),
    space('pv-w', 'pv', rect(0, 24, 14.4, 62.4), { name: 'Solar roof', planting: false }),
    space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the orchard court', label: false }),
  ],
  doors: [
    ...RF.flatMap((g) => g.doors),
    ...[0, 1, 2, 3].map((k) => door(`lobby-${WING[k]}`, 'roofwalk', { kind: 'double', w: 1.8, at: rp([66.6, 14.4], k), into: 'roofwalk' })),
    ...[0, 1, 2, 3].map((k) => door(`top-${WING[k]}`, `lobby-${WING[k]}`, { kind: 'double', w: 1.6, at: rp([68.4, 7.2], k), into: `top-${WING[k]}` })),
    door('top-n', 'guestway', { w: 1.0, at: [62.4, 6.3], into: 'guestway' }),
    ...[1, 2, 3, 4].map((i) => door('guestway', `guest-${i}`, { w: 0.95, at: [36.9 + 6 * i, 5.4], into: `guest-${i}` })),
    door('guestway', 'teagarden', { kind: 'glazed', w: 1.8, at: [50.4, 7.2] }),
    door('top-e', 'pv-e', { w: 1.0, at: [82.8, 62.4], into: 'top-e' }), door('top-s', 'beds', { kind: 'glazed', w: 2.4, at: [24, 82.8] }), door('top-w', 'pv-w', { w: 1.0, at: [3.6, 24], into: 'top-w' }),
  ],
  windows: [
    ...[0, 1, 2, 3].map((k) => win(`top-${WING[k]}`, redge('N', k), { full: true })),
    ...[1, 2, 3, 4].map((i) => win(`guest-${i}`, 'N', { w: 2.4 })),
    win('top-s', 'W', { w: 3.6 }), win('top-n', 'E', { w: 3.6 }), win('top-e', 'S', { w: 3.6 }), win('top-w', 'N', { w: 3.6 }),
  ],
  furniture: [
    // guest rooms: a double bed, a cot that comes out of the cupboard, a shower
    array([f('bed.double', 39.0, 0.2), f('wardrobe', 43.75, 0.4, { rot: 90, w: 1.6 }), f('shower', 43.4, 4.4, { rot: 180 }), f('basin', 42.6, 4.9, { rot: 180 }), f('armchair', 41.4, 3.0, { rot: 200 }), f('bed.cot', 38.6, 3.0)], { nx: 4, dx: 6 }),
    // breakfast room
    f('table.dining8', 63.4, 0.8), f('counter', 68.4, 6.5, { rot: 180, w: 3.0 }), f('sofa.2', 69.6, 1.0), f('plant', 62.8, 6.4),
    // potting shed (east), sky room (south), glasshouse (west): drawn in the north frame and turned
    rf([f('workbench', 63.0, 0.3, { w: 3.6 }), f('workbench', 67.4, 0.3, { w: 3.0, d: 0.9 }), f('shelves', 62.5, 2.0, { rot: 270, w: 3.6 }), f('toolwall', 71.75, 1.6, { rot: 90, w: 3.6 }), f('table.long', 65.2, 3.6, { w: 3.0 }), f('sink.utility', 71.3, 5.8, { rot: 90 })], 1),
    rf([f('sofa.corner', 62.6, 0.3), f('table.coffee', 65.6, 1.6), f('armchair', 67.4, 0.6, { rot: 20 }), f('table.round', 68.6, 3.0), f('bookshelf', 62.45, 3.6, { rot: 270, w: 2.6 }), f('stove', 66.2, 6.6, { rot: 180 })], 2),
    rf([array(f('herbbed.high', 63.0, 0.6), { nx: 4, dx: 2.2 }), array(f('planter', 63.0, 4.0, { w: 2.4 }), { nx: 3, dx: 3.0 }), f('tree.small', 63.4, 5.0), f('bench', 68.6, 6.5, { rot: 180 })], 3),
    // roof walk: pergola bays and seats on all four sides
    ...[0, 1, 2, 3].map((k) => rf([array(f('pergola', 20.0, 14.6, { w: 6.0, d: 3.2 }), { nx: 4, dx: 11.0 }), f('bench.park', 27.6, 14.6), f('bench.park', 38.6, 14.6), f('bench.park', 49.6, 14.6), f('bench.park', 60.6, 14.6),
      array(f('planter', 22.0, 17.3, { rot: 180 }), { nx: 4, dx: 11.0 })], k)),
    // guests' garden and meadow
    f('table.long', 44.0, 9.6), f('firepit', 52.0, 10.2), f('bench.park', 54.6, 12.6, { rot: 180 }), f('lounger', 57.6, 9.4), f('lounger', 59.0, 9.4), f('sandpit', 39.4, 9.6),
    f('tree', 30.0, 4.6), f('tree.small', 20.0, 8.8), f('tree.small', 9.0, 3.0), f('bench.park', 24.6, 11.6, { rot: 180 }), f('beehive', 1.2, 1.2), f('beehive', 2.2, 1.2), f('beehive', 3.2, 1.2), f('lawn', 12.0, 5.0, { w: 8.0, d: 6.0 }), f('bench.park', 4.0, 11.0, { rot: 180 }),
    // growing roof
    array(f('herbbed.high', 26.4, 73.4), { nx: 9, dx: 2.6 }), array(f('herbbed', 26.4, 77.0), { nx: 8, dx: 3.0 }), array(f('herbbed.high', 26.4, 81.6, { rot: 90 }), { nx: 6, dx: 3.6 }),
    f('greenhouse', 52.0, 73.0, { rot: 90 }), f('greenhouse', 57.4, 73.0, { rot: 90 }), f('compost', 50.4, 84.4), f('compost', 51.6, 84.4), array(f('raintank', 62.6, 82.8), { nx: 3, dx: 2.4 }),
    f('pergola', 71.0, 74.0, { w: 6.0, d: 4.2 }), f('table.long', 72.2, 75.2), f('bench.park', 80.0, 84.6, { rot: 180 }), f('tree.small', 82.0, 76.0), f('workbench', 63.4, 74.0),
    // solar roofs
    array(f('pv', 73.2, 1.6), { nx: 8, ny: 22, dx: 1.5, dy: 2.6 }), array(f('pv', 1.2, 27.0), { nx: 8, ny: 22, dx: 1.5, dy: 2.6 }),
  ],
  notes: [note('Open to the orchard court below', [43.2, 43.2]), note('Four guest rooms for family', [50.4, 3.6])],
});

// ---------------------------------------------------------------- the building
export default building({
  id: 'elder', name: 'The Garden house', phase: 'Older',
  tagline: 'Thirty-two step-free homes round an orchard court, over a bath house, a dining room in the orchard and workshops the whole street uses.',
  description: 'Homes for the last third of life, built so that nobody has to leave when their needs change. Each household has 418 m² on one level: a loggia and a winter garden, a wet room off the bedroom, a second bedroom for bad nights, a workshop or study, and a kitchen window onto a gallery where neighbours pass. Downstairs, a glazed cloister joins a warm pool, hot rooms, a clinic, a care suite for short stays, a library with a fire and a café on the square; the dining room stands in the orchard, within 35 m of every lift. Care comes to the home; the home never turns into a ward.',
  household: 2, residents: 72, storeys: 6, north: 45, minOutdoorDepth: 2.4,
  section: { y: 43.2 },
  plate: rect(0, 0, S, S),
  grid: { x: Array.from({ length: 13 }, (_, i) => +(i * 7.2).toFixed(1)), y: Array.from({ length: 13 }, (_, i) => +(i * 7.2).toFixed(1)), column: 0.4, columns: 'walls' },
  cores,
  units: { A, B, C },
  floors: [ground, home, roof],
  outdoor: [
    space('square', 'court', rect(0, -9.6, S, 9.6), { name: 'The square', note: 'Café terrace, the bus stop, the school gate opposite', planting: 0.4 }),
    space('poolgarden', 'garden', rect(0, S, S, 9.6), { name: 'Pool garden and nursery garden', note: 'Morning sun; the nursery plays at the east end', planting: 0.5 }),
  ],
  siteFurniture: [
    array(f('table.cafe', 47.0, -3.0), { nx: 6, dx: 2.4 }), array(f('tree', 6.0, -8.6), { nx: 7, dx: 12.0 }), f('bikerack', 33.0, -2.4), f('bikerack', 70.0, -2.4),
    f('bench.park', 38.0, -6.8), f('bench.park', 42.0, -6.8), f('fountain', 22.0, -6.0), array(f('table.rest4', 4.0, -2.6), { nx: 4, dx: 3.4 }), f('bench.park', 76.0, -1.0),
    array(f('lounger', 38.0, 87.6), { nx: 6, dx: 1.6 }), f('hottub', 60.6, 87.6), f('pergola', 48.6, 87.2, { w: 6.0, d: 3.6 }), f('table.long', 49.8, 88.0),
    f('swing', 74.0, 88.4), f('sandpit', 78.6, 88.0), f('slide', 83.0, 87.6), f('playhouse', 70.4, 88.4), f('tree', 30.0, 90.6), f('tree', 12.0, 90.0), f('bench.park', 4.0, 88.0), f('bench.park', 20.0, 94.0, { rot: 180 }),
    f('tree.small', 66.0, 92.6), f('hedge', 67.4, 87.0, { rot: 90, w: 8.0 }),
  ],
  routes: [
    route('swim', 'A morning swim and breakfast', [
      stop([15.2, 25.6], 'Out of the door of B south-west in a dressing gown; the neighbour’s kitchen light is on', { floor: 'home', time: '07:00' }),
      stop([16.2, 48.0], 'Along the gallery; a bench every 12 m if the hip says so', { floor: 'home', time: '07:02', via: [[16.2, 26.6]] }),
      stop([22.6, 77.4], 'South lift', { floor: 'home', time: '07:04', via: [[16.2, 69.6], [19.8, 70.6], [19.8, 73.6], [20.6, 77.4]] }),
      stop([19.6, 81.4], 'Out of the lift straight into the bath house door', { floor: 'ground', time: '07:05', via: [[22.6, 77.4], [20.4, 77.4], [18.0, 78.6]] }),
      stop([29.6, 78.4], 'Change; the ceiling hoist is there for those who need it', { floor: 'ground', time: '07:08', via: [[23.0, 82.8], [25.4, 82.8]] }),
      stop([36.6, 78.6], 'Down the ramp into warm water: twenty lengths', { floor: 'ground', time: '07:15', via: [[32.6, 79.8], [34.6, 79.8]] }),
      stop([61.4, 77.6], 'Hot pool, then thirty brave seconds in the cold one', { floor: 'ground', time: '07:45', via: [[36.4, 82.4], [56.4, 82.4], [57.6, 78.6]] }),
      stop([30.4, 79.4], 'Dressed', { floor: 'ground', time: '08:10', via: [[57.6, 78.6], [56.4, 82.4], [36.4, 82.4], [33.6, 79.8]] }),
      stop([38.6, 47.4], 'Breakfast at the Long Table, in through the memory garden', { floor: 'ground', time: '08:20', via: [[25.4, 82.8], [23.0, 82.8], [18.0, 79.2], [19.8, 75.0], [19.8, 72.0], [24.0, 70.2], [24.0, 68.4], [32.4, 62.0], [32.6, 48.0], [33.6, 48.0]] }),
    ]),
    route('wheels', 'On wheels: from bed to the garden to dinner', [
      stop([23.4, 15.4], 'Out of C west corner: the door has a shelf for the bag and no threshold', { floor: 'home', time: '10:00' }),
      stop([9.4, 22.4], 'West lift, 18 m along the gallery, deep enough for a bed', { floor: 'home', time: '10:02', via: [[17.0, 16.2], [15.6, 19.8], [11.2, 19.8], [9.4, 20.6]] }),
      stop([16.2, 24.6], 'Into the cloister: level, glazed, warm', { floor: 'ground', time: '10:04', via: [[9.4, 22.4], [10.4, 19.8], [15.4, 19.8]] }),
      stop([24.6, 39.4], 'Through the orchard to the pergola; apples within reach of a chair', { floor: 'ground', time: '10:10', via: [[16.2, 26.4], [18.0, 26.4], [20.0, 33.0]] }),
      stop([56.4, 48.0], 'Through the dining room to the seated-height beds: knees go under', { floor: 'ground', time: '10:30', via: [[30.0, 32.4], [39.6, 32.4], [39.6, 33.6], [40.6, 42.6], [44.6, 47.6], [52.8, 48.0]] }),
      stop([29.6, 10.6], 'Teaching kitchen: soup from what was picked, at the low station', { floor: 'ground', time: '16:30', via: [[52.8, 48.0], [44.6, 47.6], [40.6, 42.6], [39.6, 33.6], [40.8, 30.0], [40.8, 18.0], [38.0, 16.2], [30.0, 16.2], [30.0, 14.4]] }),
      stop([40.4, 47.6], 'Dinner at the long table', { floor: 'ground', time: '18:30', via: [[30.0, 14.4], [31.0, 16.2], [39.6, 16.4], [40.8, 18.0], [40.8, 30.0], [39.6, 33.6], [40.4, 42.8]] }),
      stop([9.4, 22.4], 'Home by the west lift, 50 m under glass and pergola', { floor: 'ground', time: '20:15', via: [[40.4, 42.8], [39.6, 33.6], [30.0, 30.0], [18.0, 26.4], [16.2, 25.0], [15.4, 19.8], [10.4, 19.8]] }),
    ]),
    route('sunday', 'A granddaughter’s Sunday', [
      stop([40.8, -4.4], 'Off the bus on the square', { floor: 'ground', time: '10:00' }),
      stop([40.8, 6.4], 'In at the front door; the porter knows her name', { floor: 'ground', time: '10:02', via: [[40.8, 0]] }),
      stop([51.0, 8.6], 'Hot chocolate; Grandpa is already at the round table', { floor: 'ground', time: '10:05', via: [[44.0, 8.4], [45.6, 8.4]] }),
      stop([58.2, 22.6], 'The swing in the orchard, in sight of the café', { floor: 'ground', time: '10:40', via: [[54.0, 12.0], [54.0, 14.4], [60.0, 16.2], [62.4, 18.0]] }),
      stop([78.6, 79.6], 'Children’s corner: the den, and the toy library to borrow from', { floor: 'ground', time: '11:30', via: [[66.0, 26.4], [68.4, 26.4], [70.2, 28.0], [70.2, 65.6], [72.0, 66.6], [77.4, 66.6], [78.6, 69.6], [78.6, 72.0]] }),
      stop([29.6, 10.6], 'Baking with Grandma in the teaching kitchen', { floor: 'ground', time: '14:00', via: [[78.6, 72.0], [78.6, 69.6], [77.4, 66.6], [72.0, 66.6], [70.2, 64.0], [70.2, 16.2], [30.0, 16.2], [30.0, 14.4]] }),
      stop([62.0, 8.6], 'North lift up to the roof', { floor: 'ground', time: '16:00', via: [[30.0, 14.4], [31.0, 16.2], [66.6, 16.2], [66.6, 14.4], [66.4, 9.6], [64.8, 8.7]] }),
      stop([34.0, 79.0], 'Picking tomatoes on the growing roof', { floor: 'roof', time: '16:05', via: [[66.4, 9.6], [66.6, 14.4], [70.2, 16.4], [70.2, 70.2], [40.0, 70.2], [34.0, 72.6]] }),
      stop([53.4, 2.6], 'Sleepover: a guest room by the breakfast room, cot in the cupboard', { floor: 'roof', time: '19:30', via: [[34.0, 70.2], [16.2, 70.2], [16.2, 16.2], [60.0, 16.2], [66.6, 15.0], [66.6, 14.4], [67.6, 8.2], [68.4, 7.2], [66.0, 6.3], [62.4, 6.3], [54.0, 6.3], [53.9, 5.4]] }),
    ]),
    route('wednesday', 'A widower’s Wednesday', [
      stop([71.6, 60.8], 'Pieter, B north-east, eighth month alone. The kitchen window shows the menders heading down', { floor: 'home', time: '09:30' }),
      stop([82.6, 67.0], 'Past the Palm house on his own landing: one game of table tennis', { floor: 'home', time: '09:35', via: [[70.2, 61.0], [70.2, 66.6], [72.0, 66.6], [77.4, 66.6], [79.2, 67.2]] }),
      stop([77.6, 63.4], 'East lift', { floor: 'home', time: '10:00', via: [[79.2, 67.2], [77.6, 66.0], [77.7, 64.8]] }),
      stop([79.0, 5.4], 'Repair café: he does the radios; two ten-year-olds from the school hold the torch', { floor: 'ground', time: '10:05', via: [[77.7, 64.8], [76.0, 66.6], [72.0, 66.6], [70.2, 64.0], [70.2, 23.6], [72.0, 22.8], [76.0, 19.0], [79.2, 14.4]] }),
      stop([40.0, 47.6], 'Lunch at the long table; a place is laid whether or not you booked', { floor: 'ground', time: '12:30', via: [[79.2, 14.4], [76.0, 19.0], [72.0, 22.8], [70.2, 25.0], [68.4, 26.4], [52.0, 31.0], [39.6, 32.6], [39.6, 33.6], [40.4, 42.8]] }),
      stop([82.6, 37.2], 'The library fire, the paper, half an hour asleep', { floor: 'ground', time: '14:00', via: [[40.4, 42.8], [39.6, 33.6], [44.0, 31.6], [60.0, 32.4], [66.0, 38.4], [68.4, 38.4], [72.0, 38.4], [78.0, 38.2]] }),
      stop([7.2, 63.4], 'The quiet room, because it is her birthday', { floor: 'ground', time: '16:00', via: [[72.0, 38.4], [70.2, 40.0], [70.2, 70.2], [16.2, 70.2], [16.2, 63.6], [14.4, 63.6]] }),
      stop([77.6, 63.4], 'Home by the east lift, with an invitation to Friday’s tea dance', { floor: 'ground', time: '16:40', via: [[14.4, 63.6], [16.2, 64.6], [16.2, 70.2], [70.2, 70.2], [70.4, 66.6], [72.0, 66.6], [76.0, 66.4], [77.7, 64.8]] }),
    ]),
  ],
});
