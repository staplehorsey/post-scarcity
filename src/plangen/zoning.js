// plangen stage (a): floor zoning for an arbitrary footprint polygon.
//
// The method is the first wavefront of a straight skeleton: every facade edge is offset inward by the home depth D
// (mitred at the corners); what lies between the facade and that inset is the HOME BAND, what lies inside it is the
// circulation spine (a ring corridor round a centre when the plan is fat, a single corridor when it is thin). An edge
// may also be given depth 0: then the corridor runs along that facade as an access gallery (single-loaded plans,
// courtyard rings). The band is a one-dimensional thing: a position g along the facade and a depth t. Everything else
// (home plots, core slots, shared rooms, and later the rooms inside a home) is cut out of it with cuts perpendicular
// to the facade, so plots get facade in proportion to their area and all rooms away from corners are rectangles.
import {
  cleanLoop, signedArea, polyArea, dist, add, sub, mul, dot, cross, unit, lineX, isSimple, minWidth, distToLoop, asRect, frameRect,
  annulusSplit, pointInPoly, bbox, largestRect,
} from './poly.js';

export const SHARP = (35 * Math.PI) / 180; // a corner sharper than this is a "corner" (kite room / core gap); gentler ones are spanned by rooms
export const MINZ = 0.5; // no cut within this distance of any joint
export const PRIVATE = 418.06;

/** A loop with per-edge depths: vertices, edges, and the offset vertex at any depth. */
function makeLoop(pts, depths) {
  const n = pts.length;
  const edges = pts.map((a, i) => {
    const b = pts[(i + 1) % n], L = dist(a, b), u = unit(sub(b, a));
    return { i, a, b, L, u, nrm: [-u[1], u[0]], d: depths[i] };
  });
  /** Vertex j pushed in: where edge j-1 offset by min(t, d) meets edge j offset by min(t, d). */
  const off = (j, t) => {
    const ep = edges[(j + n - 1) % n], ec = edges[j % n];
    const tp = Math.min(t, ep.d), tc = Math.min(t, ec.d);
    const x = lineX(add(pts[j % n], mul(ep.nrm, tp)), ep.u, add(pts[j % n], mul(ec.nrm, tc)), ec.u);
    return x || add(pts[j % n], mul(ec.nrm, Math.max(tp, tc)));
  };
  const turn = (j) => { const ep = edges[(j + n - 1) % n], ec = edges[j % n]; return Math.atan2(cross(ep.u, ec.u), dot(ep.u, ec.u)); };
  return { pts, n, edges, off, turn };
}

/**
 * Build the band for one depth assignment. Returns null when the inset is not a valid polygon (the plan is too thin
 * for this depth somewhere), otherwise { loops, runs, fans, inner, D, c }.
 * depthOf(loopIndex, edgeIndex, edge) -> D or 0.
 */
export function buildBand(fp, D, c, depthOf = () => D) {
  const raw = [cleanLoop(fp.outer, true), ...(fp.holes || []).map((h) => cleanLoop(h, false))];
  const loops = raw.map((pts, li) => {
    const tmp = makeLoop(pts, pts.map(() => 0));
    return makeLoop(pts, tmp.edges.map((e) => depthOf(li, e.i, e, pts)));
  });
  // ---- the inset loops, and their validity
  const inner = loops.map((lp) => lp.pts.map((_, j) => lp.off(j, D)));
  for (let li = 0; li < loops.length; li++) {
    const lp = loops[li], I = inner[li];
    for (const e of lp.edges) {
      const v = sub(I[(e.i + 1) % lp.n], I[e.i]);
      if (dot(v, e.u) < 0.4) return null; // an edge vanished or flipped: too thin here
    }
    if (!isSimple(I)) return null;
    if ((signedArea(I) > 0) !== (li === 0)) return null;
  }
  // corridor at least c wide everywhere
  if (inner.length === 1) { if (minWidth(inner[0]) < c - 0.06) return null; } else {
    for (let li = 1; li < inner.length; li++) {
      for (const p of inner[li]) if (!pointInPoly(p, inner[0], { strict: true }) || distToLoop(p, inner[0]) < c - 0.06) return null;
      for (const p of inner[0]) if (distToLoop(p, inner[li]) < c - 0.06) return null;
    }
  }
  // ---- pieces (edges with a band) and joints
  const pieces = [];
  loops.forEach((lp, li) => {
    for (const e of lp.edges) {
      if (!(e.d > 0)) continue;
      const loc = (p) => { const q = sub(p, e.a); return [dot(q, e.u), dot(q, e.nrm)]; };
      const mA = loc(lp.off(e.i, D)), mB = loc(lp.off(e.i + 1, D));
      pieces.push({ li, lp, e, L: e.L, kA: mA[0] / D, kB: (e.L - mB[0]) / D, key: `${li}:${e.i}` });
    }
  });
  const pieceAt = new Map(pieces.map((p) => [p.key, p]));
  const jointType = (lp, j) => {
    const ep = lp.edges[(j + lp.n - 1) % lp.n], ec = lp.edges[j % lp.n];
    if (!(ep.d > 0) || !(ec.d > 0)) return 'end';
    const a = lp.turn(j);
    return a > SHARP ? 'convex' : a < -SHARP ? 'reflex' : 'smooth';
  };
  // ---- runs: maximal chains of pieces joined by smooth or convex joints
  const runs = [], fans = [];
  loops.forEach((lp, li) => {
    const ps = lp.edges.map((e) => pieceAt.get(`${li}:${e.i}`) || null);
    const brk = lp.edges.map((e) => { const t = jointType(lp, e.i); return t === 'end' || t === 'reflex'; }); // break BEFORE edge i
    const anyBreak = brk.some(Boolean);
    const mk = (list, cyclic) => {
      const run = { li, lp, pieces: list, cyclic, off: [], G: 0, joints: [] };
      for (const p of list) { run.off.push(run.G); run.G += p.L; }
      // joints[k] is the joint at the START of pieces[k] (for k = 0 of an open run: the run's start)
      run.joints = list.map((p) => ({ j: p.e.i, type: jointType(lp, p.e.i), turn: lp.turn(p.e.i) }));
      const last = list[list.length - 1];
      run.endJoint = { j: (last.e.i + 1) % lp.n, type: jointType(lp, (last.e.i + 1) % lp.n) };
      run.id = runs.length;
      runs.push(run);
    };
    if (!anyBreak) { const list = ps.filter(Boolean); if (list.length) mk(list, true); return; }
    const start = brk.findIndex(Boolean);
    let cur = [];
    for (let q = 0; q < lp.n; q++) {
      const i = (start + q) % lp.n;
      if (brk[i] && cur.length) { mk(cur, false); cur = []; }
      if (ps[i]) cur.push(ps[i]); else if (cur.length) { mk(cur, false); cur = []; }
    }
    if (cur.length) mk(cur, false);
    // fans: the windowless kite at each sharp re-entrant corner
    for (let j = 0; j < lp.n; j++) {
      if (jointType(lp, j) !== 'reflex') continue;
      const ep = lp.edges[(j + lp.n - 1) % lp.n], ec = lp.edges[j];
      let poly = [lp.pts[j], add(lp.pts[j], mul(ec.nrm, D)), lp.off(j, D), add(lp.pts[j], mul(ep.nrm, D))];
      if (signedArea(poly) < 0) poly = poly.reverse();
      fans.push({ li, j, poly, area: polyArea(poly), corridorEdges: [[add(lp.pts[j], mul(ec.nrm, D)), lp.off(j, D)], [lp.off(j, D), add(lp.pts[j], mul(ep.nrm, D))]] });
    }
  });
  const band = { fp, loops, runs, fans, inner, D, c, pieces };
  return band;
}

// ---------------------------------------------------------------- positions and polygons in a run

/** Which piece holds position g (cyclic runs wrap). Returns { k, s, piece, wraps }. */
export function locate(run, g) {
  let gg = g, wraps = 0;
  if (run.cyclic) { wraps = Math.floor(gg / run.G); gg -= wraps * run.G; if (gg < 0) { gg += run.G; wraps--; } }
  let k = run.pieces.length - 1;
  for (let i = 0; i < run.pieces.length; i++) if (gg < run.off[i] + run.pieces[i].L - 1e-9) { k = i; break; }
  if (!run.cyclic && g >= run.G - 1e-9) k = run.pieces.length - 1;
  return { k, s: gg - run.off[k], piece: run.pieces[k], wraps };
}
export function pointAt(run, g, t) {
  const { s, piece } = locate(run, g);
  const e = piece.e;
  return [e.a[0] + e.u[0] * s + e.nrm[0] * t, e.a[1] + e.u[1] * s + e.nrm[1] * t];
}
/** The local frame of the piece under g: origin on the facade at g, ex along the facade, ey into the building. */
export function frameAt(run, g) {
  const { piece } = locate(run, g);
  return { o: pointAt(run, g, 0), ex: piece.e.u, ey: piece.e.nrm, piece };
}
const startSlant = (run) => !run.cyclic && run.joints[0].type === 'end';
const endSlant = (run) => !run.cyclic && run.endJoint.type === 'end';

/** Joint positions (global g) strictly inside (g0, g1). For cyclic runs g1 may exceed G. */
function jointsBetween(run, g0, g1) {
  const out = [];
  const lo = run.cyclic ? Math.floor(g0 / run.G) - 1 : 0, hi = run.cyclic ? Math.ceil(g1 / run.G) : 0;
  for (let w = lo; w <= hi; w++) for (let k = 0; k < run.pieces.length; k++) {
    if (!run.cyclic && k === 0) continue;
    const g = run.off[k] + w * run.G;
    if (g > g0 + 1e-7 && g < g1 - 1e-7) out.push({ g, k, j: run.joints[k].j, type: run.joints[k].type });
  }
  return out.sort((a, b) => a.g - b.g);
}

/**
 * The polygon of the band between positions g0 < g1 and depths t0 < t1 (t may be negative: a deck outside the facade).
 * Returns { poly, nOuter }: poly[0 .. nOuter-1] is the chain at depth t0 from g0 to g1 (edges 0 .. nOuter-2 are that
 * chain's edges; with t0 = 0 they are facade), edge nOuter-1 is the cut at g1, then the chain at t1 runs back, and the
 * last edge is the cut at g0.
 */
export function bandPoly(run, g0, g1, t0, t1) {
  const lp = run.lp;
  const endPt = (g, t, atStart) => {
    if (!run.cyclic && atStart && g <= 1e-9 && startSlant(run)) return lp.off(run.joints[0].j, t);
    if (!run.cyclic && !atStart && g >= run.G - 1e-9 && endSlant(run)) return lp.off(run.endJoint.j, t);
    // a cut exactly at a run end sits on the last piece, not the next one
    if (!atStart) return pointAt(run, g - 1e-9, t);
    return pointAt(run, g + 1e-9, t);
  };
  const js = jointsBetween(run, g0, g1);
  const outer = [endPt(g0, t0, true), ...js.map((q) => lp.off(q.j, t0)), endPt(g1, t0, false)];
  const innerC = [endPt(g1, t1, false), ...js.slice().reverse().map((q) => lp.off(q.j, t1)), endPt(g0, t1, true)];
  const poly = [...outer, ...innerC];
  // drop coincident points (t0 = t1 at a mitre, or a slanted end that pinches)
  const out = [];
  let nOuter = 0;
  poly.forEach((p, i) => { const prev = out[out.length - 1]; if (prev && dist(prev, p) < 1e-6) return; out.push(p); if (i < outer.length) nOuter = out.length; });
  if (out.length > 1 && dist(out[0], out[out.length - 1]) < 1e-6) out.pop();
  return { poly: out, nOuter };
}
export const bandArea = (run, g0, g1, t0, t1) => polyArea(bandPoly(run, g0, g1, t0, t1).poly);

/** Area of the whole band of a run (a ring is measured in two halves, since it is not a simple polygon). */
export function runArea(run, t0, t1) {
  if (!run.cyclic) return bandArea(run, 0, run.G, t0, t1);
  const vr = validRanges(run, 0, run.G, t0, t1);
  if (!vr.length) return 0;
  const a = vr[0][0];
  const b = snapCut(run, a + run.G / 2, a + 1, a + run.G - 1, t0, t1);
  return bandArea(run, a, b, t0, t1) + bandArea(run, b, a + run.G, t0, t1);
}

/** Half-widths of the no-cut zone each side of the joint at the start of piece k, for the depth band (t0, t1). */
function zoneOf(piece, t0, t1, side) {
  const k = side === 'A' ? piece.kA : piece.kB;
  return Math.max(k * t0, k * t1, MINZ);
}
/** The intervals of g (within [gA, gB]) where a perpendicular cut through depths t0..t1 is allowed. */
export function validRanges(run, gA, gB, t0, t1) {
  const out = [];
  const lo = run.cyclic ? Math.floor(gA / run.G) - 1 : 0, hi = run.cyclic ? Math.ceil(gB / run.G) : 0;
  for (let w = lo; w <= hi; w++) run.pieces.forEach((p, k) => {
    const base = run.off[k] + w * run.G;
    let a = base + zoneOf(p, t0, t1, 'A'), b = base + p.L - zoneOf(p, t0, t1, 'B');
    if (!run.cyclic && k === 0) a = base + (startSlant(run) ? Math.max(p.kA * t0, p.kA * t1, 0) : 0);
    if (!run.cyclic && k === run.pieces.length - 1) b = base + p.L - (endSlant(run) ? Math.max(p.kB * t0, p.kB * t1, 0) : 0);
    a = Math.max(a, gA); b = Math.min(b, gB);
    if (b >= a - 1e-9) out.push([a, Math.max(a, b)]);
  });
  return out.sort((x, y) => x[0] - y[0]);
}
/** The nearest allowed cut position to g. dir: -1 only below, +1 only above, 0 either. Returns null when none. */
export function snapCut(run, g, gA, gB, t0, t1, dir = 0) {
  let best = null, bd = Infinity;
  for (const [a, b] of validRanges(run, gA, gB, t0, t1)) {
    const q = Math.max(a, Math.min(b, g));
    if ((dir < 0 && q > g + 1e-9) || (dir > 0 && q < g - 1e-9)) continue;
    const d = Math.abs(q - g);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
/** Sharp convex corners strictly inside (g0, g1): [{ g, zone }] where zone is the half-width a room must own at depths t0..t1. */
export function cornersBetween(run, g0, g1, t0, t1) {
  return jointsBetween(run, g0, g1).filter((q) => q.type === 'convex').map((q) => {
    const prev = run.pieces[(q.k + run.pieces.length - 1) % run.pieces.length], cur = run.pieces[q.k];
    return { g: q.g, zl: zoneOf(prev, t0, t1, 'B'), zr: zoneOf(cur, t0, t1, 'A'), turn: run.joints[q.k].turn };
  });
}

/** Find g1 so that the full-depth band from g0 to g1 has the wanted area (bisection; area grows with g1). */
export function cutForArea(run, g0, area, t0, t1, gMax) {
  let lo = g0, hi = gMax;
  if (bandArea(run, g0, hi, t0, t1) < area) return null;
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (bandArea(run, g0, m, t0, t1) < area) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------- corridor, centre, cores

const STAIR = [2.8, 5.6], LIFT = [1.7, 1.9], PASSAGE = 1.8, RISER = 1.2;

function corridorGraph(band) {
  // sample the inset loops; join neighbours along a loop and any two samples closer than 1.7 c (across a thin spine)
  const nodes = [];
  band.inner.forEach((I, li) => {
    for (let i = 0; i < I.length; i++) {
      const a = I[i], b = I[(i + 1) % I.length], L = dist(a, b), n = Math.max(1, Math.round(L / 2));
      for (let q = 0; q < n; q++) nodes.push({ p: [a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n], li, seq: nodes.length });
    }
  });
  const adj = nodes.map(() => []);
  const link = (i, j) => { const d = dist(nodes[i].p, nodes[j].p); adj[i].push([j, d]); adj[j].push([i, d]); };
  let first = 0;
  band.inner.forEach((I, li) => {
    const idx = nodes.map((nd, i) => (nd.li === li ? i : -1)).filter((i) => i >= 0);
    idx.forEach((i, q) => link(i, idx[(q + 1) % idx.length]));
    first += idx.length;
  });
  const reach = band.c * 1.7;
  for (let i = 0; i < nodes.length; i++) for (let j = i + 2; j < nodes.length; j++) if (dist(nodes[i].p, nodes[j].p) <= reach) link(i, j);
  const from = (src) => {
    const d = nodes.map(() => Infinity);
    const done = new Uint8Array(nodes.length);
    for (const s of src) d[s] = 0;
    for (;;) {
      let i = -1;
      for (let k = 0; k < nodes.length; k++) if (!done[k] && (i < 0 || d[k] < d[i])) i = k;
      if (i < 0 || !isFinite(d[i])) break;
      done[i] = 1;
      for (const [j, w] of adj[i]) if (d[i] + w < d[j]) d[j] = d[i] + w;
    }
    return d;
  };
  const nearest = (p) => { let b = 0; for (let i = 1; i < nodes.length; i++) if (dist(nodes[i].p, p) < dist(nodes[b].p, p)) b = i; return b; };
  return { nodes, from, nearest };
}

/** Lay out the centre (inside the ring corridor) when it is a rectangle: two core bars and an atrium or stores between. */
function centreCores(centre, nCars, band) {
  const fr = asRect(centre);
  if (!fr || fr.b < 8.4 || fr.a < 9.5) return null;
  const { a, b } = fr;
  // the two stair doors (at opposite corners of the centre) must be a third of the plate's diagonal apart
  const bb = bbox(band.loops[0].pts), dk = 2 * (band.deckMax || 0);
  if (Math.hypot(a - 1.24, b) < Math.hypot(bb.w + dk, bb.h + dk) / 3 + 0.12) return null;
  const cores = [], spaces = [], doors = [];
  const R = (x, y, w, h) => frameRect(fr, x, y, w, h);
  const P = (x, y) => [fr.o[0] + fr.ex[0] * x + fr.ey[0] * y, fr.o[1] + fr.ex[1] * x + fr.ey[1] * y];
  const barD = STAIR[0];
  // top bar: stair 1 at the left end, then lifts, riser, a store for the rest. Bottom bar mirrors it from the right.
  const maxCarsPerBar = Math.max(1, Math.floor((a - STAIR[1] - RISER - 1.5) / LIFT[0]));
  const top = Math.min(nCars, maxCarsPerBar), bot = Math.min(nCars - top, maxCarsPerBar);
  const bar = (which, cars) => {
    const y = which === 0 ? 0 : b - barD, yDoor = which === 0 ? 0 : b;
    const X = (x, w) => (which === 0 ? x : a - x - w); // mirror along the bar for the bottom one
    let x = 0;
    cores.push({ id: `s${which + 1}`, kind: 'stair', shape: R(X(x, STAIR[1]), y, STAIR[1], barD), lobby: true, refuge: true });
    doors.push({ a: `s${which + 1}`, b: 'corr', at: P(which === 0 ? 0.62 : a - 0.62, yDoor), w: 1.0, fire: true });
    x += STAIR[1];
    if (cars) {
      const ly = which === 0 ? 0 : b - LIFT[1];
      cores.push({ id: `l${which + 1}`, kind: 'lift', shape: R(X(x, cars * LIFT[0]), ly, cars * LIFT[0], LIFT[1]), cars, evac: which === 0 });
      doors.push({ a: `l${which + 1}`, b: 'corr', at: P(X(x, cars * LIFT[0]) + (cars * LIFT[0]) / 2, yDoor), w: 1.1, kind: 'sliding' });
      // the pocket behind the lifts is shaft and services
      const py = which === 0 ? LIFT[1] : b - barD;
      cores.push({ id: `r${which + 1}b`, kind: 'riser', shape: R(X(x, cars * LIFT[0]), py, cars * LIFT[0], barD - LIFT[1]) });
      x += cars * LIFT[0];
    }
    cores.push({ id: `r${which + 1}`, kind: 'riser', shape: R(X(x, RISER), y, RISER, barD) });
    x += RISER;
    if (a - x > 0.9) {
      spaces.push({ id: `cstore${which + 1}`, type: which === 0 ? 'robotdepot' : 'store', shape: R(X(x, a - x), y, a - x, barD), name: which === 0 ? 'Robot dock and parcels' : 'Floor store', frame: fr, rect: [X(x, a - x), y, a - x, barD] });
      doors.push({ a: `cstore${which + 1}`, b: 'corr', at: P(X(x, a - x) + (a - x) / 2, yDoor), w: 0.9, kind: 'sliding' });
    }
  };
  bar(0, top); bar(1, bot);
  const mid = b - 2 * barD;
  const midPoly = R(0, barD, a, mid);
  if (mid >= 4.5) spaces.push({ id: 'atrium', type: 'atrium', shape: midPoly, name: 'Atrium', atrium: true, frame: fr, rect: [0, barD, a, mid] });
  else spaces.push({ id: 'cmid', type: 'store', shape: midPoly, name: 'Stores and plant', doorTo: 'corr', frame: fr, rect: [0, barD, a, mid] });
  if (mid < 4.5) doors.push({ a: 'cmid', b: 'corr', at: P(0, barD + mid / 2), w: 0.9, kind: 'sliding' });
  return { cores, spaces, doors, cars: top + bot, atrium: mid >= 4.5 ? { frame: fr, rect: [0, barD, a, mid] } : null };
}

/** A core slot cut out of the band: stair, lifts, a daylit landing passage to the facade and two small rooms off it. */
function slotLayout(run, g, cars, idx, D, withStair = true) {
  const w = slotWidth(cars, withStair);
  const fr = frameAt(run, g + 1e-6);
  fr.o = pointAt(run, g, 0);
  const R = (x, y, ww, h) => frameRect(fr, x, y, ww, h);
  const P = (x, y) => [fr.o[0] + fr.ex[0] * x + fr.ey[0] * y, fr.o[1] + fr.ex[1] * x + fr.ey[1] * y];
  const cores = [], spaces = [], doors = [], windows = [];
  const sw = withStair ? STAIR[0] : 0, back = D - STAIR[1];
  const pid = `land${idx}`;
  if (withStair) {
    cores.push({ id: `s${idx}`, kind: 'stair', shape: R(0, back, STAIR[0], STAIR[1]), lobby: true, refuge: true });
    doors.push({ a: `s${idx}`, b: pid, at: P(sw, D - 1.2), w: 1.0, fire: true });
  }
  spaces.push({ id: pid, type: 'landing', shape: R(sw, 0, PASSAGE, D), name: 'Landing', slot: idx, passage: true, frame: fr, rect: [sw, 0, PASSAGE, D] });
  windows.push({ room: pid, at: P(sw + PASSAGE / 2, 0), w: 1.2, edge: 0 });
  const x2 = sw + PASSAGE, rw = w - x2;
  if (cars) {
    cores.push({ id: `l${idx}`, kind: 'lift', shape: R(x2, D - LIFT[1], cars * LIFT[0], LIFT[1]), cars, evac: idx === 1 });
    doors.push({ a: `l${idx}`, b: 'corr', at: P(x2 + (cars * LIFT[0]) / 2, D), w: 1.1, kind: 'sliding' });
    cores.push({ id: `r${idx}`, kind: 'riser', shape: R(x2, back, rw, STAIR[1] - LIFT[1]) });
  } else {
    cores.push({ id: `r${idx}`, kind: 'riser', shape: R(x2, back, rw, STAIR[1]) });
  }
  // two rooms on the facade, either side of the landing
  const rooms = [];
  if (withStair) rooms.push({ id: `nook${idx}a`, shape: R(0, 0, sw, back), frame: fr, rect: [0, 0, sw, back], doorAt: P(sw, back / 2), winAt: P(sw / 2, 0), small: true });
  rooms.push({ id: `nook${idx}b`, shape: R(x2, 0, rw, back), frame: fr, rect: [x2, 0, rw, back], doorAt: P(x2, back / 2), winAt: P(x2 + rw / 2, 0), small: rw < 3 });
  return { idx, run, g0: g, g1: g + w, cores, spaces, doors, windows, rooms, passage: pid, frame: fr, corridorPt: P(sw + PASSAGE / 2, D), outPt: P(sw + PASSAGE / 2, 0) };
}
const slotWidth = (cars, withStair = true) => (withStair ? STAIR[0] : 0) + PASSAGE + Math.max(cars * LIFT[0], 2.4);

// ---------------------------------------------------------------- the zoning itself

/**
 * Zone one floor. opts: { D, c, cars (passenger lift cars needed), gallery: (li, i, edge, pts) => boolean, terrace: [min, target, max] }
 * Returns null when this depth does not fit, else a zone:
 * { band, corridor: { parts, open }, centre, cores, coreSpaces, coreDoors, coreWindows, slots, cells: [{ kind, run, g0, g1, area }], free }
 */
export function zoneFloor(fp, opts) {
  const { D, c = 1.8, cars = 2, gallery = null, df = 7.5 } = opts;
  const band = buildBand(fp, D, c, (li, i, e, pts) => (gallery && gallery(li, i, e, pts) ? 0 : D));
  if (!band || !band.runs.length) return null;
  band.deckMax = opts.deckMax || 0;
  const plateArea = polyArea(band.loops[0].pts) - band.loops.slice(1).reduce((s, l) => s + polyArea(l.pts), 0);
  // ---- corridor and centre
  const I = band.inner;
  let corridor = null, centre = null, cc = null, plateParts = null;
  const open = band.loops.some((lp) => lp.edges.some((e) => !(e.d > 0)));
  if (I.length === 1) {
    // fat centre? inset the inset by the corridor width
    const lp2 = makeLoop(I[0], I[0].map(() => c));
    const C = I[0].map((_, j) => lp2.off(j, c));
    let fat = isSimple(C) && signedArea(C) > 0 && polyArea(C) >= 36;
    if (fat) for (const e of lp2.edges) if (dot(sub(C[(e.i + 1) % C.length], C[e.i]), e.u) < 0.4) fat = false;
    if (fat && minWidth(C) < 3.0) fat = false;
    if (fat && !open) {
      const quads = I[0].map((p, j) => [p, I[0][(j + 1) % I[0].length], C[(j + 1) % C.length], C[j]]);
      centre = C;
      if (asRect(C)) { cc = centreCores(C, cars, band); if (cc) corridor = { parts: quads, open: false }; }
      else {
        // any other fat centre: the cores go in the largest rectangle that fits it, and the rest is landing
        let e0 = lp2.edges[0];
        for (const e of lp2.edges) if (dist(C[e.i], C[(e.i + 1) % C.length]) > dist(C[e0.i], C[(e0.i + 1) % C.length])) e0 = e;
        const fr = { o: C[e0.i], ex: e0.u, ey: e0.nrm };
        const lr = largestRect(C, fr, 0.3, 0);
        const rp = frameRect(fr, lr.x, lr.y, lr.w, lr.h);
        cc = lr.w > 0 && lr.h > 0 ? centreCores(rp, cars, band) : null;
        const parts = cc ? annulusSplit(I[0], rp) : null;
        if (cc && parts) { corridor = { parts, open: false }; centre = rp; } else cc = null;
      }
      if (!cc) { corridor = { parts: quads, open: false }; }
    } else corridor = { parts: [I[0]], open };
  } else if (I.length === 2) {
    const parts = annulusSplit(I[0], I[1]);
    if (!parts) return null;
    corridor = { parts, open };
    plateParts = annulusSplit(band.loops[0].pts, band.loops[1].pts);
    if (!plateParts) return null;
  } else return null;
  corridor.area = corridor.parts.reduce((s, p) => s + polyArea(p), 0);

  const zone = { band, D, c, df, corridor, centre, plateParts, cores: [], coreSpaces: [], coreDoors: [], coreWindows: [], slots: [], cells: [], plateArea, coreMode: cc ? 'centre' : 'band', carsWanted: cars, targets: [] };
  if (cc) {
    zone.cores = cc.cores; zone.coreSpaces = cc.spaces; zone.coreDoors = cc.doors; zone.atrium = cc.atrium; zone.cars = cc.cars;
    return zone;
  }
  // ---- cores in the band: where the stairs want to be (the slots are placed when the band is cut)
  if (centre) { const big = polyArea(centre) > 60 && minWidth(centre) > 5; zone.coreSpaces.push({ id: 'centre', type: big ? 'atrium' : 'store', shape: centre, name: big ? 'Atrium' : 'Stores and plant', atrium: big }); }
  const G = corridorGraph(band);
  const wFull = slotWidth(2), cands = [];
  for (const run of band.runs) for (const [a, b] of validRanges(run, 0, run.G, 0, D)) {
    for (let g = a; g + wFull <= b + 1e-6; g += 1.2) {
      if (locate(run, g + 1e-6).k !== locate(run, g + wFull - 1e-6).k) continue;
      const pt = pointAt(run, g + wFull / 2, D);
      cands.push({ run, g, node: G.nearest(pt), pt });
    }
    const g = b - wFull;
    if (g >= a && locate(run, g + 1e-6).k === locate(run, b - 1e-6).k) { const pt = pointAt(run, g + wFull / 2, D); cands.push({ run, g, node: G.nearest(pt), pt }); }
  }
  if (cands.length < 2) return null;
  // the two ends of the corridor's diameter, then farthest-first until nowhere is more than `reachMax` from a stair
  const d0 = G.from([0]);
  let a = 0; for (let i = 0; i < d0.length; i++) if (d0[i] > d0[a]) a = i;
  const dA = G.from([a]);
  let b = 0; for (let i = 0; i < dA.length; i++) if (dA[i] > dA[b]) b = i;
  const chosen = [];
  const clash = (cd) => chosen.some((q) => q.run === cd.run && Math.abs(q.g - cd.g) < wFull + 9);
  const pick = (target) => {
    const dT = G.from([target]);
    let best = null;
    for (const cd of cands) { if (clash(cd)) continue; const d = dT[cd.node] + dist(cd.pt, G.nodes[cd.node].p); if (!best || d < best.d) best = { cd, d }; }
    if (best) chosen.push(best.cd);
    return best;
  };
  pick(a); pick(b);
  const reachMax = opts.reachMax ?? 30;
  for (let it = 0; it < 4; it++) {
    const dS = G.from(chosen.map((q) => q.node));
    let far = 0; for (let i = 0; i < dS.length; i++) if (dS[i] > dS[far]) far = i;
    if (dS[far] <= reachMax) break;
    if (!pick(far)) break;
  }
  if (chosen.length < 2) return null;
  zone.targets = chosen.map((cd) => ({ run: cd.run, g: cd.g }));
  for (const f of band.fans) zone.coreSpaces.push({ id: `fan${f.li}_${f.j}`, type: 'store', shape: f.poly, name: 'Stores', fan: f });
  return zone;
}

/** Can a core slot of width w start at g (one straight piece, clear of every corner zone)? */
function slotFits(run, g, w, D) {
  const a = snapCut(run, g, g, g, 0, D), b = snapCut(run, g + w, g + w, g + w, 0, D);
  if (a == null || b == null) return false;
  const la = locate(run, g + 1e-6), lb = locate(run, g + w - 1e-6);
  return la.k === lb.k && la.wraps === lb.wraps;
}
/** The first position >= g (and <= gMax - w) where a slot fits. */
function nextSlotPos(run, g, w, D, gMax) {
  for (const [a, b] of validRanges(run, g, gMax, 0, D)) {
    const s = Math.max(a, g);
    if (s + w <= b + 1e-9 && s + w <= gMax + 1e-9 && slotFits(run, s, w, D)) return s;
  }
  return null;
}

/**
 * Cut the band into home plots, core slots and leftover shared rooms. One walk along each run: homes are cut by area
 * (so facade is shared out in proportion to area), a core slot is dropped in at the plot boundary nearest to where the
 * escape distances want a stair, and what is left at the end of a run becomes a shared room.
 * terrace: [min, target, max] m2 of private outdoor room a plot may carry on top of 418.06 m2.
 * Fills zone.cells [{ kind: 'home' | 'shared', run, g0, g1, area }], zone.slots, zone.free. Returns the cells.
 */
export function cutPlots(zone, { terrace = [20, 30, 64], minShared = 28 } = {}) {
  const { D, band } = zone, cells = [];
  const tgt = PRIVATE + terrace[1], lo = PRIVATE + terrace[0], hi = PRIVATE + terrace[2];
  const slotCuts = []; // { run, g, w }
  const nT = zone.targets.length;
  let carsLeft = Math.max(zone.carsWanted, 1), slotNo = 0;
  const slotW = () => { const n = Math.min(2, Math.ceil(carsLeft / Math.max(1, nT - slotNo))); return { n, w: slotWidth(n) }; };

  const tryCuts = (run, gA, gB, n, T) => {
    // n plots from gA; each ends at the allowed cut nearest its target area, anywhere its area stays within bounds
    const cuts = [gA];
    let cost = 0;
    for (let q = 0; q < n; q++) {
      const g0 = cuts[cuts.length - 1];
      const rest = bandArea(run, g0, gB, 0, D);
      if (rest < lo - 0.5) return null;
      let g1;
      if (q === n - 1 && rest <= hi + 0.5) g1 = gB;
      else {
        const gT = cutForArea(run, g0, Math.min(T, rest), 0, D, gB) ?? gB;
        const gLo = cutForArea(run, g0, lo, 0, D, gB), gHi = rest <= hi ? gB : cutForArea(run, g0, hi, 0, D, gB);
        if (gLo == null) return null;
        g1 = snapCut(run, gT, gLo, gHi, 0, D);
        if (g1 == null) return null;
        // do not leave a sliver that is neither a home nor a room
        if (gB - g1 < 2.5 && rest <= hi + 0.5) g1 = gB;
        cost += Math.abs(g1 - gT);
      }
      const A = bandArea(run, g0, g1, 0, D);
      if (A < lo - 0.5 || A > hi + 0.5) return null;
      cuts.push(g1);
    }
    return { cuts, cost };
  };
  /** A plot must have somewhere on the corridor for its front door: a stretch of service strip clear of the corner pockets. */
  const plotOK = (run, g0, g1) => validRanges(run, g0, g1, zone.df + 1.8, D).some(([x, y]) => y - x >= 3.5);
  /** Cut one stretch [a, b] into whole homes; what will not divide is a shared room at its far end. */
  const evalSeg = (run, a, b) => {
    const A = bandArea(run, a, b, 0, D);
    const sh = (g0, g1) => { const Ar = bandArea(run, g0, g1, 0, D); return { kind: 'shared', run, g0, g1, area: Ar, small: Ar < minShared }; };
    for (let q = Math.floor(A / (lo + 1)); q >= 1; q--) {
      for (const T of A / q <= hi - 1 ? [A / q, tgt] : [tgt]) {
        const r = tryCuts(run, a, b, q, T);
        if (!r || r.cuts.length !== q + 1) continue;
        const homes = [];
        let ok = true;
        for (let k = 0; k < q; k++) { if (!plotOK(run, r.cuts[k], r.cuts[k + 1])) ok = false; homes.push({ kind: 'home', run, g0: r.cuts[k], g1: r.cuts[k + 1], area: bandArea(run, r.cuts[k], r.cuts[k + 1], 0, D) }); }
        if (!ok) continue;
        const left = b - r.cuts[q] > 1e-6 ? [sh(r.cuts[q], b)] : [];
        return { cells: [...homes, ...left], score: q * 1000 - (left[0] ? left[0].area : 0) - r.cost };
      }
    }
    return { cells: b - a > 1e-6 ? [sh(a, b)] : [], score: -A };
  };
  const pushShared = (run, g0, g1) => { if (g1 - g0 < 1e-6) return; const A = bandArea(run, g0, g1, 0, D); cells.push({ kind: 'shared', run, g0, g1, area: A, small: A < minShared }); };

  for (const run of band.runs) {
    const targets = zone.targets.filter((t) => t.run === run).map((t) => t.g).sort((x, y) => x - y);
    const A = runArea(run, 0, D);
    if (!targets.length) {
      // no cores on this run: a ring is cut from the best of a set of start offsets; an open run from its start
      let n = Math.floor(A / (lo + 4));
      if (run.cyclic && n < 2) n = 0;
      let done = false;
      while (n >= 1 && !done) {
        const T = A / n <= PRIVATE + 56 ? A / n : tgt;
        let best = null;
        if (run.cyclic) {
          for (let q = 0; q < 16; q++) {
            const st = snapCut(run, (q / 16) * (run.G / n), 0, run.G, 0, D);
            if (st == null) continue;
            const r = tryCuts(run, st, st + run.G, n, T);
            if (!r) continue;
            let score = -r.cost;
            for (let k = 0; k < n; k++) {
              const cs = cornersBetween(run, r.cuts[k], r.cuts[k + 1], 0, D);
              const mid = (r.cuts[k] + r.cuts[k + 1]) / 2, half = (r.cuts[k + 1] - r.cuts[k]) / 2;
              if (cs.length === 1) score += 3 * (1 - Math.abs(cs[0].g - mid) / half);
              for (const cn of cs) { const m = Math.max(cn.g - cn.zl - r.cuts[k], r.cuts[k + 1] - cn.g - cn.zr); if (m < 4.5) score -= 6; }
            }
            if (!best || score > best.score + 1e-9) best = { ...r, score };
          }
        } else best = tryCuts(run, 0, run.G, n, T);
        if (best) {
          for (let k = 0; k < n; k++) cells.push({ kind: 'home', run, g0: best.cuts[k], g1: best.cuts[k + 1], area: bandArea(run, best.cuts[k], best.cuts[k + 1], 0, D) });
          pushShared(run, best.cuts[n], run.cyclic ? best.cuts[0] + run.G : run.G);
          done = true;
        } else n--;
      }
      if (!done) {
        if (run.cyclic) { const st = validRanges(run, 0, run.G, 0, D)[0][0], md = snapCut(run, st + run.G / 2, st + 2, st + run.G - 2, 0, D); pushShared(run, st, md); pushShared(run, md, st + run.G); } else pushShared(run, 0, run.G);
      }
      continue;
    }
    // ---- a run with core slots: the slots stand where the escape distances want them (nudged a little so the
    // stretches between them divide into whole homes), and each stretch between two slots is cut into homes
    const sl = [];
    for (const tg of targets) {
      const sw = slotW();
      const gs = nextSlotPos(run, tg, sw.w, D, run.G) ?? nextSlotPos(run, Math.max(0, tg - 6), sw.w, D, run.G);
      if (gs == null || sl.some((q) => Math.abs(q.g - gs) < q.w + 6)) { zone.slotMissed = (zone.slotMissed || 0) + 1; continue; }
      sl.push({ run, g: gs, cars: sw.n, w: sw.w });
      carsLeft -= sw.n; slotNo++;
    }
    sl.sort((x, y) => x.g - y.g);
    const segsOf = (list) => {
      const out = [];
      if (!list.length) return [[0, run.G]];
      if (run.cyclic) for (let i = 0; i < list.length; i++) { const nx = list[(i + 1) % list.length]; out.push([list[i].g + list[i].w, nx.g + (i + 1 === list.length ? run.G : 0)]); }
      else { let g = 0; for (const q of list) { out.push([g, q.g]); g = q.g + q.w; } out.push([g, run.G]); }
      return out.filter(([x, y]) => y - x > 0.3);
    };
    const evalAll = (list) => { let score = 0; const parts = []; for (const [x, y] of segsOf(list)) { const r = evalSeg(run, x, y); score += r.score; parts.push(r); } return { score, parts }; };
    let cur = evalAll(sl);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < sl.length; i++) {
      const g0 = sl[i].g;
      let bestG = g0, bestS = cur.score;
      for (const dl of [-4.8, -3.6, -2.4, -1.2, 1.2, 2.4, 3.6, 4.8]) {
        const g = g0 + dl;
        if (g < 0 || g + sl[i].w > run.G + (run.cyclic ? 0 : 1e-9) || !slotFits(run, g, sl[i].w, D)) continue;
        if (sl.some((q, j) => j !== i && Math.abs(q.g - g) < q.w + 6)) continue;
        sl[i].g = g;
        const sc = evalAll(sl).score - Math.abs(dl) * 4;
        if (sc > bestS + 1e-6) { bestS = sc; bestG = g; }
      }
      sl[i].g = bestG;
      cur = evalAll(sl);
    }
    for (const part of cur.parts) cells.push(...part.cells);
    slotCuts.push(...sl);
  }
  // ---- build the slots, and the free stretches between them (what the club floors fill)
  zone.slots = []; zone.cores = zone.cores.filter((c) => !c.slot); zone.coreDoors = zone.coreDoors.filter((d) => !d.slot); zone.coreWindows = [];
  zone.coreSpaces = zone.coreSpaces.filter((s) => !s.slotSpace);
  if (zone.coreMode === 'band') {
    slotCuts.forEach((sc, q) => {
      const sl = slotLayout(sc.run, sc.g, sc.cars, q + 1, D);
      zone.slots.push(sl);
      zone.cores.push(...sl.cores.map((c) => ({ ...c, slot: true })));
      zone.coreSpaces.push(...sl.spaces.map((s) => ({ ...s, slotSpace: true })));
      zone.coreDoors.push(...sl.doors.map((d) => ({ ...d, slot: true })));
      zone.coreWindows.push(...sl.windows);
    });
    zone.cars = slotCuts.reduce((s2, q) => s2 + q.cars, 0);
    // two stairs at least a third of the plate's diagonal apart (door to door)
    const sd = zone.coreDoors.filter((d) => /^s\d/.test(d.a)).map((d) => d.at);
    let far = 0;
    for (const p of sd) for (const q of sd) far = Math.max(far, dist(p, q));
    const bb = bbox(band.loops[0].pts);
    zone.stairsApart = far;
    zone.stairsTooClose = sd.length < 2 || far < Math.hypot(bb.w, bb.h) / 3 + 0.3;
  }
  const free = [];
  for (const run of band.runs) {
    const bl = zone.slots.filter((q) => q.run === run).sort((x, y) => x.g0 - y.g0);
    if (!bl.length) { free.push({ run, g0: 0, g1: run.G, cyclic: run.cyclic }); continue; }
    if (run.cyclic) {
      for (let q = 0; q < bl.length; q++) { const nx = bl[(q + 1) % bl.length]; const g1 = nx.g0 + (q + 1 === bl.length ? run.G : 0); if (g1 - bl[q].g1 > 0.5) free.push({ run, g0: bl[q].g1, g1, cyclic: false }); }
    } else {
      let g = 0;
      for (const q of bl) { if (q.g0 - g > 0.5) free.push({ run, g0: g, g1: q.g0, cyclic: false }); g = q.g1; }
      if (run.G - g > 0.5) free.push({ run, g0: g, g1: run.G, cyclic: false });
    }
  }
  zone.free = free;
  for (const cl of cells) cl.corners = cornersBetween(cl.run, cl.g0, cl.g1, 0, D);
  zone.cells = cells;
  return cells;
}

/**
 * Choose the depth and the gallery edges for a footprint: try a list of depths with every edge a facade, then
 * single-loaded variants (the gallery along the court, along the re-entrant side, or along one compass side),
 * and keep the plan with the most homes, then terraces nearest their target and the least floor inside the band.
 */
export function chooseZoning(fp, opts = {}) {
  const depths = opts.depths || [12.3, 12.9, 13.5, 14.1, 14.7, 11.7, 15.3];
  const c = opts.c ?? 1.8;
  const configs = [{ id: 'double', gallery: null, c }];
  if ((fp.holes || []).length) configs.push({ id: 'court gallery', gallery: (li) => li > 0, c: opts.galleryWidth ?? 2.4 });
  // re-entrant chain: edges with a gently re-entrant end (the inner arc of a crescent)
  configs.push({ id: 'inner-arc gallery', c: opts.galleryWidth ?? 2.4, gallery: (li, i, e, pts) => {
    const n = pts.length, tA = turnAt(pts, i), tB = turnAt(pts, (i + 1) % n);
    return li === 0 && ((tA < -0.02 && tA > -SHARP) || (tB < -0.02 && tB > -SHARP));
  } });
  for (const [name, dir] of [['north gallery', [0, -1]], ['east gallery', [1, 0]], ['south gallery', [0, 1]], ['west gallery', [-1, 0]]]) {
    configs.push({ id: name, c: opts.galleryWidth ?? 2.4, gallery: (li, i, e) => li === 0 && dot([e.nrm[0] * -1, e.nrm[1] * -1], dir) > 0.75 && e.L > 20 });
  }
  let best = null;
  const tried = [];
  for (const cf of configs) {
    // single-loaded variants only when no double-loaded depth fits (or there is a court to put the gallery on)
    if (cf.gallery && cf.id !== 'court gallery' && best) break;
    for (const D of depths) {
    // a single-loaded plan is deeper: the gallery is the second window wall
    const Dx = cf.gallery ? D + 1.2 : D;
    const zone = zoneFloor(fp, { ...opts, D: Dx, c: cf.c, gallery: cf.gallery });
    if (!zone) { tried.push({ config: cf.id, D: Dx, ok: false }); continue; }
    if (cf.gallery && !zone.corridor.open) continue; // nothing matched: the same as 'double'
    const cells = cutPlots(zone, opts);
    if (!cells) { tried.push({ config: cf.id, D: Dx, ok: false }); continue; }
    const homes = cells.filter((q) => q.kind === 'home');
    const terr = homes.reduce((s, q) => s + Math.abs(q.area - PRIVATE - 30), 0);
    const inside = zone.plateArea - zone.band.runs.reduce((s, r) => s + runArea(r, 0, Dx), 0);
    const waste = cells.filter((q) => q.kind === 'shared' && q.small).reduce((s, q) => s + q.area, 0);
    const score = homes.length * 1e4 - terr - 0.25 * inside - waste - (cf.gallery ? 60 : 0) - (zone.slotMissed || 0) * 3000 - (zone.stairsTooClose ? 5e4 : 0) - Math.abs(Dx - 12.4) * 60 - 0.1 * cells.filter((q) => q.kind === 'shared' && !q.small).reduce((s2, q) => s2 + q.area, 0);
    tried.push({ config: cf.id, D: Dx, ok: true, homes: homes.length, score: Math.round(score) });
    if (!best || score > best.score) best = { zone, score, config: cf.id, D: Dx };
    }
  }
  if (best && best.zone.stairsTooClose && !opts._second) {
    const again = chooseZoning(fp, { ...opts, reachMax: Math.min(18, (opts.reachMax ?? 30) - 8), _second: true });
    if (again.ok && !again.zone.stairsTooClose) return again;
  }
  if (!best) return { ok: false, tried, reason: 'no depth between 11.7 and 16.5 m gives a valid inset with room for two stairs: the footprint is too thin, too small, or has a wing narrower than a home is deep' };
  best.zone.config = best.config;
  return { ok: true, zone: best.zone, tried };
}
function turnAt(pts, j) {
  const n = pts.length, a = pts[(j + n - 1) % n], b = pts[j], cpt = pts[(j + 1) % n];
  const u = unit(sub(b, a)), v = unit(sub(cpt, b));
  return Math.atan2(cross(u, v), dot(u, v));
}

/** Total band + fans + inside = the plate: the partition identity the tests check. */
export function zoneAreas(zone) {
  const { band, D } = zone;
  const bandA = band.runs.reduce((s, r) => s + runArea(r, 0, D), 0);
  const fans = band.fans.reduce((s, f) => s + f.area, 0);
  const inside = polyArea(band.inner[0]) - band.inner.slice(1).reduce((s, l) => s + polyArea(l), 0);
  return { band: bandA, fans, inside, plate: zone.plateArea, sum: bandA + fans + inside };
}
export { bbox as _bbox, slotWidth };
