// The Courtyard cluster: homes for families (phase H4b revision).
// A square ring, 96 x 96 m, round a 67.2 m court that no vehicle enters. Three wings of homes (north, east, west), nine
// storeys over a ground floor of shared rooms; the south wing is the children's park wing and stops at level 5 so the
// sun reaches the court. Wings are 14.4 m deep. Each wing is two "slots" of 31.2 x 14.4 m with a 4.8 m band between
// them (the back stair); four corner houses of 14.4 x 14.4 m hold two stairs, a passenger lift, a goods and robot lift,
// an L-shaped landing and one room for the whole stair on every floor.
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
    door('hall', 'play', { w: 0.9, at: [16.9, 6.0], into: 'play' }),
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
  up.doors.push(door('hall2', 'out', { escape: true, w: 0.9, at: [0, 7.2] }), door('hall2', 'stair1', { kind: 'opening', w: 1.1, at: [6.4, 8.4] }), door('hall2', 'bath2', { kind: 'sliding', w: 0.85, at: [9.4, 8.4] }), door('bath2', 'linen', { kind: 'sliding', w: 0.8, at: [9.6, 12.4] }));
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
      door('hall2', 'k2', { w: 0.85, at: [9.4, 6.0], into: 'k2' }), door('hall2', 'k3', { w: 0.85, at: [11.4, 6.0], into: 'k3' }), door('hall2', 'k4', { w: 0.85, at: [11.4, 8.4], into: 'k4' }),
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
];

// ================================================================ THE CORNER HOUSE (every floor)
// An L-shaped landing lies along the two home walls, so no lift, stair or shared room touches a home. Each arm ends in a window.
const roomParts = [rect(0, 0, 7.6, 9.2), rect(7.6, 3.0, 1.6, 6.2), rect(4.8, 9.2, 2.2, 2.8)];
const wcRect = rect(7.0, 9.2, 2.2, 2.8);
const MAINR = rect(0, 0, 7.6, 9.2);
// The nine rooms of a stair. Furniture is in the corner frame; the door is at the bottom right, so that side stays clear.
const ROOMS = {
  softplay: { type: 'park', name: 'Soft play room', note: 'Slippers only; open when it rains', host: 'Parents of the under-fives', occupancy: 20,
    fur: [f('playmat', 0.5, 0.5), f('playmat', 2.7, 0.5), f('den', 5.6, 0.4), f('playhouse', 0.5, 3.0), f('slide', 3.4, 3.0), f('toybox', X, 5.6, { rot: 270 }), f('beanbag', 5.4, 3.6), f('beanbag', 1.2, 7.2), f('sofa.2', 2.6, 8.1, { rot: 180 }), f('playmat', 4.8, 5.2)] },
  cowork: { type: 'cowork', name: 'Workroom', note: 'Six desks and a door that shuts', host: 'Whoever is working from home', occupancy: 10,
    fur: [array(f('desk', 0.5, X), { nx: 3, dx: 2.3 }), array(f('desk', 0.5, 3.4), { nx: 3, dx: 2.3 }), f('table.round', 0.6, 6.6), f('sofa.2', 2.9, 8.1, { rot: 180 }), f('bookshelf', 8.78, 3.6, { rot: 90, w: 2.0 })] },
  homework: { type: 'library', name: 'Homework room', note: 'Quiet from four to seven; a tutor on Tuesdays', host: 'Sixth-formers, paid in cake', occupancy: 14,
    fur: [array(f('desk.homework', 0.5, X), { nx: 3, dx: 2.3 }), array(f('desk.homework', 0.5, 3.0), { nx: 3, dx: 2.3 }), f('table.long', 0.8, 6.2), f('bookshelf', 8.78, 3.6, { rot: 90, w: 2.4 }), f('armchair', 5.8, 5.8, { rot: 180 })] },
  sleepover: { type: 'guestsuite', name: 'Sleepover room', note: 'Eight bunks, booked on the door', host: 'A parent on call, never in the room', occupancy: 8,
    fur: [array(f('bed.bunk', 0.4, X), { nx: 4, dx: 1.75 }), f('rug', 1.4, 3.6, { w: 3.6, d: 2.6 }), f('beanbag', 1.0, 4.2), f('beanbag', 4.4, 5.6), f('table.round', 0.5, 6.7), f('shelves', 8.68, 3.6, { rot: 90, w: 2.4 })] },
  clinic: { type: 'clinic', name: 'Baby room', note: 'Weighing on Thursdays; a kettle and a sofa every day', host: 'The visiting nurse and new parents', occupancy: 10,
    fur: [f('couch.exam', X, 0.4, { rot: 270 }), f('desk', 2.6, X), against(MAINR, 'W', 'nappy', 2.4, { gap: X }), against(MAINR, 'W', 'basin', 3.6, { gap: X }), f('playmat', 4.6, 2.6), f('sofa.2', 0.6, 5.2), f('armchair', 3.0, 5.4, { rot: 20 }), f('armchair', 0.6, 7.6, { rot: 250 }), against(MAINR, 'S', 'toybox', 3.4, { gap: I }), f('rocker', 5.4, 6.2, { rot: 200 })] },
  sewing: { type: 'studio', name: 'Sewing and mending room', note: 'Name tapes, hems, costumes for the play', host: 'The Wednesday menders', occupancy: 10,
    fur: [array(f('sewing', 0.5, X), { nx: 3, dx: 2.2 }), f('table.long', 0.9, 3.4), against(MAINR, 'W', 'costume.rail', 6.2, { gap: X }), f('loom', 5.8, 4.2), against(MAINR, 'S', 'shelves', 1.2, { w: 2.4, gap: I })] },
  music: { type: 'music', name: 'Music practice room', note: 'A box in a box; the drums live here, not at home', host: 'Music teachers, by the half hour', occupancy: 10,
    fur: [f('piano.upright', X, 0.8, { rot: 270 }), f('drums', 5.6, 0.4), f('piano.digital', 2.4, X), array(f('chair', 1.6, 4.4), { nx: 4, ny: 2, dx: 0.95, dy: 1.1 }), against(MAINR, 'S', 'shelves', 0.6, { w: 2.4, gap: I }), f('rug', 1.2, 4.0, { w: 4.2, d: 2.6 })] },
  gym: { type: 'gym', name: 'Small gym', note: 'Before school, after bedtime', host: 'Nobody; a rota for the mats', occupancy: 10,
    fur: [f('treadmill', 0.5, 0.4), f('treadmill', 1.7, 0.4), f('gym.bike', 3.3, 0.4), f('gym.bike', 4.3, 0.4), f('gym.rower', 5.6, 0.4), f('gym.rack', 0.4, 6.4), f('weights', 2.8, 7.6), array(f('mat', 1.2, 3.6), { nx: 4, dx: 1.1 }), against(MAINR, 'W', 'mirrorwall', 2.8, { w: 3.0, gap: X })] },
  teen: { type: 'lounge', name: 'Teen den', note: 'Twelves and over; adults knock', host: 'A committee of the over-twelves', occupancy: 16,
    fur: [f('sofa.corner', 0.3, 0.3), f('table.coffee', 1.4, 2.6), against(MAINR, 'W', 'tv', 4.0, { gap: X }), f('sofa.3', 1.6, 3.9, { rot: 90 }), f('pooltable', 5.0, 0.9), f('counter', 0.4, 8.5, { rot: 180, w: 2.0 }), f('fridge', 2.5, 8.42, { rot: 180 }), f('beanbag', 4.0, 5.4), f('beanbag', 5.4, 6.2)] },
};
const ORDER = ['softplay', 'cowork', 'homework', 'sleepover', 'clinic', 'sewing', 'music', 'gym', 'teen'];
const SHIFT = { nw: 0, ne: 2, se: 4, sw: 6 };
const roomOf = (k, L) => ORDER[(L - 1 + SHIFT[k]) % 9];
const GROUND_ROOM = {
  nw: { type: 'cowork', name: "Parents' workroom", note: 'Next to the nursery: drop off, then work', host: 'Parents', occupancy: 12, fur: ROOMS.cowork.fur },
  ne: { type: 'clinic', name: 'Baby clinic and weighing room', note: 'Health visitor on Mondays and Thursdays', host: 'The visiting nurse', occupancy: 10, fur: ROOMS.clinic.fur },
  se: { type: 'lounge', name: "Parents' quiet room", note: 'No children, no phones; two sofas and a door', host: 'Nobody, on purpose', occupancy: 10,
    fur: [f('sofa.3', 0.5, 0.4), f('sofa.3', 0.5, 3.6, { rot: 180 }), f('table.coffee', 1.0, 2.2), f('armchair', 3.6, 1.8, { rot: 90 }), against(MAINR, 'W', 'bookshelf', 5.6, { w: 2.4, gap: X }), f('stove', 5.8, 0.3), f('armchair', 5.0, 4.6, { rot: 200 }), f('table.round', 1.6, 6.6)] },
  sw: { type: 'shop', name: 'Swap shop', note: 'Outgrown coats, boots and bikes', host: 'Run by the twelve-year-olds on Saturdays', occupancy: 12,
    fur: [array(f('shelves', 1.5, 1.2, { rot: 90, w: 3.0 }), { nx: 3, dx: 2.2 }), array(f('costume.rail', 0.6, 5.4), { nx: 2, dx: 2.6 }), against(MAINR, 'S', 'mirrorwall', 1.0, { w: 2.4, gap: I }), f('bike', 0.4, 6.9, { w: 0.5, d: 1.3 })] },
};
/** One corner house on one floor. opts: spec (the room), ground, westWindow (false where the Lane has a door there), level. */
function cornerHouse(k, { spec, ground = false, westWindow = true, roofTop = false }) {
  const ld = `ld-${k}`, rm = `rm-${k}`, wcid = `wc-${k}`, dock = `dock-${k}`;
  const spaces = [
    space(ld, ground ? 'lobby' : 'landing', [rect(12.0, 0, 2.4, C), rect(0, 12.0, 12.0, 2.4)], { name: ground ? `${WORD[k]} door` : `${WORD[k]} landing`, glazed: true, note: ground ? 'Post, notices, a bench' : 'A window at each end; the lifts round the corner' }),
    space(rm, spec.type, roomParts, { name: spec.name, note: spec.note, host: spec.host, occupancy: spec.occupancy, sleep: spec.type === 'guestsuite' ? true : undefined }),
    space(wcid, 'toilets', wcRect, { name: 'WC and nappy shelf', label: false }),
    space(dock, 'robotdepot', rect(7.6, 0, 1.6, 3.0), { name: ground ? 'Robot door from the street' : 'Robot dock and riser', label: false }),
  ];
  const doors = [
    door(ld, `sa-${k}`, { w: 1.0, at: [12.0, 6.0], into: `sa-${k}` }), door(ld, `sb-${k}`, { w: 1.0, at: [2.4, 12.0], into: `sb-${k}` }),
    door(ld, `lp-${k}`, { kind: 'sliding', w: 1.1, at: [12.0, 10.5] }), door(ld, `lg-${k}`, { kind: 'sliding', w: 1.3, at: [12.0, 1.5] }),
    door(dock, `lg-${k}`, { kind: 'sliding', w: 1.3, at: [9.2, 1.5] }),
    door(ld, wcid, { kind: 'sliding', w: 0.9, at: [8.1, 12.0] }),
    door(ld, rm, { kind: 'double', w: 1.5, at: [5.9, 12.0], into: rm, glazed: true }),
  ];
  const windows = [
    win(rm, 'N', { w: 2.4, at: [2.0, 0] }), win(rm, 'N', { w: 2.4, at: [5.6, 0] }), win(rm, 'W', { w: 2.4, at: [0, 2.4] }), win(rm, 'W', { w: 2.4, at: [0, 6.8] }),
    win(`sb-${k}`, 'W', { w: 1.2 }),
  ];
  if (ground) doors.push(door(ld, 'out', { kind: 'double', w: 1.6, at: [13.2, 0], into: ld }), door(ld, 'out', { kind: 'double', w: 1.6, at: [0, 13.2], into: ld }), door(dock, 'out', { kind: 'sliding', w: 1.2, at: [8.4, 0] }));
  else { windows.push(win(ld, 'N', { w: 1.6, at: [13.2, 0] })); if (westWindow) windows.push(win(ld, 'W', { w: 1.6, at: [0, 13.2] })); }
  const furniture = [
    spec.fur,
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
const BACK_ROOMS = [
  { name: 'Reading room', note: 'Two chairs and the long view of the street', fur: [f('armchair', 0.5, 12.8, { rot: 200 }), f('armchair', 3.4, 12.8, { rot: 160 }), f('table.side', 2.1, 13.4), f('bookshelf', X, 9.4, { rot: 270, w: 2.4 })] },
  { name: 'Homework nook', note: 'Two desks away from little brothers', fur: [f('desk.homework', 0.4, 13.09, { rot: 180 }), f('desk.homework', 3.2, 13.09, { rot: 180 }), f('shelves', X, 9.4, { rot: 270, w: 2.0 })] },
  { name: 'Puzzle room', note: 'The jigsaw stays out all week', fur: [f('table.round', 1.35, 10.6), f('shelves', X, 9.2, { rot: 270, w: 1.2 }), f('windowseat', 1.5, 13.64, { rot: 180 })] },
];
/** The band between the two slots of a wing. mode: 'room' | 'porch' (a lobby onto the Lane) | 'park' (toilets for the park floors). */
function midBand(k, { L, mode = 'room', loop = false, ground = false }) {
  const bl = `bl-${k}`, br = `br-${k}`, sm = `sm-${k}`;
  // in the park wing the stair stands 1.8 m back, so the promenade runs past it from one corner landing to the other
  const d = k === 's' ? 1.8 : 0;
  const base = [...(d ? [rect(0, 0, MB, d)] : []), rect(2.8, d, 2.0, 6.0), rect(0, 6.0 + d, MB, 2.4)];
  const spaces = [], doors = [], windows = [], furniture = [];
  if (ground) {
    spaces.push(
      space(bl, 'lobby', [...base, rect(3.4, 8.4 + d, 1.4, 6.0 - d)], { name: `${WING[k]} back door`, note: 'Street to court on foot; toilets off it', label: false }),
      space(br, 'toilets', rect(0, 8.4 + d, 3.4, 6.0 - d), { name: 'Court toilets', note: 'Child-height pans, a nappy shelf' }),
    );
    doors.push(door(bl, 'out', { w: 1.2, at: [3.8, 0], into: bl, glazed: true }), door(bl, 'out', { w: 1.0, at: [4.1, C], into: bl }), door(bl, sm, { w: 1.0, at: [2.8, 3.0 + d], into: sm }), door(bl, br, { kind: 'sliding', w: 0.9, at: [1.7, 8.4 + d] }));
    furniture.push(d ? [f('wc.cubicle', 1.7, 11.3, { rot: 90 }), f('basin', X, 11.2, { rot: 270, noAccess: false })] : [f('wc.row', 1.7, 9.6, { rot: 90 }), f('basin', X, 10.2, { rot: 270 })], f('wc.accessible', 1.1, d ? 12.6 : 12.7, { rot: 90 }), f('nappy', 2.4, 8.5 + d), f('gate', 3.2, 0.5, { w: 1.2 }));
    windows.push(win(br, 'S', { w: 0.9, kind: 'high', at: [1.7, C] }));
  } else {
    spaces.push(space(bl, 'landing', mode === 'porch' ? [...base, rect(0, 8.4, MB, 6.0)] : base, { name: mode === 'park' ? 'Park landing' : 'Back landing', note: mode === 'porch' ? 'Back doors, the back stair, a door onto the Lane' : 'Back doors and the children’s stair', glazed: true, label: false }));
    doors.push(door(bl, sm, { w: 1.0, at: [2.8, 3.0 + d], into: sm }));
    windows.push(loop ? win(bl, 'N', { w: 0.5, at: [4.4, 0] }) : win(bl, 'N', { w: 1.2, at: [3.8, 0] }));
    if (!d) windows.push(win(sm, 'N', { w: 1.2 }));
    furniture.push(f('bench', 2.9, 6.1 + d, { w: 1.4 }));
    if (mode === 'room') {
      const R = BACK_ROOMS[(L + 'new'.indexOf(k)) % 3];
      spaces.push(space(br, 'lounge', rect(0, 8.4, MB, 6.0), { name: R.name, note: R.note, host: 'The two homes whose back doors face it', occupancy: 6 }));
      doors.push(door(bl, br, { w: 0.9, at: [2.4, 8.4], into: br, glazed: true }));
      windows.push(win(br, 'S', { w: 2.4 }));
      furniture.push(R.fur);
    } else if (mode === 'park') {
      spaces.push(space(br, 'toilets', rect(0, 8.4 + d, MB, 6.0 - d), { name: 'Park toilets and store', note: 'Small pans, a nappy shelf, the keeper’s cupboard' }));
      doors.push(door(bl, br, { kind: 'sliding', w: 0.9, at: [2.4, 8.4 + d] }));
      windows.push(win(br, 'S', { w: 0.9, kind: 'high' }));
      furniture.push(f('wc.row', X, 10.4, { rot: 270, w: 1.8 }), f('wc.accessible', 2.5, 12.75, { rot: 90 }), f('basin', 4.22, 10.5, { rot: 90 }), f('nappy', 4.1, 11.4, { rot: 90 }));
    }
  }
  return inM(k, { spaces, doors, windows, furniture });
}

// ================================================================ THE PARK WING (south, levels 1 to 5, and the roof terrace on 6)
const BUILDUP = 'Park floors are a 300 mm slab on a 600 mm void with drainage and a floating screed; ball nets and climbing ropes hang from a frame clear of the ceiling. The halls touch only a corner landing and the park stair.';
// Park halls are drawn in their own frame, 31.2 x 12.6 m: x = 0 at the corner landing, y = 0 at the promenade on the court side.
const PD = 12.6, PY = 1.8;
const toddler = [f('sandpit', 1.0, 0.6, { w: 2.6, d: 2.6 }), f('playhouse', 4.6, 0.6), f('bench.park', 1.2, 11.5, { rot: 180 }), f('playmat', 4.2, 8.6)];
const PARKS = {
  kick: { type: 'ballcourt', name: 'Kickabout hall', note: '18 x 10 m of sprung floor, rebound walls, nets', host: 'Booked by chalk on the board; school PE at two', occupancy: 60,
    notes: [['Three-a-side, or one badminton knock-up: not a match court', [16.0, 11.9]], ['Benches and bag hooks', [3.4, 3.0]]],
    items: [f('court.multi', 7.0, 1.3, { rot: 90, w: 10, d: 18 }), f('goal', 7.1, 4.5, { rot: 270 }), f('goal', 23.9, 4.5, { rot: 90 }), f('bench.park', 2.6, 0.4), f('bench.park', 2.6, 11.6, { rot: 180 }), f('lockers', 0.3, 8.2, { rot: 270 }), f('bench.park', 27.4, 0.4), f('shelves', 28.0, 11.95, { rot: 180, w: 2.4 }), f('hopscotch', 26.8, 7.4)] },
  climb: { type: 'climbing', name: 'Climbing and bounce hall', note: 'Walls to 6 m on the stair side, sunk trampolines, ropes', host: 'Climbing club, Tuesdays and Saturdays', occupancy: 50,
    notes: [['Climbing walls stand against the park stair, not a home', [26.0, 12.0]], ['Crash mats', [22.0, 5.4]]],
    items: [f('climbing.wall', 29.75, 0.4, { rot: 90, w: 5.6 }), f('climbing.wall', 29.75, 8.6, { rot: 90, w: 3.6 }), array(f('trampoline', 9.0, 0.8), { nx: 3, dx: 4.2 }), array(f('mat', 23.4, 0.8), { nx: 4, dx: 0.9 }), array(f('mat', 23.4, 8.0), { nx: 4, dx: 0.9 }), f('pingpong', 10.0, 8.4), f('pingpong', 14.6, 8.4), f('climber', 18.6, 8.4), f('bench.park', 2.6, 0.4), f('bench.park', 2.6, 11.6, { rot: 180 }), f('lockers', 0.3, 8.2, { rot: 270 })] },
  wood: { type: 'park', name: 'Den wood', note: 'Birch and hazel in 1.2 m of soil; sticks, tarps, rope', host: 'Playworker, after school', occupancy: 50,
    notes: [['Loose parts shed', [27.6, 11.4]], ['Story circle', [22.6, 8.6]], ['Under-fives by the lift door', [3.6, 5.4]]],
    items: [toddler, array(f('tree', 9.4, 0.6), { nx: 5, ny: 2, dx: 4.2, dy: 7.6 }), f('tree.small', 12.6, 5.2), f('tree.small', 20.8, 4.0), f('tree.small', 16.8, 6.2), f('den', 11.0, 8.0), f('den', 15.2, 2.4), f('den', 24.4, 2.0), f('climber', 16.6, 8.2), f('bench', 21.6, 7.4, { w: 1.4 }), f('bench', 23.6, 9.0, { rot: 90, w: 1.4 }), f('shelves', 26.6, 11.95, { rot: 180, w: 3.0 }), f('raintank', 28.6, 0.6)] },
  hill: { type: 'park', name: 'Hill and orchard', note: 'Roll down it in the rain; pick from it in September', host: 'Orchard club, Sundays', occupancy: 50,
    notes: [['The hill, 1.8 m, with a tunnel through', [13.4, 11.4]], ['Apples, plums, a fig', [24.4, 6.4]], ['Under-fives by the lift door', [3.6, 5.4]]],
    items: [toddler, f('hill', 9.0, 1.2, { w: 8.4, d: 9.0 }), f('slide', 12.6, 2.6), array(f('tree.small', 19.4, 0.8), { nx: 4, ny: 2, dx: 2.7, dy: 3.4 }), f('seesaw', 20.4, 8.4, { rot: 90 }), f('swing', 24.6, 9.4), f('herbbed', 28.6, 7.2), f('bench.park', 19.6, 11.6, { rot: 180 }), f('bench.park', 9.4, 11.6, { rot: 180 }), f('water.play', 19.8, 9.6, { w: 3.0, d: 1.8 })] },
  nest: { type: 'park', name: 'The Nest', note: 'Under-fives only: small, soft and gated, with the parents’ table', host: 'The nursery in the morning; parents after three', occupancy: 45,
    notes: [['Latched gate at both doors', [2.6, 4.4]], ['Parents’ table and a kettle', [24.6, 4.4]]],
    items: [f('sandpit', 2.0, 0.6, { w: 4.6, d: 3.4 }), f('playhouse', 8.0, 0.6), f('playhouse', 8.0, 2.8), f('playmat', 2.4, 8.4, { w: 3.0, d: 2.6 }), f('slide', 7.0, 8.2, { w: 0.8, d: 2.6 }), f('water.play', 11.6, 1.0), f('den', 12.0, 9.0), f('swing', 15.0, 9.2), f('tree.small', 16.6, 1.0), f('tree.small', 20.4, 8.4),
      f('table.round', 23.6, 1.0), f('sofa.2', 23.8, 11.5, { rot: 180 }), f('counter', 27.0, 0.2, { w: 2.4 }), f('nappy', 29.4, 11.85, { rot: 180 }), f('herbbed.high', 20.6, 2.2), f('toybox', 0.3, 9.6, { rot: 270 }), f('rocker', 27.4, 9.4, { rot: 180 }), f('gate', 0.5, 4.8, { rot: 90 }), f('gate', 30.6, 6.6, { rot: 90 })] },
  loft: { type: 'lounge', name: 'The Loft', note: 'Twelves and over. Sofas, a kitchen, the band corner, the loud speaker', host: 'A committee of the over-twelves', occupancy: 45,
    notes: [['Band corner: nobody sleeps within 14 m', [25.6, 5.2]], ['Up the park stair to their yard on the roof', [27.6, 9.4]]],
    items: [f('sofa.corner', 2.0, 0.6), f('sofa.3', 2.4, 3.4, { rot: 180 }), f('table.coffee', 5.0, 1.2, { rot: 90 }), f('pooltable', 9.0, 1.4), f('pingpong', 13.4, 1.4), f('counter', 2.0, 11.8, { rot: 180, w: 3.6 }), f('fridge', 5.8, 11.75, { rot: 180 }), f('table.long', 8.4, 8.8), f('table.cafe', 14.0, 9.2), f('table.cafe', 16.0, 9.2),
      f('stage', 22.4, 0.5, { w: 6.4, d: 4.0 }), f('drums', 26.6, 0.9), f('piano.digital', 23.0, 0.7), array(f('beanbag', 19.6, 8.4), { nx: 3, dx: 1.4 }), f('sofa.2', 24.4, 11.5, { rot: 180 }), f('lockers', 0.3, 8.2, { rot: 270 }), f('desk', 18.4, 0.2), f('desk', 16.2, 0.2)] },
};
const PARK_AT = { 1: { s2: 'kick', s1: 'climb' }, 3: { s2: 'wood', s1: 'hill' }, 5: { s2: 'nest', s1: 'loft' } };
function parkWing(L) {
  const out = { spaces: [], doors: [], windows: [], furniture: [], notes: [] };
  const add = (g0) => { for (const key of Object.keys(out)) if (g0[key]) out[key].push(g0[key]); };
  for (const [slot, ck] of [['s2', 'sw'], ['s1', 'se']]) {
    const id = `pk-${slot}`, prom = `prom-${slot}`, P = sp(slot);
    if (PARK_AT[L]) {
      const p = PARKS[PARK_AT[L][slot]];
      // the promenade: a glazed walk on the court side that joins the corner landing to the park stair, so nobody's way out is through a hall
      add(inS(slot, {
        spaces: [
          space(prom, 'gallery', rect(0, 0, SL, PY), { name: 'Promenade', note: 'Glass to the court on one side and to the park on the other', glazed: true, label: false }),
          space(id, p.type, rect(0, PY, SL, PD), { name: p.name, note: p.note, host: p.host, occupancy: p.occupancy, buffer: BUILDUP, planting: p.type === 'park' ? 0.3 : false }),
        ],
        doors: [
          door(`ld-${ck}`, prom, { w: 1.2, at: [0, 0.9], into: prom, glazed: true }), door(prom, 'bl-s', { kind: 'opening', w: 1.5, at: [SL, 0.9] }),
          door(prom, id, { kind: 'double', w: 1.8, at: [5.0, PY], into: prom, glazed: true }), door(prom, id, { kind: 'double', w: 1.8, at: [26.0, PY], into: prom, glazed: true }),
          door(`ld-${ck}`, id, { kind: 'double', w: 1.6, at: [0, 7.2], into: `ld-${ck}`, glazed: true }), door('bl-s', id, { kind: 'double', w: 1.6, at: [SL, 9.0], into: 'bl-s', glazed: true }),
        ],
        windows: [win(prom, 'N', { full: true }), win(id, 'N', { w: 8.0, at: [10.4, PY] }), win(id, 'N', { w: 8.0, at: [20.4, PY] }), win(id, 'S', { full: true })],
        furniture: [frame({ at: [0, PY] }, p.items), f('bench', 12.0, 1.27, { rot: 180, w: 1.4 }), f('bench', 18.0, 1.27, { rot: 180, w: 1.4 })],
        notes: p.notes.map(([t, at]) => note(t, [at[0], at[1] + PY])),
      }));
    } else {
      const below = PARKS[PARK_AT[L - 1][slot]];
      add({
        spaces: [space(`void-${slot}`, 'void', FR(SLOT[slot], 0, 0, SL, C), { name: `Open over the ${below.name.toLowerCase()}`, label: false })],
        windows: [win(`ld-${ck}`, slot === 's2' ? 'E' : 'W', { w: 3.0, at: P([0, 7.2]) }), win('bl-s', slot === 's2' ? 'W' : 'E', { w: 1.6, at: P([SL, 9.0]) })],
        notes: [note(`${below.name}, below: look down from the landing`, P([15.6, 7.2]))],
      });
    }
  }
  add(midBand('s', { L, mode: 'park', loop: L === 1 }));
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

function dwelling(L) {
  const lane = L % 2 === 1 && L <= 7, tall = L <= 8, upper = tall && L % 2 === 0;
  const id = `L${L}`;
  const spaces = [], doors = [], windows = [], furniture = [], notes = [], sightlines = [];
  const add = (g) => { if (g.spaces) spaces.push(g.spaces); if (g.doors) doors.push(g.doors); if (g.windows) windows.push(g.windows); if (g.furniture) furniture.push(g.furniture); if (g.notes) notes.push(g.notes); };
  const units = FLATS.map(placeFlat);
  if (tall) units.push(...WEST.map((w) => place(w.type, { at: w.at, rot: w.rot, mirror: w.mirror, part: upper ? 1 : 0, label: w.label })));
  else units.push(placeFlat({ slot: 'w2', type: 'A', label: 'A west, north end' }), placeFlat({ slot: 'w1', type: 'A', label: 'A west, south end' }));
  for (const k of KEYS) add(cornerHouse(k, { spec: ROOMS[roomOf(k, L)], westWindow: !(lane && (k === 'nw' || k === 'sw')) }));
  add(midBand('n', { L, loop: L === 1 }));
  add(midBand('e', { L, loop: L === 1 }));
  add(midBand('w', { L, mode: lane ? 'porch' : 'room', loop: L === 1 }));
  let plate = ringPlate;
  if (L <= 5) add(parkWing(L));
  else if (L === 6) {
    // the roof of the park wing: open air, in the sun, with a glazed room at the east end
    spaces.push(
      space('waterroof', 'skypark', rect(C, FAR, 20.8, C), { name: 'Sand and water roof', note: 'Paddling, pumps and a beach, open from May; a keeper whenever the water is on; glass guard 1.8 m high', sunny: true, guard: true, planting: 0.15 }),
      space('teenyard', 'skypark', [rect(C + 20.8, FAR, 10.4, C), rect(M0, FAR, MB, 1.8), rect(M0 + 2.8, FAR + 1.8, 2.0, 6.0), rect(M0, FAR + 7.8, MB, 6.6), rect(M1, FAR, SL, 2.4)], { name: 'Loft yard and roof walk', note: 'Up the park stair from the Loft; a hedge, a fire bowl; glass guard 1.8 m high', guard: true, planting: 0.15 }),
      space('sunroom', 'cafe', rect(M1, FAR + 2.4, SL, 12.0), { name: 'Roof kitchen and winter room', note: 'Glazed on three sides; tea while they paddle, supper when it snows', host: 'Whoever lights the stove', occupancy: 60 }),
    );
    doors.push(
      door('ld-sw', 'waterroof', { kind: 'double', w: 1.8, at: [C, 88.8], glazed: true }), door('teenyard', 'sm-s', { w: 1.0, at: [M0 + 2.8, FAR + 4.8], into: 'sm-s' }),
      door('waterroof', 'teenyard', { kind: 'opening', w: 1.6, at: [C + 20.8, 88.8] }), door('ld-se', 'teenyard', { w: 1.2, at: [FAR, 82.8], glazed: true }),
      door('teenyard', 'sunroom', { kind: 'glazed', w: 2.4, at: [58.0, FAR + 2.4] }), door('teenyard', 'sunroom', { kind: 'glazed', w: 2.4, at: [74.0, FAR + 2.4] }), door('ld-se', 'sunroom', { kind: 'double', w: 1.6, at: [FAR, 90.0], glazed: true }),
    );
    windows.push(win('sunroom', 'N', { w: 8.0, at: [66.0, FAR + 2.4] }), win('sunroom', 'S', { full: true }), win('sunroom', 'W', { w: 6.0 }));
    furniture.push(
      f('water.play', 16.0, 83.6, { w: 8.0, d: 4.0 }), f('sandpit', 25.6, 83.4, { w: 7.0, d: 5.0 }), f('fountain', 20.0, 89.6), array(f('lounger', 16.0, 92.4), { nx: 4, dx: 1.3 }), f('pergola', 24.0, 90.4, { w: 6.0, d: 3.6 }), f('table.long', 25.2, 91.2), array(f('planter', 15.0, 82.0, { w: 2.4 }), { nx: 4, dx: 5.0 }), array(f('planter', 15.0, 95.2, { w: 2.4 }), { nx: 4, dx: 5.0 }), f('shower.level', 33.4, 93.6),
      array(f('hedge', 35.5, 82.2, { rot: 90 }), { ny: 2, dy: 2.6 }), f('firepit', 40.0, 84.0), f('bench', 38.4, 86.2, { w: 1.4 }), f('bench', 41.6, 86.2, { w: 1.4 }), f('pingpong', 39.0, 91.0), array(f('planter', 37.0, 95.2, { w: 2.4 }), { nx: 3, dx: 2.8 }), f('bench.park', 46.4, 94.6, { rot: 180 }),
      f('counter', 51.0, 84.2, { w: 4.0 }), f('range', 55.2, 84.15), f('sink', 51.6, 84.2), f('stove', 80.6, 86.0, { rot: 90 }), array(f('table.rest4', 52.0, 87.4), { nx: 7, ny: 2, dx: 3.6, dy: 3.4 }), f('sofa.3', 77.6, 94.6, { rot: 180 }), f('wc.accessible', 50.56, 94.2, { rot: 270 }),
    );
    notes.push(note('The court gets its noon sun over this roof', [30.0, 89.0]));
  } else plate = uPlate;
  if (L === 6) notes.push(note('Park stair comes up here', [47.0, 84.0]));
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
    spaces.push(space('loop', 'skypark', [...loopArms, ...loopBridges], { name: 'The Loop', note: 'A raised walk round the court: four back stairs, both park halls, two flights and a slide down', guard: true, planting: false }));
    for (const k of ['n', 'e', 's', 'w']) doors.push(door(`bl-${k}`, 'loop', { w: 1.0, at: mp(k)([3.5, 0]), glazed: true }));
    furniture.push(f('bench.park', 30.0, 17.5), f('bench.park', 62.0, 17.5), f('bench.park', 30.0, 77.9, { rot: 180 }), f('bench.park', 62.0, 77.9, { rot: 180 }));
    notes.push(note('The Loop, 235 m round', [48.0, 18.6]), note('Slide down to the court', [70.0, 21.4]), note('Steps down', [21.6, 30.0]), note('Steps down', [74.4, 66.0]));
  }
  // what can be seen from the kitchens
  const sinkOf = (label) => ({ unit: label, furniture: 'sink' });
  sightlines.push(
    sightline(sinkOf('A north, west end'), { site: 'northgarden' }, { name: `Level ${L}: the north lawn from a north-wing sink` }),
    sightline(sinkOf('A east, north end'), { site: 'court' }, { name: `Level ${L}: the green from an east-wing sink` }),
  );
  if (!upper) sightlines.push(sightline(sinkOf(tall ? 'D west, south end' : 'A west, south end'), { site: 'court' }, { name: `Level ${L}: the green from a west-wing sink` }));
  if (L <= 5) {
    const pf = PARK_AT[L] ? null : `L${L - 1}`;
    const tgt = (slot) => (pf ? { floor: pf, space: `pk-${slot}` } : `pk-${slot}`);
    const nm = (slot) => PARKS[PARK_AT[pf ? L - 1 : L][slot]].name.replace(/^The /, '');
    sightlines.push(sightline(sinkOf('B east, south end'), tgt('s1'), { name: `Level ${L}: ${nm('s1')} from the nearest east-wing sink` }));
    if (!upper) sightlines.push(sightline(sinkOf('D west, south end'), tgt('s2'), { name: `Level ${L}: ${nm('s2')} from the nearest west-wing sink` }));
    if (!pf) sightlines.push(
      sightline(cp('sw')([13.2, 7.2]), 'pk-s2', { name: `Level ${L}: ${nm('s2')} from the south-west landing` }),
      sightline(cp('se')([13.2, 7.2]), 'pk-s1', { name: `Level ${L}: ${nm('s1')} from the south-east landing` }),
    );
  }
  const hood = L <= 5 && PARK_AT[L] ? `The park wing on this level: ${PARKS[PARK_AT[L].s2].name.toLowerCase()} and ${PARKS[PARK_AT[L].s1].name.toLowerCase()}. ` : L <= 5 ? 'The park halls are two storeys high: on this level the landings look down into them. ' : L === 6 ? 'The park wing stops below this floor; its roof is the sand and water garden and the teenagers’ yard. ' : 'Above the park wing: the south side is open to the sun. ';
  const west = lane ? 'West wing: the entry level of four two-storey homes, their front doors on the Lane. ' : upper ? 'West wing: the bedroom level of the two-storey homes, each with its own door to a landing. ' : 'West wing: two single-level homes. ';
  const roomsHere = KEYS.map((k) => ROOMS[roomOf(k, L)].name.toLowerCase()).join(', ');
  return floor({
    id, name: `Level ${L}`, levels: L, height: 3.6, plate,
    description: `${hood}${west}North and east wings: four single-level homes, each with a front door on a corner landing and a back door on the back stair. Rooms off the four landings on this level: ${roomsHere}.`,
    units, spaces, doors, windows, furniture, notes, sightlines,
  });
}
const dwellings = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(dwelling);

// ================================================================ GROUND FLOOR
const g = { spaces: [], doors: [], windows: [], furniture: [], notes: [], suites: [] };
const gadd = (x) => { for (const key of Object.keys(g)) if (x[key]) g[key].push(x[key]); };
for (const k of KEYS) gadd(cornerHouse(k, { spec: GROUND_ROOM[k], ground: true }));
for (const k of ['n', 'e', 's', 'w']) gadd(midBand(k, { ground: true }));
// ---- a gate beside each corner house: child-height latched leaves at the court end, drop bollards at the street end
const GATE = { n1: 'nw', n2: 'ne', w1: 'sw', e2: 'se' };
for (const [slot, k] of Object.entries(GATE)) {
  const gate = `gate-${k}`, bikes = `bikes-${k}`, mudr = `mud-${k}`;
  gadd(inS(slot, {
    spaces: [
      space(gate, 'gallery', rect(0, 0, 5.2, C), { name: `${WORD[k]} gate`, note: 'Street to court on foot; 3.6 m clear for a fire engine', open: true }),
      space(bikes, 'bikestore', rect(5.2, 4.8, 5.2, 9.6), { name: 'Bike store', note: 'Its door is on the street' }),
      space(mudr, 'store', rect(5.2, 0, 5.2, 4.8), { name: 'Mud room and pram shed', note: 'Hose, boot racks, drying pegs' }),
    ],
    doors: [
      door(`ld-${k}`, gate, { kind: 'double', w: 1.8, at: [0, 7.2], into: gate, glazed: true }),
      door(gate, 'out', { kind: 'opening', w: 3.6, at: [2.6, 0] }), door(gate, 'out', { kind: 'opening', w: 3.6, at: [2.6, C] }),
      door(bikes, 'out', { kind: 'double', w: 1.8, at: [7.8, C], into: bikes }), door(mudr, gate, { w: 1.0, at: [5.2, 2.4], into: mudr }), door(mudr, bikes, { w: 1.0, at: [7.8, 4.8], into: bikes }),
    ],
    furniture: [
      f('gate', 0.8, 0.6, { w: 1.8 }), f('gate', 2.6, 0.6, { w: 1.8 }), f('bollard', 1.2, 13.8), f('bollard', 3.8, 13.8),
      array(f('bikerack', 5.45, 5.6), { ny: 3, dy: 2.8 }), f('bike.cargo', 9.3, 5.4), f('bike.cargo', 9.3, 8.4),
      f('bootbench', 6.6, 0.3, { w: 2.0 }), f('sink.utility', 9.65, 0.4, { rot: 90 }), f('pram.park', 5.4, 3.45, { w: 1.6 }), f('coats', 9.95, 1.5, { rot: 90, w: 1.6 }),
    ],
    notes: [note('Latched gate, 1.2 m high', [2.6, 1.6]), note('Drop bollards', [2.6, 12.8])],
  }));
}
// ---- north wing: nursery and school rooms face south onto the sunny edge of the court
gadd(inS('n1', {
  spaces: [
    space('nursery', 'nursery', [rect(10.4, 0, 20.8, 9.6), rect(20.8, 9.6, 5.2, 4.8)], { name: 'Nursery', note: 'Six months to five; its garden is the sunny edge of the court', host: 'Two teachers and five parents or grandparents on the rota at a time', occupancy: 40 }),
    space('nsleep', 'nursery', rect(10.4, 9.6, 5.2, 4.8), { name: 'Baby and sleep room', note: 'Under-twos; cots in sight and hearing', sleep: true, occupancy: 10, buffer: 'Lined walls and a lobbied door; the bike store beyond is used at eight and at five.' }),
    space('nwc', 'toilets', rect(15.6, 9.6, 5.2, 4.8), { name: 'Small toilets and changing', note: 'Four small pans, two changing tables' }),
    space('nvest', 'vestibule', rect(26.0, 9.6, 5.2, 4.8), { name: 'Nursery street door', note: 'Lobbied: coats, buggies, a second door', label: false }),
  ],
  doors: [
    door('nursery', 'out', { kind: 'double', w: 1.8, at: [15.0, 0], into: 'nursery', glazed: true }), door('nursery', 'out', { kind: 'double', w: 1.6, at: [26.0, 0], into: 'nursery', glazed: true }),
    door('nursery', 'nsleep', { w: 0.9, at: [13.0, 9.6], into: 'nsleep', glazed: true }), door('nursery', 'nwc', { kind: 'sliding', w: 0.9, at: [18.2, 9.6] }),
    door('nursery', 'nvest', { kind: 'double', w: 1.5, at: [28.6, 9.6], into: 'nursery' }), door('nvest', 'out', { kind: 'double', w: 1.5, at: [28.6, C], into: 'nvest' }), door('nursery', 'bl-n', { w: 0.9, at: [SL, 7.2], into: 'bl-n' }),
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
  notes: [note('Under-twos 3.5, twos 2.5, threes to fives 2.3 m² each: room for 40 and more', [20.0, 8.6])],
}));
gadd(inS('n2', {
  spaces: [
    space('class2', 'classroom', rect(10.4, 0, 10.4, C), { name: 'School room, nines to elevens', note: 'About 20 children; coats and a teachers’ corner by the street door', host: 'The cluster school', occupancy: 26 }),
    space('class1', 'classroom', rect(20.8, 0, 10.4, C), { name: 'School room, sixes to eights', note: 'About 20 children; toilets through the side door', host: 'The cluster school', occupancy: 26 }),
  ],
  doors: [
    door('class2', 'out', { kind: 'double', w: 1.6, at: [15.6, 0], into: 'class2', glazed: true }), door('class1', 'out', { kind: 'double', w: 1.6, at: [26.0, 0], into: 'class1', glazed: true }),
    door('class2', 'out', { w: 1.0, at: [12.0, C], into: 'class2' }), door('class1', 'class2', { w: 1.0, at: [20.8, 11.0], into: 'class1' }), door('class1', 'bl-n', { w: 0.9, at: [SL, 7.2], into: 'bl-n' }),
  ],
  windows: [win('class2', 'N', { w: 3.0, at: [12.6, 0] }), win('class2', 'N', { w: 3.0, at: [18.6, 0] }), win('class2', 'S', { w: 5.0, at: [16.6, C] }), win('class1', 'N', { w: 3.0, at: [23.0, 0] }), win('class1', 'N', { w: 3.0, at: [29.0, 0] }), win('class1', 'S', { w: 6.0 })],
  furniture: [
    array(f('schooldesk', 11.6, 3.0), { nx: 4, ny: 3, dx: 2.2, dy: 2.3 }), f('blackboard', 10.6, 3.6, { rot: 270, w: 4.8 }), f('coats', 13.4, 13.9, { rot: 180, w: 3.0 }), f('desk', 17.2, 12.9, { rot: 180 }), f('bookshelf', 20.38, 2.0, { rot: 90, w: 3.0 }), f('rug', 16.4, 9.8, { w: 3.0, d: 2.4 }),
    array(f('schooldesk', 22.0, 3.0), { nx: 4, ny: 3, dx: 2.2, dy: 2.3 }), f('blackboard', 21.0, 3.2, { rot: 270, w: 4.8 }), f('coats', 22.4, 13.9, { rot: 180, w: 3.0 }), f('desk', 27.0, 12.9, { rot: 180 }), f('beanbag', 29.6, 10.6), f('bookshelf', 30.78, 9.6, { rot: 90, w: 3.0 }),
  ],
}));
// ---- east wing: workshop and libraries under the loud halves of the homes above; guest suites behind a porch
gadd(inS('e1', {
  spaces: [
    space('workshop', 'makerspace', rect(0, 0, 10.4, C), { name: 'Workshop', note: 'Wood, bikes, mending; a children’s bench at 60 cm', host: 'Workshop steward and the Saturday repair crew', occupancy: 20 }),
    space('toollib', 'toollibrary', rect(10.4, 0, 5.2, C), { name: 'Tool library', note: 'Drills, ladders, the wallpaper table; a robot shelves the returns', host: 'Self-service', occupancy: 8 }),
    space('toylib', 'toylibrary', rect(15.6, 0, 15.6, C), { name: 'Toy and kit library', note: 'Train sets, skis, tents, car seats, costumes', host: 'The librarian’s table, afternoons', occupancy: 30 }),
  ],
  doors: [
    door('ld-ne', 'workshop', { w: 1.0, at: [0, 7.2], into: 'workshop' }), door('workshop', 'out', { kind: 'double', w: 1.6, at: [5.2, 0], into: 'workshop' }), door('workshop', 'out', { kind: 'double', w: 1.8, at: [5.2, C], into: 'workshop' }),
    door('workshop', 'toollib', { kind: 'double', w: 1.6, at: [10.4, 7.0], into: 'toollib' }), door('toollib', 'out', { w: 1.0, at: [13.0, 0], into: 'toollib' }), door('toollib', 'toylib', { w: 1.0, at: [15.6, 7.0], into: 'toylib' }),
    door('toylib', 'out', { kind: 'double', w: 1.6, at: [23.4, 0], into: 'toylib' }), door('toylib', 'out', { w: 1.0, at: [23.4, C], into: 'toylib' }), door('toylib', 'bl-e', { w: 0.9, at: [SL, 7.2], into: 'bl-e' }),
  ],
  windows: [win('workshop', 'N', { w: 2.4, at: [2.0, 0] }), win('workshop', 'N', { w: 2.4, at: [8.4, 0] }), win('workshop', 'S', { w: 2.4, at: [2.0, C] }), win('workshop', 'S', { w: 2.4, at: [8.6, C] }), win('toollib', 'S', { w: 2.4 }), win('toollib', 'N', { w: 1.6, at: [11.4, 0] }),
    win('toylib', 'N', { w: 4.0, at: [19.0, 0] }), win('toylib', 'N', { w: 4.0, at: [28.0, 0] }), win('toylib', 'S', { w: 4.0, at: [19.0, C] }), win('toylib', 'S', { w: 4.0, at: [28.0, C] })],
  furniture: [
    array(f('workbench', 1.4, 2.6), { nx: 2, ny: 2, dx: 4.0, dy: 3.2 }), f('tablesaw', 1.6, 10.0), f('lathe', 4.6, 12.0), f('workbench', 7.2, 9.6, { w: 1.4, d: 0.6 }), f('toolwall', 0.2, 1.0, { rot: 270, w: 4.0 }), f('bike', 8.6, 10.6), f('shelves', 9.9, 1.0, { rot: 90, w: 3.6 }),
    f('shelves', 10.6, 1.6, { rot: 270, w: 3.6 }), f('shelves', 15.08, 9.0, { rot: 90, w: 3.6 }), f('toolwall', 10.6, 9.0, { rot: 270, w: 3.6 }), f('robot', 12.8, 12.6),
    array(f('shelves', 17.0, 1.6, { rot: 90, w: 3.2 }), { nx: 5, dx: 2.4 }), array(f('shelves', 17.0, 9.6, { rot: 90, w: 3.2 }), { nx: 3, dx: 2.4 }), f('table.round', 25.0, 9.6), f('playmat', 28.0, 9.4), f('toybox', 30.6, 9.6, { rot: 90 }), f('den', 28.6, 12.2), f('robot', 16.2, 12.8),
  ],
}));
const guestSuite = (i) => {
  const x = 10.4 + 5.2 * i, id = `guest${i + 1}`;
  return {
    spaces: [
      space(id, 'guestsuite', [rect(x, 1.8, 5.2, 4.2), rect(x + 2.4, 6.0, 2.8, 2.4), rect(x, 8.4, 5.2, 6.0)], { name: `Guest suite ${i + 1}`, note: i === 0 ? 'Front door on the porch; a week or a month' : 'Step-free, level shower', occupancy: 2, accessible: true }),
      space(`${id}b`, 'bath', rect(x, 6.0, 2.4, 2.4), { name: 'Shower', label: false, occupancy: 0 }),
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
  spaces: [space('porch', 'coveredwalk', rect(10.4, 0, 20.8, 1.8), { name: 'Guests’ porch', note: 'Four front doors and four benches on the court', open: true, label: false })],
  doors: [door('porch', 'out', { kind: 'opening', w: 3.0, at: [15.0, 0] }), door('porch', 'out', { kind: 'opening', w: 3.0, at: [26.0, 0] }), door('porch', 'bl-e', { w: 0.9, at: [SL, 0.9], into: 'bl-e' })],
  furniture: [array(f('bench', 13.2, 1.25, { rot: 180, w: 1.4 }), { nx: 4, dx: 5.2 })],
}));
for (let i = 0; i < 4; i++) gadd(inS('e2', guestSuite(i)));
// ---- west wing: robots, plant, music and the cafe to the north; art room and library to the south
gadd(inS('w2', {
  spaces: [
    space('depot', 'robotdepot', rect(0, 0, 5.2, C), { name: 'Robot depot', note: 'Charging docks, spare parts, the parcel sort; its only doors are on the street' }),
    space('plant', 'plant', rect(5.2, 4.8, 5.2, 9.6), { name: 'Plant', note: 'Heat pumps, rainwater, batteries; more under the court' }),
    space('recycling', 'refuse', rect(5.2, 0, 5.2, 4.8), { name: 'Recycling', note: 'Sorted by robots, collected from the street' }),
    space('music', 'music', rect(10.4, 0, 10.4, C), { name: 'Music room', note: 'Box in a box; lessons after school, a band on Fridays', host: 'Music teachers, by the hour', occupancy: 40 }),
    space('cafe', 'cafe', rect(20.8, 0, 10.4, C), { name: 'Laundry café', note: 'Robots wash and fold the duvets behind the hatch; you drink coffee', host: 'Café keeper, 8 to 6', occupancy: 48 }),
  ],
  doors: [
    door('depot', 'out', { kind: 'double', w: 1.8, at: [2.6, C], into: 'depot' }), door('depot', 'recycling', { kind: 'sliding', w: 1.2, at: [5.2, 2.4] }), door('depot', 'plant', { kind: 'sliding', w: 1.2, at: [5.2, 9.0] }),
    door('plant', 'out', { kind: 'double', w: 1.6, at: [7.8, C], into: 'plant' }),
    door('music', 'out', { kind: 'double', w: 1.6, at: [15.6, 0], into: 'music' }), door('music', 'out', { w: 1.0, at: [15.6, C], into: 'music' }), door('music', 'cafe', { w: 1.0, at: [20.8, 4.0], into: 'cafe' }),
    door('cafe', 'out', { kind: 'double', w: 1.8, at: [26.0, 0], into: 'cafe', glazed: true }), door('cafe', 'out', { w: 1.0, at: [23.0, C], into: 'cafe' }), door('cafe', 'bl-w', { w: 0.9, at: [SL, 7.2], into: 'bl-w' }),
  ],
  windows: [win('music', 'N', { w: 2.4, at: [12.4, 0] }), win('music', 'N', { w: 2.4, at: [18.8, 0] }), win('music', 'S', { w: 3.0, at: [18.0, C] }), win('cafe', 'N', { w: 3.0, at: [23.0, 0] }), win('cafe', 'N', { w: 3.0, at: [29.2, 0] }), win('cafe', 'S', { w: 4.0, at: [27.6, C] })],
  furniture: [
    array(f('robot.dock', 0.3, 0.6, { rot: 270 }), { ny: 8, dy: 1.3 }), array(f('robot', 1.4, 0.8), { ny: 4, dy: 2.6 }), f('shelves', 4.68, 5.6, { rot: 90, w: 3.0 }), f('rack.cargo', 2.2, 10.6),
    f('compost', 6.0, 0.6), f('compost', 7.4, 0.6), f('compost', 8.8, 0.6), f('shelves', 6.0, 4.28, { rot: 180, w: 3.0 }),
    f('raintank', 5.6, 5.4), f('raintank', 8.0, 5.4), f('raintank', 5.6, 8.0), f('raintank', 8.0, 8.0),
    f('piano.grand', 11.2, 9.4), f('drums', 18.4, 10.6), array(f('chair', 13.4, 4.6), { nx: 5, ny: 2, dx: 0.95, dy: 1.1 }), f('piano.upright', 10.6, 2.6, { rot: 270 }), f('shelves', 17.0, 13.75, { rot: 180, w: 3.0 }), f('rug', 13.0, 4.2, { w: 5.0, d: 3.0 }),
    f('bar.counter', 21.4, 10.4, { w: 3.6 }), f('parcel.hatch', 21.6, 13.85, { rot: 180 }), f('washer', 25.6, 13.6, { rot: 180, w: 0.8 }), f('washer', 26.5, 13.6, { rot: 180, w: 0.8 }), f('dryer', 30.4, 12.2, { rot: 90, w: 0.8 }),
    array(f('table.rest4', 22.2, 1.6), { nx: 3, ny: 2, dx: 3.0, dy: 3.4 }), f('sofa.2', 29.2, 8.6, { rot: 90 }), f('playmat', 26.6, 8.4), f('toybox', 26.4, 11.0),
  ],
}));
gadd(inS('w1', {
  spaces: [
    space('artsci', 'classroom', rect(10.4, 0, 10.4, C), { name: 'Art and science room', note: 'Sinks, a kiln, microscopes; the over-elevens’ lab after their school day', host: 'The cluster school; open studio at weekends', occupancy: 26 }),
    space('library', 'library', rect(20.8, 0, 10.4, C), { name: 'Homework library', note: 'Quiet tables and a librarian who can do fractions', host: 'The librarian’s table, 3 to 7', occupancy: 30 }),
  ],
  doors: [
    door('artsci', 'out', { kind: 'double', w: 1.6, at: [15.6, 0], into: 'artsci' }), door('artsci', 'out', { w: 1.0, at: [15.6, C], into: 'artsci' }), door('artsci', 'library', { w: 1.0, at: [20.8, 7.6], into: 'library' }),
    door('library', 'out', { kind: 'double', w: 1.6, at: [26.0, 0], into: 'library' }), door('library', 'bl-w', { w: 0.9, at: [SL, 7.2], into: 'bl-w' }),
  ],
  windows: [win('artsci', 'N', { w: 2.4, at: [12.4, 0] }), win('artsci', 'N', { w: 2.4, at: [18.8, 0] }), win('artsci', 'S', { w: 3.0, at: [12.6, C] }), win('artsci', 'S', { w: 3.0, at: [18.6, C] }), win('library', 'N', { w: 3.0, at: [23.0, 0] }), win('library', 'N', { w: 3.0, at: [29.2, 0] }), win('library', 'S', { w: 6.0 })],
  furniture: [
    array(f('workbench', 11.6, 2.8, { w: 2.4, d: 1.0 }), { nx: 2, ny: 3, dx: 4.4, dy: 2.8 }), f('kiln', 10.6, 12.6), f('sink.utility', 12.4, 13.6, { rot: 180 }), f('sink.utility', 13.2, 13.6, { rot: 180 }), array(f('easel', 17.4, 11.6), { nx: 3, dx: 1.0 }), f('shelves', 10.6, 8.6, { rot: 270, w: 3.0 }),
    array(f('desk.homework', 22.0, 9.0), { nx: 4, ny: 2, dx: 2.1, dy: 2.4 }), f('table.long', 26.2, 3.6), array(f('bookshelf', 21.4, 2.0, { w: 3.6 }), { ny: 3, dy: 1.7 }), f('reception', 27.6, 6.6, { w: 2.0 }), f('sofa.2', 29.2, 1.2, { rot: 90 }),
  ],
}));
// ---- south wing, under the park halls: the learner pool, the feast kitchen and hall, the big room
gadd(inS('s2', {
  spaces: [
    space('pool', 'pool', rect(0, 0, 20.8, C), { name: 'Learner pool', note: 'A 13 x 7 m teaching pool, shallow, warm, with a ramp; every child here learns to swim downstairs', host: 'Swimming teachers; a lifeguard whenever it is open', occupancy: 45 }),
    space('changing', 'changing', rect(20.8, 0, 10.4, C), { name: 'Changing village', note: 'Family cubicles, a changing bench, showers', occupancy: 30 }),
  ],
  doors: [
    door('ld-sw', 'pool', { w: 1.0, at: [0, 7.2], into: 'ld-sw' }), door('pool', 'out', { kind: 'double', w: 1.6, at: [4.0, 0], into: 'pool' }), door('pool', 'changing', { kind: 'double', w: 1.6, at: [20.8, 7.0], into: 'pool' }),
    door('changing', 'bl-s', { w: 1.0, at: [SL, 9.0], into: 'bl-s' }), door('changing', 'out', { w: 1.0, at: [26.0, 0], into: 'changing' }),
  ],
  windows: [win('pool', 'S', { w: 16.0 }), win('pool', 'N', { w: 4.0, at: [10.0, 0] }), win('pool', 'N', { w: 4.0, at: [17.0, 0] }), win('changing', 'S', { w: 2.0, kind: 'high' })],
  furniture: [
    f('pool', 3.6, 3.7, { w: 13.0, d: 7.0 }), f('pool.ramp', 3.8, 9.1, { rot: 270, w: 1.4, d: 6.0 }), f('pool.steps', 15.0, 3.9), f('hoist.pool', 17.0, 5.6, { rot: 90 }), array(f('lounger', 4.0, 12.0, { rot: 0 }), { nx: 4, dx: 1.4 }), f('bench.park', 12.0, 12.9, { rot: 180 }), f('bench.park', 8.0, 0.9), f('plant', 19.8, 13.4), f('shelves', 0.2, 1.0, { rot: 270, w: 2.4 }),
    array(f('cubicle.partition', 21.0, 1.8), { ny: 4, dy: 1.6 }), array(f('bench', 21.0, 0.5, { w: 1.4 }), { ny: 4, dy: 1.6 }), f('lockers', 25.4, 13.85, { rot: 180, w: 3.6 }), f('bench.changing', 22.0, 12.2), array(f('shower.level', 29.8, 1.0), { ny: 4, dy: 1.3 }), f('nappy', 30.5, 9.4, { rot: 90 }), f('bench', 25.4, 6.4, { w: 2.4 }), f('wc.accessible', 21.0, 8.4),
  ],
  notes: [note('Sport England’s learner pool: 13 x 7 m, 2 m of surround', [10.0, 2.6])],
}));
gadd(inS('s1', {
  spaces: [
    space('feastkitchen', 'sharedkitchen', rect(0, 0, 5.2, C), { name: 'Feast kitchen', note: 'Six can cook at once; a robot scullery takes the plates through the hatch', host: 'Whoever booked the hall; a cook on Fridays', occupancy: 8 }),
    space('feasthall', 'dininghall', rect(5.2, 0, 15.6, C), { name: 'Feast hall', note: 'Birthdays, Friday supper, 72 at table', host: 'Booked by households; Friday supper is everyone’s', occupancy: 100 }),
    space('bigroom', 'hallroom', rect(20.8, 0, 10.4, C), { name: 'The big room', note: 'Dance at six, film on Saturdays, school assembly', host: 'Clubs in the evening', occupancy: 80 }),
  ],
  doors: [
    door('ld-se', 'feastkitchen', { w: 1.0, at: [0, 7.2], into: 'feastkitchen' }), door('feastkitchen', 'out', { w: 1.0, at: [2.6, C], into: 'feastkitchen' }), door('feastkitchen', 'feasthall', { kind: 'opening', w: 3.0, at: [5.2, 5.0] }),
    door('feasthall', 'out', { kind: 'double', w: 2.4, at: [9.0, 0], into: 'feasthall', glazed: true }), door('feasthall', 'out', { kind: 'double', w: 2.4, at: [17.0, 0], into: 'feasthall', glazed: true }), door('feasthall', 'bigroom', { kind: 'double', w: 1.8, at: [20.8, 4.0], into: 'bigroom' }),
    door('bigroom', 'out', { kind: 'double', w: 1.8, at: [26.0, 0], into: 'bigroom' }), door('bigroom', 'bl-s', { w: 1.0, at: [SL, 9.0], into: 'bl-s' }), door('bigroom', 'out', { w: 1.0, at: [26.0, C], into: 'bigroom' }),
  ],
  windows: [win('feastkitchen', 'S', { w: 1.6, at: [1.2, C] }), win('feastkitchen', 'N', { w: 2.4 }), win('feasthall', 'S', { w: 12.0 }), win('feasthall', 'N', { w: 3.0, at: [13.0, 0] }), win('bigroom', 'S', { w: 6.0 }), win('bigroom', 'N', { w: 2.4, at: [22.6, 0] }), win('bigroom', 'N', { w: 2.4, at: [29.4, 0] })],
  furniture: [
    f('counter', 0.2, 0.6, { rot: 270, w: 2.8 }), f('sink', 0.2, 1.4, { rot: 270 }), f('range', 0.2, 3.6, { rot: 270 }), f('range', 0.2, 4.7, { rot: 270 }), f('fridge', 0.2, 9.0, { rot: 270 }), f('fridge', 0.2, 9.8, { rot: 270 }), f('oven', 0.2, 10.7, { rot: 270 }),
    f('island', 2.5, 1.6, { rot: 90, w: 3.0 }), f('island', 2.5, 9.0, { rot: 90, w: 3.0 }), f('parcel.hatch', 3.8, 13.85, { rot: 180 }),
    array(f('table.long', 6.4, 1.4), { nx: 3, ny: 3, dx: 4.6, dy: 3.0 }), f('stage', 11.0, 10.4, { w: 5.2, d: 3.6 }), f('piano.upright', 17.6, 12.9, { rot: 180 }), f('coats', 5.4, 9.4, { rot: 270, w: 3.6 }), f('pram.park', 5.6, 13.0),
    f('mirrorwall', 30.9, 1.0, { rot: 90, w: 5.0 }), f('barre', 30.6, 1.3, { rot: 90, w: 4.4 }), f('screen', 21.1, 9.0, { rot: 270 }), array(f('seats', 23.6, 9.2, { w: 3.0, d: 2.4 }), { nx: 1 }), array(f('mat', 22.0, 2.0), { nx: 5, dx: 1.2 }),
  ],
}));
g.notes.push(
  note('Nursery garden', [34.0, 19.0]), note('School yard', [64.0, 19.0]), note('Stream and beach, in the sun', [50.0, 29.6]), note('The green', [48.0, 45.0]), note('The hill, 3 m', [27.0, 57.0]), note('Den wood: real ground, real mud', [62.0, 70.0]),
  note('Feast terrace', [64.0, 78.4]), note('Fire path and wheels loop, 3.7 m', [48.0, 24.6]), note('Café tables', [18.6, 40.0]), note('The Loop passes overhead here, 4.5 m up', [48.0, 21.2]), note('Guests’ porch', [79.0, 60.0]), note('Robots and deliveries: street side only', [-2.0, 20.0]),
);
const ground = floor({
  id: 'ground', name: 'Ground floor and court', levels: 0, height: 4.5, plate: ringPlate,
  description: 'Four corner doors and four gates with latched leaves. Between them the rooms 54 families share: nursery and school rooms on the sunny edge of the court, a learner pool, the feast kitchen and hall, the big room, a workshop with its tool library, the toy and kit library, music, an art and science room, a homework library, a laundry that is a café, and four guest suites behind a porch. Toilets open off the court in the middle of every wing. The robots’ depot and every service door are on the street; no robot crosses the court by day.',
  acoustic: 'A 450 mm transfer slab with a floating floor above and an isolated ceiling below separates the ground-floor rooms from the homes over them; the music room is a box in a box. The loudest rooms (pool, feast hall, big room) are under the park wing, and the workshop is under kitchens and family rooms, not bedrooms.',
  spaces: g.spaces, doors: g.doors, windows: g.windows, furniture: g.furniture, notes: g.notes,
  sightlines: [
    sightline({ furniture: 'bar.counter', room: 'cafe' }, { site: 'northgarden' }, { name: 'Ground: the north lawn from the café counter', require: false }),
    sightline({ furniture: 'table.round', room: 'nursery' }, { site: 'northgarden' }, { name: 'Ground: the nursery garden from the nursery tables' }),
  ],
});

// ================================================================ ROOF (level 10)
const roofParts = { spaces: [], doors: [], windows: [], furniture: [] };
for (const k of KEYS) { const c = cornerRoof(k); for (const key of Object.keys(roofParts)) roofParts[key].push(c[key]); }
const roof = floor({
  id: 'roof', name: 'Roof: allotments, meadow, glasshouse', levels: 10, height: 3.2, roof: true, plate: uPlate,
  description: 'Family allotments and a glasshouse on the north wing, in full sun; a meadow and bees on the east; the solar roof and rain tanks on the west. Every edge a child can reach has a glass guard 1.8 m high behind a metre of planting.',
  spaces: [
    ...roofParts.spaces,
    space('allotw', 'roofgarden', rect(C, 0, 20.8, C), { name: 'Allotments, west', note: 'One bed a household, in full sun; glass guard 1.8 m high', sunny: true, guard: true, planting: false }),
    space('glasshouse', 'growing', rect(C + 20.8, 0, 10.4, C), { name: 'Glasshouse and seed room', note: 'Tomatoes in March; the seed swap in February', host: 'The growers' }),
    space('allot', 'roofgarden', [rect(M1, 0, SL, C), rect(M0, 0, MB, 8.4), rect(M0 + 2.8, 8.4, 2.0, 6.0)], { name: 'Allotments, east', note: 'Herbs, beans, a long table under the vine; glass guard 1.8 m high', sunny: true, guard: true, planting: false }),
    space('skyroom', 'lounge', rect(FAR, C, C, 15.6), { name: 'Sky room', note: 'Telescope nights, yoga at seven, a party room with nobody underneath but a kitchen', host: 'Booked on the door', occupancy: 40 }),
    space('meadow', 'roofgarden', [rect(FAR, 30.0, C, 15.6), rect(FAR, M1, C, SL), rect(FAR + 6.0, M0, 8.4, MB), rect(FAR, M0 + 2.8, 6.0, 2.0)], { name: 'Roof meadow', note: 'Uncut till August; bees at the far end; glass guard 1.8 m high', guard: true }),
    space('pvw', 'pv', [rect(0, C, C, SL), rect(0, M1, C, SL), rect(0, M0, 8.4, MB), rect(8.4, M0 + 2.8, 6.0, 2.0)], { name: 'Solar roof and rain tanks', planting: false }),
  ],
  doors: [...roofParts.doors, door('allotw', 'glasshouse', { kind: 'double', w: 1.6, at: [C + 20.8, 7.2], glazed: true }), door('allot', 'glasshouse', { kind: 'double', w: 1.6, at: [M0, 4.0], glazed: true }), door('allot', 'sm-n', { w: 1.0, at: [M0 + 2.8, 11.4] }), door('meadow', 'sm-e', { w: 1.0, at: [FAR + 3.0, M0 + 2.8] }), door('pvw', 'sm-w', { w: 1.0, at: [11.4, M0 + 2.8] }),
    door('rt-ne', 'skyroom', { kind: 'double', w: 1.6, at: [88.8, C], glazed: true }), door('skyroom', 'meadow', { kind: 'double', w: 1.6, at: [88.8, 30.0], glazed: true }), door('rt-nw', 'allotw', { kind: 'opening', w: 1.6, at: [C, 7.2] }), door('rt-ne', 'allot', { kind: 'opening', w: 1.6, at: [FAR, 7.2] })],
  windows: [win('glasshouse', 'N', { full: true }), win('glasshouse', 'S', { full: true }), win('skyroom', 'E', { full: true }), win('skyroom', 'W', { full: true })],
  furniture: [
    ...roofParts.furniture,
    array(f('growbed.standing', 16.0, 2.2), { nx: 6, ny: 2, dx: 3.0, dy: 4.6 }), array(f('herbbed', 52.0, 2.2), { nx: 9, ny: 2, dx: 3.0, dy: 4.8 }), f('compost', 16.0, 12.4), f('compost', 17.4, 12.4), f('raintank', 20.0, 11.8), f('table.long', 26.0, 11.6), f('bench.park', 60.0, 12.6, { rot: 180 }), f('pergola', 68.0, 9.4, { w: 6.0, d: 4.0 }), f('table.long', 69.2, 10.4),
    array(f('growbed.seated', 36.6, 1.6), { nx: 3, ny: 2, dx: 2.8, dy: 5.0 }), f('sink.utility', 35.4, 12.6), f('workbench', 37.6, 13.4, { rot: 180 }), f('table.shared', 84.0, 17.0, { rot: 90, w: 5.0 }), f('sofa.3', 92.0, 16.0, { rot: 90 }), f('stove', 82.0, 27.0, { rot: 270 }), array(f('mat', 90.0, 22.0), { nx: 3, dx: 1.1 }),
    f('beehive', 88.0, 78.0), f('beehive', 89.0, 78.0), f('beehive', 90.0, 78.0), f('tree.small', 86.0, 34.0), f('tree.small', 90.0, 40.0), f('tree.small', 85.0, 62.0), f('bench.park', 82.4, 36.0, { rot: 270 }), f('bench.park', 82.4, 66.0, { rot: 270 }), f('lounger', 88.0, 54.0), f('lounger', 89.4, 54.0),
    array(f('pv', 1.6, 16.0), { nx: 8, ny: 11, dx: 1.5, dy: 2.5 }), array(f('pv', 1.6, 52.0), { nx: 8, ny: 8, dx: 1.5, dy: 2.5 }), array(f('raintank', 1.6, 73.0), { nx: 4, ny: 3, dx: 2.8, dy: 2.6 }),
  ],
  notes: [note('Rain to the tanks, tanks to the parks and the allotments', [7.0, 71.6]), note('Guard set back behind planting on every edge', [48.0, 13.6])],
});

// ================================================================ THE COURT (real ground)
const court = [
  // the sunny north third: nursery garden, school yard, the stream and its beach, cafe tables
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
];

// ================================================================ ROUTES (days in the life), every leg through a drawn door
const A1 = sp('n1'), A2 = sp('n2'), E1 = sp('e1'), E2 = sp('e2'), NW = cp('nw'), NE = cp('ne'), SE = cp('se'), SW = cp('sw'), MN = mp('n'), ME = mp('e'), MS = mp('s'), MW = mp('w');
const S1 = sp('s1'), S2 = sp('s2');
const routes = [
  route('saturday', 'A six-year-old’s Saturday', [
    stop(A1([8.4, 3.0]), 'Level 3, north wing. Pancakes at the island; from the stool she can see who is already out in the court', { floor: 'L3', time: '08:10' }),
    stop(A1([30.6, 7.2]), 'Out of the back door: the back stair is the children’s stair', { floor: 'L3', time: '08:35', via: [A1([9.8, 6.6]), A1([10.4, 10.4]), A1([12.6, 7.4]), A1([15.6, 7.2])] }),
    stop(MN([3.8, 3.0]), 'Two floors down, past the window on the court', { floor: 'L3', time: '08:36', via: [MN([1.4, 7.2]), MN([3.8, 6.6])] }),
    stop(MN([3.8, 1.0]), 'Level 1: the glass door onto the Loop', { floor: 'L1', time: '08:38', via: [MN([3.8, 3.0])] }),
    stop([18.6, 48.0], 'Half way round the Loop on her scooter, over the heads of the court', { floor: 'L1', time: '08:41', via: [MN([3.8, -1.8]), [48.0, 18.6], [18.6, 18.6]] }),
    stop(S2([9.0, 7.2]), 'Round to the park wing: the kickabout hall, where Noor is already in goal', { floor: 'L1', time: '08:45', via: [[18.6, 77.4], [47.0, 77.4], MS([3.5, -1.8]), MS([3.5, 0.9]), MS([0, 0.9]), S2([26.0, 0.9]), S2([26.0, 1.8])] }),
    stop(MS([3.4, 4.8]), 'Up the park stair with the others', { floor: 'L1', time: '10:00', via: [S2([26.0, 1.8]), S2([26.0, 0.9]), MS([0.4, 0.9]), MS([3.8, 1.2])] }),
    stop(S2([17.6, 9.6]), 'Level 3: the den wood. Yesterday’s den is still up', { floor: 'L3', time: '10:02', via: [MS([3.4, 4.8]), MS([3.8, 7.8]), MS([2.4, 9.0]), MS([0, 9.0])] }),
    stop(SW([13.2, 10.5]), 'Lift down from the south-west landing with a bigger girl', { floor: 'L3', time: '11:20', via: [S2([6.0, 7.2]), S2([0, 7.2])] }),
    stop(SW([13.2, 7.2]), 'Ground: out of the lift, through the lobby', { floor: 'ground', time: '11:22', via: [SW([13.2, 10.5]), SW([13.2, 13.2]), SW([7.2, 13.2])] }),
    stop([33.0, 59.0], 'Through the gate with the latch she can just reach: king of the hill', { floor: 'ground', time: '11:25', via: [SW([7.2, 13.2]), SW([7.2, 14.4]), sp('w1')([2.6, 7.2]), sp('w1')([2.6, 0]), [20.0, 70.0]] }),
    stop([45.0, 32.6], 'Dam the stream at the beach until lunch', { floor: 'ground', time: '11:50', via: [[36.0, 50.0]] }),
    stop(S1([12.0, 5.8]), 'Friday’s feast became Saturday’s birthday: lunch at the long tables', { floor: 'ground', time: '12:40', via: [[60.0, 50.0], [72.6, 76.0], S1([9.0, -1.0]), S1([9.0, 0])] }),
    stop(MS([0.8, 12.0]), 'The toilets are three doors along, off the court', { floor: 'ground', time: '13:20', via: [S1([9.0, 0]), S1([9.0, -1.4]), MS([3.8, -1.4]), MS([3.8, 5.0]), MS([1.7, 9.0]), MS([1.7, 10.2])] }),
    stop([48.0, 44.0], 'Football on the green, mixed ages, until the lamps come on', { floor: 'ground', time: '14:00', via: [MS([1.7, 10.2]), MS([3.8, 8.6]), MS([3.8, 0]), [48.0, 70.0]] }),
    stop(sp('w2')([26.0, 5.0]), 'Her dad is at the laundry café. Hot chocolate', { floor: 'ground', time: '16:30', via: [[24.0, 44.0], sp('w2')([26.0, -1.0]), sp('w2')([26.0, 0])] }),
    stop(NW([13.2, 10.5]), 'Hose the boots in the mud room, then the lift home', { floor: 'ground', time: '17:10', via: [sp('w2')([26.0, 0]), [17.0, 30.0], A1([2.6, -1.0]), A1([2.6, 2.4]), A1([5.2, 2.4]), A1([6.6, 2.4]), A1([5.2, 2.4]), A1([2.6, 7.2]), A1([0, 7.2])] }),
  ]),
  route('schoolrun', 'A parent’s school morning, with a pushchair and the shopping', [
    stop(E1([6.4, 3.4]), 'Level 4, east wing. Lunchboxes at the counter, one eye on the court', { floor: 'L4', time: '07:40' }),
    stop(E1([2.6, 7.2]), 'Baby into the pushchair in the entry; the door is a metre wide', { floor: 'L4', time: '08:00', via: [E1([6.6, 5.8]), E1([6.4, 7.2]), E1([5.2, 7.2])] }),
    stop(NE([13.2, 10.5]), 'Along the landing to the lift; it takes a pushchair and a bike', { floor: 'L4', time: '08:02', via: [E1([0, 7.2]), NE([7.2, 13.2]), NE([13.2, 13.2])] }),
    stop(A2([2.6, 7.2]), 'Ground: out of the lift, through the lobby and into the gate', { floor: 'ground', time: '08:04', via: [NE([13.2, 10.5]), NE([13.2, 7.2]), NE([14.4, 7.2])] }),
    stop(A2([15.6, 0.6]), 'Latch the gate behind them. The nine-year-old runs ahead to the school room door: there is no kerb to stop at', { floor: 'ground', time: '08:07', via: [A2([2.6, 0]), A2([2.6, -1.6]), A2([15.6, -1.6]), A2([15.6, 0])] }),
    stop(A1([15.0, 0.8]), 'Nursery next door: hand over the three-year-old at the garden door', { floor: 'ground', time: '08:15', via: [A2([15.6, 0]), A2([15.6, -1.6]), A1([15.0, -1.6]), A1([15.0, 0])] }),
    stop(A1([7.8, 9.0]), 'Cargo bike out of the north-west bike store, by way of the mud room', { floor: 'ground', time: '08:25', via: [A1([15.0, 0]), A1([15.0, -1.6]), A1([2.6, -1.6]), A1([2.6, 2.4]), A1([5.2, 2.4]), A1([7.8, 2.4]), A1([7.8, 4.8])] }),
    stop(A1([7.8, 15.4]), 'Out of the bike store’s own door, straight onto the street. Market and back', { floor: 'ground', time: '08:27', via: [A1([7.8, 14.4])] }),
    stop(NE([13.2, 10.5]), 'Back at ten with the shopping in the pushchair basket: north-east door, lift', { floor: 'ground', time: '09:50', via: [NE([13.2, -1.0]), NE([13.2, 0])] }),
    stop(E1([3.6, 1.8]), 'Home: door, six steps, pantry. Nothing was carried up a stair or across a road', { floor: 'L4', time: '09:55', via: [NE([13.2, 10.5]), NE([13.2, 13.2]), NE([7.2, 13.2]), E1([0, 7.2]), E1([4.0, 7.2]), E1([6.0, 6.6]), E1([6.0, 0.7]), E1([5.2, 0.7])] }),
  ]),
  route('alone', 'A nine-year-old goes to a friend’s, three floors up, alone', [
    stop(A2([8.4, 10.6]), 'Level 2, north wing, east end: "I’m going to Tomas’s." Nobody gets up', { floor: 'L2', time: '15:40' }),
    stop(A2([30.6, 7.2]), 'Out of the back door at the end of the gallery', { floor: 'L2', time: '15:41', via: [A2([9.8, 8.0]), A2([10.4, 10.4]), A2([12.6, 7.4]), A2([15.6, 7.2])] }),
    stop(MN([3.8, 3.0]), 'The back stair: three floors up, a window on the court at every landing', { floor: 'L2', time: '15:42', via: [MN([3.4, 7.2]), MN([3.8, 6.4])] }),
    stop(MN([1.0, 7.2]), 'Level 5: Tomas lives on the other side of this landing', { floor: 'L5', time: '15:44', via: [MN([3.8, 3.0]), MN([3.8, 6.4])] }),
    stop(A1([9.0, 4.4]), 'In at the back door, down the gallery. Tomas’s mother looks up from the island and texts: "He’s here"', { floor: 'L5', time: '15:45', via: [A1([31.2, 7.2]), A1([15.6, 7.2]), A1([12.6, 7.4]), A1([10.4, 10.4]), A1([9.8, 6.6])] }),
    stop(MN([2.4, 11.0]), 'Later, the two of them in the room off the back landing', { floor: 'L5', time: '16:30', via: [A1([9.8, 6.6]), A1([10.4, 10.4]), A1([12.6, 7.4]), A1([15.6, 7.2]), A1([31.2, 7.2]), MN([2.4, 7.2]), MN([2.4, 8.4])] }),
  ]),
  route('teen', 'A fifteen-year-old’s Friday night', [
    stop(E2([23.0, 3.0]), 'Level 7, east wing: her own room, with the hide she has outgrown', { floor: 'L7', time: '18:30' }),
    stop(SE([13.2, 10.5]), 'Out of the front door, lift down two floors', { floor: 'L7', time: '18:35', via: [E2([21.8, 5.6]), E2([21.8, 7.2]), E2([15.6, 7.2]), E2([12.6, 7.4]), E2([10.4, 10.4]), E2([9.6, 7.4]), E2([5.2, 7.2]), E2([0, 7.2]), SE([7.2, 13.2]), SE([13.2, 13.2])] }),
    stop(S1([6.0, 5.6]), 'Level 5: the Loft opens straight off the south-east landing. Twelve of them, a film, the speaker', { floor: 'L5', time: '18:37', via: [SE([13.2, 10.5]), SE([13.2, 7.2]), S1([0, 7.2])] }),
    stop(S1([25.0, 6.4]), 'Band corner: the drums are here because nobody sleeps within fourteen metres', { floor: 'L5', time: '19:30', via: [S1([8.0, 8.0])] }),
    stop(MS([3.4, 4.8]), 'Up the park stair', { floor: 'L5', time: '21:00', via: [S1([28.0, 9.0]), S1([31.2, 9.0]), MS([3.8, 8.4])] }),
    stop([40.6, 88.6], 'Level 6: the yard on the roof, a fire bowl, the whole court below. Adults in the winter room can hear and are not looking', { floor: 'L6', time: '21:02', via: [MS([3.4, 4.8]), MS([3.8, 8.2]), MS([2.4, 10.0])] }),
    stop(SE([13.2, 10.5]), 'Home by eleven: along the roof walk to the lift', { floor: 'L6', time: '22:55', via: [MS([2.4, 10.0]), MS([3.8, 5.0]), MS([3.8, 1.2]), [80.0, 82.8], [81.6, 82.8], SE([13.2, 13.2])] }),
    stop(E2([2.6, 7.4]), 'In at her own front door', { floor: 'L7', time: '23:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), SE([7.2, 13.2]), E2([0, 7.2])] }),
  ]),
  route('grandparent', 'A grandparent’s week', [
    stop(E2([2.2, 12.4]), 'Level 2, the three-generation house. Monday: wakes in her own room', { floor: 'L2', time: 'Mon 07:00' }),
    stop(E2([8.4, 9.0]), 'Breakfast with the family, one door from her lobby', { floor: 'L2', time: 'Mon 07:40', via: [E2([4.4, 12.4]), E2([5.4, 11.2]), E2([5.4, 9.7]), E2([6.4, 9.7])] }),
    stop(SE([13.2, 10.5]), 'Walker, front door, eight metres of landing to the lift', { floor: 'L2', time: 'Mon 09:00', via: [E2([8.6, 7.4]), E2([5.2, 7.2]), E2([0, 7.2]), SE([7.2, 13.2]), SE([13.2, 13.2])] }),
    stop(NE([4.0, 5.0]), 'Ground. Tuesday: she runs the tea at the baby clinic in the north-east corner', { floor: 'ground', time: 'Tue 10:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), SE([7.2, 13.2]), SE([7.2, 14.4]), E2([2.6, 7.2]), E2([2.6, 0]), [79.6, 48.0], A2([2.6, -1.0]), A2([2.6, 7.2]), NE([14.4, 7.2]), NE([13.2, 13.2]), NE([5.9, 13.2]), NE([5.9, 12.0]), NE([6.2, 8.0])] }),
    stop(A1([20.0, 4.0]), 'Wednesday and Friday: on the nursery rota, with a chair by the garden door', { floor: 'ground', time: 'Wed 09:00', via: [NE([6.2, 8.0]), NE([5.9, 12.0]), NE([5.9, 13.2]), NE([13.2, 13.2]), NE([14.4, 7.2]), A2([2.6, 7.2]), A2([2.6, -1.0]), A1([15.0, -1.0]), A1([15.0, 0])] }),
    stop(S2([6.0, 12.6]), 'Thursday: she swims while the six-year-old has a lesson', { floor: 'ground', time: 'Thu 16:00', via: [A1([15.0, 0]), A1([15.0, -3.0]), [22.0, 50.0], S2([4.0, -1.0]), S2([4.0, 0]), S2([2.0, 6.0])] }),
    stop([66.0, 90.4], 'Saturday: by lift to the winter room on the park roof, tea while they paddle', { floor: 'L6', time: 'Sat 15:00', via: [SE([13.2, 10.5]), SE([13.2, 6.0]), [81.6, 90.0]] }),
    stop(E2([13.4, 3.4]), 'Sunday: the paper in the outdoor room, without going anywhere at all', { floor: 'L2', time: 'Sun 11:00', via: [SE([13.2, 10.5]), SE([13.2, 13.2]), SE([7.2, 13.2]), E2([0, 7.2]), E2([5.2, 7.2]), E2([9.8, 7.0]), E2([9.9, 3.4]), E2([10.4, 3.4])] }),
  ]),
  route('robot', 'A parcel and the night clean: the robots’ routes', [
    stop(sp('w2')([2.6, 12.0]), 'The depot: parcels sorted, its only doors on the street', { floor: 'ground', time: '10:00' }),
    stop(NW([8.4, 1.5]), 'Along the pavement to the robot door of the north-west corner', { floor: 'ground', time: '10:03', via: [sp('w2')([2.6, 14.4]), [-1.6, 17.0], [-1.6, -1.6], NW([8.4, -1.6]), NW([8.4, 0])] }),
    stop(NW([10.6, 1.5]), 'Into the goods lift from its own lobby: nobody’s front hall', { floor: 'ground', time: '10:04' }),
    stop(NW([13.2, 1.5]), 'Level 6: out of the other door of the car, onto the landing', { floor: 'L6', time: '10:05', via: [NW([10.6, 1.5])] }),
    stop(NW([13.9, 4.0]), 'The parcel goes through the hatch into the mud room. No robot enters a home', { floor: 'L6', time: '10:06' }),
    stop(NW([8.2, 1.5]), 'Back through the lift to the dock by the riser, to charge until the night clean', { floor: 'L6', time: '10:08', via: [NW([13.2, 1.5]), NW([10.6, 1.5])] }),
  ]),
];

// ================================================================ THE BUILDING
const wingLines = Array.from({ length: 13 }, (_, i) => r2(C + 5.2 * i)).filter((v) => v <= M0 + 0.01).concat(Array.from({ length: 7 }, (_, i) => r2(M1 + 5.2 * i)));
const gridLines = [0, 6.0, 8.4, ...wingLines, 87.6, 90.0, RING];

export default building({
  id: 'family', name: 'The Courtyard cluster', phase: 'Family',
  tagline: 'Fifty-four family homes on three sides of a court that no car enters; the fourth side is a wing of parks for children, kept low so the sun comes in over it.',
  description: 'A square ring round a 67 m court. Homes fill the north, east and west wings on nine floors: 38 on one level, running from the court to the street with a loud half and a quiet half, and 16 on two levels along the west wing, entered from an open deck. The south wing is five storeys of children’s parks over a learner pool and a feast hall. Every home has a front door on a corner landing or the deck and a second door at its far end; every corner landing has one real room for its stair on every floor. Each household has 418 m² behind its own door and a 186 m² share of rooms you go to, not through.',
  household: 4, residents: 233, storeys: 11, north: 0, latitude: 40.7, minOutdoorDepth: 3.0, children: true, sprinklered: true,
  sides: { top: 'North street', bottom: 'South street (the park wing)', left: 'West street (robots and the Lane)', right: 'East street' },
  plate: ringPlate,
  grid: { x: gridLines, y: [0, 6.0, 8.4, ...wingLines, RING], column: 0.45 },
  cores,
  units: { A, B: Bu, C: Cu, D: Du },
  floors: [ground, ...dwellings, roof],
  outdoor: [
    space('northgarden', 'court', rect(C, C, 67.2, 22.4), { name: 'North lawn', note: 'Nursery garden, school yard, the stream and its beach: the part of the court that has sun at noon all year', sunny: true, planting: 0.2 }),
    space('court', 'court', rect(C, C + 22.4, 67.2, 44.8), { name: 'The green', note: 'No vehicles. The green, the hill, the den wood on real ground', planting: 0.25 }),
  ],
  siteFurniture: court,
  sections: [{ id: 'court', name: 'North to south through the court: nine floors of homes, the court, the low park wing', x: 30.0 }, { id: 'park', name: 'West to east through the park wing', y: 88.8 }],
  routes,
});
