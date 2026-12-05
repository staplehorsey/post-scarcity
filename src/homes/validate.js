// Reference Homes: the validator. validateBuilding(b) -> { errors, warnings, metrics }.
// Every message is { rule, where, msg }. Rules, thresholds and their sources are documented in SCHEMA.md.
import {
  polyArea, bbox, centroid, pointInPoly, fastIn, polysOverlap, polyInside, areaOutside, overlapArea, sharedEdges, segDist, dist, round, rect, polyT, applyT,
  obb, isOrtho, diameter, sheetBearing,
} from './geom.js';
import { resolveBuilding, resolveUnit, floorView, PRIVATE_TARGET, COMMONS_TARGET, TYPES, LIFT_CARS } from './schema.js';
import { unitTravel, walkLevel, sightContext, castSight, sunStudy, occupancyOf, stairLength } from './analysis.js';
import { programmeReport, COMFORT, linkedRatios } from './programme.js';
import { tierReport, ACCESS, roundPeople } from './tiers.js';
import { symbolTest, floorSilhouette } from './symbol.js';

export const RULES = {
  privateTol: 0.01, commonsTol: 0.02,
  daylightFactor: 2.5, clearHeightDefault: 3.0, litDistance: 6.0,
  doorMin: 0.75, entryDoorMin: 0.9, accessibleDoorMin: 0.9, turn: 1.5,
  storageShare: 0.08, triangle: [4.0, 7.9],
  maxTravel: 45, maxDoorsPerLanding: 8,
  householdsPerLift: 60, twoLiftsFromDwellings: 30, twoLiftsAboveHeight: 18, storeysPerExtraLift: 20,
  bedAccess: 0.6, gridStep: 0.3, gridStepAngled: 0.25,
  // ---- phase H4a (sources in SCHEMA.md)
  homeTravel: 9, homeTravelCap: 38, totalTravel: 76, corridorWarn: 30, deadEndWarn: 7.5, deadEnd: 15, singleStairHeight: 11,
  stairSeparation: 1 / 3, exitSeparation: 1 / 3, twoExitsAbove: 49, threeExitsAbove: 500, fourExitsAbove: 1000, exitWidthPerPerson: 0.0051, exitDoorMin: 0.813, commonPath: 23,
  guardHeight: 1.1, walk: 0.75, walkAccessible: 0.9, chairPull: 0.45, bedAccessAccessible: 0.75, aisle: 1.0, aisleAccessible: 1.2,
  roomMinWidth: 2.4, roomMaxRatio: 2.5, stairRise: [0.15, 0.22], stairGoing: 0.22, stairWidth: 0.8, stairHeadroom: 2.0,
  corridorWidth: 1.2, partJoin: 1.2, peoplePerWc: 75, landingDaylight: 12, destination: 60, seatSpacing: 30, rampMax: 12, liftCarMin: [1.1, 1.4],
  sunShade: 0.5, coveredShare: 0.5, terraceNorth: 67.5, worktop: [[2, 4.33], [4, 4.73], [5, 5.63], [8, 6.73]],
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
  else if (multi && !front.some((d) => (d.lv ?? 0) === u.entryLevel)) E('no-entry', `entryLevel says the front door is on level ${u.entryLevel} of this home, but it is drawn on level ${front[0].lv ?? 0}: put entry(...) on the level the access deck is on, or correct entryLevel`);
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
    const best = Math.max(...outs.map((r) => obb(r.poly).h)); // the short side of the room at whatever angle it is drawn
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
    const ob = obb(r.poly), s = ob.h, l = ob.w;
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
    for (const up of tr.upper) if (!up.ok) E('duplex-escape', `level ${up.lv} of this home${up.below ? ', a flight below its front door,' : ''} has no escape of its own: protect the internal stair (protected: true on the stair rooms of ${up.flights > 1 ? 'every level it passes' : 'both levels'}, with sprinklers) or give the level its own exit`);
    metrics.entryLevel = u.entryLevel;
    // step-free, level by level: the entry level is level with the deck its door is on; every other level is a private flight away
    metrics.stepFreeLevels = u.parts.map((q, k) => k === u.entryLevel && !q.rooms.some((r) => r.level) && !q.doors.some((d) => d.step));
  }

  // ---- internal stairs of a multi-level home
  if (multi) {
    for (let k = 0; k + 1 < u.nLevels; k++) if (!u.stairLinks.some((l) => u.roomById.get(l.a).lv === k)) E('no-internal-stair', `levels ${k} and ${k + 1} are not joined: put a room of type 'stair' on both, one over the other`);
    for (const l of u.stairLinks) if (!l.aligned) E('stair-aligned', `stair rooms ${l.a} and ${l.b} do not sit exactly over one another; a stair needs the same footprint (and headroom) on both levels`);
    const h = u.floorToFloor;
    const risers = Math.ceil(h / RULES.stairRise[1] - 1e-9), run = (risers - 1) * RULES.stairGoing;
    for (const l of u.stairLinks) {
      const r = u.roomById.get(l.a);
      const ob = obb(r.poly), long = ob.w, short = ob.h;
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
/**
 * True when the floor's circulation or homes stand at an angle to the sheet: the travel grid then runs finer (0.25 m) and steps to
 * sixteen neighbours instead of eight, so a corridor at 16 degrees does not read 7% long (see SCHEMA.md, "Angled geometry").
 */
export function floorAngled(fl) {
  return fl.spaces.some((s) => s.walk && s.parts.some((q) => !isOrtho(q))) || fl.units.some((p) => p.tilt) || fl.cores.some((c) => !isOrtho(c.poly));
}
export function travelGrid(fl, step0 = null, extraWalk = [], opts = {}) {
  const angled = opts.angled ?? floorAngled(fl);
  const step = step0 ?? (angled ? RULES.gridStepAngled : RULES.gridStep);
  const b = fl.bbox, nx = Math.ceil(b.w / step) + 2, ny = Math.ceil(b.h / step) + 2;
  // neighbours: the eight round a cell, and on an angled floor the eight knight's moves as well (each passes between two cells, both of which must be floor)
  // (flat arrays: this is the inner loop of every distance field. MV: di, dj, then the two cells a knight's move passes between, or 9 for none)
  const mv = [], mc = [];
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) { mv.push(di, dj, 9, 9, 9, 9); mc.push((di && dj ? Math.SQRT2 : 1) * step); }
  if (angled) for (const [di, dj] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
    if (Math.abs(di) === 2) mv.push(di, dj, Math.sign(di), 0, Math.sign(di), dj); else mv.push(di, dj, 0, Math.sign(dj), di, Math.sign(dj));
    mc.push(Math.sqrt(5) * step);
  }
  const MV = Int8Array.from(mv), MC = Float64Array.from(mc), NM = MC.length;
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
  // an enclosed walk space (enclosed: true) has a wall to its walk neighbours: the grid crosses that line only at a door or opening
  // declared between the two (or anywhere, if they are joined by open())
  const anyEnclosed = walkSpaces.some((q) => q.enclosed);
  const passes = new Map();
  if (anyEnclosed) {
    const idx = new Map(walkSpaces.map((q, i) => [q.id, i]));
    for (const d of fl.doors || []) if (idx.has(d.a) && idx.has(d.b)) { const key = Math.min(idx.get(d.a), idx.get(d.b)) + ':' + Math.max(idx.get(d.a), idx.get(d.b)); (passes.get(key) || passes.set(key, []).get(key)).push({ c: d.c, r: d.w / 2 + step }); }
    for (const [a, b] of fl.opens || []) if (idx.has(a) && idx.has(b)) passes.set(Math.min(idx.get(a), idx.get(b)) + ':' + Math.max(idx.get(a), idx.get(b)), 'open');
  }
  const crossOk = (sa, sb, k) => {
    if (!anyEnclosed || sa === sb || !(walkSpaces[sa].enclosed || walkSpaces[sb].enclosed)) return true;
    const ps = passes.get(Math.min(sa, sb) + ':' + Math.max(sa, sb));
    if (!ps) return false;
    if (ps === 'open') return true;
    const c = at(k);
    return ps.some((q) => Math.hypot(c[0] - q.c[0], c[1] - q.c[1]) <= q.r);
  };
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
    for (const [k, v0] of seeds) { const v = Math.fround(v0); if (v < d[k]) { d[k] = v; push(k, v); } }
    while (hn) {
      const v = hv[0], k = hk[0];
      pop();
      if (v > d[k]) continue; // an out-of-date entry
      const i = k % nx, j = (k - i) / nx;
      for (let q = 0; q < NM; q++) {
        const o = q * 6, di = MV[o], dj = MV[o + 1];
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
        const kk = jj * nx + ii;
        if (walk[kk] < 0) continue;
        if (MV[o + 2] !== 9) { if (walk[(j + MV[o + 3]) * nx + i + MV[o + 2]] < 0 || walk[(j + MV[o + 5]) * nx + i + MV[o + 4]] < 0) continue; } // a knight's move passes between two cells
        else if (di && dj && (walk[j * nx + ii] < 0 || walk[jj * nx + i] < 0)) continue; // no corner cutting
        if (anyEnclosed && walk[kk] !== walk[k] && !crossOk(walk[k], walk[kk], k)) continue; // a wall between two walk spaces
        // rounded to the precision it is stored at, so an equal value is never taken for a shorter one
        const nv = Math.fround(v + MC[q]);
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
  const seedsNearPoly = (poly, reach = step * 0.75) => {
    const sb = bbox(poly), out = [];
    for (let j = Math.max(0, Math.floor((sb.y0 - y0) / step) - 2); j <= Math.min(ny - 1, Math.ceil((sb.y1 - y0) / step) + 2); j++) {
      for (let i = Math.max(0, Math.floor((sb.x0 - x0) / step) - 2); i <= Math.min(nx - 1, Math.ceil((sb.x1 - x0) / step) + 2); i++) {
        const k = j * nx + i;
        if (walk[k] < 0) continue;
        const c = [x0 + (i + 0.5) * step, y0 + (j + 0.5) * step];
        let near = Infinity;
        for (let e = 0; e < poly.length; e++) near = Math.min(near, segDist(c, poly[e], poly[(e + 1) % poly.length]));
        if (near <= reach) out.push([k, near]);
      }
    }
    // the grid's phase can leave the nearest row of cells just over three quarters of a step from the core's wall: look one step further
    if (!out.length && reach < step * 1.3) return seedsNearPoly(poly, step * 1.3);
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
      let best = -1, bv = map[k], bs = 0;
      if (!angled) {
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj;
          if ((!di && !dj) || ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const kk = jj * nx + ii;
          if (walk[kk] >= 0 && map[kk] < bv - 1e-6) { bv = map[kk]; best = kk; }
        }
      } else {
        // sixteen neighbours: follow the move the distance field was built with (the steepest fall per metre)
        for (let q = 0; q < NM; q++) {
          const o = q * 6, ii = i + MV[o], jj = j + MV[o + 1];
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const kk = jj * nx + ii;
          if (walk[kk] < 0 || !(map[kk] < map[k] - 1e-6)) continue;
          if (MV[o + 2] !== 9 && (walk[(j + MV[o + 3]) * nx + i + MV[o + 2]] < 0 || walk[(j + MV[o + 5]) * nx + i + MV[o + 4]] < 0)) continue;
          const slope = (map[k] - map[kk]) / MC[q];
          if (slope > bs + 1e-6) { bs = slope; best = kk; }
        }
      }
      if (best < 0) break;
      k = best; out.push(k);
    }
    return out;
  };
  return { stairs, maps, cellNear, walk, walkSpaces, nx, ny, x0, y0, step, field, coreField, trace, at, coreDoors, angled };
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
export function floorGraph(fl) {
  const adj = new Map();
  const add = (a, b) => { (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); (adj.get(b) || adj.set(b, new Set()).get(b)).add(a); };
  for (const s of fl.spaces) adj.set(s.id, adj.get(s.id) || new Set());
  for (const c of fl.cores) adj.set(c.id, adj.get(c.id) || new Set());
  for (const d of fl.doors) add(d.a, d.b);
  for (const [a, b] of fl.opens) add(a, b);
  const walks = fl.spaces.filter((s) => s.walk);
  for (let i = 0; i < walks.length; i++) for (let j = i + 1; j < walks.length; j++) {
    if (walks[i].enclosed || walks[j].enclosed) continue; // an enclosed space joins its neighbours only by its declared doors and open()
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
  // the overall diagonal: of the bounding box for a plate square to the sheet (as always), of the plate itself when it stands at an angle
  const diag = fl.plate.every((q) => isOrtho(q)) ? Math.hypot(fl.bbox.w, fl.bbox.h) : diameter(fl.plate);
  // ---- several structures on one floor (segments tied by bridges and by cores in the gaps): each is served by the stairs it holds or
  // touches and by those its people can walk to, across a bridge if need be. Every structure with homes or shared rooms needs two.
  const structs = fl.structures || [];
  const multi = structs.length > 1;
  const structName = (st) => {
    const c = [(st.bbox.x0 + st.bbox.x1) / 2, (st.bbox.y0 + st.bbox.y1) / 2], m = [(fl.bbox.x0 + fl.bbox.x1) / 2, (fl.bbox.y0 + fl.bbox.y1) / 2];
    const v = [c[0] - m[0], c[1] - m[1]];
    return `structure ${st.id + 1} of ${structs.length} (${Math.hypot(v[0], v[1]) < 0.08 * Math.hypot(fl.bbox.w, fl.bbox.h) ? 'in the middle' : 'to the ' + compassOf(v, model.north).name}, ${round(st.area, 0)} m2)`;
  };
  const serving = new Map(); // structure id -> Set of stair indices
  if (multi) {
    const near = (poly, st) => st.polys.some((q) => polysOverlap(poly, q, 0.02) || sharedEdges(poly, q, 0.6, 0.3).length > 0);
    for (const st of structs) {
      const set = new Set();
      stairs.forEach((c, i) => { if (near(c.poly, st)) set.add(i); });
      // where its people are: front doors, the doors of its shared rooms, and its circulation
      const anchors = [];
      for (const p of fl.units) if (structs.at(centroid(p.outline)) === st.id) for (const d of p.unit.doors.filter((q) => q.b === 'out')) { const n = outwardOf(d, p.outline); anchors.push([d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]); }
      for (const sp of fl.spaces) for (const part of sp.parts) if (structs.at(centroid(part)) === st.id) { if (sp.walk) anchors.push(centroid(part)); else if (sp.cat === 'commons') for (const d of fl.doors) if (d.a === sp.id || d.b === sp.id) anchors.push(d.c); }
      for (const a of anchors) { const k = g.cellNear(a, 1.2); if (k >= 0) g.maps.forEach((m, i) => { if (isFinite(m[k])) set.add(i); }); }
      st.occupied = fl.units.some((p) => structs.at(centroid(p.outline)) === st.id) || fl.spaces.some((sp) => sp.cat === 'commons' && sp.parts.some((part) => structs.at(centroid(part)) === st.id));
      serving.set(st.id, set);
      if (!fl.roof && st.occupied && stairs.length >= 2 && set.size < 2) E('two-stairs', `${structName(st)} can reach ${set.size} stair${set.size === 1 ? '' : 's'} (${[...set].map((i) => stairs[i].id).join(', ') || 'none'}); each structure needs two means of escape: two stairs of its own, or one and a bridge to another structure's`, where);
    }
    metrics.structures = Math.max(metrics.structures || 0, structs.length);
  }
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
    // daylight reaches a front door from the nearest point of any glass on the circulation, or of any open-air walk space (not only their centres),
    // and along the landing as well as in a straight line: a window round the corner of an L-shaped landing still lights it
    const nearSeg = (pt, a, c) => segDist(pt, a, c);
    const lightPts = [...circWindows.flatMap((w) => (w.p1 && w.p2 ? [w.p1, w.c, w.p2] : [w.c])), ...fl.spaces.filter((s) => s.walk && (s.open || s.outdoor)).flatMap((s) => s.parts.flatMap((p) => [...p, centroid(p)]))];
    const lightField = lightPts.length ? g.field(lightPts) : null;
    const daylit = (pt) => circWindows.some((w) => (w.p1 && w.p2 ? nearSeg(pt, w.p1, w.p2) : dist(pt, w.c)) <= RULES.landingDaylight)
      || fl.spaces.some((s) => s.walk && (s.open || s.outdoor) && s.parts.some((p) => pointInPoly(pt, p) || p.some((a, i) => nearSeg(pt, a, p[(i + 1) % p.length]) <= RULES.landingDaylight)))
      || (() => { if (!lightField) return false; const k = g.cellNear(pt); return k >= 0 && lightField[k] <= RULES.landingDaylight; })();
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
          // two stairs reached by circulation alone are the two means of escape: a further stair that happens to lie beyond a shared room is a bonus, not a route
          const stairsByCirculation = stairs.filter((c) => strict.has(c.id)).length;
          for (const [what, list] of need) {
            if (!list.length || list.some((c) => strict.has(c.id))) continue;
            if (what.startsWith('stair') && stairsByCirculation >= 2) continue;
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
        // a declared second exit (escape: true) that opens onto circulation reaching another stair is a second means of escape
        const reach = new Set(ds.map((x) => x.i));
        for (const e of escapes.filter((q) => q.escape)) {
          const ne = outwardOf(e, p.outline), ke = g.cellNear([e.c[0] + ne[0] * 0.35, e.c[1] + ne[1] * 0.35]);
          if (ke >= 0) g.maps.forEach((m, i) => { if (isFinite(m[ke])) reach.add(i); });
        }
        if (stairs.length >= 2) {
          if (ds.length < 2 && reach.size >= 2) { /* two stairs, one by the front door and one by the escape door: no shared route to measure */ }
          else if (ds.length < 2) {
            const msg = `unit ${p.label}: only one stair can be reached from the front door`;
            if (ctx.topDwelling > RULES.singleStairHeight) E('one-escape', `${msg}; above ${RULES.singleStairHeight} m every home needs two stairs it can reach by separate routes`, where); else W('one-escape', msg, where);
          } else {
            // how far the two routes run together before they part
            const p1 = g.trace(g.maps[ds[0].i], k), p2 = g.trace(g.maps[ds[1].i], k);
            let shared = 0, run = 0;
            // on an angled floor the two traces are compared by distance walked, since their cells are not laid down at one pace
            if (g.angled) {
              let j2 = 0, run2 = 0;
              for (let i = 1; i < p1.length; i++) {
                run += dist(g.at(p1[i - 1]), g.at(p1[i]));
                while (j2 + 1 < p2.length && run2 + dist(g.at(p2[j2]), g.at(p2[j2 + 1])) <= run + 1e-6) { run2 += dist(g.at(p2[j2]), g.at(p2[j2 + 1])); j2++; }
                if (dist(g.at(p1[i]), g.at(p2[j2])) > 0.95) break;
                shared = run;
              }
            } else for (let i = 0; i < Math.min(p1.length, p2.length); i++) { if (dist(g.at(p1[i]), g.at(p2[i])) > 0.95) break; shared = i * g.step; }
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
    // one floor, one structure: every stair against the floor's diagonal. Several structures: each against its own diagonal ("the building
    // or area to be served", IBC 1007.1.1), with the stairs that serve it, its own or reached across a bridge
    const cases = multi ? structs.filter((st) => st.occupied && serving.get(st.id).size >= 2).map((st) => ({ idx: [...serving.get(st.id)], dg: st.diag, what: structName(st), of: 'that structure' })) : [{ idx: stairs.map((_, i) => i), dg: diag, what: null, of: 'the floor' }];
    let ratedGrid;
    for (const cs of cases) {
      let far = 0;
      for (const i of cs.idx) for (const j of cs.idx) if (i < j) for (const a of pos(stairs[i])) for (const b of pos(stairs[j])) far = Math.max(far, dist(a, b));
      metrics.stairSeparation = Math.min(metrics.stairSeparation ?? Infinity, round(far, 1));
      if (far >= cs.dg * RULES.stairSeparation - 0.05) continue;
      // IBC 1007.1.1 exception 1: stairs joined by a 1-hour rated corridor are measured along the shortest line of travel within that corridor
      const ratedSpaces = fl.spaces.filter((s) => s.walk && s.cat === 'circulation' && !s.open && !s.outdoor && s.rated === true);
      let along = 0;
      if (ratedSpaces.length) {
        const gr = ratedGrid || (ratedGrid = travelGrid({ ...fl, spaces: ratedSpaces }, null, [], { angled: g.angled }));
        for (const i of cs.idx) for (const j of cs.idx) if (i < j) {
          // from the door (or edge) of one stair to the door (or edge) of the other, inside the rated corridor only
          const mi = gr.maps[gr.stairs.indexOf(stairs[i])], mj = gr.maps[gr.stairs.indexOf(stairs[j])];
          let dmin = Infinity;
          for (let k = 0; k < mi.length; k++) if (mj[k] <= gr.step && mi[k] < dmin) dmin = mi[k];
          if (isFinite(dmin)) along = Math.max(along, dmin);
        }
      }
      if (along) metrics.stairSeparationAlongCorridor = Math.min(metrics.stairSeparationAlongCorridor ?? Infinity, round(along, 1));
      if (along < cs.dg * RULES.stairSeparation - 0.05) E('stair-separation', `${cs.what ? cs.what + ': its' : 'the'} stairs are at most ${round(far, 1)} m apart in a straight line${along ? ` and ${round(along, 1)} m apart along the rated corridor that joins them` : ''}; two means of escape must be at least a third of ${cs.of === 'the floor' ? "the floor's" : "that structure's"} diagonal apart (${round(cs.dg * RULES.stairSeparation, 1)} m of ${round(cs.dg, 1)} m). Stairs joined by a 1-hour fire-rated corridor may be measured along it (IBC 1007.1.1 exception 1): mark the corridor spaces rated: true, or set ratedCorridors: true on the floor or building`, where);
    }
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
    // widths are those of each part's own rectangle, at whatever angle it runs
    const widths = s.parts.filter((p) => polyArea(p) > 1.5).map((p) => obb(p).h);
    // a strip narrower than the limit only matters when it is not just a sliver beside a wider part
    const narrow = s.parts.filter((p) => { const b = obb(p); return b.h < RULES.corridorWidth - 1e-6 && b.w > 2.4 && !s.parts.some((q) => q !== p && sharedEdges(p, q, 0.01, 2.4).length); });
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
      const dg = s.parts.every((q) => isOrtho(q)) ? Math.hypot(s.bbox.w, s.bbox.h) : diameter(s.parts); // the room's own diagonal when it stands at an angle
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
    for (const l of lifts) if (touch(sl.poly, l.poly)) {
      const note = sl.buffer || l.buffer;
      if (note) ctx.sound.push({ kind: 'wall', floor: fl.id, sleep: sl.label, loud: `lift ${l.id}`, note });
      else E('bedroom-lift', `${sl.label} shares a wall with lift ${l.id}; move one of them, put a buffer room between, or declare the wall build-up with buffer: '...' on the bedroom or on the lift core`, where);
    }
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
    // the walk starts in the circulation, on walkable roof gardens and courts, and just inside every door from outside:
    // a pavilion on a roof, or a shop with only a street door, is entered from there
    const rooms = fl.spaces.filter((s) => s.cat !== 'void' && (!s.outdoor || s.walk)).map((s) => ({ id: s.id, parts: s.parts, name: s.name }));
    const seeds = fl.spaces.filter((s) => s.walk).flatMap((s) => s.parts.map((p) => centroid(p)));
    for (const d of fl.doors) if (d.b === 'out' || d.a === 'out') { const sp = spaceById.get(d.a === 'out' ? d.b : d.a); if (!sp) continue; for (const sg of [-1, 1]) { const q = [d.c[0] + d.n[0] * 0.5 * sg, d.c[1] + d.n[1] * 0.5 * sg]; if (sp.parts.some((p) => pointInPoly(q, p))) seeds.push(q); } }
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

/** The vote recorded on a floor state: { ok, year, by, tally: { for, against, abstain } | null, text }. */
export function voteOf(st) {
  const year = Number(st.voted), ok = Number.isFinite(year) && year > 1900 && year < 3000;
  let tally = null;
  const t = st.tally;
  if (Array.isArray(t)) tally = { for: t[0], against: t[1] ?? 0, abstain: t[2] ?? 0 };
  else if (t && typeof t === 'object') tally = { for: t.for ?? t.yes ?? 0, against: t.against ?? t.no ?? 0, abstain: t.abstain ?? 0 };
  else if (typeof t === 'string') tally = { text: t };
  const tt = !tally ? '' : tally.text ? tally.text : `${tally.for} to ${tally.against}${tally.abstain ? `, ${tally.abstain} not voting` : ''}`;
  return { ok, year: ok ? year : null, by: st.by || null, tally, text: ok ? `Voted in ${year}${st.by ? ` by ${st.by}` : ''}${tt ? ` (${tt})` : ''}` : '' };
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

  // ---- homes on several levels must be stacked: each part over the one below, on consecutive levels, counted from the level the front
  // door is on (unit.entryLevel: 0 for a maisonette entered at the bottom; 1 for a home entered from a deck with rooms a flight down)
  for (const l of model.levels) for (const p of l.floor.units) {
    if (p.base.nLevels < 2) continue;
    const e = p.base.entryLevel;
    if (p.isEntry) {
      for (let k = 0; k < p.base.nLevels; k++) {
        if (k === e) continue;
        const up = model.levels.find((q) => q.level === l.level + k - e);
        if (!up || !up.floor.units.some((q) => q.key === p.key && q.part === k)) E('duplex-stack', `${p.label} on level ${l.level}: level ${k} of unit ${p.base.id} is not placed directly ${k > e ? 'above' : 'below'} it on level ${l.level + k - e} (place('${p.base.id}', { at: [${p.at}], part: ${k} }) with the same at, rot and mirror)`, `floor ${l.floor.id}`);
      }
    } else {
      const home = model.levels.find((q) => q.level === l.level - p.part + e);
      if (!home || !home.floor.units.some((q) => q.key === p.key && q.isEntry)) E('duplex-stack', `${p.label} on level ${l.level} is level ${p.part} of unit ${p.base.id} with no entry level ${p.part > e ? 'beneath' : 'above'} it on level ${l.level - p.part + e}`, `floor ${l.floor.id}`);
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

  // ---- a state that redraws a floor's rooms keeps the floor's area: the budgets are those of the floor type
  for (const fl of model.floors) for (const st of fl.states.filter((q) => Array.isArray(q.spaces))) {
    const v = floorView(model, fl.id, { state: st.id });
    const whereS = `floor ${fl.id}, state ${st.id}`;
    for (const i of v.stateIssues || []) E(i.rule || 'schema', i.msg, whereS);
    const sum = (f, cat) => f.spaces.filter((q) => q.cat === cat).reduce((a, q) => a + q.area, 0);
    for (const cat of ['commons', 'circulation']) { const a0 = sum(fl, cat), a1 = sum(v, cat); if (Math.abs(a1 - a0) > 1) E('state-area', `the state "${st.name || st.id}" draws ${round(a1)} m2 of ${cat} where the floor type has ${round(a0)} m2; a re-fit may move walls but not change what the floor counts for`, whereS); }
    for (let i = 0; i < v.spaces.length; i++) for (let j = i + 1; j < v.spaces.length; j++) { let ov = 0; for (const a of v.spaces[i].parts) for (const c of v.spaces[j].parts) if (polysOverlap(a, c, 0.01)) ov += overlapArea(a, c); if (ov > 0) E('space-overlap', `space ${v.spaces[i].id} and space ${v.spaces[j].id} overlap by ${round(ov, 2)} m2`, whereS); }
  }

  // ---- the plan as a figure: no floor, roof or ground plan may draw the banned symbol (symbol.js; docs/homes/massing-study.md)
  metrics.symbols = [];
  {
    const seenSil = new Map();
    for (const fl of model.floors.slice().sort((p, q) => p.from - q.from)) {
      const sil = floorSilhouette(fl), key = JSON.stringify([sil.polys, sil.holes]);
      let r = seenSil.get(key);
      if (!r) { r = { test: symbolTest(sil.polys, sil.holes), floors: [] }; seenSil.set(key, r); }
      r.floors.push(fl);
    }
    for (const { test: tt, floors: fls } of seenSil.values()) {
      const what = fls.map((f) => `${f.name}${f.roof ? ' (the roof)' : f.levelList.includes(0) ? ' (the ground floor)' : ''}`);
      metrics.symbols.push({ floors: fls.map((f) => f.id), rot4: round(tt.rot[4], 2), rot3: round(tt.rot[3], 2), rot2: round(tt.rot[2], 2), mirror: round(tt.mirror, 2), arms: tt.arms, banned: tt.banned, flags: tt.flags });
      const nums = `turned 90 degrees it matches itself ${Math.round(tt.rot[4] * 100)}%, turned 120 degrees ${Math.round(tt.rot[3] * 100)}%, its best mirror image only ${Math.round(tt.mirror * 100)}%, ${tt.arms} arms`;
      const whereS = `floor ${fls[0].id}`;
      if (tt.banned) E('plan-symbol', `the outline of ${names(what, 3)} is a banned figure: four arms hooked in one rotational sense (${nums}). Seen from the air and on every sign it reads as a swastika. Give the plan a mirror axis (arms on the centre lines, or handed in pairs), or fewer than four arms`, whereS);
      else for (const fg of tt.flags) W('plan-symbol', `the outline of ${names(what, 3)} is ${fg} (${nums}); look at it as a symbol before building it`, whereS);
    }
  }

  // ---- the two kinds of shared space (tiers.js; HOMES_SPEC.md "Two kinds of shared space")
  const tiers = tierReport(model);
  const tiered = tiers.declared;
  metrics.tiers = { declared: tiers.declared, complete: tiers.complete, residentsArea: round(tiers.area.residents), openArea: round(tiers.area.open), undeclaredArea: round(tiers.area.undeclared),
    residentsPerHousehold: tiers.perHousehold ? round(tiers.perHousehold.residents) : null, openPerHousehold: tiers.perHousehold ? round(tiers.perHousehold.open) : null,
    split: tiers.split ? { residents: round(tiers.split.residents, 3), open: round(tiers.split.open, 3) } : null, venues: tiers.summary.venues, neighbours: tiers.summary.neighbours, summary: tiers.summary.line,
    open: tiers.open.map((v) => ({ venue: v.service || v.use, level: v.level, label: v.label, rooms: v.rooms.map((r) => r.id), people: Math.round(v.people), walkMinutes: v.walkMinutes, drawn: round(v.drawn), required: round(v.required), ratio: round(v.ratio, 2),
      visitsDay: round(v.visitsDay, 1), peakVisits: round(v.peakVisits, 1), capacity: round(v.capacity, 1), utilAvg: round(v.utilAvg, 3), utilPeak: round(v.utilPeak, 3), status: v.status, average: v.average, peakDay: v.peakDay, verdict: v.verdict, basis: v.basis })),
    demand: tiers.demand.map((v) => ({ venue: v.service, level: v.level, label: v.label, holds: v.holds, count: v.count, rooms: v.rooms.map((r) => r.id), drawn: round(v.drawn), standard: round(v.standard), ratio: round(v.ratio, 2), catchment: Math.round(v.catchment) })),
    abundance: tiers.abundance.map((v) => ({ venue: v.id, name: v.name, family: v.family, capacity: v.capacity, holds: v.holds, rooms: v.rooms.map((r) => r.id), drawn: round(v.drawn), standard: v.standard, ratio: round(v.ratio, 2), source: v.source ? v.source.url : null, basis: v.basis })),
    demandArea: round(tiers.area.demand || 0), abundanceArea: round(tiers.area.abundance || 0), legacyArea: round(tiers.area.legacy || 0) };
  if (tiered) {
    const byFloorA = new Map();
    for (const q of tiers.missing) (byFloorA.get(q.floor) || byFloorA.set(q.floor, []).get(q.floor)).push(q.name);
    for (const [fid, list] of byFloorA) E('no-access', `${list.length} shared room${list.length > 1 ? 's do' : ' does'} not say which kind of shared space ${list.length > 1 ? 'they are' : 'it is'} (${names(list)}): add access: 'residents' (private to the people who live here, re-fitted by their vote) or access: 'open' (a local venue neighbours come to) to the space or its floor`, `floor ${fid}`);
    for (const q of tiers.invalid) E('no-access', `${q.name} (${q.id}): access: '${q.access}' is not one of ${ACCESS.map((a) => `'${a}'`).join(' | ')}`, `floor ${q.floor}`);
    for (const q of tiers.errors) E('open-catchment', q.msg, `floor ${q.floor}`);
    // phase H6 (abundance.js): demand venues are whole standard venues of the block's list; long-tail venues match the catalogue
    for (const q of tiers.findings) (q.level === 'error' ? E : W)(q.rule, q.msg, q.floor ? `floor ${q.floor}` : `building ${model.id}`);
    for (const v of tiers.open) {
      const whereV = v.rooms.length === 1 ? `floor ${v.rooms[0].floor}` : `building ${model.id}`;
      const what = `${v.rooms.length > 1 ? `${v.rooms.length} open rooms (${names(v.rooms.map((r) => r.name), 3)})` : `${v.rooms[0].name} (${v.rooms[0].id})`}: ${round(v.drawn)} m2 drawn as an open ${v.label.toLowerCase()} for ${Math.round(v.people).toLocaleString('en-US')} people${v.minutes ? ` within ${v.minutes} minutes` : ''}`;
      const use = `about ${round(v.visitsDay, v.visitsDay < 10 ? 1 : 0)} ${v.unit} on an average day and ${round(v.peakVisits, v.peakVisits < 10 ? 1 : 0)} on a peak day, against a comfortable capacity of ${round(v.capacity, v.capacity < 10 ? 1 : 0)} (${Math.round(v.utilAvg * 100)}% and ${Math.round(v.utilPeak * 100)}%: ${v.status})`;
      if (v.overCatchment) W('open-catchment', `${v.rooms[0].name} (${v.rooms[0].id}) says it serves ${Math.round(v.people).toLocaleString('en-US')} people within ${v.walkMinutes} minutes' walk, but only about ${roundPeople(v.overCatchment).toLocaleString('en-US')} live that near at the city's density`, whereV);
      if (v.verdict === 'fits') continue;
      if (v.why) { (metrics.tiers.waived = metrics.tiers.waived || []).push({ rooms: v.rooms.map((r) => r.id), ratio: round(v.ratio, 2), why: v.why }); continue; }
      if (v.verdict === 'undersubscribed') W('open-undersubscribed', `${what}; ${use}. Busy but comfortable would be ${round(v.required)} m2 (the band is ${round(v.band[0])} to ${round(v.band[1])} m2): it is ${round(v.ratio, 2)} times that, and would take about ${roundPeople(v.fillsAt ?? 0).toLocaleString('en-US')} people to fill. Serve a wider catchment, make it smaller, or say why with programmeWhy`, whereV);
      else (v.status === 'turned-away' ? E : W)('programme-undersized', `${what}; ${use}. Busy but comfortable needs ${round(v.required)} m2 (the band is ${round(v.band[0])} to ${round(v.band[1])} m2): it is ${round(v.ratio, 2)} times that. Make it larger, or declare the smaller catchment it really serves`, whereV);
    }
    // can a neighbour reach every open room from the street without passing front doors?
    for (const q of openThroughHomes(model)) E('open-through-homes', q.msg, `floor ${q.floor}`);
  } else if (!model.civic && sch.households && tiers.missing.length) {
    W('no-access', `no shared room says which kind of shared space it is (${tiers.missing.length} rooms). HOMES_SPEC.md, "Two kinds of shared space": every shared room is either access: 'residents' (private to the people who live here, sized for them at the high scenario and re-fitted by their vote) or access: 'open' (a local venue with a declared catchment). Until they say, the rooms are judged against the residents alone`);
  }

  // ---- space programming: does each shared room fit the people it serves? (programme.js; SCHEMA.md "Space programming")
  // In a building that declares the two tiers this is the residents' tier: their rooms at the HIGH scenario against need itself.
  const prog = tiered ? tiers.residents : programmeReport(model);
  metrics.programme = { scenario: prog.scenario, tier: tiered ? 'residents' : null, generosity: round(prog.generosity, 2), totals: Object.fromEntries(Object.entries(prog.totals).map(([k, v]) => [k, typeof v === 'number' ? round(v, 2) : v])), undeclared: prog.undeclared.length, waived: [],
    groups: prog.groups.map((g) => ({ use: g.use, label: g.label, serves: g.serves, users: g.users, unit: g.unit, required: round(g.required), balanced: round(g.balanced), drawn: round(g.drawn), ratio: round(g.ratio, 2), verdict: g.verdict, rooms: g.rooms.length, times: g.times, fillsAt: g.fillsAt })),
    linked: prog.linked.map((l) => ({ rule: l.rule, floor: l.floor, need: round(l.need), have: round(l.have), ratio: l.ratio == null ? null : round(l.ratio, 2), verdict: l.verdict })) };
  const byFloorU = new Map();
  for (const u of prog.undeclared) (byFloorU.get(u.floor) || byFloorU.set(u.floor, []).get(u.floor)).push(u.name);
  for (const [fid, list] of byFloorU) W('no-population', `${list.length} shared room${list.length > 1 ? 's do' : ' does'} not say who ${list.length > 1 ? 'they serve' : 'it serves'} (${names(list)}): add serves: 'floor' | 'neighbourhood' | 'building' | 'public' (or { catchment, households }) to the space, the floor or the building, so its size can be checked against the people`, `floor ${fid}`);
  for (const g of prog.groups) {
    if (!g.declared || g.verdict === 'fits') continue;
    const big = g.ratio > 1, far = g.ratio > COMFORT.error.value || g.ratio < 1 / COMFORT.error.value;
    const whereG = g.rooms.length === 1 ? `floor ${g.rooms[0].floor}` : `building ${model.id}`;
    const what = `${g.rooms.length > 1 ? `${g.rooms.length} rooms (${names(g.rooms.map((r) => r.name), 3)})` : `${g.rooms[0].name} (${g.rooms[0].id})`}: ${round(g.drawn)} m2 drawn as ${g.label.toLowerCase()} for ${g.serves}`;
    const basis = g.absolute || g.lowerOnly ? `the standard asks for ${round(g.required)} m2 (${round(g.users, 1)} ${g.unit})` : `about ${g.users} ${g.unit} at the peak hour need ${round(g.required)} m2; at the building's generosity of ${round(prog.generosity, 1)}x that is ${round(g.balanced)} m2`;
    const msg = `${what}; ${basis}. It is ${round(g.ratio, 2)} times its share${big ? `; it would take about ${g.fillsAt?.toLocaleString('en-US') ?? 'many more'} people to use it at that rate` : ''}`;
    if (g.why) { metrics.programme.waived.push({ use: g.use, rooms: g.rooms.map((r) => r.id), ratio: round(g.ratio, 2), why: g.why }); continue; }
    if (tiered && big) {
      // a residents' room is sized for the residents at the high scenario with the comfort band, no bigger
      W('residents-oversized', `${what}, as a residents' room; at the high scenario about ${g.users} ${g.unit} need ${round(g.required)} m2 (the band is ${round(g.required * COMFORT.under.value)} to ${round(g.required * COMFORT.over.value)} m2): it is ${round(g.ratio, 2)} times its need${g.fillsAt ? `, and would take about ${roundPeople(g.fillsAt).toLocaleString('en-US')} residents to fill` : ''}. Make it smaller, open it to the neighbourhood (access: 'open' with a catchment), or say why with programmeWhy`, whereG);
      continue;
    }
    (far ? E : W)(big ? 'programme-oversized' : 'programme-undersized', msg, whereG);
  }
  const whyOf = (fid) => { const f = model.floors.find((q) => q.id === fid); return (f && f.spec.programmeWhy) || b.programmeWhy || null; };
  for (const l of prog.linked) {
    if (l.verdict === 'fits' || (l.lowerOnly && l.ratio >= COMFORT.under.value)) continue;
    const why = whyOf(l.floor);
    if (why) { metrics.programme.waived.push({ rule: l.rule, floor: l.floor, ratio: l.ratio == null ? null : round(l.ratio, 2), why }); continue; }
    const L = linkedRatios[l.rule];
    const have = l.haveRooms.length ? `${round(l.have)} m2 is drawn (${names(l.haveRooms, 3)})` : 'none is drawn on this floor';
    const detail = l.rule === 'changing' ? `${l.places} changing places, ${round(l.need)} m2` : l.rule === 'kitchen' ? `${round(l.need)} m2 of kitchen for ${l.seats} seats` : l.rule === 'foyer' ? `${round(l.need)} m2 of foyer, bar and cafe for ${Math.round(l.seats)} seats` : `${round(l.need)} m2 of store`;
    W('linked-ratio', `${L.label}: ${names(l.of, 3)} ask${l.of.length === 1 ? 's' : ''} for ${detail}; ${have} (${l.ratio == null ? 'no ratio' : round(l.ratio, 2) + ' times'}). ${L.formula}`, l.floor === 'building' ? `building ${model.id}` : `floor ${l.floor}`);
  }

  // ---- lifts: the count is passenger lifts; goods and robot lifts are listed separately (lead's ruling 4)
  const householdsAbove = above.reduce((s, l) => s + l.floor.units.filter((p) => p.isEntry).reduce((a, p) => a + p.base.households, 0), 0);
  const carsOf = (f, use) => f.cores.filter((c) => c.kind === 'lift' && c.use === use).reduce((s, c) => s + c.cars, 0);
  const served = dwellingLevels.length ? dwellingLevels : model.levels.filter((l) => l.level > 0 && !l.floor.roof);
  const minCars = (use) => (served.length ? Math.min(...served.map((l) => carsOf(l.floor, use))) : 0);
  const cars = minCars('passenger'), goods = Math.max(0, ...model.floors.map((f) => carsOf(f, 'goods'))), robots = Math.max(0, ...model.floors.map((f) => carsOf(f, 'robot')));
  const need = model.civic ? (topUsed > 0 ? 1 : 0) : liftsRequired({ householdsAbove, topHeight: topDwelling, storeys: lv.length });
  metrics.lifts = { cars, required: need, goods, robot: robots, householdsAbove, topHeight: round(topDwelling, 1) };
  if (cars < need) E('lift-count', `${cars} passenger lift car${cars === 1 ? '' : 's'} reach${cars === 1 ? 'es' : ''} the ${model.civic ? 'upper' : 'dwelling'} floors${goods + robots ? ` (the ${goods + robots} goods or robot car${goods + robots > 1 ? 's are' : ' is'} not counted)` : ''}; the rule of thumb asks for ${need} (${householdsAbove} households above ground, top dwelling floor at ${round(topDwelling, 1)} m, ${lv.length} storeys)`);
  const liftCores = [...new Map(model.floors.flatMap((f) => f.cores.filter((c) => c.kind === 'lift')).map((c) => [c.id, c])).values()];
  const fits = (c) => {
    const ob = obb(c.poly); // the shaft's own rectangle: a lift core may stand at an angle
    const per = [ob.w / c.cars, ob.h];
    const [cw, cd] = c.car;
    return (per[0] >= cw + 0.5 - 1e-6 && per[1] >= cd + 0.4 - 1e-6) || (per[1] >= cw + 0.5 - 1e-6 && per[0] >= cd + 0.4 - 1e-6);
  };
  for (const c of liftCores) if (!fits(c)) W('lift-shaft', `lift ${c.id}: a ${c.carName} car (${c.car[0]} x ${c.car[1]} m inside) needs a shaft about ${round(c.car[0] + 0.5, 1)} x ${round(c.car[1] + 0.4, 1)} m per car; ${round(obb(c.poly).w, 2)} x ${round(obb(c.poly).h, 2)} m is drawn for ${c.cars}`);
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
    // one space, or the nearest of several: space: 'bath' | ['bath-east', 'bath-west'] (spaces: [...] is the same); each may be on its own floor
    const ids = [dst.spaces ?? dst.space].flat().filter(Boolean);
    const alts = [];
    for (const id of ids) {
      const dfl = (typeof dst.floor === 'string' && model.floors.find((f) => f.id === dst.floor && f.spaces.some((s) => s.id === id))) || model.floors.find((f) => f.spaces.some((s) => s.id === id));
      const dsp = dfl && dfl.spaces.find((s) => s.id === id);
      if (!dsp) { E('destination', `destination ${dst.id || id}: no space "${id}"${typeof dst.floor === 'string' ? ` on floor "${dst.floor}"` : ''}`); continue; }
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
      alts.push({ dfl, dsp, gd, toDest: gd.field(seeds.map((q) => q[0]), seeds.map((q) => q[1])) });
    }
    if (!alts.length) continue;
    const dname = dst.name || (alts.length > 1 ? `the nearest of ${names(alts.map((q) => q.dsp.name))}` : alts[0].dsp.name);
    const max = dst.max ?? RULES.destination;
    let worst = 0, worstWho = '', unreachable = 0;
    for (const fl of model.floors) {
      if (!fl.units.length) continue;
      const g = ctx.grids.get(fl.id).g;
      const routes = alts.map(({ dfl, gd, toDest }) => ({ dfl, toDest, liftMaps: fl.cores.filter((c) => c.kind === 'lift' && c.use === 'passenger' && dfl.cores.some((q) => q.id === c.id)).map((c) => {
        // from the lift on the destination floor to the destination: the smallest value of toDest among the cells at the lift door
        const thereF = gd.coreField(dfl.cores.find((q) => q.id === c.id));
        let there = Infinity;
        for (let q = 0; q < thereF.length; q++) if (thereF[q] < gd.step && toDest[q] < there) there = toDest[q];
        return { c, here: g.coreField(c), there };
      }) }));
      for (const p of fl.units) for (const d of p.unit.doors.filter((q) => q.b === 'out' && !q.escape)) {
        const n = outwardOf(d, p.outline);
        const k = g.cellNear([d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]);
        if (k < 0) continue;
        let best = Infinity;
        for (const rt of routes) {
          if (fl === rt.dfl) best = Math.min(best, rt.toDest[k]);
          for (const lm of rt.liftMaps) best = Math.min(best, lm.here[k] + lm.there);
        }
        if (!isFinite(best)) { unreachable++; continue; }
        if (best > worst) { worst = best; worstWho = `${p.label} (${fl.name})`; }
      }
    }
    metrics.destinations.push({ id: dst.id || ids.join('|'), name: dname, worst: round(worst, 1), from: worstWho, max, unreachable, nearestOf: alts.length });
    if (unreachable) W('destination', `${dname}: ${unreachable} front door${unreachable > 1 ? 's have' : ' has'} no covered route to it by corridor and passenger lift`);
    if (worst > max + 0.05) (dst.require === false ? W : E)('destination', `${dname} is ${round(worst, 1)} m on foot from the front door of ${worstWho} (corridor to the lift, then lift to its door; the ride is not counted); the brief asks for daily destinations within about ${max} m`);
  }
  // somewhere to sit along the way, where the building is for people who need it
  if (b.seats || [...model.units.values()].some((u) => u.accessible)) {
    for (const fl of model.floors) {
      if (!(fl.units.length || model.destinations.some((d) => d.floor === fl.id))) continue;
      const seats = fl.furniture.filter((it) => it.lib.seat).map((it) => centroid(it.poly));
      let far = 0;
      for (const s of fl.spaces) if (s.walk && s.cat === 'circulation') for (const part of s.parts) for (const pt of [...part, centroid(part)]) { let m = Infinity; for (const q of seats) m = Math.min(m, dist(pt, q)); far = Math.max(far, m); }
      // a seat every seatSpacing m along a route leaves no point more than half that from one: the limit tested is seatSpacing / 2, and the
      // message says so (it read "21.8 m from a seat ... at least every 30 m", which looked like a warning under its own limit)
      if (far > RULES.seatSpacing / 2 + 0.05) W('seat-spacing', `on ${fl.name} parts of the route are ${isFinite(far) ? round(far, 1) + ' m' : 'any distance'} from the nearest seat, more than ${RULES.seatSpacing / 2} m: a bench or chair at least every ${RULES.seatSpacing} m along corridors, galleries and landings leaves nobody more than ${RULES.seatSpacing / 2} m from one`, `floor ${fl.id}`);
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
  metrics.terraces = {}; metrics.terraceBearings = {};
  for (const fl of model.floors) for (const p of fl.units) {
    const faces = new Set(), bearings = [];
    for (const r of p.unit.rooms.filter((q) => q.outdoor)) for (let i = 0; i < r.poly.length; i++) {
      const a = r.poly[i], c = r.poly[(i + 1) % r.poly.length], len = dist(a, c);
      if (len < 1) continue;
      let n = [(c[1] - a[1]) / len, -(c[0] - a[0]) / len];
      const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (pointInPoly([m[0] + n[0] * 0.2, m[1] + n[1] * 0.2], r.poly, { strict: true })) n = [-n[0], -n[1]];
      // an open side: beyond the home's outline, and either off the plate or onto open-air space (not a party wall)
      const q = [m[0] + n[0] * 0.3, m[1] + n[1] * 0.3];
      if (pointInPoly(q, p.outline, { strict: true })) continue;
      const off = !fl.plate.some((pl) => pointInPoly(q, pl, { strict: true })) || fl.spaces.some((sp) => (sp.outdoor || sp.cat === 'void' || sp.open) && sp.parts.some((pp) => pointInPoly(q, pp, { strict: true })));
      if (off) { const cp = compassOf(n, model.north); faces.add(cp.name); bearings.push(round(cp.bearing, 1)); }
    }
    if (faces.size) {
      metrics.terraces[`${fl.id}:${p.label}`] = [...faces];
      // the true bearing of every open side (degrees clockwise from north), so a home turned 16 degrees is judged by where its wall really looks
      metrics.terraceBearings[`${fl.id}:${p.label}`] = [...new Set(bearings)];
      const northOnly = bearings.every((bg) => Math.min(bg, 360 - bg) < RULES.terraceNorth);
      if (sun.latitude > 23.5 && northOnly && p.isEntry) W('terrace-north', `${p.label}: its outdoor room faces ${[...faces].join(' and ')} only (${[...new Set(bearings)].map((bg) => Math.round(bg) + ' degrees').join(', ')} from north), so it gets no direct sun for most of the year`, `floor ${fl.id}`);
    }
  }
  // ---- step-free homes, level by level: a step-free home is on one level, and its front door is on a floor where a passenger lift
  // stops and can be reached along the circulation (in a skip-stop section that is a deck floor; the homes a flight up or down are not)
  metrics.stepFree = { homes: 0, of: sch.households, levels: {} };
  for (const l of model.levels) {
    const fl = l.floor, gg = ctx.grids.get(fl.id);
    const entries = fl.units.filter((p) => p.isEntry);
    if (!fl.units.length || !gg) continue;
    const lifts = fl.cores.filter((c) => c.kind === 'lift' && c.use === 'passenger');
    const row = { homes: entries.length, stepFree: 0, deck: entries.length > 0, liftStops: lifts.length > 0 };
    for (const p of entries) {
      let reach = l.level === 0;
      for (const d of p.unit.doors.filter((q) => q.b === 'out' && !q.escape)) { const n = outwardOf(d, p.outline), k = gg.g.cellNear([d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]); if (k >= 0 && lifts.some((c) => isFinite(gg.g.coreField(c)[k]))) reach = true; }
      const ok = p.base.accessible && p.base.nLevels === 1 && reach;
      if (ok) row.stepFree++;
      if (p.base.accessible && !reach) E('step-free', `${p.label} is a step-free home, but no passenger lift can be reached from its front door on level ${l.level}: a step-free home belongs on a floor where the lifts stop (in a skip-stop section, a deck floor)`, `floor ${fl.id}`);
    }
    metrics.stepFree.levels[l.level] = row;
    metrics.stepFree.homes += row.stepFree;
  }
  // ---- voted states: a floor state the residents voted in (states: [{ id, name, voted: year, by, tally }]). Light checks only.
  metrics.votes = [];
  for (const fl of model.floors) for (const st of fl.states) {
    if (st.voted == null) continue;
    const whereS = `floor ${fl.id}, state ${st.id}`;
    const v = voteOf(st);
    metrics.votes.push({ floor: fl.id, state: st.id, ...v });
    if (!v.ok) E('schema', `voted: ${JSON.stringify(st.voted)} is not a year; write voted: 2031, by: 'the Makers', tally: { for: 19, against: 5 }`, whereS);
    // only residents' rooms are theirs to vote on
    if (tiered) {
      const ids = Array.isArray(st.spaces) ? null : Object.keys(st.spaces || {});
      const open = (ids ? fl.spaces.filter((q) => ids.includes(q.id)) : []).filter((q) => q.access === 'open');
      if (open.length) W('vote-scope', `the voted state "${st.name || st.id}" changes ${names(open.map((q) => q.name))}, which ${open.length > 1 ? 'are open rooms' : 'is an open room'}: the residents' vote re-fits the residents' rooms; an open room serves its catchment`, whereS);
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
    overheadPerHousehold: round(sch.perHousehold.overhead), grossPerHousehold: round(sch.perHousehold.gia), enclosedPerHousehold: round(sch.perHousehold.enclosed), grossPerPerson: round(sch.perPerson.gia), pvPerHousehold: round(sch.perHousehold.pv),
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
  return { errors, warnings, metrics, model, sun, tiers };
}

/**
 * Open rooms a neighbour cannot reach from the street without passing where people live. A route runs through doors, open sides and
 * adjoining circulation on each floor, and between floors by stairs and passenger lifts. It may not pass a space that front doors
 * open onto (a residential landing), a space marked zone: 'home', or a residents' room. Returns [{ floor, id, msg }].
 */
export function openThroughHomes(model) {
  const out = [];
  const N = (fl, id) => `${fl.id}\u0000${id}`;
  const adj = new Map(), info = new Map(), blocked = new Map();
  const link = (a, b) => { (adj.get(a) || adj.set(a, new Set()).get(a)).add(b); (adj.get(b) || adj.set(b, new Set()).get(b)).add(a); };
  const starts = new Set();
  for (const fl of model.floors) {
    const graph = floorGraph(fl);
    const isGround = fl.levelList.includes(0);
    const coreIds = new Map(fl.cores.map((c) => [c.id, c]));
    const node = (id) => { const c = coreIds.get(id); return c ? (c.kind === 'stair' || (c.kind === 'lift' && c.use === 'passenger') ? `core\u0000${c.id}` : null) : N(fl, id); };
    // spaces front doors open onto
    const doorSpaces = new Set();
    for (const p of fl.units) for (const d of p.unit.doors.filter((q) => q.b === 'out')) { const n = outwardOf(d, p.outline); const sp = spaceAt(fl, [d.c[0] + n[0] * 0.35, d.c[1] + n[1] * 0.35]); if (sp) doorSpaces.add(sp.id); }
    for (const sp of fl.spaces) {
      info.set(N(fl, sp.id), { fl, sp });
      const why = doorSpaces.has(sp.id) ? 'front doors open onto it' : sp.zone === 'home' ? 'it is part of a home' : sp.cat === 'commons' && sp.access === 'residents' ? "it is a residents' room" : null;
      if (why) blocked.set(N(fl, sp.id), why);
    }
    for (const [a, set] of graph) for (const b of set) {
      if (a === 'out' || b === 'out') { const other = a === 'out' ? b : a; const nd = node(other); if (isGround && nd) starts.add(nd); continue; }
      const na = node(a), nb = node(b);
      if (na && nb) link(na, nb);
    }
  }
  const flood = (allow) => { const seen = new Map(), q = []; for (const st of starts) if (allow(st)) { seen.set(st, null); q.push(st); } for (let i = 0; i < q.length; i++) for (const nb of adj.get(q[i]) || []) if (!seen.has(nb) && allow(nb)) { seen.set(nb, q[i]); q.push(nb); } return seen; };
  const strict = flood((nd) => !blocked.has(nd)), loose = flood(() => true);
  for (const [nd, { fl, sp }] of info) {
    if (sp.cat !== 'commons' || sp.access !== 'open' || strict.has(nd)) continue;
    // an open room entered only through another open room is reached when that one is
    if (!loose.has(nd)) { out.push({ floor: fl.id, id: sp.id, msg: `${sp.name} (${sp.id}) is an open room, but no route was found to it from a street door at ground level (through doors, circulation, stairs and passenger lifts): neighbours cannot get in` }); continue; }
    const path = [];
    for (let k = nd; k != null; k = loose.get(k)) path.push(k);
    const through = path.filter((k) => blocked.has(k) && k !== nd).map((k) => { const q = info.get(k); return `${q.sp.name} on ${q.fl.name} (${blocked.get(k)})`; });
    out.push({ floor: fl.id, id: sp.id, msg: `${sp.name} (${sp.id}) is an open room, but a neighbour can reach it from the street only by passing ${names([...new Set(through)], 3) || 'where people live'}. Open rooms sit where visitors reach them without passing front doors: the ground floor, a podium, or a club floor with its own lift lobby` });
  }
  return out;
}
