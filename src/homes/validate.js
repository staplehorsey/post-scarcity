// Reference Homes: the validator. validateBuilding(b) -> { errors, warnings, metrics }.
// Every message is { rule, where, msg }. Rules, thresholds and their sources are documented in SCHEMA.md.
import {
  polyArea, bbox, centroid, pointInPoly, fastIn, polysOverlap, polyInside, areaOutside, overlapArea, sharedEdges, segDist, dist, round, rect, polyT, applyT,
} from './geom.js';
import { resolveBuilding, resolveUnit, PRIVATE_TARGET, COMMONS_TARGET, TYPES, LIFT_CARS } from './schema.js';
import { unitTravel, walkLevel, sightContext, castSight, sunStudy, occupancyOf, stairLength } from './analysis.js';

export const RULES = {
  privateTol: 0.01, commonsTol: 0.02,
  daylightFactor: 2.5, clearHeightDefault: 3.0, litDistance: 6.0,
  doorMin: 0.75, entryDoorMin: 0.9, accessibleDoorMin: 0.9, turn: 1.5,
  storageShare: 0.08, triangle: [4.0, 7.9],
  maxTravel: 45, maxDoorsPerLanding: 8,
  householdsPerLift: 60, twoLiftsFromDwellings: 30, twoLiftsAboveHeight: 18, storeysPerExtraLift: 20,
  bedAccess: 0.6, gridStep: 0.3,
  // ---- phase H4a (sources in SCHEMA.md)
  homeTravel: 9, homeTravelCap: 38, totalTravel: 76, corridorWarn: 30, deadEndWarn: 7.5, deadEnd: 15, singleStairHeight: 11,
  stairSeparation: 1 / 3, exitSeparation: 1 / 3, twoExitsAbove: 49, threeExitsAbove: 500, fourExitsAbove: 1000, exitWidthPerPerson: 0.0051, exitDoorMin: 0.813, commonPath: 23,
  guardHeight: 1.1, walk: 0.75, walkAccessible: 0.9, chairPull: 0.45, bedAccessAccessible: 0.75, aisle: 1.0, aisleAccessible: 1.2,
  roomMinWidth: 2.4, roomMaxRatio: 2.5, stairRise: [0.15, 0.22], stairGoing: 0.22, stairWidth: 0.8, stairHeadroom: 2.0,
  corridorWidth: 1.2, partJoin: 1.2, peoplePerWc: 75, landingDaylight: 12, destination: 60, seatSpacing: 30, rampMax: 12, liftCarMin: [1.1, 1.4],
  sunShade: 0.5, coveredShare: 0.5, worktop: [[2, 4.33], [4, 4.73], [5, 5.63], [8, 6.73]],
};

const dirKey = (n) => Math.round(((Math.atan2(n[1], n[0]) * 180) / Math.PI + 360) / 45) % 8;

/** Windows of a resolved unit, including glazed doors that open to an outdoor room. */
export function unitWindows(u) {
  const out = u.windows.map((w) => ({ ...w }));
  for (const d of u.doors) {
    if (!d.glazed) continue;
    const ra = u.roomById.get(d.a), rb = d.b === 'out' ? null : u.roomById.get(d.b);
    const indoor = ra && !ra.outdoor ? ra : rb && !rb.outdoor ? rb : null;
    const other = indoor === ra ? rb : ra;
    if (!indoor || (other && !other.outdoor)) continue;
    let n = [-d.dir[1], d.dir[0]];
    if (pointInPoly([d.c[0] + n[0] * 0.1, d.c[1] + n[1] * 0.1], indoor.poly, { strict: true, tol: 1e-6 })) n = [-n[0], -n[1]];
    out.push({ room: indoor.id, kind: 'door', w: d.w, p1: d.p1, p2: d.p2, c: d.c, dir: d.dir, n, lv: d.lv ?? indoor.lv ?? 0 });
  }
  return out;
}

function zonesOf(u) {
  const parent = new Map(u.rooms.map((r) => [r.id, r.id]));
  const find = (x) => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x)));
  const join = (a, b) => { if (parent.has(a) && parent.has(b)) parent.set(find(a), find(b)); };
  for (const [a, b] of u.opens) join(a, b);
  for (const d of u.doors) if (d.kind === 'opening' && d.w >= 1.8 && d.b !== 'out') join(d.a, d.b);
  return (id) => find(id);
}

function cellsIn(poly, step) {
  const b = bbox(poly), out = [];
  for (let y = b.y0 + step / 2; y < b.y1; y += step) for (let x = b.x0 + step / 2; x < b.x1; x += step) if (fastIn([x, y], poly)) out.push([x, y]);
  return out;
}

function doorSwingPoly(d) {
  if (!['hinged', 'double'].includes(d.kind)) return null;
  const h = d.hinge === 'end' ? d.p2 : d.p1, o = d.hinge === 'end' ? d.p1 : d.p2;
  const w = d.kind === 'double' ? d.w / 2 : d.w;
  const u = [(o[0] - h[0]) / d.w, (o[1] - h[1]) / d.w];
  const pts = [h];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push([h[0] + (u[0] * Math.cos(a) + d.n[0] * Math.sin(a)) * w, h[1] + (u[1] * Math.cos(a) + d.n[1] * Math.sin(a)) * w]); }
  return pts;
}

const circleClear = (c, r, poly) => {
  // true when the circle does not reach into poly
  if (pointInPoly(c, poly, { strict: true })) return false;
  for (let i = 0; i < poly.length; i++) if (segDist(c, poly[i], poly[(i + 1) % poly.length]) < r - 0.01) return false;
  return true;
};
const circleInside = (c, r, poly) => {
  if (!pointInPoly(c, poly)) return false;
  for (let i = 0; i < poly.length; i++) if (segDist(c, poly[i], poly[(i + 1) % poly.length]) < r - 0.03) return false;
  return true;
};
const isSolid = (it) => !it.lib.free && !it.lib.on && it.kind !== 'turn';
const names = (list, n = 4) => (list.length > n ? `${list.slice(0, n).join(', ')} and ${list.length - n} more` : list.join(', '));

/** A clear zone beside a piece of furniture, in its own frame (x along the back, y out from the wall side). */
function zoneClear(it, zr, polys, solid, skip = () => false) {
  const zp = polyT(it.m, zr);
  const pts = [...zp, centroid(zp)];
  if (!pts.every((p) => polys.some((q) => pointInPoly(p, q, { tol: 0.04 })))) return false;
  return !solid.some((o) => o !== it && !skip(o) && polysOverlap(zp, o.poly, 0.04));
}

/** Validate one unit type on its own. `u` may be an authored unit or a resolved one. */
export function validateUnit(u0, opts = {}) {
  const u = u0.roomById ? u0 : resolveUnit(u0);
  const errors = [...u.issues.map((i) => ({ ...i }))], warnings = [];
  const where = `unit ${u.id}`;
  const E = (rule, msg, w = where) => errors.push({ rule, where: w, msg });
  const W = (rule, msg, w = where) => warnings.push({ rule, where: w, msg });
  const minOutdoor = opts.minOutdoorDepth ?? 2.4;
  const clear = u.clearHeight ?? opts.clearHeight ?? RULES.clearHeightDefault;
  const indoor = u.rooms.filter((r) => !r.outdoor && !r.void);
  const metrics = { id: u.id, privateArea: u.privateArea, outdoorArea: u.outdoorArea, levels: u.nLevels };
  const multi = u.nLevels > 1;
  const lvName = (k) => (multi ? ` (level ${k})` : '');

  // ---- area: 418.06 m2 per household, +/- 1%
  const target = PRIVATE_TARGET * u.households;
  const dev = (u.privateArea - target) / target;
  metrics.privateDeviation = dev;
  if (Math.abs(dev) > RULES.privateTol + 1e-9) E('private-area', `private area is ${round(u.privateArea)} m2; the rule is ${round(target)} m2 +/- 1% (${dev > 0 ? '+' : ''}${round(dev * 100, 2)}%)`);

  // ---- rooms inside the outline, no overlaps, no gaps (level by level)
  let gap = 0;
  for (const part of u.parts) {
    for (const r of part.rooms) if (!polyInside(r.poly, part.outline)) E('room-outside', `room ${r.id} reaches outside the unit outline${lvName(part.lv)} by ${round(areaOutside(r.poly, [part.outline]), 2)} m2`);
    for (let i = 0; i < part.rooms.length; i++) for (let j = i + 1; j < part.rooms.length; j++) {
      if (polysOverlap(part.rooms[i].poly, part.rooms[j].poly)) E('room-overlap', `rooms ${part.rooms[i].id} and ${part.rooms[j].id} overlap by ${round(overlapArea(part.rooms[i].poly, part.rooms[j].poly), 2)} m2`);
    }
    gap += polyArea(part.outline) - part.rooms.reduce((s, r) => s + r.area, 0);
  }
  metrics.unassigned = gap;
  if (gap > 0.5) W('unit-gap', `${round(gap)} m2 of the outline belongs to no room`);

  // ---- windows and daylight
  const wins = unitWindows(u);
  const zone = zonesOf(u);
  for (const w of wins) {
    const part = u.parts[w.lv ?? 0];
    const probe = [w.c[0] + w.n[0] * 0.25, w.c[1] + w.n[1] * 0.25];
    if (!pointInPoly(probe, part.outline, { strict: true })) { w.exterior = true; continue; }
    const beyond = part.rooms.find((r) => r.id !== w.room && pointInPoly(probe, r.poly, { strict: true }));
    if (beyond && (beyond.outdoor || beyond.void)) w.exterior = beyond.outdoor ? true : wins.some((x) => x.room === beyond.id && x !== w);
    else if (beyond && beyond.type === 'wintergarden' && wins.some((x) => x.room === beyond.id && x !== w)) { w.exterior = true; w.borrowed = true; }
    else w.exterior = false;
    if (!w.exterior) E('window-interior', `window in ${w.room} faces ${beyond ? 'room ' + beyond.id : 'a gap'}, not the outside`);
  }
  const ext = wins.filter((w) => w.exterior);
  const byRoom = new Map(), byZone = new Map();
  for (const w of ext) {
    (byRoom.get(w.room) || byRoom.set(w.room, []).get(w.room)).push(w);
    const z = zone(w.room);
    (byZone.get(z) || byZone.set(z, []).get(z)).push(w);
  }
  const sides = (list) => new Set((list || []).map((w) => dirKey(w.n))).size;
  metrics.dualAspect = [], metrics.borrowedLight = [], metrics.noWindow = [];
  for (const r of indoor) {
    const own = byRoom.get(r.id) || [], zw = byZone.get(zone(r.id)) || [];
    if (sides(own) >= 2) metrics.dualAspect.push(r.id);
    if (!r.habitable) continue;
    if (!own.length && zw.length) metrics.borrowedLight.push(r.id);
    if (!zw.length) { metrics.noWindow.push(r.id); E('no-window', `habitable room ${r.id} (${r.name}) has no window to the outside`); }
  }
  const livingRooms = indoor.filter((r) => r.type === 'living');
  for (const r of livingRooms) if (sides(byZone.get(zone(r.id))) < 2) W('living-one-side', `main living space ${r.id} has light from one side only (A Pattern Language 159 asks for two)`);
  if (sides(ext) < 2) W('cross-ventilation', 'windows face one way only, so the dwelling cannot cross-ventilate');
  // depth and the 6 m share
  const limit = RULES.daylightFactor * clear, step = RULES.gridStep;
  let lit = 0, all = 0;
  metrics.depth = {};
  for (const r of indoor) {
    const cells = cellsIn(r.poly, step);
    const zw = (byZone.get(zone(r.id)) || []).filter((w) => (w.lv ?? 0) === r.lv);
    const lvExt = ext.filter((w) => (w.lv ?? 0) === r.lv);
    let maxD = 0;
    for (const c of cells) {
      let dAny = Infinity;
      for (const w of lvExt) { const d = segDist(c, w.p1, w.p2); if (d < dAny) dAny = d; }
      all++; if (dAny <= RULES.litDistance) lit++;
      if (r.habitable && zw.length) { let dz = Infinity; for (const w of zw) { const d = segDist(c, w.p1, w.p2); if (d < dz) dz = d; } if (dz > maxD) maxD = dz; }
    }
    if (r.habitable && zw.length) {
      metrics.depth[r.id] = round(maxD, 2);
      if (maxD > limit + step && sides(zw) < 2) W('daylight-depth', `room ${r.id} is ${round(maxD, 1)} m deep from its window wall; the limit is ${round(limit, 1)} m (2.5 x ${clear} m) unless lit from two sides`);
    }
  }
  metrics.litShare = all ? lit / all : 0;
  metrics.windows = ext;

  // ---- door graph: reachability and the intimacy gradient (internal stairs join the levels)
  const adj = new Map(u.rooms.map((r) => [r.id, new Set()]));
  const link = (a, b) => { if (adj.has(a) && adj.has(b)) { adj.get(a).add(b); adj.get(b).add(a); } };
  for (const d of u.doors) if (d.b !== 'out') link(d.a, d.b);
  for (const [a, b] of u.opens) link(a, b);
  for (const l of u.stairLinks) link(l.a, l.b);
  const front = u.doors.filter((d) => d.b === 'out' && !d.escape);
  const reach = (start, blocked = () => false) => {
    const seen = new Set(start.filter((s) => !blocked(s)));
    const q = [...seen];
    while (q.length) for (const n of adj.get(q.pop()) || []) if (!seen.has(n) && !blocked(n)) { seen.add(n); q.push(n); }
    return seen;
  };
  if (!front.length) E('no-entry', 'the unit has no front door (entry(...))');
  else {
    const starts = front.map((d) => d.a);
    const seen = reach(starts);
    for (const r of u.rooms) if (!seen.has(r.id) && !r.void) E('unreachable', `room ${r.id} (${r.name}) cannot be reached from the front door through doors${multi ? ' and the internal stair' : ''}`);
    const noKitchen = reach(starts, (id) => u.roomById.get(id).type === 'kitchen');
    for (const r of u.rooms.filter((q) => q.T.sleep)) {
      for (const s of starts) if (adj.get(r.id).has(s) || adj.get(r.id).has('__entry')) E('bedroom-off-entry', `bedroom ${r.id} opens straight off the entry ${s}`);
      for (const n of adj.get(r.id)) if (u.roomById.get(n).T.entry && !starts.includes(n)) E('bedroom-off-entry', `bedroom ${r.id} opens straight off the entry ${n}`);
      if (seen.has(r.id) && !noKitchen.has(r.id)) E('bedroom-through-kitchen', `bedroom ${r.id} can only be reached through a kitchen`);
    }
    for (const d of front) {
      const r = u.roomById.get(d.a);
      if (r && !(r.T.entry || r.type === 'hall')) W('no-threshold', `the front door opens straight into ${r.id} (${r.name}); give it an entry room`);
    }
  }

  // ---- door widths (accessible units, and accessible rooms in any unit)
  const accRoom = (id) => u.accessible || !!u.roomById.get(id)?.accessible;
  for (const d of u.doors) {
    const acc = accRoom(d.a) || (d.b !== 'out' && accRoom(d.b));
    const min = acc ? RULES.accessibleDoorMin : d.b === 'out' ? RULES.entryDoorMin : RULES.doorMin;
    if (d.w < min - 1e-6) E('door-width', `door ${d.a} to ${d.b} is ${d.w} m clear; minimum here is ${min} m`);
  }

  // ---- private outdoor room
  const outs = u.rooms.filter((r) => r.outdoor);
  if (!outs.length) E('no-outdoor', 'the unit has no private outdoor room');
  else {
    const best = Math.max(...outs.map((r) => Math.min(r.bbox.w, r.bbox.h)));
    metrics.outdoorDepth = best;
    if (best < minOutdoor - 1e-6) E('outdoor-depth', `the deepest private outdoor room is ${round(best)} m; minimum is ${minOutdoor} m`);
  }

  // ---- storage share
  let store = u.rooms.filter((r) => r.T.storage && !r.outdoor).reduce((s, r) => s + r.area, 0);
  for (const it of u.furniture) if (it.lib.store && !(u.roomById.get(it.room)?.T.storage)) store += it.w * it.d;
  metrics.storageShare = u.privateArea ? store / u.privateArea : 0;
  if (metrics.storageShare < RULES.storageShare - 1e-9) W('storage', `storage is ${round(metrics.storageShare * 100, 1)}% of the private area (${round(store)} m2); the brief asks for 8%`);

  // ---- kitchen work triangle
  const tagged = (tag) => u.furniture.filter((it) => it.tag === tag).map((it) => centroid(it.poly));
  const sinks = tagged('sink'), hobs = tagged('hob'), fridges = tagged('fridge');
  if (sinks.length && hobs.length && fridges.length) {
    let bestT = Infinity;
    for (const s of sinks) for (const h of hobs) for (const fr of fridges) bestT = Math.min(bestT, dist(s, h) + dist(h, fr) + dist(fr, s));
    metrics.workTriangle = round(bestT, 2);
    if (bestT < RULES.triangle[0] - 1e-6 || bestT > RULES.triangle[1] + 1e-6) W('work-triangle', `kitchen work triangle is ${round(bestT, 2)} m; it should be ${RULES.triangle[0]} to ${RULES.triangle[1]} m`);
  } else W('work-triangle', 'no sink, hob and fridge found, so the kitchen work triangle was not checked');

  // ---- furniture: in its room, not overlapping, clear of door swings; beds reachable
  const solid = u.furniture.filter(isSolid);
  for (const it of u.furniture) {
    const r = u.roomById.get(it.room);
    if (!r) W('furniture-outside', `${it.kind} at ${round(it.poly[0][0])}, ${round(it.poly[0][1])} is not inside any room`);
    else if (!polyInside(it.poly, r.poly, 0.03)) W('furniture-outside', `${it.kind} in ${r.id} crosses a wall`);
  }
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    if (solid[i].lv === solid[j].lv && polysOverlap(solid[i].poly, solid[j].poly, 0.03)) W('furniture-overlap', `${solid[i].kind} and ${solid[j].kind} overlap in ${solid[i].room}`);
  }
  for (const d of u.doors) {
    const sw = doorSwingPoly(d);
    if (!sw) continue;
    for (const it of solid) if (it.lv === d.lv && polysOverlap(sw, it.poly, 0.05)) W('door-swing', `door ${d.a} to ${d.b} swings into the ${it.kind} in ${it.room}`);
  }
  const sleeps = indoor.filter((r) => r.T.sleep);
  const mainBed = sleeps.find((r) => r.main) || sleeps.slice().sort((a, b) => b.area - a.area)[0];
  // the floor a clear zone may use: the room and anything it is open to, on its level
  const zonePolys = (roomId) => { const z = zone(roomId); return u.rooms.filter((q) => zone(q.id) === z && !q.void).map((q) => q.poly); };
  const lvSolid = (it) => solid.filter((o) => o.lv === it.lv);
  // beds with a side-access need (doubles, hospital beds, treatment couches): both sides
  for (const bed of u.furniture.filter((it) => it.lib.sides && it.room)) {
    const acc = accRoom(bed.room);
    const k = Math.max(bed.lib.sides, acc && bed.lib.sides <= RULES.bedAccess ? RULES.bedAccessAccessible : 0);
    const rm = u.roomById.get(bed.room);
    const ok = [rect(-k, 0.3, k, bed.d - 0.3), rect(bed.w, 0.3, k, bed.d - 0.3)].every((sr) => zoneClear(bed, sr, [rm.poly], lvSolid(bed), (o) => o.kind === 'bedside' || o.kind === 'crib.bedside'));
    if (!ok) W('bed-access', `the ${bed.kind === 'bed.hospital' ? 'profiling bed' : 'bed'} in ${bed.room} cannot be reached from both sides (${k} m each side)`);
  }
  // chairs need room to be pulled out
  for (const it of u.furniture.filter((q) => q.lib.pull && q.room)) {
    const k = RULES.chairPull;
    const zs = it.lib.pull === 'both' ? [['north', rect(0.1, -k, it.w - 0.2, k)], ['south', rect(0.1, it.d, it.w - 0.2, k)]] : [['chair', rect(it.w * 0.2, it.d, it.w * 0.6, k)]];
    const bad = zs.filter(([, zr]) => !zoneClear(it, zr, zonePolys(it.room), lvSolid(it), (o) => o.lib.free)).length;
    if (bad) W('chair-pullout', `the ${it.kind} in ${it.room} has no room to pull ${bad > 1 ? 'chairs out on either side' : 'a chair out on one side'} (${k} m behind a tucked-in chair)`);
  }
  // wardrobe and appliance doors
  for (const it of u.furniture.filter((q) => q.lib.front && q.room)) {
    if (!zoneClear(it, rect(0.03, it.d, it.w - 0.06, it.lib.front), zonePolys(it.room), lvSolid(it))) W('appliance-clearance', `the ${it.kind} in ${it.room} cannot open: it needs ${it.lib.front} m clear in front`);
  }
  // kitchen aisles: in front of every worktop, and round an island where it faces another kitchen piece
  const aisleMin = u.accessible ? RULES.aisleAccessible : RULES.aisle;
  const aisles = [];
  for (const it of u.furniture.filter((q) => q.lib.kit && q.room && ['counter', 'range', 'kitchen.pass', 'island', 'island.stools'].includes(q.kind))) {
    const sidesToTry = it.kind === 'island' ? [1, -1] : it.kind === 'island.stools' ? [-1] : [1];
    for (const sg of sidesToTry) {
      const island = it.kind.startsWith('island');
      let g = null;
      for (let t = 0.3; t <= 1.5 + 1e-9; t += 0.05) {
        const zr = sg > 0 ? rect(0.08, it.d, it.w - 0.16, t) : rect(0.08, -t, it.w - 0.16, t);
        const zp = polyT(it.m, zr);
        const hitFurn = lvSolid(it).some((o) => o !== it && (!island || o.lib.kit) && polysOverlap(zp, o.poly, 0.03));
        const hitWall = !island && ![...zp, centroid(zp)].every((p) => zonePolys(it.room).some((q) => pointInPoly(p, q, { tol: 0.04 })));
        if (hitFurn || hitWall) { g = t - 0.05; break; }
      }
      if (g != null) {
        aisles.push(round(g, 2));
        if (g < aisleMin - 0.03) W('kitchen-aisle', `the aisle in front of the ${it.kind} in ${it.room} is ${round(g, 2)} m; it should be at least ${aisleMin} m${u.accessible ? ' in an accessible home' : ''}`);
      }
    }
  }
  if (aisles.length) metrics.kitchenAisle = Math.min(...aisles);
  // room proportions
  for (const r of indoor) {
    if (!r.habitable || r.stair) continue;
    const s = Math.min(r.bbox.w, r.bbox.h), l = Math.max(r.bbox.w, r.bbox.h);
    if (s < RULES.roomMinWidth - 1e-6) W('room-proportion', `room ${r.id} (${r.name}) is ${round(s, 2)} m wide; habitable rooms narrower than ${RULES.roomMinWidth} m are hard to furnish`);
    else if (l / s > RULES.roomMaxRatio + 1e-6 && r.isRect) W('room-proportion', `room ${r.id} (${r.name}) is ${round(l, 1)} x ${round(s, 1)} m, longer than ${RULES.roomMaxRatio}:1; only halls and galleries should be that shape`);
  }

  // ---- walkability: 0.75 m clear (0.9 m accessible) from the door to every piece of furniture and every window
  metrics.blockedFurniture = [];
  const walkPass = (clearW, onlyRooms) => {
    for (const part of u.parts) {
      const seeds = [];
      for (const d of part.doors) if (d.b === 'out' && !d.escape) { const rm = u.roomById.get(d.a); let n = [-d.dir[1], d.dir[0]]; if (rm && !pointInPoly([d.c[0] + n[0] * 0.3, d.c[1] + n[1] * 0.3], rm.poly)) n = [-n[0], -n[1]]; seeds.push([d.c[0] + n[0] * 0.5, d.c[1] + n[1] * 0.5]); }
      for (const r of part.rooms) if (r.stair && part.lv > 0) seeds.push(centroid(r.poly));
      if (!seeds.length) continue;
      const res = walkLevel(part, { clear: clearW, seeds });
      if (!res) continue;
      const want = (id) => !onlyRooms || onlyRooms.has(id);
      for (const id of res.blockedRooms) if (want(id) && !u.roomById.get(id).void) E('room-blocked', `room ${id} (${u.roomById.get(id).name}) cannot be walked into with ${clearW} m clear: furniture or a narrow gap blocks the way from the front door`);
      const blocked = res.blockedFurniture.filter((it) => want(it.room) && !res.blockedRooms.includes(it.room));
      if (blocked.length) {
        const byR = new Map();
        for (const it of blocked) (byR.get(it.room) || byR.set(it.room, []).get(it.room)).push(it.kind);
        for (const [rid, kinds] of byR) W('blocked-furniture', `in ${rid} (${u.roomById.get(rid).name}) a ${clearW} m path cannot reach: ${names(kinds)}`);
        metrics.blockedFurniture.push(...blocked.map((it) => `${it.room}:${it.kind}`));
      }
      const bw = res.blockedWindows.filter((w) => want(w.room) && !res.blockedRooms.includes(w.room));
      for (const rid of new Set(bw.map((w) => w.room))) W('window-blocked', `the window in ${rid} cannot be walked up to with ${clearW} m clear`);
    }
  };
  walkPass(u.accessible ? RULES.walkAccessible : RULES.walk, null);
  const accOnly = new Set(u.rooms.filter((r) => r.accessible).map((r) => r.id));
  if (!u.accessible && accOnly.size) walkPass(RULES.walkAccessible, accOnly);

  // ---- escape from the home: measured from the farthest point of the farthest habitable room
  const tr = unitTravel(u);
  metrics.homeTravel = round(tr.max, 1);
  metrics.homeExits = tr.exits;
  metrics.protectedHall = tr.hasProtectedHall && !tr.protectedMiss.length;
  if (front.length) {
    if (tr.max > RULES.homeTravel + 0.05 && tr.exits < 2) {
      if (!tr.hasProtectedHall) E('home-escape', `it is ${round(tr.max, 1)} m from the far corner of ${tr.room} to the front door, the only exit; over ${RULES.homeTravel} m a home needs a second exit (a second entry(), or door(..., 'out', { escape: true })) or a protected internal hall (protected: true on the entry and hall rooms every habitable room opens onto)`);
      else if (tr.protectedMiss.length) E('home-escape', `the protected hall does not serve every habitable room: ${names(tr.protectedMiss)} ${tr.protectedMiss.length > 1 ? 'open' : 'opens'} onto an unprotected room`);
      else if (tr.protectedOpen.length) E('home-escape', `the protected hall is open to ${names([...new Set(tr.protectedOpen)])}: a protected hall is closed off by doors, not openings or open sides`);
    }
    if (tr.max > RULES.homeTravelCap + 0.05 && tr.exits < 2) E('home-travel', `it is ${round(tr.max, 1)} m from the far corner of ${tr.room} to the only exit; with one exit the limit is ${RULES.homeTravelCap} m even with sprinklers and a protected hall. Add a second exit`);
    const dg = Math.hypot(u.bbox.w, u.bbox.h);
    if (tr.exits >= 2 && tr.exitGap < dg / 3 - 0.05) W('exits-close', `the home's two exits are ${round(tr.exitGap, 1)} m apart; a second exit should be remote from the first (a third of the home's diagonal, ${round(dg / 3, 1)} m)`);
    for (const up of tr.upper) if (!up.ok) E('duplex-escape', `level ${up.lv} of this home has no escape of its own: protect the internal stair (protected: true on the stair rooms of both levels, with sprinklers) or give the level its own exit`);
  }

  // ---- internal stairs of a multi-level home
  if (multi) {
    for (let k = 0; k + 1 < u.nLevels; k++) if (!u.stairLinks.some((l) => u.roomById.get(l.a).lv === k)) E('no-internal-stair', `levels ${k} and ${k + 1} are not joined: put a room of type 'stair' on both, one over the other`);
    for (const l of u.stairLinks) if (!l.aligned) E('stair-aligned', `stair rooms ${l.a} and ${l.b} do not sit exactly over one another; a stair needs the same footprint (and headroom) on both levels`);
    const h = u.floorToFloor;
    const risers = Math.ceil(h / RULES.stairRise[1] - 1e-9), run = (risers - 1) * RULES.stairGoing;
    for (const l of u.stairLinks) {
      const r = u.roomById.get(l.a);
      const long = Math.max(r.bbox.w, r.bbox.h), short = Math.min(r.bbox.w, r.bbox.h);
      const flights = Math.max(1, Math.min(2, Math.floor(short / RULES.stairWidth)));
      const have = flights === 1 ? long : 2 * (long - short / 2); // a dog-leg loses a half landing at the turn
      if (short < RULES.stairWidth - 1e-6) E('stair-size', `stair ${r.id} is ${round(short, 2)} m wide; an internal stair needs ${RULES.stairWidth} m`);
      else if (have < run - 1e-6) E('stair-size', `stair ${r.id} (${round(r.bbox.w, 2)} x ${round(r.bbox.h, 2)} m) is too short to climb ${h} m: ${risers} risers of ${round(h / risers, 3)} m need ${round(run, 2)} m of going at ${RULES.stairGoing} m each, and it has ${round(have, 2)} m`);
      if (u.accessible) E('step-free', `an accessible home cannot depend on the internal stair ${r.id}; add a through-floor lift or keep it on one level`);
    }
    metrics.stairLength = round(stairLength(h), 2);
  }

  // ---- accessible units, and accessible rooms (a suite, a guest room) in any unit
  const accRooms = u.accessible ? u.rooms : u.rooms.filter((r) => r.accessible);
  if (accRooms.length) {
    if (u.accessible && u.stepFree === false) E('step-free', 'an accessible unit must be step-free');
    for (const r of accRooms) if (r.level) E('step-free', `room ${r.id} is at a different level (${r.level} m)`);
    for (const d of u.doors) if (d.step && (accRoom(d.a) || (d.b !== 'out' && accRoom(d.b)))) E('step-free', `door ${d.a} to ${d.b} has a step`);
    const turns = u.furniture.filter((it) => it.kind === 'turn');
    const hasTurn = (r) => turns.some((tn) => {
      const c = centroid(tn.poly), rad = tn.w / 2;
      return tn.lv === r.lv && tn.w >= RULES.turn - 1e-6 && circleInside(c, rad, r.poly) && solid.every((it) => it.lv !== r.lv || circleClear(c, rad, it.poly));
    });
    const isKitchen = (r) => r.type === 'kitchen' || u.furniture.some((it) => it.room === r.id && (it.tag === 'sink' && u.furniture.some((x) => x.room === r.id && x.tag === 'hob')));
    if (u.accessible) {
      const need = [];
      const kitchens = indoor.filter(isKitchen);
      if (kitchens.length) need.push(['kitchen', kitchens]); else E('turning-circle', 'no kitchen found for the turning-circle check');
      const baths = indoor.filter((r) => r.type === 'bath');
      if (baths.length) need.push(['bathroom', baths]); else E('turning-circle', 'an accessible unit needs a bathroom');
      if (mainBed) need.push(['main bedroom', [mainBed]]);
      for (const [label, rs] of need) if (!rs.some(hasTurn)) E('turning-circle', `no clear 1.5 m turning circle in the ${label} (${rs.map((r) => r.id).join(', ')}): place f('turn', x, y) clear of furniture`);
      if (mainBed && baths.length) {
        const quiet = reach([mainBed.id], (id) => u.roomById.get(id).T.social);
        if (!baths.some((b) => quiet.has(b.id))) W('bath-from-bed', 'no bathroom can be reached from the main bedroom without crossing a living room or kitchen');
      }
      if (u.furniture.some((it) => it.kind === 'shower')) W('level-shower', "use f('shower.level') in accessible units; a tray shower has a step");
      // fitted worktop length for wheelchair users' homes
      const top = u.furniture.filter((it) => ['counter', 'island', 'island.stools', 'kitchen.pass'].includes(it.kind) && kitchens.some((k) => zone(k.id) === zone(it.room))).reduce((s, it) => s + it.w, 0);
      const row = RULES.worktop.find(([n]) => u.occupants <= n) || RULES.worktop[RULES.worktop.length - 1];
      metrics.worktop = round(top, 2);
      if (kitchens.length && top < row[1] - 1e-6) W('worktop-length', `the kitchen has ${round(top, 2)} m of worktop; a wheelchair user's home for ${u.occupants} needs ${row[1]} m`);
    } else {
      // per-room checks: an accessible bedroom, bathroom or kitchen in an ordinary home needs its own turning circle
      for (const r of accRooms) if ((r.T.sleep || r.type === 'bath' || isKitchen(r)) && !hasTurn(r)) E('turning-circle', `room ${r.id} is marked accessible but has no clear 1.5 m turning circle: place f('turn', x, y) clear of furniture`);
      for (const r of accRooms) if (u.furniture.some((it) => it.room === r.id && it.kind === 'shower')) W('level-shower', `use f('shower.level') in the accessible room ${r.id}; a tray shower has a step`);
    }
  }

  // ---- declared sightlines inside the home
  metrics.sightlines = [];
  for (const sl of u.sightlines) {
    const res = unitSightline(u, sl);
    metrics.sightlines.push(res);
    if (res.error) E('sightline', res.error);
    else if (!res.visible && sl.require !== false) E('sightline-blocked', `${res.name}: nothing of ${res.toName} can be seen from ${res.fromName}; a solid wall is in the way`);
  }
  metrics.rooms = u.rooms.length;
  metrics.hasNook = u.rooms.some((r) => ['nook', 'study'].includes(r.type)) || u.furniture.some((it) => it.kind === 'windowseat');
  return { errors, warnings, metrics };
}

/** Find the furniture a sightline starts from: a tag ('sink'), a kind ('island') or a kind prefix. */
function findFurniture(list0, key, room = null) {
  const list = room ? list0.filter((it) => it.room === room) : list0;
  return list.find((it) => it.tag === key) || list.find((it) => it.kind === key) || list.find((it) => it.kind.startsWith(key + '.'));
}

/** Resolve and cast a sightline declared in a unit. */
export function unitSightline(u, sl) {
  const name = sl.name || 'sightline';
  let from, fromName, lv = 0;
  if (Array.isArray(sl.from)) { from = sl.from; fromName = `${round(from[0], 1)}, ${round(from[1], 1)}`; lv = sl.lv || 0; }
  else {
    const it = findFurniture(u.furniture, typeof sl.from === 'string' ? sl.from : sl.from?.furniture, sl.from?.room);
    if (!it) return { name, error: `${name}: no furniture "${typeof sl.from === 'string' ? sl.from : sl.from?.furniture}" to look from` };
    from = centroid(it.poly); fromName = `the ${it.kind} in ${it.room}`; lv = it.lv;
  }
  const part = u.parts[lv];
  let target, toName;
  if (Array.isArray(sl.to)) { target = { point: sl.to }; toName = `${round(sl.to[0], 1)}, ${round(sl.to[1], 1)}`; }
  else {
    const r = part.roomById.get(sl.to);
    if (!r) return { name, error: `${name}: no room "${sl.to}" on the level of ${fromName}` };
    target = { polys: [r.poly] }; toName = r.name;
  }
  const res = castSight(sightContext([part]), from, target, { max: sl.max });
  return { name, fromName, toName, from, lv, ...res, distance: res.distance == null ? null : round(res.distance, 1) };
}

// ---------------------------------------------------------------- floors

/**
 * Shortest walking distances over the circulation of a floor, on a grid.
 * maps[i] is the distance field to stairs[i]; field(points) makes one to anything else; trace(map, k) walks down it.
 */
export function travelGrid(fl, step = RULES.gridStep, extraWalk = []) {
  const b = fl.bbox, nx = Math.ceil(b.w / step) + 2, ny = Math.ceil(b.h / step) + 2;
  const x0 = b.x0 - step, y0 = b.y0 - step;
  const walk = new Int16Array(nx * ny).fill(-1);
  const walkSpaces = [...fl.spaces.filter((s) => s.walk), ...extraWalk];
  walkSpaces.forEach((s, si) => {
    for (const p of s.parts) {
      const pb = bbox(p);
      const i0 = Math.max(0, Math.floor((pb.x0 - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((pb.x1 - x0) / step));
      const j0 = Math.max(0, Math.floor((pb.y0 - y0) / step)), j1 = Math.min(ny - 1, Math.ceil((pb.y1 - y0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (fastIn([x0 + (i + 0.5) * step, y0 + (j + 0.5) * step], p)) walk[j * nx + i] = si;
    }
  });
  const at = (k) => { const i = k % nx, j = (k - i) / nx; return [x0 + (i + 0.5) * step, y0 + (j + 0.5) * step]; };
  const dijkstra = (seeds) => {
    const d = new Float32Array(nx * ny).fill(Infinity);
    // a binary heap in two flat arrays (no garbage)
    let hv = new Float32Array(1024), hk = new Int32Array(1024), hn = 0;
    const push = (k, v) => {
      if (hn === hv.length) { const v2 = new Float32Array(hn * 2), k2 = new Int32Array(hn * 2); v2.set(hv); k2.set(hk); hv = v2; hk = k2; }
      let i = hn++;
      while (i > 0) { const p = (i - 1) >> 1; if (hv[p] <= v) break; hv[i] = hv[p]; hk[i] = hk[p]; i = p; }
      hv[i] = v; hk[i] = k;
    };
    const pop = () => {
      const lv = hv[--hn], lk = hk[hn];
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hv[c + 1] < hv[c]) c++; if (hv[c] >= lv) break; hv[i] = hv[c]; hk[i] = hk[c]; i = c; }
      hv[i] = lv; hk[i] = lk;
    };
    for (const [k, v] of seeds) if (v < d[k]) { d[k] = v; push(k, v); }
    while (hn) {
      const v = hv[0], k = hk[0];
      pop();
      if (v > d[k] + 1e-4) continue;
      const i = k % nx, j = (k - i) / nx;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
        const kk = jj * nx + ii;
        if (walk[kk] < 0) continue;
        if (di && dj && (walk[j * nx + ii] < 0 || walk[jj * nx + i] < 0)) continue; // no corner cutting
        const nv = v + (di && dj ? Math.SQRT2 : 1) * step;
        if (nv < d[kk]) { d[kk] = nv; push(kk, nv); }
      }
    }
    return d;
  };
  const cellNear = (p, r = 0.75) => {
    let best = -1, bd = Infinity;
    const ci = Math.floor((p[0] - x0) / step), cj = Math.floor((p[1] - y0) / step), R = Math.ceil(r / step);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny || walk[j * nx + i] < 0) continue;
      const dd = Math.hypot(x0 + (i + 0.5) * step - p[0], y0 + (j + 0.5) * step - p[1]);
      if (dd < bd && dd <= r) { bd = dd; best = j * nx + i; }
    }
    return best;
  };
  const seedsNearPoly = (poly) => {
    const sb = bbox(poly), out = [];
    for (let j = Math.max(0, Math.floor((sb.y0 - y0) / step) - 2); j <= Math.min(ny - 1, Math.ceil((sb.y1 - y0) / step) + 2); j++) {
      for (let i = Math.max(0, Math.floor((sb.x0 - x0) / step) - 2); i <= Math.min(nx - 1, Math.ceil((sb.x1 - x0) / step) + 2); i++) {
        const k = j * nx + i;
        if (walk[k] < 0) continue;
        const c = [x0 + (i + 0.5) * step, y0 + (j + 0.5) * step];
        let near = Infinity;
        for (let e = 0; e < poly.length; e++) near = Math.min(near, segDist(c, poly[e], poly[(e + 1) % poly.length]));
        if (near <= step * 0.75) out.push([k, near]);
      }
    }
    return out;
  };
  const seedsNearPoints = (pts, costs = null) => pts.map((p, i) => [cellNear(p, 0.9), costs ? costs[i] : 0]).filter(([k]) => k >= 0);
  // a core is entered at its declared doors when it has any, otherwise anywhere along its edge
  const coreDoors = (c) => fl.doors.filter((d) => d.a === c.id || d.b === c.id).map((d) => d.c);
  const coreSeeds = (c) => { const ds = coreDoors(c); const s = ds.length ? seedsNearPoints(ds) : []; return s.length ? s : seedsNearPoly(c.poly); };
  const stairs = fl.cores.filter((c) => c.kind === 'stair');
  const maps = stairs.map((st) => dijkstra(coreSeeds(st)));
  const field = (pts, costs = null) => dijkstra(seedsNearPoints(pts, costs));
  const _cf = new Map();
  const coreField = (c) => { if (!_cf.has(c.id)) _cf.set(c.id, c.kind === 'stair' && stairs.includes(c) ? maps[stairs.indexOf(c)] : dijkstra(coreSeeds(c))); return _cf.get(c.id); };
  /** The cells of the shortest path from cell k down a distance field. */
  const trace = (map, k) => {
    const out = [k];
    let guard = nx * ny;
    while (map[k] > step && guard-- > 0) {
      const i = k % nx, j = (k - i) / nx;
      let best = -1, bv = map[k];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if ((!di && !dj) || ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
        const kk = jj * nx + ii;
        if (walk[kk] >= 0 && map[kk] < bv - 1e-6) { bv = map[kk]; best = kk; }
      }
      if (best < 0) break;
      k = best; out.push(k);
    }
    return out;
  };
  return { stairs, maps, cellNear, walk, walkSpaces, nx, ny, x0, y0, step, field, coreField, trace, at, coreDoors };
}

const outwardOf = (d, outline) => {
  let n = [-d.dir[1], d.dir[0]];
  if (pointInPoly([d.c[0] + n[0] * 0.2, d.c[1] + n[1] * 0.2], outline, { strict: true })) n = [-n[0], -n[1]];
  return n;
};
const spaceAt = (fl, pt) => fl.spaces.find((s) => s.parts.some((p) => pointInPoly(pt, p, { strict: true }))) || null;
const WC_TYPES = new Set(['restaurant', 'dininghall', 'bar', 'cafe', 'theatre', 'cinema', 'hallroom', 'rehearsal', 'music', 'pool', 'spa', 'sauna', 'gym', 'ballcourt', 'climbing', 'classroom', 'nursery', 'market', 'makerspace', 'clinic', 'care', 'shop', 'playground']);
const NON_LOBBY = new Set(['corridor', 'gallery', 'bridge', 'circulation', 'cloister', 'coveredwalk', 'link', 'court']);

/** The door graph of a floor: which spaces and cores join which (declared doors, open(), and walk spaces that share an edge). */
function floorGraph(fl) {
  const adj = new Map();
  const add = (a, b) => { (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); (adj.get(b) || adj.set(b, new Set()).get(b)).add(a); };
  for (const s of fl.spaces) adj.set(s.id, adj.get(s.id) || new Set());
  for (const c of fl.cores) adj.set(c.id, adj.get(c.id) || new Set());
  for (const d of fl.doors) add(d.a, d.b);
  for (const [a, b] of fl.opens) add(a, b);
  const walks = fl.spaces.filter((s) => s.walk);
  for (let i = 0; i < walks.length; i++) for (let j = i + 1; j < walks.length; j++) {
    if (walks[i].parts.some((p) => walks[j].parts.some((q) => sharedEdges(p, q, 0.01, 0.9).length))) add(walks[i].id, walks[j].id);
  }
  // a core with no declared door is entered from any walk space it touches
  for (const c of fl.cores) if (!fl.doors.some((d) => d.a === c.id || d.b === c.id)) for (const s of walks) if (s.parts.some((p) => sharedEdges(p, c.poly, 0.01, 0.6).length)) add(c.id, s.id);
  return adj;
}

function validateFloor(fl, model, E, W, metrics, ctx) {
  const where = `floor ${fl.id}`;
  const tol = 0.01;
  const isGround = fl.levelList.includes(0);
  const topLevel = model.levels.filter((l) => l.floor === fl).reduce((m, l) => Math.max(m, l.z), 0);
  // ---- containment and overlaps
  for (const p of fl.units) {
    const out = areaOutside(p.outline, fl.plate);
    if (out > 0.05) E('unit-outside-plate', `unit ${p.label} reaches ${round(out, 2)} m2 outside the floor plate`, where);
  }
  const solids = [
    ...fl.units.map((p) => ({ id: `unit ${p.label}`, polys: [p.outline], unit: true })),
    ...fl.cores.map((c) => ({ id: `core ${c.id}`, polys: [c.poly] })),
    ...fl.spaces.map((s) => ({ id: `space ${s.id}`, polys: s.parts })),
  ];
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    let ov = 0;
    for (const a of solids[i].polys) for (const b of solids[j].polys) if (polysOverlap(a, b, tol)) ov += overlapArea(a, b);
    if (ov > 0) E(solids[i].unit && solids[j].unit ? 'unit-overlap' : solids[i].unit || solids[j].unit ? 'unit-overlap-core' : 'space-overlap', `${solids[i].id} and ${solids[j].id} overlap by ${round(ov, 2)} m2`, where);
  }
  for (const s of [...fl.spaces, ...fl.cores.map((c) => ({ id: c.id, parts: [c.poly] }))]) {
    const out = s.parts.reduce((a, p) => a + areaOutside(p, fl.plate), 0);
    if (out > 0.05) E('space-outside-plate', `${s.id} reaches ${round(out, 2)} m2 outside the floor plate`, where);
  }
  const row = model.schedule.floors.find((f) => f.id === fl.id);
  if (!fl.roof) {
    if (row.unassigned < -0.5) E('floor-overfull', `spaces add up to ${round(-row.unassigned)} m2 more than the plate`, where);
    else if (row.gia && row.unassigned / row.gia > 0.04) W('floor-unassigned', `${round(row.unassigned)} m2 of the plate (${round((row.unassigned / row.gia) * 100, 1)}%) belongs to no unit, space or core`, where);
  }
  // ---- the parts of one space must join along a real width, not touch at a corner
  for (const s of fl.spaces) {
    if (s.parts.length < 2) continue;
    const seen = new Set([0]), q = [0];
    while (q.length) { const i = q.pop(); for (let j = 0; j < s.parts.length; j++) if (!seen.has(j) && sharedEdges(s.parts[i], s.parts[j], 0.01, RULES.partJoin - 1e-6).length) { seen.add(j); q.push(j); } }
    if (seen.size < s.parts.length) E('space-disconnected', `${s.id} (${s.name}) is drawn in ${s.parts.length} parts and ${s.parts.length - seen.size} of them ${s.parts.length - seen.size > 1 ? 'do' : 'does'} not join the rest along at least ${RULES.partJoin} m of shared edge (touching at a corner is not a connection)`, where);
  }

  // ---- windows: true exterior, onto an access gallery or atrium, or (an error) into the building
  const outdoorParts = fl.spaces.filter((s) => s.outdoor).flatMap((s) => s.parts);
  const voidParts = fl.spaces.filter((s) => s.cat === 'void' && !s.T.atrium).flatMap((s) => s.parts);
  const borrowSpaces = fl.spaces.filter((s) => s.open || s.T.atrium || ((s.glazed || s.type === 'wintergarden') && fl.windows.some((w) => w.room === s.id)));
  const offPlate = (pt) => !fl.plate.some((pl) => pointInPoly(pt, pl, { strict: true }));
  const classify = (pt) => {
    if (offPlate(pt) || outdoorParts.some((p) => pointInPoly(pt, p, { strict: true })) || voidParts.some((p) => pointInPoly(pt, p, { strict: true }))) return 'exterior';
    const bs = borrowSpaces.find((s) => s.parts.some((p) => pointInPoly(pt, p, { strict: true })));
    return bs ? 'gallery' : 'interior';
  };
  for (const p of fl.units) {
    const wins = unitWindows(p.unit);
    const zone = zonesOf(p.unit);
    const trueByZone = new Map(), galleryRooms = new Set();
    for (const w of wins) {
      const probe = [w.c[0] + w.n[0] * 0.3, w.c[1] + w.n[1] * 0.3];
      let cls;
      if (pointInPoly(probe, p.outline, { strict: true })) {
        // onto one of its own rooms (a terrace, a winter garden): the unit check decides; here it only counts as true light when that room is outdoor
        const beyond = p.unit.rooms.find((r) => r.id !== w.room && pointInPoly(probe, r.poly, { strict: true }));
        cls = beyond && beyond.outdoor ? 'exterior' : 'own';
      } else cls = classify(probe);
      if (cls === 'interior') E('window-not-exterior', `unit ${p.label}: the window in ${w.room} faces into the building, not the outside`, where);
      if (cls === 'exterior' || cls === 'own') trueByZone.set(zone(w.room), true);
      if (cls === 'gallery') { galleryRooms.add(w.room); ctx.galleryWindows++; }
    }
    for (const r of p.unit.rooms) {
      if (!r.habitable || r.outdoor || r.void) continue;
      if (galleryRooms.has(r.id) && !trueByZone.get(zone(r.id))) E('no-true-window', `unit ${p.label}: ${r.id} (${r.name}) has only a window onto an access gallery or atrium; that counts as a second window, but every habitable room needs one true outside window`, where);
      if (galleryRooms.has(r.id) && r.T.sleep) W('bedroom-on-gallery', `unit ${p.label}: bedroom ${r.id} has a window onto an access gallery; neighbours walk past it`, where);
    }
  }
  for (const w of fl.windows) {
    const sp = fl.spaces.find((s) => s.id === w.room);
    const probe = [w.c[0] + w.n[0] * 0.3, w.c[1] + w.n[1] * 0.3];
    const cls = classify(probe);
    if (cls === 'interior') E('window-not-exterior', `the window in ${w.room} faces into the building, not the outside`, where);
    else if (sp && sp.outdoor && cls === 'exterior' && !offPlate(probe) && outdoorParts.some((p) => pointInPoly(probe, p, { strict: true }))) E('window-between-outdoor', `the window in ${w.room} sits between two outdoor spaces; there is no wall there to put a window in (use a guardrail or leave the edge open)`, where);
  }
  // shared rooms people sleep in need a window of their own
  for (const s of fl.spaces) if (s.sleep && s.cat === 'commons' && !fl.windows.some((w) => w.room === s.id) && !fl.doors.some((d) => d.glazed && (d.a === s.id || d.b === s.id))) E('no-window', `${s.id} (${s.name}) is a room people sleep in and has no window`, where);

  // ---- stairs, routes, travel distance, doors per landing
  const stairs = fl.cores.filter((c) => c.kind === 'stair');
  const paxLifts = fl.cores.filter((c) => c.kind === 'lift' && c.use === 'passenger');
  if (!fl.roof && stairs.length < 2) E('two-stairs', `the floor has ${stairs.length} stair${stairs.length === 1 ? '' : 's'}; it needs two means of escape`, where);
  const g = travelGrid(fl);
  const graph = floorGraph(fl);
  const spaceById = new Map(fl.spaces.map((s) => [s.id, s]));
  const coreById = new Map(fl.cores.map((c) => [c.id, c]));
  const diag = Math.hypot(fl.bbox.w, fl.bbox.h);
  // final exits at ground level: doors from a walk space to the outside
  const finalDoors = isGround ? fl.doors.filter((d) => d.b === 'out' && (spaceById.get(d.a)?.walk || coreById.get(d.a)?.kind === 'stair')) : [];
  const outMap = finalDoors.length ? g.field(finalDoors.map((d) => d.c)) : null;
  const exitDist = (k) => { let m = Infinity; for (const mp of g.maps) if (mp[k] < m) m = mp[k]; if (outMap && outMap[k] < m) m = outMap[k]; return m; };
  ctx.grids.set(fl.id, { g, exitDist, outMap });

  if (fl.units.length) {
    // landings: connected circulation, or the explicit `landing` name
    const comp = new Int32Array(g.nx * g.ny).fill(-1);
    let nc = 0;
    for (let k = 0; k < comp.length; k++) {
      if (g.walk[k] < 0 || comp[k] >= 0) continue;
      const q = [k]; comp[k] = nc;
      while (q.length) { const c = q.pop(), i = c % g.nx, j = (c - i) / g.nx; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.ny) continue; const kk = jj * g.nx + ii; if (g.walk[kk] >= 0 && comp[kk] < 0) { comp[kk] = nc; q.push(kk); } } }
      nc++;
    }
    const landings = new Map();
    let worst = 0, worstTotal = 0, worstDead = 0;
    const circWindows = fl.windows.filter((w) => spaceById.get(w.room)?.walk);
    const daylit = (pt) => circWindows.some((w) => dist(pt, w.c) <= RULES.landingDaylight) || fl.spaces.some((s) => s.walk && (s.open || s.outdoor) && s.parts.some((p) => { const c = centroid(p); return dist(pt, c) <= RULES.landingDaylight || pointInPoly(pt, p); }));
    let darkDoors = 0;
    for (const p of fl.units) {
      const fronts = p.unit.doors.filter((d) => d.b === 'out' && !d.escape);
      const escapes = p.unit.doors.filter((d) => d.b === 'out');
      const home = ctx.unitMetrics[p.base.id];
      for (const d of fronts) {
        const n = outwardOf(d, p.outline);
        const outPt = [d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35];
        const k = g.cellNear(outPt);
        const sp0 = spaceAt(fl, outPt);
        if (k < 0) { E('entry-not-on-circulation', `unit ${p.label}: the front door does not open onto a corridor, gallery or landing (a space with walk: true)`, where); continue; }
        // ---- commons may not be the route home (lead's ruling 1)
        if (sp0 && sp0.cat === 'commons') E('commons-is-route', `unit ${p.label}: the front door opens straight into ${sp0.name}, which is counted as commons. A space on the route to a front door is circulation: make it a landing, lobby or gallery, and count only the rooms that open off it`, where);
        else if (sp0) {
          const flood = (allow) => { const seen = new Set([sp0.id]), q = [sp0.id]; while (q.length) for (const nb of graph.get(q.pop()) || []) { if (seen.has(nb)) continue; const s = spaceById.get(nb); if (s && !allow(s)) continue; seen.add(nb); if (s) q.push(nb); } return seen; };
          const strict = flood((s) => s.cat === 'circulation' || (s.outdoor && s.walk));
          const loose = flood((s) => s.cat === 'circulation' || s.cat === 'commons' || (s.outdoor && s.walk));
          // every stair it can reach must be reachable by circulation alone, and so must a passenger lift
          const need = [...stairs.map((c) => [`stair ${c.id}`, [c]]), ['passenger lift', paxLifts]];
          for (const [what, list] of need) {
            if (!list.length || list.some((c) => strict.has(c.id))) continue;
            if (list.some((c) => loose.has(c.id))) {
              const through = [...loose].map((id) => spaceById.get(id)).filter((s) => s && s.cat === 'commons' && [...(graph.get(s.id) || [])].some((x) => strict.has(x) || list.some((c) => c.id === x)));
              E('commons-is-route', `unit ${p.label}: the only way from the front door to ${what.startsWith('stair') ? what : 'a ' + what} is through ${names(through.map((s) => `${s.name} (${s.id})`)) || 'a commons space'}, which is counted as commons. The route home is circulation, however it is furnished`, where);
            }
          }
        }
        // ---- distances
        const ds = g.maps.map((m, i) => ({ d: m[k], i })).filter((x) => isFinite(x.d)).sort((a, b) => a.d - b.d);
        const sp = g.walkSpaces[g.walk[k]];
        const lk = sp.landing || `landing ${comp[k] + 1}`;
        landings.set(lk, (landings.get(lk) || 0) + 1);
        if (!daylit(outPt)) darkDoors++;
        if (!ds.length) { E('travel-distance', `unit ${p.label}: no route from the front door to a stair`, where); continue; }
        worst = Math.max(worst, ds[0].d);
        if (ds[0].d > RULES.maxTravel) E('travel-distance', `unit ${p.label}: ${round(ds[0].d, 1)} m from the front door to the nearest stair; the limit is ${RULES.maxTravel} m`, where);
        else if (ds[0].d > RULES.corridorWarn) W('travel-distance', `unit ${p.label}: ${round(ds[0].d, 1)} m from the front door to the nearest stair; Approved Document B allows ${RULES.corridorWarn} m in a common corridor`, where);
        const inside = home ? home.homeTravel : 0;
        const total = inside + ds[0].d;
        worstTotal = Math.max(worstTotal, total);
        if (total > RULES.totalTravel) E('escape-travel', `unit ${p.label}: ${round(total, 1)} m from the far corner of the home to a stair (${round(inside, 1)} m inside, ${round(ds[0].d, 1)} m outside); the limit is ${RULES.totalTravel} m`, where);
        if (stairs.length >= 2) {
          if (ds.length < 2) {
            const msg = `unit ${p.label}: only one stair can be reached from the front door`;
            if (ctx.topDwelling > RULES.singleStairHeight) E('one-escape', `${msg}; above ${RULES.singleStairHeight} m every home needs two stairs it can reach by separate routes`, where); else W('one-escape', msg, where);
          } else {
            // how far the two routes run together before they part
            const p1 = g.trace(g.maps[ds[0].i], k), p2 = g.trace(g.maps[ds[1].i], k);
            let shared = 0;
            for (let i = 0; i < Math.min(p1.length, p2.length); i++) { if (dist(g.at(p1[i]), g.at(p2[i])) > 0.95) break; shared = i * g.step; }
            if (shared >= Math.min(ds[0].d, ds[1].d) - 0.6) shared = Math.min(ds[0].d, ds[1].d); // one stair lies on the way to the other
            worstDead = Math.max(worstDead, shared);
            if (shared > RULES.deadEnd) E('dead-end', `unit ${p.label}: the routes to its two stairs run together for ${round(shared, 1)} m before they part; the limit for a dead end is ${RULES.deadEnd} m`, where);
            else if (shared > RULES.deadEndWarn) W('dead-end', `unit ${p.label}: the routes to its two stairs run together for ${round(shared, 1)} m; Approved Document B allows ${RULES.deadEndWarn} m of travel in one direction`, where);
          }
        }
      }
      // a declared second exit must lead somewhere: onto circulation, like the front door
      for (const d of escapes.filter((q) => q.escape)) {
        const n = outwardOf(d, p.outline);
        if (g.cellNear([d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]) < 0) E('escape-door', `unit ${p.label}: the second exit from ${d.a} does not open onto a corridor, gallery or landing, so it is not an escape route`, where);
      }
    }
    metrics.maxTravel = Math.max(metrics.maxTravel || 0, round(worst, 1));
    metrics.maxEscapeTravel = Math.max(metrics.maxEscapeTravel || 0, round(worstTotal, 1));
    metrics.maxDeadEnd = Math.max(metrics.maxDeadEnd || 0, round(worstDead, 1));
    if (darkDoors) W('landing-daylight', `${darkDoors} front door${darkDoors > 1 ? 's open' : ' opens'} onto circulation with no window within ${RULES.landingDaylight} m; the brief asks for daylit landings (put win() on the landing, or mark an open-air gallery open: true)`, where);
    for (const [lk, n] of landings) {
      metrics.maxDoorsPerLanding = Math.max(metrics.maxDoorsPerLanding || 0, n);
      if (n > RULES.maxDoorsPerLanding) E('landing-doors', `${lk} has ${n} front doors; the limit is ${RULES.maxDoorsPerLanding}`, where);
    }
  }
  // ---- a commons room flagged walk: true may not be the only link between a stair or lift and the rest of the floor (ruling 1)
  for (const s of fl.spaces) {
    if (s.cat !== 'commons' || !s.walk) continue;
    const full = new Map([...graph].map(([k, v]) => [k, new Set(v)]));
    const reachFrom = (start, skip) => { const seen = new Set([start]), q = [start]; while (q.length) for (const nb of full.get(q.pop()) || []) { if (nb === skip || seen.has(nb)) continue; seen.add(nb); if (nb !== 'out' && !coreById.has(nb)) q.push(nb); } return seen; };
    const lost = new Map();
    for (const c of [...stairs, ...paxLifts]) {
      const withS = reachFrom(c.id, null), without = reachFrom(c.id, s.id);
      const gone = [...withS].filter((id) => id !== s.id && !without.has(id) && id !== c.id);
      if (withS.has(s.id) && gone.length) lost.set(c.id, gone);
    }
    if (lost.size) {
      const all = [...new Set([...lost.values()].flat())];
      E('commons-is-route', `${s.name} (${s.id}) is counted as commons and flagged walk: true, and it is the only way from ${names([...lost.keys()])} to ${all.length} other place${all.length > 1 ? 's' : ''} (${names(all.map((id) => (id === 'out' ? 'the way out' : spaceById.get(id)?.name || id)))}). A space people must walk through is circulation: type it as a cloister, gallery or lobby and count only the rooms off it`, where);
    }
  }
  // ---- stairs must be apart, and not off one lobby
  if (stairs.length >= 2 && !fl.roof) {
    const pos = (c) => { const ds = g.coreDoors(c); return ds.length ? ds : [centroid(c.poly)]; };
    let far = 0;
    for (let i = 0; i < stairs.length; i++) for (let j = i + 1; j < stairs.length; j++) for (const a of pos(stairs[i])) for (const b of pos(stairs[j])) far = Math.max(far, dist(a, b));
    metrics.stairSeparation = Math.min(metrics.stairSeparation ?? Infinity, round(far, 1));
    if (far < diag * RULES.stairSeparation - 0.05) E('stair-separation', `the stairs are at most ${round(far, 1)} m apart; two means of escape must be at least a third of the floor's diagonal apart (${round(diag * RULES.stairSeparation, 1)} m of ${round(diag, 1)} m)`, where);
    // every stair off one room: one lobby, landing or hall (not a corridor run), with the stair doors a short walk apart
    const off = (c) => [...(graph.get(c.id) || [])].map((id) => spaceById.get(id)).filter(Boolean);
    const lobbies = new Map();
    for (const st of stairs) for (const s of off(st)) if (!NON_LOBBY.has(s.type)) (lobbies.get(s.id) || lobbies.set(s.id, []).get(s.id)).push(st);
    for (const [sid, list] of lobbies) {
      if (list.length < 2 || list.length !== stairs.length) continue;
      let walkApart = 0;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const mi = g.maps[stairs.indexOf(list[i])];
        let dmin = Infinity;
        for (const pt of pos(list[j])) { const k = g.cellNear(pt, 1.2); if (k >= 0) dmin = Math.min(dmin, mi[k]); }
        walkApart = Math.max(walkApart, dmin);
      }
      if (walkApart < diag * RULES.stairSeparation) E('stairs-one-lobby', `every stair (${list.map((c) => c.id).join(', ')}) opens off the one ${spaceById.get(sid).T.label.toLowerCase()} "${spaceById.get(sid).name}", ${isFinite(walkApart) ? round(walkApart, 1) + ' m' : 'no distance'} apart on foot; smoke in that room cuts off every way out. Reach each stair by its own route`, where);
    }
  }
  // a stair should not open straight onto the space the front doors are on, in a building too tall for a single stair
  if (fl.units.length && ctx.topDwelling > RULES.singleStairHeight) {
    const doorSpaces = new Set();
    for (const p of fl.units) for (const d of p.unit.doors.filter((q) => q.b === 'out' && !q.escape)) { const n = outwardOf(d, p.outline); const s = spaceAt(fl, [d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]); if (s) doorSpaces.add(s.id); }
    const bare = stairs.filter((st) => !st.lobby && [...(graph.get(st.id) || [])].some((id) => doorSpaces.has(id) && !spaceById.get(id).open));
    if (bare.length) W('stair-lobby', `${names(bare.map((s) => s.id))} ${bare.length > 1 ? 'open' : 'opens'} straight off the space the front doors are on; give each a stair lobby (a 'stairlobby' space, or lobby: true on the core when the lobby is inside its footprint)`, where);
  }
  // at ground level a stair must discharge to the outside
  if (isGround && stairs.length) {
    for (const st of stairs) {
      if (st.final === true) continue;
      const direct = fl.doors.some((d) => d.a === st.id && d.b === 'out');
      const viaWalk = [...(graph.get(st.id) || [])].some((id) => spaceById.get(id)?.walk && (fl.doors.some((d) => d.a === id && d.b === 'out') || [...(graph.get(id) || [])].some((x) => spaceById.get(x)?.walk && fl.doors.some((d) => d.a === x && d.b === 'out'))));
      if (!direct && !viaWalk) W('stair-final-exit', `${st.id} has no way out at ground level: give it a door to 'out', or to a lobby that has one`, where);
    }
  }
  // ---- corridor widths
  for (const s of fl.spaces) {
    if (!s.walk || s.cat !== 'circulation' || s.type === 'landing' || s.type === 'lobby') continue;
    const widths = s.parts.filter((p) => polyArea(p) > 1.5).map((p) => { const b = bbox(p); return Math.min(b.w, b.h); });
    // a strip narrower than the limit only matters when it is not just a sliver beside a wider part
    const narrow = s.parts.filter((p) => { const b = bbox(p); return Math.min(b.w, b.h) < RULES.corridorWidth - 1e-6 && Math.max(b.w, b.h) > 2.4 && !s.parts.some((q) => q !== p && sharedEdges(p, q, 0.01, 2.4).length); });
    if (narrow.length) E('corridor-width', `${s.id} (${s.name}) is ${round(Math.min(...widths), 2)} m wide in places; shared routes need ${RULES.corridorWidth} m`, where);
  }

  // ---- assembly rooms: occupancy, number of exits, their separation and width; travel out of every shared room
  let floorOcc = 0;
  const doorsOf = (id) => fl.doors.filter((d) => d.a === id || d.b === id);
  const leadOut = (d, id, depth = 0) => {
    // distance from this door of room `id` on to a stair or final exit
    const other = d.a === id ? d.b : d.a;
    if (other === 'out') return isGround ? 0 : Infinity;
    const core = coreById.get(other);
    if (core) return core.kind === 'stair' ? 0 : Infinity;
    const sp = spaceById.get(other);
    if (!sp) return Infinity;
    if (sp.walk) { const k = g.cellNear(d.c, 1.2); return k < 0 ? Infinity : exitDist(k); }
    if (depth >= 3) return Infinity;
    let best = Infinity;
    for (const d2 of doorsOf(other)) if (d2 !== d) best = Math.min(best, dist(d.c, d2.c) + leadOut(d2, other, depth + 1));
    return best;
  };
  for (const s of fl.spaces) {
    if (s.cat !== 'commons') continue;
    const occ = occupancyOf(s);
    s._occ = occ;
    floorOcc += occ;
    const doors = doorsOf(s.id).filter((d) => d.kind !== 'open');
    const opensTo = fl.opens.filter(([a, b]) => a === s.id || b === s.id).length;
    if (!doors.length && !opensTo && !s.walk && !s.nowall) { W('no-door', `${s.id} (${s.name}) has no door`, where); continue; }
    if (opensTo || s.nowall) continue; // open to its neighbour: people leave across the open side
    const needExits = occ > RULES.fourExitsAbove ? 4 : occ > RULES.threeExitsAbove ? 3 : occ > RULES.twoExitsAbove ? 2 : 1;
    if (doors.length < needExits) E('assembly-exits', `${s.name} (${s.id}) holds ${occ} people (${round(s.area)} m2 at ${s.occupancy != null ? 'its declared occupancy' : `${s.load} m2 each`}) and has ${doors.length} exit${doors.length === 1 ? '' : 's'}; a room for more than ${needExits === 2 ? RULES.twoExitsAbove : needExits === 3 ? RULES.threeExitsAbove : RULES.fourExitsAbove} needs ${needExits}`, where);
    if (needExits >= 2 && doors.length >= 2) {
      let far = 0;
      for (let i = 0; i < doors.length; i++) for (let j = i + 1; j < doors.length; j++) far = Math.max(far, dist(doors[i].c, doors[j].c));
      const dg = Math.hypot(s.bbox.w, s.bbox.h);
      if (far < dg * RULES.exitSeparation - 0.05) E('exit-separation', `${s.name} (${s.id}): its exits are ${round(far, 1)} m apart; they must be at least a third of the room's diagonal apart (${round(dg * RULES.exitSeparation, 1)} m)`, where);
      const width = doors.reduce((a, d) => a + d.w, 0), needW = occ * RULES.exitWidthPerPerson;
      if (width < needW - 1e-6) E('exit-width', `${s.name} (${s.id}): ${round(width, 2)} m of exit doors for ${occ} people; it needs ${round(needW, 2)} m (5.1 mm each)`, where);
      const thin = doors.filter((d) => d.w < RULES.exitDoorMin - 1e-6);
      if (thin.length === doors.length) E('exit-width', `${s.name} (${s.id}): no exit door is ${RULES.exitDoorMin} m clear`, where);
    }
    // travel from the farthest corner
    if (doors.length) {
      let far = 0, farIn = 0;
      const outs = doors.map((d) => ({ d, on: leadOut(d, s.id) }));
      for (const part of s.parts) for (const v of part) {
        let best = Infinity, bestIn = Infinity;
        for (const o of outs) { const di = dist(v, o.d.c); bestIn = Math.min(bestIn, di); best = Math.min(best, di + o.on); }
        far = Math.max(far, best); farIn = Math.max(farIn, bestIn);
      }
      if (!isFinite(far)) W('commons-travel', `${s.name} (${s.id}): no route was found from its doors to a stair or a final exit`, where);
      else {
        metrics.maxCommonsTravel = Math.max(metrics.maxCommonsTravel || 0, round(far, 1));
        if (far > RULES.totalTravel) E('commons-travel', `${s.name} (${s.id}): ${round(far, 1)} m from its far corner to a stair or final exit; the limit is ${RULES.totalTravel} m`, where);
      }
      if (doors.length === 1 && farIn > RULES.commonPath + 0.05) E('common-path', `${s.name} (${s.id}): ${round(farIn, 1)} m from its far corner to its only door; over ${RULES.commonPath} m a room needs a second way out`, where);
    }
  }
  metrics.occupancy = metrics.occupancy || {};
  if (floorOcc) metrics.occupancy[fl.id] = floorOcc;

  // ---- toilets for the shared rooms of the floor
  // rooms people come to from elsewhere in the building (or the district); a lounge on a landing is a minute from home
  const assembly = fl.spaces.filter((s) => s.cat === 'commons' && (s._occ || 0) > 0 && (WC_TYPES.has(s.type) || s.zone === 'public'));
  const occA = assembly.reduce((a, s) => a + s._occ, 0);
  if (occA >= 50 || assembly.some((s) => ['restaurant', 'dininghall', 'bar', 'cafe', 'theatre', 'cinema', 'hallroom', 'pool', 'spa'].includes(s.type))) {
    let wcs = 0, acc = 0;
    for (const it of fl.furniture) {
      if (it.lib.wc) { wcs += it.kind === 'wc.row' ? Math.max(1, Math.round(it.w / 0.9)) : it.lib.wc; if (it.lib.wcAcc) acc++; }
      else if (it.kind === 'wc') wcs++;
    }
    for (const s of fl.spaces) if (s.toilets) { wcs += s.toilets; acc += 1; }
    const need = Math.max(1, Math.ceil(occA / RULES.peoplePerWc));
    metrics.toilets = metrics.toilets || {};
    metrics.toilets[fl.id] = { wcs, accessible: acc, need, occupancy: occA };
    if (!wcs) E('toilets', `the shared rooms on this floor hold about ${occA} people and there is no WC on the floor: it needs ${need} (one per ${RULES.peoplePerWc} people), one of them accessible. Draw f('wc.row'), f('wc.cubicle') and f('wc.accessible')`, where);
    else {
      if (wcs < need) W('toilets', `${wcs} WC${wcs > 1 ? 's' : ''} for about ${occA} people in the shared rooms; one per ${RULES.peoplePerWc} people asks for ${need}`, where);
      if (!acc) E('toilets', `the floor has WCs but no accessible WC: draw f('wc.accessible') (1.5 x 2.2 m, with transfer space)`, where);
    }
  }

  // ---- guarding at drops: a space drawn without walls (wall: false) beside a void or the plate edge above ground
  if (topLevel > 0.5 || fl.levelList.some((l) => l > 0)) {
    const voids = fl.spaces.filter((s) => s.cat === 'void');
    const rails = fl.furniture.filter((it) => it.lib.guard);
    for (const s of fl.spaces) {
      if (!s.nowall || s.cat === 'void' || s.guard) continue;
      let open = 0;
      for (const part of s.parts) for (let i = 0; i < part.length; i++) {
        const a = part[i], c = part[(i + 1) % part.length], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], len = dist(a, c);
        if (len < 0.3) continue;
        const nx = (c[1] - a[1]) / len, ny = -(c[0] - a[0]) / len;
        const drop = (q) => offPlate(q) || voids.some((v) => v.parts.some((p) => pointInPoly(q, p, { strict: true })));
        if ((drop([m[0] + nx * 0.2, m[1] + ny * 0.2]) || drop([m[0] - nx * 0.2, m[1] - ny * 0.2])) && !rails.some((it) => segDist(m, it.poly[0], it.poly[1]) < 0.6 || segDist(centroid(it.poly), a, c) < 0.4)) open += len;
      }
      if (open > 0.3) E('guarding', `${s.id} (${s.name}) is drawn without walls and ${round(open, 1)} m of its edge is a drop; it needs guarding ${RULES.guardHeight} m high (set guard: true to say a balustrade is there, or place f('guardrail'))`, where);
    }
  }
  // ramps must not be too steep
  for (const it of fl.furniture.filter((q) => q.kind === 'ramp' && q.rise)) if (it.d / it.rise < RULES.rampMax - 1e-6) E('ramp-gradient', `the ramp in ${it.room || 'the floor'} rises ${it.rise} m in ${round(it.d, 2)} m (1:${round(it.d / it.rise, 1)}); the steepest allowed is 1:${RULES.rampMax}`, where);

  // ---- sound, through walls: bedrooms against lifts and loud rooms
  const lifts = fl.cores.filter((c) => c.kind === 'lift');
  const loudSpaces = fl.spaces.filter((s) => s.loud > 0);
  const sleepers = [
    ...fl.units.flatMap((p) => p.unit.rooms.filter((r) => r.sleep).map((r) => ({ r, poly: r.poly, home: p.key, label: `unit ${p.label}: bedroom ${r.id}`, buffer: r.buffer }))),
    ...fl.spaces.filter((s) => s.sleep).flatMap((s) => s.parts.map((poly) => ({ r: s, poly, home: 'space:' + s.id, label: `${s.name} (${s.id})`, buffer: s.buffer }))),
  ];
  const loudUnitRooms = fl.units.flatMap((p) => p.unit.rooms.filter((r) => r.loud > 0).map((r) => ({ poly: r.poly, home: p.key, name: `the ${r.name.toLowerCase()} of ${p.label}`, loud: r.loud, buffer: r.buffer })));
  const touch = (a, b) => sharedEdges(a, b, 0.35, 0.3).length > 0;
  for (const sl of sleepers) {
    for (const l of lifts) if (touch(sl.poly, l.poly)) E('bedroom-lift', `${sl.label} shares a wall with lift ${l.id}`, where);
    const hits = [
      ...loudSpaces.filter((v) => 'space:' + v.id !== sl.home && v.parts.some((part) => touch(sl.poly, part))).map((v) => ({ name: v.name + (v.loudBecause ? ` (the ${v.loudBecause})` : ''), loud: v.loud, buffer: v.buffer, venue: !!v.T.venue })),
      ...loudUnitRooms.filter((v) => v.home !== sl.home && touch(sl.poly, v.poly)),
    ];
    for (const v of hits) {
      const note = v.buffer || sl.buffer;
      if (note) { ctx.sound.push({ kind: 'wall', floor: fl.id, sleep: sl.label, loud: v.name, note }); continue; }
      const msg = `${sl.label} shares a wall with ${v.name} (${['', 'lively', 'loud', 'very loud'][v.loud]}); move one of them, put a buffer room between, or declare the wall build-up with buffer: '...' on either`;
      if (v.loud >= 2) E(v.venue && !sl.r.parts ? 'bedroom-venue' : 'sound-wall', msg, where); else W('sound-wall', msg, where);
    }
  }

  // ---- furniture on the floor: in its room, clear of walls, doors and each other; shared rooms can be walked
  const solid = fl.furniture.filter(isSolid);
  for (const it of fl.furniture) {
    if (it.lib.free && !it.lib.guard && !['gate', 'path', 'ramp', 'steps', 'pitch.5v5', 'court.multi', 'hill', 'water.play'].includes(it.kind)) continue;
    const sp = spaceById.get(it.room);
    if (!sp) { if (!fl.units.some((p) => pointInPoly(centroid(it.poly), p.outline)) && !it.lib.free) W('furniture-outside', `${it.kind} at ${round(it.poly[0][0], 1)}, ${round(it.poly[0][1], 1)} is not inside any space`, where); continue; }
    if (it.lib.free) continue;
    const insideA = it.poly.reduce((a, q) => a + (sp.parts.some((p) => pointInPoly(q, p, { tol: 0.04 })) ? 1 : 0), 0);
    if (insideA < it.poly.length) {
      // crossing into a neighbour is fine only where there is no wall between (two walk spaces, or open())
      const other = it.poly.map((q) => spaceAt(fl, q)).find((s) => s && s.id !== sp.id);
      const joined = other && ((other.walk && sp.walk) || fl.opens.some(([a, b]) => (a === sp.id && b === other.id) || (b === sp.id && a === other.id)) || other.nowall || sp.nowall);
      if (!joined) W('furniture-outside', `${it.kind} in ${sp.id} (${sp.name}) crosses a wall or the edge of the floor`, where);
    }
  }
  const binned = new Map();
  for (const it of solid) (binned.get(it.room) || binned.set(it.room, []).get(it.room)).push(it);
  for (const [rid, list] of binned) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    if (polysOverlap(list[i].poly, list[j].poly, 0.03)) W('furniture-overlap', `${list[i].kind} and ${list[j].kind} overlap in ${rid || 'the floor'}`, where);
  }
  for (const d of fl.doors) {
    const sw = doorSwingPoly(d);
    const strip = d.kind === 'open' ? null : [[d.p1[0] - d.n[0] * 0.45, d.p1[1] - d.n[1] * 0.45], [d.p2[0] - d.n[0] * 0.45, d.p2[1] - d.n[1] * 0.45], [d.p2[0] + d.n[0] * 0.45, d.p2[1] + d.n[1] * 0.45], [d.p1[0] + d.n[0] * 0.45, d.p1[1] + d.n[1] * 0.45]];
    for (const it of solid) {
      if (dist(centroid(it.poly), d.c) > 6 + it.w + it.d) continue;
      if (sw && polysOverlap(sw, it.poly, 0.05)) W('door-swing', `door ${d.a} to ${d.b} swings into the ${it.kind} in ${it.room}`, where);
      else if (strip && polysOverlap(strip, it.poly, 0.05)) W('door-blocked', `the ${it.kind} in ${it.room} stands in the doorway between ${d.a} and ${d.b}`, where);
    }
  }
  if (fl.furniture.length && fl.spaces.some((s) => s.walk)) {
    const rooms = fl.spaces.filter((s) => s.cat !== 'void' && !s.outdoor).map((s) => ({ id: s.id, parts: s.parts, name: s.name }));
    const seeds = fl.spaces.filter((s) => s.walk && !s.outdoor).flatMap((s) => s.parts.map((p) => centroid(p)));
    const res = seeds.length ? walkLevel({ rooms, walls: fl.walls, doors: fl.doors, windows: [], furniture: fl.furniture.filter((it) => spaceById.get(it.room) && !spaceById.get(it.room).outdoor) }, { clear: RULES.walkAccessible, step: 0.15, seeds }) : null;
    if (res) {
      const blockedRooms = res.blockedRooms.filter((id) => doorsOf(id).length && spaceById.get(id).cat === 'commons');
      for (const id of blockedRooms) W('room-blocked', `${spaceById.get(id).name} (${id}) cannot be walked into with ${RULES.walkAccessible} m clear: something stands in its doorway`, where);
      const byR = new Map();
      for (const it of res.blockedFurniture) if (!res.blockedRooms.includes(it.room)) (byR.get(it.room) || byR.set(it.room, []).get(it.room)).push(it.kind);
      for (const [rid, kinds] of byR) W('blocked-furniture', `in ${spaceById.get(rid).name} (${rid}) a ${RULES.walkAccessible} m path cannot reach: ${names(kinds)}`, where);
    }
  }

  // ---- public rooms must not open straight onto a landing with front doors
  if (fl.units.length) {
    const doorSpaces = new Set();
    for (const p of fl.units) for (const d of p.unit.doors.filter((q) => q.b === 'out')) { const n = outwardOf(d, p.outline); const s = spaceAt(fl, [d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]); if (s) doorSpaces.add(s.id); }
    for (const s of fl.spaces) if (s.zone === 'public') for (const nb of graph.get(s.id) || []) if (doorSpaces.has(nb)) E('public-into-landing', `${s.name} (${s.id}) is open to the public and opens straight onto ${spaceById.get(nb).name}, where front doors are; put a residents-only lobby or door between`, where);
  }
  // ---- service rooms need a door
  for (const s of fl.spaces) if (s.cat === 'overhead' && !['riser'].includes(s.type) && !doorsOf(s.id).length && !fl.opens.some(([a, b]) => a === s.id || b === s.id)) W('no-door', `${s.id} (${s.name}) has no door: a service room nobody (and no robot) can get into`, where);

  // ---- declared sightlines on this floor
  if (fl.sightlines.length) {
    const sets = [{ walls: fl.walls, windows: fl.windows, doors: fl.doors }, ...fl.units.map((p) => p.unit)];
    const sc = sightContext(sets);
    for (const sl of fl.sightlines) {
      const res = floorSightline(model, fl, sl, sc);
      ctx.sightlines.push({ floor: fl.id, ...res, rays: undefined, blocked: undefined });
      if (res.error) E('sightline', res.error, where);
      else if (!res.visible && sl.require !== false) E('sightline-blocked', `${res.name}: nothing of ${res.toName} can be seen from ${res.fromName}; solid walls are in the way`, where);
    }
  }
}

/** Resolve and cast a sightline declared on a floor (used by the validator and the renderer). */
export function floorSightline(model, fl, sl, sc = null) {
  const name = sl.name || 'sightline';
  let from, fromName;
  if (Array.isArray(sl.from)) { from = sl.from; fromName = `${round(from[0], 1)}, ${round(from[1], 1)}`; }
  else if (sl.from && sl.from.unit) {
    const p = fl.units.find((q) => q.label === sl.from.unit);
    if (!p) return { name, error: `${name}: no home labelled "${sl.from.unit}" on this floor` };
    if (sl.from.at) { from = applyT(p.m, sl.from.at); fromName = `${p.label}`; }
    else {
      const it = findFurniture(p.unit.furniture, sl.from.furniture || 'sink', sl.from.room);
      if (!it) return { name, error: `${name}: ${p.label} has no "${sl.from.furniture || 'sink'}" on this level to look from` };
      from = centroid(it.poly); fromName = `the ${it.kind} of ${p.label}`;
    }
  } else {
    const it = findFurniture(fl.furniture, typeof sl.from === 'string' ? sl.from : sl.from?.furniture, sl.from?.room);
    if (!it) return { name, error: `${name}: nothing to look from` };
    from = centroid(it.poly); fromName = `the ${it.kind} in ${it.room}`;
  }
  let target, toName, below = 0;
  const here = model.levels.find((l) => l.floor === fl);
  if (Array.isArray(sl.to)) { target = { point: sl.to }; toName = `${round(sl.to[0], 1)}, ${round(sl.to[1], 1)}`; }
  else if (typeof sl.to === 'string') {
    const sp = fl.spaces.find((s) => s.id === sl.to) || model.outdoor.find((s) => s.id === sl.to);
    if (!sp) return { name, error: `${name}: no space "${sl.to}" on this floor or on the site` };
    target = { polys: sp.parts }; toName = sp.name; if (sp.site) below = here ? here.level : 0;
  } else if (sl.to && sl.to.site) {
    const sp = model.outdoor.find((s) => s.id === sl.to.site);
    if (!sp) return { name, error: `${name}: no site space "${sl.to.site}"` };
    target = { polys: sp.parts }; toName = sp.name; below = here ? here.level : 0;
  } else if (sl.to && sl.to.floor) {
    const f2 = model.floors.find((q) => q.id === sl.to.floor), sp = f2 && f2.spaces.find((s) => s.id === sl.to.space);
    if (!sp) return { name, error: `${name}: no space "${sl.to.space}" on floor "${sl.to.floor}"` };
    target = { polys: sp.parts }; toName = `${sp.name} (${f2.name})`; below = here ? Math.max(0, here.level - f2.from) : 0;
  } else return { name, error: `${name}: nothing to look at` };
  sc = sc || sightContext([{ walls: fl.walls, windows: fl.windows, doors: fl.doors }, ...fl.units.map((p) => p.unit)]);
  const res = castSight(sc, from, target, { max: sl.max });
  return { name, fromName, toName, from, below, ...res, distance: res.distance == null ? null : round(res.distance, 1) };
}

/** The lift rule of thumb (see SCHEMA.md). */
export function liftsRequired({ householdsAbove, topHeight, storeys }) {
  if (householdsAbove <= 0) return 0;
  let n = 1;
  if (householdsAbove >= RULES.twoLiftsFromDwellings || topHeight > RULES.twoLiftsAboveHeight) n = 2;
  n = Math.max(n, Math.ceil(householdsAbove / RULES.householdsPerLift));
  n += Math.ceil(Math.max(0, storeys - RULES.storeysPerExtraLift) / RULES.storeysPerExtraLift);
  return n;
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** The compass direction a plan vector points, given building.north (degrees clockwise from up the sheet). */
export function compassOf(v, north = 0) {
  const sheet = (Math.atan2(v[0], -v[1]) * 180) / Math.PI; // clockwise from up the sheet
  const bearing = ((sheet - north) % 360 + 360) % 360;
  return { bearing, name: COMPASS[Math.round(bearing / 45) % 8] };
}

export function validateBuilding(b, opts = {}) {
  const model = resolveBuilding(b);
  const errors = [], warnings = [];
  const E = (rule, msg, where = `building ${model.id}`) => errors.push({ rule, where, msg });
  const W = (rule, msg, where = `building ${model.id}`) => warnings.push({ rule, where, msg });
  const seen = new Set();
  for (const i of model.issues) { const k = i.where + i.msg; if (!seen.has(k)) { seen.add(k); errors.push({ ...i }); } }
  const sch = model.schedule;
  const metrics = { households: sch.households, residents: sch.residents, units: {} };

  // ---- units
  const placedIds = new Set(model.floors.flatMap((f) => f.units.map((p) => p.base.id)));
  let litArea = 0, allArea = 0;
  for (const u of model.units.values()) {
    const r = validateUnit(u, { minOutdoorDepth: model.minOutdoorDepth });
    errors.push(...r.errors.filter((e) => e.rule !== 'schema'));
    warnings.push(...r.warnings);
    metrics.units[u.id] = r.metrics;
    if (!placedIds.has(u.id)) W('unit-unused', `unit type ${u.id} is not placed on any floor`);
    const count = sch.units.find((x) => x.id === u.id)?.count || 0;
    litArea += r.metrics.litShare * u.privateArea * count; allArea += u.privateArea * count;
  }

  // ---- levels
  const lv = model.levels.map((l) => l.level);
  for (let i = 1; i < lv.length; i++) {
    if (lv[i] === lv[i - 1]) E('levels', `level ${lv[i]} is used by two floor types`);
    else if (lv[i] !== lv[i - 1] + 1) E('levels', `levels jump from ${lv[i - 1]} to ${lv[i]}`);
  }
  if (model.storeysDeclared != null && model.storeysDeclared !== lv.length) W('storeys', `storeys says ${model.storeysDeclared} but the floors add up to ${lv.length} levels`);
  if (model.residentsDeclared != null && model.residentsDeclared !== sch.residents) W('residents', `residents says ${model.residentsDeclared} but the placed units hold ${sch.residents}`);

  // ---- category overrides (lead's ruling 2): never silent
  metrics.overrides = model.overrides.map((o) => ({ ...o }));
  for (const o of model.overrides) {
    const what = o.kind === 'cat' ? `cat: '${o.to}' moves ${o.id} (${o.name}) from ${o.from} to ${o.to}` : o.to === 'open circulation'
      ? `outdoor: true on ${o.id} (${o.name}) cannot take circulation out of the count; it is reported as open circulation (write open: true instead)` : `outdoor on ${o.id} (${o.name}) moves it from ${o.from} to ${o.to}`;
    if (!o.why) E('override-needs-why', `${what}. An override needs a reason: add why: '...'${o.to === 'open circulation' ? ', or use open: true' : ''}`, `floor ${o.floor}`);
    else W('override', `${what}. Reason given: ${o.why}`, `floor ${o.floor}`);
  }

  // ---- floors
  const dwellingLevels = model.levels.filter((l) => l.floor.units.length);
  const above = dwellingLevels.filter((l) => l.level > 0);
  const topDwelling = above.length ? Math.max(...above.map((l) => l.z)) : 0;
  const topUsed = model.levels.filter((l) => l.level > 0 && !l.floor.roof && (l.floor.units.length || l.floor.spaces.some((s) => s.cat === 'commons'))).reduce((m, l) => Math.max(m, l.z), 0);
  const ctx = { grids: new Map(), unitMetrics: metrics.units, topDwelling: model.civic ? topUsed : topDwelling, sound: [], sightlines: [], galleryWindows: 0 };
  for (const fl of model.floors) validateFloor(fl, model, (rule, msg, where) => E(rule, msg, where), (rule, msg, where) => W(rule, msg, where), metrics, ctx);
  metrics.sightlines = [...ctx.sightlines, ...Object.entries(metrics.units).flatMap(([id, m]) => (m.sightlines || []).map((s) => ({ unit: id, ...s, rays: undefined, blocked: undefined })))];
  metrics.galleryWindows = ctx.galleryWindows;

  // ---- homes on several levels must be stacked: each part over the one below, on consecutive levels
  for (const l of model.levels) for (const p of l.floor.units) {
    if (p.base.nLevels < 2) continue;
    if (p.part === 0) {
      for (let k = 1; k < p.base.nLevels; k++) {
        const up = model.levels.find((q) => q.level === l.level + k);
        if (!up || !up.floor.units.some((q) => q.key === p.key && q.part === k)) E('duplex-stack', `${p.label} on level ${l.level}: level ${k} of unit ${p.base.id} is not placed directly above it on level ${l.level + k} (place('${p.base.id}', { at: [${p.at}], part: ${k} }) with the same at, rot and mirror)`, `floor ${l.floor.id}`);
      }
    } else {
      const down = model.levels.find((q) => q.level === l.level - p.part);
      if (!down || !down.floor.units.some((q) => q.key === p.key && q.part === 0)) E('duplex-stack', `${p.label} on level ${l.level} is level ${p.part} of unit ${p.base.id} with no entry level beneath it on level ${l.level - p.part}`, `floor ${l.floor.id}`);
    }
  }

  // ---- sound through floors: what is directly above and below where people sleep
  const footprints = (fl) => ({
    sleep: [
      ...fl.units.flatMap((p) => p.unit.rooms.filter((r) => r.sleep).map((r) => ({ poly: r.poly, home: p.key, name: `bedroom ${r.id} of ${p.label}`, buffer: r.buffer }))),
      ...fl.spaces.filter((s) => s.sleep).flatMap((s) => s.parts.map((poly) => ({ poly, home: 'space:' + s.id, name: s.name, buffer: s.buffer }))),
    ],
    loud: [
      ...fl.spaces.filter((s) => s.loud > 0).flatMap((s) => s.parts.map((poly) => ({ poly, home: 'space:' + s.id, name: s.name + (s.loudBecause ? ` (the ${s.loudBecause})` : ''), loud: s.loud, buffer: s.buffer, wet: !!s.T.wet }))),
      ...fl.units.flatMap((p) => p.unit.rooms.filter((r) => r.loud > 0).map((r) => ({ poly: r.poly, home: p.key, name: `the ${r.name.toLowerCase()} of ${p.label}`, loud: r.loud, buffer: r.buffer }))),
    ],
  });
  const fp = new Map(model.floors.map((fl) => [fl.id, footprints(fl)]));
  const donePairs = new Set();
  for (let i = 0; i + 1 < model.levels.length; i++) {
    const lo = model.levels[i].floor, hi = model.levels[i + 1].floor;
    const key = lo.id + '>' + hi.id;
    if (donePairs.has(key)) continue;
    donePairs.add(key);
    const said = new Set();
    for (const [sleepF, loudF, rel] of [[hi, lo, 'below'], [lo, hi, 'above']]) {
      for (const s of fp.get(sleepF.id).sleep) for (const v of fp.get(loudF.id).loud) {
        if (s.home === v.home && lo !== hi && s.home.includes('@')) continue; // the levels of one home
        if (overlapArea(s.poly, v.poly) < 1.0) continue;
        const note = v.buffer || s.buffer || lo.acoustic || hi.acoustic;
        const k2 = `${rel}|${v.name}|${sleepF.id}`;
        if (note) { if (!said.has(k2)) ctx.sound.push({ kind: 'floor', floor: sleepF.id, sleep: s.name, loud: v.name, note }); said.add(k2); continue; }
        if (said.has(k2)) continue;
        said.add(k2);
        const n = fp.get(sleepF.id).sleep.filter((q) => overlapArea(q.poly, v.poly) >= 1.0).length;
        const msg = `${v.name} on ${loudF.name} is directly ${rel} ${n > 1 ? `${n} bedrooms` : s.name} on ${sleepF.name}${v.wet ? ' (water and plant noise travel through a slab)' : ''}; restack, put a buffer floor between, or declare the floor build-up with acoustic: '...' on either floor or buffer: '...' on the room`;
        if (v.loud >= 2) E('sound-floor', msg); else W('sound-floor', msg);
      }
    }
  }
  metrics.sound = ctx.sound;

  // ---- the area rule: commons per household (not for a civic building, which has no households)
  if (model.civic) {
    metrics.commonsDeviation = null;
    if (sch.households) W('civic', 'a civic building is outside the household budgets, but it has homes placed in it');
  } else if (sch.households) {
    const dev = (sch.perHousehold.commons - COMMONS_TARGET) / COMMONS_TARGET;
    metrics.commonsDeviation = dev;
    if (Math.abs(dev) > RULES.commonsTol + 1e-9) E('commons-area', `shared commons are ${round(sch.perHousehold.commons)} m2 per household (${round(sch.total.commons)} m2 over ${sch.households} households); the rule is ${COMMONS_TARGET} m2 +/- 2% (${dev > 0 ? '+' : ''}${round(dev * 100, 2)}%)`);
  } else E('no-households', 'no dwelling units are placed on any floor');

  // ---- lifts: the count is passenger lifts; goods and robot lifts are listed separately (lead's ruling 4)
  const householdsAbove = above.reduce((s, l) => s + l.floor.units.filter((p) => p.part === 0).reduce((a, p) => a + p.base.households, 0), 0);
  const carsOf = (f, use) => f.cores.filter((c) => c.kind === 'lift' && c.use === use).reduce((s, c) => s + c.cars, 0);
  const served = dwellingLevels.length ? dwellingLevels : model.levels.filter((l) => l.level > 0 && !l.floor.roof);
  const minCars = (use) => (served.length ? Math.min(...served.map((l) => carsOf(l.floor, use))) : 0);
  const cars = minCars('passenger'), goods = Math.max(0, ...model.floors.map((f) => carsOf(f, 'goods'))), robots = Math.max(0, ...model.floors.map((f) => carsOf(f, 'robot')));
  const need = model.civic ? (topUsed > 0 ? 1 : 0) : liftsRequired({ householdsAbove, topHeight: topDwelling, storeys: lv.length });
  metrics.lifts = { cars, required: need, goods, robot: robots, householdsAbove, topHeight: round(topDwelling, 1) };
  if (cars < need) E('lift-count', `${cars} passenger lift car${cars === 1 ? '' : 's'} reach${cars === 1 ? 'es' : ''} the ${model.civic ? 'upper' : 'dwelling'} floors${goods + robots ? ` (the ${goods + robots} goods or robot car${goods + robots > 1 ? 's are' : ' is'} not counted)` : ''}; the rule of thumb asks for ${need} (${householdsAbove} households above ground, top dwelling floor at ${round(topDwelling, 1)} m, ${lv.length} storeys)`);
  const liftCores = [...new Map(model.floors.flatMap((f) => f.cores.filter((c) => c.kind === 'lift')).map((c) => [c.id, c])).values()];
  const fits = (c) => {
    const per = c.bbox.w >= c.bbox.h ? [c.bbox.w / c.cars, c.bbox.h] : [c.bbox.w, c.bbox.h / c.cars];
    const [cw, cd] = c.car;
    return (per[0] >= cw + 0.5 - 1e-6 && per[1] >= cd + 0.4 - 1e-6) || (per[1] >= cw + 0.5 - 1e-6 && per[0] >= cd + 0.4 - 1e-6);
  };
  for (const c of liftCores) if (!fits(c)) W('lift-shaft', `lift ${c.id}: a ${c.carName} car (${c.car[0]} x ${c.car[1]} m inside) needs a shaft about ${round(c.car[0] + 0.5, 1)} x ${round(c.car[1] + 0.4, 1)} m per car; ${round(c.bbox.w, 2)} x ${round(c.bbox.h, 2)} m is drawn for ${c.cars}`);
  const pax = liftCores.filter((c) => c.use === 'passenger');
  const accessibleAbove = above.some((l) => l.floor.units.some((p) => p.base.accessible || p.base.rooms.some((r) => r.accessible)));
  const careBuilding = !!b.care || model.floors.some((f) => f.spaces.some((s) => s.type === 'care') || f.furniture.some((it) => it.kind === 'bed.hospital')) || [...model.units.values()].some((u) => u.furniture.some((it) => it.kind === 'bed.hospital'));
  if (pax.length && pax.every((c) => c.car[0] < RULES.liftCarMin[0] - 1e-6 || c.car[1] < RULES.liftCarMin[1] - 1e-6)) E('lift-car', `no passenger lift has a car of ${RULES.liftCarMin[0]} x ${RULES.liftCarMin[1]} m, the least a wheelchair user and a companion need`);
  if (careBuilding && pax.length && !pax.some((c) => Math.max(...c.car) >= LIFT_CARS.stretcher[1] - 1e-6 && Math.min(...c.car) >= LIFT_CARS.stretcher[0] - 1e-6)) W('lift-car', `a building with care rooms or profiling beds should have one lift that takes a stretcher (car ${LIFT_CARS.stretcher[0]} x ${LIFT_CARS.stretcher[1]} m; a bed lift is ${LIFT_CARS.bed[0]} x ${LIFT_CARS.bed[1]} m): set car: 'stretcher' or car: 'bed' on a lift core and size its shaft`);
  const storeysUp = model.levels.filter((l) => l.level > 0 && !l.floor.roof).length;
  metrics.evacuationLift = liftCores.some((c) => c.evac);
  if (storeysUp >= 4 && pax.length && !metrics.evacuationLift && (accessibleAbove || model.civic || topUsed > 0)) W('evacuation-lift', `people who cannot use stairs live or meet ${storeysUp} storeys up and no lift is marked for evacuation: set evac: true on one passenger lift core (standby power, protected lobby)`);
  const stairCores = [...new Map(model.floors.flatMap((f) => f.cores.filter((c) => c.kind === 'stair')).map((c) => [c.id, c])).values()];
  if ((accessibleAbove || model.civic) && !model.sprinklered && stairCores.some((c) => !c.refuge)) W('refuge', `without sprinklers, each stair needs a refuge where a wheelchair user can wait: set refuge: true on ${names(stairCores.filter((c) => !c.refuge).map((c) => c.id))}`);

  // ---- daily destinations within reach of every front door (the brief's ~60 m, lift ride not counted)
  metrics.destinations = [];
  for (const dst of model.destinations) {
    const dfl = model.floors.find((f) => f.id === dst.floor) || model.floors.find((f) => f.spaces.some((s) => s.id === dst.space));
    const dsp = dfl && dfl.spaces.find((s) => s.id === dst.space);
    if (!dsp) { E('destination', `destination ${dst.id || dst.space}: no space "${dst.space}"${dst.floor ? ` on floor "${dst.floor}"` : ''}`); continue; }
    const gd = ctx.grids.get(dfl.id).g;
    // seeds: the destination's doors onto circulation; a door from another room counts through that room's own doors
    const ddoors = dfl.doors.filter((d) => (d.a === dsp.id || d.b === dsp.id));
    const seeds = [];
    for (const d of ddoors) {
      const other = d.a === dsp.id ? d.b : d.a;
      const osp = dfl.spaces.find((q) => q.id === other);
      if (osp && osp.walk) seeds.push([d.c, 0]);
      else if (osp) for (const d2 of dfl.doors.filter((q) => q !== d && (q.a === other || q.b === other))) { const o2 = dfl.spaces.find((q) => q.id === (d2.a === other ? d2.b : d2.a)); if (o2 && o2.walk) seeds.push([d2.c, dist(d.c, d2.c)]); }
    }
    if (!ddoors.length) for (const p of dsp.parts) seeds.push([centroid(p), 0]);
    const toDest = gd.field(seeds.map((q) => q[0]), seeds.map((q) => q[1]));
    const max = dst.max ?? RULES.destination;
    let worst = 0, worstWho = '', unreachable = 0;
    for (const fl of model.floors) {
      if (!fl.units.length) continue;
      const g = ctx.grids.get(fl.id).g;
      const liftsHere = fl.cores.filter((c) => c.kind === 'lift' && c.use === 'passenger' && dfl.cores.some((q) => q.id === c.id));
      const liftMaps = liftsHere.map((c) => {
        // from the lift on the destination floor to the destination: the smallest value of toDest among the cells at the lift door
        const thereF = gd.coreField(dfl.cores.find((q) => q.id === c.id));
        let there = Infinity;
        for (let q = 0; q < thereF.length; q++) if (thereF[q] < gd.step && toDest[q] < there) there = toDest[q];
        return { c, here: g.coreField(c), there };
      });
      for (const p of fl.units) for (const d of p.unit.doors.filter((q) => q.b === 'out' && !q.escape)) {
        const n = outwardOf(d, p.outline);
        const k = g.cellNear([d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]);
        if (k < 0) continue;
        let best = Infinity;
        if (fl === dfl) best = toDest[k];
        for (const lm of liftMaps) best = Math.min(best, lm.here[k] + lm.there);
        if (!isFinite(best)) { unreachable++; continue; }
        if (best > worst) { worst = best; worstWho = `${p.label} (${fl.name})`; }
      }
    }
    metrics.destinations.push({ id: dst.id || dst.space, name: dst.name || dsp.name, worst: round(worst, 1), from: worstWho, max, unreachable });
    if (unreachable) W('destination', `${dst.name || dsp.name}: ${unreachable} front door${unreachable > 1 ? 's have' : ' has'} no covered route to it by corridor and passenger lift`);
    if (worst > max + 0.05) (dst.require === false ? W : E)('destination', `${dst.name || dsp.name} is ${round(worst, 1)} m on foot from the front door of ${worstWho} (corridor to the lift, then lift to its door; the ride is not counted); the brief asks for daily destinations within about ${max} m`);
  }
  // somewhere to sit along the way, where the building is for people who need it
  if (b.seats || [...model.units.values()].some((u) => u.accessible)) {
    for (const fl of model.floors) {
      if (!(fl.units.length || model.destinations.some((d) => d.floor === fl.id))) continue;
      const seats = fl.furniture.filter((it) => it.lib.seat).map((it) => centroid(it.poly));
      let far = 0;
      for (const s of fl.spaces) if (s.walk && s.cat === 'circulation') for (const part of s.parts) for (const pt of [...part, centroid(part)]) { let m = Infinity; for (const q of seats) m = Math.min(m, dist(pt, q)); far = Math.max(far, m); }
      if (far > RULES.seatSpacing / 2 + 0.05) W('seat-spacing', `on ${fl.name} parts of the route are ${isFinite(far) ? round(far, 1) + ' m' : 'any distance'} from a seat; put a bench or chair at least every ${RULES.seatSpacing} m along corridors, galleries and landings`, `floor ${fl.id}`);
    }
  }

  // ---- sun: noon shade on gardens and courts, and outdoor space that is really roofed over
  const sun = sunStudy(model);
  metrics.sun = { latitude: sun.latitude, assumed: sun.assumed, spaces: sun.spaces.map((s) => ({ id: s.id, name: s.name, floor: s.floor, covered: round(s.covered, 2), winter: round(s.shade.winter, 2), equinox: round(s.shade.equinox, 2), summer: round(s.shade.summer, 2), sunnyHours: s.hours })) };
  if (sun.assumed && sun.spaces.length) W('latitude', 'building.latitude is not set, so the sun study assumed 45 degrees north; set latitude (and north)');
  let coveredOutdoor = 0;
  for (const s of sun.spaces) {
    const whereS = s.floor === 'site' ? `building ${model.id}` : `floor ${s.floor}`;
    if (s.covered > RULES.coveredShare) {
      coveredOutdoor += s.area * s.covered;
      if (s.declaredCovered !== true) W('covered-outdoor', `${s.name} (${s.id}) is typed as open-air but ${Math.round(s.covered * 100)}% of it has floors above; it is covered outdoor space, not open sky (set covered: true to accept that, and do not describe it as a garden under the sky)`, whereS);
    }
    if (s.sunny && s.shade.equinox > RULES.sunShade) W('sunny-but-shaded', `${s.name} (${s.id}) is described as sunny, but ${Math.round(s.shade.equinox * 100)}% of it is in shade at noon on the equinox (${Math.round(s.shade.winter * 100)}% in midwinter, ${Math.round(s.shade.summer * 100)}% at midsummer)`, whereS);
  }
  metrics.coveredOutdoor = round(coveredOutdoor);
  // which way each home's outdoor room faces
  metrics.terraces = {};
  for (const fl of model.floors) for (const p of fl.units) {
    const faces = new Set();
    for (const r of p.unit.rooms.filter((q) => q.outdoor)) for (let i = 0; i < r.poly.length; i++) {
      const a = r.poly[i], c = r.poly[(i + 1) % r.poly.length], len = dist(a, c);
      if (len < 1) continue;
      let n = [(c[1] - a[1]) / len, -(c[0] - a[0]) / len];
      const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (pointInPoly([m[0] + n[0] * 0.2, m[1] + n[1] * 0.2], r.poly, { strict: true })) n = [-n[0], -n[1]];
      // an open side: beyond the home's outline, and either off the plate or onto open-air space (not a party wall)
      const q = [m[0] + n[0] * 0.3, m[1] + n[1] * 0.3];
      if (pointInPoly(q, p.outline, { strict: true })) continue;
      const off = !fl.plate.some((pl) => pointInPoly(q, pl, { strict: true })) || fl.spaces.some((sp) => (sp.outdoor || sp.cat === 'void') && sp.parts.some((pp) => pointInPoly(q, pp, { strict: true })));
      if (off) faces.add(compassOf(n, model.north).name);
    }
    if (faces.size) {
      metrics.terraces[`${fl.id}:${p.label}`] = [...faces];
      if (sun.latitude > 23.5 && [...faces].every((f) => f.startsWith('north')) && p.part === 0) W('terrace-north', `${p.label}: its outdoor room faces ${[...faces].join(' and ')} only, so it gets no direct sun for most of the year`, `floor ${fl.id}`);
    }
  }
  // play visible from the kitchen, where children live
  if (model.children && !metrics.sightlines.length) W('play-not-shown', 'this building is for families, and no sightline is declared: show that play can be seen from a kitchen or living room with sightline(...)');

  // ---- metrics
  const H = Math.max(1, sch.households), R = Math.max(1, sch.residents);
  Object.assign(metrics, {
    privatePerHousehold: round(sch.perHousehold.private), commonsPerHousehold: round(sch.perHousehold.commons),
    privateOutdoorPerHousehold: round(sch.perHousehold.privateOutdoor), sharedOutdoorPerHousehold: round(sch.perHousehold.sharedOutdoor),
    outdoorPerHousehold: round(sch.perHousehold.outdoor), circulationPerHousehold: round(sch.perHousehold.circulation), openCirculationPerHousehold: round(sch.perHousehold.openCirculation),
    overheadPerHousehold: round(sch.perHousehold.overhead), grossPerHousehold: round(sch.perHousehold.gia), grossPerPerson: round(sch.perPerson.gia), pvPerHousehold: round(sch.perHousehold.pv),
    privatePerPerson: round(sch.total.private / R), commonsPerPerson: round(sch.total.commons / R), outdoorPerPerson: round((sch.total['private-outdoor'] + sch.total['shared-outdoor'] - sch.total.pv) / R),
    netToGross: round(sch.netToGross, 3), grossInternal: round(sch.total.gia), plateArea: round(sch.plateMax),
    circulationArea: round(sch.total.circulation), openCirculationArea: round(sch.total.openCirculation), overheadArea: round(sch.total.overhead + sch.total.unassigned),
    litShare: round(allArea ? litArea / allArea : 0, 3), storeys: lv.length, height: round(model.levels.reduce((m, l) => Math.max(m, l.z + l.floor.height), 0), 1),
    dualAspectRooms: Object.fromEntries(Object.entries(metrics.units).map(([k, v]) => [k, v.dualAspect])),
    maxHomeTravel: Math.max(0, ...Object.values(metrics.units).map((m) => m.homeTravel || 0)), civic: model.civic,
  });
  metrics.maxTravel = metrics.maxTravel ?? 0;
  metrics.maxDoorsPerLanding = metrics.maxDoorsPerLanding ?? 0;
  if (metrics.stairSeparation === Infinity) delete metrics.stairSeparation;
  void H; void TYPES; void opts;
  return { errors, warnings, metrics, model, sun };
}
