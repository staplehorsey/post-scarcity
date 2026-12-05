// plangen stage (c): furnish rooms by rule, with collision checks.
//
// Every room gets a furnishing rectangle: the largest rectangle, aligned with its stretch of facade, that fits inside
// the room polygon (so kites, trapezoids and L rooms are furnished in their square part). Rules place pieces from the
// toolkit's library in that rectangle's own coordinates (x along the facade, y = 0 at the window wall for window-strip
// rooms and at the hall wall for corridor-side rooms) and the result carries the frame as a transform, so the same
// rules work at any angle. A piece is placed only if it stays inside the rectangle, clear of every other piece and
// its use zone, and clear of every door.
import { FURNITURE } from '../homes/schema.js';
import { largestRect, frameMatrix, toFrame, dist } from './poly.js';
import { frameAt } from './zoning.js';
import { sharedEdges } from '../homes/geom.js';
import { VENUE_BY_ID } from '../homes/abundance.js';

const INSET = 0.09;

/** The furnishing rectangle of a band room: { fr (frame whose origin is the rectangle's top-left), W, H, m }. */
export function roomRect(run, r, frame = null) {
  // the frame of the piece under the longest facade stretch of the room
  let fr = frame;
  if (!fr) {
    let best = (r.g0 + r.g1) / 2, bl = -1;
    // sample the room's extent; pick the piece holding most of it
    const cnt = new Map();
    for (let q = 0; q <= 8; q++) { const g = r.g0 + ((r.g1 - r.g0) * (q + 0.5)) / 9; const f = frameAt(run, g); const k = f.piece.key; cnt.set(k, (cnt.get(k) || 0) + 1); if (cnt.get(k) > bl) { bl = cnt.get(k); best = g; } }
    fr = frameAt(run, best);
  }
  const lr = largestRect(r.poly, fr, 0.15, INSET);
  const o = [fr.o[0] + fr.ex[0] * lr.x + fr.ey[0] * lr.y, fr.o[1] + fr.ex[1] * lr.x + fr.ey[1] * lr.y];
  const f2 = { o, ex: fr.ex, ey: fr.ey };
  return { fr: f2, W: lr.w, H: lr.h, m: frameMatrix(f2) };
}

/** A furnishing session for one rectangle. doors: [{ at: [x, y] world, w }]. */
export function session(rc, doors = [], rnd = Math.random, opts = {}) {
  const items = [], solid = [];
  // doors keep a clear patch in front of them: sample points along the opening, each with a radius
  const keep = [];
  for (const d of doors) {
    const c = toFrame(rc.fr, d.at), r = Math.min(0.9, opts.doorClear ?? 0.75);
    const dir = d.dir ? [d.dir[0] * rc.fr.ex[0] + d.dir[1] * rc.fr.ex[1], d.dir[0] * rc.fr.ey[0] + d.dir[1] * rc.fr.ey[1]] : null;
    const half = Math.max(0, d.w / 2 - 0.2);
    if (!dir || half < 0.25) { keep.push({ c, r: d.w / 2 + r * 0.6 }); continue; }
    for (let t = -half; t <= half + 1e-6; t += Math.min(0.4, 2 * half)) keep.push({ c: [c[0] + dir[0] * t, c[1] + dir[1] * t], r });
  }
  const hitsDoor = (x, y, w, h) => keep.some((k) => { const cx = Math.max(x, Math.min(x + w, k.c[0])), cy = Math.max(y, Math.min(y + h, k.c[1])); return Math.hypot(cx - k.c[0], cy - k.c[1]) < k.r; });
  // zones (clear floor in front of a piece) may overlap one another, but no piece may stand in a zone
  const overlaps = (x, y, w, h, pad = 0, zonesToo = true) => solid.some((s) => (zonesToo || s.kind !== 'zone') && x < s.x + s.w + pad && x + w + pad > s.x && y < s.y + s.h + pad && y + h + pad > s.y);
  const size = (kind, rot, o) => { const lib = FURNITURE[kind]; const w = o.w ?? lib.w, d = o.d ?? lib.d; return rot === 90 || rot === 270 ? [d, w] : [w, d]; };
  /**
   * Place a piece with its footprint's top-left at (x, y). o: { w, d (override sizes), pad (clear space kept round it),
   * zone: [dx0, dy0, dx1, dy1] extra clear rectangle (relative to the footprint) that must stay free, free: skip collisions, tag }.
   */
  const put = (kind, x, y, rot = 0, o = {}) => {
    const lib = FURNITURE[kind];
    if (!lib) return false;
    const [w, h] = size(kind, rot, o);
    const free = o.free || lib.free;
    if (x < -1e-6 || y < -1e-6 || x + w > rc.W + 1e-6 || y + h > rc.H + 1e-6) return false;
    if (!free) {
      if (hitsDoor(x, y, w, h) || overlaps(x, y, w, h, o.pad ?? 0.05)) return false;
      if (o.zone) { const [a, b, c, d] = o.zone; const zx = x + a, zy = y + b, zw = w + c - a, zh = h + d - b; if (zx < -0.02 || zy < -0.02 || zx + zw > rc.W + 0.02 || zy + zh > rc.H + 0.02 || overlaps(zx, zy, zw, zh, 0, false)) return false; }
    }
    const it = { kind, x: r3(x), y: r3(y), rot, T: rc.m };
    if (o.w != null) it.w = o.w;
    if (o.d != null) it.d = o.d;
    if (o.tag) it.tag = o.tag;
    if (o.label) it.label = o.label;
    items.push(it);
    if (!free) {
      solid.push({ x, y, w, h, kind });
      if (o.zone && o.reserve !== false) { const [a, b, c, d] = o.zone; solid.push({ x: x + a, y: y + b, w: w + c - a, h: h + d - b, kind: 'zone' }); }
    }
    return true;
  };
  /** Against a wall: 'N' (y = 0), 'S' (y = H), 'W' (x = 0), 'E' (x = W); `along` metres from the wall's start, 'c' centre, negative from the end. */
  const against = (wall, kind, along = 'c', o = {}) => {
    const rot = { N: 0, E: 90, S: 180, W: 270 }[wall];
    const [w, h] = size(kind, rot, o);
    const len = wall === 'N' || wall === 'S' ? rc.W : rc.H, ext = wall === 'N' || wall === 'S' ? w : h;
    const s = along === 'c' ? (len - ext) / 2 : along < 0 ? len + along - ext : along;
    const gap = o.gap ?? 0;
    // the clear zone in front of the piece (its use side), `front` metres deep
    let zone = null;
    const fz = o.front ?? 0;
    if (fz) zone = wall === 'N' ? [0, 0, 0, fz] : wall === 'S' ? [0, -fz, 0, 0] : wall === 'W' ? [0, 0, fz, 0] : [-fz, 0, 0, 0];
    const oo = { ...o, zone: o.zone || zone };
    if (wall === 'N') return put(kind, s, gap, rot, oo);
    if (wall === 'S') return put(kind, s, rc.H - h - gap, rot, oo);
    if (wall === 'E') return put(kind, rc.W - w - gap, s, rot, oo);
    return put(kind, gap, s, rot, oo);
  };
  /** Try `against` at several positions along a wall until one fits. */
  const tryAlong = (wall, kind, starts, o = {}) => { for (const s of starts) if (against(wall, kind, s, o)) return true; return false; };
  /** Reserve floor (nothing may be placed there): a walking lane, the floor in front of a door. */
  const reserve = (x, y, w, h) => solid.push({ x, y, w, h, kind: 'zone' });
  const clearAt = (x, y, w, h, doorsToo = true) => !(x < 0 || y < 0 || x + w > rc.W || y + h > rc.H) && !overlaps(x, y, w, h, 0) && !(doorsToo && hitsDoor(x, y, w, h));
  return { items, put, against, tryAlong, reserve, clearAt, rnd, rc, solid, doorPts: keep };
}
const r3 = (v) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- rules by room type

const CAPTIONS = {
  living: ['The long view', 'Sunday papers', 'Friends on Friday', 'A fire in winter', 'The cat’s chair'],
  kitchen: ['Bread on Saturdays', 'Coffee first', 'Herbs on the sill', 'Homework at the island', 'The good knives'],
  dining: ['Everyone at one table', 'Birthday candles', 'The long lunch', 'Jigsaw in progress'],
  bedroom: ['Wake to the light', 'Reading lamp', 'A window that opens', 'Quiet side'],
  guest: ['A friend for a week', 'Fresh towels', 'Grandparents at half term'],
  study: ['A door that shuts', 'Letters and accounts', 'Maps on the wall'],
  studio: ['North light', 'Work in progress', 'Paint on the floor'],
  workshop: ['Mend, don’t replace', 'Sawdust', 'The half-built boat'],
  playroom: ['Den building', 'Loud here', 'The train layout stays out'],
  terrace: ['Morning coffee', 'Tomatoes in July', 'Evening sun', 'Washing in the breeze'],
  entry: ['Keys, bags, boots', 'Parcels come here'],
  bath: ['A long soak', 'Morning queue'],
  nook: ['A book and a blanket'],
};
export function captionFor(type, rnd) { const c = CAPTIONS[type]; return c ? c[Math.floor(rnd() * c.length)] : null; }

const RULES = {
  bedroom(S, r, ctx) {
    const { W, H } = S.rc, acc = ctx.acc, side = acc ? 0.8 : 0.65;
    const main = r.main, kid = !main && r.type === 'bedroom' && ctx.hh.children > 0;
    const bed = main ? (W >= 4.4 ? 'bed.king' : 'bed.queen') : kid ? 'bed.single' : 'bed.double';
    const bw = FURNITURE[bed].w;
    // head against a cross wall, well clear of the window wall and the door; try both cross walls
    const walls = ctx.doorSide === 'W' ? ['E', 'W'] : ['W', 'E'];
    let placed = null;
    if (kid) {
      // a single bed lengthwise against a cross wall, clear of the window wall
      for (const wl of walls) { for (const y of [H * 0.3, 1.2, H * 0.45]) { if (y + 2.0 > H - 0.8) continue; if (S.put('bed.single', wl === 'W' ? 0 : W - 0.9, y, 0, {})) { placed = { wl, y, kidLong: true }; break; } } if (placed) break; }
    }
    if (!placed) for (const wl of walls) {
      for (const y of [Math.max(side + 0.5, (H - bw) / 2 - 0.6), (H - bw) / 2, 1.3, side + 0.5]) {
        if (y + bw + side > H - 0.1) continue;
        const zone = kid ? null : [0, -side, 0, side];
        if (S.against(wl, bed, y, { zone, reserve: true })) { placed = { wl, y }; break; }
      }
      if (placed) break;
    }
    if (placed && !kid) {
      for (const dy of [-0.5, bw + 0.05]) S.against(placed.wl, 'bedside', placed.y + dy, { free: true });
    } else if (placed && !placed.kidLong) S.against(placed.wl, 'bedside', placed.y + bw + 0.05, { free: true });
    const other = placed ? (placed.wl === 'W' ? 'E' : 'W') : 'E';
    // wardrobe on the hall wall or the far cross wall, with room for its doors
    if (!(main && ctx.hasDressing)) S.tryAlong('S', 'wardrobe', [0.2, -0.2, 'c'], { front: 0.65 }) || S.tryAlong(other, 'wardrobe', [-0.4, 'c', 1.2], { front: 0.65 });
    // a desk at the window for children and guests; an armchair by the window for the main bedroom
    if (kid || r.type === 'guest') S.tryAlong('N', kid ? 'desk.homework' : 'desk', other === 'E' ? [-0.3, 'c', 0.3] : [0.3, 'c', -0.3], { gap: 0.1, zone: [0, 0, 0, 0.5] });
    else S.put('armchair', other === 'E' ? W - 1.3 : 0.4, 0.5, other === 'E' ? 45 : 315, { pad: 0.1 });
    if (kid && placed) S.tryAlong(placed.wl, 'toybox', [placed.y + 2.3, 0.3], {});
    if (kid && placed && H > 5.5) S.tryAlong(placed.wl, 'bookshelf', [-0.3, placed.y + 3.4], {});
    if (acc && main) placeTurn(S);
    S.put('rug', Math.max(0.2, W / 2 - 1.2), Math.min(H - 2.0, H / 2), 0, { free: true });
  },
  guest(S, r, ctx) { RULES.bedroom(S, r, ctx); },
  living(S, r, ctx) {
    const { W, H } = S.rc;
    // the sofa faces the window wall (the view), floating, with a walking lane behind it on the hall side
    const sofa = W >= 5.2 ? 'sofa.corner' : 'sofa.3';
    const sw = FURNITURE[sofa].w, sd = FURNITURE[sofa].d;
    const sy = Math.min(H - sd - 1.5, H * 0.62);
    const sx = (W - sw) / 2;
    if (S.put(sofa, sx, sy, 180, { pad: 0.1 })) {
      S.put('table.coffee', sx + (sw - 1.1) / 2, sy - 1.15, 0, { pad: 0.2 });
      S.put('armchair', sx - 1.25, sy - 1.3, 300, { pad: 0.08 });
      S.put('armchair', sx + sw + 0.4, sy - 1.3, 60, { pad: 0.08 });
      S.put('rug', sx + (sw - 2.4) / 2, sy - 1.9, 0, { free: true, w: 2.4, d: 1.7 });
    }
    S.tryAlong('W', 'bookshelf', [0.5, 2.6], {}) || S.tryAlong('E', 'bookshelf', [0.5, 2.6], {});
    if (W > 6 && H > 6) S.tryAlong('E', 'piano.upright', [1.0, 3.0], { front: 0.9 }) || S.tryAlong('W', 'piano.upright', [3.0], { front: 0.9 });
    S.put('plant', 0.25, 0.3, 0, {}); S.put('plant', W - 0.75, 0.3, 0, {});
    if (H > 6.4) S.tryAlong('N', 'windowseat', ['c'], { gap: 0.12 });
  },
  dining(S, r, ctx) {
    const { W, H } = S.rc;
    const n = ctx.hh.occupants;
    const kinds = n >= 5 ? ['table.dining10', 'table.dining8', 'table.dining6'] : n >= 3 ? ['table.dining8', 'table.dining6', 'table.dining4'] : ['table.dining6', 'table.dining4'];
    let done = false;
    for (const k of kinds) {
      const lib = FURNITURE[k];
      // chairs pull out on the two long sides: keep 0.55 m there. Long side across the room when the room is narrow.
      for (const rot of W >= lib.w + 1.3 ? [0, 90] : [90, 0]) {
        const [w, h] = rot ? [lib.d, lib.w] : [lib.w, lib.d];
        const zone = rot ? [-0.55, 0, 0.55, 0] : [0, -0.55, 0, 0.55];
        if (S.put(k, (W - w) / 2, Math.min((H - h) / 2, H - h - 1.6), rot, { zone, pad: 0.3 })) { done = true; break; }
      }
      if (done) break;
    }
    S.tryAlong('W', 'cupboard', [0.4, -0.4], { front: 0.55 }) || S.tryAlong('E', 'cupboard', [0.4, -0.4], { front: 0.55 });
    S.put('plant', W - 0.7, 0.25, 0, {});
  },
  kitchen(S, r, ctx) {
    const { W, H } = S.rc, acc = ctx.acc;
    // on the cross wall away from the dining room: fridge by the window, then the run with sink and hob
    // (fridge, sink and hob in a line: a work triangle of about 6 m whatever the length of the worktop)
    const walls = ctx.openSide === 'W' ? ['E', 'W'] : ['W', 'E'];
    const aisle = acc ? 1.3 : 1.1;
    let run = null;
    if (acc) placeTurn(S);
    for (const wl of walls) {
      for (const len of [acc ? 4.5 : 3.9, 3.6, 3.0]) {
        if (0.35 + 0.82 + len > H - 1.0) continue;
        if (!S.clearAt(wl === 'W' ? 0 : W - 0.75, 0.35, 0.75, 0.82 + len)) continue;
        S.against(wl, 'fridge', 0.35, { front: 0.75, tag: 'fridge', reserve: true });
        if (S.against(wl, 'counter', 1.17, { w: len, front: aisle, reserve: true })) { run = { wl, len, y0: 1.17 }; break; }
      }
      if (run) break;
    }
    if (run) {
      const { wl, len, y0 } = run;
      S.against(wl, 'sink', y0 + 0.4, { free: true, tag: 'sink' });
      S.against(wl, 'hob', y0 + Math.min(2.3, len - 0.8), { free: true, tag: 'hob' });
      S.against(wl, 'dishwasher', y0 + 1.35, { free: true });
      // an island when there is width for two aisles
      if (W >= 0.62 + aisle + 1.07 + (acc ? 1.3 : 1.0) + 0.2) {
        const ix = wl === 'W' ? 0.62 + aisle + 0.07 : W - 0.62 - aisle - 1.07;
        S.put(W >= 4.6 && !acc ? 'island.stools' : 'island', ix, y0 + 0.4, wl === 'W' ? 90 : 270, { pad: 0.05 });
      }
    }
    const other = run && run.wl === 'W' ? 'E' : 'W';
    if (ctx.openSide !== other) S.tryAlong(other, 'cupboard', [-0.5, 2.5], { front: 0.55 });
  },
  study(S, r, ctx) {
    const { W, H } = S.rc;
    const bw = ctx.doorSide === 'W' ? 'E' : 'W';
    S.tryAlong('N', 'desk', [bw === 'W' ? -0.3 : 0.3, 'c'], { gap: 0.1, zone: [0, 0, 0, 0.9] });
    S.tryAlong(bw, 'bookshelf', [2.4, 2.0], { front: 0.8 }); S.tryAlong(bw, 'bookshelf', [4.3], { front: 0.8 });
    if (W >= 3.6) S.put('armchair', bw === 'W' ? W - 1.1 : 0.25, Math.min(H - 2.4, 3.4), bw === 'W' ? 90 : 270, { pad: 0.05 });
    S.put('rug', Math.max(0.2, W / 2 - 1.0), 2.4, 0, { free: true, w: 2.0, d: 1.5 });
  },
  studio(S, r) {
    const { W, H } = S.rc;
    S.tryAlong('N', 'drawingtable', ['c', 0.5], { gap: 0.15, zone: [0, 0, 0, 0.6] });
    S.tryAlong('W', 'workbench', [2.4, 3.4], { front: 0.8 }) || S.tryAlong('E', 'workbench', [2.4], { front: 0.8 });
    S.tryAlong('E', 'shelves', [2.0, 4.0, 0.6], { front: 0.5 });
    S.put('easel', W / 2 - 0.35, H * 0.55, 20, { pad: 0.3 });
    S.put('stool', W / 2 + 0.6, H * 0.55 + 0.9, 0, {});
  },
  workshop(S, r, ctx) {
    const { W, H } = S.rc;
    S.tryAlong('W', 'workbench', [0.5, 1.5], { front: 0.9 }) || S.tryAlong('E', 'workbench', [0.5], { front: 0.9 });
    S.tryAlong('E', 'toolwall', [0.6, 3.2], { front: 0.6 });
    S.tryAlong('S', 'shelves', [0.3, -0.3], { front: 0.6 });
    S.put('table.dining4', (W - 1.3) / 2, Math.min(H - 3.6, 2.4), 0, { zone: [0, -0.5, 0, 0.5], pad: 0.3 });
    if (ctx.acc) placeTurn(S);
  },
  playroom(S, r) {
    const { W, H } = S.rc;
    S.put('playmat', (W - 2) / 2, Math.min(1.6, H - 2.2), 0, { free: true });
    S.tryAlong('W', 'toybox', [0.5, 1.6], {}); S.tryAlong('W', 'bookshelf', [2.4, 3.4], {});
    S.tryAlong('E', 'den', [-0.5, 3.0], { pad: 0.1 }) || S.put('den', W - 1.8, H - 2.6, 0, {});
    S.put('beanbag', W - 1.2, 0.6, 0, {}); S.put('beanbag', 0.4, H * 0.55, 0, {});
    S.tryAlong('N', 'desk.homework', [0.4], { gap: 0.1, zone: [0, 0, 0, 0.5] });
  },
  terrace(S, r) {
    const { W, H } = S.rc;
    // planters along the open side, a table, a lounger
    for (let x = 0.15; x + 1.8 <= W - 0.1; x += 2.1) S.put('planter', x, 0.05, 0, {});
    if (W >= 2.9) S.put('table.round', (W - 2.1) / 2, Math.min(H - 3.4, 1.4), 0, { pad: 0.2 }) || S.put('table.cafe', (W - 0.7) / 2, 1.2, 0, { pad: 0.2 });
    else S.put('table.cafe', (W - 0.7) / 2, 1.2, 0, { pad: 0.2 });
    if (H > 5.2) S.put('lounger', 0.3, H - 3.0, 0, { pad: 0.15 });
    S.put('plant', W - 0.7, H - 1.6, 0, {});
    if (W > 3.4) S.put('herbbed', W - 1.45, 0.9, 0, { pad: 0.1 });
  },
  deck(S, r) {
    const { W, H } = S.rc;
    for (let x = 0.4; x + 1.8 <= W - 0.3; x += 3.2) S.put('planter', x, 0.1, 0, {});
    for (let x = 2.0; x + 1.8 <= W - 1.5; x += 7.5) S.put('tree.small', x, Math.max(0.2, H / 2 - 0.9), 0, { free: true });
    for (let x = 5.0; x + 1.9 <= W - 1.5; x += 9) S.put('lounger', x, Math.max(0.8, H - 2.4), 0, {});
  },
  entry(S, r, ctx) {
    S.tryAlong('W', 'bootbench', [0.3, 'c'], {}) || S.tryAlong('E', 'bootbench', [0.3, 'c'], {});
    S.tryAlong('E', 'coats', [0.3, 'c', -0.3], {}) || S.tryAlong('W', 'coats', [-0.3], {});
    if (ctx.hh.children) S.tryAlong('E', 'pram', [-0.3, 1.5], {});
  },
  bath(S, r, ctx) {
    const { W, H } = S.rc, acc = ctx.acc;
    if (acc) {
      placeTurn(S);
      S.put('shower.level', W - 1.25, H - 1.25, 0, { free: true });
      S.tryAlong('W', 'wc', [H - 1.2, 'c'], { front: 0.6 });
      S.tryAlong('E', 'basin', [0.5, 1.2], { front: 0.6 }) || S.tryAlong('W', 'basin', [0.4], { front: 0.6 }) || S.tryAlong('N', 'basin', [0.3, -0.3], { front: 0.6 });
      return;
    }
    // bath along the far wall, shower in the corner, WC and basin on the cross walls
    S.put('bath', 0.02, H - 0.82, 90, {}) || S.put('bath', 0.02, H - 1.77, 0, {});
    if (W >= 2.75) S.put('shower', W - 0.92, H - 0.92, 0, {});
    S.tryAlong('W', 'wc', [0.9, 1.6, 'c'], { front: 0.55 }) || S.tryAlong('E', 'wc', [0.9, 'c'], { front: 0.55 });
    S.tryAlong('E', r.ensuite && H > 3.4 ? 'basin.double' : 'basin', [0.5, 1.4, 'c'], { front: 0.55 }) || S.tryAlong('W', 'basin', [2.0, 0.3], { front: 0.55 });
  },
  wc(S) {
    S.tryAlong('S', 'wc', ['c', 0.2], { front: 0.6 });
    S.tryAlong('W', 'basin', [0.4, 'c'], { front: 0.5 }) || S.tryAlong('E', 'basin', [0.4, 'c'], { front: 0.5 });
  },
  utility(S) {
    S.tryAlong('W', 'washer', [0.4], { front: 0.65 }); S.tryAlong('W', 'dryer', [1.05], { front: 0.65 });
    S.tryAlong('W', 'sink.utility', [1.7], { front: 0.6 });
    S.tryAlong('E', 'airer', [0.6, 'c'], {}) || S.tryAlong('S', 'airer', ['c'], {});
    S.tryAlong('E', 'cupboard', [-0.2, 2.6], { front: 0.55 });
  },
  pantry(S) {
    const { H } = S.rc;
    for (let y = 0.5; y + 1.8 <= H; y += 1.85) S.against('W', 'shelves', y, { front: 0.5 });
    S.tryAlong('S', 'cupboard', ['c', -0.1], { front: 0.5 });
  },
  storage(S, r) {
    const { W, H } = S.rc;
    if (r.role === 'cloaks' || r.role === 'coats') {
      S.tryAlong('W', 'coats', [0.3, 'c'], {}); S.tryAlong('W', 'bootbench', [1.7, 0.3], { front: 0.7 });
      if (W >= 2.9) { S.tryAlong('E', 'bike', [0.3, 'c', -0.3], { pad: 0.08, front: 0.3 }); if (H > 3.2) S.tryAlong('E', 'bike', [1.1], { pad: 0.08, front: 0.3 }); }
      return;
    }
    for (let y = 0.6; y + 1.8 <= H - 0.05; y += 1.85) S.against('W', 'shelves', y, { front: 0.5 });
    if (W >= 2.2) for (let y = 0.6; y + 1.8 <= H - 0.05; y += 1.85) S.against('E', 'shelves', y, { front: 0.5 });
    if (W >= 3.6) S.tryAlong('S', 'cupboard', ['c'], { front: 0.5 });
  },
  dressing(S) {
    const { W, H } = S.rc;
    for (let y = 0.3; y + 1.8 <= H - 0.05; y += 1.85) S.against('W', 'wardrobe', y, { front: 0.62 });
    if (W >= 2.6) for (let y = 0.3; y + 1.8 <= H - 0.05; y += 1.85) S.against('E', 'wardrobe', y, { front: 0.62 });
    else S.tryAlong('S', 'bench', ['c'], {});
  },
  laundry(S) { RULES.utility(S); },
  nook(S) {
    const { W } = S.rc;
    S.tryAlong('W', 'bookshelf', [-0.2, 1.0], { front: 0.8 });
    if (W > 2.3) S.put('armchair', W - 1.0, S.rc.H - 1.1, 110, { pad: 0.05 });
  },
  hall(S, r) {
    const { W, H } = S.rc;
    if (r.role === 'backhall') { S.tryAlong('W', 'coats', ['c', 0.4], {}); return; }
    // only against the corridor-side wall, and only shallow pieces, so the hall keeps its width
    if (H < 1.5) return;
    for (let x = 1.2, n = 0; x + 1.8 < W - 1.0 && n < 4; x += 5.4 + S.rnd() * 2) { if (S.against('S', n % 2 ? 'bench' : 'bookshelf', x, {})) n++; }
  },
};

// Rooms laid out by an archetype are not always window-side strips: a kitchen can be at the back of an open room, a
// hall can be a library. These rules look at which sides of the room are open, glazed or solid (ctx.sides) first.
const SIDES = ['N', 'E', 'S', 'W'];
const wallLen = (S, w) => (w === 'N' || w === 'S' ? S.rc.W : S.rc.H);
const solidWalls = (S, ctx) => SIDES.filter((w) => !ctx.sides.open.has(w) && !ctx.sides.glass.has(w)).sort((p, q) => (ctx.sides.doors.has(p) ? 1 : 0) - (ctx.sides.doors.has(q) ? 1 : 0) || wallLen(S, q) - wallLen(S, p));
const ARCH_RULES = {
  kitchen(S, r, ctx) {
    const { W, H } = S.rc, acc = ctx.acc, aisle = acc ? 1.3 : 1.1;
    if (r.t0 < 1e-6 && H > 6) return RULES.kitchen(S, r, ctx);
    // the run on the solid back wall, fridge at its end; the island in front of it with stools on the room side
    const walls = solidWalls(S, ctx).filter((w) => wallLen(S, w) >= 3.5);
    const wl = walls.includes('S') ? 'S' : walls[0];
    if (!wl) return RULES.kitchen(S, r, ctx);
    const L = wallLen(S, wl), across = wl === 'N' || wl === 'S' ? H : W;
    let done = null;
    for (const len of [Math.min(5.4, L - 2.2), 4.2, 3.6, 3.0, 2.4]) {
      if (len < 2.4 || done || 0.78 + len + 0.25 > L) continue;
      for (const s0 of [(L - len - 0.8) / 2, 0.4, L - len - 1.3, 0.15]) {
        if (s0 < 0.1) continue;
        if (!S.against(wl, 'fridge', s0, { front: 0.75, tag: 'fridge' })) continue;
        if (S.against(wl, 'counter', s0 + 0.78, { w: len, front: aisle })) { done = { s0: s0 + 0.78, len }; break; }
        S.items.pop(); S.solid.pop(); S.solid.pop();
      }
    }
    if (!done) return RULES.kitchen(S, r, ctx);
    S.against(wl, 'sink', done.s0 + 0.4, { free: true, tag: 'sink' });
    S.against(wl, 'dishwasher', done.s0 + 1.35, { free: true });
    S.against(wl, 'hob', done.s0 + Math.min(2.4, done.len - 0.8), { free: true, tag: 'hob' });
    if (across >= 0.62 + aisle + 1.5 + 0.9) {
      const isl = !acc ? 'island.stools' : 'island', d = FURNITURE[isl].d, off = 0.62 + aisle + 0.2, mid = done.s0 + (done.len - 2.2) / 2;
      if (wl === 'S') S.put(isl, mid, H - off - d, 0, { pad: 0.05 }); else if (wl === 'N') S.put(isl, mid, off, 180, { pad: 0.05 });
      else if (wl === 'W') S.put(isl, off, mid, 90, { pad: 0.05 }); else S.put(isl, W - off - d, mid, 270, { pad: 0.05 });
    }
    if (acc) placeTurn(S);
    const side = solidWalls(S, ctx).find((w) => w !== wl && wallLen(S, w) >= 2.4);
    if (side) S.tryAlong(side, 'cupboard', [0.5, 'c', -0.5], { front: 0.6 });
  },
  dressing(S, r, ctx) {
    const { W, H } = S.rc;
    for (const w of solidWalls(S, ctx).slice(0, W > 3.4 && H > 3.4 ? 3 : 2)) { const L = wallLen(S, w); for (let y = 0.3, n = 0; y + 1.8 <= L - 0.3 && n < 3; y += 1.85) if (S.against(w, 'wardrobe', y, { front: 0.62 })) n++; }
    if (W > 3.2 && H > 3.2) S.put('bench', (W - 1.6) / 2, (H - 0.45) / 2, 0, { pad: 0.3 });
  },
  wintergarden(S) {
    const { W, H } = S.rc;
    S.put('tree.small', 0.3, 0.3, 0, { free: true }); S.put('tree.small', W - 2.1, H - 2.1, 0, { free: true });
    S.put('armchair', W / 2 - 1.1, H / 2 - 0.4, 290, { pad: 0.05 }); S.put('armchair', W / 2 + 0.3, H / 2 - 0.4, 70, { pad: 0.05 });
    S.put('planter', W - 2.2, 0.25, 0, {}); S.put('planter', 0.3, H - 0.9, 0, {}); S.put('plant', W / 2 - 0.25, 0.3, 0, {});
  },
  nook(S, r, ctx) {
    const { W, H } = S.rc;
    const walls = solidWalls(S, ctx);
    if (walls[0]) S.tryAlong(walls[0], 'bookshelf', [0.4, 2.3, -0.4], { front: 0.7 });
    if (W * H > 14) { const w = walls.find((q) => q !== walls[0]) || 'S'; S.tryAlong(w, 'sofa.2', ['c', 0.5, -0.5], { front: 0.7 }); S.put('table.coffee', (W - 1.1) / 2, (H - 0.6) / 2, 0, { pad: 0.3 }); S.put('rug', (W - 2.4) / 2, (H - 1.7) / 2, 0, { free: true }); }
    S.put('armchair', W - 1.15, 0.35, 200, { pad: 0.05 }) || S.put('armchair', 0.3, 0.35, 160, { pad: 0.05 });
    S.put('plant', 0.25, 0.25, 0, {});
  },
  pantry(S, r, ctx) { for (const w of solidWalls(S, ctx).slice(0, 2)) { const L = wallLen(S, w); for (let y = 0.4, n = 0; y + 1.8 <= L - 0.2 && n < 3; y += 1.85) if (S.against(w, 'shelves', y, { front: 0.5 })) n++; } },
  storage(S, r, ctx) { if (/cloak|bike|coat/i.test(r.name)) return RULES.storage(S, { ...r, role: 'cloaks' }, ctx); ARCH_RULES.pantry(S, r, ctx); },
  hall(S, r, ctx) {
    const { W, H } = S.rc;
    if (/back hall|studio door/i.test(r.name)) { const w = solidWalls(S, ctx)[0] || 'W'; S.tryAlong(w, 'coats', [0.3, 'c'], {}); S.tryAlong(w, 'bootbench', [1.7, -0.3], { front: 0.6 }); return; }
    if (/library|gallery/i.test(r.name)) { const w = ctx.sides.open.has('S') || ctx.sides.doors.has('S') ? (W >= H ? 'N' : 'W') : W >= H ? 'S' : 'E'; const L = wallLen(S, w); for (let x = 0.6, n = 0; x + 1.8 < L - 0.4 && n < 7; x += 1.9) if (S.against(w, 'bookshelf', x, {})) n++; return; }
    if (Math.min(W, H) >= 2.2) { S.put('plant', 0.25, 0.25, 0, {}); S.tryAlong('S', 'bench', ['c', 0.5], {}); return; }
    RULES.hall(S, r, ctx);
  },
  playroom(S, r, ctx) { RULES.playroom(S, r, ctx); },
};

/** A 1.5 m wheelchair turning circle somewhere clear in the room (drawn dashed; the validator checks it). */
function placeTurn(S) {
  const { W, H } = S.rc;
  for (let y = H - 1.6; y >= 0.05; y -= 0.25) for (let x = (W - 1.5) / 2, k = 0; k < 12; k++, x = k % 2 ? (W - 1.5) / 2 + k * 0.15 : (W - 1.5) / 2 - k * 0.15) {
    if (S.clearAt(x, y, 1.5, 1.5, false)) { S.put('turn', x, y, 0, { free: true }); S.reserve(x, y, 1.5, 1.5); return true; }
  }
  return false;
}

/**
 * Furnish a home from layoutHome(). Returns { furniture: [toolkit f() items], notes: [{ text, at }], rects: Map room id -> rect }.
 */
export function furnishHome(home, rnd = Math.random) {
  const furniture = [], notes = [], rects = new Map(), byRoom = {};
  const hasDressing = home.rooms.some((r) => r.type === 'dressing');
  const facade = home.facade;
  for (const r of home.rooms) {
    const rc = roomRect(home.run, r);
    rects.set(r.id, rc);
    if (rc.W < 1.0 || rc.H < 1.0) continue;
    const doors = home.doors.filter((d) => d.a === r.id || d.b === r.id);
    // the open-plan side of a kitchen or dining room is a walking lane, not a wall
    const S = session(rc, doors, rnd, { doorClear: r.type === 'hall' ? 0.5 : 0.75 });
    const ctx = { acc: !!home.hh.accessible, hh: home.hh, hasDressing, openSide: null, doorSide: null };
    const idx = facade.indexOf(r.id);
    if (idx >= 0) {
      for (const [a, b] of home.opens) {
        const o = a === r.id ? b : b === r.id ? a : null;
        if (!o) continue;
        const oi = facade.indexOf(o);
        if (oi >= 0) ctx.openSide = oi > idx ? 'E' : 'W';
      }
    }
    // which half the hall door is in (so the bed goes on the other cross wall)
    const hd = doors.find((d) => d.a === 'hall' || d.b === 'hall');
    if (hd) ctx.doorSide = toFrame(rc.fr, hd.at)[0] < rc.W / 2 ? 'W' : 'E';
    const designed = home.archetype && home.archetype !== 'generic';
    if (designed) {
      // which sides of the room's rectangle are open to the next room, glazed to the loggia, or have a door
      const sideAt = (p) => { const [x, y] = toFrame(rc.fr, p); const d = [['N', y], ['S', rc.H - y], ['W', x], ['E', rc.W - x]].sort((p1, q1) => p1[1] - q1[1]); return d[0][0]; };
      const sides = { open: new Set(), glass: new Set(), doors: new Set() };
      for (const [a, b] of home.opens) { const o = a === r.id ? b : b === r.id ? a : null; if (!o) continue; const other = home.rooms.find((q) => q.id === o); const e = other && sharedEdges(r.poly, other.poly, 1e-5, 0.6).sort((p1, q1) => q1.len - p1.len)[0]; if (e) sides.open.add(sideAt([(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2])); }
      for (const d of doors) { const sd = sideAt(d.at); if (d.kind === 'glazed') sides.glass.add(sd); else if (d.kind === 'opening' && d.w >= 1.5) sides.open.add(sd); else sides.doors.add(sd); }
      if (r.t0 < 1e-6) sides.glass.add('N');
      ctx.sides = sides;
      if (sides.open.has('W')) ctx.openSide = 'W'; else if (sides.open.has('E')) ctx.openSide = 'E';
    }
    const rule = r.strip === 'deck' ? RULES.deck : (designed && ARCH_RULES[r.type]) || RULES[r.type];
    if (rule) rule(S, r, ctx);
    furniture.push(...S.items);
    byRoom[r.id] = S.items.map((it) => it.kind);
    if (r.strip === 'facade' && !r.note && rnd() < (designed ? 0.3 : 0.55)) {
      const c = captionFor(r.type, rnd);
      if (c) notes.push({ text: c, at: [rc.fr.o[0] + rc.fr.ex[0] * rc.W * 0.5 + rc.fr.ey[0] * rc.H * 0.82, rc.fr.o[1] + rc.fr.ex[1] * rc.W * 0.5 + rc.fr.ey[1] * rc.H * 0.82] });
    }
  }
  // which pieces stand in which room (the livability score's test for a room that is furnished for living in)
  home.furnByRoom = byRoom;
  return { furniture, notes, rects, byRoom };
}

// ---------------------------------------------------------------- shared rooms

const SHARED = {
  restaurant: (S) => grid(S, 'table.rest4', 2.9, 3.0, 1.0), dininghall: (S) => grid(S, 'table.long', 5.0, 3.4, 1.1), cafe: (S) => { S.tryAlong('S', 'bar.counter', [0.6, 'c'], { front: 1.0 }); grid(S, 'table.cafe', 2.2, 2.8, 1.0); },
  bar: (S) => { S.tryAlong('W', 'bar.counter', [0.8, 'c'], { front: 1.2 }); grid(S, 'table.rest2', 2.4, 2.8, 1.1); },
  sharedkitchen: (S) => { S.tryAlong('W', 'counter', [0.6], { w: 3.6, front: 1.1 }); S.tryAlong('W', 'range', [4.4], { front: 1.0 }); grid(S, 'table.dining8', 4.2, 3.6, 1.2, 3); },
  library: (S) => { walls(S, 'bookshelf'); grid(S, 'table.dining6', 4.2, 4.0, 1.4, 4); }, cowork: (S) => grid(S, 'desk', 2.6, 2.8, 1.0),
  lounge: (S) => { grid(S, 'sofa.corner', 5.2, 4.8, 1.0, 4); S.put('plant', 0.3, 0.3, 0, {}); }, gym: (S) => { grid(S, 'treadmill', 1.9, 3.4, 1.0, 6); S.tryAlong('S', 'weights', [0.8, 3.4], { front: 1.0 }); },
  makerspace: (S) => { walls(S, 'workbench', 0.9); grid(S, 'table.dining6', 4.5, 4.2, 1.6, 4); }, toollibrary: (S) => walls(S, 'shelves', 0.6), toylibrary: (S) => { walls(S, 'shelves', 0.6); S.put('playmat', 1.5, 1.5, 0, { free: true }); },
  classroom: (S) => grid(S, 'schooldesk', 2.0, 2.2, 1.2, 12), nursery: (S) => { S.put('playmat', 1.2, 1.2, 0, { free: true }); grid(S, 'cot', 1.6, 2.4, 1.2, 6); S.tryAlong('S', 'toybox', [0.6, 2.0], {}); },
  playground: (S) => { S.put('climber', 1.2, 1.2, 0, {}); S.put('sandpit', S.rc.W - 4.4, 1.2, 0, {}); S.put('trampoline', S.rc.W / 2 - 1.5, S.rc.H - 4.6, 0, {}); S.put('slide', 1.4, S.rc.H - 5, 0, {}); },
  cinema: (S) => { S.tryAlong('N', 'screen', ['c'], { gap: 0.3 }); S.put('seats', (S.rc.W - 5) / 2, Math.max(3.2, S.rc.H - 5.4), 0, {}); },
  music: (S) => { S.put('piano.grand', 1.0, 1.0, 0, {}); S.put('drums', S.rc.W - 2.8, S.rc.H - 2.8, 0, {}); }, rehearsal: (S) => { S.tryAlong('W', 'mirrorwall', [0.8], {}); S.tryAlong('E', 'barre', [0.8], {}); },
  spa: (S) => { S.put('pool', (S.rc.W - 8) / 2, 1.4, 0, {}) || S.put('hottub', 1.2, 1.2, 0, {}); S.put('hottub', S.rc.W - 3.6, S.rc.H - 3.6, 0, {}); S.tryAlong('S', 'lounger', [1.0, 2.2, 3.4], {}); },
  sauna: (S) => { S.tryAlong('W', 'sauna.bench', [0.4], {}); S.tryAlong('E', 'sauna.stove', [0.4], {}); }, clinic: (S) => { S.tryAlong('W', 'couch.exam', [1.0], { zone: [0, 0, 0.7, 0] }); S.tryAlong('N', 'desk', [-1.0], { gap: 0.2, zone: [0, 0, 0, 0.5] }); S.tryAlong('S', 'reception', ['c'], { front: 1.0 }); },
  care: (S) => { S.tryAlong('W', 'bed.double', [1.2], { zone: [0, -0.7, 0, 0.7] }); S.put('armchair', S.rc.W - 1.4, 0.6, 0, {}); },
  guestsuite: (S) => { S.tryAlong('W', 'bed.double', [1.4, 'c'], { zone: [0, -0.65, 0, 0.65] }); S.tryAlong('E', 'wardrobe', [-0.5, 'c'], { front: 0.65 }); S.tryAlong('N', 'desk', [-0.6], { gap: 0.1, zone: [0, 0, 0, 0.5] }); S.put('sofa.2', Math.max(0.4, S.rc.W / 2 - 0.8), S.rc.H - 1.6, 180, {}); },
  hallroom: (S) => { S.put('stage', (S.rc.W - 6) / 2, 0.6, 0, { free: true }); grid(S, 'seats', 6.0, 4.6, 5.2, 2); }, climbing: (S) => { S.tryAlong('W', 'climbing.wall', [0.8, 'c'], { front: 2.0 }); S.put('mat', 2.0, 2.0, 0, { free: true }); },
  growing: (S) => grid(S, 'herbbed.high', 2.2, 3.4, 1.0), shop: (S) => walls(S, 'shelves', 0.7), market: (S) => grid(S, 'market.stall', 4.4, 3.8, 1.5),
  bikestore: (S) => grid(S, 'bikerack', 3.2, 3.9, 0.8), store: (S) => walls(S, 'shelves', 0.6), wintergarden: (S) => { grid(S, 'tree.small', 5.5, 5.5, 2.0, 6, { free: true }); S.put('bench', 1.0, 1.0, 0, {}); S.put('fountain', (S.rc.W - 2) / 2, (S.rc.H - 2) / 2, 0, {}); },
  lobby: (S) => { S.tryAlong('W', 'mailboxes', [1.0, 'c'], {}); S.tryAlong('E', 'bench', [1.5, 'c'], {}); S.put('plant', 0.4, 0.4, 0, {}); },
  roofgarden: (S) => { grid(S, 'herbbed', 3.6, 4.6, 1.6, 8); S.put('pergola', Math.max(0.5, S.rc.W - 5), 1.0, 0, { free: true }); S.put('bench.park', 1.0, S.rc.H - 1.6, 0, {}); },
  skypark: (S) => { grid(S, 'tree.small', 5.0, 5.0, 1.6, 6, { free: true }); S.put('bench.park', 1.0, 1.0, 0, {}); S.put('table.round', Math.max(1, S.rc.W / 2 - 1), Math.max(1, S.rc.H / 2 - 1), 0, {}); },
  toilets: (S) => { S.tryAlong('W', 'wc.row', [0.2], { front: 0.9 }) || S.tryAlong('N', 'wc.row', [0.2], { front: 0.9 }); S.tryAlong('E', 'wc.accessible', [0.2, -0.2], {}) || S.tryAlong('S', 'wc.accessible', [-0.2, 0.2], {}); },
};
function grid(S, kind, dx, dy, margin, max = 40, o = {}) {
  const lib0 = FURNITURE[kind];
  if (!lib0) return;
  const lib = { w: o.w ?? lib0.w, d: o.d ?? lib0.d };
  const nx = Math.max(0, Math.floor((S.rc.W - 2 * margin - lib.w) / dx) + 1), ny = Math.max(0, Math.floor((S.rc.H - 2 * margin - lib.d) / dy) + 1);
  const x0 = (S.rc.W - ((nx - 1) * dx + lib.w)) / 2, y0 = (S.rc.H - ((ny - 1) * dy + lib.d)) / 2;
  let n = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (n >= max) return; if (S.put(kind, x0 + i * dx, y0 + j * dy, 0, { pad: 0.5, ...o })) n++; }
}
function walls(S, kind, front = 0.5) {
  const lib = FURNITURE[kind];
  for (const wl of ['W', 'E']) for (let y = 0.8; y + lib.w <= S.rc.H - 0.8; y += lib.w + 0.3) S.against(wl, kind, y, { front });
}
/** Furnish a shared room given its furnishing rectangle and door points. */
export function furnishShared(type, rc, doors, rnd) {
  const rule = SHARED[type];
  if (!rule || rc.W < 1.6 || rc.H < 1.6) return [];
  const S = session(rc, doors, rnd, { doorClear: 1.0 });
  rule(S);
  return S.items;
}
export { dist as _dist };

// ---------------------------------------------------------------- venues (phase H6): furnished so the room reads as what it is

/** The first kind the furniture library has (the toolkit may add symbols later: they are used when present, never required). */
const pick = (...kinds) => kinds.find((k) => FURNITURE[k]) || null;
const lbl = (s) => ({ label: s });
/**
 * n strips along the long side of the room: lanes, pistes, ranges, cages. len: the strip's length (m), w: its width, gap between.
 * kind: a library piece drawn at that size (free pieces need no clearance). Returns how many were placed.
 */
function strips(S, n, kind, len, w, gap, o = {}) {
  const long = S.rc.W >= S.rc.H, L = long ? S.rc.W : S.rc.H, Wd = long ? S.rc.H : S.rc.W;
  const ln = Math.min(len, L - 2.4), pitch = w + gap;
  const k = Math.max(0, Math.min(n, Math.floor((Wd - 1.6 + gap) / pitch)));
  const off = (Wd - (k * pitch - gap)) / 2, start = o.end === 'far' ? L - ln - 0.6 : 0.6;
  let placed = 0;
  for (let i = 0; i < k; i++) {
    const across = off + i * pitch;
    const lab = o.label ? `${o.label} ${i + 1}` : undefined;
    if (long ? S.put(kind, start, across, 0, { w: ln, d: w, free: true, label: lab }) : S.put(kind, across, start, 90, { w: ln, d: w, free: true, label: lab })) placed++;
  }
  return { placed, long, ln, start, k, off, pitch };
}
/** n courts (or rings, mats, stages) of cw x cd along the room, turned to fit. */
function courts(S, n, cw, cd, kind, label) {
  const long = S.rc.W >= S.rc.H, L = long ? S.rc.W : S.rc.H, Wd = long ? S.rc.H : S.rc.W;
  // a court's long side across the room if it fits, else along it
  let a = Math.max(cw, cd), b = Math.min(cw, cd), along = b, across = a;
  if (a > Wd - 0.8) { along = a; across = b; }
  if (across > Wd - 0.4) { const s = (Wd - 0.6) / across; across *= s; along *= s; }
  const k = Math.max(1, Math.min(n, Math.floor((L - 0.8) / (along + 0.8))));
  const x0 = (L - (k * along + (k - 1) * 0.8)) / 2, y0 = (Wd - across) / 2;
  for (let i = 0; i < k; i++) {
    const x = x0 + i * (along + 0.8), o = { w: long ? along : across, d: long ? across : along, free: true, label: k > 1 ? `${label} ${i + 1}` : label };
    if (long) S.put(kind, x, y0, 0, o); else S.put(kind, y0, x, 0, o);
  }
  return k;
}
/** A grid of n pieces, labelled. */
// at most 16 of a kind: the drawing reads with fewer, and every piece costs the validator's walk test
const many = (S, kind, n, dx, dy, margin = 1.0, o = {}) => grid(S, kind, dx, dy, Math.min(margin, Math.max(0.5, (S.rc.H - (o.d ?? FURNITURE[kind]?.d ?? 1)) / 2 - 0.05)), Math.min(16, n), o);
const along = (S, wall, kind, n, step, o = {}) => { let c = 0; for (let i = 0; i < 40 && c < n; i++) if (S.against(wall, kind, 0.6 + i * step, o)) c++; return c; };

const VENUE_RULES = {
  // ---- making
  'machine-shop': (S, c) => { along(S, 'N', pick('lathe', 'workbench'), Math.ceil(c / 3), 2.6, { label: 'Lathe', front: 0.9 }); many(S, pick('mill', 'tablesaw'), Math.ceil(c / 3), 2.8, 3.0, 1.4, lbl('Mill')); along(S, 'S', 'workbench', Math.ceil(c / 3), 2.6, { front: 0.9 }); S.tryAlong('W', 'toolwall', [0.6, 'c'], {}); },
  'fab-lab': (S) => { S.tryAlong('N', 'printer', [0.8], { label: 'Laser cutter', front: 1.0 }); S.tryAlong('N', 'printer', [3.0], { label: '3D printers', front: 1.0 }); S.tryAlong('N', pick('cnc', 'workbench'), [5.2], { label: 'CNC router', front: 1.0 }); many(S, 'table.dining6', 4, 3.6, 3.4, 1.6, lbl('Build table')); S.tryAlong('E', 'shelves', [0.6, 'c'], {}); },
  'robot-cell': (S, c) => { for (let i = 0; i < c; i++) { const x = 1.0 + i * 4.8; if (x + 4 > S.rc.W) break; S.put('guardrail', x, 1.0, 0, { w: 3.6 }); S.put(pick('robot.arm', 'robot'), x + 1.5, 2.2, 0, { label: 'Robot arm' }); S.put(pick('cnc', 'workbench'), x + 0.8, 3.6, 0, { label: 'CNC' }); } S.tryAlong('S', 'workbench', [0.8, 3.2], { front: 0.9 }); },
  foundry: (S, c) => { along(S, 'N', pick('furnace', 'kiln'), c, 2.4, { label: 'Furnace', front: 1.5 }); S.put('sandpit', S.rc.W / 2 - 1.5, S.rc.H / 2 - 1.2, 0, { label: 'Sand moulds' }); S.tryAlong('S', 'workbench', [0.8, 3.2], { label: 'Fettling', front: 0.9 }); },
  'glass-hot-shop': (S, c) => { S.tryAlong('N', pick('furnace', 'kiln'), [0.8], { label: 'Furnace', front: 1.5 }); S.tryAlong('N', pick('furnace', 'kiln'), [3.0], { label: 'Glory hole', front: 1.5 }); S.tryAlong('N', 'kiln', [5.2], { label: 'Annealer', front: 1.2 }); many(S, 'workbench', c, 3.4, 3.0, 1.6, lbl('Gaffer’s bench')); },
  pottery: (S, c) => { many(S, 'wheel', Math.ceil(c / 2), 1.8, 2.0, 1.2, lbl('Wheel')); S.tryAlong('S', 'workbench', [0.8, 3.0, 5.2], { front: 0.9 }); S.tryAlong('E', 'kiln', [0.8], { label: 'Kiln', front: 1.0 }); S.tryAlong('W', 'shelves', [0.8], { label: 'Drying' }); },
  woodshop: (S, c) => { S.put('tablesaw', S.rc.W / 2 - 0.6, S.rc.H / 2 - 0.6, 0, { label: 'Table saw', pad: 1.2 }); along(S, 'N', 'workbench', Math.ceil(c / 2), 2.6, { front: 0.9 }); along(S, 'S', 'workbench', Math.floor(c / 2), 2.6, { front: 0.9 }); S.tryAlong('W', 'lathe', [0.8], { label: 'Lathe', front: 0.9 }); S.tryAlong('E', 'toolwall', [0.6], {}); },
  'textile-loom': (S, c) => { many(S, 'loom', Math.ceil(c / 2), 2.2, 2.4, 1.0, lbl('Loom')); along(S, 'S', 'sewing', Math.floor(c / 2), 1.6, { front: 0.8 }); },
  'electronics-lab': (S, c) => { many(S, 'workbench', c, 2.6, 2.2, 1.0, lbl('Bench')); S.tryAlong('W', 'shelves', [0.8], { label: 'Parts' }); },
  'clock-repair': (S, c) => many(S, 'desk', c, 2.2, 2.4, 1.0, lbl('Bench')),
  'bike-workshop': (S, c) => { many(S, pick('bike.stand', 'bike'), c, 2.0, 3.0, 1.2, lbl('Stand')); S.tryAlong('N', 'toolwall', [0.6], {}); S.tryAlong('S', 'bikerack', [0.8], {}); },
  boatyard: (S, c) => { strips(S, c, 'path', 9, 3.0, 2.0, { label: 'Hull on the stocks' }); S.tryAlong('S', 'workbench', [0.8, 3.2], { front: 0.9 }); },
  'food-production': (S, c) => { for (let i = 0; i < c; i++) S.tryAlong('N', 'counter', [0.6 + i * 5.2], { w: 4.4, label: 'Production line', front: 1.2 }); S.tryAlong('S', 'oven.deck', [0.8], { front: 1.0 }); S.tryAlong('E', 'fridge', [0.6], {}); many(S, 'island', 2, 4, 3, 2.2, lbl('Packing')); },
  brewery: (S, c) => { many(S, pick('fermenter', 'raintank'), Math.max(3, Math.ceil(c / 2)), 2.4, 2.6, 1.2, lbl('Fermenter')); S.tryAlong('N', 'counter', [0.8], { label: 'Brewhouse', front: 1.0 }); },
  'print-shop': (S, c) => { many(S, pick('press', 'printer'), c, 2.6, 2.6, 1.2, lbl('Press')); S.tryAlong('S', 'drawingtable', [0.8, 3.0], {}); S.tryAlong('W', 'shelves', [0.8], { label: 'Type cases' }); },
  jewellery: (S, c) => many(S, 'desk', c, 2.2, 2.4, 1.0, lbl('Bench')),
  forge: (S, c) => { along(S, 'N', 'fireplace', c, 3.0, { label: 'Forge', front: 1.5 }); many(S, pick('anvil', 'stove'), c, 3.0, 3.0, 2.2, lbl('Anvil')); },
  'leather-upholstery': (S, c) => { many(S, 'workbench', c, 3.0, 2.4, 1.0, lbl('Bench')); S.tryAlong('S', 'sewing', [0.8], {}); },
  bookbinding: (S, c) => { many(S, 'drawingtable', c, 2.4, 2.4, 1.0, lbl('Bench')); S.tryAlong('N', pick('press', 'printer'), [0.8], { label: 'Press' }); },
  'stone-yard': (S, c) => many(S, pick('banker', 'workbench'), c, 3.2, 3.2, 1.4, lbl('Banker')),
  'drone-cage': (S, c) => { courts(S, c, 8, 6, 'court.multi', 'Flight cage'); },
  // ---- science
  'chem-lab': (S, c) => { many(S, pick('lab.bench', 'bench.lab', 'workbench'), Math.ceil(c / 2), 2.6, 2.4, 1.2, lbl('Lab bench')); S.tryAlong('N', pick('fumehood', 'fume.cupboard', 'cupboard'), [0.6, 2.2], { label: 'Fume cupboard', front: 1.0 }); S.tryAlong('W', 'sink', [0.8], { label: 'Eye wash' }); S.tryAlong('E', 'cupboard', [0.6], { label: 'Chemical store' }); },
  'bio-lab': (S, c) => { many(S, pick('lab.bench', 'bench.lab', 'workbench'), Math.ceil(c / 2), 2.6, 2.4, 1.2, lbl('Lab bench')); S.tryAlong('N', pick('fumehood', 'cupboard'), [0.6], { label: 'Safety cabinet', front: 1.0 }); S.tryAlong('E', 'fridge', [0.6], { label: 'Incubator' }); },
  'physics-lab': (S, c) => { many(S, pick('lab.bench', 'workbench'), Math.ceil(c / 2), 2.6, 2.4, 1.2, lbl('Optics bench')); S.tryAlong('W', 'shelves', [0.8], {}); },
  'materials-lab': (S, c) => { along(S, 'N', pick('press', 'printer'), c, 2.6, { label: 'Test rig', front: 1.0 }); many(S, 'workbench', 3, 3.0, 2.6, 1.6, lbl('Bench')); },
  hydroponics: (S, c) => many(S, 'herbbed.high', c, 1.8, 3.4, 1.0, lbl('Rack')),
  microscopy: (S, c) => many(S, 'desk', c, 2.0, 2.4, 1.0, lbl('Microscope')),
  'radio-room': (S, c) => many(S, 'desk', c, 2.0, 2.4, 1.0, lbl('Radio desk')),
  'planetarium-small': (S) => { const d = Math.min(S.rc.W, S.rc.H) - 1.2; S.put(pick('dome', 'trampoline'), (S.rc.W - d) / 2, (S.rc.H - d) / 2, 0, { w: d, d, free: true, label: 'Dome' }); },
  'aquarium-lab': (S, c) => { many(S, 'pool', c, 2.6, 2.0, 1.0, { w: 1.8, d: 0.9, label: 'Tank' }); S.tryAlong('S', 'workbench', [0.8], {}); },
  // ---- play and sport
  bowling: (S, c) => { const r = strips(S, c, pick('bowling.lane', 'lane.bowling', 'path'), 23.0, 1.6, 0.3, { label: 'Lane' }); const n = r.k; for (let i = 0; i < Math.ceil(n / 2); i++) { const across = r.off + i * 2 * r.pitch; if (r.long) S.put('bench', r.start + 0.2, across, 270, { free: true }); } S.tryAlong(r.long ? 'E' : 'S', 'counter', ['c'], { label: 'Shoes and balls' }); },
  squash: (S, c) => courts(S, c, 6.4, 9.75, pick('court.squash', 'court.multi'), 'Court'),
  padel: (S, c) => courts(S, c, 10, 20, pick('court.padel', 'court.multi'), 'Court'),
  badminton: (S, c) => courts(S, c, 6.1, 13.4, pick('court.badminton', 'court.multi'), 'Court'),
  'table-tennis': (S, c) => many(S, 'pingpong', c, 5.0, 7.0, 2.0, lbl('Table')),
  bouldering: (S) => { along(S, 'N', 'climbing.wall', 6, 6.2, {}); S.put('mat', 0.8, 1.4, 0, { w: Math.max(2, S.rc.W - 1.6), d: 2.4, free: true, label: 'Crash mats' }); S.tryAlong('S', 'bench', [0.8, 'c'], {}); },
  'golf-sims': (S, c) => { for (let i = 0; i < c; i++) { const x = 0.6 + i * 5.2; if (x + 4.5 > S.rc.W) break; S.put('screen', x + 0.25, 0.3, 0, { label: 'Bay' }); S.put('mat', x + 1.5, 3.0, 0, { w: 1.5, d: 1.5, free: true }); } S.tryAlong('S', 'sofa.3', [0.8], {}); },
  archery: (S, c) => { strips(S, c, 'path', 22, 1.6, 0.6, { label: 'Lane' }); },
  trampoline: (S, c) => many(S, 'trampoline', c, 4.0, 4.0, 1.2, {}),
  esports: (S, c) => many(S, 'desk', c, 1.8, 2.4, 1.0, lbl('Station')),
  billiards: (S, c) => many(S, 'pooltable', c, 4.6, 5.6, 1.6, lbl('Table')),
  'skate-bowl': (S, c) => courts(S, c, 16, 12, pick('skate.bowl', 'court.multi'), 'Bowl'),
  dojo: (S, c) => courts(S, c, 14, 14, pick('mat.dojo', 'mat'), 'Tatami'),
  boxing: (S, c) => { courts(S, c, 6.1, 6.1, pick('ring.boxing', 'court.multi'), 'Ring'); S.tryAlong('S', 'gym.rack', [0.8], {}); S.tryAlong('S', 'weights', [3.4], {}); },
  fencing: (S, c) => strips(S, c, 'path', 14, 2.0, 1.2, { label: 'Piste' }),
  'dance-studio': (S) => { along(S, 'N', 'mirrorwall', 6, 4.2, {}); along(S, 'S', 'barre', 6, 3.4, {}); S.put('mat', 1.2, 1.4, 0, { w: Math.max(2, S.rc.W - 2.4), d: Math.max(1.5, S.rc.H - 3.2), free: true, label: 'Sprung floor' }); },
  'roller-rink': (S) => { S.put('mat', 1.0, 1.0, 0, { w: S.rc.W - 2, d: S.rc.H - 2, free: true, label: 'Rink' }); },
  'batting-cages': (S, c) => strips(S, c, 'path', 20, 3.6, 0.6, { label: 'Net' }),
  circus: (S) => { S.put('mat', 1.2, 1.2, 0, { w: Math.max(2, S.rc.W / 2), d: Math.max(2, S.rc.H - 3), free: true, label: 'Aerial rig' }); S.put('trampoline', S.rc.W - 4.2, 1.2, 0, {}); },
  'mini-golf': (S, c) => { many(S, 'path', Math.ceil(c / 2), 7.0, 3.2, 1.0, { w: 6.0, d: 1.2, free: true, label: 'Hole' }); },
  'escape-rooms': (S, c) => { for (let i = 1; i < c; i++) S.put('cubicle.partition', (S.rc.W * i) / c, 0.2, 90, { w: S.rc.H - 2, free: true }); many(S, 'set.table', c, S.rc.W / c, 4, 1.4, lbl('Room')); },
  'vr-arena': (S) => courts(S, 1, 8, 8, 'mat', 'VR floor'),
  'board-games': (S, c) => { many(S, 'table.dining4', c, 2.6, 2.8, 1.0, {}); S.tryAlong('N', 'shelves', [0.8, 3.0], { label: 'Games' }); },
  'model-railway': (S, c) => many(S, 'table.long', c, 5.0, 4.0, 1.4, lbl('Layout')),
  'spin-studio': (S, c) => many(S, 'gym.bike', c, 1.4, 1.9, 1.0, {}),
  'learner-pool': (S) => { S.put('pool', 1.0, 1.2, 0, { w: Math.min(12, S.rc.W - 2.5), d: Math.min(7, S.rc.H - 3), label: 'Learner pool' }); },
  // ---- arts
  'recording-studio': (S) => { S.tryAlong('N', pick('mixing.desk', 'desk'), [0.8], { label: 'Control room' }); S.put('drums', S.rc.W - 3, 1.0, 0, {}); S.put('piano.upright', S.rc.W - 3.2, S.rc.H - 2.4, 180, {}); },
  'band-rooms': (S, c) => { for (let i = 0; i < c; i++) S.put('drums', 0.8 + i * (S.rc.W / c), 0.8, 0, { label: `Room ${i + 1}` }); },
  'practice-rooms': (S, c) => many(S, 'piano.upright', c, 3.0, 3.0, 1.0, lbl('Room')),
  'black-box': (S) => { S.put('stage', 1.0, 1.0, 0, { w: Math.min(10, S.rc.W - 2), d: Math.min(8, S.rc.H / 2), label: 'Stage' }); S.put('seats.bank', 1.0, S.rc.H - Math.min(6, S.rc.H / 2.5) - 0.8, 0, { w: Math.min(10, S.rc.W - 2), d: Math.min(6, S.rc.H / 2.5), free: true }); },
  cinema: (S) => { S.tryAlong('N', 'screen', ['c'], { gap: 0.3, w: Math.min(8, S.rc.W - 2) }); S.put('seats', 1.0, Math.max(2.8, S.rc.H * 0.35), 0, { w: S.rc.W - 2, d: Math.max(2, S.rc.H * 0.55), free: true }); },
  darkroom: (S, c) => { along(S, 'N', pick('enlarger', 'desk'), c, 2.0, { label: 'Enlarger' }); S.tryAlong('S', 'counter', [0.8], { label: 'Wet bench' }); },
  gallery: (S) => { for (let x = 3; x < S.rc.W - 3; x += 6) S.put('set.flat', x, S.rc.H / 2 - 0.15, 0, { free: true, label: 'Hanging wall' }); S.put('bench', S.rc.W / 2 - 0.8, S.rc.H - 2.4, 0, {}); },
  'film-stage': (S) => { S.put('stage', 1.0, 1.0, 0, { w: Math.min(12, S.rc.W - 2), d: Math.min(10, S.rc.H - 2.5), label: 'Sound stage' }); S.put('set.flat', 1.4, 1.2, 0, { free: true }); S.put('set.door', 4.0, 1.2, 0, { free: true }); },
  'painting-studio': (S, c) => many(S, 'easel', c, 1.8, 2.0, 1.0, {}),
  'puppet-theatre': (S) => { S.put('stage', S.rc.W / 2 - 2, 0.8, 0, { w: 4, d: 2.4, label: 'Puppet booth' }); S.put('seats', 1.0, 4.0, 0, { w: S.rc.W - 2, d: Math.max(2, S.rc.H - 5.5), free: true }); },
  'choir-room': (S) => { S.put('piano.grand', 1.0, 1.0, 0, {}); S.put('seats', 3.2, 1.2, 0, { w: Math.max(3, S.rc.W - 4.4), d: Math.max(2, S.rc.H - 2.6), free: true }); },
  'podcast-booths': (S, c) => many(S, pick('booth', 'desk'), c, 2.6, 2.8, 1.0, lbl('Booth')),
  karaoke: (S, c) => { for (let i = 0; i < c; i++) { const x = 0.6 + i * (S.rc.W / c); S.put('sofa.corner', x, 0.8, 0, { label: `Room ${i + 1}` }); } },
  'drama-studio': (S) => { S.put('mat', 1.0, 1.0, 0, { w: S.rc.W - 2, d: Math.max(2, S.rc.H - 3.4), free: true, label: 'Floor' }); S.tryAlong('S', 'costume.rail', [0.8, 3.0], {}); },
  // ---- food and social
  'test-kitchen': (S, c) => { for (let i = 0; i < Math.ceil(c / 2); i++) S.tryAlong('N', 'counter', [0.6 + i * 3.0], { label: 'Station', front: 1.1 }); S.tryAlong('S', 'range', [0.8, 2.4], { front: 1.0 }); S.tryAlong('E', 'fridge', [0.6], {}); many(S, 'island', 2, 4.0, 3.2, 2.4, {}); },
  'supper-club': (S, c) => { S.tryAlong('N', 'kitchen.pass', [0.8], { front: 1.2 }); many(S, 'table.long', Math.ceil(c / 10), 4.6, 3.4, 1.4, {}); },
  'tea-house': (S, c) => { S.tryAlong('N', 'counter', [0.8], { label: 'Tea bar' }); many(S, 'table.round', Math.ceil(c / 4), 3.0, 3.0, 1.2, {}); },
  'bakery-school': (S, c) => { S.tryAlong('N', 'oven.deck', [0.8, 3.0], { front: 1.2 }); many(S, 'workbench', Math.ceil(c / 2), 3.0, 2.6, 1.4, lbl('Bench')); },
  'wine-cellar': (S, c) => { along(S, 'N', 'shelves', 4, 2.1, { label: 'Racks' }); many(S, 'table.round', Math.ceil(c / 6), 3.0, 3.0, 2.2, {}); },
  roastery: (S, c) => { along(S, 'N', pick('roaster', 'kiln'), c, 2.4, { label: 'Roaster', front: 1.0 }); S.tryAlong('S', 'bar.counter', [0.8], { label: 'Cupping' }); },
  'ferment-kitchen': (S, c) => { along(S, 'N', 'counter', Math.ceil(c / 2), 3.0, { front: 1.0 }); along(S, 'S', 'shelves', 3, 2.2, { label: 'Crocks' }); },
  // ---- quiet and care
  'reading-room': (S, c) => { walls(S, 'bookshelf'); many(S, 'table.dining6', Math.ceil(c / 6), 3.6, 3.4, 1.4, {}); S.tryAlong('S', 'armchair', [1.0, 2.2], {}); },
  'writing-room': (S, c) => many(S, 'desk', c, 2.0, 2.4, 1.0, lbl('Carrel')),
  sauna: (S, c) => { const n = Math.max(1, Math.ceil(c / 12)); for (let i = 0; i < n; i++) { S.tryAlong('N', 'sauna.tier', [0.6 + i * 4.2], { label: i ? undefined : 'Sauna' }); S.tryAlong('N', 'sauna.stove', [3.2 + i * 4.2], {}); } S.tryAlong('E', 'plunge', [0.8], { label: 'Cold plunge' }); S.tryAlong('W', 'shower', [0.6, 1.8], {}); many(S, 'lounger', Math.ceil(c / 3), 1.3, 2.6, 1.2, {}); },
  'float-rooms': (S, c) => many(S, 'pool', c, 3.6, 3.4, 1.0, { w: 2.4, d: 1.5, label: 'Float tank' }),
  chapel: (S) => { S.put('seats', 1.2, 2.2, 0, { w: Math.max(3, S.rc.W - 2.4), d: Math.max(2, S.rc.H - 3.4), free: true }); S.tryAlong('N', 'plant', [0.6], {}); },
  'listening-room': (S) => { S.tryAlong('N', pick('speaker', 'stove'), [0.8, -0.8], { label: 'Speaker' }); S.put('sofa.3', S.rc.W / 2 - 1.1, S.rc.H / 2, 0, {}); S.put('armchair', S.rc.W / 2 - 2.4, S.rc.H / 2 + 0.2, 0, {}); },
  hammam: (S, c) => { S.put('hottub', 1.2, 1.2, 0, { label: 'Warm pool' }); along(S, 'N', 'sauna.bench', 3, 2.8, {}); many(S, 'massage', Math.ceil(c / 3), 1.6, 2.6, 1.4, { label: 'Scrub table' }); },
  'bath-house': (S) => { S.put('pool', (S.rc.W - 8) / 2, 1.4, 0, {}); S.tryAlong('S', 'lounger', [1.0, 2.2, 3.4], {}); S.put('hottub', S.rc.W - 3.4, S.rc.H - 3.4, 0, {}); },
  'nap-room': (S, c) => many(S, 'bed.single', c, 1.6, 2.8, 1.0, lbl('Pod')),
  // ---- growing
  'mushroom-room': (S, c) => many(S, 'shelves', c, 2.4, 1.6, 1.0, lbl('Rack')),
  'seed-library': (S, c) => { along(S, 'N', 'cupboard', Math.ceil(c / 2), 1.5, { label: 'Cabinet' }); many(S, 'table.dining6', 1, 3, 3, 2, {}); },
  aquaponics: (S, c) => { many(S, 'pool', c, 3.0, 4.0, 1.0, { w: 1.8, d: 1.2, label: 'Fish tank' }); },
  'potting-shed': (S, c) => { along(S, 'N', 'workbench', c, 2.6, { front: 0.9 }); S.tryAlong('S', 'shelves', [0.8], {}); },
  'winter-garden': (S, c) => grid(S, 'herbbed', 2.4, 3.6, 1.4, c),
};
const FAMILY_RULES = { making: (S) => walls(S, 'workbench', 0.9), science: (S) => grid(S, 'workbench', 2.6, 2.4, 1.2, 12), play: (S) => grid(S, 'mat', 2.4, 3.0, 1.0, 12, { free: true }), arts: (S) => grid(S, 'easel', 1.8, 2.0, 1.0, 12),
  food: (S) => { S.tryAlong('N', 'counter', [0.6], { front: 1.0 }); grid(S, 'table.dining6', 3.6, 3.4, 1.4, 6); }, quiet: (S) => grid(S, 'armchair', 2.4, 2.4, 1.0, 12), nature: (S) => grid(S, 'herbbed.high', 2.2, 3.4, 1.0) };
/** City-model venues: the toolkit's own shared-room rules, by room type. */
const DEMAND_RULES = { grocery: (S) => { walls(S, 'shelves', 0.7); S.tryAlong('S', 'reception', ['c'], { label: 'Till', front: 1.0 }); grid(S, 'market.stall', 4.4, 3.8, 1.6, 6); } };

/** Furnish a venue room (sp: { basis, venue, capacity, type }). Unknown venues fall back to their family's rule, then the room type's. */
export function furnishVenue(sp, rc0, doors, rnd) {
  if (rc0.W < 1.6 || rc0.H < 1.6) return [];
  // the rules lay lanes, courts and rows along the room's long side as x: a deep, narrow room is turned a quarter first
  let rc = rc0;
  if (rc0.H > rc0.W * 1.15) {
    const { o, ex, ey } = rc0.fr;
    const fr = { o: [o[0] + ex[0] * rc0.W, o[1] + ex[1] * rc0.W], ex: ey, ey: [-ex[0], -ex[1]] };
    rc = { fr, W: rc0.H, H: rc0.W, m: [fr.ex[0], fr.ex[1], fr.ey[0], fr.ey[1], fr.o[0], fr.o[1]] };
  }
  const S = session(rc, doors, rnd, { doorClear: 1.0 });
  try {
    if (sp.basis === 'abundance') {
      const rule = VENUE_RULES[sp.venue];
      const fam = sp.venue && VENUE_BY_ID[sp.venue] ? VENUE_BY_ID[sp.venue].family : null;
      if (rule) rule(S, sp.capacity || 1); else if (fam && FAMILY_RULES[fam]) FAMILY_RULES[fam](S); else if (SHARED[sp.type]) SHARED[sp.type](S);
    } else if (DEMAND_RULES[sp.venue]) DEMAND_RULES[sp.venue](S);
    else if (SHARED[sp.type]) SHARED[sp.type](S);
  } catch { /* a rule that meets a room it cannot read leaves it as far as it got */ }
  // a label once per kind of thing, and only on a piece deep enough to carry it (a counter against a wall is not)
  const seen = new Set();
  for (const it of S.items) {
    if (!it.label) continue;
    const lib = FURNITURE[it.kind] || { w: 1, d: 1 };
    if (Math.min(it.w ?? lib.w, it.d ?? lib.d) < 0.95 || seen.has(it.label)) delete it.label; else seen.add(it.label);
  }
  return S.items;
}
