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
        door('hall', 'wg', { kind: 'double', w: 1.8, at: [17.0, 6], into: 'wg' }),
        door('bed1', 'wg', { kind: 'sliding', w: 1.8, at: [14.4, 3.2] }),
        door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [17.0, 8.4] }),
        door('work', 'terrace', { kind: 'glazed', w: 1.2, at: [14.4, 10.2] }),
        door('entry', 'terrace', { kind: 'glazed', w: 0.95, at: [19.6, 10.2] }),
        door('hall', 'work', { kind: 'double', w: 1.6, at: [10.5, 8.4], into: 'work' }),
      ] : [
        door('living', 'terrace', { kind: 'glazed', w: 2.4, at: [19.6, 3.0] }),
        door('hall', 'terrace', { kind: 'glazed', w: 2.4, at: [17.0, 6] }),
        door('bed1', 'terrace', { kind: 'glazed', w: 1.8, at: [14.4, 3.2] }),
        door('hall', 'wg', { kind: 'double', w: 1.8, at: [17.0, 8.4], into: 'wg' }),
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
      stop([30.0, 14.2], 'She leaves by her own door, 8 m from the lift, for the bath across the bridge', { time: '09:15', via: [[11.8, 6.0], [13.0, 7.2], [24.4, 7.2], [25.2, 7.2], [26.4, 8.8], [29.6, 11.6]] }),
    ])],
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

/** What every level has at each core, in the top-wing frame: the landing (a protected lobby), the robot dock, their doors. */
function landing(k, note0) {
  const id = WID[k];
  return {
    spaces: [
      space(`lobby-${id}`, 'stairlobby', LOBBY, { name: `${WNAME[k]} landing`, note: note0 || 'Protected lobby: stair with a refuge, evacuation bed lift, a bench. Press a call point anywhere and the landing’s robot comes first, then the landing host, then the house nurse', landing: id }),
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

// ---------------------------------------------------------------- the conservatories: sixteen rooms, no two alike
// One opens off every landing on every home floor. Each floor has its own colour and planting, and one of its four
// conservatories is the floor's post room, in a different wing on each floor, so there is a daily errand along the gallery.
const CONSKIT = {
  tea: [f('table.round', 33.6, 2.6), f('armchair', 38.4, 3.6, { rot: 100 }), f('herbbed.high', 31.5, 2.8)],
  read: [f('sofa.2', 33.0, 2.2), f('table.coffee', 33.2, 3.6), f('armchair', 35.4, 3.6, { rot: 140 }), f('bookshelf', 40.4, 2.4, { rot: 90, w: 2.6 }), f('armchair', 38.2, 2.4, { rot: 60 })],
  pot: [f('workbench', 32.6, 2.4, { w: 3.0 }), f('herbbed.high', 31.5, 3.6), f('herbbed.high', 39.6, 2.2), f('shelves', 32.6, 6.7, { rot: 180, w: 2.4 }), f('stool', 33.8, 3.4)],
  puzzle: [f('table.long', 32.8, 2.4, { w: 3.0 }), f('bookshelf', 40.4, 2.2, { rot: 90, w: 2.4 }), f('armchair', 38.2, 4.6, { rot: 160 })],
  music: [f('piano.digital', 32.2, 6.7, { rot: 180 }), f('sofa.2', 33.0, 2.2), f('armchair', 36.2, 2.4, { rot: 60 }), f('chair', 34.6, 4.6), f('chair', 35.4, 4.6)],
  move: [f('mat', 32.4, 2.4), f('mat', 33.6, 2.4), f('mat', 34.8, 2.4), f('barre', 32.0, 6.85, { w: 3.0 }), f('bench', 38.4, 6.7, { rot: 180 })],
  post: [f('shelves', 40.3, 1.8, { rot: 90, w: 3.0 }), f('table.cafe', 33.4, 2.6), f('table.cafe', 35.4, 2.6), f('armchair', 38.0, 3.2, { rot: 100 }), f('mailboxes', 32.0, 6.9, { rot: 180, w: 2.4 })],
  games: [f('table.cafe', 33.0, 2.4), f('table.cafe', 35.0, 2.4), f('table.dining4', 37.6, 2.2), f('armchair', 32.0, 4.9, { rot: 230 })],
};
const consFurniture = (k, kit) => W(k, [f('tree.small', 31.6, 0.4), f('tree.small', 38.6, 0.5), f('planter', 34.6, 0.2, { w: 2.4 }), f('plant', 40.0, 6.4), f('plant', 31.5, 6.4), ...CONSKIT[kit]]);
// [name, note, kit] for the south-east, south-west, north-west and north-east landings of each home floor
const FLOORS = {
  1: { colour: 'apple-green', theme: 'Orchard floor', plant: 'espaliered apples and pears in the gallery planters', cons: [
    ['Lemon house', 'Lemons, a round table, tea at four', 'tea'], ['Fig house', 'Sofas under the fig, the long reads', 'read'],
    ['Quince room: post and papers', 'The first floor’s post, parcels and newspapers: a reason to walk the gallery every morning', 'post'], ['Vine house', 'A jigsaw always on the go', 'puzzle']] },
  2: { colour: 'sea-blue', theme: 'Herb floor', plant: 'rosemary, thyme and bay in the gallery planters', cons: [
    ['Rosemary room', 'Potting bench, cuttings, the seed swap', 'pot'], ['Lavender room', 'A keyboard with headphones, and somewhere to sing', 'music'],
    ['Mint room', 'Chess, cards, a table for four', 'games'], ['Sage room: post and papers', 'The second floor’s post, parcels and newspapers', 'post']] },
  3: { colour: 'ochre', theme: 'Flower floor', plant: 'geraniums and sweet peas in the gallery planters', cons: [
    ['Camellia house: post and papers', 'The third floor’s post, parcels and newspapers', 'post'], ['Jasmine room', 'Mats and a barre: tai chi at eight, physio exercises', 'move'],
    ['Geranium room', 'A round table, tea at four', 'tea'], ['Orchid house', 'Armchairs and the floor’s shelf of borrowed books', 'read']] },
  4: { colour: 'brick-red', theme: 'Sky floor', plant: 'grasses and olives in the gallery planters', cons: [
    ['Olive room', 'The big table: maps, sewing, a jigsaw', 'puzzle'], ['Palm house: post and papers', 'The top floor’s post, parcels and newspapers', 'post'],
    ['Fern house', 'A keyboard, two chairs, ferns that like the shade', 'music'], ['Bird room', 'Binoculars, the swift boxes, cards on wet days', 'games']] },
};
const hostOf = (k) => `The ${WNAME[k].toLowerCase()} landing’s four households, turn about`;

// ---------------------------------------------------------------- home floors
function homeWing(k, lv) {
  const id = WID[k], L = landing(k), mid = k < 2 ? 'A' : 'B', first = lv === 1;
  const [cname, cnote] = FLOORS[lv].cons[k];
  const planters = [20.4, 26.4, 38.4, 44.4, 50.4, 56.4, 62.4].map((x) => f('planter', x, 17.35, { rot: 180 }));
  return {
    units: [
      place('C', { at: cornerOf(0, 0, 31.2, 14.4, k), rot: 90 * k, label: `C ${CORNER[k]} corner` }),
      place(mid, { at: cornerOf(40.8, 0, 31.2, 14.4, k), rot: 90 * k, mirror: 'x', label: `${mid} ${WNAME[k].toLowerCase()}` }),
    ],
    ...turn(k, {
      spaces: [
        ...L.spaces,
        space(`cons-${id}`, 'wintergarden', CONS, { name: cname, note: cnote, host: hostOf(k) }),
        space(`gal-${id}`, 'gallery', RING, { name: 'Garden gallery', open: true, landing: id, label: k === 0 ? undefined : false,
          note: k === 0 ? 'Roofed, open to the court, sliding glass screens in winter; kitchen windows and front doors along it, a seat every 12 m' : null }),
        first ? space(`bridge-${id}`, 'bridge', SPOKE, { name: 'Glass bridge', glazed: true, label: k === 0 ? undefined : false, note: k === 0 ? 'To the bath house through the treetops: 14.4 m, a bench halfway' : null }) : null,
      ],
      doors: [
        ...L.doors,
        door(`lobby-${id}`, `gal-${id}`, { kind: 'double', w: 1.8, at: [34.2, 14.4], into: `gal-${id}` }),
        door(`cons-${id}`, `lobby-${id}`, { kind: 'glazed', w: 1.2, at: [36.6, 7.2] }),
        first ? door(`bridge-${id}`, `robe-${id}`, { kind: 'double', w: 1.6, at: [34.2, 32.4], into: `robe-${id}` }) : null,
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
      notes: [
        note(`${lv}`, [34.2, 16.6]),
        note('Kitchen window', [22.6, 15.6]), note('Kitchen window', [43.8, 15.6]),
        k >= 2 ? note('Porch', [55.0, 15.6]) : null,
      ],
    }),
    cons: consFurniture(k, FLOORS[lv].cons[k][2]),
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
  ...[0, 1, 2, 3].flatMap((k) => W(k, [note(`Floor ${lv} · ${FLOORS[lv].colour} doors`, [34.2, 16.6]), note('Kitchen window', [22.6, 15.6]), note('Kitchen window', [43.8, 15.6]), k >= 2 ? note('Porch', [55.0, 15.6]) : null].filter(Boolean))),
  note(`${FLOORS[lv].theme}: ${FLOORS[lv].plant}`, [43.2, 20.4]), ...extra,
];
const homeDescription = (lv) => `Eight homes round the court; at each landing a lift opens between two front doors, a conservatory and a bench. The ${FLOORS[lv].theme.toLowerCase()}: ${FLOORS[lv].colour} front doors, ${FLOORS[lv].plant}, and the floor number in the paving outside each lift.`;

// level 1: the bath house, over the Long Table in the middle of the court
const P0 = 32.4, P1 = 54;
const H1 = [0, 1, 2, 3].map((k) => homeWing(k, 1));
const robeDoor = [[35.1, 37.8], [51.3, 37.8], [51.3, 48.6], [35.1, 48.6]];
const robeKit = W(0, []); void robeKit;
const home1 = floor({
  id: 'home1', name: 'First floor: homes and the bath house', levels: 1, height: 3.6,
  description: `${homeDescription(1)} From each landing a glazed bridge crosses 14.4 m to the bath house, which sits over the Long Table in the middle of the court: a warm pool with a ramp and a hoist, a hot pool, sauna and steam, and a robe room for each wing. The other floors come down by lift.`,
  units: H1.flatMap((q) => q.units),
  spaces: [
    ...merge(H1, 'spaces'),
    ...[0, 1, 2, 3].map((k) => W(k, space(`void-${WID[k]}`, 'void', rect(36, 18, 32.4, 14.4), { name: 'Open to the gardens', label: false }))),
    ...[0, 1, 2, 3].map((k) => W(k, space(`robe-${WID[k]}`, 'changing', rect(P0, P0, 5.4, 5.4), { name: `${WNAME[k]} robe room`, accessible: true, label: k === 0 ? undefined : 'Robe room', note: k === 0 ? 'One for each wing: your own locker, two curtained cubicles, a level shower, an accessible WC' : null }))),
    space('cp', 'changing', rect(37.8, P0, 3.6, 5.4), { name: 'Changing Places room', accessible: true, note: '3.6 × 5.4 m: ceiling hoist, adult changing bench, peninsular WC, level shower' }),
    space('hot', 'spa', rect(41.4, P0, 7.2, 5.4), { name: 'Hot pool and cold plunge', note: '38 °C, fifteen minutes; a transfer wall and a rail at each; a cool seat by the window' }),
    space('pool', 'pool', rect(P0, 37.8, 21.6, 10.8), { name: 'Warm pool', note: '32 °C, 16 × 7 m, 1.2 m deep throughout. A 1:12 ramp down one side, steps, a pool hoist; the lifting robot waits on its dock', host: 'The bath keepers, residents who swim at seven', occupancy: 40 }),
    space('sauna', 'sauna', rect(37.8, 48.6, 5.4, 5.4), { name: 'Sauna', note: '70 °C, a low bench, a glass door' }),
    space('rest', 'lounge', rect(43.2, 48.6, 5.4, 5.4), { name: 'Steam and rest room', note: 'Loungers, tea, no talking', occupancy: 8 }),
  ],
  doors: [
    ...merge(H1, 'doors'),
    ...[0, 1, 2, 3].map((k) => door(`robe-${WID[k]}`, 'pool', { kind: 'sliding', w: 1.2, at: robeDoor[k] })),
    door('robe-se', 'cp', { kind: 'sliding', w: 1.1, at: [37.8, 36.0] }), door('cp', 'pool', { kind: 'sliding', w: 1.1, at: [39.6, 37.8] }),
    door('hot', 'pool', { kind: 'opening', w: 2.4, at: [45.0, 37.8] }), door('sauna', 'pool', { kind: 'glazed', w: 0.95, at: [40.5, 48.6] }), door('rest', 'pool', { kind: 'sliding', w: 1.2, at: [45.9, 48.6] }),
  ],
  windows: [
    ...merge(H1, 'windows'),
    win('pool', 'W', { w: 7.2 }), win('pool', 'E', { w: 7.2 }), win('hot', 'N', { w: 4.8, kind: 'high' }), win('rest', 'S', { w: 3.0, kind: 'high' }),
  ],
  furniture: [
    ...merge(H1, 'furniture'), ...H1.flatMap((q) => q.cons),
    // robe rooms: lockers, a bench, two curtained cubicles, a level shower with a seat, an accessible WC
    ...[0, 1, 2, 3].map((k) => W(k, [f('wc.accessible', 36.2, 32.5), f('lockers', 32.5, 35.3, { rot: 270, w: 2.0 }), f('bench', 34.0, 35.5), f('shower.level', 32.5, 33.6), f('stool', 32.6, 33.7),
      f('cubicle.partition', 32.5, 34.95, { w: 1.4 }), f('cubicle.partition', 36.1, 34.8, { w: 1.6 }), f('call.point', 35.4, 32.46)])),
    // Changing Places room
    f('wc.accessible', 39.8, 32.5), f('bench.changing', 37.9, 32.6, { rot: 270 }), f('hoist.track', 38.4, 35.2, { w: 2.6 }), f('shower.level', 37.9, 36.5), f('basin', 40.9, 35.6, { rot: 90 }), f('call.point', 39.0, 32.46),
    // hot pool and cold plunge
    f('hottub', 42.0, 32.9, { w: 3.0, d: 3.0 }), f('plunge', 46.2, 33.0), f('bench', 46.4, 36.6), f('grab.rail', 45.2, 34.6, { rot: 90 }), f('grab.rail', 46.6, 34.8), f('call.point', 48.4, 35.0, { rot: 90 }),
    // warm pool: tank, ramp along the north side, steps, hoist, the lifting robot's dock, loungers
    f('pool', 35.2, 39.7, { w: 16.0, d: 7.0 }), f('pool.ramp', 35.2, 39.7, { rot: 90, w: 1.2, d: 14.4 }), f('pool.steps', 49.7, 43.6, { rot: 90 }), f('hoist.pool', 43.0, 46.75),
    f('robot.dock', 52.6, 43.0, { rot: 90 }), f('lounger', 32.7, 41.0), f('lounger', 32.7, 44.0), f('lounger', 52.9, 39.2), f('lounger', 52.9, 45.6), f('bench', 37.6, 47.9, { rot: 180 }), f('bench', 47.6, 38.0),
    f('call.point', 43.2, 37.86), f('grab.rail', 34.4, 39.5), f('plant', 32.6, 47.6), f('plant', 53.3, 38.0),
    // sauna, steam and rest
    f('sauna.tier', 37.9, 48.8, { rot: 270, w: 4.4 }), f('sauna.stove', 42.3, 53.2), f('lounger', 43.5, 51.6), f('lounger', 44.6, 51.6), f('lounger', 45.7, 51.6), f('table.side', 47.6, 53.2), f('armchair', 47.5, 49.4, { rot: 90 }),
  ],
  notes: levelNotes(1, [note('Ramp 1:12', [42.4, 40.3]), note('Hoist', [43.4, 47.4]), note('Steps', [50.4, 43.0])]),
  sightlines: SIGHTS,
});

// levels 2 to 4
const HQ = [0, 1, 2, 3].map((k) => homeWing(k, 2));
const consOverride = (lv) => ({
  levels: lv, name: `${['', 'First', 'Second', 'Third', 'Fourth'][lv]} floor: the ${FLOORS[lv].theme.toLowerCase()}`, description: homeDescription(lv),
  spaces: Object.fromEntries([0, 1, 2, 3].map((k) => [`cons-${WID[k]}`, { name: FLOORS[lv].cons[k][0], note: FLOORS[lv].cons[k][1] }])),
  furniture: [0, 1, 2, 3].flatMap((k) => consFurniture(k, FLOORS[lv].cons[k][2])),
  notes: levelNotes(lv, [note('Open to the gardens and the bath house roof below', [43.2, 43.2])]),
});
const home = floor({
  id: 'home', name: 'Home floors', levels: [2, 4], height: 3.6,
  description: 'Eight homes round the court on each of three more floors; all four lifts go down to the bath-house bridges on the first floor, the cloister on the ground and up to the roof. Each floor has its own door colour, planting and four conservatories: choose a level to see it.',
  units: HQ.flatMap((q) => q.units),
  spaces: [...merge(HQ, 'spaces'), space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the gardens', label: false })],
  doors: merge(HQ, 'doors'),
  windows: merge(HQ, 'windows'),
  furniture: [...merge(HQ, 'furniture'), ...HQ.flatMap((q) => q.cons)],
  notes: levelNotes(2, [note('Open to the gardens and the bath house roof below', [43.2, 43.2])]),
  overrides: [2, 3, 4].map(consOverride),
  sightlines: SIGHTS.slice(0, 5),
});

// ---------------------------------------------------------------- ground floor: the shared house
// Three zones. PUBLIC by day: the four rooms on the square (repair café, café, Street Room, shop), each with its own street door.
// RESIDENTS: the cloister, the gardens, the Long Table and every room off the cloister; doors from the public rooms open with a fob.
// HOME: the four landings; each has its own door to the outside, 1.5 m clear, for the family, the ambulance and the last journey.
// The four gardens are the quarters of the court between the links: a pinwheel of 32.4 x 14.4 m rooms round the pavilion.
function groundCore(k) {
  const id = WID[k], L = landing(k, 'Home zone starts here. Stair with a final exit through the door hall; bed lift; loan chairs next door');
  return turn(k, {
    spaces: [
      ...L.spaces,
      space(`scoot-${id}`, 'bikestore', rect(31.2, 0, 4.5, 7.2), { name: 'Scooter and chair bay', note: 'Charging bays, two loan wheelchairs' }),
      space(`door-${id}`, 'vestibule', rect(35.7, 0, 2.4, 7.2), { name: `${WNAME[k]} door`, note: k === 0 ? 'Residents’ front door on the square: 1.5 m clear, straight to the bed lift' : 'The landing’s own outside door: 1.5 m clear for a stretcher or a bed' }),
      space(`post-${id}`, 'store', rect(38.1, 0, 2.7, 7.2), { name: 'Parcel room', note: 'Delivery robots sort here and fill the hatches upstairs', label: false }),
      space(`cl-${id}`, 'cloister', RING, { name: 'Cloister', label: k === 0 ? undefined : false, note: k === 0 ? 'Glazed winter walk, 216 m round, a seat every 10 m; residents and their guests' : null }),
      space(`link-${id}`, 'link', SPOKE, { name: 'Glazed link', label: k === 0 ? undefined : false, note: k === 0 ? 'A garden room 14.4 m long from the cloister to the Long Table, a bench halfway' : null }),
    ],
    doors: [
      ...L.doors,
      door(`lobby-${id}`, `cl-${id}`, { kind: 'double', w: 1.8, at: [34.2, 14.4], into: `cl-${id}` }),
      door(`lobby-${id}`, `door-${id}`, { kind: 'double', w: 1.5, at: [36.6, 7.2], into: `door-${id}` }),
      door(`door-${id}`, 'out', { kind: 'double', w: 1.5, at: [36.9, 0], into: `door-${id}` }),
      door(`door-${id}`, `scoot-${id}`, { kind: 'sliding', w: 1.4, at: [35.7, 3.6] }),
      door(`door-${id}`, `post-${id}`, { kind: 'sliding', w: 0.9, at: [38.1, 3.6] }),
      door(`link-${id}`, 'longtable', { kind: 'glazed', w: 1.8, at: [34.2, 32.4] }),
    ],
    windows: [
      win(`cl-${id}`, 'S', { w: 6.0, at: [22.4, 18] }), win(`cl-${id}`, 'S', { w: 6.0, at: [44.4, 18] }), win(`cl-${id}`, 'S', { w: 6.0, at: [60.0, 18] }),
      win(`link-${id}`, 'E', { w: 9.0 }), win(`link-${id}`, 'W', { w: 9.0 }), win(`scoot-${id}`, 'N', { w: 1.8, kind: 'high' }),
    ],
    furniture: [
      L.furniture,
      f('scooter', 31.5, 0.4), f('scooter', 32.6, 0.4), f('scooter', 33.7, 0.4), f('scooter.bay', 31.4, 0.3), f('scooter.bay', 32.5, 0.3), f('scooter.bay', 33.6, 0.3),
      f('wheelchair', 31.5, 5.8, { rot: 270 }), f('wheelchair', 33.0, 5.8, { rot: 270 }),
      f('bench', 37.6, 4.6, { rot: 90 }), f('robot.dock', 39.9, 0.3, { rot: 90 }), f('shelves', 38.2, 5.2, { rot: 270, w: 1.6 }),
      // the link: a bench halfway, plants
      f('bench', 32.5, 24.4, { rot: 270 }), f('plant', 35.4, 20.0), f('plant', 35.4, 30.2),
      // the cloister in front of this wing: planters on the glass side
      f('planter', 20.0, 17.35, { rot: 180 }), f('planter', 26.6, 17.35, { rot: 180 }), f('planter', 47.4, 17.35, { rot: 180 }), f('planter', 55.2, 17.35, { rot: 180 }), f('planter', 63.6, 17.35, { rot: 180 }),
      f('bench', 38.4, 14.5),
    ],
    notes: [note('Fob door', [34.2, 15.4])],
  });
}
// ---- south-east wing: the rooms the street shares, on the square (public by day)
const R0 = { repair: rect(0, 0, 16.8, 14.4), cafe: rect(16.8, 0, 14.4, 14.4), street: rect(40.8, 0, 16.8, 14.4), wcs: rect(57.6, 7.2, 7.2, 7.2) };
const shopPoly = [[57.6, 0], [72, 0], [72, 14.4], [64.8, 14.4], [64.8, 7.2], [57.6, 7.2]];
const wingSE = turn(0, {
  spaces: [
    space('repair', 'makerspace', R0.repair, { name: 'Repair café', zone: 'public', occupancy: 40, note: 'Bring a toaster, leave with a friend. Residents mend because they like to', host: 'The menders, Wednesdays and Saturdays' }),
    space('cafe', 'cafe', R0.cafe, { name: 'Café', zone: 'public', occupancy: 60, note: 'Open to the square from seven', host: 'Residents and neighbours, turn about; robots wash up' }),
    space('street', 'hallroom', R0.street, { name: 'The Street Room', zone: 'public', occupancy: 120, note: 'Choir, films, the school play, polling day', host: 'Whoever booked it; the neighbourhood half the week' }),
    space('shop', 'shop', shopPoly, { name: 'Corner shop and swap room', zone: 'public', note: 'Bread, stamps, seeds; a swap shelf at the back' }),
    space('wcs', 'toilets', R0.wcs, { name: 'Toilets', zone: 'public', label: 'WCs' }),
  ],
  doors: [
    door('repair', 'out', { kind: 'double', w: 1.8, at: [8.4, 0], into: 'repair' }), door('repair', 'cafe', { kind: 'opening', w: 2.4, at: [16.8, 4.2] }),
    door('repair', 'cl-se', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-se' }),
    door('cafe', 'out', { kind: 'glazed', w: 3.0, at: [24.0, 0] }), door('cafe', 'cl-se', { kind: 'double', w: 1.8, at: [24.0, 14.4], into: 'cl-se' }),
    door('street', 'out', { kind: 'double', w: 1.8, at: [45.0, 0], into: 'street' }), door('street', 'out', { kind: 'double', w: 1.8, at: [53.4, 0], into: 'street' }),
    door('street', 'cl-se', { kind: 'double', w: 1.8, at: [49.2, 14.4], into: 'cl-se' }), door('street', 'wcs', { w: 1.0, at: [57.6, 12.6], into: 'wcs' }),
    door('shop', 'out', { kind: 'double', w: 1.6, at: [64.8, 0], into: 'shop' }), door('shop', 'street', { w: 1.0, at: [57.6, 3.6], into: 'shop' }), door('shop', 'cl-se', { w: 1.0, at: [66.6, 14.4], into: 'shop' }),
    door('wcs', 'cl-se', { w: 1.0, at: [61.2, 14.4], into: 'wcs' }),
  ],
  windows: [
    win('repair', 'N', { w: 3.6, at: [3.0, 0] }), win('repair', 'N', { w: 3.6, at: [13.4, 0] }), win('repair', 'W', { count: 2, w: 3.6 }),
    win('cafe', 'N', { w: 3.6, at: [19.6, 0] }), win('cafe', 'N', { w: 3.6, at: [28.4, 0] }),
    win('street', 'N', { w: 3.0, at: [49.2, 0] }), win('street', 'N', { w: 1.6, at: [42.2, 0] }), win('street', 'N', { w: 1.6, at: [56.2, 0] }),
    win('shop', 'N', { w: 3.0, at: [60.0, 0] }), win('shop', 'N', { w: 3.0, at: [69.4, 0] }),
  ],
  furniture: [
    // repair café: three benches, a long table, the tool wall, a counter for tea
    array(f('workbench', 1.2, 3.4, { w: 2.4, d: 0.9 }), { nx: 3, dx: 4.0 }), f('table.long', 3.0, 7.2, { w: 6.0 }), against(R0.repair, 'S', 'toolwall', 0.6, { w: 4.2 }), against(R0.repair, 'S', 'shelves', 7.0, { w: 3.6 }),
    f('sewing', 14.6, 8.2, { rot: 90 }), f('sewing', 14.6, 10.0, { rot: 90 }), f('armchair', 0.8, 11.0, { rot: 300 }), f('plant', 0.4, 0.4), f('robot.dock', 12.4, 13.6, { rot: 180 }),
    // café
    against(R0.cafe, 'W', 'bar.counter', 7.6, { w: 4.4 }), array(f('table.cafe', 18.4, 1.4), { nx: 4, dx: 2.2 }), array(f('table.rest4', 21.6, 4.6), { nx: 3, dx: 3.0 }), array(f('table.rest4', 21.6, 8.2), { nx: 3, dx: 3.0 }),
    f('sofa.2', 28.6, 12.0, { rot: 180 }), f('armchair', 26.9, 11.6, { rot: 100 }), f('table.coffee', 28.8, 11.0), f('bookshelf', 30.8, 9.0, { rot: 90, w: 2.4 }), f('plant', 30.4, 0.4),
    // the Street Room: a low stage, chairs that stack along the wall, a piano
    f('stage', 41.2, 4.6, { w: 3.6, d: 5.6 }), f('piano.upright', 41.0, 11.4, { rot: 270 }), f('seats', 46.4, 4.2, { w: 5.6, d: 3.0 }), f('seats', 46.4, 8.0, { w: 5.6, d: 3.0 }),
    f('shelves', 57.05, 6.0, { rot: 90, w: 4.0 }), f('plant', 56.6, 0.4),
    // shop
    f('shelves', 57.65, 4.6, { rot: 270, w: 2.2 }), f('shelves', 61.0, 3.4, { w: 3.0 }), f('reception', 67.2, 3.4, { w: 2.0 }), f('bookshelf', 71.6, 8.4, { rot: 90, w: 3.6 }), f('table.cafe', 66.4, 9.6), f('bench', 68.4, 13.85, { rot: 180 }),
    // public toilets
    f('wc.row', 57.8, 7.3, { w: 3.6 }), f('wc.accessible', 63.2, 7.3), f('basin.double', 61.0, 11.0, { rot: 90 }), f('nappy', 59.0, 13.7, { rot: 180 }),
    // cloister seats against this wing
    f('bench', 18.6, 14.5), f('bench', 27.6, 14.5), f('bench', 44.6, 14.5), f('bench', 52.4, 14.5), f('bench', 63.4, 14.5),
  ],
  notes: [note('PUBLIC BY DAY', [28.0, 6.9]), note('Square', [49.2, 1.0]), note('Fob doors to the cloister', [24.0, 13.4])],
});
// ---- south-west wing: learning and making, on the lane to the school; goods in
const R1 = { teach: rect(0, 0, 16.8, 14.4), library: rect(16.8, 0, 9.6, 14.4), goods: rect(26.4, 0, 4.8, 14.4), workshop: rect(40.8, 0, 16.8, 14.4), studio: rect(57.6, 0, 14.4, 14.4) };
const wingSW = turn(1, {
  spaces: [
    space('teach', 'sharedkitchen', R1.teach, { name: 'Teaching kitchen', note: 'Six stations, two at seated height; the school comes on Thursdays', host: 'Whoever is teaching: jam in August, bread on Saturdays' }),
    space('library', 'library', R1.library, { name: 'Library', note: 'A fire, and chairs that are easy to get out of' }),
    space('goods', 'service', R1.goods, { name: 'Goods in and robot depot', note: 'Robot-scale: crates in from the lane, up by the goods lift, or along the robot way to the kitchen' }),
    space('workshop', 'makerspace', R1.workshop, { name: 'Workshop', occupancy: 30, note: 'Wood, metal, a kiln; shared with the school next door. No bedroom is above it', host: 'The tool keepers' }),
    space('studio', 'cowork', R1.studio, { name: 'Studio', note: 'Easels, looms, a wheel: quiet making', host: 'The Tuesday painters' }),
  ],
  doors: [
    door('teach', 'cl-sw', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-sw' }), door('teach', 'out', { w: 1.0, at: [8.4, 0], into: 'teach' }),
    door('library', 'cl-sw', { kind: 'double', w: 1.6, at: [21.6, 14.4], into: 'library' }),
    door('goods', 'out', { kind: 'double', w: 1.8, at: [28.8, 0], into: 'goods' }), door('goods', 'cl-sw', { kind: 'sliding', w: 1.2, at: [28.8, 14.4] }), door('goods', 'g-sw', { kind: 'sliding', w: 1.4, at: [31.2, 8.85] }),
    door('workshop', 'cl-sw', { kind: 'double', w: 1.8, at: [49.2, 14.4], into: 'cl-sw' }), door('workshop', 'out', { kind: 'double', w: 1.8, at: [52.8, 0], into: 'workshop' }),
    door('studio', 'cl-sw', { kind: 'double', w: 1.6, at: [63.0, 14.4], into: 'studio' }),
  ],
  windows: [
    win('teach', 'N', { w: 3.6, at: [3.4, 0] }), win('teach', 'N', { w: 3.6, at: [13.6, 0] }), win('teach', 'W', { count: 2, w: 3.6 }),
    win('library', 'N', { count: 2, w: 2.4 }), win('goods', 'N', { w: 1.2, kind: 'high', at: [27.2, 0] }),
    win('workshop', 'N', { w: 3.6, at: [44.4, 0] }), win('workshop', 'N', { w: 1.8, at: [56.0, 0] }), win('studio', 'N', { count: 3, w: 3.0 }),
  ],
  furniture: [
    // teaching kitchen
    array(f('island', 2.0, 3.0, { w: 2.2, d: 1.0 }), { nx: 3, ny: 2, dx: 4.2, dy: 3.4 }), against(R1.teach, 'S', 'counter', 1.0, { w: 5.0 }), against(R1.teach, 'S', 'sink', 2.0), against(R1.teach, 'S', 'hob', 4.4),
    against(R1.teach, 'S', 'fridge', 6.2), against(R1.teach, 'S', 'fridge', 7.0), f('table.long', 3.4, 10.0, { w: 6.0 }), f('blackboard', 16.6, 4.0, { rot: 90, w: 2.4 }), f('robot.dock', 9.4, 13.6, { rot: 180 }),
    // library with a fire
    against(R1.library, 'W', 'bookshelf', 0.6, { w: 9.0 }), against(R1.library, 'E', 'bookshelf', 0.6, { w: 6.0 }), f('bookshelf', 19.2, 4.2, { w: 3.6, d: 0.6 }), f('bookshelf', 19.2, 6.6, { w: 3.6, d: 0.6 }),
    against(R1.library, 'N', 'fireplace', 3.9), f('armchair', 19.4, 1.2, { rot: 120 }), f('armchair', 22.8, 1.2, { rot: 240 }), f('sofa.2', 20.4, 2.4, { rot: 180 }), f('table.long', 19.4, 9.4, { w: 4.4 }), f('armchair', 24.6, 12.6, { rot: 200 }),
    // goods in: cold store, crates, three carrying robots on their docks
    against(R1.goods, 'W', 'fridge', 1.0), against(R1.goods, 'W', 'fridge', 1.8), against(R1.goods, 'W', 'shelves', 3.0, { w: 3.6 }), against(R1.goods, 'W', 'robot.dock', 10.2), against(R1.goods, 'W', 'robot.dock', 11.2), against(R1.goods, 'W', 'robot.dock', 12.2),
    f('robot', 29.4, 5.0), f('robot', 28.8, 11.6),
    // workshop
    array(f('workbench', 42.2, 3.2), { nx: 2, ny: 3, dx: 3.4, dy: 2.8 }), f('tablesaw', 50.6, 3.4), f('lathe', 50.2, 6.8), against(R1.workshop, 'E', 'toolwall', 4.0, { w: 4.8 }),
    f('kiln', 56.6, 13.4), f('wheel', 54.2, 12.6), f('printer', 41.2, 12.6), against(R1.workshop, 'S', 'shelves', 3.2, { w: 3.0 }), f('wc.accessible', 55.9, 0.3),
    // studio
    f('easel', 59.0, 2.0, { rot: 20 }), f('easel', 61.6, 1.6, { rot: 350 }), f('easel', 64.2, 2.0, { rot: 20 }), f('loom', 68.6, 2.0), f('loom', 68.6, 4.6), f('wheel', 59.0, 6.4), f('wheel', 61.0, 6.4),
    f('table.long', 61.2, 9.0, { w: 6.0 }), against(R1.studio, 'E', 'shelves', 8.0, { w: 4.8 }), f('drawingtable', 58.2, 11.6), f('plant', 71.2, 0.4),
    // cloister seats against this wing
    f('bench', 17.4, 14.5), f('bench', 24.0, 14.5), f('bench', 44.6, 14.5), f('bench', 53.0, 14.5), f('bench', 65.4, 14.5),
  ],
  notes: [note('School door', [52.8, 1.2]), note('Goods from the lane', [28.8, 1.6])],
});
// ---- north-west wing: clinic, care suite, quiet room, on the evening side
const R2 = { plant: rect(0, 0, 7.2, 14.4), refuse: rect(7.2, 0, 4.8, 7.2), linen: rect(7.2, 7.2, 4.8, 7.2), hair: rect(12, 0, 4.8, 9.6), svc: rect(12, 9.6, 4.8, 4.8),
  wait: rect(16.8, 8.4, 14.4, 6), lounge: rect(40.8, 8.4, 18, 6), quiet: rect(58.8, 7.2, 13.2, 7.2), family: rect(58.8, 0, 13.2, 7.2) };
const careRoom = (i) => { const x = 40.8 + 6 * i; return [[x, 0], [x + 6, 0], [x + 6, 4.8], [x + 3.6, 4.8], [x + 3.6, 8.4], [x, 8.4]]; };
const wingNW = turn(2, {
  spaces: [
    space('plant', 'plant', R2.plant, { name: 'Plant', note: 'Pool and heat pumps, rainwater, batteries for the solar roofs' }),
    space('refuse', 'refuse', R2.refuse, { name: 'Recycling', note: 'Robots bring it; its own door to the lane', label: 'Recycling' }),
    space('linen', 'service', R2.linen, { name: 'Linen robots', note: 'Sheets and towels, washed at night, robot-scale', label: 'Linen' }),
    space('svc', 'corridor', R2.svc, { name: 'Service lobby', label: false }),
    space('hair', 'clinic', R2.hair, { name: 'Hair and feet', note: 'Hairdresser on Tuesdays, podiatry on Fridays', host: 'Visiting; residents book on the door' }),
    space('wait', 'clinic', R2.wait, { name: 'Clinic waiting room', note: 'A sofa, the garden through the cloister glass, an accessible WC' }),
    ...[0, 1, 2].map((i) => space(`consult-${i + 1}`, 'clinic', rect(16.8 + 4.8 * i, 0, 4.8, 8.4), { name: ['Consulting room 1', 'Consulting room 2', 'Treatment room'][i], label: ['Consulting 1', 'Consulting 2', 'Treatment'][i], note: ['GP and nurse: a door that shuts', 'Hearing, eyes, memory clinic', 'Dressings, bloods, physio couch'][i] })),
    ...[0, 1, 2].flatMap((i) => [
      space(`care-${i + 1}`, 'care', careRoom(i), { name: `Care room ${i + 1}`, label: `Care ${i + 1}`, note: 'For a fortnight after hospital, or the last weeks: profiling bed, 0.9 m each side, a sofa bed for family, a window on the evening garden' }),
      space(`carewet-${i + 1}`, 'bath', rect(44.4 + 6 * i, 4.8, 2.4, 3.6), { name: 'Wet room', label: false, accessible: true, note: '2.4 × 3.6 m, level shower, 1.5 m turning' }),
    ]),
    space('carelounge', 'lounge', R2.lounge, { name: 'Care suite kitchen', occupancy: 12, note: 'A kitchen table, not a nurse station. Night robots dock here; a nurse visits; neighbours sit in', host: 'The house nurse by day; the landing hosts' }),
    space('quiet', 'lounge', R2.quiet, { name: 'Quiet room', occupancy: 12, note: 'For prayer, for grief, for nothing at all' }),
    space('family', 'guestsuite', R2.family, { name: 'Family room', note: 'Relatives of someone in the care suite stay the night here', buffer: 'A 250 mm concrete party wall with an independent lining; the children’s corner next door is used by day and this room by night' }),
  ],
  doors: [
    door('plant', 'out', { kind: 'double', w: 1.6, at: [3.6, 0], into: 'plant' }), door('plant', 'linen', { w: 0.9, at: [7.2, 10.8], into: 'plant' }),
    door('refuse', 'out', { kind: 'double', w: 1.4, at: [9.6, 0], into: 'refuse' }), door('linen', 'refuse', { kind: 'sliding', w: 1.0, at: [9.6, 7.2] }),
    door('svc', 'linen', { kind: 'sliding', w: 1.0, at: [12, 12.0] }), door('svc', 'hair', { w: 0.95, at: [14.4, 9.6], into: 'hair' }),
    door('wait', 'cl-nw', { kind: 'double', w: 1.6, at: [24.0, 14.4], into: 'wait' }),
    ...[0, 1, 2].map((i) => door('wait', `consult-${i + 1}`, { w: 0.95, at: [19.2 + 4.8 * i, 8.4], into: `consult-${i + 1}` })),
    ...[0, 1, 2].flatMap((i) => [
      door('carelounge', `care-${i + 1}`, { kind: 'sliding', w: 1.2, at: [42.6 + 6 * i, 8.4] }),
      door(`care-${i + 1}`, `carewet-${i + 1}`, { kind: 'sliding', w: 0.95, at: [44.4 + 6 * i, 6.6] }),
    ]),
    door('carelounge', 'cl-nw', { kind: 'double', w: 1.6, at: [49.8, 14.4], into: 'cl-nw' }),
    door('quiet', 'cl-nw', { kind: 'double', w: 1.6, at: [63.6, 14.4], into: 'quiet' }), door('quiet', 'family', { w: 0.95, at: [65.4, 7.2], into: 'family' }),
  ],
  windows: [
    win('plant', 'N', { w: 1.8, kind: 'high', at: [1.6, 0] }), win('hair', 'N', { w: 2.4 }),
    ...[0, 1, 2].map((i) => win(`consult-${i + 1}`, 'N', { w: 2.4 })), ...[0, 1, 2].map((i) => win(`care-${i + 1}`, 'N', { w: 3.0 })),
    win('family', 'N', { count: 2, w: 2.4 }),
  ],
  furniture: [
    f('raintank', 0.8, 1.2), f('raintank', 3.4, 1.2), f('raintank', 0.8, 4.0), f('shelves', 0.1, 8.0, { rot: 270, w: 4.0 }),
    f('cupboard', 7.4, 3.0, { rot: 270, w: 3.0 }), f('cupboard', 11.3, 3.0, { rot: 90, w: 3.0 }), array(f('washer', 7.4, 13.7, { rot: 180, w: 0.9, d: 0.7 }), { nx: 3, dx: 1.0 }), f('robot.dock', 7.4, 7.5), f('robot.dock', 8.4, 7.5),
    // hair and feet
    f('chair', 12.4, 1.4), f('chair', 12.4, 3.2), f('basin', 12.1, 5.0, { rot: 270 }), f('mirrorwall', 12.06, 0.8, { rot: 270, w: 3.2 }), f('couch.treatment', 14.6, 5.6, { rot: 90 }), f('armchair', 15.6, 1.6, { rot: 90 }),
    // clinic: waiting room, two consulting rooms and a treatment room, each a real room with a door
    f('sofa.3', 20.6, 13.4, { rot: 180 }), f('armchair', 26.4, 13.3, { rot: 180 }), f('armchair', 27.8, 13.3, { rot: 180 }), f('table.coffee', 21.2, 12.2), f('wc.accessible', 16.9, 12.1, { rot: 180 }), f('plant', 30.6, 13.6),
    ...[0, 1].flatMap((i) => [f('desk', 17.0 + 4.8 * i, 0.5, { rot: 270 }), f('couch.treatment', 20.2 + 4.8 * i, 4.4), f('basin', 21.1 + 4.8 * i, 7.3, { rot: 90 }), f('chair', 18.6 + 4.8 * i, 2.6), f('chair', 18.6 + 4.8 * i, 3.8)]),
    f('couch.treatment', 28.4, 1.6), f('basin', 26.5, 5.0, { rot: 270 }), f('cupboard', 26.5, 0.6, { rot: 270, w: 2.0 }), f('stool', 27.4, 3.0),
    // care rooms: a profiling bed with 0.9 m each side, a sofa bed for family, a ceiling hoist to the wet room
    ...[0, 1, 2].flatMap((i) => { const x = 40.8 + 6 * i; return [
      f('bed.hospital', x + 0.1, 1.3, { rot: 270 }), f('bedside', x + 0.1, 0.5, { rot: 270 }), f('sofa.2', x + 5.0, 0.6, { rot: 90 }), f('armchair', x + 2.8, 3.4, { rot: 200 }),
      f('hoist.track', x + 1.2, 3.0, { w: 2.6, rot: 0 }), f('call.point', x + 0.06, 3.0, { rot: 270 }), f('robot.dock', x + 0.2, 7.5),
      f('wc', x + 5.3, 5.2, { rot: 90 }), f('basin', x + 3.7, 4.86), f('shower.level', x + 3.7, 7.1), f('turn', x + 3.75, 5.7), f('grab.rail', x + 5.2, 5.75),
    ]; }),
    f('table.dining8', 44.0, 10.6), against(R2.lounge, 'S', 'counter', 9.6, { w: 3.0 }), against(R2.lounge, 'S', 'sink', 10.2), against(R2.lounge, 'S', 'hob', 11.6), f('sofa.2', 56.6, 9.0, { rot: 90 }), f('armchair', 54.8, 12.6, { rot: 160 }), f('robot.dock', 41.0, 13.5, { rot: 270 }),
    // quiet room, family room
    array(f('chair', 61.0, 9.0), { nx: 5, dx: 0.9 }), array(f('chair', 61.0, 10.6), { nx: 5, dx: 0.9 }), f('table.side', 69.6, 9.6), f('bench', 59.2, 11.4, { rot: 270 }), f('plant', 71.2, 7.6),
    f('bed.double', 59.4, 0.1), f('bedside', 58.9, 0.1), f('sofa.2', 66.0, 0.5), f('table.coffee', 66.2, 2.0), f('wardrobe', 71.35, 2.6, { rot: 90, w: 1.8 }), f('armchair', 63.4, 4.4, { rot: 200 }),
    // cloister seats against this wing
    f('bench', 20.4, 14.5), f('bench', 27.6, 14.5), f('bench', 43.6, 14.5), f('bench', 53.4, 14.5), f('bench', 66.0, 14.5),
  ],
  notes: [note('Clinic: rooms with doors', [24.0, 6.4]), note('Care suite', [49.8, 9.2])],
});
// ---- north-east wing: children, the gym, music, a winter lounge
const R3 = { kids: rect(0, 0, 16.8, 14.4), gym: rect(16.8, 0, 14.4, 14.4), music: rect(40.8, 0, 16.8, 14.4), winter: rect(57.6, 7.2, 14.4, 7.2), treat1: rect(57.6, 0, 7.2, 7.2), treat2: rect(64.8, 0, 7.2, 7.2) };
const wingNE = turn(3, {
  spaces: [
    space('kids', 'nursery', R3.kids, { name: 'Children’s corner and toy library', zone: 'public', occupancy: 30, note: 'The nursery next door has it in the mornings, grandchildren after', host: 'The nursery, and whichever grandparents are in' }),
    space('gym', 'gym', R3.gym, { name: 'Physiotherapy gym', occupancy: 20, note: 'Parallel bars, mats, bikes; the physio comes on Mondays and Thursdays', host: 'The physiotherapist; residents the rest of the week' }),
    space('music', 'music', R3.music, { name: 'Music and dance room', occupancy: 60, note: 'Sprung floor, barre, a grand piano. No bedroom is above it; it closes at ten', host: 'Tea dance on Fridays' }),
    space('winter', 'lounge', R3.winter, { name: 'Winter lounge', occupancy: 24, note: 'A fire, the papers, cards at four' }),
    space('treat-1', 'clinic', R3.treat1, { name: 'Massage room', label: 'Massage' }),
    space('treat-2', 'clinic', R3.treat2, { name: 'Massage room', label: 'Massage' }),
  ],
  doors: [
    door('kids', 'out', { kind: 'double', w: 1.6, at: [8.4, 0], into: 'kids' }), door('kids', 'cl-ne', { kind: 'double', w: 1.6, at: [15.6, 14.4], into: 'cl-ne' }),
    door('gym', 'cl-ne', { kind: 'double', w: 1.6, at: [24.0, 14.4], into: 'gym' }),
    door('music', 'cl-ne', { kind: 'double', w: 1.8, at: [44.4, 14.4], into: 'cl-ne' }), door('music', 'cl-ne', { kind: 'double', w: 1.8, at: [54.6, 14.4], into: 'cl-ne' }), door('music', 'out', { kind: 'double', w: 1.6, at: [49.2, 0], into: 'music' }),
    door('winter', 'cl-ne', { kind: 'double', w: 1.6, at: [63.0, 14.4], into: 'winter' }),
    door('winter', 'treat-1', { w: 0.95, at: [61.2, 7.2], into: 'treat-1' }), door('winter', 'treat-2', { w: 0.95, at: [68.4, 7.2], into: 'treat-2' }),
  ],
  windows: [
    win('kids', 'N', { w: 3.0, at: [3.0, 0] }), win('kids', 'N', { w: 3.0, at: [13.6, 0] }), win('kids', 'W', { count: 2, w: 3.0 }),
    win('gym', 'N', { count: 3, w: 2.4 }), win('music', 'N', { w: 3.0, at: [44.0, 0] }), win('music', 'N', { w: 3.0, at: [54.4, 0] }),
    win('treat-1', 'N', { w: 2.4 }), win('treat-2', 'N', { w: 2.4 }),
  ],
  furniture: [
    // children's corner and toy library
    f('playhouse', 1.0, 9.0), f('den', 1.0, 12.0), f('playmat', 5.4, 8.6), f('climber', 9.6, 9.4), f('toybox', 0.4, 5.6, { rot: 270 }), f('beanbag', 6.4, 12.0), f('beanbag', 7.6, 12.8),
    array(f('schooldesk', 4.4, 2.6), { nx: 2, ny: 2, dx: 2.2, dy: 2.0 }), against(R3.kids, 'E', 'shelves', 1.0, { w: 4.0 }), against(R3.kids, 'E', 'shelves', 6.0, { w: 4.0 }), f('toybox', 13.6, 12.2), f('pram.park', 10.4, 0.4),
    f('wc.accessible', 0.2, 0.2), f('nappy', 2.0, 0.2), f('table.cafe', 13.2, 3.4),
    // physiotherapy gym
    f('barre', 17.6, 2.4, { w: 4.0 }), f('barre', 17.6, 3.4, { w: 4.0 }), array(f('mat', 17.8, 6.4), { nx: 4, dx: 1.2 }), f('gym.bike', 24.6, 2.0), f('gym.bike', 26.0, 2.0), f('treadmill', 28.0, 1.6), f('couch.treatment', 29.6, 6.0),
    against(R3.gym, 'W', 'mirrorwall', 6.0, { w: 5.0 }), f('bench', 26.0, 13.8, { rot: 180 }), f('gym.bench', 24.6, 7.0), f('wc.accessible', 29.6, 12.1, { rot: 180 }), f('plant', 30.6, 0.4),
    // music and dance
    against(R3.music, 'W', 'mirrorwall', 2.0, { w: 8.0 }), f('barre', 41.1, 2.4, { rot: 270, w: 7.0 }), f('piano.grand', 54.6, 1.6), f('stage', 50.4, 8.6, { w: 6.6, d: 4.4 }),
    array(f('chair', 44.0, 12.6), { nx: 6, dx: 0.9 }), f('piano.digital', 55.6, 6.0, { rot: 90 }),
    // winter lounge and massage rooms
    against(R3.winter, 'E', 'fireplace', 3.0), f('sofa.3', 66.6, 8.4), f('armchair', 69.6, 10.4, { rot: 110 }), f('armchair', 65.6, 10.2, { rot: 250 }), f('table.coffee', 67.2, 10.0), f('table.round', 58.6, 8.6), f('table.cafe', 59.4, 12.0), f('bookshelf', 57.65, 11.4, { rot: 270, w: 2.4 }),
    f('massage', 60.6, 1.6), f('basin', 57.66, 5.4, { rot: 270 }), f('chair', 63.6, 0.6), f('massage', 67.8, 1.6), f('basin', 71.5, 5.4, { rot: 90 }), f('chair', 65.2, 0.6),
    // cloister seats against this wing
    f('bench', 18.6, 14.5), f('bench', 27.6, 14.5), f('bench', 48.6, 14.5), f('bench', 58.4, 14.5), f('bench', 66.4, 14.5),
  ],
  notes: [note('Nursery door', [8.4, 1.2])],
});
const GC = [0, 1, 2, 3].map(groundCore);
// the four gardens, in the frame of the wing each lies in front of
const GARDEN = rect(36, 18, 32.4, 14.4);
const fernPoly = [[36, 18], [68.4, 18], [68.4, 30.9], [48.9, 30.9], [48.9, 32.4], [36, 32.4]];
const longPoly = [[P0, P0], [37.2, P0], [37.2, 38.4], [50.4, 38.4], [50.4, P0], [P1, P0], [P1, P1], [P0, P1]];
const ground = floor({
  id: 'ground', name: 'Ground floor: the shared house', levels: 0, height: 4.8,
  acoustic: 'The ground storey is 4.8 m high and carries the homes on a 0.6 m transfer floor with a floating screed and a suspended ceiling (the acoustic floor drawn in the section); the Street Room, workshop and music room, the three loudest rooms, have no bedroom over them at all',
  description: 'Three zones. Public by day, on the square: repair café, café, the Street Room and the shop, each with its own street door. For residents and their guests: a glazed cloister with a room for every hour of the day, four gardens between glazed links, and in the middle of the court the Long Table, 14.4 m from each cloister door. Home: four landings, each with a bed lift, a stair and its own 1.5 m door to the outside.',
  spaces: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'spaces'),
    space('longtable', 'restaurant', longPoly, { name: 'The Long Table', occupancy: 120, note: 'Dining room in the middle of the gardens: a laid place for every resident, lunch for the street by the café door', host: 'The cooks’ rota: residents who like to cook, with robots at the sinks' }),
    space('pavk', 'sharedkitchen', rect(42, P0, 8.4, 6), { name: 'Kitchen', note: 'Supplied by the robot way, never through the dining room' }),
    space('pavwc', 'toilets', rect(37.2, P0, 4.8, 6), { name: 'Toilets', label: 'WCs' }),
    space('way', 'coveredwalk', rect(48.9, 30.9, 19.5, 1.5), { name: 'Robot way', note: 'Goods to the kitchen under a glass canopy', label: 'Robot way' }),
    space('ferns', 'garden', fernPoly, { name: 'Fern court', planting: 0.35, note: 'The shady quarter: tree ferns, moss, a rill; cool in August. Open to café guests by day' }),
    W(1, space('morning', 'garden', GARDEN, { name: 'Morning garden', planting: 0.3, note: 'Tai chi lawn, a pergola, breakfast tables outside the Long Table' })),
    W(2, space('memory', 'garden', GARDEN, { name: 'Memory garden', planting: 0.3, sunny: true, host: 'The care suite', note: 'The sunniest quarter, and secure: one door, opposite the care suite, and one looped path with a landmark at each turn' })),
    W(3, space('orchard', 'garden', GARDEN, { name: 'Orchard and kitchen garden', planting: 0.3, host: 'The growers', note: 'Beds at standing and seated height at the bright end by the link; plums, cobnuts and morello cherries where the wing shades them; a swing for grandchildren' })),
  ],
  doors: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'doors'),
    door('pavk', 'longtable', { kind: 'opening', w: 2.0, at: [48.2, 38.4] }), door('pavk', 'way', { kind: 'sliding', w: 1.2, at: [49.65, P0] }), door('pavwc', 'longtable', { w: 1.0, at: [39.6, 38.4], into: 'pavwc' }),
    door('cl-sw', 'way', { kind: 'sliding', w: 1.2, at: [68.4, 31.65] }),
    // garden doors off the cloister: one beside every link, 4 m from the landing door
    door('cl-se', 'ferns', { kind: 'glazed', w: 2.4, at: [38.6, 18] }), door('cl-sw', 'ferns', { kind: 'glazed', w: 1.8, at: [68.4, 24.0] }),
    door('cl-sw', 'morning', { kind: 'glazed', w: 2.4, at: rp([38.6, 18], 1) }), door('cl-nw', 'morning', { kind: 'glazed', w: 1.8, at: rp([68.4, 24.0], 1) }),
    door('cl-nw', 'memory', { kind: 'glazed', w: 1.8, at: rp([49.8, 18], 2) }),
    door('cl-ne', 'orchard', { kind: 'glazed', w: 2.4, at: rp([38.6, 18], 3) }), door('cl-se', 'orchard', { kind: 'glazed', w: 2.4, at: rp([68.4, 24.0], 3) }),
    door('longtable', 'orchard', { kind: 'glazed', w: 2.4, at: [P0, 44.0] }), door('longtable', 'morning', { kind: 'glazed', w: 2.4, at: [P1, 45.0] }),
  ],
  windows: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'windows'),
    win('longtable', 'W', { w: 4.0, at: [P0, 39.0] }), win('longtable', 'W', { w: 3.0, at: [P0, 48.4] }), win('longtable', 'E', { w: 4.0, at: [P1, 40.0] }), win('longtable', 'E', { w: 4.0, at: [P1, 50.6] }),
    win('longtable', 'S', { w: 4.8, at: [36.6, P1] }), win('longtable', 'S', { w: 4.8, at: [42.6, P1] }), win('longtable', 'S', { w: 3.0, at: [48.2, P1] }), win('pavk', 'N', { w: 3.0, at: [45.0, P0] }),
  ],
  furniture: [
    ...merge([...GC, wingSE, wingSW, wingNW, wingNE], 'furniture'),
    // the Long Table: two long tables, round tables, tables for four, a fire, a piano
    f('table.refectory', 34.0, 42.2), f('table.refectory', 34.0, 46.4), f('table.round', 44.0, 40.6), f('table.round', 47.6, 40.6), f('table.round', 44.0, 44.6), f('table.round', 47.6, 44.6),
    f('table.rest4', 51.4, 39.0), f('table.rest4', 51.4, 48.6), f('table.rest4', 36.6, 50.8), f('table.rest4', 40.2, 50.8), f('table.rest4', 43.8, 50.8), f('table.rest4', 47.4, 50.8),
    f('hearth', 45.05, 53.2, { rot: 180, w: 1.6 }), f('piano.digital', 35.0, 39.0), f('plant', 33.0, 40.0), f('plant', 53.2, 37.0), f('kitchen.pass', 43.0, 38.5), f('robot.dock', 53.1, 43.0, { rot: 90 }),
    // kitchen
    against(rect(42, P0, 8.4, 6), 'N', 'counter', 2.5, { w: 3.4 }), against(rect(42, P0, 8.4, 6), 'N', 'range', 0.3), against(rect(42, P0, 8.4, 6), 'N', 'range', 1.4), against(rect(42, P0, 8.4, 6), 'N', 'sink', 3.0),
    against(rect(42, P0, 8.4, 6), 'W', 'fridge', 1.4), against(rect(42, P0, 8.4, 6), 'W', 'fridge', 2.2), f('island', 44.6, 35.2, { w: 3.0, d: 1.2 }), f('robot.dock', 49.5, 37.6, { rot: 90 }),
    f('wc.accessible', 37.3, 32.5), f('wc.row', 40.1, 32.5, { w: 1.8 }), f('basin.double', 41.4, 36.2, { rot: 90 }),
    f('robot', 60.0, 31.4),
    // fern court
    f('tree.small', 40.0, 21.0), f('tree.small', 46.0, 24.0), f('tree.small', 53.0, 20.6), f('tree.small', 60.0, 24.6), f('tree.small', 65.0, 20.4), f('water.play', 48.0, 19.6, { w: 3.0, d: 1.4 }),
    f('bench.park', 42.6, 27.0), f('bench.park', 56.0, 27.6), f('table.cafe', 38.4, 28.6), f('table.cafe', 40.2, 28.6), f('path', 37.0, 22.6, { w: 30.0, d: 1.5 }), f('hedge', 49.4, 30.1, { w: 18.4 }),
    // morning garden
    ...W(1, [f('lawn', 38.0, 20.0, { w: 12.0, d: 8.0 }), f('pergola', 53.0, 19.6, { w: 6.0, d: 4.0 }), f('table.long', 54.2, 20.6), f('bench.park', 40.0, 30.6, { rot: 180 }), f('bench.park', 50.0, 30.6, { rot: 180 }), f('tree.small', 62.0, 21.0), f('tree.small', 65.0, 27.0),
      f('table.cafe', 44.0, 29.4), f('table.cafe', 46.0, 29.4), f('fountain', 60.0, 26.0, { w: 1.6, d: 1.6 }), f('path', 37.0, 28.2, { w: 30.0, d: 1.5 })]),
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
    note('RESIDENTS AND GUESTS', [43.2, 16.2]), note('HOME', [33.2, 12.6]), note('One door: secure', [36.6, 67.2]), note('Laid places', [38.0, 45.6]),
    note('Seated-height beds', [22.6, 41.6]),
  ],
});

// ---------------------------------------------------------------- roof: guest house, sky bath, glasshouse, games room, growing beds
const guestSuite = (i) => ({ at: [40.8 + 7.2 * i, 0] });
const RL = [0, 1, 2, 3].map((k) => {
  const id = WID[k], L = landing(k, 'All four lifts come up to the roof');
  return turn(k, {
    spaces: L.spaces,
    doors: [...L.doors, door(`lobby-${id}`, 'roofwalk', { kind: 'double', w: 1.8, at: [34.2, 14.4], into: 'roofwalk' })],
    furniture: [
      L.furniture,
      // the roof walk in front of this wing: pergola bays, seats facing the view
      array(f('pergola', 19.0, 14.6, { w: 6.0, d: 3.2 }), { nx: 4, dx: 12.0 }), f('bench.park', 21.0, 14.6), f('bench.park', 40.4, 14.6), f('bench.park', 52.0, 14.6), f('bench.park', 63.0, 14.6),
      f('planter', 26.0, 17.3, { rot: 180 }), f('planter', 46.0, 17.3, { rot: 180 }), f('planter', 58.0, 17.3, { rot: 180 }),
    ],
  });
});
const TOP = [[31.2, 0], [40.8, 0], [40.8, 5.4], [35.7, 5.4], [35.7, 7.2], [31.2, 7.2]];
const roofSE = turn(0, {
  spaces: [
    space('breakfast', 'lounge', TOP, { name: 'Guests’ breakfast room', occupancy: 12, note: 'Family staying over wake up to the roof garden and the square below' }),
    space('guestway', 'corridor', rect(35.7, 5.4, 33.9, 1.8), { name: 'Guest corridor', label: false }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      space(`guest-${i + 1}`, 'guestsuite', [[x, 0], [x + 7.2, 0], [x + 7.2, 2.6], [x + 4.8, 2.6], [x + 4.8, 5.4], [x, 5.4]], { name: `Guest room ${i + 1}`, label: `Guest ${i + 1}`, accessible: true, note: i === 0 ? 'Four rooms for family, each with its own step-free wet room; a cot in the cupboard' : null }),
      space(`guestwet-${i + 1}`, 'bath', rect(x + 4.8, 2.6, 2.4, 2.8), { name: 'Wet room', label: false, accessible: true }),
    ]; }),
    space('familyroom', 'lounge', rect(40.8, 7.2, 12, 7.2), { name: 'Family room', occupancy: 16, note: 'A long table for a birthday, a play corner, a door to the roof garden' }),
    space('guestgarden', 'roofgarden', rect(0, 0, 31.2, 14.4), { name: 'Guests’ garden and meadow', planting: 0.5, sunny: true, note: 'South-east sun; wild until August, hives at the far end' }),
    space('teagarden', 'roofgarden', [[52.8, 7.2], [69.6, 7.2], [69.6, 0], [72, 0], [72, 14.4], [52.8, 14.4]], { name: 'Tea garden', planting: 0.4, note: 'A fire pit, loungers' }),
  ],
  doors: [
    door('lobby-se', 'guestway', { kind: 'double', w: 1.2, at: [36.6, 7.2], into: 'guestway' }), door('breakfast', 'guestway', { kind: 'opening', w: 1.5, at: [38.6, 5.4] }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      door('guestway', `guest-${i + 1}`, { w: 0.95, at: [x + 1.2, 5.4], into: `guest-${i + 1}`, hinge: 'end' }), door(`guest-${i + 1}`, `guestwet-${i + 1}`, { kind: 'sliding', w: 0.95, at: [x + 4.8, 4.1] })]; }),
    door('guestway', 'familyroom', { kind: 'double', w: 1.6, at: [46.8, 7.2], into: 'familyroom' }), door('familyroom', 'teagarden', { kind: 'glazed', w: 2.4, at: [52.8, 10.8] }),
    door('guestway', 'teagarden', { kind: 'glazed', w: 1.2, at: [69.6, 6.3] }),
  ],
  windows: [
    win('breakfast', 'N', { full: true }), ...[0, 1, 2, 3].map((i) => win(`guest-${i + 1}`, 'N', { w: 2.4, at: [40.8 + 7.2 * i + 2.4, 0] })), win('familyroom', 'S', { w: 6.0 }), win('guestway', 'S', { w: 6.0, at: [60.0, 7.2] }),
  ],
  furniture: [
    f('table.dining8', 32.2, 1.0), f('counter', 36.6, 0.1, { w: 3.6 }), f('sink', 37.0, 0.1), f('sofa.2', 38.6, 3.2, { rot: 90 }),
    ...[0, 1, 2, 3].flatMap((i) => { const x = 40.8 + 7.2 * i; return [
      f('bed.double', x + 0.1, 0.9, { rot: 270 }), f('bedside', x + 0.1, 0.3, { rot: 270 }), f('wardrobe', x + 5.2, 0.05, { w: 1.8 }), f('armchair', x + 3.2, 2.9, { rot: 200 }), f('bed.cot', x + 3.6, 0.2),
      f('wc', x + 6.5, 3.0, { rot: 90 }), f('basin', x + 4.9, 2.66), f('shower.level', x + 5.9, 4.1), f('turn', x + 4.9, 3.75), f('grab.rail', x + 6.4, 3.5), f('call.point', x + 5.0, 5.3, { rot: 180 }),
    ]; }),
    f('table.long', 42.0, 8.4, { w: 4.8 }), f('playmat', 48.0, 11.6), f('toybox', 51.6, 12.8, { rot: 90 }), f('sofa.2', 42.0, 12.6, { rot: 180 }), f('bench', 66.0, 5.45), f('bench', 44.4, 5.45),
    f('firepit', 58.0, 9.6), f('bench.park', 56.0, 12.4, { rot: 180 }), f('lounger', 62.0, 9.0), f('lounger', 63.4, 9.0), f('tree.small', 66.0, 10.6),
    f('tree', 22.0, 4.6), f('tree.small', 12.0, 8.8), f('tree.small', 6.0, 3.0), f('bench.park', 24.6, 11.6, { rot: 180 }), f('beehive', 1.2, 1.2), f('beehive', 2.2, 1.2), f('beehive', 3.2, 1.2), f('lawn', 9.0, 5.0, { w: 8.0, d: 6.0 }), f('bench.park', 4.0, 11.0, { rot: 180 }),
  ],
  notes: [note('Step-free en-suites', [55.2, 4.6])],
});
const roofSW = turn(1, {
  spaces: [
    space('glass', 'growing', CONS, { name: 'Glasshouse', note: 'Tomatoes, and the lemons in winter', host: 'The growers' }),
    space('potting', 'growing', rect(40.8, 0, 7.2, 7.2), { name: 'Potting shed and seed library', note: 'Benches at two heights' }),
    space('beds', 'roofgarden', rect(0, 0, 31.2, 14.4), { name: 'Growing roof', planting: 0.4, sunny: true, note: 'South-west sun all afternoon: raised beds, half at seated height; rain tanks' }),
    space('beds2', 'roofgarden', [[48, 0], [72, 0], [72, 14.4], [40.8, 14.4], [40.8, 7.2], [48, 7.2]], { name: 'Orchard roof', planting: 0.5, sunny: true, note: 'Dwarf fruit in tubs, a long table under the pergola' }),
  ],
  doors: [
    door('glass', 'lobby-sw', { kind: 'glazed', w: 1.2, at: [36.6, 7.2] }), door('glass', 'potting', { kind: 'sliding', w: 1.2, at: [40.8, 3.6] }), door('potting', 'beds2', { kind: 'glazed', w: 1.2, at: [48, 3.6] }), door('glass', 'beds', { kind: 'glazed', w: 1.2, at: [31.2, 3.6] }),
  ],
  windows: [win('glass', 'N', { full: true }), win('potting', 'N', { w: 3.6 }), win('potting', 'S', { w: 3.0 })],
  furniture: [
    array(f('herbbed.high', 32.0, 0.6), { nx: 3, dx: 2.4 }), f('planter', 32.0, 4.2, { w: 2.4 }), f('tree.small', 38.6, 0.6), f('bench', 32.4, 6.7, { rot: 180 }),
    f('workbench', 41.4, 0.1, { w: 3.0 }), f('shelves', 47.5, 4.6, { rot: 90, w: 2.4 }), f('toolwall', 41.0, 6.95, { rot: 180, w: 2.4 }), f('sink.utility', 45.2, 0.1),
    array(f('growbed.standing', 2.4, 1.6), { nx: 9, dx: 2.8 }), array(f('growbed.seated', 2.4, 5.4), { nx: 8, dx: 3.2 }), array(f('growbed.standing', 2.4, 9.8), { nx: 9, dx: 2.8 }), f('raintank', 28.4, 5.6), f('compost', 29.0, 12.6),
    f('pergola', 54.0, 3.0, { w: 6.0, d: 4.2 }), f('table.long', 55.2, 4.2), array(f('tree.small', 50.0, 9.6), { nx: 5, dx: 4.0 }), f('bench.park', 64.0, 3.0), f('greenhouse', 66.6, 8.0),
  ],
});
const roofNW = turn(2, {
  spaces: [
    space('skyrobe', 'changing', CONS, { name: 'Sky bath: robe room', accessible: true, note: 'For the top floors and for sunsets: lockers, a level shower, an accessible WC' }),
    space('skybath', 'spa', rect(40.8, 0, 14.4, 7.2), { name: 'Sky bath', occupancy: 12, note: 'A hot pool at the window, a small sauna; the evening sun comes straight in', host: 'The bath keepers' }),
    space('skydeck', 'roofgarden', rect(55.2, 0, 16.8, 14.4), { name: 'Sky bath deck', planting: 0.2, note: 'An outdoor tub and a cold shower, loungers for the evening sun' }),
    space('pv-nw', 'pv', rect(0, 0, 31.2, 14.4), { name: 'Solar roof', planting: false }),
    space('meadow-nw', 'roofgarden', rect(40.8, 7.2, 14.4, 7.2), { name: 'Sedum roof', planting: 0.8, label: false }),
  ],
  doors: [
    door('skyrobe', 'lobby-nw', { kind: 'sliding', w: 1.2, at: [36.6, 7.2] }), door('skyrobe', 'skybath', { kind: 'sliding', w: 1.2, at: [40.8, 3.6] }), door('skybath', 'skydeck', { kind: 'glazed', w: 1.2, at: [55.2, 3.6] }),
  ],
  windows: [win('skyrobe', 'N', { w: 3.0, kind: 'high', at: [34.0, 0] }), win('skybath', 'N', { w: 8.0 })],
  furniture: [
    f('wc.accessible', 31.3, 0.1), f('lockers', 34.0, 0.1, { w: 3.0 }), f('bench', 34.6, 2.6), f('shower.level', 39.5, 0.1), f('stool', 40.2, 0.2), f('bench', 32.2, 6.7, { rot: 180 }), f('call.point', 38.0, 7.1, { rot: 180 }),
    f('hottub', 42.0, 1.0, { w: 3.4, d: 3.4 }), f('sauna.tier', 51.6, 0.4, { rot: 90, w: 3.0 }), f('sauna.stove', 50.4, 0.3), f('lounger', 46.6, 4.6), f('lounger', 48.0, 4.6), f('bench', 41.4, 6.7, { rot: 180 }), f('grab.rail', 45.5, 2.4, { rot: 90 }), f('call.point', 46.0, 7.1, { rot: 180 }),
    f('hottub', 58.0, 2.0), f('lounger', 62.0, 1.6), f('lounger', 63.4, 1.6), f('lounger', 64.8, 1.6), f('bench.park', 60.0, 11.6, { rot: 180 }), f('planter', 56.0, 13.4, { w: 3.0 }), f('tree.small', 68.0, 8.6),
    array(f('pv', 1.4, 1.2), { nx: 18, ny: 5, dx: 1.6, dy: 2.6 }),
  ],
});
const roofNE = turn(3, {
  spaces: [
    space('games', 'lounge', CONS, { name: 'Games room', occupancy: 16, loud: 2, note: 'Table tennis and billiards, up here where nobody sleeps underneath' }),
    space('pv-ne', 'pv', rect(0, 0, 31.2, 14.4), { name: 'Solar roof', planting: false }),
    space('meadow-ne', 'roofgarden', rect(40.8, 0, 31.2, 14.4), { name: 'Meadow roof', planting: 0.7, note: 'Morning sun; a telescope pad, swift boxes on the parapet' }),
  ],
  doors: [door('games', 'lobby-ne', { kind: 'double', w: 1.2, at: [36.6, 7.2], into: 'games' }), door('games', 'meadow-ne', { kind: 'glazed', w: 1.2, at: [40.8, 3.6] })],
  windows: [win('games', 'N', { full: true })],
  furniture: [
    f('pingpong', 32.4, 1.6), f('pooltable', 36.4, 1.4), f('bench', 31.6, 6.7, { rot: 180 }), f('bench', 38.6, 6.7, { rot: 180 }),
    f('lawn', 44.0, 2.0, { w: 14.0, d: 8.0 }), f('bench.park', 48.0, 11.6, { rot: 180 }), f('bench.park', 62.0, 11.6, { rot: 180 }), f('tree.small', 66.0, 3.0), f('pergola', 58.0, 2.0, { w: 4.8, d: 3.6 }),
    array(f('pv', 1.4, 1.2), { nx: 18, ny: 5, dx: 1.6, dy: 2.6 }),
  ],
});
const roofParts = [...RL, roofSE, roofSW, roofNW, roofNE];
const roof = floor({
  id: 'roof', name: 'Roof: guest house, sky bath and gardens', levels: 5, height: 3.6, roof: true,
  description: 'All four lifts come up to the roof and open onto a pergola walk the whole way round. On the sunny south-east side four step-free guest rooms for family, with a breakfast room and a family room; on the south-west the glasshouse, potting shed and growing beds; on the north-west a small sky bath for the evening sun; on the north-east the games room and a meadow. Solar roofs over the two northern corners.',
  spaces: [
    ...merge(roofParts, 'spaces'),
    space('roofwalk', 'roofgarden', [0, 1, 2, 3].map((k) => W(k, { shape: RING }).shape), { name: 'Roof walk', planting: 0.25, sunny: true, note: 'A pergola loop of 216 m in the sun, a seat every 12 m, a door from every lift' }),
    space('courtvoid', 'void', rect(18, 18, 50.4, 50.4), { name: 'Open to the gardens', label: false }),
  ],
  doors: merge(roofParts, 'doors'),
  windows: merge(roofParts, 'windows'),
  furniture: merge(roofParts, 'furniture'),
  notes: [...merge(roofParts, 'notes'), note('Open to the gardens and the bath house roof below', [43.2, 43.2])],
});

// ---------------------------------------------------------------- six walks through the house
// Every distance in a caption is measured here from the points the route is drawn through, so the words cannot drift from the plan.
/** A leg: from the previous stop along `pts` (the last point is the stop). text may be a function of the leg's length in metres. */
const leg = (fl, time, pts, text) => stop(pts[pts.length - 1], typeof text === 'function' ? text(metres(pts)) : text, { floor: fl, time, via: pts.slice(1, -1) });
const T = (k, pts) => pts.map((q) => rp(q, k));
const LIFTPT = [34.5, 11.2], LOBBYDOOR = [34.2, 14.4];
// 1. a morning swim from the door the validator finds farthest from the bath: C west corner, fourth floor
const swimHome = T(2, [[16.2, 14.8], [16.2, 16.2], [34.2, 16.2], LOBBYDOOR, [34.4, 12.6], LIFTPT]);
const swimBridge = T(2, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 18], [34.2, 25.2]]);
const swimRobe = T(2, [[34.2, 25.2], [34.2, 32.4], [34.6, 34.8]]);
const swimPool = [rp([34.6, 34.8], 2), [51.3, 48.6], [51.8, 47.4], [51.9, 40.3], [50.2, 40.3]];
const swimHot = [[50.2, 40.3], [51.9, 40.3], [51.9, 38.8], [45.0, 38.8], [45.0, 37.8], [45.4, 36.2]];
const swimBack = [[45.4, 36.2], [45.0, 37.8], [51.6, 38.6], [51.8, 47.4], [51.3, 48.6], rp([34.6, 34.8], 2)];
const swimLift = [rp([34.6, 34.8], 2), ...T(2, [[34.2, 32.4], [34.2, 18], LOBBYDOOR, [34.4, 12.6], LIFTPT])];
const swimTable = [...T(2, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 18], [34.2, 32.4]]), [50.6, 51.6]];
// 2. on wheels: bed, garden, dinner, from A south-east on the second floor
const whBed = [[60.6, 3.4], [59.0, 5.0], [58.4, 6.0], [58.0, 7.2], [50.8, 7.4], [50.8, 8.4], [50.8, 14.0]];
const whLift = [[50.8, 14.0], [50.8, 16.0], [34.2, 16.0], LOBBYDOOR, [34.4, 12.6], LIFTPT];
const whGarden = [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.0, 16.2], [24.0, 16.4], [24.0, 18.0], [21.4, 22.0], [21.4, 38.6]];
const whDinner = [[21.4, 38.6], [21.4, 44.0], [32.4, 44.0], [33.2, 44.6]];
const whHome = [[33.2, 44.6], [33.2, 33.4], [34.2, 32.4], [34.2, 18], LOBBYDOOR, [34.4, 12.6], LIFTPT];
// 3. a widower drawn out of his flat: B north-east, third floor; the floor's post room is by the south-east landing
const wdDoor = rp([50.8, 14.9], 3);
const wdPost = [wdDoor, [16.2, 35.6], [16.2, 16.2], [34.2, 16.2], LOBBYDOOR, [36.2, 13.0], [36.6, 7.2], [35.0, 4.4]];
const wdLift = [[35.0, 4.4], [36.6, 7.2], [36.2, 12.4], LIFTPT];
const wdRepair = [LIFTPT, [34.4, 12.6], LOBBYDOOR, [33.6, 16.2], [15.6, 16.2], [15.6, 14.4], [10.0, 9.4]];
const wdLunch = [[10.0, 9.4], [15.6, 14.4], [15.6, 16.2], [34.2, 16.4], [34.2, 32.4], [36.4, 41.2]];
const wdHome = [[36.4, 41.2], [34.2, 32.4], [34.2, 18], LOBBYDOOR, [34.4, 12.6], LIFTPT];
const wdBack = [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 16.2], [16.2, 16.2], [16.2, 30.0], rp([54.6, 13.0], 3)];
// 4. a granddaughter's wet Sunday: everything under a roof
const suIn = [[36.9, -3.0], [36.9, 0], [36.9, 6.0], [36.6, 7.2], [36.4, 12.8], LOBBYDOOR, [34.2, 16.0]];
const suCafe = [[34.2, 16.0], [24.0, 16.0], [24.0, 14.4], [26.8, 10.4]];
const suBake = [[26.8, 10.4], [24.0, 14.4], [24.0, 16.2], [70.2, 16.2], [72.0, 15.6], [78.0, 10.0]];
const suSwimLift = [[78.0, 10.0], [72.0, 15.6], [70.2, 16.2], [70.2, 34.2], rp(LOBBYDOOR, 1), rp([34.4, 12.6], 1), rp(LIFTPT, 1)];
const suSwim = [rp(LIFTPT, 1), rp([34.4, 12.6], 1), rp(LOBBYDOOR, 1), rp([34.2, 18], 1), rp([34.2, 32.4], 1), [51.3, 37.8], [51.6, 40.2]];
const suRoofLift = [[51.6, 40.2], [51.3, 37.8], [51.6, 35.0], rp([34.2, 32.4], 1), rp([34.2, 18], 1), [70.2, 34.2], [70.2, 16.2], [34.2, 16.2], LOBBYDOOR, [34.4, 12.6], LIFTPT];
const suGuest = [LIFTPT, [36.2, 12.4], [36.6, 7.2], [36.8, 6.3], [49.2, 6.3], [49.2, 5.4], [50.6, 3.4]];
// 5. paramedics to a bedside: C south corner, third floor, from the lane
const paIn = T(1, [[36.9, -2.0], [36.9, 0], [36.9, 6.0], [36.6, 7.2], [36.2, 11.6], LIFTPT]);
const paDoor = T(1, [LIFTPT, [34.4, 12.6], LOBBYDOOR, [34.2, 16.0], [16.2, 16.0], [16.2, 14.4]]);
const paBed = T(1, [[16.2, 14.4], [16.2, 8.4], [14.4, 7.2], [6.0, 7.2], [5.0, 6.6], [5.0, 6.0], [4.6, 4.6]]);
const routes = [
  route('swim', 'A morning swim from the farthest home', [
    stop(swimHome[0], 'Fourth floor, C west corner: the front door farthest from the bath. Dressing gown, slippers, no coat: the whole way is roofed', { floor: 'home', time: '07:00' }),
    leg('home', '07:02', swimHome, (d) => `${d} m along the gallery to the north-west lift, past her own kitchen window, the suite’s window and two benches`),
    leg('home1', '07:03', swimBridge, (d) => `Out at the first floor and onto the glass bridge, ${d} m from the lift; a bench halfway across, treetops either side`),
    leg('home1', '07:05', swimRobe, (d) => `The north-west robe room, ${d} m on: her own locker, a curtained cubicle, a level shower`),
    leg('home1', '07:12', swimPool, (d) => `${d} m to the head of the ramp and down into 32 °C water. Twenty lengths`),
    leg('home1', '07:45', swimHot, 'Hot pool, then thirty brave seconds in the cold one'),
    leg('home1', '08:05', swimBack, 'Dressed'),
    leg('home1', '08:10', swimLift, 'Back over the bridge to the lift'),
    leg('ground', '08:15', swimTable, (d) => `Down one floor: ${d} m from the lift through the cloister and the glazed link to breakfast at the Long Table, directly under the pool`),
  ]),
  route('wheels', 'On wheels: from bed to the garden to dinner', [
    stop(whBed[0], 'Second floor, A south-east. Out of bed on the side the chair is parked: 2.1 m clear', { floor: 'home', time: '09:30' }),
    leg('home', '09:50', whBed, (d) => `${d} m from the bed to the front door: a 0.95 m bedroom door, a hall with a rail, no threshold anywhere`),
    leg('home', '09:52', whLift, (d) => `${d} m along the gallery, past his own kitchen window, to the south-east bed lift: 1.8 × 2.7 m inside, so the chair turns`),
    leg('ground', '10:00', whGarden, (d) => `${d} m from the lift: fob door, cloister, garden door, and along the orchard path to the seated-height beds, where knees go under`),
    leg('ground', '12:30', whDinner, (d) => `${d} m through the garden door of the Long Table to his laid place`),
    leg('ground', '13:40', whHome, (d) => `Home by the glazed link: ${d} m from the table to the lift, a bench halfway that he does not need`),
  ]),
  route('widower', 'A widower drawn out of his flat', [
    stop(wdDoor, 'Third floor, B north-east. Pieter, eighth month alone. He would stay in; but the paper is in the post room, and by eleven the landing host will knock', { floor: 'home', time: '09:30' }),
    leg('home', '09:40', wdPost, (d) => `${d} m round the gallery to the Camellia house, the third floor’s post room, past the kitchen window of C east corner: Mieke waves him in for coffee tomorrow`),
    leg('home', '10:00', wdLift, 'Paper under his arm, to the south-east lift next door'),
    leg('ground', '10:05', wdRepair, (d) => `${d} m to the repair café: he does the radios; two ten-year-olds from the school hold the torch`),
    leg('ground', '12:30', wdLunch, (d) => `${d} m by cloister and link to the Long Table. A place is laid with his name on it whether or not he comes; an empty one is noticed`),
    leg('ground', '13:30', wdHome, 'Back through the link to the lift'),
    leg('home', '13:40', wdBack, (d) => `${d} m home, and the afternoon on his porch on the gallery, in the sun, where everyone on the floor’s walk passes`),
  ]),
  route('sunday', 'A granddaughter’s wet Sunday', [
    stop(suIn[0], 'Off the bus on the square, in the rain', { floor: 'ground', time: '10:00' }),
    leg('ground', '10:02', suIn, (d) => `${d} m: residents’ door, the landing, the fob door into the cloister. Dry from here on`),
    leg('ground', '10:05', suCafe, 'Hot chocolate in the café; Grandpa is at the corner table'),
    leg('ground', '11:00', suBake, (d) => `${d} m round the cloister to the teaching kitchen: baking with Grandma at a seated-height station`),
    leg('ground', '14:00', suSwimLift, 'Buns in a tin, to the south-west lift'),
    leg('home1', '14:10', suSwim, (d) => `Family swim, two till four on Sundays: ${d} m over the bridge and through the south-west robe room to the warm pool`),
    leg('home1', '16:00', suRoofLift, 'Back over the bridge and round the first-floor gallery to Grandma’s lift'),
    leg('roof', '16:10', suGuest, (d) => `Up to the roof: ${d} m from the lift to guest room 2, with its own wet room and a cot for her brother. Sleepover`),
  ]),
  route('paramedics', 'Paramedics to a bedside', [
    stop(paIn[0], 'A call point pressed in the bedroom of C south corner, third floor. The night robot is at the bedside in a minute and opens the doors; the ambulance stops on the lane at the south-west door', { floor: 'ground', time: '03:10' }),
    leg('ground', '03:11', paIn, (d) => `${d} m from the kerb to the bed lift: a 1.5 m outside door, the door hall, the landing. The car takes the stretcher and the crew`),
    leg('home', '03:12', paDoor, (d) => `Third floor: ${d} m from the lift along the gallery to the front door, which the robot has opened`),
    leg('home', '03:13', paBed, (d) => `${d} m inside: entry, crossing, hall, garden hall, bedroom door (0.95 m), 2.1 m clear beside the bed. The same way out, and down`),
  ]),
];

// ---------------------------------------------------------------- the building
const GRIDLINES = [0, 6, 8.4, 14.4, 18, 31.2, 40.8, 45.6, 55.2, 68.4, 72, 78, 80.4, 86.4];
export default building({
  id: 'elder', name: 'The Garden house', phase: 'Older',
  tagline: 'Thirty-two step-free homes round a garden court, with a dining room in the middle of the gardens, a bath house above it reached by glass bridges, and a ground floor the street shares.',
  description: 'Homes for the last third of life, built so that nobody has to leave when their needs change. Each household has 418 m² on one level: a loggia or a porch, a winter garden, a wet room off the bedroom with the WC in sight of the pillow, a workshop or studio, and a kitchen window by the lift. The four lifts stand in the middle of the four wings, so the Long Table, the bath house and a garden are each within 60 m of every front door, under cover, with a seat every dozen metres. Robots clean, carry, wash up and watch at night; people cook, mend, garden and sit with each other because they choose to.',
  household: 2, residents: 72, storeys: 6, north: 225, latitude: 40.7, minOutdoorDepth: 2.4, sprinklered: true,
  sections: [{ id: 'court', name: 'Through the court: bath house over the Long Table', y: 43.2 }, { id: 'wing', name: 'Through the south-east landing and the link', x: 34.2 }],
  plate: rect(0, 0, S, S),
  grid: { x: GRIDLINES, y: GRIDLINES, column: 0.4, columns: 'walls' },
  cores,
  units: { A, B, C },
  floors: [ground, home1, home, roof],
  destinations: [
    { id: 'dining', name: 'Dinner at the Long Table', floor: 'ground', space: 'longtable', max: 60 },
    { id: 'bath', name: 'The bath house (warm pool)', floor: 'home1', space: 'pool', max: 60 },
    { id: 'garden', name: 'A garden (the roof walk)', floor: 'roof', space: 'roofwalk', max: 60 },
  ],
  outdoor: [
    space('square', 'court', rect(0, -9.6, S, 9.6), { name: 'The square', sunny: true, note: 'On the sunny south-east side: café terrace, the bus stop, the school gate opposite', planting: 0.3 }),
    space('lane', 'court', rect(S, -9.6, 7.2, S + 9.6), { name: 'School lane', note: 'Goods in at ten; the school door of the workshop', planting: 0.2 }),
    space('evening', 'garden', rect(0, S, S, 9.6), { name: 'Evening garden', note: 'The care rooms and the clinic look onto it; light on summer evenings', planting: 0.5 }),
    space('nurserygarden', 'garden', rect(-7.2, 0, 7.2, S), { name: 'Nursery garden', note: 'The children’s corner opens onto it', planting: 0.5 }),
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
