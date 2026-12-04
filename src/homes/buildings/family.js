// The Courtyard cluster: homes for families.
// A square ring, 91.2 x 91.2 m, round a 62.4 x 62.4 m court that no vehicle enters. Four wings 14.4 m deep hold
// eight "slots" of 31.2 x 14.4 m (two per side); four corner houses 14.4 x 14.4 m hold the stairs, lifts and a
// landing room for the two front doors on each floor. Nine dwelling levels in three neighbourhoods of three floors;
// in each neighbourhood two slots are a three-storey sky park instead of homes. 54 households.
// Coordinates: metres, x east, y south (down). North is up.
import {
  building, floor, unit, room, space, core, door, entry, open, win, f, against, array, place, note, route, stop, rect, FURNITURE,
} from '../schema.js';

// ---------------------------------------------------------------- dimensions
const RING = 91.2, C = 14.4, SL = 31.2, MID = 45.6, FAR = 76.8; // ring, corner / wing depth, slot length
const X = 0.16, I = 0.07; // stand-off from an outside or party wall, and from a partition (walls are drawn on centre lines)

// ---------------------------------------------------------------- local frames
// Parks and corner houses are drawn once in a local frame and placed with the same rule as place():
// mirror in the frame, rotate clockwise, move the top-left of the bounding box to `at`.
const flat = (a) => a.flat(Infinity).filter(Boolean);
function frame({ W, H, at, mirror = '', rot = 0 }) {
  const mx = mirror.includes('x'), my = mirror.includes('y');
  const R = (x, y, w, h) => {
    if (mx) x = W - x - w;
    if (my) y = H - y - h;
    if (rot === 90) [x, y, w, h] = [H - y - h, x, h, w];
    return [x + at[0], y + at[1], w, h];
  };
  const P = ([x, y]) => { const r = R(x, y, 0, 0); return [r[0], r[1]]; };
  const F = (items) => flat([items]).map((it) => {
    const lib = FURNITURE[it.kind] || { w: 1, d: 1 };
    const w = it.w ?? lib.w, d = it.d ?? lib.d;
    let r = ((it.rot || 0) % 360 + 360) % 360;
    const side = r === 90 || r === 270;
    const [x, y] = R(it.x, it.y, side ? d : w, side ? w : d);
    if (mx) r = (360 - r) % 360;
    if (my) r = (540 - r) % 360;
    if (rot === 90) r = (r + 90) % 360;
    return { ...it, x, y, rot: r };
  });
  const dirs = ['N', 'E', 'S', 'W'];
  const E = (e) => {
    let i = dirs.indexOf(e);
    if (mx && (e === 'E' || e === 'W')) i = (i + 2) % 4;
    if (my && (e === 'N' || e === 'S')) i = (i + 2) % 4;
    if (rot === 90) i = (i + 1) % 4;
    return dirs[i];
  };
  return { R: (x, y, w, h) => rect(...R(x, y, w, h)), P, F, E };
}

// ================================================================ THE HOME
// One plan, four versions. Frame: 31.2 x 14.4 m, front door in the west end wall (the landing), the north side
// is the "kitchen side" (it faces the court on the north, east and west wings). Cross walls every 5.2 m.
// Bands: kitchen side 0 to 6.0, middle 6.0 to 8.4, far side 8.4 to 14.4.
//   bay 1 (0 to 5.2)      threshold: entry, mud room and laundry, pantry, WC, store and study (or the suite)
//   bays 2-3 (5.2 to 15.6) the loud heart: kitchen, the outdoor room, the big table, the family room
//   bays 4-6 (15.6 to 31.2) the quiet wing behind a door: children on the kitchen side, adults on the far side
// Area: 31.2 x 14.4 = 449.28; outdoor room 5.2 x 6.0 = 31.2; private 418.08 m2 (+0.005%).
function home({ id, kind, name, occupants, description }) {
  const B = kind === 'B', Cc = kind === 'C', D = kind === 'D';
  const rooms = [], doors = [], wins = [], fur = [];
  const R = (rid, type, shape, opts) => { const r = room(rid, type, shape, opts); rooms.push(r); return r; };

  // ---- bay 1: the threshold
  const mud = R('mud', 'laundry', rect(0, 0, 2.8, 6.0), { name: 'Mud room and laundry', note: 'Wet kit goes straight in' });
  const pantry = R('pantry', 'pantry', rect(2.8, 0, 2.4, 3.6), { name: 'Pantry' });
  const wc = R('wc', 'wc', rect(2.8, 3.6, 2.4, 2.4), { name: 'WC' });
  const ent = R('entry', 'entry', rect(0, 6.0, 5.2, B ? 2.4 : 3.0), { name: 'Entry', note: 'Bags down, boots off' });
  doors.push(
    entry('entry', { at: [0, 7.5], w: 1.0 }),
    door('entry', 'mud', { w: 0.85, at: [0.75, 6.0], into: 'mud' }),
    door('entry', 'wc', { w: 0.8, at: [4.0, 6.0], into: 'wc' }),
    door('entry', 'dining', { kind: 'opening', w: 1.6, at: [5.2, 7.2] }),
    door('pantry', 'kitchen', { kind: 'sliding', w: 0.85, at: [5.2, 2.6] }),
  );
  wins.push(win('mud', 'N', { w: 1.2 }), win('pantry', 'N', { w: 0.9, kind: 'high' }));
  fur.push(
    against(mud, 'W', 'washer', 0.4, { gap: X }), against(mud, 'W', 'dryer', 1.05, { gap: X }), against(mud, 'W', 'sink.utility', 1.75, { gap: X }),
    against(mud, 'W', 'shelves', 2.5, { gap: X }), against(mud, 'E', 'airer', 0.5, { gap: I }), against(mud, 'E', 'bootbench', 2.6, { gap: I }),
    against(mud, 'E', 'coats', 4.1, { gap: I }),
    against(pantry, 'W', 'shelves', 0.3, { w: 3.0, gap: I }), against(pantry, 'N', 'cupboard', 1.0, { gap: X }),
    against(wc, 'N', 'wc', 0.4, { gap: I }), against(wc, 'W', 'basin', 1.0, { gap: I }),
    against(ent, 'N', 'bootbench', 1.4, { gap: I }), B ? null : f('table.side', 4.55, 8.3),
  );
  if (!B) {
    const store = R('store', 'storage', rect(0, 9.0, 2.0, 5.4), { name: 'Family store', note: 'Pram, scooters, tent, sledge' });
    const study = R('study', 'study', rect(2.0, 9.0, 3.2, 5.4), { name: 'Study', note: 'Work by the door, not in the house' });
    doors.push(door('entry', 'store', { kind: 'sliding', w: 0.9, at: [0.8, 9.0] }), door('entry', 'study', { w: 0.85, at: [4.3, 9.0], into: 'study', hinge: 'end' }));
    wins.push(win('study', 'S', { w: 1.8 }));
    fur.push(
      against(ent, 'S', 'coats', 1.6, { gap: I }), f('plant', 4.5, 6.2),
      against(store, 'W', 'shelves', 1.4, { w: 3.6, gap: X }), f('pram', 0.3, 9.25, { rot: 90 }), f('bike', 1.3, 10.3), f('bike', 1.3, 12.3),
      against(study, 'W', 'desk', 2.2, { gap: I }), against(study, 'E', 'bookshelf', 1.2, { w: 2.8, gap: I }), f('armchair', 3.9, 13.2, { rot: 180 }),
    );
  } else {
    // the suite: its own front door on the landing, and a door into the family's entry
    R('slobby', 'hall', rect(0, 8.4, 1.6, 2.6), { name: 'Suite door' });
    const sbath = R('sbath', 'bath', rect(1.6, 8.4, 3.6, 2.0), { name: 'Suite shower' });
    R('suite', 'studio', [[1.6, 10.4], [5.2, 10.4], [5.2, 14.4], [0, 14.4], [0, 11.0], [1.6, 11.0]], { name: 'The suite', note: 'Gran, or the sixteen-year-old' });
    doors.push(
      entry('slobby', { at: [0, 9.8], w: 0.95 }),
      door('entry', 'slobby', { w: 0.8, at: [0.8, 8.4], into: 'entry', hinge: 'end' }),
      door('slobby', 'suite', { w: 0.85, at: [0.8, 11.0], into: 'suite' }),
      door('suite', 'sbath', { w: 0.8, at: [2.4, 10.4], into: 'sbath' }),
    );
    wins.push(win('suite', 'S', { w: 2.6 }));
    fur.push(
      against(ent, 'S', 'coats', 2.0, { gap: I }), f('pram', 3.5, 7.65, { rot: 90 }),
      f('shower', 4.2, 8.48), against(sbath, 'N', 'wc', 1.9, { gap: I }), against(sbath, 'N', 'basin', 0.9, { gap: I }),
      f('bed.double', X, 12.5, { rot: 270 }), f('bedside', X, 12.0, { rot: 270 }), f('wardrobe', 3.3, 10.47),
      f('counter', 5.2 - X - 0.62, 11.5, { rot: 90, w: 1.6 }), f('sink', 5.2 - X - 0.62, 11.6, { rot: 90, w: 0.7 }),
      f('armchair', 3.1, 13.2, { rot: 180 }), f('table.side', 4.2, 13.5), f('desk.homework', 2.4, 11.3, { rot: 0 }),
    );
  }

  // ---- bays 2 and 3: the loud heart
  const kitchen = R('kitchen', 'kitchen', rect(5.2, 0, 5.2, 6.0), { name: 'Kitchen', note: D ? 'Sun at the sink; the court through the family room' : 'Sink window on the play' });
  const terrace = R('terrace', 'terrace', rect(10.4, 0, 5.2, 6.0), { name: 'Outdoor room', note: 'Table, sand and herbs, 6 m deep' });
  const dining = R('dining', 'dining', rect(5.2, 6.0, 5.2, 8.4), { name: 'The big table', note: 'Homework, feasts, glue' });
  const family = R('family', 'living', rect(10.4, 6.0, 5.2, 8.4), { name: 'Family room', note: 'The loud room' });
  doors.push(
    open('kitchen', 'dining'),
    door('dining', 'family', { kind: 'opening', w: 3.6, at: [10.4, 8.0] }),
    door('kitchen', 'terrace', { kind: 'glazed', w: 2.4, at: [10.4, 3.6] }),
    door('family', 'terrace', { kind: 'glazed', w: 3.2, at: [13.0, 6.0] }),
    door('family', 'hall', { w: 1.0, at: [15.6, 7.2], into: 'hall' }),
  );
  wins.push(win('kitchen', 'N', { w: 3.6 }), win('dining', 'S', { w: 3.6 }), win('family', 'S', { w: 3.6 }));
  fur.push(
    // kitchen: sink under the window, hob beside it, fridge by the pantry door, an island to sit at
    against(kitchen, 'N', 'counter', 0.4, { w: 4.4, gap: X }), against(kitchen, 'N', 'sink', 1.4, { gap: X }), against(kitchen, 'N', 'dishwasher', 2.3, { gap: X }),
    against(kitchen, 'N', 'hob', 3.5, { gap: X }), against(kitchen, 'W', 'fridge', 0.95, { gap: I }), against(kitchen, 'W', 'oven', 3.3, { gap: I }),
    against(kitchen, 'W', 'counter', 3.9, { w: 1.9, gap: I }), f('island.stools', 7.2, 2.7),
    // outdoor room
    f('table.dining6', 12.9, 0.5), f('sandpit', 10.7, 0.45, { w: 1.7, d: 1.7 }), against(terrace, 'E', 'herbbed', 3.3, { w: 0.8, d: 2.2, gap: X + 0.05 }),
    f('plant', 14.8, 5.3), f('plant', 14.7, 2.75), f('bench', 10.7, 5.3, { w: 1.2 }),
    // the big table
    f('table.long', 7.0, 8.9, { rot: 90 }), against(dining, 'W', 'cupboard', 3.4, { w: 2.4, d: 0.5, gap: I }), against(dining, 'S', 'windowseat', 'c', { gap: X }),
    f('plant', 5.4, 13.6), f('plant', 9.7, 13.6),
    // family room
    f('rug', 11.1, 9.9, { w: 3.6, d: 2.8 }), f('sofa.corner', 11.2, 10.0, { rot: 270 }), f('table.coffee', 13.7, 10.9, { rot: 90 }),
    against(family, 'E', 'tv', 4.5, { gap: I }), against(family, 'W', 'piano.upright', 6.75, { gap: I }), against(family, 'E', 'bookshelf', 6.3, { gap: I }),
    against(family, 'S', 'toybox', 2.4, { gap: X }), f('beanbag', 14.3, 9.0), f('playmat', 12.6, 7.9, { w: 1.8, d: 1.6 }),
  );

  // ---- bays 4 to 6: the quiet wing
  const hall = R('hall', 'hall', rect(15.6, 6.0, 13.2, 2.4), { name: 'Gallery', note: 'Cupboards and drawings' });
  const hstore = R('hstore', 'storage', rect(28.8, 6.0, 2.4, 2.4), { name: 'Linen and cases' });
  const quiet = R('quiet', 'study', rect(15.6, 8.4, 4.8, 6.0), { name: 'Quiet room', note: 'Books, a stove, no screen' });
  const dressing = R('dressing', 'dressing', rect(24.0, 8.4, 2.8, 3.0), { name: 'Dressing room' });
  const ensuite = R('ensuite', 'bath', rect(24.0, 11.4, 2.8, 3.0), { name: 'Bath' });
  const main = R('main', 'bedroom', rect(26.8, 8.4, 4.4, 6.0), { name: 'Main bedroom', main: true, note: 'Across the gallery from the youngest' });
  const kbath = R('kbath', 'bath', rect(23.6, 2.0, 2.8, 4.0), { name: "Children's bath", note: 'A tub for two' });
  const hide = R('hide', 'nook', rect(23.6, 0, 2.8, 2.0), { name: 'The hide', note: 'A secret way between two rooms' });
  doors.push(
    door('hall', 'hstore', { kind: 'sliding', w: 0.9, at: [28.8, 7.2] }),
    door('hall', 'quiet', { w: 0.9, at: [16.5, 8.4], into: 'quiet' }),
    door('hall', 'kbath', { w: 0.85, at: [24.3, 6.0], into: 'kbath' }),
    door('hall', 'main', { w: 0.9, at: [27.6, 8.4], into: 'main' }),
    door('main', 'dressing', { kind: 'sliding', w: 0.85, at: [26.8, 9.9] }),
    door('main', 'ensuite', { kind: 'sliding', w: 0.8, at: [26.8, 12.6] }),
  );
  wins.push(win('quiet', 'S', { w: 3.0 }), win('ensuite', 'S', { w: 0.9, kind: 'high' }), win('main', 'S', { w: 2.8 }), win('hide', 'N', { w: 0.9 }));
  fur.push(
    // gallery: a wall of cupboards between the doors
    against(hall, 'S', 'cupboard', 1.8, { w: 2.8, gap: I }), against(hall, 'S', 'cupboard', 8.5, { w: 2.6, gap: I }), against(hall, 'N', 'bookshelf', 5.7, { w: 2.2, gap: I }),
    against(hstore, 'E', 'shelves', 0.3, { gap: X }),
    // quiet room
    against(quiet, 'W', 'bookshelf', 1.4, { w: 3.6, gap: I }), against(quiet, 'E', 'sofa.3', 1.9, { gap: I }), f('table.coffee', 18.4, 11.2, { rot: 90 }),
    f('armchair', 16.3, 12.7, { rot: 180 }), against(quiet, 'N', 'stove', 3.0, { gap: I }), against(quiet, 'S', 'windowseat', 2.6, { gap: X }),
    // dressing room and bath
    against(dressing, 'N', 'wardrobe', 0.3, { w: 2.2, gap: I }), against(dressing, 'W', 'wardrobe', 1.1, { gap: I }),
    f('bath', 24.0 + I, 11.55), against(ensuite, 'N', 'basin.double', 1.2, { gap: I }), against(ensuite, 'S', 'wc', 1.2, { gap: X }), f('shower', 25.8, 13.3),
    // main bedroom
    against(main, 'E', 'bed.king', 2.1, { gap: X }), against(main, 'E', 'bedside', 1.6, { gap: X }), against(main, 'E', 'bedside', 3.95, { gap: X }),
    f('armchair', 27.2, 13.1, { rot: 200 }), against(main, 'N', 'bookshelf', 2.3, { gap: I }), f('rug', 27.3, 10.3, { w: 1.6, d: 2.2 }),
    // children's bath: one wide tub, two basins
    f('bath', 23.75, 2.08, { rot: 90, w: 1.0, d: 1.9 }), against(kbath, 'W', 'basin.double', 1.4, { gap: I }), against(kbath, 'E', 'wc', 1.5, { gap: I }), f('shower', 25.42, 5.02),
    // the hide
    against(hide, 'N', 'windowseat', 'c', { gap: X }), f('beanbag', 24.5, 0.95),
  );

  // kitchen-side rooms of the quiet wing
  const kidRoom = (rid, x, w, nm, nt, o = {}) => {
    const r = R(rid, 'bedroom', rect(x, 0, w, 6.0), { name: nm, note: nt });
    wins.push(win(rid, 'N', { w: Math.min(3.0, w - 1.6) }));
    const bedX = o.bedWest ? x + I : x + w - (o.party ? X : I) - (o.bunk ? 1.0 : 0.9);
    fur.push(
      f(o.bunk ? 'bed.bunk' : 'bed.single', bedX, 2.7), against(r, 'N', 'desk', o.deskAt ?? 0.5, { gap: X }),
      o.shared ? against(r, 'S', 'wardrobe', 2.6, { gap: I }) : against(r, 'W', 'wardrobe', 2.0, { gap: I }),
      o.shared ? against(r, 'N', 'toybox', 3.3, { gap: X }) : against(r, 'S', 'bookshelf', o.shelfAt ?? 1.5, { gap: I }), f('beanbag', x + w / 2 - 0.3, 3.9),
    );
    return r;
  };
  if (Cc) {
    kidRoom('kid1', 15.6, 4.0, "Eldest's room", 'Furthest from the grown-ups', { bedWest: false, shelfAt: 1.6 });
    doors.push(door('hall', 'kid1', { w: 0.85, at: [16.3, 6.0], into: 'kid1' }));
    wins.push(win('kid1', 'W', { w: 1.6, at: [15.6, 2.0] }));
  } else {
    const play = R('play', 'playroom', rect(15.6, 0, 4.0, 6.0), { name: 'Play room', note: 'Opens to the outdoor room' });
    doors.push(door('hall', 'play', { kind: 'opening', w: 2.0, at: [17.6, 6.0] }), door('play', 'terrace', { kind: 'glazed', w: 2.0, at: [15.6, 3.2] }));
    wins.push(win('play', 'N', { w: 2.4 }));
    fur.push(
      f('den', 15.85, 0.3), f('playmat', 16.0, 2.3), against(play, 'E', 'desk.homework', 0.4, { gap: I }), against(play, 'E', 'shelves', 1.9, { gap: I }),
      against(play, 'E', 'toybox', 4.0, { gap: I }), against(play, 'S', 'toybox', 0.1, { w: 0.8, gap: I }), f('easel', 16.0, 4.4, { rot: 180 }),
    );
  }
  kidRoom(Cc ? 'kid2' : 'kid1', 19.6, 4.0, Cc ? 'Second room' : (D ? "Child's room" : "Older child's room"), 'Door into the hide', { shelfAt: 1.6, deskAt: 0.4 });
  doors.push(door('hall', Cc ? 'kid2' : 'kid1', { w: 0.85, at: [20.3, 6.0], into: Cc ? 'kid2' : 'kid1' }), door(Cc ? 'kid2' : 'kid1', 'hide', { kind: 'pocket', w: 0.75, at: [23.6, 1.3] }));
  if (D) {
    const studio = R('studio', 'studio', rect(26.4, 0, 4.8, 6.0), { name: 'Workshop and studio', note: 'The room a third child would have' });
    doors.push(door('hall', 'studio', { w: 0.9, at: [27.6, 6.0], into: 'studio' }));
    wins.push(win('studio', 'N', { w: 3.0 }));
    fur.push(
      against(studio, 'N', 'workbench', 1.4, { gap: X }), against(studio, 'E', 'toolwall', 0.5, { gap: X }), against(studio, 'E', 'shelves', 3.4, { gap: X }),
      f('easel', 28.8, 3.6, { rot: 120 }), f('sewing', 26.5, 2.6, { rot: 270 }), f('stool', 28.6, 1.2),
    );
  } else {
    kidRoom(Cc ? 'kid3' : 'kid2', 26.4, 4.8, Cc ? 'Room for the two youngest' : "Younger child's room", Cc ? 'Bunks now, one each later' : 'Within earshot of the main bedroom', { party: true, bunk: Cc, shared: Cc, deskAt: 1.4, shelfAt: 2.6 });
    doors.push(door('hall', Cc ? 'kid3' : 'kid2', { w: 0.85, at: [27.2, 6.0], into: Cc ? 'kid3' : 'kid2' }), door('hide', Cc ? 'kid3' : 'kid2', { kind: 'pocket', w: 0.75, at: [26.4, 1.3] }));
    if (Cc) fur.push(f('bed.single', 26.4 + I, 2.9));
  }
  // far-side room between the quiet room and the dressing room
  const spare = R('spare', Cc ? 'bedroom' : 'guest', rect(20.4, 8.4, 3.6, 6.0), Cc
    ? { name: 'Fourth room', note: 'For the one who wants the street side' }
    : { name: B ? 'Spare room' : 'Nursery, then spare room', note: B ? 'Cousins, sleepovers, sewing' : 'Next to the main bedroom while they are small' });
  doors.push(door('hall', 'spare', { w: 0.85, at: [21.2, 8.4], into: 'spare' }));
  wins.push(win('spare', 'S', { w: 2.2 }));
  fur.push(
    Cc ? [f('bed.single', 24.0 - I - 0.9, 10.6), against(spare, 'S', 'desk', 0.3, { gap: X })]
      : [against(spare, 'E', 'bed.double', 2.6, { gap: I }), kind === 'A' ? [f('bed.cot', 20.6, 12.7), f('rocker', 21.7, 13.0, { rot: 180 })] : against(spare, 'S', 'desk.homework', 0.3, { gap: X })],
    against(spare, 'W', 'wardrobe', 1.6, { gap: I }),
  );
  if (B) fur.push(against(hall, 'N', 'cupboard', 9.6, { w: 1.2, d: 0.45, gap: I }));

  const routes = kind === 'A' ? [route('morning', 'A school morning at home', [
    stop([28.4, 3.0], 'The youngest wakes; the main bedroom is four steps across the gallery', { time: '06:05' }),
    stop([17.4, 3.2], 'Play room: bricks out, and the door to the outdoor room open', { time: '06:15', via: [[27.2, 5.6], [27.2, 7.2], [17.6, 7.2]] }),
    stop([8.2, 1.6], 'Kettle on. Through the glass: the outdoor room, the play room, the court', { time: '06:20', via: [[17.6, 7.2], [13.0, 7.2], [9.6, 5.0]] }),
    stop([8.0, 12.6], 'Breakfast for four at the big table', { time: '07:10', via: [[9.6, 5.6], [9.3, 8.0]] }),
    stop([24.9, 4.4], 'Teeth, two at once', { time: '07:35', via: [[9.4, 7.3], [15.6, 7.2], [24.3, 7.2]] }),
    stop([1.6, 2.6], 'PE kit out of the dryer', { time: '07:50', via: [[24.3, 7.2], [15.6, 7.2], [6.0, 7.2], [1.0, 6.6]] }),
    stop([2.2, 7.4], 'Boots on at the bench, coats off the pegs', { time: '07:55', via: [[0.9, 5.4]] }),
    stop([0.3, 7.5], 'Out onto the landing', { time: '08:00' }),
  ])] : B ? [route('gran', 'Gran lives in the suite', [
    stop([1.0, 13.3], 'Wakes in her own room, with her own front door', { time: '07:00' }),
    stop([4.4, 12.3], 'Tea from her own kettle', { time: '07:10' }),
    stop([8.0, 12.6], 'Through the inner door to breakfast at the big table', { time: '07:40', via: [[0.8, 11.4], [0.8, 8.0], [5.0, 7.2], [6.2, 8.4]] }),
    stop([13.6, 2.4], 'Coffee in the outdoor room while the children play', { time: '10:00', via: [[9.6, 7.0], [9.9, 3.6]] }),
    stop([0.3, 9.8], 'Out by her own door to the landing, and down to the garden', { time: '11:00', via: [[9.9, 3.6], [8.0, 7.2], [0.8, 8.0], [0.8, 9.8]] }),
  ])] : [];

  const notes = [note('Landing', [-0.2, 5.0])].slice(1);
  return unit({ id, name, occupants, description, outline: rect(0, 0, SL, C), rooms, doors, windows: wins.filter(Boolean), furniture: fur, notes, routes });
}

const A = home({ id: 'A', kind: 'A', name: 'Court house', occupants: 4,
  description: 'The reference home, for two adults and two children. A loud half and a quiet half with a door between them: kitchen, outdoor room, big table and family room at the landing end; a play room, two children’s rooms joined by a hide, a quiet room, a nursery-then-spare room and the main bedroom beyond.' });
const Bu = home({ id: 'B', kind: 'B', name: 'Three-generation house', occupants: 5,
  description: 'The court house with a suite by the landing instead of the study and store: a bed-sitting room with its own shower, kitchenette and its own front door, and a second door into the family’s entry. For a grandparent, or for the teenager who wants distance.' });
const Cu = home({ id: 'C', kind: 'C', name: 'Long-table house', occupants: 6,
  description: 'For five or six. The play room and the nursery become bedrooms, so there are four children’s rooms (one with bunks for the two youngest), and the family room does the playing.' });
const Du = home({ id: 'D', kind: 'D', name: 'Workshop house', occupants: 3,
  description: 'For three. One child’s room with the hide, a play room, and the room a second child would have is a workshop and studio. Used on the south wing, turned so the kitchen and outdoor room face the sun and the family room faces the court.' });

// ================================================================ CORNER HOUSES (stairs, lifts, landings)
// Drawn for the north-west corner: the outer walls are west (x = 0) and north (y = 0); the two front doors are
// in the east wall (a north or south wing home) and the south wall (a west or east wing home).
const CORNERS = {
  nw: { key: 'nw', word: 'North-west', fr: frame({ W: C, H: C, at: [0, 0] }) },
  ne: { key: 'ne', word: 'North-east', fr: frame({ W: C, H: C, at: [FAR, 0], mirror: 'x' }) },
  sw: { key: 'sw', word: 'South-west', fr: frame({ W: C, H: C, at: [0, FAR], mirror: 'y' }) },
  se: { key: 'se', word: 'South-east', fr: frame({ W: C, H: C, at: [FAR, FAR], mirror: 'xy' }) },
};
const cornerList = Object.values(CORNERS);
const cores = cornerList.flatMap(({ key, word, fr }) => [
  core(`st1-${key}`, 'stair', fr.R(0, 0, 2.8, 6.0), { name: 'Stair' }),
  core(`lf-${key}`, 'lift', fr.R(2.8, 0, 4.8, 2.6), { cars: 2, name: 'Lifts' }),
  core(`st2-${key}`, 'stair', fr.R(7.6, 0, 6.8, 2.8), { name: 'Stair' }),
  core(`rs-${key}`, 'riser', fr.R(12.8, 2.8, 1.6, 1.2), { name: 'Riser' }),
]);
const lobbyParts = (fr) => [fr.R(2.8, 2.6, 4.8, 1.4), fr.R(7.6, 2.8, 5.2, 1.2), fr.R(2.8, 4.0, 11.6, 2.0)];
const coreDoors = ({ key, fr }, lobby) => [
  door(lobby, `st1-${key}`, { w: 1.0, at: fr.P([2.8, 5.0]), into: `st1-${key}` }),
  door(lobby, `st2-${key}`, { w: 1.0, at: fr.P([9.6, 2.8]), into: `st2-${key}` }),
  door(lobby, `lf-${key}`, { kind: 'sliding', w: 1.1, at: fr.P([4.1, 2.6]) }),
  door(lobby, `lf-${key}`, { kind: 'sliding', w: 1.1, at: fr.P([6.4, 2.6]) }),
];

const LANDING = {
  nw: { name: 'Book landing', note: 'Take one, leave one', host: 'The two households on the floor',
    extra: [f('bookshelf', 0.9, 14.4 - X - 0.35, { rot: 180, w: 2.6 }), f('armchair', 1.0, 11.4, { rot: 90 }), f('armchair', 2.9, 12.6, { rot: 180 }), f('table.side', 2.1, 11.7), f('rug', 0.8, 11.0, { w: 3.2, d: 2.4 })] },
  ne: { name: 'Play landing', note: 'Slippers-only soft play', host: 'The two households on the floor',
    extra: [f('playmat', 0.8, 10.2), f('playmat', 2.8, 10.2), f('den', 0.9, 12.4), f('toybox', 2.8, 14.4 - X - 0.5, { rot: 180 }), f('beanbag', 3.0, 12.2)] },
  sw: { name: 'Garden landing', note: 'Seedlings and a potting bench', host: 'The two households on the floor',
    extra: [f('herbbed.high', 0.9, 10.6), f('herbbed.high', 2.3, 10.6), f('sink.utility', 3.6, 13.6, { rot: 180 }), f('planter', 0.8, 13.6, { rot: 180 }), f('tree.small', 3.4, 10.4)] },
  se: { name: 'Making landing', note: 'Glue, thread, a mending pile', host: 'The two households on the floor',
    extra: [f('workbench', 0.9, 13.45, { rot: 180 }), f('sewing', 0.8, 10.6, { rot: 270 }), f('shelves', 2.6, 13.75, { rot: 180, w: 1.2 }), f('stool', 2.4, 12.6), f('stool', 1.4, 12.6)] },
};
// Furniture every landing has (local frame): a table by the window, a toddler corner outside the front doors,
// a bench and pram parking. The paths from the two doors to the lifts stay clear.
const landingCommon = [
  f('table.round', 0.9, 6.9), f('plant', 0.4, 9.3), f('plant', 3.4, 6.3),
  f('playmat', 9.2, 10.4), f('playhouse', 11.4, 10.6), f('toybox', 14.4 - X - 0.5, 10.7, { rot: 90 }), f('beanbag', 9.8, 12.6),
  f('bench', 14.4 - X - 0.45, 12.2, { rot: 90 }), f('pram', 11.0, 13.5, { rot: 90 }), f('pram', 12.2, 13.5, { rot: 90 }), f('plant', 13.6, 13.7),
];

// ================================================================ SKY PARKS
// A park fills one slot, 31.2 x 14.4 m and three storeys (10.8 m) high, open to the court on one long side and
// to the street on the other behind sliding glass. Local frame: x = 0 is the landing end, y = 0 is the court side.
const SLOT = {
  n1: { at: [C, 0], mirror: 'y', corner: 'nw', word: 'north-west' },
  n2: { at: [MID, 0], mirror: 'xy', corner: 'ne', word: 'north-east' },
  e1: { at: [FAR, C], mirror: 'y', rot: 90, corner: 'ne', word: 'east, north end' },
  e2: { at: [FAR, MID], mirror: 'xy', rot: 90, corner: 'se', word: 'east, south end' },
  s1: { at: [MID, FAR], mirror: 'x', corner: 'se', word: 'south-east', sun: 'xy' },
  s2: { at: [C, FAR], mirror: '', corner: 'sw', word: 'south-west', sun: 'y' },
  w1: { at: [0, MID], mirror: 'x', rot: 90, corner: 'sw', word: 'west, south end' },
  w2: { at: [0, C], mirror: '', rot: 90, corner: 'nw', word: 'west, north end' },
};
const slotFrame = (k) => frame({ W: SL, H: C, at: SLOT[k].at, mirror: SLOT[k].mirror, rot: SLOT[k].rot || 0 });
const slotRect = (k) => slotFrame(k).R(0, 0, SL, C);

// the under-fives' corner by the landing door, the same in every park
const toddlerCorner = [
  f('sandpit', 1.0, 0.5), f('playhouse', 5.6, 0.8), f('bench.park', 1.4, 7.6), f('bench.park', 5.6, 6.8, { rot: 180 }),
  f('swing', 1.0, 10.8), f('playmat', 5.4, 10.6), f('tree.small', 4.6, 8.0),
  f('hedge', 8.6, 0.5, { rot: 90 }), f('hedge', 8.6, 6.6, { rot: 90, w: 2.2 }), f('hedge', 8.6, 8.9, { rot: 90 }), f('hedge', 8.6, 11.4, { rot: 90 }),
];
const farBank = [f('hedge', 30.3, 0.6, { rot: 90, d: 0.7 }), f('hedge', 30.3, 3.2, { rot: 90, d: 0.7 }), f('hedge', 30.3, 5.8, { rot: 90, d: 0.7 }), f('hedge', 30.3, 8.4, { rot: 90, d: 0.7 }), f('hedge', 30.3, 11.0, { rot: 90, d: 0.7 })];
const PARKS = {
  water: { name: 'Sand and water garden', note: 'Paddling, pumps and a beach', host: 'Park keeper, mornings; parents’ rota',
    notes: [['Paddling pool, 20 cm', [18.0, 1.2]], ['The beach', [14.0, 13.6]], ['Under-fives', [4.4, 4.6]]],
    items: [f('fountain', 10.4, 1.6), f('pool', 13.2, 1.7, { w: 9.6, d: 3.0 }), f('sandpit', 10.4, 7.2, { w: 7.2, d: 5.6 }), f('lawn', 23.6, 0.9, { w: 6.2, d: 5.4 }),
      f('tree', 19.2, 6.4), f('tree', 26.4, 8.6), f('tree.small', 22.8, 11.6), f('tree.small', 28.2, 1.4), f('pergola', 18.6, 10.2, { w: 3.6, d: 3.2 }), f('table.round', 19.3, 10.7),
      f('bench.park', 23.6, 6.9), f('bench.park', 14.4, 5.3), f('lounger', 24.6, 2.4), f('lounger', 25.8, 2.4)] },
  ball: { name: 'Ball court', note: 'Netted to the ceiling', host: 'Booked by chalk on the board',
    notes: [['Five-a-side, 18 × 11 m, nets on all sides', [20.4, 7.2]], ['Under-fives', [4.4, 4.6]], ['Wheels lane round the court', [20.0, 13.6]]],
    items: [f('lawn', 11.4, 1.5, { w: 18.0, d: 11.0 }), f('bench.park', 10.0, 2.0, { rot: 270 }), f('bench.park', 10.0, 10.0, { rot: 270 }), f('pingpong', 9.6, 5.6, { w: 1.5, d: 2.7 }),
      f('hopscotch', 29.9, 2.0), f('hopscotch', 29.9, 8.2)] },
  hill: { name: 'Hill and orchard', note: 'Roll down it; pick from it', host: 'Orchard club, Sundays',
    notes: [['The hill, 1.8 m: tree roots inside', [15.0, 12.9]], ['Under-fives', [4.4, 4.6]], ['Apples, plums, a fig', [25.4, 0.9]]],
    items: [f('lawn', 10.0, 1.6, { w: 9.2, d: 10.2 }), f('slide', 14.0, 3.6), f('tree', 11.0, 2.4), array(f('tree.small', 20.6, 1.4), { nx: 4, ny: 2, dx: 2.5, dy: 3.4 }),
      f('trampoline', 20.4, 9.6), f('seesaw', 24.6, 11.2, { rot: 90 }), f('herbbed', 28.2, 9.2), f('herbbed', 26.6, 9.2), f('bench.park', 20.2, 8.0), f('bench.park', 15.8, 12.9, { rot: 180 })] },
  wood: { name: 'Den wood', note: 'Sticks, tarps, rope, mud', host: 'Playworker, after school',
    notes: [['Loose parts shed', [28.0, 13.6]], ['Under-fives', [4.4, 4.6]], ['Camp circle', [23.2, 9.6]], ['Birch and hazel in 1.2 m of soil', [20.0, 13.6]]],
    items: [array(f('tree', 10.2, 0.9), { nx: 5, ny: 2, dx: 4.0, dy: 7.6 }), f('tree.small', 13.0, 5.6), f('tree.small', 21.4, 3.6), f('tree.small', 26.8, 5.2), f('tree.small', 17.0, 11.6),
      f('den', 11.2, 4.4), f('den', 15.4, 2.6), f('den', 18.6, 8.2), f('den', 24.6, 1.8), f('climber', 14.0, 7.6), f('firepit', 22.6, 6.6), f('bench', 21.6, 8.4, { w: 1.4 }), f('bench', 24.2, 6.4, { rot: 90, w: 1.4 }),
      f('playhouse', 27.6, 9.2), f('shelves', 27.0, 13.3, { rot: 180, w: 3.0 }), f('raintank', 10.0, 12.0)] },
  nest: { name: 'Nest garden', note: 'Small, soft and fenced', host: 'Nursery uses it till three',
    notes: [['Under-fives all the way along', [15.6, 6.4]], ['Parents’ table', [24.6, 5.0]]],
    items: [f('sandpit', 10.4, 0.8, { w: 5.0, d: 4.2 }), f('playhouse', 16.6, 1.0), f('playhouse', 16.6, 3.4), f('playmat', 10.6, 6.6, { w: 3.0, d: 2.4 }), f('slide', 14.6, 7.4, { w: 0.8, d: 2.6 }),
      f('seesaw', 12.0, 10.4, { rot: 90 }), f('swing', 16.4, 10.6), f('table.round', 23.6, 1.6), f('lawn', 20.4, 7.4, { w: 8.4, d: 5.6 }), f('tree.small', 20.8, 1.2), f('tree.small', 27.6, 2.4), f('tree', 24.2, 8.6),
      f('herbbed.high', 28.6, 5.4), f('bench.park', 20.6, 5.6), f('bench.park', 26.0, 13.4, { rot: 180 }), f('trampoline', 20.8, 8.2, { w: 2.0, d: 2.0 })] },
  climb: { name: 'Climbing and bounce hall', note: 'Wall to 9 m, ropes, nets', host: 'Climbing club, Tuesdays and Saturdays',
    notes: [['Climbing wall on the neighbour’s side', [28.4, 7.2]], ['Under-fives', [4.4, 4.6]], ['Ball cage', [22.4, 12.6]]],
    items: [f('climber', 10.6, 0.8), f('climber', 14.4, 0.8), f('trampoline', 10.4, 9.8), f('trampoline', 14.2, 9.8), f('pingpong', 11.0, 5.2, { rot: 90, w: 1.5, d: 2.7 }), f('pingpong', 15.0, 5.2, { rot: 90, w: 1.5, d: 2.7 }),
      f('lawn', 18.8, 6.4, { w: 9.2, d: 7.2 }), array(f('mat', 19.4, 1.2), { nx: 6, dx: 1.2 }), f('bench.park', 19.0, 4.6), f('bench.park', 23.0, 4.6), f('toolwall', 30.0, 2.0, { rot: 90, w: 10.4, d: 0.5 })] },
};

// ================================================================ DWELLING FLOORS
// Three neighbourhoods of three floors. On the lowest floor of each, two slots are park; on the two floors above
// those slots are open air over the park.
const TYPE = { n1: 'A', n2: 'C', e1: 'A', e2: 'B', s1: 'D', s2: 'D', w1: 'A', w2: 'C' };
function dwelling({ id, name, levels, parks, below, description }) {
  const out = Object.keys(parks || below);
  const units = Object.keys(SLOT).filter((k) => !out.includes(k)).map((k) => {
    const s = SLOT[k];
    return place(TYPE[k], { at: s.at, rot: s.rot || 0, mirror: (s.sun ?? s.mirror) || null, label: `${TYPE[k]} ${s.word}` });
  });
  const spaces = [], doors = [], windows = [], furniture = [], notes = [];
  for (const c of cornerList) {
    const { key, fr } = c, L = LANDING[key];
    spaces.push(
      space(`lb-${key}`, 'lobby', lobbyParts(fr), { name: 'Lift lobby', label: false }),
      space(`ld-${key}`, 'landing', fr.R(0, 6.0, C, 8.4), { name: L.name, note: L.note, host: L.host }),
    );
    doors.push(open(`lb-${key}`, `ld-${key}`), coreDoors(c, `lb-${key}`));
    windows.push(win(`ld-${key}`, fr.E('W'), { w: 6.0 }));
    furniture.push(fr.F(landingCommon), fr.F(L.extra));
  }
  for (const k of out) {
    const s = SLOT[k], fr = slotFrame(k), ld = `ld-${s.corner}`;
    // which wall of the landing room faces this slot: its south wall (east and west wings) or its east wall (south wing)
    const cfr = CORNERS[s.corner].fr, edge = cfr.E(s.rot ? 'S' : 'E');
    if (parks && parks[k]) {
      const p = PARKS[parks[k]];
      spaces.push(space(`park-${k}`, 'park', slotRect(k), { name: p.name, note: p.note, host: p.host, planting: 0.35 }));
      doors.push(door(ld, `park-${k}`, { kind: 'double', w: 2.4, at: fr.P([0, 5.2]) }));
      windows.push(win(`park-${k}`, fr.E('N'), { full: true }), win(`park-${k}`, fr.E('S'), { full: true }));
      furniture.push(fr.F(toddlerCorner), fr.F(farBank), fr.F(p.items));
      for (const [t, at] of p.notes) notes.push(note(t, fr.P(at)));
    } else {
      spaces.push(space(`void-${k}`, 'void', slotRect(k), { name: 'Open over the park', note: 'Look down from the landing', label: false }));
      windows.push(win(ld, edge, { w: 6.0, at: fr.P([0, 5.2]) }));
      // the tops of the park's trees, seen from above
      furniture.push(fr.F([...toddlerCorner, ...flat([PARKS[below[k]].items])].filter((it) => it.kind.startsWith('tree'))));
      notes.push(note(`${PARKS[below[k]].name} below`, fr.P([15.6, 9.4])));
    }
  }
  return floor({ id, name, levels, height: 3.6, description, units, spaces, doors, windows, furniture, notes });
}

// The two loud parks stand on level 1, over the feast hall, workshop and music room; the gardens above have homes under them.
const G1 = { s2: 'climb', e1: 'ball' }, G2 = { s1: 'hill', w2: 'wood' }, G3 = { s2: 'water', e1: 'nest' };
const hoodText = (n, a, b) => `Neighbourhood ${n}: six homes a floor on three floors, eighteen households, sharing the ${a} and the ${b}. Two front doors to a landing; every landing is a room with a window.`;
const g1a = dwelling({ id: 'g1a', name: 'First neighbourhood, park floor', levels: 1, parks: G1, description: hoodText('one (levels 1 to 3)', 'climbing and bounce hall (south-west)', 'ball court (north-east)') + ' The two loud parks are here on purpose: under them are the feast hall, the workshop and the music room, not bedrooms.' });
const g1b = dwelling({ id: 'g1b', name: 'First neighbourhood, upper floors', levels: [2, 3], below: G1, description: 'Levels 2 and 3. The same six homes; where the parks are, the landings look down into them through a glass wall.' });
const g2a = dwelling({ id: 'g2a', name: 'Second neighbourhood, park floor', levels: 4, parks: G2, description: hoodText('two (levels 4 to 6)', 'hill and orchard (south-east)', 'den wood (north-west)') + ' The parks move to the other two corners, so every stair has a park within three floors.' });
const g2b = dwelling({ id: 'g2b', name: 'Second neighbourhood, upper floors', levels: [5, 6], below: G2, description: 'Levels 5 and 6, over the hill and the wood.' });
const g3a = dwelling({ id: 'g3a', name: 'Third neighbourhood, park floor', levels: 7, parks: G3, description: hoodText('three (levels 7 to 9)', 'sand and water garden (south-west, in the sun)', 'nest garden for the under-fives (north-east)') });
const g3b = dwelling({ id: 'g3b', name: 'Third neighbourhood, upper floors', levels: [8, 9], below: G3, description: 'Levels 8 and 9, the top homes, under the roof gardens.' });

// ================================================================ GROUND FLOOR
// Corner entrance houses (lobby, pram store, mud room), a gate and a bike store beside each on the north and
// south wings, and the shared rooms. Everything opens to the court.
const gSpaces = [], gDoors = [], gWins = [], gFur = [], gNotes = [];
for (const c of cornerList) {
  const { key, word, fr } = c;
  const lb = `gl-${key}`, gate = `gate-${key}`, bikes = `bikes-${key}`, mudr = `mud-${key}`, pram = `pram-${key}`;
  gSpaces.push(
    space(lb, 'lobby', [...lobbyParts(fr), fr.R(0, 6.0, C, 3.6), fr.R(4.8, 9.6, 4.8, 4.8)], { name: `${word} door`, note: 'Post, notices, a bench' }),
    space(pram, 'store', fr.R(0, 9.6, 4.8, 4.8), { name: 'Pram store', note: 'Prams, buggies, scooters' }),
    space(mudr, 'utility', fr.R(9.6, 9.6, 4.8, 4.8), { name: 'Mud room', cat: 'commons', note: 'Hose, boot racks, drying pegs' }),
    space(gate, 'gallery', fr.R(C, 0, 5.2, C), { name: `${word} gate`, note: 'Street to court, on foot' }),
    space(bikes, 'bikestore', fr.R(C + 5.2, 0, 5.2, C), { name: 'Bike store', note: 'Thirty bikes and three cargo bikes' }),
  );
  gDoors.push(
    coreDoors(c, lb),
    door(lb, 'out', { kind: 'double', w: 1.8, at: fr.P([0, 7.8]) }),
    door(lb, gate, { kind: 'double', w: 1.8, at: fr.P([C, 7.8]) }),
    door(mudr, gate, { w: 1.0, at: fr.P([C, 12.6]), into: mudr }),
    door(mudr, lb, { w: 1.0, at: fr.P([9.6, 11.4]), into: lb }),
    door(pram, lb, { kind: 'sliding', w: 1.4, at: fr.P([4.8, 12.0]) }),
    door(gate, 'out', { kind: 'opening', w: 3.6, at: fr.P([C + 2.6, 0]) }),
    door(gate, 'out', { kind: 'opening', w: 3.6, at: fr.P([C + 2.6, C]) }),
    door(bikes, gate, { kind: 'double', w: 1.8, at: fr.P([C + 5.2, 9.0]) }),
  );
  gWins.push(win(lb, fr.E('W'), { w: 1.2, at: fr.P([0, 6.6]) }));
  gFur.push(fr.F([
    f('mailboxes', 5.2, 9.6 - 0.3 - 0.02, { rot: 180, w: 3.6 }), f('bench', 9.0, 6.2, { w: 2.4 }), f('plant', 0.5, 9.0), f('plant', 13.7, 6.3),
    array(f('pram', 0.4, 10.0, { rot: 90 }), { nx: 2, ny: 4, dx: 1.4, dy: 1.0 }), f('pram', 3.4, 10.0), f('pram', 3.4, 11.6), f('pram', 3.4, 13.0),
    f('bootbench', 9.9, 9.75, { w: 2.4 }), f('sink.utility', 13.6, 10.2, { rot: 90 }), f('coats', 9.75, 12.2, { rot: 270, w: 1.8 }), f('airer', 11.0, 13.6, { rot: 180 }),
    array(f('bikerack', C + 5.5, 0.6), { nx: 1, ny: 3, dx: 0, dy: 2.5 }), array(f('bikerack', C + 5.5, 10.2), { ny: 2, dy: 2.1 }), array(f('bike', C + 8.6, 0.6, { w: 0.8, d: 2.4 }), { ny: 3, dy: 2.6 }),
    f('workbench', C + 8.3, 10.6, { rot: 90, w: 1.6 }),
  ]));
  gNotes.push(note('No vehicles past here', fr.P([C + 2.6, 1.4])));
}
const G = (id, type, r, opts) => { const s = space(id, type, rect(...r), opts); gSpaces.push(s); return s; };
// ---- north wing: nursery and school rooms, facing south onto the court
const B1 = C + 10.4; // 24.8: first wall after gate and bikes
G('nursery', 'nursery', [B1, 0, 20.8, C], { name: 'Nursery', note: 'Six months to five; its own garden in the court', host: 'Two nursery teachers and a parents’ rota' });
G('class1', 'classroom', [MID, 0, 10.4, C], { name: 'School room, sixes to eights', note: 'Mixed ages, 20 children', host: 'The cluster school' });
G('class2', 'classroom', [MID + 10.4, 0, 10.4, C], { name: 'School room, nines to elevens', note: 'Door straight to the court', host: 'The cluster school' });
gDoors.push(door('nursery', 'out', { kind: 'double', w: 1.8, at: [36.0, C] }), door('nursery', 'out', { w: 1.0, at: [34.2, 0] }), door('class1', 'out', { kind: 'double', w: 1.6, at: [50.8, C] }), door('class2', 'out', { kind: 'double', w: 1.6, at: [61.2, C] }), door('class1', 'class2', { w: 1.0, at: [56.0, 10.0] }));
gWins.push(win('nursery', 'S', { w: 6.0, at: [29.5, C] }), win('nursery', 'S', { w: 5.0, at: [41.5, C] }), win('nursery', 'N', { w: 6.0, at: [40.0, 0] }), win('class1', 'N', { w: 6.0 }), win('class1', 'S', { w: 3.0, at: [47.8, C] }), win('class2', 'N', { w: 6.0 }), win('class2', 'S', { w: 3.0, at: [64.6, C] }));
gFur.push(
  array(f('cot', 25.3, 0.6), { nx: 5, dx: 1.1 }), f('rocker', 31.6, 0.8), f('playmat', 25.4, 4.2), f('playmat', 27.8, 4.2), f('playhouse', 25.4, 8.0), f('toybox', 25.0, 12.0, { rot: 270 }), f('toybox', 25.0, 10.6, { rot: 270 }),
  f('table.round', 31.0, 5.4), f('table.round', 34.4, 8.4), f('climber', 38.6, 4.2), f('bookshelf', 36.0, 0.3, { w: 3.0 }), f('beanbag', 37.0, 1.2), f('beanbag', 38.2, 1.4), f('counter', 42.0, 0.3, { w: 3.0 }), f('sink', 42.6, 0.3),
  f('easel', 43.6, 6.0), f('easel', 43.6, 7.4), array(f('coats', 43.0, 13.9, { rot: 180 }), { nx: 2, dx: 1.3 }), f('den', 39.0, 9.6),
  array(f('schooldesk', 46.6, 3.2), { nx: 4, ny: 3, dx: 2.2, dy: 2.2 }), f('blackboard', 48.4, 0.25, { w: 4.8 }), f('bookshelf', 45.85, 10.2, { rot: 270, w: 3.0 }), f('rug', 46.6, 10.4, { w: 3.0, d: 2.6 }), f('beanbag', 47.4, 11.2), f('desk', 53.6, 11.6, { rot: 180 }),
  array(f('schooldesk', 57.0, 3.2), { nx: 4, ny: 3, dx: 2.2, dy: 2.2 }), f('blackboard', 58.8, 0.25, { w: 4.8 }), f('bookshelf', 66.05, 9.4, { rot: 90, w: 3.0 }), f('table.round', 57.2, 10.6), f('desk', 63.0, 11.6, { rot: 180 }),
);
// ---- east wing: tool library, workshop, music | toy and kit library, art and science room, swap shop
const EY = (i) => C + 10.4 * i;
G('toollib', 'toollibrary', [FAR, EY(0), C, 10.4], { name: 'Tool library', note: 'Drills, ladders, a sewing machine, the wallpaper table', host: 'Workshop steward' });
G('workshop', 'makerspace', [FAR, EY(1), C, 10.4], { name: 'Workshop', note: 'Wood, bikes, mending; children’s bench at 60 cm', host: 'Workshop steward and Saturday repair crew' });
G('music', 'music', [FAR, EY(2), C, 10.4], { name: 'Music room', note: 'Box in a box; lessons after school', host: 'Music teachers, by the hour' });
G('toylib', 'toylibrary', [FAR, EY(3), C, 10.4], { name: 'Toy and kit library', note: 'Train sets, skis, tents, car seats, costumes', host: 'Librarian, afternoons' });
G('artsci', 'classroom', [FAR, EY(4), C, 10.4], { name: 'Art and science room', note: 'Sinks, a kiln, microscopes', host: 'The cluster school; open studio at weekends' });
G('swap', 'shop', [FAR, EY(5), C, 10.4], { name: 'Swap shop', note: 'Outgrown coats, boots and bikes', host: 'Run by the twelve-year-olds on Saturdays' });
for (const [id, y] of [['toollib', 19.6], ['workshop', 30.0], ['music', 40.4], ['toylib', 50.8], ['artsci', 61.2], ['swap', 71.6]]) {
  gDoors.push(door(id, 'out', { kind: 'double', w: 1.6, at: [FAR, y] }));
  gWins.push(win(id, 'W', { w: 2.4, at: [FAR, y - 3.0] }), win(id, 'E', { w: 5.0 }));
}
gDoors.push(door('toollib', 'workshop', { kind: 'double', w: 1.6, at: [84.0, EY(1)] }), door('toollib', 'gl-ne', { w: 1.0, at: [84.0, C] }), door('swap', 'gl-se', { w: 1.0, at: [84.0, FAR] }));
gFur.push(
  array(f('shelves', 78.0, 15.6, { rot: 90, w: 3.2 }), { nx: 4, dx: 2.4 }), f('toolwall', 80.0, 14.6, { w: 6.0 }), f('reception', 86.6, 20.6, { rot: 90, w: 2.0 }), f('shelves', 90.5, 15.0, { rot: 90, w: 3.6 }),
  array(f('workbench', 78.6, 26.4), { nx: 2, ny: 2, dx: 3.4, dy: 2.6 }), f('tablesaw', 87.6, 26.2), f('lathe', 86.6, 29.6), f('workbench', 87.0, 32.6, { w: 1.4, d: 0.6 }), f('toolwall', 80.0, 34.75, { rot: 180, w: 5.0 }), f('bike', 85.6, 31.8, { rot: 90 }),
  f('piano.grand', 78.4, 36.4), f('drums', 87.6, 36.6), array(f('chair', 81.8, 39.6), { nx: 5, ny: 2, dx: 0.9, dy: 1.1 }), f('piano.upright', 88.0, 43.9, { rot: 180 }), f('shelves', 78.2, 44.9, { rot: 180, w: 3.0 }), f('rug', 81.4, 39.0, { w: 4.8, d: 3.0 }),
  array(f('shelves', 78.0, 46.8, { rot: 90, w: 3.2 }), { nx: 4, dx: 2.4 }), f('reception', 86.8, 52.4, { rot: 90, w: 2.0 }), f('playmat', 80.4, 52.6), f('toybox', 78.0, 54.6), f('toybox', 79.4, 54.6), f('bike', 88.6, 46.6, { w: 0.5, d: 1.2 }), f('pram', 89.6, 46.6), f('den', 83.4, 53.6),
  array(f('workbench', 78.6, 57.6, { w: 2.4, d: 1.0 }), { nx: 2, ny: 2, dx: 3.6, dy: 2.8 }), f('kiln', 89.8, 57.0), f('sink.utility', 90.4, 60.0, { rot: 90 }), f('sink.utility', 90.4, 61.0, { rot: 90 }), array(f('easel', 86.6, 62.8), { nx: 3, dx: 1.2 }), f('shelves', 78.0, 65.75, { rot: 180, w: 4.0 }),
  array(f('shelves', 78.0, 67.6, { rot: 90, w: 3.0 }), { nx: 3, dx: 2.6 }), f('reception', 86.4, 72.6, { rot: 90, w: 2.0 }), array(f('coats', 85.6, 66.9, { w: 1.6 }), { nx: 3, dx: 1.8 }), f('bike', 89.6, 73.2), f('bike', 88.8, 73.2), f('mirrorwall', 79.6, 76.5, { rot: 180, w: 3.0 }),
);
// ---- south wing: the feast kitchen and hall, guest suites
G('feastkitchen', 'sharedkitchen', [B1, FAR, 5.2, C], { name: 'Feast kitchen', note: 'Six can cook at once; the jam pans live here', host: 'Whoever booked the hall; cook on Fridays' });
G('feasthall', 'dining', [B1 + 5.2, FAR, 15.6, C], { name: 'Feast hall', note: 'Birthdays, Friday supper, 72 at table', host: 'Booked by households; Friday supper is everyone’s' });
gDoors.push(door('feastkitchen', 'feasthall', { kind: 'opening', w: 3.0, at: [30.0, 82.0] }), door('feasthall', 'out', { kind: 'double', w: 2.4, at: [34.0, FAR] }), door('feasthall', 'out', { kind: 'double', w: 2.4, at: [41.6, FAR] }), door('feastkitchen', 'out', { w: 1.0, at: [27.4, RING] }), door('feastkitchen', 'out', { w: 1.0, at: [27.4, FAR] }));
gWins.push(win('feasthall', 'S', { full: true }), win('feasthall', 'N', { w: 2.4, at: [37.8, FAR] }), win('feastkitchen', 'S', { w: 2.0, at: [26.2, RING] }));
gFur.push(
  f('counter', 25.0, 78.2, { rot: 270, w: 5.6 }), f('range', 25.0, 79.0, { rot: 270 }), f('range', 25.0, 80.4, { rot: 270 }), f('sink', 25.0, 82.0, { rot: 270 }), f('fridge', 25.0, 84.4, { rot: 270 }), f('fridge', 25.0, 85.2, { rot: 270 }), f('oven', 25.0, 86.2, { rot: 270 }), f('oven', 25.0, 86.9, { rot: 270 }),
  f('island', 27.2, 79.4, { rot: 90, w: 3.0 }), f('island', 27.2, 84.0, { rot: 90, w: 3.0 }), f('kitchen.pass', 29.2, 86.4, { rot: 90 }),
  array(f('table.long', 31.6, 78.0), { nx: 3, ny: 3, dx: 4.4, dy: 2.6 }), f('piano.upright', 44.3, 86.6, { rot: 90 }), f('stage', 31.5, 86.0, { w: 4.4, d: 4.8 }), f('bench', 37.0, 90.4, { rot: 180, w: 2.4 }), f('bench', 40.4, 90.4, { rot: 180, w: 2.4 }),
);
for (let i = 0; i < 4; i++) {
  const x = MID + 5.2 * i, id = `guest${i + 1}`;
  gSpaces.push(
    space(id, 'guestsuite', [rect(x, FAR, 5.2, 4.8), rect(x + 2.4, FAR + 4.8, 2.8, 2.4), rect(x, FAR + 7.2, 5.2, 7.2)], { name: `Guest suite ${i + 1}`, note: i === 0 ? 'Front door on the court; a week or a month' : 'Step-free, level shower' }),
    space(`${id}b`, 'bath', rect(x, FAR + 4.8, 2.4, 2.4), { name: 'Shower', label: false }),
  );
  gDoors.push(door(id, 'out', { w: 1.0, at: [x + 1.0, FAR] }), door(id, `${id}b`, { kind: 'sliding', w: 0.9, at: [x + 2.4, FAR + 6.0] }));
  gWins.push(win(id, 'N', { w: 2.2, at: [x + 3.4, FAR] }), win(id, 'S', { w: 2.6, at: [x + 2.6, RING] }));
  gFur.push(
    f('sofa.2', x + 0.3, FAR + 3.6, { rot: 180 }), f('table.cafe', x + 3.9, FAR + 0.6), f('counter', x + 5.2 - 0.75, FAR + 2.6, { rot: 90, w: 1.8 }), f('sink', x + 5.2 - 0.75, FAR + 2.8, { rot: 90, w: 0.6 }),
    f('shower.level', x + 0.15, FAR + 4.9), f('wc', x + 1.7, FAR + 5.0, { rot: 0 }), f('basin', x + 1.5, FAR + 6.6, { rot: 180 }),
    f('bed.queen', x + 1.8, RING - 2.4, { rot: 180 }), f('bedside', x + 1.3, RING - 0.8, { rot: 180 }), f('bedside', x + 3.45, RING - 0.8, { rot: 180 }), f('wardrobe', x + 0.2, FAR + 7.4, { rot: 270 }), f('armchair', x + 4.1, FAR + 7.6), f('turn', x + 2.9, FAR + 8.6),
  );
}
// ---- west wing: plant and recycling, the big room | homework library, parents' quiet room, laundry and cafe
G('plantroom', 'plant', [0, C, C, 5.2], { name: 'Plant', note: 'Heat pumps, rainwater tanks, batteries' });
G('recycling', 'refuse', [0, C + 5.2, C, 2.6], { name: 'Recycling and compost', note: 'Collected from the street side' });
G('bigroom', 'hallroom', [0, C + 7.8, C, 23.4], { name: 'The big room', note: 'Gym at four, dance at six, film on Saturdays', host: 'The cluster school by day; clubs in the evening' });
G('library', 'library', [0, MID, C, 15.6], { name: 'Homework library', note: 'Quiet tables, a librarian who can do fractions', host: 'Librarian and sixth-form tutors, 3 to 7' });
G('quietroom', 'lounge', [0, MID + 15.6, C, 5.2], { name: 'Parents’ quiet room', note: 'No children, no phones; two sofas and a door', host: 'Nobody, on purpose' });
G('laundry', 'sharedlaundry', [0, MID + 20.8, C, 10.4], { name: 'Laundry and café', note: 'Big machines for duvets and kit; coffee while it spins', host: 'Café keeper, 8 to 6' });
gDoors.push(
  door('plantroom', 'out', { kind: 'double', w: 1.6, at: [0, 17.0] }), door('recycling', 'out', { kind: 'double', w: 1.6, at: [0, 20.9] }), door('recycling', 'out', { w: 1.0, at: [C, 20.9] }),
  door('bigroom', 'out', { kind: 'double', w: 2.4, at: [C, 28.0] }), door('bigroom', 'out', { kind: 'double', w: 2.4, at: [C, 40.0] }),
  door('library', 'out', { kind: 'double', w: 1.6, at: [C, 50.8] }), door('quietroom', 'out', { w: 1.0, at: [C, 63.8] }), door('laundry', 'out', { kind: 'double', w: 1.8, at: [C, 70.0] }), door('laundry', 'gl-sw', { w: 1.0, at: [7.2, FAR] }),
);
gWins.push(win('bigroom', 'W', { w: 12.0 }), win('bigroom', 'E', { w: 6.0, at: [C, 34.0] }), win('library', 'W', { w: 9.0 }), win('library', 'E', { w: 6.0, at: [C, 56.6] }), win('quietroom', 'W', { w: 3.0 }), win('laundry', 'W', { w: 6.0 }), win('laundry', 'E', { w: 3.6, at: [C, 74.0] }));
gFur.push(
  f('raintank', 1.0, 15.2), f('raintank', 3.4, 15.2), f('raintank', 5.8, 15.2), f('shelves', 9.0, 14.8, { w: 4.4 }), f('compost', 1.0, 20.4), f('compost', 2.4, 20.4), f('compost', 3.8, 20.4), f('shelves', 8.0, 21.1, { rot: 0, w: 3.0, d: 0.6 }),
  f('mirrorwall', 0.3, 23.4, { rot: 270, w: 8.0 }), f('barre', 0.5, 23.4, { rot: 270, w: 6.0 }), array(f('mat', 3.0, 24.0), { nx: 6, ny: 2, dx: 1.3, dy: 2.4 }), f('pingpong', 10.6, 23.0), f('stage', 3.4, 40.4, { w: 7.6, d: 4.6 }), f('screen', 5.2, 45.2, { rot: 180 }),
  array(f('seats', 2.2, 33.4), { nx: 2, dx: 5.2 }), f('weights', 11.8, 28.4, { rot: 90 }), f('locker', 0.3, 32.4, { rot: 270, w: 3.6 }),
  array(f('desk.homework', 1.0, 46.6), { nx: 3, ny: 3, dx: 2.0, dy: 2.0 }), f('table.long', 8.6, 46.8, { rot: 90 }), array(f('bookshelf', 8.0, 52.6, { w: 5.6 }), { ny: 3, dy: 1.6 }), f('bookshelf', 0.3, 53.6, { rot: 270, w: 6.0 }), f('reception', 9.6, 58.6, { w: 2.0 }),
  f('sofa.3', 1.4, 58.2, { rot: 180 }), f('beanbag', 4.2, 58.0), f('printer', 12.4, 59.6, { rot: 90 }),
  f('sofa.3', 1.2, 61.6), f('sofa.3', 1.2, 65.2, { rot: 180 }), f('table.coffee', 1.8, 63.3), f('armchair', 5.4, 63.0, { rot: 90 }), f('bookshelf', 8.6, 61.4, { w: 2.4 }), f('stove', 11.6, 61.4), f('armchair', 10.2, 64.4, { rot: 200 }), f('plant', 13.4, 65.6),
  array(f('washer', 0.3, 67.0, { rot: 270, w: 0.8, d: 0.8 }), { ny: 5, dy: 0.9 }), array(f('dryer', 0.3, 71.8, { rot: 270, w: 0.8, d: 0.8 }), { ny: 4, dy: 0.9 }), f('table.long', 2.6, 67.4, { rot: 90, w: 3.0, d: 1.2 }), f('airer', 2.4, 72.0), f('airer', 2.4, 73.2),
  f('bar.counter', 6.2, 66.8, { w: 3.6 }), array(f('table.rest4', 6.4, 69.2), { nx: 3, ny: 2, dx: 2.5, dy: 2.5 }), f('sofa.2', 12.6, 74.4, { rot: 90 }), f('toybox', 5.4, 75.9, { rot: 180 }), f('playmat', 4.6, 73.6),
);
gNotes.push(
  note('Nursery garden', [35.0, 19.0]), note('School yard', [56.0, 19.0]), note('The green', [45.6, 44.0]), note('The hill, 3 m', [26.0, 34.0]), note('Den wood: real ground, real mud', [26.0, 62.0]),
  note('Stream and beach', [60.0, 61.5]), note('Feast terrace', [38.0, 73.6]), note('Wheels loop, 190 m, one way', [45.6, 25.4]), note('Kitchen beds', [70.6, 46.0]), note('Café tables', [18.0, 71.6]),
);
const ground = floor({
  id: 'ground', name: 'Ground floor and court', levels: 0, height: 4.5,
  description: 'Four corner doors, each with a pram store, a mud room, a gate to the court and a bike store. Between them the rooms 54 families share: nursery and school rooms on the sunny side of the court, the feast kitchen and hall, guest suites with their own front doors, the workshop and its tool library, music, the toy and kit library, a homework library, a room for parents only, and a laundry that is also the café. The court is 62 m square and no vehicle enters it.',
  spaces: gSpaces, doors: gDoors, windows: gWins, furniture: gFur, notes: gNotes,
});

// ================================================================ ROOF
const roof = floor({
  id: 'roof', name: 'Roof: allotments, the Loft, sun and rain', levels: 10, height: 3.2, roof: true,
  description: 'Family allotments on the south wing beside the teenagers’ Loft: a room and a walled yard of their own behind a hornbeam hedge two metres high. The gardeners can hear the yard; they cannot see into it. The other wings carry a meadow, the solar roof and the rain tanks.',
  spaces: [
    space('allot', 'roofgarden', rect(C, FAR, SL, C), { name: 'Allotments', note: 'One bed a household; the gardeners are in earshot of the Loft', planting: false }),
    space('loftyard', 'skypark', [rect(MID, FAR, 14.4, C), rect(60.0, FAR, 9.6, 3.6), rect(60.0, FAR + 10.8, 9.6, 3.6), rect(69.6, FAR, 7.2, C)], { name: 'Loft yard', note: 'Teenagers only; hedged, heard, not seen', planting: false }),
    space('loft', 'lounge', rect(60.0, FAR + 3.6, 9.6, 7.2), { name: 'The Loft', note: 'Sofas, a kitchen, the loud speaker', host: 'A committee of the over-twelves' }),
    space('meadow', 'roofgarden', rect(0, C, C, 62.4), { name: 'Roof meadow', note: 'Uncut till August; bees at the north end' }),
    space('pvn', 'pv', rect(C, 0, 62.4, C), { name: 'Solar roof', planting: false }),
    space('pve', 'pv', rect(FAR, C, C, 62.4), { name: 'Solar roof and rain tanks', planting: false }),
    ...cornerList.map(({ key, word, fr }) => space(`rt-${key}`, 'roofgarden', [...lobbyParts(fr), fr.R(0, 6.0, C, 8.4)], { name: `${word} lookout`, planting: 0.3, label: false })),
  ],
  doors: [door('loft', 'loftyard', { kind: 'double', w: 1.8, at: [60.0, 84.0] }), door('loft', 'loftyard', { w: 1.0, at: [69.6, 84.0] })],
  furniture: [
    array(f('herbbed', 15.6, 78.0), { nx: 9, ny: 2, dx: 3.0, dy: 3.2 }), array(f('herbbed.high', 15.8, 85.0, { rot: 90 }), { nx: 9, dx: 3.0 }), f('greenhouse', 39.6, 86.0, { rot: 90, w: 2.6, d: 3.6 }), f('compost', 15.4, 88.6), f('compost', 16.8, 88.6), f('raintank', 19.0, 88.4), f('bench.park', 24.0, 89.6, { rot: 180 }), f('table.long', 28.4, 87.6),
    array(f('hedge', 44.9, 77.0, { rot: 90, d: 0.9 }), { ny: 6, dy: 2.4 }),
    f('sofa.corner', 60.6, 80.8), f('sofa.3', 63.2, 86.4, { rot: 180 }), f('table.coffee', 61.2, 83.4), f('pooltable', 65.4, 81.2), f('counter', 66.6, 86.9, { rot: 180, w: 2.6 }), f('fridge', 68.6, 86.7, { rot: 180 }), f('drums', 67.6, 83.6), f('tv', 61.0, 87.5, { rot: 180 }),
    f('firepit', 51.6, 82.6), array(f('bench', 50.0, 81.0, { w: 1.4 }), { nx: 2, dx: 3.0 }), f('bench', 51.6, 85.0, { w: 1.4 }), f('pingpong', 47.6, 86.6, { rot: 90 }), f('lounger', 54.6, 78.0), f('lounger', 55.8, 78.0), f('trampoline', 55.0, 86.6), f('lawn', 46.6, 77.6, { w: 6.0, d: 2.6 }),
    f('pergola', 70.6, 79.0, { w: 5.0, d: 4.0 }), f('table.dining8', 71.8, 80.0), f('bench.park', 71.6, 89.6, { rot: 180 }), f('hopscotch', 74.6, 85.0), f('tree.small', 71.0, 85.6),
    array(f('pv', 16.0, 1.2), { nx: 38, ny: 5, dx: 1.6, dy: 2.5 }), array(f('pv', 78.2, 16.0), { nx: 8, ny: 16, dx: 1.5, dy: 2.5 }), array(f('raintank', 79.0, 57.6), { nx: 4, ny: 2, dx: 2.8, dy: 2.8 }), f('raintank', 79.0, 64.0), f('raintank', 81.8, 64.0),
    cornerList.map(({ fr }) => fr.F([f('pergola', 0.8, 7.0, { w: 5.0, d: 4.0 }), f('table.round', 2.2, 7.9), f('bench.park', 9.0, 13.4, { rot: 180 }), f('planter', 9.0, 6.4), f('tree.small', 11.6, 9.6)])),
    f('beehive', 1.4, 16.0), f('beehive', 2.4, 16.0), f('beehive', 3.4, 16.0), f('tree.small', 6.0, 24.0), f('tree.small', 9.0, 40.0), f('tree.small', 4.0, 56.0), f('bench.park', 11.6, 30.0, { rot: 90 }), f('bench.park', 11.6, 60.0, { rot: 90 }), f('lounger', 3.0, 68.0), f('lounger', 4.4, 68.0),
  ],
  notes: [note('Hornbeam hedge, 2 m: you can hear over it', [42.0, 76.2]), note('Rain to the tanks, tanks to the parks', [84.0, 70.4])],
});

// ================================================================ THE COURT
const court = [
  // nursery garden and school yard along the sunny north edge
  array(f('hedge', 24.8, 21.6), { nx: 8, dx: 2.6 }), f('sandpit', 26.0, 16.0), f('playhouse', 30.6, 16.2), f('playmat', 33.6, 16.4), f('swing', 38.6, 16.0), f('tree.small', 43.0, 16.6), f('bench.park', 34.6, 20.6, { rot: 180 }),
  f('hopscotch', 48.0, 16.0), f('table.long', 52.0, 16.0), f('pingpong', 58.6, 15.6), f('bench.park', 62.0, 15.2), f('tree', 63.6, 17.6), f('hopscotch', 49.6, 16.0),
  // the green and the hill
  f('lawn', 36.0, 30.0, { w: 20.0, d: 16.0 }), f('lawn', 19.6, 27.0, { w: 11.6, d: 12.0 }), f('slide', 24.4, 28.6, { w: 1.2, d: 5.0 }), f('climber', 20.4, 35.0), f('tree', 30.2, 26.4), f('tree', 56.4, 27.0), f('tree', 33.0, 46.6), f('tree', 57.2, 46.8),
  f('bench.park', 44.6, 28.9), f('bench.park', 44.6, 46.5, { rot: 180 }), f('bench.park', 35.0, 37.0, { rot: 270 }), f('seesaw', 59.6, 34.0), f('trampoline', 61.6, 38.6),
  // den wood, on real ground
  array(f('tree', 16.6, 52.6), { nx: 4, ny: 3, dx: 5.0, dy: 5.6 }), f('tree.small', 20.4, 56.0), f('tree.small', 25.6, 61.6), f('tree.small', 30.4, 56.4), f('tree.small', 19.8, 66.6), f('den', 19.6, 58.6), f('den', 24.2, 54.6), f('den', 29.0, 60.6), f('den', 22.6, 64.6), f('firepit', 27.4, 66.0), f('bench', 26.6, 67.8, { w: 1.4 }), f('playhouse', 32.6, 63.6),
  // stream and beach
  f('pool', 50.0, 56.4, { w: 15.0, d: 2.6 }), f('fountain', 65.6, 56.6), f('sandpit', 51.0, 60.4, { w: 8.0, d: 5.0 }), f('tree', 61.6, 61.0), f('tree.small', 67.6, 63.0), f('bench.park', 60.0, 66.0, { rot: 180 }), f('bench.park', 53.0, 54.9), f('swing', 66.0, 66.6),
  // feast terrace outside the hall, cafe tables outside the laundry
  f('pergola', 33.0, 70.6, { w: 10.4, d: 5.0 }), array(f('table.long', 33.4, 71.2), { nx: 2, dx: 5.2 }), f('firepit', 46.4, 72.6), array(f('table.cafe', 15.4, 68.0), { nx: 2, ny: 3, dx: 1.6, dy: 2.2 }), f('tree.small', 19.6, 71.6),
  // kitchen beds by the art room, benches at the gates
  array(f('herbbed', 68.6, 47.0), { nx: 3, ny: 2, dx: 1.8, dy: 3.0 }), f('herbbed.high', 74.6, 47.0), f('compost', 74.4, 51.0), f('bench.park', 71.0, 54.0, { rot: 180 }),
  f('bench.park', 20.6, 15.0), f('bench.park', 68.8, 15.0), f('bench.park', 20.6, 75.6, { rot: 180 }), f('bench.park', 69.0, 75.6, { rot: 180 }), f('tree', 70.6, 24.6), f('tree', 16.0, 41.6), f('tree.small', 72.6, 68.6), f('tree', 71.4, 33.6),
  f('bench.park', 75.6, 29.0, { rot: 90 }), f('bench.park', 15.0, 46.6, { rot: 270 }), f('bench.park', 75.6, 40.0, { rot: 90 }),
];

// ================================================================ ROUTES (a day in the life)
const routes = [
  route('saturday', 'A six-year-old’s Saturday', [
    stop([22.2, 11.4], 'Pancakes at the island. From the stool she can see who is already out in the court', { floor: 'g1b', time: '08:10' }),
    stop([16.4, 7.0], 'Boots on at the bench inside the door', { floor: 'g1b', time: '08:35', via: [[22.6, 7.6], [19.4, 7.2]] }),
    stop([6.9, 13.4], 'Seven steps across the book landing to knock for Noor', { floor: 'g1b', time: '08:37', via: [[13.6, 6.9], [8.0, 9.0]] }),
    stop([3.4, 5.0], 'The two of them take the stairs, up two floors, no grown-up', { floor: 'g1b', time: '08:40', via: [[6.6, 8.0], [5.0, 5.0]] }),
    stop([10.2, 16.4], 'Level 4: through the glass doors from the landing into the den wood', { floor: 'g2a', time: '08:43', via: [[3.4, 5.0], [6.0, 5.4], [10.2, 10.0]] }),
    stop([7.4, 37.6], 'Yesterday’s den is still up. More tarp from the loose parts shed', { floor: 'g2a', time: '09:00', via: [[10.0, 22.0], [6.6, 30.0]] }),
    stop([5.2, 3.4], 'Lift down with a bigger girl from level 6', { floor: 'g2a', time: '11:20', via: [[6.6, 30.0], [10.2, 16.0], [10.2, 10.0], [5.4, 5.0]] }),
    stop([17.0, 11.6], 'Out of the north-west door, through the gate: nothing with an engine comes in here', { floor: 'ground', time: '11:22', via: [[5.2, 3.4], [6.0, 5.2], [12.6, 7.8], [17.0, 7.8]] }),
    stop([25.4, 32.6], 'King of the hill, then the long slide', { floor: 'ground', time: '11:25', via: [[17.0, 15.6], [20.6, 24.6]] }),
    stop([55.0, 62.6], 'Dam the stream at the beach until lunch', { floor: 'ground', time: '11:50', via: [[34.6, 48.6], [47.6, 55.0]] }),
    stop([38.6, 82.4], 'Friday’s feast became Saturday’s birthday: lunch at the long tables', { floor: 'ground', time: '12:40', via: [[48.0, 68.6], [41.6, 75.6], [41.6, 77.4]] }),
    stop([45.6, 38.0], 'Football on the green, mixed ages, until the lamps come on', { floor: 'ground', time: '14:00', via: [[41.6, 77.0], [45.6, 68.6], [45.6, 50.0]] }),
    stop([9.6, 71.4], 'Her dad is folding sheets at the laundry café. Hot chocolate', { floor: 'ground', time: '16:30', via: [[33.6, 47.6], [15.6, 70.0], [13.8, 70.0]] }),
    stop([11.6, 80.6], 'Hose the boots in the mud room, then the lift home', { floor: 'ground', time: '17:10', via: [[13.8, 70.0], [16.4, 72.6], [17.0, 77.6], [15.2, 78.6]] }),
  ]),
  route('schoolrun', 'A parent’s school morning, with a pushchair and the shopping', [
    stop([79.8, 69.0], 'Level 1, south-east. Lunchboxes at the kitchen counter, one eye on the court', { floor: 'g1a', time: '07:40' }),
    stop([84.3, 75.6], 'Baby into the pushchair in the entry; the door is a metre wide', { floor: 'g1a', time: '08:00', via: [[83.8, 69.6], [84.0, 72.0]] }),
    stop([86.0, 87.6], 'Across the making landing to the lifts; both take a pushchair and a bike', { floor: 'g1a', time: '08:02', via: [[84.3, 78.0], [86.0, 84.6]] }),
    stop([74.2, 81.0], 'Ground: out of the lobby into the gate, already inside the court', { floor: 'ground', time: '08:04', via: [[86.0, 87.6], [84.6, 85.6], [78.4, 83.4], [74.2, 83.4]] }),
    stop([61.2, 15.6], 'Across the court to the school room door. The nine-year-old runs ahead: there is no kerb to stop at', { floor: 'ground', time: '08:08', via: [[74.6, 75.6], [70.0, 52.0], [64.0, 24.0]] }),
    stop([36.0, 15.4], 'Nursery next door. Hand over the three-year-old through the garden gate', { floor: 'ground', time: '08:15', via: [[50.0, 23.2], [36.0, 23.0]] }),
    stop([22.2, 9.0], 'Cargo bike out of the north-west bike store, baby in the box, out by the gate', { floor: 'ground', time: '08:25', via: [[30.0, 23.2], [17.0, 16.0], [17.0, 9.0]] }),
    stop([17.0, 1.0], 'Market and back by the street side', { floor: 'ground', time: '09:40', via: [[17.0, 9.0]] }),
    stop([69.0, 84.6], 'Bike back in the south-east store; shopping in the pushchair basket', { floor: 'ground', time: '09:50', via: [[17.0, 16.0], [40.0, 26.0], [70.0, 70.0], [74.2, 76.0], [74.2, 85.8], [71.6, 85.8]] }),
    stop([82.4, 72.6], 'Home: door, six steps, pantry. Nothing was carried up a stair or across a road', { floor: 'g1a', time: '09:55', via: [[86.0, 87.6], [84.3, 78.0], [84.3, 74.0], [83.6, 72.6]] }),
  ]),
  route('grandparent', 'A grandparent visiting for a week', [
    stop([53.4, 88.6], 'Guest suite 2, on the ground. Her own front door opens onto the court', { floor: 'ground', time: '07:30' }),
    stop([52.0, 78.6], 'Tea at her window while the court wakes up', { floor: 'ground', time: '07:45', via: [[53.6, 84.6], [53.6, 80.0]] }),
    stop([60.0, 67.2], 'A bench by the stream: forty children, and she knows two of them', { floor: 'ground', time: '10:00', via: [[51.8, 76.4], [56.0, 70.0]] }),
    stop([36.0, 15.6], 'Twelve o’clock: collects the three-year-old from the nursery garden gate', { floor: 'ground', time: '12:00', via: [[58.0, 52.0], [45.6, 27.0], [36.0, 23.0]] }),
    stop([74.4, 9.0], 'Step-free through the north-east gate and lobby to the lift', { floor: 'ground', time: '12:10', via: [[60.0, 23.4], [74.4, 16.0]] }),
    stop([84.0, 10.4], 'Level 5: the play landing. The little one shows her the den', { floor: 'g2b', time: '12:13', via: [[85.0, 3.4], [85.4, 5.2]] }),
    stop([68.6, 6.4], 'Lunch at her daughter’s big table, six round it', { floor: 'g2b', time: '12:30', via: [[78.0, 6.9], [75.6, 6.9], [71.0, 6.6]] }),
    stop([63.6, 11.6], 'Asleep in the outdoor room with the paper', { floor: 'g2b', time: '14:00', via: [[68.0, 8.0], [65.0, 9.0]] }),
    stop([30.0, 85.0], 'Up to the allotments with the eldest to pick beans for supper', { floor: 'roof', time: '17:00' }),
    stop([38.6, 84.0], 'Friday supper in the feast hall, then eighty metres home across the court', { floor: 'ground', time: '18:30' }),
  ]),
  route('alone', 'A nine-year-old goes to a friend’s, alone', [
    stop([62.0, 81.6], 'Level 7, south-east: "I’m going to Tomas’s." Nobody gets up', { floor: 'g3a', time: '15:40' }),
    stop([78.6, 83.7], 'Out of the front door onto the making landing', { floor: 'g3a', time: '15:41', via: [[70.0, 83.4], [75.0, 83.7]] }),
    stop([86.0, 87.8], 'Calls the lift himself', { floor: 'g3a', time: '15:42', via: [[82.0, 84.6]] }),
    stop([74.2, 80.0], 'Ground: lobby, gate, court. Three doors, no road', { floor: 'ground', time: '15:44', via: [[86.0, 87.8], [84.6, 85.6], [78.4, 83.4], [74.2, 83.4]] }),
    stop([45.6, 52.0], 'Straight across the court, past forty kitchen windows', { floor: 'ground', time: '15:46', via: [[74.2, 76.0], [62.0, 62.0]] }),
    stop([10.0, 84.4], 'In at the south-west gate and lobby', { floor: 'ground', time: '15:48', via: [[20.0, 72.0], [17.0, 77.0], [17.0, 83.4], [13.6, 83.4]] }),
    stop([6.9, 80.6], 'Level 8, the garden landing. Rings the bell of the west house', { floor: 'g3b', time: '15:50', via: [[5.2, 87.8], [6.4, 85.6]] }),
    stop([11.4, 66.0], 'Tomas’s mother looks up from the kitchen and texts: "He’s here"', { floor: 'g3b', time: '15:51', via: [[6.9, 76.0], [7.2, 71.6]] }),
  ]),
  route('teen', 'A fifteen-year-old’s Friday night', [
    stop([88.6, 75.6], 'Level 1, the suite of the three-generation house: her own room, her own front door', { floor: 'g1a', time: '19:00' }),
    stop([86.6, 78.0], 'Out by the suite door without crossing the family room', { floor: 'g1a', time: '19:05', via: [[86.6, 76.4]] }),
    stop([86.0, 87.8], 'Lift to the roof', { floor: 'g1a', time: '19:06', via: [[86.4, 84.6]] }),
    stop([64.6, 84.0], 'The Loft: twelve of them, a film, the speaker', { floor: 'roof', time: '19:10', via: [[86.0, 87.8], [84.6, 85.6], [78.0, 84.0], [70.2, 84.0]] }),
    stop([52.2, 83.4], 'Fire pit in the yard. Behind the hedge, two fathers watering beans can hear every word and see nothing', { floor: 'roof', time: '21:00', via: [[59.4, 84.0]] }),
    stop([88.6, 75.6], 'Home by eleven, in by her own door', { floor: 'g1a', time: '23:00' }),
  ]),
];

// ================================================================ THE BUILDING
const gridLines = [0, C, ...Array.from({ length: 11 }, (_, i) => Math.round((C + 5.2 * (i + 1)) * 10) / 10), FAR, RING];

export default building({
  id: 'family', name: 'The Courtyard cluster', phase: 'Family',
  tagline: 'Fifty-four family homes round a court that no car enters, with a park in the building every third floor.',
  description: 'A square ring of homes round a 62 m court. Each home is 418 m² on one level, running from the court to the street, with a loud half and a quiet half. Four corner houses hold the stairs, the lifts and a landing room for the two front doors on each floor. Three neighbourhoods of eighteen households are stacked three floors each, and each has two sky parks, three storeys high, that open off its landings. The ground floor is the village: nursery, school rooms, feast hall, workshop, libraries, laundry café. Each household’s share of all that is 187 m².',
  household: 4, residents: 246, storeys: 11, north: 0, minOutdoorDepth: 3.0,
  plate: [rect(0, 0, RING, C), rect(0, FAR, RING, C), rect(0, C, C, 62.4), rect(FAR, C, C, 62.4)],
  grid: { x: gridLines, y: gridLines, column: 0.45 },
  cores,
  units: { A, B: Bu, C: Cu, D: Du },
  floors: [ground, g1a, g1b, g2a, g2b, g3a, g3b, roof],
  outdoor: [space('court', 'court', rect(C, C, 62.4, 62.4), { name: 'The court', note: 'No vehicles. 3,894 m² of real ground', planting: 0.25 })],
  siteFurniture: court,
  section: { y: 30 },
  routes,
});
