// The Courtyard cluster: homes for families (phase H6: supply-led abundance; the open rooms redone).
// A square ring, 96 x 96 m, round a 67.2 m court that no vehicle enters. Three wings of homes (north, east, west), nine
// storeys over a ground floor of shared rooms; the south wing is the neighbourhood's children's house (the park school, an
// archery range, a science floor, a roof restaurant) and stops at level 5 so the sun reaches the court. Wings are 14.4 m deep. Each wing is two
// "slots" of 31.2 x 14.4 m with a 4.8 m band between them (the back stair); four corner houses of 14.4 x 14.4 m hold two
// stairs, a passenger lift, a goods and robot lift, an L-shaped landing and, on each floor, the residents' room, store or
// void the programme asks for. A one-storey square front (67.2 x 14.4 m) lines the square on the south.
// Shared rooms are residents' rooms (access: 'residents', sized for the 233 residents at the high scenario, re-fitted by their
// vote) or open rooms (access: 'open'): three whole standard venues of the city model (basis: 'demand': a nursery, a primary
// school, a restaurant) and sixteen long-tail venues from the catalogue (basis: 'abundance', each for a stated capacity). Visitors
// reach open rooms from the street or the square without passing a front door, a residents' room or the court (docs/homes/family.md).
// 54 households: 38 single-level homes (A, B) and 16 two-storey homes (C, D) on the west wing, entered from a deck.
// Coordinates: metres, x east, y south (down). North is up.
import {
  building, floor, unit, level, room, space, core, door, entry, open, win, f, against, array, place, note, route, stop, rect, frame, sightline,
} from '../schema.js';

// ---------------------------------------------------------------- dimensions and frames
const RING = 96, C = 14.4, SL = 31.2, MB = 4.8, M0 = 45.6, M1 = 50.4, FAR = 81.6;
const X = 0.16, I = 0.07; // stand-off from an outside or party wall, and from a partition (walls are drawn on centre lines)
const r2 = (v) => Math.round(v * 100) / 100;
// the same transform frame() applies, for single points (routes, placements)
const TF = (o) => ([x, y]) => {
  const m = o.mirror || '';
  if (m.includes('x')) x = -x;
  if (m.includes('y')) y = -y;
  if (o.rot === 90) [x, y] = [-y, x]; else if (o.rot === 270) [x, y] = [y, -x]; else if (o.rot === 180) [x, y] = [-x, -y];
  return [r2(x + o.at[0]), r2(y + o.at[1])];
};
const FR = (o, x, y, w, h) => { const a = TF(o)([x, y]), b = TF(o)([x + w, y + h]); return rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); };
// Corner houses are drawn for the north-west corner: street walls on the west (x = 0) and north (y = 0); the wall at x = 14.4
// meets the north or south wing, the wall at y = 14.4 meets the west or east wing.
const CORNER = { nw: { at: [0, 0] }, ne: { at: [RING, 0], mirror: 'x' }, sw: { at: [0, RING], mirror: 'y' }, se: { at: [RING, RING], mirror: 'xy' } };
const WORD = { nw: 'North-west', ne: 'North-east', sw: 'South-west', se: 'South-east' };
const KEYS = ['nw', 'ne', 'se', 'sw'];
// Slots are drawn with x = 0 at the corner house and x = 31.2 at the middle band, y = 0 on the court side, y = 14.4 on the street.
const SLOT = {
  n1: { at: [C, C], mirror: 'y' }, n2: { at: [FAR, C], mirror: 'xy' },
  e1: { at: [FAR, C], mirror: 'y', rot: 90 }, e2: { at: [FAR, FAR], rot: 270 },
  w2: { at: [C, C], rot: 90 }, w1: { at: [C, FAR], mirror: 'x', rot: 90 },
  s2: { at: [C, FAR] }, s1: { at: [FAR, FAR], mirror: 'x' },
};
// Middle bands: u = 0 on the side of the first slot, v = 0 on the court side.
const MID = { n: { at: [M0, C], mirror: 'y' }, e: { at: [FAR, M0], mirror: 'y', rot: 90 }, w: { at: [C, M0], rot: 90 }, s: { at: [M0, FAR] } };
const WING = { n: 'North', e: 'East', w: 'West', s: 'South' };
// frame() transforms arrays and items; a group { spaces, doors, windows, furniture, notes } is transformed key by key
const inF = (o, items) => (items && !Array.isArray(items) && !items.kind && !items.id && (items.spaces || items.doors || items.furniture || items.windows || items.notes)
  ? Object.fromEntries(Object.entries(items).map(([key, v]) => [key, frame(o, v)])) : frame(o, items));
const inC = (k, items) => inF(CORNER[k], items);
const inS = (k, items) => inF(SLOT[k], items);
const inM = (k, items) => inF(MID[k], items);
const sp = (k) => TF(SLOT[k]), cp = (k) => TF(CORNER[k]), mp = (k) => TF(MID[k]);
const slotAt = (k, x0 = 0, len = SL) => { const p = FR(SLOT[k], x0, 0, len, C); return [p[0][0], p[0][1]]; };

// ================================================================ HOMES ON ONE LEVEL (A and B)
// Frame: 31.2 x 14.4 m. x = 0 is the corner house (front door), x = 31.2 the back stair (back door); y = 0 is the court.
// Cross walls on the 5.2 m grid at 5.2, 10.4, 15.6, 20.8 and 26.0; bands 0 to 6.0 (court), 6.0 to 8.4, 8.4 to 14.4 (street).
//   bay 1            threshold: entry, mud room and laundry (with the parcel hatch), pantry, WC, and store + study (A) or the suite (B)
//   bays 2 and 3     the loud heart: kitchen, the outdoor room, the big table, the family room
//   bays 4 to 6      the quiet wing behind a door: play room and children's rooms on the court, bath, linen, quiet room and main bedroom on the street
// Area: 31.2 x 14.4 = 449.28; outdoor room 5.2 x 6.0 = 31.2; private 418.08 m2.
function flatHome({ id, kind, name, occupants, description }) {
  const B = kind === 'B';
  const rooms = [], doors = [], wins = [], fur = [];
  const R = (rid, type, shape, opts) => { const r = room(rid, type, shape, opts); rooms.push(r); return r; };

  // ---- bay 1: the threshold
  let mud;
  if (B) {
    const st = R('store', 'storage', rect(0, 0, 2.8, 2.6), { name: 'Pram and scooter store' });
    mud = R('mud', 'laundry', rect(0, 2.6, 2.8, 3.4), { name: 'Mud room', note: 'Parcel hatch from the landing' });
    doors.push(door('mud', 'store', { kind: 'sliding', w: 0.9, at: [1.5, 2.6] }));
    wins.push(win('store', 'N', { w: 0.9, kind: 'high' }));
    fur.push(against(st, 'W', 'shelves', 0.3, { gap: X }), f('pram', 1.95, 0.35), against(st, 'N', 'toybox', 1.0, { gap: X }),
      against(mud, 'W', 'parcel.hatch', 0.25, { gap: 0.02 }), against(mud, 'W', 'washer', 1.3, { gap: X }), against(mud, 'W', 'dryer', 1.95, { gap: X }),
      against(mud, 'E', 'bootbench', 0.3, { gap: I }), against(mud, 'E', 'coats', 1.9, { gap: I }));
  } else {
    mud = R('mud', 'laundry', rect(0, 0, 2.8, 6.0), { name: 'Mud room and laundry', note: 'Parcel hatch from the landing' });
    wins.push(win('mud', 'N', { w: 1.2 }));
    fur.push(against(mud, 'W', 'parcel.hatch', 0.4, { gap: 0.02 }), against(mud, 'W', 'washer', 1.5, { gap: X }), against(mud, 'W', 'dryer', 2.15, { gap: X }), against(mud, 'W', 'sink.utility', 2.85, { gap: X }),
      against(mud, 'E', 'airer', 0.4, { gap: I }), against(mud, 'E', 'bootbench', 2.6, { gap: I }), against(mud, 'E', 'coats', 4.15, { gap: I }));
  }
  const pantry = R('pantry', 'pantry', rect(2.8, 0, 2.4, 3.6), { name: 'Pantry' });
  const wc = R('wc', 'wc', rect(2.8, 3.6, 2.4, 2.4), { name: 'WC' });
  const ent = R('entry', 'entry', rect(0, 6.0, 5.2, 2.4), { name: 'Entry', note: 'Bags down, boots off' });
  doors.push(
    entry('entry', { at: [0, 7.2], w: 1.0 }),
    door('entry', 'mud', { w: 0.9, at: [1.2, 6.0], into: 'mud' }),
    door('entry', 'wc', { kind: 'sliding', w: 0.8, at: [4.0, 6.0] }),
    door('entry', 'dining', { kind: 'opening', w: 1.6, at: [5.2, 7.2] }),
    door('pantry', 'kitchen', { kind: 'sliding', w: 0.8, at: [5.2, 0.7] }),
  );
  // a slot of glass beside the front door, onto the landing: who is out there?
  wins.push(win('pantry', 'N', { w: 0.9, kind: 'high' }), win('entry', 'W', { w: 0.5, at: [0, 6.35] }));
  fur.push(
    against(pantry, 'W', 'shelves', 0.3, { w: 3.0, gap: I }), against(pantry, 'S', 'shelves', 0.8, { w: 1.4, gap: I }),
    against(wc, 'N', 'wc', 1.5, { gap: I }), against(wc, 'W', 'basin', 0.5, { gap: I }),
    against(ent, 'N', 'bootbench', 1.95, { gap: I }),
  );
  if (!B) {
    const store = R('store', 'storage', rect(0, 8.4, 2.6, 6.0), { name: 'Family store', note: 'Pram, bikes, tent, sledge' });
    const study = R('study', 'study', rect(2.6, 8.4, 2.6, 6.0), { name: 'Study', note: 'Work by the door, not in the house' });
    doors.push(door('entry', 'store', { kind: 'sliding', w: 0.9, at: [1.3, 8.4] }), door('entry', 'study', { w: 0.85, at: [4.3, 8.4], into: 'study', hinge: 'end' }));
    wins.push(win('study', 'S', { w: 1.6 }));
    fur.push(
      against(ent, 'S', 'coats', 2.2, { gap: I }),
      against(store, 'W', 'shelves', 1.3, { w: 3.2, gap: X }), f('pram', 0.2, 13.1), f('bike', 1.9, 9.9), f('bike', 1.9, 11.9),
      against(study, 'W', 'desk', 2.6, { gap: I }), against(study, 'E', 'bookshelf', 1.4, { w: 2.8, gap: I }), f('armchair', 3.1, 13.3, { rot: 180 }),
    );
  } else {
    // the suite: wet room, lobby and bedroom, all on one level floor with 0.9 m doors, three steps from the front door and the lift
    const gbath = R('gbath', 'bath', rect(0, 8.4, 3.0, 2.4), { name: 'Wet room', note: 'Level floor, rails', accessible: true });
    R('globby', 'hall', rect(3.0, 8.4, 3.4, 2.4), { name: "Gran's lobby", note: 'Her coat, her walker', accessible: true });
    const gbed = R('gbed', 'bedroom', rect(0, 10.8, 6.4, 3.6), { name: "Gran's room", note: 'Bed clear on both sides; her own kettle', accessible: true });
    doors.push(
      door('entry', 'globby', { w: 0.95, at: [4.1, 8.4], into: 'globby' }),
      door('globby', 'gbath', { kind: 'sliding', w: 0.9, at: [3.0, 9.6] }),
      door('globby', 'gbed', { w: 0.9, at: [5.4, 10.8], into: 'gbed', hinge: 'end' }),
      door('globby', 'dining', { kind: 'sliding', w: 0.9, at: [6.4, 9.7] }),
    );
    wins.push(win('gbed', 'S', { w: 3.0, at: [2.4, 14.4] }));
    fur.push(
      against(ent, 'S', 'coats', 1.0, { gap: I }),
      f('shower.level', 0.12, 9.5), against(gbath, 'N', 'wc', 2.2, { gap: I }), against(gbath, 'N', 'basin', 0.9, { gap: I }), f('turn', 0.9, 9.2), f('grab.rail', 1.6, 8.5),
      f('walker', 5.6, 8.55),
      against(gbed, 'N', 'bed.double', 1.2, { gap: I }), f('bedside', 0.7, 10.9), f('bedside', 2.75, 10.9), f('turn', 2.9, 12.75),
      against(gbed, 'E', 'wardrobe', 1.5, { gap: I }), f('armchair', 0.4, 13.3, { rot: 180 }), against(gbed, 'N', 'cupboard', 3.3, { w: 1.0, d: 0.5, gap: I }),
    );
  }

  // ---- bays 2 and 3: the loud heart
  const kitchen = R('kitchen', 'kitchen', rect(5.2, 0, 5.2, 6.0), { name: 'Kitchen', note: 'The sink looks at the outdoor room and the court' });
  const terrace = R('terrace', 'terrace', rect(10.4, 0, 5.2, 6.0), { name: 'Outdoor room', note: 'Table, sand and herbs, 6 m deep' });
  const dining = R('dining', 'dining', B ? [[5.2, 6.0], [10.4, 6.0], [10.4, 14.4], [6.4, 14.4], [6.4, 8.4], [5.2, 8.4]] : rect(5.2, 6.0, 5.2, 8.4), { name: 'The big table', note: 'Homework, feasts, glue' });
  const family = R('family', 'living', rect(10.4, 6.0, 5.2, 8.4), { name: 'Family room', note: 'The loud room' });
  doors.push(
    open('kitchen', 'dining'),
    door('dining', 'family', { kind: 'opening', w: 3.4, at: [10.4, 11.5] }),
    door('kitchen', 'terrace', { kind: 'glazed', w: 4.8, at: [10.4, 3.0] }),
    door('family', 'terrace', { kind: 'glazed', w: 3.2, at: [13.0, 6.0] }),
    door('family', 'hall', { w: 1.0, at: [15.6, 7.2], into: 'hall', glazed: true }),
  );
  wins.push(win('kitchen', 'N', { w: 3.4, at: [8.4, 0] }), win('dining', 'S', { w: B ? 2.6 : 3.6, at: [B ? 8.4 : 7.8, 14.4] }), win('family', 'S', { w: 3.6 }));
  const tx = B ? 7.5 : 6.85;
  fur.push(
    // kitchen: sink under the court window, hob and tall units on the pantry wall, an island to sit at
    against(kitchen, 'N', 'counter', 1.0, { w: 4.0, gap: X }), against(kitchen, 'N', 'sink', 1.7, { gap: X }), against(kitchen, 'N', 'dishwasher', 2.7, { gap: X }),
    against(kitchen, 'W', 'fridge', 1.9, { gap: I }), against(kitchen, 'W', 'counter', 2.7, { w: 2.4, gap: I }), against(kitchen, 'W', 'hob', 3.3, { gap: I }), against(kitchen, 'W', 'oven', 5.2, { gap: I }),
    f('hood', 5.3, 3.15, { rot: 270 }), f('island.stools', 7.2, 2.0),
    // outdoor room: the sand is in the cone you see from the sink
    f('table.dining6', 12.9, 0.75), f('sandpit', 10.9, 3.0, { w: 1.9, d: 1.9 }), f('planter', 10.6, 0.3, { w: 1.8 }), f('plant', 14.9, 5.3), f('bench', 13.6, 5.35, { w: 1.2 }),
    // the big table
    f('table.long', tx, 9.0, { rot: 90 }), against(dining, 'S', 'windowseat', B ? 2.3 : 1.7, { gap: X }), f('plant', 9.7, 13.6),
    // family room: the screen is on the wall away from the quiet rooms
    f('rug', 12.2, 9.2, { w: 3.0, d: 2.6 }), f('sofa.corner', 13.44, 8.9, { rot: 90 }), f('table.coffee', 12.1, 10.0, { rot: 90 }),
    against(family, 'W', 'tv', 1.6, { gap: I }), against(family, 'S', 'toybox', 0.4, { gap: X }), against(family, 'S', 'piano.upright', 2.0, { gap: X }), f('beanbag', 11.0, 6.4),
  );
  if (!B) fur.push(against(dining, 'W', 'cupboard', 3.6, { w: 2.4, d: 0.5, gap: I }), f('plant', 5.4, 13.6));

  // ---- bays 4 to 6: the quiet wing
  const hall = R('hall', 'hall', rect(15.6, 6.0, 15.6, 2.4), { name: 'Gallery', note: 'Glass at both ends' });
  const play = R('play', 'playroom', rect(15.6, 0, 5.2, 6.0), { name: 'Play room', note: 'Glass wall to the outdoor room', buffer: 'Floating floor on resilient mounts, as in every room of the homes.' });
  const kid1 = R('kid1', 'bedroom', [[20.8, 0], [24.8, 0], [24.8, 2.0], [26.0, 2.0], [26.0, 6.0], [20.8, 6.0]], { name: "Older child's room", note: 'Door into the hide' });
  const hide = R('hide', 'nook', rect(24.8, 0, 2.4, 2.0), { name: 'The hide', note: 'A secret way between two rooms' });
  const kid2 = R('kid2', 'bedroom', [[27.2, 0], [31.2, 0], [31.2, 6.0], [26.0, 6.0], [26.0, 2.0], [27.2, 2.0]], { name: "Younger child's room", note: 'Across the gallery from the grown-ups', buffer: 'The back stair is a concrete shaft behind a 300 mm party wall with an independent lining on the bedroom side.' });
  const kbath = R('kbath', 'bath', rect(15.6, 8.4, 2.8, 6.0), { name: "Children's bath", note: 'A tub for two, one door from the family room' });
  const linen = R('linen', 'storage', rect(18.4, 8.4, 2.4, 6.0), { name: 'Linen and night laundry', note: 'Second washer, by the beds' });
  const quiet = R('quiet', 'study', rect(20.8, 8.4, 5.2, 6.0), { name: 'Quiet room', note: 'Books, a stove, no screen' });
  const main = R('main', 'bedroom', [[26.0, 8.4], [28.8, 8.4], [28.8, 11.0], [31.2, 11.0], [31.2, 14.4], [26.0, 14.4]], { name: 'Main bedroom', main: true, note: 'Cot by the bed, kettle on the shelf' });
  const ens = R('ens', 'bath', rect(28.8, 8.4, 2.4, 2.6), { name: 'Shower room' });
  doors.push(
    door('hall', 'out', { escape: true, w: 0.9, at: [31.2, 7.2], glazed: true }),
    door('hall', 'play', { kind: 'sliding', w: 1.8, at: [16.9, 6.0], glazed: true }),
    door('play', 'terrace', { kind: 'glazed', w: 4.8, at: [15.6, 3.0] }),
    door('hall', 'kid1', { w: 0.85, at: [21.8, 6.0], into: 'kid1' }),
    door('kid1', 'hide', { kind: 'pocket', w: 0.75, at: [24.8, 1.2] }), door('hide', 'kid2', { kind: 'pocket', w: 0.75, at: [27.2, 1.2] }),
    door('hall', 'kid2', { w: 0.85, at: [27.0, 6.0], into: 'kid2' }),
    door('hall', 'kbath', { kind: 'sliding', w: 0.85, at: [17.0, 8.4] }),
    door('hall', 'linen', { kind: 'sliding', w: 0.85, at: [19.6, 8.4] }),
    door('hall', 'quiet', { w: 0.9, at: [22.0, 8.4], into: 'quiet' }),
    door('hall', 'main', { w: 0.9, at: [27.0, 8.4], into: 'main' }),
    door('main', 'ens', { kind: 'sliding', w: 0.8, at: [28.8, 9.9] }),
  );
  wins.push(
    win('play', 'N', { w: 3.0 }), win('kid1', 'N', { w: 2.4, at: [22.8, 0] }), win('hide', 'N', { w: 0.9 }), win('kid2', 'N', { w: 2.4, at: [29.3, 0] }),
    win('kbath', 'S', { w: 0.9, kind: 'high', at: [17.6, 14.4] }), win('quiet', 'S', { w: 3.0 }), win('main', 'S', { w: 2.8, at: [28.0, 14.4] }),
  );
  fur.push(
    // gallery
    against(hall, 'S', 'cupboard', 7.6, { w: 2.6, d: 0.45, gap: I }), against(hall, 'N', 'bookshelf', 2.4, { w: 2.6, gap: I }), against(hall, 'S', 'bench', 13.2, { gap: I }),
    // play room: the glass wall stays clear
    f('den', 19.0, 0.3), f('playmat', 16.4, 1.6), against(play, 'E', 'shelves', 2.2, { gap: I }), against(play, 'E', 'toybox', 4.2, { gap: I }), f('easel', 18.2, 4.9, { rot: 180 }), against(play, 'N', 'desk.homework', 1.2, { gap: X }),
    // older child
    f('bed.single', 20.87, 1.3), f('desk', 22.2, X), f('wardrobe', 25.33, 3.2, { rot: 90 }), f('bookshelf', 23.0, 5.58, { rot: 180 }), f('beanbag', 23.4, 3.4),
    // the hide
    f('windowseat', 25.1, X),
    // younger child
    f('wardrobe', 26.07, 2.3, { rot: 270 }), f('bed.single', 30.14, 2.6), f('desk', 28.4, X), f('toybox', 28.6, 5.43, { rot: 180 }), f('beanbag', 28.4, 3.3),
    // children's bath: one wide tub, two basins
    f('bath', 15.67, 12.34, { rot: 180, w: 1.0, d: 1.9 }), against(kbath, 'E', 'basin.double', 1.8, { gap: I }), against(kbath, 'E', 'wc', 3.8, { gap: I }), f('shower', 15.67, 8.5),
    // linen and night laundry
    against(linen, 'W', 'washer', 0.9, { gap: I }), against(linen, 'W', 'dryer', 1.55, { gap: I }), against(linen, 'E', 'shelves', 0.9, { w: 3.6, gap: I }), against(linen, 'S', 'shelves', 0.3, { w: 1.6, gap: X }),
    // quiet room
    against(quiet, 'W', 'bookshelf', 1.4, { w: 3.6, gap: I }), against(quiet, 'E', 'sofa.3', 1.6, { gap: I }), f('table.coffee', 23.6, 10.9, { rot: 90 }), against(quiet, 'N', 'stove', 3.2, { gap: I }),
    f('armchair', 21.5, 12.9, { rot: 160 }), B ? f('desk', 23.2, 12.99, { rot: 180 }) : against(quiet, 'S', 'windowseat', 2.4, { gap: X }),
    // main bedroom: the cot is an arm away, the kettle saves a 20 m walk at night
    f('bed.king', 26.07, 11.0, { rot: 270 }), f('bedside', 26.07, 10.5, { rot: 270 }), f('bedside', 26.07, 12.85, { rot: 270 }), f('crib.bedside', 26.7, 9.55),
    f('wardrobe', 30.44, 11.4, { rot: 90 }), f('cupboard', 27.7, 8.47, { w: 1.0, d: 0.5 }), f('armchair', 29.6, 13.3, { rot: 200 }),
    f('shower', 30.14, 8.47), against(ens, 'E', 'wc', 1.7, { gap: X }), against(ens, 'S', 'basin', 0.3, { gap: I }),
  );

  const routes = B ? [route('gran', 'Gran lives in the suite', [
    stop([1.9, 13.2], 'Wakes in her own room; the wet room is across her own lobby', { time: '07:00' }),
    stop([1.6, 10.0], 'Level shower, a rail by the seat', { time: '07:10', via: [[4.2, 12.4], [5.4, 11.2], [5.4, 9.6], [3.0, 9.6]] }),
    stop([8.4, 8.2], 'Through the lobby door to breakfast at the big table', { time: '07:40', via: [[3.0, 9.6], [5.6, 9.7], [6.4, 9.7]] }),
    stop([13.4, 3.4], 'Coffee in the outdoor room while the children dig', { time: '10:00', via: [[9.8, 7.4], [9.9, 3.4], [10.4, 3.4]] }),
    stop([0.5, 7.2], 'Walker from the lobby, out of the front door, eight metres to the lift', { time: '11:00', via: [[10.4, 3.4], [9.8, 7.2], [5.2, 7.2]] }),
  ])] : [route('morning', 'A school morning at home', [
    stop([29.6, 4.9], 'The youngest wakes; the main bedroom is across the gallery', { time: '06:05' }),
    stop([17.6, 3.4], 'Play room: bricks out. This door shuts', { time: '06:15', via: [[27.0, 5.4], [27.0, 7.2], [16.9, 7.2], [16.9, 6.0]] }),
    stop([7.3, 1.3], 'Kettle on at the sink. Through the glass: the sand, the play room, the court', { time: '06:20', via: [[16.9, 6.0], [16.9, 7.2], [15.6, 7.2], [11.4, 7.2], [9.9, 5.4], [9.9, 1.4]] }),
    stop([9.3, 10.8], 'Breakfast for four at the big table', { time: '07:10', via: [[9.9, 1.5], [9.9, 6.6]] }),
    stop([17.4, 11.4], 'Teeth, two at once', { time: '07:35', via: [[9.6, 7.6], [10.4, 10.4], [12.4, 7.4], [15.6, 7.2], [17.0, 7.4], [17.0, 8.4]] }),
    stop([1.6, 4.4], 'PE kit out of the dryer', { time: '07:50', via: [[17.0, 8.4], [17.0, 7.2], [15.6, 7.2], [11.6, 7.6], [10.4, 10.4], [9.4, 7.4], [5.2, 7.2], [1.2, 6.6], [1.2, 6.0]] }),
    stop([2.6, 7.4], 'Boots on at the bench', { time: '07:55', via: [[1.2, 6.0]] }),
    stop([0.5, 7.2], 'Out onto the landing', { time: '08:00' }),
  ]), route('bathbed', 'Bath and bed for two while dinner cooks', [
    stop([6.4, 3.3], 'Pasta on. The gallery door is glass and stands open', { time: '18:00' }),
    stop([17.2, 10.6], 'Fourteen steps to run the bath: both in the big tub', { time: '18:05', via: [[6.6, 5.6], [9.6, 7.4], [10.4, 10.4], [12.6, 7.4], [15.6, 7.2], [17.0, 7.4], [17.0, 8.4]] }),
    stop([6.4, 3.3], 'Back to stir. You can hear the splashing from the hob', { time: '18:12', via: [[17.0, 8.4], [17.0, 7.4], [15.6, 7.2], [12.6, 7.4], [10.4, 10.4], [9.6, 7.4], [6.6, 5.6]] }),
    stop([8.9, 10.8], 'Supper in pyjamas at the big table', { time: '18:40', via: [[6.6, 5.8]] }),
    stop([29.4, 4.6], 'Story for the little one', { time: '19:15', via: [[9.6, 7.6], [10.4, 10.4], [12.6, 7.4], [15.6, 7.2], [27.0, 7.2], [27.0, 5.4]] }),
    stop([22.6, 3.6], 'Lights out for the big one, by way of the hide', { time: '19:40', via: [[27.8, 1.6], [27.2, 1.2], [24.8, 1.2], [24.4, 1.9]] }),
    stop([23.4, 11.9], 'The quiet room, a book, the stove', { time: '20:00', via: [[22.6, 4.9], [21.8, 6.0], [21.9, 7.2], [22.0, 8.4]] }),
  ])];

  return unit({
    id, name, occupants, description, outline: rect(0, 0, SL, C), rooms, doors, windows: wins, furniture: fur, routes,
    notes: [note('Parcel hatch', [1.5, B ? 3.1 : 0.85]), note('Back door to the back stair', [29.4, 7.9]), note('Cot', [27.6, 9.3]), note('Sand in view of the sink', [11.8, 5.3])],
    sightlines: [
      sightline('sink', 'terrace', { name: `${id}: the outdoor room from the sink` }),
      sightline('sink', 'play', { name: `${id}: the play room from the sink` }),
      sightline('island.stools', 'terrace', { name: `${id}: the outdoor room from the island` }),
    ],
  });
}

const A = flatHome({ id: 'A', kind: 'A', name: 'Court house', occupants: 4,
  description: 'The reference home for two adults and two children, on one level, 31 m from the front door on the landing to the back door on the back stair. A loud half and a quiet half with a glass door between them. The kitchen wall to the outdoor room is all glass, so the sand, the play room and the court are in view from the sink.' });
const Bu = flatHome({ id: 'B', kind: 'B', name: 'Three-generation house', occupants: 5,
  description: 'Two adults, two children and a grandparent. The bay by the front door is a step-free suite of 38 m²: a bedroom with the bed clear on both sides, a wet room with a level floor and a 1.5 m turning circle, and a lobby with one door to the entry and one to the big table. The suite is part of the household, three steps from the front door and the lift.' });

// ================================================================ HOMES ON TWO LEVELS (C and D)
// Frame: 15.6 x 14.4 m on two levels. x = 0 is the end wall on a corner house or the back stair (a second door on both levels);
// y = 0 is the court, y = 14.4 the street, where the front door opens onto the Lane (the access deck) on the lower level.
// The stair has the same footprint on both levels. Area: 2 x 224.64 less the 31.2 m2 outdoor room = 418.08 m2.
const stairAt = rect(5.2, 8.4, 2.4, 6.0);
function tallHome({ id, kind, name, occupants, description }) {
  const Cc = kind === 'C';
  const lo = { rooms: [], doors: [], wins: [], fur: [] }, up = { rooms: [], doors: [], wins: [], fur: [] };
  const R = (L, rid, type, shape, opts) => { const r = room(rid, type, shape, opts); L.rooms.push(r); return r; };
  // ---- lower level: living
  const kitchen = R(lo, 'kitchen', 'kitchen', rect(0, 0, 5.2, 6.0), { name: Cc ? 'Kitchen' : 'Kitchen and table', note: 'Sink under the court window' });
  const mid = Cc ? R(lo, 'dining', 'dining', rect(5.2, 0, 5.2, 6.0), { name: 'The long table', note: 'Eight chairs, always one short' })
    : R(lo, 'living', 'living', rect(5.2, 0, 5.2, 6.0), { name: 'Living room', note: 'Opens to the outdoor room' });
  const terrace = R(lo, 'terrace', 'terrace', rect(10.4, 0, 5.2, 6.0), { name: 'Outdoor room', note: 'Morning sun over the court' });
  const hall = R(lo, 'hall', 'hall', rect(0, 6.0, Cc ? 10.4 : 15.6, 2.4), { name: 'Hall', note: Cc ? 'Back door to the landing' : 'Glass to the outdoor room at the end' });
  const ent = R(lo, 'entry', 'entry', rect(0, 8.4, 2.6, 6.0), { name: 'Entry', note: 'Front door on the Lane' });
  const wc = R(lo, 'wc', 'wc', rect(2.6, 8.4, 2.6, 2.0), { name: 'WC' });
  const mud = R(lo, 'mud', 'laundry', rect(2.6, 10.4, 2.6, 4.0), { name: 'Mud room', note: 'Parcel hatch from the Lane' });
  R(lo, 'stair0', 'stair', stairAt, { name: 'Stair' });
  const store = R(lo, 'store', 'storage', rect(7.6, 8.4, 2.8, 6.0), { name: 'Family store', note: 'Bikes, pram, camping' });
  lo.doors.push(
    entry('entry', { at: [1.3, 14.4], w: 1.0 }),
    door('hall', 'out', { escape: true, w: 0.9, at: [0, 7.2], glazed: true }),
    door('entry', 'hall', { kind: 'opening', w: 1.4, at: [1.3, 8.4] }),
    door('entry', 'mud', { w: 0.9, at: [2.6, 12.6], into: 'mud' }),
    door('hall', 'wc', { kind: 'sliding', w: 0.8, at: [3.9, 8.4] }),
    door('hall', 'stair0', { kind: 'opening', w: 1.1, at: [6.4, 8.4] }),
    door('hall', 'store', { kind: 'sliding', w: 0.9, at: [9.0, 8.4] }),
    door('hall', 'kitchen', { kind: 'opening', w: 2.4, at: [2.9, 6.0] }),
    door('hall', mid.id, { kind: 'opening', w: 3.0, at: [7.8, 6.0] }),
    open('kitchen', mid.id),
    door(mid.id, 'terrace', { kind: 'glazed', w: 4.8, at: [10.4, 3.0] }),
  );
  lo.wins.push(win('kitchen', 'N', { w: 3.0, at: [2.9, 0] }), win(mid.id, 'N', { w: 3.6 }), win('mud', 'S', { w: 0.9, kind: 'high' }), win('entry', 'S', { w: 0.5, at: [2.2, 14.4] }));
  lo.fur.push(
    against(kitchen, 'N', 'counter', 0.9, { w: 4.0, gap: X }), against(kitchen, 'N', 'sink', 2.4, { gap: X }), against(kitchen, 'N', 'dishwasher', 3.4, { gap: X }),
    against(kitchen, 'W', 'fridge', 1.2, { gap: X }), against(kitchen, 'W', 'counter', 2.0, { w: 2.4, gap: X }), against(kitchen, 'W', 'hob', 2.7, { gap: X }), against(kitchen, 'W', 'oven', 4.5, { gap: X }),
    f('hood', 0.2, 2.55, { rot: 270 }),
    f('table.dining6', 12.9, 0.75), f('sandpit', 10.9, 3.0, { w: 1.9, d: 1.9 }), f('planter', 10.6, 0.3, { w: 1.8 }), f('bench', 13.6, 5.35, { w: 1.2 }),
    against(ent, 'W', 'bootbench', 1.6, { gap: X }), against(ent, 'W', 'coats', 3.3, { gap: X }),
    against(wc, 'W', 'wc', 0.9, { gap: I }), against(wc, 'E', 'basin', 0.3, { gap: I }),
    against(mud, 'S', 'parcel.hatch', 1.5, { gap: 0.02 }), against(mud, 'E', 'washer', 0.3, { gap: I }), against(mud, 'E', 'dryer', 0.95, { gap: I }), against(mud, 'E', 'sink.utility', 1.65, { gap: I }), against(mud, 'N', 'coats', 0.2, { gap: I }),
    against(store, 'E', 'shelves', 0.8, { w: 3.6, gap: I }), f('bike', 7.7, 10.2), f('bike', 7.7, 12.3), against(store, 'S', 'shelves', 1.0, { w: 1.6, gap: X }),
  );
  if (Cc) {
    const family = R(lo, 'family', 'living', rect(10.4, 6.0, 5.2, 8.4), { name: 'Family room', note: 'Sun from the street in the evening' });
    lo.doors.push(door('hall', 'family', { w: 1.0, at: [10.4, 7.2], into: 'family' }), door('family', 'terrace', { kind: 'glazed', w: 3.2, at: [13.0, 6.0] }));
    lo.wins.push(win('family', 'S', { w: 3.6 }));
    lo.fur.push(
      f('island.stools', 2.3, 2.2),
      f('table.long', 5.75, 2.3), against(mid, 'N', 'cupboard', 0.3, { w: 1.4, d: 0.45, gap: X }),
      against(hall, 'S', 'coats', 0.2, { w: 0.5, gap: I }), against(hall, 'N', 'bookshelf', 4.4, { w: 1.6, gap: I }),
      f('rug', 11.6, 9.6, { w: 3.0, d: 2.6 }), f('sofa.corner', 13.44, 9.3, { rot: 90 }), f('table.coffee', 11.9, 10.4, { rot: 90 }), against(family, 'W', 'tv', 4.0, { gap: I }),
      against(family, 'S', 'toybox', 0.4, { gap: X }), against(family, 'S', 'piano.upright', 2.0, { gap: X }), against(family, 'W', 'bookshelf', 6.0, { w: 2.2, gap: I }),
    );
  } else {
    const studio = R(lo, 'studio', 'studio', rect(10.4, 8.4, 5.2, 6.0), { name: 'Studio', note: 'A work window on the Lane' });
    lo.doors.push(door('hall', 'studio', { kind: 'double', w: 1.6, at: [12.2, 8.4], into: 'studio' }), door('hall', 'terrace', { kind: 'glazed', w: 3.0, at: [13.4, 6.0] }));
    lo.wins.push(win('studio', 'S', { w: 3.6 }));
    lo.fur.push(
      f('table.dining6', 2.7, 3.2),
      f('rug', 6.2, 1.6, { w: 3.0, d: 2.6 }), against(mid, 'N', 'sofa.3', 1.5, { gap: 0.9 }), f('table.coffee', 7.2, 2.5), f('armchair', 5.6, 3.4, { rot: 250 }), f('stove', 9.6, 0.3, { rot: 0 }), f('bookshelf', 5.45, 5.5, { rot: 180, w: 1.6 }),
      against(hall, 'N', 'bookshelf', 11.0, { w: 1.4, gap: I }), against(hall, 'S', 'coats', 0.2, { w: 0.5, gap: I }),
      against(studio, 'S', 'workbench', 0.6, { w: 2.4, gap: X }), against(studio, 'E', 'shelves', 0.8, { w: 2.4, gap: X }), f('easel', 11.2, 9.6, { rot: 300 }), f('sewing', 10.6, 11.4, { rot: 270 }), f('drawingtable', 13.6, 12.0, { rot: 90 }),
    );
  }
  // ---- upper level: sleeping
  R(up, 'stair1', 'stair', stairAt, { name: 'Stair' });
  R(up, 'linen', 'storage', rect(7.6, 12.4, 2.8, 2.0), { name: 'Airing cupboard' });
  const bath2 = R(up, 'bath2', 'bath', rect(7.6, 8.4, 2.8, 4.0), { name: Cc ? "Children's bath and laundry" : 'Bathroom and laundry', note: 'The washer is upstairs, where the clothes are' });
  up.doors.push(door('hall2', 'out', { escape: true, w: 0.9, at: [0, 7.2] }), door('hall2', 'stair1', { kind: 'opening', w: 2.0, at: [6.4, 8.4] }), door('hall2', 'bath2', { kind: 'sliding', w: 0.85, at: [9.4, 8.4] }), door('bath2', 'linen', { kind: 'sliding', w: 0.8, at: [9.6, 12.4] }));
  up.wins.push(win('linen', 'S', { w: 0.9, kind: 'high' }));
  up.fur.push(f('bath', 7.67, 10.4, { rot: 180, w: 1.0, d: 1.9 }), against(bath2, 'E', 'basin.double', 1.2, { gap: I }), against(bath2, 'E', 'wc', 2.8, { gap: I }), against(bath2, 'W', 'washer', 0.2, { gap: I }), f('dryer', 9.7, 13.72, { rot: 180 }), f('shelves', 7.67, 12.6, { rot: 270, w: 1.6 }));
  if (Cc) {
    const hall2 = R(up, 'hall2', 'hall', rect(0, 6.0, 15.6, 2.4), { name: 'Upper gallery', note: 'Six doors and a window seat' });
    R(up, 'k1', 'bedroom', [[0, 0], [4.0, 0], [4.0, 2.0], [5.2, 2.0], [5.2, 6.0], [0, 6.0]], { name: 'Room one', note: 'Door into the hide' });
    R(up, 'hide', 'nook', rect(4.0, 0, 2.4, 2.0), { name: 'The hide' });
    R(up, 'k2', 'bedroom', [[6.4, 0], [10.4, 0], [10.4, 6.0], [5.2, 6.0], [5.2, 2.0], [6.4, 2.0]], { name: 'Room two' });
    const k3 = R(up, 'k3', 'bedroom', rect(10.4, 0, 5.2, 6.0), { name: 'Room for the two youngest', note: 'Bunks now, a wall later' });
    const k4 = R(up, 'k4', 'bedroom', rect(10.4, 8.4, 5.2, 6.0), { name: "Eldest's room", note: 'Furthest from the grown-ups, on the street side' });
    const main = R(up, 'main', 'bedroom', [[0, 8.4], [3.0, 8.4], [3.0, 11.0], [5.2, 11.0], [5.2, 14.4], [0, 14.4]], { name: 'Main bedroom', main: true });
    const ens = R(up, 'ens', 'bath', rect(3.0, 8.4, 2.2, 2.6), { name: 'Shower room' });
    up.doors.push(
      door('hall2', 'k1', { w: 0.85, at: [1.4, 6.0], into: 'k1' }), door('k1', 'hide', { kind: 'pocket', w: 0.75, at: [4.0, 1.2] }), door('hide', 'k2', { kind: 'pocket', w: 0.75, at: [6.4, 1.2] }),
      door('hall2', 'k2', { w: 0.85, at: [9.4, 6.0], into: 'k2' }), door('hall2', 'k3', { kind: 'sliding', w: 1.4, at: [11.8, 6.0], glazed: true }), door('hall2', 'k4', { w: 0.85, at: [11.4, 8.4], into: 'k4' }),
      door('hall2', 'main', { w: 0.9, at: [1.4, 8.4], into: 'main' }), door('main', 'ens', { kind: 'sliding', w: 0.8, at: [4.1, 11.0] }),
    );
    up.wins.push(win('k1', 'N', { w: 2.2, at: [1.9, 0] }), win('hide', 'N', { w: 0.9 }), win('k2', 'N', { w: 2.2, at: [8.5, 0] }), win('k3', 'N', { w: 3.0 }), win('k4', 'S', { w: 2.6 }), win('main', 'S', { w: 2.6, at: [2.6, 14.4] }));
    up.fur.push(
      f('bed.single', X, 1.4), f('desk', 1.4, X), f('wardrobe', 4.53, 3.2, { rot: 90 }), f('beanbag', 2.2, 3.6),
      f('windowseat', 4.3, X),
      f('wardrobe', 5.27, 2.3, { rot: 270 }), f('bed.single', 9.43, 2.6), f('desk', 7.6, X), f('beanbag', 7.4, 3.6),
      against(k3, 'E', 'bed.bunk', 2.4, { gap: X }), against(k3, 'W', 'wardrobe', 2.0, { gap: I }), against(k3, 'N', 'desk.homework', 1.0, { gap: X }), against(k3, 'S', 'toybox', 2.6, { gap: I }), f('playmat', 12.0, 2.4),
      against(k4, 'E', 'bed.double', 2.2, { gap: X }), against(k4, 'W', 'wardrobe', 2.4, { gap: I }), against(k4, 'S', 'desk', 0.5, { gap: X }), against(k4, 'N', 'bookshelf', 2.6, { gap: I }),
      f('bed.king', X, 11.3, { rot: 270 }), f('bedside', X, 10.8, { rot: 270 }), f('bedside', X, 13.15, { rot: 270 }), f('wardrobe', 4.53, 11.8, { rot: 90 }),
      f('shower', 3.07, 8.47), against(ens, 'E', 'wc', 1.1, { gap: I }), against(ens, 'E', 'basin', 1.7, { gap: I }),
      against(hall2, 'N', 'windowseat', 6.6, { gap: I }), against(hall2, 'S', 'cupboard', 12.6, { w: 2.4, d: 0.45, gap: I }),
    );
  } else {
    const hall2 = R(up, 'hall2', 'hall', rect(0, 6.0, 10.4, 2.4), { name: 'Upper landing' });
    R(up, 'mlobby', 'hall', rect(10.4, 6.0, 5.2, 2.4), { name: 'Bedroom lobby' });
    const child = R(up, 'child', 'bedroom', rect(0, 0, 5.2, 6.0), { name: "Child's room", note: 'Big enough for a friend to stay' });
    const sit = R(up, 'sitting', 'study', rect(5.2, 0, 5.2, 6.0), { name: 'Upstairs sitting room', note: 'Books, records, the court below' });
    const main = R(up, 'main', 'bedroom', rect(10.4, 0, 5.2, 6.0), { name: 'Main bedroom', main: true, note: 'Wakes to the court' });
    const guest = R(up, 'guest', 'guest', rect(0, 8.4, 5.2, 6.0), { name: 'Spare room', note: 'The room a second child would have' });
    const dress = R(up, 'dressing', 'dressing', rect(10.4, 8.4, 2.4, 6.0), { name: 'Dressing room' });
    const ens = R(up, 'ens', 'bath', rect(12.8, 8.4, 2.8, 6.0), { name: 'Bath' });
    up.doors.push(
      door('hall2', 'child', { w: 0.85, at: [1.4, 6.0], into: 'child' }), door('hall2', 'sitting', { kind: 'double', w: 1.6, at: [7.8, 6.0], into: 'sitting' }),
      door('hall2', 'mlobby', { w: 0.9, at: [10.4, 7.2], into: 'mlobby' }), door('mlobby', 'main', { w: 0.9, at: [11.4, 6.0], into: 'main' }), door('hall2', 'guest', { w: 0.85, at: [1.4, 8.4], into: 'guest' }),
      door('mlobby', 'dressing', { kind: 'sliding', w: 0.85, at: [11.6, 8.4] }), door('mlobby', 'ens', { kind: 'sliding', w: 0.85, at: [14.2, 8.4] }),
    );
    up.wins.push(win('child', 'N', { w: 3.0 }), win('sitting', 'N', { w: 3.6 }), win('main', 'N', { w: 3.0 }), win('guest', 'S', { w: 2.6 }), win('ens', 'S', { w: 0.9, kind: 'high' }));
    up.fur.push(
      against(child, 'W', 'bed.single', 2.4, { gap: X }), against(child, 'N', 'desk', 1.6, { gap: X }), against(child, 'E', 'wardrobe', 2.2, { gap: I }), against(child, 'S', 'bookshelf', 2.6, { gap: I }),
      against(sit, 'W', 'bookshelf', 1.0, { w: 3.6, gap: I }), against(sit, 'E', 'sofa.3', 1.6, { gap: I }), f('table.coffee', 8.2, 2.5, { rot: 90 }), f('armchair', 6.2, 0.6, { rot: 0 }),
      against(main, 'E', 'bed.king', 1.8, { gap: X }), f('bedside', 14.99, 1.3, { rot: 90 }), f('bedside', 14.99, 3.65, { rot: 90 }), f('armchair', 10.9, 0.5, { rot: 0 }), against(main, 'W', 'bookshelf', 2.4, { gap: I }),
      against(guest, 'W', 'bed.double', 2.6, { gap: X }), against(guest, 'E', 'wardrobe', 2.0, { gap: I }), against(guest, 'S', 'desk', 2.6, { gap: X }),
      against(dress, 'W', 'wardrobe', 0.6, { w: 3.6, gap: I }), against(dress, 'S', 'shelves', 0.3, { w: 1.6, gap: X }),
      f('bath', 14.54, 12.34, { rot: 180, w: 0.9, d: 1.9 }), against(ens, 'W', 'basin.double', 2.0, { gap: I }), against(ens, 'W', 'wc', 3.8, { gap: I }), f('shower', 14.54, 9.4, { rot: 90 }),
      against(hall2, 'N', 'cupboard', 3.2, { w: 2.0, d: 0.45, gap: I }),
    );
  }
  const routes = Cc ? [route('six', 'Six people and one front door', [
    stop([13.2, 3.0], 'The two youngest wake each other', { lv: 1, time: '06:20' }),
    stop([6.4, 11.8], 'Down the stair in pyjamas', { lv: 1, time: '06:25', via: [[11.4, 5.4], [11.4, 7.2], [6.4, 7.4], [6.4, 8.4]] }),
    stop([6.4, 11.8], 'Into the hall', { lv: 0, time: '06:26' }),
    stop([3.0, 1.4], 'Porridge for six; the court is waking up outside the sink window', { lv: 0, time: '06:40', via: [[6.4, 8.4], [5.6, 7.2], [3.0, 7.0], [1.4, 4.6], [1.6, 1.5]] }),
    stop([7.6, 5.0], 'Breakfast at the long table, in shifts', { lv: 0, time: '07:10', via: [[1.6, 1.6], [1.6, 4.8], [4.6, 5.2]] }),
    stop([1.3, 11.0], 'Six pairs of boots, one bench', { lv: 0, time: '07:50', via: [[7.6, 7.2], [1.3, 7.4], [1.3, 8.4]] }),
    stop([1.3, 13.9], 'Out onto the Lane; the neighbours are leaving too', { lv: 0, time: '07:58' }),
  ])] : [route('work', 'A day that stays at home', [
    stop([12.2, 3.4], 'Up at seven; the court is under the bedroom window', { lv: 1, time: '07:00' }),
    stop([6.4, 11.8], 'Down the stair', { lv: 1, time: '07:20', via: [[11.4, 6.0], [11.2, 7.2], [10.4, 7.2], [6.4, 7.4], [6.4, 8.4]] }),
    stop([6.4, 11.8], 'Into the hall', { lv: 0, time: '07:21' }),
    stop([3.0, 1.4], 'Coffee at the sink', { lv: 0, time: '07:25', via: [[6.4, 8.4], [5.6, 7.2], [3.0, 7.0], [1.5, 5.6], [1.5, 1.5]] }),
    stop([1.3, 13.9], 'One child off to school along the Lane', { lv: 0, time: '08:10', via: [[1.5, 5.6], [1.8, 7.2], [1.3, 8.4]] }),
    stop([12.6, 11.0], 'Into the studio; neighbours wave through the work window', { lv: 0, time: '08:30', via: [[1.3, 8.4], [2.0, 7.2], [12.2, 7.4], [12.2, 8.4]] }),
    stop([13.4, 3.6], 'Lunch in the outdoor room', { lv: 0, time: '12:30', via: [[12.2, 8.4], [13.2, 7.2], [13.4, 6.0]] }),
  ])];
  return unit({
    id, name, occupants, description, floorToFloor: 3.6,
    levels: [
      level({ outline: rect(0, 0, 15.6, C), rooms: lo.rooms, doors: lo.doors, windows: lo.wins, furniture: lo.fur, notes: [note('Up to the bedrooms', [6.4, 11.4])] }),
      level({ outline: rect(0, 0, 15.6, C), rooms: up.rooms, doors: up.doors, windows: up.wins, furniture: up.fur, notes: [note('Down to the kitchen', [6.4, 11.4])] }),
    ],
    routes,
    sightlines: [sightline('sink', 'terrace', { name: `${id}: the outdoor room from the sink` })],
  });
}
const Cu = tallHome({ id: 'C', kind: 'C', name: 'Tall house for six', occupants: 6,
  description: 'A two-storey home for two adults and four children, 15.6 m wide and running from the court to the street on both floors. Downstairs is one family floor: kitchen, the long table, an outdoor room and a family room lit from both sides. Upstairs are five bedrooms, with the hide between two of them. Nobody is more than 15 m from a door: the front door is on the Lane, and each floor has a second door onto a landing.' });
const Du = tallHome({ id: 'D', kind: 'D', name: 'Workshop house for three', occupants: 3,
  description: 'A two-storey home for two adults and one child, with a studio by the front door whose window is on the Lane, a living room that opens to the outdoor room, and upstairs a second sitting room, a spare room and a main bedroom the full depth of a bay.' });

// ================================================================ WHO THE SHARED ROOMS ARE FOR (phase H6)
// HOMES_SPEC.md, "The 2,000 sq ft is kept: supply-led abundance". Every shared room is one of three kinds:
//   residents' rooms (access: 'residents'): sized by programme.js at the HIGH scenario for the 233 people who live here and re-fitted by
//     their vote (unchanged from H5);
//   neighbourhood venues (basis: 'demand'): whole standard venues from the block's list in the services model. Here: one nursery
//     (80 children, 1,500 m2 standard), one primary school (450 pupils, 3,000 m2 indoor) and one restaurant (300 m2). Their catchment
//     is the model's; none is declared here;
//   long-tail venues (basis: 'abundance'): one each of sixteen kinds from the catalogue (src/data/venues-abundance.js), each sized for
//     the capacity it states (lanes, benches, wheels, seats). No catchment and no utilisation is claimed for them: the city builds
//     them because it can. This is the children's and families' house, so the long tail is chosen for children and their parents.
const DEMAND = (venue, more = {}) => ({ access: 'open', zone: 'public', basis: 'demand', venue, count: 1, ...more });
const LONG = (venue, capacity, more = {}) => ({ access: 'open', zone: 'public', basis: 'abundance', venue, capacity, ...more });
const NURSERY = (more = {}) => DEMAND('nurseries', more), SCHOOL = (more = {}) => DEMAND('primary-schools', more);

// ================================================================ CORES
const cores = [
  ...KEYS.flatMap((k) => inC(k, [
    core(`sa-${k}`, 'stair', rect(9.2, 3.0, 2.8, 6.0), { name: 'Stair', lobby: true }),
    core(`sb-${k}`, 'stair', rect(0, 9.2, 4.8, 2.8), { name: 'Stair', lobby: true }),
    core(`lp-${k}`, 'lift', rect(9.2, 9.0, 2.8, 3.0), { name: 'Lift', cars: 1, car: 'stretcher', evac: true }),
    core(`lg-${k}`, 'lift', rect(9.2, 0, 2.8, 3.0), { name: 'Goods and robot lift', cars: 1, use: 'goods', through: true }),
  ])),
  ...['n', 'e', 'w'].map((k) => inM(k, core(`sm-${k}`, 'stair', rect(0, 0, 2.8, 6.0), { name: 'Back stair', lobby: true }))),
  inM('s', core('sm-s', 'stair', rect(0, 1.8, 2.8, 6.0), { name: 'Park stair', lobby: true, levels: [0, 6] })),
  // the park wing's own lift: the only lift a visitor ever uses. It opens on the park landing of each floor of the park wing and on
  // the park roof, never on a landing with front doors (the four corner lifts are the residents')
  inM('s', core('lp-s', 'lift', rect(0, 10.2, 2.4, 2.8), { name: 'Park lift', cars: 1, car: 'stretcher', levels: [0, 6] })),
];

// ================================================================ THE CORNER HOUSE (every floor)
// An L-shaped landing lies along the two home walls, so no lift, stair or shared room touches a home. Each arm ends in a window.
// The rest of the corner was one 86 m2 room on every floor (36 of them). Sized for the 233 people who live here at the high scenario,
// the residents asked for about a quarter of that, so the corner now holds a whole room where the numbers ask for one, a smaller room
// beside the stair's store where they ask for less, the store alone where they ask for nothing, and, over each of the eight climbing
// rooms, no floor at all: they are two storeys high.
const MAINR = rect(0, 0, 7.6, 9.2), BACKP = rect(7.6, 3.0, 1.6, 6.2), DOORP = rect(4.8, 9.2, 2.2, 2.8);
const roomParts = [MAINR, BACKP, DOORP];
const wcRect = rect(7.0, 9.2, 2.2, 2.8);
const BUF_C = 'Each corner room stands on a 300 mm slab with a floating floor and a lined ceiling; its walls are to stairs, lifts and the landing, never to a home.';
/** The stair's store: what is left of the old corner room behind a smaller room. Robots fetch from it to the parcel hatches. */
const storePoly = (y) => (y > 3.0 + 1e-6 ? [[0, 0], [7.6, 0], [7.6, 3.0], [9.2, 3.0], [9.2, y], [0, y]] : rect(0, 0, 7.6, y));
/** A room d metres deep along the landing side of the corner, and its own frame for furniture. */
const partRect = (d) => rect(0, 9.2 - d, 9.2, d);

const RES = {
  climb: { kind: 'full', type: 'park', name: 'Climbing room', note: 'Two storeys of nets, a slide and a den; slippers only', host: 'The stair’s parents, a rota for the mats', occupancy: 20,
    fur: [f('climber', 0.5, 0.5), f('den', 5.7, 0.4), f('slide', 0.4, 4.6, { rot: 90 }), f('playmat', 4.4, 3.4), f('beanbag', 5.0, 6.4), f('beanbag', 6.2, 6.0), f('toybox', X, 7.6, { rot: 270 }), against(BACKP, 'E', 'bench', 0.4, { w: 1.4, gap: I }), against(BACKP, 'E', 'shelves', 2.4, { w: 1.6, gap: I })] },
  tool: { kind: 'full', type: 'toollibrary', name: 'Tool library', note: 'Drills, ladders, the wallpaper table; a robot shelves the returns', host: 'Self-service', occupancy: 8,
    fur: [against(MAINR, 'N', 'toolwall', 0.5, { w: 2.6, gap: X }), against(MAINR, 'N', 'shelves', 4.6, { w: 2.8, gap: X }), against(MAINR, 'W', 'shelves', 2.0, { w: 3.6, gap: X }), f('workbench', 2.8, 4.0, { w: 2.4, d: 0.8 }), f('robot', 6.4, 5.4), against(MAINR, 'W', 'shelves', 6.2, { w: 2.4, gap: X }), against(BACKP, 'E', 'shelves', 0.4, { w: 2.4, gap: I })] },
  toy: { kind: 'full', type: 'toylibrary', name: 'Toy library', note: 'Train sets, costumes, the big Lego; borrow for a week', host: 'The librarian’s table, afternoons', occupancy: 12,
    fur: [against(MAINR, 'N', 'shelves', 0.5, { w: 2.6, gap: X }), against(MAINR, 'N', 'shelves', 4.6, { w: 2.8, gap: X }), against(MAINR, 'W', 'shelves', 2.0, { w: 3.6, gap: X }), f('playmat', 2.6, 3.2), f('table.round', 4.6, 4.4), f('toybox', X, 7.4, { rot: 270 }), f('beanbag', 1.4, 7.4), f('robot', 6.6, 2.2)] },
  kit: { kind: 'full', type: 'toylibrary', name: 'Kit library', note: 'Cots, car seats, high chairs, bikes in every size, skis and tents', host: 'Self-service; a robot checks the straps', occupancy: 8,
    fur: [array(f('shelves', 1.4, 1.2, { rot: 90, w: 3.0 }), { nx: 3, dx: 2.2 }), f('bike.cargo', 0.4, 5.4), f('cot', 2.2, 5.6), f('pram', 3.4, 5.6), f('bike', 4.6, 5.4), f('bike', 5.4, 5.4), f('robot', 6.6, 7.6), against(BACKP, 'E', 'shelves', 0.4, { w: 2.4, gap: I })] },
  kitchen: { kind: 'kitchen', name: 'Residents’ kitchen', table: 'The feast table', note: 'Six can cook at once', tableNote: 'One long table for eighteen; booked on the door, Fridays for whoever comes', host: 'Whoever booked it; a cook on Fridays', occupancy: 18 },
  guest: { kind: 'guest', name: 'Guest flat', note: 'Grandparents for a week, cousins for the summer: on the family’s own stair' },
  laundry: { kind: 'partial', d: 3.6, type: 'sharedlaundry', name: 'Laundry and drying room', note: 'Duvets, sleeping bags, the paddling-pool towels', host: 'Self-service', occupancy: 6,
    fur: (y) => [array(f('washer', 0.3, y + 0.1), { nx: 4, dx: 1.3 }), array(f('dryer', 0.92, y + 0.1), { nx: 4, dx: 1.3 }), f('sink.utility', 5.6, y + 0.1), f('workbench', 0.4, y + 2.4, { w: 2.4, d: 0.75 }), f('airer', 7.2, y + 0.1)] },
  cinema: { kind: 'partial', d: 2.6, type: 'cinema', name: 'Film room', note: 'Saturday morning cartoons; Friday night, the grown-ups', host: 'Booked on the door', occupancy: 10,
    fur: (y) => [f('screen', X, y + 0.25, { rot: 270, w: 2.2 }), f('sofa.3', 2.4, y + 0.2, { rot: 90 }), f('sofa.3', 7.9, y + 0.2, { rot: 90 }), f('beanbag', 3.8, y + 0.3)] },
  sewing: { kind: 'partial', d: 4.6, type: 'studio', name: 'Sewing and mending room', note: 'Name tapes, hems, costumes for the play', host: 'The Wednesday menders', occupancy: 8,
    fur: (y) => [array(f('sewing', 0.5, y + 0.15), { nx: 3, dx: 2.2 }), f('table.long', 0.6, y + 2.15), f('loom', 7.4, y + 0.3), f('costume.rail', 7.3, y + 3.95, { rot: 180 })] },
  gym: { kind: 'partial', d: 2.4, type: 'gym', name: 'Small gym', note: 'Before school, after bedtime', host: 'Nobody; a rota for the mats', occupancy: 4,
    fur: (y) => [f('treadmill', 0.4, y + 0.2, { rot: 270 }), f('gym.bike', 2.7, y + 0.2, { rot: 270 }), f('mat', 4.4, y + 0.2, { rot: 90 }), f('gym.rower', 6.6, y + 0.2, { rot: 270 })] },
  teen: { kind: 'partial', d: 4.6, type: 'lounge', use: 'games', name: 'Teen den', note: 'Twelves and over; adults knock', host: 'A committee of the over-twelves', occupancy: 10,
    fur: (y) => [f('sofa.corner', 0.3, y + 0.2), f('table.coffee', 0.9, y + 2.5), f('tv', 3.6, y + 0.05), f('pooltable', 5.4, y + 0.6, { rot: 90 }), f('beanbag', 3.6, y + 1.4)] },
  party: { kind: 'partial', d: 6.2, type: 'hallroom', name: 'Party room', note: 'Birthdays for thirty; top floor, nobody above but the bees', host: 'Booked on the door', occupancy: 30,
    fur: (y) => [f('table.round', 0.6, y + 0.5), f('table.round', 3.4, y + 0.5), f('table.round', 6.4, y + 0.5), f('piano.upright', X, y + 3.2, { rot: 270 }), f('counter', 1.6, y + 5.4, { rot: 180, w: 2.4 }), f('sofa.3', 6.8, y + 4.6, { rot: 180 })] },
  sleepover: { kind: 'partial', d: 4.6, type: 'guestsuite', name: 'Sleepover room', note: 'Eight bunks, booked on the door', host: 'A parent on call, never in the room', occupancy: 8, sleep: true,
    fur: (y) => [array(f('bed.bunk', 0.4, y + 0.15), { nx: 4, dx: 1.75 }), f('beanbag', 0.6, y + 2.9), f('beanbag', 2.0, y + 3.2), against(partRect(4.6), 'E', 'shelves', 0.4, { w: 2.4, gap: I })] },
  music: { kind: 'music', type: 'music', name: 'Drum box', note: 'A box in a box: the drums live here, not at home', host: 'Booked by the half hour', occupancy: 3 },
  store: { kind: 'store' },
  void: { kind: 'void' },
};
// Which room each corner has on each floor. Climbing rooms are two storeys high (the floor above is a void); no sleeping room is over
// or under a loud one.
const CPLAN = {
  nw: { 1: 'tool', 2: 'climb', 3: 'void', 4: 'guest', 5: 'store', 6: 'climb', 7: 'void', 8: 'guest', 9: 'store' },
  ne: { 1: 'kitchen', 2: 'climb', 3: 'void', 4: 'laundry', 5: 'cinema', 6: 'climb', 7: 'void', 8: 'climb1', 9: 'party' },
  se: { 1: 'kit', 2: 'climb', 3: 'void', 4: 'sewing', 5: 'gym', 6: 'climb', 7: 'void', 8: 'teen', 9: 'music' },
  sw: { 1: 'toy', 2: 'climb', 3: 'void', 4: 'guest', 5: 'store', 6: 'climb', 7: 'void', 8: 'store', 9: 'sleepover' },
};
const specAt = (k, L) => { const s = CPLAN[k][L]; return s === 'climb1' ? { ...RES.climb, note: 'One storey of nets and a slide, under the party room' } : RES[s]; };
// The ground-floor corner rooms are open rooms with their own street door and no door to the residents' lobby beside them. Nothing of a
// home is over them (the corner rooms of level 1 are the residents' libraries and kitchen), so the two north corners serve the nursery
// that wraps the north of the court, and the two south corners, far from it, take a pottery with its kilns and a bakery school.
// The corner room is 7.6 x 9.2 + 1.6 x 6.2 (the bay along the stair) + 2.2 x 2.8 (the alcove by the landing) = 86.0 m2.
const GROUND_ROOM = {
  nw: { kind: 'full', type: 'nursery', name: 'Nursery: front room', note: 'The nursery’s office and the parents’ room: drop off, a coffee, the notices', host: 'The nursery’s head', occupancy: 12, open: NURSERY(),
    fur: [f('desk', 0.4, X), f('desk', 4.8, X), f('sofa.3', 0.3, 3.6, { rot: 90 }), f('table.coffee', 1.6, 4.6, { rot: 90 }), f('armchair', 3.4, 4.0, { rot: 250 }), f('pram.park', 4.4, 6.6, { w: 2.4 }), f('coats', 0.3, 7.6, { rot: 270, w: 1.4 }), f('bookshelf', 8.78, 3.6, { rot: 90, w: 2.0 }), f('toybox', 7.7, 7.9, { rot: 90 })] },
  ne: { kind: 'full', type: 'nursery', name: 'Nursery: kitchen and staff room', note: 'Lunch for eighty, cooked here; the cook’s table is the staff room after two', host: 'The nursery cook', occupancy: 10, open: NURSERY(),
    fur: [against(MAINR, 'W', 'counter', 0.3, { w: 2.4, gap: X }), against(MAINR, 'W', 'sink', 2.8, { gap: X }), against(MAINR, 'W', 'counter', 3.8, { w: 2.4, gap: X }), against(MAINR, 'W', 'range', 6.3, { gap: X }), against(MAINR, 'N', 'fridge', 5.4, { gap: X }), against(MAINR, 'N', 'fridge', 6.2, { gap: X }),
      f('island', 2.6, 2.4, { w: 3.0 }), f('table.long', 2.0, 5.6), against(BACKP, 'E', 'shelves', 0.3, { w: 3.0, gap: I }), f('robot', 8.0, 7.6)] },
  se: { kind: 'full', type: 'sharedkitchen', name: 'Bakery school', note: 'Fourteen bakers at two benches, two deck ovens; bread on Saturdays, birthday cakes on Wednesdays', host: 'The baker who teaches', occupancy: 16, open: LONG('bakery-school', 14),
    fur: [against(MAINR, 'N', 'oven.deck', 0.4, { gap: X }), against(MAINR, 'W', 'oven.deck', 2.2, { gap: X }), against(MAINR, 'N', 'counter', 4.9, { w: 2.4, gap: X }), against(MAINR, 'N', 'sink', 5.6, { gap: X }),
      f('island', 2.3, 2.8, { w: 3.0, d: 1.2 }), f('island', 2.3, 5.4, { w: 3.0, d: 1.2 }), against(MAINR, 'W', 'fridge', 7.6, { gap: X }), f('cupboard', 6.8, 3.2, { rot: 90, w: 1.2 }), against(BACKP, 'E', 'shelves', 0.3, { w: 3.0, gap: I }), against(BACKP, 'E', 'shelves', 3.4, { w: 2.4, gap: I }), f('robot', 6.2, 7.6)] },
  sw: { kind: 'full', type: 'studio', name: 'Pottery and kiln room', note: 'Seven wheels, a hand-building table for twelve and the wedging bench; two kilns in the vented bay along the stair', host: 'The potter in residence', occupancy: 22, open: LONG('pottery', 22, { compartment: true }),
    fur: [array(f('wheel', 0.3, 1.4), { ny: 5, dy: 1.4 }), f('wheel', 5.4, 0.3), f('wheel', 6.6, 0.3), f('table.long', 2.4, 2.2, { rot: 90 }), f('workbench', 2.4, 8.3, { rot: 180 }), f('sink.utility', 6.9, 1.6, { rot: 90 }), f('shelves', 5.6, 3.4, { rot: 90, w: 3.0 }),
      f('kiln', 8.05, 3.9, { w: 0.7, d: 0.7 }), f('kiln', 8.05, 6.5, { w: 0.7, d: 0.7 })] },
};

/** The room (or rooms) of one corner on one floor, in the corner frame. */
function cornerRooms(k, spec, { ground = false } = {}) {
  const rm = `rm-${k}`, ld = `ld-${k}`, st = `st-${k}`, dock = `dock-${k}`;
  const out = { spaces: [], doors: [], windows: [], furniture: [] };
  const base = { name: spec.name, note: spec.note, host: spec.host, occupancy: spec.occupancy, use: spec.use, sleep: spec.sleep, ...(ground ? spec.open : { buffer: BUF_C }) };
  const fromLanding = (id, o = {}) => door(ld, id, { kind: 'double', w: 1.5, at: [5.9, 12.0], into: id, glazed: true, ...o });
  const storeDoors = (id) => [door(id, dock, { kind: 'sliding', w: 0.9, at: [7.6, 1.5] })];
  const storeName = { name: 'Stair store', note: 'Prams, sledges, the paddling pool: a robot brings them to your hatch', label: false };
  if (spec.kind === 'full') {
    out.spaces.push(space(rm, spec.type, roomParts, base));
    out.doors.push(ground ? door(rm, 'out', { kind: 'double', w: 1.2, at: [3.8, 0], into: rm, glazed: true }) : fromLanding(rm));
    out.windows.push(win(rm, 'N', { w: 2.4, at: [2.0, 0] }), win(rm, 'N', { w: 2.4, at: [5.6, 0] }), win(rm, 'W', { w: 2.4, at: [0, 2.4] }), win(rm, 'W', { w: 2.4, at: [0, 6.8] }));
    out.furniture.push(spec.fur);
  } else if (spec.kind === 'kitchen') {
    // the residents' kitchen (with its larder along the stair) and the feast table between it and the landing
    const kt = `kt-${k}`, kitchen = rect(0, 0, 7.6, 5.4);
    out.spaces.push(
      space(kt, 'sharedkitchen', [kitchen, BACKP], { ...base, name: spec.name, note: spec.note, occupancy: 6 }),
      space(rm, 'dininghall', [rect(0, 5.4, 7.6, 3.8), DOORP], { ...base, name: spec.table, note: spec.tableNote }),
    );
    out.doors.push(fromLanding(rm), door(rm, kt, { kind: 'opening', w: 3.0, at: [3.0, 5.4] }));
    out.windows.push(win(kt, 'N', { w: 2.4, at: [2.0, 0] }), win(kt, 'N', { w: 2.4, at: [5.6, 0] }), win(kt, 'W', { w: 2.4, at: [0, 2.6] }), win(rm, 'W', { w: 2.4, at: [0, 7.3] }));
    out.furniture.push(
      against(kitchen, 'N', 'counter', 0.3, { w: 2.4, gap: X }), against(kitchen, 'N', 'sink', 2.8, { gap: X }), against(kitchen, 'N', 'counter', 3.8, { w: 2.4, gap: X }), against(kitchen, 'N', 'range', 6.3, { gap: X }),
      against(kitchen, 'W', 'fridge', 1.4, { gap: X }), against(kitchen, 'W', 'fridge', 2.2, { gap: X }), f('island', 2.6, 2.4, { w: 3.0 }), against(BACKP, 'E', 'shelves', 0.3, { w: 3.0, gap: I }), f('robot', 8.0, 7.6),
      f('table.shared', 0.2, 6.6),
    );
  } else if (spec.kind === 'guest') {
    // a bedroom on the street corner, a sitting room with a sofa bed and a tea kitchen, a shower room along the stair
    const bd = `gb-${k}`, gs = `gs-${k}`, bedR = rect(0, 0, 7.6, 4.6), sitR = rect(0, 4.6, 7.6, 4.6);
    out.spaces.push(
      space(bd, 'guestsuite', bedR, { ...base, name: 'Guest flat: bedroom', note: 'A queen bed clear on both sides', occupancy: 2 }),
      space(rm, 'guestsuite', [sitR, DOORP], { ...base, name: spec.name, note: spec.note, occupancy: 3 }),
      space(gs, 'bath', BACKP, { ...base, name: 'Shower room', note: undefined, label: false, occupancy: 0 }),
    );
    out.doors.push(fromLanding(rm, { kind: 'hinged', w: 1.0, glazed: false }), door(rm, bd, { w: 0.9, at: [3.8, 4.6], into: bd }), door(rm, gs, { kind: 'sliding', w: 0.9, at: [7.6, 7.6] }));
    out.windows.push(win(bd, 'N', { w: 2.4, at: [2.0, 0] }), win(bd, 'N', { w: 2.4, at: [5.6, 0] }), win(bd, 'W', { w: 2.4, at: [0, 2.3] }), win(rm, 'W', { w: 2.4, at: [0, 6.8] }));
    out.furniture.push(
      f('bed.queen', 4.6, 0.2), f('bedside', 4.1, 0.2), f('bedside', 6.25, 0.2), against(bedR, 'W', 'wardrobe', 2.6, { gap: X }), f('armchair', 1.0, 0.6, { rot: 20 }),
      f('sofa.3', X, 5.6, { rot: 270 }), f('table.cafe', 3.2, 5.6), against(sitR, 'N', 'counter', 4.9, { w: 2.4, gap: I }), f('armchair', 3.0, 7.6, { rot: 200 }),
      f('shower.level', 7.75, 3.15), against(BACKP, 'E', 'wc', 1.7, { gap: I }), against(BACKP, 'E', 'basin', 4.9, { gap: I }),
    );
  } else if (spec.kind === 'partial') {
    const y = 9.2 - spec.d;
    out.spaces.push(space(rm, spec.type, [partRect(spec.d), DOORP], base), space(st, 'store', storePoly(y), storeName));
    out.doors.push(fromLanding(rm), ...storeDoors(st));
    out.windows.push(win(rm, 'W', { w: Math.min(2.4, spec.d - 0.8), at: [0, y + spec.d / 2] }), win(st, 'N', { w: 2.4, at: [2.0, 0] }), win(st, 'N', { w: 2.4, at: [5.6, 0] }));
    out.furniture.push(spec.fur(y), against(rect(0, 0, 7.6, y), 'W', 'shelves', 0.3, { w: Math.min(3.0, y - 0.6), gap: X }));
  } else if (spec.kind === 'music') {
    out.spaces.push(space(rm, 'music', rect(4.8, 8.0, 2.2, 4.0), base), space(st, 'store', [[0, 0], [7.6, 0], [7.6, 3.0], [9.2, 3.0], [9.2, 9.2], [7.0, 9.2], [7.0, 8.0], [4.8, 8.0], [4.8, 9.2], [0, 9.2]], storeName));
    out.doors.push(door(ld, rm, { w: 0.9, at: [5.9, 12.0], into: rm }), ...storeDoors(st));
    out.windows.push(win(st, 'N', { w: 2.4, at: [2.0, 0] }), win(st, 'N', { w: 2.4, at: [5.6, 0] }), win(st, 'W', { w: 2.4, at: [0, 4.6] }));
    out.furniture.push(f('drums', 5.1, 8.1), against(MAINR, 'W', 'shelves', 1.0, { w: 3.0, gap: X }), against(MAINR, 'N', 'shelves', 3.0, { w: 2.4, gap: X }));
  } else if (spec.kind === 'store') {
    out.spaces.push(space(st, 'store', roomParts, storeName));
    out.doors.push(door(ld, st, { kind: 'sliding', w: 1.2, at: [5.9, 12.0] }), ...storeDoors(st));
    out.windows.push(win(st, 'N', { w: 2.4, at: [2.0, 0] }), win(st, 'N', { w: 2.4, at: [5.6, 0] }));
    out.furniture.push(against(MAINR, 'W', 'shelves', 0.6, { w: 3.6, gap: X }), against(MAINR, 'W', 'shelves', 4.8, { w: 3.6, gap: X }), array(f('shelves', 2.6, 1.2, { rot: 90, w: 3.6 }), { nx: 2, dx: 2.4 }), f('pram', 2.4, 6.4), f('bike', 3.4, 6.0));
  } else if (spec.kind === 'void') {
    out.spaces.push(space(`void-${k}`, 'void', roomParts, { name: 'Open to the climbing room below', label: false }));
  }
  return out;
}

/** One corner house on one floor. opts: spec (the room), ground, westWindow (false where the Lane has a door there). */
function cornerHouse(k, { spec, ground = false, westWindow = true }) {
  const ld = `ld-${k}`, wcid = `wc-${k}`, dock = `dock-${k}`;
  const r = cornerRooms(k, spec, { ground });
  const spaces = [
    space(ld, ground ? 'lobby' : 'landing', [rect(12.0, 0, 2.4, C), rect(0, 12.0, 12.0, 2.4)], { name: ground ? `${WORD[k]} door` : `${WORD[k]} landing`, glazed: true, note: ground ? 'Residents’ door: post, notices, a bench' : 'A window at each end; the lifts round the corner' }),
    ...r.spaces,
    space(wcid, 'toilets', wcRect, { name: 'WC and nappy shelf', label: false }),
    space(dock, 'robotdepot', rect(7.6, 0, 1.6, 3.0), { name: ground ? 'Robot door from the street' : 'Robot dock and riser', label: false }),
  ];
  const doors = [
    door(ld, `sa-${k}`, { w: 1.0, at: [12.0, 6.0], into: `sa-${k}` }), door(ld, `sb-${k}`, { w: 1.0, at: [2.4, 12.0], into: `sb-${k}` }),
    door(ld, `lp-${k}`, { kind: 'sliding', w: 1.1, at: [12.0, 10.5] }), door(ld, `lg-${k}`, { kind: 'sliding', w: 1.3, at: [12.0, 1.5] }),
    door(dock, `lg-${k}`, { kind: 'sliding', w: 1.3, at: [9.2, 1.5] }),
    door(ld, wcid, { kind: 'sliding', w: 0.9, at: [8.1, 12.0] }),
    ...r.doors,
  ];
  const windows = [...r.windows, win(`sb-${k}`, 'W', { w: 1.2 })];
  if (ground) doors.push(door(ld, 'out', { kind: 'double', w: 1.6, at: [13.2, 0], into: ld }), door(ld, 'out', { kind: 'double', w: 1.6, at: [0, 13.2], into: ld }), door(dock, 'out', { kind: 'sliding', w: 1.2, at: [8.4, 0] }));
  else { windows.push(win(ld, 'N', { w: 1.6, at: [13.2, 0] })); if (westWindow) windows.push(win(ld, 'W', { w: 1.6, at: [0, 13.2] })); }
  const furniture = [
    r.furniture,
    f('wc.accessible', 7.2, 9.3),
    ground ? [f('robot', 8.3, 2.2), f('bench', 12.1, 2.9, { rot: 270 }), f('mailboxes', 9.3, 12.04, { w: 2.6 })]
      : [f('robot.dock', 7.7, 0.2), f('robot', 8.4, 2.2), f('bench', 12.1, 2.9, { rot: 270 }), f('plant', 13.7, 0.4), f('bench', 9.5, 12.1), f('plant', 0.5, 13.7)],
  ];
  return inC(k, { spaces, doors, windows, furniture });
}
/** The top of a corner house on the roof: stair heads in a planted lookout. */
function cornerRoof(k) {
  const id = `rt-${k}`;
  return inC(k, {
    spaces: [space(id, 'roofgarden', [rect(12.0, 0, 2.4, C), rect(0, 12.0, 12.0, 2.4), ...roomParts, wcRect, rect(7.6, 0, 1.6, 3.0)], { name: `${WORD[k]} lookout`, note: 'Glass guard 1.8 m high', guard: true, planting: 0.3, label: false })],
    doors: [door(id, `sa-${k}`, { w: 1.0, at: [12.0, 6.0] }), door(id, `sb-${k}`, { w: 1.0, at: [2.4, 12.0] }), door(id, `lp-${k}`, { kind: 'sliding', w: 1.1, at: [12.0, 10.5] })],
    windows: [],
    furniture: [f('pergola', 1.0, 1.0, { w: 5.0, d: 4.0 }), f('table.round', 2.4, 1.9), f('bench.park', 1.0, 7.6), array(f('planter', 0.3, 0.3, { w: 1.8 }), { nx: 3, dx: 2.4 }), f('tree.small', 5.6, 6.2)],
  });
}

// ================================================================ THE MIDDLE BAND (the back stair)
// The room behind each back landing was a lounge on every floor (23 of them). The residents need four: a homework nook, a quiet room,
// a workroom and a sitting room. The rest are the back stair's store. A room here stands between two homes' main bedrooms, so only
// quiet uses live in it; the loud ones are in the corners.
const BACK = {
  n3: { type: 'library', name: 'Homework nook', note: 'Two desks away from little brothers', w: 3.6,
    fur: (u) => [f('desk.homework', u + 0.2, 13.09, { rot: 180 }), f('desk.homework', u + 1.9, 13.09, { rot: 180 }), f('bookshelf', 4.4, 9.0, { rot: 90, w: 2.4 })] },
  n6: { type: 'lounge', use: 'quiet', name: 'Quiet room', note: 'No talking, no screens; the window on the street', w: 2.88,
    fur: (u) => [f('armchair', u + 0.4, 12.8, { rot: 200 }), f('table.side', u + 1.5, 13.4), f('bookshelf', 4.4, 9.0, { rot: 90, w: 1.8 })] },
  e5: { type: 'cowork', name: 'Workroom', note: 'Three desks and a door that shuts', w: 3.6,
    fur: (u) => [f('desk', u + 0.1, 13.03, { rot: 180 }), f('desk', u + 1.95, 13.03, { rot: 180 }), f('shelves', 4.2, 9.2, { rot: 90, w: 1.6 })] },
  w4: { type: 'lounge', use: 'lounge', name: 'Sitting room', note: 'Two chairs and the long view of the street', w: 4.8,
    fur: () => [f('armchair', 0.5, 12.8, { rot: 200 }), f('armchair', 3.4, 12.8, { rot: 160 }), f('table.side', 2.1, 13.4), f('bookshelf', X, 9.4, { rot: 270, w: 2.4 })] },
};
/** The band between the two slots of a wing. mode: 'room' | 'porch' (a lobby onto the Lane). */
function midBand(k, { L, mode = 'room', loop = false, ground = false }) {
  const bl = `bl-${k}`, br = `br-${k}`, bs = `bs-${k}`, sm = `sm-${k}`;
  const base = [rect(2.8, 0, 2.0, 6.0), rect(0, 6.0, MB, 2.4)];
  const spaces = [], doors = [], windows = [], furniture = [];
  if (ground) {
    // a residents' door from street to court, with the court toilets off it
    spaces.push(
      space(bl, 'lobby', [...base, rect(3.4, 8.4, 1.4, 6.0)], { name: `${WING[k]} back door`, note: 'Residents’ door, street to court; toilets off it', label: false }),
      space(br, 'toilets', rect(0, 8.4, 3.4, 6.0), { name: 'Court toilets', note: 'Child-height pans, a nappy shelf' }),
    );
    doors.push(door(bl, 'out', { w: 1.2, at: [3.8, 0], into: bl, glazed: true }), door(bl, 'out', { w: 1.0, at: [4.1, C], into: bl }), door(bl, sm, { w: 1.0, at: [2.8, 3.0], into: sm }), door(bl, br, { kind: 'sliding', w: 0.9, at: [1.7, 8.4] }));
    furniture.push(f('wc.row', 1.7, 9.6, { rot: 90 }), f('basin', X, 10.2, { rot: 270 }), f('wc.accessible', 1.1, 12.7, { rot: 90 }), f('nappy', 2.4, 8.5), f('gate', 3.2, 0.5, { w: 1.2 }));
    windows.push(win(br, 'S', { w: 0.9, kind: 'high', at: [1.7, C] }));
    return inM(k, { spaces, doors, windows, furniture });
  }
  spaces.push(space(bl, 'landing', mode === 'porch' ? [...base, rect(0, 8.4, MB, 6.0)] : base, { name: 'Back landing', note: mode === 'porch' ? 'Back doors, the back stair, a door onto the Lane' : 'Back doors and the children’s stair', glazed: true, label: false }));
  doors.push(door(bl, sm, { w: 1.0, at: [2.8, 3.0], into: sm }));
  windows.push(loop ? win(bl, 'N', { w: 0.5, at: [4.4, 0] }) : win(bl, 'N', { w: 1.2, at: [3.8, 0] }), win(sm, 'N', { w: 1.2 }));
  furniture.push(f('bench', 2.9, 6.1, { w: 1.4 }));
  if (mode === 'room') {
    const R = BACK[`${k}${L}`];
    if (R) {
      const u = MB - R.w;
      spaces.push(space(br, R.type, rect(u, 8.4, R.w, 6.0), { name: R.name, note: R.note, use: R.use, host: 'The households of the back stair', occupancy: 4 }));
      doors.push(door(bl, br, { w: 0.9, at: [u + R.w / 2, 8.4], into: br, glazed: true }));
      windows.push(win(br, 'S', { w: Math.min(2.4, R.w - 0.6) }));
      furniture.push(R.fur(u));
      if (u > 0.5) {
        spaces.push(space(bs, 'store', rect(0, 8.4, u, 6.0), { name: 'Back-stair store', label: false }));
        doors.push(door(bl, bs, { kind: 'sliding', w: Math.min(0.9, u - 0.3), at: [u / 2, 8.4] }));
        if (u > 1.5) furniture.push(f('shelves', 0.07, 9.6, { rot: 270, w: 3.6, d: 0.3 }));
      }
    } else {
      spaces.push(space(bs, 'store', rect(0, 8.4, MB, 6.0), { name: 'Back-stair store', note: 'Scooters, sledges, the paddling pool' }));
      doors.push(door(bl, bs, { kind: 'sliding', w: 1.2, at: [2.4, 8.4] }));
      furniture.push(f('shelves', X, 9.0, { rot: 270, w: 4.8 }), f('shelves', 4.18, 9.0, { rot: 90, w: 4.8 }), f('pram', 1.6, 12.4), f('bike', 2.6, 11.8));
    }
  }
  return inM(k, { spaces, doors, windows, furniture });
}

// ================================================================ THE SOUTH BAND: the public way up
// In the park wing the band holds the park stair, the park lift and the park landing on every floor: the visitors' route from the
// square to the halls, the school and the park roof. Band frame: u = 0 on the west (pool) side, v = 0 on the court side.
function southBand(L) {
  const bl = 'bl-s', br = 'br-s';
  const spaces = [], doors = [], windows = [], furniture = [];
  const landing = [rect(0, 0, MB, 1.8), rect(2.8, 1.8, 2.0, 6.0), rect(0, 7.8, MB, 2.4)];
  if (L === 0) {
    spaces.push(space(bl, 'lobby', [...landing, rect(2.4, 10.2, 2.4, 4.2), rect(0, 13.0, 2.4, 1.4)], { name: 'Park door', note: 'The public way up: the park stair and the park lift; the bath house’s changing door, the bowling alley’s door', zone: 'public', label: false }));
    doors.push(
      door(bl, 'sm-s', { w: 1.0, at: [2.8, 4.8], into: 'sm-s' }), door(bl, 'lp-s', { kind: 'sliding', w: 1.1, at: [1.2, 10.2] }),
      // the court door is the residents': a fob opens it from the court; from inside it is a fire exit only
      door(bl, 'out', { w: 1.2, at: [3.8, 0], into: bl, glazed: true }),
    );
    furniture.push(f('gate', 3.2, 0.5, { w: 1.2 }), f('bench', 3.15, 11.0, { rot: 90, w: 1.4 }));
    return inM('s', { spaces, doors, windows, furniture, notes: [note('Fob door: residents in from the court; fire exit out', [2.4, -0.9])] });
  }
  spaces.push(
    space(bl, 'landing', landing, { name: 'Park landing', note: 'The park stair, the park lift, the school’s and the halls’ doors', zone: 'public', glazed: true, enclosed: true, label: false }),
    space(br, 'toilets', [rect(2.4, 10.2, 2.4, 4.2), rect(0, 13.0, 2.4, 1.4)], { name: 'Park toilets', note: 'Small pans, a nappy shelf', zone: 'public', label: false }),
  );
  doors.push(door(bl, 'sm-s', { w: 1.0, at: [2.8, 4.8], into: 'sm-s' }), door(bl, 'lp-s', { kind: 'sliding', w: 1.1, at: [1.2, 10.2] }), door(bl, br, { kind: 'sliding', w: 0.9, at: [3.6, 10.2] }));
  windows.push(L === 1 ? win(bl, 'N', { w: 0.5, at: [4.4, 0] }) : win(bl, 'N', { w: 1.2, at: [3.8, 0] }), win(br, 'S', { w: 0.9, kind: 'high', at: [3.6, C] }));
  furniture.push(f('wc.accessible', 3.3, 12.15), f('wc.cubicle', 0.1, 13.4, { rot: 270 }), f('nappy', 4.15, 10.4, { rot: 90 }), f('bench', 3.15, 2.2, { rot: 90, w: 1.4 }));
  return inM('s', { spaces, doors, windows, furniture });
}

// ================================================================ THE PARK WING (south, levels 1 to 5, and the park roof on 6)
// Phase H6: the park wing is the neighbourhood's children's house. No home stands over or under it, so it takes what homes cannot sit
// beside. Levels 2 to 4 and the west hall of level 5 are the park school (one primary school of the services model, drawn at 0.92 of
// its standard); level 1 holds an archery range, a test kitchen and a crazy-golf course; the east hall of level 5 is the science floor
// (a chemistry teaching lab, a children's science lab, an aquarium room and a microscopy room); the park roof on 6 has the restaurant.
// Visitors come up the park stair or the park lift from the square and never pass a front door. Residents' children come in from the
// Loop or from their own corner landing, through a glazed residents' door at the corner end of each promenade (a fob opens it from the
// landing; from the promenade it is a fire exit).
const BUILDUP = 'Park floors are a 300 mm slab on a 600 mm void with drainage and a floating screed; ball nets and climbing ropes hang from a frame clear of the ceiling. The halls touch only a corner landing and the park stair.';
// Park halls are drawn in their own frame, 31.2 x 12.6 m: x = 0 at the corner landing, y = 0 at the promenade on the court side.
// A hall is one room, or several rooms side by side (rooms: [{ id, x, w, ... }]), each with its own doors from the promenade.
const PD = 12.6, PY = 1.8;
// a class base for 30: twelve double desks facing the board on the street wall, and the carpet by the promenade glass for the rest
const classBase = (x0) => [array(f('schooldesk', x0 + 0.6, 3.6), { nx: 3, ny: 4, dx: 2.3, dy: 2.0 }), f('blackboard', x0 + 2.7, 12.43, { rot: 180, w: 2.4 }),
  f('rug', x0 + 0.5, 0.9, { w: 3.0, d: 2.2 })];
const coatsAt = (x) => f('coats', x, 0.15, { w: 2.4 });
const SCHOOL_HOST = 'The park school, 8.45 to 3.15; clubs till 6';
const PARKS = {
  // ---- level 1: no south glass (the square front's raised roofs stand in front of it); light from the court through the promenade
  archery: { rooms: [{ x: 0, w: SL, type: 'hallroom', name: 'Archery range', note: 'Ten lanes at 18 m, shot from the stair end towards a net and a back-stop at the corner wall; junior bows from age eight', host: 'Archery coaches; a range officer whenever anyone shoots', occupancy: 30, open: LONG('archery', 10),
    prom: [26.0], band: true,
    notes: [['Back-stop net and boss rack', [3.0, 11.6]], ['Shooting line, 18 m to the targets', [20.6, 11.8]], ['Waiting line, bows and quivers', [26.8, 3.0]]],
    items: [f('screen', 0.3, 0.5, { rot: 270, w: 11.6 }), array(f('easel', 2.2, 0.7), { ny: 10, dy: 1.14 }), f('path', 20.4, 0.5, { w: 0.3, d: 11.6 }), array(f('bench', 23.4, 1.0, { rot: 90, w: 1.4 }), { ny: 5, dy: 2.2 }),
      f('shelves', 30.6, 0.6, { rot: 90, w: 3.0 }), f('lockers', 27.6, 0.15)] }] },
  cookgolf: { rooms: [
    { id: 'testkitchen', x: 0, w: 9.6, type: 'sharedkitchen', name: 'Test kitchen', note: 'Six islands of four: cooking club after school, the parents’ supper on Thursdays', host: 'The cook who teaches', occupancy: 24, open: LONG('test-kitchen', 24),
      prom: [5.0],
      items: [f('counter', 0.15, 0.6, { rot: 270, w: 3.6 }), f('range', 0.15, 4.6, { rot: 270 }), f('range', 0.15, 6.0, { rot: 270 }), f('fridge', 0.15, 8.0, { rot: 270 }), f('fridge', 0.15, 8.9, { rot: 270 }), f('oven', 0.15, 10.4, { rot: 270 }), f('robot', 0.9, 11.6),
        ...[2.0, 5.4, 8.8].flatMap((y) => [1.9, 5.7].flatMap((x) => [f('island', x, y, { w: 2.8, d: 1.2 }), f('sink', x + 0.2, y + 0.3, { w: 0.6, d: 0.5 }), f('hob', x + 1.9, y + 0.3)]))] },
    { id: 'minigolf', x: 9.6, w: 21.6, type: 'park', name: 'Crazy golf', note: 'Eighteen holes over a hill, a pond and a tunnel; putters and balls at the desk', host: 'Self-service; the desk on weekends', occupancy: 40, open: LONG('mini-golf', 18),
      prom: [26.0], band: true, planting: 0.1,
      notes: [['Eighteen holes', [20.4, 6.6]], ['Putters, balls, scorecards', [28.2, 11.6]]],
      items: [f('lawn', 10.4, 0.8, { w: 7.0, d: 1.2 }), f('lawn', 18.8, 0.8, { w: 7.0, d: 1.2 }), f('lawn', 10.4, 4.0, { w: 5.0, d: 1.2 }), f('hill', 16.2, 3.2, { w: 5.0, d: 3.8 }), f('lawn', 22.0, 4.0, { w: 4.2, d: 1.2 }),
        f('water.play', 11.0, 7.2, { w: 4.0, d: 2.6 }), f('lawn', 16.0, 8.0, { w: 6.0, d: 1.2 }), f('sandpit', 23.0, 7.6, { w: 2.0, d: 2.0 }), f('lawn', 10.4, 10.6, { w: 12.0, d: 1.2 }),
        ...[[16.8, 1.3], [25.2, 1.3], [14.8, 4.5], [25.6, 4.5], [21.4, 8.5], [21.8, 11.1]].map(([x, y]) => f('bollard', x, y, { w: 0.2, d: 0.2 })),
        f('bench', 26.4, 6.0, { rot: 90, w: 1.4 }), f('reception', 28.2, 10.4, { rot: 180 }), f('shelves', 30.6, 3.0, { rot: 90, w: 2.4 })] }] },
  // ---- the park school: levels 2 to 4 and the west hall of level 5
  lower: { type: 'classroom', name: 'Park school: Reception and Year 1', note: 'Four class bases of thirty, sand and water by the promenade glass', host: SCHOOL_HOST, occupancy: 124, school: true,
    notes: [['Coats and bags along the promenade wall', [15.6, 2.8]]],
    items: [classBase(0), classBase(7.8), classBase(15.6), classBase(23.4), coatsAt(0.6), coatsAt(8.4), coatsAt(16.2), f('water.play', 28.0, 0.5, { w: 2.4, d: 1.8 })] },
  middle: { type: 'classroom', name: 'Park school: Years 2 and 3', note: 'Four class bases of thirty and a making corner', host: SCHOOL_HOST, occupancy: 124, school: true,
    notes: [['Coats and bags along the promenade wall', [15.6, 2.8]]],
    items: [classBase(0), classBase(7.8), classBase(15.6), classBase(23.4), coatsAt(0.6), coatsAt(8.4), coatsAt(16.2), f('workbench', 28.4, 0.3, { w: 2.0 })] },
  wood: { type: 'park', name: 'Park school yard: the den wood', note: 'The school’s indoor yard: birch and hazel in 1.2 m of soil; sticks, tarps, rope', host: 'The park school at break; the playworker after school', occupancy: 120, school: true, planting: 0.3,
    notes: [['Loose parts shed', [27.6, 11.4]], ['Story circle', [22.6, 8.6]], ['Under-sevens by the promenade door', [3.6, 5.4]]],
    items: [f('sandpit', 1.0, 0.6, { w: 2.6, d: 2.6 }), f('playhouse', 4.6, 0.6), f('bench.park', 1.2, 11.5, { rot: 180 }), f('playmat', 4.2, 8.6), array(f('tree', 9.4, 0.6), { nx: 5, ny: 2, dx: 4.2, dy: 7.6 }), f('tree.small', 12.6, 5.2), f('tree.small', 20.8, 4.0), f('tree.small', 16.8, 6.2), f('den', 11.0, 8.0), f('den', 15.2, 2.4), f('den', 24.4, 2.0), f('climber', 16.6, 8.2), f('bench', 21.6, 7.4, { w: 1.4 }), f('bench', 23.6, 9.0, { rot: 90, w: 1.4 }), f('shelves', 26.6, 11.95, { rot: 180, w: 3.0 }), f('raintank', 28.6, 0.6)] },
  hill: { type: 'park', name: 'Park school yard: hill and orchard', note: 'Roll down it in the rain; pick from it in September', host: 'The park school at break; orchard club on Sundays', occupancy: 120, school: true, planting: 0.3,
    notes: [['The hill, 1.8 m, with a tunnel through', [13.4, 11.4]], ['Apples, plums, a fig', [24.4, 6.4]]],
    items: [f('sandpit', 1.0, 0.6, { w: 2.6, d: 2.6 }), f('playhouse', 4.6, 0.6), f('bench.park', 1.2, 11.5, { rot: 180 }), f('hill', 9.0, 1.2, { w: 8.4, d: 9.0 }), f('slide', 12.6, 2.6), array(f('tree.small', 19.4, 0.8), { nx: 4, ny: 2, dx: 2.7, dy: 3.4 }), f('seesaw', 20.4, 8.4, { rot: 90 }), f('swing', 24.6, 9.4), f('herbbed', 28.6, 7.2), f('bench.park', 19.6, 11.6, { rot: 180 }), f('bench.park', 9.4, 11.6, { rot: 180 }), f('water.play', 19.8, 9.6, { w: 3.0, d: 1.8 })] },
  upper: { type: 'classroom', name: 'Park school: Years 4 and 5', note: 'Four class bases of thirty and a science bench', host: SCHOOL_HOST, occupancy: 124, school: true,
    notes: [['Coats and bags along the promenade wall', [15.6, 2.8]]],
    items: [classBase(0), classBase(7.8), classBase(15.6), classBase(23.4), coatsAt(0.6), coatsAt(8.4), coatsAt(16.2), f('workbench', 28.4, 0.3, { w: 2.0 })] },
  top: { type: 'classroom', name: 'Park school: Year 6, the library and the music room', note: 'Two class bases, the school library and a music room', host: SCHOOL_HOST, occupancy: 90, school: true,
    notes: [['The school library', [19.4, 11.6]], ['Music: drums in the box, by the park stair', [27.6, 11.6]]],
    items: [classBase(0), classBase(7.8), coatsAt(0.6), coatsAt(8.4), array(f('bookshelf', 16.4, 3.2, { rot: 90, w: 3.0 }), { nx: 3, dx: 2.2 }), f('rug', 17.0, 8.0, { w: 3.0, d: 2.4 }), f('beanbag', 17.4, 8.4), f('beanbag', 18.8, 8.8), f('table.long', 16.6, 0.5),
      f('piano.upright', 22.6, 0.3), f('drums', 28.8, 0.5), array(f('chair', 24.6, 4.4), { nx: 5, ny: 2, dx: 1.0, dy: 1.8 }), f('shelves', 30.6, 2.0, { rot: 90, w: 3.0 })] },
  schoolhall: { type: 'hallroom', name: 'Park school: the school hall', note: 'Assembly at nine, lunch at twelve (the servery by the corner), PE at two: wall bars and mats', host: SCHOOL_HOST, occupancy: 200, school: true,
    notes: [['Servery and lunch tables', [5.0, 11.6]], ['Wall bars and the mat store', [29.0, 11.6]]],
    items: [f('counter', 0.15, 0.6, { rot: 270, w: 3.6 }), f('fridge', 0.15, 4.6, { rot: 270 }), array(f('table.long', 2.0, 2.4), { nx: 2, ny: 3, dx: 4.4, dy: 3.2 }), f('stage', 12.6, 8.2, { w: 6.0, d: 3.6 }), f('piano.upright', 19.2, 11.2, { rot: 180 }),
      f('climbing.wall', 30.0, 0.4, { rot: 90, w: 5.0 }), array(f('mat', 20.0, 4.0), { nx: 5, dx: 1.0 }), f('shelves', 30.6, 10.6, { rot: 90, w: 1.8 })] },
  // ---- level 5, east: the science floor
  science: { rooms: [
    { id: 'chemlab', x: 0, w: 8.4, d: 9.0, type: 'classroom', name: 'Chemistry teaching lab', note: 'Thirty places for teenagers: eight benches, two fume cupboards ducted above the roof, eye-wash by the door', host: 'A chemistry teacher; Friday lab club', occupancy: 30, open: LONG('chem-lab', 30, { compartment: true }),
      prom: [4.2],
      items: [array(f('workbench', 0.9, 2.6), { nx: 2, ny: 4, dx: 3.4, dy: 1.6 }), array(f('stool', 1.3, 3.4), { nx: 4, ny: 4, dx: 1.7, dy: 1.6 }), f('hood', 0.15, 0.4, { rot: 270, w: 1.5, d: 0.9 }), f('hood', 7.35, 0.4, { rot: 90, w: 1.5, d: 0.9 }), f('sink.utility', 6.0, 0.15), f('blackboard', 3.0, 8.85, { rot: 180 })] },
    { id: 'chemprep', x: 0, y: 9.0, w: 8.4, d: 3.6, type: 'classroom', name: 'Prep room and chemical store', note: 'Locked, ventilated store; the robot sets out the trays', occupancy: 2, open: LONG('chem-lab', 30, { compartment: true }), label: false,
      prom: [], from: [{ room: 'chemlab', at: [7.4, 9.0] }],
      items: [f('counter', 0.15, 9.2, { w: 2.4 }), f('sink', 2.7, 9.2), f('cupboard', 4.4, 9.15), f('fridge', 0.15, 11.7, { rot: 180 }), f('shelves', 2.2, 12.1, { rot: 180, w: 3.0 }), f('robot', 7.4, 11.4)] },
    { id: 'scilab', x: 8.4, w: 8.0, type: 'classroom', name: 'Children’s science lab', note: 'Magnets, lenses, pendulums, circuits: thirty places for the over-sevens', host: 'The science club, after school and Saturdays', occupancy: 30, open: LONG('physics-lab', 30),
      prom: [12.4],
      items: [array(f('workbench', 9.2, 3.0), { nx: 2, ny: 4, dx: 3.4, dy: 2.0 }), f('blackboard', 11.2, 12.43, { rot: 180 }), f('shelves', 9.0, 0.15, { w: 1.8 }), f('shelves', 14.0, 0.15, { w: 1.8 }), f('drawingtable', 14.7, 9.2, { rot: 90 })] },
    { id: 'aquarium', x: 16.4, w: 8.4, type: 'classroom', name: 'Aquarium and pond room', note: 'Twenty tanks: the river, the pond, the rock pool; frogspawn in March', host: 'The aquarium club', occupancy: 20, open: LONG('aquarium-lab', 20),
      prom: [20.6],
      items: [array(f('plunge', 16.6, 2.6, { w: 1.4, d: 0.6 }), { ny: 9, dy: 1.05 }), array(f('plunge', 24.0, 2.6, { w: 0.6, d: 1.3 }), { ny: 7, dy: 1.4 }), array(f('plunge', 18.6, 12.0, { w: 1.4, d: 0.5 }), { nx: 3, dx: 1.6 }), f('pool', 19.0, 4.6, { w: 3.6, d: 2.6 }), f('table.long', 18.8, 8.4), f('sink.utility', 22.4, 0.15)] },
    { id: 'microscopy', x: 24.8, w: 6.4, type: 'classroom', name: 'Microscopy room', note: 'Twelve microscopes and a screen everyone can see', host: 'The aquarium club; the park school in the mornings', occupancy: 12, open: LONG('microscopy', 12),
      prom: [28.0], band: true,
      items: [array(f('desk', 25.2, 2.6), { ny: 3, dy: 2.3 }), array(f('desk', 27.8, 2.6), { ny: 3, dy: 2.3 }), f('screen', 25.6, 12.3, { rot: 180, w: 3.0 }), f('shelves', 29.0, 0.15, { w: 1.6 })] }] },
};
const PARK_AT = { 1: { s2: 'archery', s1: 'cookgolf' }, 2: { s2: 'lower', s1: 'middle' }, 3: { s2: 'wood', s1: 'hill' }, 4: { s2: 'upper', s1: 'top' }, 5: { s2: 'schoolhall', s1: 'science' } };
function parkWing(L) {
  const out = { spaces: [], doors: [], windows: [], furniture: [], notes: [] };
  const add = (g0) => { for (const key of Object.keys(out)) if (g0[key]) out[key].push(g0[key]); };
  for (const [slot, ck] of [['s2', 'sw'], ['s1', 'se']]) {
    const prom = `prom-${slot}`, vest = `vest-${slot}`;
    const p = PARKS[PARK_AT[L][slot]];
    // a hall of one room keeps the doors it had: two from the promenade and one from the park landing
    const rooms = p.rooms || [{ ...p, x: 0, w: SL, prom: [5.0, 26.0], band: true, open: SCHOOL() }];
    const south = L !== 1; // level 1 looks south onto the raised roofs of the square front
    const spaces = [
      space(vest, 'vestibule', rect(0, 0, 1.8, PY), { name: 'Residents’ door', note: 'Fob from the landing; a fire exit from the promenade', glazed: true, enclosed: true, label: false }),
      space(prom, 'gallery', rect(1.8, 0, SL - 1.8, PY), { name: 'Promenade', note: 'Glass to the court on one side and to the halls on the other', glazed: true, label: false, zone: 'public' }),
    ];
    const doors = [door(`ld-${ck}`, vest, { w: 1.2, at: [0, 0.9], into: vest, glazed: true }), door(vest, prom, { w: 1.0, at: [1.8, 0.9], into: prom, glazed: true }), door(prom, 'bl-s', { kind: 'opening', w: 1.5, at: [SL, 0.9] })];
    const windows = [win(prom, 'N', { full: true }), win(vest, 'N', { w: 1.2 })];
    const furniture = [f('bench', 15.0, 1.27, { rot: 180, w: 1.4 }), f('bench', 22.8, 1.27, { rot: 180, w: 1.4 })];
    const notes = [];
    for (const r of rooms) {
      const id = r.id || `pk-${slot}`, y0 = r.y ?? 0, d = r.d ?? PD;
      spaces.push(space(id, r.type, rect(r.x, PY + y0, r.w, d), { name: r.name, note: r.note, host: r.host, occupancy: r.occupancy, use: r.use, label: r.label, buffer: BUILDUP, planting: r.type === 'park' ? (r.planting ?? 0.3) : false, ...r.open }));
      for (const x of r.prom) doors.push(door(prom, id, { kind: r.w > 9 ? 'double' : 'hinged', w: r.w > 9 ? 1.8 : 1.2, at: [x, PY], into: prom, glazed: true }));
      for (const q of r.from || []) doors.push(door(q.room, id, { w: 1.0, at: [q.at[0], q.at[1] + PY], into: id }));
      if (r.band) doors.push(door('bl-s', id, { kind: 'double', w: 1.6, at: [SL, 9.0], into: 'bl-s', glazed: true }));
      if (y0 === 0) for (const [cx, w] of r.w > 20 ? [[r.x + r.w * 0.33, 8.0], [r.x + r.w * 0.67, 8.0]] : [[r.x + r.w / 2, Math.min(4.0, r.w - 1.6)]]) windows.push(win(id, 'N', { w, at: [cx, PY] }));
      if (south && y0 + d >= PD - 1e-6) windows.push(win(id, 'S', { full: true }));
      furniture.push(frame({ at: [0, PY] }, r.items));
      notes.push(...(r.notes || []).map(([t, at]) => note(t, [at[0], at[1] + PY])));
    }
    add(inS(slot, { spaces, doors, windows, furniture, notes }));
  }
  add(southBand(L));
  return out;
}

// ================================================================ DWELLING FLOORS (levels 1 to 9)
const ringPlate = [rect(0, 0, RING, C), rect(0, FAR, RING, C), rect(0, C, C, 67.2), rect(FAR, C, C, 67.2)];
const uPlate = [rect(0, 0, RING, C), rect(0, C, C, FAR), rect(FAR, C, C, FAR)];
// the Lane: the access deck of the two-storey homes, 2.4 m wide, standing 1.2 m off the west wall so the rooms behind keep their own light
const LANE_DOORS = [15.7, 44.3, 51.7, 80.3];
const laneParts = [rect(-3.6, 12.0, 2.4, 72.0), rect(-1.2, 12.0, 1.2, 2.4), rect(-1.2, 81.6, 1.2, 2.4), rect(-1.2, 46.8, 1.2, 2.4), ...LANE_DOORS.map((y) => rect(-1.2, y - 0.9, 1.2, 1.8))];
// the Loop: a raised walk round the court at level 1, 3 m off the walls, joining the four back stairs and the park wing
const loopArms = [rect(17.4, 17.4, 61.2, 2.4), rect(17.4, 76.2, 61.2, 2.4), rect(17.4, 19.8, 2.4, 56.4), rect(76.2, 19.8, 2.4, 56.4)];
const loopBridges = ['n', 'e', 's', 'w'].map((k) => FR(MID[k], 2.8, -3.0, 2.0, 3.0));

const WEST = [
  { slot: 'w2', type: 'D', at: [0, 14.4], rot: 90, mirror: null, label: 'D west, north end' },
  { slot: 'w2', type: 'C', at: [0, 30.0], rot: 90, mirror: 'x', label: 'C west, by the north back stair' },
  { slot: 'w1', type: 'C', at: [0, 50.4], rot: 90, mirror: null, label: 'C west, by the south back stair' },
  { slot: 'w1', type: 'D', at: [0, 66.0], rot: 90, mirror: 'x', label: 'D west, south end' },
];
const FLATS = [
  { slot: 'n1', type: 'A', label: 'A north, west end' }, { slot: 'n2', type: 'A', label: 'A north, east end' },
  { slot: 'e1', type: 'A', label: 'A east, north end' }, { slot: 'e2', type: 'B', label: 'B east, south end' },
];
const placeFlat = ({ slot, type, label }) => place(type, { at: slotAt(slot), rot: SLOT[slot].rot || 0, mirror: SLOT[slot].mirror || null, label });

// The residents' choice: two rooms the stairs voted to re-fit (the walls and the areas stay; names, hosts and furniture change).
const VOTES = {
  2: [{ id: 'homework', name: 'After the north-west stair’s vote, 2034', voted: 2034, by: 'the fourteen households of the north-west stair', tally: { for: 11, against: 2, abstain: 1 },
    spaces: { 'rm-nw': { name: 'Homework room', note: 'The climbers grew up: six desks on the low deck; the nets stay up for Fridays', host: 'Sixth-formers, paid in cake' } },
    furniture: inC('nw', [array(f('desk.homework', 0.5, X), { nx: 3, dx: 2.3 }), array(f('desk.homework', 0.5, 3.0), { nx: 3, dx: 2.3 }), f('table.long', 0.6, 6.4), f('bookshelf', 8.78, 3.6, { rot: 90, w: 2.4 }), f('armchair', 5.4, 6.6, { rot: 180 })]) }],
  1: [{ id: 'bikes', name: 'After the south-west stair’s vote, 2036', voted: 2036, by: 'the thirteen households of the south-west stair', tally: { for: 9, against: 3, abstain: 1 },
    spaces: { 'rm-sw': { name: 'Teen bike workshop', note: 'The toys went to the nursery; the bikes came in from the rain', host: 'The over-twelves of the south-west stair' } },
    furniture: inC('sw', [f('workbench', 0.4, 2.2, { w: 2.4 }), f('workbench', 4.6, 2.2, { w: 2.4 }), against(MAINR, 'W', 'toolwall', 3.6, { w: 2.4, gap: X }), f('bike', 0.6, 5.0), f('bike', 1.5, 5.0), f('bike', 2.4, 5.0), f('bikerack', 4.4, 6.4)]) }],
};

function dwelling(L) {
  const lane = L % 2 === 1 && L <= 7, tall = L <= 8, upper = tall && L % 2 === 0;
  const id = `L${L}`;
  const spaces = [], doors = [], windows = [], furniture = [], notes = [], sightlines = [];
  const add = (g) => { if (g.spaces) spaces.push(g.spaces); if (g.doors) doors.push(g.doors); if (g.windows) windows.push(g.windows); if (g.furniture) furniture.push(g.furniture); if (g.notes) notes.push(g.notes); };
  const units = FLATS.map(placeFlat);
  if (tall) units.push(...WEST.map((w) => place(w.type, { at: w.at, rot: w.rot, mirror: w.mirror, part: upper ? 1 : 0, label: w.label })));
  else units.push(placeFlat({ slot: 'w2', type: 'A', label: 'A west, north end' }), placeFlat({ slot: 'w1', type: 'A', label: 'A west, south end' }));
  for (const k of KEYS) add(cornerHouse(k, { spec: specAt(k, L), westWindow: !(lane && (k === 'nw' || k === 'sw')) }));
  add(midBand('n', { L, loop: L === 1 }));
  add(midBand('e', { L, loop: L === 1 }));
  add(midBand('w', { L, mode: lane ? 'porch' : 'room', loop: L === 1 }));
  let plate = ringPlate;
  if (L <= 5) add(parkWing(L));
  else if (L === 6) {
    // the park roof: open to the neighbourhood like the wing below it. Open air and in the sun, with the restaurant at the east end: the
    // building's one restaurant, a whole standard restaurant of the services model (300 m2; drawn 374.4 with its kitchen, 1.25 x).
    // Residents come out from the two corner landings through glazed residents' doors; visitors come up the park stair and lift.
    spaces.push(
      space('vest-w6', 'vestibule', rect(C, FAR + 6.0, 1.8, 2.4), { name: 'Residents’ door', glazed: true, enclosed: true, label: false }),
      space('waterroof', 'skypark', [rect(C + 1.8, FAR, 19.0, C), rect(C, FAR, 1.8, 6.0), rect(C, FAR + 8.4, 1.8, 6.0)], { name: 'Sand and water roof', enclosed: true, note: 'Paddling, pumps and a beach, open from May to anyone who comes up the park stair; a keeper whenever the water is on; glass guard 1.8 m high', sunny: true, guard: true, planting: 0.15, zone: 'public', access: 'open' }),
      space('teenyard', 'skypark', [rect(C + 20.8, FAR, 10.4, C), rect(M0, FAR, MB, 1.8), rect(M0 + 2.8, FAR + 1.8, 2.0, 6.0), rect(M0, FAR + 7.8, MB, 2.4), rect(M0 + 2.4, FAR + 10.2, 2.4, 4.2), rect(M0, FAR + 13.0, 2.4, 1.4), rect(M1, FAR, SL - 1.8, 2.4)], { name: 'Roof yard and roof walk', note: 'Up the park stair; a hedge, a fire bowl, the teenagers’ end of the roof; glass guard 1.8 m high', guard: true, planting: 0.15, zone: 'public', access: 'open' }),
      space('vest-e6', 'vestibule', rect(FAR - 1.8, FAR, 1.8, 2.4), { name: 'Residents’ door', glazed: true, enclosed: true, label: false }),
      space('roofkitchen', 'sharedkitchen', rect(M1, FAR + 2.4, 6.0, 12.0), { name: 'Restaurant kitchen', note: 'Four cooks; a robot scullery; the goods come up the park lift', host: 'The cooks’ co-operative', occupancy: 6, ...DEMAND('restaurants') }),
      space('sunroom', 'restaurant', rect(M1 + 6.0, FAR + 2.4, SL - 6.0, 12.0), { name: 'The roof restaurant', note: 'Glazed on three sides; tea while they paddle, soup when it snows, Friday supper for whoever comes', host: 'The cooks’ co-operative, 8 to 10', occupancy: 90, ...DEMAND('restaurants') }),
    );
    doors.push(
      door('ld-sw', 'vest-w6', { w: 1.2, at: [C, 88.8], into: 'vest-w6', glazed: true }), door('vest-w6', 'waterroof', { w: 1.2, at: [C + 1.8, 88.8], glazed: true }),
      door('teenyard', 'sm-s', { w: 1.0, at: [M0 + 2.8, FAR + 4.8], into: 'sm-s' }), door('teenyard', 'lp-s', { kind: 'sliding', w: 1.1, at: [M0 + 1.2, FAR + 10.2] }),
      door('waterroof', 'teenyard', { kind: 'opening', w: 1.6, at: [C + 20.8, 88.8] }),
      door('ld-se', 'vest-e6', { w: 1.2, at: [FAR, 82.8], into: 'vest-e6', glazed: true }), door('vest-e6', 'teenyard', { w: 1.2, at: [FAR - 1.8, 82.8], glazed: true }),
      door('teenyard', 'sunroom', { kind: 'glazed', w: 2.4, at: [59.4, FAR + 2.4] }), door('teenyard', 'sunroom', { kind: 'glazed', w: 2.4, at: [74.0, FAR + 2.4] }),
      door('teenyard', 'roofkitchen', { w: 1.0, at: [53.4, FAR + 2.4], into: 'roofkitchen' }), door('roofkitchen', 'sunroom', { kind: 'opening', w: 2.4, at: [M1 + 6.0, FAR + 8.4] }),
    );
    windows.push(win('sunroom', 'N', { w: 8.0, at: [66.0, FAR + 2.4] }), win('sunroom', 'S', { full: true }), win('sunroom', 'E', { w: 6.0 }), win('roofkitchen', 'S', { w: 3.0 }));
    furniture.push(
      f('water.play', 17.0, 83.6, { w: 8.0, d: 4.0 }), f('sandpit', 25.6, 83.4, { w: 7.0, d: 5.0 }), f('fountain', 20.0, 89.6), array(f('lounger', 17.0, 92.4), { nx: 4, dx: 1.3 }), f('pergola', 24.0, 90.4, { w: 6.0, d: 3.6 }), f('table.long', 25.2, 91.2), array(f('planter', 17.0, 82.0, { w: 2.4 }), { nx: 3, dx: 5.0 }), array(f('planter', 17.0, 95.2, { w: 2.4 }), { nx: 3, dx: 5.0 }), f('shower.level', 33.4, 93.6),
      array(f('hedge', 35.5, 82.2, { rot: 90 }), { ny: 2, dy: 2.6 }), f('firepit', 40.0, 84.0), f('bench', 38.4, 86.2, { w: 1.4 }), f('bench', 41.6, 86.2, { w: 1.4 }), f('pingpong', 39.0, 91.0), array(f('planter', 37.0, 95.2, { w: 2.4 }), { nx: 3, dx: 2.8 }),
      f('counter', 50.56, 85.2, { rot: 270, w: 4.0 }), f('sink', 50.56, 89.4, { rot: 270 }), f('range', 50.56, 90.6, { rot: 270 }), f('fridge', 50.56, 92.0, { rot: 270 }), f('fridge', 50.56, 92.8, { rot: 270 }), f('island', 52.6, 87.0, { rot: 90, w: 3.0 }), f('robot', 55.4, 86.0), f('shelves', 54.2, 95.4, { rot: 180, w: 1.6 }),
      f('bar.counter', 57.0, 92.0, { rot: 90, w: 3.0 }), f('stove', 80.6, 86.0, { rot: 90 }), array(f('table.rest4', 59.8, 87.4), { nx: 5, ny: 2, dx: 3.6, dy: 3.4 }), f('sofa.3', 77.6, 94.6, { rot: 180 }), f('wc.accessible', 58.6, 93.6),
    );
    notes.push(note('The court gets its noon sun over this roof', [30.0, 89.0]), note('Park stair and park lift come up here', [47.0, 84.0]));
  } else plate = uPlate;
  if (L >= 7) for (const [ck, edge, x] of [['sw', 'E', C], ['se', 'W', FAR]]) windows.push(win(`ld-${ck}`, edge, { w: 3.0, at: [x, 88.8] }));
  notes.push(note('Two front doors; lifts round the corner', cp('ne')([9.0, 13.2])), note('Back doors and the children’s stair', mp('n')([2.4, 7.2])));
  if (lane) {
    plate = [...plate, ...laneParts];
    spaces.push(space('lane', 'gallery', laneParts, { name: 'The Lane', note: 'Four front doors, open to the air, a planted gap between it and the windows', open: true, guard: true }));
    doors.push(door('ld-nw', 'lane', { w: 1.2, at: [0, 13.2], glazed: true }), door('ld-sw', 'lane', { w: 1.2, at: [0, 82.8], glazed: true }), door('bl-w', 'lane', { w: 1.2, at: [0, 48.0], glazed: true }));
    furniture.push(f('bench', -3.5, 22.0, { rot: 270 }), f('bench', -3.5, 38.0, { rot: 270 }), f('bench', -3.5, 58.0, { rot: 270 }), f('bench', -3.5, 73.0, { rot: 270 }), array(f('planter', -3.5, 27.0, { rot: 270 }), { ny: 4, dy: 14.0 }), f('robot', -2.2, 47.6));
    notes.push(note('The Lane: front doors of the tall houses', [-2.4, 32.0]));
  }
  if (L === 1) {
    plate = [...plate, ...loopArms, ...loopBridges];
    spaces.push(space('loop', 'skypark', [...loopArms, ...loopBridges], { name: 'The Loop', note: 'The residents’ raised walk round the court: four back stairs, two flights and a slide down; a fob door into the park wing', guard: true, planting: false }));
    for (const k of ['n', 'e', 's', 'w']) doors.push(door(`bl-${k}`, 'loop', { w: 1.0, at: mp(k)([3.5, 0]), glazed: true }));
    furniture.push(f('bench.park', 30.0, 17.5), f('bench.park', 62.0, 17.5), f('bench.park', 30.0, 77.9, { rot: 180 }), f('bench.park', 62.0, 77.9, { rot: 180 }), f('gate', mp('s')([2.9, -0.1])[0], mp('s')([2.9, -0.1])[1], { w: 1.2 }));
    notes.push(note('The Loop, 235 m round', [48.0, 18.6]), note('Slide down to the court', [70.0, 21.4]), note('Steps down', [21.6, 30.0]), note('Steps down', [74.4, 66.0]), note('Fob door: the Loop is the residents’', mp('s')([2.4, -1.8])));
  }
  // what can be seen from the kitchens
  const sinkOf = (label) => ({ unit: label, furniture: 'sink' });
  sightlines.push(
    sightline(sinkOf('A north, west end'), { site: 'northgarden' }, { name: `Level ${L}: the north lawn from a north-wing sink` }),
    sightline(sinkOf('A east, north end'), { site: 'court' }, { name: `Level ${L}: the green from an east-wing sink` }),
  );
  if (!upper) sightlines.push(sightline(sinkOf(tall ? 'D west, south end' : 'A west, south end'), { site: 'court' }, { name: `Level ${L}: the green from a west-wing sink` }));
  if (L === 3) {
    // the school's indoor yard: the den wood and the hill from the nearest kitchens, and from the residents' doors on the corner landings
    const nm = (slot) => PARKS[PARK_AT[L][slot]].name.replace(/^The /, '');
    sightlines.push(sightline(sinkOf('B east, south end'), 'pk-s1', { name: `Level ${L}: ${nm('s1')} from the nearest east-wing sink` }));
    if (!upper) sightlines.push(sightline(sinkOf('D west, south end'), 'pk-s2', { name: `Level ${L}: ${nm('s2')} from the nearest west-wing sink` }));
    sightlines.push(
      sightline(sp('s2')([0.6, 0.6]), 'pk-s2', { name: `Level ${L}: ${nm('s2')} from the residents’ door at the south-west landing` }),
      sightline(sp('s1')([0.6, 0.6]), 'pk-s1', { name: `Level ${L}: ${nm('s1')} from the residents’ door at the south-east landing` }),
    );
  }
  const hood = L <= 5 ? `The park wing on this level, open to the neighbourhood: ${{ 1: 'an archery range, a test kitchen and a crazy-golf course (long-tail venues)', 2: 'the park school, Reception to Year 3', 3: 'the park school’s indoor yard: the den wood and the hill and orchard', 4: 'the park school, Years 4 to 6, its library and music room', 5: 'the park school’s hall, and the science floor: a chemistry teaching lab, a children’s science lab, an aquarium room and a microscopy room' }[L]}. ` : L === 6 ? 'The park wing stops below this floor; its roof is the sand and water garden, the roof yard and the roof restaurant, all open to the neighbourhood. ' : 'Above the park wing: the south side is open to the sun. ';
  const west = lane ? 'West wing: the entry level of four two-storey homes, their front doors on the Lane. ' : upper ? 'West wing: the bedroom level of the two-storey homes, each with its own door to a landing. ' : 'West wing: two single-level homes. ';
  const roomsHere = KEYS.map((k) => { const s = CPLAN[k][L]; return s === 'void' ? null : s === 'store' ? 'a store' : specAt(k, L).name.toLowerCase(); }).filter(Boolean);
  return floor({
    id, name: `Level ${L}`, levels: L, height: 3.6, plate,
    access: 'residents', serves: 'building',
    description: `${hood}${west}North and east wings: four single-level homes, each with a front door on a corner landing and a back door on the back stair. Residents’ rooms on the corners of this level: ${roomsHere.join(', ') || 'none (the climbing rooms below rise through it)'}.`,
    units, spaces, doors, windows, furniture, notes, sightlines, states: VOTES[L] || [],
  });
}
const dwellings = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(dwelling);

// ================================================================ GROUND FLOOR
// Phase H5: the ground floor is the neighbourhood's, except the four residents' doors in the corners, the four gates, the back doors
// and the guest suites, which open only to the court. Open rooms take visitors from the street or the square, and their court doors
// are the residents' (a fob opens them from the court; from inside they are fire exits), so nobody from outside reaches the court.
const g = { spaces: [], doors: [], windows: [], furniture: [], notes: [], suites: [] };
const gadd = (x) => { for (const key of Object.keys(g)) if (x[key]) g[key].push(x[key]); };
for (const k of KEYS) gadd(cornerHouse(k, { spec: GROUND_ROOM[k], ground: true }));
for (const k of ['n', 'e', 'w']) gadd(midBand(k, { ground: true }));
gadd(southBand(0));
// ---- a gate beside each corner house: a residents' gate (fob) at the street end, child-height latched leaves at the court end
const GATE = { n1: 'nw', n2: 'ne', w1: 'sw', e2: 'se' };
for (const [slot, k] of Object.entries(GATE)) {
  const gate = `gate-${k}`, bikes = `bikes-${k}`, mudr = `mud-${k}`;
  gadd(inS(slot, {
    spaces: [
      space(gate, 'gallery', rect(0, 0, 5.2, C), { name: `${WORD[k]} gate`, note: 'Residents’ gate, street to court; 3.6 m clear for a fire engine', open: true }),
      space(bikes, 'bikestore', rect(5.2, 4.8, 5.2, 9.6), { name: 'Bike store', note: 'Its door is on the street' }),
      space(mudr, 'store', rect(5.2, 0, 5.2, 4.8), { name: 'Mud room and pram shed', note: 'Hose, boot racks, drying pegs' }),
    ],
    doors: [
      door(`ld-${k}`, gate, { kind: 'double', w: 1.8, at: [0, 7.2], into: gate, glazed: true }),
      door(gate, 'out', { kind: 'opening', w: 3.6, at: [2.6, 0] }), door(gate, 'out', { kind: 'opening', w: 3.6, at: [2.6, C] }),
      door(bikes, 'out', { kind: 'double', w: 1.8, at: [7.8, C], into: bikes }), door(mudr, gate, { w: 1.0, at: [5.2, 2.4], into: mudr }), door(mudr, bikes, { w: 1.0, at: [7.8, 4.8], into: bikes }),
    ],
    furniture: [
      f('gate', 0.8, 0.6, { w: 1.8 }), f('gate', 2.6, 0.6, { w: 1.8 }), f('gate', 0.8, 13.7, { w: 1.8 }), f('gate', 2.6, 13.7, { w: 1.8 }), f('bollard', 1.2, 12.9), f('bollard', 3.8, 12.9),
      array(f('bikerack', 5.45, 5.6), { ny: 3, dy: 2.8 }), f('bike.cargo', 9.3, 5.4), f('bike.cargo', 9.3, 8.4),
      f('bootbench', 6.6, 0.3, { w: 2.0 }), f('sink.utility', 9.65, 0.4, { rot: 90 }), f('pram.park', 5.4, 3.45, { w: 1.6 }), f('coats', 9.95, 1.5, { rot: 90, w: 1.6 }),
    ],
    notes: [note('Latched gate, 1.2 m high', [2.6, 1.6]), note('Residents’ gate: fob; fire service key', [2.6, 12.4])],
  }));
}
// ---- the nursery: one whole standard nursery of the services model (80 children, 1,500 m2 standard; drawn 1,395 m2, 0.93 x) in four
// houses round the sunny north-west of the court, each with a street door and a garden door onto the north lawn or the west edge, and
// the two north corner rooms (its front room and its kitchen). Under-twos in the baby house, twos in the toddler house, threes and fours
// in the big house, and the garden house for the messy, the outdoor and the quiet. Nothing hazardous stands beside it: the nearest
// workshop is the bike shop, across the west back door; the woodshop and the pottery are 14 m and more away, the chemistry lab four
// floors up in the park wing.
const NWC = 'Small pans and a basin at 50 cm, changing tables';
gadd(inS('n1', {
  spaces: [
    space('nursery', 'nursery', [rect(10.4, 0, 20.8, 9.6), rect(20.8, 9.6, 5.2, 4.8)], { name: 'Nursery: the baby house', note: 'Under-twos: crawling mats, low shelves, a garden door onto the north lawn behind its hedge', host: 'Baby-room teachers and the rota of parents and grandparents', occupancy: 24, ...NURSERY() }),
    space('nsleep', 'nursery', rect(10.4, 9.6, 5.2, 4.8), { name: 'Baby and sleep room', note: 'Cots in sight and hearing', sleep: true, occupancy: 8, buffer: 'Lined walls and a lobbied door; the bike store beyond is used at eight and at five.', ...NURSERY() }),
    space('nwc', 'toilets', rect(15.6, 9.6, 5.2, 4.8), { name: 'Small toilets and changing', note: 'Four small pans, two changing tables', zone: 'public' }),
    space('nvest', 'vestibule', rect(26.0, 9.6, 5.2, 4.8), { name: 'Nursery street door', note: 'Lobbied: coats, buggies, a second door', label: false, zone: 'public' }),
  ],
  doors: [
    door('nursery', 'out', { kind: 'double', w: 1.8, at: [15.0, 0], into: 'nursery', glazed: true }), door('nursery', 'out', { kind: 'double', w: 1.6, at: [26.0, 0], into: 'nursery', glazed: true }),
    door('nursery', 'nsleep', { w: 0.9, at: [13.0, 9.6], into: 'nsleep', glazed: true }), door('nursery', 'nwc', { kind: 'sliding', w: 0.9, at: [18.2, 9.6] }),
    door('nursery', 'nvest', { kind: 'double', w: 1.5, at: [28.6, 9.6], into: 'nursery' }), door('nvest', 'out', { kind: 'double', w: 1.5, at: [28.6, C], into: 'nvest' }),
  ],
  windows: [win('nursery', 'N', { w: 4.0, at: [19.6, 0] }), win('nursery', 'N', { w: 3.0, at: [29.2, 0] }), win('nursery', 'N', { w: 2.0, at: [12.2, 0] }), win('nursery', 'S', { w: 2.4, at: [23.4, C] }), win('nsleep', 'S', { w: 2.0 })],
  furniture: [
    array(f('cot', 10.8, 12.9), { nx: 3, dx: 1.6 }), f('rocker', 10.8, 9.9, { rot: 0 }),
    f('wc.row', 15.8, 12.7, { rot: 180, w: 3.6 }), f('nappy', 19.6, 9.8), f('nappy', 18.6, 9.8), f('basin', 15.8, 9.7),
    f('playmat', 11.2, 1.0), f('playmat', 11.2, 4.0), f('playhouse', 11.0, 7.2), f('toybox', 10.6, 6.2, { rot: 270 }), f('table.round', 15.4, 4.6), f('table.round', 19.6, 1.6), f('climber', 23.4, 4.6), f('den', 20.4, 6.8),
    f('beanbag', 28.6, 7.6), f('beanbag', 27.2, 7.4), f('easel', 29.6, 2.4), f('easel', 29.6, 3.8),
    f('counter', 21.0, 13.6, { rot: 180, w: 3.2 }), f('sink', 21.4, 13.6, { rot: 180 }), f('fridge', 24.6, 13.5, { rot: 180 }), f('table.cafe', 22.6, 10.0),
    f('coats', 26.2, 9.9, { rot: 270, w: 2.0 }), f('pram.park', 26.25, 12.9, { w: 1.4 }),
  ],
  notes: [note('EYFS: under-twos 3.5, twos 2.5, threes to fives 2.3 m² each', [20.0, 8.6])],
}));
gadd(inS('n2', {
  spaces: [
    space('ntod', 'nursery', rect(10.4, 0, 15.6, C), { name: 'Nursery: the toddler house', note: 'Twos: blocks, a slide, a sand tray, the garden door', host: 'Two teachers and the rota', occupancy: 24, ...NURSERY() }),
    space('nwc2', 'toilets', rect(26.0, 0, 5.2, 4.8), { name: 'Small toilets', note: NWC, zone: 'public' }),
    space('nnap', 'nursery', rect(26.0, 4.8, 5.2, 9.6), { name: 'Nap and story room', note: 'Mats after lunch, a story at three', occupancy: 12, sleep: true, buffer: 'A lined stud wall and a door with seals to the toddler house.', ...NURSERY() }),
  ],
  doors: [
    door('ntod', 'out', { kind: 'double', w: 1.6, at: [15.6, 0], into: 'ntod', glazed: true }), door('ntod', 'out', { kind: 'double', w: 1.6, at: [18.2, C], into: 'ntod', glazed: true }),
    door('ntod', 'nwc2', { kind: 'sliding', w: 0.9, at: [26.0, 2.4] }), door('ntod', 'nnap', { w: 0.9, at: [26.0, 8.4], into: 'nnap' }),
  ],
  windows: [win('ntod', 'N', { w: 3.0, at: [12.6, 0] }), win('ntod', 'N', { w: 3.0, at: [21.4, 0] }), win('ntod', 'S', { w: 3.0, at: [13.6, C] }), win('ntod', 'S', { w: 3.0, at: [22.6, C] }), win('nnap', 'S', { w: 2.4 }), win('nwc2', 'N', { w: 0.9, kind: 'high' })],
  furniture: [
    f('table.round', 11.4, 3.0), f('table.round', 11.4, 7.4), f('slide', 15.4, 4.6), f('sandpit', 17.6, 4.4, { w: 2.0, d: 2.0 }), f('playmat', 21.6, 3.0), f('den', 22.4, 6.6), f('toybox', 25.3, 9.0, { rot: 90 }),
    f('coats', 10.6, 10.6, { rot: 270, w: 1.8 }), f('pram.park', 20.4, 12.9, { w: 1.6 }), f('bookshelf', 14.4, 13.95, { rot: 180, w: 2.0 }),
    f('wc.row', 26.2, 0.2, { w: 2.7 }), f('basin', 30.72, 2.4, { rot: 90 }),
    f('mat', 26.6, 6.0, { rot: 90 }), f('mat', 26.6, 7.2, { rot: 90 }), f('mat', 26.6, 8.4, { rot: 90 }), f('armchair', 29.8, 12.6, { rot: 200 }), f('bookshelf', 26.1, 13.95, { rot: 180, w: 1.8 }),
  ],
}));
// ---- east wing, north half: the nursery's big house (threes and fours). Homes are above; their bedrooms are over the paint room end.
gadd(inS('e1', {
  spaces: [
    space('nbig', 'nursery', rect(0, 0, 20.8, C), { name: 'Nursery: the big house', note: 'Threes and fours: blocks, a real tool bench, a home corner, the court door to the kitchen beds', host: 'Three teachers and the rota', occupancy: 40, ...NURSERY() }),
    space('npaint', 'nursery', rect(20.8, 0, 5.2, C), { name: 'Paint and water room', note: 'Aprons on, floor drain, a sink at 60 cm', occupancy: 12, ...NURSERY() }),
    space('nwc3', 'toilets', rect(26.0, 0, 5.2, 4.8), { name: 'Small toilets', note: NWC, zone: 'public' }),
    space('nrest', 'nursery', rect(26.0, 4.8, 5.2, 9.6), { name: 'Rest room', note: 'Mats and a reading sofa', occupancy: 12, sleep: true, buffer: 'A lined stud wall and a door with seals to the paint room.', ...NURSERY() }),
  ],
  doors: [
    door('nbig', 'out', { kind: 'double', w: 1.6, at: [5.2, 0], into: 'nbig', glazed: true }), door('nbig', 'out', { kind: 'double', w: 1.8, at: [10.4, C], into: 'nbig', glazed: true }),
    door('nbig', 'npaint', { kind: 'opening', w: 2.4, at: [20.8, 7.2] }), door('npaint', 'out', { kind: 'double', w: 1.6, at: [23.4, 0], into: 'npaint', glazed: true }),
    door('npaint', 'nwc3', { kind: 'sliding', w: 0.9, at: [26.0, 2.4] }), door('npaint', 'nrest', { w: 0.9, at: [26.0, 9.6], into: 'nrest' }),
  ],
  windows: [win('nbig', 'N', { w: 3.0, at: [2.2, 0] }), win('nbig', 'N', { w: 4.0, at: [14.0, 0] }), win('nbig', 'S', { w: 3.0, at: [4.4, C] }), win('nbig', 'S', { w: 3.0, at: [16.6, C] }),
    win('npaint', 'S', { w: 3.0 }), win('nrest', 'S', { w: 2.4 }), win('nwc3', 'N', { w: 0.9, kind: 'high' })],
  furniture: [
    f('table.round', 1.0, 2.4), f('table.round', 1.0, 6.6), f('workbench', 7.0, 1.2, { w: 2.0 }), f('toolwall', 7.0, 0.15, { w: 2.0 }), f('playhouse', 4.4, 4.8), f('playmat', 7.2, 4.6), f('den', 10.0, 6.0), f('climber', 13.4, 2.4), f('toybox', 0.3, 10.0, { rot: 270 }),
    f('table.round', 15.2, 9.6), f('bookshelf', 18.4, 4.0, { rot: 90, w: 2.4 }), f('beanbag', 17.0, 6.8), f('coats', 0.15, 11.6, { rot: 270, w: 2.4 }), f('pram.park', 12.4, 12.9, { w: 2.4 }), f('bookshelf', 5.6, 13.95, { rot: 180, w: 2.4 }),
    f('water.play', 21.4, 1.8, { w: 4.0, d: 2.4 }), array(f('easel', 24.8, 4.6), { ny: 3, dy: 1.4 }), f('sink.utility', 25.2, 13.6, { rot: 180 }), f('table.cafe', 22.6, 10.6),
    f('wc.row', 26.2, 0.2, { w: 2.7 }), f('basin', 30.72, 2.4, { rot: 90 }), f('mat', 26.6, 6.0, { rot: 90 }), f('mat', 26.6, 7.2, { rot: 90 }), f('sofa.2', 29.9, 9.6, { rot: 90 }), f('bookshelf', 26.1, 13.95, { rot: 180, w: 1.8 }),
  ],
}));
// ---- east wing, south half: the guest suites (the residents'), behind their porch on the court
const guestSuite = (i) => {
  const x = 10.4 + 5.2 * i, id = `guest${i + 1}`;
  return {
    spaces: [
      space(id, 'guestsuite', [rect(x, 1.8, 5.2, 4.2), rect(x + 2.4, 6.0, 2.8, 2.4), rect(x, 8.4, 5.2, 6.0)], { name: `Guest suite ${i + 1}`, note: i === 0 ? 'Front door on the porch; a week or a month' : 'Step-free, level shower', occupancy: 2, accessible: true, access: 'residents', serves: 'building' }),
      space(`${id}b`, 'bath', rect(x, 6.0, 2.4, 2.4), { name: 'Shower', label: false, occupancy: 0, access: 'residents', serves: 'building' }),
    ],
    doors: [door('porch', id, { w: 1.0, at: [x + 1.0, 1.8], into: id }), door(id, `${id}b`, { kind: 'sliding', w: 0.9, at: [x + 2.4, 7.2] })],
    windows: [win(id, 'N', { w: 2.2, at: [x + 3.4, 1.8] }), win(id, 'S', { w: 2.6, at: [x + 2.6, C] })],
    furniture: [
      f('sofa.2', x + 0.3, 5.0, { rot: 180 }), f('table.cafe', x + 4.2, 2.2), f('counter', x + 2.2, 1.9, { w: 1.6 }),
      f('shower.level', x + 0.1, 6.1), f('wc', x + 1.7, 6.1), f('basin', x + 0.4, 7.85, { rot: 180 }),
      f('bed.queen', x + 1.8, C - 2.2, { rot: 180 }), f('bedside', x + 1.3, C - 0.6, { rot: 180 }), f('bedside', x + 3.45, C - 0.6, { rot: 180 }), f('wardrobe', x + 0.1, 8.6, { rot: 270 }), f('armchair', x + 4.1, 8.7), f('turn', x + 2.2, 9.6),
    ],
  };
};
gadd(inS('e2', {
  spaces: [space('porch', 'coveredwalk', rect(10.4, 0, 20.8, 1.8), { name: 'Guests’ porch', note: 'Four front doors and four benches on the residents’ court', open: true, label: false })],
  doors: [door('porch', 'out', { kind: 'opening', w: 3.0, at: [15.0, 0] }), door('porch', 'out', { kind: 'opening', w: 3.0, at: [26.0, 0] }), door('porch', 'bl-e', { w: 0.9, at: [SL, 0.9], into: 'bl-e' })],
  furniture: [array(f('bench', 13.2, 1.25, { rot: 180, w: 1.4 }), { nx: 4, dx: 5.2 })],
}));
for (let i = 0; i < 4; i++) gadd(inS('e2', guestSuite(i)));
// ---- west wing, north half: robots and plant, then the nursery's garden house
gadd(inS('w2', {
  spaces: [
    space('depot', 'robotdepot', rect(0, 0, 5.2, C), { name: 'Robot depot', note: 'Charging docks, spare parts, the parcel sort; its only doors are on the street' }),
    space('plant', 'plant', rect(5.2, 4.8, 5.2, 9.6), { name: 'Plant', note: 'Heat pumps, rainwater, batteries; more under the court' }),
    space('recycling', 'refuse', rect(5.2, 0, 5.2, 4.8), { name: 'Recycling', note: 'Sorted by robots, collected from the street' }),
    space('ngar', 'nursery', rect(10.4, 0, 15.6, C), { name: 'Nursery: the garden house', note: 'Wellies, mud kitchen, the potting bench; the door to the west edge of the court', host: 'The outdoor teacher', occupancy: 30, ...NURSERY() }),
    space('nwc4', 'toilets', rect(26.0, 0, 5.2, 4.8), { name: 'Small toilets', note: NWC, zone: 'public' }),
    space('nquiet', 'nursery', rect(26.0, 4.8, 5.2, 9.6), { name: 'Quiet room', note: 'The room for a child who has had enough', occupancy: 8, ...NURSERY() }),
  ],
  doors: [
    door('depot', 'out', { kind: 'double', w: 1.8, at: [2.6, C], into: 'depot' }), door('depot', 'recycling', { kind: 'sliding', w: 1.2, at: [5.2, 2.4] }), door('depot', 'plant', { kind: 'sliding', w: 1.2, at: [5.2, 9.0] }),
    door('plant', 'out', { kind: 'double', w: 1.6, at: [7.8, C], into: 'plant' }),
    door('ngar', 'out', { kind: 'double', w: 1.8, at: [15.6, C], into: 'ngar', glazed: true }), door('ngar', 'out', { kind: 'double', w: 1.8, at: [18.2, 0], into: 'ngar', glazed: true }),
    door('ngar', 'nwc4', { kind: 'sliding', w: 0.9, at: [26.0, 2.4] }), door('ngar', 'nquiet', { w: 0.9, at: [26.0, 8.4], into: 'nquiet' }),
  ],
  windows: [win('ngar', 'N', { w: 2.4, at: [12.4, 0] }), win('ngar', 'N', { w: 3.0, at: [23.0, 0] }), win('ngar', 'S', { w: 3.0, at: [21.6, C] }), win('nquiet', 'S', { w: 2.4 }), win('nwc4', 'N', { w: 0.9, kind: 'high' })],
  furniture: [
    array(f('robot.dock', 0.3, 0.6, { rot: 270 }), { ny: 8, dy: 1.3 }), array(f('robot', 1.4, 0.8), { ny: 4, dy: 2.6 }), f('shelves', 4.68, 5.6, { rot: 90, w: 3.0 }), f('rack.cargo', 2.2, 10.6),
    f('compost', 6.0, 0.6), f('compost', 7.4, 0.6), f('compost', 8.8, 0.6), f('shelves', 6.0, 4.28, { rot: 180, w: 3.0 }),
    f('raintank', 5.6, 5.4), f('raintank', 8.0, 5.4), f('raintank', 5.6, 8.0), f('raintank', 8.0, 8.0),
    f('bootbench', 10.6, 2.2, { rot: 270 }), f('coats', 10.55, 4.0, { rot: 270, w: 2.4 }), f('workbench', 12.0, 7.0, { w: 2.0 }), f('herbbed.high', 21.6, 2.2), f('growbed.seated', 23.4, 2.2), f('sandpit', 12.4, 2.0, { w: 2.4, d: 2.4 }),
    f('table.round', 15.6, 8.0), f('sink.utility', 20.2, 13.6, { rot: 180 }), f('pram.park', 11.0, 12.9, { w: 2.4 }), f('toybox', 24.8, 11.0, { rot: 90 }),
    f('wc.row', 26.2, 0.2, { w: 2.7 }), f('basin', 30.72, 2.4, { rot: 90 }), f('beanbag', 27.0, 6.0), f('armchair', 29.8, 12.6, { rot: 200 }), f('bookshelf', 26.1, 13.95, { rot: 180, w: 1.8 }),
  ],
}));
// ---- west wing, south half: the woodshop and the bike-building shop. Over them are the living floors of the tall houses (kitchens,
// tables, stores): no bedroom is directly above, so the woodshop (moderate hazard, a buffer-floor venue) may stand here.
gadd(inS('w1', {
  spaces: [
    space('woodshop', 'makerspace', rect(10.4, 0, 11.2, C), { name: 'Woodshop', note: 'Twenty-four bench places, a children’s bench at 60 cm; dust extraction interlocked with every machine; a robot breaks down the sheets at the panel saw', host: 'The woodshop steward; family Saturdays', occupancy: 24, ...LONG('woodshop', 24, { compartment: true }) }),
    space('bikeshop', 'makerspace', rect(21.6, 0, 9.6, C), { name: 'Bike-building shop', note: 'Twelve work stands: build your first bike from the parts bins, fix your own, borrow the tools', host: 'The Saturday repair crew', occupancy: 16, ...LONG('bike-workshop', 12) }),
  ],
  doors: [
    door('woodshop', 'out', { kind: 'double', w: 1.8, at: [16.0, C], into: 'woodshop' }), door('woodshop', 'out', { w: 1.0, at: [16.0, 0], into: 'woodshop', glazed: true }),
    door('bikeshop', 'out', { kind: 'double', w: 1.8, at: [26.4, C], into: 'bikeshop' }), door('bikeshop', 'out', { kind: 'double', w: 1.6, at: [26.4, 0], into: 'bikeshop', glazed: true }),
  ],
  windows: [win('woodshop', 'N', { w: 2.4, at: [12.6, 0] }), win('woodshop', 'N', { w: 2.4, at: [19.6, 0] }), win('woodshop', 'S', { w: 2.4, at: [12.6, C] }), win('woodshop', 'S', { w: 2.4, at: [19.6, C] }),
    win('bikeshop', 'N', { w: 2.4, at: [23.4, 0] }), win('bikeshop', 'N', { w: 1.8, at: [29.6, 0] }), win('bikeshop', 'S', { w: 2.4, at: [23.4, C] }), win('bikeshop', 'S', { w: 1.8, at: [29.6, C] })],
  furniture: [
    f('toolwall', 10.55, 1.0, { rot: 270, w: 4.0 }), f('shelves', 10.55, 9.4, { rot: 270, w: 3.6 }), array(f('workbench', 12.0, 2.4), { nx: 2, ny: 3, dx: 4.4, dy: 2.4 }), f('workbench', 12.0, 9.6, { w: 1.4, d: 0.6 }),
    f('tablesaw', 16.6, 9.4), f('lathe', 18.6, 12.0), f('robot', 14.0, 12.6), f('printer', 19.6, 1.0),
    array(f('bike', 22.2, 3.0), { nx: 4, dx: 1.2 }), array(f('bike', 22.2, 8.4), { nx: 4, dx: 1.2 }), f('workbench', 27.6, 3.4, { rot: 90, w: 2.0 }), f('toolwall', 30.95, 8.0, { rot: 90, w: 2.4 }), f('bikerack', 27.4, 11.0), f('shelves', 22.0, 13.9, { rot: 180, w: 3.0 }),
  ],
  notes: [note('Panel saw: the robot’s job', [16.6, 11.0]), note('Twelve stands', [24.6, 6.6])],
}));
// ---- south wing, under the park wing (no home above or below): the family bath house and the bowling alley
gadd(inS('s2', {
  spaces: [
    space('pool', 'pool', [rect(0, 0, 20.8, C), rect(20.8, 0, 10.4, 4.8)], { name: 'Family bath house: the learner pool', note: 'A warm 13 x 7 m pool with a ramp and steps, a sauna for the grown-ups; swimming lessons for the under-eights; forty-five bathers at once', host: 'Swimming teachers; a lifeguard whenever it is open', occupancy: 45, ...LONG('learner-pool', 45) }),
    space('changing', 'changing', rect(20.8, 4.8, 10.4, 7.2), { name: 'Changing', note: 'Family cubicles, a changing bench, showers: for the pool, the trampolines and the wall', occupancy: 16, ...LONG('learner-pool', 45) }),
    space('poolplant', 'plant', rect(20.8, 12.0, 10.4, 2.4), { name: 'Pool plant', note: 'Filters, heat, the chemical store; a robot door off the square hall' }),
  ],
  doors: [
    door('pool', 'out', { kind: 'double', w: 1.6, at: [4.0, 0], into: 'pool' }), door('changing', 'pool', { kind: 'double', w: 1.6, at: [26.0, 4.8], into: 'pool' }), door('changing', 'pool', { w: 1.0, at: [20.8, 7.2], into: 'pool' }),
    door('changing', 'bl-s', { w: 1.0, at: [SL, 8.7], into: 'changing' }), door('poolplant', 'hall-sq', { kind: 'sliding', w: 1.2, at: [28.6, C] }),
  ],
  windows: [win('pool', 'N', { w: 4.0, at: [10.0, 0] }), win('pool', 'N', { w: 4.0, at: [17.0, 0] }), win('pool', 'N', { w: 4.0, at: [26.0, 0] })],
  furniture: [
    f('pool', 3.6, 3.7, { w: 13.0, d: 7.0 }), f('pool.ramp', 3.8, 9.1, { rot: 270, w: 1.4, d: 6.0 }), f('pool.steps', 15.0, 3.9), f('hoist.pool', 17.0, 5.6, { rot: 90 }), array(f('lounger', 4.0, 12.0, { rot: 0 }), { nx: 4, dx: 1.4 }), f('bench.park', 12.0, 12.9, { rot: 180 }), f('bench.park', 8.0, 0.9), f('plant', 19.8, 13.4), f('shelves', 0.2, 1.0, { rot: 270, w: 2.4 }),
    f('sauna.tier', 28.4, 0.3, { rot: 90 }), f('sauna.stove', 27.4, 0.3), f('cubicle.partition', 27.0, 3.0, { w: 4.2 }), f('cubicle.partition', 27.0, 0.0, { rot: 90, w: 2.2 }), f('shower.level', 21.2, 0.3), f('bench', 22.8, 2.9, { rot: 180, w: 1.6 }),
    array(f('cubicle.partition', 21.0, 5.6), { nx: 3, dx: 1.6 }), f('lockers', 25.8, 11.45, { rot: 180, w: 2.4 }), f('bench.changing', 21.0, 11.15, { rot: 180, w: 1.6, d: 0.8 }), array(f('shower.level', 29.85, 4.9), { ny: 2, dy: 1.25 }), f('nappy', 28.2, 11.35, { rot: 180 }), f('lockers', 21.0, 8.4, { rot: 270, w: 2.4 }),
    f('raintank', 21.2, 12.3, { w: 1.8, d: 1.8 }), f('shelves', 25.0, 13.9, { rot: 180, w: 3.0 }),
  ],
  notes: [note('Learner pool 13 x 7 m (Sport England), 2 m of surround', [10.0, 2.6]), note('Sauna', [29.0, 3.8])],
}));
// the bowling alley: six lanes, the foul line at the park-stair end, pins and their robot setters at the corner end
const LANE = [1.5, 3.3, 5.1, 7.7, 9.5, 11.3];
gadd(inS('s1', {
  spaces: [
    space('bowling', 'hallroom', rect(0, 0, SL, C), { name: 'Bowling alley', note: 'Six lanes in pairs, bumpers for the small ones, ramps for the smallest; shoes at the desk', host: 'The alley keeper; robots set the pins', occupancy: 60, ...LONG('bowling', 6) }),
  ],
  doors: [
    door('bowling', 'out', { kind: 'double', w: 1.6, at: [28.0, 0], into: 'bowling', glazed: true }), door('bowling', 'bl-s', { w: 1.0, at: [SL, 9.0], into: 'bowling' }),
    door('bowling', 'hall-sq', { kind: 'double', w: 1.8, at: [28.6, C], into: 'bowling' }),
  ],
  windows: [win('bowling', 'N', { w: 1.4, at: [30.2, 0] })],
  furniture: [
    ...LANE.map((y) => f('path', 5.2, y, { w: 19.6, d: 1.06 })), ...LANE.map((y) => f('robot', 2.4, y + 0.25)), f('shelves', 0.15, 4.0, { rot: 270, w: 6.0 }),
    ...[2.4, 8.6].map((y) => f('sofa.3', 27.0, y, { rot: 270 })), f('table.coffee', 25.6, 3.0, { rot: 90 }), f('table.coffee', 25.6, 9.2, { rot: 90 }),
    f('bar.counter', 29.4, 11.4, { rot: 180, w: 1.6 }), f('lockers', 21.0, 13.85, { rot: 180 }), f('shelves', 29.2, 0.2, { w: 1.6 }),
  ],
  notes: [note('Six lanes, 18.3 m foul line to head pin', [15.0, 6.9]), note('Pinsetters: robots reset the pins', [2.6, 13.4]), note('Foul line', [24.6, 13.4])],
}));
// ---- the square front: a one-storey building the depth of a wing along the square, with nothing above it. Its roof steps up to 6.6 m
// over the black box (the lighting grid at 6.0 m) and to 7.2 m over the trampoline hall and the bouldering room; the level-1 rooms of
// the park wing behind it (the archery range, the test kitchen and the crazy golf) take their light from the court.
const SQ = RING, SQD = 14.4;
gadd({
  spaces: [
    space('blackbox', 'theatre', rect(C, SQ, 26.0, SQD), { name: 'Black-box theatre', note: '110 seats on two retractable banks, the floor free for the stage; the foyer and box office by the street door; the lighting grid at 6 m', host: 'The children’s theatre company; booked by schools and clubs', occupancy: 120, ...LONG('black-box', 110, { clearHeight: 6.0 }) }),
    space('hall-sq', 'lobby', [[40.4, SQ], [55.6, SQ], [55.6, SQ + SQD], [45.6, SQ + SQD], [45.6, SQ + SQD - 6.0], [40.4, SQ + SQD - 6.0]], { name: 'Square hall', note: 'The public door: to the park lift, the bowling alley, the bath house, the black box and the trampolines', zone: 'public' }),
    space('wc-sq', 'toilets', rect(40.4, SQ + SQD - 6.0, 5.2, 6.0), { name: 'Toilets', zone: 'public' }),
    space('tramp', 'ballcourt', rect(55.6, SQ, 12.0, SQD), { name: 'Trampoline hall', note: 'Twelve sunk trampolines in a padded grid; 6.6 m clear to the roof', host: 'Coaches; a spotter on every session', occupancy: 30, ...LONG('trampoline', 12, { clearHeight: 6.6 }) }),
    space('boulder', 'climbing', rect(67.6, SQ, 14.0, SQD), { name: 'Bouldering room', note: 'Thirty climbers on 4.5 m walls round three sides, the whole floor a crash mat; colours by grade, the small wall for the under-sixes', host: 'Route setters; the climbing club on Tuesdays', occupancy: 36, ...LONG('bouldering', 30, { clearHeight: 6.6 }) }),
  ],
  doors: [
    door('blackbox', 'out', { kind: 'double', w: 1.6, at: [C, SQ + 3.0], into: 'blackbox', glazed: true }), door('blackbox', 'hall-sq', { kind: 'double', w: 1.6, at: [40.4, SQ + 1.2], into: 'blackbox', glazed: true }),
    door('blackbox', 'out', { kind: 'double', w: 1.8, at: [30.0, SQ + SQD], into: 'blackbox' }),
    door('hall-sq', 'out', { kind: 'double', w: 2.4, at: [50.6, SQ + SQD], into: 'hall-sq', glazed: true }), door('hall-sq', 'bl-s', { kind: 'double', w: 1.8, at: [47.0, SQ], into: 'hall-sq', glazed: true }),
    door('hall-sq', 'wc-sq', { kind: 'sliding', w: 0.9, at: [43.0, SQ + SQD - 6.0] }), door('hall-sq', 'tramp', { kind: 'double', w: 1.8, at: [55.6, SQ + 7.2], into: 'hall-sq', glazed: true }),
    door('tramp', 'out', { kind: 'double', w: 1.8, at: [61.6, SQ + SQD], into: 'tramp', glazed: true }), door('tramp', 'boulder', { kind: 'double', w: 1.6, at: [67.6, SQ + 11.4], into: 'boulder', glazed: true }),
    door('boulder', 'out', { kind: 'double', w: 1.8, at: [74.6, SQ + SQD], into: 'boulder', glazed: true }), door('boulder', 'out', { kind: 'double', w: 1.6, at: [FAR, SQ + 11.6], into: 'boulder' }),
  ],
  windows: [win('blackbox', 'W', { w: 2.0, at: [C, SQ + 0.9 + 0.1] }), win('blackbox', 'S', { w: 3.0, at: [17.6, SQ + SQD] }), win('hall-sq', 'S', { w: 3.6, at: [53.0, SQ + SQD] }), win('tramp', 'S', { w: 4.0, at: [58.4, SQ + SQD] }), win('tramp', 'S', { w: 2.4, at: [65.4, SQ + SQD] }), win('boulder', 'S', { w: 2.4, at: [78.6, SQ + SQD] })],
  furniture: [
    // black box: the foyer by the west door, two seating banks facing the open floor, the curtain line and the dock doors
    f('reception', C + 0.8, SQ + 6.0, { rot: 90 }), f('coats', C + 0.15, SQ + 9.6, { rot: 270, w: 2.4 }), f('sofa.3', C + 2.6, SQ + 12.9, { rot: 180 }),
    f('seats.bank', C + 5.2, SQ + 0.4, { w: 8.0, d: 5.0 }), f('seats.bank', C + 5.2, SQ + 9.0, { rot: 180, w: 8.0, d: 5.0 }), f('stage', C + 14.0, SQ + 3.6, { w: 8.0, d: 7.2 }), f('screen', 40.0, SQ + 2.6, { rot: 90, w: 11.4 }), f('set.flat', 36.8, SQ + 0.4), f('set.door', 37.0, SQ + 13.9),
    f('bench', 41.0, SQ + 1.6, { rot: 270, w: 1.6 }), f('pram.park', 50.6, SQ + 4.6, { w: 2.4 }), f('mailboxes', 55.15, SQ + 2.0, { rot: 90, w: 2.4 }), f('bikerack', 47.0, SQ + 9.4),
    f('wc.accessible', 40.5, SQ + SQD - 2.3), f('wc.row', 43.7, SQ + SQD - 1.7, { rot: 180, w: 1.8 }),
    // trampolines: three by four, sunk in a padded grid; the spotters' bench by the door
    ...[0, 1, 2, 3].flatMap((j) => [0, 1, 2].map((i) => f('trampoline', 57.4 + 3.1 * i, SQ + 0.7 + 3.3 * j, { w: 2.2, d: 2.9 }))), f('bench', 56.0, SQ + 8.4, { rot: 90, w: 1.4 }), f('lockers', 56.0, SQ + 11.0, { rot: 270 }),
    // bouldering: walls on three sides, a crash mat over the floor
    f('climbing.wall', 67.8, SQ + 0.1, { w: 6.0 }), f('climbing.wall', 74.0, SQ + 0.1, { w: 7.4 }), f('climbing.wall', 80.4, SQ + 1.4, { rot: 90, w: 8.0 }), f('climbing.wall', 68.0, SQ + 13.2, { rot: 180, w: 4.4 }),
    f('playmat', 68.4, SQ + 1.6, { w: 11.6, d: 9.4 }), f('bench', 72.0, SQ + 11.6, { w: 1.6 }), f('shelves', 77.4, SQ + 13.95, { rot: 180, w: 1.6 }),
  ],
  notes: [note('The square', [48.0, SQ + SQD + 3.0]), note('Park door: lift and stair to the park wing', [48.0, SQ + 2.4]), note('Stage floor', [C + 18.0, SQ + 7.2]), note('Foyer and box office', [C + 2.2, SQ + 4.0])],
});
g.notes.push(
  note('Nursery garden (behind the hedge)', [34.0, 19.0]), note('Stream and beach, in the sun', [50.0, 29.6]), note('The green', [48.0, 45.0]), note('The hill, 3 m', [27.0, 57.0]), note('Den wood: real ground, real mud', [62.0, 70.0]),
  note('Feast terrace', [64.0, 78.4]), note('Fire path and wheels loop, 3.7 m', [48.0, 24.6]), note('Picnic tables', [18.6, 40.0]), note('The Loop passes overhead here, 4.5 m up', [48.0, 21.2]), note('Guests’ porch', [79.0, 60.0]), note('Robots and deliveries: street side only', [-2.0, 20.0]),
  note('The court is the residents’: gates and court doors open by fob', [48.0, 52.0]),
);
const groundPlate = [...ringPlate, rect(C, SQ, 2 * (FAR - 48) + 0, SQD)];
const ground = floor({
  id: 'ground', name: 'Ground floor, court and the square front', levels: 0, height: 4.5, plate: groundPlate,
  description: 'The neighbourhood’s floor. The nursery in four houses round the sunny north-west of the court, with its front room and kitchen in the two north corners; a woodshop and a bike-building shop on the west; a pottery and a bakery school in the south corners; the bowling alley and the family bath house under the park wing; and on the square front, under roofs that step up because nothing stands above them, a black-box theatre, a trampoline hall and a bouldering room. Each has its own street or square door. The residents keep four corner doors, four gates and three back doors (a fob opens them), the court itself and four guest suites behind a porch on it. The robots’ depot and every service door are on the street; no robot crosses the court by day.',
  acoustic: 'A 450 mm transfer slab with a floating floor above and an isolated ceiling below separates the ground-floor rooms from the homes over them. The loudest rooms (the bowling alley, the bath house) are under the park wing, where no one lives; the trampolines, the bouldering wall and the black box are under the square front’s own roof; the woodshop and the bike shop are under the living floors of the tall houses (kitchens, tables, stores), never under a bedroom; the two hot rooms (pottery kilns, bakery ovens) are under the residents’ libraries in the corners.',
  spaces: g.spaces, doors: g.doors, windows: g.windows, furniture: g.furniture, notes: g.notes,
  sightlines: [
    sightline({ furniture: 'table.round', room: 'ngar' }, { site: 'court' }, { name: 'Ground: the green from the garden house’s table', require: false }),
    sightline({ furniture: 'table.round', room: 'nursery' }, { site: 'northgarden' }, { name: 'Ground: the nursery garden from the nursery tables' }),
  ],
});

// ================================================================ ROOF (level 10)
const roofParts = { spaces: [], doors: [], windows: [], furniture: [] };
for (const k of KEYS) { const c = cornerRoof(k); for (const key of Object.keys(roofParts)) roofParts[key].push(c[key]); }
const roof = floor({
  id: 'roof', name: 'Roof: allotments, meadow, glasshouse', levels: 10, height: 3.2, roof: true, plate: uPlate, access: 'residents', serves: 'building',
  description: 'The residents’ roof. Family allotments and a glasshouse on the north wing, in full sun; the sky studio and a meadow with bees on the east; the solar roof and rain tanks on the west. Every edge a child can reach has a glass guard 1.8 m high behind a metre of planting.',
  spaces: [
    ...roofParts.spaces,
    space('allotw', 'roofgarden', [rect(C, 0, 20.8, C), rect(C + 20.8, 3.4, 10.4, C - 3.4)], { name: 'Allotments, west', note: 'One bed a household, in full sun; glass guard 1.8 m high', sunny: true, guard: true, planting: false }),
    space('glasshouse', 'growing', rect(C + 20.8, 0, 10.4, 3.4), { name: 'Glasshouse and seed room', note: 'Tomatoes in March; the seed swap in February', host: 'The growers', occupancy: 4 }),
    space('allot', 'roofgarden', [rect(M1, 0, SL, C), rect(M0, 0, MB, 8.4), rect(M0 + 2.8, 8.4, 2.0, 6.0)], { name: 'Allotments, east', note: 'Herbs, beans, a long table under the vine; glass guard 1.8 m high', sunny: true, guard: true, planting: false }),
    space('skyroom', 'lounge', rect(FAR, C, C, 6.0), { name: 'Sky studio', note: 'Yoga at seven, telescope nights; nobody underneath but a kitchen', host: 'Booked on the door', occupancy: 16, use: 'studio' }),
    space('studiostore', 'store', rect(FAR + 11.4, C + 6.0, 3.0, 3.0), { name: 'Mat store', label: false }),
    space('meadow', 'roofgarden', [rect(FAR, C + 6.0, 11.4, 3.0), rect(FAR, C + 9.0, C, 6.6), rect(FAR, 30.0, C, 15.6), rect(FAR, M1, C, SL), rect(FAR + 6.0, M0, 8.4, MB), rect(FAR, M0 + 2.8, 6.0, 2.0)], { name: 'Roof meadow', note: 'Uncut till August; bees at the far end; glass guard 1.8 m high', guard: true }),
    space('pvw', 'pv', [rect(0, C, C, SL), rect(0, M1, C, SL), rect(0, M0, 8.4, MB), rect(8.4, M0 + 2.8, 6.0, 2.0)], { name: 'Solar roof and rain tanks', planting: false }),
  ],
  doors: [...roofParts.doors, door('allotw', 'glasshouse', { kind: 'double', w: 1.6, at: [C + 26.0, 3.4], glazed: true }), door('allot', 'glasshouse', { kind: 'glazed', w: 1.6, at: [M0, 1.7] }), door('allot', 'sm-n', { w: 1.0, at: [M0 + 2.8, 11.4] }), door('meadow', 'sm-e', { w: 1.0, at: [FAR + 3.0, M0 + 2.8] }), door('pvw', 'sm-w', { w: 1.0, at: [11.4, M0 + 2.8] }),
    door('rt-ne', 'skyroom', { kind: 'double', w: 1.6, at: [88.8, C], glazed: true }), door('skyroom', 'meadow', { kind: 'double', w: 1.6, at: [88.8, C + 6.0], glazed: true }), door('skyroom', 'studiostore', { kind: 'sliding', w: 0.9, at: [FAR + 12.9, C + 6.0] }), door('rt-nw', 'allotw', { kind: 'opening', w: 1.6, at: [C, 7.2] }), door('rt-ne', 'allot', { kind: 'opening', w: 1.6, at: [FAR, 7.2] })],
  windows: [win('glasshouse', 'N', { full: true }), win('skyroom', 'E', { full: true }), win('skyroom', 'W', { full: true })],
  furniture: [
    ...roofParts.furniture,
    array(f('growbed.standing', 16.0, 2.2), { nx: 6, ny: 2, dx: 3.0, dy: 4.6 }), array(f('herbbed', 52.0, 2.2), { nx: 9, ny: 2, dx: 3.0, dy: 4.8 }), f('compost', 16.0, 12.4), f('compost', 17.4, 12.4), f('raintank', 20.0, 11.8), f('table.long', 26.0, 11.6), f('bench.park', 60.0, 12.6, { rot: 180 }), f('pergola', 68.0, 9.4, { w: 6.0, d: 4.0 }), f('table.long', 69.2, 10.4),
    array(f('growbed.seated', 36.6, 5.6), { nx: 3, dx: 2.8 }), f('sink.utility', 35.4, 0.2), f('workbench', 40.0, 0.2, { w: 2.4 }), f('shelves', 36.2, 2.85, { rot: 180, w: 2.4 }),
    f('table.shared', 84.0, 15.2, { w: 4.0, d: 1.9 }), array(f('mat', 90.0, 15.8), { nx: 3, dx: 1.1 }), f('stove', 82.0, 19.6, { rot: 270 }),
    f('beehive', 88.0, 78.0), f('beehive', 89.0, 78.0), f('beehive', 90.0, 78.0), f('tree.small', 86.0, 24.0), f('tree.small', 86.0, 34.0), f('tree.small', 90.0, 40.0), f('tree.small', 85.0, 62.0), f('bench.park', 82.4, 36.0, { rot: 270 }), f('bench.park', 82.4, 66.0, { rot: 270 }), f('lounger', 88.0, 54.0), f('lounger', 89.4, 54.0),
    array(f('pv', 1.6, 16.0), { nx: 8, ny: 11, dx: 1.5, dy: 2.5 }), array(f('pv', 1.6, 52.0), { nx: 8, ny: 8, dx: 1.5, dy: 2.5 }), array(f('raintank', 1.6, 73.0), { nx: 4, ny: 3, dx: 2.8, dy: 2.6 }),
  ],
  notes: [note('Rain to the tanks, tanks to the parks and the allotments', [7.0, 71.6]), note('Guard set back behind planting on every edge', [48.0, 13.6])],
});

// ================================================================ THE COURT (real ground, the residents')
const court = [
  // the sunny north third: nursery garden behind its hedge, the stream and its beach, cafe tables
  array(f('hedge', 25.2, 22.6), { nx: 8, dx: 2.6 }), f('sandpit', 26.0, 15.6), f('playhouse', 30.4, 15.8), f('swing', 34.0, 15.6), f('water.play', 38.6, 15.8, { w: 3.0, d: 2.4 }), f('bench.park', 42.6, 21.6, { rot: 180 }), f('gate', 46.2, 22.6, { w: 1.2 }),
  f('hopscotch', 56.0, 15.6), f('hopscotch', 57.6, 15.6), f('table.long', 60.6, 15.6), f('pingpong', 66.6, 15.4), f('tree', 70.6, 16.6), f('bench.park', 62.0, 20.4, { rot: 180 }),
  f('pool', 36.0, 27.6, { w: 22.0, d: 2.4 }), f('fountain', 58.6, 27.8), f('sandpit', 40.0, 30.6, { w: 10.0, d: 4.6 }), f('bench.park', 52.6, 32.0), f('bench.park', 36.6, 33.4, { rot: 180 }), f('tree.small', 62.6, 31.4),
  array(f('table.cafe', 15.4, 36.0), { nx: 2, ny: 3, dx: 1.7, dy: 2.4 }), f('tree.small', 19.4, 43.0),
  // the fire path is also the wheels loop: 3.7 m wide, one way, round the green
  f('path', 22.4, 24.6, { w: 51.2, d: 3.7 }), f('path', 22.4, 68.9, { w: 51.2, d: 3.7 }), f('path', 22.4, 28.3, { w: 3.7, d: 40.6 }), f('path', 69.9, 28.3, { w: 3.7, d: 40.6 }),
  // the green and its trees
  f('lawn', 30.0, 37.4, { w: 36.0, d: 14.0 }), f('tree', 27.6, 36.6), f('tree', 65.0, 36.6), f('bench.park', 47.0, 36.4), f('bench.park', 47.0, 51.4, { rot: 180 }), f('goal', 30.4, 42.6, { rot: 270 }), f('goal', 64.6, 42.6, { rot: 90 }),
  // the shadier south third: the hill, the den wood, the feast terrace
  f('hill', 27.0, 53.6, { w: 12.0, d: 12.0 }), f('slide', 31.6, 55.0, { w: 1.2, d: 5.0 }), f('climber', 40.6, 56.6), f('seesaw', 44.6, 60.6),
  array(f('tree', 50.0, 53.6), { nx: 4, ny: 3, dx: 4.8, dy: 4.6 }), f('den', 52.6, 56.6), f('den', 58.0, 60.6), f('den', 63.4, 56.4), f('firepit', 56.6, 64.6), f('bench', 55.0, 66.4, { w: 1.4 }), f('playhouse', 66.0, 63.6),
  f('pergola', 56.0, 73.6, { w: 10.4, d: 4.4 }), array(f('table.long', 56.6, 74.2), { nx: 2, dx: 5.0 }), f('firepit', 70.6, 73.6),
  // the two flights and the slide down from the Loop
  f('stair.flight', 20.2, 28.0), f('stair.flight', 74.8, 64.0), f('slide', 68.6, 20.0, { w: 1.4, d: 5.6 }),
  // kitchen beds by the workshop, benches at the gates and by the toilets
  array(f('herbbed', 76.4, 26.0), { nx: 2, ny: 2, dx: 1.8, dy: 3.0 }), f('bench.park', 20.6, 15.0), f('bench.park', 74.0, 15.0), f('bench.park', 16.0, 72.0, { rot: 270 }), f('bench.park', 79.4, 72.0, { rot: 90 }), f('tree', 16.6, 60.6), f('tree', 76.0, 44.6), f('tree.small', 22.6, 72.6),
  // street side: bollards at the robot depot and cargo racks
  f('rack.cargo', -3.4, 16.0), f('bollard', -0.8, 15.0), f('bollard', -0.8, 28.0),
  // the square, south of the square front: trees, benches, a fountain, cargo racks, drop bollards
  array(f('tree', 18.0, 113.4), { nx: 5, dx: 14.0 }), array(f('bench.park', 22.0, 113.6), { nx: 4, dx: 14.0 }), f('fountain', 47.0, 114.6), f('rack.cargo', 30.0, 117.4), f('rack.cargo', 62.0, 117.4), array(f('bollard', 14.0, 120.0), { nx: 8, dx: 10.0 }),
];

// ================================================================ ROUTES (days in the life), every leg through a drawn door
const A1 = sp('n1'), A2 = sp('n2'), E1 = sp('e1'), E2 = sp('e2'), NW = cp('nw'), NE = cp('ne'), SE = cp('se'), SW = cp('sw'), MN = mp('n'), MS = mp('s'), MW = mp('w');
const S1 = sp('s1'), S2 = sp('s2'), W1 = sp('w1'), W2 = sp('w2');
const routes = [
  route('saturday', 'A six-year-old’s Saturday', [
    stop(A1([8.4, 3.0]), 'Level 3, north wing. Pancakes at the island; from the stool she can see who is already out in the court', { floor: 'L3', time: '08:10' }),
    stop(A1([30.6, 7.2]), 'Out of the back door: the back stair is the children’s stair', { floor: 'L3', time: '08:35', via: [A1([9.8, 6.6]), A1([10.4, 10.4]), A1([12.6, 7.4]), A1([15.6, 7.2])] }),
    stop(MN([3.8, 3.0]), 'Two floors down, past the window on the court', { floor: 'L3', time: '08:36', via: [MN([1.4, 7.2]), MN([3.8, 6.6])] }),
    stop(MN([3.8, 1.0]), 'Level 1: the glass door onto the Loop', { floor: 'L1', time: '08:38', via: [MN([3.8, 3.0])] }),
    stop([18.6, 48.0], 'Half way round the Loop on her scooter, over the heads of the court', { floor: 'L1', time: '08:41', via: [MN([3.8, -1.8]), [48.0, 18.6], [18.6, 18.6]] }),
    stop(S2([27.0, 7.2]), 'Her fob opens the Loop door into the park wing; along the promenade to the archery range: junior archery at nine, and Noor from the next block is already at the waiting line', { floor: 'L1', time: '08:45', via: [[18.6, 77.4], [47.0, 77.4], MS([3.5, -1.8]), MS([3.5, 0.9]), MS([0, 0.9]), S2([26.0, 0.9]), S2([26.0, 1.8])] }),
    stop(MS([3.4, 4.8]), 'Up the park stair with the others', { floor: 'L1', time: '10:00', via: [S2([26.0, 1.8]), S2([26.0, 0.9]), MS([0.4, 0.9]), MS([3.8, 1.2])] }),
    stop(S1([12.4, 7.0]), 'Level 5: Saturday science club in the children’s science lab. Magnets, and a periscope made of milk cartons', { floor: 'L5', time: '10:04', via: [MS([3.4, 4.8]), MS([3.8, 1.2]), MS([4.8, 0.9]), S1([12.4, 0.9]), S1([12.4, 1.8])] }),
    stop(SW([13.2, 10.5]), 'Along both promenades to the residents’ door at the south-west corner, and the lift down with a bigger girl from her stair', { floor: 'L5', time: '11:20', via: [S1([12.4, 1.8]), S1([12.4, 0.9]), MS([4.8, 0.9]), MS([0, 0.9]), S2([0.9, 0.9]), S2([0, 0.9]), SW([13.2, 13.2])] }),
    stop(SW([13.2, 7.2]), 'Ground: out of the lift, through the residents’ lobby', { floor: 'ground', time: '11:22', via: [SW([13.2, 10.5]), SW([13.2, 13.2]), SW([7.2, 13.2])] }),
    stop([33.0, 59.0], 'Through the gate with the latch she can just reach: king of the hill', { floor: 'ground', time: '11:25', via: [SW([7.2, 13.2]), SW([7.2, 14.4]), sp('w1')([2.6, 7.2]), sp('w1')([2.6, 0]), [20.0, 70.0]] }),
    stop([45.0, 32.6], 'Dam the stream at the beach until lunch', { floor: 'ground', time: '11:50', via: [[36.0, 50.0]] }),
    stop(S1([28.0, 5.8]), 'A birthday at the bowling alley, bumpers up: in by its court door, which her fob opens', { floor: 'ground', time: '12:40', via: [[60.0, 50.0], [69.6, 76.0], S1([28.0, -1.0]), S1([28.0, 0])] }),
    stop(MW([1.6, 10.6]), 'The court toilets are by the west back door', { floor: 'ground', time: '13:20', via: [S1([28.0, 0]), S1([28.0, -1.4]), [40.0, 72.0], [20.0, 52.0], MW([3.8, -1.4]), MW([3.8, 0]), MW([3.8, 8.0]), MW([1.7, 8.4])] }),
    stop([48.0, 44.0], 'Football on the green, mixed ages, until the lamps come on', { floor: 'ground', time: '14:00', via: [MW([1.7, 8.4]), MW([3.8, 8.0]), MW([3.8, 0]), [24.0, 44.0]] }),
    stop(W1([16.0, 5.0]), 'Her dad is in the woodshop, building a go-kart with the Saturday crew; in by its court door', { floor: 'ground', time: '16:30', via: [[24.0, 44.0], W1([16.0, -1.0]), W1([16.0, 0])] }),
    stop(NW([13.2, 10.5]), 'Hose the boots in the mud room, then the lift home', { floor: 'ground', time: '17:10', via: [W1([16.0, 0]), W1([16.0, -1.0]), [17.0, 30.0], A1([2.6, -1.0]), A1([2.6, 2.4]), A1([5.2, 2.4]), A1([6.6, 2.4]), A1([5.2, 2.4]), A1([2.6, 7.2]), A1([0, 7.2])] }),
  ]),
  route('schoolrun', 'A parent’s school morning, with a pushchair and the shopping', [
    stop(E1([6.4, 3.4]), 'Level 4, east wing. Lunchboxes at the counter, one eye on the court', { floor: 'L4', time: '07:40' }),
    stop(E1([2.6, 7.2]), 'Baby into the pushchair in the entry; the door is a metre wide', { floor: 'L4', time: '08:00', via: [E1([6.6, 5.8]), E1([6.4, 7.2]), E1([5.2, 7.2])] }),
    stop(NE([13.2, 10.5]), 'Along the landing to the lift; it takes a pushchair and a bike', { floor: 'L4', time: '08:02', via: [E1([0, 7.2]), NE([7.2, 13.2]), NE([13.2, 13.2])] }),
    stop(A2([2.6, 7.2]), 'Ground: out of the lift, through the residents’ lobby and into the gate', { floor: 'ground', time: '08:04', via: [NE([13.2, 10.5]), NE([13.2, 7.2]), NE([14.4, 7.2])] }),
    stop(A2([15.6, 0.6]), 'Latch the gate behind them. The three-year-old runs ahead to the nursery’s garden door: there is no kerb to stop at', { floor: 'ground', time: '08:07', via: [A2([2.6, 0]), A2([2.6, -1.6]), A2([15.6, -1.6]), A2([15.6, 0])] }),
    stop(MS([3.8, 2.0]), 'Across the court with the seven-year-old to the park wing; the park door’s court side opens to the fob', { floor: 'ground', time: '08:15', via: [A2([15.6, -1.6]), [70.0, 30.0], [60.0, 62.0], MS([3.8, -1.0]), MS([3.8, 0])] }),
    stop(MS([1.2, 9.4]), 'Through the park door to the park lift: the same lift the neighbours’ children come up from the square', { floor: 'ground', time: '08:17', via: [MS([3.8, 8.7])] }),
    stop(S1([20.0, 7.0]), 'Level 2: Year 2 at the park school. Her coat on her peg; a wave through the glass', { floor: 'L2', time: '08:20', via: [MS([1.2, 10.2]), MS([1.2, 9.0]), MS([4.8, 9.0]), S1([31.2, 9.0]), S1([28.0, 8.4])] }),
    stop(MS([1.2, 11.6]), 'Down again, out through the square hall', { floor: 'ground', time: '08:25', via: [MS([1.2, 10.2]), MS([1.2, 9.0]), MS([3.6, 9.0]), MS([3.6, 13.6]), MS([1.2, 13.8])] }),
    stop([50.6, 112.0], 'Onto the square. Market, and back by ten', { floor: 'ground', time: '08:27', via: [MS([1.4, 14.4]), [47.0, 98.0], [50.6, 104.0], [50.6, 110.4]] }),
    stop(NE([13.2, 10.5]), 'Back with the shopping in the pushchair basket: north-east residents’ door, lift', { floor: 'ground', time: '09:50', via: [NE([13.2, -1.0]), NE([13.2, 0])] }),
    stop(E1([3.6, 1.8]), 'Home: door, six steps, pantry. Nothing was carried up a stair or across a road', { floor: 'L4', time: '09:55', via: [NE([13.2, 10.5]), NE([13.2, 13.2]), NE([7.2, 13.2]), E1([0, 7.2]), E1([4.0, 7.2]), E1([6.0, 6.6]), E1([6.0, 0.7]), E1([5.2, 0.7])] }),
  ]),
  route('visitor', 'Maya, seven, from across the square: school and a swim', [
    stop([50.6, 118.0], 'Across the square with her grandfather; he will be back at half past three', { floor: 'ground', time: '08:35' }),
    stop(MS([1.2, 11.6]), 'In at the square hall’s glass doors, past the black box’s posters, to the park lift', { floor: 'ground', time: '08:37', via: [[50.6, 110.4], [50.6, 102.0], [47.0, 97.0], MS([1.4, 14.4]), MS([1.2, 13.6])] }),
    stop(S1([20.0, 7.0]), 'Level 2: Year 2 at the park school. Thirty in her class base; the promenade glass looks at the court she is not allowed in', { floor: 'L2', time: '08:39', via: [MS([1.2, 10.2]), MS([1.2, 9.0]), MS([4.8, 9.0]), S1([31.2, 9.0]), S1([28.0, 8.4])] }),
    stop(S2([17.6, 9.6]), 'Break: one floor up by the park stair to the den wood, the school’s indoor yard', { floor: 'L3', time: '10:30', via: [MS([3.8, 4.8]), MS([3.8, 7.8]), MS([2.4, 9.0]), MS([0, 9.0]), S2([28.0, 9.0])] }),
    stop(S2([16.0, 6.0]), 'Lunch in the school hall on level 5, then PE on the mats', { floor: 'L5', time: '12:00', via: [MS([1.2, 10.2]), MS([1.2, 9.0]), MS([0, 9.0]), S2([28.0, 9.0])] }),
    stop(S2([10.0, 6.0]), 'After school: a swimming lesson in the bath house’s learner pool. Down in the park lift, through the park door to the changing room', { floor: 'ground', time: '15:30', via: [MS([1.2, 10.2]), MS([1.2, 9.0]), MS([0, 8.7]), S2([26.0, 8.7]), S2([26.0, 4.8]), S2([20.0, 3.0])] }),
    stop([50.6, 118.0], 'Out the way she came. She never passed a front door, a residents’ landing or the court', { floor: 'ground', time: '16:30', via: [S2([26.0, 4.8]), S2([30.0, 8.7]), MS([1.2, 9.0]), MS([3.6, 12.0]), MS([1.4, 14.0]), [47.0, 97.0], [50.6, 104.0], [50.6, 110.4]] }),
  ]),
  route('alone', 'A nine-year-old goes to a friend’s, three floors up, alone', [
    stop(A2([8.4, 10.6]), 'Level 2, north wing, east end: "I’m going to Tomas’s." Nobody gets up', { floor: 'L2', time: '15:40' }),
    stop(A2([30.6, 7.2]), 'Out of the back door at the end of the gallery', { floor: 'L2', time: '15:41', via: [A2([9.8, 8.0]), A2([10.4, 10.4]), A2([12.6, 7.4]), A2([15.6, 7.2])] }),
    stop(MN([3.8, 3.0]), 'The back stair: three floors up, a window on the court at every landing', { floor: 'L2', time: '15:42', via: [MN([3.4, 7.2]), MN([3.8, 6.4])] }),
    stop(MN([1.0, 7.2]), 'Level 5: Tomas lives on the other side of this landing', { floor: 'L5', time: '15:44', via: [MN([3.8, 3.0]), MN([3.8, 6.4])] }),
    stop(A1([9.0, 4.4]), 'In at the back door, down the gallery. Tomas’s mother looks up from the island and texts: "He’s here"', { floor: 'L5', time: '15:45', via: [A1([31.2, 7.2]), A1([15.6, 7.2]), A1([12.6, 7.4]), A1([10.4, 10.4]), A1([9.8, 6.6])] }),
    stop(MN([3.6, 6.6]), 'Later, the two of them on the bench at the back landing window, swapping cards', { floor: 'L5', time: '16:30', via: [A1([9.8, 6.6]), A1([10.4, 10.4]), A1([12.6, 7.4]), A1([15.6, 7.2]), A1([31.2, 7.2]), MN([2.4, 7.2])] }),
  ]),
  route('teen', 'A fifteen-year-old’s Friday night', [
    stop(E2([23.0, 3.0]), 'Level 7, east wing: her own room, with the hide she has outgrown', { floor: 'L7', time: '18:30' }),
    stop(SE([13.2, 10.5]), 'Out of the front door, lift down two floors', { floor: 'L7', time: '18:35', via: [E2([21.8, 5.6]), E2([21.8, 7.2]), E2([15.6, 7.2]), E2([12.6, 7.4]), E2([10.4, 10.4]), E2([9.6, 7.4]), E2([5.2, 7.2]), E2([0, 7.2]), SE([7.2, 13.2]), SE([13.2, 13.2])] }),
    stop(S1([4.2, 6.0]), 'Level 5: through the residents’ door at the corner into the chemistry lab. Friday lab club: a dozen of them, half from other blocks, the fume cupboards humming', { floor: 'L5', time: '18:37', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), S1([0, 0.9]), S1([4.2, 0.9]), S1([4.2, 1.8])] }),
    stop(MS([3.4, 4.8]), 'Down the park stair', { floor: 'L5', time: '19:40', via: [S1([4.2, 1.8]), S1([4.2, 0.9]), MS([4.8, 0.9]), MS([3.8, 1.2])] }),
    stop(S1([27.0, 5.0]), 'Ground: two lanes at the bowling alley, in from the park door', { floor: 'ground', time: '19:45', via: [MS([3.4, 4.8]), MS([3.8, 8.6]), MS([4.8, 9.0]), S1([31.2, 9.0])] }),
    stop(MS([3.4, 4.8]), 'Back to the park stair', { floor: 'ground', time: '21:00', via: [S1([30.4, 9.0]), S1([31.2, 9.0]), MS([4.8, 9.0]), MS([3.8, 8.6])] }),
    stop([40.6, 88.6], 'Level 6: the yard on the park roof, a fire bowl, the whole court below. Adults in the roof restaurant can hear and are not looking', { floor: 'L6', time: '21:06', via: [MS([3.4, 4.8]), MS([3.8, 8.2]), MS([2.4, 10.0])] }),
    stop(SE([13.2, 10.5]), 'Home by eleven: along the roof walk, her fob on the residents’ door, the lift', { floor: 'L6', time: '22:55', via: [MS([2.4, 10.0]), MS([3.8, 5.0]), MS([3.8, 1.2]), [79.0, 82.8], [81.6, 82.8], SE([13.2, 13.2])] }),
    stop(E2([2.6, 7.4]), 'In at her own front door', { floor: 'L7', time: '23:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), SE([7.2, 13.2]), E2([0, 7.2])] }),
  ]),
  route('grandparent', 'A grandparent’s week', [
    stop(E2([2.2, 12.4]), 'Level 2, the three-generation house. Monday: wakes in her own room', { floor: 'L2', time: 'Mon 07:00' }),
    stop(E2([8.4, 9.0]), 'Breakfast with the family, one door from her lobby', { floor: 'L2', time: 'Mon 07:40', via: [E2([4.4, 12.4]), E2([5.4, 11.2]), E2([5.4, 9.7]), E2([6.4, 9.7])] }),
    stop(SE([13.2, 10.5]), 'Walker, front door, eight metres of landing to the lift', { floor: 'L2', time: 'Mon 09:00', via: [E2([8.6, 7.4]), E2([5.2, 7.2]), E2([0, 7.2]), SE([7.2, 13.2]), SE([13.2, 13.2])] }),
    stop(NE([4.0, 5.0]), 'Ground. Tuesday: she cooks the nursery’s lunch with the nursery cook; out of the north-east door and in at the kitchen’s own street door', { floor: 'ground', time: 'Tue 10:00', via: [NE([13.2, 10.5]), NE([13.2, 7.2]), NE([13.2, 0]), NE([13.2, -1.2]), NE([3.8, -1.2]), NE([3.8, 0])] }),
    stop(A1([20.0, 4.0]), 'Wednesday and Friday: on the nursery rota, with a chair by the garden door', { floor: 'ground', time: 'Wed 09:00', via: [NE([3.8, 0]), NE([3.8, -1.2]), NE([13.2, -1.2]), NE([13.2, 0]), NE([14.4, 7.2]), A2([2.6, 7.2]), A2([2.6, -1.0]), A1([15.0, -1.0]), A1([15.0, 0])] }),
    stop(S2([6.0, 12.6]), 'Thursday: she swims in the bath house while the six-year-old has a lesson; in by the park door from the court', { floor: 'ground', time: 'Thu 16:00', via: [A1([15.0, 0]), A1([15.0, -3.0]), [44.0, 60.0], MS([3.8, -1.0]), MS([3.8, 0]), MS([3.8, 8.7]), MS([0, 8.7]), S2([26.0, 8.7]), S2([26.0, 4.8]), S2([18.0, 3.0])] }),
    stop(E2([12.0, 6.0]), 'Saturday: her daughter’s guest flat downstairs is full of cousins; she takes them to the roof restaurant', { floor: 'L2', time: 'Sat 14:00', via: [SE([13.2, 10.5])] }),
    stop([66.0, 90.4], 'By lift, landing and the residents’ door to the roof restaurant on the park roof: tea while they paddle', { floor: 'L6', time: 'Sat 15:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), [81.6, 82.8], [79.0, 82.8], [74.0, 83.0], [74.0, 84.4]] }),
    stop(E2([13.4, 3.4]), 'Sunday: the paper in the outdoor room, without going anywhere at all', { floor: 'L2', time: 'Sun 11:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), SE([7.2, 13.2]), E2([0, 7.2]), E2([5.2, 7.2]), E2([9.8, 7.0]), E2([9.9, 3.4]), E2([10.4, 3.4])] }),
  ]),
  route('robot', 'A parcel and the night clean: the robots’ routes', [
    stop(sp('w2')([2.6, 12.0]), 'The depot: parcels sorted, its only doors on the street', { floor: 'ground', time: '10:00' }),
    stop(NW([8.4, 1.5]), 'Along the pavement to the robot door of the north-west corner', { floor: 'ground', time: '10:03', via: [sp('w2')([2.6, 14.4]), [-1.6, 17.0], [-1.6, -1.6], NW([8.4, -1.6]), NW([8.4, 0])] }),
    stop(NW([10.6, 1.5]), 'Into the goods lift from its own lobby: nobody’s front hall', { floor: 'ground', time: '10:04' }),
    stop(NW([13.2, 1.5]), 'Level 6: out of the other door of the car, onto the landing', { floor: 'L6', time: '10:05', via: [NW([10.6, 1.5])] }),
    stop(NW([13.9, 4.0]), 'The parcel goes through the hatch into the mud room. No robot enters a home', { floor: 'L6', time: '10:06' }),
    stop(NW([8.2, 1.5]), 'Back through the lift to the dock by the riser, to charge until the night clean', { floor: 'L6', time: '10:08', via: [NW([13.2, 1.5]), NW([10.6, 1.5])] }),
    stop(NW([4.0, 2.0]), 'Level 5, at night: into the stair store by the dock door to fetch a pram that is wanted at seven', { floor: 'L5', time: '02:10', via: [NW([8.4, 1.5]), NW([7.6, 1.5])] }),
  ]),
];

// ================================================================ THE BUILDING
const wingLines = Array.from({ length: 13 }, (_, i) => r2(C + 5.2 * i)).filter((v) => v <= M0 + 0.01).concat(Array.from({ length: 7 }, (_, i) => r2(M1 + 5.2 * i)));
const gridLines = [0, 6.0, 8.4, ...wingLines, 87.6, 90.0, RING];

export default building({
  id: 'family', name: 'The Courtyard cluster', phase: 'Family',
  tagline: 'Fifty-four family homes on three sides of a court that no car enters; the fourth side is the neighbourhood’s children’s house, kept low so the sun comes in over it.',
  description: 'A square ring round a 67 m court. Homes fill the north, east and west wings on nine floors: 38 on one level, running from the court to the street with a loud half and a quiet half, and 16 on two levels along the west wing, entered from an open deck. The south wing is the neighbourhood’s children’s house: the park school, an archery range, a test kitchen, crazy golf, a science floor and a roof restaurant, over a bowling alley and a family bath house, with a one-storey square front of a black-box theatre, a trampoline hall and a bouldering room. Of each household’s 184 m² of shared rooms, 40 m² are the residents’ own (sized for them, re-fitted by their vote), 84 m² are three whole standard venues the city model asks for (the nursery, the school, the restaurant), and 61 m² are sixteen long-tail venues built because the city can: no catchment is claimed for them. Every home has a front door on a corner landing or the deck and a second door at its far end.',
  household: 4, residents: 233, storeys: 11, north: 0, latitude: 40.7, minOutdoorDepth: 3.0, children: true, sprinklered: true,
  cohort: 'family',
  sides: { top: 'North street', bottom: 'The square (south)', left: 'West street (robots and the Lane)', right: 'East street' },
  plate: ringPlate,
  grid: { x: gridLines, y: [0, 6.0, 8.4, ...wingLines, RING], column: 0.45 },
  cores,
  units: { A, B: Bu, C: Cu, D: Du },
  floors: [ground, ...dwellings, roof],
  outdoor: [
    space('northgarden', 'court', rect(C, C, 67.2, 22.4), { name: 'North lawn', note: 'Nursery garden behind its hedge, the stream and its beach: the part of the court that has sun at noon all year', sunny: true, planting: 0.2 }),
    space('court', 'court', rect(C, C + 22.4, 67.2, 44.8), { name: 'The green', note: 'The residents’ court. No vehicles. The green, the hill, the den wood on real ground', planting: 0.25 }),
  ],
  siteFurniture: court,
  sections: [{ id: 'court', name: 'North to south through the court: nine floors of homes, the court, the children’s house and the square front', x: 30.0 }, { id: 'park', name: 'West to east through the children’s house', y: 88.8 }],
  routes,
});
