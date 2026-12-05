// The Garden house: homes for older people. Building id `elder`. Revised in phase H4b after docs/homes/review-elder.md.
//
// A four-sided house round a garden court, 86.4 m square, turned 45 degrees to the compass, six levels:
//   level 0      the shared ground floor round a glazed cloister; in the middle of the court the Long Table (dining room)
//   level 1      eight homes, and over the Long Table the bath house, reached by four glazed bridges from the lift landings
//   levels 2-4   eight homes a floor (32 households in all) off an open garden gallery that loops the court
//   level 5      the roof: guest house, sky bath, glasshouse, games room, growing beds
//
// The plan is a pinwheel. One wing is drawn (the "top" wing, along y = 0) and turned through 90, 180 and 270 degrees
// about the centre (43.2, 43.2) with frame(). Each wing, in the top-wing frame:
//   corner home C  x 0-31.2 | stair, bed lift, landing and conservatory  x 31.2-40.8 | middle home A or B (mirrored)  x 40.8-72
// so every lift has a front door on either side of it and nobody is more than 23 m from a lift.
// From each landing a glazed link (ground) or bridge (level 1) runs 14.4 m straight into the corner of the 21.6 m pavilion
// in the middle of the court: the dining room and the bath are the same short walk from all four lifts.
// Every home is 31.2 x 14.4 m = 449.28 m2 less a 5.2 x 6.0 m loggia or porch = 418.08 m2 private.
// Coordinates: metres, x right, y down. building.north = 225: the top of the drawing faces south-east (the square),
// the right side south-west, the bottom north-west and the left north-east. No wing faces due north.
import {
  building, floor, unit, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  frame, sightline,
} from '../schema.js';

// ---------------------------------------------------------------- the four wings
const S = 86.4;
const WID = ['se', 'sw', 'nw', 'ne'];                               // the compass side each wing faces
const WNAME = ['South-east', 'South-west', 'North-west', 'North-east'];
const CORNER = ['east', 'south', 'west', 'north'];                  // the building corner at the start of each wing
const ORIGIN = [[0, 0], [S, 0], [S, S], [0, S]];
/** Draw things in the frame of the top wing and turn them into wing k. */
const W = (k, items) => frame({ at: ORIGIN[k], rot: 90 * k }, items);
const rp = ([x, y], k) => (k === 0 ? [x, y] : k === 1 ? [S - y, x] : k === 2 ? [S - x, S - y] : [y, S - x]);
/** The top-left corner of a rect of the top-wing frame once it is turned into wing k (what place() wants). */
const cornerOf = (x, y, w, h, k) => {
  const pts = rect(x, y, w, h).map((p) => rp(p, k));
  return [+Math.min(...pts.map((p) => p[0])).toFixed(3), +Math.min(...pts.map((p) => p[1])).toFixed(3)];
};
/** Length of a drawn path, to the metre (one decimal under 10 m): every distance quoted in a caption comes from here. */
const metresRaw = (pts) => pts.slice(1).reduce((a, q, n) => a + Math.hypot(q[0] - pts[n][0], q[1] - pts[n][1]), 0);
const metres = (pts) => { const d = metresRaw(pts); return d < 10 ? +d.toFixed(1) : Math.round(d); };
/** A leg of a route inside a home: along `pts`, stopping at the last. */
const hop = (time, pts, text) => stop(pts[pts.length - 1], typeof text === 'function' ? text(metres(pts)) : text, { time, via: pts.slice(1, -1) });
const GOODS = 1; // the wing whose second shaft is the goods and robot lift (the south-west wing, on the lane)
// Phase H6 (HOMES_SPEC.md, "supply-led abundance"). No open room declares a catchment any more.
//   Neighbourhood venues from the city model (basis: 'demand'), whole standard venues from the block's list:
//     two restaurants (the Long Table with its kitchen in the court, the café on the square): count 2, 2 x 300 m2, drawn 621 m2
//     one corner grocer on the square: 300 m2, drawn 276.5 m2
//   Everything else is the long tail (basis: 'abundance'): a catalogue venue (src/data/venues-abundance.js) for a stated capacity,
//   drawn within 0.85 to 1.25 x the catalogue's area for it, meeting its clear height, noise, hazard, goods and placement rules.
const REST = { access: 'open', basis: 'demand', venue: 'restaurants', count: 2, zone: 'public' };
const GROCER = { access: 'open', basis: 'demand', venue: 'grocery', count: 1, zone: 'public' };
/** A long-tail venue: catalogue id, capacity in the catalogue's unit, and anything else (compartment, host, note...). */
const tail = (venue, capacity, extra = {}) => ({ access: 'open', basis: 'abundance', venue, capacity, zone: 'public', ...extra });

// ---------------------------------------------------------------- homes A and B: the middle home, 31.2 x 14.4 m
// Unit frame: y = 0 is the garden front (outside), y = 14.4 is the court side (the garden gallery). West and east are party walls;
// the home is placed mirrored, so its east end (kitchen, then front door) is the end by the lift.
// Three bands: garden rooms y 0-6, a spine y 6-8.4, court rooms y 8.4-14.4.
// A is for a couple, on the two southern wings: loggia on the garden front, winter garden facing it across the hall.
// B is the same shell for one person, on the two northern wings, where the garden front gets no winter sun: the two swap,
// so the open room is a porch on the gallery, facing the sun and the neighbours, and the winter garden is on the garden front.
function midHome(single) {
  const porch = single;
  const bed2 = room('bed2', single ? 'guest' : 'bedroom', rect(0, 0, 4.8, 6), single
    ? { name: 'Guest room', note: 'A daughter for a week, a friend for a month' }
    : { name: 'Second bedroom', note: 'Sleep apart on a bad night; a grandchild at half term' });
  const wet1 = room('wet1', 'bath', rect(4.8, 0, 3.6, 3.6), { name: 'Wet room', note: 'Level floor, rails, call cord; the WC is in sight of the pillow' });
  const dressing = room('dressing', 'dressing', rect(4.8, 3.6, 3.6, 2.4), { name: 'Dressing room' });
  const bed1 = room('bed1', 'bedroom', rect(8.4, 0, 6, 6), { name: 'Main bedroom', main: true, note: '2.1 m clear both sides of the bed: room for a lifting robot or a carer' });
  const G = porch
    ? room('wg', 'wintergarden', rect(14.4, 0, 5.2, 6), { name: 'Winter garden', note: 'North light, green all winter; the bed can be wheeled in' })
    : room('terrace', 'terrace', rect(14.4, 0, 5.2, 6), { name: 'Loggia', note: 'Sheltered, sunny, level threshold; the bed can be wheeled out' });
  const living = room('living', 'living', rect(19.6, 0, 7.2, 6), { name: 'Living room', note: 'Long view over the gardens' });
  const snug = room('snug', 'study', rect(26.8, 0, 4.4, 6), { name: single ? 'Library' : 'Library and study', note: 'A lifetime of books, a window seat' });
  const hallW = room('hallW', 'hall', rect(0, 6, 8.4, 2.4), { name: 'Guest wing hall', note: 'Shut this door and the west end is left to the cleaning robot' });
  const hall = room('hall', 'hall', rect(8.4, 6, 11.2, 2.4), { name: 'Gallery hall', note: 'A bench halfway, a rail to hold, night lights at the skirting' });
  const crossing = room('crossing', 'hall', rect(19.6, 6, 11.6, 2.4), { name: 'Crossing' });
  const bath2 = room('bath2', 'bath', rect(0, 8.4, 3.6, 6), { name: 'Bathroom', note: 'A long bath and a second level shower' });
  const store = room('store', 'storage', rect(3.6, 8.4, 3, 6), { name: 'Store', note: 'The things you could not part with' });
  const work = single
    ? room('work', 'studio', rect(6.6, 8.4, 7.8, 6), { name: 'Studio', note: 'Loom, easel, keyboard; its own door to the gallery and the porch' })
    : room('work', 'workshop', rect(6.6, 8.4, 7.8, 6), { name: 'Workshop', note: 'Bench at sitting height; neighbours bring a chair to mend at its gallery door' });
  const K = porch
    ? room('terrace', 'terrace', rect(14.4, 8.4, 5.2, 6), { name: 'Porch', note: 'On the gallery, in the sun: whoever passes stops' })
    : room('wg', 'wintergarden', rect(14.4, 8.4, 5.2, 6), { name: 'Winter garden', note: 'Seedlings at seated height; green from the front door' });
  const entryR = room('entry', 'entry', rect(19.6, 8.4, 3.2, 6), { name: 'Entry', note: 'Seat, shelf, coats, parcel hatch; the walker parks here' });
  const pantry = room('pantry', 'pantry', rect(22.8, 8.4, 2, 3), { name: 'Pantry and laundry' });
  const wc = room('wc', 'wc', rect(22.8, 11.4, 2, 3), { name: 'WC' });
  const kitchen = room('kitchen', 'kitchen', rect(24.8, 8.4, 6.4, 6), { name: 'Kitchen', note: 'First window by the lift. Rise-and-fall worktop, knee space at sink and hob' });
  return unit({
    id: single ? 'B' : 'A',
    name: single ? 'Porch home for one' : 'Garden home for two',
    occupants: single ? 1 : 2, accessible: true, stepFree: true,
    description: single
      ? 'The same shell as A, planned for one person and placed on the two northern wings. Its outdoor room is a porch on the gallery, on the sunny court side, next to the front door: living alone here means being greeted. One main bedroom with its wet room, a guest room, a studio, and a winter garden on the garden front.'
      : 'The reference home for a couple, on one level, on the two southern wings. Garden rooms on one side, court rooms on the other, a loggia and a winter garden facing each other across the hall so light crosses the middle of the plan. The wet room opens off the bedroom; the everyday rooms (bed, wet room, loggia, sitting, kitchen, front door, 225 m² with their hall) make one short loop at the east end, and one door shuts off the guest wing, leaving it for family, books and making.',
    outline: rect(0, 0, 31.2, 14.4),
    rooms: [bed2, wet1, dressing, bed1, G, living, snug, hallW, hall, crossing, bath2, store, work, K, entryR, pantry, wc, kitchen],
    doors: [
      entry('entry', { at: [21.2, 14.4], w: 1.0, hinge: 'end' }),
      // a second way out, 13.6 m from the front door: the workshop or studio has its own door onto the gallery
      door('work', 'out', { escape: true, w: 0.95, at: [7.6, 14.4] }),
      door('entry', 'crossing', { kind: 'opening', w: 2.0, at: [21.2, 8.4] }),
      door('crossing', 'hall', { kind: 'opening', w: 2.0 }),
      open('crossing', 'living'), open('crossing', 'kitchen'),
      door('hall', 'hallW', { kind: 'sliding', w: 1.0 }),
      door('living', 'snug', { kind: 'double', w: 1.5, at: [26.8, 3.0], into: 'snug' }),
      ...(porch ? [
        door('living', 'wg', { kind: 'double', w: 1.8, at: [19.6, 4.0], into: 'wg' }),
        // no door between the hall and the winter garden: the middle of the home is a garden room, not a corridor
        open('hall', 'wg'),
        door('bed1', 'wg', { kind: 'sliding', w: 1.8, at: [14.4, 3.2] }),
        door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [17.0, 8.4] }),
        door('work', 'terrace', { kind: 'glazed', w: 1.2, at: [14.4, 10.2] }),
        door('entry', 'terrace', { kind: 'glazed', w: 0.95, at: [19.6, 10.2] }),
        door('hall', 'work', { kind: 'double', w: 1.6, at: [10.5, 8.4], into: 'work' }),
      ] : [
        door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [19.6, 3.0] }),
        door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [17.0, 6] }),
        door('bed1', 'terrace', { kind: 'glazed', w: 1.8, at: [14.4, 3.2] }),
        open('hall', 'wg'), // the hall widens into the winter garden: a garden room halfway down the home, not a corridor
        door('work', 'wg', { kind: 'sliding', w: 0.95, at: [14.4, 10.2] }),
        door('entry', 'wg', { kind: 'sliding', w: 0.95, at: [19.6, 10.2] }),
        // a wide opening, so the workshop borrows the light of the loggia door across the hall as well as its gallery window
        door('hall', 'work', { kind: 'opening', w: 1.8, at: [10.5, 8.4] }),
      ]),
      door('hall', 'bed1', { w: 0.95, at: [13.6, 6], into: 'bed1', hinge: 'end' }),
      door('bed1', 'wet1', { kind: 'sliding', glazed: true, w: 0.95, at: [8.4, 2.8] }),
      door('bed1', 'dressing', { kind: 'sliding', w: 0.95, at: [8.4, 4.9] }),
      door('hallW', 'bed2', { w: 0.95, at: [4.0, 6], into: 'bed2', hinge: 'end' }),
      door('hallW', 'bath2', { kind: 'sliding', w: 0.95, at: [1.8, 8.4] }),
      door('hallW', 'store', { kind: 'sliding', w: 0.9, at: [5.1, 8.4] }),
      door('kitchen', 'pantry', { kind: 'sliding', w: 0.9, at: [24.8, 9.9] }),
      door('entry', 'wc', { kind: 'sliding', w: 0.95, at: [22.8, 12.9] }),
    ],
    windows: [
      win('bed2', 'N', { w: 2.4 }), win('wet1', 'N', { w: 1.2, kind: 'high', at: [7.2, 0] }), win('bed1', 'N', { w: 3.6 }),
      win('living', 'N', { full: true }), win('snug', 'N', { w: 2.4 }),
      porch ? win('wg', 'N', { full: true }) : win('wg', 'S', { full: true }),
      win('bath2', 'S', { w: 1.2, kind: 'high' }),
      single ? win('work', 'S', { w: 2.4, at: [11.4, 14.4] }) : win('work', 'S', { w: 3.0, at: [10.5, 14.4] }),
      win('kitchen', 'S', { w: 5.0, at: [28.2, 14.4] }),
    ],
    furniture: [
      // second bedroom or guest room
      against(bed2, 'W', 'bed.double', 1.8), f('bedside', 0.05, 1.3, { rot: 270 }), f('bedside', 0.05, 3.35, { rot: 270 }),
      against(bed2, 'E', 'wardrobe', 0.4, { w: 2.4 }), against(bed2, 'S', 'desk', 0.5), f('armchair', 2.9, 3.4, { rot: 135 }), f('call.point', 0.4, 0.02),
      // wet room: the WC on the line of sight from the pillow, level shower with a seat, clear turning, rails
      against(wet1, 'N', 'wc', 0.5), against(wet1, 'W', 'basin', 1.5), f('shower.level', 7.1, 0.1), f('stool', 7.5, 0.3), f('turn', 5.9, 1.8),
      f('grab.rail', 5.8, 0.1, { rot: 90 }), f('grab.rail', 4.86, 2.5, { rot: 90 }), f('grab.rail', 7.1, 3.47), f('call.point', 6.2, 0.02),
      against(dressing, 'N', 'wardrobe', 0.2, { w: 2.8 }), against(dressing, 'S', 'bench', 0.4),
      // main bedroom: headboard to the hall wall, 2.1 m clear each side, the night-care robot asleep on its dock by the wet room door
      against(bed1, 'S', single ? 'bed.queen' : 'bed.king', single ? 2.2 : 2.1), f('bedside', 10.0, 5.58, { rot: 180 }), f('bedside', 12.35, 5.58, { rot: 180 }),
      f('armchair', 13.3, 0.3, { rot: 200 }), f('turn', 11.5, 1.3), f('robot.dock', 8.5, 0.1, { rot: 270 }), f('walker', 9.0, 3.5),
      f('grab.rail', 8.46, 1.3, { rot: 90 }), f('grab.rail', 8.46, 3.55, { rot: 90 }), f('call.point', 10.2, 5.9), f('call.point', 12.6, 5.9),
      // loggia or winter garden on the garden front
      porch ? [f('tree.small', 14.8, 0.4), f('planter', 16.7, 0.15, { w: 2.0 }), f('herbbed.high', 18.6, 0.2), f('armchair', 15.0, 4.7, { rot: 300 }), f('plant', 18.9, 5.3)]
        : [f('table.dining4', 16.4, 2.2), f('planter', 17.7, 0.15), f('herbbed.high', 14.55, 0.15, { rot: 90 }), f('rocker', 18.4, 4.6, { rot: 200 }), f('plant', 14.6, 5.3)],
      // living room
      f('rug', 21.4, 1.4, { w: 3.6, d: 2.6 }), f('sofa.3', 22.1, 3.9, { rot: 180 }), f('table.coffee', 22.65, 2.4),
      f('armchair', 25.0, 1.9, { rot: 80 }), f('armchair', 20.9, 1.0, { rot: 300 }), against(living, 'E', 'stove', 0.6), against(living, 'E', 'bookshelf', 4.0, { w: 1.8 }),
      // library
      against(snug, 'E', 'bookshelf', 0.3, { w: 5.4 }), against(snug, 'N', 'windowseat', 0.3), against(snug, 'S', 'desk', 2.2),
      f('armchair', 28.3, 2.2, { rot: 20 }), f('table.side', 29.3, 2.4),
      // halls
      against(hallW, 'N', 'bookshelf', 5.0, { w: 3.2 }), f('table.side', 0.2, 6.95), f('plant', 0.25, 7.75),
      against(hall, 'N', 'bookshelf', 0.3, { w: 4.2 }), against(hall, 'S', 'bench', 3.4), f('grab.rail', 14.4, 6.06), f('grab.rail', 18.6, 6.06),
      // entry: the seat and the shelf at the door, the parcel hatch the delivery robot fills from the gallery
      against(entryR, 'E', 'bootbench', 0.3, { w: 1.8 }), against(entryR, 'E', 'coats', 2.3, { w: 1.6 }), against(entryR, 'W', 'cupboard', 2.8, { w: 2.2 }),
      f('parcel.hatch', 21.8, 13.9, { rot: 180 }), f('scooter.bay', 20.3, 8.6), f('call.point', 20.5, 14.3),
      against(pantry, 'N', 'shelves', 0.1, { w: 1.8 }), against(pantry, 'W', 'washer', 1.2), against(pantry, 'W', 'dryer', 1.85),
      against(wc, 'S', 'wc', 0.8), against(wc, 'E', 'basin', 0.4), f('grab.rail', 23.3, 14.27),
      // kitchen: an L of 6.6 m of worktop under the gallery window and along the end wall, dishwasher, oven at waist height, a table for six
      kitchenRun(kitchen, 'S', 0.5, { w: 4.2, sink: 2.0, hob: 3.4, dishwasher: 1.1, fridge: false }),
      against(kitchen, 'E', 'counter', 1.0, { w: 2.4 }), against(kitchen, 'E', 'oven', 3.45), against(kitchen, 'E', 'fridge', 4.1),
      f('table.dining6', 26.2, 9.2), f('turn', 28.3, 11.6),
      // court side, west end
      against(bath2, 'S', 'bath', 0.3, { w: 1.75, d: 0.8 }), f('shower.level', 2.3, 12.2), against(bath2, 'E', 'wc', 2.6), against(bath2, 'E', 'basin', 1.2), f('turn', 0.6, 10.2), f('call.point', 0.1, 12.6),
      against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
      single ? [
        against(work, 'S', 'workbench', 2.4, { w: 2.0 }), against(work, 'W', 'shelves', 1.0, { w: 2.4 }), against(work, 'N', 'piano.digital', 5.4),
        f('loom', 8.6, 10.6), f('drawingtable', 11.2, 10.6), f('easel', 12.6, 12.6, { rot: 45 }), f('stool', 9.1, 12.0),
      ] : [
        against(work, 'S', 'workbench', 2.4, { w: 3.0 }), against(work, 'W', 'toolwall', 1.0, { w: 3.0 }), against(work, 'E', 'shelves', 3.4, { w: 2.4 }),
        f('sewing', 7.2, 8.6), f('stool', 10.3, 12.9), f('table.long', 8.6, 10.6, { w: 3.0 }), f('lathe', 12.0, 8.6, { w: 1.6 }),
      ],
      // winter garden or porch on the court side
      porch ? [f('table.dining4', 16.2, 10.9), f('planter', 14.6, 13.75, { w: 1.6 }), f('planter', 17.8, 13.75, { w: 1.6 }), f('rocker', 18.5, 11.4, { rot: 200 }), f('plant', 14.6, 8.7)]
        : [f('tree.small', 14.8, 11.6), against(K, 'S', 'planter', 0.4, { w: 2.0 }), f('herbbed.high', 17.0, 13.3, { rot: 90 }), f('armchair', 17.9, 11.6, { rot: 110 }), f('table.side', 17.2, 12.0), f('plant', 14.6, 8.7), f('plant', 18.9, 8.7)],
    ],
    notes: [
      note('Everyday core: bed, wet room, sitting, kitchen, front door', [22.4, 7.2]),
      note('Night-care robot dock; ceiling hoist-ready', [10.4, 0.9]),
      note(porch ? 'Porch on the gallery' : 'Morning coffee', porch ? [17.0, 9.6] : [17.0, 4.9]),
      note('Second way out', [8.6, 13.4]), note('Close this door: guest wing', [8.4, 6.5]),
    ],
    sightlines: [
      sightline([11.2, 5.3], [5.5, 0.4], { name: 'The WC from the pillow' }),
      sightline('sink', 'living', { name: 'The living room from the sink' }),
    ],
    routes: single ? [route('alone', 'A day at home, alone but seen', [
      stop([11.4, 3.2], 'Wake with the light. The night robot has logged a quiet night', { time: '07:10' }),
      stop([6.6, 2.4], 'Shower sitting down; the call cord is at hand', { time: '07:20', via: [[9.4, 2.8], [8.4, 2.8]] }),
      stop([28.0, 12.9], 'Kettle on at the gallery window: Annelies waves on her way to the lift', { time: '07:50', via: [[8.4, 2.8], [9.6, 3.6], [13.6, 5.4], [13.6, 7.2], [25.4, 7.2], [25.6, 12.6]] }),
      stop([15.6, 11.6], 'Breakfast on the porch, in the sun; two neighbours stop', { time: '08:15', via: [[25.4, 12.6], [25.2, 7.4], [18.4, 7.2], [17.0, 8.4]] }),
      stop([10.2, 12.4], 'Three hours at the loom', { time: '09:00', via: [[15.0, 10.2], [14.4, 10.2]] }),
      stop([21.4, 12.4], 'Shoes on, sitting down', { time: '12:25', via: [[10.5, 9.4], [10.5, 7.2], [20.6, 7.2], [21.2, 8.4]] }),
      stop([21.2, 14.2], 'Out to the gallery: the place card says table two', { time: '12:30' }),
    ])] : (() => {
      const toWc = [[10.1, 4.6], [9.3, 3.6], [8.8, 2.8], [8.4, 2.8], [6.4, 2.0], [5.9, 1.0]];
      const sofa = [[11.4, 3.4], [13.0, 5.2], [13.6, 6.0], [13.8, 7.2], [22.0, 7.2], [23.2, 5.4]];
      const table = [[23.2, 5.4], [25.0, 7.2], [25.4, 9.0], [25.4, 12.0], [27.4, 12.6]];
      const loo = [[27.4, 12.6], [25.4, 12.4], [25.2, 7.6], [21.6, 8.0], [21.6, 12.9], [22.8, 12.9], [23.6, 12.6]];
      const out = [[23.6, 12.6], [22.8, 12.9], [21.6, 12.9], [21.4, 7.6], [18.6, 7.2], [17.0, 6.0], [17.0, 3.0]];
      const bed = [[17.0, 3.0], [15.4, 3.2], [14.4, 3.2], [11.4, 3.4]];
      const loop = Math.round(metresRaw(sofa) + metresRaw(table) + metresRaw(loo) + metresRaw(out) + metresRaw(bed));
      return [route('night', '3 am, bed to toilet with a walker', [
        stop([10.1, 4.6], 'Awake. Feet down: the skirting lights come on and the robot on its dock wakes and watches', { time: '03:02' }),
        hop('03:04', toWc, (d) => `Two steps to the walker, a rail on the wall, a sliding door with no threshold: ${d} m from the bedside to the WC, which she could see from the pillow`),
        hop('03:07', [[5.9, 1.0], [5.5, 1.9]], 'Basin, with knee space; the call cord hangs between the two'),
        hop('03:09', toWc.slice().reverse(), (d) => `Back to bed the same ${d} m. Nothing was crossed but the bedroom floor`),
      ]), route('core', 'A frail winter day in the everyday core', [
        stop([11.4, 3.4], 'Up late. The guest wing door has been shut since October; the robot dusts in there', { time: '09:00' }),
        hop('09:40', sofa, (d) => `Washed and dressed, to the sofa by the stove: ${d} m from the bed, a bench and a rail on the way`),
        hop('12:30', table, (d) => `Soup at the kitchen table, ${d} m from the sofa; the neighbour taps on the window`),
        hop('13:10', loo, (d) => `The WC by the front door, ${d} m from the table`),
        hop('14:00', out, (d) => `An hour on the loggia in a blanket, ${d} m on`),
        hop('21:00', bed, (d) => `Bed, ${d} m through the loggia door. The whole day’s loop is ${loop} m, in the east 23 m of the home`),
      ])];
    })(),
  });
}
const A = midHome(false);
const B = midHome(true);

// ---------------------------------------------------------------- home C: the corner home with a suite for one more of the household
// Same 31.2 x 14.4 m. The west end is the corner of the building (windows north and west); the first 14.4 m of the
// court side is the party wall to the neighbouring wing, so the gallery front runs from x = 14.4 to 31.2.
// The east 6 m, by the lift, is a suite for a member of the same household (a daughter, a grandchild at college, the friend
// who moved in): bedroom alcove, shower room, sitting room with a kitchenette and its own front door. One door joins it to the home.
const C = (() => {
  const bed1 = room('bed1', 'bedroom', rect(0, 0, 6, 6), { name: 'Main bedroom', main: true, note: 'Corner room, light from two sides, 2.1 m clear each side of the bed' });
  const wet1 = room('wet1', 'bath', rect(6, 0, 3.2, 3.6), { name: 'Wet room', note: 'Opens off the bedroom; WC in sight of the pillow' });
  const dressing = room('dressing', 'dressing', rect(6, 3.6, 3.2, 2.4), { name: 'Dressing room' });
  const terrace = room('terrace', 'terrace', rect(9.2, 0, 5.2, 6), { name: 'Loggia', note: 'Level threshold' });
  const living = room('living', 'living', rect(14.4, 0, 7.2, 6), { name: 'Living room', note: 'Long view; kitchen light behind' });
  const study = room('study', 'study', rect(21.6, 0, 3.6, 6), { name: 'Study', note: 'A room to close the door on' });
  const sBed = room('sBed', 'guest', rect(25.2, 0, 6, 4.8), { name: 'Suite bedroom', note: 'A daughter, a grandchild, a friend: one of the household' });
  const wg = room('wg', 'wintergarden', rect(0, 6, 6, 3.6), { name: 'Garden hall', note: 'A winter garden where the hall ends in light' });
  const hall = room('hall', 'hall', rect(6, 6, 8.4, 2.4), { name: 'Hall', note: 'Bench, books, night lights' });
  const crossing = room('crossing', 'hall', rect(14.4, 6, 10.8, 2.4), { name: 'Crossing' });
  const bed2 = room('bed2', 'bedroom', rect(0, 9.6, 6, 4.8), { name: 'Second bedroom', note: 'Drawn with a profiling bed: 2.5 m clear both sides, its own door to the bathroom' });
  const bath2 = room('bath2', 'bath', rect(6, 8.4, 3, 6), { name: 'Bathroom', note: 'Bath and level shower' });
  const store = room('store', 'storage', rect(9, 8.4, 3, 6), { name: 'Store' });
  const wc = room('wc', 'wc', rect(12, 8.4, 2.4, 2.4), { name: 'WC' });
  const laundry = room('laundry', 'laundry', rect(12, 10.8, 2.4, 3.6), { name: 'Laundry' });
  const entryR = room('entry', 'entry', rect(14.4, 8.4, 3.6, 6), { name: 'Entry', note: 'Seat, shelf, parcel hatch, wheelchair bay' });
  const kitchen = room('kitchen', 'kitchen', rect(18, 8.4, 7.2, 6), { name: 'Kitchen', note: 'Window on the gallery: everyone on the way to the lift passes it' });
  const sLiving = room('sLiving', 'studio', [[25.2, 4.8], [28.5, 4.8], [28.5, 8.4], [31.2, 8.4], [31.2, 12], [28.8, 12], [28.8, 14.4], [25.2, 14.4]], { name: 'Suite sitting room', note: 'Kitchenette, table for two, window to the gallery' });
  const sBath = room('sBath', 'bath', rect(28.5, 4.8, 2.7, 3.6), { name: 'Suite shower' });
  const sEntry = room('sEntry', 'entry', rect(28.8, 12, 2.4, 2.4), { name: 'Suite door' });
  const sBox = rect(25.2, 8.4, 6, 6);
  return unit({
    id: 'C', name: 'Corner home with a suite', occupants: 3, accessible: true, stepFree: true,
    description: 'A home at the corner of the building for a household of three: a couple and one more of the family (a grown daughter, a grandchild, an old friend) who has a suite of 86 m² with its own front door by the lift. One door in the crossing joins the two. Nobody is paid to live here and nobody lodges: night care is done by the robot on its dock in the bedroom, so the person in the suite is there by choice. The second bedroom is drawn with a profiling bed.',
    outline: rect(0, 0, 31.2, 14.4),
    rooms: [bed1, wet1, dressing, terrace, living, study, sBed, wg, hall, crossing, bed2, bath2, store, wc, laundry, entryR, kitchen, sLiving, sBath, sEntry],
    doors: [
      entry('entry', { at: [16.2, 14.4], w: 1.0, hinge: 'end' }),
      entry('sEntry', { at: [30.0, 14.4], w: 1.0, hinge: 'end' }),
      door('entry', 'crossing', { kind: 'opening', w: 2.0, at: [16.2, 8.4] }), door('crossing', 'hall', { kind: 'opening', w: 2.0 }),
      open('crossing', 'living'), open('crossing', 'kitchen'),
      door('crossing', 'study', { w: 0.95, at: [23.4, 6], into: 'study' }),
      door('crossing', 'sLiving', { w: 0.95, at: [25.2, 7.2], into: 'sLiving' }),
      door('hall', 'wg', { kind: 'opening', w: 2.0 }),
      door('wg', 'bed1', { w: 0.95, at: [5.0, 6], into: 'bed1', hinge: 'end' }),
      door('wg', 'bed2', { w: 0.95, at: [5.0, 9.6], into: 'bed2', hinge: 'end' }),
      door('bed1', 'wet1', { kind: 'sliding', glazed: true, w: 0.95, at: [6, 2.4] }),
      door('bed1', 'dressing', { kind: 'sliding', w: 0.95, at: [6, 4.8] }),
      door('bed2', 'bath2', { kind: 'sliding', w: 0.95, at: [6, 12.0] }),
      door('hall', 'bath2', { kind: 'sliding', w: 0.95, at: [7.5, 8.4] }),
      door('hall', 'store', { kind: 'sliding', w: 0.9, at: [10.5, 8.4] }),
      door('hall', 'wc', { kind: 'sliding', w: 0.95, at: [13.2, 8.4] }),
      door('entry', 'laundry', { kind: 'sliding', w: 0.9, at: [14.4, 12.6] }),
      door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [11.8, 6] }),
      door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [14.4, 3.0] }),
      door('sLiving', 'sBed', { kind: 'opening', w: 2.4, at: [26.85, 4.8] }),
      door('sLiving', 'sBath', { kind: 'sliding', w: 0.9, at: [28.5, 6.6] }),
      door('sEntry', 'sLiving', { kind: 'opening', w: 1.4, at: [30.0, 12.0] }),
    ],
    windows: [
      win('bed1', 'N', { w: 3.0 }), win('bed1', 'W', { w: 2.4, at: [0, 2.2] }), win('wet1', 'N', { w: 1.2, kind: 'high', at: [7.2, 0] }),
      win('living', 'N', { full: true }), win('study', 'N', { w: 2.0 }), win('sBed', 'N', { w: 3.0 }),
      win('wg', 'W', { full: true }), win('bed2', 'W', { w: 2.4 }),
      win('kitchen', 'S', { w: 4.8, at: [22.6, 14.4] }), win('sLiving', 'S', { w: 2.4, at: [27.0, 14.4] }),
    ],
    furniture: [
      // main bedroom
      against(bed1, 'S', 'bed.king', 2.1), f('bedside', 1.6, 5.58, { rot: 180 }), f('bedside', 3.95, 5.58, { rot: 180 }),
      f('armchair', 0.4, 0.4, { rot: 315 }), f('turn', 3.6, 1.2), f('robot.dock', 5.15, 0.05), f('walker', 1.2, 3.4), f('call.point', 1.8, 5.9), f('call.point', 4.2, 5.9), f('grab.rail', 5.86, 3.2, { rot: 90 }),
      against(wet1, 'N', 'wc', 2.2), against(wet1, 'E', 'basin', 1.6), f('shower.level', 6.1, 0.1), f('stool', 6.2, 0.2), f('turn', 6.9, 1.7), f('grab.rail', 8.75, 0.1, { rot: 90 }), f('call.point', 7.6, 0.02),
      against(dressing, 'N', 'wardrobe', 0.5, { w: 2.6 }), against(dressing, 'S', 'bench', 1.2),
      // loggia
      f('table.dining4', 11.2, 1.8), f('herbbed.high', 9.35, 0.15, { rot: 90 }), f('planter', 12.4, 0.15), f('rocker', 9.6, 4.4, { rot: 160 }),
      // living room
      f('rug', 16.2, 1.4, { w: 3.6, d: 2.6 }), f('sofa.3', 16.9, 3.9, { rot: 180 }), f('table.coffee', 17.45, 2.4), f('armchair', 19.9, 2.0, { rot: 80 }),
      f('armchair', 15.6, 0.6, { rot: 300 }), against(living, 'E', 'stove', 0.8), against(living, 'E', 'bookshelf', 2.4, { w: 3.0 }),
      // study
      against(study, 'N', 'desk', 1.0), against(study, 'E', 'bookshelf', 1.6, { w: 3.6 }), against(study, 'W', 'bookshelf', 1.6, { w: 2.6 }), f('armchair', 22.4, 3.2, { rot: 290 }),
      // hall and garden hall
      against(hall, 'N', 'bookshelf', 0.2, { w: 2.8 }), against(hall, 'S', 'bench', 2.2),
      f('tree.small', 2.6, 6.6), f('windowseat', 0.05, 6.9, { rot: 270 }), against(wg, 'S', 'planter', 0.9, { w: 2.4 }), f('table.side', 0.9, 6.15), f('plant', 0.3, 9.0),
      // second bedroom: a profiling bed a carer or a lifting robot can reach from both sides, the ceiling ready for a hoist to the bathroom door
      against(bed2, 'S', 'bed.hospital', 2.5), f('bedside', 1.95, 13.95, { rot: 180 }), against(bed2, 'N', 'wardrobe', 0.5, { w: 1.8 }), f('armchair', 0.4, 10.9, { rot: 300 }),
      f('hoist.track', 3.6, 12.0, { w: 2.3 }), f('call.point', 3.7, 14.3),
      against(bath2, 'S', 'bath', 0.6, { w: 1.75, d: 0.8 }), f('shower.level', 6.1, 12.3), against(bath2, 'E', 'wc', 1.9), against(bath2, 'E', 'basin', 0.6), f('turn', 6.4, 10.4), f('call.point', 8.9, 11.2, { rot: 90 }),
      against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
      against(wc, 'S', 'wc', 0.4), against(wc, 'W', 'basin', 0.3),
      against(laundry, 'W', 'washer', 0.6), against(laundry, 'W', 'dryer', 1.25), against(laundry, 'S', 'sink.utility', 0.3), against(laundry, 'N', 'shelves', 0.3, { w: 1.8 }),
      // entry
      against(entryR, 'E', 'bootbench', 0.4, { w: 1.8 }), against(entryR, 'E', 'coats', 2.4, { w: 1.8 }), against(entryR, 'W', 'cupboard', 0.6, { w: 2.4 }),
      f('parcel.hatch', 16.9, 13.9, { rot: 180 }), f('wheelchair', 14.5, 13.2), f('call.point', 15.4, 14.3),
      // kitchen: 6.8 m of worktop in an L, dishwasher, oven at waist height
      kitchenRun(kitchen, 'S', 1.2, { w: 4.4, sink: 2.0, hob: 3.5, dishwasher: 1.1, fridge: false }),
      against(kitchen, 'E', 'counter', 0.8, { w: 2.4 }), against(kitchen, 'E', 'oven', 3.25), against(kitchen, 'E', 'fridge', 3.9),
      f('table.dining6', 19.4, 9.2), f('turn', 21.9, 11.6),
      // the suite
      against(sBed, 'E', 'bed.double', 1.0), f('bedside', 30.75, 0.5, { rot: 90 }), against(sBed, 'W', 'wardrobe', 0.4, { w: 1.8 }), against(sBed, 'N', 'desk', 2.4),
      f('shower.level', 29.9, 7.1), against(sBath, 'E', 'wc', 0.5), against(sBath, 'N', 'basin', 0.9),
      kitchenRun(sBox, 'W', 0.6, { w: 2.4, sink: 0.3, hob: 1.5, fridge: 'end' }), f('table.dining4', 27.6, 9.2), f('sofa.2', 30.3, 8.6, { rot: 90 }), f('armchair', 26.2, 12.9, { rot: 200 }),
      against(sEntry, 'W', 'coats', 0.2, { w: 1.4 }),
    ],
    notes: [
      note('One door between home and suite', [25.2, 6.4]),
      note('Night-care robot dock', [4.6, 1.0]),
      note('Lifting robot or carer: 2.5 m each side', [3.0, 11.4]),
    ],
    sightlines: [
      sightline([3.0, 5.3], [8.4, 0.4], { name: 'The WC from the pillow' }),
      sightline('sink', 'living', { name: 'The living room from the sink' }),
    ],
    routes: [route('month', 'A daughter in the suite, a father in the care bed', [
      stop([27.6, 12.6], 'Coffee in the suite. The night robot’s log: Jan was turned at two and at five, slept through', { time: '06:45' }),
      stop([24.0, 7.2], 'Through the joining door, because she wants to, not because a rota says so', { time: '07:00', via: [[26.2, 8.6], [26.2, 7.2], [25.2, 7.2]] }),
      stop([4.6, 12.6], 'The robot lifts; she chooses the shirt. The profiling bed is clear on both sides', { time: '07:05', via: [[15.6, 7.2], [6.6, 7.2], [5.0, 8.6], [5.0, 9.6]] }),
      stop([7.2, 11.6], 'Shower through the bedroom’s own bathroom door, under the hoist-ready ceiling', { time: '07:15', via: [[5.6, 12.0], [6.0, 12.0]] }),
      stop([20.4, 11.6], 'Breakfast for three at the kitchen table; the neighbours pass the window on their way to swim', { time: '08:00', via: [[7.5, 9.0], [7.5, 7.2], [18.6, 7.2], [18.8, 11.6]] }),
      stop([11.8, 3.6], 'Jan wheels out to the loggia; Mieke reads the paper', { time: '08:45', via: [[18.8, 8.0], [13.0, 7.2], [11.8, 6.0]] }),
      // the suite door to the lift is measured in the frame of C east corner, which is placed unturned: the lift landing is just east of the home
      stop([30.0, 14.2], `She leaves by her own door, ${metres([[30.0, 14.4], [30.0, 16.0], [34.2, 16.0], [34.2, 14.4], [34.4, 12.6], [34.5, 11.2]])} m from the lift, for the bath across the bridge`, { time: '09:15', via: [[11.8, 6.0], [13.0, 7.2], [24.4, 7.2], [25.2, 7.2], [26.4, 8.8], [29.6, 11.6]] }),
    ])],
  });
})();

// ---------------------------------------------------------------- home D: the corner home of the two northern wings
// The same shell and the same suite as C, for the corners whose garden front faces north-west or north-east (C west and C north
// corner until this revision, whose loggias got no winter sun). The outdoor room moves to the court side, which faces south-east or
// south-west on those wings: a porch on the gallery beside the front door, as in B. The kitchen takes the loggia's place on the
// garden front and opens into the living room, so this home is the open-plan one of the four: kitchen, table and sofa in one room
// 12.4 m long, the study, bedrooms and suite behind doors.
const D = (() => {
  const bed1 = room('bed1', 'bedroom', rect(0, 0, 6, 6), { name: 'Main bedroom', main: true, note: 'Corner room, light from two sides, 2.1 m clear each side of the bed' });
  const wet1 = room('wet1', 'bath', rect(6, 0, 3.2, 3.6), { name: 'Wet room', note: 'Opens off the bedroom; WC in sight of the pillow' });
  const dressing = room('dressing', 'dressing', rect(6, 3.6, 3.2, 2.4), { name: 'Dressing room' });
  const kitchen = room('kitchen', 'kitchen', rect(9.2, 0, 5.2, 6), { name: 'Kitchen', note: 'Open to the living room: cook, table and sofa in one long room on the garden' });
  // H6: the 46 m2 run of hall and crossing was a corridor nobody sat in. The living room now takes the west 7.2 m of the crossing,
  // so it is 7.2 x 8.4 m, lit from the garden and, through the porch's 2.4 m glass doors, from the court: the front door opens
  // into a sitting room. What is left of the crossing is a 3.6 m lobby to the study, the WC and the suite.
  const living = room('living', 'living', [[14.4, 0], [21.6, 0], [21.6, 8.4], [14.4, 8.4]], { name: 'Living room', note: 'Garden window one side, porch glass the other; the kitchen table at one end' });
  const study = room('study', 'study', rect(21.6, 0, 3.6, 6), { name: 'Study', note: 'A room to close the door on' });
  const sBed = room('sBed', 'guest', rect(25.2, 0, 6, 4.8), { name: 'Suite bedroom', note: 'A daughter, a grandchild, a friend: one of the household' });
  const wg = room('wg', 'wintergarden', rect(0, 6, 6, 3.6), { name: 'Garden hall', note: 'A winter garden where the hall ends in light' });
  const hall = room('hall', 'hall', rect(6, 6, 8.4, 2.4), { name: 'Hall', note: 'Bench, books, night lights' });
  const crossing = room('crossing', 'hall', rect(21.6, 6, 3.6, 2.4), { name: 'Lobby', note: 'Study, WC, the suite' });
  const bed2 = room('bed2', 'bedroom', rect(0, 9.6, 6, 4.8), { name: 'Second bedroom', note: 'Drawn with a profiling bed: 2.5 m clear both sides, its own door to the bathroom' });
  const bath2 = room('bath2', 'bath', rect(6, 8.4, 3, 6), { name: 'Bathroom', note: 'Bath and level shower' });
  const store = room('store', 'storage', rect(9, 8.4, 3, 6), { name: 'Store' });
  const laundry = room('laundry', 'laundry', rect(12, 8.4, 2.4, 6), { name: 'Laundry' });
  const entryR = room('entry', 'entry', rect(14.4, 8.4, 3.2, 6), { name: 'Entry', note: 'Seat, shelf, parcel hatch, wheelchair bay' });
  const porch = room('terrace', 'terrace', rect(17.6, 8.4, 5.2, 6), { name: 'Porch', note: 'On the gallery, in the sun: the court side faces south here' });
  const wc = room('wc', 'wc', rect(22.8, 8.4, 2.4, 2.6), { name: 'WC' });
  const pantry = room('pantry', 'pantry', rect(22.8, 11, 2.4, 3.4), { name: 'Larder', note: 'The delivery robot fills it from the porch' });
  const sLiving = room('sLiving', 'studio', [[25.2, 4.8], [28.5, 4.8], [28.5, 8.4], [31.2, 8.4], [31.2, 12], [28.8, 12], [28.8, 14.4], [25.2, 14.4]], { name: 'Suite sitting room', note: 'Kitchenette, table for two, window to the gallery' });
  const sBath = room('sBath', 'bath', rect(28.5, 4.8, 2.7, 3.6), { name: 'Suite shower' });
  const sEntry = room('sEntry', 'entry', rect(28.8, 12, 2.4, 2.4), { name: 'Suite door' });
  const sBox = rect(25.2, 8.4, 6, 6);
  return unit({
    id: 'D', name: 'Corner home with a suite and a porch', occupants: 3, accessible: true, stepFree: true,
    description: 'The corner home of the two northern wings, for a household of three: a couple and one more of the family in an 86 m² suite with its own front door by the lift. Where C has a loggia on the garden front, this home has its porch on the court side, which faces south-east or south-west on these wings, beside the front door and on the gallery. The kitchen is on the garden front and open to the living room: the one open-plan home of the four, with bedrooms, study and suite behind doors.',
    outline: rect(0, 0, 31.2, 14.4),
    rooms: [bed1, wet1, dressing, kitchen, living, study, sBed, wg, hall, crossing, bed2, bath2, store, laundry, porch, entryR, wc, pantry, sLiving, sBath, sEntry],
    doors: [
      entry('entry', { at: [16.0, 14.4], w: 1.0, hinge: 'end' }),
      entry('sEntry', { at: [30.0, 14.4], w: 1.0, hinge: 'end' }),
      door('entry', 'living', { kind: 'opening', w: 2.0, at: [16.0, 8.4] }), door('living', 'hall', { kind: 'opening', w: 2.0, at: [14.4, 7.2] }),
      open('crossing', 'living'), open('kitchen', 'living'),
      door('hall', 'kitchen', { kind: 'opening', w: 1.8, at: [12.6, 6] }),
      door('crossing', 'study', { w: 0.95, at: [23.4, 6], into: 'study' }),
      door('crossing', 'sLiving', { w: 0.95, at: [25.2, 7.2], into: 'sLiving' }),
      door('hall', 'wg', { kind: 'opening', w: 2.0 }),
      door('wg', 'bed1', { w: 0.95, at: [5.0, 6], into: 'bed1', hinge: 'end' }),
      door('wg', 'bed2', { w: 0.95, at: [5.0, 9.6], into: 'bed2', hinge: 'end' }),
      door('bed1', 'wet1', { kind: 'sliding', glazed: true, w: 0.95, at: [6, 2.4] }),
      door('bed1', 'dressing', { kind: 'sliding', w: 0.95, at: [6, 4.8] }),
      door('bed2', 'bath2', { kind: 'sliding', w: 0.95, at: [6, 12.0] }),
      door('hall', 'bath2', { kind: 'sliding', w: 0.95, at: [7.5, 8.4] }),
      door('hall', 'store', { kind: 'sliding', w: 0.9, at: [10.5, 8.4] }),
      door('hall', 'laundry', { kind: 'sliding', w: 0.95, at: [13.2, 8.4] }),
      door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [20.2, 8.4] }),
      door('entry', 'terrace', { kind: 'glazed', w: 0.95, at: [17.6, 10.2] }),
      door('crossing', 'wc', { kind: 'sliding', w: 0.95, at: [24.0, 8.4] }),
      door('terrace', 'pantry', { kind: 'sliding', w: 0.9, at: [22.8, 12.6] }),
      door('sLiving', 'sBed', { kind: 'opening', w: 2.4, at: [26.85, 4.8] }),
      door('sLiving', 'sBath', { kind: 'sliding', w: 0.9, at: [28.5, 6.6] }),
      door('sEntry', 'sLiving', { kind: 'opening', w: 1.4, at: [30.0, 12.0] }),
    ],
    windows: [
      win('bed1', 'N', { w: 3.0 }), win('bed1', 'W', { w: 2.4, at: [0, 2.2] }), win('wet1', 'N', { w: 1.2, kind: 'high', at: [7.2, 0] }),
      win('kitchen', 'N', { w: 3.6 }), win('living', 'N', { full: true }), win('study', 'N', { w: 2.0 }), win('sBed', 'N', { w: 3.0 }),
      win('wg', 'W', { full: true }), win('bed2', 'W', { w: 2.4 }),
      win('sLiving', 'S', { w: 2.4, at: [27.0, 14.4] }),
    ],
    furniture: [
      // main bedroom, wet room, dressing room: as in C
      against(bed1, 'S', 'bed.king', 2.1), f('bedside', 1.6, 5.58, { rot: 180 }), f('bedside', 3.95, 5.58, { rot: 180 }),
      f('armchair', 0.4, 0.4, { rot: 315 }), f('turn', 3.6, 1.2), f('robot.dock', 5.15, 0.05), f('walker', 1.2, 3.4), f('call.point', 1.8, 5.9), f('call.point', 4.2, 5.9), f('grab.rail', 5.86, 3.2, { rot: 90 }),
      against(wet1, 'N', 'wc', 2.2), against(wet1, 'E', 'basin', 1.6), f('shower.level', 6.1, 0.1), f('stool', 6.2, 0.2), f('turn', 6.9, 1.7), f('grab.rail', 8.75, 0.1, { rot: 90 }), f('call.point', 7.6, 0.02),
      against(dressing, 'N', 'wardrobe', 0.5, { w: 2.6 }), against(dressing, 'S', 'bench', 1.2),
      // kitchen: an L of worktop under the garden window and along the wet-room wall, oven and fridge at standing height, the table between kitchen and sofa
      kitchenRun(kitchen, 'N', 0.6, { w: 4.4, sink: 1.0, hob: 3.0, dishwasher: 0.1, fridge: false }),
      against(kitchen, 'W', 'counter', 1.0, { w: 1.4 }), against(kitchen, 'W', 'oven', 2.4), against(kitchen, 'W', 'fridge', 3.05),
      f('table.dining6', 15.2, 0.9), f('turn', 10.3, 1.9),
      // living room: the sofa faces the stove; the table is by the kitchen; two chairs by the porch glass, in the court's sun
      f('rug', 17.8, 2.6, { w: 3.2, d: 2.4 }), f('sofa.3', 18.3, 4.8, { rot: 180 }), f('table.coffee', 18.7, 3.4), f('armchair', 19.6, 1.4, { rot: 80 }),
      against(living, 'E', 'stove', 2.4), f('bookshelf', 21.25, 4.0, { rot: 90, w: 1.8 }),
      f('armchair', 18.2, 7.0, { rot: 160 }), f('armchair', 20.6, 6.6, { rot: 200 }), f('table.side', 19.7, 7.6), f('plant', 14.6, 7.8),
      // study
      against(study, 'N', 'desk', 1.0), against(study, 'E', 'bookshelf', 1.6, { w: 3.6 }), against(study, 'W', 'bookshelf', 1.6, { w: 2.6 }), f('armchair', 22.4, 3.2, { rot: 290 }),
      // halls
      against(hall, 'N', 'bookshelf', 0.2, { w: 2.4 }), against(hall, 'S', 'bench', 2.2),
      f('tree.small', 2.6, 6.6), f('windowseat', 0.05, 6.9, { rot: 270 }), against(wg, 'S', 'planter', 0.9, { w: 2.4 }), f('table.side', 0.9, 6.15), f('plant', 0.3, 9.0),
      // second bedroom with a profiling bed, bathroom, store, laundry
      against(bed2, 'S', 'bed.hospital', 2.5), f('bedside', 1.95, 13.95, { rot: 180 }), against(bed2, 'N', 'wardrobe', 0.5, { w: 1.8 }), f('armchair', 0.4, 10.9, { rot: 300 }),
      f('hoist.track', 3.6, 12.0, { w: 2.3 }), f('call.point', 3.7, 14.3),
      against(bath2, 'S', 'bath', 0.6, { w: 1.75, d: 0.8 }), f('shower.level', 6.1, 12.3), against(bath2, 'E', 'wc', 1.9), against(bath2, 'E', 'basin', 0.6), f('turn', 6.4, 10.4), f('call.point', 8.9, 11.2, { rot: 90 }),
      against(store, 'W', 'shelves', 0.9, { w: 4.8 }), against(store, 'E', 'shelves', 0.9, { w: 4.8 }), against(store, 'S', 'shelves', 0.6, { w: 1.8 }),
      against(laundry, 'W', 'washer', 1.2), against(laundry, 'W', 'dryer', 1.85), against(laundry, 'S', 'sink.utility', 0.3), against(laundry, 'E', 'shelves', 1.4, { w: 2.4 }),
      // porch: a table in the sun, planters on the gallery edge
      f('table.dining4', 19.4, 10.6), f('planter', 17.8, 13.75, { w: 1.6 }), f('planter', 20.8, 13.75, { w: 1.6 }), f('rocker', 21.4, 9.0, { rot: 200 }), f('plant', 17.8, 8.6),
      // entry, WC, larder
      against(entryR, 'W', 'bootbench', 0.3, { w: 1.8 }), against(entryR, 'W', 'coats', 2.4, { w: 1.6 }), f('parcel.hatch', 14.6, 13.9, { rot: 180 }), f('wheelchair', 16.6, 9.0), f('call.point', 17.2, 14.3),
      against(wc, 'E', 'wc', 1.6), against(wc, 'W', 'basin', 1.4), f('grab.rail', 24.0, 10.94),
      against(pantry, 'E', 'shelves', 0.2, { w: 2.6 }), against(pantry, 'S', 'shelves', 0.1, { w: 1.6 }),
      // the suite, as in C
      against(sBed, 'E', 'bed.double', 1.0), f('bedside', 30.75, 0.5, { rot: 90 }), against(sBed, 'W', 'wardrobe', 0.4, { w: 1.8 }), against(sBed, 'N', 'desk', 2.4),
      f('shower.level', 29.9, 7.1), against(sBath, 'E', 'wc', 0.5), against(sBath, 'N', 'basin', 0.9),
      kitchenRun(sBox, 'W', 0.6, { w: 2.4, sink: 0.3, hob: 1.5, fridge: 'end' }), f('table.dining4', 27.6, 9.2), f('sofa.2', 30.3, 8.6, { rot: 90 }), f('armchair', 26.2, 12.9, { rot: 200 }),
      against(sEntry, 'W', 'coats', 0.2, { w: 1.4 }),
    ],
    notes: [
      note('One room: kitchen, table, sofa', [14.4, 3.0]),
      note('Night-care robot dock', [4.6, 1.0]),
      note('Porch on the gallery', [20.2, 12.6]),
    ],
    sightlines: [
      sightline([3.0, 5.3], [8.4, 0.4], { name: 'The WC from the pillow' }),
      sightline('sink', 'living', { name: 'The living room from the sink' }),
      sightline([16.0, 9.6], 'terrace', { name: 'The porch from the front door' }),
    ],
    routes: [route('porch', 'Tea on the porch, the gallery going by', (() => {
      const toKettle = [[3.0, 4.6], [4.2, 5.6], [5.0, 6.0], [5.0, 7.2], [12.6, 7.2], [12.6, 5.4], [11.0, 1.4]];
      const toPorch = [[11.0, 1.4], [12.6, 5.0], [14.4, 7.2], [20.2, 7.6], [20.2, 8.4], [19.8, 9.6]];
      const toDoor = [[19.8, 9.6], [17.6, 10.2], [16.0, 12.6], [16.0, 14.2]];
      return [
        stop(toKettle[0], 'Up at seven; the robot has opened the blinds', { time: '07:00' }),
        hop('07:10', toKettle, (d) => `${d} m to the kettle, through the garden hall and past the bookshelves`),
        hop('07:30', toPorch, (d) => `Tea on the porch, ${d} m on: the court side faces south here, so the low sun reaches the table`),
        hop('08:40', toDoor, (d) => `${d} m to the front door and the gallery; the neighbours going down to swim stop for a word on the way`),
      ];
    })())],
  });
})();

// ---------------------------------------------------------------- cores: at the middle of each wing a stair, a bed lift and a second shaft
// In the top-wing frame the core block is x 31.2-40.8. Court half (y 7.2-14.4): second shaft, bed lift, a tongue of landing, stair.
// The bed lift is 2.4 x 3.3 m to wall centres (car 1.8 x 2.7 m, NHS HTM 08-02) and is entered on its short side through a 1.4 m door.
const SHAFT2 = rect(31.2, 7.2, 2.1, 3.3), LIFT = rect(33.3, 7.2, 2.4, 3.3), STAIR = rect(37.5, 7.2, 3.3, 6.0), RISER = rect(37.5, 13.2, 3.3, 1.2);
const LOBBY = [[31.2, 10.5], [35.7, 10.5], [35.7, 7.2], [37.5, 7.2], [37.5, 14.4], [31.2, 14.4]];
const LOBBYBOX = rect(31.2, 10.5, 6.3, 3.9), CONS = rect(31.2, 0, 9.6, 7.2), RING = rect(14.4, 14.4, 54, 3.6), SPOKE = rect(32.4, 18, 3.6, 14.4);
const cores = [0, 1, 2, 3].flatMap((k) => W(k, [
  core(`s-${WID[k]}`, 'stair', STAIR, { name: `${WNAME[k]} stair`, refuge: true }),
  core(`l-${WID[k]}`, 'lift', LIFT, { name: `${WNAME[k]} bed lift`, cars: 1, car: 'bed', evac: true }),
  core(`r-${WID[k]}`, 'riser', RISER, { name: 'Riser' }),
  k === GOODS ? core(`g-${WID[k]}`, 'lift', SHAFT2, { name: 'Goods and robot lift', use: 'goods', through: true }) : null,
].filter(Boolean)));
// The pavilion's own stair and lift, ground and first floor only: the neighbours' way up from the Long Table's foyer to the bath house,
// so nobody from outside ever uses a residents' landing. Stretcher-sized car (HTM 08-02): a chair from the pool hoist fits.
const P0 = 32.4, P1 = 54;
cores.push(
  core('l-pav', 'lift', rect(37.8, P0, 2.4, 3.0), { name: 'Bath house lift', cars: 1, car: 'stretcher', levels: [0, 1] }),
  core('s-pav', 'stair', rect(40.2, P0, 4.8, 3.0), { name: 'Bath house stair', levels: [0, 1] }),
);

/** What every level has at each core, in the top-wing frame: the landing (a protected lobby), the robot dock, their doors. */
function landing(k, note0) {
  const id = WID[k];
  return {
    spaces: [
      space(`lobby-${id}`, 'stairlobby', LOBBY, { name: `${WNAME[k]} landing`, note: note0 || 'Protected lobby: stair with a refuge, evacuation bed lift, a bench. Press a call point anywhere and the landing’s robot comes first, then the landing host, then the house nurse', landing: id, zone: 'home' }),
      k === GOODS ? null : space(`dock-${id}`, 'robotdepot', SHAFT2, { name: 'Robot dock', note: 'The landing’s cleaning and carrying robots; slings and spare chairs', label: false }),
    ].filter(Boolean),
    doors: [
      door(`lobby-${id}`, `s-${id}`, { w: 1.0, at: [37.5, 11.8], into: `s-${id}` }),
      door(`lobby-${id}`, `l-${id}`, { kind: 'sliding', w: 1.4, at: [34.5, 10.5] }),
      k === GOODS ? door(`lobby-${id}`, `g-${id}`, { kind: 'sliding', w: 1.4, at: [32.25, 10.5] }) : door(`lobby-${id}`, `dock-${id}`, { kind: 'sliding', w: 0.9, at: [32.25, 10.5] }),
    ],
    furniture: [against(LOBBYBOX, 'W', 'bench', 2.0), f('call.point', 33.05, 10.56), k === GOODS ? null : f('robot.dock', 31.85, 7.4)].filter(Boolean),
  };
}
const turn = (k, part) => Object.fromEntries(Object.entries(part).map(([key, v]) => [key, key === 'units' ? v : W(k, v)]));
const merge = (parts, key) => parts.flatMap((p) => (p[key] || []).flat(Infinity).filter(Boolean));

// ---------------------------------------------------------------- the landing rooms: four on every home floor, the residents' own
// Phase H5 (docs/homes/programme-audit.md): the sixteen 69 m2 conservatories were sized for show, not for the 18 people of a floor.
// Each landing now has one glass room sized by the programme maths at the HIGH scenario for its floor (8 homes, 18 people), within
// 0.85 to 1.25 x need, a landing bay (circulation) in front of it and, where the room is narrower than the bay, an open-air loggia.
// Every floor has the four kinds of room, in a different wing on each floor type; the names, planting and the post room change by level.
//   tea room and post (use cafe, need 25 m2)  9.6 x 3.1 = 29.76     potting room (growing, 30)  9.6 x 3.8 = 36.48
//   reading room (library, 20)                6.6 x 3.6 = 23.76     card room (games, 20)       6.6 x 3.6 = 23.76
const BAY = { cafe: { w: 9.6, d: 3.1 }, growing: { w: 9.6, d: 3.8 }, library: { w: 6.6, d: 3.6 }, games: { w: 6.6, d: 3.6 } };
const BAYUSE = { home1: ['growing', 'cafe', 'library', 'games'], home: ['cafe', 'growing', 'games', 'library'] }; // by wing: SE, SW, NW, NE
const bayRect = (use) => rect(40.8 - BAY[use].w, 0, BAY[use].w, BAY[use].d);
const loggiaRect = (use) => (BAY[use].w < 9.6 ? rect(31.2, 0, 9.6 - BAY[use].w, BAY[use].d) : null);
const stripRect = (use) => rect(31.2, BAY[use].d, 9.6, 7.2 - BAY[use].d);
/** The furniture of a landing room, by what it is; `post` adds the floor's post shelves (one landing a floor, a different wing each floor). */
const BAYDOOR = 36.6; // every landing room's glazed door, on the line of the lift landing
const KIT = {
  cafe: (post) => [f('table.dining4', 33.4, 0.3, { rot: 90 }), f('table.cafe', 31.8, 0.3), f('armchair', 36.0, 0.4, { rot: 160 }), f('counter', 38.4, 0.05, { w: 2.2 }), f('plant', 40.2, 2.4),
    post ? f('mailboxes', 31.25, 1.95, { rot: 270, w: 1.0 }) : f('plant', 31.3, 2.4)],
  growing: (post) => [f('workbench', 31.6, 0.1, { w: 2.4 }), f('stool', 32.4, 1.0), f('herbbed.high', 34.8, 0.15), f('herbbed.high', 38.2, 0.15), f('shelves', 40.3, 0.4, { rot: 90, w: 2.0 }),
    post ? f('mailboxes', 31.4, 3.45, { rot: 180, w: 1.4 }) : f('planter', 31.4, 3.2, { rot: 180, w: 1.4 })],
  library: (post) => [f('bookshelf', 40.4, 0.3, { rot: 90, w: 3.0 }), f('sofa.2', 35.0, 0.15), f('armchair', 37.8, 0.6, { rot: 200 }), f('table.side', 37.0, 0.3),
    post ? f('mailboxes', 34.3, 3.25, { rot: 180, w: 1.6 }) : f('bookshelf', 34.3, 3.2, { rot: 180, w: 1.6 })],
  games: (post) => [f('table.dining4', 34.6, 0.3, { rot: 90 }), f('table.dining4', 38.0, 0.3, { rot: 90 }), f('armchair', 34.5, 2.2, { rot: 60 }),
    post ? f('mailboxes', 40.45, 1.4, { rot: 90, w: 1.2 }) : f('shelves', 40.35, 1.4, { rot: 90, w: 1.2 })],
};
const loggiaKit = [f('bench', 31.4, 0.2, { rot: 270, w: 1.6 }), f('planter', 32.2, 0.1, { w: 1.8 }), f('plant', 33.6, 2.6)];
// [name, note, post room?] for the south-east, south-west, north-west and north-east landings of each home floor
const FLOORS = {
  1: { colour: 'apple-green', theme: 'Orchard floor', plant: 'espaliered apples and pears in the gallery planters', cons: [
    ['Quince house', 'Seed trays and cuttings for the orchard downstairs', false], ['Lemon house: tea and the post', 'The first floor’s post, parcels and newspapers, and a pot of tea: a reason to walk the gallery every morning', true],
    ['Fig room', 'Two armchairs and the long reads', false], ['Vine room', 'A jigsaw always on the go, cards at four', false]] },
  2: { colour: 'sea-blue', theme: 'Herb floor', plant: 'rosemary, thyme and bay in the gallery planters', cons: [
    ['Sage room: tea and the post', 'The second floor’s post, parcels and newspapers', true], ['Rosemary house', 'Potting bench, cuttings, the seed swap', false],
    ['Mint room', 'Chess, cards, a table for four', false], ['Lavender room', 'Books and a window seat', false]] },
  3: { colour: 'ochre', theme: 'Flower floor', plant: 'geraniums and sweet peas in the gallery planters', cons: [
    ['Geranium room', 'Tea at four', false], ['Jasmine house', 'The seed swap and the sweet peas', false],
    ['Camellia room', 'Cards and a jigsaw', false], ['Orchid room: books and the post', 'The third floor’s post, parcels and newspapers, and its shelf of borrowed books', true]] },
  4: { colour: 'brick-red', theme: 'Sky floor', plant: 'grasses and olives in the gallery planters', cons: [
    ['Olive room', 'Tea, and maps on the wall', false], ['Palm house', 'Tomatoes in summer, the lemons in winter', false],
    ['Bird room: cards and the post', 'The top floor’s post; binoculars and the swift boxes; cards on wet days', true], ['Fern room', 'Reading in the shade', false]] },
};
const hostOf = (k) => `The ${WNAME[k].toLowerCase()} landing’s households, turn about`;
const typeOf = (lv) => (lv === 1 ? 'home1' : 'home');
// the landing bay in front of the room: a bench, two chairs facing the glass, a planter by the stair
const bayKit = (use) => [f('bench', 31.3, BAY[use].d + 0.6, { rot: 270, w: 1.6 }), f('armchair', 38.3, BAY[use].d + 0.3, { rot: 20 }), f('armchair', 39.6, BAY[use].d + 0.3, { rot: 340 }), f('planter', 32.0, 6.55, { rot: 180, w: 1.8 })];
const consFurniture = (k, lv) => { const use = BAYUSE[typeOf(lv)][k]; return W(k, [...KIT[use](FLOORS[lv].cons[k][2]), loggiaRect(use) ? loggiaKit : null, bayKit(use)].flat().filter(Boolean)); };

// ---------------------------------------------------------------- home floors
function homeWing(k, lv) {
  const id = WID[k], L = landing(k), mid = k < 2 ? 'A' : 'B', first = lv === 1, use = BAYUSE[typeOf(lv)][k];
  const [cname, cnote] = FLOORS[lv].cons[k];
  const planters = [20.4, 26.4, 38.4, 44.4, 50.4, 56.4, 62.4].map((x) => f('planter', x, 17.35, { rot: 180 }));
  const bridgeTo = ['bathhall', 'rest', 'pool', 'pool'][k];
  return {
    units: [
      place(k < 2 ? 'C' : 'D', { at: cornerOf(0, 0, 31.2, 14.4, k), rot: 90 * k, label: `${k < 2 ? 'C' : 'D'} ${CORNER[k]} corner` }),
      place(mid, { at: cornerOf(40.8, 0, 31.2, 14.4, k), rot: 90 * k, mirror: 'x', label: `${mid} ${WNAME[k].toLowerCase()}` }),
    ],
    ...turn(k, {
      spaces: [
        ...L.spaces,
        space(`cons-${id}`, 'wintergarden', bayRect(use), { name: cname, note: cnote, host: hostOf(k), use, access: 'residents', serves: 'floor' }),
        loggiaRect(use) ? space(`loggia-${id}`, 'garden', loggiaRect(use), { name: 'Landing loggia', covered: true, label: false, note: 'Open to the air under the floor above: a bench for anyone who wants to sit out' }) : null,
        space(`bay-${id}`, 'landing', stripRect(use), { name: 'Landing bay', landing: id, zone: 'home', label: false, note: 'In front of the landing room: a bench by the lift' }),
        space(`gal-${id}`, 'gallery', RING, { name: 'Garden gallery', open: true, landing: id, zone: 'home', label: k === 0 ? undefined : false,
          note: k === 0 ? 'Roofed, open to the court, sliding glass screens in winter; kitchen windows, porches and front doors along it, a seat every 12 m' : null }),
        first ? space(`bridge-${id}`, 'bridge', SPOKE, { name: 'Glass bridge', glazed: true, label: k === 0 ? undefined : false, note: k === 0 ? 'Residents’ own way to the bath house, at any hour: 14.4 m, a bench halfway, a fob door at the far end' : null }) : null,
      ],
      doors: [
        ...L.doors,
        door(`lobby-${id}`, `gal-${id}`, { kind: 'double', w: 1.8, at: [34.2, 14.4], into: `gal-${id}` }),
        door(`cons-${id}`, `bay-${id}`, { kind: 'glazed', w: 1.2, at: [BAYDOOR, BAY[use].d] }),
        loggiaRect(use) ? door(`loggia-${id}`, `bay-${id}`, { kind: 'glazed', w: 1.2, at: [32.7, BAY[use].d] }) : null,
        first ? door(`bridge-${id}`, bridgeTo, { kind: 'double', w: 1.6, at: [34.2, 32.4], into: bridgeTo }) : null,
      ],
      windows: [win(`cons-${id}`, 'N', { full: true }), first ? [win(`bridge-${id}`, 'E', { w: 9.0 }), win(`bridge-${id}`, 'W', { w: 9.0 })] : null],
      furniture: [
        L.furniture,
        // the gallery: a bench and a memory shelf at each front door, planters along the rail, seats facing the court
        f('bench', 17.0, 14.5), f('table.side', 15.0, 14.5), f('plant', 28.9, 14.5), f('table.side', 30.7, 14.5), f('bench', 38.4, 14.5),
        f('bench', 47.4, 14.5), f('table.side', 51.6, 14.5), f('plant', 66.4, 14.5),
        planters, first ? null : f('planter', 32.4, 17.35, { rot: 180 }),
        f('bench.park', 23.4, 17.3), f('bench.park', 41.4, 17.3), f('bench.park', 59.4, 17.3), f('bench.park', 65.4, 17.3),
        first ? [f('bench', 32.5, 24.4, { rot: 270 }), f('plant', 35.4, 20.0), f('plant', 35.4, 30.0)] : null,
      ],
      notes: [],
    }),
    cons: consFurniture(k, lv),
  };
}
const SIGHTS = [
  sightline({ unit: 'C east corner', furniture: 'sink' }, 'gal-se', { name: 'The gallery from the sink of C east corner' }),
  sightline({ unit: 'C east corner', furniture: 'sink' }, [34.2, 16.0], { name: 'Who steps out of the south-east landing, from the sink of C east corner' }),
  sightline({ unit: 'A south-east', furniture: 'sink' }, [34.2, 16.0], { name: 'Who steps out of the south-east landing, from the sink of A south-east' }),
  sightline({ unit: 'A south-east', furniture: 'sink' }, 'gal-se', { name: 'The gallery from the sink of A south-east' }),
  sightline({ unit: 'B north-west', furniture: 'sink' }, 'gal-nw', { name: 'The gallery from the sink of B north-west' }),
  sightline({ unit: 'B north-west', at: [16.8, 11.8] }, 'gal-nw', { name: 'The gallery from the porch table of B north-west' }),
];
const levelNotes = (lv, extra = []) => [
  // what the gallery passes: C's kitchen window and A's on the two southern wings; D's porch, B's kitchen window and B's porch on the northern
  ...[0, 1, 2, 3].flatMap((k) => W(k, [note(`Floor ${lv} · ${FLOORS[lv].colour} doors`, [34.2, 16.6]), k < 2 ? note('Kitchen window', [22.6, 15.6]) : note('Porch', [20.2, 15.6]), note('Kitchen window', [43.8, 15.6]), k >= 2 ? note('Porch', [55.0, 15.6]) : null].filter(Boolean))),
  note(`${FLOORS[lv].theme}: ${FLOORS[lv].plant}`, [43.2, 20.4]), ...extra,
];
const homeDescription = (lv) => `Eight homes round the court; at each landing a lift opens between two front doors, a glass landing room and a bench. The ${FLOORS[lv].theme.toLowerCase()}: ${FLOORS[lv].colour} front doors, ${FLOORS[lv].plant}, and the floor number in the paving outside each lift. The four landing rooms are the residents’ own, sized for the eighteen people of the floor: a tea room, a potting room, a reading room and a card room, one of them the floor’s post room.`;

// level 1: the bath house, over the Long Table in the middle of the court, open to the neighbourhood
// The pavilion is 21.6 m square (x and y 32.4 to 54). Three rows:
//   y 32.4-37.8  the bath hall (the public's way in, from the pavilion lift and stair), the stair and lift, the sauna and the rest room
//   y 37.8-43.2  the Changing Places room and two changing rooms between the hall (dry side) and the pool (wet side); the hot pool
//   y 43.2-54    the warm pool hall, 21.6 x 10.8, with a 16 x 7 m tank
// Residents come over the four glass bridges, in a robe if they like: into the bath hall (south-east), the rest room (south-west) and
// straight onto the pool side (north-west, north-east), each through a fob door. The public comes up from the foyer of the Long Table.
const H1 = [0, 1, 2, 3].map((k) => homeWing(k, 1));
// H6: a bath house is a civic venue in the city model (one per 41,100 people), so here it is a long-tail venue of the catalogue at the
// size the house can honestly hold: 'sauna' (sauna and bathing room), 45 bathers at once, 40 + 8 x 45 = 400 m2; drawn 398.5 m2 in seven
// rooms (warm pool 30 bathers, hot pool and plunge 8, sauna 8, rest room 6; changing and the Changing Places room counted in)
const HALLP = [[P0, P0], [37.8, P0], [37.8, 35.4], [45, 35.4], [45, 37.8], [P0, 37.8]];
const BR = { cp: rect(P0, 37.8, 3.6, 5.4), chA: rect(36, 37.8, 4.8, 5.4), chB: rect(40.8, 37.8, 4.8, 5.4), hot: rect(45.6, 37.8, 4.2, 5.4), pool: rect(P0, 43.2, 21.6, 10.8), sauna: rect(45, P0, 4.8, 5.4), rest: rect(49.8, P0, 4.2, 10.8) };
const bathOpen = tail('bath-house', 45);
const home1 = floor({
  id: 'home1', name: 'First floor: homes and the bath house', levels: 1, height: 3.6, access: 'residents', serves: 'floor',
  description: `${homeDescription(1)} In the middle of the court the bath house, 45 bathers at once: a warm pool with a ramp and a hoist, a hot pool and a cold plunge, a sauna and a rest room, two changing rooms and a Changing Places room. Neighbours come up the pavilion stair from the Long Table’s foyer; residents cross the four glass bridges from their own landings and have the baths to themselves from seven to nine every morning and after eight at night.`,
  units: H1.flatMap((q) => q.units),
  spaces: [
    ...merge(H1, 'spaces'),
    ...[0, 1, 2, 3].map((k) => W(k, space(`void-${WID[k]}`, 'void', rect(36, 18, 32.4, 14.4), { name: 'Open to the court roofs and gardens', label: false }))),
    space('bathhall', 'lobby', HALLP, { name: 'Bath hall', zone: 'public', note: 'The neighbours’ way in, from the pavilion lift and stair: towels, the day’s hours, a bench. The south-east bridge door opens with a residents’ fob' }),
    space('cp', 'changing', BR.cp, { name: 'Changing Places room', accessible: true, ...bathOpen, label: 'Changing Places', note: '3.6 × 5.4 m: ceiling hoist, adult changing bench, peninsular WC, level shower; a door to each side' }),
    space('chA', 'changing', BR.chA, { name: 'Changing room', ...bathOpen, label: 'Changing', note: 'Cubicles, lockers, a level shower' }),
    space('chB', 'changing', BR.chB, { name: 'Changing room', ...bathOpen, label: 'Changing', note: 'Cubicles, lockers, a level shower' }),
    space('hot', 'spa', BR.hot, { name: 'Hot pool and cold plunge', ...bathOpen, occupancy: 8, note: '38 °C, fifteen minutes; a transfer wall and a rail at each; a cool seat by the window' }),
    space('pool', 'pool', BR.pool, { name: 'Warm pool', ...bathOpen, use: 'spa', occupancy: 30, host: 'The bath keepers: residents who swim at seven, and neighbours who learnt to here',
      note: '32 °C, 16 × 7 m, 1.2 m deep throughout. A 1:12 ramp down one side, steps, a pool hoist; the lifting robot waits on its dock. Residents only 07:00–09:00 and 20:00–22:00' }),
    space('sauna', 'sauna', BR.sauna, { name: 'Sauna', ...bathOpen, occupancy: 8, note: '70 °C, a low bench, a glass door' }),
    space('rest', 'lounge', BR.rest, { name: 'Steam and rest room', ...bathOpen, use: 'spa', occupancy: 6, note: 'Loungers, tea, no talking; the south-west bridge comes in here and straight on to the pool side' }),
  ],
  doors: [
    ...merge(H1, 'doors'),
    door('bathhall', 'l-pav', { kind: 'sliding', w: 1.2, at: [39.0, 35.4] }), door('bathhall', 's-pav', { w: 1.0, at: [42.6, 35.4], into: 's-pav' }),
    door('bathhall', 'cp', { kind: 'sliding', w: 1.1, at: [34.2, 37.8] }), door('bathhall', 'chA', { w: 0.95, at: [38.4, 37.8], into: 'chA' }), door('bathhall', 'chB', { w: 0.95, at: [43.2, 37.8], into: 'chB' }),
    door('cp', 'pool', { kind: 'sliding', w: 1.1, at: [34.2, 43.2] }), door('chA', 'pool', { w: 0.95, at: [38.4, 43.2], into: 'pool' }), door('chB', 'pool', { w: 0.95, at: [43.2, 43.2], into: 'pool' }),
    door('hot', 'pool', { kind: 'opening', w: 2.4, at: [47.7, 43.2] }), door('sauna', 'hot', { kind: 'glazed', w: 0.95, at: [49.2, 37.8] }), door('rest', 'hot', { kind: 'sliding', w: 1.2, at: [49.8, 40.5] }), door('rest', 'pool', { kind: 'sliding', w: 1.4, at: [51.9, 43.2] }),
  ],
  windows: [
    ...merge(H1, 'windows'),
    win('pool', 'W', { w: 6.0 }), win('pool', 'E', { w: 6.0 }), win('pool', 'S', { w: 9.0 }), win('rest', 'E', { w: 6.0 }), win('bathhall', 'N', { w: 1.2, at: [37.2, P0] }),
  ],
  furniture: [
    ...merge(H1, 'furniture'), ...H1.flatMap((q) => q.cons),
    // bath hall: a desk the bath keepers take turns at, a bench, towels
    f('reception', 32.6, 35.6, { w: 1.8 }), f('bench', 44.4, 35.5, { rot: 90, w: 1.6 }), f('shelves', 32.5, 33.6, { rot: 270, w: 1.4 }), f('call.point', 35.3, 37.74),
    // changing rooms: lockers, a bench, curtained cubicles, a level shower
    ...[36, 40.8].flatMap((x) => [f('lockers', x + 0.05, 38.2, { rot: 270, w: 2.4 }), f('bench', x + 0.1, 41.0, { rot: 90, w: 1.6 }), f('cubicle.partition', x + 3.6, 37.9, { rot: 90, w: 1.6 }), f('shower.level', x + 3.55, 41.9), f('call.point', x + 4.74, 40.4, { rot: 90 })]),
    // Changing Places room
    f('wc.accessible', P0 + 0.1, 38.0), f('bench.changing', P0 + 2.3, 38.0, { rot: 90 }), f('hoist.track', P0 + 0.6, 40.6, { w: 2.6 }), f('shower.level', P0 + 0.1, 41.9), f('basin', P0 + 2.6, 42.5, { rot: 180 }), f('call.point', P0 + 3.54, 40.4, { rot: 90 }),
    // hot pool and cold plunge
    f('hottub', 45.8, 38.4), f('plunge', 45.8, 41.0), f('call.point', 49.74, 42.4, { rot: 90 }),
    // warm pool: tank, ramp along the north side, steps, hoist, the lifting robot's dock, loungers
    f('pool', 35.2, 45.1, { w: 16.0, d: 7.0 }), f('pool.ramp', 35.2, 45.1, { rot: 90, w: 1.2, d: 14.4 }), f('pool.steps', 49.7, 49.0, { rot: 90 }), f('hoist.pool', 43.0, 52.15),
    f('robot.dock', 52.6, 48.4, { rot: 90 }), f('lounger', 32.7, 46.4), f('lounger', 32.7, 49.4), f('lounger', 52.9, 44.6), f('lounger', 52.9, 51.0), f('bench', 37.6, 53.3, { rot: 180 }),
    f('call.point', 41.0, 43.26), f('grab.rail', 34.4, 44.9), f('plant', 32.6, 53.0), f('plant', 53.3, 43.4),
    // sauna, steam and rest
    f('sauna.tier', 45.2, P0 + 0.2, { w: 4.4 }), f('sauna.stove', 45.2, 36.9), f('lounger', 52.6, 33.0), f('lounger', 52.6, 35.6), f('lounger', 52.6, 38.2), f('table.side', 52.9, 40.8),
  ],
  notes: levelNotes(1, [note('Ramp 1:12', [42.4, 45.7]), note('Hoist', [43.4, 52.8]), note('Steps', [50.4, 48.4]), note('Fob door', [33.4, 33.2]), note('Residents only 07:00–09:00, 20:00–22:00', [43.2, 50.2])]),
  sightlines: SIGHTS,
});

// levels 2 to 4
const HQ = [0, 1, 2, 3].map((k) => homeWing(k, 2));
const consOverride = (lv) => ({
  levels: lv, name: `${['', 'First', 'Second', 'Third', 'Fourth'][lv]} floor: the ${FLOORS[lv].theme.toLowerCase()}`, description: homeDescription(lv),
  spaces: Object.fromEntries([0, 1, 2, 3].map((k) => [`cons-${WID[k]}`, { name: FLOORS[lv].cons[k][0], note: FLOORS[lv].cons[k][1] }])),
  furniture: [0, 1, 2, 3].flatMap((k) => consFurniture(k, lv)),
  notes: levelNotes(lv, [note('Open to the gardens and the bath house roof below', [43.2, 43.2])]),
});
const home = floor({
  id: 'home', name: 'Home floors', levels: [2, 4], height: 3.6, access: 'residents', serves: 'floor',
  description: 'Eight homes round the court on each of three more floors; all four lifts go down to the bath-house bridges on the first floor, the cloister on the ground and up to the roof. Each floor has its own door colour, planting and four landing rooms: choose a level to see it.',
  units: HQ.flatMap((q) => q.units),
  spaces: [...merge(HQ, 'spaces'), space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the gardens', label: false })],
  doors: merge(HQ, 'doors'),
  windows: merge(HQ, 'windows'),
  furniture: [...merge(HQ, 'furniture'), ...HQ.flatMap((q) => q.cons)],
  notes: levelNotes(2, [note('Open to the gardens and the bath house roof below', [43.2, 43.2])]),
  overrides: [2, 3, 4].map(consOverride),
  // the residents' choice: a floor may re-fit its landing rooms once a year by vote; walls and areas stay, names and furniture change
  states: [{
    id: 'refit', name: 'After the 2031 re-fit', voted: 2031, by: 'the eighteen people of the herb floor, at the spring meeting', tally: { for: 11, against: 5, abstain: 2 },
    spaces: { 'cons-nw': { name: 'Mint room: music', note: 'Voted in: the card tables went to the Vine room, a keyboard with headphones came in', host: 'Pieter and the Thursday singers' }, 'cons-ne': { name: 'Lavender room: sewing', note: 'Voted in: two sewing machines and the mending basket; the books went down to the library', host: 'The menders of the floor' } },
    furniture: [...W(2, [f('piano.digital', 34.6, 0.1), f('stool', 35.2, 0.7), f('chair', 37.4, 1.0), f('chair', 38.2, 1.0), f('armchair', 39.6, 0.4, { rot: 200 }), f('mailboxes', 40.45, 1.4, { rot: 90, w: 1.2 })]),
      ...W(3, [f('sewing', 34.6, 0.1), f('sewing', 36.4, 0.1), f('table.dining4', 38.4, 0.3, { rot: 90 }), f('chair', 35.0, 1.4), f('chair', 36.8, 1.4)])],
  }],
  sightlines: SIGHTS.slice(0, 5),
});

// ---------------------------------------------------------------- ground floor: the shared house
// Three zones, drawn (zone: 'public' | residents' (the default) | 'home'):
//   PUBLIC: the five rooms on the square, the arcade (the south-east side of the cloister), the arcade link, the Long Table with its
//           foyer, the bowling alley and the Orangery gallery; every venue on the other three wings has its own street door.
//   RESIDENTS: the three other sides of the cloister, the links, the gardens, the care suite and the residents' rooms. Every door
//           from them to a public room opens with a fob; the care cloister (north-west) has a fob door at each end.
//   HOME: the four landings, each with its own door to the outside for the family, the ambulance and the last journey.
const resid = (extra = {}) => ({ access: 'residents', serves: 'building', ...extra });
// cloister windows only where the court side is a garden open to the sky, not a glasshouse
const CLWIN = [[22.4], [], [44.4, 60.0], [22.4, 44.4, 60.0]];
function groundCore(k) {
  const id = WID[k], L = landing(k, 'Home zone: stair with a final exit through the door hall; bed lift; loan chairs next door');
  const cl = [
    { name: 'The arcade', zone: 'public', enclosed: true, note: 'The south-east side of the cloister, open to the street by day: café, loom room, repair shop, print shop and grocer on one side, the bowling alley on the other' },
    { name: 'Cloister', note: 'Glazed winter walk for residents and their guests, a seat every 10 m; fob doors to every public room' },
    { name: 'Care cloister', enclosed: true, note: 'The care suite, the residents’ rooms and the memory garden’s one door; a fob door at each end and on the tea house, so nobody wanders out unseen' },
    { name: 'Cloister' },
  ][k];
  return turn(k, {
    spaces: [
      ...L.spaces,
      space(`scoot-${id}`, 'bikestore', rect(31.2, 0, 4.5, 7.2), { name: 'Scooter and chair bay', note: 'Charging bays, two loan wheelchairs' }),
      space(`door-${id}`, 'vestibule', rect(35.7, 0, 2.4, 7.2), { name: `${WNAME[k]} door`, zone: 'home', note: k === 0 ? 'Residents’ front door on the square: 1.5 m clear, straight to the bed lift' : 'The landing’s own outside door: 1.5 m clear for a stretcher or a bed' }),
      space(`post-${id}`, 'store', rect(38.1, 0, 2.7, 7.2), { name: 'Parcel room', note: 'Delivery robots sort here and fill the hatches upstairs', label: false }),
      space(`cl-${id}`, 'cloister', RING, { ...cl, label: k === 1 ? false : undefined }),
      space(`link-${id}`, 'link', SPOKE, k === 0 ? { name: 'Arcade link', zone: 'public', note: 'The neighbours’ way to the Long Table and the bath house stair, between the bowling alley and the orchard' }
        : { name: 'Glazed link', label: k === 1 ? undefined : false, note: k === 1 ? 'Residents’ link to the Long Table between the bowling alley and the Orangery gallery, a bench halfway' : null }),
    ],
    doors: [
      ...L.doors,
      door(`lobby-${id}`, `cl-${id}`, { kind: 'double', w: 1.8, at: [34.2, 14.4], into: `cl-${id}` }),
      door(`lobby-${id}`, `door-${id}`, { kind: 'double', w: 1.5, at: [36.6, 7.2], into: `door-${id}` }),
      door(`door-${id}`, 'out', { kind: 'double', w: 1.5, at: [36.9, 0], into: `door-${id}` }),
      door(`door-${id}`, `scoot-${id}`, { kind: 'sliding', w: 1.4, at: [35.7, 3.6] }),
      door(`door-${id}`, `post-${id}`, { kind: 'sliding', w: 0.9, at: [38.1, 3.6] }),
      door(`link-${id}`, k === 0 ? 'foyer' : 'longtable', { kind: 'glazed', w: 1.8, at: [34.2, 32.4] }),
      k === 0 || k === 2 ? door(`cl-${id}`, `link-${id}`, { kind: 'opening', w: 3.0, at: [34.2, 18] }) : null,
    ],
    windows: [
      ...CLWIN[k].map((x) => win(`cl-${id}`, 'S', { w: 6.0, at: [x, 18] })),
      ...(k === 0 ? [win(`link-${id}`, 'W', { w: 9.0 })] : k === 2 ? [win(`link-${id}`, 'E', { w: 9.0 })] : k === 3 ? [win(`link-${id}`, 'E', { w: 9.0 }), win(`link-${id}`, 'W', { w: 9.0 })] : []),
      win(`scoot-${id}`, 'N', { w: 1.8, kind: 'high' }),
    ],
    furniture: [
      L.furniture,
      f('scooter', 31.5, 0.4), f('scooter', 32.6, 0.4), f('scooter', 33.7, 0.4), f('scooter.bay', 31.4, 0.3), f('scooter.bay', 32.5, 0.3), f('scooter.bay', 33.6, 0.3),
      f('wheelchair', 31.5, 5.8, { rot: 270 }), f('wheelchair', 33.0, 5.8, { rot: 270 }),
      f('bench', 37.6, 4.6, { rot: 90 }), f('robot.dock', 39.9, 0.3, { rot: 90 }), f('shelves', 38.2, 5.2, { rot: 270, w: 1.6 }),
      f('bench', 32.5, 24.4, { rot: 270 }), f('plant', 35.4, 20.0), f('plant', 35.4, 30.2),
      f('planter', 20.0, 17.35, { rot: 180 }), f('planter', 26.6, 17.35, { rot: 180 }), f('planter', 47.4, 17.35, { rot: 180 }), f('planter', 55.2, 17.35, { rot: 180 }), f('planter', 63.6, 17.35, { rot: 180 }),
      f('bench', 38.4, 14.5),
    ],
    notes: [note('Fob door', [34.2, 15.4])],
  });
}
// ---- south-east wing, on the square: the café (a restaurant), the loom room, the repair shop, the print shop, the corner grocer
// Above: home C (bedrooms over x 0-6 and the suite bedroom over x 25.2-31.2, the front 4.8 m) and home A (bedrooms over x 57.6-63.6
// and 67.2-72, the front 6 m). The café and the grocer are demand venues (no noise or hazard rule of the catalogue); the loom room
// (72 dB(A), acoustic) is under C's living room and study; the print shop (78 dB(A), acoustic) under A's living room and kitchen.
const R0 = { cafe: rect(0, 0, 16.8, 14.4), loom: rect(16.8, 0, 7.2, 14.4), repair: rect(24, 0, 7.2, 14.4), print: rect(40.8, 0, 8.4, 14.4), wcs: rect(57.6, 7.2, 7.2, 7.2) };
const shopPoly = [[49.2, 0], [72, 0], [72, 14.4], [64.8, 14.4], [64.8, 7.2], [57.6, 7.2], [57.6, 14.4], [49.2, 14.4]];
const wingSE = turn(0, {
  spaces: [
    space('cafe', 'cafe', R0.cafe, { name: 'Café', occupancy: 70, ...REST, note: 'On the corner of the square from seven: one of the house’s two restaurants', host: 'Residents and neighbours, turn about; robots wash up' }),
    space('loom', 'studio', R0.loom, { name: 'Loom room', occupancy: 16, ...tail('textile-loom', 25), note: '25 looms and machines: six floor looms, table looms, sewing machines; every one can be worked from a chair', host: 'The weavers, Mondays and Thursdays' }),
    space('repair', 'workshop', R0.repair, { name: 'Clock and instrument repair', occupancy: 16, ...tail('clock-repair', 25), note: '25 benches at sitting height, with lamps, lenses and soldering stations: clocks, radios, violins, toasters', host: 'The menders: bring it on Wednesday, collect it on Saturday' }),
    space('print', 'workshop', R0.print, { name: 'Print shop', occupancy: 12, ...tail('print-shop', 8), note: '8 presses: two letterpress, a proofing press, risographs; type cases at standing and seated height. Posters for the square', host: 'The compositors’ club' }),
    space('shop', 'shop', shopPoly, { name: 'Corner grocer', ...GROCER, note: 'Bread, milk, stamps, seeds; a swap shelf at the back. One whole corner grocer of the city model', host: 'The grocer; robots stock the shelves at night' }),
    space('wcs', 'toilets', R0.wcs, { name: 'Toilets', zone: 'public', label: 'WCs' }),
  ],
  doors: [
    door('cafe', 'out', { kind: 'glazed', w: 3.0, at: [8.4, 0] }), door('cafe', 'cl-se', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-se' }),
    door('loom', 'out', { w: 1.0, at: [20.4, 0], into: 'loom' }), door('loom', 'cl-se', { kind: 'double', w: 1.6, at: [20.4, 14.4], into: 'loom' }), door('loom', 'repair', { kind: 'sliding', w: 1.2, at: [24, 10.8] }),
    door('repair', 'out', { w: 1.0, at: [27.6, 0], into: 'repair' }), door('repair', 'cl-se', { kind: 'double', w: 1.6, at: [27.6, 14.4], into: 'repair' }),
    door('print', 'out', { kind: 'double', w: 1.8, at: [45.0, 0], into: 'print' }), door('print', 'cl-se', { kind: 'double', w: 1.6, at: [45.0, 14.4], into: 'print' }),
    door('shop', 'out', { kind: 'double', w: 1.8, at: [53.4, 0], into: 'shop' }), door('shop', 'out', { kind: 'double', w: 1.6, at: [68.4, 0], into: 'shop' }),
    door('shop', 'cl-se', { kind: 'double', w: 1.6, at: [53.4, 14.4], into: 'shop' }), door('shop', 'cl-se', { w: 1.0, at: [66.6, 14.4], into: 'shop' }),
    door('shop', 'wcs', { w: 1.0, at: [57.6, 12.6], into: 'wcs' }), door('wcs', 'cl-se', { w: 1.0, at: [61.2, 14.4], into: 'wcs' }),
  ],
  windows: [
    win('cafe', 'N', { w: 3.6, at: [3.0, 0] }), win('cafe', 'N', { w: 3.6, at: [13.4, 0] }), win('cafe', 'W', { count: 2, w: 3.6 }),
    win('loom', 'N', { w: 1.8, at: [18.2, 0] }), win('loom', 'N', { w: 1.8, at: [22.6, 0] }),
    win('repair', 'N', { w: 1.8, at: [25.6, 0] }), win('repair', 'N', { w: 1.8, at: [29.8, 0] }),
    win('print', 'N', { w: 2.4, at: [42.4, 0] }), win('print', 'N', { w: 1.2, at: [47.8, 0] }),
    win('shop', 'N', { w: 3.6, at: [58.0, 0] }), win('shop', 'N', { w: 3.0, at: [63.2, 0] }),
  ],
  furniture: [
    // café: the counter on the arcade side, small tables in the windows, tables for four, a sofa corner
    against(R0.cafe, 'E', 'bar.counter', 3.4, { w: 4.4 }), against(R0.cafe, 'E', 'fridge', 8.6), array(f('table.cafe', 1.6, 0.9), { nx: 5, dx: 2.4 }),
    array(f('table.rest4', 1.4, 4.4), { nx: 4, dx: 3.0 }), array(f('table.rest4', 1.4, 7.8), { nx: 3, dx: 3.0 }),
    f('sofa.2', 1.0, 12.4, { rot: 180 }), f('armchair', 3.4, 11.2, { rot: 100 }), f('table.coffee', 1.2, 11.4), f('bookshelf', 0.05, 9.6, { rot: 270, w: 1.6 }), f('robot.dock', 11.6, 13.6, { rot: 180 }),
    // loom room
    f('loom', 17.2, 1.0), f('loom', 19.4, 1.0), f('loom', 21.8, 1.0), f('loom', 17.2, 3.4), f('loom', 19.4, 3.4), f('loom', 21.8, 3.4),
    f('sewing', 17.2, 6.2), f('sewing', 18.8, 6.2, { rot: 0 }), f('sewing', 21.8, 6.2), f('table.long', 18.0, 8.6, { w: 4.8 }),
    against(R0.loom, 'W', 'shelves', 11.0, { w: 2.4 }), f('armchair', 22.6, 12.4, { rot: 200 }), f('plant', 23.4, 11.4),
    // clock and instrument repair: benches under the windows and down one wall, a parts wall, the counter where things are handed in
    f('workbench', 24.4, 0.6, { label: 'Clocks' }), f('workbench', 28.8, 0.6, { label: 'Radios' }), against(R0.repair, 'E', 'workbench', 2.6, { w: 2.0, label: 'Strings' }), against(R0.repair, 'E', 'workbench', 5.2, { w: 2.0, label: 'Lamps' }),
    f('drawingtable', 24.6, 2.6), f('stool', 26.6, 1.6), f('stool', 29.4, 1.6), f('chair', 29.0, 3.6), f('chair', 29.0, 6.2),
    against(R0.repair, 'W', 'toolwall', 4.4, { w: 2.4 }), against(R0.repair, 'W', 'shelves', 7.2, { w: 1.8 }), f('reception', 25.4, 12.6, { w: 2.4 }), f('chair', 25.9, 11.6), f('chair', 27.0, 11.6),
    // print shop: the presses, type cases, a composing table, the drying rack
    f('printer', 41.4, 1.0, { label: 'Press' }), f('printer', 43.4, 1.0, { label: 'Press' }), f('printer', 41.4, 3.6, { label: 'Riso' }), f('printer', 43.4, 3.6, { label: 'Riso' }),
    against(R0.print, 'E', 'shelves', 1.0, { w: 3.6 }), f('drawingtable', 46.6, 5.4), f('table.long', 41.6, 6.8, { w: 3.6 }), against(R0.print, 'E', 'counter', 9.0, { w: 2.4 }),
    against(R0.print, 'W', 'sink.utility', 10.6), f('airer', 41.2, 12.2, { rot: 0 }), f('chair', 42.0, 9.2), f('chair', 43.4, 9.2),
    // corner grocer: shelves in rows, chiller cabinets, the till by the door, the swap shelf and a table at the back
    array(f('shelves', 50.2, 3.2, { w: 3.2 }), { nx: 2, ny: 3, dx: 3.8, dy: 2.4 }), against(rect(49.2, 0, 22.8, 7.2), 'E', 'fridge', 1.0), against(rect(49.2, 0, 22.8, 7.2), 'E', 'fridge', 1.8), against(rect(49.2, 0, 22.8, 7.2), 'E', 'fridge', 2.6),
    f('reception', 59.4, 1.2, { w: 2.4 }), f('market.stall', 64.6, 3.4), f('bookshelf', 71.6, 8.4, { rot: 90, w: 3.6 }), f('table.cafe', 66.4, 9.6), f('bench', 68.4, 13.85, { rot: 180 }),
    f('wc.row', 57.8, 7.3, { w: 3.6 }), f('wc.accessible', 63.2, 7.3), f('basin.double', 61.0, 11.0, { rot: 90 }), f('nappy', 59.0, 13.7, { rot: 180 }),
    f('bench', 17.4, 14.5), f('bench', 24.6, 14.5), f('bench', 47.2, 14.5), f('bench', 56.0, 14.5), f('bench', 63.4, 14.5),
  ],
  notes: [note('OPEN TO THE STREET', [8.4, 6.9]), note('Square', [49.2, 1.0]), note('Arcade: open by day', [42.0, 16.2]), note('Fob door', [68.0, 16.2]),
    note('6 floor looms, table looms, machines', [20.4, 11.6]), note('Benches at sitting height', [27.6, 9.0]), note('Letterpress and riso', [45.0, 11.2])],
});
// ---- south-west wing, on the lane: the food row (test kitchen, bakery school, preserving kitchen), goods in, the woodshop and the
// pottery, the reading room and the seed library. Above: home C (bedrooms over x 0-6 and 25.2-31.2) and home A (bedrooms over
// x 57.6-63.6 and 67.2-72). The woodshop (moderate hazard, buffer floor) and the pottery (moderate hazard, kilns) stand under A's
// living room, kitchen, loggia and winter garden only: no bedroom is directly above either, and each is its own fire compartment.
const R1 = { test: rect(0, 0, 9.6, 14.4), bakery: rect(9.6, 0, 7.2, 14.4), food: rect(16.8, 0, 9.6, 14.4), goods: rect(26.4, 0, 4.8, 14.4),
  wood: rect(40.8, 0, 9.6, 14.4), pottery: rect(50.4, 0, 7.2, 14.4), reading: rect(57.6, 0, 10.8, 14.4), seeds: rect(68.4, 0, 3.6, 14.4) };
const wingSW = turn(1, {
  spaces: [
    space('test', 'sharedkitchen', R1.test, { name: 'Test kitchen', occupancy: 24, ...tail('test-kitchen', 24), note: '24 cooks: twelve stations, half of them at seated height; the school comes on Thursdays', host: 'Whoever is teaching: jam in August, dumplings in February' }),
    space('bakery', 'sharedkitchen', R1.bakery, { name: 'Bakery school', occupancy: 20, ...tail('bakery-school', 20), note: '20 bakers: two deck ovens, proving cabinets, benches at two heights. It bakes the Long Table’s bread', host: 'The Saturday bakers' }),
    space('food', 'sharedkitchen', R1.food, { name: 'Preserving kitchen', occupancy: 12, ...tail('food-production', 3), note: '3 small production lines: jams and chutneys from the orchard, pickles, the bakery’s biscuits, labelled and sold at the grocer', host: 'The preserving club; robots fill and wash the jars' }),
    space('goods', 'service', R1.goods, { name: 'Goods in and robot depot', note: 'Robot-scale: crates in from the lane, up by the goods lift, or along the robot way to the kitchen' }),
    space('wood', 'workshop', R1.wood, { name: 'Woodshop', occupancy: 24, ...tail('woodshop', 24, { compartment: true }), note: '24 benches. Its own fire compartment; dust extraction interlocked with every machine; the robot breaks down sheet stock on the saw. No bedroom above', host: 'The tool keepers; shared with the school next door' }),
    space('pottery', 'makerspace', R1.pottery, { name: 'Pottery', occupancy: 28, ...tail('pottery', 28, { compartment: true }), note: '28 wheels and benches, two kilns in the kiln bay, vented outside. Its own fire compartment; no bedroom above', host: 'The Tuesday potters' }),
    space('reading', 'library', R1.reading, { name: 'Reading room', occupancy: 56, ...tail('reading-room', 56), note: '56 reader seats: chairs that are easy to get out of, a fire, the newspapers, large-print shelves by the door', host: 'The readers’ rota and the robot that reshelves' }),
    space('seeds', 'library', R1.seeds, { name: 'Seed library', occupancy: 6, ...tail('seed-library', 24), note: '24 cabinets of seed in drawers: borrow a packet in spring, bring back twice as much in autumn', host: 'The growers' }),
  ],
  doors: [
    door('test', 'out', { w: 1.0, at: [4.8, 0], into: 'test' }), door('test', 'bakery', { kind: 'opening', w: 1.6, at: [9.6, 11.2] }),
    door('bakery', 'cl-sw', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-sw' }), door('bakery', 'out', { w: 1.0, at: [15.6, 0], into: 'bakery' }),
    door('food', 'out', { kind: 'double', w: 1.6, at: [21.6, 0], into: 'food' }), door('food', 'cl-sw', { kind: 'double', w: 1.6, at: [21.6, 14.4], into: 'food' }), door('food', 'goods', { kind: 'sliding', w: 1.2, at: [26.4, 7.2] }),
    door('goods', 'out', { kind: 'double', w: 1.8, at: [28.8, 0], into: 'goods' }), door('goods', 'cl-sw', { kind: 'sliding', w: 1.2, at: [28.8, 14.4] }), door('goods', 'g-sw', { kind: 'sliding', w: 1.4, at: [31.2, 8.85] }),
    door('wood', 'cl-sw', { kind: 'double', w: 1.8, at: [45.6, 14.4], into: 'wood' }), door('wood', 'out', { kind: 'double', w: 1.8, at: [45.6, 0], into: 'wood' }),
    door('pottery', 'cl-sw', { kind: 'double', w: 1.6, at: [54.0, 14.4], into: 'pottery' }), door('pottery', 'out', { w: 1.0, at: [52.2, 0], into: 'pottery' }),
    door('reading', 'out', { kind: 'double', w: 1.6, at: [61.2, 0], into: 'reading' }), door('reading', 'cl-sw', { kind: 'double', w: 1.6, at: [63.0, 14.4], into: 'reading' }),
    door('seeds', 'reading', { w: 0.95, at: [68.4, 9.6], into: 'seeds' }), door('seeds', 'out', { w: 1.0, at: [70.2, 0], into: 'seeds' }),
  ],
  windows: [
    win('test', 'N', { w: 2.4, at: [1.8, 0] }), win('test', 'N', { w: 1.8, at: [7.6, 0] }), win('test', 'W', { count: 2, w: 3.6 }),
    win('bakery', 'N', { w: 2.4, at: [12.2, 0] }),
    win('food', 'N', { w: 2.4, at: [18.4, 0] }), win('food', 'N', { w: 2.0, at: [24.4, 0] }), win('goods', 'N', { w: 1.2, kind: 'high', at: [27.2, 0] }),
    win('wood', 'N', { w: 2.4, at: [42.4, 0] }), win('wood', 'N', { w: 1.8, at: [48.4, 0] }), win('pottery', 'N', { w: 2.4, at: [54.6, 0] }),
    win('reading', 'N', { w: 3.6, at: [62.6, 0] }), win('reading', 'N', { w: 1.8, at: [58.6, 0] }), win('seeds', 'N', { w: 1.2, at: [68.8, 0] }),
  ],
  furniture: [
    // test kitchen: four islands (two at seated height), the cooking wall, a long table to eat what was made
    array(f('island', 0.8, 2.6, { w: 2.2, d: 1.0 }), { nx: 2, ny: 2, dx: 4.4, dy: 3.0 }), against(R1.test, 'S', 'counter', 0.4, { w: 4.8 }), against(R1.test, 'S', 'sink', 1.2), against(R1.test, 'S', 'hob', 3.6),
    against(R1.test, 'S', 'oven', 5.4), against(R1.test, 'S', 'fridge', 6.2), against(R1.test, 'S', 'fridge', 7.0), f('table.long', 2.6, 9.0, { w: 4.8 }), f('blackboard', 9.45, 2.4, { rot: 90, w: 2.4 }),
    // bakery school: two deck ovens, the benches, proving shelves, a sink
    f('oven.deck', 10.0, 0.4), f('oven.deck', 12.2, 0.4), f('island', 10.6, 3.4, { w: 2.2, d: 1.0 }), f('island', 13.4, 3.4, { w: 2.2, d: 1.0 }), f('island', 10.6, 6.2, { w: 2.2, d: 1.0 }), f('island', 13.4, 6.2, { w: 2.2, d: 1.0 }),
    against(R1.bakery, 'E', 'shelves', 0.4, { w: 2.0 }), against(R1.bakery, 'E', 'sink.utility', 9.0), against(R1.bakery, 'E', 'fridge', 9.8), f('table.cafe', 12.4, 10.2), f('robot.dock', 10.0, 13.6, { rot: 180 }),
    // preserving kitchen: the range and the stock pots, the filling and labelling line, stores; the robot dock by the goods door
    against(R1.food, 'N', 'range', 0.6), against(R1.food, 'N', 'counter', 1.6, { w: 2.0 }), against(R1.food, 'N', 'counter', 6.2, { w: 2.4 }), against(R1.food, 'W', 'counter', 3.0, { w: 2.4 }), against(R1.food, 'W', 'sink', 3.6),
    f('island', 18.6, 4.4, { w: 2.2, d: 1.0 }), f('island', 21.6, 4.4, { w: 2.2, d: 1.0 }), f('kitchen.pass', 18.6, 7.6, { w: 4.8 }), f('island', 18.6, 9.8, { w: 2.2, d: 1.0 }),
    against(R1.food, 'E', 'shelves', 9.8, { w: 3.6 }), against(R1.food, 'W', 'fridge', 9.6), against(R1.food, 'W', 'fridge', 10.4), f('robot.dock', 25.4, 13.6, { rot: 180 }),
    // woodshop: six benches, the saw, the lathe, the tool wall, extraction over the machines
    array(f('workbench', 41.4, 6.4), { nx: 2, ny: 3, dx: 3.6, dy: 2.4 }), f('tablesaw', 46.4, 1.0), f('lathe', 41.4, 1.0), f('hood', 46.6, 0.05), f('hood', 41.8, 0.05),
    against(R1.wood, 'E', 'toolwall', 4.0, { w: 3.0 }), against(R1.wood, 'E', 'shelves', 10.2, { w: 2.4 }), f('wc.accessible', 41.0, 12.1), f('robot.dock', 48.4, 2.6),
    // pottery: wheels in two rows (seated, of course), the wedging table, glaze shelves, the kiln bay with its vent
    array(f('wheel', 51.0, 4.6), { nx: 3, ny: 2, dx: 1.8, dy: 1.8 }), f('table.long', 51.6, 8.6, { w: 3.6 }), against(R1.pottery, 'W', 'shelves', 10.2, { w: 2.4 }), against(R1.pottery, 'W', 'sink.utility', 13.0),
    f('kiln', 51.0, 0.6, { label: 'Kiln' }), f('kiln', 53.4, 0.6, { label: 'Kiln' }), f('hood', 51.0, 0.05, { w: 3.2 }),
    // reading room: shelves round the walls, two long tables, a fire with armchairs, a sofa
    against(R1.reading, 'W', 'bookshelf', 0.6, { w: 9.0 }), f('bookshelf', 61.2, 4.2, { w: 3.6, d: 0.6 }), f('bookshelf', 61.2, 6.6, { w: 3.6, d: 0.6 }), against(R1.reading, 'S', 'fireplace', 7.4),
    f('armchair', 65.6, 8.6, { rot: 60 }), f('armchair', 65.6, 11.6, { rot: 120 }), f('sofa.2', 63.6, 9.8, { rot: 270 }), f('table.long', 58.6, 10.0, { w: 3.6 }), f('table.long', 64.0, 1.0, { w: 3.6 }), f('plant', 67.8, 13.6),
    // seed library: cabinets of drawers down both walls, a sorting table
    against(R1.seeds, 'W', 'cupboard', 1.6, { w: 3.6 }), against(R1.seeds, 'E', 'cupboard', 1.6, { w: 3.6 }), against(R1.seeds, 'E', 'cupboard', 5.6, { w: 3.6 }), against(R1.seeds, 'W', 'cupboard', 11.0, { w: 2.4 }), f('table.side', 69.9, 12.0),
    f('bench', 17.4, 14.5), f('bench', 24.0, 14.5), f('bench', 42.0, 14.5), f('bench', 50.8, 14.5), f('bench', 66.6, 14.5),
  ],
  notes: [note('Goods from the lane', [28.8, 1.6]), note('School door', [45.6, 1.2]), note('Compartment: no bedroom above', [45.6, 12.4]), note('Kiln bay', [53.0, 2.6]),
    note('Seated-height stations', [4.8, 7.2]), note('Deck ovens', [11.6, 2.0])],
});
// ---- north-west wing, on the evening garden: the darkroom, the tea house, the microscope room and the radio room; behind fob doors
// the care suite, the residents' rooms and the bookbinding room's own garden door. Above: home D (bedrooms over x 0-6 and the suite
// bedroom over x 25.2-31.2) and home B (bedrooms over x 57.6-63.6 and 67.2-72). Nothing here is above low hazard or louder than 55 dB(A):
// the care suite has quiet rooms either side.
const R2 = { plant: rect(0, 0, 7.2, 14.4), refuse: rect(7.2, 0, 4.8, 7.2), linen: rect(7.2, 7.2, 4.8, 7.2), dark: rect(12, 0, 4.8, 9.6), svc: rect(12, 9.6, 4.8, 4.8),
  tea: rect(16.8, 0, 6, 14.4), micro: rect(22.8, 0, 4.8, 14.4), radio: rect(27.6, 0, 3.6, 14.4),
  quiet: rect(56.4, 8.4, 3, 6), sitting: rect(59.4, 8.4, 3, 6), dining: rect(62.4, 8.4, 5, 6), kitchen: rect(67.4, 8.4, 4.6, 6),
  carek: rect(40.8, 8.4, 15.6, 6), family: rect(58.8, 0, 6, 8.4), bind: rect(64.8, 0, 7.2, 8.4) };
const careRoom = (i) => { const x = 40.8 + 6 * i; return [[x, 0], [x + 6, 0], [x + 6, 4.8], [x + 3.6, 4.8], [x + 3.6, 8.4], [x, 8.4]]; };
const wingNW = turn(2, {
  spaces: [
    space('plant', 'plant', R2.plant, { name: 'Plant', note: 'Pool and heat pumps, rainwater, batteries for the solar roofs' }),
    space('refuse', 'refuse', R2.refuse, { name: 'Recycling', note: 'Robots bring it; its own door to the lane', label: 'Recycling' }),
    space('linen', 'service', R2.linen, { name: 'Linen robots', note: 'Sheets and towels, washed at night, robot-scale', label: 'Linen' }),
    space('svc', 'corridor', R2.svc, { name: 'Service lobby', label: false }),
    space('dark', 'studio', R2.dark, { name: 'Darkroom', occupancy: 8, ...tail('darkroom', 8), note: '8 enlargers, the sink and the drying line; a light lock to the tea house', host: 'The camera club' }),
    space('tea', 'cafe', R2.tea, { name: 'Tea house', occupancy: 30, ...tail('tea-house', 30), note: '30 guests at low tables and in armchairs; the families of the care suite come through its fob door from the care cloister', host: 'Residents, turn about; a pot is always on' }),
    space('micro', 'classroom', R2.micro, { name: 'Microscope room', occupancy: 12, ...tail('microscopy', 12), note: '12 microscopes on benches at sitting height: pond water, moss, the orchard’s pests. The naturalists’ room', host: 'The naturalists and the school’s Friday club' }),
    space('radio', 'cowork', R2.radio, { name: 'Radio room', occupancy: 8, ...tail('radio-room', 8), note: '8 operating positions; the aerial is on the roof', host: 'The radio amateurs' }),
    ...[0, 1, 2].flatMap((i) => [
      space(`care-${i + 1}`, 'care', careRoom(i), { name: `Care room ${i + 1}`, label: `Care ${i + 1}`, ...resid(), note: 'For a fortnight after hospital, or the last weeks: profiling bed, 0.9 m each side, a sofa bed for family, a window on the evening garden' }),
      space(`carewet-${i + 1}`, 'bath', rect(44.4 + 6 * i, 4.8, 2.4, 3.6), { name: 'Wet room', label: false, accessible: true, ...resid({ use: 'care' }), note: '2.4 × 3.6 m, level shower, 1.5 m turning' }),
    ]),
    space('carek', 'lounge', R2.carek, { name: 'Care suite kitchen', occupancy: 12, ...resid({ use: 'care' }), note: 'A kitchen table, not a nurse station. Night robots dock here; a nurse visits; neighbours sit in', host: 'The house nurse by day; the landing hosts' }),
    space('family', 'guestsuite', R2.family, { name: 'Family room', ...resid({ use: 'care' }), note: 'Relatives of someone in the care suite stay the night; breakfast next door with the residents' }),
    space('quiet', 'lounge', R2.quiet, { name: 'Quiet room', occupancy: 6, ...resid(), note: 'For prayer, for grief, for nothing at all' }),
    space('sitting', 'lounge', R2.sitting, { name: 'Residents’ sitting room', occupancy: 6, ...resid(), note: 'The house meeting’s papers; the ballot box for the re-fits', host: 'Whoever chairs the house this year' }),
    space('resdining', 'dining', R2.dining, { name: 'The Small Table', occupancy: 16, ...resid({ use: 'dining' }), note: 'Residents’ supper room: Sunday nights, birthdays, a wake; the families of the care suite eat here' }),
    space('reskitchen', 'kitchen', R2.kitchen, { name: 'Residents’ kitchen', ...resid({ use: 'sharedkitchen' }), note: 'For the Small Table and for anyone who wants to bake at midnight' }),
    space('bind', 'studio', R2.bind, { name: 'Bookbinding room', occupancy: 12, ...tail('bookbinding', 12), note: '12 benches, presses and a guillotine the robot works; its own door on the evening garden, none to the care suite', host: 'The binders: old books mended, new ones sewn' }),
  ],
  doors: [
    door('plant', 'out', { kind: 'double', w: 1.6, at: [3.6, 0], into: 'plant' }), door('plant', 'linen', { w: 0.9, at: [7.2, 10.8], into: 'plant' }),
    door('refuse', 'out', { kind: 'double', w: 1.4, at: [9.6, 0], into: 'refuse' }), door('linen', 'refuse', { kind: 'sliding', w: 1.0, at: [9.6, 7.2] }),
    door('svc', 'linen', { kind: 'sliding', w: 1.0, at: [12, 12.0] }), door('svc', 'dark', { w: 0.95, at: [14.4, 9.6], into: 'svc' }),
    door('dark', 'out', { w: 1.0, at: [14.4, 0], into: 'dark' }), door('dark', 'tea', { w: 0.95, at: [16.8, 8.2], into: 'dark' }),
    door('tea', 'out', { kind: 'double', w: 1.6, at: [19.8, 0], into: 'tea' }), door('tea', 'cl-nw', { kind: 'double', w: 1.6, at: [19.8, 14.4], into: 'tea' }), door('tea', 'micro', { w: 0.95, at: [22.8, 11.4], into: 'micro' }),
    door('micro', 'out', { w: 1.0, at: [25.2, 0], into: 'micro' }), door('micro', 'radio', { w: 0.95, at: [27.6, 11.4], into: 'radio' }), door('radio', 'out', { w: 1.0, at: [29.4, 0], into: 'radio' }),
    ...[0, 1, 2].flatMap((i) => [
      door('carek', `care-${i + 1}`, { kind: 'sliding', w: 1.2, at: [42.6 + 6 * i, 8.4] }),
      door(`care-${i + 1}`, `carewet-${i + 1}`, { kind: 'sliding', w: 0.95, at: [44.4 + 6 * i, 6.6] }),
    ]),
    door('carek', 'cl-nw', { kind: 'double', w: 1.6, at: [49.8, 14.4], into: 'cl-nw' }),
    door('quiet', 'cl-nw', { w: 0.95, at: [57.9, 14.4], into: 'quiet' }), door('sitting', 'cl-nw', { w: 0.95, at: [60.9, 14.4], into: 'sitting' }),
    door('resdining', 'cl-nw', { kind: 'double', w: 1.6, at: [64.6, 14.4], into: 'resdining' }), door('resdining', 'reskitchen', { kind: 'opening', w: 2.4, at: [67.4, 11.4] }),
    door('family', 'resdining', { w: 0.95, at: [63.6, 8.4], into: 'family' }),
    door('bind', 'out', { w: 1.0, at: [68.4, 0], into: 'bind' }),
  ],
  windows: [
    win('plant', 'N', { w: 1.8, kind: 'high', at: [1.6, 0] }), win('dark', 'N', { w: 1.2, kind: 'high', at: [12.6, 0] }), win('tea', 'N', { w: 2.4, at: [17.4, 0] }), win('tea', 'N', { w: 1.2, at: [21.4, 0] }),
    win('micro', 'N', { w: 2.4, at: [23.6, 0] }), win('radio', 'N', { w: 1.2, at: [27.8, 0] }), ...[0, 1, 2].map((i) => win(`care-${i + 1}`, 'N', { w: 3.0 })),
    win('family', 'N', { w: 3.0 }), win('bind', 'N', { w: 3.6, at: [64.8 + 0.6, 0] }),
  ],
  furniture: [
    f('raintank', 0.8, 1.2), f('raintank', 3.4, 1.2), f('raintank', 0.8, 4.0), f('shelves', 0.1, 8.0, { rot: 270, w: 4.0 }),
    f('cupboard', 7.4, 3.0, { rot: 270, w: 3.0 }), f('cupboard', 11.3, 3.0, { rot: 90, w: 3.0 }), array(f('washer', 7.4, 13.7, { rot: 180, w: 0.9, d: 0.7 }), { nx: 3, dx: 1.0 }), f('robot.dock', 7.4, 7.5), f('robot.dock', 8.4, 7.5),
    // darkroom: the wet bench with its sinks down one wall, enlargers on the dry bench opposite, the drying line
    against(R2.dark, 'W', 'counter', 1.4, { w: 2.4 }), against(R2.dark, 'W', 'sink', 1.8), against(R2.dark, 'W', 'counter', 4.8, { w: 2.4 }), against(R2.dark, 'W', 'sink', 5.4),
    ...[1.0, 2.4, 3.8, 5.2].map((y) => against(R2.dark, 'E', 'printer', y, { label: 'Enlarger' })), f('stool', 14.6, 4.0), f('airer', 12.2, 8.8, { w: 1.6 }),
    // tea house: the counter and the kettles, low tables, armchairs by the garden window, a hearth
    against(R2.tea, 'E', 'counter', 1.0, { w: 2.4 }), against(R2.tea, 'E', 'sink', 1.6), array(f('table.cafe', 17.4, 4.2), { nx: 3, dx: 1.8 }), array(f('table.rest4', 17.2, 7.0), { nx: 2, dx: 2.6 }),
    f('armchair', 17.2, 1.0, { rot: 20 }), f('armchair', 19.0, 1.0, { rot: 340 }), f('table.side', 18.2, 1.2), against(R2.tea, 'W', 'hearth', 10.4, { w: 1.6 }), f('armchair', 18.2, 11.0, { rot: 270 }), f('sofa.2', 20.6, 12.6, { rot: 180 }),
    // microscope room: benches with microscopes under the window, the specimen cupboard, the sink
    array(f('schooldesk', 23.2, 1.0, { label: 'Microscope' }), { nx: 2, ny: 3, dx: 2.2, dy: 2.4 }), against(R2.micro, 'E', 'cupboard', 8.0, { w: 2.4 }), against(R2.micro, 'W', 'shelves', 8.2, { w: 1.8 }), f('sink.utility', 25.2, 13.6, { rot: 180 }), f('plant', 23.0, 13.6),
    // radio room: operating desks along one wall, a rack of sets, a chair for the visitor
    ...[1.0, 3.0, 5.0].map((y) => against(R2.radio, 'E', 'desk', y, { w: 1.5, label: 'Radio' })), against(R2.radio, 'W', 'shelves', 1.0, { w: 2.4 }), f('chair', 28.4, 9.0), f('chair', 28.4, 10.2),
    // care rooms: a profiling bed with 0.9 m each side, a sofa bed for family, a ceiling hoist to the wet room
    ...[0, 1, 2].flatMap((i) => { const x = 40.8 + 6 * i; return [
      f('bed.hospital', x + 0.1, 1.3, { rot: 270 }), f('bedside', x + 0.1, 0.5, { rot: 270 }), f('sofa.2', x + 5.0, 0.6, { rot: 90 }), f('armchair', x + 2.8, 3.4, { rot: 200 }),
      f('hoist.track', x + 1.2, 3.0, { w: 2.6, rot: 0 }), f('call.point', x + 0.06, 3.0, { rot: 270 }), f('robot.dock', x + 0.2, 7.5),
      f('wc', x + 5.3, 5.2, { rot: 90 }), f('basin', x + 3.7, 4.86), f('shower.level', x + 3.7, 7.1), f('turn', x + 3.75, 5.7), f('grab.rail', x + 5.2, 5.75),
    ]; }),
    f('table.dining8', 43.0, 10.8), f('counter', 51.8, 13.8, { rot: 180, w: 3.0 }), f('sink', 52.6, 13.8, { rot: 180 }), f('sofa.2', 47.6, 13.4, { rot: 180 }), f('robot.dock', 41.0, 13.5, { rot: 270 }), f('armchair', 54.6, 9.6, { rot: 200 }),
    // quiet room, sitting room, the Small Table and its kitchen, the family room
    f('armchair', 56.8, 9.0, { rot: 160 }), f('armchair', 57.8, 11.2, { rot: 200 }), f('table.side', 56.6, 12.8), f('plant', 58.9, 8.6),
    f('sofa.2', 59.6, 8.6, { rot: 0 }), f('armchair', 61.2, 11.4, { rot: 270 }), f('table.side', 59.6, 12.9),
    f('table.long', 63.6, 10.6, { w: 3.0 }), f('bookshelf', 62.5, 8.5, { rot: 270, w: 1.4 }),
    against(R2.kitchen, 'E', 'counter', 0.3, { w: 2.4 }), against(R2.kitchen, 'E', 'sink', 1.0), against(R2.kitchen, 'E', 'hob', 2.0), against(R2.kitchen, 'E', 'fridge', 3.6), against(R2.kitchen, 'E', 'oven', 4.4), f('island', 68.6, 10.4, { w: 1.4, d: 0.9 }),
    f('bed.double', 59.2, 0.4, { rot: 270 }), f('bedside', 59.0, 2.4, { rot: 270 }), f('sofa.2', 63.8, 1.0, { rot: 90 }), f('wardrobe', 63.1, 6.2, { rot: 180, w: 1.6 }), f('armchair', 61.4, 4.6, { rot: 200 }),
    // bookbinding: two benches, the sewing frames, the presses, the paper shelves
    against(R2.bind, 'S', 'workbench', 0.4, { w: 2.4 }), against(R2.bind, 'S', 'workbench', 3.4, { w: 2.4 }), f('drawingtable', 65.2, 1.0), f('printer', 67.4, 1.0, { label: 'Press' }), against(R2.bind, 'E', 'shelves', 0.6, { w: 3.0 }),
    f('table.long', 65.4, 3.8, { w: 3.6 }), f('chair', 66.0, 6.0), f('chair', 67.4, 6.0),
    // cloister seats against this wing
    f('bench', 22.4, 14.5), f('bench', 27.6, 14.5), f('bench', 43.6, 14.5), f('bench', 52.0, 14.5), f('bench', 66.2, 14.5),
  ],
  notes: [note('Enlargers', [14.4, 7.6]), note('12 microscopes', [25.2, 8.2]), note('Care suite', [49.8, 9.2]), note('Fob doors', [33.0, 16.2]), note('Fob door', [19.8, 16.2]), note('Presses and frames', [68.4, 7.6])],
});
// ---- north-east wing, on the nursery garden: the indoor putting course, billiards, the dance studio, the listening room, the card
// and chess room and the model railway. Above: home D (bedrooms over x 0-6 and 25.2-31.2) and home B (bedrooms over x 57.6-63.6 and
// 67.2-72). The dance studio (85 dB(A)) and the listening room (85) are under B's living rooms, porch and studio, not a bedroom.
const R3 = { golf: rect(0, 0, 16.8, 14.4), billiards: rect(16.8, 0, 14.4, 14.4), dance: rect(40.8, 0, 10.8, 14.4), listen: rect(51.6, 0, 6, 14.4), cards: rect(57.6, 0, 14.4, 7.2), rail: rect(57.6, 7.2, 14.4, 7.2) };
const wingNE = turn(3, {
  spaces: [
    space('golf', 'playroom', R3.golf, { name: 'Indoor putting course', occupancy: 30, ...tail('mini-golf', 16), note: '16 holes on a level course, every one playable from a chair: the nursery next door in the mornings, grandchildren after school', host: 'Whichever grandparents are in' }),
    space('billiards', 'lounge', R3.billiards, { name: 'Billiards room', occupancy: 24, ...tail('billiards', 8), note: '8 tables, cues racked on the wall, seats round the edge; the bridges and rests for a chair player', host: 'The Tuesday league' }),
    space('dance', 'gym', R3.dance, { name: 'Dance studio', occupancy: 40, ...tail('dance-studio', 40), note: '40 dancers on a sprung floor, barre, mirror: tea dance on Fridays, tai chi at eight, seated exercise at ten. No bedroom is above it', host: 'Tea dance on Fridays' }),
    space('listen', 'music', R3.listen, { name: 'Listening room', occupancy: 24, ...tail('listening-room', 24), note: '24 armchairs facing a pair of big speakers; the record library on the walls; it closes at ten', host: 'The record club, Sunday evenings' }),
    space('cards', 'lounge', R3.cards, { name: 'Card and chess room', occupancy: 40, ...tail('board-games', 24), note: '24 tables for cards, chess and go; the clocks, the boards, a fire', host: 'Residents and neighbours, turn about' }),
    space('rail', 'playroom', R3.rail, { name: 'Model railway room', occupancy: 12, ...tail('model-railway', 3), note: '3 layouts on tables at wheelchair height: one at sitting height for the grandchildren', host: 'The railway club' }),
  ],
  doors: [
    door('golf', 'out', { kind: 'double', w: 1.6, at: [8.4, 0], into: 'golf' }), door('golf', 'cl-ne', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-ne' }),
    door('billiards', 'cl-ne', { kind: 'double', w: 1.6, at: [24.0, 14.4], into: 'billiards' }), door('billiards', 'out', { kind: 'double', w: 1.6, at: [24.0, 0], into: 'billiards' }),
    door('dance', 'out', { kind: 'double', w: 1.6, at: [46.2, 0], into: 'dance' }), door('dance', 'cl-ne', { kind: 'double', w: 1.8, at: [44.4, 14.4], into: 'cl-ne' }),
    door('listen', 'dance', { w: 0.95, at: [51.6, 10.8], into: 'listen' }), door('listen', 'cl-ne', { w: 1.0, at: [54.6, 14.4], into: 'listen' }), door('listen', 'cards', { w: 0.95, at: [57.6, 3.6], into: 'cards' }),
    door('cards', 'out', { kind: 'double', w: 1.6, at: [64.8, 0], into: 'cards' }), door('cards', 'rail', { w: 1.2, at: [61.2, 7.2], into: 'rail' }),
    door('rail', 'cl-ne', { kind: 'double', w: 1.6, at: [64.8, 14.4], into: 'rail' }),
  ],
  windows: [
    win('golf', 'N', { w: 3.0, at: [3.0, 0] }), win('golf', 'N', { w: 3.0, at: [13.6, 0] }), win('golf', 'W', { count: 2, w: 3.0 }),
    win('billiards', 'N', { w: 2.4, at: [19.6, 0] }), win('billiards', 'N', { w: 2.4, at: [28.4, 0] }), win('dance', 'N', { w: 3.0, at: [42.8, 0] }), win('listen', 'N', { w: 2.4 }),
    win('cards', 'N', { w: 3.0, at: [60.2, 0] }), win('cards', 'N', { w: 3.0, at: [69.0, 0] }),
  ],
  furniture: [
    // indoor putting course: sixteen greens on a level floor, a bench at every fourth hole
    ...Array.from({ length: 16 }, (_, i) => f('lawn', 0.8 + 4.0 * (i % 4), 0.9 + 3.0 * Math.floor(i / 4), { w: 3.2, d: 2.0, label: `${i + 1}` })),
    f('bench', 0.2, 13.8, { rot: 180 }), f('bench', 5.0, 13.8, { rot: 180 }), f('shelves', 9.0, 13.9, { rot: 180, w: 1.8 }), f('pram.park', 11.6, 13.0), f('wc.accessible', 14.4, 0.3, { rot: 90 }),
    // billiards: eight tables in two rows, cue racks, seats round the walls
    array(f('pooltable', 18.0, 1.2), { nx: 4, dx: 3.3 }), array(f('pooltable', 18.0, 7.0), { nx: 4, dx: 3.3 }),
    against(R3.billiards, 'E', 'shelves', 5.0, { w: 1.8 }), f('bench', 17.0, 11.6, { rot: 270 }), f('bench', 19.6, 13.8, { rot: 180 }), f('bench', 26.6, 13.8, { rot: 180 }), f('table.cafe', 29.6, 11.8),
    // dance studio and listening room
    against(R3.dance, 'W', 'mirrorwall', 2.0, { w: 8.0 }), f('barre', 41.1, 2.4, { rot: 270, w: 7.0 }), array(f('chair', 46.0, 12.8), { nx: 4, dx: 0.9 }), f('bench', 50.0, 0.4, { rot: 90, w: 1.6 }), f('piano.upright', 49.8, 7.0, { rot: 90 }),
    array(f('armchair', 52.2, 4.6), { nx: 3, ny: 4, dx: 1.7, dy: 2.0 }), against(R3.listen, 'N', 'shelves', 0.3, { w: 2.4 }), f('tv', 52.4, 1.4, { w: 4.0, label: 'Speakers' }), against(R3.listen, 'W', 'bookshelf', 12.0, { w: 1.6 }),
    // card and chess room
    array(f('table.dining4', 58.4, 2.6, { rot: 90 }), { nx: 4, dx: 3.0 }), against(R3.cards, 'E', 'fireplace', 2.2), f('armchair', 69.6, 4.8, { rot: 250 }), f('table.side', 58.0, 0.4), f('bookshelf', 58.0, 0.05, { w: 1.6 }),
    // model railway: three layouts on long tables, the controllers' chairs, the stock shelves
    f('workbench', 58.4, 9.0, { w: 4.2, d: 1.6, label: 'Layout 1' }), f('workbench', 63.2, 9.0, { w: 4.2, d: 1.6, label: 'Layout 2' }), f('workbench', 68.0, 9.0, { w: 3.6, d: 1.6, label: 'Layout 3' }), against(R3.rail, 'S', 'shelves', 0.4, { w: 1.8 }), f('chair', 66.0, 13.4), f('chair', 70.2, 13.4),
    f('bench', 18.6, 14.5), f('bench', 27.6, 14.5), f('bench', 48.6, 14.5), f('bench', 58.4, 14.5), f('bench', 67.4, 14.5),
  ],
  notes: [note('Nursery door', [8.4, 1.2]), note('16 holes, level, from a chair', [8.4, 13.2]), note('8 tables', [24.0, 6.2]), note('Garden doors', [46.2, 1.2]), note('Seated exercise at ten', [46.2, 8.0])],
});
const GC = [0, 1, 2, 3].map(groundCore);
// the pavilion: the foyer and the bath house stair, the Long Table, its kitchen and toilets
const LONGPOLY = [[50.4, P0], [P1, P0], [P1, P1], [P0, P1], [P0, 43.2], [36, 43.2], [36, 37.8], [50.4, 37.8]];
const GARDEN = rect(36, 18, 32.4, 14.4);
const fernPoly = [[36, 18], [68.4, 18], [68.4, 30.9], [48.9, 30.9], [48.9, 32.4], [36, 32.4]];
const ground = floor({
  id: 'ground', name: 'Ground floor: the shared house', levels: 0, height: 4.8,
  acoustic: 'The ground storey is 4.8 m high and carries the homes on a 0.6 m transfer floor with a floating screed and a suspended ceiling (the acoustic floor drawn in the section); the bowling alley, woodshop, pottery, dance studio, listening room and print shop, the loudest and the hazardous rooms, have no bedroom over them at all',
  description: 'The neighbourhood’s floor. Two restaurants and a grocer from the city model: the café and the corner grocer on the square, the Long Table in the court. Around them the long tail, built because the city can: on the square a loom room, a clock and instrument repair shop and a print shop; on the lane a test kitchen, a bakery school, a preserving kitchen, the woodshop and the pottery (each its own fire compartment, no bedroom above), a reading room and a seed library; on the evening garden a darkroom, the tea house, a microscope room and a radio room; on the nursery garden an indoor putting course, billiards, the dance studio, a listening room, a card and chess room and a model railway; in the court a six-lane bowling alley and the Orangery gallery, with the stair up to the bath house. The residents’ own: three sides of the cloister, the orchard and the secure memory garden, the care suite and the residents’ rooms behind fob doors. Home: four landings, each with a bed lift, a stair and its own 1.5 m door to the outside.',
  spaces: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'spaces'),
    space('foyer', 'lobby', HALLP, { name: 'Foyer', zone: 'public', note: 'Coats, the menu, the lift and stair up to the bath house' }),
    space('longtable', 'restaurant', LONGPOLY, { name: 'The Long Table', occupancy: 120, ...REST, note: 'A restaurant of the city model in the middle of the court: a laid place for every resident who wants one, lunch for the street', host: 'The cooks’ rota: residents and neighbours who like to cook, with robots at the sinks' }),
    space('pavk', 'sharedkitchen', rect(45, P0, 5.4, 5.4), { name: 'Kitchen', ...REST, note: 'Finishing kitchen: the bread comes from the bakery school by the robot way, never through the dining room' }),
    space('pavwc', 'toilets', rect(P0, 37.8, 3.6, 5.4), { name: 'Toilets', zone: 'public', label: 'WCs' }),
    space('way', 'corridor', rect(48.9, 30.9, 19.5, 1.5), { name: 'Robot way', enclosed: true, note: 'Goods from the lane to the kitchen, behind the bowling alley', label: 'Robot way' }),
    // the two court glasshouses of H5 were drawn to fill the budget (a district conservatory, civic in the city model). Under H6 each
    // quarter is a whole catalogue venue instead: the south-east quarter a bowling alley, the south-west a top-lit gallery
    space('bowling', 'hallroom', fernPoly, { name: 'Bowling alley', occupancy: 48, ...tail('bowling', 6), note: '6 lanes, ten-pin, each with a ball ramp for bowling from a chair and a rail at the foul line; the pinsetter robots behind. A planted roof over it and the sky over that: no home above', host: 'The Thursday league; the school on Fridays' }),
    W(1, space('orangery', 'lounge', GARDEN, { name: 'Orangery gallery', occupancy: 60, ...tail('gallery', 160), glazed: true, note: '160 m of hanging wall on screens under a north-light glass roof: quilts, paintings, the clocks the menders saved. The lemon trees stay in their tubs', host: 'The hanging committee, a new show every month' })),
    W(2, space('memory', 'garden', GARDEN, { name: 'Memory garden', planting: 0.3, sunny: true, host: 'The care suite', note: 'The sunniest quarter, and secure: one door, from the care cloister opposite the care suite, and one looped path with a landmark at each turn' })),
    W(3, space('orchard', 'garden', GARDEN, { name: 'Orchard and kitchen garden', planting: 0.3, host: 'The growers', note: 'Residents’ garden: beds at standing and seated height by the link; plums, cobnuts and morello cherries where the wing shades them; a swing for grandchildren' })),
  ],
  doors: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'doors'),
    door('foyer', 'l-pav', { kind: 'sliding', w: 1.2, at: [39.0, 35.4] }), door('foyer', 's-pav', { w: 1.0, at: [42.6, 35.4], into: 's-pav' }),
    door('foyer', 'longtable', { kind: 'double', w: 1.8, at: [40.5, 37.8], into: 'longtable' }), door('foyer', 'pavwc', { kind: 'sliding', w: 1.0, at: [35.4, 37.8] }),
    door('pavk', 'longtable', { kind: 'opening', w: 2.0, at: [47.7, 37.8] }), door('pavk', 'way', { kind: 'sliding', w: 1.2, at: [49.65, P0] }),
    door('cl-sw', 'way', { kind: 'sliding', w: 1.2, at: [68.4, 31.65] }),
    // the cloister's four corners: the arcade and the care cloister are closed off by fob doors
    door('cl-se', 'cl-sw', { kind: 'double', w: 1.8, at: [68.4, 16.2] }), door('cl-se', 'cl-ne', { kind: 'double', w: 1.8, at: [16.2, 18] }),
    door('cl-nw', 'cl-sw', { kind: 'double', w: 1.8, at: [70.2, 68.4] }), door('cl-nw', 'cl-ne', { kind: 'double', w: 1.8, at: [18, 70.2] }),
    // the court venues and the garden doors (the bowling alley has no door from the residents' cloister: its pin end is there)
    door('cl-se', 'bowling', { kind: 'double', w: 2.4, at: [38.6, 18], into: 'bowling' }), door('link-se', 'bowling', { kind: 'glazed', w: 1.8, at: [36, 25.2] }),
    door('cl-sw', 'orangery', { kind: 'glazed', w: 2.4, at: rp([38.6, 18], 1) }), door('cl-nw', 'orangery', { kind: 'glazed', w: 1.8, at: rp([68.4, 24.0], 1) }),
    door('cl-nw', 'memory', { kind: 'glazed', w: 1.8, at: rp([49.8, 18], 2) }),
    door('cl-ne', 'orchard', { kind: 'glazed', w: 2.4, at: rp([38.6, 18], 3) }),
    door('longtable', 'orchard', { kind: 'glazed', w: 2.4, at: [P0, 46.0] }), door('longtable', 'orangery', { kind: 'glazed', w: 2.4, at: [P1, 45.0] }),
  ],
  windows: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'windows'),
    win('longtable', 'W', { w: 3.0, at: [P0, 50.6] }), win('longtable', 'S', { w: 4.8, at: [36.6, P1] }), win('longtable', 'S', { w: 4.8, at: [42.6, P1] }), win('longtable', 'S', { w: 3.0, at: [48.2, P1] }),
  ],
  furniture: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'furniture'),
    // foyer
    f('coats', 32.5, 33.0, { rot: 270, w: 1.6 }), f('bench', 36.8, 32.5, { rot: 90, w: 1.4 }), f('plant', 44.4, 36.0),
    // the Long Table: two long tables, round tables, tables for four, a fire, a piano
    f('table.refectory', 37.4, 40.0), f('table.refectory', 37.4, 44.4), f('table.round', 47.2, 40.0), f('table.round', 50.8, 40.0), f('table.round', 47.2, 44.2), f('table.round', 50.8, 44.2),
    f('table.rest4', 33.0, 47.4), f('table.rest4', 36.6, 50.8), f('table.rest4', 40.2, 50.8), f('table.rest4', 43.8, 50.8), f('table.rest4', 47.4, 50.8), f('table.rest4', 51.0, 48.2),
    f('hearth', 45.05, 53.2, { rot: 180, w: 1.6 }), f('piano.digital', 36.4, 38.0), f('plant', 53.2, 38.0), f('kitchen.pass', 50.0, 37.95), f('robot.dock', 53.1, 46.6, { rot: 90 }),
    // kitchen
    against(rect(45, P0, 5.4, 5.4), 'N', 'range', 0.2), against(rect(45, P0, 5.4, 5.4), 'N', 'counter', 1.2, { w: 2.0 }), against(rect(45, P0, 5.4, 5.4), 'N', 'sink', 1.6),
    against(rect(45, P0, 5.4, 5.4), 'W', 'fridge', 1.6), against(rect(45, P0, 5.4, 5.4), 'W', 'fridge', 2.3), against(rect(45, P0, 5.4, 5.4), 'E', 'counter', 1.4, { w: 2.4 }), f('island', 46.6, 34.6, { w: 2.0, d: 0.9 }),
    // toilets
    f('wc.accessible', P0 + 0.1, 37.9), f('wc.row', P0 + 0.1, 41.5, { w: 1.8 }), f('basin.double', 35.45, 40.2, { rot: 90 }),
    f('robot', 60.0, 31.4),
    // the bowling alley: six lanes of 18.3 m with their approaches, a ball ramp on lanes 1, 3 and 5, the pinsetter robots at the far end,
    // the settees and score tables at the near end, a counter by the arcade door
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => [f('path', 43.2, 19.0 + 1.6 * i, { w: 18.3, d: 1.05, label: `Lane ${i + 1}` }), f('mat', 38.8, 19.0 + 1.6 * i, { w: 4.4, d: 1.05 }), f('robot.dock', 62.0, 19.0 + 1.6 * i, { w: 1.2, d: 1.05 })]),
    ...[0, 2, 4].map((i) => f('ramp', 39.6, 19.25 + 1.6 * i, { w: 1.4, d: 0.55 })), f('shelves', 64.6, 19.0, { rot: 90, w: 9.6, label: 'Ball return' }),
    f('bench', 36.6, 19.4, { rot: 90 }), f('bench', 36.6, 22.6, { rot: 90 }), f('bench', 36.6, 25.8, { rot: 90 }), f('table.side', 37.6, 21.4), f('table.side', 37.6, 24.6),
    f('bar.counter', 40.4, 29.2), f('table.cafe', 46.2, 28.8), f('wc.accessible', 47.2, 30.1), f('shelves', 50.0, 30.35, { rot: 180, w: 6.0 }),
    // the Orangery gallery: ten hanging screens in two rows, the citrus in tubs between them, benches to sit and look
    ...W(1, [...[41, 46, 51, 56, 61].flatMap((x) => [f('screen', x, 19.6, { rot: 90, d: 0.3 }), f('screen', x, 26.2, { rot: 90, d: 0.3 })]),
      f('tree.small', 43.0, 19.0), f('tree.small', 53.0, 19.0), f('tree.small', 63.0, 19.0), f('tree.small', 48.0, 29.6), f('tree.small', 58.0, 29.6),
      f('bench', 42.6, 24.6), f('bench', 47.6, 24.6), f('bench', 52.6, 24.6), f('bench', 57.6, 24.6), f('bench', 62.6, 24.6), f('table.cafe', 37.2, 29.8, { rot: 90 })]),
    // memory garden: one looped path, no dead ends, a landmark at every turn
    ...W(2, [f('lawn', 42.0, 22.0, { w: 20.0, d: 6.4 }), f('path', 39.0, 19.6, { w: 26.0, d: 1.5 }), f('path', 39.0, 29.6, { w: 26.0, d: 1.5 }), f('path', 39.0, 19.6, { w: 1.5, d: 11.5 }), f('path', 63.5, 19.6, { w: 1.5, d: 11.5 }),
      f('pergola', 37.0, 18.6, { w: 3.6, d: 3.0 }), f('bench.park', 37.8, 18.9), f('greenhouse', 65.2, 18.6, { w: 2.6, d: 3.2 }), f('airer', 65.4, 30.0), f('fountain', 51.2, 24.2, { w: 1.6, d: 1.6 }), f('tree', 44.6, 23.6),
      f('bench.park', 56.0, 31.4, { rot: 180 }), f('bench.park', 46.0, 31.4, { rot: 180 }), f('growbed.seated', 59.0, 22.6), f('growbed.seated', 61.0, 22.6), f('hedge', 36.2, 24.0, { rot: 90, w: 8.0 }), f('hedge', 67.7, 22.6, { rot: 90, w: 9.0 })]),
    // orchard and kitchen garden
    ...W(3, [array(f('growbed.standing', 41.6, 19.0), { nx: 5, dx: 2.4 }), array(f('growbed.seated', 41.6, 22.6), { nx: 4, dx: 3.0 }), f('greenhouse', 37.0, 19.4, { w: 3.0, d: 4.0 }), f('raintank', 54.4, 19.2), f('compost', 54.6, 22.4),
      array(f('tree.small', 57.4, 19.2), { nx: 3, ny: 2, dx: 3.6, dy: 4.0 }), f('beehive', 67.4, 31.4), f('bench.park', 60.0, 28.6),
      f('swing', 46.0, 28.4), f('bench.park', 50.6, 30.9, { rot: 180 }), f('table.round', 40.0, 28.6), f('path', 37.0, 26.6, { w: 30.0, d: 1.5 })]),
  ],
  notes: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'notes'),
    note('One door: secure', [36.6, 67.2]), note('Laid places', [41.4, 43.2]), note('Up to the bath house', [42.6, 36.6]), note('Fob door', [33.4, 46.0]),
    note('Seated-height beds', [22.6, 41.6]), note('Ball ramps for chair bowlers', [50.0, 30.0]), ...W(1, [note('10 hanging screens: 160 m of wall', [52.0, 23.6])]),
  ],
  states: [{
    id: 'sitting-music', name: 'After the 2030 house meeting', voted: 2030, by: 'the house meeting: all thirty-two households', tally: { for: 41, against: 19, abstain: 6 },
    spaces: { sitting: { name: 'Residents’ music room', note: 'Voted in: the piano lessons moved here from the dance studio so residents can practise at night', host: 'The night players' }, quiet: { name: 'Quiet room', note: 'Unchanged, by a second vote: some rooms stay as they are' } },
    furniture: [...W(2, [f('piano.upright', 56.0, 8.5), f('stool', 56.6, 9.4), f('armchair', 57.4, 11.6, { rot: 270 }), f('shelves', 55.9, 12.6, { rot: 270, w: 1.6 })])],
  }],
});

// ---------------------------------------------------------------- roof: guest house, sky bath, glasshouse, games and screen rooms, gardens
// All residents' rooms, sized for the 72 residents at the HIGH scenario: seven guest rooms and the guests' breakfast room (need 280 m2,
// 8 suites at 30 guest nights a household a year), a glasshouse (30), a sky bath with its robe room (spa 40, changing 12), a games
// room (20) and a screen room (30). The rest of the roof is gardens and solar.
const RL = [0, 1, 2, 3].map((k) => {
  const id = WID[k], L = landing(k, 'All four lifts come up to the roof');
  return turn(k, {
    spaces: L.spaces,
    doors: [...L.doors, door(`lobby-${id}`, 'roofwalk', { kind: 'double', w: 1.8, at: [34.2, 14.4], into: 'roofwalk' })],
    furniture: [
      L.furniture,
      array(f('pergola', 19.0, 14.6, { w: 6.0, d: 3.2 }), { nx: 4, dx: 12.0 }), f('bench.park', 21.0, 14.6), f('bench.park', 40.4, 14.6), f('bench.park', 52.0, 14.6), f('bench.park', 63.0, 14.6),
      f('planter', 26.0, 17.3, { rot: 180 }), f('planter', 46.0, 17.3, { rot: 180 }), f('planter', 58.0, 17.3, { rot: 180 }),
    ],
  });
});
const TOP = [[31.2, 0], [40.8, 0], [40.8, 5.4], [35.7, 5.4], [35.7, 4.2], [31.2, 4.2]];
const famSuite = (i) => { const x = 40.8 + 5.6 * i; return { room: [[x, 7.2], [x + 3.2, 7.2], [x + 3.2, 10.0], [x + 5.6, 10.0], [x + 5.6, 14.4], [x, 14.4]], wet: rect(x + 3.2, 7.2, 2.4, 2.8) }; };
const roofSE = turn(0, {
  spaces: [
    space('breakfast', 'lounge', TOP, { name: 'Guests’ breakfast room', occupancy: 12, use: 'guest', note: 'Family staying over wake up to the roof garden and the square below' }),
    space('guestway', 'corridor', rect(35.7, 5.4, 33.9, 1.8), { name: 'Guest corridor', label: false }),
    space('laundry', 'sharedlaundry', rect(31.2, 4.2, 4.5, 3.0), { name: 'Laundry', label: 'Laundry', note: 'For the guest rooms and the care suite; every home has its own' }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      space(`guest-${i + 1}`, 'guestsuite', [[x, 0], [x + 7.2, 0], [x + 7.2, 2.6], [x + 4.8, 2.6], [x + 4.8, 5.4], [x, 5.4]], { name: `Guest room ${i + 1}`, label: `Guest ${i + 1}`, accessible: true, note: i === 0 ? 'Seven rooms for family, each with its own step-free wet room; a cot in the cupboard' : null }),
      space(`guestwet-${i + 1}`, 'bath', rect(x + 4.8, 2.6, 2.4, 2.8), { name: 'Wet room', label: false, accessible: true }),
    ]; }),
    ...[0, 1, 2].flatMap((i) => [
      space(`fam-${i + 1}`, 'guestsuite', famSuite(i).room, { name: `Family room ${i + 1}`, label: `Family ${i + 1}`, accessible: true, note: i === 0 ? 'For a family of four: a double bed and bunks, a door to the roof walk' : null }),
      space(`famwet-${i + 1}`, 'bath', famSuite(i).wet, { name: 'Wet room', label: false, accessible: true }),
    ]),
    space('guestgarden', 'roofgarden', rect(0, 0, 31.2, 14.4), { name: 'Guests’ garden and meadow', planting: 0.5, sunny: true, note: 'South-east sun; wild until August, hives at the far end' }),
    space('teagarden', 'roofgarden', [[57.6, 7.2], [69.6, 7.2], [69.6, 0], [72, 0], [72, 14.4], [57.6, 14.4]], { name: 'Tea garden', planting: 0.4, note: 'A fire pit, loungers' }),
  ],
  doors: [
    door('lobby-se', 'guestway', { kind: 'double', w: 1.2, at: [36.6, 7.2], into: 'guestway' }), door('breakfast', 'guestway', { kind: 'opening', w: 1.5, at: [38.6, 5.4] }), door('laundry', 'guestway', { kind: 'sliding', w: 0.95, at: [35.7, 6.3] }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      door('guestway', `guest-${i + 1}`, { w: 0.95, at: [x + 1.2, 5.4], into: `guest-${i + 1}`, hinge: 'end' }), door(`guest-${i + 1}`, `guestwet-${i + 1}`, { kind: 'sliding', w: 0.95, at: [x + 4.8, 4.1] })]; }),
    ...[0, 1, 2].flatMap((i) => { const x = 40.8 + 5.6 * i; return [
      door('guestway', `fam-${i + 1}`, { w: 0.95, at: [x + 2.2, 7.2], into: `fam-${i + 1}` }), door(`fam-${i + 1}`, `famwet-${i + 1}`, { kind: 'sliding', w: 0.95, at: [x + 4.4, 10.0] }),
      door(`fam-${i + 1}`, 'roofwalk', { kind: 'glazed', w: 1.2, at: [x + 2.8, 14.4] })]; }),
    door('guestway', 'teagarden', { kind: 'glazed', w: 1.2, at: [69.6, 6.3] }),
  ],
  windows: [
    win('breakfast', 'N', { full: true }), ...[0, 1, 2, 3].map((i) => win(`guest-${i + 1}`, 'N', { w: 2.4, at: [40.8 + 7.2 * i + 2.4, 0] })),
    ...[0, 1, 2].map((i) => win(`fam-${i + 1}`, 'S', { w: 1.6, at: [40.8 + 5.6 * i + 4.4, 14.4] })), win('guestway', 'E', { w: 1.2 }),
  ],
  furniture: [
    f('table.dining8', 32.2, 0.6), f('counter', 36.6, 0.1, { w: 3.6 }), f('sink', 37.0, 0.1), f('sofa.2', 38.0, 2.4, { rot: 90 }),
    against(rect(31.2, 4.2, 4.5, 3.0), 'W', 'washer', 0.4), against(rect(31.2, 4.2, 4.5, 3.0), 'W', 'dryer', 1.1), f('shelves', 32.6, 6.6, { rot: 180, w: 1.8 }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      f('bed.double', x + 0.1, 0.9, { rot: 270 }), f('bedside', x + 0.1, 0.3, { rot: 270 }), f('wardrobe', x + 5.2, 0.05, { w: 1.8 }), f('armchair', x + 3.2, 2.9, { rot: 200 }), f('bed.cot', x + 3.6, 0.2),
      f('wc', x + 6.5, 3.0, { rot: 90 }), f('basin', x + 4.9, 2.66), f('shower.level', x + 5.9, 4.1), f('turn', x + 4.9, 3.75), f('grab.rail', x + 6.4, 3.5), f('call.point', x + 5.0, 5.3, { rot: 180 }),
    ]; }),
    ...[0, 1, 2].flatMap((i) => { const x = 40.8 + 5.6 * i; return [
      f('bed.double', x + 0.1, 12.2, { rot: 270 }), f('bed.bunk', x + 0.1, 7.4), f('armchair', x + 3.6, 11.0, { rot: 160 }),
      f('wc', x + 4.6, 7.3), f('basin', x + 3.3, 8.4, { rot: 270 }), f('shower.level', x + 4.3, 8.7), f('call.point', x + 0.06, 10.6, { rot: 270 }),
    ]; }),
    f('bench', 66.0, 5.45), f('bench', 44.4, 5.45),
    f('firepit', 63.0, 9.6), f('bench.park', 61.0, 12.4, { rot: 180 }), f('lounger', 66.0, 9.0), f('lounger', 67.4, 9.0), f('tree.small', 70.0, 10.6),
    f('tree', 22.0, 4.6), f('tree.small', 12.0, 8.8), f('tree.small', 6.0, 3.0), f('bench.park', 24.6, 11.6, { rot: 180 }), f('beehive', 1.2, 1.2), f('beehive', 2.2, 1.2), f('beehive', 3.2, 1.2), f('lawn', 9.0, 5.0, { w: 8.0, d: 6.0 }), f('bench.park', 4.0, 11.0, { rot: 180 }),
  ],
  notes: [note('Step-free en-suites', [55.2, 4.6])],
});
const GLASSR = rect(31.2, 0, 9.6, 3.8);
const roofSW = turn(1, {
  spaces: [
    space('glass', 'growing', GLASSR, { name: 'Glasshouse', note: 'Tomatoes, and the lemons in winter; benches at two heights', host: 'The growers' }),
    space('beds', 'roofgarden', [[0, 0], [31.2, 0], [31.2, 3.8], [40.8, 3.8], [40.8, 7.2], [31.2, 7.2], [31.2, 14.4], [0, 14.4]], { name: 'Growing roof', planting: 0.4, sunny: true, note: 'South-west sun all afternoon: raised beds, half at seated height; rain tanks' }),
    space('beds2', 'roofgarden', rect(40.8, 0, 31.2, 14.4), { name: 'Orchard roof', planting: 0.5, sunny: true, note: 'Dwarf fruit in tubs, a long table under the pergola' }),
  ],
  doors: [
    door('beds', 'lobby-sw', { kind: 'glazed', w: 1.2, at: [36.6, 7.2] }), door('glass', 'beds', { kind: 'glazed', w: 1.2, at: [36.0, 3.8] }), door('beds', 'beds2', { kind: 'opening', w: 2.4, at: [40.8, 5.5] }),
  ],
  windows: [win('glass', 'N', { full: true })],
  furniture: [
    array(f('herbbed.high', 32.0, 0.6), { nx: 3, dx: 2.4 }), f('workbench', 38.4, 0.1, { w: 2.2 }), f('tree.small', 39.6, 2.6),
    array(f('growbed.standing', 2.4, 1.6), { nx: 9, dx: 2.8 }), array(f('growbed.seated', 2.4, 5.4), { nx: 8, dx: 3.2 }), array(f('growbed.standing', 2.4, 9.8), { nx: 9, dx: 2.8 }), f('raintank', 28.4, 5.6), f('compost', 29.0, 12.6),
    f('pergola', 54.0, 3.0, { w: 6.0, d: 4.2 }), f('table.long', 55.2, 4.2), array(f('tree.small', 46.0, 9.6), { nx: 6, dx: 4.0 }), f('bench.park', 64.0, 3.0), f('greenhouse', 44.0, 1.0), f('bench', 32.0, 5.2, { rot: 90, w: 1.6 }),
  ],
});
const roofNW = turn(2, {
  spaces: [
    space('skybath', 'spa', rect(31.2, 0, 9.6, 4.8), { name: 'Sky bath', occupancy: 8, note: 'The residents’ own: a hot pool at the window and a small sauna cabin; the evening sun comes straight in', host: 'The bath keepers' }),
    space('skyrobe', 'changing', rect(34.8, 4.8, 6.0, 2.4), { name: 'Robe room', accessible: true, note: 'Lockers, a level shower, an accessible WC' }),
    space('skyplant', 'plant', rect(31.2, 4.8, 3.6, 2.4), { name: 'Pool plant', label: false }),
    space('skydeck', 'roofgarden', rect(40.8, 0, 31.2, 14.4), { name: 'Sky bath deck and sedum roof', planting: 0.5, note: 'An outdoor tub and a cold shower, loungers for the evening sun' }),
    space('pv-nw', 'pv', rect(0, 0, 31.2, 14.4), { name: 'Solar roof', planting: false }),
  ],
  doors: [
    door('skyrobe', 'lobby-nw', { kind: 'sliding', w: 1.2, at: [36.6, 7.2] }), door('skyrobe', 'skybath', { kind: 'sliding', w: 1.0, at: [35.4, 4.8] }), door('skyplant', 'skyrobe', { w: 0.9, at: [34.8, 6.0], into: 'skyplant' }), door('skybath', 'skydeck', { kind: 'glazed', w: 1.2, at: [40.8, 2.4] }),
  ],
  windows: [win('skybath', 'N', { w: 6.0 })],
  furniture: [
    f('wc.accessible', 38.55, 4.85, { rot: 90 }), f('lockers', 34.85, 6.7, { rot: 180, w: 1.0 }), f('shower.level', 37.2, 4.9), f('call.point', 40.74, 6.6, { rot: 90 }),
    f('hottub', 32.0, 0.5, { w: 3.0, d: 3.0 }), f('sauna.tier', 36.6, 0.2, { w: 2.4 }), f('sauna.stove', 39.6, 0.2), f('lounger', 36.2, 2.6), f('grab.rail', 35.1, 1.6, { rot: 90 }), f('call.point', 31.26, 3.0, { rot: 270 }),
    f('hottub', 44.0, 2.0), f('lounger', 48.0, 1.6), f('lounger', 49.4, 1.6), f('lounger', 50.8, 1.6), f('bench.park', 46.0, 11.6, { rot: 180 }), f('planter', 42.0, 13.4, { w: 3.0 }), f('tree.small', 68.0, 8.6), f('lawn', 54.0, 4.0, { w: 14.0, d: 8.0 }),
    array(f('pv', 1.4, 1.2), { nx: 18, ny: 5, dx: 1.6, dy: 2.6 }),
  ],
});
const roofNE = turn(3, {
  spaces: [
    space('games', 'lounge', rect(31.2, 0, 4.5, 5.4), { name: 'Games room', occupancy: 8, note: 'A billiard table and the card table, up here where nobody sleeps underneath' }),
    space('screen', 'cinema', rect(35.7, 0, 5.1, 5.4), { name: 'Screen room', occupancy: 10, note: 'Ten armchairs, a big screen: the Thursday film, the football' }),
    space('bay-ne', 'landing', rect(31.2, 5.4, 9.6, 1.8), { name: 'Landing bay', landing: 'ne', zone: 'home', label: false }),
    space('pv-ne', 'pv', rect(0, 0, 31.2, 14.4), { name: 'Solar roof', planting: false }),
    space('meadow', 'roofgarden', rect(40.8, 0, 31.2, 14.4), { name: 'Meadow roof', planting: 0.7, note: 'Morning sun; a telescope pad, swift boxes on the parapet' }),
  ],
  doors: [
    door('games', 'bay-ne', { w: 0.95, at: [33.4, 5.4], into: 'games' }), door('screen', 'bay-ne', { w: 0.95, at: [38.4, 5.4], into: 'screen' }), door('screen', 'meadow', { kind: 'glazed', w: 0.95, at: [40.8, 2.4] }),
  ],
  windows: [win('games', 'N', { w: 2.4 }), win('screen', 'N', { w: 1.2, kind: 'high' })],
  furniture: [
    f('pooltable', 31.6, 0.5, { rot: 90 }), f('table.dining4', 32.0, 3.0, { rot: 90 }), f('screen', 36.4, 0.05, { w: 3.0 }), array(f('armchair', 36.0, 1.6), { nx: 3, dx: 1.2 }), array(f('armchair', 36.0, 3.0), { nx: 3, dx: 1.2 }),
    f('bench', 31.4, 5.5, { w: 1.6 }), f('lawn', 44.0, 2.0, { w: 14.0, d: 8.0 }), f('bench.park', 48.0, 11.6, { rot: 180 }), f('bench.park', 62.0, 11.6, { rot: 180 }), f('tree.small', 66.0, 3.0), f('pergola', 58.0, 2.0, { w: 4.8, d: 3.6 }),
    array(f('pv', 1.4, 1.2), { nx: 18, ny: 5, dx: 1.6, dy: 2.6 }),
  ],
});
const roofParts = [...RL, roofSE, roofSW, roofNW, roofNE];
const roof = floor({
  id: 'roof', name: 'Roof: guest house, sky bath and gardens', levels: 5, height: 3.6, roof: true, access: 'residents', serves: 'building',
  description: 'All four lifts come up to the roof and open onto a pergola walk the whole way round. Everything up here is the residents’ own. On the sunny south-east side seven step-free guest rooms for family, three of them family rooms with bunks, and a breakfast room; on the south-west the glasshouse and the growing beds; on the north-west a small sky bath for the evening sun; on the north-east a games room, a screen room and a meadow. Solar roofs over the two northern corners.',
  spaces: [
    ...merge(roofParts, 'spaces'),
    space('roofwalk', 'roofgarden', [0, 1, 2, 3].map((k) => W(k, { shape: RING }).shape), { name: 'Roof walk', planting: 0.25, sunny: true, note: 'A pergola loop of 216 m in the sun, a seat every 12 m, a door from every lift' }),
    space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the gardens', label: false }),
  ],
  doors: merge(roofParts, 'doors'),
  windows: merge(roofParts, 'windows'),
  furniture: merge(roofParts, 'furniture'),
  notes: [...merge(roofParts, 'notes'), note('Open to the gardens and the bath house roof below', [43.2, 43.2])],
  states: [{
    id: 'games-craft', name: 'After the 2032 roof vote', voted: 2032, by: 'the house meeting', tally: { for: 38, against: 22 },
    spaces: { games: { name: 'Craft room', note: 'Voted in for two years: the billiard table went down to the billiards room; the card table stayed', host: 'The knitters' } },
    furniture: [...W(3, [f('table.long', 32.0, 3.6, { w: 3.0 }), f('table.dining4', 34.6, 4.6, { rot: 90 }), f('shelves', 31.3, 6.7, { rot: 180, w: 2.0 })])],
  }],
});

// ---------------------------------------------------------------- seven walks through the house
// Every distance in a caption is measured here from the points the route is drawn through, so the words cannot drift from the plan.
/** A leg: from the previous stop along `pts` (the last point is the stop). text may be a function of the leg's length in metres. */
const leg = (fl, time, pts, text) => stop(pts[pts.length - 1], typeof text === 'function' ? text(metres(pts)) : text, { floor: fl, time, via: pts.slice(1, -1) });
const T = (k, pts) => pts.map((q) => rp(q, k));
const LIFTPT = [34.5, 11.2], LOBBYDOOR = [34.2, 14.4];
const PAVLIFT = [39.0, 34.0];
// 1. a morning swim from the door the validator finds farthest from the bath: D west corner, fourth floor, in the residents' hours
const swimHome = T(2, [[16.0, 14.8], [16.0, 16.2], [34.2, 16.2], LOBBYDOOR, [34.4, 12.6], LIFTPT]);
const swimBridge = T(2, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 18], [34.2, 25.2]]);
const swimPool = [rp([34.2, 25.2], 2), rp([34.2, 32.4], 2), [52.2, 52.6], [52.4, 46.0], [50.2, 45.7]];
const swimHot = [[50.2, 45.7], [52.2, 44.6], [49.8, 43.6], [49.8, 43.2], [48.6, 41.4]];
const swimBack = [[48.6, 41.4], [49.8, 43.2], [52.2, 44.6], [52.4, 52.6], rp([34.2, 32.4], 2)];
const swimLift = [rp([34.2, 32.4], 2), ...T(2, [[34.2, 18], LOBBYDOOR, [34.4, 12.6], LIFTPT])];
const swimTable = [...T(2, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 18], [34.2, 32.4]]), [50.6, 49.6]];
// 2. on wheels: bed, garden, dinner, from A south-east on the second floor; the residents' way round the cloister to the orchard
const whBed = [[60.6, 3.4], [59.0, 5.0], [58.4, 6.0], [58.0, 7.2], [50.8, 7.4], [50.8, 8.4], [50.8, 14.0]];
const whLift = [[50.8, 14.0], [50.8, 16.0], [34.2, 16.0], LOBBYDOOR, [34.4, 12.6], LIFTPT];
const whGarden = [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.0, 16.2], [16.2, 16.2], [16.2, 18.6], [16.2, 47.8], [18.0, 47.8], [21.4, 47.4], [21.4, 42.4]];
const whDinner = [[21.4, 42.4], [21.4, 46.0], [32.4, 46.0], [33.6, 46.6]];
const whHome = [[33.6, 46.6], [36.6, 47.6], [40.5, 39.0], [40.5, 37.8], [36.0, 36.6], [34.2, 32.4], [34.2, 18], LOBBYDOOR, [34.4, 12.6], LIFTPT];
// 3. a widower drawn out of his flat: B north-west, third floor; the floor's post room is the reading room of the next landing round
const wdDoor = rp([50.8, 14.9], 2);
const wdPost = [wdDoor, rp([50.8, 16.2], 2), [16.2, 70.2], [16.2, 52.2], ...T(3, [LOBBYDOOR, [36.2, 13.0], [36.6, 7.2], [37.4, 4.8], [37.5, 3.6], [37.5, 2.2]])];
const wdLift = T(3, [[37.5, 2.2], [37.4, 4.8], [36.6, 7.2], [36.2, 11.2], LIFTPT]);
const wdRepair = [...T(3, [LIFTPT, [34.4, 12.6], LOBBYDOOR]), [16.2, 52.2], [16.2, 18.0], [16.2, 16.2], [27.6, 16.2], [27.6, 14.4], [27.6, 9.4]];
const wdLunch = [[27.6, 9.4], [27.6, 14.4], [27.6, 16.2], [34.2, 16.2], [34.2, 32.4], [36.0, 36.6], [40.5, 37.2], [40.5, 38.6], [38.6, 39.6]];
const wdHome = [[38.6, 39.6], [36.0, 47.6], [33.6, 52.2], [32.4, 52.2], [18.0, 52.2], [16.2, 52.2], ...T(3, [LOBBYDOOR, [34.4, 12.6], LIFTPT])];
const wdBack = [...T(3, [LIFTPT, [34.4, 12.6], LOBBYDOOR]), [16.2, 52.2], [16.2, 70.2], rp([50.8, 16.2], 2), rp([54.6, 13.0], 2)];
// 4. a granddaughter's wet Sunday: everything under a roof
const suIn = [[8.4, -3.0], [8.4, 0], [8.4, 4.0], [2.6, 10.2]];
const suBake = [[2.6, 10.2], [14.6, 13.0], [15.6, 14.4], [16.2, 16.2], [68.4, 16.2], [70.2, 16.2], [70.2, 15.6], [72.0, 15.6], [74.0, 14.6], [75.4, 12.6]];
const suSwim = [[75.4, 12.6], [74.0, 14.6], [72.0, 15.6], [70.2, 16.2], [68.4, 16.2], [34.2, 16.2], [34.2, 32.4], [35.0, 36.6], [39.0, 36.6], PAVLIFT];
const suPool = [PAVLIFT, [39.0, 36.6], [38.4, 37.0], [38.4, 37.8], [38.4, 40.6], [38.4, 43.2], [38.6, 44.4]];
const suDown = [[38.6, 44.4], [38.4, 43.2], [38.4, 40.6], [38.4, 37.8], [38.4, 37.0], [39.0, 36.6], PAVLIFT];
const suGran = [PAVLIFT, [39.0, 36.6], [40.5, 37.2], [40.5, 38.6], [44.0, 38.8], [52.6, 36.0], [54.0, 34.2], [68.4, 34.2], [70.2, 34.2], ...T(1, [LOBBYDOOR, [34.4, 12.6], LIFTPT])];
const suGuest = [...T(1, [LIFTPT, [34.4, 12.6], LOBBYDOOR]), [70.2, 34.2], [70.2, 16.2], [36.0, 16.2], LOBBYDOOR, [36.2, 12.4], [36.6, 7.2], [36.8, 6.3], [49.2, 6.3], [49.2, 5.4], [50.6, 3.4]];
// 5. paramedics to a bedside: C south corner, third floor, from the lane
const paIn = T(1, [[36.9, -2.0], [36.9, 0], [36.9, 6.0], [36.6, 7.2], [36.2, 11.6], LIFTPT]);
const paDoor = T(1, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 16.0], [16.2, 16.0], [16.2, 14.4]]);
const paBed = T(1, [[16.2, 14.4], [16.2, 8.4], [14.4, 7.2], [6.0, 7.2], [5.0, 6.6], [5.0, 6.0], [4.6, 4.6]]);
// 6. a neighbour from two streets away: a swim and lunch, never passing a front door or a landing
const nbIn = [[44.0, -7.0], [10.0, -2.4], [8.4, 0], [8.4, 4.0], [14.6, 12.6], [15.6, 14.4], [16.2, 16.2], [34.2, 16.2], [34.2, 32.4], [35.0, 36.6], [39.0, 36.6], PAVLIFT];
const nbChange = [PAVLIFT, [39.0, 36.6], [43.2, 36.6], [43.2, 37.8], [43.2, 40.6]];
const nbSwim = [[43.2, 40.6], [43.2, 43.2], [43.6, 44.4], [46.0, 44.6]];
const nbDown = [[46.0, 44.6], [43.6, 44.4], [43.2, 43.2], [43.2, 37.8], [43.2, 36.6], [42.6, 36.6], [42.6, 35.4], [42.6, 34.0]];
const nbLunch = [[42.6, 34.0], [42.6, 36.6], [40.5, 37.2], [40.5, 38.6], [46.2, 39.0], [48.2, 42.6]];
const nbOrangery = [[48.2, 42.6], [52.8, 45.0], [54.0, 45.0], [56.4, 45.4], [60.0, 47.4]];
const routes = [
  route('swim', 'A morning swim from the farthest home, in the residents’ hours', [
    stop(swimHome[0], 'Fourth floor, D west corner: the front door farthest from the bath. Dressing gown, slippers, no coat: the whole way is roofed, and until nine the baths are the residents’ own', { floor: 'home', time: '07:00' }),
    leg('home', '07:02', swimHome, (d) => `${d} m along the gallery to the north-west lift, past her own porch, the suite’s window and two benches`),
    leg('home1', '07:03', swimBridge, (d) => `Out at the first floor and onto the glass bridge, ${d} m from the lift; a bench halfway across, treetops and the gallery’s glass roof below`),
    leg('home1', '07:05', swimPool, (d) => `Her fob opens the door at the end of the bridge: straight onto the pool side, ${d} m on, and down the ramp into 32 °C water. Twenty lengths`),
    leg('home1', '07:40', swimHot, 'Hot pool, then thirty brave seconds in the cold one'),
    leg('home1', '08:00', swimBack, 'Robe on, back to the bridge door'),
    leg('home1', '08:05', swimLift, 'Back over the bridge to the lift'),
    leg('ground', '08:15', swimTable, (d) => `Down one floor: ${d} m from the lift through the cloister and the glazed link to breakfast at the Long Table, directly under the pool`),
  ]),
  route('wheels', 'On wheels: from bed to the garden to dinner', [
    stop(whBed[0], 'Second floor, A south-east. Out of bed on the side the chair is parked: 2.1 m clear', { floor: 'home', time: '09:30' }),
    leg('home', '09:50', whBed, (d) => `${d} m from the bed to the front door: a 0.95 m bedroom door, a hall with a rail, no threshold anywhere`),
    leg('home', '09:52', whLift, (d) => `${d} m along the gallery, past his own kitchen window, to the south-east bed lift: 1.8 × 2.7 m inside, so the chair turns`),
    leg('ground', '10:00', whGarden, (d) => `${d} m from the lift: across the arcade, through the fob door into the residents’ cloister and along it to the orchard door and the seated-height beds, where knees go under`),
    leg('ground', '12:30', whDinner, (d) => `${d} m through the garden door of the Long Table (his fob opens it from the orchard side) to his laid place`),
    leg('ground', '13:40', whHome, (d) => `Home by the foyer and the arcade link: ${d} m from the table to the lift, a bench halfway that he does not need`),
  ]),
  route('widower', 'A widower drawn out of his flat', [
    stop(wdDoor, 'Third floor, B north-west. Pieter, eighth month alone. He would stay in; but the paper is in the Orchid room, the floor’s post room, and by eleven the landing host will knock', { floor: 'home', time: '09:30' }),
    leg('home', '09:40', wdPost, (d) => `${d} m round the gallery and the corner to the north-east landing’s reading room, past two porches and a kitchen window: Mieke waves him in for coffee tomorrow`),
    leg('home', '10:00', wdLift, 'Paper under his arm, to the north-east lift beside it'),
    leg('ground', '10:05', wdRepair, (d) => `${d} m by the cloister and the arcade to the clock and instrument repair shop: he does the radios, at a bench he can sit at; two ten-year-olds from the school hold the torch`),
    leg('ground', '12:30', wdLunch, (d) => `${d} m by the arcade link and the foyer to the Long Table. A place is laid with his name on it whether or not he comes; an empty one is noticed`),
    leg('ground', '13:30', wdHome, (d) => `${d} m back through the north-east link and the cloister to the lift`),
    leg('home', '13:40', wdBack, (d) => `${d} m home, and the afternoon on his porch on the gallery, in the sun, where everyone on the floor’s walk passes`),
  ]),
  route('sunday', 'A granddaughter’s wet Sunday', [
    stop(suIn[0], 'Off the bus on the square, in the rain', { floor: 'ground', time: '10:00' }),
    leg('ground', '10:02', suIn, (d) => `${d} m into the café: hot chocolate; Grandpa is at the corner table`),
    leg('ground', '11:00', suBake, (d) => `${d} m along the arcade and through Grandma’s fob door into the cloister, to the bakery school: bread at a bench Grandma can sit at`),
    leg('ground', '14:00', suSwim, (d) => `Buns in a tin; ${d} m back by the cloister, the arcade and the arcade link to the foyer lift`),
    leg('home1', '14:05', suPool, (d) => `Family swim, two till four on Sundays: ${d} m from the lift through a changing room to the warm pool`),
    leg('home1', '16:00', suDown, 'Dry, dressed, back to the lift'),
    leg('ground', '16:05', suGran, (d) => `${d} m through the Long Table and the residents’ link between the bowling alley and the gallery to Grandma’s lift`),
    leg('roof', '16:10', suGuest, (d) => `Up to the roof: ${d} m round the roof walk to guest room 2, with its own wet room and a cot for her brother. Sleepover`),
  ]),
  route('paramedics', 'Paramedics to a bedside', [
    stop(paIn[0], 'A call point pressed in the bedroom of C south corner, third floor. The night robot is at the bedside in a minute and opens the doors; the ambulance stops on the lane at the south-west door', { floor: 'ground', time: '03:10' }),
    leg('ground', '03:11', paIn, (d) => `${d} m from the kerb to the bed lift: a 1.5 m outside door, the door hall, the landing. The car takes the stretcher and the crew`),
    leg('home', '03:12', paDoor, (d) => `Third floor: ${d} m from the lift along the gallery to the front door, which the robot has opened`),
    leg('home', '03:13', paBed, (d) => `${d} m inside: entry, crossing, hall, garden hall, bedroom door (0.95 m), 2.1 m clear beside the bed. The same way out, and down`),
  ]),
  route('neighbour', 'A neighbour from two streets away: a swim and lunch', [
    stop(nbIn[0], 'Rosa, 71, lives two streets away in a flat with no bath. Tuesday, off the tram at the square', { floor: 'ground', time: '10:30' }),
    leg('ground', '10:34', nbIn, (d) => `${d} m: through the café, along the arcade and the arcade link past the bowling alley, to the foyer and the bath house lift. No front door, no landing, no fob`),
    leg('home1', '10:36', nbChange, (d) => `Up one floor and ${d} m across the bath hall to a changing room: a locker, a cubicle, a level shower`),
    leg('home1', '10:45', nbSwim, (d) => `${d} m to the pool steps. Forty minutes in the warm water, then the hot pool; the bath keeper on duty is a resident who used to teach swimming`),
    leg('home1', '12:15', nbDown, (d) => `Dressed, ${d} m back through the bath hall to the stair`),
    leg('ground', '12:20', nbLunch, (d) => `Down to the foyer and ${d} m to a round table at the Long Table: soup, bread from the bakery school, the residents’ talk of the re-fit vote`),
    leg('ground', '13:30', nbOrangery, (d) => `${d} m on into the Orangery gallery: this month the menders’ rescued clocks, among the lemon trees. Home the way she came, by two`),
  ]),
];

// ---------------------------------------------------------------- the building
const GRIDLINES = [0, 6, 8.4, 14.4, 18, 31.2, 40.8, 45.6, 55.2, 68.4, 72, 78, 80.4, 86.4];
export default building({
  id: 'elder', name: 'The Garden house', phase: 'Older',
  tagline: 'Thirty-two step-free homes round a garden court; around and below them two restaurants, a grocer and twenty-four venues a lifetime of skills can use (a woodshop, a pottery, a loom room, a repair shop, a bowling alley, a bath house), so the street comes in every day.',
  description: 'Homes for the last third of life, built so that nobody has to leave when their needs change, and so that the building is never a retirement island. Each household has 418 m² on one level: a loggia or a porch, a winter garden, a wet room off the bedroom with the WC in sight of the pillow, a workshop or studio, and a kitchen window or a porch on the gallery. Of the 186 m² of shared rooms per household, about three quarters are open to the neighbourhood. Three are whole venues of the city model: the Long Table and the café (two restaurants) and the corner grocer. The rest is the long tail, built because the city can rather than because measured demand asks for it, each venue sized for what it holds: a bath house for 45 bathers over the Long Table, a woodshop, a pottery, a loom room, a clock and instrument repair shop, a print shop and a darkroom, a test kitchen, a bakery school and a preserving kitchen, a microscope room and a radio room, a reading room, a seed library, a tea house and a listening room, billiards, a card and chess room, a model railway, an indoor putting course, a dance studio, a six-lane bowling alley and the Orangery gallery in the court. Every one is step-free and usable sitting down; nothing hazardous stands under a bedroom or beside the care suite. The rest are the residents’ own, sized for the 72 of them and re-fitted by their vote: a glass room on every landing, the Small Table, the care suite, seven guest rooms and a sky bath. The Long Table, the bath house and a garden are each within 60 m of every front door, under cover, with a seat every dozen metres. Robots clean, carry, wash up and watch at night; people cook, mend, garden and sit with each other because they choose to.',
  household: 2, residents: 72, storeys: 6, north: 225, latitude: 40.7, minOutdoorDepth: 2.4, sprinklered: true, cohort: 'elder',
  sections: [{ id: 'court', name: 'Through the court: bath house over the Long Table', y: 43.2 }, { id: 'wing', name: 'Through the south-east landing and the arcade link', x: 34.2 }],
  plate: rect(0, 0, S, S),
  grid: { x: GRIDLINES, y: GRIDLINES, column: 0.4, columns: 'walls' },
  cores,
  units: { A, B, C, D },
  floors: [ground, home1, home, roof],
  destinations: [
    { id: 'dining', name: 'Dinner at the Long Table', floor: 'ground', space: 'longtable', max: 60 },
    { id: 'bath', name: 'The bath house (warm pool)', floor: 'home1', space: 'pool', max: 60 },
    { id: 'garden', name: 'A garden (the roof walk)', floor: 'roof', space: 'roofwalk', max: 60 },
  ],
  outdoor: [
    space('square', 'court', rect(0, -9.6, S, 9.6), { name: 'The square', sunny: true, note: 'On the sunny south-east side: café terrace, the tram stop, the school gate opposite', planting: 0.3 }),
    space('lane', 'court', rect(S, -9.6, 7.2, S + 9.6), { name: 'School lane', note: 'Goods in at ten; the lane doors of the kitchens, the woodshop, the pottery and the reading room', planting: 0.2 }),
    space('evening', 'garden', rect(0, S, S, 9.6), { name: 'Evening garden', note: 'The tea house’s door; the care rooms look onto it; light on summer evenings', planting: 0.5 }),
    space('nurserygarden', 'garden', rect(-7.2, 0, 7.2, S), { name: 'Nursery garden', note: 'Shared with the Courtyard cluster next door: the putting course, billiards, the dance studio and the card room open onto it', planting: 0.5 }),
  ],
  routes,
  siteFurniture: [
    array(f('table.cafe', 18.0, -3.0), { nx: 6, dx: 2.2 }), array(f('tree', 6.0, -8.6), { nx: 7, dx: 12.0 }), f('bikerack', 2.0, -2.4), f('bikerack', 58.0, -2.4),
    f('bench.park', 38.6, -1.0), f('bench.park', 44.0, -6.8), f('fountain', 50.0, -6.4), f('bench.park', 66.0, -1.0), f('bollard', 34.6, -2.4), f('bollard', 39.2, -2.4),
    f('tree', 87.6, 20.0), f('tree', 87.6, 60.0), f('rack.cargo', 89.0, 26.0),
    f('tree', 12.0, 89.6), f('tree', 30.0, 90.6), f('tree', 60.0, 89.8), f('bench.park', 22.0, 87.4), f('bench.park', 44.0, 87.4), f('bench.park', 70.0, 87.4), f('lawn', 36.0, 88.6, { w: 16.0, d: 5.0 }),
    f('swing', -5.6, 70.0), f('sandpit', -5.6, 76.0), f('slide', -4.0, 62.0), f('playhouse', -5.0, 56.0), f('tree', -5.6, 30.0), f('tree', -5.6, 44.0),
  ],
});
