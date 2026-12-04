// The Stage tower: the four loft types. Each is one whole wing of the cruciform tower: 14.4 m wide and 33.6 m long,
// open to the air on both long sides and at the tip, with its front door at the hub end (x = 0).
// Unit frame: x runs from the hub (0) to the tip (33.6); y from one long facade (0) to the other (14.4).
// Arithmetic, the same for all four: outline 14.4 x 33.6 = 483.84 m2; outdoor room 66.24 m2; 483.84 - 66.24 = 417.60 m2 (-0.11%).
import {
  building, floor, unit, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  FURNITURE,
} from '../schema.js';

const OUTLINE = rect(0, 0, 33.6, 14.4);

// ---------------------------------------------------------------- A: the Maker's loft
// A 72 m2 workshop by the front door (sheet goods come straight in from the goods lift), a great room at the tip, terrace across the end.
const loftA = (() => {
  const store = room('store', 'storage', rect(0, 0, 3.6, 6), { name: 'Timber and bike store', note: 'Sheet goods in from the lift' });
  const hall = room('entry', 'entry', rect(0, 6, 3.6, 4.2), { name: 'Entry', note: 'Boots off, apron on' });
  const wash = room('wash', 'wc', rect(0, 10.2, 3.6, 4.2), { name: 'Wash-up', note: 'Shower off the sawdust' });
  const workshop = room('workshop', 'workshop', rect(3.6, 0, 12, 6), { name: 'Workshop', note: 'Twelve metres of north light' });
  const laundry = room('laundry', 'laundry', rect(15.6, 0, 2.4, 6));
  const pantry = room('pantry', 'pantry', rect(18, 0, 2.4, 6));
  const gallery = room('gallery', 'hall', rect(3.6, 6, 16.8, 2.4), { name: 'Gallery', note: 'Finished pieces and books' });
  const guest = room('guest', 'guest', rect(3.6, 8.4, 4.8, 6), { name: 'Guest room', note: 'For a friend or an apprentice' });
  const bath = room('bath', 'bath', rect(8.4, 8.4, 2.4, 6), { name: 'Bathroom' });
  const dressing = room('dressing', 'dressing', rect(10.8, 8.4, 3.6, 2.6));
  const ensuite = room('ensuite', 'bath', rect(10.8, 11, 3.6, 3.4), { name: 'Shower room' });
  const bed = room('bed', 'bedroom', rect(14.4, 8.4, 6, 6), { name: 'Bedroom', main: true, note: 'Quiet side, away from the bench' });
  const kitchen = room('kitchen', 'kitchen', rect(20.4, 0, 8.6, 5), { name: 'Kitchen' });
  const living = room('living', 'living', rect(20.4, 5, 8.6, 9.4), { name: 'Great room', note: 'Table for ten, light from three sides' });
  const terrace = room('terrace', 'terrace', rect(29, 0, 4.6, 14.4), { name: 'End terrace', note: 'The view down the wing' });
  return unit({
    id: 'A', name: 'Maker’s loft', occupants: 1,
    description: 'For someone who builds things. A 72 m² workshop sits right by the front door with its own store, so timber and steel come in from the goods lift without crossing the house; the great room and a terrace across the whole end of the wing are the reward at the far end.',
    outline: OUTLINE,
    rooms: [store, hall, wash, workshop, laundry, pantry, gallery, guest, bath, dressing, ensuite, bed, kitchen, living, terrace],
    doors: [
      entry('entry', { at: [0, 8.1], w: 1.0, hinge: 'end' }),
      door('entry', 'gallery', { kind: 'opening', w: 1.8 }),
      door('entry', 'store', { kind: 'sliding', w: 0.9, at: [2.4, 6] }),
      door('entry', 'wash', { w: 0.85, at: [1.0, 10.2], into: 'wash' }),
      door('store', 'workshop', { w: 1.0, at: [3.6, 4.6], into: 'workshop', hinge: 'end' }),
      door('gallery', 'workshop', { kind: 'double', w: 1.6, at: [6.0, 6], into: 'workshop' }),
      door('gallery', 'laundry', { w: 0.85, at: [16.8, 6], into: 'laundry' }),
      door('pantry', 'kitchen', { kind: 'sliding', w: 0.9, at: [20.4, 3.4] }),
      door('gallery', 'guest', { w: 0.85, at: [6.0, 8.4], into: 'guest' }),
      door('gallery', 'bath', { w: 0.8, at: [9.6, 8.4], into: 'bath' }),
      door('gallery', 'bed', { w: 0.9, at: [18.6, 8.4], into: 'bed', hinge: 'end' }),
      door('bed', 'dressing', { kind: 'sliding', w: 0.85, at: [14.4, 9.7] }),
      door('bed', 'ensuite', { kind: 'sliding', w: 0.85, at: [14.4, 12.7] }),
      door('gallery', 'living', { kind: 'opening', w: 2.2 }),
      open('kitchen', 'living'),
      door('living', 'terrace', { kind: 'glazed', w: 3.6, at: [29, 10.2] }),
      door('kitchen', 'terrace', { kind: 'glazed', w: 1.8, at: [29, 2.8] }),
    ],
    windows: [
      win('store', 'N', { w: 0.9, kind: 'high' }), win('workshop', 'N', { count: 4, w: 2.1 }), win('laundry', 'N', { w: 0.9, kind: 'high' }), win('pantry', 'N', { w: 0.9, kind: 'high' }),
      win('kitchen', 'N', { w: 4.8, offset: 0.9 }), win('living', 'S', { w: 6.6 }),
      win('wash', 'S', { w: 0.9, kind: 'high' }), win('guest', 'S', { w: 2.4 }), win('bath', 'S', { w: 0.9, kind: 'high' }), win('ensuite', 'S', { w: 0.9, kind: 'high' }), win('bed', 'S', { w: 3.0 }),
    ],
    furniture: [
      // store: racking, two bikes
      against(store, 'W', 'shelves', 0.3, { w: 4.2 }), against(store, 'N', 'shelves', 1.0, { w: 2.4 }), f('bike', 1.3, 1.2), f('bike', 2.1, 1.2),
      // entry
      against(hall, 'W', 'bootbench', 0.15, { w: 1.3 }), against(hall, 'E', 'coats', 2.6, { w: 1.4 }),
      // wash-up
      against(wash, 'S', 'wc', 0.5), against(wash, 'S', 'basin', 1.4), f('shower', 2.65, 13.45), against(wash, 'W', 'sink.utility', 0.9),
      // workshop
      against(workshop, 'N', 'workbench', 0.5, { w: 3.0 }), against(workshop, 'N', 'workbench', 4.0, { w: 3.0 }), against(workshop, 'N', 'drawingtable', 8.2),
      against(workshop, 'S', 'toolwall', 4.2, { w: 3.6 }), against(workshop, 'S', 'shelves', 8.4, { w: 3.2 }), against(workshop, 'E', 'shelves', 0.4, { w: 3.0 }),
      f('workbench', 5.4, 2.5, { w: 2.4, d: 1.2 }), f('tablesaw', 9.2, 2.6), f('lathe', 11.4, 3.0), f('easel', 13.6, 3.6, { rot: 330 }), f('stool', 6.4, 1.1), f('stool', 9.4, 1.1),
      // laundry, pantry
      against(laundry, 'E', 'washer', 0.3), against(laundry, 'E', 'dryer', 0.95), against(laundry, 'E', 'sink.utility', 1.7), against(laundry, 'W', 'airer', 0.3),
      against(pantry, 'W', 'shelves', 0.3, { w: 5.2 }), against(pantry, 'E', 'shelves', 0.3, { w: 2.2 }),
      // gallery
      against(gallery, 'N', 'bookshelf', 4.0, { w: 6.0 }), against(gallery, 'S', 'bench', 8.2), f('plant', 19.6, 7.8),
      // guest
      against(guest, 'W', 'bed.double', 2.2), f('bedside', 3.62, 9.7, { rot: 270 }), against(guest, 'E', 'wardrobe', 2.4, { w: 2.4 }), against(guest, 'S', 'desk', 2.2),
      // bathroom
      against(bath, 'S', 'bath', 0.1), against(bath, 'E', 'wc', 1.4), against(bath, 'E', 'basin', 2.4), f('shower', 9.85, 13.45),
      // dressing, shower room
      against(dressing, 'N', 'wardrobe', 0.3, { w: 2.7 }), against(dressing, 'S', 'wardrobe', 0.3, { w: 2.4 }),
      f('shower', 10.85, 13.45), against(ensuite, 'S', 'wc', 1.5), against(ensuite, 'N', 'basin.double', 0.6),
      // bedroom
      against(bed, 'E', 'bed.king', 2.6), f('bedside', 19.98, 10.5, { rot: 90 }), f('bedside', 19.98, 12.85, { rot: 90 }), against(bed, 'N', 'cupboard', 0.4, { w: 2.4 }), f('armchair', 15.3, 13.1, { rot: 200 }),
      // kitchen
      kitchenRun(kitchen, 'N', 0.9, { w: 4.2, sink: 0.6, hob: 2.6, fridge: 'end' }), f('island.stools', 22.4, 2.2),
      // great room
      f('table.dining10', 22.9, 5.6), against(living, 'W', 'bookshelf', 3.8, { w: 2.8 }), f('rug', 22.3, 9.5, { w: 4.4, d: 3.0 }),
      f('sofa.3', 23.2, 12.3, { rot: 180 }), f('sofa.2', 21.5, 9.9, { rot: 270 }), f('table.coffee', 23.8, 10.6), f('armchair', 26.6, 9.6, { rot: 70 }),
      f('stove', 20.45, 12.6, { rot: 270 }), against(living, 'S', 'windowseat', 6.6), f('plant', 28.3, 8.2),
      // terrace
      f('table.dining6', 30.3, 0.8), against(terrace, 'E', 'planter', 3.4, { w: 3.6 }), against(terrace, 'E', 'planter', 10.4, { w: 3.6 }), f('lounger', 30.0, 11.6), f('lounger', 31.0, 11.6),
      f('herbbed', 31.2, 7.0), f('tree.small', 29.4, 4.2),
    ],
    routes: [route('making', 'A making day at home', [
      stop([17.4, 11.6], 'Wake on the quiet side', { time: '07:00' }),
      stop([23.4, 3.4], 'Coffee at the island', { time: '07:20', via: [[18.6, 9.0], [18.6, 7.2], [21.2, 7.2]] }),
      stop([31.6, 3.6], 'Breakfast on the terrace', { time: '07:40', via: [[27.6, 3.4], [29, 2.8]] }),
      stop([8.4, 3.6], 'Into the workshop', { time: '08:30', via: [[29, 10.2], [22.0, 8.2], [20.4, 7.2], [6.0, 7.2], [6.0, 6]] }),
      stop([1.8, 2.6], 'A neighbour brings oak up in the goods lift', { time: '11:00', via: [[4.4, 4.6], [3.6, 4.6]] }),
      stop([1.8, 12.0], 'Shower off the sawdust', { time: '17:30', via: [[2.4, 5.0], [2.4, 6], [1.2, 9.4], [1.0, 10.2]] }),
      stop([24.4, 6.6], 'Six friends for dinner', { time: '19:30', via: [[1.2, 9.6], [2.8, 7.2], [20.4, 7.2]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- B: the Host's loft
// For a cook. The middle of the wing is one 141 m2 dining hall and kitchen with a 14 m herb terrace along its south side; the bedroom is at the tip.
const loftB = (() => {
  const store = room('store', 'storage', rect(0, 0, 3.6, 6), { name: 'Store', note: 'Crates, coats, a cargo bike' });
  const hall = room('entry', 'entry', rect(0, 6, 3.6, 4.8), { name: 'Entry', note: 'Guests hang up here' });
  const laundry = room('laundry', 'laundry', rect(0, 10.8, 3.6, 3.6), { name: 'Laundry and WC', note: 'Table linen' });
  const guest = room('guest', 'guest', rect(3.6, 0, 5.4, 6), { name: 'Guest room', note: 'For whoever missed the last train' });
  const gbath = room('gbath', 'bath', rect(9, 0, 2.4, 6), { name: 'Bathroom' });
  const pantry = room('pantry', 'pantry', rect(11.4, 0, 3, 6), { name: 'Pantry', note: 'Dry goods, the big pots' });
  const gallery = room('gallery', 'hall', rect(3.6, 6, 10.8, 2.4), { name: 'Gallery' });
  const larder = room('larder', 'storage', rect(3.6, 8.4, 3.6, 6), { name: 'Cellar and larder', note: 'Ferments, preserves, wine' });
  const study = room('study', 'study', rect(7.2, 8.4, 7.2, 6), { name: 'Cookbook library', note: 'A room to plan a menu in' });
  const kitchen = room('kitchen', 'kitchen', rect(14.4, 0, 6.6, 6), { name: 'Kitchen', note: 'Range, pass and a long island' });
  const dining = room('living', 'living', [[21, 0], [28.8, 0], [28.8, 9.8], [14.4, 9.8], [14.4, 6], [21, 6]], { name: 'Dining hall and hearth', note: 'Twelve at the table' });
  const terrace = room('terrace', 'terrace', rect(14.4, 9.8, 14.4, 4.6), { name: 'Herb terrace', note: 'Supper outside, herbs to hand' });
  const bed = room('bed', 'bedroom', rect(28.8, 0, 4.8, 8.4), { name: 'Bedroom', main: true, note: 'At the tip, past the party' });
  const dressing = room('dressing', 'dressing', rect(28.8, 8.4, 4.8, 2.4));
  const bathing = room('bathing', 'bath', rect(28.8, 10.8, 4.8, 3.6), { name: 'Bathing room', note: 'Opens to the hot tub' });
  const front = rect(14.4, 6, 6.6, 3.8);
  return unit({
    id: 'B', name: 'Host’s loft', occupants: 1,
    description: 'For someone who cooks for people. Kitchen and dining hall fill the middle of the wing, lit from the north and opening south onto a 14 m herb terrace; the pantry and a cool larder back the kitchen, and the bedroom is out at the tip behind a dressing lobby, so the party can go on.',
    outline: OUTLINE,
    rooms: [store, hall, laundry, guest, gbath, pantry, gallery, larder, study, kitchen, dining, terrace, bed, dressing, bathing],
    doors: [
      entry('entry', { at: [0, 8.4], w: 1.0, hinge: 'end' }),
      door('entry', 'gallery', { kind: 'opening', w: 1.8 }),
      door('entry', 'store', { kind: 'sliding', w: 0.9, at: [2.4, 6] }),
      door('entry', 'laundry', { w: 0.85, at: [1.8, 10.8], into: 'laundry' }),
      door('gallery', 'guest', { w: 0.85, at: [5.0, 6], into: 'guest' }),
      door('gallery', 'gbath', { w: 0.8, at: [10.2, 6], into: 'gbath' }),
      door('pantry', 'kitchen', { kind: 'sliding', w: 0.9, at: [14.4, 3.0] }),
      door('gallery', 'larder', { w: 0.85, at: [5.4, 8.4], into: 'larder' }),
      door('gallery', 'study', { kind: 'double', w: 1.4, at: [10.8, 8.4], into: 'study' }),
      door('gallery', 'living', { kind: 'opening', w: 2.2 }),
      open('kitchen', 'living'),
      door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [18.8, 9.8] }),
      door('living', 'terrace', { kind: 'glazed', w: 4.2, at: [24.4, 9.8] }),
      door('study', 'terrace', { kind: 'glazed', w: 1.8, at: [14.4, 12.1] }),
      door('living', 'dressing', { w: 0.9, at: [28.8, 9.1], into: 'dressing' }),
      door('dressing', 'bed', { kind: 'sliding', w: 0.85, at: [29.6, 8.4] }),
      door('dressing', 'bathing', { kind: 'sliding', w: 0.85, at: [29.6, 10.8] }),
      door('bathing', 'terrace', { kind: 'glazed', w: 1.2, at: [28.8, 12.6] }),
    ],
    windows: [
      win('store', 'N', { w: 0.9, kind: 'high' }), win('guest', 'N', { w: 2.4 }), win('gbath', 'N', { w: 0.9, kind: 'high' }), win('pantry', 'N', { w: 0.9, kind: 'high' }),
      win('kitchen', 'N', { w: 4.8 }), win('living', 'N', { w: 6.6, at: [24.9, 0] }),
      win('bed', 'N', { w: 2.4 }), win('bed', 'E', { w: 3.6, at: [33.6, 3.0] }), win('dressing', 'E', { w: 0.9, kind: 'high' }), win('bathing', 'E', { w: 1.2, kind: 'high' }), win('bathing', 'S', { w: 1.8 }),
      win('laundry', 'S', { w: 0.9, kind: 'high' }), win('larder', 'S', { w: 0.9, kind: 'high' }), win('study', 'S', { w: 3.6 }),
    ],
    furniture: [
      against(store, 'W', 'shelves', 0.3, { w: 4.2 }), against(store, 'N', 'shelves', 1.0, { w: 2.4 }), f('bike', 1.5, 1.4), against(store, 'E', 'cupboard', 2.6, { w: 1.6 }),
      against(hall, 'W', 'bootbench', 0.2, { w: 1.4 }), against(hall, 'E', 'coats', 2.7, { w: 1.8 }), f('table.side', 0.1, 10.1),
      against(laundry, 'S', 'washer', 0.2), against(laundry, 'S', 'dryer', 0.85), against(laundry, 'S', 'sink.utility', 1.6), against(laundry, 'E', 'wc', 1.4), against(laundry, 'E', 'basin', 0.2), against(laundry, 'W', 'airer', 0.4),
      against(guest, 'W', 'bed.queen', 2.0), f('bedside', 3.62, 1.5, { rot: 270 }), against(guest, 'E', 'wardrobe', 0.3, { w: 2.4 }), against(guest, 'N', 'desk', 2.2), f('armchair', 7.6, 4.2, { rot: 150 }),
      against(gbath, 'N', 'bath', 0.1), against(gbath, 'E', 'wc', 2.4), against(gbath, 'E', 'basin', 3.4), f('shower', 9.05, 2.3),
      against(pantry, 'W', 'shelves', 0.3, { w: 5.2 }), against(pantry, 'N', 'shelves', 0.8, { w: 2.0 }), against(pantry, 'E', 'shelves', 4.0, { w: 1.8 }),
      against(gallery, 'N', 'bookshelf', 2.2, { w: 3.6 }), against(gallery, 'S', 'bench', 3.0), f('plant', 13.7, 6.15),
      against(larder, 'W', 'shelves', 1.0, { w: 4.8 }), against(larder, 'E', 'shelves', 1.0, { w: 4.8 }),
      against(study, 'W', 'bookshelf', 0.9, { w: 4.6 }), against(study, 'N', 'bookshelf', 4.7, { w: 2.3 }), against(study, 'S', 'desk', 1.4), f('armchair', 12.0, 10.6, { rot: 100 }), f('armchair', 10.3, 10.4, { rot: 250 }), f('table.side', 11.4, 10.6),
      // kitchen: a long run, a second counter with the ovens, a pass to the hall
      kitchenRun(kitchen, 'N', 0.6, { w: 4.2, sink: 0.6, hob: null, fridge: 'end' }), against(kitchen, 'N', 'dishwasher', 1.9),
      f('island', 15.9, 2.4, { w: 3.6, d: 1.2 }), against(kitchen, 'W', 'counter', 4.0, { w: 1.3 }), f('oven', 14.42, 5.32, { rot: 270 }), f('kitchen.pass', 16.2, 5.0, { w: 3.2 }),
      // dining hall
      f('table.long', 22.3, 1.3, { w: 4.8 }), against(front, 'S', 'cupboard', 0.5, { w: 2.4 }), f('plant', 20.3, 9.1),
      f('sofa.3', 24.6, 5.0), f('table.coffee', 25.1, 6.5), f('armchair', 27.4, 6.3, { rot: 100 }), f('armchair', 23.4, 6.5, { rot: 260 }), f('stove', 28.25, 4.1, { rot: 90 }), f('rug', 23.4, 5.2, { w: 4.6, d: 2.8 }),
      // terrace
      f('table.dining8', 20.6, 11.2), against(terrace, 'S', 'planter', 0.4, { w: 3.6 }), against(terrace, 'S', 'planter', 4.4, { w: 3.6 }), against(terrace, 'S', 'planter', 9.2, { w: 3.6 }),
      f('herbbed', 16.2, 10.4, { rot: 0 }), f('hottub', 26.3, 11.3), f('lounger', 24.2, 11.2),
      // bedroom at the tip
      against(bed, 'S', 'bed.king', 2.2), f('bedside', 30.5, 8.0, { rot: 180 }), f('bedside', 32.85, 8.0, { rot: 180 }), against(bed, 'N', 'windowseat', 1.5), f('armchair', 29.3, 3.0, { rot: 300 }), f('table.side', 29.2, 4.2),
      against(dressing, 'N', 'wardrobe', 1.6, { w: 2.4 }), against(dressing, 'S', 'wardrobe', 1.6, { w: 2.4 }), against(dressing, 'E', 'cupboard', 0.7, { w: 1.0 }),
      against(bathing, 'E', 'bath', 1.6), f('shower', 32.65, 10.85), against(bathing, 'N', 'basin.double', 1.5), against(bathing, 'S', 'wc', 1.4),
    ],
    notes: [note('The pass', [17.8, 5.6])],
    routes: [route('supper', 'A supper for twelve', [
      stop([1.8, 3.2], 'Crates up from the market hall', { time: '15:00' }),
      stop([12.8, 3.0], 'Into the pantry', { time: '15:10', via: [[2.4, 6], [2.6, 7.2], [14.0, 7.2], [15.2, 5.0], [14.4, 3.0]] }),
      stop([17.6, 10.9], 'Cut thyme and sorrel', { time: '16:00', via: [[15.2, 3.4], [15.4, 7.6], [18.8, 9.8]] }),
      stop([17.6, 1.6], 'At the range', { time: '16:30', via: [[18.8, 9.8], [21.6, 4.4], [19.8, 1.6]] }),
      stop([24.7, 2.2], 'Twelve sit down', { time: '19:30', via: [[21.6, 4.4]] }),
      stop([31.9, 6.0], 'To bed past the dressing room; the dishes can wait', { time: '00:30', via: [[28.2, 9.1], [29.6, 9.4], [29.6, 8.4]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- C: the Player's loft
// For a musician or a writer. A library gallery leads to a salon wrapped round a corner terrace; the grand piano stands at the tip, 20 m from the bed.
const loftC = (() => {
  const store = room('store', 'storage', rect(0, 0, 3.6, 5.4), { name: 'Store', note: 'Cases, stands, a bike' });
  const hall = room('entry', 'entry', rect(0, 5.4, 3.6, 3.6), { name: 'Entry' });
  const laundry = room('laundry', 'laundry', rect(0, 9, 3.6, 5.4), { name: 'Laundry and WC' });
  const guest = room('guest', 'guest', rect(3.6, 0, 5.4, 5.4), { name: 'Guest room', note: 'A touring player stays a week' });
  const bath = room('bath', 'bath', rect(9, 0, 3, 5.4), { name: 'Bathroom' });
  const study = room('study', 'study', rect(12, 0, 6, 5.4), { name: 'Writing room', note: 'Door shut, north light' });
  const gallery = room('gallery', 'hall', rect(3.6, 5.4, 14.4, 3.6), { name: 'Library', note: 'Scores and three thousand books' });
  const ensuite = room('ensuite', 'bath', rect(3.6, 9, 2.4, 5.4), { name: 'Shower room' });
  const bed = room('bed', 'bedroom', rect(6, 9, 6.6, 5.4), { name: 'Bedroom', main: true, note: 'Twenty metres from the piano' });
  const nook = room('nook', 'nook', rect(12.6, 9, 2.4, 5.4), { name: 'Reading alcove', note: 'Window seat' });
  const pantry = room('pantry', 'pantry', rect(15, 9, 3, 5.4));
  const kitchen = room('kitchen', 'kitchen', rect(18, 9, 6.4, 5.4), { name: 'Kitchen' });
  const salon = room('living', 'living', [[18, 0], [24.4, 0], [24.4, 7.2], [33.6, 7.2], [33.6, 14.4], [24.4, 14.4], [24.4, 9], [18, 9]], { name: 'Salon and music room', note: 'House concerts for twenty' });
  const terrace = room('terrace', 'terrace', rect(24.4, 0, 9.2, 7.2), { name: 'Corner terrace', note: 'Practice with the doors open' });
  const diningEnd = rect(18, 0, 6.4, 9);
  return unit({
    id: 'C', name: 'Player’s loft', occupants: 1,
    description: 'For a musician or a writer. The corridor is a 52 m² library; it ends in a salon that wraps round a corner terrace, with the piano at the very tip of the wing, glazed on three sides and as far from the bedroom, and from every neighbour, as the plan allows.',
    outline: OUTLINE,
    rooms: [store, hall, laundry, guest, bath, study, gallery, ensuite, bed, nook, pantry, kitchen, salon, terrace],
    doors: [
      entry('entry', { at: [0, 7.2], w: 1.0, hinge: 'end' }),
      door('entry', 'gallery', { kind: 'opening', w: 2.4 }),
      door('entry', 'store', { kind: 'sliding', w: 0.9, at: [2.4, 5.4] }),
      door('entry', 'laundry', { w: 0.85, at: [1.2, 9], into: 'laundry' }),
      door('gallery', 'guest', { w: 0.85, at: [6.9, 5.4], into: 'guest' }),
      door('gallery', 'bath', { w: 0.8, at: [10.5, 5.4], into: 'bath' }),
      door('gallery', 'study', { kind: 'double', w: 1.4, at: [15, 5.4], into: 'study' }),
      door('gallery', 'bed', { w: 0.9, at: [11.7, 9], into: 'bed', hinge: 'end' }),
      door('gallery', 'nook', { kind: 'opening', w: 1.8 }),
      door('bed', 'ensuite', { kind: 'sliding', w: 0.85, at: [6, 11.7] }),
      door('pantry', 'kitchen', { kind: 'sliding', w: 0.9, at: [18, 11.9] }),
      door('gallery', 'living', { kind: 'opening', w: 2.8 }),
      open('kitchen', 'living'),
      door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [24.4, 3.6] }),
      door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [26.6, 7.2] }),
    ],
    windows: [
      win('store', 'N', { w: 0.9, kind: 'high' }), win('guest', 'N', { w: 2.4 }), win('bath', 'N', { w: 0.9, kind: 'high' }), win('study', 'N', { w: 3.6 }),
      win('living', 'N', { w: 4.2, at: [21.2, 0] }), win('living', 'S', { w: 6.6, at: [29, 14.4] }), win('living', 'E', { w: 4.8, at: [33.6, 10.8] }),
      win('kitchen', 'S', { w: 4.2 }), win('pantry', 'S', { w: 0.9, kind: 'high' }), win('nook', 'S', { w: 1.5 }), win('bed', 'S', { w: 3.0 }), win('ensuite', 'S', { w: 0.9, kind: 'high' }), win('laundry', 'S', { w: 0.9, kind: 'high' }),
    ],
    furniture: [
      against(store, 'W', 'shelves', 0.3, { w: 4.2 }), f('bike', 1.4, 0.6), against(store, 'E', 'cupboard', 0.3, { w: 2.4 }),
      against(hall, 'W', 'bootbench', 0.1, { w: 1.1 }), against(hall, 'S', 'coats', 2.3, { w: 1.2 }),
      against(laundry, 'S', 'washer', 0.3), against(laundry, 'S', 'dryer', 0.95), against(laundry, 'S', 'sink.utility', 1.7), against(laundry, 'W', 'wc', 2.4), against(laundry, 'W', 'basin', 1.3), against(laundry, 'E', 'airer', 1.4),
      against(guest, 'W', 'bed.double', 1.8), f('bedside', 3.62, 1.3, { rot: 270 }), against(guest, 'E', 'wardrobe', 0.3, { w: 2.4 }), against(guest, 'N', 'desk', 2.4),
      against(bath, 'N', 'bath', 0.15), against(bath, 'E', 'basin', 2.2), against(bath, 'E', 'wc', 3.2), f('shower', 9.05, 2.4),
      against(study, 'N', 'desk', 2.2), against(study, 'W', 'bookshelf', 0.3, { w: 4.8 }), against(study, 'E', 'bookshelf', 0.3, { w: 4.8 }), f('armchair', 16.2, 3.2, { rot: 200 }), f('table.side', 15.6, 3.6),
      // the library gallery
      against(gallery, 'N', 'bookshelf', 4.0, { w: 2.3 }), against(gallery, 'N', 'bookshelf', 7.6, { w: 2.9 }), against(gallery, 'S', 'bookshelf', 0.3, { w: 7.0 }), against(gallery, 'S', 'bookshelf', 11.5, { w: 2.7 }),
      f('rug', 5.4, 6.4, { w: 7.2, d: 1.6 }), f('armchair', 16.6, 6.2, { rot: 90 }), f('table.side', 16.9, 7.3),
      f('shower', 3.65, 13.45), against(ensuite, 'W', 'wc', 2.9), against(ensuite, 'W', 'basin', 1.5),
      against(bed, 'E', 'bed.king', 2.0), f('bedside', 12.18, 10.5, { rot: 90 }), f('bedside', 12.18, 12.85, { rot: 90 }), against(bed, 'N', 'wardrobe', 0.3, { w: 3.6 }), f('armchair', 6.9, 13.0, { rot: 210 }),
      against(nook, 'S', 'windowseat', 0.3), against(nook, 'W', 'bookshelf', 1.0, { w: 2.6 }), against(nook, 'E', 'bookshelf', 1.0, { w: 2.6 }),
      against(pantry, 'W', 'shelves', 0.3, { w: 4.8 }), against(pantry, 'S', 'shelves', 1.0, { w: 1.8 }),
      kitchenRun(kitchen, 'S', 0.8, { w: 4.0, sink: 0.5, hob: 2.6, fridge: 'end' }), f('island.stools', 19.6, 9.9, { rot: 180 }),
      // salon: dining end by the north windows, music end at the tip
      f('table.dining10', 19.7, 1.5), against(diningEnd, 'W', 'cupboard', 0.5, { w: 2.4 }), f('plant', 23.7, 0.3),
      f('piano.grand', 30.9, 8.0), f('stool', 31.45, 10.3), f('rug', 25.0, 9.4, { w: 4.8, d: 3.6 }), f('sofa.3', 26.0, 12.5, { rot: 180 }), f('sofa.2', 25.1, 9.8, { rot: 270 }),
      f('table.coffee', 26.6, 11.0), f('armchair', 28.6, 9.6, { rot: 60 }), f('armchair', 28.9, 12.3, { rot: 150 }), f('stove', 24.42, 12.8, { rot: 270 }), f('chair', 32.6, 9.0, { rot: 250 }), f('chair', 32.7, 10.0, { rot: 270 }), f('plant', 32.9, 13.7),
      // corner terrace
      f('table.dining6', 27.6, 0.7), f('lounger', 31.4, 0.8), f('lounger', 32.4, 0.8), against(terrace, 'E', 'planter', 3.4, { w: 3.4 }), against(terrace, 'N', 'planter', 0.4, { w: 2.4 }), f('tree.small', 30.6, 4.6),
    ],
    notes: [note('The piano', [31.6, 11.3])],
    routes: [route('practice', 'A practice day, and a house concert', [
      stop([9.4, 12.2], 'Wake', { time: '08:00' }),
      stop([13.8, 13.2], 'Coffee in the reading alcove', { time: '08:30', via: [[11.7, 9.6], [11.7, 9], [13.8, 8.6]] }),
      stop([15.0, 1.9], 'Writing, door shut', { time: '09:00', via: [[13.8, 8.4], [15, 6.2], [15, 5.4]] }),
      stop([31.6, 10.6], 'Four hours at the piano', { time: '13:00', via: [[15, 6.4], [18, 7.2], [24.8, 8.2]] }),
      stop([28.8, 3.2], 'Tea outside', { time: '17:00', via: [[27.2, 8.4], [26.6, 7.2]] }),
      stop([27.0, 11.8], 'Twenty neighbours on every chair in the house', { time: '20:00', via: [[26.6, 7.2]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- D: the Quiet loft (step-free)
// For someone who wants calm, at any age: step-free, 0.9 m doors, turning circles, a bathing room off the bedroom, a winter garden at the tip.
const loftD = (() => {
  const store = room('store', 'storage', rect(0, 0, 3.6, 4.8), { name: 'Store' });
  const hall = room('entry', 'entry', rect(0, 4.8, 3.6, 4.8), { name: 'Entry', note: 'A seat by the door' });
  const laundry = room('laundry', 'laundry', rect(0, 9.6, 3.6, 4.8));
  const guest = room('guest', 'guest', rect(3.6, 0, 5.4, 6), { name: 'Guest or carer room' });
  const gshower = room('gshower', 'bath', rect(9, 0, 3, 6), { name: 'Shower room' });
  const pantry = room('pantry', 'pantry', rect(12, 0, 2.4, 6));
  const kitchen = room('kitchen', 'kitchen', rect(14.4, 0, 10, 6), { name: 'Kitchen and table', note: 'Knee space at the sink' });
  const corridor = room('hall', 'hall', rect(3.6, 6, 20.8, 2.4), { name: 'Hall', note: 'Glass door to the terrace at the end' });
  const library = room('library', 'study', rect(3.6, 8.4, 8.4, 6), { name: 'Library', note: 'Fifty square metres of quiet' });
  const dressing = room('dressing', 'dressing', rect(12, 8.4, 2.4, 6));
  const bed = room('bed', 'bedroom', rect(14.4, 8.4, 6, 6), { name: 'Bedroom', main: true });
  const bathing = room('bathing', 'bath', rect(20.4, 8.4, 4, 6), { name: 'Bathing room', note: 'A deep tub, five steps from bed' });
  const living = room('living', 'living', rect(24.4, 0, 5.6, 7.2), { name: 'Garden room' });
  const wg = room('wg', 'wintergarden', rect(30, 0, 3.6, 7.2), { name: 'Winter garden', note: 'Lemons in January' });
  const terrace = room('terrace', 'terrace', rect(24.4, 7.2, 9.2, 7.2), { name: 'Terrace', note: 'Beds at standing height' });
  return unit({
    id: 'D', name: 'Quiet loft', occupants: 1, accessible: true, stepFree: true,
    description: 'For someone who wants calm, at any age. Everything is on one level with 0.9 m doors and turning circles; a 50 m² library, a bathing room straight off the bedroom, and at the tip a garden room, a winter garden and a terrace with beds at standing height. The second bedroom takes a guest, or a carer if one is ever needed.',
    outline: OUTLINE,
    rooms: [store, hall, laundry, guest, gshower, pantry, kitchen, corridor, library, dressing, bed, bathing, living, wg, terrace],
    doors: [
      entry('entry', { at: [0, 7.2], w: 1.0, hinge: 'end' }),
      door('entry', 'hall', { kind: 'opening', w: 2.0 }),
      door('entry', 'store', { kind: 'sliding', w: 0.9, at: [2.4, 4.8] }),
      door('entry', 'laundry', { kind: 'sliding', w: 0.9, at: [2.4, 9.6] }),
      door('hall', 'guest', { w: 0.9, at: [5.0, 6], into: 'guest' }),
      door('hall', 'gshower', { kind: 'sliding', w: 0.9, at: [10.5, 6] }),
      door('pantry', 'kitchen', { kind: 'sliding', w: 0.9, at: [14.4, 3.4] }),
      door('hall', 'kitchen', { kind: 'opening', w: 3.0, at: [19.6, 6] }),
      door('hall', 'library', { kind: 'double', w: 1.6, at: [7.8, 8.4], into: 'library' }),
      door('hall', 'bed', { w: 0.95, at: [15.4, 8.4], into: 'bed' }),
      door('bed', 'dressing', { kind: 'sliding', w: 0.9, at: [14.4, 11.4] }),
      door('bed', 'bathing', { kind: 'sliding', w: 0.9, at: [20.4, 11.0] }),
      door('kitchen', 'living', { kind: 'opening', w: 2.4, at: [24.4, 3.2] }),
      door('living', 'wg', { kind: 'opening', w: 4.2 }),
      door('living', 'terrace', { kind: 'glazed', w: 3.0, at: [27.4, 7.2] }),
      door('wg', 'terrace', { kind: 'glazed', w: 2.0, at: [31.8, 7.2] }),
      door('hall', 'terrace', { kind: 'glazed', w: 1.0, at: [24.4, 7.8] }),
    ],
    windows: [
      win('store', 'N', { w: 0.9, kind: 'high' }), win('guest', 'N', { w: 2.4 }), win('gshower', 'N', { w: 0.9, kind: 'high' }), win('pantry', 'N', { w: 0.9, kind: 'high' }),
      win('kitchen', 'N', { w: 6.6 }), win('living', 'N', { w: 3.6 }), win('wg', 'N', { full: true }), win('wg', 'E', { full: true }),
      win('laundry', 'S', { w: 0.9, kind: 'high' }), win('library', 'S', { w: 5.4 }), win('dressing', 'S', { w: 0.9, kind: 'high' }), win('bed', 'S', { w: 3.0 }),
      win('bathing', 'S', { w: 1.5 }), win('bathing', 'E', { w: 1.8, at: [24.4, 11.6] }),
    ],
    furniture: [
      against(store, 'W', 'shelves', 0.3, { w: 4.0 }), against(store, 'N', 'shelves', 1.0, { w: 2.2 }), f('bike', 2.6, 1.0),
      against(hall, 'W', 'bench', 0.2), against(hall, 'E', 'coats', 0.05, { w: 1.1 }), against(hall, 'E', 'cupboard', 3.7, { w: 1.0 }),
      against(laundry, 'S', 'washer', 0.3), against(laundry, 'S', 'dryer', 0.95), against(laundry, 'S', 'sink.utility', 1.7), against(laundry, 'W', 'airer', 0.8), against(laundry, 'E', 'cupboard', 1.2, { w: 1.8 }),
      against(guest, 'W', 'bed.double', 2.2), f('bedside', 3.62, 1.7, { rot: 270 }), against(guest, 'E', 'wardrobe', 0.3, { w: 2.4 }), against(guest, 'N', 'desk', 2.4), f('armchair', 7.6, 4.6, { rot: 150 }),
      f('shower.level', 9.1, 0.1), against(gshower, 'E', 'wc', 2.9), against(gshower, 'E', 'basin', 4.0), f('turn', 9.5, 2.0),
      against(pantry, 'W', 'shelves', 0.3, { w: 5.2 }), against(pantry, 'E', 'shelves', 0.3, { w: 2.2 }),
      kitchenRun(kitchen, 'N', 0.8, { w: 4.0, sink: 0.5, hob: 2.6, fridge: 'end' }), f('table.dining8', 20.9, 1.6), f('turn', 16.6, 1.7), against(kitchen, 'S', 'cupboard', 0.4, { w: 2.4 }),
      against(corridor, 'N', 'bookshelf', 2.4, { w: 3.6 }), against(corridor, 'S', 'bench', 8.6), against(corridor, 'S', 'bookshelf', 12.8, { w: 3.6 }),
      against(library, 'W', 'bookshelf', 1.4, { w: 4.4 }), against(library, 'E', 'bookshelf', 0.3, { w: 5.4 }), against(library, 'N', 'bookshelf', 0.3, { w: 2.7 }), against(library, 'N', 'bookshelf', 5.4, { w: 2.4 }),
      against(library, 'S', 'desk', 5.6), f('armchair', 5.0, 11.2, { rot: 110 }), f('armchair', 7.2, 12.6, { rot: 200 }), f('table.side', 6.3, 11.6), f('rug', 4.6, 10.6, { w: 4.0, d: 3.0 }), against(library, 'S', 'windowseat', 0.6),
      against(dressing, 'W', 'wardrobe', 0.3, { w: 5.4 }),
      against(bed, 'S', 'bed.king', 2.1), f('bedside', 16.0, 14.0, { rot: 180 }), f('bedside', 18.35, 14.0, { rot: 180 }), f('turn', 16.6, 9.5), f('armchair', 19.3, 8.8, { rot: 200 }),
      against(bathing, 'S', 'bath', 0.3), f('shower.level', 23.1, 8.5), against(bathing, 'N', 'wc', 1.4), against(bathing, 'E', 'basin.double', 4.5), f('turn', 21.6, 10.3), f('stool', 22.5, 9.0),
      f('sofa.3', 25.4, 0.5), f('table.coffee', 25.9, 2.2), f('armchair', 28.6, 2.6, { rot: 100 }), f('rocker', 25.2, 4.6, { rot: 300 }), f('stove', 24.45, 0.5, { rot: 270 }),
      f('tree.small', 30.6, 0.5), against(wg, 'E', 'planter', 2.8, { w: 3.2 }), f('herbbed.high', 30.3, 6.2, { rot: 90, w: 0.8, d: 2.2 }), f('armchair', 30.9, 3.6, { rot: 250 }), f('plant', 32.9, 0.3), f('plant', 30.2, 2.6),
      f('table.dining4', 27.2, 9.2), f('herbbed.high', 25.4, 13.3, { rot: 90 }), f('herbbed.high', 28.2, 13.3, { rot: 90 }), f('herbbed.high', 31.0, 13.3, { rot: 90 }), f('rocker', 31.6, 9.4, { rot: 60 }), against(terrace, 'E', 'bench.park', 0.6),
    ],
    routes: [route('quiet', 'A slow day at home', [
      stop([17.4, 11.6], 'Wake', { time: '07:30' }),
      stop([22.2, 13.2], 'A long bath', { time: '07:45', via: [[20.4, 11.0]] }),
      stop([17.2, 2.4], 'Tea and the radio', { time: '08:30', via: [[20.4, 11.0], [15.4, 9.4], [15.4, 8.4], [18.6, 7.2], [18.6, 6]] }),
      stop([31.4, 4.4], 'Watering in the winter garden', { time: '09:15', via: [[23.6, 3.2], [24.4, 3.2], [30, 3.6]] }),
      stop([29.6, 12.4], 'Sowing lettuce at standing height', { time: '10:00', via: [[31.8, 7.2]] }),
      stop([6.0, 12.0], 'The afternoon in the library', { time: '14:00', via: [[27.4, 7.2], [24.4, 7.8], [8.0, 7.2], [7.8, 8.4]] }),
      stop([1.2, 7.2], 'Down to the reading room for the evening talk', { time: '18:45', via: [[7.8, 8.4], [5.0, 7.2]] }),
    ])],
  });
})();


// ================================================================ THE BUILDING
// A cruciform tower. A 28.8 m square hub (lifts, stairs, landing rooms) with four wings of 14.4 x 33.6 m, one home per wing.
// Global frame: the centre is (48, 48); the hub is 33.6..62.4; the wings run to 0 and 96.
// Below level 6 the plate fattens into a podium: a 48 m square (24..72) with the wing ends standing out of it as four 24 m "stubs".
// Rects are written as boxes [x, y, w, h] and turned into polygons by B().
const B = (b) => rect(b[0], b[1], b[2], b[3]);
const towerPlate = [[40.8, 0], [55.2, 0], [55.2, 33.6], [62.4, 33.6], [62.4, 40.8], [96, 40.8], [96, 55.2], [62.4, 55.2], [62.4, 62.4], [55.2, 62.4], [55.2, 96], [40.8, 96], [40.8, 62.4], [33.6, 62.4], [33.6, 55.2], [0, 55.2], [0, 40.8], [33.6, 40.8], [33.6, 33.6], [40.8, 33.6]];
const podiumPlate = [[40.8, 0], [55.2, 0], [55.2, 24], [72, 24], [72, 40.8], [96, 40.8], [96, 55.2], [72, 55.2], [72, 72], [55.2, 72], [55.2, 96], [40.8, 96], [40.8, 72], [24, 72], [24, 55.2], [0, 55.2], [0, 40.8], [24, 40.8], [24, 24], [40.8, 24]];

// a box turned k quarter-turns clockwise about the centre: the north side becomes east, south, west
const turn = ([x, y, w, h], k) => { for (let i = 0; i < k; i++) [x, y, w, h] = [96 - y - h, x, h, w]; return [x, y, w, h]; };
const turnPt = ([x, y], k) => { for (let i = 0; i < k; i++) [x, y] = [96 - y, x]; return [x, y]; };
const SIDES = ['n', 'e', 's', 'w'];

/** Furniture placed in a box by fractions: put(box, kind, 0..1 across, 0..1 down, { rot, w, d, m: margin }). */
function put(b, kind, fx = 0.5, fy = 0.5, o = {}) {
  const lib = FURNITURE[kind] || { w: 1, d: 1 };
  const w = o.w ?? lib.w, d = o.d ?? lib.d, r = (((o.rot || 0) % 360) + 360) % 360;
  const [fw, fh] = r === 90 || r === 270 ? [d, w] : [w, d];
  const m = o.m ?? 0.4;
  const rest = { ...o }; delete rest.m;
  return f(kind, b[0] + m + fx * (b[2] - 2 * m - fw), b[1] + m + fy * (b[3] - 2 * m - fh), rest);
}
/** A grid of one kind filling a box: fill(box, 'table.rest4', { dx, dy, m, rot }) */
function fill(b, kind, { dx, dy, m = 0.6, rot = 0, w, d, skip } = {}) {
  const lib = FURNITURE[kind];
  const kw = w ?? lib.w, kd = d ?? lib.d;
  const [fw, fh] = rot === 90 || rot === 270 ? [kd, kw] : [kw, kd];
  dx = dx ?? fw + 0.9; dy = dy ?? fh + 0.9;
  const nx = Math.max(1, Math.floor((b[2] - 2 * m - fw) / dx) + 1), ny = Math.max(1, Math.floor((b[3] - 2 * m - fh) / dy) + 1);
  const ox = b[0] + (b[2] - ((nx - 1) * dx + fw)) / 2, oy = b[1] + (b[3] - ((ny - 1) * dy + fh)) / 2;
  const out = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (skip && skip(i, j, nx, ny)) continue; const o = { rot }; if (w != null) o.w = w; if (d != null) o.d = d; out.push(f(kind, ox + i * dx, oy + j * dy, o)); }
  return out;
}
/** Evenly spaced windows along a facade: wins('rn', 'N', [x0, x1], y, n, w) for N and S; for E and W the range is in y and the fixed value is x. */
function wins(id, edge, [a, b], fixed, n, w = 2.4, kind) {
  const out = [];
  for (let i = 0; i < n; i++) { const t = a + ((i + 0.5) / n) * (b - a); out.push(win(id, edge, { w, at: edge === 'N' || edge === 'S' ? [t, fixed] : [fixed, t], ...(kind ? { kind } : {}) })); }
  return out;
}

// ---------------------------------------------------------------- cores
// The hub core block is 14.4 m square: a 4.8 m lift lobby down the middle, stairs at opposite corners, four passenger cars and a through-car goods lift.
const cores = [
  core('s1', 'stair', rect(40.8, 40.8, 4.8, 5.4), { name: 'Stair 1' }),
  core('lw', 'lift', rect(40.8, 46.2, 4.8, 4.8), { name: 'Lifts', cars: 2 }),
  core('g', 'lift', rect(40.8, 51, 4.8, 4.2), { name: 'Goods lift', cars: 1 }),
  core('re', 'riser', rect(50.4, 40.8, 4.8, 1.8), { name: 'Riser' }),
  core('le', 'lift', rect(50.4, 42.6, 4.8, 4.8), { name: 'Lifts', cars: 2 }),
  core('s2', 'stair', rect(50.4, 47.4, 4.8, 5.4), { name: 'Stair 2' }),
  core('rw', 'riser', rect(50.4, 52.8, 4.8, 2.4), { name: 'Riser' }),
  // podium only: a service corner (north-west) and a public corner (south-east), diagonal from each other so the two never cross
  core('p1', 'stair', rect(24, 24, 4.8, 5.4), { name: 'Back stair', levels: [0, 5] }),
  core('sl', 'lift', rect(24, 29.4, 4.8, 4.2), { name: 'Scenery lift', cars: 1, levels: [0, 5] }),
  core('pl', 'lift', rect(67.2, 62.4, 4.8, 4.2), { name: 'Public lifts', cars: 2, levels: [0, 5] }),
  core('p2', 'stair', rect(67.2, 66.6, 4.8, 5.4), { name: 'Grand stair', levels: [0, 5] }),
];
const STRIP = { n: [40.8, 33.6, 14.4, 7.2], s: [40.8, 55.2, 14.4, 7.2], w: [33.6, 40.8, 7.2, 14.4], e: [55.2, 40.8, 7.2, 14.4], mid: [45.6, 40.8, 4.8, 14.4] };
const CORNER = { nw: [33.6, 33.6, 7.2, 7.2], ne: [55.2, 33.6, 7.2, 7.2], sw: [33.6, 55.2, 7.2, 7.2], se: [55.2, 55.2, 7.2, 7.2] };
const NWLAND = [28.8, 24, 4.8, 9.6], SELAND = [62.4, 62.4, 4.8, 9.6];
/** Doors from the hub circulation `id` to the core. `wid` is the space on the west side of the goods lift (default the same). */
const coreDoors = (id, wid = id) => [
  door(id, 's1', { w: 1.0, at: [43.2, 40.8], into: 's1' }), door(id, 's2', { w: 1.0, at: [50.4, 50.1], into: 's2' }),
  door(id, 'lw', { kind: 'sliding', w: 1.1, at: [45.6, 47.4] }), door(id, 'lw', { kind: 'sliding', w: 1.1, at: [45.6, 49.8] }),
  door(id, 'le', { kind: 'sliding', w: 1.1, at: [50.4, 43.8] }), door(id, 'le', { kind: 'sliding', w: 1.1, at: [50.4, 46.2] }),
  door(id, 'g', { kind: 'sliding', w: 1.5, at: [45.6, 53.1] }), ...(wid ? [door(wid, 'g', { kind: 'sliding', w: 1.5, at: [40.8, 53.1] })] : []),
];
const podiumCoreDoors = (nw = 'back', se = 'foyer') => [
  door(nw, 'p1', { w: 1.0, at: [28.8, 26.7], into: 'p1' }), door(nw, 'sl', { kind: 'sliding', w: 2.4, at: [28.8, 31.5] }),
  door(se, 'pl', { kind: 'sliding', w: 1.1, at: [67.2, 63.4] }), door(se, 'pl', { kind: 'sliding', w: 1.1, at: [67.2, 65.5] }), door(se, 'p2', { w: 1.2, at: [67.2, 69.3], into: 'p2' }),
];

// ---------------------------------------------------------------- the tower hub (levels 6 and up)
// Four forecourts, one in front of each front door; two corner landing rooms; one open-air corner porch; one corner store.
function towerHub({ ne, sw, se, nw, furniture = [], porch = true } = {}) {
  ne = ne || { name: 'Morning room', note: 'Kettle, papers, east sun', host: 'The four neighbours' };
  sw = sw || { name: 'Evening room', note: 'A piano and the sunset', host: 'The four neighbours' };
  se = se || { name: 'Landing porch', note: 'Open to the air: herbs, a bench' };
  nw = nw || { name: 'Floor store', note: 'Bikes, parcels, recycling' };
  return {
    spaces: [
      space('landing', 'gallery', [B(STRIP.n), B(STRIP.s), B(STRIP.w), B(STRIP.e), B(STRIP.mid)], { name: 'Landing and forecourts' }),
      space('ne', 'landing', B(CORNER.ne), ne), space('sw', 'landing', B(CORNER.sw), sw),
      porch ? space('porch', 'skypark', B(CORNER.se), { ...se, planting: 0.25 }) : space('porch', 'landing', B(CORNER.se), se),
      space('floorstore', 'store', B(CORNER.nw), nw),
    ],
    doors: [
      ...coreDoors('landing'),
      door('landing', 'ne', { kind: 'opening', w: 3.6, at: [55.2, 37.2] }), door('landing', 'ne', { kind: 'opening', w: 3.6, at: [58.8, 40.8] }),
      door('landing', 'sw', { kind: 'opening', w: 3.6, at: [40.8, 58.8] }), door('landing', 'sw', { kind: 'opening', w: 3.6, at: [37.2, 55.2] }),
      door('landing', 'porch', { kind: 'glazed', w: 3.0, at: [55.2, 58.8] }), door('landing', 'porch', { kind: 'glazed', w: 3.0, at: [58.8, 55.2] }),
      door('landing', 'floorstore', { kind: 'double', w: 1.6, at: [40.8, 37.2], into: 'floorstore' }), door('landing', 'floorstore', { w: 1.0, at: [37.2, 40.8], into: 'floorstore' }),
    ],
    windows: [
      win('ne', 'N', { w: 5.4 }), win('ne', 'E', { w: 5.4 }), win('sw', 'S', { w: 5.4 }), win('sw', 'W', { w: 5.4 }),
      win('floorstore', 'N', { w: 1.2, kind: 'high' }), win('floorstore', 'W', { w: 1.2, kind: 'high' }),
    ],
    furniture: [
      // floor store: bikes, parcel shelves, recycling
      f('bikerack', 34.0, 34.0), against(B(CORNER.nw), 'W', 'locker', 3.2, { w: 3.4 }), against(B(CORNER.nw), 'N', 'shelves', 3.0, { w: 2.6 }),
      // lift lobby
      f('bench', 47.2, 54.5, { rot: 180 }), f('plant', 45.8, 41.0), f('plant', 49.7, 54.5),
      ...furniture,
    ],
  };
}
/** What stands in front of a front door: a doormat, a bench, a boot shelf, plants, somewhere to lean a bike. Written for the north wing and turned for the others. */
const turnItem = (kind, x, y, k, o = {}) => {
  const lib = FURNITURE[kind], w = o.w ?? lib.w, d = o.d ?? lib.d, r = o.rot || 0;
  const [fw, fh] = r === 90 || r === 270 ? [d, w] : [w, d];
  const b = turn([x, y, fw, fh], k);
  return f(kind, b[0], b[1], { ...o, rot: (r + 90 * k) % 360 });
};
const forecourt = (k) => [
  turnItem('rug', 46.9, 33.9, k, { w: 3.2, d: 1.8 }), turnItem('bench', 42.0, 33.75, k), turnItem('bootbench', 44.0, 33.75, k, { w: 1.6 }), turnItem('plant', 41.1, 33.8, k),
  turnItem('plant', 51.3, 33.8, k), turnItem('bike', 52.6, 33.9, k), turnItem('table.side', 53.6, 33.8, k), turnItem('plant', 54.4, 33.8, k),
];
const forecourts = () => [0, 1, 2, 3].flatMap(forecourt);

const morningRoom = () => [put(CORNER.ne, 'table.round', 0.85, 0.15), against(B(CORNER.ne), 'W', 'counter', 0.3, { w: 1.6 }), against(B(CORNER.ne), 'W', 'sink', 0.5), f('armchair', 56.0, 38.9, { rot: 200 }), f('armchair', 57.6, 39.3, { rot: 170 }), f('table.side', 57.0, 38.4), against(B(CORNER.ne), 'S', 'bookshelf', 4.6, { w: 2.2 }), f('plant', 61.6, 39.8)];
const eveningRoom = () => [f('piano.upright', 33.7, 55.6, { rot: 270 }), f('sofa.3', 36.2, 60.9, { rot: 180 }), f('sofa.2', 34.4, 58.9, { rot: 270 }), f('table.coffee', 36.6, 59.6), f('armchair', 39.2, 59.4, { rot: 100 }), against(B(CORNER.sw), 'N', 'bookshelf', 0.3, { w: 2.4 }), f('plant', 33.9, 61.6)];
const landingPorch = () => [f('bench.park', 56.2, 61.4, { rot: 180 }), f('herbbed.high', 61.3, 56.0), f('herbbed.high', 61.3, 58.8), f('tree.small', 59.0, 59.2), f('table.cafe', 56.0, 56.2), f('planter', 58.2, 61.7, { w: 2.6 })];

// ---------------------------------------------------------------- dwelling floors: three neighbourhoods of forty homes
// One of each loft per floor; the wings swap between neighbourhoods so every type is built facing every way.
const WING = { e: (u) => place(u, { at: [62.4, 40.8], label: `${u} east` }), w: (u) => place(u, { at: [0, 40.8], mirror: 'x', label: `${u} west` }), n: (u) => place(u, { at: [40.8, 0], rot: 270, label: `${u} north` }), s: (u) => place(u, { at: [40.8, 62.4], rot: 90, label: `${u} south` }) };
function dwellingFloor(id, name, levels, mix, description) {
  const hub = towerHub();
  return floor({
    id, name, levels, height: 3.6, description,
    units: [WING.n(mix.n), WING.e(mix.e), WING.s(mix.s), WING.w(mix.w)],
    spaces: hub.spaces, doors: hub.doors, windows: hub.windows,
    furniture: [...hub.furniture, ...forecourts(), ...morningRoom(), ...eveningRoom(), ...landingPorch()],
    notes: [note('Four front doors to a landing', [48, 36.4])],
  });
}
const homesLow = dwellingFloor('homes-low', 'Homes: lower neighbourhood', [7, 16], { n: 'C', e: 'A', s: 'D', w: 'B' }, 'Levels 7 to 16, forty homes. Four lofts to a floor, one to a wing, each open to the air on three sides. The lift opens onto a lobby with a forecourt in front of every front door, a morning room, an evening room and an open porch at the corners.');
const homesMid = dwellingFloor('homes-mid', 'Homes: middle neighbourhood', [18, 27], { n: 'B', e: 'D', s: 'A', w: 'C' }, 'Levels 18 to 27, forty homes, between the bath house below and the sky garden above. The same four lofts, turned one wing round.');
const homesHigh = dwellingFloor('homes-high', 'Homes: upper neighbourhood', [29, 38], { n: 'A', e: 'C', s: 'B', w: 'D' }, 'Levels 29 to 38, forty homes under the roof garden.');

// ---------------------------------------------------------------- the immersive theatre (levels 2 to 4)
// Each side of the podium is one "quarter" of the warren. In the north frame its slots are:
//   T  the tip room (14.4 x 7.2)          L1 L2 / R1 R2  four side rooms (6.0 x 8.4) either side of a hidden passage
//   BIG  the outer stub as one hall (14.4 x 15.6, replaces T, L1, R1); VOID: the same, open to the hall below
//   BL BR  two band rooms (13.2 x 9.6) either side of the passage, or BM, the band as one long room (28.8 x 9.6)
//   P  the performers' passage, 2.4 m wide, running from the hub out along the stub behind the rooms
// Audience doors are open archways; performers' doors are narrow sliding panels (drawn as sliding doors) off P and off the backstage rooms in the hub.
const SLOT = {
  T: [40.8, 0, 14.4, 7.2], L1: [40.8, 7.2, 6, 8.4], L2: [40.8, 15.6, 6, 8.4], R1: [49.2, 7.2, 6, 8.4], R2: [49.2, 15.6, 6, 8.4],
  BIG: [40.8, 0, 14.4, 15.6], BL: [33.6, 24, 13.2, 9.6], BR: [49.2, 24, 13.2, 9.6], BM: [33.6, 24, 28.8, 9.6],
};
const HUBROOM = { n: [33.6, 33.6, 24, 4.8], e: [57.6, 33.6, 4.8, 24], s: [38.4, 57.6, 24, 4.8], w: [33.6, 38.4, 4.8, 24] };
const RING = [[38.4, 38.4, 19.2, 2.4], [38.4, 55.2, 19.2, 2.4], [38.4, 40.8, 2.4, 14.4], [55.2, 40.8, 2.4, 14.4], STRIP.mid];
const KNE = [62.4, 24, 9.6, 9.6], KSW = [24, 62.4, 9.6, 9.6];
const hidden = (a, b, o = {}) => door(a, b, { kind: 'sliding', w: 0.8, ...o });
const arch = (a, b, o = {}) => door(a, b, { kind: 'opening', w: 1.4, ...o });

/** Dress a room: kit is a list of [kind, fx, fy, opts] placed by fractions of the room box. */
const dress = (box, kit = []) => kit.map(([kind, fx, fy, o]) => put(box, kind, fx, fy, o));

function theatreFloor({ id, name, levels, height = 4.8, description, sides, corners, back, land, notes = [], extra = {} }) {
  const spaces = [], doors = [], furniture = [];
  const room = (rid, box, def, type = 'theatre') => {
    const [nm, nt, kit, o = {}] = def;
    spaces.push(space(rid, o.type || type, B(box), { name: nm, note: nt, ...(o.host ? { host: o.host } : {}) }));
    furniture.push(dress(box, kit));
  };
  SIDES.forEach((sd, k) => {
    const S = sides[sd], id2 = (slot) => sd + slot, bx = (slot) => turn(SLOT[slot], k);
    const merged = S.band === 'merged';
    // the stub
    const outer = S.mode === 'big' || S.mode === 'void';
    if (S.mode === 'big') room(id2('BIG'), bx('BIG'), S.rooms.BIG);
    else if (S.mode === 'void') spaces.push(space(id2('VOID'), 'void', B(bx('BIG')), { name: S.rooms.VOID[0], note: S.rooms.VOID[1] }));
    else { room(id2('T'), bx('T'), S.rooms.T); room(id2('L1'), bx('L1'), S.rooms.L1); room(id2('R1'), bx('R1'), S.rooms.R1); }
    room(id2('L2'), bx('L2'), S.rooms.L2); room(id2('R2'), bx('R2'), S.rooms.R2);
    // the band
    if (merged) room(id2('BM'), bx('BM'), S.rooms.BM); else { room(id2('BL'), bx('BL'), S.rooms.BL); room(id2('BR'), bx('BR'), S.rooms.BR); }
    // the hidden passage
    const py = outer ? 15.6 : 7.2, pEnd = merged ? 24 : 33.6;
    spaces.push(space(id2('P'), 'corridor', B(turn([46.8, py, 2.4, pEnd - py], k)), { name: 'Performers’ passage', note: 'Hidden behind the sets', label: sd === 'n' ? undefined : false }));
    // audience doors
    const bandL = merged ? 'BM' : 'BL', bandR = merged ? 'BM' : 'BR';
    const pt = (x, y) => turnPt([x, y], k);
    if (S.mode === 'big') { doors.push(arch(id2('BIG'), id2('L2'), { at: pt(43.8, 15.6) }), arch(id2('BIG'), id2('R2'), { at: pt(52.2, 15.6) }), hidden(id2('P'), id2('BIG'), { at: pt(48, 15.6) })); }
    else if (S.mode === 'void') { /* the two boxes look down into the hall below over a balustrade */ }
    else {
      doors.push(arch(id2('T'), id2('L1'), { at: pt(43.8, 7.2) }), arch(id2('T'), id2('R1'), { at: pt(52.2, 7.2) }), arch(id2('L1'), id2('L2'), { at: pt(43.8, 15.6) }), arch(id2('R1'), id2('R2'), { at: pt(52.2, 15.6) }));
      doors.push(hidden(id2('P'), id2('T'), { at: pt(48, 7.2) }), hidden(id2('P'), id2('L1'), { at: pt(46.8, 12.6) }), hidden(id2('P'), id2('R1'), { at: pt(49.2, 10.2) }));
    }
    doors.push(arch(id2('L2'), id2(bandL), { at: pt(43.8, 24) }), arch(id2('R2'), id2(bandR), { at: pt(52.2, 24) }));
    doors.push(hidden(id2('P'), id2('L2'), { at: pt(46.8, 18.6) }), hidden(id2('P'), id2('R2'), { at: pt(49.2, 21.6) }));
    // backstage: the hub room on this side
    const hub = 'back-' + sd;
    if (merged) { doors.push(hidden(id2('P'), id2('BM'), { at: pt(48, 24) }), hidden(hub, id2('BM'), { at: pt(48, 33.6), w: 1.2 })); }
    else { doors.push(hidden(hub, id2('P'), { at: pt(48, 33.6), w: 1.2 }), hidden(id2('P'), id2('BL'), { at: pt(46.8, 28.8) }), hidden(id2('P'), id2('BR'), { at: pt(49.2, 28.8) })); }
  });
  // corners and landings
  const band = (sd, slot) => sd + (sides[sd].band === 'merged' ? 'BM' : slot);
  room('kne', KNE, corners.ne); room('ksw', KSW, corners.sw);
  doors.push(arch(band('n', 'BR'), 'kne', { at: [62.4, 28.8] }), arch(band('e', 'BL'), 'kne', { at: [67.2, 33.6] }), arch(band('s', 'BR'), 'ksw', { at: [33.6, 67.2] }), arch(band('w', 'BL'), 'ksw', { at: [28.8, 62.4] }));
  spaces.push(space('back', 'corridor', B(NWLAND), { name: land.nw[0], note: land.nw[1] }), space('foyer', 'lobby', B(SELAND), { name: land.se[0], note: land.se[1] }));
  doors.push(arch(band('n', 'BL'), 'back', { at: [33.6, 28.8], w: 1.2 }), arch(band('w', 'BR'), 'back', { at: [31.2, 33.6], w: 1.2 }));
  doors.push(door(band('s', 'BL'), 'foyer', { kind: 'double', w: 1.8, at: [62.4, 67.2], into: band('s', 'BL') }), door(band('e', 'BR'), 'foyer', { kind: 'double', w: 1.8, at: [64.8, 62.4], into: band('e', 'BR') }));
  doors.push(...podiumCoreDoors('back', 'foyer'));
  // the hub is backstage: four rooms round a ring corridor
  spaces.push(space('ring', 'corridor', RING.map(B), { name: 'Backstage ring', note: 'Residents arrive by lift, already in costume or not' }));
  SIDES.forEach((sd) => {
    const [nm, nt, kit, o = {}] = back[sd];
    spaces.push(space('back-' + sd, o.type || 'lounge', B(HUBROOM[sd]), { name: nm, note: nt, ...(o.host ? { host: o.host } : {}) }));
    furniture.push(dress(HUBROOM[sd], kit));
  });
  doors.push(...coreDoors('ring', 'ring'),
    door('ring', 'back-n', { w: 1.0, at: [44, 38.4], into: 'back-n' }), door('ring', 'back-n', { w: 1.0, at: [52, 38.4], into: 'back-n' }),
    door('ring', 'back-s', { w: 1.0, at: [44, 57.6], into: 'back-s' }), door('ring', 'back-s', { w: 1.0, at: [52, 57.6], into: 'back-s' }),
    door('ring', 'back-w', { w: 1.0, at: [38.4, 44], into: 'back-w' }), door('ring', 'back-w', { w: 1.0, at: [38.4, 52], into: 'back-w' }),
    door('ring', 'back-e', { w: 1.0, at: [57.6, 44], into: 'back-e' }), door('ring', 'back-e', { w: 1.0, at: [57.6, 52], into: 'back-e' }));
  return floor({ id, name, levels, height, plate: podiumPlate, description, spaces: [...spaces, ...(extra.spaces || [])], doors: [...doors, ...(extra.doors || [])], furniture: [furniture, extra.furniture || []], notes });
}

// set dressing shorthands
const flat = (fx, fy, rot = 0, w = 2.4) => ['set.flat', fx, fy, { rot, w }];
const tomb = (fx, fy, rot = 0) => ['set.flat', fx, fy, { rot, w: 0.7, d: 0.2 }];
const tree = (fx, fy) => ['tree', fx, fy, {}], sapling = (fx, fy) => ['tree.small', fx, fy, {}];
const chairAt = (fx, fy, rot = 0) => ['armchair', fx, fy, { rot }];
const hospitalBeds = [0, 1, 2, 3].flatMap((i) => [['bed.single', 0.04 + i * 0.3, 0, {}], ['bed.single', 0.04 + i * 0.3, 1, { rot: 180 }]]);
const shopKit = (extra = []) => [['counter', 0.5, 0.25, { w: 3.0 }], ['shelves', 0.5, 0, { w: 3.6 }], ['shelves', 0, 0.6, { rot: 270, w: 3.0 }], ...extra];
const backstage = {
  green: ['Green room', 'Tea urn, sofas, the call board', [['sofa.3', 0.05, 0.1, {}], ['sofa.3', 0.3, 0.9, { rot: 180 }], ['table.coffee', 0.18, 0.5, {}], ['table.dining8', 0.62, 0.5, {}], ['counter', 0.98, 0, { w: 3.0 }], ['sink', 0.95, 0, {}], ['mailboxes', 0.45, 0, {}]], { type: 'lounge', host: 'The company' }],
  dressing: ['Dressing rooms', 'Mirrors, rails, a shower', [['mirrorwall', 1, 0.05, { rot: 90, w: 5.0 }], ['mirrorwall', 1, 0.6, { rot: 90, w: 5.0 }], ['wardrobe', 0, 0.1, { rot: 270, w: 4.0 }], ['wardrobe', 0, 0.55, { rot: 270, w: 4.0 }], ['bench', 0.5, 0.3, { rot: 90 }], ['bench', 0.5, 0.75, { rot: 90 }], ['shower', 0, 1, {}], ['shower', 0.35, 1, {}], ['basin.double', 0.9, 1, { rot: 180 }]], { type: 'dressing' }],
  stage: ['Stage management', 'Cue lights, sound desk, the show clock', [['desk', 0.04, 0.9, { rot: 180 }], ['desk', 0.2, 0.9, { rot: 180 }], ['desk', 0.36, 0.9, { rot: 180 }], ['screen', 0.2, 0, {}], ['shelves', 0.7, 0, { w: 3.6 }], ['table.dining6', 0.85, 0.7, {}], ['printer', 0.98, 0.1, {}]], { type: 'cowork', host: 'The stage managers' }],
  props: ['Prop tables and quick change', 'Every prop has its outline taped on the table', [['workbench', 0, 0.04, { rot: 270, w: 4.2 }], ['workbench', 0, 0.36, { rot: 270, w: 4.2 }], ['shelves', 1, 0.1, { rot: 90, w: 5.0 }], ['wardrobe', 0, 0.72, { rot: 270, w: 3.6 }], ['mirrorwall', 1, 0.7, { rot: 90, w: 3.0 }], ['shelves', 0.5, 1, { rot: 180, w: 3.0 }]], { type: 'makerspace' }],
};

// ---- level 2: the Hotel. The audience arrive at the Lantern Bar, are given a mask, and are let into the hotel.
const theatre2 = theatreFloor({
  id: 'theatre-hotel', name: 'Theatre 1: the Hotel', levels: 2, height: 5.4,
  description: 'The lowest of three theatre floors, and the way in. The public come up the grand stair to a cloakroom and the Lantern Bar; from there they are let, masked, into a 1930s seaside hotel of 26 rooms. Performers cross behind the walls in passages that all lead back to the hub, which on these floors is backstage.',
  sides: {
    n: { mode: 'big', band: 'split', rooms: {
      BIG: ['Ballroom', 'Double height; the whole company dances here at 9 and at 11', [['stage', 0.5, 0, { w: 8.0, d: 3.2 }], ['piano.grand', 0.12, 0.06, {}], ['drums', 0.85, 0.05, {}], ['set.table', 0.03, 0.55, {}], ['set.table', 0.03, 0.85, {}], ['set.table', 0.97, 0.55, {}], ['set.table', 0.97, 0.85, {}], ['set.table', 0.3, 0.98, {}], ['set.table', 0.7, 0.98, {}]]],
      L2: ['Cloak corridor', 'Coats nobody collected', [['coats', 0, 0.1, { rot: 270, w: 3.0 }], ['coats', 0, 0.8, { rot: 270, w: 3.0 }], ['bench', 1, 0.5, { rot: 90 }], flat(0.6, 0.02)]],
      R2: ['Manager’s office', 'A safe, a ledger, a locked drawer', [['desk', 0.7, 0.25, { rot: 90 }], ['bookshelf', 1, 0.8, { rot: 90, w: 3.0 }], chairAt(0.2, 0.3, 120), ['cupboard', 0.2, 1, { rot: 180 }], ['table.side', 0.9, 0.02, {}]]],
      BL: ['Hotel dining room', 'Twelve tables laid, soup going cold', [...[0, 1, 2, 3].flatMap((i) => [['set.table', 0.03 + i * 0.3, 0.1, {}], ['set.table', 0.03 + i * 0.3, 0.9, {}]]), ['cupboard', 0.5, 0.5, { w: 2.4 }]]],
      BR: ['Honeymoon suite', 'Room 7: a four-poster and a packed trunk', [['set.bed', 0.5, 0.05, { w: 2.0 }], ['wardrobe', 0, 0.3, { rot: 270, w: 2.4 }], ['bath', 0.95, 0.1, {}], ['sofa.2', 0.3, 0.95, { rot: 180 }], ['table.coffee', 0.32, 0.6, {}], ['toybox', 0.7, 0.9, { rot: 180 }], flat(0.75, 0.5, 90)]],
    } },
    e: { mode: 'full', band: 'merged', rooms: {
      BM: ['The Lantern Bar', 'The way in and the way out: a jazz trio, masks handed over the counter', [['stage', 0.5, 0, { w: 6.0, d: 2.6 }], ['piano.upright', 0.2, 0.01, {}], ['drums', 0.85, 0.02, {}], ['bar.counter', 0, 0.55, { rot: 270, w: 8.4 }], ...[0, 1, 2, 3, 4, 5].map((i) => ['table.cafe', 1, 0.22 + i * 0.115, { rot: 90 }]), ...[0, 1, 2].map((i) => ['table.round', 0.55, 0.2 + i * 0.2, { w: 1.6, d: 1.6 }]), ['sofa.2', 0.02, 0.2, { rot: 270 }], ['sofa.2', 0.5, 0.86, { rot: 0 }], ['table.coffee', 0.5, 0.91, {}]], { type: 'bar', host: 'The bar rota; residents drink free' }],
      T: ['Palm court', 'Wicker chairs, a dry fountain, a string quartet’s empty stands', [['fountain', 0.5, 0.5, {}], ['tree.small', 0.05, 0.05, {}], ['tree.small', 0.05, 0.95, {}], ['tree.small', 0.95, 0.05, {}], ['tree.small', 0.95, 0.95, {}], chairAt(0.2, 0.3, 100), chairAt(0.2, 0.62, 80), ['chair', 0.85, 0.35, { rot: 250 }], ['chair', 0.85, 0.5, { rot: 270 }], ['chair', 0.85, 0.65, { rot: 290 }]]],
      L1: ['Telephone exchange', 'One line still rings', [['desk', 0.1, 0, {}], ['desk', 0.9, 0, {}], ['shelves', 0.5, 1, { rot: 180, w: 4.0 }], ['stool', 0.5, 0.5, {}]]],
      L2: ['Hotel reception', 'A bell, a key rack, a register open at tonight', [['reception', 0.5, 0.25, { w: 3.6 }], ['mailboxes', 0.5, 0, { w: 4.2 }], ['sofa.2', 0.1, 1, { rot: 180 }], ['plant', 0.98, 0.98, {}], ['pram', 0.9, 0.6, {}]]],
      R1: ['Room 11', 'Twin beds, one slept in', [['bed.single', 0.1, 0, {}], ['bed.single', 0.45, 0, {}], ['wardrobe', 1, 0.2, { rot: 90 }], ['desk', 0.8, 1, { rot: 180 }], ['basin', 0, 0.9, { rot: 270 }]]],
      R2: ['Lift lobby and luggage room', 'A cage lift that goes nowhere', [flat(0.5, 0.02, 0, 3.0), ['set.door', 0.5, 0.12, {}], ['toybox', 0.05, 0.7, {}], ['toybox', 0.05, 0.9, {}], ['cupboard', 0.95, 0.8, { rot: 90 }], ['bench', 0.5, 1, { rot: 180 }]]],
    } },
    s: { mode: 'full', band: 'split', rooms: {
      BL: ['Cloakroom and mask room', 'Coats and phones in, masks out', [['reception', 0.9, 0.5, { rot: 90, w: 4.2 }], ['coats', 0.1, 0, { w: 4.0 }], ['coats', 0.6, 0, { w: 4.0 }], ['locker', 0.1, 1, { rot: 180, w: 4.0 }], ['locker', 0.6, 1, { rot: 180, w: 4.0 }], ['bench', 0.3, 0.5, {}]], { type: 'lounge', host: 'Front of house' }],
      BR: ['Barber shop', 'Three chairs, hot towels, a razor on the strop', [['mirrorwall', 0.5, 0, { w: 6.0 }], chairAt(0.2, 0.25, 180), chairAt(0.5, 0.25, 180), chairAt(0.8, 0.25, 180), ['basin', 0.05, 1, { rot: 180 }], ['basin', 0.25, 1, { rot: 180 }], ['bench', 0.9, 1, { rot: 180 }], ['cupboard', 1, 0.5, { rot: 90 }]]],
      T: ['Hotel conservatory', 'Ferns, a birdcage, rain on the glass', [tree(0.1, 0.5), sapling(0.4, 0.1), sapling(0.65, 0.9), tree(0.92, 0.4), ['bench.park', 0.5, 0.5, {}], ['planter', 0.3, 1, { rot: 180, w: 3.0 }], ['planter', 0.75, 0, { w: 3.0 }], ['rocker', 0.55, 0.15, { rot: 200 }]]],
      L1: ['Room 3', 'A suitcase of sand', [['set.bed', 0.5, 0, {}], ['wardrobe', 0, 0.8, { rot: 270 }], ['desk', 1, 0.9, { rot: 90 }], ['sandpit', 0.5, 0.95, { w: 1.6, d: 1.2 }]]],
      L2: ['Room 4', 'Letters pinned to every wall', [['bed.double', 0.1, 0, {}], ['desk', 0.9, 0.5, { rot: 90 }], ['shelves', 0.5, 1, { rot: 180, w: 3.6 }], chairAt(0.2, 0.75, 30)]],
      R1: ['Bathroom at the end of the corridor', 'A bath full to the brim', [['bath', 0.5, 0.4, { w: 0.9, d: 1.9 }], ['basin', 0.1, 0, {}], ['basin', 0.4, 0, {}], ['wc', 1, 0.1, { rot: 90 }], ['mirrorwall', 0, 0.8, { rot: 270, w: 2.4 }]]],
      R2: ['Linen room', 'Sheets to the ceiling; someone hides here', [['shelves', 0, 0.1, { rot: 270, w: 3.2 }], ['shelves', 0, 0.9, { rot: 270, w: 3.2 }], ['shelves', 1, 0.5, { rot: 90, w: 5.0 }], ['washer', 0.4, 0, {}], ['washer', 0.6, 0, {}], ['airer', 0.5, 0.6, {}]]],
    } },
    w: { mode: 'full', band: 'split', rooms: {
      BL: ['Hotel kitchen', 'Copper pans, a cake nobody may eat', [['counter', 0, 0.1, { rot: 270, w: 6.0 }], ['range', 0, 0.9, { rot: 270 }], ['island', 0.55, 0.3, { w: 3.0 }], ['island', 0.55, 0.7, { w: 3.0 }], ['shelves', 1, 0.3, { rot: 90, w: 4.0 }], ['fridge', 1, 0.95, { rot: 90 }], ['sink', 0.02, 0.2, { rot: 270 }]]],
      BR: ['Hotel laundry', 'Steam, mangles, a line of white shirts', [['washer', 0.05, 0, {}], ['washer', 0.2, 0, {}], ['washer', 0.35, 0, {}], ['airer', 0.3, 0.4, {}], ['airer', 0.3, 0.6, {}], ['airer', 0.7, 0.4, {}], ['airer', 0.7, 0.6, {}], ['sink.utility', 0.9, 0, {}], ['workbench', 0.5, 1, { rot: 180, w: 4.0 }]]],
      T: ['Boiler room', 'Heat, pipes and a camp bed', [['kiln', 0.1, 0.15, { w: 1.6, d: 1.6 }], ['kiln', 0.1, 0.85, { w: 1.6, d: 1.6 }], ['raintank', 0.6, 0.1, {}], ['raintank', 0.6, 0.9, {}], ['bed.single', 0.95, 0.5, { rot: 90 }], ['workbench', 0.35, 0.5, { rot: 90 }]]],
      L1: ['Housekeeper’s room', 'Every key in the hotel', [['desk', 0.5, 0, {}], ['mailboxes', 0, 0.5, { rot: 270, w: 3.0 }], ['bed.single', 0.95, 0.9, {}], chairAt(0.2, 0.9, 20)]],
      L2: ['Staff dormitory', 'Six narrow beds', [['bed.bunk', 0.05, 0, {}], ['bed.bunk', 0.5, 0, {}], ['bed.bunk', 0.95, 0, {}], ['locker', 0.5, 1, { rot: 180, w: 4.0 }]]],
      R1: ['Wine cellar', 'Racks, candle stubs, a card game', [['shelves', 0.5, 0, { w: 6.0 }], ['shelves', 0.5, 1, { rot: 180, w: 6.0 }], ['set.table', 0.5, 0.5, {}]]],
      R2: ['Porter’s lodge', 'A stove and tomorrow’s shoes', [['stove', 0, 0.5, { rot: 270 }], chairAt(0.25, 0.5, 270), ['bootbench', 0.6, 0, { w: 3.0 }], ['bootbench', 0.6, 1, { rot: 180, w: 3.0 }], ['desk', 1, 0.5, { rot: 90 }]]],
    } },
  },
  corners: {
    ne: ['Card room', 'A hand of whist left face down', [['set.table', 0.2, 0.25, {}], ['set.table', 0.8, 0.25, {}], ['set.table', 0.5, 0.8, {}], ['fireplace', 0.5, 0, {}], ['bookshelf', 1, 0.5, { rot: 90, w: 4.0 }]]],
    sw: ['Billiard room', 'Chalk dust and cigar smoke', [['pooltable', 0.5, 0.5, { rot: 90 }], ['bench', 0.5, 1, { rot: 180 }], chairAt(0.05, 0.05, 130), chairAt(0.95, 0.05, 230), ['cupboard', 0, 0.6, { rot: 270 }]]],
  },
  back: { n: backstage.green, e: backstage.dressing, s: backstage.stage, w: backstage.props },
  land: { nw: ['Back stair landing', 'Dressed as the hotel’s service stair; flats come up in the scenery lift'], se: ['Grand stair landing', 'The public arrive here'] },
  notes: [note('Audience in', [64.8, 70.6]), note('Backstage', [48, 39.6])],
});

// ---- level 3: the Town
const theatre3 = theatreFloor({
  id: 'theatre-town', name: 'Theatre 2: the Town', levels: 3,
  description: 'The middle theatre floor: the town outside the hotel. A high street of shops, a hospital wing, a forest two storeys high, and two boxes that look down into the ballroom.',
  sides: {
    n: { mode: 'void', band: 'split', rooms: {
      VOID: ['Void over the ballroom', 'Open to the floor below'],
      L2: ['Royal box', 'Opera glasses; a view down onto the dancers', [chairAt(0.2, 0.05, 0), chairAt(0.8, 0.05, 0), ['sofa.2', 0.5, 0.9, { rot: 180 }], ['table.side', 0.5, 0.3, {}]]],
      R2: ['Band box', 'The bandleader’s scores and a stopped metronome', [['piano.upright', 0.5, 1, { rot: 180 }], ['chair', 0.2, 0.1, {}], ['chair', 0.5, 0.1, {}], ['chair', 0.8, 0.1, {}], ['shelves', 1, 0.6, { rot: 90 }]]],
      BL: ['Photographer’s studio', 'Sit for your portrait; it is developed by the interval', [['set.flat', 0.5, 0.05, { w: 4.0 }], ['easel', 0.5, 0.8, {}], ['chair', 0.5, 0.25, {}], ['sink.utility', 0, 0.9, { rot: 270 }], ['shelves', 1, 0.5, { rot: 90, w: 4.0 }], ['screen', 0.05, 0.3, { rot: 270, w: 3.0 }]]],
      BR: ['Newspaper office', 'Tomorrow’s front page is already set', [['desk', 0.05, 0.1, {}], ['desk', 0.35, 0.1, {}], ['desk', 0.05, 0.9, { rot: 180 }], ['desk', 0.35, 0.9, { rot: 180 }], ['printer', 0.8, 0.3, { w: 1.8, d: 1.2 }], ['shelves', 1, 0.8, { rot: 90, w: 4.0 }]]],
    } },
    e: { mode: 'full', band: 'split', rooms: {
      BL: ['Police station', 'A charge desk and one cell, door ajar', [['reception', 0.5, 0.2, { w: 3.6 }], ['desk', 0.1, 0.9, { rot: 180 }], ['mailboxes', 1, 0.2, { rot: 90 }], flat(0.2, 0.6, 0, 3.0), ['bed.single', 0.02, 0.7, {}], ['bench', 0.9, 1, { rot: 180 }]]],
      BR: ['Post office', 'Undelivered letters, sorted by street', [['counter', 0.5, 0.3, { w: 5.0 }], ['mailboxes', 0.2, 0, { w: 4.0 }], ['mailboxes', 0.8, 0, { w: 4.0 }], ['desk', 0.1, 1, { rot: 180 }], ['shelves', 0.8, 1, { rot: 180, w: 3.6 }]]],
      T: ['Hospital ward', 'Eight iron beds; the night nurse makes her round', [...hospitalBeds.map(([k, fx, fy, o]) => [k, fy === 0 ? 0 : 1, 0.04 + fx * 1.0, { rot: fy === 0 ? 270 : 90 }]), ['desk', 0.5, 0.5, { rot: 90 }]]],
      L1: ['Operating theatre', 'A lamp, a table, a tray of instruments', [['couch.exam', 0.5, 0.5, {}], ['basin', 0, 0.1, { rot: 270 }], ['basin', 0, 0.3, { rot: 270 }], ['cupboard', 1, 0.5, { rot: 90, w: 2.4 }], ['seats', 0.5, 1, { w: 4.0, d: 1.0 }]]],
      L2: ['Admissions', 'Take a ticket; your name is already in the book', [['reception', 0.5, 0.3, {}], ['bench', 0.1, 1, { rot: 180 }], ['bench', 0.9, 1, { rot: 180 }], ['shelves', 0.5, 0, { w: 4.0 }]]],
      R1: ['Padded room', 'White walls, one chair', [['chair', 0.5, 0.5, {}], ['mat', 0.2, 0.2, {}], ['mat', 0.8, 0.8, {}]]],
      R2: ['Matron’s office', 'Case notes for everyone in the building', [['desk', 0.5, 0.2, {}], ['shelves', 0, 0.5, { rot: 270, w: 4.0 }], ['shelves', 1, 0.5, { rot: 90, w: 4.0 }], chairAt(0.5, 0.9, 180)]],
    } },
    s: { mode: 'full', band: 'merged', rooms: {
      BM: ['The High Street', 'Cobbles, gas lamps, shop windows lit from inside', [...[0, 1, 2, 3, 4].map((i) => ['bench.park', 0.08 + i * 0.21, 0.5, {}]), ['fountain', 0.5, 0.45, { w: 1.6, d: 1.6 }], ['set.flat', 0.15, 0, { w: 4.0 }], ['set.flat', 0.5, 0, { w: 4.0 }], ['set.flat', 0.85, 0, { w: 4.0 }], ['mailboxes', 0.3, 1, { rot: 180, w: 1.2 }], ['bike', 0.97, 0.9, { rot: 20 }], ['pram', 0.03, 0.85, {}]]],
      T: ['Chapel', 'Pews, a font, one candle', [['seats', 0.5, 0.7, { w: 6.0, d: 2.7 }], ['stage', 0.5, 0, { w: 6.0, d: 1.6 }], ['basin', 0.05, 0.1, {}], ['piano.upright', 0.98, 0.2, { rot: 90 }]]],
      L1: ['Sweet shop', 'Jars to the ceiling; help yourself, once', shopKit([['stool', 0.5, 0.45, {}]])],
      L2: ['Tailor', 'A suit cut for someone exactly your size', [['sewing', 0.1, 0, {}], ['workbench', 0.5, 0.5, { w: 2.4, d: 1.2 }], ['coats', 1, 0.5, { rot: 90, w: 4.0 }], ['mirrorwall', 0, 0.8, { rot: 270, w: 2.4 }]]],
      R1: ['Taxidermist', 'Glass eyes in a drawer; a fox mid-stride', shopKit([['workbench', 0.5, 0.9, { rot: 180 }]])],
      R2: ['Detective agency', 'String between photographs', [['desk', 0.5, 0.3, {}], ['blackboard', 0.5, 0, { w: 4.0 }], ['cupboard', 0, 0.8, { rot: 270 }], chairAt(0.5, 0.9, 180), ['coats', 1, 0.8, { rot: 90 }]]],
    } },
    w: { mode: 'big', band: 'split', rooms: {
      BIG: ['The Forest', 'Two storeys of birch trunks, real leaf litter, fog', [tree(0.05, 0.05), tree(0.3, 0.2), tree(0.55, 0.02), tree(0.85, 0.12), tree(0.12, 0.45), tree(0.42, 0.55), tree(0.72, 0.42), tree(0.95, 0.6), tree(0.05, 0.9), tree(0.3, 0.92), tree(0.6, 0.85), tree(0.9, 0.95), sapling(0.2, 0.7), sapling(0.5, 0.3), sapling(0.78, 0.72), ['firepit', 0.62, 0.62, {}], ['den', 0.25, 0.3, {}]]],
      L2: ['Gamekeeper’s hut', 'Traps, a kettle, a shotgun broken open', [['stove', 0.5, 0, {}], ['bed.single', 0, 0.9, {}], ['workbench', 1, 0.5, { rot: 90 }], ['toolwall', 0.5, 1, { rot: 180 }]]],
      R2: ['Hunting lodge', 'Antlers and a long table', [['table.dining8', 0.5, 0.5, {}], ['fireplace', 0.5, 0, {}], chairAt(0.05, 0.95, 40), chairAt(0.95, 0.95, 320)]],
      BL: ['Schoolroom', 'Twelve desks, a lesson half wiped', [...[0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((j) => ['schooldesk', 0.1 + j * 0.27, 0.3 + i * 0.3, {}])), ['blackboard', 0.5, 0, { w: 4.8 }], ['desk', 0.5, 0.05, {}]]],
      BR: ['Speakeasy', 'Knock twice; a second, secret bar', [['bar.counter', 0.5, 0, { w: 5.0 }], ['table.cafe', 0.1, 0.7, {}], ['table.cafe', 0.35, 0.7, {}], ['table.cafe', 0.6, 0.7, {}], ['piano.upright', 1, 0.8, { rot: 90 }], ['sofa.2', 0.1, 1, { rot: 180 }]], { type: 'bar' }],
    } },
  },
  corners: {
    ne: ['Railway waiting room', 'The 9.15 never comes', [['bench.park', 0.1, 0, { w: 3.0 }], ['bench.park', 0.9, 0, { w: 3.0 }], ['bench.park', 0.5, 0.5, { w: 3.0 }], ['stove', 0, 0.6, { rot: 270 }], ['reception', 0.5, 1, { rot: 180 }], ['toybox', 0.95, 0.7, {}]]],
    sw: ['Funeral parlour', 'Lilies, velvet, an open box', [['set.bed', 0.5, 0.45, { w: 0.9, d: 2.1 }], ['seats', 0.5, 1, { w: 5.0, d: 1.8 }], ['plant', 0.2, 0.3, {}], ['plant', 0.8, 0.3, {}], ['cupboard', 0, 0.1, { rot: 270 }]]],
  },
  back: {
    n: ['Wardrobe running room', 'Tonight’s costumes, steamed and hung in order', [['wardrobe', 0.05, 0, { w: 5.0 }], ['wardrobe', 0.5, 0, { w: 5.0 }], ['wardrobe', 0.95, 0, { w: 5.0 }], ['sewing', 0.1, 0.95, { rot: 180 }], ['sewing', 0.3, 0.95, { rot: 180 }], ['airer', 0.6, 0.9, {}], ['washer', 0.85, 1, { rot: 180 }], ['dryer', 0.95, 1, { rot: 180 }]], { type: 'dressing', host: 'The dressers' }],
    e: backstage.dressing,
    s: ['Warm-up studio', 'Barre, mirrors, a sprung floor', [['mirrorwall', 0.5, 1, { rot: 180, w: 12 }], ['barre', 0.2, 0, { w: 6.0 }], ['barre', 0.8, 0, { w: 6.0 }], ['mat', 0.1, 0.5, {}], ['mat', 0.2, 0.5, {}], ['mat', 0.3, 0.5, {}], ['piano.upright', 1, 0.5, { rot: 90 }]], { type: 'rehearsal' }],
    w: ['Fog, light and sound', 'Dimmers, haze machines, 400 loudspeakers patched here', [['shelves', 0, 0.1, { rot: 270, w: 5.0 }], ['shelves', 0, 0.6, { rot: 270, w: 5.0 }], ['desk', 1, 0.2, { rot: 90 }], ['desk', 1, 0.5, { rot: 90 }], ['workbench', 1, 0.9, { rot: 90 }]], { type: 'service', host: 'The technicians' }],
  },
  land: { nw: ['Back stair landing', 'Audience may pass; it reads as the station footbridge'], se: ['Grand stair landing', 'Up from the hotel, down to the bar'] },
});

// ---- level 4: the Edge
const theatre4 = theatreFloor({
  id: 'theatre-edge', name: 'Theatre 3: the Edge', levels: 4,
  description: 'The top theatre floor, where the town runs out: a graveyard, a shore with real sand, an attic, a maze, and a lookout over the forest canopy.',
  sides: {
    n: { mode: 'big', band: 'split', rooms: {
      BIG: ['The Graveyard', 'Sixty headstones, turf underfoot, one open grave', [...[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2, 3, 4, 5].map((j) => tomb(0.06 + j * 0.175, 0.12 + i * 0.19))), tree(0.02, 0.02), tree(0.98, 0.5), sapling(0.5, 1), ['set.bed', 0.48, 0.52, { w: 1.0, d: 2.2 }], ['bench.park', 0.9, 0.98, { rot: 180 }]]],
      L2: ['Crypt', 'Cold stone; names you may recognise', [['set.bed', 0.2, 0.3, { w: 0.9, d: 2.1 }], ['set.bed', 0.8, 0.3, { w: 0.9, d: 2.1 }], ['shelves', 0.5, 1, { rot: 180, w: 4.0 }]]],
      R2: ['Sexton’s shed', 'Spades, a lantern, a thermos', [['toolwall', 0.5, 0, { w: 3.6 }], ['workbench', 1, 0.6, { rot: 90 }], ['stool', 0.3, 0.6, {}], ['compost', 0, 1, {}]]],
      BL: ['Vestry', 'Surplices and a hymn board', [['wardrobe', 0.1, 0, { w: 3.6 }], ['desk', 0.8, 0.1, {}], ['piano.upright', 0, 0.8, { rot: 270 }], ['blackboard', 0.6, 1, { rot: 180 }], ['bench', 0.5, 0.5, {}]]],
      BR: ['Séance room', 'A round table that moves', [['table.round', 0.5, 0.5, { w: 2.6, d: 2.6 }], ['cupboard', 0, 0.2, { rot: 270 }], ['mirrorwall', 1, 0.5, { rot: 90, w: 3.0 }], ['fireplace', 0.5, 0, {}]]],
    } },
    e: { mode: 'full', band: 'split', rooms: {
      BL: ['Hall of mirrors', 'You, forty times', [...[0, 1, 2, 3].map((i) => ['mirrorwall', 0.1 + i * 0.27, 0.15 + (i % 2) * 0.5, { rot: i % 2 ? 60 : 120, w: 2.4 }]), ['mirrorwall', 0, 0.5, { rot: 270, w: 5.0 }], ['mirrorwall', 1, 0.5, { rot: 90, w: 5.0 }]]],
      BR: ['Witches’ kitchen', 'Three pots, always on the boil', [['range', 0.2, 0, {}], ['range', 0.5, 0, {}], ['range', 0.8, 0, {}], ['island', 0.5, 0.55, { w: 3.6, d: 1.2 }], ['shelves', 0.3, 1, { rot: 180, w: 4.0 }], ['herbbed', 1, 0.7, { rot: 90 }]]],
      T: ['The Maze', 'Hedges 2.4 m high; the centre is a bed', [...[0, 1, 2, 3].map((i) => ['hedge', 0.08, 0.05 + i * 0.3, { rot: 90 }]), ...[0, 1, 2].map((i) => ['hedge', 0.3, 0.2 + i * 0.3, { rot: 90 }]), ['hedge', 0.5, 0.05, {}], ['hedge', 0.5, 0.95, {}], ...[0, 1, 2].map((i) => ['hedge', 0.72, 0.05 + i * 0.3, { rot: 90 }]), ...[0, 1, 2, 3].map((i) => ['hedge', 0.94, 0.05 + i * 0.3, { rot: 90 }]), ['set.bed', 0.51, 0.5, {}]]],
      L1: ['Nursery', 'A rocking horse that has just stopped', [['bed.cot', 0.1, 0, {}], ['bed.cot', 0.4, 0, {}], ['rocker', 0.8, 0.2, { rot: 200 }], ['toybox', 0.2, 1, { rot: 180 }], ['playhouse', 0.9, 0.9, {}], ['playmat', 0.4, 0.6, {}]]],
      L2: ['Attic', 'Dust sheets, trunks, a wedding dress on a dummy', [['toybox', 0.05, 0.05, {}], ['toybox', 0.3, 0.05, {}], ['wardrobe', 1, 0.3, { rot: 90 }], ['set.flat', 0.3, 0.6, { rot: 30 }], ['bed.single', 0, 0.95, {}], ['easel', 0.8, 0.85, {}]]],
      R1: ['Lighthouse lamp room', 'The lens turns; the beam crosses the shore next door', [['fountain', 0.5, 0.5, { w: 2.4, d: 2.4 }], ['bench', 0.5, 0, {}], ['bench', 0.5, 1, { rot: 180 }]]],
      R2: ['Keeper’s log room', 'A log kept to the minute, until it stops', [['desk', 0.5, 0.1, {}], ['shelves', 0, 0.6, { rot: 270, w: 3.0 }], ['bed.single', 1, 0.9, {}], ['stove', 0.9, 0, {}]]],
    } },
    s: { mode: 'full', band: 'merged', rooms: {
      BM: ['The Shore', 'Forty tonnes of sand, a beached boat, a tide line of shoes', [['sandpit', 0.5, 0.5, { w: 26, d: 7.6 }], ['set.bed', 0.2, 0.5, { rot: 70, w: 1.8, d: 4.2 }], ['lounger', 0.6, 0.2, { rot: 20 }], ['lounger', 0.68, 0.25, { rot: 10 }], ['firepit', 0.85, 0.6, {}], ['bench.park', 0.45, 0.95, { rot: 180 }]]],
      T: ['Ship’s cabin', 'A chart table and a swinging lamp', [['drawingtable', 0.5, 0.5, {}], ['bed.bunk', 0, 0.1, { rot: 270 }], ['bed.bunk', 1, 0.1, { rot: 90 }], ['shelves', 0.5, 1, { rot: 180, w: 5.0 }], ['toybox', 0.2, 0.9, {}]]],
      L1: ['Sail loft', 'Canvas, needles, a half-sewn shroud', [['workbench', 0.5, 0.4, { w: 3.6, d: 1.4 }], ['sewing', 0.9, 0, {}], ['shelves', 0, 0.5, { rot: 270, w: 4.0 }]]],
      L2: ['Fisherman’s hut', 'Nets drying, a radio between stations', [['stove', 0.5, 0, {}], ['bed.single', 0, 0.9, {}], ['airer', 0.7, 0.5, {}], ['airer', 0.7, 0.8, {}], ['table.side', 0.3, 0.3, {}]]],
      R1: ['Customs house', 'Confiscated things, each with a label', [['counter', 0.5, 0.3, { w: 3.6 }], ['shelves', 0.5, 0, { w: 4.8 }], ['locker', 1, 0.8, { rot: 90, w: 2.4 }], ['desk', 0.1, 1, { rot: 180 }]]],
      R2: ['Dark room', 'Red light; the photographs downstairs develop here', [['sink.utility', 0.1, 0, {}], ['sink.utility', 0.4, 0, {}], ['workbench', 0.9, 0.1, { rot: 90 }], ['airer', 0.4, 0.7, {}], ['shelves', 0.5, 1, { rot: 180, w: 3.0 }]]],
    } },
    w: { mode: 'void', band: 'split', rooms: {
      VOID: ['Void over the forest', 'Canopy and fog below'],
      L2: ['Bird hide', 'Slots in the wall; watch the forest floor', [['bench', 0, 0.3, { rot: 270 }], ['bench', 0, 0.7, { rot: 270 }], ['shelves', 1, 0.5, { rot: 90 }], ['table.side', 0.5, 0.5, {}]]],
      R2: ['Tree house', 'A rope bridge that stops at the edge', [['den', 0.2, 0.5, {}], ['beanbag', 0.7, 0.2, {}], ['beanbag', 0.8, 0.7, {}], ['toybox', 1, 1, {}]]],
      BL: ['Observatory', 'A brass telescope trained on one lit window', [['fountain', 0.5, 0.5, { w: 2.0, d: 2.0 }], ['drawingtable', 0.5, 0.02, {}], ['shelves', 0.5, 1, { rot: 180, w: 4.0 }], chairAt(0.1, 0.5, 90)]],
      BR: ['Map room', 'The whole building, drawn wrong on purpose', [['table.long', 0.5, 0.5, { w: 4.2 }], ['shelves', 0, 0.5, { rot: 270, w: 6.0 }], ['drawingtable', 1, 0.1, { rot: 90 }], ['blackboard', 1, 0.8, { rot: 90, w: 3.0 }]]],
    } },
  },
  corners: {
    ne: ['Clock tower works', 'The show runs on this clock', [['fountain', 0.5, 0.5, { w: 3.0, d: 3.0 }], ['workbench', 0, 0.5, { rot: 270 }], ['toolwall', 0.5, 0, {}], ['stool', 0.2, 0.8, {}]]],
    sw: ['Beach huts', 'Three striped doors, three small secrets', [['playhouse', 0.1, 0.1, { w: 2.4, d: 2.4 }], ['playhouse', 0.5, 0.1, { w: 2.4, d: 2.4 }], ['playhouse', 0.9, 0.1, { w: 2.4, d: 2.4 }], ['lounger', 0.3, 0.95, {}], ['lounger', 0.6, 0.95, {}]]],
  },
  back: {
    n: ['Company office and rota room', 'Who plays whom this season', [['table.long', 0.25, 0.5, { w: 4.8 }], ['desk', 0.7, 0.05, {}], ['desk', 0.88, 0.05, {}], ['blackboard', 0.3, 0, { w: 4.8 }], ['shelves', 1, 0.5, { rot: 90, w: 3.6 }], ['sofa.2', 0.75, 1, { rot: 180 }]], { type: 'cowork', host: 'This season’s director' }],
    e: backstage.dressing,
    s: ['Physio and quiet room', 'Ice, tape, a couch; ten minutes between loops', [['couch.exam', 0.05, 0.3, {}], ['couch.exam', 0.2, 0.3, {}], ['massage', 0.4, 0.3, {}], ['sofa.3', 0.75, 0.05, {}], ['basin', 0.55, 0, {}], ['cupboard', 1, 0.5, { rot: 90 }]], { type: 'clinic' }],
    w: backstage.props,
  },
  land: { nw: ['Back stair landing', 'Dressed as the lighthouse stair'], se: ['Grand stair landing', 'The top of the grand stair'] },
});

// ---------------------------------------------------------------- level 0: the street floor
const G = {
  hallBand: [40.8, 24, 14.4, 9.6], hallStub: [48, 7.2, 7.2, 16.8], hallTip: [40.8, 0, 14.4, 7.2], bikes: [40.8, 7.2, 7.2, 16.8],
  bikeKitchen: [33.6, 24, 7.2, 9.6], bakeshop: [55.2, 24, 7.2, 9.6], bakehouse: [62.4, 24, 9.6, 9.6],
  marketBand: [62.4, 33.6, 9.6, 28.8], marketStub: [72, 40.8, 24, 14.4],
  cafeBand: [40.8, 62.4, 14.4, 9.6], cafeStub: [40.8, 72, 14.4, 24], grocer: [24, 62.4, 16.8, 9.6], box: [55.2, 62.4, 7.2, 9.6],
  dock: [0, 40.8, 24, 14.4], goods: [24, 40.8, 9.6, 14.4], refuse: [24, 33.6, 9.6, 7.2], plant: [24, 55.2, 9.6, 7.2],
};
const ground = floor({
  id: 'ground', name: 'Street floor: market, bakery, café', levels: 0, height: 6.0, plate: podiumPlate,
  description: 'Everything at street level is open to the town. Residents come in from the north through their own hall, past the bakery; the public use the south-east corner for the grand stair and lifts up to the restaurants and the theatre; scenery and deliveries use the west. The three never cross.',
  spaces: [
    space('hall', 'lobby', [B(STRIP.n), B(STRIP.s), B(STRIP.w), B(STRIP.e), B(STRIP.mid), B(G.hallBand), B(G.hallStub), B(G.hallTip)], { name: 'Residents’ hall', note: 'The way home: past the bread, the post and the bikes' }),
    space('bikes', 'bikestore', B(G.bikes), { name: 'Bike hall', note: '130 bikes and cargo bikes' }),
    space('bikekitchen', 'toollibrary', B(G.bikeKitchen), { name: 'Bike kitchen', note: 'Stands, tools, someone who knows', host: 'Saturday mechanics' }),
    space('bakeshop', 'cafe', B(G.bakeshop), { name: 'Bakery counter', note: 'Opens at six; residents take a loaf on the way out', host: 'The bakers’ rota' }),
    space('bakehouse', 'sharedkitchen', B(G.bakehouse), { name: 'Bakehouse', note: 'Two deck ovens, dough made at 3 am' }),
    space('market', 'shop', [B(G.marketBand), B(G.marketStub)], { name: 'Market hall', note: 'Roof-garden growers and valley farms; nothing is priced', host: 'The market stewards' }),
    space('post', 'lounge', B(CORNER.ne), { name: 'Post and parcels', note: 'A pigeonhole for each of 120 doors' }),
    space('flowers', 'shop', B(CORNER.se), { name: 'Flower and seed stall' }),
    space('freeshop', 'shop', B(CORNER.sw), { name: 'Swap shop', note: 'Leave what you have finished with' }),
    space('cold', 'store', B(CORNER.nw), { name: 'Market cold store' }),
    space('cafe', 'cafe', [B(G.cafeBand), B(G.cafeStub)], { name: 'Corner café', note: 'The building’s front room: coffee from 7, soup at noon', host: 'A different pair each week' }),
    space('grocer', 'shop', B(G.grocer), { name: 'Pantry shop', note: 'Flour, oil, wine, cheese; take what the week needs' }),
    space('box', 'lounge', B(G.box), { name: 'Box office', note: 'Tonight’s 240 places, given out from noon', host: 'Front of house' }),
    space('foyer', 'lobby', B(SELAND), { name: 'Public stair hall', note: 'Up to the restaurants (1) and the Lantern Bar (2)' }),
    space('dock', 'service', B(G.dock), { name: 'Scenery dock', note: 'A truck backs in; flats go up 9 m long in the scenery lift' }),
    space('goods', 'service', B(G.goods), { name: 'Goods in', note: 'Kitchen deliveries before 7' }),
    space('refuse', 'refuse', B(G.refuse), { name: 'Recycling and compost' }),
    space('plant', 'plant', B(G.plant), { name: 'Plant room', note: 'Heat pumps, rainwater tanks' }),
    space('back', 'corridor', B(NWLAND), { name: 'Stage door', note: 'Performers’ and crew entrance' }),
  ],
  doors: [
    ...coreDoors('hall', 'hall'), ...podiumCoreDoors('back', 'foyer'),
    door('hall', 'out', { kind: 'double', w: 2.4, at: [48, 0], into: 'hall' }),
    door('hall', 'bikes', { kind: 'double', w: 1.8, at: [48, 12], into: 'bikes' }), door('bikes', 'out', { kind: 'double', w: 1.8, at: [40.8, 18], into: 'bikes' }),
    door('hall', 'bikekitchen', { kind: 'opening', w: 2.4, at: [40.8, 28.8] }), door('bikekitchen', 'back', { w: 1.0, at: [33.6, 28.8], into: 'back' }),
    door('hall', 'bakeshop', { kind: 'opening', w: 3.6, at: [55.2, 28.8] }), door('bakeshop', 'bakehouse', { kind: 'opening', w: 2.4, at: [62.4, 30.6] }),
    door('bakeshop', 'out', { kind: 'double', w: 1.6, at: [58.8, 24], into: 'bakeshop' }), door('bakehouse', 'out', { w: 1.0, at: [72, 26.4], into: 'bakehouse' }),
    door('hall', 'post', { kind: 'opening', w: 3.0, at: [55.2, 37.2] }), door('hall', 'post', { kind: 'opening', w: 3.0, at: [58.8, 40.8] }),
    door('hall', 'market', { kind: 'opening', w: 4.8, at: [62.4, 48] }), door('bakehouse', 'market', { kind: 'opening', w: 1.8, at: [67.2, 33.6] }),
    door('market', 'out', { kind: 'double', w: 2.4, at: [96, 48], into: 'market' }), door('market', 'out', { kind: 'glazed', w: 3.0, at: [84, 40.8] }), door('market', 'out', { kind: 'glazed', w: 3.0, at: [84, 55.2] }),
    door('market', 'foyer', { kind: 'double', w: 1.8, at: [64.8, 62.4], into: 'foyer' }),
    door('flowers', 'market', { kind: 'opening', w: 3.0, at: [62.4, 58.8] }), door('hall', 'flowers', { kind: 'opening', w: 3.0, at: [55.2, 58.8] }),
    door('hall', 'cafe', { kind: 'opening', w: 4.8, at: [48, 62.4] }), door('cafe', 'out', { kind: 'double', w: 2.0, at: [48, 96], into: 'cafe' }), door('cafe', 'out', { kind: 'glazed', w: 3.0, at: [40.8, 86.4] }), door('cafe', 'out', { kind: 'glazed', w: 3.0, at: [55.2, 86.4] }),
    door('cafe', 'grocer', { kind: 'opening', w: 2.4, at: [40.8, 67.2] }), door('grocer', 'out', { kind: 'double', w: 1.8, at: [32.4, 72], into: 'grocer' }),
    door('hall', 'freeshop', { kind: 'opening', w: 3.0, at: [40.8, 58.8] }), door('hall', 'freeshop', { kind: 'opening', w: 3.0, at: [37.2, 55.2] }),
    door('cafe', 'box', { kind: 'opening', w: 2.4, at: [55.2, 67.2] }), door('box', 'foyer', { kind: 'opening', w: 3.0, at: [62.4, 67.2] }),
    door('foyer', 'out', { kind: 'double', w: 2.4, at: [64.8, 72], into: 'foyer' }),
    door('hall', 'goods', { kind: 'double', w: 1.8, at: [33.6, 48], into: 'goods' }), door('goods', 'dock', { kind: 'double', w: 2.4, at: [24, 48], into: 'goods' }), door('dock', 'out', { kind: 'double', w: 3.6, at: [0, 48], into: 'dock' }),
    door('goods', 'refuse', { w: 1.2, at: [26.4, 40.8], into: 'refuse' }), door('goods', 'plant', { w: 1.0, at: [26.4, 55.2], into: 'plant' }), door('refuse', 'out', { kind: 'double', w: 1.6, at: [24, 37.2], into: 'refuse' }),
    door('back', 'refuse', { w: 1.0, at: [31.2, 33.6], into: 'refuse' }), door('back', 'out', { w: 1.2, at: [31.2, 24], into: 'back' }),
    door('hall', 'cold', { w: 1.2, at: [40.8, 37.2], into: 'cold' }),
  ],
  windows: [
    wins('hall', 'E', [8.4, 22.8], 55.2, 3, 3.0), wins('hall', 'N', [41.4, 45.6], 0, 1, 2.4), wins('hall', 'N', [50.4, 54.6], 0, 1, 2.4), wins('bikes', 'W', [8.4, 15.6], 40.8, 2, 1.8, 'high'),
    wins('bikekitchen', 'N', [33.6, 40.8], 24, 1, 3.6), wins('bakeshop', 'N', [55.2, 57.6], 24, 1, 1.5), wins('bakehouse', 'N', [62.4, 72], 24, 2, 2.4), wins('bakehouse', 'E', [28, 33.6], 72, 1, 2.4),
    wins('market', 'N', [72, 82], 40.8, 2, 3.0), wins('market', 'N', [86, 96], 40.8, 2, 3.0), wins('market', 'S', [72, 82], 55.2, 2, 3.0), wins('market', 'S', [86, 96], 55.2, 2, 3.0), wins('market', 'E', [41.4, 45.6], 96, 1, 3.0), wins('market', 'E', [50.4, 54.6], 96, 1, 3.0),
    wins('market', 'E', [33.6, 40.8], 72, 1, 3.6), wins('market', 'E', [55.2, 62.4], 72, 1, 3.6),
    wins('cafe', 'W', [72, 84], 40.8, 3, 3.0), wins('cafe', 'W', [88.8, 96], 40.8, 1, 3.0), wins('cafe', 'E', [72, 84], 55.2, 3, 3.0), wins('cafe', 'E', [88.8, 96], 55.2, 1, 3.0), wins('cafe', 'S', [41.4, 45.6], 96, 1, 3.0), wins('cafe', 'S', [50.4, 54.6], 96, 1, 3.0),
    wins('grocer', 'S', [24, 30], 72, 1, 3.0), wins('grocer', 'S', [34.8, 40.8], 72, 1, 3.0), wins('grocer', 'W', [62.4, 72], 24, 2, 2.4), wins('box', 'S', [55.2, 62.4], 72, 1, 3.6),
    wins('dock', 'N', [4, 20], 40.8, 3, 2.4, 'high'), wins('dock', 'S', [4, 20], 55.2, 3, 2.4, 'high'),
  ],
  furniture: [
    // residents' hall: a long bench, the notice board, plants; the bike hall beside it
    against(B(G.hallTip), 'W', 'bench', 1.2), against(B(G.hallTip), 'W', 'bench', 3.6), put(G.hallTip, 'plant', 1, 0), put(G.hallTip, 'tree.small', 0.82, 0.4),
    f('blackboard', 55.05, 10, { rot: 90, w: 4.8 }), f('bench', 54.7, 17, { rot: 90 }), f('plant', 54.5, 20.5), f('pram', 48.3, 21), f('pram', 48.3, 22.2),
    fill(G.bikes, 'bikerack', { dx: 3.0, dy: 2.6, m: 0.5 }),
    put(G.bikeKitchen, 'workbench', 0, 0.1, { rot: 270 }), put(G.bikeKitchen, 'toolwall', 0.5, 1, { rot: 180, w: 3.6 }), put(G.bikeKitchen, 'bike', 0.6, 0.2, { rot: 30 }), put(G.bikeKitchen, 'bike', 0.85, 0.5, { rot: 340 }),
    // bakery
    put(G.bakeshop, 'counter', 0.5, 0.55, { w: 4.2, d: 0.9 }), put(G.bakeshop, 'shelves', 1, 0.1, { rot: 90, w: 3.0 }), put(G.bakeshop, 'table.cafe', 0.1, 0.02), put(G.bakeshop, 'table.cafe', 0.1, 1),
    put(G.bakehouse, 'oven', 0.15, 1, { rot: 180, w: 1.6, d: 1.4 }), put(G.bakehouse, 'oven', 0.6, 1, { rot: 180, w: 1.6, d: 1.4 }), put(G.bakehouse, 'island', 0.5, 0.42, { w: 4.2, d: 1.4 }), put(G.bakehouse, 'shelves', 0.2, 0, { w: 3.0 }), put(G.bakehouse, 'sink', 0.75, 0, {}), put(G.bakehouse, 'fridge', 1, 0.02, { rot: 90 }), put(G.bakehouse, 'shelves', 1, 0.6, { rot: 90, w: 2.4 }),
    // market hall: stalls in two aisles
    fill(G.marketStub, 'island', { w: 2.6, d: 1.3, dx: 3.6, dy: 3.9, m: 1.6 }), fill([63.6, 34.8, 4.0, 10.0], 'island', { w: 2.6, d: 1.3, dx: 4, dy: 4.4, m: 0.2 }), fill([63.6, 52.8, 4.0, 8.4], 'island', { w: 2.6, d: 1.3, dx: 4, dy: 4.0, m: 0.2 }),
    f('fountain', 66.2, 47.0), f('bench.park', 76.0, 41.2), f('bench.park', 89.0, 54.2, { rot: 180 }), f('tree.small', 93.4, 41.4), f('tree.small', 93.4, 52.0),
    // post, flowers, swap shop, cold store
    against(B(CORNER.ne), 'N', 'mailboxes', 0.4, { w: 6.4 }), against(B(CORNER.ne), 'E', 'mailboxes', 1.0, { w: 5.6 }), f('table.dining6', 56.6, 36.2, { w: 1.6, d: 1.6 }), 
    put(CORNER.se, 'planter', 0.1, 0.1, { w: 2.4 }), put(CORNER.se, 'planter', 0.9, 0.1, { w: 2.4 }), put(CORNER.se, 'herbbed.high', 0.5, 0.6, { rot: 90 }), put(CORNER.se, 'tree.small', 0.9, 0.95), put(CORNER.se, 'plant', 0.05, 0.95), put(CORNER.se, 'counter', 0.4, 1, { rot: 180, w: 2.0 }),
    put(CORNER.sw, 'shelves', 0, 0.9, { rot: 270, w: 3.0 }), put(CORNER.sw, 'shelves', 0.5, 1, { rot: 180, w: 3.6 }), put(CORNER.sw, 'coats', 0.2, 0.0, { w: 2.4 }), put(CORNER.sw, 'table.side', 0.6, 0.5, { w: 1.2, d: 1.2 }), put(CORNER.sw, 'toybox', 0.9, 0.6, { rot: 90 }),
    put(CORNER.nw, 'fridge', 0.1, 0, { w: 1.4 }), put(CORNER.nw, 'fridge', 0.5, 0, { w: 1.4 }), put(CORNER.nw, 'shelves', 0, 0.6, { rot: 270, w: 3.6 }), put(CORNER.nw, 'shelves', 0.3, 1, { rot: 180, w: 3.0 }),
    // lift lobby
    f('bench', 47.2, 54.5, { rot: 180 }), f('plant', 45.8, 41.0), f('plant', 49.7, 54.4), f('sofa.3', 44.0, 35.2), f('table.coffee', 44.6, 36.6), f('armchair', 47.2, 36.2, { rot: 90 }), f('plant', 54.4, 33.9),
    f('locker', 33.7, 42.0, { rot: 270, w: 4.8 }), f('locker', 33.7, 49.4, { rot: 270, w: 4.8 }), f('bench', 37.0, 44.0, { rot: 90 }), f('plant', 40.0, 54.4), f('blackboard', 40.65, 42.4, { rot: 90, w: 3.6 }),
    f('sofa.3', 55.6, 42.6, { rot: 270 }), f('sofa.3', 55.6, 51.0, { rot: 270 }), f('table.coffee', 56.9, 45.6, { rot: 90 }), f('plant', 55.5, 46.0), f('table.long', 44.6, 57.6, { w: 6.6 }), f('plant', 41.2, 61.4), f('plant', 54.4, 61.4), f('tree.small', 41.6, 25.0), f('tree.small', 52.6, 25.0), f('bench.park', 46.9, 26.6),
    // corner cafe
    put(G.cafeBand, 'bar.counter', 0.95, 0.5, { rot: 90, w: 5.4 }), put(G.cafeBand, 'sofa.3', 0.05, 0.1, { rot: 270 }), put(G.cafeBand, 'table.coffee', 0.3, 0.2, { rot: 90 }), put(G.cafeBand, 'armchair', 0.42, 0.12, { rot: 90 }),
    fill([40.8, 73.2, 14.4, 14.4], 'table.cafe', { dx: 2.6, dy: 2.9, m: 1.0 }), f('table.round', 42.2, 89.2), f('table.round', 51.6, 89.2), f('bookshelf', 41.0, 72.4, { w: 3.0 }), f('plant', 54.4, 72.4),
    // pantry shop, box office
    fill([25.2, 63.6, 9.0, 7.2], 'shelves', { w: 3.6, dx: 4.6, dy: 2.2, m: 0.3 }), put(G.grocer, 'counter', 0.97, 0.15, { rot: 90, w: 3.0 }), put(G.grocer, 'fridge', 0.7, 0, { w: 1.2 }), put(G.grocer, 'fridge', 0.82, 0, { w: 1.2 }),
    put(G.box, 'reception', 0.5, 0.4, { w: 3.6 }), put(G.box, 'coats', 0.5, 0, { w: 5.0 }), put(G.box, 'bench', 0.2, 1, { rot: 180 }),
    put(SELAND, 'plant', 0, 1), put(SELAND, 'bench', 0, 0.3, { rot: 270 }),
    // back of house
    ...[0, 1, 2, 3].map((i) => f('set.flat', 2.0 + i * 0.5, 41.6 + i * 0.5, { w: 6.0 })), f('workbench', 14, 54.2, { rot: 180, w: 3.6 }), f('shelves', 2, 54.6, { rot: 180, w: 6.0 }), f('tablesaw', 19.4, 42.0), f('set.door', 12.0, 41.4), f('set.flat', 16.0, 46.2, { rot: 90, w: 4.0 }),
    put(G.goods, 'shelves', 0.1, 0, { w: 3.0 }), put(G.goods, 'shelves', 0.1, 1, { rot: 180, w: 3.0 }), put(G.goods, 'pram', 0.9, 0.2), put(G.goods, 'pram', 0.9, 0.3),
    fill(G.refuse, 'compost', { dx: 1.6, dy: 4.4, m: 0.6 }), put(G.plant, 'raintank', 0.05, 0.9), put(G.plant, 'raintank', 0.4, 0.9), put(G.plant, 'raintank', 0.75, 0.9), put(G.plant, 'kiln', 0.1, 0.05, { w: 1.6, d: 1.2 }), put(G.plant, 'kiln', 0.5, 0.05, { w: 1.6, d: 1.2 }),
  ],
  notes: [note('Residents’ door', [48, 1.6]), note('Public door', [64.8, 70.8]), note('Trucks', [2.4, 47]), note('Bread hatch to the market', [67.2, 34.6])],
});

// ---------------------------------------------------------------- level 1: Eat Street
// A street 3.6 to 4.8 m wide runs round three sides of the hub; four restaurants, a hall, a bar and a cafe window open off it.
const E1 = {
  nStreet: [33.6, 30, 38.4, 3.6], wStreet: [28.8, 33.6, 4.8, 28.8], sStreet: [28.8, 62.4, 33.6, 3.6],
  hallBand: [62.4, 33.6, 9.6, 28.8], hallStub: [72, 40.8, 24, 14.4], hallKitchen: [55.2, 33.6, 7.2, 28.8],
  nKitchen: [40.8, 19.2, 7.2, 10.8], nDining: [[40.8, 0, 14.4, 19.2], [48, 19.2, 7.2, 10.8]],
  sKitchen: [48, 66, 7.2, 10.8], sDining: [[40.8, 76.8, 14.4, 19.2], [40.8, 66, 7.2, 10.8]],
  wKitchen: [18, 40.8, 10.8, 7.2], wDining: [[0, 40.8, 18, 14.4], [18, 48, 10.8, 7.2]],
  counter: [55.2, 24, 16.8, 6], coldN: [33.6, 24, 7.2, 6], bar: [[24, 66, 16.8, 6], [24, 62.4, 4.8, 3.6]], ice: [55.2, 66, 7.2, 6],
  ferment: [24, 33.6, 4.8, 7.2], cooksLib: [24, 55.2, 4.8, 7.2],
};
/** A working restaurant kitchen in a box: the line, a prep island, cold store, dish return. `passSide` is the wall the pass is on. */
function kitchenKit(b, passSide) {
  const P = B(b);
  const wallA = { N: 'S', S: 'N', E: 'W', W: 'E' }[passSide];
  const side1 = passSide === 'N' || passSide === 'S' ? 'W' : 'N', side2 = passSide === 'N' || passSide === 'S' ? 'E' : 'S';
  const len = passSide === 'N' || passSide === 'S' ? b[2] : b[3];
  return [
    against(P, wallA, 'range', 0.5), against(P, wallA, 'range', 1.6), against(P, wallA, 'counter', 2.8, { w: Math.max(1.2, len - 5.6) }), against(P, wallA, 'oven', -0.5, { w: 0.9 }),
    against(P, side1, 'fridge', 0.5, { w: 1.2 }), against(P, side1, 'fridge', 1.8, { w: 1.2 }), against(P, side1, 'shelves', 3.2, { w: 2.4 }),
    against(P, side2, 'sink', 0.6, { w: 1.2 }), against(P, side2, 'dishwasher', 1.9, { w: 0.9, d: 0.7 }), against(P, side2, 'counter', 3.0, { w: 2.2 }),
    put(b, 'island', 0.5, 0.5, passSide === 'N' || passSide === 'S' ? { w: Math.min(3.6, len - 3.6), d: 1.1 } : { w: Math.min(3.6, len - 3.6), d: 1.1, rot: 90 }),
    against(P, passSide, 'kitchen.pass', 'c', { w: Math.min(3.0, len - 3.0), gap: 0.05 }),
  ];
}
const eatStreet = floor({
  id: 'eat', name: 'Eat Street: restaurants and the Long Hall', levels: 1, height: 4.8, plate: podiumPlate,
  description: 'Three restaurants of about sixty covers, a fourteen-seat counter, a 250-seat hall, a bar and a café window, all off one indoor street that the residents’ lifts and the public stair both open onto. Every kitchen is a real one, with a line, a pass, cold store and dish return, and each is handed to a new crew of residents for a season.',
  spaces: [
    space('street', 'gallery', [B(E1.nStreet), B(E1.wStreet), B(E1.sStreet)], { name: 'Eat Street', note: 'Menus chalked up by four; the smell decides' }),
    space('hub', 'lobby', [B(STRIP.n), B(STRIP.s), B(STRIP.w), B(STRIP.mid)], { name: 'Residents’ landing', note: 'Down in slippers' }),
    space('hallroom', 'restaurant', [B(E1.hallBand), B(E1.hallStub)], { name: 'The Long Hall', note: '250 at long tables; the whole house eats here on Sundays', host: 'Six cooks a night, by rota' }),
    space('hallkitchen', 'sharedkitchen', B(E1.hallKitchen), { name: 'Hall kitchen', note: 'Twelve-metre pass, bratt pans, a walk-in' }),
    space('restN', 'restaurant', E1.nDining.map(B), { name: 'North Light', note: '60 covers; this season: Wren’s vegetable menu', host: 'Wren and four neighbours, until March' }),
    space('kitN', 'sharedkitchen', B(E1.nKitchen), { name: 'Kitchen' }),
    space('restS', 'restaurant', E1.sDining.map(B), { name: 'Smoke and Salt', note: '60 covers; wood grill, long lunches', host: 'The grill crew' }),
    space('kitS', 'sharedkitchen', B(E1.sKitchen), { name: 'Kitchen' }),
    space('restW', 'restaurant', E1.wDining.map(B), { name: 'Noodle House', note: '70 covers; open till 1 am for the cast', host: 'Three households on floor 22' }),
    space('kitW', 'sharedkitchen', B(E1.wKitchen), { name: 'Kitchen' }),
    space('counter', 'restaurant', B(E1.counter), { name: 'The Counter', note: 'Fourteen seats at the pass; one cook, one menu', host: 'A new cook every month' }),
    space('bar', 'bar', E1.bar.map(B), { name: 'The Understudy', note: 'The house bar; open till the last cast member leaves', host: 'The bar rota' }),
    space('ice', 'cafe', B(E1.ice), { name: 'Ice and coffee window' }),
    space('cold', 'store', B(E1.coldN), { name: 'Goods in and cold rooms' }),
    space('ferment', 'sharedkitchen', B(E1.ferment), { name: 'Ferment room', note: 'Miso, kraut, vinegar' }),
    space('cookslib', 'library', B(E1.cooksLib), { name: 'Cooks’ library', note: 'Recipes from every season so far' }),
    space('store', 'store', B(CORNER.nw), { name: 'Dry store' }),
    space('cooks', 'lounge', B(CORNER.sw), { name: 'Cooks’ room', note: 'Lockers, whites, the rota board' }),
    space('back', 'corridor', B(NWLAND), { name: 'Service landing' }),
    space('foyer', 'lobby', B(SELAND), { name: 'Grand stair landing', note: 'The public arrive here' }),
  ],
  doors: [
    ...coreDoors('hub', 'hub'), ...podiumCoreDoors('back', 'foyer'),
    door('hub', 'street', { kind: 'opening', w: 4.8, at: [48, 33.6] }), door('hub', 'street', { kind: 'opening', w: 4.8, at: [48, 62.4] }), door('hub', 'street', { kind: 'opening', w: 4.8, at: [33.6, 48] }),
    door('street', 'foyer', { kind: 'opening', w: 3.0, at: [62.4, 64.2] }), door('street', 'back', { w: 1.2, at: [33.6, 31.8], into: 'back' }), door('street', 'back', { w: 1.2, at: [31.2, 33.6], into: 'back' }),
    door('street', 'hallroom', { kind: 'opening', w: 4.8, at: [67.2, 33.6] }), door('hallroom', 'foyer', { kind: 'double', w: 2.4, at: [64.8, 62.4], into: 'hallroom' }),
    door('hallkitchen', 'hallroom', { kind: 'opening', w: 2.0, at: [62.4, 36] }), door('hallkitchen', 'hallroom', { kind: 'opening', w: 2.0, at: [62.4, 60] }),
    door('hub', 'hallkitchen', { w: 1.2, at: [55.2, 37.2], into: 'hallkitchen' }), door('hub', 'hallkitchen', { w: 1.2, at: [55.2, 58.8], into: 'hallkitchen' }),
    door('street', 'restN', { kind: 'double', w: 1.8, at: [51.6, 30], into: 'restN' }), door('street', 'kitN', { w: 1.0, at: [42.4, 30], into: 'kitN' }), door('kitN', 'restN', { kind: 'opening', w: 1.2, at: [48, 21] }),
    door('street', 'restS', { kind: 'double', w: 1.8, at: [44.4, 66], into: 'restS' }), door('street', 'kitS', { w: 1.0, at: [53.6, 66], into: 'kitS' }), door('kitS', 'restS', { kind: 'opening', w: 1.2, at: [48, 75] }),
    door('street', 'restW', { kind: 'double', w: 1.8, at: [28.8, 51.6], into: 'restW' }), door('street', 'kitW', { w: 1.0, at: [28.8, 42.4], into: 'kitW' }), door('kitW', 'restW', { kind: 'opening', w: 1.2, at: [20, 48] }),
    door('street', 'counter', { kind: 'double', w: 1.6, at: [60, 30], into: 'counter' }), door('street', 'cold', { kind: 'double', w: 1.6, at: [37.2, 30], into: 'cold' }), door('cold', 'back', { kind: 'double', w: 1.6, at: [33.6, 26.4], into: 'cold' }),
    door('street', 'bar', { kind: 'opening', w: 3.0, at: [34.8, 66] }), door('street', 'bar', { kind: 'opening', w: 2.4, at: [28.8, 64.2] }), door('street', 'ice', { kind: 'opening', w: 3.0, at: [58.8, 66] }),
    door('street', 'ferment', { w: 1.0, at: [28.8, 37.2], into: 'ferment' }), door('street', 'cookslib', { kind: 'opening', w: 1.8, at: [28.8, 58.8] }),
    door('hub', 'store', { w: 1.2, at: [40.8, 37.2], into: 'store' }), door('hub', 'cooks', { w: 1.0, at: [40.8, 58.8], into: 'cooks' }), door('hub', 'cooks', { w: 1.0, at: [37.2, 55.2], into: 'cooks' }),
  ],
  windows: [
    wins('restN', 'W', [1.2, 18], 40.8, 4), wins('restN', 'E', [1.2, 22.8], 55.2, 5), wins('restN', 'N', [40.8, 55.2], 0, 3, 3.0),
    wins('restS', 'W', [73.2, 94.8], 40.8, 5), wins('restS', 'E', [78, 94.8], 55.2, 4), wins('restS', 'S', [40.8, 55.2], 96, 3, 3.0), wins('kitS', 'E', [72.6, 76.2], 55.2, 1, 1.8, 'high'),
    wins('restW', 'N', [1.2, 17], 40.8, 4), wins('restW', 'S', [1.2, 22.8], 55.2, 5), wins('restW', 'W', [40.8, 55.2], 0, 3, 3.0), wins('kitN', 'W', [20, 23.4], 40.8, 1, 1.8, 'high'), wins('kitW', 'N', [18.6, 23.4], 40.8, 1, 1.8, 'high'),
    wins('hallroom', 'N', [73, 95], 40.8, 5, 3.0), wins('hallroom', 'S', [73, 95], 55.2, 5, 3.0), wins('hallroom', 'E', [40.8, 55.2], 96, 3, 3.0), wins('hallroom', 'E', [33.6, 40.8], 72, 1, 4.2), wins('hallroom', 'E', [55.2, 62.4], 72, 1, 4.2),
    wins('counter', 'N', [55.2, 72], 24, 4), wins('counter', 'E', [24, 30], 72, 1, 3.0), wins('cold', 'N', [33.6, 40.8], 24, 1, 1.2, 'high'),
    wins('bar', 'S', [24, 40.8], 72, 4), wins('bar', 'W', [62.4, 72], 24, 2), wins('ice', 'S', [55.2, 62.4], 72, 1, 3.6),
    wins('ferment', 'W', [33.6, 40.8], 24, 1, 1.2, 'high'), wins('cookslib', 'W', [55.2, 62.4], 24, 1, 3.0), wins('street', 'E', [30, 33.6], 72, 1, 2.4),
  ],
  furniture: [
    // the Long Hall: long tables down the stub, round tables in the band
    fill([73.2, 41.4, 21.6, 13.2], 'table.long', { w: 6.0, dx: 7.0, dy: 3.2, m: 0.3 }), fill([65.2, 39.6, 6.0, 20.4], 'table.round', { dx: 3.0, dy: 3.4, m: 0.2 }),
    f('piano.upright', 70.3, 34.4, { rot: 90 }), 
    // hall kitchen: the pass runs along the hall side
    f('kitchen.pass', 61.5, 39.6, { rot: 90, w: 16.8, d: 0.8 }), f('island', 58.2, 40.2, { rot: 90, w: 6.0, d: 1.2 }), f('island', 58.2, 49.2, { rot: 90, w: 6.0, d: 1.2 }),
    against(B(E1.hallKitchen), 'W', 'range', 8.0), against(B(E1.hallKitchen), 'W', 'range', 9.2), against(B(E1.hallKitchen), 'W', 'range', 10.4), against(B(E1.hallKitchen), 'W', 'range', 11.6), against(B(E1.hallKitchen), 'W', 'counter', 12.8, { w: 3.6 }), against(B(E1.hallKitchen), 'W', 'oven', 16.6, { w: 1.2 }), against(B(E1.hallKitchen), 'W', 'oven', 18.0, { w: 1.2 }),
    against(B(E1.hallKitchen), 'N', 'fridge', 0.4, { w: 1.6, d: 1.6 }), against(B(E1.hallKitchen), 'N', 'fridge', 2.2, { w: 1.6, d: 1.6 }), against(B(E1.hallKitchen), 'N', 'shelves', 4.2, { w: 2.6 }),
    against(B(E1.hallKitchen), 'S', 'sink', 0.4, { w: 1.6 }), against(B(E1.hallKitchen), 'S', 'dishwasher', 2.2, { w: 1.2, d: 0.8 }), against(B(E1.hallKitchen), 'S', 'counter', 3.6, { w: 3.2 }), 
    // North Light
    kitchenKit(E1.nKitchen, 'N'), fill([41.4, 1.0, 13.2, 17.2], 'table.rest4', { dx: 3.0, dy: 3.0, m: 0.4 }), fill([49.0, 20.2, 5.4, 9.0], 'table.rest2', { dx: 2.2, dy: 2.6, m: 0.4 }), 
    // Smoke and Salt
    kitchenKit(E1.sKitchen, 'S'), fill([41.4, 77.8, 13.2, 17.2], 'table.rest4', { dx: 3.0, dy: 3.0, m: 0.4 }), fill([41.6, 66.8, 5.4, 9.0], 'table.rest2', { dx: 2.2, dy: 2.6, m: 0.4 }),
    // Noodle House: long shared tables
    kitchenKit(E1.wKitchen, 'W'), fill([1.0, 41.4, 16.2, 13.2], 'table.long', { w: 4.8, dx: 5.6, dy: 3.4, m: 0.4 }), fill([19.0, 49.0, 9.0, 5.4], 'table.rest2', { rot: 90, dx: 2.6, dy: 2.2, m: 0.4 }),
    // the Counter: fourteen stools at an L-shaped pass round an open kitchen
    f('bar.counter', 58.4, 26.6, { w: 9.0, rot: 0 }), against(B(E1.counter), 'N', 'range', 4.4), against(B(E1.counter), 'N', 'counter', 5.6, { w: 3.6 }), against(B(E1.counter), 'N', 'sink', 9.4), against(B(E1.counter), 'N', 'fridge', 10.6, { w: 1.2 }), f('table.rest2', 69.6, 25.0), f('table.rest2', 69.6, 27.6), f('coats', 55.3, 24.6, { rot: 270, w: 2.4 }),
    // goods in, ferment, cooks' library, dry store, cooks' room
    put(E1.coldN, 'fridge', 0.05, 0, { w: 1.8, d: 1.8 }), put(E1.coldN, 'fridge', 0.6, 0, { w: 1.8, d: 1.8 }), put(E1.coldN, 'shelves', 1, 0.6, { rot: 90, w: 2.4 }),
    put(E1.ferment, 'shelves', 0, 0.5, { rot: 270, w: 5.6 }), put(E1.ferment, 'counter', 1, 0.2, { rot: 90, w: 2.4 }),
    put(E1.cooksLib, 'bookshelf', 0.5, 0, { w: 3.6 }), put(E1.cooksLib, 'armchair', 0.2, 0.7, { rot: 120 }), put(E1.cooksLib, 'table.side', 0.6, 0.6), put(E1.cooksLib, 'bookshelf', 0.5, 1, { rot: 180, w: 3.6 }),
    put(CORNER.nw, 'shelves', 0, 0.5, { rot: 270, w: 5.6 }), put(CORNER.nw, 'shelves', 0.6, 0, { w: 3.6 }), put(CORNER.nw, 'shelves', 0.6, 0.5, { w: 3.6 }),
    put(CORNER.sw, 'locker', 0, 0.9, { rot: 270, w: 3.6 }), put(CORNER.sw, 'locker', 0.6, 1, { rot: 180, w: 3.0 }), put(CORNER.sw, 'bench', 0.6, 0.55), put(CORNER.sw, 'blackboard', 1, 0.8, { rot: 90 }),
    // the Understudy and the ice window
    f('bar.counter', 25.0, 66.3, { w: 7.2 }), fill([24.6, 68.6, 15.6, 2.8], 'table.cafe', { dx: 2.2, dy: 3, m: 0.2, rot: 0 }), f('sofa.2', 24.2, 63.0, { rot: 270 }), 
    put(E1.ice, 'counter', 0.5, 0.1, { w: 4.2, d: 0.9 }), put(E1.ice, 'fridge', 0.1, 1, { rot: 180, w: 1.2 }), put(E1.ice, 'fridge', 0.5, 1, { rot: 180, w: 1.2 }), put(E1.ice, 'counter', 0.95, 1, { rot: 180, w: 1.6 }),
    // the street and the landing
    ...[36, 58, 66].map((x) => f('bench.park', x, 32.9, { rot: 180 })), ...[38.5, 45.5].map((y) => f('plant', 29.0, y)), ...[32, 38, 56].map((x) => f('plant', x, 62.6)), f('blackboard', 56.2, 30.05, { w: 2.0 }), f('blackboard', 46.2, 65.9, { rot: 180, w: 2.0 }), f('blackboard', 28.85, 46.2, { rot: 270, w: 2.0 }),
    f('bench', 47.2, 54.5, { rot: 180 }), f('plant', 45.8, 41.0), f('plant', 49.7, 54.4), f('bootbench', 41.2, 34.0, { w: 3.0 }), f('plant', 54.4, 39.9), f('plant', 34.0, 41.2),
  ],
  notes: [note('The pass', [61.9, 48]), note('Residents step out here', [48, 35.2])],
});

// ---------------------------------------------------------------- level 5: the Works
const W5 = {
  wood: [40.8, 0, 14.4, 24], scenic: [0, 40.8, 24, 14.4], metal: [72, 40.8, 24, 14.4], clay: [40.8, 72, 14.4, 14.4], kiln: [40.8, 86.4, 14.4, 9.6],
  reh1: [33.6, 24, 13.2, 9.6], reh2: [49.2, 24, 22.8, 9.6], costume: [62.4, 33.6, 9.6, 13.2], textiles: [62.4, 49.2, 9.6, 13.2],
  music: [49.2, 62.4, 13.2, 9.6], wardrobe: [24, 62.4, 22.8, 9.6], props: [24, 33.6, 9.6, 13.2], print: [24, 49.2, 9.6, 13.2],
  cn: [46.8, 24, 2.4, 9.6], cs: [46.8, 62.4, 2.4, 9.6], cw: [24, 46.8, 9.6, 2.4], ce: [62.4, 46.8, 9.6, 2.4],
};
const works = floor({
  id: 'works', name: 'The Works: workshops and rehearsal', levels: 5, height: 5.4, plate: podiumPlate,
  description: 'The making floor, directly above the theatre it supplies. Wood, metal, clay, cloth and print each have a wing or a band; three rehearsal rooms face north; the costume store holds four thousand pieces. From the lift you look straight down four short passages into four workshops. Above this floor the building goes quiet.',
  spaces: [
    space('cross', 'lobby', [B(STRIP.n), B(STRIP.s), B(STRIP.w), B(STRIP.e), B(STRIP.mid), B(W5.cn), B(W5.cs), B(W5.cw), B(W5.ce)], { name: 'The crossing', note: 'Work in progress on show; ask whoever is there' }),
    space('wood', 'makerspace', B(W5.wood), { name: 'Wood workshop', note: 'Machines at the root, benches in the light at the tip', host: 'Tomas, Thursdays: inductions' }),
    space('scenic', 'makerspace', B(W5.scenic), { name: 'Scenery shop', note: 'Flats built flat, painted on the frame, sent down in the scenery lift', host: 'This season’s designer' }),
    space('metal', 'makerspace', B(W5.metal), { name: 'Metal workshop and forge', note: 'Welding bays behind screens' }),
    space('clay', 'makerspace', B(W5.clay), { name: 'Ceramics studio', note: 'Twelve wheels; the restaurants’ plates are thrown here' }),
    space('kiln', 'makerspace', B(W5.kiln), { name: 'Kiln and glaze room' }),
    space('reh1', 'rehearsal', B(W5.reh1), { name: 'Rehearsal room 1', note: 'Sprung floor, north light' }),
    space('reh2', 'rehearsal', B(W5.reh2), { name: 'Rehearsal room 2', note: 'The size of the ballroom, taped out on the floor' }),
    space('costume', 'makerspace', B(W5.costume), { name: 'Costume workshop', note: 'Cutting tables, six machines, a dye sink' }),
    space('textiles', 'makerspace', B(W5.textiles), { name: 'Textiles studio', note: 'Looms; mending circle on Mondays' }),
    space('music', 'music', B(W5.music), { name: 'Band room', note: 'The house band rehearses; drums stay set up' }),
    space('wardrobe', 'store', B(W5.wardrobe), { name: 'Costume store', note: 'Four thousand pieces on rails; residents borrow for parties' }),
    space('props', 'makerspace', B(W5.props), { name: 'Prop shop', note: 'Letters aged, cakes faked, taxidermy mended' }),
    space('print', 'makerspace', B(W5.print), { name: 'Print shop', note: 'Letterpress, riso, the nightly newspaper for level 3' }),
    space('tools', 'toollibrary', B(CORNER.ne), { name: 'Tool library', note: 'Borrow a drill for your loft' }),
    space('design', 'cowork', B(CORNER.sw), { name: 'Design room', note: 'The 1:25 model of all three theatre floors' }),
    space('tea', 'lounge', B(CORNER.se), { name: 'Tea point and first aid' }),
    space('materials', 'store', B(CORNER.nw), { name: 'Materials store', note: 'Offcuts, free to take' }),
    space('back', 'corridor', B(NWLAND), { name: 'Service landing', note: 'Scenery lift to the dock and all theatre floors' }),
    space('foyer', 'lobby', B(SELAND), { name: 'Grand stair landing', note: 'Neighbours from the cluster come up for classes' }),
  ],
  doors: [
    ...coreDoors('cross', 'cross'), ...podiumCoreDoors('back', 'foyer'),
    door('cross', 'wood', { kind: 'double', w: 1.8, at: [48, 24], into: 'wood' }), door('cross', 'scenic', { kind: 'double', w: 2.0, at: [24, 48], into: 'scenic' }), door('cross', 'metal', { kind: 'double', w: 1.8, at: [72, 48], into: 'metal' }), door('cross', 'clay', { kind: 'double', w: 1.8, at: [48, 72], into: 'clay' }),
    door('clay', 'kiln', { kind: 'double', w: 1.6, at: [48, 86.4], into: 'kiln' }),
    door('cross', 'reh1', { kind: 'double', w: 1.6, at: [46.8, 29], into: 'reh1' }), door('cross', 'reh2', { kind: 'double', w: 1.6, at: [49.2, 29], into: 'reh2' }), door('reh1', 'back', { kind: 'double', w: 1.6, at: [33.6, 28.8], into: 'reh1' }),
    door('cross', 'costume', { kind: 'double', w: 1.6, at: [67.2, 46.8], into: 'costume' }), door('cross', 'textiles', { kind: 'double', w: 1.6, at: [67.2, 49.2], into: 'textiles' }), door('textiles', 'foyer', { w: 1.0, at: [64.8, 62.4], into: 'textiles' }),
    door('cross', 'music', { kind: 'double', w: 1.6, at: [49.2, 67.2], into: 'music' }), door('cross', 'wardrobe', { kind: 'double', w: 1.6, at: [46.8, 67.2], into: 'wardrobe' }), door('music', 'foyer', { kind: 'double', w: 1.6, at: [62.4, 67.2], into: 'music' }),
    door('cross', 'props', { kind: 'double', w: 1.6, at: [28.8, 46.8], into: 'props' }), door('cross', 'print', { kind: 'double', w: 1.6, at: [28.8, 49.2], into: 'print' }), door('props', 'back', { kind: 'double', w: 1.6, at: [31.2, 33.6], into: 'props' }),
    door('cross', 'tools', { kind: 'opening', w: 3.0, at: [55.2, 37.2] }), door('cross', 'tools', { kind: 'opening', w: 3.0, at: [58.8, 40.8] }), door('cross', 'design', { kind: 'opening', w: 3.0, at: [40.8, 58.8] }), door('cross', 'design', { kind: 'opening', w: 3.0, at: [37.2, 55.2] }),
    door('cross', 'tea', { kind: 'opening', w: 3.0, at: [55.2, 58.8] }), door('cross', 'tea', { kind: 'opening', w: 3.0, at: [58.8, 55.2] }), door('cross', 'materials', { kind: 'double', w: 1.6, at: [40.8, 37.2], into: 'materials' }), door('cross', 'materials', { w: 1.0, at: [37.2, 40.8], into: 'materials' }),
      ],
  windows: [
    wins('wood', 'W', [1.2, 22.8], 40.8, 5), wins('wood', 'E', [1.2, 22.8], 55.2, 5), wins('wood', 'N', [40.8, 55.2], 0, 3, 3.0),
    wins('scenic', 'N', [1.2, 22.8], 40.8, 5), wins('scenic', 'S', [1.2, 22.8], 55.2, 5), wins('scenic', 'W', [40.8, 55.2], 0, 3, 3.0),
    wins('metal', 'N', [73.2, 94.8], 40.8, 5), wins('metal', 'S', [73.2, 94.8], 55.2, 5), wins('metal', 'E', [40.8, 55.2], 96, 3, 3.0),
    wins('clay', 'W', [73.2, 85.2], 40.8, 3), wins('clay', 'E', [73.2, 85.2], 55.2, 3), wins('kiln', 'S', [40.8, 55.2], 96, 2, 2.4, 'high'), wins('kiln', 'W', [87.6, 94.8], 40.8, 2, 1.8, 'high'), wins('kiln', 'E', [87.6, 94.8], 55.2, 2, 1.8, 'high'),
    wins('reh1', 'N', [33.6, 40.8], 24, 2, 2.4), wins('reh2', 'N', [55.2, 72], 24, 4, 3.0), wins('reh2', 'E', [24, 33.6], 72, 2, 3.0),
    wins('costume', 'E', [33.6, 40.8], 72, 2, 2.4), wins('textiles', 'E', [55.2, 62.4], 72, 2, 2.4), wins('music', 'S', [55.2, 62.4], 72, 1, 2.4, 'high'),
    wins('props', 'W', [33.6, 40.8], 24, 2, 2.4), wins('print', 'W', [55.2, 62.4], 24, 2, 2.4), wins('wardrobe', 'S', [24, 40.8], 72, 3, 1.5, 'high'),
  ],
  furniture: [
    // wood: machines by the door, benches toward the tip
    f('tablesaw', 44.6, 19.6), f('tablesaw', 50.0, 19.6), f('lathe', 41.2, 17.4, { rot: 270 }), f('workbench', 53.8, 15.2, { rot: 90, w: 2.4 }),
    fill([42.2, 2.2, 11.6, 12.6], 'workbench', { w: 2.4, d: 0.9, dx: 4.4, dy: 2.6, m: 0.2 }), against(B(W5.wood), 'W', 'toolwall', 20.4, { w: 3.0 }), against(B(W5.wood), 'E', 'shelves', 20.2, { w: 3.2 }), against(B(W5.wood), 'N', 'shelves', 0.6, { w: 3.6 }),
    // scenery shop: flats on the floor, the paint frame on the long wall
    f('set.flat', 2.0, 41.0, { w: 9.0 }), f('set.flat', 12.4, 41.0, { w: 9.0 }), f('stage', 3.0, 44.4, { w: 9.0, d: 4.8 }), f('stage', 13.4, 45.6, { w: 7.2, d: 3.6 }), f('workbench', 2.0, 53.6, { rot: 180, w: 3.6 }), f('workbench', 7.0, 53.6, { rot: 180, w: 3.6 }), f('tablesaw', 21.4, 52.6), f('shelves', 13.0, 54.6, { rot: 180, w: 6.0 }), f('sink.utility', 22.6, 41.4),
    // metal
    fill([74.0, 42.6, 12.0, 4.0], 'workbench', { w: 2.4, d: 0.9, dx: 4.0, dy: 3, m: 0.2 }), fill([74.0, 50.4, 12.0, 4.0], 'workbench', { w: 2.4, d: 0.9, dx: 4.0, dy: 3, m: 0.2 }),
    f('kiln', 93.2, 42.2, { w: 1.6, d: 1.6 }), f('lathe', 88.0, 41.2), f('lathe', 88.0, 54.0, { rot: 180 }), f('screen', 90.6, 46.0, { rot: 90, w: 3.0 }), f('workbench', 92.6, 49.6, { rot: 90, w: 3.0 }), f('toolwall', 72.1, 42.4, { rot: 270, w: 3.0 }), f('shelves', 72.1, 50.6, { rot: 270, w: 3.0 }),
    // clay
    fill([42.0, 73.6, 6.4, 11.6], 'wheel', { dx: 1.8, dy: 1.9, m: 0.2 }), f('table.long', 50.2, 74.2, { rot: 90, w: 4.8 }), f('table.long', 50.2, 80.2, { rot: 90, w: 4.8 }), against(B(W5.clay), 'E', 'sink.utility', 0.4), 
    f('kiln', 41.6, 93.6, { w: 1.5, d: 1.5 }), f('kiln', 43.8, 93.6, { w: 1.5, d: 1.5 }), f('kiln', 46.0, 93.6, { w: 1.5, d: 1.5 }), against(B(W5.kiln), 'E', 'shelves', 1.0, { w: 7.6 }), against(B(W5.kiln), 'W', 'shelves', 1.0, { w: 5.0 }), f('workbench', 46.0, 89.4, { w: 3.0, d: 1.2 }),
    // rehearsal rooms
    against(B(W5.reh1), 'S', 'mirrorwall', 0.6, { w: 10 }), against(B(W5.reh1), 'N', 'barre', 0.6, { w: 4 }), f('piano.upright', 34.0, 28.0, { rot: 270 }), f('chair', 45.4, 24.6), f('chair', 45.4, 25.4),
    against(B(W5.reh2), 'S', 'mirrorwall', 1.0, { w: 14 }), f('piano.grand', 69.4, 30.4, { rot: 180 }), f('stage', 52.8, 25.6, { w: 14.4, d: 6.4 }), f('desk', 50.0, 31.9, { rot: 180 }), ...[0, 1, 2, 3, 4].map((i) => f('chair', 70.4, 24.6 + i * 0.8, { rot: 90 })),
    // costume, textiles
    f('workbench', 64.4, 35.0, { w: 4.2, d: 1.5 }), f('workbench', 64.4, 38.6, { w: 4.2, d: 1.5 }), ...[0, 1, 2].map((i) => f('sewing', 70.8, 34.4 + i * 1.6, { rot: 90 })), f('sewing', 70.8, 41.4, { rot: 90 }), f('wardrobe', 62.5, 43.6, { rot: 270, w: 3.0 }), f('sink.utility', 66.0, 46.1, { rot: 180 }), f('mirrorwall', 68.0, 46.6, { rot: 180, w: 3.0 }),
    f('loom', 63.4, 50.2), f('loom', 65.6, 50.2), f('loom', 63.4, 52.4), f('loom', 65.6, 52.4), f('table.round', 64.2, 56.6), ...[0, 1, 2].map((i) => f('sewing', 70.8, 50.4 + i * 1.6, { rot: 90 })), f('shelves', 66.4, 61.9, { rot: 180, w: 4.0 }), f('armchair', 70.4, 58.6, { rot: 200 }),
    // band room, costume store
    f('drums', 59.8, 63.2), f('piano.upright', 49.4, 64.4, { rot: 270 }), f('stage', 54.0, 62.8, { w: 5.0, d: 3.0 }), ...[0, 1, 2, 3, 4].map((i) => f('chair', 51.4 + i * 1.1, 68.2, { rot: 180 })), f('shelves', 56.0, 71.5, { rot: 180, w: 4.0 }), f('sofa.2', 50.2, 71.0, { rot: 180 }),
    fill([25.0, 63.4, 20.6, 7.6], 'wardrobe', { w: 4.6, d: 0.6, dx: 5.2, dy: 1.7, m: 0.2 }),
    // props, print
    f('workbench', 24.1, 34.6, { rot: 270, w: 3.6 }), f('workbench', 24.1, 39.0, { rot: 270, w: 3.6 }), f('workbench', 27.6, 37.6, { w: 3.0, d: 1.4 }), f('shelves', 33.1, 37.4, { rot: 90, w: 5.6 }), f('kiln', 24.4, 44.6, { w: 1.2, d: 1.2 }), f('easel', 30.6, 43.4, { rot: 20 }), f('sink.utility', 27.0, 46.1, { rot: 180 }),
    f('printer', 25.0, 50.4, { w: 1.8, d: 1.2 }), f('printer', 25.0, 53.0, { w: 1.8, d: 1.2 }), f('printer', 25.0, 55.6, { w: 1.8, d: 1.2 }), f('workbench', 29.4, 52.0, { w: 2.8, d: 1.4 }), f('shelves', 33.1, 50.6, { rot: 90, w: 5.0 }), f('drawingtable', 26.0, 60.9, { rot: 180 }), f('airer', 30.2, 58.4, { w: 2.4 }),
    // hub corners and the crossing
    put(CORNER.ne, 'toolwall', 0.5, 0, { w: 5.6 }), put(CORNER.ne, 'toolwall', 1, 0.5, { rot: 90, w: 4.0 }), put(CORNER.ne, 'reception', 0.4, 0.55, { w: 3.0 }), put(CORNER.ne, 'shelves', 0.8, 1, { rot: 180, w: 2.0 }),
    put(CORNER.sw, 'table.long', 0.4, 0.4, { w: 4.2 }), put(CORNER.sw, 'drawingtable', 0, 1, { rot: 180 }), put(CORNER.sw, 'shelves', 1, 1, { rot: 180, w: 2.6 }),
    put(CORNER.se, 'counter', 0.9, 1, { rot: 180, w: 3.0 }), put(CORNER.se, 'sink', 0.85, 1, { rot: 180 }), put(CORNER.se, 'table.round', 0.85, 0.15), put(CORNER.se, 'sofa.2', 0, 0.9, { rot: 270 }), put(CORNER.se, 'cupboard', 1, 0.5, { rot: 90 }),
    put(CORNER.nw, 'shelves', 0, 0.2, { rot: 270, w: 5.0 }), put(CORNER.nw, 'shelves', 0.7, 0, { w: 3.6 }), put(CORNER.nw, 'shelves', 0.5, 0.45, { w: 3.6 }),
    f('bench', 47.2, 54.5, { rot: 180 }), f('plant', 45.8, 41.0), f('set.table', 43.0, 35.6), f('easel', 51.6, 35.0), f('workbench', 42.0, 59.0, { w: 2.4 }), f('loom', 51.8, 57.6), f('plant', 34.2, 47.0), f('bench', 61.8, 51.0, { rot: 90 }), f('set.flat', 56.0, 43.0, { rot: 90, w: 3.0 }),
  ],
  notes: [note('On show this week', [48, 37.8])],
});

// ---------------------------------------------------------------- level 6: the library floor (the quiet buffer between the Works and the first homes)
const WN = [40.8, 0, 14.4, 33.6], WE = [62.4, 40.8, 33.6, 14.4], WS = [40.8, 62.4, 14.4, 33.6], WW = [0, 40.8, 33.6, 14.4];
const TERR = {
  ne: [[55.2, 24], [72, 24], [72, 40.8], [62.4, 40.8], [62.4, 33.6], [55.2, 33.6]],
  se: [[62.4, 55.2], [72, 55.2], [72, 72], [55.2, 72], [55.2, 62.4], [62.4, 62.4]],
  sw: [[24, 55.2], [33.6, 55.2], [33.6, 62.4], [40.8, 62.4], [40.8, 72], [24, 72]],
  nw: [[24, 24], [40.8, 24], [40.8, 33.6], [33.6, 33.6], [33.6, 40.8], [24, 40.8]],
};
const L6 = {
  stacks: [40.8, 12, 14.4, 21.6], reading: [40.8, 0, 14.4, 12],
  eCorr: [62.4, 40.8, 16.8, 2.4], work: [62.4, 43.2, 16.8, 12], seminar: [79.2, 40.8, 16.8, 14.4],
  sCorr: [40.8, 62.4, 2.4, 33.6], suitePoly: (i) => { const y = 62.4 + i * 8.4; return [[43.2, y], [55.2, y], [55.2, y + 8.4], [46.8, y + 8.4], [46.8, y + 5.4], [43.2, y + 5.4]]; },
  wCorr: [16.8, 40.8, 16.8, 2.4], clinic: [16.8, 43.2, 16.8, 12], quiet: [0, 40.8, 16.8, 14.4],
};
const libraryHub = towerHub({
  ne: { name: 'Newspaper corner', note: 'Papers, chess, the returns trolley', host: 'The librarians' },
  sw: { name: 'Guests’ sitting room', note: 'Visitors’ keys hang here' },
  se: { name: 'Reading porch', note: 'Open to the air' }, nw: { name: 'Book store and bindery' },
});
const library = floor({
  id: 'library', name: 'Library floor', levels: 6, height: 4.2, plate: podiumPlate,
  description: 'The first tower floor, and a deliberate cushion of quiet between the workshops below and the first homes above: a library and reading room, workrooms, a clinic, and four guest suites for residents’ visitors. Outside, the podium roof is four planted terraces.',
  spaces: [
    ...libraryHub.spaces,
    space('stacks', 'library', B(L6.stacks), { name: 'Library', note: '40,000 books and every script the house has played', host: 'Three librarians, residents' }),
    space('reading', 'library', B(L6.reading), { name: 'Reading room', note: 'Silent; light from three sides' }),
    space('ecorr', 'corridor', B(L6.eCorr), { name: 'Passage', label: false }),
    space('work', 'cowork', B(L6.work), { name: 'Workrooms', note: 'Desks by the day; two phone rooms' }),
    space('seminar', 'classroom', B(L6.seminar), { name: 'Seminar room', note: 'Language tables, evening talks, the script circle' }),
    space('scorr', 'corridor', B(L6.sCorr), { name: 'Guests’ passage', label: false }),
    ...[0, 1, 2, 3].map((i) => space('sbath' + (i + 1), 'bath', rect(43.2, 62.4 + i * 8.4 + 5.4, 3.6, 3.0), { name: 'Bath', label: false })),
    ...[0, 1, 2, 3].map((i) => space('suite' + (i + 1), 'guestsuite', L6.suitePoly(i), { name: `Guest suite ${i + 1}`, note: i === 0 ? 'Booked by any resident, up to two weeks' : i === 3 ? 'The one at the tip: three windows' : undefined })),
    space('wcorr', 'corridor', B(L6.wCorr), { name: 'Passage', label: false }),
    space('clinic', 'clinic', B(L6.clinic), { name: 'Clinic and physiotherapy', note: 'A nurse four mornings; performers’ physio after shows' }),
    space('quiet', 'lounge', B(L6.quiet), { name: 'Listening room', note: 'Records, headphones, deep chairs' }),
    space('tne', 'roofgarden', TERR.ne, { name: 'Reading terrace', note: 'Morning sun' }), space('tse', 'roofgarden', TERR.se, { name: 'Guests’ terrace' }),
    space('tsw', 'roofgarden', TERR.sw, { name: 'Physic garden', note: 'Herbs for the clinic and the kitchens' }), space('tnw', 'roofgarden', TERR.nw, { name: 'Quiet lawn' }),
  ],
  doors: [
    ...libraryHub.doors,
    door('landing', 'stacks', { kind: 'double', w: 1.8, at: [48, 33.6], into: 'stacks' }), door('stacks', 'reading', { kind: 'double', w: 1.8, at: [48, 12], into: 'reading' }),
    door('stacks', 'tne', { kind: 'glazed', w: 2.4, at: [55.2, 28.8] }), door('stacks', 'tnw', { kind: 'glazed', w: 2.4, at: [40.8, 28.8] }),
    door('landing', 'ecorr', { kind: 'opening', w: 2.0, at: [62.4, 42] }), door('ecorr', 'work', { kind: 'double', w: 1.6, at: [68, 43.2], into: 'work' }), door('ecorr', 'seminar', { kind: 'double', w: 1.6, at: [79.2, 42], into: 'seminar' }),
    door('landing', 'scorr', { kind: 'opening', w: 2.0, at: [42, 62.4] }), ...[0, 1, 2, 3].map((i) => door('scorr', 'suite' + (i + 1), { w: 0.95, at: [43.2, 64.2 + i * 8.4], into: 'suite' + (i + 1) })), ...[0, 1, 2, 3].map((i) => door('suite' + (i + 1), 'sbath' + (i + 1), { kind: 'sliding', w: 0.85, at: [46.8, 62.4 + i * 8.4 + 6.6] })),
    door('landing', 'wcorr', { kind: 'opening', w: 2.0, at: [33.6, 42] }), door('wcorr', 'clinic', { w: 1.0, at: [28, 43.2], into: 'clinic' }), door('wcorr', 'quiet', { kind: 'double', w: 1.6, at: [16.8, 42], into: 'quiet' }),
    door('suite1', 'tse', { kind: 'glazed', w: 2.4, at: [55.2, 67.2] }), door('clinic', 'tsw', { kind: 'glazed', w: 2.4, at: [28.8, 55.2] }), door('wcorr', 'tnw', { kind: 'glazed', w: 1.2, at: [28.8, 40.8] }),
  ],
  windows: [
    ...libraryHub.windows,
    wins('stacks', 'W', [12, 24], 40.8, 3), wins('stacks', 'E', [12, 24], 55.2, 3), wins('reading', 'W', [0, 12], 40.8, 3, 3.0), wins('reading', 'E', [0, 12], 55.2, 3, 3.0), wins('reading', 'N', [40.8, 55.2], 0, 3, 3.6),
    wins('ecorr', 'N', [72, 79.2], 40.8, 1, 3.0), wins('work', 'S', [72, 79.2], 55.2, 2, 2.4), wins('seminar', 'N', [79.2, 96], 40.8, 4), wins('seminar', 'S', [79.2, 96], 55.2, 4), wins('seminar', 'E', [40.8, 55.2], 96, 3, 3.0),
    ...[0, 1, 2, 3].map((i) => wins('suite' + (i + 1), 'E', [62.4 + i * 8.4 + (i === 0 ? 9.6 : 0), 62.4 + (i + 1) * 8.4], 55.2, i === 0 ? 0 : 2, 2.4)), wins('suite4', 'S', [43.2, 55.2], 96, 2, 3.0), wins('scorr', 'W', [72, 96], 40.8, 5, 1.8),
    wins('wcorr', 'N', [16.8, 24], 40.8, 1, 3.0), wins('clinic', 'S', [16.8, 24], 55.2, 1, 3.0), wins('quiet', 'N', [0, 16.8], 40.8, 3), wins('quiet', 'S', [0, 16.8], 55.2, 3), wins('quiet', 'W', [40.8, 55.2], 0, 2, 3.6),
  ].filter(Boolean),
  furniture: [
    ...libraryHub.furniture,
    // library: stacks in rows, reading tables at the tip
    fill([42.0, 13.6, 12.0, 12.6], 'bookshelf', { w: 4.6, d: 0.6, dx: 6.2, dy: 1.8, m: 0.2 }), f('reception', 44.2, 30.2, { w: 3.0 }), f('printer', 53.6, 31.6, { rot: 90 }), f('armchair', 41.4, 27.4, { rot: 100 }), f('armchair', 53.6, 27.4, { rot: 260 }),
    fill([42.0, 1.2, 12.0, 9.6], 'table.long', { w: 4.6, dx: 6.2, dy: 3.0, m: 0.2 }), f('bookshelf', 41.0, 11.5, { rot: 180, w: 5.4 }), f('bookshelf', 49.6, 11.5, { rot: 180, w: 5.4 }),
    // workrooms and seminar room
    fill([63.2, 44.6, 10.6, 9.6], 'desk', { dx: 2.6, dy: 2.4, m: 0.2 }), f('sofa.2', 76.2, 44.0, { rot: 90 }), f('printer', 76.6, 52.0, { rot: 90 }), f('plant', 78.3, 54.3),
    f('table.long', 83.4, 44.6, { w: 8.4, d: 2.4 }), f('table.long', 83.4, 49.4, { w: 8.4, d: 2.4 }), f('blackboard', 79.3, 45.6, { rot: 270, w: 4.8 }), f('bookshelf', 79.6, 54.75, { rot: 180, w: 3.0 }),
    // guest suites: a bed, a bath, a table by the window
    ...[0, 1, 2, 3].flatMap((i) => { const y = 62.4 + i * 8.4; return [f('bed.queen', 51.2, y + 0.2), f('bedside', 50.7, y + 0.2), f('bedside', 52.85, y + 0.2), f('wardrobe', 45.4, y + 0.15, { w: 2.4 }), f('sofa.2', 48.0, y + 7.3, { rot: 180 }), f('table.coffee', 48.2, y + 6.2), f('table.dining4', 52.6, y + 5.4), f('bath', 43.35, y + 5.55), f('basin', 44.6, y + 5.5), f('wc', 46.0, y + 7.4, { rot: 90 }), f('shower', 44.4, y + 7.4)]; }),
    // clinic, listening room
    f('reception', 30.2, 44.0, { w: 2.4 }), f('couch.exam', 17.4, 44.0), f('couch.exam', 19.6, 44.0), f('massage', 22.6, 44.2), f('desk', 17.2, 53.0, { rot: 180 }), f('basin', 21.0, 54.6, { rot: 180 }), f('bench', 31.0, 52.6, { rot: 90 }), f('screen', 21.4, 46.6, { rot: 90, w: 2.4 }), f('mat', 25.2, 50.6), f('mat', 26.2, 50.6), f('weights', 28.4, 53.0),
    f('sofa.3', 2.0, 42.0), f('sofa.3', 2.0, 53.2, { rot: 180 }), f('armchair', 0.8, 46.4, { rot: 270 }), f('armchair', 0.8, 48.6, { rot: 270 }), f('table.coffee', 4.2, 47.6, { rot: 90 }), fill([7.6, 44.2, 8.0, 8.0], 'armchair', { dx: 2.4, dy: 2.6, m: 0.2 }), f('shelves', 9.0, 40.9, { w: 6.0 }), 
    // roof terraces
    f('tree', 65.4, 25.4), f('bench.park', 57.0, 31.6, { rot: 180 }), f('table.cafe', 66.6, 31.0), f('table.cafe', 68.8, 35.6), f('planter', 71.3, 26, { rot: 90, w: 6 }), f('lounger', 63.4, 36.4),
    f('tree', 66.0, 66.4), f('table.round', 63.4, 57.0), f('planter', 58, 71.3, { rot: 180, w: 6 }), f('bench.park', 70.9, 62, { rot: 90 }),
    fill([25.2, 63.4, 13.6, 7.6], 'herbbed', { dx: 2.4, dy: 3.6, m: 0.2 }), f('tree.small', 25.4, 56.4), f('bench.park', 30.4, 55.5), f('raintank', 31.4, 59.6),
    f('lawn', 25.2, 25.2, { w: 13.2, d: 7.2 }), f('tree', 26.0, 34.6), f('bench.park', 34.6, 32.6, { rot: 180 }), f('lounger', 28.4, 27.0, { rot: 20 }), f('lounger', 30.0, 27.4, { rot: 340 }),
  ],
  notes: [note('Silence past this door', [48, 13.6])],
});

// ---------------------------------------------------------------- level 17: the bath house
const baths = (() => {
  const hub = towerHub({
    ne: { name: 'Towel room', note: 'Robes, towels, a tea urn', host: 'The bath keepers' }, sw: { name: 'Hair and dry room', note: 'Mirrors, dryers, a bench in the sun' },
    se: { name: 'Cooling porch', note: 'Step out between rounds' }, nw: { name: 'Linen and plant' },
  });
  const change = [16.8, 40.8, 16.8, 14.4], tea = [0, 40.8, 16.8, 14.4], hot = [62.4, 40.8, 19.2, 14.4], steam = [81.6, 40.8, 14.4, 14.4];
  return floor({
    id: 'baths', name: 'Bath house', levels: 17, height: 4.2,
    description: 'A whole floor of water between the lower and middle neighbourhoods, sixty metres up: a 20 m pool in the north wing, hot rooms in the east, a tea room in the west and open-air tubs on the south wing. Open from six until midnight; the cast come up after the last loop.',
    spaces: [
      ...hub.spaces,
      space('pool', 'pool', B(WN), { name: 'Swimming hall', note: '20 m, four lanes, 28 °C; glazed on three sides', host: 'The bath keepers' }),
      space('hot', 'spa', B(hot), { name: 'Warm baths', note: 'Hot pool 38 °, cold plunge 12 °, heated stone benches' }),
      space('steam', 'sauna', B(steam), { name: 'Sauna and steam', note: 'Wood-lined; ladle and bucket; a window to the east' }),
      space('change', 'spa', B(change), { name: 'Changing and showers', note: 'Lockers for 80; cubicles for those who want them' }),
      space('tea', 'lounge', B(tea), { name: 'Tea room and rest', note: 'Daybeds, blankets, no talking after ten' }),
      space('open', 'roofgarden', B(WS), { name: 'Open-air baths', note: 'Three hot tubs under the sky, a cold barrel, cedar screens', planting: 0.2 }),
    ],
    doors: [
      ...hub.doors,
      door('landing', 'change', { kind: 'double', w: 1.6, at: [33.6, 45], into: 'change' }), door('landing', 'change', { kind: 'double', w: 1.6, at: [33.6, 51], into: 'change' }), door('change', 'tea', { kind: 'double', w: 1.6, at: [16.8, 48], into: 'tea' }),
      door('landing', 'pool', { kind: 'double', w: 1.8, at: [48, 33.6], into: 'pool' }), door('landing', 'hot', { kind: 'double', w: 1.8, at: [62.4, 48], into: 'hot' }), door('hot', 'steam', { w: 1.0, at: [81.6, 44.4], into: 'steam' }), door('hot', 'steam', { w: 1.0, at: [81.6, 51.6], into: 'steam' }),
      door('landing', 'open', { kind: 'glazed', w: 3.0, at: [48, 62.4] }),
    ],
    windows: [
      ...hub.windows,
      wins('pool', 'W', [1.2, 32.4], 40.8, 7, 3.0), wins('pool', 'E', [1.2, 32.4], 55.2, 7, 3.0), wins('pool', 'N', [40.8, 55.2], 0, 3, 3.6),
      wins('hot', 'N', [63.6, 81.6], 40.8, 4), wins('hot', 'S', [63.6, 81.6], 55.2, 4), wins('steam', 'E', [40.8, 55.2], 96, 2, 1.8), wins('steam', 'N', [82, 96], 40.8, 2, 1.2, 'high'), wins('steam', 'S', [82, 96], 55.2, 2, 1.2, 'high'),
      wins('change', 'N', [17, 33], 40.8, 4, 1.5, 'high'), wins('change', 'S', [17, 33], 55.2, 4, 1.5, 'high'), wins('tea', 'N', [0.6, 16.4], 40.8, 3, 3.0), wins('tea', 'S', [0.6, 16.4], 55.2, 3, 3.0), wins('tea', 'W', [40.8, 55.2], 0, 2, 3.6),
    ],
    furniture: [
      ...hub.furniture,
      // towel room, hair room, cooling porch
      against(B(CORNER.ne), 'S', 'locker', 0.4, { w: 3.0 }), put(CORNER.ne, 'counter', 0, 0.2, { rot: 270, w: 2.4 }), put(CORNER.ne, 'bench', 0.7, 0.4), put(CORNER.ne, 'armchair', 0.9, 0.75, { rot: 200 }),
      against(B(CORNER.sw), 'N', 'mirrorwall', 0.4, { w: 4.0 }), put(CORNER.sw, 'basin.double', 0.1, 0.12, {}), put(CORNER.sw, 'basin.double', 0.6, 0.12, {}), put(CORNER.sw, 'bench', 0.3, 0.9, { rot: 180 }), put(CORNER.sw, 'stool', 0.2, 0.3), put(CORNER.sw, 'stool', 0.6, 0.3),
      put(CORNER.se, 'plunge', 0.85, 0.15), put(CORNER.se, 'bench.park', 0.1, 0.95, { rot: 180 }), put(CORNER.se, 'lounger', 0.9, 0.9), put(CORNER.se, 'tree.small', 0.4, 0.4),
      // swimming hall
      f('pool.lap', 43.6, 4.0, { w: 9.0, d: 20 }), ...[0, 1, 2, 3, 4].map((i) => f('lounger', 41.6 + i * 1.4, 0.8, {})), f('bench', 41.0, 12, { rot: 270 }), f('bench', 54.7, 12, { rot: 90 }), f('shower', 41.2, 31.8), f('shower', 42.3, 31.8), f('hottub', 51.4, 26.6), f('plant', 54.4, 32.6), f('plant', 41.1, 25.6), f('lounger', 41.6, 27.0),
      // warm baths
      f('pool', 64.4, 43.0, { w: 8.0, d: 5.0 }), f('plunge', 74.6, 42.4, { w: 2.2, d: 2.2 }), f('hottub', 77.6, 46.4, { w: 3.0, d: 3.0 }), f('sauna.bench', 64.4, 53.4, { rot: 180, w: 7.0 }), f('sauna.bench', 73.0, 53.4, { rot: 180, w: 5.0 }), f('shower', 62.6, 49.6), f('shower', 62.6, 50.8), f('plant', 80.6, 41.2), f('lounger', 74.6, 49.4, { rot: 90 }),
      // sauna and steam
      f('sauna.bench', 82.2, 41.0, { w: 6.0 }), f('sauna.bench', 82.2, 42.4, { w: 6.0 }), f('stove', 88.6, 41.2), f('sauna.bench', 82.2, 53.8, { rot: 180, w: 6.0 }), f('sauna.bench', 82.2, 52.4, { rot: 180, w: 6.0, d: 1.0 }), f('set.flat', 81.8, 48.0, { w: 8.0, d: 0.1 }), f('plunge', 91.4, 46.4, { w: 2.4, d: 2.4 }), f('bench', 94.9, 43.0, { rot: 90 }), f('bench', 94.9, 51.4, { rot: 90 }), f('shower', 90.0, 41.0), f('shower', 91.2, 41.0),
      // changing
      fill([17.6, 41.4, 9.6, 13.2], 'locker', { w: 3.6, d: 0.6, dx: 4.6, dy: 2.4, m: 0.2 }), ...[0, 1, 2, 3, 4].map((i) => f('shower', 28.2 + i * 1.05, 41.0)), ...[0, 1, 2].map((i) => f('wc', 28.6 + i * 1.3, 54.4, { rot: 180 })), f('basin.double', 28.2, 51.2, { rot: 0 }), f('bench', 28.6, 46.6), f('bench', 28.6, 48.4), 
      // tea room
      fill([1.0, 42.0, 5.0, 12.0], 'lounger', { dx: 1.5, dy: 2.6, m: 0.2 }), f('table.round', 8.4, 46.8), f('counter', 12.6, 41.0, { w: 3.6 }), f('sink', 13.0, 41.0), f('sofa.3', 11.0, 53.2, { rot: 180 }), f('armchair', 13.8, 50.4, { rot: 220 }), f('table.coffee', 11.4, 51.6), f('stove', 15.9, 47.6, { rot: 90 }), f('plant', 0.4, 41.2), f('bookshelf', 6.6, 54.7, { rot: 180, w: 3.0 }),
      // open-air baths
      f('hottub', 42.4, 66.0, { w: 3.0, d: 3.0 }), f('hottub', 50.2, 71.6, { w: 3.0, d: 3.0 }), f('hottub', 42.6, 78.6, { w: 3.0, d: 3.0 }), f('plunge', 51.6, 64.6, { w: 1.8, d: 1.8 }), f('pergola', 41.8, 84.6, { w: 12.4, d: 5.0 }), ...[0, 1, 2, 3, 4].map((i) => f('lounger', 42.6 + i * 2.2, 86.0)), f('firepit', 47.3, 92.6), f('bench.park', 44.0, 94.6, { rot: 180 }), f('bench.park', 50.2, 94.6, { rot: 180 }),
      f('tree.small', 51.6, 79.6), f('tree.small', 41.4, 73.0), f('shower', 53.9, 68.0, { rot: 90 }), f('hedge', 46.2, 75.4, { w: 3.0 }), f('hedge', 47.0, 70.0, { rot: 90, w: 3.0 }),
    ],
    notes: [note('Shoes off here', [36.4, 48])],
  });
})();

// ---------------------------------------------------------------- level 28: the sky garden
const skyGarden = (() => {
  const hub = towerHub({
    ne: { name: 'Seed library', note: 'Drawers of saved seed, labelled by floor', host: 'The gardeners' }, sw: { name: 'Garden room', note: 'Boots, a long table, the planting calendar' },
    se: { name: 'Bee porch', note: 'Two hives; honey in September' }, nw: { name: 'Tool and soil store' },
  });
  const tea = [62.4, 40.8, 12, 14.4], potting = [74.4, 40.8, 9.6, 14.4], tip = [84, 40.8, 12, 14.4];
  return floor({
    id: 'skygarden', name: 'Sky garden', levels: 28, height: 5.4,
    description: 'A cut through the tower a hundred metres up, between the middle and upper neighbourhoods. The north wing is a glasshouse that feeds the restaurants through the winter; the south and west wings are open to the wind: an orchard and a meadow. A tea house looks east.',
    spaces: [
      ...hub.spaces,
      space('glass', 'growing', B(WN), { name: 'Glasshouse', note: 'Tomatoes, citrus, salad all winter; picked at four for the kitchens', host: 'Twelve gardeners, two shifts a week each', planting: 0.15 }),
      space('teahouse', 'cafe', B(tea), { name: 'Tea house', note: 'Tisanes from the beds outside', host: 'Whoever picked that morning' }),
      space('potting', 'growing', B(potting), { name: 'Potting shed and propagation', note: 'Heated benches, 4,000 seedlings in March', planting: false }),
      space('teagarden', 'skypark', B(tip), { name: 'Tea garden', note: 'Mint, verbena, chamomile' }),
      space('orchard', 'skypark', B(WS), { name: 'Orchard', note: 'Forty espaliered apples and pears; a swing' }),
      space('meadow', 'skypark', B(WW), { name: 'Meadow', note: 'Uncut until August; hammocks' }),
    ],
    doors: [
      ...hub.doors,
      door('landing', 'glass', { kind: 'double', w: 1.8, at: [48, 33.6], into: 'glass' }), door('landing', 'teahouse', { kind: 'double', w: 1.8, at: [62.4, 48], into: 'teahouse' }),
      door('teahouse', 'potting', { w: 1.0, at: [74.4, 52], into: 'potting' }), door('potting', 'teagarden', { kind: 'glazed', w: 2.4, at: [84, 48] }), door('teahouse', 'potting', { kind: 'opening', w: 1.6, at: [74.4, 43.4] }),
      door('landing', 'orchard', { kind: 'glazed', w: 3.0, at: [48, 62.4] }), door('landing', 'meadow', { kind: 'glazed', w: 3.0, at: [33.6, 48] }),
    ],
    windows: [
      ...hub.windows,
      wins('glass', 'W', [0.6, 33], 40.8, 9, 3.0, 'full'), wins('glass', 'E', [0.6, 33], 55.2, 9, 3.0, 'full'), wins('glass', 'N', [40.8, 55.2], 0, 3, 4.0, 'full'),
      wins('teahouse', 'N', [62.6, 74.2], 40.8, 3, 3.0), wins('teahouse', 'S', [62.6, 74.2], 55.2, 3, 3.0), wins('potting', 'N', [74.4, 84], 40.8, 2, 3.0), wins('potting', 'S', [74.4, 84], 55.2, 2, 3.0), wins('potting', 'E', [41, 45], 84, 1, 2.4), wins('potting', 'E', [51, 55], 84, 1, 2.4),
    ],
    furniture: [
      ...hub.furniture,
      put(CORNER.ne, 'cupboard', 0, 0.3, { rot: 270, w: 3.6 }), against(B(CORNER.ne), 'S', 'shelves', 0.4, { w: 3.0 }), put(CORNER.ne, 'table.dining4', 0.8, 0.3), put(CORNER.ne, 'plant', 1, 1),
      put(CORNER.sw, 'table.long', 0.6, 0.6, { w: 4.2 }), against(B(CORNER.sw), 'N', 'bootbench', 0.4, { w: 3.0 }), 
      put(CORNER.se, 'beehive', 0.9, 0.1), put(CORNER.se, 'beehive', 0.9, 0.25), put(CORNER.se, 'herbbed', 0.2, 0.9, { rot: 90 }), put(CORNER.se, 'bench.park', 0.9, 0.95, { rot: 180 }), put(CORNER.se, 'tree.small', 0.3, 0.3),
      // glasshouse: beds either side of a central path, citrus at the tip
      fill([41.6, 8.4, 4.6, 23.6], 'herbbed.high', { w: 4.4, d: 1.2, dx: 5, dy: 2.2, m: 0.1 }), fill([49.8, 8.4, 4.6, 23.6], 'herbbed.high', { w: 4.4, d: 1.2, dx: 5, dy: 2.2, m: 0.1 }),
      f('tree.small', 41.6, 0.8), f('tree.small', 45.0, 1.4), f('tree.small', 49.2, 0.8), f('tree.small', 52.6, 1.6), f('tree.small', 43.0, 4.6), f('tree.small', 51.0, 4.8), f('bench.park', 47.1, 5.6), f('raintank', 41.2, 31.4), f('sink.utility', 54.5, 32.4, { rot: 90 }),
      // tea house, potting shed, tea garden
      f('counter', 63.0, 41.0, { w: 4.2 }), f('sink', 63.4, 41.0), f('stove', 68.0, 41.0), fill([63.4, 44.4, 10.0, 9.6], 'table.cafe', { dx: 2.5, dy: 3.2, m: 0.2 }), 
      fill([75.2, 42.0, 8.0, 12.0], 'workbench', { w: 3.2, d: 1.0, dx: 4.2, dy: 2.6, m: 0.2 }), f('sink.utility', 74.6, 46.6, { rot: 270 }), f('shelves', 75.0, 54.7, { rot: 180, w: 3.0 }),
      fill([85.0, 42.0, 10.0, 12.0], 'herbbed', { dx: 2.2, dy: 3.4, m: 0.2 }), f('bench.park', 94.6, 47.0, { rot: 90 }),
      // orchard
      fill([41.8, 64.4, 12.4, 20], 'tree.small', { dx: 3.4, dy: 3.6, m: 0.2 }), f('swing', 46.4, 86.6), f('bench.park', 42.0, 91.4), f('bench.park', 52.0, 91.4), f('table.long', 46.2, 92.6), f('compost', 41.2, 94.6), f('beehive', 54.2, 94.8), f('raintank', 53.0, 62.8),
      // meadow
      f('lawn', 1.0, 41.6, { w: 31.2, d: 12.8 }), f('tree', 4.0, 42.4), f('tree', 14.6, 50.6), f('tree.small', 24.4, 42.0), ...[0, 1, 2].map((i) => f('lounger', 8.6 + i * 1.6, 44.6, { rot: 20 - i * 15 })), f('firepit', 22.0, 50.0), f('bench.park', 20.4, 52.6, { rot: 200 }), f('bench.park', 24.4, 51.6, { rot: 110 }), f('pergola', 28.4, 42.0, { w: 4.6, d: 4.0 }), f('table.round', 29.6, 42.8), f('hedge', 0.4, 46, { rot: 90, w: 4.0 }),
    ],
  });
})();

// ---------------------------------------------------------------- level 39: the roof
const roof = floor({
  id: 'roof', name: 'Roof garden', levels: 39, height: 3.0, roof: true,
  description: 'A hundred and fifty metres up: growing beds, a greenhouse and an outdoor kitchen on the north and south wings, solar on the east and west, and the rainwater that feeds the baths.',
  spaces: [
    space('beds', 'roofgarden', B(WN), { name: 'Kitchen garden', note: 'Sixty beds; one per two homes, the rest for the restaurants', planting: false }),
    space('solarE', 'pv', B(WE), { name: 'Solar roof east', planting: false }), space('solarW', 'pv', B(WW), { name: 'Solar roof west', planting: false }),
    space('summer', 'roofgarden', B(WS), { name: 'Summer roof', note: 'Outdoor kitchen, long table, an open-air cinema sheet', planting: 0.15 }),
    space('top', 'roofgarden', [B(STRIP.n), B(STRIP.s), B(STRIP.w), B(STRIP.e), B(STRIP.mid), B(CORNER.ne), B(CORNER.nw), B(CORNER.se), B(CORNER.sw)], { name: 'Roof terrace', note: 'Lift lobby under a glass canopy', planting: 0.1 }),
  ],
  furniture: [
    fill([41.8, 1.2, 12.4, 22.8], 'herbbed', { dx: 2.2, dy: 3.4, m: 0.1 }), f('greenhouse', 41.6, 25.4, { w: 5.0, d: 7.0 }), f('compost', 53.6, 25.6), f('compost', 53.6, 27.0), f('raintank', 52.6, 30.4), f('raintank', 50.2, 30.4), f('workbench', 48.2, 26.0, { w: 2.4 }), f('beehive', 54.4, 0.4), f('beehive', 54.4, 1.2),
    fill([63.6, 41.6, 31.2, 12.8], 'pv', { dx: 1.4, dy: 2.4, m: 0.2 }), fill([1.2, 41.6, 31.2, 12.8], 'pv', { dx: 1.4, dy: 2.4, m: 0.2 }),
    f('pergola', 41.8, 64.0, { w: 12.4, d: 7.0 }), f('table.long', 43.4, 65.6, { w: 9.0 }), f('counter', 42.0, 72.4, { w: 4.2 }), f('range', 46.6, 72.4), f('sink', 42.4, 72.4), f('firepit', 47.2, 78.0), f('bench.park', 44.6, 77.0, { rot: 300 }), f('bench.park', 50.0, 77.0, { rot: 60 }),
    f('screen', 44.0, 95.4, { w: 8.0 }), f('seats', 44.0, 86.0, { w: 8.0, d: 5.4 }), f('tree.small', 41.4, 82.0), f('tree.small', 53.0, 82.4), f('planter', 41.0, 88, { rot: 270, w: 6.0 }), f('planter', 54.4, 88, { rot: 90, w: 6.0 }),
    f('pergola', 34.6, 34.6, { w: 6.0, d: 5.6 }), f('table.round', 36.4, 36.2), f('lounger', 56.6, 34.6), f('lounger', 58.0, 34.6), f('lounger', 59.4, 34.6), f('tree.small', 34.4, 58.6), f('bench.park', 37.6, 61.4, { rot: 180 }), f('hottub', 57.6, 58.0), f('raintank', 60.0, 60.2), f('plant', 45.9, 56.6),
  ],
});

// ---------------------------------------------------------------- the site: four gardens in the corners of the cross
const SITE = {
  ne: [[55.2, 0], [96, 0], [96, 40.8], [72, 40.8], [72, 24], [55.2, 24]],
  se: [[72, 55.2], [96, 55.2], [96, 96], [55.2, 96], [55.2, 72], [72, 72]],
  sw: [[0, 55.2], [24, 55.2], [24, 72], [40.8, 72], [40.8, 96], [0, 96]],
  nw: [[0, 0], [40.8, 0], [40.8, 24], [24, 24], [24, 40.8], [0, 40.8]],
};

// ---------------------------------------------------------------- days in the life
const routes = [
  route('cook', 'Wren is cooking tonight', [
    stop([31.4, 49.2], 'Wren leaves her Host’s loft on level 12 with an empty crate', { floor: 'homes-low', time: '06:10' }),
    stop([48, 50.4], 'Lift down', { floor: 'homes-low', time: '06:12', via: [[36.8, 49.2], [37.2, 57.2], [47.6, 58.4]] }),
    stop([58.8, 29.6], 'The bakery counter has been open ten minutes: a loaf, still warm', { floor: 'ground', time: '06:20', via: [[48, 43], [48.6, 30]] }),
    stop([79, 48], 'Market hall: leeks, eggs, the first chard from the roof', { floor: 'ground', time: '06:35', via: [[54, 34.6], [58.6, 44], [64, 48]] }),
    stop([44.4, 24], 'Her kitchen for the season, North Light: stock on, bread proving', { floor: 'eat', time: '07:00', via: [[48, 43], [48, 35], [42.4, 31.6], [42.4, 30]] }),
    stop([48, 18], 'Glasshouse on 28: picks salad and nasturtiums at four', { floor: 'skygarden', time: '16:00', via: [[48, 43], [48, 33.6]] }),
    stop([44.4, 20.4], 'At the pass; the menu is chalked on the street', { floor: 'eat', time: '18:30', via: [[48, 43], [48, 35], [42.4, 31.6], [42.4, 30]] }),
    stop([48, 9], 'Sixty covers. Her landing has table four', { floor: 'eat', time: '20:00', via: [[48, 21], [51.6, 19]] }),
    stop([31.6, 68.4], 'A glass at the Understudy when the cast come down', { floor: 'eat', time: '23:40', via: [[51.6, 30], [36, 31.8], [31.2, 36], [31.2, 62], [31.4, 66]] }),
    stop([31.4, 49.2], 'Home in slippers, eleven floors up', { floor: 'homes-low', time: '00:30', via: [[47.6, 58.4], [37.2, 57.2], [36.8, 49.2]] }),
  ]),
  route('audience', 'An audience member’s evening', [
    stop([64.8, 78], 'Idris, from the Courtyard cluster next door, crosses the theatre garden', { floor: 'ground', time: '19:10' }),
    stop([58.8, 66.4], 'Box office: tonight’s place has his name on it', { floor: 'ground', time: '19:12', via: [[64.8, 72], [64.8, 67.2], [62.4, 67.2]] }),
    stop([55.8, 67.2], 'Up the grand stair. Coat and phone in, mask on', { floor: 'theatre-hotel', time: '19:20', via: [[66.4, 69], [62.4, 67.2]] }),
    stop([67.2, 51], 'The Lantern Bar: one drink while the trio plays', { floor: 'theatre-hotel', time: '19:30', via: [[62.4, 67.2], [64.8, 65], [64.8, 62.4]] }),
    stop([76.2, 43.8], 'Called through to hotel reception. Nobody speaks from here on', { floor: 'theatre-hotel', time: '20:00', via: [[70, 44], [72, 43.8]] }),
    stop([92.4, 48], 'Palm court; he follows the bellboy', { floor: 'theatre-hotel', time: '20:20', via: [[84.6, 43.8], [88.8, 43.8]] }),
    stop([48, 9], 'The ballroom at nine: the whole company dances', { floor: 'theatre-hotel', time: '21:00', via: [[84.6, 43.8], [70, 44], [67.2, 33.6], [62.4, 28.8], [55.8, 26], [52.2, 24], [52.2, 15.6]] }),
    stop([48, 67.2], 'Up to the High Street; a tailor measures him', { floor: 'theatre-town', time: '21:30', via: [[64.8, 67.2], [62.4, 67.2]] }),
    stop([92.4, 48], 'The hospital ward. The night nurse takes his hand', { floor: 'theatre-town', time: '21:50', via: [[60, 66], [64.8, 62.4], [67.2, 56], [72, 52.2], [84.6, 52.2], [88.8, 52.2]] }),
    stop([48, 9], 'The graveyard, alone, by lantern', { floor: 'theatre-edge', time: '22:20', via: [[64.8, 67.2], [67.2, 56], [67.2, 40], [67.2, 33.6], [62.4, 28.8], [52.2, 24], [52.2, 15.6]] }),
    stop([48, 67.2], 'The Shore: everyone ends here, on the sand', { floor: 'theatre-edge', time: '22:45', via: [[52.2, 15.6], [52.2, 24], [62.4, 28.8], [67.2, 33.6], [67.2, 56], [64.8, 62.4], [62.4, 67.2]] }),
    stop([67.2, 44], 'Back in the bar. Masks off; the bellboy turns out to live on 31', { floor: 'theatre-hotel', time: '23:05', via: [[64.8, 67.2], [64.8, 62.4]] }),
    stop([9, 48], 'Noodles downstairs with two of the cast', { floor: 'eat', time: '23:30', via: [[64.8, 64.2], [48, 64.2], [31.2, 64], [31.2, 51.6], [28.8, 51.6]] }),
  ]),
  route('arrival', 'A new arrival’s first Saturday', [
    stop([48.9, 31.6], 'Noor wakes in the Maker’s loft on 31, boxes still taped', { floor: 'homes-high', time: '07:30' }),
    stop([58.6, 37.4], 'The morning room: a neighbour is making coffee for four', { floor: 'homes-high', time: '07:45', via: [[48.9, 35.4], [55.2, 37.2]] }),
    stop([58.8, 29.6], 'Bakery. Nobody takes money; she is told to stop offering', { floor: 'ground', time: '08:20', via: [[48, 43], [48.6, 30]] }),
    stop([48, 80], 'Breakfast in the corner café with the paper', { floor: 'ground', time: '08:40', via: [[54, 36], [58, 48], [54, 58], [48, 62.4]] }),
    stop([48, 10], 'Wood workshop induction with Tomas; she is shown the planer', { floor: 'works', time: '10:00', via: [[48, 43], [48, 24]] }),
    stop([58.6, 37.4], 'Tool library: clamps, signed out in pencil', { floor: 'works', time: '11:30', via: [[48, 24], [48, 36], [55.2, 37.2]] }),
    stop([48, 6], 'A library card, and the script of the first show the house made', { floor: 'library', time: '13:00', via: [[48, 43], [48, 33.6], [48, 12]] }),
    stop([48, 14], 'Twenty lengths, sixty metres up', { floor: 'baths', time: '15:00', via: [[36, 46], [36, 37], [48, 35], [48, 33.6]] }),
    stop([44, 67.4], 'The open-air tub; it starts to rain and nobody gets out', { floor: 'baths', time: '15:45', via: [[48, 33.6], [48, 36], [57, 38], [58, 57], [48, 60], [48, 62.4]] }),
    stop([48, 12], 'On the roof she is given bed 41 and a packet of chard seed', { floor: 'roof', time: '17:00', via: [[48, 43], [48, 33.6]] }),
    stop([82, 48], 'Saturday supper in the Long Hall; a toast to the new arrival on 31', { floor: 'eat', time: '19:00', via: [[48, 43], [48, 32], [67.2, 32], [67.2, 36]] }),
    stop([37, 58.8], 'Back on 31, someone is playing the piano in the evening room. She stays', { floor: 'homes-high', time: '22:00', via: [[48, 56], [41, 58.8]] }),
  ]),
  route('performer', 'A performer’s night', [
    stop([31.4, 48], 'Sam shuts the Player’s loft on 22 and leaves the piano open', { floor: 'homes-mid', time: '17:30' }),
    stop([40, 28.8], 'Rehearsal room 1: notes from last night, the lift in act two again', { floor: 'works', time: '17:40', via: [[48, 43], [48, 30], [46.8, 29]] }),
    stop([45.6, 36], 'Wardrobe running room: the bellboy’s jacket, steamed', { floor: 'theatre-town', time: '18:45', via: [[48, 43], [44, 39.6], [44, 38.4]] }),
    stop([42, 36], 'Green room, one floor down. Half-hour call', { floor: 'theatre-hotel', time: '19:25', via: [[48, 43], [44, 39.6], [44, 38.4]] }),
    stop([48, 20], 'In the passage behind the ballroom wall, waiting for the clock', { floor: 'theatre-hotel', time: '19:58', via: [[48, 36], [48, 33.6]] }),
    stop([92.4, 48], 'On: through a panel into the palm court, in front of forty masks', { floor: 'theatre-hotel', time: '20:20', via: [[48, 36], [60, 36], [60, 47.4], [62.4, 48], [88.8, 48]] }),
    stop([8, 48], 'Third loop: the forest, the fight, the fall', { floor: 'theatre-town', time: '22:10', via: [[36, 48], [33.6, 48], [15.6, 48]] }),
    stop([70, 47], 'Warm baths with the company; the building is asleep above them', { floor: 'baths', time: '23:30', via: [[48, 43], [48, 56.6], [58, 57], [58.6, 48], [62.4, 48]] }),
  ]),
];

const gridLines = [...new Set([...Array.from({ length: 21 }, (_, i) => Math.round(i * 4.8 * 10) / 10), 40.8, 55.2])].sort((a, b) => a - b);

export default building({
  id: 'single', name: 'The Stage tower', phase: 'Living alone',
  tagline: 'A hundred and twenty lofts in a cross-shaped tower, standing on six floors of restaurants, workshops and a theatre you walk through.',
  description: 'For people living alone, at any age. Each home is a whole wing of the tower: 418 m² with daylight on three sides, a real workshop, library or music room, a table for ten and a terrace at the end. Four front doors share each landing. The building underneath is the social life: a market and bakery on the street, an indoor street of restaurants whose kitchens residents take over for a season, three floors of immersive theatre in 74 rooms that the residents write, build and perform, and a floor of workshops to make it all. A library floor keeps the noise from the homes; a bath house and a sky garden divide the tower into three neighbourhoods of forty.',
  household: 1, residents: 120, storeys: 40, north: 0, minOutdoorDepth: 2.4,
  section: { y: 48 },
  plate: towerPlate,
  grid: { x: gridLines, y: gridLines, column: 0.6 },
  cores,
  units: { A: loftA, B: loftB, C: loftC, D: loftD },
  floors: [ground, eatStreet, theatre2, theatre3, theatre4, works, library, homesLow, baths, homesMid, skyGarden, homesHigh, roof],
  outdoor: [
    space('market-square', 'court', SITE.ne, { name: 'Market square', note: 'Stalls spill out on Saturdays; the bakery queue' }),
    space('theatre-garden', 'court', SITE.se, { name: 'Theatre garden', note: 'The public way in: lanterns in the trees' }),
    space('orchard', 'court', SITE.sw, { name: 'Café garden and orchard', note: 'Tables under the apples' }),
    space('yard', 'court', SITE.nw, { name: 'Works yard and kitchen garden', note: 'Trucks turn here; beds along the wall' }),
  ],
  siteFurniture: [
    array(f('tree', 60, 3), { nx: 4, ny: 2, dx: 9, dy: 9 }), array(f('island', 76, 28, { w: 2.6, d: 1.3 }), { nx: 4, ny: 2, dx: 4.6, dy: 4.6 }), f('fountain', 80, 16), f('bench.park', 76, 22), f('bench.park', 86, 22), f('bikerack', 57, 16), f('bikerack', 57, 19),
    array(f('tree', 76, 60), { nx: 2, ny: 4, dx: 10, dy: 9 }), f('bench.park', 62, 78), f('bench.park', 62, 84), f('firepit', 68, 84), array(f('tree.small', 58, 76), { nx: 1, ny: 5, dx: 0, dy: 4 }), f('lawn', 72, 76, { w: 20, d: 16 }),
    array(f('tree.small', 3, 60), { nx: 5, ny: 4, dx: 7, dy: 8 }), array(f('table.cafe', 28, 76), { nx: 4, ny: 3, dx: 3, dy: 4 }), f('pergola', 26, 88, { w: 12, d: 5 }), f('table.long', 28, 89.4, { w: 8 }),
    array(f('herbbed', 3, 3), { nx: 8, ny: 2, dx: 2.4, dy: 4.6 }), f('greenhouse', 3, 14), f('compost', 8, 15), f('compost', 9.4, 15), array(f('tree.small', 30, 3), { nx: 3, ny: 2, dx: 4, dy: 5 }), f('raintank', 14, 16), f('lawn', 4, 26, { w: 16, d: 10 }), f('tree', 8, 30),
  ],
  routes,
});
