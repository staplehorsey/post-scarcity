// Sample building: "the Sample house". A small but real worked example for SCHEMA.md.
// (Phase H5 additions: the south-east wing is turned 16 degrees, so one flat and two maisonettes are placed at an angle with bar();
// every shared room says whether it is a residents' room or an open one; the landing lounge has a state the residents voted in.
// Phase H6: the open rooms are one neighbourhood venue from the city model (basis: 'demand') and three long-tail venues from the
// catalogue (basis: 'abundance'); no open room declares a catchment.)
// Sixteen 418 m2 homes on an H-shaped plate with two open courts: two levels of four flats (A, a corner house, and B, step-free),
// two levels of eight two-storey homes (D, a maisonette with an internal stair), a ground floor of commons and a roof garden.
// It shows every helper and rule of the toolkit: frames, suites, fractional placement, grid fill, window rhythm, sightlines,
// the sun study, per-level overrides and a second state of a floor, lift kinds, protected halls and second exits.
// Coordinates: metres, x east, y south (down). North is up.
import {
  building, floor, unit, level, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  frame, put, gridFill, windowRhythm, suite, sightline, bar,
} from '../schema.js';

// ---------------------------------------------------------------- the plate: an H, 67.2 x 43.2 m, two courts 19.2 x 9.6 m
// The south-east wing (26.4 x 16.8 m) is turned 16 degrees clockwise about its south-west corner, so the east court opens to the
// morning sun: 9.6 m wide where it leaves the landing, 16 m at its mouth. Everything in that wing is drawn square, as if it had not
// been turned, and swung into place as one group by turnSE(); homes are placed there with bar(). The wedge left between the wing
// and the landing (the joint) is 4.6 m wide at the court and nothing at the south: it is landing, and the wing's front doors open onto it.
const TURN = 16, PIVOT = [40.8, 43.2];
const se = ([x, y]) => { const r = (TURN * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r), dx = x - PIVOT[0], dy = y - PIVOT[1]; return [PIVOT[0] + dx * c - dy * sn, PIVOT[1] + dx * sn + dy * c]; };
const SE0 = se([40.8, 26.4]); // where the wing's north-west corner lands
/** Swing a group drawn in the wing's old, square position (its corner at 40.8, 26.4) into the turned wing. */
const turnSE = (items) => frame({ at: SE0, rot: TURN }, frame({ at: [-40.8, -26.4] }, items));
const seWing = [[40.8, 26.4], [67.2, 26.4], [67.2, 43.2], [40.8, 43.2]].map(se);
// the joint: a wedge of landing between the middle bay and the turned wing
const joint = [[40.8, 26.4], [SE0[0], 26.4], SE0, PIVOT];
const plate = [[0, 0], [67.2, 0], [67.2, 16.8], [48, 16.8], [48, 26.4], [SE0[0], 26.4], SE0, seWing[1], seWing[2], PIVOT, [0, 43.2], [0, 26.4], [19.2, 26.4], [19.2, 16.8], [0, 16.8]];

// ---------------------------------------------------------------- unit A: corner house, 26.4 x 16.8 m
// North and west are open; the south wall looks into the court for its first 19.2 m; the front door is on the east.
const A = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 7.2, 3.6), { note: 'Evening sun' });
  const study = room('study', 'study', rect(0, 3.6, 7.2, 3.0), { note: 'A room to close the door on' });
  const living = room('living', 'living', rect(7.2, 0, 8.4, 6.6), { note: 'Long view north' });
  const kitchen = room('kitchen', 'kitchen', rect(15.6, 0, 7.2, 6.6), { name: 'Kitchen and dining' });
  const pantry = room('pantry', 'pantry', rect(22.8, 0, 3.6, 3.6));
  const laundry = room('laundry', 'laundry', rect(22.8, 3.6, 3.6, 3.0));
  const gallery = room('gallery', 'hall', rect(7.2, 6.6, 19.2, 3.0), { name: 'Gallery', note: 'Books and pictures' });
  const studio = room('studio', 'studio', rect(0, 6.6, 7.2, 10.2), { name: 'Studio and workshop', note: 'Light from two sides' });
  const bed1 = room('bed1', 'bedroom', rect(7.2, 9.6, 6.0, 7.2), { name: 'Main bedroom', main: true, note: 'Looks into the court' });
  const ensuite = room('ensuite', 'bath', rect(13.2, 9.6, 3.0, 2.4), { name: 'Shower room' });
  const lobby = room('lobby', 'hall', rect(16.2, 9.6, 3.0, 2.4), { name: 'Lobby' });
  const bed2 = room('bed2', 'bedroom', rect(13.2, 12.0, 6.0, 4.8), { name: 'Bedroom 2' });
  const bath = room('bath', 'bath', rect(19.2, 9.6, 3.6, 3.0), { name: 'Bathroom' });
  const store = room('store', 'storage', rect(19.2, 12.6, 3.6, 4.2), { name: 'Store' });
  const hall = room('entry', 'entry', rect(22.8, 9.6, 3.6, 7.2), { name: 'Entry', note: 'Bags down, boots off' });
  return unit({
    id: 'A', name: 'Corner house', occupants: 2,
    description: 'A two-bedroom corner home with a studio lit from two sides and a loggia at the corner.',
    outline: rect(0, 0, 26.4, 16.8),
    rooms: [terrace, study, living, kitchen, pantry, laundry, gallery, studio, bed1, ensuite, lobby, bed2, bath, store, hall],
    doors: [
      entry('entry', { at: [26.4, 14.6], w: 1.0, hinge: 'end' }),
      // An open-plan home 28 m long needs a second way out: the back door through the laundry, onto the north landing.
      door('laundry', 'out', { escape: true, w: 0.9, at: [26.4, 4.1] }),
      door('entry', 'gallery', { kind: 'opening', w: 2.0 }),
      door('gallery', 'living', { kind: 'opening', w: 2.4, offset: 1.2 }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 2.4 }),
      door('living', 'study', { w: 0.85, into: 'study', offset: 0.3 }),
      door('gallery', 'kitchen', { w: 0.9, at: [22.1, 6.6], into: 'kitchen', hinge: 'end' }),
      door('kitchen', 'pantry', { w: 0.85, kind: 'sliding', offset: 2.5 }),
      door('gallery', 'laundry', { w: 0.85, into: 'laundry' }),
      door('gallery', 'studio', { kind: 'double', w: 1.6, into: 'studio' }),
      door('gallery', 'bed1', { w: 0.9, offset: 0.4, into: 'bed1' }),
      door('bed1', 'ensuite', { w: 0.8, kind: 'sliding' }),
      door('gallery', 'lobby', { kind: 'opening', w: 1.2 }),
      door('lobby', 'bed2', { w: 0.85, into: 'bed2', offset: 1.9, hinge: 'end' }),
      door('gallery', 'bath', { w: 0.85, into: 'bath', offset: 0.3 }),
      door('entry', 'store', { w: 0.85, kind: 'sliding', offset: 0.5 }),
    ],
    windows: [
      win('living', 'N', { full: true }), win('kitchen', 'N', { w: 4.2 }), win('pantry', 'N', { w: 0.9, kind: 'high' }),
      win('study', 'W', { w: 1.8 }), win('study', 'N', { w: 3.0 }),
      win('studio', 'W', { count: 3, w: 1.8 }), win('studio', 'S', { w: 4.2 }),
      win('bed1', 'S', { w: 3.0 }), win('bed2', 'S', { w: 2.4 }),
    ],
    furniture: [
      // terrace: a table for six and herbs
      f('table.dining6', 0.6, 0.6), against(terrace, 'N', 'planter', 3.2, { w: 3.6 }), f('lounger', 5.2, 1.4, { rot: 20 }), f('plant', 6.6, 3.0),
      // study
      against(study, 'W', 'desk', 0.6), against(study, 'S', 'bookshelf', 2.2, { w: 3.6 }), f('armchair', 4.6, 3.8, { rot: 160 }),
      // living
      f('rug', 9.3, 1.5, { w: 3.6, d: 2.6 }), f('sofa.3', 10.0, 3.9, { rot: 180 }), f('sofa.2', 8.1, 1.9, { rot: 270 }), f('table.coffee', 10.5, 2.4),
      f('armchair', 13.3, 1.4, { rot: 50 }), against(living, 'S', 'bookshelf', 4.2, { w: 3.6 }), f('piano.upright', 13.9, 3.0, { rot: 90 }), f('plant', 7.4, 0.3),
      // kitchen and dining
      kitchenRun(kitchen, 'S', 0.3, { w: 3.6, sink: 0.5, hob: 2.3, fridge: 'end' }), f('island.stools', 17.2, 2.9, { rot: 180 }), f('table.dining8', 17.8, 0.5),
      // pantry, laundry
      against(pantry, 'E', 'shelves', 0.2, { w: 3.2 }), against(pantry, 'N', 'shelves', 0.2, { w: 2.2 }),
      // the washer wall is on the west so the back door on the east stays clear
      against(laundry, 'W', 'washer', 0.3), against(laundry, 'W', 'dryer', 0.95), against(laundry, 'W', 'sink.utility', 1.7), against(laundry, 'N', 'airer', 1.3, { w: 1.3 }),
      // gallery
      against(gallery, 'N', 'bookshelf', 9.0, { w: 5.4 }), against(gallery, 'S', 'bench', 4.2),
      // studio and workshop
      against(studio, 'S', 'workbench', 4.6, { w: 2.4 }), against(studio, 'E', 'toolwall', 4.2, { w: 3.0 }), f('easel', 1.6, 12.4, { rot: 315 }), f('drawingtable', 0.7, 8.0, { rot: 270 }),
      f('table.long', 3.0, 9.3, { rot: 90, w: 3.0 }), against(studio, 'E', 'shelves', 7.2, { w: 2.2 }),
      // main bedroom
      against(bed1, 'W', 'bed.king', 3.0), f('bedside', 7.25, 12.1, { rot: 270 }), f('bedside', 7.25, 14.5, { rot: 270 }), against(bed1, 'E', 'wardrobe', 2.7, { w: 3.6 }), f('armchair', 11.2, 15.6, { rot: 135 }),
      // shower room
      against(ensuite, 'N', 'shower', 2.05), against(ensuite, 'N', 'wc', 1.3), against(ensuite, 'N', 'basin', 0.5),
      // bedroom 2
      against(bed2, 'E', 'bed.double', 1.6), against(bed2, 'W', 'wardrobe', 0.3, { w: 2.4 }), against(bed2, 'S', 'desk', 0.4),
      // bathroom
      against(bath, 'E', 'bath', 0.4), against(bath, 'S', 'wc', 1.9), against(bath, 'S', 'basin', 0.8),
      // store and entry
      against(store, 'W', 'shelves', 0.3, { w: 3.6 }), against(store, 'S', 'shelves', 1.0, { w: 2.4 }), f('bike', 20.3, 14.2),
      against(hall, 'W', 'coats', 0.3, { w: 2.0 }), against(hall, 'W', 'bootbench', 4.8, { w: 1.8 }), against(hall, 'E', 'cupboard', 0.3, { w: 2.4 }),
    ],
    notes: [note('Morning coffee', [3.6, 2.7])],
    routes: [route('morning', 'A weekday morning at home', [
      stop([9.6, 13.4], 'Wake to light from the court', { time: '06:50' }),
      stop([14.7, 11.2], 'Shower', { time: '07:00', via: [[12.4, 11.0]] }),
      stop([18.4, 5.2], 'Coffee on at the hob', { time: '07:15', via: [[12.4, 10.6], [8.2, 10.6], [8.4, 8.2], [21.6, 8.2], [22.1, 6.6]] }),
      stop([3.6, 2.9], 'Breakfast on the terrace', { time: '07:30', via: [[16.2, 4.6], [9.4, 5.0], [8.2, 1.9], [7.2, 1.8]] }),
      stop([4.0, 11.5], 'Into the studio', { time: '08:30', via: [[7.2, 1.8], [8.4, 5.2], [9.4, 6.6], [8.4, 8.3], [7.2, 8.2]] }),
      stop([25.2, 14.6], 'Boots on, out to the landing', { time: '12:30', via: [[7.2, 8.0], [24.4, 7.9], [24.8, 11.4]] }),
    ]), route('supper', 'Friends for supper', [
      stop([25.2, 14.6], 'Six coats on the hooks by the door', { time: '18:40' }),
      stop([19.4, 4.6], 'Everyone ends up at the island', { time: '18:50', via: [[24.6, 11.0], [24.4, 8.1], [22.2, 7.6], [22.1, 6.6]] }),
      stop([21.0, 1.5], 'Supper at the big table by the north window', { time: '19:30' }),
      stop([11.2, 3.0], 'Coffee, and somebody plays the piano', { time: '21:15', via: [[16.4, 3.2]] }),
      stop([24.9, 5.0], 'Out the back way through the laundry', { time: '23:00', via: [[14.6, 5.4], [9.6, 6.6], [10.0, 8.2], [24.6, 8.0], [24.6, 6.6]] }),
    ])],
    sightlines: [
      sightline('sink', 'terrace', { name: 'The terrace from the sink' }),
      sightline('sink', 'studio', { name: 'The studio from the sink', require: false }),
    ],
  });
})();

// ---------------------------------------------------------------- unit B: step-free home, same footprint
const B = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 7.2, 3.6), { note: 'Level threshold' });
  const wg = room('wg', 'wintergarden', rect(0, 3.6, 7.2, 3.0), { note: 'Green all winter' });
  const living = room('living', 'living', rect(7.2, 0, 9.6, 6.6));
  const kitchen = room('kitchen', 'kitchen', rect(16.8, 0, 6.0, 6.6), { name: 'Kitchen and dining', note: 'Knee space at the sink' });
  const pantry = room('pantry', 'pantry', rect(22.8, 0, 3.6, 3.6));
  const laundry = room('laundry', 'laundry', rect(22.8, 3.6, 3.6, 3.0));
  // entry, gallery and lobby are a protected hall: every living room and bedroom opens onto it through a door
  const gallery = room('gallery', 'hall', rect(7.2, 6.6, 19.2, 3.0), { name: 'Gallery', note: 'A seat halfway along', protected: true });
  const bed1 = room('bed1', 'bedroom', rect(0, 6.6, 7.2, 6.0), { name: 'Main bedroom', main: true });
  const bath1 = room('bath1', 'bath', rect(0, 12.6, 3.6, 4.2), { name: 'Wet room', note: 'Five steps from bed' });
  const dressing = room('dressing', 'dressing', rect(3.6, 12.6, 3.6, 4.2));
  const workshop = room('workshop', 'workshop', rect(7.2, 9.6, 6.0, 7.2), { note: 'Bench at sitting height' });
  const wc = room('wc', 'wc', rect(13.2, 9.6, 3.0, 2.4));
  const lobby = room('lobby', 'hall', rect(16.2, 9.6, 3.0, 2.4), { name: 'Lobby', protected: true });
  const guest = room('guest', 'guest', rect(13.2, 12.0, 6.0, 4.8), { name: 'Guest or carer room' });
  const bath2 = room('bath2', 'bath', rect(19.2, 9.6, 3.6, 3.0), { name: 'Bathroom' });
  const store = room('store', 'storage', rect(19.2, 12.6, 3.6, 4.2), { name: 'Store' });
  const hall = room('entry', 'entry', rect(22.8, 9.6, 3.6, 7.2), { name: 'Entry', note: 'A seat by the door', protected: true });
  return unit({
    id: 'B', name: 'Step-free house', occupants: 2, accessible: true, stepFree: true,
    description: 'The same footprint planned for a couple growing older: level thresholds, 0.9 m doors, turning circles, a wet room off the bedroom and a room for a guest or carer.',
    outline: rect(0, 0, 26.4, 16.8),
    rooms: [terrace, wg, living, kitchen, pantry, laundry, gallery, bed1, bath1, dressing, workshop, wc, lobby, guest, bath2, store, hall],
    doors: [
      entry('entry', { at: [26.4, 14.6], w: 1.0, hinge: 'end' }),
      door('entry', 'gallery', { kind: 'opening', w: 2.0 }),
      door('gallery', 'living', { kind: 'double', w: 1.8, offset: 1.5, into: 'living' }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 2.4 }),
      door('living', 'wg', { kind: 'double', w: 1.6, into: 'wg' }),
      door('wg', 'terrace', { kind: 'glazed', w: 2.4, offset: 0.6 }),
      door('gallery', 'kitchen', { w: 0.9, at: [22.2, 6.6], into: 'kitchen', hinge: 'end' }),
      door('kitchen', 'pantry', { w: 0.9, kind: 'sliding', offset: 2.4 }),
      door('gallery', 'laundry', { w: 0.9, kind: 'sliding' }),
      door('gallery', 'bed1', { w: 0.95, into: 'bed1', offset: 1.7 }),
      door('bed1', 'bath1', { w: 0.9, kind: 'sliding', offset: 0.5 }),
      door('bed1', 'dressing', { w: 0.9, kind: 'sliding', offset: 2.2 }),
      door('gallery', 'workshop', { w: 1.0, into: 'workshop', offset: 0.4 }),
      door('gallery', 'lobby', { kind: 'opening', w: 1.5 }),
      door('lobby', 'wc', { w: 0.9, kind: 'sliding' }),
      door('lobby', 'guest', { w: 0.9, into: 'guest', offset: 1.9, hinge: 'end' }),
      door('gallery', 'bath2', { w: 0.9, kind: 'sliding', offset: 0.3 }),
      door('entry', 'store', { w: 0.9, kind: 'sliding', offset: 0.5 }),
    ],
    windows: [
      win('living', 'N', { full: true }), win('kitchen', 'N', { w: 3.6 }), win('pantry', 'N', { w: 0.9, kind: 'high' }),
      win('wg', 'W', { full: true }), win('bed1', 'W', { w: 3.0 }), win('bath1', 'W', { w: 1.2, kind: 'high' }),
      win('dressing', 'S', { w: 1.2, kind: 'high' }), win('workshop', 'S', { w: 3.6 }), win('guest', 'S', { w: 2.4 }),
    ],
    furniture: [
      f('table.dining4', 0.5, 0.6), against(terrace, 'N', 'herbbed.high', 2.4, { rot: 0, w: 2.4, d: 0.9 }), f('rocker', 5.6, 1.6, { rot: 30 }), f('plant', 6.5, 0.2),
      against(wg, 'S', 'planter', 3.4, { w: 3.0 }), f('armchair', 0.9, 3.75, { rot: 290 }), f('tree.small', 4.2, 4.2), f('plant', 6.6, 3.7), f('table.side', 2.0, 3.8),
      f('rug', 9.4, 1.5, { w: 3.6, d: 2.6 }), f('sofa.3', 10.1, 3.9, { rot: 180 }), f('armchair', 8.2, 2.1, { rot: 280 }), f('armchair', 13.4, 2.1, { rot: 80 }), f('table.coffee', 10.6, 2.4),
      against(living, 'S', 'bookshelf', 4.4, { w: 3.6 }), f('piano.upright', 15.0, 0.9, { rot: 90 }), f('stove', 7.4, 4.6, { rot: 270 }),
      kitchenRun(kitchen, 'S', 0.3, { w: 3.4, sink: 0.4, hob: 2.2, fridge: 'end', dishwasher: true }), against(kitchen, 'E', 'counter', 3.5, { w: 1.4 }), f('table.dining6', 18.6, 0.6), f('turn', 18.3, 3.6),
      against(pantry, 'E', 'shelves', 0.2, { w: 3.2 }), against(pantry, 'N', 'shelves', 0.2, { w: 2.2 }),
      against(laundry, 'E', 'washer', 0.3), against(laundry, 'E', 'dryer', 0.95), against(laundry, 'E', 'sink.utility', 1.7), against(laundry, 'N', 'airer', 0.3),
      against(gallery, 'N', 'bookshelf', 9.8, { w: 4.2 }), against(gallery, 'S', 'bench', 4.4),
      against(bed1, 'N', 'bed.king', 2.3), f('bedside', 1.8, 6.65), f('bedside', 4.15, 6.65), f('turn', 4.7, 9.7), f('armchair', 0.5, 10.6, { rot: 250 }), against(bed1, 'E', 'cupboard', 3.9, { w: 1.8 }),
      f('shower.level', 0.15, 15.4), against(bath1, 'E', 'wc', 3.3), against(bath1, 'E', 'basin', 1.5), f('turn', 0.8, 13.5), f('stool', 1.5, 15.9),
      against(dressing, 'E', 'wardrobe', 0.3, { w: 3.6 }), against(dressing, 'S', 'bench', 0.6),
      against(workshop, 'S', 'workbench', 0.6, { w: 3.0 }), against(workshop, 'W', 'toolwall', 2.4, { w: 3.0 }), against(workshop, 'E', 'shelves', 2.8, { w: 3.0 }), f('sewing', 9.4, 11.6, { rot: 180 }),
      against(wc, 'N', 'wc', 1.0), against(wc, 'N', 'basin', 2.0),
      against(guest, 'E', 'bed.double', 1.6), against(guest, 'W', 'wardrobe', 0.3, { w: 2.4 }), against(guest, 'S', 'desk', 0.4),
      against(bath2, 'E', 'bath', 0.4), against(bath2, 'S', 'wc', 1.9), against(bath2, 'S', 'basin', 0.8),
      against(store, 'W', 'shelves', 0.3, { w: 3.6 }), against(store, 'S', 'shelves', 1.0, { w: 2.4 }),
      against(hall, 'W', 'coats', 0.3, { w: 2.0 }), against(hall, 'W', 'bootbench', 4.8, { w: 1.8 }), against(hall, 'E', 'cupboard', 0.3, { w: 2.4 }), f('walker', 25.5, 12.9),
    ],
    routes: [route('evening', 'An evening without a single step', [
      stop([3.6, 1.8], 'Tea on the terrace, over the level threshold', { time: '17:30' }),
      stop([19.4, 4.2], 'Supper started at the sink, sitting down', { time: '18:15', via: [[7.2, 1.8], [12.0, 5.2], [17.6, 4.6]] }),
      stop([11.9, 3.2], 'The news, by the stove', { time: '20:00', via: [[16.8, 3.4]] }),
      stop([1.8, 14.2], 'A wet room five steps from bed', { time: '21:30', via: [[9.2, 6.0], [9.3, 8.1], [7.2, 8.8], [5.4, 9.6], [2.2, 12.6]] }),
      stop([3.6, 8.4], 'Bed, with the west window open', { time: '22:00', via: [[2.2, 12.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- unit D: a maisonette, 26.4 x 8.4 m on two levels
// Two of these sit side by side where one flat would be. The front door is at the east end on the lower level; the long north side
// and the west end are outside walls (windows only in the first 19.2 m, because the last bay faces the core when the home is mirrored).
// The stair has the same footprint on both levels. Hall, stair and upper landing are protected, and the upper level has its own
// door onto the landing of the floor above, so nobody upstairs depends on getting down through the home.
const D = (() => {
  // ---- lower level: living
  const terrace = room('terrace', 'terrace', rect(0, 0, 3.0, 8.4), { note: 'West sun over the court' });
  const living = room('living', 'living', rect(3.0, 0, 9.6, 8.4), { name: 'Living room' });
  const kitchen = room('kitchen', 'kitchen', rect(12.6, 0, 7.8, 6.9), { name: 'Kitchen', note: 'Sink under the window' });
  const hall = room('hall', 'hall', rect(12.6, 6.9, 10.2, 1.5), { name: 'Hall', protected: true });
  const pantry = room('pantry', 'pantry', rect(20.4, 0, 2.4, 2.1));
  const stair0 = room('stair0', 'stair', rect(20.4, 2.1, 2.4, 4.8), { name: 'Stair', protected: true });
  const wc = room('wc', 'wc', rect(22.8, 0, 3.6, 2.1));
  const hallway = room('entry', 'entry', rect(22.8, 2.1, 3.6, 6.3), { name: 'Entry', note: 'Boots, bags, the pram', protected: true });
  // ---- upper level: sleeping
  const bed1 = room('bed1', 'bedroom', rect(0, 0, 6.6, 8.4), { name: 'Main bedroom', main: true, note: 'Light from two sides' });
  const dressing = room('dressing', 'dressing', rect(6.6, 0, 1.8, 6.9));
  const bed2 = room('bed2', 'bedroom', rect(8.4, 0, 4.8, 6.9), { name: 'Bedroom 2' });
  const bath = room('bath', 'bath', rect(13.2, 0, 2.4, 6.9), { name: 'Bathroom' });
  const study = room('study', 'study', rect(15.6, 0, 4.8, 6.9), { name: 'Study', note: 'Becomes a third bedroom' });
  const store2 = room('store2', 'storage', rect(20.4, 0, 2.4, 2.1), { name: 'Linen' });
  const stair1 = room('stair1', 'stair', rect(20.4, 2.1, 2.4, 4.8), { name: 'Stair', protected: true });
  const hall2 = room('hall2', 'hall', rect(6.6, 6.9, 19.8, 1.5), { name: 'Upper landing', protected: true });
  const laundry = room('laundry', 'laundry', rect(22.8, 0, 3.6, 4.2));
  const store3 = room('store3', 'storage', rect(22.8, 4.2, 3.6, 2.7), { name: 'Store' });
  return unit({
    id: 'D', name: 'Maisonette', occupants: 3, floorToFloor: 3.6,
    description: 'A two-storey home: one long living floor that ends in a terrace, and the bedrooms upstairs, 26 m end to end instead of a flat twice as deep. Hall, stair and upper landing are a protected route, and the upper level has its own door to the landing above.',
    levels: [
      level({
        outline: rect(0, 0, 26.4, 8.4),
        rooms: [terrace, living, kitchen, hall, pantry, stair0, wc, hallway],
        doors: [
          entry('entry', { at: [26.4, 4.2], w: 1.0 }),
          door('entry', 'hall', { kind: 'opening', w: 1.2 }),
          door('hall', 'stair0', { kind: 'opening', w: 1.2 }),
          door('hall', 'kitchen', { kind: 'double', w: 1.6, at: [16.5, 6.9], into: 'kitchen' }),
          door('hall', 'living', { w: 0.9, into: 'living' }),
          open('living', 'kitchen'),
          door('living', 'terrace', { kind: 'glazed', w: 3.0 }),
          door('kitchen', 'pantry', { kind: 'sliding', w: 0.85, offset: 1.0 }),
          door('entry', 'wc', { w: 0.85, into: 'wc', offset: 0.3 }),
        ],
        windows: [win('living', 'N', { count: 2, w: 2.4 }), win('kitchen', 'N', { w: 3.0, at: [15.3, 0] })],
        furniture: [
          f('table.dining4', 0.8, 1.7), against(terrace, 'N', 'planter', 0.6, { w: 1.8 }), f('lounger', 1.1, 5.6), f('plant', 0.2, 7.7),
          f('rug', 4.6, 5.4, { w: 3.6, d: 2.6 }), against(living, 'S', 'sofa.3', 2.0), f('table.coffee', 5.5, 6.1), f('armchair', 8.2, 6.2, { rot: 250 }), against(living, 'S', 'bookshelf', 5.0, { w: 2.4 }),
          f('table.dining6', 9.6, 1.4), f('piano.digital', 3.4, 2.6, { rot: 270 }), f('plant', 3.2, 0.3),
          kitchenRun(kitchen, 'N', 0.6, { w: 4.2, sink: 0.5, hob: 2.3, fridge: 'end', dishwasher: true }), f('island', 14.0, 1.9, { w: 2.6, d: 1.0 }), f('hood', 15.35, 0.06),
          against(pantry, 'N', 'shelves', 0.2, { w: 2.0 }),
          against(wc, 'N', 'wc', 2.6), against(wc, 'N', 'basin', 1.6),
          against(hallway, 'E', 'bootbench', 3.2), against(hallway, 'W', 'coats', 0.4, { w: 1.8 }), against(hallway, 'S', 'cupboard', 1.4, { w: 2.0 }), f('pram', 25.5, 2.4),
          against(hall, 'S', 'coats', 3.0, { w: 1.8 }),
        ],
        notes: [note('Up to the bedrooms', [21.6, 4.5])],
      }),
      level({
        outline: rect(0, 0, 26.4, 8.4),
        rooms: [bed1, dressing, bed2, bath, study, store2, stair1, hall2, laundry, store3],
        doors: [
          door('hall2', 'stair1', { kind: 'opening', w: 1.2 }),
          door('hall2', 'bed1', { w: 0.9, into: 'bed1' }),
          door('bed1', 'dressing', { kind: 'sliding', w: 0.9, at: [6.6, 5.6] }),
          door('hall2', 'bed2', { w: 0.85, into: 'bed2', at: [10.8, 6.9] }),
          door('hall2', 'bath', { kind: 'sliding', w: 0.85 }),
          door('hall2', 'study', { w: 0.85, into: 'study', at: [18.0, 6.9] }),
          door('study', 'store2', { kind: 'sliding', w: 0.85, offset: 0.9 }),
          door('hall2', 'store3', { kind: 'sliding', w: 0.9 }),
          door('store3', 'laundry', { kind: 'sliding', w: 0.85 }),
          // the upper level's own way out, onto the landing of the floor above
          door('hall2', 'out', { escape: true, w: 0.9, at: [26.4, 7.65] }),
        ],
        windows: [
          win('bed1', 'W', { w: 3.6 }), win('bed1', 'N', { w: 2.4 }), win('bed2', 'N', { w: 1.8, offset: 0.6 }), win('bath', 'N', { w: 0.9, kind: 'high' }), win('study', 'N', { w: 1.8, at: [17.4, 0] }),
        ],
        furniture: [
          against(bed1, 'E', 'bed.king', 2.0), f('bedside', 6.15, 1.5, { rot: 90 }), f('bedside', 6.15, 3.85, { rot: 90 }), f('crib.bedside', 5.35, 1.05), against(bed1, 'W', 'windowseat', 5.6), f('armchair', 0.8, 0.8, { rot: 315 }), against(bed1, 'S', 'bookshelf', 1.0, { w: 2.4 }),
          against(dressing, 'E', 'wardrobe', 0.7, { w: 3.6 }), against(dressing, 'N', 'shelves', 0.1, { w: 1.0 }),
          against(bed2, 'W', 'bed.double', 1.5), against(bed2, 'E', 'wardrobe', 2.6, { w: 2.4 }), against(bed2, 'N', 'desk.homework', 2.8), f('toybox', 8.6, 5.9),
          against(bath, 'N', 'bath', 0.3), against(bath, 'N', 'shower', 1.35), against(bath, 'W', 'wc', 3.2), against(bath, 'E', 'basin.double', 3.0),
          against(study, 'N', 'desk', 1.0), against(study, 'W', 'bookshelf', 2.2, { w: 3.6 }), f('armchair', 18.6, 4.4, { rot: 200 }),
          against(store2, 'N', 'shelves', 0.2, { w: 2.0 }),
          against(laundry, 'N', 'washer', 0.3), against(laundry, 'N', 'dryer', 0.95), against(laundry, 'E', 'sink.utility', 1.4), against(laundry, 'W', 'airer', 1.6),
          against(store3, 'W', 'shelves', 0.2, { w: 2.3 }), against(store3, 'E', 'shelves', 0.2, { w: 2.3 }),
        ],
        notes: [note('Down to the kitchen', [21.6, 4.5])],
      }),
    ],
    routes: [route('school', 'A school morning on two floors', [
      stop([5.0, 2.9], 'Up at seven; the crib is an arm away', { lv: 1, time: '07:00' }),
      stop([14.4, 4.6], 'Teeth, and a queue for the bathroom', { lv: 1, time: '07:15', via: [[6.0, 7.4], [6.6, 7.65], [14.4, 7.6]] }),
      stop([21.6, 4.6], 'Down the stair', { lv: 1, time: '07:25', via: [[14.4, 7.6], [21.6, 7.6]] }),
      stop([21.6, 4.6], 'Into the hall', { lv: 0, time: '07:26' }),
      stop([15.3, 1.3], 'Porridge on; the court is in view from the sink', { lv: 0, time: '07:30', via: [[21.6, 7.6], [16.5, 7.4], [16.5, 6.0], [13.4, 4.0], [13.4, 1.4]] }),
      stop([10.5, 3.9], 'Breakfast at the table', { lv: 0, time: '07:45', via: [[13.2, 3.6]] }),
      stop([25.2, 4.6], 'Shoes, pram, out to the landing', { lv: 0, time: '08:15', via: [[12.0, 5.6], [12.2, 7.65], [22.0, 7.65], [24.4, 6.4]] }),
    ])],
    sightlines: [sightline('sink', 'terrace', { name: 'The terrace from the sink' })],
  });
})();

// ---------------------------------------------------------------- shared structure
// Two stairs at opposite ends of the middle bay, each with its lobby and refuge inside its footprint, 37 m apart door to door.
const cores = [
  core('s1', 'stair', rect(28.8, 2.4, 2.4, 7.2), { name: 'North stair', lobby: true, refuge: true }),
  core('s2', 'stair', rect(36, 33.6, 2.4, 7.2), { name: 'South stair', lobby: true, refuge: true }),
  core('lifts', 'lift', rect(31.2, 9.6, 4.8, 2.4), { name: 'Lifts', cars: 2, evac: true }),
  core('goods', 'lift', rect(19.2, 19.2, 3.6, 4.8), { name: 'Goods and robot lift', use: 'goods', through: true }),
  core('re', 'riser', rect(44.4, 19.2, 3.6, 4.8), { name: 'Riser' }),
];
// the circulation every floor shares: a hall north and south of a cross passage, a strip either side of each end room, and four window bays on the courts
const stripsN = [rect(26.4, 0, 2.4, 9.6), rect(38.4, 0, 2.4, 9.6)], stripsS = [rect(26.4, 33.6, 2.4, 9.6), rect(38.4, 33.6, 2.4, 9.6)];
const bays = [rect(19.2, 16.8, 3.6, 2.4), rect(19.2, 24, 3.6, 2.4), rect(44.4, 16.8, 3.6, 2.4), rect(44.4, 24, 3.6, 2.4)];
const streets = [
  rect(26.4, 9.6, 4.8, 2.4), rect(36, 9.6, 4.8, 2.4), rect(26.4, 12, 14.4, 4.8),
  rect(22.8, 16.8, 21.6, 2.4), rect(22.8, 24, 21.6, 2.4), rect(22.8, 19.2, 6.0, 4.8), rect(38.4, 19.2, 6.0, 4.8),
  rect(26.4, 26.4, 14.4, 4.8), rect(26.4, 31.2, 4.8, 2.4), rect(36, 31.2, 4.8, 2.4),
];
const northRoom = [rect(28.8, 0, 9.6, 2.4), rect(31.2, 2.4, 7.2, 7.2)], southRoom = [rect(28.8, 33.6, 7.2, 7.2), rect(28.8, 40.8, 9.6, 2.4)];
const island = rect(28.8, 19.2, 9.6, 4.8), backBlock = rect(31.2, 31.2, 4.8, 2.4);
const coreDoors = (walk) => [
  door(walk, 's1', { w: 1.0, at: [28.8, 3.6], into: 's1' }), door(walk, 's2', { w: 1.0, at: [38.4, 39.6], into: 's2' }),
  door(walk, 'lifts', { kind: 'sliding', w: 1.1, at: [32.4, 12] }), door(walk, 'lifts', { kind: 'sliding', w: 1.1, at: [34.8, 12] }),
  door(walk, 'goods', { kind: 'sliding', w: 1.4, at: [22.8, 21.6] }),
];
// daylight on the landings: a window at the end of each strip and in each court bay
const landingWindows = (id) => [
  win(id, 'N', { w: 1.5, at: [27.6, 0] }), win(id, 'N', { w: 1.5, at: [39.6, 0] }), win(id, 'S', { w: 1.5, at: [27.6, 43.2] }), win(id, 'S', { w: 1.5, at: [39.6, 43.2] }),
  win(id, 'W', { w: 1.5, at: [19.2, 18.0] }), win(id, 'W', { w: 1.5, at: [19.2, 25.2] }), win(id, 'E', { w: 1.5, at: [48, 18.0] }), win(id, 'E', { w: 1.5, at: [48, 25.2] }),
];
// a seat within fifteen metres of anywhere on the way home, a robot asleep on its dock by the goods lift
const landingFurniture = [
  f('bench', 26.5, 5.6, { rot: 270 }), f('bench', 40.25, 5.6, { rot: 90 }), f('bench', 26.5, 36.6, { rot: 270 }), f('bench', 40.25, 36.6, { rot: 90 }),
  f('bench', 20.2, 16.9), f('bench', 45.4, 16.9), f('bench', 45.4, 25.85, { rot: 180 }), f('bench', 32.8, 16.3, { rot: 180 }), f('bench', 32.8, 26.5),
  f('robot.dock', 19.4, 25.6, { rot: 180 }), f('plant', 22.1, 24.2), f('plant', 47.3, 25.7), f('plant', 40.2, 12.2),
];

// ---------------------------------------------------------------- floors of flats (levels 1 and 2)
// The room at the south end is a guest suite, drawn in its own frame with suite() and dropped onto the floor.
const guestSuite = suite('guest', {
  at: [28.8, 33.6], name: 'Guest suite',
  rooms: [
    room('sitting', 'lounge', rect(0, 0, 7.2, 4.2), { name: 'Guest sitting room', note: 'For a week of grandparents' }),
    room('bath', 'bath', rect(0, 4.2, 2.4, 5.4), { name: 'Guest shower room' }),
    room('bed', 'guestsuite', [[2.4, 4.2], [7.2, 4.2], [7.2, 7.2], [9.6, 7.2], [9.6, 9.6], [2.4, 9.6]], { name: 'Guest bedroom' }),
  ],
  doors: [door('sitting', '@street', { w: 1.0, at: [1.2, 0], into: 'sitting' }), door('sitting', 'bed', { w: 0.9, into: 'bed', at: [6.4, 4.2] }), door('bed', 'bath', { kind: 'sliding', w: 0.85, at: [2.4, 8.2] })],
  windows: [win('bed', 'S', { w: 2.4, at: [5.4, 9.6] }), win('bath', 'S', { w: 0.9, kind: 'high' })],
  furniture: [
    f('sofa.2', 4.6, 0.4, { rot: 90 }), f('table.coffee', 2.9, 1.2), f('armchair', 2.4, 2.9, { rot: 180 }), f('counter', 0.15, 2.0, { rot: 270, w: 1.8 }),
    f('bed.double', 3.4, 4.3), f('bedside', 2.9, 4.3), f('bedside', 4.95, 4.3), f('wardrobe', 7.3, 8.9, { w: 2.2, rot: 180 }),
    f('shower.level', 0.1, 4.3), f('wc', 0.1, 7.2, { rot: 270 }), f('basin', 0.1, 8.5, { rot: 270 }),
  ],
});
const flats = floor({
  id: 'home', name: 'Floors of flats', levels: [1, 2], height: 3.6,
  access: 'residents', // every shared room on a floor of homes is the residents' own: theirs to use, and theirs to re-fit by vote
  description: 'Four flats around two courts. The landing is circulation and is not counted as shared space; the lounge, the guest suite and the library that open off it are.',
  units: [
    place('A', { at: [0, 0], label: 'A north-west' }),
    place('B', { at: [40.8, 0], mirror: 'x', label: 'B north-east' }),
    place('B', { at: [0, 26.4], mirror: 'y', label: 'B south-west' }),
    // the turned wing: the same flat, set out with bar() by its centre and the way its long face looks (16 degrees east of north)
    place('A', { ...bar(26.4, 16.8, { at: se([54, 34.8]), bearing: TURN }), mirror: 'xy', label: 'A south-east' }),
  ],
  spaces: [
    space('street', 'landing', [...stripsN, ...stripsS, ...streets, ...bays, joint], { name: 'Landing' }),
    space('north', 'lounge', northRoom, { name: 'Landing lounge', note: 'Tea, post, a chair by the fire', host: 'The floor' }),
    space('books', 'library', island, { name: 'Landing library', note: 'Take one, leave one' }),
    space('bins', 'refuse', backBlock, { name: 'Recycling' }),
  ],
  suites: [guestSuite],
  doors: [
    door('street', 'north', { kind: 'opening', w: 1.8, at: [37.2, 9.6] }), door('street', 'north', { kind: 'opening', w: 1.5, at: [38.4, 1.2] }),
    door('street', 'books', { kind: 'opening', w: 2.4, at: [33.6, 19.2] }), door('street', 'books', { kind: 'opening', w: 2.4, at: [33.6, 24] }),
    door('street', 'bins', { w: 0.9, at: [33.6, 33.6], kind: 'sliding' }),
    coreDoors('street'),
  ],
  windows: [windowRhythm({ id: 'north', shape: rect(28.8, 0, 9.6, 2.4) }, 'N', { bay: 4.8, w: 2.4 }), landingWindows('street')],
  furniture: [
    landingFurniture,
    put({ shape: rect(31.2, 2.4, 7.2, 7.2) }, 'table.round', { fx: 0.5, fy: 0.42 }), f('sofa.2', 33.6, 0.3), f('armchair', 36.2, 0.5, { rot: 30 }), f('hearth', 31.25, 6.6, { rot: 270 }), f('mailboxes', 28.9, 2.08, { w: 2.2, rot: 180 }),
    against(island, 'N', 'bookshelf', 0.4, { w: 3.2 }), against(island, 'N', 'bookshelf', 6.0, { w: 3.2 }), f('armchair', 29.4, 22.6, { rot: 200 }), f('armchair', 36.6, 22.6, { rot: 160 }), f('table.side', 33.3, 22.9),
  ],
  // the same floor on another level, and in another year: names, hosts and furniture change, walls do not
  overrides: [{
    levels: 2, name: 'Floors of flats (level 2: the quiet floor)',
    spaces: { north: { name: 'Reading room', note: 'No screens, no talk before nine', host: 'The quiet floor' }, books: { name: 'Seed library', note: 'Swap day is the first Sunday' } },
    furniture: [f('bookshelf', 31.3, 2.6, { rot: 270, w: 4.2 }), f('table.long', 32.9, 3.4, { rot: 90, w: 3.0 }), f('armchair', 36.9, 7.4, { rot: 140 }), f('armchair', 29.2, 0.6, { rot: 20 }), f('armchair', 32.4, 0.6, { rot: 340 }),
      f('shelves', 29.2, 19.3, { w: 3.0 }), f('shelves', 35.0, 19.3, { w: 3.0 }), f('table.round', 32.5, 20.9, { w: 1.9, d: 1.9 })],
  }],
  // a state the residents voted in: the page shows the badge and labels the picker as the residents' choice
  states: [{
    id: 'refit', name: 'After this year’s re-fit', voted: 2031, by: 'the eight households of the landing', tally: { for: 6, against: 2 },
    spaces: { north: { name: 'Music corner', note: 'Voted in at the spring meeting', host: 'The Thursday players' } },
    furniture: [f('piano.baby', 35.6, 3.2), f('seats', 31.6, 6.0, { w: 3.4, d: 2.7 }), f('sofa.2', 29.2, 0.3), f('costume.rail', 34.2, 0.9)],
  }],
  sightlines: [sightline({ unit: 'A north-west', furniture: 'easel' }, { site: 'westcourt' }, { name: 'The west court from the studio' })],
});

// ---------------------------------------------------------------- floors of maisonettes (level 3 is their entry level, level 4 their bedrooms)
const maisonettes = (part) => [
  place('D', { at: [0, 0], part, label: 'D north-west 1' }), place('D', { at: [0, 8.4], mirror: 'y', part, label: 'D north-west 2' }),
  place('D', { at: [40.8, 0], mirror: 'x', part, label: 'D north-east 1' }), place('D', { at: [40.8, 8.4], mirror: 'xy', part, label: 'D north-east 2' }),
  place('D', { at: [0, 26.4], part, label: 'D south-west 1' }), place('D', { at: [0, 34.8], mirror: 'y', part, label: 'D south-west 2' }),
  // the two maisonettes of the turned wing, side by side at 16 degrees
  place('D', { ...bar(26.4, 8.4, { at: se([54, 30.6]), bearing: TURN }), mirror: 'x', part, label: 'D south-east 1' }), place('D', { ...bar(26.4, 8.4, { at: se([54, 39.0]), bearing: TURN }), mirror: 'xy', part, label: 'D south-east 2' }),
];
const endRoomDoors = [
  door('street', 'north', { kind: 'opening', w: 1.8, at: [37.2, 9.6] }), door('street', 'north', { kind: 'opening', w: 1.5, at: [38.4, 1.2] }),
  door('street', 'south', { kind: 'opening', w: 1.8, at: [30.0, 33.6] }), door('street', 'south', { kind: 'opening', w: 1.5, at: [28.8, 42.0] }),
  door('street', 'books', { kind: 'opening', w: 2.4, at: [33.6, 19.2] }), door('street', 'books', { kind: 'opening', w: 2.4, at: [33.6, 24] }),
  door('street', 'bins', { w: 0.9, at: [33.6, 33.6], kind: 'sliding' }),
];
const duplexEntry = floor({
  id: 'duplex-entry', name: 'Maisonettes: entry level', levels: 3, height: 3.6, access: 'residents',
  description: 'Eight two-storey homes, two where each flat is below. Eight front doors share the landing; the workroom and the toy library open off it.',
  units: maisonettes(0),
  spaces: [
    space('street', 'landing', [...stripsN, ...stripsS, ...streets, ...bays, joint], { name: 'Landing' }),
    space('north', 'cowork', northRoom, { name: 'Workroom', note: 'Four desks and a door that shuts', host: 'Whoever is working from home' }),
    space('south', 'toylibrary', southRoom, { name: 'Toy library', note: 'Borrow the train set for a week' }),
    space('books', 'lounge', island, { name: 'Tea point', note: 'Kettle always on' }),
    space('bins', 'refuse', backBlock, { name: 'Recycling' }),
  ],
  doors: [endRoomDoors, coreDoors('street')],
  windows: [windowRhythm({ id: 'north', shape: rect(28.8, 0, 9.6, 2.4) }, 'N', { bay: 4.8, w: 2.4 }), windowRhythm({ id: 'south', shape: rect(28.8, 40.8, 9.6, 2.4) }, 'S', { bay: 4.8, w: 2.4 }), landingWindows('street')],
  furniture: [
    landingFurniture,
    gridFill({ shape: rect(31.2, 2.4, 7.2, 7.2) }, 'desk', { dx: 3.2, dy: 3.0, margin: 0.9 }), f('printer', 29.0, 0.3), f('sofa.2', 33.4, 0.3),
    against({ shape: rect(28.8, 33.6, 7.2, 7.2) }, 'W', 'shelves', 0.6, { w: 4.0 }), f('playmat', 31.2, 35.4), f('toybox', 34.6, 34.0, { rot: 90 }), f('beanbag', 33.0, 38.6), f('den', 30.2, 41.0, { w: 1.3, d: 1.3 }), f('lockers', 35.8, 42.7, { rot: 180 }),
    against(island, 'W', 'counter', 0.6, { w: 2.4 }), f('table.cafe', 32.4, 20.9), f('table.cafe', 35.2, 20.9),
  ],
  sightlines: [sightline({ unit: 'D north-west 2', furniture: 'sink' }, { site: 'westcourt' }, { name: 'The west court from a maisonette kitchen' })],
});
const duplexUpper = floor({
  id: 'duplex-upper', name: 'Maisonettes: bedroom level', levels: 4, height: 3.6, access: 'residents',
  description: 'The upper level of the eight maisonettes. Each has its own escape door onto this landing; the quiet rooms of the house are up here.',
  units: maisonettes(1),
  spaces: [
    space('street', 'landing', [...stripsN, ...stripsS, ...streets, ...bays, joint], { name: 'Landing' }),
    space('north', 'library', northRoom, { name: 'Quiet room', note: 'Homework, letters, a nap' }),
    space('south', 'lounge', southRoom, { name: 'Morning room', note: 'South light, a long table' }),
    space('books', 'lounge', island, { name: 'Window seats' }),
    space('bins', 'refuse', backBlock, { name: 'Recycling' }),
  ],
  doors: [endRoomDoors, coreDoors('street')],
  windows: [windowRhythm({ id: 'north', shape: rect(28.8, 0, 9.6, 2.4) }, 'N', { bay: 4.8, w: 2.4 }), windowRhythm({ id: 'south', shape: rect(28.8, 40.8, 9.6, 2.4) }, 'S', { bay: 4.8, w: 2.4 }), landingWindows('street')],
  furniture: [
    landingFurniture,
    f('table.long', 32.6, 3.6, { rot: 90, w: 3.0 }), f('bookshelf', 31.3, 5.2, { rot: 270, w: 3.6 }), f('armchair', 29.2, 0.6, { rot: 20 }), f('armchair', 36.6, 0.6, { rot: 340 }),
    f('table.shared', 29.4, 35.2, { w: 4.2 }), f('sofa.2', 30.0, 38.6, { rot: 180 }), f('plant', 37.6, 41.0), f('piano.digital', 32.4, 42.7, { rot: 180 }),
    f('windowseat', 29.4, 19.3, { w: 3.0 }), f('windowseat', 34.8, 19.3, { w: 3.0 }), f('table.side', 33.3, 22.4),
  ],
});

// ---------------------------------------------------------------- ground floor
const restaurant = rect(0, 0, 19.2, 16.8), theatre = rect(40.8, 0, 19.2, 16.8), baths = rect(0, 26.4, 19.2, 16.8);
const classroom = rect(40.8, 33.6, 12, 9.6), makers = rect(52.8, 26.4, 14.4, 7.2), playCourt = rect(52.8, 33.6, 14.4, 9.6), playRoom = rect(40.8, 26.4, 12, 7.2);
const sharedKitchen = rect(19.2, 0, 7.2, 9.6), clinic = rect(19.2, 26.4, 7.2, 4.2), toilets = rect(19.2, 30.6, 7.2, 3.0), rehearsal = rect(60, 7.2, 7.2, 9.6), houseRoom = rect(31.2, 2.4, 7.2, 7.2);
const gardenParts = [rect(26.4, 33.6, 2.4, 9.6), rect(28.8, 33.6, 7.2, 7.2), rect(28.8, 40.8, 9.6, 2.4)];
// the cooking stations of the shared kitchen, drawn once about their own origin and placed twice with frame()
const station = (at, mirror = null) => frame({ at, mirror }, [f('island', 0, 0, { w: 2.8, d: 1.2 }), f('sink', 0.2, 0.3, { w: 0.6, d: 0.5 }), f('hob', 1.9, 0.3), f('stool', 0.5, 1.35), f('stool', 1.9, 1.35)]);
// Phase H6 (HOMES_SPEC.md, "supply-led abundance"): what the open rooms of the ground floor are.
//   One neighbourhood venue from the city model (basis: 'demand'): the restaurant is one whole standard restaurant (300 m2 in the
//   services model; the city needs 12.8 of them per 5-minute walk). Its catchment is the model's, so none is declared.
//   Three long-tail venues from the catalogue (basis: 'abundance'), each sized for what it holds, with no catchment claimed:
//   a test kitchen for 12 cooks (it also cooks for the restaurant), a sauna and bathing room for 40 bathers, a reading room of 40 seats.
// The theatre room, the coffee bar, the clinic room, indoor play, and the workshop are the residents' own.
const ground = floor({
  id: 'ground', name: 'Ground floor commons', levels: 0, height: 4.8,
  description: 'The shared rooms, each on the way to the lifts. Open to the neighbourhood: a restaurant (one whole standard restaurant of the city model), and three long-tail rooms built because the city can: a test kitchen, a bath house and a reading room. The residents keep a theatre room, a coffee bar, a health room, indoor play, a workshop and a garden room. Robots come and go by the goods lift on the west court.',
  acoustic: 'A 450 mm transfer slab with a floating floor above and a suspended ceiling below separates every room on this floor from the bedrooms over it.',
  spaces: [
    space('lobby', 'lobby', [...stripsN, stripsS[1], ...streets, bays[0], bays[2], bays[3], joint], { name: 'Lobby and street' }),
    space('lounge', 'lounge', northRoom, { name: 'House room', note: 'Post, papers, a fire in winter', host: 'Everyone', occupancy: 12, access: 'residents' }),
    space('restaurant', 'restaurant', [restaurant, rect(19.2, 9.6, 7.2, 7.2)], { name: 'Restaurant', note: 'Residents cook two nights a week', host: 'The cooks’ rota', occupancy: 80, access: 'open', basis: 'demand', venue: 'restaurants', count: 1 }),
    space('kitchen', 'sharedkitchen', sharedKitchen, { name: 'Test kitchen', note: 'Twelve cooks; it feeds the restaurant on Fridays', occupancy: 12, access: 'open', basis: 'abundance', venue: 'test-kitchen', capacity: 12 }),
    space('theatre', 'theatre', theatre, { name: 'Theatre room', note: 'Sets stay up between shows', host: 'The players', occupancy: 80, access: 'residents' }),
    space('plant', 'plant', rect(60, 0, 7.2, 7.2), { name: 'Plant room' }),
    space('rehearsal', 'rehearsal', rehearsal, { name: 'Rehearsal and props', occupancy: 6, access: 'residents', use: 'backstage' }),
    space('cafe', 'cafe', island, { name: 'Coffee bar', note: 'On the way to the lifts', occupancy: 16, access: 'residents' }),
    space('post', 'service', backBlock, { name: 'Parcels' }),
    space('robots', 'robotdepot', bays[1], { name: 'Robot dock' }),
    space('baths', 'spa', [baths, rect(19.2, 33.6, 7.2, 9.6)], { name: 'Bath house', note: 'Warm pool, hot tub, sauna: forty bathers', host: 'The bath keepers', occupancy: 36, access: 'open', basis: 'abundance', venue: 'sauna', capacity: 40 }),
    space('clinic', 'clinic', clinic, { name: 'Health room', note: 'The visiting nurse on Tuesdays', access: 'residents' }),
    space('toilets', 'toilets', toilets, { name: 'Toilets' }),
    space('gardenroom', 'park', gardenParts, { name: 'Garden room', note: 'Open to the south lawn', occupancy: 12, access: 'residents', use: 'lounge' }),
    // the turned wing: four rooms drawn square and swung 16 degrees as a group
    ...turnSE([
      space('play', 'park', playRoom, { name: 'Indoor play', note: 'Loud is fine here', occupancy: 16, access: 'residents' }),
      space('class', 'classroom', classroom, { name: 'Reading room', note: 'Forty seats at the quiet end of the wing', occupancy: 40, access: 'open', basis: 'abundance', venue: 'reading-room', capacity: 40, use: 'library' }),
      space('makers', 'makerspace', makers, { name: 'Workshop', host: 'The tool librarian', occupancy: 12, access: 'residents' }),
      space('playcourt', 'court', playCourt, { name: 'Covered play court', note: 'Open-sided, dry in the rain', covered: true }),
    ]),
  ],
  doors: [
    door('lobby', 'out', { kind: 'double', w: 1.8, at: [27.6, 0], into: 'lobby' }), door('lobby', 'out', { kind: 'double', w: 1.8, at: [39.6, 0], into: 'lobby' }), door('lobby', 'out', { kind: 'double', w: 1.6, at: [39.6, 43.2], into: 'lobby' }),
    door('lobby', 'lounge', { kind: 'opening', w: 1.8, at: [37.2, 9.6] }), door('lobby', 'lounge', { kind: 'opening', w: 1.5, at: [38.4, 1.2] }),
    door('lobby', 'restaurant', { kind: 'double', w: 1.8, at: [26.4, 14.4], into: 'restaurant' }),
    door('lobby', 'kitchen', { w: 1.0, at: [26.4, 5.0], into: 'kitchen' }), door('kitchen', 'restaurant', { kind: 'opening', w: 2.4, at: [19.2, 5.0] }),
    door('lobby', 'theatre', { kind: 'double', w: 1.8, at: [40.8, 14.4], into: 'theatre' }), door('theatre', 'out', { kind: 'double', w: 1.8, at: [50.4, 0], into: 'theatre' }),
    door('theatre', 'rehearsal', { kind: 'double', w: 1.6, at: [60, 12], into: 'rehearsal' }),
    door('plant', 'out', { w: 1.0, at: [67.2, 3.6], into: 'plant' }),
    door('lobby', 'cafe', { kind: 'opening', w: 3.6, at: [33.6, 19.2] }), door('lobby', 'cafe', { kind: 'opening', w: 3.6, at: [33.6, 24] }),
    door('lobby', 'post', { w: 1.0, at: [33.6, 31.2], kind: 'sliding' }),
    door('lobby', 'robots', { w: 1.2, at: [22.8, 25.2], kind: 'sliding' }),
    door('gardenroom', 'baths', { kind: 'double', w: 1.6, at: [26.4, 38.4], into: 'baths' }), door('baths', 'out', { kind: 'double', w: 1.6, at: [0, 34.8], into: 'baths' }),
    door('lobby', 'clinic', { w: 1.0, at: [26.4, 28.6], into: 'clinic' }), door('lobby', 'toilets', { w: 0.9, at: [26.4, 32.4], kind: 'sliding' }),
    door('lobby', 'gardenroom', { kind: 'opening', w: 1.8, at: [27.6, 33.6] }), door('lobby', 'gardenroom', { kind: 'opening', w: 1.8, at: [30.0, 33.6] }),
    door('gardenroom', 'out', { kind: 'glazed', w: 3.6, at: [32.4, 43.2] }),
    // glazed, so the play room can be watched from the coffee bar
    turnSE([
      door('lobby', 'play', { kind: 'double', w: 1.8, at: [40.8, 28.8], into: 'play', glazed: true }), door('lobby', 'class', { w: 1.0, at: [40.8, 38.4], into: 'class' }),
      door('play', 'makers', { w: 1.0, at: [52.8, 30], into: 'makers' }), door('class', 'playcourt', { kind: 'glazed', w: 2.4, at: [52.8, 38.4] }),
    ]),
    coreDoors('lobby'), door('goods', 'out', { kind: 'sliding', w: 1.4, at: [19.2, 21.6] }),
  ],
  windows: [
    win('restaurant', 'N', { count: 4, w: 3.0 }), win('restaurant', 'W', { count: 3, w: 3.0 }), win('restaurant', 'S', { count: 3, w: 3.6 }),
    win('theatre', 'N', { w: 1.8, kind: 'high', at: [44.4, 0] }), win('theatre', 'N', { w: 1.8, kind: 'high', at: [56.4, 0] }),
    win('baths', 'W', { w: 3.0, at: [0, 29.4] }), win('baths', 'W', { w: 3.0, at: [0, 40.2] }), win('baths', 'S', { count: 3, w: 3.6 }), win('baths', 'N', { count: 2, w: 3.6 }),
    win('baths', 'S', { w: 3.6, at: [22.8, 43.2] }), win('kitchen', 'N', { w: 3.6 }),
    // windows in the turned wing keep their names (S, E, N) inside the group; turnSE() gives each its true bearing
    turnSE([win('class', 'S', { count: 2, w: 3.6 }), win('makers', 'E', { w: 3.6 }), win('makers', 'N', { count: 2, w: 3.6 }), win('play', 'N', { w: 3.6, at: [50.4, 26.4] })]),
    windowRhythm({ id: 'lounge', shape: rect(28.8, 0, 9.6, 2.4) }, 'N', { bay: 4.8, w: 2.4 }),
    win('lobby', 'W', { w: 1.5, at: [19.2, 18.0] }), win('lobby', 'E', { w: 1.5, at: [48, 18.0] }), win('lobby', 'E', { w: 1.5, at: [48, 25.2] }),
  ],
  furniture: [
    // restaurant: tables set for dinner, a bar, a long table for the house, a deck oven
    gridFill(rect(0.6, 0.6, 14.0, 7.0), 'table.rest4', { dx: 3.2, dy: 3.2, margin: 0.6 }), array(f('table.rest2', 1.6, 8.2), { nx: 4, dx: 2.6 }),
    f('table.shared', 1.6, 11.6, { w: 6.6 }), f('table.round', 10.6, 11.4), against(restaurant, 'E', 'bar.counter', 10.6, { w: 4.8 }), f('piano.upright', 13.4, 15.65, { rot: 180 }), f('plant', 0.3, 15.9), f('plant', 18.4, 0.3), f('stove', 0.2, 9.9, { rot: 270 }),
    array(f('table.rest4', 20.3, 10.6), { nx: 2, dx: 3.0 }), f('oven.deck', 24.7, 15.5, { rot: 180 }),
    // shared kitchen: two cooking stations (one mirrored), a range wall, a hatch where the dish robot collects
    against(sharedKitchen, 'N', 'counter', 0.4, { w: 4.0 }), against(sharedKitchen, 'N', 'sink', 0.8), against(sharedKitchen, 'N', 'range', 4.6), f('hood', 23.85, 0.1),
    against(sharedKitchen, 'W', 'fridge', 0.9), against(sharedKitchen, 'W', 'fridge', 1.7), station([21.2, 2.4]), station([24.0, 7.9], 'xy'), against(sharedKitchen, 'S', 'parcel.hatch', 0.6), f('robot', 21.4, 8.6),
    // theatre room: a promenade set, a raked bank of seats, two ways out
    f('stage', 47.0, 2.0, { w: 7.0, d: 4.2 }), f('set.flat', 47.4, 2.2), f('set.flat', 51.2, 2.2), f('set.door', 49.9, 2.2), f('set.bed', 42.4, 6.4, { rot: 15 }), f('set.table', 56.6, 5.0),
    f('seats.bank', 46.4, 9.6, { w: 8.0, d: 4.5, rot: 180 }), f('piano.grand', 56.6, 13.0, { rot: 180 }), f('costume.rail', 41.2, 2.0, { rot: 270 }), f('armchair', 43.0, 12.2, { rot: 200 }),
    f('raintank', 61.0, 1.0), f('raintank', 64.0, 1.0), against(rehearsal, 'S', 'shelves', 0.4, { w: 6.0 }), against(rehearsal, 'E', 'costume.rail', 1.0), against(rehearsal, 'E', 'costume.rail', 3.4), f('drums', 61.0, 8.2), f('piano.digital', 62.8, 12.6),
    // coffee bar and house room
    against(island, 'W', 'bar.counter', 0.4, { w: 3.6 }), array(f('table.cafe', 32.4, 20.9), { nx: 2, dx: 2.6 }),
    f('sofa.3', 33.0, 0.3), f('hearth', 31.25, 6.0, { rot: 270 }), put({ shape: houseRoom }, 'table.round', { fx: 0.55, fy: 0.5 }), f('mailboxes', 28.9, 2.08, { w: 2.2, rot: 180 }), f('parcel.hatch', 36.9, 2.5, { rot: 0 }),
    f('bench', 26.5, 5.6, { rot: 270 }), f('bench', 40.25, 5.6, { rot: 90 }), f('bench', 32.8, 16.3, { rot: 180 }), f('bench', 32.8, 26.5), f('bench', 40.25, 34.2, { rot: 90 }), f('bench', 45.4, 16.9), f('bench', 20.2, 16.9),
    f('pram.park', 23.2, 17.0), f('bikerack', 41.2, 19.6, { rot: 90 }), f('scooter.bay', 38.9, 12.2), f('scooter', 39.0, 12.3),
    // robot dock
    f('robot.dock', 19.4, 24.2), f('robot.dock', 20.5, 24.2), f('robot.dock', 21.6, 24.2),
    // bath house: a pool with a ramp and a hoist, hot tub, plunge, sauna, treatment
    f('pool', 2.4, 29.4, { w: 9.6, d: 5.4 }), f('pool.ramp', 12.0, 29.6, { w: 1.4, d: 5.0 }), f('hoist.pool', 1.1, 31.4, { rot: 270 }), f('hottub', 14.8, 28.2), f('plunge', 15.4, 32.2),
    against(baths, 'S', 'sauna.tier', 0.6, { w: 3.0 }), f('sauna.stove', 3.8, 41.0), f('shower.level', 6.0, 42.0), f('shower.level', 7.3, 42.0), array(f('lounger', 2.6, 36.2), { nx: 4, dx: 1.7 }),
    f('couch.treatment', 16.6, 38.4), f('plant', 0.4, 26.8), f('tree.small', 10.4, 36.6), f('grab.rail', 11.9, 35.0, { rot: 0 }), f('call.point', 13.6, 35.02),
    against(rect(19.2, 33.6, 7.2, 9.6), 'W', 'lockers', 0.6, { w: 3.6 }), f('bench.changing', 22.6, 34.2, { rot: 90 }), f('bench', 22.4, 38.2, { rot: 90 }), f('wheelchair', 24.6, 41.6), against(rect(19.2, 33.6, 7.2, 9.6), 'S', 'nappy', 0.3),
    // clinic and toilets
    f('couch.exam', 19.5, 26.6), f('desk', 22.2, 26.5), f('basin', 19.25, 29.3, { rot: 270 }), f('armchair', 25.3, 29.5, { rot: 180 }),
    f('wc.accessible', 19.3, 30.7, { rot: 270 }), f('wc.row', 22.6, 30.7), against(toilets, 'S', 'basin', 0.4), against(toilets, 'S', 'basin', 1.2),
    // garden room: seated and standing growing beds, a ramp down to the lawn
    f('tree.small', 28.9, 34.0), f('growbed.seated', 29.2, 37.0), f('growbed.standing', 31.6, 37.0), f('table.round', 32.6, 34.0, { w: 1.9, d: 1.9 }), f('bench.park', 35.4, 42.5, { rot: 180 }), f('plant', 37.7, 41.0),
    f('ramp', 31.9, 43.3, { w: 1.5, d: 2.4, rise: 0.15 }),
    // indoor play, classroom, workshop, covered court: the furniture of the turned wing, swung with its rooms
    turnSE([
      f('climbing.wall', 41.0, 26.5, { w: 4.8 }), f('playhouse', 47.2, 27.2), f('playmat', 44.0, 30.0), f('den', 50.6, 26.9), f('toybox', 51.2, 32.6, { rot: 180 }), f('beanbag', 47.4, 31.4), f('water.play', 48.6, 29.6, { w: 2.4, d: 2.0 }),
      array(f('schooldesk', 42.6, 36.4), { nx: 3, ny: 3, dx: 2.6, dy: 2.2 }), against(classroom, 'N', 'blackboard', 3.6, { w: 4.8 }), against(classroom, 'E', 'bookshelf', 6.4, { w: 3.0 }),
      array(f('workbench', 55.4, 28.8), { nx: 3, dx: 3.4 }), against(makers, 'S', 'toolwall', 4.0, { w: 6.0 }), f('tablesaw', 64.6, 30.8), f('lathe', 60.4, 31.4), against(makers, 'W', 'shelves', 0.3, { w: 2.2 }),
      f('court.multi', 53.4, 34.2, { w: 6.6, d: 8.4 }), f('sandpit', 60.8, 34.2), f('swing', 60.8, 38.2), f('slide', 65.6, 34.4), f('hopscotch', 64.2, 39.2), f('bench.park', 61.0, 42.4, { rot: 180 }), f('hill', 63.6, 40.6, { w: 3.2, d: 2.4 }),
    ]),
  ],
  notes: [note('Front door', [27.6, 1.0]), note('Robots and deliveries', [17.4, 21.6])],
  sightlines: [sightline({ furniture: 'bar.counter', room: 'cafe' }, 'play', { name: 'Indoor play from the coffee bar' })],
});

// ---------------------------------------------------------------- roof
const roof = floor({
  id: 'roof', name: 'Roof garden', levels: 5, height: 3.0, roof: true, access: 'residents',
  description: 'A glasshouse, a roof kitchen and two small rooms among growing beds, with solar panels and the rainwater tanks.',
  spaces: [
    space('walk', 'roofgarden', [...stripsN, ...stripsS, ...streets, ...bays, backBlock, joint], { name: 'Roof walk', planting: 0.4 }),
    space('glasshouse', 'growing', rect(0, 0, 14.4, 13.2), { name: 'Glasshouse', note: 'Tomatoes in March', host: 'The growers' }),
    space('roofgarden', 'roofgarden', [rect(14.4, 0, 12, 13.2), rect(0, 13.2, 26.4, 3.6)], { name: 'Roof garden', note: 'Beans, bees, a long table', sunny: true }),
    space('roofkitchen', 'sharedkitchen', northRoom, { name: 'Roof kitchen', note: 'Supper under the pergola' }),
    space('winter', 'lounge', southRoom, { name: 'Winter room', note: 'Glazed to the south' }),
    space('sky', 'lounge', island, { name: 'Sky room' }),
    space('pvn', 'pv', rect(40.8, 0, 26.4, 16.8), { name: 'Solar roof', planting: false }),
    turnSE(space('pvs', 'pv', rect(40.8, 26.4, 26.4, 16.8), { name: 'Solar roof', planting: false, label: false })),
    space('meadow', 'roofgarden', rect(0, 26.4, 26.4, 16.8), { name: 'Roof meadow', note: 'Wild, uncut until August' }),
  ],
  doors: [
    door('walk', 'roofkitchen', { kind: 'opening', w: 1.8, at: [37.2, 9.6] }), door('walk', 'roofkitchen', { kind: 'opening', w: 1.5, at: [38.4, 1.2] }),
    door('walk', 'winter', { kind: 'opening', w: 1.8, at: [30.0, 33.6] }), door('walk', 'winter', { kind: 'opening', w: 1.5, at: [28.8, 42.0] }),
    door('walk', 'sky', { kind: 'glazed', w: 2.4, at: [33.6, 19.2] }), door('walk', 'sky', { kind: 'glazed', w: 2.4, at: [33.6, 24] }),
    door('glasshouse', 'roofgarden', { kind: 'double', w: 1.6, at: [14.4, 6.6], into: 'roofgarden' }),
    coreDoors('walk'),
  ],
  windows: [win('glasshouse', 'N', { full: true }), win('glasshouse', 'W', { full: true }), windowRhythm({ id: 'winter', shape: rect(28.8, 40.8, 9.6, 2.4) }, 'S', { bay: 4.8, w: 3.0 })],
  furniture: [
    array(f('growbed.standing', 1.2, 1.4), { nx: 5, dx: 2.5 }), array(f('growbed.seated', 1.2, 5.2), { nx: 4, dx: 2.9 }), f('sink.utility', 0.2, 9.4, { rot: 270 }), f('workbench', 2.0, 12.3, { rot: 180 }), f('raintank', 11.6, 10.6),
    array(f('herbbed', 15.6, 1.4), { nx: 4, dx: 2.6 }), f('pergola', 16.0, 6.6, { w: 6.0, d: 4.2 }), f('table.shared', 16.6, 7.8, { w: 4.8 }), f('compost', 24.6, 11.6), f('beehive', 25.2, 0.6), f('beehive', 25.2, 1.6), f('firepit', 11.0, 14.3), f('bench.park', 6.6, 15.9, { rot: 180 }),
    against({ shape: rect(28.8, 0, 9.6, 2.4) }, 'N', 'counter', 0.4, { w: 4.2 }), f('sink', 29.6, 0), f('range', 33.6, 0.02), f('table.shared', 32.0, 4.6, { w: 4.8 }),
    f('sofa.3', 30.4, 34.2), f('armchair', 33.8, 36.4, { rot: 200 }), f('stove', 28.9, 37.4, { rot: 270 }), f('plant', 37.4, 41.2),
    f('sauna.tier', 29.0, 19.3, { w: 2.4, d: 1.6 }), f('table.side', 36.6, 21.2), f('armchair', 35.0, 22.6, { rot: 180 }),
    array(f('pv', 42.0, 1.4), { nx: 16, ny: 6, dx: 1.5, dy: 2.5 }), turnSE(array(f('pv', 42.0, 27.8), { nx: 16, ny: 6, dx: 1.5, dy: 2.5 })),
    f('tree', 6.0, 31.0), f('tree.small', 16.0, 36.0), f('bench.park', 10.0, 40.6, { rot: 180 }), f('lounger', 20.6, 30.2), f('lounger', 22.0, 30.2),
    f('bench', 26.5, 5.6, { rot: 270 }), f('bench', 40.25, 36.6, { rot: 90 }),
  ],
});

export default building({
  id: 'sample', name: 'The Sample house', phase: 'Worked example',
  tagline: 'Sixteen homes around two courts: flats below, maisonettes above, their commons at the ground and a garden on the roof.',
  description: 'Not one of the three reference buildings: a small, complete example of the schema, used by the toolkit tests and SCHEMA.md. Each home is 418 m² behind its own front door, and each household has a 186 m² share of rooms that open off the landings, fill the ground floor and stand on the roof. The landings themselves are circulation and are not counted.',
  household: 2, residents: 40, storeys: 6, north: 0, latitude: 51.5, minOutdoorDepth: 2.4, seats: true,
  // space programming (SCHEMA.md): every shared room here serves the whole house. The rooms are sized to make the area rule easy to
  // follow, not to the people, and say so: the report still shows what sixteen households would use.
  serves: 'building', cohort: 'elder',
  programmeWhy: 'a worked example of the schema: rooms are sized to show the area rule, not to the programme',
  sections: [{ id: 'north', name: 'Section through the north wing', y: 6 }, { id: 'waist', name: 'Section through the landings', x: 33.6 }, { id: 'turned', name: 'Section through the turned wing', x: 56 }],
  plate,
  grid: { x: Array.from({ length: 15 }, (_, i) => i * 4.8), y: Array.from({ length: 10 }, (_, i) => i * 4.8), column: 0.5 },
  cores,
  units: { A, B, D },
  floors: [ground, flats, duplexEntry, duplexUpper, roof],
  outdoor: [
    space('westcourt', 'court', rect(0, 16.8, 19.2, 9.6), { name: 'West court', note: 'Quiet court: ferns and a pool' }),
    // the east court widens towards its mouth, where the turned wing swings away from it
    space('eastcourt', 'court', [[48, 16.8], [67.2, 16.8], [67.2, SE0[1] + (67.2 - SE0[0]) * Math.tan((TURN * Math.PI) / 180)], [48, SE0[1] + (48 - SE0[0]) * Math.tan((TURN * Math.PI) / 180)]], { name: 'East court', note: 'Orchard court, wider at its mouth' }),
  ],
  siteFurniture: [
    f('fountain', 8.4, 20.4), f('tree', 1.4, 17.6), f('tree.small', 14.6, 22.8), f('bench.park', 4.6, 24.8, { rot: 180 }), f('bench.park', 11.6, 17.2), f('path', 13.0, 21.0, { w: 6.0, d: 1.2 }),
    array(f('tree.small', 50.2, 17.8), { nx: 4, ny: 2, dx: 4.2, dy: 4.4 }), f('bench.park', 56.6, 21.2), f('table.round', 63.2, 19.8),
    // outside the front doors: bollards, a rack for cargo bikes
    f('bollard', 26.6, -1.2), f('bollard', 28.4, -1.2), f('bollard', 38.6, -1.2), f('bollard', 40.4, -1.2), f('rack.cargo', 30.6, -3.4), f('gate', 18.6, 20.9, { rot: 90, w: 1.4 }),
  ],
  destinations: [
    { id: 'dining', name: 'The restaurant', floor: 'ground', space: 'restaurant' },
    { id: 'garden', name: 'The garden room', floor: 'ground', space: 'gardenroom' },
    { id: 'bath', name: 'The bath house', floor: 'ground', space: 'baths' },
  ],
  routes: [
    route('saturday', 'A Saturday in the house', [
      stop([25.2, 14.6], 'Out of the front door of A north-west', { floor: 'home', time: '09:00' }),
      stop([35.0, 5.4], 'Post and a neighbour in the landing lounge', { floor: 'home', time: '09:05', via: [[27.4, 14.6], [37.2, 12.6], [37.2, 9.6]] }),
      stop([33.6, 13.4], 'Lift down', { floor: 'home', time: '09:15', via: [[37.2, 9.6], [36.6, 13.0]] }),
      stop([33.6, 13.4], 'Out of the lift', { floor: 'ground', time: '09:16' }),
      stop([33.9, 22.6], 'Coffee at the bar', { floor: 'ground', time: '09:20', via: [[33.6, 17.8], [33.6, 19.2]] }),
      stop(se([58.0, 30.4]), 'Fix a chair in the workshop', { floor: 'ground', time: '10:00', via: [[33.6, 24.0], [39.6, 25.6], se([40.8, 28.8]), se([46.0, 29.4]), se([52.8, 30.0])] }),
      stop([8.4, 35.4], 'A swim before lunch', { floor: 'ground', time: '12:00', via: [se([52.8, 30.0]), se([40.8, 28.8]), [30.0, 30.0], [27.6, 33.6], [27.4, 38.4], [26.4, 38.4], [18.0, 35.6]] }),
      stop([5.0, 14.2], 'Dinner at the long table', { floor: 'ground', time: '19:00', via: [[26.4, 38.4], [27.6, 33.6], [28.0, 25.2], [24.6, 18.0], [27.4, 14.4], [26.4, 14.4], [12.0, 10.4]] }),
    ]),
    route('robot', 'A parcel, carried by a robot', [
      stop([18.4, 21.6], 'In from the court by the goods lift', { floor: 'ground', time: '10:02' }),
      stop([21.0, 21.6], 'Up in the goods lift', { floor: 'ground', time: '10:03' }),
      stop([21.0, 21.6], 'Out on level 3', { floor: 'duplex-entry', time: '10:04' }),
      stop([27.4, 13.0], 'To the door of D north-west 2', { floor: 'duplex-entry', time: '10:05', via: [[24.4, 21.6], [25.2, 17.8], [27.6, 15.6]] }),
      stop([20.6, 25.2], 'Back to the dock to charge', { floor: 'duplex-entry', time: '10:07', via: [[27.6, 15.6], [25.2, 17.8], [24.6, 25.2]] }),
    ]),
    route('grandparents', 'Grandparents for the week', [
      stop([27.6, 1.4], 'In at the front door with two cases', { floor: 'ground', time: '16:00' }),
      stop([33.6, 13.4], 'The lift', { floor: 'ground', time: '16:02', via: [[27.6, 9.0], [30.0, 13.4]] }),
      stop([33.6, 13.4], 'Out on level 1', { floor: 'home', time: '16:03' }),
      stop([32.0, 36.0], 'Into the guest suite', { floor: 'home', time: '16:05', via: [[30.0, 16.0], [27.8, 20.0], [27.8, 30.0], [30.0, 32.4], [30.0, 33.6]] }),
      stop([27.4, 28.6], 'Three doors from the grandchildren', { floor: 'home', time: '17:00', via: [[30.0, 33.6], [28.6, 31.0]] }),
    ]),
  ],
});
