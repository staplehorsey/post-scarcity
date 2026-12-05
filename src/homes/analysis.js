// Reference Homes: measurements shared by the validator and the renderer.
//   unitTravel(u)            escape travel inside a home, through doors and internal stairs
//   walkLevel(part, opts)    can a person walk (0.75 / 0.9 m clear) from the door to every piece of furniture and window
//   sightContext / castSight ray casting through glazing for declared sightlines
//   sunStudy(model)          noon shade on outdoor spaces at the solstices and equinox, and what is roofed over
//   occupancyOf(space)       people a commons room is counted for (area x a load factor)
// Sources for every threshold are in SCHEMA.md.
import { bbox, centroid, pointInPoly, fastIn, segDist, dist, polyArea, overlapArea, sharedEdges, applyT, polyT, rect, round } from './geom.js';

// ---------------------------------------------------------------- small geometry

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Shortest distance between two segments (sampled; plenty for rooms). */
function segSegDist(a1, a2, b1, b2) {
  let best = Infinity;
  for (let i = 0; i <= 4; i++) { best = Math.min(best, segDist(lerp(a1, a2, i / 4), b1, b2), segDist(lerp(b1, b2, i / 4), a1, a2)); }
  return best;
}
/** True when segments pq and ab cross (touching at an end counts as not crossing). */
export function segCross(p, q, a, b) {
  const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  const d1 = o(p, q, a), d2 = o(p, q, b), d3 = o(a, b, p), d4 = o(a, b, q);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}
/** Cut the intervals of `gaps` (segments lying on the wall) out of wall a-b. Returns the solid pieces. */
export function cutWall(w, gaps) {
  const len = dist(w.a, w.b);
  if (len < 1e-6) return [];
  const ux = (w.b[0] - w.a[0]) / len, uy = (w.b[1] - w.a[1]) / len;
  const iv = [];
  for (const g of gaps) {
    const off = (p) => Math.abs((p[0] - w.a[0]) * uy - (p[1] - w.a[1]) * ux);
    if (off(g.p1) > 0.03 || off(g.p2) > 0.03) continue;
    let t1 = (g.p1[0] - w.a[0]) * ux + (g.p1[1] - w.a[1]) * uy, t2 = (g.p2[0] - w.a[0]) * ux + (g.p2[1] - w.a[1]) * uy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t2 < 0.01 || t1 > len - 0.01) continue;
    iv.push([Math.max(0, t1), Math.min(len, t2)]);
  }
  iv.sort((p, q) => p[0] - q[0]);
  const out = [];
  let t = 0;
  const piece = (t1, t2) => { if (t2 - t1 > 0.02) out.push({ a: [w.a[0] + ux * t1, w.a[1] + uy * t1], b: [w.a[0] + ux * t2, w.a[1] + uy * t2], type: w.type }); };
  for (const [g1, g2] of iv) { piece(t, g1); t = Math.max(t, g2); }
  piece(t, len);
  return out;
}

// ---------------------------------------------------------------- escape travel inside a home

/** Walking length of an internal stair for a given storey height (risers of 0.19 m, goings of 0.25 m). */
export function stairLength(h) {
  const risers = Math.ceil(h / 0.19 - 1e-9);
  return Math.hypot((risers - 1) * 0.25, h);
}

/**
 * Escape travel inside a home: from the farthest corner of every room, through doors, openings and internal stairs,
 * to the nearest front door (or declared second exit). Rooms are treated as open floor between their doors.
 * Returns { perRoom: Map id -> metres, max, room, exits, hasProtectedHall, protectedMiss: [room ids], upperOk }.
 */
export function unitTravel(u) {
  const nodes = []; // { seg: [p1, p2], rooms: [ids], exit }
  for (const d of u.doors) nodes.push({ seg: [d.p1, d.p2], rooms: d.b === 'out' ? [d.a] : [d.a, d.b], exit: d.b === 'out' && (d.entry || d.escape), door: d });
  for (const [a, b] of u.opens) {
    const ra = u.roomById.get(a), rb = u.roomById.get(b);
    if (!ra || !rb) continue;
    for (const e of sharedEdges(ra.poly, rb.poly, 1e-6, 0.3)) nodes.push({ seg: [e.a, e.b], rooms: [a, b], exit: false });
  }
  const stairCost = stairLength(u.floorToFloor || 3.6);
  const extra = []; // [i, j, cost]
  for (const l of u.stairLinks) {
    const ra = u.roomById.get(l.a), rb = u.roomById.get(l.b);
    const i = nodes.push({ seg: [centroid(ra.poly), centroid(ra.poly)], rooms: [l.a], exit: false }) - 1;
    const j = nodes.push({ seg: [centroid(rb.poly), centroid(rb.poly)], rooms: [l.b], exit: false }) - 1;
    extra.push([i, j, stairCost]);
  }
  const D = nodes.map((nd) => (nd.exit ? 0 : Infinity));
  const byRoom = new Map();
  nodes.forEach((nd, i) => { for (const r of nd.rooms) (byRoom.get(r) || byRoom.set(r, []).get(r)).push(i); });
  // Dijkstra, small graph
  const done = new Set();
  for (;;) {
    let i = -1;
    for (let k = 0; k < nodes.length; k++) if (!done.has(k) && (i < 0 || D[k] < D[i])) i = k;
    if (i < 0 || !isFinite(D[i])) break;
    done.add(i);
    for (const r of nodes[i].rooms) for (const j of byRoom.get(r) || []) {
      if (j === i) continue;
      const c = D[i] + segSegDist(nodes[i].seg[0], nodes[i].seg[1], nodes[j].seg[0], nodes[j].seg[1]);
      if (c < D[j]) D[j] = c;
    }
    for (const [a, b, c] of extra) { if (a === i && D[i] + c < D[b]) D[b] = D[i] + c; if (b === i && D[i] + c < D[a]) D[a] = D[i] + c; }
  }
  const perRoom = new Map();
  let max = 0, worst = null;
  for (const r of u.rooms) {
    if (r.void) continue;
    let far = 0;
    for (const v of [...r.poly, centroid(r.poly)]) {
      let best = Infinity;
      for (const i of byRoom.get(r.id) || []) best = Math.min(best, D[i] + segDist(v, nodes[i].seg[0], nodes[i].seg[1]));
      if (best > far) far = best;
    }
    perRoom.set(r.id, far);
    if (r.habitable && !r.outdoor && isFinite(far) && far > max) { max = far; worst = r.id; }
  }
  const exits = nodes.filter((nd) => nd.exit).length;
  // protected internal hall: every habitable room opens straight onto a room flagged protected (or is one)
  const prot = new Set(u.rooms.filter((r) => r.protected).map((r) => r.id));
  const adj = new Map(u.rooms.map((r) => [r.id, new Set()]));
  for (const nd of nodes) if (nd.rooms.length === 2) { adj.get(nd.rooms[0])?.add(nd.rooms[1]); adj.get(nd.rooms[1])?.add(nd.rooms[0]); }
  const protectedMiss = [];
  // rooms joined by open() are one room for this purpose: one door from the open-plan space to the hall serves all of it
  const zoneOf = new Map(u.rooms.map((r) => [r.id, r.id]));
  const find = (x) => (zoneOf.get(x) === x ? x : (zoneOf.set(x, find(zoneOf.get(x))), zoneOf.get(x)));
  for (const [a, b] of u.opens) if (zoneOf.has(a) && zoneOf.has(b)) zoneOf.set(find(a), find(b));
  const doorTo = new Map(u.rooms.map((r) => [r.id, new Set()]));
  for (const d of u.doors) if (d.b !== 'out' && d.kind !== 'opening') { doorTo.get(d.a)?.add(d.b); doorTo.get(d.b)?.add(d.a); }
  for (const d of u.doors) if (d.b !== 'out' && d.kind === 'opening' && prot.has(d.a) && prot.has(d.b)) { doorTo.get(d.a).add(d.b); doorTo.get(d.b).add(d.a); }
  const served = new Set();
  for (const r of u.rooms) if (prot.has(r.id) || [...doorTo.get(r.id)].some((x) => prot.has(x))) served.add(find(r.id));
  if (prot.size) for (const r of u.rooms) if (r.habitable && !r.outdoor && !r.void && !served.has(find(r.id))) protectedMiss.push(r.id);
  // upper levels of a multi-level home: a protected stair or their own exit (Approved Document B 3.21)
  // The same holds for every level away from the front door, above it or below (a home entered from an access deck with rooms a flight
  // down): the stair must be protected all the way from that level to the entry level, or the level has a way out of its own.
  const upper = [];
  const entryLv = u.entryLevel ?? 0;
  for (let k = 0; k < u.nLevels; k++) {
    if (k === entryLv) continue;
    const part = u.parts[k];
    const ownExit = part.doors.some((d) => d.b === 'out' && (d.entry || d.escape));
    let protStair = true;
    for (let j = Math.min(k, entryLv); j <= Math.max(k, entryLv); j++) if (!u.parts[j].rooms.some((r) => r.stair && r.protected)) protStair = false;
    upper.push({ lv: k, ok: ownExit || protStair, ownExit, protStair, below: k < entryLv, flights: Math.abs(k - entryLv) });
  }
  // a protected hall is closed off by doors: an opening or an open side to an unprotected room undoes it
  const protectedOpen = [];
  for (const [a, b] of u.opens) if (prot.has(a) !== prot.has(b)) protectedOpen.push(prot.has(a) ? b : a);
  for (const d of u.doors) if (d.kind === 'opening' && d.b !== 'out' && prot.has(d.a) !== prot.has(d.b)) protectedOpen.push(prot.has(d.a) ? d.b : d.a);
  const exitDoors = nodes.filter((nd) => nd.exit).map((nd) => nd.door);
  let exitGap = Infinity;
  for (let i = 0; i < exitDoors.length; i++) for (let j = i + 1; j < exitDoors.length; j++) if (exitDoors[i].lv === exitDoors[j].lv) exitGap = Math.min(exitGap, dist(exitDoors[i].c, exitDoors[j].c));
  return { perRoom, max, room: worst, exits, exitGap, hasProtectedHall: prot.size > 0, protectedMiss, protectedOpen, upper };
}

// ---------------------------------------------------------------- walkability

/**
 * Walk one level of a home (or one floor's shared rooms) on a fine grid.
 * part: { rooms: [{ id, poly | parts, void, stair }], walls: [{ a, b, type }], doors: [{ p1, p2, c, w, kind, a, b }], windows, furniture }.
 * opts: clear (path width, m), step, seeds: [[x, y]] (where the walk starts), doorMin.
 * Returns { reached(pt, tol), reachedRoom(id), free(pt) } plus lists: blockedFurniture, blockedDoors, blockedWindows, blockedRooms.
 */
export function walkLevel(part, { clear = 0.75, step = 0.1, seeds = [] } = {}) {
  // the grid would otherwise close gaps that are exactly wide enough, so allow a third of a cell
  const r = clear / 2 - step / 3;
  const polysOf = (rm) => rm.parts || [rm.poly];
  const rooms = part.rooms.filter((q) => !q.void);
  const all = rooms.flatMap(polysOf).flat();
  if (!all.length) return null;
  const b = bbox(all);
  const nx = Math.ceil(b.w / step) + 1, ny = Math.ceil(b.h / step) + 1;
  const state = new Uint8Array(nx * ny); // 0 outside, 1 free, 2 blocked
  const roomOf = new Int16Array(nx * ny).fill(-1);
  const X = (i) => b.x0 + (i + 0.5) * step, Y = (j) => b.y0 + (j + 0.5) * step;
  rooms.forEach((rm, ri) => {
    for (const p of polysOf(rm)) {
      const pb = bbox(p);
      const i0 = Math.max(0, Math.floor((pb.x0 - b.x0) / step)), i1 = Math.min(nx - 1, Math.ceil((pb.x1 - b.x0) / step));
      const j0 = Math.max(0, Math.floor((pb.y0 - b.y0) / step)), j1 = Math.min(ny - 1, Math.ceil((pb.y1 - b.y0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!state[j * nx + i] && fastIn([X(i), Y(j)], p)) { state[j * nx + i] = 1; roomOf[j * nx + i] = ri; }
    }
  });
  const stairRooms = new Set(rooms.map((q, i) => (q.stair ? i : -1)));
  const stamp = (x0, y0, x1, y1, test) => {
    const i0 = Math.max(0, Math.floor((x0 - b.x0) / step)), i1 = Math.min(nx - 1, Math.ceil((x1 - b.x0) / step));
    const j0 = Math.max(0, Math.floor((y0 - b.y0) / step)), j1 = Math.min(ny - 1, Math.ceil((y1 - b.y0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i; if (state[k] === 1 && !stairRooms.has(roomOf[k]) && test([X(i), Y(j)])) state[k] = 2; }
  };
  // walls, with door and opening gaps cut out
  const gaps = part.doors.filter((d) => d.kind !== 'open');
  for (const w of part.walls) {
    if (!['ext', 'int', 'rail'].includes(w.type)) continue;
    for (const pc of cutWall(w, gaps)) stamp(Math.min(pc.a[0], pc.b[0]) - r, Math.min(pc.a[1], pc.b[1]) - r, Math.max(pc.a[0], pc.b[0]) + r, Math.max(pc.a[1], pc.b[1]) + r, (pt) => segDist(pt, pc.a, pc.b) < r - 0.02);
  }
  const solid = part.furniture.filter((it) => !it.lib.free && !it.lib.on && it.kind !== 'turn');
  for (const it of solid) {
    const fb = bbox(it.poly);
    stamp(fb.x0 - r, fb.y0 - r, fb.x1 + r, fb.y1 + r, (pt) => {
      if (fastIn(pt, it.poly)) return true;
      for (let e = 0; e < it.poly.length; e++) if (segDist(pt, it.poly[e], it.poly[(e + 1) % it.poly.length]) < r - 0.04) return true;
      return false;
    });
  }
  // door threads: a person passes a door of sufficient width whatever the jambs do to the grid
  const inFurniture = (pt) => solid.some((it) => pointInPoly(pt, it.poly, { strict: true }));
  const before = state.slice();
  for (const d of part.doors) {
    if (d.kind === 'open') continue;
    const n = [-d.dir[1], d.dir[0]];
    // each way from the door: the thread runs at least past the jambs (r + 0.3) and then on, up to 1.5 m, until it meets floor that was
    // free before any thread was cut. A fixture standing beside the door (a basin 0.3 m from the jamb) no longer leaves the thread as an
    // island cut off by that fixture's clearance. It never passes through furniture.
    for (const sign of [-1, 1]) {
      for (let t = 0; t <= 1.5 + 1e-9; t += step / 2) {
        const pt = [d.c[0] + n[0] * t * sign, d.c[1] + n[1] * t * sign];
        const i = Math.floor((pt[0] - b.x0) / step), j = Math.floor((pt[1] - b.y0) / step);
        if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i;
        if (inFurniture(pt)) break;
        if (t > r + 0.3 && (before[k] === 1 || before[k] === 0)) break;
        if (state[k] === 2) state[k] = 1;
      }
    }
  }
  // flood from the seeds
  const seen = new Uint8Array(nx * ny);
  const q = [];
  const nearFree = (pt, tol) => {
    const ci = Math.floor((pt[0] - b.x0) / step), cj = Math.floor((pt[1] - b.y0) / step), R = Math.ceil(tol / step);
    let best = -1, bd = Infinity;
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny || state[j * nx + i] !== 1) continue;
      const dd = Math.hypot(X(i) - pt[0], Y(j) - pt[1]);
      if (dd <= tol && dd < bd) { bd = dd; best = j * nx + i; }
    }
    return best;
  };
  for (const sd of seeds) { const k = nearFree(sd, 0.6); if (k >= 0 && !seen[k]) { seen[k] = 1; q.push(k); } }
  while (q.length) {
    const k = q.pop(), i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const kk = jj * nx + ii;
      if (state[kk] === 1 && !seen[kk]) { seen[kk] = 1; q.push(kk); }
    }
  }
  const reached = (pt, tol = 0.3) => {
    const ci = Math.floor((pt[0] - b.x0) / step), cj = Math.floor((pt[1] - b.y0) / step), R = Math.ceil(tol / step);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      if (seen[j * nx + i] && Math.hypot(X(i) - pt[0], Y(j) - pt[1]) <= tol) return true;
    }
    return false;
  };
  const reachedRooms = new Set();
  for (let k = 0; k < seen.length; k++) if (seen[k] && roomOf[k] >= 0) reachedRooms.add(rooms[roomOf[k]].id);
  // what cannot be walked up to
  const off = r + 0.1;
  const usePoints = (it) => {
    const P = (x, y) => applyT(it.m, [x, y]);
    const front = [P(it.w / 2, it.d + off)];
    if (it.lib.use === 'any') return [...front, P(it.w / 2, -off), P(-off, it.d / 2), P(it.w + off, it.d / 2)];
    if (it.lib.use === 'long') return it.d >= it.w ? [...front, P(-off, it.d / 2), P(it.w + off, it.d / 2), P(-off, it.d * 0.25), P(it.w + off, it.d * 0.25)] : [...front, P(it.w / 2, -off)];
    if (it.w > 2.4) front.push(P(it.w * 0.2, it.d + off), P(it.w * 0.8, it.d + off));
    return front;
  };
  const blockedFurniture = [];
  for (const it of solid) {
    if (it.lib.use === 'none' || it.lib.plant || it.noAccess || !it.room) continue;
    if (!usePoints(it).some((p) => reached(p, 0.3))) blockedFurniture.push(it);
  }
  const blockedWindows = [];
  for (const w of part.windows || []) {
    if (w.kind === 'high') continue;
    const inn = off + 0.05;
    const pts = [[w.c[0] - w.n[0] * inn, w.c[1] - w.n[1] * inn], [w.p1[0] * 0.75 + w.p2[0] * 0.25 - w.n[0] * inn, w.p1[1] * 0.75 + w.p2[1] * 0.25 - w.n[1] * inn], [w.p1[0] * 0.25 + w.p2[0] * 0.75 - w.n[0] * inn, w.p1[1] * 0.25 + w.p2[1] * 0.75 - w.n[1] * inn]];
    if (pts.some((p) => reached(p, 0.3))) continue;
    // a desk, a seat or a bed under the window is a way of being at the window, as long as that piece can be reached
    const low = (it) => it.lib.seat || it.lib.pull || /^(bed|table|desk|sofa|counter|island|bath|basin|sink|workbench|drawingtable|sewing|piano|planter|toybox|bedside|armchair|lounger|rocker|herbbed|growbed|plant)/.test(it.kind);
    const under = solid.filter((it) => low(it) && !blockedFurniture.includes(it) && [w.c, w.p1, w.p2].some((q) => { for (let e = 0; e < it.poly.length; e++) if (segDist(q, it.poly[e], it.poly[(e + 1) % it.poly.length]) < 1.0) return true; return false; }));
    if (!under.length) blockedWindows.push(w);
  }
  const blockedRooms = rooms.filter((rm) => !reachedRooms.has(rm.id)).map((rm) => rm.id);
  return { reached, reachedRooms, blockedFurniture, blockedWindows, blockedRooms, seeded: seeds.length > 0 && seen.some((v) => v) };
}

// ---------------------------------------------------------------- sightlines

/**
 * Opaque wall pieces for ray casting. Solid walls block; windows, glazed doors and openings pass.
 * sets: [{ walls, windows, doors }] (a unit level, or a floor and each home placed on it).
 */
export function sightContext(sets) {
  const opaque = [];
  for (const s of sets) {
    const gaps = [...(s.windows || []), ...(s.doors || []).filter((d) => d.glazed || d.kind === 'glazed' || d.kind === 'opening')];
    for (const w of s.walls) if (w.type === 'ext' || w.type === 'int') opaque.push(...cutWall(w, gaps));
  }
  return { opaque };
}
const visible = (ctx, p, q) => !ctx.opaque.some((w) => segCross(p, q, w.a, w.b));

/** Sample points over a set of polygons: an n x n lattice clipped to the shape. */
export function samplePolys(polys, n = 9) {
  const b = bbox(polys.flat());
  const out = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = [b.x0 + ((i + 0.5) / n) * b.w, b.y0 + ((j + 0.5) / n) * b.h];
    if (polys.some((q) => pointInPoly(p, q, { strict: true }))) out.push(p);
  }
  if (!out.length) out.push(centroid(polys[0]));
  return out;
}

/**
 * Cast a declared sightline. from: [x, y]. target: { polys } or { point }.
 * Returns { visible, fraction, distance, rays: [[from, to]], blocked: [[from, to]], samples }.
 */
export function castSight(ctx, from, target, { max = 60 } = {}) {
  const pts = target.point ? [target.point] : samplePolys(target.polys);
  const rays = [], blocked = [];
  let near = Infinity;
  for (const p of pts) {
    const d = dist(from, p);
    if (d <= max && visible(ctx, from, p)) { rays.push([from, p]); if (d < near) near = d; } else blocked.push([from, p]);
  }
  return { visible: rays.length > 0, fraction: rays.length / pts.length, distance: isFinite(near) ? near : null, rays, blocked, samples: pts.length };
}

// ---------------------------------------------------------------- sun

export const SUN_DATES = [{ id: 'winter', name: 'Winter solstice', decl: -23.44 }, { id: 'equinox', name: 'Equinox', decl: 0 }, { id: 'summer', name: 'Midsummer', decl: 23.44 }];
const rad = (d) => (d * Math.PI) / 180;

/** Sun altitude (degrees) and the plan direction towards the sun for a latitude, declination and hour (12 = solar noon). */
export function sunAt(lat, decl, hour = 12, north = 0) {
  const p = rad(lat), d = rad(decl), h = rad((hour - 12) * 15);
  const sinAlt = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h);
  const alt = (Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180) / Math.PI;
  const e = -Math.cos(d) * Math.sin(h), nn = Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h);
  const N = [Math.sin(rad(north)), -Math.cos(rad(north))], E = [Math.cos(rad(north)), Math.sin(rad(north))];
  let v = [e * E[0] + nn * N[0], e * E[1] + nn * N[1]];
  const l = Math.hypot(v[0], v[1]) || 1;
  v = [v[0] / l, v[1] / l];
  return { alt, dir: v };
}

/**
 * A simple sun study. For every shared outdoor space (site gardens, courts, roof gardens, sky parks): the share of it
 * that is roofed over by floors above, and the share in shade at solar noon on the winter solstice, the equinox and
 * midsummer, from the heights of the building itself and any declared `neighbours: [{ shape, height }]`.
 * Also a rough count of sunny hours (9 to 15 h) at the equinox. Returns { latitude, assumed, north, dates, spaces: [...] }.
 */
export function sunStudy(model) {
  const lat = model.latitude ?? 45;
  const tops = []; // { polys, holes, top }
  for (const fl of model.floors) {
    const lv = model.levels.filter((l) => l.floor === fl);
    if (!lv.length) continue;
    const last = lv[lv.length - 1];
    // an open-air gallery, walkway or bridge is a deck with air above and below it, not a storey of building: it is cut out of the
    // solid block and put back as a thin slab at each of its levels (0.4 m), so the sun passes under and over it
    const decks = fl.spaces.filter((s) => s.open && s.cat === 'circulation').flatMap((s) => s.parts);
    const holes = [...fl.spaces.filter((s) => s.cat === 'void' || s.cat === 'shared-outdoor').flatMap((s) => s.parts), ...decks];
    tops.push({ polys: fl.plate, holes, top: fl.roof ? last.z : last.z + fl.height, bottom: lv[0].z, roof: fl.roof });
    if (decks.length) for (const l of lv) tops.push({ polys: decks, holes: [], top: l.z + 0.2, bottom: l.z - 0.2, thin: true });
  }
  for (const nb of model.neighbours) tops.push({ polys: [nb.shape], holes: [], top: nb.height, bottom: 0 });
  const hMax = tops.reduce((m, t) => Math.max(m, t.top), 0);
  // plain ray casting with a bounding-box test first: this runs millions of times
  const pack = (q) => ({ q, b: bbox(q) });
  for (const t of tops) { t.P = t.polys.map(pack); t.H = t.holes.map(pack); }
  tops.sort((a, c) => c.top - a.top);
  const inside = ({ q, b }, x, y) => {
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false;
    let inn = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const yi = q[i][1], yj = q[j][1];
      if ((yi > y) !== (yj > y) && x < ((q[j][0] - q[i][0]) * (y - yi)) / (yj - yi) + q[i][0]) inn = !inn;
    }
    return inn;
  };
  const topAt = (pt) => {
    const x = pt[0], y = pt[1];
    for (const t of tops) { // tallest first: the first hit is the answer
      let hit = false;
      for (const P of t.P) if (inside(P, x, y)) { hit = true; break; }
      if (!hit) continue;
      let hole = false;
      for (const Hh of t.H) if (inside(Hh, x, y)) { hole = true; break; }
      if (!hole) return t.top;
    }
    return 0;
  };
  // is there building at height h over (x, y)? Solid blocks stand on the ground; thin slabs (open decks) only between their own faces
  const blockedAt = (x, y, h) => {
    for (const t of tops) {
      if (t.top <= h) break; // sorted tallest first
      if (t.thin && h < t.bottom) continue;
      let hit = false;
      for (const P of t.P) if (inside(P, x, y)) { hit = true; break; }
      if (!hit) continue;
      let hole = false;
      for (const Hh of t.H) if (inside(Hh, x, y)) { hole = true; break; }
      if (!hole) return true;
    }
    return false;
  };
  const shadedAt = (pt, z, sun) => {
    if (sun.alt <= 0.5) return true;
    const tan = Math.tan(rad(sun.alt));
    const tMax = Math.min(400, (hMax - z) / tan);
    for (let t = 0.3; t <= tMax; t += t < 24 ? 0.6 : 1.5) if (blockedAt(pt[0] + sun.dir[0] * t, pt[1] + sun.dir[1] * t, z + t * tan + 0.05)) return true;
    return false;
  };
  const targets = [];
  for (const o of model.outdoor) targets.push({ sp: o, z: 0, floor: 'site', level: 0 });
  for (const fl of model.floors) {
    const first = model.levels.find((l) => l.floor === fl);
    if (!first) continue;
    for (const sp of fl.spaces) if (sp.cat === 'shared-outdoor' && sp.type !== 'pv') targets.push({ sp, z: first.z, floor: fl.id, level: first.level });
  }
  const spaces = targets.map(({ sp, z, floor, level }) => {
    const pts = samplePolys(sp.parts, sp.area > 400 ? 14 : 10);
    const coveredPts = pts.map((p) => topAt(p) > z + 0.6);
    const covered = coveredPts.filter(Boolean).length / pts.length;
    const shade = {}, cells = {};
    for (const dte of SUN_DATES) {
      const sun = sunAt(lat, dte.decl, 12, model.north);
      const flags = pts.map((p, i) => coveredPts[i] || shadedAt(p, z, sun));
      shade[dte.id] = flags.filter(Boolean).length / pts.length;
      cells[dte.id] = flags;
    }
    let hours = 0;
    for (let h = 9; h <= 15; h++) {
      const sun = sunAt(lat, 0, h, model.north);
      const open = pts.filter((p, i) => !coveredPts[i] && !shadedAt(p, z, sun)).length / pts.length;
      if (open >= 0.5) hours++;
    }
    const b = bbox(sp.parts.flat());
    const n = sp.area > 400 ? 14 : 10;
    return { id: sp.id, name: sp.name, floor, level, area: sp.area, covered, shade, hours, pts, cells, covPts: coveredPts, cell: [b.w / n, b.h / n], sunny: sp.sunny ?? /\bsun(ny|lit|shine|trap)?\b/i.test(`${sp.name} ${sp.note || ''}`), declaredCovered: sp.covered };
  });
  return {
    latitude: lat, assumed: model.latitude == null, north: model.north,
    dates: SUN_DATES.map((d) => ({ ...d, ...sunAt(lat, d.decl, 12, model.north) })), spaces, topAt, hMax,
  };
}

// ---------------------------------------------------------------- occupancy

/** People a shared room is counted for: a declared `occupancy`, or its area over a load factor (m2 per person). */
export function occupancyOf(sp) {
  if (sp.occupancy != null) return sp.occupancy;
  if (!sp.load || sp.cat !== 'commons') return 0;
  return Math.ceil(sp.area / sp.load - 1e-9);
}

export const _internals = { segSegDist, polyArea, overlapArea, polyT, rect, round };
