// Reference Homes: the building schema, authoring helpers and the resolver that turns
// terse authored data into full geometry (walls, door and window positions, areas, schedule).
// See SCHEMA.md. Metres; x east, y south (down); angles clockwise.
import {
  rect, polyArea, bbox, centroid, pointInPoly, sharedEdges, outwardNormal, dist, isRectPoly,
  IDENT, applyT, applyTv, polyT, compose, translateT, rotateT, mirrorXT, mirrorYT, placementT, detT,
  overlapArea, areaOutside, polysOverlap, diameter, SQFT, round, isOrtho, isRectAny, obb, sheetBearing, bearingVec,
} from './geom.js';

export { rect };
export const PRIVATE_TARGET = 418.06; // m2 per household (4,500 sq ft), each unit, +/- 1%
export const COMMONS_TARGET = 185.81; // m2 per household (2,000 sq ft), building total, +/- 2%

// ---------------------------------------------------------------- vocabulary

const t = (label, cat, flags = {}) => ({ label, cat, ...flags });
/**
 * The fixed room and space vocabulary. `cat` is the schedule category a floor SPACE of this type
 * falls in by default (rooms inside a unit are always private or private-outdoor).
 * habitable: needs a window. sleep: a bedroom for the privacy rules. wet: tiled hatch, stacks.
 * venue: loud; bedrooms may not share a wall with it. storage: counts to the 8% storage share.
 */
export const TYPES = {
  // (loud: 1 lively, 2 loud, 3 very loud. sleep: people sleep here. See SCHEMA.md "Sound".)
  // dwelling rooms
  living: t('Living room', 'commons', { habitable: 1, social: 1 }),
  kitchen: t('Kitchen', 'commons', { habitable: 1, social: 1, kitchen: 1 }),
  dining: t('Dining room', 'commons', { habitable: 1, social: 1 }),
  bedroom: t('Bedroom', 'commons', { habitable: 1, sleep: 1 }),
  guest: t('Guest room', 'commons', { habitable: 1, sleep: 1 }),
  study: t('Study', 'commons', { habitable: 1 }),
  studio: t('Studio', 'commons', { habitable: 1 }),
  workshop: t('Workshop', 'commons', { habitable: 1, loud: 2 }),
  playroom: t('Playroom', 'commons', { habitable: 1, loud: 1 }),
  nook: t('Nook', 'commons'),
  bath: t('Bathroom', 'commons', { wet: 1 }),
  wc: t('WC', 'commons', { wet: 1 }),
  laundry: t('Laundry', 'commons', { wet: 1 }),
  utility: t('Utility', 'overhead'),
  entry: t('Entry', 'circulation', { entry: 1 }),
  hall: t('Hall', 'circulation'),
  circulation: t('Circulation', 'circulation', { walk: 1 }),
  storage: t('Storage', 'overhead', { storage: 1 }),
  dressing: t('Dressing room', 'commons', { storage: 1 }),
  pantry: t('Pantry', 'commons', { storage: 1 }),
  wintergarden: t('Winter garden', 'commons', { garden: 1 }),
  terrace: t('Terrace', 'shared-outdoor', { outdoor: 1 }),
  balcony: t('Balcony', 'shared-outdoor', { outdoor: 1 }),
  patio: t('Patio', 'shared-outdoor', { outdoor: 1 }),
  garden: t('Garden', 'shared-outdoor', { outdoor: 1, garden: 1 }),
  // commons
  restaurant: t('Restaurant', 'commons', { venue: 1, loud: 2, load: 1.4 }),
  dininghall: t('Dining hall', 'commons', { venue: 1, loud: 2, load: 1.4 }),
  ballcourt: t('Ball court', 'commons', { venue: 1, loud: 2, load: 4.6 }),
  climbing: t('Climbing hall', 'commons', { venue: 1, loud: 2, load: 4.6 }),
  market: t('Market hall', 'commons', { loud: 1, load: 2.8 }),
  changing: t('Changing room', 'commons', { wet: 1, load: 4.6 }),
  cafe: t('Cafe', 'commons', { loud: 1, load: 1.4 }),
  bar: t('Bar', 'commons', { venue: 1, loud: 2, load: 1.4 }),
  sharedkitchen: t('Shared kitchen', 'commons', { kitchen: 1, loud: 1, load: 18.6 }),
  theatre: t('Theatre room', 'commons', { venue: 1, loud: 3, load: 0.65 }),
  rehearsal: t('Rehearsal room', 'commons', { venue: 1, loud: 3, load: 1.4 }),
  music: t('Music room', 'commons', { venue: 1, loud: 3, load: 1.4 }),
  cinema: t('Cinema', 'commons', { venue: 1, loud: 3, load: 0.65 }),
  hallroom: t('Hall', 'commons', { venue: 1, loud: 3, load: 0.65 }),
  gym: t('Gym', 'commons', { venue: 1, loud: 2, load: 4.6 }),
  makerspace: t('Makerspace', 'commons', { venue: 1, loud: 2, load: 4.6 }),
  library: t('Library', 'commons', { load: 4.6 }),
  classroom: t('Classroom', 'commons', { loud: 1, load: 1.9 }),
  nursery: t('Nursery', 'commons', { loud: 1, load: 3.25 }),
  clinic: t('Clinic', 'commons'),
  care: t('Care suite', 'commons', { sleep: 1 }),
  spa: t('Spa', 'commons', { wet: 1, loud: 1, load: 4.6 }),
  pool: t('Pool hall', 'commons', { wet: 1, loud: 1, load: 4.6 }),
  sauna: t('Sauna', 'commons', { wet: 1 }),
  lounge: t('Lounge', 'commons', { load: 1.4 }),
  // a landing is circulation however it is furnished (lead's ruling 1); rooms that open off it count as commons
  landing: t('Landing', 'circulation', { walk: 1 }),
  vestibule: t('Vestibule', 'circulation', { walk: 1 }),
  cloister: t('Cloister', 'circulation', { walk: 1 }),
  coveredwalk: t('Covered walk', 'circulation', { walk: 1, open: 1 }),
  link: t('Glazed link', 'circulation', { walk: 1, glazed: 1 }),
  stairlobby: t('Stair lobby', 'circulation', { walk: 1, protectedLobby: 1 }),
  toilets: t('Toilets', 'overhead', { wet: 1 }),
  robotdepot: t('Robot depot', 'overhead'),
  guestsuite: t('Guest suite', 'commons', { sleep: 1 }),
  cowork: t('Workroom', 'commons'),
  toollibrary: t('Tool library', 'commons'),
  toylibrary: t('Toy library', 'commons'),
  shop: t('Shop', 'commons'),
  sharedlaundry: t('Shared laundry', 'commons', { wet: 1, loud: 1 }),
  park: t('Park', 'commons', { garden: 1, loud: 1, load: 4.6 }),
  playground: t('Play park', 'commons', { garden: 1, venue: 1, loud: 2, load: 4.6 }),
  growing: t('Growing beds', 'commons', { garden: 1 }),
  // circulation (its own schedule line)
  lobby: t('Lobby', 'circulation', { walk: 1 }),
  corridor: t('Corridor', 'circulation', { walk: 1 }),
  gallery: t('Gallery', 'circulation', { walk: 1 }),
  bridge: t('Bridge', 'circulation', { walk: 1 }),
  stair: t('Stair', 'circulation', { stairs: 1 }),
  lift: t('Lift', 'circulation'),
  // overhead
  riser: t('Riser', 'overhead'),
  plant: t('Plant', 'overhead', { loud: 1 }),
  service: t('Service', 'overhead'),
  refuse: t('Refuse and recycling', 'overhead'),
  bikestore: t('Bike store', 'overhead'),
  store: t('Store', 'overhead'),
  void: t('Void', 'void'),
  atrium: t('Atrium', 'void', { atrium: 1 }),
  // shared outdoor
  court: t('Court', 'shared-outdoor', { outdoor: 1, garden: 1, walk: 1 }),
  roofgarden: t('Roof garden', 'shared-outdoor', { outdoor: 1, garden: 1, walk: 1 }),
  skypark: t('Sky park', 'shared-outdoor', { outdoor: 1, garden: 1, walk: 1 }),
  pv: t('Solar roof', 'shared-outdoor', { outdoor: 1 }),
};
export const CATEGORIES = ['private', 'private-outdoor', 'commons', 'shared-outdoor', 'circulation', 'overhead', 'void'];
export const CATEGORY_LABEL = {
  private: 'Private dwellings', 'private-outdoor': 'Private outdoor', commons: 'Shared commons',
  'shared-outdoor': 'Shared outdoor', circulation: 'Lifts, stairs and corridors', overhead: 'Plant, risers and stores',
  void: 'Voids', unassigned: 'Structure and walls',
};

// ---------------------------------------------------------------- furniture library (real sizes)
// kind: [width, depth, flags]. At rot 0 the back (headboard, sofa back, wall side) is to the north.
// flags: free (does not obstruct: rugs, turning circles, level showers, canopies), store (counts as storage),
// tag (kitchen work triangle), on (sits on a counter), water, plant.
const F = (w, d, flags = {}) => ({ w, d, ...flags });
export const FURNITURE = {
  // beds
  'bed.single': F(0.9, 2.0), 'bed.double': F(1.5, 2.0), 'bed.queen': F(1.6, 2.0), 'bed.king': F(1.8, 2.0),
  'bed.cot': F(0.7, 1.3), 'bed.bunk': F(1.0, 2.0), bedside: F(0.45, 0.4),
  // seating
  'sofa.2': F(1.6, 0.9), 'sofa.3': F(2.2, 0.95), 'sofa.corner': F(2.7, 2.0), armchair: F(0.85, 0.85),
  chair: F(0.45, 0.45), stool: F(0.38, 0.38), bench: F(1.6, 0.45), windowseat: F(1.8, 0.6), lounger: F(0.7, 1.9),
  beanbag: F(0.9, 0.9), rocker: F(0.7, 0.9),
  // tables (dining tables draw their chairs and place settings; the footprint includes the chairs)
  'table.dining4': F(1.3, 1.9), 'table.dining6': F(1.9, 1.9), 'table.dining8': F(2.5, 2.0), 'table.dining10': F(3.1, 2.0),
  'table.round': F(2.1, 2.1), 'table.coffee': F(1.1, 0.6), 'table.cafe': F(0.7, 1.5), 'table.rest2': F(0.75, 1.6),
  'table.rest4': F(1.2, 1.8), 'table.long': F(3.6, 1.9), 'table.side': F(0.5, 0.5), desk: F(1.5, 1.25), 'desk.homework': F(1.2, 1.15),
  // storage
  wardrobe: F(1.8, 0.6, { store: 1 }), bookshelf: F(1.8, 0.35, { store: 1 }), cupboard: F(1.2, 0.6, { store: 1 }),
  shelves: F(1.8, 0.45, { store: 1 }), bootbench: F(1.4, 0.45, { store: 1 }), coats: F(1.2, 0.3, { store: 1 }),
  bike: F(0.6, 1.8), bikerack: F(2.4, 1.9), pram: F(0.6, 1.0), toybox: F(0.9, 0.5, { store: 1 }),
  // kitchen
  counter: F(2.4, 0.62), sink: F(0.9, 0.62, { on: 1, tag: 'sink' }), hob: F(0.6, 0.62, { on: 1, tag: 'hob' }),
  fridge: F(0.7, 0.7, { tag: 'fridge' }), oven: F(0.6, 0.62), island: F(2.2, 1.0), 'island.stools': F(2.2, 1.5),
  dishwasher: F(0.6, 0.62, { on: 1 }), range: F(1.0, 0.7, { tag: 'hob' }), 'kitchen.pass': F(2.4, 0.8),
  // bathroom and laundry
  bath: F(0.8, 1.75), shower: F(0.9, 0.9), 'shower.level': F(1.2, 1.2, { free: 1 }), wc: F(0.4, 0.7), basin: F(0.6, 0.48),
  'basin.double': F(1.3, 0.5), washer: F(0.6, 0.62), dryer: F(0.6, 0.62), 'sink.utility': F(0.6, 0.6), airer: F(1.8, 0.6),
  // work and hobbies
  workbench: F(2.0, 0.75), easel: F(0.7, 0.7), 'piano.upright': F(1.5, 1.1), 'piano.grand': F(1.5, 2.2), loom: F(1.4, 1.2),
  wheel: F(0.8, 0.8), drawingtable: F(1.6, 1.3), sewing: F(1.2, 1.1), toolwall: F(2.4, 0.2, { store: 1 }), kiln: F(0.8, 0.8),
  drums: F(1.6, 1.4), tv: F(1.4, 0.12), fireplace: F(1.2, 0.5), stove: F(0.6, 0.5),
  // access
  turn: F(1.5, 1.5, { free: 1, round: 1 }),
  rug: F(2.4, 1.7, { free: 1 }),
  // planting
  plant: F(0.5, 0.5, { plant: 1 }), planter: F(1.8, 0.6, { plant: 1 }), herbbed: F(1.2, 2.4, { plant: 1 }),
  'herbbed.high': F(0.9, 2.4, { plant: 1 }), tree: F(3.0, 3.0, { free: 1, plant: 1, round: 1 }), 'tree.small': F(1.8, 1.8, { free: 1, plant: 1, round: 1 }),
  hedge: F(2.4, 0.6, { plant: 1 }), lawn: F(4, 3, { free: 1, plant: 1 }), greenhouse: F(3.0, 4.0), compost: F(1.0, 1.0), beehive: F(0.5, 0.5),
  raintank: F(1.8, 1.8, { round: 1, water: 1 }), pergola: F(3.6, 3.0, { free: 1 }), pv: F(1.0, 1.7, { free: 1 }),
  // play
  sandpit: F(3.0, 3.0), swing: F(3.0, 2.2), slide: F(1.0, 3.5), climber: F(3.0, 3.0), playhouse: F(1.8, 1.8),
  trampoline: F(3.0, 3.0, { round: 1 }), hopscotch: F(0.9, 3.2, { free: 1 }), seesaw: F(0.4, 3.0), den: F(1.6, 1.6),
  // venues and commons
  'bar.counter': F(4.0, 1.3), stage: F(6.0, 4.0, { free: 1 }), seats: F(5.0, 3.6), 'set.flat': F(2.4, 0.3), 'set.door': F(1.2, 0.3),
  'set.bed': F(1.6, 2.1), 'set.table': F(1.6, 1.6), screen: F(4.0, 0.15), mirrorwall: F(4.0, 0.1), barre: F(3.0, 0.3),
  pool: F(8.0, 4.0, { water: 1 }), 'pool.lap': F(4.0, 20.0, { water: 1 }), hottub: F(2.2, 2.2, { water: 1, round: 1 }), plunge: F(1.6, 1.6, { water: 1 }),
  'sauna.bench': F(2.4, 1.2), massage: F(0.75, 1.95), 'couch.exam': F(0.7, 1.9), schooldesk: F(1.2, 1.1), blackboard: F(2.4, 0.1),
  reception: F(2.4, 0.9), mailboxes: F(2.4, 0.3), firepit: F(1.4, 1.4, { round: 1 }), fountain: F(2.0, 2.0, { water: 1, round: 1 }),
  treadmill: F(0.8, 1.9), weights: F(1.8, 1.2), mat: F(0.65, 1.8, { free: 1 }), pingpong: F(1.55, 2.75), pooltable: F(1.5, 2.7),
  cot: F(0.7, 1.3), playmat: F(2.0, 2.0, { free: 1 }), printer: F(1.2, 0.8), lathe: F(1.8, 0.7), tablesaw: F(1.2, 1.2),
  locker: F(1.8, 0.5, { store: 1 }), 'bench.park': F(1.8, 0.6),
  // ---- phase H4a additions
  // robots and service
  'robot.dock': F(0.8, 0.7), robot: F(0.5, 0.55), 'parcel.hatch': F(0.9, 0.5), gate: F(1.2, 0.08, { free: 1 }), guardrail: F(3.0, 0.08, { free: 1, guard: 1 }),
  bollard: F(0.25, 0.25, { round: 1 }), hood: F(0.9, 0.5, { free: 1 }), 'cubicle.partition': F(1.6, 0.05, { free: 1 }),
  // toilets and care
  'wc.cubicle': F(0.9, 1.6, { wc: 1 }), 'wc.row': F(2.7, 1.6, { wc: 3 }), 'wc.accessible': F(1.5, 2.2, { wc: 1, wcAcc: 1 }), nappy: F(0.9, 0.6),
  'bench.changing': F(1.8, 0.8), 'crib.bedside': F(0.5, 0.9), 'bed.hospital': F(1.0, 2.2, { sides: 0.9 }), 'hoist.track': F(3.0, 0.12, { free: 1 }),
  'hoist.pool': F(0.9, 1.2), 'pool.ramp': F(1.5, 6.0, { free: 1, water: 1 }), 'pool.steps': F(1.5, 1.2, { free: 1, water: 1 }),
  scooter: F(0.7, 1.3), 'scooter.bay': F(0.9, 1.5, { free: 1 }), wheelchair: F(0.7, 1.1), walker: F(0.6, 0.6), 'grab.rail': F(0.7, 0.08, { free: 1 }), 'call.point': F(0.15, 0.08, { free: 1 }),
  'couch.treatment': F(0.75, 1.95, { sides: 0.6 }),
  // ground and landscape
  path: F(6.0, 1.5, { free: 1 }), ramp: F(1.5, 6.0, { free: 1 }), steps: F(1.5, 1.2, { free: 1 }), hill: F(6.0, 5.0, { free: 1, plant: 1 }), 'water.play': F(4.0, 3.0, { water: 1, free: 1 }),
  'growbed.seated': F(1.2, 2.4, { plant: 1 }), 'growbed.standing': F(0.9, 2.4, { plant: 1 }),
  // play and sport. pitch.5v5 is the FA mini-soccer pitch for under 7s and 8s, 37 x 27 m, with 3.66 m (12 ft) goals.
  'pitch.5v5': F(27, 37, { free: 1, loud: 2 }), 'court.multi': F(12, 22, { free: 1, loud: 2 }), goal: F(3.66, 1.0, { loud: 2 }), 'climbing.wall': F(6.0, 1.2, { loud: 2 }),
  // shared life
  'market.stall': F(2.4, 1.8), 'oven.deck': F(1.6, 1.2), 'costume.rail': F(1.8, 0.6, { store: 1 }), 'piano.baby': F(1.5, 1.5, { loud: 2 }), 'piano.concert': F(1.6, 2.75, { loud: 2 }),
  'piano.digital': F(1.4, 0.45), 'seats.bank': F(8.0, 5.0), 'gym.rack': F(1.6, 1.8, { loud: 1 }), 'gym.bike': F(0.6, 1.2), 'gym.rower': F(0.6, 2.4), 'gym.bench': F(0.6, 1.6),
  'sauna.tier': F(2.4, 1.8), 'sauna.stove': F(0.7, 0.7), hearth: F(1.8, 0.8), 'table.shared': F(6.0, 1.9), 'table.refectory': F(8.0, 2.0), lockers: F(2.4, 0.5, { store: 1 }),
  'rack.cargo': F(2.6, 2.7), 'bike.cargo': F(0.9, 2.5), 'pram.park': F(2.4, 1.2),
  // a stair flight drawn as furniture (for mezzanines and open stairs on a floor; homes use a room of type 'stair')
  'stair.flight': F(1.0, 4.0),
  // ---- phase H6 venue symbols (SCHEMA.md, "Venue symbols"): so the long tail reads at a glance. The back (wall side) is north at rot 0.
  // bowling: one lane with its gutters (Striker: 3.38 m a pair), the pinsetter at the back, 18.29 m foul line to head pin, the approach in front
  'bowling.lane': F(1.69, 25.41, { loud: 2 }),
  // labs: an island bench with a sink at one end and a service spine; a ducted fume cupboard; a bench of microscopes
  'lab.bench': F(3.0, 1.5), 'fume.cupboard': F(1.5, 0.9), 'microscope.bench': F(2.4, 0.75),
  // making: a milling machine (the lathe is 'lathe'), a fenced CNC and robot-arm cell, a letterpress, a darkroom enlarger, a brewing vessel
  mill: F(1.6, 1.4, { loud: 2 }), 'robot.cell': F(4.0, 4.0, { loud: 2 }), 'press.print': F(1.8, 1.1, { loud: 1 }), enlarger: F(0.9, 0.7), 'brew.tun': F(1.4, 1.4, { round: 1 }),
  // sport: an 18 m archery lane (shooting line in front, 3 m behind the target) and its target boss; a competition trampoline (FIG frame
  // 5.05 x 2.91 m) with end decks; squash court floor markings (9.75 x 6.4 m, the front wall at the back); a 9 ft billiard table; the line
  // of a climbing wall with its matting
  'archery.lane': F(1.2, 21.0, { free: 1 }), 'archery.target': F(1.2, 0.6), 'trampoline.bed': F(2.91, 5.05, { loud: 1 }), 'court.squash': F(6.4, 9.75, { free: 1, loud: 2 }),
  'billiard.table': F(1.65, 2.95, { loud: 1 }), 'climbing.line': F(8.0, 2.5, { free: 1, loud: 1 }),
  // the sky: a telescope on its pier, and an observatory dome (5.03 m, Ash-Dome model R) with its slit and the telescope at the centre
  telescope: F(1.2, 1.2, { round: 1 }), dome: F(5.03, 5.03, { round: 1 }),
  // seats: cinema rows (wide seats with arms, a step to each row; the screen is at the back); a simulator rig; a golf simulator bay
  'seats.cinema': F(6.0, 4.4), 'sim.rig': F(1.0, 2.0, { loud: 1 }), 'sim.golf': F(5.0, 7.0),
};
// Flags on kinds defined above. seat: counts for the "somewhere to sit along the way" rule. loud: makes its room loud.
// front: clear depth needed in front for a door or drawer to open. kit: part of a kitchen aisle. pull: chairs on the two long sides.
// use: 'none' (no need to walk up to it) | 'any' (any side will do) | 'long' (either long side, or the front);
// default: the front, the side opposite the wall side (at rot: 0 the wall side is north, so the front is south).
const flag = (kinds, fl) => { for (const k of kinds) Object.assign(FURNITURE[k], fl); };
flag(['bench', 'bench.park', 'armchair', 'sofa.2', 'sofa.3', 'sofa.corner', 'windowseat', 'rocker', 'chair', 'bootbench'], { seat: 1 });
flag(['pingpong', 'piano.upright', 'piano.grand', 'weights', 'lathe', 'bar.counter'], { loud: 2 });
flag(['drums', 'tablesaw', 'stage'], { loud: 3 });
flag(['pooltable', 'treadmill', 'trampoline'], { loud: 1 });
flag(['wardrobe'], { front: 0.6 }); flag(['cupboard', 'locker', 'lockers'], { front: 0.5 });
flag(['fridge'], { front: 0.7, kit: 1 }); flag(['oven', 'dishwasher', 'range'], { front: 0.8, kit: 1 }); flag(['washer', 'dryer'], { front: 0.6 });
flag(['counter', 'island', 'island.stools', 'kitchen.pass'], { kit: 1 });
flag(['table.dining4', 'table.dining6', 'table.dining8', 'table.dining10', 'table.long', 'table.rest4', 'table.shared', 'table.refectory'], { pull: 'both', use: 'any' });
flag(['desk', 'desk.homework', 'schooldesk'], { pull: 'front' });
// baths are stepped into over a long side; a shower tray and an accessible WC are approached from the front or from either side
for (const k of ['bath', 'bath.accessible']) if (FURNITURE[k]) FURNITURE[k].use = 'long';
for (const k of ['shower', 'shower.level', 'wc.accessible']) if (FURNITURE[k]) FURNITURE[k].use = 'any';
// a robot's charging dock is walked up to by robots, not by people with 0.9 m to spare
if (FURNITURE['robot.dock']) FURNITURE['robot.dock'].use = 'none';
flag(['bed.double', 'bed.queen', 'bed.king'], { sides: 0.6, use: 'any' });
flag(['sofa.2', 'sofa.3', 'sofa.corner', 'island.stools', 'bench', 'bench.park', 'workbench', 'bar.counter', 'reception', 'toybox', 'hoist.pool', 'windowseat', 'nappy'], { use: 'any' });
flag(['bed.single', 'bed.bunk', 'bed.cot', 'cot', 'bed.hospital', 'couch.treatment', 'massage', 'couch.exam', 'table.round', 'table.coffee', 'table.cafe', 'table.rest2', 'table.side',
  'island', 'stool', 'chair', 'armchair', 'rocker', 'beanbag', 'lounger', 'pingpong', 'pooltable', 'sandpit', 'climber', 'playhouse', 'den', 'trampoline', 'swing', 'seesaw', 'slide',
  'firepit', 'fountain', 'hottub', 'plunge', 'pool', 'pool.lap', 'set.table', 'set.bed', 'easel', 'wheel', 'loom', 'tablesaw', 'drums', 'piano.grand', 'piano.baby', 'piano.concert',
  'robot', 'scooter', 'wheelchair', 'walker', 'bollard', 'market.stall', 'gym.rack', 'gym.bike', 'gym.rower', 'gym.bench', 'weights', 'treadmill', 'bike', 'bike.cargo', 'pram',
  'greenhouse', 'herbbed', 'herbbed.high', 'growbed.seated', 'growbed.standing', 'goal', 'seats', 'seats.bank', 'crib.bedside', 'table.shared', 'table.refectory', 'kiln', 'compost', 'beehive'], { use: 'any' });
flag(['bedside', 'tv', 'plant', 'planter', 'hedge', 'fireplace', 'stove', 'hearth', 'mirrorwall', 'blackboard', 'screen', 'set.flat', 'set.door', 'raintank', 'barre', 'toolwall',
  'sauna.stove', 'bikerack', 'rack.cargo', 'pram.park', 'airer', 'coats', 'climbing.wall'], { use: 'none' });
// phase H6 venue symbols: big pieces are walked up to from wherever the plan says; the fixed ones are not walked up to at all
flag(['lab.bench', 'microscope.bench', 'mill', 'press.print', 'enlarger', 'brew.tun', 'billiard.table', 'telescope', 'sim.rig', 'trampoline.bed', 'seats.cinema'], { use: 'any' });
flag(['bowling.lane', 'robot.cell', 'archery.lane', 'archery.target', 'court.squash', 'climbing.line', 'dome', 'sim.golf'], { use: 'none' });
flag(['fume.cupboard'], { front: 0.9 });


// ---------------------------------------------------------------- authoring helpers

const isPoly = (s) => Array.isArray(s) && Array.isArray(s[0]) && typeof s[0][0] === 'number';
const shapeOf = (r) => (isPoly(r) ? r : r && r.shape);

/** A room: room('living', 'living', rect(0,0,6,5), { name, note, main, outdoor }) */
export function room(id, type, shape, opts = {}) {
  return { id, type, shape, ...opts };
}
/** A floor space: space('cafe', 'cafe', rect(...) or [rect(...), rect(...)], { name, cat, note, walk, wall }) */
export function space(id, type, shape, opts = {}) {
  const parts = isPoly(shape) ? [shape] : shape;
  return { id, type, parts, ...opts };
}
/** A core element: core('s1', 'stair', rect(...)), core('l1', 'lift', rect(...), { cars: 2 }) */
export function core(id, kind, shape, opts = {}) {
  return { id, kind, shape, ...opts };
}
/**
 * A door between two rooms (ids), found on the wall they share.
 * opts: w (clear width, default 0.85), at [x,y] (a point on the wall, picks the wall and centres the door),
 * offset (metres from the wall's start, its west or north end, to the near jamb), pos (0..1 along the wall, default 0.5),
 * hinge 'start' | 'end', into (room id the leaf swings into; default b), kind 'hinged' | 'sliding' | 'pocket' |
 * 'double' | 'opening' | 'glazed' (sliding glass, counts as a window).
 */
export function door(a, b, opts = {}) {
  return { a, b, ...opts };
}
/** The front door of a unit, on the unit outline: entry('entry', { at, w: 1.0 }) */
export function entry(a, opts = {}) {
  return { a, b: 'out', kind: 'hinged', w: 1.0, entry: true, ...opts };
}
/** No wall between two rooms (open plan). */
export function open(a, b) {
  return { a, b, kind: 'open' };
}
/**
 * A window in `room` on its named edge 'N' | 'E' | 'S' | 'W' (the room's wall facing that way: the squarest within 45 degrees), an edge
 * index, or { facing: degrees } (a true bearing, clockwise from up the sheet) for a wall at any angle.
 * opts: w, offset (from the wall's start), pos (0..1), full (whole wall less 0.3 m each end), count (several, evenly spaced),
 * at [x,y] (picks among several walls facing the same way), kind 'window' | 'full' (floor to ceiling) | 'high' (clerestory).
 */
export function win(roomId, edge, opts = {}) {
  if (edge && typeof edge === 'object' && edge.facing != null) return { room: roomId, edge: 'N', facing: edge.facing, ...opts };
  return { room: roomId, edge, ...opts };
}
/**
 * Furniture: f('bed.king', x, y, { rot, w, d, tag, label }). (x, y) is the top-left corner of the footprint as drawn.
 * rot is clockwise: at 0 the back is north, 90 east, 180 south, 270 west.
 */
export function f(kind, x, y, opts = {}) {
  return { kind, x, y, ...opts };
}
/**
 * Furniture set against a wall of a rectangular room, back to the wall:
 * against(roomOrRect, 'N', 'sofa.3', 1.2) puts it 1.2 m along the north wall from its west end.
 * along: metres from the wall's start (west end for N and S walls, north end for E and W), 'c' to centre,
 * or a negative number to measure from the far end. opts.gap: distance off the wall.
 */
export function against(roomOrRect, edge, kind, along = 'c', opts = {}) {
  const lib = FURNITURE[kind] || { w: 1, d: 1 };
  const w = opts.w ?? lib.w, d = opts.d ?? lib.d, gap = opts.gap ?? 0;
  const o = { ...opts };
  delete o.gap; delete o.at;
  const polys = polysOf(roomOrRect);
  // the happy path: a room whose walls run along x and y, placed by its bounding box (unchanged since phase H1)
  if (typeof edge === 'string' && DIRS[edge] && polys.every((q) => isOrtho(q)) && !opts.at) {
    const b = bbox(polys.flat());
    const horizontal = edge === 'N' || edge === 'S';
    const len = horizontal ? b.w : b.h;
    const s = along === 'c' ? (len - w) / 2 : along < 0 ? len + along - w : along;
    if (edge === 'N') return f(kind, b.x0 + s, b.y0 + gap, { ...o, rot: 0 });
    if (edge === 'S') return f(kind, b.x0 + s, b.y1 - d - gap, { ...o, rot: 180 });
    if (edge === 'E') return f(kind, b.x1 - d - gap, b.y0 + s, { ...o, rot: 90 });
    return f(kind, b.x0 + gap, b.y0 + s, { ...o, rot: 270 });
  }
  // any wall at any angle: the piece stands with its back along the wall, measured from the wall's start
  const wl = wallOf(roomOrRect, edge, opts.at);
  if (!wl) return f(kind, 0, 0, { ...o, rot: 0 });
  const s = along === 'c' ? (wl.len - w) / 2 : along < 0 ? wl.len + along - w : along;
  return f(kind, 0, 0, { ...o, rot: 0, T: wallFrame(wl, s, w, gap) });
}
/** The polygons of a room, a space, a part of one ({ shape } / { parts }) or a bare polygon. */
function polysOf(r) {
  if (isPoly(r)) return [r];
  if (r && r.shape) return [r.shape];
  if (r && r.poly) return [r.poly];
  if (r && r.parts) return r.parts;
  return [];
}
/**
 * The wall of a room that an edge name picks: 'N' | 'E' | 'S' | 'W' (the wall whose outward face looks most nearly that way, within
 * 45 degrees), an edge index, or { facing: degrees clockwise from up the sheet }. `at` picks among several. The start of a wall is
 * its west end (its north end when it runs straight up the sheet), as for doors and windows.
 * Returns { a, b, len, n (outward unit normal), dir (unit vector from start to end), bearing } or null.
 */
export function wallOf(roomOrRect, edge, at = null) {
  const cands = wallCandidates(polysOf(roomOrRect), edge);
  const e = pickEdge(cands, at);
  if (!e) return null;
  const [a, b] = canonEdge(e.a, e.b), len = dist(a, b);
  return { a, b, len, n: e.n, dir: [(b[0] - a[0]) / len, (b[1] - a[1]) / len], bearing: sheetBearing(e.n) };
}
function wallCandidates(polys, edge) {
  const want = typeof edge === 'string' && DIRS[edge] ? DIRS[edge] : edge && typeof edge === 'object' && edge.facing != null ? bearingVec(edge.facing) : null;
  const all = [];
  polys.forEach((p) => p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if (dist(a, b) < 1e-6) return;
    const n = outwardNormal(p, a, b);
    all.push({ a, b, len: dist(a, b), n, i, dot: want ? n[0] * want[0] + n[1] * want[1] : 0 });
  }));
  if (typeof edge === 'number') return all.filter((e) => e.i === edge);
  if (!want) return [];
  // walls that face squarely that way (within 26 degrees) first, as before; failing those, the walls within 45 degrees of it
  const square = all.filter((e) => e.dot > 0.9);
  if (square.length) return square;
  const slant = all.filter((e) => e.dot > 0.7072);
  if (!slant.length) return [];
  const best = Math.max(...slant.map((e) => e.dot));
  return slant.filter((e) => e.dot > best - 0.02);
}
/** The transform that stands a piece w wide with its back on wall `wl`, `s` metres from the wall's start and `gap` off it. */
function wallFrame(wl, s, w, gap = 0) {
  const ni = [-wl.n[0], -wl.n[1]];           // into the room
  const t = [ni[1], -ni[0]];                 // the piece's own x axis: with y into the room, x runs so that nothing is mirrored
  const same = t[0] * wl.dir[0] + t[1] * wl.dir[1] > 0;
  const k = same ? s : s + w;
  const o = [wl.a[0] + wl.dir[0] * k + ni[0] * gap, wl.a[1] + wl.dir[1] * k + ni[1] * gap];
  return [t[0], t[1], ni[0], ni[1], o[0], o[1]];
}
/**
 * A kitchen run against a wall: worktop of length w with sink, hob and fridge, tagged for the work-triangle check.
 * kitchenRun(room, 'S', 0.6, { w: 3.6, sink: 0.4, hob: 2.2, fridge: 'end' | 'start' | false, oven: true })
 * sink and hob are offsets along the worktop.
 */
export function kitchenRun(roomOrRect, edge, along, { w = 3.6, sink = 0.4, hob = null, fridge = 'end', oven = false, dishwasher = null, at = null } = {}) {
  const ortho = typeof edge === 'string' && DIRS[edge] && polysOf(roomOrRect).every((q) => isOrtho(q)) && !at;
  const b = bbox(polysOf(roomOrRect).flat());
  const wl = ortho ? null : wallOf(roomOrRect, edge, at);
  const len = ortho ? (edge === 'N' || edge === 'S' ? b.w : b.h) : wl ? wl.len : 0;
  const s = along === 'c' ? (len - w) / 2 : along < 0 ? len + along - w : along;
  const ag = (kind, al, o = {}) => against(roomOrRect, edge, kind, al, at ? { ...o, at } : o);
  const out = [ag('counter', s, { w })];
  if (sink != null) out.push(ag('sink', s + sink));
  if (hob == null) hob = Math.max(sink + 1.5, w - 1.0);
  out.push(ag('hob', s + hob));
  if (oven) out.push(ag('oven', fridge === 'start' ? s + w : s - 0.6));
  // dishwasher: true puts it beside the sink; a number is its offset along the worktop (it sits under the worktop)
  if (dishwasher != null && dishwasher !== false) out.push(ag('dishwasher', s + (dishwasher === true ? sink + 0.95 : dishwasher)));
  if (fridge === 'end') out.push(ag('fridge', s + w + 0.02));
  if (fridge === 'start') out.push(ag('fridge', s - 0.72));
  return out;
}
/** Repeat an item (furniture, space, placement): array(f('table.rest4', 2, 2), { nx: 4, ny: 2, dx: 2.4, dy: 2.6 }) */
export function array(item, { nx = 1, ny = 1, dx = 0, dy = 0 } = {}) {
  const out = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push(shift(item, i * dx, j * dy, nx * ny > 1 ? `${j * nx + i + 1}` : ''));
  return out;
}
const shiftPoly = (p, dx, dy) => p.map(([x, y]) => [x + dx, y + dy]);
function shift(item, dx, dy, suffix) {
  if (Array.isArray(item) && !isPoly(item)) return item.map((it) => shift(it, dx, dy, suffix));
  const o = { ...item };
  if (o.T && 'x' in o && 'y' in o) o.T = compose(translateT(dx, dy), o.T); // a piece stood against an angled wall carries its own transform
  else if ('x' in o && 'y' in o) { o.x += dx; o.y += dy; }
  if (o.at) o.at = [o.at[0] + dx, o.at[1] + dy];
  if (o.shape) o.shape = shiftPoly(o.shape, dx, dy);
  if (o.parts) o.parts = o.parts.map((p) => shiftPoly(p, dx, dy));
  if (o.id && suffix && (o.shape || o.parts)) o.id = `${o.id}-${suffix}`;
  return o;
}
/** A caption on the plan: note('Morning sun', [x, y]) */
export function note(text, at, opts = {}) {
  return { text, at, ...opts };
}
/** A dwelling unit type. See SCHEMA.md for the fields. */
export function unit(spec) {
  return { kind: 'unit', ...spec };
}
/** A mirrored copy of a unit type (left-right). mirrorX(unitA, 'A2', { name }) */
export function mirrorX(base, id, over = {}) {
  return { kind: 'unit', id, base, mirror: 'x', ...over };
}
/** A mirrored copy of a unit type (top-bottom). */
export function mirrorY(base, id, over = {}) {
  return { kind: 'unit', id, base, mirror: 'y', ...over };
}
/**
 * Place a unit type on a floor: place('A', { at: [x, y], rot, mirror: 'x' | 'y' | 'xy', label, part }).
 * `rot` is any angle, clockwise in degrees (16 as readily as 90). The unit is mirrored in its own frame, turned, then moved so that the
 * top-left corner of its bounding box lands on `at`. For a home set out along a curve use place('A', bar(length, depth, { at, bearing })):
 * bar() works out `at` and `rot` from the centre and the way the home faces.
 */
export function place(unitId, opts = {}) {
  return { unit: unitId, ...opts };
}
/**
 * A rectangular home (a "bar") `lengthM` long and `depthM` deep, placed tangent to a curve.
 *   at       the anchor point on the sheet: the centre of the bar (default), or the middle of its outer or inner long face (anchor: 'outer' | 'inner')
 *   bearing  the way its outer long face looks, in degrees clockwise from up the sheet: 0 leaves the unit as drawn (its top wall
 *            facing up), 16 turns it 16 degrees clockwise. The long axis is the tangent of the curve at that point.
 * Returns { at, rot, centre, corners, bearing, tangent }: `at` and `rot` are what place() wants, so place('A', { ...bar(29.03, 14.4, p), label })
 * (or place('A', bar(...))) puts a unit whose frame is lengthM x depthM there. corners are top-left, top-right, bottom-right, bottom-left
 * of the bar as turned (its outer face first); use them to draw the plate or a space under the home.
 */
export function bar(lengthM, depthM, { at = [0, 0], bearing = 0, anchor = 'centre', ...rest } = {}) {
  const n = bearingVec(bearing), t = [-n[1], n[0]]; // n: out of the outer long face; t: along the bar, to the right when looking out
  const k = anchor === 'outer' ? -depthM / 2 : anchor === 'inner' ? depthM / 2 : 0;
  const c = [at[0] + n[0] * k, at[1] + n[1] * k];
  const P = (a, d) => [c[0] + t[0] * a + n[0] * d, c[1] + t[1] * a + n[1] * d];
  const L = lengthM / 2, D = depthM / 2;
  const corners = [P(-L, D), P(L, D), P(L, -D), P(-L, -D)];
  const bb = bbox(corners);
  return { ...rest, at: [bb.x0, bb.y0], rot: ((bearing % 360) + 360) % 360, centre: c, corners, bearing: ((bearing % 360) + 360) % 360, tangent: t };
}
/**
 * Points and bearings along a faceted crescent: `count` stations on a circle of `radius`, `stepDeg` apart (or an array of bearings,
 * one per station, for unequal steps), centred on the middle of the run. Each is { at, bearing, index }, ready for bar():
 *   arcPlacement(110, 6, 16).map((p) => place('E', bar(29.03, 14.4, p)))
 * opts: centre [x, y] of the circle (default: so that the station at bearing `mid` sits at `origin`), mid (bearing of the middle of
 * the run, default 0: the crescent bulges up the sheet and its hollow side faces down), origin (default [0, 0]).
 * Two bars L long and D deep whose centres are on the circle touch at their inner corners when stepDeg = 2 atan((L / 2) / (radius - D / 2)).
 */
export function arcPlacement(radius, count, stepDeg, { centre = null, mid = 0, origin = [0, 0] } = {}) {
  const bearings = Array.isArray(stepDeg) ? stepDeg.slice(0, count) : Array.from({ length: count }, (_, i) => mid + (i - (count - 1) / 2) * stepDeg);
  const m = bearingVec(mid);
  const c = centre || [origin[0] - m[0] * radius, origin[1] - m[1] * radius];
  return bearings.map((b, index) => { const v = bearingVec(b); return { at: [c[0] + v[0] * radius, c[1] + v[1] * radius], bearing: b, index, centre: c }; });
}
/** The step, in degrees, at which bars L long and D deep on a circle of `radius` (through their centres) touch at their inner corners. */
export const arcStep = (radius, lengthM, depthM) => (2 * Math.atan(lengthM / 2 / (radius - depthM / 2)) * 180) / Math.PI;
/** A floor type. levels: n or [from, to] inclusive. */
export function floor(spec) {
  return { kind: 'floor', ...spec };
}
/** A "day in the life" route: route('morning', 'A weekday morning', [stop(...)...]) */
export function route(id, name, stops, opts = {}) {
  return { id, name, stops, ...opts };
}
/** A stop on a route: stop([x, y], 'Coffee on the terrace', { time: '07:10', via: [[x, y], ...] }) */
export function stop(at, text, opts = {}) {
  return { at, text, ...opts };
}
export function building(spec) {
  return { kind: 'building', ...spec };
}
/** One storey of a multi-level home: unit({ levels: [level({ rooms, doors, windows, furniture, notes, outline }), level({...})] }) */
export function level(spec) {
  return { kind: 'level', ...spec };
}
/**
 * A declared line of sight, checked by ray casting: sightline(from, to, { name, require, max }).
 * from: [x, y] | 'sink' (a furniture tag or kind in this unit) | { unit: 'A north-west', furniture: 'sink' } | { unit, at: [x, y] } on a floor.
 * to: a room or space id | [x, y] | { site: 'court' } | { floor: 'ground', space: 'play' } (seen from above, in plan).
 */
export function sightline(from, to, opts = {}) {
  return { kind: 'sightline', from, to, ...opts };
}

const frameT = ({ at = [0, 0], rot = 0, mirror = null } = {}) => {
  let m = IDENT;
  if (mirror === 'x' || mirror === 'xy') m = compose(mirrorXT(), m);
  if (mirror === 'y' || mirror === 'xy') m = compose(mirrorYT(), m);
  if (rot) m = compose(rotateT(rot), m);
  return compose(translateT(at[0], at[1]), m);
};
const EDGE_OF = (v) => (Math.abs(v[0]) > Math.abs(v[1]) ? (v[0] > 0 ? 'E' : 'W') : v[1] > 0 ? 'S' : 'N');
const isPt = (q) => Array.isArray(q) && q.length === 2 && typeof q[0] === 'number';
const GROUP_KEYS = ['spaces', 'doors', 'windows', 'furniture', 'notes', 'cores', 'sightlines', 'stops', 'suites'];
function xform(item, m) {
  if (Array.isArray(item) && !isPoly(item) && !isPt(item)) return item.map((it) => xform(it, m));
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const o = { ...item };
  if (o.kind === 'suite') { for (const k of ['spaces', 'doors', 'windows', 'furniture', 'notes']) o[k] = xform(o[k], m); return o; }
  // a plain group object ({ spaces, doors, windows, furniture, notes, cores, sightlines, stops }): transform each list it holds
  if (o.kind == null && !o.shape && !o.parts && typeof o.x !== 'number' && o.a == null && o.room == null && !isPt(o.at) && GROUP_KEYS.some((k) => Array.isArray(o[k]))) { for (const k of GROUP_KEYS) if (o[k] != null) o[k] = xform(o[k], m); return o; }
  if ('unit' in o && o.kind !== 'sightline' && !('from' in o)) throw new Error('frame(): a unit placement cannot go in a frame; use place(unit, { at, rot, mirror })');
  if (typeof o.kind === 'string' && typeof o.x === 'number' && typeof o.y === 'number' && !o.shape && !o.parts) { o.T = o.T ? compose(m, o.T) : m; return o; }
  if (o.shape) o.shape = polyT(m, o.shape);
  if (o.parts) o.parts = o.parts.map((q) => polyT(m, q));
  if (isPt(o.at)) o.at = applyT(m, o.at);
  if (o.via) o.via = o.via.map((q) => applyT(m, q));
  if (o.stops) o.stops = xform(o.stops, m);
  if (o.room != null && (o.facing != null || (o.edge && typeof o.edge === 'object' && o.edge.facing != null))) {
    const b0 = o.facing != null ? o.facing : o.edge.facing;
    o.facing = sheetBearing(applyTv(m, bearingVec(b0))); if (typeof o.edge === 'object') o.edge = 'N';
  } else if (o.room != null && typeof o.edge === 'string' && DIRS[o.edge]) {
    // a frame turned by a right angle re-points the edge name; at any other angle the window keeps its true bearing
    const v = applyTv(m, DIRS[o.edge]), l = Math.hypot(v[0], v[1]) || 1;
    if (Math.max(Math.abs(v[0]), Math.abs(v[1])) / l > 0.9999) o.edge = EDGE_OF(v); else o.facing = sheetBearing(v);
  }
  if (o.kind === 'sightline') { if (isPt(o.from)) o.from = applyT(m, o.from); if (isPt(o.to)) o.to = applyT(m, o.to); }
  return o;
}
/**
 * A transform frame for floor content: draw a group of spaces, cores, doors, windows, furniture, notes and stops about the
 * origin, then mirror ('x' | 'y' | 'xy'), rotate clockwise (any angle; 0/90/180/270 keep walls square) and move it.
 * frame({ at: [x, y], rot: 90, mirror: 'x' }, [space(...), door(...), f(...)]) returns the transformed items (same nesting).
 * Unlike place(), nothing is normalised: the origin of the group lands on `at`. In a frame, position doors with `at`, not `offset`.
 */
export function frame(opts, items) {
  return xform(items, frameT(opts));
}
/**
 * Fractional placement: the CENTRE of the piece at a fraction of the room's bounding box.
 * put(room, 'table.round', { fx: 0.5, fy: 0.5 }), put(room, 'armchair', { fx: 0.85, fy: 0.2, rot: 200 })
 */
export function put(roomOrRect, kind, { fx = 0.5, fy = 0.5, ...opts } = {}) {
  const lib = FURNITURE[kind] || { w: 1, d: 1 };
  const w = opts.w ?? lib.w, d = opts.d ?? lib.d;
  const fr = ownFrame(roomOrRect);
  if (fr) {
    // a rectangle turned at an angle: fx runs along its first side, fy along the next, and the piece turns with the room
    const c = [fr.o[0] + fr.u[0] * fx * fr.w + fr.v[0] * fy * fr.h, fr.o[1] + fr.u[1] * fx * fr.w + fr.v[1] * fy * fr.h];
    const rot = ((opts.rot || 0) % 360 + 360) % 360;
    const m = compose(translateT(c[0], c[1]), compose([fr.u[0], fr.u[1], fr.v[0], fr.v[1], 0, 0], compose(rotateT(rot), translateT(-w / 2, -d / 2))));
    return f(kind, 0, 0, { ...opts, rot: 0, T: m });
  }
  const b = bbox(polysOf(roomOrRect).flat());
  const rot = ((opts.rot || 0) % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;
  return f(kind, b.x0 + fx * b.w - (swap ? d : w) / 2, b.y0 + fy * b.h - (swap ? w : d) / 2, opts);
}
/**
 * The own frame of a room that is a rectangle turned at an angle (not square to the sheet): origin at its first corner, u along its
 * first side, v along the next (turned so that nothing is mirrored), with the two lengths. Null for a room square to the sheet or of
 * any other shape: those are placed by their bounding box.
 */
function ownFrame(roomOrRect) {
  const polys = polysOf(roomOrRect);
  if (polys.length !== 1 || isOrtho(polys[0]) || !isRectAny(polys[0])) return null;
  const q = polys[0], w = dist(q[0], q[1]), h = dist(q[0], q[3]);
  let o = q[0], u = [(q[1][0] - q[0][0]) / w, (q[1][1] - q[0][1]) / w], v = [(q[3][0] - q[0][0]) / h, (q[3][1] - q[0][1]) / h];
  // a mirrored rectangle runs the other way round: start from its second corner so that u x v keeps the screen's handedness
  if (u[0] * v[1] - u[1] * v[0] < 0) { o = q[1]; u = [-u[0], -u[1]]; }
  return { o, u, v, w, h, angle: (Math.atan2(u[1], u[0]) * 180) / Math.PI };
}
/**
 * Fill a room (or rect) with a grid of one piece, centred, with a margin to the walls:
 * gridFill(restaurant, 'table.rest4', { dx: 3.0, dy: 3.0, margin: 1.2, rot: 0, max: 12, skip: (x, y, i, j) => false })
 */
export function gridFill(roomOrRect, kind, { dx, dy, margin = 0.9, max = Infinity, skip = null, ...opts } = {}) {
  const polys = polysOf(roomOrRect);
  const fr = ownFrame(roomOrRect);
  const b = fr ? { x0: 0, y0: 0, w: fr.w, h: fr.h } : bbox(polys.flat());
  const lib = FURNITURE[kind] || { w: 1, d: 1 };
  const rot = ((opts.rot || 0) % 360 + 360) % 360, swap = rot === 90 || rot === 270;
  const w = swap ? opts.d ?? lib.d : opts.w ?? lib.w, d = swap ? opts.w ?? lib.w : opts.d ?? lib.d;
  dx = dx ?? w + 0.9; dy = dy ?? d + 0.9;
  const nx = Math.max(0, Math.floor((b.w - 2 * margin - w) / dx) + 1), ny = Math.max(0, Math.floor((b.h - 2 * margin - d) / dy) + 1);
  const x0 = b.x0 + (b.w - ((nx - 1) * dx + w)) / 2, y0 = b.y0 + (b.h - ((ny - 1) * dy + d)) / 2;
  // a room with slanting walls that is not a rectangle: keep only the pieces that stand wholly inside it
  const slant = !fr && polys.some((q) => !isOrtho(q));
  const out = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (out.length >= max) break;
    const x = x0 + i * dx, y = y0 + j * dy;
    if (skip && skip(x, y, i, j)) continue;
    if (slant && !rect(x - 0.05, y - 0.05, w + 0.1, d + 0.1).every((q) => polys.some((pl) => pointInPoly(q, pl)))) continue;
    const it = f(kind, x, y, opts);
    if (fr) it.T = [fr.u[0], fr.u[1], fr.v[0], fr.v[1], fr.o[0], fr.o[1]];
    out.push(it);
  }
  return out;
}
/**
 * A rhythm of windows along one wall of a rectangular room or space, one per structural bay:
 * windowRhythm(living, 'N', { bay: 3.6, w: 1.8, kind: 'full' }). Give `id` when passing a bare rect.
 */
export function windowRhythm(roomOrSpace, edge, { bay = 3.6, w = 1.8, id = null, inset = 0, ...opts } = {}) {
  const polys = polysOf(roomOrSpace);
  const out = [];
  if (typeof edge === 'string' && DIRS[edge] && polys.every((q) => isOrtho(q))) {
    const b = bbox(polys.flat());
    const horizontal = edge === 'N' || edge === 'S';
    const len = (horizontal ? b.w : b.h) - 2 * inset;
    const n = Math.max(1, Math.round(len / bay));
    for (let i = 0; i < n; i++) {
      const t = inset + ((i + 0.5) / n) * len;
      const at = horizontal ? [b.x0 + t, edge === 'N' ? b.y0 : b.y1] : [edge === 'W' ? b.x0 : b.x1, b.y0 + t];
      out.push(win(id ?? roomOrSpace.id, edge, { w: Math.min(w, len / n - 0.4), at, ...opts }));
    }
    return out;
  }
  // a wall at any angle: the bays run along the wall itself
  const wl = wallOf(roomOrSpace, edge, opts.at);
  if (!wl) return out;
  const len = wl.len - 2 * inset, n = Math.max(1, Math.round(len / bay));
  for (let i = 0; i < n; i++) {
    const t = inset + ((i + 0.5) / n) * len;
    out.push(win(id ?? roomOrSpace.id, typeof edge === 'number' ? edge : { facing: wl.bearing }, { w: Math.min(w, len / n - 0.4), ...opts, at: [wl.a[0] + wl.dir[0] * t, wl.a[1] + wl.dir[1] * t] }));
  }
  return out;
}
/**
 * Subdivide floor-level commons into sub-rooms, drawn like a unit in its own frame and dropped on the floor:
 * suite('guest1', { at: [x, y], rot, mirror, name: 'Guest suite 1', rooms: [room('bed', 'guestsuite', rect(...)), room('bath', 'bath', rect(...))],
 *   doors: [door('bed', 'bath'), door('bed', '@street')], windows: [win('bed', 'N')], furniture: [...] })
 * Each room becomes a floor space with id '<suite>.<room>' and takes the category of its type. In doors, '@id' names a space
 * or core outside the suite and 'out' the plate edge. Put the result in floor({ suites: [...] }).
 */
export function suite(id, { at = [0, 0], rot = 0, mirror = null, name = null, rooms = [], doors = [], windows = [], furniture = [], notes = [] } = {}) {
  const pre = (x) => (x === 'out' ? 'out' : typeof x === 'string' && x[0] === '@' ? x.slice(1) : `${id}.${x}`);
  const fl = (a) => (a || []).flat(Infinity).filter(Boolean);
  const spaces = fl(rooms).map(({ shape, ...r }) => ({ ...r, id: pre(r.id), parts: [shape], suite: id, suiteName: name }));
  const out = {
    kind: 'suite', id, name, spaces,
    doors: fl(doors).map((d) => ({ ...d, a: pre(d.a), b: pre(d.b), into: d.into ? pre(d.into) : undefined })),
    windows: fl(windows).map((w0) => ({ ...w0, room: pre(w0.room) })), furniture: fl(furniture), notes: fl(notes),
  };
  return xform(out, frameT({ at, rot, mirror }));
}

// ---------------------------------------------------------------- resolver

const flat = (a) => (a || []).flat(Infinity).filter(Boolean);
const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

function canonEdge(a, b) {
  // start = west end, or north end for vertical walls
  if (a[0] < b[0] - 1e-9 || (Math.abs(a[0] - b[0]) <= 1e-9 && a[1] <= b[1])) return [a, b];
  return [b, a];
}

/** Place an opening of width w on edge [a,b]. Returns {p1,p2,c,dir,len} or null. */
function alongEdge(edge, w, { at, offset, pos }, margin = 0.05) {
  const [a, b] = canonEdge(edge[0], edge[1]);
  const len = dist(a, b);
  if (len < w + 2 * margin - 1e-6) return null;
  const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let s;
  if (offset != null) s = offset;
  else if (at) s = (at[0] - a[0]) * dir[0] + (at[1] - a[1]) * dir[1] - w / 2;
  else s = (pos ?? 0.5) * (len - w);
  s = Math.max(margin, Math.min(len - w - margin, s));
  const p1 = [a[0] + dir[0] * s, a[1] + dir[1] * s], p2 = [a[0] + dir[0] * (s + w), a[1] + dir[1] * (s + w)];
  return { p1, p2, c: [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], dir, len };
}

function pickEdge(cands, at) {
  if (!cands.length) return null;
  if (at) {
    let best = null, bd = Infinity;
    for (const e of cands) {
      const m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
      const l = dist(e.a, e.b);
      const tt = Math.max(0, Math.min(1, ((at[0] - e.a[0]) * (e.b[0] - e.a[0]) + (at[1] - e.a[1]) * (e.b[1] - e.a[1])) / (l * l)));
      const d = dist(at, [e.a[0] + tt * (e.b[0] - e.a[0]), e.a[1] + tt * (e.b[1] - e.a[1])]) + dist(at, m) * 1e-6;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  return cands.slice().sort((p, q) => q.len - p.len)[0];
}

/** Resolve doors between regions. regions: Map id -> {polys}. outline: polygons for 'out'. */
function resolveDoors(doors, regionPolys, outPolys, issues, where) {
  const out = [], opens = [];
  for (const d of flat(doors)) {
    if (d.kind === 'open') { opens.push([d.a, d.b]); continue; }
    const A = regionPolys.get(d.a);
    const B = d.b === 'out' ? outPolys : regionPolys.get(d.b);
    if (!A || !B) { issues.push({ rule: 'schema', where, msg: `door ${d.a} to ${d.b}: unknown room id "${!A ? d.a : d.b}"` }); continue; }
    const cands = [];
    for (const pa of A) for (const pb of B) cands.push(...sharedEdges(pa, pb, 1e-6, 0.3));
    const e = pickEdge(cands, d.at);
    const w = d.w ?? (d.kind === 'glazed' ? 1.8 : d.kind === 'double' ? 1.6 : d.kind === 'opening' ? 1.2 : 0.85);
    const pl = e && alongEdge([e.a, e.b], w, d);
    if (!pl) { issues.push({ rule: 'schema', where, msg: `door ${d.a} to ${d.b}: the rooms share no wall long enough for a ${w} m door` }); continue; }
    // normal pointing into the room the leaf swings into
    const into = d.into ?? (d.b === 'out' ? d.a : d.b);
    let n = [-pl.dir[1], pl.dir[0]];
    const polysInto = into === 'out' ? null : regionPolys.get(into) || A;
    const probe = [pl.c[0] + n[0] * 0.08, pl.c[1] + n[1] * 0.08];
    const inInto = polysInto ? polysInto.some((p) => pointInPoly(probe, p, { strict: true, tol: 1e-6 })) : !A.some((p) => pointInPoly(probe, p, { strict: true, tol: 1e-6 }));
    if (!inInto) n = [-n[0], -n[1]];
    out.push({ a: d.a, b: d.b, kind: d.kind || 'hinged', w, p1: pl.p1, p2: pl.p2, c: pl.c, dir: pl.dir, n, hinge: d.hinge || 'start', into, entry: !!d.entry || d.b === 'out', glazed: d.kind === 'glazed' || !!d.glazed, step: d.step || 0, escape: !!d.escape, fire: !!d.fire, gate: !!d.gate });
  }
  return { doors: out, opens };
}

function resolveWindows(wins, regionPolys, issues, where) {
  const out = [];
  for (const w0 of flat(wins)) {
    const polys = regionPolys.get(w0.room);
    if (!polys) { issues.push({ rule: 'schema', where, msg: `window: unknown room id "${w0.room}"` }); continue; }
    // the wall: 'N' | 'E' | 'S' | 'W' (the wall that looks most nearly that way), an edge index, or { facing: degrees clockwise from up }
    const cands = wallCandidates(polys, w0.facing != null ? { facing: w0.facing } : w0.edge);
    const e = pickEdge(cands, w0.at);
    if (!e) { issues.push({ rule: 'schema', where, msg: `window in ${w0.room}: no wall facing ${w0.facing != null ? w0.facing + ' degrees' : typeof w0.edge === 'object' ? JSON.stringify(w0.edge) : w0.edge}` }); continue; }
    const count = w0.count || 1;
    const full = w0.full || w0.kind === 'full' && w0.w == null;
    let w = w0.w ?? (full ? e.len - 0.6 : Math.min(e.len - 0.6, Math.max(1.2, e.len * 0.55)));
    if (count > 1 && w0.w == null) w = Math.min(1.8, (e.len - 0.6) / count - 0.6);
    for (let k = 0; k < count; k++) {
      const o = count > 1 ? { offset: ((k + 0.5) / count) * e.len - w / 2 } : w0;
      const pl = alongEdge([e.a, e.b], w, o, 0.15);
      if (!pl) { issues.push({ rule: 'schema', where, msg: `window in ${w0.room} on ${w0.edge}: wall too short for a ${round(w)} m window` }); break; }
      out.push({ room: w0.room, kind: w0.kind || (w0.full ? 'full' : 'window'), w, p1: pl.p1, p2: pl.p2, c: pl.c, dir: pl.dir, n: e.n });
    }
  }
  return out;
}

function furnitureMatrix(it, w, d) {
  const rot = ((it.rot || 0) % 360 + 360) % 360;
  if (rot === 0) return translateT(it.x, it.y);
  if (rot === 90) return compose(translateT(it.x + d, it.y), rotateT(90));
  if (rot === 180) return compose(translateT(it.x + w, it.y + d), rotateT(180));
  if (rot === 270) return compose(translateT(it.x, it.y + w), rotateT(270));
  // free angle: rotate about the centre of the unrotated footprint at (x, y)
  return compose(translateT(it.x + w / 2, it.y + d / 2), compose(rotateT(rot), translateT(-w / 2, -d / 2)));
}

function resolveFurniture(items, issues, where) {
  const out = [];
  for (const it of flat(items)) {
    const lib = FURNITURE[it.kind];
    if (!lib) { issues.push({ rule: 'schema', where, msg: `furniture: unknown kind "${it.kind}"` }); continue; }
    const w = it.w ?? lib.w, d = it.d ?? lib.d;
    const m0 = furnitureMatrix(it, w, d), m = it.T ? compose(it.T, m0) : m0;
    out.push({ kind: it.kind, w, d, m, poly: polyT(m, rect(0, 0, w, d)), tag: it.tag ?? lib.tag ?? null, label: typeof it.label === 'string' ? it.label : null, lib, seed: it.seed, rise: it.rise ?? null, noAccess: !!it.noAccess });
  }
  return out;
}

/**
 * Wall segments from a set of regions that tile an area.
 * regions: [{id, polys, outdoor, group, nowall}]. Segments shared by two regions of the same group
 * (or listed in opens) get no wall. Returns [{a, b, type, ids}] with type 'ext' | 'int' | 'rail' | 'line' | 'open'.
 */
export function buildWalls(regions, opens = []) {
  const K = (v) => Math.round(v * 1000);
  const pts = [];
  for (const r of regions) for (const p of r.polys) for (const q of p) pts.push(q);
  const segs = new Map();
  for (const r of regions) for (const p of r.polys) {
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const len = dist(a, b);
      if (len < 1e-6) continue;
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
      const cuts = [0, len];
      for (const q of pts) {
        const tt = (q[0] - a[0]) * ux + (q[1] - a[1]) * uy;
        if (tt <= 1e-4 || tt >= len - 1e-4) continue;
        if (Math.abs((q[0] - a[0]) * uy - (q[1] - a[1]) * ux) > 1e-4) continue;
        cuts.push(tt);
      }
      cuts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < cuts.length; k++) {
        if (cuts[k + 1] - cuts[k] < 1e-4) continue;
        const [s, e] = canonEdge([a[0] + ux * cuts[k], a[1] + uy * cuts[k]], [a[0] + ux * cuts[k + 1], a[1] + uy * cuts[k + 1]]);
        const key = `${K(s[0])},${K(s[1])},${K(e[0])},${K(e[1])}`;
        if (!segs.has(key)) segs.set(key, { a: s, b: e, regs: [] });
        const sg = segs.get(key);
        if (!sg.regs.includes(r)) sg.regs.push(r);
        else sg.seam = true; // two parts of one region meet here: no wall
      }
    }
  }
  const isOpen = (x, y) => opens.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
  const out = [];
  for (const sg of segs.values()) {
    const [r1, r2] = sg.regs;
    if (sg.seam && !r2) continue;
    let type;
    if (r2) {
      if (r1.unit || r2.unit) continue; // units draw their own outer walls
      if ((r1.group && r1.group === r2.group) || r1.id === r2.id) continue;
      if (r1.voidr && r2.voidr) continue;
      if (r1.voidr || r2.voidr) type = 'rail';
      else if (isOpen(r1.id, r2.id) || r1.nowall || r2.nowall) type = 'open';
      else if (r1.walk && r2.walk) type = 'line';
      else if (r1.outdoor && r2.outdoor) type = 'line';
      else if (r1.outdoor || r2.outdoor || !!r1.openAir !== !!r2.openAir) type = 'ext'; // inside against open air (a lobby beside an open gallery)
      else type = 'int';
    } else {
      if (r1.unit) continue;
      if (r1.voidr && !r1.edgeWall) continue;
      type = r1.outdoor ? 'rail' : 'ext';
    }
    out.push({ a: sg.a, b: sg.b, type, ids: sg.regs.map((r) => r.id) });
  }
  return mergeCollinear(out);
}

function mergeCollinear(segs) {
  // join touching collinear segments of the same type and the same neighbours so walls draw as long runs (at any angle)
  const out = [];
  const key = (s) => s.type + '|' + s.ids.join(',');
  const groups = new Map();
  for (const s of segs) {
    let k;
    if (Math.abs(s.a[0] - s.b[0]) < 1e-6) k = '|v' + Math.round(s.a[0] * 1000);
    else if (Math.abs(s.a[1] - s.b[1]) < 1e-6) k = '|h' + Math.round(s.a[1] * 1000);
    else {
      // a slanting line: its direction (to a thousandth of a degree) and its distance from the origin (to the millimetre)
      const l = dist(s.a, s.b), ux = (s.b[0] - s.a[0]) / l, uy = (s.b[1] - s.a[1]) / l;
      k = '|x' + Math.round(Math.atan2(uy, ux) * 57295.78) + ':' + Math.round((s.a[0] * uy - s.a[1] * ux) * 1000);
    }
    k = key(s) + k;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  for (const g of groups.values()) {
    g.sort((p, q) => (p.a[0] - q.a[0]) || (p.a[1] - q.a[1]));
    let cur = { ...g[0] };
    for (let i = 1; i < g.length; i++) {
      if (dist(cur.b, g[i].a) < 1e-4) cur.b = g[i].b;
      else { out.push(cur); cur = { ...g[i] }; }
    }
    out.push(cur);
  }
  return out;
}

const _unitCache = new WeakMap();
const boxRect = (polys) => { const b = bbox(polys.flat()); return rect(b.x0, b.y0, b.w, b.h); };
const loudOf = (v, T) => (v === true ? 2 : v === false ? 0 : v ?? (T && T.loud) ?? 0);

/** Fill in everything on a resolved unit that is derived from its flat lists (called after resolving and after every transform). */
function finishUnit(u) {
  u.outline = u.outlines[0];
  u.parts = u.outlines.map((outline, k) => {
    const rooms = u.rooms.filter((r) => r.lv === k);
    return {
      lv: k, outline, rooms, doors: u.doors.filter((d) => d.lv === k), windows: u.windows.filter((w) => w.lv === k), furniture: u.furniture.filter((it) => it.lv === k),
      walls: u.walls.filter((w) => w.lv === k), notes: u.notes.filter((n) => (n.lv || 0) === k), bbox: bbox(outline), roomById: new Map(rooms.map((r) => [r.id, r])), opens: u.opens,
    };
  });
  u.nLevels = u.parts.length;
  // the level the front door is on: declared (entryLevel, for a home entered from an access deck with rooms a flight up or down),
  // else the first level that has a front door, else the lowest
  if (u.entryLevel == null || !u.parts[u.entryLevel]) { const k = u.parts.findIndex((q) => q.doors.some((d) => d.b === 'out' && d.entry && !d.escape)); u.entryLevel = k < 0 ? 0 : k; }
  u.frame = boxRect(u.outlines);
  u.bbox = bbox(u.outline);
  u.roomById = new Map(u.rooms.map((r) => [r.id, r]));
  const sum = (list, fn) => list.reduce((a, x) => a + fn(x), 0);
  u.partPrivate = u.parts.map((p) => polyArea(p.outline) - sum(p.rooms.filter((r) => r.outdoor || r.void), (r) => r.area));
  u.partOutdoor = u.parts.map((p) => sum(p.rooms.filter((r) => r.outdoor), (r) => r.area));
  u.outlineArea = sum(u.outlines, polyArea);
  u.outdoorArea = sum(u.rooms.filter((r) => r.outdoor), (r) => r.area);
  u.voidArea = sum(u.rooms.filter((r) => r.void), (r) => r.area);
  // Private area is measured to the dwelling outline on every level, less private outdoor rooms and double-height voids.
  // An internal stair counts on each level it passes through (the usual gross internal area convention).
  u.privateArea = u.outlineArea - u.outdoorArea - u.voidArea;
  // internal stairs: stair rooms on consecutive levels that sit over one another
  u.stairLinks = [];
  for (let k = 0; k + 1 < u.parts.length; k++) {
    for (const a of u.parts[k].rooms.filter((r) => r.stair)) for (const c of u.parts[k + 1].rooms.filter((r) => r.stair)) {
      const ov = overlapArea(a.poly, c.poly);
      if (ov > 0.5) u.stairLinks.push({ a: a.id, b: c.id, overlap: ov, aligned: ov >= 0.98 * Math.max(a.area, c.area) });
    }
  }
  return u;
}

/** One level of a unit as a unit-shaped object (what a floor placement carries; single-level units have one part). */
export function unitPart(u, k = 0) {
  const p = u.parts[k];
  return { ...u, ...p, part: k };
}

/** Resolve a unit type into full geometry. */
export function resolveUnit(spec) {
  if (_unitCache.has(spec)) return _unitCache.get(spec);
  let u;
  if (spec.base) {
    const base = resolveUnit(spec.base);
    const m0 = spec.mirror === 'y' ? mirrorYT() : mirrorXT();
    const b = bbox(polyT(m0, base.frame));
    u = transformUnit(base, compose(translateT(-b.x0, -b.y0), m0));
    u.id = spec.id; u.name = spec.name ?? base.name; u.spec = spec;
    for (const k of ['occupants', 'accessible', 'households', 'description']) if (spec[k] != null) u[k] = spec[k];
  } else {
    const issues = [];
    const where = `unit ${spec.id}`;
    const levelSpecs = spec.levels ? flat(spec.levels) : [spec];
    const ids = new Set();
    const all = { rooms: [], doors: [], opens: [], windows: [], furniture: [], walls: [], notes: [], outlines: [] };
    levelSpecs.forEach((ls, k) => {
      const rooms = flat(ls.rooms).map((r) => {
        const T = TYPES[r.type];
        if (!T) issues.push({ rule: 'schema', where, msg: `room ${r.id}: unknown type "${r.type}"` });
        const isVoid = !!(T && T.cat === 'void');
        const outdoor = !isVoid && (r.outdoor ?? !!(T && T.outdoor));
        const lab = r.label === false ? false : typeof r.label === 'string' ? r.label : undefined; // label: true means "use the name"
        return {
          id: r.id, type: r.type, T: T || {}, name: r.name || (T ? T.label : r.id), poly: r.shape, area: polyArea(r.shape), bbox: bbox(r.shape), lv: k,
          outdoor, void: isVoid, stair: !!(T && T.stairs), cat: isVoid ? 'void' : outdoor ? 'private-outdoor' : 'private', note: r.note || null, main: !!r.main, level: r.level || 0, label: lab,
          habitable: r.habitable ?? !!(T && T.habitable), isRect: isRectPoly(r.shape), loud: loudOf(r.loud, T), sleep: r.sleep ?? !!(T && T.sleep),
          accessible: !!r.accessible, protected: !!r.protected, buffer: r.buffer || r.acoustic || null, planting: r.planting,
        };
      });
      for (const r of rooms) { if (ids.has(r.id)) issues.push({ rule: 'schema', where, msg: `duplicate room id "${r.id}"${levelSpecs.length > 1 ? ' (room ids must be unique across the levels of a unit)' : ''}` }); ids.add(r.id); }
      const outline = ls.outline || (rooms.length ? boxRect(rooms.map((r) => r.poly)) : rect(0, 0, 1, 1));
      const regionPolys = new Map(rooms.map((r) => [r.id, [r.poly]]));
      const { doors, opens } = resolveDoors(ls.doors, regionPolys, [outline], issues, where);
      const windows = resolveWindows(ls.windows, regionPolys, issues, where);
      const furniture = resolveFurniture(ls.furniture, issues, where);
      for (const it of furniture) {
        const c = centroid(it.poly);
        const r = rooms.find((q) => pointInPoly(c, q.poly));
        it.room = r ? r.id : null;
      }
      const walls = buildWalls(rooms.map((r) => ({ id: r.id, polys: [r.poly], outdoor: r.outdoor, voidr: r.void, edgeWall: true })), opens);
      const tag = (list) => list.map((x) => ({ ...x, lv: k }));
      all.rooms.push(...rooms); all.doors.push(...tag(doors)); all.opens.push(...opens); all.windows.push(...tag(windows)); all.furniture.push(...tag(furniture));
      all.walls.push(...tag(walls)); all.notes.push(...flat(ls.notes).map((n) => ({ ...n, lv: k }))); all.outlines.push(outline);
    });
    u = finishUnit({
      id: spec.id, name: spec.name || spec.id, description: spec.description || '', occupants: spec.occupants ?? 1, households: spec.households ?? 1,
      entryLevel: spec.entryLevel ?? null, accessible: !!spec.accessible, stepFree: spec.stepFree, clearHeight: spec.clearHeight ?? null, floorToFloor: spec.floorToFloor ?? 3.6, sprinklered: spec.sprinklered !== false,
      ...all, routes: flat(spec.routes), sightlines: flat(spec.sightlines), issues, spec, mirrored: false,
    });
  }
  _unitCache.set(spec, u);
  return u;
}

/** Apply a transform to every piece of a resolved unit's geometry. */
export function transformUnit(u, m) {
  const P = (p) => applyT(m, p), V = (v) => applyTv(m, v);
  const flip = detT(m) < 0;
  return finishUnit({
    ...u,
    outlines: u.outlines.map((o) => polyT(m, o)),
    rooms: u.rooms.map((r) => ({ ...r, poly: polyT(m, r.poly), bbox: bbox(polyT(m, r.poly)) })),
    // keep p1 as the "start" jamb the hinge refers to
    doors: u.doors.map((d) => ({ ...d, p1: P(d.p1), p2: P(d.p2), c: P(d.c), dir: V(d.dir), n: V(d.n) })),
    windows: u.windows.map((w) => ({ ...w, p1: P(w.p1), p2: P(w.p2), c: P(w.c), dir: V(w.dir), n: V(w.n) })),
    furniture: u.furniture.map((it) => ({ ...it, m: compose(m, it.m), poly: polyT(m, it.poly) })),
    walls: u.walls.map((w) => ({ ...w, a: P(w.a), b: P(w.b) })),
    notes: u.notes.map((n) => ({ ...n, at: P(n.at) })),
    routes: u.routes.map((r) => ({ ...r, stops: r.stops.map((s) => ({ ...s, at: P(s.at), via: s.via ? s.via.map(P) : undefined })) })),
    sightlines: u.sightlines.map((sl) => ({ ...sl, from: isPt(sl.from) ? P(sl.from) : sl.from, to: isPt(sl.to) ? P(sl.to) : sl.to })),
    mirrored: flip ? !u.mirrored : u.mirrored,
  });
}

/** Circulation that ties two structures together without being part of either. */
const TIE_TYPES = new Set(['bridge', 'link']);
/**
 * The structures of a floor: the separate volumes its plate is drawn as. Plate polygons that share an edge (0.5 m or more) or overlap
 * are one structure. A plate polygon that is all bridge or glazed link (space types `bridge` and `link`), or a core standing in a gap,
 * is a TIE: it joins structures but belongs to none. Returns [{ id, polys, area, diag, bbox, ties: [indices of ties that touch it] }]
 * with .ties = [{ polys, joins: [structure ids], kind: 'bridge' | 'core' }] on the array.
 */
export function structuresOf(plate, spaces = [], cores = []) {
  const tieParts = spaces.filter((q) => TIE_TYPES.has(q.type)).flatMap((q) => q.parts), gapCores = cores.filter((c) => c.gap).map((c) => c.poly);
  const covered = (pl, by) => { let a = 0; for (const q of by) a += overlapArea(pl, q); return a >= 0.9 * polyArea(pl); };
  const kind = plate.map((pl) => (gapCores.length && covered(pl, gapCores) ? 'core' : tieParts.length && covered(pl, tieParts) ? 'bridge' : null));
  const touch = (a, c) => sharedEdges(a, c, 0.02, 0.5).length > 0 || polysOverlap(a, c, 0.02);
  const solid = plate.map((pl, i) => i).filter((i) => !kind[i]);
  const comp = new Map();
  let n = 0;
  for (const i of solid) {
    if (comp.has(i)) continue;
    comp.set(i, n);
    const q = [i];
    while (q.length) { const k = q.pop(); for (const j of solid) if (!comp.has(j) && touch(plate[k], plate[j])) { comp.set(j, n); q.push(j); } }
    n++;
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const polys = solid.filter((i) => comp.get(i) === k).map((i) => plate[i]);
    out.push({ id: k, polys, area: polys.reduce((a, q) => a + polyArea(q), 0), diag: diameter(polys), bbox: bbox(polys.flat()), ties: [] });
  }
  const near = (a, c) => touch(a, c) || sharedEdges(a, c, 0.05, 0.3).length > 0;
  out.ties = plate.map((pl, i) => (kind[i] ? { polys: [pl], kind: kind[i], joins: out.filter((st) => st.polys.some((q) => near(pl, q))).map((st) => st.id) } : null)).filter(Boolean);
  out.ties.forEach((t, ti) => { for (const id of t.joins) out[id].ties.push(ti); });
  /** The structure a point stands in (or the nearest, within `reach` metres), else -1. */
  out.at = (pt, reach = 0.6) => {
    for (const st of out) if (st.polys.some((q) => pointInPoly(pt, q))) return st.id;
    let best = -1, bd = reach;
    for (const st of out) for (const q of st.polys) for (let e = 0; e < q.length; e++) { const a = q[e], c = q[(e + 1) % q.length], l2 = (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2; let t = l2 ? ((pt[0] - a[0]) * (c[0] - a[0]) + (pt[1] - a[1]) * (c[1] - a[1])) / l2 : 0; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(pt[0] - a[0] - t * (c[0] - a[0]), pt[1] - a[1] - t * (c[1] - a[1])); if (d < bd) { bd = d; best = st.id; } }
    return best;
  };
  return out;
}

const levelRange = (lv) => (Array.isArray(lv) ? [lv[0], lv[1] ?? lv[0]] : [lv ?? 0, lv ?? 0]);
const _bCache = new WeakMap();
/** Standard lift cars, internal width x depth in metres (see SCHEMA.md for sources). */
export const LIFT_CARS = { standard: [1.1, 1.4], large: [1.6, 1.4], stretcher: [1.4, 2.4], bed: [1.8, 2.7], goods: [1.4, 2.4], robot: [1.1, 1.4] };

function resolveSpace(s, T, where, issues, overrides, floorId) {
  if (!T) issues.push({ rule: 'schema', where, msg: `space ${s.id}: unknown type "${s.type}"` });
  const typeCat = T ? T.cat : 'commons', typeOutdoor = !!(T && T.outdoor);
  let outdoor = typeOutdoor, open = !!(s.open ?? (T && T.open));
  const note = (kind, from, to) => overrides.push({ floor: floorId, id: s.id, name: s.name || s.id, kind, from, to, why: s.why || null });
  if (s.outdoor != null && !!s.outdoor !== typeOutdoor) {
    if (s.outdoor && (typeCat === 'circulation' || typeCat === 'overhead')) { open = true; note('outdoor', typeCat, typeCat === 'circulation' ? 'open circulation' : typeCat); } // ruling 2: stays on its own line
    else { outdoor = !!s.outdoor; note('outdoor', typeOutdoor ? 'shared-outdoor' : typeCat, outdoor ? 'shared-outdoor' : typeCat); }
  }
  const natural = typeCat === 'void' ? 'void' : outdoor ? 'shared-outdoor' : typeCat;
  let cat = natural;
  if (s.cat && s.cat !== natural) {
    if (!CATEGORIES.includes(s.cat)) issues.push({ rule: 'schema', where, msg: `space ${s.id}: unknown category "${s.cat}"` });
    else { cat = s.cat; note('cat', natural, s.cat); }
  }
  const parts = s.parts;
  const lab = s.label === false ? false : typeof s.label === 'string' ? s.label : undefined;
  return {
    id: s.id, type: s.type, T: T || {}, name: s.name || (s.suiteName && T ? `${s.suiteName}: ${T.label.toLowerCase()}` : T ? T.label : s.id), parts, area: parts.reduce((a, q) => a + polyArea(q), 0),
    bbox: bbox(parts.flat()), outdoor: cat === 'shared-outdoor', cat, note: s.note || null, walk: s.walk ?? !!(T && T.walk), landing: s.landing || null, nowall: s.wall === false,
    planting: s.planting, host: s.host || null, isRect: parts.length === 1 && isRectAny(parts[0]), label: lab,
    open: open && cat === 'circulation', glazed: !!(s.glazed ?? (T && T.glazed)), covered: s.covered ?? null, why: s.why || null,
    loud: loudOf(s.loud, T), sleep: s.sleep ?? !!(T && T.sleep), buffer: s.buffer || s.acoustic || null, occupancy: s.occupancy ?? null, load: s.load ?? (T && T.load) ?? null,
    zone: s.zone || 'residents', sunny: s.sunny ?? null, guard: !!s.guard, suite: s.suite || null, habitable: s.habitable ?? null, accessible: !!s.accessible, toilets: s.toilets ?? null,
    destination: s.destination || null,
    // space programming (programme.js): who the room serves and which programme room it is
    // the two kinds of shared space (HOMES_SPEC.md): 'residents' (private to the people who live here, re-fitted by their vote) or 'open' (a local venue)
    access: s.access ?? null,
    enclosed: !!s.enclosed, serves: s.serves ?? null, use: s.use || null, affinity: s.affinity ?? null, programmeWhy: s.programmeWhy || null, programmeWhyFrom: s.programmeWhy ? 'room' : null, rated: s.rated ?? null,
    // phase H6 (abundance.js): an open room's basis ('demand' | 'abundance'), its venue (a services type or a catalogue id), count (whole
    // standard venues) or capacity (catalogue units); compartment (its own fire compartment), clearHeight (declared, m), instance (one venue
    // over several floors); servesOwn is the room's own serves, before the floor's or building's is inherited
    basis: s.basis ?? null, venue: s.venue ?? null, count: s.count ?? null, capacity: s.capacity ?? null, compartment: !!s.compartment, clearHeight: s.clearHeight ?? null, instance: s.instance ?? null,
    servesOwn: s.serves ?? null,
    // the part of the building a venue stands in (a wing, a tower, a neighbourhood), for the second-of-a-kind rule (abundance.js); a floor may give it
    segment: s.segment ?? null,
  };
}

/** Resolve a whole building: units, floors (units placed), levels, and the computed area schedule. */
export function resolveBuilding(b) {
  if (_bCache.has(b)) return _bCache.get(b);
  const issues = [], overrides = [];
  const units = new Map();
  for (const spec of Object.values(b.units || {})) {
    const u = resolveUnit(spec);
    units.set(u.id, u);
    issues.push(...u.issues);
  }
  const defaultPlate = b.plate ? (isPoly(b.plate) ? [b.plate] : b.plate) : null;
  const outerIssues = issues, outerOverrides = overrides;
  // one floor type, resolved. Also used by floorView() to resolve a state that redraws the floor's rooms (issues then go to the caller's list).
  const resolveFloorSpec = (fl, issues = outerIssues, overrides = outerOverrides) => {
    const where = `floor ${fl.id}`;
    const plate = (fl.plate ? (isPoly(fl.plate) ? [fl.plate] : fl.plate) : defaultPlate || []).slice();
    if (!plate.length) issues.push({ rule: 'schema', where, msg: 'no plate outline (set building.plate or floor.plate)' });
    const [from, to] = levelRange(fl.levels);
    const every = Math.max(1, fl.every || 1);
    const levelList = [];
    for (let l = from; l <= to; l += every) levelList.push(l);
    const hit = (c) => { if (!c.levels) return true; const [a, z] = levelRange(c.levels); return levelList.some((l) => l >= a && l <= z); };
    const cores = flat(fl.cores || b.cores).filter(hit).map((c) => {
      const use = c.kind === 'lift' ? c.use || 'passenger' : null;
      const car = c.kind === 'lift' ? (Array.isArray(c.car) ? c.car : LIFT_CARS[c.car || (use === 'passenger' ? 'standard' : use)] || LIFT_CARS.standard) : null;
      return {
        id: c.id, kind: c.kind, name: c.name || (use === 'goods' ? 'Goods lift' : use === 'robot' ? 'Robot lift' : TYPES[c.kind]?.label) || c.kind, poly: c.shape, area: polyArea(c.shape), bbox: bbox(c.shape),
        cars: c.kind === 'lift' ? c.cars ?? 1 : 0, use, car, carName: c.kind === 'lift' ? (Array.isArray(c.car) ? 'custom' : c.car || (use === 'passenger' ? 'standard' : use)) : null,
        evac: !!c.evac, through: !!c.through, refuge: !!c.refuge, lobby: !!c.lobby, final: c.final ?? null, gap: !!c.gap, isRect: isRectAny(c.shape), buffer: c.buffer || c.acoustic || null, cat: TYPES[c.kind]?.cat || 'overhead', T: TYPES[c.kind] || {},
      };
    });
    const suites = flat(fl.suites);
    const spaces = flat([fl.spaces, suites.map((q) => q.spaces)]).map((s) => resolveSpace(s, TYPES[s.type], where, issues, overrides, fl.id));
    // defaults a floor or the building may give its rooms: who they serve, and a stated reason for a size the programme would not choose
    for (const s of spaces) { if (s.access == null && s.cat === 'commons') s.access = fl.access ?? null; if (s.serves == null) s.serves = fl.serves ?? b.serves ?? null; if (!s.programmeWhy) { s.programmeWhy = fl.programmeWhy || b.programmeWhy || null; s.programmeWhyFrom = fl.programmeWhy ? 'floor' : b.programmeWhy ? 'building' : null; } if (s.rated == null) s.rated = fl.ratedCorridors ?? b.ratedCorridors ?? null; }
    const seenIds = new Map();
    for (const x of [...spaces.map((q) => ['space', q.id]), ...cores.map((q) => ['core', q.id])]) {
      if (seenIds.has(x[1])) issues.push({ rule: 'id-collision', where, msg: `the id "${x[1]}" is used by a ${seenIds.get(x[1])} and a ${x[0]}; doors and windows could not tell them apart. Rename one.` });
      seenIds.set(x[1], x[0]);
    }
    const placed = flat(fl.units).map((pl, index) => {
      const base = units.get(pl.unit);
      if (!base) { issues.push({ rule: 'schema', where, msg: `placement ${index + 1}: unknown unit "${pl.unit}"` }); return null; }
      const part = pl.part ?? 0;
      if (!base.parts[part]) { issues.push({ rule: 'schema', where, msg: `placement ${index + 1}: unit ${base.id} has no level ${part}` }); return null; }
      const m = placementT(base.frame, pl);
      const whole = transformUnit(base, m);
      const u = unitPart(whole, part);
      // how far the home is turned off the square of the sheet (-45 to 45 degrees): labels and stairs inside it are drawn along its own axes
      const rot = (((pl.rot || 0) % 360) + 360) % 360;
      let tilt = ((rot % 90) + 90) % 90; if (tilt > 45) tilt -= 90; if (Math.abs(tilt) < 1e-6) tilt = 0;
      return { index, unit: u, whole, base, part, m, outline: u.outline, label: pl.label || `${base.id}${index + 1}`, at: pl.at || [0, 0], rot, tilt, isEntry: part === base.entryLevel,
        key: `${base.id}@${round((pl.at || [0, 0])[0], 2)},${round((pl.at || [0, 0])[1], 2)}/${round(rot, 3)}/${pl.mirror || ''}` };
    }).filter(Boolean);
    // a core in a gap between segments of the building (a stair and lifts between two bars of a crescent): it stands outside every
    // plate polygon and touches one, or is declared gap: true. It becomes a piece of the plate of its own, so it is built, counted and drawn.
    const gapPolys = [];
    for (const c of cores) {
      const out = areaOutside(c.poly, plate);
      if (out < 0.95 * c.area) continue;
      const touches = plate.some((pl) => sharedEdges(c.poly, pl, 0.02, 0.3).length || pl.some((q) => c.poly.some((v) => dist(q, v) < 0.02)));
      if (c.gap || touches) { c.gap = true; gapPolys.push(c.poly); }
    }
    const basePlate = plate;
    if (gapPolys.length) plate.push(...gapPolys);
    const regionPolys = new Map();
    for (const s of spaces) regionPolys.set(s.id, s.parts);
    for (const c of cores) regionPolys.set(c.id, [c.poly]);
    const { doors, opens } = resolveDoors(flat([fl.doors, suites.map((q) => q.doors)]), regionPolys, plate, issues, where);
    const windows = resolveWindows(flat([fl.windows, suites.map((q) => q.windows)]), regionPolys, issues, where);
    const furniture = resolveFurniture(flat([fl.furniture, suites.map((q) => q.furniture)]), issues, where);
    for (const it of furniture) {
      const c = centroid(it.poly);
      const s = spaces.find((q) => q.parts.some((p) => pointInPoly(c, p)));
      it.room = s ? s.id : null;
    }
    // a room is loud if something loud stands in it (a piano in a conservatory, table tennis on a landing)
    for (const s of spaces) for (const it of furniture) if (it.room === s.id && (it.lib.loud || 0) > s.loud) { s.loud = it.lib.loud; s.loudBecause = it.kind; }
    const regions = [
      ...spaces.filter((s) => s.cat !== 'void').map((s) => ({
        id: s.id, polys: s.parts, outdoor: s.outdoor, nowall: s.nowall, walk: s.walk && !s.T.protectedLobby && !s.enclosed, openAir: !!(s.open || s.outdoor),
        // walk spaces of one group run into each other with no line between; an enclosed one (enclosed: true) is its own group and gets walls
        group: s.walk && s.cat === 'circulation' && !s.T.protectedLobby && !s.enclosed ? 'walk:' + (s.landing || '') + (s.open ? ':open' : '') : null,
      })),
      ...cores.map((c) => ({ id: c.id, polys: [c.poly] })),
      ...placed.map((p) => ({ id: 'unit:' + p.index, polys: [p.outline], unit: true })),
    ];
    const walls = buildWalls(regions, opens);
    void basePlate;
    return {
      structures: structuresOf(plate, spaces, cores),
      id: fl.id, name: fl.name || fl.id, kind: fl.use || (placed.length ? 'dwelling' : 'commons'), from, to, every, levelList, n: levelList.length, height: fl.height ?? 3.6,
      roof: !!fl.roof, plate, plateArea: plate.reduce((a, p) => a + polyArea(p), 0), bbox: bbox(plate.flat().length ? plate.flat() : [[0, 0], [1, 1]]),
      cores, spaces, units: placed, doors, opens, windows, furniture, walls, notes: flat([fl.notes, suites.map((q) => q.notes)]), description: fl.description || '', spec: fl,
      sightlines: flat(fl.sightlines), acoustic: fl.acoustic || fl.buffer || null, variants: flat(fl.overrides), states: flat(fl.states),
    };
  };
  const floors = flat(b.floors).map((fl) => resolveFloorSpec(fl));
  // levels, bottom to top
  const levels = [];
  for (const fl of floors) for (const l of fl.levelList) levels.push({ level: l, floor: fl });
  levels.sort((p, q) => p.level - q.level);
  let z = 0;
  const ground = levels.findIndex((l) => l.level >= 0);
  for (let i = Math.max(0, ground); i < levels.length; i++) { levels[i].z = z; z += levels[i].floor.height; }
  z = 0;
  for (let i = Math.max(0, ground) - 1; i >= 0; i--) { z -= levels[i].floor.height; levels[i].z = z; }
  const outdoor = flat(b.outdoor).map((s) => ({
    id: s.id, type: s.type, T: TYPES[s.type] || {}, name: s.name || TYPES[s.type]?.label || s.id, parts: s.parts, area: s.parts.reduce((a, p) => a + polyArea(p), 0), bbox: bbox(s.parts.flat()),
    cat: 'shared-outdoor', outdoor: true, note: s.note || null, planting: s.planting, isRect: s.parts.length === 1 && isRectPoly(s.parts[0]), sunny: s.sunny ?? null, loud: loudOf(s.loud, TYPES[s.type]),
    label: s.label === false ? false : typeof s.label === 'string' ? s.label : undefined, walk: s.walk ?? !!TYPES[s.type]?.walk, zone: s.zone || 'residents', site: true,
  }));
  const allPts = floors.flatMap((f) => f.plate.flat());
  const sections = flat(b.sections).length ? flat(b.sections) : [{ id: 'main', name: 'Section', ...(b.section || {}) }];
  const model = {
    id: b.id, name: b.name, phase: b.phase || '', tagline: b.tagline || '', description: b.description || '', household: b.household ?? null,
    north: b.north ?? 0, latitude: b.latitude ?? null, grid: b.grid || null, units, floors, levels, outdoor, siteFurniture: resolveFurniture(b.siteFurniture, issues, 'site'),
    routes: flat(b.routes), issues, spec: b, minOutdoorDepth: b.minOutdoorDepth ?? 2.4, residentsDeclared: b.residents ?? null, storeysDeclared: b.storeys ?? null,
    civic: !!b.civic, children: !!b.children, overrides, sections, neighbours: flat(b.neighbours), destinations: flat(b.destinations), sprinklered: b.sprinklered !== false,
    bbox: bbox(allPts.length ? allPts : [[0, 0], [1, 1]]), sides: b.sides || null,
    cohort: b.cohort || null, neighbourhoods: flat(b.neighbourhoods).map((n) => ({ ...n, levels: levelRange(n.levels) })), catchment: b.catchment ?? null, audience: b.audience ?? null,
  };
  model.resolveFloor = resolveFloorSpec;
  model.schedule = computeSchedule(model);
  _bCache.set(b, model);
  return model;
}

/**
 * A floor type as it is on one level, or in one declared state (per-level overrides and the yearly re-fit).
 * floor({ overrides: [{ levels: 12 | [a, b], name, description, spaces: { id: { name, note, host } }, furniture: [...], notes: [...] }],
 *         states: [{ id: 'refit', name: 'After the re-fit', spaces: {...}, furniture: [...] }] })
 * Names, notes, hosts, furniture and captions may change; geometry may not, so areas and checks stay those of the floor type.
 * Furniture given in an override REPLACES the type's furniture in the spaces the override names (and adds anything outside them).
 */
export function floorView(model, floorId, { level = null, state = null } = {}) {
  const fl = model.floors.find((q) => q.id === floorId);
  if (!fl) return null;
  const picks = [];
  if (level != null) picks.push(...fl.variants.filter((v) => { const [a, z] = levelRange(v.levels ?? v.level); return level >= a && level <= z; }));
  if (state != null) picks.push(...fl.states.filter((v) => v.id === state));
  if (!picks.length) return fl;
  let out = { ...fl, spaces: fl.spaces.map((q) => ({ ...q })), furniture: fl.furniture.slice(), notes: fl.notes.slice(), variant: picks.map((v) => v.name || v.id).filter(Boolean).join(', ') };
  // a state that redraws the rooms (the yearly re-fit moves walls): `spaces` given as a LIST of space(...) replaces the floor's spaces, and
  // doors, windows, furniture, notes and suites given beside it replace theirs. The floor is resolved again, so walls, doors and labels are
  // those of the state. Cores, units, the plate and the levels stay. The validator checks the state's commons area against the type's (state-area).
  const redraw = picks.find((v) => Array.isArray(v.spaces));
  if (redraw && model.resolveFloor) {
    const stateIssues = [];
    const keep = (k) => (redraw[k] !== undefined ? redraw[k] : fl.spec[k]);
    const re = model.resolveFloor({ ...fl.spec, spaces: redraw.spaces, doors: keep('doors'), windows: keep('windows'), furniture: keep('furniture'), notes: keep('notes'), suites: redraw.suites !== undefined ? redraw.suites : [], sightlines: keep('sightlines') }, stateIssues, []);
    out = { ...re, variants: fl.variants, states: fl.states, spec: fl.spec, variant: out.variant, stateIssues, redrawn: true };
    if (redraw.description) out.description = redraw.description;
    picks.splice(picks.indexOf(redraw), 1);
  }
  for (const v of picks) {
    const isState = fl.states.includes(v);
    if (v.name && !isState) out.name = v.name; // a state's name labels the state, not the floor
    if (v.description) out.description = v.description;
    const named = Object.keys(v.spaces || {});
    for (const sp of out.spaces) if (v.spaces && v.spaces[sp.id]) for (const k of ['name', 'note', 'host']) if (v.spaces[sp.id][k] != null) sp[k] = v.spaces[sp.id][k];
    if (v.furniture) {
      const add = resolveFurniture(v.furniture, [], `floor ${fl.id}`);
      for (const it of add) { const c = centroid(it.poly); const sp = out.spaces.find((q) => q.parts.some((p) => pointInPoly(c, p))); it.room = sp ? sp.id : null; }
      out.furniture = [...out.furniture.filter((it) => !named.includes(it.room)), ...add];
    }
    if (v.notes) out.notes = flat(v.notes);
  }
  return out;
}

/** The area schedule. Everything here is computed from geometry; nothing is typed. */
export function computeSchedule(model) {
  // commonsResidents / commonsOpen: the two declared kinds of shared space (access on a commons room); what is left of `commons` is undeclared
  const zero = () => ({ private: 0, 'private-outdoor': 0, commons: 0, 'shared-outdoor': 0, circulation: 0, overhead: 0, void: 0, openCirculation: 0, pv: 0, commonsResidents: 0, commonsOpen: 0 });
  const floors = [], unitRows = new Map(), spaceRows = [];
  const total = { ...zero(), plate: 0, gia: 0, unassigned: 0 };
  let households = 0, residents = 0;
  for (const fl of model.floors) {
    const a = zero();
    for (const p of fl.units) {
      a.private += p.base.partPrivate[p.part];
      a['private-outdoor'] += p.base.partOutdoor[p.part];
      if (!p.isEntry) continue; // a home on several levels is counted once, where its front door is
      const row = unitRows.get(p.base.id) || { id: p.base.id, name: p.base.name, count: 0, private: p.base.privateArea, outdoor: p.base.outdoorArea, occupants: p.base.occupants, accessible: p.base.accessible, levels: p.base.nLevels };
      row.count += fl.n * p.base.households;
      unitRows.set(p.base.id, row);
      households += fl.n * p.base.households;
      residents += fl.n * p.base.occupants;
    }
    for (const s of fl.spaces) {
      a[s.cat] += s.area;
      if (s.open) a.openCirculation += s.area;
      if (s.type === 'pv') a.pv += s.area;
      if (s.cat === 'commons' && s.access === 'residents') a.commonsResidents += s.area;
      if (s.cat === 'commons' && s.access === 'open') a.commonsOpen += s.area;
      spaceRows.push({ floor: fl.id, floorName: fl.name, id: s.id, name: s.name, type: s.type, cat: s.cat, area: s.area, n: fl.n, open: s.open, why: s.why, from: fl.from, access: s.cat === 'commons' ? s.access : null });
    }
    for (const c of fl.cores) {
      a[c.cat] += c.area;
      spaceRows.push({ floor: fl.id, floorName: fl.name, id: c.id, name: c.name, type: c.kind, cat: c.cat, area: c.area, n: fl.n, from: fl.from });
    }
    // Gross internal area: the plate, less open-air space and voids. A roof floor is all open air.
    // Roofed open-air access galleries ("open circulation") are slab the building has to build, so they stay in the gross.
    const plate = fl.plateArea;
    const assigned = a.private + a.commons + a.circulation + a.overhead;
    const open = a['private-outdoor'] + a['shared-outdoor'] + a.void;
    const gia = fl.roof ? assigned : Math.max(0, plate - open);
    const unassigned = fl.roof ? 0 : gia - assigned;
    floors.push({ id: fl.id, name: fl.name, from: fl.from, to: fl.to, every: fl.every, n: fl.n, height: fl.height, plate, gia, unassigned, ...a, units: fl.units.filter((p) => p.isEntry).length });
    for (const k of Object.keys(a)) total[k] += a[k] * fl.n;
    total.plate += plate * fl.n; total.gia += gia * fl.n; total.unassigned += unassigned * fl.n;
  }
  const site = model.outdoor.reduce((s, o) => s + o.area, 0);
  total['shared-outdoor'] += site;
  // gia keeps the roofed open-air galleries and decks (slab the building has to build); enclosed is gia without them
  total.enclosed = total.gia - total.openCirculation;
  for (const o of model.outdoor) spaceRows.push({ floor: 'site', floorName: 'Site', id: o.id, name: o.name, type: o.type, cat: 'shared-outdoor', area: o.area, n: 1, from: 0 });
  const H = Math.max(1, households), R = Math.max(1, residents);
  const gardens = total['shared-outdoor'] - total.pv;
  return {
    floors, units: [...unitRows.values()], spaces: spaceRows, total, households, residents, siteOutdoor: site, overrides: model.overrides,
    tiered: total.commonsResidents + total.commonsOpen > 0,
    plateMax: model.floors.reduce((m, f) => Math.max(m, f.plateArea), 0),
    perHousehold: {
      private: total.private / H, commons: total.commons / H, commonsResidents: total.commonsResidents / H, commonsOpen: total.commonsOpen / H, privateOutdoor: total['private-outdoor'] / H, sharedOutdoor: total['shared-outdoor'] / H,
      gardens: gardens / H, pv: total.pv / H, openCirculation: total.openCirculation / H,
      outdoor: (total['private-outdoor'] + gardens) / H, circulation: total.circulation / H, overhead: (total.overhead + total.unassigned) / H, gia: total.gia / H,
      enclosed: total.enclosed / H,
    },
    perPerson: { gia: total.gia / R, enclosed: total.enclosed / R, private: total.private / R, commons: total.commons / R },
    netToGross: total.gia ? (total.private + total.commons) / total.gia : 0,
  };
}

export const sqft = (m2) => m2 * SQFT;
export const fmtM2 = (v, d = 1) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : round(v, d).toFixed(d));
export const fmtSqft = (v) => Math.round(v * SQFT).toLocaleString('en-US');
export { IDENT, applyT, overlapArea };
