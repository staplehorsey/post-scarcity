// The Sun Crescent: homes for 120 young people living alone, as a south-facing faceted arc of through homes with skip-stop decks.
// Building `crescent`. Rationale: docs/homes/crescent.md. Massing: docs/homes/massing-study.md, form D ("Sun Crescent"); the plate
// coordinates of the brief are reproduced below with one change of size (bars of 30 x 16.8 m with the terrace inside the outline).
//
// FORM. Six bars of 30 x 16.8 m stand tangent to a circle of 110 m radius (through their centres), concave side to the south, in three
// segments of two. In a segment the bars touch at their inner (south) corners and open 4.9 m on the north: a JOINT, which holds the wet
// risers. Between segments is a GAP, 9.6 m wide at the inner face: its north half is a core (stair, two passenger lifts, a goods and
// robot lift, toilets, a robot dock, a through-passage); its south half is open on home floors and a room on the shared floors.
// An END STAIR with an evacuation lift closes each end. Every bar is one home a floor: 30 m of north wall and 30 m of south wall,
// 87% of the floor within 6 m of a window, the long south face looking 132 to 228 degrees: every terrace in the sun.
//
// STACK, 29 levels (0 to 28). 0 to 2: the podium of open rooms (street, water, warmth). Then five neighbourhoods of 24 homes, five
// levels each, base b = 3, 8, 13, 18, 23: b walk-down homes (a private flight below the deck), b+1 deck homes (step-free from the
// lifts), b+2 the CLUB FLOOR (the neighbourhood's own rooms and the open rooms it chose to host), b+3 deck homes, b+4 walk-up homes.
// Level 28: the roof glasshouse and garden. Nobody lives more than two levels from their club.
//
// COORDINATES. Metres, x east, y south, north up. Every bar is drawn in its own frame, "bar-local": x 0..30 along it, y 0..16.8 across,
// the deck side (north, outward) at y = 0, the terrace side (south, the sun) at y = 16.8. In the bars of the west half of each segment
// (c0, c2, c4) local x = 0 is the end toward the gap or end stair and x = 30 the joint; c1, c3, c5 are their mirror images (mirror 'x'),
// so in every bar the living room is at the gap end and the bedrooms at the joint. Homes are placed with place(); everything else on a
// floor is drawn in bar-local coordinates and swung into place with frame() (onBar). Gap cores are drawn in a gap frame (onGap): x across
// the gap, positive toward the end of the building, y inward from the deck line.
import {
  building, floor, unit, level, room, space, core, door, entry, open, win, f, against, kitchenRun, array, place, note, route, stop, rect,
  frame, gridFill, sightline,
} from '../schema.js';
import { VENUE_BY_ID, areaFor } from '../../data/venues-abundance.js';
import { polyArea } from '../geom.js';

// ================================================================ GEOMETRY
const L = 30, D = 16.8, R = 110, C0 = [125, 135], RAD = Math.PI / 180;
const DECK = [-3.3, -0.9]; // the access deck / club gallery: 2.4 m wide, standing 0.9 m off the north wall on brackets (a planted slot)
const STEP = (2 * Math.atan(L / 2 / (R - D / 2))) / RAD; // 16.80 degrees: the two bars of a segment touch at their inner corners
const GAP_STEP = 2 * STEP / 2 + (2 * Math.asin(4.8 / Math.hypot(R - D / 2, L / 2))) / RAD; // 22.16 degrees: 9.6 m apart at the inner corners
const BEAR = [-(STEP / 2 + GAP_STEP + STEP), -(STEP / 2 + GAP_STEP), -STEP / 2, STEP / 2, STEP / 2 + GAP_STEP, STEP / 2 + GAP_STEP + STEP];
const BARS = BEAR.map((phi, i) => {
  const n = [Math.sin(phi * RAD), -Math.cos(phi * RAD)], t = [Math.cos(phi * RAD), Math.sin(phi * RAD)];
  const C = [C0[0] + R * n[0], C0[1] + R * n[1]], m = i % 2 === 1;
  /** bar-local point to the sheet */
  const W = (x, y) => { const u = m ? L / 2 - x : x - L / 2, v = y - D / 2; return [C[0] + u * t[0] - v * n[0], C[1] + u * t[1] - v * n[1]]; };
  const corners = [W(0, 0), W(L, 0), W(L, D), W(0, D)];
  return { i, phi, C, m, W, n, t, box: [Math.min(...corners.map((p) => p[0])), Math.min(...corners.map((p) => p[1]))], fr: { at: W(0, 0), rot: phi, mirror: m ? 'x' : null } };
});
const POS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];
const POSNAME = ['west end', 'west', 'middle west', 'middle east', 'east', 'east end'];
/** Draw a group in a bar's own frame. */
const onBar = (i, items) => frame(BARS[i].fr, items);
/** A rectangle in bar-local coordinates, as a polygon on the sheet. */
const barRect = (i, x, y, w, h) => [BARS[i].W(x, y), BARS[i].W(x + w, y), BARS[i].W(x + w, y + h), BARS[i].W(x, y + h)];
// the two gaps: gap k lies between bar 2k+1 (its "b" side) and bar 2k+2 ("a"); the walls are those bars' x = 0 end walls
const GAPS = [0, 1].map((k) => {
  const b = BARS[2 * k + 1], a = BARS[2 * k + 2];
  const top = [(b.W(0, DECK[0])[0] + a.W(0, DECK[0])[0]) / 2, (b.W(0, DECK[0])[1] + a.W(0, DECK[0])[1]) / 2];
  const psi = (b.phi + a.phi) / 2;
  // x positive toward the middle of the building: east for K0, west for K1 (mirror). The goods lift is on the outer side, the passenger lifts inner
  return { k, b, a, psi, fr: { at: top, rot: psi, mirror: k === 1 ? 'x' : null }, poly: (y0, y1) => [b.W(0, y0), a.W(0, y0), a.W(0, y1), b.W(0, y1)] };
});
const onGap = (k, items) => frame(GAPS[k].fr, items);
const HALF_GAP = GAP_STEP / 2, COSB = Math.cos(HALF_GAP * RAD);
const GY = (barY) => (barY - DECK[0]) * COSB; // a depth in bar-local y, as gap-local y
const Y_LOB = GY(0), Y_BOT = GY(7.2); // the gap lobby is the deck band; the cores fill gap-local y 3.24..10.30
const HW0 = Math.hypot(BARS[1].W(0, DECK[0])[0] - BARS[2].W(0, DECK[0])[0], BARS[1].W(0, DECK[0])[1] - BARS[2].W(0, DECK[0])[1]) / 2;
const HW = (y) => HW0 - y * Math.tan(HALF_GAP * RAD); // half the width of the gap at gap-local y
// the joints: segment s, between bar 2s (a) and bar 2s+1 (b), at their x = 30 ends
const joint = (s, y0, y1) => { const a = BARS[2 * s], b = BARS[2 * s + 1]; return [a.W(L, y0), b.W(L, y0), b.W(L, y1), a.W(L, y1)]; };
// the end stairs: on bar 0 and bar 5, at their x = 0 ends (bar-local x -7.8..0)
const END = [0, 5];
const endPlate = (e) => barRect(END[e], -8.4, DECK[0], 8.4, 10.5);
const barPoly = (i) => barRect(i, 0, 0, L, D);

// ================================================================ CORES (every level; the roof is reached by all four stairs)
// gap-local layout below the lobby (y Y_LOB..Y_BOT), from the middle of the building outward:
// goods lift over the robot dock | stair | through-passage | two lifts over the toilets | riser
const G_ = {
  goods: rect(-6.4, Y_LOB, 2.4, 3.0), stair: rect(-4.0, Y_LOB, 3.2, 7.0),
  // the dock runs out to the bar's end wall, so robots can come and go into the room next door on the street floor
  dock: [[-4.0, Y_LOB + 3.0], [-HW(Y_LOB + 3.0), Y_LOB + 3.0], [-HW(Y_BOT), Y_BOT], [-4.0, Y_BOT]],
  passage: rect(-0.8, Y_LOB, 2.0, Y_BOT - Y_LOB), lifts: rect(1.2, Y_LOB, 4.4, 2.1), wcs: rect(1.2, Y_LOB + 2.1, 4.4, Y_BOT - Y_LOB - 2.1), riser: rect(5.6, Y_LOB, 1.4, 3.0),
};
const gapCores = (k) => onGap(k, [
  core(`K${k}s`, 'stair', G_.stair, { name: `Stair ${k === 0 ? 'B' : 'C'}`, lobby: true }),
  core(`K${k}p`, 'lift', G_.lifts, { name: 'Two lifts', cars: 2, car: 'large' }),
  core(`K${k}g`, 'lift', G_.goods, { name: 'Goods and robot lift', use: 'goods', through: true }),
  core(`K${k}r`, 'riser', G_.riser, { name: 'Riser' }),
]);
// the end stair, in bar-local coordinates of bar 0 / bar 5: lobby on the deck line, stair, evacuation lift, a store and a riser
const X_ = { lobby: rect(-8.4, DECK[0], 8.4, -DECK[0]), stair: rect(-8.4, 0, 3.2, 7.2), lift: rect(-5.2, 0, 2.4, 3.2), riser: rect(-5.2, 3.2, 2.4, 4.0), store: rect(-2.8, 0, 2.8, 7.2) };
const endCores = (e) => onBar(END[e], [
  core(`X${e}s`, 'stair', X_.stair, { name: `Stair ${e === 0 ? 'A' : 'D'}`, lobby: true }),
  core(`X${e}l`, 'lift', X_.lift, { name: 'Evacuation lift', cars: 1, car: 'stretcher', evac: true }),
  core(`X${e}r`, 'riser', X_.riser, { name: 'Riser' }),
]);
const CORES = [...gapCores(0), ...gapCores(1), ...endCores(0), ...endCores(1)];

export const _geometry = { BARS, GAPS, Y_LOB, Y_BOT, STEP, GAP_STEP };

// ================================================================ THE LOFTS
// Six types on two frames. All are through homes 30 m long and 14.4 m deep with a 2.4 to 4.8 m terrace on the sunny side, and all
// share one plan of bands so that like stacks over like: the LIVING VOLUME (kitchen, table, sofas: one room from the north window to the
// loggia, x 0..12, the end toward the gap), the THRESHOLD BAND (front door, hall, cloakroom WC, the type's own room, x 12..19.2) and the
// SLEEPING WING (bathrooms north, two bedrooms south onto the balcony, x 19.2..30, the end at the joint). Loud rooms are only ever in the
// first two bands, so a bedroom never has a neighbour's workshop or drum kit over or under it. Bathrooms stack on the joint risers.
//
// DECK HOMES (A Maker, B Host, D the quiet step-free loft) have their front door on the deck. Their outline is the bar less a notch of
// 3.6 x 4.8 m at x 12..15.6 by the door: that notch is the entry pod of the skip-stop home a floor below or above.
// SKIP-STOP HOMES (C Player, E Mover, F Night owl) are entered from the same deck through the pod (front door, coats, the parcel hatch,
// and a protected stair) and live a private flight down (walk-down, levels b) or up (walk-up, levels b+4). Their outline is the whole bar.
//
// Arithmetic. Deck home: 30 x 16.8 = 504.00, less the notch 17.28 = 486.72; less the loggia 9.6 x 4.5 = 43.20 and the balcony
// 10.8 x 2.4 = 25.92: 417.60 m2 (-0.11%). Skip-stop home: 504.00 less the loggia 12 x 4.8 = 57.60 and the balcony 18 x 2.4 = 43.20,
// plus the pod 3.6 x 4.8 = 17.28 on the deck floor: 420.48 m2 (+0.58%).
const R_ = {
  kitchen: rect(0, 0, 12, 4.8), dKitchen: [[0, 0], [9.6, 0], [9.6, 2.4], [12, 2.4], [12, 4.8], [0, 4.8]], pantry: rect(9.6, 0, 2.4, 2.4), entry: rect(15.6, 0, 3.6, 4.8), hall: rect(12, 4.8, 14.4, 2.4), wc: rect(12, 7.2, 2.4, 2.4),
  bath: rect(19.2, 0, 3.0, 4.8), util: rect(22.2, 0, 2.4, 4.8), ens: rect(24.6, 0, 5.4, 4.8), dress: rect(26.4, 4.8, 3.6, 2.4), bed1: rect(24.6, 7.2, 5.4, 7.2), bed2: rect(19.2, 7.2, 5.4, 7.2),
  // deck homes
  dLiving: [[0, 4.8], [12, 4.8], [12, 16.8], [9.6, 16.8], [9.6, 12.3], [0, 12.3]], dLoggia: rect(0, 12.3, 9.6, 4.5),
  dType: [[14.4, 7.2], [19.2, 7.2], [19.2, 16.8], [12, 16.8], [12, 9.6], [14.4, 9.6]], dBalcony: rect(19.2, 14.4, 10.8, 2.4),
  dOutline: [[0, 0], [12, 0], [12, 4.8], [15.6, 4.8], [15.6, 0], [30, 0], [30, 16.8], [0, 16.8]],
  // skip-stop homes
  sLiving: rect(0, 4.8, 12, 7.2), sLoggia: rect(0, 12, 12, 4.8), sType: rect(12, 7.2, 7.2, 7.2), sBalcony: rect(12, 14.4, 18, 2.4),
  stair: rect(12, 0, 1.2, 4.8), lobby: rect(13.2, 0, 2.4, 4.8), store: rect(15.6, 0, 3.6, 2.4), swc: rect(15.6, 2.4, 3.6, 2.4), pod: rect(13.2, 0, 2.4, 4.8),
};

/** The sleeping wing, the same in all six: rooms, doors, windows and furniture. opt.acc: the step-free version. */
function sleepingWing({ acc = false, bed2Name = 'Second bedroom', bed2Note = 'A partner, a friend for six months, a sister between flats', bed1Note = 'South light, the balcony at the foot of the bed', utilName = 'Laundry and store', utilType = 'storage', utilFurniture = null, balcony = R_.dBalcony, bed2Desk = true } = {}) {
  const dw = acc ? 0.9 : 0.85;
  const rooms = [
    room('bath', 'bath', R_.bath, { name: 'Bathroom', note: 'A long bath; the guests’ shower' }),
    room('util', utilType, R_.util, { name: utilName }),
    room('ens', 'bath', R_.ens, { name: 'Shower room', note: acc ? 'Level floor, a seat in the shower, rails ready' : 'Walk-in shower' }),
    room('dress', 'dressing', R_.dress, { name: 'Wardrobe', note: 'Between the bed and the shower' }),
    room('bed1', 'bedroom', R_.bed1, { name: 'Bedroom', main: true, note: bed1Note }),
    room('bed2', 'bedroom', R_.bed2, { name: bed2Name, note: bed2Note }),
    room('balcony', 'balcony', balcony, { name: 'Balcony', note: 'Glass wind screens at both ends' }),
  ];
  const doors = [
    door('hall', 'bath', { at: [20.7, 4.8], w: acc ? 0.9 : 0.85, kind: 'sliding' }),
    door('hall', 'util', { at: [23.4, 4.8], w: dw, kind: 'sliding' }),
    door('hall', 'bed1', { at: [25.5, 7.2], w: 0.9, into: 'bed1', hinge: 'start' }),
    door('bed1', 'dress', { at: [28.2, 7.2], w: 0.9, kind: 'sliding' }), door('dress', 'ens', { at: [28.2, 4.8], w: 0.9, kind: 'sliding' }),
    door('hall', 'bed2', { at: [23.4, 7.2], w: 0.9, into: 'bed2', hinge: 'end' }),
    door('bed1', 'balcony', { kind: 'glazed', w: 2.4, at: [27.3, 14.4] }),
    door('bed2', 'balcony', { kind: 'glazed', w: 1.8, at: [21.9, 14.4] }),
  ];
  const windows = [
    win('bath', 'N', { w: 1.2, kind: 'high' }), win('util', 'N', { w: 0.9, kind: 'high' }), win('ens', 'N', { w: 1.8, kind: 'high' }),
    win('bed1', 'S', { w: 1.2, at: [25.4, 14.4] }), win('bed2', 'S', { w: 1.0, at: [19.9, 14.4] }),
  ];
  const furniture = [
    // bedroom: the bed on the party wall with the joint, facing the door to the balcony; wardrobes on the inner wall; a window seat
    against(R_.bed1, 'E', 'bed.king', 2.6), f('bedside', 29.55, 9.35, { rot: 90 }), f('bedside', 29.55, 11.65, { rot: 90 }),
    against(R_.bed1, 'W', 'wardrobe', 1.0, { w: 3.0 }), acc ? f('turn', 25.7, 11.6) : [f('armchair', 25.0, 12.9, { rot: 210 }), f('table.side', 26.0, 13.7)], f('plant', 29.3, 13.7),
    // wardrobe room
    against(R_.dress, 'E', 'wardrobe', 0.3, { w: 1.8 }), against(R_.dress, 'W', 'shelves', 0.3, { w: 1.8 }),
    // shower room
    f('shower.level', 28.6, 0.2), against(R_.ens, 'N', 'wc', 3.0), against(R_.ens, 'W', 'basin.double', 1.0), acc ? [f('turn', 25.6, 2.6), f('grab.rail', 27.25, 0.05)] : [f('bath', 24.75, 2.9, { rot: 90 })],
    // bathroom
    f('bath', 19.3, 0.12, { rot: 90 }), against(R_.bath, 'E', 'wc', 1.4), against(R_.bath, 'E', 'basin', 2.4), acc ? f('turn', 19.6, 1.15) : f('shower', 19.3, 3.0),
    // the utility room
    utilFurniture || [against(R_.util, 'E', 'washer', 0.2), against(R_.util, 'E', 'dryer', 0.85), against(R_.util, 'W', 'shelves', 0.2, { w: 2.4 }), against(R_.util, 'E', 'shelves', 1.7, { w: 1.6 })],
    // second bedroom
    against(R_.bed2, 'E', 'bed.double', 2.8), f('bedside', 24.15, 9.45, { rot: 90 }), against(R_.bed2, 'W', 'wardrobe', 0.9, { w: 2.4 }),
    bed2Desk ? against(R_.bed2, 'S', 'desk', 0.25) : f('armchair', 19.6, 13.2, { rot: 160 }), f('plant', 24.0, 13.8),
    // balcony
    f('table.dining4', balcony[0][0] + 1.6, 14.65, { rot: 90 }), f('lounger', balcony[0][0] + 7.4, 14.7, { rot: 90 }), f('planter', balcony[0][0] + 4.3, 16.15),
    f('cubicle.partition', 30 - 0.08, 14.5, { rot: 90, w: 2.2 }),
  ];
  return { rooms, doors, windows, furniture };
}

// ---------------------------------------------------------------- A: the Maker's loft (deck home)
const A = (() => {
  const sw = sleepingWing({ utilName: 'Laundry and timber store', bed2Note: 'A friend between flats; the long desk is for drawing' });
  return unit({
    id: 'A', name: 'A: the Maker’s loft', occupants: 1,
    description: 'For someone who makes things. A 63 m² workshop with south light opens off the hall by a double door and onto the living room by a sliding wall, so a chair being made can stand where people sit. The front door is 1.2 m wide and a sheet of plywood goes from the deck to the bench without turning a corner. Kitchen to the deck side, table in the middle, sofas by the loggia.',
    outline: R_.dOutline,
    rooms: [
      room('entry', 'entry', R_.entry, { name: 'Entry', note: 'Aprons, boots, a bench, the parcel hatch', protected: true }),
      room('hall', 'hall', R_.hall, { name: 'Hall', note: 'Finished pieces on the shelf', protected: true }),
      room('kitchen', 'kitchen', R_.dKitchen, { name: 'Kitchen', note: 'Sink under the north window' }),
      room('pantry', 'pantry', R_.pantry, { name: 'Pantry' }),
      room('living', 'living', R_.dLiving, { name: 'Living room', note: 'North window to south loggia' }),
      room('loggia', 'terrace', R_.dLoggia, { name: 'Loggia', note: 'Recessed 4.5 m: out of the wind' }),
      room('wc', 'wc', R_.wc, { name: 'WC', note: 'Five steps from the table' }),
      room('work', 'workshop', R_.dType, { name: 'Workshop', note: 'Benches in the south light; dust extract over the saw' }),
      ...sw.rooms,
    ],
    doors: [
      entry('entry', { at: [17.4, 0], w: 1.2 }),
      door('entry', 'hall', { kind: 'opening', w: 2.4, at: [17.4, 4.8] }),
      door('hall', 'living', { at: [12, 6.0], w: 1.6, kind: 'double', into: 'living' }),
      open('kitchen', 'living'), door('kitchen', 'pantry', { kind: 'sliding', w: 0.9, at: [10.8, 2.4] }),
      door('living', 'loggia', { kind: 'glazed', w: 3.6, at: [4.8, 12.3] }), door('living', 'loggia', { kind: 'glazed', w: 2.4, at: [9.6, 14.55] }),
      door('hall', 'wc', { at: [13.2, 7.2], w: 0.8, kind: 'sliding' }),
      door('hall', 'work', { kind: 'double', w: 1.6, at: [16.8, 7.2], into: 'work' }),
      door('living', 'work', { kind: 'sliding', w: 2.7, at: [12, 13.2] }),
      door('work', 'balcony', { kind: 'glazed', w: 1.6, at: [19.2, 15.6] }),
      ...sw.doors,
    ],
    windows: [
      win('kitchen', 'N', { w: 7.2, at: [5.4, 0] }), win('living', 'W', { w: 1.8, at: [0, 11.1] }), win('living', 'S', { w: 1.8, at: [10.8, 16.8] }),
      win('work', 'S', { w: 5.4, at: [15.6, 16.8] }), win('entry', 'N', { w: 0.6, at: [18.75, 0], kind: 'high' }),
      ...sw.windows,
    ],
    furniture: [
      // entry
      against(R_.entry, 'W', 'coats', 0.4, { w: 1.6 }), against(R_.entry, 'E', 'bootbench', 0.5), against(R_.entry, 'N', 'parcel.hatch', 0.25), against(R_.entry, 'W', 'cupboard', 2.4, { w: 1.8 }),
      // kitchen: sink and fridge on the window wall, hob on the island, a dresser of jars
      kitchenRun(R_.kitchen, 'N', 2.4, { w: 6.0, sink: 2.6, hob: 4.6, fridge: 'end', oven: true, dishwasher: true }), f('hood', 7.25, 0.06),
      f('island.stools', 3.8, 2.4, { w: 2.6 }), against(R_.kitchen, 'W', 'cupboard', 0.6, { w: 2.4 }), f('plant', 11.4, 2.6),
      against(R_.pantry, 'N', 'shelves', 0.2, { w: 2.0 }), against(R_.pantry, 'E', 'shelves', 0.7, { w: 1.6 }),
      // living: the table between kitchen and sofas, a stove, books
      f('table.dining8', 3.4, 5.6), f('rug', 2.2, 8.7, { w: 4.4, d: 3.0 }), f('sofa.corner', 0.3, 8.6), f('table.coffee', 3.4, 9.8), f('armchair', 6.4, 9.0, { rot: 250 }),
      f('stove', 7.2, 11.75, { rot: 180 }), against(R_.dLiving, 'E', 'bookshelf', 3.4, { w: 1.4 }), f('plant', 0.2, 11.6), f('tv', 0.06, 5.6, { rot: 270 }), f('plant', 11.3, 15.9), against(R_.dLiving, 'W', 'bookshelf', 0.2, { w: 0.6 }),
      // loggia
      f('table.dining6', 1.0, 13.5), f('lounger', 6.2, 13.9, { rot: 90 }), against(R_.dLoggia, 'W', 'planter', 1.2, { w: 2.4 }), f('tree.small', 6.8, 14.8),
      // workshop
      against(R_.dType, 'S', 'workbench', 0.6, { w: 3.0 }), against(R_.dType, 'S', 'workbench', 3.9, { w: 2.4 }), f('tablesaw', 15.6, 11.0), f('lathe', 12.1, 10.0, { rot: 270 }),
      against(R_.dType, 'E', 'toolwall', 2.6, { w: 3.0 }), against(R_.dType, 'E', 'shelves', 6.0, { w: 1.6 }), f('stool', 14.2, 14.9), f('plant', 18.6, 7.4),
      // WC
      against(R_.wc, 'W', 'wc', 1.0), against(R_.wc, 'E', 'basin', 0.9),
      // hall
      against(R_.hall, 'N', 'bookshelf', 6.9, { w: 1.6 }),
      ...sw.furniture,
    ],
    routes: [route('making', 'A day at the bench', [
      stop([27.0, 10.2], 'Up with the sun on the balcony glass', { time: '06:40' }),
      stop([5.6, 3.0], 'Coffee at the island; the deck is quiet', { time: '07:00', via: [[25.2, 6.0], [13.0, 6.0], [11.0, 6.0], [7.0, 4.4]] }),
      stop([14.4, 13.4], 'Through the sliding wall into the workshop', { time: '07:40', via: [[10.0, 8.0], [11.0, 13.2]] }),
      stop([17.4, 2.0], 'A sheet of birch ply arrives at the hatch; in through the wide door', { time: '10:15', via: [[16.8, 8.0], [17.4, 5.6]] }),
      stop([15.0, 15.6], 'Glue-up on the bench in the south light', { time: '11:00', via: [[17.4, 5.6], [16.8, 8.4]] }),
      stop([4.4, 14.6], 'Lunch in the loggia, sawdust and all', { time: '13:00', via: [[11.0, 13.2], [8.0, 12.0], [4.8, 12.3]] }),
    ])],
    sightlines: [sightline('sink', 'loggia', { name: 'The loggia from the sink, through the whole room' })],
  });
})();

// ---------------------------------------------------------------- B: the Host's loft (deck home)
const B = (() => {
  const sw = sleepingWing({ utilName: 'Larder', utilType: 'pantry', bed2Note: 'Made up for whoever missed the last train',
    utilFurniture: [against(R_.util, 'E', 'shelves', 0.2, { w: 4.4 }), against(R_.util, 'W', 'shelves', 0.2, { w: 2.0 }), against(R_.util, 'W', 'fridge', 2.4)] });
  return unit({
    id: 'B', name: 'B: the Host’s loft', occupants: 1,
    description: 'For someone who feeds people. A cook’s kitchen along the deck side (a range, two ovens, two sinks and an island with a pass), a supper room with one table for twelve beside it, and the larder filled through the parcel hatch by the robots. The cloakroom WC is three steps from the supper room door and the coats for twelve hang in the entry.',
    outline: R_.dOutline,
    rooms: [
      room('entry', 'entry', R_.entry, { name: 'Entry', note: 'Coats for twelve, the parcel hatch', protected: true }),
      room('hall', 'hall', R_.hall, { name: 'Hall', protected: true }),
      room('kitchen', 'kitchen', R_.dKitchen, { name: 'Cook’s kitchen', note: 'Two ovens, a pastry bench, a pass to the table' }),
      room('pantry', 'pantry', R_.pantry, { name: 'Wine and china' }),
      room('living', 'living', R_.dLiving, { name: 'Living room', note: 'Sofas, records, the loggia doors' }),
      room('loggia', 'terrace', R_.dLoggia, { name: 'Loggia', note: 'Herbs in pots; supper outside in May' }),
      room('wc', 'wc', R_.wc, { name: 'Cloakroom WC' }),
      room('supper', 'dining', R_.dType, { name: 'Supper room', note: 'One table for twelve, south windows' }),
      ...sw.rooms,
    ],
    doors: [
      entry('entry', { at: [17.4, 0], w: 1.0 }),
      door('entry', 'hall', { kind: 'opening', w: 2.4, at: [17.4, 4.8] }),
      door('hall', 'living', { at: [12, 6.0], w: 1.6, kind: 'double', into: 'living' }),
      open('kitchen', 'living'), door('kitchen', 'pantry', { kind: 'sliding', w: 0.9, at: [10.8, 2.4] }),
      door('living', 'loggia', { kind: 'glazed', w: 3.6, at: [4.8, 12.3] }), door('living', 'loggia', { kind: 'glazed', w: 2.4, at: [9.6, 14.55] }),
      door('hall', 'wc', { at: [13.2, 7.2], w: 0.8, kind: 'sliding' }),
      door('hall', 'supper', { kind: 'double', w: 1.6, at: [16.8, 7.2], into: 'supper' }),
      door('living', 'supper', { kind: 'opening', w: 3.0, at: [12, 11.4] }),
      door('supper', 'balcony', { kind: 'glazed', w: 1.6, at: [19.2, 15.6] }),
      ...sw.doors,
    ],
    windows: [
      win('kitchen', 'N', { w: 7.2, at: [5.4, 0] }), win('living', 'W', { w: 1.8, at: [0, 11.1] }), win('living', 'S', { w: 1.8, at: [10.8, 16.8] }),
      win('supper', 'S', { w: 5.4, at: [15.6, 16.8] }), win('entry', 'N', { w: 0.6, at: [18.75, 0], kind: 'high' }),
      ...sw.windows,
    ],
    furniture: [
      against(R_.entry, 'W', 'coats', 0.4, { w: 2.0 }), against(R_.entry, 'E', 'bootbench', 0.5), against(R_.entry, 'N', 'parcel.hatch', 0.25), against(R_.entry, 'W', 'cupboard', 2.6, { w: 1.6 }),
      // cook's kitchen: a long run on the window wall, a range on the inner wall, an island with a pass toward the table
      kitchenRun(R_.kitchen, 'N', 4.2, { w: 4.2, sink: 0.8, hob: 2.6, fridge: 'end', oven: true, dishwasher: true }), f('hood', 6.65, 0.06),
      against(R_.kitchen, 'N', 'counter', 0.3, { w: 2.7, label: 'pastry bench' }), against(R_.kitchen, 'N', 'oven', 3.0), against(R_.kitchen, 'W', 'cupboard', 2.0, { w: 1.2 }),
      against(R_.pantry, 'N', 'shelves', 0.2, { w: 2.0 }), against(R_.pantry, 'E', 'shelves', 0.7, { w: 1.6 }),
      f('island.stools', 3.4, 2.2, { w: 3.6 }), f('kitchen.pass', 8.0, 2.3, { w: 2.4 }),
      // living
      f('table.dining6', 4.0, 5.7), f('rug', 1.6, 8.7, { w: 4.4, d: 3.0 }), f('sofa.3', 0.3, 9.2, { rot: 270 }), f('sofa.2', 2.8, 11.2, { rot: 180 }), f('table.coffee', 2.4, 9.9),
      f('armchair', 5.5, 8.8, { rot: 250 }), against(R_.dLiving, 'E', 'bookshelf', 3.4, { w: 1.4, label: 'records' }), f('piano.digital', 7.6, 11.8, { rot: 180 }), f('plant', 0.2, 5.2), f('plant', 11.3, 15.9),
      // loggia: the overflow table
      f('table.dining8', 0.9, 13.4), against(R_.dLoggia, 'E', 'herbbed.high', 0.8, { w: 0.9, d: 2.4 }), f('plant', 4.9, 16.1),
      // supper room
      f('table.long', 13.2, 11.6, { w: 4.8, rot: 0 }), against(R_.dType, 'E', 'cupboard', 2.6, { w: 2.4, label: 'china' }), f('plant', 12.2, 16.1), f('armchair', 17.9, 8.0, { rot: 200 }),
      against(R_.wc, 'W', 'wc', 1.0), against(R_.wc, 'E', 'basin', 0.9),
      against(R_.hall, 'N', 'bookshelf', 6.9, { w: 1.6, label: 'cookbooks' }),
      ...sw.furniture,
    ],
    routes: [route('supper', 'Twelve for supper on a Saturday', [
      stop([5.4, 3.0], 'Dough rising on the island since noon', { time: '16:00' }),
      stop([17.4, 1.6], 'The larder top-up arrives at the hatch', { time: '17:30', via: [[11.0, 6.0], [17.4, 6.0]] }),
      stop([16.4, 2.6], 'Twelve coats on the rail, boots under the bench', { time: '19:00' }),
      stop([9.2, 2.8], 'Everyone ends up at the pass', { time: '19:20', via: [[17.4, 6.0], [11.0, 6.0], [9.4, 4.6]] }),
      stop([15.6, 12.6], 'Supper at the long table, the sun going down the south windows', { time: '20:00', via: [[11.0, 11.4]] }),
      stop([13.2, 8.0], 'The cloakroom is three steps from the supper room door', { time: '21:30', via: [[16.8, 8.4], [16.8, 6.0], [13.2, 6.0]] }),
      stop([4.2, 14.6], 'Coffee in the loggia; the robot clears the table', { time: '22:15', via: [[13.2, 6.0], [11.0, 6.0], [8.0, 8.0], [4.8, 12.3]] }),
    ])],
    sightlines: [sightline('sink', 'supper', { name: 'The supper table from the sink', require: false })],
  });
})();

// ---------------------------------------------------------------- D: the quiet loft, step-free (deck home)
const Dq = (() => {
  const sw = sleepingWing({ acc: true, bed2Name: 'Second bedroom', bed2Note: 'Big enough for a carer or a friend to stay', utilName: 'Laundry and store',
    utilFurniture: [against(R_.util, 'E', 'washer', 0.2), against(R_.util, 'E', 'dryer', 0.85), against(R_.util, 'W', 'shelves', 0.2, { w: 2.6 })] });
  return unit({
    id: 'D', name: 'D: the quiet loft (step-free)', occupants: 1, accessible: true, stepFree: true,
    description: 'For the one who wants calm, or uses a wheelchair, or both: everything on the deck level of the lifts, doors of 0.9 m and wider, turning circles in the kitchen, both bathrooms and the bedroom, a worktop with knee space and a garden studio full of plants that faces south. It is a twenty-something’s flat, not a care home: a record player, a loom, a long desk.',
    outline: R_.dOutline,
    rooms: [
      room('entry', 'entry', R_.entry, { name: 'Entry', note: 'Chair park and charger by the door', protected: true }),
      room('hall', 'hall', R_.hall, { name: 'Hall', note: '2.4 m wide, level throughout', protected: true }),
      room('kitchen', 'kitchen', R_.dKitchen, { name: 'Kitchen', note: 'Sink and hob with knee space; the oven opens to the side' }),
      room('pantry', 'pantry', R_.pantry, { name: 'Pantry', note: 'Shelves at reach height' }),
      room('living', 'living', R_.dLiving, { name: 'Living room' }),
      room('loggia', 'terrace', R_.dLoggia, { name: 'Loggia', note: 'Level threshold' }),
      room('wc', 'wc', R_.wc, { name: 'WC', note: 'Transfer space beside the pan' }),
      room('studio', 'studio', R_.dType, { name: 'Garden studio', note: 'Plants, the loom, a long desk; quiet' }),
      ...sw.rooms,
    ],
    doors: [
      entry('entry', { at: [17.4, 0], w: 1.0 }),
      door('entry', 'hall', { kind: 'opening', w: 2.4, at: [17.4, 4.8] }),
      door('hall', 'living', { at: [12, 6.0], w: 1.6, kind: 'double', into: 'living' }),
      open('kitchen', 'living'), door('kitchen', 'pantry', { kind: 'sliding', w: 0.9, at: [10.8, 2.4] }),
      door('living', 'loggia', { kind: 'glazed', w: 3.6, at: [4.8, 12.3] }), door('living', 'loggia', { kind: 'glazed', w: 2.4, at: [9.6, 14.55] }),
      door('hall', 'wc', { at: [13.2, 7.2], w: 0.9, kind: 'sliding' }),
      door('hall', 'studio', { kind: 'double', w: 1.6, at: [16.8, 7.2], into: 'studio' }),
      door('living', 'studio', { kind: 'sliding', w: 2.7, at: [12, 13.2] }),
      door('studio', 'balcony', { kind: 'glazed', w: 1.6, at: [19.2, 15.6] }),
      ...sw.doors,
    ],
    windows: [
      win('kitchen', 'N', { w: 7.2, at: [5.4, 0] }), win('living', 'W', { w: 1.8, at: [0, 11.1] }), win('living', 'S', { w: 1.8, at: [10.8, 16.8] }),
      win('studio', 'S', { w: 5.4, at: [15.6, 16.8] }), win('entry', 'N', { w: 0.6, at: [18.75, 0], kind: 'high' }),
      ...sw.windows,
    ],
    furniture: [
      against(R_.entry, 'W', 'coats', 0.4, { w: 1.4 }), against(R_.entry, 'N', 'parcel.hatch', 0.25), f('wheelchair', 18.3, 3.4, { rot: 0 }), against(R_.entry, 'E', 'cupboard', 0.4, { w: 1.4 }), against(R_.entry, 'W', 'cupboard', 2.6, { w: 1.8 }),
      // kitchen: one long run with knee space at sink and hob, a sit-down island, the turning circle between
      kitchenRun(R_.kitchen, 'N', 2.4, { w: 5.4, sink: 1.6, hob: 3.4, fridge: 'end', oven: false, dishwasher: true }), f('oven', 8.55, 0.0), f('hood', 6.05, 0.06),
      f('island', 3.4, 3.0, { w: 2.4, d: 0.9 }), f('turn', 6.6, 2.0), f('stool', 3.6, 4.1), f('stool', 4.6, 4.1),
      // living
      f('table.dining6', 4.2, 5.8), f('rug', 1.4, 9.0, { w: 4.4, d: 2.8 }), f('sofa.3', 0.3, 9.1, { rot: 270 }), f('armchair', 4.8, 9.0, { rot: 250 }), f('table.coffee', 2.2, 10.0),
      against(R_.dLiving, 'E', 'bookshelf', 3.4, { w: 1.4, label: 'records' }), f('plant', 0.2, 5.2), f('plant', 11.3, 15.9), f('tv', 0.06, 6.0, { rot: 270 }),
      against(R_.pantry, 'N', 'shelves', 0.2, { w: 2.0 }), against(R_.pantry, 'E', 'shelves', 0.7, { w: 1.6 }),
      // loggia
      f('table.dining4', 1.2, 13.6), against(R_.dLoggia, 'E', 'herbbed.high', 0.6, { w: 0.9, d: 2.4 }), f('lounger', 4.2, 14.0, { rot: 90 }),
      // garden studio
      against(R_.dType, 'S', 'desk', 0.4, { w: 2.4 }), f('loom', 16.8, 13.2), against(R_.dType, 'N', 'bookshelf', 5.8, { w: 1.2 }), f('planter', 12.2, 10.0, { rot: 270 }), against(R_.dType, 'E', 'shelves', 2.2, { w: 2.4 }), f('armchair', 15.0, 8.2, { rot: 180 }), f('tree.small', 16.8, 9.4),
      against(R_.wc, 'W', 'wc', 1.2), against(R_.wc, 'E', 'basin', 0.3), f('grab.rail', 12.45, 8.1, { rot: 90 }),
      against(R_.hall, 'N', 'bench', 6.9),
      ...sw.furniture,
    ],
    routes: [route('quiet', 'A slow Sunday, no steps anywhere', [
      stop([27.0, 10.2], 'Wake late; the bathroom is four metres away, through a sliding door', { time: '09:30' }),
      stop([4.4, 1.8], 'Pancakes at the low sink', { time: '10:00', via: [[25.2, 6.0], [13.0, 6.0], [11.0, 6.0], [7.0, 4.4]] }),
      stop([14.0, 14.6], 'The loom in the garden studio until the sun moves off it', { time: '11:00', via: [[10.0, 8.0], [11.0, 13.2]] }),
      stop([17.4, 1.4], 'Out to the deck, the lifts 15 m away, level all the way', { time: '14:00', via: [[16.8, 8.4], [17.4, 5.6]] }),
    ])],
    sightlines: [sightline('sink', 'loggia', { name: 'The loggia from the sink' })],
  });
})();

// ---------------------------------------------------------------- the skip-stop frame: C, E, F
// dir 'down': the home is a flight below the deck (levels b); its pod is on the deck floor above. dir 'up': a flight above (levels b+4).
function skipHome({ id, name, dir, description, typeRoom, storeName = 'Store', storeType = 'storage', swcName = 'Cloakroom WC', swcNote = null, kitchenFurniture, livingFurniture, typeFurniture, storeFurniture, swcFurniture, sw, routes, sightlines = [], podNote = 'Coats, boots, the parcel hatch', lobbyNote = null }) {
  const pod = level({
    outline: rect(12, 0, 3.6, 4.8),
    rooms: [
      room('stairP', 'stair', R_.stair, { name: 'Stair', note: dir === 'down' ? 'Down to the home' : 'Up to the home', protected: true }),
      room('pod', 'entry', R_.pod, { name: 'Entry pod', note: podNote, protected: true }),
    ],
    doors: [entry('pod', { at: [13.9, 0], w: 1.0, hinge: 'start' }), door('pod', 'stairP', { kind: 'opening', w: 1.0, at: [13.2, 3.6] })],
    windows: [],
    furniture: [against(R_.pod, 'E', 'coats', 1.2, { w: 1.4 }), against(R_.pod, 'E', 'bootbench', 2.9, { w: 1.4 }), against(R_.pod, 'N', 'parcel.hatch', 1.5, { w: 0.8 })],
    notes: [note(dir === 'down' ? 'Down a flight' : 'Up a flight', [12.6, 2.4])],
  });
  const main = level({
    outline: rect(0, 0, 30, 16.8),
    rooms: [
      room('stairM', 'stair', R_.stair, { name: 'Stair', note: dir === 'down' ? 'Up to the deck' : 'Down to the deck', protected: true }),
      room('lobby', 'hall', R_.lobby, { name: 'Foot of the stair', note: lobbyNote, protected: true }),
      room('store', storeType, R_.store, { name: storeName }),
      room('swc', 'wc', R_.swc, { name: swcName, note: swcNote }),
      room('hall', 'hall', R_.hall, { name: 'Hall', protected: true }),
      room('kitchen', 'kitchen', R_.kitchen, { name: 'Kitchen', note: 'Sink under the north window' }),
      room('living', 'living', R_.sLiving, { name: 'Living room', note: 'North window to south loggia' }),
      room('loggia', 'terrace', R_.sLoggia, { name: 'Loggia', note: 'Recessed 4.8 m, 12 m wide: a room outdoors' }),
      room('type', typeRoom.type, R_.sType, { name: typeRoom.name, note: typeRoom.note, loud: typeRoom.loud, buffer: typeRoom.buffer }),
      ...sw.rooms,
    ],
    doors: [
      door('stairM', 'lobby', { kind: 'opening', w: 1.0, at: [13.2, 3.6] }), door('lobby', 'hall', { kind: 'opening', w: 2.0, at: [14.4, 4.8] }),
      door('lobby', 'store', { kind: 'sliding', w: 0.9, at: [15.6, 1.2] }), door('hall', 'swc', { at: [17.4, 4.8], w: 0.85, kind: 'sliding' }),
      door('hall', 'living', { at: [12, 6.0], w: 1.6, kind: 'double', into: 'living' }), open('kitchen', 'living'),
      door('living', 'loggia', { kind: 'glazed', w: 4.8, at: [6.0, 12] }),
      door('hall', 'type', { kind: 'double', w: 1.6, at: [16.8, 7.2], into: 'type' }),
      door('living', 'type', { kind: 'sliding', w: 2.4, at: [12, 10.2] }),
      door('type', 'balcony', { kind: 'glazed', w: 2.4, at: [15.6, 14.4] }),
      ...sw.doors,
    ],
    windows: [
      win('kitchen', 'N', { w: 8.4, at: [6.0, 0] }), win('living', 'W', { w: 3.0, at: [0, 9.6] }), win('type', 'S', { w: 1.8, at: [18.0, 14.4] }),
      win('store', 'N', { w: 1.2, at: [17.4, 0], kind: 'high' }),
      ...sw.windows,
    ],
    furniture: [kitchenFurniture, livingFurniture, typeFurniture, storeFurniture, swcFurniture, against(R_.hall, 'N', 'bookshelf', 7.0, { w: 1.4 }), ...sw.furniture],
  });
  return unit({
    id, name, occupants: 1, description, entryLevel: dir === 'down' ? 1 : 0, floorToFloor: 3.6,
    levels: dir === 'down' ? [main, pod] : [pod, main], routes, sightlines,
  });
}
const SK = dir => (dir === 'down' ? 0 : 1); // the level index of the main floor
const swc = (extra = []) => [against(R_.swc, 'E', 'wc', 0.4, { rot: 90 }), against(R_.swc, 'N', 'basin', 2.4), ...extra];

// ---------------------------------------------------------------- C: the Player's loft (a flight down; C2 the same a flight up)
const playerSpec = (id, dir) => skipHome({
  id, dir, name: dir === 'down' ? 'C: the Player’s loft (a flight down)' : 'C2: the Player’s loft (a flight up)',
  description: 'For a musician, or anyone who plays. A box-in-a-box music room of 52 m² on its own floating slab (double walls, solid-core double doors), so drums at midnight reach nobody; a piano in the living room; a long loggia where the band eats. The front door is on the deck a flight ' + (dir === 'down' ? 'above' : 'below') + ': the pod is the threshold, and the stair lands in a lobby with the cloakroom.',
  typeRoom: { type: 'studio', name: 'Music room', note: 'Box in a box: floating floor, double walls, solid-core doors', loud: 3, buffer: 'a room within a room: a 100 mm floating screed on isolators, two independent stud walls with a 50 mm gap and mineral wool, an acoustic ceiling hung on isolators, a pair of solid-core doors' },
  storeName: 'Instrument store', swcNote: 'Off the hall, by the music room door',
  kitchenFurniture: [kitchenRun(R_.kitchen, 'N', 2.4, { w: 6.0, sink: 2.4, hob: 4.4, fridge: 'end', oven: true, dishwasher: true }), f('hood', 7.25, 0.06), f('island.stools', 4.0, 2.4, { w: 2.6 }), against(R_.kitchen, 'W', 'cupboard', 0.4, { w: 2.4 }), f('plant', 11.4, 0.1)],
  livingFurniture: [f('table.dining6', 4.2, 5.4), f('piano.upright', 0.06, 6.0, { rot: 270 }), f('rug', 2.4, 8.4, { w: 4.4, d: 2.8 }), f('sofa.3', 3.0, 10.9, { rot: 180 }), f('table.coffee', 4.0, 9.6), f('armchair', 7.4, 8.4, { rot: 240 }),
    against(R_.sLiving, 'E', 'bookshelf', 2.5, { w: 1.4, label: 'records' }), f('plant', 0.2, 11.4), f('table.dining8', 1.4, 13.6), f('lounger', 8.6, 14.2, { rot: 90 }), f('planter', 10.0, 16.1), f('plant', 0.2, 16.2)],
  typeFurniture: [f('piano.grand', 12.6, 7.6, { rot: 90 }), f('drums', 16.2, 11.0), against(R_.sType, 'S', 'desk', 0.5, { w: 1.8, label: 'desk and mixer' }), f('sofa.2', 18.3, 10.0, { rot: 90 }), against(R_.sType, 'E', 'shelves', 0.4, { w: 2.2 }), f('rug', 13.5, 10.4, { w: 2.4, d: 2.4 })],
  storeFurniture: [against(R_.store, 'N', 'shelves', 0.4, { w: 2.0 }), against(R_.store, 'E', 'cupboard', 0.4, { w: 1.4 })],
  swcFurniture: swc(),
  sw: sleepingWing({ balcony: R_.sBalcony, bed2Note: 'The bass player stays on tour weeks' }),
  routes: [route('gig', 'A gig night', [
    stop([16.0, 9.0], 'Last run-through in the music room; nobody upstairs hears a thing', { lv: SK(dir), time: '17:00' }),
    stop([5.0, 6.2], 'Supper for the band at the big table', { lv: SK(dir), time: '18:30', via: [[16.8, 6.4], [11.0, 6.0]] }),
    stop([14.4, 2.4], 'Up the stair with the guitar case', { lv: SK(dir), time: '19:30', via: [[11.0, 6.0], [14.4, 5.4]] }),
    stop([14.4, 1.6], 'Out through the pod to the deck and the lifts down to the music hall', { lv: dir === 'down' ? 1 : 0, time: '19:32' }),
    stop([27.0, 10.2], 'Home at two; the balcony door open to the cold', { lv: SK(dir), time: '02:00', via: [[14.4, 5.4], [24.0, 6.0]] }),
  ])],
});
const C = playerSpec('C', 'down');
const C2 = playerSpec('C2', 'up');

// ---------------------------------------------------------------- E: the Mover's loft (a flight up)
const E = skipHome({
  id: 'E', dir: 'up', name: 'E: the Mover’s loft (a flight up)',
  description: 'For someone who climbs, dances, runs or rides. A sprung movement studio with a mirror wall and a barre, a gear room off the foot of the stair for boards, bikes and ropes, and a rinse room with a level shower before the mud reaches the hall. The top floor of each neighbourhood, a flight up from the deck: the stair is the first warm-up of the day.',
  typeRoom: { type: 'studio', name: 'Movement studio', note: 'Sprung floor, mirror wall, a barre; south light' },
  storeName: 'Gear room', swcName: 'Rinse room', swcNote: 'Level shower, WC, hooks for wet kit', lobbyNote: 'Boots off here',
  kitchenFurniture: [kitchenRun(R_.kitchen, 'N', 2.4, { w: 6.0, sink: 2.4, hob: 4.4, fridge: 'end', oven: true, dishwasher: true }), f('hood', 7.25, 0.06), f('island.stools', 4.0, 2.4, { w: 2.6 }), f('plant', 11.4, 0.1), against(R_.kitchen, 'W', 'cupboard', 0.4, { w: 2.4 })],
  livingFurniture: [f('table.dining6', 4.2, 5.4), f('rug', 2.4, 8.4, { w: 4.4, d: 2.8 }), f('sofa.corner', 0.3, 9.4), f('table.coffee', 3.6, 9.4), f('armchair', 7.4, 8.4, { rot: 240 }), against(R_.sLiving, 'E', 'bookshelf', 2.5, { w: 1.4 }), f('plant', 0.2, 5.0),
    f('table.dining6', 1.0, 13.4), f('lounger', 4.4, 13.3, { rot: 90 }), f('lounger', 4.4, 14.3, { rot: 90 }), f('bike', 10.6, 13.0), f('planter', 7.6, 16.1), f('plant', 0.2, 16.2)],
  typeFurniture: [against(R_.sType, 'W', 'mirrorwall', 0.6, { w: 3.6, label: 'mirror wall' }), against(R_.sType, 'E', 'barre', 0.8, { w: 3.0 }), f('mat', 14.2, 9.6), f('mat', 15.2, 9.6), f('gym.rack', 16.6, 11.8), f('gym.rower', 13.0, 12.0, { rot: 90 }), f('plant', 18.6, 7.4)],
  storeFurniture: [f('bike', 16.4, 1.7, { rot: 90 }), against(R_.store, 'N', 'rack.cargo', 0.6, { w: 2.4, d: 0.9, label: 'boards and ropes' }), against(R_.store, 'E', 'shelves', 0.2, { w: 2.0 })],
  swcFurniture: swc([f('shower.level', 15.75, 3.45), against(R_.swc, 'N', 'coats', 0.2, { w: 0.9 })]),
  sw: sleepingWing({ balcony: R_.sBalcony, bed2Note: 'A climbing partner in town for the season' }),
  routes: [route('move', 'A training morning', [
    stop([27.0, 10.2], 'Up at six; the balcony faces the sunrise over the arc', { lv: 1, time: '06:00' }),
    stop([15.6, 10.0], 'Mobility on the sprung floor', { lv: 1, time: '06:15', via: [[24.0, 6.0], [16.8, 6.4]] }),
    stop([14.4, 2.4], 'Down the stair, run shoes on in the lobby', { lv: 1, time: '06:45', via: [[16.8, 6.4], [14.4, 5.4]] }),
    stop([14.4, 1.6], 'Through the pod to the deck', { lv: 0, time: '06:46' }),
    stop([17.4, 3.6], 'Back muddy: straight into the rinse room', { lv: 1, time: '08:00', via: [[14.4, 3.6]] }),
    stop([5.0, 2.6], 'Porridge at the island', { lv: 1, time: '08:20', via: [[17.4, 5.6], [11.0, 6.0], [7.0, 4.4]] }),
  ])],
});

// ---------------------------------------------------------------- F: the Night owl's loft (a flight down)
const F = skipHome({
  id: 'F', dir: 'down', name: 'F: the Night owl’s loft (a flight down)',
  description: 'For the coder, the gamer, the night-shift nurse: a night room with blackout blinds, a long desk wall with three screens and a server cupboard; blackout in the bedroom; and a kitchen that works at three in the morning without waking anyone, because a home a flight below the deck has nobody walking past its windows.',
  typeRoom: { type: 'study', name: 'Night room', note: 'Blackout, a long desk wall, the game table' },
  storeName: 'Server cupboard and store', swcNote: 'By the night room door',
  kitchenFurniture: [kitchenRun(R_.kitchen, 'N', 2.4, { w: 6.0, sink: 2.4, hob: 4.4, fridge: 'end', oven: true, dishwasher: true }), f('hood', 7.25, 0.06), f('island.stools', 4.0, 2.4, { w: 2.6 }), f('plant', 11.4, 0.1), against(R_.kitchen, 'W', 'cupboard', 0.4, { w: 2.4 })],
  livingFurniture: [f('table.dining4', 4.8, 5.4, { rot: 90 }), f('rug', 2.4, 8.4, { w: 4.4, d: 2.8 }), f('sofa.3', 3.0, 10.9, { rot: 180 }), f('beanbag', 3.0, 8.6), f('table.coffee', 4.0, 9.6), against(R_.sLiving, 'W', 'screen', 0.6, { w: 3.0 }),
    against(R_.sLiving, 'E', 'bookshelf', 2.5, { w: 1.4 }), f('plant', 0.2, 11.4), f('table.dining4', 1.4, 13.6), f('lounger', 5.0, 14.0, { rot: 90 }), f('planter', 10.0, 16.1), f('plant', 0.2, 16.2)],
  typeFurniture: [against(R_.sType, 'N', 'desk', 0.3, { w: 2.4, label: 'three screens' }), against(R_.sType, 'E', 'desk', 0.6, { w: 2.0 }), f('pooltable', 14.5, 10.6, { rot: 90 }), f('sofa.2', 17.3, 11.0, { rot: 90 }), against(R_.sType, 'S', 'shelves', 0.4, { w: 2.0 })],
  storeFurniture: [against(R_.store, 'N', 'cupboard', 0.4, { w: 1.4, label: 'server' }), against(R_.store, 'E', 'shelves', 0.2, { w: 2.0 })],
  swcFurniture: swc(),
  sw: sleepingWing({ balcony: R_.sBalcony, bed1Note: 'Blackout blinds; asleep until two', bed2Note: 'The desk here is for the day job' }),
  routes: [route('night', 'A night shift at home', [
    stop([4.4, 2.4], 'Breakfast at four in the afternoon', { lv: 0, time: '16:00' }),
    stop([15.0, 8.4], 'At the desk wall; the screens come on', { lv: 0, time: '17:00', via: [[11.0, 6.0], [16.8, 6.4]] }),
    stop([5.6, 14.4], 'Midnight noodles in the loggia under the deck lights of the floor above', { lv: 0, time: '00:30', via: [[16.8, 6.4], [11.0, 6.0], [6.0, 11.6]] }),
    stop([16.0, 11.6], 'Pool with a friend from the club floor', { lv: 0, time: '02:00', via: [[11.0, 10.2]] }),
    stop([27.0, 10.2], 'Blackout down at seven, as the deck wakes up a floor above', { lv: 0, time: '07:00', via: [[16.8, 6.4], [24.0, 6.0]] }),
  ])],
});

// ================================================================ FLOOR PIECES
const DECK_TYPES = ['A', 'D', 'B', 'B', 'D', 'A']; // D, the step-free loft, beside the two gap cores, 15 m from the lifts
const DOWN_TYPES = ['F', 'C', 'F', 'F', 'C', 'F'];
const UP_TYPES = ['E', 'C2', 'E', 'E', 'C2', 'E'];
const placeOn = (i, id, opts = {}) => place(id, { at: BARS[i].box, rot: BARS[i].phi, mirror: BARS[i].m ? 'x' : null, label: `${id} ${POSNAME[i]}`, ...opts });

/** The gap core's spaces: the lift lobby on the deck line, and below it a store (home floors) or a passage and toilets (shared floors). */
function gapSpaces(k, mode) {
  const lob = `K${k}lobby`;
  const spaces = [space(lob, 'lobby', GAPS[k].poly(DECK[0], 0), { name: 'Lift lobby', landing: `K${k}`, note: mode === 'home' ? 'Two lifts, a stair behind a door, a bench' : null })];
  const doors = [];
  const g = (items) => onGap(k, items);
  if (mode === 'home') {
    spaces.push(...g([
      space(`K${k}store`, 'bikestore', [[-0.8, Y_LOB], [1.2, Y_LOB], [1.2, Y_LOB + 2.1], [5.6, Y_LOB + 2.1], [5.6, Y_BOT], [-0.8, Y_BOT]], { name: 'Deck store', note: 'Bikes, boards, a pram' }),
      space(`K${k}dock`, 'robotdepot', G_.dock, { name: 'Robot dock' }),
    ]));
    doors.push(...g([door(lob, `K${k}store`, { w: 1.2, at: [0.2, Y_LOB], kind: 'sliding' })]));
  } else {
    spaces.push(...g([
      space(`K${k}pass`, 'corridor', G_.passage, { name: 'Passage', note: mode === 'ground' ? 'Through to the Sun Court' : null }),
      space(`K${k}wc`, 'toilets', G_.wcs, { name: 'Toilets' }),
      space(`K${k}dock`, 'robotdepot', G_.dock, { name: 'Robot dock' }),
    ]));
    doors.push(...g([door(`K${k}pass`, `K${k}wc`, { w: 0.9, at: [1.2, Y_LOB + 3.6], kind: 'sliding' })]));
  }
  doors.push(...g([
    door(lob, `K${k}s`, { w: 1.0, at: [-2.4, Y_LOB], into: `K${k}s` }),
    door(lob, `K${k}p`, { kind: 'sliding', w: 1.1, at: [2.3, Y_LOB] }), door(lob, `K${k}p`, { kind: 'sliding', w: 1.1, at: [4.5, Y_LOB] }),
    door(lob, `K${k}g`, { kind: 'sliding', w: 1.3, at: [-5.2, Y_LOB] }), door(`K${k}dock`, `K${k}g`, { kind: 'sliding', w: 1.3, at: [-5.2, Y_LOB + 3.0] }),
  ]));
  const windows = g([win(lob, 'N', { w: 4.8, at: [0, 0] })]);
  const furniture = g([
    f('bench', -7.0, 1.2, { rot: 270 }), f('bench', 6.6, 1.2, { rot: 90 }), f('plant', 7.6, 0.2), f('plant', -8.0, 0.2), f('robot.dock', -6.2, Y_BOT - 0.8), f('robot.dock', -5.2, Y_BOT - 0.8), f('robot', -5.4, Y_LOB + 3.5),
    mode === 'home' ? [f('bike', 1.6, Y_LOB + 2.35, { rot: 90 }), f('bike', 3.5, Y_LOB + 2.35, { rot: 90 }), f('pram', 4.7, Y_BOT - 1.1), f('bike.cargo', 1.6, Y_BOT - 0.95, { rot: 90 })]
      : [f('wc.accessible', 1.3, Y_BOT - 2.25, { rot: 0 }), f('wc.row', 2.85, Y_BOT - 1.65), f('basin', 3.0, Y_LOB + 2.15), f('basin', 3.7, Y_LOB + 2.15), f('nappy', 4.5, Y_LOB + 2.15)],
  ]);
  if (mode !== 'home') doors.push(...g([door(lob, `K${k}pass`, { kind: 'opening', w: 1.8, at: [0.2, Y_LOB] })]));
  return { spaces, doors, windows, furniture };
}
/** The end stair's lobby and store (or toilets). */
function endSpaces(e, mode) {
  const lob = `X${e}lobby`, st = `X${e}store`;
  const b = (items) => onBar(END[e], items);
  return {
    spaces: b([
      space(lob, 'lobby', X_.lobby, { name: 'Stair lobby', landing: `X${e}` }),
      mode === 'home' ? space(st, 'robotdepot', X_.store, { name: 'Robot dock' }) : space(st, 'toilets', X_.store, { name: 'Toilets' }),
    ]),
    doors: b([door(lob, `X${e}s`, { w: 1.0, at: [-6.8, 0], into: `X${e}s` }), door(lob, `X${e}l`, { kind: 'sliding', w: 1.1, at: [-4.0, 0] }), door(lob, st, { w: 0.9, at: [-0.6, 0], kind: 'sliding' })]),
    windows: b([win(lob, 'N', { w: 3.6, at: [-4.2, DECK[0]] }), win(lob, 'W', { w: 1.8, at: [-8.4, -1.65] })]),
    furniture: b([f('bench', -8.3, -2.9, { rot: 270 }), mode === 'home' ? [f('robot.dock', -2.7, 5.0, { rot: 270 }), f('robot.dock', -2.7, 6.0, { rot: 270 }), f('robot', -1.0, 5.6)]
      : [array(f('wc.cubicle', -2.8, 0.9, { rot: 270 }), { ny: 3, dy: 1.0 }), f('wc.accessible', -2.75, 4.85)]]),
  };
}
/** Joint risers: the wet stack of the two sleeping wings. */
const jointSpaces = (y0 = 0) => [0, 1, 2].map((s) => space(`J${s}`, 'riser', joint(s, y0, 7.2), { name: 'Riser', label: false }));
const merge = (...gs) => ({ spaces: gs.flatMap((g) => g.spaces || []), doors: gs.flatMap((g) => g.doors || []), windows: gs.flatMap((g) => g.windows || []), furniture: gs.flatMap((g) => g.furniture || []), notes: gs.flatMap((g) => g.notes || []) });
const homeCorePieces = () => merge(gapSpaces(0, 'home'), gapSpaces(1, 'home'), endSpaces(0, 'home'), endSpaces(1, 'home'), { spaces: jointSpaces() });
// plates
const corePlates = () => [GAPS[0].poly(DECK[0], 7.2), GAPS[1].poly(DECK[0], 7.2), endPlate(0), endPlate(1), ...[0, 1, 2].map((s) => joint(s, 0, 7.2))];
const deckPieces = (s) => {
  const a = 2 * s, b = 2 * s + 1;
  return [barRect(a, 0, DECK[0], L, 2.4), joint(s, DECK[0], DECK[1]), barRect(b, 0, DECK[0], L, 2.4)];
};
const bridge = (i, x, w) => barRect(i, x, DECK[1], w, -DECK[1]);

// ================================================================ HOME FLOORS
/** A deck floor: six deck homes and the pods of the six skip-stop homes a flight below (deck A) or above (deck B). */
function deckFloor({ id, name, levels, pods, podPart, description }) {
  const decks = [0, 1, 2].map((s) => space(`deck${s}`, 'gallery', [...deckPieces(s), bridge(2 * s, 13.4, 5.0), bridge(2 * s + 1, 13.4, 5.0)], {
    open: true, landing: `seg${s}`, name: 'Deck', note: s === 1 ? 'Four front doors between the lifts; planters along the rail' : 'Four front doors on this stretch',
  }));
  const cp = homeCorePieces();
  const deckDoors = [0, 1, 2].flatMap((s) => {
    const ends = s === 0 ? [['X0lobby', 0], ['K0lobby', 1]] : s === 1 ? [['K0lobby', 2], ['K1lobby', 3]] : [['K1lobby', 4], ['X1lobby', 5]];
    return ends.map(([lob, i]) => door(`deck${s}`, lob, { kind: 'opening', w: 2.0, at: BARS[i].W(0, (DECK[0] + DECK[1]) / 2) }));
  });
  // planters and benches on the deck: a seat within 15 m of every front door, the planted slot below the rail
  const deckFurniture = [0, 1, 2, 3, 4, 5].flatMap((i) => onBar(i, [
    f('planter', 3.0, DECK[0] + 0.05, { w: 3.0 }), f('bench', 7.6, DECK[0] + 0.05), f('bench', 20.4, DECK[0] + 0.05), f('planter', 23.0, DECK[0] + 0.05, { w: 3.0 }), f('plant', 27.5, DECK[0] + 0.1),
  ]));
  return floor({
    id, name, levels, every: 5, height: 3.6, description,
    plate: [...BARS.map((_, i) => barPoly(i)), ...corePlates(), ...[0, 1, 2].flatMap(deckPieces), ...[0, 1, 2, 3, 4, 5].map((i) => bridge(i, 13.4, 5.0))],
    units: [...DECK_TYPES.map((t, i) => placeOn(i, t)), ...pods.map((t, i) => placeOn(i, t, { part: podPart }))],
    spaces: [...decks, ...cp.spaces],
    doors: [...cp.doors, ...deckDoors],
    windows: cp.windows,
    furniture: [...cp.furniture, ...deckFurniture],
    notes: [note('Front doors in pairs: a deck home and the pod of a home a flight away', BARS[2].W(16, -5.2))],
  });
}
/** A floor of skip-stop homes: no corridor at all; every home is entered from the deck a flight away. */
function skipFloor({ id, name, levels, types, part, description }) {
  const cp = homeCorePieces();
  return floor({
    id, name, levels, every: 5, height: 3.6, description,
    plate: [...BARS.map((_, i) => barPoly(i)), ...corePlates()],
    units: types.map((t, i) => placeOn(i, t, { part })),
    spaces: cp.spaces, doors: cp.doors, windows: cp.windows, furniture: cp.furniture,
  });
}
const downFloor = skipFloor({ id: 'down', name: 'Walk-down homes', levels: [3, 23], types: DOWN_TYPES, part: 0,
  description: 'Six homes a private flight below the deck: the Night owls and the Players. No corridor on this floor at all: every home runs from north window to south loggia, and its front door is in a pod on the deck above.' });
const deckA = deckFloor({ id: 'deckA', name: 'Deck homes (lower deck)', levels: [4, 24], pods: DOWN_TYPES, podPart: 1,
  description: 'The lower access deck of the neighbourhood. Six deck homes (A Maker, D quiet and step-free, B Host) and the six pods of the walk-down homes below. Twelve front doors in four-door stretches between the lift lobbies and the end stairs.' });
const deckB = deckFloor({ id: 'deckB', name: 'Deck homes (upper deck)', levels: [6, 26], pods: UP_TYPES, podPart: 0,
  description: 'The upper access deck, a flight above the club floor. Six deck homes and the pods of the six walk-up homes above.' });
const upFloor = skipFloor({ id: 'up', name: 'Walk-up homes', levels: [7, 27], types: UP_TYPES, part: 1,
  description: 'Six homes a private flight above the upper deck: the Movers and the Players. The quietest floor of each neighbourhood: nobody walks past.' });

// ================================================================ SHARED FLOORS
// Above the street the shared floors have a glazed GALLERY where the home floors have their deck (bar-local y -3.3..-0.9, 0.9 m off the
// wall, so every room keeps its north windows over a planted slot), reached from the lift lobbies; each room is entered by its own short
// bridge across the slot. Rooms take the bar to y = 14.4 and a covered terrace runs along the south (y 14.4..16.8), joined across each gap.
const galOf = (i) => `gal${i >> 1}`;
const terOf = (i) => (i === 0 ? 'tW' : i === 5 ? 'tE' : i <= 2 ? 'tK0' : 'tK1');
const TERRACE_Y = 14.4;
/** Windows along a wall of a shared room from x0 to x1 at height y, keeping clear of the doors. */
function wallWindows(id, edge, x0, x1, y, avoid, { w = 1.8, bay = 3.0, kind } = {}) {
  const out = [];
  const n = Math.max(1, Math.floor((x1 - x0 - 1.2) / bay));
  for (let k = 0; k < n; k++) {
    const x = x0 + (x1 - x0) * (k + 0.5) / n;
    if (avoid.some((d) => Math.abs(d - x) < w / 2 + 1.1)) continue;
    out.push(win(id, edge, { w: Math.min(w, (x1 - x0) / n - 0.6), at: [x, y], kind }));
  }
  return out;
}
/**
 * A shared room in bar-local coordinates. n: x positions of doors in the north wall (to the gallery; to the street on the ground floor),
 * s: x positions of doors in the south wall (glazed, to the terrace; to the Sun Court on the ground floor). Windows fill the rest.
 */
function sroom(ctx, id, type, r, opts = {}, furniture = []) {
  const { n = [], s = [], wN = true, wS = true, nw = 1.6, ...rest } = opts;
  const x0 = r[0][0], y0 = r[0][1], x1 = r[2][0], y1 = r[2][1];
  const doors = [], windows = [];
  for (const x of n) doors.push(ctx.ground ? door(id, 'out', { kind: 'double', w: 1.8, at: [x, y0], into: id }) : door(ctx.gal, id, { kind: nw > 1.2 ? 'double' : 'hinged', w: nw, at: [x, y0], into: id }));
  const south = ctx.ground ? 16.8 : ctx.full ? 16.8 : TERRACE_Y;
  for (const x of s) doors.push(ctx.ground || ctx.full ? door(id, 'out', { kind: 'double', w: 1.8, at: [x, y1], into: id }) : door(id, ctx.ter, { kind: 'glazed', w: 2.4, at: [x, y1] }));
  if (wN && y0 === 0) windows.push(...wallWindows(id, 'N', x0, x1, 0, n));
  if (wS && Math.abs(y1 - south) < 1e-6 && !(ctx.full && !ctx.ground && false)) windows.push(...wallWindows(id, 'S', x0, x1, y1, ctx.ground || ctx.full ? s : []));
  return { spaces: [space(id, type, r, { zone: rest.access === 'open' ? 'public' : undefined, ...rest })], doors, windows, furniture: [furniture].flat(), bridges: ctx.ground ? [] : n };
}
const grp = (...gs) => ({ spaces: gs.flatMap((g) => g.spaces || []), doors: gs.flatMap((g) => g.doors || []), windows: gs.flatMap((g) => g.windows || []), furniture: gs.flatMap((g) => g.furniture || []), notes: gs.flatMap((g) => g.notes || []), bridges: gs.flatMap((g) => g.bridges || []) });

/**
 * A shared floor. bars[i](ctx) gives bar i's rooms (or null: a void over the climbing hall); lowers[k](ctx) the room in the south half of gap k.
 * ground: the street floor (doors to the street and the Sun Court, no gallery); full: rooms run the whole depth (no terrace).
 */
function sharedFloor({ id, name, levels, height, ground = false, full = false, bars, lowers, description, acoustic, access, notes = [], states, sightlines, extra = {} }) {
  const terrace = !ground && !full;
  const pieces = [], bridges = [[], [], [], [], [], []];
  bars.forEach((fn, i) => {
    if (!fn) return;
    const ctx = { i, gal: galOf(i), ter: terOf(i), ground, full };
    const g = grp(...[fn(ctx)].flat());
    bridges[i].push(...g.bridges);
    pieces.push({ spaces: onBar(i, g.spaces), doors: onBar(i, g.doors), windows: onBar(i, g.windows), furniture: onBar(i, g.furniture), notes: onBar(i, g.notes) });
  });
  const lowerPoly = (k) => GAPS[k].poly(7.2, terrace ? TERRACE_Y : D);
  (lowers || []).forEach((fn, k) => { if (fn) pieces.push(fn({ k, poly: lowerPoly(k), ground, full, ter: `tK${k}` })); });
  const cp = merge(gapSpaces(0, ground ? 'ground' : 'shared'), gapSpaces(1, ground ? 'ground' : 'shared'), endSpaces(0, 'shared'), endSpaces(1, 'shared'), { spaces: jointSpaces() });
  const plate = [...BARS.map((_, i) => barPoly(i)), ...corePlates(), GAPS[0].poly(7.2, D), GAPS[1].poly(7.2, D)];
  const spaces = [...cp.spaces], doors = [...cp.doors];
  if (!ground) {
    for (let sg = 0; sg < 3; sg++) {
      const br = [2 * sg, 2 * sg + 1].flatMap((i) => bridges[i].map((x) => bridge(i, x - 0.9, 1.8)));
      spaces.push(space(`gal${sg}`, 'gallery', [...deckPieces(sg), ...br], { name: 'Gallery', glazed: true, landing: `seg${sg}`, note: sg === 1 ? 'Glazed, heated, hung off the north wall over a planted slot' : null }));
      plate.push(...deckPieces(sg), ...br);
      const ends = sg === 0 ? [['X0lobby', 0], ['K0lobby', 1]] : sg === 1 ? [['K0lobby', 2], ['K1lobby', 3]] : [['K1lobby', 4], ['X1lobby', 5]];
      doors.push(...ends.map(([lob, i]) => door(`gal${sg}`, lob, { kind: 'opening', w: 2.0, at: BARS[i].W(0, (DECK[0] + DECK[1]) / 2) })));
    }
    if (terrace) {
      const t = (i) => barRect(i, 0, TERRACE_Y, L, D - TERRACE_Y);
      spaces.push(
        ...(bars[0]?.isVoid ? [] : [space('tW', 'roofgarden', [t(0)], { name: 'Terrace', covered: true, planting: 0.15, label: false })]),
        space('tK0', 'roofgarden', [t(1), GAPS[0].poly(TERRACE_Y, D), t(2)], { name: 'Terrace', covered: true, planting: 0.15, note: 'Under the balconies of the floor above; out of the rain' }),
        space('tK1', 'roofgarden', [t(3), GAPS[1].poly(TERRACE_Y, D), t(4)], { name: 'Terrace', covered: true, planting: 0.15 }),
      );
      if (!bars[5]?.isVoid) spaces.push(space('tE', 'roofgarden', [t(5)], { name: 'Terrace', covered: true, planting: 0.15, label: false }));
    }
  } else {
    // the street floor: the lift lobbies are the residents' and the public's front doors; the end stairs give onto the street
    doors.push(...[0, 1].flatMap((k) => onGap(k, [door(`K${k}lobby`, 'out', { kind: 'double', w: 2.4, at: [-1.6, 0], into: `K${k}lobby` })])));
    doors.push(...[0, 1].flatMap((e) => onBar(END[e], [door(`X${e}lobby`, 'out', { kind: 'double', w: 1.8, at: [-3.9, DECK[0]], into: `X${e}lobby` })])));
  }
  const all = merge(...pieces, extra);
  return floor({
    id, name, levels, height, description, acoustic, access, plate, notes: [...all.notes, ...notes], states, sightlines,
    spaces: [...spaces, ...all.spaces], doors: [...doors, ...all.doors], windows: [...cp.windows, ...all.windows], furniture: [...cp.furniture, ...all.furniture],
  });
}
/** The room in the south half of a gap: a wedge between two bar ends, entered from the passage behind the cores. */
function lowerRoom(ctx, id, type, opts = {}, furniture = []) {
  const { toTerrace = true, fromPassage = true, out = true, ...rest } = opts;
  const k = ctx.k;
  const doors = fromPassage ? onGap(k, [door(`K${k}pass`, id, { kind: 'double', w: 1.6, at: [0.2, Y_BOT], into: id })]) : [];
  const south = ctx.ground || ctx.full ? D : TERRACE_Y;
  const mid = GAPS[k].poly(south, south); // the south edge's ends
  const c = [(mid[0][0] + mid[1][0]) / 2, (mid[0][1] + mid[1][1]) / 2];
  if (!ctx.ground && !ctx.full && toTerrace) doors.push(door(id, ctx.ter, { kind: 'glazed', w: 2.4, at: c }));
  if ((ctx.full || ctx.ground) && out) doors.push(door(id, 'out', { kind: 'double', w: 1.8, at: c, into: id }));
  const windows = !ctx.ground && !ctx.full && toTerrace ? [] : [win(id, { facing: GAPS[k].psi + 180 }, { w: 3.0, at: [c[0] + 2.4 * Math.cos(GAPS[k].psi * RAD), c[1] + 2.4 * Math.sin(GAPS[k].psi * RAD)] })];
  if (!ctx.ground && !ctx.full && toTerrace) windows.push(win(id, { facing: GAPS[k].psi + 180 }, { w: 2.4, at: [c[0] - 3.0 * Math.cos(GAPS[k].psi * RAD), c[1] - 3.0 * Math.sin(GAPS[k].psi * RAD)] }));
  return { spaces: [space(id, type, [ctx.poly], { zone: rest.access === 'open' ? 'public' : undefined, ...rest })], doors, windows, furniture: onGap(k, [furniture].flat()) };
}

// ================================================================ WHAT THE OPEN ROOMS ARE (phase H6)
// HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance" (the user, 4 December 2026: "yeah keep it there should be random things
// like bowling alleys or chem labs or manufacturing centers"). Every open room is one of two kinds, and none declares a catchment:
//   DEM  a whole standard venue of the city's services model from the block's list (blockVenues(): restaurants and cafes, the corner
//        grocer, the community hall and workshop, the hall of quiet). Who it serves is the model's figure, shown on the page.
//   AB   a long-tail venue from the catalogue (src/data/venues-abundance.js), sized for what it holds. Supply beyond measured demand:
//        no catchment and no utilisation is claimed for it.
// capacity is what the drawn room holds: the largest capacity whose catalogue standard fits inside the drawn area (capFor), so every
// long-tail room is 1.00 to 1.25 times its standard. Kits draw that capacity: nine lanes are nine lanes.
const HOT = new Set(['moderate', 'high']);
/** The largest capacity of a catalogue venue whose standard area fits inside a drawn area (the catalogue's minimum if none does). */
export function capFor(venue, area) {
  const v = VENUE_BY_ID[venue];
  let c = v.cap.min;
  for (let k = v.cap.min; k <= v.cap.max; k++) if (areaFor(v, k) <= area + 1e-6) c = k;
  return c;
}
const AB = (venue, capacity, extra = {}) => ({ access: 'open', basis: 'abundance', venue, capacity, ...(HOT.has(VENUE_BY_ID[venue].hazard) ? { compartment: true } : {}), ...extra });
// Restaurants, cafes and bars are one services type ("Restaurant or cafe", 300 m2, one per 432 people): every room of it in the building
// is one pool, declared once as a count of whole standard venues. The block needs 12.8 within a 5-minute walk; this building draws 9.
const RESTAURANTS = 9;
const DEM = (venue, extra = {}) => ({ access: 'open', basis: 'demand', venue, count: 1, ...extra });
const REST = (extra = {}) => DEM('restaurants', { count: RESTAURANTS, ...extra });
const COMMUNITY = (extra = {}) => DEM('community-halls', extra);
const QUIET = (extra = {}) => DEM('worship', extra);

// ---------------------------------------------------------------- kit helpers (bar-local; r is the room: { x, y, w, h })
const sub = (r, x0, y0, w, h) => rect(r.x + x0, r.y + y0, w ?? r.w - x0, h ?? r.h - y0);
const g = (r, kind, o = {}, x0 = 0, y0 = 0, w, h) => gridFill(sub(r, x0, y0, w, h), kind, o);
const at = (r, kind, dx, dy, o = {}) => f(kind, r.x + dx, r.y + dy, o);
const wall = (r, side, kind, along, o = {}) => against(rect(r.x, r.y, r.w, r.h), side, kind, along, o);
/** Label the first piece of a group (the rest stay unlabelled, so a plan is not a wall of words). */
const lab = (items, label) => { const a = [items].flat(9); if (a.length) a[0] = { ...a[0], label }; return a; };
/** n pieces in a row from (dx, dy), step sx, sy. */
const line = (r, kind, n, dx, dy, sx, sy = 0, o = {}) => Array.from({ length: n }, (_, i) => at(r, kind, dx + i * sx, dy + i * sy, o));
const fence = (r, dx, dy, w, h) => [at(r, 'guardrail', dx, dy, { w }), at(r, 'guardrail', dx, dy + h, { w }), at(r, 'guardrail', dx, dy, { w: h, rot: 90 }), at(r, 'guardrail', dx + w, dy, { w: h, rot: 90 })];

/**
 * Rows of n pieces (w x d as drawn) set side by side, with a 1.0 m aisle between rows, a 1.0 m walk along each end and y0 of floor
 * before the first row: every piece can be reached on a 0.9 m path from the door. The block of rows is centred across the room.
 */
function rows(r, kind, n, w, d, { x0 = 0, y0 = 1.0, W = r.w - x0, H = r.h - y0 - 1.0, aisle = 1.0, end = 1.0, o = {}, label } = {}) {
  const per = Math.max(1, Math.floor((W - 2 * end + 1e-6) / w)), nr = Math.max(1, Math.floor((H + aisle + 1e-6) / (d + aisle)));
  const out = [];
  for (let j = 0; j < nr && out.length < n; j++) {
    const k = Math.min(per, n - out.length), xs = r.x + x0 + (W - k * w) / 2;
    for (let i = 0; i < k; i++) out.push(f(kind, xs + i * w, r.y + y0 + j * (d + aisle), { w, d, ...o }));
  }
  return label ? lab(out, label) : out;
}
/** Islands (or tables) in a grid with 1.0 m all round: reachable from every side. */
const isles = (r, kind, n, w, d, { x0 = 0, y0 = 1.0, W = r.w - x0, H = r.h - y0 - 1.0, o = {}, label } = {}) =>
  lab(gridFill(sub(r, x0, y0, W, H), kind, { dx: w + 1.0, dy: d + 1.0, margin: 0, max: n, w, d, ...o }), label);
/** Keep north-wall pieces clear of the door at the middle of the north wall: from the east end. */
const NE = (r, kind, o = {}) => wall(r, 'N', kind, -0.4, o);
const SW = (r, kind, o = {}) => wall(r, 'S', kind, 0.4, o);
const SE = (r, kind, o = {}) => wall(r, 'S', kind, -0.4, o);

// What each venue looks like inside, drawn to scale for its capacity c. Every kit stays inside its room, keeps the doors at the middle of
// the north and south walls clear, and leaves a 0.9 m way to every piece.
const KIT = {
  // ---- making and manufacturing
  'machine-shop': (r, c) => [rows(r, 'lathe', 4, 2.2, 0.7, { y0: 1.4, H: 0.7, label: 'lathes' }), rows(r, 'printer', 4, 1.6, 1.2, { y0: 3.2, H: 1.2, end: 1.2, label: 'mills' }),
    rows(r, 'workbench', Math.max(2, Math.round((c - 8) / 2)), 2.0, 0.75, { y0: 5.6, H: 6.0, label: 'fitting benches' }), lab(SE(r, 'cupboard', { w: 1.8, d: 0.6 }), 'swarf bins'),
    lab(at(r, 'robot.dock', 0.4, r.h - 1.0), 'robot: bar stock and swarf'), at(r, 'robot', 1.6, r.h - 1.8)],
  'robot-cell': (r, c) => Array.from({ length: c }, (_, i) => { const cx = 0.6 + (i % 2) * (r.w / 2), cy = 1.4 + Math.floor(i / 2) * 7.4, w = r.w / 2 - 1.2, h = 5.4;
    return [fence(r, cx, cy, w, h), at(r, 'robot', cx + w / 2 - 0.25, cy + h / 2 - 0.3, { label: i === 0 ? 'arm' : undefined }), at(r, 'printer', cx + 0.4, cy + 0.4, { w: 2.0, d: 1.4, label: i % 2 ? 'CNC router' : 'CNC mill' }), at(r, 'desk', cx + w - 1.6, cy + h + 0.15, { w: 1.5, label: i === 0 ? 'program from outside the fence' : undefined })]; }),
  woodshop: (r, c) => [lab(at(r, 'tablesaw', 1.0, 1.4, { w: 1.8, d: 1.8 }), 'panel saw'), lab(at(r, 'tablesaw', 6.8, 1.4), 'bandsaw'),
    rows(r, 'workbench', Math.min(12, Math.ceil(c / 2)), 2.0, 0.75, { y0: 4.4, H: 8.2, label: 'benches, two to a bench' }),
    lab(SW(r, 'shelves', { w: 3.2, d: 0.9 }), 'timber'), lab(SE(r, 'cupboard', { w: 1.8, d: 0.9 }), 'dust extractor')],
  foundry: (r, c) => [lab(line(r, 'kiln', c, 1.0, 2.0, 2.2, 0, { w: 1.4, d: 1.4 }), 'furnaces under the hood'), at(r, 'hood', 0.6, 1.6, { w: c * 2.2 + 0.6, d: 2.2 }),
    lab(at(r, 'sandpit', 1.2, 6.0, { w: r.w - 2.4, d: 5.0 }), 'pouring floor (sand)'), lab(at(r, 'robot', 2.0, 12.4), 'robot pours'), at(r, 'robot.dock', 0.4, r.h - 1.0), lab(SE(r, 'shelves', { w: 2.4, d: 0.6 }), 'moulds')],
  forge: (r, c) => [lab(line(r, 'kiln', c, 0.8, 1.4, 0, 2.4, { w: 1.2, d: 1.2 }), 'forges'), lab(line(r, 'table.side', c, 3.2, 1.7, 0, 2.4, { w: 0.6, d: 0.6 }), 'anvils'),
    lab(at(r, 'plunge', 5.2, 3.0, { w: 1.2, d: 1.2 }), 'quench'), lab(at(r, 'printer', 4.4, 12.0, { w: 1.4, d: 1.0 }), 'power hammer'), at(r, 'robot', 1.6, 12.4)],
  'glass-hot-shop': (r, c) => [lab(line(r, 'kiln', 2, 1.0, 1.2, 2.6, 0, { w: 1.8, d: 1.8 }), 'furnaces'), lab(rows(r, 'oven.deck', c, 1.4, 1.0, { x0: 6.4, y0: 1.6, H: 1.0, end: 0.6 }), 'glory holes'),
    rows(r, 'workbench', c, 2.0, 0.75, { y0: 5.0, H: 6.5, label: 'gaffers’ benches' }), lab(SW(r, 'cupboard', { w: 3.6, d: 1.2 }), 'annealers'), lab(at(r, 'robot', r.w - 2.0, 12.6), 'robot charges the furnace')],
  'fab-lab': (r, c) => [rows(r, 'printer', 3 * c, 1.0, 0.8, { y0: 1.4, H: 0.8, label: '3-D printers' }), lab(at(r, 'printer', 1.0, 3.6, { w: 1.6, d: 1.0 }), 'laser cutter'), lab(at(r, 'printer', 4.4, 3.6, { w: 2.4, d: 1.4 }), 'CNC router'),
    lab(at(r, 'printer', 8.6, 3.6, { w: 1.2, d: 1.0 }), 'vinyl'), rows(r, 'desk', 8, 1.5, 1.25, { y0: 6.4, H: 7.0, label: 'design desks' })],
  'stone-yard': (r, c) => [isles(r, 'cupboard', c, 1.0, 1.0, { y0: 1.4, H: 10.4, label: 'bankers' }), lab(SW(r, 'shelves', { w: 2.8, d: 1.2 }), 'blocks'), lab(at(r, 'robot', r.w - 1.6, 13.6), 'robot lifts the blocks')],
  boatyard: (r, c) => [lab(line(r, 'rug', c, 1.4, 2.0, 3.6, 0, { w: 2.2, d: 7.4 }), 'hull on the stocks'), lab(wall(r, 'E', 'workbench', 13.8, { w: 2.0 }), 'resin bench'), lab(SW(r, 'cupboard', { w: 1.2, d: 0.6 }), 'flammables'), at(r, 'robot', 3.6, 14.4)],
  pottery: (r, c) => [rows(r, 'wheel', Math.ceil(c / 2), 0.8, 0.8, { y0: 1.2, H: 5.4, aisle: 1.0, label: 'wheels' }), rows(r, 'workbench', Math.ceil(c / 6), 2.0, 0.75, { y0: 8.0, H: 2.6, label: 'hand-building' }),
    lab(line(r, 'kiln', 2, 1.0, r.h - 1.6, 1.8, 0), 'kilns, vented out'), lab(SE(r, 'sink'), 'clay trap')],
  jewellery: (r, c) => [rows(r, 'desk', c, 1.5, 1.25, { y0: 1.4, H: r.h - 3.0, end: 0.9, label: 'benches, each with a torch' }), lab(wall(r, 'W', 'cupboard', r.h - 2.2, { w: 1.2, d: 0.6 }), 'acids, ventilated')],
  'electronics-lab': (r, c) => [rows(r, 'desk', c, 1.5, 1.25, { y0: 1.4, H: r.h - 3.0, end: 0.9, label: 'benches with fume extract' }), lab(wall(r, 'E', 'shelves', r.h - 2.4, { w: 1.8, d: 0.5 }), 'parts')],
  'textile-loom': (r, c) => [rows(r, 'loom', Math.ceil(c / 2), 1.4, 1.2, { y0: 1.4, H: 6.0, end: 0.9, label: 'looms' }), rows(r, 'sewing', Math.floor(c / 2), 1.2, 1.1, { y0: 7.8, H: 5.4, end: 0.9, label: 'sewing and knitting' })],
  'print-shop': (r, c) => [rows(r, 'printer', c, 1.4, 1.0, { y0: 1.4, H: 7.0, end: 1.2, label: 'presses' }), lab(at(r, 'table.long', 1.6, 9.2, { w: 3.6, label: null }), 'setting table'), lab(wall(r, 'E', 'shelves', r.h - 2.4, { w: 1.8, d: 0.6 }), 'paper')],
  'bike-workshop': (r, c) => [rows(r, 'bike', c, 0.6, 1.8, { y0: 1.4, H: 8.4, aisle: 1.0, end: 1.0, label: 'work stands' }), lab(SW(r, 'workbench', { w: 2.4 }), 'wheel truing'), SE(r, 'toolwall', { w: 2.0 })],
  'leather-upholstery': (r, c) => [rows(r, 'workbench', c, 2.0, 0.75, { y0: 1.4, H: r.h - 3.0, end: 0.9, label: 'benches' })],
  bookbinding: (r, c) => [rows(r, 'workbench', c, 1.6, 0.75, { y0: 1.4, H: r.h - 3.2, end: 0.9, label: 'binding benches' }), lab(wall(r, 'E', 'printer', r.h - 1.6, { w: 1.0, d: 0.8 }), 'press')],
  'food-production': (r, c) => [lab(line(r, 'island', c, 2.0, 1.6, 0, 2.6, { w: r.w - 4.0, d: 1.0 }), 'production lines'), lab(wall(r, 'E', 'range', 1.2, { w: 1.4 }), 'ranges'), lab(SE(r, 'fridge', { w: 1.4 }), 'cold room'), at(r, 'robot', 1.0, r.h - 1.6)],
  brewery: (r, c) => [lab(line(r, 'kiln', 3, 1.2, 1.4, 2.4, 0, { w: 1.6, d: 1.6 }), 'mash, boil, whirlpool'), isles(r, 'kiln', Math.ceil(c / 2), 1.3, 1.3, { y0: 4.2, H: 7.0, label: 'fermenters' }), lab(SW(r, 'shelves', { w: 3.6, d: 0.9 }), 'kegs'), at(r, 'robot', r.w - 1.6, r.h - 1.5)],
  'drone-cage': (r, c) => [fence(r, 0.6, 0.9, r.w - 1.2, 11.6), lab(at(r, 'rug', 0.9, 1.2, { w: r.w - 1.8, d: 11.0 }), c > 1 ? 'two netted flight cages' : 'netted flight cage'), c > 1 ? at(r, 'cubicle.partition', 0.6, 6.7, { w: r.w - 1.2 }) : [], lab(line(r, 'desk', 2, 1.0, 13.4, 4.0), 'pilots')],
  // ---- science
  'chem-lab': (r, c) => [isles(r, 'island', Math.ceil(c / 8), 2.6, 1.2, { y0: 1.4, H: 8.6, label: 'benches with gas and sinks' }), lab(line(r, 'cupboard', 2, 0.0, 10.4, 0, 1.5, { w: 1.4, d: 0.8, rot: 270 }), 'fume cupboards')],
  'chem-store': (r) => [lab(wall(r, 'E', 'shelves', 1.0, { w: 3.6, d: 0.6 }), 'locked, ventilated chemical store'), lab(wall(r, 'E', 'counter', 6.4, { w: 2.4, d: 0.6 }), 'prep')],
  'bio-lab': (r, c) => [rows(r, 'island', Math.ceil(c / 2), 2.6, 0.8, { y0: 1.6, H: 8.4, aisle: 1.6, end: 1.2, label: 'bench places (NIH 3.35 m module)' }), lab(SW(r, 'cupboard', { w: 1.8, d: 0.8 }), 'biosafety cabinet'),
    lab(SE(r, 'cupboard', { w: 1.2, d: 0.9 }), 'autoclave'), lab(wall(r, 'N', 'sink', 0.4), 'hand wash'), lab(at(r, 'robot', r.w - 1.4, r.h - 2.4), 'robot preps media')],
  'physics-lab': (r, c) => [isles(r, 'island', Math.ceil(c / 4), 1.8, 1.2, { y0: 1.4, H: 8.0, label: 'benches' }), lab(at(r, 'counter', 1.0, r.h - 3.2, { w: r.w - 2.0, d: 1.2 }), 'optical table (dark bay)')],
  microscopy: (r, c) => [rows(r, 'desk', Math.ceil(c / 2), 1.5, 1.25, { y0: 1.4, H: r.h - 2.4, end: 1.0, label: 'microscopes, two to a bench' })],
  'radio-room': (r, c) => [rows(r, 'desk', c, 1.5, 1.25, { y0: 1.4, H: r.h - 2.4, end: 0.9, label: 'operating positions' })],
  'materials-lab': (r, c) => [lab(line(r, 'printer', Math.min(c, 4), 1.0, 1.4, 0, 2.6, { w: 1.4, d: 1.4 }), 'test rigs'), lab(at(r, 'printer', r.w - 2.6, 1.4, { w: 1.6, d: 2.2 }), 'tensile frame'), lab(SE(r, 'workbench'), 'specimen prep')],
  hydroponics: (r, c) => [rows(r, 'shelves', c, 2.4, 0.7, { y0: 1.4, H: r.h - 2.6, label: 'racks under lights' })],
  'aquarium-lab': (r, c) => [rows(r, 'plunge', c, 1.2, 0.8, { y0: 1.4, H: r.h - 2.4, end: 1.0, label: 'tanks' })],
  'planetarium-small': (r, c) => [lab(at(r, 'trampoline', -3.75, 12.0, { w: 7.5, d: 7.5 }), `dome, ${c} seats`)],
  // ---- play and sport
  bowling: (r, c) => { const lane = 1.69; return [Array.from({ length: c }, (_, i) => at(r, 'path', 5.0, 0.3 + i * lane + (lane - 1.07) / 2, { w: 21.4, d: 1.07, label: i === 0 ? `lane 1 of ${c}` : i === c - 1 ? `lane ${c}` : undefined })),
    lab(at(r, 'cupboard', 26.4, 0.3, { w: 2.4, d: c * lane }), 'pinsetters'), lab(at(r, 'robot', 29.1, 12.0), 'robot aisle'), lab(at(r, 'rug', 1.6, 0.3, { w: 3.0, d: c * lane }), 'approach')]; },
  'bowling-concourse': (r) => [lab(at(r, 'bar.counter', -5.6, 12.2), 'shoes and balls'), lab(at(r, 'shelves', 2.6, 12.0, { w: 2.4, d: 0.6 }), 'ball racks'), at(r, 'sofa.3', -2.6, 15.6), at(r, 'table.coffee', -2.0, 17.0)],
  'roller-rink': (r, c) => [lab(at(r, 'rug', 1.2, 1.4, { w: r.w - 5.6, d: r.h - 2.8 }), `rink, ${c} skaters`), lab(line(r, 'bench', 3, r.w - 2.0, 2.0, 0, 4.4, { rot: 90 }), 'lacing benches'), lab(wall(r, 'E', 'shelves', r.h - 2.6, { w: 2.2, d: 0.6 }), 'skate hire')],
  badminton: (r, c) => line(r, 'playmat', c, 1.6, 1.7, 8.4, 0, { w: 6.1, d: 13.4, label: 'badminton court' }),
  circus: (r, c) => [lab(at(r, 'rug', 1.0, 1.4, { w: r.w - 2.0, d: 9.6 }), `crash mats under ${c} rigging points`), line(r, 'trampoline', Math.min(c, 4), 1.6, 2.2, 2.6, 0, { w: 1.6, d: 1.6 }), lab(SW(r, 'gym.rack'), 'aerial frame')],
  'film-stage': (r, c) => [lab(at(r, 'rug', 1.0, 1.4, { w: 11.0, d: 10.0 }), 'stage floor'), c > 1 ? lab(at(r, 'rug', 13.0, 1.4, { w: r.w - 14.0, d: 10.0 }), 'second set') : [], lab(at(r, 'screen', 1.0, 1.2, { w: 11.0 }), 'cyclorama'),
    lab(SW(r, 'desk', { w: 2.4 }), 'grading'), lab(SE(r, 'shelves', { w: 4.8, d: 0.9 }), 'grip and lights')],
  trampoline: (r, c) => [isles(r, 'trampoline', c, 2.2, 2.2, { y0: 1.2, H: r.h - 2.2, o: {}, label: `${c} trampolines` })],
  squash: (r, c) => Array.from({ length: c }, (_, i) => at(r, 'playmat', 0.3 + (i % 2) * 10.0, 0.6 + Math.floor(i / 2) * 6.6, { w: 9.75, d: 6.4, label: i === 0 ? 'squash court' : undefined })).concat(line(r, 'bench', 3, 1.4, r.h - 1.2, 6.6)),
  bouldering: (r, c) => [lab(wall(r, 'E', 'climbing.wall', 1.0, { w: r.h - 2.0 }), 'walls 4.5 m high'), wall(r, 'W', 'climbing.wall', 1.0, { w: 5.4 }), wall(r, 'W', 'climbing.wall', 10.4, { w: 5.4 }),
    lab(at(r, 'rug', 1.6, 2.2, { w: r.w - 3.4, d: r.h - 4.4 }), `matting; ${c} on the wall`)],
  'golf-sims': (r, c) => Array.from({ length: c }, (_, i) => { const bw = (r.w - 0.8) / c, x = 0.4 + i * bw; return [at(r, 'screen', x + 0.2, 1.4, { w: bw - 0.4 }), at(r, 'rug', x + 0.4, 6.4, { w: bw - 0.8, d: 1.6, label: i === 0 ? 'tee, 4 m from the screen' : undefined }), at(r, 'sofa.2', x + (bw - 1.6) / 2, 10.8)]; }),
  archery: (r, c) => [Array.from({ length: c }, (_, i) => at(r, 'path', 5.0, 0.6 + i * (r.h - 1.2) / c + 0.1, { w: 20.0, d: (r.h - 1.2) / c - 0.2, label: i === 0 ? `${c} lanes, 18 m` : undefined })),
    lab(at(r, 'guardrail', 4.8, 0.6, { rot: 90, w: r.h - 1.2 }), 'shooting line'), lab(at(r, 'cupboard', 25.2, 1.6, { w: 1.0, d: r.h - 3.4 }), 'bosses'), lab(at(r, 'screen', 28.4, 0.6, { rot: 90, w: r.h - 1.2 }), 'backstop net'), lab(wall(r, 'W', 'shelves', 4.0, { w: 3.6, d: 0.6 }), 'bows')],
  esports: (r, c) => [rows(r, 'desk', c, 1.4, 1.25, { y0: 1.4, H: r.h - 2.4, label: `${c} stations` })],
  'vr-arena': (r, c) => [lab(at(r, 'rug', 1.0, 1.6, { w: r.w - 2.0, d: 10.0 }), `play space, ${c} players`), lab(SE(r, 'shelves', { w: 3.6, d: 0.6 }), 'headsets charging')],
  'racing-sims': (r, c) => [rows(r, 'desk', c, 1.0, 2.0, { y0: 1.4, H: r.h - 2.4, end: 1.0, label: 'motion rigs' })],
  'table-tennis': (r, c) => [lab(Array.from({ length: c }, (_, i) => at(r, 'pingpong', 3.5 + i * 7.0 - 0.78, 5.8)), `${c} tables, 7 x 14 m each`), line(r, 'bench', c, 2.6, r.h - 1.4, 7.0)],
  dojo: (r, c) => [Array.from({ length: c }, (_, i) => at(r, 'rug', 0.8 + i * 14.4, 0.2, { w: 14.0, d: 14.0, label: i === 0 ? 'contest area 14 x 14 m' : undefined }))],
  boxing: (r, c) => [lab(at(r, 'stage', 2.0, 1.4, { w: 7.8, d: 7.8 }), 'ring'), lab(line(r, 'weights', 2, 1.0, 10.6, 4.4), 'bags and skipping floor')],
  fencing: (r, c) => [Array.from({ length: c }, (_, i) => at(r, 'path', 2.0, 0.8 + i * (r.h - 1.6) / c + 0.4, { w: 14.0, d: 1.6, label: i === 0 ? `${c} pistes` : undefined })), lab(wall(r, 'W', 'shelves', r.h - 4.4, { w: 3.6, d: 0.5 }), 'masks and blades')],
  'dance-studio': (r, c) => [lab(wall(r, 'E', 'mirrorwall', 'c', { w: r.h - 2.0 }), 'mirror wall'), lab(wall(r, 'W', 'barre', 1.2, { w: r.h - 3.6 }), 'barre'), at(r, 'piano.upright', r.w - 2.6, r.h - 1.2), lab(at(r, 'rug', 1.4, 1.6, { w: r.w - 3.0, d: r.h - 4.0 }), `sprung floor, ${c} dancers`)],
  'skate-bowl': (r, c) => [lab(at(r, 'rug', 2.4, 2.4, { w: r.w - 4.8, d: r.h - 4.8 }), c > 1 ? 'two bowls' : 'bowl, 2.4 m deep'), at(r, 'ramp', 0.6, 2.4, { w: 1.5, d: r.h - 4.8 }), at(r, 'ramp', r.w - 2.1, 2.4, { w: 1.5, d: r.h - 4.8, rot: 180 })],
  'batting-cages': (r, c) => Array.from({ length: c }, (_, i) => [at(r, 'path', 0.4, 0.4 + i * (r.h - 0.8) / c + 0.2, { w: 20.4, d: (r.h - 0.8) / c - 0.4, label: i === 0 ? `${c} nets, 20 m` : undefined }), i ? at(r, 'guardrail', 0.4, 0.4 + i * (r.h - 0.8) / c - 0.04, { w: 20.4 }) : []]),
  'mini-golf': (r, c) => [isles(r, 'lawn', c, 3.0, 2.2, { y0: 1.2, H: r.h - 2.2, label: `${c} holes` })],
  'escape-rooms': (r, c) => [Array.from({ length: c - 1 }, (_, i) => at(r, 'cubicle.partition', 0.0, (i + 1) * r.h / c, { w: r.w - 1.6 })), lab(line(r, 'table.side', c, 2.0, 1.2, 0, r.h / c), 'puzzles'), line(r, 'cupboard', c, r.w - 1.4, 0.4, 0, r.h / c, { w: 1.2 })],
  'board-games': (r, c) => [isles(r, 'table.dining4', c, 1.3, 1.9, { y0: 1.2, H: r.h - 2.2, label: `${c} tables` })],
  'model-railway': (r, c) => [lab(line(r, 'island', c, 1.0, 1.4, 0, 4.4, { w: r.w - 2.0, d: 2.4 }), 'layouts')],
  'spin-studio': (r, c) => [rows(r, 'gym.bike', Math.ceil(c * 0.7), 0.6, 1.2, { y0: 3.0, H: r.h - 6.4, label: 'bikes' }), rows(r, 'gym.rower', Math.floor(c * 0.3), 0.6, 2.4, { y0: r.h - 3.4, H: 2.4, label: 'ergs' }), lab(wall(r, 'W', 'stage', 1.0, { w: 1.6, d: 1.0 }), 'coach')],
  // ---- arts and performance
  'recording-studio': (r, c) => [lab(at(r, 'desk', 0.2, 1.6, { w: 1.5 }), 'control room'), at(r, 'cubicle.partition', 0.0, 3.4, { w: r.w - 1.0 }), lab(at(r, 'drums', 0.3, 5.0), `live room, ${c}`), at(r, 'piano.digital', 0.3, 8.4), at(r, 'cubicle.partition', 0.0, 10.4, { w: r.w - 1.0 }), lab(at(r, 'armchair', 0.3, 12.0), 'vocal booth')],
  'band-rooms': (r, c) => [Array.from({ length: c - 1 }, (_, i) => at(r, 'cubicle.partition', 0.0, (i + 1) * r.h / c, { w: r.w - 1.4 })), lab(line(r, 'drums', c, 0.6, 0.2, 0, r.h / c, { w: 1.4, d: 1.2 }), 'band rooms, box in box'), line(r, 'cupboard', c, r.w - 3.4, 0.2, 0, r.h / c, { w: 1.0, d: 0.6 })],
  'practice-rooms': (r, c) => { const k = Math.ceil(c / 2), h = r.h / k; return [Array.from({ length: k - 1 }, (_, i) => [at(r, 'cubicle.partition', 0.0, (i + 1) * h, { w: r.w / 2 - 0.7 }), at(r, 'cubicle.partition', r.w / 2 + 0.7, (i + 1) * h, { w: r.w / 2 - 0.7 })]),
    lab(line(r, 'piano.upright', k, 0.2, 0.3, 0, h, { w: 1.5 }), 'practice rooms'), line(r, 'piano.digital', Math.floor(c / 2), r.w - 1.6, 0.3, 0, h)]; },
  'podcast-booths': (r, c) => [Array.from({ length: c - 1 }, (_, i) => at(r, 'cubicle.partition', 0.0, (i + 1) * r.h / c, { w: r.w - 1.2 })), lab(line(r, 'table.side', c, 0.4, r.h / c - 0.9, 0, r.h / c, { w: 0.9, d: 0.6 }), 'booths')],
  'black-box': (r, c) => [lab(at(r, 'stage', 1.0, 3.4, { w: 10.0, d: 10.0 }), 'stage 10 x 10 m under the grid'), lab(at(r, 'seats.bank', 12.4, 1.4, { rot: 270, w: 13.6, d: 7.4 }), `${c} seats, raked`), lab(wall(r, 'E', 'desk', 6.0, { w: 2.4 }), 'control'),
    lab(at(r, 'costume.rail', 1.0, 1.2), 'wings and dressing rooms'), at(r, 'robot', 6.0, 14.6)],
  cinema: (r, c) => [lab(wall(r, 'S', 'screen', 'c', { w: r.w - 2.0 }), 'screen'), lab(at(r, 'seats.bank', 0.8, 1.6, { w: r.w - 1.6, d: r.h - 4.4, rot: 180 }), `${c} seats, raked`)],
  darkroom: (r, c) => [lab(line(r, 'counter', Math.ceil(c / 2), 0.0, 1.6, 0, 2.6, { rot: 270, w: 2.0 }), 'enlargers'), lab(wall(r, 'W', 'sink', r.h - 1.6), 'silver recovery')],
  gallery: (r, c) => [lab(line(r, 'screen', 4, 4.0, 3.0, 6.0, 0, { rot: 90, w: 6.4 }), 'hanging walls'), line(r, 'bench', 3, 6.6, 11.2, 7.0), lab(at(r, 'reception', 0.8, 1.6), `${c} m of wall`)],
  'painting-studio': (r, c) => [isles(r, 'easel', c, 0.7, 0.7, { y0: 1.2, H: r.h - 4.0, label: `${c} easels` }), lab(at(r, 'table.long', 1.0, r.h - 2.4, { w: 3.6, d: 1.0 }), 'model’s dais'), lab(wall(r, 'E', 'cupboard', r.h - 2.0, { w: 1.2 }), 'solvents')],
  'puppet-theatre': (r, c) => [lab(wall(r, 'S', 'stage', 'c', { w: Math.min(6.0, r.w - 1.6), d: 2.6 }), 'puppet stage'), lab(at(r, 'seats.bank', 0.6, 1.4, { w: r.w - 1.2, d: r.h - 5.2, rot: 180 }), `${c} seats`)],
  'choir-room': (r, c) => [lab(wall(r, 'W', 'piano.grand', 'c'), 'piano'), isles(r, 'seats', Math.ceil(c / 16), 4.4, 1.8, { x0: 3.0, y0: 1.2, H: r.h - 2.2, label: `${c} singers and players` })],
  karaoke: (r, c) => [lab(at(r, 'sofa.3', -2.4, 12.4), `${c} rooms off one bar`), at(r, 'screen', -2.0, 15.0, { w: 3.0 }), at(r, 'cubicle.partition', -4.4, 12.0, { rot: 90, w: 4.8 }), at(r, 'cubicle.partition', 2.4, 12.0, { rot: 90, w: 4.8 })],
  'drama-studio': (r, c) => [lab(at(r, 'rug', 1.0, 1.6, { w: r.w - 2.0, d: r.h - 4.4 }), `floor for ${c} players`), lab(SE(r, 'costume.rail'), 'costumes')],
  // ---- food and social
  'test-kitchen': (r, c) => [isles(r, 'island', Math.ceil(c / 4), 2.4, 1.0, { y0: 1.4, H: 8.8, label: `stations for ${c} cooks` }), lab(SW(r, 'range', { w: 1.4 }), 'ranges'), SE(r, 'fridge'), at(r, 'robot', 3.4, r.h - 1.2)],
  'bakery-school': (r, c) => [lab(line(r, 'oven.deck', 2, 0.4, 1.4, 1.8), 'deck ovens'), isles(r, 'island', Math.ceil(c / 4), 2.4, 1.0, { y0: 3.8, H: 8.6, label: `benches for ${c} bakers` }), lab(SE(r, 'shelves', { w: 2.4 }), 'flour, away from the ovens')],
  'wine-cellar': (r, c) => [lab(wall(r, 'E', 'shelves', 1.0, { w: 5.4, d: 0.5 }), 'racks'), wall(r, 'W', 'shelves', 1.0, { w: 5.4, d: 0.5 }), isles(r, 'table.dining6', Math.ceil(c / 6), 1.9, 1.9, { y0: 7.2, H: 5.6, label: `${c} tasting seats` })],
  'ferment-kitchen': (r, c) => [rows(r, 'counter', c, 2.0, 0.62, { y0: 1.4, H: 9.4, end: 0.9, label: 'stations' }), lab(wall(r, 'E', 'shelves', r.h - 2.6, { w: 1.8, d: 0.5 }), 'crocks and jars')],
  roastery: (r, c) => [lab(line(r, 'kiln', c, 1.0, 1.4, 2.0, 0, { w: 1.2, d: 1.2 }), 'roasters (afterburner flue)'), rows(r, 'shelves', 4, 2.0, 0.6, { y0: 4.6, H: 6.0, label: 'green beans' }), lab(wall(r, 'E', 'counter', r.h - 3.0, { w: 2.4 }), 'cupping')],
  'supper-club': (r, c) => [lab(wall(r, 'E', 'counter', 1.2, { w: 6.0 }), 'open kitchen'), isles(r, 'table.dining6', Math.ceil(c / 6), 1.9, 1.9, { x0: 0, W: r.w - 1.4, y0: 1.2, H: r.h - 2.2, label: `${c} covers` })],
  'tea-house': (r, c) => [isles(r, 'table.round', Math.ceil(c / 5), 2.1, 2.1, { y0: 1.4, H: r.h - 4.0, label: `${c} guests` }), lab(wall(r, 'E', 'counter', r.h - 3.0, { w: 1.8 }), 'forty teas')],
  // ---- quiet and care
  'reading-room': (r, c) => [lab(line(r, 'bookshelf', 4, 1.0, 1.4, 2.6, 0, { rot: 90, w: 3.6 }), 'shelves'), isles(r, 'table.long', Math.ceil(c / 8), 3.6, 1.9, { y0: 5.6, H: r.h - 7.0, label: `${c} reader seats` }), line(r, 'armchair', Math.max(2, Math.floor(r.w / 2.8) - 1), 1.0, r.h - 1.2, 2.8)],
  'writing-room': (r, c) => [lab(at(r, 'desk', -4.4, 11.8), `${c} carrels`), at(r, 'desk', -2.9, 11.8), at(r, 'desk', 1.8, 11.8), at(r, 'desk', -3.6, 14.2), at(r, 'desk', -2.1, 14.2), at(r, 'desk', -0.6, 14.2), at(r, 'desk', 0.9, 14.2), at(r, 'desk', 2.4, 14.2)],
  'sauna-change': (r) => [],
  'float-rooms': (r, c) => [Array.from({ length: c - 1 }, (_, i) => at(r, 'cubicle.partition', 0.0, (i + 1) * r.h / c, { w: r.w - 1.2 })), lab(line(r, 'plunge', c, 0.5, 0.6, 0, r.h / c, { w: 1.5, d: 2.5 }), 'float tanks'), line(r, 'shower.level', c, r.w - 2.4, 0.6, 0, r.h / c)],
  chapel: (r, c) => [rows(r, 'bench', Math.ceil(c / 3), 1.6, 0.45, { y0: 2.4, H: r.h - 3.4, aisle: 0.9, end: 0.9, label: `${c} seats` }), lab(SE(r, 'table.side', { w: 0.8, d: 0.6 }), 'a candle')],
  'listening-room': (r, c) => [lab(at(r, 'cupboard', -2.0, 16.0, { w: 4.0, d: 0.6, rot: 180 }), 'the speakers'), lab(line(r, 'armchair', Math.min(6, c), -4.4, 12.2, 1.5), `${c} seats`), line(r, 'armchair', Math.min(6, Math.max(0, c - 6)), -3.6, 13.8, 1.5)],
  hammam: (r, c) => [lab(at(r, 'sauna.tier', -5.0, 11.6, { w: 4.0, d: 2.0 }), `steam room, ${c} bathers`), lab(at(r, 'plunge', 2.6, 11.8), 'cold basin'), lab(at(r, 'massage', -1.0, 14.6, { rot: 90 }), 'the warm slab')],
  'nap-room': (r, c) => { const k = Math.ceil(c / 2), h = r.h / k; return [Array.from({ length: k - 1 }, (_, i) => [at(r, 'cubicle.partition', 0.0, (i + 1) * h, { w: 2.2 }), at(r, 'cubicle.partition', r.w - 2.2, (i + 1) * h, { w: 2.2 })]),
    lab(line(r, 'bed.single', k, 0.1, (h - 0.9) / 2, 0, h, { rot: 90 }), `${c} pods`), line(r, 'bed.single', Math.floor(c / 2), r.w - 2.1, (h - 0.9) / 2, 0, h, { rot: 90 })]; },
  // ---- growing and nature
  'mushroom-room': (r, c) => [lab(line(r, 'shelves', Math.ceil(c / 2), 0.0, 1.6, 0, 1.4, { rot: 270, w: 1.2, d: 0.6 }), 'racks, dark and damp'), line(r, 'shelves', Math.floor(c / 2), r.w - 0.6, 1.6, 0, 1.4, { rot: 90, w: 1.2, d: 0.6 })],
  'seed-library': (r, c) => [rows(r, 'cupboard', c, 1.2, 0.6, { y0: 1.4, H: r.h - 2.4, end: 0.9, label: `${c} cabinets` })],
  aquaponics: (r, c) => [lab(line(r, 'plunge', Math.min(c, 4), -4.6, 11.4, 2.4, 0, { w: 1.6, d: 1.2 }), 'fish tanks'), lab(line(r, 'growbed.standing', Math.min(c, 3), -4.6, 13.8, 3.0, 0, { rot: 90, w: 1.8 }), 'beds over them')],
  'potting-shed': (r, c) => [rows(r, 'workbench', c, 1.6, 0.75, { y0: 1.4, H: r.h - 2.4, end: 0.9, label: 'potting benches' })],
  'tropical-house': (r, c) => [isles(r, 'growbed.standing', c, 0.9, 2.4, { y0: 1.4, H: r.h - 5.0, label: `${c} benches, 28 degrees` }), lab(at(r, 'tree', 1.0, r.h - 3.4), 'banana')],
  observatory: (r, c) => Array.from({ length: c }, (_, i) => at(r, 'trampoline', 0.15, 1.2 + i * 5.6, { w: 5.0, d: 5.0, label: i === 0 ? 'dome, 5 m' : undefined })),
  'honey-room': (r, c) => [rows(r, 'counter', c, 1.2, 0.62, { y0: 1.4, H: r.h - 2.4, end: 0.9, label: 'extractors' })],
  'weather-station': (r, c) => [lab(line(r, 'bollard', c, 0.6, 1.4, 0, 3.4, { w: 0.4, d: 0.4 }), 'instrument masts above'), lab(wall(r, 'E', 'desk', 2.0), 'logger')],
};

// ---------------------------------------------------------------- laying venues along a bar
// A strip is a run of rooms across a bar, from the gap (or end stair) end at x = 0 toward the joint at x = 30. Each item is
//   { id, w, venue | rest | community | quiet | store | porch, type, name, note, host, cap, kit, occ }
// and takes the bar's whole depth (16.8 m on the podium, 14.4 m above it, where the covered terrace runs along the south).
// On the floors between homes the bedrooms above and below lie over x 19.2..30, y 7.2..14.4 of every bar (the sleeping wing): hot,
// hazardous and impact-loud venues stand only in x 0..19.2, and the validator's abundance-hazard and abundance-noise rules check it.
const DEPTH = { street: D, tall: D, hall: TERRACE_Y, club: TERRACE_Y };
const TYPE = {
  making: 'makerspace', science: 'classroom', play: 'gym', arts: 'studio', food: 'sharedkitchen', quiet: 'lounge', nature: 'growing',
};
const TYPE_BY_VENUE = {
  bowling: 'gym', squash: 'ballcourt', badminton: 'ballcourt', 'table-tennis': 'ballcourt', bouldering: 'climbing', cinema: 'cinema', 'black-box': 'theatre', 'puppet-theatre': 'theatre',
  'choir-room': 'rehearsal', 'band-rooms': 'music', 'practice-rooms': 'music', 'recording-studio': 'music', karaoke: 'music', 'listening-room': 'music', 'podcast-booths': 'music',
  'reading-room': 'library', 'writing-room': 'library', 'seed-library': 'library', sauna: 'spa', hammam: 'sauna', 'float-rooms': 'lounge', 'nap-room': 'lounge', chapel: 'lounge',
  billiards: 'lounge', 'mini-golf': 'lounge', 'escape-rooms': 'lounge', 'board-games': 'lounge', 'model-railway': 'lounge', esports: 'lounge', 'vr-arena': 'lounge', 'racing-sims': 'lounge', 'golf-sims': 'lounge',
  'supper-club': 'restaurant', 'tea-house': 'cafe', 'wine-cellar': 'bar', gallery: 'studio', 'film-stage': 'studio', 'dance-studio': 'studio', 'drama-studio': 'rehearsal',
};
const typeOf = (venue) => TYPE_BY_VENUE[venue] || TYPE[VENUE_BY_ID[venue].family];
/** A long-tail room's name, note and tier from the catalogue, the capacity from the drawn area unless given. */
function venueOpts(it, area) {
  if (it.rest) return REST();
  if (it.community) return COMMUNITY();
  if (it.quiet) return QUIET();
  const cap = it.cap ?? capFor(it.venue, area);
  return AB(it.venue, cap);
}
const roomName = (it) => it.name || VENUE_BY_ID[it.venue].name;
function strip(c, depth, items) {
  let x = 0, prev = null;
  const gs = [];
  for (const it of items) {
    const r = { x, y: 0, w: it.w, h: depth }, poly = rect(x, 0, it.w, depth), area = it.w * depth, mid = x + it.w / 2;
    x += it.w;
    if (it.porch) {
      gs.push({ spaces: [space(it.id, 'roofgarden', poly, { name: it.name || 'Sky porch', note: it.note, covered: true, planting: 0.2 })], doors: [door(c.gal, it.id, { kind: 'double', w: 1.6, at: [mid, 0] })], bridges: [mid], furniture: it.kit ? it.kit(r) : [] });
      continue;
    }
    if (it.store) { gs.push(sroom(c, it.id, 'store', poly, { n: [mid], nw: Math.min(1.2, it.w - 0.8), wS: false, wN: false, name: it.name || 'Store', note: it.note }, it.kit ? it.kit(r) : [])); continue; }
    const tier = venueOpts(it, area), cap = tier.capacity, occ = it.occ ?? Math.max(4, Math.round(area / 6));
    const south = (c.ground || !c.full) && !it.noS && it.w >= 3.0 ? [mid] : [];
    // a room for more than 49 people has two ways out: two doors to the gallery where it has no door to the terrace
    const north = it.noN ? [] : occ > 49 && !south.length && it.w >= 7 ? [r.x + it.w * 0.22, r.x + it.w * 0.78] : [mid];
    const g0 = sroom(c, it.id, it.type || (it.venue ? typeOf(it.venue) : 'hallroom'), poly, {
      n: north, s: south, nw: Math.min(1.6, it.w - 1.2), name: roomName(it), note: it.note, host: it.host, occupancy: occ, ...tier,
    }, (it.kit || KIT[it.venue] || (() => []))(r, cap));
    // join: a door through the wall to the room before (a store off its lab)
    if (it.join) g0.doors.push(door(prev, it.id, { w: 1.0, at: [r.x, depth - 2.0], into: it.id }));
    gs.push(g0);
    prev = it.id;
  }
  return gs;
}
/** A gap room (the wedge south of a core) as a venue; furniture in the gap frame. */
const wedge = (ctx, id, it) => {
  const area = polyArea(ctx.poly), tier = venueOpts(it, area), cap = tier.capacity;
  return lowerRoom(ctx, id, it.type || (it.venue ? typeOf(it.venue) : 'cafe'), { name: roomName(it), note: it.note, out: false, occupancy: it.occ ?? Math.round(area / 5), ...tier },
    (it.kit || KIT[it.venue] || (() => []))({ x: 0, y: 0, w: 0, h: 0 }, cap));
};
const cafeKit = (label) => () => [lab(at({ x: 0, y: 0 }, 'bar.counter', -5.6, 11.2), label), array(f('table.cafe', -3.6, 13.6, { rot: 90 }), { nx: 3, dx: 2.2 })];

// ================================================================ LEVEL 0: THE STREET (the Works, the Long Kitchen, the grocer)
// Ground: every room opens to the street on the north (the service lane: vans, robots, sheet goods and blocks of stone come in here)
// and to the Sun Court on the south. Floor to floor 6.0 m (5.4 m clear): the foundry and the boat shed need 5 m.
const street = sharedFloor({
  id: 'street', name: 'Street floor: the hot shop, the Long Kitchen, the grocer and the Works', levels: 0, height: 6.0, ground: true,
  description: 'The making end of the building is on the street, where the service lane brings in metal, timber, stone and glass batch. At the west end the hot shop: a foundry, a forge and a glass hot shop, where robots charge the furnaces and pour; beside it the robot depot and the bike hall. In the middle the Long Kitchen food hall and the corner grocer with the bouldering room. At the east end the Works: a machine shop, a CNC and robot-arm cell, a woodshop, a fab lab, a stone yard and a boat shed. No homes stand over the street floor: the tall floor of courts and lanes is between.',
  bars: [
    // c0: the hot shop. High-hazard venues: never under or over a home (none is), each its own compartment, robots at the furnaces
    (c) => strip(c, D, [
      { id: 'foundry', venue: 'foundry', w: 8.4, name: 'Foundry', note: 'Bronze and aluminium; the robot lifts and pours, people make the moulds' },
      { id: 'forge', venue: 'forge', w: 7.2, name: 'Forge', note: 'Coal and gas forges, anvils on their own footings' },
      { id: 'glass', venue: 'glass-hot-shop', w: 14.4, name: 'Glass hot shop', note: 'The furnace never goes out; the robot charges it at night' },
    ]),
    // c1: bikes, robots, parcels, refuse (overhead: none of it counts as shared rooms)
    (c) => {
      const depot = rect(0, 0, 8.4, 16.8), bikes = rect(8.4, 0, 14.4, 16.8), refuse = rect(22.8, 0, 7.2, 8.4), parcels = rect(22.8, 8.4, 7.2, 8.4);
      return {
        spaces: [
          space('depot', 'robotdepot', depot, { name: 'Robot depot', note: 'Docks, spares, the parcel sort; the robots’ own door to the goods lift and to the hot shop' }),
          space('bikes', 'bikestore', bikes, { name: 'Bike hall', note: 'Twelve two-tier racks (about 120 bikes), two cargo bays, a repair stand' }),
          space('refuse', 'refuse', refuse, { name: 'Refuse and recycling', note: 'Swarf, offcuts and cullet go back to the mills' }),
          space('parcels', 'service', parcels, { name: 'Parcel room', note: 'Sorted here, delivered to the hatches by robot' }),
        ],
        doors: [
          door('depot', 'out', { kind: 'double', w: 1.8, at: [4.2, 0], into: 'depot' }), door('bikes', 'out', { kind: 'double', w: 2.0, at: [15.6, 0], into: 'bikes' }), door('bikes', 'out', { kind: 'double', w: 2.0, at: [15.6, 16.8], into: 'bikes' }),
          door('refuse', 'out', { kind: 'double', w: 1.8, at: [26.4, 0], into: 'refuse' }), door('parcels', 'refuse', { w: 1.0, at: [26.4, 8.4] }), door('depot', 'bikes', { w: 1.2, at: [8.4, 12.0], kind: 'sliding' }), door('bikes', 'parcels', { w: 1.0, at: [22.8, 12.6] }),
        ],
        windows: [win('bikes', 'N', { w: 3.0, at: [11.4, 0] }), win('bikes', 'S', { w: 3.0, at: [11.4, 16.8] }), win('depot', 'S', { w: 2.4, at: [4.2, 16.8] })],
        furniture: [
          array(f('bikerack', 9.0, 1.4, { rot: 90 }), { nx: 4, ny: 3, dx: 2.7, dy: 5.4 }), f('rack.cargo', 19.8, 1.6), f('rack.cargo', 19.8, 7.0), f('workbench', 19.8, 12.6, { label: 'repair stand' }),
          array(f('robot.dock', 0.4, 1.2, { rot: 270 }), { ny: 6, dy: 1.1 }), array(f('robot', 2.4, 1.6), { nx: 3, dx: 1.2 }), against(depot, 'E', 'shelves', 1.0, { w: 4.8 }), against(depot, 'S', 'shelves', 0.6, { w: 2.4 }),
          against(parcels, 'E', 'shelves', 0.6, { w: 7.0 }), against(parcels, 'S', 'shelves', 0.6, { w: 4.8 }), f('table.long', 24.0, 11.0, { w: 3.0 }),
          array(f('raintank', 23.4, 1.0), { nx: 2, dx: 2.6 }), f('compost', 23.6, 5.4), f('compost', 25.0, 5.4),
        ],
      };
    },
    // c2: the Long Kitchen: six stall kitchens and the hall (restaurants: part of the building's nine standard restaurants)
    (c) => {
      const stalls = rect(0, 0, 30, 4.8), hall = rect(0, 4.8, 30, 12);
      return [
        sroom(c, 'stalls', 'sharedkitchen', stalls, { n: [8.4, 21.6], name: 'Stall kitchens', note: 'Six counters: residents and neighbours cook here by the night', host: 'Whoever booked the counter', occupancy: 12, ...REST() }, [
          [0.3, 3.7, 10.2, 13.6, 17.0, 23.4].map((x) => [f('counter', x, 0.05, { w: 2.8 }), f('hob', x + 0.4, 0.05), f('sink', x + 1.6, 0.05)]), f('oven.deck', 26.8, 0.1),
          [0.6, 9.2, 16.6, 24.2].map((x) => f('kitchen.pass', x, 3.95, { w: 4.0 })), f('robot', 5.4, 2.2),
        ]),
        sroom(c, 'longkitchen', 'restaurant', hall, { s: [5.0, 15.0, 25.0], name: 'The Long Kitchen', note: 'A food hall on the court: 96 places at tables for four, the stalls behind', host: 'The stall cooks of the night', occupancy: 96, ...REST() }, [
          gridFill(rect(0.6, 6.4, 28.8, 9.8), 'table.rest4', { dx: 3.6, dy: 3.2, margin: 0.4, max: 24 }), f('plant', 0.3, 16.2), f('plant', 29.2, 16.2),
        ]),
        { doors: [7.5, 15, 22.5].map((x) => door('stalls', 'longkitchen', { kind: 'opening', w: 2.4, at: [x, 4.8] })) },
      ];
    },
    // c3: the corner grocer (a standard venue) and the bouldering room
    (c) => {
      const m = rect(0, 0, 18, D);
      return [
        sroom(c, 'grocer', 'shop', m, { n: [9.0], s: [9.0], name: 'Corner grocer', note: 'Bread from the Long Kitchen, vegetables from the growers, the seed swap on Sundays', host: 'Growers from the district', occupancy: 60, ...DEM('grocery') }, [
          array(f('market.stall', 1.6, 3.0), { nx: 3, ny: 2, dx: 5.4, dy: 6.0 }), against(m, 'S', 'shelves', 1.0, { w: 4.0 }), against(m, 'E', 'shelves', 1.0, { w: 4.8 }), f('reception', 13.6, 13.4, { label: 'till' }), f('plant', 0.3, 0.3),
        ]),
        ...strip({ ...c }, D, []),
        ...[(() => { const it = { id: 'boulder', venue: 'bouldering', w: 12, name: 'Bouldering room', note: 'Walls 4.5 m high on 300 mm of matting; seen from the street' }; const r = { x: 18, y: 0, w: 12, h: D }, area = 12 * D, tier = AB('bouldering', capFor('bouldering', area));
          return sroom(c, it.id, 'climbing', rect(18, 0, 12, D), { n: [24], s: [24], name: it.name, note: it.note, host: 'The setters, every second Monday', occupancy: 40, ...tier }, KIT.bouldering(r, tier.capacity)); })()],
      ];
    },
    // c4: the Works, machine hall: goods straight off the service lane
    (c) => strip(c, D, [
      { id: 'machine', venue: 'machine-shop', w: 10.2, name: 'Machine shop', note: 'Lathes and mills on their own slab; the robot loads bar stock and clears swarf', host: 'The machinists’ guild' },
      { id: 'robotcell', venue: 'robot-cell', w: 10.2, name: 'CNC and robot-arm cell', note: 'Four fenced cells; people program from outside the fence, the arms tend the machines' },
      { id: 'woodshop', venue: 'woodshop', w: 9.6, name: 'Woodshop', note: 'Extraction interlocked with every machine; the robot breaks down sheets on the panel saw' },
    ]),
    // c5: the Works, yard end: fab lab, stone, boats
    (c) => strip(c, D, [
      { id: 'fablab', venue: 'fab-lab', w: 12, name: 'Fab lab', note: 'Printers, a laser cutter, a router: one of each and then another' },
      { id: 'stone', venue: 'stone-yard', w: 8.4, name: 'Stone yard', note: 'Covered; wet cutting only' },
      { id: 'boats', venue: 'boatyard', w: 9.6, name: 'Boat shed', note: 'Two hulls on the stocks; a door wide enough to launch a 6 m boat' },
    ]),
  ],
  lowers: [0, 1].map((k) => (ctx) => ({
    spaces: [space(`K${k}low`, 'coveredwalk', [ctx.poly], { name: 'Passage to the court', note: 'Bikes, prams, people: from the street to the Sun Court under the core' })],
    doors: [...onGap(k, [door(`K${k}pass`, `K${k}low`, { kind: 'opening', w: 1.8, at: [0.2, Y_BOT] })]), door(`K${k}low`, 'out', { kind: 'opening', w: 3.0, at: [(ctx.poly[2][0] + ctx.poly[3][0]) / 2, (ctx.poly[2][1] + ctx.poly[3][1]) / 2] })],
    furniture: onGap(k, [f('bench', 3.0, 14.0, { rot: 90 }), f('plant', -3.2, 16.0)]),
  })),
  extra: {
    doors: [door('depot', 'glass', { w: 1.4, kind: 'sliding', at: BARS[1].W(0, 6.0) })].filter(() => false),
  },
});

// ================================================================ LEVEL 1: THE TALL FLOOR (lanes, courts, rinks, the black box)
// 8.1 m floor to floor (7.5 m clear, a BB103 sports hall): badminton, the circus rig, padel-height trampolines, the film stage, squash
// and the black box's grid all need 5 to 7.5 m. Nobody lives above or below it, so the impact-loud venues (lanes, rink, squash) are here.
const tall = sharedFloor({
  id: 'tall', name: 'Tall floor: the lanes, the courts, the rink and the black box', levels: 1, height: 8.1, full: true,
  description: 'A floor 7.5 m clear between the street and the hall floor, with no homes above or below: a roller rink at the west end, nine bowling lanes with their concourse in the gap, two badminton courts and a circus rig, a film stage and a trampoline hall, four squash courts and the drone cages, and a black-box theatre at the east end; a small planetarium in the east gap. Every room runs from north window to south window.',
  bars: [
    (c) => strip(c, D, [{ id: 'tstore0', store: true, w: 3.6, name: 'Court store', note: 'Nets, mats, the circus rig’s spares' }, { id: 'rink', venue: 'roller-rink', w: 26.4, name: 'Roller rink', note: 'Maple floor, a DJ on Fridays; skates for hire' }]),
    (c) => strip(c, D, [{ id: 'lanes', venue: 'bowling', w: 30, cap: 9, name: 'Bowling alley', note: 'Nine lanes; the pinsetters are serviced by robots from the aisle behind', host: 'The league, Tuesdays and Thursdays', occ: 60 }]),
    (c) => strip(c, D, [
      { id: 'badminton', venue: 'badminton', w: 18, cap: 2, name: 'Badminton hall', note: 'Two courts, 7.5 m clear' },
      { id: 'circus', venue: 'circus', w: 12, name: 'Circus and aerial studio', note: 'Silks, trapeze and hoop from a rated grid' },
    ]),
    (c) => strip(c, D, [
      { id: 'filmstage', venue: 'film-stage', w: 18, name: 'Film and photo stage', note: 'A cyclorama and a lighting grid; booked by the day' },
      { id: 'trampolines', venue: 'trampoline', w: 12, name: 'Trampoline hall' },
    ]),
    (c) => strip(c, D, [
      { id: 'squash', venue: 'squash', w: 20.4, name: 'Squash courts', note: 'Four courts with glass backs; a gallery to watch from' },
      { id: 'drones', venue: 'drone-cage', w: 9.6, name: 'Drone and robot test cages', note: 'Netted on every side; the Works test what they build' },
    ]),
    (c) => strip(c, D, [{ id: 'blackbox', venue: 'black-box', w: 26.4, cap: 160, name: 'Black-box theatre', note: 'A 10 x 10 m stage under a grid 5 m up; robots rig and fly', host: 'Whoever books it; the Players most weeks', occ: 180 }, { id: 'tstore5', store: true, w: 3.6, name: 'Scenery dock', note: 'Flats, rostra, the grid’s spare motors' }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { venue: 'bowling', cap: 9, name: 'Lanes concourse', note: 'Shoes, balls, sofas; the lanes open off it', kit: KIT['bowling-concourse'], type: 'gym' }),
    (ctx) => wedge(ctx, 'K1low', { venue: 'planetarium-small', name: 'Planetarium', note: 'A 7.5 m dome; the night sky at noon' }),
  ],
  extra: { doors: [door('K0low', 'lanes', { kind: 'opening', w: 3.6, at: BARS[1].W(0, 11.0) })] },
});

// ================================================================ LEVEL 2: THE HALL FLOOR
// Under the first homes. 5.1 m floor to floor (4.5 m clear: the batting nets and the skate bowl). The community hall and workshop is the
// neighbourhood's standard venue; the rest is long tail. The skate bowl and the boxing ring stand only where no bedroom is overhead.
const hall = sharedFloor({
  id: 'hall', name: 'Hall floor: the Hall, the repair café, the dojo and the bowl', levels: 2, height: 5.1,
  acoustic: 'Under the first homes: a 300 mm slab, a 100 mm floating screed on isolators and a suspended ceiling on hangers; the skate bowl and the boxing ring stand only under the living end of the homes above, never under a bedroom.',
  description: 'The Hall at the west end with its kitchen in the gap, and the repair café and tool library next door: together the neighbourhood’s community hall and workshop. Then a skate bowl and a dance studio, four batting nets and a drama studio, a dojo of two contest areas, and a boxing ring with a fencing salle at the east end; a meeting room in the east gap.',
  bars: [
    (c) => strip(c, TERRACE_Y, [{ id: 'hall', community: true, type: 'hallroom', w: 26.4, name: 'The Hall', note: 'Dances, assemblies, a wedding, the residents’ yearly vote; the chair store behind the stage', host: 'Whoever booked it', occ: 150,
      kit: (r) => [f('stage', 0.6, 3.6, { w: 4.8, d: 7.2 }), f('piano.upright', 0.4, 1.0, { rot: 270 }), array(f('seats', 8.0, 2.0), { nx: 3, ny: 2, dx: 5.6, dy: 4.4 }), f('table.long', 8.6, 11.0, { w: 6.0 }), f('table.long', 16.0, 11.0, { w: 6.0 }), f('plant', 25.6, 0.3)] }, { id: 'hallstore', store: true, w: 3.6, name: 'Hall store', note: 'Chairs, staging, the bunting', kit: (r) => [against(rect(26.4, 0, 3.6, TERRACE_Y), 'E', 'shelves', 1.6, { w: 5.0 }), against(rect(26.4, 0, 3.6, TERRACE_Y), 'E', 'shelves', 8.0, { w: 5.0 })] }]),
    (c) => strip(c, TERRACE_Y, [
      { id: 'repair', community: true, type: 'makerspace', w: 15, name: 'Repair café', note: 'Bring a toaster, leave with a friend; Wednesdays and Saturdays', host: 'The menders', occ: 40,
        kit: (r) => [f('bar.counter', 1.0, 0.6, { w: 4.0 }), array(f('table.long', 1.4, 4.4, { w: 4.4 }), { nx: 2, ny: 2, dx: 6.6, dy: 4.6 }), against(rect(0, 0, 15, TERRACE_Y), 'S', 'shelves', 1.0, { w: 3.0 })] },
      { id: 'tools', community: true, type: 'toollibrary', w: 15, name: 'Tool library', note: 'Borrow a drill for a week; the robot brings it to your hatch', occ: 12,
        kit: (r) => [against(rect(15, 0, 15, TERRACE_Y), 'E', 'shelves', 0.6, { w: 6.0 }), against(rect(15, 0, 15, TERRACE_Y), 'E', 'shelves', 7.2, { w: 6.0 }), array(f('shelves', 17.0, 4.0, { w: 4.8 }), { ny: 3, dy: 3.0 }), f('reception', 16.0, 0.8, { label: 'counter' })] },
    ]),
    (c) => strip(c, TERRACE_Y, [
      { id: 'skate', venue: 'skate-bowl', w: 19.2, name: 'Skate bowl', note: 'Under the living rooms of the homes above, never a bedroom' },
      { id: 'dance', venue: 'dance-studio', w: 10.8, name: 'Dance studio', note: 'Sprung floor; salsa on Thursdays' },
    ]),
    (c) => strip(c, TERRACE_Y, [
      { id: 'batting', venue: 'batting-cages', w: 22.8, cap: 4, name: 'Batting and bowling nets', note: 'Netted overhead; cricket in winter, baseball in spring' },
      { id: 'drama', venue: 'drama-studio', w: 7.2, name: 'Drama studio' },
    ]),
    (c) => strip(c, TERRACE_Y, [{ id: 'dojo', venue: 'dojo', w: 30, name: 'Dojo', note: 'Two contest areas, sprung and matted wall to wall' }]),
    (c) => strip(c, TERRACE_Y, [
      { id: 'boxing', venue: 'boxing', w: 12, name: 'Boxing gym', note: 'One ring, bags; under the living end of the homes above' },
      { id: 'fencing', venue: 'fencing', w: 18, cap: 4, name: 'Fencing salle', note: 'Four pistes of 14 m with run-back' },
    ]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { community: true, type: 'sharedkitchen', name: 'Hall kitchen', note: 'Tea for two hundred; the hatch to the Hall', kit: () => [f('counter', -5.4, 10.8, { w: 4.0 }), f('hob', -4.6, 10.8), f('sink', -2.8, 10.8), f('island', -2.2, 13.2, { w: 3.0, d: 1.0 }), f('fridge', 2.4, 11.4)] }),
    (ctx) => wedge(ctx, 'K1low', { community: true, type: 'lounge', name: 'Meeting room', note: 'The residents’ assembly, a union branch, the allotment committee', kit: () => [f('table.long', -3.2, 11.8, { w: 3.6 }), f('table.long', -3.2, 14.2, { w: 3.6 })] }),
  ],
});

// ================================================================ THE CLUB FLOORS
// One a neighbourhood, at its middle level. The bar beside the west lift lobby (c2) is the residents' own: five guest suites along the
// gallery, and behind a key door a club hall with the lounge, the Table (kitchen and dining for 24), the laundry, the cohort's room and
// the re-fit store. The other five bars and the two gap rooms are the open rooms the neighbourhood chose to host: long-tail venues and standard ones.
// The suites serve the whole building (25 of them for 120 households); the rest serve the 24 households of the neighbourhood.
const SUITE_W = 5.52;
function residentsBar(c, { cohort, storeName = 'Re-fit store', storeNote = 'Last year’s furniture waits here for the next vote' }) {
  const out = { spaces: [], doors: [], windows: [], furniture: [], bridges: [] };
  // five guest suites on the gallery side, a key door between the second and third
  const xs = [0, SUITE_W, 2 * SUITE_W + 2.4, 3 * SUITE_W + 2.4, 4 * SUITE_W + 2.4];
  xs.forEach((x, k) => {
    const id = `suite${k + 1}`;
    out.spaces.push(space(id, 'guestsuite', rect(x, 0, SUITE_W, 7.2), { name: `Guest suite ${k + 1}`, note: k === 0 ? 'For friends, family, a new resident’s first week' : null, access: 'residents', serves: 'building', use: 'guest',
      buffer: 'double stud walls with 100 mm of mineral wool to the club rooms and the lift core; solid-core doors' }));
    out.doors.push(door(c.gal, id, { w: 0.9, at: [x + 1.0, 0], into: id, hinge: 'start' }));
    out.bridges.push(x + 1.0);
    out.windows.push(win(id, 'N', { w: 2.4, at: [x + 3.9, 0] }));
    out.furniture.push(
      f('bed.double', x + 3.5, 2.4, { rot: 90 }), f('bedside', x + 5.07, 1.95, { rot: 90 }), f('desk', x + 2.0, 0.05, { w: 1.4 }), f('wardrobe', x + 0.05, 1.4, { rot: 270, w: 1.6 }),
      f('cubicle.partition', x + 0.05, 4.7, { w: 2.6 }), f('cubicle.partition', x + 2.6, 4.75, { rot: 90, w: 2.4 }), f('shower.level', x + 0.15, 5.85), f('wc', x + 1.75, 6.45, { rot: 180 }), f('basin', x + 1.6, 4.85), f('armchair', x + 3.6, 5.6, { rot: 200 }),
    );
  });
  // the key door and the club hall behind the suites
  out.spaces.push(space('resdoor', 'corridor', rect(2 * SUITE_W, 0, 2.4, 7.2), { name: 'Residents’ door', note: 'A key door from the gallery' }));
  out.doors.push(door(c.gal, 'resdoor', { w: 1.0, at: [2 * SUITE_W + 1.2, 0], into: 'resdoor' }));
  out.bridges.push(2 * SUITE_W + 1.2);
  out.spaces.push(space('clubhall', 'corridor', rect(0, 7.2, L, 1.5), { name: 'Club hall', note: 'Coats, the notice board, the ballot box' }));
  out.doors.push(door('resdoor', 'clubhall', { kind: 'opening', w: 1.6, at: [2 * SUITE_W + 1.2, 7.2] }));
  out.furniture.push(f('mailboxes', 2 * SUITE_W + 0.05, 2.0, { rot: 270, w: 2.4 }), f('bench', 2 * SUITE_W + 1.95, 2.0, { rot: 90 }));
  // the rooms on the terrace: lounge, the Table, laundry, the cohort's rooms, the store
  const Y0 = 8.7, H = TERRACE_Y - Y0;
  const rooms = [
    { id: 'lounge', type: 'lounge', x: 0, w: 3.2, name: 'Club lounge', note: 'Sofas, the fire, whoever is around', use: 'lounge', fur: (r) => [f('sofa.3', 0.2, 10.0, { rot: 270 }), f('stove', 2.5, 9.0, { rot: 90 }), f('armchair', 1.6, 12.8, { rot: 200 })] },
    { id: 'dining', type: 'dining', x: 3.2, w: 6.4, name: 'The Table', note: 'Two long tables, twenty places; every night someone cooks', use: 'dining', fur: () => [f('table.long', 4.0, 9.7, { w: 4.2, rot: 90 }), f('table.long', 6.8, 9.7, { w: 4.2, rot: 90 })] },
    { id: 'reskitchen', type: 'sharedkitchen', x: 9.6, w: 6.0, name: 'Club kitchen', note: 'Two hobs, two ovens, a long island', use: 'sharedkitchen', fur: (r) => [kitchenRun(r, 'E', 0.4, { w: 3.6, sink: 0.6, hob: 2.2, fridge: 'end', oven: false, dishwasher: true }), f('island', 10.6, 10.4, { w: 3.0, d: 1.0 }), f('oven', 9.6, 13.2, { rot: 270 }), f('robot', 14.2, 13.7)] },
    { id: 'laundry', type: 'sharedlaundry', x: 15.6, w: 2.5, name: 'Laundry', note: 'Two washers, two dryers, the airer', use: 'laundry', fur: (r) => [against(r, 'W', 'washer', 0.4), against(r, 'W', 'washer', 1.1), against(r, 'W', 'dryer', 1.8), against(r, 'W', 'dryer', 2.5), against(r, 'E', 'airer', 0.5, { w: 1.6 })] },
  ];
  let x = 18.1;
  for (const q of cohort) { rooms.push({ ...q, x }); x += q.w; }
  rooms.push({ id: 'resstore', type: 'store', x, w: L - x, name: storeName, note: storeNote, fur: (r) => [against(r, 'E', 'shelves', 0.5, { w: 4.0 }), x < 27 ? against(r, 'S', 'shelves', 0.4, { w: Math.min(3.0, L - x - 0.8) }) : []] });
  for (const q of rooms) {
    const r = rect(q.x, Y0, q.w, H);
    const tier = q.type === 'store' ? {} : { access: 'residents', serves: 'neighbourhood', use: q.use, affinity: q.affinity };
    out.spaces.push(space(q.id, q.type, r, { name: q.name, note: q.note, host: q.host, ...tier }));
    out.doors.push(door('clubhall', q.id, { w: 0.9, at: [q.x + Math.min(1.0, q.w / 2), Y0], into: q.id, kind: q.type === 'store' || q.id === 'laundry' ? 'sliding' : 'hinged', hinge: 'start' }));
    if (q.type !== 'store') { if (q.w >= 3.0) out.doors.push(door(q.id, c.ter, { kind: 'glazed', w: Math.min(2.4, q.w - 0.8), at: [q.x + q.w / 2, TERRACE_Y] })); else out.windows.push(win(q.id, 'S', { w: q.w - 0.8, at: [q.x + q.w / 2, TERRACE_Y] })); }
    out.furniture.push(...[q.fur ? q.fur(r) : []].flat(2));
  }
  out.doors.push(door('dining', 'reskitchen', { kind: 'opening', w: 2.4, at: [9.6, 11.6] }));
  return out;
}

/** A club floor: five open bars and two gap rooms around the residents' bar. */
function clubFloor({ id, name, level, nb, description, cohort, bars, lowers, states, notes, storeName }) {
  const all = [...bars.slice(0, 2), (c) => residentsBar(c, { cohort, storeName }), ...bars.slice(2)];
  return sharedFloor({
    id, name, levels: level, height: 4.6, description, states, notes,
    acoustic: 'Between two floors of homes: a 300 mm slab, a 100 mm floating screed on isolators and a suspended ceiling on hangers over the whole floor; the loud rooms are rooms within rooms.',
    bars: all, lowers,
  });
}

// ---------------------------------------------------------------- level 5: the Makers' club floor ("the Bench"): making and science
const S = (items) => (c) => strip(c, TERRACE_Y, items);
const club1 = clubFloor({
  id: 'club1', name: 'Club floor 1: the Makers (the Bench)', level: 5, nb: 'makers',
  description: 'The first neighbourhood chose making and science. Open to everyone: a pottery with its kiln room, a jewellers’ bench room, an electronics lab and a loom room; a chemistry lab with its locked store, a print shop, a bike workshop and a leather and upholstery room; a small-batch food kitchen, a materials-testing lab, a bindery and a darkroom; a wet biology lab, a physics and optics lab, microscopes and a radio room; and a row of growing labs: an aquarium room, a hydroponics farm, mushrooms, a seed library and a potting shed. Aquaponics and a writing room in the gaps. Everything hot or chemical stands under the living rooms of the homes above, never a bedroom. The residents keep five guest suites, their table and their own bench room.',
  cohort: [{ id: 'cohort', type: 'makerspace', w: 9.9, name: 'Bench room', note: 'The neighbourhood’s own benches: the half-made things stay out', use: 'workshop', affinity: 8, fur: (r) => [against(r, 'S', 'workbench', 0.4, { w: 2.6 }), against(r, 'S', 'workbench', 7.0, { w: 2.6 }), against(r, 'E', 'toolwall', 0.8, { w: 3.6 }), f('tablesaw', 22.4, 10.2), f('stool', 19.4, 12.6)] }],
  bars: [
    S([{ id: 'pottery', venue: 'pottery', w: 9.2, note: 'Wheels by the north light; the kilns vented to the roof' }, { id: 'jewellery', venue: 'jewellery', w: 6.4, note: 'A torch at every bench on one gas manifold' },
      { id: 'electronics', venue: 'electronics-lab', w: 7.2, note: 'Solder-fume extract at every bench' }, { id: 'looms', venue: 'textile-loom', w: 7.2, name: 'Loom room' }]),
    S([{ id: 'chemlab', venue: 'chem-lab', w: 6.0, cap: 30, name: 'Chemistry lab', note: 'Fume cupboards ducted above the roof' }, { id: 'chemstore', venue: 'chem-lab', w: 2.4, cap: 30, join: true, name: 'Prep room and chemical store', note: 'Locked and ventilated, off the lab', kit: KIT['chem-store'], noS: true, noN: true, type: 'classroom', occ: 2 },
      { id: 'print', venue: 'print-shop', w: 7.8, name: 'Print shop', note: 'Letterpress and risograph' }, { id: 'bikes2', venue: 'bike-workshop', w: 8.4, name: 'Bike workshop' }, { id: 'leather', venue: 'leather-upholstery', w: 5.4, name: 'Leather and upholstery' }]),
    S([{ id: 'foodlab', venue: 'food-production', w: 13.2, name: 'Small-batch food kitchen', note: 'Jam, hot sauce and dumplings by the pallet; robots wash up' }, { id: 'materials', venue: 'materials-lab', w: 8.4, name: 'Materials testing lab', note: 'Break what the Works make' },
      { id: 'bindery', venue: 'bookbinding', w: 4.8, name: 'Bindery' }, { id: 'darkroom', venue: 'darkroom', w: 3.6, note: 'A light lock, not a door', noS: true }]),
    S([{ id: 'biolab', venue: 'bio-lab', w: 13.8, name: 'Wet biology lab', note: 'BSL-1: yeasts, soils, the river' }, { id: 'physics', venue: 'physics-lab', w: 7.2, name: 'Physics and optics lab' },
      { id: 'microscopes', venue: 'microscopy', w: 5.4, name: 'Microscope room' }, { id: 'radio', venue: 'radio-room', w: 3.6, name: 'Radio room', note: 'Antennas on the roof' }]),
    S([{ id: 'aquarium', venue: 'aquarium-lab', w: 7.2, name: 'Aquarium room' }, { id: 'hydro', venue: 'hydroponics', w: 11.4, name: 'Hydroponics farm', note: 'Salad for the Long Kitchen; robots harvest' },
      { id: 'mushrooms', venue: 'mushroom-room', w: 4.2, name: 'Mushroom room', noS: true }, { id: 'seeds', venue: 'seed-library', w: 3.6, name: 'Seed library' }, { id: 'potting', venue: 'potting-shed', w: 3.6, name: 'Potting shed' }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { venue: 'aquaponics', name: 'Aquaponics room', note: 'Tilapia under the lettuces' }),
    (ctx) => wedge(ctx, 'K1low', { venue: 'writing-room', name: 'Writing room', note: 'Carrels facing the south glass' }),
  ],
  states: [{
    id: 'refit', name: 'The bench room after the 2031 vote', voted: 2031, by: 'the 24 households of the Makers’ neighbourhood', tally: { for: 17, against: 5, abstain: 2 },
    spaces: { cohort: { name: 'Boat shed', note: 'A cedar canoe on trestles until it floats', host: 'Six of the Makers' } },
    furniture: onBar(2, [f('table.long', 19.0, 10.2, { w: 7.2, label: 'canoe on trestles' }), against(rect(18.1, 8.7, 9.9, 5.7), 'E', 'toolwall', 0.8, { w: 3.6 }), f('stool', 19.4, 13.0), f('stool', 25.0, 13.0)]),
  }],
});

// ---------------------------------------------------------------- level 10: the Cooks' and hosts' club floor ("the Table")
const club2 = clubFloor({
  id: 'club2', name: 'Club floor 2: the Cooks and hosts (the Table)', level: 10, nb: 'cooks',
  description: 'The second neighbourhood chose to feed people. Open to everyone: the Supper room (a restaurant with its kitchen), a test kitchen, a bakery school, a wine cellar and a ferment kitchen; a coffee roastery, a brewhouse and a supper club; a billiards room, a tea house and a model railway; a reading room, a nap room, float tanks and a contemplation room; a listening room and a tea garden in the gaps. The residents keep their own herb room under lights.',
  cohort: [{ id: 'cohort', type: 'growing', w: 6.0, name: 'Herb room', note: 'Herbs and sprouts under lights all winter', use: 'growing', affinity: 6, fur: (r) => [array(f('growbed.standing', 18.6, 9.4), { nx: 3, dx: 1.8 }), f('sink.utility', 23.4, 13.7)] }],
  bars: [
    S([{ id: 'supperroom', rest: true, type: 'restaurant', w: 30, name: 'The Supper room', note: 'A restaurant with a different cook every night; the kitchen along the gallery', host: 'Residents and neighbours who cook', occ: 90,
      kit: (r) => [against(rect(0, 0, 30, 4.2), 'N', 'counter', 0.6, { w: 9.0 }), f('range', 9.8, 0.05), f('range', 11.0, 0.05), against(rect(0, 0, 30, 4.2), 'N', 'counter', 17.8, { w: 7.2 }), f('fridge', 25.2, 0.05), f('fridge', 26.0, 0.05), f('kitchen.pass', 4.0, 3.4, { w: 9.6 }), f('kitchen.pass', 15.0, 3.4, { w: 9.6 }), f('robot', 27.0, 1.6), gridFill(rect(0.6, 5.0, 28.8, 9.2), 'table.rest4', { dx: 3.6, dy: 3.0, margin: 0.5, max: 21 })] }]),
    S([{ id: 'testkitchen', venue: 'test-kitchen', w: 9.6, name: 'Test kitchen' }, { id: 'bakeschool', venue: 'bakery-school', w: 8.4, name: 'Bakery school', note: 'The deck ovens are lit at five' },
      { id: 'cellar', venue: 'wine-cellar', w: 6.0, name: 'Wine cellar and tasting room' }, { id: 'ferment', venue: 'ferment-kitchen', w: 6.0, name: 'Ferment kitchen', note: 'Kimchi, miso, the kombucha shelf' }]),
    S([{ id: 'roastery', venue: 'roastery', w: 7.2, name: 'Coffee roastery', note: 'Its flue rises above the roof, with an afterburner' }, { id: 'brewhouse', venue: 'brewery', w: 13.2, name: 'Brewhouse', note: 'Robots move the kegs and the malt' },
      { id: 'supperclub', venue: 'supper-club', w: 9.6, name: 'Supper club', note: 'Sixty covers round an open kitchen' }]),
    S([{ id: 'billiards', venue: 'billiards', w: 15.6, name: 'Billiards room' }, { id: 'teahouse', venue: 'tea-house', w: 6.0, name: 'Tea house' }, { id: 'railway', venue: 'model-railway', w: 8.4, name: 'Model railway room' }]),
    S([{ id: 'reading', venue: 'reading-room', w: 14.2, name: 'Reading room', note: 'The south light; no talking' }, { id: 'naps', venue: 'nap-room', w: 6.0, name: 'Nap room', noS: true },
      { id: 'float', venue: 'float-rooms', w: 5.0, name: 'Float rooms', note: 'Half a tonne of Epsom salt a tank: the floor is designed for it', noS: true }, { id: 'contemplation', venue: 'chapel', w: 4.8, name: 'Contemplation room' }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { venue: 'listening-room', name: 'Listening room', note: 'One good pair of speakers, no talking' }),
    (ctx) => wedge(ctx, 'K1low', { rest: true, type: 'cafe', name: 'Tea garden', note: 'Glass on three sides', kit: cafeKit('tea counter') }),
  ],
  states: [{
    id: 'refit', name: 'The herb room after the 2032 vote', voted: 2032, by: 'the 24 households of the Cooks’ neighbourhood', tally: { for: 14, against: 8, abstain: 2 },
    spaces: { cohort: { name: 'Ferment room', note: 'Kimchi, miso and the kombucha shelf; a cool, dark room' } },
    furniture: onBar(2, [against(rect(18.1, 8.7, 6.0, 5.7), 'E', 'shelves', 0.4, { w: 4.8 }), against(rect(18.1, 8.7, 6.0, 5.7), 'W', 'shelves', 0.4, { w: 4.8 }), f('table.long', 19.6, 10.4, { w: 2.6, rot: 0 })]),
  }],
});

// ---------------------------------------------------------------- level 15: the Players' club floor ("the Loud floor")
const club3 = clubFloor({
  id: 'club3', name: 'Club floor 3: the Players (the Loud floor)', level: 15, nb: 'players',
  description: 'The third neighbourhood chose noise. Open to everyone: band rooms (box in box, and only under the living end of the homes above), practice rooms, a recording studio and podcast booths; a choir and orchestra room and a puppet theatre; the Late bar with its open stage; escape rooms, a board-game room and a painting studio; indoor crazy golf; karaoke and a green-room bar in the gaps. The residents keep a practice booth and a late den.',
  cohort: [
    { id: 'booth', type: 'music', w: 2.3, name: 'Practice booth', note: 'Box in a box; a piano and a drum pad', use: 'music', affinity: 15, fur: () => [f('piano.digital', 18.15, 9.5, { rot: 270 })] },
    { id: 'cohort', type: 'lounge', w: 6.0, name: 'Late den', note: 'Records, a projector, the sofa nobody leaves', use: 'games', affinity: 4, fur: () => [f('sofa.3', 25.45, 10.0, { rot: 90 }), f('table.coffee', 24.0, 10.8, { rot: 90 }), f('screen', 20.45, 9.8, { rot: 270, w: 3.0 }), f('beanbag', 22.2, 10.6)] },
  ],
  bars: [
    S([{ id: 'bandrooms', venue: 'band-rooms', w: 11.4, name: 'Band rooms', note: 'Box in box, lobbies between the doors; no bedroom above or below' }, { id: 'practice', venue: 'practice-rooms', w: 8.4, name: 'Practice rooms' },
      { id: 'recording', venue: 'recording-studio', w: 3.6, name: 'Recording studio', noS: true }, { id: 'podcast', venue: 'podcast-booths', w: 4.2, name: 'Podcast booths', noS: true }, { id: 'p3store', store: true, w: 2.4, name: 'Backline store' }]),
    S([{ id: 'choir', venue: 'choir-room', w: 20.4, name: 'Choir and orchestra room', note: 'Eighty players and singers; a room within a room' }, { id: 'puppets', venue: 'puppet-theatre', w: 9.6, name: 'Puppet theatre' }]),
    S([{ id: 'latebar', rest: true, type: 'bar', w: 30, name: 'Late bar and open stage', note: 'Open mic on Thursdays; the last one out is the robot', occ: 90,
      kit: () => [f('bar.counter', 1.0, 0.6, { w: 5.0 }), f('stage', 22.0, 6.0, { w: 7.0, d: 5.0 }), f('piano.upright', 28.0, 3.0, { rot: 90 }), gridFill(rect(0.6, 3.4, 20.0, 10.4), 'table.cafe', { dx: 2.8, dy: 2.8, margin: 0.4, max: 18 })] }]),
    S([{ id: 'escape', venue: 'escape-rooms', w: 9.6, name: 'Escape rooms', note: 'Every lock opens from inside in an alarm' }, { id: 'boardgames', venue: 'board-games', w: 9.0, name: 'Board-game and chess room' },
      { id: 'painting', venue: 'painting-studio', w: 7.8, name: 'Painting and life-drawing studio' }, { id: 'p4store', store: true, w: 3.6, name: 'Games and props store' }]),
    S([{ id: 'minigolf', venue: 'mini-golf', w: 24, name: 'Indoor crazy golf' }, { id: 'p5store', store: true, w: 6.0, name: 'Floor store', note: 'Staging, the lighting rig, the spare backline' }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { venue: 'karaoke', name: 'Karaoke rooms' }),
    (ctx) => wedge(ctx, 'K1low', { rest: true, type: 'bar', name: 'Green-room bar', note: 'The band eats here before the set', kit: cafeKit('bar') }),
  ],
  states: [{
    id: 'refit', name: 'The den after the 2031 vote', voted: 2031, by: 'the 24 households of the Players’ neighbourhood', tally: { for: 13, against: 9, abstain: 2 },
    spaces: { cohort: { name: 'Listening room', note: 'One good pair of speakers, three hundred records, no talking' } },
    furniture: onBar(2, [f('armchair', 21.0, 10.0, { rot: 180 }), f('armchair', 22.6, 10.0, { rot: 180 }), f('armchair', 24.2, 10.0, { rot: 180 }), against(rect(20.4, 8.7, 6.0, 5.7), 'S', 'bookshelf', 0.5, { w: 5.0, label: 'records' })]),
  }],
});

// ---------------------------------------------------------------- level 20: the Movers' club floor ("the Gym floor")
const porchKit = (r) => { const k = Math.floor((r.w - 1.0) / 6.0); return [array(f('planter', r.x + 1.0, 0.6, { w: 3.0 }), { nx: k, dx: 6.0 }), array(f('bench.park', r.x + 2.0, 6.0), { nx: k, dx: 6.0 }), f('tree.small', r.x + r.w - 3.0, 9.6), f('table.shared', r.x + 2.0, 10.6)]; };
const club4 = clubFloor({
  id: 'club4', name: 'Club floor 4: the Movers (the Gym floor)', level: 20, nb: 'movers',
  description: 'The fourth neighbourhood chose to move. Open to everyone: four table-tennis tables; a spin and rowing studio (under the living end of the homes above), golf simulators and racing rigs; an e-sports arena and a free-roam VR arena; an 18 m archery range of twelve lanes with its changing rooms; a juice bar and a steam room in the gaps. The east bar is a sky porch open to the air: the catalogue had nothing left to put there. The residents keep a small morning gym.',
  cohort: [{ id: 'cohort', type: 'gym', w: 5.4, name: 'Morning gym', note: 'Kettlebells, a rower, the six o’clock crowd', use: 'gym', affinity: 4, fur: () => [f('gym.rower', 18.4, 11.0, { rot: 90 }), f('weights', 21.2, 9.8), f('mat', 21.6, 12.0)] }],
  bars: [
    S([{ id: 'pingpong', venue: 'table-tennis', w: 30, cap: 4, name: 'Table tennis hall', note: 'Four tables, each in a 7 x 14 m bay' }]),
    S([{ id: 'spin', venue: 'spin-studio', w: 9.6, name: 'Spin and rowing studio' }, { id: 'golf', venue: 'golf-sims', w: 12.6, name: 'Golf simulators' }, { id: 'racing', venue: 'racing-sims', w: 7.8, name: 'Racing simulators', note: 'Motion rigs on isolated plinths' }]),
    S([{ id: 'esports', venue: 'esports', w: 13.8, name: 'E-sports arena' }, { id: 'vr', venue: 'vr-arena', w: 15.0, name: 'Free-roam VR arena' }, { id: 'm3store', store: true, w: 1.2, name: 'Headset store' }]),
    S([{ id: 'archery', venue: 'archery', w: 30, cap: 12, name: 'Archery range', note: 'Eighteen metres, twelve lanes; no door forward of the shooting line' }]),
    S([{ id: 'mchange', venue: 'archery', cap: 12, type: 'changing', w: 8.4, name: 'Changing', note: 'Lockers and showers beside the range, for the archers and everyone else on the floor', occ: 20, noS: true, kit: (r) => [against(rect(0, 0, 6, TERRACE_Y), 'W', 'lockers', 1.6, { w: 4.8 }), f('bench.changing', 2.2, 2.4, { rot: 90 }), array(f('shower.level', 4.6, 8.0), { ny: 2, dy: 1.4 }), f('wc.accessible', 0.4, 11.8)] },
      { id: 'm5store', store: true, w: 2.4, name: 'Sports store' }, { id: 'porch4', porch: true, w: 19.2, name: 'Sky porch', note: 'Open to the air: benches, planters, the city below', kit: porchKit }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { rest: true, type: 'cafe', name: 'Juice bar', note: 'Smoothies after the archery', kit: cafeKit('juice bar') }),
    (ctx) => wedge(ctx, 'K1low', { venue: 'hammam', name: 'Steam room', note: 'Hammam and a cold basin' }),
  ],
  states: [{
    id: 'refit', name: 'The morning gym after the 2032 vote', voted: 2032, by: 'the 24 households of the Movers’ neighbourhood', tally: { for: 16, against: 6, abstain: 2 },
    spaces: { cohort: { name: 'Hangboard room', note: 'Fingerboards and rings for the climbers among them' } },
    furniture: onBar(2, [f('gym.rack', 19.0, 9.4), f('mat', 21.6, 11.0), f('bench', 18.6, 13.6)]),
  }],
});

// ---------------------------------------------------------------- level 25: the Night owls' and the quiet club floor ("the Lantern")
const club5 = clubFloor({
  id: 'club5', name: 'Club floor 5: the Night owls and the quiet (the Lantern)', level: 25, nb: 'lantern',
  description: 'The top neighbourhood chose the long view and the late hours. Open to everyone: the Sky gallery; the Night café; the Hall of quiet (a standard venue: meditation, Friday prayers, the Friends on Sunday) with its ante-room and garden room; a cinema; a night lounge in the west gap. The east bar is a sky porch. The residents keep a reading room and a workroom of their own.',
  cohort: [
    { id: 'cohort', type: 'library', w: 4.2, name: 'Reading room', note: 'No talking, ever', use: 'library', affinity: 4, fur: () => [f('armchair', 18.6, 11.0, { rot: 160 }), f('armchair', 20.4, 11.0, { rot: 200 }), against(rect(18.1, 8.7, 4.2, 5.7), 'E', 'bookshelf', 0.4, { w: 3.6 })] },
    { id: 'reswork', type: 'cowork', w: 4.2, name: 'Workroom', note: 'Three desks and a door that shuts', use: 'cowork', affinity: 4, fur: () => [f('desk', 25.25, 9.4, { rot: 90 }), f('desk', 25.25, 11.6, { rot: 90 }), f('desk', 22.3, 10.4, { rot: 270 })] },
  ],
  bars: [
    S([{ id: 'skygallery', venue: 'gallery', w: 30, name: 'Sky gallery', note: 'A hundred and sixty metres of wall, ninety metres up' }]),
    S([{ id: 'nightcafe', rest: true, type: 'cafe', w: 30, name: 'Night café', note: 'Open from ten at night until the bakery opens downstairs', occ: 70,
      kit: () => [f('bar.counter', 1.0, 0.6, { w: 4.4 }), gridFill(rect(0.6, 3.0, 28.8, 10.8), 'table.rest2', { dx: 2.8, dy: 3.0, margin: 0.6, max: 26 })] }]),
    S([{ id: 'quiethall', quiet: true, type: 'hallroom', w: 30, name: 'Hall of quiet', note: 'Meditation at six, prayers on Friday, the Friends on Sunday; shoes off', host: 'Whoever keeps the silence that hour', occ: 150,
      kit: () => [array(f('mat', 3.0, 2.0, { rot: 90 }), { nx: 7, ny: 3, dx: 3.4, dy: 3.4 }), array(f('bench', 3.0, 12.6), { nx: 5, dx: 4.6 }), f('shelves', 26.0, 0.1, { w: 3.6, label: 'cushions' })] }]),
    S([{ id: 'quietante', quiet: true, type: 'lounge', w: 14.4, name: 'Ante-room', note: 'Shoes, coats, a kettle; where people talk after', occ: 30, kit: (r) => [against(rect(0, 0, 14.4, TERRACE_Y), 'W', 'bootbench', 1.0, { w: 3.0 }), against(rect(0, 0, 14.4, TERRACE_Y), 'W', 'coats', 5.0, { w: 3.0 }), f('table.long', 4.0, 6.0, { w: 3.6 }), f('table.long', 8.4, 6.0, { w: 3.6 }), f('sofa.3', 4.0, 11.2)] },
      { id: 'cinema', venue: 'cinema', w: 15.6, noS: true, name: 'Cinema', note: 'The film club picks on Sundays; the late show at eleven' }]),
    S([{ id: 'q5store', store: true, w: 3.6, name: 'Quiet hall store', note: 'Cushions, benches, the harmonium' }, { id: 'porch5', porch: true, w: 26.4, name: 'Sky porch', note: 'Open to the air; the stars from a deckchair', kit: porchKit }]),
  ],
  lowers: [
    (ctx) => wedge(ctx, 'K0low', { rest: true, type: 'lounge', name: 'Night lounge', note: 'Sofas for the hour between the café and bed', kit: () => [f('sofa.3', -2.6, 11.0), f('sofa.3', -2.6, 14.6, { rot: 180 }), f('table.coffee', -1.6, 12.9), f('bar.counter', 2.2, 11.4, { w: 3.0, label: 'night bar' })] }),
    (ctx) => wedge(ctx, 'K1low', { quiet: true, type: 'lounge', name: 'Garden room', note: 'Ferns, a bench, the south glass: the quiet hall’s garden', kit: () => [f('bench', -2.4, 13.6), f('planter', -3.6, 11.0, { w: 3.0 }), f('tree.small', 1.6, 12.0)] }),
  ],
  states: [{
    id: 'refit', name: 'The reading room after the 2032 vote', voted: 2032, by: 'the 24 households of the top neighbourhood', tally: { for: 12, against: 10, abstain: 2 },
    spaces: { cohort: { name: 'Night nursery for seedlings', note: 'A grow tent and a reading lamp: the vote was close' } },
    furniture: onBar(2, [f('growbed.standing', 18.6, 9.4), f('growbed.standing', 20.4, 9.4), f('armchair', 19.2, 12.8, { rot: 180 })]),
  }],
});

// ================================================================ LEVEL 28: THE ROOF
// The roof venues the catalogue puts on a roof (an observatory, a tropical glasshouse room, the honey room, the weather station) on the
// west middle bar; the Roof café (a standard restaurant) in the old glasshouse; the sky baths on the next bar east; the residents' roof
// room and garden on the bar to the west; solar roofs at the ends. Reached by all four stairs and all the lifts.
const SKY_CAP = capFor('bath-house', L * D);
const roof = (() => {
  const cp = merge(gapSpaces(0, 'shared'), gapSpaces(1, 'shared'), { spaces: [space('J0', 'riser', joint(0, 0, 7.2), { name: 'Riser', label: false }),
    space('J1', 'roofgarden', [joint(1, 0, 7.2)], { name: 'Bridge' }), space('J2', 'roofgarden', [joint(2, 0, 7.2)], { name: 'Bridge' })] });
  const xs = [0, 1].map((e) => {
    const b = (items) => onBar(END[e], items);
    return {
      spaces: b([space(`X${e}lobby`, 'lobby', X_.lobby, { name: 'Stair lobby' }), space(`X${e}store`, 'corridor', X_.store, { name: 'Roof door' })]),
      doors: b([door(`X${e}lobby`, `X${e}s`, { w: 1.0, at: [-6.8, 0], into: `X${e}s` }), door(`X${e}lobby`, `X${e}l`, { kind: 'sliding', w: 1.1, at: [-4.0, 0] }), door(`X${e}lobby`, `X${e}store`, { kind: 'opening', w: 1.6, at: [-1.4, 0] }), door(`X${e}store`, `roof${END[e]}`, { kind: 'double', w: 1.6, at: [0, 4.0] })]),
      windows: b([win(`X${e}lobby`, 'N', { w: 3.6, at: [-4.2, DECK[0]] })]),
      furniture: b([f('bench', -8.3, -2.9, { rot: 270 })]),
    };
  });
  const lowerGarden = (k) => space(`K${k}low`, 'roofgarden', [GAPS[k].poly(7.2, D)], { name: 'Roof garden', note: k === 0 ? 'Between the residents’ garden and the observatory' : 'Between the café and the sky baths' });
  // bar c2: a roof walk along the north, the four roof venues on it, a garden at the joint end
  const RV = [
    { id: 'tropical', venue: 'tropical-house', x: 0, w: 7.8, name: 'Tropical room', note: 'Under glass, 28 degrees: a banana that fruited once' },
    { id: 'observatory', venue: 'observatory', x: 7.8, w: 5.4, h: 12.6, name: 'Observatory', note: 'Two 5 m domes; red light on the stair' },
    { id: 'honey', venue: 'honey-room', x: 13.2, w: 3.6, name: 'Honey room', note: 'The hives are on the garden beyond' },
    { id: 'weather', venue: 'weather-station', x: 16.8, w: 3.4, name: 'Weather station', note: 'Masts for wind, rain and air quality' },
  ];
  const rvSpaces = [], rvDoors = [], rvWin = [], rvFur = [];
  for (const q of RV) {
    const h = q.h ?? TERRACE_Y, r = { x: q.x, y: 0, w: q.w, h }, area = q.w * h, cap = capFor(q.venue, area);
    rvSpaces.push(space(q.id, typeOf(q.venue), rect(q.x, 0, q.w, h), { name: q.name, note: q.note, zone: 'public', occupancy: Math.round(area / 6), ...AB(q.venue, cap), glazed: q.id === 'tropical' }));
    rvDoors.push(door('walk2', q.id, { w: 0.9, at: [q.x + q.w / 2, h], into: q.id }));
    rvWin.push(win(q.id, 'N', { w: Math.min(2.4, q.w - 0.8), at: [q.x + q.w / 2, 0] }));
    rvFur.push(KIT[q.venue](r, cap));
  }
  return floor({
    id: 'roof', name: 'Roof: the observatory, the Roof café and the sky baths', levels: 28, height: 4.6, roof: true,
    acoustic: 'The roof rooms, the café and the sky baths stand on a floating deck over an insulated roof slab; the hot pool sits in its own tank on isolators. The walk-up homes below hear rain on the glass.',
    description: 'At about 115 m. On the west middle bar a roof walk serves the tropical room, the observatory’s two domes, the honey room and the weather station, with the hives on a garden beyond; the Roof café fills the east middle bar; the sky baths the next bar east. The residents have their roof room and garden on the bar to the west; solar roofs on the end bars. Every stair and lift reaches here.',
    plate: [...BARS.map((_, i) => barPoly(i)), ...corePlates(), GAPS[0].poly(7.2, D), GAPS[1].poly(7.2, D)],
    spaces: [
      ...cp.spaces, ...xs.flatMap((x) => x.spaces),
      space('roof0', 'roofgarden', [barRect(0, 0, 0, L, 2.4), barRect(0, 0, 2.4, 6.0, D - 2.4)], { name: 'Roof walk', sunny: true }), space('pv0', 'pv', [barRect(0, 6.0, 2.4, 24.0, D - 2.4)], { name: 'Solar roof', planting: false }),
      space('roof1', 'roofgarden', [barRect(1, 0, 0, 24.6, D), barRect(1, 24.6, 4.8, 5.4, 12.0)], { name: 'Residents’ roof garden', note: 'Raised beds, a long table, a fire bowl; residents only', sunny: true, planting: 0.3 }),
      ...onBar(2, [space('walk2', 'roofgarden', [rect(0, TERRACE_Y, L, D - TERRACE_Y), rect(20.2, 0, 9.8, TERRACE_Y), rect(7.8, 12.6, 5.4, 1.8)], { name: 'Roof walk and hive garden', note: 'Six hives at the joint end, out of the wind', sunny: true, planting: 0.25 }), ...rvSpaces]),
      ...onBar(3, [space('roofcafe', 'cafe', rect(0, 0, L, D), { name: 'Roof café', note: 'In the old glasshouse: figs and citrus round the tables, the city to the south', host: 'Cooks from the Supper room', occupancy: 100, zone: 'public', glazed: true, ...REST() })]),
      ...onBar(4, [
        space('skychg', 'changing', rect(0, 0, 5.4, 12.0), { name: 'Sky baths changing', note: 'Robes, lockers, an accessible room', zone: 'public', ...AB('bath-house', SKY_CAP) }),
        space('skybaths', 'spa', [[5.4, 0], [L, 0], [L, D], [0, D], [0, 12.0], [5.4, 12.0]], { name: 'Sky baths', note: 'A warm pool under a glass roof that slides open, a sauna facing south, the city below', host: 'The bath keepers’ rota', occupancy: 50, zone: 'public', ...AB('bath-house', SKY_CAP) }),
      ]),
      space('roof5', 'roofgarden', [barRect(5, 0, 0, L, 2.4), barRect(5, 0, 2.4, 6.0, D - 2.4)], { name: 'Roof walk', sunny: true }), space('pv5', 'pv', [barRect(5, 6.0, 2.4, 24.0, D - 2.4)], { name: 'Solar roof', planting: false }),
      lowerGarden(0), lowerGarden(1),
      ...onBar(1, [space('roofroom', 'lounge', rect(24.6, 0, 5.4, 4.8), { name: 'Roof room', note: 'The residents’ glass room on the roof: tea at sunset', access: 'residents', serves: 'building', use: 'lounge' })]),
    ],
    doors: [
      ...cp.doors, ...xs.flatMap((x) => x.doors),
      ...[0, 1].flatMap((k) => onGap(k, [door(`K${k}pass`, `K${k}low`, { kind: 'double', w: 1.6, at: [0.2, Y_BOT] })])),
      door('K0low', 'roof1', { kind: 'opening', w: 3.0, at: BARS[1].W(0, 12.0) }), door('K0low', 'walk2', { kind: 'opening', w: 1.8, at: BARS[2].W(0, 15.6) }),
      door('K1low', 'roofcafe', { kind: 'double', w: 1.8, at: BARS[3].W(0, 12.0) }), door('K1low', 'skychg', { kind: 'hinged', w: 1.0, at: BARS[4].W(0, 9.6), into: 'skychg' }),
      door('walk2', 'J1', { kind: 'double', w: 1.8, at: BARS[2].W(L, 1.2) }), door('J1', 'roofcafe', { kind: 'double', w: 1.8, at: BARS[3].W(L, 3.6) }),
      door('skybaths', 'J2', { kind: 'double', w: 1.6, at: BARS[4].W(L, 3.6) }), door('J2', 'roof5', { kind: 'opening', w: 1.8, at: BARS[5].W(L, 1.2) }),
      ...onBar(2, rvDoors),
      ...onBar(4, [door('skychg', 'skybaths', { kind: 'hinged', w: 1.0, at: [5.4, 5.2], into: 'skybaths' })]),
      ...onBar(1, [door('roof1', 'roofroom', { kind: 'glazed', w: 1.8, at: [27.3, 4.8] })]),
      door('roof0', 'pv0', { kind: 'opening', w: 1.0, at: BARS[0].W(6.0, 8.4) }), door('roof5', 'pv5', { kind: 'opening', w: 1.0, at: BARS[5].W(6.0, 8.4) }),
    ],
    windows: [...cp.windows, ...xs.flatMap((x) => x.windows), ...onBar(1, [win('roofroom', 'N', { w: 3.6, at: [27.3, 0] })]), ...onBar(2, rvWin),
      ...onBar(3, [win('roofcafe', 'N', { w: 6.0, at: [8.0, 0] }), win('roofcafe', 'N', { w: 6.0, at: [22.0, 0] }), win('roofcafe', 'S', { w: 8.0, at: [8.0, D] }), win('roofcafe', 'S', { w: 8.0, at: [22.0, D] })])],
    furniture: [
      ...cp.furniture, ...xs.flatMap((x) => x.furniture),
      ...onBar(1, [array(f('herbbed', 2.0, 2.0, { rot: 90 }), { nx: 4, dx: 4.2 }), f('table.shared', 4.0, 10.0), f('firepit', 13.0, 10.4), array(f('bench.park', 16.0, 13.4), { nx: 3, dx: 2.4 }), f('pergola', 3.0, 9.0, { w: 7.0, d: 4.0 }), f('sofa.2', 25.0, 0.4), f('table.coffee', 25.4, 1.8)]),
      ...onBar(2, [...rvFur.flat(), array(f('beehive', 22.0, 5.0), { nx: 3, ny: 2, dx: 2.0, dy: 3.0 }), f('bench.park', 21.0, 11.6), array(f('planter', 1.0, 16.1, { w: 3.0 }), { nx: 4, dx: 7.0 })]),
      ...onBar(3, [gridFill(rect(0.6, 1.0, 28.8, 12.4), 'table.rest4', { dx: 3.6, dy: 3.2, margin: 0.6, max: 21 }), f('bar.counter', 12.0, 14.6, { w: 6.0, label: 'café counter' }), f('tree', 1.0, 13.4), f('tree', 25.6, 13.4), f('robot', 20.0, 15.6)]),
      ...onBar(4, [f('wc.accessible', 3.4, 0.4), array(f('shower.level', 0.4, 0.4), { ny: 2, dy: 1.6 }), f('lockers', 4.8, 7.0, { rot: 90 }), f('bench.changing', 2.2, 5.6, { rot: 90 }), f('lockers', 0.1, 4.2, { rot: 270 }),
        f('pool', 9.0, 3.0, { w: 10.0, d: 6.0, label: 'warm pool' }), f('sauna.tier', 22.0, 2.0, { w: 4.0 }), f('sauna.stove', 26.4, 2.2), f('plunge', 22.6, 6.4), f('hottub', 25.6, 9.4), f('pool.steps', 7.4, 4.8, { rot: 270 }), array(f('lounger', 9.0, 11.6, { rot: 90 }), { nx: 3, ny: 2, dx: 4.4, dy: 1.6, label: undefined }), f('plant', 29.2, 16.0), f('robot', 4.0, 15.6)]),
      ...[0, 5].flatMap((i) => onBar(i, [array(f('pv', 7.0, 3.0), { nx: 14, ny: 6, dx: 1.6, dy: 2.2 }), f('bench.park', 1.0, 8.0, { rot: 270 })])),
    ],
  });
})();

// ================================================================ THE SITE: the Sun Court inside the curve
const P = (i, x, y) => BARS[i].W(x, y);
const GP = (k, x, y) => { const g = GAPS[k], r = g.psi * RAD, xx = g.fr.mirror ? -x : x; return [g.fr.at[0] + xx * Math.cos(r) - y * Math.sin(r), g.fr.at[1] + xx * Math.sin(r) + y * Math.cos(r)]; };
const ARC = [P(0, 0, D), P(0, L, D), P(1, 0, D), P(2, 0, D), P(2, L, D), P(3, 0, D), P(4, 0, D), P(4, L, D), P(5, 0, D)];
const COURT = [...ARC, [ARC[8][0], 96], [ARC[0][0], 96]];
const suncourt = space('suncourt', 'court', [COURT], { name: 'The Sun Court', note: 'Open to the south; the food hall’s tables, the pool garden, a lawn for the district', sunny: true, planting: 0.25 });


// ================================================================ ROUTES THROUGH THE BUILDING
const LIFT = (k) => GP(k, 3.4, Y_LOB + 1.0); // standing in front of the passenger lifts of gap k
const LOBBY = (k) => GP(k, 3.4, 1.6);
const routes = [
  route('lanes', 'An evening that starts at the lanes and ends in the machine shop', [
    stop(GP(0, 0.4, 14.6), '18:45: shoes on at the lanes concourse; lane four is booked for seven', { floor: 'tall', time: '18:45' }),
    stop(P(1, 2.8, 7.6), 'Three games; the robot in the aisle behind the pinsetters clears a jam', { floor: 'tall', time: '19:00', via: [GP(0, 0.4, 12.0), P(1, 1.4, 11.0)] }),
    stop(LIFT(0), 'Out through the concourse and the passage to the lifts', { floor: 'tall', time: '20:30', via: [P(1, 1.4, 11.0), GP(0, 0.2, 12.0), GP(0, 0.2, Y_BOT - 0.5), GP(0, 0.2, Y_LOB + 1.0)] }),
    stop(P(2, 15.0, 10.0), 'Down one floor and out to the court: noodles at the Long Kitchen', { floor: 'street', time: '20:45', via: [GP(0, 0.2, Y_LOB + 1.0), GP(0, 0.2, Y_BOT + 1.0), GP(0, 0.2, 16.0), P(2, 6.0, D + 1.0), P(2, 15.0, D)] }),
    stop(P(4, 5.1, 2.0), 'Along the court, through the east passage, in at the machine shop’s street door', { floor: 'street', time: '21:30', via: [P(2, 15.0, D), P(3, 14.0, D + 1.2), GP(1, 0.2, 16.0), GP(1, 0.2, Y_BOT), GP(1, -1.6, 0.6), GP(1, -1.6, -1.2), P(4, 5.1, -1.2)] }),
    stop(P(4, 2.0, 2.6), 'A friend’s lathe is free: turning a brass knob for the league trophy', { floor: 'street', time: '21:45' }),
    stop(P(4, 1.4, 15.4), 'Lights off at eleven; the robot clears the swarf and docks', { floor: 'street', time: '23:00', via: [P(4, 2.0, 9.0)] }),
  ]),
  route('arrival', 'A new arrival’s first week', [
    stop(GP(0, -1.6, 0.6), 'Monday, 10:00: arrives with two bags and a plant; the lobby door knows her key already', { floor: 'street', time: 'Mon 10:00' }),
    stop(LIFT(0), 'Up to the lower deck of the Makers’ neighbourhood', { floor: 'street', time: 'Mon 10:02', via: [LOBBY(0)] }),
    stop(P(1, 17.4, -2.1), 'Along the deck past two planters to her door, a pair with the pod of the loft below', { floor: 'deckA', time: 'Mon 10:04', via: [LOBBY(0), P(1, 1.0, -2.1)] }),
    stop(P(2, 12.24, -1.6), 'Tuesday: the residents’ key door on the club floor, one flight up', { floor: 'club1', time: 'Tue 19:00', via: [LOBBY(0), P(2, 1.0, -2.1)] }),
    stop(P(2, 6.4, 11.6), 'Supper at the Table: somebody else is cooking, which is the point', { floor: 'club1', time: 'Tue 19:10', via: [P(2, 12.2, 8.0), P(2, 6.4, 8.0)] }),
    stop(P(2, 2.8, 3.6), 'Thursday: her sister stays in guest suite 1, two minutes from her door', { floor: 'club1', time: 'Thu 21:00', via: [P(2, 12.2, 8.0), P(2, 12.2, -1.6), P(2, 1.0, -1.6)] }),
    stop(P(0, 15.0, 7.0), 'Sunday: the Hall on the hall floor, the yearly vote; she votes for the boat shed', { floor: 'hall', time: 'Sun 11:00' }),
  ]),
  route('friday', 'A Friday: the residents’ table, then the sky baths', [
    stop(P(2, 12.6, 11.6), 'Friday 18:30: cooking for twenty in the club kitchen', { floor: 'club2', time: '18:30' }),
    stop(P(2, 6.4, 11.6), 'Supper at the Table; the terrace doors open', { floor: 'club2', time: '19:15' }),
    stop(P(2, 12.24, -1.6), 'Out through the key door to the gallery', { floor: 'club2', time: '21:00', via: [P(2, 6.4, 8.0), P(2, 12.2, 8.0)] }),
    stop(LIFT(1), 'Up eighteen floors in the lift with a towel', { floor: 'club2', time: '21:02', via: [P(2, 1.0, -2.1), P(3, 1.0, -2.1), LOBBY(1)] }),
    stop(GP(1, 0.2, 12.4), 'Out into the roof garden between the café and the baths', { floor: 'roof', time: '21:04', via: [LOBBY(1), GP(1, 0.2, Y_BOT)] }),
    stop(P(4, 1.2, 4.0), 'Changing, a robe', { floor: 'roof', time: '21:06', via: [P(4, 0.0, 9.6)] }),
    stop(P(4, 14.0, 6.0), 'The warm pool; the glass roof slides open', { floor: 'roof', time: '21:15', via: [P(4, 2.4, 5.2)] }),
    stop(P(4, 23.6, 3.0), 'The sauna, facing south over the lit court', { floor: 'roof', time: '21:45' }),
  ]),
  route('neighbour', 'A neighbour from two streets away', [
    stop([ARC[3][0] - 8, 120], 'Saturday 10:00: across the Sun Court from the tram', { floor: 'street', time: '10:00' }),
    stop(P(3, 9.0, 9.0), 'Vegetables at the corner grocer', { floor: 'street', time: '10:05', via: [P(3, 9.0, D)] }),
    stop(P(2, 15.0, 10.0), 'Coffee and a bun in the Long Kitchen', { floor: 'street', time: '10:20', via: [P(3, 9.0, D), P(2, 15.0, D)] }),
    stop(LIFT(1), 'Through the passage to the lifts: nothing up there but galleries and open rooms', { floor: 'street', time: '10:40', via: [P(2, 15.0, D), P(3, 25.0, D + 1.0), GP(1, 0.2, 16.0), GP(1, 0.2, Y_LOB + 1.0)] }),
    stop(P(4, 12.0, 7.0), 'Chess in the board-game room on the Players’ floor', { floor: 'club3', time: '11:00', via: [LOBBY(1), P(4, 1.0, -2.1), P(4, 14.1, -2.1)] }),
    stop(P(3, 15.0, 8.0), 'Lunch at the Roof café among the figs', { floor: 'roof', time: '13:00', via: [GP(1, 0.2, 12.0), P(3, 0.5, 12.0)] }),
  ]),
  route('maker', 'A maker’s working day', [
    stop(P(0, 5.6, 3.0), 'Coffee at home: an A loft on the lower deck', { floor: 'deckA', time: '07:00' }),
    stop(P(0, 4.6, 7.0), 'One flight up: a glaze firing in the pottery', { floor: 'club1', time: '08:00', via: [P(0, -3.9, -2.1), P(0, 4.6, -2.1)] }),
    stop(P(1, 3.0, 7.0), 'Testing the glaze for lead in the chemistry lab', { floor: 'club1', time: '10:30', via: [P(0, 4.6, -2.1), P(1, 3.0, -2.1)] }),
    stop(P(4, 5.0, 8.0), 'Down to the machine shop to turn a handle', { floor: 'street', time: '13:00' }),
    stop(P(4, 5.0, D + 1.2), 'Lunch on the court in the sun', { floor: 'street', time: '13:30', via: [P(4, 5.0, D)] }),
    stop(P(1, 7.5, 7.0), 'Evening: fixing a lamp at the repair café', { floor: 'hall', time: '18:00' }),
  ]),
  route('robot', 'A robot’s night in the hot shop', [
    stop(P(1, 4.2, 8.0), '02:10: off its dock in the depot on the street floor', { floor: 'street', time: '02:10' }),
    stop(P(0, 26.0, 2.4), 'Into the glass hot shop by the street: batch and cullet into the furnace', { floor: 'street', time: '02:15', via: [P(1, 4.2, -1.0), P(0, 22.2, -1.0)] }),
    stop(P(0, 3.0, 12.6), 'The foundry: knocks out yesterday’s moulds on the sand floor', { floor: 'street', time: '03:00', via: [P(0, 22.2, -1.0), P(0, 4.2, -1.0)] }),
    stop(GP(0, -5.2, 8.0), 'Through the depot to the dock under the goods lift', { floor: 'street', time: '05:50', via: [P(0, 4.2, -1.0), P(1, 4.2, -1.0), P(1, 0.6, 5.0)] }),
    stop(P(1, 14.4, -1.5), 'Up the goods lift to the lower deck: a parcel through the hatch of a pod', { floor: 'deckA', time: '06:15', via: [GP(0, -5.2, 2.0), P(1, 1.0, -2.1), P(1, 14.4, -2.1)] }),
    stop(GP(0, -5.2, 2.0), 'Back to the lift, the dock, a charge', { floor: 'deckA', time: '06:20', via: [P(1, 1.0, -2.1)] }),
  ]),
];

export default building({
  id: 'crescent', name: 'The Sun Crescent', phase: 'Young people',
  tagline: 'A faceted arc of 120 through lofts for young people living alone, every terrace to the sun, five neighbourhoods each with a club floor, and the makers’ and movers’ long tail: a foundry and a machine shop on the street, nine bowling lanes, labs, courts, a black box and an observatory.',
  description: 'Six bars of 30 x 16.8 m on a 110 m circle, turned 16.8 degrees to each other within a segment and 22.2 degrees across the gaps. Every home is one bar a floor, open on its north and south faces. Skip-stop decks every other floor: deck homes are level with the lifts; the others are a private flight up or down. Each household has 418 m² of home and its share of 186 m² of shared rooms: about 15 m² in rooms only residents use and vote on, about 39 m² in standard neighbourhood venues of the city model (restaurants, a grocer, a community hall, a hall of quiet) and the rest in long-tail venues built because the city can.',
  household: 1, residents: 120, storeys: 29, north: 0, latitude: 40.7, minOutdoorDepth: 2.4, seats: true, sprinklered: true,
  cohort: 'young',
  neighbourhoods: [
    { id: 'makers', name: 'The Makers', levels: [3, 7] }, { id: 'cooks', name: 'The Cooks and hosts', levels: [8, 12] }, { id: 'players', name: 'The Players', levels: [13, 17] },
    { id: 'movers', name: 'The Movers', levels: [18, 22] }, { id: 'lantern', name: 'The Night owls and the quiet', levels: [23, 27] },
  ],
  units: { A, B, D: Dq, C, C2, E, F },
  cores: CORES,
  floors: [street, tall, hall, downFloor, deckA, club1, club2, club3, club4, club5, deckB, upFloor, roof],
  outdoor: [suncourt],
  siteFurniture: [
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => [f('tree', ...P(i, 8.0, D + 7.0)), f('tree', ...P(i, 22.0, D + 7.0)), f('bench.park', ...P(i, 15.0, D + 3.0))]),
    ...[2].flatMap((i) => array(f('table.rest4', ...P(i, 4.0, D + 1.6)), { nx: 5, dx: 5.0 }).map((it, k) => ({ ...it, x: P(i, 4.0 + 5.0 * k, D + 1.6)[0], y: P(i, 4.0 + 5.0 * k, D + 1.6)[1] }))),
    f('lawn', 110, 66, { w: 30, d: 14 }), f('fountain', 124, 84), f('tree', 96, 86), f('tree', 150, 86), f('water.play', 66, 80), f('bikerack', 150, 58), f('bikerack', 96, 58),
  ],
  sections: [{ id: 'home', name: 'Section through the middle west bar (a home a floor)', x: 109 }, { id: 'core', name: 'Section through the west gap (stair, lifts, the gap rooms)', x: 88.5 }],
  routes,
});
