// The Pinwheel: a tower for young people. 120 lofts of 418 m2, one person each, in five neighbourhoods of 24.
// Phase H4b redesign of building `single` (the first draft, "the Stage tower", is archived in docs/homes/archive/single-v1.js;
// its theatre has left for a separate civic building, the Playhouse).
//
// FORM. Four wings of 33.6 x 14.4 m stand round a 28.8 m square hub like the sails of a pinwheel, each wing sliding 9.6 m past
// the next, so there is an open slot 9.6 m wide between every wing end and its neighbour. One wing is one home (or two
// interlocking two-storey homes). A home has the whole of its long side, both ends and 14.4 m of its inner flank on the open air.
// The hub holds two stairs at opposite corners (31.5 m apart door to door), four passenger lifts, a goods lift, a robot lift,
// and four daylit porches where the front doors are.
//
// COORDINATES. Metres, x east, y south. The plate is 57.6 x 57.6 m overall. Hub space is written with H(u, v, w, h), where
// (u, v) is measured from the hub's north-west corner at (14.4, 14.4). Wings are drawn once in a "wing frame" (x 0..33.6 along
// the wing, y 0..14.4 across it, the outer long side at y = 0, the hub on y = 14.4 between x = 14.4 and x = 33.6) and turned
// onto the north, east, south and west wings with frame() or place().
import {
  building, floor, unit, level, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  frame, put, gridFill, sightline,
} from '../schema.js';

const G = 14.4; // the hub's corner
const H = (u, v, w, h) => rect(G + u, G + v, w, h);
const hp = (u, v) => [G + u, G + v];
const plate = [[0, 0], [33.6, 0], [33.6, 14.4], [43.2, 14.4], [43.2, 0], [57.6, 0], [57.6, 33.6], [43.2, 33.6], [43.2, 43.2], [57.6, 43.2],
  [57.6, 57.6], [24, 57.6], [24, 43.2], [14.4, 43.2], [14.4, 57.6], [0, 57.6], [0, 24], [14.4, 24], [14.4, 14.4], [0, 14.4]];
// the four wings: where a wing frame lands (frame) and where a unit's bounding box lands (place)
const WING = {
  n: { at: [0, 0], rot: 0, box: [0, 0], name: 'north' },
  e: { at: [57.6, 0], rot: 90, box: [43.2, 0], name: 'east' },
  s: { at: [57.6, 57.6], rot: 180, box: [24, 43.2], name: 'south' },
  w: { at: [0, 57.6], rot: 270, box: [0, 24], name: 'west' },
};
const wingRect = { n: rect(0, 0, 33.6, 14.4), e: rect(43.2, 0, 14.4, 33.6), s: rect(24, 43.2, 33.6, 14.4), w: rect(0, 24, 14.4, 33.6) };

// ================================================================ THE LOFTS
// Every single-level loft has the same sleeping wing at its east end (x 24..33.6): bathrooms stack, and a bedroom only ever has
// another bedroom above and below it. The loud rooms (workshop, practice box, the piano) are all west of x = 24.
// The front door is at x = 20.4 on the hub side, three fifths of the way along: the social rooms run west from the hall to the
// open end, the bedrooms east behind their own doors. Entry and hall are a protected route (doors, not openings, to every room).
function sleepingWing({ acc = false, bed2Name = 'Second bedroom', bed2Note = 'For whoever stays', desk = true, shelf = [6.6, 3.6] } = {}) {
  const hall = room('hall', 'hall', rect(14.4, 7.2, 13.8, 2.4), { name: 'Hall', protected: true });
  const ens = room('ens', 'bath', rect(24, 0, 3.0, 3.6), { name: 'Shower room', note: 'Level floor' });
  const dress = room('dress', 'dressing', rect(24, 3.6, 3.0, 3.6), { name: 'Wardrobe' });
  const bed1 = room('bed1', 'bedroom', rect(27, 0, 6.6, 7.2), { name: 'Bedroom', main: true, note: 'Windows on two sides' });
  const bath2 = room('bath2', 'bath', rect(24, 9.6, 3.0, 4.8), { name: 'Bathroom', note: 'A tub, and the guests’ WC' });
  const linen = room('linen', 'storage', rect(27, 9.6, 1.2, 4.8), { name: 'Linen' });
  const bed2 = room('bed2', 'bedroom', rect(28.2, 7.2, 5.4, 7.2), { name: bed2Name, note: bed2Note });
  return {
    hall, bed1, bed2,
    rooms: [hall, ens, dress, bed1, bath2, linen, bed2],
    doors: [
      door('hall', 'bed1', { w: 0.9, at: [27.6, 7.2], into: 'bed1', hinge: 'start' }),
      door('bed1', 'ens', { kind: 'sliding', w: 0.9, at: [27, 1.8] }),
      door('bed1', 'dress', { kind: 'sliding', w: 0.9, at: [27, 5.4] }),
      door('hall', 'bath2', { kind: 'sliding', w: 0.9, at: [25.5, 9.6] }),
      door('hall', 'linen', { kind: 'sliding', w: 0.9, at: [27.6, 9.6] }),
      door('hall', 'bed2', { w: 0.9, at: [28.2, 8.4], into: 'bed2', hinge: 'start' }),
    ],
    windows: [win('bed1', 'N', { w: 3.0, at: [30.6, 0] }), win('bed1', 'E', { w: 2.4, at: [33.6, 2.4] }), win('bed2', 'E', { w: 2.4, at: [33.6, 11.4] }), win('ens', 'N', { w: 0.9, kind: 'high' })],
    furniture: [
      // bedroom: the bed on the inner wall, looking out north and east
      against(bed1, 'S', 'bed.king', 3.0), f('bedside', 29.5, 6.75, { rot: 180 }), f('bedside', 31.85, 6.75, { rot: 180 }),
      f('armchair', 27.5, 0.6, { rot: 140 }), f('table.side', 28.6, 0.5), against(bed1, 'E', 'windowseat', 1.5), f('plant', 32.9, 0.3), acc ? f('turn', 28.4, 3.2) : [],
      // shower room
      f('shower.level', 24.15, 0.15), against(ens, 'W', 'wc', 1.9), against(ens, 'S', 'basin.double', 1.2), acc ? f('turn', 24.9, 1.3) : [], acc ? f('grab.rail', 24.1, 1.75, { rot: 270 }) : [],
      // wardrobe room
      against(dress, 'W', 'wardrobe', 0.3, { w: 3.0 }), against(dress, 'S', 'wardrobe', 1.0, { w: 1.6 }),
      // bathroom
      against(bath2, 'W', 'bath', 2.8), f('shower.level', 25.65, 13.05), against(bath2, 'E', 'wc', 1.6), against(bath2, 'E', 'basin', 0.6),
      against(linen, 'W', 'shelves', 1.0, { w: 3.6, noAccess: true }),
      // second bedroom
      against(bed2, 'W', 'bed.double', 3.2), f('bedside', 28.25, 9.9, { rot: 270 }), against(bed2, 'N', 'wardrobe', 2.0, { w: 2.4 }),
      desk ? against(bed2, 'S', 'desk', 3.6) : f('armchair', 32.4, 13.2, { rot: 200 }), f('plant', 33.0, 7.3),
      // hall
      against(hall, 'N', 'bookshelf', shelf[0], { w: shelf[1] }), against(hall, 'S', 'bench', 0.5),
    ],
  };
}
// the rooms by the front door, the same in the four single-level lofts
function doorBand({ storeType = 'storage', storeName = 'Store', storeNote = '', wc = true, entryNote = 'Bags down, boots off' } = {}) {
  const store = room('store', storeType, rect(14.4, 9.6, 4.2, 4.8), { name: storeName, note: storeNote });
  const ent = room('entry', 'entry', rect(18.6, 9.6, 3.6, 4.8), { name: 'Entry', note: entryNote, protected: true });
  const wcR = room('wc', 'wc', rect(22.2, 9.6, 1.8, 2.4), { name: 'WC' });
  const laundry = wc ? room('laundry', 'laundry', rect(22.2, 12, 1.8, 2.4), { name: 'Laundry' }) : room('laundry', 'laundry', rect(22.2, 9.6, 1.8, 4.8), { name: 'Laundry' });
  return {
    store, ent,
    rooms: [store, ent, ...(wc ? [wcR] : []), laundry],
    doors: [
      door('entry', 'hall', { kind: 'opening', w: 2.0, at: [20.4, 9.6] }),
      door('entry', 'laundry', { kind: 'sliding', w: 0.9, at: [22.2, 13.2] }),
      wc ? door('hall', 'wc', { kind: 'sliding', w: 0.85, at: [22.8, 9.6] }) : [],
    ],
    furniture: [
      against(ent, 'W', 'coats', 0.2, { w: 1.6 }), against(ent, 'E', 'bootbench', 0.3, { w: 1.8 }), against(ent, 'S', 'parcel.hatch', 0.1),
      wc ? [against(wcR, 'E', 'wc', 0.4), against(wcR, 'E', 'basin', 1.5)] : [],
      wc ? [against(laundry, 'E', 'washer', 0.15), against(laundry, 'E', 'dryer', 0.85)] : [against(laundry, 'E', 'washer', 0.3), against(laundry, 'E', 'dryer', 1.0), against(laundry, 'E', 'sink.utility', 1.7), against(laundry, 'E', 'airer', 2.6, { w: 1.3 })],
    ],
  };
}

// ---------------------------------------------------------------- A: the Maker's loft (terrace across the open end)
const A = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 4.6, 14.4), { name: 'End terrace', note: 'Open on three sides, glass wind screens' });
  const living = room('living', 'living', rect(4.6, 0, 9.8, 7.2), { name: 'Living room', note: 'Projector on the workshop wall' });
  const kitchen = room('kitchen', 'kitchen', rect(4.6, 7.2, 9.8, 7.2), { name: 'Kitchen and table', note: 'Eight for supper' });
  const workshop = room('workshop', 'workshop', rect(14.4, 0, 9.6, 7.2), { name: 'Workshop', note: 'Benches under the windows; dust extract over the saw' });
  const sw = sleepingWing({ bed2Note: 'A friend, a partner, six months of somebody' });
  const db = doorBand({ storeName: 'Materials store', storeNote: 'Sheet goods come straight in' });
  return unit({
    id: 'A', name: 'A: the Maker’s loft', occupants: 1,
    description: 'A 69 m² workshop is the first door off the hall, with its materials store beside the front door, so a board never crosses the living room. West of it the house opens into one room, kitchen and table to the slot side, sofas to the long side, and a terrace across the whole end.',
    outline: rect(0, 0, 33.6, 14.4),
    rooms: [terrace, living, kitchen, workshop, ...db.rooms, ...sw.rooms],
    doors: [
      entry('entry', { at: [20.4, 14.4], w: 1.1 }),
      ...db.doors, ...sw.doors,
      door('entry', 'store', { kind: 'sliding', w: 1.5, at: [18.6, 12.0] }),
      door('hall', 'workshop', { kind: 'double', w: 1.6, at: [17.4, 7.2], into: 'workshop' }),
      door('hall', 'kitchen', { kind: 'double', w: 1.5, at: [14.4, 8.4], into: 'kitchen' }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 3.6, at: [4.6, 3.6] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [4.6, 10.2] }),
    ],
    windows: [
      win('living', 'N', { full: true }), win('kitchen', 'S', { w: 4.8, at: [9.0, 14.4] }), win('workshop', 'N', { count: 3, w: 2.4 }), ...sw.windows,
    ],
    furniture: [
      // terrace
      f('table.dining6', 1.3, 1.0), f('lounger', 0.8, 7.4), f('lounger', 1.9, 7.4), against(terrace, 'W', 'planter', 4.0, { w: 2.4 }), against(terrace, 'W', 'planter', 10.6, { w: 3.0 }),
      f('tree.small', 1.0, 11.4), f('workbench', 2.2, 13.55, { rot: 180, w: 1.8 }), f('guardrail', 0.1, 0.06, { w: 4.4 }), f('guardrail', 0.1, 14.26, { w: 4.4 }),
      // living room
      f('rug', 8.0, 2.0, { w: 4.2, d: 3.2 }), f('sofa.3', 7.0, 2.5, { rot: 270 }), f('sofa.2', 9.2, 5.3, { rot: 180 }), f('table.coffee', 9.3, 3.3), f('armchair', 9.6, 1.0, { rot: 200 }),
      against(living, 'E', 'screen', 1.6, { w: 3.6 }), against(living, 'E', 'bookshelf', 5.3, { w: 1.8 }), f('plant', 13.7, 0.3), f('plant', 5.0, 0.3),
      // kitchen and table
      kitchenRun(kitchen, 'S', 3.4, { w: 5.2, sink: 2.2, hob: 3.9, fridge: 'end', oven: true, dishwasher: 1.4 }), f('hood', 11.75, 13.84),
      f('island', 8.4, 11.5, { w: 3.0, d: 1.05 }), f('table.dining8', 7.2, 8.2), against(kitchen, 'E', 'cupboard', 2.6, { w: 1.8 }),
      // workshop
      against(workshop, 'N', 'workbench', 0.5, { w: 3.0 }), against(workshop, 'N', 'workbench', 6.1, { w: 3.0 }), against(workshop, 'W', 'toolwall', 0.9, { w: 3.6 }),
      f('tablesaw', 18.6, 2.6), against(workshop, 'E', 'shelves', 1.0, { w: 3.0 }), against(workshop, 'S', 'lathe', 5.2), against(workshop, 'S', 'shelves', 0.3, { w: 1.8 }), f('printer', 22.6, 5.1, { rot: 90 }),
      // store
      against(db.store, 'W', 'shelves', 0.3, { w: 4.2 }), against(db.store, 'N', 'shelves', 1.0, { w: 3.0 }), against(db.store, 'S', 'bikerack', 1.4, { w: 1.2 }),
      ...db.furniture, ...sw.furniture,
    ],
    notes: [note('The front door is 1.1 m clear: sheet goods on a robot cart', [20.4, 13.3])],
    routes: [route('bench', 'A day at the bench', [
      stop([30.9, 4.4], 'Up with the light on two sides', { time: '07:30' }),
      stop([11.0, 12.6], 'Coffee at the island; the slot is full of morning', { time: '07:50', via: [[27.6, 7.2], [26, 8.4], [14.4, 8.4], [12.4, 10.6]] }),
      stop([16.0, 2.0], 'Into the workshop: the chair legs from yesterday', { time: '08:30', via: [[14.4, 8.4], [17.4, 8.4], [17.4, 7.2]] }),
      stop([16.5, 12.0], 'A robot has left oak boards in the store', { time: '11:00', via: [[17.4, 7.2], [20.4, 8.6], [20.4, 11.4], [18.6, 12.0]] }),
      stop([2.2, 2.0], 'Lunch on the terrace', { time: '13:00', via: [[18.6, 12.0], [20.4, 8.6], [14.4, 8.4], [10, 6.6], [6, 3.6], [4.6, 3.6]] }),
      stop([19.0, 3.4], 'Glue-up before the light goes', { time: '15:00', via: [[4.6, 3.6], [10, 6.8], [14.4, 8.4], [17.4, 8.4], [17.4, 7.2]] }),
      stop([8.4, 9.2], 'Six round the table; the saw has been off since six', { time: '19:30', via: [[17.4, 7.2], [15, 8.4], [14.4, 8.4]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- B: the Host's loft (herb loggia let into the long side)
const B = (() => {
  const kitchen = room('kitchen', 'kitchen', rect(0, 0, 7.2, 7.2), { name: 'Cook’s kitchen', note: 'Range, two ovens, two sinks' });
  const loggia = room('loggia', 'terrace', rect(7.2, 0, 9.2, 7.2), { name: 'Herb loggia', note: 'Three rooms open onto it' });
  const snug = room('snug', 'living', rect(16.4, 0, 7.6, 7.2), { name: 'Friends’ room', note: 'Where the evening ends up' });
  const dining = room('dining', 'dining', rect(0, 7.2, 14.4, 7.2), { name: 'The long table', note: 'Twelve places, light on three sides' });
  const sw = sleepingWing({ bed2Name: 'Friends’ bedroom', bed2Note: 'Nobody has to go home', desk: false, shelf: [7.8, 3.6] });
  const db = doorBand({ storeType: 'pantry', storeName: 'Larder', storeNote: 'Robots stock it through the hatch', entryNote: 'Thirty coats, twenty pairs of shoes' });
  return unit({
    id: 'B', name: 'B: the Host’s loft', occupants: 1,
    description: 'The supper-club loft. A cook’s kitchen at the open end runs straight into a room with one table for twelve; the kitchen, the table and the friends’ room all open onto a herb loggia let into the long side, and the hall has a glass door onto it too. The larder is filled from the landing through a hatch.',
    outline: rect(0, 0, 33.6, 14.4),
    rooms: [kitchen, loggia, snug, dining, ...db.rooms, ...sw.rooms],
    doors: [
      entry('entry', { at: [20.4, 14.4], w: 1.0 }),
      ...db.doors, ...sw.doors,
      door('dining', 'store', { kind: 'sliding', w: 0.9, at: [14.4, 12.6] }),
      door('hall', 'dining', { kind: 'double', w: 1.5, at: [14.4, 8.4], into: 'dining' }),
      door('hall', 'snug', { kind: 'double', w: 1.5, at: [21.0, 7.2], into: 'snug' }),
      door('hall', 'loggia', { kind: 'glazed', w: 1.4, at: [15.4, 7.2] }),
      open('kitchen', 'dining'),
      door('kitchen', 'loggia', { kind: 'glazed', w: 2.4, at: [7.2, 4.6] }),
      door('dining', 'loggia', { kind: 'glazed', w: 3.6, at: [10.8, 7.2] }),
      door('snug', 'loggia', { kind: 'glazed', w: 3.0, at: [16.4, 3.6] }),
    ],
    windows: [
      win('kitchen', 'N', { w: 4.2, at: [4.2, 0] }), win('kitchen', 'W', { w: 3.0, at: [0, 2.6] }), win('dining', 'W', { w: 3.6 }), win('dining', 'S', { count: 3, w: 2.4 }),
      win('snug', 'N', { count: 2, w: 2.4 }), ...sw.windows,
    ],
    furniture: [
      // cook's kitchen: a prep run with sink and hob on the west wall, the range wall on the north, an island between
      against(kitchen, 'W', 'counter', 1.6, { w: 3.0 }), against(kitchen, 'W', 'sink', 2.0, { tag: 'potwash' }), against(kitchen, 'W', 'dishwasher', 3.2), against(kitchen, 'W', 'oven', 4.7), against(kitchen, 'W', 'oven', 5.3),
      against(kitchen, 'N', 'counter', 1.5, { w: 0.9 }), against(kitchen, 'N', 'range', 2.4), against(kitchen, 'N', 'counter', 3.4, { w: 2.5 }), against(kitchen, 'N', 'sink', 4.4), f('hood', 2.45, 0.1, { w: 0.9 }),
      against(kitchen, 'N', 'fridge', 5.95), f('island', 2.3, 2.6, { w: 2.6, d: 1.1 }), f('kitchen.pass', 2.0, 5.9, { w: 3.4, d: 0.8 }),
      // the long table
      f('table.long', 4.6, 9.6, { w: 3.8, d: 2.0 }), against(dining, 'S', 'cupboard', 0.5, { w: 2.4 }), against(dining, 'W', 'windowseat', 0.4, { w: 1.6 }), f('stove', 13.7, 10.2, { rot: 90 }),
      f('sofa.2', 10.6, 13.3, { rot: 180 }), f('table.side', 12.4, 13.6), f('plant', 13.6, 13.6),
      // herb loggia
      array(f('herbbed', 8.0, 0.4), { nx: 3, dx: 1.6 }), f('table.dining6', 9.6, 3.6), f('bench', 14.0, 0.3, { w: 2.0 }), f('plant', 15.7, 6.5), f('guardrail', 7.3, 0.06, { w: 9.0 }),
      // friends' room
      f('rug', 18.4, 1.8, { w: 3.8, d: 3.0 }), f('sofa.corner', 18.6, 1.4), f('table.coffee', 20.0, 3.6), f('armchair', 21.8, 4.4, { rot: 150 }), against(snug, 'E', 'screen', 1.0, { w: 3.2 }),
      against(snug, 'S', 'bookshelf', 0.4, { w: 2.6 }), f('plant', 23.2, 0.3),
      // larder
      against(db.store, 'N', 'shelves', 0.3, { w: 3.6 }), against(db.store, 'E', 'shelves', 0.8, { w: 3.0 }), against(db.store, 'S', 'fridge', 0.3), against(db.store, 'S', 'fridge', 1.1), against(db.store, 'S', 'parcel.hatch', 2.4),
      ...db.furniture, ...sw.furniture,
    ],
    routes: [route('supper', 'Twelve for supper', [
      stop([16.5, 12.6], 'The larder was filled from the landing while she was out', { time: '15:00' }),
      stop([3.4, 4.0], 'Stock on, bread in the second oven', { time: '15:30', via: [[14.4, 12.6], [8, 12.6], [3.4, 8.4]] }),
      stop([9.2, 1.6], 'Thyme and sorrel from the loggia', { time: '17:00', via: [[5.4, 4.6], [7.2, 4.6]] }),
      stop([20.4, 12.4], 'The door: coats on the rail, shoes under the bench', { time: '19:00', via: [[7.2, 4.6], [5, 6.4], [8, 8.4], [14.4, 8.4], [20.4, 8.6]] }),
      stop([6.5, 10.6], 'Twelve at the table, the pass an arm away', { time: '19:45', via: [[20.4, 8.6], [14.4, 8.4]] }),
      stop([20.4, 3.6], 'Late: the friends’ room, somebody’s film on the wall', { time: '23:00', via: [[10.8, 8.2], [10.8, 7.2], [13, 4], [16.4, 3.6]] }),
      stop([30.4, 11.6], 'Two of them stay over', { time: '01:00', via: [[21.0, 7.2], [21.0, 8.4], [28.2, 8.4]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- C: the Player's loft (corner terrace, a practice box)
const C = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 9.2, 7.2), { name: 'Corner terrace', note: 'Two open sides' });
  const living = room('living', 'living', rect(0, 7.2, 9.2, 7.2), { name: 'Salon', note: 'Thirty friends and a piano' });
  const music = room('music', 'living', rect(9.2, 7.2, 5.2, 7.2), { name: 'Piano end', note: 'Floating floor', loud: 2 });
  const kitchen = room('kitchen', 'kitchen', rect(9.2, 0, 7.6, 7.2), { name: 'Kitchen', note: 'Breakfast bar onto the terrace' });
  const box = room('box', 'studio', rect(16.8, 0, 4.2, 7.2), { name: 'Practice box', note: 'Room within a room: drums at midnight', loud: 3, buffer: 'box-in-box: floating floor on isolators, independent walls and lid, acoustic lobby door' });
  const study = room('study', 'study', rect(21, 0, 3.0, 7.2), { name: 'Edit room', note: 'Desk, monitors, a door that shuts' });
  const sw = sleepingWing({ bed2Note: 'A bandmate, or a flatmate for a year', shelf: [9.0, 3.0] });
  const db = doorBand({ storeName: 'Instrument store', storeNote: 'Cases, amps, a bike' });
  return unit({
    id: 'C', name: 'C: the Player’s loft', occupants: 1,
    description: 'A salon wrapped round a corner terrace, with the piano on a floating floor at its inner end, and a sound-isolated practice box in the middle of the plan, twelve metres and four doors from the bed. For a musician, a film-maker, anyone who makes noise at odd hours.',
    outline: rect(0, 0, 33.6, 14.4),
    rooms: [terrace, living, music, kitchen, box, study, ...db.rooms, ...sw.rooms],
    doors: [
      entry('entry', { at: [20.4, 14.4], w: 1.0 }),
      ...db.doors, ...sw.doors,
      door('entry', 'store', { kind: 'sliding', w: 1.2, at: [18.6, 12.0] }),
      door('hall', 'music', { kind: 'double', w: 1.5, at: [14.4, 8.4], into: 'music' }),
      door('hall', 'box', { w: 0.9, at: [18.9, 7.2], into: 'box' }),
      door('hall', 'study', { w: 0.85, at: [22.5, 7.2], into: 'study' }),
      door('hall', 'kitchen', { w: 0.9, at: [15.6, 7.2], into: 'kitchen' }),
      open('living', 'music'), open('kitchen', 'music'),
      door('living', 'terrace', { kind: 'glazed', w: 3.6, at: [4.6, 7.2] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [9.2, 4.6] }),
    ],
    windows: [
      win('living', 'W', { w: 3.6 }), win('living', 'S', { count: 2, w: 2.4 }), win('music', 'S', { w: 2.4 }), win('kitchen', 'N', { w: 4.2, at: [13.6, 0] }),
      win('box', 'N', { w: 1.5 }), win('study', 'N', { w: 1.8 }), ...sw.windows,
    ],
    furniture: [
      // terrace
      f('table.round', 5.6, 0.8), f('lounger', 0.9, 1.0), f('lounger', 2.0, 1.0), against(terrace, 'W', 'planter', 4.4, { w: 2.4 }), f('tree.small', 0.8, 5.0), f('firepit', 3.4, 4.6),
      f('guardrail', 0.1, 0.06, { w: 9.0 }),
      // salon
      f('rug', 2.0, 9.4, { w: 4.6, d: 3.2 }), f('sofa.corner', 1.2, 10.2, { rot: 270 }), f('sofa.2', 4.6, 12.6, { rot: 180 }), f('table.coffee', 3.9, 10.8), f('armchair', 6.8, 9.6, { rot: 250 }),
      against(living, 'W', 'bookshelf', 0.2, { w: 1.4 }), f('plant', 0.3, 13.7), f('tv', 8.5, 12.4, { rot: 90, w: 1.6 }),
      // piano end
      f('piano.grand', 11.0, 9.6, { rot: 20 }), against(music, 'S', 'shelves', 0.3, { w: 1.2 }), f('armchair', 12.6, 12.6, { rot: 200 }),
      // kitchen
      kitchenRun(kitchen, 'N', 0.9, { w: 2.4, sink: 0.2, hob: 1.5, fridge: 'start', oven: false }), against(kitchen, 'E', 'oven', 0.3), against(kitchen, 'E', 'counter', 0.9, { w: 2.4 }), against(kitchen, 'E', 'dishwasher', 1.5), f('hood', 11.55, 0.08),
      f('island.stools', 11.2, 3.2, { rot: 180, w: 2.6 }), f('table.dining4', 13.6, 4.6, { rot: 90 }),
      // practice box
      f('drums', 19.0, 2.4), against(box, 'W', 'piano.digital', 1.2), against(box, 'E', 'shelves', 4.6, { w: 1.8 }),
      // edit room
      against(study, 'N', 'desk', 0.75), against(study, 'E', 'shelves', 2.6, { w: 2.4 }), f('sofa.2', 21.15, 4.0, { rot: 270 }),
      // store
      against(db.store, 'W', 'shelves', 0.3, { w: 4.2 }), against(db.store, 'N', 'shelves', 1.0, { w: 3.0 }), against(db.store, 'S', 'bikerack', 1.4, { w: 1.2 }),
      ...db.furniture, ...sw.furniture,
    ],
    routes: [route('night', 'A night that starts at eleven', [
      stop([18.6, 3.6], 'Two hours in the box; nobody above or below hears a thing', { time: '23:00' }),
      stop([12.2, 4.2], 'Toast at the island', { time: '01:00', via: [[18.9, 7.2], [17, 8.4], [15.6, 8.4], [15.6, 7.2]] }),
      stop([3.6, 4.2], 'The terrace, the city, the fire pit', { time: '01:20', via: [[10.2, 4.6], [9.2, 4.6]] }),
      stop([22.4, 2.2], 'Bounce the take down in the edit room', { time: '02:00', via: [[9.2, 4.6], [12, 6.6], [13.6, 8.4], [14.4, 8.4], [22.5, 8.4], [22.5, 7.2]] }),
      stop([30.9, 4.4], 'Bed, behind four doors', { time: '03:00', via: [[22.5, 7.2], [22.5, 8.4], [27.6, 8.4], [27.6, 7.2]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- D: the Quiet loft (step-free; a winter garden; terrace along the long side)
const D = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 14.4, 4.6), { name: 'Long terrace', note: 'Level threshold, three doors onto it' });
  const living = room('living', 'living', rect(0, 4.6, 7.2, 9.8), { name: 'Living room', note: 'Windows on three sides' });
  const kitchen = room('kitchen', 'kitchen', rect(7.2, 4.6, 7.2, 9.8), { name: 'Kitchen and table', note: 'Worktop with knee space; oven door opens sideways' });
  const wg = room('wg', 'wintergarden', rect(14.4, 0, 4.8, 7.2), { name: 'Winter garden', note: 'Lemons in January' });
  const studio = room('studio', 'studio', rect(19.2, 0, 4.8, 7.2), { name: 'Workroom', note: 'Long desk, a drawing board, the good chair' });
  const sw = sleepingWing({ acc: true, bed2Note: 'A friend for a term, a partner, a personal assistant if wanted', shelf: [8.4, 3.6] });
  const db = doorBand({ wc: false, storeName: 'Store', storeNote: 'Chair park and charger', entryNote: 'A seat, a shelf for keys, room to turn' });
  return unit({
    id: 'D', name: 'D: the Quiet loft', occupants: 1, accessible: true, stepFree: true,
    description: 'The step-free loft, for anyone who wants calm and for anyone on wheels: level thresholds, 0.9 m doors, level showers, turning room in kitchen, bathrooms and bedroom, and a worktop you can sit at. A winter garden stands between the workroom and the living rooms, and a long terrace runs past the living room, the table and the winter garden.',
    outline: rect(0, 0, 33.6, 14.4),
    rooms: [terrace, living, kitchen, wg, studio, ...db.rooms, ...sw.rooms],
    doors: [
      entry('entry', { at: [20.4, 14.4], w: 1.0 }),
      ...db.doors, ...sw.doors,
      door('entry', 'store', { kind: 'sliding', w: 1.2, at: [18.6, 12.0] }),
      door('hall', 'kitchen', { kind: 'double', w: 1.6, at: [14.4, 8.4], into: 'kitchen' }),
      door('hall', 'wg', { kind: 'double', w: 1.6, at: [16.8, 7.2], into: 'wg', glazed: true }),
      door('hall', 'studio', { w: 0.95, at: [21.6, 7.2], into: 'studio' }),
      open('living', 'kitchen'),
      door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [3.6, 4.6] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [10.8, 4.6] }),
      door('wg', 'terrace', { kind: 'glazed', w: 2.4, at: [14.4, 2.3] }),
      door('kitchen', 'wg', { kind: 'glazed', w: 1.2, at: [14.4, 5.9] }),
    ],
    windows: [
      win('living', 'W', { w: 4.2 }), win('living', 'S', { w: 3.6 }), win('kitchen', 'S', { w: 3.6 }), win('wg', 'N', { full: true }), win('studio', 'N', { w: 3.0 }), ...sw.windows,
    ],
    furniture: [
      // terrace
      f('table.dining4', 1.2, 0.9, { rot: 90 }), array(f('growbed.seated', 5.2, 0.5, { rot: 90 }), { nx: 2, dx: 3.0 }), f('lounger', 12.2, 1.0, { rot: 90 }), f('plant', 13.6, 0.3), f('guardrail', 0.1, 0.06, { w: 14.2 }),
      // living room
      f('rug', 1.6, 7.6, { w: 4.0, d: 3.0 }), f('sofa.3', 2.4, 10.9, { rot: 180 }), f('armchair', 1.0, 8.2, { rot: 290 }), f('armchair', 5.4, 8.2, { rot: 70 }), f('table.coffee', 3.0, 8.9),
      against(living, 'S', 'bookshelf', 0.3, { w: 1.5 }), f('piano.digital', 0.2, 5.6, { rot: 270 }), f('plant', 6.5, 13.7),
      // kitchen and table: run on the inner wall, table by the terrace doors
      kitchenRun(kitchen, 'E', 5.3, { w: 3.4, sink: 0.4, hob: 2.2, fridge: 'end', dishwasher: 1.35 }), against(kitchen, 'S', 'oven', 4.6), f('hood', 13.82, 11.95, { rot: 90 }),
      f('island', 10.6, 9.9, { w: 1.1, d: 2.6 }), f('table.dining6', 9.6, 5.9), f('turn', 11.95, 10.4), f('plant', 7.5, 13.7),
      // winter garden
      f('tree.small', 15.0, 0.6), against(wg, 'E', 'planter', 0.4, { w: 2.4 }), f('armchair', 15.2, 4.0, { rot: 300 }), f('table.side', 16.4, 4.2), f('herbbed.high', 17.9, 3.4), f('plant', 14.7, 6.4),
      // workroom
      against(studio, 'N', 'desk', 0.4, { w: 2.4 }), against(studio, 'E', 'drawingtable', 2.2), against(studio, 'W', 'bookshelf', 2.6, { w: 3.0 }), f('armchair', 22.7, 5.8, { rot: 200 }),
      // store
      against(db.store, 'W', 'shelves', 0.3, { w: 4.2 }), against(db.store, 'N', 'shelves', 1.0, { w: 3.0 }), f('wheelchair', 16.6, 13.1), f('scooter.bay', 15.4, 12.6),
      f('turn', 19.6, 11.2),
      ...db.furniture, ...sw.furniture,
    ],
    notes: [note('Island at 760 mm with knee space on both sides', [11.2, 9.4]), note('Chair park and charging point', [16.4, 11.4])],
    routes: [route('still', 'A still day, nothing in the way', [
      stop([30.9, 4.4], 'Awake at six; shower room four metres from the bed', { time: '06:00' }),
      stop([16.2, 3.2], 'Tea among the lemon trees', { time: '06:30', via: [[27.6, 7.2], [26, 8.4], [16.8, 8.4], [16.8, 7.2]] }),
      stop([7, 2.4], 'Out over the level sill; water the beds from the chair', { time: '07:00', via: [[14.4, 2.3]] }),
      stop([21.4, 2.6], 'Four hours at the long desk', { time: '08:00', via: [[14.4, 2.3], [16.8, 6.4], [16.8, 8.4], [21.6, 8.4], [21.6, 7.2]] }),
      stop([12.4, 11.6], 'Soup at the sit-down worktop', { time: '12:30', via: [[21.6, 7.2], [21.6, 8.4], [14.4, 8.4]] }),
      stop([3.6, 9.2], 'The afternoon on the sofa with the windows open on three sides', { time: '14:00', via: [[9, 9.4]] }),
      stop([20.4, 13.0], 'Out, by choice: the door is 1.0 m clear and the lift is 13 m away', { time: '18:00', via: [[9, 9], [14.4, 8.4], [20.4, 8.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- E and F: two interlocking two-storey lofts in one wing
// Over two floors a wing holds two homes that lock together like an L and its mirror: E has 19.2 m of the lower floor and 14.4 m
// of the upper, F the other way round. Both front doors are on the lower landing. Each has a protected stair.
// E, the Mover's loft, is at the open end (three outside walls on both floors).
const E = (() => {
  const terrace = room('terrace', 'terrace', rect(0, 0, 4.6, 14.4), { name: 'End terrace', note: 'Pull-up bar, a hammock, glass wind screens' });
  const living = room('living', 'living', rect(4.6, 0, 7.4, 7.2), { name: 'Living room' });
  const kitchen = room('kitchen', 'kitchen', rect(4.6, 7.2, 7.4, 7.2), { name: 'Kitchen and table', note: 'Big fridge, bigger blender' });
  const studio = room('studio', 'studio', rect(12, 0, 7.2, 6), { name: 'Movement studio', note: 'Sprung floor, mirror, a training board on the wall' });
  const hall = room('hall', 'hall', rect(12, 6, 7.2, 2.4), { name: 'Hall', protected: true });
  const stair0 = room('stair0', 'stair', rect(12, 8.4, 2.4, 6), { name: 'Stair', protected: true });
  const ent = room('entry', 'entry', rect(14.4, 8.4, 2.4, 6), { name: 'Entry', note: 'Wet kit comes off here', protected: true });
  const wc = room('wc', 'wc', rect(16.8, 8.4, 2.4, 2.4), { name: 'WC' });
  const gear = room('gear', 'storage', rect(16.8, 10.8, 2.4, 3.6), { name: 'Gear and rinse room', note: 'Floor drain; ropes, boards, two bikes' });
  const bed1 = room('bed1', 'bedroom', rect(0, 0, 8.4, 6), { name: 'Bedroom', main: true, note: 'Windows on two sides' });
  const dress = room('dress', 'dressing', rect(8.4, 0, 2.4, 6), { name: 'Wardrobe' });
  const soak = room('soak', 'bath', rect(10.8, 0, 3.6, 6), { name: 'Soak room', note: 'A deep tub after a long day' });
  const hall2 = room('hall2', 'hall', rect(6, 6, 8.4, 2.4), { name: 'Upper hall', protected: true });
  const bed2 = room('bed2', 'bedroom', rect(0, 6, 6, 8.4), { name: 'Second bedroom', note: 'A training partner, a friend between flats' });
  const laundry = room('laundry', 'laundry', rect(6, 8.4, 2.4, 6), { name: 'Laundry', note: 'Kit dries overnight' });
  const store2 = room('store2', 'storage', rect(8.4, 8.4, 3.6, 6), { name: 'Kit store' });
  const stair1 = room('stair1', 'stair', rect(12, 8.4, 2.4, 6), { name: 'Stair', protected: true });
  return unit({
    id: 'E', name: 'E: the Mover’s loft (two floors)', occupants: 1, floorToFloor: 3.6,
    description: 'A two-storey loft at the open end of a wing, for a climber, a dancer, a cyclist. Downstairs: a rinse room by the door, a sprung studio, and the living rooms out to a terrace on three sides. Upstairs: two bedrooms with corner windows and a soak room. The upper floor is 4.8 m shorter than the lower; the neighbour’s upper floor takes the difference.',
    levels: [
      level({
        outline: rect(0, 0, 19.2, 14.4),
        rooms: [terrace, living, kitchen, studio, hall, stair0, ent, wc, gear],
        doors: [
          entry('entry', { at: [15.85, 14.4], w: 1.0 }),
          door('entry', 'hall', { kind: 'opening', w: 1.6, at: [15.6, 8.4] }), door('hall', 'stair0', { kind: 'opening', w: 1.2, at: [13.2, 8.4] }),
          door('hall', 'living', { w: 0.9, at: [12, 6.6], into: 'living' }), door('hall', 'studio', { kind: 'double', w: 1.6, at: [15.6, 6], into: 'studio' }),
          door('hall', 'wc', { kind: 'sliding', w: 0.85, at: [17.6, 8.4] }), door('entry', 'gear', { kind: 'sliding', w: 0.9, at: [16.8, 13.5] }),
          open('living', 'kitchen'), door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [4.6, 3.6] }), door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [4.6, 10.2] }),
        ],
        windows: [win('living', 'N', { full: true }), win('kitchen', 'S', { w: 3.6, at: [8.6, 14.4] }), win('studio', 'N', { count: 2, w: 2.4 })],
        furniture: [
          f('table.dining4', 1.6, 1.0), f('lounger', 1.0, 6.0), against(terrace, 'W', 'planter', 9.0, { w: 2.4 }), f('gym.bench', 2.6, 11.6), f('tree.small', 0.9, 12.2), f('guardrail', 0.1, 0.06, { w: 4.4 }), f('guardrail', 0.1, 14.26, { w: 4.4 }),
          f('rug', 6.4, 2.0, { w: 3.6, d: 2.8 }), f('sofa.3', 5.6, 2.3, { rot: 270 }), f('table.coffee', 7.2, 3.1), f('armchair', 9.6, 1.2, { rot: 160 }), against(living, 'E', 'screen', 0.8, { w: 3.0 }), f('plant', 11.3, 0.3),
          kitchenRun(kitchen, 'S', 2.0, { w: 4.2, sink: 1.6, hob: 3.0, fridge: 'end', oven: true, dishwasher: 0.8 }), f('hood', 9.45, 13.84), f('island.stools', 7.0, 10.9, { w: 2.6 }), f('table.dining6', 7.0, 7.9),
          against(studio, 'E', 'mirrorwall', 0.6, { w: 4.8 }), against(studio, 'N', 'barre', 0.6), against(studio, 'W', 'climbing.wall', 0.6, { w: 3.6, d: 0.9 }), f('mat', 14.6, 2.0), f('mat', 15.6, 2.0), f('gym.rack', 17.0, 3.4),
          against(ent, 'W', 'coats', 3.0, { w: 1.6 }), against(ent, 'E', 'bootbench', 0.4, { w: 1.8 }), f('parcel.hatch', 14.45, 13.9, { rot: 180 }),
          against(wc, 'E', 'wc', 0.4), against(wc, 'E', 'basin', 1.5),
          f('bikerack', 16.9, 10.9, { w: 1.2 }), against(gear, 'E', 'toolwall', 0.3, { w: 2.0 }), against(gear, 'S', 'sink.utility', 1.6),
        ],
        notes: [note('Up to the bedrooms', [13.2, 11.4])],
      }),
      level({
        outline: rect(0, 0, 14.4, 14.4),
        rooms: [bed1, dress, soak, hall2, bed2, laundry, store2, stair1],
        doors: [
          door('hall2', 'stair1', { kind: 'opening', w: 1.2, at: [13.2, 8.4] }),
          door('hall2', 'bed1', { w: 0.9, at: [7.2, 6], into: 'bed1' }), door('bed1', 'dress', { kind: 'sliding', w: 0.9, at: [8.4, 5.0] }),
          door('hall2', 'soak', { kind: 'sliding', w: 0.9, at: [12.6, 6] }), door('hall2', 'bed2', { w: 0.9, at: [6, 7.2], into: 'bed2' }),
          door('hall2', 'laundry', { kind: 'sliding', w: 0.85, at: [7.2, 8.4] }), door('hall2', 'store2', { kind: 'sliding', w: 0.9, at: [10.2, 8.4] }),
        ],
        windows: [win('bed1', 'N', { w: 3.0, at: [3.6, 0] }), win('bed1', 'W', { w: 2.4 }), win('bed2', 'W', { w: 2.4 }), win('bed2', 'S', { w: 2.4 }), win('soak', 'N', { w: 1.2, kind: 'high' }), win('laundry', 'S', { w: 0.9, kind: 'high' })],
        furniture: [
          against(bed1, 'E', 'bed.king', 1.0), f('bedside', 7.95, 0.5, { rot: 90 }), f('bedside', 7.95, 3.05, { rot: 90 }), against(bed1, 'W', 'windowseat', 3.9), f('mat', 3.0, 2.0), f('armchair', 0.5, 0.5, { rot: 135 }),
          against(dress, 'E', 'wardrobe', 0.3, { w: 3.0 }), against(dress, 'N', 'shelves', 0.1, { w: 1.2 }),
          against(soak, 'N', 'bath', 0.4, { rot: 0, w: 1.9, d: 0.9 }), f('shower.level', 13.1, 0.15), against(soak, 'E', 'wc', 2.6), against(soak, 'W', 'basin.double', 3.4),
          against(bed2, 'S', 'bed.double', 2.6), against(bed2, 'N', 'wardrobe', 0.3, { w: 2.4 }), against(bed2, 'W', 'desk', 3.4), f('plant', 5.3, 13.7),
          against(laundry, 'W', 'washer', 0.3), against(laundry, 'W', 'dryer', 1.0), against(laundry, 'S', 'sink.utility', 1.6), against(laundry, 'W', 'airer', 2.6),
          against(store2, 'E', 'shelves', 1.2, { w: 4.2 }), against(store2, 'S', 'shelves', 0.2, { w: 2.2 }),
          against(hall2, 'N', 'bookshelf', 3.2, { w: 2.0 }),
        ],
        notes: [note('Down to the studio', [13.2, 11.4])],
      }),
    ],
    routes: [route('saturday', 'Saturday: out early, back wet', [
      stop([5.4, 3.0], 'Up at six, light from the north and the west', { lv: 1, time: '06:00' }),
      stop([13.2, 11.4], 'Down the stair', { lv: 1, time: '06:10', via: [[7.2, 6], [7.2, 7.2], [13.2, 7.2]] }),
      stop([15.4, 3.0], 'Twenty minutes on the mat before coffee', { lv: 0, time: '06:15', via: [[13.2, 7.2], [15.6, 7.2], [15.6, 6]] }),
      stop([18.4, 13.0], 'Bike off the rack, out of the door', { lv: 0, time: '07:00', via: [[15.6, 6], [15.6, 7.2], [15.6, 13.5], [16.8, 13.5]] }),
      stop([18.6, 13.3], 'Back at two: everything gets hosed down', { lv: 0, time: '14:00' }),
      stop([8.2, 12.2], 'Second lunch', { lv: 0, time: '14:30', via: [[16.8, 13.5], [15.6, 13.0], [15.6, 7.2], [12, 6.6], [10, 7.4]] }),
      stop([12.0, 2.4], 'The tub', { lv: 1, time: '16:00', via: [[13.2, 7.2], [12.6, 6]] }),
    ])],
  });
})();

// F, the Night owl's loft, has the inner end: the lower floor is 14.4 m long, the upper 19.2 m. Drawn in its own frame, whose
// origin is 14.4 m along the wing. Rooms that want no daylight (the blackout room, the server cupboard) take the hub side.
const F = (() => {
  const kitchen = room('kitchen', 'kitchen', rect(4.8, 0, 9.8, 7.2), { name: 'Kitchen and table', note: 'Breakfast at four in the afternoon' });
  const wc = room('wc', 'wc', rect(4.8, 7.2, 3.0, 1.8), { name: 'WC' });
  const ent = room('entry', 'entry', rect(4.8, 9.0, 3.0, 5.4), { name: 'Entry', protected: true });
  const hall = room('hall', 'hall', rect(7.8, 7.2, 2.4, 3.6), { name: 'Hall', protected: true });
  const stair0 = room('stair0', 'stair', rect(7.8, 10.8, 2.4, 3.6), { name: 'Stair', protected: true });
  const living = room('living', 'living', rect(10.2, 7.2, 4.4, 7.2), { name: 'Sofa room', note: 'Opens to the terrace' });
  const terrace = room('terrace', 'terrace', rect(14.6, 0, 4.6, 14.4), { name: 'End terrace', note: 'Night air, a telescope' });
  const study = room('study', 'study', rect(0, 0, 7.2, 7.2), { name: 'The long desk', note: 'Six metres of worktop under north light' });
  const laundry = room('laundry', 'laundry', rect(7.2, 0, 3.0, 7.2), { name: 'Laundry' });
  const dress = room('dress', 'dressing', rect(10.2, 0, 3.0, 7.2), { name: 'Wardrobe' });
  const bed1 = room('bed1', 'bedroom', rect(13.2, 0, 6.0, 7.2), { name: 'Bedroom', main: true, note: 'Blackout shutters; sleeps till noon' });
  const screen = room('screen', 'studio', rect(0, 7.2, 4.8, 7.2), { name: 'Blackout room', note: 'No window on purpose: projector, rig, four friends', habitable: false });
  const hall2 = room('hall2', 'hall', rect(4.8, 7.2, 9.6, 2.4), { name: 'Upper hall', protected: true });
  const server = room('server', 'storage', rect(4.8, 9.6, 3.0, 4.8), { name: 'Server cupboard and store', note: 'Its heat warms the towels' });
  const land = room('land', 'hall', rect(7.8, 9.6, 2.4, 1.2), { name: 'Stairhead', protected: true, label: false });
  const stair1 = room('stair1', 'stair', rect(7.8, 10.8, 2.4, 3.6), { name: 'Stair', protected: true });
  const bath = room('bath', 'bath', rect(10.2, 9.6, 4.2, 4.8), { name: 'Bathroom' });
  const bed2 = room('bed2', 'bedroom', rect(14.4, 7.2, 4.8, 7.2), { name: 'Second bedroom', note: 'For the one who stayed after the tournament' });
  return unit({
    id: 'F', name: 'F: the Night owl’s loft (two floors)', occupants: 1, floorToFloor: 3.6,
    description: 'The other half of the interlock, for someone who codes, plays or edits through the night. Downstairs is small and sociable: kitchen, sofa room and a terrace across the end. Upstairs is long: a six-metre desk under north light, a windowless blackout room on the hub side, and two bedrooms at the far end with shutters.',
    levels: [
      level({
        outline: rect(4.8, 0, 14.4, 14.4),
        rooms: [kitchen, wc, ent, hall, stair0, living, terrace],
        doors: [
          entry('entry', { at: [6.0, 14.4], w: 1.0 }),
          door('entry', 'hall', { kind: 'opening', w: 1.2, at: [7.8, 9.9] }), door('hall', 'stair0', { kind: 'opening', w: 1.2, at: [9.0, 10.8] }),
          door('hall', 'kitchen', { w: 0.9, at: [9.0, 7.2], into: 'kitchen' }), door('hall', 'wc', { kind: 'sliding', w: 0.85, at: [7.8, 8.1] }),
          door('hall', 'living', { w: 0.9, at: [10.2, 9.0], into: 'living' }), open('kitchen', 'living'),
          door('kitchen', 'terrace', { kind: 'glazed', w: 3.0, at: [14.6, 3.6] }), door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [14.6, 10.8] }),
        ],
        windows: [win('kitchen', 'N', { count: 2, w: 2.4 })],
        furniture: [
          kitchenRun(kitchen, 'W', 0.9, { w: 4.2, sink: 0.5, hob: 2.2, fridge: 'end', oven: true, dishwasher: 1.45 }), f('hood', 4.9, 2.95, { rot: 270 }), f('island.stools', 7.0, 1.9, { rot: 90, w: 2.4 }), f('table.dining6', 10.6, 2.4),
          against(wc, 'N', 'wc', 0.5), against(wc, 'N', 'basin', 1.6),
          against(ent, 'W', 'coats', 0.4, { w: 1.8 }), against(ent, 'W', 'bootbench', 2.6), against(ent, 'S', 'parcel.hatch', 2.0),
          f('sofa.corner', 11.6, 12.3, { rot: 180 }), f('table.coffee', 11.8, 11.2), f('tv', 10.3, 11.2, { rot: 270, w: 1.6 }), f('plant', 13.9, 7.5),
          f('table.dining4', 15.9, 1.2), f('lounger', 15.4, 8.0), f('lounger', 16.6, 8.0), against(terrace, 'E', 'planter', 5.0, { w: 2.4 }), f('tree.small', 16.8, 11.8), f('guardrail', 14.7, 0.06, { w: 4.4 }),
        ],
        notes: [note('Up to the desk', [9.0, 12.6])],
      }),
      level({
        outline: rect(0, 0, 19.2, 14.4),
        rooms: [study, laundry, dress, bed1, screen, hall2, server, land, stair1, bath, bed2],
        doors: [
          door('hall2', 'land', { kind: 'opening', w: 1.2, at: [9.0, 9.6] }), door('land', 'stair1', { kind: 'opening', w: 1.2, at: [9.0, 10.8] }),
          door('hall2', 'screen', { w: 0.9, at: [4.8, 8.4], into: 'screen' }), door('hall2', 'study', { w: 0.9, at: [6.0, 7.2], into: 'study' }),
          door('hall2', 'laundry', { kind: 'sliding', w: 0.85, at: [8.7, 7.2] }), door('hall2', 'bed1', { w: 0.9, at: [13.8, 7.2], into: 'bed1', hinge: 'start' }),
          door('bed1', 'dress', { kind: 'sliding', w: 0.9, at: [13.2, 3.6] }), door('hall2', 'server', { kind: 'sliding', w: 0.85, at: [6.3, 9.6] }),
          door('hall2', 'bath', { kind: 'sliding', w: 0.9, at: [12.3, 9.6] }), door('hall2', 'bed2', { w: 0.9, at: [14.4, 8.4], into: 'bed2', hinge: 'start' }),
        ],
        windows: [win('study', 'N', { count: 2, w: 2.4 }), win('laundry', 'N', { w: 0.9, kind: 'high' }), win('bed1', 'N', { w: 2.4, at: [16.2, 0] }), win('bed1', 'E', { w: 2.4, at: [19.2, 2.4] }), win('bed2', 'E', { w: 2.4, at: [19.2, 11.4] })],
        furniture: [
          against(study, 'N', 'desk', 0.4, { w: 6.2, d: 0.9 }), against(study, 'W', 'bookshelf', 2.2, { w: 3.0 }), f('sofa.2', 2.6, 5.9, { rot: 180 }), f('printer', 5.6, 4.6, { rot: 90 }), f('plant', 0.3, 6.5),
          against(laundry, 'W', 'washer', 0.4), against(laundry, 'W', 'dryer', 1.1), against(laundry, 'N', 'sink.utility', 1.6), against(laundry, 'E', 'airer', 2.0),
          against(dress, 'W', 'wardrobe', 0.4, { w: 3.6 }), against(dress, 'N', 'shelves', 1.0, { w: 1.8 }), against(dress, 'S', 'cupboard', 0.8),
          against(bed1, 'S', 'bed.king', 2.6), f('bedside', 15.3, 6.75, { rot: 180 }), f('bedside', 17.65, 6.75, { rot: 180 }), against(bed1, 'E', 'windowseat', 1.5), f('armchair', 13.7, 0.5, { rot: 140 }),
          against(screen, 'W', 'screen', 1.8, { w: 3.6 }), f('sofa.corner', 2.0, 9.4, { rot: 90 }), against(screen, 'S', 'desk', 0.3, { w: 1.8 }), f('beanbag', 0.6, 8.0),
          against(server, 'W', 'shelves', 0.3, { w: 4.2, noAccess: true }), against(server, 'E', 'cupboard', 1.2, { w: 2.4 }),
          against(bath, 'S', 'bath', 0.3, { w: 1.75, d: 0.8 }), f('shower.level', 13.1, 13.1), against(bath, 'E', 'wc', 0.5), against(bath, 'W', 'basin.double', 0.5),
          against(bed2, 'S', 'bed.double', 1.9), against(bed2, 'N', 'wardrobe', 2.0, { w: 2.4 }), against(bed2, 'E', 'desk', 2.9),
        ],
        notes: [note('Down to the kitchen', [9.0, 12.6])],
      }),
    ],
    routes: [route('late', 'Late shift', [
      stop([16.2, 4.4], 'Shutters open at one in the afternoon', { lv: 1, time: '13:00' }),
      stop([9.0, 12.6], 'Down the stair', { lv: 1, time: '13:20', via: [[13.8, 7.2], [13.8, 8.4], [9.0, 8.4]] }),
      stop([7.2, 3.0], 'Eggs at the island', { lv: 0, time: '13:30', via: [[9.0, 9.0], [9.0, 7.2]] }),
      stop([3.4, 1.6], 'Seven hours at the long desk', { lv: 1, time: '15:00', via: [[9.0, 8.4], [6.0, 8.4], [6.0, 7.2]] }),
      stop([2.4, 10.8], 'Four friends and the tournament in the blackout room', { lv: 1, time: '23:00', via: [[6.0, 7.2], [6.0, 8.4], [4.8, 8.4]] }),
      stop([16.9, 6.0], 'Three in the morning on the terrace', { lv: 0, time: '03:00', via: [[9.0, 9.0], [10.2, 9.0], [14.6, 10.8]] }),
    ])],
  });
})();

// ================================================================ THE HUB
const cores = [
  core('s1', 'stair', H(0, 5.4, 3.0, 7.2), { name: 'West stair' }),
  core('s2', 'stair', H(25.8, 16.2, 3.0, 7.2), { name: 'East stair' }),
  core('lw', 'lift', H(10.2, 9.6, 2.4, 4.8), { name: 'Lifts', cars: 2, car: 'large' }),
  core('le', 'lift', H(16.2, 14.4, 2.4, 4.8), { name: 'Lifts', cars: 2, car: 'large' }),
  core('goods', 'lift', H(16.2, 12, 4.2, 2.4), { name: 'Goods, fire and evacuation lift', use: 'goods', through: true, evac: true, car: [2.4, 1.4] }),
  core('robot', 'lift', H(8.4, 14.4, 4.2, 2.4), { name: 'Robot lift', use: 'robot', car: [1.4, 1.1] }),
  core('r1', 'riser', H(0, 12.6, 3.0, 4.2), { name: 'Riser' }),
  core('r2', 'riser', H(25.8, 12, 3.0, 4.2), { name: 'Riser' }),
  core('r3', 'riser', H(5.4, 14.4, 3.0, 2.4), { name: 'Kitchen extract riser' }),
];
const landingParts = [
  H(0, 0, 7.2, 3.0), H(3.0, 3.0, 2.4, 16.2), H(0, 16.8, 3.0, 12), H(5.4, 16.8, 7.2, 2.4), H(12.6, 9.6, 3.6, 9.6),
  H(16.2, 9.6, 7.2, 2.4), H(23.4, 9.6, 2.4, 16.2), H(25.8, 0, 3.0, 12), H(21.6, 25.8, 7.2, 3.0),
];
const coreDoors = (walk = 'landing') => [
  door(walk, 'sl1', { w: 1.0, at: hp(1.5, 3.0), into: 'sl1' }), door(walk, 'sl1', { w: 1.0, at: hp(3.0, 4.2), into: 'sl1' }), door('sl1', 's1', { w: 1.0, at: hp(1.5, 5.4), into: 's1' }),
  door(walk, 'sl2', { w: 1.0, at: hp(27.3, 25.8), into: 'sl2' }), door(walk, 'sl2', { w: 1.0, at: hp(25.8, 24.6), into: 'sl2' }), door('sl2', 's2', { w: 1.0, at: hp(27.3, 23.4), into: 's2' }),
  door(walk, 'lw', { kind: 'sliding', w: 1.1, at: hp(12.6, 10.8) }), door(walk, 'lw', { kind: 'sliding', w: 1.1, at: hp(12.6, 13.2) }),
  door(walk, 'le', { kind: 'sliding', w: 1.1, at: hp(16.2, 15.6) }), door(walk, 'le', { kind: 'sliding', w: 1.1, at: hp(16.2, 18.0) }),
  door(walk, 'goods', { kind: 'sliding', w: 1.4, at: hp(16.2, 13.2) }), door(walk, 'robot', { kind: 'sliding', w: 1.1, at: hp(12.6, 15.6) }),
];
const stairLobbies = () => [
  space('sl1', 'stairlobby', H(0, 3.0, 3.0, 2.4), { name: 'Stair lobby', label: false }),
  space('sl2', 'stairlobby', H(25.8, 23.4, 3.0, 2.4), { name: 'Stair lobby', label: false }),
];
// the hub of a tower floor: landing, stair lobbies, the two floor rooms and the service rooms. `rooms` names the two floor rooms.
function towerHub({ north, south, bikes = null, ground = false, roof = false, extra = {} }) {
  const walk = roof ? 'roofgarden' : 'landing';
  return {
    spaces: [
      space('landing', walk, landingParts, roof ? { name: 'Roof walk', planting: false, label: false } : { name: ground ? 'Entrance hall' : 'Landing', note: ground ? 'A door from each of the four courts' : 'Four porches, each with a window to a slot' }),
      ...stairLobbies(),
      space('north', north.type || 'lounge', H(19.2, 0, 6.6, 9.6), { name: north.name, note: north.note, host: north.host, ...(north.opts || {}) }),
      space('south', south.type || 'lounge', H(3.0, 19.2, 6.6, 9.6), { name: south.name, note: south.note, host: south.host, ...(south.opts || {}) }),
      space('bikes', bikes ? bikes.type : 'bikestore', H(5.4, 3.0, 7.2, 6.6), bikes ? { name: bikes.name, note: bikes.note } : { name: 'Bike and board room', note: 'Ten bikes; they ride up in the goods lift' }),
      space('stackn', 'store', [H(12.6, 3.0, 6.6, 6.6), H(7.2, 0, 12, 3.0)], { name: 'The stack', note: 'Robot-kept store: skis, tents, the winter duvet' }),
      space('wcw', 'toilets', H(5.4, 9.6, 4.8, 4.8), { name: 'WC', note: 'One accessible' }),
      space('dock', 'robotdepot', [H(20.4, 12, 3.0, 2.4), H(18.6, 14.4, 4.8, 4.8)], { name: 'Robot dock', note: 'Cleaners and carriers charge here' }),
      space('parcels', 'store', H(16.2, 19.2, 7.2, 6.6), { name: 'Parcel and linen room', note: 'Sorted for the four doors' }),
      space('stacks', 'store', [H(9.6, 19.2, 6.6, 6.6), H(9.6, 25.8, 12, 3.0)], { name: 'The stack', label: false }),
    ],
    doors: [
      ...coreDoors(),
      ...(ground ? [
        door('landing', 'out', { kind: 'double', w: 1.8, at: hp(1.5, 28.8), into: 'landing' }), door('landing', 'out', { kind: 'double', w: 1.8, at: hp(27.3, 0), into: 'landing' }),
        door('landing', 'out', { kind: 'double', w: 1.6, at: hp(0, 1.5), into: 'landing' }), door('landing', 'out', { kind: 'double', w: 1.6, at: hp(28.8, 27.3), into: 'landing' }),
        door('s1', 'out', { w: 1.0, at: hp(0, 8.4) }), door('s2', 'out', { w: 1.0, at: hp(28.8, 20.4) }),
      ] : []),
      door('landing', 'north', { kind: 'double', w: 1.6, at: hp(21.3, 9.6), into: 'north' }), door('landing', 'south', { kind: 'double', w: 1.6, at: hp(7.5, 19.2), into: 'south' }),
      door('landing', 'bikes', { kind: 'sliding', w: 1.5, at: hp(5.4, 6.3) }), door('landing', 'stackn', { kind: 'sliding', w: 1.2, at: hp(17.7, 9.6) }),
      door('landing', 'wcw', { kind: 'sliding', w: 0.95, at: hp(5.4, 12.0) }),
      door('dock', 'goods', { kind: 'sliding', w: 1.4, at: hp(20.4, 13.2) }), door('landing', 'dock', { kind: 'sliding', w: 1.2, at: hp(23.4, 16.8) }),
      door('dock', 'parcels', { kind: 'sliding', w: 1.2, at: hp(21.9, 19.2) }), door('landing', 'parcels', { kind: 'sliding', w: 1.2, at: hp(23.4, 22.2) }),
      door('landing', 'stacks', { kind: 'sliding', w: 1.2, at: hp(11.1, 19.2) }),
    ],
    windows: [
      ...(ground || roof ? [] : [win('landing', 'W', { w: 2.4, at: hp(0, 1.5) }), win('landing', 'S', { w: 2.4, at: hp(1.5, 28.8) }), win('landing', 'N', { w: 2.4, at: hp(27.3, 0) }), win('landing', 'E', { w: 2.4, at: hp(28.8, 27.3) })]),
      win('sl1', 'W', { w: 1.5 }), win('sl2', 'E', { w: 1.5 }),
      win('north', 'N', { w: 5.4 }), win('south', 'S', { w: 5.4 }),
    ],
    furniture: [
      // porches: a seat in each window, a plant, a mat
      ...(ground ? [f('bench', G + 3.05, G + 8.0, { rot: 270 }), f('bench', G + 25.3, G + 19.2, { rot: 90 })]
        : [f('bench', G + 0.15, G + 0.7, { rot: 270 }), f('bench', G + 0.7, G + 28.2, { rot: 180 }), f('bench', G + 26.5, G + 0.15), f('bench', G + 28.2, G + 26.5, { rot: 90 }),
          f('plant', G + 0.2, G + 2.4), f('plant', G + 28.1, G + 25.9), f('plant', G + 2.4, G + 28.1), f('plant', G + 25.9, G + 0.2)]),
      // bike and board room
      ...(bikes ? (bikes.furniture || []) : [array(f('bikerack', G + 5.6, G + 3.2, { w: 3.0 }), { nx: 2, dx: 3.4 }), f('bike.cargo', G + 11.4, G + 6.6), against(H(5.4, 3.0, 7.2, 6.6), 'S', 'shelves', 1.6, { w: 3.6 })]),
      // the stacks
      array(f('shelves', G + 13.0, G + 3.4, { w: 5.6, noAccess: true }), { ny: 3, dy: 1.7 }), array(f('shelves', G + 7.6, G + 0.3, { w: 5.2, noAccess: true }), { nx: 2, dx: 5.8 }), f('robot', G + 15.0, G + 8.6),
      array(f('shelves', G + 10.0, G + 21.6, { w: 5.6, noAccess: true }), { ny: 3, dy: 1.7 }), array(f('shelves', G + 10.0, G + 28.0, { w: 5.2, noAccess: true }), { nx: 2, dx: 5.8 }), f('robot', G + 12.4, G + 19.9),
      f('bench', G + 13.6, G + 9.7), f('bench', G + 13.6, G + 18.65, { rot: 180 }),
      // WC
      f('wc.accessible', G + 7.9, G + 9.7, { rot: 90 }), array(f('wc.cubicle', G + 8.5, G + 11.5, { rot: 90 }), { ny: 3, dy: 0.93 }), against(H(5.4, 9.6, 4.8, 4.8), 'N', 'basin', 0.4), against(H(5.4, 9.6, 4.8, 4.8), 'N', 'basin', 1.3),
      // robot dock, parcel room
      array(f('robot.dock', G + 18.65, G + 14.7, { rot: 270 }), { ny: 4, dy: 1.0 }), f('robot', G + 21.9, G + 12.9),
      against(H(16.2, 19.2, 7.2, 6.6), 'W', 'shelves', 0.4, { w: 5.6 }), against(H(16.2, 19.2, 7.2, 6.6), 'S', 'shelves', 1.2, { w: 4.4 }), f('robot', G + 19.4, G + 22.0),
      ...(extra.furniture || []),
    ],
  };
}

// ---------------------------------------------------------------- helpers for wings and floors
const wf = (k, items) => frame({ at: WING[k].at, rot: WING[k].rot }, items);
const flatDeep = (a) => (Array.isArray(a) && !(a.length === 2 && typeof a[0] === 'number') ? a.flatMap(flatDeep) : [a]);
// sort a mixed list (as frame() returns it) into the lists a floor wants
function sortItems(...lists) {
  const out = { spaces: [], doors: [], windows: [], furniture: [], notes: [] };
  for (const it of lists.flatMap(flatDeep)) {
    if (!it) continue;
    if (it.parts) out.spaces.push(it);
    else if (it.text != null) out.notes.push(it);
    else if (it.edge != null && it.room != null) out.windows.push(it);
    else if (it.a != null && it.b != null) out.doors.push(it);
    else if (typeof it.kind === 'string' && typeof it.x === 'number') out.furniture.push(it);
  }
  return out;
}
const WHOLE = rect(0, 0, 33.6, 14.4);
// one room filling a wing: two pairs of doors from the porch, windows on the long side, both ends and the open part of the flank
function shell(k, id, type, name, o = {}, fit = []) {
  return wf(k, [
    space(id, type, WHOLE, { name, occupancy: 49, ...o }),
    door('landing', id, { kind: 'double', w: 1.6, at: [15.6, 14.4], into: id }), door('landing', id, { kind: 'double', w: 1.6, at: [20.2, 14.4], into: id }),
    win(id, 'N', { count: 7, w: 3.0 }), win(id, 'W', { w: 8.4 }), win(id, 'E', { count: 2, w: 3.6 }), win(id, 'S', { w: 3.0, at: [3.6, 14.4] }), win(id, 'S', { w: 3.0, at: [9.6, 14.4] }),
    fit,
  ]);
}
// a wing as two rooms: A at the open end (three outside walls), B at the inner end; each with its own door from the porch
function pair(k, a, b, fit = [], split = 18) {
  return wf(k, [
    space(a.id, a.type, rect(0, 0, split, 14.4), { name: a.name, occupancy: Math.min(49, a.occ || 49), ...(a.o || {}) }),
    space(b.id, b.type, rect(split, 0, 33.6 - split, 14.4), { name: b.name, occupancy: Math.min(49, b.occ || 49), ...(b.o || {}) }),
    door('landing', a.id, { kind: 'double', w: 1.6, at: [(14.4 + split) / 2, 14.4], into: a.id }), door('landing', b.id, { kind: 'double', w: 1.6, at: [split + 1.6, 14.4], into: b.id }),
    door(a.id, b.id, { kind: 'double', w: 1.6, at: [split, 5.0], into: b.id }),
    win(a.id, 'N', { count: 4, w: 3.0 }), win(a.id, 'W', { w: 8.4 }), win(a.id, 'S', { w: 3.0, at: [3.6, 14.4] }), win(a.id, 'S', { w: 3.0, at: [9.6, 14.4] }),
    win(b.id, 'N', { count: 3, w: 3.0 }), win(b.id, 'E', { count: 2, w: 3.6 }),
    fit,
  ]);
}

// ---------------------------------------------------------------- the two floor rooms off every tower landing
// Drawn in a room frame 6.6 x 9.6 m with the window at the top and the door at the bottom; the south room is the same turned round.
const RM = rect(0, 0, 6.6, 9.6);
const roomFits = {
  sofa: [against(RM, 'W', 'sofa.3', 1.2), f('table.coffee', 1.9, 2.0, { rot: 90 }), f('armchair', 3.3, 1.1, { rot: 70 }), f('armchair', 3.3, 3.0, { rot: 110 }), against(RM, 'E', 'bookshelf', 0.8, { w: 3.6 }), f('plant', 5.9, 0.3), against(RM, 'N', 'windowseat', 0.5, { w: 2.4 }), f('rug', 1.2, 1.0, { w: 3.2, d: 3.2 })],
  table: [f('table.dining8', 2.0, 1.6), against(RM, 'E', 'counter', 5.0, { w: 2.4 }), against(RM, 'E', 'sink', 5.6), against(RM, 'W', 'cupboard', 5.4, { w: 1.8 }), f('plant', 0.3, 0.3), against(RM, 'N', 'windowseat', 3.8, { w: 2.4 })],
  laundry: [against(RM, 'W', 'washer', 1.0), against(RM, 'W', 'washer', 1.7), against(RM, 'W', 'dryer', 2.4), against(RM, 'W', 'dryer', 3.1), against(RM, 'W', 'sink.utility', 4.2), f('table.cafe', 3.6, 0.8), f('table.cafe', 5.0, 0.8), against(RM, 'E', 'airer', 3.2), against(RM, 'E', 'bench', 5.6), f('plant', 0.3, 0.3)],
  desk: [against(RM, 'N', 'desk', 0.5, { w: 2.6 }), against(RM, 'N', 'desk', 3.5, { w: 2.6 }), against(RM, 'W', 'workbench', 3.2, { w: 2.4 }), against(RM, 'E', 'toolwall', 3.0, { w: 2.4 }), against(RM, 'E', 'shelves', 5.8, { w: 1.8 }), f('table.side', 3.0, 5.0)],
  screen: [against(RM, 'W', 'screen', 2.0, { w: 3.6 }), f('sofa.corner', 3.4, 2.2, { rot: 90 }), f('beanbag', 1.8, 1.6), f('beanbag', 1.8, 4.6), against(RM, 'E', 'shelves', 6.2, { w: 1.8 }), f('plant', 5.9, 0.3)],
  nap: [against(RM, 'W', 'bed.single', 0.8), against(RM, 'W', 'bed.single', 3.4), against(RM, 'E', 'bed.single', 0.8), f('plant', 3.0, 0.3), against(RM, 'E', 'bookshelf', 4.0, { w: 1.8 }), f('armchair', 5.4, 6.2, { rot: 180 })],
  games: [f('pooltable', 2.6, 1.6), against(RM, 'W', 'bench', 1.0), against(RM, 'W', 'shelves', 5.6, { w: 1.8 }), f('table.cafe', 5.4, 6.2), f('plant', 0.3, 0.3)],
  tea: [against(RM, 'W', 'counter', 4.2, { w: 2.4 }), against(RM, 'W', 'sink', 4.8), f('table.round', 2.4, 0.8), against(RM, 'E', 'windowseat', 4.4), against(RM, 'E', 'bookshelf', 6.6, { w: 1.8 }), f('plant', 0.3, 0.3), f('stove', 0.15, 3.0, { rot: 270 })],
};
const northFit = (key) => frame({ at: hp(19.2, 0) }, roomFits[key]);
const southFit = (key) => frame({ at: hp(9.6, 28.8), rot: 180 }, roomFits[key]);

// ---------------------------------------------------------------- dwelling floors
const U = (id, wing, extra = {}) => place(id, { at: WING[wing].box, rot: WING[wing].rot, label: `${id} ${WING[wing].name}`, ...extra });
const duplex = (part) => [place('E', { at: [38.4, 43.2], rot: 180, part, label: 'E south' }), place('F', { at: [24, 43.2], rot: 180, part, label: 'F south' })];
const hoodNames = ['Makers', 'Cooks and hosts', 'Players and night owls', 'Movers', 'Growers and the quiet floor'];
function homeFloor({ id, name, first, units, north, south, description, overrides = [] }) {
  const hub = towerHub({ north, south, extra: { furniture: [northFit(north.fit), southFit(south.fit)] } });
  return floor({
    id, name, levels: [first, first + 28], every: 7, height: 3.6, description,
    units, spaces: hub.spaces, doors: hub.doors, windows: hub.windows, furniture: hub.furniture, overrides,
    notes: [note('Robots leave parcels in the hatch by each door', hp(14.4, 21.0))],
  });
}
const dwellText = (what) => `${what} The landing is four porches, each with a seat in a window that looks out through a slot between the wings; the two floor rooms belong to the neighbourhood of 24, not to the four doors beside them.`;
const T1 = homeFloor({
  id: 'home1', name: 'Homes, floor 1 of a neighbourhood (duplex doors)', first: 4,
  units: [U('A', 'n'), U('B', 'e'), U('C', 'w'), ...duplex(0)],
  north: { name: 'Laundry café', note: 'Two machines, two tables, north light', type: 'sharedlaundry', fit: 'laundry' },
  south: { name: 'Breakfast room', note: 'Sun at noon; whoever is up makes the coffee', fit: 'table' },
  description: dwellText('The lowest floor of each neighbourhood. Three lofts and the lower floors of the two interlocking duplexes in the south wing: five front doors.'),
  overrides: [
    { levels: 4, name: 'Makers, level 4', spaces: { north: { name: 'Wash and overalls', note: 'The machines that take sawdust' }, south: { name: 'Breakfast room', note: 'Drawings pinned up over the toast' } } },
    { levels: 18, name: 'Players and night owls, level 18', spaces: { south: { name: 'Breakfast room', note: 'Breakfast is at two in the afternoon here' } } },
    { levels: 25, name: 'Movers, level 25', spaces: { north: { name: 'Kit wash', note: 'Chalk bags and lycra' } } },
  ],
});
const T2 = homeFloor({
  id: 'home2', name: 'Homes, floor 2 (duplex upper floors)', first: 5,
  units: [U('C', 'n'), U('D', 'e'), U('A', 'w'), ...duplex(1)],
  north: { name: 'Screen den', note: 'A film most nights, door shut', fit: 'screen' },
  south: { name: 'Nap room', note: 'Three daybeds in the sun', fit: 'nap' },
  description: dwellText('Three lofts and the upper floors of the two duplexes: three front doors.'),
  overrides: [{ levels: 12, name: 'Cooks and hosts, level 12', spaces: { north: { name: 'Cookbook den', note: 'Food films and four hundred cookbooks' } } }],
});
const T3 = homeFloor({
  id: 'home3', name: 'Homes, floor 3 (under the club)', first: 6,
  units: [U('A', 'n'), U('B', 'e'), U('D', 's'), U('B', 'w')],
  north: { name: 'Mending table', note: 'Sewing machine, soldering iron, glue', type: 'cowork', fit: 'desk' },
  south: { name: 'Sun room', note: 'Sofas, books left by neighbours', fit: 'sofa' },
  description: dwellText('Four lofts, one floor below the neighbourhood’s club.'),
  overrides: [{ levels: 34, name: 'Growers, level 34', spaces: { north: { name: 'Seed table', note: 'Seed packets sorted in January' }, south: { name: 'Sun room', note: 'Seedlings on every sill' } } }],
});
const T4 = homeFloor({
  id: 'home4', name: 'Homes, floor 4 (over the club)', first: 8,
  units: [U('C', 'n'), U('D', 'e'), U('A', 's'), U('C', 'w')],
  north: { name: 'Paper room', note: 'Zines, maps, a risograph', type: 'library', fit: 'desk' },
  south: { name: 'Tea kitchen', note: 'A stove, a round table, somebody’s cake', fit: 'tea' },
  description: dwellText('Four lofts, one floor above the club; its noise is kept below a floating floor.'),
  overrides: [{ levels: 22, name: 'Players and night owls, level 22', spaces: { north: { name: 'Score room', note: 'Sheet music and a photocopier' } } }],
});
const T5 = homeFloor({
  id: 'home5', name: 'Homes, floor 5', first: 9,
  units: [U('A', 'n'), U('B', 'e'), U('B', 's'), U('A', 'w')],
  north: { name: 'Games table', note: 'A pool table and a league ladder on the wall', fit: 'games' },
  south: { name: 'Long breakfast', note: 'Sundays: eight places, papers, no hurry', fit: 'table' },
  description: dwellText('Four lofts.'),
});
const T6 = homeFloor({
  id: 'home6', name: 'Homes, floor 6 (top of a neighbourhood)', first: 10,
  units: [U('C', 'n'), U('D', 'e'), U('C', 's'), U('B', 'w')],
  north: { name: 'Listening room', note: 'One good pair of speakers, no talking', fit: 'sofa' },
  south: { name: 'Laundry in the sun', note: 'Washing dries on the south glass', type: 'sharedlaundry', fit: 'laundry' },
  description: dwellText('Four lofts, at the top of each neighbourhood.'),
});

// ================================================================ FITS FOR WINGS (wing frame: 33.6 x 14.4, doors at x 15.6 and 20.2 on y = 14.4)
const benches = (x0, n, y, o = {}) => array(f('workbench', x0, y, { w: 2.4, ...o }), { nx: n, dx: 3.6 });
const fits = {
  workshop: [benches(1.2, 4, 0.2), benches(1.2, 3, 4.6, { d: 1.2 }), f('tablesaw', 14.6, 3.4), f('lathe', 20.0, 0.2), f('lathe', 23.4, 0.2), against(WHOLE, 'E', 'toolwall', 2.0, { w: 4.8 }), against(WHOLE, 'E', 'shelves', 8.0, { w: 4.8 }),
    array(f('shelves', 22.8, 14.4 - 0.5, { rot: 180, w: 4.8 }), { nx: 2, dx: 5.2 }), f('printer', 25.0, 5.0), f('printer', 27.6, 5.0), f('kiln', 31.6, 0.3), f('table.shared', 15.0, 7.6, { w: 6.0 }),
    array(f('set.flat', 2.6, 9.0, { rot: 90, w: 4.6 }), { nx: 4, dx: 3.0 }), array(f('set.table', 3.3, 10.4), { nx: 3, dx: 3.0 }), f('plant', 0.3, 13.6)],
  lab: [array(f('desk', 1.0, 0.2, { w: 2.4 }), { nx: 5, dx: 3.2 }), array(f('workbench', 2.0, 5.2, { w: 3.0, d: 1.2 }), { nx: 4, dx: 4.6 }), f('printer', 20.6, 5.0), f('printer', 22.6, 5.0), against(WHOLE, 'E', 'shelves', 1.0, { w: 5.4 }), against(WHOLE, 'E', 'toolwall', 7.6, { w: 4.8 }),
    f('robot', 6.0, 9.6), f('robot', 9.0, 10.4), f('robot.dock', 0.2, 10.0, { rot: 270 }), f('robot.dock', 0.2, 11.2, { rot: 270 }), f('table.shared', 24.0, 9.6, { w: 6.0 }), against(WHOLE, 'S', 'shelves', 2.0, { w: 6.0 }), f('rug', 3.0, 8.6, { w: 9.6, d: 3.8 })],
  hall24: [f('table.refectory', 3.6, 3.2, { w: 7.4 }), f('hearth', 0.15, 6.4, { rot: 270 }), against(rect(0, 0, 18, 14.4), 'S', 'cupboard', 1.0, { w: 3.6 }), f('sofa.3', 3.0, 9.8), f('sofa.3', 3.0, 12.6, { rot: 180 }), f('table.coffee', 3.5, 11.3), f('piano.upright', 12.0, 9.2, { rot: 90 }), f('plant', 0.3, 0.3), f('plant', 17.2, 0.3)],
  kitchen: [against(rect(18, 0, 15.6, 14.4), 'N', 'counter', 1.0, { w: 1.0 }), against(rect(18, 0, 15.6, 14.4), 'N', 'range', 2.0), against(rect(18, 0, 15.6, 14.4), 'N', 'counter', 3.0, { w: 3.6 }), against(rect(18, 0, 15.6, 14.4), 'N', 'sink', 4.4), against(rect(18, 0, 15.6, 14.4), 'N', 'range', 6.6), against(rect(18, 0, 15.6, 14.4), 'N', 'counter', 7.6, { w: 3.0 }), against(rect(18, 0, 15.6, 14.4), 'N', 'sink', 9.0),
    f('hood', 20.05, 0.1), f('hood', 24.65, 0.1), array(f('island', 20.4, 3.4, { w: 3.0, d: 1.2 }), { nx: 3, dx: 4.2 }), against(rect(18, 0, 15.6, 14.4), 'E', 'fridge', 3.0), against(rect(18, 0, 15.6, 14.4), 'E', 'fridge', 3.8), against(rect(18, 0, 15.6, 14.4), 'E', 'oven', 5.0), against(rect(18, 0, 15.6, 14.4), 'E', 'oven', 5.7), against(rect(18, 0, 15.6, 14.4), 'E', 'dishwasher', 7.0),
    f('table.shared', 23.6, 8.4, { w: 4.8 }), f('parcel.hatch', 31.6, 13.85, { rot: 180 }), f('robot', 30.6, 11.4), against(rect(18, 0, 15.6, 14.4), 'S', 'shelves', 6.0, { w: 4.8 })],
  lounge: [f('sofa.corner', 2.0, 2.0), f('sofa.3', 6.4, 2.6, { rot: 90 }), f('table.coffee', 4.6, 3.0), f('rug', 2.4, 1.8, { w: 4.6, d: 3.6 }), array(f('table.cafe', 10.0, 1.6), { nx: 3, dx: 2.4 }), against(WHOLE, 'S', 'bookshelf', 1.0, { w: 6.0 }), f('armchair', 2.0, 9.6, { rot: 120 }), f('armchair', 4.4, 9.6, { rot: 240 }), f('table.side', 3.4, 10.0), f('plant', 0.3, 0.3), f('plant', 0.3, 13.6)],
};

// ---------------------------------------------------------------- commons floors
function commonsFloor({ id, name, levels, every, height = 4.8, description, wings, north, south, bikes, ground = false, acoustic, states, extra = [], notes = [], sightlines, overrides }) {
  const hub = towerHub({ north, south, bikes, ground, extra: { furniture: [north.fit ? northFit(north.fit) : north.furniture || [], south.fit ? southFit(south.fit) : south.furniture || []] } });
  const w = sortItems(wings, extra);
  return floor({
    id, name, levels, every, height, description, acoustic, states, sightlines, overrides,
    spaces: [...hub.spaces, ...w.spaces], doors: [...hub.doors, ...w.doors], windows: [...hub.windows, ...w.windows], furniture: [...hub.furniture, ...w.furniture], notes: [...notes, ...w.notes],
  });
}
const FLOAT = 'every commons storey is 4.8 m: a floating screed on isolators under foot and a 0.9 m serviced, insulated plenum over head, so the lofts above and below hear neither feet nor music';

// ---- level 0: the street floor
const street = commonsFloor({
  id: 'street', name: 'Street floor', levels: 0, height: 5.4, ground: true,
  description: 'Four ways in, one from each court between the wings, meeting at the lifts. North wing: the robot depot, seen through glass from the parcel hall, where a robot hands over what is too big for a hatch and the library of things lends a drill or a tent. East wing: the Front room, café by day, with doors east onto the square; the Playhouse is ninety metres across it. South wing: bikes and the repair bay. West wing: the pantry, stocked overnight, and the bakehouse.',
  north: { name: 'Host’s desk', note: 'Keys, post, a person who knows your name', furniture: frame({ at: hp(19.2, 0) }, [against(RM, 'N', 'reception', 2.0), against(RM, 'W', 'mailboxes', 1.0, { w: 4.8 }), against(RM, 'E', 'bench', 2.0), f('plant', 5.9, 0.3), f('armchair', 4.6, 5.2, { rot: 200 })]) },
  south: { name: 'Mud room', note: 'Boots, umbrellas, a dog shower', furniture: frame({ at: hp(9.6, 28.8), rot: 180 }, [against(RM, 'W', 'lockers', 0.8, { w: 4.8 }), against(RM, 'E', 'bootbench', 0.8, { w: 3.0 }), against(RM, 'E', 'coats', 4.2, { w: 2.4 }), f('shower.level', 0.2, 6.4), against(RM, 'N', 'bench', 2.4)]) },
  bikes: { type: 'store', name: 'Pram and chair park', note: 'Loan wheelchairs, trolleys', furniture: [f('pram.park', G + 5.6, G + 3.2), f('scooter.bay', G + 9.0, G + 3.2), f('wheelchair', G + 10.4, G + 3.3), f('wheelchair', G + 11.4, G + 3.3), against(H(5.4, 3.0, 7.2, 6.6), 'S', 'shelves', 1.6, { w: 3.6 })] },
  wings: [
    pair('n', { id: 'depot', type: 'robotdepot', name: 'Robot depot', o: { note: 'Twenty-one docks; robots charge, wash and load here. No staff room, because there is no staff' } }, { id: 'parcelhall', type: 'toollibrary', name: 'Parcel hall and library of things', o: { note: 'Big parcels over the counter; borrow a drill, a tent, a punch bowl', host: 'A robot at the counter, a resident on Saturdays' } }, [
      array(f('robot.dock', 0.3, 0.3), { nx: 12, dx: 1.2 }), array(f('robot.dock', 0.3, 13.6, { rot: 180 }), { nx: 9, dx: 1.2 }), array(f('robot', 1.0, 3.0), { nx: 6, dx: 2.2 }), array(f('shelves', 2.0, 6.0, { w: 6.0, noAccess: true }), { nx: 2, ny: 2, dx: 7.4, dy: 2.6 }), f('sink.utility', 17.3, 0.3, { rot: 90 }), f('bike.cargo', 12.0, 10.4), f('bike.cargo', 13.4, 10.4),
      f('reception', 18.3, 6.0, { rot: 270, w: 3.6 }), array(f('shelves', 21.6, 1.0, { w: 4.8 }), { ny: 3, dy: 2.4 }), array(f('shelves', 27.6, 1.0, { w: 4.8 }), { ny: 3, dy: 2.4 }), against(rect(18, 0, 15.6, 14.4), 'E', 'lockers', 8.4, { w: 4.8 }), f('table.shared', 23.4, 9.2, { w: 4.8 }), f('bench', 27.0, 13.8, { rot: 180 }), f('parcel.hatch', 18.1, 2.0, { rot: 270 }), f('parcel.hatch', 18.1, 10.4, { rot: 270 }),
    ]),
    shell('e', 'front', 'cafe', 'The Front room', { occupancy: 120, note: 'Café by day, 94 seats; the Playhouse is across the square', host: 'Whoever has the apron this week', zone: 'public' }, [
      f('bar.counter', 13.0, 9.2, { w: 5.0 }), gridFill(rect(1.0, 1.0, 12.0, 12.4), 'table.dining4', { dx: 3.2, dy: 3.2, margin: 0.4 }), array(f('table.cafe', 15.0, 1.4), { nx: 6, dx: 2.4 }), array(f('table.round', 16.0, 4.6), { nx: 3, dx: 3.6 }), f('sofa.corner', 28.6, 1.2), f('table.coffee', 28.8, 3.6), f('sofa.3', 29.0, 5.6, { rot: 180 }), f('piano.upright', 31.8, 8.4, { rot: 90 }), f('hearth', 26.0, 13.5, { rot: 180 }), f('plant', 0.3, 0.3), f('plant', 33.0, 0.3),
    ]),
    pair('s', { id: 'bikehall', type: 'bikestore', name: 'Bike and gear hall', o: { note: '80 bikes on racks and 6 cargo bikes here, ten more on every floor; a door straight out' } }, { id: 'repair', type: 'makerspace', name: 'Repair bay', o: { note: 'Stands, a wheel jig, a compressor', host: 'Tuesday bike club' } }, [
      array(f('bikerack', 1.2, 0.6, { w: 4.8 }), { nx: 3, ny: 2, dx: 5.6, dy: 3.4 }), array(f('bikerack', 1.2, 7.6, { w: 4.8 }), { nx: 2, ny: 2, dx: 5.6, dy: 3.4 }), array(f('rack.cargo', 12.4, 7.6), { nx: 1, ny: 2, dy: 3.2 }), f('rack.cargo', 15.2, 7.6),
      array(f('workbench', 19.2, 0.2, { w: 3.0 }), { nx: 4, dx: 3.6 }), against(rect(18, 0, 15.6, 14.4), 'E', 'toolwall', 2.0, { w: 4.8 }), array(f('bike', 21.0, 5.0), { nx: 4, dx: 2.4 }), against(rect(18, 0, 15.6, 14.4), 'S', 'shelves', 6.0, { w: 6.0 }), f('sink.utility', 32.9, 9.0, { rot: 90 }),
    ]),
    pair('w', { id: 'pantry', type: 'shop', name: 'The pantry', o: { note: 'Nothing has a price; robots restock at four in the morning' } }, { id: 'bakehouse', type: 'sharedkitchen', name: 'Bakehouse', o: { note: 'Bread at six, baked by whoever signed up', host: 'The dawn rota' } }, [
      array(f('shelves', 1.6, 1.4, { w: 6.0 }), { nx: 2, ny: 4, dx: 7.6, dy: 2.6 }), array(f('fridge', 0.1, 11.0, { rot: 270 }), { ny: 4, dy: 0.8 }), f('market.stall', 3.0, 11.6), f('market.stall', 6.4, 11.6), f('reception', 10.4, 12.0, { w: 3.0 }),
      array(f('oven.deck', 19.2, 0.3), { nx: 3, dx: 2.2 }), f('hood', 19.5, 0.2, { w: 6.0 }), array(f('island', 20.0, 4.0, { w: 3.6, d: 1.2 }), { nx: 3, dx: 4.4 }), against(rect(18, 0, 15.6, 14.4), 'E', 'sink', 1.0), against(rect(18, 0, 15.6, 14.4), 'E', 'counter', 1.0, { w: 4.8 }), against(rect(18, 0, 15.6, 14.4), 'E', 'fridge', 6.4), against(rect(18, 0, 15.6, 14.4), 'S', 'shelves', 6.4, { w: 6.0 }), f('table.shared', 23.0, 8.4, { w: 4.2 }),
    ]),
  ],
  extra: [
    door('depot', 'out', { kind: 'double', w: 2.4, at: [0, 7.2] }), door('parcelhall', 'out', { kind: 'double', w: 1.6, at: [33.6, 7.2], into: 'parcelhall' }),
    door('front', 'out', { kind: 'double', w: 1.8, at: [57.6, 9.6], into: 'front' }), door('front', 'out', { kind: 'double', w: 1.8, at: [57.6, 24], into: 'front' }),
    door('bikehall', 'out', { kind: 'double', w: 1.8, at: [57.6, 50.4] }), door('pantry', 'out', { kind: 'double', w: 1.6, at: [7.2, 57.6], into: 'pantry' }),
  ],
  notes: [note('Front door, from the south court', hp(1.5, 30.2)), note('The Playhouse door: ninety metres across the square', [59.4, 16.8]), note('Robots and deliveries', [-2.6, 7.2])],
});

// ---- level 1: the Table
const table = commonsFloor({
  id: 'table', name: 'The Table', levels: 1, acoustic: FLOAT,
  description: 'One floor where the house eats. The Long table in the east wing seats 126 on seven tables, enough for every resident at once, with an open kitchen across its end; you can sit down to what the week’s crew has made or cook beside them. North: a cook-in kitchen of eight stations and a supper room that a different group takes over each season. South, in the sun: the bar. West: the morning room and the fireside. Robots wash up and carry; nobody works here who did not choose to.',
  north: { name: 'Cloakroom', note: 'Coats and bags for the bar', furniture: frame({ at: hp(19.2, 0) }, [against(RM, 'W', 'coats', 0.6, { w: 6.0 }), against(RM, 'E', 'coats', 0.6, { w: 6.0 }), against(RM, 'N', 'bench', 2.4)]) },
  south: { name: 'Small dining room', note: 'Eight, by the south window: birthdays, parents', fit: 'table' },
  wings: [
    pair('n', { id: 'cookin', type: 'sharedkitchen', name: 'Cook-in kitchen', o: { note: 'Eight stations, each with hob, oven, sink and extract', host: 'This season: the dumpling school' } }, { id: 'supper', type: 'restaurant', name: 'Supper room', occ: 40, o: { occupancy: 40, note: '40 places; whoever cooked in the kitchen next door serves here', host: 'A new crew each season' } }, [
      array([f('island', 1.4, 1.2, { w: 2.6, d: 1.2 }), f('range', 4.1, 1.3, { rot: 0 }), f('sink', 1.5, 1.3), f('hood', 4.15, 1.4)], { nx: 3, dx: 5.4 }), array([f('island', 1.4, 5.4, { w: 2.6, d: 1.2 }), f('range', 4.1, 5.5), f('sink', 1.5, 5.5), f('hood', 4.15, 5.6)], { nx: 3, dx: 5.4 }),
      array([f('island', 1.4, 9.6, { w: 2.6, d: 1.2 }), f('range', 4.1, 9.7), f('sink', 1.5, 9.7), f('hood', 4.15, 9.8)], { nx: 2, dx: 5.4 }), against(rect(0, 0, 18, 14.4), 'S', 'fridge', 0.4), against(rect(0, 0, 18, 14.4), 'S', 'fridge', 1.2), against(rect(0, 0, 18, 14.4), 'S', 'fridge', 2.0), f('parcel.hatch', 12.0, 13.85, { rot: 180 }),
      gridFill(rect(19.0, 0.8, 13.8, 9.6), 'table.dining4', { dx: 2.8, dy: 3.2, margin: 0.4, max: 10 }), f('kitchen.pass', 18.2, 9.4, { rot: 270, w: 3.0 }), f('plant', 33.0, 0.3),
    ]),
    wf('e', [
      space('openk', 'sharedkitchen', rect(0, 0, 7.2, 14.4), { name: 'Open kitchen', note: 'Four ranges, a deck oven, a pass 6 m long; extract to the roof by its own riser', host: 'The week’s kitchen crew, twelve volunteers' }),
      space('longtable', 'dininghall', rect(7.2, 0, 26.4, 14.4), { name: 'The Long table', occupancy: 130, note: '126 places at seven tables', host: 'Everyone, in turn' }),
      door('landing', 'longtable', { kind: 'double', w: 1.8, at: [15.4, 14.4], into: 'longtable' }), door('landing', 'longtable', { kind: 'double', w: 1.8, at: [25.4, 14.4], into: 'longtable' }),
      door('openk', 'longtable', { kind: 'opening', w: 2.4, at: [7.2, 2.6] }), door('openk', 'longtable', { kind: 'opening', w: 2.4, at: [7.2, 12.0] }),
      win('openk', 'N', { w: 4.2 }), win('openk', 'W', { w: 8.4 }), win('openk', 'S', { w: 3.0 }), win('longtable', 'N', { count: 6, w: 3.0 }), win('longtable', 'E', { count: 2, w: 3.6 }), win('longtable', 'S', { w: 3.0, at: [10.8, 14.4] }),
      array(f('range', 0, 2.0, { rot: 270 }), { ny: 4, dy: 2.4 }), array(f('counter', 0, 3.05, { rot: 270, w: 1.3 }), { ny: 3, dy: 2.4 }), against(rect(0, 0, 7.2, 14.4), 'W', 'counter', 10.3, { w: 2.6 }), f('sink', 0, 11.2, { rot: 270 }), f('hood', 0.1, 2.0, { rot: 270, w: 8.6 }), f('oven.deck', 5.2, 0.3), f('fridge', 5.2, 13.6, { rot: 180 }), f('fridge', 6.0, 13.6, { rot: 180 }),
      f('island', 2.6, 2.6, { w: 1.2, d: 9.0 }), f('kitchen.pass', 6.3, 5.2, { rot: 90, w: 4.2 }),
      array(f('table.refectory', 9.0, 0.9, { w: 5.6, d: 2.0 }), { nx: 4, ny: 2, dx: 6.0, dy: 3.4 }).slice(0, 7), f('hearth', 27.6, 5.0), f('piano.upright', 31.9, 4.6, { rot: 90 }), f('robot', 9.4, 8.6), f('plant', 33.0, 0.3), f('plant', 8.0, 13.6),
    ]),
    shell('s', 'bar', 'bar', 'The Bar', { note: '46 seats, posted for 49; a fire, a small stage', host: 'Two neighbours behind the counter each night' }, [
      f('bar.counter', 1.0, 1.0, { w: 7.2 }), array(f('stool', 1.4, 2.6), { nx: 8, dx: 0.85 }), array(f('table.cafe', 10.4, 1.4), { nx: 5, dx: 2.6 }), array(f('table.dining4', 2.0, 6.0), { nx: 4, dx: 3.2 }), f('stage', 26.6, 1.0, { w: 6.0, d: 3.6 }), f('piano.upright', 31.0, 5.2, { rot: 90 }),
      f('sofa.corner', 1.0, 10.4, { rot: 270 }), f('table.coffee', 3.4, 11.4), f('hearth', 6.6, 13.5, { rot: 180 }), f('pooltable', 24.0, 8.4, { rot: 90 }), f('sofa.3', 28.6, 10.0, { rot: 90 }), f('plant', 33.0, 13.6),
      f('table.round', 9.6, 9.6), array(f('table.cafe', 16.0, 5.6), { nx: 3, dx: 2.4 }), f('pingpong', 23.0, 3.6),
    ]),
    pair('w', { id: 'morning', type: 'cafe', name: 'Morning room', o: { note: 'Coffee from six, 42 seats, the papers', host: 'The early birds' } }, { id: 'fireside', type: 'lounge', name: 'Fireside', o: { note: 'Board games, a hearth, nobody asks you to move' } }, [
      f('bar.counter', 12.6, 1.0, { w: 4.4 }), gridFill(rect(0.8, 0.8, 11.0, 8.0), 'table.dining4', { dx: 2.8, dy: 3.4, margin: 0.4 }), array(f('table.cafe', 1.4, 10.8), { nx: 5, dx: 2.4 }),
      against(rect(18, 0, 15.6, 14.4), 'E', 'hearth', 5.0), f('sofa.corner', 27.6, 3.4), f('sofa.3', 28.2, 8.4, { rot: 180 }), f('table.coffee', 28.6, 6.4), f('table.round', 20.0, 1.4), f('table.round', 23.6, 1.4), against(rect(18, 0, 15.6, 14.4), 'S', 'bookshelf', 6.4, { w: 6.0 }), f('plant', 33.0, 0.3), f('table.dining8', 19.6, 6.0), f('table.dining6', 20.0, 9.8), f('armchair', 31.6, 10.6, { rot: 200 }), f('armchair', 30.2, 11.6, { rot: 160 }),
    ]),
  ],
  notes: [note('Robots wash up behind the pass', [50.2, 3.0])],
});

// ---- level 2: the Works
const works = commonsFloor({
  id: 'works', name: 'The Works', levels: 2, acoustic: FLOAT,
  description: 'The house’s workshops and its gym, for all 120. North: wood and metal. East: clay, print and dye, and a sewing room. South: the gym. West: the garage, where bikes and robots are rebuilt, and the drawing office. Heavier than anything in a loft, louder than anything on a club floor, and two storeys clear of the first bedroom.',
  north: { name: 'Induction room', note: 'Learn the saw before you use the saw', fit: 'desk' },
  south: { name: 'Juice and towels', note: 'By the gym door', fit: 'tea' },
  wings: [
    shell('n', 'wood', 'makerspace', 'Wood and metal shop', { note: 'Seven benches, a saw, two lathes; dust and fume extract to the roof', host: 'Shop stewards: six residents who teach' }, fits.workshop),
    pair('e', { id: 'clay', type: 'makerspace', name: 'Clay, print and dye', o: { note: 'Six wheels, two kilns, a press', loud: 1 } }, { id: 'sewing', type: 'classroom', name: 'Sewing room', o: { note: 'Six machines, a cutting table, a wall of cloth' } }, [
      array(f('wheel', 1.4, 1.2), { nx: 6, dx: 2.4 }), f('kiln', 0.4, 12.6), f('kiln', 1.6, 12.6), array(f('workbench', 2.0, 5.0, { w: 3.6, d: 1.2 }), { nx: 3, dx: 5.0 }), f('printer', 6.0, 9.6), f('printer', 9.0, 9.6), against(rect(0, 0, 18, 14.4), 'S', 'shelves', 4.0, { w: 6.0 }), f('sink.utility', 17.3, 1.0, { rot: 90 }), f('sink.utility', 17.3, 2.0, { rot: 90 }),
      array(f('sewing', 19.4, 1.0), { nx: 3, ny: 2, dx: 2.6, dy: 2.8 }), f('table.shared', 20.0, 8.2, { w: 5.4 }), f('loom', 29.6, 1.0), against(rect(18, 0, 15.6, 14.4), 'E', 'shelves', 6.0, { w: 6.0 }), against(rect(18, 0, 15.6, 14.4), 'S', 'costume.rail', 8.0), against(rect(18, 0, 15.6, 14.4), 'S', 'costume.rail', 10.4),
    ]),
    shell('s', 'gym', 'gym', 'The gym', { note: 'Racks, rowers, bikes, a stretch floor in the sun', host: 'Open all hours' }, [
      array(f('gym.rack', 1.0, 0.8), { nx: 5, dx: 2.6 }), array(f('gym.bench', 1.6, 4.4), { nx: 5, dx: 2.6 }), array(f('weights', 14.6, 0.8), { nx: 2, dx: 2.4 }), array(f('treadmill', 20.4, 0.6), { nx: 5, dx: 1.4 }), array(f('gym.rower', 28.4, 0.6), { nx: 4, dx: 1.2 }), array(f('gym.bike', 20.6, 4.6), { nx: 6, dx: 1.3 }),
      array(f('mat', 1.6, 8.6), { nx: 7, dx: 1.4 }), against(WHOLE, 'S', 'mirrorwall', 1.0, { w: 9.0 }), f('lockers', 24.0, 13.9, { rot: 180, w: 6.0 }), f('bench', 25.0, 12.0), f('bench', 28.0, 12.0), f('plant', 33.0, 13.6),
    ]),
    pair('w', { id: 'garage', type: 'makerspace', name: 'The garage', o: { note: 'Bikes, boards and robots on the bench', host: 'The robot club' } }, { id: 'drawing', type: 'cowork', name: 'Drawing office', o: { note: 'Plotter, big tables, somewhere to plan what you will build' } }, [
      array(f('workbench', 1.2, 0.2, { w: 3.0 }), { nx: 4, dx: 4.0 }), array(f('bike', 2.0, 5.0), { nx: 3, dx: 2.0 }), f('bike.cargo', 9.0, 4.8), f('robot', 12.4, 5.4), f('robot', 14.0, 6.2), f('robot.dock', 0.2, 9.0, { rot: 270 }), f('robot.dock', 0.2, 10.2, { rot: 270 }), against(rect(0, 0, 18, 14.4), 'S', 'toolwall', 1.0, { w: 6.0 }), f('lathe', 8.0, 9.4), f('tablesaw', 11.6, 9.0),
      array(f('drawingtable', 19.4, 1.0), { nx: 3, dx: 2.6 }), f('table.shared', 20.0, 5.6, { w: 6.0 }), f('printer', 29.6, 1.0), against(rect(18, 0, 15.6, 14.4), 'E', 'bookshelf', 6.0, { w: 6.0 }), against(rect(18, 0, 15.6, 14.4), 'S', 'shelves', 7.0, { w: 6.0 }), f('sofa.2', 28.0, 9.6),
    ]),
  ],
});

// ---- level 3: the quiet floor (library, guests, study) and the buffer under the first homes
const guestRoom = (id, x, y, o = {}) => [
  space(id, 'guestsuite', rect(x, y, 7.2, 6), { name: 'Guest room', label: o.label ?? false, note: o.note, occupancy: 2 }),
  y === 0 ? [f('bed.double', x + 4.6, 0.3), f('bedside', x + 4.1, 0.3), f('wardrobe', x + 0.2, 5.3, { w: 1.8, rot: 180 }), f('desk', x + 2.2, 0.1, { w: 1.4 }), f('shower.level', x + 0.15, 0.15), f('wc', x + 0.15, 1.8, { rot: 270 }), f('basin', x + 0.15, 2.8, { rot: 270 })]
    : [f('bed.double', x + 4.6, y + 3.7, { rot: 180 }), f('bedside', x + 4.1, y + 5.3, { rot: 180 }), f('wardrobe', x + 0.2, y + 0.1, { w: 1.8 }), f('desk', x + 2.2, y + 4.65, { w: 1.4, rot: 180 }), f('shower.level', x + 0.15, y + 4.65), f('wc', x + 0.15, y + 3.6, { rot: 270 }), f('basin', x + 0.15, y + 2.7, { rot: 270 })],
];
const quiet = commonsFloor({
  id: 'quiet', name: 'The quiet floor', levels: 3, height: 4.2, acoustic: FLOAT,
  description: 'A library across the north wing, seven guest rooms and a guests’ sitting room in the east, a winter reading room and study desks in the south, a clinic and a silent room in the west. Nothing here makes a noise, which is why it lies under the first homes.',
  north: { name: 'Librarian’s corner', note: 'Returns, requests, a kettle', fit: 'desk' },
  south: { name: 'Phone booths', note: 'For the call you do not want to take at home', fit: 'sofa' },
  wings: [
    shell('n', 'library', 'library', 'Library', { note: '20,000 books, 40 seats, north light', host: 'Three residents keep it' }, [
      array(f('bookshelf', 1.0, 0.8, { w: 5.4, d: 0.5 }), { nx: 1, ny: 6, dy: 2.2 }), array(f('bookshelf', 26.6, 0.8, { w: 6.0, d: 0.5 }), { nx: 1, ny: 6, dy: 2.2 }), array(f('table.long', 9.6, 1.2), { nx: 2, ny: 2, dx: 7.0, dy: 4.0 }),
      f('sofa.3', 8.4, 10.6), f('armchair', 11.6, 10.6, { rot: 200 }), f('table.coffee', 9.0, 12.2), array(f('desk', 22.4, 9.4, { rot: 180 }), { nx: 1 }), f('plant', 33.0, 0.3), f('plant', 0.3, 13.6),
    ]),
    wf('e', [
      space('gcorr', 'corridor', [rect(4.8, 6, 28.8, 2.4), rect(19.2, 8.4, 2.4, 6)], { name: 'Guest corridor', note: 'A window at each end' }),
      space('glounge', 'lounge', rect(0, 0, 4.8, 14.4), { name: 'Guests’ sitting room', note: 'Breakfast things, a view north', occupancy: 14 }),
      guestRoom('g1', 4.8, 0, { label: true, note: 'For a week of parents' }), guestRoom('g2', 12, 0), guestRoom('g3', 19.2, 0), guestRoom('g4', 26.4, 0), guestRoom('g5', 4.8, 8.4), guestRoom('g6', 12, 8.4), guestRoom('g7', 26.4, 8.4),
      space('glinen', 'store', rect(21.6, 8.4, 4.8, 6), { name: 'Linen', note: 'Robots turn the rooms round' }),
      door('landing', 'gcorr', { kind: 'double', w: 1.4, at: [20.4, 14.4], into: 'gcorr' }), door('gcorr', 'glounge', { kind: 'double', w: 1.4, at: [4.8, 7.2], into: 'glounge' }), door('gcorr', 'glinen', { kind: 'sliding', w: 1.0, at: [24, 8.4] }),
      ...[['g1', 8.4, 6], ['g2', 15.6, 6], ['g3', 22.8, 6], ['g4', 30, 6], ['g5', 8.4, 8.4], ['g6', 15.6, 8.4], ['g7', 30, 8.4]].map(([id, x, y]) => door('gcorr', id, { w: 0.95, at: [x, y], into: id })),
      win('gcorr', 'E', { w: 1.8, at: [33.6, 7.2] }), win('glounge', 'W', { w: 8.4 }), win('glounge', 'N', { w: 3.0 }), win('glounge', 'S', { w: 3.0 }),
      win('g1', 'N', { w: 3.0 }), win('g2', 'N', { w: 3.0 }), win('g3', 'N', { w: 3.0 }), win('g4', 'N', { w: 3.0 }), win('g5', 'S', { w: 3.0 }), win('g6', 'S', { w: 1.8, at: [13.2, 14.4] }), win('g7', 'E', { w: 2.4 }),
      f('sofa.3', 0.3, 2.0, { rot: 270 }), f('table.round', 1.6, 6.0), f('counter', 0.4, 13.7, { rot: 180, w: 3.0 }), f('plant', 4.0, 0.3), against(rect(21.6, 8.4, 4.8, 6), 'W', 'shelves', 1.0, { w: 4.0, noAccess: true }), f('robot', 24.6, 12.6), f('bench', 11.0, 6.05),
    ]),
    pair('s', { id: 'reading', type: 'library', name: 'Winter reading room', o: { note: 'Armchairs in the south sun, a stove' } }, { id: 'study', type: 'cowork', name: 'Study desks', o: { note: 'Sixteen desks, a rule of silence' } }, [
      array([f('armchair', 1.4, 1.4, { rot: 135 }), f('table.side', 2.6, 1.6), f('armchair', 3.4, 1.4, { rot: 225 })], { nx: 4, dx: 4.0 }), f('stove', 0.15, 7.0, { rot: 270 }), f('sofa.corner', 2.0, 6.4), f('rug', 2.0, 6.0, { w: 5.0, d: 3.4 }), against(rect(0, 0, 18, 14.4), 'S', 'bookshelf', 1.0, { w: 9.0 }), f('table.long', 9.6, 6.6),
      array(f('desk', 19.2, 0.2), { nx: 6, dx: 2.3 }), array(f('desk', 19.2, 4.4), { nx: 6, dx: 2.3 }), array(f('desk', 23.0, 8.6), { nx: 4, dx: 2.3 }), against(rect(18, 0, 15.6, 14.4), 'S', 'bookshelf', 7.0, { w: 6.0 }),
    ]),
    pair('w', { id: 'clinic', type: 'clinic', name: 'Clinic and physio', o: { note: 'A nurse robot, a human doctor on Thursdays, two treatment couches' } }, { id: 'silent', type: 'lounge', name: 'The silent room', o: { note: 'Mats, cushions, no phones; for prayer, meditation or nothing' } }, [
      f('reception', 12.6, 10.6, { w: 3.0 }), array(f('armchair', 10.0, 12.6, { rot: 180 }), { nx: 3, dx: 1.2 }), f('couch.treatment', 2.0, 1.6), f('couch.treatment', 6.6, 1.6), f('couch.exam', 11.4, 1.4), f('desk', 14.6, 1.0), against(rect(0, 0, 18, 14.4), 'S', 'cupboard', 1.0, { w: 3.6 }), f('basin', 0.1, 6.0, { rot: 270 }), array(f('mat', 2.0, 8.0), { nx: 3, dx: 1.6 }),
      array(f('mat', 20.4, 2.0), { nx: 6, ny: 2, dx: 1.8, dy: 3.4 }), array(f('beanbag', 20.4, 9.6), { nx: 4, dx: 2.4 }), f('plant', 33.0, 0.3), f('plant', 33.0, 13.6), f('tree.small', 30.6, 10.6),
    ]),
  ],
});

// ================================================================ FIVE CLUB FLOORS
// Each neighbourhood of 24 has a club floor in the middle of its seven storeys. Rule: two wings are its own and are re-fitted
// every year by vote; one wing is open to the whole tower; one is a supper kitchen and a table for 24.
// A wing is a serviced shell: 14.4 x 33.6 m clear of columns, floor boxes on a 2.4 m grid, a wet and extract spine at the hub end,
// demountable partitions that robots strip and rebuild in the first week of January. `states` shows the same shells a year on.
const supperWing = (k, name, note, host) => pair(k, { id: 'tablefor24', type: 'dininghall', name: 'Table for 24', occ: 30, o: { occupancy: 30, note: '24 places at one table: the whole neighbourhood', host } }, { id: 'supperk', type: 'sharedkitchen', name, o: { note } }, [fits.hall24, fits.kitchen]);
const clubHub = (north, south, store) => ({ north, south, bikes: { type: 'toollibrary', name: store.name, note: store.note, furniture: [against(H(5.4, 3.0, 7.2, 6.6), 'N', 'shelves', 0.4, { w: 6.0 }), against(H(5.4, 3.0, 7.2, 6.6), 'S', 'lockers', 1.4, { w: 4.8 }), f('table.side', G + 8.6, G + 5.8)] } });
const clubText = (who, what) => `The club floor of the ${who}: 24 people who chose to live on the six floors round it. ${what} Two wings are theirs and are voted on again each New Year; robots clear and re-fit them in a week (choose "after the re-fit" to see next year’s plan in the same shells). One wing is open to the whole tower and one is the neighbourhood’s kitchen and table.`;

const makers = commonsFloor({
  id: 'club-makers', name: 'Makers’ club', levels: 7, acoustic: FLOAT,
  description: clubText('Makers', 'This year: an assembly hall of project bays and an electronics and robot lab.'),
  ...clubHub({ name: 'Crit room', note: 'Pin it up, talk it through', fit: 'desk' }, { name: 'Finishing room', note: 'Oil, wax and a long drying rack in the sun', fit: 'desk' }, { name: 'Tool crib', note: 'Sign out a router' }),
  wings: [
    shell('n', 'own1', 'makerspace', 'Assembly hall', { note: 'Project bays along the south wall; a canoe, two chairs, a synthesiser', host: 'Bay holders, drawn by lot' }, fits.workshop),
    shell('e', 'own2', 'makerspace', 'Electronics and robot lab', { note: 'Benches, scopes, a test track for small robots', host: 'The Thursday solder club', loud: 1 }, fits.lab),
    pair('s', { id: 'matlib', type: 'toollibrary', name: 'Materials library', o: { note: 'Offcuts, samples, a wall of timber; open to the whole tower' } }, { id: 'window', type: 'lounge', name: 'Shop window', o: { note: 'Finished work on show; a sofa to look at it from' } }, [
      array(f('shelves', 1.4, 1.2, { w: 6.0 }), { nx: 2, ny: 4, dx: 7.6, dy: 2.6 }), f('table.shared', 3.0, 11.4, { w: 6.0 }), f('reception', 14.0, 11.6, { w: 2.4 }),
      array(f('set.table', 20.0, 1.6), { nx: 4, dx: 3.2 }), array(f('set.table', 20.0, 5.6), { nx: 2, dx: 3.2 }), f('sofa.3', 28.0, 6.0), f('sofa.2', 28.4, 9.4, { rot: 180 }), f('table.coffee', 28.6, 7.6), f('plant', 33.0, 0.3),
    ]),
    supperWing('w', 'Soup kitchen', 'Something hot at one o’clock for whoever is at a bench', 'This month: Ines and the bread people'),
  ],
  states: [{
    id: 'refit', name: 'After the re-fit (next year’s vote)',
    spaces: { own1: { name: 'Boat shed', note: 'One eight-metre hull, built by all 24, launched in September', host: 'Everyone' }, own2: { name: 'Print shop and bindery', note: 'Two presses, type cases, a guillotine', host: 'The zine people' } },
    furniture: [
      wf('n', [f('table.refectory', 8.0, 4.0, { w: 9.0, d: 2.6 }), benches(1.2, 2, 0.2), against(WHOLE, 'E', 'toolwall', 2.0, { w: 6.0 }), f('tablesaw', 26.0, 3.0), array(f('shelves', 22.8, 13.9, { rot: 180, w: 4.8 }), { nx: 2, dx: 5.2 }), against(WHOLE, 'S', 'shelves', 1.0, { w: 6.0 }), f('lathe', 22.0, 0.2)]),
      wf('e', [array(f('printer', 2.0, 1.2), { nx: 4, dx: 3.0 }), array(f('workbench', 2.0, 5.2, { w: 3.6, d: 1.2 }), { nx: 4, dx: 5.0 }), against(WHOLE, 'E', 'shelves', 1.0, { w: 6.0 }), against(WHOLE, 'E', 'shelves', 8.0, { w: 5.0 }), f('table.shared', 4.0, 9.6, { w: 6.0 }), array(f('drawingtable', 22.0, 9.4), { nx: 3, dx: 2.6 }), against(WHOLE, 'S', 'shelves', 2.0, { w: 6.0 })]),
    ],
  }],
});

const cooks = commonsFloor({
  id: 'club-cooks', name: 'Cooks’ and hosts’ club', levels: 14, acoustic: FLOAT,
  description: clubText('Cooks and hosts', 'This year: a test kitchen with eight stations, and a ferment, cellar and bake room with two dining rooms for twelve.'),
  ...clubHub({ name: 'Cookbook room', note: 'Nine hundred cookbooks and a sofa', fit: 'sofa' }, { name: 'Tasting table', note: 'Eight chairs in the south window', fit: 'table' }, { name: 'Pan store', note: 'Borrow the paella pan' }),
  wings: [
    shell('n', 'own1', 'sharedkitchen', 'Test kitchen', { note: 'Stations to learn at; this term, knife skills and noodles', host: 'Whoever is teaching' }, [
      array([f('island', 2.0, 1.4, { w: 2.6, d: 1.2 }), f('range', 4.7, 1.5), f('sink', 2.1, 1.5), f('hood', 4.75, 1.6)], { nx: 5, dx: 6.0 }), array([f('island', 2.0, 6.0, { w: 2.6, d: 1.2 }), f('range', 4.7, 6.1), f('sink', 2.1, 6.1), f('hood', 4.75, 6.2)], { nx: 3, dx: 6.0 }),
      f('table.shared', 3.0, 10.6, { w: 7.2 }), array(f('fridge', 22.4, 13.65, { rot: 180 }), { nx: 4, dx: 0.8 }), against(WHOLE, 'E', 'shelves', 7.0, { w: 6.0 }), f('blackboard', 26.0, 13.9, { rot: 180, w: 4.0 }), f('parcel.hatch', 31.6, 13.85, { rot: 180 }),
    ]),
    pair('e', { id: 'own2', type: 'sharedkitchen', name: 'Ferment, cellar and bake room', o: { note: 'Crocks, a cheese cave, a deck oven', host: 'The sourdough keepers' } }, { id: 'dining12', type: 'restaurant', name: 'Two tables for twelve', occ: 30, o: { occupancy: 30, note: 'Book one for a birthday; 12 places each' } }, [
      array(f('oven.deck', 1.0, 0.3), { nx: 2, dx: 2.2 }), f('hood', 1.2, 0.2, { w: 4.0 }), array(f('shelves', 8.0, 1.0, { w: 6.0 }), { ny: 3, dy: 2.4 }), array(f('island', 2.0, 5.0, { w: 3.6, d: 1.2 }), { nx: 1, ny: 2, dy: 3.4 }), array(f('fridge', 0.1, 10.0, { rot: 270 }), { ny: 4, dy: 0.8 }), against(rect(0, 0, 18, 14.4), 'S', 'shelves', 4.0, { w: 6.0 }),
      f('table.long', 20.0, 2.0, { w: 3.8, d: 2.0 }), f('table.long', 27.0, 2.0, { w: 3.8, d: 2.0 }), against(rect(18, 0, 15.6, 14.4), 'S', 'cupboard', 7.0, { w: 3.6 }), f('sofa.3', 26.0, 8.6), f('table.coffee', 26.4, 10.2), f('plant', 33.0, 0.3),
    ]),
    shell('s', 'supperclub', 'restaurant', 'The supper club', { note: 'Open to the whole tower: 48 seats, a different host each week', host: 'A resident and five friends' }, [
      gridFill(rect(1.0, 1.0, 20.0, 7.0), 'table.dining4', { dx: 3.0, dy: 3.4, margin: 0.4, max: 7 }), array(f('table.rest2', 2.0, 9.6), { nx: 4, dx: 2.6 }), f('table.round', 23.4, 1.6), f('table.round', 27.0, 1.6), f('kitchen.pass', 24.0, 13.5, { rot: 180, w: 4.0 }), f('bar.counter', 27.6, 7.0, { w: 4.4 }), f('piano.upright', 31.9, 2.4, { rot: 90 }), f('plant', 0.3, 0.3),
    ]),
    supperWing('w', 'Pantry kitchen', 'The neighbourhood cooks for itself four nights a week', 'Tonight: Kofi, lamb for twenty-four'),
  ],
  states: [{
    id: 'refit', name: 'After the re-fit (next year’s vote)',
    spaces: { own1: { name: 'Chocolate and sugar room', note: 'Cool, dry, marble tops', host: 'Three converts' }, own2: { name: 'Smokehouse and grill', note: 'Charcoal, with its own extract to the roof', host: 'The fire people' } },
    furniture: [
      wf('n', [array(f('island', 2.0, 1.6, { w: 3.6, d: 1.4 }), { nx: 4, dx: 6.0 }), array(f('island', 2.0, 6.0, { w: 3.6, d: 1.4 }), { nx: 2, dx: 6.0 }), array(f('fridge', 22.4, 13.65, { rot: 180 }), { nx: 4, dx: 0.8 }), f('table.shared', 3.0, 10.6, { w: 7.2 }), against(WHOLE, 'E', 'shelves', 7.0, { w: 6.0 })]),
      wf('e', [array(f('oven.deck', 1.0, 0.3), { nx: 4, dx: 2.2 }), f('hood', 1.2, 0.2, { w: 8.4 }), array(f('island', 2.0, 5.0, { w: 3.6, d: 1.2 }), { nx: 3, dx: 5.0 }), f('table.shared', 3.0, 10.4, { w: 7.2 }), against(rect(0, 0, 18, 14.4), 'S', 'fridge', 11.0), against(rect(0, 0, 18, 14.4), 'S', 'fridge', 11.8)]),
    ],
  }],
});

const players = commonsFloor({
  id: 'club-players', name: 'Players’ and night owls’ club', levels: 21, acoustic: FLOAT + '; the band rooms and studio are rooms within rooms',
  description: clubText('Players and night owls', 'This year: a game and code den that never closes, and band rooms with a recording studio.'),
  ...clubHub({ name: 'Instrument bank', note: 'Borrow a bass for a month', fit: 'desk' }, { name: 'Morning-after room', note: 'Sun, sofas, strong tea', fit: 'sofa' }, { name: 'Cable store', note: 'Leads, stands, spare everything' }),
  wings: [
    shell('n', 'own1', 'lounge', 'Game and code den', { note: 'Twelve desks, a wall of screens, beanbags; lights low', host: 'The league table decides' }, [
      array(f('desk', 1.0, 0.2, { w: 2.0 }), { nx: 6, dx: 2.6 }), array(f('desk', 1.0, 4.4, { w: 2.0 }), { nx: 6, dx: 2.6 }), against(WHOLE, 'E', 'screen', 3.0, { w: 8.0 }), f('sofa.corner', 27.0, 4.0, { rot: 90 }), array(f('beanbag', 24.6, 3.4), { ny: 4, dy: 1.6 }), f('pingpong', 3.0, 9.6, { rot: 90 }), f('pooltable', 9.0, 9.6, { rot: 90 }), against(WHOLE, 'S', 'shelves', 23.0, { w: 6.0 }), f('table.round', 18.0, 1.6),
    ]),
    pair('e', { id: 'own2', type: 'music', name: 'Band rooms', o: { note: 'Three boxes, each a room within a room; book by the hour', host: 'The rota on the door', buffer: 'box-in-box rooms on a floating slab' } }, { id: 'studio', type: 'music', name: 'Recording studio', o: { note: 'Live room and control room', buffer: 'box-in-box rooms on a floating slab' } }, [
      array([f('drums', 1.6, 1.4), f('piano.digital', 4.0, 0.3)], { nx: 3, dx: 6.0 }), array(f('set.flat', 5.8, 0.2, { rot: 90, w: 6.4 }), { nx: 2, dx: 6.0 }), array(f('set.flat', 0.3, 6.6, { w: 3.4 }), { nx: 3, dx: 6.0 }), f('sofa.3', 2.0, 9.0), f('table.coffee', 2.6, 10.6), against(rect(0, 0, 18, 14.4), 'S', 'shelves', 6.0, { w: 6.0 }),
      f('piano.grand', 20.6, 1.6), f('drums', 26.0, 1.4), f('set.flat', 21.0, 6.6, { w: 10.0 }), f('desk', 22.0, 7.4, { w: 4.0 }), f('sofa.2', 28.0, 9.8), f('screen', 21.0, 13.9, { rot: 180, w: 4.0 }),
    ]),
    pair('s', { id: 'blackbox', type: 'cinema', name: 'Black box', occ: 49, o: { note: '48 seats on a rake: films, gigs, a play; open to the whole tower', host: 'Whoever booked it' } }, { id: 'latebar', type: 'bar', name: 'Late bar', o: { note: 'Opens when the Bar downstairs shuts', host: 'Night owls, in turn' } }, [
      f('stage', 1.0, 3.0, { w: 4.8, d: 8.4 }), f('seats.bank', 7.6, 4.0, { rot: 270, w: 6.2, d: 5.4 }), f('screen', 0.2, 3.2, { rot: 270, w: 8.0 }), f('piano.upright', 1.2, 12.0),
      f('bar.counter', 19.0, 1.0, { w: 5.0 }), array(f('stool', 19.4, 2.6), { nx: 5, dx: 0.9 }), array(f('table.cafe', 26.0, 1.4), { nx: 3, dx: 2.4 }), f('sofa.corner', 28.6, 7.0, { rot: 90 }), f('table.coffee', 27.0, 8.6), f('pooltable', 22.0, 7.4, { rot: 90 }),
    ]),
    supperWing('w', 'Late kitchen', 'Open until four; noodles at midnight', 'Whoever is still up'),
  ],
  states: [{
    id: 'refit', name: 'After the re-fit (next year’s vote)',
    spaces: { own1: { name: 'Film studio', note: 'A cyclorama, lights on a grid, an edit bench', host: 'The short-film crew' }, own2: { name: 'Dance floor', note: 'The band boxes come out; a sprung floor and a sound system go in', host: 'Friday committee' } },
    furniture: [
      wf('n', [f('stage', 1.0, 1.0, { w: 10.0, d: 8.0 }), f('set.flat', 1.0, 0.4, { w: 10.0 }), array(f('desk', 16.0, 0.2, { w: 2.4 }), { nx: 4, dx: 3.0 }), f('sofa.corner', 27.0, 4.0, { rot: 90 }), against(WHOLE, 'S', 'costume.rail', 2.0), against(WHOLE, 'S', 'costume.rail', 4.4), against(WHOLE, 'S', 'shelves', 23.0, { w: 6.0 })]),
      wf('e', [f('stage', 1.0, 4.0, { w: 3.6, d: 6.0 }), against(rect(0, 0, 18, 14.4), 'N', 'mirrorwall', 6.0, { w: 10.0 }), f('bar.counter', 12.0, 11.6, { w: 4.0 }), array(f('bench', 6.0, 13.8, { rot: 180 }), { nx: 3, dx: 2.0 })]),
    ],
  }],
});

const movers = commonsFloor({
  id: 'club-movers', name: 'Movers’ club', levels: 28, acoustic: FLOAT + '; the pool tank is a separate structural box with its own drainage tray',
  description: clubText('Movers', 'This year: a 20 m pool, and a bouldering room with a strength gym. The warm baths and sauna in the south wing are the tower’s bath house, open to everyone.'),
  ...clubHub({ name: 'Physio room', note: 'Tape, ice, advice', furniture: frame({ at: hp(19.2, 0) }, [against(RM, 'W', 'couch.treatment', 1.6, { rot: 0 }), f('couch.treatment', 4.0, 1.6), against(RM, 'E', 'cupboard', 5.6, { w: 2.4 }), f('desk', 0.4, 5.6, { rot: 270 })]) }, { name: 'Towel room', note: 'Warm towels, a bench in the sun', fit: 'sofa' }, { name: 'Kit lockers', note: 'A locker each' }),
  wings: [
    pair('n', { id: 'own1', type: 'climbing', name: 'Bouldering room', o: { note: '4.2 m walls on three sides, reset every month', host: 'The setters' } }, { id: 'strength', type: 'gym', name: 'Strength and sprung studio', o: { note: 'Racks one end, a sprung floor and mirror the other' } }, [
      against(rect(0, 0, 18, 14.4), 'N', 'climbing.wall', 1.0, { w: 15.0 }), against(rect(0, 0, 18, 14.4), 'W', 'climbing.wall', 2.4, { w: 9.0 }), f('climbing.wall', 4.0, 6.4, { w: 8.0, d: 1.6 }), array(f('mat', 2.0, 2.0), { nx: 8, dx: 1.6 }), f('bench', 3.0, 12.6), f('bench', 6.0, 12.6), against(rect(0, 0, 18, 14.4), 'S', 'lockers', 9.0, { w: 3.6 }),
      array(f('gym.rack', 19.4, 0.8), { nx: 3, dx: 2.6 }), array(f('gym.bench', 20.0, 4.4), { nx: 3, dx: 2.6 }), against(rect(18, 0, 15.6, 14.4), 'E', 'mirrorwall', 2.0, { w: 8.0 }), f('barre', 28.4, 0.3), array(f('mat', 27.6, 4.0), { nx: 3, dx: 1.4 }), f('weights', 20.0, 8.6),
    ]),
    shell('e', 'own2', 'pool', 'The pool', { note: 'Four lanes, 20 m; steps and a hoist; daylight on three sides', host: 'Lane rota at six, free swim after' }, [
      f('pool.lap', 5.0, 2.6, { rot: 90, w: 9.2, d: 20.0 }), f('pool.steps', 25.2, 3.0, { rot: 90 }), f('hoist.pool', 12.0, 12.0), array(f('lounger', 27.6, 2.0), { nx: 3, dx: 1.6 }), array(f('lounger', 27.6, 6.0), { nx: 3, dx: 1.6 }), f('bench', 1.0, 6.4, { rot: 270 }), f('shower.level', 0.3, 0.3), f('shower.level', 1.7, 0.3), f('plant', 33.0, 0.3), f('lockers', 26.0, 13.9, { rot: 180, w: 6.0 }),
    ]),
    pair('s', { id: 'baths', type: 'spa', name: 'Warm baths and sauna', o: { note: 'Open to the whole tower: two tubs, a plunge, a 12-seat sauna, the south sun', host: 'Open six to midnight' } }, { id: 'changing', type: 'changing', name: 'Changing', o: { note: 'Lockers, level showers, one accessible room with its own WC' } }, [
      f('hottub', 2.0, 2.0, { w: 3.0, d: 3.0 }), f('hottub', 6.6, 2.0, { w: 3.0, d: 3.0 }), f('plunge', 11.4, 2.4), f('sauna.tier', 10.8, 8.4, { w: 3.8, d: 2.0 }), f('sauna.tier', 10.8, 12.4, { w: 3.8, d: 2.0, rot: 180 }), f('sauna.stove', 9.9, 11.0), array(f('lounger', 1.6, 8.0), { nx: 5, dx: 1.6 }), f('shower.level', 0.3, 12.8), f('shower.level', 1.7, 12.8), f('tree.small', 15.0, 7.0),
      array(f('lockers', 19.0, 0.6, { w: 4.8 }), { ny: 3, dy: 2.4 }), array(f('bench.changing', 25.2, 1.2), { ny: 3, dy: 2.4 }), array(f('shower.level', 28.6, 0.3), { nx: 3, dx: 1.5 }), f('wc.accessible', 31.3, 8.0, { rot: 90 }), f('shower.level', 30.0, 10.8), f('grab.rail', 31.0, 10.7), f('bench', 26.0, 9.6), f('wc.cubicle', 31.9, 4.6, { rot: 90 }), f('wc.cubicle', 31.9, 5.6, { rot: 90 }),
    ]),
    supperWing('w', 'Fuel kitchen', 'Big pots, early suppers, a blender that never stops', 'Race-week rota'),
  ],
  states: [{
    id: 'refit', name: 'After the re-fit (next year’s vote)',
    spaces: { own1: { name: 'Dojo', note: 'The walls come down; tatami for forty mats', host: 'Judo and aikido on alternate nights' }, own2: { name: 'The pool', note: 'The tank is the one thing that stays; this year a movable floor makes one end a teaching pool', host: 'Lane rota at six, free swim after' } },
    furniture: [
      wf('n', [array(f('mat', 2.0, 1.6), { nx: 9, ny: 4, dx: 1.5, dy: 2.2 }), against(rect(0, 0, 18, 14.4), 'S', 'lockers', 9.0, { w: 3.6 }), f('bench', 3.0, 12.6), f('bench', 6.0, 12.6)]),
      wf('e', [f('pool.lap', 5.0, 2.6, { rot: 90, w: 9.2, d: 20.0 }), f('pool.steps', 25.2, 3.0, { rot: 90 }), f('pool.ramp', 5.2, 9.4, { rot: 90, w: 1.6, d: 6.0 }), f('hoist.pool', 12.0, 12.0), array(f('lounger', 27.6, 2.0), { nx: 3, dx: 1.6 }), f('lockers', 26.0, 13.9, { rot: 180, w: 6.0 }), f('shower.level', 0.3, 0.3), f('shower.level', 1.7, 0.3)]),
    ],
  }],
});

const growers = commonsFloor({
  id: 'club-growers', name: 'Growers’ club and the quiet floor', levels: 35, acoustic: FLOAT,
  description: clubText('Growers', 'This year: a glasshouse across the south wing, and a potting shed with a still room beside it. The tea house in the east wing is open to the whole tower.'),
  ...clubHub({ name: 'Seed library', note: 'Take a packet, bring one back', fit: 'desk' }, { name: 'Propagation bench', note: 'Heat mats in the south window', fit: 'desk' }, { name: 'Tool shed', note: 'Forks, secateurs, twine' }),
  wings: [
    shell('s', 'own1', 'growing', 'Glasshouse', { note: 'Tomatoes in March, citrus all year; glazed on three sides, vents in the roof of the wing below the next floor', host: 'Twelve growers, beds drawn by lot' }, [
      array(f('growbed.standing', 1.6, 1.2), { nx: 9, ny: 2, dx: 2.4, dy: 3.6 }), array(f('growbed.seated', 1.6, 8.6), { nx: 4, dx: 3.0 }), f('tree.small', 25.0, 2.0), f('tree.small', 28.6, 2.6), f('tree.small', 26.6, 6.0), f('raintank', 31.4, 0.6), f('sink.utility', 32.9, 8.0, { rot: 90 }), f('workbench', 24.0, 13.6, { rot: 180, w: 3.0 }), f('bench.park', 28.6, 10.6), f('compost', 31.6, 12.6),
    ]),
    pair('n', { id: 'own2', type: 'makerspace', name: 'Potting shed', o: { note: 'Benches, a sink, sacks of compost; the dry-flower rack', host: 'Whoever has earth on their hands', loud: 1 } }, { id: 'still', type: 'lounge', name: 'The still room', o: { note: 'North light, armchairs, no screens and no talking' } }, [
      array(f('workbench', 1.2, 0.2, { w: 3.0 }), { nx: 4, dx: 4.0 }), f('sink.utility', 17.3, 2.0, { rot: 90 }), array(f('shelves', 2.0, 5.0, { w: 6.0 }), { nx: 2, dx: 7.6 }), f('table.shared', 3.0, 9.4, { w: 6.0 }), against(rect(0, 0, 18, 14.4), 'S', 'shelves', 1.0, { w: 6.0 }),
      array([f('armchair', 19.6, 1.4, { rot: 150 }), f('table.side', 20.8, 1.6)], { nx: 5, dx: 2.8 }), f('sofa.3', 20.0, 6.0), f('sofa.3', 20.0, 9.6, { rot: 180 }), f('rug', 19.6, 5.6, { w: 4.0, d: 5.4 }), against(rect(18, 0, 15.6, 14.4), 'E', 'bookshelf', 6.0, { w: 6.0 }), f('stove', 33.0, 4.6, { rot: 90 }), f('plant', 33.0, 13.6),
    ]),
    pair('e', { id: 'teahouse', type: 'cafe', name: 'Tea house', o: { note: 'Open to the whole tower: 42 seats, herbs from next door', host: 'The growers, afternoons' } }, { id: 'herbarium', type: 'library', name: 'Herbarium and garden books', o: { note: 'Pressed plants in drawers, a long table' } }, [
      f('bar.counter', 12.6, 1.0, { w: 4.4 }), gridFill(rect(0.8, 0.8, 11.0, 8.0), 'table.dining4', { dx: 2.8, dy: 3.4, margin: 0.4 }), array(f('table.cafe', 1.4, 10.8), { nx: 5, dx: 2.4 }), f('tree.small', 14.6, 9.0),
      array(f('cupboard', 19.0, 0.4, { w: 4.8 }), { nx: 2, dx: 5.6 }), f('table.long', 21.0, 4.6), against(rect(18, 0, 15.6, 14.4), 'E', 'bookshelf', 5.0, { w: 7.0 }), f('armchair', 28.0, 10.0, { rot: 200 }), f('plant', 33.0, 0.3),
    ]),
    supperWing('w', 'Harvest kitchen', 'What came out of the glasshouse this morning', 'Sunday: everyone'),
  ],
  states: [{
    id: 'refit', name: 'After the re-fit (next year’s vote)',
    spaces: { own1: { name: 'Glasshouse and fish tanks', note: 'Half the beds become aquaponics: tilapia under the lettuce', host: 'The pond committee' }, own2: { name: 'Apothecary and dye kitchen', note: 'Stills, drying racks, vats of indigo', host: 'Six herbalists' } },
    furniture: [
      wf('s', [array(f('growbed.standing', 1.6, 1.2), { nx: 5, ny: 2, dx: 2.4, dy: 3.6 }), array(f('raintank', 14.6, 1.0, { w: 2.4, d: 2.4 }), { nx: 3, ny: 2, dx: 3.2, dy: 3.6 }), array(f('growbed.seated', 1.6, 8.6), { nx: 4, dx: 3.0 }), f('tree.small', 26.6, 3.0), f('workbench', 24.0, 13.6, { rot: 180, w: 3.0 }), f('sink.utility', 32.9, 8.0, { rot: 90 })]),
      wf('n', [array(f('workbench', 1.2, 0.2, { w: 3.0 }), { nx: 4, dx: 4.0 }), array(f('island', 2.0, 5.0, { w: 3.6, d: 1.2 }), { nx: 3, dx: 5.0 }), f('sink.utility', 17.3, 2.0, { rot: 90 }), against(rect(0, 0, 18, 14.4), 'S', 'shelves', 1.0, { w: 9.0 }), array(f('airer', 3.0, 9.6), { nx: 4, dx: 2.4 })]),
    ],
  }],
});

// ================================================================ THE ROOF (level 39): open to the sky
const roofHub = towerHub({
  north: { name: 'Roof bar', note: 'Glazed to the north and the city; the only roofed room up here with a view', type: 'bar', host: 'Open when someone opens it', opts: { occupancy: 40 } },
  south: { name: 'Sauna', note: 'Twelve seats, a window south; cold tubs outside the door', type: 'sauna' },
  bikes: { type: 'sharedkitchen', name: 'Roof kitchen', note: 'Serves the sun deck through a hatch', furniture: [against(H(5.4, 3.0, 7.2, 6.6), 'N', 'counter', 0.6, { w: 4.8 }), against(H(5.4, 3.0, 7.2, 6.6), 'N', 'range', 5.6), against(H(5.4, 3.0, 7.2, 6.6), 'N', 'sink', 1.2), f('island', G + 7.2, G + 5.4, { w: 3.0, d: 1.2 }), against(H(5.4, 3.0, 7.2, 6.6), 'S', 'fridge', 4.0)] },
  extra: { furniture: [frame({ at: hp(19.2, 0) }, [f('bar.counter', 0.4, 5.6, { w: 4.0 }), array(f('table.cafe', 0.8, 0.8), { nx: 3, dx: 2.0 }), f('sofa.2', 4.6, 3.6, { rot: 90 })]), frame({ at: hp(9.6, 28.8), rot: 180 }, [against(RM, 'W', 'sauna.tier', 0.6, { w: 3.6 }), against(RM, 'E', 'sauna.tier', 0.6, { w: 3.6 }), f('sauna.stove', 2.9, 0.4), f('shower.level', 0.3, 6.0), f('shower.level', 5.1, 6.0), against(RM, 'W', 'bench', 7.6)])] },
});
const roofNames = { stackn: { name: 'Water tanks and lift gear' }, stacks: { name: 'Heat pumps and batteries', label: true }, parcels: { name: 'Roof store', note: 'Cushions, heaters, the film screen' }, dock: { name: 'Robot dock', note: 'Gardeners and window cleaners' } };
roofNames.landing = { name: 'Roof lobby', note: 'Glazed: a wind lobby between the lifts and the decks' };
for (const sp of roofHub.spaces) if (roofNames[sp.id]) Object.assign(sp, roofNames[sp.id]);
const roofWings = sortItems(
  wf('n', [
    space('night', 'roofgarden', rect(0, 0, 18, 14.4), { name: 'Night deck', note: 'Fire pit, telescopes, an outdoor screen; the dark side of the roof' }),
    space('pvn', 'pv', rect(18, 0, 15.6, 14.4), { name: 'Solar roof', planting: false }),
    door('landing', 'night', { kind: 'glazed', w: 2.4, at: [16.2, 14.4] }),
    f('firepit', 4.0, 5.4), array(f('bench.park', 2.0, 3.6), { nx: 3, dx: 2.4 }), array(f('bench.park', 2.0, 8.4, { rot: 180 }), { nx: 3, dx: 2.4 }), f('screen', 0.5, 3.0, { rot: 270, w: 6.0 }), array(f('lounger', 10.6, 1.6), { nx: 4, dx: 1.5 }), f('pergola', 10.0, 8.0, { w: 6.0, d: 4.2 }), f('table.shared', 10.4, 9.2, { w: 5.0 }),
    array(f('pv', 19.0, 1.0), { nx: 9, ny: 5, dx: 1.6, dy: 2.6 }),
  ]),
  wf('e', [
    space('morning', 'roofgarden', rect(0, 0, 18, 14.4), { name: 'Morning deck', note: 'East sun: a yoga lawn, two plunge tubs, an outdoor shower' }),
    space('pve', 'pv', rect(18, 0, 15.6, 14.4), { name: 'Solar roof', planting: false, label: false }),
    door('landing', 'morning', { kind: 'glazed', w: 2.4, at: [16.2, 14.4] }),
    f('lawn', 1.6, 1.6, { w: 8.0, d: 6.0 }), array(f('mat', 2.4, 2.4), { nx: 4, dx: 1.6 }), f('plunge', 12.0, 2.0), f('plunge', 14.4, 2.0), f('shower.level', 12.6, 5.0), array(f('lounger', 2.0, 9.6), { nx: 5, dx: 1.5 }), f('tree.small', 12.6, 9.6), f('bench.park', 12.0, 12.8, { rot: 180 }),
    array(f('pv', 19.0, 1.0), { nx: 9, ny: 5, dx: 1.6, dy: 2.6 }),
  ]),
  wf('s', [
    space('sundeck', 'roofgarden', WHOLE, { name: 'Sun deck', note: 'South-facing, open to the sky; long tables, an outdoor kitchen, vines on the pergolas', sunny: true }),
    door('landing', 'sundeck', { kind: 'glazed', w: 2.4, at: [16.2, 14.4] }), door('landing', 'sundeck', { kind: 'glazed', w: 2.4, at: [20.2, 14.4] }),
    f('pergola', 2.0, 2.0, { w: 8.4, d: 4.8 }), f('table.refectory', 2.4, 3.4, { w: 7.4 }), f('pergola', 12.6, 2.0, { w: 8.4, d: 4.8 }), f('table.refectory', 13.0, 3.4, { w: 7.4 }), f('counter', 24.0, 1.0, { w: 4.8 }), f('range', 29.0, 1.0), f('oven.deck', 30.4, 1.0),
    array(f('lounger', 2.0, 9.6), { nx: 6, dx: 1.5 }), array(f('planter', 12.4, 13.6, { rot: 180, w: 3.0 }), { nx: 1 }), f('tree.small', 24.0, 6.6), f('tree.small', 28.0, 7.6), f('hottub', 30.4, 9.6), array(f('table.cafe', 23.0, 10.6), { nx: 3, dx: 2.2 }),
  ]),
  wf('w', [
    space('farm', 'roofgarden', WHOLE, { name: 'Roof farm', note: 'Beds, bees, an orchard in tubs; the Growers keep it, anyone may pick' }),
    door('landing', 'farm', { kind: 'glazed', w: 2.4, at: [16.2, 14.4] }), door('landing', 'farm', { kind: 'glazed', w: 2.4, at: [20.2, 14.4] }),
    array(f('growbed.standing', 1.6, 1.4), { nx: 8, ny: 2, dx: 2.0, dy: 3.4 }), array(f('herbbed', 1.6, 8.4), { nx: 6, dx: 2.0 }), array(f('tree.small', 19.0, 1.4), { nx: 5, ny: 2, dx: 2.8, dy: 3.6 }), f('greenhouse', 23.0, 9.4, { rot: 90 }), f('compost', 30.0, 10.0), f('compost', 31.2, 10.0), array(f('beehive', 32.6, 1.0), { ny: 3, dy: 1.0 }), f('raintank', 28.0, 11.6), f('bench.park', 15.0, 12.6, { rot: 180 }),
  ]),
);
const roof = floor({
  id: 'roof', name: 'The roof', levels: 39, height: 3.0, roof: true,
  description: 'Open to the sky, all of it: nothing stands over these decks. Four wings, four characters: a sun deck to the south, a farm to the west, a morning deck to the east and a night deck to the north, with solar panels on the outer half of the north and east wings. Only the hub is roofed: a glazed lobby where the lifts and stairs arrive, a bar, a sauna, a kitchen and the toilets. At 151 m the wind decides the design: a 2.4 m glass screen stands on every outer edge, the pergolas are louvred, and the trees are in tubs bolted to the slab.',
  spaces: [...roofHub.spaces, ...roofWings.spaces], doors: [...roofHub.doors, ...roofWings.doors], windows: roofHub.windows, furniture: [...roofHub.furniture, ...roofWings.furniture],
  notes: [note('2.4 m glass wind screens on every outer edge', [28.8, 56.6]), note('Lifts and both stairs come up to the roof', hp(14.4, 21.4))],
});

// ================================================================ THE BUILDING
const WEST_TO_LIFT = [[18.6, 32.4], [27.6, 32.4]];
const EAST_TO_LIFT = [[39, 25.2], [30, 25.2]];
const LIFT = [28.8, 28.8];
export default building({
  id: 'single', name: 'The Pinwheel', phase: 'Young',
  tagline: 'A tower for 120 young people living alone, in five neighbourhoods of 24 that each run a club floor of their own.',
  description: 'One hundred and twenty lofts of 418 m², one person each, aged about 22 to 32: room to make things, to have twenty friends round, to have someone stay for six months. Four wings stand round a hub like the sails of a pinwheel, with an open slot between each wing and the next, so every loft has daylight on three or four sides and every landing has a window. Seven storeys make a neighbourhood: six floors of homes with a club floor in the middle, fitted out for the people who chose to live round it (makers; cooks and hosts; players and night owls; movers; growers and the quiet) and re-fitted every year. Below are four shared floors (street, the Table, the Works, the quiet floor) and on top an open roof. Robots clean, carry, wash up and restock; there are no staff rooms because there is no staff. The immersive theatre of the first draft is now a separate building, the Playhouse, ninety metres east across the square.',
  household: 1, residents: 120, storeys: 40, north: 0, latitude: 40.7, minOutdoorDepth: 2.4, sprinklered: true, seats: true,
  sides: { top: 'North (street)', bottom: 'South (garden)', left: 'West', right: 'East (the square and the Playhouse)' },
  sections: [{ id: 'ns', name: 'Section north to south through the lifts', x: 28.8 }, { id: 'ew', name: 'Section west to east through the north wing', y: 7.2 }],
  plate, cores,
  grid: { x: Array.from({ length: 13 }, (_, i) => i * 4.8), y: Array.from({ length: 13 }, (_, i) => i * 4.8), column: 0.5, columns: 'walls' },
  units: { A, B, C, D, E, F },
  floors: [street, table, works, quiet, T1, T2, T3, makers, cooks, players, movers, growers, T4, T5, T6, roof],
  outdoor: [
    space('southcourt', 'court', rect(14.4, 43.2, 9.6, 14.4), { name: 'Front court', note: 'The way in' }),
    space('northcourt', 'court', rect(33.6, 0, 9.6, 14.4), { name: 'North court', note: 'Taxi pods and visitors' }),
    space('westcourt', 'court', rect(0, 14.4, 14.4, 9.6), { name: 'West court', note: 'Stair exit; bikes' }),
    space('eastcourt', 'court', rect(43.2, 33.6, 14.4, 9.6), { name: 'East court', note: 'Stair exit; café tables' }),
    space('garden', 'court', rect(0, 57.6, 57.6, 12), { name: 'South garden', note: 'Lawn, plane trees, the pantry door' }),
    space('square', 'court', rect(57.6, 0, 14.4, 57.6), { name: 'The square', note: 'The Playhouse is 90 m east' }),
  ],
  siteFurniture: [
    array(f('tree', 4.0, 59.6), { nx: 6, dx: 9.0 }), f('lawn', 26.0, 62.0, { w: 20.0, d: 6.0 }), array(f('bench.park', 8.0, 66.0, { rot: 180 }), { nx: 4, dx: 12.0 }),
    array(f('tree', 62.0, 4.0), { ny: 6, dy: 9.6 }), array(f('table.cafe', 59.0, 20.0), { nx: 2, ny: 3, dx: 2.4, dy: 2.4 }), f('fountain', 64.0, 30.0), array(f('bench.park', 59.0, 40.0), { nx: 2, dx: 4.0 }),
    f('tree.small', 17.0, 52.0), f('tree.small', 21.0, 52.0), f('bench.park', 15.0, 47.0, { rot: 90 }), f('rack.cargo', 36.0, 2.0), f('bench.park', 35.0, 10.0), array(f('bikerack', 2.0, 16.0, { w: 4.8 }), { nx: 2, dx: 5.6 }), array(f('table.cafe', 46.0, 36.0), { nx: 4, dx: 2.4 }),
    array(f('bollard', -1.6, 4.0), { ny: 4, dy: 2.0 }),
  ],
  destinations: [
    { id: 'table', name: 'The Long table', floor: 'table', space: 'longtable', max: 60 },
    { id: 'roof', name: 'The sun deck', floor: 'roof', space: 'sundeck', max: 60, require: false },
  ],
  routes: [
    route('arrival', 'Noor’s first week: finding her people', [
      stop([15.9, 42.0], 'Monday. In from the front court with two bags', { floor: 'street', time: 'Mon 10:00' }),
      stop([36.6, 19.6], 'The host’s desk: keys, and the name of someone on her floor', { floor: 'street', time: 'Mon 10:05', via: [[15.9, 33.0], ...WEST_TO_LIFT, [28.8, 26.0], [35.7, 25.2], [35.7, 24.0]] }),
      stop(LIFT, 'Lift to level 4', { floor: 'street', time: 'Mon 10:15', via: [[35.7, 24.0], [35.7, 25.2], [28.8, 26.0]] }),
      stop([15.9, 37.2], 'Her door: loft C west, in the Makers’ neighbourhood. A robot has left her boxes in the hatch', { floor: 'home1', time: 'Mon 10:17', via: [[27.6, 32.4], [18.6, 32.4], [15.9, 33.0]] }),
      stop([20.6, 38.6], 'Tuesday. The breakfast room on her own landing; someone is already making coffee', { floor: 'home1', time: 'Tue 08:30', via: [[15.9, 33.0], [18.6, 32.6], [21.9, 32.4], [21.9, 33.6]] }),
      stop([10.0, 7.0], 'Wednesday. Three floors up by the west stair: the Makers’ assembly hall, and a bay with her name chalked on it', { floor: 'club-makers', time: 'Wed 19:00', via: [[15.9, 18.6], [15.9, 15.6], [15.6, 14.4]] }),
      stop([6.0, 49.6], 'Thursday. Soup at the table for 24: by the end of it she knows half of them', { floor: 'club-makers', time: 'Thu 13:00', via: [[15.6, 14.4], [16.5, 15.9], [18.6, 17.4], [18.6, 32.4], [15.9, 34.0], [15.9, 41.4], [14.4, 41.4]] }),
      stop([50.6, 3.6], 'Friday. Her first turn in the open kitchen of the Long table', { floor: 'table', time: 'Fri 17:00', via: [LIFT, ...EAST_TO_LIFT.slice().reverse(), [41.7, 24.0], [41.7, 15.4], [43.2, 15.4], [50.0, 12.0]] }),
      stop([41.6, 50.6], 'Sunday. The sun deck, with people whose names she knows', { floor: 'roof', time: 'Sun 15:00', via: [LIFT, [30, 25.2], [39, 25.2], [39, 41.7], [41.4, 41.7], [41.4, 43.2]] }),
    ]),
    route('friday', 'A Friday night, from the cooks’ floor to the roof', [
      stop([12.0, 4.0], 'Prep in the test kitchen with five friends', { floor: 'club-cooks', time: '17:30' }),
      stop([47.6, 52.6], 'The supper club: forty-eight covers, tonight it is theirs', { floor: 'club-cooks', time: '19:30', via: [[15.6, 12.0], [15.6, 14.4], [16.5, 15.9], [18.6, 17.4], [18.6, 32.4], [27.6, 32.4], [28.8, 26.0], [39, 25.2], [39, 41.7], [42, 41.7], [42, 43.2]] }),
      stop(LIFT, 'Robots have the washing-up. Lift down to level 1', { floor: 'club-cooks', time: '22:10', via: [[42, 43.2], [42, 41.7], [39, 41.7], [39, 25.2], [30, 25.2]] }),
      stop([52.6, 54.6], 'The Bar: a neighbour is playing, somebody’s parents are visiting', { floor: 'table', time: '22:15', via: [[30, 25.2], [39, 25.2], [39, 41.7], [42, 41.7], [42, 43.2]] }),
      stop([35.6, 54.6], 'Level 21, the Players’ late bar, when the Bar shuts', { floor: 'club-players', time: '00:30', via: [LIFT, [30, 25.2], [39, 25.2], [39, 41.7], [38, 41.7], [38, 43.2]] }),
      stop([5.0, 7.0], 'The roof, the night deck, the fire pit. The city is 150 m down', { floor: 'roof', time: '02:00', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [18.6, 16.5], [16.2, 15.9], [16.2, 14.4]] }),
    ]),
    route('maker', 'Tomás the chair-maker: a working day', [
      stop([20.4, 15.6], 'Out of loft A north on level 6; his own bench is too small for today', { floor: 'home3', time: '08:30' }),
      stop([36.6, 19.6], 'The mending table on his landing: a neighbour’s lamp, ten minutes', { floor: 'home3', time: '08:35', via: [[18.6, 16.2], [18.6, 32.4], [27.6, 32.4], [28.8, 26.0], [35.7, 25.2], [35.7, 24.0]] }),
      stop([26.0, 8.0], 'Street floor: the parcel hall has his oak; a robot will bring it up', { floor: 'street', time: '09:00', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [18.6, 16.5], [19.6, 15.9], [19.6, 14.4]] }),
      stop([16.0, 4.0], 'The Works, level 2: the big saw and the lathe', { floor: 'works', time: '09:30', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [18.6, 16.5], [15.6, 15.9], [15.6, 14.4]] }),
      stop([6.0, 49.6], 'One o’clock: soup at the Makers’ table on level 7', { floor: 'club-makers', time: '13:00', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [15.9, 34.0], [15.9, 41.4], [14.4, 41.4]] }),
      stop([10.0, 7.0], 'Glue-up in his bay in the assembly hall; two people hold the clamps', { floor: 'club-makers', time: '14:00', via: [[14.4, 41.4], [15.9, 41.4], [15.9, 34.0], [18.6, 32.4], [18.6, 17.4], [16.5, 15.9], [15.6, 14.4]] }),
      stop([20.4, 15.6], 'Home down one flight of the west stair, sawdust and all', { floor: 'home3', time: '18:30', via: [[15.9, 18.6], [15.9, 15.9]] }),
    ]),
    route('alone', 'Ife wants to be alone today (and is still held by the place)', [
      stop([41.7, 20.4], 'Out of loft D east on level 5. A neighbour reading in the porch window nods and says nothing', { floor: 'home2', time: '07:00' }),
      stop([12.0, 7.0], 'The library on the quiet floor: four hours, nobody speaks', { floor: 'quiet', time: '07:10', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [18.6, 16.5], [15.6, 15.9], [15.6, 14.4]] }),
      stop([7.0, 31.6], 'The silent room', { floor: 'quiet', time: '11:30', via: [[15.6, 14.4], [16.5, 15.9], [18.6, 17.4], [18.6, 32.4], [15.9, 34.0], [15.9, 38.0], [14.4, 38.0]] }),
      stop([6.0, 49.6], 'The pantry: she takes bread and soup home. Nobody has to be asked', { floor: 'street', time: '12:15', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [15.9, 34.0], [15.9, 41.4], [14.4, 41.4]] }),
      stop([25.0, 6.0], 'Afternoon in the Growers’ still room, level 35: armchairs, north light, a rule of silence', { floor: 'club-growers', time: '15:00', via: [LIFT, [27.6, 32.4], [18.6, 32.4], [18.6, 16.5], [19.6, 15.9], [19.6, 14.4]] }),
      stop([41.7, 20.4], 'Home. In the hatch: her parcel, and a card from the landing. “Sunday breakfast, if you feel like it.”', { floor: 'home2', time: '18:00', via: [LIFT, [30, 25.2], [39, 25.2], [41.7, 24.0]] }),
    ]),
    route('robot', 'A parcel, carried by a robot', [
      stop([9.0, 7.0], 'Unloaded in the depot and scanned', { floor: 'street', time: '10:02' }),
      stop([30.0, 27.6], 'Into the goods lift', { floor: 'street', time: '10:04', via: [[16.2, 12.0], [16.2, 14.4], [17.4, 15.9], [18.6, 17.4], [18.6, 32.4], [27.6, 32.4], [28.8, 28.2]] }),
      stop([36.3, 27.6], 'Out through the lift’s far door into the robot dock on level 8', { floor: 'home4', time: '10:05' }),
      stop([37.2, 42.4], 'To the hatch of loft A south', { floor: 'home4', time: '10:06', via: [[37.0, 31.2], [39, 31.2], [39, 41.7]] }),
      stop([34.0, 30.6], 'Back to the dock to charge', { floor: 'home4', time: '10:08', via: [[39, 41.7], [39, 31.2], [37.0, 31.2]] }),
    ]),
  ],
});
