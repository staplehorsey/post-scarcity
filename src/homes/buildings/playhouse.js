// The Playhouse: a civic building for promenade theatre in the manner of Sleep No More, where people of the
// district make and perform shows for each other, with places to eat and drink before and after.
// Not housing: civic: true, outside the household budgets. See docs/homes/playhouse.md for the rationale and sources.
//
// The plan is an onion, the same on every show floor, from the outside in:
//   facade | service way 2.4 m (robots, performers, a protected exit for everyone) | outer rooms 7.2 m deep
//   | the street 4.8 m wide (the ring the masked audience walks) | the inner block 43.2 x 28.8 m:
//   one great room at each end (the ballroom, the forest) and the backstage spine across the middle.
// Four lobbied stairs stand at the corners, a stage-door stair mid-north and the grand stair mid-south, a seventh in the spine.
import { building, floor, space, core, door, win, f, against, array, note, route, stop, rect, gridFill, windowRhythm, FURNITURE } from '../schema.js';

const PW = 72, PD = 57.6;
const plate = rect(0, 0, PW, PD);
const B = ([x, y, w, h]) => rect(x, y, w, h);
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- a local frame for dressing rooms
// Every room has a FRONT wall (the one on the street). Standing in the street looking in:
// a runs left to right along the front (0..L), b runs from the front wall to the back (0..Dp).
const ROT = { N: 0, E: 90, S: 180, W: 270 };
function frameOf([x, y, w, h], front) {
  if (front === 'S') return { L: w, Dp: h, pt: (a, b) => [r2(x + a), r2(y + h - b)], dirs: { B: 'N', F: 'S', L: 'W', R: 'E' } };
  if (front === 'N') return { L: w, Dp: h, pt: (a, b) => [r2(x + w - a), r2(y + b)], dirs: { B: 'S', F: 'N', L: 'E', R: 'W' } };
  if (front === 'E') return { L: h, Dp: w, pt: (a, b) => [r2(x + w - b), r2(y + h - a)], dirs: { B: 'W', F: 'E', L: 'S', R: 'N' } };
  return { L: h, Dp: w, pt: (a, b) => [r2(x + b), r2(y + a)], dirs: { B: 'E', F: 'W', L: 'N', R: 'S' } };
}
/**
 * Dress a room. Kit items:
 *   ['B' | 'F' | 'L' | 'R', kind, t, opts]   back to that wall, t metres along it (from the left for B and F, from the front for L and R; negative: from the far end)
 *   ['C', kind, a, b, opts]                   centre of the piece at (a, b); opts.to names the wall its back is turned to (default 'B'); opts.ang a free angle
 */
function dress(box, front, kit = []) {
  const fr = frameOf(box, front), out = [];
  for (const item of kit) {
    const [wall, kind] = item, isC = wall === 'C';
    const o = { ...(isC ? item[4] : item[3]) };
    const lib = FURNITURE[kind];
    if (!lib) throw new Error('playhouse: unknown furniture ' + kind);
    const w = o.w ?? lib.w, d = o.d ?? lib.d, gap = o.gap ?? 0;
    let a0, a1, b0, b1, back;
    if (isC) {
      back = o.to || 'B';
      const along = back === 'B' || back === 'F';
      const ea = along ? w : d, eb = along ? d : w;
      a0 = item[2] - ea / 2; a1 = item[2] + ea / 2; b0 = item[3] - eb / 2; b1 = item[3] + eb / 2;
    } else {
      back = wall;
      const len = wall === 'B' || wall === 'F' ? fr.L : fr.Dp;
      const t = item[2] < 0 ? len + item[2] - w : item[2];
      if (wall === 'B') { a0 = t; a1 = t + w; b1 = fr.Dp - gap; b0 = b1 - d; }
      else if (wall === 'F') { a0 = t; a1 = t + w; b0 = gap; b1 = gap + d; }
      else if (wall === 'L') { b0 = t; b1 = t + w; a0 = gap; a1 = gap + d; }
      else { b0 = t; b1 = t + w; a1 = fr.L - gap; a0 = a1 - d; }
    }
    const p1 = fr.pt(a0, b0), p2 = fr.pt(a1, b1);
    const opts = {};
    for (const k of ['w', 'd', 'label', 'noAccess', 'tag']) if (o[k] != null) opts[k] = o[k];
    if (o.ang != null) out.push(f(kind, r2((p1[0] + p2[0]) / 2 - w / 2), r2((p1[1] + p2[1]) / 2 - d / 2), { ...opts, rot: o.ang }));
    else out.push(f(kind, Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), { ...opts, rot: ROT[fr.dirs[back]] }));
  }
  return out;
}
const wallPt = (box, front, wall, t) => { const fr = frameOf(box, front); return wall === 'F' ? fr.pt(t, 0) : wall === 'B' ? fr.pt(t, fr.Dp) : wall === 'L' ? fr.pt(0, t) : fr.pt(fr.L, t); };

// ---------------------------------------------------------------- the four corners (drawn at the north-west, mirrored)
const CN = { nw: [0, 0], ne: [1, 0], sw: [0, 1], se: [1, 1] };
const mb = (k, [x, y, w, h]) => [CN[k][0] ? r2(PW - x - w) : x, CN[k][1] ? r2(PD - y - h) : y, w, h];
const mp = (k, [x, y]) => [CN[k][0] ? r2(PW - x) : x, CN[k][1] ? r2(PD - y) : y];
const C_STAIR = [2.4, 2.4, 3.6, 7.2], C_LIFT = [6, 2.4, 4.8, 3.6], C_WC = [10.8, 2.4, 3.6, 3.6], C_LOBBY = [6, 6, 8.4, 3.6];
const cornerName = { nw: 'North-west', ne: 'North-east', sw: 'South-west', se: 'South-east' };

const cores = [
  core('st-nw', 'stair', B(mb('nw', C_STAIR)), { name: 'North-west stair', lobby: true, levels: [0, 3] }),
  core('st-ne', 'stair', B(mb('ne', C_STAIR)), { name: 'North-east stair', lobby: true, levels: [0, 3] }),
  core('st-sw', 'stair', B(mb('sw', C_STAIR)), { name: 'South-west stair', lobby: true, levels: [0, 4] }),
  core('st-se', 'stair', B(mb('se', C_STAIR)), { name: 'South-east stair', lobby: true, levels: [0, 4] }),
  core('st-n', 'stair', rect(33.6, 2.4, 3.6, 7.2), { name: 'Stage-door stair', lobby: true, levels: [0, 3] }),
  core('st-s', 'stair', rect(33.6, 48, 3.6, 7.2), { name: 'Grand stair', levels: [0, 3] }),
  core('st-hub', 'stair', rect(28.8, 20.4, 4.8, 6), { name: 'Performers’ stair', levels: [0, 3], final: true }),
  core('lift-sw', 'lift', B(mb('sw', C_LIFT)), { name: 'The hotel lifts', cars: 2, car: 'stretcher', evac: true, levels: [0, 4] }),
  core('lift-ne', 'lift', B(mb('ne', C_LIFT)), { name: 'North-east lifts', cars: 2, car: 'stretcher', evac: true, levels: [0, 3] }),
  core('lift-se', 'lift', B(mb('se', C_LIFT)), { name: 'Roof lifts', cars: 2, car: 'stretcher', evac: true, levels: [0, 4] }),
  core('lift-nw', 'lift', B(mb('nw', C_LIFT)), { name: 'Service lift', use: 'goods', cars: 1, through: true, levels: [0, 3] }),
  core('lift-scene', 'lift', rect(37.2, 14.4, 6, 7.2), { name: 'Scenery lift', use: 'goods', cars: 1, car: [3.0, 6.0], through: true, levels: [0, 3] }),
  core('lift-robot', 'lift', rect(28.8, 33.6, 2.4, 3.6), { name: 'Robot lift', use: 'robot', cars: 1, levels: [0, 3] }),
];

/** The lobby, accessible WC and doors of one corner. `ring` is the walkable space the lobby opens onto; `back` the service way (or exit passage) behind the stair. */
function corner(k, { ring, back, wcNote = 'Accessible WC with a turning circle', lobbyNote, liftBack = false } = {}) {
  const lob = 'lob-' + k, wc = 'wc-' + k, st = 'st-' + k, lift = 'lift-' + k;
  const wcBox = mb(k, C_WC);
  const spaces = [
    space(lob, 'stairlobby', B(mb(k, C_LOBBY)), { name: `${cornerName[k]} lobby`, note: lobbyNote || 'Protected lobby; a refuge beside the stair' }),
    space(wc, 'toilets', B(wcBox), { name: 'Accessible WC', note: wcNote, label: 'WC' }),
  ];
  const doors = [
    door(lob, ring, { kind: 'double', w: 1.8, at: mp(k, [12, 9.6]), into: lob }),
    door(lob, st, { w: 1.2, at: mp(k, [6, 7.8]), into: st }),
    door(lob, lift, { kind: 'sliding', w: 1.2, at: mp(k, [8.4, 6]) }),
    door(lob, wc, { w: 1.0, at: mp(k, [12.6, 6]), into: lob, hinge: CN[k][0] ? 'start' : 'end' }),
    door(back, st, { w: 1.2, at: mp(k, [2.4, 4.2]), into: back }),
  ];
  if (liftBack) doors.push(door(back, lift, { kind: 'sliding', w: 1.4, at: mp(k, [8.4, 2.4]) }));
  // the WC pan in the outer corner of the room, away from the door
  const furniture = [f('wc.accessible', wcBox[0] + (CN[k][0] ? 0.15 : 1.95), wcBox[1] + (CN[k][1] ? 1.3 : 0.1), { rot: CN[k][1] ? 180 : 0 })];
  return { spaces, doors, furniture };
}

// ---------------------------------------------------------------- show floors
// bands of outer rooms: [id, width, name, note, kit, opts]. opts: occ, secret (a one-on-one room), arch (width of the street arch)
const BAND = {
  n: { front: 'S', start: 14.4, box: (t, w) => [t, 2.4, w, 7.2], breakAt: 33.6, breakLen: 9.6, link: (t) => [t, 7.8] },
  s: { front: 'N', start: 14.4, box: (t, w) => [t, 48, w, 7.2], breakAt: 33.6, breakLen: 9.6, link: (t) => [t, 49.8] },
  w: { front: 'E', start: 9.6, box: (t, w) => [2.4, t, 7.2, w], link: (t) => [7.8, t] },
  e: { front: 'W', start: 9.6, box: (t, w) => [62.4, t, 7.2, w], link: (t) => [64.2, t] },
};
const SPINE = {
  qcn: [28.8, 14.4, 4.8, 6], wing: [28.8, 26.4, 4.8, 7.2], qcs: [28.8, 37.2, 4.8, 6],
  sm: [37.2, 21.6, 6, 9.6], props: [37.2, 31.2, 6, 6], green: [37.2, 37.2, 6, 6],
  pass: [33.6, 14.4, 3.6, 28.8], rdock: [31.2, 33.6, 2.4, 3.6],
};
const WEST_END = [14.4, 14.4, 14.4, 28.8], EAST_END = [43.2, 14.4, 14.4, 28.8];
const STREET = [[9.6, 9.6, 52.8, 4.8], [9.6, 43.2, 52.8, 4.8], [9.6, 14.4, 4.8, 28.8], [57.6, 14.4, 4.8, 28.8]];
const WAY = [[0, 0, 72, 2.4], [0, 55.2, 72, 2.4], [0, 2.4, 2.4, 52.8], [69.6, 2.4, 2.4, 52.8]];
const WC_N = [37.2, 2.4, 6, 7.2], WC_S = [37.2, 48, 6, 7.2];
const hidden = (a, b, at, o = {}) => door(a, b, { kind: 'sliding', w: 0.9, at, ...o });
const arch = (a, b, at, w = 1.5) => door(a, b, { kind: 'opening', w, at });

function toiletBlock(id, box, front, streetId) {
  return {
    spaces: [space(id, 'toilets', B(box), { name: 'Toilets', note: 'Eight cubicles and a long basin; lit and signed at all times, in every show' })],
    doors: [door(streetId, id, { w: 1.2, at: wallPt(box, front, 'F', 1.2), into: streetId })],
    furniture: dress(box, front, [['B', 'wc.row', 0.2, { w: 4.5 }], ['R', 'wc.row', 2.6, { w: 2.7 }], ['L', 'basin.double', 2.5], ['L', 'basin.double', 3.9]]),
  };
}

function showFloor({ id, name, levels, height = 4.8, description, streetName, streetNote, bands, spine, inner, extra = {}, notes = [], states }) {
  const spaces = [], doors = [], furniture = [];
  const add = (part) => { spaces.push(...(part.spaces || [])); doors.push(...(part.doors || [])); furniture.push(...(part.furniture || [])); };
  spaces.push(
    space('street', 'gallery', STREET.map(B), { name: streetName, note: streetNote }),
    space('way', 'corridor', WAY.map(B), { name: 'Service way', note: 'Robots reset the scenes by night; performers pass unseen; a protected way out for everyone' }),
  );
  // corners
  add(corner('nw', { ring: 'street', back: 'way', liftBack: true }));
  add(corner('ne', { ring: 'street', back: 'way', lobbyNote: 'Second lift lobby; a steward rides with wheelchair users in show mode' }));
  add(corner('sw', { ring: 'street', back: 'way', lobbyNote: 'The hotel lift lobby: a bellhop lets twelve out at a time' }));
  add(corner('se', { ring: 'street', back: 'way', lobbyNote: 'Roof lift passes without stopping in a show; it opens on alarm' }));
  // mid stairs and the toilets beside them
  doors.push(
    door('street', 'st-n', { w: 1.2, at: [35.4, 9.6], into: 'st-n' }), door('way', 'st-n', { w: 1.2, at: [35.4, 2.4], into: 'st-n' }),
    door('street', 'st-s', { kind: 'double', w: 1.8, at: [35.4, 48], into: 'st-s' }), door('way', 'st-s', { w: 1.2, at: [35.4, 55.2], into: 'st-s' }),
  );
  add(toiletBlock('toilets-n', WC_N, 'S', 'street'));
  add(toiletBlock('toilets-s', WC_S, 'N', 'street'));
  // the bands of outer rooms
  for (const [key, list] of Object.entries(bands)) {
    const bd = BAND[key];
    let t = bd.start, prev = null;
    for (const [rid, w, nm, nt, kit = [], o = {}] of list) {
      if (bd.breakAt != null && Math.abs(t - bd.breakAt) < 1e-6) { t += bd.breakLen; prev = null; }
      const box = bd.box(t, w), fr = frameOf(box, bd.front);
      const occ = o.occ ?? Math.max(6, Math.round((box[2] * box[3]) / 4));
      spaces.push(space(rid, 'theatre', B(box), { name: nm, note: nt, occupancy: o.secret ? 2 : occ, accessible: true }));
      furniture.push(dress(box, bd.front, kit));
      // the street side: an open arch, or for a one-on-one room a panel with no handle
      if (o.secret) doors.push(hidden(rid, 'street', fr.pt(fr.L / 2, 0)));
      else doors.push(arch(rid, 'street', fr.pt(fr.L / 2, 0), o.arch || 1.5));
      // the back: a door onto the service way, held shut by a magnet that lets go on alarm
      doors.push(door(rid, 'way', { w: 1.0, at: fr.pt(fr.L - 1.0, fr.Dp), into: 'way' }));
      // room to room: an arch 1.8 m in from the street; into and out of a one-on-one room, a hidden panel
      if (prev) doors.push(prev.secret || o.secret ? hidden(prev.id, rid, bd.link(t)) : arch(prev.id, rid, bd.link(t), 1.2));
      prev = { id: rid, secret: !!o.secret };
      t = r2(t + w);
    }
  }
  // the backstage spine
  spaces.push(
    space('pass', 'corridor', B(SPINE.pass), { name: 'Performers’ crossing', note: 'Backstage spine: stair, scenery lift, cue lights at every door', walk: false }),
    space('rdock', 'robotdepot', B(SPINE.rdock), { name: 'Robot dock', note: 'Two reset robots charge here', label: false }),
  );
  doors.push(
    door('pass', 'street', { kind: 'sliding', w: 1.8, at: [35.4, 14.4] }), door('pass', 'street', { kind: 'sliding', w: 1.8, at: [35.4, 43.2] }),
    door('pass', 'st-hub', { w: 1.2, at: [33.6, 23.4], into: 'st-hub' }), door('pass', 'lift-scene', { kind: 'sliding', w: 2.4, at: [37.2, 18] }),
    door('rdock', 'lift-robot', { kind: 'sliding', w: 1.0, at: [31.2, 35.4] }), door('rdock', 'pass', { kind: 'sliding', w: 1.2, at: [33.6, 35.4] }),
  );
  furniture.push(f('robot.dock', 31.3, 33.7, { noAccess: true }), f('robot', 32.0, 36.4));
  for (const [key, def] of Object.entries(spine)) {
    const box = SPINE[key], west = box[0] < 33.6, front = west ? 'E' : 'W';
    const [rid, type, nm, nt, kit = [], o = {}] = def;
    spaces.push(space(rid, type, B(box), { name: nm, note: nt, ...(o.occ != null ? { occupancy: o.occ } : {}), ...(o.host ? { host: o.host } : {}) }));
    furniture.push(dress(box, front, kit));
    const fr = frameOf(box, front);
    doors.push(hidden(rid, 'pass', fr.pt(fr.L / 2, 0), { w: 1.0 }));
  }
  // the inner block: the great rooms and whatever else this floor has
  for (const r of inner.rooms || []) {
    spaces.push(space(r.id, r.type || 'theatre', B(r.box), { name: r.name, note: r.note, ...(r.type === 'void' ? {} : { occupancy: r.occ ?? Math.max(6, Math.round((r.box[2] * r.box[3]) / 4)), accessible: true }) }));
    if (r.kit) furniture.push(dress(r.box, r.front, r.kit));
  }
  doors.push(...(inner.doors || []));
  furniture.push(...(inner.furniture || []));
  // rest seats round the street, between doors (a seat at least every 30 m), and robot docks in the corners of the service way
  furniture.push(
    f('bench', 20.8, 9.65), f('bench', 49.6, 9.65), f('bench', 20.8, 47.5, { rot: 180 }), f('bench', 49.6, 47.5, { rot: 180 }),
    f('bench', 9.65, 16.0, { rot: 270 }), f('bench', 9.65, 32.8, { rot: 270 }), f('bench', 61.9, 16.0, { rot: 90 }), f('bench', 61.9, 32.8, { rot: 90 }),
    f('robot.dock', 0.15, 0.1, { noAccess: true }), f('robot.dock', 71.05, 0.1, { noAccess: true }), f('robot.dock', 0.15, 56.8, { rot: 180, noAccess: true }), f('robot.dock', 71.05, 56.8, { rot: 180, noAccess: true }),
    f('robot', 18.0, 0.5), f('robot', 53.0, 56.5), f('robot', 0.5, 30.0), f('robot', 70.9, 26.0),
  );
  spaces.push(...(extra.spaces || []));
  doors.push(...(extra.doors || []));
  furniture.push(...(extra.furniture || []));
  return floor({ id, name, levels, height, description, spaces, doors, furniture, notes, ...(states ? { states } : {}) });
}

// ---- kit shorthands (L is the room's width along the street; rooms are 7.2 m deep)
const bench = (a, b, to = 'B') => ['C', 'bench', a, b, { to }];
const chairAt = (a, b, to = 'B') => ['C', 'armchair', a, b, { to }];
const flat = (a, b, w = 2.4, to = 'B') => ['C', 'set.flat', a, b, { w, to }];
const ONE = (extra = []) => [['C', 'chair', 1.8, 3.9, { to: 'F' }], ['C', 'chair', 1.8, 5.3, { to: 'B' }], ['C', 'table.side', 1.8, 4.6], ...extra];

// ================================================================ level 1: the Hotel
const hotel = showFloor({
  id: 'hotel', name: 'Show floor 1: the Lantern Hotel', levels: 1, height: 4.8,
  description: 'The lowest show floor and the way into the story: a seaside hotel on the night of 14 November 1936. Thirty rooms open off four corridors; the ballroom, two storeys high, is where every loop ends and where the whole audience meets for the finale. The audience arrive by the hotel lifts in the south-west corner, twelve at a time, or up the grand stair. If the show has to stop, on any floor: working light comes up in every room and street, the sound gives way to one calm voice, every hidden door lets go of its magnet, and stewards in black masks stand at the six stairs off the ring and at the back doors to the service way.',
  streetName: 'Hotel corridors', streetNote: 'Carpet, brass numbers, a trolley of shoes: the ring the audience walks',
  bands: {
    n: [
      ['h7', 7.2, 'Room 7, the honeymoon suite', 'A four-poster, a packed trunk, confetti in the bath', [['B', 'set.bed', 2.2, { w: 2.0 }], ['B', 'bedside', 1.6], ['L', 'wardrobe', 3.2], ['C', 'bath', 6.75, 4.2], ['C', 'toybox', 3.4, 3.4, { to: 'F' }]]],
      ['hlinen', 4.8, 'Linen room', 'Sheets to the ceiling; someone is hiding in them', [['B', 'shelves', 0.3, { w: 2.2 }], ['L', 'shelves', 3.0, { w: 2.6 }], ['R', 'airer', 3.2]]],
      ['h9', 7.2, 'Room 9', 'Twin beds, one slept in; a note under the other pillow', [['B', 'bed.single', 1.4], ['B', 'bed.single', 3.6], ['B', 'bedside', 2.7], ['L', 'wardrobe', 3.2], ['R', 'desk', 3.2]]],
      ['hkeys', 7.2, 'Housekeeper’s room', 'Every key in the hotel on one board, one hook empty', [['B', 'mailboxes', 0.6, { w: 3.0 }], ['L', 'cupboard', 3.2], ['C', 'desk', 3.6, 4.4, { to: 'B' }], chairAt(5.9, 4.4, 'R')]],
      ['hdorm', 7.2, 'Maids’ dormitory (a set)', 'Six narrow beds and a tin trunk each; scenery, nobody lodges here', [['L', 'bed.bunk', 3.2], ['L', 'bed.bunk', 4.6], ['R', 'bed.bunk', 3.2], ['B', 'locker', 1.4, { w: 2.4 }], ['C', 'toybox', 3.6, 3.6, { to: 'F' }]]],
    ],
    e: [
      ['hkitchen', 7.2, 'Hotel kitchen', 'Copper pans, a wedding cake nobody may eat', [['B', 'counter', 0.4, { w: 3.0 }], ['B', 'range', 3.6], ['C', 'island', 3.6, 4.2, { w: 2.6 }], ['L', 'shelves', 3.2], ['R', 'fridge', 3.4]]],
      ['hscullery', 7.2, 'Scullery', 'Forty soup plates, washed and stacked; one is still warm', [['B', 'sink.utility', 0.6], ['B', 'counter', 1.5, { w: 3.0 }], ['L', 'shelves', 3.2, { w: 2.4 }], ['C', 'workbench', 3.6, 4.2]]],
      ['hcold', 3.6, 'Cold store', 'One-on-one: the cook tells you what went into the soup', ONE([['B', 'shelves', 0.3, { w: 1.4 }]]), { secret: true }],
      ['hcellar', 6.0, 'Wine cellar', 'Racks, candle stubs, a card game abandoned at the turn of an ace', [['B', 'shelves', 0.3, { w: 3.4 }], ['L', 'shelves', 3.2, { w: 2.6 }], ['C', 'set.table', 3.2, 4.2]]],
      ['hlaundry', 7.2, 'Hotel laundry', 'Steam, mangles, a line of white shirts', [['B', 'washer', 0.5], ['B', 'washer', 1.3], ['B', 'sink.utility', 2.3], ['L', 'airer', 3.2], ['R', 'airer', 3.2], ['C', 'workbench', 3.6, 4.4]]],
      ['hboiler', 7.2, 'Boiler room', 'Heat, pipes, a camp bed and a tin of photographs', [['B', 'raintank', 0.5], ['B', 'raintank', 2.8], ['L', 'bed.single', 3.4], ['R', 'workbench', 3.4]]],
    ],
    s: [
      ['hbarber', 7.2, 'Barber shop', 'Three chairs, hot towels, a razor on the strop', [['B', 'mirrorwall', 0.5, { w: 4.4 }], ['C', 'armchair', 1.5, 5.6, { to: 'F' }], ['C', 'armchair', 3.1, 5.6, { to: 'F' }], ['C', 'armchair', 4.7, 5.6, { to: 'F' }], ['L', 'basin', 3.2], ['R', 'bench', 3.4]]],
      ['hluggage', 4.8, 'Luggage room', 'Forty labelled cases; one is ticking', [['B', 'shelves', 0.3, { w: 2.2 }], ['L', 'toybox', 3.2], ['L', 'toybox', 4.4], ['R', 'cupboard', 3.4]]],
      ['hwriting', 7.2, 'Writing room', 'Hotel notepaper and a blotter you can read backwards', [['L', 'desk', 3.4], ['R', 'desk', 3.4], ['B', 'bookshelf', 0.8, { w: 3.6 }], ['C', 'table.coffee', 3.6, 4.2], chairAt(3.6, 5.4, 'B')]],
      ['hdining', 7.2, 'Hotel dining room', 'Four tables laid for dinner, the soup going cold', [['C', 'set.table', 1.5, 3.9], ['C', 'set.table', 3.9, 3.9], ['C', 'set.table', 1.5, 6.2], ['C', 'set.table', 3.9, 6.2], ['R', 'cupboard', 3.3, { w: 1.8 }]], { occ: 20 }],
      ['hconservatory', 7.2, 'Conservatory', 'Ferns, a birdcage, rain run down the glass by a pump', [['B', 'planter', 0.5, { w: 3.0 }], ['L', 'planter', 3.2, { w: 2.4 }], ['C', 'bench.park', 3.6, 4.4, { to: 'B' }], ['R', 'plant', 3.4], ['R', 'plant', 5.0], ['C', 'tree.small', 2.0, 5.4], ['C', 'tree.small', 5.6, 3.6]]],
    ],
    w: [
      ['h3', 7.2, 'Room 3', 'A suitcase of sand, still wet', [['B', 'set.bed', 2.4], ['L', 'wardrobe', 3.2], ['R', 'desk', 3.2], ['C', 'toybox', 3.4, 3.5, { to: 'F' }]]],
      ['h4', 7.2, 'Room 4', 'Letters pinned to every wall, all in one hand', [['B', 'bed.double', 1.8], ['L', 'desk', 3.3], ['R', 'shelves', 3.2, { w: 2.4 }], chairAt(4.4, 3.8, 'F')]],
      ['h5', 3.6, 'Room 5', 'The door has no handle. One-on-one: the night porter reads your palm', ONE([['B', 'bedside', 0.4]]), { secret: true }],
      ['hbath', 6.0, 'Bathroom at the end of the corridor (a set)', 'A bath full to the brim. Scenery: the real toilets are signed', [['C', 'bath', 3.0, 4.6, { w: 0.9, d: 1.9 }], ['B', 'basin', 0.5], ['B', 'basin', 1.5], ['L', 'mirrorwall', 3.2, { w: 2.4 }]]],
      ['h6', 7.2, 'Doctor’s room', 'Room 6: a black bag, a syringe, a telegram unopened', [['B', 'bed.single', 1.4], ['B', 'desk', 3.2], ['L', 'cupboard', 3.3], ['R', 'couch.exam', 3.3, { noAccess: true }]]],
      ['hporter', 7.2, 'Porter’s lodge', 'A stove, a kettle, tomorrow’s shoes in a row', [['L', 'stove', 3.6], chairAt(1.6, 4.0, 'L'), ['B', 'bootbench', 0.6, { w: 3.0 }], ['R', 'desk', 3.3]]],
    ],
  },
  spine: {
    qcn: ['qcn', 'dressing', 'Quick change north', 'Rails in running order; forty seconds to become someone else', [['L', 'costume.rail', 1.2, { w: 2.4 }], ['R', 'mirrorwall', 1.2, { w: 2.4 }], ['B', 'bench', 0.3]]],
    wing: ['wing', 'dressing', 'Bandstand wing', 'Prop table with every outline taped; the band walk on from here', [['B', 'workbench', 0.3, { w: 2.0 }], ['B', 'shelves', 5.0], ['L', 'shelves', 1.2], ['R', 'costume.rail', 1.2]]],
    qcs: ['qcs', 'dressing', 'Quick change south', 'A dresser, a mirror, a towel', [['L', 'costume.rail', 1.2, { w: 2.4 }], ['R', 'mirrorwall', 1.2, { w: 2.4 }], ['B', 'bench', 0.3]]],
    sm: ['wardrobe1', 'dressing', 'Running wardrobe', 'Tonight’s costumes steamed and hung by loop; a robot irons', [['B', 'costume.rail', 3.0, { w: 3.0 }], ['B', 'costume.rail', 6.4, { w: 2.8 }], ['L', 'washer', 1.0], ['L', 'dryer', 1.8], ['R', 'sewing', 1.0]]],
    props: ['props1', 'store', 'Prop tables', 'Letters, keys, the ticking case: reset to the minute by robot between loops', [['B', 'shelves', 0.3], ['B', 'shelves', 3.9], ['L', 'workbench', 1.2, { w: 2.6 }]]],
    green: ['green1', 'lounge', 'Half-way house', 'Water, ice, a couch: ten minutes between loops', [['B', 'sofa.3', 0.5], ['L', 'counter', 0.4, { w: 1.6 }], ['R', 'couch.exam', 0.6, { noAccess: true }]], { occ: 8 }],
  },
  inner: {
    rooms: [
      { id: 'ballroom', box: WEST_END, name: 'The Ballroom', note: 'Two storeys high. The company dance here at the end of each loop; the finale holds all 400', occ: 400 },
      { id: 'hreception', box: [43.2, 14.4, 7.2, 7.2], front: 'N', name: 'Hotel reception', note: 'A bell, a key rack, a register open at tonight', kit: [['C', 'reception', 3.6, 4.4, { w: 3.0, to: 'B' }], ['B', 'mailboxes', 0.6, { w: 3.0 }], ['L', 'sofa.2', 3.4]] },
      { id: 'hlounge', box: [50.4, 14.4, 7.2, 7.2], front: 'N', name: 'Residents’ lounge', note: 'A wireless tuned to a dance band from somewhere else', kit: [['C', 'table.coffee', 3.6, 4.6], ['C', 'sofa.3', 3.6, 3.4, { to: 'F' }], ['B', 'fireplace', 4.6], ['B', 'bookshelf', 0.5, { w: 2.4 }]] },
      { id: 'hpalm', box: [50.4, 21.6, 7.2, 14.4], front: 'E', name: 'Palm Court', note: 'Wicker chairs, a dry fountain, a quartet’s empty stands', occ: 45 },
      { id: 'hmanager', box: [43.2, 21.6, 7.2, 7.2], front: 'N', name: 'Manager’s office', note: 'A safe and a ledger. One-on-one: she asks you to sign for a room', occ: 2, kit: [['C', 'desk', 3.6, 4.2, { to: 'B' }], ['B', 'bookshelf', 0.6, { w: 3.0 }], ['R', 'cupboard', 3.8]] },
      { id: 'h13', box: [43.2, 28.8, 7.2, 7.2], front: 'N', name: 'Room 13', note: 'Not on the key rack. One-on-one: you are put to bed and told the ending', occ: 2, kit: [['C', 'set.bed', 3.0, 4.0, { to: 'L' }], ['B', 'wardrobe', 4.6], ['C', 'chair', 5.6, 3.0]] },
      { id: 'hexchange', box: [43.2, 36, 7.2, 7.2], front: 'S', name: 'Telephone exchange', note: 'One line still rings; if you answer, it knows your name', kit: [['B', 'desk', 0.8], ['B', 'desk', 3.0], ['L', 'shelves', 3.2, { w: 2.4 }], ['C', 'stool', 3.6, 4.4]] },
      { id: 'hcards', box: [50.4, 36, 7.2, 7.2], front: 'S', name: 'Card room', note: 'A hand of whist left face down, one card short', kit: [['C', 'set.table', 2.2, 4.6], ['C', 'set.table', 4.8, 4.6], ['B', 'fireplace', 1.2], ['L', 'bookshelf', 3.2, { w: 2.4 }]] },
    ],
    doors: [
      // the ballroom: two pairs of doors west, an arch at each end, and the performers' ways in from the spine
      door('ballroom', 'street', { kind: 'double', w: 1.8, at: [14.4, 21.6], into: 'street' }), door('ballroom', 'street', { kind: 'double', w: 1.8, at: [14.4, 36], into: 'street' }),
      arch('ballroom', 'street', [21.6, 14.4], 2.4), arch('ballroom', 'street', [21.6, 43.2], 2.4),
      hidden('qcn', 'ballroom', [28.8, 17.4]), door('wing', 'ballroom', { kind: 'sliding', w: 1.6, at: [28.8, 30] }), hidden('qcs', 'ballroom', [28.8, 40.2]),
      // the east end
      arch('hreception', 'street', [46.8, 14.4]), arch('hreception', 'hlounge', [50.4, 16.2], 1.2),
      arch('hlounge', 'street', [54, 14.4]), arch('hlounge', 'street', [57.6, 18]), arch('hlounge', 'hpalm', [54, 21.6], 1.8),
      arch('hpalm', 'street', [57.6, 25.2], 1.8), arch('hpalm', 'street', [57.6, 32.4], 1.8), arch('hpalm', 'hcards', [54, 36], 1.8),
      hidden('hreception', 'hmanager', [45, 21.6]), hidden('hmanager', 'hpalm', [50.4, 27]), hidden('hmanager', 'wardrobe1', [43.2, 23.4]),
      hidden('hpalm', 'h13', [50.4, 34.2]), hidden('h13', 'hexchange', [48.6, 36]), hidden('h13', 'props1', [43.2, 34.2]),
      arch('hexchange', 'street', [46.8, 43.2]), arch('hexchange', 'hcards', [50.4, 41.4], 1.2),
      arch('hcards', 'street', [54, 43.2]), arch('hcards', 'street', [57.6, 39.6]),
    ],
    furniture: [
      // ballroom: a bandstand on the east wall, supper tables round the edge, the floor left clear
      f('rug', 17.6, 20.4, { w: 6.6, d: 16.8 }), f('stage', 24.7, 24.8, { rot: 90, w: 8.0, d: 4.0 }), f('piano.grand', 26.2, 25.3, { rot: 90 }), f('drums', 26.9, 30.6),
      f('plant', 14.6, 14.6), f('plant', 28.1, 14.6), f('plant', 14.6, 42.5), f('plant', 28.1, 42.5), f('bench', 14.45, 32.6, { rot: 270 }), f('bench', 14.45, 23.2, { rot: 270 }),
      f('set.table', 15.0, 25.0), f('set.table', 15.0, 27.6), f('set.table', 15.0, 30.2),
      f('set.table', 15.4, 15.2), f('set.table', 17.6, 15.2), f('set.table', 24.0, 15.2), f('set.table', 26.4, 15.2),
      f('set.table', 15.4, 40.8), f('set.table', 17.6, 40.8), f('set.table', 24.0, 40.8), f('set.table', 26.4, 40.8),
      // palm court
      f('fountain', 53.0, 27.8), f('tree.small', 50.8, 22.2), f('tree.small', 50.8, 29.4), f('tree.small', 55.4, 33.8),
      f('armchair', 51.0, 25.2, { rot: 110 }), f('armchair', 51.0, 31.6, { rot: 70 }), f('chair', 55.6, 28.2, { rot: 270 }), f('chair', 55.6, 29.2, { rot: 270 }), f('chair', 55.6, 30.2, { rot: 270 }),
    ],
  },
  notes: [
    note('The Long Corridor', [26, 12]), note('Service wing', [60, 28]), note('Promenade side', [48, 45.6]), note('Guest wing', [12, 28]),
    note('The audience arrive here', [12, 46.8]), note('Backstage', [35.4, 26.0]), note('Sprung dance floor', [20.9, 23.0]), note('Bandstand', [26.7, 33.6]), note('Smoke curtains drop round the void above on alarm', [21.6, 38.6]), note('Dry fountain', [54.0, 30.4]),
  ],
});

// ================================================================ level 2: the Town
const town = showFloor({
  id: 'town', name: 'Show floor 2: the Town', levels: 2, height: 4.8,
  description: 'The town behind the hotel. The ring is its streets: Station Road, the High Street, Infirmary Lane and Mill Row, with shops and offices in the outer band. At the west end the street becomes a balcony round the ballroom; at the east end it opens into the forest, two storeys of birch trunks.',
  streetName: 'The streets of the town', streetNote: 'Setts underfoot (laid flush), gas lamps, shop windows lit from inside',
  bands: {
    n: [
      ['twaiting', 7.2, 'Railway waiting room', 'The 9.15 never comes; the clock says 9.14', [['B', 'bench.park', 0.6, { w: 3.0 }], ['L', 'stove', 3.6], ['C', 'bench.park', 3.6, 4.2, { w: 3.0, to: 'F' }], ['R', 'toybox', 3.4]]],
      ['tticket', 4.8, 'Ticket office', 'One single to anywhere, already stamped with tomorrow', [['C', 'reception', 2.4, 4.2, { w: 2.4, to: 'B' }], ['B', 'mailboxes', 0.3, { w: 2.2 }]]],
      ['tnews', 7.2, 'Newspaper office', 'Tomorrow’s front page is already set; your photograph is on it by loop three', [['L', 'desk', 3.3], ['R', 'desk', 3.3], ['B', 'printer', 1.0, { w: 1.8, d: 1.0 }], ['B', 'shelves', 3.2], ['C', 'table.side', 3.6, 4.2]]],
      ['tpolice', 7.2, 'Police station', 'A charge desk and one cell, door ajar', [['C', 'reception', 2.6, 4.0, { w: 3.0, to: 'B' }], ['B', 'bed.single', 0.4], ['B', 'set.door', 1.6, { gap: 2.2 }], ['R', 'bench', 3.4]]],
      ['tpost', 7.2, 'Post office', 'Undelivered letters sorted by street; one is addressed to you', [['C', 'counter', 3.2, 4.4, { w: 4.0, to: 'B' }], ['B', 'mailboxes', 0.6, { w: 4.2 }], ['L', 'desk', 4.2]]],
    ],
    e: [
      ['tadmissions', 7.2, 'Admissions', 'Take a ticket; your name is already in the book', [['C', 'reception', 3.6, 4.4, { to: 'B' }], ['B', 'shelves', 0.6, { w: 3.6 }], ['L', 'bench', 3.3], ['R', 'bench', 3.3]]],
      ['tward', 7.2, 'Hospital ward', 'Four iron beds; the night nurse makes her round on the half hour', [['L', 'bed.single', 3.1], ['L', 'bed.single', 4.7], ['R', 'bed.single', 3.1], ['R', 'bed.single', 4.7], ['B', 'desk', 2.2]]],
      ['tpadded', 3.6, 'Padded room', 'One-on-one: white walls, one chair, a lullaby sung very close', ONE(), { secret: true }],
      ['ttheatre', 6.0, 'Operating theatre', 'A lamp, a table, a tray of instruments laid out like cutlery', [['C', 'couch.exam', 3.0, 4.4], ['B', 'basin', 0.5], ['B', 'basin', 1.5], ['L', 'cupboard', 3.4]]],
      ['tmatron', 7.2, 'Matron’s office', 'Case notes for everyone in the building, the audience included', [['C', 'desk', 3.6, 4.4, { to: 'B' }], ['B', 'shelves', 0.6, { w: 3.6 }], ['L', 'shelves', 3.2, { w: 2.4 }], chairAt(5.8, 4.2, 'R')]],
      ['tchapel', 7.2, 'Chapel', 'Two pews, a font, one candle that is never allowed to go out', [['C', 'bench', 3.0, 3.4, { w: 3.4, to: 'F' }], ['C', 'bench', 3.0, 4.5, { w: 3.4, to: 'F' }], ['B', 'piano.upright', 0.6], ['B', 'basin', 3.2], ['R', 'bench', 3.4]], { occ: 18 }],
    ],
    s: [
      ['tsweets', 7.2, 'Sweet shop', 'Jars to the ceiling; help yourself, once', [['C', 'counter', 3.2, 4.4, { w: 3.6, to: 'B' }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'shelves', 3.2, { w: 2.4 }], ['R', 'shelves', 3.2, { w: 2.4 }]]],
      ['ttailor', 4.8, 'Tailor', 'A suit cut for someone exactly your size', [['B', 'sewing', 0.5], ['L', 'costume.rail', 3.2], ['R', 'mirrorwall', 3.2, { w: 2.4 }], ['C', 'table.side', 2.4, 4.2]]],
      ['ttaxidermist', 7.2, 'Taxidermist', 'Glass eyes in a drawer; a fox mid-stride', [['C', 'workbench', 3.4, 4.3, { to: 'B' }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'cupboard', 3.3], ['R', 'shelves', 3.2, { w: 2.4 }]]],
      ['tspeakeasy', 7.2, 'Speakeasy', 'Knock twice. A second, secret bar: lemonade for most, one real gin a night', [['B', 'bar.counter', 0.6, { w: 4.2 }], ['C', 'table.cafe', 1.6, 3.9], ['C', 'table.cafe', 3.6, 3.9], ['R', 'bench', 3.4]], { occ: 18 }],
      ['tfuneral', 7.2, 'Funeral parlour', 'Lilies, velvet, an open box the right length', [['C', 'set.bed', 3.6, 4.6, { w: 0.9, d: 2.1, label: 'coffin' }], ['B', 'plant', 0.6], ['B', 'plant', 4.4], ['L', 'bench', 3.3], ['R', 'cupboard', 3.3]]],
    ],
    w: [
      ['tphoto', 7.2, 'Photographer’s studio', 'Sit for your portrait; it is in the newspaper by the third loop', [['B', 'set.flat', 1.0, { w: 3.6 }], ['C', 'chair', 2.8, 5.6], ['C', 'easel', 2.8, 3.6, { label: 'camera' }], ['L', 'shelves', 3.2], ['R', 'sink.utility', 3.4]]],
      ['tdetective', 7.2, 'Detective agency', 'String between photographs; a bottle in the bottom drawer', [['C', 'desk', 3.4, 4.4, { to: 'B' }], ['B', 'blackboard', 0.8, { w: 4.0 }], ['L', 'cupboard', 3.3], ['R', 'coats', 3.4]]],
      ['tstrong', 3.6, 'Strongroom', 'One-on-one: you are asked what you would pawn, and given a ticket for it', ONE([['B', 'cupboard', 0.3]]), { secret: true }],
      ['tpawn', 6.0, 'Pawnbroker', 'New this season, built by the Saturday workshop: 300 pledged objects, each with a story on its ticket', [['C', 'counter', 3.0, 4.2, { w: 3.0, to: 'B' }], ['B', 'shelves', 0.3, { w: 3.4 }], ['L', 'shelves', 3.2, { w: 2.4 }]]],
      ['tschool', 7.2, 'Schoolroom', 'Four desks, a lesson half wiped, lines to copy out', [['C', 'schooldesk', 2.2, 3.5], ['C', 'schooldesk', 4.4, 3.5], ['C', 'schooldesk', 2.2, 5.7], ['C', 'schooldesk', 4.4, 5.7], ['B', 'blackboard', 1.0, { w: 3.6 }], ['R', 'bookshelf', 3.3]]],
      ['tclocks', 7.2, 'Clockmaker', 'Sixty clocks, all stopped at 9.14, and one that is not', [['C', 'workbench', 3.4, 4.4, { to: 'B' }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'toolwall', 3.2], ['R', 'shelves', 3.2, { w: 2.4 }]]],
    ],
  },
  spine: {
    qcn: ['tbox-n', 'theatre', 'Royal box', 'Opera glasses on a chain; the dancers are straight below', [['L', 'sofa.2', 0.6], ['C', 'chair', 3.0, 3.9, { to: 'F' }], ['C', 'chair', 4.2, 3.9, { to: 'F' }]], { occ: 8 }],
    wing: ['sm', 'cowork', 'Stage management', 'The hub: 96 camera tiles, the show clock, cue lights for every hidden door, one-way glass over the ballroom', [['B', 'desk', 0.6], ['B', 'desk', 2.4], ['B', 'desk', 4.2], ['L', 'screen', 0.4, { w: 3.0 }], ['R', 'shelves', 0.5]], { occ: 6, host: 'Two stage managers and the show computer' }],
    qcs: ['tbox-s', 'theatre', 'Band box', 'The bandleader’s scores and a stopped metronome', [['L', 'piano.upright', 0.5], ['C', 'chair', 3.0, 3.9, { to: 'F' }], ['C', 'chair', 4.2, 3.9, { to: 'F' }]], { occ: 8 }],
    sm: ['dimmers', 'service', 'Fog, light and sound', 'Dimmers, water-based haze, 400 loudspeakers patched here; robots re-lamp by night', [['B', 'shelves', 0.5, { w: 3.6 }], ['B', 'shelves', 5.8, { w: 3.4 }], ['L', 'desk', 0.5], ['R', 'workbench', 0.5]]],
    props: ['props2', 'store', 'Prop tables', 'Tickets, telegrams, the fox’s other eye', [['B', 'workbench', 0.4, { w: 2.6 }], ['L', 'shelves', 0.4], ['R', 'shelves', 0.4]]],
    green: ['qc2', 'dressing', 'Quick change, forest side', 'Bark on your knees; a brush by the door', [['L', 'costume.rail', 1.2, { w: 2.4 }], ['R', 'mirrorwall', 1.2, { w: 2.4 }], ['B', 'bench', 0.3]]],
  },
  inner: {
    rooms: [
      { id: 'void-ballroom', type: 'void', box: WEST_END, name: 'Void over the ballroom', note: 'The street is a balcony on three sides' },
      { id: 'forest', box: EAST_END, name: 'The Forest', note: 'Two storeys of birch trunks, bark underfoot, fog. A boardwalk runs through it', occ: 150 },
    ],
    doors: [
      arch('forest', 'street', [50.4, 14.4], 2.4), arch('forest', 'street', [50.4, 43.2], 2.4), arch('forest', 'street', [57.6, 21.6], 2.4), arch('forest', 'street', [57.6, 36], 2.4),
      hidden('dimmers', 'forest', [43.2, 26.4]), hidden('qc2', 'forest', [43.2, 40.2]),
      arch('tbox-n', 'street', [31.2, 14.4], 1.2), arch('tbox-s', 'street', [31.2, 43.2], 1.2),
    ],
    furniture: [
      // the forest: trunks, a keeper's hut, a fire, the boardwalk (the step-free line) from each arch to the middle
      ...[[44.2, 15.6], [47.6, 17.6], [53.4, 16.2], [45.0, 21.4], [49.2, 23.8], [54.2, 24.6], [44.4, 27.6], [47.4, 31.0], [54.6, 30.6], [44.6, 34.6], [48.4, 37.6], [53.8, 38.4], [45.6, 40.2]].map(([x, y]) => f('tree', x - 1.5, y - 1.5)),
      ...[[51.6, 19.8], [46.4, 25.4], [51.8, 34.2], [55.6, 27.6]].map(([x, y]) => f('tree.small', x - 0.9, y - 0.9)),
      f('path', 49.7, 14.6, { w: 1.5, d: 28.4 }), f('path', 50.4, 20.85, { w: 7.0, d: 1.5 }), f('path', 50.4, 35.25, { w: 7.0, d: 1.5 }),
      f('den', 44.0, 29.2, { w: 2.6, d: 2.6, label: 'keeper’s hut' }), f('firepit', 52.6, 27.4), f('bench.park', 52.4, 29.4, { rot: 180 }),
      // the High Street's furniture
      f('fountain', 10.8, 44.4, { w: 1.6, d: 1.6 }), f('bike', 59.6, 44.0, { rot: 30 }), f('pram', 28.0, 46.6),
    ],
  },
  notes: [
    note('Station Road', [24, 12]), note('Infirmary Lane', [60, 28]), note('The High Street', [24, 45.6]), note('Mill Row: a balcony over the ballroom', [12, 28]),
    note('Boardwalk: the step-free line', [50.4, 24.6]), note('Keeper’s hut', [45.3, 32.4]), note('Backstage', [35.4, 26.0]), note('One-way glass', [29.6, 31.6]),
  ],
  states: [{
    id: 'lastseason', name: 'Last season: the Circus winters in town',
    spaces: {
      tpawn: { name: 'Fortune teller', note: 'Last season’s room in this shell: a tent inside a shop' },
      tschool: { name: 'Ringmaster’s caravan', note: 'Whips, posters, a ledger of debts' },
      tclocks: { name: 'Menagerie', note: 'Six cages, five occupied' },
      forest: { name: 'The Big Top', note: 'The same hall with a ring, sawdust and a trapeze from the grid' },
    },
  }],
});

// ================================================================ level 3: the Edge
const edge = showFloor({
  id: 'edge', name: 'Show floor 3: the Edge', levels: 3, height: 5.4,
  description: 'Where the town runs out: the shore and the graveyard over the ballroom, a row of lighthouse rooms, the harbour huts, and a walk through the tops of the forest. The highest floor is the quietest; the one-on-one scenes here are the hardest to find.',
  streetName: 'The lanes at the edge', streetNote: 'Duckboards, rope rails, salt on the lamps; along the east side, a walk in the forest canopy',
  bands: {
    n: [
      ['evestry', 7.2, 'Vestry', 'Surplices and a hymn board: 9, 1, 4', [['B', 'wardrobe', 0.6, { w: 3.0 }], ['L', 'piano.upright', 3.4], ['R', 'desk', 3.3], bench(3.6, 4.2, 'F')]],
      ['ecrypt', 4.8, 'Crypt', 'Cold stone; names you may recognise', [['C', 'set.bed', 2.4, 4.6, { w: 0.9, d: 2.1, label: 'tomb' }], ['B', 'shelves', 0.3, { w: 2.2 }]]],
      ['esexton', 7.2, 'Sexton’s shed', 'Spades, a lantern, a thermos, a list with one name left', [['B', 'toolwall', 0.6, { w: 3.6 }], ['L', 'workbench', 3.3], ['R', 'cupboard', 3.4], ['C', 'stool', 3.6, 4.4]]],
      ['eseance', 7.2, 'Séance room', 'A round table that moves; one chair is for you', [['C', 'table.round', 3.5, 4.3], ['B', 'fireplace', 1.6], ['L', 'cupboard', 3.3]], { occ: 14 }],
      ['eclock', 7.2, 'Clock tower works', 'The show runs on this clock: three turns of fifty minutes', [['C', 'fountain', 3.4, 4.4, { w: 2.2, d: 2.2, label: 'clock movement' }], ['B', 'toolwall', 0.8], ['L', 'workbench', 3.3]]],
    ],
    e: [
      ['eobservatory', 7.2, 'Observatory', 'A brass telescope trained on one lit window across the square', [['C', 'fountain', 3.6, 4.4, { w: 1.8, d: 1.8, label: 'telescope' }], ['B', 'drawingtable', 0.8], ['L', 'shelves', 3.2, { w: 2.4 }]]],
      ['emap', 7.2, 'Map room', 'The whole building, drawn wrong on purpose', [['C', 'table.long', 3.4, 4.3, { w: 3.2 }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'blackboard', 3.2, { w: 2.6 }]]],
      ['eweather', 3.6, 'Weather station', 'One-on-one: the forecast for the rest of your life, on ticker tape', ONE([['B', 'cupboard', 0.3]]), { secret: true }],
      ['etreehouse', 6.0, 'Tree house', 'A rope bridge that stops at the edge; cushions, a tin of marbles', [['C', 'den', 2.4, 4.6], ['L', 'beanbag', 3.3], ['B', 'toybox', 0.5]]],
      ['elodge', 7.2, 'Hunting lodge', 'Antlers, a long table, eight places and seven guests', [['C', 'table.dining8', 3.5, 4.4, { to: 'L' }], ['B', 'fireplace', 1.6], ['R', 'cupboard', 3.4]]],
      ['ewitches', 7.2, 'Witches’ kitchen', 'Three pots, always on the boil (steam, not smoke)', [['B', 'range', 0.6], ['B', 'range', 2.0], ['B', 'range', 3.4], ['C', 'island', 3.4, 4.2, { w: 3.0 }], ['L', 'shelves', 3.2, { w: 2.4 }], ['R', 'herbbed', 3.2]]],
    ],
    s: [
      ['ehuts', 7.2, 'Beach huts', 'Two striped doors, two small secrets', [['B', 'playhouse', 0.4], ['B', 'playhouse', 2.4], ['L', 'lounger', 3.4, { noAccess: true }], ['R', 'lounger', 3.4, { noAccess: true }]]],
      ['ecustoms', 4.8, 'Customs house', 'Confiscated things, each with a label and a date', [['C', 'counter', 2.2, 4.3, { w: 2.4, to: 'B' }], ['B', 'shelves', 0.3, { w: 2.2 }], ['R', 'locker', 3.3]]],
      ['esail', 7.2, 'Sail loft', 'Canvas, needles, a half-sewn shroud', [['C', 'workbench', 4.2, 4.3, { w: 3.0, d: 1.2 }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'sewing', 3.3]]],
      ['efisher', 7.2, 'Fisherman’s hut', 'Nets drying, a radio between stations, a bed still warm', [['B', 'bed.single', 0.4], ['B', 'stove', 2.4], ['L', 'airer', 3.3], ['R', 'airer', 3.3], ['C', 'table.side', 3.6, 4.2]]],
      ['ecabin', 7.2, 'Ship’s cabin', 'A chart table and a lamp that swings although nothing moves', [['C', 'drawingtable', 3.4, 4.2], ['L', 'bed.bunk', 3.3], ['B', 'shelves', 1.4, { w: 3.4 }], ['R', 'toybox', 3.4]]],
    ],
    w: [
      ['elamp', 7.2, 'Lighthouse lamp room', 'The lens turns; the beam crosses the Shore through a slot in the wall', [['C', 'fountain', 3.6, 4.4, { w: 2.4, d: 2.4, label: 'lens' }], ['B', 'bench', 1.0], ['L', 'bench', 3.6]]],
      ['elog', 7.2, 'Keeper’s log room', 'A log kept to the minute, until 9.14', [['C', 'desk', 3.4, 4.4, { to: 'B' }], ['B', 'shelves', 0.5, { w: 4.4 }], ['L', 'stove', 3.6], ['R', 'bookshelf', 3.3]]],
      ['ebunk', 3.6, 'Keeper’s bunk', 'One-on-one: he tears out the last page and gives it to you', ONE([['B', 'bedside', 0.4]]), { secret: true }],
      ['edark', 6.0, 'Dark room', 'Red light; the portraits from the studio below develop here', [['B', 'sink.utility', 0.4], ['B', 'sink.utility', 1.2], ['B', 'workbench', 2.0, { w: 1.8 }], ['L', 'airer', 3.3], ['R', 'shelves', 3.3]]],
      ['eattic', 7.2, 'Attic', 'Dust sheets, trunks, a wedding dress on a dummy', [['B', 'toybox', 0.5], ['B', 'toybox', 1.7], ['B', 'wardrobe', 3.0], ['L', 'bed.single', 3.3], ['C', 'easel', 5.4, 4.6, { label: 'dress on a dummy' }]]],
      ['enursery', 7.2, 'Nursery', 'A rocking horse that has just stopped', [['B', 'bed.cot', 0.6], ['B', 'bed.cot', 1.8], ['L', 'toybox', 3.4], ['C', 'rocker', 4.2, 4.4, { label: 'rocking horse' }], ['R', 'playhouse', 3.3, { label: 'doll’s house' }]]],
    ],
  },
  spine: {
    qcn: ['qc3n', 'dressing', 'Quick change, shore side', 'Sand off, shoes on; a robot sweeps after each loop', [['L', 'costume.rail', 1.2, { w: 2.4 }], ['R', 'mirrorwall', 1.2, { w: 2.4 }], ['B', 'bench', 0.3]]],
    wing: ['props3', 'store', 'Prop tables', 'Shells, nets, the last page: forty copies', [['B', 'workbench', 0.5, { w: 3.0 }], ['L', 'shelves', 0.5], ['R', 'shelves', 0.5]]],
    qcs: ['qc3s', 'dressing', 'Quick change, graveyard side', 'Mud is painted on, not real', [['L', 'costume.rail', 1.2, { w: 2.4 }], ['R', 'mirrorwall', 1.2, { w: 2.4 }], ['B', 'bench', 0.3]]],
    sm: ['physio', 'clinic', 'Physio and quiet room', 'Ice, tape, a couch; anyone overwhelmed is brought here by a steward', [['B', 'couch.treatment', 1.0], ['B', 'couch.treatment', 4.0], ['L', 'sofa.2', 0.6], ['R', 'cupboard', 0.6]], { host: 'The company physio (a volunteer) and a first-aid robot' }],
    props: ['flyloft', 'service', 'Canopy rigging', 'Winches for the forest’s branches and the fog; robots rig, people check', [['B', 'workbench', 0.4, { w: 2.6 }], ['L', 'toolwall', 0.5], ['R', 'shelves', 0.4]]],
    green: ['ehide', 'theatre', 'Bird hide', 'Slots in the wall; watch the forest floor and who meets whom', [['B', 'bench', 1.0, { w: 3.0 }], ['L', 'shelves', 0.5]], { occ: 8 }],
  },
  inner: {
    rooms: [
      { id: 'shore', box: [14.4, 14.4, 14.4, 16.8], name: 'The Shore', note: 'Forty tonnes of sand, a beached boat, a tide line of shoes; a firm boardwalk crosses it', occ: 120 },
      { id: 'graveyard', box: [14.4, 31.2, 14.4, 12], name: 'The Graveyard', note: 'Two dozen headstones in artificial turf with a paved path; one open grave', occ: 70 },
      { id: 'void-forest', type: 'void', box: EAST_END, name: 'Void over the forest', note: 'Canopy and fog below; the lanes are a tree-top walk' },
    ],
    doors: [
      arch('shore', 'street', [21.6, 14.4], 2.4), arch('shore', 'street', [14.4, 19.2], 1.8), arch('shore', 'street', [14.4, 27.6], 1.8), arch('shore', 'graveyard', [21.6, 31.2], 2.4),
      arch('graveyard', 'street', [14.4, 37.2], 1.8), arch('graveyard', 'street', [21.6, 43.2], 2.4),
      hidden('qc3n', 'shore', [28.8, 17.4]), hidden('props3', 'shore', [28.8, 28.8]), hidden('qc3s', 'graveyard', [28.8, 40.2]),
      arch('ehide', 'street', [40.2, 43.2], 1.2),
    ],
    furniture: [
      // the shore: sand (drawn as a free surface), a boat, a fire, the boardwalk
      f('rug', 14.7, 14.7, { w: 13.8, d: 16.2 }), f('path', 20.85, 14.6, { w: 1.5, d: 16.4 }), f('path', 14.6, 18.45, { w: 6.4, d: 1.5 }), f('path', 14.6, 26.85, { w: 6.4, d: 1.5 }),
      f('set.bed', 23.8, 17.2, { rot: 20, w: 1.8, d: 4.4, label: 'beached boat' }), f('firepit', 25.4, 26.6), f('lounger', 16.2, 21.6, { rot: 15 }), f('lounger', 17.6, 22.0, { rot: 350 }), f('bench.park', 23.4, 29.8, { rot: 180 }),
      // the graveyard: rows of stones either side of the paved path, an open grave, a yew
      ...[0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3].map((i) => f('set.flat', 15.4 + i * 1.3, 32.6 + j * 2.4, { w: 0.7, d: 0.2 }))),
      ...[0, 1, 2, 3].flatMap((j) => [0, 1].map((i) => f('set.flat', 23.4 + i * 1.5, 34.0 + j * 2.2, { w: 0.7, d: 0.2 }))),
      f('path', 20.85, 31.4, { w: 1.5, d: 11.6 }), f('path', 14.6, 36.45, { w: 6.4, d: 1.5 }),
      f('tree', 25.2, 31.4), f('set.bed', 26.9, 36.0, { w: 1.0, d: 2.2, label: 'open grave' }), f('bench.park', 15.2, 42.4, { rot: 180 }),
    ],
  },
  notes: [
    note('Chapel Lane', [24, 12]), note('Canopy walk', [60, 28]), note('The Strand', [24, 45.6]), note('Lighthouse Row', [12, 28]),
    note('Boardwalk: the step-free line', [21.6, 24.4]), note('Sand', [17.6, 16.4]), note('Beached boat', [25.0, 22.4]), note('Open grave', [27.4, 38.8]), note('Paved path', [21.6, 40.6]), note('Backstage', [35.4, 26.0]), note('Smoke curtains drop round the void on alarm', [50.4, 32]), note('Lens', [6.0, 15.2]), note('Telescope', [66.0, 15.4]),
  ],
});

// ================================================================ level 0: the street floor
const G = {
  lantern: [14.4, 19.2, 14.4, 24], barwc: [14.4, 14.4, 14.4, 4.8], studio: [43.2, 14.4, 14.4, 24], studiowc: [43.2, 38.4, 14.4, 4.8],
  cloak: [14.4, 48, 9.6, 9.6], cafe: [43.2, 48, 14.4, 9.6], rest: [62.4, 19.2, 9.6, 24], kitchen: [62.4, 9.6, 9.6, 9.6],
  costume: [0, 9.6, 9.6, 12], reh1: [0, 21.6, 9.6, 10.8], reh2: [0, 32.4, 9.6, 7.2], quiet: [0, 39.6, 9.6, 3.6],
  scenic: [14.4, 0, 19.2, 14.4], depot: [37.2, 0, 6, 14.4], dock: [43.2, 0, 14.4, 14.4], link: [33.6, 9.6, 3.6, 4.8], stagedoor: [33.6, 0, 3.6, 2.4],
};
const exitPassage = (k) => [mb(k, [0, 0, 14.4, 2.4]), mb(k, [0, 2.4, 2.4, 7.2])];
const groundCorners = ['nw', 'ne', 'sw', 'se'].map((k) => corner(k, {
  ring: 'arcade', back: 'exit-' + k, liftBack: k === 'nw',
  lobbyNote: { nw: 'Back-street corner: the stair comes down to the lane', ne: 'Lifts for the company and for anyone who cannot use the stairs', sw: 'The hotel lifts: the show begins when the gate closes', se: 'Lifts to the roof restaurant, open all day' }[k],
}));
const ground = floor({
  id: 'ground', name: 'Street floor: foyer, bar, restaurant, studio and workshops', levels: 0, height: 6.0,
  description: 'Open all day. A public passage runs through the block from the lane to the street, with an arm up each side. The foyer and the late café face the square; the Long Table faces the street to the east; rehearsal rooms and the costume workshop have windows on the west lane; the scenic workshop, the robot depot and the scenery dock are on the back street. In the middle, with no windows and wanting none: the Lantern Bar, the way into the show and out of it; the company rooms; and a studio theatre anyone can book.',
  spaces: [
    space('arcade', 'gallery', [[0, 43.2, 72, 4.8], [9.6, 9.6, 4.8, 33.6], [57.6, 9.6, 4.8, 33.6]].map(B), { name: 'The Passage', note: 'A public way through the block, open from seven until the last café table empties' }),
    space('foyer', 'lobby', [rect(24, 48, 9.6, 9.6), rect(37.2, 48, 6, 9.6), rect(33.6, 55.2, 3.6, 2.4)], { name: 'Foyer', note: 'A host at the desk, tonight’s cast on the board, the grand stair straight ahead' }),
    ...['nw', 'ne', 'sw', 'se'].map((k) => space('exit-' + k, 'corridor', exitPassage(k).map(B), { name: 'Exit passage', note: 'The stair comes down to its own door on the street', label: false })),
    space('cloak', 'lounge', B(G.cloak), { name: 'Cloak and mask room', note: 'Coats and phones in, a white mask out; chairs and wheelchairs parked; a quiet word about the rules', host: 'Six volunteer stewards', occupancy: 40 }),
    space('lantern', 'bar', B(G.lantern), { name: 'The Lantern Bar', note: 'The way in and the way out. A trio plays; your playing card is called; afterwards everyone compares what they saw', host: 'The bar rota; a robot washes the glasses', occupancy: 240 }),
    space('barwc', 'toilets', B(G.barwc), { name: 'Toilets', note: 'Nine cubicles by the bar' }),
    space('studio', 'theatre', B(G.studio), { name: 'The Studio', note: 'A black box anyone can book: 120 on the bank, scenery straight in from the dock', host: 'Whoever booked it this week', occupancy: 150 }),
    space('studiowc', 'toilets', B(G.studiowc), { name: 'Toilets', note: 'Ten cubicles off the Passage' }),
    space('cafe', 'cafe', B(G.cafe), { name: 'The Understudy', note: 'The late café: soup, toast and cake until one in the morning, for anyone', host: 'A different household each week', occupancy: 56 }),
    space('rest', 'restaurant', B(G.rest), { name: 'The Long Table', note: 'Two refectory tables and a row of twos; one sitting before the show, one after', host: 'Cooks from the district, a season at a time', occupancy: 70 }),
    space('kitchen', 'sharedkitchen', B(G.kitchen), { name: 'Kitchen', note: 'Sized for six cooks who want to be there; robots wash up and carry', occupancy: 6 }),
    space('costume', 'makerspace', B(G.costume), { name: 'Costume workshop', note: 'Cutting table, six machines, a dye sink; the door is open', host: 'The wardrobe group', occupancy: 20 }),
    space('reh1', 'rehearsal', B(G.reh1), { name: 'Rehearsal room one', note: 'Sprung floor, mirrors, a piano; book it on the door', occupancy: 40 }),
    space('reh2', 'rehearsal', B(G.reh2), { name: 'Rehearsal room two', note: 'The youth company on Saturdays; a choir on Tuesdays', occupancy: 40 }),
    space('quiet', 'lounge', B(G.quiet), { name: 'Quiet room', note: 'Low light, a sofa, water: ten minutes out of the dark for anyone who needs it, a steward by the door', occupancy: 6, accessible: true }),
    space('scenic', 'makerspace', B(G.scenic), { name: 'Scenic and prop workshop', note: 'North light. Benches, a saw, a paint frame; a whole room can be built flat here and go up in the lift', host: 'The makers; robots lift, cut to a drawing and sweep', occupancy: 40 }),
    space('depot', 'robotdepot', B(G.depot), { name: 'Robot depot', note: 'Nine docks. From here the reset robots take the scenery lift after the last loop' }),
    space('dock', 'service', B(G.dock), { name: 'Scenery dock', note: 'Flats, timber and deliveries in from the back street; a store for last season’s rooms' }),
    space('link', 'corridor', B(G.link), { name: 'Stage-door corridor', note: 'From the stage door to the company rooms', walk: false, label: false }),
    space('stagedoor', 'corridor', B(G.stagedoor), { name: 'Stage door', note: 'On the back street', label: false }),
    // the company rooms: the spine at street level
    space('pass', 'corridor', B(SPINE.pass), { name: 'Company corridor', note: 'Call board, cue light, the stair and the lifts to every floor', walk: false }),
    space('rdock', 'robotdepot', B(SPINE.rdock), { name: 'Robot dock', label: false }),
    space('wardrobe0', 'dressing', B(SPINE.qcn), { name: 'Wardrobe', note: 'Forty costumes on rails by character' }),
    space('dress-a', 'dressing', B(SPINE.wing), { name: 'Dressing room A', note: 'Mirrors, a shower, fifteen places' }),
    space('dress-b', 'dressing', B(SPINE.qcs), { name: 'Dressing room B', note: 'Fifteen places; a door straight into the bar for the band' }),
    space('green', 'lounge', B(SPINE.sm), { name: 'Green room', note: 'Tea urn, sofas, a long table: the cast eat together at six', host: 'The company', occupancy: 30 }),
    space('warmup', 'rehearsal', B(SPINE.props), { name: 'Warm-up room', note: 'Barre, mats, a mirror; twenty minutes before the half', occupancy: 12 }),
    space('office', 'cowork', B(SPINE.green), { name: 'Company office', note: 'Who plays whom this season; sign up here to join', host: 'This season’s director', occupancy: 6 }),
    ...groundCorners.flatMap((c) => c.spaces),
  ],
  doors: [
    ...groundCorners.flatMap((c) => c.doors),
    // ways in and out
    door('arcade', 'out', { kind: 'double', w: 1.8, at: [0, 45.6], into: 'arcade' }), door('arcade', 'out', { kind: 'double', w: 1.8, at: [72, 45.6], into: 'arcade' }),
    door('foyer', 'out', { kind: 'double', w: 1.8, at: [28.8, 57.6], into: 'foyer' }), door('foyer', 'out', { kind: 'double', w: 1.8, at: [40.2, 57.6], into: 'foyer' }), door('foyer', 'out', { kind: 'double', w: 1.8, at: [35.4, 57.6], into: 'foyer' }),
    door('exit-nw', 'out', { w: 1.2, at: [1.2, 0], into: 'exit-nw' }), door('exit-ne', 'out', { w: 1.2, at: [70.8, 0], into: 'exit-ne' }),
    door('exit-sw', 'out', { w: 1.2, at: [1.2, 57.6], into: 'exit-sw' }), door('exit-se', 'out', { w: 1.2, at: [70.8, 57.6], into: 'exit-se' }),
    door('foyer', 'st-s', { w: 1.5, at: [33.6, 51.6], into: 'foyer' }), door('arcade', 'st-s', { kind: 'double', w: 1.8, at: [35.4, 48], into: 'arcade' }),
    // front of house
    door('cloak', 'foyer', { kind: 'opening', w: 1.8, at: [24, 52.8] }), door('cloak', 'arcade', { kind: 'double', w: 1.8, at: [19.2, 48], into: 'arcade' }),
    door('lantern', 'arcade', { kind: 'double', w: 1.8, at: [21.6, 43.2], into: 'arcade' }), door('lantern', 'arcade', { kind: 'double', w: 1.8, at: [14.4, 24], into: 'arcade' }), door('lantern', 'arcade', { kind: 'double', w: 1.8, at: [14.4, 38.4], into: 'arcade' }),
    door('barwc', 'arcade', { w: 1.2, at: [14.4, 16.8], into: 'arcade' }), door('studiowc', 'arcade', { w: 1.2, at: [50.4, 43.2], into: 'arcade' }),
    door('studio', 'arcade', { kind: 'double', w: 1.8, at: [57.6, 19.2], into: 'arcade' }), door('studio', 'arcade', { kind: 'double', w: 1.8, at: [57.6, 33.6], into: 'arcade' }), door('dock', 'studio', { kind: 'double', w: 2.4, at: [50.4, 14.4], into: 'dock' }),
    door('cafe', 'foyer', { kind: 'opening', w: 1.8, at: [43.2, 52.8] }), door('cafe', 'arcade', { kind: 'double', w: 1.8, at: [50.4, 48], into: 'arcade' }), door('cafe', 'out', { kind: 'glazed', w: 1.8, at: [52.8, 57.6] }),
    door('rest', 'arcade', { kind: 'double', w: 1.8, at: [62.4, 24], into: 'arcade' }), door('rest', 'arcade', { kind: 'double', w: 1.8, at: [62.4, 38.4], into: 'arcade' }), door('rest', 'out', { kind: 'glazed', w: 1.8, at: [72, 31.2] }),
    door('kitchen', 'rest', { kind: 'opening', w: 1.5, at: [64.6, 19.2] }), door('kitchen', 'exit-ne', { kind: 'sliding', w: 1.0, at: [70.8, 9.6] }), door('kitchen', 'arcade', { w: 1.0, at: [62.4, 16.8], into: 'arcade' }),
    // making and rehearsing
    door('costume', 'arcade', { kind: 'double', w: 1.8, at: [9.6, 16.8], into: 'arcade' }),
    door('reh1', 'arcade', { kind: 'double', w: 1.8, at: [9.6, 27], into: 'arcade' }), door('reh1', 'out', { w: 1.0, at: [0, 23.4], into: 'reh1' }),
    door('reh2', 'arcade', { kind: 'double', w: 1.8, at: [9.6, 37.8], into: 'arcade' }), door('quiet', 'arcade', { w: 1.0, at: [4.8, 43.2], into: 'arcade' }),
    door('scenic', 'arcade', { kind: 'double', w: 1.8, at: [14.4, 12], into: 'arcade' }), door('scenic', 'link', { kind: 'double', w: 1.8, at: [33.6, 12], into: 'link' }), door('scenic', 'out', { kind: 'double', w: 2.4, at: [24, 0], into: 'scenic' }),
    door('stagedoor', 'out', { w: 1.2, at: [35.4, 0], into: 'stagedoor' }), door('stagedoor', 'st-n', { w: 1.2, at: [35.4, 2.4], into: 'stagedoor' }), door('link', 'st-n', { w: 1.2, at: [35.4, 9.6], into: 'link' }),
    door('depot', 'link', { kind: 'sliding', w: 1.5, at: [37.2, 12] }), door('depot', 'dock', { kind: 'opening', w: 3.0, at: [43.2, 7.2] }), door('depot', 'lift-scene', { kind: 'sliding', w: 2.4, at: [40.2, 14.4] }), door('depot', 'out', { kind: 'sliding', w: 1.5, at: [40.2, 0] }),
    door('dock', 'out', { kind: 'double', w: 3.6, at: [50.4, 0], into: 'dock' }), door('dock', 'arcade', { w: 1.2, at: [57.6, 12], into: 'arcade' }),
    // the company rooms
    door('pass', 'link', { w: 1.5, at: [35.4, 14.4], into: 'link' }), door('pass', 'arcade', { w: 1.2, at: [35.4, 43.2], into: 'arcade' }),
    door('pass', 'st-hub', { w: 1.2, at: [33.6, 23.4], into: 'pass' }), door('pass', 'lift-scene', { kind: 'sliding', w: 2.4, at: [37.2, 18] }),
    door('rdock', 'lift-robot', { kind: 'sliding', w: 1.0, at: [31.2, 35.4] }), door('rdock', 'pass', { kind: 'sliding', w: 1.2, at: [33.6, 35.4] }),
    door('wardrobe0', 'pass', { w: 1.0, at: [33.6, 17.4], into: 'wardrobe0' }), door('dress-a', 'pass', { w: 1.0, at: [33.6, 30], into: 'dress-a' }), door('dress-b', 'pass', { w: 1.0, at: [33.6, 40.2], into: 'dress-b' }),
    door('green', 'pass', { w: 1.0, at: [37.2, 26.4], into: 'green' }), door('warmup', 'pass', { w: 1.0, at: [37.2, 34.2], into: 'warmup' }), door('office', 'pass', { w: 1.0, at: [37.2, 40.2], into: 'office' }),
    hidden('dress-b', 'lantern', [28.8, 40.2]),
  ],
  windows: [
    windowRhythm({ id: 'cloak', shape: B(G.cloak) }, 'S', { bay: 4.8, w: 3.0 }), windowRhythm({ id: 'cafe', shape: B(G.cafe) }, 'S', { bay: 4.8, w: 3.0, inset: 0 }).filter((w, i) => i !== 1),
    win('foyer', 'S', { w: 2.4, at: [25.8, 57.6] }), win('foyer', 'S', { w: 1.2, at: [42.4, 57.6] }),
    windowRhythm({ id: 'rest', shape: B(G.rest) }, 'E', { bay: 4.8, w: 3.0 }).filter((w, i) => i !== 2), win('kitchen', 'E', { w: 2.4 }),
    windowRhythm({ id: 'costume', shape: B(G.costume) }, 'W', { bay: 4.0, w: 2.4 }), win('reh1', 'W', { w: 3.0, at: [0, 28.8] }), win('reh2', 'W', { w: 3.6 }), win('quiet', 'W', { w: 1.8 }),
    win('scenic', 'N', { w: 3.6, at: [18.6, 0] }), win('scenic', 'N', { w: 3.6, at: [29.4, 0] }),
  ],
  furniture: [
    ...groundCorners.flatMap((c) => c.furniture),
    // foyer and cloak room
    f('reception', 25.0, 51.0, { rot: 270, w: 3.0 }), f('bench', 42.7, 49.0, { rot: 90 }), f('bench', 42.7, 54.6, { rot: 90 }), f('plant', 42.4, 56.6), f('plant', 24.3, 56.8), f('mailboxes', 37.3, 53.0, { rot: 270, w: 2.4, label: 'cast board' }),
    against(B(G.cloak), 'W', 'reception', 3.4, { w: 3.6 }), against(B(G.cloak), 'S', 'coats', 3.2, { w: 2.6 }), against(B(G.cloak), 'S', 'coats', 6.2, { w: 2.6 }),
    against(B(G.cloak), 'N', 'lockers', 0.4, { w: 2.4 }), against(B(G.cloak), 'N', 'lockers', 6.6, { w: 2.4 }), against(B(G.cloak), 'S', 'shelves', 0.4, { w: 2.4, label: 'masks' }), f('wheelchair', 22.6, 55.6), f('wheelchair', 21.6, 55.6), f('bench', 18.4, 53.0), f('bench', 18.4, 50.6),
    // the Lantern Bar: a low stage, the long counter on the east wall, small tables, sofas between the west doors
    f('stage', 17.6, 19.5, { w: 6.4, d: 3.0 }), f('piano.upright', 18.0, 19.5), f('drums', 21.6, 19.7),
    against(B(G.lantern), 'E', 'bar.counter', 6.0, { w: 9.0 }),
    gridFill(rect(16.6, 23.6, 9.2, 17.4), 'table.round', { dx: 3.4, dy: 3.2, margin: 0.2, w: 1.6, d: 1.6 }), f('sofa.3', 14.5, 28.4, { rot: 270 }), f('sofa.3', 14.5, 31.4, { rot: 270 }), f('table.coffee', 15.8, 30.6, { rot: 90 }),
    // toilets
    f('wc.row', 19.6, 14.5, { w: 8.1 }), f('basin.double', 20.0, 18.65, { rot: 180 }), f('basin.double', 22.4, 18.65, { rot: 180 }), f('basin.double', 24.8, 18.65, { rot: 180 }),
    f('wc.row', 43.5, 38.5, { w: 4.5 }), f('wc.row', 52.6, 38.5, { w: 4.5 }), f('basin.double', 44.0, 42.65, { rot: 180 }), f('basin.double', 46.0, 42.65, { rot: 180 }), f('basin.double', 53.4, 42.65, { rot: 180 }), f('basin.double', 55.4, 42.65, { rot: 180 }),
    // the Studio: a playing floor at the dock end, a raked bank of 120
    f('stage', 45.2, 15.4, { w: 10.4, d: 7.0 }), f('seats.bank', 44.0, 30.2, { w: 10.4, d: 7.2, rot: 180 }), f('set.flat', 46.0, 15.6, { w: 3.0 }), f('set.flat', 51.4, 15.6, { w: 3.0 }), f('piano.upright', 55.9, 24.4, { rot: 90 }),
    // the Understudy
    against(B(G.cafe), 'N', 'bar.counter', 1.0, { w: 4.2 }), gridFill(rect(44.0, 51.4, 12.8, 5.8), 'table.round', { dx: 2.6, dy: 2.7, margin: 0.2, w: 1.5, d: 1.5 }), f('sofa.2', 55.9, 49.0, { rot: 90 }),
    // the Long Table and its kitchen
    f('table.refectory', 66.2, 20.2, { rot: 90 }), f('table.refectory', 66.2, 32.6, { rot: 90 }),
    array(f('table.rest2', 70.5, 20.0), { ny: 4, dy: 2.5 }), array(f('table.rest2', 70.5, 33.2), { ny: 4, dy: 2.5 }), f('table.rest2', 62.9, 28.6), f('table.rest2', 62.9, 31.4), f('plant', 62.6, 42.5),
    against(B(G.kitchen), 'N', 'counter', 3.0, { w: 3.6 }), against(B(G.kitchen), 'N', 'range', 6.8), f('hood', 69.25, 9.7), against(B(G.kitchen), 'E', 'sink', 4.4), against(B(G.kitchen), 'E', 'dishwasher', 5.4),
    f('island', 65.6, 13.4, { w: 3.0, d: 1.2 }), against(B(G.kitchen), 'W', 'fridge', 0.4), against(B(G.kitchen), 'W', 'fridge', 1.2), against(B(G.kitchen), 'S', 'kitchen.pass', 4.2, { w: 3.0 }), f('robot', 68.4, 16.2),
    // costume workshop and rehearsal rooms
    f('table.long', 3.2, 11.0, { w: 4.2 }), array(f('sewing', 0.9, 14.4), { nx: 3, dx: 2.0 }), against(B(G.costume), 'S', 'costume.rail', 0.5, { w: 2.4 }), against(B(G.costume), 'S', 'costume.rail', 3.2, { w: 2.4 }), against(B(G.costume), 'S', 'costume.rail', 5.9, { w: 2.4 }),
    against(B(G.costume), 'N', 'shelves', 0.4, { w: 2.4 }), f('sink.utility', 8.9, 10.0, { rot: 90 }), f('mirrorwall', 9.4, 19.0, { rot: 90, w: 2.0 }),
    against(B(G.reh1), 'N', 'mirrorwall', 0.8, { w: 7.2 }), against(B(G.reh1), 'S', 'barre', 0.8, { w: 5.0 }), f('piano.upright', 7.9, 22.0, { rot: 90 }), f('mat', 2.0, 26.0), f('mat', 3.0, 26.0), f('bench', 6.6, 31.9, { rot: 180 }),
    against(B(G.reh2), 'N', 'mirrorwall', 0.8, { w: 7.2 }), f('piano.digital', 8.1, 33.0, { rot: 90 }), f('costume.rail', 0.6, 38.9, { rot: 180 }), f('bench', 4.0, 39.05, { rot: 180 }), f('set.flat', 3.0, 36.0, { w: 2.4 }), f('set.door', 5.6, 36.0),
    f('sofa.3', 0.5, 39.75), f('armchair', 7.8, 39.9, { rot: 90 }), f('table.side', 3.0, 39.8), f('plant', 8.9, 42.5),
    // the scenic workshop: benches under the north windows, machines, a paint frame, a room being built flat
    array(f('workbench', 15.4, 0.5), { nx: 2, dx: 2.6 }), array(f('workbench', 26.4, 0.5), { nx: 2, dx: 2.6 }), f('tablesaw', 17.0, 4.6), f('lathe', 20.0, 4.8), against(B(G.scenic), 'S', 'toolwall', 2.4, { w: 4.8 }), against(B(G.scenic), 'S', 'shelves', 8.0, { w: 3.6 }),
    f('set.flat', 23.4, 7.4, { w: 3.6 }), f('set.flat', 27.4, 7.4, { w: 3.6 }), f('set.door', 25.0, 9.6), f('table.long', 26.0, 10.6, { w: 4.2, label: 'model and drawings' }), f('easel', 31.6, 5.0), f('robot', 22.0, 9.0), against(B(G.scenic), 'W', 'shelves', 2.8, { w: 3.6 }), f('rack.cargo', 14.6, 6.6, { noAccess: true }), f('drawingtable', 30.6, 7.6), array(f('workbench', 17.8, 10.4), { nx: 2, dx: 2.6 }), f('robot', 30.0, 3.4),
    // robot depot and scenery dock
    array(f('robot.dock', 37.35, 3.0, { rot: 270, noAccess: true }), { ny: 6, dy: 1.1 }), array(f('robot.dock', 42.35, 0.6, { rot: 90, noAccess: true }), { ny: 3, dy: 1.1 }), f('robot', 40.0, 5.0), f('robot', 39.6, 10.4),
    array(f('set.flat', 44.0, 1.0, { rot: 270, w: 3.6 }), { nx: 4, dx: 0.6 }), f('rack.cargo', 54.6, 0.6), f('rack.cargo', 54.6, 4.2), f('shelves', 43.3, 9.4, { rot: 270, w: 3.6 }), f('robot', 49.0, 9.0),
    // the company rooms
    f('robot.dock', 31.3, 33.7, { noAccess: true }), f('robot', 32.0, 36.4),
    dress(SPINE.qcn, 'E', [['B', 'costume.rail', 0.4, { w: 2.4 }], ['B', 'costume.rail', 3.2, { w: 2.4 }], ['L', 'costume.rail', 0.5, { w: 2.4 }], ['R', 'sewing', 0.6]]),
    dress(SPINE.wing, 'E', [['B', 'mirrorwall', 0.4, { w: 6.4 }], ['L', 'bench', 0.6, { w: 2.4 }], ['R', 'shower', 0.4], ['R', 'shower', 1.5]]),
    dress(SPINE.qcs, 'E', [['B', 'mirrorwall', 0.4, { w: 5.2 }], ['L', 'bench', 0.6, { w: 2.4 }], ['R', 'shower', 0.4]]),
    dress(SPINE.sm, 'W', [['B', 'sofa.3', 0.6], ['B', 'sofa.3', 6.4], ['L', 'counter', 0.6, { w: 2.4 }], ['C', 'table.dining8', 6.0, 3.0, { to: 'L' }], ['R', 'mailboxes', 0.8, { label: 'call board' }]]),
    dress(SPINE.props, 'W', [['B', 'mirrorwall', 0.4, { w: 5.0 }], ['L', 'barre', 0.6], ['C', 'mat', 1.6, 3.2], ['C', 'mat', 4.4, 3.2]]),
    dress(SPINE.green, 'W', [['B', 'desk', 0.5], ['B', 'desk', 3.6], ['L', 'blackboard', 0.6, { w: 3.0 }], ['R', 'shelves', 0.6]]),
    // the passage
    f('bench', 9.65, 20.4, { rot: 270 }), f('bench', 9.65, 31.4, { rot: 270 }), f('bench', 61.9, 26.0, { rot: 90 }), f('bench', 30.0, 43.25), f('bench', 45.0, 43.25), f('plant', 13.8, 47.4), f('plant', 57.9, 47.4),
  ],
  notes: [
    note('In from the square', [35.4, 56.4]), note('West lane', [4.8, 45.6]), note('East street', [67, 45.6]), note('Robots and deliveries: back street', [45, 1.2]),
    note('Called by playing card to the hotel lifts', [12, 46.8]), note('Company only', [35.4, 28.8]),
  ],
});

// ================================================================ level 4: the roof
const R = {
  gallery: [9.6, 43.2, 52.8, 4.8], lamp: [19.2, 48, 26.4, 9.6], rkitchen: [45.6, 48, 12, 9.6], rwc: [14.4, 48, 4.8, 9.6],
  wardrobe: [14.4, 33.6, 14.4, 9.6], sky: [43.2, 33.6, 14.4, 9.6], plant: [14.4, 9.6, 43.2, 9.6],
};
const roofCorners = ['sw', 'se'].map((k) => corner(k, { ring: 'gallery', back: 'roofwalk', lobbyNote: k === 'sw' ? 'The hotel lifts come up to the roof when no show is running' : 'The roof lifts, open all day' }));
const roof = floor({
  id: 'roof', name: 'Roof: the Lamp Room, the sky studio and the garden', levels: 4, height: 4.2, roof: true,
  description: 'Three pavilions on the roof, joined by a glazed gallery: a restaurant looking south over the square, the costume store with its fitting room, and a rehearsal studio with daylight. Between them a garden where the kitchens grow herbs and, in summer, a show ends under the sky. The air-handling plant for the show floors stands to the north, away from the square.',
  spaces: [
    space('gallery', 'link', B(R.gallery), { name: 'The Long Gallery', note: 'A glazed walk between the two roof lobbies, with the garden on one side' }),
    space('lamp', 'restaurant', B(R.lamp), { name: 'The Lamp Room', note: 'Supper above the square: 80 places, a long view south, the lighthouse lens from an old season over the bar', host: 'Four households who took it on for the year', occupancy: 110 }),
    space('rkitchen', 'sharedkitchen', B(R.rkitchen), { name: 'Roof kitchen', note: 'Herbs from the beds outside the door', occupancy: 6 }),
    space('rwc', 'toilets', B(R.rwc), { name: 'Toilets', note: 'Five cubicles; accessible WCs in both lobbies' }),
    space('wardrobe', 'makerspace', B(R.wardrobe), { name: 'The Wardrobe', note: 'Twenty seasons of costume on rails, a fitting room, a mending table: borrow for a party, bring it back clean', host: 'The wardrobe group', occupancy: 20 }),
    space('sky', 'rehearsal', B(R.sky), { name: 'Sky studio', note: 'Daylight on three sides; dance class at eight, the choir at seven', occupancy: 40 }),
    space('garden', 'roofgarden', [rect(14.4, 19.2, 43.2, 14.4), rect(28.8, 33.6, 14.4, 9.6)], { name: 'Roof garden', note: 'Herb beds, a pergola table, a summer stage', planting: 0.3 }),
    space('plant', 'plant', B(R.plant), { name: 'Air handling', note: 'Supply and smoke extract for the show floors; attenuated, and on the side away from homes' }),
    space('roofwalk', 'pv', [rect(0, 0, 72, 9.6), rect(0, 9.6, 14.4, 33.6), rect(57.6, 9.6, 14.4, 33.6), rect(0, 43.2, 9.6, 4.8), rect(62.4, 43.2, 9.6, 4.8), rect(0, 48, 2.4, 9.6), rect(69.6, 48, 2.4, 9.6), rect(2.4, 55.2, 12, 2.4), rect(57.6, 55.2, 12, 2.4)], { name: 'Solar roof', note: 'Photovoltaics over sedum; rainwater to the tanks', planting: false }),
    ...roofCorners.flatMap((c) => c.spaces),
  ],
  doors: [
    ...roofCorners.flatMap((c) => c.doors),
    door('lamp', 'gallery', { kind: 'double', w: 1.8, at: [24, 48], into: 'gallery' }), door('lamp', 'gallery', { kind: 'double', w: 1.8, at: [40.8, 48], into: 'gallery' }),
    door('rkitchen', 'lamp', { kind: 'opening', w: 1.5, at: [45.6, 50.4] }), door('rkitchen', 'gallery', { w: 1.0, at: [52.8, 48], into: 'gallery' }),
    door('rwc', 'gallery', { w: 1.2, at: [16.8, 48], into: 'gallery' }),
    door('wardrobe', 'gallery', { kind: 'double', w: 1.8, at: [21.6, 43.2], into: 'gallery' }), door('wardrobe', 'garden', { kind: 'glazed', w: 1.8, at: [28.8, 38.4] }),
    door('sky', 'gallery', { kind: 'double', w: 1.8, at: [50.4, 43.2], into: 'gallery' }), door('sky', 'garden', { kind: 'glazed', w: 1.8, at: [43.2, 38.4] }),
    door('gallery', 'garden', { kind: 'glazed', w: 2.4, at: [36, 43.2] }), door('plant', 'garden', { kind: 'double', w: 1.8, at: [36, 19.2], into: 'garden' }),
  ],
  windows: [
    windowRhythm({ id: 'lamp', shape: B(R.lamp) }, 'S', { bay: 4.4, w: 3.2 }), win('rkitchen', 'S', { w: 2.4 }),
    windowRhythm({ id: 'wardrobe', shape: B(R.wardrobe) }, 'N', { bay: 4.8, w: 3.0 }), win('wardrobe', 'W', { w: 3.0 }),
    windowRhythm({ id: 'sky', shape: B(R.sky) }, 'N', { bay: 4.8, w: 3.0 }), win('sky', 'E', { w: 3.6 }),
    win('gallery', 'N', { w: 3.0, at: [12, 43.2] }), win('gallery', 'N', { w: 3.0, at: [60, 43.2] }), win('gallery', 'W', { w: 2.4 }), win('gallery', 'E', { w: 2.4 }),
  ],
  furniture: [
    ...roofCorners.flatMap((c) => c.furniture),
    gridFill(rect(19.8, 51.0, 23.6, 6.2), 'table.rest4', { dx: 2.6, dy: 3.0, margin: 0.3 }), array(f('table.rest2', 27.4, 48.6), { nx: 4, dx: 2.6 }),
    f('bar.counter', 44.2, 52.2, { rot: 90, w: 4.6 }), f('fountain', 42.0, 48.4, { w: 1.6, d: 1.6, label: 'lens' }),
    against(B(R.rkitchen), 'S', 'counter', 3.6, { w: 3.6 }), against(B(R.rkitchen), 'S', 'range', 7.6), against(B(R.rkitchen), 'E', 'fridge', 0.5), against(B(R.rkitchen), 'E', 'fridge', 1.3), f('island', 49.6, 51.4, { w: 3.0, d: 1.2 }), against(B(R.rkitchen), 'E', 'sink', 3.0), against(B(R.rkitchen), 'E', 'dishwasher', 4.0), f('robot', 54.8, 49.4),
    f('wc.row', 14.5, 53.0, { rot: 270, w: 4.5 }), f('basin.double', 18.65, 53.4, { rot: 90 }), f('basin.double', 18.65, 55.2, { rot: 90 }),
    array(f('costume.rail', 15.2, 35.4, { w: 3.6 }), { nx: 2, ny: 3, dx: 4.6, dy: 1.9 }), against(B(R.wardrobe), 'N', 'shelves', 7.4, { w: 3.0 }), f('sewing', 26.6, 34.0, { rot: 90 }), f('mirrorwall', 28.6, 40.0, { rot: 90, w: 2.4 }), f('table.long', 24.6, 39.6, { rot: 90, w: 3.0 }),
    against(B(R.sky), 'S', 'mirrorwall', 8.8, { w: 5.0 }), against(B(R.sky), 'N', 'barre', 1.0, { w: 5.0 }), f('piano.baby', 55.6, 34.2), f('mat', 46.0, 37.0), f('mat', 47.2, 37.0), f('mat', 48.4, 37.0),
    array(f('herbbed', 16.0, 20.6), { nx: 5, dx: 2.4 }), array(f('herbbed.high', 16.0, 26.0), { nx: 4, dx: 2.4 }), f('pergola', 44.0, 21.0, { w: 7.2, d: 4.2 }), f('table.shared', 44.6, 22.2), f('stage', 32.4, 25.0, { w: 7.2, d: 4.0 }), f('bench.park', 33.0, 31.0, { rot: 180 }), f('bench.park', 37.0, 31.0, { rot: 180 }),
    f('tree.small', 30.0, 35.0), f('tree.small', 40.4, 35.0), f('bench.park', 35.1, 40.0, { rot: 180 }), f('raintank', 53.6, 30.6), f('beehive', 56.6, 20.0), f('beehive', 56.6, 21.2), f('compost', 30.0, 20.2),
    array(f('raintank', 16.0, 11.0), { nx: 4, dx: 3.0 }), f('raintank', 40.0, 13.4), f('raintank', 44.0, 13.4), f('raintank', 48.0, 13.4), f('workbench', 52.0, 9.7),
    array(f('pv', 2.0, 1.4), { nx: 44, ny: 3, dx: 1.55, dy: 2.5 }), array(f('pv', 1.6, 11.0), { nx: 7, ny: 12, dx: 1.6, dy: 2.5 }), array(f('pv', 59.2, 11.0), { nx: 7, ny: 12, dx: 1.6, dy: 2.5 }),
    f('bench', 26.0, 43.25), f('bench', 44.0, 43.25), f('plant', 10.0, 47.2), f('plant', 61.6, 47.2),
  ],
  notes: [note('South over the square', [32.4, 56.6]), note('Summer stage', [36, 24]), note('Away from homes', [36, 12])],
});

// ================================================================ routes
const routes = [
  route('audience', 'An evening in the audience', [
    stop([35.4, 56.6], 'In from the square at 7.20, ticket for the 7.30 entry', { floor: 'ground', time: '19:20' }),
    stop([19.0, 53.0], 'Coat and phone in; a white mask and a playing card (the seven of clubs) out', { floor: 'ground', time: '19:24', via: [[28.8, 53.0], [24.0, 52.8]] }),
    stop([20.6, 34.0], 'The Lantern Bar: a trio, a glass of something, the rules said once, quietly', { floor: 'ground', time: '19:30', via: [[19.2, 48.0], [20.4, 45.6], [21.6, 43.2]] }),
    stop([8.4, 50.0], '“Sevens.” Twelve of you into the hotel lift; the gate closes', { floor: 'ground', time: '19:48', via: [[21.6, 43.2], [16.0, 45.6], [12.0, 48.0]] }),
    stop([8.4, 50.0], 'Let out alone on the hotel floor: masks on, no talking', { floor: 'hotel', time: '19:49' }),
    stop([6.0, 20.4], 'Room 4: letters pinned to every wall. A woman comes in and burns one', { floor: 'hotel', time: '19:55', via: [[12.0, 48.0], [12.0, 20.4], [9.6, 20.4]] }),
    stop([12.0, 21.6], 'Follow her down the corridor to the ballroom doors', { floor: 'hotel', time: '20:05', via: [[9.6, 20.4]] }),
    stop([20.0, 28.8], 'The ballroom: the whole company dance; first loop ends', { floor: 'hotel', time: '20:10', via: [[14.4, 21.6]] }),
    stop([35.4, 50.6], 'Up the grand stair after the doctor', { floor: 'hotel', time: '20:14', via: [[21.6, 43.2], [28.0, 45.6], [35.4, 48.0]] }),
    stop([35.4, 50.6], 'Out into the High Street', { floor: 'town', time: '20:15' }),
    stop([6.0, 30.6], 'The pawnbroker’s: he looks at your watch, then at you', { floor: 'town', time: '20:25', via: [[35.4, 45.6], [12.0, 45.6], [12.0, 30.6], [9.6, 30.6]] }),
    stop([6.0, 25.8], 'A panel slides. One-on-one in the strongroom: what would you pawn? A ticket for it', { floor: 'town', time: '20:31', via: [[7.8, 27.6]] }),
    stop([1.2, 20.0], 'Let out the back: twenty metres of the service way, by a steward’s lantern', { floor: 'town', time: '20:37', via: [[2.4, 25.0], [1.2, 25.0]] }),
    stop([6.0, 13.2], 'and in through the back of the photographer’s studio, where you sit for a portrait', { floor: 'town', time: '20:38', via: [[1.2, 10.6], [2.4, 10.6]] }),
    stop([50.4, 28.8], 'The forest: fog, a fire, two people meeting who should not', { floor: 'town', time: '20:50', via: [[9.6, 13.2], [12.0, 12.0], [50.4, 12.0], [50.4, 14.4]] }),
    stop([68.0, 50.0], 'Up the south-east stair', { floor: 'town', time: '21:05', via: [[50.4, 43.2], [60.0, 45.6], [60.0, 48.0], [66.0, 49.8]] }),
    stop([68.0, 50.0], 'The Edge', { floor: 'edge', time: '21:06' }),
    stop([21.6, 24.0], 'The Shore: the lamp sweeps across; it goes out at 9.14', { floor: 'edge', time: '21:14', via: [[66.0, 49.8], [60.0, 48.0], [60.0, 45.6], [21.6, 45.6], [21.6, 43.2], [21.6, 31.2]] }),
    stop([4.2, 52.0], 'Everyone is drawn down the south-west stair', { floor: 'edge', time: '21:55', via: [[14.4, 27.6], [12.0, 27.6], [12.0, 48.0], [6.0, 49.8]] }),
    stop([20.0, 30.0], 'Finale: 400 masks round the ballroom floor, and the company in the middle', { floor: 'hotel', time: '22:00', via: [[6.0, 49.8], [12.0, 48.0], [12.0, 36.0], [14.4, 36.0]] }),
    stop([4.2, 52.0], 'Masks off on the stair', { floor: 'hotel', time: '22:15', via: [[14.4, 36.0], [12.0, 36.0], [12.0, 48.0], [6.0, 49.8]] }),
    stop([24.0, 30.0], 'The Lantern Bar again: “Did you find Room 13?” The portrait is in tomorrow’s paper on the counter', { floor: 'ground', time: '22:20', via: [[6.0, 49.8], [12.0, 48.0], [16.0, 45.6], [21.6, 43.2]] }),
    stop([50.0, 53.0], 'Soup at the Understudy with the woman who burnt the letter, now in a cardigan', { floor: 'ground', time: '23:10', via: [[21.6, 43.2], [35.0, 45.6], [50.4, 48.0]] }),
  ]),
  route('wheelchair', 'The same show from a wheelchair', [
    stop([40.2, 56.6], 'Level in from the square; the doors hold themselves', { floor: 'ground', time: '19:05' }),
    stop([20.4, 54.0], 'Cloak room: a steward in a black mask introduces herself; she will be near all night, never in the way', { floor: 'ground', time: '19:08', via: [[30.0, 53.0], [24.0, 52.8]] }),
    stop([18.0, 37.0], 'The Lantern Bar; a low end to the counter', { floor: 'ground', time: '19:15', via: [[19.2, 48.0], [21.6, 43.2]] }),
    stop([8.4, 50.2], 'The hotel lift: the car takes a chair and eight others', { floor: 'ground', time: '19:33', via: [[21.6, 43.2], [12.0, 48.0]] }),
    stop([8.4, 50.2], 'The hotel floor, level throughout; every arch is 1.2 m or more', { floor: 'hotel', time: '19:34' }),
    stop([54.0, 28.8], 'Round the corridors to the Palm Court', { floor: 'hotel', time: '19:45', via: [[12.0, 48.0], [12.0, 45.6], [60.0, 45.6], [60.0, 32.4], [57.6, 32.4]] }),
    stop([46.8, 32.4], 'Chosen: the panel to Room 13 is 0.9 m clear, and the bed scene is played beside the bed', { floor: 'hotel', time: '19:52', via: [[51.4, 34.2], [50.4, 34.2]] }),
    stop([63.6, 7.8], 'North-east lifts; the steward calls the car by radio so it is waiting', { floor: 'hotel', time: '20:12', via: [[50.4, 34.2], [54.0, 30.0], [57.6, 25.2], [60.0, 25.2], [60.0, 9.6]] }),
    stop([63.6, 7.8], 'The Town', { floor: 'town', time: '20:13' }),
    stop([50.4, 28.0], 'Into the forest on the boardwalk, flush with the bark', { floor: 'town', time: '20:20', via: [[60.0, 9.6], [60.0, 12.0], [50.4, 12.0], [50.4, 14.4]] }),
    stop([10.8, 28.8], 'Mill Row: the best view of the ballroom is from the balcony rail', { floor: 'town', time: '20:40', via: [[50.4, 43.2], [50.4, 45.6], [12.0, 45.6]] }),
    stop([12.6, 53.6], 'An accessible WC at every corner of every floor', { floor: 'town', time: '20:50', via: [[12.0, 45.6], [12.0, 48.0], [12.6, 51.6]] }),
    stop([8.4, 50.2], 'Hotel lift up', { floor: 'town', time: '20:56', via: [[12.6, 51.6]] }),
    stop([8.4, 50.2], 'The Edge', { floor: 'edge', time: '20:57' }),
    stop([21.6, 22.0], 'Across the Shore on the boardwalk as the lamp goes out', { floor: 'edge', time: '21:14', via: [[12.0, 48.0], [12.0, 19.2], [14.4, 19.2], [21.6, 19.2]] }),
    stop([8.4, 50.2], 'Lift down for the finale', { floor: 'edge', time: '21:52', via: [[21.6, 27.6], [14.4, 27.6], [12.0, 27.6], [12.0, 48.0]] }),
    stop([16.4, 36.0], 'A place kept at the front of the ballroom floor, by the south-west doors', { floor: 'hotel', time: '21:58', via: [[12.0, 48.0], [12.0, 36.0], [14.4, 36.0]] }),
    stop([22.0, 36.0], 'Back down by lift to the bar', { floor: 'ground', time: '22:25', via: [[8.4, 50.2], [12.0, 48.0], [21.6, 43.2]] }),
  ]),
  route('performer', 'A performer’s night: the Night Porter', [
    stop([35.4, 1.2], 'In at the stage door on the back street', { floor: 'ground', time: '17:30' }),
    stop([40.2, 26.4], 'Supper with the cast in the green room; notes from last night', { floor: 'ground', time: '18:00', via: [[35.4, 6.0], [35.4, 14.4], [35.4, 26.4], [37.2, 26.4]] }),
    stop([31.2, 30.0], 'Dressing room A: the porter’s coat, the keys', { floor: 'ground', time: '18:45', via: [[35.4, 26.4], [35.4, 30.0], [33.6, 30.0]] }),
    stop([31.2, 23.4], 'The half is called. Up the performers’ stair', { floor: 'ground', time: '19:25', via: [[35.4, 30.0], [35.4, 23.4]] }),
    stop([31.2, 23.4], 'Hotel level, behind the walls', { floor: 'hotel', time: '19:26' }),
    stop([6.0, 44.4], 'Out of the spine’s south door on a cue light, along the corridor to the lodge, in character', { floor: 'hotel', time: '19:30', via: [[35.4, 23.4], [35.4, 43.2], [35.4, 45.6], [12.0, 45.6], [9.6, 44.4]] }),
    stop([6.0, 25.8], 'Through the panel into Room 5 with whoever followed closest: a palm read, a key given', { floor: 'hotel', time: '19:50', via: [[9.6, 44.4], [12.0, 44.0], [12.0, 25.8], [9.6, 25.8]] }),
    stop([1.2, 26.0], 'Out the back into the service way; a robot waits against the wall', { floor: 'hotel', time: '19:56', via: [[2.4, 25.0], [1.2, 25.0]] }),
    stop([4.2, 5.0], 'The north-west stair, which the audience never sees used', { floor: 'hotel', time: '19:57', via: [[1.2, 4.2], [2.4, 4.2]] }),
    stop([4.2, 5.0], 'Up two floors', { floor: 'edge', time: '19:58' }),
    stop([6.0, 13.2], 'In through the back of the lamp room to wind the lens', { floor: 'edge', time: '20:00', via: [[2.4, 4.2], [1.2, 4.2], [1.2, 10.6], [2.4, 10.6]] }),
    stop([31.2, 17.4], 'Across the Shore and off through the hidden door: quick change, sand off', { floor: 'edge', time: '20:06', via: [[9.6, 13.2], [12.0, 19.2], [14.4, 19.2], [28.8, 17.4]] }),
    stop([31.2, 23.4], 'Down the performers’ stair', { floor: 'edge', time: '20:08', via: [[33.6, 17.4], [35.4, 23.4]] }),
    stop([31.2, 30.0], 'The bandstand wing: wait for the cue light, then on for the dance', { floor: 'hotel', time: '20:09', via: [[35.4, 23.4], [35.4, 30.0], [33.6, 30.0]] }),
    stop([24.0, 30.0], 'The ballroom, end of loop one. Twice more', { floor: 'hotel', time: '20:10', via: [[28.8, 30.0]] }),
    stop([40.2, 40.2], 'Ten minutes on the couch between loops', { floor: 'hotel', time: '20:20', via: [[28.8, 30.0], [33.6, 30.0], [35.4, 40.2], [37.2, 40.2]] }),
    stop([26.0, 36.0], 'After the finale: down, through the dressing-room door into the Lantern Bar, as himself', { floor: 'ground', time: '22:30', via: [[31.2, 40.2], [28.8, 40.2]] }),
  ]),
  route('workshop', 'Saturday afternoon: the youth workshop builds the Pawnbroker’s', [
    stop([0.6, 45.6], 'Fourteen teenagers in from the west lane', { floor: 'ground', time: '13:00' }),
    stop([26.0, 9.0], 'The scenic workshop: the model, the drawings, three walls laid flat on the floor', { floor: 'ground', time: '13:05', via: [[12.0, 45.6], [12.0, 12.0], [14.4, 12.0]] }),
    stop([18.0, 3.6], 'Counter front cut on the saw with a maker; a robot holds the sheet', { floor: 'ground', time: '13:30', via: [[22.0, 6.0]] }),
    stop([4.8, 14.6], 'Across the Passage to the costume workshop for 300 luggage labels and a brown overall', { floor: 'ground', time: '14:15', via: [[14.4, 12.0], [12.0, 13.0], [12.0, 16.8], [9.6, 16.8]] }),
    stop([40.2, 12.0], 'Walls onto the robot trolley, through the depot', { floor: 'ground', time: '15:00', via: [[9.6, 16.8], [12.0, 12.0], [14.4, 12.0], [33.6, 12.0], [37.2, 12.0]] }),
    stop([40.2, 18.0], 'Scenery lift: a whole room and fourteen people', { floor: 'ground', time: '15:05', via: [[40.2, 14.4]] }),
    stop([40.2, 18.0], 'Out backstage on the Town floor, house lights up', { floor: 'town', time: '15:07' }),
    stop([6.0, 30.6], 'Down the empty High Street and Mill Row to the shell between the strongroom and the school', { floor: 'town', time: '15:15', via: [[37.2, 18.0], [35.4, 18.0], [35.4, 43.2], [35.4, 45.6], [12.0, 45.6], [12.0, 30.6], [9.6, 30.6]] }),
    stop([4.4, 31.6], 'Walls up, shelves in, every object ticketed in their own handwriting', { floor: 'town', time: '16:30' }),
    stop([10.8, 28.8], 'Stage management brings the room’s lights up from the hub; it is in tonight’s show', { floor: 'town', time: '17:20', via: [[9.6, 30.6]] }),
    stop([50.0, 53.0], 'Toast at the Understudy; they have tickets for the late house', { floor: 'ground', time: '17:45', via: [[35.4, 50.6], [35.4, 48.0], [50.4, 48.0]] }),
  ]),
];

export default building({
  id: 'playhouse', name: 'The Playhouse', phase: 'Civic',
  tagline: 'A building for promenade theatre: eighty rooms on three floors that a masked audience of 400 wanders, a bar that is the way in and out, and everything needed to make the next show.',
  description: 'Not housing. The Playhouse stands on the square of the life cluster, open to the whole district, with homes across the square and across the streets on its other three sides and nothing above it. Three show floors hold one fictional place: a seaside hotel, the town behind it, and the edge where the town runs out. The audience walk a ring of streets on each floor and go where they like; the performers cross behind the walls. Robots reset eighty rooms overnight, move scenery, wash glasses and sweep sand; people act, cook, sew, build and steward because they want to. Around the show: the Lantern Bar, two restaurants, a late café, a studio theatre, rehearsal rooms and workshops anyone can use.',
  civic: true, sprinklered: true, storeys: 5, north: 0, latitude: 51.5,
  plate,
  grid: { x: [0, 9.6, 14.4, 28.8, 43.2, 57.6, 62.4, 72], y: [0, 9.6, 14.4, 28.8, 43.2, 48, 57.6], column: 0.6, columns: 'walls' },
  cores,
  units: {},
  floors: [ground, hotel, town, edge, roof],
  sections: [{ id: 'ew', name: 'Section west to east through the ballroom and the forest', y: 30 }, { id: 'ns', name: 'Section north to south through the ballroom and the shore', x: 21.6 }],
  // homes stand across the square and the streets; drawn so the sun study and the page show what is next door
  neighbours: [
    { shape: rect(-30, -40, 132, 22), height: 22 }, { shape: rect(-42, -6, 22, 70), height: 22 }, { shape: rect(92, -6, 22, 70), height: 22 },
  ],
  siteFurniture: [
    f('tree', 20, 60.5), f('tree', 46, 60.5), f('bench.park', 27.0, 61.0), f('bench.park', 41.0, 61.0), f('bollard', 30.6, 59.2), f('bollard', 33.4, 59.2), f('bollard', 37.4, 59.2), f('bollard', 40.2, 59.2),
    f('bikerack', 5.0, 59.0), f('bikerack', 62.0, 59.0), f('rack.cargo', 46.0, -3.6),
  ],
  routes,
});
